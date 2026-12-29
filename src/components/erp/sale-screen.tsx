import { photoFor } from "@/content/photos";
import type { User } from "@/lib/auth";
import { byName } from "@/lib/lookup";
import { withLastOrder } from "@/lib/lists";
import { salesHistory } from "@/lib/sales";
import { getSettings, stockOf } from "@/lib/services";
import { read } from "@/lib/store";
import { mine } from "@/lib/access";
import { AddProducts } from "./add-products";
import { SavedPopup } from "./saved-popup";

/** Loads what the Add Products screen needs: an order for the factory, or goods sold from stock. */
export function SaleScreen({ user, start, saved, repeat, customer }: { user: User; start: "order" | "stock"; saved?: string; repeat?: number; customer?: number }) {
  const db = read();
  const old = db.orders.find((o) => o.id === repeat && mine(user, o.salespersonId));
  const from = old && { customer: db.parties.find((p) => p.id === old.customerId)!.name, lines: old.lines.map((l) => ({ itemId: l.itemId, qty: l.qty, rate: l.rate })) };
  const products = db.items
    .filter((i) => i.kind === "finished")
    .sort((a, b) => a.category.localeCompare(b.category) || byName(a, b))
    .map((i) => ({ id: i.id, code: i.sku, name: i.name, category: i.category, unit: i.unit, price: i.salePrice, gst: i.gstRate, stock: stockOf(db, i.id, "showroom"), photo: photoFor(i) }));
  const who = db.parties.find((p) => p.id === customer && p.kind === "customer")?.name;
  const named = db.parties.find((p) => p.kind === "customer" && p.name === (from?.customer ?? who));
  const initial = named && withLastOrder(db, user, [named])[0];
  const done = saved ? salesHistory(db, user).find((r) => r.code === saved) : undefined;
  return (
    <>
      {done && <SavedPopup code={done.code} order={done.kind === "order"} customer={done.customer} total={done.total} />}
      <AddProducts key={`${repeat ?? ""}-${customer ?? ""}`} who={who} from={from} start={start} products={products} initial={initial} days={Number(getSettings(db).delivery_days)} />
    </>
  );
}
