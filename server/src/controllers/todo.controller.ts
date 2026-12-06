import type { Request, Response } from "express";
import mongoose from "mongoose";
import Task from "../models/Task.js";

const getUserId = (req: Request): string => {
  return req.session.userId!;
};

const validDate = (value: unknown): value is string =>
  typeof value === "string" &&
  (value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value));

const validTaskInput = (body: any) =>
  typeof body.title === "string" &&
  body.title.trim().length > 0 &&
  body.title.trim().length <= 200 &&
  typeof body.category === "string" &&
  body.category.trim().length > 0 &&
  Number.isSafeInteger(body.priority) &&
  body.priority >= 1 &&
  ["Once", "Daily", "Custom"].includes(body.repeat) &&
  validDate(body.dueDate) &&
  (body.repeat !== "Custom" || body.dueDate !== "");

const manualTaskFilter = (userId: string) => ({
  userId,
  sourceType: "manual",
});

export const getTasks = async (req: Request, res: Response) => {
  try {
    const tasks = await Task.find({
      userId: getUserId(req),
    }).sort({ priority: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      tasks,
    });
  } catch (error) {
    console.error("Get tasks error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch tasks.",
    });
  }
};

export const createTask = async (req: Request, res: Response) => {
  try {
    if (!validTaskInput(req.body)) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid task details.",
      });
    }

    const task = await Task.create({
      ...req.body,
      title: req.body.title.trim(),
      category: req.body.category.trim(),
      userId: getUserId(req),
      sourceType: "manual",
      completed: false,
      completedDate: "",
      time: "—",
    });

    return res.status(201).json({
      success: true,
      task,
    });
  } catch (error) {
    console.error("Create task error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create task.",
    });
  }
};

export const updateTask = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id) || !validTaskInput(req.body)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID or task details.",
      });
    }

    const task = await Task.findOneAndUpdate(
      {
        _id: id,
        ...manualTaskFilter(getUserId(req)),
      },
      {
        title: req.body.title.trim(),
        category: req.body.category.trim(),
        priority: req.body.priority,
        repeat: req.body.repeat,
        dueDate: req.body.dueDate,
        ...(req.body.repeat !== "Daily" ? { completedDate: "" } : {}),
      },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Manual task not found.",
      });
    }

    return res.status(200).json({
      success: true,
      task,
    });
  } catch (error) {
    console.error("Update task error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update task.",
    });
  }
};

export const toggleTask = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { completed, date } = req.body ?? {};

    if (
      !mongoose.isValidObjectId(id) ||
      typeof completed !== "boolean" ||
      !validDate(date) ||
      !date
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid completion details.",
      });
    }

    const task = await Task.findOne({
      _id: id,
      ...manualTaskFilter(getUserId(req)),
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Manual task not found.",
      });
    }

    if (task.repeat === "Daily") {
      task.completedDate = completed ? date : "";
    } else {
      task.completed = completed;
    }

    await task.save();

    return res.status(200).json({
      success: true,
      task,
    });
  } catch (error) {
    console.error("Toggle task error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update task completion.",
    });
  }
};

export const deleteTask = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID.",
      });
    }

    const task = await Task.findOneAndDelete({
      _id: id,
      ...manualTaskFilter(getUserId(req)),
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Manual task not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Task deleted successfully.",
    });
  } catch (error) {
    console.error("Delete task error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete task.",
    });
  }
};