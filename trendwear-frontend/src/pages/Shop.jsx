import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api, { apiErrorMessage } from "../api/axios";
import ProductCard from "../components/ProductCard";
import Spinner from "../components/Spinner";
import Alert from "../components/Alert";
import Field from "../components/Field";

const PAGE_SIZE = 12;

function Shop() {
  // The category lives in the address, so links such as /shop?category=Men work.
  const [params, setParams] = useSearchParams();
  const category = params.get("category") || "";
  const [search, setSearch] = useState("");
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/categories").then(({ data }) => setCategories(data)).catch(() => {});
  }, []);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    const query = { limit };
    if (search) query.search = search;
    if (category) query.category = category;

    const timeout = setTimeout(() => {
      api
        .get("/products", { params: query })
        .then(({ data }) => {
          if (!current) return;
          setProducts(data.products);
          setTotal(data.total);
        })
        .catch((err) => current && setError(apiErrorMessage(err, "Could not load products")))
        .finally(() => current && setLoading(false));
    }, search ? 300 : 0); // wait for a pause in typing

    return () => {
      current = false;
      clearTimeout(timeout);
    };
  }, [search, category, limit]);

  const handleCategory = (e) => {
    setLimit(PAGE_SIZE);
    setParams(e.target.value ? { category: e.target.value } : {}, { replace: true });
  };

  return (
    <div className="wrap page">
      <h1>{category || "All clothes"}</h1>

      <div className="filters">
        <Field
          label="Search"
          type="search"
          value={search}
          onChange={(e) => {
            setLimit(PAGE_SIZE);
            setSearch(e.target.value);
          }}
        />
        <Field label="Category" as="select" value={category} onChange={handleCategory}>
          <option value="">All</option>
          {categories.map((c) => (
            <option key={c._id} value={c.name}>{c.name}</option>
          ))}
        </Field>
      </div>

      <Alert onClose={() => setError("")}>{error}</Alert>

      {products.length > 0 ? (
        <>
          <div className="products" aria-busy={loading}>
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
          {total > products.length && (
            <p className="page">
              <button className="btn plain" disabled={loading} onClick={() => setLimit(limit + PAGE_SIZE)}>
                Show more
              </button>
            </p>
          )}
        </>
      ) : loading ? (
        <Spinner />
      ) : (
        !error && <p>Nothing matches. Try another word or category.</p>
      )}
    </div>
  );
}

export default Shop;
