import { useState, FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { HOME } from "../lib/supabase";

export default function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation() as any;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const u = await login(email, password);
      nav(loc.state?.from ?? HOME[u.role], { replace: true });   // back to the requested page, or the home page of the role
    } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  }
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-4 text-2xl font-bold">Log in</h1>
      {loc.state?.registered && <p className="mb-3 rounded bg-green-100 p-2 text-sm">Account created. You can log in now.</p>}
      <form onSubmit={submit} className="card space-y-4">
        <label className="block text-sm font-medium">E-mail<input type="email" className="input" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required /></label>
        <label className="block text-sm font-medium">Password<input type="password" className="input" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required /></label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="btn-red w-full" disabled={busy}>Log in</button>
      </form>
      <p className="mt-4 text-sm">No account? <Link className="underline" to="/register">Sign up</Link></p>
    </div>
  );
}
