import { useState, FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { HOME, Role } from "../lib/supabase";

const choices: { role: Role; title: string; description: string; icon: string }[] = [
  { role: "CUSTOMER", title: "Customer / Student", description: "Browse meals, order and collect using a QR code.", icon: "🎓" },
  { role: "CAFETERIA_STAFF", title: "Cafeteria Staff", description: "Prepare orders, verify pickups and manage stock.", icon: "🍴" },
  { role: "MANAGER", title: "Manager", description: "View dining statistics, ratings and leftovers.", icon: "📊" },
  { role: "ADMINISTRATOR", title: "Administrator", description: "Manage accounts, meals and pickup slots.", icon: "⚙️" },
];

function suggestedRole(from?: string): Role {
  if (from?.startsWith("/staff/")) return "CAFETERIA_STAFF";
  if (from?.startsWith("/manager/")) return "MANAGER";
  if (from === "/admin") return "ADMINISTRATOR";
  return "CUSTOMER";
}

function allowedDestination(role: Role, from?: string): string {
  if (from === "/menu" || from === HOME[role]) return from;
  if (role === "CUSTOMER" && ["/cart", "/slots", "/orders"].includes(from ?? "")) return from!;
  if ((role === "CAFETERIA_STAFF" || role === "ADMINISTRATOR") && from === "/staff/stock") return from;
  return HOME[role];
}

export default function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [role, setRole] = useState<Role>(() => suggestedRole(loc.state?.from));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const u = await login(email, password, role);
      nav(allowedDestination(u.role, loc.state?.from), { replace: true });
    } catch (err: any) {
      setError(err.message ?? "Unable to log in. Please try again.");
    } finally { setBusy(false); }
  }

  return (
    <section className="mx-auto max-w-2xl">
      <h1 className="mb-2 text-3xl font-bold sm:text-4xl">Welcome to MediEat</h1>
      <p className="mb-5 text-sm text-stone-600">Choose your account type and log in with your registered email and password.</p>
      {loc.state?.registered && <p role="status" className="mb-3 rounded bg-green-100 p-2 text-sm">Account created. Confirm your email if required, then log in as Customer / Student.</p>}
      <form onSubmit={submit} className="panel space-y-5">
        <fieldset disabled={busy}>
          <legend className="mb-3 font-semibold">Log in as</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {choices.map(choice => (
              <label key={choice.role} className={"flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors " + (role === choice.role ? "border-brand bg-brand/5 ring-1 ring-brand" : "border-stone-200 bg-white hover:border-brand/50")}>
                <input type="radio" name="role" value={choice.role} checked={role === choice.role} onChange={() => { setRole(choice.role); setError(""); }} className="mt-1 shrink-0 accent-brand" />
                <span aria-hidden="true" className="text-xl">{choice.icon}</span>
                <span className="min-w-0">
                  <strong className="block text-sm">{choice.title}</strong>
                  <span className="mt-1 block text-xs leading-relaxed text-stone-600">{choice.description}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="space-y-3">
          <label className="block text-sm font-medium">Email<input type="email" className="input" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required disabled={busy} /></label>
          <label className="block text-sm font-medium">Password<input type="password" className="input" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required disabled={busy} /></label>
        </div>
        <p className="text-xs text-stone-600">Your account must already have the selected role. Staff, manager and administrator access is assigned by an administrator.</p>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button className="btn-red w-full" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
      </form>
      <p className="mt-4 text-sm">New to MediEat? <Link className="font-semibold text-brand underline" to="/register">Sign up as a student / customer</Link></p>
    </section>
  );
}
