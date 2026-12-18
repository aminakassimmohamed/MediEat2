import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { today } from "../lib/pickup";

function Bars({ rows, day = false }: { rows: any[]; day?: boolean }) {
  const peak = Math.max(1, ...rows.map((r) => r.orders));
  return (
    <div className="bars">
      {!rows.length && "No orders"}
      {rows.map((r) => (
        <div key={r.day || r.slot} title={r.day || r.slot}>
          {r.orders}
          <div
            style={{
              height: (100 * r.orders) / peak,
              background: r.orders === peak ? "#86244a" : "#bb8094",
            }}
          />
          {day
            ? new Date(r.day + "T12:00").toLocaleDateString("en", {
                month: "short", day: "numeric",
              })
            : r.slot.slice(0, 5)}
        </div>
      ))}
    </div>
  );
}
export default function StatsPage() {
  const [range, setRange] = useState("7"),
    [from, setFrom] = useState(today(6)),
    [to, setTo] = useState(today());
  const [s, set] = useState<any>(null),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    set(null);
    fail("");
    if (from > to || !from || !to) {
      fail("Choose a valid period.");
      return;
    }
    supabase
      .rpc("get_statistics", { p_from: from, p_to: to })
      .then(({ data, error }) => {
        if (live)
          data?.ok
            ? set(data)
            : fail(
                error?.message || data?.error || "Unable to load statistics",
              );
      });
    return () => {
      live = false;
    };
  }, [from, to]);
  const sum = (rows: any[], fn: (r: any) => number) =>
    rows.reduce((n, r) => n + Number(fn(r)), 0);
  const ratings = s?.average_rating || [],
    count = sum(ratings, (r) => r.ratings);
  const meals = new Map<string, any>();
  if (s)
    for (const r of [...s.popular_meals, ...ratings, ...s.leftover])
      meals.set(r.name, { ...meals.get(r.name), ...r });
  return (
    <>
      <small>Food service insights</small>
      <div className="line">
        <h1>Dining statistics</h1>
        <select
          className="btn-light"
          aria-label="Period"
          value={range}
          onChange={(e) => {
            const v = e.target.value;
            setRange(v);
            if (v) {
              setFrom(today(+v - 1));
              setTo(today());
            }
          }}
        >
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="1">Today</option>
          <option value="">Custom dates</option>
        </select>
      </div>
      <p>Track demand, meal ratings and leftovers for the selected period.</p>
      {!range && (
        <div className="line">
          <label>
            From
            <input
              className="input"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            To
            <input
              className="input"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
        </div>
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : !s ? (
        <p>Loading…</p>
      ) : !meals.size && !s.orders_per_day.length ? (
        <p className="notice">No data for this period</p>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-3 my-5">
            {[
              [
                "Paid orders",
                sum(s.orders_per_day, (r) => r.orders),
                from + " – " + to,
              ],
              [
                "Average rating",
                count
                  ? (
                      sum(ratings, (r) => r.average * r.ratings) / count
                    ).toFixed(1) + " / 5"
                  : "—",
                "Across rated meals",
              ],
              [
                "Leftover portions",
                sum(s.leftover, (r) => r.leftover),
                "Logged at closing",
              ],
            ].map(([title, n, desc]) => (
              <section key={title} className="panel">
                <small>{title}</small>
                <strong className="block text-3xl my-1">{n}</strong>
                <p>{desc}</p>
              </section>
            ))}
          </div>
          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <section className="panel">
              <h2>Orders by day</h2>
              <Bars rows={s.orders_per_day} day />
            </section>
            <section className="panel">
              <h2>Orders by pickup slot</h2>
              <Bars rows={s.orders_per_slot} />
            </section>
          </div>
          <section className="panel overflow-auto">
            <h2>Meal performance</h2>
            <table className="w-full text-left mt-3">
              <thead>
                <tr>
                  <th>Meal</th>
                  <th>Portions ordered (top 10 returned)</th>
                  <th>Average rating</th>
                  <th>Leftover portions</th>
                </tr>
              </thead>
              <tbody>
                {Array.from(meals.values()).map((r) => (
                  <tr key={r.name}>
                    <td>{r.name}</td>
                    <td>{r.quantity ?? "—"}</td>
                    <td>{r.average ? r.average + " / 5" : "—"}</td>
                    <td>{r.leftover ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>A dash means no figure was returned. The portions column contains only meals returned by the most-ordered-meals statistic.</p>
          </section>
        </>
      )}
    </>
  );
}
