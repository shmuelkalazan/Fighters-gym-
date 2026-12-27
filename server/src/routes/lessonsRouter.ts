import { Router } from "express";
import {
  getLessons,
  getLesson,
  createLessonController,
  updateLessonController,
  deleteLessonController,
} from "../controllers/lessonController.js";
import { authorize } from "../middlewares/authorize.js";
import { authenticate, optionalAuthenticate } from "../middlewares/auth.js";

const router = Router();

// Public, but the login (if any) decides whether student details are included
router.get("/", optionalAuthenticate, getLessons);
router.get("/:id", optionalAuthenticate, getLesson);

router.post("/", authenticate, authorize("trainer"), createLessonController);
router.put("/:id", authenticate, authorize("trainer"), updateLessonController);
router.delete("/:id", authenticate, authorize("trainer"), deleteLessonController);

export default router;
