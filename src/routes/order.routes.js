import express from "express";
import {
  createOrder,
  getMyOrders,
  getOrderById,
  updateShippingAddress,
  cancelMyOrder,
  deleteMyOrder,
} from "../controllers/order.controller.js";
import { protect } from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/", protect, createOrder);
router.get("/my-orders", protect, getMyOrders);

// ORDER DETAILS
router.get("/:id", protect, getOrderById);

// UPDATE ADDRESS
router.put("/:id/address", protect, updateShippingAddress);

// CANCEL ORDER
router.put("/:id/cancel", protect, cancelMyOrder);

// DELETE CANCELLED ORDER
router.delete("/:id", protect, deleteMyOrder);

export default router;
