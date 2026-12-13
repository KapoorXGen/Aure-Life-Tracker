import express from "express";
import cors from "cors";

import authRoutes from "./routes/auth.routes.js";
import todoRoutes from "./routes/todo.routes.js";
import sessionConfig from "./config/session.js";
import waterRoutes from "./routes/water.routes.js";
import nutritionRoutes from "./routes/nutrition.routes.js";
import workoutRoutes from "./routes/workout.routes.js";

const app = express();

app.set("trust proxy", 1);

const allowedOrigins = [
  "http://localhost:3000",
  "https://aure-life-tracker.vercel.app",
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(sessionConfig);

app.use("/api/auth", authRoutes);
app.use("/api/todos", todoRoutes);
app.use("/api/water", waterRoutes);
app.use("/api/nutrition", nutritionRoutes);
app.use("/api/workouts", workoutRoutes);

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Aure API server is running!",
  });
});

export default app;