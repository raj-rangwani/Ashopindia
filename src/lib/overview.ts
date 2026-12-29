/** What needs attention, and the figures on the home screen. */
import { can, mine } from "./access.ts";
import { SETTING_DEFAULTS, type Role } from "./constants.ts";
import { day, qty, today } from "./format.ts";
import { byId } from "./lookup.ts";
import { addDays, daysBetween, factoryEntries } from "./reports.ts";
import type { Order, Store } from "./types.ts";

type Viewer = { id: number; role: Role };
const OPEN = ["new", "in_production", "ready"];

/** Every item's quantity in one pass over the stock entries, however many items there are. */
export function stockTotals(db: Store) {
  const totals = new Map<number, number>();
  for (const m of db.stockMoves) totals.set(m.itemId, (totals.get(m.itemId) ?? 0) + m.qty);
  return (itemId: number) => Math.round((totals.get(itemId) ?? 0) * 100) / 100;
}

export type Alert = {
  id: string; level: "urgent" | "soon" | "note"; group: "Orders" | "Stock" | "Purchase" | "Accounts" | "Enquiries";
  title: string; detail: string; href: string; action: string;
};

export function alerts(db: Store, user: Viewer, now = today()): Alert[] {
  const parties = byId(db.parties), stock = stockTotals(db);
  const found: Alert[] = [];
  const rule = (key: string) => Number(db.settings[key] || SETTING_DEFAULTS[key]);
  const soon = rule("due_soon_days"), wait = rule("purchase_wait_days");
  const who = (o: Order) => `${o.code} · ${parties.get(o.customerId)!.name}`;
  const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

  const open = db.orders.filter((o) => OPEN.includes(o.status) && mine(user, o.salespersonId)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  for (const o of open) {
    const left = daysBetween(now, o.dueDate);
    const href = `/erp/orders/${o.id}`;
    const id = `order-${o.id}`;
    if (left < 0) found.push({ id, level: "urgent", group: "Orders", title: `Order is ${count(-left, "day")} late`, detail: `${who(o)} · was due ${day(o.dueDate)}`, href, action: "Open order" });
    else if (o.status === "ready") found.push({ id, level: "note", group: "Orders", title: "Order is ready", detail: who(o), href, action: can(user.role, "billing") ? "Make bill" : "Open order" });
    else if (left <= soon) found.push({ id, level: "soon", group: "Orders", title: left ? `Delivery in ${count(left, "day")}` : "Delivery is today", detail: who(o), href, action: "Open order" });
  }

  if (can(user.role, "inventory")) {
    for (const i of db.items) {
      const have = stock(i.id);
      if (!(i.reorderLevel > 0) || have > i.reorderLevel) continue;
      found.push({
        id: `stock-${i.id}`, level: have <= 0 ? "urgent" : "soon", group: "Stock", title: have <= 0 ? `${i.name} is out of stock` : `${i.name} is running low`,
        detail: `${qty(have)} ${i.unit} left, warn below ${qty(i.reorderLevel)}`, href: i.kind === "raw" ? "/erp/purchases/new" : "/erp/inventory", action: i.kind === "raw" ? "Buy material" : "See stock",
      });
    }
  }
  if (can(user.role, "purchases")) {
    for (const p of db.purchases) {
      if (p.status !== "ordered" || daysBetween(p.orderDate, now) < wait) continue;
      found.push({ id: `purchase-${p.id}`, level: "soon", group: "Purchase", title: "Material has not arrived", detail: `${p.code} · ${parties.get(p.supplierId)!.name} · ordered ${day(p.orderDate)}`, href: "/erp/purchases", action: "Purchase list" });
    }
  }
  if (can(user.role, "billing")) {
    const stuck = db.tallyJobs.filter((t) => t.status === "failed" || t.status === "check").length;
    const waiting = db.tallyJobs.filter((t) => t.status === "queued" || t.status === "sending").length;
    if (stuck) found.push({ id: "tally-stuck", level: "urgent", group: "Accounts", title: `Tally could not take ${count(stuck, "entry", "entries")}`, detail: "Check the reason and send again", href: "/erp/billing", action: "Open bills" });
    if (waiting) found.push({ id: "tally-waiting", level: "note", group: "Accounts", title: `${count(waiting, "entry", "entries")} waiting for Tally`, detail: "They go when the Tally connector is running", href: "/erp/billing", action: "Open bills" });
  }
  if (can(user.role, "enquiries")) {
    for (const e of db.enquiries) {
      if (!e.handled) found.push({ id: `enquiry-${e.id}`, level: "soon", group: "Enquiries", title: "Website enquiry not answered", detail: `${e.name}, ${e.company} · ${e.interest}`, href: "/erp/enquiries", action: "Answer" });
    }
  }
  const rank = { urgent: 0, soon: 1, note: 2 };
  return found.sort((a, b) => rank[a.level] - rank[b.level]);
}

export type HomeOrder = {
  id: number; code: string; customer: string; what: string; due: string; status: Order["status"]; late: boolean;
  pieces: number; done: number; progress: number;
};

/** The order list under each tab, the daily factory output and the jobs now running. */
export function homeData(db: Store, now = today()) {
  const parties = byId(db.parties), items = byId(db.items), orders = byId(db.orders);
  const jobsOf = new Map<number, Store["jobs"]>();
  for (const job of db.jobs) if (job.status !== "cancelled") jobsOf.set(job.orderId, [...(jobsOf.get(job.orderId) ?? []), job]);
  const share = (job: Store["jobs"][number]) => job.stages.filter((s) => s.status === "done").length / job.stages.length;

  const describe = (o: Order): HomeOrder => {
    const pieces = o.lines.reduce((a, l) => a + l.qty, 0);
    const jobs = jobsOf.get(o.id) ?? [];
    const planned = jobs.reduce((a, j) => a + j.plannedQty, 0);
    const complete = o.status === "ready" || o.status === "billed";
    const fraction = complete ? 1 : planned ? jobs.reduce((a, j) => a + j.plannedQty * share(j), 0) / planned : 0;
    return {
      id: o.id, code: o.code, customer: parties.get(o.customerId)!.name, what: [...new Set(o.lines.map((l) => items.get(l.itemId)!.category))].join(" & "),
      due: o.dueDate, status: o.status, late: OPEN.includes(o.status) && o.dueDate < now,
      pieces, done: Math.round(pieces * fraction), progress: Math.round(fraction * 100),
    };
  };

  const kept = db.orders.filter((o) => o.status !== "cancelled");
  const group = (statuses: string[], newestFirst = false) => {
    const rows = kept.filter((o) => statuses.includes(o.status));
    rows.sort((a, b) => (newestFirst ? b.orderDate.localeCompare(a.orderDate) || b.id - a.id : a.dueDate.localeCompare(b.dueDate) || a.id - b.id));
    return { count: rows.length, rows: rows.slice(0, 4).map(describe) };
  };
  const tabs = {
    all: group(["new", "in_production", "ready", "billed"], true),
    making: group(["in_production"]),
    waiting: group(["new"]),
    done: group(["ready", "billed"], true),
  };

  const from = addDays(now, -13);
  const output = Array.from({ length: 14 }, (_, n) => ({ date: addDays(from, n), good: 0, rejected: 0 }));
  for (const e of factoryEntries(db)) {
    const point = output[daysBetween(from, e.date)];
    if (point) {
      point.good += e.good;
      point.rejected += e.rejected;
    }
  }

  const running = db.jobs
    .filter((j) => j.status === "open")
    .sort((a, b) => orders.get(a.orderId)!.dueDate.localeCompare(orders.get(b.orderId)!.dueDate) || a.id - b.id);
  const floor = running.slice(0, 5).map((job) => {
    const order = orders.get(job.orderId)!;
    const item = items.get(order.lines.find((l) => l.id === job.lineId)!.itemId)!;
    return {
      id: job.id, orderId: order.id, item, customer: parties.get(order.customerId)!.name,
      step: job.stages.find((s) => s.status === "active")?.name ?? "", progress: Math.round(share(job) * 100),
      late: order.dueDate < now,
    };
  });

  const stock = stockTotals(db);
  const health = { enough: 0, low: 0, out: 0 };
  for (const i of db.items) {
    const have = stock(i.id);
    if (have <= 0) health.out++;
    else if (i.reorderLevel > 0 && have <= i.reorderLevel) health.low++;
    else health.enough++;
  }

  return { tabs, output, floor, running: running.length, health };
}
