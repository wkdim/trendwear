const express = require("express");
const { placeOrder, getMyOrders, updateOrderStatus } = require("../controllers/orderController");
const { protect, admin } = require("../middleware/authMiddleware");
const { orderStatusRules, validate } = require("../middleware/validators");
const { freshStock } = require("../middleware/orderStock");

const router = express.Router();

router.post("/", protect, freshStock, placeOrder);
router.get("/myorders", protect, freshStock, getMyOrders);
router.put("/:id", protect, admin, orderStatusRules, validate, updateOrderStatus);

module.exports = router;
