import type { Request, Response } from "express";
import mongoose from "mongoose";

import StudiesState from "../models/StudiesState.js";

const MAX_STUDIES_SIZE_BYTES = 1_000_000;
const emptyStudiesState = { plans: [], records: [] };

const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const isStudiesState = (
  value: unknown,
): value is { plans: Record<string, unknown>[]; records: Record<string, unknown>[] } =>
  isObject(value) &&
  Array.isArray(value.plans) &&
  value.plans.every(isObject) &&
  Array.isArray(value.records) &&
  value.records.every(isObject);

const getUserId = (req: Request) => req.session.userId;

export const getStudiesState = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Please log in to access your study plans.",
      });
    }

    const savedState = await StudiesState.findOne({ userId }).lean();

    return res.status(200).json({
      success: true,
      studies: savedState?.state ?? emptyStudiesState,
    });
  } catch (error) {
    console.error("Loading Studies state failed:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load your study plans.",
    });
  }
};

export const saveStudiesState = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Please log in to save your study plans.",
      });
    }

    const studies = req.body?.studies as unknown;
    if (!isStudiesState(studies)) {
      return res.status(400).json({
        success: false,
        message: "Study plan data has an invalid format.",
      });
    }

    const serializedState = JSON.stringify(studies);
    if (
      !serializedState ||
      Buffer.byteLength(serializedState, "utf8") > MAX_STUDIES_SIZE_BYTES
    ) {
      return res.status(413).json({
        success: false,
        message: "Study plan data is too large to save.",
      });
    }

    const filter = { userId };
    const update = { $set: { state: studies } };
    let savedState;

    try {
      savedState = await StudiesState.findOneAndUpdate(filter, update, {
        new: true,
        upsert: true,
        runValidators: true,
      });
    } catch (error) {
      if (
        typeof error !== "object" ||
        error === null ||
        !("code" in error) ||
        error.code !== 11000
      ) {
        throw error;
      }

      savedState = await StudiesState.findOneAndUpdate(filter, update, {
        new: true,
        runValidators: true,
      });
      if (!savedState) throw error;
    }

    return res.status(200).json({
      success: true,
      studies: savedState?.state ?? studies,
    });
  } catch (error) {
    console.error("Saving Studies state failed:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to save your study plans.",
    });
  }
};
