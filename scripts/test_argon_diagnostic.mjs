import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { GoogleAuth } from 'google-auth-library';
import {
  callGeminiModel,
  callOpenAICodexModel,
} from '../server/routes/edits/shared/llm.js';
import {
  SPARK_1_3_MASTER_SYSTEM_PROMPT,
} from '../server/routes/edits/spark/sparkPrompts.js';
import {
  sparkCodeContractError,
  sparkCodeSyntaxError,
  repairSparkCodeSyntax,
} from '../server/routes/edits/spark/sparkCodeContract.js';
import {
  extractCodeBlock,
} from '../server/routes/edits/shared/llmParsers.js';
import {
  runPipelineAQA,
} from '../server/routes/edits/spark/pipelineQA.js';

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
}

const sampleStoryboard = {
  title: 'Why Honey Never Spoils',
  format: 'paperCard',
  duration: 15,
  beats: [
    {
      id: 'b1',
      start: 0,
      end: 5,
      headline: '3000 YEAR OLD HONEY',
      script: 'Archaeologists found 3000-year-old honey in Egyptian tombs, and it was still perfectly edible.',
      visualDesc: 'An ancient Egyptian clay jar sealed with beeswax, surrounded by warm desert hieroglyphics.',
      heroKey: 'honey_jar',
      world: 'temple',
      props: ['clay jar', 'golden honey drip'],
      elements: [{ id: 'e1', type: 'illustration', content: 'Clay honey jar' }],
      sfx: { cue: 'swipe/paper', time: 0 },
    },
    {
      id: 'b2',
      start: 5,
      end: 10,
      headline: 'ZERO MOISTURE TRAP',
      script: 'Honey has almost no water, so bacteria and microorganisms dry out instantly and cannot survive.',
      visualDesc: 'Microscopic view of water-deprived bacteria shriveling next to dense hexagonal sugar lattices.',
      heroKey: 'magnifying_glass',
      world: 'studio',
      props: ['hexagonal sugar grid', 'bacteria'],
      elements: [{ id: 'e2', type: 'illustration', content: 'Hexagonal honey molecules' }],
      sfx: { cue: 'tap/knuckle', time: 5 },
    },
    {
      id: 'b3',
      start: 10,
      end: 15,
      headline: 'PURE LIQUID GOLD',
      script: 'With low pH and natural hydrogen peroxide, honey is nature\'s ultimate eternal food.',
      visualDesc: 'A golden wooden honey dipper drizzling rich amber liquid onto warm textured archival parchment.',
      heroKey: 'trophy',
      world: 'kitchen',
      props: ['honey dipper', 'golden glow'],
      elements: [{ id: 'e3', type: 'illustration', content: 'Honey dipper' }],
      sfx: { cue: 'shimmer/m1', time: 10 },
    },
  ],
};

const userPrompt = `Compile this validated ZeroLens Storyboard into a single, self-contained 60fps React/TSX component:
Format: ${sampleStoryboard.format}
Duration: ${sampleStoryboard.duration}s
Title: ${sampleStoryboard.title}
Beats (${sampleStoryboard.beats.length}):
${JSON.stringify(sampleStoryboard.beats, null, 2)}
Theme: {"bg": "#FAF6EE", "ink": "#1E1A16", "paper": "#F5EFE1", "accent": "#D97706", "secondary": "#92400E"}
Return ONLY valid TSX starting with "import React from 'react';" and exporting "export default function GeneratedReel({ currentTime = 0 })".`;

console.log('=== TESTING ARGON (GEMINI 4 ARGON) ===');
try {
  const t0 = Date.now();
  const resArgon = await callGeminiModel({
    deps: { getVertexToken, VERTEX_PROJECT_ID: 'new-zerolens-api' },
    systemInstruction: SPARK_1_3_MASTER_SYSTEM_PROMPT,
    userPrompt,
    preferredModels: ['gemini-4-argon', 'gemini-3.8-flash', 'gemini-2.5-flash'],
    temperature: 0.7,
    maxOutputTokens: 16384,
    timeoutMs: 90000,
  });
  console.log(`Argon response received in ${Date.now() - t0}ms, modelUsed: ${resArgon.modelUsed}`);
  const code = extractCodeBlock(resArgon.text) || resArgon.text;
  console.log('Argon code length:', code.length);
  const contractErr = sparkCodeContractError(code);
  const syntaxErr = sparkCodeSyntaxError(code);
  console.log('Argon contractError:', contractErr);
  console.log('Argon syntaxError:', syntaxErr);
  const qa = runPipelineAQA({ storyboard: sampleStoryboard, code, duration: 15 });
  console.log('Argon QA passed:', qa.passed, 'issues:', qa.issues);
  fs.writeFileSync('scripts/output_argon.tsx', code);
  console.log('Saved to scripts/output_argon.tsx');
} catch (e) {
  console.error('Argon test error:', e.message || e);
}

console.log('\n=== TESTING OPENAI CODEX (GPT-5.4 / GPT-5.4-MINI) ===');
try {
  const t0 = Date.now();
  const resOpenAI = await callOpenAICodexModel({
    systemInstruction: SPARK_1_3_MASTER_SYSTEM_PROMPT,
    userPrompt,
    maxOutputTokens: 16384,
    timeoutMs: 90000,
  });
  console.log(`OpenAI response received in ${Date.now() - t0}ms, modelUsed: ${resOpenAI.modelUsed}`);
  const code = extractCodeBlock(resOpenAI.text) || resOpenAI.text;
  console.log('OpenAI code length:', code.length);
  const contractErr = sparkCodeContractError(code);
  const syntaxErr = sparkCodeSyntaxError(code);
  console.log('OpenAI contractError:', contractErr);
  console.log('OpenAI syntaxError:', syntaxErr);
  const qa = runPipelineAQA({ storyboard: sampleStoryboard, code, duration: 15 });
  console.log('OpenAI QA passed:', qa.passed, 'issues:', qa.issues);
  fs.writeFileSync('scripts/output_openai.tsx', code);
  console.log('Saved to scripts/output_openai.tsx');
} catch (e) {
  console.error('OpenAI test error:', e.message || e);
}

