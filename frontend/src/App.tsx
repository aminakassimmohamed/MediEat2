import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import MenuPage from "./pages/MenuPage";
import CartPage from "./pages/CartPage";
import SlotsPage from "./pages/SlotsPage";
import PaymentPage from "./pages/PaymentPage";
import OrdersPage from "./pages/OrdersPage";
import StaffOrdersPage from "./pages/StaffOrdersPage";
import StockPage from "./pages/StockPage";
import StatsPage from "./pages/StatsPage";
import AdminPage from "./pages/AdminPage";

export default function App() {
  const C = ["CUSTOMER"] as const;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/menu" element={<MenuPage />} />
        <Route path="/cart" element={<ProtectedRoute roles={[...C]}><CartPage /></ProtectedRoute>} />
        <Route path="/slots" element={<ProtectedRoute roles={[...C]}><SlotsPage /></ProtectedRoute>} />
        <Route path="/payment" element={<ProtectedRoute roles={[...C]}><PaymentPage /></ProtectedRoute>} />
        <Route path="/orders" element={<ProtectedRoute roles={[...C]}><OrdersPage /></ProtectedRoute>} />
        <Route path="/staff/orders" element={<ProtectedRoute roles={["CAFETERIA_STAFF"]}><StaffOrdersPage /></ProtectedRoute>} />
        <Route path="/staff/stock" element={<ProtectedRoute roles={["CAFETERIA_STAFF", "ADMINISTRATOR"]}><StockPage /></ProtectedRoute>} />
        <Route path="/manager/statistics" element={<ProtectedRoute roles={["MANAGER"]}><StatsPage /></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute roles={["ADMINISTRATOR"]}><AdminPage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/menu" replace />} />
      </Route>
    </Routes>
  );
}
