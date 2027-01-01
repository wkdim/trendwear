# TrendWear GH

A MERN e-commerce app: Express/Mongoose API in `trendwear-backend/`, React (Vite) storefront + admin panel in `trendwear-frontend/`, payments via Paystack, image hosting via Cloudinary.

## Local setup

### Backend

```
cd trendwear-backend
cp .env.example .env   # fill in real values
npm install
npm run dev             # nodemon, http://localhost:5000
```

Required env vars (see `.env.example`): `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `PAYSTACK_SECRET_KEY`/`PAYSTACK_PUBLIC_KEY`, `CLOUDINARY_*`, `FRONTEND_URL` (used for CORS and for the Paystack payment `callback_url`). When the API is hosted behind a proxy (Render, Railway, Nginx), also set `TRUST_PROXY=1` so rate limits count each visitor separately.

Run tests with `npm test`. Most tests are self-contained; the small DB-dependent subset only runs with:

```
RUN_DB_TESTS=true MONGO_URI=mongodb://127.0.0.1:27017/trendwear_test npm test
```

**Promoting a user to admin.** There's no self-service admin signup (registration always creates a `customer`, on purpose). After a user registers normally, promote them directly in MongoDB:

```js
db.users.updateOne({ email: "you@example.com" }, { $set: { role: "admin" } })
```

### Frontend

```
cd trendwear-frontend
cp .env.example .env   # REACT_APP_API_URL, defaults to http://localhost:5000/api
npm install
npm start                # http://localhost:3000
```

`npm run build` writes the production bundle to `build/`; `npm test` runs the React Testing Library suite.

## Hosting on Vercel

Make two Vercel projects from this repository, and a MongoDB database that Vercel can reach (for example MongoDB Atlas).

1. **API**: set the root directory to `trendwear-backend`. Add the variables from `.env.example`, with `NODE_ENV=production`, `TRUST_PROXY=1` and a long random `JWT_SECRET`. Leave out `PORT`.
2. **Shop**: set the root directory to `trendwear-frontend`. Add `REACT_APP_API_URL`, the API address ending in `/api`.
3. In the API project, set `FRONTEND_URL` to the shop's address with no slash at the end, then redeploy.
4. In Paystack, set the webhook address to `<API address>/api/payments/webhook`.

Rate limits are counted in memory, so on Vercel each running copy of the API keeps its own count.

## Architecture notes

- **Auth**: JWT bearer tokens. `protect` middleware loads the user from the DB on every request (not just the JWT payload), so `req.user._id`/`req.user.role` are always fresh.
- **Cart**: guest carts live in `localStorage`; on login they're merged into the backend `/api/cart` and the app switches to server-backed state for the session.
- **Orders and stock**: placing an order (`POST /api/orders`) takes stock with a conditional update, so two shoppers can't buy the same last item, and saves the name and price of each product as they were at checkout.
- **Payment**: `POST /api/payments/initiate` starts a Paystack transaction in GHS; Paystack redirects to `/checkout/callback`, which calls `POST /api/payments/verify`, and also calls `/api/payments/webhook` (signature checked). Both mark an order paid only if the payment was started for that order, in GHS, and covers the full amount. An unpaid order can be paid from **My orders** for one hour. After that it is cancelled and its stock goes back on sale (`middleware/orderStock.js`). If a payment arrives later than that, the order is brought back when the items are still there; otherwise the admin sees it as **Refund due**.
- **Admin**: `/admin` is gated client-side by role and server-side by the `admin` middleware on every admin/product-write/category-write/order-status route.
- **Contact**: messages from the Contact page are stored and read in the admin area under Messages. They are not emailed.

## Photos

The home page photos in `trendwear-frontend/src/images/` are from Unsplash, free to use under the [Unsplash License](https://unsplash.com/license): [hero](https://unsplash.com/photos/ZaXECz-Rouk), [women](https://unsplash.com/photos/6EvUrguVz7s), [men](https://unsplash.com/photos/mRhim8C5ReI), [kids](https://unsplash.com/photos/5NtjH7NjMVs). Product photos are uploaded in the admin area.

## Known follow-ups

- Stock taken by an order that is never paid is not put back automatically.
- Contact messages could also be sent by email.
