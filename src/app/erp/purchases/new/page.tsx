import { photoFor } from "@/content/photos";
import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { GST_STATES } from "@/lib/constants";
import { byName } from "@/lib/lookup";
import { stockTotals } from "@/lib/overview";
import { companyState, getSettings } from "@/lib/services";
import { read } from "@/lib/store";
import { Buy } from "./buy";

export default async function NewPurchase({ searchParams }: { searchParams: Promise<{ supplier?: string; repeat?: string }> }) {
  await requireUser(ACCESS.purchases);
  const db = read();
  const { supplier, repeat } = await searchParams;
  const stock = stockTotals(db);
  const home = companyState(getSettings(db));
  const suppliers = db.parties.filter((p) => p.kind === "supplier").sort(byName)
    .map((p) => ({ id: p.id, name: p.name, state: GST_STATES[p.stateCode], inter: p.stateCode !== home }));
  const materials = [...db.items]
    .sort((a, b) => Number(b.kind === "raw") - Number(a.kind === "raw") || byName(a, b))
    .map((i) => ({ id: i.id, name: i.name, kind: i.kind, category: i.category, unit: i.unit, price: i.purchasePrice, gst: i.gstRate, stock: stock(i.id), reorder: i.reorderLevel, photo: photoFor(i) }));
  // "Buy again" fills the slip from an earlier purchase.
  const old = db.purchases.find((p) => p.id === Number(repeat));
  const start = old ? old.lines.map((l) => ({ id: l.itemId, qty: String(l.qty), rate: String(l.rate) })) : [];
  const chosen = String(old?.supplierId ?? (suppliers.some((s) => String(s.id) === supplier) ? supplier : ""));
  return <Buy key={`${supplier ?? ""}-${repeat ?? ""}`} materials={materials} suppliers={suppliers} chosen={chosen} start={start} />;
}
