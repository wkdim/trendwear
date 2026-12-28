const Message = require("../models/Message");
const asyncHandler = require("../middleware/asyncHandler");
const ApiError = require("../middleware/apiError");

// Send a message to the shop (anyone)
exports.createMessage = asyncHandler(async (req, res) => {
  const { name, email, message } = req.body;
  await Message.create({ name, email, message });
  res.status(201).json({ message: "Message sent" });
});

// Read messages, newest first (Admin)
exports.getMessages = asyncHandler(async (req, res) => {
  res.json(await Message.find().sort({ createdAt: -1 }).limit(200));
});

// Delete a message (Admin)
exports.deleteMessage = asyncHandler(async (req, res) => {
  const message = await Message.findByIdAndDelete(req.params.id);
  if (!message) throw new ApiError(404, "Message not found");
  res.json({ message: "Message deleted" });
});
