import User from "../models/User.model.js";
import Order from "../models/Order.model.js";
import { sendEmail } from "../services/email.service.js";
import generateInvoice from "../utils/generateInvoice.js";
import Product from "../models/Product.model.js";

export const listUsers = async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 10;
  const skip = (page - 1) * limit;
  const search = (req.query.search || "").trim().toLowerCase();

  const filter = { role: "user" };
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
    ];
  }
  const total = await User.countDocuments(filter);
  const users = await User.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .select("name email role isActive createdAt");

  res.json({
    success: true,
    pagination: {
      total,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      limit,
    },
    users,
  });
};

export const listSellers = async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 10;
  const skip = (page - 1) * limit;
  const search = (req.query.search || "").trim().toLowerCase();

  const filter = { role: "seller" };
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
      { shopName: { $regex: search, $options: "i" } },
    ];
  }
  const total = await User.countDocuments(filter);
  const sellers = await User.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .select("name email role isActive isVerified shopName createdAt");

  res.json({
    success: true,
    pagination: {
      total,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      limit,
    },
    sellers,
  });
};

export const listOrders = async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // Auto-advance statuses globally before listing
  const now = new Date();
  const d1 = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000);
  const d3 = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
  const d4 = new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000);
  await Order.updateMany(
    { orderStatus: { $in: ["pending"] }, createdAt: { $lte: d1 } },
    { $set: { orderStatus: "processing" } }
  );
  await Order.updateMany(
    { orderStatus: { $in: ["pending", "processing"] }, createdAt: { $lte: d3 } },
    { $set: { orderStatus: "shipped" } }
  );
  await Order.updateMany(
    { orderStatus: { $in: ["pending", "processing", "shipped"] }, createdAt: { $lte: d4 } },
    { $set: { orderStatus: "delivered" } }
  );

  const total = await Order.countDocuments();
  const orders = await Order.find({})
    .populate("user", "name email")
    .populate("orderItems.product", "title price images")
    .populate("orderItems.seller", "name email")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  res.json({
    success: true,
    pagination: {
      total,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      limit,
    },
    orders,
  });
};

export const salesReport = async (req, res) => {
  const totalOrders = await Order.countDocuments();
  const paidOrCOD = await Order.find({
    orderStatus: { $ne: "cancelled" },
    $or: [{ isPaid: true }, { paymentMethod: "COD" }],
  }).select("totalPrice paidAt createdAt");
  const paidOrders = paidOrCOD.length;
  const totalRevenue = paidOrCOD.reduce((acc, o) => acc + (o.totalPrice || 0), 0);

  // Group by year-month
  const revenueByMonth = {};
  paidOrCOD.forEach((o) => {
    const d = o.paidAt || o.createdAt;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    revenueByMonth[key] = (revenueByMonth[key] || 0) + (o.totalPrice || 0);
  });

  res.json({
    success: true,
    report: {
      totalOrders,
      paidOrders,
      totalRevenue,
      revenueByMonth,
    },
  });
};

export const adminDashboard = async (req, res) => {
  // Auto-advance statuses globally before computing stats
  const now = new Date();
  const d1 = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000);
  const d3 = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
  const d4 = new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000);
  await Order.updateMany(
    { orderStatus: { $in: ["pending"] }, createdAt: { $lte: d1 } },
    { $set: { orderStatus: "processing" } }
  );
  await Order.updateMany(
    { orderStatus: { $in: ["pending", "processing"] }, createdAt: { $lte: d3 } },
    { $set: { orderStatus: "shipped" } }
  );
  await Order.updateMany(
    { orderStatus: { $in: ["pending", "processing", "shipped"] }, createdAt: { $lte: d4 } },
    { $set: { orderStatus: "delivered" } }
  );

  const totalProducts = await Product.countDocuments();
  const totalOrders = await Order.countDocuments();
  const pendingOrders = await Order.countDocuments({ orderStatus: "processing" });

  const paidOrCOD = await Order.find({
    orderStatus: { $ne: "cancelled" },
    $or: [{ isPaid: true }, { paymentMethod: "COD" }],
  }).select("totalPrice paidAt createdAt");
  const totalRevenue = paidOrCOD.reduce((acc, o) => acc + (o.totalPrice || 0), 0);

  const recentOrders = await Order.find({})
    .populate("user", "name email")
    .populate("orderItems.product", "title price")
    .sort({ createdAt: -1 })
    .limit(5);

  const revenueByMonth = {};
  paidOrCOD.forEach((o) => {
    const d = o.paidAt || o.createdAt;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    revenueByMonth[key] = (revenueByMonth[key] || 0) + (o.totalPrice || 0);
  });

  res.json({
    success: true,
    stats: {
      totalProducts,
      totalOrders,
      pendingOrders,
      totalRevenue,
    },
    recentOrders,
    revenueByMonth,
  });
};

export const adminUpdateOrderStatus = async (req, res) => {
  const id = req.params.id;
  const { orderStatus } = req.body;
  const allowed = ["pending", "processing", "shipped", "delivered", "cancelled"];
  if (!allowed.includes(orderStatus)) {
    return res.status(400).json({ success: false, message: "Invalid status" });
  }
  const order = await Order.findById(id);
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  // capture admin cancellation metadata
  if (orderStatus === "cancelled" && order.orderStatus !== "cancelled") {
    order.cancelledBy = "admin";
    order.cancelledAt = new Date();
  }
  if (orderStatus === "delivered" && order.orderStatus !== "delivered") {
    order.deliveredAt = new Date();
  }
  order.orderStatus = orderStatus;
  await order.save();
  try {
    if (orderStatus === "delivered") {
      const populated = await Order.findById(order._id)
        .populate("user", "name email")
        .populate("orderItems.product", "title price");
      const invoicePath = await generateInvoice(populated);
      if (order.userEmail) {
        await sendEmail({
          to: order.userEmail,
          subject: `Order delivered #${order._id.toString().slice(-8)}`,
          html: `<p>Hi ${order.userName || "there"},</p><p>Your order has been delivered. Invoice is attached.</p><p>Order ID: ${order._id}</p>`,
          attachments: [{ filename: `invoice-${order._id}.pdf`, path: invoicePath }],
        });
      }
    } else {
      if (order.userEmail) {
        await sendEmail({
          to: order.userEmail,
          subject: `Order update #${order._id.toString().slice(-8)} → ${orderStatus}`,
          html: `<p>Hi ${order.userName || "there"},</p><p>Your order status has been updated to <strong>${orderStatus}</strong>.</p><p>Order ID: ${order._id}</p>`,
        });
      }
    }
  } catch {}
  res.json({ success: true, order });
};

export const adminMarkOrderPaid = async (req, res) => {
  const id = req.params.id;
  const order = await Order.findById(id);
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  order.isPaid = true;
  order.paymentStatus = "paid";
  order.paidAt = new Date();
  await order.save();
  res.json({ success: true, order });
};

export const adminDeleteOrder = async (req, res) => {
  const id = req.params.id;
  const order = await Order.findById(id);
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  await order.deleteOne();
  res.json({ success: true, message: "Order deleted" });
};

export const verifySeller = async (req, res) => {
  const { id } = req.params;
  const { verified } = req.body;
  const seller = await User.findById(id);
  if (!seller || seller.role !== "seller") {
    return res.status(404).json({ success: false, message: "Seller not found" });
  }
  seller.isVerified = Boolean(verified);
  await seller.save();
  res.json({ success: true, seller: { _id: seller._id, isVerified: seller.isVerified } });
};
