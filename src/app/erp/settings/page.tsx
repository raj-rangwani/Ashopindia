import { Bell, Building2, CalendarClock } from "lucide-react";
import { saveSettings } from "@/app/erp/actions";
import { ActionForm } from "@/components/erp/action-form";
import { Box } from "@/components/erp/box";
import { PageHero } from "@/components/erp/page-hero";
import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/services";
import { read } from "@/lib/store";

export default async function CompanySettings() {
  await requireUser(ACCESS.settings);
  const s = getSettings(read());
  const field = (key: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <label className={`block ${props.className ?? ""}`}>
      <span className="label">{label}</span>
      <input name={key} defaultValue={s[key]} {...props} className="input !rounded-xl !py-2.5" />
      {hint && <span className="mt-1 block text-[0.7rem] text-slate-500">{hint}</span>}
    </label>
  );
  return (
    <div className="space-y-5">
      <PageHero eyebrow="Settings" title="Company Settings" photo="/images/buttons.jpg" stats={[]} />
      <div className="grid gap-5 xl:grid-cols-2">
        <Box title="Company details" note="Printed at the top of every bill" icon={Building2}>
          <ActionForm action={saveSettings} className="grid gap-3 sm:grid-cols-2">
            {field("company_name", "Company name")}
            {field("company_gstin", "Company GSTIN", { maxLength: 15 }, "With a GSTIN the bill is titled Tax Invoice")}
            {field("company_phone", "Phone")}
            {field("company_email", "Email", { type: "email" })}
            {field("company_address", "Address", { className: "sm:col-span-2" })}
            <label className="block sm:col-span-2">
              <span className="label">Note at the bottom of bills (optional)</span>
              <textarea name="bill_note" rows={3} maxLength={300} defaultValue={s.bill_note} placeholder="For example: Goods once sold are not taken back." className="input !rounded-xl" />
            </label>
            <button className="btn-gold sm:col-span-2">Save company details</button>
          </ActionForm>
        </Box>
        <div className="space-y-5">
          <Box title="Work rules" note="When the software warns you" icon={CalendarClock}>
            <ActionForm action={saveSettings} className="grid gap-3 sm:grid-cols-3">
              {field("delivery_days", "Delivery days for a new order", { type: "number", min: 1, max: 180, required: true })}
              {field("due_soon_days", "Warn this many days before delivery", { type: "number", min: 1, max: 30, required: true })}
              {field("purchase_wait_days", "Warn when material is late by (days)", { type: "number", min: 1, max: 60, required: true })}
              <button className="btn-gold sm:col-span-3">Save work rules</button>
            </ActionForm>
          </Box>
          <Box title="Notifications" note="Pop-ups while the software is open" icon={Bell}>
            <ActionForm action={saveSettings} className="flex flex-wrap items-end gap-3">
              <label className="min-w-56 flex-1">
                <span className="label">Show a pop-up when something new needs action</span>
                <select name="popup_alerts" defaultValue={s.popup_alerts} className="input !rounded-xl !py-2.5"><option value="on">Yes, show pop-ups</option><option value="off">No, only the bell</option></select>
              </label>
              <button className="btn-gold">Save</button>
            </ActionForm>
          </Box>
        </div>
      </div>
    </div>
  );
}
