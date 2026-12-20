import { NavLink, useNavigate } from "react-router-dom";
import useAuth from "../hooks/useAuth";

const links = [
  { to: "/", label: "Genel Bakış", end: true },
  { to: "/records", label: "İşlemler" },
  { to: "/wallets", label: "Cüzdanlar" },
  { to: "/debts", label: "Borçlar" },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <span className="brand">Budget Tracker</span>
        <nav className="nav-links" aria-label="Ana menü">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? "active" : "")}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="nav-user">
          <span className="muted small">{user?.email}</span>
          <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
            Çıkış
          </button>
        </div>
      </div>
    </header>
  );
}
