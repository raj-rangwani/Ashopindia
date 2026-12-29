import { can, mine } from "@/lib/access";
import { currentUser } from "@/lib/auth";
import { byId } from "@/lib/lookup";
import { read } from "@/lib/store";

type Hit = { href: string; name: string; note: string; kind: string };
const EACH = 4;

/** "Find anything": a few matches of each kind, and only what this person may open. */
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json([], { status: 401 });
  const term = (new URL(request.url).searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 60);
  if (term.length < 2) return Response.json([]);
  const db = read();
  const parties = byId(db.parties);
  const hits: Hit[] = [];
  const has = (...words: string[]) => words.some((w) => w.toLowerCase().includes(term));
  // Newest first, stopping as soon as there are enough.
  function take<T>(list: T[], match: (x: T) => boolean, show: (x: T) => Hit) {
    for (let i = list.length - 1, found = 0; i >= 0 && found < EACH; i--) {
      if (match(list[i])) {
        hits.push(show(list[i]));
        found++;
      }
    }
  }
  const sales = user.role === "sales";
  // A sales person finds only the customers they have sold to.
  const theirs = sales ? new Set(db.orders.filter((o) => o.salespersonId === user.id).map((o) => o.customerId).concat(db.invoices.filter((i) => i.createdBy === user.id).map((i) => i.customerId))) : null;
  take(db.parties, (p) => p.kind === "customer" && (!theirs || theirs.has(p.id)) && has(p.name, p.phone, p.city),
    (p) => ({ href: `/erp/customers/${p.id}`, name: p.name, note: [p.city, p.phone].filter(Boolean).join(" · "), kind: "Customer" }));
  take(db.orders, (o) => mine(user, o.salespersonId) && has(o.code, parties.get(o.customerId)!.name),
    (o) => ({ href: `/erp/orders/${o.id}`, name: o.code, note: parties.get(o.customerId)!.name, kind: "Order" }));
  take(db.invoices, (i) => mine(user, i.createdBy) && has(i.code, i.tallyVoucherNo),
    (i) => ({ href: `/erp/history/${i.code}`, name: i.code, note: parties.get(i.customerId)!.name, kind: "Bill" }));
  take(db.items, (i) => (!sales || i.kind === "finished") && has(i.name, i.sku),
    (i) => ({ href: `/erp/items?q=${encodeURIComponent(i.name)}`, name: i.name, note: i.sku, kind: i.kind === "raw" ? "Material" : "Product" }));
  if (can(user.role, "purchases")) {
    take(db.parties, (p) => p.kind === "supplier" && has(p.name, p.phone, p.city),
      (p) => ({ href: `/erp/suppliers/${p.id}`, name: p.name, note: p.city, kind: "Supplier" }));
  }
  return Response.json(hits);
}
