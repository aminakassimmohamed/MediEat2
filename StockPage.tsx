import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function StockPage() {
  const [meals, setMeals] = useState<any[]>([]);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const load = () => supabase.from("menu_today").select("id, name, category, remaining_qty").order("category").order("name").then(({ data }) => setMeals(data ?? []));
  useEffect(() => { load(); }, []);

  async function save(id: number, fn: "set_stock" | "record_leftover", key: string) {
    const n = Number(vals[key]);
    if (vals[key] === undefined || vals[key] === "" || !Number.isInteger(n) || n < 0) return setMsg("Invalid quantity (a number that is not negative)");   // 5a
    const { data, error } = await supabase.rpc(fn, fn === "set_stock" ? { p_meal_id: id, p_qty: n } : { p_meal_id: id, p_leftover: n });
    setMsg(error || !data?.ok ? (data?.error ?? error?.message) : "Saved ✔"); load();
  }
  return (
    <div>
      <h1 className="text-2xl font-bold">Stock of the day</h1>
      <p className="mb-2 text-sm text-stone-600">Enter the remaining quantity (0 = Sold out). At closing time enter the leftover quantity.</p>
      {msg && <p className="mb-2 rounded bg-white p-2 text-sm font-semibold">{msg}</p>}
      <div className="space-y-2">
        {meals.map(m => (
          <div key={m.id} className="card flex flex-wrap items-center justify-between gap-2">
            <div><p className="font-semibold">{m.name}</p><p className={`text-sm ${m.remaining_qty > 0 ? "text-green-700" : "text-red-600"}`}>{m.remaining_qty > 0 ? `${m.remaining_qty} left` : "Sold out"}</p></div>
            <div className="flex items-center gap-2">
              <input className="input mt-0 w-20" inputMode="numeric" placeholder="qty" onChange={e => setVals({ ...vals, [`s${m.id}`]: e.target.value })} />
              <button className="btn-red" onClick={() => save(m.id, "set_stock", `s${m.id}`)}>Set</button>
              <button className="btn-light text-xs" onClick={() => { setVals({ ...vals, [`s${m.id}`]: "0" }); supabase.rpc("set_stock", { p_meal_id: m.id, p_qty: 0 }).then(() => { setMsg("Marked sold out"); load(); }); }}>Sold out</button>
              <input className="input mt-0 w-20" inputMode="numeric" placeholder="leftover" onChange={e => setVals({ ...vals, [`l${m.id}`]: e.target.value })} />
              <button className="btn-light" onClick={() => save(m.id, "record_leftover", `l${m.id}`)}>Save</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
