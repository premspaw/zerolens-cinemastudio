import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { once } from 'node:events';
import express from 'express';
import { Jimp } from 'jimp';
import { createClient } from '@supabase/supabase-js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { Queue, Worker } from 'bullmq';
import { createBullRedisConnection, isRedisReachable } from '../../lib/redisConfig.js';
import { generateAccessToken } from '../auth/oauthHandler.js';
import { createCreditService } from '../../services/creditService.js';
import { createImageGenerationService } from '../../services/imageGenerationService.js';
import { createOmniService } from '../../routes/omniRoutes.js';
import createMcpRouter from '../../routes/mcpRoutes.js';
import { processMcpVideoJob, MCP_VIDEO_JOB } from '../videoJobs.js';
import { renderMcpVideo } from '../tools/videoTools.js';
import { getOmniFlashQuote, OMNI_ENGINE, OMNI_MODEL } from '../../../src/config/omniFlash.js';
import { CURATED_TEMPLATE_ORDER, readAnimationDraft } from '../../../src/config/animationTemplates.js';

const previousSecret = process.env.ZEROLENS_MCP_SECRET;
before(() => { process.env.ZEROLENS_MCP_SECRET = randomUUID(); });
after(() => {
  if (previousSecret === undefined) delete process.env.ZEROLENS_MCP_SECRET;
  else process.env.ZEROLENS_MCP_SECRET = previousSecret;
});

const owner = 'test-creator';
const cdn = 'https://cdn.zerolens.in';
const videoUrl = cdn + '/final.mp4';
const redisUrl = process.env.MCP_TEST_REDIS_URL;
const frames = [cdn + '/start.png', cdn + '/end.png'];
const videoParams = {
  prompt: 'Dolly forward', engine: 'omni-flash-1.1', duration: 5, aspect_ratio: '9:16',
  first_frame_url: frames[0], last_frame_url: frames[1], generate_audio: true,
  userId: 'intruder', subject: 'intruder', creditCost: 0.01, isAdmin: true, prepaid: true
};

// The Supabase SDK builds real PostgREST requests (including thenable inserts).
// Keep only the database and paid provider/storage boundaries local.
function database() {
  const profile = { id: owner, role: 'user', tier: 'PRO', shorts_balance: 200, brand_voice: {} };
  const txs = [], assets = [];
  const db = createClient('https://test.invalid', 'fixture-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (url, options) => {
      const { pathname, searchParams } = new URL(url);
      const table = pathname.split('/').pop();
      if (pathname === '/auth/v1/user') return Response.json({ message: 'Invalid token' }, { status: 401 });
      const body = options.body ? JSON.parse(options.body) : null;
      if (table === 'profiles') {
        assert.equal(searchParams.get('id'), 'eq.' + owner);
        if (options.method === 'PATCH') Object.assign(profile, body);
        return Response.json([profile]);
      }
      if (table === 'shorts_transactions') {
        if (body) txs.push(body);
        return Response.json(body ? [{ id: txs.length }] : txs);
      }
      if (table === 'assets') {
        if (body) {
          assets.push(...body);
          if (body[0].metadata.source === 'mcp_sfx') return Response.json({ message: 'gallery unavailable' }, { status: 503 });
        }
        return Response.json([]);
      }
      throw new Error('Unexpected database request');
    }}
  });
  return { db, profile, txs, assets };
}

async function integration(t, useRedis = false) {
  const { db, profile, txs, assets } = database();
  const statuses = new Map(), requests = [], uploads = [], inputs = [];
  const images = await Promise.all([0x0099FFFF, 0x66AA33FF].map(color =>
    new Jimp({ width: 32, height: 32, color }).getBuffer('image/png')));
  let nextImage = 0;
  const nativeFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const url = new URL(input.url || input);
    if (url.hostname === '127.0.0.1') return nativeFetch(input, init);
    assert.equal(url.hostname, 'aiplatform.googleapis.com');
    const request = JSON.parse(init.body);
    requests.push(request);
    if (request.input[0].content.some(p => p.text?.includes('force failure'))) {
      return Response.json({ error: { message: 'fixture renderer failed' } }, { status: 500 });
    }
    return Response.json({ steps: [{ type: 'model_output', content: [{ type: 'video', data: 'bXA0' }] }] });
  });

  const deps = {
    supabaseAdmin: db,
    ...createCreditService({ supabaseAdmin: db }),
    ...createImageGenerationService({
      getOpenAIClient: () => ({ images: { generate: async () =>
        ({ data: [{ b64_json: images[nextImage].toString('base64') }] }) } }),
      uploadImageToSupabase: async (_, userId) => {
        assert.equal(userId, owner);
        return frames[nextImage++];
      }
    }),
    synthesizeGoogleTts: async () => ({ audioBuffer: Buffer.from('RIFF') }),
    elevenLabsGenerateSoundEffect: async () => ({ audioBuffer: Buffer.from('ID3') }),
    storageService: { uploadToGCS: async (_, key) => cdn + '/' + key },
    requireAuth: async req => {
      if (req.headers.authorization === 'Bearer website-fixture') return { id: owner };
      throw new Error('No website session');
    },
    claimOrCreateSpend: async (userId, amount, reason) => {
      assert.equal(reason, 'cinematic_video_generation');
      await deps.consumeCredits(userId, amount, reason);
    },
    getVertexToken: async () => 'fixture', resolveGoogleApiKey: async () => 'fixture',
    VERTEX_KEY: { project_id: 'fixture' },
    broadcastProgress() {}, broadcastComplete() {},
    fetchAllowedProxyResource: async url => {
      inputs.push(url);
      return { buffer: images[frames.indexOf(url)], contentType: 'image/png' };
    },
    uploadVideoToSupabase: async (...args) => { uploads.push(args); return videoUrl; },
    updateJobStatus: async (id, state, data, error) =>
      statuses.set(id, { ...statuses.get(id), ...data, state, error }),
    getJobStatus: async id => statuses.get(id)
  };
  const omni = createOmniService(deps);
  deps.generateMcpOmni = omni.generateMcpOmni;
  if (useRedis) {
    assert.match(redisUrl, /^redis:\/\/127\.0\.0\.1:\d+\/?$/, 'Use only isolated loopback Redis');
    assert.equal(await isRedisReachable(redisUrl), true);
    const connection = await createBullRedisConnection(redisUrl);
    const name = 'mcp-test-' + randomUUID();
    const queue = deps.videoQueue = new Queue(name, { connection });
    deps.getJobStatus = async id => JSON.parse(await connection.get(name + ':status:' + id));
    deps.updateJobStatus = async (id, state, data, error) => {
      const previous = await deps.getJobStatus(id);
      await connection.set(name + ':status:' + id, JSON.stringify({ ...previous, ...data, state, error }), 'EX', 60);
    };
    const worker = new Worker(name, job => {
      assert.equal(job.name, MCP_VIDEO_JOB);
      return processMcpVideoJob(job, deps, renderMcpVideo);
    }, { connection });
    t.after(async () => {
      await worker.close();
      await queue.close();
      connection.disconnect();
    });
    await Promise.all([queue.waitUntilReady(), worker.waitUntilReady()]);
  }

  const app = express();
  app.use(express.json());
  app.use('/api/mcp', createMcpRouter(deps));
  app.use('/api', omni.router);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  t.after(() => { server.closeAllConnections(); server.close(); });
  async function connect(sub, name = 'zerolens-test') {
    const token = generateAccessToken({ sub });
    const client = new Client({ name, version: '1.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(base + '/api/mcp'), {
      requestInit: { headers: { Authorization: 'Bearer ' + token } }
    }));
    t.after(() => client.close());
    return client;
  }
  const client = await connect(owner);
  const call = async (name, args = {}) => {
    const result = await client.callTool({ name, arguments: args });
    assert.ok(!result.isError, result.content[0].text);
    return result;
  };
  async function poll(generation_id) {
    for (let i = 0; i < 80; i++) {
      const result = await call('check_generation', { generation_id });
      if (['completed', 'failed'].includes(result.structuredContent.status)) return result;
      await delay(25);
    }
    assert.fail('No terminal job status');
  }
  return { client, call, poll, connect, base, deps, profile, txs, assets, requests, uploads, inputs, images };
}

test('Streamable MCP account, discovery, inline images, voiceover and SFX', async t => {
  const { base, client, call, poll, profile, assets, txs, deps } = await integration(t);
  for (const path of ['/api/mcp', '/api/omni-i2v']) {
    const response = await fetch(base + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer forged' },
      body: JSON.stringify({ userId: owner, prompt: 'test', prepaid: true })
    });
    assert.equal(response.status, 401);
  }
  const usage = (await call('get_usage')).structuredContent;
  assert.equal(usage.user_id, owner);
  assert.equal(usage.shorts_balance, 200);
  const { tools } = await client.listTools();
  assert.equal(new Set(tools.map(tool => tool.name)).size, tools.length);
  assert.equal(tools.find(tool => tool.name === 'ffmpeg_edit_video').title, 'Edit Video');
  assert.equal(tools.find(tool => tool.name === 'render_motion_video').title, 'Create Animation');
  const picker = tools.find(tool => tool.name === 'show_edit_menu');
  assert.equal(picker.annotations.readOnlyHint, true);
  const menu = await call('show_edit_menu', {});
  assert.equal(menu._meta.ui.resourceUri, picker._meta['openai/outputTemplate']);
  assert.match(menu.content[0].text, /\/split  Split Footage/);
  const panel = (await client.readResource({ uri: menu._meta.ui.resourceUri })).contents[0];
  assert.match(panel.text, /ui\/message/);
  const styles = (await call('show_edit_menu', { section: 'animations' })).structuredContent.templates;
  assert.deepEqual(styles.map(t => t.id), CURATED_TEMPLATE_ORDER);
  const featured = (await call('list_templates', { category: 'featured' })).structuredContent;
  assert.deepEqual(featured.templates.map(t => t.id), CURATED_TEMPLATE_ORDER);
  const clay = (await call('list_templates', { template_id: 'clay3d' })).structuredContent.template;
  assert.ok(clay.direction.length > 20);
  const brief = 'A coffee bean rolls into a cup & becomes a latte.';
  const handoff = await call('prepare_animation', { template_id: 'clay3d', brief, duration_sec: 10, aspect_ratio: '16:9' });
  const opened = readAnimationDraft(new URL(handoff.structuredContent.draft_url));
  assert.ok(handoff.content[0].text.includes(handoff.structuredContent.draft_url));
  assert.equal(opened.brief, brief);
  assert.equal(opened.seconds, 10);
  assert.equal(opened.aspect, '16:9');
  assert.equal(opened.template.id, 'clay3d');
  assert.equal(handoff.structuredContent.credits_used, 0);
  assert.equal(profile.shorts_balance, 200);
  const prompts = (await client.listPrompts()).prompts;
  assert.ok(prompts.some(item => item.name === 'split' && item.title === 'Split Footage'));
  for (const name of ['split', 'edit', 'animate', 'templates', 'draft', 'edit_video_director', 'create_motion_animation']) {
    const prompt = await client.getPrompt({ name, arguments: {} });
    assert.doesNotMatch(prompt.messages[0].content.text, /ffmpeg|hyperframes|render_motion_video|check_generation|stitch_movie_clips/i);
  }
  const video = tools.find(tool => tool.name === 'generate_video');
  assert.ok(video.inputSchema.properties.engine.enum.includes(OMNI_ENGINE));
  assert.match(video.description, /720p = 4/);
  const resources = (await client.listResources()).resources;
  for (const name of ['generate_image', 'generate_video']) {
    const meta = tools.find(tool => tool.name === name)._meta;
    const uri = meta.ui.resourceUri;
    assert.equal(meta['openai/outputTemplate'], uri);
    const expectedMime = 'text/html;profile=mcp-app';
    assert.equal(resources.find(r => r.uri === uri).mimeType, expectedMime);
    const widget = (await client.readResource({ uri })).contents[0];
    assert.equal(widget.mimeType, expectedMime);
    assert.ok(widget._meta.ui.csp.resourceDomains.includes(cdn));
    assert.match(widget.text, /ui\/notifications\/tool-result/);
    assert.doesNotMatch(widget.text, /api\/mcp\/ui\/status/);
  }
  const result = await call('generate_image', {
    prompt: 'Two keyframes', model: 'gpt-image-2.6-flare', image_count: 2, userId: 'intruder'
  });
  assert.deepEqual(result.structuredContent.urls, frames);
  assert.ok(result.content[0].text.includes(frames[1]));
  assert.equal(result.content.length, 3);
  for (const image of result.content.slice(1)) {
    assert.equal(image.type, 'image');
    assert.equal(image.mimeType, 'image/jpeg');
    assert.equal((await Jimp.read(Buffer.from(image.data, 'base64'))).width, 32);
  }
  assert.equal((await poll(result.structuredContent.generation_id)).structuredContent.result_url, frames[0]);
  const voice = await call('generate_voiceover', { text: 'Hello' });
  const sfx = await call('generate_sfx', { prompt: 'A bell' });
  assert.match(voice.structuredContent.audio_url, /test-creator\/generated-voices/);
  assert.match(sfx.structuredContent.audio_url, /test-creator\/generated-sfx/);
  assert.equal(assets.length, 2);
  assert.equal(profile.shorts_balance, 195);
  assert.deepEqual(txs.map(tx => tx.amount), [-3, -1, -1]);
  deps.synthesizeGoogleTts = async () => { throw new Error('fixture voice failed'); };
  assert.equal((await client.callTool({ name: 'generate_voiceover', arguments: { text: 'Hello' } })).isError, true);
  assert.equal(profile.shorts_balance, 195);
  assert.deepEqual(txs.slice(-2).map(tx => tx.amount), [-1, 1]);
});

test('ChatGPT and Claude clients discover the same tools, quote, approve, and retrieve results', async t => {
  const { connect, base, deps, poll, txs, profile } = await integration(t);
  const chat = await connect(owner, 'ChatGPT');
  const claude = await connect(owner, 'Claude');
  const names = ({ tools }) => tools.map(tool => tool.name).sort();
  const tools = names(await chat.listTools());
  assert.deepEqual(names(await claude.listTools()), tools);
  assert.deepEqual(names(await (await fetch(base + '/api/mcp/tools')).json()), tools);
  const spec = await (await fetch(base + '/api/mcp/openapi.json')).json();
  assert.deepEqual(Object.values(spec.paths).map(p => p.post.operationId).sort(), tools);
  const request = (client, name, args) => client.callTool({ name, arguments: args });
  const video_url = 'https://cdn.zerolens.in/video.mp4';
  const animation = {
    template_id: 'kineticType', duration_sec: 5, aspect_ratio: '16:9',
    scenes: [{ headline: 'First step', end_sec: 2 }, { headline: 'Keep going', end_sec: 5 }],
  };
  const fetches = [], renders = [], edits = [];
  deps.fetchAllowedProxyResource = async url => { fetches.push(url); return { buffer: Buffer.from('clip') }; };
  deps.probeVideo = async () => ({ duration_sec: 8, width: 1280, height: 720, has_audio: true });
  deps.runFfmpeg = async args => { edits.push(args); fs.writeFileSync(args.at(-1), 'mock edit'); };
  deps.renderTemplateVideo = async args => {
    renders.push(args);
    const outMp4Path = path.join(args.outDir, 'test.mp4');
    fs.writeFileSync(outMp4Path, 'mock animation');
    return { outMp4Path };
  };
  for (const client of [chat, claude]) {
    for (const [name, args, cost] of [
      ['edit_video', { video_url, operation: 'mute' }, 3],
      ['split_footage', { video_url }, 6],
      ['create_animation', animation, 10],
    ]) {
      const quote = await request(client, name, args);
      assert.equal(quote.structuredContent?.status, 'awaiting_approval', quote.content[0].text);
      assert.equal(quote.structuredContent.credits_required, cost);
      assert.equal(spec.paths['/api/mcp/action/' + name].post['x-openai-isConsequential'], true);
    }
  }
  assert.equal((await request(claude, 'create_animation', { ...animation, user_confirmed: 'true' })).isError, true);
  assert.equal((await request(chat, 'edit_video', { video_url, operation: 'mix', user_confirmed: true })).isError, true);
  assert.deepEqual(fetches, []);
  assert.deepEqual(txs, []);
  assert.equal((await request(chat, 'split_footage', { video_url, split_sec: 8, user_confirmed: true })).isError, true);
  assert.deepEqual(txs, []);
  fetches.length = 0;
  const split = await request(claude, 'split_footage', { video_url, split_sec: 3, user_confirmed: true });
  assert.equal(split.structuredContent?.clips.length, 2, split.content[0].text);
  const parts = split.structuredContent.clips;
  assert.notEqual(parts[0].generation_id, parts[1].generation_id);
  assert.deepEqual(parts.map(p => [p.start_sec, p.end_sec]), [[0, 3], [3, 8]]);
  for (const part of parts) {
    const result = await poll(part.generation_id);
    assert.equal(result.structuredContent.status, 'completed');
    assert.match(result.content[0].text, /Download/);
  }
  assert.deepEqual(fetches, [video_url]);
  assert.equal(edits.length, 2);
  const edit = await request(chat, 'edit_video', { video_url, operation: 'mute', user_confirmed: true });
  await poll(edit.structuredContent.generation_id);
  assert.ok(edits[2].includes('-an'));
  const result = await request(claude, 'create_animation', { ...animation, user_confirmed: true });
  assert.ok(result.structuredContent?.generation_id, result.content[0].text);
  assert.equal((await poll(result.structuredContent.generation_id)).structuredContent.status, 'completed');
  assert.equal(renders[0].storyboard.format, 'kineticType');
  assert.equal(renders[0].width, 1280);
  assert.ok(renders[0].sparkCode.includes('First step'));
  assert.deepEqual(txs.map(tx => tx.amount), [-6, -3, -10]);
  assert.equal(profile.shorts_balance, 181);
});

for (const useRedis of [false, true]) {
  test('Omni signed-in two-frame render, private polling, charge and refund via ' + (useRedis ? 'Redis/BullMQ' : 'fallback'),
    { skip: useRedis && !redisUrl ? 'Set MCP_TEST_REDIS_URL to an isolated local Redis URL' : false },
    async t => {
      const { call, client, connect, poll, requests, uploads, inputs, images, profile, txs, deps } = await integration(t, useRedis);
      const start = (await call('generate_video', videoParams)).structuredContent;
      assert.equal(start.engine, OMNI_ENGINE);
      if (useRedis) assert.ok(await deps.videoQueue.getJob(start.generation_id));
      assert.equal(start.credits_used, 20);
      const done = await poll(start.generation_id);
      assert.equal(done.structuredContent.status, 'completed', done.structuredContent.error);
      assert.equal(done.structuredContent.video_url, videoUrl);
      assert.equal(done.structuredContent.result_url, videoUrl);
      assert.ok(done.content[0].text.includes(videoUrl));
      assert.equal(done.structuredContent.progress, 1);
      assert.deepEqual(inputs, frames);
      assert.equal(requests.length, 1);
      assert.equal(requests[0].model, OMNI_MODEL);
      assert.equal(requests[0].response_format.aspect_ratio, '9:16');
      assert.equal(requests[0].generation_config.video_config.task, 'reference_to_video');
      const parts = requests[0].input[0].content;
      assert.deepEqual(parts.filter(p => p.type === 'image').map(p => p.data), images.map(b => b.toString('base64')));
      assert.match(parts.map(p => p.text).join(' '), /<START_FRAME>.*<END_FRAME>/s);
      assert.equal(uploads[0][1], owner);
      assert.equal(uploads[0][6].generationId, start.generation_id);
      assert.equal(uploads[0][6].nativeAudio, true);
      assert.equal(profile.shorts_balance, 180);
      const other = await connect('intruder');
      const foreign = await other.callTool({ name: 'check_generation', arguments: { generation_id: start.generation_id } });
      assert.ok(!JSON.stringify(foreign).includes(videoUrl));

      const failed = (await call('generate_video', {
        ...videoParams, engine: OMNI_ENGINE, prompt: 'force failure', generate_audio: false, resolution: '1080p'
      })).structuredContent;
      assert.equal(failed.credits_used, 33);
      const failure = (await poll(failed.generation_id)).structuredContent;
      assert.equal(failure.status, 'failed');
      assert.equal(failure.refunded, true);
      assert.match(failure.error, /fixture renderer failed/);
      if (useRedis) {
        const job = await deps.videoQueue.getJob(failed.generation_id);
        assert.doesNotMatch(JSON.stringify(job.data), /Bearer|authHeader|intruder/);
        await processMcpVideoJob(job, deps, renderMcpVideo);
        const tampered = { ...job.data, message: job.data.message.replace(owner, 'intruder') };
        await assert.rejects(() => processMcpVideoJob({ id: job.id, data: tampered }, deps, renderMcpVideo), /Invalid MCP/);
        await assert.rejects(() => processMcpVideoJob({ id: 'another', data: job.data }, deps, renderMcpVideo), /Invalid MCP/);
      }
      for (const invalid of [{ aspect_ratio: '1:1' }, { duration: 16 }, { resolution: '480p' }]) {
        const error = await client.callTool({ name: 'generate_video', arguments: { ...videoParams, ...invalid } });
        assert.equal(error.isError, true);
      }
      assert.equal(requests.length, 2);
      assert.deepEqual(txs.map(tx => tx.amount), [-20, -33, 33]);
      assert.ok(txs.every(tx => tx.user_id === owner));
      assert.equal(profile.shorts_balance, 180);
      assert.deepEqual(profile.brand_voice.credit_ops.refunds, [failed.generation_id]);
    });
}

test('Website session still owns the Omni charge even with spoofed billing and identity fields', async t => {
  const { base, txs, uploads, requests } = await integration(t);
  const response = await fetch(base + '/api/omni-i2v', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer website-fixture' },
    body: JSON.stringify({
      ...videoParams, model: 'gemini-omni-1.1-flash', generateAudio: true,
      aspectRatio: '9:16', image: frames[0], lastFrame: frames[1], mcpJobId: 'fake', skipBilling: true
    })
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).videoUrl, videoUrl);
  assert.equal(uploads[0][1], owner);
  assert.equal(requests[0].model, OMNI_MODEL);
  assert.deepEqual(txs.map(tx => [tx.user_id, tx.amount, tx.action_type]), [[owner, -20, 'cinematic_video_generation']]);
});

test('Lost queue acknowledgement cannot cause a second render or refund', {
  skip: redisUrl ? false : 'Requires isolated loopback Redis'
}, async t => {
  const { call, poll, requests, txs, deps } = await integration(t, true);
  const queue = deps.videoQueue;
  const originalAdd = queue.add.bind(queue);
  t.mock.method(queue, 'add', async (...args) => {
    await originalAdd(...args);
    throw new Error('fixture acknowledgement lost');
  });
  const result = await call('generate_video', { ...videoParams, prompt: 'force failure' });
  const id = result.structuredContent.generation_id;
  assert.equal((await poll(id)).structuredContent.refunded, true);
  const job = await queue.getJob(id);
  await processMcpVideoJob(job, deps, renderMcpVideo);
  assert.equal(requests.length, 1);
  assert.deepEqual(txs.map(t => t.amount), [-20, 20]);
});

test('MCP image results can be chained directly into first and last frame inputs', async t => {
  const { call, poll, inputs, profile } = await integration(t);
  const images = (await call('generate_image', {
    prompt: 'Keyframes', model: 'gpt-image-2.6-flare', image_count: 2
  })).structuredContent;
  const [first_frame_url, last_frame_url] = images.urls;
  const video = (await call('generate_video', {
    ...videoParams, engine: OMNI_ENGINE, first_frame_url, last_frame_url
  })).structuredContent;
  assert.equal((await poll(video.generation_id)).structuredContent.video_url, videoUrl);
  assert.deepEqual(inputs, images.urls);
  assert.equal(profile.shorts_balance, 200 - images.credits_used - video.credits_used);
});

test('Unavailable Redis runs locally. Failed spends never render or refund.', async t => {
  const { call, poll, client, requests, deps, txs, profile } = await integration(t);
  deps.videoQueue = { client: { status: 'end' }, add: () => assert.fail('queue disconnected') };
  const started = await call('generate_video', videoParams);
  assert.equal((await poll(started.structuredContent.generation_id)).structuredContent.status, 'completed');
  profile.shorts_balance = 0;
  const denied = await client.callTool({ name: 'generate_video', arguments: videoParams });
  assert.equal(denied.isError, true);
  assert.match(denied.content[0].text, /Insufficient credits/);
  assert.deepEqual(txs.map(t => t.amount), [-20]);
  assert.equal(requests.length, 1);
});

test('Omni website and MCP quotes share rates, aliases and rounding', () => {
  for (const [resolution, rate] of Object.entries({ '320p': 1.35, '360p': 1.35, '720p': 4, '1080p': 6.5, '4k': 13.5 })) {
    const quote = getOmniFlashQuote({ resolution, duration: 5 }, true);
    assert.equal(quote.rate, rate);
    assert.equal(quote.credits, Math.ceil(5 * rate));
  }
});
