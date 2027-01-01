const Order = require("../models/Order");
const Cart = require("../models/Cart");
const asyncHandler = require("../middleware/asyncHandler");
const ApiError = require("../middleware/apiError");
const { takeAllStock, returnStock } = require("../middleware/orderStock");

// Place order: takes the stock, then saves the order with the name and price
// of each product as they were at checkout.
exports.placeOrder = asyncHandler(async (req, res) => {
  // Empties the cart and returns what was in it, in one database operation, so
  // pressing the button twice can't order the same cart twice.
  const cart = await Cart.findOneAndUpdate(
    { user: req.user._id, "products.0": { $exists: true } },
    { $set: { products: [] } }
  );
  if (!cart) throw new ApiError(400, "Cart is empty");
  const lines = cart.toObject().products;

  let taken = [];
  let order;
  try {
    await cart.populate("products.product");
    if (cart.products.some((item) => !item.product)) {
      throw new ApiError(400, "A product in your cart no longer exists");
    }
    const total = cart.products.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

    const soldOut = await takeAllStock(lines);
    if (soldOut) {
      const { product } = cart.products.find((item) => item.product._id.equals(soldOut.product));
      throw new ApiError(400, `Not enough ${product.name} left in stock`);
    }
    taken = lines;

    order = await Order.create({
      user: req.user._id,
      products: cart.products.map(({ product, quantity }) => ({
        product: product._id,
        name: product.name,
        price: product.price,
        quantity,
      })),
      totalAmount: Math.round(total * 100) / 100,
    });
  } catch (err) {
    await returnStock(taken);
    await Cart.updateOne({ _id: cart._id }, { $push: { products: { $each: lines } } });
    throw err;
  }

  res.status(201).json(order);
});

// Get user orders
exports.getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .populate("products.product");
  res.json(orders);
});

// Update order status (Admin)
exports.updateOrderStatus = asyncHandler(async (req, res) => {
  if (!(await Order.exists({ _id: req.params.id }))) throw new ApiError(404, "Order not found");

  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, status: { $ne: "cancelled" } },
    { status: req.body.status },
    { returnDocument: "after" }
  );
  if (!order) throw new ApiError(400, "This order was cancelled and its stock put back");

  res.json(order);
});
