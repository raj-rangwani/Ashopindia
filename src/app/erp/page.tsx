import {
  BarChart3, Boxes, CalendarCheck, ChevronRight, ClipboardList, Factory, History, IndianRupee, PackagePlus, ReceiptText, ShoppingCart, TrendingDown, TrendingUp, Trophy, Truck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Box } from "@/components/erp/box";
import { Chart } from "@/components/erp/charts";
import { HomeOrders } from "@/components/erp/home-orders";
import { ProductPhoto } from "@/components/erp/product-photo";
import { SalesHome } from "@/components/erp/sales-home";
import { Ranking } from "@/components/erp/viz";
import { photoFor } from "@/content/photos";
import { can } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { compactMoney, day, qty, today, when } from "@/lib/format";
import { byId, totalBy } from "@/lib/lookup";
import { alerts, homeData, stockTotals } from "@/lib/overview";
import { read } from "@/lib/store";

const UPDATE_ICON: Record<string, typeof History> = { order: ClipboardList, job: Factory, invoice: ReceiptText, purchase: Truck, item: Boxes };

/** A half-circle dial: how much of the stock is at a safe level. */
function Gauge({ percent }: { percent: number }) {
  return (
    <div className="relative mx-auto w-52">
      <svg viewBox="0 0 100 56" className="w-full" aria-hidden>
        <defs><linearGradient id="gauge" x1="0" x2="1"><stop offset="0" stopColor="#17233a" /><stop offset="1" stopColor="#2c56b0" /></linearGradient></defs>
        <path d="M 8 50 A 42 42 0 0 1 92 50" fill="none" stroke="#e9eef7" strokeWidth="11" strokeLinecap="round" />
        {percent > 0 && <path d="M 8 50 A 42 42 0 0 1 92 50" fill="none" stroke="url(#gauge)" strokeWidth="11" strokeLinecap="round" pathLength={100} strokeDasharray={`${percent} 100`} />}
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <p className="text-3xl leading-none font-extrabold tabular-nums">{percent}%</p>
        <p className="text-[0.68rem] font-bold text-slate-500">at a safe level</p>
      </div>
    </div>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const user = await requireUser();
  const { denied } = await searchParams;
  if (user.role === "sales") return <SalesHome user={user} denied={denied} />;
  const db = read();
  const seesMoney = can(user.role, "billing");
  const users = byId(db.users), orders = byId(db.orders), items = byId(db.items);
  const { tabs, output, floor, running, health } = homeData(db);
  const attention = alerts(db, user).filter((a) => a.level !== "note");

  const [year, month] = today().split("-").map(Number);
  const months = Array.from({ length: 6 }, (_, n) => {
    const date = new Date(Date.UTC(year, month - 1 - (5 - n), 1));
    const key = date.toISOString().slice(0, 7);
    return {
      label: date.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }),
      value: db.invoices.filter((i) => i.date.startsWith(key)).reduce((a, i) => a + i.total, 0),
    };
  });
  const thisMonth = months[5].value, lastMonth = months[4].value;
  const change = lastMonth ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100) : 0;
  const halfYear = months.reduce((a, m) => a + m.value, 0);
  const best = months.reduce((a, m) => (m.value > a.value ? m : a));

  const good = output.reduce((a, d) => a + d.good, 0), rejected = output.reduce((a, d) => a + d.rejected, 0);
  const busyDays = output.filter((d) => d.good > 0).length;

  const stock = stockTotals(db);
  const itemCount = db.items.length || 1;
  const short = db.items
    .map((i) => ({ item: i, have: stock(i.id) }))
    .filter(({ item, have }) => have <= 0 || (item.reorderLevel > 0 && have <= item.reorderLevel))
    .sort((a, b) => a.have / (a.item.reorderLevel || 1) - b.have / (b.item.reorderLevel || 1))
    .slice(0, 3);

  const sold = totalBy(db.invoices.flatMap((i) => i.lines), (l) => items.get(l.itemId)!.category, (l) => l.qty * l.rate).slice(0, 5);
  const activity = [...db.activity].sort((a, b) => b.at.localeCompare(a.at) || b.id - a.id).slice(0, 6);
  const actions = [
    { href: "/erp/sale", label: "New Sale", note: "Order or stock sale", icon: ShoppingCart },
    { href: "/erp/purchases/new", label: "Buy Material", note: "Make a purchase slip", icon: PackagePlus },
    { href: "/erp/reports", label: "View Reports", note: "Charts and totals", icon: BarChart3 },
    { href: "/erp/daily", label: "Daily Report", note: "What happened today", icon: CalendarCheck },
  ];
  const hour = Number(new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(11, 13));

  return (
    <div className="space-y-5">
      {denied && <p className="rounded-2xl bg-rust/10 px-4 py-2 text-sm font-bold text-rust">Your profile does not have access to that screen.</p>}

      <section className="grad-navy weave relative overflow-hidden rounded-3xl p-5 sm:px-7">
        <div className="absolute inset-y-0 right-0 hidden w-1/2 md:block">
          <Image src="/images/buttons.jpg" alt="" fill priority sizes="40vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#17233a] via-[#17233a]/70 to-[#17233a]/30" />
        </div>
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[0.65rem] font-extrabold tracking-[0.24em] text-mustard uppercase">{day(today())}</p>
            <h1 className="mt-1 font-display text-2xl font-semibold sm:text-3xl">{hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"}, {user.name}</h1>
            <p className="mt-1 text-sm text-white/70">
              {tabs.all.count} orders · {running} job{running === 1 ? "" : "s"} running ·{" "}
              {attention.length ? <Link href="/erp/alerts" className="font-bold text-mustard underline underline-offset-4">{attention.length} need attention</Link> : "nothing needs attention"}
            </p>
          </div>
          {seesMoney && (
            <div className="rounded-2xl border border-white/20 bg-[#17233a]/70 px-5 py-3">
              <p className="flex items-center gap-1.5 text-xs font-bold text-white/60"><IndianRupee size={13} /> Billed this month</p>
              <p className="text-3xl font-extrabold tabular-nums">{compactMoney(thisMonth)}</p>
            </div>
          )}
        </div>
      </section>

      <nav aria-label="Quick actions" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {actions.map((a, n) => (
          <Link key={a.href} href={a.href} className={`lift flex items-center gap-3 rounded-2xl p-3.5 ${n === 0 ? "grad-gold" : "panel"}`}>
            <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${n === 0 ? "bg-[#17233a] text-mustard" : "grad-navy"}`}><a.icon size={20} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold">{a.label}</span>
              <span className={`hidden truncate text-[0.7rem] font-semibold sm:block ${n === 0 ? "text-ink/70" : "text-slate-500"}`}>{a.note}</span>
            </span>
            <ChevronRight size={16} className="hidden shrink-0 opacity-40 sm:block" />
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className="panel flex min-w-0 flex-col overflow-hidden rounded-3xl xl:col-span-2">
          <div className="grad-navy weave flex flex-wrap items-end justify-between gap-4 px-5 py-4">
            <div>
              <h2 className="text-[0.65rem] font-extrabold tracking-[0.2em] text-mustard uppercase">Factory work, last 14 days</h2>
              <p className="mt-1 text-3xl font-extrabold tabular-nums">{qty(good)} <span className="text-sm font-bold text-white/60">good pieces</span></p>
            </div>
            <dl className="flex gap-2">
              {[["Per working day", qty(busyDays ? Math.round(good / busyDays) : 0)], ["Rejected", qty(rejected)], ["Pass rate", good + rejected ? `${((good / (good + rejected)) * 100).toFixed(1)}%` : "-"]].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-center">
                  <dd className="text-base font-extrabold tabular-nums">{value}</dd>
                  <dt className="text-[0.62rem] font-bold text-white/60">{label}</dt>
                </div>
              ))}
            </dl>
          </div>
          <div className="flex-1 p-5">
            <Chart format="number" height="h-56" stack average="Good" labels={output.map((d) => day(d.date).slice(0, 6))}
              series={[{ name: "Good", color: "#2c56b0", values: output.map((d) => d.good) }, { name: "Rejected", color: "#a8432b", values: output.map((d) => d.rejected) }]} />
          </div>
        </section>

        <Box title="Stock health" note={`${db.items.length} products and materials`} icon={Boxes} href="/erp/inventory" link="Stock">
          <Gauge percent={Math.round((health.enough / itemCount) * 100)} />
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
            {([["Enough", health.enough, "border-b-[#2c56b0]"], ["Running low", health.low, "border-b-mustard"], ["Out of stock", health.out, "border-b-rust"]] as const).map(([label, value, edge]) => (
              <div key={label} className={`rounded-xl border border-slate-200 border-b-4 bg-white py-2 ${edge}`}>
                <dd className="text-xl font-extrabold tabular-nums">{value}</dd>
                <dt className="text-[0.62rem] font-bold text-slate-500">{label}</dt>
              </div>
            ))}
          </dl>
          {short.length > 0 && (
            <ul className="mt-3 space-y-2">
              {short.map(({ item, have }) => (
                <li key={item.id}>
                  <Link href={item.kind === "raw" ? "/erp/purchases/new" : "/erp/inventory"} className="flex items-center gap-3 rounded-2xl bg-mustard-soft/45 p-2 hover:bg-mustard-soft/80">
                    <span className="denim relative size-10 shrink-0 overflow-hidden rounded-xl"><ProductPhoto photo={photoFor(item)} category={item.category} sizes="40px" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-extrabold">{item.name}</span>
                      <span className="block text-[0.68rem] text-slate-600">{qty(have)} {item.unit} left</span>
                    </span>
                    <span className="grad-navy rounded-full px-3 py-1 text-[0.68rem] font-extrabold">{item.kind === "raw" ? "Buy" : "See"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Box>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <HomeOrders tabs={tabs} className="xl:col-span-2" />
        <Box title="On the factory floor" note={`${running} job${running === 1 ? "" : "s"} running, nearest delivery first`} icon={Factory} href="/erp/production" link="Update">
          <ul className="divide-y divide-slate-100">
            {floor.map((j) => (
              <li key={j.id}>
                <Link href="/erp/production" prefetch={false} className="group flex items-center gap-3 py-3 first:pt-0">
                  <span className="denim relative size-12 shrink-0 overflow-hidden rounded-full"><ProductPhoto photo={photoFor(j.item)} category={j.item.category} sizes="48px" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold group-hover:underline">{j.item.category} for {j.customer}</span>
                    <span className={`block truncate text-xs ${j.late ? "font-bold text-rust" : "text-slate-400"}`}>{j.late ? "Late · " : ""}At {j.step}</span>
                    <span className="mt-1.5 block h-1.5 rounded-full bg-slate-100"><span className="block h-full rounded-full bg-[#2c56b0]" style={{ width: `${j.progress}%` }} /></span>
                  </span>
                  <span className="text-sm font-extrabold tabular-nums">{j.progress}%</span>
                </Link>
              </li>
            ))}
          </ul>
          {!floor.length && <p className="py-6 text-center text-sm text-slate-400">No job cards are running.</p>}
        </Box>
      </div>

      {seesMoney && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Box title="Sales, last 6 months" note="Bills including GST; this month in gold" icon={IndianRupee} href="/erp/reports" link="Reports">
            <dl className="mb-4 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-teal-soft/70 px-3 py-2"><dt className="text-[0.65rem] font-bold text-slate-500">6 months total</dt><dd className="text-lg font-extrabold tabular-nums">{compactMoney(halfYear)}</dd></div>
              <div className="rounded-xl bg-teal-soft/70 px-3 py-2"><dt className="text-[0.65rem] font-bold text-slate-500">Best month</dt><dd className="text-lg font-extrabold">{halfYear ? best.label : "-"}</dd></div>
              <div className="rounded-xl bg-mustard-soft/60 px-3 py-2">
                <dt className="text-[0.65rem] font-bold text-slate-500">Against last month</dt>
                <dd className={`flex items-center gap-1 text-lg font-extrabold tabular-nums ${change < 0 ? "text-rust" : ""}`}>
                  {lastMonth ? <>{change >= 0 ? <TrendingUp size={15} /> : <TrendingDown size={15} />}{change >= 0 ? "+" : ""}{change}%</> : "-"}
                </dd>
              </div>
            </dl>
            <Chart format="money" height="h-48" values highlightLast average="Billed" labels={months.map((m) => m.label)} series={[{ name: "Billed", color: "#2c56b0", values: months.map((m) => m.value) }]} />
          </Box>
          <Box title="Best selling ranges" note="Billed value before GST" icon={Trophy} href="/erp/items" link="Products">
            <Ranking data={sold} format="money" empty="No bills yet." />
          </Box>
        </div>
      )}

      <Box title="Latest updates" note="Entries from every team" icon={History}>
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {activity.map((a) => {
            const Icon = UPDATE_ICON[a.entity] ?? History;
            return (
              <li key={a.id} className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-teal-soft text-teal"><Icon size={16} /></span>
                <span className="min-w-0">
                  <span className="block text-sm leading-snug font-semibold">{a.entity === "order" && <strong>{orders.get(a.entityId)?.code}: </strong>}{a.action}</span>
                  <span className="block text-[0.7rem] text-slate-400">{users.get(a.userId!)?.name ?? "Tally connector"} · {when(a.at)}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </Box>
    </div>
  );
}
