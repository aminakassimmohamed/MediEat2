import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase, Role } from "../lib/supabase";

export interface Profile { id: string; name: string; email: string; role: Role; is_active: boolean; }
interface Ctx {
  user: Profile | null; loading: boolean;
  login(email: string, password: string, expectedRole?: Role): Promise<Profile>;
  register(name: string, email: string, password: string): Promise<void>;
  logout(): Promise<void>;
}
const AuthContext = createContext<Ctx>(null as any);
export const useAuth = () => useContext(AuthContext);

async function loadProfile(): Promise<Profile | null> {
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return null;
  const { data } = await supabase.from("profiles").select("*").eq("id", s.session.user.id).single();
  if (!data || !data.is_active) { await supabase.auth.signOut(); return null; }
  return data as Profile;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadProfile().then(setUser).finally(() => setLoading(false)); }, []);

  // UC-02: one sign-in method for everybody (e-mail + password)
  async function login(email: string, password: string, expectedRole?: Role) {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) throw new Error("Wrong e-mail or password");                       // same message for both (flow 4a)
    const p = await loadProfile();
    if (!p) throw new Error("Account deactivated, contact the Administrator");     // flow 4b
    // The database profile, not the role picker, controls access.
    if (expectedRole && p.role !== expectedRole) {
      await supabase.auth.signOut();
      setUser(null);
      throw new Error("This account does not have the selected role. Choose your assigned account type and try again.");
    }
    setUser(p);
    return p;
  }

  // UC-01: always creates a Customer; Supabase refuses an e-mail that already has an account
  async function register(name: string, email: string, password: string) {
    const { error } = await supabase.auth.signUp({ email: email.trim().toLowerCase(), password, options: { data: { name: name.trim() } } });
    if (error) {
      if (/already|registered/i.test(error.message)) throw Object.assign(new Error("E-mail already registered"), { field: "email" });
      throw new Error(error.message);
    }
    await supabase.auth.signOut();                                                 // step 6: go to the Log In page
  }

  async function logout() { await supabase.auth.signOut(); setUser(null); }

  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>;
}
