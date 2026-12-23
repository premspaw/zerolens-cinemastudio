import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import fs from 'node:fs';
import { createZeroLensMcpServer, getAllMcpTools, dispatchMcpToolCall } from '../server.js';
import {
  ZEROLENS_MCP_INSTRUCTIONS,
  ZEROLENS_GUIDE_RESOURCES,
  readGuideResource,
  PRODUCTION_PROMPT_DEFINITIONS,
  buildProductionPromptMessage
} from '../directorGuides.js';
import {
  generateAccessToken,
  verifyAccessToken,
  handleClientRegistration,
  handleAuthorizeGet,
  handleAuthorizePost,
  handleTokenPost,
  MCP_RESOURCE
} from '../auth/oauthHandler.js';
import { resolveMcpUser } from '../auth/mcpAuthMiddleware.js';
import { renderWidgetHtml } from '../ui/widgetRenderer.js';

describe('ZeroLens OpenAI App / MCP Test Suite', () => {
  const previousSecret=process.env.ZEROLENS_MCP_SECRET;
  before(()=>{process.env.ZEROLENS_MCP_SECRET='fixture-secret-for-tests-only-at-least-32-bytes';});
  after(()=>{if(previousSecret===undefined)delete process.env.ZEROLENS_MCP_SECRET;else process.env.ZEROLENS_MCP_SECRET=previousSecret;});

  // Mock dependencies object replicating ZeroLens backend environment
  const mockUser = {
    id: 'test-user-12345-uuid',
    email: 'creator@zerolens.in',
    role: 'authenticated'
  };

  let mockShortsBalance = 100;
  const mockTransactions = [];
  const mockAssets = [];
  const mockJobStatuses = new Map();

  async function waitForRender(jobId) {
    const deadline = Date.now() + 3000;
    let job = await mockDeps.getJobStatus(jobId);
    while (job?.state === 'processing' && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 20));
      job = await mockDeps.getJobStatus(jobId);
    }
    return job;
  }

  const mockDeps = {
    supabaseAdmin: {
      from: (tableName) => ({
        select: (cols, opts) => ({
          eq: (col, val) => ({
            maybeSingle: async () => {
              if (tableName === 'profiles') {
                return { data: { shorts_balance: mockShortsBalance, tier: 'PRO' } };
              }
              if (tableName === 'assets') {
                const found = mockAssets.find(a => a[col] === val);
                return { data: found || null };
              }
              return { data: null };
            },
            single: async () => {
              if (tableName === 'profiles') {
                return { data: { shorts_balance: mockShortsBalance, tier: 'PRO' } };
              }
              const found = mockAssets.find(a => a[col] === val);
              return { data: found || null };
            },
            order: () => ({
              limit: async (n) => {
                if (tableName === 'assets') {
                  return { data: mockAssets.filter(a => a.user_id === val).slice(0, n), error: null };
                }
                if (tableName === 'shorts_transactions') {
                  return { data: mockTransactions.filter(t => t.user_id === val).slice(0, n), error: null };
                }
                return { data: [], error: null };
              }
            })
          }),
          order: () => ({
            limit: async () => ({ data: [], error: null })
          })
        }),
        insert: async (rows) => {
          if (tableName === 'shorts_transactions') {
            mockTransactions.push(...rows);
          }
          if (tableName === 'assets') {
            mockAssets.push(...rows);
          }
          return { data: rows, error: null };
        },
        update: (fields) => ({
          eq: async (col, val) => {
            if (tableName === 'profiles' && fields.shorts_balance !== undefined) {
              mockShortsBalance = fields.shorts_balance;
            }
            return { error: null };
          }
        })
      })
    },
    consumeCredits: async (userId, cost, reason) => {
      if (mockShortsBalance < cost) {
        throw new Error('Insufficient credits');
      }
      mockShortsBalance -= cost;
      mockTransactions.push({ user_id: userId, amount: -cost, reason, created_at: new Date().toISOString() });
      return true;
    },
    refundCredits: async (userId, amount, reason) => {
      mockShortsBalance += amount;
      mockTransactions.push({ user_id: userId, amount, reason, created_at: new Date().toISOString() });
      return { refunded: true };
    },
    handleSeedanceJob: async () => 'https://cdn.zerolens.in/test/seedance.mp4',
    updateJobStatus: async (jobId, state, data, error) => {
      mockJobStatuses.set(jobId, { state, ...data, error });
    },
    getJobStatus: async (jobId) => {
      return mockJobStatuses.get(jobId) || null;
    },
    handleGoogle: async (req, res) => {
      const url = `https://zerolensbucket-cdn.r2.cloudflarestorage.com/generated/test_image_${Date.now()}.png`;
      mockAssets.push({
        id: `asset_${Date.now()}`,
        url,
        user_id: req.body.userId,
        name: 'test_image.png',
        created_at: new Date().toISOString(),
        metadata: { prompt: req.body.prompt, projectId: req.body.projectId }
      });
      return res.json({ url });
    },
    handleOpenAI: async (req, res) => {
      const url = `https://zerolensbucket-cdn.r2.cloudflarestorage.com/generated/openai_test_${Date.now()}.png`;
      return res.json({ url });
    }
  };

  // 1. MCP Initialization
  it('1. MCP Initialization: creates an MCP server instance with valid capabilities', () => {
    const server = createZeroLensMcpServer(mockUser, mockDeps);
    assert.ok(server, 'Server instance should be created');
  });

  // 2. Tool Discovery
  it('2. Tool Discovery: advertises all 6 required ZeroLens tools with valid schemas', () => {
    const tools = getAllMcpTools();
    const toolNames = tools.map(t => t.name);

    assert.ok(toolNames.includes('generate_image'), 'Should include generate_image');
    assert.ok(toolNames.includes('generate_video'), 'Should include generate_video');
    assert.ok(toolNames.includes('check_generation'), 'Should include check_generation');
    assert.ok(toolNames.includes('list_projects'), 'Should include list_projects');
    assert.ok(toolNames.includes('get_project'), 'Should include get_project');
    assert.ok(toolNames.includes('get_usage'), 'Should include get_usage');

    // Verify schemas
    const imgTool = tools.find(t => t.name === 'generate_image');
    assert.equal(imgTool.inputSchema.type, 'object');
    assert.ok(imgTool.inputSchema.required.includes('prompt'));

    const vidTool = tools.find(t => t.name === 'generate_video');
    assert.equal(vidTool.inputSchema.type, 'object');
    assert.ok(vidTool.inputSchema.required.includes('prompt'));
  });

  // 3. generate_image validation and execution
  it('3. generate_image: rejects invalid prompt and succeeds with valid prompt', async () => {
    // Empty prompt should fail
    await assert.rejects(
      async () => {
        await dispatchMcpToolCall('generate_image', { prompt: '' }, mockUser, mockDeps);
      },
      /Missing or empty prompt/
    );

    const initialBalance = mockShortsBalance;
    const res = await dispatchMcpToolCall('generate_image', {
      prompt: 'Cinematic shot of neon cyberpunk metropolis at night',
      aspect_ratio: '16:9',
      model: 'nano-banana-2',
      image_count: 1
    }, mockUser, mockDeps);

    assert.equal(res.status, 'completed');
    assert.ok(res.urls.length === 1);
    assert.ok(res.urls[0].startsWith('https://'));
    assert.ok(res.original_url && res.original_url === res.urls[0]);
    assert.ok(res.preview_url && res.preview_url.includes('/api/proxy-image') && res.preview_url.includes('w=640'));
    assert.ok(Array.isArray(res.preview_urls) && res.preview_urls.length === 1);
    assert.ok(Array.isArray(res.original_urls) && res.original_urls[0] === res.original_url);
    assert.equal(res.credits_used, 1);
    assert.equal(mockShortsBalance, initialBalance - 1);
    assert.ok(res.preview_html.includes('ZeroLens Studio Preview'));
  });

  // 4. generate_video validation and async dispatch
  it('4. generate_video: dispatches async job, deducts credits, and returns processing status', async () => {
    const initialBalance = mockShortsBalance;
    const res = await dispatchMcpToolCall('generate_video', {
      prompt: 'Dramatic drone sweep through volcanic mountain ridge',
      engine: 'seedance-fast',
      aspect_ratio: '16:9',
      duration: 5
    }, mockUser, mockDeps);

    assert.equal(res.status, 'processing');
    assert.ok(res.generation_id.startsWith('gen_vid_'));
    assert.equal(res.credits_used, 25);
    assert.equal(mockShortsBalance, initialBalance - 25);
    assert.ok(res.check_instructions.includes('check_generation'));
    assert.ok(res.embedded_ui_url.includes('/api/mcp/ui/widget'));
  });

  // 5. Authentication and Authorization
  it('5. Auth: correctly signs and validates OAuth tokens; rejects invalid tokens', () => {
    const token = generateAccessToken({ sub: mockUser.id, email: mockUser.email, role: mockUser.role });
    assert.ok(token && typeof token === 'string');

    const verified = verifyAccessToken(token);
    assert.ok(verified);
    assert.equal(verified.sub, mockUser.id);
    assert.equal(verified.email, mockUser.email);

    // Invalid token
    const invalid = verifyAccessToken('invalid.token.here');
    assert.equal(invalid, null);

    // Tampered token
    const tampered = token.slice(0, -5) + 'xxxxx';
    assert.equal(verifyAccessToken(tampered), null);
  });

  // 6. check_generation status handling
  it('6. check_generation: reports status from job system and renders completed widget', async () => {
    const testJobId = 'test_vid_status_job_1';
    mockJobStatuses.set(testJobId, {
      userId:mockUser.id,
      state: 'completed',
      url: 'https://zerolensbucket-cdn.r2.cloudflarestorage.com/generated/test_video.mp4',
      progress: 1.0,
      engine: 'Seedance Fast'
    });

    const res = await dispatchMcpToolCall('check_generation', {
      generation_id: testJobId
    }, mockUser, mockDeps);

    assert.equal(res.status, 'completed');
    assert.equal(res.progress, 1.0);
    assert.ok(res.result_url.endsWith('.mp4'));
    assert.ok(res.preview_html.includes('<video'));
  });

  // 7. list_projects and get_project
  it('7. Project tools: lists projects and retrieves project assets', async () => {
    const listRes = await dispatchMcpToolCall('list_projects', { limit: 10 }, mockUser, mockDeps);
    assert.ok(Array.isArray(listRes.projects));
    assert.ok(listRes.projects.some(p => p.id === 'default'));

    const projRes = await dispatchMcpToolCall('get_project', { project_id: 'default' }, mockUser, mockDeps);
    assert.equal(projRes.project_id, 'default');
    assert.ok(Array.isArray(projRes.assets));
  });

  // 8. get_usage
  it('8. get_usage: returns accurate account balance, tier, and transaction history', async () => {
    const res = await dispatchMcpToolCall('get_usage', {}, mockUser, mockDeps);
    assert.equal(res.user_id, mockUser.id);
    assert.equal(res.tier, 'PRO');
    assert.equal(res.shorts_balance, mockShortsBalance);
    assert.ok(Array.isArray(res.recent_transactions));
  });

  // 9. Upstream generation failure & automatic credit refund
  it('9. Upstream failure: catches engine errors gracefully and refunds deducted credits', async () => {
    const initialBalance = mockShortsBalance;
    const failingDeps = {
      ...mockDeps,
      handleGoogle: async () => {
        throw new Error('Upstream Vertex AI Quota Exceeded');
      }
    };

    await assert.rejects(
      async () => {
        await dispatchMcpToolCall('generate_image', {
          prompt: 'A portrait of an astronaut',
          model: 'nano-banana-2'
        }, mockUser, failingDeps);
      },
      /Vertex AI Quota Exceeded/
    );

    // Balance must be refunded back to initial
    assert.equal(mockShortsBalance, initialBalance);
  });

  // 10. Embedded UI Widget Renderer
  it('10. Embedded UI Widget: generates valid, accessible HTML for images and videos', () => {
    const imageHtml = renderWidgetHtml({
      generationId: 'img_test_1',
      type: 'image',
      status: 'completed',
      resultUrl: 'https://example.com/test.jpg',
      prompt: 'A golden retriever'
    });
    assert.ok(imageHtml.includes('<img'));
    assert.ok(imageHtml.includes('Open in ZeroLens'));

    const videoHtml = renderWidgetHtml({
      generationId: 'vid_test_1',
      type: 'video',
      status: 'completed',
      resultUrl: 'https://example.com/test.mp4',
      prompt: 'A dynamic drone flight'
    });
    assert.ok(videoHtml.includes('<video'));
    assert.ok(videoHtml.includes('Open in ZeroLens'));
  });

  // 11. OpenAI Deep Research 'search' tool
  it('11. OpenAI Deep Research: search tool returns results with valid canonical citation URLs', async () => {
    const searchRes = await dispatchMcpToolCall('search', { query: 'seedance cinematic' }, mockUser, mockDeps);
    assert.ok(Array.isArray(searchRes.results), 'results should be an array');
    assert.ok(searchRes.results.length > 0, 'should return matching results');

    const first = searchRes.results[0];
    assert.ok(first.id, 'result must have id');
    assert.ok(first.title, 'result must have title');
    assert.ok(first.url && typeof first.url === 'string' && first.url.startsWith('http'), 'result must have valid citation url');
  });

  // 12. OpenAI Deep Research 'fetch' tool
  it('12. OpenAI Deep Research: fetch tool retrieves full content and metadata by ID', async () => {
    const fetchRes = await dispatchMcpToolCall('fetch', { id: 'kb_seedance_prompting_guide' }, mockUser, mockDeps);
    assert.equal(fetchRes.id, 'kb_seedance_prompting_guide');
    assert.ok(fetchRes.title, 'fetch result must have title');
    assert.ok(fetchRes.text && fetchRes.text.length > 20, 'fetch result must have full text content');
    assert.ok(fetchRes.url && fetchRes.url.startsWith('https://'), 'fetch result must have valid canonical citation url');
    assert.ok(fetchRes.metadata, 'fetch result must have metadata');
  });

  // Helper to capture Express-style mock response
  const createMockRes = () => {
    const headers = {};
    const res = {
      statusCode: 200,
      headers,
      body: null,
      redirectUrl: null,
      setHeader(k, v) { headers[k.toLowerCase()] = v; },
      getHeader(k) { return headers[k.toLowerCase()]; },
      status(code) { this.statusCode = code; return this; },
      json(data) { this.body = data; return this; },
      send(data) { this.body = data; return this; },
      redirect(url) { this.statusCode = 302; this.redirectUrl = url; return this; }
    };
    return res;
  };

  // 13. Claude Dynamic Client Registration (DCR)
  it('13. Claude DCR: registers claude.ai and claude.com callbacks and rejects untrusted redirect URIs', async () => {
    const okRes = createMockRes();
    await handleClientRegistration(
      {
        body: {
          client_name: 'Claude',
          redirect_uris: [
            'https://claude.ai/api/mcp/auth_callback',
            'https://claude.com/api/mcp/auth_callback',
            'https://agent.meta.ai/api/hatch/oauth/callback'
          ]
        }
      },
      okRes
    );
    assert.equal(okRes.statusCode, 201);
    assert.ok(okRes.body?.client_id?.startsWith('zl_'));
    assert.deepEqual(okRes.body.redirect_uris, [
      'https://claude.ai/api/mcp/auth_callback',
      'https://claude.com/api/mcp/auth_callback',
      'https://agent.meta.ai/api/hatch/oauth/callback'
    ]);

    const badRes = createMockRes();
    await handleClientRegistration(
      { body: { client_name: 'Untrusted', redirect_uris: ['https://evil.example/callback'] } },
      badRes
    );
    assert.equal(badRes.statusCode, 400);
    assert.equal(badRes.body?.error, 'invalid_redirect_uri');
  });

  // 14. End-to-End Claude OAuth 2.1 + PKCE S256 + Refresh Rotation
  it('14. Claude OAuth 2.1: completes authorize, PKCE token exchange, and refresh_token rotation', async () => {
    const redirectUri = 'https://claude.ai/api/mcp/auth_callback';
    const dcrRes = createMockRes();
    await handleClientRegistration(
      { body: { client_name: 'Claude', redirect_uris: [redirectUri] } },
      dcrRes
    );
    const clientId = dcrRes.body.client_id;

    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

    // Step A: GET /auth/authorize
    const getRes = createMockRes();
    await handleAuthorizeGet(
      {
        query: {
          client_id: clientId,
          redirect_uri: redirectUri,
          response_type: 'code',
          code_challenge: codeChallenge,
          code_challenge_method: 'S256',
          state: 'claude_state_123',
          resource: MCP_RESOURCE
        }
      },
      getRes
    );
    assert.equal(getRes.statusCode, 200);
    assert.ok(String(getRes.body).includes('Claude'), 'Consent page should show Claude branding');
    assert.ok(getRes.getHeader('content-security-policy').includes('https://claude.ai'));

    const csrfMatch = String(getRes.body).match(/name="csrf" value="([^"]+)"/);
    assert.ok(csrfMatch, 'CSRF token must be embedded in authorize form');
    const csrf = csrfMatch[1];

    // Step B: POST /auth/authorize
    const postRes = createMockRes();
    await handleAuthorizePost(
      {
        headers: { cookie: `__Host-zerolens-oauth=${csrf}` },
        body: {
          client_id: clientId,
          redirect_uri: redirectUri,
          state: 'claude_state_123',
          resource: MCP_RESOURCE,
          code_challenge: codeChallenge,
          code_challenge_method: 'S256',
          csrf,
          email: mockUser.email,
          password: 'test-password-123'
        }
      },
      postRes,
      {
        createOAuthAuthClient: () => ({
          auth: {
            signInWithPassword: async () => ({
              data: { user: { id: mockUser.id, email: mockUser.email } },
              error: null
            })
          }
        })
      }
    );
    assert.equal(postRes.statusCode, 302);
    const redirectBack = new URL(postRes.redirectUrl);
    assert.equal(redirectBack.origin + redirectBack.pathname, redirectUri);
    assert.equal(redirectBack.searchParams.get('state'), 'claude_state_123');
    const authCode = redirectBack.searchParams.get('code');
    assert.ok(authCode, 'Authorization code must be returned');

    // Step C: POST /auth/token (authorization_code)
    const tokenRes = createMockRes();
    await handleTokenPost(
      {
        headers: {},
        body: {
          grant_type: 'authorization_code',
          client_id: clientId,
          redirect_uri: redirectUri,
          code: authCode,
          code_verifier: codeVerifier,
          resource: MCP_RESOURCE
        }
      },
      tokenRes
    );
    assert.equal(tokenRes.statusCode, 200);
    assert.ok(tokenRes.body.access_token);
    assert.ok(tokenRes.body.refresh_token);
    assert.ok(tokenRes.body.scope.includes('search') && tokenRes.body.scope.includes('fetch'));

    const verified = verifyAccessToken(tokenRes.body.access_token);
    assert.equal(verified?.sub, mockUser.id);

    // Step D: POST /auth/token (refresh_token rotation)
    const refreshRes = createMockRes();
    await handleTokenPost(
      {
        headers: {},
        body: {
          grant_type: 'refresh_token',
          client_id: clientId,
          refresh_token: tokenRes.body.refresh_token,
          resource: MCP_RESOURCE
        }
      },
      refreshRes
    );
    assert.equal(refreshRes.statusCode, 200);
    assert.ok(refreshRes.body.access_token);
    assert.notEqual(refreshRes.body.refresh_token, tokenRes.body.refresh_token);
  });

  // 15. render_motion_video: validates HyperFrames HTML, renders MP4, and refunds on failure
  it('15. render_motion_video: validates HyperFrames HTML, renders MP4, and completes job', async () => {
    const tools = getAllMcpTools();
    assert.ok(tools.some(t => t.name === 'render_motion_video'), 'render_motion_video must be advertised');
    assert.ok(tools.some(t => t.name === 'stitch_movie_clips'), 'stitch_movie_clips must be advertised');

    // Reject non-HyperFrames HTML before deducting credits
    const beforeBal = mockShortsBalance;
    await assert.rejects(
      async () => {
        await dispatchMcpToolCall('render_motion_video', { html: '<div>Not HyperFrames</div>' }, mockUser, mockDeps);
      },
      /HyperFrames composition/
    );
    assert.equal(mockShortsBalance, beforeBal, 'Invalid HTML must not deduct credits');

    // Valid HyperFrames HTML
    const validHtml = '<!doctype html><html><body><div data-composition-id="main" data-start="0" data-duration="5" data-width="1080" data-height="1920"><div class="clip" data-start="0" data-duration="5">Hello</div></div></body></html>';
    const motionDeps = {
      ...mockDeps,
      renderHyperframesHtmlWithFallback: async ({ outputPath }) => {
        fs.writeFileSync(outputPath, Buffer.from('FAKE_MP4_BYTES'));
        return { rendered: true, outputPath, engine: 'hyperframes' };
      },
      uploadVideoToSupabase: async () => 'https://cdn.zerolens.in/generated/motion_test.mp4'
    };

    const res = await dispatchMcpToolCall('render_motion_video', {
      html: validHtml,
      title: 'Test Kinetic Reel',
      aspect_ratio: '9:16',
      fps: 30
    }, mockUser, motionDeps);

    assert.equal(res.status, 'processing');
    assert.equal(res.credits_used, 10);
    assert.ok(res.generation_id.startsWith('gen_mot_'));

    const status = await waitForRender(res.generation_id);
    assert.equal(status?.state, 'completed');
    assert.equal(status?.videoUrl, 'https://cdn.zerolens.in/generated/motion_test.mp4');
  });

  // 16. stitch_movie_clips: validates URLs and stitches multi-scene movie
  it('16. stitch_movie_clips: validates clip_urls and completes stitched movie job', async () => {
    await assert.rejects(
      async () => {
        await dispatchMcpToolCall('stitch_movie_clips', { clip_urls: ['https://cdn.zerolens.in/only_one.mp4'] }, mockUser, mockDeps);
      },
      /between 2 and 12/
    );

    const stitchDeps = {
      ...mockDeps,
      stitchMovieFiles: async ({ outPath }) => {
        fs.writeFileSync(outPath, Buffer.from('STITCHED_MP4_BYTES'));
      },
      uploadVideoToSupabase: async () => 'https://cdn.zerolens.in/generated/stitched_movie.mp4'
    };

    const res = await dispatchMcpToolCall('stitch_movie_clips', {
      clip_urls: [
        'https://cdn.zerolens.in/generated/scene1.mp4',
        'https://cdn.zerolens.in/generated/scene2.mp4'
      ],
      title: 'My AI Short Film',
      aspect_ratio: '16:9'
    }, mockUser, stitchDeps);

    assert.equal(res.status, 'processing');
    assert.equal(res.credits_used, 5);
    assert.equal(res.clip_count, 2);

    const status = await waitForRender(res.generation_id);
    assert.equal(status?.state, 'completed');
    assert.equal(status?.videoUrl, 'https://cdn.zerolens.in/generated/stitched_movie.mp4');
  });

  // 17. MCP Director Instructions, Guide Resources, and Production Prompts
  it('17. Director Playbook: exposes server instructions, guide resources, and production prompts', () => {
    assert.ok(ZEROLENS_MCP_INSTRUCTIONS.includes('render_motion_video'));
    assert.ok(ZEROLENS_MCP_INSTRUCTIONS.includes('stitch_movie_clips'));
    assert.ok(ZEROLENS_MCP_INSTRUCTIONS.includes('list_creative_skills'));
    assert.ok(ZEROLENS_MCP_INSTRUCTIONS.includes('generate_voiceover'));
    assert.equal(ZEROLENS_GUIDE_RESOURCES.length, 4);
    for (const res of ZEROLENS_GUIDE_RESOURCES) {
      const content = readGuideResource(res.uri);
      assert.ok(content && content.length > 100, `Guide ${res.uri} should have content`);
    }
    assert.equal(PRODUCTION_PROMPT_DEFINITIONS.length, 14);
    for (const cmd of ['ugc', 'product', 'cinema', 'anime', 'voiceover', 'explainer', 'edit', 'marketing']) {
      assert.ok(PRODUCTION_PROMPT_DEFINITIONS.some(d => d.name === cmd), `Slash command /${cmd} must be exposed`);
    }
    for (const def of PRODUCTION_PROMPT_DEFINITIONS) {
      const prompt = buildProductionPromptMessage(def.name, {});
      assert.ok(prompt?.messages?.[0]?.content?.text?.length > 50, `Prompt ${def.name} should build valid message`);
    }
  });

  // 18. Dynamic Creative Skills Discovery & Safe Loading
  it('18. Creative Skills: discovers studio skills, excludes infra skills, and blocks path traversal', async () => {
    const catalog = await dispatchMcpToolCall('list_creative_skills', { category: 'all' }, mockUser, mockDeps);
    assert.ok(catalog.total >= 10, `Expected >=10 creative skills, got ${catalog.total}`);
    assert.ok(!catalog.skills.some(s => s.id === 'supabase'), 'Internal infra skills must be excluded');
    const firstSkill = catalog.skills[0];
    const loaded = await dispatchMcpToolCall('load_creative_skill', { skill_id: firstSkill.id }, mockUser, mockDeps);
    assert.equal(loaded.skill_id, firstSkill.id);
    assert.ok(loaded.content.length > 50, 'Loaded skill should contain playbook markdown');

    await assert.rejects(
      async () => dispatchMcpToolCall('load_creative_skill', { skill_id: '../package.json' }, mockUser, mockDeps),
      /Invalid skill_id/
    );
  });

  // 19. Multilingual Voiceover (Google Kannada + ElevenLabs) & SFX
  it('19. Voice & SFX: generates Kannada Google TTS, ElevenLabs TTS, and ElevenLabs SFX', async () => {
    const voiceDeps = {
      ...mockDeps,
      storageService: {
        uploadToGCS: async (_buf, fileName) => `https://cdn.zerolens.in/${fileName}`
      },
      synthesizeGoogleTts: async () => ({
        audioBuffer: Buffer.from('RIFF0000WAVE'),
        contentType: 'audio/wav',
        ext: 'wav',
        voiceUsed: 'Kore'
      }),
      elevenLabsTextToSpeech: async () => ({
        audioBuffer: Buffer.from('ID3_FAKE_MP3'),
        contentType: 'audio/mpeg',
        ext: 'mp3'
      }),
      elevenLabsGenerateSoundEffect: async () => ({
        audioBuffer: Buffer.from('ID3_FAKE_SFX'),
        contentType: 'audio/mpeg',
        ext: 'mp3'
      })
    };

    const knVoice = await dispatchMcpToolCall('generate_voiceover', {
      text: 'ನಮಸ್ಕಾರ, ಇದು ಝೀರೋಲೆನ್ಸ್ ಎಐ ಸ್ಟುಡಿಯೋ.',
      language: 'kn-IN',
      engine: 'google',
      voice: 'Kore'
    }, mockUser, voiceDeps);
    assert.equal(knVoice.status, 'completed');
    assert.equal(knVoice.language, 'kn-IN');
    assert.equal(knVoice.credits_used, 1);
    assert.ok(knVoice.audio_url.startsWith('https://cdn.zerolens.in/'));

    const elVoice = await dispatchMcpToolCall('generate_voiceover', {
      text: 'Welcome to ZeroLens Studio.',
      language: 'en-US',
      engine: 'elevenlabs',
      voice: 'Rachel'
    }, mockUser, voiceDeps);
    assert.equal(elVoice.status, 'completed');
    assert.equal(elVoice.engine, 'elevenlabs');
    assert.equal(elVoice.credits_used, 2);

    const sfx = await dispatchMcpToolCall('generate_sfx', {
      prompt: 'Deep cinematic bass hit with metallic shimmer',
      duration_seconds: 3
    }, mockUser, voiceDeps);
    assert.equal(sfx.status, 'completed');
    assert.equal(sfx.credits_used, 1);
    assert.ok(sfx.audio_url.startsWith('https://cdn.zerolens.in/'));
  });

  // 20. Full Video Engine Tier Pricing (Maya, HappyWan Standard/Prime, Magi 2)
  it('20. Video Engine Tiers: prices maya 1080p, happywan-standard, happywan-prime, and magi-2 accurately', async () => {
    const tools = getAllMcpTools();
    const vidTool = tools.find(t => t.name === 'generate_video');
    for (const eng of ['maya', 'happywan-standard', 'happywan-prime', 'magi-2']) {
      assert.ok(vidTool.inputSchema.properties.engine.enum.includes(eng), `generate_video must include ${eng}`);
    }

    mockShortsBalance = 500;
    const queuedDeps = { ...mockDeps, videoQueue: { client: { status: 'ready' }, add: async () => ({ id: 'queued' }) } };

    const mayaRes = await dispatchMcpToolCall('generate_video', {
      prompt: 'Morning sunlight over Bangalore skyline',
      engine: 'maya',
      resolution: '1080p',
      duration: 5
    }, mockUser, queuedDeps);
    assert.equal(mayaRes.credits_used, 10, 'Maya 1080p 5s should cost 2*5 = 10 coins');

    const hwRes = await dispatchMcpToolCall('generate_video', {
      prompt: 'Slow anamorphic dolly shot through neon rain',
      engine: 'happywan-prime',
      resolution: '720p',
      duration: 5
    }, mockUser, queuedDeps);
    assert.ok(hwRes.credits_used > 0, 'HappyWan Prime should return positive server-quoted credits');

    const magiRes = await dispatchMcpToolCall('generate_video', {
      prompt: 'Dramatic close-up monologue under warm tungsten lamp',
      engine: 'magi-2',
      resolution: '720p',
      duration: 4
    }, mockUser, queuedDeps);
    assert.equal(magiRes.credits_used, 26, 'Magi 2 720p 4s should cost ceil(6.5*4) = 26 credits');
  });

  // 21. Edit Page Templates Catalog & Detail Lookup
  it('21. Edit Page Templates: lists all registered templates including explainer-video styles', async () => {
    const all = await dispatchMcpToolCall('list_templates', {}, mockUser, mockDeps);
    assert.ok(all.total >= 20, `Expected >=20 Edit Page templates, got ${all.total}`);
    assert.ok(all.templates.some(t => t.id === 'desktopStickman'), 'Should include new explainer-video desktopStickman template');
    assert.ok(all.templates.some(t => t.id === 'kurzgesagtCosmos'), 'Should include kurzgesagtCosmos template');

    const detail = await dispatchMcpToolCall('list_templates', { template_id: 'desktopStickman' }, mockUser, mockDeps);
    assert.equal(detail.template.id, 'desktopStickman');
    assert.ok(detail.template.direction.length > 20, 'Template detail should include full style direction');
  });

  // 22. Audio Transcription for Word-Synced Animations
  it('22. transcribe_audio: validates HTTPS URL and returns word timestamps', async () => {
    await assert.rejects(
      async () => dispatchMcpToolCall('transcribe_audio', { audio_url: 'http://insecure.example/a.mp3' }, mockUser, mockDeps),
      /valid public HTTPS URL/
    );

    const txDeps = {
      ...mockDeps,
      transcribeAudioUrl: async (url) => ({
        status: 'completed',
        audio_url: url,
        duration_sec: 3.2,
        word_count: 4,
        transcript: 'Welcome to ZeroLens Studio',
        words: [
          { word: 'Welcome', start: 0.0, end: 0.7 },
          { word: 'to', start: 0.7, end: 1.0 },
          { word: 'ZeroLens', start: 1.0, end: 2.1 },
          { word: 'Studio', start: 2.1, end: 3.2 }
        ]
      })
    };

    const res = await dispatchMcpToolCall('transcribe_audio', {
      audio_url: 'https://cdn.zerolens.in/users/u1/voice.wav'
    }, mockUser, txDeps);
    assert.equal(res.status, 'completed');
    assert.equal(res.word_count, 4);
    assert.equal(res.words[0].word, 'Welcome');
  });

  // 23. decompose_video (rea-video) with Character / Object / Location Entity Swaps
  it('23. decompose_video: validates HTTPS URL, returns VIDEO.md blueprint, and preserves entity swaps', async () => {
    const tools = getAllMcpTools();
    assert.ok(tools.some(t => t.name === 'decompose_video'), 'decompose_video must be advertised');

    await assert.rejects(
      async () => dispatchMcpToolCall('decompose_video', { video_url: 'http://bad.example/v.mp4' }, mockUser, mockDeps),
      /valid public HTTPS URL/
    );

    const reaDeps = {
      ...mockDeps,
      decomposeVideoUrl: async () => ({
        engine: 'rea-video',
        reaVideoUsed: true,
        videoMd: '# VIDEO.md\n\n## Shot 1 (0.0s - 3.0s)\nType: AI Video\nPrompt: Close-up product spin on dark slate'
      })
    };

    const res = await dispatchMcpToolCall('decompose_video', {
      video_url: 'https://cdn.zerolens.in/users/u1/ref.mp4',
      language: 'en',
      swap_character: 'Indian female founder in blazer',
      swap_object: 'ZeroLens Matte Titanium Bottle',
      swap_location: 'Sunlit Bangalore rooftop cafe'
    }, mockUser, reaDeps);

    assert.equal(res.status, 'completed');
    assert.equal(res.rea_video_used, true);
    assert.ok(res.blueprint_markdown.includes('# VIDEO.md'));
    assert.equal(res.entity_swaps.character, 'Indian female founder in blazer');
    assert.equal(res.entity_swaps.object, 'ZeroLens Matte Titanium Bottle');
    assert.equal(res.entity_swaps.location, 'Sunlit Bangalore rooftop cafe');
  });

  // 24. Rive Animation & FFmpeg MCP Skills Discovery
  it('24. Rive & FFmpeg skills: discovered via list_creative_skills and loaded via load_creative_skill', async () => {
    const riveList = await dispatchMcpToolCall('list_creative_skills', { query: 'rive' }, mockUser, mockDeps);
    const riveSkill = riveList.skills.find(s => s.id === 'rive-animation');
    assert.ok(riveSkill, 'rive-animation skill must be listed');
    assert.equal(riveSkill.category, 'animation');

    const loadedRive = await dispatchMcpToolCall('load_creative_skill', { skill_id: 'rive-animation' }, mockUser, mockDeps);
    assert.ok(loadedRive.content.includes('ffmpeg_edit_video'), 'rive-animation skill must document ffmpeg_edit_video');
    assert.ok(loadedRive.content.includes('ffmpeg_probe_video'), 'rive-animation skill must document ffmpeg_probe_video');

    const ffmpegList = await dispatchMcpToolCall('list_creative_skills', { query: 'ffmpeg' }, mockUser, mockDeps);
    const ffmpegSkill = ffmpegList.skills.find(s => s.id === 'ffmpeg-video-editor');
    assert.ok(ffmpegSkill, 'ffmpeg-video-editor skill must be listed');
    assert.equal(ffmpegSkill.category, 'editing');
  });

  // 25. FFmpeg MCP Tools (ffmpeg_probe_video & ffmpeg_edit_video)
  it('25. FFmpeg MCP tools: advertised, validated, and executable for Rive / video post-processing', async () => {
    const tools = getAllMcpTools();
    assert.ok(tools.some(t => t.name === 'ffmpeg_probe_video'), 'ffmpeg_probe_video must be advertised');
    assert.ok(tools.some(t => t.name === 'ffmpeg_edit_video'), 'ffmpeg_edit_video must be advertised');

    await assert.rejects(
      async () => dispatchMcpToolCall('ffmpeg_probe_video', { video_url: 'http://insecure.example/rive.mp4' }, mockUser, mockDeps),
      /valid public HTTPS URL/
    );

    const probeRes = await dispatchMcpToolCall('ffmpeg_probe_video', {
      video_url: 'https://cdn.zerolens.in/users/u1/rive.mp4'
    }, mockUser, {
      ...mockDeps,
      probeVideo: async () => ({
        duration_sec: 6.5,
        width: 1080,
        height: 1920,
        aspect_ratio: '9:16',
        fps: 30,
        video_codec: 'h264',
        audio_codec: 'aac',
        has_audio: true
      })
    });
    assert.equal(probeRes.duration_sec, 6.5);
    assert.equal(probeRes.aspect_ratio, '9:16');

    await assert.rejects(
      async () => dispatchMcpToolCall('ffmpeg_edit_video', {
        video_url: 'https://cdn.zerolens.in/users/u1/rive.mp4',
        playback_rate: 8.0
      }, mockUser, mockDeps),
      /playback_rate must be a number between 0\.25 and 4\.0/
    );

    let editArgs;
    const editDeps = {
      ...mockDeps,
      fetchAllowedProxyResource: async () => ({ buffer: Buffer.from('fake-mp4'), contentType: 'video/mp4' }),
      probeVideo: async () => ({ duration_sec: 6.5, width: 1080, height: 1920, has_audio: true, aspect_ratio: '9:16' }),
      runFfmpeg: async (args) => {
        editArgs = args;
        const outPath = args[args.length - 1];
        fs.writeFileSync(outPath, Buffer.from('edited-mp4-bytes'));
      },
      uploadVideoToSupabase: async () => ({ url: 'https://cdn.zerolens.in/generated/rive_edited.mp4' })
    };

    const editRes = await dispatchMcpToolCall('ffmpeg_edit_video', {
      video_url: 'https://cdn.zerolens.in/users/u1/rive.mp4',
      title: 'Rive Polish Pass',
      audio_url: 'https://cdn.zerolens.in/users/u1/music.mp3',
      audio_mix_mode: 'mix',
      start_sec: 0.2,
      end_sec: 5.0,
      aspect_ratio: '9:16',
      camera_motion: 'zoom_in',
      playback_rate: 1.25
    }, mockUser, editDeps);

    assert.equal(editRes.status, 'processing');
    assert.equal(editRes.engine, 'ffmpeg-editor');
    assert.equal(editRes.credits_used, 3);
    assert.ok(editRes.generation_id.startsWith('gen_ff_'));

    const status = await waitForRender(editRes.generation_id);
    assert.equal(status.state, 'completed');
    assert.equal(status.videoUrl, 'https://cdn.zerolens.in/generated/rive_edited.mp4');
    assert.equal(editArgs.filter(arg => arg === '-i').length, 2);
    assert.deepEqual(editArgs.slice(0, editArgs.indexOf('-i')), ['-y', '-ss', '0.200', '-t', '4.800']);
  });

});
