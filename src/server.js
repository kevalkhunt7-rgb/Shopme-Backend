import "./config/env.js"; // 🔥 MUST be FIRST

import dns from "dns";
dns.setServers(["1.1.1.1", "8.8.8.8"]);
import mongoose from "mongoose";
import cors from 'cors'

import app from "./app.js";
import connectDB from "./config/db.js";
import Product from "./models/Product.model.js";

app.use(
  cors({
    origin: ["http://localhost:5173", "http://localhost:5174", "http://localhost:5175"],
    credentials: true,
  })
);
// Connect to MongoDB
connectDB();

// Ensure indexes are created for search (text index, filters)
Product.syncIndexes()
  .then(() => {
    console.log("✅ Product indexes synced");
  })
  .catch((err) => {
    console.error("⚠️ Failed to sync Product indexes:", err.message);
  });

const PORT = process.env.PORT || 5000;

// Start server
app.listen(PORT, () => {
  console.log(
    `🚀 ShopMe Backend running in ${process.env.NODE_ENV || "development"} mode on port ${PORT}`
  );
});

// Handle unhandled promise rejections
process.on("unhandledRejection", (err) => {
  console.error("Unhandled Rejection:", err.message);
  process.exit(1);
});
