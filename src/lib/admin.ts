/** Administration: users, lists, company rules, and the backup of everything. Call through mutate(). */
import { BASIC_LISTS, STEP_LISTS, listOf, type BasicList } from "./config.ts";
import { ROLES, ROLE_NAMES, SETTING_DEFAULTS, type Role } from "./constants.ts";
import { hashPassword } from "./password.ts";
import { UserError, log, nextId } from "./services.ts";
import { DATA_VERSION, type Store } from "./types.ts";

function fail(message: string): never {
  throw new UserError(message);
}

export type UserInput = { id?: number; name: string; email?: string; role: string; password: string; active: boolean };

export function saveUser(db: Store, meId: number, input: UserInput) {
  const name = input.name.trim().slice(0, 80);
  if (!name) fail("Enter the person's name.");
  if (!ROLES.includes(input.role as Role)) fail("Choose a role.");
  if (input.password && input.password.length < 8) fail("The password needs at least 8 characters.");
  if (input.id) {
    const user = db.users.find((u) => u.id === input.id) ?? fail("That user no longer exists.");
    if (user.id === meId && (!input.active || input.role !== user.role)) fail("You cannot disable your own account or change your own role.");
    const changes = [
      user.name !== name && "name", user.role !== input.role && `role to ${ROLE_NAMES[input.role as Role]}`, input.password && "password",
      user.active !== input.active && (input.active ? "allowed to sign in" : "stopped from signing in"),
    ].filter(Boolean);
    Object.assign(user, { name, role: input.role as Role, active: input.active });
    if (input.password) user.passwordHash = hashPassword(input.password);
    if (changes.length) log(db, meId, "user", user.id, `User ${name} changed: ${changes.join(", ")}`);
    return;
  }
  const email = (input.email ?? "").trim().toLowerCase().slice(0, 120);
  if (!/^\S+@\S+\.\S+$/.test(email)) fail("Enter a valid email address. It is used to sign in.");
  if (db.users.some((u) => u.email === email)) fail("That email is already in use.");
  if (!input.password) fail("Choose a password of at least 8 characters.");
  const id = nextId(db, "user");
  db.users.push({ id, name, email, role: input.role as Role, passwordHash: hashPassword(input.password), active: true });
  log(db, meId, "user", id, `User ${name} added as ${ROLE_NAMES[input.role as Role]}`);
}

export function saveList(db: Store, meId: number, key: string, values: string[]) {
  const basic = BASIC_LISTS[key as BasicList];
  if (!basic && !STEP_LISTS.includes(key)) fail("That list does not exist.");
  const clean = values.map((v) => v.trim().slice(0, 40)).filter(Boolean);
  if (new Set(clean.map((v) => v.toLowerCase())).size !== clean.length) fail("The same entry is in the list twice.");
  if (!clean.length) fail("A list cannot be empty.");
  if (clean.length > 30) fail("Keep a list to 30 entries or fewer.");
  if (key === "units") {
    const used = db.items.find((i) => !clean.includes(i.unit));
    if (used) fail(`"${used.unit}" is still used by ${used.name}, so it has to stay.`);
  }
  if (key === "addReasons" || key === "removeReasons") {
    const other = listOf(db, key === "addReasons" ? "removeReasons" : "addReasons").map((v) => v.toLowerCase());
    if (clean.some((v) => other.includes(v.toLowerCase()))) fail("A reason cannot both add and take out stock.");
  }
  (db.lists ??= {})[key] = clean;
  log(db, meId, "settings", 0, `List changed: ${basic ? basic.title : `production steps for ${key.slice(6)}`}`);
}

/** Rules that are whole numbers of days, with the range each may take. */
export const DAY_RULES = { delivery_days: [1, 180], due_soon_days: [1, 30], purchase_wait_days: [1, 60] } as const;

/** Saves the settings that were sent; the others keep their value. */
export function saveSettings(db: Store, meId: number, values: Record<string, string>) {
  const changed: string[] = [];
  for (const [key, raw] of Object.entries(values)) {
    if (!(key in SETTING_DEFAULTS)) continue;
    let value = raw.trim().slice(0, 300);
    if (key === "company_gstin") {
      value = value.toUpperCase();
      if (value && !/^\d{2}[A-Z0-9]{13}$/.test(value)) fail("GSTIN must be 15 characters.");
    }
    if (key in DAY_RULES) {
      const [low, high] = DAY_RULES[key as keyof typeof DAY_RULES];
      const days = Number(value);
      if (!Number.isInteger(days) || days < low || days > high) fail(`Enter a number of days from ${low} to ${high}.`);
    }
    value ||= SETTING_DEFAULTS[key];
    if ((db.settings[key] ?? SETTING_DEFAULTS[key]) !== value) changed.push(key.replaceAll("_", " "));
    db.settings[key] = value;
  }
  if (changed.length) log(db, meId, "settings", 0, `Settings changed: ${changed.join(", ")}`);
}

/* ---------- backup ---------- */

const RECORDS = ["users", "parties", "items", "stockMoves", "purchases", "orders", "jobs", "invoices", "tallyJobs", "activity", "enquiries"] as const;

/** Everything except passwords, which never leave the server. */
export const backupOf = (db: Store) => ({ ...db, users: db.users.map(({ passwordHash, ...u }) => u) });

/**
 * The data held in a backup file, ready to replace the present data. Passwords stay as they are today;
 * a user who is not known today cannot sign in until an administrator gives them a password.
 */
export function fromBackup(current: Store, parsed: unknown, meId: number): Store {
  const file = parsed as Store;
  const isRecord = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v);
  if (!isRecord(file) || file.version !== DATA_VERSION) fail("This file is not a backup from this version of the software.");
  if (!isRecord(file.seq) || !isRecord(file.settings) || RECORDS.some((k) => !Array.isArray(file[k]) || !file[k].every(isRecord))) {
    fail("The backup file is damaged or incomplete.");
  }
  const me = current.users.find((u) => u.id === meId)!;
  const mine = file.users.find((u) => u.email === me.email);
  if (!mine || mine.id !== me.id || mine.role !== "admin" || !mine.active) fail("This backup does not contain your administrator account, so you would be locked out.");
  const hashes = new Map(current.users.map((u) => [u.email, u.passwordHash]));
  const users = file.users.map((u) => ({ ...u, passwordHash: hashes.get(u.email) ?? "", active: u.active && hashes.has(u.email) }));
  return { ...file, users, lists: isRecord(file.lists) ? file.lists : {} };
}
