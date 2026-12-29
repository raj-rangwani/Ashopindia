"use client";

import { ArrowDownUp, CheckCircle2, ChevronRight, History, Layers, MapPin, MessageCircle, PackageSearch, Pencil, Phone, Plus, ShoppingBag, Sparkle, Trophy, Truck, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { initials, whatsapp } from "@/components/erp/contact";
import { CustomerWindow } from "@/components/erp/customer-window";
import { ClearFilters } from "@/components/erp/filters";
import { ListBox, ListTabs } from "@/components/erp/list-box";
import { Pager, SearchBox, useUrlQuery } from "@/components/erp/list-controls";
import { PageHero } from "@/components/erp/page-hero";
import { compactMoney, day, qty } from "@/lib/format";
import type { SupplierQuery, supplierList } from "@/lib/lists";

type List = ReturnType<typeof supplierList>;
type Row = List["rows"][number];
const TABS = [["", "All suppliers", Layers], ["waiting", "Delivery pending", Truck], ["none", "Nothing bought yet", Sparkle]] as const;

/** One supplier: who and how to reach them on the navy edge, what we buy from them beside it. */
function SupplierCard({ p, onSaved }: { p: Row; onSaved: (name: string) => void }) {
  const round = "flex size-8 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-mustard hover:text-ink";
  return (
    <li data-supplier className="ticket lift group flex">
      <div className="grad-navy weave relative flex w-14 shrink-0 flex-col items-center gap-1.5 py-3">
        <span className="grad-gold mb-1 flex size-10 items-center justify-center rounded-xl text-sm font-extrabold">{initials(p.name)}</span>
        <span className="mt-auto" />
        {p.phone && <a href={`tel:${p.phone.replace(/\s/g, "")}`} aria-label={`Call ${p.name}`} title={p.phone} className={round}><Phone size={15} /></a>}
        {p.phone && <a href={whatsapp(p.phone)} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${p.name}`} title="WhatsApp" className={round}><MessageCircle size={15} /></a>}
        <CustomerWindow kind="supplier" customer={p} label={`Edit ${p.name}`} className={round} onSaved={onSaved}><Pencil size={14} /></CustomerWindow>
        <span aria-hidden className="absolute inset-y-3 right-1 border-r-2 border-dashed border-mustard/50" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={`/erp/suppliers/${p.id}`} prefetch={false} className="block font-display text-base leading-tight font-semibold underline-offset-4 hover:underline">{p.name}</Link>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500"><MapPin size={12} className="shrink-0 text-mustard" /><span className="truncate">{[p.city, p.state].filter((v, n, all) => v && all.indexOf(v) === n).join(", ")}{p.contact && ` · ${p.contact}`}</span></p>
          </div>
          {p.top && <span className="grad-gold inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[0.68rem] font-extrabold"><Trophy size={12} /> Most bought</span>}
        </div>

        <div className="rounded-xl border border-teal/12 bg-gradient-to-br from-teal-soft to-white px-3 py-2">
          <div className="flex items-end justify-between gap-3">
            <p><span className="block text-lg leading-none font-extrabold tabular-nums">{compactMoney(p.spend)}</span><span className="mt-1 block text-[0.68rem] leading-tight font-bold text-slate-500">bought, before GST</span></p>
            <p className="text-right text-xs text-slate-500"><strong className="block text-sm text-ink">{p.orders} order{p.orders === 1 ? "" : "s"}</strong>{p.last ? `last ${day(p.last)}` : "none so far"}</p>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white shadow-inner"><span className="block h-full rounded-full bg-gradient-to-r from-[#e9c33a] to-[#bd9306]" style={{ width: `${p.share}%` }} /></div>
          <p className="mt-1 text-[0.68rem] font-semibold text-slate-500">{p.share < 1 && p.spend > 0 ? "Under 1" : Math.round(p.share)}% of all our buying</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {p.bought.map((m) => <span key={m} className="rounded-full border border-[#17233a]/12 bg-white px-2.5 py-1 text-[0.7rem] font-bold text-slate-600">{m}</span>)}
          {p.more > 0 && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[0.7rem] font-bold text-slate-500">+{p.more} more</span>}
          {!p.bought.length && <span className="text-xs text-slate-500">Nothing bought yet.</span>}
        </div>
        {p.gstin && <p className="text-[0.68rem] font-bold tracking-wider text-slate-500">GSTIN {p.gstin}</p>}

        <div className="mt-auto space-y-2">
          {p.waiting > 0 && (
            <Link href={`/erp/purchases?status=ordered&supplier=${encodeURIComponent(p.name)}`} prefetch={false} className="flex items-center gap-2 rounded-lg bg-mustard-soft/60 px-2.5 py-1 text-[0.7rem] font-extrabold hover:bg-mustard-soft">
              <Truck size={15} /> {p.waiting} deliver{p.waiting === 1 ? "y" : "ies"} awaited <ChevronRight size={14} className="ml-auto" />
            </Link>
          )}
          <div className="flex gap-2 border-t border-dashed border-slate-200 pt-2">
            <Link href={`/erp/purchases/new?supplier=${p.id}`} prefetch={false} className="btn-gold flex-auto !px-3 !py-1.5 !text-xs whitespace-nowrap"><ShoppingBag size={15} className="shrink-0" /> Buy<span className="-ml-1 hidden sm:inline">Material</span></Link>
            <Link href={`/erp/suppliers/${p.id}`} prefetch={false} className="btn flex-auto border border-[#17233a]/15 bg-white !px-3 !py-1.5 !text-xs hover:border-ink"><History size={15} className="text-teal" /> History</Link>
          </div>
        </div>
      </div>
    </li>
  );
}

export function SupplierList({ list, query }: { list: List; query: SupplierQuery }) {
  const { set, pending } = useUrlQuery<SupplierQuery>(query);
  const [saved, setSaved] = useState("");
  /** A new supplier may belong on a later page, so show them by searching for the name. */
  const showNew = (name: string) => { setSaved(name); set({ q: name, show: "" }); };

  return (
    <div className="space-y-4">
      <PageHero
        eyebrow="Purchase" title="Suppliers" photo="/images/denim-tag.jpg"
        stats={[{ label: "Suppliers", value: list.stats.suppliers }, { label: "Delivery pending", value: list.stats.waiting, alert: list.stats.waiting > 0 }, { label: "Ordered this month", value: compactMoney(list.stats.month) }]}
        action={<CustomerWindow kind="supplier" label="Add Supplier" className="btn-gold" onSaved={showNew}><UserPlus size={16} /> Add Supplier</CustomerWindow>}
      />
      {saved && <p role="status" className="flex items-center gap-2 rounded-2xl border border-mustard/50 bg-mustard-soft/60 px-4 py-2.5 text-sm font-bold"><CheckCircle2 size={17} /> {saved} is saved.</p>}

      <ListBox
        label="Find a supplier" title="Suppliers" count={qty(list.found)} note="Tap a name to see everything bought from them"
        search={
          <>
            <div className="flex flex-wrap items-stretch gap-2.5">
              <SearchBox big value={query.q} onSearch={(q) => { setSaved(""); set({ q }); }} placeholder="Search name, city, phone or material" label="Search suppliers" />
              <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3 pt-1.5 pb-1 hover:border-teal/40 sm:w-60">
                <ArrowDownUp size={16} className="shrink-0 text-teal" />
                <span className="flex-1">
                  <span className="block text-[0.6rem] font-extrabold tracking-[0.14em] text-slate-400 uppercase">Sort by</span>
                  <select value={query.sort || "name"} onChange={(e) => set({ sort: e.target.value === "name" ? "" : e.target.value })} className="w-full cursor-pointer bg-transparent text-sm font-extrabold outline-none">
                    <option value="name">Name A to Z</option><option value="spend">Most bought first</option><option value="last">Latest order first</option>
                  </select>
                </span>
              </label>
              <ClearFilters count={query.q ? 1 : 0} onClear={() => { setSaved(""); set({ q: "" }); }} />
            </div>
            <ListTabs tabs={TABS} value={query.show} counts={list.counts} onChange={(show) => set({ show })} />
          </>
        }
      >
        <ul className={`grid grid-cols-1 gap-3 transition-opacity md:grid-cols-2 xl:grid-cols-3 ${pending ? "opacity-60" : ""}`}>
          {list.rows.map((p) => <SupplierCard key={p.id} p={p} onSaved={setSaved} />)}
        </ul>
        {!list.rows.length && (
          <div className="rounded-3xl border-2 border-dashed border-slate-300 p-10 text-center">
            <PackageSearch size={34} className="mx-auto text-teal" />
            <p className="mt-2 text-sm font-semibold text-slate-500">No suppliers found.</p>
            <CustomerWindow kind="supplier" label="Add a new supplier" className="mt-3 inline-flex items-center gap-1.5 text-sm font-extrabold underline" onSaved={showNew}><Plus size={14} /> Add a supplier</CustomerWindow>
          </div>
        )}
        <Pager page={list.page} pages={list.pages} onPage={(page) => set({ page })} />
      </ListBox>
    </div>
  );
}
