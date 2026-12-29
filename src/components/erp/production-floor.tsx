"use client";

import { AlertTriangle, ArrowRight, Check, CheckCircle2, Printer, Search, Undo2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { completeStage, startProduction, undoStage } from "@/app/erp/actions";
import { day, qty } from "@/lib/format";
import { ActionForm } from "./action-form";
import { dueText, PageHero } from "./page-hero";
import { ProductPhoto } from "./product-photo";
import { Badge } from "./ui";

export type Step = { id: number; name: string; status: "pending" | "active" | "done"; good: number | null; rejected: number | null; note: string; by: string; at: string };
export type JobCard = {
  id: number; code: string; orderId: number; orderCode: string; customer: string; product: string; category: string; photo: string | null;
  unit: string; spec: string; planned: number; produced: number; due: string; urgent: boolean; finished: boolean; steps: Step[];
};
export type Waiting = { id: number; code: string; customer: string; due: string; urgent: boolean; product: string; more: number; pieces: number; category: string; photo: string | null };

/** Rough order of work, so the columns read from start to finish. */
const SEQUENCE = ["Design and sample", "Shade matching", "Die making", "Loom setup", "Tape dyeing", "Dyeing", "Casting", "Stamping", "Printing", "Embossing and printing", "Weaving", "Teeth setting", "Winding", "Die cutting", "Cutting", "Cutting and folding", "Slider assembly", "Plating and finish", "Assembly", "Stringing", "Production", "Quality check", "Packing"];

const current = (j: JobCard) => j.steps.find((s) => s.status === "active");
const incoming = (j: JobCard) => {
  const i = j.steps.findIndex((s) => s.status === "active");
  return j.steps[i - 1]?.good ?? j.planned;
};

export function ProductionFloor({ jobs, waiting, today, search, stage: initialStage, reasons }: {
  jobs: JobCard[]; waiting: Waiting[]; today: string; search: string; stage: string; reasons: string[];
}) {
  const [term, setTerm] = useState(search);
  const [stage, setStage] = useState(initialStage);
  const [hot, setHot] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const open = jobs.find((j) => j.id === openId);

  useEffect(() => {
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpenId(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);

  const running = jobs.filter((j) => !j.finished);
  const isLate = (j: JobCard) => j.due < today;
  const match = (j: JobCard) => `${j.code} ${j.orderCode} ${j.customer} ${j.product}`.toLowerCase().includes(term.trim().toLowerCase()) && (!hot || j.urgent || isLate(j));
  const shown = running.filter(match).sort((a, b) => Number(isLate(b)) - Number(isLate(a)) || Number(b.urgent) - Number(a.urgent) || a.due.localeCompare(b.due));
  const stages = [...new Set(shown.map((j) => current(j)!.name))].sort((a, b) => SEQUENCE.indexOf(a) - SEQUENCE.indexOf(b));
  const columns = stage && stages.includes(stage) ? [stage] : stages;
  const finished = jobs.filter((j) => j.finished);
  const late = running.filter(isLate).length;

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Factory" title="Update Production" photo="/images/metal-id.jpg"
        stats={[
          { label: "Jobs running", value: running.length },
          { label: "Past delivery date", value: late, alert: late > 0 },
          { label: "Waiting to start", value: waiting.length },
          { label: "Finished today", value: finished.length },
        ]}
      />

      {waiting.length > 0 && (
        <section className="rounded-3xl border-2 border-dashed border-mustard/60 bg-mustard/5 p-4">
          <h2 className="mb-3 text-sm font-extrabold">New orders: start these</h2>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {waiting.map((w) => (
              <li key={w.id} className="flex min-w-0 items-center gap-3 rounded-2xl bg-white p-3 shadow-sm">
                <span className="denim relative size-14 shrink-0 overflow-hidden rounded-xl"><ProductPhoto photo={w.photo} category={w.category} sizes="56px" /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2"><span className="truncate text-sm font-extrabold">{w.customer}</span>{w.urgent && <Badge status="urgent" />}</span>
                  <span className="block truncate text-xs text-slate-500">{w.product}{w.more > 0 && ` +${w.more}`} · {qty(w.pieces)} pieces</span>
                  <Link href={`/erp/orders/${w.id}`} className="text-xs font-bold text-teal">{w.code}</Link>
                  <span className={`text-xs ${w.due < today ? "font-bold text-rust" : "text-slate-400"}`}> · {dueText(w.due, today)}</span>
                </span>
                <ActionForm action={startProduction}><input type="hidden" name="orderId" value={w.id} /><button className="rounded-full bg-mustard px-4 py-2 text-xs font-extrabold">Start</button></ActionForm>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="relative w-full max-w-xs">
          <Search size={15} className="absolute top-1/2 left-4 -translate-y-1/2 text-slate-400" />
          <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Job, order, customer or product" aria-label="Search jobs" className="w-full rounded-full border border-white bg-white py-2.5 pr-4 pl-10 text-sm shadow-sm outline-none focus:border-teal" />
        </label>
        <button onClick={() => setHot(!hot)} aria-pressed={hot} className={`flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-bold ${hot ? "bg-rust text-white" : "bg-white"}`}><AlertTriangle size={14} /> Late or urgent</button>
        <div className="flex w-full min-w-0 gap-2 overflow-x-auto sm:w-auto sm:flex-1">
          {["", ...stages].map((s) => (
            <button key={s} onClick={() => setStage(s)} aria-pressed={stage === s} className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-extrabold ${stage === s ? "bg-ink text-white" : "bg-white"}`}>{s || "All steps"}</button>
          ))}
        </div>
      </div>

      {!shown.length && <p className="rounded-3xl bg-white p-10 text-center text-sm text-slate-400">No jobs to show.</p>}

      {/* One column for each step of work that has jobs waiting. */}
      <div className="flex snap-x items-start gap-3 overflow-x-auto pb-3">
        {columns.map((name) => {
          const list = shown.filter((j) => current(j)!.name === name);
          return (
            <section key={name} className={`shrink-0 snap-start rounded-3xl bg-slate-200/50 p-2.5 ${columns.length === 1 ? "w-full max-w-md" : "w-[17.5rem]"}`}>
              <h2 className="flex items-center justify-between gap-2 px-2 py-1.5 text-sm font-extrabold">{name}<span className="flex size-6 items-center justify-center rounded-full bg-denim text-xs text-mustard">{list.length}</span></h2>
              <ul className="mt-1 space-y-2.5">
                {list.map((j) => {
                  const done = j.steps.filter((s) => s.status === "done").length;
                  return (
                    <li key={j.id}>
                      <button onClick={() => setOpenId(j.id)} className={`w-full overflow-hidden rounded-2xl border-l-4 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl ${isLate(j) ? "border-l-rust" : j.urgent ? "border-l-mustard" : "border-l-transparent"}`}>
                        <span className="denim relative block h-24"><ProductPhoto photo={j.photo} category={j.category} sizes="280px" />
                          {(isLate(j) || j.urgent) && <span className={`absolute top-2 right-2 rounded-full px-2.5 py-1 text-[0.65rem] font-extrabold ${isLate(j) ? "bg-rust text-white" : "bg-mustard"}`}>{isLate(j) ? "Late" : "Urgent"}</span>}
                        </span>
                        <span className="block p-3">
                          <span className="block truncate text-sm font-extrabold">{j.product}</span>
                          <span className="block truncate text-xs text-slate-400">{j.customer} · {j.code}</span>
                          <span className="mt-2 flex items-end justify-between">
                            <span><span className="text-xl font-extrabold tabular-nums">{qty(incoming(j))}</span> <span className="text-xs text-slate-400">{j.unit}</span></span>
                            <span className={`text-xs font-bold ${isLate(j) ? "text-rust" : "text-slate-500"}`}>{dueText(j.due, today)}</span>
                          </span>
                          <span className="mt-2 flex gap-1" aria-label={`Step ${done + 1} of ${j.steps.length}`}>
                            {j.steps.map((s) => <i key={s.id} className={`h-1.5 flex-1 rounded-full ${s.status === "done" ? "bg-teal" : s.status === "active" ? "bg-mustard" : "bg-slate-200"}`} />)}
                          </span>
                          <span className="mt-2.5 block rounded-full bg-ink py-2 text-center text-xs font-extrabold text-white">Enter Pieces</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      {finished.length > 0 && (
        <section className="rounded-3xl bg-white p-4 shadow-sm">
          <h2 className="mb-2 text-sm font-extrabold">Finished today (added to factory stock)</h2>
          <ul className="flex flex-wrap gap-2">
            {finished.map((j) => (
              <li key={j.id}><button onClick={() => setOpenId(j.id)} className="flex items-center gap-2 rounded-full bg-teal-soft px-3.5 py-2 text-xs font-extrabold text-teal"><CheckCircle2 size={14} />{j.code} · {qty(j.produced)} {j.unit} {j.product}</button></li>
            ))}
          </ul>
        </section>
      )}

      {open && <Entry key={open.id} job={open} reasons={reasons} today={today} close={() => setOpenId(null)} />}
    </div>
  );
}

/** The side panel where a worker enters the pieces for the current step. It is also the printable job card. */
function Entry({ job, today, close, reasons }: { job: JobCard; today: string; close: () => void; reasons: string[] }) {
  const step = current(job);
  const index = job.steps.findIndex((s) => s.status === "active");
  const next = job.steps[index + 1];
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button aria-label="Close" className="absolute inset-0 bg-denim/55 print:hidden" onClick={close} />
      <div role="dialog" aria-modal="true" aria-label={`Job card ${job.code}`} className="print-area relative h-full w-full max-w-md animate-rise overflow-y-auto bg-white shadow-2xl">
        <div className="denim relative h-40 text-white">
          <ProductPhoto photo={job.photo} category={job.category} sizes="28rem" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-black/10" />
          <button onClick={close} aria-label="Close" className="absolute top-3 right-3 rounded-full bg-black/50 p-2 print:hidden"><X size={16} /></button>
          <div className="absolute inset-x-5 bottom-3">
            <p className="text-xs font-extrabold text-mustard">{job.code} · {job.orderCode}</p>
            <h2 className="font-display text-2xl leading-tight font-semibold text-white">{job.product}</h2>
          </div>
        </div>

        <div className="space-y-5 p-5">
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[["Customer", job.customer], ["Order quantity", `${qty(job.planned)} ${job.unit}`], [dueText(job.due, today), day(job.due)]].map(([l, v]) => (
              <div key={l} className="rounded-2xl bg-slate-100 p-2.5"><dd className="text-xs font-extrabold">{v}</dd><dt className="text-[0.62rem] text-slate-400">{l}</dt></div>
            ))}
          </dl>
          {job.spec && <p className="rounded-2xl bg-mustard-soft p-3 text-sm font-bold">{job.spec}</p>}

          {step ? <StageForm key={step.id} reasons={reasons} step={step} available={incoming(job)} unit={job.unit} first={index === 0} next={next?.name} /> : (
            <p className="flex items-center gap-2 rounded-2xl bg-teal-soft p-4 text-sm font-extrabold text-teal"><CheckCircle2 size={18} /> Finished. {qty(job.produced)} {job.unit} added to factory stock.</p>
          )}

          <div>
            <h3 className="mb-2 text-sm font-extrabold">All steps</h3>
            <ol>
              {job.steps.map((s, i) => (
                <li key={s.id} className="flex gap-3">
                  <span className="flex flex-col items-center">
                    <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${s.status === "done" ? "bg-teal text-white" : s.status === "active" ? "bg-mustard" : "bg-slate-100 text-slate-400"}`}>{s.status === "done" ? <Check size={14} /> : i + 1}</span>
                    {i < job.steps.length - 1 && <span className={`w-0.5 flex-1 ${s.status === "done" ? "bg-teal" : "bg-slate-200"}`} />}
                  </span>
                  <span className="min-w-0 pb-4">
                    <span className={`block text-sm font-extrabold ${s.status === "pending" ? "text-slate-400" : ""}`}>{s.name}</span>
                    {s.status === "done" && <span className="block text-xs text-slate-500">{qty(s.good!)} good{s.rejected ? `, ${qty(s.rejected)} rejected` : ""} · {s.by} · {s.at}{s.note && ` · ${s.note}`}</span>}
                    {s.status === "active" && <span className="text-xs font-bold text-[#b07808]">Working now</span>}
                  </span>
                </li>
              ))}
            </ol>
          </div>

          <div className="flex flex-wrap items-start gap-2 print:hidden">
            <button onClick={() => window.print()} className="b-ghost"><Printer size={14} /> Print Job Card</button>
            <Link href={`/erp/orders/${job.orderId}`} className="b-ghost">Open Order <ArrowRight size={14} /></Link>
            {!job.finished && index > 0 && (
              <ActionForm action={undoStage} confirm={`Remove the last entry (${job.steps[index - 1].name}) and enter it again?`}>
                <input type="hidden" name="jobId" value={job.id} />
                <button className="b-danger"><Undo2 size={14} /> Undo Last Entry</button>
              </ActionForm>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Type only the rejected pieces; the good count follows. */
function StageForm({ step, available, unit, first, next, reasons }: { step: Step; available: number; unit: string; first: boolean; next?: string; reasons: string[] }) {
  const [good, setGood] = useState(String(available));
  const [rejected, setRejected] = useState("");
  const [note, setNote] = useState("");
  const bad = Number(rejected) || 0;
  const big = "input !rounded-2xl !py-3 text-center !text-2xl font-extrabold";
  return (
    <ActionForm action={completeStage} className="rounded-3xl border-2 border-mustard p-4 print:hidden">
      <input type="hidden" name="stageId" value={step.id} />
      <p className="text-base font-extrabold">{step.name}</p>
      <p className="text-xs text-slate-500">{first ? `Order quantity ${qty(available)} ${unit}` : `${qty(available)} ${unit} came from the last step`}</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label><span className="label">Good pieces</span><input name="good" type="number" inputMode="decimal" min="0" step="0.01" required className={big} value={good} onChange={(e) => setGood(e.target.value)} /></label>
        <label><span className="label">Rejected pieces</span><input name="rejected" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" className={`${big} text-rust`} value={rejected}
          onChange={(e) => { setRejected(e.target.value); setGood(String(Math.max(available - (Number(e.target.value) || 0), 0))); }} /></label>
      </div>
      {bad > 0 && (
        <div className="mt-3">
          <span className="label">Why rejected?</span>
          <div className="flex flex-wrap gap-1.5">
            {reasons.map((r) => <button key={r} type="button" aria-pressed={note === r} onClick={() => setNote(note === r ? "" : r)} className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${note === r ? "bg-rust text-white" : "bg-slate-100"}`}>{r}</button>)}
          </div>
        </div>
      )}
      <input name="note" className="input mt-3" placeholder="Note (optional)" aria-label="Note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn-gold mt-3 w-full !py-3.5">{next ? <>Done, send to {next} <ArrowRight size={16} /></> : <>Finish and add to stock <Check size={16} /></>}</button>
    </ActionForm>
  );
}
