import { Router } from "express";

import { isAuthenticated } from "../middleware/auth.middleware.js";

import {
  getWaterDashboard,
  logWater,
  updateWaterGoal,
  deleteWaterLog,
  getWaterOverview,
  updateWaterLog,
} from "../controllers/water.controller.js";

const router = Router();

router.use(isAuthenticated);

router.get("/", getWaterDashboard);
router.get("/overview", getWaterOverview);
router.post("/logs", logWater);
router.patch("/goal", updateWaterGoal);
router.patch("/logs/:id", updateWaterLog);
router.delete("/logs/:id", deleteWaterLog);

export default router;
