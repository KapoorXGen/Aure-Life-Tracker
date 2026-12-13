import type { Request, Response } from "express";
import mongoose from "mongoose";

import Task from "../models/Task.js";
import WorkoutDay from "../models/WorkoutDay.js";
import WorkoutPlan from "../models/WorkoutPlan.js";

type ExerciseInput = {
  exerciseKey: string;
  name: string;
  type: "reps" | "timed";
  sets?: number;
  reps?: number;
  weight?: number;
  durationSeconds?: number;
};

const getUserId = (req: Request): string => req.session.userId!;

const isValidDate = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;

const getToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

const isCurrentUserDate = (date: unknown, timezoneOffset: unknown): date is string =>
  isValidDate(date) &&
  typeof timezoneOffset === "number" &&
  Number.isInteger(timezoneOffset) &&
  timezoneOffset >= -840 &&
  timezoneOffset <= 840 &&
  new Date(Date.now() - timezoneOffset * 60000).toISOString().slice(0, 10) ===
    date;

const addDays = (date: string, count: number) => {
  const result = new Date(`${date}T00:00:00.000Z`);
  result.setUTCDate(result.getUTCDate() + count);
  return result.toISOString().slice(0, 10);
};

const getWeekStart = (date: string) => {
  const day = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return addDays(date, day === 0 ? -6 : 1 - day);
};

const isExerciseList = (value: unknown): value is ExerciseInput[] =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.length <= 50 &&
  value.every((exercise) => {
    if (
      typeof exercise !== "object" ||
      exercise === null ||
      typeof exercise.exerciseKey !== "string" ||
      !exercise.exerciseKey ||
      typeof exercise.name !== "string" ||
      !exercise.name.trim() ||
      exercise.name.trim().length > 100
    ) {
      return false;
    }

    if (exercise.type === "reps") {
      return (
        Number.isSafeInteger(exercise.sets) &&
        exercise.sets! >= 1 &&
        exercise.sets! <= 100 &&
        Number.isSafeInteger(exercise.reps) &&
        exercise.reps! >= 1 &&
        exercise.reps! <= 1000 &&
        (exercise.weight === undefined ||
          (typeof exercise.weight === "number" &&
            Number.isFinite(exercise.weight) &&
            exercise.weight >= 0 &&
            exercise.weight <= 2000))
      );
    }

    return (
      exercise.type === "timed" &&
      Number.isSafeInteger(exercise.sets) &&
      exercise.sets! >= 1 &&
      exercise.sets! <= 100 &&
      Number.isSafeInteger(exercise.durationSeconds) &&
      exercise.durationSeconds! >= 1 &&
      exercise.durationSeconds! <= 86400
    );
  }) &&
  new Set(value.map((exercise) => exercise.exerciseKey)).size === value.length;

const getCurrentVersion = (plan: any, date: string) => {
  return plan.versions
    .filter((version: any) => version.effectiveFrom <= date)
    .sort(
      (left: any, right: any) =>
        left.effectiveFrom.localeCompare(right.effectiveFrom) ||
        left.version - right.version,
    )
    .at(-1);
};

const ensureWorkoutTask = async (
  userId: string,
  day: any,
  completed: boolean,
) => {
  await Task.findOneAndUpdate(
    {
      userId,
      sourceType: "workout",
      sourceId: String(day._id),
    },
    {
      $set: {
        completed,
        completedDate: completed ? day.date : "",
      },
      $setOnInsert: {
        userId,
        title: "Complete Workout",
        category: "Fitness",
        priority: 1,
        repeat: "Once",
        dueDate: day.date,
        time: "—",
        sourceType: "workout",
        sourceId: String(day._id),
      },
    },
    { upsert: true, new: true, runValidators: true },
  );
};

const getDaySummary = (day: any, date: string, currentDate: string) => {
  if (!day) return null;

  if (day.status === "rest_day") return "rest_day";
  if (day.status === "completed") return "completed";
  if (date < currentDate) return "not_completed";
  return "scheduled";
};

const getPlanHistory = async (userId: string, includeArchived = false) => {
  const plans = await WorkoutPlan.find({
    userId,
    ...(includeArchived ? {} : { status: { $ne: "archived" } }),
  })
    .sort({ startDate: -1, createdAt: -1 })
    .lean();
  const planIds = plans.map((plan) => plan._id);
  const days = await WorkoutDay.find({
    userId,
    planId: { $in: planIds },
    status: "completed",
  })
    .select("planId")
    .lean();
  const completedByPlan = new Map<string, number>();

  for (const day of days) {
    const key = String(day.planId);
    completedByPlan.set(key, (completedByPlan.get(key) ?? 0) + 1);
  }

  return plans.map((plan) => ({
    ...plan,
    completedWorkouts: completedByPlan.get(String(plan._id)) ?? 0,
  }));
};

export const getWorkoutDashboard = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const date = req.query.date ?? getToday();
    const timezoneOffset = Number(req.query.timezoneOffset);

    if (!isCurrentUserDate(date, timezoneOffset)) {
      return res.status(400).json({
        success: false,
        message: "A valid current date and timezone are required.",
      });
    }

    await WorkoutPlan.updateMany(
      { userId, status: "active", endDate: { $lt: date } },
      { $set: { status: "completed" } },
    );
    await WorkoutDay.updateMany(
      { userId, status: "scheduled", date: { $lt: date } },
      { $set: { status: "not_completed" } },
    );

    const plan = await WorkoutPlan.findOne({
      userId,
      status: "active",
      startDate: { $lte: date },
      endDate: { $gte: date },
    }).sort({ startDate: -1, createdAt: -1 });

    const history = await getPlanHistory(userId);

    if (!plan) {
      return res.status(200).json({
        success: true,
        date,
        plan: null,
        today: null,
        week: [],
        upcoming: [],
        history,
      });
    }

    const version = getCurrentVersion(plan, date);
    const startDate = getWeekStart(date);
    const endDate = addDays(startDate, 6);
    const [weekDays, upcomingDays] = await Promise.all([
      WorkoutDay.find({
        userId,
        planId: plan._id,
        date: { $gte: startDate, $lte: endDate },
      })
        .sort({ date: 1 })
        .lean(),
      WorkoutDay.find({
        userId,
        planId: plan._id,
        date: { $gt: date },
      })
        .sort({ date: 1 })
        .limit(14)
        .lean(),
    ]);
    const todayRecord = await WorkoutDay.findOne({
      userId,
      planId: plan._id,
      date,
    }).lean();
    const upcoming = upcomingDays
      .filter((day) => day.isScheduled)
      .map((day) => ({
        date: day.date,
        status: getDaySummary(day, day.date, date),
      }));

    return res.status(200).json({
      success: true,
      date,
      plan: {
        ...plan.toObject(),
        exercises: version?.exercises ?? [],
        currentVersion: version?.version ?? 1,
        completedWorkouts: history.find(
          (item: any) => String(item._id) === String(plan._id),
        )?.completedWorkouts ?? 0,
      },
      today: todayRecord
        ? {
            ...todayRecord,
            status: getDaySummary(todayRecord, date, date),
          }
        : null,
      week: weekDays.map((day) => ({
        date: day.date,
        isScheduled: day.isScheduled,
        status: getDaySummary(day, day.date, date),
      })),
      upcoming,
      history,
    });
  } catch (error) {
    console.error("Get workout dashboard error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch workout data.",
    });
  }
};

export const getWorkoutPlans = async (req: Request, res: Response) => {
  try {
    const plans = await getPlanHistory(
      getUserId(req),
      req.query.includeArchived === "true",
    );
    return res.status(200).json({ success: true, plans });
  } catch (error) {
    console.error("Get workout plans error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch workout plans.",
    });
  }
};

export const archiveWorkoutPlan = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    const { date, timezoneOffset } = req.body ?? {};

    if (
      !mongoose.isValidObjectId(id) ||
      !isCurrentUserDate(date, timezoneOffset)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid plan ID, date, and timezone.",
      });
    }

    const plan = await WorkoutPlan.findOne({ _id: id, userId });
    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Workout plan not found.",
      });
    }

    if (plan.status !== "archived") {
      plan.status = "archived";
      plan.archivedAt = new Date();
      await plan.save();
    }

    const upcomingDays = await WorkoutDay.find({
      userId,
      planId: plan._id,
      isScheduled: true,
      date: { $gte: date },
    })
      .select("_id")
      .lean();
    if (upcomingDays.length) {
      await Task.deleteMany({
        userId,
        sourceType: "workout",
        sourceId: { $in: upcomingDays.map((day) => String(day._id)) },
        completed: false,
      });
    }

    return res.status(200).json({ success: true, plan });
  } catch (error) {
    console.error("Archive workout plan error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to archive the workout plan.",
    });
  }
};

export const getWorkoutPlan = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    const date = req.query.date ?? getToday();
    const timezoneOffset = Number(req.query.timezoneOffset);

    if (!mongoose.isValidObjectId(id) || !isCurrentUserDate(date, timezoneOffset)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid plan ID, date, and timezone.",
      });
    }

    const plan = await WorkoutPlan.findOne({
      _id: id,
      userId,
      status: "active",
      startDate: { $lte: date },
      endDate: { $gte: date },
    });
    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Active workout plan not found.",
      });
    }

    const version = getCurrentVersion(plan, date);
    const history = await getPlanHistory(userId);
    return res.status(200).json({
      success: true,
      plan: {
        ...plan.toObject(),
        exercises: version?.exercises ?? [],
        currentVersion: version?.version ?? 1,
        completedWorkouts:
          history.find((item: any) => String(item._id) === String(plan._id))
            ?.completedWorkouts ?? 0,
      },
    });
  } catch (error) {
    console.error("Get workout plan error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch the workout plan.",
    });
  }
};

export const createWorkoutPlan = async (req: Request, res: Response) => {
  const {
    name,
    durationWeeks,
    trainingDays,
    exercises,
    startDate,
    timezoneOffset,
  } = req.body ?? {};
  const userId = getUserId(req);
  const weeks =
    durationWeeks === "custom"
      ? req.body.customDurationWeeks
      : durationWeeks;

  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 100 ||
    !isCurrentUserDate(startDate, timezoneOffset) ||
    !Number.isSafeInteger(weeks) ||
    weeks < 1 ||
    weeks > 52 ||
    !Array.isArray(trainingDays) ||
    trainingDays.length < 1 ||
    trainingDays.length > 7 ||
    !trainingDays.every(
      (day: unknown) =>
        Number.isInteger(day) && (day as number) >= 0 && (day as number) <= 6,
    ) ||
    new Set(trainingDays).size !== trainingDays.length ||
    !isExerciseList(exercises)
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide a name, duration, schedule, and valid exercises.",
    });
  }

  const today = startDate;
  const durationDays = weeks * 7;
  const endDate = addDays(today, durationDays - 1);
  let previousPlans: { _id: mongoose.Types.ObjectId }[] = [];
  let newPlan: any;
  let generatedDays: any[] = [];

  try {
    previousPlans = await WorkoutPlan.find({
      userId,
      status: "active",
    }).select("_id");

    for (const previous of previousPlans) {
      await WorkoutPlan.updateOne(
        { _id: previous._id, userId, status: "active" },
        { $set: { status: "replaced" } },
      );
    }

    newPlan = await WorkoutPlan.create({
      userId,
      name: name.trim(),
      startDate: today,
      endDate,
      durationDays,
      trainingDays,
      status: "active",
      versions: [{ version: 1, effectiveFrom: today, exercises }],
    });

    generatedDays = Array.from({ length: durationDays }, (_, index) => {
      const date = addDays(today, index);
      const isScheduled = trainingDays.includes(
        new Date(`${date}T00:00:00.000Z`).getUTCDay(),
      );

      return {
        userId,
        planId: newPlan._id,
        date,
        isScheduled,
        status: isScheduled ? "scheduled" : "rest_day",
        completedExerciseIds: [],
      };
    });
    const insertedDays = await WorkoutDay.insertMany(generatedDays);
    await Task.bulkWrite(
      insertedDays
        .filter((day) => day.isScheduled)
        .map((day) => ({
          updateOne: {
            filter: {
              userId,
              sourceType: "workout",
              sourceId: String(day._id),
            },
            update: {
              $setOnInsert: {
                userId,
                title: "Complete Workout",
                category: "Fitness",
                priority: 1,
                repeat: "Once",
                dueDate: day.date,
                time: "—",
                completed: false,
                completedDate: "",
                sourceType: "workout",
                sourceId: String(day._id),
              },
            },
            upsert: true,
          },
        })),
    );

    const replacedPlanIds = previousPlans.map((plan) => plan._id);
    const replacedFutureDays = await WorkoutDay.find({
      userId,
      planId: { $in: replacedPlanIds },
      date: { $gte: today },
      isScheduled: true,
    })
      .select("_id")
      .lean();
    if (replacedFutureDays.length) {
      await Task.deleteMany({
        userId,
        sourceType: "workout",
        sourceId: { $in: replacedFutureDays.map((day) => String(day._id)) },
      });
    }

    return res.status(201).json({
      success: true,
      plan: newPlan,
    });
  } catch (error) {
    if (newPlan) {
      const insertedDays = generatedDays.length
        ? await WorkoutDay.find({ userId, planId: newPlan._id })
            .select("_id")
            .lean()
        : [];
      await Task.deleteMany({
        userId,
        sourceType: "workout",
        sourceId: { $in: insertedDays.map((day) => String(day._id)) },
      });
      await WorkoutDay.deleteMany({ userId, planId: newPlan._id });
      await WorkoutPlan.deleteOne({ _id: newPlan._id, userId });
    }
    if (previousPlans.length) {
      await WorkoutPlan.updateMany(
        { _id: { $in: previousPlans.map((plan) => plan._id) }, userId },
        { $set: { status: "active" } },
      );
    }
    console.error("Create workout plan error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to create the workout plan.",
    });
  }
};

export const editWorkoutPlan = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    const { exercises, effectiveFrom, timezoneOffset } = req.body ?? {};

    if (
      !mongoose.isValidObjectId(id) ||
      !isCurrentUserDate(effectiveFrom, timezoneOffset) ||
      !isExerciseList(exercises)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan ID or exercise list.",
      });
    }

    const plan = await WorkoutPlan.findOne({
      _id: id,
      userId,
      status: "active",
      startDate: { $lte: effectiveFrom },
      endDate: { $gte: effectiveFrom },
    });
    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Active workout plan not found.",
      });
    }

    const nextVersion =
      Math.max(...plan.versions.map((item: { version: number }) => item.version)) +
      1;
    plan.versions.push({
      version: nextVersion,
      effectiveFrom,
      exercises,
      createdAt: new Date(),
    });
    await plan.save();

    return res.status(200).json({
      success: true,
      plan,
      version: nextVersion,
    });
  } catch (error) {
    console.error("Edit workout plan error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to save workout plan changes.",
    });
  }
};

export const updateWorkoutExerciseCompletion = async (
  req: Request,
  res: Response,
) => {
  try {
    const userId = getUserId(req);
    const { date, exerciseKey, completed, timezoneOffset } = req.body ?? {};

    if (
      !isCurrentUserDate(date, timezoneOffset) ||
      typeof exerciseKey !== "string" ||
      typeof completed !== "boolean"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid workout completion details.",
      });
    }

    const plan = await WorkoutPlan.findOne({
      userId,
      status: "active",
      startDate: { $lte: date },
      endDate: { $gte: date },
    }).sort({ startDate: -1, createdAt: -1 });
    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "No active workout plan for this date.",
      });
    }

    const version = getCurrentVersion(plan, date);
    if (
      !version?.exercises.some(
        (exercise: ExerciseInput) => exercise.exerciseKey === exerciseKey,
      )
    ) {
      return res.status(404).json({
        success: false,
        message: "Exercise not found in the active plan.",
      });
    }

    const day = await WorkoutDay.findOne({
      userId,
      planId: plan._id,
      date,
      isScheduled: true,
    });
    if (!day) {
      return res.status(404).json({
        success: false,
        message: "No scheduled workout for this date.",
      });
    }

    const completedIds = new Set(day.completedExerciseIds);
    if (completed) completedIds.add(exerciseKey);
    else completedIds.delete(exerciseKey);
    day.completedExerciseIds = [...completedIds];
    day.status = version.exercises.every((exercise: ExerciseInput) =>
      completedIds.has(exercise.exerciseKey),
    )
      ? "completed"
      : "scheduled";
    await day.save();
    await ensureWorkoutTask(userId, day, day.status === "completed");

    return res.status(200).json({
      success: true,
      day,
    });
  } catch (error) {
    console.error("Update workout completion error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update workout completion.",
    });
  }
};

export const getWorkoutOverview = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const date = req.query.date ?? getToday();
    const period = req.query.period;
    const timezoneOffset = Number(req.query.timezoneOffset);

    if (
      !isCurrentUserDate(date, timezoneOffset) ||
      (period !== "weekly" && period !== "monthly")
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid date and overview period.",
      });
    }

    let startDate = getWeekStart(date);
    let dayCount = 7;
    if (period === "monthly") {
      startDate = `${date.slice(0, 7)}-01`;
      dayCount = new Date(
        Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0),
      ).getUTCDate();
    }
    const endDate = addDays(startDate, dayCount - 1);
    await WorkoutDay.updateMany(
      { userId, status: "scheduled", date: { $lt: date } },
      { $set: { status: "not_completed" } },
    );
    const plans = await WorkoutPlan.find({ userId })
      .select("_id status versions")
      .lean();
    const currentPlanIds = plans
      .filter(
        (plan) => plan.status === "active" || plan.status === "completed",
      )
      .map((plan) => plan._id);
    const replacedPlanIds = plans
      .filter(
        (plan) => plan.status === "replaced" || plan.status === "archived",
      )
      .map((plan) => plan._id);
    const days = await WorkoutDay.find({
      userId,
      date: { $gte: startDate, $lte: endDate },
      isScheduled: true,
      $or: [
        { planId: { $in: currentPlanIds } },
        {
          planId: { $in: replacedPlanIds },
          status: { $in: ["completed", "not_completed"] },
        },
      ],
    })
      .select("date status planId completedExerciseIds")
      .lean();
    const completedByDate = new Map<string, boolean>();
    const exerciseProgressByDate = new Map<
      string,
      { completedExercises: number; totalExercises: number }
    >();
    const plansById = new Map(
      plans.map((plan) => [String(plan._id), plan]),
    );
    for (const day of days) {
      const plan = plansById.get(String(day.planId));
      const version = plan ? getCurrentVersion(plan, day.date) : undefined;
      const totalExercises = version?.exercises.length ?? 0;
      const completedExercises =
        day.status === "completed"
          ? totalExercises
          : (version?.exercises.filter((exercise: ExerciseInput) =>
              (day.completedExerciseIds ?? []).includes(exercise.exerciseKey),
            ).length ?? 0);
      completedByDate.set(
        day.date,
        (completedByDate.get(day.date) ?? false) || day.status === "completed",
      );
      const currentProgress = exerciseProgressByDate.get(day.date);
      if (!currentProgress || totalExercises > currentProgress.totalExercises) {
        exerciseProgressByDate.set(day.date, {
          completedExercises,
          totalExercises,
        });
      }
    }
    const bars = Array.from({ length: dayCount }, (_, index) => {
      const currentDate = addDays(startDate, index);
      const completed = completedByDate.get(currentDate);
      const exerciseProgress = exerciseProgressByDate.get(currentDate);
      const completedExercises = exerciseProgress?.completedExercises ?? 0;
      const totalExercises = exerciseProgress?.totalExercises ?? 0;
      return {
        date: currentDate,
        label:
          period === "weekly"
            ? new Date(`${currentDate}T00:00:00.000Z`).toLocaleDateString(
                "en-US",
                { weekday: "short", timeZone: "UTC" },
              )
            : String(Number(currentDate.slice(8, 10))),
        isScheduled: completed !== undefined,
        completed: completed === true,
        completedExercises,
        totalExercises,
        completionPercentage:
          totalExercises === 0
            ? 0
            : Math.round((completedExercises / totalExercises) * 100),
      };
    });
    const totalScheduled = bars.filter((bar) => bar.isScheduled).length;
    const completed = bars.filter((bar) => bar.completed).length;
    const totalExercises = bars.reduce(
      (total, bar) => total + bar.totalExercises,
      0,
    );
    const completedExercises = bars.reduce(
      (total, bar) => total + bar.completedExercises,
      0,
    );

    return res.status(200).json({
      success: true,
      period,
      dateRange: { startDate, endDate },
      summary: {
        completed,
        totalScheduled,
        completedExercises,
        totalExercises,
        completionPercentage:
          totalExercises === 0
            ? 0
            : Math.round((completedExercises / totalExercises) * 100),
      },
      bars,
    });
  } catch (error) {
    console.error("Get workout overview error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to calculate workout overview.",
    });
  }
};
