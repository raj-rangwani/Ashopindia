/** A stand-in for TallyPrime's HTTP server, for testing the connector on a computer without Tally. */
import { createServer } from "node:http";

const masters = { LEDGER: new Set(["Cash"]), STOCKITEM: new Set(), UNIT: new Set() };
const vouchers = new Map();
let next = 1000;

const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const response = (o) => `<RESPONSE>${Object.entries(o).map(([k, v]) => `<${k}>${v}</${k}>`).join("")}</RESPONSE>`;

function handle(xml) {
  if (xml.includes("<TALLYREQUEST>Export</TALLYREQUEST>")) {
    const type = xml.match(/<TYPE>(Ledger|StockItem|Unit|Voucher)<\/TYPE>/)?.[1];
    if (type === "Voucher") {
      const number = vouchers.get(Number(xml.match(/\$MasterId = (\d+)/)?.[1]));
      return `<ENVELOPE><COLLECTION><VOUCHER><VOUCHERNUMBER>${number ?? ""}</VOUCHERNUMBER></VOUCHER></COLLECTION></ENVELOPE>`;
    }
    const tag = type.toUpperCase();
    return `<ENVELOPE><COLLECTION>${[...masters[tag]].map((n) => `<${tag} NAME="${n}"></${tag}>`).join("")}</COLLECTION></ENVELOPE>`;
  }
  if (xml.includes("<REPORTNAME>All Masters</REPORTNAME>")) {
    let created = 0;
    for (const [, tag, name] of xml.matchAll(/<(LEDGER|STOCKITEM|UNIT) NAME="([^"]*)" ACTION="Create">/g)) {
      masters[tag].add(name);
      created++;
    }
    return response({ CREATED: created, ALTERED: 0, ERRORS: 0 });
  }
  for (const [, name] of xml.matchAll(/<LEDGERNAME>([^<]*)<\/LEDGERNAME>/g)) {
    if (!masters.LEDGER.has(name)) return response({ CREATED: 0, ERRORS: 1, LINEERROR: `Ledger '${unesc(name)}' does not exist!` });
  }
  const flat = xml.replace(/<(BILLALLOCATIONS|ACCOUNTINGALLOCATIONS)\.LIST>.*?<\/\1\.LIST>/g, "");
  const sum = [...flat.matchAll(/<AMOUNT>(-?[\d.]+)<\/AMOUNT>/g)].reduce((a, m) => a + Math.round(Number(m[1]) * 100), 0);
  if (sum !== 0) return response({ CREATED: 0, ERRORS: 1, LINEERROR: "Voucher totals do not match!" });
  const id = ++next;
  vouchers.set(id, String(id - 1000 + 500));
  return response({ CREATED: 1, ALTERED: 0, LASTVCHID: id, ERRORS: 0 });
}

const port = Number(process.env.PORT || 9000);
createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    res.setHeader("Content-Type", "text/xml");
    res.end(req.method === "GET" ? "<RESPONSE>TallyPrime Server is Running</RESPONSE>" : handle(body));
  });
}).listen(port, "127.0.0.1", () => console.log(`Tally simulator on http://localhost:${port}`));
