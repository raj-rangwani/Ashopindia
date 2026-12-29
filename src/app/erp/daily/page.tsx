import { ChevronLeft, ChevronRight, Factory, MessageCircle, ReceiptText, ShoppingCart, Truck } from "lucide-react";
import Link from "next/link";
import { Box } from "@/components/erp/box";
import { PageHero } from "@/components/erp/page-hero";
import { PrintButton } from "@/components/erp/print-button";
import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { compactMoney, day, money, qty, today } from "@/lib/format";
import { addDays, dailyReport } from "@/lib/reports";
import { read } from "@/lib/store";

function Table({ head, numeric = [], rows, empty }: { head: string[]; numeric?: number[]; rows: React.ReactNode[][]; empty: string }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-slate-400">{empty}</p>;
  return (
    <div className="-m-4 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-100 text-[0.65rem] tracking-[0.12em] text-slate-400 uppercase">
            {head.map((h, i) => <th key={h} className={`px-4 py-2.5 whitespace-nowrap ${numeric.includes(i) ? "text-right" : "text-left"}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, r) => (
            <tr key={r} className="hover:bg-slate-50">
              {row.map((cell, i) => <td key={i} className={`px-4 py-2.5 align-top ${i === 0 ? "whitespace-nowrap " : ""}${numeric.includes(i) ? "text-right font-extrabold tabular-nums" : ""}`}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function Daily({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await requireUser(ACCESS.daily);
  const asked = (await searchParams).date ?? "";
  const now = today();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(asked) && !Number.isNaN(Date.parse(asked)) && asked <= now ? asked : now;
  const d = dailyReport(read(), date);
  const message = [
    `Daily report, ${day(date)}`,
    `Billed: ${money(d.totals.sales)} (${d.bills.length} bill${d.bills.length === 1 ? "" : "s"})`,
    `Orders booked: ${money(d.totals.booked)} (${d.orders.length})`,
    `Factory: ${qty(d.totals.good)} good, ${qty(d.totals.rejected)} rejected`,
  ].join("\n");
  const step = "flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white hover:border-ink";

  return (
    <div className="space-y-4">
      <PageHero
        eyebrow={date === now ? "Today" : "Daily report"} title={day(date)} photo="/images/denim-tag.jpg"
        stats={[
          { label: "Billed", value: compactMoney(d.totals.sales) }, { label: "Orders booked", value: compactMoney(d.totals.booked) },
          { label: "Good pieces made", value: qty(d.totals.good) }, { label: "Rejected pieces", value: qty(d.totals.rejected), alert: d.totals.rejected > 0 },
        ]}
      />

      <div className="panel no-print flex flex-wrap items-center gap-2.5 rounded-2xl p-3">
        <Link href={`/erp/daily?date=${addDays(date, -1)}`} aria-label="Previous day" className={step}><ChevronLeft size={17} /></Link>
        <form className="flex items-center gap-2">
          <input type="date" name="date" defaultValue={date} max={now} aria-label="Date" key={date} className="input !w-auto" />
          <button className="b-primary">Show</button>
        </form>
        {date < now && <Link href={`/erp/daily?date=${addDays(date, 1)}`} aria-label="Next day" className={step}><ChevronRight size={17} /></Link>}
        {date !== now && <Link href="/erp/daily" className="text-xs font-extrabold underline underline-offset-4">Today</Link>}
        <div className="ml-auto flex flex-wrap gap-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="b-ghost"><MessageCircle size={14} /> Send on WhatsApp</a>
          <PrintButton className="b-primary">Print report</PrintButton>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Box title="Billed" note={`${d.bills.length} bill${d.bills.length === 1 ? "" : "s"}`} icon={ReceiptText}>
          <Table head={["Bill", "Customer", "Pieces", "Amount"]} numeric={[2, 3]} empty="Nothing was billed on this day."
            rows={d.bills.map((b) => [
              <Link key="c" href={`/erp/history/${b.code}`} prefetch={false} className="font-extrabold underline-offset-4 hover:underline">{b.code}</Link>,
              <span key="w"><span className="font-bold">{b.customer}</span><span className="block text-xs text-slate-400">{b.products}</span></span>,
              qty(b.pieces), money(b.total),
            ])} />
        </Box>
        <Box title="Orders booked" note={`${d.orders.length} new order${d.orders.length === 1 ? "" : "s"}`} icon={ShoppingCart}>
          <Table head={["Order", "Customer", "Pieces", "Value"]} numeric={[2, 3]} empty="No orders were booked on this day."
            rows={d.orders.map((o) => [
              <Link key="c" href={`/erp/orders/${o.id}`} prefetch={false} className="font-extrabold underline-offset-4 hover:underline">{o.code}</Link>,
              <span key="w"><span className="font-bold">{o.customer}</span><span className="block text-xs text-slate-400">{o.products}</span></span>,
              qty(o.pieces), money(o.value),
            ])} />
        </Box>
        <Box title="Factory work" note={`${d.factory.length} step${d.factory.length === 1 ? "" : "s"} finished`} icon={Factory} className="xl:col-span-2">
          <Table head={["Job card", "Product", "Step", "By", "Good", "Rejected"]} numeric={[4, 5]} empty="No factory entries on this day."
            rows={d.factory.map((f) => [
              <Link key="j" href={`/erp/orders/${f.orderId}`} prefetch={false} className="font-extrabold underline-offset-4 hover:underline">{f.job}<span className="block text-xs font-normal text-slate-400">{f.order}</span></Link>,
              f.product, <span key="s">{f.stage}{f.note && <span className="block text-xs text-slate-400">{f.note}</span>}</span>, f.by,
              qty(f.good), f.rejected ? <span key="r" className="text-rust">{qty(f.rejected)}</span> : "0",
            ])} />
        </Box>
        <Box title="Material" note="Ordered or received" icon={Truck} className="xl:col-span-2">
          <Table head={["Purchase", "Supplier", "Material", "State", "Value"]} numeric={[4]} empty="No material was ordered or received on this day."
            rows={d.material.map((m) => [<span key="c" className="font-extrabold">{m.code}</span>, m.supplier, m.what, m.arrived ? "Received" : "Ordered", money(m.value)])} />
        </Box>
      </div>
    </div>
  );
}
