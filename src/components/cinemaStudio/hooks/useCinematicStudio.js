import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useShorts } from '../../../hooks/useShorts';
import { SHORTS_COST, calculateEngineCredits, getOmniFlashRatePerSec } from '../../../config/shortsConfig';
import { useAppStore, inferStudioFolder } from '../../../store';
import { supabase } from '../../../lib/supabase';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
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

export function useCinematicStudio() {
  const userProfile = useAppStore(state => state.userProfile);
  const userShorts = useAppStore(state => state.userShorts);
  const userCredits = userShorts ?? 0;
  const userId = userProfile?.id || 'anon';

  const { refresh: refreshShorts } = useShorts() || { refresh: () => {} };
  const spendShorts = useAppStore(state => state.spendShorts);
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
  const [activeEngine, setActiveEngine] = useState(() => {
    const savedEngine = localStorage.getItem('cs_activeEngine');
    if (savedEngine && !savedEngine.startsWith('veo-3.1') && savedEngine !== 'veo3') return savedEngine;
    const tab = localStorage.getItem('cs_activeTab') || 'image';
    return tab === 'image' ? 'nano-banana-2' : 'omni-flash';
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
  const [useCameraSettings, setUseCameraSettings] = useState(() => localStorage.getItem('cs_useCameraSettings') !== 'false');
  const [omniTask, setOmniTask] = useState(() => localStorage.getItem('cs_omniTask') || 'auto');
  const [showSidePanel, setShowSidePanel] = useState(false);
  const [panelTab, setPanelTab] = useState('omni-multi'); // 'omni-multi' | 'seedance' | 'seedance-2.5' | 'transition' | 'remix' | 'motion'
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

    // Remember last selected engine per tab
    if (activeTab === 'image') {
      localStorage.setItem('cs_lastImageEngine', activeEngine);
    } else if (activeTab === 'video') {
      localStorage.setItem('cs_lastVideoEngine', activeEngine);
    }
  }, [
    activeTab, imageStyle, activeEngine, aspectRatio, resolution,
    variationCount, duration, camera, omniTask, lens, angle, lensModel, cameraMovement, generateAudio, useCameraSettings
  ]);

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

  // Adjust resolution & duration options dynamically for Seedance, Veo 3.1 & Omni engines
  useEffect(() => {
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
  }, [activeEngine, resolution, duration]);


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
    return () => {
      active = false;
    };
  }, [userId]);

  // Lightbox
  // Lightbox
  const [lightboxItem, setLightboxItem] = useState(null);
  const [showInpaint, setShowInpaint] = useState(false);
  const [showStoryboard, setShowStoryboard] = useState(false);
  const [upscalingItems, setUpscalingItems] = useState({});



  const handleInpaintDone = (newUrl) => {
    const newItem = {
      id: Date.now(),
      type: 'image',
      url: newUrl,
      prompt: lightboxItem ? `${lightboxItem.prompt} (Brush Edited)` : "Brush Edited Image",
      engine: lightboxItem ? `${lightboxItem.engine} + Edit` : "Inpainted",
      aspect: lightboxItem ? lightboxItem.aspect : "16:9",
      ts: Date.now(),
      projectId: activeProjectId
    };
    
    setGallery(prev => [newItem, ...prev]);
    setLightboxItem(newItem);
    
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Brush Edit Applied! Saved to gallery.", "success");
  };

  const handleUpscale = async (item, e) => {
    if (e) e.stopPropagation();
    
    const showToast = useAppStore.getState().showToast;
    
    setUpscalingItems(prev => ({ ...prev, [item.id]: true }));
    
    try {
      if (item.type === 'video') {
        const durationSec = Math.max(1, Math.round(Number(item.duration) || 5));
        const creditCost = durationSec * (SHORTS_COST.video_upscale_per_second || 5);

        const spendResult = await spendShorts(userId, creditCost, 'video_upscale_1080p');
        if (!spendResult.success) {
          if (spendResult.reason === 'unauthenticated') {
            useAppStore.getState().setShowingAuthModal(true);
          } else if (spendResult.reason === 'insufficient_funds' || userCredits < creditCost) {
            if (showToast) showToast(`Insufficient Shorts! Video upscale requires ${creditCost} Shorts (${durationSec}s).`, "info");
            useAppStore.getState().setActiveTab('pricing');
          } else {
            throw new Error(spendResult.reason || 'Failed to authorize credit deduction.');
          }
          setUpscalingItems(prev => ({ ...prev, [item.id]: false }));
          return;
        }

        const tempId = `upscale_${Date.now()}`;
        const placeholderItem = {
          id: tempId,
          status: 'generating',
          loading: true,
          type: 'video',
          resolution: '1080p',
          prompt: `${item.prompt || 'Cinematic video'} [1080p HD Upscaling]`,
          engine: '1080p HD Upscaler',
          aspect: item.aspect || "16:9",
          duration: durationSec,
          ts: Date.now(),
          projectId: activeProjectId
        };

        // Insert new generating card at top of gallery immediately
        setGallery(prev => [placeholderItem, ...prev]);
        galleryContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

        if (showToast) showToast(`Compiling 1080p HD video in gallery (${durationSec}s · ${creditCost} Shorts)...`, "info");

        const payload = {
          videoUrl: item.url,
          video: item.url,
          duration: durationSec,
          aspectRatio: item.aspect || '16:9',
          resolution: '1080p',
          prompt: item.prompt || 'Cinematic video',
          userId,
          creditReason: 'video_upscale_1080p'
        };

        const resp = await fetch(getApiUrl('/api/video/upscale'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const data = await resp.json();
        if (!resp.ok) {
          setGallery(prev => prev.filter(g => g.id !== tempId));
          throw new Error(data.error || 'Video upscale request failed.');
        }

        const upscaledUrl = data.url || data.videoUrl;
        if (upscaledUrl) {
          const newItem = {
            id: tempId,
            status: 'completed',
            loading: false,
            type: 'video',
            url: upscaledUrl,
            resolution: '1080p',
            quality: '1080p Full HD',
            prompt: `${item.prompt || 'Cinematic video'} (1080p HD Upscaled)`,
            engine: '1080p HD Upscaler',
            aspect: item.aspect || "16:9",
            duration: durationSec,
            ts: Date.now(),
            projectId: activeProjectId
          };

          setGallery(prev => prev.map(g => g.id === tempId ? newItem : g));

          if (showToast) showToast("1080p HD Upscaled video ready in gallery!", "success");
        } else {
          setGallery(prev => prev.filter(g => g.id !== tempId));
          throw new Error("Video upscale API returned no URL.");
        }
      } else {
        const upscaleCost = SHORTS_COST.image_upscale_4k || 13;
        const spendResult = await spendShorts(userId, upscaleCost, 'image_upscale_4k');
        if (!spendResult.success) {
          if (spendResult.reason === 'unauthenticated') {
            useAppStore.getState().setShowingAuthModal(true);
          } else if (spendResult.reason === 'insufficient_funds' || userCredits < upscaleCost) {
            if (showToast) showToast("Insufficient Shorts! Redirecting to pricing...", "info");
            useAppStore.getState().setActiveTab('pricing');
          } else {
            throw new Error(spendResult.reason || 'Failed to authorize credit deduction.');
          }
          setUpscalingItems(prev => ({ ...prev, [item.id]: false }));
          return;
        }

        if (showToast) showToast("Initiating 2K refinement using Nano Banana...", "info");

        const prompt = `REFINE TO 2K: Upscale this image to high resolution. 
STRICT RULE: Maintain 100% pixel-perfect fidelity to the original subject, lighting, and composition. 
DO NOT add new objects or change the scene. Enhance only.
[Semantic Context: ${item.prompt || 'Cinematic portrait'}]`;

        const payload = {
          model: 'gemini-3.1-flash-image', // GA model name (preview name retired)
          prompt,
          aspect_ratio: item.aspect || '16:9',
          quality: '2k',
          imageSize: '2K',
          resolution: '2K',
          referenceImages: [item.url], // Pass URL directly — let backend download to escape browser CORS limitations!
          userId,
          creditReason: 'image_upscale_4k'
        };

        const resp = await fetch(getApiUrl('/api/generate-image'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Upscale request failed.');

        if (data.url) {
          const newItem = {
            id: Date.now(),
            type: 'image',
            url: data.url,
            prompt: `${item.prompt} (Upscaled)`,
            engine: `${item.engine} (2K)`,
            aspect: item.aspect || "16:9",
            ts: Date.now(),
            projectId: activeProjectId
          };

          // Add the new 2K upscaled image to the top of the gallery, preserving the original image
          setGallery(prev => [newItem, ...prev]);

          // Automatically focus the Lightbox Modal on the newly generated 2K upscaled image
          setLightboxItem(newItem);

          if (showToast) showToast("Image successfully upscaled to 2K!", "success");
        } else {
          throw new Error("Upscale API returned no URL.");
        }
      }
    } catch (err) {
      console.error("[Upscale Error]:", err);
      if (showToast) showToast(`Upscale failed: ${err.message}`, "error");
    } finally {
      setUpscalingItems(prev => ({ ...prev, [item.id]: false }));
    }
  };

  const handleGenerateAnglesGrid = async (item) => {
    const showToast = useAppStore.getState().showToast;
    setLightboxItem(null); // Close lightbox
    
    setStatus('generating');
    setPollMsg('Drafting 9-Angle Grid...');
    setErrorMsg('');

    // Instant optimistic gallery placeholder (0ms feedback!)
    const tempId = `temp-angles-${Date.now()}`;
    const tempItem = {
      id: tempId,
      type: 'image',
      loading: true,
      prompt: `9-Angles Contact Sheet: ${item.prompt ? item.prompt.split('.')[0] : 'Subject'}`,
      engine: `${item.engine || 'Nano Banana 2'} (Grid)`,
      aspect: item.aspect || "16:9",
      ts: Date.now(),
      isGrid: true,
      projectId: activeProjectId
    };
    setGallery(prev => [tempItem, ...prev]);
    galleryContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const spendResult = await spendShorts(userId, 5, 'image_grid_multishot');
      if (!spendResult.success) {
        setGallery(prev => prev.filter(i => i.id !== tempId));
        if (spendResult.reason === 'unauthenticated') {
          useAppStore.getState().setShowingAuthModal(true);
        } else if (spendResult.reason === 'insufficient_funds' || userCredits < 5) {
          if (showToast) showToast("Insufficient Shorts for 9-Angle Grid! Redirecting to pricing...", "info");
          useAppStore.getState().setActiveTab('pricing');
        } else {
          throw new Error(spendResult.reason || 'Failed to authorize credit deduction.');
        }
        setStatus('idle');
        return;
      }

      if (showToast) showToast("Drafting 3x3 multi-angle grid...", "info");

      const anglesPrompt = `### 9-FRAME CINEMATIC GRID DIRECTIVE
Create a tight 3x3 contact sheet containing 9 high-end cinematic photographs. 
STRICT RULE: The grid must be a single composite image with no margins, borders, lines, overlays, watermark, text, or labels. Do not print any text, numbers, or labels (such as "PORTRAIT", "WIDE", "FRAME", etc.) on any of the images.

### SUBJECT & ENVIRONMENT CONSISTENCY:
- CHARACTER IDENTITY: The exact same character (same face, features, expression style, and clothing/wardrobe) must be featured in all frames where the character is visible.
- LOCATION & LIGHTING: All 9 frames must represent the exact same location and environmental scene setup, with consistent ambient color grading and lighting matching the provided reference image.

### THE 9 UNIQUE CAMERA SETUPS (VARIED PERSPECTIVES IN THE SAME SCENE):
- Frame 1: A close-up portrait focusing on the subject's face. Macro lens with soft background bokeh.
- Frame 2: A wide-angle shot showing the subject within the full scale of the environment.
- Frame 3: A macro details shot focusing on a texture or fabric of the outfit (no face visible).
- Frame 4: A low-angle dramatic shot looking slightly up at the subject.
- Frame 5: An overhead high-angle drone-style shot looking down at the subject.
- Frame 6: A medium shot from the waist up with natural lighting.
- Frame 7: A dramatic rim-lit near-silhouette shot highlighting the subject's edge profile.
- Frame 8: A first-person POV shot where the subject's hands or perspective is visible.
- Frame 9: A full-body shot showing the subject from head to toe.

### STYLING & NEGATIVE INSTRUCTIONS:
STRICTLY NO labels, text, banners, subtitles, grids, borders, lines, or watermark overlays on the generated image. All 9 panels must merge seamlessly into a single clean borderless grid composite.`;

      const resp = await fetch(getApiUrl('/api/generate-image'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-3.1-flash-image',
          prompt: anglesPrompt,
          negativePrompt: "text, watermark, logo, labels, words, overlays, numbers, subtitles, letters, borders, frames, gridlines, grid lines, dividers, lines, caption, name tags, stamps, text banners, signatures",
          aspectRatio: item.aspect || '16:9',
          size: item.aspect === '9:16' ? '1024x1792' : item.aspect === '1:1' ? '1024x1024' : '1792x1024',
          userId,
          referenceImages: [item.url],
          creditReason: 'image_grid_multishot',
          isGrid: true
        })
      });

      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Angles grid generation failed.');

      if (data.url) {
        const newItem = {
          id: Date.now(),
          type: 'image',
          url: data.url,
          prompt: `Multi-Angle 3x3 Grid: ${item.prompt ? item.prompt.split('.')[0] : 'Subject'}`,
          engine: `${item.engine || 'Nano Banana 2'} (Grid)`,
          aspect: item.aspect || "16:9",
          ts: Date.now(),
          isGrid: true,
          projectId: activeProjectId
        };

        setGallery(prev => [newItem, ...prev.filter(i => i.id !== tempId)]);
        setLightboxItem(newItem); // Open lightbox on the new grid
        if (showToast) showToast("3x3 multi-angle grid generated successfully!", "success");
      } else {
        throw new Error("Grid API returned no URL.");
      }
    } catch (err) {
      console.error("[Angles Grid Error]:", err);
      setGallery(prev => prev.filter(i => i.id !== tempId));
      if (showToast) showToast(`Angles generation failed: ${err.message}`, "error");
    } finally {
      setStatus('idle');
      setPollMsg('');
      refreshShorts();
    }
  };

  const handleDownload = async (url, type, id) => {
    try {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Downloading asset directly to PC...", "info");
      
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `cinema_${id || Date.now()}.${type === 'image' ? 'png' : 'mp4'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
      
      if (showToast) showToast("Download complete!", "success");
    } catch (err) {
      console.error("Direct download failed, falling back to window open:", err);
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.download = `cinema_${id || Date.now()}.${type === 'image' ? 'png' : 'mp4'}`;
      a.click();
    }
  };

  const handleDeleteItem = useCallback((itemId, e) => {
    if (e) e.stopPropagation();
    if (window.confirm("Are you sure you want to delete this generation?")) {
      setGallery(prev => prev.filter(item => item.id !== itemId));
      setLightboxItem(curr => (curr && curr.id === itemId ? null : curr));
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Item deleted from gallery.", "info");
    }
  }, []);

  const handleSetFirstFrame = useCallback((url) => {
    setFirstFrameImage(url);
    setFirstFramePreview(url);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Set as Reference Style Guided Image!", "success");
  }, [setFirstFrameImage, setFirstFramePreview]);

  const handleSetLastFrame = useCallback((url) => {
    setLastFrameImage(url);
    setLastFramePreview(url);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Set as Last Frame (LF)!", "success");
  }, [setLastFrameImage, setLastFramePreview]);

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

  const addRefItem = (item) => {
    const categoryKey = item.category.endsWith('s') ? item.category : item.category + 's'
    const singleAllowed = ['locations', 'wardrobes', 'moods']
    const updater = (prev) => {
      const currentList = prev[categoryKey] || []
      if (singleAllowed.includes(categoryKey)) {
        return { ...prev, [categoryKey]: [item] }
      }
      return { ...prev, [categoryKey]: [...currentList, item] }
    }
    setStagedRefBoard(updater)
    setRefBoard(prev => {
      const updated = updater(prev)
      localStorage.setItem(`refBoard_video`, JSON.stringify(updated))
      return updated
    })
  }

  const removeRefItem = (id) => {
    setStagedRefBoard(prev => {
      const updated = {}
      for (const [key, arr] of Object.entries(prev)) { updated[key] = arr.filter(i => i.id !== id) }
      return updated
    })
  }

  const handleSaveRefBoard = () => {
    setRefBoard(stagedRefBoard)
    localStorage.setItem(`refBoard_video`, JSON.stringify(stagedRefBoard))
    setShowRefBoard(false)
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Reference Board Saved", "success");
  }

  const handleCancelRefBoard = () => {
    setShowRefBoard(false)
  }

  const getTaggedRefItems = (text) => {
    if (!text) return [];
    const mentions = ((text || '').match(/@([\w]+)/g) || []).map(m => m.slice(1).toLowerCase());
    if (mentions.length === 0) return [];
    
    // Strict exact tag matching & deduplication — prevents random false positives and duplicate badges
    const seen = new Set();
    const result = [];
    
    for (const item of allRefItems) {
      if (!item) continue;
      const key = item.id || item.imageUrl || item.url;
      if (key && seen.has(key)) continue;

      const rawName = (item.name || '').toLowerCase();
      const cleanUnderscore = rawName.replace(/[\s-]+/g, '_');
      const cleanNoSpace = rawName.replace(/[\s_-]+/g, '');

      const isExactMatch = mentions.some(m => m === cleanUnderscore || m === cleanNoSpace || (item.prefix && m === `${item.prefix}_${cleanNoSpace}`));
      if (isExactMatch) {
        if (key) seen.add(key);
        result.push(item);
      }
    }
    return result;
  };

  const promptDebounceRef = useRef(null);

  const handleRemoveTag = (item) => {
    const rawName = item.name || '';
    const cleanUnderscore = rawName.replace(/[\s-]+/g, '_');
    const cleanNoSpace = rawName.replace(/[\s_-]+/g, '');
    const regex = new RegExp(`@(${cleanUnderscore}|${cleanNoSpace})\\s*`, 'gi');
    if (textareaRef.current) {
      textareaRef.current.value = textareaRef.current.value.replace(regex, '');
    }
    setPromptText(prev => prev.replace(regex, ''));
    setOmniPromptText(prev => prev.replace(regex, ''));
  };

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

  const selectMention = (item) => {
    const tx = textareaRef.current;
    const text = tx ? tx.value : (promptText || '');
    const cursor = mentionCursorPos || (tx ? tx.selectionStart : text.length);
    const before = text.slice(0, cursor).replace(/@[\w_<>]*$/, '');
    const after = text.slice(cursor);
    const cleanName = (item.name || '').startsWith('@') ? item.name.slice(1) : (item.name || '');
    const mentionName = cleanName.replace(/\s+/g, '_');
    const tagText = `@${mentionName} `;
    const newText = `${before}${tagText}${after}`;
    const nextCursor = before.length + tagText.length;
    const savedScrollTop = tx ? tx.scrollTop : 0;

    if (tx) {
      tx.value = newText;
    }
    if (promptDebounceRef.current) clearTimeout(promptDebounceRef.current);
    setPromptText(newText);
    setOmniPromptText(newText);
    setMentionSearch(null);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.value = newText;
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCursor, nextCursor);
        textareaRef.current.scrollTop = savedScrollTop;
      }
    });
  };

  const compressImage = (file, maxWidth = 1024, maxHeight = 1024, quality = 0.8) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          // Convert to jpeg data URL (resizing and compressing)
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrl);
        };
        img.onerror = () => {
          // Fallback to original reader result on error
          resolve(event.target.result);
        };
      };
      reader.onerror = () => {
        resolve('');
      };
    });
  };

  const handleRefUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeRefUploadCategory) return;
    setPendingRefUpload({
      file,
      type: 'board',
      defaultCategory: activeRefUploadCategory,
      previewUrl: URL.createObjectURL(file)
    });
    e.target.value = '';
  };

  const processPendingRefUpload = async (name, category) => {
    if (!pendingRefUpload) return;
    const { file, type } = pendingRefUpload;
    setPendingRefUpload(null);

    setIsUploadingRef(true);
    
    try {
      const isVideo = file.type.startsWith('video/');
      const isAudio = file.type.startsWith('audio/');
      const isImage = file.type.startsWith('image/');
      const assetType = isVideo ? 'video' : isAudio ? 'audio' : 'image';
      const ext = isVideo ? 'mp4' : isAudio ? 'mp3' : 'png';
      
      let base64;
      if (isImage) {
        base64 = await compressImage(file);
      } else {
        base64 = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(file);
        });
      }

      const resp = await fetch(getApiUrl('/api/save-asset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          imageData: base64, 
          type: assetType,
          fileName: `ref_${Date.now()}.${ext}`,
          userId: userId
        })
      });
      if (!resp.ok) {
        let errData = {};
        try { errData = await resp.json(); } catch(e) { /* ignore JSON parsing error */ }
        throw new Error(errData.message || errData.error || `HTTP ${resp.status} - ${resp.statusText}`);
      }
      const data = await resp.json();
      const url = data.url || data.path || base64;
      
      const finalName = (name.trim() || `Ref_${Date.now().toString().slice(-4)}`).replace(/\s+/g, '');
      
      const newItem = {
        id: crypto.randomUUID(),
        name: finalName,
        category: category,
        imageUrl: url
      };
      
      if (type === 'board') {
        addRefItem(newItem);
      } else {
        const singleAllowed = ['locations', 'wardrobes', 'moods'];
        const updater = (prev) => {
          const currentList = prev[category] || [];
          if (singleAllowed.includes(category)) {
            return { ...prev, [category]: [newItem] };
          }
          return { ...prev, [category]: [...currentList, newItem] };
        };
        setStagedRefBoard(updater);
        setRefBoard(prev => {
          const updated = updater(prev);
          localStorage.setItem(`refBoard_video`, JSON.stringify(updated));
          return updated;
        });
        const showToast = useAppStore.getState().showToast;
        if (showToast) showToast(`Added @${finalName} to Library!`, "success");
      }
    } catch (err) {
      console.error("Ref upload failed:", err);
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Upload failed: " + err.message, "error");
    } finally {
      setIsUploadingRef(false);
    }
  };

  // ── SEEDANCE REFERENCE UPLOAD & REMOVE ────────────────────────────
  const handleSeedanceRefUpload = async (fileOrUrl, categoryId, isUrl = false) => {
    if (!fileOrUrl) return;

    // If a URL was passed directly (e.g. from Library picker), skip upload
    if (isUrl) {
      const name = `IMG_${Date.now().toString().slice(-4)}`;
      const newItem = { id: crypto.randomUUID(), name, url: fileOrUrl, imageUrl: fileOrUrl };

      const updater = (prev) => {
        const currentList = prev[categoryId] || [];
        return { ...prev, [categoryId]: [...currentList, newItem] };
      };

      setStagedRefBoard(updater);
      setRefBoard(prev => {
        const updated = updater(prev);
        localStorage.setItem('refBoard_video', JSON.stringify(updated));
        return updated;
      });

      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast('Reference image added from library', 'success');
      return;
    }

    const file = fileOrUrl;
    setIsUploadingRef(true);
    try {
      const isVideoFile = file.type.startsWith('video/');
      const isAudioFile = file.type.startsWith('audio/');
      const isImageFile = file.type.startsWith('image/');
      const assetType = isVideoFile ? 'video' : isAudioFile ? 'audio' : 'image';
      const ext = isVideoFile ? 'mp4' : isAudioFile ? 'mp3' : 'png';

      if (isVideoFile) {
        const videoMeta = await new Promise((resolve) => {
          const v = document.createElement('video');
          v.preload = 'metadata';
          v.onloadedmetadata = () => {
            window.URL.revokeObjectURL(v.src);
            resolve({ width: v.videoWidth, height: v.videoHeight, duration: v.duration || 0 });
          };
          v.onerror = () => resolve(null);
          v.src = URL.createObjectURL(file);
        });
        if (videoMeta && videoMeta.duration > 10.05) {
          throw new Error(`Video reference exceeds 10 seconds (${Math.round(videoMeta.duration * 10) / 10}s detected). Reference videos must be 10 seconds or shorter.`);
        }
        if (videoMeta && (videoMeta.width * videoMeta.height < 409600)) {
          const totalPx = videoMeta.width * videoMeta.height;
          throw new Error(`Video resolution is too low (${videoMeta.width}x${videoMeta.height} = ${totalPx.toLocaleString()} pixels). Seedance 2.0 requires reference videos to be at least 409,600 total pixels (e.g. 640x640 or 854x480).`);
        }
      }

      let base64;
      if (isImageFile) {
        base64 = await compressImage(file);
      } else {
        base64 = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(file);
        });
      }

      const resp = await fetch(getApiUrl('/api/save-asset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData: base64,
          type: assetType,
          fileName: `seedref_${Date.now()}.${ext}`,
          userId: userId
        })
      });

      if (!resp.ok) {
        let errData = {};
        try { errData = await resp.json(); } catch (_) { /* noop */ }
        throw new Error(errData.message || errData.error || `HTTP ${resp.status}`);
      }

      const data = await resp.json();
      const url = data.url || data.path || base64;
      const label = isVideoFile ? 'VID' : isAudioFile ? 'AUD' : 'IMG';
      const name = `${label}_${Date.now().toString().slice(-4)}`;

      const newItem = { id: crypto.randomUUID(), name, url, imageUrl: url };

      const updater = (prev) => {
        const currentList = prev[categoryId] || [];
        return { ...prev, [categoryId]: [...currentList, newItem] };
      };

      setStagedRefBoard(updater);
      setRefBoard(prev => {
        const updated = updater(prev);
        localStorage.setItem('refBoard_video', JSON.stringify(updated));
        return updated;
      });

      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(`Seedance reference added (${label})`, 'success');
    } catch (err) {
      console.error('[Seedance Ref Upload] Failed:', err);
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast('Upload failed: ' + err.message, 'error');
    } finally {
      setIsUploadingRef(false);
    }
  };

  const handleRemoveSeedanceRef = (itemId, categoryId) => {
    const updater = (prev) => ({
      ...prev,
      [categoryId]: (prev[categoryId] || []).filter(i => i.id !== itemId)
    });
    setStagedRefBoard(updater);
    setRefBoard(prev => {
      const updated = updater(prev);
      localStorage.setItem('refBoard_video', JSON.stringify(updated));
      return updated;
    });
  };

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
    const storeRemixEngine = typeof useAppStore !== 'undefined' ? useAppStore.getState?.().remixEngine : null;
    return calculateEngineCredits(engineId, {
      duration: opts.duration !== undefined ? opts.duration : duration,
      resolution: opts.resolution || resolution,
      generateAudio: opts.generateAudio !== undefined ? opts.generateAudio : generateAudio,
      activeTab,
      panelTab,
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
    const tier = (userProfile?.tier || 'CREATOR').toUpperCase();
    if (tier === 'ENTERPRISE') return 16;
    if (tier === 'STUDIO') return 8;
    if (tier === 'PRO' || tier === 'CREATOR') return 4;
    return 2;
  }, [userProfile?.tier]);

  const isMaxConcurrentReached = activeJobsCount >= maxConcurrent;
  const isBusy = isSubmitting || isMaxConcurrentReached;
  const requiredCredits = getRequiredCredits(activeEngine) * variationCount;

  // Evaluate active prompt and inputs across all video engines (Seedance 2.0, Seedance Fast, Veo 3.1, Omni)
  const activePromptText = (promptText || omniPromptText || '').trim();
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

  const hasInput = Boolean(activePromptText || hasDraftText || (textareaRef?.current?.value?.trim()) || activeFirstFramePreview || taggedItemsCount > 0 || hasRefBoardMedia);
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
  const handleClearRef = (target) => {
    if (typeof target === 'number') {
      setOmniRefImages(prev => { const n = [...prev]; n[target] = ''; return n; });
      setOmniRefPreviews(prev => { const n = [...prev]; n[target] = ''; return n; });
      if (target === 0) { setOmniFirstFrameImage(''); setOmniFirstFramePreview(''); }
      if (target === 1) { setOmniLastFrameImage(''); setOmniLastFramePreview(''); }
      return;
    }
    if (panelTab === 'omni' || isOmni) {
      if (target === 'first') {
        setOmniFirstFrameImage('');
        setOmniFirstFramePreview('');
        setOmniRefImages(prev => { const n = [...prev]; n[0] = ''; return n; });
        setOmniRefPreviews(prev => { const n = [...prev]; n[0] = ''; return n; });
      } else if (target === 'last') {
        setOmniLastFrameImage('');
        setOmniLastFramePreview('');
        setOmniRefImages(prev => { const n = [...prev]; n[1] = ''; return n; });
        setOmniRefPreviews(prev => { const n = [...prev]; n[1] = ''; return n; });
      } else if (target === 'third') {
        setOmniRefImages(prev => { const n = [...prev]; n[2] = ''; return n; });
        setOmniRefPreviews(prev => { const n = [...prev]; n[2] = ''; return n; });
      }
    } else {
      if (target === 'first') {
        setFirstFrameImage('');
        setFirstFramePreview('');
      } else if (target === 'last') {
        setLastFrameImage('');
        setLastFramePreview('');
      }
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const curTarget = uploadTargetRef.current || uploadTarget;

    if (curTarget === 'ref_images') {
      // Direct pass to reference board upload for Slot 3 image
      await handleSeedanceRefUpload(file, 'ref_images');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setIsUploading(true);
    setErrorMsg('');

    try {
      const isVideo = file.type.startsWith('video/');
      const isAudio = file.type.startsWith('audio/');
      const isImage = file.type.startsWith('image/');
      const assetType = isVideo ? 'video' : isAudio ? 'audio' : 'image';
      const ext = isVideo ? 'mp4' : isAudio ? 'mp3' : 'png';

      // Create instant lightweight Object URL (0ms latency preview!)
      const instantPreview = URL.createObjectURL(file);

      if (isVideo) {
        const videoDuration = await new Promise((resolve) => {
          const v = document.createElement('video');
          v.preload = 'metadata';
          v.onloadedmetadata = () => {
            window.URL.revokeObjectURL(v.src);
            resolve(v.duration || 0);
          };
          v.onerror = () => resolve(0);
          v.src = URL.createObjectURL(file);
        });
        if (videoDuration > 10.05) {
          const msg = `Video reference must be 10 seconds or shorter (${Math.round(videoDuration * 10) / 10}s detected).`;
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(msg, "error");
          throw new Error(msg);
        }
      }

      if (panelTab === 'omni' || (typeof curTarget === 'string' && curTarget.startsWith('omni_ref_'))) {
        if (typeof curTarget === 'string' && curTarget.startsWith('omni_ref_')) {
          const idx = parseInt(curTarget.split('_')[2], 10);
          if (!isNaN(idx) && idx >= 0 && idx < 5) {
            setOmniRefPreviews(prev => { const n = [...prev]; n[idx] = instantPreview; return n; });
            if (idx === 0) setOmniFirstFramePreview(instantPreview);
            if (idx === 1) setOmniLastFramePreview(instantPreview);
          }
        } else if (curTarget === 'first' || curTarget === 'omniFirst') {
          setOmniFirstFramePreview(instantPreview);
          setOmniRefPreviews(prev => { const n = [...prev]; n[0] = instantPreview; return n; });
        } else {
          setOmniLastFramePreview(instantPreview);
          setOmniRefPreviews(prev => { const n = [...prev]; n[1] = instantPreview; return n; });
        }
      } else {
        if (curTarget === 'first' || curTarget === 'omniFirst' || (curTarget !== 'last' && curTarget !== 'omniLast' && activeTab === 'image')) {
          setFirstFramePreview(instantPreview);
        } else {
          setLastFramePreview(instantPreview);
        }
      }

      // Async compress/read for storage persistence without blocking instant UI preview
      let uploadPayload;
      if (isImage) {
        uploadPayload = await compressImage(file);
      } else {
        uploadPayload = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = (ev) => resolve(ev.target.result);
          reader.readAsDataURL(file);
        });
      }

      const resp = await fetch(getApiUrl('/api/save-asset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          imageData: uploadPayload, 
          type: 'reference_upload',
          fileName: `ref_frame_${Date.now()}.${ext}`,
          userId: userId,
          folder: 'reference'
        })
      });
      
      if (!resp.ok) throw new Error('Failed to save asset via API');
      
      const data = await resp.json();
      const publicUrl = data.url || data.path || uploadPayload;

      if (panelTab === 'omni' || (typeof curTarget === 'string' && curTarget.startsWith('omni_ref_'))) {
        if (typeof curTarget === 'string' && curTarget.startsWith('omni_ref_')) {
          const idx = parseInt(curTarget.split('_')[2], 10);
          if (!isNaN(idx) && idx >= 0 && idx < 5) {
            setOmniRefImages(prev => { const n = [...prev]; n[idx] = publicUrl; return n; });
            if (idx === 0) setOmniFirstFrameImage(publicUrl);
            if (idx === 1) setOmniLastFrameImage(publicUrl);
          }
        } else if (curTarget === 'first' || curTarget === 'omniFirst') {
          setOmniFirstFrameImage(publicUrl);
          setOmniRefImages(prev => { const n = [...prev]; n[0] = publicUrl; return n; });
        } else {
          setOmniLastFrameImage(publicUrl);
          setOmniRefImages(prev => { const n = [...prev]; n[1] = publicUrl; return n; });
        }
      } else {
        if (curTarget === 'first' || curTarget === 'omniFirst' || (curTarget !== 'last' && curTarget !== 'omniLast' && activeTab === 'image')) {
          setFirstFrameImage(publicUrl);
        } else {
          setLastFrameImage(publicUrl);
        }
      }
    } catch (err) {
      console.error('[Cinema Upload]:', err);
      setErrorMsg(`Upload failed: ${err.message}`);
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(`Upload failed: ${err.message}`, "error");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };


  /* ─── SEEDANCE POLL ──────────────────────────────────────── */
  const pollSeedanceTask = async (taskId, activePrompt, activeRatio, engine, tempId = null) => {
    setStatus('polling');
    const engineLabel = (engine.includes('vortex') || engine.includes('wan') || engine.includes('flash-pro'))
      ? 'Flash Pro'
      : (engine.includes('2.5') || engine.includes('2-5'))
      ? 'Seedance 2.5'
      : engine.includes('fast')
      ? 'Seedance Fast'
      : engine.includes('mini')
      ? 'Seedance Mini'
      : 'Seedance 2.0';

    for (let i = 0; i < 300; i++) {
      await new Promise(r => setTimeout(r, 6000));
      const elapsed = (i + 1) * 6;
      setPollMsg(`Rendering video... (${elapsed}s)`);

      try {
        const res = await fetch(getApiUrl(`/api/seedance/status/${taskId}?userId=${userId}&aspectRatio=${activeRatio}&engine=${engine}&projectId=${activeProjectId}`));
        if (!res.ok) {
          console.warn(`[Seedance Poll HTTP ${res.status}] retrying...`);
          continue;
        }
        const json = await res.json();
        const st = json.status;

        if (st === 'completed') {
          const url = json.url || json.videoUrl || json.video_url || json.resultUrl || json.data?.url;
          if (url) {
            const targetProj = (activeProjectId === 'all' || !activeProjectId) ? 'default' : activeProjectId;
            const finishedItem = {
              id: tempId || `cin_${Date.now()}`,
              type: 'video',
              url: url,
              prompt: activePrompt,
              name: activePrompt?.slice(0, 30) || `${engineLabel} Video`,
              engine: engineLabel,
              aspect: activeRatio,
              aspectRatio: activeRatio,
              ts: Date.now(),
              timestamp: Date.now(),
              createdAt: Date.now(),
              status: 'completed',
              folder: 'studio',
              category: 'generation',
              projectId: targetProj
            };

            useAppStore.getState().addUnifiedAsset(finishedItem);

            setGallery(prev => {
              if (tempId && prev.some(item => item.id === tempId)) {
                return prev.map(item => item.id === tempId ? finishedItem : item);
              }
              return [finishedItem, ...prev];
            });

            try {
              useAppStore.getState().addProjectAsset({
                id: finishedItem.id,
                type: 'video',
                category: 'generation',
                url: url,
                prompt: activePrompt,
                name: activePrompt?.slice(0, 30) || `${engineLabel} Video`,
                engine: engineLabel,
                aspect: activeRatio,
                projectId: targetProj
              }, targetProj);
            } catch (_) {
              /* ignore */
            }

            setStatus('idle');
            setPollMsg('');
            refreshShorts();
            return;
          } else {
            if (tempId) {
              setGallery(prev => prev.filter(item => item.id !== tempId));
            }
            setStatus('error');
            setErrorMsg(`${engineLabel} compilation completed but video URL was empty.`);
            setPollMsg('');
            return;
          }
        }

        if (st === 'failed' || st === 'error') {
          if (tempId) {
            setGallery(prev => prev.filter(item => item.id !== tempId));
          }
          setStatus('error');
          const cleanErr = cleanErrorMessage(json.error || json.message || `${engineLabel} generation failed.`, engineLabel);
          setErrorMsg(cleanErr);
          setPollMsg('');
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_video_generation');
          return;
        }
      } catch (pollErr) {
        console.warn('[Seedance Poll Error]:', pollErr.message);
        continue;
      }
    }
    // After 30 minutes, don't delete or fail - the autonomous server worker will persist it
    setStatus('idle');
    setPollMsg('');
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast(`${engineLabel} is rendering on cloud GPU. It will automatically populate in your gallery upon completion.`, "info");
  };

  const pollKlingTask = async (taskId, activePrompt, activeRatio, engine, tempId = null) => {
    setStatus('polling');
    const engineLabel = engine === 'kling-motion' ? 'Kling Motion Control' : 'Kling V3 Turbo';

    for (let i = 0; i < 120; i++) {
      await new Promise(r => setTimeout(r, 6000));
      const elapsed = (i + 1) * 6;
      setPollMsg(`Rendering video... (${elapsed}s)`);

      try {
        const res = await fetch(getApiUrl(`/api/kling/status/${taskId}?userId=${userId}&aspectRatio=${activeRatio}`));
        if (!res.ok) {
          console.warn(`[Kling Poll HTTP ${res.status}] retrying...`);
          continue;
        }
        const json = await res.json();
        const st = json.status;

        if (st === 'completed') {
          const url = json.url || json.videoUrl;
          if (url) {
            const targetProj = (activeProjectId === 'all' || !activeProjectId) ? 'default' : activeProjectId;
            const finishedItem = {
              id: tempId || Date.now(),
              type: 'video',
              url: url,
              prompt: activePrompt,
              engine: engineLabel,
              aspect: activeRatio,
              ts: Date.now(),
              projectId: targetProj
            };

            setGallery(prev => {
              if (tempId && prev.some(item => item.id === tempId)) {
                return prev.map(item => item.id === tempId ? finishedItem : item);
              }
              return [finishedItem, ...prev];
            });

            try {
              useAppStore.getState().addProjectAsset({
                id: finishedItem.id,
                type: 'video',
                category: 'generation',
                url: url,
                prompt: activePrompt,
                name: activePrompt?.slice(0, 30) || 'Cinema Video',
                engine: engineLabel,
                aspect: activeRatio,
                projectId: targetProj
              }, targetProj);
            } catch (_) {
              /* ignore */
            }

            setStatus('idle');
            setPollMsg('');
            refreshShorts();
            return;
          } else {
            if (tempId) {
              setGallery(prev => prev.filter(item => item.id !== tempId));
            }
            setStatus('error');
            setErrorMsg(`${engineLabel} compilation completed but video URL was empty.`);
            setPollMsg('');
            return;
          }
        }

        if (st === 'failed' || st === 'error') {
          if (tempId) {
            setGallery(prev => prev.filter(item => item.id !== tempId));
          }
          setStatus('error');
          const cleanErr = cleanErrorMessage(json.error || json.message || `${engineLabel} generation failed.`, engineLabel);
          setErrorMsg(cleanErr);
          setPollMsg('');
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_video_generation');
          return;
        }
      } catch (pollErr) {
        console.warn('[Kling Poll Error]:', pollErr.message);
        continue;
      }
    }
    if (tempId) {
      setGallery(prev => prev.filter(item => item.id !== tempId));
    }
    setStatus('error');
    const timeoutMsg = `${engineLabel} compilation timed out.`;
    setErrorMsg(timeoutMsg);
    setPollMsg('');
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast(timeoutMsg, "error");
    await triggerRefund('cinematic_video_generation');
  };

  const getCompiledPrompt = () => {
    const isOmniEngine = activeEngine === 'omni' || activeEngine === 'omni-flash' || activeEngine === 'omni-flash-1.2' || activeEngine === 'omni-flash-1.1' || activeEngine === 'gemini-omni-1.2-flash' || activeEngine === 'gemini-omni-1.2-flash-preview' || activeEngine === 'gemini-omni-1.1-flash' || activeEngine === 'gemini-omni-1.1-flash-preview';
    const domVal = textareaRef?.current?.value;
    let basePrompt = (domVal !== undefined && domVal !== '') ? domVal.trim() : (isOmniEngine ? omniPromptText.trim() : promptText.trim());
    const firstPreview = isOmniEngine ? omniFirstFramePreview : firstFramePreview;
    
    if (!useCameraSettings) {
      return basePrompt;
    }

    if (!basePrompt && firstPreview) {
      const selectedAngle = CAMERA_ANGLES.find(a => a.id === angle);
      const angleLabel = selectedAngle ? selectedAngle.label : 'selected';
      basePrompt = `Change the reference image to ${angleLabel} camera angle, only angle need to change, rest all the same.`;
    }
    if (!basePrompt) return '';

    // Identify all active reference tags using getTaggedRefItems
    const taggedItems = getTaggedRefItems(basePrompt);
    let compiledPrompt = basePrompt;
    
    // Append Selected Camera Movement naturally to the main video generation prompt (only for video)
    if (activeTab === 'video' && cameraMovement && cameraMovement !== 'none') {
      const selectedMove = CAMERA_MOVEMENTS.find(m => m.value === cameraMovement);
      if (selectedMove) {
        compiledPrompt = `${compiledPrompt}. Camera Movement: ${selectedMove.label} (${selectedMove.desc}).`;
      }
    }

    // Append selected Perspective/Angle
    const selectedAngle = CAMERA_ANGLES.find(a => a.id === angle);
    if (selectedAngle) {
      if (activeTab === 'image') {
        compiledPrompt = `${compiledPrompt}. Perspective: ${selectedAngle.label} framing.`;
      } else {
        const spatialDirective = ANGLE_NARRATIVES[angle] || '';
        compiledPrompt = `${compiledPrompt}. Perspective: ${selectedAngle.label} framing${spatialDirective ? ', ' + spatialDirective : ''}.`;
      }
    }

    // Append Camera System & Lens Glass Model / Custom Consumer Prompts
    const selectedCam = CAMERA_MODELS.find(c => c.id === camera);
    const selectedGlass = LENS_MODELS.find(l => l.id === lensModel) || LENS_MODELS[0];
    if (selectedCam) {
      if (isConsumerCam) {
        let consumerPrompt = '';
        if (camera === 'iphone') {
          if (activeTab === 'image' && imageStyle === 'photorealistic') {
            consumerPrompt = 'raw shot on iPhone, 100% natural mobile camera photography, everyday natural lighting, ultra-realistic details with natural skin texture, visible open pores and fine skin details, raw ultra realistic, normal camera photography style, no cinematic lighting, no cinematic effects';
          } else {
            consumerPrompt = 'raw shot on iPhone, raw candid mobile photography, captured on iPhone 15 Pro, ultra-realistic details, everyday natural lighting, mobile camera look, raw ultra realistic';
          }
        } else if (camera === 'gopro') {
          consumerPrompt = 'GoPro footage, raw wide-angle GoPro action camera footage, high distortion fisheye view, action-cam POV aesthetic, raw ultra realistic';
        } else if (camera === 'vhs') {
          consumerPrompt = 'vintage VHS camcorder footage, raw lo-fi magnetic tape VHS home video, retro camcorder aesthetic, nostalgic scanlines, chromatic aberration, raw ultra realistic retro footage';
        } else if (camera === 'disposable') {
          consumerPrompt = 'raw shot on disposable camera, vintage flash snapshot look, plastic lens distortion, chromatic aberration, high noise, raw ultra realistic snapshot';
        }
        compiledPrompt = `${compiledPrompt}. Captured on ${selectedCam.label}. Aesthetic: ${consumerPrompt}.`;
      } else {
        const glassDesc = selectedGlass ? `, equipped with ${selectedGlass.label} glass optics (${selectedGlass.aesthetic})` : '';
        if (activeTab === 'image') {
          compiledPrompt = `${compiledPrompt}. Captured on ${selectedCam.label}${glassDesc} using a ${lens} focal length for maximum photographic fidelity.`;
        } else {
          let lensDesc = `using a ${lens} focal length`;
          compiledPrompt = `${compiledPrompt}. Captured on ${selectedCam.label}${glassDesc} ${lensDesc} for maximum photographic fidelity.`;
        }
      }
    }

    // Append starting and ending frame guidance instructions naturally (for video)
    if (activeTab === 'video') {
      const primaryImg = isOmniEngine ? omniFirstFrameImage : firstFrameImage;
      const secondaryImg = isOmniEngine ? omniLastFrameImage : lastFrameImage;
      if (primaryImg && secondaryImg) {
        compiledPrompt = `${compiledPrompt}. Animation Flow: Interpolate seamlessly, starting exactly from the visual composition of the first frame image and morphing naturally to terminate precisely on the last frame image composition.`;
      } else if (primaryImg) {
        compiledPrompt = `${compiledPrompt}. Animation Flow: Begin the shot starting from the visual layout and details of the first frame image, animating it forward dynamically with realistic movement.`;
      } else if (secondaryImg) {
        compiledPrompt = `${compiledPrompt}. Animation Flow: Animate the camera and scene naturally to terminate exactly on the composition and framing of the last frame image.`;
      }

      if (generateAudio) {
        compiledPrompt = `${compiledPrompt}. Audio: Realistic synchronized environmental sound effects, natural foley, and ambient room tone ONLY. Strictly NO background music, NO BGM, NO soundtrack, NO musical instruments, NO melody, NO singing. High-fidelity diegetic sound effects only.`;
      }
    }

    // Append Style Preset (for image)
    if (activeTab === 'image') {
      const stylePreset = STYLE_OPTIONS.find(s => s.value === imageStyle);
      if (stylePreset) {
        if (imageStyle === 'photorealistic' && camera === 'iphone') {
          compiledPrompt = `${compiledPrompt}. Style: Photorealistic (Hyper-detailed normal camera mobile shot, 100% natural, everyday lighting, no cinematic effects, ultra-realistic skin texture with open pores, 8k).`;
        } else {
          compiledPrompt = `${compiledPrompt}. Style: ${stylePreset.label} (${stylePreset.desc}).`;
        }
      }
    }

    // Reference alignment directives at the very end
    if (taggedItems.length > 0) {
      const directives = taggedItems.map(item => `Reference: @${item.name} (${item.category.toUpperCase()}) - ${item.imageUrl}`).join('\n');
      compiledPrompt = `${compiledPrompt}\n\n[REFERENCE ALIGNMENT DIRECTIVES]\n${directives}`;
      
      const hasCharacter = taggedItems.some(item => item.category === 'character');
      if (hasCharacter) {
        if (activeTab === 'image' && imageStyle === 'photorealistic' && camera === 'iphone') {
          compiledPrompt = `${compiledPrompt}\n\n[FACE SYMMETRY DIRECTIVE]\nMake the face 100% symmetrical, matching the exact facial structure and features of the attached character reference image, ensuring 100% natural look with realistic skin pores and textures, no artificial cinematic smoothing or airbrushing.`;
        } else {
          compiledPrompt = `${compiledPrompt}\n\n[FACE SYMMETRY DIRECTIVE]\nMake the face 100% symmetrical, matching the exact facial structure and features of the attached character reference image.`;
        }
      }
    }

    // [DISABLED] Auto-include Mood/Style reference alignment directive if present and not already tagged
    // Users complained it forces mood references when they only want character references.
    /*
    const moodRef = mergedBoard.moods?.[0];
    if (moodRef?.imageUrl) {
      const isAlreadyTagged = taggedItems.some(item => item.id === moodRef.id);
      if (!isAlreadyTagged) {
        if (activeTab === 'image' && imageStyle === 'photorealistic' && camera === 'iphone') {
          compiledPrompt = `${compiledPrompt}\n\n[STYLE REFERENCE DIRECTIVE]\nMatch the overall aesthetic, color grading, lighting, composition style, and mood of the attached style reference image, ensuring it looks like a normal camera snapshot without cinematic enhancements.`;
        } else {
          compiledPrompt = `${compiledPrompt}\n\n[STYLE REFERENCE DIRECTIVE]\nMatch the overall aesthetic, color grading, lighting, composition style, and mood of the attached style reference image.`;
        }
      }
    }
    */

    return compiledPrompt;
  };

  const getCompiledPayload = () => {
    const domVal = textareaRef?.current?.value;
    const basePrompt = (domVal !== undefined && domVal !== '') ? domVal.trim() : promptText.trim();
    const activeRatio = aspectRatio;
    const taggedItems = getTaggedRefItems(basePrompt);
    const compiled = getCompiledPrompt();
    const resVal = resolution === '480p' ? 'SD' : resolution === '720p' ? '1K' : resolution === '1080p' ? '2K' : '4K';

    if (activeTab === 'image') {
      const isGptModel = activeEngine.startsWith('gpt-image') || activeEngine.includes('sunburst') || activeEngine.includes('flare');
      let finalSize = '1024x1024';
      if (activeRatio === '16:9') finalSize = isGptModel ? '1536x1024' : '1792x1024';
      else if (activeRatio === '9:16') finalSize = isGptModel ? '1024x1536' : '1024x1792';

      const reqRefImages = [];
      if (firstFrameImage) {
        reqRefImages.push(firstFrameImage);
      }
      taggedItems.forEach(item => {
        const url = item.imageUrl || item.url || item.data;
        if (url && !reqRefImages.includes(url)) {
          reqRefImages.push(url);
        }
      });

      return {
        model: activeEngine,
        prompt: compiled,
        size: finalSize,
        aspectRatio: activeRatio,
        imageSize: resVal,
        resolution: resVal,
        userId,
        referenceImages: reqRefImages
      };
    } else {
      if (activeEngine === 'kling-motion') {
        const subImg = motionSubjectImage || motionSubjectPreview || firstFrameImage;
        const refVid = motionRefVideo || motionRefVideoPreview || omniRefVideoPreview;
        return {
          model: 'kling-3.0/motion-control',
          prompt: compiled || "No distortion, the character's movements are consistent with the video.",
          input_urls: subImg ? [subImg] : [],
          video_urls: refVid ? [refVid] : [],
          mode: motionMode || '720p',
          character_orientation: characterOrientation || 'video',
          duration: motionRefVideoDuration || duration || 5,
          aspectRatio: activeRatio,
          userId
        };
      }

      if (activeEngine === 'kling/v3-turbo-image-to-video') {
        return {
          model: 'kling/v3-turbo-image-to-video',
          prompt: compiled,
          firstFrame: firstFrameImage || omniFirstFrameImage || undefined,
          lastFrame: lastFrameImage || omniLastFrameImage || undefined,
          duration,
          resolution,
          userId
        };
      }

      if (activeEngine === 'seedance-fast' || activeEngine === 'seedace' || activeEngine === 'seedance-mini' || activeEngine === 'seedance-2.5' || activeEngine === 'vortex-3.0' || activeEngine.includes('vortex')) {
        const isVortex = activeEngine === 'vortex-3.0' || activeEngine.includes('vortex');
        const modelId = isVortex
          ? (activeFirstFramePreview || firstFrameImage || omniFirstFrameImage ? 'alibaba/wan-3.0/image-to-video' : 'alibaba/wan-3.0/text-to-video')
          : activeEngine === 'seedance-2.5'
          ? 'bytedance/seedance-2-5'
          : activeEngine === 'seedance-fast'
          ? 'bytedance/seedance-2-fast'
          : activeEngine === 'seedance-mini'
          ? 'bytedance/seedance-2-mini'
          : 'bytedance/seedance-2';

        const rawRefImgs = [
          ...(seedanceRefs?.ref_images || []),
          ...(omniRefImages || []).filter(Boolean),
          ...taggedItems.filter(item => !isVideo(item) && !isAudio(item)).map(item => item.imageUrl || item.url || item.data)
        ];
        const rawRefVids = [
          ...(seedanceRefs?.ref_videos || []),
          ...(omniRefVideoPreview ? [omniRefVideoPreview] : []),
          ...taggedItems.filter(item => isVideo(item)).map(item => item.imageUrl || item.url || item.data)
        ];
        const rawRefAuds = [
          ...(seedanceRefs?.ref_audios || []),
          ...taggedItems.filter(item => isAudio(item)).map(item => item.imageUrl || item.url || item.data)
        ];

        const seedanceContentArray = buildSeedanceContentArray(
          compiled,
          taggedItems,
          firstFrameImage || omniFirstFrameImage,
          lastFrameImage || omniLastFrameImage,
          { ref_images: rawRefImgs, ref_videos: rawRefVids, ref_audios: rawRefAuds }
        );

        return {
          engine: activeEngine,
          model: modelId,
          seedanceContentArray,
          firstFrame: firstFrameImage || omniFirstFrameImage || undefined,
          lastFrame: lastFrameImage || omniLastFrameImage || undefined,
          reference_image_urls: rawRefImgs,
          reference_video_urls: rawRefVids,
          reference_audio_urls: rawRefAuds,
          duration,
          aspectRatio: activeRatio,
          resolution,
          userId,
          generateAudio
        };
      }

      let targetModel = activeEngine;
      if (activeEngine === 'omni' || activeEngine === 'omni-flash' || activeEngine === 'omni-flash-1.2' || activeEngine === 'omni-flash-1.1' || activeEngine === 'gemini-omni-1.2-flash' || activeEngine === 'gemini-omni-1.2-flash-preview' || activeEngine === 'gemini-omni-1.1-flash' || activeEngine === 'gemini-omni-1.1-flash-preview') targetModel = 'gemini-omni-1.2-flash';

      const identity_images = taggedItems.map(item => item.imageUrl).filter(Boolean);
      const identity_gcs_uris = taggedItems.map(item => ({ name: item.name, uri: item.imageUrl }));

      return {
        image: firstFrameImage || omniFirstFrameImage || undefined,
        firstFrameImage: firstFrameImage || omniFirstFrameImage || undefined,
        lastFrameImage: lastFrameImage || omniLastFrameImage || undefined,
        imageEnd: lastFrameImage || omniLastFrameImage || undefined,
        motionPrompt: compiled,
        duration,
        aspectRatio: activeRatio,
        model: targetModel,
        identity_images,
        identity_gcs_uris,
        referenceImages: identity_images,
        ref_images: taggedItems.map(item => ({ url: item.imageUrl || item.url || item.data || item })),
        ref_videos: [
          ...(omniRefVideoPreview ? [{ url: omniRefVideoPreview, duration: omniRefVideoDuration }] : []),
          ...taggedItems.filter(item => isVideo(item)).map(item => ({ url: item.imageUrl || item.url || item.data || item }))
        ],
        refVideo: omniRefVideoPreview || undefined,
        ref_audios: taggedItems.filter(item => isAudio(item)).map(item => ({ url: item.imageUrl || item.url || item.data || item })),
        task: omniTask,
        generateAudio
      };
    }
  };

  const handleCopyText = (text, type) => {
    navigator.clipboard.writeText(text);
    const showToast = useAppStore.getState().showToast;
    if (type === 'prompt') {
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
      if (showToast) showToast("Compiled prompt copied to clipboard!", "success");
    } else {
      setCopiedPayload(true);
      setTimeout(() => setCopiedPayload(false), 2000);
      if (showToast) showToast("Full API payload JSON copied!", "success");
    }
  };

  /* ─── GENERATE ───────────────────────────────────────────── */
  const handleGenerate = async (overridePrompt, overrideEngine, overrideOptions = {}) => {
    if (!userProfile?.id || userProfile.id === 'anon' || userProfile.id === 'local_user') {
      const showModal = useAppStore.getState().setShowClaimCreditsModal;
      if (showModal) {
        showModal(true);
        return;
      }
    }

    if (isSubmittingRef.current) return;
    if (isMaxConcurrentReached) {
      useAppStore.getState().showToast?.(`Maximum concurrent generation limit reached (${maxConcurrent} jobs). Please wait for an active job to complete.`, 'warning');
      return;
    }

    if (overrideOptions?.task === 'edit' || panelTab === 'remix') {
      console.log('[CinematicStudio] Video edit task detected — delegating generation to handleOmniEditGenerate');
      return handleOmniEditGenerate(overrideOptions);
    }

    // Seamlessly route to handleExtensionGenerate if video extension mode is active
    const activeExtensionSource = overrideOptions?.extensionSourceVideo 
      || overrideOptions?.sourceVideo 
      || extensionSourceVideo 
      || useAppStore.getState().extensionSourceVideo;

    if (activeExtensionSource && panelTab !== 'remix' && overrideOptions?.task !== 'edit') {
      console.log('[CinematicStudio] Video extension source detected — delegating generation to handleExtensionGenerate');
      const domVal = textareaRef?.current?.value;
      const basePrompt = overridePrompt
        ? overridePrompt.trim()
        : (domVal !== undefined && domVal !== '')
          ? domVal.trim()
          : (extensionPrompt || promptText || '').trim();
      return handleExtensionGenerate({
        sourceVideo: activeExtensionSource,
        prompt: basePrompt,
        duration: overrideOptions?.duration || extensionDuration || useAppStore.getState().extensionDuration,
        images: overrideOptions?.omniMultiImages || overrideOptions?.reference_image_urls || overrideOptions?.images || []
      });
    }

    if (isMaxConcurrentReached) {
      const showToast = useAppStore.getState().showToast;
      const msg = `Maximum concurrent job limit reached (${maxConcurrent} active). Please wait for a video to complete.`;
      if (showToast) showToast(msg, "warning");
      else alert(msg);
      return;
    }

    // Use override engine if provided (avoids React batching race from SidePanel)
    const resolvedEngine = overrideEngine || activeEngine;

    // Read current value from DOM textarea or override to bypass any debounced state lag
    const domVal = textareaRef?.current?.value?.trim();
    const resolvedPrompt = overridePrompt
      ? overridePrompt.trim()
      : (domVal !== undefined && domVal !== '')
        ? domVal
        : ((resolvedEngine === 'omni' || resolvedEngine === 'omni-flash' || resolvedEngine === 'omni-flash-1.2' || resolvedEngine === 'omni-flash-1.1' || resolvedEngine === 'gemini-omni-1.2-flash' || resolvedEngine === 'gemini-omni-1.2-flash-preview' || resolvedEngine === 'gemini-omni-1.1-flash' || resolvedEngine === 'gemini-omni-1.1-flash-preview') ? omniPromptText.trim() : promptText.trim());

    const effectiveHasInput = Boolean(resolvedPrompt || hasInput || activeFirstFramePreview || hasRefBoardMedia);
    if (!effectiveHasInput) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Please type prompt text, upload a frame, or tag reference elements before generating.", "error");
      return;
    }

    if (userCredits < requiredCredits) {
      const errText = `Insufficient Shorts credits: Requires ${requiredCredits}⚡, but you currently have ${userCredits}⚡.`;
      setErrorMsg(errText);
      const showToast = useAppStore.getState().showToast;
      if (showToast) {
        showToast(errText, "error", {
          label: "⚡ Top Up Credits",
          onClick: () => {
            const setTab = useAppStore.getState().setActiveTab;
            if (setTab) setTab('pricing');
          }
        });
      }
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    // Release the submit lock after 8s so a 2nd concurrent job can be queued while this one
    // keeps polling. Concurrency stays capped by activeJobsCount >= maxConcurrent.
    const submitLockTimer = setTimeout(() => {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }, 8000);
    setStatus('generating');
    setErrorMsg('');
    setPollMsg('');

    // Use resolvedPrompt from SidePanel or DOM textarea
    const basePrompt = resolvedPrompt;
    const activeRatio = overrideOptions?.aspectRatio !== undefined ? overrideOptions.aspectRatio : aspectRatio;

    // Identify all active reference tags using getTaggedRefItems
    const taggedItems = getTaggedRefItems(basePrompt);
    const compiledPrompt = getCompiledPrompt();

    const identity_images = taggedItems.map(item => item.imageUrl).filter(Boolean);
    const identity_gcs_uris = taggedItems.map(item => ({ name: item.name, uri: item.imageUrl }));

    // Instant optimistic gallery placeholder update (0ms latency, eliminates loading card delay/flash!)
    const targetProj = (activeProjectId === 'all' || !activeProjectId) ? 'default' : activeProjectId;
    const activeVarCount = (activeTab === 'image' || resolvedEngine.startsWith('veo-3.1') || resolvedEngine === 'omni' || resolvedEngine === 'omni-flash' || resolvedEngine === 'omni-flash-1.2' || resolvedEngine === 'omni-flash-1.1' || resolvedEngine === 'gemini-omni-1.2-flash' || resolvedEngine === 'gemini-omni-1.2-flash-preview' || resolvedEngine === 'gemini-omni-1.1-flash' || resolvedEngine === 'gemini-omni-1.1-flash-preview') ? variationCount : 1;
    const tempItems = Array.from({ length: activeVarCount }).map((_, idx) => ({
      id: `temp-${activeTab}-${Date.now()}-${idx}`,
      type: activeTab === 'image' ? 'image' : 'video',
      loading: true,
      prompt: compiledPrompt || basePrompt,
      aspect: activeRatio,
      ts: Date.now() + (activeVarCount - idx),
      projectId: targetProj
    }));
    setGallery(prev => [...tempItems, ...prev]);
    galleryContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

    const singleCost = overrideOptions?.creditCost || getRequiredCredits(resolvedEngine, overrideOptions);

    try {
      // Deduct credits for each variation separately to prevent double-charging and match backend verification
      try {
        const spendPromises = Array.from({ length: activeVarCount }).map(() =>
          spendShorts(userId, singleCost, activeTab === 'image' ? 'cinematic_image_generation' : 'cinematic_video_generation')
        );
        const spendResults = await Promise.all(spendPromises);
        if (spendResults.some(r => !r.success)) {
          throw new Error('Failed to authorize credit deduction.');
        }
      } catch (err) {
        setGallery(prev => prev.filter(item => !tempItems.some(t => t.id === item.id)));
        setStatus('error');
        const errText = err.message || 'Insufficient credit balance.';
        setErrorMsg(errText);
        const showToast = useAppStore.getState().showToast;
        if (showToast) {
          showToast(errText, "error", {
            label: "⚡ Top Up Credits",
            onClick: () => {
              const setTab = useAppStore.getState().setActiveTab;
              if (setTab) setTab('pricing');
            }
          });
        }
        return;
      }

      // Retain the prompt in the text box so the user can easily tweak and re-generate!

      if (activeTab === 'image') {
        try {
          const isGptModel = activeEngine.startsWith('gpt-image') || activeEngine.includes('sunburst') || activeEngine.includes('flare');
          let finalSize = '1024x1024';
          if (activeRatio === '16:9') finalSize = isGptModel ? '1536x1024' : '1792x1024';
          else if (activeRatio === '9:16') finalSize = isGptModel ? '1024x1536' : '1024x1792';

          const finalPrompt = compiledPrompt;

          const reqRefImages = [];
          if (firstFrameImage) {
            const resolvedFirst = await resolveBlobToBase64(firstFrameImage);
            if (resolvedFirst) reqRefImages.push(resolvedFirst);
          }
          for (const img of identity_images) {
            const resolvedImg = await resolveBlobToBase64(img);
            if (resolvedImg && !reqRefImages.includes(resolvedImg)) reqRefImages.push(resolvedImg);
          }

          const engineLabel = IMAGE_ENGINES.find(e => e.id === activeEngine)?.label || 'Nano Banana 2';

          if (variationCount > 1) {
            setPollMsg(`Developing ${variationCount} variations...`);
          }

          console.log(`[CinematicStudio] Generating ${variationCount} image variations...`);

          // Execute generations in parallel
          const promises = Array.from({ length: variationCount }).map(async (_, idx) => {
            const tempId = tempItems[idx].id;
            const seedVal = Math.floor(Math.random() * 1000000);
            const tweakedPrompt = `${finalPrompt} [seed: ${seedVal}]`;

            const resVal = resolution === '480p' ? 'SD' : resolution === '720p' ? '1K' : resolution === '1080p' ? '2K' : '4K';
            const qualityVal = resolution === '4k' ? 'max' : resolution === '1080p' ? 'high' : resolution === '720p' ? 'medium' : 'low';

            const _adminTrialOn = localStorage.getItem('useAdminTrialApiKey') === 'true';
            const _adminKey = localStorage.getItem('adminTrialApiKey') || '';
            const _imgHeaders = { 'Content-Type': 'application/json' };
            if (_adminTrialOn && _adminKey) _imgHeaders['x-admin-trial-key'] = _adminKey;

            try {
              const resp = await fetch(getApiUrl('/api/generate-image'), {
                method: 'POST',
                headers: _imgHeaders,
                body: JSON.stringify({
                  model: activeEngine,
                  prompt: tweakedPrompt,
                  size: finalSize,
                  aspectRatio: activeRatio,
                  imageSize: resVal,
                  resolution: resVal,
                  quality: qualityVal,
                  userId,
                  projectId: activeProjectId,
                  referenceImages: reqRefImages,
                  creditReason: 'cinematic_image_generation'
                })
              });

              const data = await resp.json();
              if (!resp.ok) throw new Error(data.error || `Image variation ${idx + 1} failed.`);
              if (!data.url) throw new Error(`Variation ${idx + 1} returned no URL.`);

              // Replace placeholder in gallery immediately
              const finishedItem = {
                id: tempId,
                type: 'image',
                url: data.url,
                prompt: finalPrompt,
                engine: engineLabel,
                aspect: activeRatio,
                ts: Date.now(),
                projectId: targetProj
              };
              setGallery(prev => prev.map(item => item.id === tempId ? finishedItem : item));
              try {
                useAppStore.getState().addProjectAsset({
                  id: finishedItem.id,
                  type: 'image',
                  category: 'generation',
                  url: data.url,
                  prompt: finalPrompt,
                  name: finalPrompt?.slice(0, 30) || 'Cinema Image',
                  engine: engineLabel,
                  aspect: activeRatio,
                  projectId: targetProj
                }, targetProj);
              } catch (_) {
                /* ignore */
              }
              return data.url;
            } catch (err) {
              // Remove the placeholder if this variation failed
              setGallery(prev => prev.filter(item => item.id !== tempId));
              throw err;
            }
          });

          await Promise.all(promises);
          
          setStatus('idle');
          setPollMsg('');
          refreshShorts();
        } catch (err) {
          setStatus('error');
          setPollMsg('');
          const label = IMAGE_ENGINES.find(e => e.id === activeEngine)?.label || 'Nano Banana 2';
          const cleanErr = cleanErrorMessage(err.message || `${label} engine failed.`, label);
          setErrorMsg(cleanErr);
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_image_generation');
        }
        return;
      }

      if (resolvedEngine !== 'seedace' && resolvedEngine !== 'seedance-fast' && resolvedEngine !== 'seedance-mini' && resolvedEngine !== 'seedance-2.5' && resolvedEngine !== 'vortex-3.0' && !resolvedEngine.includes('vortex') && resolvedEngine !== 'kling/v3-turbo-image-to-video' && resolvedEngine !== 'kling-motion' && resolvedEngine !== 'omni-motion' && resolvedEngine !== 'motion-easy' && resolvedEngine !== 'remix-motion-transfer') {
        const isOmniEngine = resolvedEngine === 'omni' || resolvedEngine === 'omni-flash' || resolvedEngine === 'omni-flash-1.2' || resolvedEngine === 'omni-flash-1.1' || resolvedEngine === 'gemini-omni-1.2-flash' || resolvedEngine === 'gemini-omni-1.2-flash-preview' || resolvedEngine === 'gemini-omni-1.1-flash' || resolvedEngine === 'gemini-omni-1.1-flash-preview';
        try {
          let targetModel = resolvedEngine;
          let engineLabel = ENGINES.find(e => e.id === resolvedEngine)?.label || (isOmniEngine ? 'Omni Flash 1.2' : 'Veo 3.1');
          
          if (isOmniEngine) {
            targetModel = 'gemini-omni-1.2-flash';
            engineLabel = 'Omni Flash 1.2';
          }

          const activeDuration = overrideOptions?.duration !== undefined ? overrideOptions.duration : duration;
          const activeResolution = overrideOptions?.resolution !== undefined ? overrideOptions.resolution : resolution;
          const currentRatio = overrideOptions?.aspectRatio !== undefined ? overrideOptions.aspectRatio : activeRatio;

          const isMultiReference = overrideOptions?.multiReferenceMode === true || panelTab === 'omni-multi';
          const rawPrimary = isMultiReference ? null : (overrideOptions?.firstFrame || (isOmniEngine ? (omniFirstFrameImage || firstFrameImage) : (firstFrameImage || omniFirstFrameImage)));
          const rawSecondary = isMultiReference ? null : (overrideOptions?.lastFrame || (isOmniEngine ? (omniLastFrameImage || lastFrameImage) : (lastFrameImage || omniLastFrameImage)));
          const primaryImg = await resolveBlobToBase64(rawPrimary);
          const secondaryImg = await resolveBlobToBase64(rawSecondary);

          // Resolve all Omni multi-reference images & videos from Refboard, SidePanel slots & Multi-asset drawers
          const rawMultiSlotSource = overrideOptions?.multiImageSlots || (overrideOptions?.omniMultiImages || omniMultiImages || [])
            .map((url, slot) => url ? { slot, tag: `@image${slot + 1}`, url } : null)
            .filter(Boolean);
          const resolvedMultiImageSlots = await Promise.all(
            rawMultiSlotSource.map(async (slotItem) => {
              if (!slotItem) return null;
              const slotIdx = (typeof slotItem === 'object' && Number.isInteger(slotItem.slot)) ? slotItem.slot : 0;
              const rawUrl = typeof slotItem === 'string' ? slotItem : (slotItem.url || slotItem.imageUrl || slotItem.data);
              if (!rawUrl) return null;
              const resolvedUrl = await resolveBlobToBase64(rawUrl);
              return resolvedUrl ? { slot: slotIdx, tag: slotItem.tag || `@image${slotIdx + 1}`, url: resolvedUrl } : null;
            })
          ).then(arr => arr.filter(Boolean));

          const rawOmniImgs = [
            ...resolvedMultiImageSlots.map(s => s.url),
            ...(overrideOptions?.reference_image_urls || []),
            ...(overrideOptions?.omniRefImages || omniRefImages || []).filter(Boolean),
            ...(overrideOptions?.omniMultiImages || []).filter(Boolean),
            ...identity_images
          ];
          const resolvedOmniImgs = Array.from(new Set((await Promise.all(rawOmniImgs.map(img => resolveBlobToBase64(img)))).filter(Boolean)));

          const rawOmniVids = [
            ...(overrideOptions?.reference_video_urls || []),
            ...(overrideOptions?.omniRefVideoPreview ? [{ url: overrideOptions.omniRefVideoPreview, duration: omniRefVideoDuration }] : (omniRefVideoPreview ? [{ url: omniRefVideoPreview, duration: omniRefVideoDuration }] : [])),
            ...(overrideOptions?.omniMultiVideos || []).filter(Boolean),
            ...taggedItems.filter(item => isVideo(item))
          ];
          const resolvedOmniVids = (await Promise.all(rawOmniVids.map(async (vid) => {
            const url = typeof vid === 'string' ? vid : (vid.url || vid.imageUrl || vid.data);
            const resolvedUrl = await resolveBlobToBase64(url);
            return resolvedUrl ? { url: resolvedUrl, duration: vid.duration || 10 } : null;
          }))).filter(Boolean);

          const resolvedOmniAuds = (await Promise.all(
            [...(overrideOptions?.reference_audio_urls || []), ...taggedItems.filter(item => isAudio(item))].map(async (aud) => {
              const url = typeof aud === 'string' ? aud : (aud.url || aud.imageUrl || aud.data);
              const resolvedUrl = await resolveBlobToBase64(url);
              return resolvedUrl ? { url: resolvedUrl } : null;
            })
          )).filter(Boolean);

          if (variationCount > 1) {
            setPollMsg(`Rendering ${variationCount} video variations...`);
          }

          console.log(`[CinematicStudio] Generating ${variationCount} video variations with ${resolvedEngine}...`);

          // Execute generations in parallel
          const promises = Array.from({ length: variationCount }).map(async (_, idx) => {
            const tempId = tempItems[idx].id;
            const seedVal = Math.floor(Math.random() * 1000000);
            const tweakedPrompt = `${compiledPrompt} [seed: ${seedVal}]`;

            const _veoAdminOn = localStorage.getItem('useAdminTrialApiKey') === 'true';
            const _veoAdminKey = localStorage.getItem('adminTrialApiKey') || '';
            const _veoHeaders = { 'Content-Type': 'application/json' };
            if (_veoAdminOn && _veoAdminKey) _veoHeaders['x-admin-trial-key'] = _veoAdminKey;

            try {
              const endpointUrl = isOmniEngine ? '/api/omni-i2v' : '/api/veo-i2v';
              const resp = await fetch(getApiUrl(endpointUrl), {
                method: 'POST',
                headers: _veoHeaders,
                body: JSON.stringify({
                  prompt: tweakedPrompt,
                  motionPrompt: tweakedPrompt,
                  image: primaryImg || undefined,
                  firstFrame: primaryImg || undefined,
                  firstFrameImage: primaryImg || undefined,
                  lastFrame: secondaryImg || undefined,
                  lastFrameImage: secondaryImg || undefined,
                  imageEnd: secondaryImg || undefined,
                  duration: activeDuration,
                  aspectRatio: currentRatio,
                  resolution: activeResolution,
                  model: targetModel,
                  identity_images: resolvedOmniImgs,
                  identity_gcs_uris,
                  referenceImages: resolvedOmniImgs,
                  ref_images: resolvedMultiImageSlots.length > 0 ? resolvedMultiImageSlots : resolvedOmniImgs.map(url => ({ url })),
                  refImages: resolvedOmniImgs,
                  multiImageSlots: resolvedMultiImageSlots,
                  multiReferenceMode: isMultiReference,
                  omniMultiImages: resolvedMultiImageSlots.map(s => s.url),
                  ref_videos: resolvedOmniVids,
                  refVideos: resolvedOmniVids,
                  multiVideoSlots: overrideOptions?.multiVideoSlots || overrideOptions?.omniMultiVideos || omniMultiVideos,
                  omniMultiVideos: overrideOptions?.multiVideoSlots || overrideOptions?.omniMultiVideos || omniMultiVideos,
                  refVideo: resolvedOmniVids[0]?.url || undefined,
                  ref_audios: resolvedOmniAuds,
                  task: (primaryImg && secondaryImg) ? 'reference_to_video' : ((resolvedMultiImageSlots.length > 0 || resolvedOmniImgs.length > 0 || resolvedOmniVids.length > 0) ? 'reference_to_video' : (omniTask || 'image_to_video')),
                  userId,
                  projectId: activeProjectId,
                  generateAudio,
                  creditCost: singleCost,
                  creditReason: 'cinematic_video_generation'
                })
              });

              if (!resp.ok) {
                const errText = await resp.text();
                let parsedError = `Video variation ${idx + 1} failed (${resp.status})`;
                try {
                  const parsed = JSON.parse(errText);
                  if (parsed.error) parsedError = parsed.error;
                } catch (_) {
                  // Ignore non-JSON text body error
                }
                throw new Error(parsedError);
              }

              const data = await resp.json();
              if (!data.videoUrl) throw new Error(`Variation ${idx + 1} returned no videoUrl.`);

              // Replace placeholder in gallery immediately
              const finishedItem = {
                id: tempId,
                type: 'video',
                url: data.videoUrl,
                prompt: compiledPrompt,
                engine: isOmniEngine ? 'Omni' : engineLabel,
                aspect: currentRatio,
                ts: Date.now(),
                projectId: targetProj
              };
              setGallery(prev => prev.map(item => item.id === tempId ? finishedItem : item));
              try {
                useAppStore.getState().addProjectAsset({
                  id: finishedItem.id,
                  type: 'video',
                  category: 'generation',
                  url: data.videoUrl,
                  prompt: compiledPrompt,
                  name: compiledPrompt?.slice(0, 30) || 'Cinema Video',
                  engine: isOmniEngine ? 'Omni' : engineLabel,
                  aspect: currentRatio,
                  projectId: targetProj
                }, targetProj);
              } catch (_) {
                /* ignore */
              }
              return data.videoUrl;
            } catch (err) {
              // Remove the placeholder if this variation failed
              setGallery(prev => prev.filter(item => item.id !== tempId));
              throw err;
            }
          });

          await Promise.all(promises);

          setStatus('idle');
          setPollMsg('');
          refreshShorts();
        } catch (err) {
          setStatus('error');
          setPollMsg('');
          const label = ENGINES.find(e => e.id === resolvedEngine)?.label || (isOmniEngine ? 'Omni' : 'Veo 3.1');
          let cleanErr = err.message || `${label} engine failed.`;
          const isPolicyViolation = cleanErr.includes('Responsible AI') || 
                                    cleanErr.includes('violates Google') || 
                                    cleanErr.includes('content_blocked') || 
                                    cleanErr.includes('policy') || 
                                    cleanErr.includes('Policy') || 
                                    cleanErr.includes('prohibited') || 
                                    cleanErr.includes('prominent individuals') || 
                                    cleanErr.includes('recognizable');

          if (isPolicyViolation) {
            cleanErr = "Google's Responsible AI policy blocked this prompt or reference media (detected recognizable persons or prohibited content). Your credits have been automatically refunded.";
          }
          setErrorMsg(cleanErr);
          const showToast = useAppStore.getState().showToast;
          if (showToast) {
            if (isPolicyViolation) {
              showToast(cleanErr, "policy", {
                label: "Use Seedance 2.0",
                onClick: () => {
                  setActiveEngine('seedance-fast');
                }
              });
            } else {
              showToast(cleanErr, "error");
            }
          }
          try {
            window.dispatchEvent(new CustomEvent('zerolens_reset_cooldown'));
          } catch (_err) {
            /* ignore */
          }
          await triggerRefund('cinematic_video_generation');
        }
      } else if (resolvedEngine === 'seedance-fast' || resolvedEngine === 'seedace' || resolvedEngine === 'seedance-mini' || resolvedEngine === 'seedance-2.5' || resolvedEngine === 'vortex-3.0' || resolvedEngine.includes('vortex')) {
        const tempId = tempItems[0].id;
        try {
          if (variationCount > 1) {
            const showToast = useAppStore.getState().showToast;
            if (showToast) showToast(`${resolvedEngine.includes('vortex') ? 'Flash Pro' : 'Seedance'} supports 1 variation per request natively. Processing 1.`, "info");
          }

          const rawStart = overrideOptions?.firstFrame || firstFrameImage || omniFirstFrameImage;
          const rawEnd = overrideOptions?.lastFrame || lastFrameImage || omniLastFrameImage;

          const isVortex = resolvedEngine === 'vortex-3.0' || resolvedEngine.includes('vortex');
          const modelParam = isVortex
            ? (rawStart ? 'alibaba/wan-3.0/image-to-video' : 'alibaba/wan-3.0/text-to-video')
            : resolvedEngine === 'seedance-2.5'
            ? 'bytedance/seedance-2-5'
            : resolvedEngine === 'seedance-fast'
            ? 'dreamina-seedance-2-0-fast-260128'
            : resolvedEngine === 'seedance-mini'
            ? 'bytedance/seedance-2-mini'
            : 'dreamina-seedance-2-0-260128';

          const [resolvedStart, resolvedEnd] = await Promise.all([
            rawStart ? resolveBlobToBase64(rawStart) : null,
            rawEnd ? resolveBlobToBase64(rawEnd) : null
          ]);

          const rawRefImgs = [
            ...(overrideOptions?.reference_image_urls || []),
            ...(seedanceRefs?.ref_images || []),
            ...(overrideOptions?.omniRefImages || omniRefImages || []).filter(Boolean),
            ...taggedItems.filter(item => !isVideo(item) && !isAudio(item)).map(item => item.imageUrl || item.url || item.data)
          ];
          const resolvedRefImgs = Array.from(new Set((await Promise.all(rawRefImgs.map(img => resolveBlobToBase64(img)))).filter(Boolean)));

          const rawRefVids = [
            ...(overrideOptions?.reference_video_urls || []),
            ...(seedanceRefs?.ref_videos || []),
            ...(omniRefVideoPreview ? [omniRefVideoPreview] : []),
            ...taggedItems.filter(item => isVideo(item)).map(item => item.imageUrl || item.url || item.data)
          ];
          const resolvedRefVids = Array.from(new Set((await Promise.all(rawRefVids.map(vid => resolveBlobToBase64(vid)))).filter(Boolean)));

          const rawRefAuds = [
            ...(overrideOptions?.reference_audio_urls || []),
            ...(seedanceRefs?.ref_audios || []),
            ...taggedItems.filter(item => isAudio(item)).map(item => item.imageUrl || item.url || item.data)
          ];
          const resolvedRefAuds = Array.from(new Set((await Promise.all(rawRefAuds.map(aud => resolveBlobToBase64(aud)))).filter(Boolean)));

          const seedanceContentArray = overrideOptions?.seedanceContentArray || buildSeedanceContentArray(
            compiledPrompt,
            taggedItems,
            resolvedStart,
            resolvedEnd,
            { ref_images: resolvedRefImgs, ref_videos: resolvedRefVids, ref_audios: resolvedRefAuds }
          );
          const reqDuration = overrideOptions?.duration !== undefined ? overrideOptions.duration : duration;
          const reqResolution = overrideOptions?.resolution !== undefined ? overrideOptions.resolution : resolution;
          const reqAspectRatio = overrideOptions?.aspectRatio !== undefined ? overrideOptions.aspectRatio : activeRatio;

          const resp = await fetch(getApiUrl('/api/seedance/generate'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              engine: resolvedEngine,
              model: modelParam,
              seedanceContentArray,
              firstFrame: resolvedStart || undefined,
              lastFrame: resolvedEnd || undefined,
              reference_image_urls: resolvedRefImgs,
              reference_video_urls: resolvedRefVids,
              reference_audio_urls: resolvedRefAuds,
              duration: reqDuration,
              aspectRatio: reqAspectRatio,
              resolution: reqResolution,
              userId,
              projectId: activeProjectId,
              generateAudio,
              provider: localStorage.getItem('cs_seedance_provider') || 'auto',
              creditCost: singleCost,
              creditReason: 'cinematic_video_generation',
              omniMultiImages: overrideOptions?.omniMultiImages || omniMultiImages,
              multiRefEngine: overrideOptions?.multiRefEngine || (resolvedEngine.includes('vortex') ? 'vortex-3.0' : undefined)
            })
          });

          const json = await resp.json();
          if (!resp.ok) throw new Error(json.error || 'Seedance task initialization failed.');

          // If backend completed synchronously (e.g. Higgsfield withPolling: true)
          if (json.status === 'completed' && (json.videoUrl || json.url)) {
            const finalUrl = json.videoUrl || json.url;
            const finishedSeedance = {
              id: json.requestId || `gen_${Date.now()}`,
              type: 'video',
              url: finalUrl,
              prompt: basePrompt,
              engine: json.engine || activeEngine,
              aspectRatio: activeRatio,
              aspect: activeRatio,
              ts: Date.now(),
              timestamp: Date.now(),
              projectId: targetProj
            };
            setGallery(prev => [
              finishedSeedance,
              ...prev.filter(item => item.id !== tempId)
            ]);
            try {
              useAppStore.getState().addProjectAsset({
                type: 'video',
                category: 'generation',
                url: finalUrl,
                prompt: basePrompt,
                name: basePrompt?.slice(0, 30) || 'Cinema Video',
                engine: json.engine || activeEngine,
                aspect: activeRatio,
                projectId: targetProj
              }, targetProj);
            } catch (_) {
              /* ignore */
            }
            setStatus('idle');
            const showToast = useAppStore.getState().showToast;
            if (showToast) {
              const engName = (json.engine?.includes('vortex') || activeEngine?.includes('vortex')) ? 'Flash Pro' : 'Seedance 2.5';
              showToast(`${engName} video generated successfully!`, "success");
            }
            return;
          }

          const taskId = json.requestId;
          if (!taskId) throw new Error('No task ID returned from backend.');

          await pollSeedanceTask(taskId, basePrompt, activeRatio, json.engine || activeEngine, tempId);
        } catch (err) {
          // Remove the placeholder on failure
          setGallery(prev => prev.filter(item => item.id !== tempId));
          setStatus('error');
          const label = ENGINES.find(e => e.id === activeEngine)?.label || 'Seedance';
          const cleanErr = cleanErrorMessage(err.message || `${label} engine failed.`, label);
          setErrorMsg(cleanErr);
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_video_generation');
        } finally {
          setStatus(prev => (prev === 'generating' || prev === 'polling' ? 'idle' : prev));
          setPollMsg('');
        }
      } else if (resolvedEngine === 'omni-motion' || resolvedEngine === 'motion-easy') {
        const tempId = tempItems[0].id;
        try {
          const rawInputUrl = overrideOptions?.image || overrideOptions?.input_url || motionSubjectImage || motionSubjectPreview || firstFrameImage;
          const rawVideoUrl = overrideOptions?.refVideo || overrideOptions?.video_url || motionRefVideo || motionRefVideoPreview || omniRefVideoPreview;

          const [resolvedInputUrl, resolvedVideoUrl] = await Promise.all([
            rawInputUrl ? resolveBlobToBase64(rawInputUrl) : null,
            rawVideoUrl ? resolveBlobToBase64(rawVideoUrl) : null
          ]);

          if (!resolvedInputUrl || !resolvedVideoUrl) {
            throw new Error("Motion Control Easy requires both a Subject Reference Image and a 10s Motion Reference Video.");
          }

          const reqDuration = 10; // Fixed 10s for Motion Control Easy
          const reqMode = overrideOptions?.resolution || overrideOptions?.mode || motionMode || '720p';
          const validRes = (reqMode === 'pro' || reqMode === '1080p') ? '1080p' : '720p';
          const reqAspectRatio = overrideOptions?.aspectRatio !== undefined ? overrideOptions.aspectRatio : activeRatio;

          setPollMsg("Synthesizing Motion Control Easy (10s Transfer)...");

          const baseMotionFaceDirective = "Motion control: Retarget the exact motion and choreography from the driving video. The subject's exact face, facial structure, features, eyes, and identity must strictly match the attached subject image with 100% facial preservation and character consistency.";
          const finalMotionPrompt = compiledPrompt?.trim()
            ? (compiledPrompt.includes("facial structure") || compiledPrompt.includes("exact face") 
                ? compiledPrompt 
                : `${baseMotionFaceDirective} ${compiledPrompt}`)
            : baseMotionFaceDirective;

          const resp = await fetch(getApiUrl('/api/omni-i2v'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              image: resolvedInputUrl,
              firstFrame: resolvedInputUrl,
              refVideo: resolvedVideoUrl,
              ref_videos: [resolvedVideoUrl],
              task: 'motion_control',
              prompt: finalMotionPrompt,
              motionPrompt: finalMotionPrompt,
              duration: reqDuration,
              resolution: validRes,
              aspectRatio: reqAspectRatio,
              generateAudio: !!generateAudio,
              model: 'gemini-omni-1.2-flash',
              userId,
              projectId: activeProjectId,
              creditCost: singleCost,
              creditReason: 'cinematic_motion_control'
            })
          });

          if (!resp.ok) {
            const errText = await resp.text();
            let parsedError = `Motion Control failed (${resp.status})`;
            try {
              const parsed = JSON.parse(errText);
              if (parsed.error) parsedError = parsed.error;
            } catch (_err) {
              /* ignore parse error */
            }
            throw new Error(parsedError);
          }

          const data = await resp.json();
          const finalUrl = data.videoUrl || data.url;
          if (!finalUrl) throw new Error('Motion Control returned no video URL.');

          const finishedMotionItem = {
            id: tempId,
            type: 'video',
            url: finalUrl,
            prompt: finalMotionPrompt,
            engine: 'Motion Control Easy',
            aspectRatio: reqAspectRatio,
            aspect: reqAspectRatio,
            duration: 10,
            ts: Date.now(),
            timestamp: Date.now(),
            projectId: activeProjectId
          };

          setGallery(prev => prev.map(item => item.id === tempId ? finishedMotionItem : item));
          try {
            useAppStore.getState().addProjectAsset({
              id: finishedMotionItem.id,
              type: 'video',
              category: 'generation',
              url: finalUrl,
              prompt: finishedMotionItem.prompt,
              name: 'Motion Control Easy (10s)',
              engine: 'Motion Control Easy',
              aspect: reqAspectRatio,
              projectId: activeProjectId
            }, activeProjectId);
          } catch (_err) {
            /* ignore */
          }

          setStatus('idle');
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast("Motion Control Easy video generated successfully!", "success");
          return;
        } catch (err) {
          setGallery(prev => prev.filter(item => item.id !== tempId));
          setStatus('error');
          const cleanErr = cleanErrorMessage(err.message || 'Motion Control Easy failed.');
          setErrorMsg(cleanErr);
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_video_generation');
        } finally {
          setStatus(prev => (prev === 'generating' || prev === 'polling' ? 'idle' : prev));
          setPollMsg('');
        }
      } else if (resolvedEngine === 'kling-motion') {
        const tempId = tempItems[0].id;
        try {
          const rawInputUrl = overrideOptions?.image || overrideOptions?.input_url || motionSubjectImage || motionSubjectPreview || firstFrameImage;
          const rawVideoUrl = overrideOptions?.refVideo || overrideOptions?.video_url || motionRefVideo || motionRefVideoPreview || omniRefVideoPreview;

          const [resolvedInputUrl, resolvedVideoUrl] = await Promise.all([
            rawInputUrl ? resolveBlobToBase64(rawInputUrl) : null,
            rawVideoUrl ? resolveBlobToBase64(rawVideoUrl) : null
          ]);

          if (!resolvedInputUrl || !resolvedVideoUrl) {
            throw new Error("Kling Motion Control requires both a Subject Image and a Motion Reference Video.");
          }

          const klingMode = (motionMode === 'pro' || motionMode === '1080p' || resolution === '1080p') ? '1080p' : '720p';
          const klingDuration = Math.max(3, Math.min(30, Math.round(Number(motionRefVideoDuration) || duration || 5)));

          setPollMsg("Creating Kling Motion Control Task...");

          const resp = await fetch(getApiUrl('/api/video/kling-motion'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              input_url: resolvedInputUrl,
              video_url: resolvedVideoUrl,
              prompt: compiledPrompt || "No distortion, the character's movements are consistent with the video.",
              mode: klingMode,
              character_orientation: characterOrientation || 'video',
              duration: klingDuration,
              aspectRatio: activeRatio,
              userId,
              creditCost: singleCost,
              creditReason: `kling_motion_${klingMode}`
            })
          });

          if (!resp.ok) {
            const errJson = await resp.json().catch(() => ({}));
            throw new Error(errJson.error || 'Failed to submit Kling Motion Control task.');
          }

          const data = await resp.json();
          const taskId = data.requestId;
          if (!taskId) throw new Error('No task ID returned for Kling Motion Control.');

          await pollKlingTask(taskId, compiledPrompt || 'Kling Motion Control', activeRatio, 'kling-motion', tempId);
        } catch (err) {
          setGallery(prev => prev.filter(item => item.id !== tempId));
          setStatus('error');
          const cleanErr = cleanErrorMessage(err.message || 'Kling Motion Control failed.');
          setErrorMsg(cleanErr);
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_video_generation');
        } finally {
          setStatus(prev => (prev === 'generating' || prev === 'polling' ? 'idle' : prev));
          setPollMsg('');
        }
      } else if (resolvedEngine === 'remix-motion-transfer') {
        const tempId = tempItems[0].id;
        try {
          const rawVid = overrideOptions?.video_url || motionRefVideo || motionRefVideoPreview || omniRefVideoPreview;
          const rawImgs = overrideOptions?.image_urls || (motionSubjectImage ? [motionSubjectImage] : [motionSubjectPreview]);

          const [resolvedVid, resolvedImgs] = await Promise.all([
            rawVid ? resolveBlobToBase64(rawVid) : null,
            Promise.all((rawImgs || []).filter(Boolean).map(img => resolveBlobToBase64(img)))
          ]);

          if (!resolvedVid || resolvedImgs.length === 0) {
            throw new Error("Remix Motion Transfer requires a Source Motion Video and at least 1 Reference Image.");
          }

          const resp = await fetch(getApiUrl('/api/remix/motion-transfer'), {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'x-user-id': userId || 'anon'
            },
            body: JSON.stringify({
              prompt: compiledPrompt || overridePrompt || '',
              video_url: resolvedVid,
              image_urls: resolvedImgs.filter(Boolean),
              resolution: overrideOptions?.resolution || resolution || '720p',
              userId,
              creditCost: singleCost
            })
          });

          const data = await resp.json();
          if (!resp.ok) throw new Error(data.error || 'Remix Motion Transfer failed.');

          let finalUrl = data.videoUrl || data.originalUrl;
          if (!finalUrl && data.requestId) {
            setStatus('polling');
            for (let i = 0; i < 200; i++) {
              await new Promise(r => setTimeout(r, 4500));
              const elapsed = Math.round((i + 1) * 4.5);
              setPollMsg(`Synthesizing Motion Transfer... (${elapsed}s)`);
              try {
                const sResp = await fetch(getApiUrl(`/api/remix/status/${data.requestId}`));
                if (!sResp.ok) continue;
                const sData = await sResp.json();
                if (sData.status === 'completed') {
                  finalUrl = sData.videoUrl || sData.url;
                  break;
                }
                if (sData.status === 'failed' || sData.status === 'nsfw') {
                  throw new Error(sData.error || 'Motion Transfer failed.');
                }
              } catch (pollErr) {
                if (pollErr.message && (pollErr.message.includes('failed') || pollErr.message.includes('Safety') || pollErr.message.includes('policy'))) {
                  throw pollErr;
                }
              }
            }
          }

          if (!finalUrl) throw new Error(data.error || 'No video URL returned from Remix Engine.');

          setGallery(prev => prev.map(item => item.id === tempId ? {
            ...item,
            loading: false,
            status: 'completed',
            url: finalUrl
          } : item));

          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast("Genjutsu Motion Transfer video rendered!", "success");
        } catch (err) {
          setGallery(prev => prev.filter(item => item.id !== tempId));
          setStatus('error');
          const cleanErr = cleanErrorMessage(err.message || 'Remix Motion Transfer failed.');
          setErrorMsg(cleanErr);
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_video_generation');
        } finally {
          setStatus(prev => (prev === 'generating' || prev === 'polling' ? 'idle' : prev));
          setPollMsg('');
        }
      } else if (resolvedEngine === 'kling/v3-turbo-image-to-video') {
        const tempId = tempItems[0].id;
        try {
          if (variationCount > 1) {
            const showToast = useAppStore.getState().showToast;
            if (showToast) showToast("Kling currently supports 1 variation per request. Processing 1.", "info");
          }

          const rawStart = firstFrameImage || omniFirstFrameImage;
          const rawEnd = lastFrameImage || omniLastFrameImage;
          const [resolvedStart, resolvedEnd] = await Promise.all([
            rawStart ? resolveBlobToBase64(rawStart) : null,
            rawEnd ? resolveBlobToBase64(rawEnd) : null
          ]);

          const resp = await fetch(getApiUrl('/api/kling/generate'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: 'kling/v3-turbo-image-to-video',
              prompt: compiledPrompt,
              firstFrame: resolvedStart || undefined,
              lastFrame: resolvedEnd || undefined,
              duration,
              resolution,
              userId,
              creditCost: singleCost,
              creditReason: 'cinematic_video_generation'
            })
          });

          const json = await resp.json();
          if (!resp.ok) throw new Error(json.error || 'Kling task initialization failed.');

          const taskId = json.requestId;
          if (!taskId) throw new Error('No task ID returned from backend.');

          await pollKlingTask(taskId, compiledPrompt, activeRatio, activeEngine, tempId);
        } catch (err) {
          setGallery(prev => prev.filter(item => item.id !== tempId));
          setStatus('error');
          const cleanErr = cleanErrorMessage(err.message || 'Kling engine failed.');
          setErrorMsg(cleanErr);
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_video_generation');
        } finally {
          setStatus(prev => (prev === 'generating' || prev === 'polling' ? 'idle' : prev));
          setPollMsg('');
        }
      }
    } finally {
      clearTimeout(submitLockTimer);
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleClearGallery = () => {
    if (window.confirm('Clear entire cinema gallery?')) setGallery([]);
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

  // Extend an existing video clip with Omni 1.1 Flash
  const handleExtendVideo = useCallback((item) => {
    if (!item) return;
    setExtensionSourceVideo(item);
    setPanelTab('omni-multi');
    setShowSidePanel(true);
    const showToast = useAppStore.getState().showToast;
    if (showToast) {
      showToast("Loaded clip into Video Extension Panel (+4s / +8s)", "info");
    }
  }, [setExtensionSourceVideo]);

  // Omni Flash Video Extension Handler (+4s = 20⚡, +8s = 40⚡)
  const handleExtensionGenerate = useCallback(async (overrideOpts = {}) => {
    const targetSource = overrideOpts?.sourceVideo || extensionSourceVideo;
    if (!targetSource) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Please select a source video to extend.", "error");
      return;
    }

    const rawVideo = typeof targetSource === 'string'
      ? targetSource
      : (targetSource?.url || targetSource?.videoUrl || targetSource?.data || targetSource?.imageUrl);

    if (!rawVideo) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Source video URL not found.", "error");
      return;
    }

    const resolvedVideoSrc = resolveUrl(rawVideo);

    const durSec = Number(overrideOpts?.duration || extensionDuration) || 4;
    const requiredCredits = getOmniFlashRatePerSec(overrideOpts?.resolution || resolution || '720p') * durSec;
    if (userCredits < requiredCredits) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) {
        showToast(`Insufficient credits. Extension requires ${requiredCredits}⚡.`, "error", {
          label: "⚡ Top Up Credits",
          onClick: () => {
            const setTab = useAppStore.getState().setActiveTab;
            if (setTab) setTab('pricing');
          }
        });
      }
      return;
    }

    setIsSubmitting(true);
    isSubmittingRef.current = true;
    const extLockTimer = setTimeout(() => {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }, 8000);
    setStatus('generating');
    setPollMsg(`Extending video by +${durSec}s with Omni Flash...`);

    const finalPrompt = (overrideOpts?.prompt !== undefined ? overrideOpts.prompt : (extensionPrompt || promptText || ''))?.trim();
    const tempId = `temp-extension-${Date.now()}`;
    const tempItem = {
      id: tempId,
      type: 'video',
      loading: true,
      prompt: finalPrompt ? `Extension (+${durSec}s): ${finalPrompt}` : `Extension (+${durSec}s) Continuous Scene`,
      aspect: targetSource?.aspect || aspectRatio || '16:9',
      ts: Date.now(),
      projectId: activeProjectId
    };
    setGallery(prev => [tempItem, ...prev]);
    galleryContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const spendResult = await spendShorts(userId, requiredCredits, 'omni_video_extension');
      if (!spendResult?.success) {
        throw new Error('Failed to authorize credit deduction.');
      }

      let cleanVideoUrl = rawVideo || resolvedVideoSrc;
      if (typeof cleanVideoUrl === 'string' && cleanVideoUrl.includes('proxy-image?url=')) {
        const match = cleanVideoUrl.match(/[?&]url=([^&]+)/);
        if (match) cleanVideoUrl = decodeURIComponent(match[1]);
      }
      const resolvedVideo = await resolveBlobToBase64(cleanVideoUrl);
      if (!resolvedVideo) {
        throw new Error('Failed to resolve source video file for extension.');
      }

      const rawImgs = overrideOpts?.images || [];
      const resolvedOmniImgs = (await Promise.all(
        (rawImgs || []).filter(Boolean).map(img => resolveBlobToBase64(resolveUrl(img)))
      )).filter(Boolean);

      const resp = await fetch(getApiUrl('/api/omni-i2v'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          video: resolvedVideo,
          sourceVideo: resolvedVideo,
          task: 'extend',
          duration: durSec,
          prompt: finalPrompt,
          motionPrompt: finalPrompt,
          ref_images: resolvedOmniImgs,
          resolution: resolution === '4k' ? '1080p' : resolution,
          generateAudio: generateAudio,
          model: 'gemini-omni-1.2-flash',
          userId,
          projectId: activeProjectId,
          creditReason: 'omni_video_extension'
        })
      });

      if (!resp.ok) {
        const errText = await resp.text();
        let parsedError = `Extension failed (${resp.status})`;
        try {
          const parsed = JSON.parse(errText);
          if (parsed.error) parsedError = parsed.error;
        } catch (_) {
          // Ignore non-JSON text body error
        }
        throw new Error(parsedError);
      }

      const data = await resp.json();
      if (!data.videoUrl) throw new Error('Omni Extension returned no videoUrl.');

      const finishedItem = {
        id: tempId,
        type: 'video',
        url: data.videoUrl,
        prompt: finalPrompt ? `Extended (+${durSec}s): ${finalPrompt}` : `Extended Scene (+${durSec}s)`,
        engine: 'Omni Flash Extension',
        aspect: targetSource?.aspect || aspectRatio || '16:9',
        ts: Date.now(),
        projectId: activeProjectId
      };

      setGallery(prev => prev.map(item => item.id === tempId ? finishedItem : item));
      try {
        useAppStore.getState().addProjectAsset({
          id: finishedItem.id,
          type: 'video',
          category: 'generation',
          url: data.videoUrl,
          prompt: finishedItem.prompt,
          name: `Extended (+${durSec}s)`,
          engine: 'Omni Flash Extension',
          aspect: finishedItem.aspect,
          projectId: activeProjectId
        });
      } catch (_) {
        /* ignore */
      }
      setExtensionSourceVideo(finishedItem);
      setStatus('idle');
      setPollMsg('');
      refreshShorts();
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(`Video successfully extended by +${durSec}s!`, "success");
    } catch (err) {
      console.error('[CinematicStudio] Extension error:', err);
      setGallery(prev => prev.filter(item => item.id !== tempId));
      setStatus('error');
      setPollMsg('');
      const cleanErr = err.message || 'Video extension failed.';
      setErrorMsg(cleanErr);
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(cleanErr, "error");
      try {
        await refundShorts(userId, requiredCredits, 'omni_video_extension_failed');
        refreshShorts();
      } catch (refErr) {
        console.warn('[CinematicStudio] Refund error:', refErr);
      }
    } finally {
      clearTimeout(extLockTimer);
      setIsSubmitting(false);
      isSubmittingRef.current = false;
    }
  }, [
    extensionSourceVideo,
    extensionDuration,
    extensionPrompt,
    promptText,
    userCredits,
    aspectRatio,
    activeProjectId,
    userId,
    resolution,
    generateAudio,
    spendShorts,
    refundShorts,
    refreshShorts,
    setExtensionSourceVideo
  ]);

  // Omni Flash Video Edit Handler (Gemini Omni Flash 1.1 Preview - task: 'edit')
  const handleOmniEditGenerate = useCallback(async (overrideOpts = {}) => {
    const targetSource = overrideOpts?.sourceVideo || motionRefVideo || motionRefVideoPreview;
    if (!targetSource) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Please select a source video to edit.", "error");
      return;
    }

    const rawVideo = typeof targetSource === 'string'
      ? targetSource
      : (targetSource?.url || targetSource?.videoUrl || targetSource?.data || targetSource?.imageUrl);

    if (!rawVideo) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Source video URL not found.", "error");
      return;
    }

    const durSec = Number(overrideOpts?.duration || duration || 5);
    const requiredCredits = getOmniFlashRatePerSec(overrideOpts?.resolution || resolution || '720p') * durSec;

    if (userCredits < requiredCredits) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) {
        showToast(`Insufficient credits. Video Edit requires ${requiredCredits}⚡.`, "error", {
          label: "⚡ Top Up Credits",
          onClick: () => {
            const setTab = useAppStore.getState().setActiveTab;
            if (setTab) setTab('pricing');
          }
        });
      }
      return;
    }

    const finalPrompt = (overrideOpts?.prompt !== undefined ? overrideOpts.prompt : promptText)?.trim();
    if (!finalPrompt) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Please describe what to edit or replace in the video.", "error");
      return;
    }

    const tempId = `temp-edit-${Date.now()}`;
    const tempItem = {
      id: tempId,
      type: 'video',
      status: 'generating',
      loading: true,
      prompt: `Omni 1.2 Edit: ${finalPrompt}`,
      aspect: targetSource?.aspect || targetSource?.aspectRatio || aspectRatio || '16:9',
      aspectRatio: targetSource?.aspect || targetSource?.aspectRatio || aspectRatio || '16:9',
      timestamp: Date.now(),
      projectId: activeProjectId
    };

    setGallery(prev => [tempItem, ...prev]);
    galleryContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const spendResult = await spendShorts(userId, requiredCredits, 'omni_video_edit');
      if (!spendResult?.success) {
        throw new Error('Failed to authorize credit deduction.');
      }

      const resolvedVideo = await resolveBlobToBase64(rawVideo);
      if (!resolvedVideo) {
        throw new Error('Failed to resolve source video file for editing.');
      }

      const rawImgs = overrideOpts?.images || [];
      const resolvedOmniImgs = (await Promise.all(
        (rawImgs || []).filter(Boolean).map(img => resolveBlobToBase64(img))
      )).filter(Boolean);

      const resp = await fetch(getApiUrl('/api/omni-i2v'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          video: resolvedVideo,
          sourceVideo: resolvedVideo,
          task: 'edit',
          duration: durSec,
          prompt: finalPrompt,
          motionPrompt: finalPrompt,
          ref_images: resolvedOmniImgs,
          resolution: resolution === '4k' ? '1080p' : resolution,
          generateAudio: generateAudio,
          model: 'gemini-omni-1.2-flash',
          userId,
          projectId: activeProjectId,
          creditReason: 'omni_video_edit'
        })
      });

      if (!resp.ok) {
        const errText = await resp.text();
        let parsedError = `Video Edit failed (${resp.status})`;
        try {
          const parsed = JSON.parse(errText);
          if (parsed.error) parsedError = parsed.error;
        } catch (_) {
          // Ignore
        }
        throw new Error(parsedError);
      }

      const data = await resp.json();
      if (!data.videoUrl) throw new Error('Omni Video Edit returned no videoUrl.');

      const finishedItem = {
        ...tempItem,
        id: data.videoId || tempId,
        url: data.videoUrl,
        videoUrl: data.videoUrl,
        status: 'completed',
        loading: false
      };

      setGallery(prev => prev.map(item => item.id === tempId ? finishedItem : item));
      try {
        useAppStore.getState().addProjectAsset({
          type: 'video',
          category: 'generation',
          url: data.videoUrl,
          prompt: finalPrompt,
          name: finalPrompt?.slice(0, 30) || 'Omni Video Edit',
          engine: 'Omni Flash Edit',
          aspect: tempItem.aspectRatio,
          projectId: activeProjectId
        });
      } catch (_) {
        /* ignore */
      }

      // Save to Supabase assets
      try {
        fetch(getApiUrl('/api/save-asset'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: data.videoUrl,
            type: 'video',
            prompt: finalPrompt,
            aspect: tempItem.aspectRatio,
            engine: 'gemini-omni-1.2-flash',
            userId,
            projectId: activeProjectId
          })
        }).catch(e => console.debug('[CinematicStudio] Save asset fallback:', e));
      } catch (saveErr) {
        console.warn('[CinematicStudio] Save asset error:', saveErr);
      }

      if (refreshShorts) refreshShorts();
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Omni 1.2 Video Edit finished successfully!", "success");
    } catch (err) {
      console.error('[CinematicStudio] Video Edit error:', err);
      if (refreshShorts) refreshShorts();
      setGallery(prev => prev.filter(item => item.id !== tempId));
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(`Video Edit failed: ${err.message}`, "error");
    }
  }, [
    motionRefVideo,
    motionRefVideoPreview,
    duration,
    userCredits,
    promptText,
    aspectRatio,
    activeProjectId,
    userId,
    spendShorts,
    refreshShorts,
    resolution,
    generateAudio
  ]);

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
    gallery,
    galleryContainerRef,
    galleryLSKey,
    generateAudio,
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
    setGallery,
    setGenerateAudio,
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
