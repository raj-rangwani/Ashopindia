/** The small numbers beside menu entries: what is waiting on each screen. */
import { can, mine, type ACCESS } from "./access.ts";
import type { Role } from "./constants.ts";
import { today } from "./format.ts";
import { alerts, stockTotals } from "./overview.ts";
import type { Store } from "./types.ts";

export type MenuCounts = Record<string, { count: number; text: string; alert?: boolean }>;

export function menuCounts(db: Store, user: { id: number; role: Role }): MenuCounts {
  const counts: MenuCounts = {};
  const add = (href: string, area: keyof typeof ACCESS, count: number, text: string, alert?: boolean) => {
    if (count > 0 && can(user.role, area)) counts[href] = { count, text, alert };
  };
  const open = ["new", "in_production", "ready"];
  const stuck = db.tallyJobs.filter((t) => t.status === "failed" || t.status === "check").length;

  add("/erp/orders", "orders", db.orders.filter((o) => mine(user, o.salespersonId) && open.includes(o.status) && o.dueDate < today()).length, "Orders past delivery date", true);
  add("/erp/enquiries", "enquiries", db.enquiries.filter((e) => !e.handled).length, "Enquiries not answered");
  add("/erp/production", "production", db.orders.filter((o) => o.status === "new").length, "Orders waiting to start");
  const stock = stockTotals(db);
  add("/erp/inventory", "inventory", db.items.filter((i) => i.reorderLevel > 0 && stock(i.id) <= i.reorderLevel).length, "Items running low", true);
  add("/erp/alerts", "alerts", alerts(db, user).filter((a) => a.level !== "note").length, "Things that need attention", true);
  add("/erp/purchases", "purchases", db.purchases.filter((p) => p.status === "ordered").length, "Purchases waiting for material");
  if (stuck) add("/erp/billing", "billing", stuck, "Entries Tally could not take", true);
  else add("/erp/billing", "billing", db.tallyJobs.filter((t) => t.status !== "done").length, "Entries waiting for Tally");
  return counts;
}
