import { fromConnector } from "@/lib/connector-auth";
import { reportTallyResult, type TallyResult } from "@/lib/services";
import { mutate } from "@/lib/store";

export async function POST(request: Request) {
  if (!fromConnector(request)) return new Response("Unauthorized", { status: 401 });
  const body = (await request.json().catch(() => null)) as TallyResult | null;
  if (!body || !Number.isInteger(body.jobId) || !["done", "failed", "unknown", "requeue"].includes(body.outcome)) {
    return new Response("Bad request", { status: 400 });
  }
  return Response.json({ accepted: mutate((db) => reportTallyResult(db, body)) });
}
