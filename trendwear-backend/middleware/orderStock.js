const Order = require("../models/Order");
const Product = require("../models/Product");
const asyncHandler = require("./asyncHandler");

const HOLD_MS = 60 * 60 * 1000; // how long an unpaid order keeps its stock

// Takes stock only if enough is left. The check and the decrement are one
// database operation, so two customers can't both get the last item.
const takeStock = async ({ product, quantity }) => {
  const result = await Product.updateOne(
    { _id: product, stock: { $gte: quantity } },
    { $inc: { stock: -quantity } }
  );
  return result.modifiedCount === 1;
};

const returnStock = (lines) =>
  Promise.all(
    lines.map(({ product, quantity }) => Product.updateOne({ _id: product }, { $inc: { stock: quantity } }))
  );

// Takes the stock for every line, or for none. Returns the line that ran out.
const takeAllStock = async (lines) => {
  const taken = [];
  for (const line of lines) {
    if (!(await takeStock(line))) {
      await returnStock(taken);
      return line;
    }
    taken.push(line);
  }
  return null;
};

// Cancels orders nobody paid for in time and puts their stock back. Run when
// stock is about to be read or taken, so it needs no scheduled job.
const releaseUnpaidOrders = async () => {
  const unpaid = { paymentStatus: "unpaid", status: "pending", createdAt: { $lt: new Date(Date.now() - HOLD_MS) } };
  for (const { _id } of await Order.find(unpaid).select("_id").limit(100)) {
    // Checked again as it changes: it may have just been paid, or released by
    // another request, and stock must only go back once.
    const order = await Order.findOneAndUpdate({ ...unpaid, _id }, { status: "cancelled" });
    if (order) await returnStock(order.products);
  }
};

const freshStock = asyncHandler(async (req, res, next) => {
  await releaseUnpaidOrders();
  next();
});

module.exports = { takeAllStock, returnStock, freshStock };
