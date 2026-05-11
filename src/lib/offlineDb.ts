/**
 * IndexedDB wrapper for offline data storage.
 * Stores cached Supabase data and queued mutations.
 */

const DB_NAME = 'crm-offline-db';
const DB_VERSION = 3;

// Stores for cached data
const CACHE_STORE = 'dataCache';
// Store for queued mutations (INSERT/UPDATE/DELETE while offline)
const QUEUE_STORE = 'mutationQueue';
// Store for queued QR assignments (RPC calls deferred while offline)
const QR_QUEUE_STORE = 'qrAssignmentQueue';
// Store for queued intervention closures (when network drops mid-closure)
const CLOSURE_QUEUE_STORE = 'closureIntentQueue';

// TTL: queued items older than this are considered stale and auto-purged
// to avoid replaying ancient mutations after a long offline period.
const QUEUE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

let _ttlPurgeRan = false;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(CACHE_STORE)) {
        db.createObjectStore(CACHE_STORE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(QUEUE_STORE)) {
        const store = db.createObjectStore(QUEUE_STORE, { keyPath: 'id', autoIncrement: true });
        store.createIndex('createdAt', 'createdAt');
      }
      if (!db.objectStoreNames.contains(QR_QUEUE_STORE)) {
        const store = db.createObjectStore(QR_QUEUE_STORE, { keyPath: 'id', autoIncrement: true });
        store.createIndex('createdAt', 'createdAt');
        store.createIndex('machineId', 'machineId');
      }
      if (!db.objectStoreNames.contains(CLOSURE_QUEUE_STORE)) {
        const store = db.createObjectStore(CLOSURE_QUEUE_STORE, { keyPath: 'id', autoIncrement: true });
        store.createIndex('createdAt', 'createdAt');
        store.createIndex('ticketId', 'ticketId');
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      // Run TTL purge once per session, fire-and-forget
      if (!_ttlPurgeRan) {
        _ttlPurgeRan = true;
        purgeStaleQueueItems(db).catch((err) =>
          console.warn('[offlineDb] TTL purge failed:', err)
        );
      }
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  });
}

/**
 * Removes queued mutations and QR assignments older than QUEUE_TTL_MS.
 * Runs once per session at first openDb() call.
 */
async function purgeStaleQueueItems(db: IDBDatabase): Promise<{ removed: number }> {
  const cutoff = Date.now() - QUEUE_TTL_MS;
  let removed = 0;

  const purgeStore = (storeName: string) =>
    new Promise<void>((resolve, reject) => {
      if (!db.objectStoreNames.contains(storeName)) return resolve();
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const idx = store.index('createdAt');
      const range = IDBKeyRange.upperBound(cutoff);
      const req = idx.openCursor(range);
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          cursor.delete();
          removed++;
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

  await purgeStore(QUEUE_STORE);
  await purgeStore(QR_QUEUE_STORE);
  await purgeStore(CLOSURE_QUEUE_STORE);
  if (removed > 0) {
    console.warn(`[offlineDb] Purged ${removed} stale queued items (>7 days)`);
  }
  return { removed };
}

/**
 * Manually trigger purge of stale items. Useful from a Diagnostic UI.
 */
export async function purgeStaleOfflineQueue(): Promise<{ removed: number }> {
  const db = await openDb();
  return purgeStaleQueueItems(db);
}

// ── Data Cache ──

export async function setCachedData<T>(key: string, data: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CACHE_STORE, 'readwrite');
    tx.objectStore(CACHE_STORE).put({ key, data, updatedAt: Date.now() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getCachedData<T>(key: string): Promise<{ data: T; updatedAt: number } | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CACHE_STORE, 'readonly');
    const req = tx.objectStore(CACHE_STORE).get(key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function clearCachedData(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CACHE_STORE, 'readwrite');
    tx.objectStore(CACHE_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ── Mutation Queue ──

export interface QueuedMutation {
  id?: number;
  table: string;
  action: 'insert' | 'update' | 'delete' | 'upsert';
  payload: Record<string, unknown>;
  matchColumn?: string; // for update/delete
  matchValue?: unknown;
  createdAt: number;
}

export async function enqueueMutation(mutation: Omit<QueuedMutation, 'id' | 'createdAt'>): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(QUEUE_STORE, 'readwrite');
    tx.objectStore(QUEUE_STORE).add({ ...mutation, createdAt: Date.now() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllQueuedMutations(): Promise<QueuedMutation[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(QUEUE_STORE, 'readonly');
    const req = tx.objectStore(QUEUE_STORE).index('createdAt').getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function removeMutation(id: number): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(QUEUE_STORE, 'readwrite');
    tx.objectStore(QUEUE_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getQueueLength(): Promise<number> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(QUEUE_STORE, 'readonly');
    const req = tx.objectStore(QUEUE_STORE).count();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// ── QR Assignment Queue (RPC) ──

export interface QueuedQrAssignment {
  id?: number;
  shortCode: string;
  machineId: string;
  ticketId: string | null;
  force: boolean;
  createdAt: number;
  attempts?: number;
  lastError?: string;
}

export async function enqueueQrAssignment(
  data: Omit<QueuedQrAssignment, 'id' | 'createdAt' | 'attempts' | 'lastError'>
): Promise<number> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(QR_QUEUE_STORE, 'readwrite');
    const req = tx.objectStore(QR_QUEUE_STORE).add({
      ...data,
      attempts: 0,
      createdAt: Date.now(),
    });
    req.onsuccess = () => resolve(req.result as number);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllQueuedQrAssignments(): Promise<QueuedQrAssignment[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(QR_QUEUE_STORE, 'readonly');
    const req = tx.objectStore(QR_QUEUE_STORE).index('createdAt').getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getQueuedQrAssignmentByMachine(
  machineId: string
): Promise<QueuedQrAssignment | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(QR_QUEUE_STORE, 'readonly');
    const req = tx.objectStore(QR_QUEUE_STORE).index('machineId').getAll(machineId);
    req.onsuccess = () => {
      const list = (req.result || []) as QueuedQrAssignment[];
      list.sort((a, b) => b.createdAt - a.createdAt);
      resolve(list[0] ?? null);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function removeQrAssignment(id: number): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(QR_QUEUE_STORE, 'readwrite');
    tx.objectStore(QR_QUEUE_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function updateQrAssignmentAttempt(
  id: number,
  patch: { attempts: number; lastError?: string }
): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(QR_QUEUE_STORE, 'readwrite');
    const store = tx.objectStore(QR_QUEUE_STORE);
    const req = store.get(id);
    req.onsuccess = () => {
      const current = req.result as QueuedQrAssignment | undefined;
      if (!current) return resolve();
      store.put({ ...current, ...patch });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getQrAssignmentQueueLength(): Promise<number> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(QR_QUEUE_STORE, 'readonly');
    const req = tx.objectStore(QR_QUEUE_STORE).count();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// ── Closure Intent Queue ──

export interface QueuedClosureIntent {
  id?: number;
  ticketId: string;
  sessionId: string;
  closureNotes: string;
  closureMethod: string;
  closureSessionId: string;
  createdAt: number;
  attempts?: number;
  lastError?: string;
}

export async function enqueueClosureIntent(
  data: Omit<QueuedClosureIntent, 'id' | 'createdAt' | 'attempts' | 'lastError'>
): Promise<number> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CLOSURE_QUEUE_STORE, 'readwrite');
    const req = tx.objectStore(CLOSURE_QUEUE_STORE).add({
      ...data,
      attempts: 0,
      createdAt: Date.now(),
    });
    req.onsuccess = () => resolve(req.result as number);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllQueuedClosureIntents(): Promise<QueuedClosureIntent[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CLOSURE_QUEUE_STORE, 'readonly');
    const req = tx.objectStore(CLOSURE_QUEUE_STORE).index('createdAt').getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function removeClosureIntent(id: number): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CLOSURE_QUEUE_STORE, 'readwrite');
    tx.objectStore(CLOSURE_QUEUE_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function updateClosureIntentAttempt(
  id: number,
  patch: { attempts: number; lastError?: string }
): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CLOSURE_QUEUE_STORE, 'readwrite');
    const store = tx.objectStore(CLOSURE_QUEUE_STORE);
    const req = store.get(id);
    req.onsuccess = () => {
      const current = req.result as QueuedClosureIntent | undefined;
      if (!current) return resolve();
      store.put({ ...current, ...patch });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getClosureQueueLength(): Promise<number> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CLOSURE_QUEUE_STORE, 'readonly');
    const req = tx.objectStore(CLOSURE_QUEUE_STORE).count();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
