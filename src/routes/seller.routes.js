import express from "express";
import { protect, authorize } from "../middleware/auth.middleware.js";
import upload from "../middleware/upload.middleware.js";
import { cancelSellerOrder } from "../controllers/seller.controller.js";
import { createProduct, updateProductImages } from "../controllers/product.controller.js";
import {
  getSellerDashboard,
  getSellerOrders,
  getSellerProfile,
  updateSellerProfile,
} from "../controllers/seller.controller.js";

import Product from "../models/Product.model.js";

const router = express.Router();

/**
 * @route   POST /api/seller/products
 * @desc    Add new product (Seller only)
 */
router.post(
  "/products",
  protect,
  authorize("seller"),
  upload.array("images", 5),
  createProduct
);

/**
 * @route   PUT /api/seller/products/:id/images
 * @desc    Replace product images (Seller only)
 */
router.put(
  "/products/:id/images",
  protect,
  authorize("seller"),
  upload.array("images", 5),
  updateProductImages
);

/**
 * @route   GET /api/seller/products
 * @desc    Get logged-in seller products
 */
router.get(
  "/products",
  protect,
  authorize("seller"),
  async (req, res) => {
    const products = await Product.find({
      seller: req.user._id,
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  }
);

/**
 * @route   GET /api/seller/orders
 * @desc    Get orders for logged-in seller
 */
router.get(
  "/orders",
  protect,
  authorize("seller"),
  getSellerOrders
);
router.put(
  "/orders/:id/cancel",
  protect,
  authorize("seller"),
  cancelSellerOrder
);
// Profile
router.get(
  "/profile",
  protect,
  authorize("seller"),
  getSellerProfile
);
router.put(
  "/profile",
  protect,
  authorize("seller"),
  upload.single("profileImage"),
  updateSellerProfile
);
/**
 * @route   GET /api/seller/dashboard
 * @desc    Seller dashboard stats
 */
router.get(
  "/dashboard",
  protect,
  authorize("seller"),
  getSellerDashboard
);

export default router;
