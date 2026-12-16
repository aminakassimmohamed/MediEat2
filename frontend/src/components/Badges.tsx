export const CROWD: Record<string, string> = {
  LOW: "bg-green-100 text-green-800", MEDIUM: "bg-orange-100 text-orange-800", HIGH: "bg-red-100 text-red-800", FULL: "bg-stone-200 text-stone-600",
};
export const CrowdBadge = ({ level }: { level: string }) => <span className={`rounded-full px-2 py-1 text-xs font-semibold ${CROWD[level]}`}>{level === "FULL" ? "Full" : level[0] + level.slice(1).toLowerCase()}</span>;

export const STATUS_COLOR: Record<string, string> = {
  RECEIVED: "bg-blue-100 text-blue-800", PREPARING: "bg-orange-100 text-orange-800", READY: "bg-green-100 text-green-800", COLLECTED: "bg-stone-200 text-stone-700",
};
export const StatusBadge = ({ status }: { status: string }) => <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_COLOR[status]}`}>{status[0] + status.slice(1).toLowerCase()}</span>;

const STEPS = ["RECEIVED", "PREPARING", "READY", "COLLECTED"];
export function StatusStepper({ status }: { status: string }) {
  const at = STEPS.indexOf(status);
  return (
    <ol className="flex items-center gap-1 text-xs">
      {STEPS.map((s, i) => (
        <li key={s} className={`flex-1 rounded px-1 py-2 text-center font-semibold ${i <= at ? "bg-brand text-white" : "bg-stone-200 text-stone-500"}`}>{s[0] + s.slice(1).toLowerCase()}</li>
      ))}
    </ol>
  );
}
