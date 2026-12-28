import { Link } from "react-router-dom";
import ProductPhoto from "../components/ProductPhoto";
import Spinner from "../components/Spinner";
import { useCart } from "../context/CartContext";
import { formatMoney } from "../money";

function Cart() {
  const { items, total, removeItem, loading } = useCart();

  return (
    <div className="wrap medium page">
      <h1>Your cart</h1>
      {items.length > 0 ? (
        <>
          <ul className="lines">
            {items.map((item) => (
              <li key={item.productId}>
                <ProductPhoto name={item.name} image={item.image} />
                <div>
                  <p>{item.name}</p>
                  <p className="muted">
                    {item.quantity} at {formatMoney(item.price)}
                  </p>
                  <button className="link-btn" onClick={() => removeItem(item.productId)}>
                    Remove<span className="visually-hidden"> {item.name}</span>
                  </button>
                </div>
                <p className="amount">{formatMoney(item.price * item.quantity)}</p>
              </li>
            ))}
          </ul>
          <p className="total">
            <span>Total</span>
            <span>{formatMoney(total)}</span>
          </p>
          <Link to="/checkout" className="btn">Go to checkout</Link>
        </>
      ) : loading ? (
        <Spinner label="Loading your cart..." />
      ) : (
        <div className="stack">
          <p>There is nothing in your cart yet.</p>
          <Link to="/shop" className="btn">Go to the shop</Link>
        </div>
      )}
    </div>
  );
}

export default Cart;
