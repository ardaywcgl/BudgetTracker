import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import useAuth from "../hooks/useAuth";
import { Wordmark } from "../components/AppShell";
import { Button, Field, Input } from "../components/ui";
import { errorMessage } from "../utils/format";

// Demo hesabı budget-api/prisma/seed.js ile oluşturulur. VITE_DEMO_LOGIN=false ile gizlenebilir.
const DEMO = {
  enabled: import.meta.env.VITE_DEMO_LOGIN !== "false",
  email: "demo@budgettracker.app",
  password: "demo12345",
};

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate(location.state?.from?.pathname || "/", { replace: true });
    } catch (err) {
      setError(errorMessage(err, "Giriş yapılamadı."));
      setLoading(false);
    }
  };

  const demoLogin = async () => {
    setError("");
    setDemoLoading(true);
    try {
      await login(DEMO.email, DEMO.password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(
        err?.response?.status === 401
          ? "Demo hesabı bulunamadı. Sunucuda budget-api klasöründe npm run seed komutunu çalıştırın."
          : errorMessage(err, "Demo hesabına giriş yapılamadı.")
      );
      setDemoLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-panel">
        <Wordmark />
        <h1>Hesabınıza giriş yapın</h1>
        <p className="auth-lead">Gelir, gider ve borçlarınızı tek yerden takip edin.</p>

        <form className="form" onSubmit={submit}>
          {location.state?.registered && (
            <div className="alert alert-ok" role="status">Hesabınız oluşturuldu. Şimdi giriş yapabilirsiniz.</div>
          )}
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          <Field label="E-posta">
            {(a) => (
              <Input {...a} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus autoComplete="email" placeholder="ornek@eposta.com" />
            )}
          </Field>
          <Field label="Şifre">
            {(a) => (
              <Input {...a} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
            )}
          </Field>
          <Button type="submit" variant="primary" block loading={loading} disabled={demoLoading}>
            {loading ? "Giriş yapılıyor…" : "Giriş yap"}
          </Button>
        </form>

        {DEMO.enabled && (
          <div className="demo-login">
            <div className="divider">veya</div>
            <Button block onClick={demoLogin} loading={demoLoading} disabled={loading}>
              Demo hesabıyla giriş yap
            </Button>
            <p className="xsmall subtle">Kayıt olmadan, 6 aylık örnek veriyle ürünü inceleyin.</p>
          </div>
        )}

        <p className="auth-foot">
          Hesabınız yok mu? <Link to="/register">Kayıt olun</Link>
        </p>
      </div>
    </div>
  );
}
