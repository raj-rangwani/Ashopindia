import { Download, Upload } from "lucide-react";
import { Box } from "@/components/erp/box";
import { PageHero } from "@/components/erp/page-hero";
import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { read } from "@/lib/store";
import { Restore } from "./restore";

export default async function Backup() {
  await requireUser(ACCESS.settings);
  const db = read();
  return (
    <div className="space-y-5">
      <PageHero eyebrow="Settings" title="Backup and Restore" photo="/images/buttons.jpg"
        stats={[{ label: "Orders", value: db.orders.length }, { label: "Bills", value: db.invoices.length }, { label: "Customers and suppliers", value: db.parties.length }]} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Box title="Download all data" note="Keep a copy somewhere safe" icon={Download}>
          <p className="mb-4 text-sm text-slate-600">One file with orders, bills, stock, purchases, customers, settings and the activity log. Passwords are not included, and uploaded product photos are not part of the file.</p>
          <a href="/api/backup" download className="btn-gold"><Download size={16} /> Download backup</a>
        </Box>
        <Box title="Restore from a backup" note="Replaces the data that is here now" icon={Upload}>
          <Restore />
        </Box>
      </div>
    </div>
  );
}
