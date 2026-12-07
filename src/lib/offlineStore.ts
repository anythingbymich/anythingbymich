import type { CollectionName, SyncQueueItem, UserProfile } from '../types/index.ts';

const DB_NAME = 'anythingbymich_offline_db';
const DB_VERSION = 1;
const STORE_RECORDS = 'records';
const STORE_PROFILE = 'profile';
const STORE_QUEUE = 'sync_queue';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_RECORDS)) {
        const store = db.createObjectStore(STORE_RECORDS, { keyPath: 'storageKey' });
        store.createIndex('by_user_col', ['userId', 'collection'], { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_PROFILE)) {
        db.createObjectStore(STORE_PROFILE, { keyPath: 'userId' });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        const qStore = db.createObjectStore(STORE_QUEUE, { keyPath: 'queueId' });
        qStore.createIndex('by_user', 'userId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function cacheCollectionRecords<T extends { id: string }>(
  userId: string,
  collection: CollectionName,
  items: T[]
): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_RECORDS, 'readwrite');
    const store = tx.objectStore(STORE_RECORDS);
    const idx = store.index('by_user_col');
    const range = IDBKeyRange.only([userId, collection]);

    await new Promise<void>((resolve, reject) => {
      const cursorReq = idx.openKeyCursor(range);
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          store.delete(cursor.primaryKey);
          cursor.continue();
        } else {
          for (const item of items) {
            store.put({
              storageKey: `${userId}:${collection}:${item.id}`,
              userId,
              collection,
              data: item,
            });
          }
          resolve();
        }
      };
      cursorReq.onerror = () => reject(cursorReq.error);
    });
  } catch {
    // Graceful no-op if storage quota or private mode blocks IndexedDB
  }
}

export async function getCachedCollectionRecords<T>(
  userId: string,
  collection: CollectionName
): Promise<T[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_RECORDS, 'readonly');
    const idx = tx.objectStore(STORE_RECORDS).index('by_user_col');
    const range = IDBKeyRange.only([userId, collection]);
    return await new Promise<T[]>((resolve, reject) => {
      const req = idx.getAll(range);
      req.onsuccess = () => {
        const rows = (req.result || []) as Array<{ data: T }>;
        resolve(rows.map((r) => r.data));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function upsertCachedRecord<T extends { id: string }>(
  userId: string,
  collection: CollectionName,
  item: T
): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_RECORDS, 'readwrite');
    tx.objectStore(STORE_RECORDS).put({
      storageKey: `${userId}:${collection}:${item.id}`,
      userId,
      collection,
      data: item,
    });
  } catch {
    // ignore
  }
}

export async function deleteCachedRecord(
  userId: string,
  collection: CollectionName,
  docId: string
): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_RECORDS, 'readwrite');
    tx.objectStore(STORE_RECORDS).delete(`${userId}:${collection}:${docId}`);
  } catch {
    // ignore
  }
}

export async function cacheProfile(userId: string, profile: UserProfile): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_PROFILE, 'readwrite');
    tx.objectStore(STORE_PROFILE).put({ userId, profile });
  } catch {
    // ignore
  }
}

export async function getCachedProfile(userId: string): Promise<UserProfile | null> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_PROFILE, 'readonly');
    return await new Promise<UserProfile | null>((resolve) => {
      const req = tx.objectStore(STORE_PROFILE).get(userId);
      req.onsuccess = () => resolve(req.result?.profile ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

/**
 * Enqueue a mutation idempotently by queueId (`userId:collection:docId`).
 * Coalescing updates to the same docId while offline prevents duplicate records
 * and preserves the original `create` operation if created & edited offline before sync!
 */
export async function enqueueSyncMutation(item: Omit<SyncQueueItem, 'queueId'>): Promise<SyncQueueItem> {
  const queueId = `${item.userId}:${item.collection}:${item.docId}`;
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    const store = tx.objectStore(STORE_QUEUE);

    const existing = await new Promise<SyncQueueItem | undefined>((resolve) => {
      const req = store.get(queueId);
      req.onsuccess = () => resolve(req.result as SyncQueueItem | undefined);
      req.onerror = () => resolve(undefined);
    });

    let merged: SyncQueueItem;
    if (existing && existing.operation === 'create' && item.operation === 'update') {
      merged = {
        ...item,
        queueId,
        operation: 'create',
        status: 'pending',
        retryCount: 0,
        lastError: undefined,
      };
    } else if (existing && existing.operation === 'create' && item.operation === 'delete') {
      // Created offline and deleted offline before ever syncing -> simply remove from queue
      store.delete(queueId);
      return { ...item, queueId };
    } else {
      merged = { ...item, queueId };
    }

    store.put(merged);
    return merged;
  } catch {
    return { ...item, queueId };
  }
}

export async function getSyncQueue(userId: string): Promise<SyncQueueItem[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_QUEUE, 'readonly');
    const idx = tx.objectStore(STORE_QUEUE).index('by_user');
    return await new Promise<SyncQueueItem[]>((resolve) => {
      const req = idx.getAll(IDBKeyRange.only(userId));
      req.onsuccess = () => {
        const list = (req.result || []) as SyncQueueItem[];
        list.sort((a, b) => a.createdAtMs - b.createdAtMs);
        resolve(list);
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function updateSyncQueueItem(item: SyncQueueItem): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).put(item);
  } catch {
    // ignore
  }
}

export async function removeSyncQueueItem(queueId: string): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).delete(queueId);
  } catch {
    // ignore
  }
}
