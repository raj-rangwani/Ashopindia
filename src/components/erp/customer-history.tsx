"use client";

import { ClipboardList, Mail, MapPin, MessageCircle, Pencil, Phone, Plus, Printer, Receipt, Repeat, Store, UserRound } from "lucide-react";
import Link from "next/link";
import { compactMoney, day, money, qty } from "@/lib/format";
import { whatsapp } from "./contact";
import { CustomerWindow, type CustomerDetails } from "./customer-window";
import { Pager, useUrlQuery } from "./list-controls";
import { PageHero } from "./page-hero";
import { ProductPhoto } from "./product-photo";
import { Badge } from "./ui";

type Product = { name: string; unit: string; category: string; photo: string | null };
export type Sale = {
  code: string; kind: "order" | "stock"; orderId: number | null; date: string; by: string; status: string; bills: string[]; total: number; pieces: number;
  lines: (Product & { qty: number; rate: number })[];
};
export type Favourite = Product & { pieces: number; value: number };

export function CustomerHistory({ id, customer, state, stats, counts, sales, favourites, canEdit, query, pages }: {
  id: number; customer: CustomerDetails; state: string; sales: Sale[]; favourites: Favourite[]; canEdit: boolean; pages: number;
  stats: { total: number; orders: number; stockSales: number; pieces: number; last: string };
  counts: { "": number; order: number; stock: number }; query: { kind: string; page: number };
}) {
  const { set, pending } = useUrlQuery(query);
  const chip = "lift inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold";

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Customer history" title={customer.name} photo="/images/black-tags.jpg"
        action={<Link href={`/erp/sale?customer=${id}`} className="grad-gold lift shine flex items-center gap-2 rounded-full px-5 py-3 text-sm font-extrabold"><Plus size={16} /> New Sale</Link>}
        stats={[
          { label: "Total bought with GST", value: compactMoney(stats.total) },
          { label: "Orders", value: qty(stats.orders) },
          { label: "Stock sales", value: qty(stats.stockSales) },
          { label: "Pieces", value: qty(stats.pieces) },
          { label: "Last sale", value: stats.last ? day(stats.last) : "-" },
        ]}
      />

      <div className="panel flex flex-wrap items-center gap-2 p-3.5">
        <span className={chip}><MapPin size={15} className="text-mustard" /> {[customer.address, customer.city, state].filter(Boolean).join(", ")}</span>
        {customer.contact && <span className={chip}><UserRound size={15} className="text-mustard" /> {customer.contact}</span>}
        {customer.phone && <a href={`tel:${customer.phone}`} className={chip}><Phone size={15} className="text-mustard" /> {customer.phone}</a>}
        {customer.phone && <a href={whatsapp(customer.phone)} target="_blank" rel="noreferrer" className={chip}><MessageCircle size={15} className="text-mustard" /> WhatsApp</a>}
        {customer.email && <a href={`mailto:${customer.email}`} className={chip}><Mail size={15} className="text-mustard" /> {customer.email}</a>}
        {customer.gstin && <span className={chip}><Receipt size={15} className="text-mustard" /> GSTIN {customer.gstin}</span>}
        {canEdit && <CustomerWindow customer={customer} label="Edit customer details" className="grad-navy lift ml-auto inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-extrabold"><Pencil size={14} /> Edit details</CustomerWindow>}
      </div>

      {favourites.length > 0 && (
        <section>
          <h2 className="mb-2 px-1 font-extrabold">Buys most</h2>
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {favourites.map((f) => (
              <li key={f.name} className="panel lift flex items-center gap-3 p-3">
                <span className="denim relative size-14 shrink-0 overflow-hidden rounded-2xl shadow-md ring-2 ring-white"><ProductPhoto photo={f.photo} category={f.category} sizes="56px" /></span>
                <span className="min-w-0"><span className="line-clamp-2 block text-xs leading-snug font-extrabold">{f.name}</span><span className="mt-0.5 block text-xs text-slate-400">{qty(f.pieces)} {f.unit} · {compactMoney(f.value)}</span></span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div data-list className="flex scroll-mt-20 flex-wrap items-center justify-between gap-2">
        <h2 className="px-1 font-extrabold">Orders and stock sales</h2>
        <div className="flex rounded-full border border-slate-200 bg-white p-1">
          {([["", "All"], ["order", "Orders"], ["stock", "Stock sales"]] as const).map(([value, label]) => (
            <button key={value} onClick={() => set({ kind: value })} aria-pressed={query.kind === value} className={`rounded-full px-4 py-1.5 text-sm font-extrabold ${query.kind === value ? "grad-navy" : "text-slate-500"}`}>{label} {qty(counts[value])}</button>
          ))}
        </div>
      </div>

      {!sales.length && <p className="panel p-10 text-center text-sm text-slate-400">{counts[""] ? "Nothing of this kind." : "No sale to this customer yet. Use New Sale above."}</p>}

      <ul className={`space-y-3 transition-opacity ${pending ? "opacity-60" : ""}`}>
        {sales.map((s) => (
          <li key={s.code} className={`panel overflow-hidden ${s.status === "cancelled" ? "opacity-60" : ""}`}>
            <div className="flex flex-wrap items-center gap-3 border-b-2 border-mustard bg-gradient-to-r from-mustard-soft/70 to-white px-4 py-3">
              <span className={`flex size-9 items-center justify-center rounded-xl ${s.kind === "order" ? "grad-navy !text-mustard" : "grad-gold"}`}>{s.kind === "order" ? <ClipboardList size={16} /> : <Store size={16} />}</span>
              <span className="font-extrabold">{s.code}</span>
              <span className="text-sm text-slate-500">{day(s.date)} · {s.kind === "order" ? "Order" : "Stock sale"} by {s.by}</span>
              <Badge status={s.status} />
              <span className="ml-auto text-lg font-extrabold tabular-nums">{money(s.total)}</span>
            </div>
            <ul className="divide-y divide-slate-100 px-4">
              {s.lines.map((l, i) => (
                <li key={i} className="flex items-center gap-3 py-2.5">
                  <span className="denim relative size-11 shrink-0 overflow-hidden rounded-xl"><ProductPhoto photo={l.photo} category={l.category} sizes="44px" /></span>
                  <span className="mr-auto min-w-0 text-sm font-bold">{l.name}<span className="block text-xs font-normal text-slate-400">{qty(l.qty)} {l.unit} × {money(l.rate)}</span></span>
                  <span className="text-sm font-extrabold tabular-nums">{money(l.qty * l.rate)}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2.5">
              {s.orderId && s.status !== "cancelled" && <Link prefetch={false} href={`/erp/sale?repeat=${s.orderId}`} className={`${chip} !py-1.5 !text-xs`}><Repeat size={13} /> Repeat Order</Link>}
              {s.orderId && <Link prefetch={false} href={`/erp/orders/${s.orderId}`} className={`${chip} !py-1.5 !text-xs`}><ClipboardList size={13} /> Open Order</Link>}
              {s.bills.map((code) => (
                <Link prefetch={false} key={code} href={`/erp/history/${code}?print=1`} className="grad-navy lift shine inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-extrabold"><Printer size={13} className="text-mustard" /> {s.bills.length > 1 ? code : "Print Bill"}</Link>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <Pager page={query.page} pages={pages} onPage={(page) => set({ page })} />
    </div>
  );
}
