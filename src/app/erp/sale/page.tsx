import { SaleScreen } from "@/components/erp/sale-screen";
import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";

/** Both kinds of sale are entered here; the switch at the top of the screen chooses which. */
export default async function NewSale({ searchParams }: { searchParams: Promise<{ type?: string; saved?: string; repeat?: string; customer?: string }> }) {
  const user = await requireUser(ACCESS.sale);
  const { type, saved, repeat, customer } = await searchParams;
  return <SaleScreen key={saved ?? ""} user={user} start={type === "stock" ? "stock" : "order"} saved={saved} repeat={Number(repeat) || undefined} customer={Number(customer) || undefined} />;
}
