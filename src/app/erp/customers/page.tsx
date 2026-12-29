import { CustomersList } from "@/components/erp/customers-list";
import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { customerList } from "@/lib/lists";
import { read } from "@/lib/store";

/** The sales team may add customers and sees totals of its own sales; only the manager changes details. */
export default async function Customers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser(ACCESS.parties);
  const p = await searchParams;
  const query = { q: p.q ?? "", show: p.show ?? "", city: p.city ?? "", state: p.state ?? "", sort: p.sort ?? "name", page: Number(p.page) || 1 };
  return <CustomersList list={customerList(read(), user, query)} query={query} title={user.role === "sales" ? "My Customers" : "Customers"} canEdit={user.role !== "sales"} />;
}
