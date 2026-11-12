import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { GoogleAuth } from 'google-auth-library';
import { callGeminiModel } from '../server/routes/edits/shared/llm.js';

console.log('--- LIVE PING TEST: GEMINI 4 ARGON ---');

// 1. Setup Vertex Token Generator using new-zerolens-api.json
const keyPath = path.join(process.cwd(), 'new-zerolens-api.json');
let getVertexToken = null;

if (fs.existsSync(keyPath)) {
  const auth = new GoogleAuth({
    keyFile: keyPath,
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  });
  getVertexToken = async () => {
    const client = await auth.getClient();
    const tokenRes = await client.getAccessToken();
    return tokenRes.token || tokenRes;
  };
  console.log('Found service account credentials:', keyPath);
} else {
  console.log('Service account file not found, testing API key fallback.');
}

const startTime = Date.now();

try {
  const res = await callGeminiModel({
    deps: {
      getVertexToken,
      VERTEX_PROJECT_ID: 'new-zerolens-api',
    },
    systemInstruction: 'You are Gemini 4 Argon on Google Cloud Vertex AI. Respond with an ultra-short JSON confirmation.',
    userPrompt: 'Ping test: are you active? Return JSON: {"status": "online", "model": "gemini-4-argon", "ready": true}',
    preferredModels: ['gemini-4-argon'],
    temperature: 0.1,
    maxOutputTokens: 256,
    timeoutMs: 30000,
  });

  const latency = Date.now() - startTime;
  console.log('✅ PING SUCCESSFUL!');
  console.log('Latency:', `${latency}ms`);
  console.log('Model Used:', res.modelUsed);
  console.log('Provider:', res.provider);
  console.log('Response Output:', res.text);
} catch (err) {
  console.error('❌ Ping failed:', err.message || err);
}
