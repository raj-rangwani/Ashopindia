import { ProductionFloor, type JobCard } from "@/components/erp/production-floor";
import { photoFor } from "@/content/photos";
import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { today, when } from "@/lib/format";
import { listOf } from "@/lib/config";
import { byId } from "@/lib/lookup";
import { read } from "@/lib/store";

export default async function Production({ searchParams }: { searchParams: Promise<{ stage?: string; q?: string }> }) {
  await requireUser(ACCESS.production);
  const { stage = "", q = "" } = await searchParams;
  const db = read();
  const parties = byId(db.parties), items = byId(db.items), orders = byId(db.orders), users = byId(db.users);
  const day = (at: string) => new Date(Date.parse(at) + 5.5 * 3600e3).toISOString().slice(0, 10);

  const jobs: JobCard[] = db.jobs
    .filter((j) => j.status === "open" || (j.status === "done" && day(j.stages.at(-1)!.doneAt!) === today()))
    .map((j) => {
      const order = orders.get(j.orderId)!;
      const line = order.lines.find((l) => l.id === j.lineId)!;
      const item = items.get(line.itemId)!;
      return {
        id: j.id, code: j.code, orderId: order.id, orderCode: order.code, customer: parties.get(order.customerId)!.name,
        product: item.name, category: item.category, photo: photoFor(item), unit: item.unit,
        spec: [line.note, order.notes].filter(Boolean).join(". "), planned: j.plannedQty, produced: j.producedQty,
        due: order.dueDate, urgent: order.priority === "urgent", finished: j.status === "done",
        steps: j.stages.map((s) => ({
          id: s.id, name: s.name, status: s.status, good: s.goodQty, rejected: s.rejectedQty, note: s.note,
          by: users.get(s.doneBy!)?.name ?? "", at: s.doneAt ? when(s.doneAt) : "",
        })),
      };
    });

  const waiting = db.orders
    .filter((o) => o.status === "new")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .map((o) => {
      const item = items.get(o.lines[0].itemId)!;
      return {
        id: o.id, code: o.code, customer: parties.get(o.customerId)!.name, due: o.dueDate, urgent: o.priority === "urgent",
        product: item.name, more: o.lines.length - 1, pieces: o.lines.reduce((a, l) => a + l.qty, 0), category: item.category, photo: photoFor(item),
      };
    });

  return <ProductionFloor key={`${q}|${stage}`} jobs={jobs} waiting={waiting} today={today()} search={q} stage={stage} reasons={listOf(db, "rejectReasons")} />;
}
