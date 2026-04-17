import Product from "../models/Product.model.js";
import cloudinary from "../config/cloudinary.js";


/**
 * @desc    Create new product (SELLER ONLY)
 * @route   POST /api/products
 * @access  Protected (Seller)
 */
export const createProduct = async (req, res) => {
  try {
    const {
      title,
      price,
      stock,
      category,
      description,
      features, // ✅ NEW
    } = req.body;

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Images are required",
      });
    }

    const images = req.files.map((file) => ({
      url: file.path,
      public_id: file.filename,
    }));

    const product = await Product.create({
      title,
      price,
      stock,
      category,
      description,
      features: Array.isArray(features) ? features : [], // ✅ SAFE
      images,
      seller: req.user._id,
    });

    res.status(201).json({
      success: true,
      product,
    });
  } catch (error) {
    console.error("CREATE PRODUCT ERROR:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};



/**
 * @desc    Get all active products (PUBLIC)
 * @route   GET /api/products
 * @access  Public
 */
export const getAllProducts = async (req, res, next) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const sortField = req.query.sort || "createdAt";
    const sortOrder = req.query.order === "asc" ? 1 : -1;

    // Base filter
    const filter = { isActive: true };

    // 🔍 Search by title
    if (req.query.search) {
      filter.title = {
        $regex: req.query.search,
        $options: "i",
      };
    }

    // 📦 Category / SubCategory filters (case-insensitive)
    const cat = (req.query.category || "").trim();
    const sub = (req.query.subCategory || "").trim();
    if (cat && sub) {
      filter.$or = [
        { category:    { $regex: `^${cat}$`, $options: "i" } },
        { subCategory: { $regex: `^${sub}$`, $options: "i" } },
      ];
    } else if (cat) {
      filter.category = { $regex: `^${cat}$`, $options: "i" };
    } else if (sub) {
      filter.subCategory = { $regex: `^${sub}$`, $options: "i" };
    }
    // 👥 Audience filter (men/women/children)
    if (req.query.audience) {
      filter.audience = req.query.audience;
    }

    const totalProducts = await Product.countDocuments(filter);

    const products = await Product.find(filter)
      .populate("seller", "name")
      .sort({ [sortField]: sortOrder })
      .skip(skip)
      .limit(limit);

    res.status(200).json({
      success: true,
      pagination: {
        totalProducts,
        currentPage: page,
        totalPages: Math.ceil(totalProducts / limit),
        limit,
      },
      products,
    });
  } catch (error) {
    next(error);
  }
};


/**
 * @desc    Search products by name & category
 * @route   GET /api/products/search
 * @access  Public
 */
export const searchProducts = async (req, res, next) => {
  try {
    const { q, keyword, category, subCategory, audience, page = 1, limit = 20 } = req.query;
    const searchText = (q || keyword || "").trim().toLowerCase();
    const basePage = Math.max(1, Number(page));
    const baseLimit = Math.min(50, Math.max(1, Number(limit)));
    const skip = (basePage - 1) * baseLimit;

    const rawTerms = searchText ? searchText.split(/\s+/).filter(Boolean) : [];

    // Synonym expansion (kept simple, can extend)
    const SYNS = {
      phone: ["mobile", "smartphone", "cellphone", "cell"],
      mobile: ["phone", "smartphone", "cellphone"],
      smartphone: ["phone", "mobile", "cellphone"],
      tv: ["television"],
      television: ["tv"],
      earbud: ["earbuds", "earphone", "earphones", "headphone", "headphones"],
      earbuds: ["earbud", "earphones", "headphones"],
      earphone: ["earphones", "earbuds", "headphones"],
      headphone: ["headphones", "earphones"],
      laptop: ["notebook"],
      notebook: ["laptop"],
      camera: ["dslr"],
      dslr: ["camera"],
    };
    const expanded = new Set();
    for (const t of rawTerms) {
      expanded.add(t);
      if (SYNS[t]) SYNS[t].forEach((s) => expanded.add(s));
    }
    const tokens = Array.from(expanded);
    const textQuery = tokens.join(" ");

    // Base filters
    const filter = { isActive: true };
    if (category) filter.category = category;
    if (subCategory) filter.subCategory = subCategory;
    if (audience) filter.audience = audience;

    // If no query, fall back to recent products
    if (!textQuery) {
      const [items, total] = await Promise.all([
        Product.find(filter)
          .populate("seller", "name email")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(baseLimit),
        Product.countDocuments(filter),
      ]);
      return res.status(200).json({
        success: true,
        count: items.length,
        pagination: {
          total,
          currentPage: basePage,
          totalPages: Math.ceil(total / baseLimit),
          limit: baseLimit,
        },
        products: items,
      });
    }

    // Pure MongoDB text search with text index
    const query = { ...filter, $text: { $search: textQuery } };
    const [items, total] = await Promise.all([
      Product.find(query)
        .populate("seller", "name email")
        .select({ score: { $meta: "textScore" } })
        .sort({ score: { $meta: "textScore" } })
        .skip(skip)
        .limit(baseLimit),
      Product.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      count: items.length,
      pagination: {
        total,
        currentPage: basePage,
        totalPages: Math.ceil(total / baseLimit),
        limit: baseLimit,
      },
      products: items,
    });
  } catch (error) {
    next(error);
  }
};


/**
 * @desc    Get logged-in seller products
 * @route   GET /api/products/my/products
 * @access  Protected (Seller)
 */
export const getMyProducts = async (req, res, next) => {
  try {
    const products = await Product.find({
      seller: req.user._id,
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single product
 * @route   GET /api/products/:id
 * @access  Public
 */
export const getSingleProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id).populate(
      "seller",
      "name email"
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update product (SELLER ONLY – OWNER)
 * @route   PUT /api/products/:id
 * @access  Protected (Seller)
 */
export const updateProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);

    // Product not found
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // Only seller can update
    if (req.user.role !== "seller") {
      return res.status(403).json({
        success: false,
        message: "Only sellers can update products",
      });
    }

    // Seller can update only own product
    if (product.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to update this product",
      });
    }

    const allowedUpdates = [
      "title",
      "description",
      "price",
      "category",
      "stock",
      "isActive",
      "features", // ✅ NEW
    ];


    allowedUpdates.forEach((field) => {
      if (req.body[field] !== undefined) {
        product[field] = req.body[field];
      }
    });
    if (req.body.features && Array.isArray(req.body.features)) {
      product.features = req.body.features;
    }

    await product.save();

    res.status(200).json({
      success: true,
      message: "Product updated successfully",
      product,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update product images (SELLER ONLY – OWNER)
 * @route   PUT /api/seller/products/:id/images
 * @access  Protected (Seller)
 */
export const updateProductImages = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }
    if (req.user.role !== "seller") {
      return res.status(403).json({ success: false, message: "Only sellers can update product images" });
    }
    if (product.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "You are not allowed to update this product" });
    }

    // Replace all images if files provided
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: "No images uploaded" });
    }

    // Delete previous images from cloudinary if have public_id
    if (product.images && product.images.length) {
      for (const img of product.images) {
        if (img.public_id) {
          try {
            await cloudinary.uploader.destroy(img.public_id);
          } catch (err) {
            // swallow per-image errors; proceed
          }
        }
      }
    }

    const newImages = req.files.map((file) => ({
      url: file.path,
      public_id: file.filename,
    }));

    product.images = newImages;
    await product.save();

    res.status(200).json({
      success: true,
      message: "Product images updated successfully",
      product,
    });
  } catch (error) {
    next(error);
  }
};
/**
 * @desc    Delete product (SELLER ONLY – OWNER)
 * @route   DELETE /api/products/:id
 * @access  Protected (Seller)
 */
export const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);

    // Product not found
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // Only seller can delete
    if (req.user.role !== "seller") {
      return res.status(403).json({
        success: false,
        message: "Only sellers can delete products",
      });
    }

    // Seller can delete only own product
    if (product.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to delete this product",
      });
    }

    // 🔥 DELETE IMAGES FROM CLOUDINARY
    if (product.images && product.images.length > 0) {
      for (const image of product.images) {
        if (image.public_id) {
          await cloudinary.uploader.destroy(image.public_id);
        }
      }
    }

    // Delete product from DB
    await product.deleteOne();

    res.status(200).json({
      success: true,
      message: "Product and images deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};



