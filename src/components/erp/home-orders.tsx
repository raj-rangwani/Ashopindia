"use client";

import { ChevronRight, ClipboardList } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { day, qty } from "@/lib/format";
import type { HomeOrder, homeData } from "@/lib/overview";
import { Box } from "./box";

const TABS = [["making", "Being made"], ["waiting", "Not started"], ["done", "Completed"], ["all", "All"]] as const;
const STATUS: Record<string, string> = { new: "Not started", in_production: "In production", ready: "Ready", billed: "Completed" };
type Data = ReturnType<typeof homeData>;

function OrderRow({ order: o }: { order: HomeOrder }) {
  return (
    <li>
      <Link href={`/erp/orders/${o.id}`} prefetch={false} className="group flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 transition hover:border-mustard hover:shadow-md">
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold ${o.late ? "bg-rust text-white" : "grad-navy"}`}>{o.customer.charAt(0)}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate text-sm font-extrabold">{o.customer} · {o.what}</span>
            <span className="shrink-0 text-base font-extrabold tabular-nums">{o.progress}%</span>
          </span>
          <span className="mt-1.5 block h-2 rounded-full bg-slate-100"><span className={`block h-full rounded-full ${o.late ? "bg-rust" : "bg-gradient-to-r from-[#17233a] to-[#2c56b0]"}`} style={{ width: `${o.progress}%` }} /></span>
          <span className="mt-1 flex justify-between gap-3 text-[0.7rem] text-slate-500">
            <span className="truncate">{o.code} · due {day(o.due)} · {qty(o.done)} of {qty(o.pieces)} pieces</span>
            <span className={`shrink-0 font-extrabold ${o.late ? "text-rust" : "text-teal"}`}>{o.late ? "Late" : STATUS[o.status]}</span>
          </span>
        </span>
        <ChevronRight size={16} className="hidden shrink-0 text-slate-300 group-hover:text-ink sm:block" />
      </Link>
    </li>
  );
}

/** The orders of the chosen tab. */
export function HomeOrders({ tabs, className }: { tabs: Data["tabs"]; className?: string }) {
  const [tab, setTab] = useState<keyof Data["tabs"]>(tabs.making.count ? "making" : "all");
  const list = tabs[tab];
  return (
    <Box title="Orders" note="Progress of each order" icon={ClipboardList} href="/erp/orders" link="All orders" className={className}>
      <div className="mb-3 flex gap-1 overflow-x-auto rounded-2xl bg-slate-100 p-1">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}
            className={`flex-1 rounded-xl px-3 py-2 text-xs font-extrabold whitespace-nowrap ${tab === key ? "grad-navy shadow-md" : "text-slate-500 hover:text-ink"}`}>
            {label} <span className={tab === key ? "text-mustard" : "text-slate-400"}>{tabs[key].count}</span>
          </button>
        ))}
      </div>
      <ul className="space-y-2">{list.rows.map((o) => <OrderRow key={o.id} order={o} />)}</ul>
      {!list.rows.length && <p className="py-8 text-center text-sm text-slate-400">No orders here.</p>}
    </Box>
  );
}
