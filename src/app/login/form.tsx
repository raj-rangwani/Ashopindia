"use client";

import { ArrowRight, Briefcase, ShieldCheck, UserRound } from "lucide-react";
import { useRef, useState } from "react";
import { login } from "@/app/erp/actions";
import { ActionForm } from "@/components/erp/action-form";

const PROFILES = [
  { role: "admin", label: "Admin", note: "Full control and users", email: "admin@ashopindia.com", icon: ShieldCheck },
  { role: "manager", label: "Manager", note: "Operations and accounts", email: "manager@ashopindia.com", icon: Briefcase },
  { role: "sales", label: "Sales Team", note: "Orders and sales entry", email: "sales@ashopindia.com", icon: UserRound },
];

export function LoginForm() {
  const [email, setEmail] = useState(PROFILES[0].email);
  const password = useRef<HTMLInputElement>(null);
  return (
    <ActionForm action={login} className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Profile" className="grid grid-cols-3 gap-2.5">
        {PROFILES.map(({ role, label, note, email: value, icon: Icon }) => {
          const on = email === value;
          return (
            <button key={role} type="button" role="radio" aria-checked={on} onClick={() => { setEmail(value); password.current?.focus(); }}
              className={`rounded-2xl border p-3 text-center transition ${on ? "border-mustard bg-mustard/15 shadow-lg shadow-mustard/10" : "border-white/15 bg-white/5 hover:border-white/40"}`}>
              <span className={`mx-auto mb-2 flex size-11 items-center justify-center rounded-full transition ${on ? "bg-mustard text-ink" : "bg-white/10"}`}><Icon size={20} /></span>
              <span className="block text-sm font-extrabold">{label}</span>
              <span className="mt-0.5 block text-[0.65rem] leading-tight text-white/55">{note}</span>
            </button>
          );
        })}
      </div>
      <label className="block">
        <span className="mb-1 block text-xs font-bold text-white/60">Email</span>
        <input className="input !rounded-xl !border-white/15 !bg-white/10 !py-2.5 !text-white" type="email" name="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-bold text-white/60">Password</span>
        <input ref={password} className="input !rounded-xl !border-white/15 !bg-white/10 !py-2.5 !text-white" type="password" name="password" autoComplete="current-password" required />
      </label>
      <button className="btn-gold w-full">Sign in <ArrowRight size={16} /></button>
    </ActionForm>
  );
}
