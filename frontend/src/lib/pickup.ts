export const states = ["RECEIVED", "PREPARING", "READY", "COLLECTED"];
export const labels = ["Received", "Preparing", "Ready", "Collected"];
export function windowText(slot: any) {
  if (!slot) return "Unavailable";
  const start = slot.start_time.slice(0, 5);
  const [h, m] = start.split(":").map(Number);
  const end = (h * 60 + m + slot.duration_min) % 1440;
  return (
    start +
    "–" +
    [Math.floor(end / 60), end % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":")
  );
}
export const today = (offset = 0) =>
  new Date(Date.now() - offset * 86400000).toLocaleDateString("sv-SE", {
    timeZone: "Europe/Istanbul",
  });
