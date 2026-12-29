/** Small helpers the screens use to join records together. */
export const byId = <T extends { id: number }>(list: T[]) => new Map(list.map((x) => [x.id, x]));

/** Totals `value` per `key`, largest first. */
export function totalBy<T>(rows: T[], key: (row: T) => string, value: (row: T) => number) {
  const sums = new Map<string, number>();
  for (const row of rows) sums.set(key(row), (sums.get(key(row)) ?? 0) + value(row));
  return [...sums].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
}

export const orderValue = (o: { lines: { qty: number; rate: number }[] }) => o.lines.reduce((total, l) => total + l.qty * l.rate, 0);

export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
