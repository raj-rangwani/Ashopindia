import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { stockHistory } from "@/lib/lists";
import { read } from "@/lib/store";
import { History } from "./history";

export default async function StockHistory({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(ACCESS.stockHistory);
  const asked = await searchParams;
  const one = (key: string) => (typeof asked[key] === "string" ? asked[key] : "");
  const query = { q: one("q"), item: one("item"), place: one("place"), reason: one("reason"), from: one("from"), to: one("to"), page: Number(one("page")) || 1 };
  const list = stockHistory(read(), query);
  return <History list={list} query={{ ...query, page: list.page }} />;
}
