import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { purchaseList } from "@/lib/lists";
import { read } from "@/lib/store";
import { PurchaseList } from "./list";

export default async function Purchases({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(ACCESS.purchases);
  const asked = await searchParams;
  const one = (key: string) => (typeof asked[key] === "string" ? asked[key] : "");
  const query = { q: one("q"), status: one("status"), supplier: one("supplier"), page: Number(one("page")) || 1 };
  const list = purchaseList(read(), query);
  return <PurchaseList list={list} query={{ ...query, page: list.page }} />;
}
