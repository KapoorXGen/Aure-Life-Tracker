import { Router } from "express";
import { isAuthenticated } from "../middleware/auth.middleware.js";

import {
  getTasks,
  createTask,
  updateTask,
  toggleTask,
  deleteTask,
} from "../controllers/todo.controller.js";

const router = Router();

router.use(isAuthenticated);

router.get("/", getTasks);
router.post("/", createTask);
router.patch("/:id", updateTask);
router.patch("/:id/toggle", toggleTask);
router.delete("/:id", deleteTask);

export default router;