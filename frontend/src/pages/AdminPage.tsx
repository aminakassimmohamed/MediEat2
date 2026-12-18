import { useEffect, useState, FormEvent } from "react";
import { supabase, Role, money } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { Link } from "react-router-dom";
import { today } from "../lib/pickup";

const ROLES: Role[] = ["CUSTOMER", "CAFETERIA_STAFF", "MANAGER", "ADMINISTRATOR"];

export default function AdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<"users" | "meals" | "slots">("users");
  const [users, setUsers] = useState<any[]>([]);
  const [meals, setMeals] = useState<any[]>([]);
  const [slots, setSlots] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const blankMeal = { name: "", category: "MAIN", price: "", calories: "", allergens: "", max_daily_qty: "50" };
  const [meal, setMeal] = useState(blankMeal);
  const [mealEdit, setMealEdit] = useState<number | null>(null);
  const [slotEdit, setSlotEdit] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [slot, setSlot] = useState({ start_time: "14:00", duration_min: "15", max_orders: "20" });

  const load = async () => {
    setUsers((await supabase.from("profiles").select("*").order("created_at")).data ?? []);
    setMeals((await supabase.from("meals").select("*").order("category").order("name")).data ?? []);
    setSlots((await supabase.from("time_slots").select("*").order("date", { ascending: false }).order("start_time")).data ?? []);
  };
  useEffect(() => { load(); }, []);
  const done = (error: any, ok: string) => { setMsg(error ? error.message : ok); load(); };

  async function updateUser(id: string, patch: any) { done((await supabase.from("profiles").update(patch).eq("id", id)).error, "User updated ✔"); }   // trigger refuses the last Administrator
  async function addMeal(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const price = Number(meal.price), cal = Number(meal.calories), qty = Number(meal.max_daily_qty);
    if (!meal.name.trim() || !Number.isFinite(price) || price <= 0 || !Number.isInteger(cal) || cal < 0 || meal.calories === "" || !Number.isInteger(qty) || qty < 0 || meal.max_daily_qty === "") return setMsg("Enter a name, positive price, whole-number calories and nonnegative daily quantity.");
    const row = { name: meal.name.trim(), category: meal.category, price, calories: cal, allergens: meal.allergens.split(",").map(a => a.trim()).filter(Boolean), max_daily_qty: qty };
    setBusy(true);
    try {
      const { error } = await (mealEdit !== null ? supabase.from("meals").update(row).eq("id", mealEdit) : supabase.from("meals").insert({ food_point_id: 1, ...row }));
      if (!error) { setMeal(blankMeal); setMealEdit(null); }
      done(error, "Menu saved. Daily quantity applies to new stock entries. Adjust today’s stock on Stock.");
    } finally { setBusy(false); }
  }
  async function addSlot(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const duration = Number(slot.duration_min), capacity = Number(slot.max_orders);
    if (!slot.start_time || !Number.isInteger(duration) || duration <= 0 || !Number.isInteger(capacity) || capacity <= 0) return setMsg("Enter a valid start time, duration and capacity.");
    const row = { start_time: slot.start_time, duration_min: duration, max_orders: capacity };
    setBusy(true);
    try {
      // Only untouched slots may be changed; the SQL constraint also protects reserved capacity.
      const response = slotEdit !== null
        ? await supabase.from("time_slots").update(row).eq("id", slotEdit).eq("reserved_count", 0).select("id")
        : await supabase.from("time_slots").insert({ date: today(), ...row }).select("id");
      if (response.error || !response.data?.length) { setMsg(response.error?.message ?? "Slot now has reservations; it cannot be changed."); load(); return; }
      setSlotEdit(null); done(null, "Time slot saved ✔");
    } finally { setBusy(false); }
  }
  async function removeSlot(s: any) {
    if (s.reserved_count || !window.confirm("Remove this unused time slot?")) return;
    const { data, error } = await supabase.from("time_slots").delete().eq("id", s.id).eq("reserved_count", 0).select("id");
    done(error ?? (!data?.length ? { message: "Slot could not be removed." } : null), "Slot removed ✔");
  }

  return (
    <div>
      <div className="line"><h1>Administration</h1><Link className="btn-red" to="/staff/stock">Manage today’s stock</Link></div>
      <div className="mb-3 flex gap-2">{(["users", "meals", "slots"] as const).map(t => <button key={t} onClick={() => { setTab(t); setMsg(""); }} className={`btn ${tab === t ? "bg-brand text-white" : "border bg-white"}`}>{t === "users" ? "Users" : t === "meals" ? "Menu" : "Time slots"}</button>)}</div>
      {msg && <p className="mb-3 rounded bg-white p-2 text-sm font-semibold">{msg}</p>}

      {tab === "users" && <div className="space-y-2">
        <p className="text-sm text-stone-600">New accounts sign up as Customers; promote them here (role) or deactivate them.</p>
        {users.map(u => (
          <div key={u.id} className="card flex flex-wrap items-center justify-between gap-2">
            <div><p className="font-semibold">{u.name} {u.id === user?.id && "(you)"}</p><p className="text-sm text-stone-600">{u.email}</p></div>
            <div className="flex items-center gap-2">
              <select className="input mt-0 w-auto" disabled={u.id === user?.id} value={u.role} onChange={e => updateUser(u.id, { role: e.target.value })}>{ROLES.map(r => <option key={r}>{r}</option>)}</select>
              <button disabled={u.id === user?.id} className={`btn ${u.is_active ? "border bg-white" : "bg-green-700 text-white"}`} onClick={() => updateUser(u.id, { is_active: !u.is_active })}>{u.is_active ? "Deactivate" : "Activate"}</button>
            </div>
          </div>))}
      </div>}

      {tab === "meals" && <div className="space-y-4">
        <form onSubmit={addMeal} className="card grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">Name<input className="input" value={meal.name} onChange={e => setMeal({ ...meal, name: e.target.value })} /></label>
          <label className="text-sm font-medium">Category<select className="input" value={meal.category} onChange={e => setMeal({ ...meal, category: e.target.value })}><option value="SOUP">Soup</option><option value="MAIN">Main dish</option><option value="DRINK">Drink</option><option value="DESSERT">Dessert</option></select></label>
          <label className="text-sm font-medium">Price (₺)<input className="input" inputMode="decimal" value={meal.price} onChange={e => setMeal({ ...meal, price: e.target.value })} /></label>
          <label className="text-sm font-medium">Calories<input className="input" inputMode="numeric" value={meal.calories} onChange={e => setMeal({ ...meal, calories: e.target.value })} /></label>
          <label className="text-sm font-medium">Allergens (comma separated)<input className="input" value={meal.allergens} onChange={e => setMeal({ ...meal, allergens: e.target.value })} /></label>
          <label className="text-sm font-medium">Daily quantity<input className="input" inputMode="numeric" value={meal.max_daily_qty} onChange={e => setMeal({ ...meal, max_daily_qty: e.target.value })} /></label>
          <button disabled={busy} className="btn-red sm:col-span-2">{mealEdit !== null ? "Save meal" : "Add meal"}</button>
          {mealEdit !== null && <button type="button" className="btn-light sm:col-span-2" onClick={() => { setMealEdit(null); setMeal(blankMeal); }}>Cancel edit</button>}
        </form>
        {meals.map(m => (
          <div key={m.id} className="card line"><div><p className="font-semibold">{m.name}</p><p className="text-sm text-stone-600">{m.category} · {money(m.price)} · {m.calories} kcal</p></div>
            <button className="btn-light" onClick={() => { setMealEdit(m.id); setMeal({ name: m.name, category: m.category, price: String(m.price), calories: String(m.calories), allergens: (m.allergens ?? []).join(", "), max_daily_qty: String(m.max_daily_qty) }); window.scrollTo(0, 0); }}>Edit meal</button>
            <button className="btn-light" onClick={async () => done((await supabase.from("meals").update({ is_active: !m.is_active }).eq("id", m.id)).error, "Menu updated ✔")}>{m.is_active ? "Hide from menu" : "Show on menu"}</button></div>))}
      </div>}

      {tab === "slots" && <div className="space-y-4">
        <form onSubmit={addSlot} className="card flex flex-wrap items-end gap-3">
          <label className="text-sm font-medium">Start time<input type="time" className="input" value={slot.start_time} onChange={e => setSlot({ ...slot, start_time: e.target.value })} /></label>
          <label className="text-sm font-medium">Length (min)<input className="input" inputMode="numeric" value={slot.duration_min} onChange={e => setSlot({ ...slot, duration_min: e.target.value })} /></label>
          <label className="text-sm font-medium">Max orders<input className="input" inputMode="numeric" value={slot.max_orders} onChange={e => setSlot({ ...slot, max_orders: e.target.value })} /></label>
          <button disabled={busy} className="btn-red">{slotEdit !== null ? "Save slot" : "Add slot for today"}</button>
          {slotEdit !== null && <button type="button" className="btn-light" onClick={() => setSlotEdit(null)}>Cancel edit</button>}
        </form>
        {slots.filter(s => s.date >= today()).map(s => <div key={s.id} className="card line text-sm"><span>{s.date} · {String(s.start_time).slice(0, 5)} · {s.duration_min} min</span><span>{s.reserved_count}/{s.max_orders} reserved</span><button className="btn-light" disabled={s.reserved_count > 0} onClick={() => { setSlotEdit(s.id); setSlot({ start_time: String(s.start_time).slice(0, 5), duration_min: String(s.duration_min), max_orders: String(s.max_orders) }); window.scrollTo(0, 0); }}>Edit</button><button className="btn-light" disabled={s.reserved_count > 0} onClick={() => removeSlot(s)}>Remove</button></div>)}
      </div>}
    </div>
  );
}
