import User from "../models/User.model.js";
import Product from "../models/Product.model.js";

/**
 * @desc    Add / Remove product from wishlist
 * @route   POST /api/wishlist/:productId
 * @access  Protected (User)
 */
export const toggleWishlist = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const productId = req.params.productId;

    const productExists = await Product.findById(productId);
    if (!productExists) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const alreadyInWishlist = user.wishlist.includes(productId);

    if (alreadyInWishlist) {
      user.wishlist = user.wishlist.filter(
        (id) => id.toString() !== productId
      );
    } else {
      user.wishlist.push(productId);
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: alreadyInWishlist
        ? "Removed from wishlist"
        : "Added to wishlist",
      wishlist: user.wishlist,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get logged-in user's wishlist
 * @route   GET /api/wishlist
 * @access  Protected (User)
 */
export const getWishlist = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate(
      "wishlist",
      "title price images category"
    );

    res.status(200).json({
      success: true,
      count: user.wishlist.length,
      wishlist: user.wishlist,
    });
  } catch (error) {
    next(error);
  }
};
