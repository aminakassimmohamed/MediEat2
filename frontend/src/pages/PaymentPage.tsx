import { useEffect, useState, FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { supabase, money, ERRORS } from "../lib/supabase";
import { useCart } from "../context/CartContext";

export default function PaymentPage() {
  const st = (useLocation() as any).state;
  const nav = useNavigate();
  const cart = useCart();
  const [method, setMethod] = useState<"VIRTUAL_CARD" | "WALLET">("VIRTUAL_CARD");
  const [card, setCard] = useState("4242424242424242");
  const [left, setLeft] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {                                                  // 5-minute countdown (REQ-14)
    if (!st) return;
    const tick = () => setLeft(Math.max(0, Math.round((new Date(st.expiresAt).getTime() - Date.now()) / 1000)));
    tick(); const t = setInterval(tick, 1000); return () => clearInterval(t);
  }, [st]);
  if (!st) return <Navigate to="/cart" replace />;

  async function pay(e: FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    const { data, error } = await supabase.rpc("place_order", { p_reservation_id: st.reservationId, p_method: method, p_card: method === "VIRTUAL_CARD" ? card : null });
    setBusy(false);
    if (error || !data?.ok) {
      const code = data?.error;
      setError((ERRORS[code] ?? error?.message ?? "Error") + (code === "OUT_OF_STOCK" ? ` (${data.meal})` : ""));
      if (code === "RESERVATION_EXPIRED" || code === "NO_RESERVATION") setTimeout(() => nav("/slots"), 1800);
      return;
    }
    await cart.refresh();
    nav("/orders", { state: { justOrdered: data.order_number } });
  }
  async function cancel() { await supabase.rpc("cancel_hold", { p_reservation_id: st.reservationId }); nav("/cart"); }   // slot released, cart kept

  const mm = String(Math.floor(left / 60)).padStart(1, "0"), ss = String(left % 60).padStart(2, "0");
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-3 text-2xl font-bold">Payment</h1>
      <div className="card mb-3">
        {cart.items.map(i => <p key={i.id} className="flex justify-between text-sm"><span>{i.quantity} × {i.meals.name}</span><span>{money(i.meals.price * i.quantity)}</span></p>)}
        <p className="mt-2 flex justify-between border-t pt-2 text-lg font-bold"><span>Total</span><span>{money(cart.total)}</span></p>
      </div>
      <p className={`mb-3 rounded p-2 text-center font-semibold ${left === 0 ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-900"}`}>{left === 0 ? "Reservation expired – choose a slot again" : `Place held for ${mm}:${ss}`}</p>
      <form onSubmit={pay} className="card space-y-3">
        <div className="flex gap-2">
          {(["VIRTUAL_CARD", "WALLET"] as const).map(m => <button type="button" key={m} onClick={() => setMethod(m)} className={`btn flex-1 ${method === m ? "bg-brand text-white" : "border bg-white"}`}>{m === "WALLET" ? "Wallet" : "Virtual card"}</button>)}
        </div>
        {method === "VIRTUAL_CARD" && <label className="block text-sm font-medium">Simulated card result<select className="input" value={card} onChange={e => setCard(e.target.value)}><option value="4242424242424242">Approved test card</option><option value="4242424242420000">Declined test card</option></select></label>}
        <p className="text-xs text-stone-500">Simulated payment only. No real money is charged. Select a test result; never enter real card details.</p>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-2"><button className="btn-red flex-1" disabled={busy || left === 0}>Pay {money(cart.total)}</button><button type="button" className="btn-light" onClick={cancel}>Cancel</button></div>
      </form>
    </div>
  );
}
