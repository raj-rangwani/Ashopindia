import { createHash, timingSafeEqual } from "node:crypto";

export function fromConnector(request: Request) {
  const key = process.env.TALLY_CONNECTOR_KEY;
  if (!key || key.length < 16) return false;
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${key}`));
}
