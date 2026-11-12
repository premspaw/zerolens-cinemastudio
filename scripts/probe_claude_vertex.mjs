import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { GoogleAuth } from 'google-auth-library';

const keyPath = path.join(process.cwd(), 'new-zerolens-api.json');
if (!fs.existsSync(keyPath)) {
  console.error('Service account key missing:', keyPath);
  process.exit(1);
}

const keyData = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
const projectId = keyData.project_id || 'new-zerolens-api';

const auth = new GoogleAuth({
  keyFile: keyPath,
  scopes: ['https://www.googleapis.com/auth/cloud-platform'],
});

const client = await auth.getClient();
const tokenRes = await client.getAccessToken();
const token = tokenRes.token || tokenRes;

console.log('Project ID:', projectId);
console.log('Token acquired:', Boolean(token));

// Test regions & models
const regions = ['global', 'us-east5', 'us-central1', 'europe-west1'];
const models = [
  'claude-sonnet-5',
  'claude-3-7-sonnet@20250219',
  'claude-3-5-sonnet-v2@20241022',
  'claude-3-5-sonnet@20240620',
  'claude-3-haiku@20240307'
];

for (const region of regions) {
  const host = region === 'global' ? 'aiplatform.googleapis.com' : `${region}-aiplatform.googleapis.com`;
  for (const model of models) {
    const url = `https://${host}/v1/projects/${projectId}/locations/${region}/publishers/anthropic/models/${model}:rawPredict`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json; charset=utf-8',
        },
        body: JSON.stringify({
          anthropic_version: 'vertex-2023-10-16',
          messages: [{ role: 'user', content: 'Say "Claude online" in 2 words' }],
          max_tokens: 30,
        }),
      });
      const raw = await res.text();
      console.log(`[${region}] ${model} -> HTTP ${res.status}: ${raw.slice(0, 160)}`);
      if (res.ok) {
        console.log(`\n🎉 SUCCESS! Active Claude model: ${model} in region: ${region}`);
        process.exit(0);
      }
    } catch (e) {
      console.log(`[${region}] ${model} -> Fetch Error: ${e.message}`);
    }
  }
}

