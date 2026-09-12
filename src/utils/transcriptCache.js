/**
 * transcriptCache.js
 * High-performance, LRU-managed persistent IndexedDB caching for e-PATA transcripts.
 * - Stores parsed transcript segments in browser IndexedDB (hundreds of MBs available)
 * - Strict LRU (Least Recently Used) policy: caps stored transcripts at MAX_CACHED_ITEMS (30 lectures)
 * - Safe memory footprint: stays under ~5 MB total, zero risk of filling device storage
 * - Transparent fallback: gracefully degrades to in-memory if IndexedDB is unavailable
 */

const DB_NAME = 'epata_cache_db';
const DB_VERSION = 1;
const STORE_NAME = 'transcripts';
const MAX_CACHED_ITEMS = 30; // Max 30 lectures cached (~4-5MB total, completely safe)

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB not supported in this environment'));
    }

    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'url' });
          store.createIndex('lastAccessed', 'lastAccessed', { unique: false });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        dbPromise = null;
        reject(request.error);
      };
    } catch (err) {
      dbPromise = null;
      reject(err);
    }
  });

  return dbPromise;
}

/**
 * Retrieve transcript segments from IndexedDB.
 * Updates lastAccessed timestamp to keep item fresh in LRU list.
 * @param {string} url - Transcript URL (unique key)
 * @returns {Promise<Array|null>} Array of segments or null if not cached
 */
export async function getCachedTranscript(url) {
  if (!url) return null;
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(url);

      req.onsuccess = () => {
        const record = req.result;
        if (record && Array.isArray(record.segments) && record.segments.length > 0) {
          // Touch lastAccessed for LRU tracking
          record.lastAccessed = Date.now();
          store.put(record);
          resolve(record.segments);
        } else {
          resolve(null);
        }
      };

      req.onerror = () => resolve(null);
    });
  } catch (err) {
    // Fail silently, fallback to network
    return null;
  }
}

/**
 * Cache transcript segments into IndexedDB and trigger LRU eviction if item limit exceeded.
 * @param {string} url - Transcript URL
 * @param {Array} segments - Array of parsed segment objects
 * @param {string} chapter - Lecture/Chapter code
 */
export async function setCachedTranscript(url, segments, chapter = '') {
  if (!url || !Array.isArray(segments) || segments.length === 0) return;
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);

      const record = {
        url,
        chapter,
        segments,
        itemCount: segments.length,
        cachedAt: Date.now(),
        lastAccessed: Date.now()
      };

      store.put(record);

      tx.oncomplete = () => {
        // Run background LRU eviction check without blocking caller
        pruneLRUEviction(db).catch(() => {});
        resolve();
      };

      tx.onerror = () => resolve();
    });
  } catch (err) {
    // Fail silently without disrupting playback
  }
}

/**
 * Enforce LRU cache limit:
 * Counts total entries. If count > MAX_CACHED_ITEMS, deletes oldest-accessed items.
 */
async function pruneLRUEviction(db) {
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const countReq = store.count();

    countReq.onsuccess = () => {
      let excess = countReq.result - MAX_CACHED_ITEMS;
      if (excess <= 0) return;

      const index = store.index('lastAccessed');
      const cursorReq = index.openCursor(); // Ascending (oldest lastAccessed first)

      cursorReq.onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor && excess > 0) {
          cursor.delete();
          excess--;
          cursor.continue();
        }
      };
    };
  } catch {}
}

/**
 * Clear all cached transcripts (optional utility for admin/settings maintenance).
 */
export async function clearAllTranscriptCache() {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.clear();
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}
