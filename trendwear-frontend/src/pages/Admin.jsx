import { useEffect, useState } from "react";
import api from "../api/axios";
import ProductsManager from "../components/admin/ProductsManager";
import CategoriesManager from "../components/admin/CategoriesManager";
import OrdersManager from "../components/admin/OrdersManager";
import MessagesManager from "../components/admin/MessagesManager";
import UsersManager from "../components/admin/UsersManager";

const TABS = [
  { key: "products", label: "Products", Component: ProductsManager },
  { key: "categories", label: "Categories", Component: CategoriesManager },
  { key: "orders", label: "Orders", Component: OrdersManager },
  { key: "messages", label: "Messages", Component: MessagesManager },
  { key: "users", label: "Users", Component: UsersManager },
];

function Admin() {
  const [stats, setStats] = useState(null);
  const [tab, setTab] = useState("products");

  useEffect(() => {
    api.get("/admin/dashboard").then(({ data }) => setStats(data)).catch(() => {});
  }, [tab]);

  const ActiveComponent = TABS.find((t) => t.key === tab).Component;

  return (
    <div className="wrap page">
      <h1>Admin</h1>

      {stats && (
        <dl className="stats">
          {["orders", "products", "categories", "users"].map((key) => (
            <div key={key}>
              <dd>{stats[key]}</dd>
              <dt className="muted">{key}</dt>
            </div>
          ))}
        </dl>
      )}

      <div className="tabs" role="tablist" aria-label="Admin sections">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      <ActiveComponent />
    </div>
  );
}

export default Admin;
