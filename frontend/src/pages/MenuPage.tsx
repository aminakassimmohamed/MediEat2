import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase, money } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { mealImage, normalizeMealName } from "../lib/mealImages";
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
  const [error, setError] = useState("");
  const [points, setPoints] = useState<{id:number; name:string; location:string}[]>([]);
  const [point, setPoint] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    Promise.all([supabase.from("menu_today").select("*").order("name"), supabase.from("food_points").select("id,name,location").order("name")]).then(([menu, locations]) => {
      if (!active) return;
      if (menu.error) setError("We couldn't load today's menu. Please try again.");
      else { setMeals(menu.data ?? []); setPoints(locations.data ?? []); setPoint(old => !old || locations.data?.some(p => String(p.id) === old) ? old : ""); }
      setLoading(false);
    }).catch(() => { if (active) { setError("Connection unavailable. Please try again."); setLoading(false); } });
    return () => { active = false; };
  }, [attempt]);

  async function add(m: any) {
    if (!user) return nav("/login", { state: { from: "/menu" } });          // UC-04 flow 1a
    const err = await cart.add(m.id, m.remaining_qty);
    setMsg(err ?? `${m.name} added to the cart`); setTimeout(() => setMsg(""), 2500);
  }
  const shown = meals.filter(m => (!point || String(m.food_point_id) === point) && (tab === "ALL" || m.category === tab) && normalizeMealName(m.name).includes(normalizeMealName(q.trim())));
  const canOrder = !user || user.role === "CUSTOMER";

  return (
    <div className="pb-20">
      <section className="mb-6 rounded-2xl bg-[#4A1530] p-6 text-white sm:p-10">
        <p className="text-xs font-semibold tracking-widest text-amber-200">ISTANBUL MEDIPOL UNIVERSITY</p>
        <h1 className="my-3 text-4xl leading-tight sm:text-5xl">Good food.<br />Less waiting.</h1>
        <p className="max-w-md text-sm text-pink-100">Order from today’s campus menu, choose a pickup time, and show your QR code at the counter.</p>
        <p className="mt-4 text-sm font-semibold text-amber-200">01 Menu → 02 Pick a time → 03 Scan QR</p>
      </section>
      <h2 className="mb-2 text-3xl">Today’s menu</h2>
      <p className="mb-3 text-sm text-stone-500">Food images are illustrative.</p>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 mb-4">
      <label className="text-sm font-semibold">Pickup location<select className="input" value={point} onChange={e => setPoint(e.target.value)}><option value="">All locations</option>{points.map(p => <option key={p.id} value={p.id}>{p.name} · {p.location}</option>)}</select></label>
      <label className="text-sm font-semibold">Find your meal<input className="input" placeholder="Search a meal…" value={q} onChange={e => setQ(e.target.value)} /></label></div>
      <div className="my-3 flex gap-2 overflow-x-auto">
        {TABS.map(([k, l]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)} className={`btn whitespace-nowrap ${tab === k ? "bg-brand text-white" : "border bg-white"}`}>{l}</button>)}
      </div>
      {tab === "DESSERT" && <p className="mb-3 rounded-lg bg-amber-100 p-3 font-semibold text-amber-900">🍰 Sweet corner – finish your meal with a Turkish dessert</p>}
      {msg && <p role="status" className="fixed bottom-20 left-1/2 z-20 -translate-x-1/2 rounded-lg bg-stone-900 px-4 py-2 text-sm text-white">{msg}</p>}
      {loading ? <div role="status" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({length:6}, (_,i) => <div key={i} className="h-64 animate-pulse rounded-2xl bg-stone-200" />)}<span className="sr-only">Loading menu</span></div> : error ? <div role="alert" className="card">{error}<button className="btn-red ml-3" onClick={() => setAttempt(n => n+1)}>Retry</button></div> : shown.length === 0 ? <div className="card text-center py-10"><h3 className="font-semibold">{meals.length ? "No matching meals" : "No menu available today"}</h3><p className="text-sm text-stone-600">{meals.length ? "Try another category or search." : "Please check back later."}</p><button className="btn-light mt-3" onClick={() => {setQ("");setTab("ALL");setPoint("");setAttempt(n => n+1);}}>Refresh menu</button></div> : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(m => (
            <div key={m.id} className={`flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200 ${m.available ? "" : "opacity-60"}`}>
              <div className="relative aspect-[16/10] overflow-hidden bg-stone-100">
                <img className="h-full w-full object-cover" src={mealImage(m.name, m.category)} alt={m.name} loading="lazy" decoding="async" onError={e => { const fallback = `${import.meta.env.BASE_URL}images/${m.category.toLowerCase()}.svg`; if (!e.currentTarget.src.endsWith(fallback)) e.currentTarget.src = fallback; }} />
              </div>
              <div className="p-4 flex-1">
                <div className="flex items-start justify-between gap-2"><h3 className="font-semibold">{m.name}</h3><span className="font-bold text-brand">{money(m.price)}</span></div>
                <p className="text-sm text-stone-600">{m.calories} kcal</p>
                <div className="my-2 flex flex-wrap gap-1">{(m.allergens ?? []).map((a: string) => <span key={a} className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{a}</span>)}</div>
              </div>
              <div className="flex items-center justify-between border-t border-stone-100 p-4">
                <span className={`rounded-full px-2 py-1 text-xs font-semibold ${m.available ? "bg-green-100 text-green-800" : "bg-stone-200 text-stone-600"}`}>{m.available ? "Available" : "Sold out"}</span>
                {canOrder && <button className="btn-red" disabled={!m.available} onClick={() => add(m)}>+ Add to cart</button>}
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
