"use client";

import { Plus, Printer } from "lucide-react";
import Link from "next/link";
import { compactMoney, day, money, qty } from "@/lib/format";
import type { salesList, SalesQuery } from "@/lib/lists";
import { ClearFilters, FilterSelect } from "./filters";
import { Pager, SearchBox, useUrlQuery } from "./list-controls";
import { PageHero } from "./page-hero";
import { ProductPhoto } from "./product-photo";
import { Badge } from "./ui";

const KINDS = [["", "All sales"], ["order", "Orders"], ["stock", "Stock sales"]] as const;
const COLUMNS = "xl:grid-cols-[8rem_minmax(0,1.2fr)_minmax(0,1.5fr)_8rem_9rem_minmax(8rem,auto)]";
const BLANK = { q: "", kind: "", customer: "", category: "", by: "", status: "", from: "", to: "" };
const asOptions = (values: string[]) => values.map((v) => [v, v] as const);

type List = ReturnType<typeof salesList>;

export function SalesHistory({ list, query, now, weekAgo, highlight, ownOnly }: { list: List; query: SalesQuery; now: string; weekAgo: string; highlight: string; ownOnly: boolean }) {
  const { set, pending } = useUrlQuery(query);
  const monthStart = `${now.slice(0, 7)}-01`;
  const active = [query.customer, query.category, query.by, query.status, query.from || query.to, query.kind, query.q.trim()].filter(Boolean).length;
  const statuses = [["new", "Not started"], ["in_production", "Being made"], ["ready", "Ready to bill"], ["billed", "Bill made"], ["sold", "Sold from stock"], ["cancelled", "Cancelled"]] as const;

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Sales" title="Sales History" photo="/images/buttons.jpg"
        action={<Link href="/erp/sale" className="grad-gold lift shine flex items-center gap-2 rounded-full px-5 py-3 text-sm font-extrabold"><Plus size={16} /> New Sale</Link>}
        stats={[
          { label: "Sold today", value: compactMoney(list.stats.today) },
          { label: "Sold this month", value: compactMoney(list.stats.month) },
          { label: "Sales this month", value: qty(list.stats.count) },
          { label: "Pieces this month", value: qty(list.stats.pieces) },
        ]}
      />

      <div className="panel space-y-3 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox value={query.q} onSearch={(q) => set({ q })} placeholder="Customer, bill no., city or product" label="Search sales" />
          <div className="flex rounded-full border border-slate-200 bg-white p-1">
            {KINDS.map(([value, label]) => <button key={value} onClick={() => set({ kind: value })} aria-pressed={query.kind === value} className={`rounded-full px-4 py-1.5 text-sm font-extrabold ${query.kind === value ? "grad-navy" : "text-slate-500"}`}>{label}</button>)}
          </div>
          <div className="ml-auto flex flex-wrap gap-1.5">
            {([["Today", now], ["Last 7 days", weekAgo], ["This month", monthStart]] as const).map(([label, from]) => {
              const on = query.from === from && query.to === now;
              return <button key={label} onClick={() => set({ from: on ? "" : from, to: on ? "" : now })} aria-pressed={on} className={`lift rounded-full px-4 py-2 text-sm font-extrabold ${on ? "grad-gold" : "border border-slate-200 bg-white"}`}>{label}</button>;
            })}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {list.choices.customers.length > 0 && <FilterSelect label="Customer" value={query.customer} onChange={(customer) => set({ customer })} all="All customers" options={asOptions(list.choices.customers)} />}
          <FilterSelect label="Product type" value={query.category} onChange={(category) => set({ category })} all="All products" options={asOptions(list.choices.categories)} />
          {!ownOnly && <FilterSelect label="Sales person" value={query.by} onChange={(by) => set({ by })} all="Everyone" options={asOptions(list.choices.people)} />}
          <FilterSelect label="Status" value={query.status} onChange={(status) => set({ status })} all="Any status" options={statuses.filter(([s]) => list.choices.statuses.includes(s))} />
          {([["from", "From date"], ["to", "To date"]] as const).map(([key, label]) => (
            <label key={key} className={`min-w-36 flex-1 rounded-2xl border px-3 pt-1.5 pb-1 ${query[key] ? "border-mustard bg-mustard-soft/50 shadow-md shadow-mustard/20" : "border-slate-200 bg-white"}`}>
              <span className="block text-[0.6rem] font-extrabold tracking-[0.14em] text-slate-400 uppercase">{label}</span>
              <input type="date" value={query[key]} onChange={(e) => set({ [key]: e.target.value })} className="w-full bg-transparent text-sm font-extrabold outline-none" />
            </label>
          ))}
          <ClearFilters count={active} onClear={() => set(BLANK)} />
        </div>
      </div>

      <p data-list className="scroll-mt-20 px-1 text-sm text-slate-500">Showing <strong className="text-ink">{qty(list.found)}</strong> of {qty(list.total)} sales, <strong className="text-ink">{qty(list.pieces)}</strong> pieces, <strong className="text-ink">{money(list.amount)}</strong> with GST</p>

      {!list.rows.length && <p className="panel p-10 text-center text-sm text-slate-400">No sales match these filters.</p>}

      {list.rows.length > 0 && (
        <div className={`panel overflow-hidden transition-opacity ${pending ? "opacity-60" : ""}`}>
          <div className={`grad-navy hidden gap-3 border-b-2 border-mustard px-4 py-3.5 text-[0.68rem] font-extrabold tracking-[0.12em] uppercase xl:grid ${COLUMNS}`}>
            <span className="pl-1">Date and no.</span><span>Sold to</span><span>What was sold</span><span className="text-right">Total with GST</span><span>Status</span><span className="text-right">Bill</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {list.rows.map((r) => (
              <li key={r.code} className={`grid grid-cols-2 items-center gap-3 border-l-4 px-4 py-3.5 transition hover:bg-gradient-to-r hover:from-mustard-soft/45 hover:to-transparent ${COLUMNS} ${r.code === highlight ? "border-l-mustard bg-mustard-soft/50" : "border-l-transparent hover:border-l-ink"} ${r.status === "cancelled" ? "opacity-50" : ""}`}>
                <span><span className="block text-sm font-extrabold">{day(r.date)}</span><Link prefetch={false} href={r.orderId ? `/erp/orders/${r.orderId}` : `/erp/history/${r.code}`} className="text-xs font-extrabold text-teal hover:underline">{r.code}</Link></span>
                <Link href={`/erp/customers/${r.customerId}`} prefetch={false} title={`See all orders and stock sales of ${r.customer}`} className="group/name min-w-0">
                  <span className="block truncate font-extrabold underline-offset-4 group-hover/name:text-teal group-hover/name:underline">{r.customer}</span>
                  <span className="block truncate text-xs text-slate-400">{r.kind === "order" ? "Order" : "Stock sale"} by {r.by}</span>
                </Link>
                <span className="col-span-2 flex min-w-0 items-center gap-3 xl:col-span-1">
                  <span className="denim relative size-14 shrink-0 overflow-hidden rounded-2xl shadow-md ring-2 ring-white"><ProductPhoto photo={r.photo} category={r.category} sizes="56px" /></span>
                  <span className="min-w-0"><span className="block truncate text-sm font-bold">{r.product}</span><span className="text-xs text-slate-400">{qty(r.pieces)} pieces{r.more > 0 && ` · ${r.more} more product${r.more > 1 ? "s" : ""}`}</span></span>
                </span>
                <span className="font-extrabold tabular-nums xl:text-right">{money(r.total)}</span>
                <span><Badge status={r.status} /></span>
                <span className="col-span-2 flex flex-wrap justify-end gap-1.5 xl:col-span-1">
                  {r.bills.map((code) => (
                    <Link prefetch={false} key={code} href={`/erp/history/${code}?print=1`} className="grad-navy lift shine inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-extrabold">
                      <Printer size={13} className="text-mustard" /> {r.bills.length > 1 ? code : "Print Bill"}
                    </Link>
                  ))}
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
