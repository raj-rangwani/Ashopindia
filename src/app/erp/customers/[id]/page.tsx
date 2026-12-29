import { notFound } from "next/navigation";
import { BackButton } from "@/components/erp/back-button";
import { CustomerHistory } from "@/components/erp/customer-history";
import { photoFor } from "@/content/photos";
import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { paginate } from "@/lib/lists";
import { customerHistory } from "@/lib/sales";
import { read } from "@/lib/store";

export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ kind?: string; page?: string }> }) {
  const user = await requireUser(ACCESS.parties);
  const history = customerHistory(read(), user, Number((await params).id));
  if (!history) notFound();
  const { kind = "", page } = await searchParams;
  const { party: p, state, sales, favourites } = history;
  const product = (item: (typeof favourites)[number]["item"]) => ({ name: item.name, unit: item.unit, category: item.category, photo: photoFor(item) });
  const counted = sales.filter((s) => s.status !== "cancelled");
  const shown = paginate(sales.filter((s) => !kind || s.kind === kind), Number(page), 15);

  return (
    <div className="space-y-3">
      <BackButton otherwise="/erp/customers" />
      <CustomerHistory
        id={p.id} state={state} canEdit={user.role !== "sales"} query={{ kind, page: shown.page }} pages={shown.pages}
        customer={{ name: p.name, contact: p.contact, phone: p.phone, email: p.email, gstin: p.gstin, address: p.address, city: p.city, stateCode: p.stateCode }}
        stats={{
          total: counted.reduce((a, s) => a + s.total, 0), orders: counted.filter((s) => s.kind === "order").length,
          stockSales: counted.filter((s) => s.kind === "stock").length, pieces: counted.reduce((a, s) => a + s.pieces, 0), last: counted[0]?.date ?? "",
        }}
        counts={{ "": sales.length, order: sales.filter((s) => s.kind === "order").length, stock: sales.filter((s) => s.kind === "stock").length }}
        sales={shown.rows.map((s) => ({
          code: s.code, kind: s.kind, orderId: s.orderId, date: s.date, by: s.by, status: s.status, bills: s.bills, total: s.total, pieces: s.pieces,
          lines: s.lines.map((l) => ({ ...product(l.item), qty: l.qty, rate: l.rate })),
        }))}
        favourites={favourites.map((f) => ({ ...product(f.item), pieces: f.pieces, value: f.value }))}
      />
    </div>
  );
}
