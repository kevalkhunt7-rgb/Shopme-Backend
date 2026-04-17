import express from "express";
import { protect } from "../middleware/auth.middleware.js";
import {
  toggleWishlist,
  getWishlist,
} from "../controllers/wishlist.controller.js";

const router = express.Router();

router.post("/:productId", protect, toggleWishlist);
router.get("/", protect, getWishlist);

export default router;
