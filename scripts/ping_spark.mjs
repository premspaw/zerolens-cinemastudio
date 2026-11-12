import 'dotenv/config';
import { callMetaMuseModel } from '../server/routes/edits/shared/llm.js';

console.log('--- LIVE PING TEST: META SPARK 1.3 ---');

const apiKey = process.env.META_API_KEY || process.env.MUSE_API_KEY || process.env.MODEL_API_KEY;
const baseUrl = process.env.META_API_BASE_URL || process.env.MODEL_API_BASE_URL || 'https://api.meta.ai/v1';
const model = process.env.META_SPARK_MODEL_ID || process.env.META_SPARK_MODEL || 'muse-spark-1.3';

console.log('Model:', model);
console.log('Base URL:', baseUrl);
console.log('API Key configured:', Boolean(apiKey));

const startTime = Date.now();

try {
  const res = await callMetaMuseModel({
    model,
    systemInstruction: 'You are Meta Spark 1.3 motion engineer for ZeroLens. Respond with a short confirmation message.',
    userPrompt: 'Ping test: are you active? Please reply in one line with your model name and status.',
    maxOutputTokens: 256,
    timeoutMs: 30000,
  });

  const latency = Date.now() - startTime;
  console.log('\n✅ PING SUCCESSFUL!');
  console.log('Latency:', `${latency}ms`);
  console.log('Model Used:', res.modelUsed);
  console.log('Provider:', res.provider);
  console.log('Response Output:', res.text);
} catch (err) {
  const latency = Date.now() - startTime;
  console.log('\n❌ PING FAILED');
  console.log('Latency:', `${latency}ms`);
  console.log('Error Name:', err?.name);
  console.log('Error Message:', err?.message || err);
}

