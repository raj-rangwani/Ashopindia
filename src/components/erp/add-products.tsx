"use client";

import { Check, Factory, Minus, Plus, Search, ShoppingCart, Store, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { saveSale } from "@/app/erp/actions";
import { GST_STATES } from "@/lib/constants";
import { money, qty as show } from "@/lib/format";
import type { Customer } from "@/lib/lists";
import { computeTotals } from "@/lib/money";
import { ActionForm } from "./action-form";
import { ProductPhoto } from "./product-photo";

export type Product = { id: number; code: string; name: string; category: string; unit: string; price: number; gst: number; stock: number; photo: string | null };
type Line = { itemId: number; qty: string; rate: string; note: string };

const day = (add: number) => new Date(Date.now() + 5.5 * 3600e3 + add * 864e5).toISOString().slice(0, 10);
/** Two presses on one product inside this time take it out of the cart again. */
const DOUBLE_PRESS_MS = 400;

export function AddProducts({ start, products, initial, from, who, days }: {
  who?: string; days: number;
  start: "order" | "stock"; products: Product[]; initial?: Customer; from?: { customer: string; lines: { itemId: number; qty: number; rate: number }[] };
}) {
  const [mode, setMode] = useState(start);
  const [name, setName] = useState(from?.customer ?? who ?? "");
  const [matches, setMatches] = useState<Customer[]>(initial ? [initial] : []);
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState("All");
  const [lines, setLines] = useState<Line[]>(() => from?.lines.map((l) => ({ itemId: l.itemId, qty: String(l.qty), rate: String(l.rate), note: "" })) ?? []);
  const [due, setDue] = useState(day(days));
  const dialog = useRef<HTMLDialogElement>(null);
  const nameBox = useRef<HTMLInputElement>(null);
  const lastPress = useRef({ id: 0, at: 0 });

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const customer = matches.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());
  // A few names are fetched for what has been typed, so thousands of customers cost nothing here.
  useEffect(() => {
    const typed = name.trim();
    if (!typed) return;
    const stop = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/customers?q=${encodeURIComponent(typed)}`, { signal: stop.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then(setMatches)
        .catch(() => {}); // cancelled by the next keystroke; the server still matches the name on saving
    }, 200);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [name]);
  const categories = ["All", ...new Set(products.map((p) => p.category))];
  const shown = products.filter((p) => (category === "All" || p.category === category) && `${p.name} ${p.code} ${p.category}`.toLowerCase().includes(term.trim().toLowerCase()));
  const totals = computeTotals(lines.map((l) => ({ qty: Number(l.qty) || 0, rate: Number(l.rate) || 0, gstRate: byId.get(l.itemId)!.gst })), false);
  const pieces = lines.reduce((a, l) => a + (Number(l.qty) || 0), 0);
  const count = `${lines.length} product${lines.length === 1 ? "" : "s"}`;
  const short = (l: Line) => mode === "stock" && Number(l.qty) > byId.get(l.itemId)!.stock;
  const ready = lines.length > 0 && !lines.some(short);
  const confirmLabel = mode === "order" ? "Confirm Order" : "Confirm Sale";

  const patch = (itemId: number, change: Partial<Line>) => setLines((all) => all.map((l) => (l.itemId === itemId ? { ...l, ...change } : l)));
  const remove = (itemId: number) => setLines((all) => all.filter((l) => l.itemId !== itemId));
  const add = (p: Product) => {
    const usual = p.unit === "Pcs" ? 100 : 10;
    const first = mode === "stock" ? Math.min(usual, p.stock) : usual;
    setLines((all) => (all.some((l) => l.itemId === p.id) ? all : [...all, { itemId: p.id, qty: String(first), rate: String(p.price), note: "" }]));
  };
  const press = (p: Product, at: number) => {
    const twice = lastPress.current.id === p.id && at - lastPress.current.at < DOUBLE_PRESS_MS;
    lastPress.current = twice ? { id: 0, at: 0 } : { id: p.id, at };
    if (twice) remove(p.id);
    else add(p);
  };
  const repeat = () => {
    const last = customer!.last!;
    setLines(last.lines.filter((l) => byId.has(l.itemId)).map((l) => ({ itemId: l.itemId, qty: String(l.qty), rate: String(l.rate), note: "" })));
  };

  const openCart = () => {
    dialog.current?.showModal();
    // The customer first; once that is known, the first quantity.
    (name.trim() ? dialog.current?.querySelector<HTMLInputElement>('input[name="qty"]') : nameBox.current)?.focus();
  };
  // "Repeat Order" lands here with the cart already filled, so show it.
  useEffect(() => { if (from) openCart(); }, []);

  /** Enter moves to the next box; only Ctrl + Enter confirms, so nothing is saved by accident. */
  const keys = (e: React.KeyboardEvent) => {
    const box = e.target;
    if (e.key !== "Enter" || !(box instanceof HTMLInputElement) || !box.form) return;
    e.preventDefault();
    if (e.ctrlKey) {
      if (ready) box.form.requestSubmit();
      return;
    }
    const boxes = [...box.form.querySelectorAll<HTMLInputElement>('input:not([type="hidden"]):not([type="checkbox"])')];
    boxes[boxes.indexOf(box) + 1]?.focus();
  };

  return (
    <div className="pb-28">
      <div className="panel z-20 flex flex-wrap items-center gap-3 !border-b-2 !border-b-mustard px-4 py-3 md:sticky md:top-16">
        <div className="mr-auto">
          <h1 className="font-display text-3xl font-semibold">Add Products</h1>
          <p className="text-xs text-slate-500">Tap to add, double tap to remove{who && name && <strong className="ml-1.5 rounded-full bg-mustard-soft px-2 py-0.5 text-ink">For {name}</strong>}</p>
        </div>
        <div role="radiogroup" aria-label="Type of sale" className="flex rounded-full border border-slate-200 bg-white p-1 shadow-inner">
          {([["order", Factory, "Make Order"], ["stock", Store, "Sell from Stock"]] as const).map(([value, Icon, label]) => (
            <button key={value} type="button" role="radio" aria-checked={mode === value} onClick={() => setMode(value)}
              className={`flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-extrabold whitespace-nowrap transition ${mode === value ? "grad-navy" : "text-slate-500 hover:text-ink"}`}>
              <Icon size={16} className="max-sm:hidden" /> {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={openCart} aria-label={`Open cart, ${count}`} className="grad-navy lift relative flex size-12 items-center justify-center rounded-full">
          <ShoppingCart size={21} />
          {/* A new key on every change replays the little jump. */}
          {lines.length > 0 && <span key={lines.length} className="absolute -top-1 -right-1 flex h-6 min-w-6 animate-pop items-center justify-center rounded-full bg-mustard px-1.5 text-xs font-extrabold text-ink ring-2 ring-white">{lines.length}</span>}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="relative w-full sm:w-72">
          <Search size={15} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400" />
          <input className="input !rounded-full !bg-white !py-2.5 !pl-10" placeholder="Search product, press Enter to add" aria-label="Search product" value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              const first = shown.find((p) => mode === "order" || p.stock > 0);
              if (first) { add(first); setTerm(""); }
            }} />
        </label>
        {categories.map((c) => (
          <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={`lift rounded-full px-3.5 py-2 text-xs font-extrabold ${category === c ? "grad-navy" : "border border-slate-200 bg-white"}`}>{c}</button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {shown.map((p) => {
          const line = lines.find((l) => l.itemId === p.id);
          const out = p.stock <= 0;
          return (
            <button key={p.id} type="button" aria-pressed={!!line} disabled={mode === "stock" && out && !line} onClick={(e) => press(p, e.timeStamp)}
              className={`panel lift group relative flex touch-manipulation flex-col overflow-hidden !border-[3px] text-left select-none active:scale-[0.97] disabled:opacity-45 ${line ? "!border-mustard ring-4 ring-mustard/30" : "!border-white"}`}>
              <span className="denim relative block aspect-[4/3] w-full overflow-hidden"><span className="absolute inset-0 transition-transform duration-300 group-hover:scale-110"><ProductPhoto photo={p.photo} category={p.category} sizes="(min-width:1280px) 20vw, (min-width:768px) 30vw, 50vw" /></span><span className="absolute inset-0 bg-gradient-to-t from-ink/45 via-transparent to-mustard/10" /></span>
              {line && <span className="grad-gold absolute top-2 right-2 flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-extrabold"><Check size={13} /> {show(Number(line.qty) || 0)} {p.unit}</span>}
              <span className="flex w-full flex-1 flex-col p-3">
                <span className="line-clamp-2 min-h-10 text-sm leading-snug font-extrabold">{p.name}</span>
                <span className="mt-1.5 text-lg font-extrabold tabular-nums">{money(p.price)}<span className="text-xs font-bold text-slate-400"> / {p.unit === "Pcs" ? "pc" : p.unit}</span></span>
                <span className={`mt-1.5 self-start rounded-full px-2.5 py-1 text-xs font-extrabold ${out ? "bg-rust/10 text-rust" : "bg-teal-soft text-teal"}`}>{out ? "Out of stock" : `In stock: ${show(p.stock)}`}</span>
              </span>
            </button>
          );
        })}
      </div>
      {!shown.length && <p className="rounded-3xl bg-white p-10 text-center text-sm text-slate-400">No product matches.</p>}

      <button type="button" onClick={openCart} className={`lift shine !fixed right-4 bottom-4 z-30 flex items-center gap-3 rounded-full py-2.5 pr-6 pl-2.5 text-left ring-4 ring-white/70 sm:right-6 sm:bottom-6 ${lines.length ? "grad-gold" : "grad-navy"}`}>
        <span className="flex size-11 items-center justify-center rounded-full bg-white text-ink"><Check size={22} /></span>
        <span className="leading-tight">
          <span className="block text-base font-extrabold">{confirmLabel}</span>
          <span className="block text-xs font-bold opacity-75">{lines.length ? `${count}, ${money(totals.total / 100)}` : "Cart is empty"}</span>
        </span>
      </button>

      <dialog ref={dialog} aria-labelledby="cart-title" onKeyDown={keys} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
        className="m-auto w-[min(96vw,44rem)] overflow-hidden rounded-3xl bg-white p-0 text-ink shadow-2xl backdrop:bg-denim/60 open:animate-rise">
        <ActionForm action={saveSale} className="flex max-h-[92dvh] flex-col [&>p]:px-5 [&>p:not(:empty)]:pb-3">
          <input type="hidden" name="mode" value={mode} />
          <div className="grad-navy weave flex items-center gap-3 border-b-2 border-mustard px-5 py-3.5">
            <span className="grad-gold flex size-10 items-center justify-center rounded-2xl"><ShoppingCart size={19} /></span>
            <div className="mr-auto">
              <h2 id="cart-title" className="text-lg leading-tight font-extrabold">Your Cart</h2>
              <p className="text-xs font-bold text-white/70">{mode === "order" ? "New order: the factory will make it" : "Sale from stock: goods go now and the bill is made"}</p>
            </div>
            <button type="button" aria-label="Close cart" onClick={() => dialog.current?.close()} className="rounded-full bg-white/10 p-2 hover:bg-white/25"><X size={18} /></button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <section>
              <label>
                <span className="label">Sold to (customer name)</span>
                <input ref={nameBox} name="customerName" list="customers" className="input !rounded-xl !py-3 !text-base font-bold" autoComplete="off" required maxLength={120}
                  placeholder="Type the name" value={name} onChange={(e) => setName(e.target.value)} />
                <datalist id="customers">{matches.map((c) => <option key={c.id} value={c.name}>{c.city}</option>)}</datalist>
              </label>
              {customer ? (
                <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <Check size={14} className="text-teal" /> {[customer.city, customer.phone].filter(Boolean).join(", ")}
                  {customer.last && <button type="button" onClick={repeat} className="rounded-full bg-teal-soft px-3 py-1.5 font-extrabold text-teal">Repeat last order ({customer.last.code})</button>}
                </p>
              ) : name.trim() && (
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  <p className="text-xs font-bold text-teal sm:col-span-3">New customer: will be saved with this sale.</p>
                  <input name="phone" className="input" placeholder="Phone" aria-label="Customer phone" inputMode="tel" />
                  <input name="city" className="input" placeholder="City" aria-label="Customer city" />
                  <select name="state_code" className="input" aria-label="Customer state" defaultValue="24">
                    {Object.entries(GST_STATES).map(([code, state]) => <option key={code} value={code}>{state}</option>)}
                  </select>
                </div>
              )}
            </section>

            {!lines.length && <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-400">The cart is empty. Close this and tap a product to add it.</p>}
            <ul className="space-y-3">
              {lines.map((l) => {
                const p = byId.get(l.itemId)!;
                const pcs = p.unit === "Pcs";
                const step = pcs ? 100 : 10;
                const now = Number(l.qty) || 0;
                const bump = (by: number) => { if (now + by > 0) patch(p.id, { qty: String(Math.round((now + by) * 100) / 100) }); };
                return (
                  <li key={l.itemId} className={`rounded-2xl border p-3 ${short(l) ? "border-rust" : "border-slate-200"}`}>
                    <input type="hidden" name="itemId" value={l.itemId} />
                    <div className="flex items-center gap-3">
                      <span className="denim relative size-12 shrink-0 overflow-hidden rounded-xl"><ProductPhoto photo={p.photo} category={p.category} sizes="48px" /></span>
                      <p className="mr-auto min-w-0 text-sm leading-snug font-extrabold">{p.name}<span className="block text-xs font-bold text-slate-400">In stock: {show(p.stock)} {p.unit}</span></p>
                      <button type="button" aria-label={`Remove ${p.name}`} onClick={() => remove(p.id)} className="rounded-full p-2 text-slate-400 hover:bg-rust/10 hover:text-rust"><Trash2 size={16} /></button>
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 items-end gap-3 sm:grid-cols-[13rem_9rem_1fr]">
                      <div>
                        <span className="label">{pcs ? "Quantity (pieces)" : `Quantity (${p.unit})`}</span>
                        <div className="flex overflow-hidden rounded-xl border border-slate-300 focus-within:border-teal">
                          <button type="button" aria-label={`${step} less of ${p.name}`} onClick={() => bump(-step)} className="bg-slate-100 px-3 hover:bg-mustard-soft"><Minus size={15} /></button>
                          <input name="qty" type="number" inputMode="decimal" min="0.01" step="0.01" required aria-label={`Quantity of ${p.name}`} value={l.qty} onChange={(e) => patch(p.id, { qty: e.target.value })}
                            className="w-full min-w-0 [appearance:textfield] py-2 text-center text-base font-extrabold outline-none [&::-webkit-inner-spin-button]:appearance-none" />
                          <button type="button" aria-label={`${step} more of ${p.name}`} onClick={() => bump(step)} className="bg-slate-100 px-3 hover:bg-mustard-soft"><Plus size={15} /></button>
                        </div>
                      </div>
                      <label>
                        <span className="label">Price each (₹)</span>
                        <input name="rate" type="number" inputMode="decimal" min="0" step="0.01" required className="input !rounded-xl !py-2 !text-base font-bold" value={l.rate} onChange={(e) => patch(p.id, { rate: e.target.value })} />
                      </label>
                      <p className="col-span-2 text-right text-lg font-extrabold tabular-nums sm:col-span-1">{money(now * (Number(l.rate) || 0))}</p>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {(pcs ? [500, 1000] : [25, 50]).map((n) => <button key={n} type="button" onClick={() => bump(n)} className="rounded-full bg-slate-100 px-2.5 py-1 text-[0.7rem] font-extrabold hover:bg-mustard-soft">+{show(n)}</button>)}
                      {Number(l.rate) !== p.price && <button type="button" onClick={() => patch(p.id, { rate: String(p.price) })} className="ml-auto text-xs font-bold text-teal underline">Use usual price {money(p.price)}</button>}
                    </div>
                    {short(l) && <p className="mt-1.5 text-xs font-bold text-rust">Only {show(p.stock)} in stock. Lower the quantity or use Make Order.</p>}
                    {mode === "order" ? <input name="note" className="input mt-2" placeholder="Colour, finish or design (optional)" aria-label={`Note for ${p.name}`} maxLength={200} value={l.note} onChange={(e) => patch(p.id, { note: e.target.value })} /> : <input type="hidden" name="note" value="" />}
                  </li>
                );
              })}
            </ul>

            {mode === "order" && (
              <section className="space-y-2.5 rounded-2xl bg-slate-50 p-3">
                <span className="label">Deliver by</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[...new Set([days, 7, 14, 21, 30])].sort((a, b) => a - b).map((n) => <button key={n} type="button" aria-pressed={due === day(n)} onClick={() => setDue(day(n))} className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${due === day(n) ? "bg-ink text-white" : "bg-white"}`}>{n} days</button>)}
                  <input type="date" name="dueDate" aria-label="Delivery date" className="input !w-auto" min={day(0)} value={due} onChange={(e) => setDue(e.target.value)} required />
                </div>
                <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" name="urgent" value="1" /> Urgent order</label>
                <input name="notes" className="input" placeholder="Note for the factory (optional)" aria-label="Note for the factory" maxLength={1000} />
              </section>
            )}
          </div>

          <div className="border-t border-slate-100 bg-slate-50 px-5 py-3.5">
            <div className="flex items-end justify-between gap-3">
              <p className="text-xs font-bold text-slate-500">{count}, {show(pieces)} pieces<br />Before GST {money(totals.taxable / 100)} + GST {money(totals.tax / 100)}</p>
              <p className="text-3xl font-extrabold tabular-nums">{money(totals.total / 100)}</p>
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => dialog.current?.close()} className="rounded-full border border-slate-300 bg-white px-5 text-sm font-extrabold whitespace-nowrap hover:border-ink">Add more</button>
              <button className="btn-gold flex-1 !py-3.5" disabled={!ready}><Check size={17} /> {confirmLabel}{mode === "stock" && <span className="max-sm:hidden"> and Make Bill</span>}</button>
            </div>
          </div>
        </ActionForm>
      </dialog>
    </div>
  );
}
