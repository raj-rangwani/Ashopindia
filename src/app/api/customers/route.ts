import { can } from "@/lib/access";
import { currentUser } from "@/lib/auth";
import { customerMatches } from "@/lib/lists";
import { read } from "@/lib/store";

/** Name suggestions while a sale is being entered. */
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user || !can(user.role, "sale")) return Response.json([], { status: 403 });
  return Response.json(customerMatches(read(), user, new URL(request.url).searchParams.get("q") ?? ""));
}
