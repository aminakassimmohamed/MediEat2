import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) console.error("Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (see .env.example)");
// Only the PUBLIC key is used here. Never put the service_role / secret key in the front end.
export const supabase = createClient(url ?? "http://localhost", key ?? "missing");

export type Role = "CUSTOMER" | "CAFETERIA_STAFF" | "MANAGER" | "ADMINISTRATOR";
export const HOME: Record<Role, string> = { CUSTOMER: "/menu", CAFETERIA_STAFF: "/staff/orders", MANAGER: "/manager/statistics", ADMINISTRATOR: "/admin" };
export const money = (n: number) => `${Number(n).toFixed(0)} ₺`;
export const ERRORS: Record<string, string> = {
  SLOT_FULL: "This slot has just become full, please choose another one.",
  RESERVATION_EXPIRED: "Your 5-minute reservation has expired. Please choose a slot again.",
  NO_RESERVATION: "No active reservation. Please choose a slot again.",
  EMPTY_CART: "Your cart is empty.",
  INVALID_CARD_FORMAT: "Invalid card number (16 digits required).",
  PAYMENT_DECLINED: "Payment declined. Retry with another card or cancel.",
  OUT_OF_STOCK: "A meal is no longer in stock. Please update your cart.",
  NOT_ALLOWED: "Please log in with a customer account.",
  FORBIDDEN: "You are not allowed to do this.",
};
