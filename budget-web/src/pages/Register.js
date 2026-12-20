import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { register } from "../api/auth";
import { Wordmark } from "../components/AppShell";
import { Button, Field, Input } from "../components/ui";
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
    if (password.length < 8) return setError("Şifre en az 8 karakter olmalı.");
    setLoading(true);
    try {
      await register(email, password);
      navigate("/login", { state: { registered: true } });
    } catch (err) {
      setError(errorMessage(err, "Hesap oluşturulamadı."));
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-panel">
        <Wordmark />
        <h1>Hesap oluşturun</h1>
        <p className="auth-lead">E-posta ve şifre yeterli.</p>

        <form className="form" onSubmit={submit}>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          <Field label="E-posta">
            {(a) => (
              <Input {...a} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus autoComplete="email" placeholder="ornek@eposta.com" />
            )}
          </Field>
          <Field label="Şifre" hint="En az 8 karakter">
            {(a) => (
              <Input {...a} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
            )}
          </Field>
          <Button type="submit" variant="primary" block loading={loading}>
            {loading ? "Hesap oluşturuluyor…" : "Hesap oluştur"}
          </Button>
        </form>

        <p className="auth-foot">
          Zaten hesabınız var mı? <Link to="/login">Giriş yapın</Link>
        </p>
      </div>
    </div>
  );
}
