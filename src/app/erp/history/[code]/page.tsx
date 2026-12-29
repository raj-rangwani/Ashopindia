import { ArrowLeft, Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoPrint } from "@/components/erp/auto-print";
import { PrintButton } from "@/components/erp/print-button";
import { ACCESS, mine } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/services";
import { read } from "@/lib/store";
import { day, inWords, money, qty } from "@/lib/format";
import { billFor } from "@/lib/sales";

export default async function BillPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ print?: string }> }) {
  const user = await requireUser(ACCESS.sale);
  const { code } = await params;
  const { print } = await searchParams;
  const bill = billFor(read(), code.toUpperCase());
  if (!bill || !mine(user, bill.ownerId)) notFound();
  const company = getSettings(read());
  const meta = [
    [bill.proforma ? "Order no." : "Bill no.", bill.code],
    ["Tally voucher no.", bill.tallyNo],
    ["Date", day(bill.date)],
    ["Order no.", bill.proforma ? "" : bill.orderCode],
    ["Deliver by", bill.deliverBy && day(bill.deliverBy)],
  ].filter(([, value]) => value);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {print && <AutoPrint />}
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/erp/history" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500"><ArrowLeft size={15} /> Sales History</Link>
        <span className="flex gap-2">
          <Link href="/erp/sale" className="flex items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-sm font-extrabold shadow-sm"><Plus size={15} /> New Sale</Link>
          <PrintButton className="btn-gold">Print Bill</PrintButton>
        </span>
      </div>

      <article className="rounded-2xl bg-white p-6 text-[0.8125rem] shadow-sm sm:p-9 print:rounded-none print:p-0 print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink pb-4">
          <div className="max-w-sm">
            <Image src="/images/logo.png" alt={company.company_name} width={150} height={120} priority className="h-16 w-auto" />
            <p className="mt-2 text-base font-extrabold">{company.company_name}</p>
            <p className="text-slate-600">{company.company_address}</p>
            <p className="text-slate-600">{company.company_phone} · {company.company_email}</p>
            {bill.sellerGstin && <p className="font-bold">GSTIN: {bill.sellerGstin}</p>}
          </div>
          <div className="text-right">
            <h1 className="font-display text-2xl font-semibold uppercase">{bill.title}</h1>
            <dl className="mt-2 space-y-0.5">
              {meta.map(([label, value]) => <div key={label} className="flex justify-end gap-2"><dt className="text-slate-500">{label}</dt><dd className="min-w-24 font-extrabold">{value}</dd></div>)}
            </dl>
          </div>
        </div>

        <div className="py-4">
          <p className="text-[0.65rem] font-extrabold tracking-[0.18em] text-slate-400 uppercase">Bill to</p>
          <p className="text-base font-extrabold">{bill.buyer.name}</p>
          <p className="text-slate-600">{[bill.buyer.address, bill.buyer.city, bill.buyer.state].filter(Boolean).join(", ")}</p>
          {bill.buyer.phone && <p className="text-slate-600">Phone: {bill.buyer.phone}</p>}
          {bill.buyer.gstin && <p className="font-bold">GSTIN: {bill.buyer.gstin}</p>}
          <p className="text-slate-600">Place of supply: {bill.buyer.state} ({bill.buyer.stateCode})</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-y border-ink text-left text-xs">
                {["#", "Description", "HSN", "Quantity", "Rate", "GST", "Amount"].map((h, i) => <th key={h} className={`py-2 pr-2 font-extrabold ${i > 2 ? "text-right" : ""}`}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {bill.lines.map((l, i) => (
                <tr key={i} className="border-b border-slate-200 align-top">
                  <td className="py-2 pr-2">{i + 1}</td>
                  <td className="py-2 pr-2"><span className="font-bold">{l.name}</span>{l.note && <span className="block text-xs text-slate-500">{l.note}</span>}</td>
                  <td className="py-2 pr-2">{l.hsn}</td>
                  <td className="py-2 pr-2 text-right whitespace-nowrap">{qty(l.qty)} {l.unit}</td>
                  <td className="py-2 pr-2 text-right whitespace-nowrap">{money(l.rate)}</td>
                  <td className="py-2 pr-2 text-right">{l.gstRate}%</td>
                  <td className="py-2 text-right font-bold whitespace-nowrap">{money(l.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-5 pt-4">
          <p className="max-w-xs font-bold">{inWords(bill.total)}</p>
          <dl className="ml-auto w-64 space-y-1">
            <div className="flex justify-between"><dt>Taxable value</dt><dd>{money(bill.taxable)}</dd></div>
            {bill.taxes.map((t) => <div key={t.label} className="flex justify-between"><dt>{t.label}</dt><dd>{money(t.amount)}</dd></div>)}
            {bill.roundOff !== 0 && <div className="flex justify-between"><dt>Round off</dt><dd>{money(bill.roundOff)}</dd></div>}
            <div className="flex justify-between border-t-2 border-ink pt-1.5 text-base font-extrabold"><dt>Total</dt><dd>{money(bill.total)}</dd></div>
          </dl>
        </div>

        {company.bill_note && <p className="mt-5 border-t border-slate-200 pt-3 text-xs whitespace-pre-line text-slate-600">{company.bill_note}</p>}

        <div className="mt-12 flex items-end justify-between gap-6">
          <p className="max-w-xs text-xs text-slate-500">{bill.proforma ? "This is not a tax invoice. The final bill is made when the goods are sent." : ""}</p>
          <p className="border-t border-slate-400 px-6 pt-1.5 text-center text-xs font-bold">Authorised signatory<br />for {company.company_name}</p>
        </div>
      </article>
    </div>
  );
}
