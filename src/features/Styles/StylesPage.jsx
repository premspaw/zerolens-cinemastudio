import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Clock, Download, Film, FolderOpen, ImagePlus, Loader2, Maximize2, MessageSquare, Pause, Play, Plus, RotateCcw, RotateCw, Square, Trash2, X } from 'lucide-react';
import {
  Icon3DClapper,
  Icon3DFlame,
  Icon3DMute,
  Icon3DPlay,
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
import { supabase } from '../../lib/supabase';

const WORKSPACE_KEY = 'zerolens.pipeline-c.z3d.workspace.v1';
const LEGACY_WORKSPACE_KEY = 'zerolens.styles.z3d.shared-workspace.v1';
let activeWorkspaceStorageKey = WORKSPACE_KEY;
const TEMPLATE_SELECTION_KEY = 'zerolens.pipeline-c.selected-template.v1';
const AUTO_MODE_KEY = 'zerolens.pipeline-c.auto-mode.v1';
const FILTERS = ['All assets', 'Images', 'Videos', 'Audio'];
const isLiveActionTemplate = (templateId) => templateId === 'microDrama' || templateId === 'productAd';
const computeStoryVoiceSeed = (storyId = '', voiceId = 'GEMINI-KORE') => {
  const input = `${storyId || 'story'}:${voiceId || 'GEMINI-KORE'}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (Math.abs(hash) % 2000000000) + 100000;
};
// Maps every UI voice option to Google's official Gemini prebuilt voice model name
// so Omni Flash & Argon never confuse human UI aliases (e.g. "Arjun", "Kavya", "Prabhat") with story characters.
const GOOGLE_PREBUILT_VOICE_BY_ID = {
  'EN-IN': 'Kore', 'IN-SLANG': 'Kore', 'IN-NEERJA': 'Aoede', 'IN-KAVYA': 'Leda',
  'IN-ARJUN': 'Orus', 'IN-VIHAAN-EN': 'Fenrir', 'IN-MAYA': 'Zephyr', 'IN-ROHIT': 'Puck',
  'TE-MOHAN': 'Orus', 'TE-SHRUTI': 'Kore', 'TE-CHAITANYA': 'Puck', 'TE-BHAVANA': 'Aoede',
  'TE-SURYA': 'Fenrir', 'TE-ANANYA': 'Leda', 'TE-KARTHIK': 'Charon', 'TE-DEEPTHI': 'Zephyr',
  'HI-VIHAAN': 'Orus', 'HI-ANANYA': 'Aoede', 'IN-HINGLISH': 'Puck', 'HI-MADHUR': 'Fenrir',
  'HI-SWARA': 'Leda', 'HI-ROSHAN': 'Charon', 'HI-PRIYA': 'Zephyr',
  'KN-KIRAN': 'Orus', 'KN-DIVYA': 'Kore', 'IN-SOUTH': 'Charon', 'KN-CHETAN': 'Puck',
  'KN-SAHANA': 'Aoede', 'KN-RAKESH': 'Fenrir',
  'TA-VALLUVAR': 'Orus', 'TA-PALLAVI': 'Aoede', 'TA-KARTHIK': 'Fenrir', 'TA-MEERA': 'Leda',
  'TA-SURYA': 'Puck', 'TA-ANITHA': 'Zephyr',
  'ML-MIDHUN': 'Orus', 'ML-SOBHANA': 'Aoede', 'ML-RAHUL': 'Fenrir', 'ML-ANJALI': 'Kore', 'ML-ARUN': 'Puck',
  'EN-US': 'Puck', 'GLOBAL-STUDIO': 'Zephyr', 'US-SLANG': 'Puck', 'US-JENNY': 'Aoede',
  'US-GUY': 'Fenrir', 'US-ERIC': 'Orus', 'US-LEDA': 'Leda', 'US-DESPINA': 'Despina',
  'US-ALGIEBA': 'Algieba', 'US-CALLIRRHOE': 'Callirrhoe',
  'UK-SLANG': 'Charon', 'UK-FEMALE': 'Aoede', 'UK-ARTHUR': 'Orus', 'UK-LIBBY': 'Kore',
  'UK-GEORGE': 'Puck', 'UK-BEATRICE': 'Zephyr',
  'ES-MATEO': 'Orus', 'ES-SOFIA': 'Aoede', 'ES-ALVARO': 'Puck', 'ES-ELVIRA': 'Zephyr',
  'FR-HENRI': 'Orus', 'FR-DENISE': 'Aoede', 'FR-ALAIN': 'Fenrir', 'FR-BRIGITTE': 'Kore',
  'DE-CONRAD': 'Orus', 'DE-KATJA': 'Kore', 'DE-KILLIAN': 'Fenrir', 'DE-BERNA': 'Aoede',
};
const resolveGooglePrebuiltVoice = (voiceId = 'GEMINI-KORE') => {
  const key = String(voiceId || 'GEMINI-KORE').trim().toUpperCase();
  if (GOOGLE_PREBUILT_VOICE_BY_ID[key]) return GOOGLE_PREBUILT_VOICE_BY_ID[key];
  if (key.startsWith('GEMINI-')) {
    const raw = key.slice('GEMINI-'.length);
    return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
  }
  return 'Kore';
};
const userFacingAssetBadge = (badge = '') => {
  const value = String(badge).toLowerCase();
  if (value.includes('final cut')) return 'Final video';
  if (value.includes('continuity frame')) return 'Scene continuation';
  if (value.includes('location reference')) return 'Place guide';
  if (value.includes('character sheet')) return 'Cast guide';
  if (value.includes('keyframe')) return 'Scene image';
  if (value.includes('nano banana') || value === 'nano banana') return 'Visual guide';
  if (value.includes('omni flash') || value.includes('omni audio')) return 'Video with sound';
  if (value === 'uploaded') return 'Uploaded';
  if (value.startsWith('saved')) return 'Saved';
  return badge || 'Asset';
};
const userFacingStoryError = (message) => /r2|cloudflare|bucket|s3|endpoint|http \d+|api server|vertex ai|gemini|nano banana|omni flash|ffmpeg/i.test(String(message || ''))
  ? 'Could not save or open this story. Check your connection and retry.'
  : message || 'Could not save or open this story. Please retry.';
const TEMPLATES = [
  { id: 'zack3d', name: 'Zack D 3D', subtitle: 'Curiosity-led 3D explainer', icon: <Icon3DSparkles className="w-4 h-4" />, settings: { storyForm: 'visual question, cause and effect, result', visualStyle: 'expressive stylized 3D, tactile clay/plastic, warm key light, contrasting rim light, macro depth of field', continuity: 'stable character proportions, materials, props, lighting and miniature world' } },
  { id: 'microDrama', name: 'Micro Drama', subtitle: 'Character-driven short story', icon: <Icon3DClapper className="w-4 h-4" />, settings: { storyForm: 'character want, behavior-driven obstacle, rising stakes, turning point, visible consequence', visualStyle: 'grounded photoreal cinematic performance, natural human skin tone and fine skin texture, motivated photographic lighting, no glossy or airbrushed look', performance: 'specific facial expression, gaze, posture and gesture matched to each dialogue line; restrained natural acting and evolving reactions', continuity: 'stable face, anatomy, hands, wardrobe, props, location geography, lighting and screen direction; no morphing, flicker, duplicate limbs or unmotivated cuts' } },
  { id: 'productAd', name: 'Product Ad', subtitle: 'Character-led cinematic product spot', icon: <Icon3DFlame className="w-4 h-4" />, settings: { storyForm: 'audience-relevant question or pain-point hook, character-led product use, visible benefit or demonstration, truthful payoff, concise brand/offer/CTA when supplied', visualStyle: 'cinematic photoreal product commercial with natural human skin tone and texture, tactile product detail, motivated photographic lighting, premium but believable finish', performance: 'characters behave naturally in a specific use situation; dialogue is conversational, benefit-led and never an invented testimonial', camera: 'cinematic vertical commercial coverage with product reveal, motivated over-the-shoulder or POV use, tactile product inserts, human reaction shots and composed hero shot', continuity: 'preserve exact product shape, packaging, label, colors, logo, character identity, wardrobe, location and product handling across every shot' } },
];

const beatDurationsFor = (seconds) => {
  const total = Math.max(3, Math.min(55, Number(seconds) || 10));
  const count = Math.min(20, Math.max(1, Math.floor(total / 3)));
  const base = Math.floor(total / count);
  const remainder = total % count;
  return Array.from({ length: count }, (_, index) => base + (index < remainder ? 1 : 0));
};
const isValidBeatSchedule = (durations, total) => Array.isArray(durations)
  && durations.length >= 1
  && durations.length <= 20
  && durations.every((value) => Number.isFinite(Number(value)) && Number(value) >= 3 && Number(value) <= 15)
  && Math.abs(durations.reduce((sum, value) => sum + Number(value), 0) - Number(total)) <= 0.01;
const timedDurationsFromPlan = (plan) => {
  const beats = Array.isArray(plan?.beats) && plan.beats.length ? plan.beats : Array.isArray(plan?.scenes) ? plan.scenes : [];
  if (!beats.length) return [];
  return beats.map((beat) => {
    const localDuration = Number(beat.endSec) - Number(beat.startSec);
    const globalDuration = Number(beat.globalEndSec) - Number(beat.globalStartSec);
    return localDuration > 0 ? localDuration : globalDuration > 0 ? globalDuration : Number(beat.sourceDuration || beat.duration);
  });
};
const formatClock = (seconds) => `${Math.floor((Number(seconds) || 0) / 60)}:${String(Math.floor((Number(seconds) || 0) % 60)).padStart(2, '0')}`;
const formatSavedStoryDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Saved story' : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
};
const savedStoryStatusLabel = (status) => {
  if (status === 'complete' || status === 'completed') return 'Ready';
  if (status === 'error' || status === 'interrupted') return 'Needs attention';
  if (status === 'draft' || !status) return 'Draft';
  return 'In progress';
};
const fileAsDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error('Could not read the selected image.'));
  reader.readAsDataURL(file);
});

async function planStory(topic, duration, durations, templateId, options = {}) {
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
  const payload = JSON.stringify({ input: topic, duration, beatDurations: durations, templateId, templateSettings: options.templateSettings, userOverrides: options.userOverrides || {}, inputType: options.inputType || 'topic_or_brief', language: options.language || 'en', aspectRatio: options.aspectRatio || '9:16', references: options.references || [], voice: options.voice, voiceEnabled: options.voiceEnabled, soundEffectsEnabled: options.soundEffectsEnabled });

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
  if (!plan || !Array.isArray(plan.scenes) || plan.scenes.length !== durations.length || (options.voiceEnabled !== false && !plan.scenes.some((scene) => scene.narration || scene.dialogue))) throw new Error('The story plan was incomplete. Please retry.');
  return { plan, modelUsed: data.modelUsed || 'gemini-4-argon', tokenUsage: data.tokenUsage || null, costBreakdown: data.costBreakdown || null };
}
function waitForExport(taskId, onProgress, signal) {
  return new Promise((resolve, reject) => {
    let socket;
    let settled = false;
    let timeout;
    const onAbort = () => finish(reject, new DOMException('Generation stopped by user.', 'AbortError'));
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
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
    const connect = async () => {
      try {
        const { data: { session } = {} } = await supabase.auth.getSession();
        if (!session?.access_token) throw new Error('Sign in again to assemble the final video.');
        socket = new WebSocket(getWsUrl());
        socket.onopen = () => socket.send(JSON.stringify({ type: 'authenticate', token: session.access_token }));
        socket.onmessage = (event) => {
          const message = JSON.parse(event.data);
          if (message.type === 'connected') socket.send(JSON.stringify({ type: 'subscribe', taskId }));
          if (message.type === 'progress' && message.taskId === taskId) { onProgress?.(message.message); if (message.step === 0) finish(reject, new Error(message.message.replace(/^Export Failed:\s*/i, ''))); }
          if (message.type === 'complete' && message.taskId === taskId) message.data?.url ? finish(resolve, message.data) : finish(reject, new Error('Export completed without a video URL.'));
        };
        socket.onerror = () => finish(reject, new Error('Lost connection to the export service.'));
        socket.onclose = () => { if (!settled) finish(reject, new Error('Export status connection closed unexpectedly.')); };
      } catch (error) {
        finish(reject, error);
      }
    };
    void connect();
  });
}

function readWorkspace(key = activeWorkspaceStorageKey) {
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

function buildPipelineCProjectCheckpoint(source) {
  const durableAssets = (Array.isArray(source.assets) ? source.assets : [])
    .filter((asset) => asset?.storyId === source.activeStoryId && typeof asset.url === 'string' && /^https:\/\//i.test(asset.url));
  const reusableCharacters = (Array.isArray(source.reusableCharacters) ? source.reusableCharacters : [])
    .filter((item) => typeof item?.url === 'string' && /^https:\/\//i.test(item.url));
  return {
    activeStoryId: source.activeStoryId,
    topic: source.topic,
    templateId: source.templateId,
    templateName: source.templateName,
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
    voice: source.voice,
    voiceEnabled: source.voiceEnabled,
    soundEffectsEnabled: source.soundEffectsEnabled,
    continuityLocked: source.continuityLocked,
    sceneEdits: source.sceneEdits,
    manualDraft: source.manualDraft,
    pendingProduction: source.pendingProduction,
    voiceReferenceUrl: source.voiceReferenceUrl,
    voiceReferenceFileName: source.voiceReferenceFileName,
    history: Array.isArray(source.history) ? source.history.slice(-100) : [],
    reusableCharacters,
    assets: durableAssets,
    clientUpdatedAt: source.clientUpdatedAt || Date.now(),
  };
}

export default function StylesPage({ layoutMode = 'styles' } = {}) {
  const [workspace, setWorkspace] = useState({});
  const [selectedTemplate, setSelectedTemplate] = useState(() => localStorage.getItem(TEMPLATE_SELECTION_KEY) || workspace.templateId || 'zack3d');
  const [autoMode, setAutoMode] = useState(() => localStorage.getItem(AUTO_MODE_KEY) !== 'false');
  const [filter, setFilter] = useState('All assets');
  const [selected, setSelected] = useState(null);
  const [duration, setDuration] = useState(workspace.duration || '10 sec');
  const [videoResolution, setVideoResolution] = useState(workspace.resolution || '720p');
  const [videoAspectRatio, setVideoAspectRatio] = useState(workspace.aspectRatio || '9:16');
  const [prompt, setPrompt] = useState('');
  const [z3dInput, setZ3dInput] = useState('');
  const [manualScriptOpen, setManualScriptOpen] = useState(false);
  const [manualScriptText, setManualScriptText] = useState('');
  const [manualScriptFileName, setManualScriptFileName] = useState('');
  const [z3dVoiceoverFile, setZ3dVoiceoverFile] = useState(null);
  const [z3dVoiceoverName, setZ3dVoiceoverName] = useState(null);
  const [z3dVoiceoverUrl, setZ3dVoiceoverUrl] = useState(null);
  const [z3dVoiceoverDuration, setZ3dVoiceoverDuration] = useState(0);
  const [z3dVoiceoverPlaying, setZ3dVoiceoverPlaying] = useState(false);
  const [productPhotoFile, setProductPhotoFile] = useState(null);
  const [productPhotoName, setProductPhotoName] = useState(null);
  const [productPhotoUrl, setProductPhotoUrl] = useState(null);
  const [soundEffectsEnabled, setSoundEffectsEnabled] = useState(true);
  const [boardTab, setBoardTab] = useState('Workflow');
  const [recreatingBeatId, setRecreatingBeatId] = useState(null);
  const [pendingRecreateBeat, setPendingRecreateBeat] = useState(null);
  const [recreateInstructions, setRecreateInstructions] = useState('');
  const [manualReferenceKind, setManualReferenceKind] = useState(selectedTemplate === 'productAd' ? 'product' : 'character');
  const [manualReferenceTarget, setManualReferenceTarget] = useState('auto');
  const [error, setError] = useState('');
  const [activePopover, setActivePopover] = useState(null);
  const [z3dEngine, setZ3dEngine] = useState('gemini');
  const [z3dVoice, setZ3dVoice] = useState('GEMINI-KORE');
  const [z3dVoiceEnabled, setZ3dVoiceEnabled] = useState(true);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [previewTime, setPreviewTime] = useState(0);
  const [previewDuration, setPreviewDuration] = useState(0);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [showCCStudio, setShowCCStudio] = useState(false);
  const [captionStyleId, setCaptionStyleId] = useState('hormozi');
  const [ccPaletteId, setCcPaletteId] = useState('editorial_warm');
  const [hideCaptions, setHideCaptions] = useState(false);
  const [captionPosition, setCaptionPosition] = useState('bottom');
  const [captionYPercent, setCaptionYPercent] = useState(76);
  const [captionSizeScale, setCaptionSizeScale] = useState(1.0);
  const [showTranscriptPasteBox, setShowTranscriptPasteBox] = useState(false);
  const [customTranscriptInput, setCustomTranscriptInput] = useState('');
  const [customWords, setCustomWords] = useState(null);
  const [transcribedWordsByUrl, setTranscribedWordsByUrl] = useState({});
  const [transcribingVideoUrl, setTranscribingVideoUrl] = useState('');
  const transcribedWordsRef = useRef({});
  const transcribingUrlsRef = useRef(new Set());
  const [persistedAssets, setPersistedAssets] = useState([]);
  const [savedStories, setSavedStories] = useState([]);
  const [savedStoriesLoading, setSavedStoriesLoading] = useState(false);
  const [savedStoriesError, setSavedStoriesError] = useState('');
  const [savedStoriesMenuOpen, setSavedStoriesMenuOpen] = useState(false);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [ratioMenuOpen, setRatioMenuOpen] = useState(false);
  const [resMenuOpen, setResMenuOpen] = useState(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const templateMenuRef = useRef(null);
  const [startingNewStory, setStartingNewStory] = useState(false);

  useEffect(() => {
    if (!templateMenuOpen) return undefined;
    const handleOutside = (event) => {
      if (templateMenuRef.current && !templateMenuRef.current.contains(event.target)) {
        setTemplateMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [templateMenuOpen]);

  useEffect(() => {
    if (!ratioMenuOpen && !resMenuOpen) return undefined;
    const handleOutside = (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (ratioMenuOpen && !target?.closest('[data-dropup-menu="ratio"]')) setRatioMenuOpen(false);
      if (resMenuOpen && !target?.closest('[data-dropup-menu="res"]')) setResMenuOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [ratioMenuOpen, resMenuOpen]);
  const [openingStoryId, setOpeningStoryId] = useState('');
  const [deletingStoryId, setDeletingStoryId] = useState('');
  const [storageUserId, setStorageUserId] = useState(null);
  const [r2SyncStatus, setR2SyncStatus] = useState('idle');
  const [r2SyncError, setR2SyncError] = useState('');
  const [r2SyncRetry, setR2SyncRetry] = useState(0);
  const [recreatingCharacterId, setRecreatingCharacterId] = useState(null);
  const [recreatingLocationId, setRecreatingLocationId] = useState(null);
  const [isUploadingReference, setIsUploadingReference] = useState(false);
  const busyRef = useRef(false);
  const productionAbortRef = useRef(null);
  const stopRequestedRef = useRef(false);
  const runProductionRef = useRef(null);
  const previewVideoRef = useRef(null);
  const audioFileInputRef = useRef(null);
  const productPhotoInputRef = useRef(null);
  const audioPreviewAudioRef = useRef(null);
  const savedStoriesMenuRef = useRef(null);
  const voiceoverObjectUrlRef = useRef(null);
  const productPhotoObjectUrlRef = useRef(null);
  const projectSaveQueueRef = useRef(Promise.resolve());
  const lastSavedProjectRef = useRef('');
  const lastFailedProjectRef = useRef('');
  const embedded = layoutMode === 'template-studio';
  const allWorkspaceAssets = useMemo(() => (Array.isArray(workspace.assets) ? workspace.assets : []), [workspace.assets]);
  const assets = workspace.activeStoryId
    ? allWorkspaceAssets.filter((asset) => asset.storyId === workspace.activeStoryId)
    : allWorkspaceAssets;
  const galleryAssets = useMemo(() => {
    const merged = [...allWorkspaceAssets, ...persistedAssets];
    const seen = new Set();
    return merged.filter((asset) => asset?.url && !seen.has(asset.url) && seen.add(asset.url));
  }, [allWorkspaceAssets, persistedAssets]);
  const visibleAssets = useMemo(() => filter === 'All assets' ? galleryAssets : galleryAssets.filter((asset) => asset.kind === filter), [galleryAssets, filter]);
  const beats = Array.isArray(workspace.beats) ? workspace.beats : [];
  const characters = Array.isArray(workspace.characters) ? workspace.characters : [];
  const continuityLocked = workspace.continuityLocked !== false;
  const busy = ['planning', 'beats', 'character', 'keyframes', 'motion', 'voice'].includes(workspace.status);
  const activePreviewItem = selected || assets.find((asset) => asset.kind === 'Videos' && String(asset.badge || '').startsWith('FINAL CUT')) || assets.find((asset) => asset.kind === 'Videos') || assets.find((asset) => asset.kind === 'Images');

  useEffect(() => {
    if (!isPreviewPlaying) return undefined;
    let rafId = 0;
    const syncTime = () => {
      const video = previewVideoRef.current;
      if (video && !video.paused) {
        setPreviewTime(video.currentTime);
      }
      rafId = window.requestAnimationFrame(syncTime);
    };
    rafId = window.requestAnimationFrame(syncTime);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPreviewPlaying]);

  const hasCustomWords = Array.isArray(customWords) && customWords.length > 0;
  const activeVideoUrl = activePreviewItem?.kind === 'Videos' ? activePreviewItem.url : '';
  const activeVideoDuration = Number(activePreviewItem?.duration) || 15;

  useEffect(() => {
    if (!activeVideoUrl || !/^https:\/\//i.test(activeVideoUrl)) return undefined;
    if (hasCustomWords) return undefined;
    if (transcribedWordsRef.current[activeVideoUrl] || transcribingUrlsRef.current.has(activeVideoUrl)) return undefined;
    transcribingUrlsRef.current.add(activeVideoUrl);
    setTranscribingVideoUrl(activeVideoUrl);
    let cancelled = false;
    (async () => {
      try {
        const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
        const response = await fetch(getApiUrl('/api/ugc/pipeline-c/transcribe-video'), {
          method: 'POST',
          headers,
          body: JSON.stringify({
            videoUrl: activeVideoUrl,
            durationSec: activeVideoDuration,
            scriptHint: workspace.script || activePreviewItem?.prompt || '',
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (!cancelled && response.ok && Array.isArray(data.words) && data.words.length > 0) {
          transcribedWordsRef.current[activeVideoUrl] = data.words;
          setTranscribedWordsByUrl((prev) => ({ ...prev, [activeVideoUrl]: data.words }));
        }
      } catch (_) {
        // Fallback beat timings remain active if transcription fails.
      } finally {
        transcribingUrlsRef.current.delete(activeVideoUrl);
        setTranscribingVideoUrl((prev) => (prev === activeVideoUrl ? '' : prev));
      }
    })();
    return () => { cancelled = true; };
  }, [activeVideoUrl, activeVideoDuration, hasCustomWords, workspace.script, activePreviewItem?.prompt]);

  const aiStudioCaptionWords = useMemo(() => {
    if (Array.isArray(customWords) && customWords.length > 0) return customWords;
    if (activeVideoUrl && Array.isArray(transcribedWordsByUrl[activeVideoUrl]) && transcribedWordsByUrl[activeVideoUrl].length > 0) {
      return transcribedWordsByUrl[activeVideoUrl];
    }
    if (activeVideoUrl && transcribingVideoUrl === activeVideoUrl) {
      return [];
    }
    const words = [];
    let cursorSec = 0;
    const pushTimedPhrase = (phrase, startSec, endSec) => {
      const tokens = String(phrase || '').trim().split(/\s+/).filter(Boolean);
      if (!tokens.length) return;
      const span = Math.max(0.25, endSec - startSec);
      const step = span / tokens.length;
      tokens.forEach((token, idx) => {
        words.push({
          text: token,
          start: +(startSec + idx * step).toFixed(3),
          end: +(startSec + (idx + 1) * step).toFixed(3),
        });
      });
    };
    const allBeats = Array.isArray(workspace.beats) ? workspace.beats : [];
    const isSingleClip = activePreviewItem?.kind === 'Videos' && !activePreviewItem.finalCut && (Array.isArray(activePreviewItem.beatIds) || activePreviewItem.beatId != null);
    const clipBeatIds = isSingleClip ? new Set((activePreviewItem.beatIds || [activePreviewItem.beatId]).map(String)) : null;
    const beatList = clipBeatIds ? allBeats.filter((beat) => clipBeatIds.has(String(beat.id))) : allBeats;
    if (beatList.length > 0) {
      for (const beat of beatList) {
        const beatDur = Math.max(1, Number(beat.duration || beat.sourceDuration) || 3);
        const spokenLines = Array.isArray(beat.spokenLines) ? beat.spokenLines.filter((l) => String(l?.text || '').trim()) : [];
        if (spokenLines.length > 0) {
          for (const line of spokenLines) {
            const rawStart = Number(line.startSec);
            const rawEnd = Number(line.endSec);
            const looksGlobal = !isSingleClip && Number.isFinite(rawStart) && (rawStart >= beatDur || (cursorSec > 0 && rawStart >= cursorSec - 0.1));
            const start = looksGlobal ? Math.max(0, rawStart) : cursorSec + (Number.isFinite(rawStart) ? Math.max(0, rawStart) : 0);
            const end = looksGlobal
              ? (Number.isFinite(rawEnd) && rawEnd > start ? rawEnd : start + beatDur / spokenLines.length)
              : cursorSec + (Number.isFinite(rawEnd) && rawEnd > (Number.isFinite(rawStart) ? rawStart : 0) ? Math.min(beatDur, rawEnd) : beatDur);
            pushTimedPhrase(line.text, start, end);
          }
        } else {
          const fallbackText = String(beat.narration || beat.dialogue || '').trim();
          if (fallbackText) pushTimedPhrase(fallbackText, cursorSec, cursorSec + beatDur);
        }
        cursorSec += beatDur;
      }
    }
    if (!words.length && workspace.script) {
      const totalDur = Math.max(3, Number(previewDuration) || Number(workspace.totalDuration) || parseInt(duration, 10) || 10);
      pushTimedPhrase(workspace.script, 0, totalDur);
    }
    return words;
  }, [customWords, activePreviewItem, activeVideoUrl, transcribingVideoUrl, transcribedWordsByUrl, workspace.beats, workspace.script, workspace.totalDuration, previewDuration, duration]);
  const ccStudioAdapter = useMemo(() => ({
    showCCStudio,
    setShowCCStudio,
    captionStyleId,
    setCaptionStyleId,
    palette: { id: ccPaletteId },
    setPaletteChoice: setCcPaletteId,
    hideCaptions,
    setHideCaptions,
    captionPosition,
    setCaptionPosition,
    captionYPercent,
    setCaptionYPercent,
    setCaptionYOffset: () => {},
    captionSizeScale,
    setCaptionSizeScale,
    showTranscriptPasteBox,
    setShowTranscriptPasteBox,
    customTranscriptInput,
    setCustomTranscriptInput,
    customWords,
    setCustomWords,
    duration: Math.max(3, Number(previewDuration) || Number(workspace.totalDuration) || parseInt(duration, 10) || 10),
  }), [showCCStudio, captionStyleId, ccPaletteId, hideCaptions, captionPosition, captionYPercent, captionSizeScale, showTranscriptPasteBox, customTranscriptInput, customWords, previewDuration, workspace.totalDuration, duration]);

  const updateWorkspace = useCallback((patch) => {
    const next = { ...readWorkspace(), ...patch, clientUpdatedAt: Date.now() };
    localStorage.setItem(activeWorkspaceStorageKey, JSON.stringify(next));
    setWorkspace(next);
  }, []);

  const getAuthHeaders = async (headers = {}) => {
    const { data: { session } = {} } = await supabase.auth.getSession();
    if (!session?.access_token || !session.user?.id) throw new Error('Sign in again to save Pipeline C work.');
    return { ...headers, Authorization: `Bearer ${session.access_token}` };
  };

  useEffect(() => {
    let disposed = false;
    let currentUserId = null;
    const restoreUserWorkspace = async (session) => {
      const userId = session?.user?.id || null;
      if (userId === currentUserId) return;
      currentUserId = userId;
      if (!userId) {
        activeWorkspaceStorageKey = WORKSPACE_KEY;
        setStorageUserId(null);
        setPersistedAssets([]);
        setWorkspace({});
        setR2SyncStatus('idle');
        return;
      }

      const storageKey = `${WORKSPACE_KEY}:${userId}`;
      activeWorkspaceStorageKey = storageKey;
      lastSavedProjectRef.current = '';
      lastFailedProjectRef.current = '';
      setStorageUserId(userId);
      setWorkspace({});
      setPersistedAssets([]);
      setR2SyncStatus('idle');
      setR2SyncError('');
      const local = readWorkspace(storageKey);
      let remote = null;
      try {
        const response = await fetch(getApiUrl('/api/ugc/pipeline-c/project/latest'), {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (response.ok) remote = (await response.json()).project || null;
        else if (response.status !== 404 && response.status !== 503) {
          const errBody = await response.json().catch(() => null);
          throw new Error(errBody?.error ? `R2 restore returned HTTP ${response.status}: ${errBody.error}` : `R2 restore returned HTTP ${response.status}.`);
        }
      } catch (restoreError) {
        console.warn('[Pipeline C] R2 workspace restore failed:', restoreError.message);
      }
      if (disposed || currentUserId !== userId) return;
      const preferLocal = local.activeStoryId && Number(local.clientUpdatedAt || 0) > Number(remote?.clientUpdatedAt || 0);
      const restored = preferLocal ? local : remote || local;
      if (restored?.activeStoryId) localStorage.setItem(storageKey, JSON.stringify(restored));
      else localStorage.removeItem(storageKey);
      setWorkspace(restored || {});
      setSelectedTemplate(restored?.templateId || localStorage.getItem(TEMPLATE_SELECTION_KEY) || 'zack3d');
      if (restored?.totalDuration) setDuration(`${restored.totalDuration} sec`);
      if (restored?.resolution) setVideoResolution(restored.resolution);
      if (restored?.aspectRatio) setVideoAspectRatio(restored.aspectRatio);
      if (restored?.voice) setZ3dVoice(restored.voice);
      setZ3dVoiceEnabled(restored?.voiceEnabled !== false);
      if (restored?.soundEffectsEnabled !== undefined) setSoundEffectsEnabled(restored.soundEffectsEnabled !== false);
      setR2SyncStatus(remote ? 'saved' : 'idle');
    };

    const { data: { subscription } = {} } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => { void restoreUserWorkspace(session); }, 0);
    });
    void supabase.auth.getSession().then(({ data: { session } = {} }) => restoreUserWorkspace(session));
    return () => { disposed = true; subscription?.unsubscribe(); };
  }, []);

  const uploadReferenceImage = async (file, options = {}) => {
    const fileType = String(file?.type || '').toLowerCase();
    const isAudioByExt = /\.(mp3|wav|m4a|aac|ogg|flac|opus)$/i.test(String(file?.name || ''));
    const isVideoForVoice = options.assetRole === 'voice-reference' && (fileType.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv)$/i.test(String(file?.name || '')));
    const type = (fileType.startsWith('audio/') || isAudioByExt) ? 'audio' : isVideoForVoice ? 'video' : fileType.startsWith('image/') ? 'image' : null;
    if (!type) throw new Error('Choose an image or audio reference.');
    if (file.size > (type === 'video' ? 80 : type === 'audio' ? 20 : 18) * 1024 * 1024) throw new Error(type === 'video' ? 'Voice reference video must be 80 MB or smaller.' : type === 'audio' ? 'Voice reference audio must be 20 MB or smaller.' : 'Reference images must be 18 MB or smaller.');
    const image = await fileAsDataUrl(file);
    const extension = String(file.name || '').match(/\.([a-z0-9]{1,10})$/i)?.[1]?.toLowerCase() || (type === 'video' ? 'mp4' : type === 'audio' ? 'mp3' : 'png');
    const storageFilename = `pipeline-c-${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
    const { data: { session } = {} } = await supabase.auth.getSession();
    if (!session?.access_token || !session.user?.id) throw new Error('Sign in again to upload a reference.');
    const response = await fetch(getApiUrl('/api/upload-asset'), {
      method: 'POST',
      headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ image, type, filename: storageFilename, folder: 'reference', userId: session.user.id, projectId: 'z3d-style', pipeline: 'pipeline-c', storyId: options.storyId || readWorkspace().activeStoryId, assetRole: options.assetRole || (type === 'audio' || isVideoForVoice ? 'voice-reference' : 'reference-upload'), assetTitle: options.assetTitle || file.name, referenceType: options.referenceType, referenceTarget: options.referenceTarget, characterId: options.characterId || (options.referenceType === 'character' && options.referenceTarget !== 'auto' ? options.referenceTarget : undefined), locationId: options.locationId || (options.referenceType === 'location' && options.referenceTarget !== 'auto' ? options.referenceTarget : undefined) }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.url || !/^https:\/\//i.test(data.url)) throw new Error(data.error || 'Could not save the uploaded reference to durable storage.');
    if (isVideoForVoice) {
      const voiceResponse = await fetch(getApiUrl('/api/ugc/pipeline-c/extract-voice-reference'), {
        method: 'POST',
        headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ videoUrl: data.url }),
      });
      const voiceData = await voiceResponse.json().catch(() => ({}));
      if (!voiceResponse.ok || !voiceData.audio) throw new Error(voiceData.error || 'Could not extract audio from the uploaded video.');
      const audioFilename = storageFilename.replace(/\.[a-z0-9]+$/i, '.mp3');
      const audioUploadResp = await fetch(getApiUrl('/api/upload-asset'), {
        method: 'POST',
        headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ image: voiceData.audio, type: 'audio', filename: audioFilename, folder: 'reference', userId: session.user.id, projectId: 'z3d-style', pipeline: 'pipeline-c', storyId: options.storyId || readWorkspace().activeStoryId, assetRole: 'voice-reference', assetTitle: options.assetTitle || file.name }),
      });
      const audioUploadData = await audioUploadResp.json().catch(() => ({}));
      return (audioUploadResp.ok && /^https:\/\//i.test(audioUploadData.url || '')) ? audioUploadData.url : voiceData.audio;
    }
    return data.url;
  };

  const refreshPersistentAssets = useCallback(async () => {
    try {
      const { data: { session } = {} } = await supabase.auth.getSession();
      if (!session?.access_token || !session.user?.id) return;
      const response = await fetch(getApiUrl(`/api/ugc/assets/${encodeURIComponent(session.user.id)}`), {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!response.ok) return;
      const data = await response.json();
      const saved = (Array.isArray(data.assets) ? data.assets : [])
        .filter((asset) => asset?.metadata?.projectId === 'z3d-style' || asset?.metadata?.project_id === 'z3d-style' || asset?.metadata?.pipeline === 'pipeline-c')
        .map((asset) => {
          const type = String(asset.type || '').toLowerCase();
          const metadata = asset.metadata || {};
          const mediaType = String(metadata.mediaType || '').toLowerCase();
          const recoveredType = type === 'reference_upload' ? (mediaType.startsWith('audio/') ? 'audio' : mediaType.startsWith('video/') ? 'video' : 'image') : type;
          return {
            id: asset.id || asset.url,
            storyId: metadata.storyId || metadata.story_id,
            kind: recoveredType.includes('video') ? 'Videos' : recoveredType.includes('audio') ? 'Audio' : 'Images',
            title: metadata.assetTitle || asset.name || 'Saved Pipeline C asset',
            url: asset.url,
            prompt: asset.prompt || metadata.prompt || '',
            badge: ['reference-upload', 'voice-reference'].includes(metadata.assetRole) ? 'UPLOADED' : metadata.finalCut ? 'FINAL CUT · OMNI AUDIO' : metadata.assetRole === 'continuity-frame' ? 'CONTINUITY FRAME' : metadata.assetRole === 'character-bible' ? 'NANO BANANA' : metadata.assetRole === 'character-sheet' ? 'CHARACTER SHEET · UPDATED' : metadata.assetRole === 'location-reference' ? 'LOCATION REFERENCE · NANO BANANA 2' : metadata.assetRole === 'keyframe' ? 'KEYFRAME' : metadata.nativeAudio ? 'OMNI FLASH 1.2 · AUDIO' : metadata.pipeline === 'pipeline-c' ? 'SAVED · PIPELINE C' : 'SAVED · Z3D',
            duration: Number(metadata.durationSec || metadata.duration) || undefined,
            nativeAudio: metadata.nativeAudio === true,
            finalCut: metadata.finalCut === true,
            beatId: metadata.beatId,
            beatIds: metadata.beatIds,
            locationId: metadata.locationId,
            characterId: metadata.characterId,
            assetRole: metadata.assetRole,
            clipIndex: metadata.clipIndex,
            referenceType: metadata.referenceType,
            referenceTarget: metadata.referenceTarget,
            sourceAssetId: metadata.sourceAssetId,
            createdAt: asset.created_at,
          };
        });
      setPersistedAssets(saved);
      const current = readWorkspace();
      if (current.activeStoryId) {
        const recovered = saved.filter((asset) => asset.storyId === current.activeStoryId || (!asset.storyId && asset.badge === 'UPLOADED'));
        const existingUrls = new Set((current.assets || []).map((asset) => asset.url));
        const missing = recovered.filter((asset) => !existingUrls.has(asset.url));
        if (missing.length) updateWorkspace({ assets: [...missing, ...(current.assets || [])] });
      }
      return saved;
    } catch (loadError) {
      console.warn('[Pipeline C] Could not refresh the saved asset library:', loadError.message);
      return [];
    }
  }, [updateWorkspace]);

  useEffect(() => { void refreshPersistentAssets(); }, [refreshPersistentAssets]);

  useEffect(() => { if (storageUserId) void refreshPersistentAssets(); }, [storageUserId, refreshPersistentAssets]);
  useEffect(() => { if (workspace.activeStoryId) void refreshPersistentAssets(); }, [workspace.activeStoryId, refreshPersistentAssets]);

  useEffect(() => {
    if (!storageUserId || !workspace.activeStoryId) return undefined;
    const checkpoint = buildPipelineCProjectCheckpoint(workspace);
    const serialized = JSON.stringify(checkpoint);
    if (serialized === lastSavedProjectRef.current || serialized === lastFailedProjectRef.current) return undefined;
    const timer = window.setTimeout(() => {
      projectSaveQueueRef.current = projectSaveQueueRef.current.catch(() => {}).then(async () => {
        if (serialized === lastSavedProjectRef.current) return;
        setR2SyncStatus('saving');
        setR2SyncError('');
        try {
          const { data: { session } = {} } = await supabase.auth.getSession();
          if (!session?.access_token || session.user?.id !== storageUserId) throw new Error('Your sign-in changed before the project checkpoint could be saved.');
          const response = await fetch(getApiUrl('/api/ugc/pipeline-c/project'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
            body: JSON.stringify({ project: checkpoint }),
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok) {
            if (response.status === 404 && /API endpoint not found/i.test(String(result.error || ''))) {
              throw new Error('The app server needs to be restarted before stories can be saved. Restart it, then retry.');
            }
            throw new Error(result.error || `Could not save this story (HTTP ${response.status}).`);
          }
          lastSavedProjectRef.current = serialized;
          lastFailedProjectRef.current = '';
          setR2SyncStatus('saved');
        } catch (saveError) {
          console.warn('[Pipeline C] R2 checkpoint save failed:', saveError.message);
          lastFailedProjectRef.current = serialized;
          setR2SyncError(saveError.message);
          setR2SyncStatus('error');
        }
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [workspace, storageUserId, r2SyncRetry]);

  const retryR2ProjectSave = () => {
    lastSavedProjectRef.current = '';
    lastFailedProjectRef.current = '';
    setR2SyncRetry((value) => value + 1);
  };

  const refreshSavedStories = useCallback(async () => {
    setSavedStoriesLoading(true);
    setSavedStoriesError('');
    try {
      const { data: { session } = {} } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setSavedStories([]);
        return [];
      }
      const response = await fetch(getApiUrl('/api/ugc/pipeline-c/projects'), {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `Could not load saved stories (HTTP ${response.status}).`);
      const projects = Array.isArray(data.projects) ? data.projects : [];
      setSavedStories(projects);
      return projects;
    } catch (failure) {
      setSavedStoriesError(userFacingStoryError(failure.message || 'Could not load this account’s saved stories.'));
      return [];
    } finally {
      setSavedStoriesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (storageUserId) void refreshSavedStories();
    else setSavedStories([]);
  }, [storageUserId, refreshSavedStories]);

  useEffect(() => {
    if (!savedStoriesMenuOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!savedStoriesMenuRef.current?.contains(event.target)) setSavedStoriesMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setSavedStoriesMenuOpen(false);
    };
    window.addEventListener('pointerdown', closeOnOutsideClick);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('pointerdown', closeOnOutsideClick);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [savedStoriesMenuOpen]);

  useEffect(() => {
    const saved = readWorkspace();
    const runningStatuses = ['planning', 'beats', 'character', 'keyframes', 'motion', 'voice'];
    if (runningStatuses.includes(saved.status)) {
      const interruptedStage = saved.pipelineStage || saved.status;
      updateWorkspace({
        status: 'interrupted',
        pipelineStage: interruptedStage,
        stageMessage: 'Production stopped before this page finished. Your saved plan and completed assets are ready to resume.',
        error: '',
      });
    }
  }, [updateWorkspace]);

  const chooseTemplate = (templateId) => {
    setSelectedTemplate(templateId);
    setManualReferenceKind(templateId === 'productAd' ? 'product' : 'character');
    localStorage.setItem(TEMPLATE_SELECTION_KEY, templateId);
  };

  const sceneEditFor = (beat) => {
    const saved = workspace.sceneEdits?.[beat.id] || {};
    const sourceDuration = Number(beat.sourceDuration || beat.duration) || 0;
    const start = Math.max(0, Math.min(Number(saved.start) || 0, sourceDuration));
    const end = Math.max(0, Math.min(saved.end == null ? sourceDuration : Number(saved.end), sourceDuration));
    return { include: saved.include !== false, start, end };
  };

  const updateSceneEdit = (beatId, patch) => {
    const current = readWorkspace();
    const previous = current.sceneEdits?.[beatId] || {};
    updateWorkspace({ sceneEdits: { ...(current.sceneEdits || {}), [beatId]: { ...previous, ...patch } } });
  };

  const applyStoryboardCuts = async () => {
    if (busyRef.current) return;
    const current = readWorkspace();
    const currentBeats = Array.isArray(current.beats) ? current.beats : [];
    const currentAssets = Array.isArray(current.assets) ? current.assets.filter((asset) => asset.storyId === current.activeStoryId) : [];
    if (!currentAssets.some((asset) => asset.kind === 'Videos' && asset.nativeAudio && !asset.finalCut && !String(asset.badge || '').startsWith('FINAL CUT')) || !currentBeats.length) {
      setError('Generate the story video before applying scene cuts.');
      return;
    }

    const clips = [];
    for (const beat of currentBeats) {
      const edit = sceneEditFor(beat);
      if (!edit.include) continue;
      if (!(edit.end > edit.start)) {
        setError(`Scene ${beat.id} needs an end time after its start time.`);
        return;
      }
      const segment = currentAssets.find((asset) => asset.kind === 'Videos' && asset.nativeAudio && String(asset.badge || '').includes('UPDATED') && (asset.beatIds || [asset.beatId]).includes(beat.id))
        || currentAssets.find((asset) => asset.kind === 'Videos' && asset.nativeAudio && !asset.finalCut && !String(asset.badge || '').startsWith('FINAL CUT') && !String(asset.badge || '').includes('UPDATED') && (asset.beatIds || [asset.beatId]).includes(beat.id));
      if (!segment) continue;
      const segmentBeatIds = segment.beatIds || [segment.beatId];
      const segmentBeats = currentBeats.filter((item) => segmentBeatIds.includes(item.id)).sort((a, b) => segmentBeatIds.indexOf(a.id) - segmentBeatIds.indexOf(b.id));
      const beatOffset = segmentBeats.slice(0, segmentBeatIds.indexOf(beat.id)).reduce((sum, item) => sum + Number(item.sourceDuration || item.duration || 0), 0);
      clips.push({ url: segment.url, trim: { start: beatOffset + edit.start, end: beatOffset + edit.end }, duration: edit.end - edit.start });
    }
    if (!clips.length) {
      setError('Keep at least one scene with a valid in/out range.');
      return;
    }

    busyRef.current = true;
    setError('');
    updateWorkspace({ status: 'voice', pipelineStage: 'voice', stageMessage: 'Applying storyboard cuts and preserving Omni audio...', error: '' });
    try {
      const totalDuration = clips.reduce((sum, clip) => sum + clip.duration, 0);
      const response = await fetch(getApiUrl('/api/ugc/compile-ad'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script: { fullScript: current.script || current.storyArc || current.topic || 'AI Studio story edit' }, sceneVideos: clips.map((clip) => clip.url), sceneTrims: clips.map((clip) => clip.trim), nodeId: `pipeline_c_cuts_${Date.now()}`, storyId: current.activeStoryId, duration: totalDuration, nativeAudio: true, aspectRatio: current.aspectRatio || videoAspectRatio || '9:16', resolution: current.resolution || videoResolution || '720p' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.taskId) throw new Error(data.error || 'Could not apply the storyboard cuts.');
      const result = await waitForExport(data.taskId, (message) => updateWorkspace({ stageMessage: message }));
      const finalAsset = { id: `${Date.now()}-final-cut`, storyId: current.activeStoryId, kind: 'Videos', title: `${totalDuration.toFixed(1)}s - ${current.topic || 'Edited story'}`, url: result.url, prompt: current.script || current.storyArc, badge: 'FINAL CUT · OMNI AUDIO', duration: totalDuration, nativeAudio: true };
      updateWorkspace({ status: 'complete', stageMessage: 'Storyboard cuts applied. Final video is ready.', assets: [finalAsset, ...readWorkspace().assets.filter((asset) => asset.id !== finalAsset.id)] });
      setSelected(finalAsset);
      refreshPersistentAssets();
      setBoardTab('Scenes');
    } catch (failure) {
      setError(failure.message || 'Could not apply the storyboard cuts.');
      updateWorkspace({ status: 'error', stageMessage: 'Storyboard cut export failed.', error: failure.message || 'Could not apply the storyboard cuts.' });
    } finally {
      busyRef.current = false;
    }
  };

  const runProduction = async (rawTopic, options = {}) => {
    const existingManualDraft = readWorkspace().manualDraft;
    const refinementNote = String(rawTopic || '').trim();
    const isVisualDirection = /character|cast|face|hair|wardrobe|clothing|clothes|outfit|shirt|jacket|eyes|skin|beard|glasses|appearance|location|visual|image|photo|portrait|reference|look|color|lighting|set design/i.test(refinementNote);
    if (!autoMode && existingManualDraft?.stage === 'script_ready' && isVisualDirection && !options.plan && !options.planOnly) {
      const visualNotes = [existingManualDraft.visualNotes, refinementNote].filter(Boolean).join('\n');
      updateWorkspace({ manualDraft: { ...existingManualDraft, visualNotes }, stageMessage: 'Visual direction saved. Add more notes or create the character sheets when ready.' });
      return;
    }
    const isVisualRefinement = !autoMode && existingManualDraft?.stage === 'references_ready' && isVisualDirection;
    if (isVisualRefinement && !options.plan && !options.planOnly) {
      options = {
        ...options,
        topic: existingManualDraft.topic,
        plan: existingManualDraft.plan,
        modelUsed: existingManualDraft.modelUsed,
        stopAfterReferences: true,
        storyId: existingManualDraft.storyId,
        totalDuration: existingManualDraft.totalDuration,
        durations: existingManualDraft.durations,
        templateId: existingManualDraft.templateId,
        voice: existingManualDraft.voice,
        voiceEnabled: existingManualDraft.voiceEnabled,
        soundEffectsEnabled: existingManualDraft.soundEffectsEnabled,
        visualNotes: [existingManualDraft.visualNotes, refinementNote].filter(Boolean).join('\n'),
      };
    } else if (!autoMode && existingManualDraft && !options.plan && !options.planOnly && !options.stopAfterReferences) {
      const revisionNote = refinementNote;
      options = {
        ...options,
        topic: existingManualDraft.topic,
        plannerInput: `Original brief: ${existingManualDraft.topic}\nCurrent script draft:\n${existingManualDraft.script}\n\nUser revision request:\n${revisionNote}\n\nRevise the script and timed scene plan to follow the user's request. Keep the same selected template and duration.`,
        planOnly: true,
        storyId: existingManualDraft.storyId,
        totalDuration: existingManualDraft.totalDuration,
        durations: existingManualDraft.durations,
        templateId: existingManualDraft.templateId,
        voice: existingManualDraft.voice,
        voiceEnabled: existingManualDraft.voiceEnabled,
        soundEffectsEnabled: existingManualDraft.soundEffectsEnabled,
        userOverrides: { ...(options.userOverrides || {}), sourceTopic: existingManualDraft.topic, revisionRequest: revisionNote },
      };
    }
    if (options.planOnly === undefined) options.planOnly = !autoMode && !options.plan && !options.stopAfterReferences;
    const topic = String(options.topic || rawTopic || '').trim();
    const plannerInput = String(options.plannerInput || rawTopic || topic).trim();
    if (!topic || busyRef.current) return;
    busyRef.current = true;
    stopRequestedRef.current = false;
    const productionController = new AbortController();
    productionAbortRef.current = productionController;
    const throwIfStopped = () => {
      if (stopRequestedRef.current || productionController.signal.aborted) {
        throw new DOMException('Generation stopped by user.', 'AbortError');
      }
    };
    let total = Math.max(3, Math.min(55, Number(options.totalDuration) || parseInt(duration, 10) || 10));
    let durations = Array.isArray(options.durations) ? options.durations : [];
    const planDurations = timedDurationsFromPlan(options.plan);
    const planTotal = planDurations.reduce((sum, value) => sum + Number(value || 0), 0);
    if (options.plan && isValidBeatSchedule(planDurations, planTotal)) {
      // The saved plan is the recovery source of truth; don't pair it with stale UI timing state.
      total = Math.max(3, Math.min(55, planTotal));
      durations = planDurations;
    } else if (!isValidBeatSchedule(durations, total)) {
      durations = beatDurationsFor(total);
    }
    const lockContinuity = readWorkspace().continuityLocked !== false;
    const activeTemplate = options.templateId || selectedTemplate;
    const liveAction = isLiveActionTemplate(activeTemplate);
    const currentWorkspace = readWorkspace();
    const storyId = options.storyId || (currentWorkspace.activeStoryId && !currentWorkspace.topic && currentWorkspace.status === 'idle' ? currentWorkspace.activeStoryId : `pipeline-c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    setBoardTab('Workflow');
    setSelected(null);
    const activeAspectRatio = options.aspectRatio || videoAspectRatio || '9:16';
    const activeResolution = options.resolution || videoResolution || '720p';
    const recoveryOptions = {
      topic,
      plannerInput,
      storyId,
      totalDuration: total,
      durations,
      templateId: activeTemplate,
      aspectRatio: activeAspectRatio,
      resolution: activeResolution,
      voice: options.voice || z3dVoice,
      voiceEnabled: options.voiceEnabled !== false || Boolean(options.voiceoverFile || options.voiceReferenceUrl || readWorkspace().voiceReferenceUrl),
      voiceReferenceUrl: options.voiceReferenceUrl || readWorkspace().voiceReferenceUrl || null,
      soundEffectsEnabled: options.soundEffectsEnabled !== false,
      inputType: options.inputType,
      language: options.language,
      userOverrides: options.userOverrides || {},
      visualNotes: options.visualNotes || '',
      plan: options.plan || null,
      modelUsed: options.modelUsed || 'gemini-4-argon',
      planOnly: Boolean(options.planOnly),
      stopAfterReferences: Boolean(options.stopAfterReferences),
      reuseReferences: Boolean(options.reuseReferences),
    };
    updateWorkspace({ pendingProduction: recoveryOptions });
    const addAsset = (asset) => {
      const current = readWorkspace();
      if (asset.url && (current.assets || []).some((saved) => saved.storyId === storyId && saved.url === asset.url)) return;
      updateWorkspace({ assets: [{ id: `${Date.now()}-${Math.random()}`, createdAt: new Date().toISOString(), storyId, ...asset }, ...(current.assets || [])] });
    };
    const setStage = (status, stageMessage) => {
      const patch = { status, pipelineStage: ['planning', 'character', 'keyframes', 'motion', 'voice'].includes(status) ? status : undefined, stageMessage, topic, activeStoryId: storyId, templateId: activeTemplate, templateName: TEMPLATES.find((item) => item.id === activeTemplate)?.name || 'Zack D 3D', error: '' };
      if (status === 'planning') {
        const current = readWorkspace();
        patch.plan = null;
        patch.manualDraft = null;
        patch.totalDuration = total;
        patch.durations = durations;
        patch.beats = [];
        patch.script = '';
        patch.storyArc = '';
        patch.characters = [];
        patch.locationBible = '';
        patch.sceneEdits = {};
        patch.history = [{ role: 'user', text: topic }];
        const queuedCharacters = (current.reusableCharacters || []).map((saved) => ({
          id: `reuse-${saved.characterId}-${storyId}`,
          storyId,
          kind: 'Images',
          title: saved.assetTitle || `Reusable character - ${saved.character?.name || 'Character'}`,
          url: saved.url,
          prompt: saved.character?.description || '',
          badge: 'UPLOADED',
          referenceType: 'character',
          referenceTarget: saved.character?.name || 'auto',
          characterId: saved.characterId,
          assetRole: 'character-sheet',
          sourceAssetId: saved.sourceAssetId,
        }));
        patch.assets = [...queuedCharacters, ...(current.assets || []).filter((asset) => !asset.storyId && asset.badge === 'UPLOADED').map((asset) => ({ ...asset, storyId })), ...(current.assets || [])];
      }
      updateWorkspace(patch);
    };
    try {
      const template = TEMPLATES.find((item) => item.id === activeTemplate) || TEMPLATES[0];
      const selectedVoiceId = options.voice || z3dVoice || 'GEMINI-KORE';
      const voiceOption = VOICE_OPTIONS.find((item) => item.id === selectedVoiceId);
      const googlePrebuiltVoice = resolveGooglePrebuiltVoice(selectedVoiceId);
      const storyVoiceSeed = computeStoryVoiceSeed(storyId, selectedVoiceId);
      const voiceDirection = voiceOption ? `Google Gemini prebuilt voice "${googlePrebuiltVoice}" (${voiceOption.persona}, ${voiceOption.label} accent, seed: ${storyVoiceSeed})` : `Google Gemini prebuilt voice "${googlePrebuiltVoice}" (seed: ${storyVoiceSeed})`;
      if (options.resume) {
        const savedStage = readWorkspace().pipelineStage || 'character';
        updateWorkspace({ status: savedStage, pipelineStage: savedStage, stageMessage: 'Restoring the saved plan and completed assets...', error: '' });
      }
      else setStage('planning', options.productPhotoFile ? 'Analyzing your product photo & planning the ad...' : 'Planning your story and scene timing...');
      if (options.productPhotoFile) {
        const uploadedProductUrl = await uploadReferenceImage(options.productPhotoFile, {
          storyId,
          referenceType: 'product',
          referenceTarget: 'auto',
          assetRole: 'reference-upload',
          assetTitle: options.productPhotoFile.name,
        });
        addAsset({
          kind: 'Images',
          title: options.productPhotoFile.name,
          url: uploadedProductUrl,
          badge: 'UPLOADED',
          referenceType: 'product',
          referenceTarget: 'auto',
          assetRole: 'reference-upload',
        });
      }
      const workspaceAtPlanning = readWorkspace();
      const planningReferences = options.references || [
        ...(workspaceAtPlanning.reusableCharacters || []).map((saved, index) => ({ referenceId: `saved-character-${index + 1}`, kind: 'character', url: saved.url, description: `Preserve this saved recurring character in the new project: ${saved.character?.name || 'Character'}. ${saved.character?.description || ''}`, sourceAssetIds: [String(saved.sourceAssetId || saved.characterId)] })),
        ...(workspaceAtPlanning.assets || []).filter((asset) => asset.badge === 'UPLOADED' && asset.kind === 'Images' && (!asset.storyId || asset.storyId === storyId)).map((asset, index) => ({ referenceId: `uploaded-reference-${index + 1}`, kind: asset.referenceType === 'location' ? 'location' : asset.referenceType === 'product' ? 'product' : 'character', url: asset.url, description: `${asset.title} ${asset.referenceTarget && asset.referenceTarget !== 'auto' ? `for ${asset.referenceTarget}` : ''}`, sourceAssetIds: [String(asset.id)] })),
      ];
      const planned = options.plan
        ? { plan: options.plan, modelUsed: options.modelUsed || 'gemini-4-argon' }
        : await planStory(plannerInput, total, durations, activeTemplate, { templateSettings: template.settings, userOverrides: options.userOverrides, inputType: options.inputType, language: options.language, aspectRatio: activeAspectRatio, references: planningReferences, voice: options.voice || z3dVoice, voiceEnabled: options.voiceEnabled !== false, soundEffectsEnabled: options.soundEffectsEnabled !== false, signal: productionController.signal, onWaiting: () => updateWorkspace({ status: 'planning', stageMessage: 'Still planning your story and scene timing...' }) });
      throwIfStopped();
      const { plan, modelUsed, tokenUsage: planTokenUsage, costBreakdown: planCostBreakdown } = planned;
      const resolvedTokenUsage = planTokenUsage || readWorkspace().planTokenUsage || null;
      const resolvedCostBreakdown = planCostBreakdown || readWorkspace().planCostBreakdown || null;
      if (options.planOnly) {
        const isVerbatimScript = options.inputType === 'verbatim_script';
        const sourceScript = isVerbatimScript ? plannerInput : plan.voiceover || '';
        const manualDraft = { topic, script: sourceScript, sourceScript, inputType: isVerbatimScript ? 'verbatim_script' : 'topic_or_brief', storyArc: plan.storyArc || '', plan, modelUsed, storyId, templateId: activeTemplate, totalDuration: total, durations, voice: options.voice || z3dVoice, voiceEnabled: options.voiceEnabled !== false, soundEffectsEnabled: options.soundEffectsEnabled !== false, stage: 'script_ready' };
        const draftReadyMessage = isVerbatimScript
          ? 'Script analyzed. Review the dialogue and extracted cast, locations, and props before creating visual references.'
          : 'Script ready to review. Edit it or add visual references before creating character sheets.';
        updateWorkspace({ status: 'draft', stageMessage: draftReadyMessage, topic, activeStoryId: storyId, templateId: activeTemplate, templateName: template.name, plannerModel: modelUsed, planTokenUsage: resolvedTokenUsage, planCostBreakdown: resolvedCostBreakdown, plan, durations, totalDuration: total, script: manualDraft.script, storyArc: manualDraft.storyArc, manualDraft, pendingProduction: null, history: [...(readWorkspace().history || []), { role: 'assistant', text: `${template.name} script draft ready. Review the narration and attach reference images before producing visuals.` }] });
        if (isVerbatimScript) setManualScriptOpen(false);
        setBoardTab('Workflow');
        void persistProjectSnapshot(readWorkspace()).then(() => refreshSavedStories()).catch((saveFailure) => console.warn('[Story workspace] Could not save the reviewed draft:', saveFailure.message));
        return;
      }
      const dramaSceneNumbers = plan.scenes.map((scene) => Number(scene.sceneNumber));
      const orderedDramaGroups = [...new Set(dramaSceneNumbers)];
      const validDramaGrouping = activeTemplate === 'microDrama' && dramaSceneNumbers.every(Number.isFinite) && orderedDramaGroups.length >= 2 && orderedDramaGroups.length <= 4 && orderedDramaGroups.every((sceneNumber, index) => sceneNumber === index + 1);
      const fallbackDramaGroupCount = Math.min(4, Math.max(2, Math.floor(plan.scenes.length / 2)));
      const beats = plan.scenes.map((scene, index) => ({ id: index + 1, storySceneId: scene.storySceneId, locationIds: scene.locationIds || [], characterIds: scene.characterIds || [], spokenLines: scene.spokenLines || [], sceneNumber: activeTemplate === 'microDrama' ? (validDramaGrouping ? Number(scene.sceneNumber) : Math.floor(index * fallbackDramaGroupCount / plan.scenes.length) + 1) : (Number(scene.sceneNumber) || index + 1), text: scene.visual, narration: scene.narration || '', dialogue: scene.dialogue || '', audio: scene.audio || '', cameraMove: scene.cameraMove || 'slow cinematic push-in', label: scene.label || `BEAT ${index + 1}`, duration: durations[index], sourceDuration: durations[index] }));
      const reusableByName = new Map((workspaceAtPlanning.reusableCharacters || []).map((saved) => [String(saved.character?.name || '').trim().toLocaleLowerCase(), saved]).filter(([name]) => name));
      const usedReusableCharacterIds = new Set();
      const characters = Array.isArray(plan.characters) && plan.characters.length ? plan.characters.map((character, index) => {
        const reusable = reusableByName.get(String(character.name || '').trim().toLocaleLowerCase());
        const stableReusable = reusable && !usedReusableCharacterIds.has(reusable.characterId) ? reusable : null;
        if (stableReusable) usedReusableCharacterIds.add(stableReusable.characterId);
        const stableId = stableReusable?.characterId || character.characterId || character.id || `character-${index + 1}`;
        const savedIdentity = stableReusable?.character || {};
        return { ...character, appearance: savedIdentity.appearance || character.appearance, wardrobe: savedIdentity.wardrobe || character.wardrobe, voiceId: savedIdentity.voiceId || character.voiceId, voiceDirection: savedIdentity.voiceDirection || character.voiceDirection, id: stableId, ...(stableReusable ? { characterId: stableId } : {}), description: savedIdentity.description || [character.appearance, character.wardrobe, character.voiceDirection].filter(Boolean).join(' · ') || character.description || 'Consistent character design from the selected template.' };
      }) : [{ id: 'character-1', name: 'Lead character', description: `${activeTemplate === 'microDrama' ? 'Expressive dramatic protagonist' : activeTemplate === 'productAd' ? 'Natural lead character in a product advertisement' : 'Expressive 3D explainer character'} for ${topic}` }];
      const locationBible = plan.locationBible || (Array.isArray(plan.locations) && plan.locations.length ? plan.locations.map((location) => `${location.name || location.locationId}: ${location.description}`).join('\n') : `One coherent ${liveAction ? 'cinematic live-action story world' : 'miniature 3D explainer world'} for ${topic}, with stable layout, palette, and lighting.`);
      updateWorkspace({ plan, durations, totalDuration: total, pendingProduction: { ...(readWorkspace().pendingProduction || recoveryOptions), plan, modelUsed }, templateId: activeTemplate, templateName: template.name, plannerModel: modelUsed, planTokenUsage: resolvedTokenUsage, planCostBreakdown: resolvedCostBreakdown, beats, script: plan.voiceover || '', storyArc: plan.storyArc || '', characters, locationBible, voice: options.voice || z3dVoice, voiceEnabled: options.voiceEnabled !== false, manualDraft: null, history: [{ role: 'user', text: topic }, { role: 'assistant', text: `${template.name} beat map ready: ${beats.length} beats over ${total} seconds. ${lockContinuity ? 'Cast and world continuity are locked.' : 'Cast and world continuity are unlocked.'}` }] });
      setBoardTab('Scenes');

      setStage('character', liveAction ? 'Preparing your cast and locations...' : 'Preparing your character reference...');
      const imageRequest = async (imagePrompt, refs = [], metadata = {}) => {
        throwIfStopped();
        const { data: { session } = {} } = await supabase.auth.getSession();
        const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
        const body = JSON.stringify({ model: 'gemini-nano-banana-2.1', prompt: imagePrompt, aspect_ratio: activeAspectRatio, resolution: '1K', folder: 'z3d-style', projectId: 'z3d-style', pipeline: 'pipeline-c', storyId, userId: session?.user?.id, ...metadata, referenceImages: refs });
        let lastErr = null;
        for (let attempt = 1; attempt <= 5; attempt++) {
          throwIfStopped();
          try {
            const response = await fetch(getApiUrl('/api/generate-image'), { method: 'POST', headers, body, signal: productionController.signal });
            const data = await response.json().catch(() => ({}));
            if (response.ok && (data.url || data.imageUrl)) {
              return data.url || data.imageUrl;
            }
            const retryable = [429, 502, 503, 504].includes(response.status);
            lastErr = new Error(data.error || `Could not create the visual reference (HTTP ${response.status}).`);
            if (!retryable || attempt === 5) break;
          } catch (netErr) {
            lastErr = netErr;
            if (attempt === 5) break;
          }
          await new Promise((r) => setTimeout(r, Math.min(10000, attempt * 2500)));
        }
        throw lastErr || new Error('Could not create the visual reference.');
      };
      const characterPrompt = liveAction
        ? `Create a photoreal production character-continuity sheet for the ${template.name} vertical ${activeTemplate === 'productAd' ? 'product advertisement' : 'micro-drama'} about ${topic}. Show each character in full-body front, side and three-quarter views plus a restrained, natural expression row. Exact character descriptions: ${characters.map((character) => `${character.name}: ${character.description}`).join('; ')}. Lock face, age, hairline, eye shape, skin tone, body proportions, wardrobe, jewelry and character-owned props exactly. Render believable natural human skin with fine pores and subtle texture, realistic skin variation and subsurface light; preserve each character's described ethnicity and complexion. Use natural photographic light, realistic hair and fabric, and a neutral background separate from story locations. Avoid beauty filters, plastic/waxy/porcelain skin, airbrushing, glossy CGI, over-sharpening, distorted face/eyes/teeth, duplicate body parts, fused limbs or malformed hands/fingers. Each character has exactly two arms and two hands with five plausible fingers each where visible. Character reference sheet only, no location montage, no labels or watermark.`
        : `Create the Zack D 3D character and anatomy visual bible sheet for an educational short about ${topic}. Show each character in clear front, side and three-quarter views with matching proportions: ${characters.map((character) => `${character.name}: ${character.description}`).join('; ')}. Establish this stable world and layout: ${locationBible}. Signature polished expressive stylized 3D, smooth clay/plastic with subtle subsurface scattering, vibrant controlled palette, dramatic studio key and rim light, cinematic macro depth of field. Add a clear anatomical/mechanical reference only when relevant to the topic. Keep designs reproducible. Clean reference-sheet composition, no words, labels or watermark.`;
      const storyAssetsAtReferenceStage = readWorkspace().assets || [];
      const uploadedReferenceAssets = storyAssetsAtReferenceStage.filter((asset) => asset.storyId === storyId && asset.badge === 'UPLOADED' && asset.kind === 'Images');
      const uploadedImageReferences = uploadedReferenceAssets.map((asset) => asset.url);
      const characterReferenceAssets = uploadedReferenceAssets.filter((asset) => asset.referenceType === 'character');
      const productReferenceAssets = uploadedReferenceAssets.filter((asset) => asset.referenceType === 'product');
      const targetForCharacter = (character) => characterReferenceAssets.find((asset) => {
        const target = String(asset.referenceTarget || 'auto').trim().toLocaleLowerCase();
        return target !== 'auto' && (target === String(character.id).toLocaleLowerCase() || target === String(character.name || '').trim().toLocaleLowerCase());
      });
      const matchedCharacterReferences = characters.map(targetForCharacter).filter(Boolean);
      const fallbackCharacterReference = characterReferenceAssets.find((asset) => !asset.referenceTarget || asset.referenceTarget === 'auto');
      const characterSheetReferenceAssets = matchedCharacterReferences.length
        ? [...new Map(matchedCharacterReferences.map((asset) => [asset.url, asset])).values()]
        : fallbackCharacterReference ? [fallbackCharacterReference] : [];
      const characterSheetReferenceUrls = characterSheetReferenceAssets.map((asset) => asset.url);
      const characterReferenceDirections = characterSheetReferenceAssets.map((asset) => `${asset.title} is a character appearance reference${asset.referenceTarget && asset.referenceTarget !== 'auto' ? ` for ${asset.referenceTarget}` : ' for the lead character'}`).join('; ');
      const characterPromptWithReferences = characterSheetReferenceUrls.length
        ? `${characterPrompt}\nUse the selected character identity image according to this role: ${characterReferenceDirections}. Match the newest targeted upload for each character; an uploaded replacement overrides older uploads and generated sheets. Follow the selected template and do not show uploaded photos as panels in the sheet.`
        : characterPrompt;
      const directedCharacterPrompt = options.visualNotes ? `${characterPromptWithReferences}\nUser visual direction: ${options.visualNotes}` : characterPromptWithReferences;
      const previousCharacterSheet = options.reuseReferences ? storyAssetsAtReferenceStage.find((asset) => asset.storyId === storyId && asset.title === 'Character + visual bible') : null;
      const skipCharacterSheet = activeTemplate === 'productAd' && (!Array.isArray(plan.characters) || plan.characters.length === 0) && characterSheetReferenceUrls.length === 0;
      const character = skipCharacterSheet ? null : (previousCharacterSheet?.url || await imageRequest(directedCharacterPrompt, characterSheetReferenceUrls, { assetRole: 'character-bible', assetTitle: 'Character + visual bible' }));
      if (!skipCharacterSheet && !previousCharacterSheet) addAsset({ kind: 'Images', title: 'Character + visual bible', url: character, prompt: directedCharacterPrompt, assetRole: 'character-bible', badge: 'NANO BANANA' });

      const locationReferences = new Map();
      if (liveAction) {
        const locations = Array.isArray(plan.locations) && plan.locations.length ? plan.locations : [{ locationId: 'location-1', description: locationBible }];
        for (const location of locations) {
          const locationReferenceAssets = uploadedReferenceAssets.filter((asset) => asset.referenceType === 'location' && (!asset.referenceTarget || asset.referenceTarget === 'auto' || asset.referenceTarget === location.locationId));
          const locationReferenceUrls = locationReferenceAssets.map((asset) => asset.url);
          const locationReferenceNote = locationReferenceAssets.length ? `Use attached location reference image${locationReferenceAssets.length > 1 ? 's' : ''} (${locationReferenceAssets.map((asset) => asset.title).join(', ')}) to match this set's architecture, layout and lighting; do not reproduce the uploaded image as a frame.` : '';
          const locationPrompt = `Create a grounded photoreal cinematic location continuity reference for the ${template.name} story "${plan.title || topic}". Location ID: ${location.locationId}. Depict only this exact set, with no characters and no collage: ${location.description}. ${locationReferenceNote} ${options.visualNotes ? `User visual direction: ${options.visualNotes}.` : ''} Preserve fixed architecture, entrances, windows, furniture, prop positions, screen geography, palette, and motivated light direction so Omni Flash can stage multiple shots in this same location consistently. Natural photographic exposure, believable materials and practical lighting; no glossy CGI or over-processed look. Keep the composition clean and stable, vertical 9:16 establishing view, no text, labels, or watermark.`;
          const previousLocationSheet = options.reuseReferences ? (readWorkspace().assets || []).find((asset) => asset.storyId === storyId && String(asset.locationId) === String(location.locationId) && asset.assetRole === 'location-reference') : null;
          const image = previousLocationSheet?.url || await imageRequest(locationPrompt, locationReferenceUrls, { assetRole: 'location-reference', assetTitle: `Location - ${location.locationId}`, locationId: location.locationId });
          locationReferences.set(String(location.locationId), image);
          if (!previousLocationSheet) {
            addAsset({ kind: 'Images', title: `Location - ${location.locationId}`, url: image, prompt: locationPrompt, locationId: location.locationId, assetRole: 'location-reference', badge: 'LOCATION REFERENCE · NANO BANANA 2' });
          }
        }
      }

      if (options.stopAfterReferences) {
        const isVerbatimScript = options.inputType === 'verbatim_script';
        const sourceScript = isVerbatimScript ? plannerInput : plan.voiceover || '';
        const manualDraft = { topic, script: sourceScript, sourceScript, inputType: isVerbatimScript ? 'verbatim_script' : 'topic_or_brief', storyArc: plan.storyArc || '', plan, modelUsed, storyId, templateId: activeTemplate, totalDuration: total, durations, voice: options.voice || z3dVoice, voiceEnabled: options.voiceEnabled !== false, soundEffectsEnabled: options.soundEffectsEnabled !== false, visualNotes: '', referenceUrls: uploadedImageReferences, stage: 'references_ready' };
        updateWorkspace({ status: 'draft', stageMessage: `Character${activeTemplate === 'productAd' ? ', product' : ''} and location references are ready. Review them in Assets, then continue to video generation.`, manualDraft, pendingProduction: null, templateId: activeTemplate, templateName: template.name, plannerModel: modelUsed, plan, durations, totalDuration: total, beats, script: manualDraft.script, storyArc: manualDraft.storyArc, characters, locationBible });
        setBoardTab('Workflow');
        return;
      }

      const frames = [];
      const productBible = (Array.isArray(plan.props) ? plan.props : [])
        .map((prop) => `${prop.name || prop.propId}: ${prop.description}`)
        .filter(Boolean)
        .join('; ');
      const skipKeyframes = activeTemplate === 'microDrama';
      if (skipKeyframes) {
        beats.forEach((beat) => frames.push({ beat, image: null }));
      } else {
        setStage('keyframes', activeTemplate === 'productAd' ? 'Creating commercial keyframes for each scene...' : 'Preparing the visual guide for each scene...');
        for (const beat of beats) {
          const isProductAd = activeTemplate === 'productAd';
          const beatCharacters = (beat.characterIds || []).length
            ? characters.filter((item) => beat.characterIds.includes(item.id))
            : characters;
          const imagePrompt = isProductAd
            ? `Create the commercial product keyframe for beat ${beat.id} (${beat.label}) of a vertical 9:16 commercial about ${topic}. Visual action: ${beat.text}. Camera framing: ${beat.cameraMove}. ${productBible ? `Product details: ${productBible}. ` : ''}Preserve exact product design, shape, materials, colors, logo, and proportions from the attached product and cast references. ${beatCharacters.length ? `Show only the characters needed: ${beatCharacters.map((c) => `${c.name} (${c.description})`).join('; ')}.` : 'Focus cleanly on the product.'} World: ${locationBible}. High-craft commercial photography, sculpted key and rim lighting, crisp macro surface detail, cinematic depth of field, clean silhouette. This is the opening composition of the shot. No text or watermark.`
            : `Create the Zack D Films-style 3D keyframe for beat ${beat.id} of a vertical 9:16 educational explainer about ${topic}. Visual action: ${beat.text}. Show only the characters needed: ${characters.map((character) => `${character.name} (${character.description})`).join('; ')}. Preserve exact design and proportions from the attached cast sheet. World: ${locationBible}. Polished stylized 3D, expressive digital character, smooth clay/plastic material with subtle subsurface scattering, vibrant controlled color, dramatic key and rim lighting, cinematic macro depth of field, clean silhouette. Make internal anatomy/mechanical cross-sections accurate and readable when relevant. This is the opening composition of the shot. No text or watermark.`;
          const existingKeyframe = options.resume ? (readWorkspace().assets || []).find((asset) => asset.storyId === storyId && asset.kind === 'Images' && Number(asset.beatId) === Number(beat.id) && (asset.assetRole === 'keyframe' || String(asset.badge || '').includes('KEYFRAME'))) : null;
          const currentAssets = (readWorkspace().assets || []).filter((asset) => asset.storyId === storyId);
          const locationImageRefs = [...new Set((beat.locationIds || []).map((locationId) => currentAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.assetRole === 'location-reference')
            || currentAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.referenceType === 'location' && asset.assetRole === 'reference-upload')
            || currentAssets.find((asset) => asset.referenceType === 'location' && asset.referenceTarget === 'auto' && asset.assetRole === 'reference-upload')).filter(Boolean).map((asset) => asset.url))];
          const productImageRefs = isProductAd ? productReferenceAssets.map((asset) => asset.url) : [];
          const imageReferences = [...new Set([...(lockContinuity ? [character] : []), ...locationImageRefs, ...productImageRefs].filter(Boolean))];
          const image = existingKeyframe?.url || await imageRequest(imagePrompt, imageReferences, { assetRole: 'keyframe', assetTitle: `Beat ${beat.id} - ${beat.label}`, beatId: beat.id });
          frames.push({ beat, image });
          if (!existingKeyframe) addAsset({ kind: 'Images', title: `Beat ${beat.id} - ${beat.label}`, url: image, prompt: imagePrompt, beatId: beat.id, assetRole: 'keyframe', badge: isProductAd ? 'COMMERCIAL KEYFRAME' : 'KEYFRAME' });
        }
      }

      let voiceReference = options.voiceReferenceUrl || readWorkspace().voiceReferenceUrl || (readWorkspace().assets || []).find((asset) => asset.storyId === storyId && asset.assetRole === 'voice-reference' && (asset.url?.startsWith('data:audio/') || /^https:\/\//i.test(asset.url || '')))?.url || null;
      if (options.voiceoverFile) {
        const isVideoVoice = String(options.voiceoverFile.type || '').startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv)$/i.test(String(options.voiceoverFile.name || ''));
        if (options.voiceoverFile.size > (isVideoVoice ? 80 : 20) * 1024 * 1024) throw new Error(isVideoVoice ? 'Voice reference video must be 80 MB or smaller.' : 'Voice reference audio must be 20 MB or smaller.');
        const savedWorkspace = readWorkspace();
        if (!voiceReference || savedWorkspace.voiceReferenceFileName !== options.voiceoverFile.name) {
          voiceReference = await uploadReferenceImage(options.voiceoverFile, { storyId, assetRole: 'voice-reference', assetTitle: `Voice reference - ${options.voiceoverFile.name}` });
          addAsset({ kind: 'Audio', title: `Voice reference - ${options.voiceoverFile.name}`, url: voiceReference, badge: 'UPLOADED', assetRole: 'voice-reference' });
          updateWorkspace({ voiceReferenceUrl: voiceReference, voiceReferenceFileName: options.voiceoverFile.name });
        }
      }
      const effectiveVoiceEnabled = options.voiceEnabled !== false || Boolean(voiceReference);
      const segments = [];
      let segment = { frames: [], duration: 0 };
      for (const frame of frames) {
        if (segment.duration && segment.duration + frame.beat.duration > 15) { segments.push(segment); segment = { frames: [], duration: 0 }; }
        segment.frames.push(frame);
        segment.duration += frame.beat.duration;
      }
      if (segment.frames.length) segments.push(segment);

      setStage('motion', `Creating ${segments.length === 1 ? 'your video' : `${segments.length} video sections`}...`);
      const clips = new Array(segments.length);
      for (let index = 0; index < segments.length; index += 1) {
        throwIfStopped();
        const segmentPlan = segments[index];
        const segmentFrames = segmentPlan.frames;
        const leadFrame = segmentFrames[0];
        const segmentBeatIds = segmentFrames.map((item) => String(item.beat.id));
        const existingSegment = options.resume ? (readWorkspace().assets || []).find((asset) => {
          if (asset.storyId !== storyId || asset.kind !== 'Videos' || asset.finalCut || String(asset.badge || '').includes('FINAL CUT')) return false;
          const savedBeatIds = (asset.beatIds || [asset.beatId]).filter((id) => id != null).map(String);
          if (savedBeatIds.length === segmentBeatIds.length && savedBeatIds.every((id, savedIndex) => id === segmentBeatIds[savedIndex])) return true;
          return Number(asset.clipIndex) === index + 1;
        }) : null;
        if (existingSegment?.url) {
          clips[index] = existingSegment.url;
          updateWorkspace({ stageMessage: `Restored saved video section ${index + 1} of ${segments.length}.` });
          continue;
        }
        let elapsed = 0;
        const timeline = segmentFrames.map(({ beat }) => {
          const lineDirections = (beat.spokenLines || []).map((line) => `${line.speakerId} says "${line.text}" with ${line.delivery || 'natural, emotionally truthful delivery'}`).join('; ');
          const item = `[${elapsed}-${elapsed + beat.duration}s] Scene ${beat.sceneNumber}, ${beat.label}. Visual/action and facial expression: ${beat.text}. Camera: ${beat.cameraMove}. ${lineDirections || (beat.narration ? `Narration: “${beat.narration}”` : '')} ${beat.dialogue ? `Dialogue: ${beat.dialogue}` : ''} ${beat.audio ? `Scene audio: ${beat.audio}` : ''}`;
          elapsed += beat.duration;
          return item;
        }).join('\n');
        const audioDirection = !effectiveVoiceEnabled
          ? `Generate this clip's audio natively together with its video: silent performance with location-appropriate ambience${options.soundEffectsEnabled === false ? ' and no foreground effects' : ' plus restrained, realistic sound effects only when a visible action triggers them'}. No speech, voiceover track, or music.`
          : `Generate all speech and sound natively as part of this Omni Flash video clip; do not create a separate voiceover or TTS asset. Speak only the exact supplied lines, once, in their specified beat-local time windows. Use ${voiceDirection} consistently across every line and clip: lock vocal identity, timbre, pitch range, accent, cadence, and pronunciation to Google prebuilt voice "${googlePrebuiltVoice}" and seed=${storyVoiceSeed}; follow each line's detailed delivery direction for emotion, subtext, pace, pauses, breath, emphasis, pitch and intensity. Make character voices match the visible speaker and synchronize mouth movement to the exact words. Keep narration clearly off-screen when its speakerId is narrator. ${options.soundEffectsEnabled === false ? 'Use only quiet, location-appropriate ambience under speech; no foreground SFX or music.' : 'Add natural location ambience and specific, restrained SFX only at the visible triggers and timings in the beat cues; match distance, material, intensity and decay, and leave dialogue intelligible.'} Carry room tone and speaker identity smoothly through continuous shots. Do not invent extra dialogue, effects or music.`;
        const visualDirection = activeTemplate === 'microDrama'
          ? `Grounded photoreal vertical micro-drama, never glossy or airbrushed. Natural skin tones with fine visible skin texture, realistic hair and fabric, and motivated photographic lighting. Follow every beat's explicit dialogue delivery with matching facial expression, eye focus, posture, and gesture; expressions evolve naturally through the line and reaction. Preserve the cast's face, anatomy, exactly two arms/hands and five plausible fingers per visible hand, wardrobe, props, location geography, light direction, and screen direction. Keep hands and prop ownership physically correct. Use stable motion and framing, motivated camera movement, and only motivated cuts. Prevent face/body morphs, extra/duplicated/fused limbs or fingers, distorted eyes/teeth, floating props, flicker, ghosting, texture melting, sudden framing/location jumps, and wardrobe or complexion drift.`
          : activeTemplate === 'productAd'
            ? `Vertical 9:16 commercial product film. ${productBible ? `Product details: ${productBible}. ` : ''}Preserve the approved product design, shape, materials, colors, logo, cast, and world continuity. Play the beats as a smooth, continuous camera progression from keyframe to keyframe (smooth zoom-in, zoom-out, push-in, pull-back, dolly pan, or orbital camera movement between compositions—never flash wipes or abrupt transition jumps) with sculpted commercial lighting and macro depth of field.`
          : `Zack D Films vertical 3D educational explainer. Preserve the approved stylized clay/plastic character and world design. Play the beats as a fast, curiosity-driven visual explanation with expressive animation, accurate internal cutaways where relevant, vibrant rim-lit 3D, macro depth of field and clean transitions.`;
        const omniReferences = [];
        const currentStoryAssets = (readWorkspace().assets || []).filter((asset) => asset.storyId === storyId);
        const usedCharacterIds = [...new Set(segmentFrames.flatMap(({ beat }) => beat.characterIds || []))];
        const individualCharacterSheets = usedCharacterIds.map((characterId) => currentStoryAssets.find((asset) => String(asset.characterId) === String(characterId) && asset.assetRole === 'character-sheet')).filter(Boolean);
        const lockedCharacterSheets = individualCharacterSheets.length ? individualCharacterSheets : (character ? [{ url: character, role: 'cast bible' }] : []);
        const isMicroDrama = activeTemplate === 'microDrama';
        if (isMicroDrama) {
          if (lockContinuity) for (const sheet of lockedCharacterSheets) {
            const identity = characters.find((item) => String(item.id) === String(sheet.characterId));
            omniReferences.push({ url: sheet.url, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, role: identity ? `locked cast ${identity.name}` : 'locked cast' });
          }
          const usedLocationIds = [...new Set(segmentFrames.flatMap(({ beat }) => beat.locationIds || []))];
          for (const locationId of usedLocationIds) {
            const image = locationReferences.get(String(locationId));
            if (image) omniReferences.push({ url: image, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, role: `location ${locationId}` });
          }
        } else {
          if (activeTemplate === 'productAd' && productReferenceAssets.length) {
            omniReferences.push({ url: productReferenceAssets[0].url, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, role: 'exact product appearance' });
          } else if (lockContinuity) {
            for (const sheet of lockedCharacterSheets) omniReferences.push({ url: sheet.url, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, role: sheet.role || 'character' });
          }
          const usedLocationIds = [...new Set(segmentFrames.flatMap(({ beat }) => beat.locationIds || []))];
          for (const locationId of usedLocationIds) {
            const locationAsset = currentStoryAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.assetRole === 'location-reference')
              || currentStoryAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.referenceType === 'location' && asset.assetRole === 'reference-upload');
            if (locationAsset && omniReferences.length < 2) omniReferences.push({ url: locationAsset.url, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, role: `location ${locationId}` });
          }
          segmentFrames.slice(1, lockContinuity ? 3 : 4).forEach((frame) => {
            if (frame.image) omniReferences.push({ url: frame.image, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, beat: frame.beat });
          });
        }
        const referenceDirection = omniReferences.filter((reference) => reference.role).map((reference) => `${reference.tag} is the locked ${reference.role} reference. Match its identity, design, layout, and visual details.`).join(' ');
        const priorHandoff = index > 0 ? plan.clips?.[index - 1]?.handoff : null;
        let continuationFrame = null;
        if (isMicroDrama && priorHandoff?.type === 'continuation') {
          updateWorkspace({ stageMessage: `Matching scene ${index + 1} to the end of the previous scene...` });
          try {
            const frameResponse = await fetch(getApiUrl('/api/ugc/pipeline-c/extract-ending-frame'), { method: 'POST', headers: await getAuthHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ videoUrl: clips[index - 1], storyId, clipIndex: index }) });
            const frameData = await frameResponse.json().catch(() => ({}));
            if (!frameResponse.ok || !frameData.frame) throw new Error(frameData.error || `Could not prepare the continuation frame for clip ${index + 1}.`);
            continuationFrame = frameData.frame;
            addAsset({ kind: 'Images', title: `Clip ${index} ending frame - continuation`, url: continuationFrame, badge: 'CONTINUITY FRAME', assetRole: 'continuity-frame', clipIndex: index });
          } catch (frameFailure) {
            console.warn(`[Pipeline C] Ending-frame extraction failed for clip ${index + 1}; continuing from the Argon handoff and cast/location references:`, frameFailure.message);
            updateWorkspace({ stageMessage: `Continuing scene ${index + 1} from the saved story and cast/location references.` });
          }
        }
        const isLiveActionContinuation = isMicroDrama && Boolean(continuationFrame);
        const useOpeningKeyframe = !isMicroDrama && Boolean(leadFrame?.image);
        const firstAction = isLiveActionContinuation
          ? 'Start from the supplied actual ending frame of the preceding clip and continue the same uninterrupted action, preserving who holds each prop, blocking, eyelines, screen direction, emotional state, wardrobe, product orientation, and lighting. Do not replay the previous action or dialogue.'
          : useOpeningKeyframe
            ? 'Use the provided generated keyframe as the exact opening composition and smoothly move the camera (zoom in, zoom out, push-in, pull-back, pan, or orbit) through any referenced beat keyframes in storyboard order.'
            : priorHandoff?.type === 'continuation'
              ? 'Continue directly from the preceding clip’s planned ending state: preserve action, prop ownership, blocking, eyelines, screen direction, emotion, wardrobe, product orientation, lighting, and audio perspective. No ending still was available, so use the locked cast/location/product references and this written handoff. Do not replay the previous action or dialogue.'
              : priorHandoff?.type === 'intentional_cut'
                ? 'This is an intentional cut. Start a fresh composition in the new scene using its location reference; preserve cast identity, product appearance and relevant story facts, but do not imitate the previous clip ending.'
                : 'Begin directly as a cinematic live-action shot. Use attached cast, location and product sheets only as visual identity/set/product references; never frame them as a lineup, location board, or opening frame.';
        const motionPrompt = `${visualDirection}\nTopic: ${topic}\nStory arc: ${plan.storyArc || ''}\nClip ${index + 1} of ${segments.length}. ${priorHandoff ? `Planned handoff: ${JSON.stringify(priorHandoff)}.` : ''}\n${timeline}\n${referenceDirection}\n[Audio: ${audioDirection}]\n${firstAction} Generate exactly ${segmentPlan.duration} seconds in ${activeAspectRatio === '16:9' ? 'widescreen 16:9' : 'vertical 9:16'}. Keep speaker identity and delivery consistent across clips. No captions, on-screen text, logos, or watermark.`;
        const task = isLiveActionContinuation || useOpeningKeyframe
          ? 'image_to_video'
          : isMicroDrama
            ? (omniReferences.length ? 'reference_to_video' : 'text_to_video')
            : 'image_to_video';
        const response = await fetch(getApiUrl('/api/omni-i2v'), { method: 'POST', headers: await getAuthHeaders({ 'Content-Type': 'application/json' }), signal: productionController.signal, body: JSON.stringify({ model: 'gemini-omni-1.2-flash', task, image: isLiveActionContinuation ? continuationFrame : useOpeningKeyframe ? leadFrame.image : undefined, voice: selectedVoiceId, voiceName: googlePrebuiltVoice, seed: storyVoiceSeed, ref_images: omniReferences.map(({ url, slot, tag, role }) => ({ url, slot, tag, role })), multiReferenceMode: omniReferences.length > 0, prompt: motionPrompt, motionPrompt, duration: segmentPlan.duration, aspectRatio: activeAspectRatio, resolution: activeResolution, generateAudio: true, storyId, assetRole: 'omni-segment', assetTitle: segments.length === 1 ? `${template.name} final video` : `${template.name} segment ${index + 1}`, clipIndex: index + 1, finalCut: segments.length === 1, beatIds: segmentFrames.map((item) => item.beat.id), nodeId: `pipeline_c_${activeTemplate}_${Date.now()}_${index}` }) });
        const data = await response.json().catch(() => ({}));
        const videoUrl = data.videoUrl || data.url || data.urls?.[0];
        if (!response.ok || !videoUrl) throw new Error(data.error || `Could not create video section ${index + 1}.`);
        clips[index] = videoUrl;
        addAsset({ kind: 'Videos', title: segments.length === 1 ? `${template.name} final video` : `${template.name} segment ${index + 1} · ${segmentPlan.duration}s`, url: videoUrl, prompt: motionPrompt, beatId: leadFrame.beat.id, beatIds: segmentFrames.map((item) => item.beat.id), badge: segments.length === 1 ? 'FINAL CUT · OMNI AUDIO' : 'OMNI FLASH 1.2 · AUDIO', assetRole: 'omni-segment', clipIndex: index + 1, finalCut: segments.length === 1, duration: segmentPlan.duration, nativeAudio: true });
        updateWorkspace({ stageMessage: `Created video section ${index + 1} of ${segments.length}.` });
      }

      const existingFinalAsset = options.resume ? (readWorkspace().assets || []).find((asset) => asset.storyId === storyId && asset.kind === 'Videos' && asset.finalCut && /^https:\/\//i.test(asset.url || '')) : null;
      let finalVideoUrl = existingFinalAsset?.url || clips[0];
      if (!existingFinalAsset && clips.length > 1) {
        throwIfStopped();
        setStage('voice', `Joining ${clips.length} video sections into one final video...`);
        const response = await fetch(getApiUrl('/api/ugc/compile-ad'), { method: 'POST', headers: await getAuthHeaders({ 'Content-Type': 'application/json' }), signal: productionController.signal, body: JSON.stringify({ script: { fullScript: plan.voiceover || beats.map((beat) => beat.dialogue).join(' ') || topic }, sceneVideos: clips, nodeId: `pipeline_c_${activeTemplate}_export_${Date.now()}`, storyId, duration: total, nativeAudio: true, aspectRatio: activeAspectRatio, resolution: activeResolution }) });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.taskId) throw new Error(data.error || 'Could not stitch the Omni audiovisual segments.');
        const finalVideo = await waitForExport(data.taskId, (message) => updateWorkspace({ stageMessage: message }), productionController.signal);
        finalVideoUrl = finalVideo.url;
      }
      throwIfStopped();
      const current = readWorkspace();
      const finalAsset = { id: `${Date.now()}-final`, storyId, kind: 'Videos', title: `${total}s - ${topic}`, url: finalVideoUrl, prompt: plan.voiceover || plan.storyArc, badge: 'FINAL CUT · OMNI AUDIO', assetRole: 'final-cut', finalCut: true, duration: total, nativeAudio: true };
      updateWorkspace({ status: 'complete', stageMessage: `Your ${total}s ${template.name} video is ready with its voice and scene sounds.`, pendingProduction: null, voiceoverUrl: null, voice: options.voice || z3dVoice, soundEffectsUrl: null, assets: [finalAsset, ...(current.assets || [])], history: [...(current.history || []), { role: 'assistant', text: `${template.name} video is ready with its spoken lines and scene sounds${clips.length > 1 ? '. The video sections have been joined into one story.' : '.'}` }] });
      setSelected(finalAsset);
      refreshPersistentAssets();
      void persistProjectSnapshot(readWorkspace()).then(() => refreshSavedStories()).catch((saveFailure) => console.warn('[Story workspace] Could not save the finished story:', saveFailure.message));
      setBoardTab('Scenes');
    } catch (failure) {
      if (stopRequestedRef.current || failure?.name === 'AbortError' || productionController.signal.aborted) {
        setError('');
        updateWorkspace({ status: 'interrupted', stageMessage: 'Generation stopped. You can continue from here or delete this story.', error: '' });
        void persistProjectSnapshot(readWorkspace()).catch(() => {});
      } else {
        setError(failure.message || 'Z3D production failed.');
        updateWorkspace({ status: 'error', stageMessage: failure.message || 'Pipeline C production failed.', error: failure.message || 'Z3D production failed.' });
        void persistProjectSnapshot(readWorkspace()).catch(() => {});
      }
    } finally {
      if (productionAbortRef.current === productionController) productionAbortRef.current = null;
      busyRef.current = false;
    }
  };

  runProductionRef.current = runProduction;

  const handleManualScriptFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!/\.(txt|md|fountain)$/i.test(file.name)) {
      setError('Upload a .txt, .md, or .fountain script, or paste it into the script box.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setError('Script files must be smaller than 1 MB.');
      return;
    }
    try {
      const text = await file.text();
      if (!text.trim()) throw new Error('This script file is empty.');
      setManualScriptText(text);
      setManualScriptFileName(file.name);
      setError('');
    } catch (failure) {
      setError(failure.message || 'Could not read this script file.');
    }
  };

  const startManualScriptPlan = () => {
    const script = manualScriptText.trim();
    if (!script || busyRef.current) return;
    const declaredTitle = script.match(/^\s*(?:title|story title)\s*:\s*(.+)$/im)?.[1]?.trim();
    const fileTitle = manualScriptFileName.replace(/\.(txt|md|fountain)$/i, '').replace(/[_-]+/g, ' ').trim();
    const topic = declaredTitle || fileTitle || 'User supplied script';
    const totalDuration = Math.max(3, Math.min(55, parseInt(duration, 10) || 10));
    setError('');
    changeAutoMode(false);
    runProduction(topic, {
      topic,
      plannerInput: script,
      inputType: 'verbatim_script',
      planOnly: true,
      totalDuration,
      durations: beatDurationsFor(totalDuration),
      templateId: selectedTemplate,
      voice: z3dVoice,
      voiceEnabled: z3dVoiceEnabled,
      soundEffectsEnabled,
      userOverrides: { sourceTopic: topic, userApprovedScript: true, source: 'user_supplied_script' },
    });
  };

  const resumeProduction = async () => {
    if (busyRef.current) return;
    setError('');
    await refreshPersistentAssets();
    const current = readWorkspace();
    const savedPending = current.pendingProduction || {};
    const plan = savedPending.plan || current.plan || current.manualDraft?.plan;
    const planDurations = timedDurationsFromPlan(plan);
    const planTotal = planDurations.reduce((sum, value) => sum + Number(value || 0), 0);
    const requestedTotal = Math.max(3, Math.min(55, Number(savedPending.totalDuration || current.totalDuration) || parseInt(duration, 10) || 10));
    const savedDurations = savedPending.durations || current.durations || (current.beats || []).map((beat) => Number(beat.sourceDuration || beat.duration));
    const clampedPlanTotal = Math.max(3, Math.min(55, planTotal || requestedTotal));
    const resumeTotal = plan && isValidBeatSchedule(planDurations, clampedPlanTotal) ? clampedPlanTotal : requestedTotal;
    const resumeDurations = plan && isValidBeatSchedule(planDurations, resumeTotal)
      ? planDurations
      : isValidBeatSchedule(savedDurations, resumeTotal) ? savedDurations.map(Number) : beatDurationsFor(resumeTotal);
    const resumeOptions = {
      ...savedPending,
      topic: savedPending.topic || current.topic || current.manualDraft?.topic || '',
      plannerInput: savedPending.plannerInput || savedPending.topic || current.topic || '',
      storyId: savedPending.storyId || current.activeStoryId,
      totalDuration: resumeTotal,
      durations: resumeDurations,
      templateId: savedPending.templateId || current.templateId || selectedTemplate,
      voice: savedPending.voice || current.voice || z3dVoice,
      voiceEnabled: savedPending.voiceEnabled ?? current.voiceEnabled,
      soundEffectsEnabled: savedPending.soundEffectsEnabled ?? current.soundEffectsEnabled,
      plan: plan || undefined,
      modelUsed: savedPending.modelUsed || current.plannerModel || 'gemini-4-argon',
      resume: Boolean(plan),
      reuseReferences: Boolean(plan),
    };
    if (!resumeOptions.topic) {
      setError('This interrupted project has no saved topic. Start a new prompt to continue.');
      return;
    }
    runProduction(resumeOptions.topic, resumeOptions);
  };

  const persistProjectSnapshot = async (source) => {
    if (!source?.activeStoryId) return;
    const checkpoint = buildPipelineCProjectCheckpoint(source);
    const serialized = JSON.stringify(checkpoint);
    const saveTask = projectSaveQueueRef.current.catch(() => {}).then(async () => {
      if (serialized === lastSavedProjectRef.current) return;
      const saveIsForActiveStory = readWorkspace().activeStoryId === source.activeStoryId;
      if (saveIsForActiveStory) {
        setR2SyncStatus('saving');
        setR2SyncError('');
      }
      try {
        const { data: { session } = {} } = await supabase.auth.getSession();
        if (!session?.access_token || session.user?.id !== storageUserId) throw new Error('Sign in again to save this story to your account.');
        const response = await fetch(getApiUrl('/api/ugc/pipeline-c/project'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ project: checkpoint }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || `Could not save this story (HTTP ${response.status}).`);
        lastSavedProjectRef.current = serialized;
        lastFailedProjectRef.current = '';
        if (readWorkspace().activeStoryId === source.activeStoryId) setR2SyncStatus('saved');
      } catch (failure) {
        lastFailedProjectRef.current = serialized;
        if (readWorkspace().activeStoryId === source.activeStoryId) {
          setR2SyncError(failure.message || 'Could not save this story.');
          setR2SyncStatus('error');
        }
        throw failure;
      }
    });
    projectSaveQueueRef.current = saveTask;
    await saveTask;
  };

  const stopProduction = useCallback(() => {
    stopRequestedRef.current = true;
    productionAbortRef.current?.abort();
    productionAbortRef.current = null;
    busyRef.current = false;
    setError('');
    updateWorkspace({
      status: 'interrupted',
      stageMessage: 'Generation stopped. You can continue from here or delete this story.',
      error: '',
    });
  }, [updateWorkspace]);

  const deleteStory = async (targetStoryId) => {
    const current = readWorkspace();
    const storyId = targetStoryId || current.activeStoryId;
    if (deletingStoryId) return;
    if (busyRef.current && storyId === current.activeStoryId) {
      stopProduction();
    }
    setDeletingStoryId(storyId || 'active');
    setError('');
    setSavedStoriesError('');
    try {
      if (storyId) {
        const { data: { session } = {} } = await supabase.auth.getSession();
        if (session?.access_token) {
          const response = await fetch(getApiUrl(`/api/ugc/pipeline-c/project/${encodeURIComponent(storyId)}`), {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${session.access_token}` },
          });
          if (!response.ok && response.status !== 404) {
            const data = await response.json().catch(() => ({}));
            throw new Error(data.error || `Could not delete this story (HTTP ${response.status}).`);
          }
        }
      }
      setSavedStories((prev) => prev.filter((item) => item.storyId !== storyId));
      setPersistedAssets((prev) => prev.filter((asset) => asset.storyId !== storyId));
      const latest = readWorkspace();
      const remainingAssets = (latest.assets || []).filter((asset) => asset.storyId !== storyId);
      if (!storyId || storyId === latest.activeStoryId) {
        const freshStoryId = `pipeline-c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const nextWorkspace = {
          activeStoryId: freshStoryId,
          topic: '',
          templateId: selectedTemplate,
          templateName: TEMPLATES.find((item) => item.id === selectedTemplate)?.name || 'Zack D 3D',
          status: 'idle',
          stageMessage: 'Ready when you are',
          error: '',
          plan: null,
          storyArc: '',
          script: '',
          beats: [],
          characters: [],
          locationBible: '',
          durations: [],
          totalDuration: parseInt(duration, 10) || 10,
          resolution: videoResolution,
          aspectRatio: videoAspectRatio,
          voice: z3dVoice,
          voiceEnabled: z3dVoiceEnabled,
          soundEffectsEnabled,
          continuityLocked: true,
          sceneEdits: {},
          manualDraft: null,
          pendingProduction: null,
          history: [],
          assets: remainingAssets,
          reusableCharacters: latest.reusableCharacters || [],
          clientUpdatedAt: Date.now(),
        };
        localStorage.setItem(activeWorkspaceStorageKey, JSON.stringify(nextWorkspace));
        lastSavedProjectRef.current = '';
        lastFailedProjectRef.current = '';
        setWorkspace(nextWorkspace);
        setSelected(null);
        setBoardTab('Workflow');
        setManualScriptOpen(false);
        setManualScriptText('');
        setManualScriptFileName('');
        setPrompt('');
        setZ3dInput('');
        setR2SyncStatus('idle');
      } else {
        updateWorkspace({ assets: remainingAssets });
      }
    } catch (failure) {
      setError(userFacingStoryError(failure.message || 'Could not delete this story.'));
    } finally {
      setDeletingStoryId('');
    }
  };

  const startNewStory = async () => {
    if (busyRef.current || startingNewStory) return;
    setStartingNewStory(true);
    setError('');
    setSavedStoriesError('');
    const current = readWorkspace();
    try {
      if (current.activeStoryId) await persistProjectSnapshot(current);
      const nextStoryId = `pipeline-c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const nextWorkspace = {
        activeStoryId: nextStoryId,
        topic: '',
        templateId: selectedTemplate,
        templateName: TEMPLATES.find((item) => item.id === selectedTemplate)?.name || 'Zack D 3D',
        status: 'idle',
        plan: null,
        storyArc: '',
        script: '',
        beats: [],
        characters: [],
        locationBible: '',
        durations: [],
        totalDuration: parseInt(duration, 10) || 10,
        voice: z3dVoice,
        voiceEnabled: z3dVoiceEnabled,
        soundEffectsEnabled,
        continuityLocked: true,
        sceneEdits: {},
        manualDraft: null,
        pendingProduction: null,
        history: [],
        assets: current.assets || [],
        reusableCharacters: current.reusableCharacters || [],
        clientUpdatedAt: Date.now(),
      };
      localStorage.setItem(activeWorkspaceStorageKey, JSON.stringify(nextWorkspace));
      setWorkspace(nextWorkspace);
      await persistProjectSnapshot(nextWorkspace);
      await refreshSavedStories();
      setSelected(null);
      setBoardTab('Workflow');
      setManualScriptOpen(false);
      setManualScriptText('');
      setManualScriptFileName('');
      setPrompt('');
      setZ3dInput('');
    } catch (failure) {
      setError(userFacingStoryError(`Your current story could not be saved: ${failure.message || 'Please retry.'}`));
    } finally {
      setStartingNewStory(false);
    }
  };

  const openSavedStory = async (storyId) => {
    if (!storyId || busyRef.current || openingStoryId) return;
    setSavedStoriesMenuOpen(false);
    setOpeningStoryId(storyId);
    setSavedStoriesError('');
    try {
      const current = readWorkspace();
      if (current.activeStoryId && current.activeStoryId !== storyId) {
        await persistProjectSnapshot(current);
      }
      const { data: { session } = {} } = await supabase.auth.getSession();
      if (!session?.access_token || session.user?.id !== storageUserId) throw new Error('Sign in again to open your saved stories.');
      const response = await fetch(getApiUrl(`/api/ugc/pipeline-c/project/${encodeURIComponent(storyId)}`), {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.project) throw new Error(data.error || `Could not open this story (HTTP ${response.status}).`);
      const restored = { ...data.project, activeStoryId: data.project.storyId || data.project.activeStoryId, assets: Array.isArray(data.project.assets) ? data.project.assets : [] };
      localStorage.setItem(activeWorkspaceStorageKey, JSON.stringify(restored));
      lastSavedProjectRef.current = '';
      lastFailedProjectRef.current = '';
      setWorkspace(restored);
      setSelectedTemplate(restored.templateId || 'zack3d');
      localStorage.setItem(TEMPLATE_SELECTION_KEY, restored.templateId || 'zack3d');
      if (restored.totalDuration) setDuration(`${restored.totalDuration} sec`);
      if (restored.voice) setZ3dVoice(restored.voice);
      setZ3dVoiceEnabled(restored.voiceEnabled === true);
      if (restored.soundEffectsEnabled !== undefined) setSoundEffectsEnabled(restored.soundEffectsEnabled !== false);
      setR2SyncStatus('saved');
      setR2SyncError('');
      setSelected(null);
      setBoardTab('Workflow');
      setManualScriptOpen(false);
    } catch (failure) {
      setSavedStoriesError(userFacingStoryError(failure.message || 'Could not open this saved story.'));
    } finally {
      setOpeningStoryId('');
    }
  };

  const openSavedStories = async () => {
    setSavedStoriesLoading(true);
    setSavedStoriesError('');
    try {
      const current = readWorkspace();
      if (current.activeStoryId && (current.topic || current.script || current.plan)) {
        try {
          lastSavedProjectRef.current = '';
          await persistProjectSnapshot(current);
        } catch (failure) {
          console.warn('[Story workspace] Could not checkpoint the current story before opening the library:', failure.message);
        }
      }
      await refreshSavedStories();
    } finally {
      setSavedStoriesLoading(false);
    }
  };

  useEffect(() => {
    const sync = (event) => {
      if (event.key === activeWorkspaceStorageKey) setWorkspace(readWorkspace());
    };
    window.addEventListener('storage', sync);
    const timer = window.setInterval(() => setWorkspace(readWorkspace()), 1500);
    return () => { window.removeEventListener('storage', sync); window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    const handleGenerate = (event) => runProductionRef.current?.(event.detail?.topic || '', event.detail || {});
    window.addEventListener('z3d-generate', handleGenerate);
    return () => window.removeEventListener('z3d-generate', handleGenerate);
  }, []);

  const addReference = async (event, referenceOptions = {}) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    setIsUploadingReference(true);
    setError('');
    try {
      for (const file of files) {
        const isAudio = file.type.startsWith('audio/');
        const current = readWorkspace();
        const referenceType = isAudio ? undefined : referenceOptions.referenceType || 'character';
        const url = await uploadReferenceImage(file, { ...referenceOptions, storyId: current.activeStoryId, referenceType, assetRole: isAudio ? 'voice-reference' : 'reference-upload' });
        const next = { ...current, clientUpdatedAt: Date.now(), assets: [{ id: `${Date.now()}-${Math.random()}`, storyId: current.activeStoryId || null, kind: isAudio ? 'Audio' : 'Images', title: file.name, url, badge: 'UPLOADED', assetRole: isAudio ? 'voice-reference' : 'reference-upload', ...(isAudio ? {} : { referenceType, referenceTarget: referenceOptions.referenceTarget || 'auto' }) }, ...(current.assets || [])] };
        localStorage.setItem(activeWorkspaceStorageKey, JSON.stringify(next));
        setWorkspace(next);
      }
    } catch (failure) {
      setError(failure.message || 'Could not upload this reference.');
    } finally {
      setIsUploadingReference(false);
    }
  };

  const handleZ3DVoiceoverFile = async (file) => {
    if (!file) return;
    const fType = String(file.type || '').toLowerCase();
    const isMedia = fType.startsWith('audio/') || fType.startsWith('video/') || /\.(mp3|wav|m4a|aac|ogg|flac|opus|mp4|mov|m4v|webm|mkv)$/i.test(String(file.name || ''));
    if (!isMedia) { setError('Choose an audio or video file for voiceover.'); return; }
    setZ3dVoiceEnabled(true);
    setZ3dVoiceoverFile(file);
    setZ3dVoiceoverName(file.name);
    const audioUrl = URL.createObjectURL(file);
    if (voiceoverObjectUrlRef.current) URL.revokeObjectURL(voiceoverObjectUrlRef.current);
    voiceoverObjectUrlRef.current = audioUrl;
    setZ3dVoiceoverUrl(audioUrl);
    updateWorkspace({ voiceoverUrl: null, voiceReferenceFileName: file.name });
    const audioElement = audioPreviewAudioRef.current;
    if (audioElement) {
      audioElement.src = audioUrl;
      audioElement.onloadedmetadata = () => setZ3dVoiceoverDuration(Number.isFinite(audioElement.duration) ? audioElement.duration : 0);
    }
    setIsUploadingReference(true);
    try {
      const current = readWorkspace();
      const url = await uploadReferenceImage(file, { storyId: current.activeStoryId, assetRole: 'voice-reference', assetTitle: `Voice reference - ${file.name}` });
      const next = readWorkspace();
      const asset = { id: `voice-${Date.now()}`, storyId: next.activeStoryId || null, kind: 'Audio', title: `Voice reference - ${file.name}`, url, badge: 'UPLOADED', assetRole: 'voice-reference' };
      updateWorkspace({ voiceReferenceUrl: url, voiceReferenceFileName: file.name, assets: [asset, ...(next.assets || [])] });
    } catch (failure) {
      setError(failure.message || 'Could not save the voice reference to R2.');
    } finally {
      setIsUploadingReference(false);
    }
  };

  const clearProductPhoto = useCallback(() => {
    if (productPhotoObjectUrlRef.current) {
      URL.revokeObjectURL(productPhotoObjectUrlRef.current);
      productPhotoObjectUrlRef.current = null;
    }
    setProductPhotoFile(null);
    setProductPhotoName(null);
    setProductPhotoUrl(null);
    if (productPhotoInputRef.current) productPhotoInputRef.current.value = '';
  }, []);

  const handleProductPhotoFile = useCallback((file) => {
    if (!file) return;
    if (!String(file.type || '').startsWith('image/')) {
      setError('Please upload an image file (PNG, JPG, WEBP) for the product photo.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Product photo must be 10 MB or smaller.');
      return;
    }
    setError('');
    if (productPhotoObjectUrlRef.current) URL.revokeObjectURL(productPhotoObjectUrlRef.current);
    const previewUrl = URL.createObjectURL(file);
    productPhotoObjectUrlRef.current = previewUrl;
    setProductPhotoFile(file);
    setProductPhotoName(file.name);
    setProductPhotoUrl(previewUrl);
  }, []);

  const clearZ3DVoiceover = () => {
    setZ3dVoiceoverFile(null);
    setZ3dVoiceoverName(null);
    setZ3dVoiceoverUrl(null);
    setZ3dVoiceoverDuration(0);
    setZ3dVoiceoverPlaying(false);
    if (voiceoverObjectUrlRef.current) URL.revokeObjectURL(voiceoverObjectUrlRef.current);
    voiceoverObjectUrlRef.current = null;
    updateWorkspace({ voiceoverUrl: null, voiceReferenceUrl: null, voiceReferenceFileName: null });
  };

  const toggleVoiceoverPreview = () => {
    const audio = audioPreviewAudioRef.current;
    if (!audio || !z3dVoiceoverUrl) return;
    audio.src = z3dVoiceoverUrl;
    if (audio.paused) audio.play().then(() => setZ3dVoiceoverPlaying(true)).catch(() => {});
    else { audio.pause(); setZ3dVoiceoverPlaying(false); }
  };

  const openRecreateDialog = (beat) => {
    if (!beat || busyRef.current || recreatingBeatId) return;
    setPendingRecreateBeat(beat);
    setRecreateInstructions('');
  };
  const confirmRecreateBeat = () => {
    const beat = pendingRecreateBeat;
    const instructions = recreateInstructions.trim();
    if (!beat || !instructions) return;
    setPendingRecreateBeat(null);
    setRecreateInstructions('');
    recreateBeat(beat, instructions);
  };

  const recreateBeat = async (beat, changeRequest) => {
    if (!beat || busyRef.current || recreatingBeatId) return;
    if (!String(changeRequest || '').trim()) return;
    busyRef.current = true;
    setRecreatingBeatId(beat.id);
    const current = readWorkspace();
    try {
      const activeTemplate = current.templateId || selectedTemplate;
      const liveAction = isLiveActionTemplate(activeTemplate);
      const template = TEMPLATES.find((item) => item.id === activeTemplate) || TEMPLATES[0];
      const segmentDuration = Number(beat.sourceDuration || beat.duration) || 5;
      const storyAssets = (current.assets || []).filter((asset) => asset.storyId === current.activeStoryId);
      const characters = current.characters || [];
      const castAsset = storyAssets.find((asset) => asset.title === 'Character + visual bible');
      const beatCastAssets = (beat.characterIds || []).map((characterId) => storyAssets.find((asset) => String(asset.characterId) === String(characterId) && asset.assetRole === 'character-sheet')).filter(Boolean);
      if (!beatCastAssets.length && castAsset) beatCastAssets.push(castAsset);
      const beatKeyframe = storyAssets.find((asset) => asset.kind === 'Images' && asset.beatId === beat.id);
      let keyframe = null;
      if (!liveAction) {
        const imagePrompt = `Recreate the Zack D 3D opening keyframe for beat ${beat.id}. Existing visual: ${beat.text}. Required change from the user: ${changeRequest}. Apply this change only to this beat; preserve unrelated story details. Maintain the curiosity-led educational explainer style: polished expressive stylized 3D, smooth clay/plastic material with subtle subsurface scattering, vibrant controlled color, dramatic key and rim lighting, cinematic macro depth of field. Cast: ${characters.map((item) => `${item.name}: ${item.description}`).join('; ')}. Preserve exact design and world continuity from the cast reference${beatKeyframe ? ' and approved scene keyframe' : ''}. Include accurate internal cutaway only when relevant. No text or watermark.`;
        const { data: { session } = {} } = await supabase.auth.getSession();
        const beatLocationAssets = (beat.locationIds || []).map((locationId) => storyAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.assetRole === 'location-reference')
          || storyAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.referenceType === 'location' && asset.assetRole === 'reference-upload')
          || storyAssets.find((asset) => asset.referenceType === 'location' && asset.referenceTarget === 'auto' && asset.assetRole === 'reference-upload')).filter(Boolean);
        const imageResponse = await fetch(getApiUrl('/api/generate-image'), { method: 'POST', headers: await getAuthHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ model: 'gemini-nano-banana-2.1', prompt: imagePrompt, aspect_ratio: current.aspectRatio || videoAspectRatio || '9:16', resolution: '1K', folder: 'z3d-style', projectId: 'z3d-style', pipeline: 'pipeline-c', storyId: current.activeStoryId, userId: session?.user?.id, assetRole: 'keyframe', assetTitle: `Beat ${beat.id} - ${beat.label}`, beatId: beat.id, referenceImages: [...(continuityLocked ? beatCastAssets.map((asset) => asset.url) : []), ...beatLocationAssets.map((asset) => asset.url), ...(beatKeyframe ? [beatKeyframe.url] : [])] }) });
        const imageData = await imageResponse.json().catch(() => ({}));
        keyframe = imageData.url || imageData.imageUrl;
        if (!imageResponse.ok || !keyframe) throw new Error(imageData.error || 'Could not recreate this scene keyframe.');
        addBeatAsset({ kind: 'Images', title: `Beat ${beat.id} - ${beat.label}`, url: keyframe, prompt: imagePrompt, beatId: beat.id, assetRole: 'keyframe', badge: 'KEYFRAME · UPDATED' });
      }
      const lineDirections = (beat.spokenLines || []).map((line) => `${line.speakerId} says "${line.text}" with ${line.delivery || 'natural, emotionally truthful delivery'}`).join('; ');
      const timeline = `${beat.label}: ${beat.text}. Camera: ${beat.cameraMove || 'motivated cinematic framing'}. ${lineDirections} ${beat.narration ? `Narration: ${beat.narration}.` : ''} ${beat.dialogue ? `Dialogue: ${beat.dialogue}.` : ''} ${beat.audio || ''}`;
      const selectedRecreateVoiceId = current.voice || z3dVoice || 'GEMINI-KORE';
      const recreateVoiceOption = VOICE_OPTIONS.find((item) => item.id === selectedRecreateVoiceId);
      const recreateGoogleVoice = resolveGooglePrebuiltVoice(selectedRecreateVoiceId);
      const voiceDirection = recreateVoiceOption ? `Google Gemini prebuilt voice "${recreateGoogleVoice}" (${recreateVoiceOption.persona}, ${recreateVoiceOption.label} accent)` : `Google Gemini prebuilt voice "${recreateGoogleVoice}"`;
      const visualDirection = activeTemplate === 'microDrama'
        ? 'Grounded photoreal vertical micro-drama, never glossy or airbrushed. Natural human skin tones with fine texture/pores, realistic hair and fabric, motivated photographic light. Match facial expression, eye focus, posture and gesture to each exact dialogue line and delivery, with restrained acting and natural evolving reactions. Preserve exact face, body anatomy, wardrobe, props, location and screen direction; correct hands with five plausible fingers each. Use motivated cinematic framing, over-the-shoulder dialogue coverage and matching reverse angles when blocking supports it. Prevent extra/fused limbs, malformed hands, face/body morphing, flicker, ghosting, texture melting, floating props, distorted eyes/teeth, complexion drift and unmotivated cuts.'
        : activeTemplate === 'productAd'
          ? 'Cinematic photoreal vertical product advertisement. Preserve the exact product design, packaging, label/logo/colors and believable hand contact. Show a clear product-relevant benefit through action; do not invent a claim or testimonial. Use motivated over-the-shoulder or POV use, tactile product inserts and a legible payoff. Preserve realistic skin, cast, wardrobe, product and location continuity; avoid malformed anatomy, duplicated product, floating objects and unmotivated cuts.'
          : 'Zack D Films polished stylized 3D explainer with clay/plastic materials, dramatic rim light, macro depth of field and explanatory cutaways when relevant.';
      const speechDirection = current.voiceEnabled !== false ? `Generate native synchronized narration/dialogue in the selected ${voiceDirection} voice, with scene-matched ambience and natural sound effects.` : 'Generate native scene ambience and sound effects without speech.';
      let continuationFrame = null;
      let dramaRefs = [];
      if (liveAction) {
        if (continuityLocked) for (const reference of beatCastAssets) dramaRefs.push({ url: reference.url, slot: dramaRefs.length, tag: `@image${dramaRefs.length + 1}`, role: `locked cast sheet${reference.characterId ? ` for ${reference.characterId}` : ''}` });
        for (const locationId of beat.locationIds || []) {
          const locationAsset = storyAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.assetRole === 'location-reference')
            || storyAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.referenceType === 'location' && asset.assetRole === 'reference-upload')
            || storyAssets.find((asset) => asset.referenceType === 'location' && asset.referenceTarget === 'auto' && asset.assetRole === 'reference-upload');
          if (locationAsset) dramaRefs.push({ url: locationAsset.url, slot: dramaRefs.length, tag: `@image${dramaRefs.length + 1}`, role: `locked location ${locationId}` });
        }
        if (activeTemplate === 'productAd') {
          for (const asset of storyAssets.filter((item) => item.badge === 'UPLOADED' && item.referenceType === 'product')) {
            dramaRefs.push({ url: asset.url, slot: dramaRefs.length, tag: `@image${dramaRefs.length + 1}`, role: `exact product appearance reference${asset.referenceTarget && asset.referenceTarget !== 'auto' ? ` for ${asset.referenceTarget}` : ''}` });
          }
        }
        const beatIndex = (current.beats || []).findIndex((item) => item.id === beat.id);
        const previousBeat = beatIndex > 0 ? current.beats[beatIndex - 1] : null;
        const sharesSceneContinuity = previousBeat && previousBeat.sceneNumber === beat.sceneNumber && (beat.locationIds || []).some((id) => (previousBeat.locationIds || []).includes(id));
        if (sharesSceneContinuity) {
          const priorSegment = storyAssets.find((asset) => asset.kind === 'Videos' && (asset.beatIds || [asset.beatId]).includes(previousBeat.id));
          if (priorSegment) {
            const ids = priorSegment.beatIds || [priorSegment.beatId];
            const segmentBeats = (current.beats || []).filter((item) => ids.includes(item.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
            const priorIndex = segmentBeats.findIndex((item) => item.id === previousBeat.id);
            const timestampSec = segmentBeats.slice(0, priorIndex + 1).reduce((sum, item) => sum + Number(item.sourceDuration || item.duration || 0), 0) - 0.08;
            const frameResponse = await fetch(getApiUrl('/api/ugc/pipeline-c/extract-ending-frame'), { method: 'POST', headers: await getAuthHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ videoUrl: priorSegment.url, timestampSec: Math.max(0, timestampSec), storyId: current.activeStoryId, clipIndex: beat.sceneNumber || beat.id }) });
            const frameData = await frameResponse.json().catch(() => ({}));
            if (frameResponse.ok) continuationFrame = frameData.frame || null;
          }
        }
      }
      const motionPrompt = liveAction
        ? `${visualDirection}\nRecreate only dramatic scene ${beat.sceneNumber || beat.id}, beat ${beat.id}. Existing action: ${timeline}\nRequired change from the user: ${changeRequest}. Apply it only to this beat while retaining all other story facts.\nAct the line delivery precisely through face, eyes, posture and gesture; allow believable anticipation and reaction. Use attached character and location reference sheets strictly as identity and set references; do not show the sheets as an opening frame. ${continuationFrame ? 'Continue from the supplied actual frame of the preceding beat, preserving blocking, prop ownership, eyelines, emotion, wardrobe, and light. Do not repeat prior action or dialogue.' : 'Stage a fresh shot using the locked cast and location references.'}\nKeep body movement anatomically plausible and stable, with correct hands and prop contact. Avoid extra limbs/fingers, malformed hands, face/body morphing, flicker, ghosting, texture melting, floating props, sudden framing/location jumps, and unmotivated cuts. [Audio: ${speechDirection}]\nGenerate exactly ${segmentDuration} seconds in vertical 9:16. No captions, text or watermark.`
        : `${visualDirection}\nRecreate beat ${beat.id}. Existing action: ${timeline}\nRequired change from the user: ${changeRequest}. Apply it only to this beat while preserving the rest of the storyboard.\n[Audio: ${speechDirection}]\nAnimate from the supplied opening keyframe, preserve cast and location references, and generate exactly ${segmentDuration} seconds in vertical 9:16. No captions, text or watermark.`;
      const recreateVoiceSeed = computeStoryVoiceSeed(current.activeStoryId, selectedRecreateVoiceId);
      const finalMotionPrompt = current.voiceEnabled !== false
        ? `${motionPrompt}\n[Voice continuity] Lock vocal identity, timbre, pitch range, accent, and cadence to Google Gemini prebuilt voice "${recreateGoogleVoice}" (seed: ${recreateVoiceSeed}) following the selected ${voiceDirection} direction. Generate this scene's speech and effects natively.`
        : motionPrompt;
      const dramaReferences = liveAction ? dramaRefs : [];
      const recreateTask = liveAction
        ? (dramaReferences.length ? 'reference_to_video' : continuationFrame ? 'image_to_video' : 'text_to_video')
        : 'image_to_video';
      const videoResponse = await fetch(getApiUrl('/api/omni-i2v'), { method: 'POST', headers: await getAuthHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ model: 'gemini-omni-1.2-flash', task: recreateTask, image: liveAction ? continuationFrame : keyframe, voice: selectedRecreateVoiceId, voiceName: recreateGoogleVoice, seed: recreateVoiceSeed, ref_images: liveAction ? dramaRefs : continuityLocked ? beatCastAssets.map((asset, slot) => ({ url: asset.url, slot, tag: `@image${slot + 1}` })) : [], multiReferenceMode: liveAction ? dramaRefs.length > 0 : Boolean(beatCastAssets.length && continuityLocked), prompt: finalMotionPrompt, motionPrompt: finalMotionPrompt, duration: segmentDuration, aspectRatio: current.aspectRatio || videoAspectRatio || '9:16', resolution: current.resolution || videoResolution || '720p', generateAudio: true, storyId: current.activeStoryId, assetRole: 'omni-segment', assetTitle: `Scene ${beat.id} recreated`, beatIds: [beat.id], nodeId: `pipeline_c_${activeTemplate}_segment_${beat.id}_${Date.now()}` }) });
      const videoData = await videoResponse.json().catch(() => ({}));
      const videoUrl = videoData.videoUrl || videoData.url || videoData.urls?.[0];
      if (!videoResponse.ok || !videoUrl) throw new Error(videoData.error || 'Could not recreate this scene motion.');
      const newSegmentAsset = { storyId: current.activeStoryId, kind: 'Videos', title: `${template.name} scene ${beat.id} · ${segmentDuration}s`, url: videoUrl, prompt: finalMotionPrompt, beatId: beat.id, beatIds: [beat.id], badge: 'OMNI FLASH 1.2 · AUDIO · UPDATED', duration: segmentDuration, nativeAudio: true };
      addBeatAsset(newSegmentAsset);
      const refreshed = readWorkspace();
      const refreshedStoryAssets = (refreshed.assets || []).filter((asset) => asset.storyId === refreshed.activeStoryId);
      const sceneClips = (refreshed.beats || []).map((item) => {
        const replacement = refreshedStoryAssets.find((asset) => asset.kind === 'Videos' && asset.nativeAudio && String(asset.badge || '').includes('UPDATED') && (asset.beatIds || [asset.beatId]).length === 1 && (asset.beatIds || [asset.beatId]).includes(item.id));
        if (replacement) return { asset: replacement, trim: { start: 0, end: Number(item.sourceDuration || item.duration) || Number(replacement.duration) }, duration: Number(item.sourceDuration || item.duration) || Number(replacement.duration) };
        const original = refreshedStoryAssets.find((asset) => asset.kind === 'Videos' && asset.nativeAudio && !String(asset.badge || '').startsWith('FINAL CUT') && !String(asset.badge || '').includes('UPDATED') && (asset.beatIds || [asset.beatId]).includes(item.id));
        if (!original) return null;
        const ids = original.beatIds || [original.beatId];
        const index = ids.indexOf(item.id);
        const originalBeats = (refreshed.beats || []).filter((candidate) => ids.includes(candidate.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
        const start = originalBeats.slice(0, index).reduce((sum, candidate) => sum + Number(candidate.sourceDuration || candidate.duration || 0), 0);
        const length = Number(item.sourceDuration || item.duration) || 0;
        return { asset: original, trim: { start, end: start + length }, duration: length };
      }).filter(Boolean);
      if (sceneClips.length) {
        setStageForRecreate('motion', `Reassembling the storyboard with scene ${beat.id} updated...`);
        const finalDuration = sceneClips.reduce((sum, clip) => sum + clip.duration, 0);
        let finalVideoUrl = sceneClips.length === 1 && sceneClips[0].trim.start === 0 && sceneClips[0].trim.end >= Number(sceneClips[0].asset.duration || 0) ? sceneClips[0].asset.url : null;
        if (!finalVideoUrl) {
          const exportResponse = await fetch(getApiUrl('/api/ugc/compile-ad'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ script: { fullScript: refreshed.script || refreshed.storyArc || beat.text }, sceneVideos: sceneClips.map((clip) => clip.asset.url), sceneTrims: sceneClips.map((clip) => clip.trim), nodeId: `pipeline_c_scene_export_${beat.id}_${Date.now()}`, storyId: refreshed.activeStoryId, duration: finalDuration, nativeAudio: true, aspectRatio: refreshed.aspectRatio || videoAspectRatio || '9:16', resolution: refreshed.resolution || videoResolution || '720p' }) });
        const exportData = await exportResponse.json().catch(() => ({}));
          if (!exportResponse.ok || !exportData.taskId) throw new Error(exportData.error || 'Could not assemble the updated audiovisual segments.');
          const finalVideo = await waitForExport(exportData.taskId, (message) => updateWorkspace({ stageMessage: message }));
          finalVideoUrl = finalVideo.url;
        }
        const finalAsset = { id: `${Date.now()}-final`, storyId: refreshed.activeStoryId, kind: 'Videos', title: `${finalDuration}s - ${refreshed.topic || template.name} · scene ${beat.id} updated`, url: finalVideoUrl, prompt: refreshed.script, badge: 'FINAL CUT · OMNI AUDIO', duration: finalDuration, nativeAudio: true };
        updateWorkspace({ status: 'complete', stageMessage: `Scene ${beat.id} regenerated and final video is ready.`, voiceoverUrl: null, soundEffectsUrl: null, assets: [finalAsset, ...(readWorkspace().assets || [])] });
        setSelected(finalAsset);
        refreshPersistentAssets();
        setBoardTab('Scenes');
      } else updateWorkspace({ status: 'complete', stageMessage: `Scene ${beat.id} ${activeTemplate === 'microDrama' ? 'motion' : 'keyframe and motion'} regenerated.` });
    } catch (failure) {
      setError(failure.message || 'Could not recreate this scene.');
      updateWorkspace({ status: 'error', stageMessage: `Scene ${beat.id} recreation failed`, error: failure.message || 'Could not recreate this scene.' });
    } finally { busyRef.current = false; setRecreatingBeatId(null); }
  };

  const addBeatAsset = (asset) => { const current = readWorkspace(); updateWorkspace({ assets: [{ id: `${Date.now()}-${Math.random()}`, createdAt: new Date().toISOString(), storyId: current.activeStoryId, ...asset }, ...(current.assets || [])] }); };

  const recreateCharacter = async (character, uploadedFile = null) => {
    if (!character || busyRef.current || recreatingCharacterId) return;
    busyRef.current = true;
    setRecreatingCharacterId(character.id);
    const current = readWorkspace();
    const activeTemplate = current.templateId || selectedTemplate;
    const currentStoryId = current.activeStoryId;
    const priorStatus = current.status;
    try {
      if (!currentStoryId) throw new Error('Create a storyboard before rebuilding a character sheet.');
      updateWorkspace({ status: 'character', pipelineStage: 'character', stageMessage: `Preparing ${character.name}'s character reference...`, error: '' });
      const storyAssets = (current.assets || []).filter((asset) => asset.storyId === currentStoryId);
      const previousSheet = storyAssets.find((asset) => asset.characterId === character.id && asset.assetRole === 'character-sheet')
        || storyAssets.find((asset) => asset.title === 'Character + visual bible');
      const savedUploadedReference = uploadedFile ? null : storyAssets.find((asset) => String(asset.characterId) === String(character.id) && asset.referenceType === 'character' && asset.assetRole === 'reference-upload');
      let uploadedReferenceUrl = savedUploadedReference?.url || null;
      if (uploadedFile) {
        uploadedReferenceUrl = await uploadReferenceImage(uploadedFile, {
          storyId: currentStoryId,
          assetRole: 'reference-upload',
          assetTitle: `${character.name} - uploaded identity reference`,
          referenceType: 'character',
          referenceTarget: String(character.id),
          characterId: String(character.id),
        });
        addBeatAsset({ kind: 'Images', title: `${character.name} - uploaded identity reference`, url: uploadedReferenceUrl, prompt: `User supplied identity reference for ${character.name}`, badge: 'UPLOADED', referenceType: 'character', referenceTarget: String(character.id), characterId: character.id, assetRole: 'reference-upload' });
      }
      const liveAction = isLiveActionTemplate(activeTemplate);
      const styleDirection = liveAction
        ? `Grounded photoreal human character reference for ${activeTemplate === 'productAd' ? 'a product advertisement' : 'a short drama'}. Preserve real natural skin tone, fine skin texture and pores, realistic hair and fabric, subtle natural expressions, and motivated photographic lighting. No gloss, airbrush, beauty filter, plastic skin, or AI-slop anatomy.`
        : 'Zack D Films stylized 3D character reference using tactile clay/plastic materials, expressive but stable proportions, vivid controlled color, warm key light and cool rim light. No accidental realism shift or malformed anatomy.';
      const identityDirection = uploadedReferenceUrl
        ? `${uploadedFile ? 'Use only the newly uploaded photo' : 'Use only the saved uploaded identity photo'} as the identity source. It replaces the previous character appearance completely. Preserve this photo’s recognizable face, complexion, hair and distinctive features; adapt them to the selected template style. Ignore any older generated sheet or previously uploaded face.`
        : 'Use the current approved character sheet as the identity reference. Preserve the character exactly; change only details explicitly requested in the character description.';
      const promptText = `Recreate one standalone character continuity sheet for ${character.name} in the ${TEMPLATES.find((item) => item.id === activeTemplate)?.name || 'selected'} template. Character description: ${character.description}. ${identityDirection} Show the same character in full-body front, side and three-quarter views plus a compact natural expression row, on a plain neutral background. Keep face, age, hair, skin tone, body proportions, outfit, accessories and character-owned props consistent. ${styleDirection} Correct anatomy with exactly two arms, two hands and plausible fingers. No extra limbs, fused hands, distorted face or eyes, text, labels or watermark.`;
      const { data: { session } = {} } = await supabase.auth.getSession();
      const response = await fetch(getApiUrl('/api/generate-image'), {
        method: 'POST',
        headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ model: 'gemini-nano-banana-2.1', prompt: promptText, aspect_ratio: current.aspectRatio || videoAspectRatio || '9:16', resolution: '1K', folder: 'z3d-style', projectId: 'z3d-style', pipeline: 'pipeline-c', storyId: currentStoryId, userId: session?.user?.id, assetRole: 'character-sheet', assetTitle: `Character - ${character.name}`, characterId: character.id, referenceImages: uploadedReferenceUrl ? [uploadedReferenceUrl] : [previousSheet?.url].filter(Boolean) }),
      });
      const data = await response.json().catch(() => ({}));
      const imageUrl = data.url || data.imageUrl;
      if (!response.ok || !imageUrl) throw new Error(data.error || `Could not recreate ${character.name}'s character sheet.`);
      addBeatAsset({ kind: 'Images', title: `Character - ${character.name}`, url: imageUrl, prompt: promptText, characterId: character.id, assetRole: 'character-sheet', badge: 'CHARACTER SHEET - UPDATED' });
      const hasFinalVideo = (readWorkspace().assets || []).some((asset) => asset.storyId === currentStoryId && asset.kind === 'Videos' && String(asset.badge || '').startsWith('FINAL CUT'));
      updateWorkspace({ status: hasFinalVideo ? 'complete' : 'draft', pipelineStage: 'character', stageMessage: `${character.name}'s character sheet is updated and ready for new scene generations.`, error: '' });
      refreshPersistentAssets();
      setBoardTab('Cast');
    } catch (failure) {
      setError(failure.message || `Could not recreate ${character.name}'s character sheet.`);
      updateWorkspace({ status: priorStatus === 'complete' ? 'complete' : 'error', pipelineStage: 'character', stageMessage: `Character sheet update failed for ${character.name}.`, error: failure.message || 'Could not recreate this character.' });
    } finally {
      busyRef.current = false;
      setRecreatingCharacterId(null);
    }
  };

  const getWorkspaceLocations = (current = readWorkspace()) => {
    const plannedLocations = current.plan?.locations;
    if (Array.isArray(plannedLocations) && plannedLocations.length) return plannedLocations;
    return [{
      locationId: 'location-1',
      name: 'Primary location',
      description: current.locationBible || 'Describe the story location, its layout, materials, lighting, and defining landmarks.',
    }];
  };

  const saveLocationPlan = (current, locations, planOverrides = {}) => {
    const locationBible = locations.map((location) => `${location.name || location.locationId}: ${location.description || ''}`).join('\n');
    const plan = { ...(current.plan || current.manualDraft?.plan || {}), locations, locationBible, ...planOverrides };
    const manualDraft = current.manualDraft ? { ...current.manualDraft, plan } : current.manualDraft;
    const pendingProduction = current.pendingProduction ? { ...current.pendingProduction, plan } : current.pendingProduction;
    updateWorkspace({ plan, locationBible, ...(manualDraft ? { manualDraft } : {}), ...(pendingProduction ? { pendingProduction } : {}) });
    return plan;
  };

  const addStoryLocation = () => {
    const current = readWorkspace();
    const locations = getWorkspaceLocations(current);
    const location = {
      locationId: `location-${Date.now()}`,
      name: `New location ${locations.length + 1}`,
      description: 'Describe this location’s layout, materials, lighting, and defining landmarks.',
    };
    saveLocationPlan(current, [...locations, location]);
    setBoardTab('Cast');
  };

  const updateStoryLocation = (locationId, change) => {
    const current = readWorkspace();
    const patch = typeof change === 'string' ? { description: change } : change || {};
    const locations = getWorkspaceLocations(current).map((location) => String(location.locationId) === String(locationId) ? { ...location, ...patch } : location);
    saveLocationPlan(current, locations);
  };

  const toggleLocationScene = (locationId, beatId, enabled) => {
    const current = readWorkspace();
    const beatIndex = (current.beats || []).findIndex((beat) => String(beat.id) === String(beatId));
    if (beatIndex < 0) return;
    const nextIds = (ids = []) => {
      const values = new Set(ids.map(String));
      if (enabled) values.add(String(locationId));
      else values.delete(String(locationId));
      return [...values];
    };
    const plan = { ...(current.plan || current.manualDraft?.plan || {}) };
    for (const key of ['scenes', 'beats']) {
      if (Array.isArray(plan[key]) && plan[key][beatIndex]) {
        plan[key] = plan[key].map((scene, index) => index === beatIndex ? { ...scene, locationIds: nextIds(scene.locationIds) } : scene);
      }
    }
    const beats = current.beats.map((beat, index) => index === beatIndex ? { ...beat, locationIds: nextIds(beat.locationIds) } : beat);
    const manualDraft = current.manualDraft ? { ...current.manualDraft, plan } : current.manualDraft;
    const pendingProduction = current.pendingProduction ? { ...current.pendingProduction, plan } : current.pendingProduction;
    updateWorkspace({ plan, beats, ...(manualDraft ? { manualDraft } : {}), ...(pendingProduction ? { pendingProduction } : {}) });
  };

  const recreateLocation = async (location, uploadedFile = null) => {
    if (!location?.locationId || busyRef.current || recreatingLocationId) return;
    busyRef.current = true;
    setRecreatingLocationId(location.locationId);
    const current = readWorkspace();
    const activeTemplate = current.templateId || selectedTemplate;
    const currentStoryId = current.activeStoryId;
    const priorStatus = current.status;
    try {
      if (!currentStoryId) throw new Error('Create a storyboard before rebuilding a location reference.');
      updateWorkspace({ status: 'character', pipelineStage: 'character', stageMessage: `Preparing ${location.name || location.locationId} location reference...`, error: '' });
      const storyAssets = (current.assets || []).filter((asset) => asset.storyId === currentStoryId);
      const previousLocationSheet = storyAssets.find((asset) => String(asset.locationId) === String(location.locationId) && asset.assetRole === 'location-reference');
      const savedUploadedReference = uploadedFile ? null : storyAssets.find((asset) => String(asset.locationId) === String(location.locationId) && asset.referenceType === 'location' && asset.assetRole === 'reference-upload');
      let uploadedReferenceUrl = savedUploadedReference?.url || null;
      if (uploadedFile) {
        uploadedReferenceUrl = await uploadReferenceImage(uploadedFile, {
          storyId: currentStoryId,
          assetRole: 'reference-upload',
          assetTitle: `${location.name || location.locationId} - uploaded location reference`,
          referenceType: 'location',
          referenceTarget: String(location.locationId),
          locationId: String(location.locationId),
        });
        addBeatAsset({ kind: 'Images', title: `${location.name || location.locationId} - uploaded location reference`, url: uploadedReferenceUrl, prompt: `User supplied location reference for ${location.name || location.locationId}`, badge: 'UPLOADED', referenceType: 'location', referenceTarget: String(location.locationId), locationId: location.locationId, assetRole: 'reference-upload' });
      }
      const liveAction = isLiveActionTemplate(activeTemplate);
      const visualStyle = liveAction
        ? 'Photoreal cinematic live-action location, natural practical lighting, believable real-world materials and photographic exposure; no glossy CGI or over-processed look.'
        : 'Zack D Films stylized 3D environment with tactile clay/plastic materials, expressive shapes, controlled color, warm key light, cool rim light, and macro depth of field.';
      const referenceDirection = uploadedReferenceUrl
        ? `${uploadedFile ? 'The newly uploaded image' : 'The saved uploaded location image'} is the sole and primary layout reference. Replace the old location design with this place. Match its architecture, layout, fixtures, palette, and defining landmarks; do not use prior generated location images.`
        : previousLocationSheet?.url
          ? 'Use the approved location reference as the continuity base. Change only details specified in the location description.'
          : 'Create the location directly from the supplied description.';
      const promptText = `Create one standalone location continuity reference for the ${TEMPLATES.find((item) => item.id === activeTemplate)?.name || 'selected'} story. Location: ${location.name || location.locationId}. Description: ${location.description || current.locationBible || ''}. ${referenceDirection} Show the environment only with no characters, no collage, no contact sheet, and no text. Preserve stable architecture, entrances, windows, furniture, prop positions, camera geography, palette, and motivated light direction so multiple scenes can be filmed in the same place. ${visualStyle} Vertical 9:16 establishing view, clean composition, no labels or watermark.`;
      const { data: { session } = {} } = await supabase.auth.getSession();
      const response = await fetch(getApiUrl('/api/generate-image'), {
        method: 'POST',
        headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          model: 'gemini-nano-banana-2.1', prompt: promptText, aspect_ratio: current.aspectRatio || videoAspectRatio || '9:16', resolution: '1K', folder: 'z3d-style',
          projectId: 'z3d-style', pipeline: 'pipeline-c', storyId: currentStoryId, userId: session?.user?.id,
          assetRole: 'location-reference', assetTitle: `Location - ${location.name || location.locationId}`,
          locationId: location.locationId,
          referenceImages: uploadedReferenceUrl ? [uploadedReferenceUrl] : [previousLocationSheet?.url].filter(Boolean),
        }),
      });
      const data = await response.json().catch(() => ({}));
      const imageUrl = data.url || data.imageUrl;
      if (!response.ok || !imageUrl) throw new Error(data.error || `Could not recreate ${location.name || location.locationId}.`);
      addBeatAsset({ kind: 'Images', title: `Location - ${location.name || location.locationId}`, url: imageUrl, prompt: promptText, locationId: location.locationId, assetRole: 'location-reference', badge: 'LOCATION REFERENCE - UPDATED' });
      const hasFinalVideo = (readWorkspace().assets || []).some((asset) => asset.storyId === currentStoryId && asset.kind === 'Videos' && String(asset.badge || '').startsWith('FINAL CUT'));
      updateWorkspace({ status: hasFinalVideo ? 'complete' : 'draft', pipelineStage: 'character', stageMessage: `${location.name || location.locationId} location reference is updated and ready for scene generations.`, error: '' });
      refreshPersistentAssets();
      setBoardTab('Cast');
    } catch (failure) {
      setError(failure.message || `Could not recreate ${location.name || 'this location'}.`);
      updateWorkspace({ status: priorStatus === 'complete' ? 'complete' : 'error', pipelineStage: 'character', stageMessage: `Location reference update failed for ${location.name || location.locationId}.`, error: failure.message || 'Could not recreate this location.' });
    } finally {
      busyRef.current = false;
      setRecreatingLocationId(null);
    }
  };

  const toggleReusableCharacter = (character) => {
    const current = readWorkspace();
    const storyAssets = (current.assets || []).filter((asset) => asset.storyId === current.activeStoryId && asset.kind === 'Images');
    const sheet = storyAssets.find((asset) => asset.characterId === character.id && asset.assetRole === 'character-sheet')
      || (characters.length === 1 ? storyAssets.find((asset) => asset.title === 'Character + visual bible') : null);
    if (!sheet?.url) {
      setError(`Recreate ${character.name}'s individual character sheet first, then save it for new projects.`);
      setBoardTab('Cast');
      return;
    }
    const saved = current.reusableCharacters || [];
    const savedIndex = saved.findIndex((item) => (item.characterId === character.id && item.sourceStoryId === current.activeStoryId) || item.character?.name === character.name);
    const alreadySaved = savedIndex >= 0;
    const reusableCharacters = alreadySaved
      ? saved.filter((_, index) => index !== savedIndex)
      : [...saved, { characterId: character.id, character: { ...character }, url: sheet.url, assetTitle: sheet.title, sourceAssetId: sheet.id, sourceStoryId: current.activeStoryId }];
    updateWorkspace({ reusableCharacters });
    setError('');
  };
  const setStageForRecreate = (status, stageMessage) => updateWorkspace({ status, pipelineStage: status, stageMessage, error: '' });

  const changeAutoMode = (enabled) => {
    setAutoMode(enabled);
    localStorage.setItem(AUTO_MODE_KEY, String(enabled));
  };
  const updateManualDraftScript = (script) => {
    const current = readWorkspace();
    if (!current.manualDraft) return;
    updateWorkspace({ manualDraft: { ...current.manualDraft, script }, script });
  };
  const applyManualHookSuggestion = (suggestion) => {
    const draft = readWorkspace().manualDraft;
    const hook = String(suggestion || '').trim();
    if (!draft || !hook) return;
    const lines = String(draft.script || '').split('\n');
    let openingIndex = lines.findIndex((line) => /^\s*[^:\n]{1,80}:\s+\S/.test(line));
    if (openingIndex < 0 && draft.inputType === 'verbatim_script') {
      const cueIndex = lines.findIndex((line) => {
        const value = line.trim();
        return /^[A-Z][A-Z0-9 ._'()-]{0,40}$/.test(value) && !/^(?:INT\.|EXT\.|INT\/EXT\.|EST\.|CUT TO|FADE)/.test(value);
      });
      if (cueIndex >= 0) openingIndex = lines.findIndex((line, index) => index > cueIndex && line.trim() && !/^\s*[([]/.test(line));
    }
    if (openingIndex < 0) openingIndex = lines.findIndex((line) => line.trim() && !/^\s*(?:INT\.|EXT\.|INT\/EXT\.|EST\.|CUT TO:|FADE IN:|FADE OUT\.)/i.test(line) && !/^\s*[([]/.test(line));
    if (openingIndex < 0) openingIndex = lines.findIndex((line) => line.trim());
    if (openingIndex < 0) lines.push(hook);
    else {
      const line = lines[openingIndex];
      const speaker = line.match(/^([^:\n]{1,80}:\s*)/);
      const prefix = speaker?.[0] || '';
      const body = line.slice(prefix.length);
      const sentence = body.match(/^(.+?[.!?])(?=\s|$)([\s\S]*)$/);
      const punctuation = /[.!?…]$/.test(hook) ? '' : '?';
      const remainder = sentence ? sentence[2].trimStart() : '';
      lines[openingIndex] = `${prefix}${hook}${punctuation}${remainder ? ` ${remainder}` : ''}`;
    }
    updateManualDraftScript(lines.join('\n'));
  };
  const updateManualVisualNotes = (visualNotes) => {
    const current = readWorkspace();
    if (!current.manualDraft) return;
    updateWorkspace({ manualDraft: { ...current.manualDraft, visualNotes } });
  };
  const reviseManualDraft = (revisionNote) => {
    const draft = readWorkspace().manualDraft;
    if (!draft || !revisionNote.trim()) return;
    const plannerInput = `Original brief: ${draft.topic}\nCurrent script draft:\n${draft.script}\n\nUser revision request:\n${revisionNote.trim()}\n\nRevise the script and timed scene plan to follow the user's request. Keep the same selected template and duration.`;
    runProduction(draft.topic, { topic: draft.topic, plannerInput, planOnly: true, storyId: draft.storyId, totalDuration: draft.totalDuration, durations: draft.durations, templateId: draft.templateId, voice: draft.voice, voiceEnabled: draft.voiceEnabled, soundEffectsEnabled: draft.soundEffectsEnabled, userOverrides: { sourceTopic: draft.topic, revisionRequest: revisionNote.trim() } });
  };
  const prepareManualReferences = () => {
    const draft = readWorkspace().manualDraft;
    if (!draft) return;
    const scriptChanged = draft.script.trim() !== String(draft.sourceScript ?? draft.plan?.voiceover ?? '').trim();
    const inputType = scriptChanged ? 'verbatim_script' : draft.inputType || 'topic_or_brief';
    runProduction(draft.topic, {
      topic: draft.topic,
      plannerInput: scriptChanged ? draft.script : inputType === 'verbatim_script' ? draft.sourceScript : draft.topic,
      inputType,
      userOverrides: scriptChanged ? { sourceTopic: draft.topic, userApprovedScript: true } : {},
      plan: scriptChanged ? undefined : draft.plan,
      modelUsed: draft.modelUsed,
      stopAfterReferences: true,
      storyId: draft.storyId,
      totalDuration: draft.totalDuration,
      durations: draft.durations,
      templateId: draft.templateId,
      voice: draft.voice,
      voiceEnabled: draft.voiceEnabled,
      soundEffectsEnabled: draft.soundEffectsEnabled,
      visualNotes: draft.visualNotes || '',
    });
  };
  const generateManualVideo = () => {
    const draft = readWorkspace().manualDraft;
    if (!draft) return;
    const scriptChanged = draft.script.trim() !== String(draft.sourceScript ?? draft.plan?.voiceover ?? '').trim();
    if (scriptChanged) return prepareManualReferences();
    runProduction(draft.topic, { topic: draft.topic, plannerInput: draft.topic, plan: draft.plan, modelUsed: draft.modelUsed, reuseReferences: true, storyId: draft.storyId, totalDuration: draft.totalDuration, durations: draft.durations, templateId: draft.templateId, voice: draft.voice, voiceEnabled: draft.voiceEnabled, soundEffectsEnabled: draft.soundEffectsEnabled });
  };

  useEffect(() => () => { if (voiceoverObjectUrlRef.current) URL.revokeObjectURL(voiceoverObjectUrlRef.current); }, []);

  const manualDraft = workspace.manualDraft || null;
  const isManualProductAd = manualDraft?.templateId === 'productAd';
  const manualHookSuggestions = Array.isArray(manualDraft?.hookSuggestions) ? manualDraft.hookSuggestions : Array.isArray(manualDraft?.plan?.hookSuggestions) ? manualDraft.plan.hookSuggestions : [];
  const manualScriptChanged = Boolean(manualDraft && manualDraft.script.trim() !== String(manualDraft.sourceScript ?? manualDraft.plan?.voiceover ?? '').trim());
  const manualVisualChange = Boolean(manualDraft?.visualNotes?.trim());
  const manualNeedsReferenceRefresh = Boolean(manualDraft && (workspace.assets || []).some((asset) => asset.badge === 'UPLOADED' && asset.kind === 'Images' && (!asset.storyId || asset.storyId === manualDraft.storyId) && !(manualDraft.referenceUrls || []).includes(asset.url)));
  const manualAction = manualDraft?.stage === 'references_ready' && !manualScriptChanged && !manualVisualChange && !manualNeedsReferenceRefresh ? generateManualVideo : prepareManualReferences;
  const manualActionLabel = manualDraft?.stage !== 'references_ready' ? (manualDraft?.inputType === 'verbatim_script' ? 'Create cast & location sheets' : 'Create character sheets') : manualScriptChanged || manualVisualChange || manualNeedsReferenceRefresh ? 'Rebuild character sheets' : 'Generate video';
  const manualUploadedReferences = manualDraft ? (workspace.assets || []).filter((asset) => asset.badge === 'UPLOADED' && asset.kind === 'Images' && (!asset.storyId || asset.storyId === manualDraft.storyId)) : [];
  const [mobileAiTab, setMobileAiTab] = useState('chat');
  const handleMobileDownload = async (targetItem = activePreviewItem) => {
    const itemToDownload = targetItem?.url ? targetItem : activePreviewItem;
    if (!itemToDownload?.url) return;
    const filename = `${String(itemToDownload.title || workspace.topic || 'AI_Studio_Reel').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40)}.${itemToDownload.kind === 'Images' ? 'png' : 'mp4'}`;
    try {
      const response = await fetch(itemToDownload.url);
      if (!response.ok) throw new Error('Direct fetch failed');
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    } catch {
      const link = document.createElement('a');
      const url = itemToDownload.url;
      link.href = url.includes('?') ? `${url}&download=1` : `${url}?download=1`;
      link.download = filename;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const workspaceView = (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-[#0a0b0e] text-white lg:flex-row">
      {/* MOBILE ONLY (< lg): Top 2-Tab Switcher (Chat & Edit vs Preview & Gallery) aligned next to top-left AppleDockNav */}
      <div className="lg:hidden shrink-0 pt-2 pb-1.5 pl-[64px] pr-2.5 bg-[#0A0B0E] border-b border-[#222736] z-30 flex items-center">
        <div className="grid h-[38px] flex-1 grid-cols-2 gap-1 rounded-xl border border-[#242938] bg-[#12141C] p-1">
          <button
            type="button"
            onClick={() => setMobileAiTab('chat')}
            aria-pressed={mobileAiTab === 'chat'}
            className={`h-full rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              mobileAiTab === 'chat'
                ? 'bg-[#D5FF40] text-[#0A0B0E] shadow-xs'
                : 'text-[#949EBA] hover:text-white'
            }`}
          >
            <MessageSquare size={12} />
            <span>Chat &amp; Edit</span>
            {beats.length > 0 && (
              <span
                className={`mono text-[9px] px-1.5 py-0.2 rounded-full ${
                  mobileAiTab === 'chat'
                    ? 'bg-[#0A0B0E]/15 text-[#0A0B0E]'
                    : 'bg-[#1C1F2B] text-[#D5FF40]'
                }`}
              >
                {beats.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileAiTab('preview');
              if (!savedStories.length && !savedStoriesLoading) {
                void openSavedStories();
              }
            }}
            aria-pressed={mobileAiTab === 'preview'}
            className={`h-full rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              mobileAiTab === 'preview'
                ? 'bg-[#D5FF40] text-[#0A0B0E] shadow-xs'
                : 'text-[#949EBA] hover:text-white'
            }`}
          >
            <Film size={12} />
            <span>Preview &amp; Gallery</span>
            {activePreviewItem && (
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  mobileAiTab === 'preview'
                    ? 'bg-[#0A0B0E]'
                    : 'bg-[#00FF87] animate-pulse'
                }`}
              />
            )}
          </button>
        </div>
      </div>

      {/* DESKTOP ONLY (lg+): Left Assets & Templates Sidebar */}
      <aside className="hidden lg:flex w-full shrink-0 flex-col border-b border-white/[.08] bg-[#0e0f11] lg:max-h-none lg:w-[250px] lg:border-b-0 lg:border-r xl:w-[285px]">
        <div className="flex h-[52px] shrink-0 items-center justify-between border-b border-white/[.08] px-4"><div><div className="text-[11px] font-semibold">Assets</div><div className="mt-0.5 text-[9px] text-white/35">Your saved story assets</div></div><label className={`grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/55 hover:text-white ${isUploadingReference ? 'cursor-wait opacity-50' : 'cursor-pointer'}`} title={isUploadingReference ? 'Saving reference...' : 'Upload asset'}><ImagePlus size={14}/><input type="file" accept="image/*,audio/*" multiple className="hidden" disabled={isUploadingReference} onChange={addReference}/></label></div>
        <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/[.06] px-3 py-2">{FILTERS.map((item) => <button key={item} onClick={() => setFilter(item)} className={`shrink-0 rounded-lg px-2 py-1.5 text-[8px] ${filter === item ? 'bg-white/[.09] text-white' : 'text-white/35 hover:text-white/70'}`}>{item}{item === 'All assets' && <span className="ml-1 text-white/35">{galleryAssets.length}</span>}</button>)}</div>
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-3">{visibleAssets.length ? <div className="grid grid-cols-2 gap-2">{visibleAssets.map((asset) => <button key={asset.id} onClick={() => setSelected(asset)} className="group overflow-hidden rounded-xl border border-white/[.08] bg-[#151619] text-left hover:border-white/20"><div className="relative aspect-[4/5] overflow-hidden bg-black">{asset.kind === 'Videos' ? <video src={asset.url} className="h-full w-full object-cover" muted/> : asset.kind === 'Audio' ? <div className="flex h-full items-center justify-center"><Icon3DSoundWave className="w-7 h-7"/></div> : <img src={asset.url} alt={asset.title} className="h-full w-full object-cover"/>}<span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-1 text-[6px] font-bold text-white/80">{userFacingAssetBadge(asset.badge)}</span></div><div className="truncate px-2 py-1.5 text-[8px] text-white/65">{asset.title}</div></button>)}</div> : <div className="grid h-full min-h-[120px] place-items-center rounded-xl border border-dashed border-white/[.09] text-center text-[9px] text-white/35">Your images, scenes, and audio will appear here.</div>}</div>
        <div className="shrink-0 border-t border-white/[.07] px-3 py-3"><div className="mb-2 text-[8px] uppercase tracking-[.16em] text-white/35">Choose a video template</div><div className="space-y-1.5">{TEMPLATES.map((template) => { const active = selectedTemplate === template.id; return <button key={template.id} type="button" aria-pressed={active} onClick={() => chooseTemplate(template.id)} className={`flex w-full items-center gap-2 rounded-xl border p-2.5 text-left transition ${active ? 'border-[#d2ff58]/50 bg-[#d2ff58]/[.08] text-white shadow-[inset_2px_0_0_#d2ff58]' : 'border-white/[.08] bg-white/[.02] text-white/55 hover:border-white/20 hover:text-white/80'}`}><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${active ? 'bg-[#d2ff58]/15 text-[#d2ff58]' : 'bg-white/[.05] text-white/45'}`}>{template.icon}</span><span className="min-w-0 flex-1"><span className="block text-[9px] font-semibold">{template.name}</span><span className="mt-0.5 block text-[7px] text-white/35">{template.subtitle}</span></span>{active && <Check size={13} className="shrink-0 text-[#d2ff58]"/>}</button>; })}</div><div className="mt-2 text-[7px] text-white/30">Template switches story structure, image prompts, motion and native audio direction.</div></div>
      </aside>

      {/* MOBILE ONLY (< lg): Tab 2 — Video + Download + History Drop-up */}
      {mobileAiTab === 'preview' && (
        <div className="lg:hidden flex-1 min-h-0 flex flex-col bg-[#08090D] overflow-hidden px-3 pt-2.5 pb-3 gap-2.5 relative">
          {/* 1. VIDEO PREVIEW STAGE */}
          <div className="flex-1 min-h-0 flex flex-col rounded-2xl border border-[#222736] bg-[#0B0D13] p-2.5 shadow-[0_16px_40px_rgba(0,0,0,0.65)]">
            <div className="relative w-full mx-auto flex-1 min-h-0 rounded-xl overflow-hidden border border-[#1E2330] bg-[#050608] flex items-center justify-center">
              {activePreviewItem?.kind === 'Videos' ? (
                <>
                  <video
                    ref={previewVideoRef}
                    key={activePreviewItem.id}
                    src={activePreviewItem.url}
                    playsInline
                    muted={previewMuted}
                    className="h-full w-full object-contain"
                    onPlay={() => setIsPreviewPlaying(true)}
                    onPause={() => setIsPreviewPlaying(false)}
                    onTimeUpdate={(event) => setPreviewTime(event.currentTarget.currentTime)}
                    onLoadedMetadata={(event) => {
                      setPreviewDuration(event.currentTarget.duration || Number(activePreviewItem.duration) || 0);
                      setPreviewTime(0);
                    }}
                    onEnded={() => setIsPreviewPlaying(false)}
                  />
                  <CaptionLayerOverlay
                    words={aiStudioCaptionWords}
                    currentTime={previewTime}
                    styleId={captionStyleId}
                    sizeScale={captionSizeScale}
                    captionYPercent={captionYPercent}
                    hideCaptions={hideCaptions}
                  />
                </>
              ) : activePreviewItem?.kind === 'Images' ? (
                <img
                  src={activePreviewItem.url}
                  alt={activePreviewItem.title || 'Selected visual'}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-center px-4 py-8">
                  <div className="w-11 h-11 rounded-2xl bg-[#14161D] border border-[#2A2E3D] flex items-center justify-center mb-2.5 text-[#D5FF40]">
                    <Film size={20} />
                  </div>
                  <p className="text-xs font-bold text-white">No video selected</p>
                  <button
                    type="button"
                    onClick={() => setMobileAiTab('chat')}
                    className="mt-3 px-4 py-1.5 rounded-full bg-[#D5FF40] text-[#0A0B0E] text-[11px] font-bold cursor-pointer"
                  >
                    Create in Chat
                  </button>
                </div>
              )}
            </div>

            {/* 2. DOWNLOAD BAR */}
            {activePreviewItem && (
              <div className="mt-2.5 flex items-center justify-between gap-2">
                {activePreviewItem.kind === 'Videos' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const video = previewVideoRef.current;
                        if (!video) return;
                        if (video.paused) video.play().catch(() => {});
                        else video.pause();
                      }}
                      className="h-10 px-4 rounded-xl bg-[#141722] border border-[#262B3D] text-white text-xs font-bold inline-flex items-center gap-2 active:scale-95 transition cursor-pointer shrink-0"
                    >
                      {isPreviewPlaying ? (
                        <Pause size={13} />
                      ) : (
                        <Play size={13} className="fill-current" />
                      )}
                      <span>{isPreviewPlaying ? 'Pause' : 'Play'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCCStudio((prev) => !prev)}
                      className={`h-10 px-3.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 active:scale-95 transition cursor-pointer shrink-0 ${
                        showCCStudio
                          ? 'bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40]'
                          : 'bg-[#141722] border-[#262B3D] text-[#D5FF40]'
                      }`}
                      title="Open CC Subtitle Studio"
                    >
                      <MessageSquare size={13} />
                      <span>CC</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleMobileDownload}
                  className="h-10 flex-1 rounded-xl bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(213,255,64,0.28)] active:scale-[0.98] transition cursor-pointer"
                >
                  <Download size={14} />
                  <span>{activePreviewItem.kind === 'Images' ? 'Download Image' : 'Download MP4'}</span>
                </button>
              </div>
            )}
          </div>

          {/* 3. HISTORY DROP-UP */}
          {mobileHistoryOpen && (
            <>
              <div
                className="fixed inset-0 z-20 bg-black/40"
                onClick={() => setMobileHistoryOpen(false)}
              />
              <div className="absolute inset-x-3 bottom-[56px] z-30 max-h-[55vh] overflow-y-auto custom-scrollbar rounded-2xl border border-[#262B3D] bg-[#0B0D13]/95 backdrop-blur-xl p-3 shadow-[0_-16px_40px_rgba(0,0,0,0.75)]">
                {savedStoriesLoading && savedStories.length === 0 ? (
                  <div className="flex items-center justify-center gap-2 py-4 text-[11px] text-[#8E97B0]">
                    <Loader2 size={13} className="animate-spin text-[#D5FF40]" />
                    <span>Loading history…</span>
                  </div>
                ) : savedStories.length > 0 ? (
                  <div className="space-y-1.5">
                    {savedStories.map((story) => {
                      const isCurrent = story.storyId === workspace.activeStoryId;
                      const isOpening = openingStoryId === story.storyId;
                      return (
                        <div
                          key={story.storyId}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition ${
                            isCurrent
                              ? 'bg-[#D5FF40]/12 border-[#D5FF40]'
                              : 'bg-[#12151F] border-[#1F2433]'
                          }`}
                        >
                          <button
                            type="button"
                            disabled={busy || Boolean(openingStoryId) || Boolean(deletingStoryId)}
                            onClick={() => {
                              setMobileHistoryOpen(false);
                              void openSavedStory(story.storyId);
                            }}
                            className="flex items-center justify-between gap-2.5 min-w-0 flex-1 text-left cursor-pointer disabled:opacity-50"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-7 h-7 rounded-lg grid place-items-center shrink-0 ${
                                  isCurrent
                                    ? 'bg-[#D5FF40] text-[#0A0B0E]'
                                    : 'bg-[#0A0B0E] text-[#C0C2B8] border border-[#262B3D]'
                                }`}
                              >
                                {isOpening ? (
                                  <Loader2 size={11} className="animate-spin" />
                                ) : (
                                  <Play size={11} className="fill-current ml-0.5" />
                                )}
                              </span>
                              <span
                                className={`text-xs font-semibold truncate ${
                                  isCurrent ? 'text-[#D5FF40]' : 'text-white'
                                }`}
                              >
                                {story.topic || 'Untitled story'}
                              </span>
                            </div>
                            <span className="mono text-[9.5px] text-[#8E97B0] shrink-0">
                              {Number(story.totalDuration) > 0 ? `${story.totalDuration}s` : 'Saved'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(deletingStoryId)}
                            onClick={() => void deleteStory(story.storyId)}
                            title="Delete story"
                            aria-label={`Delete ${story.topic || 'saved story'}`}
                            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white/40 hover:bg-rose-500/20 hover:text-rose-200 transition cursor-pointer disabled:opacity-40"
                          >
                            {deletingStoryId === story.storyId ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : galleryAssets.filter((a) => a.kind === 'Videos').length > 0 ? (
                  <div className="space-y-1.5">
                    {galleryAssets
                      .filter((a) => a.kind === 'Videos')
                      .map((videoAsset) => {
                        const isCurrent = activePreviewItem?.id === videoAsset.id;
                        return (
                          <button
                            key={videoAsset.id}
                            type="button"
                            onClick={() => {
                              setSelected(videoAsset);
                              setMobileHistoryOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl border text-left transition cursor-pointer ${
                              isCurrent
                                ? 'bg-[#D5FF40]/12 border-[#D5FF40]'
                                : 'bg-[#12151F] border-[#1F2433]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-7 h-7 rounded-lg grid place-items-center shrink-0 ${
                                  isCurrent
                                    ? 'bg-[#D5FF40] text-[#0A0B0E]'
                                    : 'bg-[#0A0B0E] text-[#C0C2B8] border border-[#262B3D]'
                                }`}
                              >
                                <Play size={11} className="fill-current ml-0.5" />
                              </span>
                              <span
                                className={`text-xs font-semibold truncate ${
                                  isCurrent ? 'text-[#D5FF40]' : 'text-white'
                                }`}
                              >
                                {videoAsset.title || 'Generated Video'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#647087] py-4 text-center">
                    No stories in history yet.
                  </p>
                )}
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileHistoryOpen((prev) => !prev)}
            aria-expanded={mobileHistoryOpen}
            className="shrink-0 relative z-30 flex items-center justify-between rounded-2xl border border-[#222736] bg-[#0B0D13] px-3.5 py-2.5 text-left transition hover:border-[#2E354B] cursor-pointer"
          >
            <div className="flex items-center gap-2 text-[#949EBA]">
              <Clock size={13} className="text-[#D5FF40]" />
              <span className="mono text-[10px] font-bold uppercase tracking-wider text-white">
                History
              </span>
              {savedStories.length > 0 && (
                <span className="mono text-[10px] px-1.5 py-0.5 rounded-md bg-white/[0.06] text-[#8E97B0]">
                  {savedStories.length}
                </span>
              )}
            </div>
            <ChevronUp
              size={15}
              className={`text-[#8E97B0] transition-transform duration-200 ${
                mobileHistoryOpen ? 'rotate-180 text-[#D5FF40]' : ''
              }`}
            />
          </button>
        </div>
      )}

      <main className={`${mobileAiTab === 'preview' ? 'hidden lg:flex' : 'flex'} relative min-h-0 min-w-0 flex-1 flex-col`} style={{backgroundImage:'radial-gradient(ellipse 62% 280px at 50% 100%, rgba(213,255,64,0.10), transparent 72%), linear-gradient(rgba(148,158,186,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(148,158,186,0.035) 1px, transparent 1px)',backgroundSize:'100% 280px, 20px 20px, 20px 20px'}}>
        <div className="min-h-0 flex-1 overflow-hidden p-2 sm:p-3">
          {manualScriptOpen && !busy ? <section className="mx-auto flex h-full w-full max-w-4xl min-h-0 flex-col overflow-hidden rounded-2xl border border-white/[.09] bg-[#101114]/95 shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-white/[.08] px-5 py-4"><div><div className="flex items-center gap-2 text-[8px] font-semibold uppercase tracking-[.18em] text-amber-300"><Icon3DScript className="w-3.5 h-3.5"/> Manual script input</div><h2 className="mt-1 text-base font-semibold">Bring your own script</h2><p className="mt-1 text-[9px] text-white/45">{TEMPLATES.find((item) => item.id === selectedTemplate)?.name} · {parseInt(duration, 10) || 10}s · paste dialogue or upload a text script</p></div><button type="button" onClick={() => setManualScriptOpen(false)} className="rounded-lg border border-white/10 px-3 py-1.5 text-[8px] text-white/55 transition hover:border-white/25 hover:text-white">Close</button></div>
            <div className="custom-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
              <div className="rounded-xl border border-sky-300/10 bg-sky-300/[.04] p-3 text-[9px] leading-relaxed text-white/65">Paste the full script, including character dialogue, scene headings, and action directions, or upload a <span className="text-sky-100">.txt, .md, or .fountain</span> file. The planner will keep the dialogue in order, fit the scenes to your selected length, and identify the characters, places, and props for the selected style.</div>
              <div className="flex flex-wrap items-center justify-between gap-3"><div className="text-[9px] text-white/45">Dialogue format tips: <span className="text-white/65">MAYA: We have to leave.</span> or use screenplay character cues on their own line.</div><label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-sky-400/25 bg-sky-500/10 px-3 text-[8px] font-semibold text-sky-200 transition hover:bg-sky-500/20"><Icon3DUpload className="w-3.5 h-3.5"/> Upload script<input type="file" accept=".txt,.md,.fountain,text/plain,text/markdown" className="hidden" onChange={handleManualScriptFile}/></label></div>
              {manualScriptFileName && <div className="text-[8px] text-white/40">Loaded: <span className="text-white/70">{manualScriptFileName}</span></div>}
              <label className="block"><span className="mb-2 block text-[9px] font-semibold text-white/65">Script and dialogue <span className="font-normal text-white/35">· editable before planning</span></span><textarea value={manualScriptText} onChange={(event) => { setManualScriptText(event.target.value); if (manualScriptFileName) setManualScriptFileName(''); }} rows={16} maxLength={60000} className="custom-scrollbar min-h-[280px] w-full resize-y rounded-xl border border-white/[.1] bg-[#090a0c] p-4 font-mono text-[11px] leading-6 text-white/85 outline-none transition focus:border-[#d2ff58]/45" placeholder={'INT. KITCHEN - NIGHT\n\nMAYA: Did you hear that?\n\nA glass rolls to the edge of the counter...'} /></label>
              <div className="flex items-center justify-between text-[8px] text-white/35"><span>Spoken text stays in order; scene directions guide visuals and continuity.</span><span>{manualScriptText.length.toLocaleString()} / 60,000</span></div>
              {error && <div role="alert" className="rounded-lg border border-rose-300/20 bg-rose-300/[.06] px-3 py-2 text-[9px] text-rose-100/80">{error}</div>}
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-white/[.08] px-5 py-3"><span className="text-[8px] text-white/40">No images or video are generated until you review the extracted plan and continue.</span><button type="button" disabled={busy || !manualScriptText.trim()} onClick={startManualScriptPlan} className="flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#d2ff58] to-[#b7ed48] px-4 text-[9px] font-bold text-[#15180b] shadow-[0_0_20px_rgba(210,255,88,.12)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"><Icon3DScript className="w-3.5 h-3.5"/>Analyze script & plan</button></div>
          </section> : manualDraft && !busy && workspace.status !== 'error' && workspace.status !== 'interrupted' ? <section className="mx-auto flex h-full w-full max-w-4xl min-h-0 flex-col overflow-hidden rounded-2xl border border-white/[.09] bg-[#101114]/95 shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-white/[.08] px-5 py-4"><div><div className="text-[8px] font-semibold uppercase tracking-[.18em] text-[#d2ff58]">Manual workflow · script review</div><h2 className="mt-1 text-base font-semibold">{manualDraft.stage === 'references_ready' ? 'Review your cast and script' : 'Edit the script before visuals'}</h2><p className="mt-1 text-[9px] text-white/45">{manualDraft.topic} · {manualDraft.totalDuration}s · {TEMPLATES.find((item) => item.id === manualDraft.templateId)?.name}</p></div><span className="rounded-full border border-white/10 px-3 py-1.5 text-[8px] text-white/55">Manual review</span></div>
            <div className="custom-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
              {manualDraft.storyArc && <div className="rounded-xl border border-sky-300/10 bg-sky-300/[.04] p-3"><div className="text-[8px] font-semibold uppercase tracking-wider text-sky-200/70">Story direction</div><p className="mt-1 text-[10px] leading-relaxed text-white/70">{manualDraft.storyArc}</p></div>}
              {manualDraft.inputType === 'verbatim_script' && <div className="rounded-xl border border-[#d2ff58]/15 bg-[#d2ff58]/[.035] p-3"><div className="text-[9px] font-semibold text-white/75">Cast and world extracted from your script</div><div className="mt-2 grid gap-3 sm:grid-cols-3"><div><div className="text-[7px] uppercase tracking-wider text-white/35">Characters</div><div className="mt-1 space-y-1 text-[9px] text-white/70">{(manualDraft.plan?.characters || []).length ? manualDraft.plan.characters.map((character) => <div key={character.characterId || character.name}>{character.name}</div>) : <div className="text-white/35">None identified</div>}</div></div><div><div className="text-[7px] uppercase tracking-wider text-white/35">Locations</div><div className="mt-1 space-y-1 text-[9px] text-white/70">{(manualDraft.plan?.locations || []).length ? manualDraft.plan.locations.map((location) => <div key={location.locationId}>{location.name || location.locationId}</div>) : <div className="text-white/35">None identified</div>}</div></div><div><div className="text-[7px] uppercase tracking-wider text-white/35">Story props</div><div className="mt-1 space-y-1 text-[9px] text-white/70">{(manualDraft.plan?.props || []).length ? manualDraft.plan.props.map((prop) => <div key={prop.propId}>{prop.name || prop.propId}</div>) : <div className="text-white/35">None identified</div>}</div></div></div></div>}
              {manualHookSuggestions.length > 0 && <section className="rounded-xl border border-[#d2ff58]/15 bg-[#d2ff58]/[.035] p-3"><div className="mb-2 text-[9px] font-semibold text-white/75">Hook suggestions <span className="font-normal text-white/40">· select one to replace the opening line</span></div><div className="grid gap-2">{manualHookSuggestions.slice(0, 3).map((hook, index) => <button key={`${index}-${hook}`} type="button" onClick={() => applyManualHookSuggestion(hook)} className="flex items-start justify-between gap-3 rounded-lg border border-white/[.08] bg-black/20 px-3 py-2 text-left transition hover:border-[#d2ff58]/35"><span className="text-[9px] leading-relaxed text-white/75">{hook}</span><span className="shrink-0 pt-0.5 text-[7px] font-semibold uppercase tracking-wide text-[#d2ff58]">Use</span></button>)}</div></section>}
              <label className="block"><span className="mb-2 block text-[9px] font-semibold text-white/65">{manualDraft.inputType === 'verbatim_script' ? 'Original script and dialogue' : 'Voiceover and dialogue script'} <span className="font-normal text-white/35">· edit freely</span></span><textarea value={manualDraft.script} onChange={(event) => updateManualDraftScript(event.target.value)} rows={Math.max(8, Math.min(16, manualDraft.script.split('\n').length + 3))} className="custom-scrollbar min-h-[220px] w-full resize-y rounded-xl border border-white/[.1] bg-[#090a0c] p-4 text-[12px] leading-6 text-white/85 outline-none transition focus:border-[#d2ff58]/45" placeholder="Your script appears here for review." /></label>
              <label className="block"><span className="mb-2 block text-[9px] font-semibold text-white/65">Character and location notes <span className="font-normal text-white/35">· optional, refine between rounds</span></span><textarea value={manualDraft.visualNotes || ''} onChange={(event) => updateManualVisualNotes(event.target.value)} rows={3} className="w-full resize-y rounded-xl border border-white/[.1] bg-[#090a0c] p-3 text-[10px] leading-relaxed text-white/80 outline-none transition focus:border-[#d2ff58]/45" placeholder="Example: Use my uploaded portrait for Kera; keep the short curly hair and denim jacket." /></label>
              <div className="rounded-xl border border-white/[.08] bg-white/[.025] p-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><div className="text-[9px] font-semibold text-white/75">Cast, location{isManualProductAd ? ', and product' : ''} references</div><div className="mt-1 text-[8px] text-white/40">Choose what each upload represents so the planner keeps the right visual details.</div></div><label className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#d2ff58]/25 bg-[#d2ff58]/[.07] px-3 text-[8px] font-semibold text-[#d2ff58] hover:bg-[#d2ff58]/[.12] ${isUploadingReference ? 'cursor-wait opacity-50' : 'cursor-pointer'}`}><ImagePlus size={12}/> {isUploadingReference ? 'Saving reference...' : `Add ${manualReferenceKind} image`}<input type="file" accept="image/*" multiple className="hidden" disabled={isUploadingReference} onChange={(event) => addReference(event, { referenceType: manualReferenceKind, referenceTarget: manualReferenceTarget })}/></label></div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2"><label className="text-[8px] text-white/45">Reference type<select value={manualReferenceKind} onChange={(event) => { setManualReferenceKind(event.target.value); setManualReferenceTarget('auto'); }} className="mt-1 block w-full rounded-lg border border-white/10 bg-[#090a0c] px-2.5 py-2 text-[9px] text-white/80 outline-none focus:border-[#d2ff58]/40"><option value="character">Character</option><option value="location">Location</option>{isManualProductAd && <option value="product">Product</option>}</select></label><label className="text-[8px] text-white/45">Apply to<select value={manualReferenceTarget} onChange={(event) => setManualReferenceTarget(event.target.value)} className="mt-1 block w-full rounded-lg border border-white/10 bg-[#090a0c] px-2.5 py-2 text-[9px] text-white/80 outline-none focus:border-[#d2ff58]/40"><option value="auto">{manualReferenceKind === 'character' ? 'Lead character' : manualReferenceKind === 'product' ? 'All product shots' : 'All locations'}</option>{manualReferenceKind === 'character' ? (manualDraft.plan?.characters || []).map((character) => <option key={character.characterId} value={character.characterId}>{character.name}</option>) : manualReferenceKind === 'product' ? null : (manualDraft.plan?.locations || []).map((location) => <option key={location.locationId} value={location.locationId}>{location.name || location.locationId}</option>)}</select></label></div>
                {manualUploadedReferences.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{manualUploadedReferences.map((asset) => <div key={asset.id} className="flex items-center gap-2 rounded-lg border border-white/[.08] bg-black/20 p-1.5"><img src={asset.url} alt={asset.title} className="h-10 w-8 rounded object-cover"/><span className="max-w-40 truncate text-[8px] text-white/65">{asset.title}</span></div>)}</div>}
              </div>
              {manualDraft.stage === 'references_ready' && <div className="rounded-xl border border-[#d2ff58]/15 bg-[#d2ff58]/[.04] p-3 text-[9px] leading-relaxed text-white/60">Character and location sheets are in the left Assets library. {manualScriptChanged ? 'Your script has changed, so rebuild the sheets to match it.' : 'Review them, then continue when you are ready.'}</div>}
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-white/[.08] px-5 py-3"><span className="text-[8px] text-white/40">Chat messages revise the script; use the notes field for character or location changes.</span><button type="button" disabled={busy || !manualDraft.script.trim()} onClick={manualAction} className="flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#d2ff58] to-[#b7ed48] px-4 text-[9px] font-bold text-[#15180b] shadow-[0_0_20px_rgba(210,255,88,.12)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"><Icon3DPlay className="w-3.5 h-3.5"/>{manualActionLabel}</button></div>
          </section> : <PipelineCStoryboard
            workspace={workspace}
            storageSyncStatus={r2SyncStatus}
            storageSyncError={r2SyncError}
            onRetryStorageSync={retryR2ProjectSave}
            savedStories={savedStories}
            savedStoriesLoading={savedStoriesLoading}
            savedStoriesError={savedStoriesError}
            openingStoryId={openingStoryId}
            onOpenStory={openSavedStory}
            beats={beats}
            assets={assets}
            characters={characters}
            selectedTemplate={selectedTemplate}
            selected={selected}
            setSelected={setSelected}
            boardTab={boardTab}
            setBoardTab={setBoardTab}
            continuityLocked={continuityLocked}
            toggleContinuity={() => updateWorkspace({ continuityLocked: !continuityLocked })}
            busy={busy}
            onStop={stopProduction}
             canResume={Boolean(workspace.pendingProduction || workspace.plan || workspace.topic)}
             onResume={resumeProduction}
            onDeleteStory={deleteStory}
            deletingStoryId={deletingStoryId}
            recreatingBeatId={recreatingBeatId}
            onRecreateBeat={openRecreateDialog}
             recreatingCharacterId={recreatingCharacterId}
             onRecreateCharacter={recreateCharacter}
             recreatingLocationId={recreatingLocationId}
             onRecreateLocation={recreateLocation}
             onAddLocation={addStoryLocation}
             onUpdateLocation={updateStoryLocation}
             onToggleLocationScene={toggleLocationScene}
             onToggleReusableCharacter={toggleReusableCharacter}
            sceneEditFor={sceneEditFor}
            updateSceneEdit={updateSceneEdit}
            applyStoryboardCuts={applyStoryboardCuts}
          />}
        </div>        <div className="shrink-0 border-t border-white/[.08] bg-[#0b0c0e]/95 px-2 pt-1.5">
          {/* MOBILE ONLY (< lg): Template Drop-Up + Auto/Manual above chat bar */}
          <div className="flex lg:hidden items-center justify-between gap-2 px-1 pb-1.5">
            <div className="relative" ref={templateMenuRef}>
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={templateMenuOpen}
                onClick={() => setTemplateMenuOpen((prev) => !prev)}
                className="h-8 px-2.5 rounded-lg border border-white/[0.1] bg-[#14161D] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#d2ff58]/40 transition-colors"
              >
                <span className="text-[#d2ff58] shrink-0">
                  {TEMPLATES.find((item) => item.id === selectedTemplate)?.icon}
                </span>
                <span className="truncate max-w-[130px]">
                  {TEMPLATES.find((item) => item.id === selectedTemplate)?.name || 'Zack D 3D'}
                </span>
                <ChevronDown
                  size={12}
                  className={`text-white/55 transition-transform ${templateMenuOpen ? 'rotate-0' : 'rotate-180'}`}
                />
              </button>

              {templateMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Choose video template"
                  className="absolute bottom-full left-0 mb-1.5 z-50 w-56 rounded-xl border border-white/[0.12] bg-[#14161D] p-1 shadow-[0_16px_40px_rgba(0,0,0,0.75)] backdrop-blur-xl"
                >
                  {TEMPLATES.map((template) => {
                    const active = selectedTemplate === template.id;
                    return (
                      <button
                        key={template.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          chooseTemplate(template.id);
                          setTemplateMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left transition cursor-pointer ${
                          active
                            ? 'bg-[#d2ff58]/15 text-[#d2ff58]'
                            : 'text-white/75 hover:bg-white/[0.05] hover:text-white'
                        }`}
                      >
                        <span className="shrink-0">{template.icon}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[11px] font-semibold truncate">{template.name}</span>
                          <span className="block text-[9px] text-white/45 truncate">{template.subtitle}</span>
                        </span>
                        {active && <Check size={12} className="shrink-0 text-[#d2ff58]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <div className="relative" data-dropup-menu="ratio">
                <button
                  type="button"
                  disabled={busy}
                  aria-haspopup="listbox"
                  aria-expanded={ratioMenuOpen}
                  aria-label="Video aspect ratio"
                  onClick={() => { setResMenuOpen(false); setRatioMenuOpen((prev) => !prev); }}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-sky-400/25 bg-[#14161D] px-2 text-[10px] font-bold text-sky-200 transition hover:border-sky-400/50 cursor-pointer disabled:opacity-40"
                >
                  <span>{videoAspectRatio}</span>
                  <ChevronUp size={10} className={`text-white/55 transition-transform ${ratioMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {ratioMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Video aspect ratio"
                    className="absolute bottom-full right-0 mb-1.5 z-50 w-28 rounded-xl border border-white/[0.12] bg-[#14161D] p-1 shadow-[0_16px_40px_rgba(0,0,0,0.75)] backdrop-blur-xl"
                  >
                    {['9:16', '16:9'].map((ratio) => {
                      const active = videoAspectRatio === ratio;
                      return (
                        <button
                          key={ratio}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setVideoAspectRatio(ratio);
                            updateWorkspace({ aspectRatio: ratio });
                            setRatioMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition cursor-pointer ${
                            active ? 'bg-sky-400/20 text-sky-200' : 'text-white/75 hover:bg-white/[0.05] hover:text-white'
                          }`}
                        >
                          <span>{ratio}</span>
                          {active && <Check size={11} className="text-sky-300" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="relative" data-dropup-menu="res">
                <button
                  type="button"
                  disabled={busy}
                  aria-haspopup="listbox"
                  aria-expanded={resMenuOpen}
                  aria-label="Video output resolution"
                  onClick={() => { setRatioMenuOpen(false); setResMenuOpen((prev) => !prev); }}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-violet-400/25 bg-[#14161D] px-2 text-[10px] font-bold text-violet-200 transition hover:border-violet-400/50 cursor-pointer disabled:opacity-40"
                >
                  <span>{videoResolution}</span>
                  <ChevronUp size={10} className={`text-white/55 transition-transform ${resMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {resMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Video output resolution"
                    className="absolute bottom-full right-0 mb-1.5 z-50 w-28 rounded-xl border border-white/[0.12] bg-[#14161D] p-1 shadow-[0_16px_40px_rgba(0,0,0,0.75)] backdrop-blur-xl"
                  >
                    {['720p', '1080p'].map((res) => {
                      const active = videoResolution === res;
                      return (
                        <button
                          key={res}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setVideoResolution(res);
                            updateWorkspace({ resolution: res });
                            setResMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition cursor-pointer ${
                            active ? 'bg-violet-400/20 text-violet-200' : 'text-white/75 hover:bg-white/[0.05] hover:text-white'
                          }`}
                        >
                          <span>{res}</span>
                          {active && <Check size={11} className="text-violet-300" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {busy && (
                <button
                  type="button"
                  onClick={stopProduction}
                  title="Stop current generation"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2 text-[9px] font-bold text-rose-200 transition hover:bg-rose-500/30 cursor-pointer"
                >
                  <Square size={9} className="fill-current" />
                  <span>Stop</span>
                </button>
              )}
              <div className="flex rounded-lg border border-white/[.09] bg-black/40 p-0.5">
                <button
                  type="button"
                  disabled={busy}
                  aria-pressed={autoMode}
                  onClick={() => changeAutoMode(true)}
                  className={`rounded-md px-2.5 py-1 text-[10px] font-bold transition cursor-pointer ${
                    autoMode ? 'bg-[#d2ff58] text-[#171a0b]' : 'text-white/55'
                  }`}
                >
                  Auto
                </button>
                <button
                  type="button"
                  disabled={busy}
                  aria-pressed={!autoMode}
                  onClick={() => changeAutoMode(false)}
                  className={`rounded-md px-2.5 py-1 text-[10px] font-bold transition cursor-pointer ${
                    !autoMode ? 'bg-[#d2ff58] text-[#171a0b]' : 'text-white/55'
                  }`}
                >
                  Manual
                </button>
              </div>
            </div>
          </div>

          <div className="hidden lg:flex flex-wrap items-center justify-end gap-2 px-3 pb-2 pt-1">
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <div className="relative" data-dropup-menu="ratio">
                <button
                  type="button"
                  disabled={busy}
                  aria-haspopup="listbox"
                  aria-expanded={ratioMenuOpen}
                  aria-label="Video aspect ratio"
                  onClick={() => { setResMenuOpen(false); setRatioMenuOpen((prev) => !prev); }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-sky-400/25 bg-[#14161D] px-2.5 text-[9px] font-bold text-sky-200 transition hover:border-sky-400/50 cursor-pointer disabled:opacity-40"
                >
                  <span>{videoAspectRatio}</span>
                  <ChevronUp size={10} className={`text-white/50 transition-transform ${ratioMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {ratioMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Video aspect ratio"
                    className="absolute bottom-full left-0 mb-1.5 z-50 w-32 rounded-xl border border-white/[0.12] bg-[#14161D] p-1 shadow-[0_16px_40px_rgba(0,0,0,0.75)] backdrop-blur-xl"
                  >
                    {['9:16', '16:9'].map((ratio) => {
                      const active = videoAspectRatio === ratio;
                      return (
                        <button
                          key={ratio}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setVideoAspectRatio(ratio);
                            updateWorkspace({ aspectRatio: ratio });
                            setRatioMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[9px] font-bold transition cursor-pointer ${
                            active ? 'bg-sky-400/20 text-sky-200' : 'text-white/75 hover:bg-white/[0.05] hover:text-white'
                          }`}
                        >
                          <span>{ratio}</span>
                          {active && <Check size={11} className="text-sky-300" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="relative" data-dropup-menu="res">
                <button
                  type="button"
                  disabled={busy}
                  aria-haspopup="listbox"
                  aria-expanded={resMenuOpen}
                  aria-label="Video output resolution"
                  onClick={() => { setRatioMenuOpen(false); setResMenuOpen((prev) => !prev); }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-violet-400/25 bg-[#14161D] px-2.5 text-[9px] font-bold text-violet-200 transition hover:border-violet-400/50 cursor-pointer disabled:opacity-40"
                >
                  <span>{videoResolution}</span>
                  <ChevronUp size={10} className={`text-white/50 transition-transform ${resMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {resMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Video output resolution"
                    className="absolute bottom-full left-0 mb-1.5 z-50 w-32 rounded-xl border border-white/[0.12] bg-[#14161D] p-1 shadow-[0_16px_40px_rgba(0,0,0,0.75)] backdrop-blur-xl"
                  >
                    {['720p', '1080p'].map((res) => {
                      const active = videoResolution === res;
                      return (
                        <button
                          key={res}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setVideoResolution(res);
                            updateWorkspace({ resolution: res });
                            setResMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[9px] font-bold transition cursor-pointer ${
                            active ? 'bg-violet-400/20 text-violet-200' : 'text-white/75 hover:bg-white/[0.05] hover:text-white'
                          }`}
                        >
                          <span>{res}</span>
                          {active && <Check size={11} className="text-violet-300" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="relative" ref={savedStoriesMenuRef}>
                <button type="button" disabled={busy || Boolean(openingStoryId)} title="Choose a saved story to reopen" aria-haspopup="dialog" aria-expanded={savedStoriesMenuOpen} aria-controls="saved-stories-menu" onClick={() => {
                  const shouldOpen = !savedStoriesMenuOpen;
                  setSavedStoriesMenuOpen(shouldOpen);
                  if (shouldOpen && !savedStoriesLoading) void openSavedStories();
                }} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[.035] px-2.5 text-[8px] font-medium text-white/70 transition hover:border-sky-300/30 hover:bg-sky-300/[.06] hover:text-white disabled:opacity-40">{savedStoriesLoading ? <Loader2 size={11} className="animate-spin"/> : <FolderOpen size={11} className="text-sky-200"/>}<span>Saved stories</span>{savedStories.length > 0 && <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[7px] text-white/60">{savedStories.length}</span>}<ChevronDown size={10} className={`text-white/40 transition-transform ${savedStoriesMenuOpen ? 'rotate-180' : ''}`}/></button>
                {savedStoriesMenuOpen && <section id="saved-stories-menu" role="dialog" aria-label="Saved stories" className="absolute bottom-full right-0 z-[100] mb-2 flex max-h-[min(60vh,26rem)] w-[22rem] max-w-[calc(100vw_-_1.5rem)] flex-col overflow-hidden rounded-2xl border border-white/[.12] bg-[#111317]/[.98] shadow-[0_20px_70px_rgba(0,0,0,.65)] backdrop-blur-xl">
                  <header className="flex shrink-0 items-center justify-between border-b border-white/[.08] px-3.5 py-3">
                    <div><div className="text-[10px] font-semibold text-white/90">Saved stories <span className="ml-1 text-white/40">{savedStories.length}</span></div><p className="mt-0.5 text-[8px] text-white/40">Choose a story to reopen or delete.</p></div>
                    <button type="button" onClick={() => setSavedStoriesMenuOpen(false)} aria-label="Close saved stories" className="rounded-md px-2 py-1 text-[8px] text-white/45 transition hover:bg-white/[.07] hover:text-white">Close</button>
                  </header>
                  {savedStoriesError && <p role="alert" className="mx-3 mt-3 rounded-lg border border-rose-300/15 bg-rose-300/[.05] px-2.5 py-2 text-[8px] text-rose-100/80">{savedStoriesError}</p>}
                  <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
                    {savedStoriesLoading && savedStories.length === 0 ? <div className="flex items-center gap-2 px-3 py-5 text-[9px] text-white/45"><Loader2 size={13} className="animate-spin text-sky-200"/>Loading saved stories…</div>
                      : savedStories.length === 0 ? <div className="px-3 py-5 text-[9px] leading-relaxed text-white/45">No saved stories yet. Once a story is saved, it will appear here so you can reopen it later.</div>
                        : <div className="space-y-1">{savedStories.map((story) => {
                          const isCurrentStory = story.storyId === workspace.activeStoryId;
                          const isOpening = openingStoryId === story.storyId;
                          return <div key={story.storyId} className={`flex items-center gap-1.5 rounded-xl border px-2 py-2 transition ${isCurrentStory ? 'border-[#d2ff58]/25 bg-[#d2ff58]/[.06]' : 'border-white/[.06] bg-white/[.025] hover:border-sky-300/25 hover:bg-sky-300/[.045]'}`}>
                            <button type="button" disabled={busy || Boolean(openingStoryId) || Boolean(deletingStoryId)} onClick={() => void openSavedStory(story.storyId)} className="block min-w-0 flex-1 px-1 py-0.5 text-left disabled:cursor-wait disabled:opacity-55 cursor-pointer">
                              <span className="flex items-start justify-between gap-3"><span className="min-w-0 truncate text-[9px] font-semibold text-white/85">{story.topic || 'Untitled story'}</span>{isOpening ? <Loader2 size={11} className="shrink-0 animate-spin text-sky-200"/> : isCurrentStory ? <span className="shrink-0 rounded-full bg-[#d2ff58]/10 px-1.5 py-0.5 text-[7px] font-medium text-[#d2ff58]">Open now</span> : null}</span>
                              <span className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[7px] text-white/45"><span>{story.templateName || 'Zack D 3D'}</span><span aria-hidden="true">·</span><span>{Number(story.totalDuration) > 0 ? `${story.totalDuration}s` : 'Duration not set'}</span><span aria-hidden="true">·</span><span>{savedStoryStatusLabel(story.status)}</span></span>
                              <span className="mt-1 block text-[7px] text-white/30">Saved {formatSavedStoryDate(story.updatedAt)}</span>
                            </button>
                            <button type="button" disabled={Boolean(deletingStoryId)} onClick={() => void deleteStory(story.storyId)} title="Delete saved story" aria-label={`Delete ${story.topic || 'saved story'}`} className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white/40 transition hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer disabled:opacity-40">{deletingStoryId === story.storyId ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}</button>
                          </div>;
                        })}</div>}
                  </div>
                </section>}
              </div>
              {busy && (
                <button type="button" onClick={stopProduction} title="Stop current generation" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 text-[8px] font-bold text-rose-200 transition hover:bg-rose-500/30 hover:text-white cursor-pointer">
                  <Square size={9} className="fill-current" />
                  <span>Stop</span>
                </button>
              )}
              <button type="button" disabled={busy || startingNewStory} onClick={startNewStory} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d2ff58]/30 bg-[#d2ff58]/[.06] px-2.5 text-[8px] font-semibold text-[#d2ff58] transition hover:border-sky-300/40 hover:bg-[#d2ff58]/[.1] disabled:opacity-40"><span className="grid h-5 w-5 place-items-center rounded-md bg-gradient-to-br from-[#e2ff79] via-[#b7ee48] to-sky-300 text-[#14170b] shadow-[0_0_9px_rgba(210,255,88,.2)]">{startingNewStory ? <Loader2 size={11} className="animate-spin"/> : <Plus size={12}/>}</span>New story</button>
              <div className="flex rounded-lg border border-white/[.09] bg-black/30 p-0.5"><button type="button" disabled={busy} aria-pressed={autoMode} onClick={() => changeAutoMode(true)} className={"rounded-md px-3 py-1.5 text-[8px] font-semibold transition " + (autoMode ? "bg-[#d2ff58] text-[#171a0b]" : "text-white/45 hover:text-white/75")}>Auto</button><button type="button" disabled={busy} aria-pressed={!autoMode} onClick={() => changeAutoMode(false)} className={"rounded-md px-3 py-1.5 text-[8px] font-semibold transition " + (!autoMode ? "bg-[#d2ff58] text-[#171a0b]" : "text-white/45 hover:text-white/75")}>Manual</button></div>
            </div>
          </div>
          <audio ref={audioPreviewAudioRef} className="hidden" onEnded={() => setZ3dVoiceoverPlaying(false)} />
          <input ref={productPhotoInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => handleProductPhotoFile(event.target.files?.[0])} />
          <StudioInputConsole alignRight hideStorytellerBanner inputAccessory={productPhotoUrl ? (<div className="relative mt-0.5 flex shrink-0 items-center gap-1.5 rounded-xl border border-[#d2ff58]/40 bg-[#d2ff58]/10 p-1 pr-2"><img src={productPhotoUrl} alt={productPhotoName || 'Product photo'} className="h-9 w-9 rounded-lg object-cover border border-white/15" /><div className="min-w-0 max-w-[78px]"><div className="truncate text-[9px] font-bold text-[#d2ff58]">Product</div><div className="truncate text-[8px] text-white/60">{productPhotoName}</div></div><button type="button" onClick={clearProductPhoto} title="Remove product photo" aria-label="Remove product photo" className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-black/60 text-white/75 hover:bg-rose-500/80 hover:text-white transition cursor-pointer"><X size={10} /></button></div>) : (<button type="button" onClick={() => productPhotoInputRef.current?.click()} title="Upload product photo (optional)" className="mt-0.5 flex h-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed border-emerald-400/35 bg-emerald-500/[.07] px-2.5 text-emerald-200 transition hover:border-emerald-400/70 hover:bg-emerald-500/[.14] cursor-pointer"><ImagePlus className="h-3.5 w-3.5" /><span className="text-[8px] font-bold leading-none">Product</span></button>)} inputPlaceholder={workspace.manualDraft ? 'Ask the planner to revise the script or describe cast, product, or location changes...' : selectedTemplate === 'productAd' ? 'Add a product photo or type any product to make it...' : selectedTemplate === 'microDrama' ? 'Describe the dramatic story or type any product to make it...' : 'Describe your Zack D 3D explainer or type any product to make it...'} hideModeSwitch hideTimingPill hideFormatPill hideEnginePill activePopover={activePopover} setActivePopover={setActivePopover} studioMode="create" setStudioMode={() => {}} autoEditTemplate="auto" setAutoEditTemplate={() => {}} engine={z3dEngine} setEngine={setZ3dEngine} format="clay3d" setFormat={() => {}} currentFormat={{label:TEMPLATES.find((item) => item.id === selectedTemplate)?.name || 'Zack D 3D',shortLabel:selectedTemplate === 'microDrama' ? 'DRAMA' : selectedTemplate === 'productAd' ? 'AD' : 'Z3D',swatch:"#D2FF58"}} timing="auto" setTiming={() => {}} voice={z3dVoice} setVoice={setZ3dVoice} voiceEnabled={z3dVoiceEnabled} setVoiceEnabled={setZ3dVoiceEnabled} soundEffectsEnabled={soundEffectsEnabled} setSoundEffectsEnabled={setSoundEffectsEnabled} aspectRatio={videoAspectRatio} setAspectRatio={(ratio) => { setVideoAspectRatio(ratio); updateWorkspace({ aspectRatio: ratio }); }} audioVoiceoverName={z3dVoiceoverName} audioVoiceoverUrl={z3dVoiceoverUrl} audioVoiceoverDuration={z3dVoiceoverDuration} audioVoiceoverPlaying={z3dVoiceoverPlaying} audioVoiceoverOverLimit={false} toggleAudioVoiceoverPreview={toggleVoiceoverPreview} handleClearAudioVoiceover={clearZ3DVoiceover} handleAudioVoiceoverFile={handleZ3DVoiceoverFile} audioPreviewAudioRef={audioPreviewAudioRef} audioFileInputRef={audioFileInputRef} referenceImageName={productPhotoName} referenceImageUrl={productPhotoUrl} handleClearReferenceImage={clearProductPhoto} handleReferenceImageFile={handleProductPhotoFile} referenceImageInputRef={productPhotoInputRef} showEditScript={false} setShowEditScript={() => {}} editScript="" setEditScript={() => {}} setActiveHeaderTab={() => {}} editVideoName={null} editVideoDuration={0} editFileInputRef={null} editVideoFileRef={null} handleEditVideoFile={() => {}} composerAccessory={<div className="flex items-center gap-1.5"><button type="button" title="Paste or upload your own script" onClick={() => { setError(''); setManualScriptOpen(true); }} className="flex h-6.5 sm:h-7 shrink-0 items-center gap-1 rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 text-[10px] font-bold text-amber-200 transition hover:border-amber-400/50 hover:bg-amber-500/15 cursor-pointer"><Icon3DScript className="w-3 h-3"/>Script</button><label title="Output video length" className="relative flex h-6.5 sm:h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-sky-400/25 bg-gradient-to-br from-sky-500/15 to-violet-500/10 px-2.5 text-[10px] font-bold text-white transition hover:border-sky-400/50"><Icon3DClapper className="w-3 h-3"/><select aria-label="Output video length" value={duration} onChange={(event) => setDuration(event.target.value)} className="h-full cursor-pointer appearance-none bg-transparent pr-3.5 text-[10px] font-bold text-white outline-none">{["10 sec","15 sec","20 sec","30 sec","45 sec","55 sec"].map((item) => <option key={item} className="bg-[#17181a]">{item}</option>)}</select><ChevronDown size={10} className="pointer-events-none absolute right-2 text-white/50"/></label></div>} input={embedded ? z3dInput : prompt} setInput={embedded ? setZ3dInput : setPrompt} textareaRef={null} handleSend={() => { const rawText = (embedded ? z3dInput : prompt).trim(); const topic = rawText || (productPhotoFile ? 'Analyze the attached product photo and create a high-craft crazy commercial ad showcasing this product.' : ''); if (!topic || busyRef.current) return; const attachedPhoto = productPhotoFile; if (embedded) setZ3dInput(""); else setPrompt(""); if (attachedPhoto) clearProductPhoto(); runProduction(topic, {topic,templateId:selectedTemplate,voice:z3dVoice,voiceEnabled:z3dVoiceEnabled,voiceoverFile:z3dVoiceoverFile,productPhotoFile:attachedPhoto,resolution:videoResolution,aspectRatio:videoAspectRatio,soundEffectsEnabled}); }} isGenerating={busy} isGeneratingCode={false} generatingStep={workspace.stageMessage||"Ready"} isInternetEnabled={false} audioStyle="" />
        </div>
      </main>
      <aside className="hidden lg:flex relative h-full w-[390px] shrink-0 flex-col overflow-hidden border-l border-white/[.08] bg-[#0e0f11] xl:w-[420px]">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-sky-400/[.08] blur-[80px]"/><div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#d2ff58]/[.07] blur-[80px]"/>
        <div className="relative flex h-[58px] shrink-0 items-center justify-between border-b border-white/[.08] px-4"><div className="flex items-center gap-2.5"><span className="grid h-8 w-8 place-items-center rounded-xl border border-sky-400/25 bg-gradient-to-br from-sky-500/15 to-violet-500/10"><Icon3DPlay className="w-3.5 h-3.5"/></span><div><div className="text-[11px] font-semibold">Final video preview</div><div className="mt-0.5 max-w-[180px] truncate text-[8px] text-white/40">{workspace.topic || 'Your finished story will appear here'}</div></div></div><div className="flex items-center gap-1.5">{activePreviewItem?.url && <button type="button" onClick={() => void handleMobileDownload(activePreviewItem)} title={activePreviewItem.kind === 'Images' ? 'Download Image' : 'Download Video MP4'} className="inline-flex items-center gap-1 rounded-lg border border-[#d5ff40]/40 bg-[#d5ff40]/15 px-2.5 py-1 text-[9px] font-bold text-[#d5ff40] transition hover:bg-[#d5ff40] hover:text-[#0a0b0e] cursor-pointer"><Download size={11}/><span>Download</span></button>}<button type="button" onClick={() => setShowCCStudio((prev) => !prev)} title="CC Subtitles: Change Style, Size & Position" className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[9px] font-bold transition cursor-pointer ${showCCStudio ? 'border-[#d5ff40] bg-[#d5ff40] text-[#0a0b0e] shadow-[0_0_12px_rgba(213,255,64,.35)]' : 'border-amber-400/35 bg-amber-400/10 text-amber-200 hover:border-amber-400/60 hover:bg-amber-400/20'}`}><MessageSquare size={11}/><span>CC</span></button><span className="rounded-lg border border-sky-300/15 bg-sky-300/[.04] px-2 py-1 text-[8px] font-medium text-sky-100/60">{videoAspectRatio} · {videoResolution}</span></div></div>
        <div className="custom-scrollbar relative min-h-0 flex-1 overflow-y-auto p-2 sm:p-3">
          {(() => { const item = selected || assets.find((asset) => asset.kind === 'Videos' && String(asset.badge || '').startsWith('FINAL CUT')) || assets.find((asset) => asset.kind === 'Videos') || assets.find((asset) => asset.kind === 'Images'); return <>
            <div className={`relative mx-auto w-full ${videoAspectRatio === '16:9' ? 'max-w-full' : 'max-w-[360px]'} rounded-[26px] bg-gradient-to-br from-[#d2ff58]/50 via-sky-300/25 to-violet-400/35 p-px shadow-[0_0_36px_rgba(210,255,88,.09),0_20px_70px_rgba(0,0,0,.45)]`}>
              <div className={`relative ${videoAspectRatio === '16:9' ? 'aspect-[16/9]' : 'aspect-[9/16]'} overflow-hidden rounded-[25px] bg-black`}>
                {item?.kind === 'Videos' ? <video ref={previewVideoRef} key={item.id} src={item.url} playsInline muted={previewMuted} onClick={() => { const video = previewVideoRef.current; if (!video) return; if (video.paused) video.play().catch(() => {}); else video.pause(); }} className="h-full w-full cursor-pointer object-contain" onPlay={() => setIsPreviewPlaying(true)} onPause={() => setIsPreviewPlaying(false)} onTimeUpdate={(event) => setPreviewTime(event.currentTarget.currentTime)} onLoadedMetadata={(event) => { setPreviewDuration(event.currentTarget.duration || Number(item.duration) || 0); setPreviewTime(0); }} onEnded={() => setIsPreviewPlaying(false)} /> : item?.kind === 'Images' ? <img src={item.url} alt={item.title || 'Selected visual'} className="h-full w-full object-contain" /> : <div className="flex h-full flex-col items-center justify-center text-center text-[9px] text-white/35"><span className="grid h-12 w-12 place-items-center rounded-2xl border border-sky-400/25 bg-sky-500/10"><Icon3DClapper className="w-6 h-6"/></span><span className="mt-3">Your final video appears here</span><span className="mt-1 text-[7px] text-white/25">Generate a story to preview it</span></div>}
                {item?.kind === 'Videos' && <>
                  <CaptionLayerOverlay
                    words={aiStudioCaptionWords}
                    currentTime={previewTime}
                    styleId={captionStyleId}
                    sizeScale={captionSizeScale}
                    captionYPercent={captionYPercent}
                    hideCaptions={hideCaptions}
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/85 via-black/45 to-transparent"/>
                  <div className="absolute inset-x-2.5 bottom-2.5 z-10 rounded-2xl border border-white/[.14] bg-[#0b0d12]/80 px-3 py-2.5 shadow-[0_12px_32px_rgba(0,0,0,.6)] backdrop-blur-md">
                    <div className="flex items-center gap-2 text-[8px] text-white/65"><span className="tabular-nums">{formatClock(previewTime)}</span><input aria-label="Seek video" type="range" min="0" max={previewDuration || 0} step="0.05" value={Math.min(previewTime, previewDuration || 0)} onChange={(event) => { const value = Number(event.target.value); setPreviewTime(value); if (previewVideoRef.current) previewVideoRef.current.currentTime = value; }} className="h-1 min-w-0 flex-1 cursor-pointer appearance-none rounded-full accent-[#d2ff58]" style={{background:`linear-gradient(to right,#d2ff58 ${previewDuration ? (previewTime / previewDuration) * 100 : 0}%,rgba(255,255,255,.2) 0)`}}/><span className="tabular-nums">{formatClock(previewDuration)}</span></div>
                    <div className="mt-1.5 flex items-center justify-between"><div className="flex items-center gap-1"><button type="button" title="Back 5 seconds" onClick={() => { const video = previewVideoRef.current; if (video) video.currentTime = Math.max(0, video.currentTime - 5); }} className="grid h-7 w-7 place-items-center rounded-xl text-white/70 transition hover:bg-white/[.12] hover:text-white"><RotateCcw size={13}/></button><button type="button" title="Play or pause" onClick={() => { const video = previewVideoRef.current; if (!video) return; if (video.paused) video.play().catch(() => {}); else video.pause(); }} className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-[#d2ff58] to-[#10b981] text-[#090d05] shadow-[0_0_16px_rgba(210,255,88,.35)] transition hover:brightness-110">{isPreviewPlaying ? <Pause size={14} fill="currentColor"/> : <Icon3DPlay className="w-3.5 h-3.5"/>}</button><button type="button" title="Forward 5 seconds" onClick={() => { const video = previewVideoRef.current; if (video) video.currentTime = Math.min(previewDuration || video.duration, video.currentTime + 5); }} className="grid h-7 w-7 place-items-center rounded-xl text-white/70 transition hover:bg-white/[.12] hover:text-white"><RotateCw size={13}/></button></div><span className="min-w-0 flex-1 truncate px-2 text-center text-[8px] font-medium text-white/65">{item.title}</span><div className="flex items-center gap-1"><button type="button" title="CC Subtitles Studio" onClick={() => setShowCCStudio((prev) => !prev)} className={`flex h-7 items-center gap-1 rounded-xl border px-2 text-[9px] font-extrabold transition cursor-pointer ${showCCStudio ? 'border-[#d5ff40] bg-[#d5ff40] text-[#090d05]' : 'border-white/15 bg-white/[.08] text-[#d5ff40] hover:bg-white/[.15]'}`}><span>CC</span></button><button type="button" title="Download video" onClick={() => void handleMobileDownload(item)} className="grid h-7 w-7 place-items-center rounded-xl text-white/70 transition hover:bg-white/[.12] hover:text-[#d5ff40] cursor-pointer"><Download size={13}/></button><button type="button" title={previewMuted ? 'Unmute' : 'Mute'} onClick={() => setPreviewMuted((muted) => !muted)} className="grid h-7 w-7 place-items-center rounded-xl text-white/70 transition hover:bg-white/[.12] hover:text-white">{previewMuted ? <Icon3DMute className="w-3.5 h-3.5"/> : <Icon3DSoundWave className="w-3.5 h-3.5"/>}</button><button type="button" title="Fullscreen" onClick={() => { const video = previewVideoRef.current; if (video?.requestFullscreen) video.requestFullscreen().catch(() => {}); }} className="grid h-7 w-7 place-items-center rounded-xl text-white/70 transition hover:bg-white/[.12] hover:text-white"><Maximize2 size={13}/></button></div></div>
                  </div>
                </>}
              </div>
            </div>
            {workspace.stageMessage && <p className="mx-auto mt-3 max-w-[360px] text-[8px] leading-relaxed text-white/40">{workspace.stageMessage}</p>}
          </>; })()}
        </div>
      </aside>
      <TalkingHeadSubtitleDrawer studio={ccStudioAdapter} />
      {pendingRecreateBeat && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"><section role="dialog" aria-modal="true" aria-labelledby="recreate-scene-title" className="w-full max-w-lg rounded-2xl border border-white/[.12] bg-[#111215] p-5 shadow-[0_24px_100px_rgba(0,0,0,.7)]"><div className="text-[8px] font-semibold uppercase tracking-[.18em] text-[#d2ff58]">Regenerate one scene</div><h2 id="recreate-scene-title" className="mt-2 text-base font-semibold">What should change?</h2><p className="mt-1 text-[9px] leading-relaxed text-white/45">Only scene {pendingRecreateBeat.id} · {pendingRecreateBeat.duration}s will be regenerated, then the updated scene will be stitched back into the full video.</p><textarea autoFocus value={recreateInstructions} onChange={(event) => setRecreateInstructions(event.target.value)} rows={4} placeholder="Example: Make her look worried, pause before speaking, and keep the camera still." className="mt-4 w-full resize-y rounded-xl border border-white/10 bg-black/30 p-3 text-[10px] leading-relaxed text-white/85 outline-none focus:border-[#d2ff58]/45"/><div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setPendingRecreateBeat(null)} className="rounded-lg border border-white/10 px-3 py-2 text-[8px] text-white/60 hover:text-white">Cancel</button><button type="button" disabled={!recreateInstructions.trim() || busy} onClick={confirmRecreateBeat} className="rounded-lg bg-[#d2ff58] px-3 py-2 text-[8px] font-bold text-[#15180b] disabled:opacity-40">Regenerate scene</button></div></section></div>}
    </div>
  );
  if (embedded) return workspaceView;
  return <div className="h-full min-h-0 w-full overflow-hidden bg-[#0b0c0e] text-white">{workspaceView}</div>;
}
