import Order from "../models/Order.model.js";
import Product from "../models/Product.model.js";
import Cart from "../models/Cart.model.js";
import { sendEmail } from "../services/email.service.js";
import generateInvoice from "../utils/generateInvoice.js";

export const createOrder = async (req, res, next) => {
  try {
    const {
      orderItems,
      shippingAddress,
      paymentMethod,
      itemsPrice,
      taxPrice,
      // ignore incoming shipping price to enforce free delivery
      // shippingPrice,
      // totalPrice,
    } = req.body;

    if (!orderItems || orderItems.length === 0) {
      return res.status(400).json({ message: "Order items required" });
    }

    const updatedOrderItems = [];

    // ✅ STOCK CHECK + SELLER ATTACH
    for (const item of orderItems) {
      const product = await Product.findById(item.product);

      if (!product || !product.isActive) {
        return res.status(404).json({ message: "Product not available" });
      }

      if (product.stock < item.quantity) {
        return res.status(400).json({
          message: `Not enough stock for ${product.title}`,
        });
      }

      product.stock -= item.quantity;
      await product.save();

      updatedOrderItems.push({
        product: product._id,
        seller: product.seller, // 🔥 REQUIRED FOR SELLER ORDERS
        name: product.title,
        image: product?.images?.[0]?.url || "",
        price: product.price,
        quantity: item.quantity,
      });
    }

    // ✅ CREATE ORDER
    const order = await Order.create({
      user: req.user._id,
      orderItems: updatedOrderItems,
      shippingAddress,
      paymentMethod,
      isPaid: paymentMethod !== "COD",
      paidAt: paymentMethod !== "COD" ? Date.now() : null,
      userName: req.user.name,
      userEmail: req.user.email,
      itemsPrice,
      taxPrice,
      shippingPrice: 0,
      totalPrice: Number(itemsPrice || 0) + Number(taxPrice || 0),
      orderStatus: "pending",
    });

    // 🔥 CLEAR CART
    await Cart.findOneAndDelete({ user: req.user._id });

    // 📧 Send order placed email with invoice
    try {
      const populated = await Order.findById(order._id)
        .populate("user", "name email")
        .populate("orderItems.product", "title price");
      const invoicePath = await generateInvoice(populated);
      await sendEmail({
        to: req.user.email,
        subject: `Order placed #${order._id.toString().slice(-8)}`,
        html: `<p>Hi ${req.user.name || "there"},</p>
               <p>Thank you for your order. Your order has been placed successfully.</p>
               <p>Order ID: <strong>${order._id}</strong></p>
               <p>The invoice is attached to this email.</p>`,
        attachments: [
          {
            filename: `invoice-${order._id}.pdf`,
            path: invoicePath,
          },
        ],
      });
    } catch (_) {}

    res.status(201).json({
      success: true,
      message: "Order placed successfully",
      order,
    });
  } catch (error) {
    next(error);
  }
};

// 📦 GET LOGGED-IN USER ORDERS
export const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .populate("orderItems.product", "title images price")
      .sort({ createdAt: -1 });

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
        if (next === "delivered") {
          o.deliveredAt = new Date();
        }
        await o.save();
        try {
          if (next === "delivered") {
            const populated = await Order.findById(o._id)
              .populate("user", "name email")
              .populate("orderItems.product", "title price");
            const invoicePath = await generateInvoice(populated);
            await sendEmail({
              to: req.user.email,
              subject: `Order delivered #${o._id.toString().slice(-8)}`,
              html: `<p>Hi ${req.user.name || "there"},</p><p>Your order has been delivered. Invoice is attached.</p><p>Order ID: ${o._id}</p>`,
              attachments: [{ filename: `invoice-${o._id}.pdf`, path: invoicePath }],
            });
          } else {
            await sendEmail({
              to: req.user.email,
              subject: `Your order #${o._id.toString().slice(-8)} is now ${next}`,
              html: `<p>Hi ${req.user.name || "there"},</p><p>Your order status has been updated to <strong>${next}</strong>.</p><p>Order ID: ${o._id}</p>`,
            });
          }
        } catch {}
      }
    }

    res.json({
      success: true,
      orders,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch orders",
    });
  }
};

// 📦 GET SINGLE ORDER DETAILS
export const getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate("orderItems.product", "title images price");

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    // Auto-advance status for this order
    if (order.orderStatus !== "cancelled") {
      const now = Date.now();
      const dayMs = 24 * 60 * 60 * 1000;
      const ageDays = Math.floor((now - new Date(order.createdAt).getTime()) / dayMs);
      let next = order.orderStatus;
      if (ageDays >= 4) next = "delivered";
      else if (ageDays >= 3) next = "shipped";
      else if (ageDays >= 1) next = "processing";
      else next = "pending";
      if (next !== order.orderStatus) {
        order.orderStatus = next;
        if (next === "delivered") {
          order.deliveredAt = new Date();
        }
        await order.save();
        try {
          if (next === "delivered") {
            const populated = await Order.findById(order._id)
              .populate("user", "name email")
              .populate("orderItems.product", "title price");
            const invoicePath = await generateInvoice(populated);
            await sendEmail({
              to: req.user.email,
              subject: `Order delivered #${order._id.toString().slice(-8)}`,
              html: `<p>Hi ${req.user.name || "there"},</p><p>Your order has been delivered. Invoice is attached.</p><p>Order ID: ${order._id}</p>`,
              attachments: [{ filename: `invoice-${order._id}.pdf`, path: invoicePath }],
            });
          } else {
            await sendEmail({
              to: req.user.email,
              subject: `Your order #${order._id.toString().slice(-8)} is now ${next}`,
              html: `<p>Hi ${req.user.name || "there"},</p><p>Your order status has been updated to <strong>${next}</strong>.</p><p>Order ID: ${order._id}</p>`,
            });
          }
        } catch {}
      }
    }

    res.json({
      success: true,
      order,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch order" });
  }
};

export const deleteMyOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }
    if (order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Unauthorized" });
    }
    if (order.orderStatus !== "cancelled") {
      return res.status(400).json({ message: "Only cancelled orders can be deleted" });
    }
    await order.deleteOne();
    res.json({ success: true, message: "Order deleted" });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete order" });
  }
};

// ✏️ UPDATE SHIPPING ADDRESS
export const updateShippingAddress = async (req, res) => {
  try {
    const { shippingAddress } = req.body;

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    if (order.orderStatus !== "processing") {
      return res.status(400).json({
        message: "Order can no longer be modified",
      });
    }

    order.shippingAddress = shippingAddress;
    await order.save();

    res.json({
      success: true,
      message: "Address updated successfully",
      order,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to update address" });
  }
};

// ❌ CANCEL MY ORDER (USER)
export const cancelMyOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // Ensure the order belongs to the logged-in user
    if (order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    // Allow cancel only when 'processing' and not paid
    if (order.orderStatus !== "processing") {
      return res.status(400).json({
        message: "Order cannot be cancelled at this stage",
      });
    }

    if (order.isPaid) {
      return res.status(400).json({
        message: "Paid orders cannot be cancelled online",
      });
    }

    // Restore stock for all items
    for (const item of order.orderItems) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: { stock: item.quantity },
      });
    }

    order.orderStatus = "cancelled";
    order.cancelledBy = "user";
    order.cancelledAt = new Date();
    if (req.body?.reason) order.cancellationReason = req.body.reason;
    await order.save();

    try {
      await sendEmail({
        to: req.user.email,
        subject: `Order cancelled #${order._id.toString().slice(-8)}`,
        html: `<p>Hi ${req.user.name || "there"},</p><p>Your order has been cancelled successfully.</p>`,
      });
    } catch (_) {}

    res.json({
      success: true,
      message: "Order cancelled successfully",
      order,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to cancel order" });
  }
};
