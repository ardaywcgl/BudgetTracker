import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import useAuth from "../hooks/useAuth";
import { Button, Icon } from "./ui";

const LINKS = [
  { to: "/", label: "Genel Bakış", icon: "overview", end: true },
  { to: "/records", label: "İşlemler", icon: "records" },
  { to: "/wallets", label: "Cüzdanlar", icon: "wallet" },
  { to: "/debts", label: "Borçlar", icon: "debt" },
];

export function Wordmark() {
  return (
    <Link to="/" className="wordmark" aria-label="Budget Tracker ana sayfa">
      <span className="wordmark-mark" aria-hidden="true">B</span>
      Budget Tracker
    </Link>
  );
}

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  // sayfa değişince mobil menüyü kapat
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="shell">
      <header className="topbar">
        <Wordmark />
        <Button
          variant="ghost"
          icon
          onClick={() => setOpen(true)}
          aria-label="Menüyü aç"
          aria-expanded={open}
          aria-controls="sidebar"
        >
          <Icon name="menu" size={18} />
        </Button>
      </header>

      {open && <div className="drawer-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />}

      <aside id="sidebar" className={`sidebar${open ? " open" : ""}`}>
        <div className="row between">
          <Wordmark />
          {open && (
            <Button variant="ghost" size="sm" icon onClick={() => setOpen(false)} aria-label="Menüyü kapat">
              <Icon name="close" />
            </Button>
          )}
        </div>

        <nav className="nav" aria-label="Ana menü">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? "active" : undefined)}>
              <Icon name={l.icon} />
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="user-chip" title={user?.email}>
            <span className="user-initial" aria-hidden="true">{user?.email?.[0] ?? "?"}</span>
            <span className="user-email">{user?.email}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout} style={{ justifyContent: "flex-start" }}>
            <Icon name="logout" size={14} />
            Çıkış yap
          </Button>
        </div>
      </aside>

      <main className="main">
        <div className="content">{children}</div>
      </main>
    </div>
  );
}
