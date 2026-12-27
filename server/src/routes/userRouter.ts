import { Router } from "express";
import {
  getUsers,
  getUser,
  getCurrentUser,
  updateMeController,
  createUserController,
  updateUserController,
  deleteUserController,
  loginController,
  addLessonController,
  removeLessonController,
  setUserRoleController,
  setUserPaidController,
  setUserLanguageController,
} from "../controllers/userController.js";
import { authorize } from "../middlewares/authorize.js";
import { authenticate } from "../middlewares/auth.js";

const router = Router();

router.post("/signup", createUserController);
router.post("/login", loginController);

// "/me" routes must come before "/:id" so "me" is not treated as an id
router.get("/me", authenticate, getCurrentUser);
router.put("/me", authenticate, updateMeController);

router.get("/", authenticate, authorize("admin"), getUsers);
router.get("/:id", authenticate, getUser);
// Only regular users register for lessons; anyone may cancel a registration they have
router.post("/add-lesson", authenticate, authorize("user"), addLessonController);
router.post("/remove-lesson", authenticate, removeLessonController);
router.put("/:id/language", authenticate, setUserLanguageController);

router.put("/:id", authenticate, authorize("admin"), updateUserController);
router.delete("/:id", authenticate, authorize("admin"), deleteUserController);
router.put("/:id/role", authenticate, authorize("admin"), setUserRoleController);
router.put("/:id/paid", authenticate, authorize("admin"), setUserPaidController);

export default router;
