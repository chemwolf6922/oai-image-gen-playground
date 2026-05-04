// Storage layer.
// - ModelConfig lives in localStorage (small, sync access on first paint).
// - SessionRecord[] live in IndexedDB because partial PNGs can be megabytes.

import type { ModelConfig, SessionRecord } from './types';

const CONFIG_KEY = 'aoai-img-playground:config';

const DB_NAME = 'aoai-img-playground';
const DB_VERSION = 1;
const SESSIONS_STORE = 'sessions';

// ---------- Config (localStorage) ----------

export function loadConfig(): ModelConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ModelConfig;
    if (!parsed.endpointUrl || !parsed.apiKey) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveConfig(cfg: ModelConfig): void {
  window.localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
}

export function clearConfig(): void {
  window.localStorage.removeItem(CONFIG_KEY);
}

// ---------- Sessions (IndexedDB) ----------

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SESSIONS_STORE)) {
        const store = db.createObjectStore(SESSIONS_STORE, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => Promise<T> | T,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(SESSIONS_STORE, mode);
        const store = transaction.objectStore(SESSIONS_STORE);
        Promise.resolve(fn(store)).then(
          (value) => {
            transaction.oncomplete = () => resolve(value);
            transaction.onerror = () => reject(transaction.error);
            transaction.onabort = () => reject(transaction.error);
          },
          (err) => {
            try {
              transaction.abort();
            } catch {
              /* noop */
            }
            reject(err);
          },
        );
      }),
  );
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listSessions(): Promise<SessionRecord[]> {
  if (typeof window === 'undefined') return [];
  const all = await tx('readonly', (store) =>
    reqToPromise(store.getAll() as IDBRequest<SessionRecord[]>),
  );
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getSession(id: string): Promise<SessionRecord | null> {
  const value = await tx('readonly', (store) =>
    reqToPromise(store.get(id) as IDBRequest<SessionRecord | undefined>),
  );
  return value ?? null;
}

export async function putSession(session: SessionRecord): Promise<void> {
  await tx('readwrite', (store) => reqToPromise(store.put(session)));
}

export async function deleteSession(id: string): Promise<void> {
  await tx('readwrite', (store) => reqToPromise(store.delete(id)));
}

export async function deleteAllSessions(): Promise<void> {
  await tx('readwrite', (store) => reqToPromise(store.clear()));
}
