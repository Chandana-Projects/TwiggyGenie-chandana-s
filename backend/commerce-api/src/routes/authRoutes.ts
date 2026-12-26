
import { Router } from "express";

import {
  signup,
  login,
  createEvalToken,
  getProfile,
  updateProfile
} from "../controllers/authController.js";

import { authenticate } from "../middleware/authMiddleware.js";

const router = Router();

// Public authentication routes
router.post("/signup", signup);
router.post("/login", login);

// Mandatory hackathon evaluation endpoint
router.post("/eval/token", createEvalToken);

// Protected profile routes
router.get("/profile", authenticate, getProfile);
router.patch("/profile", authenticate, updateProfile);

export default router;
