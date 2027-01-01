const crypto = require("crypto");
const axios = require("axios");
const Order = require("../models/Order");
const asyncHandler = require("../middleware/asyncHandler");
const ApiError = require("../middleware/apiError");
const { takeAllStock } = require("../middleware/orderStock");

const PAYSTACK_URL = "https://api.paystack.co";
const CURRENCY = "GHS";

const paystackConfig = () => ({
  headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
  timeout: 15000,
});

// Paystack works in pesewas (1 cedi = 100 pesewas).
const amountDue = (order) => Math.round(order.totalAmount * 100);

// A successful payment only counts for the order it was started for, in our
// currency, and for at least the full amount. Without this, the reference of
// one cheap payment could be used to mark any other order as paid.
const paymentCoversOrder = (transaction, order) =>
  transaction?.status === "success" &&
  transaction.metadata?.orderId === order._id.toString() &&
  transaction.currency === CURRENCY &&
  Number(transaction.amount) >= amountDue(order);

// Paystack tells us twice (the shopper's return and the webhook), so only the
// first one counts.
const markPaid = async ({ _id }, transaction) => {
  const before = await Order.findOneAndUpdate(
    { _id, paymentStatus: "unpaid" },
    { paymentStatus: "paid", paymentReference: transaction.reference }
  );
  // Paid after the order was cancelled for waiting too long: bring it back if
  // the items are still there. If not it stays cancelled but paid, which the
  // admin sees as a refund to make.
  if (before?.status === "cancelled" && !(await takeAllStock(before.products))) {
    await Order.updateOne({ _id }, { status: "pending" });
  }
};

const signatureMatches = (signature, expected) => {
  const given = Buffer.from(String(signature || ""));
  const wanted = Buffer.from(expected);
  return given.length === wanted.length && crypto.timingSafeEqual(given, wanted);
};

const assertOwnsOrder = (order, req) => {
  if (order.user.toString() !== req.user._id.toString()) {
    throw new ApiError(403, "You do not have access to this order");
  }
};

// Initiate Payment
exports.initiatePayment = asyncHandler(async (req, res) => {
  const { orderId, email } = req.body;
  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, "Order not found");
  assertOwnsOrder(order, req);

  if (order.paymentStatus === "paid") {
    throw new ApiError(400, "Order has already been paid for");
  }
  if (order.status === "cancelled") {
    throw new ApiError(400, "This order was cancelled because it was not paid within an hour. Please order again.");
  }

  const response = await axios.post(
    `${PAYSTACK_URL}/transaction/initialize`,
    {
      email,
      amount: amountDue(order),
      currency: CURRENCY,
      // Read back on the webhook so we know which order a payment belongs to.
      metadata: { orderId: order._id.toString() },
      // Computed server-side from a trusted env var, not the client-supplied
      // body, so a request can't redirect a shopper to an arbitrary site
      // after payment.
      callback_url: `${process.env.FRONTEND_URL}/checkout/callback`,
    },
    paystackConfig()
  );

  res.json(response.data);
});

// Verify Payment
exports.verifyPayment = asyncHandler(async (req, res) => {
  const { reference, orderId } = req.body;

  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, "Order not found");
  assertOwnsOrder(order, req);

  const response = await axios.get(
    `${PAYSTACK_URL}/transaction/verify/${encodeURIComponent(reference)}`,
    paystackConfig()
  );

  const transaction = response.data.data;
  if (transaction?.status === "success") {
    if (!paymentCoversOrder(transaction, order)) {
      throw new ApiError(400, "This payment does not match the order");
    }
    await markPaid(order, transaction);
  }

  const { status } = await Order.findById(orderId);
  res.json({ ...response.data, orderCancelled: status === "cancelled" });
});

// Paystack Webhook: Paystack signs every webhook request with
// HMAC-SHA512(body, PAYSTACK_SECRET_KEY) in the x-paystack-signature
// header. Without checking it, anyone who finds this URL could POST a
// fake "charge.success" event and mark any order as paid for free.
exports.paystackWebhook = asyncHandler(async (req, res) => {
  // An empty key is one anybody can sign with.
  if (!process.env.PAYSTACK_SECRET_KEY) throw new ApiError(503, "Payments are not set up");

  const signature = req.headers["x-paystack-signature"];
  // Signed over the exact raw bytes Paystack sent (captured by the
  // express.json `verify` hook in server.js); re-serializing the parsed
  // req.body could produce different bytes and false-reject legitimate events.
  const expected = crypto
    .createHmac("sha512", process.env.PAYSTACK_SECRET_KEY)
    .update(req.rawBody || Buffer.from(JSON.stringify(req.body)))
    .digest("hex");

  if (!signatureMatches(signature, expected)) {
    return res.status(401).send("Invalid signature");
  }

  const event = req.body;
  if (event.event === "charge.success") {
    const orderId = event.data?.metadata?.orderId;
    if (orderId) {
      const order = await Order.findById(orderId);
      if (order && paymentCoversOrder(event.data, order)) {
        await markPaid(order, event.data);
      } else {
        console.warn(`Paystack payment ${event.data.reference} does not match order ${orderId}`);
      }
    }
  }

  res.status(200).send("Webhook received");
});
