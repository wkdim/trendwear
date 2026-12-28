import { useEffect, useState } from "react";
import api, { apiErrorMessage } from "../../api/axios";
import Alert from "../Alert";
import Field from "../Field";
import Spinner from "../Spinner";
import { formatMoney } from "../../money";

const emptyForm = { name: "", description: "", price: "", category: "", stock: "", image: "" };

function ProductsManager() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [categories, setCategories] = useState([]);

  useEffect(() => {
    api.get("/categories").then(({ data }) => setCategories(data)).catch(() => {});
  }, []);

  // Keeps an edited product's category on the list even if it was deleted.
  const categoryNames = [...new Set([...categories.map((c) => c.name), form.category])].filter(Boolean);

  const load = () => {
    setLoading(true);
    api
      .get("/products", { params: { limit: 100 } })
      .then(({ data }) => setProducts(data.products))
      .catch((err) => setError(apiErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const body = new FormData();
      body.append("image", file);
      const { data } = await api.post("/products/upload", body, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setForm((f) => ({ ...f, image: data.url }));
    } catch (err) {
      setError(apiErrorMessage(err, "Image upload failed"));
    } finally {
      setUploading(false);
    }
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const payload = { ...form, price: Number(form.price), stock: Number(form.stock) || 0 };
    try {
      if (editingId) {
        await api.put(`/products/${editingId}`, payload);
      } else {
        await api.post("/products", payload);
      }
      resetForm();
      load();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not save product"));
    }
  };

  const handleEdit = (product) => {
    window.scrollTo({ top: 0 });
    setEditingId(product._id);
    setForm({
      name: product.name,
      description: product.description || "",
      price: product.price,
      category: product.category,
      stock: product.stock,
      image: product.image || "",
    });
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this product?")) return;
    try {
      await api.delete(`/products/${id}`);
      load();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not delete product"));
    }
  };

  return (
    <>
      <Alert onClose={() => setError("")}>{error}</Alert>

      <form className="form-grid" onSubmit={handleSubmit}>
        <h2 className="full">{editingId ? "Edit product" : "Add a product"}</h2>
        <Field label="Name" name="name" value={form.name} onChange={handleChange} required />
        <Field
          label="Category"
          as="select"
          name="category"
          value={form.category}
          onChange={handleChange}
          hint={categories.length === 0 ? "Add one in the Categories tab first" : undefined}
          required
        >
          <option value="" disabled>Choose one</option>
          {categoryNames.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </Field>
        <Field
          label="Price (GH₵)"
          name="price"
          type="number"
          step="0.01"
          min="0.01"
          value={form.price}
          onChange={handleChange}
          required
        />
        <Field label="In stock" name="stock" type="number" min="0" value={form.stock} onChange={handleChange} />
        <Field
          className="full"
          label="Description"
          name="description"
          value={form.description}
          onChange={handleChange}
        />
        <Field
          className="full"
          label="Photo"
          type="file"
          accept="image/*"
          onChange={handleImageUpload}
          disabled={uploading}
          hint={uploading ? "Uploading..." : "Up to 5 MB"}
        />
        {form.image && <img src={form.image} alt="Chosen product" style={{ height: 96 }} />}
        <div className="full row" style={{ justifyContent: "flex-start" }}>
          <button type="submit" className="btn" disabled={uploading}>
            {editingId ? "Save changes" : "Add product"}
          </button>
          {editingId && (
            <button type="button" className="btn plain" onClick={resetForm}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <Spinner />
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Category</th>
                <th className="num">Price</th>
                <th className="num">In stock</th>
                <th><span className="visually-hidden">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p._id}>
                  <td>{p.name}</td>
                  <td>{p.category}</td>
                  <td className="num">{formatMoney(p.price)}</td>
                  <td className="num">{p.stock === 0 ? "Sold out" : p.stock}</td>
                  <td className="num">
                    <button className="link-btn" onClick={() => handleEdit(p)}>Edit</button>
                    <button className="link-btn danger" onClick={() => handleDelete(p._id)}>Delete</button>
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

export default ProductsManager;
