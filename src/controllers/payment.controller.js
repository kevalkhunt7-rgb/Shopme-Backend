import razorpay from "../config/razorpay.js";
import Order from "../models/Order.model.js";
import crypto from "crypto";

/* ===============================
   CREATE RAZORPAY ORDER
================================ */
export const createPaymentOrder = async (req, res, next) => {
  try {
    const { orderId } = req.body;

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const options = {
      amount: Math.round(order.totalPrice * 100),
      currency: "INR",
      receipt: `receipt_${order._id}`,
    };

    const razorpayOrder = await razorpay.orders.create(options);

    // Save razorpay order id
    order.paymentInfo.razorpay_order_id = razorpayOrder.id;
    await order.save();

    res.status(200).json({
      success: true,
      key: process.env.RAZORPAY_KEY_ID,
      razorpayOrder,
    });
  } catch (error) {
    next(error);
  }
};

/* ===============================
   VERIFY PAYMENT
================================ */
export const verifyPayment = async (req, res, next) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    const body = razorpay_order_id + "|" + razorpay_payment_id;

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Payment verification failed",
      });
    }

    const order = await Order.findOne({
      "paymentInfo.razorpay_order_id": razorpay_order_id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    order.paymentInfo = {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      status: "paid",
    };

    order.paymentStatus = "paid";
    order.isPaid = true;
    order.paidAt = Date.now();

    await order.save();

    res.status(200).json({
      success: true,
      message: "Payment verified & order placed",
      order,
    });
  } catch (error) {
    next(error);
  }
};
