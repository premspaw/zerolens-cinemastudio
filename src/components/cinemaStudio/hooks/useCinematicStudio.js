import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useShorts } from '../../../hooks/useShorts';
import { SHORTS_COST, calculateEngineCredits, getOmniFlashRatePerSec } from '../../../config/shortsConfig';
import { useAppStore, inferStudioFolder } from '../../../store';
import { supabase } from '../../../lib/supabase';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { filmCredits, isVivixVideoModel } from '../../../config/vivixVideo';
import { buildCinemaVideoRequest, getFilmSettings, getHappyWanSettings, getMuseSettings, isCinemaVideoEngine, isHappyWanVideoModel, isMuseVideoModel, MAGIC_VIDEO_MODEL } from '../../../config/cinemaVideoEngines';
import { applyCinemaAudioPreferences } from '../../../config/cinemaAudioPrompt';
import { getCachedHappyWanCredits } from '../sidepanel/hooks/useHappyWanQuote';
import { sanitizeUserErrorMessage } from '../../../utils/errorSanitizer';
import { compressImageToMax1024 } from '../../../services/geminiService';
import { buildSeedanceContentArray, isVideo, isAudio, resolveBlobToBase64 } from '../SeedanceEngine';
import { CAMERA_ANGLES, CAMERA_MODELS, ANGLE_NARRATIVES } from '../constants';
import {
  getNormalizedPath,
  deduplicateGallery,
  cleanErrorMessage,
  VARIATIONS_OPTIONS,
  SUGGESTIONS,
  LOADING_MESSAGES,
  ENGINES,
  IMAGE_ENGINES,
  STYLE_OPTIONS,
  ASPECT_OPTIONS,
  RESOLUTION_OPTIONS,
  DURATION_OPTIONS,
  SEEDANCE_DURATION_OPTIONS,
  OMNI_DURATION_OPTIONS,
  VEO_DURATION_OPTIONS,
  CAMERA_MOVEMENTS,
  LENS_MODELS,
  CAMERA_OPTICS
} from '../cinemaConstants';

import { createCinemaGalleryActions } from './cinemaGalleryAndPoll';
import { createCinemaRefBoardActions } from './cinemaRefBoardActions';
import { createCinemaPromptAndExtensionActions } from './cinemaPromptAndExtension';
import { createCinemaMainGenerator } from './cinemaMainGenerate';
import { useCinemaJobs } from './useCinemaJobs';

export function useCinematicStudio() {
  const userProfile = useAppStore(state => state.userProfile);
  const userShorts = useAppStore(state => state.userShorts);
  const userCredits = userShorts ?? 0;
  const userId = userProfile?.id || 'anon';

  const { refresh: refreshShorts } = useShorts() || { refresh: () => {} };
  const spendShorts = useAppStore(state => state.spendShorts);

  const activeProjectIdRef = useRef(activeProjectId);
  activeProjectIdRef.current = activeProjectId;
  const refreshShortsRef = useRef(refreshShorts);
  refreshShortsRef.current = refreshShorts;

  useEffect(() => {
    refreshShorts();
  }, [refreshShorts]);
  const refundShorts = useAppStore(state => state.refundShorts);
  const projects = useAppStore(state => state.projects || [{ id: 'default', name: 'Default Project' }]);
  const setProjects = useAppStore(state => state.setProjects);
  const activeProjectId = useAppStore(state => state.activeProjectId || 'default');
  const setActiveProjectId = useAppStore(state => state.setActiveProjectId);

  // Core Inputs for Veo 3.1
  const [promptText, setPromptText] = useState('');
  const [hasDraftText, setHasDraftText] = useState(false);
  const [firstFrameImage, setFirstFrameImage] = useState('');
  const [firstFramePreview, setFirstFramePreview] = useState('');
  const [lastFrameImage, setLastFrameImage] = useState('');
  const [lastFramePreview, setLastFramePreview] = useState('');

  // Core Inputs for Omni Flash (Up to 5 Reference Image Slots)
  const [omniRefImages, setOmniRefImages] = useState(['', '', '', '', '']);
  const [omniRefPreviews, setOmniRefPreviews] = useState(['', '', '', '', '']);
  const [omniMultiImages, setOmniMultiImages] = useState(['', '', '', '']);
  const [omniMultiVideos, setOmniMultiVideos] = useState(['', '', '']);
  const [omniPromptText, setOmniPromptText] = useState('');
  const [omniFirstFrameImage, setOmniFirstFrameImage] = useState('');
  const [omniFirstFramePreview, setOmniFirstFramePreview] = useState('');
  const [omniLastFrameImage, setOmniLastFrameImage] = useState('');
  const [omniLastFramePreview, setOmniLastFramePreview] = useState('');
  const [omniRefVideoPreview, setOmniRefVideoPreview] = useState('');
  const [omniRefVideoDuration, setOmniRefVideoDuration] = useState(0);

  // Kling 3.0 Motion Control Conditioning States
  const [motionSubjectImage, setMotionSubjectImage] = useState('');
  const [motionSubjectPreview, setMotionSubjectPreview] = useState('');
  const [motionRefVideo, setMotionRefVideo] = useState('');
  const [motionRefVideoPreview, setMotionRefVideoPreview] = useState('');
  const [motionRefVideoDuration, setMotionRefVideoDuration] = useState(5);
  const [motionMode, setMotionMode] = useState('720p');
  const [characterOrientation, setCharacterOrientation] = useState('video');
  const [backgroundSource, setBackgroundSource] = useState('input_video');

  // Video Extension States (Gemini Omni 1.1 Flash) - linked to global store so Lightbox trigger always syncs
  const storeExtensionSourceVideo = useAppStore(state => state.extensionSourceVideo);
  const storeSetExtensionSourceVideo = useAppStore(state => state.setExtensionSourceVideo);
  const [localExtensionSourceVideo, setLocalExtensionSourceVideo] = useState(null);
  const extensionSourceVideo = storeExtensionSourceVideo || localExtensionSourceVideo;
  const setExtensionSourceVideo = useCallback((video) => {
    setLocalExtensionSourceVideo(video);
    if (storeSetExtensionSourceVideo) storeSetExtensionSourceVideo(video);
  }, [storeSetExtensionSourceVideo]);

  const [extensionDuration, setExtensionDuration] = useState(4); // 4 or 8 seconds
  const [extensionPrompt, setExtensionPrompt] = useState('');

  const [uploadTarget, setUploadTargetState] = useState('first'); // 'first' | 'last'
  const uploadTargetRef = useRef('first');
  const setUploadTarget = useCallback((t) => {
    uploadTargetRef.current = t;
    setUploadTargetState(t);
  }, []);
  const [isUploading, setIsUploading] = useState(false);

  // Settings
  const [activeTab, setActiveTab] = useState(() => localStorage.getItem('cs_activeTab') || 'image'); // 'video' | 'image'
  const [imageStyle, setImageStyle] = useState(() => localStorage.getItem('cs_imageStyle') || 'cinematic');
  const [activeEngine, setSelectedEngine] = useState(() => {
    const savedEngine = localStorage.getItem('cs_activeEngine');
    if (savedEngine && !savedEngine.startsWith('veo-3.1') && savedEngine !== 'veo3') return savedEngine;
    const tab = localStorage.getItem('cs_activeTab') || 'image';
    return tab === 'image' ? 'gemini-nano-banana-3' : 'omni-flash';
  });
  const [aspectRatio, setAspectRatio] = useState(() => localStorage.getItem('cs_aspectRatio') || '16:9');
  const [resolution, setResolution] = useState(() => localStorage.getItem('cs_resolution') || '720p');
  const [variationCount, setVariationCount] = useState(() => Number(localStorage.getItem('cs_variationCount')) || 1);
  const [duration, setDuration] = useState(() => Number(localStorage.getItem('cs_duration')) || 5);
  const [camera, setCamera] = useState(() => localStorage.getItem('cs_camera') || 'arri');
  const [lens, setLens] = useState(() => localStorage.getItem('cs_lens') || '21mm');
  const [angle, setAngle] = useState(() => localStorage.getItem('cs_angle') || 'wide');
  const [lensModel, setLensModel] = useState(() => localStorage.getItem('cs_lensModel') || 'cooke');
  const [cameraMovement, setCameraMovement] = useState(() => localStorage.getItem('cs_cameraMovement') || 'none');
  const isConsumerCam = ['iphone', 'gopro', 'vhs', 'disposable'].includes(camera);
  const [showAnglesModal, setShowAnglesModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const [showProjectDropdown, setShowProjectDropdown] = useState(false);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [showPayloadModal, setShowPayloadModal] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [generateAudio, setGenerateAudio] = useState(() => localStorage.getItem('cs_generateAudio') === 'true');
  const [generateMusic, setGenerateMusic] = useState(() => localStorage.getItem('cs_generateMusic') === 'true');
  const [useCameraSettings, setUseCameraSettings] = useState(() => localStorage.getItem('cs_useCameraSettings') !== 'false');
  const [omniTask, setOmniTask] = useState(() => localStorage.getItem('cs_omniTask') || 'auto');
  const [showSidePanel, setShowSidePanel] = useState(false);
  const [panelTab, setPanelTab] = useState('magi-2'); // 'magi-2' | 'omni-multi' | 'seedance' | 'seedance-2.5' | 'transition' | 'remix' | 'motion'
  const [cinemaEngine, setCinemaEngine] = useState(() => {
    if (isCinemaVideoEngine(activeEngine)) return activeEngine;
    const saved = localStorage.getItem('cs_cinemaEngine');
    return isCinemaVideoEngine(saved) ? saved : MAGIC_VIDEO_MODEL;
  });
  const [filmSettings, setFilmSettings] = useState(() => {
    try { return getFilmSettings(JSON.parse(localStorage.getItem('cs_filmSettings') || '{}') || {}); }
    catch { return getFilmSettings(); }
  });
  const setActiveEngine = useCallback((engine) => {
    setSelectedEngine(engine);
    if (isCinemaVideoEngine(engine)) setCinemaEngine(engine);
  }, []);
  const selectCinemaEngine = useCallback((engine) => {
    if (!isCinemaVideoEngine(engine)) return;
    setPanelTab('magi-2');
    setActiveTab('video');
    setActiveEngine(engine);
  }, [setActiveEngine]);
  const setStudioVideoEngine = useCallback((engine) => {
    if (isCinemaVideoEngine(engine)) selectCinemaEngine(engine);
    else setActiveEngine(engine);
  }, [selectCinemaEngine, setActiveEngine]);
  const galleryContainerRef = useRef(null);

  const isSeed = useMemo(() => activeEngine === 'seedance-fast' || activeEngine === 'seedace' || activeEngine === 'seedance-mini' || activeEngine === 'seedance-2.5', [activeEngine]);
  const isOmni = useMemo(() => activeEngine === 'omni' || activeEngine === 'omni-flash', [activeEngine]);
  const isExtendedRefBoard = useMemo(() => isSeed || isOmni, [isSeed, isOmni]);

  // Persist settings to localStorage
  useEffect(() => {
    localStorage.setItem('cs_activeTab', activeTab);
    localStorage.setItem('cs_imageStyle', imageStyle);
    localStorage.setItem('cs_activeEngine', activeEngine);
    localStorage.setItem('cs_aspectRatio', aspectRatio);
    localStorage.setItem('cs_resolution', resolution);
    localStorage.setItem('cs_variationCount', String(variationCount));
    localStorage.setItem('cs_duration', String(duration));
    localStorage.setItem('cs_camera', camera);
    localStorage.setItem('cs_omniTask', omniTask);
    localStorage.setItem('cs_useCameraSettings', useCameraSettings);
    localStorage.setItem('cs_lens', lens);
    localStorage.setItem('cs_angle', angle);
    localStorage.setItem('cs_lensModel', lensModel);
    localStorage.setItem('cs_cameraMovement', cameraMovement);
    localStorage.setItem('cs_generateAudio', String(generateAudio));
    localStorage.setItem('cs_generateMusic', String(generateMusic));

    // Remember last selected engine per tab
    if (activeTab === 'image') {
      localStorage.setItem('cs_lastImageEngine', activeEngine);
    } else if (activeTab === 'video') {
      localStorage.setItem('cs_lastVideoEngine', activeEngine);
    }
  }, [
    activeTab, imageStyle, activeEngine, aspectRatio, resolution,
    variationCount, duration, camera, omniTask, lens, angle, lensModel, cameraMovement, generateAudio, generateMusic, useCameraSettings
  ]);

  useEffect(() => {
    localStorage.setItem('cs_cinemaEngine', cinemaEngine);
    localStorage.setItem('cs_filmSettings', JSON.stringify(filmSettings));
  }, [cinemaEngine, filmSettings]);

  // Automatically take default lens for selected Camera + Angle (framing & perspective)
  useEffect(() => {
    const cam = CAMERA_MODELS.find(c => c.id === camera) || CAMERA_MODELS[0];
    const mapping = cam.lensMap?.[angle] || cam.lensMap?.['*'];
    const defaultLens = mapping?.default || mapping?.lenses?.[0] || 'Auto';
    setLens(defaultLens);
  }, [camera, angle]);

  // Reset omniTask to auto if firstFrameImage is cleared
  useEffect(() => {
    if (omniTask === 'image_to_video' && !firstFrameImage) {
      setOmniTask('auto');
    }
  }, [firstFrameImage, omniTask]);

  // Adjust resolution & duration options dynamically for Seedance, Veo 3.1 & Omni engines.
  // Skip when on the Cinema multi-engine tab (`magi-2`), Anime tab (`anime` / Kling 4.5),
  // or any Cinema video engine, because Muse / HappyWan / Magic / MAYA / Kling 4.5
  // manage their own duration (up to 30s / 45s) and resolution ranges without clamping back to 5s/8s/10s.
  useEffect(() => {
    if (panelTab === 'magi-2' || panelTab === 'anime' || isCinemaVideoEngine(activeEngine)) return;
    const isSeed = activeEngine === 'seedance-fast' || activeEngine === 'seedace' || activeEngine === 'seedance-mini' || activeEngine === 'seedance-2.5';
    const isOmniEngine = activeEngine === 'omni' || activeEngine === 'omni-flash' || activeEngine === 'omni-flash-1.2' || activeEngine === 'omni-flash-1.1' || activeEngine === 'gemini-omni-1.2-flash' || activeEngine === 'gemini-omni-1.2-flash-preview' || activeEngine === 'gemini-omni-1.1-flash' || activeEngine === 'gemini-omni-1.1-flash-preview';
    const isVeo3 = activeEngine.startsWith('veo-3.1');
    
    if (isOmniEngine) {
      if (![4, 5, 6, 8, 10, 15].includes(duration)) {
        if (duration < 5) setDuration(4);
        else if (duration < 7) setDuration(6);
        else if (duration < 9) setDuration(8);
        else if (duration < 13) setDuration(10);
        else setDuration(15);
      }
      if (activeEngine === 'omni-flash' && resolution === '4k') {
        setResolution('1080p');
      }
    } else if (isVeo3) {
      if (![4, 6, 8].includes(duration)) {
        if (duration < 5) setDuration(4);
        else if (duration < 8) setDuration(6);
        else setDuration(8);
      }
    } else if (isSeed) {
      if (activeEngine === 'seedance-2.5') {
        if (resolution !== '480p' && resolution !== '720p' && resolution !== '1080p') {
          setResolution('720p');
        }
        if (![10, 15, 20, 25, 30].includes(duration)) {
          if (duration <= 10) setDuration(10);
          else if (duration <= 15) setDuration(15);
          else if (duration <= 20) setDuration(20);
          else if (duration <= 25) setDuration(25);
          else setDuration(30);
        }
      } else if (activeEngine === 'seedace') {
        if (resolution !== '720p' && resolution !== '1080p') {
          setResolution('720p');
        }
        if (![3, 4, 5, 6, 10, 15].includes(duration)) {
          if (duration <= 3) setDuration(3);
          else if (duration <= 4) setDuration(4);
          else if (duration <= 5) setDuration(5);
          else if (duration <= 7) setDuration(6);
          else if (duration <= 12) setDuration(10);
          else setDuration(15);
        }
      } else if (activeEngine === 'seedance-fast' || activeEngine === 'seedance-mini') {
        if (resolution !== '480p' && resolution !== '720p') {
          setResolution('720p');
        }
        if (![3, 4, 5, 6, 10, 15].includes(duration)) {
          if (duration <= 3) setDuration(3);
          else if (duration <= 4) setDuration(4);
          else if (duration <= 5) setDuration(5);
          else if (duration <= 7) setDuration(6);
          else if (duration <= 12) setDuration(10);
          else setDuration(15);
        }
      }
    } else {
      if (![5, 8, 10].includes(duration)) {
        if (duration <= 6) setDuration(5);
        else if (duration <= 9) setDuration(8);
        else setDuration(10);
      }
    }
  }, [panelTab, activeEngine, resolution, duration]);


  const handleCameraChange = (camId) => {
    const cam = CAMERA_MODELS.find(c => c.id === camId) || CAMERA_MODELS[0];
    // If the currently selected angle is invalid on this camera, fallback to a valid one
    if (cam.invalidAngles?.includes(angle)) {
      const validAngle = CAMERA_ANGLES.find(a => !cam.invalidAngles?.includes(a.id));
      if (validAngle) {
        setAngle(validAngle.id);
      }
    }
    setCamera(camId);
  };

  const [settingsOpen, setSettingsOpen] = useState(false);

  // Lifecycle
  const [status, setStatus] = useState('idle');
  const [pollMsg, setPollMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Gallery (all generated items)
  // Key is per-user so admin-generated assets never bleed into other users' galleries.
  const galleryLSKey = userId && userId !== 'anon'
    ? `cinematic_studio_gallery_${userId}`
    : null;

  const [gallery, setGallery] = useState(() => {
    // If we don't know the user yet, start empty — server fetch will populate.
    if (!galleryLSKey) return [];
    try {
      const cached = localStorage.getItem(galleryLSKey) || localStorage.getItem('cs_studio_gallery');
      const parsed = cached ? JSON.parse(cached) : [];
      const filtered = (Array.isArray(parsed) ? parsed : []).filter(item => {
        if (!item || !item.url) return false;
        if (item.status === 'failed' || item.status === 'error') return false;
        const itemId = String(item.id || '');
        const itemUrl = String(item.url || '');
        // Exclude only by type flag or by being in an /uploads/ or /reference/ folder path
        if (item.type === 'reference_upload') return false;
        const isRefFolder = itemUrl.includes('/uploads/') || itemUrl.includes('/reference/');
        if (itemId.startsWith('default_') || itemUrl.includes('landing-assets') || isRefFolder) return false;
        // STRICT STUDIO ISOLATION: Cinema gallery only contains cinema creations
        return inferStudioFolder(item) === 'cinema';
      });
      const deduped = deduplicateGallery(filtered);
      if (deduped.length !== parsed.length) {
        try {
          localStorage.setItem(galleryLSKey, JSON.stringify(deduped));
        } catch (e) {
          // ignore quota
        }
      }
      return deduped;
    } catch {
      return [];
    }
  });
  const { cinemaJobs, recordCinemaJob } = useCinemaJobs({ userId, setGallery, refreshShorts });

  // Instant local cache hydration when userId is resolved
  useEffect(() => {
    if (!galleryLSKey) return;
    try {
      const cached = localStorage.getItem(galleryLSKey) || localStorage.getItem('cs_studio_gallery');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const cinemaOnly = parsed.filter(item => {
            if (!item || !item.url) return false;
            const itemUrl = String(item.url || '');
            const isRefFolder = itemUrl.includes('/uploads/') || itemUrl.includes('/reference/');
            if (item.type === 'reference_upload' || itemUrl.includes('landing-assets') || isRefFolder) return false;
            return inferStudioFolder(item) === 'cinema';
          });
          const deduped = deduplicateGallery(cinemaOnly);
          setGallery(prev => {
            if (prev.length === 0) return deduped;
            // Retain any items already in prev (especially generating or new items)
            const existingUrls = new Set(prev.map(i => getNormalizedPath(i.url)).filter(Boolean));
            const existingIds = new Set(prev.map(i => String(i.id)));
            const extra = deduped.filter(i => !existingIds.has(String(i.id)) && (!i.url || !existingUrls.has(getNormalizedPath(i.url))));
            return deduplicateGallery([...prev, ...extra]);
          });
        }
      }
    } catch (_) {
      // ignore storage access errors
    }
  }, [galleryLSKey]);

  const projectAssets = useAppStore(state => state.projectAssets);
  const filteredGallery = useMemo(() => {
    const assets = projectAssets || {};
    const baseItems = gallery.filter(item => {
      if (activeProjectId === 'all') return true;
      const itemProj = item.projectId || item.folder || 'default';
      if (activeProjectId === 'default') {
        return !item.projectId || item.projectId === 'default' || item.projectId === 'proj_default';
      }
      return itemProj === activeProjectId || item.projectId === activeProjectId;
    });

    // projectAssets can be an object {[projectId]: Array} or an Array
    const activeProjectAssetList = activeProjectId === 'all'
      ? (Array.isArray(assets) ? assets : Object.values(assets).flat())
      : (Array.isArray(assets)
          ? assets.filter(a => (a.projectId || 'default') === activeProjectId)
          : (Array.isArray(assets[activeProjectId]) ? assets[activeProjectId] : []));

    // Also pull assets from the active project in Project Box so user sees them in the common gallery
    const boxItems = activeProjectAssetList
      .filter(a => inferStudioFolder(a) === 'cinema')
      .map(a => ({
        id: a.id,
        type: a.type || 'image',
        url: a.url,
        prompt: a.prompt || a.name || 'Project Asset',
        engine: a.engine || (a.boardType ? `${a.boardType} Sheet` : 'Project Asset'),
        aspect: a.aspect || '16:9',
        ts: typeof a.createdAt === 'number' ? a.createdAt : (a.createdAt ? new Date(a.createdAt).getTime() : 0) || (typeof a.timestamp === 'number' ? a.timestamp : 0) || (a.created_at ? new Date(a.created_at).getTime() : 0) || (typeof a.id === 'number' && a.id > 1000000000000 ? a.id : 0),
        projectId: a.projectId || (activeProjectId === 'all' ? 'default' : activeProjectId)
      }));

    const seenUrls = new Set(baseItems.map(i => getNormalizedPath(i.url) || i.url).filter(Boolean));
    const seenIds = new Set(baseItems.map(i => String(i.id)));
    const merged = [...baseItems];
    boxItems.forEach(b => {
      const normB = getNormalizedPath(b.url) || b.url;
      if (b.url && !seenUrls.has(normB) && !seenIds.has(String(b.id))) {
        merged.push(b);
        if (normB) seenUrls.add(normB);
        seenIds.add(String(b.id));
      }
    });

    return merged.sort((a, b) => {
      // Loading items always float to the absolute front (top-left corner)
      if (a.loading && !b.loading) return -1;
      if (!a.loading && b.loading) return 1;
      const tsA = typeof a.ts === 'number' ? a.ts : (a.ts ? new Date(a.ts).getTime() : 0) || 0;
      const tsB = typeof b.ts === 'number' ? b.ts : (b.ts ? new Date(b.ts).getTime() : 0) || 0;
      return tsB - tsA;
    });
  }, [gallery, activeProjectId, projectAssets]);

  // Fetch previously generated assets from server on mount
  useEffect(() => {
    let active = true;
    const fetchAssets = async () => {
      if (!userId || userId === 'anon') return;
      try {
        // Trigger global unified gallery refresh in store
        useAppStore.getState().fetchUnifiedGallery(userId);

        let resp = await fetch(getApiUrl(`/api/list-assets?userId=${userId}`));
        if (!resp.ok) {
          resp = await fetch(getApiUrl(`/api/ugc/assets/${userId}`));
        }
        if (!resp.ok) return;
        const data = await resp.json();
        if (data.assets && Array.isArray(data.assets) && active) {
          // Format server assets to match our gallery item structure, filtering out reference uploads
          const loadedAssets = data.assets
            .filter(asset => {
              // Exclude reference_upload type and assets stored in /uploads/ or /reference/ folders
              if (asset.type === 'reference_upload') return false;
              const url = asset.url || '';
              const isRefFolder = url.includes('/uploads/') || url.includes('/reference/');
              if (isRefFolder) return false;
              // STRICT STUDIO ISOLATION: Cinema gallery only contains cinema creations
              return inferStudioFolder(asset) === 'cinema';
            })
            .map(asset => {
              let aspectVal = asset.aspect || asset.aspectRatio || '16:9';
              let isGridVal = false;
              let projIdVal = asset.projectId || 'default';
              if (asset.metadata) {
                try {
                  const meta = typeof asset.metadata === 'string' ? JSON.parse(asset.metadata) : asset.metadata;
                  aspectVal = meta.aspect || meta.aspectRatio || meta.aspect_ratio || aspectVal;
                  isGridVal = !!meta.isGrid;
                  if (meta.projectId) {
                    projIdVal = meta.projectId;
                  }
                } catch (_) { /* ignore malformed metadata JSON */ }
              }
              const cleanPrompt = asset.prompt || asset.name || '';
              const isVid = asset.type === 'video' || (typeof asset.url === 'string' && (asset.url.includes('.mp4') || asset.url.includes('.webm')));
              const cleanEngine = asset.engine || (isVid ? 'Veo 3.1' : 'Nano Banana 2');
              const finalIsGrid = isGridVal || 
                                  cleanPrompt.toLowerCase().includes('grid') || 
                                  cleanPrompt.toLowerCase().includes('contact sheet') || 
                                  cleanPrompt.toLowerCase().includes('9-frame') || 
                                  cleanPrompt.toLowerCase().includes('3x3') || 
                                  cleanEngine.toLowerCase().includes('grid');
              return {
                id: asset.id,
                type: isVid ? 'video' : 'image',
                url: asset.url,
                prompt: cleanPrompt,
                engine: cleanEngine,
                aspect: aspectVal,
                ts: asset.created_at || asset.date ? new Date(asset.created_at || asset.date).getTime() : (typeof asset.id === 'number' && asset.id > 1000000000000 ? asset.id : 0),
                isGrid: finalIsGrid,
                projectId: projIdVal
              };
            });
          
          if (loadedAssets.length > 0) {
            setGallery(prev => {
              // Server sync is ADDITIVE and NON-DESTRUCTIVE:
              // Never discard current/recent items in prev (including active generation placeholders or completed items).
              const existingUrls = new Set(prev.map(item => getNormalizedPath(item.url)).filter(Boolean));
              const existingIds = new Set(prev.map(item => String(item.id)));
              
              const newFromServer = loadedAssets.filter(asset => {
                const normPath = getNormalizedPath(asset.url);
                return !existingIds.has(String(asset.id)) && (!normPath || !existingUrls.has(normPath));
              });
              
              const combined = deduplicateGallery([...prev, ...newFromServer]);
              return combined.length > 0 ? combined : prev;
            });
          }
        }
      } catch (err) {
        console.error("Failed to fetch assets for gallery:", err);
      }
    };
    fetchAssets();

    // Auto-sync gallery on window focus / tab visibility and gentle 15s poll while visible
    // (ensures Cloud MCP assets appear live without manual page refresh even across Cloud Run instances)
    const syncIfVisible = () => {
      if (!active || document.hidden) return;
      fetchAssets();
    };
    window.addEventListener('focus', syncIfVisible);
    document.addEventListener('visibilitychange', syncIfVisible);
    const pollInterval = window.setInterval(syncIfVisible, 15000);

    // Live SSE stream for Cloud MCP jobs (shows "Generating via Cloud MCP..." card immediately & swaps in finished media)
    let eventSource = null;
    let reconnectTimer = null;
    let reconnectDelay = 2000;

    const handleMcpJobEvent = (job) => {
      if (!active || !job?.jobId) return;
      const showToast = useAppStore.getState().showToast;
      const dropIds = new Set([String(job.jobId)]);
      if (job.previousJobId) dropIds.add(String(job.previousJobId));

      if (job.eventType === 'started' || job.eventType === 'processing' || job.status === 'generating' || job.loading) {
        const placeholder = {
          id: job.jobId,
          status: 'generating',
          loading: true,
          type: job.type || 'image',
          prompt: job.prompt || 'Generating via Cloud MCP...',
          engine: `Cloud MCP · ${job.model || 'AI'}`,
          aspect: job.aspect || '1:1',
          ts: job.ts || Date.now(),
          projectId: job.projectId || activeProjectIdRef.current || 'default',
          source: 'mcp',
        };
        setGallery((prev) => {
          const withoutOld = prev.filter((item) => !dropIds.has(String(item.id)));
          return [placeholder, ...withoutOld];
        });
        if (job.eventType === 'started' && showToast) {
          showToast(`Cloud MCP is generating ${job.type || 'media'}...`, 'info');
        }
        return;
      }

      if (job.eventType === 'completed') {
        const urls = Array.isArray(job.urls) && job.urls.length > 0
          ? job.urls
          : job.url
            ? [job.url]
            : [];

        if (urls.length > 0) {
          const completedItems = urls.map((u, idx) => ({
            id: idx === 0 ? job.jobId : `${job.jobId}_${idx}`,
            status: 'completed',
            loading: false,
            type: job.type || (isVideo(u) ? 'video' : isAudio(u) ? 'audio' : 'image'),
            url: resolveUrl(u),
            prompt: job.prompt || 'Generated via Cloud MCP',
            engine: `Cloud MCP · ${job.model || 'AI'}`,
            aspect: job.aspect || '1:1',
            ts: Date.now() - idx,
            projectId: job.projectId || activeProjectIdRef.current || 'default',
            source: 'mcp',
          }));

          setGallery((prev) => {
            const withoutPlaceholder = prev.filter((item) => !dropIds.has(String(item.id)));
            return deduplicateGallery([...completedItems, ...withoutPlaceholder]);
          });
          if (showToast) {
            showToast(`Cloud MCP ${job.type || 'media'} ready in Cinema Gallery!`, 'success');
          }
        } else {
          setGallery((prev) => prev.filter((item) => !dropIds.has(String(item.id))));
        }

        refreshShortsRef.current?.();
        fetchAssets();
        return;
      }

      if (job.eventType === 'failed') {
        setGallery((prev) => prev.filter((item) => !dropIds.has(String(item.id))));
        if (showToast) {
          showToast(`Cloud MCP generation failed: ${job.error || 'Unknown error'}`, 'error');
        }
      }
    };

    const connectMcpLiveStream = async () => {
      if (!active || !userId || userId === 'anon' || typeof EventSource === 'undefined') return;
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token || !active) return;

        const streamUrl = getApiUrl(`/api/mcp/live-events?token=${encodeURIComponent(token)}`);
        eventSource = new EventSource(streamUrl);

        eventSource.addEventListener('snapshot', (e) => {
          reconnectDelay = 2000;
          try {
            const data = JSON.parse(e.data);
            if (Array.isArray(data?.jobs)) {
              data.jobs.filter((j) => j.loading || j.status === 'generating').forEach(handleMcpJobEvent);
            }
          } catch {
            // Ignore malformed SSE snapshot payload
          }
        });

        eventSource.addEventListener('mcp_job', (e) => {
          reconnectDelay = 2000;
          try {
            handleMcpJobEvent(JSON.parse(e.data));
          } catch {
            // Ignore malformed SSE job payload
          }
        });

        eventSource.onerror = () => {
          try {
            eventSource?.close();
          } catch {
            // Ignore EventSource close error
          }
          eventSource = null;
          if (!active) return;
          reconnectTimer = window.setTimeout(() => {
            reconnectDelay = Math.min(reconnectDelay * 1.5, 30000);
            connectMcpLiveStream();
          }, reconnectDelay);
        };
      } catch (_) {
        // Non-fatal: fallback polling still keeps gallery synced
      }
    };

    connectMcpLiveStream();

    return () => {
      active = false;
      window.removeEventListener('focus', syncIfVisible);
      document.removeEventListener('visibilitychange', syncIfVisible);
      window.clearInterval(pollInterval);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      try {
        eventSource?.close();
      } catch {
        // Ignore EventSource close error on unmount
      }
    };
  }, [userId]);

  // Lightbox
  // Lightbox
  const [lightboxItem, setLightboxItem] = useState(null);
  const [showInpaint, setShowInpaint] = useState(false);
  const [showStoryboard, setShowStoryboard] = useState(false);
  const [upscalingItems, setUpscalingItems] = useState({});




  const cinemaCtxRef = useRef({});
  const actionsRef = useRef(null);
  if (!actionsRef.current) {
    actionsRef.current = {
      ...createCinemaGalleryActions(cinemaCtxRef),
      ...createCinemaRefBoardActions(cinemaCtxRef),
      ...createCinemaPromptAndExtensionActions(cinemaCtxRef),
      ...createCinemaMainGenerator(cinemaCtxRef),
    };
  }
  const {
    handleInpaintDone, handleUpscale, handleGenerateAnglesGrid, handleDownload,
    handleDeleteItem, handleSetFirstFrame, handleSetLastFrame,
    pollSeedanceTask, pollKlingTask, handleClearGallery,
    addRefItem, removeRefItem, handleSaveRefBoard, handleCancelRefBoard,
    getTaggedRefItems, handleRemoveTag, selectMention, compressImage,
    handleRefUpload, processPendingRefUpload, handleSeedanceRefUpload,
    handleRemoveSeedanceRef, handleClearRef, handleFileUpload,
    getCompiledPrompt: getGenericCompiledPrompt, getCompiledPayload: getGenericCompiledPayload, handleCopyText,
    handleExtendVideo, handleExtensionGenerate, handleOmniEditGenerate,
    handleGenerate,
  } = actionsRef.current;

  // ── REFERENCE BOARD STATE & PERSISTENCE ────────────────────────────────────
  const defaultRefBoard = { characters: [], locations: [], wardrobes: [], props: [], moods: [], ref_images: [], ref_videos: [], ref_audios: [] };
  const loadRefBoard = (m) => {
    try {
      const saved = localStorage.getItem(`refBoard_${m}`)
      return saved ? { ...defaultRefBoard, ...JSON.parse(saved) } : { ...defaultRefBoard }
    } catch (e) {
      console.error(`Failed to load refBoard for ${m}:`, e)
      return { ...defaultRefBoard }
    }
  }

  const [videoRefBoard, setVideoRefBoard] = useState(() => loadRefBoard('video'))
  const [stagedRefBoard, setStagedRefBoard] = useState({ ...defaultRefBoard })

  // Active board based on mode
  const refBoard = videoRefBoard
  const setRefBoard = setVideoRefBoard

  const [showRefBoard, setShowRefBoard] = useState(false)

  // Auto-close template/reference board when Studio side panel opens, and vice-versa
  useEffect(() => {
    if (showSidePanel) {
      setShowRefBoard(false);
    }
  }, [showSidePanel]);

  useEffect(() => {
    if (showRefBoard) {
      setShowSidePanel(false);
    }
  }, [showRefBoard]);
  const [showLibPicker, setShowLibPicker] = useState(false)
  const [libPickerTarget, setLibPickerTarget] = useState(null)
  const refUploadInputRef = useRef(null)
  const [activeRefUploadCategory, setActiveRefUploadCategory] = useState(null)
  const [pendingRefUpload, setPendingRefUpload] = useState(null);
  const [isUploadingRef, setIsUploadingRef] = useState(false)

  // Autocomplete mentions query states
  const [mentionSearch, setMentionSearch] = useState(null)
  const [mentionField, setMentionField] = useState('promptText')
  const [mentionCursorPos, setMentionCursorPos] = useState(0)

  // Sync stagedRefBoard to videoRefBoard when it loads
  useEffect(() => {
    setStagedRefBoard(videoRefBoard);
  }, [videoRefBoard]);

  // Seedance-specific reference media (separate from @mention system)
  const seedanceRefs = useMemo(() => {
    const images = (refBoard.ref_images || []).concat(stagedRefBoard.ref_images || []);
    const videos = (refBoard.ref_videos || []).concat(stagedRefBoard.ref_videos || []);
    const audios = (refBoard.ref_audios || []).concat(stagedRefBoard.ref_audios || []);
    return {
      ref_images: images,
      ref_videos: videos,
      ref_audios: audios,
    };
  }, [refBoard, stagedRefBoard]);

  // Active Reference Board items count (strictly references staged on the board, excluding autocomplete history items)
  const refBoardItems = useMemo(() => {
    const chars = refBoard.characters || [];
    const locs = refBoard.locations || [];
    const wards = refBoard.wardrobes || [];
    const props = refBoard.props || [];
    const moods = refBoard.moods || [];
    const imgs = refBoard.ref_images || [];
    const vids = refBoard.ref_videos || [];
    const auds = refBoard.ref_audios || [];
    return [...chars, ...locs, ...wards, ...props, ...moods, ...imgs, ...vids, ...auds];
  }, [refBoard]);

  // Flat list of all refBoard items, Seedance slots, and recent History assets for @mention autocomplete
  const allRefItems = useMemo(() => {
    const IdMap = window.Map;
    const mergedBoard = {
      characters: [...new IdMap([...(refBoard.characters || []), ...(stagedRefBoard.characters || [])].map(i => [i.id, i])).values()],
      locations:  [...new IdMap([...(refBoard.locations || []),  ...(stagedRefBoard.locations || []) ].map(i => [i.id, i])).values()],
      wardrobes:  [...new IdMap([...(refBoard.wardrobes || []),  ...(stagedRefBoard.wardrobes || []) ].map(i => [i.id, i])).values()],
      props:      [...new IdMap([...(refBoard.props || []),      ...(stagedRefBoard.props || [])     ].map(i => [i.id, i])).values()],
      moods:      [...new IdMap([...(refBoard.moods || []),      ...(stagedRefBoard.moods || [])     ].map(i => [i.id, i])).values()],
      ref_images: [...new IdMap([...(refBoard.ref_images || []), ...(stagedRefBoard.ref_images || [])].map(i => [i.id, i])).values()],
      ref_videos: [...new IdMap([...(refBoard.ref_videos || []), ...(stagedRefBoard.ref_videos || [])].map(i => [i.id, i])).values()],
      ref_audios: [...new IdMap([...(refBoard.ref_audios || []), ...(stagedRefBoard.ref_audios || [])].map(i => [i.id, i])).values()],
    };

    const seedanceSlots = [
      ...(firstFramePreview ? [{ id: 'slot_first_frame', name: 'first_frame', category: 'Start Frame', imageUrl: firstFramePreview, isKeyframe: true }] : []),
      ...(lastFramePreview ? [{ id: 'slot_last_frame', name: 'last_frame', category: 'End Frame', imageUrl: lastFramePreview, isKeyframe: true }] : []),
      ...(seedanceRefs.ref_images || []).map((img, idx) => img ? { id: `slot_img_${idx}`, name: `image${idx + 1}`, category: `Image ${idx + 1}`, imageUrl: img } : null).filter(Boolean),
      ...(omniMultiImages || []).map((img, idx) => img ? { id: `slot_omni_multi_img_${idx}`, name: `image${idx + 1}`, category: `Image ${idx + 1}`, imageUrl: img } : null).filter(Boolean),
      ...(seedanceRefs.ref_videos || []).map((vid, idx) => vid ? { id: `slot_vid_${idx}`, name: `video${idx + 1}`, category: `Video ${idx + 1}`, isVideo: true, imageUrl: vid } : null).filter(Boolean),
      ...(omniMultiVideos || []).map((vid, idx) => vid ? { id: `slot_omni_multi_vid_${idx}`, name: `video${idx + 1}`, category: `Video ${idx + 1}`, isVideo: true, imageUrl: vid } : null).filter(Boolean),
      ...(seedanceRefs.ref_audios || []).map((aud, idx) => aud ? { id: `slot_aud_${idx}`, name: `audio${idx + 1}`, category: `Audio ${idx + 1}`, isAudio: true, imageUrl: aud } : null).filter(Boolean),
    ];

    return [
      ...seedanceSlots,
      ...mergedBoard.characters.map(i => ({ ...i, category: 'character', prefix: 'char' })),
      ...mergedBoard.locations.map(i => ({ ...i, category: 'location', prefix: 'loc' })),
      ...mergedBoard.wardrobes.map(i => ({ ...i, category: 'wardrobe', prefix: 'ward' })),
      ...mergedBoard.props.map(i => ({ ...i, category: 'prop', prefix: 'prop' })),
      ...mergedBoard.moods.map(i => ({ ...i, category: 'mood', prefix: 'mood' })),
      ...(mergedBoard.ref_images || []).map((i, idx) => ({ ...i, name: i.name || `img${idx + 1}`, category: 'ref_images', prefix: 'img' })),
      ...(mergedBoard.ref_videos || []).map((i, idx) => ({ ...i, name: i.name || `vid${idx + 1}`, category: 'ref_videos', prefix: 'vid' })),
      ...(mergedBoard.ref_audios || []).map((i, idx) => ({ ...i, name: i.name || `aud${idx + 1}`, category: 'ref_audios', prefix: 'aud' }))
    ];
  }, [refBoard, stagedRefBoard, firstFramePreview, lastFramePreview, seedanceRefs, omniMultiImages, omniMultiVideos]);


  const promptDebounceRef = useRef(null);

  const activeEngineRef = useRef(activeEngine);
  useEffect(() => { activeEngineRef.current = activeEngine; }, [activeEngine]);

  const handleTextChange = useCallback((e, immediate = false) => {
    const val = e.target?.value ?? '';
    const cursor = e.target?.selectionStart || 0;

    // Fast inline mention detection (only update state if search query changed)
    if (activeEngineRef.current === 'kling/v3-turbo-image-to-video') {
      setMentionSearch(prev => (prev !== null ? null : prev));
    } else {
      const match = val.slice(0, cursor).match(/@([\w_<>]*)$/);
      if (match) {
        const query = match[1].toLowerCase();
        setMentionSearch(prev => (prev !== query ? query : prev));
        setMentionCursorPos(cursor);
        setMentionField('promptText');
      } else {
        setMentionSearch(prev => (prev !== null ? null : prev));
      }
    }

    // Instant presence tracking for zero-latency Generate button activation
    const hasText = Boolean(val.trim());
    setHasDraftText(prev => (prev !== hasText ? hasText : prev));

    if (promptDebounceRef.current) clearTimeout(promptDebounceRef.current);

    if (immediate) {
      React.startTransition(() => {
        setPromptText(val);
        setOmniPromptText(val);
      });
      return;
    }

    // Smoothly debounce parent studio state updates by 600ms with startTransition (zero typing lag)
    promptDebounceRef.current = setTimeout(() => {
      React.startTransition(() => {
        setPromptText(val);
        setOmniPromptText(val);
      });
    }, 600);
  }, []);


  // Debounced gallery persistence — avoids blocking the main thread on every gallery update
  useEffect(() => {
    if (!galleryLSKey) return;
    const timer = setTimeout(() => {
      try {
        // Only persist non-loading, non-blob items to keep localStorage lean
        const persistable = gallery.filter(item => !item.loading && item.url && !item.url.startsWith('blob:'));
        localStorage.setItem(galleryLSKey, JSON.stringify(persistable));
      } catch (_) { /* ignore localStorage quota issues */ }
    }, 800);
    return () => clearTimeout(timer);
  }, [gallery, galleryLSKey]);

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const getRequiredCredits = (engineId, opts = {}) => {
    if (isVivixVideoModel(engineId)) {
      const film = getFilmSettings({ ...filmSettings, ...opts });
      return filmCredits(film.resolution, film.duration);
    }
    const storeRemixEngine = typeof useAppStore !== 'undefined' ? useAppStore.getState?.().remixEngine : null;
    // HappyWan Standard / Prime are priced dynamically by the server (provider rate × duration
    // margin tier × fixed USD→INR × credit value) — never by a table in the browser. We reuse the
    // last authoritative quote for the exact same shot when the Studio has one; otherwise we
    // return 0, which means "unknown, let the server decide" rather than a stale flat rate that
    // would either under-gate the Generate button or block a valid long render.
    if (isHappyWanVideoModel(engineId)) {
      const happy = getHappyWanSettings({
        duration: opts.duration !== undefined ? opts.duration : duration,
        resolution: opts.resolution || resolution,
      });
      const cached = getCachedHappyWanCredits(engineId, happy.resolution, happy.duration);
      if (cached > 0) return cached;
      return calculateEngineCredits(engineId, {
        duration: happy.duration,
        resolution: happy.resolution,
        magi2Videos: opts.video_urls || opts.videos || [],
        inputVideoDuration: opts.inputVideoDuration,
      });
    }
    return calculateEngineCredits(engineId, {
      duration: opts.duration !== undefined ? opts.duration : duration,
      resolution: opts.resolution || resolution,
      generateAudio: opts.generateAudio !== undefined ? opts.generateAudio : generateAudio,
      activeTab: isCinemaVideoEngine(engineId) ? 'video' : activeTab,
      // Magic 2 / HappyWan both bill through the `magi-2` panel tab; MAYA bills via filmCredits above.
      panelTab: isCinemaVideoEngine(engineId) && !isVivixVideoModel(engineId)
        ? 'magi-2'
        : (panelTab === 'magi-2' ? undefined : panelTab),
      transitionSubTab: opts.transitionSubTab || 'sequence',
      remixEngine: opts.remixEngine || storeRemixEngine || 'omni',
      motionMode,
      motionRefVideoDuration,
      extensionSourceVideo,
      extensionDuration,
      seedanceSubModel: opts.seedanceSubModel || 'seedance-fast',
      ...opts
    });
  };

  const activeJobsCount = useMemo(() => gallery.filter(i => i && i.status !== 'failed' && i.status !== 'error' && i.status !== 'completed' && (i.status === 'generating' || i.status === 'loading' || i.status === 'polling' || i.loading === true)).length, [gallery]);
  const maxConcurrent = useMemo(() => {
    const tier = (userProfile?.tier || 'FREE').toUpperCase();
    if (userProfile?.role === 'admin' || userProfile?.email === 'premspaw@gmail.com' || tier === 'ADMIN_ENTERPRISE') return 16;
    if (tier === 'ENTERPRISE' || tier === 'AGENCY') return 8;
    if (tier === 'DIRECTOR') return 4;
    if (tier === 'INFLUENCER' || tier === 'STUDIO' || tier === 'PRO') return 3;
    if (tier === 'CREATOR') return 2;
    return 1;
  }, [userProfile?.tier, userProfile?.role, userProfile?.email]);

  const isMaxConcurrentReached = activeJobsCount >= maxConcurrent;
  const isBusy = isSubmitting || isMaxConcurrentReached;
  const isCinemaPrompt = activeTab === 'video' && isCinemaVideoEngine(activeEngine);
  const requiredCredits = getRequiredCredits(activeEngine) * (isCinemaPrompt ? 1 : variationCount);

  // Evaluate active prompt and inputs across all video engines (Seedance 2.0, Seedance Fast, Veo 3.1, Omni)
  const activePromptText = (promptText || omniPromptText || '').trim();
  const getCompiledPrompt = () => isCinemaPrompt
    ? applyCinemaAudioPreferences((textareaRef.current?.value ?? promptText ?? '').trim(), { generateAudio, generateMusic })
    : getGenericCompiledPrompt();
  const getCompiledPayload = () => {
    if (!isCinemaPrompt) return getGenericCompiledPayload();
    const settings = isMuseVideoModel(activeEngine)
      ? { ...getMuseSettings({ duration, aspectRatio }), generateAudio, generateMusic }
      : isVivixVideoModel(activeEngine)
        ? { ...getFilmSettings(filmSettings), generateAudio, generateMusic }
        : { duration, resolution: resolution === '1080p' ? '1080p' : '720p', aspectRatio, generateAudio, generateMusic };
    const { path, body } = buildCinemaVideoRequest(activeEngine, getCompiledPrompt(), {
      ...settings, sceneId: 'generated-at-submit', projectId: activeProjectId === 'all' ? 'default' : activeProjectId || 'default',
    });
    return { method: 'POST', endpoint: path, body };
  };
  const activeFirstFramePreview = omniFirstFramePreview || firstFramePreview || (omniRefPreviews && omniRefPreviews.find(Boolean));

  // Memoize so getTaggedRefItems regex only runs when activePromptText actually changes
  const taggedItems = useMemo(() => getTaggedRefItems(activePromptText), [activePromptText, allRefItems]); // eslint-disable-line react-hooks/exhaustive-deps
  const taggedItemsCount = taggedItems.length;
  const hasRefBoardMedia = Boolean(
    seedanceRefs?.ref_images?.length > 0 || 
    seedanceRefs?.ref_videos?.length > 0 || 
    seedanceRefs?.ref_audios?.length > 0 ||
    omniRefVideoPreview ||
    (omniRefPreviews && omniRefPreviews.some(Boolean)) ||
    (omniMultiImages && omniMultiImages.some(Boolean)) ||
    (omniMultiVideos && omniMultiVideos.some(Boolean))
  );

  const hasText = Boolean(activePromptText || hasDraftText || textareaRef?.current?.value?.trim());
  const hasInput = hasText || (!isCinemaPrompt && Boolean(activeFirstFramePreview || taggedItemsCount > 0 || hasRefBoardMedia));
  const canGenerate = hasInput && userCredits >= requiredCredits && !isMaxConcurrentReached;

  const triggerRefund = async (reason) => {
    try {
      await refundShorts(userId, requiredCredits, reason);
      refreshShorts();
    } catch (refundErr) {
      console.error("Refund failed:", refundErr);
    }
  };

  // Note: textarea auto-resize is handled inside FastPromptInput — no duplicate effect needed here

  /* ─── UPLOAD ─────────────────────────────────────────────── */

  cinemaCtxRef.current = {
    filmSettings,
    recordCinemaJob,
    userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, generateMusic, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
  };

  // Flat list of gallery items with newest and loading items guaranteed at index 0 (top-left corner)
  const displayGalleryItems = useMemo(() => {
    const renderItems = [...filteredGallery];

    // Guaranteed top-left ordering: loaders first, then newest timestamp first
    renderItems.sort((a, b) => {
      if ((a.loading || a.isLoader) && !(b.loading || b.isLoader)) return -1;
      if (!(a.loading || a.isLoader) && (b.loading || b.isLoader)) return 1;
      const tsA = typeof a.ts === 'number' ? a.ts : (a.ts ? new Date(a.ts).getTime() : 0) || 0;
      const tsB = typeof b.ts === 'number' ? b.ts : (b.ts ? new Date(b.ts).getTime() : 0) || 0;
      return tsB - tsA;
    });

    return renderItems;
  }, [filteredGallery]);


  /* ─── RENDER ─────────────────────────────────────────────── */
  return {
    activeEngine,
    activeEngineRef,
    activeFirstFramePreview,
    activeJobsCount,
    activeProjectId,
    activePromptText,
    activeRefUploadCategory,
    activeTab,
    addRefItem,
    allRefItems,
    angle,
    aspectRatio,
    backgroundSource,
    camera,
    cameraMovement,
    canGenerate,
    cinemaEngine,
    cinemaJobs,
    characterOrientation,
    compressImage,
    copiedPayload,
    copiedPrompt,
    defaultRefBoard,
    displayGalleryItems,
    duration,
    errorMsg,
    extensionDuration,
    extensionPrompt,
    extensionSourceVideo,
    fileInputRef,
    filteredGallery,
    firstFrameImage,
    firstFramePreview,
    filmSettings,
    gallery,
    galleryContainerRef,
    galleryLSKey,
    generateAudio,
    generateMusic,
    getCompiledPayload,
    getCompiledPrompt,
    getRequiredCredits,
    getTaggedRefItems,
    handleCameraChange,
    handleCancelRefBoard,
    handleClearGallery,
    handleClearRef,
    handleCopyText,
    handleDeleteItem,
    handleDownload,
    handleExtendVideo,
    handleExtensionGenerate,
    handleFileUpload,
    handleGenerate,
    handleGenerateAnglesGrid,
    handleInpaintDone,
    handleOmniEditGenerate,
    handleRefUpload,
    handleRemoveSeedanceRef,
    handleRemoveTag,
    handleSaveRefBoard,
    handleSeedanceRefUpload,
    handleSetFirstFrame,
    handleSetLastFrame,
    handleTextChange,
    handleUpscale,
    hasDraftText,
    hasInput,
    hasRefBoardMedia,
    imageStyle,
    isBusy,
    isConsumerCam,
    isExtendedRefBoard,
    isMaxConcurrentReached,
    isOmni,
    isSeed,
    isSubmitting,
    isSubmittingRef,
    isUploading,
    isUploadingRef,
    lastFrameImage,
    lastFramePreview,
    lens,
    lensModel,
    libPickerTarget,
    lightboxItem,
    loadRefBoard,
    localExtensionSourceVideo,
    maxConcurrent,
    mentionCursorPos,
    mentionField,
    mentionSearch,
    motionMode,
    motionRefVideo,
    motionRefVideoDuration,
    motionRefVideoPreview,
    motionSubjectImage,
    motionSubjectPreview,
    newProjectName,
    omniFirstFrameImage,
    omniFirstFramePreview,
    omniLastFrameImage,
    omniLastFramePreview,
    omniMultiImages,
    omniMultiVideos,
    omniPromptText,
    omniRefImages,
    omniRefPreviews,
    omniRefVideoDuration,
    omniRefVideoPreview,
    omniTask,
    panelTab,
    pendingRefUpload,
    pollKlingTask,
    pollMsg,
    pollSeedanceTask,
    processPendingRefUpload,
    projectAssets,
    projects,
    promptDebounceRef,
    promptText,
    refBoard,
    refBoardItems,
    refUploadInputRef,
    refreshShorts,
    refundShorts,
    removeRefItem,
    requiredCredits,
    resolution,
    seedanceRefs,
    selectMention,
    setActiveEngine,
    setActiveProjectId,
    setActiveRefUploadCategory,
    setActiveTab,
    setAngle,
    setAspectRatio,
    setBackgroundSource,
    setCamera,
    setCameraMovement,
    setCharacterOrientation,
    setCopiedPayload,
    setCopiedPrompt,
    setDuration,
    setErrorMsg,
    setExtensionDuration,
    setExtensionPrompt,
    setExtensionSourceVideo,
    setFirstFrameImage,
    setFirstFramePreview,
    setFilmSettings,
    setGallery,
    setGenerateAudio,
    setGenerateMusic,
    setHasDraftText,
    setImageStyle,
    setIsSubmitting,
    setIsUploading,
    setIsUploadingRef,
    setLastFrameImage,
    setLastFramePreview,
    setLens,
    setLensModel,
    setLibPickerTarget,
    setLightboxItem,
    setLocalExtensionSourceVideo,
    setMentionCursorPos,
    setMentionField,
    setMentionSearch,
    setMotionMode,
    setMotionRefVideo,
    setMotionRefVideoDuration,
    setMotionRefVideoPreview,
    setMotionSubjectImage,
    setMotionSubjectPreview,
    setNewProjectName,
    setOmniFirstFrameImage,
    setOmniFirstFramePreview,
    setOmniLastFrameImage,
    setOmniLastFramePreview,
    setOmniMultiImages,
    setOmniMultiVideos,
    setOmniPromptText,
    setOmniRefImages,
    setOmniRefPreviews,
    setOmniRefVideoDuration,
    setOmniRefVideoPreview,
    setOmniTask,
    setPanelTab,
    setPendingRefUpload,
    setPollMsg,
    setProjects,
    setPromptText,
    setRefBoard,
    setResolution,
    setSettingsOpen,
    setShowAnglesModal,
    selectCinemaEngine,
    setStudioVideoEngine,
    setShowInpaint,
    setShowLibPicker,
    setShowNewProjectModal,
    setShowPayloadModal,
    setShowProjectDropdown,
    setShowRefBoard,
    setShowSidePanel,
    setShowStoryboard,
    setStagedRefBoard,
    setStatus,
    setUploadTarget,
    setUploadTargetState,
    setUpscalingItems,
    setUseCameraSettings,
    setVariationCount,
    setVideoRefBoard,
    settingsOpen,
    showAnglesModal,
    showInpaint,
    showLibPicker,
    showNewProjectModal,
    showPayloadModal,
    showProjectDropdown,
    showRefBoard,
    showSidePanel,
    showStoryboard,
    spendShorts,
    stagedRefBoard,
    status,
    storeExtensionSourceVideo,
    storeSetExtensionSourceVideo,
    taggedItems,
    taggedItemsCount,
    textareaRef,
    triggerRefund,
    uploadTarget,
    uploadTargetRef,
    upscalingItems,
    useCameraSettings,
    userCredits,
    userId,
    userProfile,
    userShorts,
    variationCount,
    videoRefBoard,
  };
}

