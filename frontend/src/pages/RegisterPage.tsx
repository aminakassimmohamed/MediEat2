import { useState, FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function RegisterPage() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};                         // REQ-2
    if (!f.name.trim()) er.name = "Name is required";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) er.email = "Invalid e-mail format";
    if (f.password.length < 8) er.password = "Password must have at least 8 characters";
    setErrors(er); if (Object.keys(er).length) return;
    setBusy(true);
    try { await register(f.name, f.email, f.password); nav("/login", { state: { registered: true } }); }
    catch (err: any) { setErrors({ [err.field ?? "form"]: err.message }); } finally { setBusy(false); }
  }
  const field = (k: "name" | "email" | "password", label: string, type = "text") => (
    <label className="block text-sm font-medium">{label}
      <input type={type} className="input" value={f[k]} onChange={set(k)} autoComplete={k === "password" ? "new-password" : k} />
      {errors[k] && <span className="text-sm text-red-600">{errors[k]} {k === "email" && errors[k].includes("already") && <Link to="/login" className="underline">Log in</Link>}</span>}
    </label>
  );
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-4 text-2xl font-bold">Create your student account</h1>
      <p className="mb-4 text-sm text-stone-600">New accounts are Customer / Student accounts. Cafeteria staff, managers and administrators receive their roles from an administrator.</p>
      <form onSubmit={submit} className="card space-y-4" noValidate>
        {field("name", "Full name")}{field("email", "E-mail", "email")}{field("password", "Password (min. 8 characters)", "password")}
        {errors.form && <p className="text-sm text-red-600">{errors.form}</p>}
        <button className="btn-red w-full" disabled={busy}>Sign up</button>
      </form>
      <p className="mt-4 text-sm">Already registered? <Link className="underline" to="/login">Log in</Link></p>
    </div>
  );
}
