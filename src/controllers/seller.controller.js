import Product from "../models/Product.model.js";
import Order from "../models/Order.model.js";
import sendEmail from "../utils/sendEmail.js";
import User from "../models/User.model.js";

/**
 * @desc    Seller dashboard stats
 * @route   GET /api/seller/dashboard
 * @access  Seller
 */
export const getSellerDashboard = async (req, res) => {
  try {
    const sellerId = req.user._id;

    // 🧮 Total Products
    const totalProducts = await Product.countDocuments({
      seller: sellerId,
    });

    // 📦 Orders for seller products
    const orders = await Order.find({
      "orderItems.seller": sellerId,
    });

    // Auto-advance statuses for these orders
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    for (const o of orders) {
      if (o.orderStatus === "cancelled") continue;
      const ageDays = Math.floor((now - new Date(o.createdAt).getTime()) / dayMs);
      let next = o.orderStatus;
      if (ageDays >= 4) next = "delivered";
      else if (ageDays >= 3) next = "shipped";
      else if (ageDays >= 1) next = "processing";
      else next = "pending";
      if (next !== o.orderStatus) {
        o.orderStatus = next;
        await o.save();
      }
    }

    const totalOrders = orders.length;

    // ⏳ Pending Orders
    const pendingOrders = orders.filter(
      (o) => o.orderStatus === "processing"
    ).length;


    // 💰 Earnings (include COD and paid, exclude cancelled)
    let totalEarnings = 0;
    orders.forEach((order) => {
      if (order.orderStatus === "cancelled") return;
      if (order.isPaid || order.paymentMethod === "COD") {
        order.orderItems.forEach((item) => {
          if (item.seller.toString() === sellerId.toString()) {
            totalEarnings += item.price * item.quantity;
          }
        });
      }
    });


    res.json({
      success: true,
      stats: {
        totalProducts,
        totalOrders,
        pendingOrders,
        totalEarnings,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Dashboard data error",
    });
  }
};
export const getSellerOrders = async (req, res) => {
  try {
    const orders = await Order.find({
      "orderItems.seller": req.user._id,
    })
      .populate("user", "name email")
      .populate("orderItems.product", "title images price")
      .sort({ createdAt: -1 });

    // Auto-advance statuses for these orders
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    for (const o of orders) {
      if (o.orderStatus === "cancelled") continue;
      const ageDays = Math.floor((now - new Date(o.createdAt).getTime()) / dayMs);
      let next = o.orderStatus;
      if (ageDays >= 4) next = "delivered";
      else if (ageDays >= 3) next = "shipped";
      else if (ageDays >= 1) next = "processing";
      else next = "pending";
      if (next !== o.orderStatus) {
        o.orderStatus = next;
        await o.save();
      }
    }

    res.status(200).json({
      success: true,
      orders,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch seller orders",
    });
  }
};

/**
 * @desc    Get seller profile
 * @route   GET /api/seller/profile
 * @access  Seller
 */
export const getSellerProfile = async (req, res) => {
  try {
    const u = await User.findById(req.user._id).select("name email role profileImage shopName isVerified isActive createdAt");
    res.json({
      success: true,
      name: u.name,
      email: u.email,
      role: u.role,
      profileImage: u.profileImage || "",
      shopName: u.shopName || "",
      isVerified: u.isVerified,
      isActive: u.isActive,
      createdAt: u.createdAt,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to load profile" });
  }
};
/**
 * @desc    Seller cancels his order items
 * @route   PUT /api/seller/orders/:id/cancel
 */
export const cancelSellerOrder = async (req, res) => {
  try {
    const sellerId = req.user._id;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (!["pending", "processing"].includes(order.orderStatus)) {
      return res.status(400).json({
        message: "Order cannot be cancelled now",
      });
    }

    // 🔒 Check seller owns at least one item
    const hasSellerItem = order.orderItems.some(
      (item) => item.seller.toString() === sellerId.toString()
    );

    if (!hasSellerItem) {
      return res.status(403).json({
        message: "Not authorized to cancel this order",
      });
    }

    // 🔄 Restore stock
    for (const item of order.orderItems) {
      if (item.seller.toString() === sellerId.toString()) {
        await Product.findByIdAndUpdate(item.product, {
          $inc: { stock: item.quantity },
        });
      }
    }

    order.orderStatus = "cancelled";
    order.cancelledBy = "seller";
    order.cancelledAt = new Date();
    if (req.body?.reason) order.cancellationReason = req.body.reason;
    await order.save();

    try {
      // ensure we have user email
      const to = order.userEmail;
      if (to) {
        await sendEmail({
          to,
          subject: `Order cancelled by seller #${order._id.toString().slice(-8)}`,
          html: `<p>Hello ${order.userName || ""},</p>
                 <p>We're sorry. Your order has been cancelled by the seller.</p>
                 ${order.cancellationReason ? `<p>Reason: ${order.cancellationReason}</p>` : ""}
                 <p>Order ID: <strong>${order._id}</strong></p>`,
        });
      }
    } catch (_) {}

    res.json({
      success: true,
      message: "Order cancelled successfully",
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to cancel order" });
  }
};
/**
 * @desc    Update seller profile (name, shopName, profile image)
 * @route   PUT /api/seller/profile
 * @access  Seller
 */
export const updateSellerProfile = async (req, res) => {
  try {
    const user = req.user;

    user.name = req.body.name || user.name;
    if (typeof req.body.shopName === "string") {
      user.shopName = req.body.shopName || user.shopName;
    }

    // image from multer / cloudinary
    if (req.file) {
      user.profileImage = req.file.path; // or secure_url
    }

    await user.save();

    res.json({
      success: true,
      message: "Profile updated successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        profileImage: user.profileImage,
        shopName: user.shopName,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Profile update failed",
    });
  }
};
