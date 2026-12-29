import { requireAppUser } from './server/auth/requireAppUser.js';
import { createCreditService, setDefaultCreditService, withUserCreditLock } from './server/services/creditService.js';
import { createUtilityAuth } from './server/utils/utilityAuth.js';
import { createImageGenerationService } from './server/services/imageGenerationService.js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();
dotenv.config({ path: path.resolve(__dirname, '.env.local'), override: true });

import fs from 'fs';
const preferredGcpCreds = [
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
    path.resolve(__dirname, 'zerolensai-sa.json'),
    path.resolve(__dirname, 'new-zerolens-api.json')
].filter(Boolean).find((p) => fs.existsSync(p));
if (preferredGcpCreds) {
    process.env.GOOGLE_APPLICATION_CREDENTIALS = preferredGcpCreds;
    if (!process.env.GOOGLE_PROJECT_ID) {
        try {
            const parsed = JSON.parse(fs.readFileSync(preferredGcpCreds, 'utf8'));
            if (parsed.project_id) process.env.GOOGLE_PROJECT_ID = parsed.project_id;
        } catch (_) {}
    }
    if (!process.env.GOOGLE_PROJECT_ID) process.env.GOOGLE_PROJECT_ID = 'zerolensai';
    if (!process.env.GOOGLE_LOCATION) process.env.GOOGLE_LOCATION = 'global';
}

console.log(`[STARTUP-ENV-CHECK] GOOGLE_API_KEY configured: ${Boolean(process.env.GOOGLE_API_KEY)}`);
console.log(`[STARTUP-ENV-CHECK] ADMIN_GOOGLE_API_KEY configured: ${Boolean(process.env.ADMIN_GOOGLE_API_KEY)}`);
console.log(`[STARTUP-ENV-CHECK] HF_CREDENTIALS configured: ${Boolean(process.env.HF_CREDENTIALS || process.env.HF_KEY)}`);
console.log(`[STARTUP-ENV-CHECK] GOOGLE_APPLICATION_CREDENTIALS: ${Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS)} (Location: ${process.env.GOOGLE_LOCATION || 'global'})`);
import dns from 'dns';
import net from 'net';
dns.setDefaultResultOrder('ipv4first');

// Process-level crash guards for transient network errors (e.g. Supabase ECONNRESET)
process.on('unhandledRejection', (reason) => {
    console.warn('[SERVER-GUARD] Caught unhandled rejection:', reason?.message || reason);
});
process.on('uncaughtException', (err) => {
    console.error('[SERVER-GUARD] Caught uncaught exception:', err?.message || err);
});

import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import compression from 'compression';
import { staticAssetOptions } from './server/http/staticAssets.js';
import {
    APP_ROUTES,
    createMarkdownNegotiationMiddleware,
    estimateMarkdownTokens,
    prefersMarkdown
} from './server/http/markdownNegotiation.js';
import { NOINDEX_ROUTES, injectRouteSeoMeta, generateDynamicSitemapXml } from './server/lib/seoRouteMeta.js';
import { loadActiveLandingAssets } from './server/services/landingAssetsStore.js';
import { resolveUpgradedTier } from './server/lib/planTiers.js';
import { discoveryLinkMiddleware, handleApiCatalogRequest } from './server/http/apiCatalog.js';
import { handleAuthMdRequest } from './server/http/authMd.js';
import { handleAgentCardRequest } from './server/http/agentCard.js';
import {
    handleAgentSkillMarkdownRequest,
    handleAgentSkillsIndexRequest
} from './server/http/agentSkills.js';
import { handleMcpServerCardRequest } from './server/http/mcpServerCard.js';
import { handleHttpMessageSignaturesDirectoryRequest } from './server/http/webBotAuth.js';
import { handleAcpDiscoveryRequest } from './server/http/acpDiscovery.js';
import { handleUcpDiscoveryRequest } from './server/http/ucpDiscovery.js';
import { createX402PaymentMiddleware, handleX402DiscoveryRequest } from './server/http/x402Payments.js';

import nodeFetch from 'node-fetch';
import { fetchAllowedProxyResource } from './server/utils/safeProxy.js';
import { createGoogleProviderFetch } from './server/utils/providerFetch.js';
import { decode } from 'base64-arraybuffer';
import multer from 'multer';
import { Jimp } from 'jimp';
import { readFileSync, rmSync } from 'fs';
import { isValidUuid } from './server/utils/validateUuid.js';
import { getEmbeddedVertexCredentials } from './server/config/vertexAuth.js';
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

const normalizeOrigin = (value) => {
    if (!value) return null;
    const trimmed = value.trim().replace(/\/+$/, '');
    if (!trimmed) return null;
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

const APP_ORIGIN = normalizeOrigin(process.env.APP_ORIGIN || process.env.PUBLIC_APP_URL || process.env.APP_BASE_URL || process.env.RAILWAY_PUBLIC_DOMAIN)
    || (process.env.NODE_ENV === 'production' ? 'https://zerolens.in' : 'http://localhost:5173');

const getAllowedCorsOrigins = () => {
    const configured = (process.env.CORS_ORIGINS || '')
        .split(',')
        .map(normalizeOrigin)
        .filter(Boolean);
    const defaults = [
        APP_ORIGIN,
        'https://zerolens.in',
        'https://www.zerolens.in'
    ];
    if (process.env.NODE_ENV !== 'production') {
        defaults.push('http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5174', 'http://127.0.0.1:5174', 'http://localhost:3002', 'http://127.0.0.1:3002');
    }
    return [...new Set([...configured, ...defaults])];
};

const isOriginAllowed = (origin) => {
    if (!origin) return true;
    const allowed = getAllowedCorsOrigins();
    try {
        const parsed = new URL(origin);
        if (allowed.some(a => {
            try { return new URL(a).origin === parsed.origin; } catch (_) { return false; }
        })) return true;
        // Allow ZeroLens domains and this project's own Cloud Run service hostname
        if (parsed.hostname === 'zerolens.in' || parsed.hostname.endsWith('.zerolens.in')) return true;
        if (/^zerolens-studio-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/i.test(parsed.hostname)) return true;
        // Allow generic preview PaaS domains only in non-production or when explicitly opted in via ALLOW_PREVIEW_ORIGINS=1
        if (
            (process.env.NODE_ENV !== 'production' || process.env.ALLOW_PREVIEW_ORIGINS === '1') &&
            (parsed.hostname.endsWith('.railway.app') ||
                parsed.hostname.endsWith('.up.railway.app') ||
                parsed.hostname.endsWith('.run.app'))
        ) return true;
        // Allow localhost & ngrok dev tunnels in non-production
        if (
            process.env.NODE_ENV !== 'production' &&
            (parsed.hostname === 'localhost' ||
                parsed.hostname === '127.0.0.1' ||
                parsed.hostname.endsWith('.ngrok-free.dev') ||
                parsed.hostname.endsWith('.ngrok-free.app') ||
                parsed.hostname.endsWith('.ngrok.io'))
        ) return true;
    } catch (_) {}
    return false;
};

// -------------------------------------------------------------
// GLOBAL HEADERS INJECTOR (For Restricted API Keys)
// Ensures all SDK/nodeFetch calls to Google have the required Referer
// MUST be defined BEFORE any SDKs are imported.
// -------------------------------------------------------------
const originalFetch = nodeFetch || globalThis.fetch;
globalThis.fetch = createGoogleProviderFetch(originalFetch, {
    apiKey: process.env.GOOGLE_API_KEY, appOrigin: APP_ORIGIN
});


import { GoogleGenAI } from '@google/genai';
const SchemaType = {
    OBJECT: 'OBJECT',
    ARRAY: 'ARRAY',
    STRING: 'STRING',
    NUMBER: 'NUMBER',
    INTEGER: 'INTEGER',
    BOOLEAN: 'BOOLEAN'
};

import { v4 as uuidv4 } from 'uuid';

import http from 'http';
import { Readable } from 'stream';
import { createClient } from '@supabase/supabase-js';
import * as geminiService from './src/services/geminiService.js';
import * as audioService from './services/audioService.js';
import * as storageService from './services/storageService.js';
import { MARKETING_BUCKET, MARKETING_FOLDER } from './services/storageService.js';
import * as workspaceService from './services/workspaceService.js';
import * as visionService from './services/visionService.js';
import * as vectorService from './services/vectorService.js';
import * as masterExportService from './services/masterExportService.js';
import https from 'https';
import { analyzeWardrobeRoute, wardrobeUploadMiddleware } from './services/wardrobeAnalyzerService.js';
import { analyzeLocationRoute, locationUploadMiddleware } from './services/locationAnalyzerService.js';
import * as moodBoardService from './services/moodBoardService.js';
import * as productService from './services/productService.js';
import * as cacheService from './services/cacheService.js';
import { GoogleAuth } from 'google-auth-library';
import OpenAI from 'openai';

import { Storage } from '@google-cloud/storage';
import crypto from 'crypto'; // For Razorpay webhook HMAC-SHA256 verification
import { sendPaymentSuccessEmail, sendWelcomeEmail, sendWorkshopEnrollmentEmail, sendAdminPaymentAlertEmail } from './server/services/emailService.js';
import { createWelcomeEmailHandler } from './server/services/welcomeEmailHandler.js';
import { sendMetaCapiEvent } from './server/services/metaCapiService.js';
import { createMetaCapiRouter } from './server/routes/metaCapiRoutes.js';

// ─────────────────────────────────────────────────────────────
// VERTEX AI & GCS AUTH via Service Account
// ─────────────────────────────────────────────────────────────

// Helper to load credentials from Env or File (Root then Nested)
function getCredentials(fileName, envKey) {
    // 0. Auto-discover ANY env var containing service_account JSON (catches GOOGLE_APPLICATION_CREDENTIALS_J, custom names, etc.)
    for (const [k, v] of Object.entries(process.env)) {
        if (typeof v === 'string') {
            const trimmed = v.trim();
            if ((trimmed.startsWith('{') || trimmed.startsWith('"{') || trimmed.startsWith("'{")) && trimmed.includes('service_account') && (trimmed.includes('private_key') || trimmed.includes('project_id'))) {
                let cleanStr = trimmed;
                if (cleanStr.startsWith('"') && cleanStr.endsWith('"')) cleanStr = cleanStr.slice(1, -1).trim();
                if (cleanStr.startsWith("'") && cleanStr.endsWith("'")) cleanStr = cleanStr.slice(1, -1).trim();
                try {
                    const parsed = JSON.parse(cleanStr);
                    if (parsed.private_key) {
                        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
                    }
                    const tempPath = path.join(process.cwd(), '.google-credentials-temp.json');
                    fs.writeFileSync(tempPath, JSON.stringify(parsed), 'utf8');
                    console.log(`[AUTH] ✅ Auto-discovered service_account credentials in env var: ${k}`);
                    if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
                        process.env.GOOGLE_APPLICATION_CREDENTIALS = tempPath;
                    }
                    return tempPath;
                } catch (e) {
                    console.error(`[AUTH] Failed to parse auto-discovered JSON in ${k}:`, e.message);
                }
            }
        }
    }

    const keysToCheck = [
        envKey,
        'GOOGLE_APPLICATION_CREDENTIALS_J',
        'GOOGLE_APPLICATION_CREDENTIALS_JSON',
        'VERTEX_CREDENTIALS_JSON',
        'VERTEX_AI_CREDENTIALS',
        'VERTEX_AI_CREDENTIALS_JSON',
        'GCP_CREDENTIALS',
        'GCP_CREDENTIALS_JSON',
        'GCP_SERVICE_ACCOUNT',
        'GOOGLE_SERVICE_ACCOUNT_JSON',
        'GOOGLE_SERVICE_ACCOUNT',
        'GCS_CREDENTIALS_JSON',
        'NEW_GOOGLE_APPLICATION_CREDENTIALS_JSON',
        'GOOGLE_APPLICATION_CREDENTIALS',
        'VERTEX_KEY',
        'GCP_SA_KEY',
        'GOOGLE_KEY'
    ].filter(Boolean);

    for (const key of keysToCheck) {
        let raw = process.env[key];
        if (raw && typeof raw === 'string') {
            raw = raw.trim();
            if (raw.startsWith("'") && raw.endsWith("'")) raw = raw.slice(1, -1).trim();
            if (raw.startsWith('"') && raw.endsWith('"')) raw = raw.slice(1, -1).trim();
            
            if (!raw.startsWith('{') && raw.length > 50) {
                try {
                    const decoded = Buffer.from(raw, 'base64').toString('utf8');
                    if (decoded.trim().startsWith('{')) raw = decoded.trim();
                } catch (_) {}
            }

            if (raw.startsWith('{')) {
                try {
                    const credentials = JSON.parse(raw);
                    if (credentials.private_key) {
                        credentials.private_key = credentials.private_key.replace(/\\n/g, '\n');
                    }
                    const tempPath = path.join(process.cwd(), '.google-credentials-temp.json');
                    fs.writeFileSync(tempPath, JSON.stringify(credentials), 'utf8');
                    console.log(`[AUTH] ✅ Parsed credentials from env: ${key} and saved to ${tempPath}`);
                    if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
                        process.env.GOOGLE_APPLICATION_CREDENTIALS = tempPath;
                    }
                    return tempPath;
                } catch (e) {
                    console.error(`[AUTH] Failed to parse ${key}:`, e.message);
                }
            } else if (fs.existsSync(raw)) {
                console.log(`[AUTH] ✅ Loading credentials from path in ${key}: ${raw}`);
                return raw;
            }
        }
    }

    const paths = [
        path.join(__dirname, fileName),
        path.join(__dirname, 'server', 'config', 'vertexKey.json'),
        path.join(__dirname, 'server', 'config', fileName),
        path.join(__dirname, 'src', 'components', 'canvas', fileName)
    ];

    for (const p of paths) {
        if (fs.existsSync(p)) {
            console.log(`[AUTH] ✅ Loading credentials from: ${p}`);
            return p;
        }
    }

    try {
        const embedded = getEmbeddedVertexCredentials();
        if (embedded && embedded.private_key) {
            console.log(`[AUTH] ✅ Loading embedded credentials for ${embedded.project_id}`);
            const tempPath = path.join(process.cwd(), '.google-credentials-temp.json');
            fs.writeFileSync(tempPath, JSON.stringify(embedded), 'utf8');
            if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
                process.env.GOOGLE_APPLICATION_CREDENTIALS = tempPath;
            }
            return tempPath;
        }
    } catch (_) {}

    return null;
}

const GCS_KEY = getCredentials('zerolensai-sa.json', 'GOOGLE_APPLICATION_CREDENTIALS_JSON')
    || getCredentials('new-zerolens-api.json', 'GOOGLE_APPLICATION_CREDENTIALS_JSON');
const storage = new Storage({ 
    ...(typeof GCS_KEY === 'string' ? { keyFilename: GCS_KEY } : { credentials: GCS_KEY })
});

const BUCKET_NAME = process.env.GCS_BUCKET_NAME || 'zerolensbucket-cdn';

const VERTEX_KEY = getCredentials('zerolensai-sa.json', 'GOOGLE_APPLICATION_CREDENTIALS_JSON')
    || getCredentials('new-zerolens-api.json', 'GOOGLE_APPLICATION_CREDENTIALS_JSON');

let resolvedProjectId = '';
if (VERTEX_KEY) {
    if (typeof VERTEX_KEY === 'string') {
        try {
            const parsed = JSON.parse(fs.readFileSync(VERTEX_KEY, 'utf8'));
            if (parsed.project_id) resolvedProjectId = parsed.project_id;
        } catch (_) {}
    } else if (VERTEX_KEY.project_id) {
        resolvedProjectId = VERTEX_KEY.project_id;
    }
}
const VERTEX_PROJECT_ID = resolvedProjectId || process.env.GOOGLE_PROJECT_ID || 'new-zerolens-api';
const VERTEX_LOCATION = process.env.GOOGLE_LOCATION || 'us-central1';

let _vertexAuth = null;
let _vertexTokenCache = { token: null, expiry: 0 };

const getVertexToken = async (forceRefresh = false) => {
    const now = Date.now();
    if (
        !forceRefresh &&
        typeof _vertexTokenCache.token === 'string' &&
        _vertexTokenCache.token.length > 20 &&
        _vertexTokenCache.expiry > now + 60_000
    ) {
        return _vertexTokenCache.token;
    }
    if (forceRefresh) {
        _vertexTokenCache = { token: null, expiry: 0 };
        _vertexAuth = null;
    }

    try {
        if (!_vertexAuth) {
            let authOptions = {
                scopes: [
                    'https://www.googleapis.com/auth/cloud-platform',
                    'https://www.googleapis.com/auth/generative-language',
                    'https://www.googleapis.com/auth/generative-language.tuning'
                ]
            };

            if (VERTEX_KEY) {
                if (typeof VERTEX_KEY === 'string') {
                    authOptions.keyFile = VERTEX_KEY;
                } else {
                    authOptions.credentials = VERTEX_KEY;
                }
                _vertexAuth = new GoogleAuth(authOptions);
            } else {
                console.warn(`[VERTEX_AUTH] No valid authentication found! Missing credentials.`);
                return null;
            }
        }

        const client = await _vertexAuth.getClient();
        const tokenResponse = await client.getAccessToken();
        const token = typeof tokenResponse === 'string' ? tokenResponse : tokenResponse?.token || null;
        if (!token || typeof token !== 'string' || token.trim().length < 20) {
            throw new Error('GoogleAuth returned an empty or non-string OAuth2 access token');
        }
        const realExpiry = Number(client?.credentials?.expiry_date) || (now + 50 * 60 * 1000);
        _vertexTokenCache = { token: token.trim(), expiry: Math.min(realExpiry, now + 50 * 60 * 1000) };
        console.log(`[VERTEX_AUTH] ✅ Token refreshed for ${VERTEX_PROJECT_ID} (expires in ~50m)`);
        return _vertexTokenCache.token;
    } catch (err) {
        _vertexTokenCache = { token: null, expiry: 0 };
        console.error(`[VERTEX_AUTH] ❌ Token refresh failed:`, err.message);
        return null;
    }
};

// Initial Token Check
getVertexToken().catch(() => {});

// ── OpenAI/Experiential/OpenRouter SDK + Raw Helper ──────────────────────────
const EXPERIENTIAL_BASE_URL = 'https://api.experientiallabs.ai/v1';
const _LLM_API_KEY = () => process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY;
const OPENAI_API_KEY = () => process.env.OPENAI_API_KEY;
const _IS_OPENROUTER = () => !!process.env.OPENROUTER_API_KEY;

const getOpenAIClient = (forceOfficialOrOptions = false, model = null) => {
    let resolvedModel = model;
    let forceOfficial = false;

    if (typeof forceOfficialOrOptions === 'string') {
        resolvedModel = forceOfficialOrOptions;
    } else if (typeof forceOfficialOrOptions === 'object' && forceOfficialOrOptions !== null) {
        resolvedModel = forceOfficialOrOptions.model || resolvedModel;
        forceOfficial = !!forceOfficialOrOptions.forceOfficial;
    } else {
        forceOfficial = !!forceOfficialOrOptions;
    }

    if (resolvedModel === 'gpt-6-astra') {
        const apiKey = process.env.EXPLABS_API_KEY;
        if (!apiKey) {
            throw new Error('EXPLABS_API_KEY is not set. Please create one under Settings -> API Keys and export it.');
        }
        return new OpenAI({
            apiKey,
            baseURL: EXPERIENTIAL_BASE_URL
        });
    }

    if (!forceOfficial && _IS_OPENROUTER()) {
        return new OpenAI({ apiKey: _LLM_API_KEY(), baseURL: 'https://openrouter.ai/api/v1' });
    }
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
        throw new Error('OPENAI_API_KEY is not configured in your .env file. OpenAI image generation requires an official OpenAI API key.');
    }
    return new OpenAI({ apiKey });
};

const openaiChat = async (messages, model = 'gpt-4o', jsonMode = false, options = {}) => {
    if (model === 'gpt-6-astra') {
        const apiKey = process.env.EXPLABS_API_KEY;
        if (!apiKey) {
            throw new Error('EXPLABS_API_KEY is not set. Please create one under Settings -> API Keys and export it.');
        }
        const resp = await fetch(`${EXPERIENTIAL_BASE_URL}/chat/completions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: 'gpt-6-astra',
                messages,
                ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
                ...options
            })
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error?.message || 'Experiential LLM chat error');
        return data.choices?.[0]?.message?.content;
    }

    const apiKey = _LLM_API_KEY();
    if (!apiKey) throw new Error('OPENROUTER_API_KEY not configured');
    const isOR = _IS_OPENROUTER();
    const apiUrl = isOR ? 'https://openrouter.ai/api/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions';
    const actualModel = isOR ? (process.env.OPENROUTER_MODEL || 'nousresearch/hermes-3-llama-3.1-405b:free') : model;
    const resp = await fetch(apiUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`,
            ...(isOR && { 'HTTP-Referer': 'http://localhost:5173', 'X-Title': 'ZeroLens AI Studio' }),
        },
        body: JSON.stringify({ model: actualModel, messages, ...(jsonMode ? { response_format: { type: 'json_object' } } : {}), ...options })
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error?.message || 'LLM chat error');
    return data.choices?.[0]?.message?.content;
};

let _geminiClient = null;
const _vertexGeminiClients = new Map();
const getGeminiClient = (apiKey, explicitLocation = 'global') => {
    // 1. If VERTEX_KEY is configured on the backend, ALWAYS use Vertex AI as PRIMARY (global hosts Gemini 3.x/2.5/TTS/NB2.1)
    if (VERTEX_KEY) {
        const targetLoc = explicitLocation || 'global';
        if (_vertexGeminiClients.has(targetLoc)) {
            return _vertexGeminiClients.get(targetLoc);
        }
        console.log(`[GEMINI-CLIENT] Initializing Vertex AI Gemini Client as PRIMARY: project=${VERTEX_PROJECT_ID}, location=${targetLoc}`);
        const authOptions = {};
        if (typeof VERTEX_KEY === 'string') {
            authOptions.keyFilename = VERTEX_KEY;
        } else {
            authOptions.credentials = VERTEX_KEY;
        }
        const vClient = new GoogleGenAI({
            vertexai: true,
            project: VERTEX_PROJECT_ID,
            location: targetLoc,
            googleAuthOptions: authOptions,
            headers: {
                'Referer': `${APP_ORIGIN}/`,
                'Origin': APP_ORIGIN
            },
            fetchOptions: {
                headers: {
                    'Referer': `${APP_ORIGIN}/`,
                    'Origin': APP_ORIGIN
                }
            },
            requestOptions: {
                headers: {
                    'Referer': `${APP_ORIGIN}/`,
                    'Origin': APP_ORIGIN
                }
            }
        });
        _vertexGeminiClients.set(targetLoc, vClient);
        return vClient;
    }

    const isExplicitStudioKey = typeof apiKey === 'string' && (apiKey.startsWith('AIza') || apiKey.startsWith('AQ.'));
    const activeKey = (isExplicitStudioKey ? apiKey : null) || process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || process.env.VITE_GOOGLE_API_KEY || process.env.ADMIN_GOOGLE_API_KEY;
    if (!activeKey) {
        throw new Error('GOOGLE_API_KEY environment variable is not set and Vertex AI credentials unavailable.');
    }

    if (apiKey && isExplicitStudioKey) {
        return new GoogleGenAI({ apiKey: activeKey });
    }

    if (!_geminiClient) {
        _geminiClient = new GoogleGenAI({ apiKey: activeKey });
    }
    return _geminiClient;
};
const client = new Proxy({}, {
    get: (_, prop) => getGeminiClient()[prop]
});

if (!globalThis.File) {
    const { File } = await import('node:buffer');
    globalThis.File = File;
}

// -------------------------------------------------------------
// REDIS / BULLMQ QUEUE SETUP (Optional - graceful no-op fallback)
// -------------------------------------------------------------
import { resolveRedisUrl, isRedisReachable, createBullRedisConnection, redisSetJson, redisGetJson } from './server/lib/redisConfig.js';
import { editsRenderQueue } from './server/lib/editsQueue.js';
import { imageGenerationQueue } from './server/lib/imageGenerationQueue.js';
import { globalPipelineBQueue } from './server/pipeline-b/queue/jobQueue.js';

const REDIS_URL = resolveRedisUrl({ allowLocalDefault: process.env.NODE_ENV !== 'production' });
let imageQueue = null;
let videoQueue = null;
let isRedisConnected = false;
const inMemoryJobStatus = new Map();

// Always mirror cross-page job status (Cinema Studio, Image Studio, Omni Flash, Seedance, Kling, UGC, Remix, Ads, MCP)
// to Upstash REST / shared KV Redis so multi-instance Cloud Run shares status with zero idle polling commands!
let updateJobStatus = async (jobId, state, data = null, error = null) => {
    const previous = inMemoryJobStatus.get(jobId) || (await redisGetJson(`job-status:${jobId}`).catch(() => null));
    if (previous?.userId && data?.userId && previous.userId !== data.userId) throw new Error('Job owner mismatch');
    const statusData = { ...previous, ...data, state, timestamp: Date.now(), error };
    inMemoryJobStatus.set(jobId, statusData);
    setTimeout(() => inMemoryJobStatus.delete(jobId), 3600_000).unref?.();
    await redisSetJson(`job-status:${jobId}`, statusData, 3600).catch(() => {});
};

let getJobStatus = async (jobId) => {
    const local = inMemoryJobStatus.get(jobId);
    if (local && (local.state === 'completed' || local.state === 'failed' || local.state === 'nsfw')) {
        return local;
    }
    const remote = await redisGetJson(`job-status:${jobId}`).catch(() => null);
    if (remote) {
        inMemoryJobStatus.set(jobId, remote);
        return remote;
    }
    return local || null;
};

const disableRedisQueues = process.env.DISABLE_REDIS_QUEUES === '1';
if (!disableRedisQueues && REDIS_URL && await isRedisReachable(REDIS_URL, 3000)) {
    try {
        const { Queue, Worker } = await import('bullmq');
        const redisConn = await createBullRedisConnection(REDIS_URL);
        // BullMQ Workers execute blocking commands (BZPOPMIN/BRPOPLPUSH) and MUST NOT share
        // the same ioredis connection as Queues or get/set status calls.
        const imageWorkerConn = redisConn.duplicate();
        const videoWorkerConn = redisConn.duplicate();
        isRedisConnected = true;
        let imageWorker = null;
        let videoWorker = null;
        const disableServerRedis = (reason) => {
            if (!isRedisConnected) return;
            isRedisConnected = false;
            console.warn(`[REDIS] Disabling BullMQ queues and falling back to in-memory status (${reason}).`);
            imageQueue = null;
            videoQueue = null;
            try { imageWorker?.close?.().catch(() => {}); } catch (_) {}
            try { videoWorker?.close?.().catch(() => {}); } catch (_) {}
            try { imageWorkerConn?.disconnect?.(); } catch (_) {}
            try { videoWorkerConn?.disconnect?.(); } catch (_) {}
            try { redisConn?.disconnect?.(); } catch (_) {}
        };
        const handleRedisConnError = (label) => (err) => {
            const msg = err?.message || String(err);
            console.warn(`[REDIS:${label}] Error:`, msg);
            if (/max number of clients|max clients/i.test(msg)) {
                disableServerRedis(msg);
            }
        };
        redisConn.on('error', handleRedisConnError('main'));
        imageWorkerConn.on('error', handleRedisConnError('image-worker'));
        videoWorkerConn.on('error', handleRedisConnError('video-worker'));
        process.once('SIGTERM', () => disableServerRedis('SIGTERM'));
        process.once('SIGINT', () => disableServerRedis('SIGINT'));

        const memUpdateJobStatus = updateJobStatus;
        const memGetJobStatus = getJobStatus;
        updateJobStatus = async (jobId, state, data = null, error = null) => {
            if (!isRedisConnected) return memUpdateJobStatus(jobId, state, data, error);
            try {
                const previous = await getJobStatus(jobId);
                if (previous?.userId && data?.userId && previous.userId !== data.userId) throw new Error('Job owner mismatch');
                const statusData = { ...previous, ...data, state, timestamp: Date.now(), error };
                await redisConn.set(`job-status:${jobId}`, JSON.stringify(statusData), 'EX', 3600);
            } catch (err) {
                if (/max number of clients|max clients/i.test(err?.message || '')) disableServerRedis(err.message);
                return memUpdateJobStatus(jobId, state, data, error);
            }
        };
        getJobStatus = async (jobId) => {
            if (!isRedisConnected) return memGetJobStatus(jobId);
            try {
                const str = await redisConn.get(`job-status:${jobId}`);
                return str ? JSON.parse(str) : memGetJobStatus(jobId);
            } catch (err) {
                if (/max number of clients|max clients/i.test(err?.message || '')) disableServerRedis(err.message);
                return memGetJobStatus(jobId);
            }
        };

        const queuePruningDefaults = {
            removeOnComplete: { age: 3600, count: 100 },
            removeOnFail: { age: 3600, count: 100 },
        };
        imageQueue = new Queue('image-generation', { connection: redisConn, defaultJobOptions: queuePruningDefaults });
        videoQueue = new Queue('video-generation', { connection: redisConn, defaultJobOptions: queuePruningDefaults });

        const CONCURRENCY = parseInt(process.env.QUEUE_CONCURRENCY || '5', 10);

        imageWorker = new Worker('image-generation', async (job) => {
            const { reqBody } = job.data;
            console.log(`[WORKER] Starting image job ${job.id} for model ${reqBody.model}`);
            await updateJobStatus(job.id, 'processing');
            const workerController = new AbortController();
            const workerTimeout = setTimeout(() => workerController.abort(new Error('Image worker timed out after 150s')), 150000);
            const mockReq = { body: reqBody, _generationSignal: workerController.signal };
            let finalUrl = null;
            let workerError = null;
            const mockRes = { 
                json: (d) => { 
                    if (d.error || d.message) workerError = d.message || d.error;
                    if (d.url) finalUrl = d.url; 
                    return d; 
                }, 
                status: () => mockRes, 
                headersSent: false 
            };
            try {
                const mLower = String(reqBody.model || '').toLowerCase();
                if (mLower.includes('gpt') || mLower.includes('sunburst') || mLower.includes('flare') || mLower.includes('dall') || mLower.includes('openai')) {
                    await handleOpenAI(mockReq, mockRes);
                } else {
                    await handleGoogle(mockReq, mockRes);
                }
                if (!finalUrl && !workerError) {
                    throw new Error("AI Engine finished without returning a result or an error message.");
                }
                if (workerError) throw new Error(workerError);
                await updateJobStatus(job.id, 'completed', { url: finalUrl });
            } catch (err) {
                console.error(`[WORKER] Image job ${job.id} failed:`, err.message);
                await updateJobStatus(job.id, 'failed', null, err.message);
                throw err;
            } finally {
                clearTimeout(workerTimeout);
            }
            return { url: finalUrl };
        }, { connection: imageWorkerConn, concurrency: CONCURRENCY });

        videoWorker = new Worker('video-generation', async (job) => {
            if (job.name === MCP_VIDEO_JOB) return processMcpVideoJob(job, deps, renderMcpVideo);
            const { reqBody } = job.data;
            const { provider = 'veo' } = reqBody;
            console.log(`[WORKER] Starting video job ${job.id} | provider: ${provider}`);
            await updateJobStatus(job.id, 'processing');
            try {
                let videoUrl = null;
                if (provider === 'seedance') {
                    videoUrl = await handleSeedanceJob(reqBody);
                } else if (provider === 'omni' || (reqBody.engine && reqBody.engine.toLowerCase().includes('omni'))) {
                    const port = process.env.PORT || 3002;
                    const omniPayload = {
                        ...reqBody,
                        prompt: reqBody.prompt,
                        motionPrompt: reqBody.motionPrompt || reqBody.prompt,
                        image: reqBody.image || reqBody.firstFrame || null,
                        lastFrame: reqBody.lastFrame || null,
                        duration: Number(reqBody.duration) || 6,
                        aspectRatio: reqBody.aspectRatio || reqBody.aspect_ratio || '9:16',
                        aspect_ratio: reqBody.aspectRatio || reqBody.aspect_ratio || '9:16',
                        resolution: reqBody.resolution || '720p',
                        generateAudio: reqBody.generateAudio !== undefined ? Boolean(reqBody.generateAudio) : Boolean(reqBody.generate_audio ?? true),
                        generate_audio: reqBody.generateAudio !== undefined ? Boolean(reqBody.generateAudio) : Boolean(reqBody.generate_audio ?? true),
                        userId: reqBody.userId
                    };
                    const workerHeaders = { 'Content-Type': 'application/json' };
                    if (job.data?.authHeader) workerHeaders['Authorization'] = job.data.authHeader;
                    const resp = await fetch(`http://127.0.0.1:${port}/api/omni-i2v`, {
                        method: 'POST',
                        headers: workerHeaders,
                        body: JSON.stringify(omniPayload)
                    });
                    const d = await resp.json();
                    videoUrl = d.videoUrl || d.url;
                    if (!resp.ok || !videoUrl) {
                        throw new Error(d.error || d.message || `Omni generation failed with status ${resp.status}`);
                    }
                } else if (provider === 'openai') {
                    // OpenAI image generation via queue
                    let finalUrl = null;
                    const mockRes = { json: (d) => { if (d.url) finalUrl = d.url; return d; }, status: () => mockRes, headersSent: false };
                    await handleOpenAI({ body: reqBody }, mockRes);
                    videoUrl = finalUrl;
                } else {
                    // Default: Google Veo 3.1 (full polling loop in worker)
                    videoUrl = await handleVeoJob(reqBody);
                }
                await updateJobStatus(job.id, 'completed', { videoUrl, url: videoUrl });
                console.log(`[WORKER] ✅ Video job ${job.id} completed`);
                return { videoUrl };
            } catch (err) {
                console.error(`[WORKER] ❌ Video job ${job.id} failed:`, err.message);
                await updateJobStatus(job.id, 'failed', null, err.message);
                throw err;
            }
        }, { connection: videoWorkerConn, concurrency: CONCURRENCY });

        console.log('[QUEUE] ✅ Redis connected. BullMQ workers active.');
    } catch (e) {
        console.warn('[QUEUE] Failed to initialize BullMQ:', e.message);
    }
} else {
    console.warn('[QUEUE] ℹ️  Redis not found — running in direct-processing mode.');
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Enhanced HTTP Security Headers
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (process.env.NODE_ENV === 'production') {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
});

const httpServer = http.createServer(app);
const port = process.env.PORT || 3002;

// Storage Base URL for GCS Assets
const storageBase = `https://storage.googleapis.com/${process.env.GCS_BUCKET_NAME || 'zerolensbucket_1'}`;

const corsOptions = {
    origin(origin, callback) {
        if (!origin || isOriginAllowed(origin)) {
            return callback(null, true);
        }
        console.warn(`[CORS Blocked] Origin: ${origin}`);
        return callback(null, false);
    },
    credentials: true
};

app.use(cors(corsOptions));
app.use(compression({
    filter: (req, res) => {
        const url = req.originalUrl || req.url || '';
        if (url.includes('/proxy-image') || url.includes('/proxy/')) return false;
        if (req.headers['x-no-compression'] || res.getHeader('x-no-compression')) return false;
        if (req.headers['range'] || res.getHeader('content-range')) return false;
        const ct = res.getHeader('content-type');
        if (ct && (ct.startsWith('video/') || ct.startsWith('audio/'))) return false;
        return compression.filter(req, res);
    }
}));

// SharedArrayBuffer / FFmpeg Export Headers
app.use((req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'unsafe-none');
    next();
});

// Memory Guard for 1,000+ Users Scaling
app.use((req, res, next) => {
    const memoryUsage = process.memoryUsage();
    const heapUsedMB = Math.round(memoryUsage.heapUsed / 1024 / 1024);
    if (heapUsedMB > 3500) {
        console.warn(`[MEMORY GUARD] Refusing request. (Heap Used: ${heapUsedMB}MB)`);
        return res.status(503).json({ error: 'Server reaching peak memory limit. Please retry in 10 seconds.' });
    }
    next();
});

// Serve static assets for local GCS fallback
app.use('/assets', express.static(path.join(__dirname, 'public', 'assets'), {
    redirect: false,
    setHeaders: (res) => {
        res.set('Access-Control-Allow-Origin', '*');
        res.set('Cross-Origin-Resource-Policy', 'cross-origin');
        res.set('Accept-Ranges', 'bytes');
        res.set('Content-Security-Policy', "default-src 'none'; sandbox");
    }
}));

// RFC 8288 / RFC 9727 Link headers for homepage agent discovery
app.use(discoveryLinkMiddleware);

// Content negotiation for agents requesting Accept: text/markdown (HTML remains default)
app.use(createMarkdownNegotiationMiddleware(__dirname));

// Canonical primary domain enforcement (301 redirect www/secondary domains -> https://zerolens.in)
// and prevent search engines from indexing Cloud Run *.run.app mirror URLs as duplicate content.
app.use((req, res, next) => {
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase().split(':')[0];
    if (host === 'www.zerolens.in' || host === 'zerolens.net' || host === 'www.zerolens.net') {
        return res.redirect(301, `https://zerolens.in${req.originalUrl}`);
    }
    if (host.endsWith('.run.app')) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }
    next();
});

// Dynamic XML sitemap + Google Video Sitemap generated from canonical SEO routes + live Lens showcase videos
app.get('/sitemap.xml', async (req, res) => {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    const activeAssets = await loadActiveLandingAssets({
        supabase: supabaseAdmin || supabase,
        storageService,
    }).catch(() => null);
    return res.send(generateDynamicSitemapXml(activeAssets));
});

// IndexNow ownership verification key file (Option 1: root /{key}.txt)
const INDEXNOW_KEY = (process.env.INDEXNOW_KEY || '7f4e9b2c1a8d60e53b9f1c4d2e8a706b').trim();
if (/^[a-zA-Z0-9-]{8,128}$/.test(INDEXNOW_KEY)) {
    app.get(`/${INDEXNOW_KEY}.txt`, (req, res) => {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(INDEXNOW_KEY);
    });
}

// Serve the static, crawlable industry pages before the generic static middleware
// so their slash and non-slash forms share the canonical page response.
app.get('/real-estate', (req, res) => res.set('Cache-Control', 'no-cache, no-store, must-revalidate').sendFile(path.join(__dirname, 'public', 'real-estate', 'index.html')));
app.get('/fashion', (req, res) => res.set('Cache-Control', 'no-cache, no-store, must-revalidate').sendFile(path.join(__dirname, 'public', 'fashion', 'index.html')));
app.get('/food', (req, res) => res.set('Cache-Control', 'no-cache, no-store, must-revalidate').sendFile(path.join(__dirname, 'public', 'food', 'index.html')));
app.get('/cinema', (req, res) => res.set('Cache-Control', 'no-cache, no-store, must-revalidate').sendFile(path.join(__dirname, 'public', 'cinema', 'index.html')));
app.get('/higgsfield-alternative', (req, res) => res.set('Cache-Control', 'no-cache, no-store, must-revalidate').sendFile(path.join(__dirname, 'public', 'higgsfield-alternative', 'index.html')));
app.get('/blog', (req, res) => res.set('Cache-Control', 'no-cache, no-store, must-revalidate').sendFile(path.join(__dirname, 'public', 'blog', 'index.html')));
app.get('/blog/zerolens-vs-higgsfield-ai-pricing-comparison', (req, res) => res.set('Cache-Control', 'no-cache, no-store, must-revalidate').sendFile(path.join(__dirname, 'public', 'blog', 'zerolens-vs-higgsfield-ai-pricing-comparison', 'index.html')));
app.get('/blog/higgsfield-genjutsu-alternative-zerolens-remix', (req, res) => res.set('Cache-Control', 'no-cache, no-store, must-revalidate').sendFile(path.join(__dirname, 'public', 'blog', 'higgsfield-genjutsu-alternative-zerolens-remix', 'index.html')));
app.get('/ai-video-generator-india', (req, res) => res.set('Cache-Control', 'no-cache, no-store, must-revalidate').sendFile(path.join(__dirname, 'public', 'ai-video-generator-india', 'index.html')));
app.get('/ai-reel-editor', (req, res) => res.set('Cache-Control', 'no-cache, no-store, must-revalidate').sendFile(path.join(__dirname, 'public', 'ai-reel-editor', 'index.html')));
app.get('/ecommerce-product-ads', (req, res) => res.set('Cache-Control', 'no-cache, no-store, must-revalidate').sendFile(path.join(__dirname, 'public', 'ecommerce-product-ads', 'index.html')));

// Serve public static assets (logos, favicons, challenge verification files) directly
app.use(express.static(path.join(__dirname, 'public'), {
    redirect: false,
    maxAge: '1h',
    setHeaders: (res, filePath) => {
        res.set('Access-Control-Allow-Origin', '*');
        res.set('Cross-Origin-Resource-Policy', 'cross-origin');
        if (/[\\/]media[\\/]/.test(filePath)) {
            res.set('Cache-Control', 'public, max-age=31536000, stale-while-revalidate=86400');
        }
    }
}));

// Initialize Supabase
const supabaseUrl = (process.env.VITE_SUPABASE_URL || '').trim();
const supabaseKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
const supabase = (supabaseUrl && supabaseKey && supabaseUrl.startsWith('https://'))
    ? createClient(supabaseUrl, supabaseKey)
    : null;

const adminUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const adminKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const supabaseAdmin = (adminUrl && adminKey) ? createClient(adminUrl, adminKey) : null;

if (supabase) {
    const isServiceKey = supabaseKey === (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    console.log(`[SERVER] Supabase initialized. Using ${isServiceKey ? 'Service Role' : 'Anon'} key.`);
} else {
    console.warn("[SERVER] Supabase NOT configured. check env variables.");
}

const LOCAL_ASSETS_FILE = path.join(__dirname, 'local_assets.json');

function saveLocalAsset(asset) {
    try {
        let assets = [];
        if (fs.existsSync(LOCAL_ASSETS_FILE)) {
            assets = JSON.parse(fs.readFileSync(LOCAL_ASSETS_FILE, 'utf8'));
        }
        assets.unshift({
            id: `local_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            ...asset,
            created_at: asset.created_at || new Date().toISOString()
        });
        fs.writeFileSync(LOCAL_ASSETS_FILE, JSON.stringify(assets.slice(0, 500), null, 2), 'utf8');
    } catch (e) {
        console.error('[LOCAL-DB] Failed to save local asset:', e.message);
    }
}

function getLocalAssets(userId) {
    try {
        if (fs.existsSync(LOCAL_ASSETS_FILE)) {
            const assets = JSON.parse(fs.readFileSync(LOCAL_ASSETS_FILE, 'utf8'));
            return assets.filter(a => a.user_id === userId);
        }
    } catch (e) {
        console.error('[LOCAL-DB] Failed to get local assets:', e.message);
    }
    return [];
}

async function supabaseRestGet(tablePath, timeoutMs = 15000) {
    const url = `${supabaseUrl}/rest/v1/${tablePath}`;
    const headers = {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`
    };
    
    try {
        const resp = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return await resp.json();
    } catch (err) {
        console.error(`[SUPABASE_REST_GET] ${tablePath} failed:`, err.message);
        throw err;
    }
}

// ─────────────────────────────────────────────────────────────
// SECURE CREDITS HELPER (Unified Credit Service)
// ─────────────────────────────────────────────────────────────
async function requireAuth(req) {
    return requireAppUser(req, supabaseAdmin || supabase);
}

async function resolveGoogleApiKey(req, userId, forceVertex = false) {
    // 1. If forceVertex is true or VERTEX_KEY is configured on the backend, ALWAYS prioritize Vertex AI
    if (forceVertex || VERTEX_KEY) {
        return 'VERTEX_AI_CLIENT';
    }
    // 2. Fall back to Google AI Studio API keys
    return process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || process.env.VITE_GOOGLE_API_KEY || process.env.ADMIN_GOOGLE_API_KEY || null;
}

const creditService = createCreditService({ supabase, supabaseAdmin });
setDefaultCreditService(creditService);

async function consumeCredits(userId, cost, reason = 'generation', userMeta = {}) {
    return creditService.consumeCredits(userId, cost, reason, userMeta);
}

async function claimOrCreateSpend(userId, cost, reason = 'generation', userMeta = {}) {
    return creditService.claimOrCreateSpend(userId, cost, reason, userMeta);
}

async function refundCredits(userId, amount, reason = 'generation_refund', meta = {}) {
    return creditService.refundCredits(userId, amount, reason, meta);
}

async function getUserCreditSummary(userId, userMeta = {}) {
    return creditService.getUserCreditSummary(userId, userMeta);
}

// ─────────────────────────────────────────────────────────────
// SHARED HELPER FUNCTIONS
// ─────────────────────────────────────────────────────────────
function findVideoInResponse(obj) {
    if (!obj || typeof obj !== 'object') return null;
    if (obj.candidates && obj.candidates[0]?.finishReason === 'SAFETY') {
        throw new Error("SAFETY_REFUSAL: The cinematic sequence was blocked by safety filters.");
    }
    const matches = [];
    function search(o, depth = 0, path = '') {
        if (!o || typeof o !== 'object' || depth > 10) return;
        if (o.videoBytes || o.videoUri) matches.push({ score: 100, data: o });
        if (o.video || o.generatedVideo || o.videoFileData) {
            const container = o.video || o.generatedVideo || o.videoFileData;
            if (typeof container === 'object') matches.push({ score: 80, data: container });
        }
        if ((o.uri || o.bytesBase64Encoded) && path.toLowerCase().includes('video')) matches.push({ score: 60, data: o });
        if (o.uri || o.bytesBase64Encoded) matches.push({ score: 20, data: o });

        for (const key in o) {
            const lowerKey = key.toLowerCase();
            if (['metadata', 'safetyratings', 'thumbnail', 'preview', 'image', 'base64_image'].includes(lowerKey)) continue;
            if (Object.prototype.hasOwnProperty.call(o, key)) {
                search(o[key], depth + 1, path + (path ? '.' : '') + key);
            }
        }
    }
    search(obj);
    if (matches.length === 0) return null;
    matches.sort((a, b) => b.score - a.score);
    const best = matches[0].data;
    if (best.videoBytes || best.bytesBase64Encoded || best.videoUri || best.uri) return best;
    return null;
}

async function uploadVideoToSupabase(videoBuffer, userId, aspectRatio = '16:9', folder = 'generated', prompt = '', engine = '', extraMetadata = {}) {
    const pipelineC = extraMetadata.pipeline === 'pipeline-c';
    let resolvedBuffer = videoBuffer;
    let targetUserId = userId;
    let targetAspect = aspectRatio;
    let customName = null;

    // Handle flexible caller signature where (videoUrl, fileName, userId) was passed
    if (typeof targetUserId === 'string' && (targetUserId.endsWith('.mp4') || targetUserId.endsWith('.mov') || targetUserId.endsWith('.webm'))) {
        customName = targetUserId;
        targetUserId = (typeof targetAspect === 'string' && !targetAspect.includes(':')) ? targetAspect : 'anon';
        targetAspect = '16:9';
    }

    if (typeof resolvedBuffer === 'string' && (resolvedBuffer.startsWith('http://') || resolvedBuffer.startsWith('https://'))) {
        try {
            console.log(`[STORAGE-VIDEO] Fetching binary video buffer from URL: ${resolvedBuffer}`);
            const media=await fetchAllowedProxyResource(resolvedBuffer,{maxBytes:250*1024*1024});
            resolvedBuffer=media.buffer;
            console.log(`[STORAGE-VIDEO] ✅ Downloaded ${resolvedBuffer.length} bytes for video upload`);
        } catch (fetchErr) {
            console.warn(`[STORAGE-VIDEO] Warning: could not download remote video (${fetchErr.message}), returning direct URL`);
            return resolvedBuffer;
        }
    } else if (typeof resolvedBuffer === 'string' && resolvedBuffer.startsWith('data:')) {
        resolvedBuffer = Buffer.from(resolvedBuffer.split(',')[1], 'base64');
    }

    const name = customName || `veo_${targetUserId || 'anon'}_${Date.now()}.mp4`;
    const cleanFolder = folder || 'generated';
    const filePath = `users/${targetUserId || 'anon'}/${cleanFolder}/${name}`;
    const projectId = extraMetadata.projectId || extraMetadata.project_id || (cleanFolder !== 'generated' ? cleanFolder : 'default');

    try {
        console.log(`[STORAGE-VIDEO] Uploading video ${name} via storageService (${resolvedBuffer?.length || 0} bytes)...`);
        const publicUrl = pipelineC
            ? await storageService.uploadToR2(resolvedBuffer, filePath, 'video/mp4')
            : await storageService.uploadToGCS(resolvedBuffer, filePath, 'video/mp4', BUCKET_NAME);
        
        // Save to local fallback database
        saveLocalAsset({
            name,
            type: 'video',
            url: publicUrl,
            user_id: targetUserId || 'local_user',
            project_id: projectId,
            aspect: targetAspect,
            metadata: { folder: cleanFolder, projectId, project_id: projectId, prompt, engine, ...extraMetadata },
            prompt: prompt,
            engine: engine
        });

        const dbClient = supabaseAdmin || supabase;
        if (dbClient && isValidUuid(targetUserId)) {
            try {
                await dbClient.from('assets').insert([{
                    name,
                    type: 'video',
                    url: publicUrl,
                    user_id: targetUserId,
                    created_at: new Date().toISOString(),
                    model: engine || null,
                    metadata: {
                        aspect: targetAspect,
                        folder: cleanFolder,
                        projectId,
                        project_id: projectId,
                        prompt,
                        engine,
                        ...extraMetadata
                    }
                }]);
                console.log(`[DB-ASSET] Saved video asset ${name} to Supabase`);
            } catch (e) {
                console.warn('[DB]', e.message);
            }
        }
        return publicUrl;
    } catch (err) {
        console.error('[GCS-VIDEO-ERR]', err.message);
        if (pipelineC) throw err;
        return Buffer.isBuffer(resolvedBuffer) ? `data:video/mp4;base64,${resolvedBuffer.toString('base64')}` : resolvedBuffer;
    }
}


async function uploadImageToSupabase(imageBuffer, userId, mimeType = 'image/jpeg', targetBucket = MARKETING_BUCKET, folder = 'generated', aspectRatio = '1:1', prompt = '', engine = '', extraMetadata = {}) {
    const pipelineC = extraMetadata.pipeline === 'pipeline-c';
    const ext = (mimeType.split('/')[1] || 'jpg').replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
    const cleanUserId = userId ? String(userId).trim().replace(/[^a-zA-Z0-9_-]/g, '') : '';
    const isScopedUser = Boolean(cleanUserId && cleanUserId.toLowerCase() !== 'anon' && cleanUserId.toLowerCase() !== 'anonymous');
    const cleanFolder = String(folder || 'generated').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) || 'generated';
    const name = `gen_${isScopedUser ? cleanUserId : 'anon'}_${Date.now()}.${ext}`;
    let filePath = isScopedUser ? `users/${cleanUserId}/${cleanFolder}/${name}` : `${cleanFolder}/anon/${name}`;
    const projectId = extraMetadata.projectId || extraMetadata.project_id || (cleanFolder !== 'generated' ? cleanFolder : 'default');

    try {
        const publicUrl = pipelineC
            ? await storageService.uploadToR2(imageBuffer, filePath, mimeType)
            : await storageService.uploadToGCS(imageBuffer, filePath, mimeType, targetBucket);
        console.log(`[R2-IMAGE] Saved ${filePath} (user=${isScopedUser ? cleanUserId : 'anon'}) -> ${publicUrl}`);
        
        // Save to local fallback database
        saveLocalAsset({
            name,
            type: 'image',
            url: publicUrl,
            user_id: userId || 'local_user',
            project_id: projectId,
            aspect: aspectRatio,
            metadata: { folder: cleanFolder, projectId, project_id: projectId, prompt, engine, ...extraMetadata },
            prompt: prompt,
            engine: engine
        });

        const dbClient = supabaseAdmin || supabase;
        if (dbClient && isValidUuid(userId)) {
            try {
                await dbClient.from('assets').insert([{
                    name,
                    type: 'image',
                    url: publicUrl,
                    user_id: userId,
                    created_at: new Date().toISOString(),
                    model: engine || null,
                    metadata: {
                        aspect: aspectRatio,
                        folder: cleanFolder,
                        projectId,
                        project_id: projectId,
                        prompt,
                        engine,
                        ...extraMetadata
                    }
                }]);
                console.log(`[DB-ASSET] Saved image asset ${name} to Supabase`);
            } catch (e) {
                console.warn('[DB]', e.message);
            }
        }
        return publicUrl;
    } catch (err) {
        console.error('[GCS-IMAGE-ERR]', err.message);
        if (pipelineC) throw err;
        return `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
    }
}

const _resolvedRefImageCache = new Map();
const REF_IMAGE_CACHE_TTL_MS = 15 * 60 * 1000;

async function resolveImageForGemini(imageUrlInput, gcsUri) {
    let imageUrl = imageUrlInput;
    if (imageUrlInput && typeof imageUrlInput === 'object') {
        imageUrl = imageUrlInput.url || imageUrlInput.data || imageUrlInput.dataUrl || imageUrlInput.imageUrl || imageUrlInput.file || '';
        while (imageUrl && typeof imageUrl === 'object') {
            imageUrl = imageUrl.url || imageUrl.data || imageUrl.dataUrl || imageUrl.imageUrl || '';
        }
        if (!gcsUri && imageUrlInput.gcsUri) gcsUri = imageUrlInput.gcsUri;
    }
    if (!imageUrl || typeof imageUrl !== 'string') {
        console.error('[resolveImageForGemini] Provided image URL is invalid or non-string:', imageUrlInput);
        return null;
    }
    if (gcsUri && typeof gcsUri === 'string' && gcsUri.startsWith('gs://')) {
        return { fileData: { fileUri: gcsUri, mimeType: gcsUri.endsWith('.png') ? 'image/png' : 'image/jpeg' } };
    }
    if (imageUrl.startsWith('data:')) {
        try {
            const [meta, b64] = imageUrl.split(',');
            const mimeType = meta.match(/:(.*?);/)?.[1] || 'image/jpeg';
            return { type: 'inline', mimeType, data: b64 };
        } catch (e) {
            console.error('[resolveImageForGemini] Base64 parse failed:', e.message);
            return null;
        }
    }
    try {
        const fullUrl = imageUrl.startsWith('//') ? `https:${imageUrl}` : imageUrl;
        const cached = _resolvedRefImageCache.get(fullUrl);
        if (cached && Date.now() - cached.ts < REF_IMAGE_CACHE_TTL_MS) {
            return { type: 'inline', mimeType: cached.mimeType, data: cached.data };
        }
        const {buffer,contentType:mimeType}=await fetchAllowedProxyResource(fullUrl,{maxBytes:25*1024*1024,timeoutMs:8000});
        const b64Data = buffer.toString('base64');
        if (_resolvedRefImageCache.size >= 20) {
            const oldestKey = _resolvedRefImageCache.keys().next().value;
            if (oldestKey) _resolvedRefImageCache.delete(oldestKey);
        }
        _resolvedRefImageCache.set(fullUrl, { mimeType, data: b64Data, ts: Date.now() });
        return { type: 'inline', mimeType, data: b64Data };
    } catch (err) {
        console.error('[resolveImageForGemini] Fetch failed:', err.message);
        return null;
    }
}

async function resolveFrameUri(frameDataInput) {
    if (!frameDataInput) return null;
    let frameData = frameDataInput;
    while (frameData && typeof frameData === 'object') {
        frameData = frameData.url || frameData.data || frameData.dataUrl || frameData.imageUrl || '';
    }
    if (!frameData || typeof frameData !== 'string') return null;
    try {
        let buffer;
        let mimeType = 'image/png';
        if (frameData.startsWith('data:')) {
            const [meta, b64] = frameData.split(',');
            mimeType = meta.match(/:(.*?);/)?.[1] || 'image/png';
            buffer = Buffer.from(b64, 'base64');
        } else if (frameData.startsWith('http') || frameData.startsWith('//')) {
            const fullUrl = frameData.startsWith('//') ? `https:${frameData}` : frameData;
            const media=await fetchAllowedProxyResource(fullUrl,{maxBytes:25*1024*1024});
            buffer=media.buffer;mimeType=media.contentType;
        } else {
            buffer = Buffer.from(frameData, 'base64');
        }
        return { inlineData: { data: buffer.toString('base64'), mimeType } };
    } catch (e) {
        return null;
    }
}

async function resolveToPublicUrl(imgDataInput, userId) {
    if (!imgDataInput) return null;
    // Unwrap object inputs like { url: '...' } before calling string methods
    let imgData = imgDataInput;
    while (imgData && typeof imgData === 'object') {
        imgData = imgData.url || imgData.data || imgData.dataUrl || imgData.imageUrl || '';
    }
    if (!imgData || typeof imgData !== 'string') return null;
    if (imgData.startsWith('http://') || imgData.startsWith('https://')) return imgData;
    if (imgData.startsWith('//')) return `https:${imgData}`;
    if (imgData.startsWith('blob:')) {
        console.warn('[resolveToPublicUrl] Warning: Unresolved blob URL received on server:', imgData.substring(0, 50));
        return null;
    }
    try {
        let mimeType = 'image/jpeg';
        let ext = 'jpg';
        let base64Content = imgData;

        if (imgData.startsWith('data:')) {
            const matches = imgData.match(/^data:([a-zA-Z0-9-+/.]+);base64,(.+)$/);
            if (matches) {
                mimeType = matches[1].toLowerCase();
                base64Content = matches[2];
                if (mimeType.includes('png')) ext = 'png';
                else if (mimeType.includes('webp')) ext = 'webp';
                else if (mimeType.includes('gif')) ext = 'gif';
                else if (mimeType.includes('mp4')) ext = 'mp4';
                else if (mimeType.includes('quicktime') || mimeType.includes('mov')) ext = 'mov';
                else if (mimeType.includes('webm')) ext = 'webm';
                else if (mimeType.includes('mpeg') || mimeType.includes('mp3')) ext = 'mp3';
                else if (mimeType.includes('wav')) ext = 'wav';
                else if (mimeType.includes('aac')) ext = 'aac';
                else if (mimeType.includes('m4a')) ext = 'm4a';
                else if (mimeType.includes('ogg')) ext = 'ogg';
            } else {
                base64Content = imgData.split(',')[1] || imgData;
            }
        }

        const buffer = Buffer.from(base64Content, 'base64');
        const name = `asset_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${ext}`;
        const filePath = `users/${userId || 'anon'}/temp/${name}`;
        return await storageService.uploadToGCS(buffer, filePath, mimeType);
    } catch (e) {
        console.error('[resolveToPublicUrl] upload error:', e);
        return null;
    }
}

// ─────────────────────────────────────────────────────────────
// CORE GENERATION HANDLERS
// ─────────────────────────────────────────────────────────────
async function handleKieVeo(req, res) {
    try {
        const { prompt, firstFrame, duration, userId } = req.body;
        const apiKey = process.env.KIE_API_KEY || process.env.KLING_API_KEY;
        const imgUrl = await resolveToPublicUrl(firstFrame, userId);

        const resp = await fetch("https://api.kie.ai/api/v1/jobs/createTask", {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
            body: JSON.stringify({
                model: "veo-3.1-generate-preview",
                input: { prompt, image_urls: imgUrl ? [imgUrl] : [], duration: String(duration || 6) }
            })
        });
        const d = await resp.json();
        res.json(d);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function handleKling(req, res) {
    try {
        const { prompt, firstFrame, lastFrame, duration, userId } = req.body;
        const apiKey = process.env.KIE_API_KEY || process.env.KLING_API_KEY;
        const [imgUrl, tailUrl] = await Promise.all([
            resolveToPublicUrl(firstFrame, userId),
            resolveToPublicUrl(lastFrame, userId)
        ]);

        const resp = await fetch("https://api.kie.ai/api/v1/jobs/createTask", {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
            body: JSON.stringify({
                model: "kling-3.0/video",
                input: { prompt, image_urls: imgUrl ? [imgUrl] : (tailUrl ? [tailUrl] : []), duration: String(duration || 5) }
            })
        });
        const d = await resp.json();
        res.json(d);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

const {
    handleOpenAI,
    handleGoogle,
} = createImageGenerationService({
    GoogleGenAI,
    Jimp,
    fetchAllowedProxyResource,
    getOpenAIClient,
    resolveGoogleApiKey,
    getVertexToken,
    VERTEX_KEY,
    VERTEX_PROJECT_ID,
    VERTEX_LOCATION,
    resolveImageForGemini,
    resolveFrameUri,
    handleKling,
    handleKieVeo,
    uploadImageToSupabase,
});

// ─────────────────────────────────────────────────────────────
// QUEUE JOB HANDLERS — called by BullMQ video-generation worker
// These run INSIDE the worker (off the HTTP thread) and do the
// full polling loop so the API responds instantly with a jobId.
// ─────────────────────────────────────────────────────────────

async function handleVeoJob(reqBody) {
    const {
        prompt, firstFrame, userId, aspectRatio, aspect_ratio,
        duration = 8, resolution = '720p', model
    } = reqBody;

    const validDuration = [4, 6, 8].includes(Number(duration)) ? Number(duration) : 8;
    const validAspectRatio = ['16:9', '9:16', '1:1'].includes(aspectRatio || aspect_ratio)
        ? (aspectRatio || aspect_ratio) : '16:9';
    const validResolution = ['720p', '1080p', '4k'].includes(resolution) ? resolution : '720p';
    const modelName = model || 'veo-3.1-generate-preview';

    const apiKey = await resolveGoogleApiKey(null, userId, true);
    const token = await getVertexToken();
    if (!token && !apiKey) throw new Error('No Veo auth credentials configured (GOOGLE_API_KEY or service account)');

    const instance = { prompt };
    if (firstFrame) {
        const resolved = await resolveFrameUri(firstFrame);
        if (resolved?.inlineData) instance.image = resolved.inlineData;
    }

    const isVertex = apiKey === 'VERTEX_AI_CLIENT';
    const activeApiKey = isVertex ? null : apiKey;
    const vertexModel = (modelName.includes('fast')) ? 'veo-3.1-fast-generate-001' : 'veo-3.1-generate-001';

    const endpoint = isVertex && token
        ? `https://${VERTEX_LOCATION}-aiplatform.googleapis.com/v1/projects/${VERTEX_PROJECT_ID}/locations/${VERTEX_LOCATION}/publishers/google/models/${vertexModel}:predictLongRunning`
        : activeApiKey
            ? `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:predictLongRunning?key=${activeApiKey}`
            : `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:predictLongRunning`;
    const headers = { 'Content-Type': 'application/json' };
    if ((!activeApiKey && token) || isVertex) headers['Authorization'] = `Bearer ${token}`;

    const initResp = await fetch(endpoint, {
        method: 'POST', headers,
        body: JSON.stringify({
            instances: [instance],
            parameters: { sampleCount: 1, aspectRatio: validAspectRatio, durationSeconds: validDuration, resolution: validResolution }
        })
    });
    let operation = await initResp.json();
    if (operation.error) throw new Error(operation.error.message || 'Veo operation initiation failed');
    console.log(`[VEO-JOB] Operation started: ${operation.name}`);

    // Poll until done (max ~6 minutes)
    let attempts = 0;
    while (!operation.done && attempts < 60) {
        await new Promise(r => setTimeout(r, 6000));
        attempts++;
        try {
            const pollUrl = isVertex && token
                ? `https://${VERTEX_LOCATION}-aiplatform.googleapis.com/v1/${operation.name.includes('/') ? operation.name : `projects/${VERTEX_PROJECT_ID}/locations/${VERTEX_LOCATION}/operations/${operation.name}`}`
                : activeApiKey
                    ? `https://generativelanguage.googleapis.com/v1beta/${operation.name}?key=${activeApiKey}`
                    : `https://generativelanguage.googleapis.com/v1beta/${operation.name}`;
            const pollHeaders = ((!activeApiKey && token) || isVertex) ? { 'Authorization': `Bearer ${token}` } : {};
            const pollResp = await fetch(pollUrl, { headers: pollHeaders });
            if (pollResp.ok) {
                const polled = await pollResp.json();
                if (polled.error) throw new Error(polled.error.message || 'Veo poll error');
                operation = polled;
            }
            if (attempts % 5 === 0) console.log(`[VEO-JOB] Still generating... (${attempts * 6}s elapsed)`);
        } catch (e) {
            if (e.message.includes('poll error')) throw e;
            console.warn(`[VEO-JOB] Poll retry (attempt ${attempts}):`, e.message);
        }
    }

    if (!operation.done) throw new Error('Veo generation timed out after 6 minutes');

    const video = findVideoInResponse(operation);
    if (!video) throw new Error('No video data found in Veo response');

    let videoBuffer;
    if (video.videoBytes || video.bytesBase64Encoded) {
        const b64 = video.videoBytes
            ? Buffer.from(video.videoBytes).toString('base64')
            : video.bytesBase64Encoded;
        videoBuffer = Buffer.from(b64, 'base64');
    } else if (video.uri) {
        const dlUrl = apiKey ? `${video.uri}&key=${apiKey}` : video.uri;
        const dlHeaders = (!apiKey && token) ? { 'Authorization': `Bearer ${token}` } : {};
        const dlResp = await fetch(dlUrl, { headers: dlHeaders });
        if (!dlResp.ok) throw new Error(`Veo video download failed: ${dlResp.statusText}`);
        videoBuffer = Buffer.from(await dlResp.arrayBuffer());
    }

    if (!videoBuffer) throw new Error('Could not extract video buffer from Veo response');
    console.log(`[VEO-JOB] ✅ Downloaded (${Math.round(videoBuffer.length / 1024)}KB), uploading to storage...`);
    return await uploadVideoToSupabase(videoBuffer, userId, validAspectRatio, 'generated', prompt || '', model || 'Veo 3.1');
}

async function handleSeedanceJob(reqBody, kieModel) {
    const {
        engine = 'seedance-fast', prompt, firstFrame, lastFrame,
        aspectRatio = '16:9', duration = 5, resolution = '720p',
        generateAudio, userId
    } = reqBody;

    const arkApiKey  = process.env.ARK_API_KEY;
    const kieApiKey  = process.env.KIE_API_KEY;
    const preferKie  = process.env.PREFER_KIE === 'true';

    const resolvedFirst = firstFrame ? await resolveToPublicUrl(firstFrame, userId) : null;
    const resolvedLast  = lastFrame  ? await resolveToPublicUrl(lastFrame,  userId) : null;

    let taskId     = null;
    let taskEngine = null;

    // --- BytePlus Ark path ---
    if (arkApiKey && !preferKie) {
        const targetModel = reqBody.model || (engine === 'seedance-fast'
            ? 'dreamina-seedance-2-0-fast-260128' : 'dreamina-seedance-2-0-260128');
        const content = [];
        if (prompt)        content.push({ type: 'text',      text:      prompt });
        if (resolvedFirst) content.push({ type: 'image_url', image_url: { url: resolvedFirst }, role: 'first_frame' });
        if (resolvedLast)  content.push({ type: 'image_url', image_url: { url: resolvedLast  }, role: 'last_frame'  });

        try {
            const createResp = await fetch('https://ark.ap-southeast.bytepluses.com/api/v3/contents/generations/tasks', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${arkApiKey}` },
                body: JSON.stringify({ model: targetModel, content, generate_audio: !!generateAudio, ratio: aspectRatio, duration: Number(duration), watermark: false })
            });
            const d = await createResp.json();
            if (!d.error && d.id) { taskId = d.id; taskEngine = 'ark'; }
            else console.warn('[SEEDANCE-JOB] Ark failed, trying Kie.ai:', d.error?.message || d);
        } catch (e) {
            console.warn('[SEEDANCE-JOB] Ark request error:', e.message);
        }
    }

    // --- Kie.ai path (primary or fallback) ---
    if (!taskId && kieApiKey) {
        const input = {
            prompt,
            aspect_ratio: (aspectRatio || '16:9').replace('/', ':'),
            duration: Number(duration) || 5,
            resolution: resolution === '4k' ? '1080p' : (resolution || '720p'),
            generate_audio: !!generateAudio,
            web_search: false
        };
        if (resolvedFirst) input.first_frame_url = resolvedFirst;
        if (resolvedLast)  input.last_frame_url  = resolvedLast;

        const model = reqBody.model || kieModel || 'bytedance/seedance-2-fast';
        const createResp = await fetch('https://api.kie.ai/api/v1/jobs/createTask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${kieApiKey}` },
            body: JSON.stringify({ model, input })
        });
        const d = await createResp.json();
        if (d.code === 200 && d.data?.taskId) {
            taskId = d.data.taskId; taskEngine = 'kie';
        } else {
            throw new Error(`Kie.ai task creation failed: ${d.msg || JSON.stringify(d)}`);
        }
    }

    if (!taskId) throw new Error('No Seedance API key configured. Set ARK_API_KEY or KIE_API_KEY in Railway.');
    console.log(`[SEEDANCE-JOB] Task created: ${taskId} via ${taskEngine}`);

    // --- Poll until done (max ~10 minutes) ---
    for (let attempts = 0; attempts < 100; attempts++) {
        await new Promise(r => setTimeout(r, 6000));
        try {
            let finalUrl = null;

            if (taskEngine === 'ark') {
                const pollResp = await fetch(
                    `https://ark.ap-southeast.bytepluses.com/api/v3/contents/generations/tasks/${taskId}`,
                    { headers: { 'Authorization': `Bearer ${arkApiKey}` } }
                );
                const d = await pollResp.json();
                if (d.status === 'succeeded') finalUrl = d.content?.video_url;
                if (d.status === 'failed') throw new Error(d.error?.message || 'Ark Seedance generation failed');
            } else {
                const pollResp = await fetch(
                    `https://api.kie.ai/api/v1/jobs/task?taskId=${taskId}`,
                    { headers: { 'Authorization': `Bearer ${kieApiKey}` } }
                );
                const d = await pollResp.json();
                const state = d.data?.status;
                if (state === 'succeed' || state === 'completed')
                    finalUrl = d.data?.videos?.[0]?.url || d.data?.resultUrl;
                if (state === 'failed' || state === 'error')
                    throw new Error(d.data?.failMsg || 'Kie.ai Seedance generation failed');
            }

            if (finalUrl) {
                console.log(`[SEEDANCE-JOB] ✅ Video ready, uploading to storage...`);
                const videoResp = await fetch(finalUrl);
                const ab = await videoResp.arrayBuffer();
                return await uploadVideoToSupabase(Buffer.from(ab), userId, aspectRatio, 'generated', prompt || '', engine || 'Seedance');
            }
            if (attempts % 5 === 0) console.log(`[SEEDANCE-JOB] Processing... (${attempts * 6}s elapsed)`);
        } catch (e) {
            if (e.message.includes('failed')) throw e;
            console.warn(`[SEEDANCE-JOB] Poll error (attempt ${attempts}):`, e.message);
        }
    }
    throw new Error('Seedance generation timed out after 10 minutes');
}

// -------------------------------------------------------------
// WEB/WEBSOCKET SERVER ORCHESTRATION & PROGRESS HANDLERS
// -------------------------------------------------------------
const activeTaskWS = new Map();

function broadcastProgress(taskId, step, total, message) {
    const ws = activeTaskWS.get(taskId);
    if (ws && ws.readyState === 1) {
        ws.send(JSON.stringify({ type: 'progress', taskId, step, total, message }));
    }
}

function broadcastComplete(taskId, resultData = null) {
    const ws = activeTaskWS.get(taskId);
    if (ws && ws.readyState === 1) {
        ws.send(JSON.stringify({ type: 'complete', taskId, data: resultData }));
    }
}

import { WebSocketServer } from 'ws';
import { attachMobileDirectorLiveWs } from './server/agents/mobileDirectorLiveWs.js';

const wss = new WebSocketServer({noServer:true,maxPayload:16384});
const directorWss = new WebSocketServer({noServer:true,maxPayload:2 * 1024 * 1024});

httpServer.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname === '/ws/mobile-director') {
        directorWss.handleUpgrade(req, socket, head, (ws) => {
            directorWss.emit('connection', ws, req);
        });
    } else {
        wss.handleUpgrade(req, socket, head, (ws) => {
            wss.emit('connection', ws, req);
        });
    }
});

directorWss.on('connection', (ws, req) => {
    if (!deps.mobileDirectorCtx) return ws.close(1011, 'Mobile director not ready');
    attachMobileDirectorLiveWs({ ws, req, ...deps.mobileDirectorCtx });
});
wss.on('connection',(ws,req)=>{
    if(wss.clients.size>100 || !isOriginAllowed(req.headers.origin))return ws.close(1008,'Connection refused');
    let user=null,busy=false,messages=0;
    const authDeadline=setTimeout(()=>ws.close(1008,'Authentication required'),10000);
    const lifetime=setTimeout(()=>ws.close(1008,'Reconnect with a fresh session'),15*60*1000);
    const windowTimer=setInterval(()=>{messages=0;},60000);
    ws.on('message',async raw=>{
        if(++messages>120 || busy)return ws.close(1008,'Message limit');
        busy=true;
        try{
            const data=JSON.parse(raw);
            if(!user){
                if(data.type!=='authenticate'||typeof data.token!=='string'||data.token.length>16384)
                    return ws.close(1008,'Authentication required');
                const client=supabaseAdmin||supabase;
                const result=await client?.auth?.getUser(data.token);
                if(result?.error||!result?.data?.user?.id)return ws.close(1008,'Invalid session');
                user=result.data.user;clearTimeout(authDeadline);
                if(ws.readyState===1)ws.send(JSON.stringify({type:'connected'}));
                return;
            }
            if(data.type==='subscribe' && typeof data.taskId==='string' && data.taskId.length<=128){
                const job=await getJobStatus(data.taskId);
                if(!job || job.userId!==user.id)return ws.close(1008,'Job not found');
                if(ws.readyState===1)activeTaskWS.set(data.taskId,ws);
            }
        }catch{ws.close(1008,'Invalid message');}finally{busy=false;}
    });
    ws.on('close',()=>{
        clearTimeout(authDeadline);clearTimeout(lifetime);clearInterval(windowTimer);
        for(const [key,value] of activeTaskWS)if(value===ws)activeTaskWS.delete(key);
    });
});

// ── RAZORPAY AUTOMATED Webhook (S2 signature timingSafeEqual verify) ─────────
// Razorpay webhook must be placed BEFORE express.json() to get the raw body
app.post(['/api/webhook/razorpay', '/api/webhooks/razorpay'],
    express.raw({ type: 'application/json' }),
    async (req, res) => {
    try {
        const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
        if (!webhookSecret) {
            console.error('[RAZORPAY_WEBHOOK] RAZORPAY_WEBHOOK_SECRET not set!');
            return res.status(500).json({ error: 'Webhook secret not configured on server.' });
        }

        const razorpaySignature = String(req.headers['x-razorpay-signature'] || '').trim();
        if (!razorpaySignature) {
            return res.status(401).json({ error: 'Missing signature header.' });
        }

        const rawBody = req.body;
        const expectedSignature = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');

        const sigBuf = Buffer.from(razorpaySignature, 'hex');
        const expBuf = Buffer.from(expectedSignature, 'hex');
        if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
            return res.status(401).json({ error: 'Invalid signature.' });
        }

        const payload = JSON.parse(rawBody.toString());
        if (payload.event === 'payment.captured' || payload.event === 'order.paid' || payload.event === 'payment_link.paid') {
            const payment = payload.payload?.payment?.entity || payload.payload?.payment_link?.entity || {};
            const amount_in_rs = Number(payment.amount || payment.amount_paid || 0) / 100;
            let userId = payment.notes?.client_id || payment.notes?.user_id;
            const customerEmail = String(payment.email || payment.customer?.email || payment.notes?.email || '').trim().toLowerCase();
            const customerPhone = String(payment.contact || payment.customer?.contact || payment.notes?.phone || '').trim();
            const paymentMethod = String(payment.method || 'upi').trim().toLowerCase();
            const paymentVpa = String(payment.vpa || '').trim();
            const transaction_id = payment.id || payment.order_id || 'N/A';

            console.log('[RAZORPAY_PAYMENT_LOG]', JSON.stringify({
                event: payload.event,
                transaction_id,
                amount_in_rs,
                paymentMethod,
                vpa: paymentVpa || undefined,
                customerEmail: customerEmail || undefined,
                customerPhone: customerPhone || undefined,
                initialUserId: userId || null,
                at: new Date().toISOString(),
            }));

            if (!userId && customerEmail && supabaseAdmin) {
                const { data: profileByEmail } = await supabaseAdmin
                    .from('profiles')
                    .select('id')
                    .ilike('email', customerEmail)
                    .maybeSingle();
                if (profileByEmail) {
                    userId = profileByEmail.id;
                    console.log(`[RAZORPAY_WEBHOOK] Resolved userId ${userId} via customer email ${customerEmail}`);
                }
            }

            if (userId) {
                let creditsToAdd = 0;
                let targetTier = null;
                let planName = 'TOP-UP';
                let validityDays = 90;
                let unlimitedLiteDays = 0;

                // Exact Match Checks (Plans & Top-Ups — synced with PricingPage.jsx & creditsRoutes.js · 1 Coin = ₹2)
                if (amount_in_rs === 9999 || amount_in_rs === 10000 || amount_in_rs === 7999) {
                    creditsToAdd = 5750; targetTier = 'ENTERPRISE'; planName = 'Agency Max'; validityDays = 365; unlimitedLiteDays = 7;
                } else if (amount_in_rs === 4999 || amount_in_rs === 5000 || amount_in_rs === 3999) {
                    creditsToAdd = 2750; targetTier = 'DIRECTOR'; planName = 'Director'; validityDays = 365; unlimitedLiteDays = 7;
                } else if (amount_in_rs === 2499 || amount_in_rs === 2500 || amount_in_rs === 1999) {
                    creditsToAdd = 1300; targetTier = 'INFLUENCER'; planName = 'Studio Master'; validityDays = 365; unlimitedLiteDays = 3;
                } else if (amount_in_rs === 999 || amount_in_rs === 1000) {
                    creditsToAdd = 650; targetTier = 'CREATOR'; planName = 'Creator Pro (500 + 150 Bonus Coins)'; validityDays = 180;
                } else if (amount_in_rs === 299 || amount_in_rs === 300 || amount_in_rs === 399 || amount_in_rs === 319) {
                    creditsToAdd = 150; targetTier = 'STARTER'; planName = 'Starter Fuel'; validityDays = 90;
                } else if (amount_in_rs >= 88 && amount_in_rs <= 105) {
                    // Single-video Template Best Quality Pass (₹90 / ₹100)
                    creditsToAdd = 120; planName = 'Template Best Quality Render (₹90)'; validityDays = 90;
                    await r2vTemplateQueue.grantPaidPass(userId, 'best', transaction_id).catch(() => {});
                } else if (amount_in_rs >= 55 && amount_in_rs <= 65) {
                    // Single-video Template 720p HD Pass (₹60)
                    creditsToAdd = 50; planName = 'Template 720p HD Render (₹60)'; validityDays = 90;
                    await r2vTemplateQueue.grantPaidPass(userId, '720p', transaction_id).catch(() => {});
                } else {
                    console.warn(`[RAZORPAY_WEBHOOK] Unrecognized payment amount ₹${amount_in_rs} (tx=${transaction_id}) for user ${userId}. Skipping automatic credit grant.`);
                }

                if (creditsToAdd > 0 && supabaseAdmin) {
                    const webhookResult = await withUserCreditLock(userId, async () => {
                        const { data: existingPayment } = await supabaseAdmin
                            .from('billing_history')
                            .select('id')
                            .eq('transaction_id', transaction_id)
                            .maybeSingle();

                        if (existingPayment) {
                            console.log(`[RAZORPAY_WEBHOOK] Duplicate payment ignored: ${transaction_id}`);
                            return { duplicate: true };
                        }

                        // Insert billing_history FIRST so the DB unique index on transaction_id
                        // atomically blocks concurrent duplicate deliveries (e.g. payment.captured + order.paid).
                        const methodTag = paymentMethod ? paymentMethod.toUpperCase() : 'UPI';
                        const recordedPlanName = `${planName} (${methodTag}${paymentVpa ? ` · ${paymentVpa}` : ''})`;
                        const { error: billErr } = await supabaseAdmin
                            .from('billing_history')
                            .insert({ user_id: userId, plan_name: recordedPlanName, amount: amount_in_rs, status: 'SUCCESS', transaction_id });

                        if (billErr) {
                            if (billErr.code === '23505' || /duplicate key/i.test(billErr.message || '')) {
                                console.log(`[RAZORPAY_WEBHOOK] Concurrent duplicate payment blocked by unique index: ${transaction_id}`);
                                return { duplicate: true };
                            }
                            throw billErr;
                        }

                        const { data: profile } = await supabaseAdmin.from('profiles').select('*').eq('id', userId).single();
                        const nowMs = Date.now();
                        const isCurrentlyExpired = Boolean(profile?.credits_expires_at && new Date(profile.credits_expires_at).getTime() < nowMs);
                        const baseBalance = isCurrentlyExpired ? 0 : (profile?.shorts_balance ?? 0);
                        const new_balance = baseBalance + creditsToAdd;

                        const validityBaseMs = (profile?.credits_expires_at && new Date(profile.credits_expires_at).getTime() > nowMs)
                            ? new Date(profile.credits_expires_at).getTime()
                            : nowMs;
                        const nextExpiresAt = new Date(validityBaseMs + validityDays * 86400000).toISOString();

                        const liteBaseMs = (profile?.unlimited_lite_until && new Date(profile.unlimited_lite_until).getTime() > nowMs)
                            ? new Date(profile.unlimited_lite_until).getTime()
                            : nowMs;
                        const nextUnlimitedLiteUntil = unlimitedLiteDays > 0
                            ? new Date(liteBaseMs + unlimitedLiteDays * 86400000).toISOString()
                            : null;

                        const profileUpdate = {
                            shorts_balance: new_balance,
                            last_payment_at: new Date(nowMs).toISOString(),
                            credits_expires_at: nextExpiresAt,
                            ...(nextUnlimitedLiteUntil ? { unlimited_lite_until: nextUnlimitedLiteUntil } : {})
                        };
                        const resolvedTier = targetTier ? resolveUpgradedTier(profile?.tier, targetTier) : profile?.tier;
                        if (resolvedTier) profileUpdate.tier = resolvedTier;

                        const { error: upErr } = await supabaseAdmin.from('profiles').update(profileUpdate).eq('id', userId);
                        if (upErr) {
                            // Graceful fallback if 20261117_credit_validity_and_plans.sql has not been applied yet
                            const baseUpdate = { shorts_balance: new_balance, last_payment_at: new Date(nowMs).toISOString() };
                            if (resolvedTier) baseUpdate.tier = resolvedTier;
                            await supabaseAdmin.from('profiles').update(baseUpdate).eq('id', userId);
                        }
                        await supabaseAdmin.from('shorts_transactions').insert({
                            user_id: userId,
                            amount: creditsToAdd,
                            action_type: 'razorpay_payment',
                            reason: `Purchase: ${planName} via ${paymentMethod.toUpperCase()}${paymentVpa ? ` (${paymentVpa})` : ''} [tx:${transaction_id}]`,
                        });
                        return { duplicate: false, profile, new_balance };
                    });

                    if (webhookResult?.duplicate) {
                        return res.status(200).json({ success: true, duplicate: true });
                    }

                    // Instant Admin Payment Alert Email so zero payments are ever missed
                    sendAdminPaymentAlertEmail({
                        amountPaid: amount_in_rs,
                        planName,
                        paymentMethod,
                        vpa: paymentVpa,
                        customerEmail: customerEmail || webhookResult?.profile?.email || '',
                        customerPhone: customerPhone || webhookResult?.profile?.phone || '',
                        userId,
                        transactionId: transaction_id,
                        creditsAdded: creditsToAdd,
                        newBalance: webhookResult?.new_balance,
                        matched: true,
                    }).catch(e => console.error('[RAZORPAY_ADMIN_ALERT] Failed:', e?.message || e));

                    // Automated Payment Confirmation Email from support@zerolens.in
                    const recipientEmail = customerEmail || webhookResult?.profile?.email;
                    if (recipientEmail) {
                        sendPaymentSuccessEmail({
                            email: recipientEmail,
                            name: webhookResult?.profile?.full_name || 'Creator',
                            planName,
                            amountPaid: amount_in_rs,
                            creditsAdded: creditsToAdd,
                            newBalance: webhookResult.new_balance,
                            transactionId: transaction_id
                        }).catch(e => console.error('[RAZORPAY_EMAIL] Failed to send payment confirmation email:', e));
                    }

                    // Server-side Meta Conversions API (Purchase event deduplicated via Razorpay transaction_id)
                    const [firstName, ...restName] = String(webhookResult?.profile?.full_name || '').trim().split(/\s+/);
                    sendMetaCapiEvent({
                        eventName: 'Purchase',
                        eventId: `razorpay_${transaction_id}`,
                        eventSourceUrl: `${APP_ORIGIN}/pricing`,
                        actionSource: 'website',
                        userData: {
                            email: recipientEmail,
                            phone: payment.contact || webhookResult?.profile?.phone,
                            firstName: firstName || undefined,
                            lastName: restName.join(' ') || undefined,
                            externalId: userId,
                        },
                        customData: {
                            value: amount_in_rs,
                            currency: String(payment.currency || 'INR').toUpperCase(),
                            content_name: planName,
                            content_type: 'product',
                            content_ids: [String(targetTier || planName)],
                            num_items: 1,
                        },
                    }).catch(e => console.warn('[META_CAPI] Purchase dispatch failed:', e?.message || e));
                }
            } else {
                console.warn(`[RAZORPAY_WEBHOOK] Payment received (${transaction_id}) but could not match any user_id or email (${customerEmail})`);
                // Always alert admin on unmatched payments so we never miss a single rupee
                sendAdminPaymentAlertEmail({
                    amountPaid: amount_in_rs,
                    planName: amount_in_rs >= 88 && amount_in_rs <= 105 ? 'Template Best Quality (₹90)' : amount_in_rs >= 55 && amount_in_rs <= 65 ? 'Template 720p HD (₹60)' : `Unmatched Payment (₹${amount_in_rs})`,
                    paymentMethod,
                    vpa: paymentVpa,
                    customerEmail,
                    customerPhone,
                    userId: '',
                    transactionId: transaction_id,
                    creditsAdded: 0,
                    newBalance: null,
                    matched: false,
                }).catch(e => console.error('[RAZORPAY_ADMIN_ALERT] Unmatched alert failed:', e?.message || e));
            }

            // Automated Filmmaking Workshop confirmation email for registered + paid attendees
            const paidLookupEmail = String(customerEmail || '').trim().toLowerCase();
            if (paidLookupEmail) {
                try {
                    const { data: paidRegs } = await supabaseAdmin
                        .from('workshop_registrations')
                        .update({ status: 'paid' })
                        .eq('email', paidLookupEmail)
                        .eq('status', 'awaiting_payment')
                        .select('id, name, email, pack_credits, pack_price, workshop_date');
                    if (Array.isArray(paidRegs) && paidRegs.length > 0) {
                        const latestReg = paidRegs[0];
                        sendWorkshopEnrollmentEmail({
                            email: latestReg.email,
                            name: latestReg.name,
                            workshopDate: latestReg.workshop_date,
                            packCredits: latestReg.pack_credits,
                            packPrice: latestReg.pack_price,
                        }).catch((e) => console.error('[WORKSHOP_PAID_EMAIL] Failed to send:', e?.message || e));
                    }
                } catch (wsErr) {
                    console.warn('[WORKSHOP_PAID_EMAIL] Lookup/update failed:', wsErr?.message || wsErr);
                }
            }
        }
        res.status(200).json({ success: true });
    } catch (err) {
        console.error('[RAZORPAY_WEBHOOK_ERROR]:', err);
        res.status(500).json({ error: err.message });
    }
});

// JSON parsers

// Rate Limiting
const apiLimiter = rateLimit({
    windowMs: 1 * 60 * 1000,
    max: 500,
    message: { error: 'Too many requests' },
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => false
});
app.use('/api/', apiLimiter);
app.use(express.json({limit:'32mb'}));
app.use(express.urlencoded({limit:'64kb',extended:false}));

// ── Automated Welcome Email Endpoint (support@zerolens.in) ─────────
app.post('/api/auth/welcome', createWelcomeEmailHandler({
    requireAuth, db: supabaseAdmin || supabase, sendWelcomeEmail
}));



// OpenAI Domain Verification for MCP Apps
app.get('/.well-known/openai-apps-challenge', (req, res) => {
    res.setHeader('Content-Type', 'text/plain');
    res.send('ft2QfXJHHo2eTq7c4RbGnsTyHNZpEkQ3vCTpU_IEr1A');
});

// Shared SPA HTML renderer so '/' and all app tabs receive route SEO meta, VideoObject JSON-LD, runtime env,
// and route-scoped preloads (landing hero poster is preloaded only on '/').
async function sendSpaIndexHtml(res, routePath) {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    const indexPath = path.join(__dirname, 'dist', 'index.html');
    if (!fs.existsSync(indexPath)) {
        return res.status(404).send('Application build not found. Please run npm run build.');
    }
    try {
        if (NOINDEX_ROUTES.has(routePath)) {
            res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        const activeAssets = NOINDEX_ROUTES.has(routePath)
            ? null
            : await loadActiveLandingAssets({
                  supabase: supabaseAdmin || supabase,
                  storageService,
              }).catch(() => null);
        let html = fs.readFileSync(indexPath, 'utf8');
        html = injectRouteSeoMeta(html, routePath, activeAssets);
        const envScript = `<script>window.__ENV__=${JSON.stringify({
            VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '',
            VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '',
            VITE_API_URL: process.env.VITE_API_URL || '',
            VITE_MOBILE_RECORD_ORIGIN: process.env.VITE_MOBILE_RECORD_ORIGIN || (process.env.NODE_ENV === 'production' ? APP_ORIGIN : '')
        })};</script>`;
        html = html.replace('</head>', `${envScript}</head>`);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(html);
    } catch (e) {
        return res.sendFile(indexPath);
    }
}

app.get(['/', '/index.html'], (req, res) => { void sendSpaIndexHtml(res, '/'); });

// Production static serving. Apply cache policy at the FIRST static handler.
app.use(express.static(path.join(__dirname, 'dist'), staticAssetOptions(path.join(__dirname, 'dist'))));

// -------------------------------------------------------------
// MODULE MOUNTINGS (Passing Dependencies Object)
// -------------------------------------------------------------
const deps = {
    supabase,
    supabaseAdmin,
    storage,
    BUCKET_NAME,
    MARKETING_BUCKET,
    MARKETING_FOLDER,
    VERTEX_PROJECT_ID,
    VERTEX_LOCATION,
    VERTEX_KEY,
    getVertexToken,
    openaiChat,
    getOpenAIClient,
    getGeminiClient,
    client,
    imageQueue,
    imageGenerationQueue,
    fetchAllowedProxyResource,
    get videoQueue() { return videoQueue; },
    handleSeedanceJob,
    updateJobStatus,
    getJobStatus,
    upload,
    requireAuth,
    resolveGoogleApiKey,
    consumeCredits,
    claimOrCreateSpend,
    refundCredits,
    getUserCreditSummary,
    handleGoogle,
    handleOpenAI,
    handleKling,
    uploadImageToSupabase,
    uploadVideoToSupabase,
    resolveFrameUri,
    resolveToPublicUrl,
    broadcastProgress,
    broadcastComplete,
    findVideoInResponse,
    geminiService,
    audioService,
    storageService,
    workspaceService,
    visionService,
    vectorService,
    masterExportService,
    supabaseRestGet,
    LOCAL_ASSETS_FILE,
    saveLocalAsset
};

import createCreditsRouter from './server/routes/creditsRoutes.js';
import createImageRouter from './server/routes/imageRoutes.js';
import createVideoRouter from './server/routes/videoRoutes.js';
import { r2vTemplateQueue } from './server/queues/r2vTemplateQueue.js';
import { createOmniService } from './server/routes/omniRoutes.js';
import { MCP_VIDEO_JOB, processMcpVideoJob } from './server/mcp/videoJobs.js';
import { renderMcpVideo } from './server/mcp/tools/videoTools.js';
import createSeedanceRouter from './server/routes/seedanceRoutes.js';
import createMagi2Router from './server/routes/magi2Routes.js';
import createMuseVideoRouter from './server/routes/museVideoRoutes.js';
import createVivixRouter from './server/routes/realEstateVivixRoutes.js';
import createRealEstateFloorplan3dRouter from './server/routes/realEstateFloorplan3dRoutes.js';
import { createEditTableMayaReference } from './server/routes/edits/subrouters/editTableMayaBridge.js';
import createVivixMayaVoiceRouter from './server/routes/vivixMayaVoiceRoutes.js';
import createProjectBoxRouter from './server/routes/projectBoxRoutes.js';
import createBrandRouter from './server/routes/brandRoutes.js';
import createMarketingDirectorRouter from './server/routes/marketingDirectorRoutes.js';
import createUgcRouter from './server/routes/ugcRoutes.js';
import createForgeRouter from './server/routes/forgeRoutes.js';
import createCarouselRouter from './server/routes/carouselRoutes.js';
import createStorageRouter from './server/routes/storageRoutes.js';
import createAdminRouter from './server/routes/adminRoutes.js';
import createAvatarRouter from './server/routes/avatar.js';
import createYourVoiceRouter from './server/routes/yourVoiceRoutes.js';
import createRemixRouter from './server/routes/remixRoutes.js';
import createHybridTemplateRouter from './server/routes/hybridTemplateRoutes.js';
import createAdsStudioRouter from './server/routes/adsStudioRoutes.js';
import createMcpRouter from './server/routes/mcpRoutes.js';
import createDownloadRouter from './server/routes/downloadRoutes.js';
import createMotionStudioRouter from './server/routes/motionStudioRoutes.js';
import createMotionTransferRouter from './server/routes/motionTransferRoutes.js';
import { globalMotionTransferQueue } from './server/services/motionTransferQueue.js';
import createCortexRouter from './server/routes/cortexRoutes.js';
import createEditsRouter from './server/routes/editsRoutes.js';
import createPipelineBRouter from './server/pipeline-b/pipelineBRouter.js';
import createPrismRouter from './server/prism-agent/prismRouter.js';
import { upload as argonUpload, handleArgonAutoEditRequest, DEFAULT_PHOTOSYNTHESIS_MANIFEST } from './server/argonAutoEdit.js';
import { getOAuthMetadata, getProtectedResourceMetadata } from './server/mcp/auth/oauthHandler.js';
import { generateOpenAPISpec } from './server/mcp/openapiSpec.js';
import { MCP_ISSUER, MCP_RESOURCE } from './server/mcp/auth/oauthHandler.js';
import { protectedResourceChallengeMiddleware } from './server/mcp/auth/mcpAuthMiddleware.js';

// Attach RFC 9728 WWW-Authenticate resource_metadata challenge on any 401 /api response
app.use('/api', protectedResourceChallengeMiddleware);

// x402 HTTP 402 payment middleware for /api/x402/* endpoints
app.use(createX402PaymentMiddleware());

// ── MCP (Model Context Protocol & ChatGPT Actions Gateway) ───────────────────
const omniService = createOmniService(deps);
deps.generateMcpOmni = omniService.generateMcpOmni;
const mcpRouterInstance = createMcpRouter(deps);
app.use('/api/download', createDownloadRouter(deps));
app.use('/api/mcp', mcpRouterInstance);
app.use('/mcp', mcpRouterInstance);
app.use(['/sse', '/sse/'], (req, res, next) => {
  req.url = '/sse' + (req.url === '/' ? '' : req.url);
  mcpRouterInstance(req, res, next);
});

// OAuth 2.0 & OIDC Discovery Metadata (RFC 8414 / PKCE S256 for ChatGPT Apps & Connectors)
const setPublicDiscoveryCors = (res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept');
};

app.options([
  '/.well-known/oauth-authorization-server',
  '/.well-known/openid-configuration',
  '/.well-known/oauth-authorization-server/api/mcp',
  '/.well-known/oauth-authorization-server/mcp',
  '/.well-known/oauth-protected-resource',
  '/.well-known/oauth-protected-resource/api/mcp',
  '/.well-known/oauth-protected-resource/mcp'
], (_req, res) => {
  setPublicDiscoveryCors(res);
  res.status(204).end();
});

app.get([
  '/.well-known/oauth-authorization-server',
  '/.well-known/openid-configuration',
  '/.well-known/oauth-authorization-server/api/mcp',
  '/.well-known/oauth-authorization-server/mcp'
], (req, res) => {
  setPublicDiscoveryCors(res);
  res.setHeader('Content-Type', 'application/json');
  res.json(getOAuthMetadata());
});

// RFC 9728 protected resource metadata for root origin and ChatGPT/Claude/Codex MCP OAuth discovery.
app.get('/.well-known/oauth-protected-resource', (_req, res) => {
  setPublicDiscoveryCors(res);
  res.setHeader('Content-Type', 'application/json');
  res.json(getProtectedResourceMetadata(MCP_ISSUER));
});

app.get([
  '/.well-known/oauth-protected-resource/api/mcp',
  '/.well-known/oauth-protected-resource/mcp'
], (_req, res) => {
  setPublicDiscoveryCors(res);
  res.setHeader('Content-Type', 'application/json');
  res.json(getProtectedResourceMetadata(MCP_RESOURCE));
});

// RFC 9727 API Catalog discovery document (application/linkset+json)
app.get('/.well-known/api-catalog', handleApiCatalogRequest);

// Auth.md agent authentication discovery guide
app.get('/auth.md', handleAuthMdRequest);

// A2A Agent Card discovery document
app.get('/.well-known/agent-card.json', handleAgentCardRequest);

// Agent Skills Discovery RFC v0.2.0 index and SKILL.md artifacts
app.get('/.well-known/agent-skills/index.json', handleAgentSkillsIndexRequest);
app.get('/.well-known/agent-skills/:skillName/SKILL.md', handleAgentSkillMarkdownRequest);

// MCP Server Card discovery document (SEP-1649)
app.get('/.well-known/mcp/server-card.json', handleMcpServerCardRequest);

// Web Bot Auth HTTP Message Signatures public key directory (JWKS)
app.get('/.well-known/http-message-signatures-directory', handleHttpMessageSignaturesDirectoryRequest);

// Agentic Commerce Protocol (ACP) discovery document
app.get('/.well-known/acp.json', handleAcpDiscoveryRequest);

// Universal Commerce Protocol (UCP) discovery document
app.get('/.well-known/ucp', handleUcpDiscoveryRequest);

// x402 Payment Protocol discovery & protected endpoints
app.get(['/.well-known/x402', '/.well-known/x402.json'], handleX402DiscoveryRequest);
app.get('/api/x402/studio', (_req, res) => {
  res.json({
    ok: true,
    studio: 'ZeroLens AI Studio',
    workflows: ['ugc', 'ads-studio', 'cinematic-studio', 'edits', 'avatar'],
    endpoints: {
      mcp: `${MCP_ISSUER}/api/mcp`,
      openapi: `${MCP_ISSUER}/openapi.json`
    }
  });
});
app.post('/api/x402/quote', (req, res) => {
  const durationSec = Math.max(1, Math.min(60, Number(req.body?.durationSec) || 6));
  const type = req.body?.type === 'image' ? 'image' : 'video';
  res.json({
    ok: true,
    type,
    durationSec: type === 'video' ? durationSec : null,
    estimatedShorts: type === 'image' ? 1 : durationSec * 5
  });
});

// Root OpenAPI specification with MPP x-payment-info / x-service-info discovery metadata
app.get('/openapi.json', (_req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.status(200).json(generateOpenAPISpec(MCP_ISSUER));
});

// ── Credits ──────────────────────────────────────────────────────────────────
app.use('/api', createCreditsRouter(deps));

// ── Images ───────────────────────────────────────────────────────────────────
app.use('/api', createImageRouter(deps));
app.use('/api', createEditsRouter(deps));

// ── Video (Veo / Kie) ────────────────────────────────────────────────────────
app.use('/api/veo', createVideoRouter(deps));
app.use('/api', createVideoRouter(deps));

// ── Gemini Omni / Omni Flash ────────────────────────────────────────────────
app.use('/api/omni', omniService.router);
app.use('/api', omniService.router);

// ── Seedance ─────────────────────────────────────────────────────────────────
app.use('/api/seedance', createSeedanceRouter(deps)); // frontend: /api/seedance/*
app.use('/api', createSeedanceRouter(deps));          // legacy: /api/seedance-* or direct

// ── MAGI-2 (Higgsfield Reference-to-Video, BullMQ concurrency: 1) ────────────
app.use('/api/magi2', createMagi2Router(deps));

// ── Meta Muse Video 2 (muse-video-2.0 — 4–30s multi-ref + voice clone) ───────
app.use('/api/muse-video', createMuseVideoRouter(deps));
app.use('/api/real-estate/vivix', createVivixRouter(deps));
app.use('/api/real-estate/floorplan-3d', createRealEstateFloorplan3dRouter(deps));
app.use('/api/cinema/vivix', createVivixRouter(deps, { cinema: true }));
app.use('/api/ugc/pipeline-c/maya', createVivixRouter(deps, { cinema: true, pipelineC: true }));
app.use('/api/edit-table/vivix', createVivixRouter(deps, { cinema: true, prepareEditReference: createEditTableMayaReference() }));
app.use('/api/maya-voice', createVivixMayaVoiceRouter(deps));

// ── Project Box (Cloud R2 per-movie reference images for Studio & Cinema Studio)
app.use('/api/project-box', createProjectBoxRouter(deps));

// ── Brand Identity Website Extractor ─────────────────────────────────────────
app.use('/api/brand', createBrandRouter(deps));

// ── Marketing Skill Director (Multimodal Asset Scan & Per-Slide Campaign Plan)
app.use('/api/marketing', createMarketingDirectorRouter(deps));

// ── UGC Studio ───────────────────────────────────────────────────────────────
app.use('/api/ugc', createUgcRouter(deps));           // frontend: /api/ugc/*
app.use('/api', createUgcRouter(deps));               // legacy: /api/video, /api/speech, etc.

// ── Forge ────────────────────────────────────────────────────────────────────
app.use('/api/forge', createForgeRouter(deps));       // frontend: /api/forge/*
app.use('/api', createForgeRouter(deps));             // legacy: /api/suggest-dialogue, /api/director/research, etc.

// ── Carousel Studio ──────────────────────────────────────────────────────────
app.use('/api/carousel', createCarouselRouter(deps)); // frontend: /api/carousel/*
app.use('/api', createCarouselRouter(deps));          // legacy direct paths

// ── Storage & Assets ─────────────────────────────────────────────────────────
app.use('/api', createStorageRouter(deps));

// ── Admin ────────────────────────────────────────────────────────────────────
app.use('/api', createAdminRouter(deps));

// ── Avatar Studio ─────────────────────────────────────────────────────────────
app.use('/api/avatar', createAvatarRouter(deps));     // frontend: /api/avatar/*
app.use('/api', createAvatarRouter(deps));            // legacy paths

// ── Your Voice ───────────────────────────────────────────────────────────────
app.use('/api', createYourVoiceRouter(deps));

// ── Remix Studio (Higgsfield Genjutsu Motion Transfer) ────────────────────────
app.use('/api/remix', createRemixRouter(deps));
app.use('/api', createRemixRouter(deps));

// ── Hybrid Editing Templates (Non-AI FFmpeg + Optional AI Photo/Video Edits) ──
app.use('/api/hybrid-templates', createHybridTemplateRouter(deps));

// ── Ads Studio (Higgsfield Ads Studio v1.0 & Multi-Engine Workflows) ──────────
app.use('/api', createAdsStudioRouter(deps));
app.use('/api/ads-studio', createAdsStudioRouter(deps));


// ── ZeroLens Argon 4 Autonomous Video Editor ─────────────────────────────────
app.get('/api/argon-auto-edit', (req, res) => res.json(DEFAULT_PHOTOSYNTHESIS_MANIFEST));
app.post('/api/argon-auto-edit', createUtilityAuth(requireAuth), argonUpload.single('video'), handleArgonAutoEditRequest);

// ── Motion Studio (Gemini 4 Argon & Claude Procedural Choreography) ───────────
app.use('/api/motion-studio', createMotionStudioRouter(deps));
app.use('/api', createMotionStudioRouter(deps));

// ── Motion Transfer Studio (Vertex AI + Topview Seedance 2.5, up to 30s) ────
app.use('/api/motion-transfer', createMotionTransferRouter(deps));

// ── ZeroLens Cortex (Unified App-Wide Self-Improving Brain & Training Memory) ─
app.use('/api/cortex', createCortexRouter(deps));

// ── Pipeline B (Gemini 4 Argon Autonomous Video Editor & 100-User Queue) ─────
app.use('/api/pipeline-b', createPipelineBRouter(deps));

// ── PRISM Agent Sandbox Lab (Isolated from Pipeline B & C) ───────────────────
app.use('/api/prism-agent', createPrismRouter(deps));

// ── Meta Conversions API (CAPI) ─────────────────────────────────────────────
app.use('/api/meta', createMetaCapiRouter());

// ── Health & Queue Diagnostics (Railway + 100-User Monitoring) ───────────────
app.get('/api/health', (req, res) => {
    res.json({
        ok: true,
        env: process.env.NODE_ENV || 'development',
        redisConnected: Boolean(isRedisConnected || process.env.UPSTASH_REDIS_REST_URL || REDIS_URL),
        redisMode: process.env.UPSTASH_REDIS_REST_URL ? 'upstash-rest' : (isRedisConnected ? 'bullmq-tcp' : 'memory'),
        appOrigin: APP_ORIGIN,
        uptimeSec: Math.round(process.uptime())
    });
});

app.get('/api/queue/health', async (req, res) => {
    try {
        const [imgCounts, vidCounts, pipelineBMetrics, motionTransferMetrics] = await Promise.all([
            imageQueue ? imageQueue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed') : null,
            videoQueue ? videoQueue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed') : null,
            globalPipelineBQueue.getQueueMetrics(),
            globalMotionTransferQueue.getMetrics(),
        ]);
        res.json({
            ok: true,
            redisConnected: isRedisConnected,
            queues: {
                imageGeneration: {
                    ...imageGenerationQueue.getStats(),
                    bullmq: imgCounts ? { mode: 'bullmq-redis', ...imgCounts } : { mode: 'direct-fallback' },
                },
                videoGeneration: vidCounts ? { mode: 'bullmq-redis', ...vidCounts } : { mode: 'direct-fallback' },
                pipelineB: pipelineBMetrics,
                motionTransfer: motionTransferMetrics,
                editsRender: editsRenderQueue.getStats()
            }
        });
    } catch (err) {
        res.status(500).json({ ok: false, error: err.message });
    }
});

// Explicit JSON 404 handler for any unhandled /api requests so they never return HTML
app.use('/api', (req, res) => {
    res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
});

// Catch-all route to serve the SPA index.html for client-side routes
app.get(/^\/(?!api).*/, (req, res) => {
    const routePath = req.path.toLowerCase().replace(/\/+$/, '') || '/';

    // If request is for a missing static asset in /assets/, return plain-text 404 (not text/html)
    // so stale tabs never trigger strict MIME-type stylesheet/script errors and never cache the 404.
    if (req.path.startsWith('/assets/') && routePath !== '/assets') {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        return res.status(404).type('text/plain; charset=utf-8').send('Asset not found');
    }

    // Only known client-side app routes should receive the SPA shell. Returning the
    // shell for every unknown URL makes nonexistent pages look like successful 200s.
    const isLearnSubpath = routePath.startsWith('/learn/') || routePath.startsWith('/workshop/');
    if (!APP_ROUTES.has(routePath) && !isLearnSubpath) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        res.vary('Accept');
        if (prefersMarkdown(req.headers?.accept)) {
            const notFoundMd = '# Page not found\n\nThe page you requested does not exist.\n\n[Go to ZeroLens home](https://zerolens.in/)\n';
            res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
            res.setHeader('x-markdown-tokens', String(estimateMarkdownTokens(notFoundMd)));
            return res.status(404).send(notFoundMd);
        }
        res.status(404).type('html');
        return res.send('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex, nofollow"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found | ZeroLens</title></head><body><main><h1>Page not found</h1><p>The page you requested does not exist.</p><p><a href="/">Go to ZeroLens home</a></p></main></body></html>');
    }
    
    void sendSpaIndexHtml(res, isLearnSubpath ? '/learn' : routePath);
});

// Global Express error handler — cleanly swallows client-aborted uploads/fetches
// (e.g. browser navigation or AbortController cancelling a POST body, which triggers
// `abortIncoming` in node:_http_server) and returns JSON instead of HTML stack traces.
app.use((err, req, res, next) => {
    if (!err) return next();
    const isClientAbort =
        err.type === 'request.aborted' ||
        err.code === 'ECONNABORTED' ||
        err.code === 'ECONNRESET' ||
        err.code === 'ERR_STREAM_PREMATURE_CLOSE' ||
        err.message === 'request aborted' ||
        err.message === 'aborted';
    if (isClientAbort) {
        if (!res.headersSent && !res.writableEnded) {
            try { res.status(499).end(); } catch (_) {}
        }
        return;
    }
    if (err.type === 'entity.too.large' || err.status === 413) {
        if (!res.headersSent) {
            return res.status(413).json({ success: false, error: 'Request payload is too large.' });
        }
        return;
    }
    if (err.name === 'MulterError') {
        if (!res.headersSent) {
            return res.status(400).json({ success: false, error: err.message || 'File upload error.' });
        }
        return;
    }
    const status = Number(err.status || err.statusCode) || 500;
    console.error(`[EXPRESS-ERROR] ${req.method} ${req.originalUrl} (${status}):`, err.message || err);
    if (!res.headersSent) {
        return res.status(status).json({ success: false, error: err.message || 'Internal server error' });
    }
});

// Helper to extract file path/key from storage URL
function getStorageKeyFromUrl(url) {
    if (!url) return null;
    try {
        const parsed = new URL(url);
        let pathname = parsed.pathname;
        if (pathname.startsWith('/')) {
            pathname = pathname.slice(1);
        }
        if (parsed.hostname.includes('storage.googleapis.com')) {
            const parts = pathname.split('/');
            parts.shift(); // Remove bucket name prefix
            return decodeURIComponent(parts.join('/'));
        }
        return decodeURIComponent(pathname);
    } catch (_) {
        return null;
    }
}

// Auto-deletion logic for temporary uploads older than 10 days
async function cleanupOldUploadedReferenceAssets() {
    console.log('[CLEANUP] Starting auto-deletion cleanup of reference_upload assets older than 10 days...');
    const dbClient = supabaseAdmin || supabase;
    if (!dbClient) {
        console.warn('[CLEANUP] Supabase client missing. Skipping cleanup.');
        return;
    }

    try {
        const tenDaysAgo = new Date();
        tenDaysAgo.setDate(tenDaysAgo.getDate() - 10);
        const isoString = tenDaysAgo.toISOString();

        console.log(`[CLEANUP] Querying reference_upload assets created before: ${isoString}`);

        // Fetch old assets
        const { data: oldAssets, error } = await dbClient
            .from('assets')
            .select('*')
            .eq('type', 'reference_upload')
            .lt('created_at', isoString);

        if (error) throw error;
        if (!oldAssets || oldAssets.length === 0) {
            console.log('[CLEANUP] No old reference_upload assets found.');
            return;
        }

        console.log(`[CLEANUP] Found ${oldAssets.length} assets to delete.`);

        for (const asset of oldAssets) {
            try {
                const storageKey = getStorageKeyFromUrl(asset.url);
                if (storageKey) {
                    await storageService.deleteAssetFromStorage(storageKey);
                }
                
                await dbClient.from('assets').delete().eq('id', asset.id);
                console.log(`[CLEANUP] Successfully deleted asset ID: ${asset.id}, URL: ${asset.url}`);
            } catch (err) {
                console.error(`[CLEANUP] Failed to delete asset ID ${asset.id}:`, err.message);
            }
        }
        
        // Clean local database backup
        try {
            if (fs.existsSync(LOCAL_ASSETS_FILE)) {
                let localAssets = JSON.parse(fs.readFileSync(LOCAL_ASSETS_FILE, 'utf8'));
                const originalLength = localAssets.length;
                
                localAssets = localAssets.filter(asset => {
                    if (asset.type === 'reference_upload') {
                        const createdAt = asset.created_at ? new Date(asset.created_at) : null;
                        if (createdAt && createdAt < tenDaysAgo) {
                            return false;
                        }
                    }
                    return true;
                });
                
                if (localAssets.length !== originalLength) {
                    fs.writeFileSync(LOCAL_ASSETS_FILE, JSON.stringify(localAssets, null, 2), 'utf8');
                    console.log(`[CLEANUP] Cleaned up ${originalLength - localAssets.length} old reference assets from local_assets.json`);
                }
            }
        } catch (localErr) {
            console.error('[CLEANUP] Failed to clean local database fallback:', localErr.message);
        }

        console.log('[CLEANUP] Auto-deletion cleanup complete.');
    } catch (err) {
        console.error('[CLEANUP] Cleanup job failed:', err.message);
    }
}

httpServer.setTimeout(900000); // 15 minutes timeout for long-running video generations
httpServer.requestTimeout = 900000;
httpServer.keepAliveTimeout = 65000;
httpServer.headersTimeout = 70000;

httpServer.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
    
    // Run cleanup on startup (deferred by 10s to let server stabilize)
    setTimeout(cleanupOldUploadedReferenceAssets, 10000);
    
    // Set daily cleanup interval (24 hours)
    setInterval(cleanupOldUploadedReferenceAssets, 24 * 60 * 60 * 1000);
});
