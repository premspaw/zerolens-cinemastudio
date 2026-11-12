import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { GoogleAuth } from 'google-auth-library';
import { callGeminiModel, callOpenAICodexModel } from '../server/routes/edits/shared/llm.js';
import { WONDER_MASTER_SYSTEM_PROMPT } from '../server/routes/edits/spark/wonderPrompts.js';
import { extractJsonObject } from '../server/routes/edits/shared/llmParsers.js';

const keyPath = path.join(process.cwd(), 'new-zerolens-api.json');
const auth = new GoogleAuth({ keyFile: keyPath, scopes: ['https://www.googleapis.com/auth/cloud-platform'] });
const client = await auth.getClient();
const token = (await client.getAccessToken()).token;
const getVertexToken = async () => token;

const userPrompt = `Direct a complete 15-second (3 beats) vertical 9:16 animation storyboard for:
TOPIC: "Why honey never spoils"
FORMAT: "paperCard"
Return ONLY valid JSON matching the Wonder Storyboard schema.`;

console.log('--- Testing Argon Wonder Storyboard ---');
const t0 = Date.now();
try {
  const res = await callGeminiModel({
    deps: { getVertexToken, VERTEX_PROJECT_ID: 'new-zerolens-api' },
    systemInstruction: WONDER_MASTER_SYSTEM_PROMPT,
    userPrompt,
    jsonMode: true,
    preferredModels: ['gemini-4-argon'],
    temperature: 0.65,
    timeoutMs: 90000,
  });
  console.log('Argon completed in', Date.now() - t0, 'ms. Model:', res.modelUsed);
  fs.writeFileSync('scripts/argon_wonder_raw.txt', res.text);
  console.log('Saved to scripts/argon_wonder_raw.txt (length:', res.text.length, ')');
  const parsed = extractJsonObject(res.text);
  console.log('Parsed keys:', parsed ? Object.keys(parsed) : 'null');
  if (parsed) {
    console.log('Parsed beats isArray:', Array.isArray(parsed.beats));
    console.log('Parsed beats length:', parsed.beats?.length);
  }
} catch (e) {
  console.log('Argon Wonder failed in', Date.now() - t0, 'ms:', e.message);
}
