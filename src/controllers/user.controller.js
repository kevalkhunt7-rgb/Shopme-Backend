/**
 * 👤 Get logged-in user profile
 * GET /api/users/me
 */
/**
 * 👤 Get logged-in user profile
 * GET /api/users/me
 */
export const getMyProfile = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,

        // ✅ NEW
        profileImage: req.user.profileImage,

        // ✅ Seller-only (safe to return, frontend can conditionally render)
        shopName: req.user.shopName,
        shopDescription: req.user.shopDescription,
        shopLogo: req.user.shopLogo,

        isVerified: req.user.isVerified,
        isActive: req.user.isActive,
        createdAt: req.user.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};
