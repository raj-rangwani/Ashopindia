"use client";

import { Bell, Boxes, ChevronRight, ClipboardList, Mail, ReceiptText, Truck, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Alert } from "@/lib/overview";

export type Notices = { list: Alert[]; total: number; urgent: number; popups: boolean };
const ICON = { Orders: ClipboardList, Stock: Boxes, Purchase: Truck, Accounts: ReceiptText, Enquiries: Mail };

function Item({ a, onOpen }: { a: Alert; onOpen: () => void }) {
  const Icon = ICON[a.group], urgent = a.level === "urgent";
  return (
    <Link href={a.href} onClick={onOpen} prefetch={false} className="flex items-center gap-3 rounded-2xl p-2.5 hover:bg-slate-100">
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${urgent ? "bg-rust text-white" : "grad-navy"}`}><Icon size={17} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm leading-snug font-extrabold">{a.title}</span>
        <span className="block truncate text-xs text-slate-500">{a.detail}</span>
      </span>
      <ChevronRight size={15} className="shrink-0 text-slate-300" />
    </Link>
  );
}

/** The bell and its list, and a small pop-up for anything new that arrives while the software is open. */
export function Notifications({ notices }: { notices: Notices }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [only, setOnly] = useState<"all" | "urgent">("all");
  const [popup, setPopup] = useState<Alert[]>([]);
  const box = useRef<HTMLDivElement>(null);
  // What was already there when the software was opened stays in the bell and does not pop up.
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const out = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("pointerdown", out);
    window.addEventListener("keydown", out);
    return () => { window.removeEventListener("pointerdown", out); window.removeEventListener("keydown", out); };
  }, [open]);
  useEffect(() => {
    const fresh = seen.current ? notices.list.filter((a) => a.level !== "note" && !seen.current!.has(a.id)) : [];
    seen.current = new Set([...(seen.current ?? []), ...notices.list.map((a) => a.id)]);
    if (fresh.length && notices.popups) setPopup((p) => [...p, ...fresh]);
  }, [notices]);
  useEffect(() => {
    if (!popup.length) return;
    const timer = setTimeout(() => setPopup((p) => p.slice(1)), 6000);
    return () => clearTimeout(timer);
  }, [popup]);

  const list = only === "urgent" ? notices.list.filter((a) => a.level === "urgent") : notices.list;
  return (
    <div ref={box}>
      <button type="button" aria-expanded={open} aria-label={`Notifications, ${notices.total} open`} onClick={() => setOpen(!open)} className="relative rounded-full p-2 hover:bg-slate-100">
        <Bell size={20} />
        {notices.total > 0 && <span className={`absolute -top-0.5 -right-0.5 flex min-w-4.5 items-center justify-center rounded-full px-1 text-[0.62rem] leading-4.5 font-extrabold ${notices.urgent ? "bg-rust text-white" : "bg-mustard"}`}>{notices.total > 99 ? "99+" : notices.total}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="Notifications" className="fixed top-15 right-2 z-50 flex max-h-[75vh] w-[min(94vw,23rem)] animate-rise flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white text-ink shadow-2xl">
          <div className="grad-navy weave flex items-center justify-between px-4 py-3">
            <div><p className="font-extrabold">Notifications</p><p className="text-[0.7rem] text-white/70">{notices.total ? `${notices.total} waiting for you` : "You are all caught up"}</p></div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close notifications" className="rounded-full bg-white/10 p-1.5 hover:bg-white/25"><X size={15} /></button>
          </div>
          <div className="flex gap-1 p-2">
            {([["all", "All", notices.total], ["urgent", "Urgent", notices.urgent]] as const).map(([key, label, n]) => (
              <button key={key} type="button" aria-pressed={only === key} onClick={() => setOnly(key)} className={`flex-1 rounded-xl py-1.5 text-xs font-extrabold ${only === key ? "grad-gold" : "bg-slate-100 text-slate-500"}`}>{label} {n}</button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto px-2 pb-2">
            {list.map((a) => <Item key={a.id} a={a} onOpen={() => setOpen(false)} />)}
            {!list.length && <p className="py-8 text-center text-sm text-slate-400">Nothing new. All is well.</p>}
          </div>
          <Link href="/erp/alerts" onClick={() => setOpen(false)} className="border-t border-slate-100 py-3 text-center text-xs font-extrabold hover:bg-slate-50">View all alerts</Link>
        </div>
      )}
      {popup.length > 0 && !open && (
        <div role="alert" className="fixed top-16 right-3 z-50 w-[min(92vw,21rem)] animate-rise rounded-2xl border-2 border-mustard bg-white p-2 text-ink shadow-2xl print:hidden">
          <div className="flex items-center justify-between px-2 pt-1 text-[0.65rem] font-extrabold tracking-wide text-slate-400 uppercase">
            <span>New alert{popup.length > 1 ? ` · ${popup.length - 1} more` : ""}</span>
            <button type="button" onClick={() => setPopup([])} aria-label="Close pop-up" className="rounded-full p-1 hover:bg-slate-100"><X size={13} /></button>
          </div>
          <Item key={popup[0].id} a={popup[0]} onOpen={() => setPopup([])} />
        </div>
      )}
    </div>
  );
}
