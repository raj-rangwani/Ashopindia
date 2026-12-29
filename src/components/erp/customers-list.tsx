"use client";

import { CheckCircle2, ChevronRight, MessageCircle, Pencil, Phone, Plus, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { compactMoney, day, money, qty } from "@/lib/format";
import type { customerList, CustomerQuery } from "@/lib/lists";
import { initials, whatsapp } from "./contact";
import { CustomerWindow } from "./customer-window";
import { ClearFilters, FilterSelect } from "./filters";
import { Pager, SearchBox, useUrlQuery } from "./list-controls";
import { PageHero } from "./page-hero";

const COLUMNS = "xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_7rem_6rem_9rem_7rem_9.5rem]";
const asOptions = (values: string[]) => values.map((v) => [v, v] as const);

export function CustomersList({ list, query, title, canEdit }: { list: ReturnType<typeof customerList>; query: CustomerQuery; title: string; canEdit: boolean }) {
  const { set, pending } = useUrlQuery(query);
  const [saved, setSaved] = useState("");
  const added = list.rows.find((c) => c.name.toLowerCase() === saved.toLowerCase());
  const active = [query.q.trim(), query.show, query.city, query.state].filter(Boolean).length;
  /** A new customer may belong on a later page, so show them by searching for the name. */
  const showNew = (name: string) => { setSaved(name); set({ q: name, show: "", city: "", state: "" }); };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Sales" title={title} photo="/images/denim-tag.jpg"
        action={<CustomerWindow onSaved={showNew} label="Add Customer" className="grad-gold lift shine flex items-center gap-2 rounded-full px-5 py-3 text-sm font-extrabold"><UserPlus size={17} /> Add Customer</CustomerWindow>}
        stats={[
          { label: "Customers", value: qty(list.stats.customers) },
          { label: "Bought this month", value: qty(list.stats.month) },
          { label: "Total sales with GST", value: compactMoney(list.stats.sales) },
          { label: "No sale yet", value: qty(list.stats.none) },
        ]}
      />

      {added && (
        <p role="status" className="panel flex flex-wrap items-center gap-3 !border-mustard px-4 py-3 text-sm font-extrabold">
          <CheckCircle2 size={18} className="text-teal" /> {added.name} is saved.
          <Link href={`/erp/sale?customer=${added.id}`} className="grad-gold lift ml-auto inline-flex items-center gap-1.5 rounded-full px-4 py-2"><Plus size={14} /> New Sale</Link>
          <Link href={`/erp/customers/${added.id}`} className="grad-navy lift rounded-full px-4 py-2">Open history</Link>
        </p>
      )}

      <div className="panel space-y-3 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox value={query.q} onSearch={(q) => set({ q })} placeholder="Name, phone, city or GSTIN" label="Search customers" />
          {([["", "All", list.chips.all], ["month", "Bought this month", list.chips.month], ["none", "No sale yet", list.chips.none]] as const).map(([value, label, n]) => (
            <button key={value} onClick={() => set({ show: value })} aria-pressed={query.show === value} className={`lift inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-extrabold ${query.show === value ? "grad-navy" : "border border-slate-200 bg-white"}`}>
              {label}<span className={`rounded-full px-1.5 text-xs ${query.show === value ? "bg-mustard text-ink" : "bg-slate-100"}`}>{qty(n)}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <FilterSelect label="City" value={query.city} onChange={(city) => set({ city })} all="All cities" options={asOptions(list.cities)} />
          <FilterSelect label="State" value={query.state} onChange={(state) => set({ state })} all="All states" options={asOptions(list.states)} />
          <label className="min-w-36 flex-1 cursor-pointer rounded-2xl border border-slate-200 bg-white px-3 pt-1.5 pb-1">
            <span className="block text-[0.6rem] font-extrabold tracking-[0.14em] text-slate-400 uppercase">Sort by</span>
            <select value={query.sort} onChange={(e) => set({ sort: e.target.value })} className="w-full cursor-pointer bg-transparent text-sm font-extrabold outline-none">
              <option value="name">Name A to Z</option><option value="total">Biggest buyers first</option><option value="last">Latest sale first</option>
            </select>
          </label>
          <ClearFilters count={active} onClear={() => set({ q: "", show: "", city: "", state: "" })} />
        </div>
      </div>

      <p data-list className="scroll-mt-20 px-1 text-sm text-slate-500">Showing <strong className="text-ink">{qty(list.found)}</strong> of {qty(list.stats.customers)} customers. Tap a customer to see their orders and stock sales.</p>

      {!list.rows.length && <p className="panel p-10 text-center text-sm text-slate-400">No customer matches.</p>}

      {list.rows.length > 0 && (
        <div className={`panel overflow-hidden transition-opacity ${pending ? "opacity-60" : ""}`}>
          <div className={`grad-navy hidden gap-3 border-b-2 border-mustard px-4 py-3.5 text-[0.68rem] font-extrabold tracking-[0.12em] uppercase xl:grid ${COLUMNS}`}>
            <span className="pl-1">Customer</span><span>City</span><span>Sales</span><span className="text-right">Pieces</span><span className="text-right">Total with GST</span><span>Last sale</span><span />
          </div>
          <ul className="divide-y divide-slate-100">
            {list.rows.map((c) => (
              <li key={c.id} className={`group relative grid grid-cols-2 items-center gap-3 border-l-4 px-4 py-3.5 transition hover:bg-gradient-to-r hover:from-mustard-soft/45 hover:to-transparent ${COLUMNS} ${c.id === added?.id ? "border-l-mustard bg-mustard-soft/50" : "border-l-transparent hover:border-l-ink"}`}>
                {/* The whole row opens the history; the buttons sit above this link. */}
                <Link href={`/erp/customers/${c.id}`} prefetch={false} aria-label={`History of ${c.name}`} className="absolute inset-0" />
                <span className="col-span-2 flex min-w-0 items-center gap-3 xl:col-span-1">
                  <span className="grad-navy flex size-12 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold !text-mustard">{initials(c.name)}</span>
                  <span className="min-w-0"><span className="block truncate font-extrabold group-hover:text-teal">{c.name}</span><span className="block truncate text-xs text-slate-400">{[c.contact, c.phone].filter(Boolean).join(" · ") || "No phone saved"}</span></span>
                </span>
                <span className="text-sm font-bold">{c.city || "-"}<span className="block text-xs font-normal text-slate-400">{c.state}</span></span>
                <span className="text-sm font-bold">{c.orders} order{c.orders === 1 ? "" : "s"}<span className="block text-xs font-normal text-slate-400">{c.stockSales} from stock</span></span>
                <span className="text-sm font-bold tabular-nums xl:text-right">{qty(c.pieces)}</span>
                <span className="text-sm font-extrabold tabular-nums xl:text-right">{money(c.total)}</span>
                <span className="text-sm font-bold whitespace-nowrap">{c.last ? day(c.last) : <span className="text-slate-400">No sale yet</span>}</span>
                <span className="relative z-10 flex items-center justify-end gap-1.5">
                  {c.phone && <a href={`tel:${c.phone}`} aria-label={`Call ${c.name}`} title="Call" className="lift rounded-full border border-slate-200 bg-white p-2 text-teal"><Phone size={15} /></a>}
                  {c.phone && <a href={whatsapp(c.phone)} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${c.name}`} title="WhatsApp" className="lift rounded-full border border-slate-200 bg-white p-2 text-teal"><MessageCircle size={15} /></a>}
                  {canEdit && <CustomerWindow customer={c} onSaved={setSaved} label={`Edit ${c.name}`} className="lift rounded-full border border-slate-200 bg-white p-2 text-teal"><Pencil size={15} /></CustomerWindow>}
                  <ChevronRight size={18} className="text-slate-300 transition group-hover:translate-x-1 group-hover:text-mustard" />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Pager page={list.page} pages={list.pages} onPage={(page) => set({ page })} />
    </div>
  );
}
