import { ClipboardList, IndianRupee, Package, Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { photoFor } from "@/content/photos";
import type { User } from "@/lib/auth";
import { day, money, qty, today } from "@/lib/format";
import { byId, orderValue } from "@/lib/lookup";
import { read } from "@/lib/store";
import { ProductPhoto } from "./product-photo";
import { Badge } from "./ui";

/** The home screen of the sales team: one big button, their own numbers and what they sold to whom. */
export function SalesHome({ user, denied }: { user: User; denied?: string }) {
  const db = read();
  const parties = byId(db.parties), items = byId(db.items);
  const describe = (lines: { itemId: number; qty: number; rate: number }[]) => ({
    item: items.get(lines[0].itemId)!,
    more: lines.length - 1,
    pieces: lines.reduce((a, l) => a + l.qty, 0),
    price: lines.length === 1 ? lines[0].rate : null,
  });
  const orders = db.orders
    .filter((o) => o.salespersonId === user.id && o.status !== "cancelled")
    .map((o) => ({ key: o.code, href: `/erp/orders/${o.id}`, date: o.orderDate, customer: parties.get(o.customerId)!.name, value: orderValue(o), status: o.status as string, ...describe(o.lines) }));
  const counter = db.invoices
    .filter((i) => i.kind === "counter" && i.createdBy === user.id)
    .map((i) => ({ key: i.code, href: `/erp/history/${i.code}`, date: i.date, customer: parties.get(i.customerId)!.name, value: i.taxable, status: "sold", ...describe(i.lines) }));
  const all = [...orders, ...counter].sort((a, b) => b.date.localeCompare(a.date) || b.key.localeCompare(a.key));
  const month = all.filter((r) => r.date.startsWith(today().slice(0, 7)));
  const sum = (rows: typeof all, f: (r: (typeof all)[number]) => number) => rows.reduce((a, r) => a + f(r), 0);
  const stats = [
    ["Sales today", money(sum(all.filter((r) => r.date === today()), (r) => r.value)), IndianRupee],
    ["Sales this month", money(sum(month, (r) => r.value)), IndianRupee],
    ["Pieces this month", qty(sum(month, (r) => r.pieces)), Package],
    ["Orders still open", String(orders.filter((r) => r.status !== "billed").length), ClipboardList],
  ] as const;

  return (
    <div className="space-y-5">
      {denied && <p className="rounded-2xl bg-rust/10 px-4 py-2 text-sm font-bold text-rust">Your profile does not have access to that screen.</p>}
      <Link href="/erp/sale" className="group relative flex h-40 items-center overflow-hidden rounded-[2rem] bg-denim p-6 text-white shadow-lg sm:p-8">
        <Image src="/images/metal-id.jpg" alt="" fill priority sizes="(min-width:1024px) 75vw, 100vw" className="object-cover" />
        <span className="absolute inset-0 bg-gradient-to-r from-denim via-denim/80 to-denim/20" />
        <span className="relative flex items-center gap-4">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-mustard text-ink"><Plus size={28} /></span>
          <span><span className="block font-display text-3xl font-semibold">New Sale</span><span className="text-sm text-white/75">Book an order or sell from stock</span></span>
        </span>
      </Link>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {stats.map(([label, value, Icon]) => (
          <div key={label} className="rounded-3xl bg-white p-5 shadow-sm">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-mustard-soft"><Icon size={18} /></span>
            <p className="mt-3 text-2xl font-extrabold tabular-nums">{value}</p>
            <p className="text-xs font-bold text-slate-400">{label}</p>
          </div>
        ))}
      </div>
      <section className="rounded-3xl bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-extrabold">My recent sales</h2>
          <Link href="/erp/history" className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-extrabold">Sales History</Link>
        </div>
        {!all.length && <p className="py-6 text-center text-sm text-slate-400">No sales yet. Use New Sale above.</p>}
        <ul className="divide-y divide-slate-100">
          {all.slice(0, 8).map((r) => {
            const photo = photoFor(r.item);
            const row = (
              <span className="grid grid-cols-[auto_1fr_auto] items-center gap-3 py-2.5 md:grid-cols-[auto_minmax(0,1.3fr)_minmax(0,1.6fr)_6rem_6rem_8rem_8rem]">
                <span className="denim relative size-12 overflow-hidden rounded-xl"><ProductPhoto photo={photo} category={r.item.category} sizes="48px" /></span>
                <span className="min-w-0"><span className="block truncate text-sm font-extrabold">{r.customer}</span><span className="text-xs text-slate-400">{r.key}, {day(r.date)}</span></span>
                <span className="hidden truncate text-sm md:block">{r.item.name}{r.more > 0 && ` +${r.more} more`}</span>
                <span className="hidden text-right text-sm md:block"><strong>{qty(r.pieces)}</strong><span className="block text-xs text-slate-400">pieces</span></span>
                <span className="hidden text-right text-sm md:block">{r.price === null ? "Mixed" : money(r.price)}<span className="block text-xs text-slate-400">price each</span></span>
                <span className="text-right text-sm font-extrabold tabular-nums">{money(r.value)}<span className="block text-xs font-normal text-slate-400">before GST</span></span>
                <span className="hidden text-right md:block"><Badge status={r.status} /></span>
              </span>
            );
            return <li key={r.key}><Link prefetch={false} href={r.href} className="block rounded-xl hover:bg-slate-50">{row}</Link></li>;
          })}
        </ul>
      </section>
    </div>
  );
}
