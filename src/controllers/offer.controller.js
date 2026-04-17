import Offer from "../models/Offer.model.js";
import cloudinary from "../config/cloudinary.js";

// Public: list active offers
export const listActiveOffers = async (req, res) => {
  const now = new Date();
  // Return ALL active offers regardless of start/end times
  const offers = await Offer.find({ isActive: true })
    .sort({ priority: -1, createdAt: -1 })
    .limit(10);

  res.json({
    success: true,
    offers: offers.map((o) => ({
      id: o._id,
      title: o.title,
      category: o.category,
      description: o.description,
      discount: o.discount,
      img: o.image?.url || o.imageUrl || "",
      accentColor: o.accentColor,
      gradient: o.gradient,
      // Frontend expects startDate for "coming soon" and targetDate for countdown
      startDate: o.startsAt ? o.startsAt.getTime() : null,
      targetDate: o.endsAt ? o.endsAt.getTime() : null,
      ctaLink: o.ctaLink || "/shop",
    })),
  });
};

// Admin: list all offers
export const adminListOffers = async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const skip = (page - 1) * limit;
  const total = await Offer.countDocuments({});
  const offers = await Offer.find({})
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);
  res.json({
    success: true,
    pagination: {
      total,
      page,
      pages: Math.ceil(total / limit),
    },
    offers,
  });
};

// Admin: create offer
export const createOffer = async (req, res) => {
  const {
    title,
    category,
    description,
    discount,
    imageUrl,
    accentColor,
    gradient,
    ctaLink,
    startsAt,
    endsAt,
    isActive,
    priority,
  } = req.body;

  // Normalize dates
  const normalizeDate = (v) => {
    if (!v) return undefined;
    const d = new Date(v);
    return isNaN(d.getTime()) ? undefined : d;
  };

  const offer = new Offer({
    title,
    category,
    description,
    discount,
    imageUrl,
    accentColor,
    gradient,
    ctaLink,
    startsAt: normalizeDate(startsAt),
    endsAt: normalizeDate(endsAt),
    isActive,
    priority,
  });

  if (req.file) {
    offer.image = { url: req.file.path, public_id: req.file.filename };
    offer.imageUrl = "";
  }

  await offer.save();
  res.status(201).json({ success: true, offer });
};

// Admin: update offer
export const updateOffer = async (req, res) => {
  const offer = await Offer.findById(req.params.id);
  if (!offer) {
    return res.status(404).json({ success: false, message: "Offer not found" });
  }

  const fields = [
    "title",
    "category",
    "description",
    "discount",
    "imageUrl",
    "accentColor",
    "gradient",
    "ctaLink",
    "startsAt",
    "endsAt",
    "isActive",
    "priority",
  ];
  const normalizeDate = (v) => {
    if (!v) return undefined;
    const d = new Date(v);
    return isNaN(d.getTime()) ? undefined : d;
  };
  fields.forEach((f) => {
    if (req.body[f] !== undefined) {
      if (f === "startsAt" || f === "endsAt") {
        const val = normalizeDate(req.body[f]);
        if (val !== undefined) offer[f] = val;
      } else {
        offer[f] = req.body[f];
      }
    }
  });

  if (req.file) {
    // Optional: destroy old image
    if (offer.image?.public_id) {
      try {
        await cloudinary.uploader.destroy(offer.image.public_id);
      } catch {}
    }
    offer.image = { url: req.file.path, public_id: req.file.filename };
    offer.imageUrl = "";
  }

  await offer.save();
  res.json({ success: true, offer });
};

// Admin: delete offer
export const deleteOffer = async (req, res) => {
  const offer = await Offer.findById(req.params.id);
  if (!offer) {
    return res.status(404).json({ success: false, message: "Offer not found" });
  }
  if (offer.image?.public_id) {
    try {
      await cloudinary.uploader.destroy(offer.image.public_id);
    } catch {}
  }
  await offer.deleteOne();
  res.json({ success: true, message: "Offer deleted" });
};

// Admin: toggle active
export const toggleOffer = async (req, res) => {
  const offer = await Offer.findById(req.params.id);
  if (!offer) {
    return res.status(404).json({ success: false, message: "Offer not found" });
  }
  offer.isActive = !offer.isActive;
  await offer.save();
  res.json({ success: true, offer });
};
