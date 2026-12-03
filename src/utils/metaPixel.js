/**
 * Meta Pixel + Conversions API (CAPI) client helper with event_id deduplication.
 *
 * Fires browser-side `window.fbq('track', ...)` AND relays the same `event_id`,
 * `_fbp`, and `_fbc` identifiers to `/api/meta/capi` so Meta Events Manager
 * deduplicates browser + server events cleanly.
 */

import { getApiUrl } from '../config/apiConfig';

export const META_PIXEL_ID = '937740248650918';

function readCookie(name) {
  if (typeof document === 'undefined') return undefined;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

function getFbc() {
  const fromCookie = readCookie('_fbc');
  if (fromCookie) return fromCookie;
  if (typeof window === 'undefined') return undefined;
  try {
    const fbclid = new URLSearchParams(window.location.search).get('fbclid');
    if (fbclid) {
      const fbc = `fb.1.${Date.now()}.${fbclid}`;
      // Persist _fbc first-party cookie (90 days, case-sensitive per Meta best practice)
      const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `_fbc=${fbc}; path=/; max-age=7776000; SameSite=Lax${secureFlag}`;
      return fbc;
    }
  } catch {
    // ignore URL parse errors
  }
  return undefined;
}

export function generateMetaEventId(prefix = 'zl') {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function trackMetaEvent(
  eventName,
  customData = {},
  { userData = {}, eventId, sendToCapi = true } = {}
) {
  if (typeof window === 'undefined' || !eventName) return null;

  const resolvedEventId = eventId || generateMetaEventId(eventName.toLowerCase());

  // 1. Browser Meta Pixel (fbq)
  try {
    if (typeof window.fbq === 'function') {
      const hasCustomData = customData && Object.keys(customData).length > 0;
      if (hasCustomData) {
        window.fbq('track', eventName, customData, { eventID: resolvedEventId });
      } else {
        window.fbq('track', eventName, {}, { eventID: resolvedEventId });
      }
    }
  } catch (err) {
    console.debug('[MetaPixel] fbq track error:', err);
  }

  // 2. Server-side Meta Conversions API (deduplicated via matching event_id)
  if (sendToCapi) {
    try {
      const payload = {
        eventName,
        eventId: resolvedEventId,
        eventSourceUrl: window.location.href,
        fbp: readCookie('_fbp'),
        fbc: getFbc(),
        customData,
        userData,
      };
      fetch(getApiUrl('/api/meta/capi'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Never block UI for analytics
    }
  }

  return resolvedEventId;
}

export function trackMetaPageView(userData = {}) {
  return trackMetaEvent('PageView', {}, { userData, sendToCapi: true });
}
