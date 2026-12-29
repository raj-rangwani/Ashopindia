/**
 * Ashop Tally Connector. Runs on the computer where TallyPrime is open.
 * It collects queued vouchers from the Ashop app, posts them to Tally and reports the invoice number back.
 * Needs Node.js 22 or later, no other installation.
 */
import { existsSync, readFileSync } from "node:fs";

const file = new URL("./config.json", import.meta.url);
const config = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
const APP = (process.env.ASHOP_URL || config.appUrl || "http://localhost:3000").replace(/\/$/, "");
const KEY = process.env.TALLY_CONNECTOR_KEY || config.key;
const TALLY = process.env.TALLY_URL || config.tallyUrl || "http://localhost:9000";
const EVERY = Number(process.env.POLL_SECONDS || config.pollSeconds || 5) * 1000;
if (!KEY) {
  console.error("Set the connector key in tally-connector/config.json (see config.example.json).");
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toLocaleTimeString("en-IN"), ...a);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const tag = (xml, name) => xml.match(new RegExp(`<${name}[^>]*>([^<]*)</${name}>`))?.[1]?.trim();

async function app(path, body) {
  const res = await fetch(APP + path, {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Ashop app replied ${res.status}${res.status === 401 ? " (check the connector key)" : ""}`);
  return res.json();
}

async function tally(xml) {
  const res = await fetch(TALLY, { method: "POST", headers: { "Content-Type": "text/xml;charset=utf-8" }, body: xml, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`Tally replied ${res.status}`);
  return res.text();
}

const tallyUp = () => fetch(TALLY, { signal: AbortSignal.timeout(4000) }).then(() => true, () => false);

const company = (name) => (name ? `<SVCURRENTCOMPANY>${esc(name)}</SVCURRENTCOMPANY>` : "");

function collection(co, type, fetchList, filter = "") {
  return (
    `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>AshopList</ID></HEADER><BODY><DESC>` +
    `<STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>${company(co)}</STATICVARIABLES><TDL><TDLMESSAGE>` +
    `<COLLECTION NAME="AshopList" ISMODIFY="No"><TYPE>${type}</TYPE><FETCH>${fetchList}</FETCH>${filter ? "<FILTERS>AshopFilter</FILTERS>" : ""}</COLLECTION>` +
    (filter ? `<SYSTEM TYPE="Formulae" NAME="AshopFilter">${filter}</SYSTEM>` : "") +
    `</TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`
  );
}

const importEnvelope = (co, objects) =>
  `<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>All Masters</REPORTNAME>` +
  `<STATICVARIABLES>${company(co)}</STATICVARIABLES></REQUESTDESC><REQUESTDATA>` +
  objects.map((o) => `<TALLYMESSAGE xmlns:UDF="TallyUDF">${o}</TALLYMESSAGE>`).join("") +
  `</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;

/** Only missing masters are created, so ledgers your accountant has set up are never overwritten. */
async function missingMasters(job) {
  const have = {};
  for (const type of new Set(job.masters.map((m) => m.type))) {
    const xml = await tally(collection(job.company, type, "Name"));
    if (!/<COLLECTION/i.test(xml)) throw new Error(`Tally did not return the ${type} list. Is the right company open?`);
    have[type] = new Set([...xml.matchAll(new RegExp(`<${type.toUpperCase()} NAME="([^"]*)"`, "gi"))].map((m) => unesc(m[1]).toLowerCase()));
  }
  return job.masters.filter((m) => !have[m.type].has(m.name.toLowerCase()));
}

function outcome(xml) {
  const count = (n) => Number(tag(xml, n) || 0);
  const error = tag(xml, "LINEERROR");
  if (error || count("ERRORS") > 0 || count("EXCEPTIONS") > 0) return { ok: false, error: unesc(error || "Tally reported an error. See Tally.imp on the Tally computer.") };
  if (count("CREATED") + count("ALTERED") > 0) return { ok: true, masterId: tag(xml, "LASTVCHID") };
  return { ok: false, unclear: true, error: "Tally's reply did not say whether the entry was saved." };
}

async function voucherNumber(job, masterId) {
  if (!masterId) return "";
  try {
    const xml = await tally(collection(job.company, "Voucher", "VoucherNumber,MasterId", `$MasterId = ${Number(masterId)}`));
    return unesc(tag(xml, "VOUCHERNUMBER") ?? "");
  } catch {
    return "";
  }
}

async function post(job) {
  // Nothing has been written to the books until the voucher itself is sent.
  try {
    const missing = await missingMasters(job);
    if (missing.length) {
      const reply = await tally(importEnvelope(job.company, missing.map((m) => m.xml)));
      const result = outcome(reply);
      if (!result.ok) return { outcome: "failed", error: `Creating ledgers/items: ${result.error}` };
      log(`Created in Tally: ${missing.map((m) => m.name).join(", ")}`);
    }
  } catch (e) {
    return (await tallyUp()) ? { outcome: "failed", error: e.message } : { outcome: "requeue" };
  }
  let reply;
  try {
    reply = await tally(job.voucherXml);
  } catch (e) {
    if (e.cause?.code === "ECONNREFUSED") return { outcome: "requeue" };
    return { outcome: "unknown", error: `No clear reply from Tally (${e.message}). Check whether the voucher exists before sending again.` };
  }
  const result = outcome(reply);
  if (!result.ok) return { outcome: result.unclear ? "unknown" : "failed", error: result.error };
  return { outcome: "done", masterId: result.masterId, voucherNo: await voucherNumber(job, result.masterId) };
}

log(`Connector started. App: ${APP}  Tally: ${TALLY}`);
let lastProblem = "";
for (;;) {
  try {
    const up = await tallyUp();
    const { job } = await app("/api/tally/next", { tallyUp: up });
    lastProblem = "";
    if (job) {
      const result = await post(job);
      log(`Voucher #${job.jobId}: ${result.outcome}${result.voucherNo ? ` (Tally no. ${result.voucherNo})` : ""}${result.error ? ` - ${result.error}` : ""}`);
      // Keep trying until the app has the result, otherwise it could not tell what happened.
      for (;;) {
        try {
          await app("/api/tally/result", { jobId: job.jobId, ...result });
          break;
        } catch (e) {
          log("Could not report the result, retrying:", e.message);
          await sleep(EVERY);
        }
      }
      if (result.outcome !== "requeue") continue;
    }
  } catch (e) {
    if (e.message !== lastProblem) log("Problem:", e.message);
    lastProblem = e.message;
  }
  await sleep(EVERY);
}
