import express from "express";
import {
  createProduct,
  getAllProducts,
  getMyProducts,
  getSingleProduct,
  updateProduct,
  deleteProduct,
  searchProducts,
} from "../controllers/product.controller.js";

import { addReview } from "../controllers/review.controller.js";
import { protect } from "../middleware/auth.middleware.js";

const router = express.Router();

// 🔍 SEARCH (ALWAYS FIRST)
router.get("/search", searchProducts);

// 🧑‍💼 SELLER ROUTES (STATIC PATHS FIRST)
router.get("/my/products", protect, getMyProducts);
router.post("/", protect, createProduct);

// 🌍 PUBLIC ROUTES
router.get("/", getAllProducts);

// 📦 SINGLE PRODUCT (KEEP LAST)
router.get("/:id", getSingleProduct);
router.put("/:id", protect, updateProduct);
router.delete("/:id", protect, deleteProduct);

// ⭐ REVIEWS
router.post("/:id/reviews", protect, addReview);

export default router;
