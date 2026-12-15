import { Router } from "express";

import {
  getStudiesState,
  saveStudiesState,
} from "../controllers/studies.controller.js";
import { isAuthenticated } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/", isAuthenticated, getStudiesState);
router.put("/", isAuthenticated, saveStudiesState);

export default router;
