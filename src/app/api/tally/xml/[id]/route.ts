import { currentUser } from "@/lib/auth";
import { can } from "@/lib/access";
import { tallyFiles } from "@/lib/services";
import { read } from "@/lib/store";

/** Download a voucher as a file, for importing into Tally by hand. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user || !can(user.role, "billing")) return new Response("Forbidden", { status: 403 });
  const id = Number((await params).id);
  const db = read();
  const job = db.tallyJobs.find((t) => t.id === id);
  if (!job) return new Response("Not found", { status: 404 });
  const files = tallyFiles(db, job.type, job.refId);
  const part = new URL(request.url).searchParams.get("part") === "masters" ? "masters" : "voucher";
  return new Response(part === "masters" ? files.mastersXml : files.voucherXml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="ashop-${job.type}-${job.refId}-${part}.xml"`,
      "Cache-Control": "no-store",
    },
  });
}
