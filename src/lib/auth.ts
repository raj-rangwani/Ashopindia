import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { read } from "./store.ts";
import type { Role } from "./constants.ts";

const COOKIE = "ashop_session";
const DAYS = 7;
const store = globalThis as unknown as { ashopSecret?: string };

function secret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET is not set.");
  return (store.ashopSecret ??= randomBytes(32).toString("hex"));
}
const sign = (body: string) => createHmac("sha256", secret()).update(body).digest("base64url");

export async function startSession(userId: number) {
  const body = `${userId}.${Date.now() + DAYS * 864e5}`;
  const https = (await headers()).get("x-forwarded-proto") === "https";
  (await cookies()).set(COOKIE, `${body}.${sign(body)}`, { httpOnly: true, sameSite: "lax", secure: https, path: "/", maxAge: DAYS * 86400 });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export type User = { id: number; name: string; email: string; role: Role };

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [id, expires, mac] = token.split(".");
  const expected = Buffer.from(sign(`${id}.${expires}`));
  const given = Buffer.from(mac ?? "");
  if (given.length !== expected.length || !timingSafeEqual(given, expected) || Number(expires) < Date.now()) return null;
  const user = read().users.find((u) => u.id === Number(id) && u.active);
  return user ? { id: user.id, name: user.name, email: user.email, role: user.role } : null;
});

/** Administrators can do everything; everyone else needs one of the listed roles. */
export async function requireUser(roles?: Role[]) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (roles && user.role !== "admin" && !roles.includes(user.role)) redirect("/erp?denied=1");
  return user;
}
