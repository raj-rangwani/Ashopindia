import { currentUser } from "@/lib/auth";
import { can, type ACCESS } from "@/lib/access";
import { toCsv } from "@/lib/csv";
import { today, when } from "@/lib/format";
import { byId, byName } from "@/lib/lookup";
import { stockOf } from "@/lib/services";
import { read } from "@/lib/store";
import type { Store } from "@/lib/types";

type Rows = Record<string, unknown>[];

const REPORTS: Record<string, [keyof typeof ACCESS, (db: Store) => Rows]> = {
  orders: ["reports", (db) => {
    const parties = byId(db.parties), items = byId(db.items), users = byId(db.users);
    return db.orders.flatMap((o) => o.lines.map((l) => ({
      order_no: o.code, booked: o.orderDate, delivery: o.dueDate, customer: parties.get(o.customerId)!.name, status: o.status,
      item: items.get(l.itemId)!.name, qty: l.qty, unit: items.get(l.itemId)!.unit, rate: l.rate, billed_qty: l.billedQty,
      booked_by: users.get(o.salespersonId!)?.name,
    })));
  }],
  invoices: ["reports", (db) => {
    const parties = byId(db.parties);
    return db.invoices.map((i) => ({
      ref: i.code, tally_invoice_no: i.tallyVoucherNo, date: i.date, customer: parties.get(i.customerId)!.name, gstin: parties.get(i.customerId)!.gstin,
      taxable: i.taxable, gst: i.tax, total: i.total, tally_status: db.tallyJobs.find((t) => t.type === "sales" && t.refId === i.id)?.status,
    }));
  }],
  purchases: ["reports", (db) => {
    const parties = byId(db.parties), items = byId(db.items);
    return db.purchases.flatMap((p) => p.lines.map((l) => ({
      purchase_no: p.code, ordered: p.orderDate, received: p.receivedDate, supplier: parties.get(p.supplierId)!.name, bill_no: p.billNo,
      status: p.status, item: items.get(l.itemId)!.name, qty: l.qty, unit: items.get(l.itemId)!.unit, rate: l.rate, gst_rate: l.gstRate,
    })));
  }],
  stock: ["inventory", (db) => [...db.items].sort(byName).map((i) => ({
    sku: i.sku, name: i.name, category: i.category, unit: i.unit,
    factory_store: stockOf(db, i.id, "store"), showroom: stockOf(db, i.id, "showroom"),
  }))],
  production: ["reports", (db) => {
    const orders = byId(db.orders), items = byId(db.items), users = byId(db.users);
    return db.jobs.flatMap((j) => {
      const order = orders.get(j.orderId)!;
      const item = items.get(order.lines.find((l) => l.id === j.lineId)!.itemId)!;
      return j.stages.map((x) => ({
        order_no: order.code, job_card: j.code, item: item.name, step: x.seq, stage: x.name, status: x.status, good: x.goodQty,
        rejected: x.rejectedQty, entered_by: users.get(x.doneBy!)?.name, entered_at: x.doneAt ? when(x.doneAt) : "", note: x.note,
      }));
    });
  }],
};

export async function GET(_: Request, { params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  const report = Object.hasOwn(REPORTS, type) ? REPORTS[type] : null;
  if (!report) return new Response("Not found", { status: 404 });
  const user = await currentUser();
  if (!user || !can(user.role, report[0])) return new Response("Forbidden", { status: 403 });
  return new Response(toCsv(report[1](read())), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ashop-${type}-${today()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
