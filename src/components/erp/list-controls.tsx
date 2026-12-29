"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

/** Filters live in the address: the server sends only the rows asked for, and Back returns to the same list. */
export function useUrlQuery<Q extends Record<string, string | number>>(query: Q) {
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const latest = useRef<Q>(query);
  useEffect(() => { if (!pending) latest.current = query; }, [query, pending]);
  /** Changes some filters and goes back to the first page unless a page is given. */
  const set = (changes: Partial<Q>) => {
    latest.current = { ...latest.current, page: 1, ...changes };
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(latest.current)) if (value && !(key === "page" && value === 1)) params.set(key, String(value));
    start(() => router.replace(params.size ? `${path}?${params}` : path, { scroll: false }));
  };
  return { set, pending };
}

/** Searches a moment after the typing stops. */
export function SearchBox({ value, onSearch, placeholder, label, big }: { value: string; onSearch: (term: string) => void; placeholder: string; label: string; big?: boolean }) {
  const [term, setTerm] = useState(value);
  const sent = useRef(value);
  const box = useRef<HTMLInputElement>(null);
  // Cleared or changed from outside, but never while being typed in.
  useEffect(() => {
    if (value !== sent.current && document.activeElement !== box.current) {
      sent.current = value;
      setTerm(value);
    }
  }, [value]);
  useEffect(() => {
    if (term === sent.current) return;
    const timer = setTimeout(() => {
      sent.current = term;
      onSearch(term);
    }, 300);
    return () => clearTimeout(timer);
  }, [term]);
  return (
    <label className={`relative min-w-56 flex-1 ${big ? "" : "lg:max-w-sm"}`}>
      <Search size={15} className="absolute top-1/2 left-4 -translate-y-1/2 text-slate-400" />
      <input ref={box} value={term} onChange={(e) => setTerm(e.target.value)} placeholder={placeholder} aria-label={label} className={`w-full border border-slate-200 bg-white pr-4 pl-10 outline-none focus:border-mustard ${big ? "h-full min-h-13 rounded-2xl text-base font-semibold focus:ring-3 focus:ring-mustard/20" : "rounded-full py-2.5 text-sm shadow-inner"}`} />
    </label>
  );
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  if (pages <= 1) return null;
  const go = (to: number) => {
    onPage(to);
    document.querySelector("[data-list]")?.scrollIntoView({ block: "start" });
  };
  const button = "panel lift flex items-center gap-1 !rounded-full px-4 py-2 text-sm font-extrabold disabled:pointer-events-none disabled:opacity-40";
  return (
    <div className="flex items-center justify-center gap-3 print:hidden">
      <button type="button" disabled={page <= 1} onClick={() => go(page - 1)} className={button}><ChevronLeft size={15} /> Previous</button>
      <span className="text-sm font-bold text-slate-500">Page {page} of {pages}</span>
      <button type="button" disabled={page >= pages} onClick={() => go(page + 1)} className={button}>Next <ChevronRight size={15} /></button>
    </div>
  );
}
