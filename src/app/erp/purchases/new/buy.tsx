"use client";

import { AlertTriangle, Check, Minus, Plus, ReceiptText, Search, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { createPurchase } from "@/app/erp/actions";
import { ActionForm } from "@/components/erp/action-form";
import { CustomerWindow } from "@/components/erp/customer-window";
import { PageHero } from "@/components/erp/page-hero";
import { ProductPhoto } from "@/components/erp/product-photo";
import { money, qty } from "@/lib/format";
import { computeTotals } from "@/lib/money";

export type Material = {
  id: number; name: string; kind: "finished" | "raw"; category: string; unit: string; price: number; gst: number;
  stock: number; reorder: number; photo: string | null;
};
export type Supplier = { id: number; name: string; state: string; inter: boolean };
export type SlipLine = { id: number; qty: string; rate: string };

/** Enough to get back to twice the warning level. */
const suggested = (m: Material) => Math.max(Math.ceil(m.reorder * 2 - m.stock), 1);

export function Buy({ materials, suppliers, chosen, start }: { materials: Material[]; suppliers: Supplier[]; chosen: string; start: SlipLine[] }) {
  const [supplierId, setSupplierId] = useState(chosen);
  const [lines, setLines] = useState<SlipLine[]>(start);
  const [term, setTerm] = useState("");
  const [kind, setKind] = useState<"raw" | "finished" | "">("raw");

  const byId = new Map(materials.map((m) => [m.id, m]));
  const supplier = suppliers.find((s) => String(s.id) === supplierId);
  const low = materials.filter((m) => m.reorder > 0 && m.stock <= m.reorder);
  const wanted = term.trim().toLowerCase();
  const shown = materials.filter((m) => (!kind || m.kind === kind) && m.name.toLowerCase().includes(wanted));
  const has = (id: number) => lines.some((l) => l.id === id);
  const add = (m: Material, amount?: number) =>
    setLines((all) => (all.some((l) => l.id === m.id) ? all : [...all, { id: m.id, qty: String(amount ?? (m.reorder > 0 && m.stock <= m.reorder ? suggested(m) : 1)), rate: m.price ? String(m.price) : "" }]));
  const remove = (id: number) => setLines((all) => all.filter((l) => l.id !== id));
  const change = (id: number, patch: Partial<SlipLine>) => setLines((all) => all.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const totals = computeTotals(lines.map((l) => ({ qty: Number(l.qty) || 0, rate: Number(l.rate) || 0, gstRate: byId.get(l.id)!.gst })), !!supplier?.inter);
  const sum = (map: Map<number, number>) => [...map.values()].reduce((a, v) => a + v, 0) / 100;
  const ready = !!supplier && lines.length > 0 && lines.every((l) => Number(l.qty) > 0 && l.rate !== "");

  return (
    <div className="space-y-4">
      <PageHero
        eyebrow="Purchase" title="Buy Material" photo="/images/metal-id.jpg"
        stats={[{ label: "Need reordering", value: low.length, alert: low.length > 0 }, { label: "Suppliers", value: suppliers.length }, { label: "On this slip", value: lines.length }]}
        action={<CustomerWindow kind="supplier" label="Add Supplier" className="btn-gold"><UserPlus size={16} /> Add Supplier</CustomerWindow>}
      />

      {low.length > 0 && (
        <section className="rounded-3xl border border-rust/25 bg-rust/5 p-4">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-rust"><AlertTriangle size={16} /> Running low. Tap to put on the slip.</h2>
          <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
            {low.map((m) => (
              <button key={m.id} type="button" onClick={() => add(m, suggested(m))} aria-pressed={has(m.id)} className="panel lift flex min-w-64 items-center gap-3 rounded-2xl p-2.5 text-left">
                <span className="denim relative size-12 shrink-0 overflow-hidden rounded-xl"><ProductPhoto photo={m.photo} category={m.category} sizes="48px" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-extrabold">{m.name}</span>
                  <span className="text-xs text-slate-500">{qty(m.stock)} {m.unit} left · suggest {qty(suggested(m))}</span>
                </span>
                <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${has(m.id) ? "grad-navy" : "grad-gold"}`}>{has(m.id) ? <Check size={15} /> : <Plus size={15} />}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <section className="space-y-3">
          <div className="panel flex flex-wrap items-center gap-2.5 rounded-3xl p-3">
            <label className="relative min-w-52 flex-1">
              <Search size={16} className="absolute top-1/2 left-4 -translate-y-1/2 text-slate-400" />
              <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search material" aria-label="Search material" className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pr-4 pl-11 text-sm font-semibold outline-none focus:border-teal" />
            </label>
            <div className="flex rounded-2xl bg-slate-100 p-1">
              {([["raw", "Raw material"], ["finished", "Ready goods"], ["", "All"]] as const).map(([key, label]) => (
                <button key={label} type="button" aria-pressed={kind === key} onClick={() => setKind(key)} className={`rounded-xl px-3 py-2 text-xs font-extrabold ${kind === key ? "grad-navy shadow-md" : "text-slate-500"}`}>{label}</button>
              ))}
            </div>
          </div>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">
            {shown.map((m) => {
              const on = has(m.id);
              return (
                <li key={m.id} data-material>
                  <button type="button" aria-pressed={on} onClick={() => (on ? remove(m.id) : add(m))} className={`panel lift group relative flex h-full w-full flex-col overflow-hidden rounded-2xl text-left ${on ? "ring-2 ring-mustard" : ""}`}>
                    <span className="denim relative block aspect-[4/3] w-full overflow-hidden">
                      <span className="absolute inset-0 transition-transform duration-500 group-hover:scale-110"><ProductPhoto photo={m.photo} category={m.category} sizes="(min-width:1280px) 16vw, 45vw" /></span>
                      {on && <span className="absolute inset-0 flex items-center justify-center bg-[#17233a]/65"><span className="grad-gold flex size-12 items-center justify-center rounded-full"><Check size={24} /></span></span>}
                      <span className="absolute right-2 bottom-2 rounded-lg bg-white/95 px-2 py-0.5 text-xs font-extrabold text-ink">{m.price ? money(m.price) : "No rate"} <span className="text-[0.6rem] text-slate-400">/ {m.unit}</span></span>
                    </span>
                    <span className="flex flex-1 flex-col p-2.5">
                      <span className="line-clamp-2 text-[0.8125rem] leading-snug font-extrabold">{m.name}</span>
                      <span className={`mt-auto pt-1 text-xs font-bold ${m.reorder > 0 && m.stock <= m.reorder ? "text-rust" : "text-slate-400"}`}>In stock {qty(m.stock)} {m.unit}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!shown.length && <p className="panel rounded-3xl p-8 text-center text-sm text-slate-400">No material by that name. <Link href="/erp/items" className="font-extrabold underline">Add it in Products</Link></p>}
        </section>

        <aside id="slip" aria-label="Purchase slip" className="panel overflow-hidden rounded-3xl xl:sticky xl:top-[4.5rem]">
          <div className="grad-navy weave flex items-center gap-3 px-4 py-3.5">
            <span className="grad-gold flex size-10 items-center justify-center rounded-2xl"><ReceiptText size={19} /></span>
            <div>
              <h2 className="font-display text-lg font-semibold">Purchase Slip</h2>
              <p className="text-xs text-white/60">{lines.length} item{lines.length === 1 ? "" : "s"}</p>
            </div>
          </div>
          <ActionForm action={createPurchase} className="flex flex-col gap-3 p-4">
            <label className="block"><span className="label">Buying from</span>
              <select name="supplierId" required value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="input !rounded-xl !py-2.5 font-bold">
                <option value="" disabled>Select supplier</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              {supplier && <span className="mt-1 block text-xs text-slate-400">{supplier.state} · {supplier.inter ? "IGST applies" : "CGST and SGST apply"}</span>}
            </label>

            {!lines.length && <p className="rounded-2xl border-2 border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-400">Tap a material to put it on the slip.</p>}
            <ul className="max-h-[22rem] space-y-2 overflow-y-auto">
              {lines.map((l) => {
                const m = byId.get(l.id)!;
                const step = (by: number) => change(l.id, { qty: String(Math.max((Number(l.qty) || 0) + by, 1)) });
                return (
                  <li key={l.id} data-slip className="rounded-2xl border border-slate-200 p-2.5">
                    <input type="hidden" name="itemId" value={l.id} />
                    <div className="flex items-start gap-2">
                      <p className="min-w-0 flex-1 text-sm leading-snug font-extrabold">{m.name}</p>
                      <button type="button" aria-label={`Remove ${m.name}`} onClick={() => remove(l.id)} className="rounded-lg p-1 text-slate-400 hover:bg-rust/10 hover:text-rust"><Trash2 size={14} /></button>
                    </div>
                    <div className="mt-2 grid grid-cols-[1.4fr_1fr] gap-2">
                      <label className="block"><span className="text-[0.65rem] font-bold text-slate-400">Quantity ({m.unit})</span>
                        <span className="flex items-center gap-1">
                          <button type="button" aria-label="Less" onClick={() => step(-1)} className="rounded-lg bg-slate-100 p-1.5"><Minus size={13} /></button>
                          <input name="qty" type="number" inputMode="decimal" min="0.01" step="0.01" required value={l.qty} onChange={(e) => change(l.id, { qty: e.target.value })} className="input !rounded-lg text-center font-extrabold" />
                          <button type="button" aria-label="More" onClick={() => step(1)} className="rounded-lg bg-slate-100 p-1.5"><Plus size={13} /></button>
                        </span>
                      </label>
                      <label className="block"><span className="text-[0.65rem] font-bold text-slate-400">Rate (₹)</span>
                        <input name="rate" type="number" inputMode="decimal" min="0" step="0.01" required value={l.rate} onChange={(e) => change(l.id, { rate: e.target.value })} className="input !rounded-lg text-right font-extrabold" />
                      </label>
                    </div>
                    <p className="mt-1.5 text-right text-xs text-slate-400">GST {m.gst}% · <span className="text-sm font-extrabold text-ink">{money((Number(l.qty) || 0) * (Number(l.rate) || 0))}</span></p>
                  </li>
                );
              })}
            </ul>

            <details>
              <summary className="cursor-pointer text-xs font-extrabold text-teal">Add a note</summary>
              <textarea name="notes" className="input mt-2 !rounded-xl" rows={2} maxLength={1000} />
            </details>

            <dl className="space-y-1 border-t-2 border-dashed border-slate-200 pt-3 text-sm">
              <div className="flex justify-between text-slate-500"><dt>Value</dt><dd className="tabular-nums">{money(totals.taxable / 100)}</dd></div>
              {supplier?.inter
                ? <div className="flex justify-between text-slate-500"><dt>IGST</dt><dd className="tabular-nums">{money(sum(totals.igst))}</dd></div>
                : (["cgst", "sgst"] as const).map((k) => <div key={k} className="flex justify-between text-slate-500"><dt className="uppercase">{k}</dt><dd className="tabular-nums">{money(sum(totals[k]))}</dd></div>)}
              <div className="flex items-baseline justify-between pt-1"><dt className="font-extrabold">Total</dt><dd className="text-3xl font-extrabold tabular-nums">{money(totals.total / 100)}</dd></div>
            </dl>
            <button className="btn-gold w-full !py-3.5" disabled={!ready}><Check size={17} /> Save Purchase Order</button>
            {!ready && <p className="text-center text-xs text-slate-400">{!supplier ? "Choose a supplier" : !lines.length ? "Add at least one item" : "Fill in every quantity and rate"}</p>}
          </ActionForm>
        </aside>
      </div>

      {lines.length > 0 && (
        <a href="#slip" className="grad-navy fixed right-4 bottom-4 z-30 flex items-center gap-3 rounded-full py-3 pr-5 pl-4 text-sm font-extrabold shadow-2xl xl:hidden">
          <ReceiptText size={18} className="text-mustard" /> {lines.length} item{lines.length === 1 ? "" : "s"} · {money(totals.total / 100)}
        </a>
      )}
    </div>
  );
}
