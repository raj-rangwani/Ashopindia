"use server";

import { headers } from "next/headers";
import { nextId } from "@/lib/services";
import { mutate } from "@/lib/store";

export type EnquiryState = { ok?: boolean; error?: string };
const recent = new Map<string, number[]>();

export async function sendEnquiry(_: EnquiryState, fd: FormData): Promise<EnquiryState> {
  const get = (key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);
  if (get("website", 100)) return { ok: true }; // hidden field that only automated senders fill
  const name = get("name", 100), phone = get("phone", 30);
  if (!name || phone.replace(/\D/g, "").length < 8) return { error: "Please enter your name and a valid phone number." };

  const from = (await headers()).get("x-forwarded-for") ?? "local";
  const times = (recent.get(from) ?? []).filter((t) => t > Date.now() - 3600e3);
  if (times.length >= 5) return { error: "We have your messages. Please call us if it is urgent." };
  recent.set(from, [...times, Date.now()]);

  try {
    mutate((db) => {
      db.enquiries.push({
        id: nextId(db, "enquiry"), name, company: get("company", 120), phone, email: get("email", 120),
        interest: get("interest", 60), message: get("message", 2000), handled: false, at: new Date().toISOString(),
      });
    });
    return { ok: true };
  } catch (e) {
    console.error(e);
    return { error: "Your message could not be sent. Please call or email us." };
  }
}
