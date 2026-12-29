/** The choices and rules an administrator can change, with what they are until changed. */
import { CATEGORIES, UNITS, stagesFor } from "./constants.ts";
import type { Store } from "./types.ts";

export const BASIC_LISTS = {
  units: { title: "Units", one: "unit", note: "How products and materials are counted.", start: [...UNITS] as string[] },
  rejectReasons: { title: "Reject reasons", one: "reason", note: "Quick choices when pieces are rejected in the factory.", start: ["Colour or shade", "Plating or finish", "Broken or bent", "Wrong size", "Print not clear"] },
  removeReasons: { title: "Reasons to take stock out", one: "reason", note: "Used when stock is used up or corrected downwards.", start: ["Issued to production", "Damaged or lost", "Stock count: remove"] },
  addReasons: { title: "Reasons to add stock", one: "reason", note: "Used when stock is corrected upwards.", start: ["Stock count: add"] },
} as const;
export type BasicList = keyof typeof BASIC_LISTS;

/** Production steps are one list for each product type. */
export const STEP_LISTS = CATEGORIES.map((c) => `steps:${c}`);

export function listOf(db: Store, key: string): string[] {
  const saved = db.lists?.[key];
  if (saved?.length) return saved;
  if (key.startsWith("steps:")) return stagesFor(key.slice(6));
  return [...BASIC_LISTS[key as BasicList].start];
}
