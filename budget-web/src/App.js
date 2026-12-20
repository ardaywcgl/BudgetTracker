import { Navigate, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Records from "./pages/Records";
import Wallets from "./pages/Wallets";
import Debts from "./pages/Debts";
import DebtDetails from "./pages/DebtDetails";

function Protected({ children }) {
  return (
    <ProtectedRoute>
      <Navbar />
      <main className="container">{children}</main>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/" element={<Protected><Dashboard /></Protected>} />
      <Route path="/records" element={<Protected><Records /></Protected>} />
      <Route path="/wallets" element={<Protected><Wallets /></Protected>} />
      <Route path="/debts" element={<Protected><Debts /></Protected>} />
      <Route path="/debts/:id" element={<Protected><DebtDetails /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
