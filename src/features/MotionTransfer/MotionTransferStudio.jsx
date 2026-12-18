import './MotionTransferStudio.css';
import { isMotionApi } from '../../../server/config/motionTransferModels.js';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Download,
  RefreshCw,
  AlertCircle,
  Loader2,
  Trash2,
  ChevronDown,
  ChevronUp,
  Check,
  Shield,
  Plus,
  Film,
  ClipboardPaste,
  Play,
  Sparkles,
  ArrowLeft,
  SlidersHorizontal,
} from 'lucide-react';
import { FilmArt } from './RemixArt';
import { replacements, ReplacementPicker, References } from './RemixReferences';
import { cn } from '../../lib/utils';
import {
  MOTION_TRANSFER_ENGINES,
  estimateMotionTransferShorts,
  getMotionTransferMaxDuration,
  getMotionTransferMinDuration,
  getMotionTransferOutputDuration,
} from '../../../server/config/motionTransferModels';
import MotionVideoSaveButton from '../../components/common/MotionVideoSaveButton';
import { MotionTransferLiveStage, MotionCardGeneratingArt } from './MotionTransferLiveStage';
import { useAppStore } from '../../store';
import { supabase } from '../../lib/supabase';
import { ensureSignedInOrRedirect } from '../../utils/authRedirect';
import { getApiUrl, resolveUrl } from '../../config/apiConfig';
import { useShorts } from '../../hooks/useShorts';
import { canAccessStudioFeature, FEATURE_MIN_TIER } from '../../config/planTiers';
// Vivix (MAYA / vivix-w1.2-auto) is wired and priced (cheaper than Magic 2: 40–12 Coins at 720p,
// 80–24 Coins at 1080p for 5–15s), kept OFF until VIVIX_API_KEY is enabled for production Remix.
const ENABLE_VIVIX_REMIX_ENGINE = false;

const REMIX_ENGINE_OPTIONS = [
  ['muse_2', 'Best quality — 720p only, up to 30s with natural motion & audio.'],
  ['happywan_standard', 'Good for everyday clips with natural movement.'],
  ['happywan_prime', 'Best for subtle expressions and fine details.'],
  ...(ENABLE_VIVIX_REMIX_ENGINE
    ? [['vivix_film', 'Budget-friendly cinema motion transfer for 5–15s clips (720p / 1080p / 2K).']]
    : []),
].map(([id, subtext]) => ({
  id,
  label: MOTION_TRANSFER_ENGINES[id].label,
  tagline: MOTION_TRANSFER_ENGINES[id].tagline || '',
  subtext,
  resolutions: MOTION_TRANSFER_ENGINES[id].supportedResolutions,
}));

const steps = [
  'Uploading video',
  'Analyzing motion',
  'Preparing edits',
  'Rendering video',
  'Restoring audio',
];

function galleryCategory(mode) {
  if (mode === 'object_swap') return 'Object';
  if (mode === 'location_swap') return 'Background';
  return 'Motion';
}

function mapStageToFiveNodeIndex(stage, status) {
  if (status === 'completed') return 5;
  switch (stage) {
    case 'uploading':
      return 0;
    case 'analyzing_motion':
      return 1;
    case 'generating_assets':
    case 'compiling_prompt':
      return 2;
    case 'rendering':
      return 3;
    case 'restoring_audio':
      return 4;
    default:
      return 0;
  }
}

async function getAuthHeaders() {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export default function MotionTransferStudio({ initialMode = 'motion' } = {}) {
  const showToast = useAppStore((s) => s.showToast);
  const userProfile = useAppStore((s) => s.userProfile);
  const storeIsAdmin = useAppStore((s) => s.isAdmin);
  const isAdmin = Boolean(
    storeIsAdmin ||
      userProfile?.role === 'admin' ||
      userProfile?.email === 'premspaw@gmail.com' ||
      userProfile?.email === 'support@zerolens.in',
  );

  const { shorts, refresh: refreshShorts } = useShorts();
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const openProjectVault = useAppStore((s) => s.openProjectVault);
  const isMobileKeyboardOpen = useAppStore((s) => s.isMobileKeyboardOpen);
  const remixInitialData = useAppStore((s) => s.remixInitialData);
  const clearRemixInitialData = useAppStore((s) => s.clearRemixInitialData);
  const hasMotionTransferAccess = canAccessStudioFeature('motion_transfer', userProfile, isAdmin);

  const [openSwapSection, setOpenSwapSection] = useState(() =>
    initialMode === 'object' ? 'object' : 'person',
  );
  const [historyFilter, setHistoryFilter] = useState('all');

  const studioTab = openSwapSection === 'object' ? 'object' : 'motion';
  const target = replacements.find((item) => item.id === openSwapSection);
  const [view, setView] = useState('create');
  const [quoteFailed, setQuoteFailed] = useState(false);
  const [quoteAttempt, retryQuote] = useState(0);

  // Unified Inputs (Mix & Match Character + Location + Object in one pass!)
  const [sourceVideo, setSourceVideo] = useState(null);
  const [videoScan, setVideoScan] = useState(null);
  const scanVersion = useRef(0);
  const [isScanningVideo, setIsScanningVideo] = useState(false);
  const [characterPhotos, setCharacterPhotos] = useState([]);
  const [character2Photos, setCharacter2Photos] = useState([]);
  const [locationPhotos, setLocationPhotos] = useState([]);
  const [objectPhotos, setObjectPhotos] = useState([]);
  const [locationBrief, setLocationBrief] = useState('');
  const [creativeBrief, setCreativeBrief] = useState('');
  const [isCharacterSheet, setIsCharacterSheet] = useState(false);
  const [showSecondPerson, setShowSecondPerson] = useState(false);

  const [engine, setEngine] = useState('muse_2');
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const [resolution, setResolution] = useState('720p');
  const [resMenuOpen, setResMenuOpen] = useState(false);
  const [happyQuote, setHappyQuote] = useState(null);

  // Job & Polling
  const [activeJob, setActiveJob] = useState(null);
  const [recentJobs, setRecentJobs] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [editablePrompt, setEditablePrompt] = useState('');
  const [openDrawer, setOpenDrawer] = useState(null);
  const SUBMIT_COOLDOWN_MS = 40_000;
  const COOLDOWN_STORAGE_KEY = 'zl_motion_transfer_cooldown_until';
  const submitLockRef = useRef(false);
  const [cooldownUntil, setCooldownUntil] = useState(() => {
    try {
      const saved = Number(sessionStorage.getItem('zl_motion_transfer_cooldown_until') || 0);
      return Number.isFinite(saved) && saved > Date.now() ? saved : 0;
    } catch {
      return 0;
    }
  });
  const [cooldownRemainingSec, setCooldownRemainingSec] = useState(() =>
    Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000)),
  );

  useEffect(() => {
    if (!cooldownUntil || cooldownUntil <= Date.now()) {
      setCooldownRemainingSec(0);
      return undefined;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
      setCooldownRemainingSec(left);
      if (left <= 0) {
        setCooldownUntil(0);
        try { sessionStorage.removeItem(COOLDOWN_STORAGE_KEY); } catch { /* ignore */ }
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [cooldownUntil]);

  const startSubmitCooldown = () => {
    const until = Date.now() + SUBMIT_COOLDOWN_MS;
    setCooldownUntil(until);
    setCooldownRemainingSec(Math.ceil(SUBMIT_COOLDOWN_MS / 1000));
    try { sessionStorage.setItem(COOLDOWN_STORAGE_KEY, String(until)); } catch { /* ignore */ }
  };

  const finishedOutputRef = useRef(null);
  const galleryRef = useRef(null);
  const savedAssetIdsRef = useRef(new Set());
  const videoInputRef = useRef(null);
  const charInputRef = useRef(null);
  const char2InputRef = useRef(null);
  const locInputRef = useRef(null);
  const objInputRef = useRef(null);
  const engineDropdownRef = useRef(null);
  const resDropdownRef = useRef(null);
  const promptTextareaRef = useRef(null);
  const promptCardRef = useRef(null);
  const promptBlurTimerRef = useRef(null);
  const [isPromptFocused, setIsPromptFocused] = useState(false);

  useEffect(() => {
    if (!remixInitialData) return;
    const { imageUrl, videoUrl, prompt, templateTitle, templateId } = remixInitialData;
    const name = templateTitle || 'Template';
    setOpenSwapSection('person');
    setView('create');
    setCreativeBrief(prompt || '');
    try {
      if (videoUrl) {
        const remoteUrl = new URL(videoUrl, window.location.origin).href;
        setSourceVideo({ remoteUrl, previewUrl: resolveUrl(videoUrl), duration: null, name, templateId });
        scanVersion.current++;
        setVideoScan(null);
        setIsScanningVideo(false);
      }
      if (imageUrl) {
        const remoteUrl = new URL(imageUrl, window.location.origin).href;
        setCharacterPhotos((photos) =>
          [
            {
              id: `template-${templateId || name}`,
              remoteUrl,
              previewUrl: resolveUrl(imageUrl),
              name,
              templateId,
            },
            ...photos.filter((photo) => photo.remoteUrl !== remoteUrl),
          ].slice(0, 8),
        );
        setIsCharacterSheet(false);
      }
    } catch {
      showToast?.('Could not open this template. Choose another template or upload your own media.', 'error');
    }
    clearRemixInitialData();
  }, [remixInitialData, clearRemixInitialData, showToast]);

  const handlePromptFocus = () => {
    if (promptBlurTimerRef.current) {
      clearTimeout(promptBlurTimerRef.current);
      promptBlurTimerRef.current = null;
    }
    setIsPromptFocused(true);
  };

  const handlePromptBlur = () => {
    if (promptBlurTimerRef.current) clearTimeout(promptBlurTimerRef.current);
    promptBlurTimerRef.current = setTimeout(() => {
      setIsPromptFocused(false);
    }, 160);
  };

  const handlePastePrompt = async () => {
    try {
      if (!navigator?.clipboard?.readText) {
        promptTextareaRef.current?.focus();
        showToast?.('Long-press inside the prompt box to paste.', 'info');
        return;
      }
      const clipText = await navigator.clipboard.readText();
      if (!clipText || !clipText.trim()) {
        showToast?.('Clipboard is empty.', 'info');
        return;
      }
      if (creativeBrief.trim().length + clipText.trim().length + (creativeBrief.trim() ? 1 : 0) > 1000) {
        showToast?.('Keep the instructions under 1,000 characters.', 'error');
        return;
      }
      setCreativeBrief([creativeBrief.trim(), clipText.trim()].filter(Boolean).join(' '));
      showToast?.('Prompt pasted!', 'success');
    } catch {
      promptTextareaRef.current?.focus();
      showToast?.('Tap inside the box and choose Paste.', 'info');
    }
  };

  useEffect(
    () => () => {
      if (promptBlurTimerRef.current) clearTimeout(promptBlurTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (!engineMenuOpen && !resMenuOpen) return undefined;
    const onPointerDown = (e) => {
      if (engineDropdownRef.current && !engineDropdownRef.current.contains(e.target)) {
        setEngineMenuOpen(false);
      }
      if (resDropdownRef.current && !resDropdownRef.current.contains(e.target)) {
        setResMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setEngineMenuOpen(false);
        setResMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [engineMenuOpen, resMenuOpen]);
  useEffect(() => {
    refreshShorts?.();
    (async () => {
      try {
        const headers = await getAuthHeaders();
        // Signed-out visitors get no job list — asking would only earn a 401 in the console.
        if (!headers.Authorization) return;
        const r = await fetch(getApiUrl('/api/motion-transfer/jobs'), { headers });
        const d = await r.json();
        if (d?.ok && Array.isArray(d.jobs)) {
          setRecentJobs(d.jobs);
        }
      } catch {
        // ignore if signed out
      }
    })();
  }, [refreshShorts]);

  // Poll active job (auto-stops on 404 or 5 consecutive errors)
  useEffect(() => {
    if (!activeJob?.id) return;
    if (['completed', 'failed', 'canceled'].includes(activeJob.status)) return;

    let consecutiveErrors = 0;
    const timer = setInterval(async () => {
      try {
        const headers = await getAuthHeaders();
        const resp = await fetch(getApiUrl(`/api/motion-transfer/jobs/${activeJob.id}`), { headers });
        if (resp.status === 404) {
          clearInterval(timer);
          setActiveJob((prev) =>
            prev
              ? {
                  ...prev,
                  status: 'failed',
                  error: 'Job expired on server. Dismiss this notice and use Create Video when ready.',
                }
              : null,
          );
          return;
        }
        if (!resp.ok) {
          consecutiveErrors += 1;
          if (consecutiveErrors >= 5) {
            clearInterval(timer);
            setActiveJob((prev) =>
              prev
                ? { ...prev, status: 'failed', error: `Status check failed (HTTP ${resp.status}). Stopped.` }
                : null,
            );
          }
          return;
        }
        const data = await resp.json();
        consecutiveErrors = 0;
        if (data?.ok && data.job) {
          setActiveJob(data.job);
          setRecentJobs((prev) => [data.job, ...prev.filter((job) => job.id !== data.job.id)].slice(0, 15));
          if (data.job.compiled_prompt && !editablePrompt) {
            setEditablePrompt(data.job.compiled_prompt);
          }
          const jobStatus = String(data.job.status || '').toLowerCase();
          if (jobStatus === 'completed' || jobStatus === 'succeeded' || jobStatus === 'done') {
            clearInterval(timer);
            showToast?.('Your video is ready in your gallery.', 'success');
            refreshShorts?.();
            if (data.job.final_export_url && !savedAssetIdsRef.current.has(data.job.id)) {
              savedAssetIdsRef.current.add(data.job.id);
              const savedAsset = {
                id: `motion_${data.job.id}`,
                type: 'video',
                url: data.job.final_export_url,
                prompt:
                  data.job.creative_brief ||
                  (data.job.mode === 'object_swap' ? 'Object Swap Video' : 'Motion Control Video'),
                name: data.job.mode === 'object_swap' ? 'Object Swap Video' : 'Motion Control Video',
                engine: MOTION_TRANSFER_ENGINES[data.job.engine]?.label || 'Motion Control',
                timestamp: Date.now(),
                createdAt: Date.now(),
                status: 'completed',
                folder: 'motion',
                category: 'generation',
              };
              try {
                useAppStore.getState().addUnifiedAsset?.(savedAsset);
              } catch {
                /* ignore */
              }
              fetch(getApiUrl('/api/save-asset'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  url: savedAsset.url,
                  type: 'video',
                  prompt: savedAsset.prompt,
                  engine: savedAsset.engine,
                  folder: 'motion',
                  userId: userProfile?.id,
                }),
              }).catch(() => {});
            }
          } else if (data.job.status === 'failed') {
            showToast?.(data.job.error || 'Render failed. Shorts refunded.', 'error');
            refreshShorts?.();
          }
        }
      } catch {
        consecutiveErrors += 1;
        if (consecutiveErrors >= 5) {
          clearInterval(timer);
          setActiveJob((prev) =>
            prev ? { ...prev, status: 'failed', error: 'Connection lost. Stopped polling.' } : null,
          );
        }
      }
    }, 3000);

    return () => clearInterval(timer);
  }, [activeJob?.id, activeJob?.status, editablePrompt, refreshShorts, showToast, userProfile?.id]);

  const isEngineOverLimit = (engineId) =>
    Boolean(sourceVideo?.duration && sourceVideo.duration >= getMotionTransferMaxDuration(engineId) + 0.9);
  const maxDurationForEngine = getMotionTransferMaxDuration(engine);
  const minDurationForEngine = getMotionTransferMinDuration(engine);
  const sourceDuration = Number(sourceVideo?.duration?.toFixed(2));
  const sourceOutOfRange =
    sourceDuration < minDurationForEngine - 0.1 || sourceDuration >= maxDurationForEngine + 0.9;
  const matchedDuration = getMotionTransferOutputDuration(engine, sourceDuration);

  const estimatedShorts =
    isMotionApi(engine) && happyQuote?.engine === engine && happyQuote.resolution === resolution
      ? happyQuote.credits
      : estimateMotionTransferShorts({
          engine,
          resolution,
          durationSec: matchedDuration,
          motionSeconds: Number.isFinite(sourceDuration) ? sourceDuration : matchedDuration,
        });

  useEffect(() => {
    if (!isMotionApi(engine) || !(sourceVideo?.file || sourceVideo?.remoteUrl)) {
      setHappyQuote(null);
      return undefined;
    }
    setHappyQuote(null);
    setQuoteFailed(false);
    let cancelled = false;
    const requestQuote = async () => {
      try {
        const headers = await getAuthHeaders();
        if (!headers.Authorization) throw new Error('Sign in to check the price.');
        const form = new FormData();
        if (sourceVideo.file) form.append('source_video', sourceVideo.file);
        else form.append('source_video_url', sourceVideo.remoteUrl);
        form.append('engine', engine);
        form.append('resolution', resolution);
        const response = await fetch(getApiUrl('/api/motion-transfer/quote'), {
          method: 'POST',
          headers,
          body: form,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.ok) throw new Error(data.error || 'Quote unavailable');
        if (!cancelled)
          setHappyQuote({ engine, credits: data.credits, resolution, driverSeconds: data.driverSeconds });
      } catch {
        if (!cancelled) setQuoteFailed(true);
      }
    };
    requestQuote();
    return () => {
      cancelled = true;
    };
  }, [engine, resolution, sourceVideo?.file, sourceVideo?.remoteUrl, quoteAttempt, userProfile?.id]);

  const handleSourceVideoPick = (file) => {
    if (!file) return;
    if (file.size > 200 * 1024 * 1024) {
      showToast?.('Source video must be under 200 MB.', 'error');
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    const probeEl = document.createElement('video');
    probeEl.preload = 'metadata';
    probeEl.src = previewUrl;
    probeEl.onloadedmetadata = () => {
      const dur = Number(probeEl.duration || 0);
      if (dur < 4 || dur > 45.5) {
        showToast?.(`Source video must be 4 to 45 seconds (detected ${dur.toFixed(1)}s).`, 'error');
        URL.revokeObjectURL(previewUrl);
        return;
      }
      setSourceVideo({
        file,
        previewUrl,
        duration: dur,
        width: probeEl.videoWidth,
        height: probeEl.videoHeight,
        hasAudio: true,
      });

      const version = ++scanVersion.current;
      setVideoScan(null);

      if (!hasMotionTransferAccess || file.size > 28 * 1024 * 1024) {
        // Optional pre-scan is skipped for >28 MB mobile clips so we never hit Cloud Run's 32 MB HTTP/1.1 limit
        setIsScanningVideo(false);
        return;
      }
      setIsScanningVideo(true);
      (async () => {
        try {
          const headers = await getAuthHeaders();
          if (!headers.Authorization || version !== scanVersion.current) return;
          const scanForm = new FormData();
          const safeFilename = (file.name && String(file.name).trim()) || 'source_video.mp4';
          scanForm.append('source_video', file, safeFilename);
          const scanResp = await fetch(getApiUrl('/api/motion-transfer/scan-video'), {
            method: 'POST',
            headers,
            body: scanForm,
          });
          const scanData = await scanResp.json().catch(() => null);
          if (version !== scanVersion.current) return;
          if (scanResp.ok && scanData?.ok && scanData.scan) {
            setVideoScan(scanData.scan);
          } else if (!scanResp.ok) {
            console.debug(
              '[MotionTransfer] Optional pre-scan skipped:',
              scanResp.status,
              scanData?.error || '',
            );
          }
        } catch {
          // non-fatal
        } finally {
          if (version === scanVersion.current) setIsScanningVideo(false);
        }
      })();
    };
    probeEl.onerror = () => {
      showToast?.('Could not read video file. Upload a valid MP4 or MOV.', 'error');
      URL.revokeObjectURL(previewUrl);
    };
  };

  const handlePhotoAdd = (files, target) => {
    const list = Array.from(files || []);
    const limit = target === 'location' ? 3 : target === 'character2' || target === 'object' ? 4 : 8;
    const setter =
      target === 'location'
        ? setLocationPhotos
        : target === 'character2'
          ? setCharacter2Photos
          : target === 'object'
            ? setObjectPhotos
            : setCharacterPhotos;
    setter((prev) => {
      const next = [...prev];
      for (const file of list) {
        if (next.length >= limit) break;
        if (file.size > 10 * 1024 * 1024) {
          showToast?.(`${file.name} exceeds 10 MB limit.`, 'error');
          continue;
        }
        next.push({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          previewUrl: URL.createObjectURL(file),
        });
      }
      return next;
    });
  };

  const handlePickFromProjectBox = (target, initialCategory) => {
    openProjectVault?.(initialCategory, (item) => {
      if (!item?.url) return;
      const limit = target === 'location' ? 3 : target === 'character2' || target === 'object' ? 4 : 8;
      const setter =
        target === 'location'
          ? setLocationPhotos
          : target === 'character2'
            ? setCharacter2Photos
            : target === 'object'
              ? setObjectPhotos
              : setCharacterPhotos;

      // Attach immediately via remoteUrl (server hydrates directly — zero download delay!)
      setter((prev) => {
        if (prev.length >= limit) return prev;
        if (prev.some((existing) => existing.previewUrl === item.url)) return prev;
        return [
          ...prev,
          {
            id: `vault_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            file: null,
            remoteUrl: item.url,
            previewUrl: item.url,
            name: item.name || '',
          },
        ];
      });

      if (
        target === 'character' &&
        (item.category === 'character_sheet' || /sheet|turnaround|3-view/i.test(item.name || ''))
      ) {
        setIsCharacterSheet(true);
      }

      if (target === 'location' && item.name) {
        setLocationBrief((prev) => (prev.trim() ? prev : item.name));
      }
    });
  };

  const hasAnySwapInput =
    characterPhotos.length > 0 ||
    locationPhotos.length > 0 ||
    objectPhotos.length > 0 ||
    Boolean(locationBrief.trim()) ||
    Boolean(creativeBrief.trim());

  const insertPromptTag = (tag) => {
    setCreativeBrief((prev) => {
      const trimmed = prev.trimEnd();
      if (trimmed.length + tag.length + 2 > 1000) return prev;
      if (!trimmed) return `${tag} `;
      return `${trimmed} ${tag} `;
    });
  };

  const handleGenerate = async (overrideOpts = {}) => {
    if (submitLockRef.current || isSubmitting) return;
    if (cooldownUntil > Date.now()) {
      const secs = Math.max(1, Math.ceil((cooldownUntil - Date.now()) / 1000));
      showToast?.(`Please wait ${secs}s before starting another render.`, 'info');
      return;
    }
    const rememberTemplate = () => {
      const templateImage = characterPhotos.find((photo) => photo.id.startsWith('template-'));
      if (!sourceVideo?.remoteUrl && !templateImage) return;
      useAppStore.getState().setRemixInitialData({
        videoUrl: sourceVideo?.remoteUrl,
        imageUrl: templateImage?.remoteUrl,
        templateTitle: sourceVideo?.name || templateImage?.name,
        templateId: sourceVideo?.templateId || templateImage?.templateId,
        prompt: creativeBrief,
      });
    };
    if (!ensureSignedInOrRedirect({ returnTab: 'remix' })) {
      rememberTemplate();
      return;
    }
    if (!hasMotionTransferAccess) {
      const rule = FEATURE_MIN_TIER.motion_transfer;
      showToast?.(
        `${rule.label} is unlocked exclusively on ${rule.planName} (${rule.priceInr} / ${rule.priceUsd}) and above.`,
        'error',
      );
      setActiveTab?.('pricing');
      rememberTemplate();
      return;
    }
    const activeEngine = overrideOpts.engine || engine;
    const activeResolution = overrideOpts.resolution || resolution || '720p';

    if (!sourceVideo?.duration || !(sourceVideo.file || sourceVideo.remoteUrl)) {
      showToast?.('Drop a 4 to 45 second source video first.', 'error');
      return;
    }
    const minSourceDuration = getMotionTransferMinDuration(activeEngine);
    const maxSourceDuration = getMotionTransferMaxDuration(activeEngine);
    if (sourceDuration < minSourceDuration - 0.1 || sourceDuration >= maxSourceDuration + 0.9) {
      showToast?.(
        `This model supports source clips from ${minSourceDuration} to ${maxSourceDuration} seconds.`,
        'error',
      );
      return;
    }
    if (!hasAnySwapInput) {
      showToast?.(
        'Add a Character, Location, or Object photo — or write a prompt describing what you want.',
        'error',
      );
      return;
    }
    if (
      isMotionApi(activeEngine) &&
      (!happyQuote || happyQuote.engine !== activeEngine || happyQuote.resolution !== activeResolution)
    ) {
      showToast?.('Waiting for the server to calculate the price. Please try again in a moment.', 'error');
      return;
    }

    const headers = await getAuthHeaders();
    if (!headers.Authorization) {
      ensureSignedInOrRedirect({ userProfile: null, isAdmin: false, returnTab: 'remix' });
      rememberTemplate();
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    startSubmitCooldown();
    try {
      const form = new FormData();
      if (sourceVideo.file) form.append('source_video', sourceVideo.file);
      else form.append('source_video_url', sourceVideo.remoteUrl);
      characterPhotos.forEach((p) => {
        if (p.file) form.append('character_images', p.file);
        else if (p.remoteUrl) form.append('character_image_urls', p.remoteUrl);
      });
      character2Photos.forEach((p) => {
        if (p.file) form.append('character_2_images', p.file);
        else if (p.remoteUrl) form.append('character_2_image_urls', p.remoteUrl);
      });
      locationPhotos.forEach((p) => {
        if (p.file) form.append('location_images', p.file);
        else if (p.remoteUrl) form.append('location_image_urls', p.remoteUrl);
      });
      objectPhotos.forEach((p) => {
        if (p.file) form.append('object_images', p.file);
        else if (p.remoteUrl) form.append('object_image_urls', p.remoteUrl);
      });
      if (locationBrief.trim()) form.append('location_brief', locationBrief.trim());
      if (videoScan?.character_count) {
        form.append('detected_character_count', String(videoScan.character_count));
      }
      if (videoScan?.characters?.[0]?.description) {
        form.append('character_1_desc', videoScan.characters[0].description);
      }
      if (videoScan?.characters?.[1]?.description) {
        form.append('character_2_desc', videoScan.characters[1].description);
      }

      const inferredMode =
        characterPhotos.length === 0 &&
        (objectPhotos.length > 0 ||
          (studioTab === 'object' && !locationPhotos.length && !locationBrief.trim()))
          ? 'object_swap'
          : locationPhotos.length > 0 || locationBrief.trim()
            ? 'location_swap'
            : 'motion_transfer';

      form.append('mode', inferredMode);
      form.append('engine', activeEngine);
      form.append('aspect_ratio', 'auto');
      form.append('resolution', activeResolution);
      form.append('duration', String(getMotionTransferOutputDuration(activeEngine, sourceDuration)));
      form.append('is_character_sheet', String(isCharacterSheet));
      if (creativeBrief.trim()) form.append('creative_brief', creativeBrief.trim());

      const optimisticJobId = `pending_${Date.now()}`;
      const optimisticJob = {
        id: optimisticJobId,
        status: 'running',
        stage: 'uploading',
        mode: inferredMode,
        engine: activeEngine,
        resolution: activeResolution,
        creative_brief: creativeBrief.trim(),
        created_at: new Date().toISOString(),
      };
      setActiveJob(optimisticJob);
      setOpenDrawer(null);
      setView('stage');
      setHistoryFilter('all');
      setTimeout(() => {
        try {
          (finishedOutputRef.current || galleryRef.current)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } catch {
          // Ignore scrollIntoView errors
        }
      }, 60);

      const resp = await fetch(getApiUrl('/api/motion-transfer/jobs'), {
        method: 'POST',
        headers,
        body: form,
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setActiveJob((prev) => (prev?.id === optimisticJobId ? null : prev));
        throw new Error(data?.error || 'Failed to start video generation.');
      }

      setActiveJob(data.job);
      setRecentJobs((previous) =>
        [data.job, ...previous.filter((job) => job.id !== data.job.id && job.id !== optimisticJobId)].slice(0, 15),
      );
      setEditablePrompt('');
      setOpenDrawer(null);
      setView('stage');
      setHistoryFilter('all');
      refreshShorts?.();
      showToast?.('Motion transfer started! This takes ~2–4 minutes.', 'success');
    } catch (err) {
      setActiveJob((prev) => (String(prev?.id || '').startsWith('pending_') ? null : prev));
      showToast?.(err.message || 'Could not start video generation.', 'error');
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleRegenerate = async (opts = {}) => {
    if (!activeJob?.id) return;
    const targetEngine = opts.engine || engine || activeJob.engine;
    const targetRes = opts.resolution || resolution || activeJob.resolution || '720p';
    setIsRegenerating(true);
    try {
      const headers = {
        ...(await getAuthHeaders()),
        'Content-Type': 'application/json',
      };
      const resp = await fetch(getApiUrl(`/api/motion-transfer/jobs/${activeJob.id}/regenerate`), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: editablePrompt || activeJob.compiled_prompt,
          engine: targetEngine,
          resolution: targetRes,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.status === 404 && sourceVideo?.duration && hasAnySwapInput) {
        showToast?.('Starting fresh render with your uploaded files...', 'info');
        setIsRegenerating(false);
        await handleGenerate({ engine: targetEngine, resolution: targetRes });
        return;
      }
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Retry failed.');
      }
      setActiveJob(data.job);
      refreshShorts?.();
      showToast?.('Resumed from Render stage (saved plates reused)!', 'success');
    } catch (err) {
      showToast?.(err.message || 'Could not retry render.', 'error');
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleRecover = async () => {
    if (!activeJob?.id || !activeJob?.render_task_id) return;
    setIsRegenerating(true);
    try {
      const headers = {
        ...(await getAuthHeaders()),
        'Content-Type': 'application/json',
      };
      const resp = await fetch(getApiUrl(`/api/motion-transfer/jobs/${activeJob.id}/recover`), {
        method: 'POST',
        headers,
        body: JSON.stringify({}),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Could not recover video.');
      }
      setActiveJob(data.job);
      setRecentJobs((prev) => [data.job, ...prev.filter((job) => job.id !== data.job.id)].slice(0, 15));
      refreshShorts?.();
      showToast?.('Recovering finished video from provider...', 'success');
    } catch (err) {
      showToast?.(err.message || 'Could not recover video.', 'error');
    } finally {
      setIsRegenerating(false);
    }
  };

  const activeEngineSpec = REMIX_ENGINE_OPTIONS.find((e) => e.id === engine) || REMIX_ENGINE_OPTIONS[0];
  const isRunning = Boolean(activeJob && !['completed', 'failed', 'canceled'].includes(activeJob.status));
  const activeFiveIdx = activeJob ? mapStageToFiveNodeIndex(activeJob.stage, activeJob.status) : -1;
  const canRecoverRender = Boolean(
    activeJob &&
      activeJob.status === 'failed' &&
      !activeJob.final_export_url &&
      activeJob.render_task_id &&
      ['vivix_film', 'seedance_pro', 'seedance_lite', 'happywan_standard', 'happywan_prime'].includes(
        activeJob.engine,
      ),
  );
  const canResumeRender = Boolean(
    activeJob &&
      activeJob.status === 'failed' &&
      ((activeJob.compiled_prompt && activeJob.source_video_url) ||
        (sourceVideo?.duration && hasAnySwapInput)),
  );

  const hasSecondPersonSlot =
    showSecondPerson || videoScan?.character_count >= 2 || character2Photos.length > 0;

  const filteredRecentJobs = recentJobs;

  const added = {
    person: Boolean(characterPhotos.length || character2Photos.length),
    location: Boolean(locationPhotos.length || locationBrief.trim()),
    object: Boolean(objectPhotos.length),
  };
  const tags = [
    sourceVideo && '@Video',
    characterPhotos.length > 0 && '@Person',
    character2Photos.length > 0 && '@Person2',
    added.location && '@Location',
    added.object && '@Object',
  ].filter(Boolean);
  const waitingForPrice = Boolean(
    userProfile?.id &&
      hasMotionTransferAccess &&
      sourceVideo &&
      isMotionApi(engine) &&
      (happyQuote?.engine !== engine || happyQuote?.resolution !== resolution),
  );
  const needsFirstPerson = Boolean(character2Photos.length && !characterPhotos.length);
  const isCoolingDown = cooldownRemainingSec > 0;
  const ready = sourceVideo?.duration && !sourceOutOfRange && hasAnySwapInput && !needsFirstPerson;
  const submitLabel = isSubmitting
    ? 'Starting Render'
    : isCoolingDown
      ? `Wait ${cooldownRemainingSec}s`
      : !sourceVideo
      ? 'Choose a video to start'
      : !sourceVideo.duration
        ? 'Reading video'
        : sourceOutOfRange
          ? 'Check video duration'
          : needsFirstPerson
            ? 'Add a photo for Person 1'
            : !hasAnySwapInput
              ? 'Add a photo or describe the edit'
              : waitingForPrice
                ? quoteFailed
                  ? 'Price unavailable'
                  : 'Checking price'
                : 'Create Video';

  return (
    <div className="replace-studio">
      {/* Hidden File Inputs */}
      <input
        ref={videoInputRef}
        type="file"
        onClick={(e) => {
          e.currentTarget.value = '';
        }}
        accept="video/mp4,video/quicktime,.mp4,.mov"
        className="hidden"
        onChange={(e) => handleSourceVideoPick(e.target.files?.[0])}
      />
      <input
        ref={charInputRef}
        type="file"
        onClick={(e) => {
          e.currentTarget.value = '';
        }}
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => handlePhotoAdd(e.target.files, 'character')}
      />
      <input
        ref={char2InputRef}
        type="file"
        onClick={(e) => {
          e.currentTarget.value = '';
        }}
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => handlePhotoAdd(e.target.files, 'character2')}
      />
      <input
        ref={locInputRef}
        type="file"
        onClick={(e) => {
          e.currentTarget.value = '';
        }}
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => handlePhotoAdd(e.target.files, 'location')}
      />
      <input
        ref={objInputRef}
        type="file"
        onClick={(e) => {
          e.currentTarget.value = '';
        }}
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => handlePhotoAdd(e.target.files, 'object')}
      />

      {/* LEFT SIDE PANEL (Desktop side panel + Mobile Create view) */}
      <aside className={cn('rm-sidebar', view === 'stage' && 'rm-mobile-hidden')}>
        {/* Always-accessible Floating Mobile Gallery Button (floats over banner at top & stays fixed while scrolling) */}
        <button
          type="button"
          onClick={() => setView('stage')}
          aria-label="Open Studio Gallery"
          className="md:hidden fixed top-[calc(env(safe-area-inset-top,0px)+14px)] right-3.5 z-[90] inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-[#EAFF8A]/75 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] px-2.5 text-[11px] font-extrabold tracking-tight text-[#08090C] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06,0_8px_22px_rgba(0,0,0,0.65)] transition-all active:translate-y-[2px] active:shadow-[0_1px_0_#5C7A06] cursor-pointer"
        >
          <Film className="size-3.5 stroke-[2.4]" />
          <span>{isRunning ? 'Progress' : 'Gallery'}</span>
          {isRunning && <span className="size-2 rounded-full bg-emerald-600 animate-ping" />}
          {recentJobs.length > 0 && (
            <span className="rounded-md bg-[#08090C] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold text-[#D5FF40] tabular-nums leading-none">
              {recentJobs.length}
            </span>
          )}
        </button>

        <div className="rm-page custom-scrollbar">
          <div className="rm-side-wrap">
            {/* Top Video Banner */}
            <header className="rm-banner">
              <div className="rm-banner-media" aria-hidden="true">
                <video
                  src="/media/motion/motion-banner.mp4"
                  poster="/media/motion/motion-banner.webp"
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="metadata"
                />
                <div className="rm-banner-scrim" />
                <div className="rm-banner-topline" />
              </div>

              <div className="rm-banner-content">
                <div className="rm-banner-copy">
                  <h1>Remix Studio</h1>
                  <p className="rm-intro">Choose what to replace. Combine edits in the same video.</p>
                </div>
              </div>
            </header>

            {!hasMotionTransferAccess && (
              <div className="rm-access-banner rm-line rm-between">
                <small>Rendering requires the {FEATURE_MIN_TIER.motion_transfer.planName} plan.</small>
                <button type="button" className="rm-link" onClick={() => setActiveTab?.('pricing')}>
                  View Plans
                </button>
              </div>
            )}

            {/* Video Actions Bar (only rendered when a source video is loaded) */}
            {sourceVideo && (
              <div className="rm-sticky-bar rm-line justify-end">
                <div className="rm-line">
                  <button type="button" className="rm-link" onClick={() => videoInputRef.current?.click()}>
                    <RefreshCw size={15} />
                    Change
                  </button>
                  <button
                    type="button"
                    className="rm-link"
                    aria-label="Clear source video"
                    onClick={() => {
                      scanVersion.current++;
                      setIsScanningVideo(false);
                      setVideoScan(null);
                      setSourceVideo(null);
                    }}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
            )}

            {/* 1. UPSIDE: Original Video */}
            <section className="rm-card rm-stack" style={{ '--tone': '#d5ff52' }}>
              {!sourceVideo ? (
                <button
                  type="button"
                  className="rm-upload rm-video"
                  onClick={() => videoInputRef.current?.click()}
                >
                  <FilmArt />
                  <strong>Choose a Video</strong>
                  <small>
                    MP4 or MOV · {minDurationForEngine}–{maxDurationForEngine}s · Up to 200 MB
                  </small>
                </button>
              ) : (
                <>
                  <div className="rm-preview">
                    <video
                      key={sourceVideo.previewUrl}
                      src={sourceVideo.previewUrl}
                      controls
                      muted
                      playsInline
                      preload="metadata"
                      onLoadedMetadata={({ currentTarget: video }) => {
                        if (!sourceVideo.remoteUrl) return;
                        if (
                          !Number.isFinite(video.duration) ||
                          video.duration < 4 ||
                          video.duration > 45
                        ) {
                          setSourceVideo(null);
                          showToast?.('Choose a template video between 4 and 45 seconds.', 'error');
                          return;
                        }
                        setSourceVideo((previous) =>
                          previous?.remoteUrl === sourceVideo.remoteUrl
                            ? {
                                ...previous,
                                duration: video.duration,
                                width: video.videoWidth,
                                height: video.videoHeight,
                              }
                            : previous,
                        );
                      }}
                      onError={() => {
                        if (!sourceVideo.remoteUrl) return;
                        setSourceVideo(null);
                        showToast?.(
                          'Could not load this template video. Choose another template or upload a video.',
                          'error',
                        );
                      }}
                      className="size-full object-contain bg-black"
                    />
                  </div>
                  <small role="status">
                    {sourceVideo.duration
                      ? Number(sourceVideo.duration.toFixed(1)) + 's'
                      : 'Reading video'}
                    {isScanningVideo
                      ? ' · Scanning'
                      : videoScan?.character_count
                        ? ' · ' +
                          videoScan.character_count +
                          (videoScan.character_count === 1 ? ' person' : ' people')
                        : videoScan?.frameCount
                          ? ' · ' + videoScan.frameCount + ' frames checked'
                          : ''}
                  </small>
                </>
              )}
            </section>

            {/* 2. DOWNSIDE: Person / Background / Object Selector + Reference Inputs + Instructions */}
            <div className="rm-replace-section rm-stack">
              <ReplacementPicker active={openSwapSection} select={setOpenSwapSection} added={added} />

              <div className="rm-editor rm-stack" style={{ '--tone': target.color }}>
                <div className="rm-stack" key={openSwapSection}>
                  {openSwapSection === 'person' && (
                    <>
                      <References
                        title={hasSecondPersonSlot ? 'Person 1 Photo' : 'Person Photo'}
                        input={charInputRef}
                        photos={characterPhotos}
                        setPhotos={setCharacterPhotos}
                        limit={8}
                        onVault={() => handlePickFromProjectBox('character', 'character_sheet')}
                      >
                        <div className="rm-line rm-between">
                          <label>
                            <input
                              type="checkbox"
                              checked={isCharacterSheet}
                              onChange={(e) => setIsCharacterSheet(e.target.checked)}
                            />{' '}
                            3-View Sheet
                          </label>
                          {!hasSecondPersonSlot && (
                            <button type="button" className="rm-link" onClick={() => setShowSecondPerson(true)}>
                              <Plus size={16} />
                              Second Person
                            </button>
                          )}
                        </div>
                      </References>
                      {hasSecondPersonSlot && (
                        <References
                          title="Person 2 Photo"
                          input={char2InputRef}
                          photos={character2Photos}
                          setPhotos={setCharacter2Photos}
                          limit={4}
                          onVault={() => handlePickFromProjectBox('character2', 'character_sheet')}
                        >
                          {!character2Photos.length && !(videoScan?.character_count >= 2) && (
                            <button type="button" className="rm-link" onClick={() => setShowSecondPerson(false)}>
                              Remove Second Person
                            </button>
                          )}
                        </References>
                      )}
                    </>
                  )}
                  {openSwapSection === 'location' && (
                    <References
                      title="Background Photo"
                      input={locInputRef}
                      photos={locationPhotos}
                      setPhotos={setLocationPhotos}
                      limit={3}
                      onVault={() => handlePickFromProjectBox('location', 'location')}
                    >
                      <input
                        type="text"
                        maxLength={600}
                        aria-label="Describe the background"
                        placeholder="Or describe a place, like a rooftop at dusk"
                        value={locationBrief}
                        onChange={(e) => setLocationBrief(e.target.value)}
                      />
                    </References>
                  )}
                  {openSwapSection === 'object' && (
                    <References
                      title="Object Photo"
                      input={objInputRef}
                      photos={objectPhotos}
                      setPhotos={setObjectPhotos}
                      limit={4}
                      onVault={() => handlePickFromProjectBox('object', 'prop')}
                    />
                  )}
                </div>

                <section ref={promptCardRef} className={cn('rm-prompt', isPromptFocused && 'rm-prompt-focused')}>
                  <div className="rm-line rm-between">
                    <h2>
                      <label htmlFor="remix-brief">Edit Instructions</label>
                    </h2>
                    <div className="rm-line">
                      <button
                        type="button"
                        className="rm-link rm-paste-btn"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={handlePastePrompt}
                      >
                        <ClipboardPaste size={15} />
                        Paste
                      </button>
                      {isPromptFocused && (
                        <button
                          type="button"
                          className="rm-done-btn"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => promptTextareaRef.current?.blur()}
                        >
                          Done
                        </button>
                      )}
                    </div>
                  </div>
                  <textarea
                    id="remix-brief"
                    rows={4}
                    ref={promptTextareaRef}
                    maxLength={1000}
                    value={creativeBrief}
                    onChange={(e) => setCreativeBrief(e.target.value)}
                    onFocus={handlePromptFocus}
                    onBlur={handlePromptBlur}
                    placeholder={target.example}
                    className="h-[120px] resize-none overflow-y-auto"
                  />
                  {tags.length > 0 && (
                    <div className="rm-line rm-tags">
                      <small>Insert</small>
                      {tags.map((tag) => (
                        <button
                          type="button"
                          className="rm-link"
                          key={tag}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => insertPromptTag(tag)}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom-Fixed Dock: Upward-Opening Model & Resolution Popovers + Generate Button (hides on mobile while keyboard is open so prompt box has full space) */}
        <footer
          className={cn('rm-dock', (isPromptFocused || isMobileKeyboardOpen) && 'rm-kb-hide-mobile')}
          aria-label="Generate controls"
        >
          <div className="rm-dock-inner">
            {sourceOutOfRange && (
              <p role="alert" className="rm-dock-alert">
                Choose a {minDurationForEngine}–{maxDurationForEngine}s clip or switch models.
              </p>
            )}
            {waitingForPrice && quoteFailed && (
              <button type="button" className="rm-link rm-dock-retry" onClick={() => retryQuote((n) => n + 1)}>
                Retry Price Check
              </button>
            )}

            {/* Compact Video Settings Row (Model + Resolution popovers open UPWARD) */}
            <div className="rm-dock-controls">
              {/* Model Picker Popover */}
              <div ref={engineDropdownRef} className="rm-popover-wrap rm-popover-model">
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={engineMenuOpen}
                  onClick={() => {
                    setResMenuOpen(false);
                    setEngineMenuOpen((prev) => !prev);
                  }}
                  className={cn('rm-dock-chip', engineMenuOpen && 'rm-dock-chip-active')}
                >
                  <SlidersHorizontal size={13} className="shrink-0 text-[#D5FF40]" />
                  <span className="truncate">{activeEngineSpec.label}</span>
                  <ChevronUp
                    size={13}
                    className={cn('shrink-0 transition-transform duration-150', !engineMenuOpen && 'rotate-180')}
                  />
                </button>
                {engineMenuOpen && (
                  <div role="listbox" aria-label="Select video model" className="rm-popover-menu rm-popover-wide">
                    {REMIX_ENGINE_OPTIONS.map((opt) => {
                      const isSelected = opt.id === engine;
                      const overLimit = isEngineOverLimit(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          disabled={overLimit}
                          onClick={() => {
                            setEngine(opt.id);
                            if (!opt.resolutions.includes(resolution)) {
                              setResolution(opt.resolutions.includes('720p') ? '720p' : opt.resolutions[0]);
                            }
                            setEngineMenuOpen(false);
                          }}
                          className={cn(
                            'rm-popover-item',
                            isSelected && 'rm-popover-item-selected',
                            overLimit && 'opacity-45 cursor-not-allowed',
                          )}
                        >
                          <div className="min-w-0 flex-1 text-left">
                            <div className="flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                                <span>{opt.label}</span>
                                {opt.tagline && (
                                  <span className="rounded-full border border-[#D5FF40]/35 bg-[#D5FF40]/12 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#D5FF40]">
                                    {opt.tagline}
                                  </span>
                                )}
                              </span>
                              <span className="text-[10px] font-mono text-zinc-400">
                                up to {getMotionTransferMaxDuration(opt.id)}s
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-zinc-400 leading-snug">{opt.subtext}</p>
                          </div>
                          {isSelected && <Check size={14} className="shrink-0 text-[#D5FF40]" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Resolution Picker Popover */}
              <div ref={resDropdownRef} className="rm-popover-wrap">
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={resMenuOpen}
                  disabled={activeEngineSpec.resolutions.length === 1}
                  onClick={() => {
                    setEngineMenuOpen(false);
                    setResMenuOpen((prev) => !prev);
                  }}
                  className={cn(
                    'rm-dock-chip',
                    resMenuOpen && 'rm-dock-chip-active',
                    activeEngineSpec.resolutions.length === 1 && 'opacity-70 cursor-default',
                  )}
                >
                  <span className="font-mono tabular-nums">{resolution}</span>
                  {activeEngineSpec.resolutions.length > 1 && (
                    <ChevronUp
                      size={13}
                      className={cn('shrink-0 transition-transform duration-150', !resMenuOpen && 'rotate-180')}
                    />
                  )}
                </button>
                {resMenuOpen && (
                  <div role="listbox" aria-label="Select resolution" className="rm-popover-menu rm-popover-res">
                    {activeEngineSpec.resolutions.map((r) => {
                      const isSelected = r === resolution;
                      return (
                        <button
                          key={r}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setResolution(r);
                            setResMenuOpen(false);
                          }}
                          className={cn('rm-popover-item', isSelected && 'rm-popover-item-selected')}
                        >
                          <span className="font-mono text-xs font-bold tabular-nums">{r}</span>
                          {isSelected && <Check size={13} className="shrink-0 text-[#D5FF40]" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <span className="rm-shorts-badge" title="Available Coins balance">
                {shorts ?? 0}⚡
              </span>
            </div>

            <button data-zl-action="generate"
              type="button"
              disabled={isSubmitting || isCoolingDown || !ready || waitingForPrice}
              onClick={() => handleGenerate()}
              className={cn(
                'w-full h-12 px-4 rounded-2xl text-xs sm:text-sm font-bold tracking-tight flex items-center justify-center gap-2 transition-all active:scale-[0.99] select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
                !isSubmitting && !isCoolingDown && ready && !waitingForPrice
                  ? 'bg-[#D5FF40] hover:bg-[#e1ff66] text-[#08090C] shadow-[0_8px_24px_rgba(213,255,64,0.24)] cursor-pointer'
                  : 'bg-white/[0.06] text-neutral-400 border border-white/[0.08] cursor-not-allowed shadow-none',
              )}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Starting Render</span>
                </>
              ) : (
                <>
                  {ready && !waitingForPrice && !isCoolingDown && <Sparkles className="size-4 fill-current" />}
                  <span>{submitLabel}</span>
                  {ready && !waitingForPrice && !isCoolingDown && estimatedShorts != null && (
                    <span className="px-2 py-0.5 rounded-full bg-black/15 font-mono text-xs font-extrabold tabular-nums">
                      {estimatedShorts}⚡
                    </span>
                  )}
                </>
              )}
            </button>
          </div>
        </footer>
      </aside>

      {/* RIGHT GALLERY STAGE (Always visible on Desktop, toggled via Gallery pill on Mobile) */}
      <main className={cn('rm-stage custom-scrollbar', view === 'create' && 'rm-mobile-hidden')}>
        <div className="rm-stage-wrap rm-gallery space-y-5">
          {/* Unified Studio Gallery Header + Total Coins balance */}
          <header className="rm-stage-header flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setView('create')}
                className="md:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] text-[11.5px] font-extrabold shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06] active:translate-y-[2px] transition-all cursor-pointer shrink-0"
              >
                <span>← Studio</span>
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="hidden md:block">Gallery</h1>
                  <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-300 tabular-nums">
                    {filteredRecentJobs.length}
                  </span>
                  {isRunning && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5FF40]/35 bg-[#D5FF40]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#D5FF40]">
                      <span className="size-1.5 rounded-full bg-[#D5FF40] animate-ping" />
                      Rendering
                    </span>
                  )}
                </div>
                <p className="hidden md:block text-xs text-zinc-400 mt-0.5">
                  Preview, compare, and download your remixed videos
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab?.('pricing')}
              title="Total Coins balance"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#D5FF40]/35 bg-[#D5FF40]/10 hover:bg-[#D5FF40]/15 px-3 text-xs font-extrabold text-[#D5FF40] transition cursor-pointer"
            >
              <Sparkles className="size-3.5 fill-current" />
              <span className="font-mono tabular-nums">{shorts ?? 0}</span>
              <span className="text-[11px] font-semibold text-[#D5FF40]/85">Coins</span>
            </button>
          </header>

          {activeJob && (
            <section className="rm-job rm-stack">
              <div className="rm-line rm-between">
                <h2 role="status">
                  {isRunning
                    ? steps[activeFiveIdx]
                    : activeJob.status === 'completed'
                      ? 'Video Ready'
                      : activeJob.status === 'failed'
                        ? 'Render Failed'
                        : 'Tracking Stopped'}
                </h2>
                {isRunning ? (
                  <button
                    type="button"
                    className="rm-secondary"
                    onClick={() => {
                      setActiveJob(null);
                      showToast?.('Tracking stopped. Rendering continues in the background.', 'info');
                    }}
                  >
                    Stop Tracking
                  </button>
                ) : (
                  <button type="button" className="rm-link" onClick={() => setActiveJob(null)}>
                    Close Preview
                  </button>
                )}
              </div>
              {isRunning && (
                <div aria-hidden="true" className="rm-progress">
                  {steps.map((step, i) => (
                    <span key={step} data-active={i <= activeFiveIdx} />
                  ))}
                </div>
              )}
              {/* Error Banner — Dismiss only (no auto-retry/Try Again to prevent accidental duplicate ₹300-400 renders) */}
              {activeJob?.error && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="size-4 text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-rose-100">{activeJob.error}</p>
                      {activeJob.credits_refunded && (
                        <p className="text-[11px] text-neutral-300 mt-0.5">
                          Coins were automatically refunded.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canRecoverRender && (
                      <button
                        type="button"
                        disabled={isRegenerating}
                        onClick={() => handleRecover()}
                        className="px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#E5FF72] to-[#94BC12] text-black text-xs font-extrabold shadow-[0_3px_0_#5C7A06] active:translate-y-[1px] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className={cn('size-3.5', isRegenerating && 'animate-spin')} />
                        <span>Recover Video</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveJob(null)}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/15 text-xs font-bold cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Live hand-drawn generating stage, swapped preview, or finished video */}
          {(isRunning ||
            activeJob?.final_export_url ||
            activeJob?.source_meta?.shots?.[0]?.swappedFirstFrameUrl) && (
            <section
              ref={finishedOutputRef}
              className="scroll-mt-20 rounded-2xl border border-white/[0.09] bg-[#12131a] p-4 space-y-3 shadow-[0_12px_36px_rgba(0,0,0,0.45)]"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white">
                  {activeJob?.final_export_url
                    ? 'Finished Video'
                    : isRunning
                      ? 'Live Motion Studio'
                      : 'Preview'}
                </h2>
                {activeJob?.final_export_url && (
                  <div className="hidden sm:block">
                    <MotionVideoSaveButton
                      key={`top-${activeJob.id}`}
                      url={activeJob.final_export_url}
                      filename={`zerolens-motion-${activeJob.id}.mp4`}
                      compactDesktop
                    />
                  </div>
                )}
              </div>

              {activeJob?.final_export_url ? (
                <>
                  <video
                    key={activeJob.final_export_url}
                    src={activeJob.final_export_url}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full max-h-[58dvh] rounded-xl border border-white/[0.12] bg-black object-contain"
                  />
                  <div className="sm:hidden">
                    <MotionVideoSaveButton
                      key={activeJob.id}
                      url={activeJob.final_export_url}
                      filename={`zerolens-motion-${activeJob.id}.mp4`}
                    />
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  {isRunning && (
                    <MotionTransferLiveStage
                      activeFiveIdx={activeFiveIdx}
                      mode={activeJob?.mode === 'object_swap' ? 'object' : 'motion'}
                      subjectThumb={characterPhotos[0]?.previewUrl || objectPhotos[0]?.previewUrl || ''}
                      sourceVideoThumb={sourceVideo?.previewUrl || ''}
                      engineLabel={
                        MOTION_TRANSFER_ENGINES[activeJob?.engine]?.label || activeEngineSpec.label
                      }
                    />
                  )}
                  {activeJob?.source_meta?.shots?.[0]?.swappedFirstFrameUrl && (
                    <div className="rounded-xl overflow-hidden border border-[#C8F135]/35 bg-black p-2 space-y-1.5">
                      <div className="flex items-center justify-between text-[10.5px] px-1">
                        <span className="font-bold text-[#D5FF40]">
                          Frame 1 Locked · Transferring Motion...
                        </span>
                        <Loader2 className="size-3.5 text-[#D5FF40] animate-spin" />
                      </div>
                      <img
                        src={activeJob.source_meta.shots[0].swappedFirstFrameUrl}
                        alt="Swapped first frame preview"
                        className="w-full max-h-[260px] object-contain rounded-lg bg-black"
                      />
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* 3. USER'S SAVED VIDEOS GRID */}
          <section ref={galleryRef} className="scroll-mt-16 flex-1 flex flex-col space-y-4">
            {filteredRecentJobs.length === 0 ? (
              <div className="relative flex-1 flex flex-col items-center justify-center overflow-hidden rounded-3xl border border-white/[0.09] bg-gradient-to-b from-[#101420] via-[#0B0D14] to-[#08090E] px-5 py-10 sm:px-8 sm:py-12 lg:py-14 text-center shadow-[0_20px_50px_rgba(0,0,0,0.55)]">
                {/* Ambient Lime Glow + 3D Perspective Floor Grid (Matches ZeroLens Studio Hero Standard) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[220px] rounded-full bg-[#D5FF40]/[0.09] blur-[90px]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-44 overflow-hidden opacity-45"
                >
                  <div
                    className="w-full h-full"
                    style={{
                      transform: 'perspective(740px) rotateX(68deg)',
                      backgroundImage:
                        'linear-gradient(to right, rgba(213,255,64,0.34) 1px, transparent 1px), linear-gradient(to bottom, rgba(213,255,64,0.24) 1px, transparent 1px)',
                      backgroundSize: '52px 52px',
                      maskImage: 'radial-gradient(ellipse at 50% 25%, black 18%, transparent 72%)',
                      WebkitMaskImage: 'radial-gradient(ellipse at 50% 25%, black 18%, transparent 72%)',
                    }}
                  />
                </div>

                <div className="relative z-10 max-w-2xl mx-auto flex flex-col items-center">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#121622]/95 border border-[#D5FF40]/35 shadow-[0_6px_20px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.1)]">
                    <Sparkles className="size-3.5 text-[#D5FF40] fill-current" />
                    <span className="text-[11px] font-extrabold tracking-wide uppercase text-[#D5FF40]">
                      Remix Studio
                    </span>
                  </div>

                  <h1 className="mt-4 text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.08] text-white text-balance">
                    {recentJobs.length ? (
                      <>
                        No Videos in This Filter
                        <span className="block text-[#D5FF40] mt-1">Switch Back to All to View Your Clips.</span>
                      </>
                    ) : (
                      <>
                        Motion &amp; Scene Remix
                        <span className="block text-[#D5FF40] mt-1">Swap Anyone, Anywhere. Keep Every Move Real.</span>
                      </>
                    )}
                  </h1>

                  <p className="mt-3 max-w-lg text-xs sm:text-sm text-zinc-400 leading-relaxed text-pretty">
                    {recentJobs.length
                      ? 'Your other remixed videos are saved under All.'
                      : 'Upload an original video on the left, choose Person, Background, or Object, and hit Create Video. Your finished clips will appear here.'}
                  </p>

                  {recentJobs.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setHistoryFilter('all')}
                      className="mt-5 inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#D5FF40] hover:bg-[#e1ff66] text-[#08090C] text-xs font-extrabold shadow-[0_8px_24px_rgba(213,255,64,0.24)] transition cursor-pointer"
                    >
                      Show All Videos
                    </button>
                  ) : (
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                      <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11.5px] font-semibold text-zinc-200">
                        1. Add Original Video
                      </span>
                      <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11.5px] font-semibold text-zinc-200">
                        2. Pick Person, Background, or Object
                      </span>
                      <span className="rounded-full border border-[#D5FF40]/30 bg-[#D5FF40]/10 px-3 py-1.5 text-[11.5px] font-semibold text-[#D5FF40]">
                        3. Create Video
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredRecentJobs.map((j) => {
                  const isJobRunning =
                    !j.final_export_url && !['completed', 'failed', 'canceled'].includes(j.status);
                  return (
                    <div
                      key={j.id}
                      className={cn(
                        'rounded-2xl border p-2 transition-all duration-150 group flex flex-col bg-[#12131a] shadow-[0_8px_24px_rgba(0,0,0,0.35)] hover:-translate-y-0.5',
                        activeJob?.id === j.id
                          ? 'border-[#C8F135]/70 bg-[#C8F135]/[0.07] shadow-[0_0_0_1px_rgba(200,241,53,0.35)]'
                          : 'border-white/[0.08] hover:border-white/25',
                      )}
                    >
                      <button
                        type="button"
                        aria-label="Preview motion result"
                        onClick={() => {
                          setActiveJob(j);
                          requestAnimationFrame(() =>
                            finishedOutputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
                          );
                        }}
                        className="relative mb-2 block aspect-[4/5] w-full cursor-pointer overflow-hidden rounded-xl bg-black focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
                      >
                        {j.final_export_url ? (
                          <>
                            <video
                              src={j.final_export_url}
                              muted
                              playsInline
                              preload="metadata"
                              className="w-full h-full object-contain"
                            />
                            {/* Crisp Studio Center Play Button on Hover */}
                            <span className="pointer-events-none hidden sm:grid place-items-center absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity">
                              <span className="grid size-12 place-items-center rounded-full bg-[#D5FF40] text-[#08090C] shadow-[0_8px_24px_rgba(213,255,64,0.45)] transition-transform duration-150 group-hover:scale-105">
                                <Play className="size-5 fill-current ml-0.5" />
                              </span>
                            </span>
                          </>
                        ) : isJobRunning ? (
                          <MotionCardGeneratingArt mode={j.mode} />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[11px] font-semibold text-rose-300/80">
                            {j.status === 'failed' ? 'Failed' : j.status}
                          </div>
                        )}
                        <span
                          className={cn(
                            'absolute top-2 left-2 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider shadow-sm',
                            j.mode === 'object_swap'
                              ? 'bg-amber-400 text-black'
                              : j.mode === 'location_swap'
                                ? 'bg-teal-300 text-black'
                                : 'bg-[#D5FF40] text-black',
                          )}
                        >
                          {galleryCategory(j.mode)}
                        </span>
                        <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-md bg-black/75 border border-white/10 text-[10px] font-bold tabular-nums text-white">
                          {j.duration_sec || 5}s
                        </span>
                      </button>

                      {j.creative_brief && (
                        <p className="hidden sm:block px-1 mb-2 text-[11.5px] text-zinc-400 truncate" title={j.creative_brief}>
                          {j.creative_brief}
                        </p>
                      )}

                      {/* Mobile footer: unchanged full-width Save to Gallery */}
                      <div className="space-y-1 px-0.5 sm:hidden mt-auto">
                        {j.final_export_url && (
                          <MotionVideoSaveButton
                            url={j.final_export_url}
                            filename={`zerolens-motion-${j.id}.mp4`}
                            preload={activeJob?.id === j.id}
                          />
                        )}
                      </div>

                      {/* Desktop footer: sleek Preview + compact Download */}
                      <div className="hidden sm:flex items-center justify-between gap-1.5 px-0.5 pt-0.5 mt-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveJob(j);
                            requestAnimationFrame(() =>
                              finishedOutputRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'start',
                              }),
                            );
                          }}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.06] hover:bg-white/[0.12] hover:border-white/25 px-2.5 text-[11.5px] font-semibold text-white transition cursor-pointer"
                        >
                          <Play className="size-3 fill-current text-[#D5FF40]" />
                          <span>Preview</span>
                        </button>
                        {j.final_export_url && (
                          <MotionVideoSaveButton
                            url={j.final_export_url}
                            filename={`zerolens-motion-${j.id}.mp4`}
                            preload={false}
                            compactDesktop
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

            {/* 4. ADMIN-ONLY STAGE OUTPUTS & TELEMETRY (100% Hidden From Normal Users) */}
            {isAdmin && activeJob && (
              <section className="rounded-3xl border border-amber-400/25 bg-amber-500/[0.03] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase text-amber-300">
                  <Shield className="size-4" /> Admin Stage Outputs
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-[#0B0D14] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenDrawer(openDrawer === 'assets' ? null : 'assets')}
                    className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-neutral-200 cursor-pointer"
                  >
                    <span>Generated Character Sheet &amp; Clean Plates</span>
                    {openDrawer === 'assets' ? (
                      <ChevronUp className="size-4" />
                    ) : (
                      <ChevronDown className="size-4" />
                    )}
                  </button>
                  {openDrawer === 'assets' && (
                    <div className="px-4 pb-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[...(activeJob.character_sheets || []), ...(activeJob.environment_plates || [])].map(
                        (url, idx) => (
                          <a
                            key={idx}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-xl overflow-hidden border border-white/10 bg-black block"
                          >
                            <img
                              src={url}
                              alt={`Stage asset ${idx + 1}`}
                              className="w-full h-28 object-cover"
                            />
                          </a>
                        ),
                      )}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-[#0B0D14] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenDrawer(openDrawer === 'prompt' ? null : 'prompt')}
                    className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-neutral-200 cursor-pointer"
                  >
                    <span>Compiled Director Prompt</span>
                    {openDrawer === 'prompt' ? (
                      <ChevronUp className="size-4" />
                    ) : (
                      <ChevronDown className="size-4" />
                    )}
                  </button>
                  {openDrawer === 'prompt' && (
                    <div className="px-4 pb-4 space-y-2">
                      <textarea
                        rows={5}
                        value={editablePrompt || activeJob.compiled_prompt || ''}
                        onChange={(e) => setEditablePrompt(e.target.value)}
                        className="w-full rounded-xl bg-black/70 border border-white/10 p-3 text-xs font-mono text-neutral-200 focus:outline-none focus:border-amber-400/60"
                      />
                      <button data-zl-action="generate"
                        type="button"
                        disabled={isRegenerating}
                        onClick={() => handleRegenerate({ engine, resolution })}
                        className="px-3.5 py-1.5 rounded-xl bg-amber-400 text-black text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        Re-Render With Edited Prompt ({activeEngineSpec.label})
                      </button>
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-[#0B0D14] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenDrawer(openDrawer === 'json' ? null : 'json')}
                    className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-neutral-200 cursor-pointer"
                  >
                    <span>Motion &amp; Forensics Telemetry JSON</span>
                    {openDrawer === 'json' ? (
                      <ChevronUp className="size-4" />
                    ) : (
                      <ChevronDown className="size-4" />
                    )}
                  </button>
                  {openDrawer === 'json' && (
                    <pre className="px-4 pb-4 text-[10.5px] font-mono text-neutral-400 overflow-x-auto max-h-64">
                      {JSON.stringify(
                        {
                          motion: activeJob.motion_analysis,
                          forensics: activeJob.subject_forensics,
                          models: activeJob.model_snapshot,
                        },
                        null,
                        2,
                      )}
                    </pre>
                  )}
                </div>
              </section>
            )}
          </div>
        </main>
    </div>
  );
}
