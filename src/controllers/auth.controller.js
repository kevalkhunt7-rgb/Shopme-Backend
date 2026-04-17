import jwt from "jsonwebtoken";
import User from "../models/User.model.js";

/**
 * 🔑 Generate JWT Token
 */
const generateToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
};

/**
 * 📝 REGISTER (User / Seller)
 */
export const register = async (req, res, next) => {
  try {
    const { name, email, password, role, shopName } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    if (role === "admin") {
      return res.status(403).json({
        success: false,
        message: "Admin registration is not allowed",
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User already exists with this email",
      });
    }

    const payload = {
      name,
      email,
      password,
      role: role === "seller" ? "seller" : "user",
    };
    if (payload.role === "seller" && shopName) {
      payload.shopName = shopName;
    }
    const user = await User.create(payload);

    const token = generateToken({
      id: user._id,
      role: user.role,
    });

    res.status(201).json({
      success: true,
      message:
        user.role === "seller"
          ? "Seller registered successfully"
          : "User registered successfully",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        shopName: user.shopName || "",
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 🔐 LOGIN (Admin / User / Seller)
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const inputEmail = String(email).trim().toLowerCase();
    const inputPassword = String(password).trim();

    /* ================================
       🔐 ADMIN LOGIN (ENV)
    ================================= */
    const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
    const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

    if (ADMIN_EMAIL && ADMIN_PASSWORD) {
      const envEmail = ADMIN_EMAIL.trim().toLowerCase();
      const envPassword = ADMIN_PASSWORD.trim();

      if (inputEmail === envEmail && inputPassword === envPassword) {
        const token = generateToken({
          id: "admin",
          email: ADMIN_EMAIL,
          role: "admin",
        });

        return res.status(200).json({
          success: true,
          message: "Admin login successful",
          token,
          user: {
            id: "admin",
            name: "Admin",
            email: ADMIN_EMAIL,
            role: "admin",
          },
        });
      }
    }

    /* ================================
       👤 USER / SELLER LOGIN
    ================================= */
    const user = await User.findOne({ email: inputEmail }).select("+password");

    if (!user || !(await user.comparePassword(inputPassword))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Account is disabled",
      });
    }

    const token = generateToken({
      id: user._id,
      role: user.role,
    });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        shopName: user.shopName || "",
      },
    });
  } catch (error) {
    next(error);
  }
};
