/**
 * Business rules. Each function changes the data it is given; call it through mutate()
 * so that a rejected action leaves nothing half-done.
 */
import { computeTotals } from "./money.ts";
import { listOf } from "./config.ts";
import { CATEGORIES, GST_STATES, RAW_CATEGORY, SETTING_DEFAULTS, type Location } from "./constants.ts";
import { envelope, mastersFor, voucherXml, type Voucher } from "./tally-xml.ts";
import { today } from "./format.ts";
import type { Activity, Invoice, Job, Order, Store, TallyJob } from "./types.ts";

export class UserError extends Error {}
function fail(message: string): never {
  throw new UserError(message);
}

type UserId = number | null;
const code = (prefix: string, id: number) => `${prefix}-${String(id).padStart(4, "0")}`;
const round = (n: number) => Math.round(n * 100) / 100;
const now = () => new Date().toISOString();
export const nextId = (db: Store, key: string) => (db.seq[key] = (db.seq[key] ?? 0) + 1);
const find = <T extends { id: number }>(list: T[], id: number) => list.find((x) => x.id === id);

export function log(db: Store, userId: UserId, entity: Activity["entity"], entityId: number, action: string) {
  db.activity.push({ id: nextId(db, "activity"), userId, entity, entityId, action, at: now() });
}

export const getSettings = (db: Store): Record<string, string> => ({ ...SETTING_DEFAULTS, ...db.settings });

/* ---------- stock ---------- */

export function stockOf(db: Store, itemId: number, location?: Location) {
  let total = 0;
  for (const m of db.stockMoves) if (m.itemId === itemId && (!location || m.location === location)) total += m.qty;
  return round(total);
}

/** Adds a stock movement; refuses to take a balance below zero. */
export function moveStock(db: Store, itemId: number, location: Location, change: number, reason: string, ref: string, userId: UserId) {
  if (!change) return;
  const item = find(db.items, itemId) ?? fail("That item no longer exists.");
  if (change < 0) {
    const balance = stockOf(db, itemId, location);
    if (balance + change < -0.001) {
      fail(`Not enough stock of ${item.name}: ${balance} ${item.unit} available in the ${location === "store" ? "factory store" : "showroom"}.`);
    }
  }
  db.stockMoves.push({ id: nextId(db, "stockMove"), itemId, location, qty: change, reason, ref, userId, at: now() });
}

export function transferStock(db: Store, itemId: number, from: Location, amount: number, userId: UserId) {
  if (!(amount > 0)) fail("Enter a quantity above zero.");
  const to: Location = from === "store" ? "showroom" : "store";
  moveStock(db, itemId, from, -amount, `Transferred to ${to}`, "", userId);
  moveStock(db, itemId, to, amount, `Received from ${from}`, "", userId);
}

export function adjustStock(db: Store, itemId: number, location: Location, change: number, reason: string, userId: UserId) {
  if (!change) fail("Enter a quantity.");
  moveStock(db, itemId, location, change, reason, "", userId);
}

/* ---------- purchasing ---------- */

export type PurchaseInput = { supplierId: number; notes: string; lines: { itemId: number; qty: number; rate: number }[] };

const checkAmounts = (l: { qty: number; rate: number }) => {
  if (!(l.qty > 0) || !(l.rate >= 0)) fail("Quantities must be above zero and rates cannot be negative.");
};

export function createPurchase(db: Store, input: PurchaseInput, userId: UserId, date = today()) {
  if (!input.lines.length) fail("Add at least one item with a quantity.");
  if (find(db.parties, input.supplierId)?.kind !== "supplier") fail("Choose a supplier.");
  const lines = input.lines.map((l) => {
    checkAmounts(l);
    const item = find(db.items, l.itemId) ?? fail("One of the items no longer exists.");
    return { itemId: item.id, qty: l.qty, rate: l.rate, gstRate: item.gstRate };
  });
  const id = nextId(db, "purchase");
  db.purchases.push({
    id, code: code("PO", id), supplierId: input.supplierId, status: "ordered", billNo: "", orderDate: date,
    receivedDate: null, notes: input.notes, createdBy: userId, lines,
  });
  log(db, userId, "purchase", id, "Purchase order raised");
  return id;
}

export function receivePurchase(db: Store, id: number, billNo: string, userId: UserId, date = today()) {
  const p = find(db.purchases, id);
  if (p?.status !== "ordered") fail("Only a pending purchase can be received.");
  if (!billNo.trim()) fail("Enter the supplier's bill number.");
  for (const l of p.lines) moveStock(db, l.itemId, "store", l.qty, "Purchase received", p.code, userId);
  Object.assign(p, { status: "received", billNo: billNo.trim(), receivedDate: date });
  queueTally(db, "purchase", id);
  log(db, userId, "purchase", id, `Goods received against bill ${p.billNo} and sent to Tally queue`);
}

export function cancelPurchase(db: Store, id: number, userId: UserId) {
  const p = find(db.purchases, id);
  if (p?.status !== "ordered") fail("Only a pending purchase can be cancelled.");
  p.status = "cancelled";
  log(db, userId, "purchase", id, "Purchase order cancelled");
}

/* ---------- sales orders and production ---------- */

export type OrderInput = {
  customerId: number;
  dueDate: string;
  priority: "normal" | "urgent";
  notes: string;
  lines: { itemId: number; qty: number; rate: number; note: string }[];
};

export function createOrder(db: Store, input: OrderInput, userId: UserId, date = today()) {
  if (!input.lines.length) fail("Add at least one item with a quantity.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)) fail("Choose a delivery date.");
  if (input.dueDate < date) fail("The delivery date cannot be before the order date.");
  if (find(db.parties, input.customerId)?.kind !== "customer") fail("Choose a customer.");
  const lines = input.lines.map((l) => {
    checkAmounts(l);
    const item = find(db.items, l.itemId);
    if (item?.kind !== "finished") fail("Orders can only contain finished products.");
    return { id: nextId(db, "orderLine"), itemId: item.id, note: l.note, qty: l.qty, rate: l.rate, gstRate: item.gstRate, billedQty: 0 };
  });
  const id = nextId(db, "order");
  db.orders.push({
    id, code: code("SO", id), customerId: input.customerId, salespersonId: userId, orderDate: date, dueDate: input.dueDate,
    status: "new", priority: input.priority === "urgent" ? "urgent" : "normal", notes: input.notes, lines,
  });
  log(db, userId, "order", id, "Sales order booked");
  return id;
}

function openJob(db: Store, order: Order, lineId: number, planned: number) {
  const line = order.lines.find((l) => l.id === lineId)!;
  const id = nextId(db, "job");
  const job: Job = {
    id, code: code("JC", id), orderId: order.id, lineId, status: "open", plannedQty: planned, producedQty: 0,
    stages: listOf(db, `steps:${find(db.items, line.itemId)!.category}`).map((name, i) => ({
      id: nextId(db, "stage"), seq: i + 1, name, status: i === 0 ? "active" : "pending",
      goodQty: null, rejectedQty: null, note: "", doneBy: null, doneAt: null,
    })),
  };
  db.jobs.push(job);
  return job.code;
}

export function startProduction(db: Store, orderId: number, userId: UserId) {
  const order = find(db.orders, orderId);
  if (order?.status !== "new") fail("Production has already been started for this order.");
  for (const l of order.lines) openJob(db, order, l.id, l.qty);
  order.status = "in_production";
  log(db, userId, "order", orderId, `Sent to production (${order.lines.length} job card${order.lines.length > 1 ? "s" : ""})`);
}

/** Quantity of an order line that job cards have already produced or still plan to. */
export const plannedFor = (db: Store, lineId: number) =>
  db.jobs
    .filter((j) => j.lineId === lineId && j.status !== "cancelled")
    .reduce((total, j) => total + (j.status === "done" ? j.producedQty : j.plannedQty), 0);

/** Raises a further job card for a line that came out short after rejections. */
export function makeBalance(db: Store, lineId: number, userId: UserId) {
  const order = db.orders.find((o) => o.lines.some((l) => l.id === lineId));
  if (!order || !["in_production", "ready"].includes(order.status)) fail("This order is not open for production.");
  const short = round(order.lines.find((l) => l.id === lineId)!.qty - plannedFor(db, lineId));
  if (short <= 0) fail("There is no shortfall on this line.");
  const job = openJob(db, order, lineId, short);
  order.status = "in_production";
  log(db, userId, "order", order.id, `${job} raised for the balance of ${short}`);
}

export function completeStage(db: Store, stageId: number, good: number, rejected: number, note: string, userId: UserId) {
  const job = db.jobs.find((j) => j.stages.some((s) => s.id === stageId)) ?? fail("Stage not found.");
  const index = job.stages.findIndex((s) => s.id === stageId);
  const stage = job.stages[index];
  if (job.status !== "open" || stage.status !== "active") fail("This stage was already updated. Refresh the page.");
  if (!(good >= 0) || !(rejected >= 0) || good + rejected <= 0) fail("Enter the good and rejected quantities.");

  const previous = job.stages[index - 1];
  const available = previous ? previous.goodQty! : job.plannedQty * 1.25; // first stage may run up to 25% extra
  if (good + rejected > available + 0.001) {
    fail(previous ? `Only ${available} pieces came from the previous stage.` : `The first stage can take at most ${Math.floor(available)}.`);
  }
  if (good === 0) fail("A stage cannot pass zero good pieces. Cancel the order if the whole lot is rejected.");

  Object.assign(stage, { status: "done", goodQty: good, rejectedQty: rejected, note, doneBy: userId, doneAt: now() });
  log(db, userId, "order", job.orderId, `${job.code}: ${stage.name} done, ${good} good${rejected ? `, ${rejected} rejected` : ""}`);

  const next = job.stages[index + 1];
  if (next) {
    next.status = "active";
    return;
  }
  job.status = "done";
  job.producedQty = good;
  const order = find(db.orders, job.orderId)!;
  moveStock(db, order.lines.find((l) => l.id === job.lineId)!.itemId, "store", good, "Production completed", job.code, userId);
  if (order.status === "in_production" && !db.jobs.some((j) => j.orderId === order.id && j.status === "open")) {
    order.status = "ready";
    log(db, userId, "order", order.id, "All job cards finished, order is ready to bill");
  }
}

/** Takes back the last stage entry of a running job, for typing mistakes. */
export function undoStage(db: Store, jobId: number, userId: UserId) {
  const job = find(db.jobs, jobId) ?? fail("Job card not found.");
  if (job.status !== "open") fail("This job is finished and its pieces are in stock. Correct the quantity in Stock in Hand.");
  const active = job.stages.findIndex((s) => s.status === "active");
  if (active < 1) fail("There is no entry to undo on this job.");
  const stage = job.stages[active - 1];
  job.stages[active].status = "pending";
  Object.assign(stage, { status: "active", goodQty: null, rejectedQty: null, note: "", doneBy: null, doneAt: null });
  log(db, userId, "order", job.orderId, `${job.code}: ${stage.name} entry undone`);
}

export function cancelOrder(db: Store, orderId: number, userId: UserId) {
  const order = find(db.orders, orderId);
  if (!order || order.status === "cancelled" || order.status === "billed" || order.lines.some((l) => l.billedQty > 0)) {
    fail("A billed order cannot be cancelled.");
  }
  for (const j of db.jobs) if (j.orderId === orderId && j.status === "open") j.status = "cancelled";
  order.status = "cancelled";
  log(db, userId, "order", orderId, "Order cancelled");
}

/* ---------- billing ---------- */

export const companyState = (settings: Record<string, string>) => settings.company_gstin.slice(0, 2) || "24";

function queueTally(db: Store, type: TallyJob["type"], refId: number) {
  db.tallyJobs.push({ id: nextId(db, "tallyJob"), type, refId, status: "queued", voucherNo: "", masterId: "", error: "", attempts: 0, lockedAt: null });
}

function insertInvoice(
  db: Store,
  args: { kind: Invoice["kind"]; orderId: number | null; customerId: number; userId: UserId; date: string },
  lines: Invoice["lines"],
) {
  const customer = find(db.parties, args.customerId);
  if (customer?.kind !== "customer") fail("Choose a customer.");
  const totals = computeTotals(lines, customer.stateCode !== companyState(getSettings(db)));
  const id = nextId(db, "invoice");
  const ref = code(args.kind === "order" ? "BL" : "CS", id);
  db.invoices.push({
    id, code: ref, kind: args.kind, orderId: args.orderId, customerId: args.customerId, date: args.date,
    taxable: totals.taxable / 100, tax: totals.tax / 100, total: totals.total / 100, tallyVoucherNo: "", createdBy: args.userId, lines,
  });
  queueTally(db, "sales", id);
  log(db, args.userId, "invoice", id, "Bill sent to Tally queue");
  return { id, ref };
}

export function billOrder(db: Store, orderId: number, quantities: Map<number, number>, closeOrder: boolean, userId: UserId, date = today()) {
  const order = find(db.orders, orderId);
  if (order?.status !== "ready") fail("Only an order that is ready can be billed.");
  const billing = order.lines.filter((l) => (quantities.get(l.id) ?? 0) > 0);
  if (!billing.length) fail("Enter the quantity to bill on at least one line.");
  const lines = billing.map((l) => {
    const qty = quantities.get(l.id)!;
    moveStock(db, l.itemId, "store", -qty, "Dispatched", order.code, userId);
    l.billedQty = round(l.billedQty + qty);
    return { itemId: l.itemId, orderLineId: l.id, qty, rate: l.rate, gstRate: l.gstRate };
  });
  const invoice = insertInvoice(db, { kind: "order", orderId, customerId: order.customerId, userId, date }, lines);
  const complete = closeOrder || order.lines.every((l) => l.billedQty >= l.qty);
  if (complete) order.status = "billed";
  log(db, userId, "order", orderId, `${invoice.ref} dispatched and sent to Tally${complete ? "" : " (part dispatch)"}`);
  return invoice.id;
}

export function counterSale(db: Store, customerId: number, items: { itemId: number; qty: number; rate: number }[], userId: UserId, date = today()) {
  if (!items.length) fail("Add at least one item with a quantity.");
  const lines = items.map((i) => {
    checkAmounts(i);
    const item = find(db.items, i.itemId);
    if (item?.kind !== "finished") fail("Only finished products can be sold at the counter.");
    return { itemId: item.id, orderLineId: null, qty: i.qty, rate: i.rate, gstRate: item.gstRate };
  });
  for (const l of lines) moveStock(db, l.itemId, "showroom", -l.qty, "Counter sale", "", userId);
  return insertInvoice(db, { kind: "counter", orderId: null, customerId, userId, date }, lines).id;
}

/** Withdraws a bill that has not reached Tally, and puts the goods back. */
export function withdrawInvoice(db: Store, invoiceId: number, userId: UserId) {
  const job = db.tallyJobs.find((t) => t.type === "sales" && t.refId === invoiceId);
  if (!job || !["queued", "failed"].includes(job.status)) fail("Only a bill that has not reached Tally can be withdrawn.");
  const invoice = find(db.invoices, invoiceId)!;
  const order = invoice.orderId ? find(db.orders, invoice.orderId) : undefined;
  for (const l of invoice.lines) {
    moveStock(db, l.itemId, invoice.kind === "counter" ? "showroom" : "store", l.qty, "Bill withdrawn", invoice.code, userId);
    const line = order?.lines.find((x) => x.id === l.orderLineId);
    if (line) line.billedQty = Math.max(round(line.billedQty - l.qty), 0);
  }
  if (order) {
    order.status = "ready";
    log(db, userId, "order", order.id, `${invoice.code} withdrawn`);
  }
  db.tallyJobs = db.tallyJobs.filter((t) => t !== job);
  db.invoices = db.invoices.filter((i) => i !== invoice);
}

/* ---------- Tally ---------- */

export function buildVoucher(db: Store, type: TallyJob["type"], refId: number): Voucher {
  const source =
    type === "sales"
      ? (() => {
          const i = find(db.invoices, refId) ?? fail("The bill behind this voucher no longer exists.");
          const order = i.orderId ? find(db.orders, i.orderId) : undefined;
          return { ref: i.code, date: i.date, partyId: i.customerId, lines: i.lines, narration: `Ashop ${i.code} / ${order?.code ?? "Counter sale"}` };
        })()
      : (() => {
          const p = find(db.purchases, refId) ?? fail("The purchase behind this voucher no longer exists.");
          return { ref: p.billNo, date: p.receivedDate!, partyId: p.supplierId, lines: p.lines, narration: `Ashop ${p.code}` };
        })();
  const party = find(db.parties, source.partyId)!;
  return {
    type,
    ref: source.ref,
    date: source.date,
    party: { name: party.name, address: party.address, city: party.city, stateCode: party.stateCode, gstin: party.gstin },
    items: source.lines.map((l) => {
      const item = find(db.items, l.itemId)!;
      return { name: item.name, unit: item.unit, hsn: item.hsn, qty: l.qty, rate: l.rate, gstRate: l.gstRate };
    }),
    narration: source.narration,
  };
}

export function tallyFiles(db: Store, type: TallyJob["type"], refId: number) {
  const settings = getSettings(db);
  const voucher = buildVoucher(db, type, refId);
  const masters = mastersFor(voucher, settings, companyState(settings));
  return {
    company: settings.tally_company,
    masters,
    mastersXml: envelope("All Masters", settings.tally_company, masters.map((m) => m.xml)),
    voucherXml: envelope("Vouchers", settings.tally_company, [voucherXml(voucher, settings, companyState(settings))]),
  };
}

/** Hands the connector the oldest queued voucher. A voucher that went silent is never re-sent automatically. */
export function leaseTallyJob(db: Store, at = Date.now()) {
  for (const t of db.tallyJobs) {
    if (t.status === "sending" && at - Date.parse(t.lockedAt!) > 5 * 60e3) {
      t.status = "check";
      t.error = "The connector stopped before reporting the result. Check in Tally whether this voucher exists.";
    }
  }
  const job = db.tallyJobs.find((t) => t.status === "queued");
  if (!job) return null;
  const files = tallyFiles(db, job.type, job.refId);
  Object.assign(job, { status: "sending", lockedAt: new Date(at).toISOString(), attempts: job.attempts + 1, error: "" });
  return { jobId: job.id, ...files };
}

export type TallyResult = { jobId: number; outcome: "done" | "failed" | "unknown" | "requeue"; voucherNo?: string; masterId?: string; error?: string };

function applyVoucherNo(db: Store, job: TallyJob) {
  const invoice = job.type === "sales" ? find(db.invoices, job.refId) : undefined;
  if (invoice && job.voucherNo) invoice.tallyVoucherNo = job.voucherNo;
}

const entityOf = (job: TallyJob) => (job.type === "sales" ? "invoice" : "purchase");

export function reportTallyResult(db: Store, r: TallyResult) {
  const status = ({ done: "done", failed: "failed", unknown: "check", requeue: "queued" } as const)[r.outcome];
  if (!status) fail("Unknown outcome.");
  const job = find(db.tallyJobs, r.jobId);
  if (!job || !["sending", "check"].includes(job.status)) return false;
  Object.assign(job, { status, voucherNo: r.voucherNo ?? "", masterId: r.masterId ?? "", error: (r.error ?? "").slice(0, 500) });
  applyVoucherNo(db, job);
  if (status === "done") log(db, null, entityOf(job), job.refId, `Posted in Tally${r.voucherNo ? ` as voucher ${r.voucherNo}` : ""}`);
  return true;
}

export function retryTallyJob(db: Store, jobId: number, userId: UserId) {
  const job = find(db.tallyJobs, jobId);
  if (!job || !["failed", "check"].includes(job.status)) fail("This voucher is not waiting for a retry.");
  job.status = "queued";
  job.error = "";
  log(db, userId, entityOf(job), job.refId, "Queued for Tally again");
}

/** For vouchers entered or confirmed by hand in Tally. */
export function markTallyDone(db: Store, jobId: number, voucherNo: string, userId: UserId) {
  if (!voucherNo.trim()) fail("Enter the voucher number shown in Tally.");
  const job = find(db.tallyJobs, jobId);
  if (!job || job.status === "sending") fail("The connector is sending this voucher right now.");
  Object.assign(job, { status: "done", voucherNo: voucherNo.trim(), error: "" });
  applyVoucherNo(db, job);
  log(db, userId, entityOf(job), job.refId, `Marked as posted in Tally (${job.voucherNo})`);
}

/* ---------- customers, suppliers and items ---------- */

/** A record as typed into a form or read from a CSV row. */
export type Row = Record<string, string>;

export function toNumber(value: unknown) {
  const n = Number(String(value ?? "").replaceAll(",", "").trim() || 0);
  if (!Number.isFinite(n) || Math.abs(n) > 1e9) fail("Enter a valid number.");
  return round(n);
}

export function saveParty(db: Store, kind: "customer" | "supplier", r: Row) {
  const name = (r.name ?? "").trim().slice(0, 120);
  if (!name) fail("Every record needs a name.");
  const stateCode = (r.state_code || "24").padStart(2, "0");
  if (!GST_STATES[stateCode]) fail(`Unknown state code "${r.state_code}" for ${name}.`);
  const gstin = (r.gstin ?? "").toUpperCase();
  if (gstin && !/^\d{2}[A-Z0-9]{13}$/.test(gstin)) fail(`GSTIN for ${name} must be 15 characters.`);
  const values = {
    kind, name, contact: r.contact ?? "", phone: r.phone ?? "", email: r.email ?? "",
    address: r.address ?? "", city: r.city ?? "", stateCode, gstin,
  };
  const existing = db.parties.find((p) => p.kind === kind && p.name.toLowerCase() === name.toLowerCase());
  if (existing) Object.assign(existing, values);
  else db.parties.push({ id: nextId(db, "party"), ...values });
}

const CODE_PREFIX: Record<string, string> = {
  Buttons: "BTN", "Metal ID": "MID", "PU Label": "PUL", "Woven Label": "WVL", Tags: "TAG", Threads: "THD", Zippers: "ZIP", [RAW_CATEGORY]: "RM",
};
/** The next free code of a range, for products added without one. */
function newCode(db: Store, category: string) {
  const used = new Set(db.items.map((i) => i.sku));
  for (let n = 1; ; n++) {
    const code = `${CODE_PREFIX[category] ?? "ITM"}-${String(n).padStart(3, "0")}`;
    if (!used.has(code)) return code;
  }
}

/** Adds or changes a product. A value that is not sent at all keeps what the product already has. */
export function saveItem(db: Store, r: Row) {
  const name = (r.name ?? "").trim().slice(0, 120);
  if (!name) fail("Enter the product name.");
  const kind = r.kind === "raw" || r.category === RAW_CATEGORY ? "raw" : "finished";
  const category = kind === "raw" ? RAW_CATEGORY : r.category;
  if (kind === "finished" && !(CATEGORIES as readonly string[]).includes(category)) {
    fail(`${name}: category must be one of ${CATEGORIES.join(", ")}.`);
  }
  const sku = (r.sku ?? "").trim().toUpperCase().slice(0, 30) || newCode(db, category);
  const existing = db.items.find((i) => i.sku === sku);
  if (db.items.some((i) => i !== existing && i.name.toLowerCase() === name.toLowerCase())) fail(`Another product is already called ${name}.`);
  const units = listOf(db, "units");
  const unit = units.find((u) => u.toLowerCase() === (r.unit || existing?.unit || "Pcs").toLowerCase()) ?? fail(`${sku}: unit must be one of ${units.join(", ")}.`);
  const gstRate = toNumber(r.gst_rate || (existing?.gstRate ?? 18));
  if (gstRate < 0 || gstRate > 40) fail(`${sku}: check the GST rate.`);
  const photo = r.photo ?? "";
  if (photo && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo)) fail("The photo could not be read. Choose a JPG or PNG picture.");
  if (photo.length > 400_000) fail("The photo is too large. Choose a smaller picture.");
  const keep = (value: string | undefined, old = 0) => (value === undefined ? old : toNumber(value));
  const values = {
    sku, name, kind, category, unit, hsn: r.hsn ?? existing?.hsn ?? "", gstRate,
    salePrice: keep(r.sale_price, existing?.salePrice), purchasePrice: keep(r.purchase_price, existing?.purchasePrice), reorderLevel: keep(r.reorder_level, existing?.reorderLevel),
    ...(photo && { photoVersion: Date.now() }),
  } as const;
  if (existing) {
    Object.assign(existing, values);
    if (!photo && r.remove_photo) delete existing.photoVersion;
    return existing.id;
  }
  const id = nextId(db, "item");
  db.items.push({ id, ...values });
  return id;
}
