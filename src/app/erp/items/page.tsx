import { photoFor } from "@/content/photos";
import { requireUser } from "@/lib/auth";
import { ACCESS, can } from "@/lib/access";
import { listOf } from "@/lib/config";
import { byName } from "@/lib/lookup";
import { read } from "@/lib/store";
import { Catalogue } from "./catalogue";

export default async function Items({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const user = await requireUser(ACCESS.items);
  const db = read();
  // One pass over the stock entries, however many products there are.
  const stock = new Map<string, number>();
  for (const m of db.stockMoves) stock.set(`${m.itemId}:${m.location}`, (stock.get(`${m.itemId}:${m.location}`) ?? 0) + m.qty);
  const held = (id: number, location: "store" | "showroom") => Math.round((stock.get(`${id}:${location}`) ?? 0) * 100) / 100;

  const sales = user.role === "sales";
  const items = db.items
    .filter((i) => !sales || i.kind === "finished")
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.category.localeCompare(b.category) || byName(a, b))
    .map(({ photoVersion, ...i }) => ({
      ...i,
      // Sales people do not see what things cost us.
      purchasePrice: sales ? 0 : i.purchasePrice,
      picture: photoFor({ ...i, photoVersion }), standard: photoFor(i), uploaded: !!photoVersion,
      store: held(i.id, "store"), showroom: held(i.id, "showroom"),
    }));
  return <Catalogue key={q} find={q} units={listOf(db, "units")} items={items} canEdit={can(user.role, "editItem")} seesMoney={can(user.role, "billing")} />;
}
