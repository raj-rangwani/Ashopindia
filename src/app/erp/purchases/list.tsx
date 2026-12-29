"use client";

import { CalendarDays, Check, ChevronDown, CircleX, Clock, FileSpreadsheet, Layers, MessageCircle, PackageCheck, PackageSearch, Plus, ReceiptText, RotateCcw, Truck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cancelPurchase, receivePurchase } from "@/app/erp/actions";
import { ActionForm } from "@/components/erp/action-form";
import { whatsapp } from "@/components/erp/contact";
import { ClearFilters, FilterSelect } from "@/components/erp/filters";
import { ListBox, ListTabs } from "@/components/erp/list-box";
import { Pager, SearchBox, useUrlQuery } from "@/components/erp/list-controls";
import { Modal } from "@/components/erp/modal";
import { PageHero } from "@/components/erp/page-hero";
import { ProductPhoto } from "@/components/erp/product-photo";
import { compactMoney, day, money, qty } from "@/lib/format";
import type { PurchaseQuery, purchaseList } from "@/lib/lists";

type List = ReturnType<typeof purchaseList>;
type Row = List["rows"][number];
type Line = Row["lines"][number];

const TABS = [["", "All purchases", Layers], ["ordered", "Awaited", Truck], ["received", "Received", PackageCheck], ["cancelled", "Cancelled", CircleX]] as const;
const LINES_SHOWN = 3;
/** From this many days the Alerts screen also reports the material as not arrived. */
const LATE_DAYS = 3;
const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

/** Where this purchase has got to: ordered, material in, saved in Tally. */
function Tracker({ p }: { p: Row }) {
  const inTally = p.tally?.status === "done";
  const problem = !!p.tally && ["failed", "check"].includes(p.tally.status);
  const steps = [
    { icon: CalendarDays, label: "Ordered", note: day(p.date), done: true },
    { icon: PackageCheck, label: "Material received", note: p.received ? day(p.received) : p.waiting ? `waiting ${days(p.waiting)}` : "ordered today", done: p.status === "received" },
    { icon: ReceiptText, label: "Saved in Tally", note: inTally ? `voucher ${p.tally!.voucher || "-"}` : problem ? "needs attention" : p.tally ? "waiting to send" : "after receiving", done: inTally },
  ];
  const now = steps.findIndex((s) => !s.done);
  return (
    <ol className="grid grid-cols-3">
      {steps.map((s, n) => {
        const bad = n === 2 && problem;
        return (
          <li key={s.label} aria-current={n === now ? "step" : undefined} className="relative text-center">
            {n > 0 && <span className={`absolute top-5 right-1/2 w-full -translate-y-1/2 ${s.done ? "h-1 bg-[#2c56b0]" : "border-t-2 border-dashed border-slate-300"}`} />}
            <span className={`relative z-10 mx-auto flex size-10 items-center justify-center rounded-full ring-4 ring-white ${s.done ? "grad-navy" : bad ? "bg-rust text-white" : n === now ? "grad-gold" : "border-2 border-slate-200 bg-white text-slate-400"}`}>
              {s.done ? <Check size={17} strokeWidth={3} className="text-mustard" /> : <s.icon size={17} />}
            </span>
            <span className={`mt-1.5 block text-xs leading-tight font-extrabold ${s.done || n === now ? "" : "text-slate-400"}`}>{s.label}</span>
            {bad
              ? <Link href={`/erp/billing?q=${p.code}&type=purchase`} prefetch={false} className="block text-[0.68rem] font-bold text-rust underline">{s.note}</Link>
              : <span className="block text-[0.68rem] text-slate-500">{s.note}</span>}
          </li>
        );
      })}
    </ol>
  );
}

function Material({ line: l }: { line: Line }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="denim relative size-12 shrink-0 overflow-hidden rounded-xl shadow-md ring-2 ring-white"><ProductPhoto photo={l.photo} category={l.category} sizes="48px" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm leading-snug font-extrabold">{l.name}</span>
        <span className="block text-xs text-slate-500">{money(l.rate)} per {l.unit}</span>
      </span>
      <span className="rounded-xl bg-teal-soft px-3 py-1.5 text-sm font-extrabold whitespace-nowrap text-teal tabular-nums">{qty(l.qty)} {l.unit}</span>
    </li>
  );
}

/** A ready message to send the order to the supplier. */
const orderMessage = (p: Row) =>
  [`Purchase order ${p.code}`, ...p.lines.map((l) => `• ${l.name}: ${qty(l.qty)} ${l.unit} @ ₹${l.rate}`), `Total with GST: ${money(p.total)}`, "- Ashop"].join("\n");

/** One purchase as a ticket: what and how far on the left, the money and the next step on the tear-off part. */
function Ticket({ p, onReceive }: { p: Row; onReceive: () => void }) {
  const awaited = p.status === "ordered", received = p.status === "received";
  const late = awaited && p.waiting >= LATE_DAYS;
  const Icon = awaited ? Truck : received ? PackageCheck : CircleX;
  const small = "inline-flex items-center gap-1.5 rounded-full border border-[#17233a]/12 bg-white px-3.5 py-2 text-xs font-extrabold transition hover:border-mustard hover:bg-mustard-soft/40";
  return (
    <li data-purchase className={`ticket flex flex-col lg:flex-row ${p.status === "cancelled" ? "opacity-65" : ""}`}>
      <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${awaited ? "grad-gold" : received ? "grad-navy text-mustard" : "bg-slate-200 text-slate-500"}`}><Icon size={21} /></span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[0.68rem] font-extrabold tracking-[0.14em] text-slate-500 uppercase">{p.code}</p>
              <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${late ? "bg-rust text-white" : awaited ? "bg-mustard-soft text-ink" : received ? "bg-teal-soft text-teal" : "bg-slate-200 text-slate-600"}`}>
            {awaited ? <><Clock size={13} /> {p.waiting ? `Waiting ${days(p.waiting)}` : "Ordered today"}</> : received ? <><Check size={13} strokeWidth={3} /> Received</> : "Cancelled"}
          </span>
            </div>
            <Link href={`/erp/suppliers/${p.supplierId}`} prefetch={false} className="block font-display text-xl leading-tight font-semibold underline-offset-4 hover:underline">{p.supplier}</Link>
          </div>
        </div>

        <div className="my-3 grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2 md:items-center">
          <div>
            <ul className="divide-y divide-slate-100">{p.lines.slice(0, LINES_SHOWN).map((l) => <Material key={l.name} line={l} />)}</ul>
            {p.lines.length > LINES_SHOWN && (
              <details className="group">
                <summary className="flex list-none items-center gap-1 py-1 text-xs font-extrabold text-teal">{p.lines.length - LINES_SHOWN} more materials <ChevronDown size={14} className="transition group-open:rotate-180" /></summary>
                <ul className="divide-y divide-slate-100">{p.lines.slice(LINES_SHOWN).map((l) => <Material key={l.name} line={l} />)}</ul>
              </details>
            )}
          </div>
          {p.status !== "cancelled" && <Tracker p={p} />}
        </div>

        {p.notes && <p className="mb-3 rounded-xl border-l-4 border-mustard bg-mustard-soft/30 px-3 py-2 text-xs text-slate-600">{p.notes}</p>}

        <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          {awaited && (
            <a href={`${p.phone ? whatsapp(p.phone) : "https://wa.me/"}?text=${encodeURIComponent(orderMessage(p))}`} target="_blank" rel="noreferrer" className={small}>
              <MessageCircle size={14} className="text-teal" /> {p.phone ? "Send to supplier" : "Send on WhatsApp"}
            </a>
          )}
          <Link href={`/erp/purchases/new?repeat=${p.id}`} prefetch={false} className={small}><RotateCcw size={14} className="text-teal" /> Buy again</Link>
          {awaited && (
            <ActionForm action={cancelPurchase} confirm="Cancel this purchase order?" className="ml-auto">
              <input type="hidden" name="id" value={p.id} /><button className="rounded-full px-3 py-2 text-xs font-extrabold text-rust hover:bg-rust hover:text-white">Cancel order</button>
            </ActionForm>
          )}
        </div>
      </div>

      <div className={`stub flex flex-col justify-center gap-3 p-4 sm:p-5 lg:w-64 lg:shrink-0 ${awaited ? "grad-navy weave" : received ? "bg-teal-soft/70" : "bg-slate-100"}`}>
        <i aria-hidden className="notch -top-3 -left-3" />
        <i aria-hidden className="notch -top-3 -right-3 lg:top-auto lg:right-auto lg:-bottom-3 lg:-left-3" />
        <div>
          <p className={`text-[0.65rem] font-extrabold tracking-[0.16em] uppercase ${awaited ? "text-mustard" : "text-slate-500"}`}>Total with GST</p>
          <p className={`mt-0.5 text-2xl font-extrabold break-words tabular-nums ${p.status === "cancelled" ? "text-slate-500 line-through" : ""}`}>{money(p.total)}</p>
          <p className={`text-xs ${awaited ? "text-white/65" : "text-slate-500"}`}>{money(p.value)} + {money(p.total - p.value)} GST</p>
        </div>
        {awaited && <button type="button" onClick={onReceive} className="btn-gold w-full !px-4"><PackageCheck size={17} /> Material Received</button>}
        {received && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-teal/20 bg-white px-3 py-2.5">
            <ReceiptText size={18} className="shrink-0 text-teal" />
            <span className="min-w-0"><span className="block text-[0.65rem] font-bold text-slate-500">Supplier&rsquo;s bill</span><span className="block truncate text-sm font-extrabold">{p.bill || "-"}</span></span>
          </div>
        )}
      </div>
    </li>
  );
}

export function PurchaseList({ list, query }: { list: List; query: PurchaseQuery }) {
  const { set, pending } = useUrlQuery<PurchaseQuery>(query);
  const [receiving, setReceiving] = useState<Row | null>(null);
  const [note, setNote] = useState("");
  const filters = [query.q, query.supplier].filter(Boolean).length;

  return (
    <div className="space-y-4">
      <PageHero
        eyebrow="Purchase" title="Purchase List" photo="/images/tags-dark.jpg"
        stats={[
          { label: "Deliveries awaited", value: list.stats.awaited, alert: list.stats.awaited > 0 }, { label: "Value awaited", value: compactMoney(list.stats.awaitedValue) },
          { label: "Received this month", value: compactMoney(list.stats.monthValue) }, { label: "All purchases", value: list.stats.all },
        ]}
        action={<Link href="/erp/purchases/new" className="btn-gold"><Plus size={16} /> Buy Material</Link>}
      />

      {note && <p role="status" className="rounded-2xl border border-mustard/50 bg-mustard-soft/60 px-4 py-2.5 text-sm font-bold">{note}</p>}

      <ListBox
        label="Find a purchase" title="Purchases" count={qty(list.found)} note="Awaited deliveries first, then the newest"
        search={
          <>
            <div className="flex flex-wrap items-stretch gap-2.5">
              <SearchBox big value={query.q} onSearch={(q) => set({ q })} placeholder="Search number, bill, supplier or material" label="Search purchases" />
              <div className="flex w-full sm:w-60"><FilterSelect label="Supplier" value={query.supplier} onChange={(supplier) => set({ supplier })} all="All suppliers" options={list.suppliers.map((s) => [s, s] as const)} /></div>
              <ClearFilters count={filters} onClear={() => set({ q: "", supplier: "" })} />
              <a href="/api/export/purchases" className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-extrabold hover:border-mustard"><FileSpreadsheet size={16} className="text-teal" /> Excel</a>
            </div>
            <ListTabs tabs={TABS} value={query.status} counts={list.counts} onChange={(status) => set({ status })} />
          </>
        }
      >
        <ul className={`space-y-4 transition-opacity ${pending ? "opacity-60" : ""}`}>
          {list.rows.map((p) => <Ticket key={p.id} p={p} onReceive={() => setReceiving(p)} />)}
        </ul>
        {!list.rows.length && (
          <div className="rounded-3xl border-2 border-dashed border-slate-300 p-10 text-center">
            <PackageSearch size={34} className="mx-auto text-teal" />
            <p className="mt-2 text-sm font-semibold text-slate-500">No purchases here.</p>
          </div>
        )}
        <Pager page={list.page} pages={list.pages} onPage={(page) => set({ page })} />
      </ListBox>

      {receiving && (
        <Modal eyebrow={`${receiving.code} · ${receiving.supplier}`} title="Material Received" onClose={() => setReceiving(null)}>
          {(close) => (
            <ActionForm action={receivePurchase} className="flex flex-col gap-4 p-5" onOk={() => { setNote(`${receiving.code}: material added to factory stock and queued for Tally.`); close(); }}>
              <input type="hidden" name="id" value={receiving.id} />
              <p className="text-sm text-slate-500">Check that all of this has arrived:</p>
              <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 px-3">{receiving.lines.map((l) => <Material key={l.name} line={l} />)}</ul>
              <label className="block"><span className="label">Supplier&rsquo;s bill number</span>
                <input name="billNo" required maxLength={40} autoFocus className="input !rounded-xl !py-3 !text-lg font-extrabold" placeholder="e.g. SMT/2291" />
              </label>
              <button className="btn-gold w-full !py-3.5"><PackageCheck size={17} /> Add to Stock</button>
            </ActionForm>
          )}
        </Modal>
      )}
    </div>
  );
}
