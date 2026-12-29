import { ArrowLeft, Check, MessageCircle, Phone, Printer, Repeat } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { billOrder, cancelOrder, makeBalance, startProduction } from "@/app/erp/actions";
import { ActionForm } from "@/components/erp/action-form";
import { dueText } from "@/components/erp/page-hero";
import { PrintButton } from "@/components/erp/print-button";
import { ProductPhoto } from "@/components/erp/product-photo";
import { Badge } from "@/components/erp/ui";
import { photoFor } from "@/content/photos";
import { ACCESS, can, mine } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { day, money, qty, today, when } from "@/lib/format";
import { byId, orderValue } from "@/lib/lookup";
import { plannedFor, stockOf } from "@/lib/services";
import { read } from "@/lib/store";

const PANEL = "rounded-3xl bg-white p-5 shadow-sm";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(ACCESS.orders);
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const db = read();
  const order = db.orders.find((o) => o.id === id);
  if (!order || !mine(user, order.salespersonId)) notFound();
  const items = byId(db.items), users = byId(db.users);
  const customer = db.parties.find((p) => p.id === order.customerId)!;
  const open = ["new", "in_production", "ready"].includes(order.status);
  const lines = order.lines.map((l) => {
    const item = items.get(l.itemId)!;
    return { ...l, item, stock: stockOf(db, l.itemId, "store"), planned: plannedFor(db, l.id), jobs: db.jobs.filter((j) => j.lineId === l.id) };
  });
  const bills = db.invoices.filter((i) => i.orderId === id).map((i) => ({ ...i, status: db.tallyJobs.find((t) => t.type === "sales" && t.refId === i.id)!.status }));
  const history = db.activity.filter((a) => a.entity === "order" && a.entityId === id).reverse();
  const steps = ["Order booked", "Being made", "Ready to bill", "Bill made"];
  const reached = { new: 0, in_production: 1, ready: 2, billed: 3, cancelled: -1 }[order.status];
  const value = orderValue(order);
  const share = `https://wa.me/?text=${encodeURIComponent(
    `Ashop order ${order.code} for ${customer.name}\n${lines.map((l) => `${l.item.name}: ${qty(l.qty)} ${l.item.unit} at ${money(l.rate)}`).join("\n")}\nValue before GST: ${money(value)}\nDelivery: ${day(order.dueDate)}`,
  )}`;

  return (
    <div className="space-y-5">
      <Link href="/erp/orders" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 print:hidden"><ArrowLeft size={15} /> All orders</Link>

      <section className="denim rounded-[2rem] p-6 text-white sm:p-8 print:rounded-none print:bg-none print:p-0 print:text-black">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold tracking-[0.2em] text-mustard uppercase">{order.code} · booked {day(order.orderDate)} by {users.get(order.salespersonId!)?.name}</p>
            <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl"><Link href={`/erp/customers/${customer.id}`} title="See all orders and stock sales of this customer" className="underline-offset-8 hover:underline">{customer.name}</Link></h1>
            <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-white/70 print:text-black">
              {customer.city}
              {customer.phone && <a href={`tel:${customer.phone}`} className="flex items-center gap-1 font-bold"><Phone size={13} />{customer.phone}</a>}
              <span>Delivery {day(order.dueDate)}{open && <strong className={order.dueDate < today() ? "text-[#ffc7b5]" : "text-mustard"}> ({dueText(order.dueDate, today())})</strong>}</span>
              {order.priority === "urgent" && <Badge status="urgent" />}
            </p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-extrabold tabular-nums">{money(value)}</p>
            <p className="text-xs text-white/60 print:text-black">before GST</p>
          </div>
        </div>

        {reached >= 0 ? (
          <ol className="mt-6 grid grid-cols-4 text-center text-xs font-extrabold print:hidden">
            {steps.map((label, i) => (
              <li key={label} className={`relative ${i <= reached ? "" : "text-white/40"}`}>
                {i > 0 && <span className={`absolute top-4 right-1/2 h-0.5 w-full ${i <= reached ? "bg-mustard" : "bg-white/15"}`} />}
                <span className={`relative mx-auto mb-1.5 flex size-8 items-center justify-center rounded-full ${i <= reached ? "bg-mustard text-ink" : "bg-[#2a3a5c]"}`}>{i <= reached ? <Check size={16} /> : i + 1}</span>
                {label}
              </li>
            ))}
          </ol>
        ) : <p className="mt-5"><Badge status="cancelled" /></p>}

        <div className="mt-6 flex flex-wrap items-start gap-2 print:hidden">
          {order.status === "new" && can(user.role, "production") && (
            <ActionForm action={startProduction}><input type="hidden" name="orderId" value={id} /><button className="btn-gold">Start Production</button></ActionForm>
          )}
          {order.status === "in_production" && can(user.role, "production") && <Link href={`/erp/production?q=${order.code}`} className="btn-gold">Update Production</Link>}
          {order.status === "ready" && can(user.role, "billing") && <a href="#bill" className="btn-gold">Make Bill</a>}
          <a href={share} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-extrabold"><MessageCircle size={15} /> Send on WhatsApp</a>
          {can(user.role, "newOrder") && <Link href={`/erp/sale?repeat=${id}`} className="flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-extrabold"><Repeat size={15} /> Repeat Order</Link>}
          <PrintButton className="flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-extrabold">Print Order</PrintButton>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <section className={PANEL}>
            <h2 className="mb-3 font-extrabold">Products in this order</h2>
            <ul className="space-y-4">
              {lines.map((l) => (
                <li key={l.id} className="rounded-2xl border border-slate-100 p-3">
                  <div className="flex gap-3">
                    <span className="denim relative size-20 shrink-0 overflow-hidden rounded-xl print:hidden"><ProductPhoto photo={photoFor(l.item)} category={l.item.category} sizes="80px" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold">{l.item.name}</p>
                      {l.note && <p className="text-xs text-slate-500">{l.note}</p>}
                      <p className="mt-1 text-sm"><strong>{qty(l.qty)}</strong> {l.item.unit} × {money(l.rate)} = <strong>{money(l.qty * l.rate)}</strong></p>
                      {l.billedQty > 0 && <p className="text-xs text-slate-500">{qty(l.billedQty)} billed</p>}
                    </div>
                  </div>
                  {l.jobs.map((j) => (
                    <div key={j.id} className="mt-3 print:hidden">
                      <p className="mb-1.5 text-xs font-bold text-slate-400">{j.code}{j.status === "cancelled" && " (cancelled)"}</p>
                      <ol className="flex gap-1 overflow-x-auto pb-1">
                        {j.stages.map((s) => (
                          <li key={s.id} className={`min-w-24 flex-1 rounded-xl border-t-4 p-2 ${s.status === "done" ? "border-teal bg-teal-soft/60" : s.status === "active" ? "border-mustard bg-mustard-soft" : "border-slate-200 bg-slate-50 text-slate-400"}`}>
                            <p className="text-[0.7rem] leading-tight font-extrabold">{s.name}</p>
                            <p className="mt-0.5 text-[0.65rem]">{s.status === "done" ? `${qty(s.goodQty!)} good${s.rejectedQty ? `, ${qty(s.rejectedQty)} rej.` : ""}` : s.status === "active" ? "Working now" : "Waiting"}</p>
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                  {["in_production", "ready"].includes(order.status) && l.planned < l.qty && can(user.role, "production") && (
                    <ActionForm action={makeBalance}>
                      <input type="hidden" name="lineId" value={l.id} />
                      <button className="mt-2 text-xs font-bold text-rust underline">Short by {qty(l.qty - l.planned)}: make the balance</button>
                    </ActionForm>
                  )}
                </li>
              ))}
            </ul>
            {order.notes && <p className="mt-3 rounded-2xl bg-mustard-soft p-3 text-sm font-bold">{order.notes}</p>}
          </section>

          {order.status === "ready" && can(user.role, "billing") && (
            <section id="bill" className={`${PANEL} scroll-mt-20 border-2 border-teal print:hidden`}>
              <h2 className="font-extrabold">Send goods and make the bill</h2>
              <p className="mb-3 text-xs text-slate-500">Check the pieces going out. The bill goes to Tally.</p>
              <ActionForm action={billOrder} className="flex flex-col gap-3" confirm="Create this bill and send it to Tally?">
                <input type="hidden" name="orderId" value={id} />
                {lines.filter((l) => l.billedQty < l.qty).map((l) => (
                  <label key={l.id} className="grid items-center gap-2 sm:grid-cols-[1fr_11rem]">
                    <span className="text-sm font-bold">{l.item.name} <span className="font-normal text-slate-400">({qty(l.stock)} in factory, {qty(l.qty - l.billedQty)} to send)</span></span>
                    <input className="input !text-base font-extrabold" type="number" step="0.01" min="0" name={`bill_${l.id}`} defaultValue={Math.max(Math.min(l.qty - l.billedQty, l.stock), 0)} />
                  </label>
                ))}
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="close" defaultChecked /> This is the last dispatch for this order</label>
                <button className="btn-gold">Make Bill and Send to Tally</button>
              </ActionForm>
            </section>
          )}

          {bills.length > 0 && (
            <section className={`${PANEL} print:hidden`}>
              <h2 className="mb-2 font-extrabold">Bills</h2>
              <ul className="divide-y divide-slate-100">
                {bills.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <span><strong>{b.code}</strong> · {day(b.date)}{b.tallyVoucherNo && ` · Tally no. ${b.tallyVoucherNo}`}</span>
                    <span className="flex items-center gap-3"><strong>{money(b.total)}</strong><Badge status={b.status} /><Link href={`/erp/history/${b.code}?print=1`} className="inline-flex items-center gap-1 rounded-full bg-ink px-3 py-1.5 text-xs font-extrabold text-white"><Printer size={13} /> Print Bill</Link></span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section className={`${PANEL} print:hidden`}>
          <h2 className="mb-4 font-extrabold">What happened</h2>
          <ul className="relative space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-slate-200">
            {history.map((h) => (
              <li key={h.id} className="relative pl-6 text-sm">
                <span className="absolute top-1.5 left-0 size-[11px] rounded-full border-2 border-white bg-mustard ring-1 ring-mustard" />
                <p>{h.action}</p>
                <p className="text-[0.7rem] text-slate-400">{users.get(h.userId!)?.name ?? "Tally connector"} · {when(h.at)}</p>
              </li>
            ))}
          </ul>
          {open && lines.every((l) => !l.billedQty) && can(user.role, "newOrder") && (user.role !== "sales" || order.status === "new") && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <ActionForm action={cancelOrder} confirm="Cancel this order?"><input type="hidden" name="orderId" value={id} /><button className="b-danger">Cancel Order</button></ActionForm>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
