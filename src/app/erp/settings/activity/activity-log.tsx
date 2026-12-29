"use client";

import { Download, Printer, Search } from "lucide-react";
import { useRouter } from "next/navigation";

type Row = { id: number; when: string; who: string; area: string; what: string };

export function ActivityLog({ rows, download, total, query, people, areas }: {
  rows: Row[]; download: Row[]; total: number; query: { q: string; who: string; area: string }; people: string[][]; areas: string[][];
}) {
  const router = useRouter();
  const go = (change: Partial<typeof query>) => {
    const next = new URLSearchParams(Object.entries({ ...query, ...change }).filter(([, v]) => v));
    router.replace(`/erp/settings/activity?${next}`, { scroll: false });
  };
  // A cell that starts like a formula is written as plain text, so a spreadsheet never runs it.
  const cell = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`;
  const excel = () => {
    const lines = [["When", "Who", "Area", "What happened"], ...download.map((r) => [r.when, r.who, r.area, r.what])];
    const url = URL.createObjectURL(new Blob(["﻿" + lines.map((l) => l.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "activity-log.csv" }).click();
    URL.revokeObjectURL(url);
  };
  const select = (label: string, value: string, key: "who" | "area", all: string, options: string[][]) => (
    <select aria-label={label} value={value} onChange={(e) => go({ [key]: e.target.value })} className="input !w-auto !rounded-xl !py-2.5">
      <option value="">{all}</option>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
  return (
    <section className="panel space-y-4 rounded-3xl p-4 sm:p-5">
      <div className="well flex flex-wrap items-center gap-2.5 rounded-2xl p-3 print:hidden">
        <form className="relative min-w-52 flex-1" onSubmit={(e) => { e.preventDefault(); go({ q: String(new FormData(e.currentTarget).get("q") ?? "") }); }}>
          <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={query.q} placeholder="Search and press Enter" aria-label="Search activity" className="input !rounded-xl !py-2.5 !pl-9" />
        </form>
        {select("User", query.who, "who", "All users", people)}
        {select("Area", query.area, "area", "All areas", areas)}
        <button type="button" onClick={excel} disabled={!download.length} className="b-ghost !rounded-xl !py-2.5"><Download size={14} /> Excel</button>
        <button type="button" onClick={() => window.print()} className="b-primary !rounded-xl !py-2.5"><Printer size={14} /> Print / PDF</button>
      </div>
      <p className="text-xs font-bold text-slate-500">{total > rows.length ? `Newest ${rows.length} of ${total} entries. Excel has ${download.length}.` : `${total} entries`}</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead><tr className="border-b-2 border-ink text-xs">{["When", "Who", "Area", "What happened"].map((h) => <th key={h} className="py-2 pr-3 font-extrabold">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-slate-100 align-top">
                <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">{r.when}</td>
                <td className="py-2.5 pr-3 font-bold whitespace-nowrap">{r.who}</td>
                <td className="py-2.5 pr-3"><span className="rounded-full bg-teal-soft px-2.5 py-1 text-[0.65rem] font-extrabold whitespace-nowrap text-teal">{r.area}</span></td>
                <td className="py-2.5">{r.what}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p className="py-8 text-center text-sm text-slate-400">No activity matches.</p>}
    </section>
  );
}
