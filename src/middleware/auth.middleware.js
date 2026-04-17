import jwt from "jsonwebtoken";
import User from "../models/User.model.js";

/**
 * 🔐 Protect Routes
 */
export const protect = async (req, res, next) => {
  try {
    let token;

    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Not authorized, token missing",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log("Token decoded:", { id: decoded.id, role: decoded.role });

    /* =========================
       ✅ ADMIN TOKEN (ENV BASED)
    ========================== */
    if (decoded.role === "admin") {
      
      req.user = {
        id: "admin",
        name: "Admin",
        email: decoded.email,
        role: "admin",
        isActive: true,
      };
      return next();
    }

    /* =========================
       👤 USER / SELLER TOKEN
    ========================== */
    console.log("Looking up user with ID:", decoded.id);
    const user = await User.findById(decoded.id).select("-password");

    if (!user) {
      console.log("User not found for ID:", decoded.id);
      return res.status(401).json({
        success: false,
        message: "User not found",
      });
    }

    if (!user.isActive) {
      console.log("User is inactive:", decoded.id);
      return res.status(401).json({
        success: false,
        message: "User account is inactive",
      });
    }

    console.log("User found:", { id: user._id, role: user.role, isActive: user.isActive });

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Not authorized, token invalid",
      error: error.message,
    });
  }
};

/**
 * 🛡️ Role-based authorization
 */
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }
    next();
  };
};
