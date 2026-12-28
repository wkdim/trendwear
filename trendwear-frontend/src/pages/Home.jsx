import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";
import ProductCard from "../components/ProductCard";
import ProductPhoto from "../components/ProductPhoto";
import heroPhoto from "../images/hero.webp";
import kidsPhoto from "../images/kids.webp";
import menPhoto from "../images/men.webp";
import womenPhoto from "../images/women.webp";

// Categories an admin adds later show the woven pattern instead.
const CATEGORY_PHOTOS = { men: menPhoto, women: womenPhoto, kids: kidsPhoto };

function Home() {
  const [newest, setNewest] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/products", { params: { limit: 4 } })
      .then(({ data }) => setNewest(data.products))
      .catch(() => {})
      .finally(() => setLoading(false));
    api.get("/categories").then(({ data }) => setCategories(data)).catch(() => {});
  }, []);

  return (
    <>
      <div className="hero">
        <div className="wrap">
          <div>
            <h1>
              Stay trendy.
              <br />
              Stay gold.
            </h1>
            <p>Clothes for men, women and kids, priced in cedis.</p>
            <Link to="/shop" className="btn">Shop everything</Link>
          </div>
          <img src={heroPhoto} alt="Two women in matching woven tops and skirts" />
        </div>
      </div>

      <section className="wrap arrivals stack">
        <h2>New in</h2>
        {newest.length > 0 ? (
          <div className="products few">
            {newest.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        ) : (
          <p className="arrivals-note">
            {loading ? "Loading the newest clothes..." : "New clothes are on the way. Please check back soon."}
          </p>
        )}
      </section>

      {categories.length > 0 && (
        <ul className="wrap departments">
          {categories.map((c) => (
            <li key={c._id}>
              <Link to={`/shop?category=${encodeURIComponent(c.name)}`}>
                <ProductPhoto name={c.name} image={CATEGORY_PHOTOS[c.name.toLowerCase()]} />
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default Home;
