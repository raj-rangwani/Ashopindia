/** The sums behind the Reports and Daily Report screens. */
import { today } from "./format.ts";
import { byId, orderValue, totalBy } from "./lookup.ts";
import type { Invoice, Order, Store } from "./types.ts";

export const RANGES = [["7", "7 days"], ["30", "30 days"], ["90", "90 days"], ["365", "1 year"]] as const;

export const addDays = (date: string, days: number) => new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
/** The date in India on which a saved moment fell. */
export const indiaDate = (iso: string) => new Date(Date.parse(iso) + 5.5 * 3600e3).toISOString().slice(0, 10);
const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const short = (date: string, options: Intl.DateTimeFormatOptions) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { ...options, timeZone: "UTC" });
const sum = <T>(rows: T[], of: (row: T) => number) => rows.reduce((total, row) => total + of(row), 0);

export type ReportQuery = { range: string; from: string; to: string; customer: string; category: string; by: string };

/** The dates being looked at, and the equally long stretch before them to compare with. */
export function period(query: ReportQuery, now = today()) {
  const custom = query.range === "custom" && isDate(query.from) && isDate(query.to) && query.from <= query.to;
  const range = custom ? "custom" : RANGES.some(([key]) => key === query.range) ? query.range : "30";
  const to = custom ? query.to : now;
  const earliest = addDays(to, -730);
  const from = custom ? (query.from < earliest ? earliest : query.from) : addDays(now, 1 - Number(range));
  const days = daysBetween(from, to) + 1;
  return { range, from, to, days, beforeFrom: addDays(from, -days), beforeTo: addDays(from, -1) };
}

/** Points along the time axis: days for a short stretch, then weeks, then months. */
export function buckets(from: string, to: string) {
  const days = daysBetween(from, to) + 1;
  const found: { from: string; to: string; label: string }[] = [];
  if (days <= 92) {
    const step = days <= 31 ? 1 : 7;
    // Weeks are counted back from the last day, so that the newest point is always a full one.
    for (let end = to; end >= from; end = addDays(end, -step)) {
      const start = addDays(end, 1 - step) < from ? from : addDays(end, 1 - step);
      found.unshift({ from: start, to: end, label: short(start, { day: "numeric", month: "short" }) });
    }
  } else {
    for (let start = from; start <= to; ) {
      const next = `${addDays(`${start.slice(0, 7)}-28`, 4).slice(0, 7)}-01`;
      found.push({ from: start, to: addDays(next, -1) < to ? addDays(next, -1) : to, label: short(start, { month: "short", year: "2-digit" }) });
      start = next;
    }
  }
  return found;
}

/** Every finished production step: when, how many good and rejected, and whose goods. */
export function factoryEntries(db: Store) {
  const orders = byId(db.orders), items = byId(db.items);
  return db.jobs.flatMap((job) => {
    const order = orders.get(job.orderId)!;
    const item = items.get(order.lines.find((l) => l.id === job.lineId)!.itemId)!;
    return job.stages
      .filter((s) => s.status === "done" && s.doneAt)
      .map((s) => ({
        date: indiaDate(s.doneAt!), at: s.doneAt!, stage: s.name, good: s.goodQty!, rejected: s.rejectedQty!,
        job: job.code, orderId: order.id, order: order.code, customerId: order.customerId, item, by: s.doneBy, note: s.note,
      }));
  });
}

export function report(db: Store, query: ReportQuery, now = today()) {
  const dates = period(query, now);
  const parties = byId(db.parties), items = byId(db.items), users = byId(db.users), orders = byId(db.orders);
  const name = (id: number | null) => (id === null ? "" : (users.get(id)?.name ?? ""));
  const customerOk = (id: number) => !query.customer || parties.get(id)!.name === query.customer;
  const inCategory = <T extends { itemId: number }>(lines: T[]) => (query.category ? lines.filter((l) => items.get(l.itemId)!.category === query.category) : lines);
  const seller = (bill: Invoice) => name(bill.orderId ? (orders.get(bill.orderId)?.salespersonId ?? null) : bill.createdBy);

  const bills = db.invoices.flatMap((bill) => {
    if (bill.date < dates.beforeFrom || bill.date > dates.to || !customerOk(bill.customerId)) return [];
    const by = seller(bill);
    if (query.by && by !== query.by) return [];
    const lines = inCategory(bill.lines);
    if (!lines.length) return [];
    // Without a product filter the amount is the bill's own total; with one, the matching lines with their GST.
    const amount = query.category ? sum(lines, (l) => l.qty * l.rate * (1 + l.gstRate / 100)) : bill.total;
    return [{ date: bill.date, kind: bill.kind, customerId: bill.customerId, by, lines, amount, pieces: sum(lines, (l) => l.qty) }];
  });
  const booked = db.orders.flatMap((order: Order) => {
    if (order.status === "cancelled" || order.orderDate < dates.beforeFrom || order.orderDate > dates.to || !customerOk(order.customerId)) return [];
    if (query.by && name(order.salespersonId) !== query.by) return [];
    const lines = inCategory(order.lines);
    return lines.length ? [{ date: order.orderDate, status: order.status, value: orderValue({ lines }) }] : [];
  });
  const made = factoryEntries(db).filter(
    (e) =>
      e.date >= dates.beforeFrom && e.date <= dates.to && customerOk(e.customerId) &&
      (!query.category || e.item.category === query.category) && (!query.by || name(orders.get(e.orderId)!.salespersonId) === query.by),
  );

  const within = <T extends { date: string }>(rows: T[], from: string, to: string) => rows.filter((r) => r.date >= from && r.date <= to);
  const totals = (from: string, to: string) => {
    const b = within(bills, from, to), o = within(booked, from, to), m = within(made, from, to);
    return {
      sales: sum(b, (r) => r.amount), bills: b.length, pieces: sum(b, (r) => r.pieces),
      booked: sum(o, (r) => r.value), orders: o.length, good: sum(m, (r) => r.good), rejected: sum(m, (r) => r.rejected),
    };
  };

  const current = within(bills, dates.from, dates.to);
  const factory = within(made, dates.from, dates.to);
  const lines = current.flatMap((b) => b.lines);
  const value = (l: { qty: number; rate: number }) => l.qty * l.rate;
  const stages = totalBy(factory, (e) => e.stage, (e) => e.rejected).filter((r) => r.value > 0);
  const passed = new Map(totalBy(factory, (e) => e.stage, (e) => e.good + e.rejected).map((r) => [r.label, r.value]));
  const pieces = new Map(totalBy(lines, (l) => items.get(l.itemId)!.name, (l) => l.qty).map((r) => [r.label, r.value]));

  return {
    ...dates,
    totals: totals(dates.from, dates.to),
    before: totals(dates.beforeFrom, dates.beforeTo),
    // prevSales is the matching point of the stretch before, for comparing the two.
    series: buckets(dates.from, dates.to).map((b) => ({ ...b, ...totals(b.from, b.to), prevSales: totals(addDays(b.from, -dates.days), addDays(b.to, -dates.days)).sales })),
    byCategory: totalBy(lines, (l) => items.get(l.itemId)!.category, value),
    byPerson: totalBy(current, (b) => b.by || "Not recorded", (b) => b.amount),
    byKind: totalBy(current, (b) => (b.kind === "order" ? "Factory orders" : "Sold from stock"), (b) => b.amount),
    byStatus: totalBy(within(booked, dates.from, dates.to), (o) => o.status as string, () => 1),
    rejects: stages.map((s) => ({ ...s, rate: s.value / passed.get(s.label)! })),
    topCustomers: totalBy(current, (b) => parties.get(b.customerId)!.name, (b) => b.amount).slice(0, 6),
    topProducts: totalBy(lines, (l) => items.get(l.itemId)!.name, value).slice(0, 6).map((r) => ({ ...r, pieces: pieces.get(r.label)! })),
  };
}
export type Report = ReturnType<typeof report>;

/** What happened on one day: sales, factory work and material. */
export function dailyReport(db: Store, date: string) {
  const parties = byId(db.parties), items = byId(db.items), users = byId(db.users);
  const name = (id: number | null) => (id === null ? "" : (users.get(id)?.name ?? ""));
  const described = (lines: { itemId: number; qty: number }[]) => ({
    products: lines.map((l) => items.get(l.itemId)!.name).join(", "), pieces: sum(lines, (l) => l.qty),
  });
  const bills = db.invoices
    .filter((i) => i.date === date)
    .map((i) => ({ code: i.code, customer: parties.get(i.customerId)!.name, total: i.total, kind: i.kind, by: name(i.createdBy), ...described(i.lines) }));
  const orders = db.orders
    .filter((o) => o.orderDate === date && o.status !== "cancelled")
    .map((o) => ({ id: o.id, code: o.code, customer: parties.get(o.customerId)!.name, value: orderValue(o), by: name(o.salespersonId), ...described(o.lines) }));
  const factory = factoryEntries(db)
    .filter((e) => e.date === date)
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((e) => ({ job: e.job, orderId: e.orderId, order: e.order, product: e.item.name, stage: e.stage, good: e.good, rejected: e.rejected, note: e.note, by: name(e.by) }));
  const material = db.purchases
    .filter((p) => p.status !== "cancelled" && (p.orderDate === date || p.receivedDate === date))
    .map((p) => ({
      code: p.code, supplier: parties.get(p.supplierId)!.name, arrived: p.receivedDate === date,
      what: p.lines.map((l) => `${items.get(l.itemId)!.name} (${l.qty} ${items.get(l.itemId)!.unit})`).join(", "),
      value: sum(p.lines, (l) => l.qty * l.rate),
    }));
  return {
    date, bills, orders, factory, material,
    totals: {
      sales: sum(bills, (b) => b.total), booked: sum(orders, (o) => o.value),
      good: sum(factory, (f) => f.good), rejected: sum(factory, (f) => f.rejected),
    },
  };
}
