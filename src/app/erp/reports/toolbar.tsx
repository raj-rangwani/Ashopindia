"use client";

import { ChartPie, Download, Table2 } from "lucide-react";
import { ClearFilters, FilterSelect } from "@/components/erp/filters";
import { useUrlQuery } from "@/components/erp/list-controls";
import { PrintButton } from "@/components/erp/print-button";
import { CATEGORIES } from "@/lib/constants";
import { RANGES, type ReportQuery } from "@/lib/reports";

type Query = ReportQuery & { view: string; page: number };
const FILES = [["orders", "Customer orders"], ["invoices", "Bills"], ["purchases", "Purchases"], ["stock", "Stock"], ["production", "Production entries"]];

/** Which dates and which records the report covers. Everything is kept in the address. */
export function Toolbar({ query, from, to, customers, people, rows, children }: {
  query: Query; from: string; to: string; customers: string[]; people: string[]; rows: (string | number)[][]; children: React.ReactNode;
}) {
  const { set, pending } = useUrlQuery<Query>(query);
  const pairs = (values: string[]) => values.map((v) => [v, v] as const);
  const filters = [query.customer, query.category, query.by].filter(Boolean).length;
  const chip = (on: boolean) => `rounded-xl px-3.5 py-2 text-xs font-extrabold whitespace-nowrap ${on ? "grad-navy shadow-md" : "text-slate-500 hover:text-ink"}`;

  /** The table on screen as a file Excel opens. */
  const download = () => {
    const cell = (v: string | number) => {
      const text = String(v);
      // A leading =, +, - or @ would be read by Excel as a formula.
      return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
    };
    const file = new Blob(["﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: `report-${from}-to-${to}.csv` });
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <>
      <div className="panel no-print space-y-4 rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2.5">
            <div className="flex max-w-full overflow-x-auto rounded-2xl bg-slate-100 p-1">
              {[...RANGES, ["custom", "Pick dates"]].map(([key, label]) => (
                <button key={key} type="button" aria-pressed={query.range === key} className={chip(query.range === key)}
                  onClick={() => set(key === "custom" ? { range: key, from, to } : { range: key, from: "", to: "" })}>
                  {label}
                </button>
              ))}
            </div>
            {query.range === "custom" && (
              <div className="flex items-center gap-2 text-sm">
                <input type="date" aria-label="From date" value={query.from} max={query.to} onChange={(e) => set({ from: e.target.value })} className="input !w-auto" />
                <span className="text-slate-400">to</span>
                <input type="date" aria-label="To date" value={query.to} min={query.from} onChange={(e) => set({ to: e.target.value })} className="input !w-auto" />
              </div>
            )}
          </div>
          <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2">
            <div className="flex rounded-2xl bg-slate-100 p-1">
              {([["", "Charts", ChartPie], ["table", "Table", Table2]] as const).map(([key, label, Icon]) => (
                <button key={label} type="button" aria-pressed={query.view === key} onClick={() => set({ view: key })} className={`flex items-center gap-1.5 ${chip(query.view === key)}`}>
                  <Icon size={14} /> {label}
                </button>
              ))}
            </div>
            <button type="button" onClick={download} className="b-ghost !rounded-xl !py-2.5"><Download size={14} /> Excel</button>
            <PrintButton className="b-primary !rounded-xl !py-2.5">Print / PDF</PrintButton>
          </div>
        </div>

        <div className="flex flex-wrap items-stretch gap-3 border-t border-slate-100 pt-3.5">
          {customers.length > 0 && <FilterSelect label="Customer" value={query.customer} onChange={(customer) => set({ customer })} all="All customers" options={pairs(customers)} />}
          <FilterSelect label="Product type" value={query.category} onChange={(category) => set({ category })} all="All products" options={pairs([...CATEGORIES])} />
          <FilterSelect label="Sales person" value={query.by} onChange={(by) => set({ by })} all="Everyone" options={pairs(people)} />
          <ClearFilters count={filters} onClear={() => set({ customer: "", category: "", by: "" })} />
        </div>

        <details className="border-t border-slate-100 pt-3 text-xs">
          <summary className="cursor-pointer font-extrabold text-teal">Download full records</summary>
          <p className="mt-2.5 flex flex-wrap gap-2">{FILES.map(([type, label]) => <a key={type} href={`/api/export/${type}`} className="b-ghost">{label}</a>)}</p>
        </details>
      </div>
      <div className={`space-y-6 transition-opacity lg:space-y-8 ${pending ? "opacity-60" : ""}`}>{children}</div>
    </>
  );
}
