const express = require("express");
const { getDashboard, getUsers, getOrders } = require("../controllers/adminController");
const { protect, admin } = require("../middleware/authMiddleware");
const { freshStock } = require("../middleware/orderStock");

const router = express.Router();

router.get("/dashboard", protect, admin, getDashboard);
router.get("/users", protect, admin, getUsers);
router.get("/orders", protect, admin, freshStock, getOrders);

module.exports = router;
