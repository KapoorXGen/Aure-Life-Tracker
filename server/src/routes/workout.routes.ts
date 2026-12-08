import { Router } from "express";

import { isAuthenticated } from "../middleware/auth.middleware.js";
import {
  archiveWorkoutPlan,
  createWorkoutPlan,
  editWorkoutPlan,
  getWorkoutDashboard,
  getWorkoutPlan,
  getWorkoutPlans,
  getWorkoutOverview,
  updateWorkoutExerciseCompletion,
} from "../controllers/workout.controller.js";

const router = Router();

router.use(isAuthenticated);

router.get("/", getWorkoutDashboard);
router.get("/overview", getWorkoutOverview);
router.get("/plans", getWorkoutPlans);
router.get("/plans/:id", getWorkoutPlan);
router.post("/plans", createWorkoutPlan);
router.delete("/plans/:id", archiveWorkoutPlan);
router.patch("/plans/:id", editWorkoutPlan);
router.patch("/completion", updateWorkoutExerciseCompletion);

export default router;
