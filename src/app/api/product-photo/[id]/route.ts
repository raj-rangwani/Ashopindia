import { DEFAULT_PHOTO } from "@/content/photos";
import { currentUser } from "@/lib/auth";
import { read, readPhoto } from "@/lib/store";

/** An uploaded product picture. Its address changes with the picture, so the browser may keep it. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentUser())) return new Response(null, { status: 401 });
  const id = Number((await params).id);
  const version = read().items.find((i) => i.id === id)?.photoVersion;
  const match = version ? readPhoto(id, version)?.match(/^data:(image\/\w+);base64,(.+)$/) : null;
  // A picture that is no longer there shows as the standard one, not as a broken image.
  if (!match) return Response.redirect(new URL(DEFAULT_PHOTO, request.url), 302);
  return new Response(Buffer.from(match[2], "base64"), { headers: { "Content-Type": match[1], "Cache-Control": "private, max-age=31536000, immutable" } });
}
