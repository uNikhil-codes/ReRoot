/**
 * Zero-dependency IndexedDB media store for preserving uploaded local photos across page refreshes.
 * Falls back gracefully to in-memory Map if IndexedDB is blocked in private browsing.
 */
const DB_NAME = 'reroot_demo_media_v1';
const STORE_NAME = 'evidence_images';
const memoryFallback = new Map<string, string>();

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      resolve(null);
      return;
    }
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });
}

export async function saveMediaDataUrl(id: string, dataUrl: string): Promise<string> {
  memoryFallback.set(id, dataUrl);
  const db = await openDb();
  if (!db) return `idb:${id}`;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataUrl, id);
      tx.oncomplete = () => resolve(`idb:${id}`);
      tx.onerror = () => resolve(`idb:${id}`);
    } catch {
      resolve(`idb:${id}`);
    }
  });
}

export async function resolveMediaUrl(mediaRef: string): Promise<string> {
  if (!mediaRef.startsWith('idb:')) return mediaRef;
  const id = mediaRef.slice(4);
  if (memoryFallback.has(id)) return memoryFallback.get(id)!;
  const db = await openDb();
  if (!db) return '';
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => {
        const val = typeof req.result === 'string' ? req.result : '';
        if (val) memoryFallback.set(id, val);
        resolve(val);
      };
      req.onerror = () => resolve('');
    } catch {
      resolve('');
    }
  });
}

export async function clearAllMedia(): Promise<void> {
  memoryFallback.clear();
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
