import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase, money } from "../lib/supabase";
import { useCart } from "../context/CartContext";

export default function CartPage() {
  const cart = useCart();
  const nav = useNavigate();
  const [stock, setStock] = useState<Record<number, number>>({});
  const [msg, setMsg] = useState("");
  useEffect(() => { supabase.from("menu_today").select("id, remaining_qty").then(({ data }) => setStock(Object.fromEntries((data ?? []).map((m: any) => [m.id, m.remaining_qty])))); }, []);

  if (cart.items.length === 0) return <div className="card text-center"><p className="mb-3">Your cart is empty</p><button className="btn-red" onClick={() => nav("/menu")}>Browse the menu</button></div>;
  const problem = cart.items.some(i => (stock[i.meal_id] ?? 0) < i.quantity);   // REQ-10
  return (
    <div>
      <h1 className="mb-3 text-2xl font-bold">Your cart</h1>
      <div className="space-y-3">
        {cart.items.map(i => (
          <div key={i.id} className="card flex items-center justify-between gap-2">
            <div><p className="font-semibold">{i.meals.name}</p><p className="text-sm text-stone-600">{money(i.meals.price)} each · {money(i.meals.price * i.quantity)}</p></div>
            <div className="flex items-center gap-2">
              <button className="btn-light w-11" onClick={async () => setMsg((await cart.setQty(i, i.quantity - 1, stock[i.meal_id] ?? 0)) ?? "")}>−</button>
              <span className="w-6 text-center font-semibold">{i.quantity}</span>
              <button className="btn-light w-11" onClick={async () => setMsg((await cart.setQty(i, i.quantity + 1, stock[i.meal_id] ?? 0)) ?? "")}>+</button>
              <button className="btn-light" onClick={() => cart.remove(i.id)} aria-label="Remove">🗑️</button>
            </div>
          </div>
        ))}
      </div>
      {msg && <p className="mt-2 text-sm text-red-600">{msg}</p>}
      {problem && <p className="mt-2 text-sm text-red-600">Some meals are no longer available in this quantity. Please update your cart.</p>}
      <div className="mt-4 rounded-xl border border-stone-200 bg-white p-3">
        <p className="text-sm font-semibold">Payment methods</p>
        <div className="mt-2 flex flex-wrap gap-2 text-sm"><span className="rounded-lg bg-stone-100 px-3 py-2">💳 Virtual card</span><span className="rounded-lg bg-stone-100 px-3 py-2">👛 Wallet</span></div>
        <p className="mt-2 text-xs text-stone-600">Select your payment method after choosing a pickup time. Both methods are simulated; no real money is charged.</p>
      </div>
      <div className="mt-4 flex items-center justify-between"><p className="text-xl font-bold">Total: {money(cart.total)}</p><button className="btn-red" disabled={problem} onClick={() => nav("/slots")}>Checkout</button></div>
    </div>
  );
}
