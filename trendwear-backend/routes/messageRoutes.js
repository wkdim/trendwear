const express = require("express");
const { createMessage, getMessages, deleteMessage } = require("../controllers/messageController");
const { protect, admin } = require("../middleware/authMiddleware");
const { messageLimiter } = require("../middleware/rateLimiters");
const { messageRules, idParamRules, validate } = require("../middleware/validators");

const router = express.Router();

router.post("/", messageLimiter, messageRules, validate, createMessage);
router.get("/", protect, admin, getMessages);
router.delete("/:id", protect, admin, idParamRules, validate, deleteMessage);

module.exports = router;
