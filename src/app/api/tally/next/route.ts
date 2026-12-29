import { fromConnector } from "@/lib/connector-auth";
import { leaseTallyJob } from "@/lib/services";
import { mutate } from "@/lib/store";

export async function POST(request: Request) {
  if (!fromConnector(request)) return new Response("Unauthorized", { status: 401 });
  const { tallyUp } = (await request.json().catch(() => ({}))) as { tallyUp?: boolean };
  const job = mutate((db) => {
    db.settings.connector_seen = new Date().toISOString();
    db.settings.connector_tally = tallyUp ? "up" : "down";
    return tallyUp ? leaseTallyJob(db) : null;
  });
  return Response.json({ job });
}
