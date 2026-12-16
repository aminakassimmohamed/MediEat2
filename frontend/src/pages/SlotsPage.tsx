import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase, ERRORS } from "../lib/supabase";
import { CrowdBadge } from "../components/Badges";
import { useCart } from "../context/CartContext";

export default function SlotsPage() {
  const nav = useNavigate();
  const cart = useCart();
  const [slots, setSlots] = useState<any[]>([]);
  const [error, setError] = useState("");
  const load = () => supabase.from("slots_today").select("*").order("start_time").then(({ data }) => setSlots(data ?? []));
  useEffect(() => { load(); }, []);

  async function choose(id: number) {
    setError("");
    const { data, error } = await supabase.rpc("hold_slot", { p_slot_id: id });
    if (error || !data?.ok) { setError(ERRORS[data?.error] ?? error?.message ?? "Error"); load(); return; }   // flow 4a: refresh the list
    nav("/payment", { state: { reservationId: data.reservation_id, expiresAt: data.expires_at, slotId: id } });
  }
  if (cart.items.length === 0) return <p className="card">Your cart is empty.</p>;
  return (
    <div>
      <h1 className="text-2xl font-bold">Choose your pickup time</h1>
      <p className="mb-3 text-sm text-stone-600">Your place is held for 5 minutes while you pay.</p>
      {error && <p className="mb-3 rounded bg-red-100 p-2 text-sm text-red-700">{error}</p>}
      {slots.length === 0 && <p className="card">No slot available today.</p>}
      <div className="space-y-2">
        {slots.map(s => (
          <div key={s.id} className={`card flex items-center justify-between ${s.crowd === "FULL" ? "opacity-60" : ""}`}>
            <div><p className="text-lg font-bold">{String(s.start_time).slice(0, 5)}</p><p className="text-sm text-stone-600">{s.free_places} free place(s)</p></div>
            <div className="flex items-center gap-3"><CrowdBadge level={s.crowd} /><button className="btn-red" disabled={s.crowd === "FULL"} onClick={() => choose(s.id)}>Choose</button></div>
          </div>
        ))}
      </div>
    </div>
  );
}
