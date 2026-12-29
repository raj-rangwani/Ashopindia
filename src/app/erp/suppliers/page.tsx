import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { supplierList } from "@/lib/lists";
import { read } from "@/lib/store";
import { SupplierList } from "./list";

export default async function Suppliers({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(ACCESS.purchases);
  const asked = await searchParams;
  const one = (key: string) => (typeof asked[key] === "string" ? asked[key] : "");
  const query = { q: one("q"), show: one("show"), sort: one("sort"), page: Number(one("page")) || 1 };
  const list = supplierList(read(), query);
  return <SupplierList list={list} query={{ ...query, page: list.page }} />;
}
