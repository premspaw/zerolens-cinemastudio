import { useEffect, useRef, useState } from 'react';
import { getApiUrl } from '../../../../config/apiConfig';
import { isHappyWanVideoModel } from '../../../../config/cinemaVideoEngines';

/**
 * Debounce before asking the backend to price a HappyWan shot. Long enough that dragging a
 * duration slider does not fire one request per tick, short enough to feel live.
 */
const QUOTE_DEBOUNCE_MS = 320;

/**
 * Last backend-quoted credit price, keyed by model|resolution|duration|reference-signature.
 * Only the Studio layer reads it, so a Generate button outside the side panel can show the
 * authoritative number instead of inventing one. Entries are only ever written for an exact
 * reference signature, so a ref-less lookup never inherits a ref-inflated price.
 */
const quoteCache = new Map();
const cacheKey = (model, resolution, duration, clipsKey = '', purpose = '') =>
  `${String(model || '').toLowerCase()}|${String(resolution || '').toLowerCase()}|${Math.round(Number(duration) || 0)}|${purpose}|${clipsKey}`;

/** Credits quoted for this exact shot with NO reference video, or 0 when nothing is cached. */
export function getCachedHappyWanCredits(model, resolution, duration) {
  const credits = quoteCache.get(cacheKey(model, resolution, duration));
  return Number.isFinite(credits) && credits > 0 ? credits : 0;
}

/** Collapse the reference deck into the { url, duration } shape POST /api/magi2/quote expects. */
function toQuoteClips(videos) {
  if (!Array.isArray(videos)) return [];
  return videos
    .map((item) => {
      if (!item) return null;
      const url = typeof item === 'string' ? item : item.url;
      if (!url) return null;
      const seconds = Number(typeof item === 'object' ? item.duration : 0) || 0;
      return { url, duration: seconds };
    })
    .filter(Boolean);
}

/**
 * Backend-quoted HappyWan price for the current model / resolution / duration / references.
 *
 * The browser must never compute a HappyWan price: provider rates, the fixed USD→INR rate and
 * the duration margin tiers live only on the server (`server/config/happyWanPricing.js`) and are
 * admin-editable. This hook therefore treats the quote endpoint as the single source of truth and
 * returns the customer-safe projection (credits only — no API cost, FX rate or margin).
 *
 * `purpose` selects a server-side pricing profile. Motion Control passes 'motion_control' so the
 * quote is priced at its flat margin; it is part of the cache key so a Motion Control price can
 * never be reused as a Cinema price (or vice versa).
 */
export function useHappyWanQuote({ engine, resolution, duration, videos = [], enabled = true, purpose = '' }) {
  const [state, setState] = useState({ quote: null, loading: false, error: null });
  const requestRef = useRef(0);
  const videosRef = useRef(videos);
  videosRef.current = videos;

  const isHappyWan = Boolean(enabled) && isHappyWanVideoModel(engine);
  const normalizedPurpose = String(purpose || '').trim().toLowerCase();

  // Stable signature so a re-render with an equal deck does not trigger a new request.
  const clipsKey = toQuoteClips(videos)
    .map((clip) => `${clip.url}|${clip.duration}`)
    .join('~');

  useEffect(() => {
    if (!isHappyWan) {
      setState({ quote: null, loading: false, error: null });
      return undefined;
    }

    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    const controller = new AbortController();

    setState((prev) => ({ quote: prev.quote, loading: true, error: null }));

    const timer = setTimeout(async () => {
      try {
        const response = await fetch(getApiUrl('/api/magi2/quote'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: engine,
            resolution,
            duration,
            ...(normalizedPurpose ? { purpose: normalizedPurpose } : {}),
            videos: toQuoteClips(videosRef.current),
          }),
          signal: controller.signal,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Unable to price this generation.');
        if (requestId !== requestRef.current) return;
        const credits = Number(data.quote?.credits) || 0;
        if (credits > 0) {
          if (quoteCache.size > 64) quoteCache.clear();
          quoteCache.set(cacheKey(engine, resolution, duration, clipsKey, normalizedPurpose), credits);
        }
        setState({ quote: data.quote || null, loading: false, error: null });
      } catch (err) {
        if (controller.signal.aborted || requestId !== requestRef.current) return;
        setState({ quote: null, loading: false, error: err?.message || 'Unable to price this generation.' });
      }
    }, QUOTE_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isHappyWan, engine, resolution, duration, clipsKey, normalizedPurpose]);

  return { ...state, isHappyWan };
}
