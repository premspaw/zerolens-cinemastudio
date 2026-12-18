import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createCreditService } from '../services/creditService.js';
import createCreditsRouter from '../routes/creditsRoutes.js';
import createRemixRouter from '../routes/remixRoutes.js';
import createSeedanceRouter from '../routes/seedanceRoutes.js';

function createFakeSupabase({ initialProfiles = [] } = {}) {
  const profiles = new Map(initialProfiles.map((p) => [p.id, structuredClone(p)]));
  const transactions = [];
  let txCounter = 0;

  return {
    profiles,
    transactions,
    from(table) {
      if (table === 'profiles') {
        return {
          _filters: {},
          _patch: null,
          _upsertRow: null,
          select() { return this; },
          eq(col, val) { this._filters[col] = val; return this; },
          update(patch) { this._patch = patch; return this._execUpdateProxy(); },
          upsert(row) {
            const existing = profiles.get(row.id) || {};
            profiles.set(row.id, { ...existing, ...structuredClone(row) });
            return Promise.resolve({ data: profiles.get(row.id), error: null });
          },
          _execUpdateProxy() {
            const self = this;
            return {
              eq(col, val) {
                self._filters[col] = val;
                if (col === 'id' && profiles.has(val)) {
                  const next = { ...profiles.get(val), ...structuredClone(self._patch) };
                  profiles.set(val, next);
                  return Promise.resolve({ data: next, error: null });
                }
                return Promise.resolve({ data: null, error: null });
              }
            };
          },
          async maybeSingle() {
            const row = profiles.get(this._filters.id) || null;
            return { data: row ? structuredClone(row) : null, error: null };
          },
          async single() {
            const row = profiles.get(this._filters.id) || null;
            return { data: row ? structuredClone(row) : null, error: row ? null : { message: 'Not found' } };
          }
        };
      }

      if (table === 'shorts_transactions') {
        const filters = [];
        let rowLimit = Infinity;
        const execSelect = () => {
          let rows = transactions.filter((tx) => filters.every((fn) => fn(tx)));
          rows = rows.slice(-rowLimit).reverse();
          return { data: structuredClone(rows), error: null };
        };
        const builder = {
          select() { return builder; },
          eq(col, val) { filters.push((tx) => tx[col] === val); return builder; },
          lt(col, val) { filters.push((tx) => Number(tx[col]) < Number(val)); return builder; },
          lte(col, val) { filters.push((tx) => Number(tx[col]) <= Number(val)); return builder; },
          is(col, val) { filters.push((tx) => (val === null ? tx[col] == null : tx[col] === val)); return builder; },
          gte(col, val) { filters.push((tx) => tx[col] >= val); return builder; },
          order() { return builder; },
          limit(n) { rowLimit = n; return builder; },
          then(resolve, reject) { return Promise.resolve(execSelect()).then(resolve, reject); },
          insert(row) {
            const inserted = { id: `tx_${++txCounter}`, ...structuredClone(row) };
            transactions.push(inserted);
            return {
              select() { return this; },
              async maybeSingle() { return { data: structuredClone(inserted), error: null }; },
              async single() { return { data: structuredClone(inserted), error: null }; },
              then(resolve, reject) { return Promise.resolve({ data: inserted, error: null }).then(resolve, reject); }
            };
          },
          update(patch) {
            const upFilters = [];
            const applyUpdate = () => {
              const updated = [];
              for (const tx of transactions) {
                if (upFilters.every((fn) => fn(tx))) {
                  Object.assign(tx, structuredClone(patch));
                  updated.push(structuredClone(tx));
                }
              }
              return { data: updated, error: null };
            };
            const upBuilder = {
              eq(col, val) { upFilters.push((tx) => tx[col] === val); return upBuilder; },
              is(col, val) { upFilters.push((tx) => (val === null ? tx[col] == null : tx[col] === val)); return upBuilder; },
              select() { return upBuilder; },
              then(resolve, reject) { return Promise.resolve(applyUpdate()).then(resolve, reject); }
            };
            return upBuilder;
          },
          async maybeSingle() {
            const res = execSelect();
            return { data: res.data[0] || null, error: null };
          }
        };
        return builder;
      }

      return {
        select() { return this; },
        eq() { return this; },
        maybeSingle: async () => ({ data: null, error: null }),
        insert: async () => ({ data: null, error: null })
      };
    }
  };
}

async function withServer(mountFn, fn) {
  const app = express();
  app.use(express.json());
  mountFn(app);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('creditService unifies balance, fractional shorts, concurrent locking, and auto-refund', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const db = createFakeSupabase({
    initialProfiles: [{
      id: userId,
      email: 'creator@example.com',
      tier: 'PRO',
      role: 'user',
      shorts_balance: 100,
      brand_voice: { fractional_shorts: 0 }
    }]
  });
  const svc = createCreditService({ supabaseAdmin: db, supabase: db });

  // Concurrent spends serialize cleanly without race loss
  const results = await Promise.all([
    svc.consumeCredits(userId, 10, 'test_1'),
    svc.consumeCredits(userId, 10, 'test_2'),
    svc.consumeCredits(userId, 10, 'test_3'),
    svc.consumeCredits(userId, 10, 'test_4'),
    svc.consumeCredits(userId, 10, 'test_5')
  ]);
  assert.equal(results.length, 5);
  assert.equal(results[4].newBalance, 50);

  // Fractional deduction & exact summary
  await svc.consumeCredits(userId, 2.5, 'fractional_voice');
  const summary = await svc.getUserCreditSummary(userId);
  assert.equal(summary.balance, 47.5);
  assert.equal(summary.shortsBalance, 47);
  assert.equal(summary.fractionalShorts, 0.5);

  // Refund restores exact balance and writes positive integer audit row
  const refunded = await svc.refundCredits(userId, 2.5, 'fractional_voice_refund');
  assert.equal(refunded.refunded, true);
  assert.equal(refunded.newBalance, 50);
  const summaryAfterRefund = await svc.getUserCreditSummary(userId);
  assert.equal(summaryAfterRefund.balance, 50);
  const lastTx = db.transactions[db.transactions.length - 1];
  assert.equal(Number.isInteger(lastTx.amount), true);
  assert.ok(lastTx.amount >= 1);
});

test('creditService prevents double-charging via claimOrCreateSpend and blocks expired/free-limit overruns', async () => {
  const userId = '22222222-2222-4222-8222-222222222222';
  const expiredUserId = '33333333-3333-4333-8333-333333333333';
  const db = createFakeSupabase({
    initialProfiles: [
      {
        id: userId,
        email: 'free@example.com',
        tier: 'FREE',
        role: 'user',
        shorts_balance: 60,
        brand_voice: { free_image_credits: 10, free_video_credits: 50 }
      },
      {
        id: expiredUserId,
        email: 'expired@example.com',
        tier: 'PRO',
        role: 'user',
        shorts_balance: 200,
        credits_expires_at: new Date(Date.now() - 60_000).toISOString(),
        brand_voice: {}
      }
    ]
  });
  const svc = createCreditService({ supabaseAdmin: db, supabase: db });

  // Client pre-spends 5, then generator calls claimOrCreateSpend for 5 -> only deducted once
  const spendRes = await svc.consumeCredits(userId, 5, 'cinematic_image_generation', { claimable: true });
  assert.equal(spendRes.newBalance, 55);
  await svc.claimOrCreateSpend(userId, 5, 'cinematic_image_generation');
  const midSummary = await svc.getUserCreditSummary(userId);
  assert.equal(midSummary.balance, 55);
  assert.equal(midSummary.freeImageCredits, 5);

  // Free user cannot spend remaining 50 video-reserved credits on images
  await assert.rejects(
    svc.consumeCredits(userId, 6, 'cinematic_image_generation'),
    (err) => err?.status === 402
  );

  // Refunding the image credit restores free_image_credits (capped at 5 Coins on free tier)
  await svc.refundCredits(userId, 5, 'cinematic_image_generation_refund');
  const afterRefund = await svc.getUserCreditSummary(userId);
  assert.equal(afterRefund.balance, 60);
  assert.equal(afterRefund.freeImageCredits, 5);

  // Expired credits show 0 and block spending
  const expiredSummary = await svc.getUserCreditSummary(expiredUserId);
  assert.equal(expiredSummary.isExpired, true);
  assert.equal(expiredSummary.balance, 0);
  await assert.rejects(
    svc.consumeCredits(expiredUserId, 1, 'test_spend'),
    (err) => err?.status === 402
  );

  // Security regression: a small 1-credit spend MUST NOT claim a 120-credit generation
  const attackerId = '77777777-7777-4777-8777-777777777777';
  db.profiles.set(attackerId, {
    id: attackerId,
    email: 'attacker@example.com',
    tier: 'PRO',
    role: 'user',
    shorts_balance: 200,
    brand_voice: { fractional_shorts: 0 }
  });
  await svc.consumeCredits(attackerId, 1, 'cinematic_video_generation', { claimable: true });
  await svc.claimOrCreateSpend(attackerId, 120, 'cinematic_video_generation');
  const attackerSummary = await svc.getUserCreditSummary(attackerId);
  assert.equal(attackerSummary.balance, 79, '1-credit spend must not claim a 120-credit charge');
});

test('creditsRoutes exposes unified GET /api/credits/balance, POST /api/credits/spend, and enforces 403 on /credits/refund', async () => {
  const userId = '44444444-4444-4444-8444-444444444444';
  const db = createFakeSupabase({
    initialProfiles: [{
      id: userId,
      email: 'pro@example.com',
      tier: 'PRO',
      role: 'user',
      shorts_balance: 80,
      brand_voice: { fractional_shorts: 0 }
    }]
  });
  const svc = createCreditService({ supabaseAdmin: db, supabase: db });
  const creditsRouter = createCreditsRouter({
    requireAuth: async () => ({ id: userId, email: 'pro@example.com', user_metadata: {} }),
    supabaseAdmin: db,
    supabase: db,
    consumeCredits: svc.consumeCredits,
    getUserCreditSummary: svc.getUserCreditSummary
  });

  await withServer((app) => app.use('/api', creditsRouter), async (baseUrl) => {
    const balResp = await fetch(`${baseUrl}/api/credits/balance`);
    assert.equal(balResp.status, 200);
    const balJson = await balResp.json();
    assert.equal(balJson.balance, 80);

    const spendResp = await fetch(`${baseUrl}/api/credits/spend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 15, reason: 'studio_gen' })
    });
    assert.equal(spendResp.status, 200);
    const spendJson = await spendResp.json();
    assert.equal(spendJson.newBalance, 65);

    const balResp2 = await fetch(`${baseUrl}/api/credits/balance`);
    assert.equal((await balResp2.json()).balance, 65);

    // Issue refund via service and verify /api/credits/history returns user ledger with both debit & refund
    await svc.refundCredits(userId, 15, 'studio_gen_refund');
    const histResp = await fetch(`${baseUrl}/api/credits/history`);
    assert.equal(histResp.status, 200);
    const histJson = await histResp.json();
    assert.equal(histJson.success, true);
    assert.equal(histJson.transactions.length, 2);
    assert.ok(histJson.transactions.some((tx) => tx.amount === -15 && tx.action_type === 'studio_gen'));
    assert.ok(histJson.transactions.some((tx) => tx.amount === 15 && tx.action_type === 'studio_gen_refund'));

    const refundResp = await fetch(`${baseUrl}/api/credits/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 15, reason: 'client_hack' })
    });
    assert.equal(refundResp.status, 403);
  });
});

test('seedanceRoutes refunds automatically on sync and async generation failure', async () => {
  const userId = '66666666-6666-4666-8666-666666666666';
  const db = createFakeSupabase({
    initialProfiles: [{
      id: userId,
      email: 'seedance@example.com',
      tier: 'PRO',
      role: 'user',
      shorts_balance: 200,
      brand_voice: { fractional_shorts: 0 }
    }]
  });
  const svc = createCreditService({ supabaseAdmin: db, supabase: db });
  const seedanceRouter = createSeedanceRouter({
    requireAuth: async () => ({ id: userId, email: 'seedance@example.com' }),
    supabaseAdmin: db,
    supabase: db,
    consumeCredits: svc.consumeCredits,
    refundCredits: svc.refundCredits,
    claimOrCreateSpend: svc.claimOrCreateSpend,
    resolveToPublicUrl: async (u) => u
  });

  const oldArk = process.env.ARK_API_KEY;
  const oldKie = process.env.KIE_API_KEY;
  const oldFetch = globalThis.fetch;
  await withServer((app) => app.use('/api', seedanceRouter), async (baseUrl) => {
    try {
      // 1. Sync failure when provider keys are missing -> charges & immediately refunds back to 100
      delete process.env.ARK_API_KEY;
      delete process.env.KIE_API_KEY;
      const syncFail = await oldFetch(`${baseUrl}/api/seedance/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ engine: 'seedace', prompt: 'Test', duration: 5, resolution: '720p' })
      });
      assert.equal(syncFail.status, 500);
      assert.equal((await svc.getUserCreditSummary(userId)).balance, 200);

      // 2. Async Kie task fails during /seedance/status/:id -> idempotent refund back to 100
      process.env.KIE_API_KEY = 'fake-kie-key';
      globalThis.fetch = async (url, init) => {
        const u = String(url);
        if (u.includes('api.kie.ai/api/v1/jobs/createTask')) {
          return new Response(JSON.stringify({ code: 200, data: { taskId: 'kie-fail-999' } }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
          });
        }
        if (u.includes('api.kie.ai/api/v1/jobs/recordInfo')) {
          return new Response(JSON.stringify({ code: 200, data: { state: 'fail', failMsg: 'Provider internal error' } }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
          });
        }
        return oldFetch(url, init);
      };

      const startResp = await oldFetch(`${baseUrl}/api/seedance/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ engine: 'seedace', prompt: 'Test async fail', duration: 5, resolution: '720p' })
      });
      assert.equal(startResp.status, 200);
      const startJson = await startResp.json();
      assert.equal(startJson.requestId, 'kie-fail-999');
      assert.equal((await svc.getUserCreditSummary(userId)).balance, 140); // 200 - 60 (1 Coin = ₹2)

      const poll1 = await (await oldFetch(`${baseUrl}/api/seedance/status/kie-fail-999?engine=seedace`)).json();
      assert.equal(poll1.status, 'failed');
      assert.equal(poll1.refunded, true);
      assert.equal((await svc.getUserCreditSummary(userId)).balance, 200);

      const poll2 = await (await oldFetch(`${baseUrl}/api/seedance/status/kie-fail-999?engine=seedace`)).json();
      assert.equal(poll2.refunded, false);
      assert.equal((await svc.getUserCreditSummary(userId)).balance, 200);
    } finally {
      globalThis.fetch = oldFetch;
      if (oldArk === undefined) delete process.env.ARK_API_KEY;
      else process.env.ARK_API_KEY = oldArk;
      if (oldKie === undefined) delete process.env.KIE_API_KEY;
      else process.env.KIE_API_KEY = oldKie;
    }
  });
});

test('remixRoutes charges flat per-job rates and idempotently refunds on async & sync failure', async () => {
  const userId = '55555555-5555-4555-8555-555555555555';
  const db = createFakeSupabase({
    initialProfiles: [{
      id: userId,
      email: 'remix@example.com',
      tier: 'PRO',
      role: 'user',
      shorts_balance: 100,
      brand_voice: { fractional_shorts: 0 }
    }]
  });
  const svc = createCreditService({ supabaseAdmin: db, supabase: db });
  const jobStore = new Map();

  const remixRouter = createRemixRouter({
    requireAuth: async () => ({ id: userId, email: 'remix@example.com' }),
    supabaseAdmin: db,
    supabase: db,
    consumeCredits: svc.consumeCredits,
    refundCredits: svc.refundCredits,
    resolveToPublicUrl: async (u) => u,
    getJobStatus: async (id) => jobStore.get(id) || null,
    updateJobStatus: async (id, status, data = {}) => {
      jobStore.set(id, { ...(jobStore.get(id) || {}), ...data, status });
    }
  });

  const oldHf = process.env.HF_CREDENTIALS;
  const oldFetch = globalThis.fetch;
  await withServer((app) => app.use('/api/remix', remixRouter), async (baseUrl) => {
    try {
      // 1. Simulate sync failure (missing HF_CREDENTIALS) after deducting 63 credits for 720p motion-transfer
      delete process.env.HF_CREDENTIALS;
      delete process.env.HF_KEY;
      const failResp = await oldFetch(`${baseUrl}/api/remix/motion-transfer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: 'Test transfer',
          video_url: 'https://example.com/driving.mp4',
          image_urls: ['https://example.com/char.png'],
          resolution: '720p'
        })
      });
      assert.equal(failResp.status, 500);
      // Should have deducted 63 and automatically refunded back to 100!
      const summaryAfterSyncFail = await svc.getUserCreditSummary(userId);
      assert.equal(summaryAfterSyncFail.balance, 100);

      // 2. Simulate async job deducted 63 credits and then failing on status poll -> refunded ONCE even if polled twice
      await svc.consumeCredits(userId, 63, 'remix_motion_transfer_720p');
      jobStore.set('req-fail-123', {
        userId,
        status: 'processing',
        cost: 63,
        creditKey: 'remix_motion_transfer_720p',
        refunded: false
      });

      process.env.HF_CREDENTIALS = 'keyid:secret';
      globalThis.fetch = async (url, init) => {
        if (String(url).startsWith('https://api.higgsfield.ai/')) {
          return new Response(JSON.stringify({ status: 'failed', error: 'Upstream failure' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
          });
        }
        return oldFetch(url, init);
      };

      const poll1 = await oldFetch(`${baseUrl}/api/remix/status/req-fail-123`);
      const poll1Json = await poll1.json();
      assert.equal(poll1Json.status, 'failed');
      assert.equal(poll1Json.refunded, true);
      assert.equal((await svc.getUserCreditSummary(userId)).balance, 100);

      // Repeated poll must NOT double-refund!
      const poll2 = await oldFetch(`${baseUrl}/api/remix/status/req-fail-123`);
      const poll2Json = await poll2.json();
      assert.equal(poll2Json.refunded, false);
      assert.equal((await svc.getUserCreditSummary(userId)).balance, 100);
    } finally {
      globalThis.fetch = oldFetch;
      if (oldHf === undefined) delete process.env.HF_CREDENTIALS;
      else process.env.HF_CREDENTIALS = oldHf;
    }
  });
});
