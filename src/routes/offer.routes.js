import express from "express";
import { listActiveOffers } from "../controllers/offer.controller.js";

const router = express.Router();

// Public: list active offers for homepage
router.get("/", listActiveOffers);

export default router;
