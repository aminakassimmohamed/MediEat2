import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { supabase, money } from "../lib/supabase";
import { states, labels, windowText } from "../lib/pickup";

export default function OrdersPage() {
  const loc = useLocation() as any;
  const nav = useNavigate();
  const [orders, setOrders] = useState<any[]>([]);
  const [rated, setRated] = useState<Record<string, number>>({});
  const [selected, select] = useState("");
  const [error, showError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const load = async () => {
    const { data, error } = await supabase
      .from("orders")
      .select(
        "id, order_number, status, total_price, created_at, time_slots(date,start_time,duration_min), order_items(unit_price,quantity, meal_id, meals(name)), qr_codes(is_used)",
      )
      .order("created_at", { ascending: false });
    if (error) { setLoaded(true); return showError(error.message); }
    setOrders(data ?? []);
    setLoaded(true);
    const { data: r } = await supabase
      .from("ratings")
      .select("order_id, meal_id, stars");
    setRated(
      Object.fromEntries(
        (r ?? []).map((x: any) => [`${x.order_id}-${x.meal_id}`, x.stars]),
      ),
    );
  };
  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, []); // automatic status refresh

  async function rate(orderId: number, mealId: number, stars: number) {
    const { error } = await supabase
      .from("ratings")
      .insert({ order_id: orderId, meal_id: mealId, stars });
    if (error) showError(error.message);
    else setRated({ ...rated, [`${orderId}-${mealId}`]: stars });
  }
  if (!loaded) return <div className="card">Loading orders…</div>;
  if (!orders.length)
    return (
      <div className="card">
        {error || "No orders yet"}{" "}
        <button className="btn-light" onClick={() => nav("/menu")}>
          Back to menu
        </button>
      </div>
    );
  const o =
    orders.find((x) => x.order_number === selected) ||
    orders.find((x) => x.order_number === loc.state?.justOrdered) ||
    orders.find((x) => x.status === "READY") ||
    orders[0];
  const at = states.indexOf(o.status);
  const used = o.qr_codes?.is_used || at === 3;
  const ready = at === 2 && !used && !!o.qr_codes;
  return (
    <>
      <div className="line">
        <span className="tag soft">Order {o.order_number}</span>
        <button className="btn-light" onClick={() => nav("/menu")}>
          Back to menu
        </button>
      </div>
      <h1>
        {
          [
            "Order received",
            "Your order is being prepared",
            "Your order is ready",
            "Order collected",
          ][at]
        }
      </h1>
      <p>
        {ready
          ? "Show this one-time QR code at the counter during your pickup window."
          : used
            ? "Thanks for collecting your meal."
            : "Your pickup pass will appear when your order is ready."}
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="split">
        <div>
          <section className="panel space-y-4">
            <div className="line">
              <h2>Order progress</h2>
              <span className={"tag " + o.status}>
                {ready ? "Ready for pickup" : labels[at]}
              </span>
            </div>
            <ol className="steps">
              {labels.map((l, i) => (
                <li key={l} className={i === at ? o.status : ""}>
                  {i < at ? "✓" : "0" + (i + 1)}
                  <br />
                  {l}
                </li>
              ))}
            </ol>
            <div className="line">
              Pickup location <b>Cafeteria counter</b>
            </div>
            <div className="line">
              Pickup window <b>{o.time_slots?.date} · {windowText(o.time_slots)}</b>
            </div>
            <hr />
            {o.order_items.map((i: any) => (
              <div className="line" key={i.meal_id}>
                {i.quantity} × {(i.meals?.name ?? "Meal")}
                <b>{money(i.quantity * i.unit_price)}</b>
              </div>
            ))}
            <strong className="line">
              Paid (simulated){" "}
              <span className="text-xl">{money(o.total_price)}</span>
            </strong>
          </section>
          <div className="notice mt-3">
            {o.status !== "COLLECTED" ? (
              <>
                <b>After you collect</b>
                <p>
                  You can rate your meals once your order is marked Collected.
                </p>
              </>
            ) : (
              <>
                {" "}
                <b>Rate your meals</b>
                {o.order_items.map((i: any) => {
                  const k = o.id + "-" + i.meal_id;
                  return (
                    <div className="line" key={k}>
                      {(i.meals?.name ?? "Meal")}
                      <span>
                        {rated[k]
                          ? "★".repeat(rated[k]) + "☆".repeat(5 - rated[k])
                          : [1, 2, 3, 4, 5].map((n) => (
                              <button
                                key={n}
                                aria-label={n + " stars for " + (i.meals?.name ?? "Meal")}
                                className="size-11 text-2xl text-brand"
                                onClick={() => rate(o.id, i.meal_id, n)}
                              >
                                ☆
                              </button>
                            ))}
                      </span>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </div>
        <aside className="panel text-center space-y-4">
          <small>Pickup pass</small>
          {ready ? (
            <QRCodeSVG
              className="mx-auto max-w-full h-auto"
              value={o.order_number}
              size={248}
              marginSize={4}
            />
          ) : (
            <p className="notice">
              {used ? "QR code used" : "Waiting for preparation"}
            </p>
          )}
          <h2 className="text-2xl">{o.order_number}</h2>
          {ready && <p>One-time code · Order number only</p>}
        </aside>
      </div>
      {orders.length > 1 && (
        <section className="panel mt-6">
          <h2>My orders</h2>
          {orders.map((x) => (
            <button
              className="line w-full border-t py-3"
              key={x.id}
              aria-pressed={o.id === x.id}
              onClick={() => {
                select(x.order_number);
                window.scrollTo(0, 0);
              }}
            >
              {x.order_number} · {x.time_slots?.date} · {windowText(x.time_slots)}{" "}
              <span className={"tag " + x.status}>
                {labels[states.indexOf(x.status)]}
              </span>
            </button>
          ))}
        </section>
      )}
    </>
  );
}
