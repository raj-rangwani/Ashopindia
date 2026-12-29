const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const num = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

export const money = (rupees: number) => inr.format(rupees);
export const qty = (n: number) => num.format(n);

/** "₹4.2 L" style figures for dashboard tiles. */
export function compactMoney(n: number) {
  if (n >= 1e7) return `₹${num.format(Math.round(n / 1e5) / 100)} Cr`;
  if (n >= 1e5) return `₹${num.format(Math.round(n / 1e3) / 100)} L`;
  return `₹${num.format(Math.round(n))}`;
}

/** Calendar date in India, as YYYY-MM-DD. */
export const today = (offsetDays = 0) => new Date(Date.now() + 5.5 * 3600e3 + offsetDays * 864e5).toISOString().slice(0, 10);

export function day(d: string | null | undefined) {
  if (!d) return "-";
  return new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

const moment = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
/** A saved date and time, shown in Indian time. */
export const when = (iso: string | null) => (iso ? moment.format(new Date(iso)) : "-");

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
function words(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim();
  for (const [size, name] of [[1e7, "Crore"], [1e5, "Lakh"], [1e3, "Thousand"], [100, "Hundred"]] as const) {
    if (n >= size) return `${words(Math.floor(n / size))} ${name} ${words(n % size)}`.trim();
  }
  return "";
}
/** The amount written out the way Indian bills do, in lakh and crore. */
export function inWords(amount: number) {
  const total = Math.round(amount * 100);
  const rupees = Math.floor(total / 100), paise = total % 100;
  return `Rupees ${words(rupees) || "Zero"}${paise ? ` and ${words(paise)} Paise` : ""} Only`;
}
