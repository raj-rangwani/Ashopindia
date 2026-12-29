/** The starting records (fictional businesses), so that every screen has content. */
import { hashPassword } from "./password.ts";
import { today } from "./format.ts";
import * as s from "./services.ts";
import { DATA_VERSION, type Store, type User } from "./types.ts";

export function sampleData(): Store {
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 8) throw new Error("Set ADMIN_PASSWORD (8 characters or more).");

  const db: Store = {
    version: DATA_VERSION, seq: {}, settings: {}, users: [], parties: [], items: [], stockMoves: [], purchases: [],
    orders: [], jobs: [], invoices: [], tallyJobs: [], activity: [], enquiries: [],
  };

  const addUser = (name: string, email: string, role: User["role"]) => {
    const id = s.nextId(db, "user");
    db.users.push({ id, name, email, role, passwordHash: hashPassword(password), active: true });
    return id;
  };
  const admin = addUser("Janak Patel", (process.env.ADMIN_EMAIL || "admin@ashopindia.com").toLowerCase(), "admin");
  const manager = addUser("Factory Manager", "manager@ashopindia.com", "manager");
  const sales = addUser("Sales Team", "sales@ashopindia.com", "sales");
  const production = manager, store = manager, accounts = manager;

  const party = (kind: "customer" | "supplier", name: string, contact: string, city: string, state: string) => {
    s.saveParty(db, kind, { name, contact, city, state_code: state, address: "Industrial Estate" });
    return db.seq.party;
  };
  const c = {
    blue: party("customer", "Bluefort Denim Co.", "Purchase desk", "Ahmedabad", "24"),
    north: party("customer", "Northline Apparels", "Merchandising", "Surat", "24"),
    urban: party("customer", "Urban Weft Garments", "Purchase desk", "Mumbai", "27"),
    ridge: party("customer", "Ridgeway Fashions", "Production head", "Ulhasnagar", "27"),
    kite: party("customer", "Indigo Kite Clothing", "Owner", "Bengaluru", "29"),
    walkin: party("customer", "Cash Sale", "Showroom", "Ahmedabad", "24"),
  };
  const sup = {
    metal: party("supplier", "Shree Metal Traders", "", "Rajkot", "24"),
    paper: party("supplier", "Meridian Paper House", "", "Ahmedabad", "24"),
    yarn: party("supplier", "Coastal Yarn Mills", "", "Surat", "24"),
    tape: party("supplier", "Delta Zip Components", "", "Delhi", "07"),
  };

  // code, name, kind, category, unit, HSN, GST, sale rate, purchase rate, reorder level, factory stock, showroom stock
  const items: [string, string, "finished" | "raw", string, string, string, number, number, number, number, number, number][] = [
    ["BTN-AB17", "Jeans Button 17mm Antique Brass", "finished", "Buttons", "Pcs", "9606", 18, 4.5, 0, 5000, 24000, 9000],
    ["BTN-GM20", "Jeans Button 20mm Gunmetal", "finished", "Buttons", "Pcs", "9606", 18, 5.25, 0, 3000, 14000, 5000],
    ["RVT-CU09", "Rivet 9mm Antique Copper", "finished", "Buttons", "Pcs", "8308", 18, 1.4, 0, 8000, 30000, 12000],
    ["MID-PLT", "Metal ID Logo Plate", "finished", "Metal ID", "Pcs", "8308", 18, 12, 0, 1000, 2600, 800],
    ["PUL-WST", "PU Waist Patch Debossed", "finished", "PU Label", "Pcs", "4821", 18, 7.5, 0, 2000, 6000, 2400],
    ["WVL-MAIN", "Woven Main Label Damask", "finished", "Woven Label", "Pcs", "5807", 5, 1.8, 0, 5000, 21000, 7000],
    ["TAG-SET", "Hang Tag Set with String", "finished", "Tags", "Pcs", "4821", 18, 6, 0, 3000, 12000, 4000],
    ["THD-CS40", "Core Spun Thread Indigo", "finished", "Threads", "Cone", "5401", 5, 145, 0, 100, 260, 90],
    ["ZIP-BR45", "Brass Zipper #4 5 inch", "finished", "Zippers", "Pcs", "9607", 18, 14, 0, 1500, 1300, 1800],
    ["RM-BRASS", "Brass Sheet 0.5mm", "raw", "Raw material", "Kg", "7409", 18, 0, 640, 150, 420, 0],
    ["RM-ZAMAK", "Zinc Alloy Ingot", "raw", "Raw material", "Kg", "7901", 18, 0, 290, 200, 160, 0],
    ["RM-BOARD", "Art Card 350 GSM", "raw", "Raw material", "Sheet", "4810", 18, 0, 11, 2000, 6500, 0],
    ["RM-PU", "PU Sheet Tan", "raw", "Raw material", "Mtr", "5903", 18, 0, 210, 100, 240, 0],
    ["RM-YARN", "Polyester Yarn", "raw", "Raw material", "Kg", "5402", 5, 0, 180, 120, 310, 0],
    ["RM-ZTAPE", "Zipper Tape Roll", "raw", "Raw material", "Roll", "9607", 18, 0, 850, 20, 14, 0],
  ];
  const id: Record<string, number> = {};
  const price: Record<string, number> = {};
  for (const [sku, name, kind, category, unit, hsn, gst, sale, buy, reorder, inStore, inShowroom] of items) {
    id[sku] = s.saveItem(db, {
      sku, name, kind, category, unit, hsn, gst_rate: String(gst), sale_price: String(sale), purchase_price: String(buy), reorder_level: String(reorder),
    });
    price[sku] = sale || buy;
    s.moveStock(db, id[sku], "store", inStore, "Opening stock", "", admin);
    s.moveStock(db, id[sku], "showroom", inShowroom, "Opening stock", "", admin);
  }

  const evening = (date: string) => new Date(`${date}T16:00:00+05:30`).toISOString();

  let voucher = 140;
  const postToTally = (type: "sales" | "purchase", refId: number) => {
    const job = db.tallyJobs.find((t) => t.type === type && t.refId === refId)!;
    s.markTallyDone(db, job.id, String(++voucher), accounts);
  };

  const buy = (supplierId: number, lines: [string, number][], daysAgo: number, bill?: string) => {
    const pid = s.createPurchase(db, { supplierId, notes: "", lines: lines.map(([k, n]) => ({ itemId: id[k], qty: n, rate: price[k] })) }, store, today(-daysAgo));
    if (bill) {
      s.receivePurchase(db, pid, bill, store, today(-daysAgo + 3));
      postToTally("purchase", pid);
    }
  };
  buy(sup.metal, [["RM-BRASS", 300], ["RM-ZAMAK", 120]], 41, "SMT/2291");
  buy(sup.paper, [["RM-BOARD", 5000]], 26, "MPH-883");
  buy(sup.yarn, [["RM-YARN", 200]], 12, "CYM/1140");
  buy(sup.tape, [["RM-ZTAPE", 40]], 4);
  buy(sup.metal, [["RM-ZAMAK", 250]], 1);

  const order = (customerId: number, lines: [string, number][], booked: number, due: number, priority: "normal" | "urgent" = "normal") =>
    s.createOrder(
      db,
      { customerId, dueDate: today(due), priority, notes: "", lines: lines.map(([k, n]) => ({ itemId: id[k], qty: n, rate: price[k], note: "" })) },
      sales,
      today(-booked),
    );

  /** Moves the job cards of an order forward by up to `steps` stages. */
  const work = (orderId: number, steps: number) => {
    for (const [n, job] of db.jobs.filter((j) => j.orderId === orderId).entries()) {
      for (let i = 0; i < steps - n; i++) {
        const index = job.stages.findIndex((x) => x.status === "active");
        if (index < 0) break;
        const stage = job.stages[index];
        const input = job.stages[index - 1]?.goodQty ?? Math.round(job.plannedQty * 1.03);
        const rejected = stage.seq % 3 === 0 ? Math.round(input * 0.004) : 0;
        s.completeStage(db, stage.id, input - rejected, rejected, "", production);
      }
    }
  };

  // Completed history, oldest first: customer, items, days ago booked, already in Tally
  const history: [number, [string, number][], number, boolean][] = [
    [c.blue, [["BTN-AB17", 12000], ["RVT-CU09", 20000]], 168, true],
    [c.urban, [["TAG-SET", 8000], ["PUL-WST", 3000]], 139, true],
    [c.north, [["ZIP-BR45", 4000]], 112, true],
    [c.ridge, [["MID-PLT", 3500], ["BTN-GM20", 9000]], 86, true],
    [c.kite, [["WVL-MAIN", 15000], ["TAG-SET", 6000]], 57, true],
    [c.blue, [["BTN-AB17", 18000], ["MID-PLT", 2500]], 33, true],
    [c.north, [["THD-CS40", 240], ["ZIP-BR45", 2500]], 19, true],
    [c.urban, [["BTN-GM20", 7000], ["PUL-WST", 4000]], 9, false],
  ];
  for (const [customer, lines, booked, posted] of history) {
    const oid = order(customer, lines, booked, 14 - booked);
    s.startProduction(db, oid, production);
    work(oid, 99);
    const quantities = new Map(db.orders.find((o) => o.id === oid)!.lines.map((l) => [l.id, l.qty]));
    const invoice = s.billOrder(db, oid, quantities, true, accounts, today(-Math.max(booked - 12, 0)));
    if (posted) postToTally("sales", invoice);
  }

  for (const [days, sku, n] of [[47, "BTN-AB17", 600], [21, "TAG-SET", 500], [6, "ZIP-BR45", 120], [2, "RVT-CU09", 1500]] as const) {
    const from = db.stockMoves.length;
    postToTally("sales", s.counterSale(db, c.walkin, [{ itemId: id[sku], qty: n, rate: price[sku] }], sales, today(-days)));
    for (const move of db.stockMoves.slice(from)) move.at = evening(today(-days));
  }

  // Orders currently moving through the factory
  const ready = order(c.ridge, [["MID-PLT", 2000], ["RVT-CU09", 10000]], 15, 2, "urgent");
  s.startProduction(db, ready, production);
  work(ready, 99);

  const running: [number, [string, number][], number, number, number, "normal" | "urgent"][] = [
    [c.blue, [["BTN-AB17", 15000], ["TAG-SET", 7500]], 11, 6, 4, "normal"],
    [c.kite, [["ZIP-BR45", 3000]], 8, -1, 3, "urgent"],
    [c.north, [["PUL-WST", 5000], ["WVL-MAIN", 10000]], 5, 12, 2, "normal"],
    [c.urban, [["MID-PLT", 1800]], 3, 15, 1, "normal"],
  ];
  for (const [customer, lines, booked, due, steps, priority] of running) {
    const oid = order(customer, lines, booked, due, priority);
    s.startProduction(db, oid, production);
    work(oid, steps);
  }
  order(c.ridge, [["BTN-GM20", 6000], ["ZIP-BR45", 2000]], 1, 18);
  order(c.blue, [["WVL-MAIN", 12000]], 0, 21);

  // Spread the order history over the days it belongs to.
  for (const o of db.orders) {
    const start = Date.parse(`${o.orderDate}T10:15:00+05:30`);
    db.activity
      .filter((a) => a.entity === "order" && a.entityId === o.id)
      .forEach((a, i) => (a.at = new Date(Math.min(Date.now(), start + i * 3 * 3600e3)).toISOString()));
  }

  // Factory entries are dated a day apart after booking, never today, so "finished today" starts empty.
  const yesterday = Date.parse(`${today(-1)}T17:30:00+05:30`);
  for (const job of db.jobs) {
    const booked = Date.parse(`${db.orders.find((o) => o.id === job.orderId)!.orderDate}T17:30:00+05:30`);
    job.stages.forEach((stage, i) => {
      if (stage.doneAt) stage.doneAt = new Date(Math.min(yesterday, booked + i * 864e5)).toISOString();
    });
  }

  for (const move of db.stockMoves) {
    if (move.reason === "Opening stock") move.at = evening(today(-200));
    else if (move.reason === "Production completed") move.at = db.jobs.find((j) => j.code === move.ref)!.stages.at(-1)!.doneAt!;
    else if (move.reason === "Purchase received") move.at = evening(db.purchases.find((p) => p.code === move.ref)!.receivedDate!);
    else if (move.reason === "Dispatched") move.at = evening(db.invoices.find((i) => i.orderId !== null && db.orders.find((o) => o.id === i.orderId)!.code === move.ref)!.date);
  }

  db.enquiries.push({
    id: s.nextId(db, "enquiry"), name: "Purchase Manager", company: "Lakeview Garments", phone: "+91 90000 00000", email: "",
    interest: "Buttons", message: "Please share samples of antique finish jeans buttons.", handled: false, at: new Date().toISOString(),
  });
  return db;
}
