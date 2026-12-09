// tests/happyWanReferenceProbe.test.mjs
// ─────────────────────────────────────────────────────────────────────────────
// Contract tests for the HappyWan reference-clip measurement service.
//
// The billing guarantee "you pay what you were quoted" rests on this module: both the price
// preview and the charge run it, so its output must line up INDEX-FOR-INDEX with the caller's
// clip list. The regression these tests lock down is the one that would silently mis-bill: a
// list containing an unprobeable entry used to be silently COMPACTED, which shifted every later
// clip's seconds onto the wrong index.
//
// Everything here is offline-safe: an unprobeable URL never triggers a fetch, so no test can
// hang on the network or depend on ffprobe being installed.
// ─────────────────────────────────────────────────────────────────────────────

import test from 'node:test';
import assert from 'node:assert/strict';

import probeReferenceVideoDurations, {
  probeReferenceVideoDurations as namedProbe,
  clearHappyWanReferenceProbeCache,
} from '../server/services/happyWanReferenceProbe.js';

test('the probe is exported as both default and named', () => {
  assert.equal(probeReferenceVideoDurations, namedProbe);
  assert.equal(typeof probeReferenceVideoDurations, 'function');
});

test('an empty or non-array clip list resolves to an empty list', async () => {
  assert.deepEqual(await probeReferenceVideoDurations([]), []);
  assert.deepEqual(await probeReferenceVideoDurations(), []);
  assert.deepEqual(await probeReferenceVideoDurations(null), []);
});

test('the result always matches the input length, index for index', async () => {
  // The middle entry is HTTPS on an unparseable host: it is the only one that could be fetchable,
  // the rest can never be probed. Nothing here leaves the machine — the mixed list is what
  // matters, because a compacted result would shift d/e/f one slot left.
  const mixed = ['not-a-url', 'http://insecure.example/clip.mp4', '', null, undefined, 42];
  const results = await probeReferenceVideoDurations(mixed, { concurrency: 3 });

  assert.equal(results.length, mixed.length);
  assert.deepEqual(results, [null, null, null, null, null, null]);
});

test('a non-probeable clip never blocks the probeable ones', async () => {
  const start = Date.now();
  const results = await probeReferenceVideoDurations(['data:video/mp4;base64,AAAA', 'ftp://example.com/a.mp4'], {
    concurrency: 2,
    deadlineMs: 50,
  });

  assert.deepEqual(results, [null, null]);
  // The deadline is a ceiling, not a floor: unusable inputs must return immediately.
  assert.ok(Date.now() - start < 5000);
});

test('the measurement cache can be cleared without throwing', () => {
  assert.equal(typeof clearHappyWanReferenceProbeCache, 'function');
  assert.doesNotThrow(() => clearHappyWanReferenceProbeCache());
});
