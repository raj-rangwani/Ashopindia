import type { Metadata } from "next";
import { Shell } from "@/components/erp/shell";
import { requireUser } from "@/lib/auth";
import { menuCounts } from "@/lib/menu-counts";
import { alerts } from "@/lib/overview";
import { getSettings } from "@/lib/services";
import { read } from "@/lib/store";

export const metadata: Metadata = { title: "Workspace", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ErpLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const db = read();
  const all = alerts(db, user);
  // The bell shows the most pressing; the Alerts screen has every one.
  const notices = { list: all.slice(0, 40), total: all.length, urgent: all.filter((a) => a.level === "urgent").length, popups: getSettings(db).popup_alerts !== "off" };
  return <Shell user={{ name: user.name, role: user.role }} counts={menuCounts(db, user)} notices={notices}>{children}</Shell>;
}
