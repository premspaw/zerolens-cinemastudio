import { GoogleGenAI } from '@google/genai';
import fs from 'fs';

const keyFilePath = 'new-zerolens-api.json';
const client = new GoogleGenAI({
  vertexai: true,
  project: 'new-zerolens-api',
  location: 'global',
  googleAuthOptions: { keyFilename: keyFilePath }
});

async function run() {
  const start = Date.now();
  console.log('Testing gemini-4-argon with thinkingLevel: low...');
  try {
    const res = await client.models.generateContent({
      model: 'gemini-4-argon',
      contents: 'You are the ZeroLens Motion Coder Agent. Write a React function Scene1({ t, p }) representing SpaceX Starship chopsticks catching the Super Heavy booster mid-air as the speaker says: "They caught the booster right out of the sky with giant mechanical arms!" Duration: 4.0s. 1080x1920 stage. Clean SVG math from t. Prominent size (800x600). Return ONLY the function Scene1 code.',
      config: {
        thinkingConfig: { thinkingLevel: 'low' }
      }
    });
    console.log(`Completed in ${((Date.now() - start)/1000).toFixed(2)}s`);
    console.log('Generated code length:', res.text?.length);
    console.log('Snippet:\n', res.text?.slice(0, 600));
  } catch (err) {
    console.error('Error with thinkingLevel low:', err.message);
  }
}
run();
