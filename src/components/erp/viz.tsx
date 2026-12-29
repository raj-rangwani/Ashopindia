"use client";

/**
 * The charts. Colours are checked for colour-blind readers, and every value is also written out,
 * so nothing has to be read from colour alone.
 */
import { compactMoney, money, qty } from "@/lib/format";

export type Format = "money" | "number";
const exact = (value: number, format: Format) => (format === "money" ? money(value) : qty(value));

export type Series = { name: string; color: string; values: number[] };

export type Slice = { label: string; value: number; color: string };

/** A ranking: one colour, each bar with its figure written beside it. */
export function Ranking({ data, format, empty = "Nothing in these dates." }: { data: { label: string; value: number; note?: string }[]; format: Format; empty?: string }) {
  const best = Math.max(1, ...data.map((d) => d.value));
  if (!data.length) return <p className="py-6 text-center text-sm text-slate-400">{empty}</p>;
  return (
    <ol className="space-y-3">
      {data.map((d, i) => (
        <li key={d.label} title={`${d.label}: ${exact(d.value, format)}`} className="flex items-center gap-3">
          <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[0.65rem] font-extrabold ${i === 0 ? "bg-mustard text-ink" : "bg-slate-100 text-slate-500"}`}>{i + 1}</span>
          <span className="min-w-0 flex-1">
            <span className="flex justify-between gap-3 text-sm">
              <span className="truncate font-bold">{d.label}</span>
              <span className="shrink-0 font-extrabold tabular-nums">{format === "money" ? compactMoney(d.value) : qty(d.value)}</span>
            </span>
            <span className="mt-1 block h-2 rounded-full bg-slate-100"><span className="block h-full rounded-full bg-[#2c56b0]" style={{ width: `${(d.value / best) * 100}%` }} /></span>
            {d.note && <span className="mt-0.5 block text-[0.68rem] text-slate-400">{d.note}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
