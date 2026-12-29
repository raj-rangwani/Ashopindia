"use client";

import { Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const LINKS = [["/website", "Home"], ["/about", "About"], ["/products", "Products"], ["/process", "Process"], ["/contact", "Contact"]];

export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const isActive = (href: string) => path.startsWith(href);
  return (
    <header className="sticky top-0 z-50 border-b border-black/8 bg-paper/92 backdrop-blur">
      <div className="wrap flex h-18 items-center justify-between gap-4">
        <Link href="/website" className="flex items-center gap-2.5">
          <Image src="/images/mark.png" alt="" width={44} height={44} className="size-10 object-contain" priority />
          <span className="leading-none">
            <span className="block font-display text-2xl font-semibold">Ashop</span>
            <span className="block text-[0.6rem] font-bold tracking-[0.28em] text-black/55 uppercase">Accessories Shop</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-8 md:flex">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined}
              className={`border-b-2 py-1 text-sm font-bold transition ${isActive(href) ? "border-mustard" : "border-transparent text-black/60 hover:text-ink"}`}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <Link href="/contact" className="btn-dark hidden !py-2.5 sm:inline-flex">Get a quote</Link>
          <button className="md:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        </div>
      </div>
      {open && (
        <nav className="wrap flex flex-col gap-1 border-t border-black/8 py-3 md:hidden">
          {LINKS.map(([href, label]) => <Link key={href} href={href} className={`rounded-lg px-3 py-2 font-bold ${isActive(href) ? "bg-sand" : ""}`}>{label}</Link>)}
          <Link href="/login" className="px-3 py-2 text-sm text-black/55">Staff login</Link>
        </nav>
      )}
    </header>
  );
}
