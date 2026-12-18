import test from 'node:test';
import assert from 'node:assert/strict';
import { mountEditTableAiRoutes } from '../routes/edits/subrouters/editTableAiRoutes.js';
import { callEditorModel } from '../routes/edits/subrouters/editTableModel.js';

function configure(t, key, value) {
  const previous = process.env[key];
  process.env[key] = value;
  t.after(() => {
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
  });
}

async function request(engine) {
  const routes = new Map();
  const charges = [];
  mountEditTableAiRoutes({ post: (path, fn) => routes.set(path, fn) }, {
    deps: {}, consumeCredits: (...args) => charges.push(args),
  });
  const res = { status(code) { this.code = code; return this; }, json(body) { return body; } };
  const body = await routes.get('/edit-table/hydrogen-agent')({
    headers: { 'x-user-id': 'test' },
    body: { engine, mode: 'edit', message: 'Trim 2s to 4s', editDuration: 10 },
  }, res);
  assert.equal(res.code, 502);
  assert.equal(body.success, false);
  assert.equal(body.code, 'EDITOR_MODEL_ERROR');
  assert.equal(body.operations, undefined);
  assert.deepEqual(charges, []);
  return body.error;
}

test('OpenAI quota failure does not retry Gemini, charge or execute a local trim', async t => {
  configure(t, 'OPENAI_API_KEY', 'test-only');
  configure(t, 'OPENAI_API_BASE_URL', 'https://example.invalid/v1');
  const calls = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: { message: 'Private billing details should stay hidden', code: 'insufficient_quota' } }, { status: 429 }));
  const message = await request('codex');
  assert.equal(calls.mock.callCount(), 1);
  assert.match(message, /OpenAI.*billing.*Try another model/);
  assert.doesNotMatch(message, /Private/);
});

test('unknown selection never runs a default engine', async t => {
  const calls = t.mock.method(globalThis, 'fetch', async () => { throw Error('Unexpected call'); });
  await assert.rejects(callEditorModel({engine:'unsupported'}), /Try another model/);
  assert.equal(calls.mock.callCount(), 0);
});
