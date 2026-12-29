"use client";

import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { ClearFilters, FilterSelect } from "@/components/erp/filters";
import { Pager, SearchBox, useUrlQuery } from "@/components/erp/list-controls";
import { PageHero } from "@/components/erp/page-hero";
import { ProductPhoto } from "@/components/erp/product-photo";
import { LOCATIONS } from "@/lib/constants";
import { qty, when } from "@/lib/format";
import type { StockQuery, stockHistory } from "@/lib/lists";

export function History({ list, query }: { list: ReturnType<typeof stockHistory>; query: StockQuery }) {
  const { set, pending } = useUrlQuery<StockQuery>(query);
  const filters = [query.q, query.item, query.place, query.reason, query.from, query.to].filter(Boolean).length;
  const pairs = (values: string[]) => values.map((v) => [v, v] as const);
  const date = (label: string, key: "from" | "to") => (
    <label className={`min-w-36 flex-1 rounded-2xl border px-3 pt-1.5 pb-1 ${query[key] ? "border-mustard bg-mustard-soft/50" : "border-slate-200 bg-white"}`}>
      <span className="block text-[0.6rem] font-extrabold tracking-[0.14em] text-slate-400 uppercase">{label}</span>
      <input type="date" value={query[key]} onChange={(e) => set({ [key]: e.target.value })} className="w-full bg-transparent text-sm font-extrabold outline-none" />
    </label>
  );

  return (
    <div className="space-y-4">
      <PageHero
        eyebrow="Stock" title="Stock History" photo="/images/black-tags.jpg"
        stats={[{ label: "Entries", value: qty(list.found) }, { label: "Times stock came in", value: qty(list.came) }, { label: "Times stock went out", value: qty(list.went) }]}
      />

      <div className="panel space-y-2.5 rounded-3xl p-3">
        <div className="flex"><SearchBox value={query.q} onSearch={(q) => set({ q })} placeholder="Search product, code or reference" label="Search stock history" /></div>
        <div className="flex flex-wrap gap-2.5">
          <FilterSelect label="Product" value={query.item} onChange={(item) => set({ item })} all="All products" options={pairs(list.choices.items)} />
          <FilterSelect label="Place" value={query.place} onChange={(place) => set({ place })} all="Both places" options={Object.entries(LOCATIONS)} />
          <FilterSelect label="Reason" value={query.reason} onChange={(reason) => set({ reason })} all="Every reason" options={pairs(list.choices.reasons)} />
          {date("From", "from")}
          {date("To", "to")}
          <ClearFilters count={filters} onClear={() => set({ q: "", item: "", place: "", reason: "", from: "", to: "" })} />
        </div>
      </div>

      <div data-list className={`panel overflow-hidden rounded-3xl transition-opacity ${pending ? "opacity-60" : ""}`}>
        <div className="grad-navy hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_8rem_7rem_10rem] gap-4 px-4 py-3 text-[0.65rem] font-extrabold tracking-[0.14em] uppercase lg:grid">
          <span>Product</span><span>What happened</span><span>Place</span><span className="text-right">Change</span><span className="text-right">When</span>
        </div>
        <ul className="divide-y divide-slate-100">
          {list.rows.map((m) => {
            const up = m.qty > 0;
            return (
              <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_8rem_7rem_10rem]">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="denim relative size-11 shrink-0 overflow-hidden rounded-xl"><ProductPhoto photo={m.photo} category={m.category} sizes="44px" /></span>
                  <span className="truncate text-sm font-extrabold">{m.name}</span>
                </span>
                <span className="order-3 text-sm lg:order-none">
                  <span className="font-bold">{m.reason}</span>
                  <span className="block text-xs text-slate-400">{[m.ref, m.by].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="hidden text-xs font-bold text-slate-500 lg:block">{LOCATIONS[m.place]}</span>
                <span className={`flex items-center justify-end gap-1 text-base font-extrabold tabular-nums ${up ? "text-teal" : "text-rust"}`}>
                  {up ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}{up ? "+" : ""}{qty(m.qty)}<span className="text-xs font-bold text-slate-400">{m.unit}</span>
                </span>
                <span className="order-4 text-right text-xs text-slate-400 lg:order-none">{when(m.at)}</span>
              </li>
            );
          })}
        </ul>
        {!list.rows.length && <p className="p-10 text-center text-sm text-slate-400">No stock entries match.</p>}
      </div>
      <Pager page={list.page} pages={list.pages} onPage={(page) => set({ page })} />
    </div>
  );
}
