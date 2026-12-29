"use client";

import { ArrowLeft, Menu, Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { can } from "@/lib/access";
import type { Role } from "@/lib/constants";
import type { MenuCounts } from "@/lib/menu-counts";
import { FindAnything } from "./find-anything";
import { locate, menuFor } from "./menu";
import { Notifications, type Notices } from "./notifications";
import { Sidebar } from "./sidebar";

const financialYear = () => {
  const now = new Date();
  const start = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}-${String(start + 1).slice(2)}`;
};

export function Shell({ user, counts, notices, children }: { user: { name: string; role: Role }; counts: MenuCounts; notices: Notices; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [desktop, setDesktop] = useState(true);
  useEffect(() => { setDrawer(false); }, [path]);
  useEffect(() => {
    setCollapsed(localStorage.getItem("ashop-menu-narrow") === "1");
    const wide = window.matchMedia("(min-width: 1024px)");
    const set = () => setDesktop(wide.matches);
    set();
    wide.addEventListener("change", set);
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", escape);
    return () => { wide.removeEventListener("change", set); window.removeEventListener("keydown", escape); };
  }, []);

  // Everyone sees each other's entries without reloading, as they did in the shared sheet.
  useEffect(() => {
    const timer = setInterval(() => {
      const typing = document.activeElement?.matches("input, select, textarea");
      if (document.visibilityState === "visible" && !typing) router.refresh();
    }, 30_000);
    return () => clearInterval(timer);
  }, [router]);

  const narrow = useCallback((on: boolean) => {
    setCollapsed(on);
    localStorage.setItem("ashop-menu-narrow", on ? "1" : "0");
  }, []);
  const expand = useCallback(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) narrow(false);
    else setDrawer(true);
  }, [narrow]);

  const menu = menuFor(user.role);
  const here = locate(menu, path);
  const rail = collapsed && desktop;

  return (
    <div className="erp min-h-screen pt-14">
      <header className={`fixed top-0 right-0 left-0 z-40 flex h-14 items-center gap-3 border-b border-slate-200/70 bg-white px-3 text-ink transition-[left] duration-200 ${rail ? "lg:left-[4.5rem]" : "lg:left-64"}`}>
        <button aria-label="Menu" onClick={() => (desktop ? narrow(!collapsed) : setDrawer(!drawer))} className="rounded-lg p-1.5 hover:bg-slate-100"><Menu size={20} /></button>
        <Link href="/erp" className="flex items-center gap-2 lg:hidden">
          <span className="denim rounded-xl p-1.5"><span className="block rounded bg-paper p-0.5"><Image src="/images/mark.png" alt="" width={24} height={24} className="size-5 object-contain" /></span></span>
          <strong className="hidden text-sm tracking-wide sm:block">Ashop ERP</strong>
        </Link>
        <FindAnything screens={menu.flatMap((e) => ("pages" in e ? e.pages : [e])).map((p) => ({ href: p.href, name: p.label }))} />
        <div className="ml-auto flex items-center gap-1.5 text-xs sm:gap-3">
          <Notifications notices={notices} />
          {can(user.role, "sale") && (
            <Link href="/erp/sale" className="flex items-center gap-1 grad-gold shine flex rounded-full px-4 py-2 font-extrabold"><Plus size={14} /> New Sale</Link>
          )}
          <span className="hidden rounded-full bg-slate-100 px-3 py-1.5 font-bold text-slate-500 xl:block" suppressHydrationWarning>{new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}</span>
          <span className="hidden rounded-full bg-slate-100 px-3 py-1.5 font-bold text-slate-500 sm:block">FY {financialYear()}</span>
        </div>
      </header>

      <Sidebar user={user} menu={menu} current={here} counts={counts} rail={rail} drawer={drawer} hidden={!desktop && !drawer} onClose={() => setDrawer(false)} onExpand={expand} />
      {drawer && <button aria-label="Close menu" className="fixed inset-0 z-[45] bg-black/40 lg:hidden" onClick={() => setDrawer(false)} />}

      <div className={`transition-[padding] duration-200 print:!pl-0 ${rail ? "lg:pl-[4.5rem]" : "lg:pl-64"}`}>
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center px-5 pt-3 text-xs text-slate-400 print:hidden">
          {path !== "/erp" && <button type="button" onClick={() => router.back()} className="mr-3 flex items-center gap-1 rounded-full bg-white px-3 py-1.5 font-extrabold text-ink shadow-sm hover:shadow"><ArrowLeft size={13} /> Back</button>}
          Ashop
          {here?.section && <><span className="mx-1">/</span>{here.section.label}</>}
          {here && <><span className="mx-1">/</span><Link href={here.page.href} className="font-bold text-ink">{here.page.label}</Link></>}
        </nav>
        <main className="p-3 sm:p-5">{children}</main>
      </div>
    </div>
  );
}
