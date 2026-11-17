// server/prism-agent/index.js — PRISM (Plan, Refine, Inspect, Self-Master) Agent Entry Point
export const PRISM_AGENT_IDENTITY = Object.freeze({
  name: 'PRISM',
  fullName: 'ZeroLens PRISM Autonomous Director & Editor',
  tagline: 'Plan · Refine · Inspect · Self-Master',
  version: '0.1.0-sandbox',
});

export { callPrismBrain, resolveBrainChain, parseStrictJson } from './brainAdapter.js';
export {
  loadPrismMemory,
  savePrismMemory,
  recordPipelineBFeedback,
  recordPipelineCFeedback,
  getCalibratedCutSettings,
  buildMemoryPromptContext,
} from './memoryStore.js';
export { detectAcousticSilences, auditCutSeams, repairClippedBoundaries } from './audioSeamCritic.js';
export { runPrismPipelineBAgent } from './pipelineBAgent.js';
export { runPrismPipelineCAgent, validatePipelineCPlan, auditKeyframeIdentity } from './pipelineCAgent.js';

