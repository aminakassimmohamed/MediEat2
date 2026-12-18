import { useEffect, useState } from "react";
import { supabase, ERRORS } from "../lib/supabase";
import { states, labels, today, windowText } from "../lib/pickup";
import QrScanner from "../components/QrScanner";

export default function StaffOrdersPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [result, setResult] = useState<any>(null);
  const [cam, setCam] = useState(false);

  const load = async () => {
    const since = today() + "T00:00:00+03:00";
    const { data, error } = await supabase
      .from("orders")
      .select(
        "id, order_number, status, created_at, time_slots(start_time,duration_min), qr_codes(is_used), order_items(quantity, meals(name))",
      )
      .gte("created_at", since);
    if (error) return setError(error.message);
    setOrders(
      (data ?? []).sort((a: any, b: any) =>
        String(a.time_slots?.start_time).localeCompare(
          String(b.time_slots?.start_time),
        ),
      ),
    );
  };
  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, []); // automatic refresh

  async function advance(id: number, to: string) {
    setError("");
    const { data, error } = await supabase.rpc("advance_status", {
      p_order_id: id,
      p_to: to,
    });
    if (error || !data?.ok)
      setError(
        ERRORS[data?.error] ??
          data?.error ??
          error?.message ??
          "Update failed – previous status kept",
      );
    load();
  }
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const active = orders.filter((o) => o.status !== "COLLECTED");
  const rows = active.filter((o) => !filter || o.status === filter);
  async function check(raw: string) {
    if (!raw.trim() || busy) return;
    const key = raw.trim().toUpperCase();
    setCode(key);
    setCam(false);
    setResult(null);
    setBusy(true);
    const { data: o, error: problem } = await supabase.from("orders").select("id,order_number,status,time_slots(date,start_time,duration_min),qr_codes(is_used),order_items(quantity,meals(name))").eq("order_number", key).maybeSingle();
    setBusy(false);
    const order: any = o;
    const reason = problem ? problem.message : !order
      ? "Order not found"
      : order.status === "COLLECTED" || order.qr_codes?.is_used
        ? "Already used"
        : order.status !== "READY"
          ? "Order is " + order.status.toLowerCase()
          : !order.qr_codes
            ? "Missing pickup pass"
            : "";
    setResult(reason ? { reason } : { order });
    document.getElementById("verify")?.scrollIntoView({ block: "nearest" });
  }
  async function handover() {
    if (busy || !result?.order) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("verify_pickup", {
      p_code: result.order.order_number,
    });
    setResult(
      data?.ok
        ? { done: data.order_number }
        : {
            reason:
              error?.message ||
              data?.reason ||
              data?.error ||
              "Verification failed",
          },
    );
    setBusy(false);
    setCode("");
    load();
  }
  return (
    <>
      <small>Cafeteria operations</small>
      <div className="line">
        <h1>Order queue</h1>
        <span className="tag">Main cafeteria</span>
      </div>
      <p>Prepare paid orders and verify pickups at the counter.</p>
      {error && <p role="alert">{error}</p>}
      <div className="split">
        <section className="panel">
          <div className="line">
            <h2>Today’s orders</h2>
            <span className="tag READY">{active.length} active</span>
          </div>
          <div className="filters">
            {["", ...states.slice(0, 3)].map((v, i) => (
              <button
                key={v}
                aria-pressed={filter === v}
                onClick={() => setFilter(v)}
              >
                {i ? labels[i - 1] : "All active"}
              </button>
            ))}
          </div>
          {!rows.length && <p className="py-6">No matching orders</p>}
          {rows.map((o) => (
            <div key={o.id} className="item">
              <div>
                <small>Pickup {windowText(o.time_slots)}</small>
                <strong className="block">{o.order_number}</strong>
                <p>
                  {o.order_items
                    .map((i: any) => i.quantity + " × " + (i.meals?.name ?? "Meal"))
                    .join(" · ")}
                </p>
              </div>
              <span className={"tag " + o.status}>
                {labels[states.indexOf(o.status)]}
              </span>
              {o.status === "READY" ? (
                <button
                  className="soft"
                  disabled={busy}
                  onClick={() => check(o.order_number)}
                >
                  Verify pickup
                </button>
              ) : (
                <button
                  className="btn-red"
                  onClick={() =>
                    advance(
                      o.id,
                      o.status === "RECEIVED" ? "PREPARING" : "READY",
                    )
                  }
                >
                  {o.status === "RECEIVED" ? "Start preparing" : "Mark ready"}
                </button>
              )}
            </div>
          ))}
        </section>
        <section id="verify" className="panel space-y-3">
          <h2>Verify a pickup</h2>
          <p>Scan the customer’s QR code or enter their order number.</p>
          {cam ? (
            <QrScanner onCode={check} onClose={() => setCam(false)} />
          ) : (
            <button
              disabled={busy}
              className="btn-light w-full"
              onClick={() => {
                setCam(true);
                setResult(null);
              }}
            >
              Scan QR code ⛶
            </button>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              check(code);
            }}
          >
            <label>
              Order number
              <input
                className="input"
                disabled={busy}
                placeholder="ME-1042"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setResult(null);
                }}
              />
            </label>
            <button
              className="soft w-full mt-3"
              disabled={!code.trim() || busy}
            >
              Verify order
            </button>
          </form>
          <div aria-live="polite">
            {result?.reason && <p role="alert">{result.reason}</p>}
            {result?.done && (
              <div className="notice READY">✓ {result.done} collected</div>
            )}
            {result?.order && (
              <>
                <div className="notice READY">
                  <b>{code} · Ready (confirm pickup)</b>
                  <br />
                  {windowText(result.order.time_slots)} pickup
                  {result.order.order_items.map((i: any, k: number) => (
                    <div key={k}>
                      {i.quantity} × {(i.meals?.name ?? "Meal")}
                    </div>
                  ))}
                </div>
                <button
                  disabled={busy}
                  className="btn-red w-full mt-3"
                  onClick={handover}
                >
                  {busy ? "Checking…" : "Confirm hand-over"}
                </button>
              </>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
