"use client";

import { FilterX } from "lucide-react";

/** A labelled drop-down. It turns gold while it is narrowing the list. */
export function FilterSelect({ label, value, onChange, all, options }: {
  label: string; value: string; onChange: (value: string) => void; all: string; options: (readonly [string, string])[];
}) {
  return (
    <label className={`min-w-36 flex-1 cursor-pointer rounded-2xl border px-3 pt-1.5 pb-1 transition ${value ? "border-mustard bg-mustard-soft/50 shadow-md shadow-mustard/20" : "border-slate-200 bg-white hover:border-teal/40"}`}>
      <span className="block text-[0.6rem] font-extrabold tracking-[0.14em] text-slate-400 uppercase">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full cursor-pointer bg-transparent text-sm font-extrabold outline-none">
        <option value="">{all}</option>
        {options.map(([option, text]) => <option key={option} value={option}>{text}</option>)}
      </select>
    </label>
  );
}

export function ClearFilters({ count, onClear }: { count: number; onClear: () => void }) {
  if (!count) return null;
  return (
    <button type="button" onClick={onClear} className="inline-flex items-center gap-1.5 self-stretch rounded-2xl border border-dashed border-slate-300 px-4 py-2 text-sm font-extrabold whitespace-nowrap text-slate-500 hover:border-ink hover:text-ink">
      <FilterX size={15} /> Clear {count} filter{count === 1 ? "" : "s"}
    </button>
  );
}

/** Sorted, without repeats or blanks, ready for FilterSelect. */
export const choices = (values: string[]) => [...new Set(values.filter(Boolean))].sort().map((v) => [v, v] as const);
