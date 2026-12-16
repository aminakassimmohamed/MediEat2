import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const iso = (d: Date) => d.toISOString().slice(0, 10);
function Bars({ rows, label, value }: { rows: any[]; label: string; value: string }) {
  const max = Math.max(1, ...rows.map(r => Number(r[value])));
  return <div className="space-y-1">{rows.map(r => (
    <div key={r[label]} className="flex items-center gap-2 text-sm"><span className="w-32 shrink-0 truncate">{String(r[label]).slice(0, 5 + (label === "name" ? 30 : 0))}</span>
      <div className="h-5 rounded bg-brand" style={{ width: `${(Number(r[value]) / max) * 100}%`, minWidth: 4 }} /><span className="font-semibold">{r[value]}</span></div>))}</div>;
}
export default function StatsPage() {
  const [from, setFrom] = useState(iso(new Date(Date.now() - 6 * 864e5)));       // default: last 7 days
  const [to, setTo] = useState(iso(new Date()));
  const [s, setS] = useState<any>(null);
  const [error, setError] = useState("");
  async function load() {
    setError("");
    if (to < from) return setError("Invalid period: the end date is before the start date");   // 3a
    const { data, error } = await supabase.rpc("get_statistics", { p_from: from, p_to: to });
    if (error || !data?.ok) return setError(data?.error ?? error?.message ?? "Error");
    setS(data);
  }
  useEffect(() => { load(); }, []);
  const empty = s && !s.orders_per_day.length && !s.popular_meals.length && !s.leftover.length;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Statistics</h1>
      <div className="card flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium">From<input type="date" className="input" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label className="text-sm font-medium">To<input type="date" className="input" value={to} onChange={e => setTo(e.target.value)} /></label>
        <button className="btn-red" onClick={load}>Show</button>
      </div>
      {error && <p className="rounded bg-red-100 p-2 text-sm text-red-700">{error}</p>}
      {empty && <p className="card">No data for this period</p>}
      {s && !empty && <div className="grid gap-4 md:grid-cols-2">
        <section className="card"><h2 className="mb-2 font-bold">Orders per day</h2><Bars rows={s.orders_per_day} label="day" value="orders" /></section>
        <section className="card"><h2 className="mb-2 font-bold">Orders per time slot</h2><Bars rows={s.orders_per_slot} label="slot" value="orders" /></section>
        <section className="card"><h2 className="mb-2 font-bold">Most ordered meals</h2><Bars rows={s.popular_meals} label="name" value="quantity" /></section>
        <section className="card"><h2 className="mb-2 font-bold">Leftover quantity per meal</h2><Bars rows={s.leftover} label="name" value="leftover" /></section>
        <section className="card md:col-span-2"><h2 className="mb-2 font-bold">Average rating per meal</h2>
          {s.average_rating.length === 0 ? <p className="text-sm">No ratings yet</p> : <table className="w-full text-sm"><thead><tr className="text-left"><th>Meal</th><th>Average</th><th>Ratings</th></tr></thead><tbody>
            {s.average_rating.map((r: any) => <tr key={r.name} className="border-t"><td>{r.name}</td><td>★ {r.average}</td><td>{r.ratings}</td></tr>)}</tbody></table>}</section>
      </div>}
    </div>
  );
}
