import { AlertTriangle, Bell, CheckCircle2, Clock, Info } from "lucide-react";
import Link from "next/link";
import { PageHero } from "@/components/erp/page-hero";
import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { alerts } from "@/lib/overview";
import { read } from "@/lib/store";

const LEVELS = {
  urgent: { label: "Urgent", icon: AlertTriangle, tone: "bg-rust text-white", edge: "border-l-rust" },
  soon: { label: "Soon", icon: Clock, tone: "bg-mustard text-ink", edge: "border-l-mustard" },
  note: { label: "For information", icon: Info, tone: "bg-teal-soft text-teal", edge: "border-l-teal/40" },
} as const;
const SHOWN = 100;

export default async function Alerts({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  const user = await requireUser(ACCESS.alerts);
  const all = alerts(read(), user);
  const { group = "" } = await searchParams;
  const groups = [...new Set(all.map((a) => a.group))];
  const list = group ? all.filter((a) => a.group === group) : all;
  const count = (level: string) => all.filter((a) => a.level === level).length;

  return (
    <div className="space-y-4">
      <PageHero
        eyebrow="Reports" title="Alerts" photo="/images/tags-dark.jpg"
        stats={[{ label: "Urgent", value: count("urgent"), alert: count("urgent") > 0 }, { label: "Coming up", value: count("soon") }, { label: "For information", value: count("note") }]}
      />

      {groups.length > 1 && (
        <div className="panel flex flex-wrap gap-1.5 rounded-2xl p-2">
          {["", ...groups].map((g) => (
            <Link key={g} href={g ? `/erp/alerts?group=${g}` : "/erp/alerts"} aria-current={g === group ? "true" : undefined} scroll={false}
              className={`rounded-xl px-3.5 py-2 text-xs font-extrabold ${g === group ? "grad-navy shadow-md" : "text-slate-500 hover:bg-slate-100"}`}>
              {g || "Everything"} <span className={g === group ? "text-mustard" : "text-slate-400"}>{g ? all.filter((a) => a.group === g).length : all.length}</span>
            </Link>
          ))}
        </div>
      )}

      {!list.length ? (
        <div className="panel flex flex-col items-center gap-2 rounded-3xl p-12 text-center">
          <CheckCircle2 size={40} className="text-teal" />
          <p className="font-display text-xl font-semibold">Nothing needs attention</p>
          <p className="text-sm text-slate-400">Late orders, low stock and Tally problems will be listed here.</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {list.slice(0, SHOWN).map((a) => {
            const level = LEVELS[a.level];
            return (
              <li key={a.id} className={`panel flex flex-wrap items-center gap-4 rounded-2xl !border-l-4 p-3.5 ${level.edge}`}>
                <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${level.tone}`}><level.icon size={20} /></span>
                <div className="min-w-0 flex-1 basis-56">
                  <p className="text-sm font-extrabold">{a.title}</p>
                  <p className="text-xs text-slate-500">{a.detail}</p>
                </div>
                <span className="text-[0.65rem] font-extrabold tracking-[0.14em] text-slate-400 uppercase">{level.label} · {a.group}</span>
                <Link href={a.href} prefetch={false} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-extrabold hover:border-ink hover:bg-ink hover:text-white">{a.action}</Link>
              </li>
            );
          })}
        </ul>
      )}
      {list.length > SHOWN && (
        <p className="flex items-center justify-center gap-2 text-sm font-bold text-slate-400"><Bell size={15} /> The {SHOWN} most urgent of {list.length} are shown.</p>
      )}
    </div>
  );
}
