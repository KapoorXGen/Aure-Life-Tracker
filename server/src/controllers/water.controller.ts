import type { Request, Response } from "express";
import mongoose from "mongoose";

import WaterLog from "../models/WaterLog.js";
import WaterGoal from "../models/WaterGoal.js";
import Task from "../models/Task.js";

const DEFAULT_GOAL_ML = 2500;

const getUserId = (req: Request): string => req.session.userId!;

const isValidDate = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

const syncWaterTodoTask = async (
  userId: string,
  date: string,
  completed: boolean,
) => {
  const sourceId = `water-${date}`;

  await Task.findOneAndUpdate(
    {
      userId,
      sourceType: "water",
      sourceId,
    },
    {
      $set: {
        completed: false,
        completedDate: completed ? date : "",
      },
      $setOnInsert: {
        userId,
        title: "Complete Water Intake",
        category: "Health",
        priority: 1,
        repeat: "Daily",
        dueDate: date,
        time: "—",
        sourceType: "water",
        sourceId,
      },
    },
    {
      upsert: true,
      new: true,
      runValidators: true,
    },
  );
};

const getGoalForDate = async (userId: string, date: string) => {
  let goal = await WaterGoal.findOne({
    userId,
    effectiveFrom: { $lte: date },
  }).sort({ effectiveFrom: -1 });

  if (!goal) {
    goal = await WaterGoal.create({
      userId,
      targetMl: DEFAULT_GOAL_ML,
      effectiveFrom: date,
    });
  }

  return goal;
};

// GET /api/water
export const getWaterDashboard = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const date = req.query.date;

    if (!isValidDate(date)) {
      return res.status(400).json({
        success: false,
        message: "A valid date is required (YYYY-MM-DD).",
      });
    }

    const goal = await getGoalForDate(userId, date);

    const logs = await WaterLog.find({
      userId,
      localDate: date,
    }).sort({ loggedAt: 1 });

    const totalMl = logs.reduce((total, log) => total + log.amountMl, 0);

    const completed = totalMl >= goal.targetMl;

    await syncWaterTodoTask(userId, date, completed);

    return res.status(200).json({
      success: true,
      date,
      goal: {
        targetMl: goal.targetMl,
        effectiveFrom: goal.effectiveFrom,
      },
      totalMl,
      remainingMl: Math.max(goal.targetMl - totalMl, 0),
      percentage: Math.round((totalMl / goal.targetMl) * 100),
      completed,
      glasses: Math.floor(totalMl / 250),
      logs,
    });
  } catch (error) {
    console.error("Get water dashboard error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch water intake data.",
    });
  }
};

// POST /api/water/logs
export const logWater = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const { amountMl, localDate, loggedAt } = req.body;

    if (
      !Number.isSafeInteger(amountMl) ||
      amountMl < 1 ||
      amountMl > 10000 ||
      !isValidDate(localDate) ||
      typeof loggedAt !== "string" ||
      Number.isNaN(Date.parse(loggedAt))
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid water intake details.",
      });
    }

    const log = await WaterLog.create({
      userId,
      amountMl,
      localDate,
      loggedAt: new Date(loggedAt),
    });

    const goal = await getGoalForDate(userId, localDate);

    const logs = await WaterLog.find({
      userId,
      localDate,
    });

    const totalMl = logs.reduce((total, item) => total + item.amountMl, 0);

    await syncWaterTodoTask(userId, localDate, totalMl >= goal.targetMl);

    return res.status(201).json({
      success: true,
      message: "Water intake logged successfully.",
      log,
      totalMl,
      completed: totalMl >= goal.targetMl,
    });
  } catch (error) {
    console.error("Log water error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to save water intake.",
    });
  }
};

// PATCH /api/water/goal
export const updateWaterGoal = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const { targetMl, effectiveFrom } = req.body;

    if (
      !Number.isSafeInteger(targetMl) ||
      targetMl < 250 ||
      targetMl > 10000 ||
      !isValidDate(effectiveFrom)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid daily goal and date.",
      });
    }

    const goal = await WaterGoal.findOneAndUpdate(
      { userId, effectiveFrom },
      { $set: { targetMl } },
      {
        new: true,
        upsert: true,
        runValidators: true,
      },
    );

    const logs = await WaterLog.find({
      userId,
      localDate: effectiveFrom,
    });

    const totalMl = logs.reduce((total, log) => total + log.amountMl, 0);

    await syncWaterTodoTask(userId, effectiveFrom, totalMl >= targetMl);

    return res.status(200).json({
      success: true,
      message: "Daily water goal updated successfully.",
      goal,
      totalMl,
      completed: totalMl >= targetMl,
    });
  } catch (error) {
    console.error("Update water goal error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update water goal.",
    });
  }
};

// DELETE /api/water/logs/:id
export const deleteWaterLog = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid water log ID.",
      });
    }

    const log = await WaterLog.findOneAndDelete({
      _id: id,
      userId,
    });

    if (!log) {
      return res.status(404).json({
        success: false,
        message: "Water log not found.",
      });
    }

    const goal = await getGoalForDate(userId, log.localDate);

    const remainingLogs = await WaterLog.find({
      userId,
      localDate: log.localDate,
    });

    const totalMl = remainingLogs.reduce(
      (total, item) => total + item.amountMl,
      0,
    );

    await syncWaterTodoTask(userId, log.localDate, totalMl >= goal.targetMl);

    return res.status(200).json({
      success: true,
      message: "Water log deleted successfully.",
      totalMl,
      completed: totalMl >= goal.targetMl,
    });
  } catch (error) {
    console.error("Delete water log error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete water log.",
    });
  }
};

type OverviewPeriod = "weekly" | "monthly" | "yearly";

const addDays = (date: string, amount: number): string => {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
};

const getMonthDate = (year: number, month: number, day: number) =>
  `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

export const getWaterOverview = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const period = req.query.period as OverviewPeriod;
    const selectedDate = req.query.date;

    if (
      !["weekly", "monthly", "yearly"].includes(period) ||
      !isValidDate(selectedDate)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid period and date.",
      });
    }

    const [year, month] = selectedDate.split("-").map(Number);

    let buckets: {
      label: string;
      startDate: string;
      endDate: string;
    }[] = [];

    if (period === "weekly") {
      const selected = new Date(`${selectedDate}T00:00:00.000Z`);
      const day = selected.getUTCDay();
      const mondayOffset = day === 0 ? -6 : 1 - day;
      const monday = addDays(selectedDate, mondayOffset);

      buckets = Array.from({ length: 7 }, (_, index) => {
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

      buckets = Array.from({ length: daysInMonth }, (_, index) => {
        const date = getMonthDate(year, month - 1, index + 1);

        return {
          label: String(index + 1),
          startDate: date,
          endDate: date,
        };
      });
    }

    if (period === "yearly") {
      buckets = Array.from({ length: 12 }, (_, index) => {
        const startDate = getMonthDate(year, index, 1);
        const lastDay = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
        const endDate = getMonthDate(year, index, lastDay);

        return {
          label: new Date(`${startDate}T00:00:00.000Z`).toLocaleDateString(
            "en-US",
            {
              month: "short",
              timeZone: "UTC",
            },
          ),
          startDate,
          endDate,
        };
      });
    }

    const firstDate = buckets[0].startDate;
    const lastDate = buckets[buckets.length - 1].endDate;

    const [logs, goals] = await Promise.all([
      WaterLog.find({
        userId,
        localDate: {
          $gte: firstDate,
          $lte: lastDate,
        },
      }).lean(),

      WaterGoal.find({
        userId,
        effectiveFrom: { $lte: lastDate },
      })
        .sort({ effectiveFrom: 1 })
        .lean(),
    ]);

    const intakeByDate = new Map<string, number>();

    for (const log of logs) {
      intakeByDate.set(
        log.localDate,
        (intakeByDate.get(log.localDate) ?? 0) + log.amountMl,
      );
    }

    const goalForDate = (date: string): number => {
      let target = DEFAULT_GOAL_ML;

      for (const goal of goals) {
        if (goal.effectiveFrom <= date) {
          target = goal.targetMl;
        } else {
          break;
        }
      }

      return target;
    };

    const results = buckets.map((bucket) => {
      let totalIntakeMl = 0;
      let totalTargetMl = 0;
      let completedDays = 0;

      for (
        let date = bucket.startDate;
        date <= bucket.endDate;
        date = addDays(date, 1)
      ) {
        const intake = intakeByDate.get(date) ?? 0;
        const target = goalForDate(date);

        totalIntakeMl += intake;
        totalTargetMl += target;

        if (intake >= target) {
          completedDays++;
        }
      }

      return {
        label: bucket.label,
        startDate: bucket.startDate,
        endDate: bucket.endDate,
        totalIntakeMl,
        totalTargetMl,
        completionPercentage:
          totalTargetMl > 0
            ? Math.round((totalIntakeMl / totalTargetMl) * 100)
            : 0,
        completedDays,
      };
    });

    const totalIntakeMl = results.reduce(
      (sum, item) => sum + item.totalIntakeMl,
      0,
    );

    const totalTargetMl = results.reduce(
      (sum, item) => sum + item.totalTargetMl,
      0,
    );

    const completedDays = results.reduce(
      (sum, item) => sum + item.completedDays,
      0,
    );

    const totalDays = results.reduce((sum, item) => {
      const start = new Date(`${item.startDate}T00:00:00.000Z`);
      const end = new Date(`${item.endDate}T00:00:00.000Z`);

      return sum + Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
    }, 0);

    return res.status(200).json({
      success: true,
      period,
      dateRange: {
        startDate: firstDate,
        endDate: lastDate,
      },
      summary: {
        totalIntakeMl,
        totalTargetMl,
        averageDailyIntakeMl:
          totalDays > 0 ? Math.round(totalIntakeMl / totalDays) : 0,
        completionPercentage:
          totalTargetMl > 0
            ? Math.round((totalIntakeMl / totalTargetMl) * 100)
            : 0,
        completedDays,
        totalDays,
        dailyGoalSuccessRate:
          totalDays > 0 ? Math.round((completedDays / totalDays) * 100) : 0,
      },
      bars: results,
    });
  } catch (error) {
    console.error("Get water overview error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to calculate water overview.",
    });
  }
};

// PATCH /api/water/logs/:id
export const updateWaterLog = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    const { amountMl } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid water log ID.",
      });
    }

    if (!Number.isSafeInteger(amountMl) || amountMl < 1 || amountMl > 10000) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid amount between 1 and 10,000 ml.",
      });
    }

    const log = await WaterLog.findOneAndUpdate(
      {
        _id: id,
        userId,
      },
      {
        $set: { amountMl },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!log) {
      return res.status(404).json({
        success: false,
        message: "Water log not found.",
      });
    }

    const goal = await getGoalForDate(userId, log.localDate);

    const logs = await WaterLog.find({
      userId,
      localDate: log.localDate,
    });

    const totalMl = logs.reduce((total, item) => total + item.amountMl, 0);

    const completed = totalMl >= goal.targetMl;

    await syncWaterTodoTask(userId, log.localDate, completed);

    return res.status(200).json({
      success: true,
      message: "Water entry updated successfully.",
      log,
      totalMl,
      completed,
    });
  } catch (error) {
    console.error("Update water log error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update water entry.",
    });
  }
};
