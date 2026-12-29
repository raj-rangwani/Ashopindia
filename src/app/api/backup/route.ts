import { revalidatePath } from "next/cache";
import { backupOf, fromBackup } from "@/lib/admin";
import { currentUser } from "@/lib/auth";
import { today } from "@/lib/format";
import { UserError, log } from "@/lib/services";
import { keepCopy, mutate, read, readPhoto } from "@/lib/store";

const admin = async () => {
  const user = await currentUser();
  return user?.role === "admin" ? user : null;
};

export async function GET() {
  if (!(await admin())) return Response.json({ error: "Sign in as an administrator." }, { status: 401 });
  return new Response(JSON.stringify(backupOf(read())), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="ashop-backup-${today()}.json"`, "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  const user = await admin();
  if (!user) return Response.json({ error: "Sign in as an administrator." }, { status: 401 });
  // Only this software's own pages may send a backup.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return Response.json({ error: "Not allowed." }, { status: 403 });
  try {
    const text = await request.text();
    if (text.length > 30_000_000) throw new UserError("The file is too large.");
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new UserError("This is not a backup file.");
    }
    const restored = fromBackup(read(), parsed, user.id);
    // Pictures are kept apart from the data, so one that is not here goes back to the standard picture.
    for (const item of restored.items) if (item.photoVersion && !readPhoto(item.id, item.photoVersion)) delete item.photoVersion;
    keepCopy();
    mutate((db) => {
      Object.assign(db, restored);
      log(db, user.id, "settings", 0, "All data restored from a backup file");
    });
    revalidatePath("/erp", "layout");
    return Response.json({ ok: "Backup restored." });
  } catch (e) {
    if (e instanceof UserError) return Response.json({ error: e.message }, { status: 400 });
    console.error(e);
    return Response.json({ error: "The backup could not be restored." }, { status: 500 });
  }
}
