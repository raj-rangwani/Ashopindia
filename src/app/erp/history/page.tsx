import { SalesHistory } from "@/components/erp/sales-history";
import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { today } from "@/lib/format";
import { salesList } from "@/lib/lists";
import { read } from "@/lib/store";

export default async function History({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser(ACCESS.sale);
  const p = await searchParams;
  const query = {
    q: p.q ?? "", kind: p.kind ?? "", customer: p.customer ?? "", category: p.category ?? "", by: p.by ?? "", status: p.status ?? "",
    from: p.from ?? "", to: p.to ?? "", page: Number(p.page) || 1,
  };
  const list = salesList(read(), user, query);
  return <SalesHistory list={list} query={query} now={today()} weekAgo={today(-6)} highlight={p.new ?? ""} ownOnly={user.role === "sales"} />;
}
