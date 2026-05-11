// IndexedDB wrapper for robust offline storage
const DB_NAME = 'tecnico_offline_db';
const DB_VERSION = 2;

export interface OfflineTicket {
  id: string;
  tempId: string;
  data: any;
  createdAt: string;
  synced: boolean | number; // 0 or 1 for IndexedDB compatibility
}

export interface OfflinePhoto {
  id: string;
  ticketId: string;
  blob: Blob;
  metadata: {
    fileName: string;
    mimeType: string;
    size: number;
    compressedSize: number;
    createdAt: string;
  };
  synced: boolean | number;
}

export interface OfflineSignature {
  id: string;
  ticketId: string;
  signatureData: string;
  signerName: string;
  signerRole?: string;
  createdAt: string;
  synced: boolean | number;
}

export interface OfflineVoiceNote {
  id: string;
  ticketId: string;
  audioBlob: string; // base64 encoded
  duration: number; // seconds
  createdAt: string;
  synced: boolean | number;
  transcription?: string;
}

type StoreName = 'tickets' | 'photos' | 'signatures' | 'pending_actions' | 'cache_metadata' | 'voice_notes';

let dbInstance: IDBDatabase | null = null;

export const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    if (dbInstance) {
      resolve(dbInstance);
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    
    request.onsuccess = () => {
      dbInstance = request.result;
      resolve(dbInstance);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      // Store per ticket creati offline
      if (!db.objectStoreNames.contains('tickets')) {
        const ticketStore = db.createObjectStore('tickets', { keyPath: 'id' });
        ticketStore.createIndex('synced', 'synced', { unique: false });
        ticketStore.createIndex('createdAt', 'createdAt', { unique: false });
      }

      // Store per foto
      if (!db.objectStoreNames.contains('photos')) {
        const photoStore = db.createObjectStore('photos', { keyPath: 'id' });
        photoStore.createIndex('ticketId', 'ticketId', { unique: false });
        photoStore.createIndex('synced', 'synced', { unique: false });
      }

      // Store per firme
      if (!db.objectStoreNames.contains('signatures')) {
        const signatureStore = db.createObjectStore('signatures', { keyPath: 'id' });
        signatureStore.createIndex('ticketId', 'ticketId', { unique: false });
        signatureStore.createIndex('synced', 'synced', { unique: false });
      }

      // Store per azioni pendenti
      if (!db.objectStoreNames.contains('pending_actions')) {
        const actionStore = db.createObjectStore('pending_actions', { keyPath: 'id' });
        actionStore.createIndex('type', 'type', { unique: false });
        actionStore.createIndex('createdAt', 'createdAt', { unique: false });
      }

      // Store per metadata cache
      if (!db.objectStoreNames.contains('cache_metadata')) {
        db.createObjectStore('cache_metadata', { keyPath: 'key' });
      }

      // Store per note vocali
      if (!db.objectStoreNames.contains('voice_notes')) {
        const voiceStore = db.createObjectStore('voice_notes', { keyPath: 'id' });
        voiceStore.createIndex('ticketId', 'ticketId', { unique: false });
        voiceStore.createIndex('synced', 'synced', { unique: false });
      }
    };
  });
};

// Generic CRUD operations
export const addItem = async <T>(storeName: StoreName, item: T): Promise<void> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.add(item);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
};

export const updateItem = async <T>(storeName: StoreName, item: T): Promise<void> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.put(item);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
};

export const getItem = async <T>(storeName: StoreName, id: string): Promise<T | undefined> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.get(id);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
};

export const getAllItems = async <T>(storeName: StoreName): Promise<T[]> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.getAll();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
};

export const getItemsByIndex = async <T>(
  storeName: StoreName, 
  indexName: string, 
  value: IDBValidKey | boolean
): Promise<T[]> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const store = transaction.objectStore(storeName);
    const index = store.index(indexName);
    // Convert boolean to number for IndexedDB compatibility
    const queryValue = typeof value === 'boolean' ? (value ? 1 : 0) : value;
    const request = index.getAll(queryValue as IDBValidKey);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
};

export const deleteItem = async (storeName: StoreName, id: string): Promise<void> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.delete(id);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
};

export const clearStore = async (storeName: StoreName): Promise<void> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.clear();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
};

// Get storage usage
export const getStorageUsage = async (): Promise<{
  tickets: number;
  photos: number;
  signatures: number;
  pendingActions: number;
  totalBytes: number;
}> => {
  const db = await initDB();
  
  const countStore = (storeName: StoreName): Promise<number> => {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.count();
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  };

  const [tickets, photos, signatures, pendingActions] = await Promise.all([
    countStore('tickets'),
    countStore('photos'),
    countStore('signatures'),
    countStore('pending_actions'),
  ]);

  // Estimate storage size
  let totalBytes = 0;
  if ('storage' in navigator && 'estimate' in navigator.storage) {
    const estimate = await navigator.storage.estimate();
    totalBytes = estimate.usage || 0;
  }

  return { tickets, photos, signatures, pendingActions, totalBytes };
};

// Cleanup old synced data
export const cleanupSyncedData = async (olderThanDays: number = 7): Promise<number> => {
  const db = await initDB();
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
  const cutoffISO = cutoffDate.toISOString();

  let deletedCount = 0;

  const cleanupStore = async (storeName: StoreName): Promise<number> => {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const syncedIndex = store.index('synced');
      const request = syncedIndex.openCursor(IDBKeyRange.only(true));
      let count = 0;

      request.onerror = () => reject(request.error);
      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        if (cursor) {
          const record = cursor.value;
          const recordDate = record.createdAt || record.metadata?.createdAt;
          if (recordDate && recordDate < cutoffISO) {
            cursor.delete();
            count++;
          }
          cursor.continue();
        } else {
          resolve(count);
        }
      };
    });
  };

  const results = await Promise.all([
    cleanupStore('tickets'),
    cleanupStore('photos'),
    cleanupStore('signatures'),
  ]);

  deletedCount = results.reduce((a, b) => a + b, 0);
  return deletedCount;
};
