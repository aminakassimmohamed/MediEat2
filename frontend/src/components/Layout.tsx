import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function Layout() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const nav = useNavigate();
  const links: [string, string][] = !user ? [["/menu", "Menu"]]
    : user.role === "CUSTOMER" ? [["/menu", "Menu"], ["/cart", `Cart (${count})`], ["/orders", "My orders"]]
    : user.role === "CAFETERIA_STAFF" ? [["/staff/orders", "Orders"], ["/staff/stock", "Stock"], ["/menu", "Menu"]]
    : user.role === "MANAGER" ? [["/manager/statistics", "Statistics"], ["/menu", "Menu"]]
    : [["/admin", "Administration"], ["/staff/stock", "Stock"], ["/menu", "Menu"]];
  const ops = user && user.role !== "CUSTOMER";
  const roleLabel = { CUSTOMER: "Customer", CAFETERIA_STAFF: "Cafeteria staff", MANAGER: "Manager", ADMINISTRATOR: "Administrator" };
  return (
    <div className={`shell ${ops ? "ops" : ""}`}>
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white px-4 py-3 text-stone-700">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to="/menu" className="text-xl font-bold text-stone-900"><span className="logo">🍽️</span> MediEat</Link>
          {user && <span className="role">{roleLabel[user.role]}</span>}
          <nav className="flex flex-wrap items-center gap-1 text-sm">
            {links.map(([to, label]) => (
              <NavLink key={to} to={to} className={({ isActive }) => `rounded-lg px-3 py-2 ${isActive ? (ops ? "active font-semibold" : "bg-brand/10 font-semibold text-brand") : "hover:bg-stone-100"}`}>{label}</NavLink>
            ))}
            {user ? <button className="rounded-lg px-3 py-2 hover:bg-stone-100" onClick={async () => { await logout(); nav("/menu"); }}>Log out ({user.name})</button>
                  : <><NavLink to="/login" className="rounded-lg px-3 py-2 hover:bg-stone-100">Log in</NavLink><NavLink to="/register" className="rounded-lg bg-brand px-3 py-2 font-semibold text-white">Sign up</NavLink></>}
          </nav>
        </div>
      </header>
      <main><Outlet /></main>
      <footer>MediEat · Campus cafeteria ordering</footer>
    </div>
  );
}
