/** All arithmetic on amounts is done in whole paise so totals always balance in Tally. */
export const toPaise = (rupees: number) => Math.round(rupees * 100);

export type Line = { qty: number; rate: number; gstRate: number };

export type Totals = {
  lines: number[]; // taxable value per line, paise
  taxable: number;
  cgst: Map<number, number>; // half-rate -> paise
  sgst: Map<number, number>;
  igst: Map<number, number>; // full rate -> paise
  tax: number;
  roundOff: number;
  total: number; // rounded to the rupee
};

export function computeTotals(lines: Line[], interState: boolean): Totals {
  const values = lines.map((l) => toPaise(l.qty * l.rate));
  const taxable = values.reduce((a, b) => a + b, 0);
  const byRate = new Map<number, number>();
  lines.forEach((l, i) => byRate.set(l.gstRate, (byRate.get(l.gstRate) ?? 0) + values[i]));

  const cgst = new Map<number, number>();
  const sgst = new Map<number, number>();
  const igst = new Map<number, number>();
  let tax = 0;
  for (const [rate, value] of byRate) {
    if (rate === 0) continue;
    if (interState) {
      const t = Math.round((value * rate) / 100);
      igst.set(rate, t);
      tax += t;
    } else {
      const half = Math.round((value * rate) / 200);
      cgst.set(rate / 2, half);
      sgst.set(rate / 2, half);
      tax += half * 2;
    }
  }
  const exact = taxable + tax;
  const total = Math.round(exact / 100) * 100;
  return { lines: values, taxable, cgst, sgst, igst, tax, roundOff: total - exact, total };
}
