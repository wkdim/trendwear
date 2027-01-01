import { useEffect, useState } from "react";
import api, { apiErrorMessage } from "../../api/axios";
import Alert from "../Alert";
import Spinner from "../Spinner";
import { formatMoney } from "../../money";

const STATUSES = ["pending", "shipped", "delivered"];

function OrdersManager() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = () => {
    setLoading(true);
    api
      .get("/admin/orders")
      .then(({ data }) => setOrders(data))
      .catch((err) => setError(apiErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleStatusChange = async (id, status) => {
    try {
      await api.put(`/orders/${id}`, { status });
      load();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not update order"));
    }
  };

  if (loading) return <Spinner />;

  return (
    <>
      <Alert onClose={() => setError("")}>{error}</Alert>
      {orders.length === 0 ? (
        <p>No orders yet.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Customer</th>
                <th>Items</th>
                <th className="num">Total</th>
                <th>Payment</th>
                <th>Delivery</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order._id}>
                  <td>{new Date(order.createdAt).toLocaleDateString("en-GB", { dateStyle: "medium" })}</td>
                  <td>{order.user?.name || "Deleted user"}</td>
                  <td>
                    {order.products.map((line, i) => (
                      <div key={line._id || i}>
                        {line.name || line.product?.name || "Removed product"} x {line.quantity}
                      </div>
                    ))}
                  </td>
                  <td className="num">{formatMoney(order.totalAmount)}</td>
                  <td>
                    <span className={`tag ${order.paymentStatus === "paid" && order.status !== "cancelled" ? "good" : "wait"}`}>
                      {order.paymentStatus !== "paid" ? "Not paid" : order.status === "cancelled" ? "Refund due" : "Paid"}
                    </span>
                  </td>
                  <td>
                    {order.status === "cancelled" ? "Cancelled" : <select
                      className="cell-select"
                      aria-label={`Delivery status for ${order.user?.name || "this order"}`}
                      value={order.status}
                      onChange={(e) => handleStatusChange(order._id, e.target.value)}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>
                      ))}
                    </select>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default OrdersManager;
