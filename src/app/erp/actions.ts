"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { headers } from "next/headers";
import { mutate, read, removePhoto, writePhoto } from "@/lib/store";
import { endSession, requireUser, startSession, type User } from "@/lib/auth";
import { ACCESS } from "@/lib/access";
import { hashPassword, verifyPassword } from "@/lib/password";
import { parseCsv } from "@/lib/csv";
import type { Location, Role } from "@/lib/constants";
import { listOf } from "@/lib/config";
import * as admin from "@/lib/admin";
import * as s from "@/lib/services";

export type State = { error?: string; ok?: string };

const text = (fd: FormData, key: string, max = 300) => String(fd.get(key) ?? "").trim().slice(0, max);
const number = (value: unknown) => s.toNumber(value);
const location = (v: string): Location => (v === "showroom" ? "showroom" : "store");

async function run(roles: Role[], fn: (user: User) => Promise<string | void>): Promise<State> {
  const user = await requireUser(roles);
  try {
    const message = await fn(user);
    revalidatePath("/erp", "layout");
    return { ok: message || "Saved" };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof s.UserError) return { error: e.message };
    console.error(e);
    return { error: "Something went wrong. Please try again." };
  }
}

/** Rows from the line editor; blank rows are ignored. */
function lines(fd: FormData) {
  const ids = fd.getAll("itemId"), qtys = fd.getAll("qty"), rates = fd.getAll("rate"), notes = fd.getAll("note");
  return ids
    .map((id, i) => ({ itemId: Number(id), qty: number(qtys[i]), rate: number(rates[i]), note: String(notes[i] ?? "").slice(0, 200) }))
    .filter((l) => l.itemId && l.qty);
}

/* ---------- session ---------- */

const attempts = new Map<string, { n: number; until: number }>();

export async function login(_: State, fd: FormData): Promise<State> {
  const email = text(fd, "email").toLowerCase();
  const key = `${email}|${(await headers()).get("x-forwarded-for") ?? ""}`;
  const seen = attempts.get(key);
  if (seen && seen.until > Date.now() && seen.n >= 8) return { error: "Too many attempts. Try again in a few minutes." };

  const user = read().users.find((u) => u.email === email && u.active);
  if (!user || !verifyPassword(String(fd.get("password") ?? ""), user.passwordHash)) {
    attempts.set(key, { n: (seen && seen.until > Date.now() ? seen.n : 0) + 1, until: Date.now() + 15 * 60e3 });
    return { error: "Email or password is incorrect." };
  }
  attempts.delete(key);
  await startSession(user.id);
  redirect("/erp");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

/* ---------- quick sale entry ---------- */

/** One entry screen for both kinds of sale: an order for the factory, or goods sold from showroom stock. */
export async function saveSale(_: State, fd: FormData) {
  return run(ACCESS.sale, async (user) => {
    const name = text(fd, "customerName", 120);
    if (!name) throw new s.UserError("Enter who you are selling to.");
    const toOrder = fd.get("mode") === "order";
    // One change, so a rejected sale does not leave a half-added customer behind.
    const code = mutate((db) => {
      const find = () => db.parties.find((p) => p.kind === "customer" && p.name.toLowerCase() === name.toLowerCase());
      if (!find()) s.saveParty(db, "customer", { name, phone: text(fd, "phone", 20), city: text(fd, "city", 60), state_code: text(fd, "state_code", 2) });
      const customerId = find()!.id;
      if (toOrder) {
        const id = s.createOrder(db, {
          customerId, dueDate: text(fd, "dueDate"), priority: fd.get("urgent") ? "urgent" : "normal", notes: text(fd, "notes", 1000), lines: lines(fd),
        }, user.id);
        return db.orders.find((o) => o.id === id)!.code;
      }
      const id = s.counterSale(db, customerId, lines(fd), user.id);
      return db.invoices.find((i) => i.id === id)!.code;
    });
    // Back to an empty screen, with a window offering to print what was just saved.
    redirect(`/erp/sale?type=${toOrder ? "order" : "stock"}&saved=${code}`);
  });
}

/* ---------- orders and production ---------- */

export async function startProduction(_: State, fd: FormData) {
  return run(ACCESS.production, async (user) => {
    mutate((db) => s.startProduction(db, Number(fd.get("orderId")), user.id));
    return "Job cards created";
  });
}

export async function makeBalance(_: State, fd: FormData) {
  return run(ACCESS.production, async (user) => {
    mutate((db) => s.makeBalance(db, Number(fd.get("lineId")), user.id));
    return "Balance job card created";
  });
}

export async function completeStage(_: State, fd: FormData) {
  return run(ACCESS.production, async (user) => {
    mutate((db) => s.completeStage(db, Number(fd.get("stageId")), number(fd.get("good")), number(fd.get("rejected")), text(fd, "note"), user.id));
    return "Stage recorded";
  });
}

export async function undoStage(_: State, fd: FormData) {
  return run(ACCESS.production, async (user) => {
    mutate((db) => s.undoStage(db, Number(fd.get("jobId")), user.id));
    return "Last entry removed";
  });
}

export async function cancelOrder(_: State, fd: FormData) {
  return run(ACCESS.newOrder, async (user) => {
    mutate((db) => {
      const order = db.orders.find((o) => o.id === Number(fd.get("orderId")));
      if (user.role === "sales" && (order?.salespersonId !== user.id || order.status !== "new")) {
        throw new s.UserError("You can cancel only your own order, and only before production starts.");
      }
      s.cancelOrder(db, Number(fd.get("orderId")), user.id);
    });
    return "Order cancelled";
  });
}

export async function billOrder(_: State, fd: FormData) {
  return run(ACCESS.billing, async (user) => {
    const quantities = new Map<number, number>();
    for (const [key, value] of fd.entries()) if (key.startsWith("bill_")) quantities.set(Number(key.slice(5)), number(value));
    mutate((db) => s.billOrder(db, Number(fd.get("orderId")), quantities, fd.get("close") === "on", user.id));
    return "Bill created and queued for Tally";
  });
}

/* ---------- purchasing, stock, showroom ---------- */

export async function createPurchase(_: State, fd: FormData) {
  return run(ACCESS.purchases, async (user) => {
    mutate((db) => s.createPurchase(db, { supplierId: Number(fd.get("supplierId")), notes: text(fd, "notes", 1000), lines: lines(fd) }, user.id));
    redirect("/erp/purchases");
  });
}

export async function receivePurchase(_: State, fd: FormData) {
  return run(ACCESS.purchases, async (user) => {
    mutate((db) => s.receivePurchase(db, Number(fd.get("id")), text(fd, "billNo", 40), user.id));
    return "Goods added to stock";
  });
}

export async function cancelPurchase(_: State, fd: FormData) {
  return run(ACCESS.purchases, async (user) => {
    mutate((db) => s.cancelPurchase(db, Number(fd.get("id")), user.id));
    return "Purchase cancelled";
  });
}

export async function transferStock(_: State, fd: FormData) {
  return run(ACCESS.stockChange, async (user) => {
    mutate((db) => {
      const id = Number(fd.get("itemId")), from = location(text(fd, "from")), qty = number(fd.get("qty"));
      s.transferStock(db, id, from, qty, user.id);
      const item = db.items.find((i) => i.id === id)!;
      s.log(db, user.id, "stock", id, `Moved ${qty} ${item.unit} of ${item.name} from the ${from === "store" ? "factory to the showroom" : "showroom to the factory"}`);
    });
    return "Stock transferred";
  });
}

export async function adjustStock(_: State, fd: FormData) {
  return run(ACCESS.stockChange, async (user) => {
    const reason = text(fd, "reason");
    mutate((db) => {
      const direction = listOf(db, "addReasons").includes(reason) ? 1 : listOf(db, "removeReasons").includes(reason) ? -1 : 0;
      if (!direction) throw new s.UserError("Choose a reason.");
      const id = Number(fd.get("itemId")), qty = Math.abs(number(fd.get("qty")));
      s.adjustStock(db, id, location(text(fd, "location")), direction * qty, reason, user.id);
      const item = db.items.find((i) => i.id === id)!;
      s.log(db, user.id, "stock", id, `${reason}: ${qty} ${item.unit} of ${item.name}`);
    });
    return "Stock updated";
  });
}

/* ---------- Tally ---------- */

export async function retryTally(_: State, fd: FormData) {
  return run(ACCESS.billing, async (user) => {
    mutate((db) => s.retryTallyJob(db, Number(fd.get("jobId")), user.id));
    return "Queued again";
  });
}

export async function markTally(_: State, fd: FormData) {
  return run(ACCESS.billing, async (user) => {
    mutate((db) => s.markTallyDone(db, Number(fd.get("jobId")), text(fd, "voucherNo", 40), user.id));
    return "Marked as posted";
  });
}

export async function withdrawInvoice(_: State, fd: FormData) {
  return run(ACCESS.billing, async (user) => {
    mutate((db) => s.withdrawInvoice(db, Number(fd.get("invoiceId")), user.id));
    return "Bill withdrawn and stock restored";
  });
}

/* ---------- masters and settings ---------- */

const fields = (fd: FormData): s.Row => Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v).trim()]));

export async function saveParty(_: State, fd: FormData) {
  return run(ACCESS.parties, async (user) => {
    const row = fields(fd);
    const kind = user.role !== "sales" && row.kind === "supplier" ? "supplier" : "customer";
    mutate((db) => {
      const taken = db.parties.some((p) => p.kind === kind && p.name.toLowerCase() === (row.name ?? "").trim().toLowerCase());
      if (taken && row.isNew) throw new s.UserError(`This ${kind} is already in the list.`);
      // Sales people add customers; changing an existing record is left to the manager.
      if (user.role === "sales" && taken) {
        throw new s.UserError("This customer is already in the list. Ask the manager to change the details.");
      }
      s.saveParty(db, kind, row);
      const saved = db.parties.find((p) => p.kind === kind && p.name.toLowerCase() === (row.name ?? "").trim().toLowerCase())!;
      s.log(db, user.id, "party", saved.id, `${taken ? "Details changed" : "Added"}: ${kind} ${saved.name}`);
    });
    return "Saved";
  });
}

export async function saveItem(_: State, fd: FormData) {
  return run(ACCESS.editItem, async (user) => {
    const entry = fields(fd);
    mutate((db) => {
      const before = db.items.find((i) => i.sku === entry.sku?.toUpperCase())?.photoVersion;
      const id = s.saveItem(db, entry);
      s.log(db, user.id, "item", id, `Product saved: ${db.items.find((i) => i.id === id)!.name}`);
      const version = db.items.find((i) => i.id === id)!.photoVersion;
      if (entry.photo) writePhoto(id, version!, entry.photo);
      if (before && before !== version) removePhoto(id, before);
    });
    return "Product saved";
  });
}

export async function importCsv(_: State, fd: FormData) {
  return run(ACCESS.settings, async (user) => {
    const file = fd.get("file");
    if (!(file instanceof File) || !file.size) throw new s.UserError("Choose a CSV file.");
    if (file.size > 900_000) throw new s.UserError("The file is too large. Split it into files under 900 KB.");
    const rows = parseCsv(await file.text());
    if (!rows.length) throw new s.UserError("The file has no data rows.");
    const type = text(fd, "type");
    // One change: a mistake on any row imports nothing.
    mutate((db) => {
      for (const [i, r] of rows.entries()) {
        try {
          if (type === "items") {
            const id = s.saveItem(db, r);
            // Opening stock is taken only for items that have no movements yet, so re-importing is safe.
            if (!db.stockMoves.some((m) => m.itemId === id)) {
              s.moveStock(db, id, "store", number(r.store_stock), "Opening stock", "", user.id);
              s.moveStock(db, id, "showroom", number(r.showroom_stock), "Opening stock", "", user.id);
            }
          } else if (type === "customer" || type === "supplier") {
            s.saveParty(db, type, r);
          } else throw new s.UserError("Choose what the file contains.");
        } catch (e) {
          if (e instanceof s.UserError) throw new s.UserError(`Row ${i + 2}: ${e.message}`);
          throw e;
        }
      }
    });
    mutate((db) => s.log(db, user.id, "settings", 0, `Imported ${rows.length} rows of ${type} from a file`));
    return `${rows.length} rows imported`;
  });
}

export async function saveSettings(_: State, fd: FormData) {
  return run(ACCESS.settings, async (user) => {
    mutate((db) => admin.saveSettings(db, user.id, fields(fd)));
    return "Settings saved";
  });
}

export async function saveUser(_: State, fd: FormData) {
  return run(ACCESS.settings, async (user) => {
    const id = Number(fd.get("id")) || undefined;
    mutate((db) => admin.saveUser(db, user.id, {
      id, name: text(fd, "name"), email: text(fd, "email"), role: text(fd, "role"), password: String(fd.get("password") ?? ""),
      active: !id || fd.get("active") === "on",
    }));
    return "User saved";
  });
}

export async function saveList(_: State, fd: FormData) {
  return run(ACCESS.settings, async (user) => {
    mutate((db) => admin.saveList(db, user.id, text(fd, "key"), fd.getAll("value").map(String)));
    return "List saved";
  });
}

export async function closeEnquiry(_: State, fd: FormData) {
  return run(ACCESS.enquiries, async () => {
    mutate((db) => {
      const enquiry = db.enquiries.find((e) => e.id === Number(fd.get("id")));
      if (enquiry) enquiry.handled = true;
    });
    return "Marked as handled";
  });
}
