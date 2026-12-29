import { FileUp, Plug } from "lucide-react";
import { importCsv, saveSettings } from "@/app/erp/actions";
import { ActionForm } from "@/components/erp/action-form";
import { Box } from "@/components/erp/box";
import { PageHero } from "@/components/erp/page-hero";
import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/services";
import { read } from "@/lib/store";

const LABELS: Record<string, string> = {
  tally_company: "Company name exactly as in Tally (blank = the company open in Tally)",
  voucher_type_sales: "Sales voucher type",
  voucher_type_purchase: "Purchase voucher type",
  ledger_sales: "Sales ledger",
  ledger_purchase: "Purchase ledger",
  ledger_round_off: "Round off ledger",
};

export default async function TallySettings() {
  await requireUser(ACCESS.settings);
  const settings = getSettings(read());
  return (
    <div className="space-y-5">
      <PageHero eyebrow="Settings" title="Tally and Import" photo="/images/buttons.jpg" stats={[]} />
      <div className="grid gap-5 xl:grid-cols-2">
        <Box title="Tally names" note="Must be spelled exactly as in Tally" icon={Plug}>
          <ActionForm action={saveSettings} className="grid gap-3 sm:grid-cols-2">
            {Object.entries(LABELS).map(([key, label]) => (
              <label key={key} className={key === "tally_company" ? "sm:col-span-2" : ""}>
                <span className="label">{label}</span><input name={key} className="input !rounded-xl !py-2.5" defaultValue={settings[key]} />
              </label>
            ))}
            <button className="btn-gold sm:col-span-2">Save Tally settings</button>
          </ActionForm>
        </Box>
        <Box title="Import from Google Sheets" note="File, Download, Comma separated values" icon={FileUp}>
          <p className="mb-3 text-sm text-slate-600">The first row must have these column names:</p>
          <ul className="mb-4 space-y-1 text-xs">
            <li><strong>Customers and suppliers:</strong> name, contact, phone, email, address, city, state_code, gstin</li>
            <li><strong>Items:</strong> sku, name, kind (finished or raw), category, unit, hsn, gst_rate, sale_price, purchase_price, reorder_level, store_stock, showroom_stock</li>
          </ul>
          <ActionForm action={importCsv} resetOnOk className="flex flex-col gap-3">
            <select name="type" className="input !rounded-xl !py-2.5" aria-label="What the file contains"><option value="customer">Customers</option><option value="supplier">Suppliers</option><option value="items">Items with opening stock</option></select>
            <input type="file" name="file" accept=".csv,text/csv" className="input !rounded-xl" required aria-label="CSV file" />
            <button className="btn-gold self-start">Import</button>
          </ActionForm>
        </Box>
      </div>
    </div>
  );
}
