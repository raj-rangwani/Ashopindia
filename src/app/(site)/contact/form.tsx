"use client";

import { useSearchParams } from "next/navigation";
import { startTransition, useActionState } from "react";
import { RANGES } from "@/content/catalog";
import { sendEnquiry } from "./actions";

export function EnquiryForm() {
  const [state, dispatch, pending] = useActionState(sendEnquiry, {});
  const interest = useSearchParams().get("interest") ?? "";
  if (state.ok) {
    return (
      <div className="rounded-3xl bg-teal p-10 text-paper" role="status">
        <h2 className="font-display text-3xl font-semibold">Thank you.</h2>
        <p className="mt-2">Your enquiry has reached our team. We will call you back.</p>
      </div>
    );
  }
  const input = "input !rounded-xl !py-3";
  return (
    <form method="post" className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => dispatch(data)); }}>
      <label><span className="label">Your name</span><input name="name" className={input} required autoComplete="name" /></label>
      <label><span className="label">Company</span><input name="company" className={input} autoComplete="organization" /></label>
      <label><span className="label">Phone</span><input name="phone" type="tel" className={input} required autoComplete="tel" /></label>
      <label><span className="label">Email</span><input name="email" type="email" className={input} autoComplete="email" /></label>
      <label className="sm:col-span-2"><span className="label">Interested in</span>
        <select name="interest" key={interest} defaultValue={interest} className={input}>
          <option value="">Several products</option>
          {RANGES.map((r) => <option key={r.slug}>{r.name}</option>)}
        </select>
      </label>
      <label className="sm:col-span-2"><span className="label">Requirement</span><textarea name="message" rows={4} className={input} placeholder="Quantity, finish, delivery date" /></label>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {state.error && <p className="text-sm font-bold text-rust sm:col-span-2" role="alert">{state.error}</p>}
      <button className="btn-dark sm:col-span-2" disabled={pending}>{pending ? "Sending..." : "Send enquiry"}</button>
    </form>
  );
}
