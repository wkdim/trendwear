import api from "./api/axios";

// Sends the shopper to Paystack to pay for an order.
export const payForOrder = async (orderId, email) => {
  const { data } = await api.post("/payments/initiate", { orderId, email });
  // Paystack's redirect back only carries its own reference, not our order, so
  // keep the order id to read on /checkout/callback.
  sessionStorage.setItem("lastOrderId", orderId);
  window.location.href = data.data.authorization_url;
};
