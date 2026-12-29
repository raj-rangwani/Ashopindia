"use client";

import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Printer, Search } from "lucide-react";
import { Children, isValidElement, useState } from "react";

const PAGE = 25;

/** The visible text of a cell, used for searching and sorting. */
function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join(" ");
  if (isValidElement<{ children?: React.ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

function sortValue(text: string): number | string {
  const plain = text.replace(/[₹,%+\s]/g, "");
  if (/^-?\d+(\.\d+)?/.test(plain) && !/[A-Za-z]{3}\s?\d{4}/.test(text)) return parseFloat(plain);
  const date = text.match(/\d{2} [A-Za-z]+ \d{4}/);
  return date ? Date.parse(date[0].replace("Sept", "Sep")) : text.toLowerCase();
}

/** ERP data grid: search, sort by any column, paging and print. Rows are ordinary <tr> elements. */
export function Grid({ head, numeric, children }: { head: string[]; numeric: number[]; children: React.ReactNode }) {
  const [term, setTerm] = useState("");
  const [sort, setSort] = useState<{ col: number; dir: 1 | -1 } | null>(null);
  const [page, setPage] = useState(0);

  const rows = Children.toArray(children).filter(isValidElement<{ children?: React.ReactNode }>);
  const cells = (row: (typeof rows)[number]) => Children.toArray(row.props.children).map(textOf);
  let shown = term ? rows.filter((r) => cells(r).join(" ").toLowerCase().includes(term.toLowerCase())) : rows;
  if (sort) {
    shown = [...shown].sort((a, b) => {
      const x = sortValue(cells(a)[sort.col] ?? ""), y = sortValue(cells(b)[sort.col] ?? "");
      return sort.dir * (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y)));
    });
  }
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const current = Math.min(page, pages - 1);
  const tools = rows.length > 8;

  return (
    <div>
      {tools && (
        <div className="no-print mb-2 flex items-center justify-between gap-2">
          <label className="relative w-full max-w-64">
            <Search size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400" />
            <input className="input !pl-8" placeholder="Search in this list" aria-label="Search in this list" value={term} onChange={(e) => { setTerm(e.target.value); setPage(0); }} />
          </label>
          <button type="button" className="b-ghost" onClick={() => window.print()}><Printer size={14} /> Print</button>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              {head.map((h, i) => (
                <th key={i} className={numeric.includes(i) ? "!text-right" : ""} aria-sort={sort?.col === i ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
                  {h && (
                    <button type="button" className="inline-flex items-center gap-1" onClick={() => setSort({ col: i, dir: sort?.col === i && sort.dir === 1 ? -1 : 1 })}>
                      {h}
                      {sort?.col === i && (sort.dir === 1 ? <ChevronUp size={12} /> : <ChevronDown size={12} />)}
                    </button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{shown.slice(current * PAGE, (current + 1) * PAGE)}</tbody>
        </table>
      </div>
      {tools && (
        <div className="no-print mt-2 flex items-center justify-between text-xs text-slate-500">
          <span>{shown.length ? `${current * PAGE + 1} to ${Math.min((current + 1) * PAGE, shown.length)} of ${shown.length}` : "No matching records"}</span>
          {pages > 1 && (
            <span className="flex items-center gap-2">
              <button type="button" className="b-ghost" aria-label="Previous page" disabled={current === 0} onClick={() => setPage(current - 1)}><ChevronLeft size={14} /></button>
              Page {current + 1} of {pages}
              <button type="button" className="b-ghost" aria-label="Next page" disabled={current === pages - 1} onClick={() => setPage(current + 1)}><ChevronRight size={14} /></button>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
