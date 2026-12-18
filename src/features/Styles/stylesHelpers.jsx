import { plannedClipLengths } from './videoPrompt.js';
import { usesSceneKeyframes } from './filmWorkflow.js';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, ClipboardPaste, Clock, Download, FilePlus2, Film, FolderOpen, ImagePlus, Loader2, Maximize2, MessageSquare, Pause, Play, Plus, RotateCcw, RotateCw, Square, Trash2, X } from 'lucide-react';
import {
  Icon3DClapper,
  Icon3DFlame,
  Icon3DMute,
  Icon3DPlay,
  Icon3DScissors,
  Icon3DScript,
  Icon3DSoundWave,
  Icon3DSparkles,
  Icon3DUpload,
} from '../ZeroEdits/components/SketchDirectorIcons';
import StudioInputConsole from '../ZeroEdits/components/StudioInputConsole';
import CaptionLayerOverlay from '../ZeroEdits/components/CaptionLayerOverlay';
import { TalkingHeadSubtitleDrawer } from '../ZeroEdits/stages/talkinghead/components/TalkingHeadSubtitleDrawer';
import PipelineCStoryboard from './PipelineCStoryboard';
import { VOICE_OPTIONS } from '../ZeroEdits/types';
import { getApiUrl, getWsUrl } from '../../config/apiConfig';
import {

  VIVIX_AUTO_MODEL_ID,
  VIVIX_MODEL_ID,
} from '../../config/vivixVideo';
import {
  HAPPYWAN_STANDARD_VIDEO_MODEL,
  MUSE_REFERENCE_LIMITS,
  MUSE_VIDEO_MODEL,
  cinemaVideoEngineLabel,
  isHappyWanVideoModel,
  isMuseVideoModel,
} from '../../config/cinemaVideoEngines.js';
import { calculateEngineCredits } from '../../config/shortsConfig.js';
import { getCachedHappyWanCredits } from '../../config/happyWanQuoteCache';
import { editorMayaCredits, editorHappyWanCredits, estimateHappyWanClip as defaultHappyWanClip } from '../../config/pipelineCVideoPricing.js';
export { isHappyWanVideoModel, isMuseVideoModel, MUSE_VIDEO_MODEL, MUSE_REFERENCE_LIMITS };
import { supabase } from '../../lib/supabase';
import { useShorts } from '../../hooks/useShorts';

export const WORKSPACE_KEY = 'zerolens.pipeline-c.z3d.workspace.v1';
export const LEGACY_WORKSPACE_KEY = 'zerolens.styles.z3d.shared-workspace.v1';
let activeWorkspaceStorageKey = WORKSPACE_KEY;
export const getActiveWorkspaceStorageKey = () => activeWorkspaceStorageKey;
export const setActiveWorkspaceStorageKey = (nextKey) => { activeWorkspaceStorageKey = nextKey; };
export const TEMPLATE_SELECTION_KEY = 'zerolens.pipeline-c.selected-template.v1';
export const STUDIO_MODE_KEY = 'zerolens.pipeline-c.studio-mode.v2';
export const VIDEO_ENGINE_KEY = 'zerolens.pipeline-c.video-engine.v1';
export const AUTO_MODE_KEY = 'zerolens.pipeline-c.auto-mode.v1';
export const AGENT_MODE_KEY = 'zerolens.pipeline-c.agent-mode.v1';
export const VOICE_MODE_KEY = 'zerolens.pipeline-c.voice-mode.v1';
export const FILTERS = ['All assets', 'Images', 'Videos', 'Audio'];
export const normalizeVideoEngine = (engineId) => {
  const raw = String(engineId || '').trim().toLowerCase();
  if (!raw || isMuseVideoModel(raw) || raw === 'muse' || raw === 'muse-2' || raw === 'muse-pro') {
    return MUSE_VIDEO_MODEL;
  }
  if (isHappyWanVideoModel(raw) || raw === 'happywan') {
    return HAPPYWAN_STANDARD_VIDEO_MODEL;
  }
  if (raw === 'maya' || raw === 'vivix' || raw === 'vivix-w1.2' || raw === 'vivix-w1.2-auto') {
    return 'maya';
  }
  return MUSE_VIDEO_MODEL;
};
export const isMuseEngine = (engineId) => normalizeVideoEngine(engineId) === MUSE_VIDEO_MODEL;
export const isMayaEngine = (engineId) => normalizeVideoEngine(engineId) === 'maya';
export const isMagi2Engine = () => false;
export const videoEngineDisplayName = (engineId) => {
  const norm = normalizeVideoEngine(engineId);
  if (isMuseVideoModel(norm)) return 'Muse';
  if (isHappyWanVideoModel(norm)) return 'HappyWan';
  if (norm === 'maya') return 'MAYA';
  return cinemaVideoEngineLabel(norm);
};
export const normalizeMayaResolution = (resolution = '720p') => {
  const r = String(resolution || '720p').trim().toLowerCase();
  if (r === '1440p' || r === '2k') return '1440p';
  if (r === '1080p') return '1080p';
  return '720p';
};
export const videoResolutionDisplayLabel = (resolution = '720p') => {
  const r = String(resolution || '720p').trim().toLowerCase();
  if (r === '1440p' || r === '2k') return '2K';
  return resolution || '720p';
};
export const resolvePlayableMediaUrl = (rawUrl = '', useProxy = false) => {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  let resolved = trimmed.startsWith('/api/') ? getApiUrl(trimmed) : trimmed;
  resolved = resolved.replace(/pub-05a4fe33e706492e8d437c36f9a8aa94\.r2\.dev/g, 'cdn.zerolens.in');
  if (useProxy && /^https?:\/\//i.test(resolved) && !resolved.includes('/api/proxy-image')) {
    return getApiUrl(`/api/proxy-image?url=${encodeURIComponent(resolved)}&cors=1`);
  }
  return resolved;
};
export const sanitizeEngineResolution = (engineId, resolution = '720p') => {
  const norm = normalizeVideoEngine(engineId);
  const r = String(resolution || '720p').trim().toLowerCase();
  if (isMuseVideoModel(norm)) return '720p';
  if (isHappyWanVideoModel(norm)) return r === '480p' ? r : ['1080p', '1440p', '2k'].includes(r) ? '1080p' : '720p';
  if (norm === 'maya') return normalizeMayaResolution(r);
  return '720p';
};
export const buildClientClipIdempotencyKey = (storyId = 'story', clipIndex = 1, promptText = '', engineId = MUSE_VIDEO_MODEL) => {
  const safeStory = String(storyId || 'story').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  const safeEngine = isMuseEngine(engineId) ? 'muse2' : isHappyWanVideoModel(engineId) ? engineId : 'maya';
  let hash = 2166136261;
  const input = `${safeEngine}:${String(promptText || '')}`;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${safeStory}:${safeEngine}:clip${Number(clipIndex) || 1}:${(hash >>> 0).toString(16).padStart(8, '0')}`;
};
export const rewordPromptForSafetyClient = (rawPrompt = '') => String(rawPrompt || '')
  .replace(/\b(?:blood|bloody|bleeding|gore|gory)\b/gi, 'intense dramatic shadow and crimson mood lighting')
  .replace(/\b(?:stab|stabbing|stabbed|slash|slashing|murder|murdered|kill|killing|killed|suicide|self[- ]harm)\b/gi, 'tense dramatic confrontation')
  .replace(/\b(?:gun|guns|pistol|rifle|shotgun|shoot|shooting|bullet|bullets|weapon|weapons|knife|knives|blade)\b/gi, 'threatening silhouette prop')
  .replace(/\b(?:naked|nude|nudity|explicit|erotic|sexual)\b/gi, 'tasteful cinematic silhouette')
  .replace(/\b(?:dead body|corpse|choking|strangle|torture|abuse|assault)\b/gi, 'overwhelming emotional crisis')
  .replace(/\b(?:terrorist|bomb|explosion|explode|exploding)\b/gi, 'sudden blinding flash of light and shockwave');
export const normalizeTemplateId = (templateId) => {
  if (templateId === null || templateId === undefined) return null;
  const raw = String(templateId).trim();
  if (!raw || /^(none|null|custom|no[-_ ]?template)$/i.test(raw)) return null;
  return raw;
};
export const isCustomTemplate = (templateId) => normalizeTemplateId(templateId) === null;
export const isLiveActionTemplate = (templateId) => templateId === 'microDrama' || templateId === 'productAd';
// 1-to-1 synced with server/routes/edits/shared/voiceProfiles.js so Google TTS & Omni Flash
// ALWAYS receive the exact same Google prebuilt voice name, canonical seed, and WPM tempo across all clips & videos.
export const GOOGLE_PREBUILT_VOICE_BY_ID = {
  'EN-IN': 'Kore', 'IN-SLANG': 'Kore', 'IN-NEERJA': 'Aoede', 'IN-KAVYA': 'Leda',
  'IN-ARJUN': 'Orus', 'IN-VIHAAN-EN': 'Fenrir', 'IN-MAYA': 'Zephyr', 'IN-ROHIT': 'Puck',
  'TE-MOHAN': 'Orus', 'TE-SHRUTI': 'Kore', 'TE-CHAITANYA': 'Puck', 'TE-BHAVANA': 'Aoede',
  'TE-SURYA': 'Fenrir', 'TE-ANANYA': 'Leda', 'TE-KARTHIK': 'Charon', 'TE-DEEPTHI': 'Zephyr',
  'HI-VIHAAN': 'Fenrir', 'HI-ANANYA': 'Aoede', 'IN-HINGLISH': 'Puck', 'HI-MADHUR': 'Orus',
  'HI-SWARA': 'Kore', 'HI-ROSHAN': 'Charon', 'HI-PRIYA': 'Zephyr',
  'KN-KIRAN': 'Orus', 'KN-DIVYA': 'Kore', 'IN-SOUTH': 'Fenrir', 'KN-CHETAN': 'Puck',
  'KN-SAHANA': 'Aoede', 'KN-RAKESH': 'Charon',
  'TA-VALLUVAR': 'Fenrir', 'TA-PALLAVI': 'Aoede', 'TA-KARTHIK': 'Orus', 'TA-MEERA': 'Kore',
  'TA-SURYA': 'Puck', 'TA-ANITHA': 'Zephyr',
  'ML-MIDHUN': 'Fenrir', 'ML-SOBHANA': 'Aoede', 'ML-RAHUL': 'Orus', 'ML-ANJALI': 'Kore', 'ML-ARUN': 'Puck',
  'EN-US': 'Puck', 'GLOBAL-STUDIO': 'Zephyr', 'US-SLANG': 'Charon', 'US-JENNY': 'Aoede',
  'US-GUY': 'Fenrir', 'US-ERIC': 'Orus', 'US-LEDA': 'Leda', 'US-DESPINA': 'Despina',
  'US-ALGIEBA': 'Algieba', 'US-CALLIRRHOE': 'Callirrhoe',
  'UK-SLANG': 'Charon', 'UK-FEMALE': 'Aoede', 'UK-ARTHUR': 'Orus', 'UK-LIBBY': 'Kore',
  'UK-GEORGE': 'Fenrir', 'UK-BEATRICE': 'Zephyr', 'AU-SLANG': 'Charon',
  'ES-MATEO': 'Puck', 'ES-SOFIA': 'Aoede', 'ES-ALVARO': 'Orus', 'ES-ELVIRA': 'Kore',
  'FR-HENRI': 'Fenrir', 'FR-DENISE': 'Aoede', 'FR-ALAIN': 'Orus', 'FR-BRIGITTE': 'Kore',
  'DE-CONRAD': 'Orus', 'DE-KATJA': 'Kore', 'DE-KILLIAN': 'Fenrir', 'DE-BERNA': 'Aoede',
};
export const resolveGooglePrebuiltVoice = (voiceId = 'GEMINI-KORE') => {
  const key = String(voiceId || 'GEMINI-KORE').trim().toUpperCase();
  if (GOOGLE_PREBUILT_VOICE_BY_ID[key]) return GOOGLE_PREBUILT_VOICE_BY_ID[key];
  if (key.startsWith('GEMINI-')) {
    const raw = key.slice('GEMINI-'.length);
    return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
  }
  return 'Kore';
};
export const resolveVoiceTempoWpm = (voiceId = 'GEMINI-KORE') => {
  const key = String(voiceId || 'GEMINI-KORE').trim().toUpperCase();
  if (/^(?:HI-|TE-|TA-|KN-|ML-|IN-SOUTH|IN-HINGLISH)/.test(key)) return 126;
  if (/^(?:ES-|FR-)/.test(key)) return 156;
  if (/^DE-/.test(key)) return 132;
  if (/^(?:IN-ROHIT|US-GUY)/.test(key)) return 152;
  return 144;
};
// Canonical deterministic per-voice seed (independent of story timestamp) so Video 1, Video 2, and all clips
// share the exact same Google voice identity & tempo without slipping.
export const computeStoryVoiceSeed = (_storyId = '', voiceId = 'GEMINI-KORE') => {
  const normId = String(voiceId || 'GEMINI-KORE').trim().toUpperCase();
  const prebuilt = resolveGooglePrebuiltVoice(normId);
  const input = `${normId}:${prebuilt}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (Math.abs(hash) % 2000000000) + 100000;
};
export const userFacingAssetBadge = (badge = '') => {
  const value = String(badge).toLowerCase();
  if (value.includes('final cut')) return 'Final video';
  if (value.includes('continuity frame')) return 'Scene continuation';
  if (value.includes('location reference')) return 'Place guide';
  if (value.includes('character sheet')) return 'Cast guide';
  if (value.includes('collage still')) return 'Collage frame';
  if (value.includes('keyframe')) return 'Scene image';
  if (value.includes('nano banana') || value === 'nano banana') return 'Visual guide';
  if (value.includes('muse') || value.includes('happywan') || value.includes('omni flash') || value.includes('omni audio') || value.includes('magi 2') || value.includes('magic') || value.includes('maya') || value.includes('collage assembly')) return 'Video clip';
  if (value === 'uploaded') return 'Uploaded';
  if (value.startsWith('saved')) return 'Saved';
  return badge || 'Asset';
};
export const userFacingStoryError = (message) => /r2|cloudflare|bucket|s3|endpoint|http \d+|api server|vertex ai|gemini|nano banana|omni flash|ffmpeg/i.test(String(message || ''))
  ? 'Could not save or open this story. Check your connection and retry.'
  : message || 'Could not save or open this story. Please retry.';

export const COLLAGE_COLOR_FIELDS = [
  { id: 'urgency', colorName: 'Burnt Orange', hex: '#D9532F', accents: ['#F5EBD6', '#1E7A7A'], match: /time|burn|manual|labor|urgent|urgency|rush|friction|overwhelm|bottleneck|stress|delay|slow|waste|grind|chaos|panic/i },
  { id: 'friction_red', colorName: 'Editorial Red', hex: '#C83E2B', accents: ['#F5EBD6', '#E0A82E'], match: /danger|stop|broken|error|fail|crash|bleed|loss|costly|risk|alarm|trap/i },
  { id: 'tools', colorName: 'Mustard Yellow', hex: '#E0A82E', accents: ['#F5EBD6', '#C83E2B'], match: /tool|warning|leak|repeat|repetition|mechanical|busywork|copy|paste|loop|gear|clutter|noise/i },
  { id: 'clarity', colorName: 'Deep Forest Green', hex: '#1F4E3D', accents: ['#F5EBD6', '#E0A82E'], match: /cognition|taste|reset|clarity|clear|calm|insight|think|focus|mind|fresh|solve|grow|peace/i },
  { id: 'standards', colorName: 'Deep Purple', hex: '#3B265E', accents: ['#F5EBD6', '#E0A82E'], match: /standard|rule|memory|architecture|distill|structure|principle|law|system|craft|foundation|blueprint/i },
  { id: 'execution', colorName: 'Teal Blue-Green', hex: '#1E7A7A', accents: ['#F5EBD6', '#D9532F'], match: /judgment|collaborat|automat|execut|flow|ship|build|agent|orchestrat|align|sync|together|launch/i },
];

export const resolveCollageColorFieldForBeat = (beat = {}, index = 0) => {
  const rawHex = String(beat?.backgroundHex || '').trim().match(/^#[0-9a-fA-F]{6}$/)?.[0]?.toUpperCase();
  if (rawHex) {
    const known = COLLAGE_COLOR_FIELDS.find((c) => c.hex === rawHex);
    return {
      hex: rawHex,
      colorName: String(beat?.colorFieldName || known?.colorName || 'Flat Uncoated Paper').trim(),
      accents: Array.isArray(beat?.accentColors) && beat.accentColors.length ? beat.accentColors : (known?.accents || ['#F5EBD6', '#1E7A7A']),
    };
  }
  const combined = [beat?.colorFieldName, beat?.metaphor, beat?.text, beat?.visual, beat?.narration, beat?.dialogue].filter(Boolean).join(' ');
  const matched = COLLAGE_COLOR_FIELDS.find((c) => c.match.test(combined)) || COLLAGE_COLOR_FIELDS[Math.abs(Number(index) || 0) % COLLAGE_COLOR_FIELDS.length];
  return {
    hex: matched.hex,
    colorName: String(beat?.colorFieldName || matched.colorName).trim(),
    accents: Array.isArray(beat?.accentColors) && beat.accentColors.length ? beat.accentColors : matched.accents,
  };
};

/**
 * Synthesizes an exact flat uncoated-paper color field PNG data URL in browser `<canvas>`
 * (1080x1920 for 9:16 or 1920x1080 for 16:9) used as `<START_FRAME>` (Image 1) for
 * Collage B-Roll assemble-from-empty stop-motion interpolation on Gemini Omni 1.2 Flash.
 */
export const createFlatPaperColorFieldDataUrl = (hex = '#D9532F', aspectRatio = '9:16') => {
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(String(hex || '').trim()) ? String(hex).trim().toUpperCase() : '#D9532F';
  if (typeof document === 'undefined') return '';
  const width = aspectRatio === '16:9' ? 1920 : 1080;
  const height = aspectRatio === '16:9' ? 1080 : 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = safeHex;
  ctx.fillRect(0, 0, width, height);
  // Subtle deterministic uncoated paper fiber tooth (2% micro-speckle so stock feels tactile, never noisy)
  let seed = parseInt(safeHex.slice(1), 16) || 1337;
  const specks = 900;
  for (let i = 0; i < specks; i += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const x = seed % width;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const y = seed % height;
    ctx.fillStyle = (i & 1) === 0 ? 'rgba(245, 235, 214, 0.025)' : 'rgba(20, 18, 16, 0.02)';
    ctx.fillRect(x, y, 2, 2);
  }
  return canvas.toDataURL('image/png');
};

export const TEMPLATES = [
  { id: null, name: 'No Template', subtitle: 'Custom prompt, style & script', icon: <Icon3DScript className="w-4 h-4" />, settings: {} },
  { id: 'zack3d', name: 'Zack D 3D', subtitle: 'Curiosity-led 3D explainer', icon: <Icon3DSparkles className="w-4 h-4" />, settings: { storyForm: 'visual question, cause and effect, result', visualStyle: 'expressive stylized 3D, tactile clay/plastic, warm key light, contrasting rim light, macro depth of field', continuity: 'stable character proportions, materials, props, lighting and miniature world' } },
  { id: 'collageBroll', name: 'Collage B-Roll', subtitle: 'Halftone paper-collage B-roll', icon: <Icon3DScissors className="w-4 h-4" />, settings: { storyForm: 'one sharp concrete physical visual metaphor per 3-5s beat, assembling piece-by-piece from an empty semantic paper color field and holding the completed tableau', visualStyle: 'flat bold uncoated-paper color field (#D9532F, #C83E2B, #E0A82E, #1F4E3D, #3B265E, #1E7A7A), black-and-white halftone photographic cut-outs + 1-2 colored cardstock accents, crisp scissor-cut edges, warm-cream (#F5EBD6) keylines, soft physical tabletop drop shadows', camera: 'locked-off 90-degree overhead tabletop poster frame; zero zoom, zero pan, zero 3D camera orbit, zero crossfades', continuity: 'consistent editorial halftone paper-collage craft across all beats while varying flat background hex per emotional beat; zero text, letters, numbers, logos, or UI' } },
  { id: 'microDrama', name: 'Micro Drama', subtitle: 'Character-driven short story', icon: <Icon3DClapper className="w-4 h-4" />, settings: { storyForm: 'character want, behavior-driven obstacle, rising stakes, turning point, visible consequence', visualStyle: 'grounded photoreal cinematic performance, natural human skin tone and fine skin texture, motivated photographic lighting, no glossy or airbrushed look', performance: 'specific facial expression, gaze, posture and gesture matched to each dialogue line; restrained natural acting and evolving reactions', continuity: 'stable face, anatomy, hands, wardrobe, props, location geography, lighting and screen direction; no morphing, flicker, duplicate limbs or unmotivated cuts' } },
  { id: 'productAd', name: 'Product Ad', subtitle: 'Character-led cinematic product spot', icon: <Icon3DFlame className="w-4 h-4" />, settings: { storyForm: 'audience-relevant question or pain-point hook, character-led product use, visible benefit or demonstration, truthful payoff, concise brand/offer/CTA when supplied', visualStyle: 'cinematic photoreal product commercial with natural human skin tone and texture, tactile product detail, motivated photographic lighting, premium but believable finish', performance: 'characters behave naturally in a specific use situation; dialogue is conversational, benefit-led and never an invented testimonial', camera: 'cinematic vertical commercial coverage with product reveal, motivated over-the-shoulder or POV use, tactile product inserts, human reaction shots and composed hero shot', continuity: 'preserve exact product shape, packaging, label, colors, logo, character identity, wardrobe, location and product handling across every shot' } },
];
export const getTemplateById = (templateId) => {
  const normalized = normalizeTemplateId(templateId);
  return TEMPLATES.find((item) => item.id === normalized) || TEMPLATES[0];
};

export const beatDurationsFor = (seconds) => {
  const total = Math.max(3, Math.min(60, Number(seconds) || 10));
  const count = Math.min(20, Math.max(1, Math.floor(total / 3)));
  const base = Math.floor(total / count);
  const remainder = total % count;
  return Array.from({ length: count }, (_, index) => base + (index < remainder ? 1 : 0));
};
// Auto-calculates exact video runtime from a pasted/uploaded script's spoken words
// (~2.4 words/sec + natural sentence pauses + 1–2s tail buffer so the final clip never trims speech).
export const estimateScriptDurationSec = (rawScript = '') => {
  const lines = String(rawScript || '').split(/\r?\n/);
  const spokenLines = [];
  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line) continue;
    // Skip screenplay headings, transitions, and pure stage directions
    if (/^(?:INT\.|EXT\.|INT\/EXT\.|EST\.|CUT TO:|FADE IN:|FADE OUT\.|TITLE:|SCENE\s+\d+)/i.test(line)) continue;
    if (/^\[.*\]$/.test(line) || /^\(.*\)$/.test(line)) continue;
    // Skip standalone uppercase character cue lines (e.g. "MAYA")
    if (/^[A-Z][A-Z0-9 ._'()-]{0,32}$/.test(line) && line.split(/\s+/).length <= 3) continue;
    // Strip inline speaker prefix ("MAYA: Hello" -> "Hello") and inline parentheticals
    line = line.replace(/^[^:\n]{1,40}:\s+/, '').replace(/\([^)]*\)/g, ' ').replace(/\[[^\]]*\]/g, ' ').trim();
    if (line) spokenLines.push(line);
  }
  const spokenText = spokenLines.join(' ').trim();
  const words = spokenText ? spokenText.split(/\s+/).filter(Boolean).length : 0;
  if (words === 0) return 10;
  const sentenceBreaks = (spokenText.match(/[.!?]+/g) || []).length;
  // ~2.4 words/sec natural speaking pace + 0.2s per sentence pause
  const speechSec = words / 2.4 + Math.min(sentenceBreaks * 0.2, words * 0.08);
  // Leave ~1.5s tail buffer on the final clip + ~0.8s breathing room per 15s merge boundary
  const estimatedClips = Math.max(1, Math.ceil((speechSec + 1.5) / 15));
  const boundaryBuffer = Math.max(0, estimatedClips - 1) * 0.8;
  const tailBuffer = 1.5;
  return Math.max(5, Math.min(60, Math.ceil(speechSec + boundaryBuffer + tailBuffer)));
};
const splitSegmentIntoCommercialBeats = (segmentSec) => {
  const seg = Math.max(3, Math.min(15, Math.round(Number(segmentSec) || 15)));
  if (seg <= 5) return [seg];
  if (seg === 6) return [3, 3];
  if (seg === 7) return [3, 4];
  if (seg === 8) return [3, 5];
  if (seg === 10) return [3, 4, 3];
  if (seg === 15) return [3, 8, 4];
  const hook = Math.max(3, Math.round(seg * 0.2));
  const cta = Math.max(3, Math.round(seg * 0.27));
  const core = seg - hook - cta;
  if (core < 3) return [Math.floor(seg / 2), seg - Math.floor(seg / 2)];
  return [hook, core, cta];
};
export const agentBeatDurationsFor = (seconds) => {
  const total = Math.max(3, Math.min(60, Math.round(Number(seconds) || 15)));
  const segmentDurations = [];
  let remaining = total;
  while (remaining > 0) {
    const seg = Math.min(15, remaining);
    if (seg < 3) return beatDurationsFor(total);
    segmentDurations.push(seg);
    remaining -= seg;
  }
  const beats = segmentDurations.flatMap(splitSegmentIntoCommercialBeats);
  return isValidBeatSchedule(beats, total) ? beats : beatDurationsFor(total);
};
export const isValidBeatSchedule = (durations, total) => Array.isArray(durations)
  && durations.length >= 1
  && durations.length <= 40
  && durations.every((value) => Number.isFinite(Number(value)) && Number(value) >= 1 && Number(value) <= 15)
  && Math.abs(durations.reduce((sum, value) => sum + Number(value), 0) - Number(total)) <= 0.05;
export const timedDurationsFromPlan = (plan) => {
  const beats = Array.isArray(plan?.beats) && plan.beats.length ? plan.beats : Array.isArray(plan?.scenes) ? plan.scenes : [];
  if (!beats.length) return [];
  return beats.map((beat) => {
    const localDuration = Number(beat.endSec) - Number(beat.startSec);
    const globalDuration = Number(beat.globalEndSec) - Number(beat.globalStartSec);
    return localDuration > 0 ? localDuration : globalDuration > 0 ? globalDuration : Number(beat.sourceDuration || beat.duration);
  });
};
export const formatClock = (seconds) => `${Math.floor((Number(seconds) || 0) / 60)}:${String(Math.floor((Number(seconds) || 0) % 60)).padStart(2, '0')}`;
export const formatSavedStoryDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Saved story' : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
};
export const savedStoryStatusLabel = (status) => {
  if (status === 'complete' || status === 'completed') return 'Ready';
  if (status === 'error' || status === 'interrupted') return 'Needs attention';
  if (status === 'draft' || !status) return 'Draft';
  return 'In progress';
};
export const fileAsDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error('Could not read the selected image.'));
  reader.readAsDataURL(file);
});

export async function planStory(topic, duration, durations, templateId, options = {}) {
  const controller = new AbortController();
  const externalSignal = options.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const planningTimeoutMs = 14 * 60 * 1000;
  const timeout = window.setTimeout(() => controller.abort(), planningTimeoutMs);
  const waitingNotice = window.setTimeout(() => options.onWaiting?.(), 12_000);
  const payload = JSON.stringify({ input: topic, duration, beatDurations: durations, templateId, templateSettings: options.templateSettings, userOverrides: options.userOverrides || {}, inputType: options.inputType || 'topic_or_brief', ...(options.contentSource ? { contentSource: options.contentSource } : {}), ...(options.styleSource ? { styleSource: options.styleSource } : {}), ...(options.styleText ? { styleText: options.styleText } : {}), ...(options.audio ? { audio: options.audio } : {}), ...(options.voiceReferenceUrl ? { voiceReferenceUrl: options.voiceReferenceUrl } : {}), language: options.language || 'en', aspectRatio: options.aspectRatio || '9:16', references: options.references || [], voice: options.voice, voiceEnabled: options.voiceEnabled, soundEffectsEnabled: options.soundEffectsEnabled, agentMode: Boolean(options.agentMode) });

  let data = {};
  try {
    const { data: { session } = {} } = await supabase.auth.getSession().catch(() => ({ data: {} }));
    const authTokenHeader = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
    const authJsonHeaders = { 'Content-Type': 'application/json', ...authTokenHeader };
    const authGetHeaders = { ...authTokenHeader };
    // Use async start + polling to avoid Cloudflare's 100s HTTP 524 proxy timeout
    const startRes = await fetch(getApiUrl('/api/ugc/pipeline-c/plan-story/start'), {
      method: 'POST',
      headers: authJsonHeaders,
      signal: controller.signal,
      body: payload,
    });

    if (startRes.status === 404) {
      // Fallback to direct synchronous endpoint if server is older
      let syncErr = null;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        const syncRes = await fetch(getApiUrl('/api/ugc/pipeline-c/plan-story'), {
          method: 'POST',
          headers: authJsonHeaders,
          signal: controller.signal,
          body: payload,
        });
        const syncText = await syncRes.text();
        try { data = syncText ? JSON.parse(syncText) : {}; } catch (e) { data = { parseError: e.message }; }
        if (syncRes.ok) {
          syncErr = null;
          break;
        }
        const msg = data.error || data.message || syncText.replace(/<[^>]*>/g, ' ').trim().slice(0, 500) || `HTTP ${syncRes.status}`;
        syncErr = new Error(msg);
        if (![502, 503, 504].includes(syncRes.status) || attempt === 3) break;
        await new Promise((r) => setTimeout(r, attempt * 2500));
      }
      if (syncErr) throw syncErr;
    } else {
      const startText = await startRes.text();
      let startData = {};
      try { startData = startText ? JSON.parse(startText) : {}; } catch (parseErr) { startData = { parseError: parseErr.message }; }
      if (!startRes.ok || !startData.jobId) {
        throw new Error(startData.error || startData.message || `Failed to start story planning (HTTP ${startRes.status})`);
      }

      const jobId = startData.jobId;
      let transientErrors = 0;
      while (!controller.signal.aborted) {
        await new Promise((r) => setTimeout(r, 1500));
        let statusRes;
        try {
          statusRes = await fetch(getApiUrl(`/api/ugc/pipeline-c/plan-story/status/${encodeURIComponent(jobId)}`), {
            cache: 'no-store',
            headers: authGetHeaders,
            signal: controller.signal,
          });
        } catch (netErr) {
          if (netErr?.name === 'AbortError') throw netErr;
          transientErrors++;
          if (transientErrors >= 6) throw netErr;
          continue;
        }
        if ([502, 503, 504].includes(statusRes.status) && transientErrors < 6) {
          transientErrors++;
          continue;
        }
        const statusText = await statusRes.text();
        let statusData = {};
        try { statusData = statusText ? JSON.parse(statusText) : {}; } catch (parseErr) { statusData = { parseError: parseErr.message }; }
        if (!statusRes.ok || statusData.status === 'error') {
          throw new Error(statusData.error || statusData.message || `Story planning failed (HTTP ${statusRes.status})`);
        }
        transientErrors = 0;
        if (statusData.status === 'planning') {
          options.onProgress?.(statusData);
        }
        if (statusData.status === 'completed') {
          data = statusData;
          break;
        }
      }
      if (controller.signal.aborted && !data.plan) {
        throw new DOMException('Aborted', 'AbortError');
      }
    }
  } catch (failure) {
    if (externalSignal?.aborted) throw new DOMException('Generation stopped by user.', 'AbortError');
    if (failure.name === 'AbortError') throw new Error('Story planning took more than 14 minutes. No images or video were generated. Please retry.');
    throw new Error(failure.message || 'Could not connect to the story planner.');
  } finally {
    window.clearTimeout(timeout);
    window.clearTimeout(waitingNotice);
    if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
  }
  const plan = data.plan;
  if (!plan || !Array.isArray(plan.scenes) || plan.scenes.length === 0) {
    throw new Error('The planner returned no storyboard scenes. Please retry.');
  }
  const isExternalVoicePlan = plan.inputClassification?.audioRole === 'voice';
  if (!isExternalVoicePlan && options.voiceEnabled !== false && !plan.scenes.some((scene) => scene.narration || scene.dialogue || (Array.isArray(scene.spokenLines) && scene.spokenLines.length > 0)) && !String(plan.voiceover || '').trim()) {
    throw new Error('The planner returned no voiceover or dialogue lines for this speech-enabled video. Please retry.');
  }
  return { plan, modelUsed: data.modelUsed || 'gemini-4-neon', tokenUsage: data.tokenUsage || null, costBreakdown: data.costBreakdown || null };
}
export function waitForExport(taskId, onProgress, signal) {
  return new Promise((resolve, reject) => {
    let socket;
    let settled = false;
    let timeout;
    let pollController = null;
    const onAbort = () => finish(reject, new DOMException('Generation stopped by user.', 'AbortError'));
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (pollController) {
        try { pollController.abort(); } catch { /* ignore */ }
      }
      if (signal) signal.removeEventListener('abort', onAbort);
      if (socket && socket.readyState < WebSocket.CLOSING) socket.close();
      fn(value);
    };
    if (signal) {
      if (signal.aborted) {
        reject(new DOMException('Generation stopped by user.', 'AbortError'));
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }
    timeout = setTimeout(() => finish(reject, new Error('Export timed out. Generated clips remain in the gallery.')), 10 * 60 * 1000);

    // Sequential HTTP long-polling (`?wait=1`) keeps Cloud Run CPU active during FFmpeg stitching
    // and guarantees completion delivery even if the WebSocket drops.
    let lastProgress = -1;
    const pollLoop = async () => {
      while (!settled) {
        pollController = new AbortController();
        try {
          const qs = `?wait=1${lastProgress >= 0 ? `&lastProgress=${encodeURIComponent(lastProgress)}` : ''}`;
          const resp = await fetch(getApiUrl(`/api/job-status/${encodeURIComponent(taskId)}${qs}`), {
            cache: 'no-store',
            signal: pollController.signal,
          });
          if (settled) return;
          if (resp.ok) {
            const job = await resp.json().catch(() => ({}));
            const st = String(job?.status || job?.state || '').toLowerCase();
            const curProgress = Number(job?.progress ?? job?.step ?? -1);
            if (Number.isFinite(curProgress) && curProgress >= 0) lastProgress = curProgress;
            if (job?.message) onProgress?.(job.message);
            const url = job?.url || job?.data?.url || job?.result?.url;
            if (st === 'completed' && url) {
              finish(resolve, { url, filename: job?.filename || job?.data?.filename, voiceoverUrl: job?.voiceoverUrl || job?.data?.voiceoverUrl });
              return;
            }
            if (st === 'failed' || st === 'error') {
              finish(reject, new Error(job?.error || job?.message || 'Export failed on server.'));
              return;
            }
          } else {
            await new Promise((r) => setTimeout(r, 1500));
          }
        } catch {
          if (settled) return;
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
    };
    void pollLoop();

    const connect = async () => {
      try {
        const { data: { session } = {} } = await supabase.auth.getSession();
        if (!session?.access_token) return;
        socket = new WebSocket(getWsUrl());
        socket.onopen = () => socket.send(JSON.stringify({ type: 'authenticate', token: session.access_token }));
        socket.onmessage = (event) => {
          const message = JSON.parse(event.data);
          if (message.type === 'connected') socket.send(JSON.stringify({ type: 'subscribe', taskId }));
          if (message.type === 'progress' && message.taskId === taskId) { onProgress?.(message.message); if (message.step === 0) finish(reject, new Error(message.message.replace(/^Export Failed:\s*/i, ''))); }
          if (message.type === 'complete' && message.taskId === taskId) message.data?.url ? finish(resolve, message.data) : finish(reject, new Error('Export completed without a video URL.'));
        };
        socket.onerror = () => { /* HTTP polling continues as fallback */ };
        socket.onclose = () => { /* HTTP polling continues as fallback */ };
      } catch {
        // HTTP polling continues as fallback
      }
    };
    void connect();
  });
}

export function readWorkspace(key = activeWorkspaceStorageKey) {
  try {
    const current = localStorage.getItem(key);
    if (current) return JSON.parse(current);
    if (key !== WORKSPACE_KEY) return {};
    const legacy = localStorage.getItem(LEGACY_WORKSPACE_KEY);
    if (!legacy) return {};
    localStorage.setItem(key, legacy);
    return JSON.parse(legacy);
  } catch { return {}; }
}

export async function runMagi2PipelineClip({
  engine = 'magi-2',
  prompt,
  firstFrame,
  lastFrame,
  referenceImages = [],
  referenceAudios = [],
  duration = 10,
  aspectRatio = '9:16',
  resolution = '720p',
  generateAudio = true,
  headers = { 'Content-Type': 'application/json' },
  signal,
  onProgress,
}) {
  const happy = isHappyWanVideoModel(engine);
  const name = videoEngineDisplayName(engine);
  const resolvedRes = happy ? sanitizeEngineResolution(engine, resolution) : String(resolution || '720p').toLowerCase() === '1080p' ? '1080p' : '720p';
  const resolvedAspect = happy && ['1:1', '4:3', '3:4'].includes(aspectRatio) ? aspectRatio : aspectRatio === '16:9' ? '16:9' : '9:16';
  const maxDur = happy ? 45 : resolvedRes === '1080p' ? 30 : 15;
  const clampedDur = Math.max(happy ? 1 : 4, Math.min(maxDur, Math.round(Number(duration) || 8)));
  const maxImgs = happy ? 50 : resolvedRes === '1080p' ? 10 : 9;
  const cleanRefs = Array.from(new Set((referenceImages || []).filter(Boolean)));
  const cleanAudios = Array.from(new Set((referenceAudios || []).filter(Boolean)));

  // Use multi_reference whenever side references (cast, location, product, or intermediate beat keyframes)
  // or reference audios are supplied so HappyWan (up to 50) & Magic (9-10) receive all visual continuity images.
  // Fall back to image_to_video (first_frame + optional last_frame) only when no side references/audios exist.
  const useKeyframePairMode = Boolean(firstFrame && cleanRefs.length === 0 && cleanAudios.length === 0);
  const allMultiImages = Array.from(new Set([firstFrame, ...cleanRefs, lastFrame].filter(Boolean))).slice(0, maxImgs);
  const mode = useKeyframePairMode
    ? 'image_to_video'
    : allMultiImages.length > 0
      ? 'multi_reference'
      : 'text_to_video';

  const magiPayload = {
    ...(happy ? { model: engine } : {}),
    prompt,
    mode,
    duration: clampedDur,
    resolution: resolvedRes,
    aspect_ratio: resolvedAspect,
    aspectRatio: resolvedAspect,
    generate_audio: Boolean(generateAudio),
    generateAudio: Boolean(generateAudio),
    creditReason: happy ? 'pipeline_c_happywan_generation' : 'studio_magi2_generation',
    projectId: 'z3d-style',
  };
  if (mode === 'image_to_video') {
    magiPayload.first_frame_image = firstFrame;
    if (lastFrame) magiPayload.last_frame_image = lastFrame;
  } else if (mode === 'multi_reference') {
    magiPayload.images = allMultiImages;
    if (cleanAudios.length > 0) magiPayload.audios = cleanAudios.slice(0, 3);
  }

  const submitRes = await fetch(getApiUrl(happy ? '/api/magi2/pipeline-c/generate' : '/api/magi2/generate'), {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify(magiPayload),
  });
  const submitData = await submitRes.json().catch(() => ({}));
  if (!submitRes.ok) {
    throw new Error(submitData.error || `${name} (${resolvedRes}) request failed.`);
  }

  let finalVideoUrl = submitData.videoUrl || submitData.url || '';
  const jobId = submitData.jobId || submitData.requestId || submitData.taskId;
  const creditCost = Number(submitData.creditCost) || (happy ? estimateHappyWanClip(engine, resolvedRes, clampedDur) : Math.ceil(clampedDur * (resolvedRes === '1080p' ? 18 : 6.5)));

  if (!finalVideoUrl && jobId) {
    const startTime = Date.now();
    // Magic 2 / HappyWan Prime 1080p renders legitimately run 20-30 minutes.
    const maxPollMs = 45 * 60 * 1000;
    const cancelOnAbort = () => {
      void fetch(getApiUrl(`/api/magi2/cancel/${encodeURIComponent(jobId)}`), {
        method: 'POST',
        headers,
      }).catch(() => {});
    };
    if (signal) {
      if (signal.aborted) {
        cancelOnAbort();
        throw new DOMException('Generation stopped by user.', 'AbortError');
      }
      signal.addEventListener('abort', cancelOnAbort, { once: true });
    }
    try {
      while (!finalVideoUrl && Date.now() - startTime < maxPollMs) {
        await new Promise((resolve, reject) => {
          const t = window.setTimeout(resolve, 4000);
          if (signal) {
            signal.addEventListener('abort', () => {
              window.clearTimeout(t);
              reject(new DOMException('Generation stopped by user.', 'AbortError'));
            }, { once: true });
          }
        });
        const elapsedSec = Math.round((Date.now() - startTime) / 1000);
        onProgress?.(`Rendering on ${name} (${resolvedRes} · ${elapsedSec}s)...`);
        const pollRes = await fetch(getApiUrl(`/api/magi2/status/${encodeURIComponent(jobId)}`), {
          headers,
          signal,
        });
        if (!pollRes.ok) continue;
        const pollData = await pollRes.json().catch(() => ({}));
        if (pollData.status === 'queued' && Number(pollData.queuePosition) > 0) {
          onProgress?.(`Queued (#${pollData.queuePosition}) on ${name} (${resolvedRes})...`);
        }
        if (pollData.status === 'completed') {
          finalVideoUrl = pollData.videoUrl || pollData.url || '';
          break;
        }
        if (pollData.status === 'failed' || pollData.status === 'canceled') {
          throw new Error(pollData.error || `${name} video generation failed.`);
        }
      }
    } finally {
      if (signal) signal.removeEventListener('abort', cancelOnAbort);
    }
  }

  if (!finalVideoUrl) {
    throw new Error(`${name} video generation timed out or returned no video URL.`);
  }
  return { videoUrl: finalVideoUrl, creditsCharged: creditCost, durationSec: clampedDur };
}

export async function runMayaPipelineClip({
  sceneId,
  prompt,
  firstFrame,
  lastFrame,
  referenceImages = [],
  duration = 10,
  aspectRatio = '9:16',
  resolution = '720p',
  headers = { 'Content-Type': 'application/json' },
  signal,
  onProgress,
}) {
  const resolvedRes = normalizeMayaResolution(resolution);
  const resLabel = videoResolutionDisplayLabel(resolvedRes);
  const resolvedAspect = ['9:16', '16:9', '1:1', '4:3', '3:4'].includes(aspectRatio) ? aspectRatio : '9:16';
  const clampedDur = Math.max(5, Math.min(15, Math.round(Number(duration) || 10)));
  const safeSceneId = String(sceneId || `maya_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 90);

  const hasKeyframes = Boolean(firstFrame);
  const remoteRefs = hasKeyframes
    ? []
    : Array.from(new Set((referenceImages || []).filter((u) => typeof u === 'string' && /^https:\/\//i.test(u)))).slice(0, 8);

  const cleanedPrompt = String(hasKeyframes
    ? String(prompt || '').replace(/\s*\(@image\d+\)/gi, '').replace(/@image\d+/gi, 'the reference image')
    : String(prompt || '').replace(/@image(\d+)/gi, 'reference image $1')
  ).trim().slice(0, 9500);

  const model = hasKeyframes ? VIVIX_MODEL_ID : VIVIX_AUTO_MODEL_ID;
  const payload = {
    sceneId: safeSceneId,
    model,
    prompt: cleanedPrompt || 'Cinematic realistic motion and natural lighting.',
    duration: clampedDur,
    aspectRatio: resolvedAspect,
    resolution: resolvedRes,
    ...(hasKeyframes
      ? {
          firstFrame,
          ...(lastFrame && lastFrame !== firstFrame ? { lastFrame } : {}),
        }
      : {
          referenceImages: remoteRefs,
        }),
  };

  const submitRes = await fetch(getApiUrl('/api/ugc/pipeline-c/maya/jobs'), {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify(payload),
  });
  const submitData = await submitRes.json().catch(() => ({}));
  if (!submitRes.ok) {
    throw new Error(submitData.error || `MAYA (${resLabel}) request failed.`);
  }

  let finalVideoUrl = submitData.url || submitData.videoUrl || '';
  const jobId = submitData.jobId;
  const creditCost = editorMayaCredits(resolvedRes, clampedDur, remoteRefs.length);

  if (!finalVideoUrl && jobId) {
    const startTime = Date.now();
    const maxPollMs = 25 * 60 * 1000;
    while (!finalVideoUrl && Date.now() - startTime < maxPollMs) {
      await new Promise((resolve, reject) => {
        const t = window.setTimeout(resolve, 4000);
        if (signal) {
          signal.addEventListener('abort', () => {
            window.clearTimeout(t);
            reject(new DOMException('Generation stopped by user.', 'AbortError'));
          }, { once: true });
        }
      });
      const elapsedSec = Math.round((Date.now() - startTime) / 1000);
      onProgress?.(`Rendering on MAYA (${resLabel} · ${elapsedSec}s)...`);
      const pollRes = await fetch(getApiUrl(`/api/ugc/pipeline-c/maya/jobs/${encodeURIComponent(jobId)}`), {
        headers,
        signal,
      });
      const pollData = await pollRes.json().catch(() => ({}));
      if (!pollRes.ok) {
        if (pollRes.status === 404 || pollRes.status === 401) {
          throw new Error(pollData.error || `MAYA (${resLabel}) job check failed.`);
        }
        continue;
      }
      if (pollData.status === 'completed' && pollData.url) {
        finalVideoUrl = pollData.url;
        break;
      }
      if (pollData.status === 'failed' || pollData.status === 'canceled') {
        throw new Error(pollData.error || `MAYA (${resLabel}) video generation failed.`);
      }
    }
  }

  if (!finalVideoUrl) {
    throw new Error(`MAYA (${resLabel}) video generation timed out.`);
  }
  return { videoUrl: finalVideoUrl, creditsCharged: creditCost, durationSec: clampedDur };
}

export async function runMusePipelineClip({
  prompt,
  referenceImages = [],
  referenceAudios = [],
  previousVideo = null,
  duration = 10,
  aspectRatio = '9:16',
  userId = null,
  headers = { 'Content-Type': 'application/json' },
  signal,
  onProgress,
}) {
  const clampedDur = Math.max(4, Math.min(30, Math.round(Number(duration) || 10)));
  const resolvedRatio = ['16:9', '9:16', '4:3', '3:4', '1:1', '21:9'].includes(aspectRatio) ? aspectRatio : '9:16';
  const cleanImages = Array.from(new Set((referenceImages || []).filter(Boolean))).slice(0, MUSE_REFERENCE_LIMITS.images);
  const cleanAudios = Array.from(new Set((referenceAudios || []).filter(Boolean))).slice(0, MUSE_REFERENCE_LIMITS.audios);
  const creditCost = calculateEngineCredits(MUSE_VIDEO_MODEL, { duration: clampedDur, resolution: '720p', marginPct: 20 });

  const payload = {
    prompt,
    duration: clampedDur,
    ratio: resolvedRatio,
    aspectRatio: resolvedRatio,
    resolution: '720p',
    folder: 'z3d-style',
    projectId: 'z3d-style',
    engineLabel: 'Muse',
    creditCost,
    ...(userId ? { userId } : {}),
    ...(cleanImages.length ? { referenceImages: cleanImages } : {}),
    ...(cleanAudios.length ? { referenceAudios: cleanAudios } : {}),
    ...(previousVideo ? { previousVideo } : {}),
  };

  const submitRes = await fetch(getApiUrl('/api/muse-video/generate'), {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify(payload),
  });
  const submitData = await submitRes.json().catch(() => ({}));
  if (!submitRes.ok || !submitData.jobId) {
    throw new Error(submitData.error || 'Muse 2 (720p) request failed.');
  }

  const jobId = submitData.jobId;
  let finalVideoUrl = submitData.videoUrl || submitData.url || '';
  const startTime = Date.now();
  const maxPollMs = 20 * 60 * 1000;

  while (!finalVideoUrl && Date.now() - startTime < maxPollMs) {
    await new Promise((resolve, reject) => {
      const t = window.setTimeout(resolve, 4000);
      if (signal) {
        signal.addEventListener('abort', () => {
          window.clearTimeout(t);
          reject(new DOMException('Generation stopped by user.', 'AbortError'));
        }, { once: true });
      }
    });
    const elapsedSec = Math.round((Date.now() - startTime) / 1000);
    onProgress?.(`Rendering on Muse 2 (720p · ${elapsedSec}s)...`);
    const pollRes = await fetch(getApiUrl(`/api/muse-video/status/${encodeURIComponent(jobId)}`), {
      headers,
      signal,
    });
    const pollData = await pollRes.json().catch(() => ({}));
    if (!pollRes.ok) {
      if (pollRes.status === 404 || pollRes.status === 401) {
        throw new Error(pollData.error || 'Muse 2 status check failed.');
      }
      continue;
    }
    if (pollData.status === 'completed' && (pollData.videoUrl || pollData.url)) {
      finalVideoUrl = pollData.videoUrl || pollData.url;
      break;
    }
    if (pollData.status === 'failed' || pollData.status === 'canceled') {
      throw new Error(pollData.error || 'Muse 2 video generation failed.');
    }
  }

  if (!finalVideoUrl) {
    throw new Error('Muse 2 video generation timed out or returned no video URL.');
  }
  return { videoUrl: finalVideoUrl, metaVideoId: jobId, creditsCharged: creditCost, durationSec: clampedDur };
}

function estimateHappyWanClip(model, resolution, seconds) {
  const quote = getCachedHappyWanCredits(model, resolution, seconds);
  return quote ? editorHappyWanCredits(quote) : defaultHappyWanClip(model, resolution, seconds);
}

export function videoRatePerSecondShorts(engine = MUSE_VIDEO_MODEL, resolution = '720p') {
  const resNorm = String(resolution || '720p').toLowerCase();
  if (isMuseEngine(engine)) {
    return calculateEngineCredits(MUSE_VIDEO_MODEL, { duration: 10, resolution: '720p', marginPct: 20 }) / 10;
  }
  if (isMayaEngine(engine)) {
    if (resNorm === '1440p' || resNorm === '2k') return 300 / 15;
    return editorMayaCredits(resNorm, 1);
  }
  if (isHappyWanVideoModel(engine)) return estimateHappyWanClip(engine, resolution, 15) / 15;
  return 8;
}

export function estimateProjectShortsCost({
  durationSec = 10,
  beatCount = 0,
  mode = 'auto',
  engine = MUSE_VIDEO_MODEL,
  resolution = '720p',
  templateId = null,
} = {}) {
  const safeDur = Math.max(4, Math.min(60, Number(durationSec) || 10));
  const resolvedBeats = beatCount > 0 ? beatCount : Math.max(1, Math.ceil(safeDur / 5));
  let videoCost = 0;
  if (isMuseEngine(engine)) {
    for (const seconds of plannedClipLengths(safeDur, engine, '720p')) {
      videoCost += calculateEngineCredits(MUSE_VIDEO_MODEL, { duration: Math.max(4, seconds), resolution: '720p', marginPct: 20 });
    }
  } else if (isMayaEngine(engine)) {
    const mayaRes = normalizeMayaResolution(resolution);
    for (const seconds of plannedClipLengths(safeDur, engine, resolution)) {
      videoCost += editorMayaCredits(mayaRes, Math.max(5, seconds));
    }
  } else if (isHappyWanVideoModel(engine)) {
    for (const seconds of plannedClipLengths(safeDur, engine, resolution)) {
      videoCost += estimateHappyWanClip(engine, resolution, seconds);
    }
  } else {
    const rate = videoRatePerSecondShorts(engine, resolution);
    videoCost = Math.ceil(safeDur * rate);
  }
  const usesKeyframes = usesSceneKeyframes(templateId, mode === 'agent');
  const lookImageCount = usesKeyframes ? resolvedBeats + 1 : 2;
  const planCost = mode === 'agent' || !templateId ? 2 : 1;
  return planCost + lookImageCount + videoCost;
}

export function estimateSingleBeatShortsCost({
  durationSec = 5,
  mode = 'auto',
  engine = MUSE_VIDEO_MODEL,
  resolution = '720p',
  templateId = null,
} = {}) {
  const safeDur = Math.max(3, Math.min(30, Number(durationSec) || 5));
  const usesKeyframes = usesSceneKeyframes(templateId, mode === 'agent');
  if (isMuseEngine(engine)) {
    return calculateEngineCredits(MUSE_VIDEO_MODEL, { duration: Math.max(4, Math.round(safeDur)), resolution: '720p', marginPct: 20 }) + (usesKeyframes ? 1 : 0);
  }
  if (isMayaEngine(engine)) {
    const mayaRes = normalizeMayaResolution(resolution);
    return editorMayaCredits(mayaRes, Math.max(5, Math.round(safeDur))) + (usesKeyframes ? 1 : 0);
  }
  if (isHappyWanVideoModel(engine)) return estimateHappyWanClip(engine, resolution, safeDur) + (usesKeyframes ? 1 : 0);
  const rate = videoRatePerSecondShorts(engine, resolution);
  return Math.ceil(safeDur * rate) + (usesKeyframes ? 1 : 0);
}

export const MAX_STORED_FILES_PER_BEAT = 5;

export function pruneBeatVersionFiles(beatVersions = {}) {
  if (!beatVersions || typeof beatVersions !== 'object') return {};
  const next = {};
  for (const [beatKey, list] of Object.entries(beatVersions)) {
    if (!Array.isArray(list)) continue;
    const total = list.length;
    next[beatKey] = list.map((ver, idx) => {
      const keepFiles = idx >= total - MAX_STORED_FILES_PER_BEAT;
      if (keepFiles) return ver;
      return {
        ...ver,
        videoUrl: null,
        keyframeUrl: null,
        filesPruned: true,
      };
    });
  }
  return next;
}

export function buildPipelineCProjectCheckpoint(source) {
  const prunedBeatVersions = pruneBeatVersionFiles(source.beatVersions || {});
  const prunedUrls = new Set();
  for (const list of Object.values(source.beatVersions || {})) {
    if (!Array.isArray(list) || list.length <= MAX_STORED_FILES_PER_BEAT) continue;
    for (const oldVer of list.slice(0, list.length - MAX_STORED_FILES_PER_BEAT)) {
      if (oldVer?.videoUrl) prunedUrls.add(oldVer.videoUrl);
      if (oldVer?.keyframeUrl) prunedUrls.add(oldVer.keyframeUrl);
    }
  }
  const durableAssets = (Array.isArray(source.assets) ? source.assets : [])
    .filter((asset) => asset?.storyId === source.activeStoryId && typeof asset.url === 'string' && /^https:\/\//i.test(asset.url) && !prunedUrls.has(asset.url));
  const reusableCharacters = (Array.isArray(source.reusableCharacters) ? source.reusableCharacters : [])
    .filter((item) => typeof item?.url === 'string' && /^https:\/\//i.test(item.url));
  const messages = (Array.isArray(source.messages) ? source.messages : [])
    .slice(-150)
    .map((msg) => ({
      id: msg.id,
      role: msg.role,
      text: msg.text || '',
      createdAt: msg.createdAt,
      attachments: Array.isArray(msg.attachments)
        ? msg.attachments.map((att) => ({
            id: att.id,
            kind: att.kind,
            name: att.name,
            durationSec: att.durationSec,
            url: typeof att.url === 'string' && /^https:\/\//i.test(att.url) ? att.url : undefined,
          }))
        : [],
      cards: Array.isArray(msg.cards) ? msg.cards : [],
    }));
  return {
    activeStoryId: source.activeStoryId,
    topic: source.topic,
    templateId: source.templateId,
    templateName: source.templateName,
    videoEngine: normalizeVideoEngine(source.videoEngine),
    studioMode: source.studioMode || (source.agentMode ? 'agent' : 'auto'),
    agentMode: Boolean(source.agentMode),
    agentBrief: source.agentBrief || null,
    agentTrace: Array.isArray(source.agentTrace) ? source.agentTrace : [],
    plannerModel: source.plannerModel,
    planTokenUsage: source.planTokenUsage,
    planCostBreakdown: source.planCostBreakdown,
    status: source.status,
    pipelineStage: source.pipelineStage,
    plan: source.plan,
    storyArc: source.storyArc,
    script: source.script,
    beats: source.beats,
    characters: source.characters,
    locationBible: source.locationBible,
    durations: source.durations,
    totalDuration: source.totalDuration,
    resolution: source.resolution,
    aspectRatio: source.aspectRatio,
    voice: source.voice,
    voiceEnabled: source.voiceEnabled,
    voiceMode: source.voiceMode,
    soundEffectsEnabled: source.soundEffectsEnabled,
    continuityLocked: source.continuityLocked,
    sceneEdits: source.sceneEdits,
    manualDraft: source.manualDraft,
    pendingProduction: source.pendingProduction,
    voiceReferenceUrl: source.voiceReferenceUrl,
    voiceReferenceFileName: source.voiceReferenceFileName,
    audioRoleOverride: source.audioRoleOverride || null,
    versionBranchParent: source.versionBranchParent || null,
    messages,
    beatVersions: prunedBeatVersions,
    videoVersions: Array.isArray(source.videoVersions) ? source.videoVersions.slice(-50) : [],
    activeVideoVersion: source.activeVideoVersion || null,
    queuedEdits: Array.isArray(source.queuedEdits) ? source.queuedEdits.slice(0, 20) : [],
    history: Array.isArray(source.history) ? source.history.slice(-100) : [],
    reusableCharacters,
    assets: durableAssets,
    clientUpdatedAt: source.clientUpdatedAt || Date.now(),
  };
}

