"use client";

/**
 * Columns, smooth curves and a doughnut. One scale per chart, a key whenever there is more than one
 * measure, and every value can be read by pointing at it, so nothing rests on colour alone.
 */
import { useState } from "react";
import { compactMoney, money, qty } from "@/lib/format";
import type { Format, Series, Slice } from "./viz";

const exact = (v: number, f: Format) => (f === "money" ? money(v) : qty(v));
const brief = (v: number, f: Format) =>
  f === "money" ? compactMoney(v) : v >= 1e5 ? `${qty(Math.round(v / 1e3) / 100)} L` : v >= 1e4 ? `${qty(Math.round(v / 100) / 10)}k` : qty(Math.round(v));

/** The next round number above, so the scale reads evenly. */
function ceiling(value: number) {
  const size = 10 ** Math.floor(Math.log10(Math.max(value, 4)));
  return [1, 2, 2.5, 4, 5, 8, 10].map((m) => m * size).find((top) => top >= value)!;
}

/** A curve through every point that never swings above or below its neighbours. */
function smooth(points: [number, number][]) {
  return points.reduce((d, [x, y], i) => {
    if (!i) return `M${x} ${y}`;
    const [px, py] = points[i - 1], mid = (px + x) / 2;
    return `${d} C${mid} ${py} ${mid} ${y} ${x} ${y}`;
  }, "");
}

export type Measure = Series & { as?: "column" | "line" | "dashed" };

/**
 * Columns and curves over time on one scale. With `stack`, the columns sit on one another.
 * Pointing at (or tapping) a date shows a card with every figure for it.
 */
export function Chart({ labels, series, format, height = "h-60", stack, average, values: showValues, highlightLast, extra }: {
  labels: string[]; series: Measure[]; format: Format; height?: string; stack?: boolean;
  /** Draws the average of this measure as a marked line. */
  average?: string;
  /** Writes the figure above each column, where there is room. */
  values?: boolean; highlightLast?: boolean;
  /** One more line for the card, about the date pointed at. */
  extra?: string[];
}) {
  const [at, setAt] = useState<number | null>(null);
  const n = labels.length;
  const columns = series.filter((s) => (s.as ?? "column") === "column");
  const curves = series.filter((s) => s.as === "line" || s.as === "dashed");
  const heights = labels.map((_, i) => (stack ? columns.reduce((a, s) => a + s.values[i], 0) : Math.max(0, ...columns.map((s) => s.values[i]))));
  const top = ceiling(Math.max(0, ...heights, ...curves.flatMap((s) => s.values)) * (showValues ? 1.12 : 1));
  const x = (i: number) => ((i + 0.5) / n) * 100;
  const y = (v: number) => 100 - (v / top) * 100;
  const every = Math.ceil(n / 8);
  const measure = series.find((s) => s.name === average);
  const busy = measure?.values.filter((v) => v > 0) ?? [];
  const mean = busy.length > 1 ? busy.reduce((a, v) => a + v, 0) / busy.length : 0;

  return (
    <div className="[print-color-adjust:exact]">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-slate-500">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1.5">
            {(s.as ?? "column") === "column"
              ? <i className="size-2.5 rounded-[3px]" style={{ background: s.color }} />
              : <i className="w-4 border-t-[3px]" style={{ borderColor: s.color, borderTopStyle: s.as === "dashed" ? "dashed" : "solid" }} />}
            {s.name}
          </span>
        ))}
        {mean > 0 && <span className="ml-auto flex items-center gap-1.5"><i className="w-4 border-t border-dashed border-ink/50" />Average {brief(mean, format)}</span>}
      </div>

      <div className="flex gap-2">
        <div className={`flex w-12 shrink-0 flex-col justify-between text-right text-[0.65rem] leading-none text-slate-400 ${height}`}>
          {[1, 0.75, 0.5, 0.25, 0].map((t) => <span key={t} className="-my-1">{brief(top * t, format)}</span>)}
        </div>
        <div className="min-w-0 flex-1">
          <div className={`relative ${height}`} onPointerLeave={() => setAt(null)}>
            {[0, 25, 50, 75].map((t) => <span key={t} className="absolute inset-x-0 border-t border-dashed border-slate-200" style={{ top: `${t}%` }} />)}
            <span className="absolute inset-x-0 bottom-0 border-t border-slate-300" />
            {at !== null && <span className="absolute inset-y-0 rounded-lg bg-mustard-soft/50" style={{ left: `${(at / n) * 100}%`, width: `${100 / n}%` }} />}

            <div className="absolute inset-0 flex">
              {labels.map((label, i) => {
                const gold = highlightLast && i === n - 1;
                return (
                  <div key={`${label}${i}`} className="flex min-w-0 flex-1 justify-center">
                    <div className={`flex h-full w-[72%] gap-0.5 ${stack ? "flex-col-reverse items-center" : "items-end justify-center"}`}>
                    {columns.map((s, k) => {
                      const v = s.values[i];
                      const upper = !stack || columns.slice(k + 1).every((o) => !o.values[i]);
                      return v > 0 ? (
                        <span key={s.name} className={`relative w-full max-w-12 transition-[filter] ${upper ? "rounded-t-md" : ""} ${at === i ? "brightness-110" : ""}`}
                          style={{ height: `${(v / top) * 100}%`, background: gold ? "linear-gradient(180deg,#eecb45,#bd9306)" : `linear-gradient(180deg, ${s.color}, color-mix(in srgb, ${s.color} 72%, #0e1729))` }}>
                          {showValues && n <= 8 && !stack && (
                            <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[0.68rem] font-extrabold whitespace-nowrap text-ink">{brief(v, format)}</span>
                          )}
                        </span>
                      ) : null;
                    })}
                    {!heights[i] && columns.length > 0 && <span className="h-0.5 w-full max-w-12 rounded-full bg-slate-200" />}
                    </div>
                  </div>
                );
              })}
            </div>

            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
              {curves.map((s) => {
                const d = smooth(s.values.map((v, i) => [x(i), y(v)]));
                return (
                  <g key={s.name}>
                    {s.as === "line" && !columns.length && <path d={`${d} L${x(n - 1)} 100 L${x(0)} 100 Z`} fill={s.color} opacity="0.14" />}
                    <path d={d} fill="none" stroke={s.color} strokeWidth={s.as === "dashed" ? 2 : 2.5} strokeDasharray={s.as === "dashed" ? "5 5" : undefined}
                      vectorEffect="non-scaling-stroke" strokeLinecap="round" />
                  </g>
                );
              })}
            </svg>
            {mean > 0 && <span className="absolute inset-x-0 border-t border-dashed border-ink/45" style={{ top: `${y(mean)}%` }} />}
            {curves.map((s) =>
              s.values.map((v, i) =>
                at === i || (n <= 14 && s.as === "line") || (at === null && i === n - 1) ? (
                  <span key={`${s.name}${i}`} className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white ${at === i ? "size-3.5 shadow-md" : "size-2.5"}`}
                    style={{ left: `${x(i)}%`, top: `${y(v)}%`, background: s.color }} />
                ) : null,
              ),
            )}

            <div className="absolute inset-0 flex">
              {labels.map((label, i) => (
                <button key={`${label}${i}`} type="button" className="h-full min-w-0 flex-1" onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} onClick={() => setAt(i)}
                  aria-label={`${label}: ${series.map((s) => `${s.name} ${exact(s.values[i], format)}`).join(", ")}`} />
              ))}
            </div>

            {at !== null && (
              <div role="status" className="pointer-events-none absolute top-0 z-10 min-w-44 rounded-2xl border border-mustard/60 bg-[#17233a] p-3 text-xs text-white shadow-2xl print:hidden"
                style={x(at) > 55 ? { right: `${100 - (at / n) * 100}%` } : { left: `${((at + 1) / n) * 100}%` }}>
                <p className="mb-1.5 font-extrabold text-mustard">{labels[at]}</p>
                {series.map((s) => (
                  <p key={s.name} className="flex items-center gap-2 py-0.5">
                    <i className="size-2 rounded-full ring-1 ring-white/50" style={{ background: s.color }} />
                    <span className="text-white/70">{s.name}</span>
                    <strong className="ml-auto pl-3 tabular-nums">{exact(s.values[at], format)}</strong>
                  </p>
                ))}
                {extra?.[at] && <p className="mt-1 border-t border-white/15 pt-1.5 font-bold text-white/80">{extra[at]}</p>}
              </div>
            )}
          </div>
          <div className="mt-2 flex text-[0.65rem] whitespace-nowrap text-slate-400">
            {labels.map((label, i) => (
              <span key={`${label}${i}`} className={`flex min-w-0 flex-1 justify-center ${i === at ? "font-extrabold text-ink" : ""}`}>
                {(n - 1 - i) % every === 0 ? label : ""}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** A thick doughnut with the parts listed beside it, each with its share as a bar. */
export function Donut({ data, format = "number", caption }: { data: Slice[]; format?: Format; caption: string }) {
  const [at, setAt] = useState<number | null>(null);
  const total = data.reduce((a, d) => a + d.value, 0);
  const share = (v: number) => (total ? (v / total) * 100 : 0);
  const picked = at === null ? null : data[at];
  const parts = data.filter((d) => d.value > 0).length;
  let offset = 0;
  if (!total) return <p className="py-10 text-center text-sm text-slate-400">Nothing in these dates.</p>;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-5 [print-color-adjust:exact]">
      <div className="relative size-52 shrink-0">
        <svg viewBox="0 0 42 42" className="size-full -rotate-90 drop-shadow-[0_8px_10px_rgb(23_35_58/0.18)]" aria-hidden>
          {data.map((d, i) => {
            const part = share(d.value);
            const length = Math.max(part - (parts > 1 ? 0.9 : 0), 0.01);
            const slice = d.value > 0 && (
              <circle key={d.label} cx="21" cy="21" r="15.915" fill="none" stroke={d.color} strokeWidth={at === i ? 9 : 7.4} opacity={at === null || at === i ? 1 : 0.45}
                strokeDasharray={`${length} ${100 - length}`} strokeDashoffset={-offset} onPointerEnter={() => setAt(i)} onPointerLeave={() => setAt(null)} className="transition-all" />
            );
            offset += part;
            return slice;
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-extrabold tabular-nums">{format === "money" ? compactMoney(picked?.value ?? total) : qty(picked?.value ?? total)}</span>
          <span className="max-w-28 text-[0.68rem] leading-tight font-bold text-slate-400">{picked?.label ?? caption}</span>
        </div>
      </div>
      <ul className="min-w-56 flex-1 space-y-1">
        {data.map((d, i) => (
          <li key={d.label} onPointerEnter={() => setAt(i)} onPointerLeave={() => setAt(null)} className={`rounded-xl px-3 py-1.5 transition ${at === i ? "bg-teal-soft" : ""}`}>
            <span className="flex items-center gap-2 text-sm">
              <i className="size-2.5 shrink-0 rounded-[3px]" style={{ background: d.color }} />
              <span className="truncate font-bold">{d.label}</span>
              <strong className="ml-auto pl-3 tabular-nums">{format === "money" ? compactMoney(d.value) : qty(d.value)}</strong>
              <span className="w-10 text-right text-xs font-extrabold text-slate-400 tabular-nums">{Math.round(share(d.value))}%</span>
            </span>
            <span className="mt-1 block h-1.5 rounded-full bg-slate-100"><span className="block h-full rounded-full" style={{ width: `${share(d.value)}%`, background: d.color }} /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One wide bar cut into its parts, with each part's figure in a tile below. */
export function SplitBar({ data, format = "number" }: { data: Slice[]; format?: Format }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  const share = (v: number) => (total ? Math.round((v / total) * 100) : 0);
  return (
    <div className="[print-color-adjust:exact]">
      <div className="flex h-9 gap-0.5 overflow-hidden rounded-xl bg-slate-100">
        {data.map((d) => d.value > 0 && (
          <span key={d.label} title={`${d.label}: ${exact(d.value, format)}`} className="flex min-w-1 items-center justify-center text-xs font-extrabold text-white" style={{ flexGrow: d.value, flexBasis: 0, background: d.color }}>
            {share(d.value) >= 10 && <span className="drop-shadow">{share(d.value)}%</span>}
          </span>
        ))}
      </div>
      <dl className={`mt-3 grid gap-2 ${data.length > 2 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2"}`}>
        {data.map((d) => (
          <div key={d.label} className="rounded-xl border border-slate-200 bg-white px-3 py-2">
            <dt className="flex items-center gap-1.5 text-[0.68rem] font-bold text-slate-500"><i className="size-2 shrink-0 rounded-full" style={{ background: d.color }} />{d.label}</dt>
            <dd className="text-lg font-extrabold tabular-nums">{format === "money" ? compactMoney(d.value) : qty(d.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** A ranking where the whole row fills up to its size, with its share of the total. */
export function Leaders({ data, format, empty = "Nothing in these dates.", tone = "navy" }: {
  data: { label: string; value: number; note?: string }[]; format: Format; empty?: string; tone?: "navy" | "rust";
}) {
  if (!data.length) return <p className="py-8 text-center text-sm text-slate-400">{empty}</p>;
  const best = Math.max(1, ...data.map((d) => d.value)), total = data.reduce((a, d) => a + d.value, 0) || 1;
  const fill = tone === "rust" ? "from-rust/10 to-rust/25" : "from-[#2c56b0]/10 to-[#2c56b0]/28";
  return (
    <ol className="space-y-2 [print-color-adjust:exact]">
      {data.map((d, i) => (
        <li key={d.label} title={`${d.label}: ${exact(d.value, format)}`} className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          <span className={`absolute inset-y-0 left-0 bg-gradient-to-r ${fill}`} style={{ width: `${(d.value / best) * 100}%` }}>
            <i className={`absolute inset-y-0 right-0 w-1 rounded-full ${tone === "rust" ? "bg-rust" : i === 0 ? "bg-mustard" : "bg-[#2c56b0]"}`} />
          </span>
          <span className="relative flex items-center gap-3 px-3 py-2.5">
            <span className={`flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${i === 0 ? "grad-gold" : "bg-white text-slate-500 shadow-sm"}`}>{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-extrabold">{d.label}</span>
              {d.note && <span className="block truncate text-[0.68rem] text-slate-500">{d.note}</span>}
            </span>
            <span className="text-right">
              <span className="block text-sm font-extrabold tabular-nums">{format === "money" ? compactMoney(d.value) : qty(d.value)}</span>
              <span className="block text-[0.65rem] font-bold text-slate-500">{Math.round((d.value / total) * 100)}%</span>
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
