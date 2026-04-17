import Category from "../models/Category.model.js";

export const listCategories = async (req, res, next) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({ name: 1 });
    const byId = Object.fromEntries(categories.map((c) => [c._id.toString(), { ...c.toObject(), children: [] }]));
    const roots = [];
    for (const cat of categories) {
      if (cat.parent) {
        const p = byId[cat.parent.toString()];
        if (p) p.children.push(byId[cat._id.toString()]);
      } else {
        roots.push(byId[cat._id.toString()]);
      }
    }
    res.json({ success: true, categories: roots });
  } catch (err) {
    next(err);
  }
};

export const adminListCategories = async (req, res, next) => {
  try {
    const categories = await Category.find({}).sort({ name: 1 });
    res.json({ success: true, categories });
  } catch (err) {
    next(err);
  }
};

export const createCategory = async (req, res, next) => {
  try {
    const { name, parentId, icon } = req.body;
    const payload = { name, icon };
    if (parentId) payload.parent = parentId;
    const existing = await Category.findOne({ name, parent: parentId || null });
    if (existing) return res.status(400).json({ success: false, message: "Category already exists" });
    const cat = await Category.create(payload);
    res.status(201).json({ success: true, category: cat });
  } catch (err) {
    next(err);
  }
};

export const deleteCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const children = await Category.find({ parent: id });
    if (children.length) {
      return res.status(400).json({ success: false, message: "Delete children first" });
    }
    await Category.findByIdAndDelete(id);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

export const toggleCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cat = await Category.findById(id);
    if (!cat) return res.status(404).json({ success: false, message: "Not found" });
    cat.isActive = !cat.isActive;
    await cat.save();
    res.json({ success: true, category: cat });
  } catch (err) {
    next(err);
  }
};

export const seedCategories = async (req, res, next) => {
  try {
    const seeds = [
      { name: "Electronics" },
      { name: "Mobiles", parentOf: "Electronics" },
      { name: "Laptops", parentOf: "Electronics" },
      { name: "Headphones", parentOf: "Electronics" },
      { name: "Cameras", parentOf: "Electronics" },
      { name: "Gaming", parentOf: "Electronics" },
      { name: "Accessories", parentOf: "Electronics" },
      { name: "Fashion" },
      { name: "Men", parentOf: "Fashion" },
      { name: "Women", parentOf: "Fashion" },
      { name: "Children", parentOf: "Fashion" },
      { name: "Clothing", parentOf: "Men" },
      { name: "Shoes", parentOf: "Men" },
      { name: "Accessories", parentOf: "Men" },
      { name: "Clothing", parentOf: "Women" },
      { name: "Shoes", parentOf: "Women" },
      { name: "Accessories", parentOf: "Women" },
      { name: "Clothing", parentOf: "Children" },
      { name: "Shoes", parentOf: "Children" },
      { name: "Groceries" },
      { name: "Fruits & Vegetables", parentOf: "Groceries" },
      { name: "Beverages", parentOf: "Groceries" },
      { name: "Snacks", parentOf: "Groceries" },
      { name: "Home & Kitchen" },
      { name: "Appliances", parentOf: "Home & Kitchen" },
      { name: "Cookware", parentOf: "Home & Kitchen" },
      { name: "Furniture" },
      { name: "Baby & Kids" },
    ];

    const indexByName = {};
    for (const s of seeds) {
      if (!s.parentOf) {
        const cat = await Category.findOneAndUpdate(
          { name: s.name, parent: null },
          { name: s.name },
          { upsert: true, new: true }
        );
        indexByName[s.name] = cat;
      }
    }
    for (const s of seeds) {
      if (s.parentOf) {
        const parent = indexByName[s.parentOf] || (await Category.findOne({ name: s.parentOf, parent: null }));
        if (!parent) continue;
        const cat = await Category.findOneAndUpdate(
          { name: s.name, parent: parent._id },
          { name: s.name, parent: parent._id },
          { upsert: true, new: true }
        );
        indexByName[`${s.parentOf}/${s.name}`] = cat;
      }
    }

    res.json({ success: true, message: "Seeded categories" });
  } catch (err) {
    next(err);
  }
};
