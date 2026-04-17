import mongoose from "mongoose";

/* ✅ Image sub-schema (IMPORTANT) */
const imageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
    },
    public_id: {
      type: String,
      required: true,
    },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
    },

    /* ✅ NEW OPTIONAL FEATURES FIELD */
    features: {
      type: [String],
      default: [],
    },

    price: {
      type: Number,
      required: true,
    },

    category: {
      type: String,
      required: true,
    },
    subCategory: {
      type: String,
      default: "",
    },
    audience: {
      type: String,
      enum: ["men", "women", "children", ""],
      default: "",
    },

    stock: {
      type: Number,
      required: true,
      default: 0,
    },

    images: {
      type: [imageSchema],
      required: true,
    },

    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    reviews: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        name: String,
        rating: {
          type: Number,
          required: true,
          min: 1,
          max: 5,
        },
        comment: String,
      },
    ],

    averageRating: {
      type: Number,
      default: 0,
    },

    numReviews: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

productSchema.index(
  {
    title: "text",
    description: "text",
    features: "text",
    category: "text",
    subCategory: "text",
  },
  {
    weights: {
      title: 10,
      category: 7,
      description: 5,
      features: 4,
      subCategory: 4,
    },
    name: "product_text_index",
  }
);
productSchema.index({ isActive: 1, category: 1, subCategory: 1, audience: 1 });
productSchema.index({ createdAt: -1 });

const Product = mongoose.model("Product", productSchema);
export default Product;
