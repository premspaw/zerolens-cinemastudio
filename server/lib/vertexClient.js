// server/lib/vertexClient.js — Unified Vertex AI Client for ZeroLens
// Enforces 100% Vertex AI execution (Project: new-zerolens-api).
// ZERO AI Studio / generativelanguage fallbacks.
// Handles automatic model-to-location routing, token caching, and retries.
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { GoogleAuth } from 'google-auth-library';
import { getEmbeddedVertexCredentials } from '../config/vertexAuth.js';

const resolveKeyFilePath = () => {
  const candidates = [
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
    path.join(process.cwd(), 'zerolensai-sa.json'),
    path.join(process.cwd(), '.google-credentials-temp.json'),
    path.join(process.cwd(), 'new-zerolens-api.json'),
  ].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(p));
  if (found) return found;

  const rawEnvJson = (
    process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON ||
    process.env.GOOGLE_SERVICE_ACCOUNT_JSON ||
    process.env.VERTEX_CREDENTIALS_JSON ||
    ''
  ).trim();
  if (rawEnvJson) {
    try {
      const decoded = rawEnvJson.startsWith('{')
        ? rawEnvJson
        : Buffer.from(rawEnvJson, 'base64').toString('utf8');
      const parsed = JSON.parse(decoded);
      if (parsed?.private_key) {
        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
        const tempPath = path.join(process.cwd(), '.google-credentials-temp.json');
        fs.writeFileSync(tempPath, JSON.stringify(parsed), 'utf8');
        process.env.GOOGLE_APPLICATION_CREDENTIALS = tempPath;
        return tempPath;
      }
    } catch {}
  }

  try {
    const embedded = getEmbeddedVertexCredentials();
    if (embedded?.private_key) {
      const tempPath = path.join(process.cwd(), '.google-credentials-temp.json');
      fs.writeFileSync(tempPath, JSON.stringify(embedded), 'utf8');
      process.env.GOOGLE_APPLICATION_CREDENTIALS = tempPath;
      return tempPath;
    }
  } catch {}

  return path.join(process.cwd(), 'zerolensai-sa.json');
};
const KEY_FILE_PATH = resolveKeyFilePath();

// Exact Model to Vertex Location Mapping
// Gemini 4 Neon runs on 'eu'; Hydrogen, Argon, Carbon run on 'us' multi-region (avoiding global DSQ 429/403).
export const VERTEX_MODEL_LOCATIONS = Object.freeze({
  'gemini-4-neon': 'eu',
  'gemini-4-hydrogen': 'us',
  'gemini-4-argon': 'us',
  'gemini-4-carbon': 'us',
  'gemini-3.8-flash': 'global',
  'gemini-3.8-flash-tts': 'global',
  'gemini-3.8-flash-lite-tts': 'global',
  'gemini-3.8-live': 'global',
  'gemini-3.8-live-extended-thinking': 'global',
  'gemini-3.5-transcribe-live': 'global',
  'gemini-3.5-transcribe': 'global',
  'gemini-3.5-live-translate-preview': 'global',
  'gemini-live-2.5-flash-native-audio': 'us-central1',
  'gemini-2.5-flash': 'us-central1',
  'gemini-1.5-pro': 'us-central1',
  'gemini-1.5-flash': 'us-central1',
});

let cachedAuth = null;
let cachedToken = null;
let tokenExpiresAt = 0;

/**
 * Resolves an active Google Cloud access token for Vertex AI.
 */
export async function getVertexAccessToken() {
  const now = Date.now();
  if (cachedToken && tokenExpiresAt > now + 60000) {
    return cachedToken;
  }

  const keyFilePath = resolveKeyFilePath();
  if (!fs.existsSync(keyFilePath)) {
    throw new Error(`[VERTEX-CLIENT] Credentials key file not found at: ${keyFilePath}`);
  }

  if (!cachedAuth) {
    process.env.GOOGLE_APPLICATION_CREDENTIALS = keyFilePath;
    cachedAuth = new GoogleAuth({
      keyFile: keyFilePath,
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    });
  }

  const client = await cachedAuth.getClient();
  const tokenRes = await client.getAccessToken();
  const token = tokenRes.token || tokenRes;

  if (!token) {
    throw new Error('[VERTEX-CLIENT] Failed to retrieve Vertex access token from service account');
  }

  cachedToken = token;
  tokenExpiresAt = now + 50 * 60 * 1000; // cache for 50 mins
  return cachedToken;
}

/**
 * Returns an authenticated GoogleGenAI client configured strictly for Vertex AI.
 * Routes model calls to their exact Vertex location (global for Gemini 4 models).
 */
export async function getVertexGenAIClient({ model = process.env.PRIMARY_MODEL || 'gemini-4-hydrogen', locationOverride = null, timeoutMs = 150000 } = {}) {
  const keyFilePath = resolveKeyFilePath();
  if (!fs.existsSync(keyFilePath)) {
    throw new Error(`[VERTEX-CLIENT] Service account key file not found at: ${keyFilePath}`);
  }

  const token = await getVertexAccessToken();
  const location = locationOverride || VERTEX_MODEL_LOCATIONS[model] || (/neon/i.test(model) ? 'eu' : /argon|hydrogen|carbon/i.test(model) ? 'us' : 'global');
  let saProjectId = '';
  try {
    saProjectId = JSON.parse(fs.readFileSync(keyFilePath, 'utf8'))?.project_id || '';
  } catch {}
  const projectId = saProjectId || process.env.GOOGLE_PROJECT_ID || 'new-zerolens-api';

  const client = new GoogleGenAI({
    vertexai: true,
    project: projectId,
    location,
    googleAuthOptions: { keyFilename: keyFilePath },
    ...(Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0
      ? { httpOptions: { timeout: Number(timeoutMs) } }
      : {}),
  });

  return { client, token, projectId, location };
}

/**
 * Invokes a Vertex AI model with automatic error handling, thinkingConfig sanity, and retry backoff.
 */
export async function callVertexGenerateContent({
  model = process.env.PRIMARY_MODEL || 'gemini-4-hydrogen',
  contents,
  systemInstruction = null,
  temperature = 0.7,
  thinkingLevel = 'low',
  jsonMode = false,
  timeoutMs = 150000,
  maxRetries = 2,
}) {
  const { client, location } = await getVertexGenAIClient({ model, timeoutMs });

  const isGemini4 = /argon|carbon|hydrogen|neon/i.test(model);
  const safeThinkingLevel = String(thinkingLevel || '').toLowerCase() === 'xhigh' ? 'high' : thinkingLevel;
  const config = {
    temperature,
    ...(systemInstruction ? { systemInstruction } : {}),
    ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    ...(isGemini4 && safeThinkingLevel && safeThinkingLevel !== 'none'
      ? { thinkingConfig: { thinkingLevel: safeThinkingLevel } }
      : {}),
  };

  let lastErr = null;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await client.models.generateContent({
        model,
        contents,
        config,
      });
      return {
        text: response.text || '',
        modelUsed: model,
        location,
      };
    } catch (err) {
      lastErr = err;
      const isRateLimit = /RESOURCE_EXHAUSTED|429/i.test(err.message);
      if (isRateLimit && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 3000 * attempt));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

