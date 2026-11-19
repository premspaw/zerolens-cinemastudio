// ─────────────────────────────────────────────────────────────────────────────
// ZERO LENS — NEON (gemini-4-neon) FUNCTION / TOOL CALLING REGISTRY
// Provides Vertex AI `functionDeclarations` and real local tool handlers for:
//   - Pipeline A Stage 2 Coder (POST /api/code)
//   - Pipeline B Stage 6 Hero Motion Coder (motionDirector.js)
// Strict ZeroLens Law: File must remain <= 600 lines.
// ─────────────────────────────────────────────────────────────────────────────

import { PIPELINE_A_TEMPLATES, FORMAT_DIRECTIONS } from './templateDefinitions.js';
import {
  repairSparkCodeSyntax,
  stripTechnicalHudFromSparkCode,
  sparkCodeSyntaxError,
  sparkVisualDensityError,
} from './sparkCodeContract.js';
import { sparkClayRichnessError } from '../templates/clay3d/clayGate.js';
import { runPipelineAQA } from './pipelineQA.js';
import {
  validateSceneCode,
  smokeTestSceneMath,
  checkBoundingBoxCompliance,
} from '../../../pipeline-b/media/motionCodeGate.js';

export const PIPELINE_A_NEON_FUNCTION_DECLARATIONS = [
  {
    name: 'get_template_design_spec',
    description:
      'Fetch the locked ZeroLens template palette and visual system rules for a Pipeline A format (fable_cutout_story, clay3d, toon3d, stickman, paperCard, paperCut, anime, blackNeon, minimal, glass, cutout, procedural).',
    parameters: {
      type: 'OBJECT',
      properties: {
        format: {
          type: 'STRING',
          description: 'Pipeline A template format ID.',
        },
      },
      required: ['format'],
    },
  },
  {
    name: 'validate_reel_tsx',
    description:
      'Run ZeroLens TypeScript transpile check, runtime contract check (determinism, allowed imports, default export, no timers/random/network), technical-HUD check, 5-layer visual-density check, and clay3d richness check on candidate TSX before returning final code.',
    parameters: {
      type: 'OBJECT',
      properties: {
        code: {
          type: 'STRING',
          description: 'Complete candidate React TSX source starting with import React from "react";',
        },
        format: {
          type: 'STRING',
          description: 'Active Pipeline A format ID.',
        },
      },
      required: ['code', 'format'],
    },
  },
  {
    name: 'run_pipeline_a_qa',
    description:
      'Run the Pipeline A QA audit over candidate TSX against the active storyboard (layout safe-zones, forbidden telemetry text, beat coverage, and contract compliance).',
    parameters: {
      type: 'OBJECT',
      properties: {
        code: {
          type: 'STRING',
          description: 'Candidate TSX code to audit.',
        },
      },
      required: ['code'],
    },
  },
];

export function createPipelineAToolHandlers({ storyboard = null, format = 'paperCard', duration = 15 } = {}) {
  return {
    get_template_design_spec: ({ format: requestedFormat } = {}) => {
      const key = String(requestedFormat || format || 'paperCard').trim();
      return {
        format: key,
        theme: PIPELINE_A_TEMPLATES[key] || PIPELINE_A_TEMPLATES.paperCard,
        direction: FORMAT_DIRECTIONS[key] || FORMAT_DIRECTIONS.paperCard,
      };
    },
    validate_reel_tsx: ({ code = '', format: requestedFormat } = {}) => {
      const cleaned = repairSparkCodeSyntax(stripTechnicalHudFromSparkCode(String(code || '')));
      const activeFmt = String(requestedFormat || format || storyboard?.format || 'paperCard').trim();
      const syntaxError = sparkCodeSyntaxError(cleaned);
      const clayError = activeFmt === 'clay3d' ? sparkClayRichnessError(cleaned, storyboard) : null;
      const densityError = activeFmt !== 'clay3d' ? sparkVisualDensityError(cleaned, storyboard, activeFmt) : null;
      return {
        passed: !syntaxError && !clayError && !densityError,
        syntaxError: syntaxError || null,
        clayError: clayError || null,
        densityError: densityError || null,
      };
    },
    run_pipeline_a_qa: ({ code = '' } = {}) => {
      const qa = runPipelineAQA({ storyboard, code: String(code || ''), duration });
      return {
        passed: Boolean(qa?.passed),
        issues: qa?.issues || [],
        checks: qa?.checks || {},
      };
    },
  };
}

export const PIPELINE_B_CODER_FUNCTION_DECLARATIONS = [
  {
    name: 'validate_hero_scene_gates',
    description:
      'Run all 3 mandatory Pipeline B gates on candidate function SceneN({ t, p, W, H }): (1) validateSceneCode (syntax/pure JS/no hooks), (2) smokeTestSceneMath (no NaN/Infinity/runtime errors across duration), and (3) checkBoundingBoxCompliance (strictly inside safeBox 0..W x 0..H so the speaker face is never blocked).',
    parameters: {
      type: 'OBJECT',
      properties: {
        code: {
          type: 'STRING',
          description: 'Candidate pure JS/JSX function SceneN({ t, p, W, H }) { ... } with no imports or exports.',
        },
        sceneNumber: {
          type: 'INTEGER',
          description: 'Scene number N matching function SceneN.',
        },
      },
      required: ['code', 'sceneNumber'],
    },
  },
];

export function createPipelineBCoderToolHandlers({ sceneNumber = 1, duration = 3, safeBox = null } = {}) {
  return {
    validate_hero_scene_gates: ({ code = '', sceneNumber: reqScene } = {}) => {
      const targetScene = Number(reqScene) || Number(sceneNumber) || 1;
      const src = String(code || '')
        .replace(/^\s*```(?:tsx|ts|jsx|js|javascript|typescript)?\s*/i, '')
        .replace(/\s*```\s*$/i, '')
        .trim();
      const codeCheck = validateSceneCode(src, targetScene);
      if (!codeCheck.valid) {
        return { passed: false, stage: 'validateSceneCode', error: codeCheck.error };
      }
      const mathCheck = smokeTestSceneMath(src, duration);
      if (!mathCheck.valid) {
        return { passed: false, stage: 'smokeTestSceneMath', error: mathCheck.error };
      }
      const boundCheck = checkBoundingBoxCompliance(src, safeBox);
      if (!boundCheck.valid) {
        return { passed: false, stage: 'checkBoundingBoxCompliance', error: boundCheck.error };
      }
      return { passed: true, stage: 'all_gates_passed', error: null };
    },
  };
}

