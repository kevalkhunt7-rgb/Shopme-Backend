import crypto from "crypto";
import Order from "../models/Order.model.js";

export const razorpayWebhook = async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

  const shasum = crypto.createHmac("sha256", secret);
  shasum.update(JSON.stringify(req.body));
  const digest = shasum.digest("hex");

  if (digest !== req.headers["x-razorpay-signature"]) {
    return res.status(400).json({ success: false });
  }

  const event = req.body.event;

  if (event === "payment.captured") {
    const payment = req.body.payload.payment.entity;

    await Order.findOneAndUpdate(
      { "paymentInfo.razorpay_order_id": payment.order_id },
      {
        isPaid: true,
        paidAt: Date.now(),
        "paymentInfo.status": "paid",
        "paymentInfo.razorpay_payment_id": payment.id,
      }
    );
  }

  res.json({ success: true });
};
