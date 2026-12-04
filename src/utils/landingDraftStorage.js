// Persistent storage for Landing Page Quick-Create UGC Free Trial Draft
// Uses IndexedDB (so up to 3 uploaded Base64 photos never exceed sessionStorage's 5MB quota)
// with a lightweight sessionStorage flag so App.jsx knows synchronously if a draft is waiting.

const DB_NAME = 'zerolens_landing_draft_db';
const STORE_NAME = 'drafts';
const DRAFT_KEY = 'pending_ugc_free_trial';
const SESSION_FLAG_KEY = 'zerolens_has_pending_landing_draft';

function openDraftDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export function hasPendingLandingDraftFlag() {
  try {
    return sessionStorage.getItem(SESSION_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

export async function savePendingLandingDraft(draft) {
  if (!draft) return;
  try {
    sessionStorage.setItem(SESSION_FLAG_KEY, '1');
  } catch {
    // Ignore storage flag errors
  }
  try {
    const db = await openDraftDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ ...draft, savedAt: Date.now() }, DRAFT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback for restricted private-browsing environments without IndexedDB
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, savedAt: Date.now() }));
    } catch {
      // Best-effort fallback
    }
  }
}

export async function loadPendingLandingDraft() {
  let result = null;
  try {
    const db = await openDraftDb();
    result = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const getReq = tx.objectStore(STORE_NAME).get(DRAFT_KEY);
      getReq.onsuccess = () => resolve(getReq.result || null);
      getReq.onerror = () => reject(getReq.error);
    });
    db.close();
  } catch {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      result = raw ? JSON.parse(raw) : null;
    } catch {
      result = null;
    }
  }

  // Expire stale drafts older than 2 hours
  if (result && result.savedAt && Date.now() - result.savedAt > 2 * 60 * 60 * 1000) {
    await clearPendingLandingDraftStorage();
    return null;
  }
  return result;
}

export async function loadPendingLandingDraftForUser(user) {
  if (!user?.email) return null;
  const draft = await loadPendingLandingDraft();
  if (!draft) return null;
  const email = user.email.trim().toLowerCase();
  if (draft.signupEmail) return draft.signupEmail === email ? draft : null;
  return hasPendingLandingDraftFlag() ? draft : null;
}

export async function clearPendingLandingDraftStorage() {
  try {
    sessionStorage.removeItem(SESSION_FLAG_KEY);
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Ignore
  }
  try {
    const db = await openDraftDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(DRAFT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // Ignore
  }
}
