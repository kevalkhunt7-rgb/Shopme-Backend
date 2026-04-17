import Cart from "../models/Cart.model.js";
import Product from "../models/Product.model.js";

/* 🛒 GET CART */
export const getCart = async (req, res) => {
  const cart = await Cart.findOne({ user: req.user.id }).populate(
    "items.product"
  );

  res.json({
    success: true,
    cart: cart || { items: [], totalPrice: 0 },
  });
};

/* ➕ ADD TO CART */
export const addToCart = async (req, res) => {
  const { productId, qty = 1 } = req.body;

  const product = await Product.findById(productId);
  if (!product) {
    return res.status(404).json({ success: false, message: "Product not found" });
  }

  let cart = await Cart.findOne({ user: req.user.id });

  if (!cart) {
    cart = await Cart.create({
      user: req.user.id,
      items: [
        {
          product: productId,
          quantity: qty,
          price: product.price,
        },
      ],
      totalPrice: product.price * qty,
    });
  } else {
    const index = cart.items.findIndex(
      (item) => item.product.toString() === productId
    );

    if (index > -1) {
      cart.items[index].quantity += qty;
    } else {
      cart.items.push({
        product: productId,
        quantity: qty,
        price: product.price,
      });
    }

    cart.totalPrice = cart.items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    await cart.save();
  }

  res.json({ success: true });
};

/* 🔁 UPDATE QUANTITY */
export const updateQty = async (req, res) => {
  const { productId, delta } = req.body;

  const cart = await Cart.findOne({ user: req.user.id });
  if (!cart) return res.status(404).json({ success: false });

  const item = cart.items.find(
    (i) => i.product.toString() === productId
  );

  if (!item) return res.status(404).json({ success: false });

  item.quantity += delta;
  if (item.quantity < 1) item.quantity = 1;

  cart.totalPrice = cart.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  await cart.save();
  res.json({ success: true });
};

/* ❌ REMOVE FROM CART */
export const removeFromCart = async (req, res) => {
  const { productId } = req.params;

  const cart = await Cart.findOne({ user: req.user.id });
  if (!cart) return res.status(404).json({ success: false });

  cart.items = cart.items.filter(
    (item) => item.product.toString() !== productId
  );

  cart.totalPrice = cart.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  await cart.save();
  res.json({ success: true });
};
