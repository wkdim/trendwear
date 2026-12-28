import { useEffect, useState } from "react";
import api, { apiErrorMessage } from "../../api/axios";
import Alert from "../Alert";
import Field from "../Field";
import Spinner from "../Spinner";

function CategoriesManager() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const load = () => {
    setLoading(true);
    api
      .get("/categories")
      .then(({ data }) => setCategories(data))
      .catch((err) => setError(apiErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/categories", { name, description });
      setName("");
      setDescription("");
      load();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not create category"));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this category?")) return;
    try {
      await api.delete(`/categories/${id}`);
      load();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not delete category"));
    }
  };

  return (
    <>
      <Alert onClose={() => setError("")}>{error}</Alert>

      <form className="form-grid" onSubmit={handleSubmit}>
        <h2 className="full">Add a category</h2>
        <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <Field label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
        <div className="full">
          <button type="submit" className="btn">Add category</button>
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
                <th>Description</th>
                <th><span className="visually-hidden">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c._id}>
                  <td>{c.name}</td>
                  <td>{c.description}</td>
                  <td className="num">
                    <button className="link-btn danger" onClick={() => handleDelete(c._id)}>Delete</button>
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

export default CategoriesManager;
