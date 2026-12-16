import { useEffect, useState } from "react";
import { supabase, ERRORS } from "../lib/supabase";
import { StatusBadge, STATUS_COLOR } from "../components/Badges";
import QrScanner from "../components/QrScanner";

export default function StaffOrdersPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [result, setResult] = useState<any>(null);
  const [cam, setCam] = useState(false);

  const load = async () => {
    const since = new Date(); since.setHours(0, 0, 0, 0);
    const { data } = await supabase.from("orders").select("id, order_number, status, created_at, time_slots(start_time), order_items(quantity, meals(name))").gte("created_at", since.toISOString());
    setOrders((data ?? []).sort((a: any, b: any) => String(a.time_slots?.start_time).localeCompare(String(b.time_slots?.start_time))));
  };
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, []);   // automatic refresh

  async function advance(id: number, to: string) {
    setError("");
    const { data, error } = await supabase.rpc("advance_status", { p_order_id: id, p_to: to });
    if (error || !data?.ok) setError(ERRORS[data?.error] ?? data?.error ?? error?.message ?? "Update failed – previous status kept");
    load();
  }
  async function verify(c: string) {
    setCam(false); setResult(null);
    const { data, error } = await supabase.rpc("verify_pickup", { p_code: c });
    setResult(error ? { ok: false, reason: error.message } : data); setCode(""); load();
  }
  const active = orders.filter(o => o.status !== "COLLECTED");

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section>
        <h1 className="mb-2 text-2xl font-bold">Today’s orders</h1>
        {error && <p className="mb-2 rounded bg-red-100 p-2 text-sm text-red-700">{error}</p>}
        {active.length === 0 && <p className="card">No active orders</p>}
        <div className="space-y-3">
          {active.map(o => (
            <div key={o.id} className={`card border-l-8 ${STATUS_COLOR[o.status].split(" ")[0].replace("bg-", "border-")}`}>
              <div className="flex items-center justify-between"><p className="text-lg font-bold">{o.order_number} · {String(o.time_slots?.start_time).slice(0, 5)}</p><StatusBadge status={o.status} /></div>
              <ul className="my-2 text-sm">{o.order_items.map((i: any, k: number) => <li key={k}>{i.quantity} × {i.meals.name}</li>)}</ul>
              {o.status === "RECEIVED" && <button className="btn-red w-full py-4 text-lg" onClick={() => advance(o.id, "PREPARING")}>Start preparing</button>}
              {o.status === "PREPARING" && <button className="btn w-full bg-green-700 py-4 text-lg text-white" onClick={() => advance(o.id, "READY")}>Mark ready</button>}
              {o.status === "READY" && <p className="text-center text-sm font-semibold text-green-700">Waiting for pickup</p>}
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-2 text-2xl font-bold">Pickup verification</h2>
        <div className="card space-y-3">
          <button className="btn-red w-full py-4 text-lg" onClick={() => { setCam(!cam); setResult(null); }}>📷 Scan QR</button>
          {cam && <QrScanner onCode={verify} onClose={() => setCam(false)} />}
          <form onSubmit={e => { e.preventDefault(); if (code.trim()) verify(code.trim()); }} className="flex gap-2">
            <input className="input mt-0" placeholder="or type the order number (ME-XXXXXX)" value={code} onChange={e => setCode(e.target.value)} /><button className="btn-light">Check</button>
          </form>
          {result && (result.ok
            ? <div className="rounded-lg bg-green-100 p-3"><p className="text-lg font-bold text-green-800">✅ Valid – hand over {result.order_number}</p><ul className="text-sm">{result.meals?.map((m: any, i: number) => <li key={i}>{m.quantity} × {m.name}</li>)}</ul><p className="mt-1 text-xs">Status set to Collected.</p></div>
            : <div className="rounded-lg bg-red-100 p-3"><p className="text-lg font-bold text-red-700">❌ {result.reason ?? result.error}</p>{result.collected_at && <p className="text-sm">Picked up at {new Date(result.collected_at).toLocaleTimeString()}</p>}</div>)}
        </div>
      </section>
    </div>
  );
}
