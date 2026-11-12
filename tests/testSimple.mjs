import { GoogleGenAI } from '@google/genai';

const keyFilePath = 'new-zerolens-api.json';
const client = new GoogleGenAI({
  vertexai: true,
  project: 'new-zerolens-api',
  location: 'global',
  googleAuthOptions: { keyFilename: keyFilePath }
});

async function run() {
  const t0 = Date.now();
  console.log('Testing code generation with NO thinkingConfig...');
  try {
    const res = await client.models.generateContent({
      model: 'gemini-4-argon',
      contents: 'You are the ZeroLens Motion Coder Agent. Write a React function Scene1({ t, p }) for a speaker saying: "Cutting out dead air with jump cuts." Prominent SVG scissors slicing across screen. Return ONLY code.',
      config: { temperature: 0.7 }
    });
    console.log(`Code gen success in ${((Date.now() - t0)/1000).toFixed(2)}s:`);
    console.log(res.text?.slice(0, 500));
  } catch (e) {
    console.error('Code gen failed:', e.message);
  }
}
run();
