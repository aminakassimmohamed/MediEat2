import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase, money } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

const TABS = [["ALL", "All"], ["SOUP", "🍲 Soups"], ["MAIN", "🍖 Main dishes"], ["DRINK", "🥤 Drinks"], ["DESSERT", "🍰 Desserts"]];

export default function MenuPage() {
  const { user } = useAuth();
  const cart = useCart();
  const nav = useNavigate();
  const [meals, setMeals] = useState<any[]>([]);
  const [tab, setTab] = useState("ALL");
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => { supabase.from("menu_today").select("*").order("name").then(({ data }) => { setMeals(data ?? []); setLoading(false); }); }, []);

  async function add(m: any) {
    if (!user) return nav("/login", { state: { from: "/menu" } });          // UC-04 flow 1a
    const err = await cart.add(m.id, m.remaining_qty);
    setMsg(err ?? `${m.name} added to the cart`); setTimeout(() => setMsg(""), 2500);
  }
  const shown = meals.filter(m => (tab === "ALL" || m.category === tab) && m.name.toLowerCase().includes(q.toLowerCase()));
  const canOrder = !user || user.role === "CUSTOMER";

  return (
    <div>
      <section className="mb-6 rounded-2xl bg-[#4A1530] p-6 text-white sm:p-10">
        <p className="text-xs font-semibold tracking-widest text-amber-200">ISTANBUL MEDIPOL UNIVERSITY</p>
        <h1 className="my-3 text-4xl leading-tight sm:text-5xl">Good food.<br />Less waiting.</h1>
        <p className="max-w-md text-sm text-pink-100">Order from today’s campus menu, choose a pickup time, and show your QR code at the counter.</p>
        <p className="mt-4 text-sm font-semibold text-amber-200">01 Menu → 02 Pick a time → 03 Scan QR</p>
      </section>
      <h2 className="mb-2 text-3xl">Today’s menu</h2>
      <input className="input" placeholder="Search a meal…" value={q} onChange={e => setQ(e.target.value)} />
      <div className="my-3 flex gap-2 overflow-x-auto">
        {TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`btn whitespace-nowrap ${tab === k ? "bg-brand text-white" : "border bg-white"}`}>{l}</button>)}
      </div>
      {tab === "DESSERT" && <p className="mb-3 rounded-lg bg-amber-100 p-3 font-semibold text-amber-900">🍰 Sweet corner – finish your meal with a Turkish dessert</p>}
      {msg && <p className="fixed bottom-20 left-1/2 z-20 -translate-x-1/2 rounded-lg bg-stone-900 px-4 py-2 text-sm text-white">{msg}</p>}
      {loading ? <p>Loading…</p> : meals.length === 0 ? <p>No menu available today. (Staff: run <code>select public.open_day();</code>)</p> : (
        <div className="grid gap-3 sm:grid-cols-2">
          {shown.map(m => (
            <div key={m.id} className={`card flex flex-col justify-between ${m.available ? "" : "opacity-60"}`}>
              <div>
                <div className="flex items-start justify-between gap-2"><h3 className="font-semibold">{m.name}</h3><span className="font-bold text-brand">{money(m.price)}</span></div>
                <p className="text-sm text-stone-600">{m.calories} kcal</p>
                <div className="my-2 flex flex-wrap gap-1">{m.allergens.map((a: string) => <span key={a} className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{a}</span>)}</div>
              </div>
              <div className="flex items-center justify-between">
                <span className={`rounded-full px-2 py-1 text-xs font-semibold ${m.available ? "bg-green-100 text-green-800" : "bg-stone-200 text-stone-600"}`}>{m.available ? "Available" : "Sold out"}</span>
                {canOrder && <button className="btn-red" disabled={!m.available} onClick={() => add(m)}>+ Add</button>}
              </div>
            </div>
          ))}
        </div>
      )}
      {user?.role === "CUSTOMER" && cart.count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-10 flex items-center justify-between bg-white p-3 shadow-[0_-2px_8px_rgba(0,0,0,.15)]">
          <span className="font-semibold">{cart.count} item(s) · {money(cart.total)}</span><button className="btn-red" onClick={() => nav("/cart")}>View cart</button>
        </div>
      )}
    </div>
  );
}
