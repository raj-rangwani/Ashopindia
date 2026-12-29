import { money } from "@/lib/format";
import { Grid } from "./grid";

export function Title({ children, note, action }: { children: React.ReactNode; note?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-3">
      <div>
        <h1 className="text-xl font-extrabold">{children}</h1>
        {note && <p className="mt-0.5 text-xs text-slate-500">{note}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ title, children, className = "", action }: { title?: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Table({ head, numeric = [], children, empty }: { head: string[]; numeric?: number[]; children: React.ReactNode; empty?: boolean }) {
  if (empty) return <p className="py-6 text-center text-sm text-black/45">Nothing here yet.</p>;
  return <Grid head={head} numeric={numeric}>{children}</Grid>;
}

const TONES: Record<string, string> = {
  new: "bg-sand text-ink", ordered: "bg-sand text-ink", queued: "bg-sand text-ink",
  in_production: "bg-mustard-soft text-ink", sending: "bg-mustard-soft text-ink",
  ready: "bg-mustard text-ink", received: "bg-teal-soft text-teal", done: "bg-teal-soft text-teal", billed: "bg-ink text-white", sold: "bg-ink text-white",
  failed: "bg-rust/12 text-rust", check: "bg-rust/12 text-rust", cancelled: "bg-black/5 text-black/40", urgent: "bg-rust text-white",
};
const LABELS: Record<string, string> = {
  new: "Not started", in_production: "In production", ready: "Ready to bill", billed: "Bill made", sold: "Sold", cancelled: "Cancelled",
  ordered: "Material awaited", received: "Material received", queued: "Waiting for Tally", sending: "Sending to Tally", done: "Saved in Tally",
  failed: "Tally rejected", check: "Check in Tally", urgent: "Urgent",
};

export const Badge = ({ status }: { status: string }) => (
  <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-[0.7rem] font-bold ${TONES[status] ?? "bg-sand"}`}>{LABELS[status] ?? status}</span>
);

export function Stat({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="card">
      <p className="text-xs font-bold text-black/50">{label}</p>
      <p className="mt-0.5 text-2xl font-extrabold tabular-nums">{value}</p>
      {note && <p className="mt-1 text-xs text-black/50">{note}</p>}
    </div>
  );
}

/** Single-series horizontal bars with the value written beside each one. */
export function Bars({ data, format = money }: { data: { label: string; value: number }[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (!data.length) return <p className="py-6 text-center text-sm text-black/45">Nothing here yet.</p>;
  return (
    <ul className="space-y-2.5">
      {data.map((d) => (
        <li key={d.label} title={`${d.label}: ${format(d.value)}`} className="grid grid-cols-[minmax(0,10.5rem)_1fr_auto] items-center gap-3 text-sm hover:[&_i]:bg-ink">
          <span className="truncate text-black/60">{d.label}</span>
          <span className="h-3"><i className="block h-full rounded-r bg-teal transition-colors" style={{ width: `${(d.value / max) * 100}%` }} /></span>
          <span className="tabular-nums font-semibold">{format(d.value)}</span>
        </li>
      ))}
    </ul>
  );
}
