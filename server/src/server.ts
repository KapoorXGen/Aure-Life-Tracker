import "dotenv/config";
import type { Request, Response } from "express";
import app from "./app.js";
import connectDB from "./config/mongodb.js";

let dbConnection: Promise<void> | null = null;

async function ensureDBConnection() {
  if (!dbConnection) {
    dbConnection = connectDB().catch((error) => {
      dbConnection = null;
      throw error;
    });
  }

  await dbConnection;
}

export default async function handler(req: Request, res: Response) {
  try {
    await ensureDBConnection();
    return app(req, res);
  } catch (error) {
    console.error("Database connection failed:", error);

    return res.status(503).json({
      success: false,
      message: "Database connection unavailable",
    });
  }
}