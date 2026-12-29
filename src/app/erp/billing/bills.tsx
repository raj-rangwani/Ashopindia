"use client";

import { AlertTriangle, Building2, CheckCircle2, Clock, Download, MonitorSmartphone, Plus, Printer, RefreshCw, ShoppingCart, Truck, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { markTally, retryTally, withdrawInvoice } from "@/app/erp/actions";
import { ActionForm } from "@/components/erp/action-form";
import { FilterSelect } from "@/components/erp/filters";
import { Pager, SearchBox, useUrlQuery } from "@/components/erp/list-controls";
import { Modal } from "@/components/erp/modal";
import { PageHero } from "@/components/erp/page-hero";
import { compactMoney, day, money } from "@/lib/format";
import type { BillQuery, billList } from "@/lib/lists";

type List = ReturnType<typeof billList>;
type Row = List["rows"][number];
export type Connection = { state: "none" | "stopped" | "up" | "down"; title: string; text: string };

const TABS = [["", "Everything"], ["attention", "Needs attention"], ["waiting", "Waiting"], ["done", "Saved in Tally"]] as const;
const LOOK = {
  attention: { edge: "!border-l-rust", tone: "bg-rust text-white", icon: AlertTriangle },
  waiting: { edge: "!border-l-mustard", tone: "bg-mustard text-ink", icon: Clock },
  done: { edge: "!border-l-[#2c56b0]", tone: "bg-[#2c56b0] text-white", icon: CheckCircle2 },
} as const;

/** The path a bill takes: this app, the small connector, TallyPrime. */
function TallyLink({ connection }: { connection: Connection }) {
  const up = connection.state === "up";
  const bad = connection.state === "stopped" || connection.state === "down";
  const line = `wire flex-1 ${up ? "wire-live" : ""}`;
  const node = (Icon: typeof Building2, label: string, on: boolean) => (
    <span className="flex w-24 shrink-0 flex-col items-center gap-1.5 text-center">
      <span className={`flex size-14 items-center justify-center rounded-2xl ${on ? "grad-gold text-ink shadow-lg" : "border border-white/20 bg-white/10 text-white/70"}`}><Icon size={24} /></span>
      <span className="text-xs font-extrabold">{label}</span>
    </span>
  );
  return (
    <section className="grad-navy weave overflow-hidden rounded-3xl p-5">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <div className="min-w-64 flex-1">
          <p className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[0.65rem] font-extrabold tracking-[0.14em] uppercase ${up ? "bg-mustard text-ink" : bad ? "bg-rust text-white" : "bg-white/15 text-white"}`}>
            <span className={`size-2 rounded-full ${up ? "animate-pulse bg-ink" : "bg-white"}`} /> {up ? "Live" : bad ? "Not connected" : "Not set up"}
          </p>
          <h2 className="mt-2 font-display text-2xl font-semibold">{connection.title}</h2>
          <p className="mt-1 max-w-xl text-sm text-white/70">{connection.text}</p>
        </div>
        <div className="flex w-full items-center gap-1 sm:w-96" aria-hidden>
          {node(MonitorSmartphone, "Ashop ERP", true)}
          <span className={line} />
          {node(RefreshCw, "Connector", up || connection.state === "down")}
          <span className={line} />
          {node(Building2, "TallyPrime", up)}
        </div>
      </div>
    </section>
  );
}

export function Bills({ list, query, connection }: { list: List; query: BillQuery; connection: Connection }) {
  const { set, pending } = useUrlQuery<BillQuery>(query);
  const [entering, setEntering] = useState<Row | null>(null);

  return (
    <div className="space-y-4">
      <PageHero
        eyebrow="Accounts" title="Bills and Tally" photo="/images/tags-dark.jpg"
        stats={[
          { label: "Need attention", value: list.stats.attention, alert: list.stats.attention > 0 }, { label: "Waiting for Tally", value: list.stats.waiting },
          { label: "Saved in Tally", value: list.stats.done }, { label: "Billed this month", value: compactMoney(list.stats.month) },
        ]}
        action={<Link href="/erp/sale" className="btn-gold"><Plus size={16} /> New Sale</Link>}
      />
      <TallyLink connection={connection} />

      <div className="panel flex flex-wrap items-center gap-2.5 rounded-3xl p-3">
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-slate-100 p-1">
          {TABS.map(([key, label]) => (
            <button key={label} type="button" aria-pressed={query.show === key} onClick={() => set({ show: key })} className={`rounded-xl px-3.5 py-2 text-xs font-extrabold whitespace-nowrap ${query.show === key ? "grad-navy shadow-md" : "text-slate-500"}`}>
              {label} <span className={query.show === key ? "text-mustard" : key === "attention" && list.counts.attention ? "text-rust" : "text-slate-400"}>{list.counts[key]}</span>
            </button>
          ))}
        </div>
        <SearchBox value={query.q} onSearch={(q) => set({ q })} placeholder="Search bill, party, order or Tally no." label="Search bills" />
        <div className="flex"><FilterSelect label="Type" value={query.type} onChange={(type) => set({ type })} all="Sales and purchases" options={[["sales", "Sales bills"], ["purchase", "Purchases"]]} /></div>
        <a href="/api/export/invoices" className="b-ghost !rounded-xl !py-2.5">Excel</a>
      </div>

      <ul data-list className={`grid grid-cols-1 gap-3 xl:grid-cols-2 ${pending ? "opacity-60" : ""}`}>
        {list.rows.map((r) => {
          const look = LOOK[r.group as keyof typeof LOOK];
          const sale = r.type === "sales";
          const Kind = sale ? ShoppingCart : Truck;
          const canSend = r.status !== "done";
          return (
            <li key={r.job} data-bill className={`panel relative flex flex-col overflow-hidden rounded-3xl !border-l-4 ${look.edge}`}>
              <div className="flex items-start gap-3 p-4">
                <span className="grad-navy flex size-11 shrink-0 items-center justify-center rounded-2xl"><Kind size={18} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-[0.65rem] font-extrabold tracking-[0.14em] text-slate-400 uppercase">{sale ? "Sales bill" : "Purchase"} · {day(r.date)}</p>
                  <p className="font-display text-lg leading-tight font-semibold">{r.ref}</p>
                  <p className="truncate text-sm font-bold text-slate-600">{r.party}</p>
                  {r.orderId && <Link href={`/erp/orders/${r.orderId}`} prefetch={false} className="text-xs font-extrabold text-teal hover:underline">{r.orderCode}</Link>}
                </div>
                <div className="text-right">
                  <p className="text-xl font-extrabold tabular-nums">{money(r.total)}</p>
                  {r.group === "done" ? (
                    <p className="mt-1 inline-block -rotate-6 rounded-md border-2 border-[#2c56b0] px-2 py-0.5 text-[0.62rem] font-extrabold tracking-wider text-[#2c56b0] uppercase">
                      In Tally {r.voucher && `· ${r.voucher}`}
                    </p>
                  ) : (
                    <span className={`mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.65rem] font-extrabold ${look.tone}`}>
                      <look.icon size={11} /> {r.status === "failed" ? "Tally rejected" : r.status === "check" ? "Check in Tally" : r.status === "sending" ? "Sending" : "Waiting"}
                    </span>
                  )}
                </div>
              </div>
              {r.error && <p className="mx-4 mb-3 rounded-xl bg-rust/8 px-3 py-2 text-xs font-semibold text-rust">{r.error}</p>}
              <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-dashed border-slate-200 bg-slate-50/60 px-4 py-2.5">
                {sale && <Link href={`/erp/history/${r.ref}?print=1`} prefetch={false} className="b-ghost !rounded-full"><Printer size={13} /> Print</Link>}
                {canSend && (
                  <>
                    <a href={`/api/tally/xml/${r.job}?part=masters`} title="Ledgers and items file for Tally" className="b-ghost !rounded-full"><Download size={13} /> Masters</a>
                    <a href={`/api/tally/xml/${r.job}?part=voucher`} title="Voucher file for Tally" className="b-ghost !rounded-full"><Download size={13} /> Voucher</a>
                  </>
                )}
                <span className="ml-auto flex flex-wrap gap-2">
                  {r.group === "attention" && (
                    <ActionForm action={retryTally} confirm={r.status === "check" ? "Have you checked in Tally that this voucher does NOT exist? Sending it again could create it twice." : undefined}>
                      <input type="hidden" name="jobId" value={r.job} /><button className="b-primary !rounded-full"><RefreshCw size={13} /> Send again</button>
                    </ActionForm>
                  )}
                  {sale && ["queued", "failed"].includes(r.status) && (
                    <ActionForm action={withdrawInvoice} confirm="Withdraw this bill and put the goods back in stock?">
                      <input type="hidden" name="invoiceId" value={r.refId} /><button className="b-danger !rounded-full"><Undo2 size={13} /> Withdraw</button>
                    </ActionForm>
                  )}
                  {r.status !== "sending" && (r.status !== "done" || (sale && !r.voucher)) && (
                    <button type="button" onClick={() => setEntering(r)} className="b-ghost !rounded-full">{r.status === "done" ? "Add Tally no." : "Entered by hand"}</button>
                  )}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      {!list.rows.length && (
        <div className="panel rounded-3xl p-10 text-center">
          <CheckCircle2 size={34} className="mx-auto text-teal" />
          <p className="mt-2 text-sm text-slate-400">{query.show === "attention" ? "Nothing needs attention." : "No bills here."}</p>
        </div>
      )}
      <Pager page={list.page} pages={list.pages} onPage={(page) => set({ page })} />

      {entering && (
        <Modal eyebrow={`${entering.ref} · ${entering.party}`} title="Tally voucher number" onClose={() => setEntering(null)} width="28rem">
          {(close) => (
            <ActionForm action={markTally} onOk={close} className="flex flex-col gap-4 p-5">
              <input type="hidden" name="jobId" value={entering.job} />
              <p className="text-sm text-slate-500">Use this when the voucher was typed into Tally by hand, or to note the number Tally gave it.</p>
              <label className="block"><span className="label">Number shown in Tally</span>
                <input name="voucherNo" required maxLength={40} autoFocus className="input !rounded-xl !py-3 !text-lg font-extrabold" />
              </label>
              <button className="btn-gold w-full !py-3">Mark as saved in Tally</button>
            </ActionForm>
          )}
        </Modal>
      )}
    </div>
  );
}
