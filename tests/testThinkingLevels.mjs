import { GoogleGenAI } from '@google/genai';

const client = new GoogleGenAI({
  vertexai: true,
  project: 'new-zerolens-api',
  location: 'global',
  googleAuthOptions: { keyFilename: 'new-zerolens-api.json' }
});

async function testLevel(level) {
  const t0 = Date.now();
  console.log(`Testing thinkingLevel: "${level}"...`);
  try {
    const res = await client.models.generateContent({
      model: 'gemini-4-argon',
      contents: 'Say one sentence about space.',
      config: {
        thinkingConfig: { thinkingLevel: level }
      }
    });
    console.log(`thinkingLevel "${level}" SUCCESS in ${((Date.now() - t0)/1000).toFixed(2)}s:`, res.text?.trim());
  } catch (err) {
    console.log(`thinkingLevel "${level}" FAILED:`, err.message);
  }
}

async function run() {
  await testLevel('low');
  await testLevel('high');
}
run();

