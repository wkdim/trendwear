import { useState } from "react";
import { apiErrorMessage } from "../api/axios";
import { useCart } from "../context/CartContext";
import { formatMoney } from "../money";
import ProductPhoto from "./ProductPhoto";

function ProductCard({ product }) {
  const { addItem } = useCart();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState("");

  const handleAdd = async () => {
    setAdding(true);
    setError("");
    try {
      await addItem(product);
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not add this to your cart"));
    } finally {
      setAdding(false);
    }
  };

  const soldOut = product.stock === 0;
  const label = soldOut ? "Sold out" : added ? "Added" : "Add to cart";

  return (
    <article className="product">
      <ProductPhoto name={product.name} image={product.image} alt={product.name} />
      <h3>{product.name}</h3>
      <p className="price">{formatMoney(product.price)}</p>
      {error && <p role="alert">{error}</p>}
      <button
        className="btn plain wide"
        onClick={handleAdd}
        disabled={adding || soldOut}
        aria-label={`${label}: ${product.name}`}
      >
        {label}
      </button>
    </article>
  );
}

export default ProductCard;
