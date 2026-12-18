import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function StockPage() {
  const [meals, setMeals] = useState<any[]>([]);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [opening, setOpening] = useState(false);
  const load = async () => {
    const { data, error } = await supabase.from("menu_today").select("id, name, category, remaining_qty").order("category").order("name");
    if (error) { setMsg(error.message); return; }
    setMeals(data ?? []);
  };
  useEffect(() => { load(); }, []);

  async function openDay() {
    if (opening || !window.confirm("Create missing stock entries and standard pickup slots for today using the configured meal quantities? Existing quantities and reservations will stay unchanged.")) return;
    setOpening(true);
    try {
      const { error } = await supabase.rpc("open_day");
      if (error) setMsg(error.message);
      else { setMsg("Today’s missing stock and slots have been created. Check quantities below; existing sold-out meals were not restocked."); await load(); }
    } finally { setOpening(false); }
  }

  async function save(id: number, fn: "set_stock" | "record_leftover", key: string) {
    const n = Number(vals[key]);
    if (vals[key] === undefined || vals[key] === "" || !Number.isInteger(n) || n < 0) return setMsg("Invalid quantity (a number that is not negative)");   // 5a
    const { data, error } = await supabase.rpc(fn, fn === "set_stock" ? { p_meal_id: id, p_qty: n } : { p_meal_id: id, p_leftover: n });
    setMsg(error || !data?.ok ? (data?.error ?? error?.message ?? "Unable to save") : "Saved ✔"); await load();
  }
  return (
    <div>
      <div className="line"><h1>Stock of the day</h1><button className="btn-red" onClick={openDay} disabled={opening}>{opening ? "Opening…" : "Open today’s menu"}</button></div>
      <p className="mb-3 text-sm text-stone-600">Start each service day to create missing stock and standard pickup slots. Only use configured quantities when they match your actual stock.</p>
      <p className="mb-2 text-sm text-stone-600">Enter the remaining quantity (0 = Sold out). At closing time enter the leftover quantity.</p>
      {msg && <p className="mb-2 rounded bg-white p-2 text-sm font-semibold" role="status">{msg}</p>}
      <div className="space-y-2">
        {meals.map(m => (
          <div key={m.id} className="card flex flex-wrap items-center justify-between gap-2">
            <div><p className="font-semibold">{m.name}</p><p className={`text-sm ${m.remaining_qty > 0 ? "text-green-700" : "text-red-600"}`}>{m.remaining_qty > 0 ? `${m.remaining_qty} left` : "Sold out"}</p></div>
            <div className="flex flex-wrap items-center gap-2">
              <input className="input mt-0 w-20" inputMode="numeric" placeholder="qty" aria-label={m.name + " remaining quantity"} value={vals[`s${m.id}`] ?? ""} onChange={e => setVals({ ...vals, [`s${m.id}`]: e.target.value })} />
              <button className="btn-red" onClick={() => save(m.id, "set_stock", `s${m.id}`)}>Set</button>
              <button className="btn-light text-xs" onClick={() => { setVals({ ...vals, [`s${m.id}`]: "0" }); supabase.rpc("set_stock", { p_meal_id: m.id, p_qty: 0 }).then(({data,error}) => { setMsg(error || !data?.ok ? (error?.message ?? data?.error ?? "Unable to save") : "Marked sold out"); load(); }); }}>Sold out</button>
              <input className="input mt-0 w-20" inputMode="numeric" placeholder="leftover" aria-label={m.name + " leftover quantity"} value={vals[`l${m.id}`] ?? ""} onChange={e => setVals({ ...vals, [`l${m.id}`]: e.target.value })} />
              <button className="btn-light" onClick={() => save(m.id, "record_leftover", `l${m.id}`)}>Save</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
