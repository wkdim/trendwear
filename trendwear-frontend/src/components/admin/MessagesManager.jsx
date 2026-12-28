import { useCallback, useEffect, useState } from "react";
import api, { apiErrorMessage } from "../../api/axios";
import Alert from "../Alert";
import Spinner from "../Spinner";

function MessagesManager() {
  const [messages, setMessages] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api
      .get("/messages")
      .then(({ data }) => setMessages(data))
      .catch((err) => {
        setMessages([]);
        setError(apiErrorMessage(err));
      });
  }, []);

  useEffect(load, [load]);

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this message?")) return;
    try {
      await api.delete(`/messages/${id}`);
      load();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not delete the message"));
    }
  };

  if (!messages) return <Spinner />;

  return (
    <>
      <Alert onClose={() => setError("")}>{error}</Alert>
      {messages.length === 0 && <p>No messages yet. They come from the Contact page.</p>}
      {messages.map((m) => (
        <article className="order" key={m._id}>
          <header>
            <p>
              <strong>{m.name}</strong> <a href={`mailto:${m.email}`}>{m.email}</a>
            </p>
            <span className="muted">
              {new Date(m.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
            </span>
          </header>
          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{m.message}</p>
          <button className="link-btn danger" onClick={() => handleDelete(m._id)}>
            Delete
          </button>
        </article>
      ))}
    </>
  );
}

export default MessagesManager;
