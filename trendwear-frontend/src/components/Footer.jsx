import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <p>&copy; {new Date().getFullYear()} TrendWear GH. All rights reserved.</p>
        <Link to="/contact">Contact us</Link>
      </div>
    </footer>
  );
}

export default Footer;
