import { computeTotals, type Line } from "./money.ts";
import { GST_STATES } from "./constants.ts";

export type TallySettings = Record<string, string>;
export type VoucherItem = Line & { name: string; unit: string; hsn: string };
export type Voucher = {
  type: "sales" | "purchase";
  ref: string; // our document number
  date: string; // YYYY-MM-DD
  party: { name: string; address: string; city: string; stateCode: string; gstin: string };
  items: VoucherItem[];
  narration: string;
};
export type Master = { type: "Unit" | "Group" | "Ledger" | "StockItem"; name: string; xml: string };

export const esc = (s: string) =>
  String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const amount = (paise: number) => (paise / 100).toFixed(2);
const interState = (v: Voucher, companyState: string) => v.party.stateCode !== companyState;

function taxLedgers(v: Voucher, companyState: string) {
  const t = computeTotals(v.items, interState(v, companyState));
  const side = v.type === "sales" ? "Output" : "Input";
  const ledgers = [
    ...[...t.cgst].map(([r, p]) => ({ name: `${side} CGST ${r}%`, paise: p })),
    ...[...t.sgst].map(([r, p]) => ({ name: `${side} SGST ${r}%`, paise: p })),
    ...[...t.igst].map(([r, p]) => ({ name: `${side} IGST ${r}%`, paise: p })),
  ];
  return { totals: t, ledgers };
}

/** Masters the voucher refers to, in creation order. The connector creates only the ones Tally lacks. */
export function mastersFor(v: Voucher, s: TallySettings, companyState: string): Master[] {
  const out: Master[] = [];
  const add = (type: Master["type"], name: string, body: string) =>
    out.push({ type, name, xml: `<${type.toUpperCase()} NAME="${esc(name)}" ACTION="Create">${body}</${type.toUpperCase()}>` });
  const ledger = (name: string, parent: string, extra = "") =>
    add("Ledger", name, `<NAME>${esc(name)}</NAME><PARENT>${esc(parent)}</PARENT>${extra}`);

  for (const unit of new Set(v.items.map((i) => i.unit))) {
    add("Unit", unit, `<NAME>${esc(unit)}</NAME><ISSIMPLEUNIT>Yes</ISSIMPLEUNIT>`);
  }
  for (const i of v.items) {
    add("StockItem", i.name, `<NAME>${esc(i.name)}</NAME><BASEUNITS>${esc(i.unit)}</BASEUNITS>`);
  }
  const sales = v.type === "sales";
  ledger(
    v.party.name,
    sales ? "Sundry Debtors" : "Sundry Creditors",
    `<ISBILLWISEON>Yes</ISBILLWISEON><ADDRESS.LIST TYPE="String"><ADDRESS>${esc([v.party.address, v.party.city].filter(Boolean).join(", "))}</ADDRESS></ADDRESS.LIST>` +
      `<LEDSTATENAME>${esc(GST_STATES[v.party.stateCode] ?? "")}</LEDSTATENAME><COUNTRYNAME>India</COUNTRYNAME>` +
      (v.party.gstin ? `<PARTYGSTIN>${esc(v.party.gstin)}</PARTYGSTIN>` : ""),
  );
  const { totals, ledgers } = taxLedgers(v, companyState);
  ledger(sales ? s.ledger_sales : s.ledger_purchase, sales ? "Sales Accounts" : "Purchase Accounts", "<AFFECTSSTOCK>Yes</AFFECTSSTOCK>");
  for (const t of ledgers) ledger(t.name, "Duties & Taxes");
  if (totals.roundOff !== 0) ledger(s.ledger_round_off, "Indirect Expenses");
  return out;
}

/**
 * Voucher entries are expressed as credit-positive paise; Tally marks a debit as
 * ISDEEMEDPOSITIVE=Yes with a negative amount. A purchase mirrors a sale.
 */
export function voucherXml(v: Voucher, s: TallySettings, companyState: string) {
  const { totals, ledgers } = taxLedgers(v, companyState);
  const sign = v.type === "sales" ? 1 : -1;
  const flag = (paise: number) => `<ISDEEMEDPOSITIVE>${paise < 0 ? "Yes" : "No"}</ISDEEMEDPOSITIVE>`;
  const entry = (name: string, paise: number, extra = "") =>
    `<LEDGERENTRIES.LIST><LEDGERNAME>${esc(name)}</LEDGERNAME>${flag(paise)}${extra}<AMOUNT>${amount(paise)}</AMOUNT></LEDGERENTRIES.LIST>`;

  const partyAmount = -sign * totals.total;
  const party = entry(
    v.party.name,
    partyAmount,
    `<ISPARTYLEDGER>Yes</ISPARTYLEDGER><BILLALLOCATIONS.LIST><NAME>${esc(v.ref)}</NAME><BILLTYPE>New Ref</BILLTYPE><AMOUNT>${amount(partyAmount)}</AMOUNT></BILLALLOCATIONS.LIST>`,
  );

  const inventory = v.items
    .map((item, i) => {
      const value = sign * totals.lines[i];
      const qty = ` ${item.qty} ${item.unit}`;
      const amt = `<AMOUNT>${amount(value)}</AMOUNT>`;
      return (
        `<ALLINVENTORYENTRIES.LIST><STOCKITEMNAME>${esc(item.name)}</STOCKITEMNAME>${flag(value)}` +
        `<RATE>${item.rate.toFixed(2)}/${esc(item.unit)}</RATE>${amt}<ACTUALQTY>${esc(qty)}</ACTUALQTY><BILLEDQTY>${esc(qty)}</BILLEDQTY>` +
        `<ACCOUNTINGALLOCATIONS.LIST><LEDGERNAME>${esc(v.type === "sales" ? s.ledger_sales : s.ledger_purchase)}</LEDGERNAME>${flag(value)}${amt}</ACCOUNTINGALLOCATIONS.LIST>` +
        `</ALLINVENTORYENTRIES.LIST>`
      );
    })
    .join("");

  const taxes = ledgers.map((t) => entry(t.name, sign * t.paise)).join("");
  const round = totals.roundOff !== 0 ? entry(s.ledger_round_off, sign * totals.roundOff) : "";
  const type = v.type === "sales" ? s.voucher_type_sales : s.voucher_type_purchase;

  // No VOUCHERNUMBER for sales: Tally issues the invoice number.
  return (
    `<VOUCHER VCHTYPE="${esc(type)}" ACTION="Create" OBJVIEW="Invoice Voucher View">` +
    `<DATE>${v.date.replaceAll("-", "")}</DATE><VOUCHERTYPENAME>${esc(type)}</VOUCHERTYPENAME>` +
    `<REFERENCE>${esc(v.ref)}</REFERENCE><NARRATION>${esc(v.narration)}</NARRATION>` +
    `<PARTYLEDGERNAME>${esc(v.party.name)}</PARTYLEDGERNAME><PERSISTEDVIEW>Invoice Voucher View</PERSISTEDVIEW><ISINVOICE>Yes</ISINVOICE>` +
    party + inventory + taxes + round +
    `</VOUCHER>`
  );
}

export function envelope(report: "Vouchers" | "All Masters", company: string, objects: string[]) {
  const vars = company ? `<STATICVARIABLES><SVCURRENTCOMPANY>${esc(company)}</SVCURRENTCOMPANY></STATICVARIABLES>` : "";
  return (
    `<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA>` +
    `<REQUESTDESC><REPORTNAME>${report}</REPORTNAME>${vars}</REQUESTDESC><REQUESTDATA>` +
    objects.map((o) => `<TALLYMESSAGE xmlns:UDF="TallyUDF">${o}</TALLYMESSAGE>`).join("") +
    `</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`
  );
}
