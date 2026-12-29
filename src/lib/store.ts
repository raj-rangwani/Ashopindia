/**
 * Local data, held in memory. On your own computer it is also saved to data/store.json, so entries
 * survive a restart; delete that file to go back to the starting records.
 * Uploaded product pictures are files of their own in data/photos, so saving an entry stays quick.
 * On Vercel the disk is read-only, so entries last only while the server instance stays running.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { sampleData } from "./seed.ts";
import { DATA_VERSION, type Store } from "./types.ts";

const FILE = path.join(process.cwd(), "data", "store.json");
// Kept on globalThis so every part of the server, including after a hot reload, sees the same data.
// `ashopJson` is the data as last saved: what is written to disk, and what a rejected change goes back to.
const cache = globalThis as unknown as { ashopStore?: Store; ashopJson?: string; ashopPhotos?: Map<string, string> };

const PHOTOS = path.join(process.cwd(), "data", "photos");
const photoFile = (id: number, version: number) => path.join(PHOTOS, `${Number(id)}-${Number(version)}.txt`);

/** Keeps a product's picture (a data URL). */
export function writePhoto(id: number, version: number, data: string) {
  if (process.env.VERCEL) {
    (cache.ashopPhotos ??= new Map()).set(`${id}-${version}`, data);
    return;
  }
  mkdirSync(PHOTOS, { recursive: true });
  writeFileSync(photoFile(id, version), data);
}

export function readPhoto(id: number, version: number): string | null {
  if (process.env.VERCEL) return cache.ashopPhotos?.get(`${id}-${version}`) ?? null;
  const file = photoFile(id, version);
  return existsSync(file) ? readFileSync(file, "utf8") : null;
}

export function removePhoto(id: number, version: number) {
  cache.ashopPhotos?.delete(`${id}-${version}`);
  if (!process.env.VERCEL) rmSync(photoFile(id, version), { force: true });
}

function save(store: Store) {
  cache.ashopJson = JSON.stringify(store);
  if (process.env.VERCEL) return;
  try {
    mkdirSync(path.dirname(FILE), { recursive: true });
    writeFileSync(FILE, cache.ashopJson);
  } catch (e) {
    console.warn("Could not save data to disk; keeping it in memory.", e);
  }
}

function load(): Store {
  if (!process.env.VERCEL && existsSync(FILE)) {
    const saved = JSON.parse(readFileSync(FILE, "utf8")) as Store;
    if (saved.version === DATA_VERSION) return saved;
    copyFileSync(FILE, FILE.replace(".json", `.v${saved.version ?? 1}.backup.json`)); // keep the old entries
  }
  const store = sampleData();
  save(store);
  return store;
}

/** For reading. Do not change what this returns; use mutate(). */
export function read(): Store {
  if (cache.ashopStore?.version !== DATA_VERSION) cache.ashopStore = load();
  cache.ashopJson ??= JSON.stringify(cache.ashopStore);
  return cache.ashopStore;
}

/** Applies a change completely or, if it throws, not at all. */
export function mutate<T>(change: (draft: Store) => T): T {
  const store = read();
  try {
    const result = change(store);
    save(store);
    return result;
  } catch (e) {
    // Copying everything before each change grows slow with the data; only a rejected one is undone.
    cache.ashopStore = JSON.parse(cache.ashopJson!) as Store;
    throw e;
  }
}

/** Sets the present data aside before it is replaced, so a wrong restore can be undone by hand. */
export function keepCopy() {
  if (!process.env.VERCEL && existsSync(FILE)) copyFileSync(FILE, FILE.replace(".json", ".before-restore.json"));
}
