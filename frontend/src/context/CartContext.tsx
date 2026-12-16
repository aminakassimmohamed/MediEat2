import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "./AuthContext";

export interface CartLine { id: number; meal_id: number; quantity: number; meals: { name: string; price: number; category: string } }
interface Ctx {
  items: CartLine[]; count: number; total: number;
  add(mealId: number, maxQty: number): Promise<string | null>;
  setQty(line: CartLine, qty: number, maxQty: number): Promise<string | null>;
  remove(id: number): Promise<void>; refresh(): Promise<void>;
}
const CartContext = createContext<Ctx>(null as any);
export const useCart = () => useContext(CartContext);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<CartLine[]>([]);

  const refresh = useCallback(async () => {
    if (!user || user.role !== "CUSTOMER") { setItems([]); return; }
    const { data } = await supabase.from("cart_items").select("id, meal_id, quantity, meals(name, price, category)").order("id");
    setItems((data as any) ?? []);
  }, [user]);
  useEffect(() => { refresh(); }, [refresh]);

  // REQ-8 / REQ-9: the quantity can never exceed the available stock
  async function add(mealId: number, maxQty: number) {
    const line = items.find(i => i.meal_id === mealId);
    const qty = (line?.quantity ?? 0) + 1;
    if (qty > maxQty) return `Only ${maxQty} left in stock`;
    const { error } = await supabase.from("cart_items").upsert({ user_id: user!.id, meal_id: mealId, quantity: qty }, { onConflict: "user_id,meal_id" });
    await refresh(); return error ? error.message : null;
  }
  async function setQty(line: CartLine, qty: number, maxQty: number) {
    if (qty < 1) { await remove(line.id); return null; }
    if (qty > maxQty) return `Only ${maxQty} left in stock`;
    const { error } = await supabase.from("cart_items").update({ quantity: qty }).eq("id", line.id);
    await refresh(); return error ? error.message : null;
  }
  async function remove(id: number) { await supabase.from("cart_items").delete().eq("id", id); await refresh(); }

  const total = items.reduce((s, i) => s + Number(i.meals.price) * i.quantity, 0);
  return <CartContext.Provider value={{ items, count: items.reduce((s, i) => s + i.quantity, 0), total, add, setQty, remove, refresh }}>{children}</CartContext.Provider>;
}
