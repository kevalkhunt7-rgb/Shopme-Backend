import express from "express";
import { protect } from "../middleware/auth.middleware.js";
import { getMyProfile } from "../controllers/user.controller.js";

const router = express.Router();

/**
 * @route   GET /api/users/me
 * @desc    Get logged-in user profile
 * @access  Private
 */
router.get("/me", protect, getMyProfile);

export default router;
