import { photoFor } from "@/content/photos";
import { ACCESS, can } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { listOf } from "@/lib/config";
import { byId, byName } from "@/lib/lookup";
import { read } from "@/lib/store";
import { StockBoard } from "./stock-board";

export default async function Inventory() {
  const user = await requireUser(ACCESS.inventory);
  const db = read();
  const byItem = byId(db.items);
  // One pass over the stock entries, however many items there are.
  const stock = new Map<string, number>();
  for (const m of db.stockMoves) stock.set(`${m.itemId}:${m.location}`, (stock.get(`${m.itemId}:${m.location}`) ?? 0) + m.qty);
  const held = (id: number, place: "store" | "showroom") => Math.round((stock.get(`${id}:${place}`) ?? 0) * 100) / 100;

  const items = [...db.items]
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.category.localeCompare(b.category) || byName(a, b))
    .map((i) => {
      const store = held(i.id, "store"), showroom = held(i.id, "showroom");
      return {
        id: i.id, sku: i.sku, name: i.name, category: i.category, unit: i.unit, reorder: i.reorderLevel, store, showroom,
        value: Math.max(store + showroom, 0) * (i.kind === "raw" ? i.purchasePrice : i.salePrice), photo: photoFor(i),
      };
    });
  const moves = [...db.stockMoves]
    .sort((a, b) => b.at.localeCompare(a.at) || b.id - a.id)
    .slice(0, 10)
    .map((m) => ({ id: m.id, name: byItem.get(m.itemId)!.name, unit: byItem.get(m.itemId)!.unit, place: m.location, qty: m.qty, reason: m.reason, ref: m.ref, at: m.at }));

  const reasons = [...listOf(db, "removeReasons").map((r) => [r, -1] as const), ...listOf(db, "addReasons").map((r) => [r, 1] as const)];
  return <StockBoard items={items} moves={moves} canChange={can(user.role, "stockChange")} reasons={reasons} />;
}
