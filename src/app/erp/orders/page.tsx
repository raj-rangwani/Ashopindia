import { OrdersBoard } from "@/components/erp/orders-board";
import { ACCESS, can } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { today } from "@/lib/format";
import { orderList } from "@/lib/lists";
import { read } from "@/lib/store";

export default async function Orders({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser(ACCESS.orders);
  const p = await searchParams;
  const query = {
    q: p.q ?? "", status: p.status ?? "", customer: p.customer ?? "", category: p.category ?? "", by: p.by ?? "",
    due: p.due ?? "", booked: p.booked ?? "", sort: p.sort ?? "new", view: p.view ?? "", page: Number(p.page) || 1,
  };
  const list = orderList(read(), user, query);
  return (
    <OrdersBoard
      list={list} query={query} today={today()} ownOnly={user.role === "sales"}
      rights={{ produce: can(user.role, "production"), bill: can(user.role, "billing"), book: can(user.role, "newOrder"), download: can(user.role, "reports") }}
    />
  );
}
