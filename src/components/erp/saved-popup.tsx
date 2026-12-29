"use client";

import { CheckCircle2, History, Plus, Printer } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { money } from "@/lib/format";

/** Shown once a sale is confirmed. */
export function SavedPopup({ code, order, customer, total }: { code: string; order: boolean; customer: string; total: number }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} aria-labelledby="saved-title" className="m-auto w-[min(92vw,26rem)] animate-rise rounded-3xl bg-white p-7 text-center text-ink shadow-2xl backdrop:bg-denim/60">
      <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-teal-soft text-teal"><CheckCircle2 size={34} /></span>
      <h2 id="saved-title" className="mt-3 font-display text-2xl font-semibold">{order ? "Order confirmed" : "Sale confirmed"}</h2>
      <p className="mt-1 text-sm font-bold">{code} · {customer}</p>
      <p className="text-3xl font-extrabold tabular-nums">{money(total)}</p>
      <p className="mt-1 text-xs text-slate-500">Saved in Sales History{order ? "" : " and sent to the Tally queue"}.</p>
      <div className="mt-5 space-y-2">
        <Link href={`/erp/history/${code}?print=1`} className="btn-gold w-full"><Printer size={16} /> Print Bill</Link>
        <Link href={`/erp/history?new=${code}`} className="flex w-full items-center justify-center gap-2 rounded-full bg-slate-100 py-3 text-sm font-extrabold hover:bg-slate-200"><History size={16} /> Open Sales History</Link>
        <button type="button" autoFocus onClick={() => dialog.current?.close()} className="flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-extrabold text-slate-500 hover:bg-slate-50"><Plus size={16} /> Next Sale</button>
      </div>
    </dialog>
  );
}
