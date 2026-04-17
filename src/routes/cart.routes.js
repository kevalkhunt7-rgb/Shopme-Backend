import express from "express";
import {
  getCart,
  addToCart,
  removeFromCart,
  updateQty,
} from "../controllers/cart.controller.js";
import { protect, authorize } from "../middleware/auth.middleware.js";

const router = express.Router();

router.use(protect);
router.use(authorize("user", "seller"));

router.get("/", getCart);
router.post("/", addToCart);
router.put("/qty", updateQty);
router.delete("/:productId", removeFromCart);

export default router;

