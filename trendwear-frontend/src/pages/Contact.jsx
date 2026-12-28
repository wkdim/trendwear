import { useEffect, useState } from "react";
import api, { apiErrorMessage } from "../api/axios";
import Alert from "../components/Alert";
import Field from "../components/Field";
import { useAuth } from "../context/AuthContext";

function Contact() {
  const { user } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // The signed-in user arrives a moment after the page opens.
  useEffect(() => {
    if (user) setForm((f) => ({ ...f, name: f.name || user.name, email: f.email || user.email }));
  }, [user]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSent(false);
    setSubmitting(true);
    try {
      await api.post("/messages", form);
      setSent(true);
      setForm({ ...form, message: "" });
    } catch (err) {
      setError(apiErrorMessage(err, "Could not send your message"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="wrap narrow page">
      <h1>Contact us</h1>
      <Alert variant="success">{sent && "Your message was sent. We will reply by email."}</Alert>
      <Alert onClose={() => setError("")}>{error}</Alert>
      <form className="stack" onSubmit={handleSubmit}>
        <Field label="Your name" name="name" autoComplete="name" value={form.name} onChange={handleChange} required />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={handleChange}
          required
        />
        <Field
          label="Message"
          name="message"
          as="textarea"
          rows="6"
          maxLength={5000}
          value={form.message}
          onChange={handleChange}
          required
        />
        <button type="submit" className="btn wide" disabled={submitting}>
          {submitting ? "Sending..." : "Send message"}
        </button>
      </form>
    </div>
  );
}

export default Contact;
