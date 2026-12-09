// server/services/happyWanReferenceProbe.js
// ─────────────────────────────────────────────────────────────────────────────
// Server-side truth for HappyWan reference-video seconds.
//
// HappyWan bills reference video seconds at the selected output resolution's rate, so those
// seconds are money. Until now the submit route had to trust either a scalar duration hint or
// a flat "5s per clip" assumption, which could over- or under-bill a real clip badly.
//
// The client only sends reference *URLs* (already staged to public HTTPS), not durations, so
// this module downloads each staged clip through the SSRF-safe proxy fetcher, probes it with
// ffprobe (same `ffprobe-static` binary the Vivix service uses), and returns the real seconds.
//
// The SAME measurement serves both pricing paths:
//   - `POST /api/magi2/quote`  (what the customer is shown)
//   - `POST /api/magi2/generate` (what the customer is charged)
// so the preview can never quote a clip at one length while the charge bills another. Measured
// seconds are cached per URL (see `CACHE_TTL_MS`) and in-flight probes are de-duplicated, so the
// quote pays for the download once and the charge reuses the same number instead of re-fetching.
//
// Failure is never fatal: a clip that cannot be fetched or probed resolves to `null` and the
// caller falls back to its conservative assumption. Probing therefore only ever makes the
// price more accurate — it can never block a generation.
// ─────────────────────────────────────────────────────────────────────────────

import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import ffprobe from 'ffprobe-static';
import { fetchAllowedProxyResource } from '../utils/safeProxy.js';

const runProbe = promisify(execFile);

const FFPROBE_BIN = ffprobe?.path || 'ffprobe';

/** A reference clip is capped well below the 10-clip × 45s HappyWan ceiling. */
const MAX_REFERENCE_BYTES = 40 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 20000;
const PROBE_TIMEOUT_MS = 12000;
const PROBE_CONCURRENCY = 4;
/** Videos longer than this cannot be a legitimate reference; treat the probe as untrustworthy. */
const MAX_PLAUSIBLE_REFERENCE_SECONDS = 300;

/** A measured clip length is stable for a given URL — cache it so quote + charge agree cheaply. */
const CACHE_TTL_MS = 10 * 60 * 1000;
/** A failed probe may be a transient network blip, so retry it sooner rather than never. */
const CACHE_MISS_TTL_MS = 60 * 1000;
const CACHE_MAX_ENTRIES = 200;

/** url → { seconds: number|null, expiresAt: number } */
const durationCache = new Map();
/** url → Promise<number|null>, so concurrent quote/charge never download the same clip twice. */
const inFlight = new Map();

const isProbeableUrl = (url) => typeof url === 'string' && /^https:\/\//i.test(url.trim());

/**
 * Resolve after `promise` settles OR after `ms` milliseconds, whichever comes first.
 * Used to keep the quote endpoint responsive: a slow clip simply quotes at its declared
 * length while the probe keeps running in the background and warms the cache for the charge.
 */
function withDeadline(promise, ms) {
  if (!Number.isFinite(ms) || ms <= 0) return promise;
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    timer.unref?.();
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      () => { clearTimeout(timer); resolve(null); },
    );
  });
}

/**
 * Probe one staged reference video URL.
 * @returns {Promise<number|null>} exact seconds, or null when it could not be determined.
 */
async function probeReferenceUrl(url) {
  let directory = null;
  let input = null;
  try {
    const { buffer } = await fetchAllowedProxyResource(url, {
      maxBytes: MAX_REFERENCE_BYTES,
      timeoutMs: FETCH_TIMEOUT_MS,
    });
    if (!buffer?.length) return null;

    directory = await mkdtemp(join(tmpdir(), 'happywan-ref-'));
    input = join(directory, 'reference');
    await writeFile(input, buffer);

    // `-protocol_whitelist file` — the buffer is already local, so ffprobe must never be able
    // to follow a nested playlist or container reference out to the network (SSRF via file).
    const { stdout } = await runProbe(
      FFPROBE_BIN,
      [
        '-v', 'error',
        '-protocol_whitelist', 'file',
        '-show_entries', 'format=duration',
        '-of', 'json',
        input,
      ],
      { timeout: PROBE_TIMEOUT_MS, maxBuffer: 64 * 1024, windowsHide: true },
    );

    const seconds = Number(JSON.parse(stdout || '{}')?.format?.duration);
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > MAX_PLAUSIBLE_REFERENCE_SECONDS) {
      return null;
    }
    return +seconds.toFixed(2);
  } catch {
    return null;
  } finally {
    if (input) await rm(input, { force: true }).catch(() => {});
    if (directory) await rm(directory, { recursive: true, force: true }).catch(() => {});
  }
}

function readCachedDuration(url) {
  const hit = durationCache.get(url);
  if (!hit) return undefined;
  if (hit.expiresAt <= Date.now()) {
    durationCache.delete(url);
    return undefined;
  }
  return hit.seconds;
}

function writeCachedDuration(url, seconds) {
  if (durationCache.size >= CACHE_MAX_ENTRIES) {
    const oldest = durationCache.keys().next().value;
    if (oldest !== undefined) durationCache.delete(oldest);
  }
  durationCache.set(url, {
    seconds,
    expiresAt: Date.now() + (seconds === null ? CACHE_MISS_TTL_MS : CACHE_TTL_MS),
  });
}

/** Cache + in-flight de-duplication in front of the (expensive) download-and-probe. */
async function probeReferenceUrlCached(url) {
  const cached = readCachedDuration(url);
  if (cached !== undefined) return cached;

  const pending = inFlight.get(url);
  if (pending) return pending;

  const promise = probeReferenceUrl(url)
    .then((seconds) => {
      writeCachedDuration(url, seconds);
      return seconds;
    })
    .finally(() => { inFlight.delete(url); });
  inFlight.set(url, promise);
  return promise;
}

/**
 * Probe every staged reference video, preserving input order and length.
 *
 * The returned array always has EXACTLY the same length as `urls`: a `null` marks a clip whose
 * duration could not be established (unprobeable scheme, fetch failure, deadline exceeded), so
 * callers can align the result with their own per-clip fallbacks and never silently bill a
 * reference at zero.
 *
 * @param {string[]} urls staged public HTTPS reference video URLs
 * @param {{ concurrency?: number, deadlineMs?: number }} [options]
 *   `deadlineMs` caps the TOTAL time spent probing; clips not finished by then resolve to null
 *   (the background probe still completes and warms the cache for the charging path).
 * @returns {Promise<Array<number|null>>}
 */
export async function probeReferenceVideoDurations(urls = [], { concurrency = PROBE_CONCURRENCY, deadlineMs = 0 } = {}) {
  const list = Array.isArray(urls) ? urls : [];
  if (list.length === 0) return [];

  const results = new Array(list.length).fill(null);
  const targets = list
    .map((url, index) => ({ url: isProbeableUrl(url) ? url.trim() : '', index }))
    .filter((target) => target.url);
  if (targets.length === 0) return results;

  const startedAt = Date.now();
  const budgetMs = Number(deadlineMs) > 0 ? Number(deadlineMs) : 0;
  const limit = Math.max(1, Math.min(Number(concurrency) || PROBE_CONCURRENCY, targets.length));
  let cursor = 0;

  const workers = Array.from({ length: limit }, async () => {
    for (;;) {
      const at = cursor;
      cursor += 1;
      if (at >= targets.length) return;
      const { url, index } = targets[at];
      const remaining = budgetMs > 0 ? budgetMs - (Date.now() - startedAt) : 0;
      if (budgetMs > 0 && remaining <= 0) continue;
      results[index] = await withDeadline(probeReferenceUrlCached(url), remaining);
    }
  });

  await Promise.all(workers);
  return results;
}

/** Test/ops hook: forget every measured clip length. */
export function clearHappyWanReferenceProbeCache() {
  durationCache.clear();
  inFlight.clear();
}

export default probeReferenceVideoDurations;
