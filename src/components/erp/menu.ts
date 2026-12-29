import {
  ArrowLeftRight, BarChart3, Bell, Boxes, Building2, CalendarCheck, ClipboardList, Factory, History, LayoutDashboard, Mail, Package, PackagePlus,
  ReceiptText, ScrollText, Settings, ShoppingCart, Truck, Users, DatabaseBackup, FileClock, ListChecks, Plug, SlidersHorizontal, UserCog,
} from "lucide-react";
import { can, type ACCESS } from "@/lib/access";
import type { Role } from "@/lib/constants";

type Icon = typeof Boxes;
/** `mine` is the name the sales team sees, because they see only their own records. */
export type Page = { href: string; label: string; mine?: string; area: keyof typeof ACCESS; icon: Icon };
export type Section = { id: string; label: string; icon: Icon; pages: Page[] };
export type Entry = Page | Section;

const MENU: Entry[] = [
  { href: "/erp", label: "Dashboard", area: "dashboard", icon: LayoutDashboard },
  { id: "sales", label: "Sales and Orders", icon: ShoppingCart, pages: [
    { href: "/erp/sale", label: "New Sale", area: "sale", icon: ShoppingCart },
    { href: "/erp/history", label: "Sales History", area: "sale", icon: History },
    { href: "/erp/orders", label: "Customer Orders", mine: "My Orders", area: "orders", icon: ClipboardList },
    { href: "/erp/customers", label: "Customers", mine: "My Customers", area: "parties", icon: Users },
    { href: "/erp/enquiries", label: "Website Enquiries", area: "enquiries", icon: Mail },
  ] },
  { href: "/erp/production", label: "Update Production", area: "production", icon: Factory },
  { id: "stock", label: "Stock", icon: Boxes, pages: [
    { href: "/erp/inventory", label: "Stock in Hand", area: "inventory", icon: Boxes },
    { href: "/erp/stock-history", label: "Stock History", area: "stockHistory", icon: ArrowLeftRight },
    { href: "/erp/items", label: "Products and Prices", area: "items", icon: Package },
  ] },
  { id: "purchase", label: "Purchase", icon: Truck, pages: [
    { href: "/erp/purchases/new", label: "Buy Material", area: "purchases", icon: PackagePlus },
    { href: "/erp/purchases", label: "Purchase List", area: "purchases", icon: ScrollText },
    { href: "/erp/suppliers", label: "Suppliers", area: "purchases", icon: Building2 },
  ] },
  { href: "/erp/billing", label: "Bills and Tally", area: "billing", icon: ReceiptText },
  { id: "reports", label: "Reports", icon: BarChart3, pages: [
    { href: "/erp/reports", label: "Reports and Charts", area: "reports", icon: BarChart3 },
    { href: "/erp/daily", label: "Daily Report", area: "daily", icon: CalendarCheck },
    { href: "/erp/alerts", label: "Alerts", area: "alerts", icon: Bell },
  ] },
  { id: "settings", label: "Settings", icon: Settings, pages: [
    { href: "/erp/settings", label: "Company Settings", area: "settings", icon: SlidersHorizontal },
    { href: "/erp/settings/users", label: "Users and Access", area: "settings", icon: UserCog },
    { href: "/erp/settings/lists", label: "Lists and Steps", area: "settings", icon: ListChecks },
    { href: "/erp/settings/activity", label: "Activity Log", area: "settings", icon: FileClock },
    { href: "/erp/settings/tally", label: "Tally and Import", area: "settings", icon: Plug },
    { href: "/erp/settings/backup", label: "Backup", area: "settings", icon: DatabaseBackup },
  ] },
];

/** The menu a role sees. A group left with a single screen becomes a plain link. */
export function menuFor(role: Role): Entry[] {
  const named = (p: Page): Page => (role === "sales" && p.mine ? { ...p, label: p.mine } : p);
  return MENU.flatMap((entry): Entry[] => {
    if (!("pages" in entry)) return can(role, entry.area) ? [entry] : [];
    const pages = entry.pages.filter((p) => can(role, p.area)).map(named);
    return pages.length > 1 ? [{ ...entry, pages }] : pages;
  });
}

/** The screen being shown: the menu address that matches the most of the current one. */
export function locate(menu: Entry[], path: string) {
  let found: { page: Page; section?: Section } | undefined;
  for (const entry of menu) {
    for (const page of "pages" in entry ? entry.pages : [entry]) {
      const hit = path === page.href || (page.href !== "/erp" && path.startsWith(`${page.href}/`));
      if (hit && (!found || page.href.length > found.page.href.length)) found = { page, section: "pages" in entry ? entry : undefined };
    }
  }
  return found;
}
