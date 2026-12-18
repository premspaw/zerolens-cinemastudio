import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { getApiUrl, resolveUrl } from '../../../../config/apiConfig';
import { supabase } from '../../../../lib/supabase';
import { useAppStore } from '../../../../store';
import { resolveBlobToBase64 } from '../../SeedanceEngine';
import { calculateEngineCredits } from '../../../../config/shortsConfig';
import { filmCredits, isVivixVideoModel, VIVIX_AUTO_MODEL_ID, VIVIX_MAX_MOTION_BYTES, VIVIX_MAX_SEED, VIVIX_REFERENCE_LIMITS } from '../../../../config/vivixVideo';
import { cinemaVideoEngineLabel, getCinemaReferenceClipLimits, getFilmSettings, getHappyWanSettings, getMuseSettings, HAPPYWAN_REFERENCE_LIMITS, isCinemaVideoEngine, isHappyWanVideoModel, isMuseVideoModel, MAGIC_VIDEO_MODEL, MUSE_REFERENCE_LIMITS } from '../../../../config/cinemaVideoEngines';
import { applyCinemaAudioPreferences } from '../../../../config/cinemaAudioPrompt';
import { useHappyWanQuote } from './useHappyWanQuote';
import {
  buildAiWriterRefContext,
  buildNamedRefEntries,
  buildProjectRefMeta,
  compileKeyframeNamedPrompt,
  compileNamedRefPrompt,
} from '../../utils/projectRefTags';

const MAGIC_REFERENCE_LIMITS = { images: 10, videos: 5, audios: 5 };
const sumTrackDuration = (tracks) => tracks.reduce((sum, track) => sum + (Number(track?.duration) || 0), 0);

export function useSidePanelState(props) {
  const {
    isOpen,
    onClose,
    inlineMode = false,
    activeEngine,
    setActiveEngine,
    activeTab,
    setActiveTab,
    panelTab = 'omni',
    setPanelTab,
    firstFrameImage,
    firstFramePreview,
    lastFrameImage,
    lastFramePreview,
    setFirstFrameImage,
    setFirstFramePreview,
    setLastFrameImage,
    setLastFramePreview,
    omniFirstFrameImage,
    omniFirstFramePreview,
    omniLastFrameImage,
    omniLastFramePreview,
    omniRefImages = ['', '', '', '', ''],
    omniRefPreviews = ['', '', '', '', ''],
    setOmniRefImages,
    setOmniRefPreviews,
    setOmniFirstFrameImage,
    setOmniFirstFramePreview,
    setOmniLastFrameImage,
    setOmniLastFramePreview,
    omniMultiImages: propOmniMultiImages,
    setOmniMultiImages: propSetOmniMultiImages,
    omniMultiVideos: propOmniMultiVideos,
    setOmniMultiVideos: propSetOmniMultiVideos,
    omniRefVideoPreview: propOmniRefVideoPreview,
    setOmniRefVideoPreview: propSetOmniRefVideoPreview,
    omniRefVideoDuration = 0,
    setOmniRefVideoDuration,
    handleFileUpload,
    setUploadTarget,
    handleClearRef,
    fileInputRef,
    duration = 6,
    setDuration,
    aspectRatio = '16:9',
    setAspectRatio,
    resolution = '720p',
    setResolution,
    generateAudio = false,
    setGenerateAudio,
    generateMusic = false,
    setGenerateMusic,
    omniTask = 'auto',
    setOmniTask,
    showRefBoard,
    setShowRefBoard,
    promptText = '',
    setPromptText,
    omniPromptText = '',
    setOmniPromptText,
    handleGenerate,
    isBusy = false,
    activeJobsCount = 0,
    maxConcurrent = 4,
    userCredits: propUserCredits,
    requiredCredits = 10,
    canGenerate = true,
    allRefItems = [],
    gallery = [],
    motionSubjectImage: propMotionSubjectImage,
    setMotionSubjectImage: propSetMotionSubjectImage,
    motionSubjectPreview: propMotionSubjectPreview,
    setMotionSubjectPreview: propSetMotionSubjectPreview,
    motionRefVideo: propMotionRefVideo,
    setMotionRefVideo: propSetMotionRefVideo,
    motionRefVideoPreview: propMotionRefVideoPreview,
    setMotionRefVideoPreview: propSetMotionRefVideoPreview,
    motionRefVideoDuration: propMotionRefVideoDuration = 5,
    setMotionRefVideoDuration: propSetMotionRefVideoDuration,
    motionMode: propMotionMode = 'std',
    setMotionMode: propSetMotionMode,
    characterOrientation: propCharacterOrientation = 'video',
    setCharacterOrientation: propSetCharacterOrientation,
    backgroundSource: propBackgroundSource = 'input_video',
    setBackgroundSource: propSetBackgroundSource,
    extensionSourceVideo: propExtensionSourceVideo,
    setExtensionSourceVideo: propSetExtensionSourceVideo,
    extensionDuration: propExtensionDuration = 4,
    setExtensionDuration: propSetExtensionDuration,
    extensionPrompt: propExtensionPrompt = '',
    setExtensionPrompt: propSetExtensionPrompt,
    handleExtensionGenerate: propHandleExtensionGenerate,
    handleOmniEditGenerate: propHandleOmniEditGenerate
  } = props;
  // Video File Input Ref & State for Omni Flash Reference Video
  const videoInputRef = useRef(null);
  const [localVideoPreview, setLocalVideoPreview] = useState(null);
  const [isVideoUploading, setIsVideoUploading] = useState(false);
  const [showDocs, setShowDocs] = useState(false);
  const [galleryPickerSlot, setGalleryPickerSlot] = useState(null); // { type: 'image' | 'video' | 'first' | 'last' | 'motion_subject' | 'motion_video', slotIdx?: number }

  // Kling 3.0 Motion Control & Remix Local States & Refs
  const motionImageInputRef = useRef(null);
  const remixImageInputRef = useRef(null);
  const motionVideoInputRef = useRef(null);
  const [isUploadingMotionImage, setIsUploadingMotionImage] = useState(false);
  const [isUploadingMotionVideo, setIsUploadingMotionVideo] = useState(false);
  const [motionEngine, setMotionEngine] = useState('easy'); // 'easy' (Motion Easy - Omni Flash) or 'kling' (Kling 3.0 via Kie.ai)
  const DEFAULT_MOTION_PROMPT = "Motion control: Retarget the exact motion and choreography from the driving video. The subject's exact face, facial structure, features, eyes, and identity must strictly match the attached subject image with 100% facial preservation and character consistency.";

  const [internalMotionSubjectImage, setInternalMotionSubjectImage] = useState('');
  const [internalMotionSubjectPreview, setInternalMotionSubjectPreview] = useState('');
  const [internalMotionRefVideo, setInternalMotionRefVideo] = useState('');
  const [internalMotionRefVideoPreview, setInternalMotionRefVideoPreview] = useState('');
  const [internalMotionRefVideoDuration, setInternalMotionRefVideoDuration] = useState(5);
  const [internalMotionMode, setInternalMotionMode] = useState('720p');
  const [internalCharacterOrientation, setInternalCharacterOrientation] = useState('video');
  const [internalBackgroundSource, setInternalBackgroundSource] = useState('input_video');

  const motionSubjectImage = propMotionSubjectImage !== undefined ? propMotionSubjectImage : internalMotionSubjectImage;
  const setMotionSubjectImage = propSetMotionSubjectImage || setInternalMotionSubjectImage;
  const motionSubjectPreview = propMotionSubjectPreview !== undefined ? propMotionSubjectPreview : internalMotionSubjectPreview;
  const setMotionSubjectPreview = propSetMotionSubjectPreview || setInternalMotionSubjectPreview;
  const motionRefVideo = propMotionRefVideo !== undefined ? propMotionRefVideo : internalMotionRefVideo;
  const setMotionRefVideo = propSetMotionRefVideo || setInternalMotionRefVideo;
  const motionRefVideoPreview = propMotionRefVideoPreview !== undefined ? propMotionRefVideoPreview : internalMotionRefVideoPreview;
  const setMotionRefVideoPreview = propSetMotionRefVideoPreview || setInternalMotionRefVideoPreview;
  const motionRefVideoDuration = propMotionRefVideoDuration !== undefined ? propMotionRefVideoDuration : internalMotionRefVideoDuration;
  const setMotionRefVideoDuration = propSetMotionRefVideoDuration || setInternalMotionRefVideoDuration;
  const motionMode = propMotionMode !== undefined ? propMotionMode : internalMotionMode;
  const setMotionMode = propSetMotionMode || setInternalMotionMode;
  const characterOrientation = propCharacterOrientation !== undefined ? propCharacterOrientation : internalCharacterOrientation;
  const setCharacterOrientation = propSetCharacterOrientation || setInternalCharacterOrientation;
  const backgroundSource = propBackgroundSource !== undefined ? propBackgroundSource : internalBackgroundSource;
  const setBackgroundSource = propSetBackgroundSource || setInternalBackgroundSource;

  // Shorts Credit Balance (Authoritative global userShorts first, prop fallback)
  const storeUserShorts = useAppStore(state => state.userShorts);
  const userCredits = storeUserShorts ?? propUserCredits ?? 0;

  // 8-second Cooldown & Double-click Prevention
  const [isCooldown, setIsCooldown] = useState(false);
  const cooldownTimerRef = useRef(null);

  const startCooldown = (secs = 8) => {
    if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
    setIsCooldown(true);
    cooldownTimerRef.current = setTimeout(() => {
      setIsCooldown(false);
      cooldownTimerRef.current = null;
    }, secs * 1000);
  };

  useEffect(() => {
    const handleResetCooldown = () => {
      if (cooldownTimerRef.current) {
        clearTimeout(cooldownTimerRef.current);
        cooldownTimerRef.current = null;
      }
      setIsCooldown(false);
    };
    window.addEventListener('zerolens_reset_cooldown', handleResetCooldown);
    return () => {
      window.removeEventListener('zerolens_reset_cooldown', handleResetCooldown);
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
    };
  }, []);

  // Multi-Reference States for Omni Multi-Ref Mode (4 Image Slots + 3 Video Slots)
  const [internalMultiImages, setInternalMultiImages] = useState(['', '', '', '']);
  const [internalMultiVideos, setInternalMultiVideos] = useState(['', '', '']);
  const omniMultiImages = propOmniMultiImages || internalMultiImages;
  const setOmniMultiImages = propSetOmniMultiImages || setInternalMultiImages;
  const omniMultiVideos = propOmniMultiVideos || internalMultiVideos;
  const setOmniMultiVideos = propSetOmniMultiVideos || setInternalMultiVideos;
  const omniRefVideoPreview = propOmniRefVideoPreview !== undefined ? propOmniRefVideoPreview : localVideoPreview;
  const setOmniRefVideoPreview = propSetOmniRefVideoPreview || setLocalVideoPreview;

  // Video Extension State (Supports prop injection or global store sync)
  const storeExtensionSourceVideo = useAppStore(state => state.extensionSourceVideo);
  const storeSetExtensionSourceVideo = useAppStore(state => state.setExtensionSourceVideo);
  const storeExtensionDuration = useAppStore(state => state.extensionDuration);
  const storeSetExtensionDuration = useAppStore(state => state.setExtensionDuration);
  const storeExtensionPrompt = useAppStore(state => state.extensionPrompt);
  const storeSetExtensionPrompt = useAppStore(state => state.setExtensionPrompt);

  const extensionSourceVideo = (propExtensionSourceVideo !== undefined && propExtensionSourceVideo !== null)
    ? propExtensionSourceVideo
    : storeExtensionSourceVideo;
  const setExtensionSourceVideo = useCallback((val) => {
    if (propSetExtensionSourceVideo) propSetExtensionSourceVideo(val);
    if (storeSetExtensionSourceVideo) storeSetExtensionSourceVideo(val);
  }, [propSetExtensionSourceVideo, storeSetExtensionSourceVideo]);

  const extensionDuration = propExtensionDuration || storeExtensionDuration || 4;
  const setExtensionDuration = propSetExtensionDuration || storeSetExtensionDuration;
  const extensionPrompt = propExtensionPrompt !== undefined ? propExtensionPrompt : (storeExtensionPrompt || '');
  const setExtensionPrompt = propSetExtensionPrompt || storeSetExtensionPrompt;
  const handleExtensionGenerate = propHandleExtensionGenerate;
  const handleOmniEditGenerate = propHandleOmniEditGenerate;

  // Video Edit Engine State (Omni Flash only)
  const storeRemixEngine = useAppStore(state => state.remixEngine);
  const storeSetRemixEngine = useAppStore(state => state.setRemixEngine);
  const [localRemixEngine, setLocalRemixEngine] = useState('omni');
  const remixEngine = 'omni';
  const setRemixEngine = useCallback(() => {
    setLocalRemixEngine('omni');
    if (storeSetRemixEngine) storeSetRemixEngine('omni');
  }, [storeSetRemixEngine]);

  // ── MAGI-2 MULTIMODAL REFERENCE STATES (10 Images, 5 Videos 2-30s, 5 Audios 2-30s, Optional Seed) ──
  const [refMetaByUrl, setRefMetaByUrl] = useState({});
  const [magi2Images, setMagi2Images] = useState([]);
  const [magi2Videos, setMagi2Videos] = useState([]);
  const [magi2Audios, setMagi2Audios] = useState([]);
  const [magi2Seed, setMagi2Seed] = useState('');
  const [localCinemaEngine, setLocalCinemaEngine] = useState(MAGIC_VIDEO_MODEL);
  const [localFilmSettings, setLocalFilmSettings] = useState(getFilmSettings);
  const cinemaEngine = props.cinemaEngine || (isCinemaVideoEngine(activeEngine) ? activeEngine : localCinemaEngine);
  const setCinemaEngine = props.onSelectCinemaEngine || ((engine) => {
    setLocalCinemaEngine(engine);
    setActiveTab('video');
    setActiveEngine(engine);
  });
  const filmSettings = props.filmSettings || localFilmSettings;
  const setFilmSettings = props.setFilmSettings || setLocalFilmSettings;
  const { resolution: vivixResolution, duration: vivixDuration, aspectRatio: vivixAspectRatio } = filmSettings;
  const setVivixResolution = (resolution) => setFilmSettings(settings => ({ ...settings, resolution }));
  const setVivixDuration = (duration) => setFilmSettings(settings => ({ ...settings, duration }));
  const setVivixAspectRatio = (aspectRatio) => setFilmSettings(settings => ({ ...settings, aspectRatio }));
  const usesVivix = isVivixVideoModel(cinemaEngine);
  const usesHappyWan = isHappyWanVideoModel(cinemaEngine);
  const usesMuse = isMuseVideoModel(cinemaEngine);

  // HappyWan pricing is backend-quoted: provider rates, the fixed USD→INR rate and the duration
  // margin tiers live only on the server, so the browser must never multiply them itself. The
  // same quote feeds the cost card AND the pre-generation balance check, so a user can never be
  // stopped (or waved through) by a number that disagrees with what gets charged.
  const {
    quote: happyWanQuote,
    loading: happyWanQuoteLoading,
    error: happyWanQuoteError,
  } = useHappyWanQuote({
    engine: cinemaEngine,
    resolution,
    duration,
    videos: magi2Videos,
    enabled: panelTab === 'magi-2',
  });
  const cinemaReferenceLimits = usesVivix
    ? VIVIX_REFERENCE_LIMITS
    : usesMuse
      ? MUSE_REFERENCE_LIMITS
      : usesHappyWan ? HAPPYWAN_REFERENCE_LIMITS : MAGIC_REFERENCE_LIMITS;
  // One source of truth for the reference clip window: the deck prints this label
  // and the upload handlers below enforce exactly these numbers.
  const {
    minSeconds: minTrackDuration,
    maxSeconds: maxTrackDuration,
    maxTotalSeconds: maxTrackTotal,
    label: referenceClipRangeLabel,
  } = getCinemaReferenceClipLimits(cinemaEngine);
  const cinemaEngineName = cinemaVideoEngineLabel(cinemaEngine);
  const magi2ImageInputRef = useRef(null);
  const magi2VideoInputRef = useRef(null);
  const magi2AudioInputRef = useRef(null);

  const handleMagi2ImageSelect = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const showToast = useAppStore.getState().showToast;
    const remaining = Math.max(0, cinemaReferenceLimits.images - magi2Images.length);
    const toAdd = files.slice(0, remaining);
    const urls = [];
    for (const file of toAdd) {
      const maxMb = usesVivix ? 10 : 30;
      if (file.size > maxMb * 1024 * 1024) {
        showToast?.(`"${file.name}" exceeds the ${maxMb} MB image limit.`, 'error');
        continue;
      }
      urls.push(URL.createObjectURL(file));
    }
    if (urls.length > 0) {
      const startIdx = magi2Images.length;
      setMagi2Images((prev) => [...prev, ...urls].slice(0, cinemaReferenceLimits.images));
      urls.forEach((_, offset) => autoTagIfMissing(`@image${startIdx + offset + 1}`));
      showToast?.(`Added ${urls.length} ${cinemaEngineName} image reference${urls.length > 1 ? 's' : ''}.`, 'success');
    }
  };

  const handleMagi2VideoSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const showToast = useAppStore.getState().showToast;
    if (magi2Videos.length >= cinemaReferenceLimits.videos) {
      showToast?.(`${cinemaEngineName} supports up to ${cinemaReferenceLimits.videos} reference videos.`, 'error');
      return;
    }
    const maxBytes = usesVivix ? VIVIX_MAX_MOTION_BYTES : 200 * 1024 * 1024;
    if (file.size > maxBytes) {
      showToast?.(`Reference video must be ${maxBytes / 1024 / 1024} MB or smaller.`, 'error');
      return;
    }
    const objUrl = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.src = objUrl;
    probe.onloadedmetadata = () => {
      const dur = usesVivix ? Number(probe.duration) : Math.round((probe.duration || 0) * 10) / 10;
      const existingTotal = sumTrackDuration(magi2Videos);
      if (dur > maxTrackDuration || (dur > 0 && dur < minTrackDuration)) {
        URL.revokeObjectURL(objUrl);
        showToast?.(`${cinemaEngineName} reference videos must be ${referenceClipRangeLabel}.`, 'error');
        return;
      }
      if (existingTotal + dur > maxTrackTotal) {
        URL.revokeObjectURL(objUrl);
        showToast?.(`Total reference video duration cannot exceed ${maxTrackTotal}s.`, 'error');
        return;
      }
      const nextIdx = magi2Videos.length + 1;
      setMagi2Videos((prev) => [...prev, { url: objUrl, duration: dur || 5, name: file.name }].slice(0, cinemaReferenceLimits.videos));
      autoTagIfMissing(`@video${nextIdx}`);
      showToast?.(`Added ${cinemaEngineName} reference video (${dur ? dur.toFixed(1) : '?'}s).`, 'success');
    };
    probe.onerror = () => {
      const nextIdx = magi2Videos.length + 1;
      setMagi2Videos((prev) => [...prev, { url: objUrl, duration: 5, name: file.name }].slice(0, cinemaReferenceLimits.videos));
      autoTagIfMissing(`@video${nextIdx}`);
    };
  };

  const handleMagi2AudioSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const showToast = useAppStore.getState().showToast;
    if (magi2Audios.length >= cinemaReferenceLimits.audios) {
      showToast?.(`${cinemaEngineName} supports up to ${cinemaReferenceLimits.audios} reference audio clips.`, 'error');
      return;
    }
    const maxMb = usesVivix ? 10 : 15;
    if (file.size > maxMb * 1024 * 1024) {
      showToast?.(`Reference audio must be ${maxMb} MB or smaller.`, 'error');
      return;
    }
    const objUrl = URL.createObjectURL(file);
    const probe = document.createElement('audio');
    probe.preload = 'metadata';
    probe.src = objUrl;
    probe.onloadedmetadata = () => {
      const dur = usesVivix ? Number(probe.duration) : Math.round((probe.duration || 0) * 10) / 10;
      const existingTotal = sumTrackDuration(magi2Audios);
      if (dur > maxTrackDuration || (dur > 0 && dur < minTrackDuration)) {
        URL.revokeObjectURL(objUrl);
        showToast?.(`${cinemaEngineName} audio clips must be ${referenceClipRangeLabel}.`, 'error');
        return;
      }
      if (existingTotal + dur > maxTrackTotal) {
        URL.revokeObjectURL(objUrl);
        showToast?.(`Total reference audio duration cannot exceed ${maxTrackTotal}s.`, 'error');
        return;
      }
      const nextIdx = magi2Audios.length + 1;
      setMagi2Audios((prev) => [...prev, { url: objUrl, duration: dur || 5, name: file.name }].slice(0, cinemaReferenceLimits.audios));
      autoTagIfMissing(`@audio${nextIdx}`);
      showToast?.(`Added ${cinemaEngineName} audio clip (${dur ? dur.toFixed(1) : '?'}s).`, 'success');
    };
    probe.onerror = () => {
      const nextIdx = magi2Audios.length + 1;
      setMagi2Audios((prev) => [...prev, { url: objUrl, duration: 5, name: file.name }].slice(0, cinemaReferenceLimits.audios));
      autoTagIfMissing(`@audio${nextIdx}`);
    };
  };

  const handleRemoveMagi2Image = (idx) => setMagi2Images((prev) => prev.filter((_, i) => i !== idx));
  const handleRemoveMagi2Video = (idx) => setMagi2Videos((prev) => prev.filter((_, i) => i !== idx));
  const handleRemoveMagi2Audio = (idx) => setMagi2Audios((prev) => prev.filter((_, i) => i !== idx));

  const handlePickMagi2Image = (item) => {
    if (!item?.url || magi2Images.length >= cinemaReferenceLimits.images) return;
    const nextIdx = magi2Images.length + 1;
    setMagi2Images((prev) => (prev.length < cinemaReferenceLimits.images ? [...prev, item.url] : prev));
    autoTagIfMissing(`@image${nextIdx}`);
    setGalleryPickerSlot(null);
    useAppStore.getState().showToast?.(`Added @image${nextIdx} to ${cinemaEngineName}.`, 'success');
  };

  const handlePickMagi2Video = (item) => {
    if (!item?.url || magi2Videos.length >= cinemaReferenceLimits.videos) return;
    const dur = Number(item.duration) || 5;
    if (dur > maxTrackDuration || dur < minTrackDuration) {
      useAppStore.getState().showToast?.(`${cinemaEngineName} reference videos must be ${referenceClipRangeLabel}.`, 'error');
      return;
    }
    if (sumTrackDuration(magi2Videos) + dur > maxTrackTotal) {
      useAppStore.getState().showToast?.(`Total reference video duration cannot exceed ${maxTrackTotal}s.`, 'error');
      return;
    }
    const nextIdx = magi2Videos.length + 1;
    setMagi2Videos((prev) => (prev.length < cinemaReferenceLimits.videos ? [...prev, { url: item.url, duration: dur, name: item.name || 'Video' }] : prev));
    autoTagIfMissing(`@video${nextIdx}`);
    setGalleryPickerSlot(null);
    useAppStore.getState().showToast?.(`Added @video${nextIdx} to ${cinemaEngineName}.`, 'success');
  };

  // ── SEEDANCE MULTIMODAL STATES (Supports up to 30 Images, 3 Videos, 3 Audios, First/Last Frame) ──
  const [seedanceSubModel, setSeedanceSubModel] = useState('seedance-fast');
  const [seedanceImages, setSeedanceImages] = useState(Array(30).fill(''));
  const [seedanceVideos, setSeedanceVideos] = useState(['', '', '']);
  const [seedanceVideoDurations, setSeedanceVideoDurations] = useState([0, 0, 0]);
  const [seedanceAudios, setSeedanceAudios] = useState(['', '', '']);
  const [seedanceFirstFrame, setSeedanceFirstFrame] = useState('');
  const [seedanceLastFrame, setSeedanceLastFrame] = useState('');
  const [seedanceAddMenuOpen, setSeedanceAddMenuOpen] = useState(false);
  // Sub-tab state for the Transition main tab
  const [transitionSubTab, setTransitionSubTab] = useState('sequence'); // 'sequence' | 'omni-keyframe'
  // Drama (omni-multi) uses Omni Flash 1.2 exclusively
  const [multiRefEngine, setMultiRefEngine] = useState('gemini-omni-1.2-flash');

  const handlePickSeedanceImage = (item, slotIdx) => {
    const next = [...seedanceImages];
    next[slotIdx] = item.url;
    setSeedanceImages(next);
    autoTagIfMissing(`@image${slotIdx + 1}`);
    setGalleryPickerSlot(null);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast(`Added to @image${slotIdx + 1}!`, "success");
  };

  const handlePickSeedanceVideo = (item, slotIdx) => {
    let dur = Number(item.duration) || 0;
    if (dur > 15.05) {
      const showToast = useAppStore.getState().showToast;
      const msg = `Seedance video reference must be 15s or shorter (${Math.round(dur * 10) / 10}s detected).`;
      if (showToast) showToast(msg, "error");
      else alert(msg);
      return;
    }
    const next = [...seedanceVideos];
    next[slotIdx] = item.url;
    setSeedanceVideos(next);
    setSeedanceVideoDurations(prev => {
      const copy = [...prev];
      copy[slotIdx] = Math.max(1, Math.round(dur * 10) / 10 || 5);
      return copy;
    });

    // If item.duration wasn't pre-saved in DB metadata, probe the video header immediately
    if (!dur && item.url) {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.src = item.url;
      v.onloadedmetadata = () => {
        if (v.duration && v.duration > 0) {
          const probed = Math.max(1, Math.round(v.duration * 10) / 10);
          setSeedanceVideoDurations(prev => {
            const copy = [...prev];
            copy[slotIdx] = probed;
            return copy;
          });
        }
      };
    }

    autoTagIfMissing(`@video${slotIdx + 1}`);
    setGalleryPickerSlot(null);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast(`Added to @video${slotIdx + 1}!`, "success");
  };

  const handlePickSeedanceFirstFrame = (item) => {
    setSeedanceFirstFrame(item.url);
    if (setFirstFramePreview) setFirstFramePreview(item.url);
    if (setFirstFrameImage) setFirstFrameImage(item.url);
    if (setOmniFirstFramePreview) setOmniFirstFramePreview(item.url);
    if (setOmniFirstFrameImage) setOmniFirstFrameImage(item.url);
    autoTagIfMissing('@first_frame');
    setGalleryPickerSlot(null);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Start Frame attached for Seedance!", "success");
  };

  const handlePickSeedanceLastFrame = (item) => {
    setSeedanceLastFrame(item.url);
    if (setLastFramePreview) setLastFramePreview(item.url);
    if (setLastFrameImage) setLastFrameImage(item.url);
    if (setOmniLastFramePreview) setOmniLastFramePreview(item.url);
    if (setOmniLastFrameImage) setOmniLastFrameImage(item.url);
    autoTagIfMissing('@last_frame');
    setGalleryPickerSlot(null);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("End Frame attached for Seedance!", "success");
  };

  const handlePickGalleryImage = (item, slotIdx) => {
    const next = [...omniMultiImages];
    next[slotIdx] = item.url;
    setOmniMultiImages(next);
    autoTagIfMissing(`@image${slotIdx + 1}`);
    setGalleryPickerSlot(null);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast(`Added to @image${slotIdx + 1}!`, "success");
  };

  const handlePickGalleryVideo = (item, slotIdx) => {
    const dur = Number(item.duration) || 0;
    if (dur > 15.05) {
      const showToast = useAppStore.getState().showToast;
      const msg = `Video exceeds 15s limit (${Math.round(dur * 10) / 10}s). Please use a clip up to 15 seconds.`;
      if (showToast) showToast(msg, "error");
      else alert(msg);
      return;
    }
    const next = [...omniMultiVideos];
    next[slotIdx] = item.url;
    setOmniMultiVideos(next);
    autoTagIfMissing(`@video${slotIdx + 1}`);
    setGalleryPickerSlot(null);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast(`Added to @video${slotIdx + 1}!`, "success");
  };

  const handlePickFirstFrame = (item) => {
    setSeedanceFirstFrame(item.url);
    if (setOmniFirstFramePreview) setOmniFirstFramePreview(item.url);
    if (setOmniFirstFrameImage) setOmniFirstFrameImage(item.url);
    if (setFirstFramePreview) setFirstFramePreview(item.url);
    if (setFirstFrameImage) setFirstFrameImage(item.url);
    if (setOmniRefPreviews) setOmniRefPreviews(prev => { const n = [...prev]; n[0] = item.url; return n; });
    if (setOmniRefImages) setOmniRefImages(prev => { const n = [...prev]; n[0] = item.url; return n; });
    setGalleryPickerSlot(null);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Start Frame selected from Gallery!", "success");
  };

  const handlePickLastFrame = (item) => {
    setSeedanceLastFrame(item.url);
    if (setOmniLastFramePreview) setOmniLastFramePreview(item.url);
    if (setOmniLastFrameImage) setOmniLastFrameImage(item.url);
    if (setLastFramePreview) setLastFramePreview(item.url);
    if (setLastFrameImage) setLastFrameImage(item.url);
    if (setOmniRefPreviews) setOmniRefPreviews(prev => { const n = [...prev]; n[1] = item.url; return n; });
    if (setOmniRefImages) setOmniRefImages(prev => { const n = [...prev]; n[1] = item.url; return n; });
    setGalleryPickerSlot(null);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("End Frame selected from Gallery!", "success");
  };

  const handlePickMotionSubject = (item) => {
    setMotionSubjectImage(item.url);
    setMotionSubjectPreview(item.url);
    setGalleryPickerSlot(null);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Subject image selected for Motion Control!", "success");
  };

  const handlePickMotionVideo = (item) => {
    const dur = Number(item.duration) || 5;
    if (dur > 30.5) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Video exceeds 30s limit for Motion Control.", "error");
      return;
    }
    setMotionRefVideo(item.url);
    setMotionRefVideoPreview(item.url);
    setMotionRefVideoDuration(Math.round(dur * 10) / 10);
    setGalleryPickerSlot(null);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Motion pattern video selected for Motion Control!", "success");
  };

  // Upload Handlers for Motion Control
  const handleMotionSubjectSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const showToast = useAppStore.getState().showToast;

    if (!file.type.match(/^image\/(jpeg|png|jpg|webp)/i)) {
      if (showToast) showToast("Subject image must be JPEG, PNG, or WebP format.", "error");
      if (motionImageInputRef.current) motionImageInputRef.current.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      if (showToast) showToast("Subject image exceeds 10MB limit (Max: 10MB).", "error");
      if (motionImageInputRef.current) motionImageInputRef.current.value = '';
      return;
    }

    const blobUrl = URL.createObjectURL(file);

    // Probe image resolution (>340px) and aspect ratio (2:5 to 5:2)
    const probeImage = () => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
      img.onerror = () => resolve(null);
      img.src = blobUrl;
    });

    const dims = await probeImage();
    if (dims && dims.width > 0 && dims.height > 0) {
      if (dims.width < 340 || dims.height < 340) {
        URL.revokeObjectURL(blobUrl);
        if (motionImageInputRef.current) motionImageInputRef.current.value = '';
        const msg = `Subject image resolution must be greater than 340px (${dims.width}×${dims.height} detected).`;
        if (showToast) showToast(msg, "error");
        else alert(msg);
        return;
      }
      const ratio = dims.width / dims.height;
      if (ratio < 0.38 || ratio > 2.62) {
        URL.revokeObjectURL(blobUrl);
        if (motionImageInputRef.current) motionImageInputRef.current.value = '';
        const msg = `Subject image aspect ratio must be between 2:5 and 5:2 (detected ${(Math.round(ratio * 10) / 10)}:1).`;
        if (showToast) showToast(msg, "error");
        else alert(msg);
        return;
      }
    }

    setMotionSubjectPreview(blobUrl);
    setMotionSubjectImage(blobUrl);
    setIsUploadingMotionImage(true);

    try {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const base64 = ev.target.result;
        try {
          const res = await fetch(getApiUrl('/api/upload-asset'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              data: base64,
              type: 'image',
              userId: useAppStore.getState().userProfile?.id || 'anon',
              folder: 'reference'
            })
          });
          if (res.ok) {
            const data = await res.json();
            if (data.url) {
              setMotionSubjectImage(data.url);
              setMotionSubjectPreview(data.url);
            }
          }
        } catch (err) {
          console.debug('[SidePanel] Upload subject asset fallback:', err);
        } finally {
          setIsUploadingMotionImage(false);
          if (motionImageInputRef.current) motionImageInputRef.current.value = '';
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      setIsUploadingMotionImage(false);
      if (motionImageInputRef.current) motionImageInputRef.current.value = '';
    }
  };

  const handleMotionVideoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const showToast = useAppStore.getState().showToast;

    if (!file.type.match(/^video\/(mp4|quicktime|webm)/i) && !file.name.match(/\.(mp4|mov|webm)$/i)) {
      if (showToast) showToast("Motion video must be MP4, MOV, or WebM format.", "error");
      if (motionVideoInputRef.current) motionVideoInputRef.current.value = '';
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      if (showToast) showToast("Motion video exceeds 100MB limit.", "error");
      if (motionVideoInputRef.current) motionVideoInputRef.current.value = '';
      return;
    }

    setIsUploadingMotionVideo(true);
    const blobUrl = URL.createObjectURL(file);

    const probeVideo = () => new Promise((resolve) => {
      const v = document.createElement('video');
      v.preload = 'metadata';
      let done = false;
      const finish = (d, w, h) => {
        if (!done) {
          done = true;
          v.onloadedmetadata = null;
          v.onerror = null;
          resolve({ duration: d, width: w, height: h });
        }
      };
      v.onloadedmetadata = () => finish(v.duration || 5, v.videoWidth || 0, v.videoHeight || 0);
      v.onerror = () => finish(5, 0, 0);
      setTimeout(() => finish(5, 0, 0), 4000);
      v.src = blobUrl;
      try { v.load(); } catch (_) {
        void 0;
      }
    });

    const meta = await probeVideo();
    const dur = meta.duration;
    if (dur < 3 || dur > 30.5) {
      setIsUploadingMotionVideo(false);
      URL.revokeObjectURL(blobUrl);
      if (motionVideoInputRef.current) motionVideoInputRef.current.value = '';
      const msg = `Motion video duration must be between 3 and 30 seconds (${Math.round(dur * 10) / 10}s detected).`;
      if (showToast) showToast(msg, "error");
      else alert(msg);
      return;
    }

    if (meta.width > 0 && meta.height > 0) {
      if (meta.width < 340 || meta.height < 340) {
        setIsUploadingMotionVideo(false);
        URL.revokeObjectURL(blobUrl);
        if (motionVideoInputRef.current) motionVideoInputRef.current.value = '';
        const msg = `Motion video resolution must be greater than 340px (${meta.width}×${meta.height} detected).`;
        if (showToast) showToast(msg, "error");
        else alert(msg);
        return;
      }
      const ratio = meta.width / meta.height;
      if (ratio < 0.38 || ratio > 2.62) {
        setIsUploadingMotionVideo(false);
        URL.revokeObjectURL(blobUrl);
        if (motionVideoInputRef.current) motionVideoInputRef.current.value = '';
        const msg = `Motion video aspect ratio must be between 2:5 and 5:2 (detected ${(Math.round(ratio * 10) / 10)}:1).`;
        if (showToast) showToast(msg, "error");
        else alert(msg);
        return;
      }
    }

    const cleanDur = Math.round(dur * 10) / 10;
    setMotionRefVideoDuration(cleanDur);
    setMotionRefVideoPreview(blobUrl);
    setMotionRefVideo(blobUrl);

    try {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const base64 = ev.target.result;
        try {
          const res = await fetch(getApiUrl('/api/upload-asset'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              data: base64,
              type: 'video',
              userId: useAppStore.getState().userProfile?.id || 'anon',
              folder: 'reference'
            })
          });
          if (res.ok) {
            const data = await res.json();
            if (data.url) {
              setMotionRefVideo(data.url);
              setMotionRefVideoPreview(data.url);
            }
          }
        } catch (err) {
          console.debug('[SidePanel] Upload motion video fallback:', err);
        } finally {
          setIsUploadingMotionVideo(false);
          if (motionVideoInputRef.current) motionVideoInputRef.current.value = '';
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      setIsUploadingMotionVideo(false);
      if (motionVideoInputRef.current) motionVideoInputRef.current.value = '';
    }
  };

  const handleClearMotionSubject = () => {
    setMotionSubjectImage('');
    setMotionSubjectPreview('');
    if (motionImageInputRef.current) motionImageInputRef.current.value = '';
  };

  const handleClearMotionVideo = () => {
    setMotionRefVideo('');
    setMotionRefVideoPreview('');
    setMotionRefVideoDuration(5);
    if (motionVideoInputRef.current) motionVideoInputRef.current.value = '';
  };

  // Remix Dedicated Upload & Pick Handlers
  const handleRemixImageUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const showToast = useAppStore.getState().showToast;

    for (const file of files) {
      if (!file.type.match(/^image\/(jpeg|png|jpg|webp)/i)) {
        if (showToast) showToast("Reference image must be JPEG, PNG, or WebP format.", "error");
        continue;
      }
      if (file.size > 15 * 1024 * 1024) {
        if (showToast) showToast("Reference image exceeds 15MB limit.", "error");
        continue;
      }

      const dataUrl = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(file);
      });

      if (!motionSubjectPreview && !motionSubjectImage) {
        setMotionSubjectPreview(dataUrl);
        setMotionSubjectImage(dataUrl);
        autoTagIfMissing('@image1');
      } else {
        let insertedTag = null;
        setSeedanceImages(prev => {
          const next = [...prev];
          const emptyIdx = next.findIndex(i => !i);
          if (emptyIdx !== -1 && emptyIdx < 7) {
            next[emptyIdx] = dataUrl;
            insertedTag = `@image${emptyIdx + 2}`;
          }
          return next;
        });
        if (insertedTag) {
          autoTagIfMissing(insertedTag);
        }
      }
    }
    if (remixImageInputRef.current) remixImageInputRef.current.value = '';
    if (showToast) showToast("Reference image(s) attached as @image tags!", "success");
  };

  const handlePickRemixImage = (item, slotIdx = 0) => {
    if (slotIdx === 0) {
      setMotionSubjectPreview(item.url);
      setMotionSubjectImage(item.url);
      autoTagIfMissing('@image1');
    } else {
      const targetIdx = slotIdx - 1;
      setSeedanceImages(prev => {
        const next = [...prev];
        next[targetIdx] = item.url;
        return next;
      });
      autoTagIfMissing(`@image${slotIdx + 1}`);
    }
    setGalleryPickerSlot(null);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast(`Added to @image${slotIdx + 1}!`, "success");
  };

  // File Input Refs for 4 Image Slots and 3 Video Slots
  const multiImgInput0 = useRef(null);
  const multiImgInput1 = useRef(null);
  const multiImgInput2 = useRef(null);
  const multiImgInput3 = useRef(null);
  const multiImageRefs = [multiImgInput0, multiImgInput1, multiImgInput2, multiImgInput3];

  const multiVidInput0 = useRef(null);
  const multiVidInput1 = useRef(null);
  const multiVidInput2 = useRef(null);
  const multiVideoRefs = [multiVidInput0, multiVidInput1, multiVidInput2];

  // Dedicated refs for Start and End keyframes
  const startFrameInputRef = useRef(null);
  const endFrameInputRef = useRef(null);

  // ── SEEDANCE INPUT REFS (30 Image Slots, 3 Video Slots, 3 Audio Slots, First/Last Frame) ──
  const seedanceImageRefs = useMemo(() => Array.from({ length: 30 }, () => ({ current: null })), []);

  const seedanceVidInput0 = useRef(null);
  const seedanceVidInput1 = useRef(null);
  const seedanceVidInput2 = useRef(null);
  const seedanceVideoRefs = useMemo(() => [seedanceVidInput0, seedanceVidInput1, seedanceVidInput2], []);

  const seedanceAudInput0 = useRef(null);
  const seedanceAudInput1 = useRef(null);
  const seedanceAudInput2 = useRef(null);
  const seedanceAudioRefs = useMemo(() => [seedanceAudInput0, seedanceAudInput1, seedanceAudInput2], []);

  const seedanceFirstFrameInputRef = useRef(null);
  const seedanceLastFrameInputRef = useRef(null);

  // ── SEEDANCE UPLOAD & CLEAR HANDLERS ──
  const handleSeedanceImageSelect = (e, slotIdx) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    const next = [...seedanceImages];
    next[slotIdx] = blobUrl;
    setSeedanceImages(next);
    autoTagIfMissing(`@image${slotIdx + 1}`);

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target.result;
      setSeedanceImages(prev => {
        const copy = [...prev];
        copy[slotIdx] = dataUrl;
        return copy;
      });

      try {
        const resp = await fetch(getApiUrl('/api/save-asset'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageData: dataUrl,
            type: 'image',
            fileName: `seedance_ref_img_${slotIdx + 1}_${Date.now()}.png`,
            folder: 'reference'
          })
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.url) {
            setSeedanceImages(prev => {
              const copy = [...prev];
              copy[slotIdx] = data.url;
              return copy;
            });
          }
        }
      } catch (err) {
        console.debug('Seedance image save fallback:', err);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClearSeedanceImage = useCallback((slotIdx) => {
    setSeedanceImages(prev => {
      const next = [...prev];
      next[slotIdx] = '';
      return next;
    });
    if (seedanceImageRefs[slotIdx]?.current) {
      seedanceImageRefs[slotIdx].current.value = '';
    }
  }, [seedanceImageRefs]);

  const handleSeedanceVideoSelect = (e, slotIdx) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    const tempVideo = document.createElement('video');
    tempVideo.preload = 'metadata';
    tempVideo.src = blobUrl;
    tempVideo.onloadedmetadata = () => {
      const dur = tempVideo.duration || 0;
      if (dur > 15.05) {
        URL.revokeObjectURL(blobUrl);
        if (seedanceVideoRefs[slotIdx]?.current) seedanceVideoRefs[slotIdx].current.value = '';
        const showToast = useAppStore.getState().showToast;
        const msg = `Seedance video reference must be 15s or shorter (${Math.round(dur * 10) / 10}s detected).`;
        if (showToast) showToast(msg, "error");
        else alert(msg);
        return;
      }
      const next = [...seedanceVideos];
      next[slotIdx] = blobUrl;
      setSeedanceVideos(next);
      setSeedanceVideoDurations(prev => {
        const copy = [...prev];
        copy[slotIdx] = Math.max(1, Math.round(dur * 10) / 10);
        return copy;
      });
      autoTagIfMissing(`@video${slotIdx + 1}`);

      const reader = new FileReader();
      reader.onload = async (ev) => {
        const base64Data = ev.target.result;
        setSeedanceVideos(prev => {
          const copy = [...prev];
          copy[slotIdx] = base64Data;
          return copy;
        });

        try {
          const resp = await fetch(getApiUrl('/api/save-asset'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageData: base64Data,
              type: 'video',
              fileName: `seedance_ref_vid_${slotIdx + 1}_${Date.now()}.mp4`,
              folder: 'reference'
            })
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data.url) {
              setSeedanceVideos(prev => {
                const copy = [...prev];
                copy[slotIdx] = data.url;
                return copy;
              });
            }
          }
        } catch (err) {
          console.debug('Seedance video save fallback:', err);
        }
      };
      reader.readAsDataURL(file);
    };
  };

  const handleClearSeedanceVideo = useCallback((slotIdx) => {
    setSeedanceVideos(prev => {
      const next = [...prev];
      next[slotIdx] = '';
      return next;
    });
    setSeedanceVideoDurations(prev => {
      const next = [...prev];
      next[slotIdx] = 0;
      return next;
    });
    if (seedanceVideoRefs[slotIdx]?.current) {
      seedanceVideoRefs[slotIdx].current.value = '';
    }
  }, [seedanceVideoRefs]);

  const handleSeedanceAudioSelect = (e, slotIdx) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    const tempAudio = document.createElement('audio');
    tempAudio.preload = 'metadata';
    tempAudio.src = blobUrl;
    tempAudio.onloadedmetadata = () => {
      const dur = tempAudio.duration || 0;
      if (dur > 15.05) {
        URL.revokeObjectURL(blobUrl);
        if (seedanceAudioRefs[slotIdx]?.current) seedanceAudioRefs[slotIdx].current.value = '';
        const showToast = useAppStore.getState().showToast;
        const msg = `Seedance audio reference must be 15s or shorter (${Math.round(dur * 10) / 10}s detected).`;
        if (showToast) showToast(msg, "error");
        else alert(msg);
        return;
      }
      const next = [...seedanceAudios];
      next[slotIdx] = blobUrl;
      setSeedanceAudios(next);
      autoTagIfMissing(`@audio${slotIdx + 1}`);

      const reader = new FileReader();
      reader.onload = async (ev) => {
        const base64Data = ev.target.result;
        setSeedanceAudios(prev => {
          const copy = [...prev];
          copy[slotIdx] = base64Data;
          return copy;
        });

        try {
          const resp = await fetch(getApiUrl('/api/save-asset'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageData: base64Data,
              type: 'audio',
              fileName: `seedance_ref_aud_${slotIdx + 1}_${Date.now()}.mp3`,
              folder: 'reference'
            })
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data.url) {
              setSeedanceAudios(prev => {
                const copy = [...prev];
                copy[slotIdx] = data.url;
                return copy;
              });
            }
          }
        } catch (err) {
          console.debug('Seedance audio save fallback:', err);
        }
      };
      reader.readAsDataURL(file);
    };
  };

  const handleClearSeedanceAudio = useCallback((slotIdx) => {
    setSeedanceAudios(prev => {
      const next = [...prev];
      next[slotIdx] = '';
      return next;
    });
    if (seedanceAudioRefs[slotIdx]?.current) {
      seedanceAudioRefs[slotIdx].current.value = '';
    }
  }, [seedanceAudioRefs]);

  const handleSeedanceFirstFrameSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    setSeedanceFirstFrame(blobUrl);
    if (setFirstFramePreview) setFirstFramePreview(blobUrl);
    autoTagIfMissing('@first_frame');

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target.result;
      setSeedanceFirstFrame(dataUrl);
      if (setFirstFrameImage) setFirstFrameImage(dataUrl);
      try {
        const resp = await fetch(getApiUrl('/api/save-asset'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageData: dataUrl,
            type: 'image',
            fileName: `seedance_first_frame_${Date.now()}.png`,
            folder: 'reference'
          })
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.url) {
            setSeedanceFirstFrame(data.url);
            if (setFirstFrameImage) setFirstFrameImage(data.url);
          }
        }
      } catch (err) {
        console.debug('Seedance first frame save fallback:', err);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClearSeedanceFirstFrame = useCallback(() => {
    setSeedanceFirstFrame('');
    if (setFirstFrameImage) setFirstFrameImage('');
    if (setFirstFramePreview) setFirstFramePreview('');
    if (seedanceFirstFrameInputRef.current) seedanceFirstFrameInputRef.current.value = '';
  }, [setFirstFrameImage, setFirstFramePreview]);

  const handleSeedanceLastFrameSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    setSeedanceLastFrame(blobUrl);
    if (setLastFramePreview) setLastFramePreview(blobUrl);
    autoTagIfMissing('@last_frame');

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target.result;
      setSeedanceLastFrame(dataUrl);
      if (setLastFrameImage) setLastFrameImage(dataUrl);
      try {
        const resp = await fetch(getApiUrl('/api/save-asset'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageData: dataUrl,
            type: 'image',
            fileName: `seedance_last_frame_${Date.now()}.png`,
            folder: 'reference'
          })
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.url) {
            setSeedanceLastFrame(data.url);
            if (setLastFrameImage) setLastFrameImage(data.url);
          }
        }
      } catch (err) {
        console.debug('Seedance last frame save fallback:', err);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClearSeedanceLastFrame = useCallback(() => {
    setSeedanceLastFrame('');
    if (setLastFrameImage) setLastFrameImage('');
    if (setLastFramePreview) setLastFramePreview('');
    if (seedanceLastFrameInputRef.current) seedanceLastFrameInputRef.current.value = '';
  }, [setLastFrameImage, setLastFramePreview]);

  // Dynamic active items for Seedance dock (grows as items are added)
  const activeSeedanceItems = useMemo(() => {
    const items = [];
    if (seedanceFirstFrame) {
      items.push({
        id: 'first_frame',
        type: 'first_frame',
        tag: '@first_frame',
        url: seedanceFirstFrame,
        label: 'Start Frame',
        onRemove: handleClearSeedanceFirstFrame
      });
    }
    if (seedanceLastFrame) {
      items.push({
        id: 'last_frame',
        type: 'last_frame',
        tag: '@last_frame',
        url: seedanceLastFrame,
        label: 'End Frame',
        onRemove: handleClearSeedanceLastFrame
      });
    }
    const seedanceImgEntries = buildNamedRefEntries(seedanceImages, refMetaByUrl, { preserveSlotIndex: true });
    seedanceImgEntries.forEach((entry) => {
      items.push({
        id: `image_${entry.rawSlotIdx}`,
        type: 'image',
        tag: entry.tag,
        url: entry.url,
        label: entry.isNamed ? `${entry.name} (${entry.roleLabel})` : `Image ${entry.index}`,
        onRemove: () => handleClearSeedanceImage(entry.rawSlotIdx)
      });
    });
    seedanceVideos.forEach((url, idx) => {
      if (url) {
        items.push({
          id: `video_${idx}`,
          type: 'video',
          tag: `@video${idx + 1}`,
          url,
          label: `Video ${idx + 1}`,
          onRemove: () => handleClearSeedanceVideo(idx)
        });
      }
    });
    seedanceAudios.forEach((url, idx) => {
      if (url) {
        items.push({
          id: `audio_${idx}`,
          type: 'audio',
          tag: `@audio${idx + 1}`,
          url,
          label: `Audio ${idx + 1}`,
          onRemove: () => handleClearSeedanceAudio(idx)
        });
      }
    });
    return items;
  }, [seedanceFirstFrame, seedanceLastFrame, seedanceImages, seedanceVideos, seedanceAudios, refMetaByUrl, handleClearSeedanceFirstFrame, handleClearSeedanceLastFrame, handleClearSeedanceImage, handleClearSeedanceVideo, handleClearSeedanceAudio]);

  const videoPreview = propOmniRefVideoPreview !== undefined ? propOmniRefVideoPreview : localVideoPreview;
  const setVideoPreview = (val) => {
    setLocalVideoPreview(val);
    if (propSetOmniRefVideoPreview) propSetOmniRefVideoPreview(val);
  };

  const [refVideoList, setRefVideoList] = useState([]);

  useEffect(() => {
    if (videoPreview && refVideoList.length === 0) {
      setRefVideoList([videoPreview]);
    }
  }, [videoPreview, refVideoList.length]);

  const addVideoToList = (url) => {
    setRefVideoList(prev => {
      const updated = [...prev, url].slice(0, 3);
      setTimeout(() => setVideoPreview(updated[0] || null), 0);
      return updated;
    });
  };

  const removeVideoAt = (idx) => {
    setRefVideoList(prev => {
      const updated = prev.filter((_, i) => i !== idx);
      setTimeout(() => {
        setVideoPreview(updated[0] || null);
        if (updated.length === 0 && setOmniRefVideoDuration) setOmniRefVideoDuration(0);
      }, 0);
      return updated;
    });
  };

  // Textarea Ref & Local Prompt State
  const textareaRef = useRef(null);
  const promptBackdropRef = useRef(null);
  const [mentionSearch, setMentionSearch] = useState(null);
  const [mentionCursorPos, setMentionCursorPos] = useState(0);
  const [localPrompt, setLocalPrompt] = useState(promptText || '');
  const localPromptRef = useRef(promptText || '');
  const isTypingRef = useRef(false);
  const [isAiWriting, setIsAiWriting] = useState(false);
  const debounceTimerRef = useRef(null);

  useEffect(() => {
    // Only synchronize from external source if user is not actively typing or focused
    if (isTypingRef.current) return;
    if (document.activeElement && (document.activeElement === textareaRef.current || document.activeElement.tagName === 'TEXTAREA' || document.activeElement.tagName === 'INPUT')) return;
    if (promptText !== undefined && promptText !== localPromptRef.current) {
      localPromptRef.current = promptText || '';
      setLocalPrompt(promptText || '');
    }
  }, [promptText]);

  // Context-Aware Gemini AI Prompt Writer (requires user's basic prompt/idea first)
  const handleAiWritePrompt = useCallback(async () => {
    if (isAiWriting) return;
    const showToast = useAppStore.getState().showToast;
    const trimmedPrompt = String(localPrompt || '').trim();
    if (!trimmedPrompt) {
      if (showToast) showToast("Type a short idea or basic prompt first (e.g. 'man walking in rain'), then click Write with AI.", "info");
      textareaRef?.current?.focus();
      return;
    }
    setIsAiWriting(true);
    try {
      const activeTabImgUrls = panelTab === 'magi-2'
        ? magi2Images
        : (panelTab === 'seedance' || panelTab === 'seedance-2.5')
          ? seedanceImages
          : panelTab === 'omni-multi'
            ? omniMultiImages
            : panelTab === 'remix'
              ? [motionSubjectImage || motionSubjectPreview, ...(seedanceImages || []).slice(0, 3)]
              : panelTab === 'motion'
                ? [motionSubjectImage || motionSubjectPreview]
                : [firstFramePreview || firstFrameImage, lastFramePreview || lastFrameImage];
      const namedRefContext = buildAiWriterRefContext(buildNamedRefEntries(activeTabImgUrls, refMetaByUrl));
      const scenarioContext = [
        firstFramePreview ? "Start Keyframe loaded" : "",
        lastFramePreview ? "End Keyframe loaded" : "",
        videoPreview ? "Reference Video Motion loaded" : "",
        namedRefContext,
        aspectRatio ? `Aspect: ${aspectRatio}` : "",
        duration ? `Duration: ${duration}s` : "",
        panelTab ? `Mode: ${panelTab}` : ""
      ].filter(Boolean).join(" | ");

      const { data: { session } = {} } = await supabase.auth.getSession().catch(() => ({ data: {} }));
      const res = await fetch(getApiUrl('/api/forge/write-prompt'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          prompt: trimmedPrompt,
          scenario: scenarioContext,
          type: panelTab === 'image' ? 'image' : 'video',
          style: 'Cinematic Cinema'
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      if (data.refinedPrompt) {
        localPromptRef.current = data.refinedPrompt;
        setLocalPrompt(data.refinedPrompt);
        setPromptText(data.refinedPrompt);
        if (showToast) showToast("Prompt expanded with AI!", "success");
      }
    } catch (err) {
      console.error('[AI Prompt Write Error]', err);
      if (showToast) showToast(err?.message || "Prompt writing failed", "error");
    } finally {
      setIsAiWriting(false);
    }
  }, [isAiWriting, firstFramePreview, lastFramePreview, firstFrameImage, lastFrameImage, videoPreview, aspectRatio, duration, panelTab, localPrompt, setPromptText, magi2Images, seedanceImages, omniMultiImages, motionSubjectImage, motionSubjectPreview, refMetaByUrl]);

  // Cursor tracker to prevent scrolling to top on tag insertion
  const lastCursorRef = useRef({ start: 0, end: 0, scrollTop: 0 });
  const updateCursorState = useCallback((e) => {
    if (e.target) {
      lastCursorRef.current = {
        start: e.target.selectionStart ?? 0,
        end: e.target.selectionEnd ?? 0,
        scrollTop: e.target.scrollTop ?? 0
      };
    }
  }, []);

  // Insert @tag at current cursor position in prompt without scrolling to top
  const insertTagAtCursor = useCallback((tag) => {
    const textarea = textareaRef.current;
    const text = localPrompt || '';
    const start = textarea ? textarea.selectionStart : (lastCursorRef.current.start || text.length);
    const end = textarea ? textarea.selectionEnd : (lastCursorRef.current.end || text.length);
    const textBefore = text.substring(0, start);
    const textAfter = text.substring(end);
    const needSpaceBefore = textBefore.length > 0 && !textBefore.endsWith(' ');
    const tagText = `${needSpaceBefore ? ' ' : ''}${tag} `;
    const updated = `${textBefore}${tagText}${textAfter}`;
    const newPos = textBefore.length + tagText.length;
    const savedScroll = textarea ? textarea.scrollTop : lastCursorRef.current.scrollTop;

    localPromptRef.current = updated;
    setLocalPrompt(updated);
    setPromptText(updated);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(newPos, newPos);
        textareaRef.current.scrollTop = savedScroll;
      }
    });
  }, [localPrompt, setPromptText]);

  // Automatically tag placeholder in prompt if not present without resetting scroll position
  const autoTagIfMissing = useCallback((tag) => {
    const current = localPromptRef.current || '';
    if (!current.includes(tag)) {
      const updated = current.trim() ? `${current.trim()} ${tag}` : tag;
      localPromptRef.current = updated;
      setLocalPrompt(updated);
      if (setPromptText) setPromptText(updated);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.scrollTop = textareaRef.current.scrollHeight;
        }
      });
    }
  }, [setPromptText]);

  // Listen for 1-click "Use" from Project Box and attach reference image directly into active Studio tab.
  // Keep state updaters strictly pure (never call autoTagIfMissing / cross-component setters inside setState(prev => ...)).
  useEffect(() => {
    const onProjectBoxUseRef = (e) => {
      const detail = e?.detail;
      const url = detail?.url;
      if (!url) return;
      const meta = buildProjectRefMeta(detail);
      const nextMetaMap = meta ? { ...refMetaByUrl, [url]: meta } : refMetaByUrl;
      if (meta) {
        setRefMetaByUrl((prev) => ({ ...prev, [url]: meta }));
      }
      if (panelTab === 'magi-2') {
        if (magi2Images.length >= cinemaReferenceLimits.images || magi2Images.includes(url)) return;
        const next = [...magi2Images, url];
        setMagi2Images(next);
        const entries = buildNamedRefEntries(next, nextMetaMap);
        autoTagIfMissing(entries[entries.length - 1]?.tag || `@image${next.length}`);
      } else if (panelTab === 'seedance' || panelTab === 'seedance-2.5') {
        const emptyIdx = seedanceImages.findIndex((x) => !x);
        if (emptyIdx === -1) return;
        const next = [...seedanceImages];
        next[emptyIdx] = url;
        setSeedanceImages(next);
        const entries = buildNamedRefEntries(next, nextMetaMap, { preserveSlotIndex: true });
        const matched = entries.find((entry) => entry.rawSlotIdx === emptyIdx);
        autoTagIfMissing(matched?.tag || `@image${emptyIdx + 1}`);
      } else if (panelTab === 'omni-multi') {
        const emptyIdx = omniMultiImages.findIndex((x) => !x);
        if (emptyIdx === -1) return;
        const next = [...omniMultiImages];
        next[emptyIdx] = url;
        setOmniMultiImages(next);
        const entries = buildNamedRefEntries(next, nextMetaMap, { preserveSlotIndex: true });
        const matched = entries.find((entry) => entry.rawSlotIdx === emptyIdx);
        autoTagIfMissing(matched?.tag || `@image${emptyIdx + 1}`);
      } else if (panelTab === 'remix') {
        const existingFirst = motionSubjectImage || motionSubjectPreview;
        if (!existingFirst) {
          setMotionSubjectImage(url);
          setMotionSubjectPreview(url);
          const entries = buildNamedRefEntries([url, ...(seedanceImages || []).slice(0, 3)], nextMetaMap, { preserveSlotIndex: true });
          autoTagIfMissing(entries[0]?.tag || '@image1');
        } else {
          const emptyIdx = seedanceImages.slice(0, 3).findIndex((x) => !x);
          if (emptyIdx === -1) return;
          const next = [...seedanceImages];
          next[emptyIdx] = url;
          setSeedanceImages(next);
          const entries = buildNamedRefEntries([existingFirst, ...next.slice(0, 3)], nextMetaMap, { preserveSlotIndex: true });
          const matched = entries.find((entry) => entry.rawSlotIdx === emptyIdx + 1);
          autoTagIfMissing(matched?.tag || `@image${emptyIdx + 2}`);
        }
      } else if (panelTab === 'motion') {
        setMotionSubjectImage(url);
        setMotionSubjectPreview(url);
        if (meta?.baseTag) autoTagIfMissing(meta.baseTag);
      } else {
        const hasStart = Boolean(seedanceFirstFrame || firstFramePreview || firstFrameImage || omniFirstFramePreview || omniFirstFrameImage);
        if (panelTab === 'transition' && hasStart) {
          setSeedanceLastFrame(url);
          if (setLastFramePreview) setLastFramePreview(url);
          if (setLastFrameImage) setLastFrameImage(url);
          if (setOmniLastFramePreview) setOmniLastFramePreview(url);
          if (setOmniLastFrameImage) setOmniLastFrameImage(url);
        } else {
          setSeedanceFirstFrame(url);
          if (setFirstFramePreview) setFirstFramePreview(url);
          if (setFirstFrameImage) setFirstFrameImage(url);
          if (setOmniFirstFramePreview) setOmniFirstFramePreview(url);
          if (setOmniFirstFrameImage) setOmniFirstFrameImage(url);
        }
        if (meta?.baseTag) autoTagIfMissing(meta.baseTag);
      }
    };
    window.addEventListener('zerolens:project-box-use-ref', onProjectBoxUseRef);
    return () => window.removeEventListener('zerolens:project-box-use-ref', onProjectBoxUseRef);
  }, [
    panelTab,
    refMetaByUrl,
    magi2Images,
    cinemaReferenceLimits.images,
    seedanceImages,
    omniMultiImages,
    motionSubjectImage,
    motionSubjectPreview,
    seedanceFirstFrame,
    firstFramePreview,
    firstFrameImage,
    omniFirstFramePreview,
    omniFirstFrameImage,
    autoTagIfMissing,
    setOmniMultiImages,
    setFirstFramePreview,
    setFirstFrameImage,
    setLastFramePreview,
    setLastFrameImage,
    setOmniFirstFramePreview,
    setOmniFirstFrameImage,
    setOmniLastFramePreview,
    setOmniLastFrameImage,
    setMotionSubjectPreview,
    setMotionSubjectImage,
  ]);

  const handleMultiImageSelect = (e, slotIdx) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    const next = [...omniMultiImages];
    next[slotIdx] = blobUrl;
    setOmniMultiImages(next);
    autoTagIfMissing(`@image${slotIdx + 1}`);

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target.result;
      setOmniMultiImages(prev => {
        const copy = [...prev];
        copy[slotIdx] = dataUrl;
        return copy;
      });

      try {
        const resp = await fetch(getApiUrl('/api/save-asset'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageData: dataUrl,
            type: 'image',
            fileName: `ref_image_${slotIdx + 1}_${Date.now()}.png`,
            folder: 'reference'
          })
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.url) {
            setOmniMultiImages(prev => {
              const copy = [...prev];
              copy[slotIdx] = data.url;
              return copy;
            });
          }
        }
      } catch (err) {
        console.debug('Asset save fallback:', err);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClearMultiImage = (slotIdx) => {
    const next = [...omniMultiImages];
    next[slotIdx] = '';
    setOmniMultiImages(next);
    if (multiImageRefs[slotIdx]?.current) {
      multiImageRefs[slotIdx].current.value = '';
    }
  };

  const handleMultiVideoSelect = (e, slotIdx) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    const tempVideo = document.createElement('video');
    tempVideo.preload = 'metadata';
    tempVideo.src = blobUrl;
    tempVideo.onloadedmetadata = () => {
      const dur = tempVideo.duration || 0;
      if (dur > 15.05) {
        URL.revokeObjectURL(blobUrl);
        if (multiVideoRefs[slotIdx]?.current) multiVideoRefs[slotIdx].current.value = '';
        const showToast = useAppStore.getState().showToast;
        const msg = `Video reference must be 15 seconds or shorter (${Math.round(dur * 10) / 10}s detected).`;
        if (showToast) {
          showToast(msg, "error");
        } else {
          alert(msg);
        }
        return;
      }
      const next = [...omniMultiVideos];
      next[slotIdx] = blobUrl;
      setOmniMultiVideos(next);
      autoTagIfMissing(`@video${slotIdx + 1}`);

      const reader = new FileReader();
      reader.onload = async (ev) => {
        const base64Data = ev.target.result;
        setOmniMultiVideos(prev => {
          const copy = [...prev];
          copy[slotIdx] = base64Data;
          return copy;
        });

        try {
          const resp = await fetch(getApiUrl('/api/save-asset'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageData: base64Data,
              type: 'video',
              fileName: `ref_video_${slotIdx + 1}_${Date.now()}.mp4`,
              folder: 'reference'
            })
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data.url) {
              setOmniMultiVideos(prev => {
                const copy = [...prev];
                copy[slotIdx] = data.url;
                return copy;
              });
            }
          }
        } catch (err) {
          console.debug('Video save fallback:', err);
        }
      };
      reader.readAsDataURL(file);
    };
  };

  const handleClearMultiVideo = (slotIdx) => {
    const next = [...omniMultiVideos];
    next[slotIdx] = '';
    setOmniMultiVideos(next);
    if (multiVideoRefs[slotIdx]?.current) {
      multiVideoRefs[slotIdx].current.value = '';
    }
  };

  const isVeoEngine = activeEngine.startsWith('veo-3.1') || activeEngine === 'veo3';
  const isOmniEngine = activeEngine === 'omni' || activeEngine === 'omni-flash' || activeEngine === 'omni-flash-1.2' || activeEngine === 'omni-flash-1.1' || activeEngine === 'gemini-omni-1.2-flash' || activeEngine === 'gemini-omni-1.2-flash-preview' || activeEngine === 'gemini-omni-1.1-flash' || activeEngine === 'gemini-omni-1.1-flash-preview';
  const isSeedanceEngine = activeEngine.startsWith('seedan') || activeEngine === 'seedace';

  // Dynamic Credits calculation aligned with Vertex AI / Omni backend, Seedance 2.0, and Kling Motion Control
  const calculatedCredits = useMemo(() => {
    if (panelTab === 'magi-2' && usesVivix) {
      return filmCredits(vivixResolution, vivixDuration, magi2Images.length, sumTrackDuration(magi2Videos), sumTrackDuration(magi2Audios));
    }
    if (panelTab === 'transition' && isVivixVideoModel(activeEngine)) {
      const filmRes = ['720p', '1080p', '1440p'].includes(resolution) ? resolution : '720p';
      const filmDur = [5, 10, 15].includes(Number(duration)) ? Number(duration) : 5;
      return filmCredits(filmRes, filmDur);
    }
    if (panelTab === 'remix' && isVivixVideoModel(remixEngine)) {
      const mayaRes = ['720p', '1080p', '1440p'].includes(resolution) ? resolution : '720p';
      const clipDur = Math.max(1, Math.min(15, Number(motionRefVideoDuration) || 5));
      const mayaDur = clipDur <= 6 ? 5 : clipDur <= 11 ? 10 : 15;
      const remixImgCount = [motionSubjectImage || motionSubjectPreview, ...(seedanceImages || []).slice(0, 3)].filter(Boolean).length;
      return filmCredits(mayaRes, mayaDur, remixImgCount, clipDur, 0);
    }
    if (panelTab === 'omni-multi' && isVivixVideoModel(multiRefEngine)) {
      const mayaRes = ['720p', '1080p', '1440p'].includes(resolution) ? resolution : '720p';
      const mayaDur = [5, 10, 15].includes(Number(duration)) ? Number(duration) : 5;
      const multiImgCount = (omniMultiImages || []).filter(Boolean).length;
      const multiVidSecs = (omniMultiVideos || []).reduce((sum, v) => sum + (v ? (Number(typeof v === 'object' ? v.duration : 5) || 5) : 0), 0);
      return filmCredits(mayaRes, mayaDur, multiImgCount, multiVidSecs, 0);
    }
    // HappyWan is priced by the backend engine, so the quoted credits win over any local table.
    // Without this the generate button would pre-check the balance against the old flat rate.
    if (panelTab === 'magi-2' && happyWanQuote?.credits > 0) return happyWanQuote.credits;
    return calculateEngineCredits(panelTab === 'magi-2' ? cinemaEngine : activeEngine, {
      duration,
      resolution,
      generateAudio,
      activeTab: panelTab === 'magi-2' ? 'video' : activeTab,
      panelTab,
      transitionSubTab,
      remixEngine,
      motionEngine,
      motionMode,
      motionRefVideoDuration,
      extensionSourceVideo,
      extensionDuration,
      seedanceSubModel,
      multiRefEngine,
      seedanceImages,
      seedanceVideos,
      seedanceVideoDurations,
      magi2Videos,
      firstFrameImage: seedanceFirstFrame || firstFrameImage || omniFirstFrameImage,
      lastFrameImage: seedanceLastFrame || lastFrameImage || omniLastFrameImage
    });
  }, [activeEngine, cinemaEngine, duration, resolution, generateAudio, activeTab, panelTab, transitionSubTab, remixEngine, motionEngine, motionMode, motionRefVideoDuration, motionSubjectImage, motionSubjectPreview, extensionSourceVideo, extensionDuration, seedanceSubModel, multiRefEngine, omniMultiImages, omniMultiVideos, seedanceImages, seedanceVideos, seedanceVideoDurations, magi2Videos, seedanceFirstFrame, seedanceLastFrame, firstFrameImage, lastFrameImage, omniFirstFrameImage, omniLastFrameImage, usesVivix, vivixResolution, vivixDuration, magi2Images.length, magi2Audios, happyWanQuote]);

  // Video Edit uses Omni Flash exclusively (no auto-switch to other engines)

  const triggerGenerateVeo = async () => {
    if (isCooldown || isBusy) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    startCooldown(8);
    const engineToUse = isVeoEngine ? activeEngine : 'veo-3.1-generate-preview';
    setPromptText(localPrompt);
    setActiveTab('video');
    if (!isVeoEngine) setActiveEngine(engineToUse);

    const [resolvedStart, resolvedEnd] = await Promise.all([
      resolveBlobToBase64(firstFrameImage || omniFirstFrameImage),
      resolveBlobToBase64(lastFrameImage || omniLastFrameImage)
    ]);

    const resolvedOmniRefs = (await Promise.all(
      (omniRefImages || []).filter(Boolean).map(img => resolveBlobToBase64(img))
    )).filter(Boolean);

    const compiledVeoPrompt = compileKeyframeNamedPrompt(
      localPrompt,
      firstFrameImage || omniFirstFrameImage,
      lastFrameImage || omniLastFrameImage,
      refMetaByUrl
    );

    handleGenerate(compiledVeoPrompt, engineToUse, {
      firstFrame: resolvedStart,
      lastFrame: resolvedEnd,
      reference_image_urls: resolvedOmniRefs,
      omniRefImages: resolvedOmniRefs,
      duration,
      resolution,
      aspectRatio,
      generateAudio,
      generateMusic,
      creditCost: calculatedCredits
    });
  };

  const triggerGenerateOmni = async () => {
    if (isCooldown || isBusy) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    // Only allow extension source video if explicitly in omni-multi extension drawer, NEVER in transition tab
    const activeExtSource = (panelTab !== 'transition' && panelTab === 'omni-multi')
      ? (extensionSourceVideo || useAppStore.getState().extensionSourceVideo)
      : null;
    if (activeExtSource) {
      if (handleExtensionGenerate) {
        startCooldown(8);
        const finalPrompt = localPrompt || extensionPrompt || '';
        setPromptText(finalPrompt);
        if (setExtensionPrompt) setExtensionPrompt(finalPrompt);
        return handleExtensionGenerate({
          sourceVideo: activeExtSource,
          prompt: finalPrompt,
          images: omniMultiImages,
          duration: extensionDuration || useAppStore.getState().extensionDuration
        });
      }
    }

    startCooldown(8);
    const isMayaMulti = panelTab === 'omni-multi' && isVivixVideoModel(multiRefEngine);
    const isVortex = panelTab === 'omni-multi' && multiRefEngine === 'vortex-3.0';
    const isSeedance25Multi = panelTab === 'omni-multi' && multiRefEngine === 'seedance-2.5';
    const engineToUse = isMayaMulti ? VIVIX_AUTO_MODEL_ID : isVortex ? 'vortex-3.0' : isSeedance25Multi ? 'seedance-2.5' : 'gemini-omni-1.2-flash';
    setPromptText(localPrompt);
    setActiveTab('video');
    setActiveEngine(engineToUse);

    if (isMayaMulti) {
      const mayaDur = [5, 10, 15].includes(Number(duration)) ? Number(duration) : 5;
      const mayaRes = ['720p', '1080p', '1440p'].includes(resolution) ? resolution : '720p';
      const mayaAspect = ['16:9', '9:16', '1:1', '4:3', '3:4'].includes(aspectRatio) ? aspectRatio : '16:9';
      const rawImgs = (omniMultiImages || []).filter(Boolean);
      const rawVids = (omniMultiVideos || [])
        .map((v) => (typeof v === 'string' ? v : (v?.url || v?.imageUrl || v?.data)))
        .filter(Boolean);
      const mayaMultiEntries = buildNamedRefEntries(rawImgs, refMetaByUrl);
      const compiledMayaMultiPrompt = compileNamedRefPrompt(localPrompt, mayaMultiEntries, { mode: 'vivix' });
      return void handleGenerate(compiledMayaMultiPrompt, VIVIX_AUTO_MODEL_ID, {
        image_urls: rawImgs,
        video_urls: rawVids,
        duration: mayaDur,
        resolution: mayaRes,
        aspectRatio: mayaAspect,
        generateAudio,
        generateMusic,
        creditCost: calculatedCredits,
      });
    }

    // MultiRef is reference-to-video, not a keyframe workflow. Carrying stale
    // keyframes from the regular Omni tab made Image 1 unexpectedly become a
    // start frame and Image 2 appear as an end-frame reference.
    const isMultiReference = panelTab === 'omni-multi';
    const [resolvedStart, resolvedEnd] = isMultiReference
      ? [null, null]
      : await Promise.all([
          resolveBlobToBase64(omniFirstFrameImage || firstFrameImage || seedanceFirstFrame),
          resolveBlobToBase64(omniLastFrameImage || lastFrameImage || seedanceLastFrame)
        ]);

    const resolvedOmniRefs = (await Promise.all(
      (omniRefImages || []).filter(Boolean).map(img => resolveBlobToBase64(img))
    )).filter(Boolean);

    // Do not filter before passing images on: position is the contract between
    // @image1…@image4 and the matching visual reference.
    const resolvedMultiImgs = await Promise.all(
      (omniMultiImages || []).map(img => img ? resolveBlobToBase64(img) : null)
    );
    const multiImageSlots = resolvedMultiImgs
      .map((url, slot) => url ? { slot, tag: `@image${slot + 1}`, url } : null)
      .filter(Boolean);

    const resolvedMultiVids = await Promise.all(
      [0, 1, 2].map(async (slotIdx) => {
        const vid = omniMultiVideos?.[slotIdx];
        if (!vid) return null;
        const url = typeof vid === 'string' ? vid : (vid.url || vid.imageUrl || vid.data);
        if (!url) return null;
        const resolvedUrl = await resolveBlobToBase64(url);
        return resolvedUrl ? { slot: slotIdx, tag: `@video${slotIdx + 1}`, url: resolvedUrl, duration: vid.duration || 10 } : null;
      })
    );

    const activeRefVideoUrls = resolvedMultiVids.filter(Boolean).map(v => v.url);
    const resolvedRefVid = omniRefVideoPreview ? await resolveBlobToBase64(omniRefVideoPreview) : (activeRefVideoUrls[0] || null);
    if (resolvedRefVid && !activeRefVideoUrls.includes(resolvedRefVid)) {
      activeRefVideoUrls.unshift(resolvedRefVid);
    }

    const omniNamedEntries = buildNamedRefEntries(omniMultiImages || [], refMetaByUrl, { preserveSlotIndex: true });
    const compiledOmniPrompt = isMultiReference
      ? compileNamedRefPrompt(localPrompt, omniNamedEntries, { mode: 'at_image' })
      : compileKeyframeNamedPrompt(
          localPrompt,
          omniFirstFrameImage || firstFrameImage || seedanceFirstFrame,
          omniLastFrameImage || lastFrameImage || seedanceLastFrame,
          refMetaByUrl
        );

    handleGenerate(compiledOmniPrompt, engineToUse, {
      firstFrame: resolvedStart,
      lastFrame: resolvedEnd,
      reference_image_urls: [...resolvedOmniRefs, ...resolvedMultiImgs.filter(Boolean)],
      reference_video_urls: activeRefVideoUrls,
      refVideos: activeRefVideoUrls,
      ref_videos: activeRefVideoUrls,
      refVideo: resolvedRefVid,
      omniRefImages: resolvedOmniRefs,
      omniMultiImages: resolvedMultiImgs,
      multiImageSlots,
      multiReferenceMode: isMultiReference,
      isMultiRef: isMultiReference && isSeedance25Multi,
      multiRefEngine: panelTab === 'omni-multi' ? multiRefEngine : 'gemini-omni-1.2-flash',
      omniMultiVideos: resolvedMultiVids,
      multiVideoSlots: resolvedMultiVids,
      omniRefVideoPreview: resolvedRefVid,
      duration,
      resolution,
      aspectRatio,
      generateAudio,
      generateMusic,
      creditCost: calculatedCredits
    });
  };

  const triggerGenerateSeedance = async () => {
    if (isCooldown || isBusy) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    const showToast = useAppStore.getState().showToast;

    const engineToUse = panelTab === 'transition'
      ? (activeEngine === 'seedance-mini' ? 'seedance-mini' : 'seedance-2.5')
      : (panelTab === 'seedance-2.5')
      ? (activeEngine === 'seedance-fast' ? 'seedance-fast' : 'seedance-2.5')
      : (activeEngine === 'seedance-2.5' || activeEngine === 'seedace' || activeEngine === 'seedance-mini')
      ? activeEngine
      : 'seedance-fast';

    // Resolve any blob URLs to base64 / data URLs before packaging payload
    const rawStart = seedanceFirstFrame || firstFrameImage || omniFirstFrameImage;
    const rawEnd = seedanceLastFrame || lastFrameImage || omniLastFrameImage;

    const [resolvedStartImg, resolvedEndImg] = await Promise.all([
      rawStart ? resolveBlobToBase64(rawStart) : null,
      rawEnd ? resolveBlobToBase64(rawEnd) : null
    ]);

    const resolvedImages = (await Promise.all(
      seedanceImages.filter(Boolean).map(img => resolveBlobToBase64(img))
    )).filter(Boolean);

    const allCandidateVideos = [
      ...seedanceVideos,
      ...((omniMultiVideos || []).map(v => typeof v === 'string' ? v : (v?.url || v?.imageUrl || v?.data)))
    ].filter(Boolean);
    const resolvedVideos = (await Promise.all(
      allCandidateVideos.map(vid => resolveBlobToBase64(vid))
    )).filter(Boolean);

    const resolvedAudios = (await Promise.all(
      seedanceAudios.filter(Boolean).map(aud => resolveBlobToBase64(aud))
    )).filter(Boolean);

    const seedanceNamedEntries = buildNamedRefEntries(seedanceImages, refMetaByUrl, { preserveSlotIndex: false });
    const rawSeedancePrompt = panelTab === 'transition'
      ? compileKeyframeNamedPrompt(localPrompt, rawStart, rawEnd, refMetaByUrl)
      : compileNamedRefPrompt(localPrompt, seedanceNamedEntries, { mode: 'at_image' });
    const compiledSeedancePrompt = applyCinemaAudioPreferences(rawSeedancePrompt, {
      generateAudio,
      generateMusic,
    });

    const compiledContent = [];
    if (compiledSeedancePrompt?.trim()) {
      compiledContent.push({
        type: "text",
        text: compiledSeedancePrompt.trim()
      });
    }

    if (resolvedStartImg) {
      compiledContent.push({
        type: "image_url",
        image_url: { url: resolvedStartImg },
        role: "first_frame"
      });
    }

    if (resolvedEndImg) {
      compiledContent.push({
        type: "image_url",
        image_url: { url: resolvedEndImg },
        role: "last_frame"
      });
    }

    resolvedImages.forEach((img) => {
      if (img) {
        compiledContent.push({
          type: "image_url",
          image_url: { url: img },
          role: "reference_image"
        });
      }
    });

    resolvedVideos.forEach((vid) => {
      if (vid) {
        compiledContent.push({
          type: "video_url",
          video_url: { url: vid },
          role: "reference_video"
        });
      }
    });

    resolvedAudios.forEach((aud) => {
      if (aud) {
        compiledContent.push({
          type: "audio_url",
          audio_url: { url: aud },
          role: "reference_audio"
        });
      }
    });

    if (compiledContent.length === 0) {
      const msg = "Please enter prompt text or attach at least one reference element.";
      if (showToast) showToast(msg, "error");
      else alert(msg);
      return;
    }

    startCooldown(8);
    setPromptText(localPrompt);
    setActiveTab('video');
    setActiveEngine(engineToUse);

    handleGenerate(compiledSeedancePrompt, engineToUse, {
      seedanceContentArray: compiledContent,
      firstFrame: resolvedStartImg,
      lastFrame: resolvedEndImg,
      first_frame_url: resolvedStartImg,
      last_frame_url: resolvedEndImg,
      reference_image_urls: resolvedImages,
      reference_video_urls: resolvedVideos,
      reference_audio_urls: resolvedAudios,
      duration: Number(duration) || ((panelTab === 'seedance-2.5' && duration >= 10) ? 10 : 5),
      resolution: ((panelTab === 'seedance-2.5' || panelTab === 'transition') && resolution === '4k') ? '1080p' : resolution,
      aspectRatio: aspectRatio || '16:9',
      generateAudio,
      generateMusic,
      output_format: 'mp4',
      web_search: false,
      nsfw_checker: true,
      creditCost: calculatedCredits,
      videoDurations: seedanceVideoDurations,
      inputVideoDuration: seedanceVideoDurations.reduce((sum, d) => sum + (Number(d) || 0), 0)
    });
  };

  const triggerGenerateTransitionFilm = () => {
    if (isCooldown || isBusy) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    const showToast = useAppStore.getState().showToast;
    const rawStart = omniFirstFrameImage || firstFrameImage || seedanceFirstFrame || omniFirstFramePreview || firstFramePreview;
    const rawEnd = omniLastFrameImage || lastFrameImage || seedanceLastFrame || omniLastFramePreview || lastFramePreview;
    if (!rawStart) {
      showToast?.('Upload a Start Frame to generate a MAYA transition.', 'error');
      return;
    }
    const filmRes = ['720p', '1080p', '1440p'].includes(resolution) ? resolution : '720p';
    const filmDur = [5, 10, 15].includes(Number(duration)) ? Number(duration) : 5;
    const filmAspect = ['16:9', '9:16', '1:1', '4:3', '3:4'].includes(aspectRatio) ? aspectRatio : '16:9';
    startCooldown(8);
    setPromptText(localPrompt);
    setActiveTab('video');
    setActiveEngine(VIVIX_AUTO_MODEL_ID);
    const compiledTransitionFilmPrompt = compileKeyframeNamedPrompt(localPrompt, rawStart, rawEnd, refMetaByUrl);
    void handleGenerate(compiledTransitionFilmPrompt, VIVIX_AUTO_MODEL_ID, {
      firstFrame: rawStart,
      lastFrame: rawEnd || undefined,
      duration: filmDur,
      resolution: filmRes,
      aspectRatio: filmAspect,
      generateAudio,
      generateMusic,
      creditCost: calculatedCredits,
    });
  };

  const triggerGenerateMagi2 = () => {
    if (isCooldown || isBusy) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    const showToast = useAppStore.getState().showToast;

    const hasRefs = magi2Images.length > 0 || magi2Videos.length > 0 || magi2Audios.length > 0;
    const hasPrompt = Boolean(localPrompt && localPrompt.trim());

    if (!hasRefs && !hasPrompt) {
      showToast?.(`Enter a scene prompt or attach a reference for ${cinemaEngineName}.`, 'error');
      return;
    }

    const store = useAppStore.getState();
    if (store.userProfile?.id && calculatedCredits > 0 && userCredits < calculatedCredits) {
      showToast?.(`Not enough Coins (need ${calculatedCredits}⚡, you have ${userCredits}⚡).`, 'warning');
      store.setActiveTab?.('pricing');
      return;
    }

    if (!usesVivix && !usesMuse && magi2Audios.length > 0 && magi2Images.length === 0 && magi2Videos.length === 0) {
      showToast?.(`${cinemaEngineName} reference audio must be paired with at least one image or video.`, 'error');
      return;
    }

    const seed = magi2Seed.trim() === '' ? undefined : Number(magi2Seed);
    if (usesVivix) {
      if (magi2Images.length > cinemaReferenceLimits.images || magi2Videos.length > cinemaReferenceLimits.videos || magi2Audios.length > cinemaReferenceLimits.audios) {
        showToast?.('MAYA supports up to 8 images, 4 videos, and 4 audio references.', 'error');
        return;
      }
      if ([magi2Videos, magi2Audios].some((tracks) => (
        sumTrackDuration(tracks) > maxTrackTotal || tracks.some((track) => track?.duration > maxTrackDuration)
      ))) {
        showToast?.('MAYA references must be 15s or shorter per clip, with up to 20s total each for video and audio.', 'error');
        return;
      }
      if (seed !== undefined && (!Number.isInteger(seed) || seed < 0 || seed > VIVIX_MAX_SEED)) {
        showToast?.(`MAYA seed must be a whole number from 0 to ${VIVIX_MAX_SEED}.`, 'error');
        return;
      }
    }

    const museSettings = usesMuse
      ? getMuseSettings({ duration, aspectRatio })
      : null;
    const happySettings = usesHappyWan
      ? getHappyWanSettings({ duration, resolution, aspectRatio })
      : null;
    const resolvedRes = museSettings
      ? museSettings.resolution
      : happySettings
        ? happySettings.resolution
        : usesVivix ? vivixResolution : resolution === '1080p' ? '1080p' : '720p';
    const maxDur = resolvedRes === '720p' ? 15 : 30;
    const totalRefVideoDuration = magi2Videos.reduce(
      (acc, v) => acc + (Number(typeof v === 'object' ? v.duration : 5) || 5),
      0
    );

    startCooldown(8);
    setPromptText(localPrompt);
    setActiveTab('video');
    setActiveEngine(cinemaEngine);

    const magi2NamedEntries = buildNamedRefEntries(magi2Images, refMetaByUrl);
    const compiledMagi2Prompt = compileNamedRefPrompt(localPrompt, magi2NamedEntries, {
      mode: usesVivix ? 'vivix' : 'at_image',
    });

    void handleGenerate(compiledMagi2Prompt, cinemaEngine, {
      image_urls: magi2Images,
      video_urls: magi2Videos,
      audio_urls: magi2Audios,
      inputVideoDuration: totalRefVideoDuration,
      duration: museSettings
        ? museSettings.duration
        : happySettings
          ? happySettings.duration
          : usesVivix ? vivixDuration : Math.max(4, Math.min(maxDur, Number(duration) || 5)),
      resolution: resolvedRes,
      aspectRatio: museSettings
        ? museSettings.aspectRatio
        : happySettings
          ? happySettings.aspectRatio
          : usesVivix ? vivixAspectRatio : aspectRatio || '16:9',
      seed: usesVivix ? seed : undefined,
      generateAudio,
      generateMusic,
      creditCost: calculatedCredits,
    });
  };

  const triggerGenerateMotion = async () => {
    if (isCooldown || isBusy) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    const showToast = useAppStore.getState().showToast;

    if (!motionSubjectPreview && !motionSubjectImage) {
      const msg = "Please upload a subject reference image for Motion Control Easy.";
      if (showToast) showToast(msg, "error");
      else alert(msg);
      return;
    }
    if (!motionRefVideoPreview && !motionRefVideo) {
      const msg = "Please upload a motion reference video for Motion Control Easy.";
      if (showToast) showToast(msg, "error");
      else alert(msg);
      return;
    }

    const rawSub = motionSubjectImage || motionSubjectPreview;
    const rawVid = motionRefVideo || motionRefVideoPreview;

    const [resolvedSub, resolvedVid] = await Promise.all([
      rawSub ? resolveBlobToBase64(rawSub) : null,
      rawVid ? resolveBlobToBase64(rawVid) : null
    ]);

    startCooldown(8);
    const dur = 10;
    const engineToUse = 'omni-motion';
    const resToUse = (motionMode === '1080p' || motionMode === 'pro' || resolution === '1080p') ? '1080p' : '720p';
    setPromptText(localPrompt);
    setActiveTab('video');
    setActiveEngine(engineToUse);
    const motionSubjectEntries = buildNamedRefEntries([rawSub], refMetaByUrl);
    const compiledMotionPrompt = compileNamedRefPrompt(localPrompt, motionSubjectEntries, { mode: 'subject' });
    handleGenerate(compiledMotionPrompt, engineToUse, {
      input_url: resolvedSub,
      video_url: resolvedVid,
      image: resolvedSub,
      refVideo: resolvedVid,
      task: 'motion_control',
      mode: resToUse,
      resolution: resToUse,
      duration: dur,
      aspectRatio,
      generateAudio,
      generateMusic,
      creditCost: calculatedCredits
    });
  };

  const triggerGenerateRemix = async () => {
    if (isCooldown || isBusy) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    const showToast = useAppStore.getState().showToast;

    const rawVid = motionRefVideo || motionRefVideoPreview || videoPreview || (seedanceVideos && seedanceVideos[0]);
    if (!rawVid) {
      const msg = "Please upload or select a Source Video to Edit.";
      if (showToast) showToast(msg, "error");
      else alert(msg);
      return;
    }

    const finalPrompt = (localPrompt || promptText || '').trim();
    if (!finalPrompt) {
      const msg = "Please enter instructions for what to edit or replace in the video.";
      if (showToast) showToast(msg, "error");
      else alert(msg);
      return;
    }

    const rawImgs = [
      motionSubjectImage || motionSubjectPreview,
      ...(seedanceImages || []).slice(0, 3)
    ].filter(Boolean);
    const remixNamedEntries = buildNamedRefEntries(rawImgs, refMetaByUrl);
    const compiledRemixPrompt = compileNamedRefPrompt(finalPrompt, remixNamedEntries, { mode: 'at_image' });

    if (isVivixVideoModel(remixEngine)) {
      const clipDur = Number(motionRefVideoDuration) || 5;
      if (clipDur >= 15.9) {
        showToast?.('MAYA Video Edit supports clips up to 15s. Switch to Seedance 2.5 for 16–30s clips.', 'error');
        return;
      }
      const mayaDur = clipDur <= 6 ? 5 : clipDur <= 11 ? 10 : 15;
      const mayaRes = ['720p', '1080p', '1440p'].includes(resolution) ? resolution : '720p';
      const mayaAspect = ['16:9', '9:16', '1:1', '4:3', '3:4'].includes(aspectRatio) ? aspectRatio : '16:9';
      const compiledMayaRemixPrompt = compileNamedRefPrompt(finalPrompt, remixNamedEntries, { mode: 'vivix' });
      startCooldown(8);
      setPromptText(localPrompt);
      setActiveTab('video');
      setActiveEngine(VIVIX_AUTO_MODEL_ID);
      return void handleGenerate(compiledMayaRemixPrompt, VIVIX_AUTO_MODEL_ID, {
        video_urls: [rawVid],
        image_urls: rawImgs,
        duration: mayaDur,
        resolution: mayaRes,
        aspectRatio: mayaAspect,
        generateAudio,
        generateMusic,
        creditCost: calculatedCredits,
      });
    }

    startCooldown(8);
    setPromptText(localPrompt);

    if (remixEngine === 'seedance-2.5') {
      const [resolvedVid, resolvedImgs] = await Promise.all([
        resolveBlobToBase64(rawVid),
        Promise.all(rawImgs.map(img => resolveBlobToBase64(img)))
      ]);
      const editDuration = motionRefVideoDuration
        ? Math.max(4, Math.min(30, Math.round(motionRefVideoDuration)))
        : Math.max(4, Math.min(30, Number(duration) || 5));
      const editResolution = resolution === '4k' || resolution === '360p' ? '720p' : (resolution || '720p');
      setActiveTab('video');
      setActiveEngine('seedance-2.5');
      return handleGenerate(compiledRemixPrompt, 'seedance-2.5', {
        model: 'bytedance/seedance-2.5/omni-reference-to-video',
        reference_video_urls: [resolvedVid || rawVid].filter(Boolean),
        reference_image_urls: (resolvedImgs || []).filter(Boolean),
        multiReferenceMode: true,
        isMultiRef: true,
        duration: editDuration,
        resolution: editResolution,
        aspectRatio,
        generateAudio,
        generateMusic,
        creditCost: calculatedCredits,
        creditReason: 'seedance_video_edit'
      });
    }

    if (handleOmniEditGenerate) {
      return handleOmniEditGenerate({
        sourceVideo: rawVid,
        prompt: compiledRemixPrompt,
        images: rawImgs,
        duration: motionRefVideoDuration ? Math.max(4, Math.min(15, Math.round(motionRefVideoDuration))) : 5,
        resolution: resolution === '4k' ? '1080p' : (resolution || '720p'),
        aspectRatio,
        generateAudio,
        generateMusic
      });
    }

    // Direct fallback
    const [resolvedVid, resolvedImgs] = await Promise.all([
      resolveBlobToBase64(rawVid),
      Promise.all(rawImgs.map(img => resolveBlobToBase64(img)))
    ]);

    const engineToUse = 'gemini-omni-1.2-flash';
    setActiveTab('video');
    setActiveEngine(engineToUse);
    handleGenerate(finalPrompt, engineToUse, {
      video: resolvedVid || rawVid,
      sourceVideo: resolvedVid || rawVid,
      task: 'edit',
      prompt: finalPrompt,
      motionPrompt: finalPrompt,
      ref_images: (resolvedImgs || []).filter(Boolean),
      duration: duration || 5,
      resolution: (resolution === '4k') ? '1080p' : (resolution || '720p'),
      aspectRatio,
      generateAudio,
      generateMusic,
      creditReason: 'omni_video_edit'
    });
  };

  // Start Frame Upload Handler
  const handleStartFrameSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);

    // Instant UI preview in both Omni and regular state
    if (setOmniFirstFramePreview) setOmniFirstFramePreview(blobUrl);
    if (setFirstFramePreview) setFirstFramePreview(blobUrl);
    setSeedanceFirstFrame(blobUrl);
    if (setOmniRefPreviews) {
      setOmniRefPreviews(prev => { const n = [...prev]; n[0] = blobUrl; return n; });
    }

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target.result;
      if (setOmniFirstFrameImage) setOmniFirstFrameImage(dataUrl);
      if (setFirstFrameImage) setFirstFrameImage(dataUrl);
      setSeedanceFirstFrame(dataUrl);
      if (setOmniRefImages) {
        setOmniRefImages(prev => { const n = [...prev]; n[0] = dataUrl; return n; });
      }

      try {
        const resp = await fetch(getApiUrl('/api/save-asset'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageData: dataUrl,
            type: 'reference_upload',
            fileName: `start_frame_${Date.now()}.png`,
            folder: 'reference'
          })
        });
        if (resp.ok) {
          const data = await resp.json();
          const publicUrl = data.url || data.path || dataUrl;
          if (setOmniFirstFrameImage) setOmniFirstFrameImage(publicUrl);
          if (setFirstFrameImage) setFirstFrameImage(publicUrl);
          setSeedanceFirstFrame(publicUrl);
          if (setOmniRefImages) {
            setOmniRefImages(prev => { const n = [...prev]; n[0] = publicUrl; return n; });
          }
        }
      } catch (err) {
        console.debug('[SidePanel] Start frame API save fallback:', err);
      }
    };
    reader.readAsDataURL(file);
  };

  // End Frame Upload Handler
  const handleEndFrameSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);

    // Instant UI preview in both Omni and regular state
    if (setOmniLastFramePreview) setOmniLastFramePreview(blobUrl);
    if (setLastFramePreview) setLastFramePreview(blobUrl);
    setSeedanceLastFrame(blobUrl);
    if (setOmniRefPreviews) {
      setOmniRefPreviews(prev => { const n = [...prev]; n[1] = blobUrl; return n; });
    }

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target.result;
      if (setOmniLastFrameImage) setOmniLastFrameImage(dataUrl);
      if (setLastFrameImage) setLastFrameImage(dataUrl);
      setSeedanceLastFrame(dataUrl);
      if (setOmniRefImages) {
        setOmniRefImages(prev => { const n = [...prev]; n[1] = dataUrl; return n; });
      }

      try {
        const resp = await fetch(getApiUrl('/api/save-asset'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageData: dataUrl,
            type: 'reference_upload',
            fileName: `end_frame_${Date.now()}.png`,
            folder: 'reference'
          })
        });
        if (resp.ok) {
          const data = await resp.json();
          const publicUrl = data.url || data.path || dataUrl;
          if (setOmniLastFrameImage) setOmniLastFrameImage(publicUrl);
          if (setLastFrameImage) setLastFrameImage(publicUrl);
          setSeedanceLastFrame(publicUrl);
          if (setOmniRefImages) {
            setOmniRefImages(prev => { const n = [...prev]; n[1] = publicUrl; return n; });
          }
        }
      } catch (err) {
        console.debug('[SidePanel] End frame API save fallback:', err);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClearStartFrame = () => {
    if (setOmniFirstFrameImage) setOmniFirstFrameImage('');
    if (setOmniFirstFramePreview) setOmniFirstFramePreview('');
    if (setFirstFrameImage) setFirstFrameImage('');
    if (setFirstFramePreview) setFirstFramePreview('');
    setSeedanceFirstFrame('');
    if (setOmniRefImages) setOmniRefImages(prev => { const n = [...prev]; n[0] = ''; return n; });
    if (setOmniRefPreviews) setOmniRefPreviews(prev => { const n = [...prev]; n[0] = ''; return n; });
    if (startFrameInputRef.current) startFrameInputRef.current.value = '';
    if (seedanceFirstFrameInputRef.current) seedanceFirstFrameInputRef.current.value = '';
  };

  const handleClearEndFrame = () => {
    if (setOmniLastFrameImage) setOmniLastFrameImage('');
    if (setOmniLastFramePreview) setOmniLastFramePreview('');
    if (setLastFrameImage) setLastFrameImage('');
    if (setLastFramePreview) setLastFramePreview('');
    setSeedanceLastFrame('');
    if (setOmniRefImages) setOmniRefImages(prev => { const n = [...prev]; n[1] = ''; return n; });
    if (setOmniRefPreviews) setOmniRefPreviews(prev => { const n = [...prev]; n[1] = ''; return n; });
    if (endFrameInputRef.current) endFrameInputRef.current.value = '';
    if (seedanceLastFrameInputRef.current) seedanceLastFrameInputRef.current.value = '';
  };

  const handleVideoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (refVideoList.length >= 3) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Maximum 3 driving reference videos allowed.", "warning");
      if (videoInputRef.current) videoInputRef.current.value = '';
      return;
    }

    setIsVideoUploading(true);
    const blobUrl = URL.createObjectURL(file);

    // Robust duration checker with safety timeout & fallback
    const checkDuration = () => new Promise((resolve) => {
      const v = document.createElement('video');
      v.preload = 'metadata';
      let done = false;
      const finish = (dur) => {
        if (!done) {
          done = true;
          v.onloadedmetadata = null;
          v.onerror = null;
          resolve(dur);
        }
      };
      v.onloadedmetadata = () => finish(v.duration || 0);
      v.onerror = () => finish(0); // If browser cannot probe metadata, allow upload
      setTimeout(() => finish(0), 2500); // 2.5s fallback
      v.src = blobUrl;
      try { v.load(); } catch (_) {
        // Fallback if browser media loading fails
      }
    });

    const dur = await checkDuration();
    if (dur > 15.05) {
      setIsVideoUploading(false);
      if (videoInputRef.current) videoInputRef.current.value = '';
      URL.revokeObjectURL(blobUrl);

      const showToast = useAppStore.getState().showToast;
      const msg = `Video reference must be 15 seconds or shorter (${Math.round(dur * 10) / 10}s detected).`;
      if (showToast) {
        showToast(msg, "error");
      } else {
        alert(msg);
      }
      return;
    }

    if (setOmniRefVideoDuration) setOmniRefVideoDuration(dur);
    addVideoToList(blobUrl);

    try {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const base64Url = ev.target.result;
        try {
          const resp = await fetch(getApiUrl('/api/save-asset'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageData: base64Url,
              type: 'video',
              fileName: `ref_video_${Date.now()}.mp4`,
              folder: 'reference'
            })
          });
          if (resp.ok) {
            const data = await resp.json();
            const publicUrl = data.url || data.path || base64Url;
            setRefVideoList(prev => {
              const copy = [...prev];
              const lastIdx = copy.indexOf(blobUrl);
              if (lastIdx !== -1) copy[lastIdx] = publicUrl;
              else if (copy.length < 3) copy.push(publicUrl);
              setVideoPreview(copy[0] || null);
              return copy;
            });
            if (propSetOmniRefVideoPreview) propSetOmniRefVideoPreview(publicUrl);
          }
        } catch (e) {
          console.debug('[SidePanel] Video save fallback:', e);
        } finally {
          setIsVideoUploading(false);
          if (videoInputRef.current) videoInputRef.current.value = '';
        }
      };
      reader.onerror = () => {
        setIsVideoUploading(false);
        if (videoInputRef.current) videoInputRef.current.value = '';
      };
      reader.readAsDataURL(file);
    } catch (err) {
      setIsVideoUploading(false);
      if (videoInputRef.current) videoInputRef.current.value = '';
    }
  };

  // Mention items list (Seedance slots, RefBoard elements, and recent Gallery History assets)
  const availableMentionItems = useMemo(() => {
    const firstPreview = (panelTab === 'omni' ? omniFirstFramePreview : panelTab === 'seedance' ? (seedanceFirstFrame || firstFramePreview) : firstFramePreview) || firstFrameImage || omniFirstFrameImage;
    const lastPreview = (panelTab === 'omni' ? (omniLastFramePreview || omniRefPreviews[1]) : panelTab === 'seedance' ? (seedanceLastFrame || lastFramePreview) : lastFramePreview) || lastFrameImage || omniLastFrameImage;

    const omniSlots = [
      { name: '<FIRST_FRAME>', category: 'First Frame', imageUrl: firstPreview, isKeyframe: true },
      { name: '<LAST_FRAME>', category: 'Last Frame', imageUrl: lastPreview, isKeyframe: true },
      { name: '<IMAGE_REF_0>', category: 'Reference 1', imageUrl: omniRefPreviews[0] || omniFirstFramePreview },
      { name: '<IMAGE_REF_1>', category: 'Reference 2', imageUrl: omniRefPreviews[1] || omniLastFramePreview },
      { name: '<IMAGE_REF_2>', category: 'Reference 3', imageUrl: omniRefPreviews[2] },
      { name: '<IMAGE_REF_3>', category: 'Reference 4', imageUrl: omniRefPreviews[3] },
      { name: '<IMAGE_REF_4>', category: 'Reference 5', imageUrl: omniRefPreviews[4] }
    ];

    const multiImgEntries = buildNamedRefEntries(omniMultiImages, refMetaByUrl, { preserveSlotIndex: true });
    const multiSlots = [
      ...[0, 1, 2, 3].map((slotIdx) => {
        const matched = multiImgEntries.find((e) => e.rawSlotIdx === slotIdx);
        return matched
          ? {
              name: matched.tag.replace(/^@/, ''),
              category: matched.isNamed ? `${matched.roleLabel} · Image ${slotIdx + 1}` : `Image Ref ${slotIdx + 1}`,
              imageUrl: matched.url,
            }
          : { name: `image${slotIdx + 1}`, category: `Image Ref ${slotIdx + 1}`, imageUrl: omniMultiImages[slotIdx] };
      }),
      { name: 'video1', category: 'Video Ref 1', isVideo: true, imageUrl: omniMultiVideos[0] },
      { name: 'video2', category: 'Video Ref 2', isVideo: true, imageUrl: omniMultiVideos[1] },
      { name: 'video3', category: 'Video Ref 3', isVideo: true, imageUrl: omniMultiVideos[2] },
    ];

    const seedanceImgMentionEntries = buildNamedRefEntries(seedanceImages, refMetaByUrl, { preserveSlotIndex: true });
    const seedanceSlots = [
      ...(firstPreview ? [{ name: 'first_frame', category: 'Start Frame', imageUrl: firstPreview, isKeyframe: true }] : []),
      ...(lastPreview ? [{ name: 'last_frame', category: 'End Frame', imageUrl: lastPreview, isKeyframe: true }] : []),
      ...seedanceImgMentionEntries.map((entry) => ({
        name: entry.tag.replace(/^@/, ''),
        category: entry.isNamed ? `${entry.roleLabel} · Image ${entry.index}` : `Image ${entry.index}`,
        imageUrl: entry.url,
      })),
      ...seedanceVideos.map((vid, idx) => vid ? { name: `video${idx + 1}`, category: `Video ${idx + 1}`, isVideo: true, imageUrl: vid } : null).filter(Boolean),
      ...seedanceAudios.map((aud, idx) => aud ? { name: `audio${idx + 1}`, category: `Audio ${idx + 1}`, isAudio: true, imageUrl: aud } : null).filter(Boolean),
    ];

    const galleryHistoryItems = (gallery || [])
      .filter(item => !item.loading && item.url)
      .slice(0, 20)
      .map((item, idx) => {
        const cleanName = item.prompt ? item.prompt.slice(0, 24).replace(/[^\w]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') : `history_${idx + 1}`;
        return {
          id: item.id || `hist_${idx}`,
          name: cleanName || `history_${idx + 1}`,
          category: item.type === 'video' ? 'History Video' : 'History Image',
          imageUrl: item.url,
          url: item.url,
          isVideo: item.type === 'video',
          isHistory: true
        };
      });

    if (panelTab === 'remix') {
      const vid = motionRefVideoPreview || motionRefVideo || videoPreview;
      const img1 = motionSubjectPreview || motionSubjectImage;
      const remixImgEntries = buildNamedRefEntries([img1, ...(seedanceImages || []).slice(0, 3)], refMetaByUrl, { preserveSlotIndex: true });
      const remixSlots = [
        ...(vid ? [{ name: 'video1', category: 'Driving Video', isVideo: true, imageUrl: vid }] : []),
        ...remixImgEntries.map((entry) => ({
          name: entry.tag.replace(/^@/, ''),
          category: entry.isNamed ? `${entry.roleLabel} · Image ${entry.index}` : `Image ${entry.index}`,
          imageUrl: entry.url,
        })),
      ];
      return remixSlots;
    }

    if (panelTab === 'magi-2') {
      const magi2ImgEntries = buildNamedRefEntries(magi2Images, refMetaByUrl);
      const magi2Slots = [
        ...magi2ImgEntries.map((entry) => ({
          name: entry.tag.replace(/^@/, ''),
          category: entry.isNamed ? `${entry.roleLabel} · Image ${entry.index}` : `Image ${entry.index}`,
          imageUrl: entry.url,
        })),
        ...magi2Videos.map((vid, idx) => ({ name: `video${idx + 1}`, category: `Video ${idx + 1}`, isVideo: true, imageUrl: typeof vid === 'string' ? vid : vid.url })),
        ...magi2Audios.map((aud, idx) => ({ name: `audio${idx + 1}`, category: `Audio ${idx + 1}`, isAudio: true, imageUrl: typeof aud === 'string' ? aud : aud.url })),
      ];
      return [...magi2Slots, ...(allRefItems || []), ...galleryHistoryItems];
    }

    if (panelTab === 'seedance' || panelTab === 'seedance-2.5') {
      return [...seedanceSlots, ...(allRefItems || []), ...galleryHistoryItems];
    }

    if (panelTab === 'transition') {
      const transitionSlots = [
        ...(firstPreview ? [
          { name: '<START_FRAME>', category: 'Start Frame', imageUrl: firstPreview, isKeyframe: true },
          { name: '<FIRST_FRAME>', category: 'Start Frame', imageUrl: firstPreview, isKeyframe: true },
          { name: 'Image1', category: 'Start Frame', imageUrl: firstPreview, isKeyframe: true },
          { name: 'first_frame', category: 'Start Frame', imageUrl: firstPreview, isKeyframe: true }
        ] : []),
        ...(lastPreview ? [
          { name: '<END_FRAME>', category: 'End Frame', imageUrl: lastPreview, isKeyframe: true },
          { name: '<LAST_FRAME>', category: 'End Frame', imageUrl: lastPreview, isKeyframe: true },
          { name: 'Image2', category: 'End Frame', imageUrl: lastPreview, isKeyframe: true },
          { name: 'last_frame', category: 'End Frame', imageUrl: lastPreview, isKeyframe: true }
        ] : [])
      ];
      return [...transitionSlots, ...(allRefItems || []), ...galleryHistoryItems];
    }

    if (panelTab === 'omni-multi') {
      return [...multiSlots, ...(allRefItems || []), ...galleryHistoryItems];
    }

    return [
      ...(panelTab === 'omni' ? omniSlots : [
        ...(firstPreview ? [{ name: 'FIRST_FRAME', category: 'First Frame', imageUrl: firstPreview, isKeyframe: true }] : []),
        ...(lastPreview ? [{ name: 'LAST_FRAME', category: 'Last Frame', imageUrl: lastPreview, isKeyframe: true }] : [])
      ]),
      ...(videoPreview ? [{ name: '<REF_VIDEO>', category: 'Reference Video', isVideo: true, imageUrl: videoPreview, url: videoPreview }] : []),
      ...(allRefItems || []),
      ...galleryHistoryItems
    ];
  }, [panelTab, refMetaByUrl, firstFramePreview, lastFramePreview, firstFrameImage, lastFrameImage, omniFirstFramePreview, omniLastFramePreview, omniFirstFrameImage, omniLastFrameImage, omniRefPreviews, videoPreview, omniMultiImages, omniMultiVideos, seedanceFirstFrame, seedanceLastFrame, seedanceImages, seedanceVideos, seedanceAudios, magi2Images, magi2Videos, magi2Audios, allRefItems, gallery, motionRefVideoPreview, motionRefVideo, motionSubjectPreview, motionSubjectImage]);

  const handlePromptChange = useCallback((e) => {
    const val = e.target.value;
    const cursorPos = e.target.selectionStart;
    isTypingRef.current = true;
    localPromptRef.current = val;
    // Direct, synchronous update — NEVER wrap controlled text input in startTransition!
    setLocalPrompt(val);

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      // Only release typing lock if user is no longer focused on any textarea
      if (document.activeElement !== textareaRef.current && (!document.activeElement || document.activeElement.tagName !== 'TEXTAREA')) {
        isTypingRef.current = false;
      }
      if (setPromptText) {
        React.startTransition(() => {
          setPromptText(localPromptRef.current);
        });
      }
    }, 600);

    const textBeforeCursor = val.slice(0, cursorPos);
    const match = textBeforeCursor.match(/@([\w_<>]*)$/);

    if (match) {
      const q = match[1];
      setMentionSearch(prev => (prev !== q ? q : prev));
      setMentionCursorPos(cursorPos);
    } else {
      setMentionSearch(prev => (prev !== null ? null : prev));
    }
  }, [setPromptText]);

  const handlePromptBlur = useCallback(() => {
    isTypingRef.current = false;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (setPromptText && localPromptRef.current !== promptText) {
      setPromptText(localPromptRef.current);
    }
  }, [setPromptText, promptText]);

  const selectMention = (item) => {
    const textarea = textareaRef.current;
    const text = localPrompt || '';
    const cursor = mentionCursorPos || (textarea ? textarea.selectionStart : text.length);
    const textBefore = text.slice(0, cursor).replace(/@[\w_<>]*$/, '');
    const textAfter = text.slice(cursor);
    const cleanName = (item.name || '').startsWith('@') ? item.name.slice(1) : (item.name || '');
    const tagText = (cleanName.startsWith('<') || cleanName.startsWith('image') || cleanName.startsWith('video') || cleanName.startsWith('audio') || cleanName.startsWith('first') || cleanName.startsWith('last'))
      ? `@${cleanName} `
      : `@${cleanName} `;
    const updated = `${textBefore}${tagText}${textAfter}`;
    const nextPos = textBefore.length + tagText.length;
    const savedScroll = textarea ? textarea.scrollTop : 0;

    localPromptRef.current = updated;
    setLocalPrompt(updated);
    setPromptText(updated);
    setMentionSearch(null);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextPos, nextPos);
        textareaRef.current.scrollTop = savedScroll;
      }
    });
  };

  const detectedMentions = useMemo(() => {
    const matches = (localPrompt || '').match(/@<[\w_-]+>|@[\w_-]+/g) || [];
    return [...new Set(matches)];
  }, [localPrompt]);

  const aspectOptions = useMemo(() => [
    { value: 'adaptive', label: 'Adaptive', desc: 'Auto-detect from frames' },
    { value: '16:9', label: '16:9 Landscape', desc: '1920×1080 Widescreen' },
    { value: '9:16', label: '9:16 Vertical', desc: '1080×1920 Reels/Shorts' },
    { value: '1:1', label: '1:1 Square', desc: '1080×1080 Feed Post' },
    { value: '4:3', label: '4:3 Standard', desc: 'Classic Cinema format' },
    { value: '3:4', label: '3:4 Portrait', desc: 'Classic Portrait format' },
    { value: '21:9', label: '21:9 Ultrawide', desc: 'Anamorphic Cinema scope' }
  ], []);

  const durationOptions = useMemo(() => [
    { value: 4, label: '4 Seconds', desc: 'Fast preview' },
    { value: 5, label: '5 Seconds', desc: 'Quick burst (5s)' },
    { value: 6, label: '6 Seconds', desc: 'Standard shot (6s)' },
    { value: 8, label: '8 Seconds', desc: 'Extended clip (8s)' },
    { value: 10, label: '10 Seconds', desc: 'Long sequence (10s)' },
    { value: 15, label: '15 Seconds', desc: 'Maximum duration (15s)' }
  ], []);

  const transition25DurationOptions = useMemo(() => [
    { value: 5, label: '5 Seconds', desc: '5s Quick shot (Default)' },
    { value: 10, label: '10 Seconds', desc: '10s Baseline clip' },
    { value: 15, label: '15 Seconds', desc: '15s Standard sequence' },
    { value: 20, label: '20 Seconds', desc: '20s Cinematic scene' },
    { value: 25, label: '25 Seconds', desc: '25s Long sequence' },
    { value: 30, label: '30 Seconds', desc: '30s Maximum duration' }
  ], []);

  const vortexDurationOptions = useMemo(() => [
    { value: 5, label: '5 Seconds', desc: '5s Quick shot' },
    { value: 10, label: '10 Seconds', desc: '10s Baseline clip' },
    { value: 15, label: '15 Seconds', desc: '15s Extended shot' },
    { value: 20, label: '20 Seconds', desc: '20s Cinematic scene' },
    { value: 25, label: '25 Seconds', desc: '25s Long sequence' },
    { value: 30, label: '30 Seconds', desc: '30s Maximum duration' }
  ], []);

  const transitionMiniDurationOptions = useMemo(() => [
    { value: 5, label: '5 Seconds', desc: '5s Quick burst (Default)' },
    { value: 10, label: '10 Seconds', desc: '10s Baseline clip' },
    { value: 15, label: '15 Seconds', desc: '15s Maximum duration' }
  ], []);

  const transitionModelOptions = useMemo(() => [
    { value: VIVIX_AUTO_MODEL_ID, label: 'MAYA', badge: 'Best & Budget', desc: 'Best value · Up to 15s · 720p / 1080p / 2K' },
    { value: 'seedance-2.5', label: 'Seedance 2.5', badge: 'High Detail', desc: 'Premium realism · Higher cost · Up to 30s' },
    { value: 'seedance-mini', label: 'Seedance Mini', badge: 'Fast', desc: 'Balanced speed & cost · Up to 15s · 720p' },
    { value: 'gemini-omni-1.2-flash', label: 'Omni Flash', badge: 'Quick', desc: 'Fast keyframe morph · Up to 15s · 720p' },
  ], []);

  const multiRefEngineOptions = useMemo(() => [
    { value: 'gemini-omni-1.2-flash', label: 'Omni Flash', badge: 'Regional Drama', desc: 'Local regional language drama · Up to 15s · 720p / 1080p' },
  ], []);

  const seedanceDurationOptions = useMemo(() => [
    { value: 4, label: '4 Seconds', desc: '4s Quick shot' },
    { value: 6, label: '6 Seconds', desc: '6s Standard clip' },
    { value: 8, label: '8 Seconds', desc: '8s Extended shot' },
    { value: 12, label: '12 Seconds', desc: '12s Long sequence' },
    { value: 15, label: '15 Seconds', desc: '15s Maximum duration' }
  ], []);

  const seedance25DurationOptions = useMemo(() => [
    { value: 5, label: '5 Seconds', desc: '5s Quick shot' },
    { value: 10, label: '10 Seconds', desc: '10s Baseline clip' },
    { value: 15, label: '15 Seconds', desc: '15s Extended shot' },
    { value: 20, label: '20 Seconds', desc: '20s Cinematic scene' },
    { value: 25, label: '25 Seconds', desc: '25s Long sequence' },
    { value: 30, label: '30 Seconds', desc: '30s Maximum duration' }
  ], []);

  const seedanceModelOptions = useMemo(() => [
    { value: 'seedance-fast', label: 'Seedance 2.0 Fast', desc: '480p / 720p · Ultra-fast' },
    { value: 'seedace', label: 'Seedance 2.0 Pro', desc: 'Up to 4K UHD · Master quality' },
    { value: 'seedance-mini', label: 'Seedance Mini', desc: '480p / 720p · Budget-friendly' }
  ], []);

  const seedance25ModelOptions = useMemo(() => [
    { value: 'seedance-2.5', label: 'Seedance 2.5 Pro', desc: '4–30s · 480p / 720p / 1080p · Native Audio' },
    { value: 'seedance-fast', label: 'Seedance 2.0 Fast', desc: '4–15s · 480p / 720p · Budget & Ultra-Fast' }
  ], []);

  const seedanceProviderOptions = useMemo(() => [
    { value: 'topview', label: '⚡ Topview Seedance 2.5', desc: 'Direct Topview API (Recommended)' },
    { value: 'auto', label: '⚡ Auto (Topview)', desc: 'Auto-Optimized Topview Pipeline' },
    { value: 'higgsfield', label: 'Higgsfield Fallback', desc: 'Higgsfield Seedance 2.5' },
    { value: 'kie', label: 'KIE Fallback', desc: 'KIE Seedance 2.5' }
  ], []);

  const userProfile = useAppStore(state => state.userProfile);
  const isAdmin = useAppStore(state => state.isAdmin) || userProfile?.role === 'admin';
  const [seedanceProvider, setSeedanceProvider] = useState(() => {
    return localStorage.getItem('cs_seedance_provider') || 'topview';
  });

  useEffect(() => {
    localStorage.setItem('cs_seedance_provider', seedanceProvider);
  }, [seedanceProvider]);

  const resolutionOptions = useMemo(() => {
    if (panelTab === 'remix') {
      if (remixEngine === 'seedance-2.5') {
        return [
          { value: '480p', label: '480p SD', desc: '6⚡/s · Fast video edit' },
          { value: '720p', label: '720p HD', desc: '12⚡/s · Standard HD edit (Default)' },
          { value: '1080p', label: '1080p FHD', desc: '29⚡/s · High-def cinematic edit' }
        ];
      }
      return [
        { value: '360p', label: '360p SD', desc: '2.7⚡/s · Fast edit preview' },
        { value: '720p', label: '720p HD', desc: '8⚡/s · Crisp HD edit (Default)' },
        { value: '1080p', label: '1080p FHD', desc: '13⚡/s · High-def master' }
      ];
    }
    if ((panelTab === 'omni' || panelTab === 'omni-multi') && multiRefEngine === 'seedance-2.5') {
      return [
        { value: '480p', label: '480p SD', desc: '9⚡/s (6⚡/s w/ video)' },
        { value: '720p', label: '720p HD', desc: '20⚡/s (12⚡/s w/ video) · Default' },
        { value: '1080p', label: '1080p FHD', desc: '48⚡/s (29⚡/s w/ video)' }
      ];
    }
    if ((panelTab === 'omni' || panelTab === 'omni-multi') && multiRefEngine === 'vortex-3.0') {
      return [
        { value: '480p', label: '480p SD', desc: '5.8⚡/s · Fast & Budget (29⚡/5s)' },
        { value: '720p', label: '720p HD', desc: '11.5⚡/s · Crisp HD Master (58⚡/5s)' },
        { value: '1080p', label: '1080p FHD', desc: '23⚡/s · Cinematic Pro FHD (115⚡/5s)' }
      ];
    }
    if ((panelTab === 'transition' && transitionSubTab === 'omni-keyframe') || panelTab === 'omni' || panelTab === 'omni-multi' || (activeEngine && (activeEngine.includes('omni') || activeEngine.includes('flash')))) {
      return [
        { value: '360p', label: '360p SD', desc: '2.7⚡/s · Fast preview' },
        { value: '720p', label: '720p HD', desc: '8⚡/s · Crisp HD render' },
        { value: '1080p', label: '1080p FHD', desc: '13⚡/s · High-def master' },
        { value: '4k', label: '4K UHD', desc: '27⚡/s · Cinema quality' }
      ];
    }
    if (panelTab === 'transition') {
      if (activeEngine === 'seedance-mini') {
        return [
          { value: '720p', label: '720p HD', desc: '15 cr/s · Standard HD (Default)' },
          { value: '480p', label: '480p SD', desc: '10 cr/s · Fast preview' }
        ];
      }
      return [
        { value: '720p', label: '720p HD', desc: '30 cr/s · Standard HD (Default)' },
        { value: '1080p', label: '1080p FHD', desc: '70 cr/s · High-def cinematic' },
        { value: '480p', label: '480p SD', desc: '15 cr/s · Fast preview' }
      ];
    }
    if (panelTab === 'seedance-2.5') {
      if (activeEngine === 'seedance-fast') {
        return [
          { value: '720p', label: '720p HD', desc: '12⚡/s · Standard HD (Default)' },
          { value: '480p', label: '480p SD', desc: '6⚡/s · Fast preview' }
        ];
      }
      return [
        { value: '720p', label: '720p HD', desc: '20⚡/s · Standard HD (Default)' },
        { value: '1080p', label: '1080p FHD', desc: '48⚡/s · High-def cinematic' },
        { value: '480p', label: '480p SD', desc: '9⚡/s · Fast preview' }
      ];
    }
    if (panelTab === 'seedance') {
      const currentModel = (activeEngine === 'seedace' || seedanceSubModel === 'seedace')
        ? 'seedace'
        : (activeEngine === 'seedance-mini' || seedanceSubModel === 'seedance-mini')
        ? 'seedance-mini'
        : 'seedance-fast';

      if (currentModel === 'seedace') {
        return [
          { value: '480p', label: '480p SD', desc: '15 cr/s · SD Preview' },
          { value: '720p', label: '720p HD', desc: '30 cr/s · Standard HD' },
          { value: '1080p', label: '1080p FHD', desc: '70 cr/s · High-def cinematic' },
          { value: '4k', label: '4K UHD', desc: '140 cr/s · 4K Master' }
        ];
      }
      if (currentModel === 'seedance-mini') {
        return [
          { value: '480p', label: '480p SD', desc: '10 cr/s · Budget preview' },
          { value: '720p', label: '720p HD', desc: '15 cr/s · Standard HD' }
        ];
      }
      // seedance-fast
      return [
        { value: '480p', label: '480p SD', desc: '15 cr/s · Fast preview' },
        { value: '720p', label: '720p HD', desc: '25 cr/s · Standard HD' }
      ];
    }
    return [
      { value: '720p', label: '720p HD', desc: 'Crisp render' },
      { value: '1080p', label: '1080p FHD', desc: 'High-def master' }
    ];
  }, [panelTab, transitionSubTab, activeEngine, seedanceSubModel, multiRefEngine, remixEngine]);

  const firstPreview = (panelTab === 'omni' ? omniFirstFramePreview : (panelTab === 'seedance' || panelTab === 'seedance-2.5') ? (seedanceFirstFrame || firstFramePreview) : firstFramePreview) || firstFrameImage || omniFirstFrameImage;
  const lastPreview = (panelTab === 'omni' ? (omniLastFramePreview || omniRefPreviews[1]) : (panelTab === 'seedance' || panelTab === 'seedance-2.5') ? (seedanceLastFrame || lastFramePreview) : lastFramePreview) || lastFrameImage || omniLastFrameImage;
  const currentRefVideo = videoPreview || propOmniRefVideoPreview;

  return {
    DEFAULT_MOTION_PROMPT,
    activeSeedanceItems,
    refMetaByUrl,
    addVideoToList,
    aspectOptions,
    autoTagIfMissing,
    availableMentionItems,
    backgroundSource,
    calculatedCredits,
    characterOrientation,
    cooldownTimerRef,
    currentRefVideo,
    debounceTimerRef,
    detectedMentions,
    durationOptions,
    endFrameInputRef,
    extensionDuration,
    extensionPrompt,
    extensionSourceVideo,
    firstPreview,
    galleryPickerSlot,
    handleAiWritePrompt,
    handleClearEndFrame,
    handleClearMotionSubject,
    handleClearMotionVideo,
    handleClearMultiImage,
    handleClearMultiVideo,
    handleClearSeedanceAudio,
    handleClearSeedanceFirstFrame,
    handleClearSeedanceImage,
    handleClearSeedanceLastFrame,
    handleClearSeedanceVideo,
    handleClearStartFrame,
    handleEndFrameSelect,
    handleExtensionGenerate,
    handleMotionSubjectSelect,
    handleMotionVideoSelect,
    handleMultiImageSelect,
    handleMultiVideoSelect,
    handleOmniEditGenerate,
    handlePickFirstFrame,
    handlePickGalleryImage,
    handlePickGalleryVideo,
    handlePickLastFrame,
    handlePickMotionSubject,
    handlePickMotionVideo,
    handlePickRemixImage,
    handlePickSeedanceFirstFrame,
    handlePickSeedanceImage,
    handlePickSeedanceLastFrame,
    handlePickSeedanceVideo,
    handlePromptBlur,
    handlePromptChange,
    handleRemixImageUpload,
    handleSeedanceAudioSelect,
    handleSeedanceFirstFrameSelect,
    handleSeedanceImageSelect,
    handleSeedanceLastFrameSelect,
    handleSeedanceVideoSelect,
    handleStartFrameSelect,
    handleVideoSelect,
    insertTagAtCursor,
    internalBackgroundSource,
    internalCharacterOrientation,
    internalMotionMode,
    internalMotionRefVideo,
    internalMotionRefVideoDuration,
    internalMotionRefVideoPreview,
    internalMotionSubjectImage,
    internalMotionSubjectPreview,
    internalMultiImages,
    internalMultiVideos,
    isAdmin,
    isAiWriting,
    isCooldown,
    isOmniEngine,
    isSeedanceEngine,
    isTypingRef,
    isUploadingMotionImage,
    isUploadingMotionVideo,
    isVeoEngine,
    isVideoUploading,
    lastCursorRef,
    lastPreview,
    localPrompt,
    localPromptRef,
    localRemixEngine,
    localVideoPreview,
    mentionCursorPos,
    mentionSearch,
    motionEngine,
    motionImageInputRef,
    motionMode,
    motionRefVideo,
    motionRefVideoDuration,
    motionRefVideoPreview,
    motionSubjectImage,
    motionSubjectPreview,
    motionVideoInputRef,
    multiImageRefs,
    multiImgInput0,
    multiImgInput1,
    multiImgInput2,
    multiImgInput3,
    multiRefEngine,
    multiRefEngineOptions,
    multiVidInput0,
    multiVidInput1,
    multiVidInput2,
    multiVideoRefs,
    omniMultiImages,
    omniMultiVideos,
    omniRefVideoPreview,
    promptBackdropRef,
    refVideoList,
    remixEngine,
    remixImageInputRef,
    removeVideoAt,
    resolutionOptions,
    seedance25DurationOptions,
    seedance25ModelOptions,
    seedanceAddMenuOpen,
    seedanceAudInput0,
    seedanceAudInput1,
    seedanceAudInput2,
    seedanceAudioRefs,
    seedanceAudios,
    seedanceDurationOptions,
    seedanceFirstFrame,
    seedanceFirstFrameInputRef,
    seedanceImageRefs,
    seedanceImages,
    seedanceLastFrame,
    seedanceLastFrameInputRef,
    seedanceModelOptions,
    seedanceProvider,
    seedanceProviderOptions,
    seedanceSubModel,
    seedanceVidInput0,
    seedanceVidInput1,
    seedanceVidInput2,
    seedanceVideoDurations,
    seedanceVideoRefs,
    seedanceVideos,
    selectMention,
    setBackgroundSource,
    setCharacterOrientation,
    setExtensionDuration,
    setExtensionPrompt,
    setExtensionSourceVideo,
    setGalleryPickerSlot,
    setInternalBackgroundSource,
    setInternalCharacterOrientation,
    setInternalMotionMode,
    setInternalMotionRefVideo,
    setInternalMotionRefVideoDuration,
    setInternalMotionRefVideoPreview,
    setInternalMotionSubjectImage,
    setInternalMotionSubjectPreview,
    setInternalMultiImages,
    setInternalMultiVideos,
    setIsAiWriting,
    setIsCooldown,
    setIsUploadingMotionImage,
    setIsUploadingMotionVideo,
    setIsVideoUploading,
    setLocalPrompt,
    setLocalRemixEngine,
    setLocalVideoPreview,
    setMentionCursorPos,
    setMentionSearch,
    setMotionEngine,
    setMotionMode,
    setMotionRefVideo,
    setMotionRefVideoDuration,
    setMotionRefVideoPreview,
    setMotionSubjectImage,
    setMotionSubjectPreview,
    setMultiRefEngine,
    setOmniMultiImages,
    setOmniMultiVideos,
    setOmniRefVideoPreview,
    setRefVideoList,
    setRemixEngine,
    setSeedanceAddMenuOpen,
    setSeedanceAudios,
    setSeedanceFirstFrame,
    setSeedanceImages,
    setSeedanceLastFrame,
    setSeedanceProvider,
    setSeedanceSubModel,
    setSeedanceVideoDurations,
    setSeedanceVideos,
    setShowDocs,
    setTransitionSubTab,
    setVideoPreview,
    showDocs,
    startCooldown,
    startFrameInputRef,
    storeExtensionDuration,
    storeExtensionPrompt,
    storeExtensionSourceVideo,
    storeRemixEngine,
    storeSetExtensionDuration,
    storeSetExtensionPrompt,
    storeSetExtensionSourceVideo,
    storeSetRemixEngine,
    storeUserShorts,
    textareaRef,
    transition25DurationOptions,
    transitionMiniDurationOptions,
    transitionModelOptions,
    transitionSubTab,
    triggerGenerateMotion,
    triggerGenerateMagi2,
    triggerGenerateTransitionFilm,
    cinemaEngine,
    setCinemaEngine,
    happyWanQuote,
    happyWanQuoteLoading,
    happyWanQuoteError,
    usesVivix,
    usesHappyWan,
    usesMuse,
    cinemaReferenceLimits,
    cinemaReferenceVideoRange: referenceClipRangeLabel,
    vivixResolution,
    setVivixResolution,
    vivixDuration,
    setVivixDuration,
    vivixAspectRatio,
    setVivixAspectRatio,
    triggerGenerateOmni,
    magi2Images,
    magi2Videos,
    magi2Audios,
    magi2Seed,
    setMagi2Seed,
    magi2ImageInputRef,
    magi2VideoInputRef,
    magi2AudioInputRef,
    handleMagi2ImageSelect,
    handleMagi2VideoSelect,
    handleMagi2AudioSelect,
    handleRemoveMagi2Image,
    handleRemoveMagi2Video,
    handleRemoveMagi2Audio,
    handlePickMagi2Image,
    handlePickMagi2Video,
    triggerGenerateRemix,
    triggerGenerateSeedance,
    triggerGenerateVeo,
    updateCursorState,
    userCredits,
    userProfile,
    videoInputRef,
    videoPreview,
    vortexDurationOptions
  };
}
