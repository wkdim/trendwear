const Order = require("../models/Order");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const asyncHandler = require("../middleware/asyncHandler");
const ApiError = require("../middleware/apiError");

// Takes stock only if enough is left. The check and the decrement are one
// database operation, so two customers can't both get the last item.
const takeStock = async ({ product, quantity }) => {
  const result = await Product.updateOne(
    { _id: product._id, stock: { $gte: quantity } },
    { $inc: { stock: -quantity } }
  );
  return result.modifiedCount === 1;
};

const returnStock = (items) =>
  Promise.all(
    items.map(({ product, quantity }) =>
      Product.updateOne({ _id: product._id }, { $inc: { stock: quantity } })
    )
  );

// Place order: takes the stock, then saves the order with the name and price
// of each product as they were at checkout.
exports.placeOrder = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id }).populate("products.product");
  if (!cart || cart.products.length === 0) throw new ApiError(400, "Cart is empty");
  if (cart.products.some((item) => !item.product)) {
    throw new ApiError(400, "A product in your cart no longer exists");
  }

  const total = cart.products.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const taken = [];
  let order;
  try {
    for (const item of cart.products) {
      if (!(await takeStock(item))) {
        throw new ApiError(400, `Not enough ${item.product.name} left in stock`);
      }
      taken.push(item);
    }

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
    throw err;
  }

  cart.products = [];
  await cart.save();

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
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, "Order not found");

  order.status = req.body.status || order.status;
  await order.save();

  res.json(order);
});
