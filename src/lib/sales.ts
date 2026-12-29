/** What was sold: the history list and the printable bill, both built from the saved records. */
import { photoFor } from "../content/photos.ts";
import { mine } from "./access.ts";
import { GST_STATES, type Role } from "./constants.ts";
import { computeTotals, type Line } from "./money.ts";
import { companyState, getSettings } from "./services.ts";
import type { Store } from "./types.ts";

export type Viewer = { id: number; role: Role };

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Every order booked and every sale from stock, newest first. The sales team gets its own only.
 * Give a customer to get just theirs. Records are each read once, so time grows with their number, not its square.
 */
export function salesHistory(db: Store, user: Viewer, customerId?: number) {
  const items = new Map(db.items.map((i) => [i.id, i]));
  const parties = new Map(db.parties.map((p) => [p.id, p]));
  const users = new Map(db.users.map((u) => [u.id, u.name]));
  const home = companyState(getSettings(db));
  // When each order and sale was first saved.
  const savedAt = { order: new Map<number, string>(), invoice: new Map<number, string>() };
  for (const a of db.activity) {
    const times = a.entity === "order" || a.entity === "invoice" ? savedAt[a.entity] : null;
    if (times && !times.has(a.entityId)) times.set(a.entityId, a.at);
  }
  const billsOf = new Map<number, string[]>();
  for (const i of db.invoices) {
    if (i.orderId === null) continue;
    const codes = billsOf.get(i.orderId);
    if (codes) codes.push(i.code);
    else billsOf.set(i.orderId, [i.code]);
  }
  const wanted = (id: number) => customerId === undefined || id === customerId;
  const summary = (buyer: number, lines: (Line & { itemId: number })[]) => {
    const party = parties.get(buyer)!;
    const item = items.get(lines[0].itemId)!;
    return {
      customerId: buyer, customer: party.name, city: party.city, product: item.name, sku: item.sku, category: item.category, photo: photoFor(item), more: lines.length - 1,
      categories: [...new Set(lines.map((l) => items.get(l.itemId)!.category))],
      pieces: lines.reduce((a, l) => a + l.qty, 0), total: computeTotals(lines, party.stateCode !== home).total / 100,
    };
  };

  const orders = db.orders
    .filter((o) => wanted(o.customerId) && mine(user, o.salespersonId))
    .map((o) => ({
      code: o.code, kind: "order" as "order" | "stock", orderId: o.id as number | null, date: o.orderDate, at: savedAt.order.get(o.id) ?? "",
      by: users.get(o.salespersonId!) ?? "", status: o.status as string,
      // Until the goods are billed, what can be printed is the order itself.
      bills: billsOf.get(o.id) ?? (o.status === "cancelled" ? [] : [o.code]),
      ...summary(o.customerId, o.lines),
    }));
  const counter = db.invoices
    .filter((i) => i.kind === "counter" && wanted(i.customerId) && mine(user, i.createdBy))
    .map((i) => ({
      code: i.code, kind: "stock" as "order" | "stock", orderId: null as number | null, date: i.date, at: savedAt.invoice.get(i.id) ?? "",
      by: users.get(i.createdBy!) ?? "", status: "sold", bills: [i.code], ...summary(i.customerId, i.lines),
    }));
  return [...orders, ...counter].sort((a, b) => compare(b.date, a.date) || compare(b.at, a.at) || compare(b.code, a.code));
}
export type SaleRow = ReturnType<typeof salesHistory>[number];

/** One customer with everything sold to them, and the products they buy most. */
export function customerHistory(db: Store, user: Viewer, customerId: number) {
  const party = db.parties.find((p) => p.id === customerId && p.kind === "customer");
  if (!party) return null;
  const items = new Map(db.items.map((i) => [i.id, i]));
  const orders = new Map(db.orders.filter((o) => o.customerId === customerId).map((o) => [o.id, o]));
  const invoices = new Map(db.invoices.filter((i) => i.customerId === customerId).map((i) => [i.code, i]));
  const sales = salesHistory(db, user, customerId).map((r) => {
    const source: { itemId: number; qty: number; rate: number }[] = r.orderId ? orders.get(r.orderId)!.lines : invoices.get(r.code)!.lines;
    return { ...r, lines: source.map((l) => ({ item: items.get(l.itemId)!, qty: l.qty, rate: l.rate })) };
  });
  const bought = new Map<number, { item: Store["items"][number]; pieces: number; value: number }>();
  for (const sale of sales) {
    if (sale.status === "cancelled") continue;
    for (const line of sale.lines) {
      const sum = bought.get(line.item.id) ?? { item: line.item, pieces: 0, value: 0 };
      sum.pieces += line.qty;
      sum.value += line.qty * line.rate;
      bought.set(line.item.id, sum);
    }
  }
  return { party, state: GST_STATES[party.stateCode], sales, favourites: [...bought.values()].sort((a, b) => b.value - a.value).slice(0, 4) };
}

/** The printable document for a bill number (BL, CS) or for an order not billed yet (SO). */
export function billFor(db: Store, code: string) {
  const settings = getSettings(db);
  const invoice = db.invoices.find((i) => i.code === code);
  const order = invoice ? db.orders.find((o) => o.id === invoice.orderId) : db.orders.find((o) => o.code === code && o.status !== "cancelled");
  if (!invoice && !order) return null;

  const buyer = db.parties.find((p) => p.id === (invoice?.customerId ?? order!.customerId))!;
  const source: (Line & { itemId: number; note?: string })[] = invoice ? invoice.lines : order!.lines;
  const totals = computeTotals(source, buyer.stateCode !== companyState(settings));
  const items = new Map(db.items.map((i) => [i.id, i]));
  const taxes = (name: string, byRate: Map<number, number>) => [...byRate].map(([rate, paise]) => ({ label: `${name} ${rate}%`, amount: paise / 100 }));

  return {
    code,
    proforma: !invoice,
    title: !invoice ? "Proforma Invoice" : settings.company_gstin ? "Tax Invoice" : "Bill",
    date: invoice?.date ?? order!.orderDate,
    deliverBy: invoice ? "" : order!.dueDate,
    orderCode: order?.code ?? "",
    tallyNo: invoice?.tallyVoucherNo ?? "",
    ownerId: order ? order.salespersonId : invoice!.createdBy,
    sellerGstin: settings.company_gstin,
    buyer: { ...buyer, state: GST_STATES[buyer.stateCode] },
    lines: source.map((l, n) => {
      const item = items.get(l.itemId)!;
      return { name: item.name, hsn: item.hsn, unit: item.unit, note: l.note ?? "", qty: l.qty, rate: l.rate, gstRate: l.gstRate, amount: totals.lines[n] / 100 };
    }),
    taxable: totals.taxable / 100,
    taxes: [...taxes("CGST", totals.cgst), ...taxes("SGST", totals.sgst), ...taxes("IGST", totals.igst)],
    roundOff: totals.roundOff / 100,
    total: totals.total / 100,
  };
}
