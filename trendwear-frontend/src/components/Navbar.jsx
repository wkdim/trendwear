import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

function Navbar() {
  const { isAuthenticated, isAdmin, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location]);

  const handleLogout = () => {
    if (!window.confirm("Log out of TrendWear GH?")) return;
    logout();
    navigate("/");
  };

  return (
    <header className="site-header">
      <nav className="wrap" aria-label="Main">
        <Link className="brand" to="/">TrendWear GH</Link>
        <button
          className="menu-toggle"
          type="button"
          aria-expanded={open}
          aria-controls="menu"
          onClick={() => setOpen(!open)}
        >
          {open ? "Close" : "Menu"}
          {!open && count > 0 && <span className="count">{count}</span>}
        </button>
        <div className={`menu ${open ? "open" : ""}`} id="menu">
          <NavLink to="/shop">Shop</NavLink>
          <NavLink to="/cart">
            Cart{count > 0 && <span className="count">{count}</span>}
          </NavLink>
          <NavLink to="/contact">Contact</NavLink>
          {isAdmin && <NavLink to="/admin">Admin</NavLink>}
          {isAuthenticated ? (
            <>
              <NavLink to="/orders">My orders</NavLink>
              <button type="button" onClick={handleLogout}>Log out</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <NavLink to="/register">Register</NavLink>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

export default Navbar;
