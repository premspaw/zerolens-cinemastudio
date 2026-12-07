import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getApiUrl } from '../../../config/apiConfig';
import { supabase } from '../../../lib/supabase';
import { useShorts } from '../../../hooks/useShorts';
import {
  WORKSPACE_KEY,
  getActiveWorkspaceStorageKey,
  setActiveWorkspaceStorageKey,
  TEMPLATE_SELECTION_KEY,
  STUDIO_MODE_KEY,
  VIDEO_ENGINE_KEY,
  AUTO_MODE_KEY,
  AGENT_MODE_KEY,
  VOICE_MODE_KEY,
  TEMPLATES,
  normalizeTemplateId,
  normalizeVideoEngine,
  isMagi2Engine,
  sanitizeEngineResolution,
  getTemplateById,
  userFacingStoryError,
  fileAsDataUrl,
  waitForExport,
  readWorkspace,
  buildPipelineCProjectCheckpoint,
} from '../stylesHelpers';
import { createStylesProductionActions } from './stylesProductionActions';
import { useStudioProject } from './useStudioProject';
import {
  buildProxyDownloadUrl,
  canShareMediaFiles,
  getMobilePlatformInfo,
  saveMediaToGallery,
  triggerBlobDownload,
  triggerDirectFileDownload,
} from '../../ZeroEdits/utils/mobileGallerySave';
import { reportCortexSignal } from '../../../utils/cortexClient';

export function useStylesPageState({ layoutMode = 'styles' } = {}) {
  const { shorts, refresh: refreshShorts } = useShorts();
  useEffect(() => {
    refreshShorts();
  }, [refreshShorts]);
  const [workspace, setWorkspace] = useState({});
  // Always start with No Template selected (null) unless the user picks one for the active chat
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  // Default to 'auto' (Keyframe-to-Keyframe) unless the user explicitly selected 'manual' or 'agent'
  const initialStudioMode = (() => {
    const savedV2 = localStorage.getItem(STUDIO_MODE_KEY);
    if (savedV2 === 'auto' || savedV2 === 'manual' || savedV2 === 'agent') return savedV2;
    return 'auto';
  })();
  const [agentMode, setAgentMode] = useState(() => initialStudioMode === 'agent');
  const [autoMode, setAutoMode] = useState(() => initialStudioMode === 'auto');
  const [videoEngine, setVideoEngineState] = useState(() => normalizeVideoEngine(localStorage.getItem(VIDEO_ENGINE_KEY)));
  const [filter, setFilter] = useState('All assets');
  const [selected, setSelected] = useState(null);
  const [duration, setDuration] = useState(workspace.duration || '10 sec');
  const [videoResolution, setVideoResolution] = useState(() =>
    sanitizeEngineResolution(localStorage.getItem(VIDEO_ENGINE_KEY), workspace.resolution || '720p')
  );
  const [videoAspectRatio, setVideoAspectRatio] = useState(workspace.aspectRatio || '9:16');
  const [prompt, setPrompt] = useState('');
  const [z3dInput, setZ3dInput] = useState('');
  const [manualScriptOpen, setManualScriptOpen] = useState(false);
  const [manualImportMode, setManualImportMode] = useState('storyboard');
  const [manualScriptText, setManualScriptText] = useState('');
  const [manualScriptFileName, setManualScriptFileName] = useState('');
  const [storyboardImageFile, setStoryboardImageFile] = useState(null);
  const [storyboardImageName, setStoryboardImageName] = useState('');
  const [storyboardImageUrl, setStoryboardImageUrl] = useState('');
  const storyboardImageObjectUrlRef = useRef(null);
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
  const [voiceMode, setVoiceModeState] = useState('native');
  const setVoiceMode = useCallback((nextMode) => {
    const normalized = nextMode === 'tts' ? 'tts' : 'native';
    setVoiceModeState(normalized);
    localStorage.setItem(VOICE_MODE_KEY, normalized);
  }, []);
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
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
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const templateMenuRef = useRef(null);
  const chatTextareaRef = useRef(null);
  const manualScriptTextareaRef = useRef(null);
  const [startingNewStory, setStartingNewStory] = useState(false);
  const [mobileScriptViewport, setMobileScriptViewport] = useState(null);

  useEffect(() => {
    if (!manualScriptOpen || typeof window === 'undefined') {
      setMobileScriptViewport(null);
      return undefined;
    }
    const syncViewport = () => {
      if (window.innerWidth >= 1024) {
        setMobileScriptViewport(null);
        return;
      }
      const vv = window.visualViewport;
      if (vv) {
        setMobileScriptViewport({
          top: Math.max(0, Math.round(vv.offsetTop)),
          height: Math.max(240, Math.round(vv.height)),
        });
      } else {
        setMobileScriptViewport({ top: 0, height: window.innerHeight });
      }
    };
    syncViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);
    return () => {
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
    };
  }, [manualScriptOpen]);

  const handlePasteManualScript = async () => {
    try {
      if (navigator.clipboard?.readText) {
        const clipText = await navigator.clipboard.readText();
        if (clipText) {
          setManualScriptText((prev) => (prev ? `${prev}\n${clipText}` : clipText));
          if (manualScriptFileName) setManualScriptFileName('');
          setError('');
          return;
        }
      }
    } catch {
      // Clipboard permission blocked by mobile browser; focus textarea so user can tap Paste natively.
    }
    manualScriptTextareaRef.current?.focus();
  };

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
    if (!ratioMenuOpen && !resMenuOpen && !modeMenuOpen && !engineMenuOpen) return undefined;
    const handleOutside = (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (ratioMenuOpen && !target?.closest('[data-dropup-menu="ratio"]')) setRatioMenuOpen(false);
      if (resMenuOpen && !target?.closest('[data-dropup-menu="res"]')) setResMenuOpen(false);
      if (modeMenuOpen && !target?.closest('[data-dropup-menu="mode"]')) setModeMenuOpen(false);
      if (engineMenuOpen && !target?.closest('[data-dropup-menu="engine"]')) setEngineMenuOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [ratioMenuOpen, resMenuOpen, modeMenuOpen, engineMenuOpen]);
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
  const assets = useMemo(() => {
    const base = workspace.activeStoryId
      ? allWorkspaceAssets.filter((asset) => !asset.storyId || asset.storyId === workspace.activeStoryId)
      : allWorkspaceAssets;
    const recoveredForStory = workspace.activeStoryId
      ? persistedAssets.filter((asset) => asset.storyId === workspace.activeStoryId)
      : persistedAssets;
    if (!recoveredForStory.length) return base;
    const seen = new Set(base.map((a) => a?.url).filter(Boolean));
    const extras = recoveredForStory.filter((a) => a?.url && !seen.has(a.url) && seen.add(a.url));
    return extras.length ? [...base, ...extras] : base;
  }, [allWorkspaceAssets, persistedAssets, workspace.activeStoryId]);
  const galleryAssets = useMemo(() => {
    const merged = [...allWorkspaceAssets, ...persistedAssets];
    const seen = new Set();
    return merged.filter((asset) => asset?.url && !seen.has(asset.url) && seen.add(asset.url));
  }, [allWorkspaceAssets, persistedAssets]);
  const visibleAssets = useMemo(() => filter === 'All assets' ? galleryAssets : galleryAssets.filter((asset) => asset.kind === filter), [galleryAssets, filter]);
  const beats = useMemo(() => (Array.isArray(workspace.beats) ? workspace.beats : []), [workspace.beats]);
  const characters = useMemo(() => (Array.isArray(workspace.characters) ? workspace.characters : []), [workspace.characters]);
  const continuityLocked = workspace.continuityLocked !== false;
  const busy = ['planning', 'beats', 'character', 'keyframes', 'motion', 'voice'].includes(workspace.status);
  const selectedVersionAsset = useMemo(() => {
    const vers = Array.isArray(workspace.videoVersions) ? workspace.videoVersions : [];
    if (!vers.length || !workspace.activeVideoVersion) return null;
    const matched = vers.find((v) => v.version === workspace.activeVideoVersion || v.id === workspace.activeVideoVersion);
    if (!matched?.url) return null;
    return {
      id: matched.id || `video-v${matched.version}`,
      kind: 'Videos',
      url: matched.url,
      title: matched.title || workspace.topic || `Video v${matched.version}`,
      duration: matched.durationSec || workspace.totalDuration || 10,
      badge: `FINAL CUT · v${matched.version}`,
      finalCut: true,
    };
  }, [workspace.videoVersions, workspace.activeVideoVersion, workspace.topic, workspace.totalDuration]);
  const activePreviewItem = selected || selectedVersionAsset || assets.find((asset) => asset.kind === 'Videos' && String(asset.badge || '').startsWith('FINAL CUT')) || assets.find((asset) => asset.kind === 'Videos') || assets.find((asset) => asset.kind === 'Images');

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
        if (!cancelled && response.ok && Array.isArray(data.words)) {
          transcribedWordsRef.current[activeVideoUrl] = data.words;
          if (data.words.length > 0) {
            setTranscribedWordsByUrl((prev) => ({ ...prev, [activeVideoUrl]: data.words }));
          }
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
    localStorage.setItem(getActiveWorkspaceStorageKey(), JSON.stringify(next));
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
        setActiveWorkspaceStorageKey(WORKSPACE_KEY);
        setStorageUserId(null);
        setPersistedAssets([]);
        setWorkspace({});
        setR2SyncStatus('idle');
        return;
      }

      const storageKey = `${WORKSPACE_KEY}:${userId}`;
      setActiveWorkspaceStorageKey(storageKey);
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
      if (restored && restored.templateId !== undefined && restored.topic) {
        setSelectedTemplate(normalizeTemplateId(restored.templateId));
      } else {
        setSelectedTemplate(null);
      }
      if (restored?.videoEngine) {
        const nextEng = normalizeVideoEngine(restored.videoEngine);
        setVideoEngineState(nextEng);
        localStorage.setItem(VIDEO_ENGINE_KEY, nextEng);
      }
      if (restored?.totalDuration) setDuration(`${restored.totalDuration} sec`);
      if (restored?.resolution) {
        const safeRes = sanitizeEngineResolution(restored?.videoEngine || localStorage.getItem(VIDEO_ENGINE_KEY), restored.resolution);
        setVideoResolution(safeRes);
      }
      if (restored?.aspectRatio) setVideoAspectRatio(restored.aspectRatio);
      if (restored?.voice) setZ3dVoice(restored.voice);
      setVoiceMode('native');
      setZ3dVoiceEnabled(restored?.voiceEnabled !== false);
      if (restored?.soundEffectsEnabled !== undefined) setSoundEffectsEnabled(restored.soundEffectsEnabled !== false);
      setR2SyncStatus(remote ? 'saved' : 'idle');
    };

    const { data: { subscription } = {} } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => { void restoreUserWorkspace(session); }, 0);
    });
    void supabase.auth.getSession().then(({ data: { session } = {} }) => restoreUserWorkspace(session));
    return () => { disposed = true; subscription?.unsubscribe(); };
  }, [setVoiceMode]);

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

  const changeVideoEngine = useCallback((nextEngine) => {
    const normalized = normalizeVideoEngine(nextEngine);
    setVideoEngineState(normalized);
    localStorage.setItem(VIDEO_ENGINE_KEY, normalized);
    const patch = { videoEngine: normalized };
    if (isMagi2Engine(normalized) && activePopover === 'voice') {
      setActivePopover(null);
    }
    setVideoResolution((prev) => {
      const safeRes = sanitizeEngineResolution(normalized, prev);
      if (safeRes !== prev) patch.resolution = safeRes;
      return safeRes;
    });
    updateWorkspace(patch);
  }, [activePopover, updateWorkspace]);

  const chooseTemplate = (templateId) => {
    const normalized = normalizeTemplateId(templateId);
    setSelectedTemplate(normalized);
    setManualReferenceKind(normalized === 'productAd' ? 'product' : 'character');
    localStorage.setItem(TEMPLATE_SELECTION_KEY, normalized === null ? 'none' : normalized);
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
      const finalAsset = { id: `${Date.now()}-final-cut`, storyId: current.activeStoryId, kind: 'Videos', title: `${totalDuration.toFixed(1)}s - ${current.topic || 'Edited story'}`, url: result.url, prompt: current.script || current.storyArc, badge: 'FINAL CUT · OMNI AUDIO', duration: totalDuration, nativeAudio: true, finalCut: true };
      const prevVers = Array.isArray(readWorkspace().videoVersions) ? readWorkspace().videoVersions : [];
      const nextVerNum = (prevVers[prevVers.length - 1]?.version || 0) + 1;
      const newVidVer = { id: finalAsset.id, version: nextVerNum, url: result.url, durationSec: Math.round(totalDuration), title: finalAsset.title, beatVersionIds: [], createdAt: new Date().toISOString() };
      const prevMsgs = Array.isArray(readWorkspace().messages) ? readWorkspace().messages : [];
      updateWorkspace({
        status: 'complete',
        stageMessage: 'Storyboard cuts applied. Final video is ready.',
        assets: [finalAsset, ...readWorkspace().assets.filter((asset) => asset.id !== finalAsset.id)],
        videoVersions: [...prevVers, newVidVer],
        activeVideoVersion: nextVerNum,
        messages: [
          ...prevMsgs,
          {
            id: `msg-recut-${Date.now()}`,
            role: 'assistant',
            text: '',
            createdAt: new Date().toISOString(),
            attachments: [],
            cards: [{ id: `card-vid-${Date.now()}`, type: 'video_ready', version: nextVerNum, durationSec: Math.round(totalDuration), url: result.url, stage: 'video' }],
          },
        ],
      });
      setSelected(finalAsset);
      refreshPersistentAssets();
      setBoardTab('Scenes');
    } catch (failure) {
      setError(failure.message || 'Could not apply the storyboard cuts.');
      updateWorkspace({ status: 'error', stageMessage: 'Storyboard cut export failed.', error: failure.message || 'Could not apply the storyboard cuts.' });
    } finally {
      busyRef.current = false;
      refreshShorts();
    }
  };

  const persistProjectSnapshot = useCallback(async (source) => {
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
  }, [storageUserId]);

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
          templateId: null,
          templateName: 'No Template',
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
          messages: [],
          beatVersions: {},
          videoVersions: [],
          activeVideoVersion: null,
          queuedEdits: [],
          audioRoleOverride: null,
          versionBranchParent: null,
          history: [],
          assets: remainingAssets,
          reusableCharacters: latest.reusableCharacters || [],
          clientUpdatedAt: Date.now(),
        };
        localStorage.setItem(getActiveWorkspaceStorageKey(), JSON.stringify(nextWorkspace));
        lastSavedProjectRef.current = '';
        lastFailedProjectRef.current = '';
        setWorkspace(nextWorkspace);
        setSelectedTemplate(null);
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
        templateId: null,
        templateName: 'No Template',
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
        messages: [],
        beatVersions: {},
        videoVersions: [],
        activeVideoVersion: null,
        queuedEdits: [],
        audioRoleOverride: null,
        versionBranchParent: null,
        history: [],
        assets: current.assets || [],
        reusableCharacters: current.reusableCharacters || [],
        clientUpdatedAt: Date.now(),
      };
      localStorage.setItem(getActiveWorkspaceStorageKey(), JSON.stringify(nextWorkspace));
      setWorkspace(nextWorkspace);
      setSelectedTemplate(null);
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
      localStorage.setItem(getActiveWorkspaceStorageKey(), JSON.stringify(restored));
      lastSavedProjectRef.current = '';
      lastFailedProjectRef.current = '';
      setWorkspace(restored);
      const restoredTpl = restored.templateId !== undefined ? normalizeTemplateId(restored.templateId) : null;
      setSelectedTemplate(restoredTpl);
      localStorage.setItem(TEMPLATE_SELECTION_KEY, restoredTpl === null ? 'none' : restoredTpl);
      if (restored.videoEngine) {
        const nextEng = normalizeVideoEngine(restored.videoEngine);
        setVideoEngineState(nextEng);
        localStorage.setItem(VIDEO_ENGINE_KEY, nextEng);
      }
      if (restored.resolution) {
        const safeRes = sanitizeEngineResolution(restored.videoEngine || videoEngine, restored.resolution);
        setVideoResolution(safeRes);
      }
      if (restored.aspectRatio) setVideoAspectRatio(restored.aspectRatio);
      if (restored.totalDuration) setDuration(`${restored.totalDuration} sec`);
      if (restored.voice) setZ3dVoice(restored.voice);
      if (restored.voiceMode === 'tts' || restored.voiceMode === 'native') setVoiceMode(restored.voiceMode);
      setZ3dVoiceEnabled(restored.voiceEnabled !== false);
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
      if (event.key === getActiveWorkspaceStorageKey()) setWorkspace(readWorkspace());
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
        const ensuredStoryId = current.activeStoryId || `pipeline-c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const referenceType = isAudio ? undefined : referenceOptions.referenceType || 'character';
        const referenceTarget = referenceOptions.referenceTarget || 'auto';
        const url = await uploadReferenceImage(file, { ...referenceOptions, storyId: ensuredStoryId, referenceType, referenceTarget, assetRole: isAudio ? 'voice-reference' : 'reference-upload' });
        const filteredAssets = !isAudio && referenceTarget !== 'auto'
          ? (current.assets || []).filter((a) => !(a.storyId === ensuredStoryId && a.badge === 'UPLOADED' && a.referenceType === referenceType && String(a.referenceTarget) === String(referenceTarget)))
          : (current.assets || []);
        const next = {
          ...current,
          activeStoryId: ensuredStoryId,
          clientUpdatedAt: Date.now(),
          assets: [
            {
              id: `${Date.now()}-${Math.random()}`,
              storyId: ensuredStoryId,
              kind: isAudio ? 'Audio' : 'Images',
              title: referenceOptions.assetTitle || file.name,
              url,
              badge: 'UPLOADED',
              assetRole: isAudio ? 'voice-reference' : 'reference-upload',
              ...(isAudio
                ? {}
                : {
                    referenceType,
                    referenceTarget,
                    ...(referenceOptions.characterId ? { characterId: referenceOptions.characterId } : {}),
                    ...(referenceOptions.locationId ? { locationId: referenceOptions.locationId } : {}),
                  }),
            },
            ...filteredAssets,
          ],
        };
        localStorage.setItem(getActiveWorkspaceStorageKey(), JSON.stringify(next));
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

  const clearStoryboardImage = useCallback(() => {
    if (storyboardImageObjectUrlRef.current) {
      URL.revokeObjectURL(storyboardImageObjectUrlRef.current);
      storyboardImageObjectUrlRef.current = null;
    }
    setStoryboardImageFile(null);
    setStoryboardImageName('');
    setStoryboardImageUrl('');
  }, []);

  const handleStoryboardImageFile = useCallback((file) => {
    if (!file) return;
    if (!String(file.type || '').startsWith('image/')) {
      setError('Upload a PNG, JPG, or WEBP storyboard image.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('Storyboard image must be 15 MB or smaller.');
      return;
    }
    setError('');
    if (storyboardImageObjectUrlRef.current) {
      URL.revokeObjectURL(storyboardImageObjectUrlRef.current);
    }
    const previewUrl = URL.createObjectURL(file);
    storyboardImageObjectUrlRef.current = previewUrl;
    setStoryboardImageFile(file);
    setStoryboardImageName(file.name);
    setStoryboardImageUrl(previewUrl);
  }, []);

  const removeUploadedAsset = useCallback((assetOrId) => {
    if (!assetOrId) return;
    const targetId = typeof assetOrId === 'string' ? assetOrId : (assetOrId?.id || '');
    const targetUrl = typeof assetOrId === 'object' ? (assetOrId?.url || '') : '';
    if (!targetId && !targetUrl) return;
    const current = readWorkspace();
    const nextAssets = (current.assets || []).filter((a) => {
      if (targetId && a.id === targetId) return false;
      if (targetUrl && !targetId && a.url === targetUrl) return false;
      return true;
    });
    updateWorkspace({ assets: nextAssets });
  }, [updateWorkspace]);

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

  const [mobileAiTab, setMobileAiTab] = useState('chat');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadFeedback, setDownloadFeedback] = useState('');
  const [hasReadyBurnedShare, setHasReadyBurnedShare] = useState(false);
  const preparedBurnedFileRef = useRef({ key: '', file: null });

  const hasBurnableCC = Boolean(
    activePreviewItem?.kind === 'Videos' &&
    !hideCaptions &&
    Array.isArray(aiStudioCaptionWords) &&
    aiStudioCaptionWords.length > 0 &&
    /^https:\/\//i.test(String(activePreviewItem?.url || ''))
  );

  const getBurnSignature = (item) => {
    if (!item?.url) return '';
    const wordsSig = Array.isArray(aiStudioCaptionWords)
      ? `${aiStudioCaptionWords.length}:${aiStudioCaptionWords[0]?.text || ''}:${aiStudioCaptionWords[aiStudioCaptionWords.length - 1]?.text || ''}:${aiStudioCaptionWords[aiStudioCaptionWords.length - 1]?.end || ''}`
      : '0';
    return `${item.url}|${captionStyleId}|${captionSizeScale}|${captionYPercent}|${workspace.aspectRatio || videoAspectRatio || '9:16'}|${wordsSig}`;
  };

  useEffect(() => {
    setDownloadFeedback('');
    setHasReadyBurnedShare(false);
  }, [activePreviewItem?.url, hideCaptions, captionStyleId, captionSizeScale, captionYPercent, aiStudioCaptionWords.length]);

  const handleMobileDownload = async (targetItem = activePreviewItem, options = {}) => {
    const itemToDownload = targetItem?.url ? targetItem : activePreviewItem;
    if (!itemToDownload?.url || isDownloading) return;
    const isImage = itemToDownload.kind === 'Images';
    const mediaKind = isImage ? 'image' : 'video';
    const filename = `${String(itemToDownload.title || workspace.topic || 'AI_Studio_Reel').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40)}.${isImage ? 'png' : 'mp4'}`;
    const shouldBurnCaptions = !isImage && !hideCaptions && Array.isArray(aiStudioCaptionWords) && aiStudioCaptionWords.length > 0 && /^https:\/\//i.test(itemToDownload.url);
    const { isMobile, isIOS } = getMobilePlatformInfo();
    const canNativeShare = !options?.forceFiles && isMobile && canShareMediaFiles(mediaKind);
    const shareTitle = itemToDownload.title || workspace.topic || 'ZeroLens Reel';
    const burnSig = shouldBurnCaptions ? getBurnSignature(itemToDownload) : '';

    setDownloadFeedback('');
    void reportCortexSignal({
      pipeline: 'pipeline-c',
      runId: workspace?.plan?.cortexRunId || workspace?.activeStoryId || '',
      signal: !options?.forceFiles && isMobile ? 'saved_to_gallery' : 'downloaded',
      templateId: workspace?.templateId || selectedTemplate || 'zack3d',
      metadata: { mediaKind, withCaptions: shouldBurnCaptions },
    });

    // Fast path (0ms synchronous user gesture): share/download already-burned captioned MP4 immediately
    if (shouldBurnCaptions && preparedBurnedFileRef.current?.key === burnSig && preparedBurnedFileRef.current?.file) {
      const cachedFile = preparedBurnedFileRef.current.file;
      if (canNativeShare && typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare({ files: [cachedFile] }))) {
        try {
          await navigator.share({ files: [cachedFile], title: shareTitle });
          setHasReadyBurnedShare(false);
          setDownloadFeedback(isIOS ? 'Opened Share menu — tap "Save Video" to save to Photos!' : 'Shared! Choose Photos / Gallery to save it.');
          return;
        } catch (shareErr) {
          if (shareErr?.name === 'AbortError') return;
          if (shareErr?.name === 'NotAllowedError') {
            setHasReadyBurnedShare(true);
            setDownloadFeedback('Captioned video ready! Tap "Tap to Save to Gallery" once more.');
            return;
          }
          // Fall through to clean blob download if Web Share is unsupported/blocked in this environment
        }
      }
      triggerBlobDownload(cachedFile, filename);
      setHasReadyBurnedShare(false);
      setDownloadFeedback('Saved to Downloads / Files.');
      return;
    }

    setIsDownloading(true);
    try {
      if (shouldBurnCaptions) {
        try {
          const { data: { session } = {} } = await supabase.auth.getSession().catch(() => ({ data: {} }));
          const headers = {
            'Content-Type': 'application/json',
            ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
          };
          const burnRes = await fetch(getApiUrl('/api/ugc/pipeline-c/burn-captions'), {
            method: 'POST',
            headers,
            body: JSON.stringify({
              videoUrl: itemToDownload.url,
              words: aiStudioCaptionWords,
              captionStyleId,
              captionSizeScale,
              captionYPercent,
              aspectRatio: workspace.aspectRatio || videoAspectRatio || '9:16',
              filename,
            }),
          });
          if (burnRes.ok && String(burnRes.headers.get('content-type') || '').includes('video/')) {
            const burnedBlob = await burnRes.blob();
            if (burnedBlob.size > 0) {
              const burnedFile = new File([burnedBlob], filename, { type: 'video/mp4' });
              preparedBurnedFileRef.current = { key: burnSig, file: burnedFile };

              if (canNativeShare && typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare({ files: [burnedFile] }))) {
                try {
                  await navigator.share({ files: [burnedFile], title: shareTitle });
                  setHasReadyBurnedShare(false);
                  setDownloadFeedback(isIOS ? 'Opened Share menu — tap "Save Video" to save to Photos!' : 'Shared! Choose Photos / Gallery to save it.');
                  return;
                } catch (shareErr) {
                  if (shareErr?.name === 'AbortError') return;
                  if (shareErr?.name === 'NotAllowedError') {
                    // User gesture expired while FFmpeg burned captions; keep file cached for 0ms next tap
                    setHasReadyBurnedShare(true);
                    setDownloadFeedback(
                      isIOS
                        ? 'Video with captions ready! Tap "Tap to Save to Gallery" to open Save Video.'
                        : 'Video with captions ready! Tap "Tap to Save to Gallery" to save to Gallery.'
                    );
                    return;
                  }
                }
              }

              triggerBlobDownload(burnedBlob, filename);
              setHasReadyBurnedShare(false);
              setDownloadFeedback('Saved to Downloads / Files.');
              return;
            }
          }
        } catch (burnErr) {
          console.warn('[AI Studio] CC burn-in download failed, falling back to raw video:', burnErr?.message || burnErr);
        }
      }

      if (canNativeShare) {
        const result = await saveMediaToGallery({
          url: itemToDownload.url,
          filename,
          kind: mediaKind,
          title: itemToDownload.title || workspace.topic || 'ZeroLens Media',
        });
        if (result.message) {
          setDownloadFeedback(result.message);
        }
        if (
          result.status === 'shared' ||
          result.status === 'cancelled' ||
          result.status === 'needs_tap' ||
          result.status === 'downloaded'
        ) {
          return;
        }
      }

      const resolvedUrl = itemToDownload.url.startsWith('/api/') ? getApiUrl(itemToDownload.url) : itemToDownload.url;
      let downloadedBlob = null;

      try {
        const response = await fetch(resolvedUrl, { cache: 'no-store' });
        const ctype = String(response.headers.get('content-type') || '').toLowerCase();
        if (response.ok && !ctype.includes('text/html') && !ctype.includes('application/json')) {
          const blob = await response.blob();
          if (blob.size > 128) downloadedBlob = blob;
        }
      } catch {
        // Direct fetch blocked by CORS; retry through backend media proxy below
      }

      if (!downloadedBlob && /^https?:\/\//i.test(resolvedUrl) && !resolvedUrl.includes('/api/proxy-image')) {
        try {
          const proxyResp = await fetch(
            getApiUrl(`/api/proxy-image?url=${encodeURIComponent(resolvedUrl)}&cors=1`),
            { cache: 'no-store' }
          );
          const ctype = String(proxyResp.headers.get('content-type') || '').toLowerCase();
          if (proxyResp.ok && !ctype.includes('text/html') && !ctype.includes('application/json')) {
            const blob = await proxyResp.blob();
            if (blob.size > 128) downloadedBlob = blob;
          }
        } catch {
          // Fall through to Content-Disposition attachment download via proxy
        }
      }

      if (downloadedBlob) {
        triggerBlobDownload(downloadedBlob, filename);
        setDownloadFeedback('Saved to Downloads / Files.');
      } else {
        triggerDirectFileDownload(buildProxyDownloadUrl(resolvedUrl, filename), filename);
        setDownloadFeedback('Download started — check your Downloads / Files.');
      }
      if (mediaKind === 'video' && /^https:\/\//i.test(resolvedUrl)) {
        const curMsgs = Array.isArray(readWorkspace().messages) ? readWorkspace().messages : [];
        updateWorkspace({
          messages: [
            ...curMsgs,
            {
              id: `msg-export-${Date.now()}`,
              role: 'assistant',
              text: '',
              createdAt: new Date().toISOString(),
              attachments: [],
              cards: [{ id: `card-exp-${Date.now()}`, type: 'exported', url: resolvedUrl, filename, stage: 'video' }],
            },
          ],
        });
      }
    } finally {
      setIsDownloading(false);
    }
  };

  const activeStudioMode = agentMode ? 'agent' : autoMode ? 'auto' : 'manual';
  const studioProject = useStudioProject({
    workspace,
    updateWorkspace,
    readWorkspace,
    assets,
    beats,
    characters,
    selectedTemplate,
    studioMode: activeStudioMode,
    videoEngine,
    videoResolution,
    videoAspectRatio,
    duration,
    z3dVoice,
    z3dVoiceEnabled,
    voiceMode,
    soundEffectsEnabled,
    busy,
    recreatingBeatId,
  });

  const productionCtxRef = useRef({});
  const productionActionsRef = useRef(null);
  if (!productionActionsRef.current) {
    productionActionsRef.current = createStylesProductionActions(productionCtxRef);
  }
  const {
    runProduction,
    handleManualScriptFile,
    startManualScriptPlan,
    resumeProduction,
    openRecreateDialog,
    confirmRecreateBeat,
    recreateBeat,
    addBeatAsset,
    recreateCharacter,
    getWorkspaceLocations,
    saveLocationPlan,
    addStoryLocation,
    updateStoryLocation,
    toggleLocationScene,
    recreateLocation,
    toggleReusableCharacter,
    setStageForRecreate,
    changeAutoMode,
    changeAgentMode,
    updateManualDraftScript,
    updateManualDraftBeat,
    applyManualHookSuggestion,
    updateManualVisualNotes,
    reviseManualDraft,
    prepareManualReferences,
    generateManualVideo,
  } = productionActionsRef.current;

  const branchStoryForSettingsChange = useCallback(async ({
    templateId: nextTemplateId,
    aspectRatio: nextAspectRatio,
    studioMode: nextMode,
    reasonLabel = 'Settings changed',
  } = {}) => {
    const current = readWorkspace();
    if (current.activeStoryId) {
      try {
        await persistProjectSnapshot(current);
      } catch (err) {
        console.warn('[StudioProject] Could not snapshot parent branch before settings fork:', err?.message);
      }
    }
    const branchId = `pipeline-c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const resolvedTemplate = nextTemplateId !== undefined ? normalizeTemplateId(nextTemplateId) : selectedTemplate;
    const resolvedRatio = nextAspectRatio || videoAspectRatio;
    const resolvedMode = nextMode || activeStudioMode;
    const tplObj = TEMPLATES.find((t) => t.id === resolvedTemplate) || TEMPLATES[0];
    const branchTitle = current.topic ? `${current.topic} (Branch)` : '';
    const branchWorkspace = {
      ...current,
      activeStoryId: branchId,
      versionBranchParent: current.activeStoryId || null,
      topic: branchTitle,
      templateId: resolvedTemplate,
      templateName: tplObj?.name || 'No Template',
      studioMode: resolvedMode,
      agentMode: resolvedMode === 'agent',
      aspectRatio: resolvedRatio,
      status: 'draft',
      pipelineStage: 'planning',
      stageMessage: `${reasonLabel} — started new branch keeping your previous version intact.`,
      beatVersions: {},
      videoVersions: [],
      activeVideoVersion: null,
      queuedEdits: [],
      assets: [],
      messages: [
        {
          id: `branch-msg-${Date.now()}`,
          role: 'assistant',
          text: `${reasonLabel}. Branched from "${current.topic || 'previous chat'}" so your existing shots remain saved.`,
          createdAt: new Date().toISOString(),
          attachments: [],
          cards: [],
        },
      ],
      clientUpdatedAt: Date.now(),
    };
    localStorage.setItem(getActiveWorkspaceStorageKey(), JSON.stringify(branchWorkspace));
    lastSavedProjectRef.current = '';
    lastFailedProjectRef.current = '';
    setWorkspace(branchWorkspace);
    if (nextTemplateId !== undefined) chooseTemplate(resolvedTemplate);
    if (nextAspectRatio) setVideoAspectRatio(resolvedRatio);
    if (nextMode === 'agent') changeAgentMode(true);
    else if (nextMode === 'auto') changeAutoMode(true);
    else if (nextMode === 'manual') changeAutoMode(false);
    void refreshSavedStories();
    return branchId;
  }, [selectedTemplate, videoAspectRatio, activeStudioMode, changeAgentMode, changeAutoMode, refreshSavedStories, persistProjectSnapshot]);

  productionCtxRef.current = {
    workspace, selectedTemplate, autoMode, agentMode, videoEngine, changeVideoEngine, duration, setDuration, videoResolution, videoAspectRatio, manualImportMode, setManualImportMode, manualScriptText, manualScriptFileName, storyboardImageFile, storyboardImageName, clearStoryboardImage, z3dVoice, z3dVoiceEnabled, voiceMode, setVoiceMode, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, z3dVoiceoverDuration, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, setAgentMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab, studioProject,
  };
  runProductionRef.current = runProduction;

  useEffect(() => () => {
    if (voiceoverObjectUrlRef.current) URL.revokeObjectURL(voiceoverObjectUrlRef.current);
    if (storyboardImageObjectUrlRef.current) URL.revokeObjectURL(storyboardImageObjectUrlRef.current);
  }, []);

  const manualDraft = workspace.manualDraft || null;
  const isManualProductAd = Boolean((manualDraft?.templateId || selectedTemplate) === 'productAd');
  const manualHookSuggestions = Array.isArray(manualDraft?.hookSuggestions) ? manualDraft.hookSuggestions : Array.isArray(manualDraft?.plan?.hookSuggestions) ? manualDraft.plan.hookSuggestions : [];
  const manualScriptChanged = Boolean(manualDraft && manualDraft.script.trim() !== String(manualDraft.sourceScript ?? manualDraft.plan?.voiceover ?? '').trim());
  const manualVisualChange = Boolean(manualDraft?.visualNotes?.trim());
  const manualNeedsReferenceRefresh = Boolean(manualDraft && (workspace.assets || []).some((asset) => asset.badge === 'UPLOADED' && asset.kind === 'Images' && (!asset.storyId || asset.storyId === manualDraft.storyId) && !(manualDraft.referenceUrls || []).includes(asset.url)));
  const manualAction = manualDraft?.stage === 'references_ready' && !manualScriptChanged && !manualVisualChange && !manualNeedsReferenceRefresh ? generateManualVideo : prepareManualReferences;
  const manualActionLabel = manualDraft?.stage !== 'references_ready' ? 'Generate scene keyframes' : manualScriptChanged || manualVisualChange || manualNeedsReferenceRefresh ? 'Rebuild scene keyframes' : 'Generate video';
  const manualUploadedReferences = manualDraft ? (workspace.assets || []).filter((asset) => asset.badge === 'UPLOADED' && asset.kind === 'Images' && (!asset.storyId || asset.storyId === manualDraft.storyId)) : [];

  return {
    shorts, workspace, setWorkspace, selectedTemplate, autoMode, agentMode, videoEngine, changeVideoEngine, filter, setFilter, selected, setSelected,
    duration, setDuration, videoResolution, setVideoResolution, videoAspectRatio, setVideoAspectRatio,
    prompt, setPrompt, z3dInput, setZ3dInput, manualScriptOpen, setManualScriptOpen, manualImportMode, setManualImportMode,
    manualScriptText, setManualScriptText, manualScriptFileName, setManualScriptFileName,
    storyboardImageFile, storyboardImageName, storyboardImageUrl, handleStoryboardImageFile, clearStoryboardImage, removeUploadedAsset,
    z3dVoiceoverFile, z3dVoiceoverName, z3dVoiceoverUrl, z3dVoiceoverDuration,
    z3dVoiceoverPlaying, setZ3dVoiceoverPlaying, productPhotoFile, productPhotoName, productPhotoUrl,
    soundEffectsEnabled, setSoundEffectsEnabled, boardTab, setBoardTab, recreatingBeatId, pendingRecreateBeat, setPendingRecreateBeat,
    recreateInstructions, setRecreateInstructions, manualReferenceKind, setManualReferenceKind,
    manualReferenceTarget, setManualReferenceTarget, error, setError, activePopover, setActivePopover,
    z3dEngine, setZ3dEngine, z3dVoice, setZ3dVoice, z3dVoiceEnabled, setZ3dVoiceEnabled, voiceMode, setVoiceMode,
    isPreviewPlaying, setIsPreviewPlaying, previewTime, setPreviewTime, previewDuration, setPreviewDuration,
    previewMuted, setPreviewMuted, showCCStudio, setShowCCStudio,
    savedStories, savedStoriesLoading, savedStoriesError, savedStoriesMenuOpen, setSavedStoriesMenuOpen,
    templateMenuOpen, setTemplateMenuOpen, ratioMenuOpen, setRatioMenuOpen, resMenuOpen, setResMenuOpen,
    modeMenuOpen, setModeMenuOpen, engineMenuOpen, setEngineMenuOpen,
    mobileHistoryOpen, setMobileHistoryOpen, templateMenuRef, chatTextareaRef, manualScriptTextareaRef,
    startingNewStory, mobileScriptViewport, openingStoryId, deletingStoryId, r2SyncStatus, r2SyncError,
    recreatingCharacterId, recreatingLocationId, isUploadingReference, busyRef, previewVideoRef, audioFileInputRef,
    productPhotoInputRef, audioPreviewAudioRef, savedStoriesMenuRef, embedded, assets, galleryAssets, visibleAssets, beats,
    characters, continuityLocked, busy, activePreviewItem, aiStudioCaptionWords, ccStudioAdapter,
    captionStyleId, sizeScale: captionSizeScale, captionSizeScale, captionYPercent, hideCaptions,
    handlePasteManualScript, updateWorkspace, retryR2ProjectSave, chooseTemplate, sceneEditFor, updateSceneEdit,
    applyStoryboardCuts, stopProduction, deleteStory, startNewStory, openSavedStory, openSavedStories,
    addReference, handleZ3DVoiceoverFile, clearProductPhoto, handleProductPhotoFile, clearZ3DVoiceover,
    toggleVoiceoverPreview, runProduction, handleManualScriptFile, startManualScriptPlan, resumeProduction,
    openRecreateDialog, confirmRecreateBeat, recreateBeat, recreateCharacter, recreateLocation, addStoryLocation,
    updateStoryLocation, toggleLocationScene, toggleReusableCharacter, changeAutoMode, changeAgentMode, updateManualDraftScript,
    updateManualDraftBeat, applyManualHookSuggestion, updateManualVisualNotes, reviseManualDraft, prepareManualReferences, generateManualVideo,
    manualDraft, isManualProductAd, manualHookSuggestions, manualScriptChanged, manualVisualChange, manualNeedsReferenceRefresh,
    manualAction, manualActionLabel, manualUploadedReferences, mobileAiTab, setMobileAiTab, handleMobileDownload, isDownloading,
    downloadFeedback, hasReadyBurnedShare, hasBurnableCC, studioProject, activeStudioMode, branchStoryForSettingsChange,
  };
}
