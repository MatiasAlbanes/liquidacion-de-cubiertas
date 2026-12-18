import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_PRODUCTS, INITIAL_SALES } from './seed.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'store.json');

let writeQueue = Promise.resolve();

function createInitialDb() {
  const now = new Date().toISOString();
  return {
    version: 1,
    updatedAt: now,
    products: INITIAL_PRODUCTS.map((p) => ({ ...p, updatedAt: now })),
    sales: INITIAL_SALES.map((s) => ({ ...s, items: s.items.map((i) => ({ ...i })) })),
  };
}

export async function readStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.products)) {
      const initial = createInitialDb();
      await atomicWrite(initial);
      return initial;
    }
    return parsed;
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      const initial = createInitialDb();
      await atomicWrite(initial);
      return initial;
    }
    throw err;
  }
}

async function atomicWrite(data) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmpFile, DB_FILE);
}

export function mutateStore(mutator) {
  const next = writeQueue.then(async () => {
    const db = await readStore();
    const result = await mutator(db);
    db.updatedAt = new Date().toISOString();
    await atomicWrite(db);
    return result;
  });
  writeQueue = next.catch(() => {});
  return next;
}
