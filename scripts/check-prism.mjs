// scripts/check-prism.mjs — Easy CLI runner to check PRISM-B and PRISM-C in isolation
import 'dotenv/config';
import fs from 'fs';
import {
  PRISM_AGENT_IDENTITY,
  resolveBrainChain,
  loadPrismMemory,
  runPrismPipelineBAgent,
  runPrismPipelineCAgent,
} from '../server/prism-agent/index.js';

const [, , mode = 'status', arg1 = '', arg2 = ''] = process.argv;

if (mode === 'status') {
  const mem = loadPrismMemory();
  console.log(`\n=== ${PRISM_AGENT_IDENTITY.fullName} ===`);
  console.log('Brain chain:', JSON.stringify(resolveBrainChain()));
  console.log('Keys active:', {
    DEEPGRAM_API_KEY: Boolean(process.env.DEEPGRAM_API_KEY),
    GEMINI_VERTEX_CREDS: Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || fs.existsSync('new-zerolens-api.json')),
    GEMINI_API_KEY: Boolean(process.env.GEMINI_API_KEY),
    OPENAI_API_KEY: Boolean(process.env.OPENAI_API_KEY),
  });
  console.log('Memory:', { creators: Object.keys(mem.creators), brands: Object.keys(mem.brands) });
} else if (mode === 'b') {
  const videoPath = arg1 || 'public/audio/director/director_01e724d6950c95d3d5340d342300e592.wav';
  const cuttingPace = arg2 || 'fast';
  console.log(`\nRunning PRISM-B on "${videoPath}" (pace=${cuttingPace})...`);
  const res = await runPrismPipelineBAgent({ videoPath, cuttingPace, creatorId: 'local-check' });
  console.log('ASR:', res.asrSource, '| Brain:', res.brainMeta);
  console.log('Seam repairs:', res.seamRepairCount, '| QA passed:', res.qaReport?.passed);
  console.log('Output video:', res.cleanVideoPath);
  console.log('Segments:', JSON.stringify(res.manifest?.edlSegments, null, 2));
  console.log('Captions:', JSON.stringify(res.manifest?.captions, null, 2));
  console.log('Trace:', res.prismTrace.map((t) => `${t.stage}`).join(' -> '));
} else if (mode === 'c') {
  const prompt = arg1 || 'Matte black titanium smartwatch with 14-day battery for runners.';
  const templateId = arg2 || 'productAd';
  console.log(`\nRunning PRISM-C (${templateId}) on: "${prompt}"...`);
  const res = await runPrismPipelineCAgent({ prompt, templateId, targetDurationSec: 16, brandId: 'local-check' });
  console.log('Status:', res.status, '| Attempts:', res.attempts, '| Repaired:', res.repaired);
  console.log('Brain:', res.brainMeta);
  if (res.plan) {
    console.log('Title:', res.plan.title);
    console.log('Hooks:', res.plan.hookSuggestions);
    console.log('Voiceover:', res.plan.voiceover);
    console.log('Beats:', res.plan.beats?.length);
  }
  if (res.errors?.length) console.log('Errors:', res.errors);
  console.log('Trace:', res.prismTrace.map((t) => `${t.stage}`).join(' -> '));
} else {
  console.log('Usage:\n  node scripts/check-prism.mjs status\n  node scripts/check-prism.mjs b [videoPath] [fast|normal|slow]\n  node scripts/check-prism.mjs c [prompt] [productAd|microDrama|zack3d]');
}

