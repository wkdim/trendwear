// Attacks that must fail. The database ones need RUN_DB_TESTS=true + MONGO_URI.
const crypto = require("crypto");
const path = require("path");
const { spawnSync } = require("child_process");
const request = require("supertest");
const jwt = require("jsonwebtoken");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";
process.env.PAYSTACK_SECRET_KEY = "sk_test_dummy";

jest.mock("axios");
const axios = require("axios");
const mongoose = require("mongoose");
const app = require("../server");
const User = require("../models/User");
const Product = require("../models/Product");
const Cart = require("../models/Cart");
const Order = require("../models/Order");

const describeWithDb = process.env.RUN_DB_TESTS === "true" ? describe : describe.skip;

describe("starting in production", () => {
  const start = (secret) =>
    spawnSync(process.execPath, ["-e", 'require("./server")'], {
      cwd: path.join(__dirname, ".."),
      env: { ...process.env, NODE_ENV: "production", NODE_OPTIONS: "", JWT_SECRET: secret },
    }).status;

  it("refuses the public example secret, and accepts a long random one", () => {
    expect(start("replace-with-a-long-random-string")).not.toBe(0);
    expect(start(crypto.randomBytes(32).toString("hex"))).toBe(0);
  }, 20000);
});

describeWithDb("attacks (requires RUN_DB_TESTS=true + MONGO_URI)", () => {
  let user;
  let auth;

  beforeAll(() => mongoose.connect(process.env.MONGO_URI));
  beforeEach(async () => {
    user = await User.create({
      name: "Attacker",
      email: `attacker-${process.pid}-${Date.now()}@trendwear-attacks.com`,
      passwordHash: "x",
    });
    auth = `Bearer ${jwt.sign({ id: user._id }, process.env.JWT_SECRET)}`;
  });
  afterEach(async () => {
    process.env.PAYSTACK_SECRET_KEY = "sk_test_dummy";
    await Promise.all([Order.deleteMany({ user: user._id }), Cart.deleteMany({ user: user._id }), user.deleteOne()]);
  });
  afterAll(() => mongoose.connection.close());

  it("a fake payment is refused when the Paystack key was never filled in", async () => {
    process.env.PAYSTACK_SECRET_KEY = ""; // as it is in .env.example
    const order = await Order.create({ user: user._id, products: [], totalAmount: 5000 });
    const body = JSON.stringify({
      event: "charge.success",
      data: { status: "success", amount: 500000, currency: "GHS", reference: "fake", metadata: { orderId: order._id } },
    });
    const res = await request(app)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("x-paystack-signature", crypto.createHmac("sha512", "").update(body).digest("hex"))
      .send(body);

    expect((await Order.findById(order._id)).paymentStatus).toBe("unpaid");
    expect(res.status).toBe(503);
  });

  it("pressing Place order several times at once makes one order", async () => {
    const product = await Product.create({ name: "Attack shirt", price: 10, category: "Men", stock: 10 });
    await Cart.create({ user: user._id, products: [{ product: product._id, quantity: 1 }] });
    const results = await Promise.all(
      Array.from({ length: 5 }, () => request(app).post("/api/orders").set("Authorization", auth).send({}))
    );
    const { stock } = await Product.findById(product._id);
    await product.deleteOne();

    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(stock).toBe(9);
  });

  describe("holding stock without paying", () => {
    let product;
    let order;
    const HOUR = 60 * 60 * 1000;
    const stock = async () => (await Product.findById(product._id)).stock;
    const reload = () => Order.findById(order._id);
    const age = (ms) => Order.collection.updateOne({ _id: order._id }, { $set: { createdAt: new Date(Date.now() - ms) } });
    const visitShop = () => request(app).get(`/api/products/${product._id}`);
    const pay = () => {
      const data = { status: "success", reference: "r", amount: 5000, currency: "GHS", metadata: { orderId: order._id.toString() } };
      axios.get.mockResolvedValueOnce({ data: { status: true, data } });
      return request(app)
        .post("/api/payments/verify")
        .set("Authorization", auth)
        .send({ reference: "r", orderId: order._id.toString() });
    };

    beforeEach(async () => {
      product = await Product.create({ name: "Held shirt", price: 10, category: "Men", stock: 5 });
      await Cart.create({ user: user._id, products: [{ product: product._id, quantity: 5 }] });
      const res = await request(app).post("/api/orders").set("Authorization", auth).send({});
      order = await Order.findById(res.body._id);
      expect(await stock()).toBe(0);
    });
    afterEach(() => product.deleteOne());

    it("is let go after an hour, once, and not before", async () => {
      await age(HOUR - 60000);
      expect((await visitShop()).body.stock).toBe(0);

      await age(HOUR + 60000);
      await Promise.all(Array.from({ length: 5 }, visitShop));
      expect(await stock()).toBe(5);
      expect((await reload()).status).toBe("cancelled");

      const again = await request(app)
        .post("/api/payments/initiate")
        .set("Authorization", auth)
        .send({ orderId: order._id.toString(), email: "a@example.com" });
      expect(again.status).toBe(400);
    });

    it("never cancels an order that was paid, or sent out unpaid by the shop", async () => {
      await pay();
      await age(HOUR * 5);
      await visitShop();
      expect((await reload()).status).toBe("pending");

      await Order.updateOne({ _id: order._id }, { paymentStatus: "unpaid", status: "shipped" });
      await visitShop();
      expect((await reload()).status).toBe("shipped");
      expect(await stock()).toBe(0);
    });

    it("a late payment brings the order back, taking the stock once", async () => {
      await age(HOUR * 2);
      await visitShop();
      expect((await pay()).body.orderCancelled).toBe(false);
      await pay();
      expect(await reload()).toMatchObject({ status: "pending", paymentStatus: "paid" });
      expect(await stock()).toBe(0);
    });

    it("a late payment for items now sold shows up as paid but cancelled", async () => {
      await age(HOUR * 2);
      await visitShop();
      await Product.updateOne({ _id: product._id }, { stock: 2 });
      expect((await pay()).body.orderCancelled).toBe(true);
      expect(await reload()).toMatchObject({ status: "cancelled", paymentStatus: "paid" });
      expect(await stock()).toBe(2);
    });

    it("a cancelled order cannot be marked as shipped", async () => {
      await Order.updateOne({ _id: order._id }, { status: "cancelled" });
      await User.updateOne({ _id: user._id }, { role: "admin" });
      const res = await request(app).put(`/api/orders/${order._id}`).set("Authorization", auth).send({ status: "shipped" });
      expect(res.status).toBe(400);
    });
  });

  it("the wrong kind of password is a bad request, not a server error", async () => {
    for (const password of [{ a: 1 }, ["long enough"], 12345678]) {
      const email = `object-${Date.now()}@trendwear-attacks.com`;
      const register = await request(app).post("/api/auth/register").send({ name: "A", email, password });
      const login = await request(app).post("/api/auth/login").send({ email: user.email, password });
      expect([register.status, login.status]).toEqual([400, 400]);
    }
  });

  it("server faults don't describe the inside of the server", async () => {
    const order = await Order.create({ user: user._id, products: [], totalAmount: 10 });
    axios.post.mockRejectedValueOnce(new Error("connect ECONNREFUSED 10.0.0.5:443"));
    const res = await request(app)
      .post("/api/payments/initiate")
      .set("Authorization", auth)
      .send({ orderId: order._id.toString(), email: "a@example.com" });
    expect(res.status).toBe(500);
    expect(res.body.message).not.toMatch(/ECONNREFUSED|10\.0/);
  });
});
