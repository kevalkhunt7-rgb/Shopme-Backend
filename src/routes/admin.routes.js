import express from "express";
import { protect, authorize } from "../middleware/auth.middleware.js";
import {
  listUsers,
  listSellers,
  listOrders,
  salesReport,
  adminDashboard,
  adminUpdateOrderStatus,
  adminMarkOrderPaid,
  adminDeleteOrder,
} from "../controllers/admin.controller.js";
import upload from "../middleware/upload.middleware.js";
import {
  adminListOffers,
  createOffer,
  updateOffer,
  deleteOffer,
  toggleOffer,
} from "../controllers/offer.controller.js";
import {
  adminListCategories,
  createCategory,
  deleteCategory,
  toggleCategory,
  seedCategories,
} from "../controllers/category.controller.js";
import { verifySeller } from "../controllers/admin.controller.js";

const router = express.Router();

router.use(protect, authorize("admin"));

router.get("/users", listUsers);
router.get("/sellers", listSellers);
router.get("/orders", listOrders);
router.put("/orders/:id/status", adminUpdateOrderStatus);
router.put("/orders/:id/mark-paid", adminMarkOrderPaid);
router.delete("/orders/:id", adminDeleteOrder);
router.get("/reports/sales", salesReport);
router.get("/dashboard", adminDashboard);
router.get("/offers", adminListOffers);
router.post("/offers", upload.single("image"), createOffer);
router.put("/offers/:id", upload.single("image"), updateOffer);
router.delete("/offers/:id", deleteOffer);
router.put("/offers/:id/toggle", toggleOffer);
// Categories
router.get("/categories", adminListCategories);
router.post("/categories", createCategory);
router.delete("/categories/:id", deleteCategory);
router.put("/categories/:id/toggle", toggleCategory);
router.post("/categories/seed", seedCategories);
// Seller verification
router.put("/sellers/:id/verify", verifySeller);

export default router;
