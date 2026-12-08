import { Router } from "express";

import { isAuthenticated } from "../middleware/auth.middleware.js";
import {
  createNutritionEntry,
  deleteNutritionEntry,
  getNutritionDashboard,
  getNutritionHistory,
  getNutritionOverview,
  updateNutritionProfile,
} from "../controllers/nutrition.controller.js";

const router = Router();

router.use(isAuthenticated);

router.get("/", getNutritionDashboard);
router.get("/overview", getNutritionOverview);
router.get("/history", getNutritionHistory);
router.patch("/profile", updateNutritionProfile);
router.post("/meals", createNutritionEntry);
router.delete("/meals/:id", deleteNutritionEntry);

export default router;
