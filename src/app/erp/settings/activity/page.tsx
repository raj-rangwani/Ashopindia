import { PageHero } from "@/components/erp/page-hero";
import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { today, when } from "@/lib/format";
import { byId } from "@/lib/lookup";
import { read } from "@/lib/store";
import { ActivityLog } from "./activity-log";

const AREA: Record<string, string> = { order: "Order", purchase: "Purchase", invoice: "Bill", item: "Product", party: "Customer or supplier", stock: "Stock", user: "User", settings: "Settings" };
const SHOWN = 200, SAVED = 5000;

export default async function Activity({ searchParams }: { searchParams: Promise<{ q?: string; who?: string; area?: string }> }) {
  await requireUser(ACCESS.settings);
  const { q = "", who = "", area = "" } = await searchParams;
  const db = read();
  const users = byId(db.users);
  const codes = { order: byId(db.orders), purchase: byId(db.purchases), invoice: byId(db.invoices) };
  const rows: { id: number; when: string; who: string; area: string; what: string }[] = [];
  let total = 0, today_ = 0;
  const term = q.trim().toLowerCase(), now = today();
  // Newest first. Entries are saved in the order they happen.
  for (let n = db.activity.length - 1; n >= 0; n--) {
    const a = db.activity[n];
    if (new Date(Date.parse(a.at) + 5.5 * 3600e3).toISOString().startsWith(now)) today_++;
    if ((who && String(a.userId ?? 0) !== who) || (area && a.entity !== area)) continue;
    const code = a.entity === "order" || a.entity === "purchase" || a.entity === "invoice" ? codes[a.entity].get(a.entityId)?.code : undefined;
    const what = code ? `${code}: ${a.action}` : a.action;
    const name = users.get(a.userId!)?.name ?? "Tally connector";
    if (term && !`${what} ${name}`.toLowerCase().includes(term)) continue;
    total++;
    if (rows.length < SAVED) rows.push({ id: a.id, when: when(a.at), who: name, area: AREA[a.entity] ?? a.entity, what });
  }
  return (
    <div className="space-y-5">
      <PageHero eyebrow="Settings" title="Activity Log" photo="/images/buttons.jpg" stats={[{ label: "Entries today", value: today_ }, { label: "All entries", value: db.activity.length }]} />
      <ActivityLog rows={rows.slice(0, SHOWN)} download={rows} total={total} query={{ q, who, area }}
        people={db.users.map((u) => [String(u.id), u.name])} areas={Object.entries(AREA)} />
    </div>
  );
}
