"use client";

import { Check, Pencil, UserPlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { saveParty } from "@/app/erp/actions";
import { GST_STATES } from "@/lib/constants";
import { ActionForm } from "./action-form";

export type CustomerDetails = { name: string; contact: string; phone: string; email: string; gstin: string; address: string; city: string; stateCode: string };

type Props = {
  kind?: "customer" | "supplier";
  customer?: CustomerDetails; // filled in to change a record, left out to add one
  onSaved?: (name: string) => void;
  className?: string;
  label: string;
  children: React.ReactNode;
};

/** A button that opens the window to add or change a customer or a supplier. */
export function CustomerWindow({ className, label, children, ...window }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label={label} title={label} onClick={() => setOpen(true)} className={className}>{children}</button>
      {open && <Window {...window} onClose={() => setOpen(false)} />}
    </>
  );
}

function Window({ kind = "customer", customer, onSaved, onClose }: Pick<Props, "kind" | "customer" | "onSaved"> & { onClose: () => void }) {
  const who = kind === "supplier" ? "Supplier" : "Customer";
  const dialog = useRef<HTMLDialogElement>(null);
  const first = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(customer?.name ?? "");
  useEffect(() => {
    dialog.current?.showModal();
    if (!customer) first.current?.focus();
  }, [customer]);

  const field = (key: "contact" | "phone" | "email" | "gstin" | "address" | "city", text: string, extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label><span className="label">{text}</span><input name={key} className="input !rounded-xl !py-2.5" defaultValue={customer?.[key]} maxLength={200} {...extra} /></label>
  );

  return (
    <dialog ref={dialog} aria-labelledby="customer-window" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
      className="m-auto w-[min(96vw,36rem)] overflow-hidden rounded-3xl bg-white p-0 text-left text-base font-normal text-ink shadow-2xl backdrop:bg-denim/60 open:animate-rise">
      <ActionForm action={saveParty} onOk={() => { onSaved?.(name.trim()); dialog.current?.close(); }} className="flex max-h-[90dvh] flex-col [&>p]:px-5 [&>p:not(:empty)]:pb-3">
        <input type="hidden" name="kind" value={kind} />
        {/* Lets the server refuse a name that exists, rather than overwrite that record. */}
        {!customer && <input type="hidden" name="isNew" value="1" />}
        <div className="grad-navy weave flex items-center gap-3 border-b-2 border-mustard px-5 py-3.5">
          <span className="grad-gold flex size-10 items-center justify-center rounded-2xl">{customer ? <Pencil size={18} /> : <UserPlus size={19} />}</span>
          <div className="mr-auto">
            <h2 id="customer-window" className="text-lg leading-tight font-extrabold">{customer ? `Edit ${who}` : `Add ${who}`}</h2>
            <p className="text-xs font-bold text-white/70">The name must match the ledger name in Tally</p>
          </div>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="rounded-full bg-white/10 p-2 hover:bg-white/25"><X size={18} /></button>
        </div>

        <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto px-5 py-4 sm:grid-cols-2">
          <label className="sm:col-span-2"><span className="label">{who} name</span>
            <input ref={first} name="name" className="input !rounded-xl !py-3 !text-base font-bold read-only:bg-slate-100" required maxLength={120} readOnly={!!customer} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          {field("phone", "Phone", { inputMode: "tel" })}
          {field("contact", "Contact person")}
          {field("city", "City")}
          <label><span className="label">State (decides the GST type)</span>
            <select name="state_code" className="input !rounded-xl !py-2.5" defaultValue={customer?.stateCode ?? "24"}>
              {Object.entries(GST_STATES).sort((a, b) => a[1].localeCompare(b[1])).map(([code, state]) => <option key={code} value={code}>{state}</option>)}
            </select>
          </label>
          {field("gstin", "GSTIN")}
          {field("email", "Email", { type: "email" })}
          <div className="sm:col-span-2">{field("address", "Address")}</div>
        </div>

        <div className="flex gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          <button type="button" onClick={() => dialog.current?.close()} className="rounded-full border border-slate-300 bg-white px-6 text-sm font-extrabold hover:border-ink">Cancel</button>
          <button className="btn-gold flex-1 !py-3.5"><Check size={17} /> {customer ? "Save Changes" : `Save ${who}`}</button>
        </div>
      </ActionForm>
    </dialog>
  );
}
