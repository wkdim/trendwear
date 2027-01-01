import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api, { apiErrorMessage } from "../api/axios";
import { useCart } from "../context/CartContext";
import Spinner from "../components/Spinner";

// Paystack redirects here (see callback_url in paymentController.initiatePayment)
// with ?reference=... once the shopper finishes paying.
function PaymentCallback() {
  const [searchParams] = useSearchParams();
  const { clearGuestCart, refresh } = useCart();
  const [status, setStatus] = useState("verifying"); // verifying | success | failed
  const [message, setMessage] = useState("");

  useEffect(() => {
    const reference = searchParams.get("reference") || searchParams.get("trxref");
    const orderId = searchParams.get("orderId") || sessionStorage.getItem("lastOrderId");

    if (!reference || !orderId) {
      setStatus("failed");
      setMessage("There is no payment to check here. If you did pay, look in My orders.");
      return;
    }

    api
      .post("/payments/verify", { reference, orderId })
      .then(({ data }) => {
        if (data.orderCancelled) {
          setStatus("failed");
          setMessage("You were charged, but the items sold out before your payment arrived. The shop owes you a refund.");
        } else if (data.data?.status === "success") {
          setStatus("success");
          clearGuestCart();
          refresh();
        } else {
          setStatus("failed");
          setMessage("The payment did not go through. You can try again from your orders.");
        }
      })
      .catch((err) => {
        setStatus("failed");
        setMessage(apiErrorMessage(err, "Could not verify payment"));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  if (status === "verifying") return <Spinner label="Checking your payment..." />;

  return (
    <div className="wrap medium page stack">
      {status === "success" ? (
        <>
          <h1>Thank you. Your payment went through.</h1>
          <p>We are getting your order ready.</p>
        </>
      ) : (
        <>
          <h1>There is a problem with your payment</h1>
          <p>{message}</p>
        </>
      )}
      <Link to="/orders" className="btn">See my orders</Link>
    </div>
  );
}

export default PaymentCallback;
