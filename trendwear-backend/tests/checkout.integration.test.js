// Money and stock rules, against a real MongoDB with Paystack mocked.
// See auth.integration.test.js for the RUN_DB_TESTS gating rationale.
const crypto = require("crypto");
const request = require("supertest");
const jwt = require("jsonwebtoken");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";
process.env.PAYSTACK_SECRET_KEY = "sk_test_dummy";

jest.mock("axios");
const axios = require("axios");
const app = require("../server");

const describeWithDb = process.env.RUN_DB_TESTS === "true" ? describe : describe.skip;

describe("Paystack webhook signature (no database required)", () => {
  it.each([undefined, "nope", "a".repeat(128)])(
    "rejects a bad signature: %s",
    async (signature) => {
      const req = request(app).post("/api/payments/webhook");
      if (signature) req.set("x-paystack-signature", signature);
      const res = await req.send({ event: "charge.success" });
      expect(res.status).toBe(401);
    }
  );
});

describeWithDb("checkout (requires RUN_DB_TESTS=true + MONGO_URI)", () => {
  const mongoose = require("mongoose");
  const User = require("../models/User");
  const Product = require("../models/Product");
  const Cart = require("../models/Cart");
  const Order = require("../models/Order");

  let n = 0;
  const created = { users: [], products: [] };

  const makeUser = async (role = "customer") => {
    const user = await User.create({
      name: "Checkout Test",
      email: `checkout-${process.pid}-${Date.now()}-${n++}@trendwear-checkout.com`,
      passwordHash: "x",
      role,
    });
    created.users.push(user._id);
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "1h" });
    return { user, auth: `Bearer ${token}` };
  };
  const makeProduct = async (fields = {}) => {
    const product = await Product.create({
      name: `Checkout Product ${n++}`,
      price: 100,
      category: "Men",
      stock: 5,
      ...fields,
    });
    created.products.push(product._id);
    return product;
  };
  const fillCart = (user, ...lines) =>
    Cart.create({
      user: user._id,
      products: lines.map(([product, quantity]) => ({ product: product._id, quantity })),
    });
  const placeOrder = (auth) => request(app).post("/api/orders").set("Authorization", auth).send({});
  const stockOf = async (product) => (await Product.findById(product._id)).stock;

  const transaction = (order, overrides = {}) => ({
    status: "success",
    reference: "ref-1",
    amount: Math.round(order.totalAmount * 100),
    currency: "GHS",
    metadata: { orderId: order._id.toString() },
    ...overrides,
  });
  const verify = (auth, order, tx) => {
    axios.get.mockResolvedValueOnce({ data: { status: true, data: tx } });
    return request(app)
      .post("/api/payments/verify")
      .set("Authorization", auth)
      .send({ reference: "ref-1", orderId: order._id.toString() });
  };
  const webhook = (data) => {
    const body = JSON.stringify({ event: "charge.success", data });
    const signature = crypto
      .createHmac("sha512", process.env.PAYSTACK_SECRET_KEY)
      .update(body)
      .digest("hex");
    return request(app)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("x-paystack-signature", signature)
      .send(body);
  };
  const paymentStatus = async (order) => (await Order.findById(order._id)).paymentStatus;

  beforeAll(async () => {
    await mongoose.connect(process.env.MONGO_URI);
  });
  afterEach(() => jest.resetAllMocks());
  afterAll(async () => {
    await Promise.all([
      Order.deleteMany({ user: { $in: created.users } }),
      Cart.deleteMany({ user: { $in: created.users } }),
      Product.deleteMany({ _id: { $in: created.products } }),
      User.deleteMany({ _id: { $in: created.users } }),
    ]);
    await mongoose.connection.close();
  });

  describe("placing an order", () => {
    it("totals the cart, takes the stock and empties the cart", async () => {
      const { user, auth } = await makeUser();
      const shirt = await makeProduct({ price: 19.99, stock: 5 });
      const cap = await makeProduct({ price: 0.1, stock: 9 });
      await fillCart(user, [shirt, 3], [cap, 3]);

      const res = await placeOrder(auth);

      expect(res.status).toBe(201);
      expect(res.body.totalAmount).toBe(60.27);
      expect(await stockOf(shirt)).toBe(2);
      expect(await stockOf(cap)).toBe(6);
      expect((await Cart.findOne({ user: user._id })).products).toHaveLength(0);
    });

    it("remembers the price paid even if the product changes later", async () => {
      const { user, auth } = await makeUser();
      const product = await makeProduct({ price: 80 });
      await fillCart(user, [product, 1]);
      const { body } = await placeOrder(auth);

      await Product.updateOne({ _id: product._id }, { price: 500, name: "Renamed" });

      const order = await Order.findById(body._id);
      expect(order.products[0].price).toBe(80);
      expect(order.products[0].name).toBe(product.name);
    });

    it("never sells the last item twice", async () => {
      const last = await makeProduct({ stock: 1 });
      const buyers = await Promise.all(Array.from({ length: 6 }, () => makeUser()));
      await Promise.all(buyers.map(({ user }) => fillCart(user, [last, 1])));

      const results = await Promise.all(buyers.map(({ auth }) => placeOrder(auth)));

      expect(results.filter((r) => r.status === 201)).toHaveLength(1);
      expect(results.filter((r) => r.status === 400)).toHaveLength(5);
      expect(await stockOf(last)).toBe(0);
    });

    it("puts stock back when another line in the cart is sold out", async () => {
      const { user, auth } = await makeUser();
      const plenty = await makeProduct({ stock: 5 });
      const none = await makeProduct({ stock: 0 });
      await fillCart(user, [plenty, 2], [none, 1]);

      const res = await placeOrder(auth);

      expect(res.status).toBe(400);
      expect(await stockOf(plenty)).toBe(5);
      expect(await Order.countDocuments({ user: user._id })).toBe(0);
    });
  });

  describe("paying", () => {
    const makeOrder = async (totalAmount = 300) => {
      const buyer = await makeUser();
      const order = await Order.create({ user: buyer.user._id, products: [], totalAmount });
      return { ...buyer, order };
    };

    it("starts a Paystack payment in cedis for the exact order total", async () => {
      const { auth, order } = await makeOrder(19.99);
      axios.post.mockResolvedValueOnce({ data: { status: true, data: {} } });

      await request(app)
        .post("/api/payments/initiate")
        .set("Authorization", auth)
        .send({ orderId: order._id.toString(), email: "a@b.com" });

      expect(axios.post.mock.calls[0][1]).toMatchObject({ amount: 1999, currency: "GHS" });
    });

    it("marks an order paid when the payment matches it", async () => {
      const { auth, order } = await makeOrder();
      const res = await verify(auth, order, transaction(order));
      expect(res.status).toBe(200);
      expect(await paymentStatus(order)).toBe("paid");
    });

    it("refuses a payment that was made for a different order", async () => {
      const { auth, order } = await makeOrder(3000);
      const { order: cheap } = await makeOrder(1);
      const res = await verify(auth, order, transaction(cheap));
      expect(res.status).toBe(400);
      expect(await paymentStatus(order)).toBe("unpaid");
    });

    it.each([
      ["too little money", { amount: 100 }],
      ["another currency", { currency: "NGN" }],
      ["no order attached", { metadata: "" }],
    ])("refuses a payment with %s", async (_, overrides) => {
      const { auth, order } = await makeOrder();
      const res = await verify(auth, order, transaction(order, overrides));
      expect(res.status).toBe(400);
      expect(await paymentStatus(order)).toBe("unpaid");
    });

    it("leaves the order unpaid when the payment failed", async () => {
      const { auth, order } = await makeOrder();
      const res = await verify(auth, order, transaction(order, { status: "failed" }));
      expect(res.status).toBe(200);
      expect(await paymentStatus(order)).toBe("unpaid");
    });

    it("does not let a reference change which Paystack address is called", async () => {
      const { auth, order } = await makeOrder();
      axios.get.mockResolvedValueOnce({ data: { data: { status: "failed" } } });
      await request(app)
        .post("/api/payments/verify")
        .set("Authorization", auth)
        .send({ reference: "../../refund?x=1", orderId: order._id.toString() });
      expect(axios.get.mock.calls[0][0]).toBe(
        "https://api.paystack.co/transaction/verify/..%2F..%2Frefund%3Fx%3D1"
      );
    });

    it("does not let someone verify another person's order", async () => {
      const { order } = await makeOrder();
      const { auth: stranger } = await makeUser();
      const res = await verify(stranger, order, transaction(order));
      expect(res.status).toBe(403);
      expect(await paymentStatus(order)).toBe("unpaid");
    });

    it("webhook marks a matching order paid, and ignores a short payment", async () => {
      const { order } = await makeOrder();
      const { order: other } = await makeOrder();
      expect((await webhook(transaction(order))).status).toBe(200);
      expect((await webhook(transaction(other, { amount: 1 }))).status).toBe(200);
      expect(await paymentStatus(order)).toBe("paid");
      expect(await paymentStatus(other)).toBe("unpaid");
    });
  });

  describe("cart and products", () => {
    it("adds quantities as numbers, even when sent as text", async () => {
      const { auth } = await makeUser();
      const product = await makeProduct({ stock: 50 });
      const add = (quantity) =>
        request(app)
          .post("/api/cart")
          .set("Authorization", auth)
          .send({ productId: product._id.toString(), quantity });
      await add("1");
      const res = await add("1");
      expect(res.body.products[0].quantity).toBe(2);
    });

    it("lets a product use any category an admin has made", async () => {
      const { auth } = await makeUser("admin");
      const res = await request(app)
        .post("/api/products")
        .set("Authorization", auth)
        .send({ name: "Beaded sandals", price: 90, category: "Shoes" });
      expect(res.status).toBe(201);
      created.products.push(res.body._id);
    });

    it("keeps contact messages for admins only", async () => {
      const text = `Hello ${Date.now()}`;
      const sent = await request(app)
        .post("/api/messages")
        .send({ name: "Ama", email: "ama@example.com", message: text });
      expect(sent.status).toBe(201);
      const empty = await request(app).post("/api/messages").send({ name: "Ama" });
      expect(empty.status).toBe(400);

      const { auth: shopper } = await makeUser();
      const { auth: admin } = await makeUser("admin");
      const read = (auth) => request(app).get("/api/messages").set("Authorization", auth);
      expect((await read(shopper)).status).toBe(403);
      const mine = (await read(admin)).body.find((m) => m.message === text);
      expect(mine.email).toBe("ama@example.com");
      const removed = await request(app)
        .delete(`/api/messages/${mine._id}`)
        .set("Authorization", admin);
      expect(removed.status).toBe(200);
    });

    it("treats search text as plain text", async () => {
      await makeProduct({ name: "Plain Hoodie" });
      const wildcard = await request(app).get("/api/products").query({ search: ".*" });
      expect(wildcard.status).toBe(200);
      expect(wildcard.body.total).toBe(0);
      const broken = await request(app).get("/api/products").query({ search: "(" });
      expect(broken.status).toBe(200);
    });

    it("checks required fields on a new product, but not on an update", async () => {
      const { auth } = await makeUser("admin");
      const product = await makeProduct();
      const add = await request(app)
        .post("/api/products")
        .set("Authorization", auth)
        .send({ price: 5, category: "Men" });
      expect(add.status).toBe(400);
      expect(add.body.message).toBe("Validation failed");

      const update = await request(app)
        .put(`/api/products/${product._id}`)
        .set("Authorization", auth)
        .send({ stock: 7 });
      expect(update.status).toBe(200);
      expect(update.body.stock).toBe(7);
    });
  });
});
