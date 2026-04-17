import mongoose from "mongoose";

const imageSchema = new mongoose.Schema(
  {
    url: String,
    public_id: String,
  },
  { _id: false }
);

const offerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: { type: String, default: "" },
    description: { type: String, default: "" },
    discount: { type: String, default: "" }, // e.g. "Up to 50% OFF"
    image: imageSchema, // Cloudinary or absolute URL
    imageUrl: { type: String, default: "" }, // optional direct URL
    accentColor: { type: String, default: "from-blue-400 to-cyan-300" },
    gradient: {
      type: String,
      default: "from-slate-900/20 via-gray-900/25 to-slate-800/20",
    },
    ctaLink: { type: String, default: "/shop" },
    startsAt: { type: Date, default: () => new Date() },
    endsAt: { type: Date },
    isActive: { type: Boolean, default: true },
    priority: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const Offer = mongoose.model("Offer", offerSchema);
export default Offer;
