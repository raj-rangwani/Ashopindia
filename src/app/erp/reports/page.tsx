import { ArrowDown, ArrowUp, Factory, IndianRupee, Lightbulb, PieChart, Shapes, ShoppingCart, TrendingUp, TriangleAlert, Trophy, UserRound, Users } from "lucide-react";
import { Box } from "@/components/erp/box";
import { PageHero } from "@/components/erp/page-hero";
import { Chart, Donut, Leaders, SplitBar } from "@/components/erp/charts";
import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { byName } from "@/lib/lookup";
import { compactMoney, day, money, qty } from "@/lib/format";
import { report, type Report } from "@/lib/reports";
import { read } from "@/lib/store";
import { Toolbar } from "./toolbar";

const STATUS = [["new", "Not started", "#6f93d6"], ["in_production", "Being made", "#c2970a"], ["ready", "Ready", "#8a6500"], ["billed", "Completed", "#2c56b0"]] as const;

/** "+12%" against the stretch before; for rejected pieces, going up is the bad direction. */
function Change({ now, before, upIsBad }: { now: number; before: number; upIsBad?: boolean }) {
  if (!before) return <span className="text-[0.68rem] font-bold text-slate-400">{now ? "nothing before" : "no change"}</span>;
  const percent = Math.round(((now - before) / before) * 100);
  if (!percent) return <span className="text-[0.68rem] font-bold text-slate-400">same as before</span>;
  const good = percent > 0 !== !!upIsBad;
  return (
    <span className={`flex items-center gap-0.5 text-[0.68rem] font-extrabold ${good ? "text-teal" : "text-rust"}`}>
      {percent > 0 ? <ArrowUp size={11} /> : <ArrowDown size={11} />}{Math.abs(percent) > 999 ? "999+" : Math.abs(percent)}% {percent > 0 ? "more" : "less"}
    </span>
  );
}

const runningTotal = (values: number[]) => { let sum = 0; return values.map((v) => Math.round((sum += v) * 100) / 100); };

/** The report in plain sentences, for someone who only wants the gist. */
function summary(r: Report) {
  const { sales } = r.totals, before = r.before.sales;
  const lines: string[] = [];
  if (!sales) lines.push("Nothing was billed in these dates.");
  else if (!before) lines.push(`You billed ${compactMoney(sales)}. There were no sales in the ${r.days} days before.`);
  else {
    const percent = Math.round(((sales - before) / before) * 100);
    lines.push(`You billed ${compactMoney(sales)}, ${percent === 0 ? "about the same as" : percent > 0 ? `${percent}% more than` : `${-percent}% less than`} the ${r.days} days before.`);
  }
  const total = r.byCategory.reduce((a, c) => a + c.value, 0);
  if (r.byCategory[0]) lines.push(`${r.byCategory[0].label} sold the most: ${compactMoney(r.byCategory[0].value)}, ${Math.round((r.byCategory[0].value / total) * 100)}% of all sales.`);
  if (r.topCustomers[0]) lines.push(`Best customer: ${r.topCustomers[0].label}, ${compactMoney(r.topCustomers[0].value)}.`);
  if (r.rejects[0]) lines.push(`Most rejects happen at ${r.rejects[0].label}: ${qty(r.rejects[0].value)} pieces, ${(r.rejects[0].rate * 100).toFixed(1)}% of what that step handled.`);
  else if (r.totals.good) lines.push("No rejected pieces were recorded.");
  return lines;
}

export default async function Reports({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(ACCESS.reports);
  const asked = await searchParams;
  const one = (key: string) => (typeof asked[key] === "string" ? asked[key] : "");
  const db = read();
  const query = { range: one("range") || "30", from: one("from"), to: one("to"), customer: one("customer"), category: one("category"), by: one("by") };
  const r = report(db, query);
  const view = one("view") === "table" ? "table" : "";
  const customers = db.parties.filter((p) => p.kind === "customer").sort(byName).map((p) => p.name);
  const people = db.users.map((u) => u.name).sort();
  const labels = r.series.map((s) => s.label);
  const t = r.totals, was = r.before;
  const kpis = [
    { label: "Billed (with GST)", value: compactMoney(t.sales), now: t.sales, before: was.sales },
    { label: "Orders booked", value: compactMoney(t.booked), now: t.booked, before: was.booked },
    { label: "Bills made", value: qty(t.bills), now: t.bills, before: was.bills },
    { label: "Pieces sold", value: qty(t.pieces), now: t.pieces, before: was.pieces },
    { label: "Good pieces made", value: qty(t.good), now: t.good, before: was.good },
    { label: "Rejected pieces", value: qty(t.rejected), now: t.rejected, before: was.rejected, upIsBad: true },
  ];
  const header = ["From", "To", "Bills", "Billed", "Orders booked", "Good pieces", "Rejected pieces"];
  const rows = r.series.map((s) => [s.from, s.to, s.bills, Math.round(s.sales * 100) / 100, Math.round(s.booked * 100) / 100, s.good, s.rejected]);
  const status = STATUS.map(([key, label, color]) => ({ label, color, value: r.byStatus.find((s) => s.label === key)?.value ?? 0 }));
  const kinds = [["Factory orders", "#2c56b0"], ["Sold from stock", "#c2970a"]].map(([label, color]) => ({ label, color, value: Math.round(r.byKind.find((k) => k.label === label)?.value ?? 0) }));

  // The five largest product types, and the rest together.
  const rest = r.byCategory.slice(5).reduce((a, c) => a + c.value, 0);
  const shares = [...r.byCategory.slice(0, 5), ...(rest ? [{ label: "All others", value: rest }] : [])]
    .map((c, i) => ({ ...c, color: ["#2c56b0", "#c2970a", "#6f93d6", "#8a6500", "#17233a", "#aab4c8"][c.label === "All others" ? 5 : i] }));

  return (
    <div className="space-y-6 lg:space-y-8">
      <PageHero eyebrow="Reports" title="Reports and Charts" photo="/images/metal-id.jpg" stats={[]} action={<p className="text-sm font-bold text-white/80">{day(r.from)} to {day(r.to)}</p>} />
      <h1 className="hidden font-display text-2xl font-semibold print:block">Report, {day(r.from)} to {day(r.to)}</h1>

      <Toolbar query={{ ...query, range: r.range, view, page: 1 }} from={r.from} to={r.to} customers={customers.length <= 200 ? customers : []} people={people} rows={[header, ...rows]}>
        <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {kpis.map((k) => (
            <div key={k.label} className="panel flex flex-col justify-between gap-2 rounded-3xl !bg-teal-soft/70 p-5">
              <p className="text-xs font-extrabold tracking-wide text-slate-500 uppercase">{k.label}</p>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-2xl font-extrabold text-ink tabular-nums sm:text-3xl">{k.value}</p>
                <Change now={k.now} before={k.before} upIsBad={k.upIsBad} />
              </div>
            </div>
          ))}
        </section>

        <section className="grad-navy flex items-start gap-3.5 rounded-3xl p-5 sm:p-6">
          <Lightbulb size={24} className="mt-0.5 shrink-0 text-mustard" />
          <div>
            <h2 className="text-sm font-extrabold tracking-wide text-mustard uppercase">In simple words</h2>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed">{summary(r).map((line) => <li key={line}>{line}</li>)}</ul>
          </div>
        </section>

        {view === "table" ? (
          <div className="panel overflow-x-auto rounded-3xl">
            <table className="w-full min-w-[40rem] text-sm">
              <thead>
                <tr className="grad-navy text-[0.65rem] tracking-[0.12em] uppercase">
                  {["Period", "Bills", "Billed", "Orders booked", "Good pieces", "Rejected"].map((h, i) => <th key={h} className={`px-5 py-3.5 ${i ? "text-right" : "text-left"}`}>{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...r.series].reverse().map((s) => (
                  <tr key={s.from} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-bold whitespace-nowrap">{s.from === s.to ? day(s.from) : `${day(s.from)} to ${day(s.to)}`}</td>
                    {[qty(s.bills), money(s.sales), money(s.booked), qty(s.good), qty(s.rejected)].map((v, i) => <td key={i} className="px-5 py-3 text-right tabular-nums">{v}</td>)}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-mustard-soft/60 font-extrabold">
                  <td className="px-5 py-3.5">Total</td>
                  {[qty(t.bills), money(t.sales), money(t.booked), qty(t.good), qty(t.rejected)].map((v, i) => <td key={i} className="px-5 py-3.5 text-right tabular-nums">{v}</td>)}
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="space-y-8">
            <section className="space-y-4">
              <h2 className="px-1 text-xs font-extrabold tracking-[0.14em] text-slate-400 uppercase">Trends</h2>
              <Box title="Money: billed and booked" note="Blue is bills with GST; gold is orders booked, before GST" icon={IndianRupee}>
                <Chart format="money" height="h-72" labels={labels} average="Billed"
                  series={[{ name: "Billed", color: "#2c56b0", values: r.series.map((s) => s.sales) }, { name: "Orders booked", color: "#c2970a", values: r.series.map((s) => s.booked) }]} />
              </Box>
              <div className="grid gap-6 xl:grid-cols-2">
                <Box title="Are we ahead of last time?" note={`Money added up day after day, against the ${r.days} days before`} icon={TrendingUp}>
                  <p className={`mb-3 rounded-2xl px-4 py-2.5 text-sm font-extrabold ${t.sales >= was.sales ? "bg-teal-soft text-teal" : "bg-rust/10 text-rust"}`}>
                    {t.sales >= was.sales ? `Ahead by ${compactMoney(t.sales - was.sales)}` : `Behind by ${compactMoney(was.sales - t.sales)}`}
                  </p>
                  <Chart format="money" height="h-56" labels={labels}
                    series={[{ name: "This period", color: "#2c56b0", as: "line", values: runningTotal(r.series.map((s) => s.sales)) }, { name: "Period before", color: "#c2970a", as: "dashed", values: runningTotal(r.series.map((s) => s.prevSales)) }]} />
                </Box>
                <Box title="Factory: good and rejected pieces" note="Point at a date to see its pass rate" icon={Factory}>
                  <p className="mb-3 rounded-2xl bg-mustard-soft/60 px-4 py-2.5 text-sm font-extrabold">
                    {t.good + t.rejected ? `${((t.good / (t.good + t.rejected)) * 100).toFixed(1)}% of pieces passed` : "No factory entries in these dates"}
                  </p>
                  <Chart format="number" height="h-56" stack labels={labels}
                    extra={r.series.map((s) => (s.good + s.rejected ? `${((s.good / (s.good + s.rejected)) * 100).toFixed(1)}% passed` : ""))}
                    series={[{ name: "Good", color: "#2c56b0", values: r.series.map((s) => s.good) }, { name: "Rejected", color: "#a8432b", values: r.series.map((s) => s.rejected) }]} />
                </Box>
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="px-1 text-xs font-extrabold tracking-[0.14em] text-slate-400 uppercase">Order &amp; Revenue Breakdown</h2>
              <Box title="What sells most" note="Share of each product type, before GST" icon={PieChart}>
                <Donut data={shares} format="money" caption="sold, before GST" />
              </Box>
              <div className="grid gap-6 lg:grid-cols-2">
                <Box title="Where these orders stand" note={`${qty(t.orders)} order${t.orders === 1 ? "" : "s"} booked in these dates`} icon={Shapes}>
                  <SplitBar data={status} />
                </Box>
                <Box title="How the money came in" note={`${compactMoney(t.sales)} billed`} icon={ShoppingCart}>
                  <SplitBar data={kinds} format="money" />
                </Box>
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="px-1 text-xs font-extrabold tracking-[0.14em] text-slate-400 uppercase">Top Performers &amp; Quality</h2>
              <div className="grid gap-6 lg:grid-cols-2">
                <Box title="Top customers" note="By billed amount" icon={Users}><Leaders data={r.topCustomers} format="money" /></Box>
                <Box title="Top products" note="By value, before GST" icon={Trophy}><Leaders data={r.topProducts.map((p) => ({ ...p, note: `${qty(p.pieces)} pieces` }))} format="money" /></Box>
                <Box title="Who sold how much" note="By billed amount" icon={UserRound}><Leaders data={r.byPerson} format="money" /></Box>
                <Box title="Where rejects happen" note="Rejected pieces by step" icon={TriangleAlert}>
                  <Leaders tone="rust" data={r.rejects.map((x) => ({ label: x.label, value: x.value, note: `${(x.rate * 100).toFixed(1)}% of what this step handled` }))} format="number" empty="No rejected pieces in these dates." />
                </Box>
              </div>
            </section>
          </div>
        )}
      </Toolbar>
    </div>
  );
}
