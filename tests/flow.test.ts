import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { sampleData } from "../src/lib/seed.ts";
import { mutate, read } from "../src/lib/store.ts";
import * as s from "../src/lib/services.ts";
import { computeTotals } from "../src/lib/money.ts";
import { envelope, voucherXml } from "../src/lib/tally-xml.ts";
import { SETTING_DEFAULTS } from "../src/lib/constants.ts";
import { inWords, today } from "../src/lib/format.ts";
import { customerList, customerMatches, orderList, salesList } from "../src/lib/lists.ts";
import { billFor, customerHistory, salesHistory } from "../src/lib/sales.ts";
import { purchaseList, stockHistory, supplierList } from "../src/lib/lists.ts";
import { alerts, homeData } from "../src/lib/overview.ts";
import { buckets, dailyReport, period, report } from "../src/lib/reports.ts";
import type { Store } from "../src/lib/types.ts";
import { backupOf, fromBackup, saveList, saveSettings, saveUser } from "../src/lib/admin.ts";

process.env.ADMIN_PASSWORD = "test-password-1";
process.env.VERCEL = "1"; // keep the tests in memory, never touching data/store.json

let db: Store;
beforeEach(() => {
  db = sampleData();
});
const item = (sku: string) => db.items.find((i) => i.sku === sku)!.id;
const party = (name: string) => db.parties.find((p) => p.name === name)!.id;

test("GST splits by state and the total is rounded to the rupee", () => {
  const local = computeTotals([{ qty: 3, rate: 33.33, gstRate: 18 }], false);
  assert.equal(local.taxable, 9999);
  assert.equal([...local.cgst.values()][0], 900);
  assert.equal(local.total, 11800);
  assert.equal(local.taxable + local.tax + local.roundOff, local.total);
  const outside = computeTotals([{ qty: 1, rate: 100, gstRate: 5 }], true);
  assert.equal([...outside.igst.values()][0], 500);
  assert.equal(outside.cgst.size, 0);
});

test("voucher entries balance for sales and purchases, and text is escaped", () => {
  for (const type of ["sales", "purchase"] as const) {
    for (const stateCode of ["24", "27"]) {
      const xml = voucherXml(
        {
          type, ref: "BL-1", date: "2026-04-01", narration: "A & B",
          party: { name: 'M/s <Test> & "Co"', address: "", city: "", stateCode, gstin: "" },
          items: [
            { name: "Button & Rivet", unit: "Pcs", hsn: "", qty: 1234, rate: 4.37, gstRate: 18 },
            { name: "Thread", unit: "Cone", hsn: "", qty: 7, rate: 145.5, gstRate: 5 },
          ],
        },
        SETTING_DEFAULTS,
        "24",
      );
      // Inventory allocations repeat the stock value, so balance = ledger entries + inventory entries.
      const withoutNested = xml.replace(/<(BILLALLOCATIONS|ACCOUNTINGALLOCATIONS)\.LIST>.*?<\/\1\.LIST>/g, "");
      const sum = [...withoutNested.matchAll(/<AMOUNT>(-?[\d.]+)<\/AMOUNT>/g)].reduce((a, m) => a + Math.round(Number(m[1]) * 100), 0);
      assert.equal(sum, 0, `${type} ${stateCode}`);
      assert.ok(xml.includes("M/s &lt;Test&gt; &amp; &quot;Co&quot;"));
    }
  }
  assert.match(envelope("Vouchers", "Ashop & Sons", []), /<SVCURRENTCOMPANY>Ashop &amp; Sons</);
});

test("order goes through production into stock, billing and the Tally queue", () => {
  const button = item("BTN-AB17");
  const before = s.stockOf(db, button, "store");
  const orderId = s.createOrder(db, { customerId: party("Urban Weft Garments"), dueDate: today(10), priority: "normal", notes: "", lines: [{ itemId: button, qty: 1000, rate: 4.5, note: "" }] }, 1);
  assert.throws(() => s.billOrder(db, orderId, new Map(), true, 1), /ready/);
  s.startProduction(db, orderId, 1);
  assert.throws(() => s.startProduction(db, orderId, 1), /already/);

  let passed = 1000;
  for (;;) {
    const stage = db.jobs.filter((j) => j.orderId === orderId).flatMap((j) => j.stages).find((x) => x.status === "active");
    if (!stage) break;
    assert.throws(() => s.completeStage(db, stage.id, 5000, 0, "", 1), /previous|at most/);
    s.completeStage(db, stage.id, passed - 10, 10, "", 1);
    assert.throws(() => s.completeStage(db, stage.id, 1, 0, "", 1), /already/);
    passed -= 10;
  }
  const order = db.orders.find((o) => o.id === orderId)!;
  assert.equal(order.status, "ready");
  assert.equal(s.stockOf(db, button, "store"), before + passed);

  const invoiceId = s.billOrder(db, orderId, new Map([[order.lines[0].id, passed]]), true, 1);
  assert.equal(s.stockOf(db, button, "store"), before);

  // drain the queue: the last one leased is ours
  let job, last;
  while ((job = s.leaseTallyJob(db))) {
    last = job;
    s.reportTallyResult(db, { jobId: job.jobId, outcome: "done", voucherNo: "T-" + job.jobId });
  }
  assert.match(last!.voucherXml, /Output IGST 18%/);
  assert.ok(last!.masters.some((m) => m.type === "Ledger" && m.name === "Urban Weft Garments"));
  assert.match(db.invoices.find((i) => i.id === invoiceId)!.tallyVoucherNo, /^T-/);
  assert.throws(() => s.withdrawInvoice(db, invoiceId, 1), /not reached Tally/);
});

test("stock cannot go negative, and a withdrawn sale puts the goods back", () => {
  const patch = item("PUL-WST");
  const held = s.stockOf(db, patch, "showroom");
  assert.throws(() => s.counterSale(db, party("Cash Sale"), [{ itemId: patch, qty: held + 1, rate: 1 }], 1), /Not enough stock/);
  const invoiceId = s.counterSale(db, party("Cash Sale"), [{ itemId: patch, qty: 5, rate: 10 }], 1);
  s.withdrawInvoice(db, invoiceId, 1);
  assert.equal(s.stockOf(db, patch, "showroom"), held);
  // the withdrawn number is not issued again
  const next = s.counterSale(db, party("Cash Sale"), [{ itemId: patch, qty: 1, rate: 10 }], 1);
  assert.ok(next > invoiceId);
});

test("a voucher with an unknown result is held for checking, never resent by itself", () => {
  while (s.leaseTallyJob(db)) {} // lease everything already queued
  s.counterSale(db, party("Cash Sale"), [{ itemId: item("TAG-SET"), qty: 1, rate: 6 }], 1);
  const job = s.leaseTallyJob(db)!;
  assert.equal(s.leaseTallyJob(db, Date.now() + 10 * 60e3), null);
  assert.equal(db.tallyJobs.find((t) => t.id === job.jobId)!.status, "check");
});

test("a rejected change leaves the saved data untouched", () => {
  const before = JSON.stringify(read());
  const cash = read().parties.find((p) => p.name === "Cash Sale")!.id;
  const [first, second] = read().items;
  assert.throws(
    () => mutate((draft) => s.counterSale(draft, cash, [{ itemId: first.id, qty: 1, rate: 1 }, { itemId: second.id, qty: 1e9, rate: 1 }], 1)),
    /Not enough stock/,
  );
  assert.equal(JSON.stringify(read()), before);
});

test("the last stage entry of a running job can be undone", () => {
  const job = db.jobs.find((j) => j.status === "open" && j.stages.some((x) => x.status === "done"))!;
  const active = job.stages.findIndex((x) => x.status === "active");
  s.undoStage(db, job.id, 1);
  assert.equal(job.stages[active].status, "pending");
  assert.equal(job.stages[active - 1].status, "active");
  assert.equal(job.stages[active - 1].goodQty, null);
  assert.throws(() => s.undoStage(db, db.jobs.find((j) => j.status === "done")!.id, 1), /finished/);
});

test("amounts are written out the Indian way", () => {
  assert.equal(inWords(44250), "Rupees Forty Four Thousand Two Hundred Fifty Only");
  assert.equal(inWords(12345678.5), "Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight and Fifty Paise Only");
  assert.equal(inWords(0), "Rupees Zero Only");
});

test("a confirmed sale shows in the history and can be printed as a bill", () => {
  const sales = db.users.find((u) => u.role === "sales")!;
  const id = s.counterSale(db, party("Cash Sale"), [{ itemId: item("TAG-SET"), qty: 100, rate: 6 }], sales.id);
  const code = db.invoices.find((i) => i.id === id)!.code;
  const row = salesHistory(db, sales)[0];
  assert.equal(row.code, code);
  assert.deepEqual(row.bills, [code]);
  assert.equal(row.total, 708);
  assert.ok(salesHistory(db, sales).every((r) => r.by === sales.name), "the sales team sees only its own");

  const bill = billFor(db, code)!;
  assert.equal(bill.title, "Bill"); // "Tax Invoice" needs the company GSTIN
  assert.equal(bill.total, 708);
  assert.equal(bill.taxes.reduce((a, t) => a + t.amount, 0), 108);
  db.settings.company_gstin = "24ABCDE1234F1Z5";
  assert.equal(billFor(db, code)!.title, "Tax Invoice");

  const open = db.orders.find((o) => o.status === "new")!;
  assert.equal(billFor(db, open.code)!.title, "Proforma Invoice");
  s.cancelOrder(db, open.id, sales.id);
  assert.equal(billFor(db, open.code), null);
});

test("a customer's history holds their orders and stock sales, and what they buy most", () => {
  const admin = db.users.find((u) => u.role === "admin")!;
  const sales = db.users.find((u) => u.role === "sales")!;
  s.saveParty(db, "customer", { name: "History Jeans", city: "Surat" });
  const id = party("History Jeans");
  s.createOrder(db, { customerId: id, dueDate: today(7), priority: "normal", notes: "", lines: [{ itemId: item("TAG-SET"), qty: 500, rate: 6, note: "" }] }, sales.id);
  s.counterSale(db, id, [{ itemId: item("TAG-SET"), qty: 100, rate: 6 }], admin.id);

  const all = customerHistory(db, admin, id)!;
  assert.deepEqual(all.sales.map((r) => r.kind).sort(), ["order", "stock"]);
  assert.equal(all.favourites[0].pieces, 600);
  assert.equal(all.favourites[0].value, 3600);
  assert.equal(customerHistory(db, sales, id)!.sales.length, 1, "the sales team sees only its own");
  assert.equal(customerHistory(db, admin, db.parties.find((p) => p.kind === "supplier")!.id), null);
});

test("long lists are filtered and cut into pages before they reach the screen", () => {
  const admin = db.users.find((u) => u.role === "admin")!;
  const sales = db.users.find((u) => u.role === "sales")!;
  for (let n = 1; n <= 45; n++) s.saveParty(db, "customer", { name: `Paging Customer ${String(n).padStart(2, "0")}`, city: "Pagepur" });
  const customers = { q: "", show: "", city: "Pagepur", state: "", sort: "name", page: 1 };

  const first = customerList(db, admin, customers);
  assert.deepEqual([first.rows.length, first.found, first.pages], [30, 45, 2]);
  assert.equal(customerList(db, admin, { ...customers, page: 2 }).rows.length, 15);
  assert.equal(customerList(db, admin, { ...customers, page: 99 }).page, 2, "a page past the end shows the last one");

  const matches = customerMatches(db, sales, "paging customer 4");
  assert.ok(matches.length > 0 && matches.length <= 8);
  assert.equal(customerMatches(db, sales, "Paging Customer 07")[0].name, "Paging Customer 07");

  const all = salesList(db, sales, { q: "", kind: "stock", customer: "", category: "", by: "", status: "", from: "", to: "", page: 1 });
  assert.ok(all.rows.length <= 25 && all.rows.every((r) => r.kind === "stock" && r.by === sales.name));

  const orders = orderList(db, admin, { q: "", status: "", customer: "", category: "", by: "", due: "", booked: "", sort: "new", view: "", page: 1 });
  assert.equal(orders.found, db.orders.length);
  assert.equal(orders.steps.reduce((a, step) => a + step.count, 0) + orders.chips.cancelled, db.orders.length);
  assert.deepEqual(salesHistory(db, admin, db.orders[0].customerId), salesHistory(db, admin).filter((r) => r.customerId === db.orders[0].customerId));
});

test("a product needs only a name, a category and a price", () => {
  const id = mutate((db) => s.saveItem(db, { name: "Test leather patch", category: "PU Label", unit: "Pcs", sale_price: "12.5" }));
  const added = read().items.find((i) => i.id === id)!;
  assert.equal(added.sku, "PUL-001");
  assert.deepEqual([added.kind, added.gstRate, added.salePrice, added.reorderLevel, added.photoVersion], ["finished", 18, 12.5, 0, undefined]);
  assert.equal(mutate((db) => s.saveItem(db, { name: "Test brass wire", category: "Raw material", unit: "Kg", purchase_price: "600" })), id + 1);
  assert.equal(read().items.find((i) => i.id === id + 1)!.kind, "raw");

  // Changing it keeps what the window does not ask about.
  mutate((db) => s.saveItem(db, { sku: "BTN-AB17", name: "Renamed button", category: "Buttons", unit: "Pcs", sale_price: "4" }));
  const button = read().items.find((i) => i.sku === "BTN-AB17")!;
  assert.ok(button.purchasePrice >= 0 && button.reorderLevel > 0 && button.name === "Renamed button");

  assert.throws(() => mutate((db) => s.saveItem(db, { name: "Renamed button", category: "Buttons" })), /already called/);
  assert.throws(() => mutate((db) => s.saveItem(db, { name: "Bad photo", category: "Buttons", photo: "data:text/html;base64,PGI+" })), /photo/);

  mutate((db) => s.saveItem(db, { sku: "PUL-001", name: "Test leather patch", category: "PU Label", photo: "data:image/jpeg;base64,/9j/4AAQ" }));
  assert.ok(read().items.find((i) => i.id === id)!.photoVersion);
  assert.equal(read().items.find((i) => i.id === id)!.salePrice, 12.5);
  mutate((db) => s.saveItem(db, { sku: "PUL-001", name: "Test leather patch", category: "PU Label", remove_photo: "1" }));
  assert.equal(read().items.find((i) => i.id === id)!.photoVersion, undefined);
});

const everything = { range: "365", from: "", to: "", customer: "", category: "", by: "" };

test("report totals agree with the bills and with their own day by day figures", () => {
  const r = report(db, everything);
  const billed = db.invoices.filter((i) => i.date >= r.from && i.date <= r.to).reduce((a, i) => a + i.total, 0);
  assert.ok(Math.abs(r.totals.sales - billed) < 0.01);
  assert.ok(Math.abs(r.series.reduce((a, p) => a + p.sales, 0) - r.totals.sales) < 0.01);
  assert.equal(r.series.reduce((a, p) => a + p.good, 0), r.totals.good);
  assert.equal(r.byStatus.reduce((a, x) => a + x.value, 0), r.totals.orders);

  const one = report(db, { ...everything, category: "Tags" });
  assert.ok(one.totals.sales > 0 && one.totals.sales < r.totals.sales);
  assert.deepEqual(one.byCategory.map((c) => c.label), ["Tags"]);
  assert.equal(report(db, { ...everything, customer: "Nobody" }).totals.sales, 0);
});

test("the time axis covers every day of the range exactly once", () => {
  for (const range of ["7", "30", "90", "365"]) {
    const dates = period({ ...everything, range });
    const points = buckets(dates.from, dates.to);
    assert.equal(points[0].from, dates.from, range);
    assert.equal(points.at(-1)!.to, dates.to, range);
    points.slice(1).forEach((p, i) => assert.equal(Date.parse(p.from) - Date.parse(points[i].to), 864e5, range));
  }
  assert.equal(period({ ...everything, range: "custom", from: "2026-03-01", to: "2026-02-01" }).range, "30", "a backwards range falls back");
});

test("alerts list late orders first and show a sales person only their own", () => {
  const admin = db.users.find((u) => u.role === "admin")!;
  const sales = db.users.find((u) => u.role === "sales")!;
  const all = alerts(db, admin);
  assert.equal(all[0].level, "urgent");
  assert.ok(all.some((a) => a.group === "Stock") && all.some((a) => a.group === "Enquiries"));
  assert.ok(alerts(db, sales).every((a) => a.group === "Orders"));
});

test("home figures, the daily report and stock history match the records", () => {
  const home = homeData(db);
  assert.equal(home.tabs.all.count, db.orders.filter((o) => o.status !== "cancelled").length);
  assert.equal(home.tabs.making.count + home.tabs.waiting.count + home.tabs.done.count, home.tabs.all.count);
  assert.equal(home.health.enough + home.health.low + home.health.out, db.items.length);
  assert.equal(home.output.length, 14);

  const sold = db.invoices.at(-1)!;
  assert.ok(dailyReport(db, sold.date).bills.some((b) => b.code === sold.code));

  const history = stockHistory(db, { q: "", item: "", place: "", reason: "", from: "", to: "", page: 1 });
  assert.equal(history.found, db.stockMoves.length);
  assert.ok(history.rows[0].at >= history.rows.at(-1)!.at);
  assert.equal(stockHistory(db, { q: "", item: "", place: "showroom", reason: "Counter sale", from: "", to: "", page: 1 }).came, 0);
});

test("the supplier list filters, sorts and shares out the buying", () => {
  const ask = (changes: object) => supplierList(db, { q: "", show: "", sort: "", page: 1, ...changes });
  const all = ask({});
  assert.equal(all.found, db.parties.filter((p) => p.kind === "supplier").length);
  assert.ok(Math.abs(all.rows.reduce((a, r) => a + r.share, 0) - 100) < 0.01, "shares add up to all the buying");

  const byAmount = ask({ sort: "spend" }).rows;
  assert.ok(byAmount[0].top && byAmount.every((r, i) => !i || r.spend <= byAmount[i - 1].spend));
  const byDate = ask({ sort: "last" }).rows;
  assert.ok(byDate.every((r, i) => !i || r.last <= byDate[i - 1].last));

  const waiting = ask({ show: "waiting" });
  assert.equal(waiting.found, all.counts.waiting);
  assert.ok(waiting.rows.every((r) => r.waiting > 0));
  assert.ok(ask({ show: "none" }).rows.every((r) => r.orders === 0));
  // The link on a supplier card opens exactly the deliveries it counted.
  for (const r of waiting.rows) assert.equal(purchaseList(db, { q: "", status: "ordered", supplier: r.name, page: 1 }).found, r.waiting);
});

test("an administrator adds and changes users, but cannot lock themselves out", () => {
  const me = db.users[0].id;
  mutate((d) => saveUser(d, me, { name: "Ravi", email: "Ravi@Ashopindia.com", role: "sales", password: "long-enough-1", active: true }));
  const ravi = read().users.at(-1)!;
  assert.equal(ravi.email, "ravi@ashopindia.com");
  mutate((d) => saveUser(d, me, { id: ravi.id, name: "Ravi K", role: "manager", password: "", active: false }));
  assert.deepEqual([read().users.at(-1)!.name, read().users.at(-1)!.role, read().users.at(-1)!.active], ["Ravi K", "manager", false]);
  assert.throws(() => mutate((d) => saveUser(d, me, { id: me, name: "Me", role: "sales", password: "", active: true })), /own/);
  assert.throws(() => mutate((d) => saveUser(d, me, { name: "Again", email: "ravi@ashopindia.com", role: "sales", password: "long-enough-1", active: true })), /already/);
});

test("changed lists and rules take effect", () => {
  const me = db.users[0].id;
  mutate((d) => saveList(d, me, "steps:Buttons", ["Stamp", "Pack"]));
  const order = mutate((d) => s.createOrder(d, { customerId: party("Bluefort Denim Co."), dueDate: today(), priority: "normal", notes: "", lines: [{ itemId: item("BTN-AB17"), qty: 10, rate: 4, note: "" }] }, me));
  mutate((d) => s.startProduction(d, order, me));
  assert.deepEqual(read().jobs.at(-1)!.stages.map((x) => x.name), ["Stamp", "Pack"]);
  assert.throws(() => mutate((d) => saveList(d, me, "units", ["Pcs"])), /still used/);
  assert.throws(() => mutate((d) => saveSettings(d, me, { due_soon_days: "0" })), /from 1 to 30/);
  mutate((d) => saveSettings(d, me, { company_name: "New Name" }));
  assert.equal(s.getSettings(read()).company_name, "New Name");
});

test("a backup leaves out passwords and restores without locking the administrator out", () => {
  const me = read().users[0];
  const file = JSON.parse(JSON.stringify(backupOf(read())));
  assert.ok(!JSON.stringify(file).includes("passwordHash"));
  const restored = fromBackup(read(), file, me.id);
  assert.equal(restored.users[0].passwordHash, me.passwordHash);
  assert.equal(restored.orders.length, read().orders.length);
  assert.throws(() => fromBackup(read(), { ...file, users: [] }, me.id), /locked out/);
  assert.throws(() => fromBackup(read(), { ...file, orders: "x" }, me.id), /damaged/);
});
