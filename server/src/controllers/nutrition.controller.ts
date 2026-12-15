import type { Request, Response } from "express";
import mongoose from "mongoose";

import NutritionEntry from "../models/NutritionEntry.js";
import NutritionProfile from "../models/NutritionProfile.js";
import {
  averageNutritionDailyPercentages,
  getNutritionDailyPercentage,
  getNutritionGoalsForDate,
  replaceNutritionGoalsForDate,
  type DatedNutritionGoals,
  type NutritionGoalValues,
} from "../nutritionMetrics.js";

const getUserId = (req: Request): string => req.session.userId!;

const isValidDate = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;

const isNumberInRange = (value: unknown, min: number, max: number) =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= min &&
  value <= max;

const getSuggestedGoals = (weightKg: number) => {
  const calories = Math.round(weightKg * 30);
  const proteinG = Math.round(weightKg * 1.6);
  const fatG = Math.round(weightKg * 0.8);
  const carbsG = Math.max(
    0,
    Math.round((calories - proteinG * 4 - fatG * 9) / 4),
  );

  return { calories, proteinG, carbsG, fatG };
};

type NutritionProfileData = {
  currentWeightKg?: number | null;
  goalsMode?: "suggested" | "custom";
  caloriesGoal?: number;
  proteinGoalG?: number;
  carbsGoalG?: number;
  fatGoalG?: number;
  goalHistory?: DatedNutritionGoals[];
  updatedAt?: Date;
};

const getProfileResponse = (
  profile: NutritionProfileData | null,
) => {
  const currentWeightKg = profile?.currentWeightKg ?? null;
  const goalsMode = profile?.goalsMode ?? "suggested";

  const goals =
    goalsMode === "custom"
      ? {
          calories: profile?.caloriesGoal ?? 0,
          proteinG: profile?.proteinGoalG ?? 0,
          carbsG: profile?.carbsGoalG ?? 0,
          fatG: profile?.fatGoalG ?? 0,
        }
      : currentWeightKg
        ? getSuggestedGoals(currentWeightKg)
        : null;

  return { currentWeightKg, goalsMode, goals };
};

const getGoalsForDate = (
  profile: NutritionProfileData | null,
  date: string,
): NutritionGoalValues | null =>
  getNutritionGoalsForDate(
    profile?.goalHistory ?? [],
    date,
    getProfileResponse(profile).goals,
  );

type OverviewPeriod = "weekly" | "monthly" | "yearly";

const isOverviewPeriod = (value: unknown): value is OverviewPeriod =>
  typeof value === "string" && ["weekly", "monthly", "yearly"].includes(value);

type NutritionTotals = {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

const DAY_MS = 86400000;

const emptyNutritionTotals = (): NutritionTotals => ({
  calories: 0,
  proteinG: 0,
  carbsG: 0,
  fatG: 0,
});

const addDays = (date: string, amount: number) => {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
};

const getMonthDate = (year: number, month: number, day: number) =>
  `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

const getOverviewBuckets = (period: OverviewPeriod, selectedDate: string) => {
  const [year, month] = selectedDate.split("-").map(Number);

  if (period === "weekly") {
    const selected = new Date(`${selectedDate}T00:00:00.000Z`);
    const day = selected.getUTCDay();
    const monday = addDays(selectedDate, day === 0 ? -6 : 1 - day);

    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(monday, index);

      return {
        label: new Date(`${date}T00:00:00.000Z`).toLocaleDateString("en-US", {
          weekday: "short",
          timeZone: "UTC",
        }),
        startDate: date,
        endDate: date,
      };
    });
  }

  if (period === "monthly") {
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

    return Array.from({ length: daysInMonth }, (_, index) => {
      const date = getMonthDate(year, month - 1, index + 1);

      return { label: String(index + 1), startDate: date, endDate: date };
    });
  }

  return Array.from({ length: 12 }, (_, index) => {
    const startDate = getMonthDate(year, index, 1);
    const lastDay = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();

    return {
      label: new Date(`${startDate}T00:00:00.000Z`).toLocaleDateString(
        "en-US",
        { month: "short", timeZone: "UTC" },
      ),
      startDate,
      endDate: getMonthDate(year, index, lastDay),
    };
  });
};

// GET /api/nutrition/overview?period=weekly|monthly|yearly&date=YYYY-MM-DD
export const getNutritionOverview = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const { period, date } = req.query;

    if (!isOverviewPeriod(period) || !isValidDate(date)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid period and date.",
      });
    }

    const buckets = getOverviewBuckets(period, date);
    const startDate = buckets[0].startDate;
    const endDate = buckets[buckets.length - 1].endDate;
    const [profile, entries] = await Promise.all([
      NutritionProfile.findOne({ userId }).lean(),
      NutritionEntry.find({
        userId,
        localDate: { $gte: startDate, $lte: endDate },
      })
        .select("_id localDate calories proteinG carbsG fatG")
        .lean(),
    ]);

    const goals = getGoalsForDate(profile, date);
    const totalsByDate = new Map<
      string,
      NutritionTotals & { mealCount: number }
    >();

    for (const entry of entries) {
      const totals = totalsByDate.get(entry.localDate) ?? {
        ...emptyNutritionTotals(),
        mealCount: 0,
      };

      totals.calories += entry.calories;
      totals.proteinG += entry.proteinG;
      totals.carbsG += entry.carbsG;
      totals.fatG += entry.fatG;
      totals.mealCount += 1;
      totalsByDate.set(entry.localDate, totals);
    }

    const periodDailyPercentages: number[] = [];
    const bars = buckets.map((bucket) => {
      const totals = emptyNutritionTotals();
      let mealCount = 0;
      let totalGoalCalories = 0;
      let hasGoalCalories = false;
      const dailyPercentages: number[] = [];

      for (
        let currentDate = bucket.startDate;
        currentDate <= bucket.endDate;
        currentDate = addDays(currentDate, 1)
      ) {
        const dailyTotals = totalsByDate.get(currentDate);
        const dailyGoals = getGoalsForDate(profile, currentDate);
        if (dailyGoals) {
          totalGoalCalories += dailyGoals.calories;
          hasGoalCalories = true;
        }
        const dailyPercentage = dailyGoals
          ? getNutritionDailyPercentage(
              dailyTotals?.calories ?? 0,
              dailyGoals.calories,
            )
          : 0;
        dailyPercentages.push(dailyPercentage);
        periodDailyPercentages.push(dailyPercentage);

        if (!dailyTotals) continue;

        totals.calories += dailyTotals.calories;
        totals.proteinG += dailyTotals.proteinG;
        totals.carbsG += dailyTotals.carbsG;
        totals.fatG += dailyTotals.fatG;
        mealCount += dailyTotals.mealCount;
      }

      const goalCalories = hasGoalCalories ? totalGoalCalories : null;

      return {
        ...bucket,
        ...totals,
        mealCount,
        goalCalories,
        completionPercentage:
          averageNutritionDailyPercentages(dailyPercentages),
      };
    });

    const totalDays =
      Math.floor(
        (Date.parse(`${endDate}T00:00:00.000Z`) -
          Date.parse(`${startDate}T00:00:00.000Z`)) /
          DAY_MS,
      ) + 1;
    const totalCalories = bars.reduce((total, bar) => total + bar.calories, 0);

    return res.status(200).json({
      success: true,
      period,
      date,
      dateRange: { startDate, endDate },
      summary: {
        totalCalories,
        completionPercentage: averageNutritionDailyPercentages(
          periodDailyPercentages,
        ),
        averageDailyCalories:
          totalDays > 0 ? Math.round(totalCalories / totalDays) : 0,
        mealCount: bars.reduce((total, bar) => total + bar.mealCount, 0),
        loggedDays: totalsByDate.size,
        totalDays,
      },
      goals,
      bars,
    });
  } catch (error) {
    console.error("Get nutrition overview error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to calculate nutrition overview.",
    });
  }
};

// GET /api/nutrition/history?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
export const getNutritionHistory = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const { startDate, endDate } = req.query;

    if (!isValidDate(startDate) || !isValidDate(endDate)) {
      return res.status(400).json({
        success: false,
        message: "Valid startDate and endDate values are required.",
      });
    }

    const dayCount =
      Math.floor(
        (Date.parse(`${endDate}T00:00:00.000Z`) -
          Date.parse(`${startDate}T00:00:00.000Z`)) /
          DAY_MS,
      ) + 1;

    if (dayCount < 1 || dayCount > 31) {
      return res.status(400).json({
        success: false,
        message:
          "The nutrition history range must contain between 1 and 31 days.",
      });
    }

    const entries = await NutritionEntry.find({
      userId,
      localDate: { $gte: startDate, $lte: endDate },
    })
      .select(
        "_id localDate mealType name quantity quantityUnit calories proteinG carbsG fatG createdAt",
      )
      .sort({ localDate: 1, createdAt: 1 })
      .lean();
    const entriesByDate = new Map<string, typeof entries>();

    for (const entry of entries) {
      const dailyEntries = entriesByDate.get(entry.localDate) ?? [];
      dailyEntries.push(entry);
      entriesByDate.set(entry.localDate, dailyEntries);
    }

    const days = [];

    for (let date = startDate; date <= endDate; date = addDays(date, 1)) {
      const dayEntries = entriesByDate.get(date) ?? [];
      const totals = dayEntries.reduce(
        (dailyTotals, entry) => ({
          calories: dailyTotals.calories + entry.calories,
          proteinG: dailyTotals.proteinG + entry.proteinG,
          carbsG: dailyTotals.carbsG + entry.carbsG,
          fatG: dailyTotals.fatG + entry.fatG,
        }),
        emptyNutritionTotals(),
      );

      days.push({ date, totals, entries: dayEntries });
    }

    return res.status(200).json({
      success: true,
      startDate,
      endDate,
      days,
    });
  } catch (error) {
    console.error("Get nutrition history error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch nutrition history.",
    });
  }
};

// GET /api/nutrition?date=YYYY-MM-DD
export const getNutritionDashboard = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const { date } = req.query;

    if (!isValidDate(date)) {
      return res.status(400).json({
        success: false,
        message: "A valid date is required (YYYY-MM-DD).",
      });
    }

    const [profile, entries] = await Promise.all([
      NutritionProfile.findOne({ userId }).lean(),
      NutritionEntry.find({ userId, localDate: date })
        .sort({ createdAt: 1 })
        .lean(),
    ]);

    const totals = entries.reduce(
      (total, entry) => ({
        calories: total.calories + entry.calories,
        proteinG: total.proteinG + entry.proteinG,
        carbsG: total.carbsG + entry.carbsG,
        fatG: total.fatG + entry.fatG,
      }),
      { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
    );

    return res.status(200).json({
      success: true,
      date,
      profile: {
        ...getProfileResponse(profile),
        goals: getGoalsForDate(profile, date),
      },
      totals,
      entries,
    });
  } catch (error) {
    console.error("Get nutrition dashboard error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch nutrition data.",
    });
  }
};

// PATCH /api/nutrition/profile
export const updateNutritionProfile = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const {
      currentWeightKg,
      goalsMode,
      goals,
      effectiveFrom: requestedEffectiveFrom,
    } = req.body ?? {};
    const effectiveFrom =
      requestedEffectiveFrom ?? new Date().toISOString().slice(0, 10);

    const validWeight =
      currentWeightKg === null || isNumberInRange(currentWeightKg, 20, 350);

    if (
      !validWeight ||
      !isValidDate(effectiveFrom) ||
      (goalsMode !== "suggested" && goalsMode !== "custom") ||
      (goalsMode === "suggested" && !isNumberInRange(currentWeightKg, 20, 350))
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid weight and nutrition goal mode.",
      });
    }

    const update: {
      currentWeightKg: number | null;
      goalsMode: "suggested" | "custom";
      caloriesGoal?: number;
      proteinGoalG?: number;
      carbsGoalG?: number;
      fatGoalG?: number;
    } = { currentWeightKg, goalsMode };

    if (goalsMode === "custom") {
      if (
        typeof goals !== "object" ||
        goals === null ||
        !Number.isSafeInteger(goals.calories) ||
        goals.calories < 1 ||
        goals.calories > 15000 ||
        !Number.isSafeInteger(goals.proteinG) ||
        goals.proteinG < 0 ||
        goals.proteinG > 1000 ||
        !Number.isSafeInteger(goals.carbsG) ||
        goals.carbsG < 0 ||
        goals.carbsG > 1000 ||
        !Number.isSafeInteger(goals.fatG) ||
        goals.fatG < 0 ||
        goals.fatG > 1000
      ) {
        return res.status(400).json({
          success: false,
          message: "Please enter valid calorie and macro goals.",
        });
      }

      update.caloriesGoal = goals.calories;
      update.proteinGoalG = goals.proteinG;
      update.carbsGoalG = goals.carbsG;
      update.fatGoalG = goals.fatG;
    }

    const existingProfile = await NutritionProfile.findOne({ userId }).lean();
    const previousGoals = getProfileResponse(existingProfile).goals;
    let goalHistory = (existingProfile?.goalHistory ?? []).map(
      (entry: DatedNutritionGoals) => ({
        effectiveFrom: entry.effectiveFrom,
        goals: { ...entry.goals },
      }),
    );

    if (!goalHistory.length && previousGoals) {
      const firstEntry = await NutritionEntry.findOne({ userId })
        .sort({ localDate: 1 })
        .select("localDate")
        .lean();

      goalHistory.push({
        effectiveFrom: firstEntry?.localDate ?? effectiveFrom,
        goals: previousGoals,
      });
    }

    const nextGoals =
      goalsMode === "custom" ? goals : getSuggestedGoals(currentWeightKg);
    goalHistory = replaceNutritionGoalsForDate(goalHistory, {
      effectiveFrom,
      goals: nextGoals,
    });

    const profileFilter = existingProfile?.updatedAt
      ? { userId, updatedAt: existingProfile.updatedAt }
      : { userId };
    const profile = await NutritionProfile.findOneAndUpdate(
      profileFilter,
      { $set: { ...update, goalHistory } },
      {
        returnDocument: "after",
        upsert: !existingProfile,
        runValidators: true,
      },
    ).lean();

    if (!profile) {
      return res.status(409).json({
        success: false,
        message: "Nutrition goals changed while saving. Please try again.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Nutrition settings saved successfully.",
      profile: getProfileResponse(profile),
    });
  } catch (error) {
    console.error("Update nutrition profile error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to save nutrition settings.",
    });
  }
};

// POST /api/nutrition/meals
export const createNutritionEntry = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);

    const {
      localDate,
      mealType,
      name,
      quantity,
      quantityUnit,
      calories,
      proteinG,
      carbsG,
      fatG,
    } = req.body ?? {};

    if (
      !isValidDate(localDate) ||
      !["Breakfast", "Lunch", "Snack", "Dinner"].includes(mealType) ||
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 80 ||
      !isNumberInRange(quantity, 0.1, 1000000) ||
      !["g", "ml"].includes(quantityUnit) ||
      !isNumberInRange(calories, 0, 1000000) ||
      !isNumberInRange(proteinG, 0, 1000000) ||
      !isNumberInRange(carbsG, 0, 1000000) ||
      !isNumberInRange(fatG, 0, 1000000) ||
      calories + proteinG + carbsG + fatG === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid meal name, date, and nutrition values.",
      });
    }

    const entry = await NutritionEntry.create({
      userId,
      localDate,
      mealType,
      name: name.trim(),
      quantity,
      quantityUnit,
      calories,
      proteinG,
      carbsG,
      fatG,
    });

    return res.status(201).json({
      success: true,
      message: "Meal added successfully.",
      entry,
    });
  } catch (error) {
    console.error("Create nutrition entry error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to add meal.",
    });
  }
};

// DELETE /api/nutrition/meals/:id
export const deleteNutritionEntry = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meal entry ID.",
      });
    }

    const entry = await NutritionEntry.findOneAndDelete({
      _id: id,
      userId,
    });

    if (!entry) {
      return res.status(404).json({
        success: false,
        message: "Meal entry not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Meal removed successfully.",
    });
  } catch (error) {
    console.error("Delete nutrition entry error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to remove meal.",
    });
  }
};
