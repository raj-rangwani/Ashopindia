"use client";

import { ArrowUpRight, Boxes, CheckCircle2, Eye, LayoutGrid, List, Pencil, Plus, Search } from "lucide-react";
import { useState } from "react";
import { FilterSelect } from "@/components/erp/filters";
import { PageHero } from "@/components/erp/page-hero";
import { ProductPhoto } from "@/components/erp/product-photo";
import { CATEGORY_PHOTO, DEFAULT_PHOTO } from "@/content/photos";
import { CATEGORIES, RAW_CATEGORY } from "@/lib/constants";
import { compactMoney, money, qty } from "@/lib/format";
import type { Item } from "@/lib/types";
import { ProductWindow } from "./product-window";

export type Row = Omit<Item, "photoVersion"> & {
  picture: string | null; standard: string | null; uploaded: boolean; store: number; showroom: number;
};

const total = (i: Row) => i.store + i.showroom;
const isOut = (i: Row) => total(i) <= 0;
const isLow = (i: Row) => !isOut(i) && i.reorderLevel > 0 && total(i) <= i.reorderLevel;
const price = (i: Row) => (i.kind === "raw" ? i.purchasePrice : i.salePrice);

const STOCK = [
  ["", "All stock", () => true],
  ["in", "In stock", (i: Row) => !isOut(i) && !isLow(i)],
  ["low", "Running low", isLow],
  ["out", "Out of stock", isOut],
] as const;
const SORTS: Record<string, (a: Row, b: Row) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  cheap: (a, b) => price(a) - price(b),
  costly: (a, b) => price(b) - price(a),
  stock: (a, b) => total(a) - total(b),
};
const STEP = 24;

/** "Out of stock" or "Running low"; nothing while there is enough. */
function StockTag({ item, className = "" }: { item: Row; className?: string }) {
  if (!isOut(item) && !isLow(item)) return null;
  return (
    <span className={`rounded-full bg-rust px-2.5 py-1 text-[0.65rem] font-extrabold whitespace-nowrap text-white shadow ${className}`}>
      {isOut(item) ? "Out of stock" : "Running low"}
    </span>
  );
}

function StockBar({ item }: { item: Row }) {
  const scale = Math.max(total(item), item.reorderLevel * 3, 1);
  return (
    <div>
      <div className="relative flex h-1.5 rounded-full bg-slate-100">
        <span className={`h-full rounded-l-full ${isLow(item) ? "bg-rust" : "bg-ink"}`} style={{ width: `${(Math.max(item.store, 0) / scale) * 100}%` }} />
        <span className="h-full rounded-r-full bg-mustard" style={{ width: `${(Math.max(item.showroom, 0) / scale) * 100}%` }} />
      </div>
      <p className="mt-1.5 flex justify-between text-[0.68rem] font-semibold text-slate-500">
        <span className="flex items-center gap-1"><i className={`size-1.5 rounded-full ${isLow(item) ? "bg-rust" : "bg-ink"}`} />Factory {qty(item.store)}</span>
        <span className="flex items-center gap-1"><i className="size-1.5 rounded-full bg-mustard" />Showroom {qty(item.showroom)}</span>
      </p>
    </div>
  );
}

export function Catalogue({ items, canEdit, seesMoney, units, find }: { items: Row[]; canEdit: boolean; seesMoney: boolean; units: string[]; find: string }) {
  const [term, setTerm] = useState(find);
  const [category, setCategory] = useState("All");
  const [stock, setStock] = useState<string>("");
  const [sort, setSort] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [limit, setLimit] = useState(STEP);
  const [open, setOpen] = useState<number | "new" | null>(null);
  const [saved, setSaved] = useState("");
  const current = items.find((i) => i.id === open);

  /** Any change of filter starts the list from the top again. */
  const narrow = <T,>(set: (v: T) => void) => (v: T) => { set(v); setLimit(STEP); };
  const pickCategory = narrow(setCategory), pickStock = narrow(setStock), search = narrow(setTerm);
  const clear = () => { pickCategory("All"); pickStock(""); search(""); setSaved(""); };

  const wanted = term.trim().toLowerCase();
  const matching = items.filter((i) => (category === "All" || i.category === category) && `${i.name} ${i.sku} ${i.hsn}`.toLowerCase().includes(wanted));
  const rule = STOCK.find(([key]) => key === stock)![2];
  const found = matching.filter(rule);
  if (sort) found.sort(SORTS[sort]);
  const shown = found.slice(0, limit);

  const value = items.reduce((a, i) => a + Math.max(total(i), 0) * price(i), 0);
  const stats = [
    { label: "All products", value: items.length },
    { label: "Ready to sell", value: items.filter((i) => i.kind === "finished" && !isOut(i)).length },
    { label: "Low or out of stock", value: items.filter((i) => isLow(i) || isOut(i)).length, alert: items.some(isOut) },
    ...(seesMoney ? [{ label: "Stock value", value: compactMoney(value) }] : []),
  ];
  const categories = ["All", ...CATEGORIES, RAW_CATEGORY].filter((c) => c === "All" || items.some((i) => i.category === c));
  const Action = canEdit ? Pencil : Eye;
  const action = canEdit ? "Edit" : "View";

  return (
    <div className="space-y-4">
      <PageHero
        eyebrow="Catalogue" title="Products and Prices" photo="/images/metal-id.jpg" stats={stats}
        action={canEdit && <button onClick={() => setOpen("new")} className="btn-gold"><Plus size={16} /> Add Product</button>}
      />

      {saved && (
        <p role="status" className="flex flex-wrap items-center gap-2 rounded-2xl border border-mustard/50 bg-mustard-soft/60 px-4 py-2.5 text-sm font-bold">
          <CheckCircle2 size={17} /> {saved} is saved.
          <button onClick={clear} className="ml-auto underline underline-offset-4">Show all products</button>
        </p>
      )}

      <div className="flex gap-3 overflow-x-auto px-1 pt-1 pb-2">
        {categories.map((c) => {
          const on = category === c;
          const count = c === "All" ? items.length : items.filter((i) => i.category === c).length;
          return (
            <button key={c} onClick={() => pickCategory(c)} aria-pressed={on}
              className={`lift grad-navy group relative h-24 min-w-28 flex-1 overflow-hidden rounded-2xl text-left ring-offset-2 ${on ? "ring-2 ring-mustard" : ""}`}>
              {c === "All" ? (
                <Boxes size={56} strokeWidth={1} className="absolute top-2 right-2 text-mustard/50" />
              ) : (
                <span className="absolute inset-0 transition-transform duration-500 group-hover:scale-110">
                  <ProductPhoto photo={c === RAW_CATEGORY ? DEFAULT_PHOTO : (CATEGORY_PHOTO[c] ?? null)} category={c} sizes="160px" />
                </span>
              )}
              <span className={`absolute inset-0 bg-gradient-to-t from-[#17233a] to-transparent ${on ? "via-[#17233a]/30" : "via-[#17233a]/55"}`} />
              <span className="absolute inset-x-3 bottom-2 text-white">
                <span className="block truncate text-sm font-extrabold">{c === "All" ? "Everything" : c}</span>
                <span className={`text-[0.65rem] font-bold ${on ? "text-mustard" : "text-white/70"}`}>{count} product{count === 1 ? "" : "s"}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="panel flex flex-wrap items-center gap-2.5 rounded-3xl p-3">
        <label className="relative min-w-56 flex-1">
          <Search size={16} className="absolute top-1/2 left-4 -translate-y-1/2 text-slate-400" />
          <input value={term} onChange={(e) => search(e.target.value)} placeholder="Search by name, code or HSN" aria-label="Search products"
            className="w-full rounded-2xl border border-slate-200 bg-white py-3 pr-4 pl-11 text-sm font-semibold outline-none focus:border-teal focus:ring-3 focus:ring-teal/15" />
        </label>
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-slate-100 p-1">
          {STOCK.map(([key, label, test]) => (
            <button key={key} onClick={() => pickStock(key)} aria-pressed={stock === key}
              className={`rounded-xl px-3 py-2 text-xs font-extrabold whitespace-nowrap transition ${stock === key ? "grad-navy shadow-md" : "text-slate-500 hover:text-ink"}`}>
              {label} <span className={stock === key ? "text-mustard" : "text-slate-400"}>{matching.filter(test).length}</span>
            </button>
          ))}
        </div>
        <div className="flex">
          <FilterSelect label="Sort by" value={sort} onChange={narrow(setSort)} all="Category"
            options={[["name", "Name A to Z"], ["cheap", "Lowest price"], ["costly", "Highest price"], ["stock", "Least stock"]]} />
        </div>
        <div className="flex rounded-2xl bg-slate-100 p-1">
          {([["grid", LayoutGrid], ["list", List]] as const).map(([v, Icon]) => (
            <button key={v} onClick={() => setView(v)} aria-label={`${v === "grid" ? "Picture" : "List"} view`} aria-pressed={view === v}
              className={`rounded-xl p-2.5 ${view === v ? "grad-navy shadow-md" : "text-slate-400 hover:text-ink"}`}><Icon size={16} /></button>
          ))}
        </div>
      </div>

      {!found.length ? (
        <div className="panel rounded-3xl p-10 text-center">
          <p className="font-display text-xl font-semibold">No products match</p>
          <button onClick={clear} className="mt-3 text-sm font-extrabold underline underline-offset-4">Show all products</button>
        </div>
      ) : view === "grid" ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {shown.map((i) => (
            <li key={i.id}>
              <button onClick={() => setOpen(i.id)} aria-label={`${action} ${i.name}`} className="panel lift group flex h-full w-full flex-col overflow-hidden rounded-3xl text-left">
                <span className="denim relative block aspect-[4/3] w-full shrink-0 overflow-hidden">
                  <span className="absolute inset-0 transition-transform duration-500 group-hover:scale-110">
                    <ProductPhoto photo={i.picture} category={i.category} sizes="(min-width:1280px) 22vw, (min-width:1024px) 28vw, (min-width:640px) 45vw, 90vw" />
                  </span>
                  <span className="absolute inset-0 bg-gradient-to-t from-[#17233a]/70 via-transparent to-transparent" />
                  <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-1 text-[0.65rem] font-extrabold shadow">{i.category}</span>
                  <StockTag item={i} className="absolute top-3 right-3" />
                  <span className="grad-gold absolute right-3 bottom-3 rounded-xl px-3 py-1.5 text-sm font-extrabold text-ink shadow-lg">
                    {money(price(i))} <span className="text-[0.65rem] font-bold">/ {i.unit}</span>
                  </span>
                  <span className="absolute bottom-3.5 left-3 text-[0.65rem] font-extrabold tracking-[0.14em] text-white/85">{i.sku}</span>
                </span>
                <span className="flex flex-1 flex-col p-4">
                  <span className="line-clamp-2 min-h-11 font-display text-[1.05rem] leading-snug font-semibold">{i.name}</span>
                  <span className="mt-2 mb-3 flex items-end justify-between gap-2">
                    <span><span className="text-2xl font-extrabold tabular-nums">{qty(total(i))}</span> <span className="text-xs font-bold text-slate-400">{i.unit} in stock</span></span>
                    <span className="rounded-lg bg-slate-100 px-2 py-1 text-[0.65rem] font-extrabold text-slate-500">GST {i.gstRate}%</span>
                  </span>
                  <StockBar item={i} />
                  <span className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-extrabold">
                    <span className="flex items-center gap-1.5"><Action size={13} /> {action} product</span>
                    <span className="flex size-7 items-center justify-center rounded-full bg-slate-100 transition group-hover:bg-mustard"><ArrowUpRight size={14} /></span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="panel overflow-hidden rounded-3xl">
          <div className="grad-navy hidden grid-cols-[minmax(0,1fr)_9rem_7rem_7rem_7rem_2.5rem] gap-4 px-4 py-3 text-[0.65rem] font-extrabold tracking-[0.14em] uppercase lg:grid">
            <span>Product</span><span>Category</span><span className="text-right">Factory</span><span className="text-right">Showroom</span><span className="text-right">Price</span><span />
          </div>
          <ul className="divide-y divide-slate-100">
            {shown.map((i) => (
              <li key={i.id}>
                <button onClick={() => setOpen(i.id)} aria-label={`${action} ${i.name}`}
                  className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 text-left transition hover:bg-mustard-soft/30 lg:grid-cols-[minmax(0,1fr)_9rem_7rem_7rem_7rem_2.5rem]">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="denim relative h-14 w-[4.5rem] shrink-0 overflow-hidden rounded-xl"><ProductPhoto photo={i.picture} category={i.category} sizes="72px" /></span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-extrabold">{i.name}</span>
                      <span className="block truncate text-xs text-slate-400">{i.sku} · GST {i.gstRate}%{i.hsn && ` · HSN ${i.hsn}`}</span>
                      <StockTag item={i} className="mt-1 inline-block" />
                    </span>
                  </span>
                  <span className="hidden text-xs font-bold text-slate-500 lg:block">{i.category}</span>
                  <span className="hidden text-right text-sm font-bold tabular-nums lg:block">{qty(i.store)}</span>
                  <span className="hidden text-right text-sm font-bold tabular-nums lg:block">{qty(i.showroom)}</span>
                  <span className="text-right">
                    <span className="block text-sm font-extrabold tabular-nums">{money(price(i))}</span>
                    <span className="block text-xs text-slate-400 lg:hidden">{qty(total(i))} {i.unit}</span>
                  </span>
                  <span className="hidden size-8 items-center justify-center rounded-full bg-slate-100 group-hover:bg-mustard lg:flex"><Action size={13} /></span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {found.length > shown.length && (
        <div className="flex justify-center pt-1">
          <button onClick={() => setLimit(limit + STEP)} className="panel lift rounded-full px-6 py-3 text-sm font-extrabold">
            Show more products <span className="text-slate-400">({found.length - shown.length} left)</span>
          </button>
        </div>
      )}

      {open !== null && (current || open === "new") && (
        <ProductWindow
          key={open} units={units} product={current} canEdit={canEdit} onClose={() => setOpen(null)}
          onSaved={(name) => {
            // A new product is searched for, so that it is on screen whatever the filters were.
            if (open === "new") { setCategory("All"); setStock(""); search(name); }
            setSaved(name);
          }}
        />
      )}
    </div>
  );
}
