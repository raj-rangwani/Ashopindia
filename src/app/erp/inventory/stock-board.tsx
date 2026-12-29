"use client";

import { ArrowLeftRight, ArrowRight, CheckCircle2, LayoutGrid, List, Search, SlidersHorizontal, Store, Warehouse } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { adjustStock, transferStock } from "@/app/erp/actions";
import { ActionForm } from "@/components/erp/action-form";
import { FilterSelect } from "@/components/erp/filters";
import { Modal } from "@/components/erp/modal";
import { PageHero } from "@/components/erp/page-hero";
import { ProductPhoto } from "@/components/erp/product-photo";
import { compactMoney, qty, when } from "@/lib/format";

export type StockItem = {
  id: number; sku: string; name: string; category: string; unit: string; reorder: number;
  store: number; showroom: number; value: number; photo: string | null;
};
export type Move = { id: number; name: string; place: string; qty: number; unit: string; reason: string; ref: string; at: string };

const total = (i: StockItem) => i.store + i.showroom;
const isOut = (i: StockItem) => total(i) <= 0;
const isLow = (i: StockItem) => !isOut(i) && i.reorder > 0 && total(i) <= i.reorder;
const PLACE = { store: "Factory store", showroom: "Showroom" } as const;
type Place = keyof typeof PLACE;
const STEP = 24;
export type Reason = readonly [string, 1 | -1];

/** How full this item is against its warning level; the dark tick is the level itself. */
function Gauge({ item }: { item: StockItem }) {
  const scale = Math.max(total(item), item.reorder * 3, 1);
  const bad = isLow(item) || isOut(item);
  return (
    <div className="relative h-3 rounded-full bg-slate-100 shadow-inner">
      <span className={`block h-full rounded-full ${bad ? "bg-rust" : "bg-gradient-to-r from-[#17233a] to-[#2c56b0]"}`} style={{ width: `${Math.min(100, (Math.max(total(item), 0) / scale) * 100)}%` }} />
      {item.reorder > 0 && <span title={`Warn below ${qty(item.reorder)}`} className="absolute -top-0.5 h-4 w-0.5 rounded bg-mustard" style={{ left: `${(item.reorder / scale) * 100}%` }} />}
    </div>
  );
}

const State = ({ item }: { item: StockItem }) =>
  isOut(item) || isLow(item) ? (
    <span className="rounded-full bg-rust px-2.5 py-1 text-[0.65rem] font-extrabold whitespace-nowrap text-white shadow">{isOut(item) ? "Out of stock" : "Running low"}</span>
  ) : null;

type Open = { kind: "move" | "correct"; id: number | null } | null;

export function StockBoard({ items, moves, canChange, reasons }: { items: StockItem[]; moves: Move[]; canChange: boolean; reasons: Reason[] }) {
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState("");
  const [state, setState] = useState("");
  const [place, setPlace] = useState<"" | Place>("");
  const [view, setView] = useState<"cards" | "table">("cards");
  const [limit, setLimit] = useState(STEP);
  const [open, setOpen] = useState<Open>(null);
  const [saved, setSaved] = useState("");

  const states = [["", "All", () => true], ["low", "Running low", isLow], ["out", "Out of stock", isOut]] as const;
  const wanted = term.trim().toLowerCase();
  const matching = items.filter((i) => (!category || i.category === category) && (!place || i[place] > 0) && `${i.name} ${i.sku}`.toLowerCase().includes(wanted));
  const found = matching.filter(states.find(([k]) => k === state)![2]);
  const shown = found.slice(0, limit);
  const narrow = <T,>(set: (v: T) => void) => (v: T) => { set(v); setLimit(STEP); };
  const held = (key: Place) => items.filter((i) => i[key] > 0).length;
  const share = (key: Place) => items.reduce((a, i) => a + (total(i) > 0 ? i.value * (i[key] / total(i)) : 0), 0);
  const categories = [...new Set(items.map((i) => i.category))].sort().map((c) => [c, c] as const);
  const figure = (i: StockItem) => (place ? i[place] : total(i));

  const actions = (i: StockItem) => canChange && (
    <span className="flex gap-2">
      <button type="button" onClick={() => setOpen({ kind: "move", id: i.id })} className="grad-navy flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold"><ArrowLeftRight size={13} /> Move</button>
      <button type="button" onClick={() => setOpen({ kind: "correct", id: i.id })} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-extrabold hover:border-ink"><SlidersHorizontal size={13} /> Correct</button>
    </span>
  );

  return (
    <div className="space-y-4">
      <PageHero
        eyebrow="Stock" title="Stock in Hand" photo="/images/black-tags.jpg"
        stats={[
          { label: "Items in stock", value: items.filter((i) => !isOut(i)).length }, { label: "Running low", value: items.filter(isLow).length, alert: items.some(isLow) },
          { label: "Out of stock", value: items.filter(isOut).length, alert: items.some(isOut) }, { label: "Stock value", value: compactMoney(items.reduce((a, i) => a + i.value, 0)) },
        ]}
        action={canChange && (
          <span className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setOpen({ kind: "move", id: null })} className="btn-gold"><ArrowLeftRight size={16} /> Move Stock</button>
            <button type="button" onClick={() => setOpen({ kind: "correct", id: null })} className="rounded-full border border-white/30 bg-white/10 px-5 text-sm font-extrabold hover:bg-white/20">Use or Correct</button>
          </span>
        )}
      />

      {saved && <p role="status" className="flex items-center gap-2 rounded-2xl border border-mustard/50 bg-mustard-soft/60 px-4 py-2.5 text-sm font-bold"><CheckCircle2 size={17} /> {saved}</p>}

      {/* The two places goods are kept. Tap one to see only what is there. */}
      <div className="relative grid gap-4 md:grid-cols-2">
        {([["store", Warehouse, "Raw material and finished goods"], ["showroom", Store, "Goods ready to sell at once"]] as const).map(([key, Icon, note]) => (
          <button key={key} type="button" aria-pressed={place === key} onClick={() => narrow(setPlace)(place === key ? "" : key)}
            className={`lift group relative overflow-hidden rounded-3xl p-5 text-left ${place === key ? "grad-navy weave shadow-xl ring-2 ring-mustard ring-offset-2" : "panel"}`}>
            <Icon size={120} strokeWidth={0.9} className={`absolute -right-3 -bottom-5 ${place === key ? "text-mustard/30" : "text-teal/10"}`} />
            <span className="relative flex items-center gap-3">
              <span className={`flex size-12 items-center justify-center rounded-2xl ${place === key ? "grad-gold text-ink" : "grad-navy"}`}><Icon size={22} /></span>
              <span>
                <span className="block font-display text-xl font-semibold">{PLACE[key]}</span>
                <span className={`text-xs ${place === key ? "text-white/70" : "text-slate-400"}`}>{note}</span>
              </span>
            </span>
            <span className="relative mt-4 flex gap-8">
              <span><span className="block text-3xl font-extrabold tabular-nums">{held(key)}</span><span className={`text-xs font-bold ${place === key ? "text-white/60" : "text-slate-400"}`}>items here</span></span>
              <span><span className="block text-3xl font-extrabold tabular-nums">{compactMoney(share(key))}</span><span className={`text-xs font-bold ${place === key ? "text-white/60" : "text-slate-400"}`}>worth of goods</span></span>
            </span>
          </button>
        ))}
        {canChange && (
          <button type="button" aria-label="Move stock between factory and showroom" onClick={() => setOpen({ kind: "move", id: null })}
            className="grad-gold absolute top-1/2 left-1/2 hidden size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-white text-ink shadow-xl transition hover:rotate-180 md:flex">
            <ArrowLeftRight size={22} />
          </button>
        )}
      </div>

      <div className="panel flex flex-wrap items-center gap-2.5 rounded-3xl p-3">
        <label className="relative min-w-56 flex-1">
          <Search size={16} className="absolute top-1/2 left-4 -translate-y-1/2 text-slate-400" />
          <input value={term} onChange={(e) => narrow(setTerm)(e.target.value)} placeholder="Search product or code" aria-label="Search stock"
            className="w-full rounded-2xl border border-slate-200 bg-white py-3 pr-4 pl-11 text-sm font-semibold outline-none focus:border-teal focus:ring-3 focus:ring-teal/15" />
        </label>
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-slate-100 p-1">
          {states.map(([key, label, test]) => (
            <button key={key} type="button" aria-pressed={state === key} onClick={() => narrow(setState)(key)}
              className={`rounded-xl px-3 py-2 text-xs font-extrabold whitespace-nowrap ${state === key ? "grad-navy shadow-md" : "text-slate-500 hover:text-ink"}`}>
              {label} <span className={state === key ? "text-mustard" : "text-slate-400"}>{matching.filter(test).length}</span>
            </button>
          ))}
        </div>
        <div className="flex"><FilterSelect label="Category" value={category} onChange={narrow(setCategory)} all="Everything" options={categories} /></div>
        <div className="flex rounded-2xl bg-slate-100 p-1">
          {([["cards", LayoutGrid], ["table", List]] as const).map(([v, Icon]) => (
            <button key={v} type="button" aria-label={`${v} view`} aria-pressed={view === v} onClick={() => setView(v)} className={`rounded-xl p-2.5 ${view === v ? "grad-navy shadow-md" : "text-slate-400"}`}><Icon size={16} /></button>
          ))}
        </div>
        <a href="/api/export/stock" className="b-ghost !rounded-xl !py-2.5">Excel</a>
      </div>

      {!found.length && <p className="panel rounded-3xl p-10 text-center text-sm text-slate-400">No stock matches.</p>}

      {view === "cards" ? (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {shown.map((i) => (
            <li key={i.id} data-stock className="panel lift flex flex-col gap-3 rounded-3xl p-4">
              <div className="flex items-start gap-3">
                <span className="denim relative size-20 shrink-0 overflow-hidden rounded-2xl"><ProductPhoto photo={i.photo} category={i.category} sizes="80px" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-[0.65rem] font-extrabold tracking-[0.14em] text-slate-400 uppercase">{i.category}</p>
                  <h2 className="line-clamp-2 text-sm leading-snug font-extrabold">{i.name}</h2>
                  <p className="mt-1"><span className={`text-2xl font-extrabold tabular-nums ${isLow(i) || isOut(i) ? "text-rust" : ""}`}>{qty(figure(i))}</span> <span className="text-xs font-bold text-slate-400">{i.unit}</span></p>
                </div>
                <State item={i} />
              </div>
              <Gauge item={i} />
              <div className="grid grid-cols-2 gap-2">
                {(["store", "showroom"] as const).map((key) => (
                  <div key={key} className={`rounded-xl border px-3 py-1.5 ${place === key ? "border-mustard bg-mustard-soft/50" : "border-dashed border-slate-200"}`}>
                    <p className="text-[0.65rem] font-bold text-slate-400">{PLACE[key]}</p>
                    <p className="text-sm font-extrabold tabular-nums">{qty(i[key])}</p>
                  </div>
                ))}
              </div>
              {actions(i)}
            </li>
          ))}
        </ul>
      ) : (
        <div className="panel overflow-x-auto rounded-3xl">
          <table className="w-full min-w-[46rem] text-sm">
            <thead>
              <tr className="grad-navy text-[0.65rem] tracking-[0.14em] uppercase">
                {["Product", "Factory", "Showroom", "Total", "Level", ""].map((h, n) => <th key={n} className={`px-4 py-3 ${n > 0 && n < 4 ? "text-right" : "text-left"}`}>{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shown.map((i) => (
                <tr key={i.id} data-stock className="hover:bg-mustard-soft/30">
                  <td className="px-4 py-2.5">
                    <span className="flex items-center gap-3">
                      <span className="denim relative size-11 shrink-0 overflow-hidden rounded-xl"><ProductPhoto photo={i.photo} category={i.category} sizes="44px" /></span>
                      <span><span className="block font-extrabold">{i.name}</span><span className="text-xs text-slate-400">{i.sku}</span></span>
                    </span>
                  </td>
                  <td className="px-4 text-right tabular-nums">{qty(i.store)}</td>
                  <td className="px-4 text-right tabular-nums">{qty(i.showroom)}</td>
                  <td className={`px-4 text-right font-extrabold whitespace-nowrap tabular-nums ${isLow(i) || isOut(i) ? "text-rust" : ""}`}>{qty(total(i))} <span className="text-xs font-bold text-slate-400">{i.unit}</span></td>
                  <td className="w-40 px-4"><Gauge item={i} /></td>
                  <td className="w-52 px-4">{actions(i)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {found.length > shown.length && (
        <div className="flex justify-center"><button type="button" onClick={() => setLimit(limit + STEP)} className="panel lift rounded-full px-6 py-3 text-sm font-extrabold">Show more <span className="text-slate-400">({found.length - shown.length} left)</span></button></div>
      )}

      <section className="panel rounded-3xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">Latest stock entries</h2>
          <Link href="/erp/stock-history" className="flex items-center gap-1 text-xs font-extrabold text-teal hover:underline">Full history <ArrowRight size={13} /></Link>
        </div>
        <ul className="grid grid-cols-1 gap-x-8 lg:grid-cols-2">
          {moves.map((m) => (
            <li key={m.id} className="flex items-center gap-3 border-b border-slate-100 py-2.5">
              <span className={`w-24 shrink-0 text-right text-sm font-extrabold tabular-nums ${m.qty > 0 ? "text-teal" : "text-rust"}`}>{m.qty > 0 && "+"}{qty(m.qty)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{m.name}</span>
                <span className="block truncate text-xs text-slate-400">{[m.reason, m.ref, PLACE[m.place as Place], when(m.at)].filter(Boolean).join(" · ")}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {open && (
        <StockWindow key={`${open.kind}${open.id}`} reasons={reasons} kind={open.kind} items={items} start={open.id} onClose={() => setOpen(null)} onSaved={setSaved} />
      )}
    </div>
  );
}

/** Moving goods between the two places, or correcting a figure. Shows the result before saving. */
function StockWindow({ kind, items, start, onClose, onSaved, reasons }: { reasons: Reason[]; kind: "move" | "correct"; items: StockItem[]; start: number | null; onClose: () => void; onSaved: (text: string) => void }) {
  const [id, setId] = useState(start ? String(start) : "");
  const [from, setFrom] = useState<Place>(() => {
    const item = items.find((i) => i.id === start);
    return kind === "move" && item && item.store <= 0 && item.showroom > 0 ? "showroom" : "store";
  });
  const [reason, setReason] = useState<string>(reasons[0][0]);
  const [amount, setAmount] = useState("");
  const item = items.find((i) => String(i.id) === id);
  const n = Number(amount) || 0;
  const direction = reasons.find(([r]) => r === reason)?.[1] ?? -1;
  const after = item && {
    store: item.store + (kind === "move" ? (from === "store" ? -n : n) : from === "store" ? direction * n : 0),
    showroom: item.showroom + (kind === "move" ? (from === "showroom" ? -n : n) : from === "showroom" ? direction * n : 0),
  };
  const short = !!after && (after.store < 0 || after.showroom < 0);
  const toggle = (on: boolean) => `flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-sm font-extrabold transition ${on ? "grad-navy border-transparent shadow-lg" : "border-slate-200 hover:border-ink"}`;

  return (
    <Modal eyebrow="Stock" title={kind === "move" ? "Move Stock" : "Use or Correct Stock"} onClose={onClose}>
      {(close) => (
        <ActionForm action={kind === "move" ? transferStock : adjustStock} className="flex flex-col gap-4 p-5"
          onOk={() => { onSaved(kind === "move" ? `${qty(n)} ${item?.unit} of ${item?.name} moved.` : `Stock of ${item?.name} updated.`); close(); }}>
          <label className="block"><span className="label">Which item?</span>
            <select name="itemId" required value={id} onChange={(e) => setId(e.target.value)} className="input !rounded-xl !py-3 !text-base font-bold">
              <option value="" disabled>Select item</option>
              {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </label>

          {kind === "move" ? (
            <div className="grid grid-cols-2 gap-2">
              <input type="hidden" name="from" value={from} />
              <button type="button" aria-pressed={from === "store"} onClick={() => setFrom("store")} className={toggle(from === "store")}>Factory <ArrowRight size={15} /> Showroom</button>
              <button type="button" aria-pressed={from === "showroom"} onClick={() => setFrom("showroom")} className={toggle(from === "showroom")}>Showroom <ArrowRight size={15} /> Factory</button>
            </div>
          ) : (
            <>
              <input type="hidden" name="location" value={from} />
              <input type="hidden" name="reason" value={reason} />
              <div className="grid grid-cols-2 gap-2">
                {(["store", "showroom"] as const).map((key) => <button key={key} type="button" aria-pressed={from === key} onClick={() => setFrom(key)} className={toggle(from === key)}>{PLACE[key]}</button>)}
              </div>
              <div className="flex flex-wrap gap-2">
                {reasons.map(([r]) => (
                  <button key={r} type="button" aria-pressed={reason === r} onClick={() => setReason(r)} className={`rounded-full border px-3.5 py-2 text-xs font-extrabold ${reason === r ? "grad-gold border-transparent text-ink" : "border-slate-200"}`}>{r}</button>
                ))}
              </div>
            </>
          )}

          <label className="block"><span className="label">Quantity{item ? ` (${item.unit})` : ""}</span>
            <input name="qty" type="number" inputMode="decimal" min="0.01" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} className="input !rounded-xl !py-3 !text-2xl font-extrabold" placeholder="0" />
          </label>
          {item && (kind === "move" || direction < 0) && item[from] > 0 && (
            <div className="flex gap-2">
              {([["Half", Math.floor(item[from] / 2)], ["All", item[from]]] as const).map(([label, value]) => (
                <button key={label} type="button" onClick={() => setAmount(String(value))} className="rounded-full bg-slate-100 px-4 py-1.5 text-xs font-extrabold hover:bg-mustard-soft">{label} ({qty(value)})</button>
              ))}
            </div>
          )}

          {after && (
            <div className="grid grid-cols-2 gap-2">
              {(["store", "showroom"] as const).map((key) => (
                <div key={key} className={`rounded-2xl border px-3 py-2 ${after[key] < 0 ? "border-rust bg-rust/5" : "border-slate-200 bg-slate-50"}`}>
                  <p className="text-[0.65rem] font-extrabold tracking-wider text-slate-400 uppercase">{PLACE[key]} after</p>
                  <p className="flex items-baseline gap-1.5 text-sm font-bold"><span className="text-slate-400">{qty(item[key])}</span><ArrowRight size={12} /><span className={`text-lg font-extrabold ${after[key] < 0 ? "text-rust" : ""}`}>{qty(after[key])}</span></p>
                </div>
              ))}
            </div>
          )}
          {short && <p className="text-sm font-bold text-rust">There is not that much in the {from === "store" ? "factory store" : "showroom"}.</p>}
          <button className="btn-gold w-full !py-3.5" disabled={short}>{kind === "move" ? "Move Stock" : "Save Stock Change"}</button>
        </ActionForm>
      )}
    </Modal>
  );
}
