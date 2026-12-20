import express from 'express';
import rateLimit from 'express-rate-limit';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createZeroLensMcpServer, dispatchMcpToolCall, getAllMcpTools, formatToolCallResponseText } from '../mcp/server.js';
import { generateOpenAPISpec } from '../mcp/openapiSpec.js';
import { resolveMcpUser, createMcpAuthMiddleware } from '../mcp/auth/mcpAuthMiddleware.js';
import {
  handleAuthorizeGet,
  handleAuthorizePost,
  handleTokenPost,
  handleUserInfoGet,
  getOAuthMetadata,
  handleClientRegistration,
  handleJwksGet
} from '../mcp/auth/oauthHandler.js';
import { renderWidgetHtml } from '../mcp/ui/widgetRenderer.js';
import { getActiveMcpJobs, subscribeMcpUserEvents } from '../mcp/mcpLiveBus.js';
import { executeCreateUploadUrl } from '../mcp/tools/uploadTools.js';

export default function createMcpRouter(deps = {}) {
  const router = express.Router();
  const authenticate=createMcpAuthMiddleware(deps);

  // Allow ChatGPT / OpenAI Apps, Claude Connectors, ZeroLens origins, and local dev origins to call MCP endpoints
  router.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      let allowed = false;
      try {
        const { hostname, protocol } = new URL(origin);
        const isOpenAi =
          protocol === 'https:' &&
          (hostname === 'chatgpt.com' ||
            hostname.endsWith('.chatgpt.com') ||
            hostname === 'openai.com' ||
            hostname.endsWith('.openai.com'));
        const isClaude =
          protocol === 'https:' &&
          (hostname === 'claude.ai' ||
            hostname.endsWith('.claude.ai') ||
            hostname === 'claude.com' ||
            hostname.endsWith('.claude.com'));
        const isZeroLens =
          protocol === 'https:' &&
          (hostname === 'zerolens.in' || hostname.endsWith('.zerolens.in'));
        const isLocalDev =
          process.env.NODE_ENV !== 'production' &&
          (hostname === 'localhost' || hostname === '127.0.0.1');
        allowed = isOpenAi || isClaude || isZeroLens || isLocalDev;
      } catch {
        allowed = false;
      }

      if (allowed) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, DELETE');
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type, Authorization, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID'
        );
        res.setHeader('Access-Control-Expose-Headers', 'WWW-Authenticate, Mcp-Session-Id');
        if (req.method === 'OPTIONS') {
          return res.status(204).end();
        }
      }
    }
    return next();
  });

  router.use('/auth',rateLimit({windowMs:15*60*1000,limit:80,standardHeaders:'draft-8',legacyHeaders:false}));

  // Active SSE transports map (for session-based SSE connections)
  const activeSseTransports = new Map();

  // Parse URL-encoded bodies for OAuth form submissions
  router.use(express.urlencoded({ extended: false, limit:'16kb' }));

  // ─────────────────────────────────────────────────────────────
  // OAUTH 2.0 & OIDC DISCOVERY (RFC 8414)
  // ─────────────────────────────────────────────────────────────
  const sendOAuthDiscovery = (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.json(getOAuthMetadata());
  };

  router.get([
    '/.well-known/oauth-authorization-server',
    '/.well-known/openid-configuration',
    '/.well-known/oauth-authorization-server/api/mcp',
    '/.well-known/oauth-authorization-server/mcp'
  ], sendOAuthDiscovery);

  router.post('/auth/register', async (req, res) => {
    await handleClientRegistration(req, res);
  });

  router.get('/auth/jwks.json', (req, res) => {
    handleJwksGet(req, res);
  });

  // ─────────────────────────────────────────────────────────────
  // 1. STREAMABLE HTTP ENDPOINT (ChatGPT Connectors / OpenAI Apps)
  // ─────────────────────────────────────────────────────────────
  const patchAcceptHeader = (req) => {
    req.headers['accept'] = 'application/json, text/event-stream';
    if (req.rawHeaders && Array.isArray(req.rawHeaders)) {
      let found = false;
      for (let i = 0; i < req.rawHeaders.length; i += 2) {
        if (req.rawHeaders[i] && req.rawHeaders[i].toLowerCase() === 'accept') {
          req.rawHeaders[i + 1] = 'application/json, text/event-stream';
          found = true;
          break;
        }
      }
      if (!found) {
        req.rawHeaders.push('Accept', 'application/json, text/event-stream');
      }
    }
  };

  router.get(['/', '/streamable'], (req, res) => {
    // Per MCP 2025-03-26 Streamable HTTP spec, stateless servers without standalone GET SSE
    // must return 405 Method Not Allowed when a client probes GET with Accept: text/event-stream.
    const accept = String(req.headers.accept || '').toLowerCase();
    if (accept.includes('text/event-stream') && !accept.includes('application/json') && !accept.includes('*/*')) {
      res.setHeader('Allow', 'POST, DELETE, OPTIONS');
      return res.status(405).json({
        jsonrpc: '2.0',
        error: { code: -32000, message: 'Method Not Allowed: use POST for stateless Streamable HTTP or GET /api/mcp/sse for SSE.' },
        id: null
      });
    }
    return res.json({
      status: 'active',
      name: 'zerolens-mcp',
      version: '2.0.0',
      transport: 'streamable-http',
      endpoints: {
        streamableHttp: '/api/mcp',
        sse: '/api/mcp/sse',
        liveEvents: '/api/mcp/live-events',
        openapi: '/api/mcp/openapi.json',
        tools: '/api/mcp/tools'
      }
    });
  });

  router.delete(['/', '/streamable'], (req, res) => {
    return res.status(204).end();
  });

  router.post(['/', '/streamable'], authenticate, async (req, res) => {
    let server = null;
    let transport = null;
    try {
      // Disable socket timeouts so long image/video generations never drop mid-call
      req.setTimeout?.(0);
      res.setTimeout?.(0);
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('X-Accel-Buffering', 'no');

      patchAcceptHeader(req);

      const user = req.user;

      // Create an MCP server instance scoped to this authenticated user
      server = createZeroLensMcpServer(user, deps);
      transport = new StreamableHTTPServerTransport({
        endpoint: '/api/mcp',
        sessionIdGenerator: undefined, // Stateless mode for Claude & ChatGPT Connectors
        enableJsonResponse: true // Return clean application/json instead of fragile SSE for stateless POSTs
      });

      const cleanup = () => {
        try { transport?.close?.().catch?.(() => {}); } catch (_) {}
        try { server?.close?.().catch?.(() => {}); } catch (_) {}
      };
      res.on('close', cleanup);
      res.on('finish', cleanup);

      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      console.error('[MCP Streamable HTTP Error]:', err);
      try { transport?.close?.().catch?.(() => {}); } catch (_) {}
      try { server?.close?.().catch?.(() => {}); } catch (_) {}
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: `Internal server error: ${err.message}` },
          id: req.body?.id ?? null
        });
      }
    }
  });

  // ─────────────────────────────────────────────────────────────
  // 2. REMOTE SSE ENDPOINTS (Backward Compatibility & Deep Research)
  // ─────────────────────────────────────────────────────────────
  router.get(['/sse', '/sse/'], authenticate, async (req, res) => {
    try {
      const user = req.user;
      const baseUrl = (process.env.PUBLIC_APP_URL || 'https://zerolens.in').replace(/\/+$/, '');
      const messagesPath = '/api/mcp/messages';
      const messagesUrl = `${baseUrl}${messagesPath}`;

      // Keep Cloud Run / Cloudflare / proxies from buffering or timing out the SSE stream
      req.setTimeout?.(0);
      res.setTimeout?.(0);
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');

      // Patch res.write so the MCP SDK's relative 'endpoint' event data becomes an absolute URL.
      const _write = res.write.bind(res);
      res.write = function (chunk, encoding, cb) {
        try {
          const str = typeof chunk === 'string' ? chunk : chunk.toString('utf8');
          if (str.includes('event: endpoint') || str.startsWith('data: ' + messagesPath)) {
            const rewritten = str.replace(
              /(data:\s*)(\/[^\s?]*\/messages[^\n]*)/g,
              (_, prefix, path) => `${prefix}${baseUrl}${path.startsWith('/') ? '' : '/'}${path.replace(baseUrl, '')}`
            );
            return _write(rewritten, encoding, cb);
          }
        } catch (_) { /* passthrough on any patch error */ }
        return _write(chunk, encoding, cb);
      };

      // Gracefully evict oldest stale session for this user instead of hard-failing with 429
      const userSessions = [...activeSseTransports.entries()].filter(([, s]) => s.user.id === user.id);
      if (userSessions.length >= 5) {
        const [oldestId, oldest] = userSessions[0];
        try { oldest.cleanup?.(); } catch (_) {}
        activeSseTransports.delete(oldestId);
      }
      if (activeSseTransports.size >= 150) {
        const oldestKey = activeSseTransports.keys().next().value;
        const oldest = activeSseTransports.get(oldestKey);
        try { oldest?.cleanup?.(); } catch (_) {}
        activeSseTransports.delete(oldestKey);
      }

      const transport = new SSEServerTransport(messagesUrl, res);
      const server = createZeroLensMcpServer(user, deps);

      // 15-second SSE keep-alive heartbeat so Cloud Run / Cloudflare never drop idle connections
      const heartbeat = setInterval(() => {
        if (res.writableEnded || res.destroyed) return;
        try {
          _write(': keepalive\n\n');
          res.flush?.();
        } catch (_) {}
      }, 15 * 1000);
      heartbeat.unref?.();

      const expiry = setTimeout(() => {
        cleanup();
      }, 30 * 60 * 1000);
      expiry.unref?.();

      let cleaned = false;
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        clearInterval(heartbeat);
        clearTimeout(expiry);
        activeSseTransports.delete(transport.sessionId);
        try { transport.close().catch(() => {}); } catch (_) {}
        try { server.close?.().catch?.(() => {}); } catch (_) {}
        if (!res.writableEnded) {
          try { res.end(); } catch (_) {}
        }
      };

      activeSseTransports.set(transport.sessionId, { transport, server, user, cleanup, createdAt: Date.now() });
      transport.onclose = cleanup;
      req.on('close', cleanup);
      res.on('close', cleanup);
      res.on('error', cleanup);

      await server.connect(transport);
      console.log(`[MCP SSE] Connected: ${transport.sessionId} → ${messagesUrl}?sessionId=${transport.sessionId} (User: ${user?.email || 'anon'})`);
    } catch (err) {
      console.error('[MCP SSE Error]:', err);
      if (!res.headersSent) {
        res.status(500).end('MCP SSE Connection Failed');
      }
    }
  });

  // ─────────────────────────────────────────────────────────────
  // 2A. PRESIGNED UPLOAD URL (Claude / Muse / Browser /mcp-connection)
  // ─────────────────────────────────────────────────────────────
  router.post('/upload-url', authenticate, async (req, res) => {
    try {
      const result = await executeCreateUploadUrl(req.body || {}, req.user, deps);
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err?.message || 'Could not create upload URL.' });
    }
  });

  // ─────────────────────────────────────────────────────────────
  // 2B. LIVE UI SYNC STREAM (ZeroLens Web UI <-> Cloud MCP Jobs)
  // ─────────────────────────────────────────────────────────────
  router.get('/live-jobs', authenticate, (req, res) => {
    return res.json({
      success: true,
      jobs: getActiveMcpJobs(req.user?.id),
    });
  });

  router.get('/live-events', async (req, res) => {
    try {
      // EventSource cannot send custom Authorization headers, so allow ?token= or Authorization header
      if (!req.headers.authorization && req.query?.token) {
        req.headers.authorization = `Bearer ${String(req.query.token)}`;
      }
      const user = await resolveMcpUser(req, deps);
      if (!user?.id) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      req.setTimeout?.(0);
      res.setTimeout?.(0);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      const sendEvent = (event, data) => {
        if (res.writableEnded || res.destroyed) return;
        try {
          res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
          res.flush?.();
        } catch (_) {}
      };

      // Send initial snapshot of active/recent MCP jobs immediately
      sendEvent('snapshot', { jobs: getActiveMcpJobs(user.id), ts: Date.now() });

      const unsubscribe = subscribeMcpUserEvents(user.id, (jobEvent) => {
        sendEvent('mcp_job', jobEvent);
      });

      const heartbeat = setInterval(() => {
        if (res.writableEnded || res.destroyed) return;
        try {
          res.write(': keepalive\n\n');
          res.flush?.();
        } catch (_) {}
      }, 20 * 1000);
      heartbeat.unref?.();

      const close = () => {
        clearInterval(heartbeat);
        unsubscribe();
        if (!res.writableEnded) {
          try { res.end(); } catch (_) {}
        }
      };

      req.on('close', close);
      res.on('close', close);
      res.on('error', close);
    } catch (err) {
      if (!res.headersSent) {
        res.status(500).json({ error: err.message });
      }
    }
  });

  router.post(['/messages', '/messages/'], authenticate, async (req, res) => {
    const sessionId = req.query.sessionId;
    const session = activeSseTransports.get(sessionId);

    if (!session || session.user.id !== req.user.id) {
      return res.status(404).json({ error: 'MCP SSE Session not found' });
    }

    await session.transport.handlePostMessage(req, res);
  });

  // ─────────────────────────────────────────────────────────────
  // 3. OAUTH 2.0 ENDPOINTS (For ChatGPT App Installation & Auth)
  // ─────────────────────────────────────────────────────────────
  router.get('/auth/authorize', async (req, res) => {
    await handleAuthorizeGet(req, res, deps);
  });

  router.post('/auth/authorize', async (req, res) => {
    await handleAuthorizePost(req, res, deps);
  });

  router.post('/auth/token', async (req, res) => {
    await handleTokenPost(req, res, deps);
  });

  router.get('/auth/userinfo', authenticate, async (req, res) => {
    const user = req.user;
    await handleUserInfoGet(req, res, user);
  });

  // ─────────────────────────────────────────────────────────────
  // 4. EMBEDDED UI WIDGET (For ChatGPT Canvas / Iframe Rendering)
  // ─────────────────────────────────────────────────────────────
  router.get('/ui/widget', (req, res) => {
    const {
      id = '',
      type = 'image',
      status = 'completed',
      url = '',
      prompt = '',
      model = 'ZeroLens AI',
      progress,
      error
    } = req.query;

    const appBaseUrl = process.env.PUBLIC_APP_URL || 'https://zerolens.in';
    const html = renderWidgetHtml({
      generationId: id,
      type,
      status,
      progress: progress ? Number(progress) : null,
      resultUrl: url,
      prompt,
      model,
      error,
      appBaseUrl
    });

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Frame-Options', 'ALLOWALL'); // Allow embedding in ChatGPT canvas
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src https:; media-src https:; style-src 'unsafe-inline'; sandbox allow-popups; base-uri 'none'; frame-ancestors https://chatgpt.com https://*.chatgpt.com https://claude.ai https://*.claude.ai https://claude.com https://*.claude.com");
    res.setHeader('Referrer-Policy','no-referrer');
    res.send(html);
  });

  router.get('/ui/status/:generationId', authenticate, async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    try {
      const { generationId } = req.params;
      const statusResult = await dispatchMcpToolCall('check_generation', { generation_id: generationId }, req.user, deps);
      res.json(statusResult);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ─────────────────────────────────────────────────────────────
  // 5. OPENAPI SPEC & TOOL LIST (For ChatGPT Custom GPT Actions)
  // ─────────────────────────────────────────────────────────────
  router.get('/openapi.json', (req, res) => {
    const protocol = req.protocol || 'https';
    const host = req.get('host') || 'zerolens.in';
    const baseUrl = `${protocol}://${host}`;

    const spec = generateOpenAPISpec(baseUrl);
    res.json(spec);
  });

  router.get('/tools', (req, res) => {
    res.json({
      tools: getAllMcpTools()
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 6. CHATGPT CUSTOM GPT ACTIONS REST DISPATCHER
  // ─────────────────────────────────────────────────────────────
  router.post('/action/:actionName', authenticate, async (req, res) => {
    try {
      const user = req.user;
      const { actionName } = req.params;

      const result = await dispatchMcpToolCall(actionName, req.body || {}, user, deps);
      const responseText = formatToolCallResponseText(actionName, result);

      res.json({
        ...(typeof result === 'object' ? result : {}),
        structuredContent: result,
        content: [
          {
            type: 'text',
            text: responseText
          }
        ]
      });
    } catch (err) {
      console.error(`[MCP Action Error] ${req.params.actionName}:`, err);
      const status = err.message?.includes('Unauthorized') ? 401 :
                     err.message?.includes('credits') ? 402 :
                     err.message?.includes('Missing') ? 400 : 500;
      res.status(status).json({
        error: err.message
      });
    }
  });

  // ─────────────────────────────────────────────────────────────
  // 7. VERTEX AI MCP DIRECT STUDIO ASSISTANTS
  // ─────────────────────────────────────────────────────────────
  router.post('/enhance-prompt', authenticate, async (req, res) => {
    try {
      const { prompt, style, engine, aspectRatio } = req.body;
      const { enhancePromptWithMcp } = await import('../services/vertexMcpService.js');
      const enhanced = await enhancePromptWithMcp({ prompt, style, engine, aspectRatio });
      res.json({ success: true, original: prompt, enhancedPrompt: enhanced });
    } catch (err) {
      console.error('[Vertex MCP Enhance Error]:', err);
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/generate-shotlist', authenticate, async (req, res) => {
    try {
      const { idea, sceneCount, aspectRatio, style } = req.body;
      const { generateShotlistWithMcp } = await import('../services/vertexMcpService.js');
      const shotlist = await generateShotlistWithMcp({ idea, sceneCount, aspectRatio, style });
      res.json({ success: true, shotlist });
    } catch (err) {
      console.error('[Vertex MCP Shotlist Error]:', err);
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/count-tokens', authenticate, async (req, res) => {
    try {
      const { text, model } = req.body;
      const { countTokensWithMcp } = await import('../services/vertexMcpService.js');
      const tokenStats = await countTokensWithMcp(text, model);
      res.json({ success: true, ...tokenStats });
    } catch (err) {
      console.error('[Vertex MCP Count Tokens Error]:', err);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}

