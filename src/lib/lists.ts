/**
 * The long lists. They are searched, filtered and cut into pages here on the server, so the browser
 * receives only the rows on the screen, however many records there are.
 */
import { photoFor } from "../content/photos.ts";
import { mine } from "./access.ts";
import { GST_STATES } from "./constants.ts";
import { today } from "./format.ts";
import { orderValue } from "./lookup.ts";
import { computeTotals } from "./money.ts";
import { companyState, getSettings } from "./services.ts";
import { salesHistory, type Viewer } from "./sales.ts";
import type { Order, Party, Stage, Store } from "./types.ts";

/** Past this many customers a drop-down is no use, and the search box does the job. */
const DROPDOWN_LIMIT = 200;
const BOARD_COLUMN = 20;
const names = new Intl.Collator("en-IN", { sensitivity: "base" });
const distinct = (values: string[]) => [...new Set(values.filter(Boolean))].sort(names.compare);
const found = (term: string, ...values: string[]) => !term || values.join(" ").toLowerCase().includes(term);
const add = <T>(rows: T[], of: (row: T) => number) => rows.reduce((total, row) => total + of(row), 0);
const plusDays = (date: string, days: number) => new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10);

export function paginate<T>(rows: T[], page: number, size: number) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const at = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { rows: rows.slice((at - 1) * size, at * size), page: at, pages, found: rows.length };
}

export type CustomerQuery = { q: string; show: string; city: string; state: string; sort: string; page: number };

export function customerList(db: Store, user: Viewer, query: CustomerQuery, now = today()) {
  const none = { orders: 0, stockSales: 0, pieces: 0, total: 0, last: "" };
  const sums = new Map<number, typeof none>();
  for (const sale of salesHistory(db, user)) {
    if (sale.status === "cancelled") continue;
    let sum = sums.get(sale.customerId);
    if (!sum) sums.set(sale.customerId, (sum = { ...none, last: sale.date })); // the list is newest first
    if (sale.kind === "order") sum.orders++;
    else sum.stockSales++;
    sum.pieces += sale.pieces;
    sum.total += sale.total;
  }
  const all = db.parties
    .filter((p) => p.kind === "customer")
    .map((p) => ({
      id: p.id, name: p.name, contact: p.contact, phone: p.phone, email: p.email, gstin: p.gstin, address: p.address, city: p.city,
      stateCode: p.stateCode, state: GST_STATES[p.stateCode], ...(sums.get(p.id) ?? none),
    }));
  const month = `${now.slice(0, 7)}-01`;
  const boughtThisMonth = (c: (typeof all)[number]) => c.last >= month;
  const noSale = (c: (typeof all)[number]) => !c.last;
  const term = query.q.trim().toLowerCase();
  const base = all.filter((c) => found(term, c.name, c.contact, c.phone, c.city, c.gstin) && (!query.city || c.city === query.city) && (!query.state || c.state === query.state));
  const shown = base
    .filter((c) => (query.show === "month" ? boughtThisMonth(c) : query.show === "none" ? noSale(c) : true))
    .sort((a, b) => (query.sort === "total" ? b.total - a.total : query.sort === "last" ? b.last.localeCompare(a.last) : names.compare(a.name, b.name)));
  return {
    ...paginate(shown, query.page, 30),
    stats: { customers: all.length, month: all.filter(boughtThisMonth).length, sales: add(all, (c) => c.total), none: all.filter(noSale).length },
    chips: { all: base.length, month: base.filter(boughtThisMonth).length, none: base.filter(noSale).length },
    cities: distinct(all.map((c) => c.city)),
    states: distinct(all.map((c) => c.state)),
  };
}

export type SalesQuery = { q: string; kind: string; customer: string; category: string; by: string; status: string; from: string; to: string; page: number };

export function salesList(db: Store, user: Viewer, query: SalesQuery, now = today()) {
  const rows = salesHistory(db, user);
  const term = query.q.trim().toLowerCase();
  const shown = rows.filter((r) =>
    (!query.kind || r.kind === query.kind) &&
    (!term || found(term, r.code, r.bills.join(" "), r.customer, r.city, r.product)) &&
    (!query.customer || r.customer === query.customer) &&
    (!query.category || r.categories.includes(query.category)) &&
    (!query.by || r.by === query.by) &&
    (!query.status || r.status === query.status) &&
    (!query.from || r.date >= query.from) &&
    (!query.to || r.date <= query.to));
  const sold = rows.filter((r) => r.status !== "cancelled");
  const month = sold.filter((r) => r.date >= `${now.slice(0, 7)}-01`);
  const counted = shown.filter((r) => r.status !== "cancelled");
  const customers = distinct(rows.map((r) => r.customer));
  return {
    ...paginate(shown, query.page, 25),
    total: rows.length,
    pieces: add(counted, (r) => r.pieces),
    amount: add(counted, (r) => r.total),
    stats: { today: add(sold.filter((r) => r.date === now), (r) => r.total), month: add(month, (r) => r.total), count: month.length, pieces: add(month, (r) => r.pieces) },
    choices: {
      customers: customers.length <= DROPDOWN_LIMIT ? customers : [],
      categories: distinct(rows.flatMap((r) => r.categories)),
      people: distinct(rows.map((r) => r.by)),
      statuses: distinct(rows.map((r) => r.status)),
    },
  };
}

export type OrderQuery = { q: string; status: string; customer: string; category: string; by: string; due: string; booked: string; sort: string; view: string; page: number };

/** The order's path through the business, in the order it happens. */
export const FLOW = ["new", "in_production", "ready", "billed"] as const;
const OPEN = ["new", "in_production", "ready"];

export function orderList(db: Store, user: Viewer, query: OrderQuery, now = today()) {
  const parties = new Map(db.parties.map((p) => [p.id, p]));
  const items = new Map(db.items.map((i) => [i.id, i]));
  const users = new Map(db.users.map((u) => [u.id, u.name]));
  const row = (o: Order) => {
    const party = parties.get(o.customerId)!;
    const item = items.get(o.lines[0].itemId)!;
    return {
      id: o.id, code: o.code, customerId: party.id, customer: party.name, city: party.city, status: o.status as string, urgent: o.priority === "urgent",
      booked: o.orderDate, due: o.dueDate, by: users.get(o.salespersonId!) ?? "", value: orderValue(o), pieces: add(o.lines, (l) => l.qty),
      product: item.name, more: o.lines.length - 1, sku: item.sku, category: item.category, photo: photoFor(item),
      categories: [...new Set(o.lines.map((l) => items.get(l.itemId)!.category))],
    };
  };
  const all = db.orders.filter((o) => mine(user, o.salespersonId)).map(row);
  type Row = (typeof all)[number];
  const isOpen = (o: Row) => OPEN.includes(o.status);
  const isLate = (o: Row) => isOpen(o) && o.due < now;
  const isUrgent = (o: Row) => o.urgent && isOpen(o);
  const booked = query.booked === "today" ? now : query.booked === "week" ? plusDays(now, -6) : query.booked === "month" ? `${now.slice(0, 7)}-01` : "";
  const dueBy = query.due ? plusDays(now, Number(query.due) || 0) : "";
  const term = query.q.trim().toLowerCase();
  /** Everything the drop-downs and the search allow; the steps and buttons narrow this further. */
  const base = all.filter((o) =>
    (!term || found(term, o.code, o.customer, o.city, o.product)) &&
    (!query.customer || o.customer === query.customer) &&
    (!query.category || o.categories.includes(query.category)) &&
    (!query.by || o.by === query.by) &&
    (!booked || o.booked >= booked) &&
    (!dueBy || (isOpen(o) && o.due >= now && o.due <= dueBy)));
  const picked = (o: Row) => !query.status || (query.status === "late" ? isLate(o) : query.status === "urgent" ? isUrgent(o) : o.status === query.status);
  const shown = base
    .filter(picked)
    .sort((a, b) => (query.sort === "due" ? a.due.localeCompare(b.due) : query.sort === "value" ? b.value - a.value : b.id - a.id));
  const board = query.view === "board";
  const page = paginate(shown, query.page, 25);
  const columns = board ? FLOW.map((step) => shown.filter((o) => o.status === step)) : [];
  const drawn = board ? columns.flatMap((c) => c.slice(0, BOARD_COLUMN)) : page.rows;

  // Work done is worked out only for the orders that will be drawn.
  const wanted = new Set(drawn.map((o) => o.id));
  const stages = new Map<number, Stage[]>(drawn.map((o) => [o.id, []]));
  for (const job of db.jobs) if (wanted.has(job.orderId) && job.status !== "cancelled") stages.get(job.orderId)!.push(...job.stages);
  const rows = drawn.map((o) => {
    const own = stages.get(o.id)!;
    const finished = o.status === "ready" || o.status === "billed";
    const working = [...new Set(own.filter((s) => s.status === "active").map((s) => s.name))].join(", ");
    return {
      ...o,
      progress: finished ? 100 : own.length ? Math.round((own.filter((s) => s.status === "done").length / own.length) * 100) : 0,
      step: o.status === "new" ? "Not started" : o.status === "ready" ? "Packed" : o.status === "billed" ? "Bill made" : working,
    };
  });

  const open = all.filter(isOpen);
  const customers = distinct(all.map((o) => o.customer));
  return {
    rows,
    page: page.page, pages: board ? 1 : page.pages, found: shown.length, total: all.length,
    columnCounts: columns.map((c) => c.length),
    pieces: add(shown, (o) => o.pieces), value: add(shown, (o) => o.value),
    base: base.length,
    steps: FLOW.map((step) => { const here = base.filter((o) => o.status === step); return { count: here.length, value: add(here, (o) => o.value) }; }),
    chips: { late: base.filter(isLate).length, urgent: base.filter(isUrgent).length, cancelled: base.filter((o) => o.status === "cancelled").length },
    stats: { open: open.length, late: all.filter(isLate).length, pieces: add(open, (o) => o.pieces), value: add(open, (o) => o.value) },
    choices: {
      customers: customers.length <= DROPDOWN_LIMIT ? customers : [],
      categories: distinct(all.flatMap((o) => o.categories)),
      people: distinct(all.map((o) => o.by)),
    },
  };
}

export type Customer = { id: number; name: string; city: string; phone: string; last?: { code: string; lines: { itemId: number; qty: number; rate: number }[] } };

/** Adds each customer's latest order, for "Repeat last order". */
export function withLastOrder(db: Store, user: Viewer, parties: Party[]): Customer[] {
  const ids = new Set(parties.map((p) => p.id));
  const last = new Map<number, Order>();
  for (const o of db.orders) if (ids.has(o.customerId) && o.status !== "cancelled" && mine(user, o.salespersonId)) last.set(o.customerId, o);
  return parties.map((p) => {
    const o = last.get(p.id);
    return { id: p.id, name: p.name, city: p.city, phone: p.phone, last: o && { code: o.code, lines: o.lines.map((l) => ({ itemId: l.itemId, qty: l.qty, rate: l.rate })) } };
  });
}

/** The few customers whose name fits what has been typed: the exact one first, then names starting with it. */
export function customerMatches(db: Store, user: Viewer, typed: string) {
  const term = typed.trim().toLowerCase();
  if (!term) return [];
  const rank = (p: Party) => (p.name.toLowerCase() === term ? 0 : p.name.toLowerCase().startsWith(term) ? 1 : 2);
  const matches = db.parties.filter((p) => p.kind === "customer" && p.name.toLowerCase().includes(term));
  return withLastOrder(db, user, matches.sort((a, b) => rank(a) - rank(b) || names.compare(a.name, b.name)).slice(0, 8));
}

export type StockQuery = { q: string; item: string; place: string; reason: string; from: string; to: string; page: number };

/** Every time stock went up or down, newest first. */
export function stockHistory(db: Store, query: StockQuery) {
  const items = new Map(db.items.map((i) => [i.id, i])), users = new Map(db.users.map((u) => [u.id, u.name]));
  const term = query.q.trim().toLowerCase();
  const rows = db.stockMoves.filter((m) => {
    const item = items.get(m.itemId)!;
    const date = new Date(Date.parse(m.at) + 5.5 * 3600e3).toISOString().slice(0, 10);
    return (
      (!query.item || item.name === query.item) && (!query.place || m.location === query.place) && (!query.reason || m.reason === query.reason) &&
      (!query.from || date >= query.from) && (!query.to || date <= query.to) && found(term, item.name, item.sku, m.ref, m.reason)
    );
  });
  rows.sort((a, b) => b.at.localeCompare(a.at) || b.id - a.id);
  const page = paginate(rows, query.page, 25);
  return {
    ...page,
    rows: page.rows.map((m) => {
      const item = items.get(m.itemId)!;
      return {
        id: m.id, at: m.at, name: item.name, unit: item.unit, category: item.category, photo: photoFor(item),
        place: m.location, qty: m.qty, reason: m.reason, ref: m.ref, by: (m.userId !== null && users.get(m.userId)) || "",
      };
    }),
    came: rows.filter((m) => m.qty > 0).length,
    went: rows.filter((m) => m.qty < 0).length,
    choices: { items: distinct(db.items.map((i) => i.name)), reasons: distinct(db.stockMoves.map((m) => m.reason)) },
  };
}

/* ---------- purchases, suppliers and bills ---------- */

const lineValue = (lines: { qty: number; rate: number }[]) => add(lines, (l) => l.qty * l.rate);

/** A purchase with its lines, amounts and how far it has travelled. */
function purchaseViews(db: Store, now: string) {
  const parties = new Map(db.parties.map((p) => [p.id, p])), items = new Map(db.items.map((i) => [i.id, i]));
  const tally = new Map(db.tallyJobs.filter((t) => t.type === "purchase").map((t) => [t.refId, t]));
  const home = companyState(getSettings(db));
  return (p: Store["purchases"][number]) => {
    const supplier = parties.get(p.supplierId)!;
    const totals = computeTotals(p.lines, supplier.stateCode !== home);
    const job = tally.get(p.id);
    return {
      id: p.id, code: p.code, supplierId: supplier.id, supplier: supplier.name, phone: supplier.phone, date: p.orderDate, received: p.receivedDate,
      status: p.status, bill: p.billNo, notes: p.notes, value: totals.taxable / 100, total: totals.total / 100,
      waiting: p.status === "ordered" ? Math.max(Math.round((Date.parse(now) - Date.parse(p.orderDate)) / 864e5), 0) : 0,
      tally: job ? { status: job.status, voucher: job.voucherNo } : null,
      lines: p.lines.map((l) => {
        const item = items.get(l.itemId)!;
        return { name: item.name, unit: item.unit, category: item.category, photo: photoFor(item), qty: l.qty, rate: l.rate };
      }),
    };
  };
}

export type PurchaseQuery = { q: string; status: string; supplier: string; page: number };

export function purchaseList(db: Store, query: PurchaseQuery, now = today()) {
  const view = purchaseViews(db, now);
  const parties = new Map(db.parties.map((p) => [p.id, p.name])), items = new Map(db.items.map((i) => [i.id, i.name]));
  const term = query.q.trim().toLowerCase();
  const scoped = db.purchases.filter(
    (p) => (!query.supplier || parties.get(p.supplierId) === query.supplier) && found(term, p.code, p.billNo, parties.get(p.supplierId)!, ...p.lines.map((l) => items.get(l.itemId)!)),
  );
  const rows = scoped.filter((p) => !query.status || p.status === query.status);
  // Deliveries still awaited come first, then the newest.
  rows.sort((a, b) => Number(b.status === "ordered") - Number(a.status === "ordered") || b.id - a.id);
  const page = paginate(rows, query.page, 10);
  const awaited = db.purchases.filter((p) => p.status === "ordered");
  const month = db.purchases.filter((p) => p.status === "received" && p.receivedDate!.startsWith(now.slice(0, 7)));
  return {
    ...page,
    rows: page.rows.map(view),
    counts: { "": scoped.length, ordered: scoped.filter((p) => p.status === "ordered").length, received: scoped.filter((p) => p.status === "received").length, cancelled: scoped.filter((p) => p.status === "cancelled").length },
    stats: { awaited: awaited.length, awaitedValue: add(awaited, (p) => lineValue(p.lines)), monthValue: add(month, (p) => lineValue(p.lines)), all: db.purchases.length },
    suppliers: distinct(db.parties.filter((p) => p.kind === "supplier").map((p) => p.name)),
  };
}

export type SupplierQuery = { q: string; show: string; sort: string; page: number };

export function supplierList(db: Store, query: SupplierQuery, now = today()) {
  const items = new Map(db.items.map((i) => [i.id, i.name]));
  const sums = new Map<number, { orders: number; spend: number; waiting: number; last: string; bought: Set<string> }>();
  for (const p of db.purchases) {
    if (p.status === "cancelled") continue;
    const entry = sums.get(p.supplierId) ?? { orders: 0, spend: 0, waiting: 0, last: "", bought: new Set<string>() };
    entry.orders++;
    entry.spend += lineValue(p.lines);
    if (p.status === "ordered") entry.waiting++;
    if (p.orderDate > entry.last) entry.last = p.orderDate;
    for (const l of p.lines) entry.bought.add(items.get(l.itemId)!);
    sums.set(p.supplierId, entry);
  }
  const term = query.q.trim().toLowerCase();
  const all = db.parties.filter((p) => p.kind === "supplier");
  const matching = all.filter((p) => found(term, p.name, p.contact, p.phone, p.city, p.gstin, ...(sums.get(p.id)?.bought ?? [])));
  const waiting = matching.filter((p) => sums.get(p.id)?.waiting), none = matching.filter((p) => !sums.has(p.id));
  const rows = query.show === "waiting" ? waiting : query.show === "none" ? none : [...matching];
  const spendOf = (id: number) => sums.get(id)?.spend ?? 0, lastOf = (id: number) => sums.get(id)?.last ?? "";
  rows.sort((a, b) => (query.sort === "spend" ? spendOf(b.id) - spendOf(a.id) : query.sort === "last" ? lastOf(b.id).localeCompare(lastOf(a.id)) : 0) || names.compare(a.name, b.name));
  const page = paginate(rows, query.page, 12);
  const everything = [...sums.values()];
  const total = add(everything, (s) => s.spend), most = everything.reduce((m, s) => Math.max(m, s.spend), 0);
  return {
    ...page,
    rows: page.rows.map((p) => {
      const sum = sums.get(p.id);
      return {
        ...p, state: GST_STATES[p.stateCode], orders: sum?.orders ?? 0, spend: sum?.spend ?? 0, waiting: sum?.waiting ?? 0, last: sum?.last ?? "",
        bought: [...(sum?.bought ?? [])].slice(0, 3), more: Math.max((sum?.bought.size ?? 0) - 3, 0),
        /** Part of all our buying, in percent. */
        share: total ? (spendOf(p.id) / total) * 100 : 0, top: most > 0 && spendOf(p.id) === most,
      };
    }),
    counts: { "": matching.length, waiting: waiting.length, none: none.length },
    stats: {
      suppliers: all.length, waiting: all.filter((p) => sums.get(p.id)?.waiting).length,
      month: add(db.purchases.filter((p) => p.status !== "cancelled" && p.orderDate.startsWith(now.slice(0, 7))), (p) => lineValue(p.lines)),
    },
  };
}

export function supplierHistory(db: Store, id: number, now = today()) {
  const party = db.parties.find((p) => p.id === id && p.kind === "supplier");
  if (!party) return null;
  const view = purchaseViews(db, now);
  const purchases = db.purchases.filter((p) => p.supplierId === id).sort((a, b) => b.id - a.id).map(view);
  const counted = purchases.filter((p) => p.status !== "cancelled");
  const bought = new Map<string, { name: string; unit: string; category: string; photo: string | null; qty: number; value: number }>();
  for (const line of counted.flatMap((p) => p.lines)) {
    const entry = bought.get(line.name) ?? { name: line.name, unit: line.unit, category: line.category, photo: line.photo, qty: 0, value: 0 };
    entry.qty += line.qty;
    entry.value += line.qty * line.rate;
    bought.set(line.name, entry);
  }
  return {
    party, state: GST_STATES[party.stateCode], purchases,
    spend: add(counted, (p) => p.value), waiting: counted.filter((p) => p.status === "ordered").length,
    favourites: [...bought.values()].sort((a, b) => b.value - a.value).slice(0, 5),
  };
}

export type BillQuery = { q: string; show: string; type: string; page: number };
const BILL_GROUPS: Record<string, string> = { failed: "attention", check: "attention", queued: "waiting", sending: "waiting", done: "done" };

/** Everything that goes to Tally: sales bills and purchase vouchers. */
export function billList(db: Store, query: BillQuery, now = today()) {
  const parties = new Map(db.parties.map((p) => [p.id, p.name])), orders = new Map(db.orders.map((o) => [o.id, o.code]));
  const invoices = new Map(db.invoices.map((i) => [i.id, i])), purchases = new Map(db.purchases.map((p) => [p.id, p]));
  const all = db.tallyJobs.map((t) => {
    const invoice = t.type === "sales" ? invoices.get(t.refId) : undefined;
    const purchase = t.type === "purchase" ? purchases.get(t.refId) : undefined;
    return {
      job: t.id, type: t.type, refId: t.refId, status: t.status, group: BILL_GROUPS[t.status], voucher: t.voucherNo, error: t.error,
      ref: invoice?.code ?? purchase!.code,
      party: parties.get(invoice?.customerId ?? purchase!.supplierId)!,
      date: (invoice?.date ?? purchase!.receivedDate)!,
      total: invoice?.total ?? Math.round(add(purchase!.lines, (l) => l.qty * l.rate * (1 + l.gstRate / 100))),
      orderId: invoice?.orderId ?? null, orderCode: invoice?.orderId ? orders.get(invoice.orderId)! : "",
    };
  });
  const term = query.q.trim().toLowerCase();
  const scoped = all.filter((r) => (!query.type || r.type === query.type) && found(term, r.ref, r.party, r.voucher, r.orderCode));
  const urgency = { attention: 2, waiting: 1, done: 0 } as Record<string, number>;
  const rows = scoped.filter((r) => !query.show || r.group === query.show).sort((a, b) => urgency[b.group] - urgency[a.group] || b.job - a.job);
  const count = (from: typeof all, group: string) => from.filter((r) => r.group === group).length;
  return {
    ...paginate(rows, query.page, 12),
    counts: { "": scoped.length, attention: count(scoped, "attention"), waiting: count(scoped, "waiting"), done: count(scoped, "done") },
    stats: {
      waiting: count(all, "waiting"), attention: count(all, "attention"), done: count(all, "done"),
      month: add(db.invoices.filter((i) => i.date.startsWith(now.slice(0, 7))), (i) => i.total),
    },
  };
}
