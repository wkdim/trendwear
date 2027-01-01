import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import api, { apiErrorMessage } from "../api/axios";
import Alert from "../components/Alert";
import Spinner from "../components/Spinner";
import { useAuth } from "../context/AuthContext";
import { formatMoney } from "../money";
import { payForOrder } from "../payment";

const DELIVERY = { pending: "Getting ready", shipped: "On its way", delivered: "Delivered" };

function Orders() {
  const { user } = useAuth();
  const location = useLocation();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState(location.state?.error || "");
  const [loadFailed, setLoadFailed] = useState(false);
  const [paying, setPaying] = useState(null);

  useEffect(() => {
    api
      .get("/orders/myorders")
      .then(({ data }) => setOrders(data))
      .catch((err) => {
        setLoadFailed(true);
        setError(apiErrorMessage(err, "Could not load your orders"));
      });
  }, []);

  const handlePay = async (order) => {
    setError("");
    setPaying(order._id);
    try {
      await payForOrder(order._id, user.email);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not open the payment page"));
      setPaying(null);
    }
  };

  return (
    <div className="wrap medium page">
      <h1>My orders</h1>
      <Alert onClose={() => setError("")}>{error}</Alert>
      {!orders ? (
        !loadFailed && <Spinner />
      ) : orders.length === 0 ? (
        <div className="stack">
          <p>You have not ordered anything yet.</p>
          <Link to="/shop" className="btn">Go to the shop</Link>
        </div>
      ) : (
        orders.map((order) => {
          const paid = order.paymentStatus === "paid";
          const cancelled = order.status === "cancelled";
          return (
            <article className="order" key={order._id}>
              <header>
                <h2>{new Date(order.createdAt).toLocaleDateString("en-GB", { dateStyle: "long" })}</h2>
                <span className={`tag ${paid && !cancelled ? "good" : "wait"}`}>
                  {cancelled ? "Cancelled" : paid ? DELIVERY[order.status] : "Not paid"}
                </span>
              </header>
              <ul className="lines plain">
                {order.products.map((line, i) => {
                  const price = line.price ?? line.product?.price;
                  return (
                    <li key={line._id || i}>
                      <span>
                        {line.name || line.product?.name || "Removed product"}{" "}
                        <span className="muted">x {line.quantity}</span>
                      </span>
                      <span className="amount">{price != null && formatMoney(price * line.quantity)}</span>
                    </li>
                  );
                })}
              </ul>
              <p className="total">
                <span>Total</span>
                <span>{formatMoney(order.totalAmount)}</span>
              </p>
              {cancelled && (
                <p className="muted">
                  {paid
                    ? "Your payment arrived after these items sold out. The shop owes you a refund."
                    : "This was not paid within an hour, so the items went back on sale."}
                </p>
              )}
              {!paid && !cancelled && (
                <button className="btn" disabled={paying !== null} onClick={() => handlePay(order)}>
                  {paying === order._id ? "Opening Paystack..." : "Pay now"}
                </button>
              )}
            </article>
          );
        })
      )}
    </div>
  );
}

export default Orders;
