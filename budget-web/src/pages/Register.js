import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { register } from "../api/auth";
import { errorMessage } from "../utils/format";

export default function Register() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Şifre en az 8 karakter olmalı");
    setLoading(true);
    try {
      await register(email, password);
      navigate("/login", { state: { registered: true } });
    } catch (err) {
      setError(errorMessage(err, "Kayıt oluşturulamadı."));
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="card auth-card form" onSubmit={submit}>
        <h1>Kayıt ol</h1>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus autoComplete="email" />
        </label>
        <label>
          Şifre <span className="muted small">(en az 8 karakter)</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
        </label>
        <button className="btn btn-primary" disabled={loading}>{loading ? "Kaydediliyor…" : "Kayıt ol"}</button>
        <p className="muted small">
          Zaten hesabınız var mı? <Link to="/login">Giriş yapın</Link>
        </p>
      </form>
    </div>
  );
}
