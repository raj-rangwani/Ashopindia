"use client";

import { ChevronRight, LogOut, Search, Star, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { logout } from "@/app/erp/actions";
import { ROLE_NAMES, type Role } from "@/lib/constants";
import type { MenuCounts } from "@/lib/menu-counts";
import type { Entry, Page, Section } from "./menu";

const OPEN = "ashop-menu-open";
const PINS = "ashop-menu-pins";

type Props = {
  user: { name: string; role: Role };
  menu: Entry[];
  current?: { page: Page; section?: Section };
  counts: MenuCounts;
  /** Narrow strip of icons (desktop). */
  rail: boolean;
  /** Slid-in menu on a phone. */
  drawer: boolean;
  hidden: boolean;
  onClose: () => void;
  onExpand: () => void;
};

/** A saved list of text values; an unreadable one counts as none. */
function stored(key: string): string[] | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : null;
  } catch {
    return null;
  }
}

export function Sidebar({ user, menu, current, counts, rail, drawer, hidden, onClose, onExpand }: Props) {
  const router = useRouter();
  const active = current?.section?.id;
  const [open, setOpen] = useState<string[]>([active ?? "sales"]);
  const [pins, setPins] = useState<string[]>([]);
  const [term, setTerm] = useState("");
  const search = useRef<HTMLInputElement>(null);

  // Remember which groups were left open and which screens were pinned.
  useEffect(() => {
    const saved = stored(OPEN);
    if (saved) setOpen(active ? [...new Set([...saved, active])] : saved);
    setPins(stored(PINS) ?? []);
  }, []);
  // The group of the screen being shown is always open when you arrive on it.
  useEffect(() => {
    if (active) setOpen((o) => (o.includes(active) ? o : [...o, active]));
    setTerm("");
  }, [active, current?.page.href]);
  const show = (id: string, on: boolean) =>
    setOpen((o) => {
      const next = on ? [...new Set([...o, id])] : o.filter((x) => x !== id);
      localStorage.setItem(OPEN, JSON.stringify(next));
      return next;
    });
  const pin = (href: string) =>
    setPins((p) => {
      const next = p.includes(href) ? p.filter((x) => x !== href) : [...p, href];
      localStorage.setItem(PINS, JSON.stringify(next));
      return next;
    });

  const every = menu.flatMap((e) => ("pages" in e ? e.pages.map((page) => ({ page, section: e.label })) : [{ page: e, section: "" }]));
  const pinned = every.filter((e) => pins.includes(e.page.href)).map((e) => e.page);
  const wanted = term.trim().toLowerCase();
  const matches = wanted ? every.filter((e) => `${e.page.label} ${e.section}`.toLowerCase().includes(wanted)) : [];

  const count = (href: string, onGold: boolean) => {
    const c = counts[href];
    if (!c) return null;
    return (
      <span title={`${c.text}: ${c.count}`} className={`ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[0.65rem] font-extrabold ${onGold ? "bg-ink text-mustard" : c.alert ? "bg-rust text-white" : "bg-white/12 text-mustard"}`}>
        {c.count > 99 ? "99+" : c.count}
        <span className="sr-only">, {c.text}</span>
      </span>
    );
  };
  /** A dot on a closed group, so nothing waiting inside it goes unnoticed. */
  const dot = (section: Section) => {
    const waiting = section.pages.map((p) => counts[p.href]).filter(Boolean);
    return waiting.length ? <i className={`absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-denim ${waiting.some((c) => c.alert) ? "bg-rust" : "bg-mustard"}`} /> : null;
  };

  const row = (page: Page, note = "", lined = false) => {
    const on = current?.page.href === page.href;
    const kept = pins.includes(page.href);
    return (
      <li key={page.href} className="group/row relative flex items-center gap-0.5">
        {lined && on && <i className="absolute top-1/2 -left-[1.05rem] size-2 -translate-y-1/2 rounded-full bg-mustard ring-4 ring-mustard/20" />}
        <Link href={page.href} prefetch={false} aria-current={on ? "page" : undefined} onClick={(e) => e.currentTarget.blur()}
          className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[0.8125rem] transition-colors ${on ? "bg-gradient-to-r from-mustard to-[#e9bf2f] font-extrabold text-ink shadow-md shadow-black/20" : "font-semibold text-white/65 hover:bg-white/8 hover:text-white"}`}>
          <page.icon size={15} className={`shrink-0 ${on ? "text-ink" : "text-white/40"}`} />
          <span className="truncate">{page.label}{note && <span className="ml-1.5 text-[0.65rem] font-semibold opacity-60">{note}</span>}</span>
          {count(page.href, on)}
        </Link>
        <button type="button" onClick={() => pin(page.href)} aria-pressed={kept} aria-label={kept ? `Unpin ${page.label}` : `Pin ${page.label} to the top`} title={kept ? "Unpin" : "Pin to the top"}
          className={`flex shrink-0 justify-center overflow-hidden rounded-md py-1 focus-visible:w-5 ${kept ? "w-5 text-mustard" : "w-0 text-white/40 group-hover/row:w-5 hover:text-white [@media(hover:none)]:w-5"}`}>
          <Star size={13} fill={kept ? "currentColor" : "none"} />
        </button>
      </li>
    );
  };

  const tile = (on: boolean) => `relative flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors ${on ? "bg-mustard text-ink" : "bg-white/8 text-white/80"}`;

  const full = (entry: Entry) => {
    if (!("pages" in entry)) {
      const on = current?.page.href === entry.href;
      return (
        <Link key={entry.href} href={entry.href} prefetch={false} aria-current={on ? "page" : undefined}
          className={`flex items-center gap-3 rounded-2xl p-1.5 pr-3 text-sm font-bold transition-colors ${on ? "bg-white/10 text-white" : "text-white/75 hover:bg-white/8 hover:text-white"}`}>
          <span className={tile(on)}><entry.icon size={16} /></span>
          <span className="truncate">{entry.label}</span>
          {count(entry.href, false)}
        </Link>
      );
    }
    const expanded = open.includes(entry.id);
    const on = active === entry.id;
    return (
      <div key={entry.id} className={`rounded-2xl transition-colors ${expanded ? "bg-white/[0.04]" : ""}`}>
        <button type="button" aria-expanded={expanded} aria-controls={`menu-${entry.id}`} onClick={() => show(entry.id, !expanded)}
          className={`flex w-full items-center gap-3 rounded-2xl p-1.5 pr-3 text-left text-sm font-bold transition-colors hover:bg-white/8 ${on || expanded ? "text-white" : "text-white/75"}`}>
          <span className={tile(on)}><entry.icon size={16} />{!expanded && dot(entry)}</span>
          <span className="truncate">{entry.label}</span>
          <ChevronRight size={15} className={`ml-auto shrink-0 text-white/40 transition-transform duration-200 ${expanded ? "rotate-90" : ""}`} />
        </button>
        <div id={`menu-${entry.id}`} inert={!expanded} className={`grid transition-[grid-template-rows] duration-200 ${expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
          <div className="overflow-hidden">
            <ul className="mr-1.5 ml-[1.35rem] space-y-0.5 border-l border-white/15 py-1 pl-3">{entry.pages.map((p) => row(p, "", true))}</ul>
          </div>
        </div>
      </div>
    );
  };

  /** In the narrow strip each icon opens its sub-sections beside it. */
  const narrow = (entry: Entry) => {
    const section = "pages" in entry ? entry : undefined;
    const on = section ? active === section.id : current?.page.href === (entry as Page).href;
    const key = section ? section.id : (entry as Page).href;
    const look = `relative flex size-11 items-center justify-center rounded-xl ${on ? "bg-mustard text-ink" : "text-white/75 hover:bg-white/10"}`;
    return (
      <div key={key} className="group relative flex justify-center">
        {section ? (
          <button type="button" aria-label={section.label} onClick={(e) => { e.currentTarget.blur(); show(section.id, true); onExpand(); }} className={look}>
            <section.icon size={19} />{dot(section)}
          </button>
        ) : (
          <Link href={key} prefetch={false} aria-label={entry.label} onClick={(e) => e.currentTarget.blur()} className={look}><entry.icon size={19} /></Link>
        )}
        <div className="invisible absolute top-0 left-full z-10 pl-3 group-focus-within:visible group-hover:visible">
          <div className="denim w-60 rounded-2xl border border-white/10 p-2 text-white shadow-2xl">
            <p className="px-2.5 py-1.5 text-[0.65rem] font-extrabold tracking-[0.18em] text-mustard uppercase">{entry.label}</p>
            {section && <ul className="space-y-0.5">{section.pages.map((p) => row(p))}</ul>}
          </div>
        </div>
      </div>
    );
  };

  const heading = "px-2 pt-1 pb-1 text-[0.6rem] font-extrabold tracking-[0.18em] text-white/40 uppercase";

  return (
    <aside aria-label="Main menu" inert={hidden}
      className={`fixed inset-y-0 left-0 z-50 flex flex-col denim text-white transition-[width,translate] duration-200 lg:z-40 ${rail ? "w-[4.5rem]" : "w-64"} ${drawer ? "translate-x-0 shadow-2xl" : "-translate-x-full lg:translate-x-0"}`}>
      <div className={`flex h-14 shrink-0 items-center gap-2.5 border-b border-white/10 ${rail ? "justify-center" : "px-4"}`}>
        <Link href="/erp" aria-label="Ashop ERP home" className="rounded-xl bg-paper p-1.5"><Image src="/images/mark.png" alt="" width={24} height={24} className="size-5 object-contain" /></Link>
        {!rail && (
          <span className="leading-tight">
            <strong className="block text-sm tracking-wide">Ashop ERP</strong>
            <span className="text-[0.65rem] text-white/50">Accessories Shop</span>
          </span>
        )}
        {!rail && <button type="button" aria-label="Close menu" onClick={onClose} className="ml-auto rounded-lg p-1.5 hover:bg-white/10 lg:hidden"><X size={18} /></button>}
      </div>

      {!rail && (
        <form className="relative shrink-0 px-2.5 pt-2.5" onSubmit={(e) => { e.preventDefault(); if (matches[0]) { router.push(matches[0].page.href); setTerm(""); search.current?.blur(); } }}>
          <Search size={14} className="pointer-events-none absolute top-[1.35rem] left-5 text-white/40" />
          <input ref={search} value={term} onChange={(e) => setTerm(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setTerm("")} placeholder="Find a screen" aria-label="Find a screen"
            className="w-full rounded-xl border border-white/10 bg-white/8 py-2 pr-2 pl-8 text-xs font-semibold text-white outline-none placeholder:text-white/40 focus:border-mustard focus:bg-white/12" />
        </form>
      )}

      <nav className={`flex-1 space-y-1 p-2.5 ${rail ? "" : "overflow-y-auto [scrollbar-color:rgb(255_255_255/0.2)_transparent] [scrollbar-width:thin]"}`}>
        {rail ? menu.map(narrow) : wanted ? (
          <>
            <ul className="space-y-0.5">{matches.map((m) => row(m.page, m.section))}</ul>
            {!matches.length && <p className="px-2 py-4 text-center text-xs text-white/50">No screen by that name.</p>}
          </>
        ) : (
          <>
            {pinned.length > 0 && (
              <div className="mb-2 border-b border-white/10 pb-2">
                <p className={heading}>Pinned</p>
                <ul className="space-y-0.5">{pinned.map((p) => row(p))}</ul>
              </div>
            )}
            {menu.map(full)}
          </>
        )}
      </nav>

      <div className={`flex shrink-0 items-center gap-2.5 border-t border-white/10 p-3 ${rail ? "flex-col" : ""}`}>
        <span title={`${user.name}, ${ROLE_NAMES[user.role]}`} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mustard font-extrabold text-ink">{user.name.charAt(0)}</span>
        {!rail && (
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-sm font-extrabold">{user.name}</span>
            <span className="text-[0.68rem] text-white/50">{ROLE_NAMES[user.role]}</span>
          </span>
        )}
        <form action={logout}><button aria-label="Sign out" title="Sign out" className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white"><LogOut size={16} /></button></form>
      </div>
    </aside>
  );
}
