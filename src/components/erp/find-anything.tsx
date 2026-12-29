"use client";

import { ArrowRight, Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export type Screen = { href: string; name: string };
type Hit = { href: string; name: string; note?: string; kind: string };

/** One search for screens, customers, orders, bills and products. Ctrl K opens it from anywhere. */
export function FindAnything({ screens }: { screens: Screen[] }) {
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; hits: Hit[] }>({ q: "", hits: [] });
  const [at, setAt] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (open) { setQ(""); setAt(0); dialog.current?.showModal(); }
    else dialog.current?.close();
  }, [open]);

  const term = q.trim().toLowerCase();
  useEffect(() => {
    if (term.length < 2) return;
    const stop = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/find?q=${encodeURIComponent(term)}`, { signal: stop.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((hits: Hit[]) => setFound({ q: term, hits }))
        .catch(() => {});
    }, 180);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [term]);

  const matching = screens.filter((s) => !term || s.name.toLowerCase().includes(term)).slice(0, term ? 5 : 8).map((s) => ({ ...s, kind: "Screen" }));
  const hits: Hit[] = [...matching, ...(term.length >= 2 && found.q === term ? found.hits : [])];
  const go = (hit: Hit) => { setOpen(false); router.push(hit.href); };

  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="flex items-center gap-2 rounded-full bg-slate-100 p-2.5 text-sm text-slate-400 hover:bg-slate-200 md:w-full md:max-w-sm md:px-3.5">
        <Search size={15} /><span className="hidden md:block">Find anything</span><kbd className="ml-auto hidden rounded-md border border-slate-300 bg-white px-1.5 text-[0.65rem] font-bold md:block">Ctrl K</kbd>
      </button>
      <dialog ref={dialog} onClose={() => setOpen(false)} onClick={(e) => e.target === e.currentTarget && setOpen(false)} aria-label="Find anything"
        className="mx-auto mt-[10vh] w-[min(94vw,36rem)] overflow-hidden rounded-3xl bg-white p-0 text-ink shadow-2xl backdrop:bg-denim/65 open:animate-rise">
        <div className="flex items-center gap-3 border-b-2 border-mustard px-4">
          <Search size={18} className="text-slate-400" />
          <input value={q} autoFocus aria-label="Find anything" placeholder="Customer, order, bill, product or screen" className="w-full py-4 text-base outline-none"
            onChange={(e) => { setQ(e.target.value); setAt(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setAt((i) => Math.min(i + 1, hits.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setAt((i) => Math.max(i - 1, 0)); }
              if (e.key === "Enter" && hits[at]) { e.preventDefault(); go(hits[at]); }
            }} />
          <button type="button" onClick={() => setOpen(false)} aria-label="Close search" className="rounded-full p-1.5 hover:bg-slate-100"><X size={17} /></button>
        </div>
        <ul className="max-h-[55vh] overflow-y-auto p-2">
          {hits.map((h, i) => (
            <li key={`${h.kind}${h.href}`}>
              <button type="button" onMouseEnter={() => setAt(i)} onClick={() => go(h)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${i === at ? "bg-mustard-soft" : ""}`}>
                <span className="w-16 shrink-0 text-[0.65rem] font-extrabold tracking-wide text-slate-400 uppercase">{h.kind}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-extrabold">{h.name}</span>{h.note && <span className="block truncate text-xs text-slate-500">{h.note}</span>}</span>
                <ArrowRight size={14} className={i === at ? "text-ink" : "text-transparent"} />
              </button>
            </li>
          ))}
          {!hits.length && <li className="px-3 py-8 text-center text-sm text-slate-400">{found.q === term ? "Nothing found." : "Searching..."}</li>}
        </ul>
        <p className="border-t border-slate-100 px-4 py-2 text-[0.68rem] font-semibold text-slate-400">Arrow keys to move · Enter to open · Esc to close</p>
      </dialog>
    </>
  );
}
