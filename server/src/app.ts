import express from "express";
import cors from "cors";

import connectDB from "./config/mongodb.js";
import authRoutes from "./routes/auth.routes.js";
import todoRoutes from "./routes/todo.routes.js";
import sessionConfig from "./config/session.js";
import waterRoutes from "./routes/water.routes.js";
import nutritionRoutes from "./routes/nutrition.routes.js";
import workoutRoutes from "./routes/workout.routes.js";
import studiesRoutes from "./routes/studies.routes.js";

const app = express();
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

app.set("trust proxy", 1);

const allowedOrigins = (
  process.env.CORS_ORIGINS ?? "http://localhost:3000,https://aure-life-tracker.vercel.app"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Aure API server is running!",
  });
});

app.use(async (_req, res, next) => {
  try {
    await ensureDBConnection();
    next();
  } catch (error) {
    console.error("Database connection failed:", error);

    res.status(503).json({
      success: false,
      message: "Database connection unavailable",
    });
  }
});

app.use(sessionConfig);

app.use("/api/auth", authRoutes);
app.use("/api/todos", todoRoutes);
app.use("/api/water", waterRoutes);
app.use("/api/nutrition", nutritionRoutes);
app.use("/api/workouts", workoutRoutes);
app.use("/api/studies", studiesRoutes);

export default app;