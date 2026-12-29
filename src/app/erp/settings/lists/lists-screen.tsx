"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { saveList } from "@/app/erp/actions";
import { ActionForm } from "@/components/erp/action-form";
import { PageHero } from "@/components/erp/page-hero";

type List = { key: string; group: string; title: string; one: string; note: string; values: string[] };

export function ListsScreen({ lists }: { lists: List[] }) {
  const [key, setKey] = useState(lists[0].key);
  const list = lists.find((l) => l.key === key)!;
  return (
    <div className="space-y-5">
      <PageHero eyebrow="Settings" title="Lists and Production Steps" photo="/images/buttons.jpg" stats={[]} />
      <div className="grid gap-5 lg:grid-cols-[17rem_1fr]">
        <nav aria-label="Lists" className="panel h-fit space-y-4 rounded-3xl p-3">
          {[...new Set(lists.map((l) => l.group))].map((group) => (
            <div key={group}>
              <p className="px-2 pb-1 text-[0.65rem] font-extrabold tracking-[0.18em] text-slate-400 uppercase">{group}</p>
              {lists.filter((l) => l.group === group).map((l) => (
                <button key={l.key} type="button" aria-current={l.key === key || undefined} onClick={() => setKey(l.key)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-bold ${l.key === key ? "grad-navy" : "hover:bg-slate-100"}`}>
                  {l.title}<span className={`text-xs ${l.key === key ? "text-mustard" : "text-slate-400"}`}>{l.values.length}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        {/* Keyed by what is saved, so the editor starts again from the saved list after each save. */}
        <Editor key={`${list.key}|${list.values.join("|")}`} list={list} />
      </div>
    </div>
  );
}

function Editor({ list }: { list: List }) {
  const [rows, setRows] = useState(() => list.values.map((value, id) => ({ id, value })));
  const [next, setNext] = useState(list.values.length);
  const move = (i: number, by: number) => setRows((r) => { const copy = [...r]; [copy[i], copy[i + by]] = [copy[i + by], copy[i]]; return copy; });
  const small = "rounded-lg border border-slate-200 p-2 hover:border-ink disabled:opacity-30";
  return (
    <section className="panel rounded-3xl p-5">
      <h2 className="font-display text-2xl font-semibold">{list.title}</h2>
      <p className="mt-1 text-sm text-slate-500">{list.note}</p>
      <ActionForm action={saveList} className="mt-4 space-y-2">
        <input type="hidden" name="key" value={list.key} />
        {rows.map((row, i) => (
          <div key={row.id} className="flex items-center gap-2">
            <span className="grad-gold flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold">{i + 1}</span>
            <input name="value" value={row.value} maxLength={40} required aria-label={`${list.one} ${i + 1}`} className="input !rounded-xl !py-2"
              onChange={(e) => setRows((r) => r.map((x) => (x.id === row.id ? { ...x, value: e.target.value } : x)))} />
            <button type="button" className={small} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={14} /></button>
            <button type="button" className={small} disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={14} /></button>
            <button type="button" className={`${small} text-rust`} disabled={rows.length === 1} onClick={() => setRows((r) => r.filter((x) => x.id !== row.id))} aria-label={`Remove ${row.value}`}><Trash2 size={14} /></button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2 pt-2">
          <button type="button" className="b-ghost !rounded-xl !py-2.5" onClick={() => { setRows((r) => [...r, { id: next, value: "" }]); setNext(next + 1); }}><Plus size={14} /> Add {list.one}</button>
          <button className="btn-gold">Save list</button>
        </div>
      </ActionForm>
    </section>
  );
}
