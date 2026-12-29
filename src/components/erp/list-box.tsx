import type { LucideIcon } from "lucide-react";

/** A list screen in one box: the search and filters in the first inner box, the cards in the second. */
export function ListBox({ label, search, title, count, note, children }: {
  label: string; search: React.ReactNode; title: string; count: string; note?: string; children: React.ReactNode;
}) {
  return (
    <section className="panel space-y-3 !rounded-[2rem] p-2.5 sm:space-y-4 sm:p-4">
      <div role="search" aria-label={label} className="well space-y-3 p-3 sm:p-4">{search}</div>
      <div data-list className="well scroll-mt-20 space-y-4 p-2.5 sm:p-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
          <span aria-hidden className="h-5 w-1.5 rounded-full bg-mustard" />
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs font-extrabold text-mustard tabular-nums">{count}</span>
          {note && <span className="text-xs font-semibold text-slate-500 sm:ml-auto">{note}</span>}
        </div>
        {children}
      </div>
    </section>
  );
}

/** Equal buttons across the search box, each with how many records it would show. */
export function ListTabs<K extends string>({ tabs, value, counts, onChange }: {
  tabs: readonly (readonly [K, string, LucideIcon])[]; value: string; counts: Record<K, number>; onChange: (key: K) => void;
}) {
  return (
    <div className={`grid grid-cols-2 gap-2 ${tabs.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-4"}`}>
      {tabs.map(([key, label, Icon], n) => {
        const on = value === key;
        return (
          <button key={label} type="button" aria-pressed={on} onClick={() => onChange(key)}
            className={`flex min-w-0 items-center gap-2.5 rounded-2xl p-2 pr-3 text-left text-[0.8125rem] font-extrabold transition ${n === 2 && tabs.length === 3 ? "col-span-2 sm:col-span-1" : ""} ${on ? "grad-navy" : "border border-[#17233a]/10 bg-white text-slate-600 hover:border-mustard hover:text-ink"}`}>
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${on ? "grad-gold" : "bg-teal-soft text-teal"}`}><Icon size={16} /></span>
            <span className="min-w-0 flex-1 leading-tight">{label}</span>
            <span className={`text-lg tabular-nums ${on ? "text-mustard" : "text-ink"}`}>{counts[key]}</span>
          </button>
        );
      })}
    </div>
  );
}
