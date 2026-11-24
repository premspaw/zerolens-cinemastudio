// ZeroLens Pipeline C — Cine-Director Skill Loader, Real-World Physics & Anatomy Locks,
// and Omni 1.2 Flash Prompt Compiler / Linter (focused strictly on Gemini Omni 1.2 Flash).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const CINE_SKILL_DIR = path.join(REPO_ROOT, '.agents', 'skills', 'cine-director');

function readSkillFile(relPath) {
  try {
    const full = path.join(CINE_SKILL_DIR, relPath);
    if (!fs.existsSync(full)) return '';
    return fs.readFileSync(full, 'utf8').replace(/^---[\s\S]*?---\s*/, '').trim();
  } catch {
    return '';
  }
}

const RAW_SKILL_MD = readSkillFile('SKILL.md');
const RAW_CRAFT_HANDBOOK = readSkillFile('references/craft-handbook.md');
const RAW_OMNI_FLASH_REF = readSkillFile('references/omni-flash-1-2.md');
const RAW_WORKFLOWS_QC = readSkillFile('references/workflows-and-qc.md');

/**
 * Strip Seedance-only sections when injecting into Pipeline C so the planner
 * focuses 100% on Gemini Omni 1.2 Flash + Cinematic Craft Handbook.
 */
function stripSeedanceOnlyNotes(markdown = '') {
  return String(markdown || '')
    .replace(/^#{2,3}\s+.*Seedance 2\.5.*$/gim, '')
    .replace(/\bSeedance 2\.5\b[^\n.]*\./gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Real-World Physics, Gravity, Structural Rigidity & Dynamic Anatomy Lock
 * Enforced whenever Micro Drama or Storyboard / Custom mode runs on Omni 1.2 Flash.
 */
export const REAL_WORLD_PHYSICS_AND_ANATOMY_DIRECTIVE = `REAL-WORLD PHYSICS, GRAVITY & DYNAMIC ANATOMY LOCK (MANDATORY FOR OMNI 1.2 FLASH)
1. ANATOMICAL INVARIANCE DURING MOTION (WALKING, SPINNING, TURNING, REACHING):
   - Skeletal proportions, limb lengths, joint axes, head-to-body ratio, and facial bone structure MUST remain 100% rigid and invariant while walking, turning, spinning 180-360 degrees, sitting, or gesturing.
   - Natural bipedal gait mechanics: heel-to-toe footstrike planted firmly on the ground plane with zero foot-sliding, zero ice-skating drift, zero leg swapping, and natural counter-rotation of hips and shoulders.
   - During turns or spins: head, torso, hair, and clothing follow real rotational inertia and centrifugal settle; the face and outfit on re-entry or completion of a turn MUST match the starting identity with zero morphing, extra/fused limbs, or extra fingers (strictly two arms, two hands, five articulated fingers per hand).
   - Occlusion lock: whenever a person or limb passes behind an object, pillar, doorway, or another person, state what stays unchanged so they emerge with identical face, wardrobe, and prop hand-ownership.
2. ARCHITECTURAL & BUILDING PHYSICS (RIGID WORLD GEOMETRY):
   - Buildings, walls, windows, stairs, doorways, streets, columns, and furniture are rigid Euclidean structures obeying true perspective projection and vanishing points.
   - Zero bending, breathing, warping, melting, or shifting of walls, skylines, window grids, tiles, or floor lines during camera pans, dollies, tilts, or tracking shots.
   - Structural materials (concrete, brick, glass, steel, wood, asphalt) keep fixed surface scale, real reflections, and physically grounded contact shadows.
3. EARTH GRAVITY (9.8 m/s²), MASS, INERTIA & SETTLE:
   - Every physical action runs at natural real-time speed unless slow motion is explicitly requested by the user.
   - Objects, props, fabric, hair, liquids, dust, and debris obey downward 9.8 m/s² Earth gravity, realistic mass/weight transfer, momentum, friction, and collision boundaries (zero floating props, zero anti-gravity drift, zero object teleportation or duplication, zero interpenetration through tables/hands/walls).
   - Settle every motion: poured liquids, swung coats, footsteps, doors closing, and set-down objects must decelerate with real damping and come to a stable physical rest state.
4. REFERENCE-TO-VIDEO & EMOTIONAL SCENE FLOW (SECTION 5b — NO PER-BEAT KEYFRAMES FOR STORYBOARD / MICRO DRAMA):
   - Short rule: **References carry identity and place; keyframes carry composition.** Do NOT generate per-beat keyframes for Micro Drama, Storyboard Mode, or Custom stories (keyframes are ONLY used for Zack D 3D / Product Ad templates).
   - Instead, generate one canonical character sheet + clean location plate(s) once, and run **Omni 1.2 Flash Reference-to-Video** across all clips so each scene is free to stage rich, natural camera coverage, over-the-shoulder angles, reaction close-ups, and genuine emotional micro-progression (Establish -> Disrupt -> Escalate -> Climax -> Resolve).
   - Emotional truth & pacing: build real emotional contrast (stillness before movement, quiet room tone before dialogue, held reaction gazes, subtle intake of breath, jaw tension, natural pauses, and evolving reactions between speaker and listener — never flat "default AI" mugging or static talking statues).
   - Write concrete visible cause -> physical contact -> sound -> human reaction in chronological order.
   - Keep one coherent camera through-line per 3-15 s Omni 1.2 clip (physical path + extent, e.g., "dollies forward one metre" or "single continuous shot, no scene cuts" unless timed hard cuts are specified).
   - Direct all audio layers explicitly (quoted speaker-labeled dialogue at ~2-2.4 words/sec with non-speaking mouths still, room tone, distance-matched foley, and "no music, just room tone" unless score is requested).`;

/**
 * Compact runtime block injected directly into Omni 1.2 Flash video generation calls
 * and character/location/keyframe reference prompts (kept concise per cine-director rules:
 * positive physical state first + short targeted locks, never a bloated 50-item negative dump).
 */
export const OMNI_12_REALITY_PHYSICS_LOCK_LINE =
  'Natural real-time speed with true Earth gravity, weight transfer, and solid ground-plane foot contact. Keep rigid anatomical proportions, stable face and five-fingered hands while walking, turning, or spinning, and keep rigid unwarped building architecture and perspective lines throughout; no morphing, foot-sliding, floating props, captions, or invented music.';

/**
 * Builds the authoritative Cine-Director skill prompt addendum for Omni 1.2 Flash.
 * Activated automatically for `microDrama`, `storyboard` contentSource, `manual` (Storyboard) mode,
 * and `custom` (No Template) cinematic stories.
 */
export function buildCineDirectorOmniSkillPrompt({
  templateId = null,
  contentSource = 'brief',
  isStoryboardMode = false,
} = {}) {
  const shouldActivate =
    templateId === 'microDrama' ||
    contentSource === 'storyboard' ||
    Boolean(isStoryboardMode) ||
    templateId === null;

  if (!shouldActivate) {
    return '';
  }

  const craftExcerpt = stripSeedanceOnlyNotes(RAW_CRAFT_HANDBOOK);
  const omniExcerpt = RAW_OMNI_FLASH_REF;
  const qcExcerpt = stripSeedanceOnlyNotes(RAW_WORKFLOWS_QC);

  return [
    '=== AUTHORITATIVE SKILL SET: CINE-DIRECTOR (FOCUS: GEMINI OMNI 1.2 FLASH ONLY) ===',
    'Apply this Cinematic Reference Skill Set strictly before planning shots, character sheets, location bibles, keyframes, and Omni 1.2 Flash clip prompts. Ignore Seedance — target Gemini Omni 1.2 Flash (3–15 s clips, native audio, plain-language reference roles, one physical camera through-line per clip, verbatim copy-paste character identity block).',
    REAL_WORLD_PHYSICS_AND_ANATOMY_DIRECTIVE,
    craftExcerpt ? `--- CINE-DIRECTOR CRAFT HANDBOOK ---\n${craftExcerpt}` : '',
    omniExcerpt ? `--- GEMINI OMNI 1.2 FLASH MODEL REFERENCE ---\n${omniExcerpt}` : '',
    qcExcerpt ? `--- CINE-DIRECTOR CONTINUITY & QC SYSTEM ---\n${qcExcerpt}` : '',
    RAW_SKILL_MD ? `--- CINE-DIRECTOR CORE RULES ---\n${stripSeedanceOnlyNotes(RAW_SKILL_MD)}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

const CAMERA_MOVE_PATTERNS = {
  'push-in': /push[- ]?in|dolly[- ]?in|punch[- ]?in/i,
  'pull-out': /pull[- ]?out|dolly[- ]?out|pulls?\s+back/i,
  pan: /\bpan(s|ning)?\b/i,
  'whip pan': /whip[- ]?pan/i,
  tilt: /\btilts?\b/i,
  zoom: /\bzoom/i,
  roll: /camera rolls?|barrel roll|rotates on its axis/i,
  tracking: /tracking|follow cam|follows/i,
  'orbit/arc': /orbit|arcs?\s+around|half orbit/i,
  'boom/crane': /\bboom|crane/i,
  shake: /handheld|shake|shaky/i,
};

/**
 * JavaScript port of `cine-director/scripts/lint_prompt.py` focused on Gemini Omni 1.2 Flash (`--model omni`).
 * Checks duration <=15s, camera move overload, audio specification, music lock, dialogue WPM, and structure clarity.
 */
export function lintOmniFlash12Prompt(promptText = '', { durationSec = 15, mode = 'generate' } = {}) {
  const text = String(promptText || '');
  const low = text.toLowerCase();
  const errors = [];
  const warnings = [];

  if (durationSec > 15.05) {
    errors.push(`Duration ${durationSec}s exceeds Omni 1.2 Flash 15s per-clip limit.`);
  }
  if (durationSec < 3) {
    errors.push(`Duration ${durationSec}s is below Omni 1.2 Flash 3s minimum.`);
  }

  const camHits = Object.entries(CAMERA_MOVE_PATTERNS)
    .filter(([, rx]) => rx.test(low))
    .map(([name]) => name);
  if (camHits.length >= 4) {
    warnings.push(`Too many competing camera moves (${camHits.join(', ')}); Omni 1.2 Flash works best with one physical camera through-line per clip.`);
  }

  if (mode === 'generate') {
    if (!/sound|audio|ambien|room tone|music|sfx|foley|silence|dialogue|voice|speech/i.test(low)) {
      warnings.push('No audio direction found; state room tone, foley, dialogue, or explicit silence.');
    } else if (!/music|score|strings|swell|soundtrack|silence|silent|no music/i.test(low)) {
      warnings.push('Music policy not mentioned; state "no music, just room tone" so Omni 1.2 does not invent random background music.');
    }
    if (!/continuous|one shot|single shot|no cuts|no scene cuts|cut to|\[\d/i.test(low)) {
      warnings.push('Shot structure not stated; specify "single continuous shot, no scene cuts" or explicit timecoded cuts.');
    }
  }

  // Count quoted spoken words to guard ~2.0–2.5 words/sec lip-sync budget
  const quotes = [...text.matchAll(/["\u201c]([^"\u201d]{2,})["\u201d]/g)].map((m) => m[1]);
  const spokenWordCount = quotes.reduce((sum, q) => sum + q.trim().split(/\s+/).filter(Boolean).length, 0);
  if (spokenWordCount > 0 && durationSec > 0) {
    const wps = spokenWordCount / durationSec;
    if (wps > 3.0) {
      warnings.push(`Spoken dialogue rate is ${wps.toFixed(1)} words/sec (budget ~2.0-2.5 words/sec for clean Omni 1.2 lip-sync).`);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    cameraMovesDetected: camHits,
    spokenWordCount,
  };
}

