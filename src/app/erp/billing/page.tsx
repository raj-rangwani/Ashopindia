import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { when } from "@/lib/format";
import { billList } from "@/lib/lists";
import { getSettings } from "@/lib/services";
import { read } from "@/lib/store";
import { Bills, type Connection } from "./bills";

/** What the connector on the Tally computer last told us. */
function connection(settings: ReturnType<typeof getSettings>): Connection {
  const last = settings.connector_seen;
  if (!last) return { state: "none", title: "Tally is not connected yet", text: "Bills wait safely here until the connector is set up on the Tally computer." };
  if (Date.now() - Date.parse(last) >= 2 * 60e3) return { state: "stopped", title: "The Tally connector has stopped", text: `Last seen ${when(last)}. Bills wait in the queue until it starts again.` };
  if (settings.connector_tally === "up") {
    return { state: "up", title: `Connected to Tally${settings.tally_company ? ` (${settings.tally_company})` : ""}`, text: "New bills reach Tally within seconds and come back with a voucher number." };
  }
  return { state: "down", title: "Cannot reach TallyPrime", text: "The connector is running. Open TallyPrime and check that its HTTP server is on." };
}

export default async function Billing({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(ACCESS.billing);
  const asked = await searchParams;
  const one = (key: string) => (typeof asked[key] === "string" ? asked[key] : "");
  const query = { q: one("q"), show: one("show"), type: one("type"), page: Number(one("page")) || 1 };
  const db = read();
  const list = billList(db, query);
  return <Bills list={list} query={{ ...query, page: list.page }} connection={connection(getSettings(db))} />;
}
