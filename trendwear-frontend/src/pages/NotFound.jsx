import { Link } from "react-router-dom";

function NotFound() {
  return (
    <div className="wrap medium page stack">
      <h1>We can't find that page</h1>
      <p>The link may be old, or the address may have a typing mistake.</p>
      <Link to="/shop" className="btn">Go to the shop</Link>
    </div>
  );
}

export default NotFound;
