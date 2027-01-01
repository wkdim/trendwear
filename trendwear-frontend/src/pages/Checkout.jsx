import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { apiErrorMessage } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import Alert from "../components/Alert";
import Field from "../components/Field";
import { formatMoney } from "../money";
import { payForOrder } from "../payment";

function Checkout() {
  const { user } = useAuth();
  const { items, total, refresh } = useCart();
  const navigate = useNavigate();
  const [email, setEmail] = useState(user?.email || "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    let order;
    try {
      ({ data: order } = await api.post("/orders", {}));
    } catch (err) {
      setError(apiErrorMessage(err, "Could not place your order"));
      setSubmitting(false);
      return;
    }
    try {
      await payForOrder(order._id, email);
    } catch {
      // The order exists and the cart is now empty, so carry on from My orders.
      refresh();
      navigate("/orders", {
        state: { error: "Your order is saved, but the payment page did not open. Press Pay now within an hour to keep your items." },
      });
    }
  };

  if (items.length === 0 && !submitting) {
    return (
      <div className="wrap medium page stack">
        <h1>Checkout</h1>
        <p>There is nothing in your cart yet.</p>
        <Link to="/shop" className="btn">Go to the shop</Link>
      </div>
    );
  }

  return (
    <div className="wrap medium page">
      <h1>Checkout</h1>
      <Alert onClose={() => setError("")}>{error}</Alert>

      <ul className="lines plain">
        {items.map((item) => (
          <li key={item.productId}>
            <span>
              {item.name} <span className="muted">x {item.quantity}</span>
            </span>
            <span className="amount">{formatMoney(item.price * item.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="total">
        <span>Total</span>
        <span>{formatMoney(total)}</span>
      </p>

      <form className="stack" onSubmit={handleSubmit}>
        <Field
          label="Email for your receipt"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <button type="submit" className="btn wide" disabled={submitting}>
          {submitting ? "Opening Paystack..." : `Pay ${formatMoney(total)}`}
        </button>
        <p className="muted">You pay on Paystack's page and come back here.</p>
      </form>
    </div>
  );
}

export default Checkout;
