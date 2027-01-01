const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  products: [
    {
      product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
      // As they were at checkout, so later product edits don't rewrite history.
      name: String,
      price: Number,
      quantity: Number,
    }
  ],
  totalAmount: { type: Number, required: true },
  status: { type: String, enum: ["pending", "shipped", "delivered", "cancelled"], default: "pending" },
  paymentStatus: { type: String, enum: ["unpaid", "paid"], default: "unpaid" },
  paymentReference: { type: String },
}, { timestamps: true });

// For finding unpaid orders that have held their stock too long.
orderSchema.index({ paymentStatus: 1, status: 1, createdAt: 1 });

module.exports = mongoose.model("Order", orderSchema);
