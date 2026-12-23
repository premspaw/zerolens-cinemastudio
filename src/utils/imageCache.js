/**
 * In-memory decoded image cache & request deduplicator.
 * Ensures already-loaded previews render in <16ms with zero duplicate network fetches.
 */

const decodedUrls = new Set();
const inFlightLoads = new Map();
const MAX_TRACKED_URLS = 400;

function trackDecoded(url) {
  if (!url) return;
  if (decodedUrls.size >= MAX_TRACKED_URLS) {
    const oldest = decodedUrls.values().next().value;
    if (oldest) decodedUrls.delete(oldest);
  }
  decodedUrls.add(url);
}

export function isImageCached(url) {
  return Boolean(url && decodedUrls.has(url));
}

export function markImageCached(url) {
  if (url) trackDecoded(url);
}

/**
 * Deduplicates background image preloading & decoding so multiple components or
 * rapid clicks never trigger duplicate HTTP requests for the same URL.
 */
export function preloadImage(url) {
  if (!url || typeof window === 'undefined') return Promise.resolve(false);
  if (decodedUrls.has(url)) return Promise.resolve(true);

  const existing = inFlightLoads.get(url);
  if (existing) return existing;

  const promise = new Promise((resolve) => {
    const img = new window.Image();
    img.decoding = 'async';
    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        }
      } catch {
        // decode() can reject on some SVG/data URLs even when loaded
      }
      trackDecoded(url);
      inFlightLoads.delete(url);
      resolve(true);
    };
    img.onerror = () => {
      inFlightLoads.delete(url);
      resolve(false);
    };
    img.src = url;
  });

  inFlightLoads.set(url, promise);
  return promise;
}
