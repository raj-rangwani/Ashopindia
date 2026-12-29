"use client";

import { Columns3, Download, Factory, List, MessageCircle, PackageCheck, Plus, Printer, ReceiptText, Repeat, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { startProduction } from "@/app/erp/actions";
import { compactMoney, day, money, qty } from "@/lib/format";
import type { orderList, OrderQuery } from "@/lib/lists";
import { ActionForm } from "./action-form";
import { ClearFilters, FilterSelect } from "./filters";
import { Pager, SearchBox, useUrlQuery } from "./list-controls";
import { dueText, PageHero } from "./page-hero";
import { ProductPhoto } from "./product-photo";
import { Badge } from "./ui";

export type OrderRow = ReturnType<typeof orderList>["rows"][number];
type Rights = { produce: boolean; bill: boolean; book: boolean; download: boolean };
type List = ReturnType<typeof orderList>;

/** The order's path through the business, in the order it happens. */
const FLOW = [["new", "Not started", ShoppingBag], ["in_production", "Being made", Factory], ["ready", "Ready to bill", PackageCheck], ["billed", "Bill made", ReceiptText]] as const;
const OPEN = ["new", "in_production", "ready"];
const COLUMNS = "xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1.5fr)_7rem_minmax(0,1fr)_7rem_14rem]";
const BLANK = { q: "", status: "", customer: "", category: "", by: "", due: "", booked: "" };
const asOptions = (values: string[]) => values.map((v) => [v, v] as const);

export function OrdersBoard({ list, query, today, rights, ownOnly }: { list: List; query: OrderQuery; today: string; rights: Rights; ownOnly: boolean }) {
  const { set, pending } = useUrlQuery(query);
  const isOpen = (o: OrderRow) => OPEN.includes(o.status);
  const isLate = (o: OrderRow) => isOpen(o) && o.due < today;
  const active = [query.q.trim(), query.status, query.customer, query.category, query.by, query.due, query.booked].filter(Boolean).length;
  const view = query.view === "board" ? "board" : "list";

  const share = (o: OrderRow) =>
    `https://wa.me/?text=${encodeURIComponent(`Ashop order ${o.code} for ${o.customer}\n${o.product}${o.more ? ` and ${o.more} more` : ""}, ${qty(o.pieces)} pieces\nStatus: ${FLOW.find(([s]) => s === o.status)?.[1] ?? "Cancelled"}${isOpen(o) ? `\nDelivery: ${day(o.due)}` : ""}`)}`;

  /** The one thing to do next with this order. */
  const nextStep = (o: OrderRow) => {
    const style = "lift shine inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-extrabold";
    const quiet = `${style} border border-slate-200 bg-white shadow-sm`;
    if (o.status === "new" && rights.produce) {
      return <ActionForm action={startProduction}><input type="hidden" name="orderId" value={o.id} /><button className={`${style} grad-gold`}>Start Production</button></ActionForm>;
    }
    if (o.status === "in_production" && rights.produce) return <Link prefetch={false} href={`/erp/production?q=${o.code}`} className={`${style} grad-navy`}>Update Production</Link>;
    if (o.status === "ready" && rights.bill) return <Link prefetch={false} href={`/erp/orders/${o.id}#bill`} className={`${style} grad-gold`}><ReceiptText size={13} /> Make Bill</Link>;
    if (o.status === "billed" && rights.book) return <Link prefetch={false} href={`/erp/sale?repeat=${o.id}`} className={quiet}><Repeat size={13} /> Repeat Order</Link>;
    return <Link prefetch={false} href={`/erp/orders/${o.id}`} className={quiet}>View</Link>;
  };

  const progress = (o: OrderRow) => (
    <span className="block">
      <span className="mb-1 flex justify-between gap-2 text-[0.68rem] font-bold text-slate-500"><span className="truncate">{o.step}</span><span>{o.progress}%</span></span>
      <span className="block h-2 overflow-hidden rounded-full bg-slate-200/70 shadow-inner"><span className={`block h-full rounded-full bg-gradient-to-r ${isLate(o) ? "from-rust/70 to-rust" : "from-teal to-mustard"}`} style={{ width: `${o.progress}%` }} /></span>
    </span>
  );
  const delivery = (o: OrderRow) => (
    <span className="block whitespace-nowrap">
      <span className="block text-sm font-bold">{day(o.due)}</span>
      {isOpen(o) && <span className={`text-xs font-bold ${isLate(o) ? "text-rust" : "text-slate-400"}`}>{dueText(o.due, today)}</span>}
    </span>
  );
  const picture = (o: OrderRow, size: string) => (
    <span className={`denim relative shrink-0 overflow-hidden rounded-2xl shadow-md ring-2 ring-white ${size}`}><ProductPhoto photo={o.photo} category={o.category} sizes="56px" /></span>
  );

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Sales" title={ownOnly ? "My Orders" : "Customer Orders"} photo="/images/tags-dark.jpg"
        action={rights.book && <Link href="/erp/sale" className="grad-gold lift shine flex items-center gap-2 rounded-full px-5 py-3 text-sm font-extrabold"><Plus size={16} /> New Sale</Link>}
        stats={[
          { label: "Open orders", value: qty(list.stats.open) },
          { label: "Past delivery date", value: qty(list.stats.late), alert: list.stats.late > 0 },
          { label: "Pieces to deliver", value: qty(list.stats.pieces) },
          { label: "Open value before GST", value: compactMoney(list.stats.value) },
        ]}
      />

      {/* The workflow, left to right. Tap a step to see only those orders. */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 print:hidden">
        {FLOW.map(([value, label, Icon], i) => {
          const on = query.status === value;
          const here = list.steps[i];
          return (
            <button key={value} onClick={() => set({ status: on ? "" : value })} aria-pressed={on} className={`lift relative overflow-hidden rounded-3xl p-4 text-left ${on ? "grad-navy" : "panel"}`}>
              <Icon aria-hidden size={92} className={`absolute -right-4 -bottom-5 ${on ? "text-white/10" : "text-ink/[0.05]"}`} />
              <span className="flex items-center justify-between">
                <span className={`flex size-11 items-center justify-center rounded-2xl ${on ? "grad-gold" : "grad-navy"}`}><Icon size={20} /></span>
                <span className="text-4xl font-extrabold tabular-nums">{qty(here.count)}</span>
              </span>
              <span className="mt-3 flex items-baseline justify-between gap-2">
                <span className="text-sm font-extrabold">{i + 1}. {label}</span>
                <span className={`text-xs font-bold ${on ? "text-mustard" : "text-slate-400"}`}>{compactMoney(here.value)}</span>
              </span>
              <span className={`mt-2 block h-1.5 overflow-hidden rounded-full ${on ? "bg-white/15" : "bg-slate-200/80"}`}><span className="block h-full rounded-full bg-gradient-to-r from-mustard to-[#f3d56a]" style={{ width: `${list.base ? (here.count / list.base) * 100 : 0}%` }} /></span>
            </button>
          );
        })}
      </div>

      <div className="panel space-y-3 p-3.5 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox value={query.q} onSearch={(q) => set({ q })} placeholder="Customer, order no., city or product" label="Search orders" />
          {([["", "All", list.base], ["late", "Late", list.chips.late], ["urgent", "Urgent", list.chips.urgent], ["cancelled", "Cancelled", list.chips.cancelled]] as const).map(([value, label, n]) => (
            <button key={value} onClick={() => set({ status: value })} aria-pressed={query.status === value} className={`lift inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-extrabold ${query.status === value ? "grad-navy" : "border border-slate-200 bg-white"}`}>
              {value === "late" && n > 0 && <span className="size-2 rounded-full bg-rust" />}{label}
              <span className={`rounded-full px-1.5 text-xs ${query.status === value ? "bg-mustard text-ink" : "bg-slate-100"}`}>{qty(n)}</span>
            </button>
          ))}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <select value={query.sort} onChange={(e) => set({ sort: e.target.value })} aria-label="Sort orders" className="cursor-pointer rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold outline-none">
              <option value="new">Newest first</option><option value="due">Delivery date first</option><option value="value">Biggest value first</option>
            </select>
            <div className="flex rounded-full border border-slate-200 bg-white p-1">
              {([["list", List], ["board", Columns3]] as const).map(([v, Icon]) => (
                <button key={v} onClick={() => set({ view: v === "board" ? v : "" })} aria-label={`${v} view`} aria-pressed={view === v} className={`rounded-full p-2 ${view === v ? "grad-navy" : "text-slate-400"}`}><Icon size={16} /></button>
              ))}
            </div>
            <button onClick={() => window.print()} aria-label="Print list" title="Print list" className="lift rounded-full border border-slate-200 bg-white p-3"><Printer size={16} /></button>
            {rights.download && <a href="/api/export/orders" aria-label="Download for Excel or Google Sheets" title="Download for Excel or Google Sheets" className="lift rounded-full border border-slate-200 bg-white p-3"><Download size={16} /></a>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {list.choices.customers.length > 0 && <FilterSelect label="Customer" value={query.customer} onChange={(customer) => set({ customer })} all="All customers" options={asOptions(list.choices.customers)} />}
          <FilterSelect label="Product type" value={query.category} onChange={(category) => set({ category })} all="All products" options={asOptions(list.choices.categories)} />
          {!ownOnly && <FilterSelect label="Sales person" value={query.by} onChange={(by) => set({ by })} all="Everyone" options={asOptions(list.choices.people)} />}
          <FilterSelect label="Deliver by" value={query.due} onChange={(due) => set({ due })} all="Any date" options={[["0", "Today"], ["7", "Next 7 days"], ["30", "Next 30 days"]]} />
          <FilterSelect label="Booked" value={query.booked} onChange={(booked) => set({ booked })} all="Any time" options={[["today", "Today"], ["week", "Last 7 days"], ["month", "This month"]]} />
          <ClearFilters count={active} onClear={() => set(BLANK)} />
        </div>
      </div>

      <p data-list className="scroll-mt-20 px-1 text-sm text-slate-500">Showing <strong className="text-ink">{qty(list.found)}</strong> of {qty(list.total)} orders, <strong className="text-ink">{qty(list.pieces)}</strong> pieces, <strong className="text-ink">{money(list.value)}</strong> before GST</p>

      {!list.found && <p className="panel p-10 text-center text-sm text-slate-400">No orders match these filters.</p>}

      {view === "list" && list.found > 0 && (
        <div className={`panel overflow-hidden transition-opacity ${pending ? "opacity-60" : ""}`}>
          <div className={`grad-navy hidden gap-3 border-b-2 border-mustard px-4 py-3.5 text-[0.68rem] font-extrabold tracking-[0.12em] uppercase xl:grid ${COLUMNS}`}>
            <span className="pl-1">Customer</span><span>Product</span><span className="text-right">Value</span><span>Work done</span><span>Deliver by</span><span className="text-right">Next step</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {list.rows.map((o) => (
              <li key={o.id} className={`grid grid-cols-2 items-center gap-3 border-l-4 px-4 py-3.5 transition hover:bg-gradient-to-r hover:from-mustard-soft/45 hover:to-transparent ${COLUMNS} ${isLate(o) ? "border-l-rust" : o.urgent && isOpen(o) ? "border-l-mustard" : "border-l-transparent hover:border-l-ink"}`}>
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <Link href={`/erp/customers/${o.customerId}`} prefetch={false} title={`See all orders and stock sales of ${o.customer}`} className="truncate font-extrabold underline-offset-4 hover:text-teal hover:underline">{o.customer}</Link>
                    {o.urgent && isOpen(o) && <Badge status="urgent" />}
                  </span>
                  <span className="block truncate text-xs text-slate-400"><Link prefetch={false} href={`/erp/orders/${o.id}`} className="font-extrabold text-teal hover:underline">{o.code}</Link> · {day(o.booked)} · {o.by}</span>
                </span>
                <Link prefetch={false} href={`/erp/orders/${o.id}`} title={`Open ${o.code}`} className="flex min-w-0 items-center gap-3">
                  {picture(o, "size-14")}
                  <span className="min-w-0"><span className="block truncate text-sm font-bold">{o.product}</span><span className="text-xs text-slate-400">{qty(o.pieces)} pieces{o.more > 0 && ` · ${o.more} more product${o.more > 1 ? "s" : ""}`}</span></span>
                </Link>
                <span className="text-sm font-extrabold tabular-nums xl:text-right">{money(o.value)}</span>
                {o.status === "cancelled" ? <span><Badge status="cancelled" /></span> : progress(o)}
                {delivery(o)}
                <span className="flex items-center justify-end gap-2 print:hidden">
                  <a href={share(o)} target="_blank" rel="noreferrer" aria-label={`Share ${o.code} on WhatsApp`} title="Send status on WhatsApp" className="lift rounded-full border border-slate-200 bg-white p-2 text-teal hover:text-ink"><MessageCircle size={16} /></a>
                  {nextStep(o)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {view === "board" && list.found > 0 && (
        <div className={`grid items-start gap-3 transition-opacity md:grid-cols-2 xl:grid-cols-4 ${pending ? "opacity-60" : ""}`}>
          {FLOW.map(([value, label, Icon], i) => {
            const column = list.rows.filter((o) => o.status === value);
            const count = list.columnCounts[i] ?? 0;
            return (
              <section key={value} className="rounded-3xl bg-ink/[0.04] p-2.5">
                <h2 className="grad-navy flex items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-extrabold"><Icon size={16} className="text-mustard" />{label}<span className="ml-auto rounded-full bg-mustard px-2 text-xs text-ink">{qty(count)}</span></h2>
                <ul className="mt-2.5 space-y-2.5">
                  {column.map((o) => (
                    <li key={o.id} className={`panel lift border-t-4 p-3 ${isLate(o) ? "!border-t-rust" : "!border-t-mustard"}`}>
                      <div className="flex gap-2.5">
                        <Link prefetch={false} href={`/erp/orders/${o.id}`} aria-label={`Open ${o.code}`} className="flex shrink-0">{picture(o, "size-11")}</Link>
                        <span className="min-w-0">
                          <Link prefetch={false} href={`/erp/customers/${o.customerId}`} className="block truncate text-sm font-extrabold hover:text-teal hover:underline">{o.customer}</Link>
                          <Link prefetch={false} href={`/erp/orders/${o.id}`} className="block truncate text-xs text-slate-400 hover:underline">{o.code} · {qty(o.pieces)} pieces</Link>
                        </span>
                      </div>
                      <div className="mt-2.5">{progress(o)}</div>
                      <div className="mt-2.5 flex items-end justify-between gap-2">{delivery(o)}{nextStep(o)}</div>
                    </li>
                  ))}
                  {!column.length && <li className="py-6 text-center text-xs text-slate-400">Nothing here</li>}
                  {count > column.length && <li className="py-2 text-center text-xs font-bold text-slate-500">{qty(count - column.length)} more: pick this step above and use List view</li>}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <Pager page={list.page} pages={list.pages} onPage={(page) => set({ page })} />
    </div>
  );
}
