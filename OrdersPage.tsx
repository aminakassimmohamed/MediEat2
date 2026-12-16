import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { supabase, money } from "../lib/supabase";
import { StatusStepper } from "../components/Badges";

export default function OrdersPage() {
  const loc = useLocation() as any;
  const nav = useNavigate();
  const [orders, setOrders] = useState<any[]>([]);
  const [rated, setRated] = useState<Record<string, number>>({});
  const load = async () => {
    const { data } = await supabase.from("orders").select("id, order_number, status, total_price, created_at, time_slots(start_time), order_items(quantity, meal_id, meals(name)), qr_codes(is_used)").order("created_at", { ascending: false });
    setOrders(data ?? []);
    const { data: r } = await supabase.from("ratings").select("order_id, meal_id, stars");
    setRated(Object.fromEntries((r ?? []).map((x: any) => [`${x.order_id}-${x.meal_id}`, x.stars])));
  };
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, []);   // automatic status refresh

  async function rate(orderId: number, mealId: number, stars: number) {
    const { error } = await supabase.from("ratings").insert({ order_id: orderId, meal_id: mealId, stars });
    if (!error) setRated({ ...rated, [`${orderId}-${mealId}`]: stars });
  }
  if (orders.length === 0) return <div className="card text-center"><p className="mb-3">No orders yet</p><button className="btn-red" onClick={() => nav("/menu")}>Order now</button></div>;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">My orders</h1>
      {loc.state?.justOrdered && <p className="rounded-lg bg-green-100 p-3 font-semibold text-green-800">✅ Order {loc.state.justOrdered} confirmed! Show the QR code at the counter.</p>}
      {orders.map(o => {
        const used = o.qr_codes?.is_used || o.status === "COLLECTED";
        return (
          <div key={o.id} className="card space-y-3">
            <div className="flex items-start justify-between"><div><p className="text-xl font-bold">{o.order_number}</p><p className="text-sm text-stone-600">Pickup slot {String(o.time_slots?.start_time).slice(0, 5)} · {money(o.total_price)}</p></div></div>
            <StatusStepper status={o.status} />
            <ul className="text-sm">{o.order_items.map((i: any) => <li key={i.meal_id}>{i.quantity} × {i.meals.name}</li>)}</ul>
            <div className="flex flex-col items-center gap-1">
              <div className={`rounded-lg bg-white p-3 ring-2 ${used ? "opacity-30 ring-stone-300" : "ring-brand"}`}><QRCodeSVG value={o.order_number} size={200} /></div>
              <p className="text-sm font-semibold">{used ? "QR code used" : "Show this code at the counter"}</p>
            </div>
            {o.status === "COLLECTED" && (
              <div className="border-t pt-3"><p className="mb-1 font-semibold">Rate your meal</p>
                {o.order_items.map((i: any) => {
                  const k = `${o.id}-${i.meal_id}`;
                  return <div key={k} className="flex items-center justify-between py-1"><span className="text-sm">{i.meals.name}</span>
                    {rated[k] ? <span>{"★".repeat(rated[k])}{"☆".repeat(5 - rated[k])}</span>
                      : <span>{[1, 2, 3, 4, 5].map(n => <button key={n} className="h-11 w-9 text-2xl text-amber-500" onClick={() => rate(o.id, i.meal_id, n)}>☆</button>)}</span>}</div>;
                })}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}
