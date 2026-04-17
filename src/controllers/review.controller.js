import Product from "../models/Product.model.js";
import Order from "../models/Order.model.js";

/**
 * @desc    Add or update product review
 * @route   POST /api/products/:id/reviews
 * @access  Protected (User)
 */
export const addReview = async (req, res, next) => {
  try {
    const { rating, comment } = req.body;

    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // Ensure user purchased and order was delivered
    const eligible = await Order.findOne({
      user: req.user._id,
      orderStatus: "delivered",
      "orderItems.product": product._id,
    });
    if (!eligible) {
      return res.status(403).json({
        success: false,
        message: "You can review only after delivery of your purchase",
      });
    }

    // Check if user already reviewed
    const existingReview = product.reviews.find(
      (r) => r.user.toString() === req.user._id.toString()
    );

    if (existingReview) {
      // Update review
      existingReview.rating = rating;
      existingReview.comment = comment;
    } else {
      // Add new review
      product.reviews.push({
        user: req.user._id,
        name: req.user.name,
        rating,
        comment,
      });
    }

    product.numReviews = product.reviews.length;

    // Calculate average rating
    product.averageRating =
      product.reviews.reduce((acc, item) => acc + item.rating, 0) /
      product.reviews.length;

    await product.save();

    res.status(201).json({
      success: true,
      message: "Review submitted successfully",
    });
  } catch (error) {
    next(error);
  }
};
