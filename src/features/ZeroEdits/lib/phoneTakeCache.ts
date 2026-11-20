export interface CachedPhoneTake {
  sessionId: string;
  blob: Blob;
  fileName: string;
  mimeType: string;
  script: string;
  title: string;
  duration: number;
  savedAt: number;
  nonce?: string;
  cuttingPace?: "fast" | "normal" | "slow";
  templateId?: string;
}

const DB_NAME = "zeroLensPhoneTakeCache";
const STORE_NAME = "takes";
const DB_VERSION = 1;
const MAX_AGE_MS = 15 * 60 * 1000;

function openCacheDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "sessionId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB"));
  });
}

export async function savePhoneTakeToCache(
  entry: Omit<CachedPhoneTake, "savedAt">
): Promise<void> {
  try {
    const db = await Promise.race([
      openCacheDb(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("IDB open timeout")), 1500)
      ),
    ]);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put({ ...entry, savedAt: Date.now() });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error || new Error("Failed to write take cache"));
      };
    });
  } catch {
    // Best-effort cache; network fallback remains available.
  }
}

export async function loadPhoneTakeFromCache(
  sessionId: string
): Promise<CachedPhoneTake | null> {
  try {
    const db = await Promise.race([
      openCacheDb(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("IDB open timeout")), 1500)
      ),
    ]);
    return await new Promise<CachedPhoneTake | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(sessionId);
      req.onsuccess = () => {
        const result = req.result as CachedPhoneTake | undefined;
        db.close();
        if (!result || !result.blob || result.blob.size === 0) {
          resolve(null);
          return;
        }
        if (Date.now() - result.savedAt > MAX_AGE_MS) {
          void deletePhoneTakeFromCache(sessionId);
          resolve(null);
          return;
        }
        resolve(result);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function deletePhoneTakeFromCache(sessionId: string): Promise<void> {
  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(sessionId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore cleanup failures.
  }
}

