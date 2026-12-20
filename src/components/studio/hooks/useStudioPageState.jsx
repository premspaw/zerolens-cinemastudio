import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useAppStore, inferStudioFolder } from '../../../store';
import { supabase } from '../../../lib/supabase';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { useMcpLiveEvents } from '../../../hooks/useMcpLiveEvents';
import { SHORTS_COST, getOmniFlashRatePerSec } from '../../../config/shortsConfig';
import { filmCredits, isVivixVideoModel, VIVIX_AUTO_MODEL_ID, VIVIX_MAX_MOTION_BYTES } from '../../../config/vivixVideo';
import { buildCinemaVideoRequest, cinemaVideoEngineLabel, isHappyWanVideoModel, isMuseVideoModel, prepareStudioVideoRequest } from '../../../config/cinemaVideoEngines';
import { applyCinemaAudioPreferences, resolveEffectiveGenerateAudio } from '../../../config/cinemaAudioPrompt';
import { extractVideoFrame, downloadDirect, getVideoDuration } from '../../../lib/videoUtils';
import { saveMediaToGallery } from '../../../features/ZeroEdits/utils/mobileGallerySave';
import { sanitizeUserErrorMessage } from '../../../utils/errorSanitizer';
import { ensureSignedInOrRedirect } from '../../../utils/authRedirect';
import {
  getNormalizedPath,
  deduplicateGallery,
  extractItemTimestamp,
  formatRelativeTime
} from '../studioHelpers';

const DEFAULT_STAGED_REF_BOARD = {
  characters: [], locations: [], wardrobes: [], props: [], moods: [],
  ref_images: [], ref_videos: [], ref_audios: []
};

function readStudioRefBoard(ownerId) {
  try {
    const key = `zl_studio_ref_board_${ownerId && ownerId !== 'anon' ? ownerId : 'anon'}`;
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    return Object.fromEntries(Object.keys(DEFAULT_STAGED_REF_BOARD).map(category => [
      category,
      Array.isArray(saved?.[category]) ? saved[category] : []
    ]));
  } catch {
    return { ...DEFAULT_STAGED_REF_BOARD };
  }
}

function readStudioGalleryCache(ownerId) {
  try {
    const keys = ownerId && ownerId !== 'anon'
      ? [`cinematic_studio_gallery_${ownerId}`]
      : ['cs_studio_gallery', 'cs_gallery'];
    let cached = null;
    for (const key of keys) {
      cached = localStorage.getItem(key);
      if (cached) break;
    }
    const parsed = cached ? JSON.parse(cached) : [];
    const filtered = (Array.isArray(parsed) ? parsed : []).filter(item => {
      if (!item?.url || item.status === 'failed' || item.status === 'error') return false;
      const itemId = String(item.id || '');
      const itemUrl = String(item.url || '');
      if (item.type === 'reference_upload') return false;
      if (itemId.startsWith('default_') || itemUrl.includes('landing-assets') || itemUrl.includes('/uploads/') || itemUrl.includes('/reference/')) return false;
      return inferStudioFolder(item) === 'cinema';
    });
    return deduplicateGallery(filtered);
  } catch {
    return [];
  }
}

function readStudioDismissedIds(ownerId) {
  try {
    const key = `zl_studio_dismissed_ids_${ownerId && ownerId !== 'anon' ? ownerId : 'anon'}`;
    return new Set(JSON.parse(localStorage.getItem(key) || '[]').map(String));
  } catch {
    return new Set();
  }
}

export function useStudioPageState() {
  const { userProfile, updateShortsBalance, fetchUnifiedGallery } = useAppStore();
  const setShowingAuthModal = useAppStore(state => state.setShowingAuthModal);
  const userId = userProfile?.id || null;
  const userCredits = useAppStore(state => state.userShorts) ?? 0;
  const spendShorts = useAppStore(state => state.spendShorts);
  const refreshShorts = useAppStore(state => state.fetchBalance);

  useEffect(() => {
    if (typeof refreshShorts === 'function') {
      refreshShorts(userId);
    }
  }, [refreshShorts, userId]);

  // Video Extension States for Gemini Omni 1.1 Flash
  const storeExtensionSourceVideo = useAppStore(state => state.extensionSourceVideo);
  const storeSetExtensionSourceVideo = useAppStore(state => state.setExtensionSourceVideo);
  const [localExtensionSourceVideo, setLocalExtensionSourceVideo] = useState(null);
  const extensionSourceVideo = storeExtensionSourceVideo || localExtensionSourceVideo;
  const setExtensionSourceVideo = useCallback((video) => {
    setLocalExtensionSourceVideo(video);
    if (storeSetExtensionSourceVideo) storeSetExtensionSourceVideo(video);
  }, [storeSetExtensionSourceVideo]);

  const [extensionDuration, setExtensionDuration] = useState(4);
  const [extensionPrompt, setExtensionPrompt] = useState('');

  const checkAuthAndRun = useCallback((fn) => {
    if (!userId) {
      if (setShowingAuthModal) setShowingAuthModal(true);
      return;
    }
    fn();
  }, [userId, setShowingAuthModal]);

  // Active Engine & Mode State
  const [activeEngine, setActiveEngine] = useState('magi-2');
  const [activeTab, setActiveTab] = useState('video');
  const [panelTab, setPanelTab] = useState('magi-2'); // 'magi-2' | 'omni-multi' | 'seedance' | 'seedance-2.5' | 'transition' | 'remix' | 'motion'

  // Input & Parameter States
  const [promptText, setPromptText] = useState('');
  const [omniPromptText, setOmniPromptText] = useState('');
  const [duration, setDuration] = useState(5);
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [resolution, setResolution] = useState('720p');
  const [generateAudio, setGenerateAudio] = useState(true);
  const [generateMusic, setGenerateMusicState] = useState(() => {
    try { return localStorage.getItem('cs_generateMusic') === 'true'; } catch { return false; }
  });
  const setGenerateMusic = useCallback((val) => {
    setGenerateMusicState((prev) => {
      const next = typeof val === 'function' ? Boolean(val(prev)) : Boolean(val);
      try { localStorage.setItem('cs_generateMusic', String(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);
  const [omniTask, setOmniTask] = useState('auto');

  // Keyframe Conditioning States
  const [firstFrameImage, setFirstFrameImage] = useState('');
  const [firstFramePreview, setFirstFramePreview] = useState('');
  const [lastFrameImage, setLastFrameImage] = useState('');
  const [lastFramePreview, setLastFramePreview] = useState('');

  // Omni Flash Specific Conditioning
  const [omniFirstFrameImage, setOmniFirstFrameImage] = useState('');
  const [omniFirstFramePreview, setOmniFirstFramePreview] = useState('');
  const [omniLastFrameImage, setOmniLastFrameImage] = useState('');
  const [omniLastFramePreview, setOmniLastFramePreview] = useState('');
  const [omniRefImages, setOmniRefImages] = useState(['', '', '', '', '']);
  const [omniRefPreviews, setOmniRefPreviews] = useState(['', '', '', '', '']);
  const [omniMultiImages, setOmniMultiImages] = useState(['', '', '', '']);
  const [omniMultiVideos, setOmniMultiVideos] = useState(['', '', '']);
  const [omniRefVideoPreview, setOmniRefVideoPreview] = useState('');
  const [omniRefVideoDuration, setOmniRefVideoDuration] = useState(0);
  const lastGenerateTimestampRef = useRef(0);

  // Kling 3.0 Motion Control Conditioning States
  const [motionSubjectImage, setMotionSubjectImage] = useState('');
  const [motionSubjectPreview, setMotionSubjectPreview] = useState('');
  const [motionRefVideo, setMotionRefVideo] = useState('');
  const [motionRefVideoPreview, setMotionRefVideoPreview] = useState('');
  const [motionRefVideoDuration, setMotionRefVideoDuration] = useState(5);
  const [motionMode, setMotionMode] = useState('720p');
  const [characterOrientation, setCharacterOrientation] = useState('video');
  const [backgroundSource, setBackgroundSource] = useState('input_video');

  // Upload Reference Target
  const [uploadTarget, setUploadTarget] = useState(null);
  const fileInputRef = useRef(null);
  const [isUploading, setIsUploading] = useState(false);

  // Reference Board States
  const [showRefBoard, setShowRefBoard] = useState(false);
  const [stagedRefBoard, setStagedRefBoard] = useState(() => readStudioRefBoard(userId));
  const [savedRefBoard, setSavedRefBoard] = useState(() => readStudioRefBoard(userId));
  const [showLibPicker, setShowLibPicker] = useState(false);
  const [libPickerTarget, setLibPickerTarget] = useState(null);
  const [activeRefUploadCategory, setActiveRefUploadCategory] = useState(null);
  const refUploadInputRef = useRef(null);
  const [seedanceRefs, setSeedanceRefs] = useState({ ref_images: [], ref_videos: [], ref_audios: [] });

  // Projects / Folders State from useAppStore
  const projects = useAppStore(state => state.projects || [{ id: 'default', name: 'Default Project' }]);
  const setProjects = useAppStore(state => state.setProjects);
  const activeProjectId = useAppStore(state => state.activeProjectId || 'default');
  const setActiveProjectId = useAppStore(state => state.setActiveProjectId);
  const [showProjectDropdown, setShowProjectDropdown] = useState(false);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');

  // ─── GALLERY STATE (IDENTICAL TO CINEMA STUDIO) ───────────────────
  const galleryLSKey = userId && userId !== 'anon' ? `cinematic_studio_gallery_${userId}` : 'cs_studio_gallery';
  const [gallery, setGallery] = useState(() => readStudioGalleryCache(userId));
  const [galleryOwnerId, setGalleryOwnerId] = useState(userId);

  // Dismissed/deleted item IDs — prevents failed/policy cards from being re-added by
  // background polling or zerolens_gallery_updated re-syncs after the user dismisses them.
  const dismissedIdsRef = useRef(readStudioDismissedIds(userId));
  useEffect(() => {
    if (galleryOwnerId === userId) return;
    setGalleryOwnerId(userId);
    dismissedIdsRef.current = readStudioDismissedIds(userId);
    setGallery(readStudioGalleryCache(userId));
    const refBoard = readStudioRefBoard(userId);
    setSavedRefBoard(refBoard);
    setStagedRefBoard(refBoard);
  }, [galleryOwnerId, userId]);
  useEffect(() => {
    const dismissed = dismissedIdsRef.current;
    if (dismissed.size && gallery.some(i => i && dismissed.has(String(i.id)))) {
      setGallery(prev => prev.filter(i => !i || !dismissed.has(String(i.id))));
    }
  }, [gallery]);

  // Debounced gallery persistence to localStorage — guarantees generated videos NEVER disappear
  useEffect(() => {
    if (galleryOwnerId !== userId) return;
    const timer = setTimeout(() => {
      try {
        const persistable = gallery.filter(item => item && !item.loading && item.status !== 'generating' && item.status !== 'failed' && item.status !== 'error' && item.url && !item.url.startsWith('blob:') && inferStudioFolder(item) === 'cinema');
        const json = JSON.stringify(persistable.slice(0, 100));
        localStorage.setItem(galleryLSKey, json);
        if (!userId || userId === 'anon') localStorage.setItem('cs_gallery', json);
      } catch (_) {
        /* ignore */
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [gallery, galleryLSKey, galleryOwnerId, userId]);

  // Fetch previously generated assets from server on mount & userId change
  const [isGalleryLoading, setIsGalleryLoading] = useState(false);
  const fetchAssets = useCallback(async () => {
    if (!userId || userId === 'anon') return;
    setIsGalleryLoading(true);
    try {
      if (typeof fetchUnifiedGallery === 'function') {
        fetchUnifiedGallery(userId, true);
      }
      let resp = await fetch(getApiUrl(`/api/list-assets?userId=${userId}`));
      if (!resp.ok) {
        resp = await fetch(getApiUrl(`/api/ugc/assets/${userId}`));
      }
      if (!resp.ok) return;
      const data = await resp.json();
      if (data.assets && Array.isArray(data.assets)) {
        const loadedAssets = data.assets
          .filter(asset => {
            if (asset.type === 'reference_upload') return false;
            const url = asset.url || '';
            if (url.includes('/uploads/') || url.includes('/reference/')) return false;
            // STRICT STUDIO ISOLATION: Only cinema creations
            return inferStudioFolder(asset) === 'cinema';
          })
          .map(asset => {
            const isVid = asset.type === 'video' || (typeof asset.url === 'string' && (asset.url.includes('.mp4') || asset.url.includes('.webm') || asset.url.includes('.mov')));
            return {
              id: asset.id,
              type: isVid ? 'video' : 'image',
              url: asset.url,
              prompt: asset.prompt || asset.name || '',
              engine: asset.engine || (isVid ? 'Veo 3.1' : 'Nano Banana 2'),
              aspect: asset.aspect || asset.aspectRatio || '16:9',
              aspectRatio: asset.aspect || asset.aspectRatio || '16:9',
              timestamp: extractItemTimestamp(asset),
              ts: extractItemTimestamp(asset),
              projectId: asset.projectId || 'default',
              status: 'completed'
            };
          });

        if (loadedAssets.length > 0) {
          setGallery(prev => {
            const existingUrls = new Set(prev.map(item => getNormalizedPath(item.url)).filter(Boolean));
            const existingIds = new Set(prev.map(item => String(item.id)));
            const newFromServer = loadedAssets.filter(asset => {
              const normPath = getNormalizedPath(asset.url);
              return !existingIds.has(String(asset.id)) && (!normPath || !existingUrls.has(normPath));
            });
            return deduplicateGallery([...prev, ...newFromServer]);
          });
        }
      }
    } catch (err) {
      console.error("[StudioPage] Failed to fetch assets for gallery:", err);
    } finally {
      setIsGalleryLoading(false);
    }
  }, [userId, fetchUnifiedGallery]);

  useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

  // Listen to cross-studio real-time gallery updates
  useEffect(() => {
    const handleGalleryUpdate = (e) => {
      if (e?.detail) {
        const item = e.detail;
        if (item && item.url) {
          // STRICT STUDIO ISOLATION: Only accept cinema items
          if (inferStudioFolder(item) !== 'cinema') return;
          setGallery(prev => {
            const normPath = getNormalizedPath(item.url);
            const exists = prev.some(p => String(p.id) === String(item.id) || (normPath && getNormalizedPath(p.url) === normPath));
            if (!exists) {
              return deduplicateGallery([item, ...prev]);
            }
            return prev;
          });
        }
      }
    };
    window.addEventListener('zerolens_gallery_updated', handleGalleryUpdate);
    return () => window.removeEventListener('zerolens_gallery_updated', handleGalleryUpdate);
  }, []);

  // Subscribe to Cloud MCP live events so MCP-initiated image/video/stitch jobs appear
  // immediately while generating and swap to finished media without a manual refresh.
  const handleMcpLiveJobEvent = useCallback((job) => {
    if (!job?.jobId) return;
    const showToast = useAppStore.getState().showToast;
    const dropIds = new Set([String(job.jobId)]);
    if (job.previousJobId) dropIds.add(String(job.previousJobId));

    if (job.eventType === 'started' || job.eventType === 'processing' || job.status === 'generating' || job.loading) {
      const placeholder = {
        id: job.jobId,
        status: 'generating',
        loading: true,
        type: job.type || 'video',
        prompt: job.prompt || 'Generating via Cloud MCP...',
        engine: `Cloud MCP · ${job.model || 'AI'}`,
        aspect: job.aspect || '16:9',
        aspectRatio: job.aspect || '16:9',
        timestamp: job.ts || Date.now(),
        ts: job.ts || Date.now(),
        projectId: job.projectId || 'default',
        source: 'mcp',
      };
      setGallery((prev) => {
        const filtered = prev.filter((item) => !dropIds.has(String(item.id)));
        return [placeholder, ...filtered];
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
        const completedItems = urls.map((u, idx) => {
          const isVid = job.type === 'video' || /\.(mp4|webm|mov)(\?|$)/i.test(String(u));
          return {
            id: idx === 0 ? job.jobId : `${job.jobId}_${idx}`,
            status: 'completed',
            loading: false,
            type: job.type || (isVid ? 'video' : 'image'),
            url: resolveUrl(u),
            prompt: job.prompt || 'Generated via Cloud MCP',
            engine: `Cloud MCP · ${job.model || 'AI'}`,
            aspect: job.aspect || '16:9',
            aspectRatio: job.aspect || '16:9',
            timestamp: Date.now() - idx,
            ts: Date.now() - idx,
            projectId: job.projectId || 'default',
            source: 'mcp',
          };
        });
        setGallery((prev) => {
          const withoutPlaceholder = prev.filter((item) => !dropIds.has(String(item.id)));
          return deduplicateGallery([...completedItems, ...withoutPlaceholder]);
        });
        if (showToast) {
          showToast(`Cloud MCP ${job.type || 'media'} ready in Gallery!`, 'success');
        }
      } else {
        setGallery((prev) => prev.filter((item) => !dropIds.has(String(item.id))));
      }
      if (typeof refreshShorts === 'function') refreshShorts(userId);
      fetchAssets();
      return;
    }

    if (job.eventType === 'failed') {
      setGallery((prev) => prev.filter((item) => !dropIds.has(String(item.id))));
      if (showToast) {
        showToast(`Cloud MCP generation failed: ${job.error || 'Unknown error'}`, 'error');
      }
    }
  }, [userId, refreshShorts, fetchAssets]);

  useMcpLiveEvents(userId, handleMcpLiveJobEvent);

  const activeJobs = useMemo(() => gallery.filter(i => i && (i.status === 'generating' || i.status === 'polling') && i.status !== 'failed' && i.status !== 'error' && i.status !== 'completed'), [gallery]);
  const activeJobsCount = activeJobs.length;

  const maxConcurrent = useMemo(() => {
    const tier = (userProfile?.tier || 'FREE').toUpperCase();
    if (userProfile?.role === 'admin' || userProfile?.email === 'premspaw@gmail.com' || tier === 'ADMIN_ENTERPRISE') return 16;
    if (tier === 'ENTERPRISE' || tier === 'AGENCY') return 8;
    if (tier === 'DIRECTOR') return 4;
    if (tier === 'INFLUENCER' || tier === 'STUDIO' || tier === 'PRO') return 3;
    if (tier === 'CREATOR') return 2;
    return 1;
  }, [userProfile?.tier, userProfile?.role, userProfile?.email]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const lastGenerateAtRef = useRef(0);
  const GENERATE_COOLDOWN_MS = 7000;
  const isMaxConcurrentReached = activeJobsCount >= maxConcurrent;
  const isBusy = isSubmitting || isMaxConcurrentReached;
  const [lightboxItem, setLightboxItem] = useState(null);
  const [showInpaint, setShowInpaint] = useState(false);
  const [showStoryboard, setShowStoryboard] = useState(false);
  const [showAnglesModal, setShowAnglesModal] = useState(false);
  const [angle, setAngle] = useState('eye-level');
  const [upscalingItems, setUpscalingItems] = useState({});
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => typeof window !== 'undefined' ? window.innerWidth >= 768 : true);
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' ? window.innerWidth < 768 : false);
  const [windowWidth, setWindowWidth] = useState(() => typeof window !== 'undefined' ? window.innerWidth : 1200);
  const [mobileTab, setMobileTab] = useState('controls'); // 'controls' | 'gallery'
  const [galleryFilter, setGalleryFilter] = useState('all'); // 'all' | 'video' | 'image'
  const [folderFilter, setFolderFilter] = useState('all'); // 'all' | 'studio' | 'ugc' | 'marketing' | 'avatar' | 'project_vault'
  const [aspectFilter, setAspectFilter] = useState('all'); // 'all' (All Ratio default)
  const [galleryLayout, setGalleryLayout] = useState('masonry'); // 'masonry' (Masonry default)
  const [galleryDensity, setGalleryDensity] = useState('compact'); // 'compact' (Compact default)

  useEffect(() => {
    let timer = null;
    let lastW = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const handleResize = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const w = window.innerWidth;
        if (Math.abs(w - lastW) > 8) {
          lastW = w;
          setWindowWidth(w);
          const mobile = w < 768;
          setIsMobile(prev => (prev !== mobile ? mobile : prev));
          if (!mobile) {
            setIsSidebarOpen(true);
          }
        }
      }, 80);
    };
    window.addEventListener('resize', handleResize);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const getAspectClass = useCallback((ratio) => {
    if (ratio === '9:16') return 'aspect-[9/16]';
    if (ratio === '1:1') return 'aspect-square';
    if (ratio === '4:3') return 'aspect-[4/3]';
    if (ratio === '21:9') return 'aspect-[21/9]';
    return 'aspect-[16/9]';
  }, []);

  const projectAssets = useAppStore(state => state.projectAssets);

  // Items belonging to current project (before media type or aspect ratio filters)
  const currentProjectItems = useMemo(() => {
    const dismissed = dismissedIdsRef.current;
    const assets = projectAssets || {};
    const baseItems = gallery.filter(item => {
      if (!item) return false;
      if (dismissed && dismissed.has(String(item.id))) return false;

      // Always show generating items
      if (item.status === 'generating' || item.loading) return true;

      // Project / Folder Filter
      if (activeProjectId && activeProjectId !== 'all') {
        const itemProj = item.projectId || item.folder || 'default';
        if (activeProjectId === 'default') {
          if (item.projectId && item.projectId !== 'default' && item.projectId !== 'proj_default') return false;
        } else {
          if (itemProj !== activeProjectId && item.projectId !== activeProjectId) return false;
        }
      }

      return true;
    });

    // Also pull assets from the active project in Project Box
    const activeProjectAssetList = activeProjectId === 'all'
      ? (Array.isArray(assets) ? assets : Object.values(assets).flat())
      : (Array.isArray(assets)
          ? assets.filter(a => (a.projectId || 'default') === activeProjectId)
          : (Array.isArray(assets[activeProjectId]) ? assets[activeProjectId] : []));

    const boxItems = activeProjectAssetList.map(a => {
      const aTs = extractItemTimestamp(a);
      return {
        id: a.id,
        type: a.type || 'video',
        url: a.url,
        prompt: a.prompt || a.name || 'Project Asset',
        engine: a.engine || (a.boardType ? `${a.boardType} Sheet` : 'Project Asset'),
        aspectRatio: a.aspect || a.aspectRatio || '16:9',
        aspect: a.aspect || a.aspectRatio || '16:9',
        timestamp: aTs,
        ts: aTs,
        status: 'completed',
        projectId: a.projectId || (activeProjectId === 'all' ? 'default' : activeProjectId)
      };
    });

    const seenUrls = new Set(baseItems.map(i => getNormalizedPath(i.url) || i.url).filter(Boolean));
    const seenIds = new Set(baseItems.map(i => String(i.id)));
    const merged = [...baseItems];
    boxItems.forEach(b => {
      if (dismissed && dismissed.has(String(b.id))) return;
      const normB = getNormalizedPath(b.url) || b.url;
      if (b.url && !seenUrls.has(normB) && !seenIds.has(String(b.id))) {
        merged.push(b);
        if (normB) seenUrls.add(normB);
        seenIds.add(String(b.id));
      }
    });

    return merged;
  }, [gallery, activeProjectId, projectAssets]);

  const galleryCounts = useMemo(() => {
    let all = 0;
    let video = 0;
    let image = 0;

    currentProjectItems.forEach(item => {
      if (!item) return;
      all++;
      const isVid = item.type === 'video' || (typeof item.url === 'string' && (item.url.includes('.mp4') || item.url.includes('.webm') || item.url.includes('.mov') || item.url.includes('/video/')));
      if (isVid) video++;
      else image++;
    });

    return { all, video, image };
  }, [currentProjectItems]);

  const filteredGallery = useMemo(() => {
    return currentProjectItems.filter(item => {
      if (!item) return false;

      // Always show generating items
      if (item.status === 'generating' || item.loading) return true;

      // 1. Media Type Filter (All / Video / Image)
      const isVid = item.type === 'video' || (typeof item.url === 'string' && (item.url.includes('.mp4') || item.url.includes('.webm') || item.url.includes('.mov') || item.url.includes('/video/')));
      if (galleryFilter === 'video') {
        if (!isVid) return false;
      } else if (galleryFilter === 'image') {
        if (isVid) return false;
      }

      // 2. Aspect Ratio Filter
      if (aspectFilter !== 'all') {
        const raw = (item.aspectRatio || item.aspect || '16:9').trim();
        if (aspectFilter === '16:9') {
          if (raw !== '16:9' && raw !== '21:9') return false;
        } else if (aspectFilter === '9:16') {
          if (raw !== '9:16') return false;
        } else if (aspectFilter === '1:1') {
          if (raw !== '1:1' && raw !== '4:3') return false;
        }
      }

      return true;
    });
  }, [currentProjectItems, galleryFilter, aspectFilter]);

  // Stable newest-first sequence: loading/generating items strictly float to the top
  const displayGalleryItems = useMemo(() => {
    return [...filteredGallery].sort((a, b) => {
      const aLoading = a.loading || a.status === 'generating' || a.isLoader;
      const bLoading = b.loading || b.status === 'generating' || b.isLoader;
      if (aLoading !== bLoading) return aLoading ? -1 : 1;
      return extractItemTimestamp(b) - extractItemTimestamp(a);
    });
  }, [filteredGallery]);

  // Dynamic Tight-Gap Shortest-Column Masonry Balancer (compact column counts)
  const masonryColumns = useMemo(() => {
    let count;
    if (isMobile) {
      count = windowWidth >= 420 ? 3 : 2;
    } else if (galleryDensity === 'compact') {
      count = windowWidth >= 1700 ? 6 : (windowWidth >= 1200 ? 5 : 4);
    } else {
      count = windowWidth >= 1500 ? 5 : 4;
    }

    const cols = Array.from({ length: count }, () => []);
    const heights = Array.from({ length: count }, () => 0);

    displayGalleryItems.forEach((item, idx) => {
      let targetCol;
      if (item.loading || item.status === 'generating' || item.isLoader) {
        targetCol = 0;
      } else if (idx < count) {
        targetCol = idx;
      } else {
        let minCol = 0;
        for (let c = 1; c < count; c++) {
          if (heights[c] < heights[minCol]) {
            minCol = c;
          }
        }
        targetCol = minCol;
      }
      cols[targetCol].push(item);
      const raw = (item.aspectRatio || item.aspect || '16:9').trim();
      const mult = (raw === '9:16') ? 1.7778 : (raw === '1:1' ? 1.0 : (raw === '4:3' ? 0.75 : 0.5625));
      heights[targetCol] += mult;
    });

    return cols;
  }, [displayGalleryItems, isMobile, windowWidth, galleryDensity]);

  // Helper to ensure media URLs (blob, relative, or cloud) are resolved to Base64 before sending to backend
  // Remote URLs (http/https/CDN) and data URLs do not need browser fetch; the backend handles remote fetching without CORS
  const resolveBlobToBase64 = useCallback(async (urlOrItem) => {
    if (!urlOrItem) return null;
    let url = urlOrItem;
    while (url && typeof url === 'object') {
      url = url.url || url.data || url.dataUrl || url.imageUrl || url.videoUrl || '';
    }
    if (!url || typeof url !== 'string') return null;
    if (url.includes('proxy-image?url=')) {
      const match = url.match(/[?&]url=([^&]+)/);
      if (match) url = decodeURIComponent(match[1]);
    }
    if (url.startsWith('data:') || !url.startsWith('blob:')) return url;
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = () => resolve(url);
        reader.readAsDataURL(blob);
      });
    } catch (_) {
      return url;
    }
  }, []);

  // Handle File Uploads
  const handleFileUpload = async (e) => {
    const input = e.currentTarget;
    const file = e.target.files?.[0];
    if (!file) return;
    const target = uploadTarget;
    input.value = '';
    if (!file.type.startsWith('image/') || !['first', 'last'].includes(target)) return;

    setIsUploading(true);
    try {
      const blobUrl = URL.createObjectURL(file);
      const oldPreview = target === 'first' ? firstFramePreview : lastFramePreview;
      if (oldPreview?.startsWith('blob:')) URL.revokeObjectURL(oldPreview);
      if (target === 'first') {
        setFirstFramePreview(blobUrl);
        setOmniFirstFramePreview(blobUrl);
      } else {
        setLastFramePreview(blobUrl);
        setOmniLastFramePreview(blobUrl);
      }

      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Could not read the selected image.'));
        reader.readAsDataURL(file);
      });
      if (target === 'first') {
        setFirstFrameImage(dataUrl);
        setOmniFirstFrameImage(dataUrl);
      } else {
        setLastFrameImage(dataUrl);
        setOmniLastFrameImage(dataUrl);
      }

      try {
        const resp = await fetch(getApiUrl('/api/save-asset'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageData: dataUrl,
            type: 'reference_upload',
            fileName: `frame_${Date.now()}.${file.name.split('.').pop() || 'png'}`,
            folder: 'reference',
            userId
          })
        });
        if (resp.ok) {
          const data = await resp.json();
          const publicUrl = data.url || data.path || dataUrl;
          if (target === 'first') {
            setFirstFrameImage(publicUrl);
            setOmniFirstFrameImage(publicUrl);
          } else {
            setLastFrameImage(publicUrl);
            setOmniLastFrameImage(publicUrl);
          }
        }
      } catch (saveErr) {
        console.debug('[StudioPage] Asset save fallback:', saveErr);
      }
    } catch (err) {
      console.error("File upload error:", err);
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(err.message || 'Could not upload this image.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRefBoardUpload = async (e) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    const category = activeRefUploadCategory;
    input.value = '';
    if (!file || !category || !file.type.startsWith('image/')) return;

    setIsUploading(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Could not read the selected image.'));
        reader.readAsDataURL(file);
      });
      let imageUrl = dataUrl;
      try {
        const resp = await fetch(getApiUrl('/api/save-asset'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageData: dataUrl,
            type: 'reference_upload',
            fileName: `reference_${Date.now()}.${file.name.split('.').pop() || 'png'}`,
            folder: 'reference',
            userId
          })
        });
        if (resp.ok) {
          const saved = await resp.json();
          imageUrl = saved.url || saved.path || dataUrl;
        }
      } catch (saveErr) {
        console.debug('[StudioPage] Reference upload save fallback:', saveErr);
      }

      const item = {
        id: globalThis.crypto?.randomUUID?.() || `ref_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        name: file.name.replace(/\.[^.]+$/, '').replace(/[^\w-]/g, '_') || 'Reference',
        category: category.replace(/s$/, ''),
        imageUrl
      };
      setStagedRefBoard(prev => ({
        ...DEFAULT_STAGED_REF_BOARD,
        ...prev,
        [category]: [...(prev?.[category] || []), item]
      }));
    } catch (err) {
      console.error('[StudioPage] Reference upload error:', err);
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(err.message || 'Could not upload this reference image.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSeedanceRefUpload = async (fileOrUrl, categoryId, isUrl = false) => {
    if (!fileOrUrl || !['ref_images', 'ref_videos', 'ref_audios'].includes(categoryId)) return;
    const currentItems = seedanceRefs[categoryId] || [];
    const maxItems = categoryId === 'ref_images' ? 9 : 3;
    if (currentItems.length >= maxItems) return;

    setIsUploading(true);
    try {
      let assetUrl = fileOrUrl;
      let sourceFile = null;
      if (!isUrl) {
        sourceFile = fileOrUrl;
        const expectedType = categoryId === 'ref_images' ? 'image/' : categoryId === 'ref_videos' ? 'video/' : 'audio/';
        if (!sourceFile.type.startsWith(expectedType)) throw new Error('Choose a file that matches this reference type.');
        assetUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error('Could not read the selected reference file.'));
          reader.readAsDataURL(sourceFile);
        });
        const resp = await fetch(getApiUrl('/api/save-asset'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageData: assetUrl,
            type: 'reference_upload',
            fileName: `seedance_ref_${Date.now()}_${sourceFile.name.replace(/[^\w.-]/g, '_')}`,
            folder: 'reference',
            userId
          })
        });
        if (resp.ok) {
          const saved = await resp.json();
          assetUrl = saved.url || saved.path || assetUrl;
        }
      }

      const label = categoryId === 'ref_images' ? 'IMG' : categoryId === 'ref_videos' ? 'VID' : 'AUD';
      const item = {
        id: globalThis.crypto?.randomUUID?.() || `seedref_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        name: sourceFile?.name?.replace(/\.[^.]+$/, '') || `${label}_${Date.now().toString().slice(-4)}`,
        url: assetUrl,
        imageUrl: assetUrl
      };
      setSeedanceRefs(prev => ({ ...prev, [categoryId]: [...(prev[categoryId] || []), item] }));
    } catch (err) {
      console.error('[StudioPage] Seedance reference upload error:', err);
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(err.message || 'Could not add this reference.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveSeedanceRef = (itemId, categoryId) => {
    setSeedanceRefs(prev => ({
      ...prev,
      [categoryId]: (prev[categoryId] || []).filter(item => item.id !== itemId)
    }));
  };

  const handleClearRef = (type) => {
    if (type === 'first') {
      if (firstFramePreview.startsWith('blob:')) URL.revokeObjectURL(firstFramePreview);
      setFirstFrameImage('');
      setFirstFramePreview('');
      setOmniFirstFrameImage('');
      setOmniFirstFramePreview('');
    } else if (type === 'last') {
      if (lastFramePreview.startsWith('blob:')) URL.revokeObjectURL(lastFramePreview);
      setLastFrameImage('');
      setLastFramePreview('');
      setOmniLastFrameImage('');
      setOmniLastFramePreview('');
    }
  };

  // Credit calculation (aligned with omniRoutes.js, videoRoutes.js, and realEstateVivixRoutes.js backend)
  const requiredCredits = useMemo(() => {
    if (isVivixVideoModel(activeEngine)) {
      const mayaRes = ['720p', '1080p', '1440p'].includes(resolution) ? resolution : '720p';
      const mayaDur = [5, 10, 15].includes(Number(duration)) ? Number(duration) : 5;
      return filmCredits(mayaRes, mayaDur);
    }
    if (panelTab === 'motion' || activeEngine.includes('motion') || activeEngine.includes('kling')) {
      const rate = motionMode === 'pro' ? 9 : 7;
      const dur = Math.ceil(motionRefVideoDuration || duration || 5);
      return Math.round(dur * rate);
    }
    if (panelTab === 'transition') {
      if (activeEngine.includes('omni') || activeEngine.includes('flash')) {
        return getOmniFlashRatePerSec(resolution) * (Number(duration) || 5);
      }
      const resLower = (resolution || '720p').toLowerCase();
      const isMini = activeEngine === 'seedance-mini';
      const costPerSec = isMini
        ? (resLower === '480p' ? 10 : 15)
        : (resLower === '1080p' ? 70 : (resLower === '480p' ? 15 : 30));
      return Math.ceil(costPerSec * (Number(duration) || 5));
    }
    if (panelTab === 'remix' || activeEngine.includes('remix') || activeEngine.includes('motion-transfer')) {
      const resLower = (resolution || '720p').toLowerCase();
      if (resLower === '1080p') return 12;
      if (resLower === '480p') return 5;
      return 8;
    }
    if (panelTab === 'seedance-2.5' || activeEngine === 'seedance-2.5') {
      const resLower = (resolution || '720p').toLowerCase();
      const costPerSec = resLower === '1080p' ? 70 : (resLower === '480p' ? 15 : 30);
      return Math.ceil(costPerSec * (Number(duration) || 5));
    }
    if (panelTab === 'seedance' || activeEngine.startsWith('seedan') || activeEngine === 'seedace') {
      const resLower = (resolution || '720p').toLowerCase();
      const costPerSec = (activeEngine === 'seedace') ? (resLower === '4k' ? 140 : (resLower === '1080p' ? 70 : (resLower === '480p' ? 15 : 30))) : (activeEngine === 'seedance-mini' ? (resLower === '480p' ? 10 : 15) : (resLower === '480p' ? 15 : 25));
      return Math.ceil(costPerSec * (Number(duration) || 5));
    }
    if (panelTab === 'omni' || panelTab === 'omni-multi' || activeEngine.includes('omni')) {
      return getOmniFlashRatePerSec(resolution) * (Number(duration) || 5);
    }
    return Math.round(duration * 2.5 * (generateAudio ? 1.5 : 1));
  }, [panelTab, activeEngine, resolution, generateAudio, duration, motionMode, motionRefVideoDuration]);

  const canGenerate = userCredits >= requiredCredits;

const PENDING_JOBS_TTL_MS = 45 * 60 * 1000;

const getPendingJobsKey = (uid) => `cs_pending_jobs_${uid || 'anon'}`;

const readPendingStudioJobs = (uid) => {
  try {
    const raw = localStorage.getItem(getPendingJobsKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    const fresh = parsed.filter(
      (j) => j && j.jobId && j.tempId && now - (Number(j.startedAt) || 0) < PENDING_JOBS_TTL_MS
    );
    if (fresh.length !== parsed.length) {
      localStorage.setItem(getPendingJobsKey(uid), JSON.stringify(fresh));
    }
    return fresh;
  } catch (_) {
    return [];
  }
};

const upsertPendingStudioJob = (uid, job) => {
  try {
    const existing = readPendingStudioJobs(uid).filter(
      (j) => j.tempId !== job.tempId && j.jobId !== job.jobId
    );
    localStorage.setItem(
      getPendingJobsKey(uid),
      JSON.stringify([{ ...job, startedAt: job.startedAt || Date.now() }, ...existing].slice(0, 12))
    );
  } catch (err) {
    console.debug('[StudioPage] upsertPendingStudioJob ignored:', err);
  }
};

const removePendingStudioJob = (uid, tempId, jobId = null) => {
  try {
    const remaining = readPendingStudioJobs(uid).filter(
      (j) => j.tempId !== tempId && (!jobId || j.jobId !== jobId)
    );
    localStorage.setItem(getPendingJobsKey(uid), JSON.stringify(remaining));
  } catch (err) {
    console.debug('[StudioPage] removePendingStudioJob ignored:', err);
  }
};

  // Stage local/blob/base64 references as HTTPS URLs for MAYA (Vivix W1.2 Auto)
  const stageStudioReferences = useCallback(async (sources = [], kind, label = 'MAYA') => {
    const MIME_TYPES = {
      'image/jpeg': ['image/jpeg', 'jpg'], 'image/png': ['image/png', 'png'], 'image/webp': ['image/webp', 'webp'],
      'video/mp4': ['video/mp4', 'mp4'], 'video/quicktime': ['video/mp4', 'mp4'], 'video/webm': ['video/webm', 'webm'],
      'audio/mpeg': ['audio/mpeg', 'mp3'], 'audio/mp3': ['audio/mpeg', 'mp3'],
      'audio/wav': ['audio/wav', 'wav'], 'audio/x-wav': ['audio/wav', 'wav'], 'audio/wave': ['audio/wav', 'wav'],
      'audio/mp4': ['audio/mp4', 'm4a'], 'audio/ogg': ['audio/ogg', 'ogg'], 'audio/webm': ['audio/webm', 'webm'],
    };
    const saved = [];
    for (const source of (sources || []).filter(Boolean)) {
      const rawUrl = typeof source === 'string' ? source : source?.url;
      if (!rawUrl) throw new Error(`Please reattach the ${kind} reference.`);
      const reference = await resolveBlobToBase64(rawUrl);
      if (!reference || reference.startsWith('blob:')) throw new Error(`Please reattach the ${kind} reference. Its preview has expired.`);
      if (/^https:\/\//i.test(reference)) {
        saved.push(reference);
        continue;
      }
      let dataUrl = reference;
      if (!dataUrl.startsWith('data:')) {
        const resp = await fetch(resolveUrl(reference));
        if (!resp.ok) throw new Error(`The saved ${kind} reference could not be opened.`);
        const objUrl = URL.createObjectURL(await resp.blob());
        try {
          dataUrl = await resolveBlobToBase64(objUrl);
        } finally {
          URL.revokeObjectURL(objUrl);
        }
      }
      const match = typeof dataUrl === 'string' && dataUrl.match(/^data:([^;]+);base64,(.+)$/i);
      const format = match && MIME_TYPES[match[1].toLowerCase()];
      if (!format || !format[0].startsWith(`${kind}/`)) throw new Error(`This ${kind} reference format is unsupported by ${label}.`);
      const limit = kind === 'video' ? VIVIX_MAX_MOTION_BYTES : 10 * 1024 * 1024;
      if (match[2].length > Math.ceil(limit / 3) * 4) throw new Error(`Each ${label} ${kind} reference must be ${limit / 1024 / 1024} MB or smaller.`);
      const uploadRes = await fetch(getApiUrl('/api/upload-asset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData: `data:${format[0]};base64,${match[2]}`,
          type: kind,
          folder: 'reference',
          filename: `studio-maya-${crypto.randomUUID()}.${format[1]}`,
        }),
      });
      const uploaded = await uploadRes.json().catch(() => ({}));
      if (!uploadRes.ok || !/^https:\/\//i.test(uploaded.url || '')) {
        throw new Error(uploaded.error || `${label} references need a saved HTTPS URL.`);
      }
      saved.push(uploaded.url);
    }
    return saved;
  }, [resolveBlobToBase64]);

  // Poll MAYA (Vivix W1.2 Auto) generation task until completed (persists across page refresh)
  const pollVivixTask = async (jobId, activePrompt, activeRatio, tempId, { resumed = false } = {}) => {
    const targetProj = (activeProjectId === 'all' || !activeProjectId) ? 'default' : activeProjectId;
    upsertPendingStudioJob(userId, {
      kind: 'vivix',
      jobId,
      tempId,
      prompt: activePrompt || 'MAYA Video',
      aspectRatio: activeRatio || '16:9',
      engine: 'MAYA',
      projectId: targetProj,
    });
    for (let i = 0; i < 240; i++) {
      await new Promise((r) => setTimeout(r, resumed && i === 0 ? 1200 : 5000));
      try {
        const res = await fetch(getApiUrl(`/api/cinema/vivix/jobs/${encodeURIComponent(jobId)}`));
        if (res.status === 404) {
          removePendingStudioJob(userId, tempId, jobId);
          setGallery((prev) => prev.filter((item) => item.id !== tempId));
          return;
        }
        if (!res.ok) continue;
        const json = await res.json();
        const st = String(json.status || '').toLowerCase();

        if (st === 'queued' || st === 'processing') {
          setGallery((prev) =>
            prev.map((item) =>
              item.id === tempId
                ? { ...item, statusLabel: st === 'queued' ? 'MAYA Queued...' : 'MAYA Rendering...' }
                : item
            )
          );
        }

        if (st === 'completed') {
          const url = json.url || json.videoUrl;
          if (url) {
            removePendingStudioJob(userId, tempId, jobId);
            const completedAsset = {
              id: tempId || `maya_${Date.now()}`,
              type: 'video',
              url,
              prompt: activePrompt || 'MAYA Video',
              name: activePrompt?.slice(0, 30) || 'MAYA Video',
              engine: 'MAYA',
              aspectRatio: activeRatio,
              aspect: activeRatio,
              timestamp: Date.now(),
              createdAt: Date.now(),
              status: 'completed',
              folder: 'studio',
              category: 'generation',
              projectId: targetProj,
            };
            setGallery((prev) => prev.map((item) => (item.id === tempId ? completedAsset : item)));
            try {
              fetch(getApiUrl('/api/save-asset'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  url: completedAsset.url,
                  type: 'video',
                  prompt: completedAsset.prompt,
                  engine: 'MAYA',
                  aspect: completedAsset.aspectRatio,
                  projectId: targetProj,
                  userId,
                }),
              }).catch(() => {});
            } catch (err) {
              console.debug('[StudioPage] MAYA save-asset fallback ignored:', err);
            }
            try { useAppStore.getState().addProjectAsset(completedAsset, targetProj); } catch (err) { console.debug(err); }
            try { useAppStore.getState().addUnifiedAsset(completedAsset); } catch (err) { console.debug(err); }
            try { useAppStore.getState().removeActiveGenerationJob(tempId); } catch (_) { /* ignore */ }
            if (typeof refreshShorts === 'function') refreshShorts(userId);
            useAppStore.getState().showToast?.('MAYA video rendered!', 'success');
            return;
          }
        }

        if (st === 'failed' || st === 'canceled' || st === 'cancelled') {
          removePendingStudioJob(userId, tempId, jobId);
          try { useAppStore.getState().removeActiveGenerationJob(tempId); } catch (_) { /* ignore */ }
          const errMsg = sanitizeUserErrorMessage(json.error || 'MAYA generation failed.');
          setGallery((prev) =>
            prev.map((item) =>
              item.id === tempId ? { ...item, loading: false, status: 'failed', error: errMsg } : item
            )
          );
          if (typeof refreshShorts === 'function') refreshShorts(userId);
          useAppStore.getState().showToast?.(errMsg, 'error');
          return;
        }
      } catch (err) {
        console.debug('[StudioPage] MAYA poll transient error:', err);
      }
    }
    removePendingStudioJob(userId, tempId, jobId);
  };

  // Poll Cinema engine (MAGI-2 / HappyWan / Muse 2) generation task until completed (persists across page refresh)
  const pollMagi2Task = async (jobId, activePrompt, activeRatio, tempId, { resumed = false, engine = 'Magic 2', statusPath } = {}) => {
    const targetProj = (activeProjectId === 'all' || !activeProjectId) ? 'default' : activeProjectId;
    const resolvedStatusPath = statusPath || (engine === 'Muse 2' ? '/api/muse-video/status' : '/api/magi2/status');
    upsertPendingStudioJob(userId, {
      kind: 'magi2',
      jobId,
      tempId,
      prompt: activePrompt || `${engine} Video`,
      aspectRatio: activeRatio || '16:9',
      engine,
      statusPath: resolvedStatusPath,
      projectId: targetProj,
    });
    // Patient 7s polling up to ~42 minutes (Higgsfield MAGI-2 queue + 1080p render takes time)
    for (let i = 0; i < 360; i++) {
      await new Promise((r) => setTimeout(r, resumed && i === 0 ? 1200 : 7000));
      try {
        const res = await fetch(getApiUrl(`${resolvedStatusPath}/${encodeURIComponent(jobId)}`));
        if (res.status === 404) {
          removePendingStudioJob(userId, tempId, jobId);
          setGallery((prev) => prev.filter((item) => item.id !== tempId));
          return;
        }
        if (!res.ok) continue;
        const json = await res.json();
        const st = String(json.status || '').toLowerCase();

        if (st === 'queued' && json.queuePosition > 0) {
          setGallery((prev) =>
            prev.map((item) =>
              item.id === tempId
                ? { ...item, statusLabel: `Queued (#${json.queuePosition})` }
                : item
            )
          );
        } else if (st === 'in_progress') {
          setGallery((prev) =>
            prev.map((item) =>
              item.id === tempId
                ? { ...item, statusLabel: `Rendering ${engine}` }
                : item
            )
          );
        }

        if (st === 'completed') {
          const url = json.videoUrl || json.url;
          if (url) {
            removePendingStudioJob(userId, tempId, jobId);
            const completedAsset = {
              id: tempId || `magi2_${Date.now()}`,
              type: 'video',
              url,
              prompt: activePrompt || `${engine} Video`,
              name: activePrompt?.slice(0, 30) || `${engine} Video`,
              engine,
              aspectRatio: activeRatio,
              aspect: activeRatio,
              timestamp: Date.now(),
              createdAt: Date.now(),
              status: 'completed',
              folder: 'studio',
              category: 'generation',
              projectId: targetProj,
            };
            setGallery((prev) => prev.map((item) => (item.id === tempId ? completedAsset : item)));
            if (!json.savedOnServer) {
              try {
                fetch(getApiUrl('/api/save-asset'), {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    url: completedAsset.url,
                    type: 'video',
                    prompt: completedAsset.prompt,
                    engine,
                    aspect: completedAsset.aspectRatio,
                    projectId: targetProj,
                    userId,
                  }),
                }).catch(() => {});
              } catch (err) {
                console.debug('[StudioPage] MAGI-2 save-asset fallback ignored:', err);
              }
            }
            try { useAppStore.getState().addProjectAsset(completedAsset, targetProj); } catch (err) { console.debug(err); }
            try { useAppStore.getState().addUnifiedAsset(completedAsset); } catch (err) { console.debug(err); }
            try { useAppStore.getState().removeActiveGenerationJob(tempId); } catch (_) { /* ignore */ }
            if (typeof refreshShorts === 'function') refreshShorts(userId);
            useAppStore.getState().showToast?.(`${engine} video rendered!`, 'success');
            return;
          }
        }

        if (st === 'failed' || st === 'canceled') {
          removePendingStudioJob(userId, tempId, jobId);
          try { useAppStore.getState().removeActiveGenerationJob(tempId); } catch (_) { /* ignore */ }
          const errMsg = sanitizeUserErrorMessage(json.error || `${engine} generation failed.`);
          setGallery((prev) =>
            prev.map((item) =>
              item.id === tempId ? { ...item, loading: false, status: 'failed', error: errMsg } : item
            )
          );
          if (typeof refreshShorts === 'function') refreshShorts(userId);
          useAppStore.getState().showToast?.(errMsg, 'error');
          return;
        }
      } catch (err) {
        console.debug('[StudioPage] MAGI-2 poll transient error:', err);
      }
    }
    removePendingStudioJob(userId, tempId, jobId);
  };

  const pollSeedanceTask = async (taskId, activePrompt, activeRatio, engine, tempId, { resumed = false } = {}) => {
    const engineLabel = (engine.includes('vortex') || engine.includes('wan') || engine.includes('flash-pro'))
      ? 'Flash Pro'
      : engine.includes('fast') ? 'Seedance Fast' : engine.includes('mini') ? 'Seedance Mini' : engine.includes('2.5') ? 'Seedance 2.5 Pro' : 'Seedance 2.0 Pro';
    const targetProj = (activeProjectId === 'all' || !activeProjectId) ? 'default' : activeProjectId;

    upsertPendingStudioJob(userId, {
      kind: 'seedance',
      jobId: taskId,
      tempId,
      prompt: activePrompt || `${engineLabel} Video`,
      aspectRatio: activeRatio || '16:9',
      engine: engine || 'seedance-2.5',
      engineLabel,
      projectId: targetProj,
    });

    for (let i = 0; i < 300; i++) {
      await new Promise(r => setTimeout(r, resumed && i === 0 ? 1200 : 5000));
      try {
        const res = await fetch(getApiUrl(`/api/seedance/status/${taskId}?userId=${userId || ''}&aspectRatio=${encodeURIComponent(activeRatio)}&engine=${encodeURIComponent(engine)}&projectId=${encodeURIComponent(targetProj)}&prompt=${encodeURIComponent(activePrompt || '')}`));
        if (res.status === 404) {
          removePendingStudioJob(userId, tempId, taskId);
          setGallery(prev => prev.filter(item => item.id !== tempId));
          return;
        }
        if (!res.ok) continue;
        const json = await res.json();
        const st = json.status;

        if (st === 'completed') {
          const url = json.url || json.videoUrl || json.video_url || json.resultUrl || json.data?.url;
          if (url) {
            removePendingStudioJob(userId, tempId, taskId);
            const completedAsset = {
              id: tempId || `asset_${Date.now()}`,
              type: 'video',
              url: url,
              prompt: activePrompt || 'Seedance Video',
              name: activePrompt?.slice(0, 30) || `${engineLabel} Video`,
              engine: engineLabel,
              aspectRatio: activeRatio,
              aspect: activeRatio,
              timestamp: Date.now(),
              createdAt: Date.now(),
              status: 'completed',
              folder: 'studio',
              category: 'generation',
              projectId: targetProj
            };

            // Update in React gallery state
            setGallery(prev => prev.map(item => item.id === tempId ? completedAsset : item));

            // Save to database assets table so it persists across reloads/sessions
            try {
              fetch(getApiUrl('/api/save-asset'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  url: completedAsset.url,
                  type: 'video',
                  prompt: completedAsset.prompt,
                  engine: completedAsset.engine,
                  aspect: completedAsset.aspectRatio,
                  projectId: targetProj,
                  userId
                })
              }).catch(e => console.debug('[StudioPage] Save asset fallback:', e));
            } catch (saveErr) {
              console.warn('[StudioPage] Save asset error:', saveErr);
            }

            // Sync with global Project Assets & Universal Gallery store
            try {
              useAppStore.getState().addProjectAsset(completedAsset, targetProj);
            } catch (_) {
              /* ignore */
            }
            try {
              useAppStore.getState().addUnifiedAsset(completedAsset);
            } catch (_) {
              /* ignore */
            }
            try {
              useAppStore.getState().removeActiveGenerationJob(tempId);
            } catch (_) {
              /* ignore */
            }

            const showToast = useAppStore.getState().showToast;
            if (showToast) showToast(`${engineLabel} video rendered!`, 'success');
            return;
          }
        }

        if (st === 'failed' || st === 'error') {
          removePendingStudioJob(userId, tempId, taskId);
          try { useAppStore.getState().removeActiveGenerationJob(tempId); } catch (_) { /* ignore */ }
          setGallery(prev => prev.map(item => item.id === tempId ? { ...item, loading: false, status: 'failed', error: json.error || json.message || `${engineLabel} generation failed.` } : item));
          throw new Error(json.error || json.message || `${engineLabel} generation failed.`);
        }
      } catch (pollErr) {
        if (pollErr.message && !pollErr.message.includes('fetch') && (pollErr.message.includes('failed') || pollErr.message.includes('error'))) {
          removePendingStudioJob(userId, tempId, taskId);
          throw pollErr;
        }
      }
    }
    removePendingStudioJob(userId, tempId, taskId);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast(`${engineLabel} is rendering on cloud GPU. The server is tracking it and will save to your assets automatically.`, 'info');
  };

  // Poll async Omni / Multi-Ref video generation task (prevents 100s proxy timeouts & survives tab switches)
  const pollOmniTask = async (jobId, activePrompt, activeRatio, engineLabel = 'Omni Flash 1.2', tempId, { resumed = false } = {}) => {
    const targetProj = (activeProjectId === 'all' || !activeProjectId) ? 'default' : activeProjectId;
    upsertPendingStudioJob(userId, {
      kind: 'omni',
      jobId,
      tempId,
      prompt: activePrompt || `${engineLabel} Video`,
      aspectRatio: activeRatio || '16:9',
      engine: 'omni-flash-1.2',
      engineLabel,
      projectId: targetProj,
    });

    for (let i = 0; i < 180; i++) {
      await new Promise((r) => setTimeout(r, resumed && i === 0 ? 1000 : 5000));
      try {
        const res = await fetch(getApiUrl(`/api/omni-i2v/status/${encodeURIComponent(jobId)}`));
        if (res.status === 404) {
          removePendingStudioJob(userId, tempId, jobId);
          try { useAppStore.getState().removeActiveGenerationJob(tempId); } catch (_) { /* ignore */ }
          setGallery((prev) => prev.filter((item) => item.id !== tempId));
          return;
        }
        if (!res.ok) continue;
        const json = await res.json();
        const st = String(json.status || '').toLowerCase();

        if (st === 'completed') {
          const url = json.videoUrl || json.url;
          if (url) {
            removePendingStudioJob(userId, tempId, jobId);
            const completedAsset = {
              id: tempId || `omni_${Date.now()}`,
              type: 'video',
              url,
              prompt: activePrompt || 'Cinematic Video',
              name: activePrompt?.slice(0, 30) || `${engineLabel} Video`,
              engine: engineLabel,
              aspectRatio: activeRatio,
              aspect: activeRatio,
              timestamp: Date.now(),
              createdAt: Date.now(),
              status: 'completed',
              folder: 'studio',
              category: 'generation',
              projectId: targetProj,
            };
            setGallery((prev) => prev.map((item) => (item.id === tempId ? completedAsset : item)));
            try { useAppStore.getState().addProjectAsset(completedAsset, targetProj); } catch (_) { /* ignore */ }
            try { useAppStore.getState().addUnifiedAsset(completedAsset); } catch (_) { /* ignore */ }
            try { useAppStore.getState().removeActiveGenerationJob(tempId); } catch (_) { /* ignore */ }
            if (typeof refreshShorts === 'function') refreshShorts(userId);
            useAppStore.getState().showToast?.(`${engineLabel} video rendered!`, 'success');
            return;
          }
        }

        if (st === 'failed' || st === 'error') {
          removePendingStudioJob(userId, tempId, jobId);
          try { useAppStore.getState().removeActiveGenerationJob(tempId); } catch (_) { /* ignore */ }
          const errMsg = sanitizeUserErrorMessage(json.error || `${engineLabel} generation failed.`, engineLabel);
          setGallery((prev) =>
            prev.map((item) =>
              item.id === tempId ? { ...item, loading: false, status: 'failed', error: errMsg } : item
            )
          );
          if (typeof refreshShorts === 'function') refreshShorts(userId);
          useAppStore.getState().showToast?.(errMsg, 'error');
          return;
        }
      } catch (err) {
        console.debug('[StudioPage] Omni poll transient error:', err);
      }
    }
    removePendingStudioJob(userId, tempId, jobId);
  };

  // Restore any in-flight video generations after a browser refresh so the waiting 3D card stays visible until the video lands
  const resumedJobsRef = useRef(new Set());
  useEffect(() => {
    const pending = readPendingStudioJobs(userId);
    if (!pending.length) return;

    const toResume = pending.filter((job) => !resumedJobsRef.current.has(job.tempId));
    if (!toResume.length) return;

    toResume.forEach((job) => resumedJobsRef.current.add(job.tempId));

    setGallery((prev) => {
      const existingIds = new Set(prev.map((item) => item?.id));
      const restoredCards = toResume
        .filter((job) => !existingIds.has(job.tempId))
        .map((job) => ({
          id: job.tempId,
          type: 'video',
          url: '',
          prompt: job.prompt || 'Generating Video...',
          engine: job.engineLabel || job.engine || 'MAGI-2',
          aspect: job.aspectRatio || '16:9',
          aspectRatio: job.aspectRatio || '16:9',
          timestamp: job.startedAt || Date.now(),
          ts: job.startedAt || Date.now(),
          projectId: job.projectId || 'default',
          loading: true,
          status: 'generating',
          statusLabel: 'Resuming render...',
        }));
      return restoredCards.length ? [...restoredCards, ...prev] : prev;
    });

    toResume.forEach((job) => {
      if (job.kind === 'vivix') {
        pollVivixTask(job.jobId, job.prompt, job.aspectRatio || '16:9', job.tempId, { resumed: true }).catch(() => {});
      } else if (job.kind === 'magi2') {
        pollMagi2Task(job.jobId, job.prompt, job.aspectRatio || '16:9', job.tempId, { resumed: true, engine: job.engine }).catch(() => {});
      } else if (job.kind === 'seedance') {
        pollSeedanceTask(job.jobId, job.prompt, job.aspectRatio || '16:9', job.engine || 'seedance-2.5', job.tempId, { resumed: true }).catch(() => {});
      } else if (job.kind === 'omni') {
        pollOmniTask(job.jobId, job.prompt, job.aspectRatio || '16:9', job.engineLabel || 'Omni Flash 1.2', job.tempId, { resumed: true }).catch(() => {});
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Omni Flash Video Extension Handler (+4s = 20⚡, +6s = 30⚡, +8s = 40⚡, +10s = 50⚡)
  const handleExtensionGenerate = useCallback(async (overrideOpts = {}) => {
    const targetSource = overrideOpts?.sourceVideo || extensionSourceVideo || useAppStore.getState().extensionSourceVideo;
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
    if (!ensureSignedInOrRedirect({ returnTab: 'studio' })) return;
    const durSec = Number(overrideOpts?.duration || extensionDuration) || 4;
    const reqCredits = getOmniFlashRatePerSec(overrideOpts?.resolution || resolution || '720p') * durSec;

    if (userCredits < reqCredits) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) {
        showToast(`Insufficient credits. Extension requires ${reqCredits}⚡.`, "error", {
          label: "⚡ Top Up Credits",
          onClick: () => {
            const setTab = useAppStore.getState().setActiveTab;
            if (setTab) setTab('pricing');
          }
        });
      }
      return;
    }

    const now = Date.now();
    if (now - lastGenerateAtRef.current < GENERATE_COOLDOWN_MS) {
      const remainingSec = Math.ceil((GENERATE_COOLDOWN_MS - (now - lastGenerateAtRef.current)) / 1000);
      useAppStore.getState().showToast?.(`Please wait ${remainingSec}s before starting the next generation.`, 'info');
      return;
    }
    lastGenerateAtRef.current = now;
    setIsSubmitting(true);
    setTimeout(() => setIsSubmitting(false), GENERATE_COOLDOWN_MS);

    const finalPrompt = (overrideOpts?.prompt !== undefined ? overrideOpts.prompt : (extensionPrompt || omniPromptText || promptText || ''))?.trim();
    const targetAspect = targetSource?.aspect || targetSource?.aspectRatio || aspectRatio || '16:9';
    const tempId = `temp-extension-${Date.now()}`;
    const tempItem = {
      id: tempId,
      type: 'video',
      status: 'generating',
      loading: true,
      engine: 'Omni Flash 1.2',
      duration: durSec,
      prompt: finalPrompt ? `Extension (+${durSec}s): ${finalPrompt}` : `Extension (+${durSec}s) Continuous Scene`,
      aspect: targetAspect,
      aspectRatio: targetAspect,
      timestamp: Date.now(),
      projectId: activeProjectId
    };
    setGallery(prev => [tempItem, ...prev]);
    try {
      useAppStore.getState().addActiveGenerationJob({
        id: tempId,
        kind: 'omni',
        sourceStudio: 'cinema',
        type: 'video',
        prompt: tempItem.prompt,
        engine: 'Omni Flash 1.2',
        aspectRatio: targetAspect,
        status: 'generating',
        startedAt: Date.now(),
      });
    } catch (_) { /* ignore */ }
    if (isMobile) setMobileTab('gallery');

    const abortController = new AbortController();
    const fetchTimeoutId = setTimeout(() => abortController.abort(), 330000);
    try {
      const spendResult = await spendShorts(userId, reqCredits, 'omni_video_extension');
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

      const rawImgs = (overrideOpts?.images && overrideOpts.images.some(Boolean))
        ? overrideOpts.images
        : (omniMultiImages && omniMultiImages.some(Boolean))
        ? omniMultiImages
        : (omniRefImages && omniRefImages.some(Boolean))
        ? omniRefImages
        : [];
      const resolvedOmniImgs = (await Promise.all(
        (rawImgs || []).filter(Boolean).map(img => resolveBlobToBase64(img))
      )).filter(Boolean);

      const reqHeaders = { 'Content-Type': 'application/json' };
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData?.session?.access_token;
        if (accessToken) reqHeaders.Authorization = `Bearer ${accessToken}`;
      } catch (_) {
        // Ignore optional session read failures; global fetch auth interceptor still applies
      }

      const resp = await fetch(getApiUrl('/api/omni-i2v'), {
        method: 'POST',
        headers: reqHeaders,
        signal: abortController.signal,
        body: JSON.stringify({
          video: resolvedVideo,
          task: 'extend',
          duration: durSec,
          aspectRatio: targetAspect,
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
          // Ignore non-JSON response body
        }
        throw new Error(parsedError);
      }

      const data = await resp.json();
      if (!data.videoUrl) throw new Error('Omni Extension returned no videoUrl.');

      const finishedItem = {
        id: Date.now() + Math.random(),
        type: 'video',
        status: 'completed',
        url: data.videoUrl,
        prompt: finalPrompt ? `Extended (+${durSec}s): ${finalPrompt}` : `Extended Scene (+${durSec}s)`,
        engine: 'Omni Flash Extension',
        aspect: targetAspect,
        aspectRatio: targetAspect,
        timestamp: Date.now(),
        projectId: activeProjectId
      };

      setGallery(prev => prev.map(item => item.id === tempId ? finishedItem : item));
      // Extensions are returned as a public file by Omni but are not recorded
      // by the Omni route, so save a gallery asset for reload/cloud sync.
      fetch(getApiUrl('/api/save-asset'), {
        method: 'POST',
        headers: reqHeaders,
        body: JSON.stringify({
          url: finishedItem.url,
          type: 'video',
          prompt: finishedItem.prompt,
          engine: finishedItem.engine,
          aspect: finishedItem.aspectRatio,
          projectId: activeProjectId,
          userId
        })
      }).catch(err => console.debug('[StudioPage] Extension gallery persistence fallback:', err));

      try {
        useAppStore.getState().addProjectAsset(finishedItem, activeProjectId);
      } catch (_) {
        /* ignore */
      }
      try {
        useAppStore.getState().addUnifiedAsset(finishedItem);
      } catch (_) {
        /* ignore */
      }
      try { useAppStore.getState().removeActiveGenerationJob(tempId); } catch (_) { /* ignore */ }

      setExtensionSourceVideo(finishedItem);
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(`Video successfully extended by +${durSec}s!`, "success");
    } catch (err) {
      console.error('[StudioPage] Extension error:', err);
      setGallery(prev => prev.filter(item => item.id !== tempId));
      const cleanErr = err?.name === 'AbortError'
        ? 'Video extension timed out after 5 minutes. Your Coins will be refunded automatically if the job did not finish.'
        : (err?.message || 'Video extension failed.');
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(cleanErr, "error");
    } finally {
      clearTimeout(fetchTimeoutId);
      try { useAppStore.getState().removeActiveGenerationJob(tempId); } catch (_) { /* ignore */ }
      if (refreshShorts) refreshShorts();
    }
  }, [
    extensionSourceVideo,
    extensionDuration,
    extensionPrompt,
    omniPromptText,
    promptText,
    aspectRatio,
    activeProjectId,
    userId,
    userCredits,
    spendShorts,
    resolveBlobToBase64,
    omniMultiImages,
    omniRefImages,
    resolution,
    generateAudio,
    setExtensionSourceVideo,
    setGallery,
    refreshShorts,
    isMobile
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

    if (!ensureSignedInOrRedirect({ returnTab: 'studio' })) return;
    const durSec = Number(overrideOpts?.duration || duration || 5);
    const reqCredits = getOmniFlashRatePerSec(overrideOpts?.resolution || resolution || '720p') * durSec;

    if (userCredits < reqCredits) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) {
        showToast(`Insufficient credits. Video Edit requires ${reqCredits}⚡.`, "error", {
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

    const now = Date.now();
    if (now - lastGenerateAtRef.current < GENERATE_COOLDOWN_MS) {
      const remainingSec = Math.ceil((GENERATE_COOLDOWN_MS - (now - lastGenerateAtRef.current)) / 1000);
      useAppStore.getState().showToast?.(`Please wait ${remainingSec}s before starting the next generation.`, 'info');
      return;
    }
    lastGenerateAtRef.current = now;
    setIsSubmitting(true);
    setTimeout(() => setIsSubmitting(false), GENERATE_COOLDOWN_MS);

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
    try {
      useAppStore.getState().addActiveGenerationJob({
        id: tempId,
        kind: 'omni',
        sourceStudio: 'cinema',
        type: 'video',
        prompt: tempItem.prompt,
        engine: 'Omni Flash 1.2',
        aspectRatio: tempItem.aspectRatio,
        status: 'generating',
        startedAt: Date.now(),
      });
    } catch (_) { /* ignore */ }
    if (isMobile) setMobileTab('gallery');

    try {
      const spendResult = await useAppStore.getState().spendShorts(userId, reqCredits, 'omni_video_edit');
      if (!spendResult?.success) {
        throw new Error('Failed to authorize credit deduction.');
      }

      let cleanVideoUrl = rawVideo;
      if (typeof cleanVideoUrl === 'string' && cleanVideoUrl.includes('proxy-image?url=')) {
        const match = cleanVideoUrl.match(/[?&]url=([^&]+)/);
        if (match) cleanVideoUrl = decodeURIComponent(match[1]);
      }
      const resolvedVideo = await resolveBlobToBase64(cleanVideoUrl);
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
        }).catch(e => console.debug('[StudioPage] Save asset fallback:', e));
      } catch (saveErr) {
        console.warn('[StudioPage] Save asset error:', saveErr);
      }

      try {
        useAppStore.getState().addProjectAsset(finishedItem, activeProjectId);
      } catch (_) {
        /* ignore */
      }
      try {
        useAppStore.getState().addUnifiedAsset(finishedItem);
      } catch (_) {
        /* ignore */
      }
      try { useAppStore.getState().removeActiveGenerationJob(tempId); } catch (_) { /* ignore */ }

      if (refreshShorts) refreshShorts();
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Omni 1.2 Video Edit finished successfully!", "success");
    } catch (err) {
      console.error('[StudioPage] Video Edit error:', err);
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
    refreshShorts,
    resolveBlobToBase64,
    resolution,
    generateAudio,
    setGallery,
    isMobile
  ]);

  // Handle Generation
  const handleGenerate = async (customPrompt, customEngine, customOptions = {}) => {
    if (!ensureSignedInOrRedirect({ returnTab: 'studio' })) {
      return;
    }

    const now = Date.now();
    if (now - lastGenerateTimestampRef.current < 4000) {
      console.warn("[Studio] Duplicate generate call ignored (debounce window active)");
      return;
    }
    lastGenerateTimestampRef.current = now;

    if (customOptions?.task === 'edit' || (panelTab === 'remix' && customOptions?.engine === 'omni')) {
      console.log('[StudioPage] Video edit task detected — delegating generation to handleOmniEditGenerate');
      return handleOmniEditGenerate(customOptions);
    }

    // Video Extension delegation
    const activeExtSource = customOptions?.extensionSourceVideo 
      || customOptions?.sourceVideo 
      || extensionSourceVideo 
      || useAppStore.getState().extensionSourceVideo;

    if (activeExtSource && (panelTab === 'omni-multi' || panelTab === 'omni' || activeEngine.includes('omni') || activeEngine.includes('flash'))) {
      console.log('[StudioPage] Video extension source detected — delegating generation to handleExtensionGenerate');
      const basePrompt = (customPrompt !== undefined && customPrompt !== '')
        ? customPrompt.trim()
        : (extensionPrompt || omniPromptText || promptText || '').trim();
      return handleExtensionGenerate({
        sourceVideo: activeExtSource,
        prompt: basePrompt,
        duration: customOptions?.duration || extensionDuration || 4,
        images: customOptions?.omniMultiImages || omniMultiImages || []
      });
    }

    const engineToUse = customEngine || activeEngine;
    const isVivix = isVivixVideoModel(engineToUse);
    const isMuse = isMuseVideoModel(engineToUse);
    const isMagi2 = !isVivix && (isMuse || isHappyWanVideoModel(engineToUse) || engineToUse === 'magi-2' || panelTab === 'magi-2');
    const isRemix = !isVivix && !isMagi2 && (panelTab === 'remix' || engineToUse.includes('remix') || engineToUse.includes('genjutsu') || engineToUse.includes('motion-transfer'));
    const isMotion = !isVivix && !isRemix && (panelTab === 'motion' || engineToUse.includes('motion') || engineToUse.includes('kling'));
    const isFlashPro = !isVivix && !isRemix && !isMotion && (
      engineToUse === 'vortex-3.0' || 
      engineToUse === 'vortex-3' || 
      engineToUse === 'flash-pro' || 
      engineToUse === 'omni-flash-pro' || 
      engineToUse.includes('vortex') || 
      engineToUse.includes('wan') || 
      (panelTab === 'omni-multi' && customOptions?.multiRefEngine === 'vortex-3.0')
    );
    const isOmni = !isVivix && !isRemix && !isMotion && !isFlashPro && (
      engineToUse.includes('omni') || 
      engineToUse.includes('flash') || 
      panelTab === 'omni' || 
      panelTab === 'omni-multi'
    );
    const isSeedance = !isVivix && !isRemix && !isMotion && !isOmni && (
      panelTab === 'transition' || 
      panelTab === 'seedance' || 
      panelTab === 'seedance-2.5' || 
      engineToUse.startsWith('seedan') || 
      engineToUse === 'seedace' ||
      isFlashPro
    );
    const promptToUse = customPrompt || (isRemix ? (promptText || '') : isMotion ? (promptText || '') : (isOmni ? omniPromptText : promptText));
    const activeDuration = customOptions?.duration !== undefined ? customOptions.duration : duration;
    const activeRatio = customOptions?.aspectRatio !== undefined ? customOptions.aspectRatio : aspectRatio;
    const activeResolution = customOptions?.resolution !== undefined ? customOptions.resolution : (resolution || '720p').toLowerCase();
    const activeAudio = customOptions?.generateAudio !== undefined ? customOptions.generateAudio : generateAudio;
    const activeMusic = customOptions?.generateMusic !== undefined ? Boolean(customOptions.generateMusic) : Boolean(generateMusic);
    const effectiveAudio = resolveEffectiveGenerateAudio({ generateAudio: activeAudio !== false, generateMusic: activeMusic });

    // Validation
    const showToast = useAppStore.getState().showToast;
    if (isRemix) {
      const videoUrl = customOptions?.video_url || motionRefVideo || motionRefVideoPreview;
      const imageUrls = customOptions?.image_urls || (motionSubjectImage ? [motionSubjectImage] : [motionSubjectPreview]);
      if (!videoUrl) {
        const errMsg = "Please upload or select a Driving Source Motion Video for Remix.";
        if (showToast) showToast(errMsg, "error");
        else alert(errMsg);
        return;
      }
      if (!imageUrls || imageUrls.length === 0 || !imageUrls[0]) {
        const errMsg = "Please upload or select at least 1 Character / Style Reference Image for Remix.";
        if (showToast) showToast(errMsg, "error");
        else alert(errMsg);
        return;
      }
    } else if (isMotion) {
      const subjectUrl = customOptions?.input_url || motionSubjectImage || motionSubjectPreview;
      const videoUrl = customOptions?.video_url || motionRefVideo || motionRefVideoPreview;
      if (!subjectUrl) {
        const errMsg = "Please upload or select a Subject Reference Image for Motion Control.";
        if (showToast) showToast(errMsg, "error");
        else alert(errMsg);
        return;
      }
      if (!videoUrl) {
        const errMsg = "Please upload or select a Motion Reference Video (3s-30s) for Motion Control.";
        if (showToast) showToast(errMsg, "error");
        else alert(errMsg);
        return;
      }
    } else if (isMagi2) {
      if (!promptToUse?.trim() && !customOptions.firstFrame &&
          ![customOptions.image_urls, customOptions.video_urls, customOptions.audio_urls].some(items => items?.length)) {
        const errMsg = "Enter a prompt or attach a reference.";
        if (showToast) showToast(errMsg, "error");
        else alert(errMsg);
        return;
      }
    } else if (isSeedance) {
      // Seedance allows prompt or reference content
      const hasContent = promptToUse?.trim() || customOptions?.seedanceContentArray?.length > 0 || customOptions?.firstFrame || firstFrameImage || customOptions?.reference_image_urls?.length > 0;
      if (!hasContent) {
        const errMsg = "Please enter prompt text or attach reference assets for Seedance.";
        if (showToast) showToast(errMsg, "error");
        else alert(errMsg);
        return;
      }
    } else {
      if (!promptToUse.trim()) return;
    }

    if (isMaxConcurrentReached) {
      const msg = `Maximum concurrent generation limit reached (${maxConcurrent} jobs). Please wait for an active job to complete.`;
      if (showToast) showToast(msg, "warning");
      else alert(msg);
      return;
    }

    checkAuthAndRun(async () => {
      const now = Date.now();
      if (now - lastGenerateAtRef.current < GENERATE_COOLDOWN_MS) {
        const remainingSec = Math.ceil((GENERATE_COOLDOWN_MS - (now - lastGenerateAtRef.current)) / 1000);
        useAppStore.getState().showToast?.(`Please wait ${remainingSec}s before starting the next generation.`, 'info');
        return;
      }
      lastGenerateAtRef.current = now;
      setIsSubmitting(true);
      const targetProj = (activeProjectId === 'all' || !activeProjectId) ? 'default' : activeProjectId;
      const tempId = 'gen_' + Date.now();
      const isKlingMotion = isMotion && (engineToUse === 'kling-motion' || customOptions?.motionEngine === 'kling');
      const engineDisplayLabel = isMagi2 ? cinemaVideoEngineLabel(engineToUse) : isVivix
        ? 'MAYA'
        : isRemix
        ? 'Genjutsu Motion Transfer'
        : isMotion 
        ? (isKlingMotion ? `Kling 3.0 (${motionMode === 'pro' ? 'Pro 1080p' : 'Std 720p'})` : 'Motion Control Easy (10s)')
        : isFlashPro
        ? 'Flash Pro'
        : isOmni 
        ? 'Omni Flash 1.2'
        : isSeedance 
        ? (engineToUse.includes('fast') ? 'Seedance Fast' : engineToUse.includes('mini') ? 'Seedance Mini' : engineToUse.includes('2.5') ? 'Seedance 2.5 Pro' : 'Seedance 2.0')
        : engineToUse;

      const newClip = {
        id: tempId,
        type: 'video',
        prompt: promptToUse || (isRemix ? 'Genjutsu Motion Transfer' : isMotion ? (isKlingMotion ? 'Kling 3.0 Motion Control' : 'Motion Control Performance Transfer') : isSeedance ? 'Seedance Video' : 'Cinematic Video'),
        engine: engineDisplayLabel,
        duration: isMotion ? (isKlingMotion ? Math.ceil(motionRefVideoDuration || 5) : 10) : activeDuration,
        aspectRatio: activeRatio,
        aspect: activeRatio,
        resolution: isMotion ? (motionMode === 'pro' ? '1080p' : '720p') : activeResolution,
        timestamp: Date.now() + 10000000,
        ts: Date.now() + 10000000,
        status: 'generating',
        loading: true,
        url: null,
        projectId: targetProj
      };

      setGallery(prev => [newClip, ...prev]);

      try {
        useAppStore.getState().addActiveGenerationJob({
          id: tempId,
          kind: isOmni ? 'omni' : isSeedance ? 'seedance' : isMagi2 ? 'magi2' : isVivix ? 'vivix' : 'cinema',
          sourceStudio: 'cinema',
          type: 'video',
          prompt: newClip.prompt,
          engine: engineDisplayLabel,
          aspectRatio: activeRatio,
          status: 'generating',
          statusLabel: `Rendering ${engineDisplayLabel}...`,
          startedAt: Date.now(),
        });
      } catch (_) {
        /* ignore */
      }
      if (isMobile) setMobileTab('gallery');

      // Enforce a 7-second lock after payload submission to prevent accidental double/triple clicks
      const submitLockTimer = setTimeout(() => setIsSubmitting(false), GENERATE_COOLDOWN_MS);

      try {
        if (isVivix) {
          const mayaDur = [5, 10, 15].includes(Number(activeDuration)) ? Number(activeDuration) : 5;
          const mayaRes = ['720p', '1080p', '1440p'].includes(activeResolution) ? activeResolution : '720p';
          const mayaAspect = ['16:9', '9:16', '1:1', '4:3', '3:4'].includes(activeRatio) ? activeRatio : '16:9';
          const settings = {
            sceneId: tempId,
            duration: mayaDur,
            resolution: mayaRes,
            aspectRatio: mayaAspect,
            generateAudio: activeAudio !== false,
            generateMusic: activeMusic,
            seed: customOptions?.seed,
            projectId: targetProj,
          };
          const hasKeyframes = Boolean(customOptions?.firstFrame);
          if (hasKeyframes) {
            const stagedFrames = await stageStudioReferences([customOptions.firstFrame, customOptions.lastFrame].filter(Boolean), 'image');
            settings.firstFrame = stagedFrames[0];
            if (customOptions.lastFrame && stagedFrames[1]) settings.lastFrame = stagedFrames[1];
          } else {
            const rawImgs = customOptions?.image_urls || [];
            const rawVids = customOptions?.video_urls || [];
            const rawAuds = customOptions?.audio_urls || [];
            if (rawImgs.length) settings.images = await stageStudioReferences(rawImgs, 'image');
            if (rawVids.length) settings.videos = await stageStudioReferences(rawVids, 'video');
            if (rawAuds.length) settings.audios = await stageStudioReferences(rawAuds, 'audio');
          }
          const mayaPrompt = (promptToUse || '').trim() || (hasKeyframes
            ? 'Smooth cinematic transition from the opening frame to the closing frame with natural motion.'
            : 'Animate the supplied references as one coherent cinematic shot.');
          const { path, body } = buildCinemaVideoRequest(VIVIX_AUTO_MODEL_ID, mayaPrompt, settings);
          const resp = await fetch(getApiUrl(path), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
          const result = await resp.json().catch(() => ({}));
          if (!resp.ok) throw new Error(result.error || 'MAYA generation failed.');
          const jobId = result.jobId || result.taskId || result.requestId;
          if (!jobId) throw new Error('MAYA did not return a job ID.');
          setGallery((prev) =>
            prev.map((item) => (item.id === tempId ? { ...item, statusLabel: 'MAYA Rendering...' } : item))
          );
          if (typeof refreshShorts === 'function') refreshShorts(userId);
          void pollVivixTask(jobId, mayaPrompt, mayaAspect, tempId);
        } else if (isRemix) {
          const videoUrl = customOptions?.video_url || motionRefVideo || motionRefVideoPreview;
          const rawImages = customOptions?.image_urls || (motionSubjectImage ? [motionSubjectImage] : [motionSubjectPreview]);

          const resolvedVideo = await resolveBlobToBase64(videoUrl);
          const resolvedImages = await Promise.all((rawImages || []).filter(Boolean).map(img => resolveBlobToBase64(img)));

          const resp = await fetch(getApiUrl('/api/remix/motion-transfer'), {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'x-user-id': userId || 'anon'
            },
            body: JSON.stringify({
              prompt: promptToUse || '',
              video_url: resolvedVideo || videoUrl,
              image_urls: resolvedImages.filter(Boolean),
              resolution: activeResolution || '720p',
              userId
            })
          });

          if (!resp.ok) {
            const errJson = await resp.json().catch(() => ({}));
            throw new Error(errJson.error || `Motion Transfer failed (${resp.status})`);
          }

          const data = await resp.json();
          let finalUrl = data.videoUrl || data.originalUrl;
          if (!finalUrl && data.requestId) {
            for (let i = 0; i < 200; i++) {
              await new Promise(r => setTimeout(r, 4500));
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
          if (!finalUrl) throw new Error(data.error || "No video URL returned from Remix Engine");

          const finishedRemixItem = {
            id: tempId,
            type: 'video',
            status: 'completed',
            url: finalUrl,
            prompt: promptToUse || 'Genjutsu Motion Transfer',
            engine: 'Genjutsu Motion Transfer',
            aspectRatio: activeRatio,
            aspect: activeRatio,
            timestamp: Date.now(),
            projectId: targetProj
          };

          setGallery(prev => prev.map(item => item.id === tempId ? finishedRemixItem : item));

          try {
            fetch(getApiUrl('/api/save-asset'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                url: finalUrl,
                type: 'video',
                prompt: finishedRemixItem.prompt,
                engine: finishedRemixItem.engine,
                aspect: finishedRemixItem.aspectRatio,
                projectId: targetProj,
                userId
              })
            }).catch(e => console.debug('[StudioPage] Save asset fallback:', e));
          } catch (saveErr) {
            console.warn('[StudioPage] Save asset error:', saveErr);
          }

          try {
            useAppStore.getState().addProjectAsset(finishedRemixItem, targetProj);
          } catch (_) {
            /* ignore */
          }
          try {
            useAppStore.getState().addUnifiedAsset(finishedRemixItem);
          } catch (_) {
            /* ignore */
          }

          if (showToast) showToast("Genjutsu Motion Transfer video rendered!", "success");
          return;
        }

        if (isMotion) {
          const isKlingMotion = engineToUse === 'kling-motion' || customOptions?.motionEngine === 'kling';

          if (isKlingMotion) {
            const subjectUrl = customOptions?.input_url || motionSubjectImage || motionSubjectPreview;
            const videoUrl = customOptions?.video_url || motionRefVideo || motionRefVideoPreview;
            const motionDur = Math.ceil(motionRefVideoDuration || 5);

            const resolvedSubject = await resolveBlobToBase64(subjectUrl);
            const resolvedVideo = await resolveBlobToBase64(videoUrl);

            const motionPayload = {
              prompt: promptToUse || '',
              input_url: resolvedSubject || subjectUrl,
              video_url: resolvedVideo || videoUrl,
              mode: (motionMode === 'pro' || motionMode === '1080p') ? '1080p' : '720p',
              character_orientation: (characterOrientation === 'image') ? 'image' : 'video',
              duration: motionDur,
              aspectRatio: activeRatio,
              userId
            };

            const resp = await fetch(getApiUrl('/api/kling/motion-control'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(motionPayload)
            });

            if (!resp.ok) {
              const errText = await resp.text();
              let parsedError = `Motion Control failed (${resp.status})`;
              try {
                const parsed = JSON.parse(errText);
                if (parsed.error) parsedError = parsed.error;
              } catch (_) {
                if (errText && errText.length < 200 && !errText.startsWith('<')) parsedError = errText;
              }
              throw new Error(parsedError);
            }

            const data = await resp.json();
            const taskId = data.requestId;
            if (!taskId) throw new Error(data.error || "No task ID returned from Kling Motion Control API");

            // Poll Kling task status
            const maxPolls = 120;
            let pollCount = 0;
            let completedUrl = null;

            while (pollCount < maxPolls) {
              await new Promise(r => setTimeout(r, 4500));
              pollCount++;

              try {
                const pollResp = await fetch(getApiUrl(`/api/kling/status/${taskId}?userId=${userId || ''}&aspectRatio=${encodeURIComponent(activeRatio)}`));
                if (pollResp.ok) {
                  const pollData = await pollResp.json();
                  if (pollData.status === 'completed' && pollData.url) {
                    completedUrl = pollData.url;
                    break;
                  } else if (pollData.status === 'failed' || pollData.status === 'error') {
                    throw new Error(pollData.error || 'Kling motion control processing failed');
                  }
                }
              } catch (pollErr) {
                if (pollErr.message && !pollErr.message.includes('fetch')) {
                  throw pollErr;
                }
              }
            }

            if (!completedUrl) {
              throw new Error('Kling motion control timed out after 9 minutes. The task may complete in background.');
            }

            const finishedKlingItem = {
              id: tempId,
              type: 'video',
              status: 'completed',
              url: completedUrl,
              prompt: promptToUse || 'Kling 3.0 Motion Control',
              engine: `Kling 3.0 (${motionMode === 'pro' ? 'Pro 1080p' : 'Std 720p'})`,
              aspectRatio: activeRatio,
              aspect: activeRatio,
              timestamp: Date.now(),
              projectId: targetProj
            };

            setGallery(prev => prev.map(item => item.id === tempId ? finishedKlingItem : item));

            try {
              fetch(getApiUrl('/api/save-asset'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  url: completedUrl,
                  type: 'video',
                  prompt: finishedKlingItem.prompt,
                  engine: finishedKlingItem.engine,
                  aspect: finishedKlingItem.aspectRatio,
                  projectId: targetProj,
                  userId
                })
              }).catch(e => console.debug('[StudioPage] Save asset fallback:', e));
            } catch (saveErr) {
              console.warn('[StudioPage] Save asset error:', saveErr);
            }

            try {
              useAppStore.getState().addProjectAsset(finishedKlingItem, targetProj);
            } catch (_) {
              /* ignore */
            }
            try {
              useAppStore.getState().addUnifiedAsset(finishedKlingItem);
            } catch (_) {
              /* ignore */
            }

            if (typeof refreshShorts === 'function') {
              await refreshShorts(userId);
            }
            if (showToast) showToast('Kling 3.0 Motion Control video rendered!', 'success');
            return;
          } else {
            // Motion Control Easy -> Gemini Omni Flash 1.1 (/api/omni-i2v)
            const subjectUrl = customOptions?.input_url || customOptions?.image || motionSubjectImage || motionSubjectPreview || firstFrameImage;
            const videoUrl = customOptions?.video_url || customOptions?.refVideo || motionRefVideo || motionRefVideoPreview;

            const [resolvedSubject, resolvedVideo] = await Promise.all([
              subjectUrl ? resolveBlobToBase64(subjectUrl) : null,
              videoUrl ? resolveBlobToBase64(videoUrl) : null
            ]);

            if (!resolvedSubject || !resolvedVideo) {
              throw new Error("Motion Control Easy requires both a Subject Image and a 10s Motion Reference Video.");
            }

            const baseMotionDirective = "Motion control: Retarget the exact motion and kinematics from the driving video. The subject's exact face, facial structure, features, eyes, and identity must strictly match the attached subject image with 100% facial preservation and character consistency.";
            const userExtraPrompt = promptToUse?.trim() || '';
            const combinedMotionPrompt = userExtraPrompt
              ? `${baseMotionDirective} Additional user direction: ${userExtraPrompt}`
              : baseMotionDirective;

            const validRes = (motionMode === 'pro' || motionMode === '1080p' || activeResolution === '1080p') ? '1080p' : '720p';

            const resp = await fetch(getApiUrl('/api/omni-i2v'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                image: resolvedSubject,
                firstFrame: resolvedSubject,
                refVideo: resolvedVideo,
                ref_videos: [resolvedVideo],
                task: 'motion_control',
                prompt: combinedMotionPrompt,
                motionPrompt: combinedMotionPrompt,
                duration: 10,
                resolution: validRes,
                aspectRatio: activeRatio,
                generateAudio: !!activeAudio,
                model: 'gemini-omni-1.2-flash',
                userId,
                projectId: targetProj
              })
            });

            if (!resp.ok) {
              const errText = await resp.text();
              let parsedError = `Motion Control failed (${resp.status})`;
              try {
                const parsed = JSON.parse(errText);
                if (parsed.error) parsedError = parsed.error;
              } catch (_) {
                if (errText && errText.length < 200 && !errText.startsWith('<')) parsedError = errText;
              }
              throw new Error(parsedError);
            }

            const data = await resp.json();
            const finalUrl = data.videoUrl || data.url;
            if (!finalUrl) throw new Error("Motion Control returned no video URL.");

            const finishedEasyItem = {
              id: tempId,
              type: 'video',
              status: 'completed',
              url: finalUrl,
              engine: 'Motion Control Easy',
              prompt: userExtraPrompt || 'Motion Control Performance Transfer',
              aspectRatio: activeRatio,
              aspect: activeRatio,
              duration: 10,
              timestamp: Date.now(),
              projectId: targetProj
            };

            setGallery(prev => prev.map(item => item.id === tempId ? finishedEasyItem : item));

            try {
              fetch(getApiUrl('/api/save-asset'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  url: finalUrl,
                  type: 'video',
                  prompt: finishedEasyItem.prompt,
                  engine: finishedEasyItem.engine,
                  aspect: finishedEasyItem.aspectRatio,
                  projectId: targetProj,
                  userId
                })
              }).catch(e => console.debug('[StudioPage] Save asset fallback:', e));
            } catch (saveErr) {
              console.warn('[StudioPage] Save asset error:', saveErr);
            }

            try {
              useAppStore.getState().addProjectAsset(finishedEasyItem, targetProj);
            } catch (_) {
              /* ignore */
            }
            try {
              useAppStore.getState().addUnifiedAsset(finishedEasyItem);
            } catch (_) {
              /* ignore */
            }

            if (showToast) showToast("Motion Control Easy video rendered successfully!", "success");
            return;
          }
        }

        if (isMagi2) {
          const { path, body } = await prepareStudioVideoRequest(engineToUse, promptToUse, {
            ...customOptions,
            duration: activeDuration,
            resolution: activeResolution,
            aspectRatio: activeRatio,
            generateAudio: activeAudio !== false,
            generateMusic: activeMusic,
            projectId: targetProj,
            userId,
          }, stageStudioReferences);
          const resp = await fetch(getApiUrl(path), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });

          if (!resp.ok) {
            const errText = await resp.text();
            let parsedError = `${engineDisplayLabel} failed (${resp.status})`;
            try {
              const parsed = JSON.parse(errText);
              if (parsed.error) parsedError = parsed.error;
            } catch (parseErr) {
              console.debug('[StudioPage] Magic 2 error parse fallback:', parseErr);
            }
            throw new Error(parsedError);
          }

          const data = await resp.json();
          if (typeof refreshShorts === 'function') refreshShorts(userId);
          if (data.jobId) {
            if (showToast) {
              const qMsg = data.queuePosition > 0
                ? `${engineDisplayLabel} queued (#${data.queuePosition} in queue).`
                : `${engineDisplayLabel} ${body.resolution} generation started!`;
              showToast(qMsg, 'success');
            }
            pollMagi2Task(
              data.jobId,
              body.prompt,
              body.ratio || body.aspect_ratio || body.aspectRatio || activeRatio,
              tempId,
              {
                engine: engineDisplayLabel,
                statusPath: isMuse ? '/api/muse-video/status' : '/api/magi2/status',
              }
            );
            return;
          }
          throw new Error(`${engineDisplayLabel} did not return a jobId.`);
        }

        if (isSeedance) {
          const rawStart = customOptions?.firstFrame || firstFrameImage || omniFirstFrameImage;
          const rawEnd = customOptions?.lastFrame || lastFrameImage || omniLastFrameImage;
          const [resolvedStart, resolvedEnd] = await Promise.all([
            rawStart ? resolveBlobToBase64(rawStart) : null,
            rawEnd ? resolveBlobToBase64(rawEnd) : null
          ]);

          const rawRefImgs = [
            ...(customOptions?.reference_image_urls || []),
            ...(seedanceRefs?.ref_images || []),
            ...(customOptions?.omniRefImages || omniRefImages || []).filter(Boolean),
            ...(customOptions?.omniMultiImages || omniMultiImages || []).filter(Boolean)
          ];
          const resolvedRefImgs = Array.from(new Set((await Promise.all(rawRefImgs.map(img => resolveBlobToBase64(img)))).filter(Boolean)));

          const rawRefVids = [
            ...(customOptions?.reference_video_urls || []),
            ...(seedanceRefs?.ref_videos || []),
            ...(customOptions?.omniRefVideoPreview ? [customOptions.omniRefVideoPreview] : (omniRefVideoPreview ? [omniRefVideoPreview] : [])),
            ...(customOptions?.omniMultiVideos || omniMultiVideos || []).map(v => typeof v === 'string' ? v : v?.url).filter(Boolean)
          ];
          const resolvedRefVids = Array.from(new Set((await Promise.all(rawRefVids.map(vid => resolveBlobToBase64(vid)))).filter(Boolean)));

          const rawRefAuds = [
            ...(customOptions?.reference_audio_urls || []),
            ...(seedanceRefs?.ref_audios || [])
          ];
          const resolvedRefAuds = Array.from(new Set((await Promise.all(rawRefAuds.map(aud => resolveBlobToBase64(aud)))).filter(Boolean)));

          let contentArray = customOptions?.seedanceContentArray;
          if (!contentArray || contentArray.length === 0) {
            contentArray = [];
            if (promptToUse?.trim()) {
              contentArray.push({ type: "text", text: promptToUse.trim() });
            }
            if (resolvedStart) {
              contentArray.push({ type: "image_url", image_url: { url: resolvedStart }, role: "first_frame" });
            }
            if (resolvedEnd) {
              contentArray.push({ type: "image_url", image_url: { url: resolvedEnd }, role: "last_frame" });
            }
            resolvedRefImgs.forEach((img) => {
              contentArray.push({ type: "image_url", image_url: { url: img }, role: "reference_image" });
            });
            resolvedRefVids.forEach((vid) => {
              contentArray.push({ type: "video_url", video_url: { url: vid }, role: "reference_video" });
            });
            resolvedRefAuds.forEach((aud) => {
              contentArray.push({ type: "audio_url", audio_url: { url: aud }, role: "reference_audio" });
            });
          }

          const modelParam = isFlashPro
            ? (resolvedStart || (resolvedRefImgs && resolvedRefImgs.length > 0) ? 'alibaba/wan-3.0/image-to-video' : 'alibaba/wan-3.0/text-to-video')
            : (engineToUse === 'seedance-2.5' || (panelTab === 'transition' && engineToUse !== 'seedance-mini') || panelTab === 'seedance-2.5')
            ? 'bytedance/seedance-2-5'
            : (engineToUse === 'seedance-mini')
            ? 'bytedance/seedance-2-mini'
            : engineToUse === 'seedance-fast'
            ? 'dreamina-seedance-2-0-fast-260128'
            : 'dreamina-seedance-2-0-260128';

          const resp = await fetch(getApiUrl('/api/seedance/generate'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              engine: isFlashPro ? 'vortex-3.0' : engineToUse,
              model: modelParam,
              seedanceContentArray: contentArray,
              firstFrame: resolvedStart || undefined,
              lastFrame: resolvedEnd || undefined,
              first_frame_url: resolvedStart || undefined,
              last_frame_url: resolvedEnd || undefined,
              reference_image_urls: resolvedRefImgs,
              reference_video_urls: resolvedRefVids,
              reference_audio_urls: resolvedRefAuds,
              duration: activeDuration,
              aspectRatio: activeRatio,
              resolution: activeResolution,
              userId,
              projectId: activeProjectId,
              generateAudio: effectiveAudio,
              generateMusic: activeMusic,
              output_format: 'mp4',
              web_search: false,
              nsfw_checker: true,
              provider: localStorage.getItem('cs_seedance_provider') || 'auto',
              creditCost: customOptions?.creditCost,
              creditReason: isFlashPro ? 'cinematic_video_generation' : 'studio_seedance_generation',
              omniMultiImages: customOptions?.omniMultiImages || omniMultiImages,
              multiRefEngine: customOptions?.multiRefEngine || (isFlashPro ? 'vortex-3.0' : undefined)
            })
          });

          if (!resp.ok) {
            const errText = await resp.text();
            let parsedError = `Seedance failed (${resp.status})`;
            try {
              const parsed = JSON.parse(errText);
              if (parsed.error) parsedError = parsed.error;
            } catch (_) {
              if (errText && errText.length < 200 && !errText.startsWith('<')) parsedError = errText;
            }
            throw new Error(parsedError);
          }

          const data = await resp.json();

          // If backend completed synchronously (e.g. Higgsfield withPolling: true)
          if (data.status === 'completed' && (data.videoUrl || data.url)) {
            const finalUrl = data.videoUrl || data.url;
            const completedAsset = {
              id: data.requestId || tempId || `gen_${Date.now()}`,
              type: 'video',
              url: finalUrl,
              prompt: promptToUse,
              name: promptToUse?.slice(0, 30) || 'Studio Video',
              engine: data.engine || engineToUse,
              aspectRatio: activeRatio,
              aspect: activeRatio,
              timestamp: Date.now(),
              createdAt: Date.now(),
              status: 'completed',
              folder: 'studio',
              category: 'generation',
              projectId: targetProj
            };

            setGallery(prev => prev.map(item => item.id === tempId ? completedAsset : item));

            try {
              fetch(getApiUrl('/api/save-asset'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  url: completedAsset.url,
                  type: 'video',
                  prompt: completedAsset.prompt,
                  engine: completedAsset.engine,
                  aspect: completedAsset.aspectRatio,
                  projectId: targetProj,
                  userId
                })
              }).catch(e => console.debug('[StudioPage] Save asset fallback:', e));
            } catch (saveErr) {
              console.warn('[StudioPage] Save asset error:', saveErr);
            }

            try {
              useAppStore.getState().addProjectAsset(completedAsset, targetProj);
            } catch (_) {
              /* ignore */
            }
            try {
              useAppStore.getState().addUnifiedAsset(completedAsset);
            } catch (_) {
              /* ignore */
            }

            const showToast = useAppStore.getState().showToast;
            if (showToast) showToast(isFlashPro ? "Flash Pro video generated successfully!" : "Seedance 2.5 video generated successfully!", "success");
            return;
          }

          const taskId = data.requestId;
          if (!taskId) throw new Error(data.error || "No task ID returned from Seedance API");

          await pollSeedanceTask(taskId, promptToUse, activeRatio, data.engine || engineToUse, tempId);
          return;
        }

        let endpoint = getApiUrl('/api/veo-i2v');
        let payload = {};

        if (isOmni) {
          endpoint = getApiUrl('/api/omni-i2v');
          const isMultiReference = customOptions?.multiReferenceMode === true || panelTab === 'omni-multi';
          const rawMultiSlotSource = customOptions?.multiImageSlots || (customOptions?.omniMultiImages || omniMultiImages || [])
            .map((url, slot) => url ? { slot, tag: `@image${slot + 1}`, url } : null)
            .filter(Boolean);
          const multiImageSlots = await Promise.all(
            rawMultiSlotSource.map(async (slotItem) => {
              if (!slotItem) return null;
              const slotIdx = (typeof slotItem === 'object' && Number.isInteger(slotItem.slot)) ? slotItem.slot : 0;
              const rawUrl = typeof slotItem === 'string' ? slotItem : (slotItem.url || slotItem.imageUrl || slotItem.data);
              if (!rawUrl) return null;
              const resolvedUrl = await resolveBlobToBase64(rawUrl);
              return resolvedUrl ? { slot: slotIdx, tag: slotItem.tag || `@image${slotIdx + 1}`, url: resolvedUrl } : null;
            })
          ).then(arr => arr.filter(Boolean));

          const rawMultiImages = [
            ...multiImageSlots.map(s => s.url),
            ...(customOptions?.omniMultiImages || []),
            ...(customOptions?.reference_image_urls || []),
            ...(omniMultiImages || [])
          ].filter(Boolean);
          const resolvedMultiImages = Array.from(new Set((await Promise.all(rawMultiImages.map(img => resolveBlobToBase64(img)))).filter(Boolean)));
          // 3-slot reference video mapping for @video1, @video2, @video3
          const multiVidSlotSource = (customOptions?.multiVideoSlots || customOptions?.omniMultiVideos || omniMultiVideos || []);
          const resolvedMultiVideoSlots = await Promise.all([0, 1, 2].map(async (slotIdx) => {
            let item = null;
            if (Array.isArray(multiVidSlotSource)) {
              item = multiVidSlotSource.find(v => v && typeof v === 'object' && v.slot === slotIdx) || multiVidSlotSource[slotIdx];
            }
            if (!item) return null;
            const url = typeof item === 'string' ? item : (item.url || item.imageUrl || item.data);
            if (!url) return null;
            const resolvedUrl = await resolveBlobToBase64(url);
            return resolvedUrl ? { slot: slotIdx, tag: `@video${slotIdx + 1}`, url: resolvedUrl, duration: item?.duration || 10 } : null;
          }));

          const activeRefVideoItems = resolvedMultiVideoSlots.filter(Boolean);
          const rawMultiVideos = [
            ...activeRefVideoItems.map(v => v.url),
            ...(customOptions?.reference_video_urls || []),
            ...(customOptions?.refVideos || []),
            ...(customOptions?.ref_videos || [])
          ].filter(Boolean);
          const resolvedMultiVideos = Array.from(new Set(rawMultiVideos));
          
          // MultiRef images are all visual references. Do not silently promote
          // Image 1 to a start frame; only the regular Omni tab uses keyframes.
          const rawPrimary = isMultiReference
            ? null
            : (customOptions?.firstFrame || firstFrameImage || omniFirstFrameImage || resolvedMultiImages[0] || null);
          const rawSecondary = isMultiReference
            ? null
            : (customOptions?.lastFrame || lastFrameImage || omniLastFrameImage || null);
          const primaryImg = await resolveBlobToBase64(rawPrimary);
          const secondaryImg = await resolveBlobToBase64(rawSecondary);
          const resolvedOmniRefImages = Array.from(new Set((await Promise.all([
            ...(customOptions?.omniRefImages || omniRefImages || []),
            ...resolvedMultiImages
          ].filter(Boolean).map(img => resolveBlobToBase64(img)))).filter(Boolean)));
          const refVidRaw = customOptions?.omniRefVideoPreview || omniRefVideoPreview || customOptions?.refVideo || resolvedMultiVideos[0] || null;
          const resolvedOmniRefVideo = refVidRaw ? await resolveBlobToBase64(refVidRaw) : null;

          let directedPrompt = promptToUse;
          if (primaryImg && secondaryImg) {
            directedPrompt = `[Start Frame: initial starting image at 0s] [End Frame: final ending image at ${activeDuration}s]. The video MUST begin directly at the first frame at 0s, animate smoothly through: ${promptToUse}, and conclude seamlessly matching the last frame at ${activeDuration}s. Single continuous shot.`;
          } else if (primaryImg) {
            directedPrompt = `[Start Frame: initial starting image at 0s]. The video MUST begin directly at this first frame at 0s and animate smoothly through: ${promptToUse}.`;
          } else if (secondaryImg) {
            directedPrompt = `[End Frame: final ending image at ${activeDuration}s]. The video MUST animate through: ${promptToUse}, and conclude seamlessly matching this last frame at ${activeDuration}s.`;
          }

          const hasMultiRefs = multiImageSlots.length > 0 || resolvedMultiVideos.length > 0 || resolvedOmniRefImages.length > 0 || !!resolvedOmniRefVideo;
          const taskToUse = (primaryImg && secondaryImg) ? 'reference_to_video' : (hasMultiRefs ? 'reference_to_video' : (omniTask || 'image_to_video'));

          const finalRefImages = resolvedMultiImages.length > 0 ? resolvedMultiImages : resolvedOmniRefImages;
          const finalRefVideos = resolvedMultiVideos.length > 0 ? resolvedMultiVideos : (resolvedOmniRefVideo ? [resolvedOmniRefVideo] : []);

          console.log('[StudioPage] Omni payload packaged:', {
            hasMultiRefs,
            taskToUse,
            refVideosCount: finalRefVideos.length,
            refImagesCount: finalRefImages.length,
            activeRefVideoItemsCount: activeRefVideoItems.length
          });

          const audioDirectedPrompt = applyCinemaAudioPreferences(directedPrompt, {
            generateAudio: activeAudio !== false,
            generateMusic: activeMusic,
          });
          payload = {
            prompt: audioDirectedPrompt,
            motionPrompt: audioDirectedPrompt,
            model: 'gemini-omni-1.2-flash',
            task: taskToUse,
            duration: activeDuration,
            aspectRatio: activeRatio,
            resolution: activeResolution,
            generateAudio: effectiveAudio,
            generateMusic: activeMusic,
            image: primaryImg,
            firstFrame: primaryImg,
            firstFrameImage: primaryImg,
            lastFrame: secondaryImg,
            lastFrameImage: secondaryImg,
            imageEnd: secondaryImg,
            refImages: finalRefImages,
            ref_images: finalRefImages,
            multiImageSlots,
            multiReferenceMode: isMultiReference,
            refVideos: finalRefVideos,
            ref_videos: finalRefVideos,
            reference_video_urls: finalRefVideos,
            multiVideoSlots: resolvedMultiVideoSlots,
            omniMultiVideos: resolvedMultiVideoSlots,
            refVideo: finalRefVideos[0] || undefined,
            video: finalRefVideos[0] || undefined,
            sourceVideo: finalRefVideos[0] || undefined,
            userId,
            asyncJob: true
          };
        } else {
          endpoint = getApiUrl('/api/veo-i2v');
          const rawPrimary = customOptions?.firstFrame || firstFrameImage || omniFirstFrameImage || null;
          const rawSecondary = customOptions?.lastFrame || lastFrameImage || omniLastFrameImage || null;
          const primaryImg = await resolveBlobToBase64(rawPrimary);
          const secondaryImg = await resolveBlobToBase64(rawSecondary);

          let directedPrompt = promptToUse;
          if (primaryImg && secondaryImg) {
            directedPrompt = `[Start Frame: initial starting image at 0s] [End Frame: final ending image at ${activeDuration}s]. The video MUST begin directly at the first frame at 0s, animate smoothly through: ${promptToUse}, and conclude seamlessly matching the last frame at ${activeDuration}s.`;
          } else if (primaryImg) {
            directedPrompt = `[Start Frame: initial starting image at 0s]. The video starts directly from this first frame: ${promptToUse}.`;
          } else if (secondaryImg) {
            directedPrompt = `[End Frame: final ending image at ${activeDuration}s]. The video concludes seamlessly matching this last frame: ${promptToUse}.`;
          }

          const audioDirectedPrompt = applyCinemaAudioPreferences(directedPrompt, {
            generateAudio: activeAudio !== false,
            generateMusic: activeMusic,
          });
          payload = {
            prompt: audioDirectedPrompt,
            motionPrompt: audioDirectedPrompt,
            model: engineToUse,
            engine: engineToUse,
            duration: activeDuration,
            aspectRatio: activeRatio,
            resolution: activeResolution,
            generateAudio: effectiveAudio,
            generateMusic: activeMusic,
            image: primaryImg,
            firstFrame: primaryImg,
            firstFrameImage: primaryImg,
            lastFrame: secondaryImg,
            lastFrameImage: secondaryImg,
            imageEnd: secondaryImg,
            userId
          };
        }

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          const errText = await res.text();
          let parsedError = `Server responded with status ${res.status}`;
          try {
            const parsed = JSON.parse(errText);
            if (parsed.error) parsedError = parsed.error;
          } catch (_) {
            if (errText && errText.length < 200 && !errText.startsWith('<')) {
              parsedError = errText;
            }
          }
          throw new Error(parsedError);
        }

        let data;
        try {
          data = await res.json();
        } catch (_) {
          throw new Error(`Invalid JSON response from server (${res.status})`);
        }
        if (data.error) throw new Error(data.error);

        if ((res.status === 202 || data.status === 'processing') && data.jobId) {
          try {
            useAppStore.getState().updateActiveGenerationJob(tempId, {
              jobId: data.jobId,
              status: 'processing',
              statusLabel: `Rendering ${engineDisplayLabel}...`,
            });
          } catch (_) { /* ignore */ }
          await pollOmniTask(data.jobId, promptToUse, activeRatio, engineDisplayLabel, tempId);
          return;
        }

        const videoUrl = data.videoUrl || data.url || data.result;

        const finishedMainItem = {
          id: tempId,
          type: 'video',
          status: 'completed',
          url: videoUrl,
          prompt: promptToUse || 'Cinematic Video',
          engine: engineDisplayLabel,
          aspectRatio: activeRatio,
          aspect: activeRatio,
          timestamp: Date.now(),
          projectId: targetProj
        };

        setGallery(prev => prev.map(item => item.id === tempId ? finishedMainItem : item));

        if (videoUrl) {
          try {
            fetch(getApiUrl('/api/save-asset'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                url: videoUrl,
                type: 'video',
                prompt: promptToUse,
                engine: engineToUse,
                aspect: activeRatio,
                projectId: targetProj,
                userId
              })
            }).catch(err => console.debug('[StudioPage] Gallery persistence fallback:', err));
          } catch (saveErr) {
            console.warn('[StudioPage] Save asset error:', saveErr);
          }
        }

        try {
          useAppStore.getState().addProjectAsset(finishedMainItem, targetProj);
        } catch (_) {
          /* ignore */
        }
        try {
          useAppStore.getState().addUnifiedAsset(finishedMainItem);
        } catch (_) {
          /* ignore */
        }
        try {
          useAppStore.getState().removeActiveGenerationJob(tempId);
        } catch (_) {
          /* ignore */
        }

        if (data.newCredits !== undefined && typeof updateShortsBalance === 'function') {
          updateShortsBalance(data.newCredits);
        }
      } catch (err) {
        console.error("Generation error:", err);
        const errMsg = err.message || 'Video generation failed';
        const isPolicy = errMsg.includes('Responsible AI') || 
                         errMsg.includes('celebrities') || 
                         errMsg.includes('policy') ||
                         errMsg.includes('Policy') ||
                         errMsg.includes('prohibited') ||
                         errMsg.includes('prominent individuals') ||
                         errMsg.includes('recognizable') ||
                         errMsg.includes('content_blocked') ||
                         errMsg.includes('Content Safety') ||
                         errMsg.includes('violates Google');

        setGallery(prev => prev.map(item => item.id === tempId ? {
          ...item,
          status: 'failed',
          loading: false,
          error: errMsg
        } : item));
        try {
          useAppStore.getState().removeActiveGenerationJob(tempId);
        } catch (_) {
          /* ignore */
        }

        // Immediately reset any active cooldown in SidePanel
        try {
          window.dispatchEvent(new CustomEvent('zerolens_reset_cooldown'));
        } catch (err) {
          console.debug(err);
        }

        const showToast = useAppStore.getState().showToast;
        if (showToast) {
          if (isPolicy) {
            showToast(
              "⚠️ Google Policy Restriction: Blocked by Responsible AI. Credits refunded (100%). Use Seedance 2.5 to bypass.",
              "policy",
              {
                label: "Try Seedance 2.5",
                onClick: () => {
                  setPanelTab('seedance-2.5');
                  setActiveEngine('seedance-2.5');
                }
              }
            );
          } else {
            showToast(errMsg, "error");
          }
        }
      } finally {
        const elapsed = Date.now() - lastGenerateAtRef.current;
        if (elapsed >= GENERATE_COOLDOWN_MS) {
          clearTimeout(submitLockTimer);
          setIsSubmitting(false);
        }
      }
    });
  };

  const handleClearGallery = () => {
    if (window.confirm("Are you sure you want to clear your studio video gallery?")) {
      setGallery([]);
    }
  };

  const handleDeleteItem = (id, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const idStr = String(id);
    try {
      dismissedIdsRef.current.add(idStr);
      const dismissedKey = `zl_studio_dismissed_ids_${userId && userId !== 'anon' ? userId : 'anon'}`;
      localStorage.setItem(dismissedKey, JSON.stringify([...dismissedIdsRef.current].slice(-500)));
    } catch (err) {
      console.debug(err);
    }
    setGallery(prev => {
      const next = prev.filter(item => String(item?.id) !== idStr);
      try {
        const cleanForStorage = next.filter(item => item && !item.loading && item.status !== 'generating' && item.status !== 'failed' && item.status !== 'error' && item.url && !item.url.startsWith('blob:')).slice(0, 100);
        const json = JSON.stringify(cleanForStorage);
        localStorage.setItem(galleryLSKey, json);
        if (!userId || userId === 'anon') localStorage.setItem('cs_gallery', json);
      } catch (err) {
        console.debug('[StudioPage] localStorage sync failed:', err);
      }
      return next;
    });
    if (lightboxItem && String(lightboxItem.id) === idStr) {
      setLightboxItem(null);
    }
    // Purge from backend database if it was a saved asset
    try {
      if (id && /^\d+$/.test(idStr)) {
        fetch(getApiUrl(`/api/delete-asset/${id}`), { method: 'DELETE' }).catch((fetchErr) => {
          console.debug(fetchErr);
        });
      }
    } catch (err) {
      console.debug(err);
    }
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Card removed from gallery.", "info");
  };

  const handleDownload = async (url, nameOrType, maybeId) => {
    if (!url) return;
    const showToast = useAppStore.getState().showToast;

    let filename = 'zerolens-video.mp4';
    let isImg = false;
    if (typeof nameOrType === 'string' && nameOrType.includes('.')) {
      filename = nameOrType;
      isImg = /\.(png|jpe?g|webp|gif)$/i.test(nameOrType);
    } else {
      isImg = Boolean(nameOrType === 'image' || url.match(/\.(png|jpg|jpeg|webp|gif)($|\?)/i));
      filename = `zerolens-${maybeId || Date.now()}.${isImg ? 'png' : 'mp4'}`;
    }

    if (showToast) showToast(isImg ? "Preparing image for gallery..." : "Preparing video for gallery...", "info");

    const result = await saveMediaToGallery({
      url: resolveUrl(url),
      filename,
      kind: isImg ? 'image' : 'video',
      title: isImg ? 'ZeroLens Studio Image' : 'ZeroLens Studio Video',
    });

    if (result.status === 'cancelled') return;
    if (result.status === 'shared' || result.status === 'downloaded') {
      if (showToast) showToast(result.message || "Saved to your device!", "success");
      return;
    }
    if (result.status === 'needs_tap') {
      if (showToast) showToast(result.message || "Ready! Tap Save again to open your Gallery sheet.", "info");
      return;
    }

    // Fallback to direct download helper if saveMediaToGallery reported an error
    const success = await downloadDirect(url, filename);
    if (success) {
      if (showToast) showToast("Download saved to your device!", "success");
    } else {
      if (showToast) showToast(result.message || "Could not save asset.", "error");
    }
  };

  // Extract video frame screenshot and set as Keyframe (First Frame)
  const handleUseAsKeyframe = async (item, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const showToast = useAppStore.getState().showToast;

    if (item.type === 'image' || (!item.type && !item.url?.includes('.mp4'))) {
      setFirstFrameImage(item.url);
      setFirstFramePreview(item.url);
      setOmniFirstFrameImage(item.url);
      setOmniFirstFramePreview(item.url);
      if (showToast) showToast("Image set as Start Frame (FF)!", "success");
      return;
    }

    // Video: Extract keyframe screenshot
    if (showToast) showToast("Extracting video keyframe screenshot...", "info");
    try {
      const frameDataUrl = await extractVideoFrame(item.url, 0);
      setFirstFrameImage(frameDataUrl);
      setFirstFramePreview(frameDataUrl);
      setOmniFirstFrameImage(frameDataUrl);
      setOmniFirstFramePreview(frameDataUrl);
      if (showToast) showToast("Video frame captured and set as Start Frame!", "success");
    } catch (err) {
      console.error("[StudioPage] Frame extraction error:", err);
      setOmniRefVideoPreview(item.url);
      setPanelTab('omni');
      if (showToast) showToast("Loaded as Omni Reference Video.", "info");
    }
  };

  // Send item (Image or Video) to Omni Reference payload
  const handleUseAsOmniRef = (item, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const showToast = useAppStore.getState().showToast;

    const isVid = item.type === 'video' || item.url?.includes('.mp4');

    if (!isVid) {
      // It's an image: set as Omni First Frame / Reference Image & Slot 1
      setOmniFirstFrameImage(item.url);
      setOmniFirstFramePreview(item.url);
      setFirstFrameImage(item.url);
      setFirstFramePreview(item.url);
      setOmniMultiImages(prev => {
        const next = Array.isArray(prev) ? [...prev] : ['', '', '', ''];
        next[0] = item.url;
        return next;
      });
      setPanelTab('omni-multi');
      if (showToast) showToast("Image loaded as Omni Reference!", "success");
      return;
    }

    // It's a video: set as Omni Driving Reference Video & Slot 1
    setOmniRefVideoPreview(item.url);
    setOmniMultiVideos(prev => {
      const next = Array.isArray(prev) ? [...prev] : ['', '', ''];
      next[0] = item.url;
      return next;
    });
    setPanelTab('omni-multi');
    if (showToast) showToast("Video loaded into Omni Reference Driving Video payload!", "success");
  };

  // Extract screenshot directly from gallery card
  const handleExtractScreenshotToGallery = async (item, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Capturing video frame screenshot...", "info");
    try {
      const frameDataUrl = await extractVideoFrame(item.url, 0);
      const newId = 'frame_' + Date.now();
      const cleanPrompt = item.prompt ? item.prompt.replace(/^Screenshot:\s*/i, '').trim() : 'Studio Video Screenshot';
      const activeProj = item.projectId || activeProjectId || 'default';
      const activeUserId = userId || useAppStore.getState().userProfile?.id || 'anon';
      const newImageItem = {
        id: newId,
        type: 'image',
        url: frameDataUrl,
        prompt: cleanPrompt,
        engine: 'Screenshot',
        aspect: item.aspectRatio || item.aspect || '16:9',
        timestamp: Date.now(),
        ts: Date.now(),
        projectId: activeProj
      };
      setGallery(prev => [newImageItem, ...prev]);

      // Persist in the active user's cache only.
      try {
        if (activeUserId && activeUserId !== 'anon') {
          const csUserKey = `cinematic_studio_gallery_${activeUserId}`;
          const existing = JSON.parse(localStorage.getItem(csUserKey) || '[]');
          localStorage.setItem(csUserKey, JSON.stringify([newImageItem, ...existing]));
        } else {
          const guestItems = JSON.parse(localStorage.getItem('cs_studio_gallery') || '[]');
          localStorage.setItem('cs_studio_gallery', JSON.stringify([newImageItem, ...guestItems]));
        }
      } catch (storageErr) {
        console.debug('[StudioPage] localStorage sync fallback:', storageErr);
      }

      if (showToast) showToast("Screenshot added to gallery!", "success");

      fetch(getApiUrl('/api/save-asset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData: frameDataUrl,
          fileName: `screenshot_${Date.now()}.png`,
          userId: activeUserId,
          type: 'image',
          aspect: item.aspectRatio || item.aspect || '16:9',
          prompt: cleanPrompt,
          engine: 'Screenshot',
          projectId: activeProj,
          metadata: {
            aspect: item.aspectRatio || item.aspect || '16:9',
            projectId: activeProj,
            engine: 'Screenshot',
            prompt: cleanPrompt
          }
        })
      }).then(r => r.json()).then(data => {
        const savedUrl = data.url || data.path;
        if (savedUrl) {
          setGallery(prev => prev.map(i => i.id === newId ? { ...i, url: savedUrl } : i));
          try {
            if (activeUserId && activeUserId !== 'anon') {
              const csUserKey = `cinematic_studio_gallery_${activeUserId}`;
              const existing = JSON.parse(localStorage.getItem(csUserKey) || '[]');
              localStorage.setItem(csUserKey, JSON.stringify(existing.map(i => i.id === newId ? { ...i, url: savedUrl } : i)));
            }
          } catch (csErr) {
            console.debug('[StudioPage] csUserKey update fallback:', csErr);
          }
        }
      }).catch(err => console.debug("[StudioPage] Save asset fallback:", err));
    } catch (err) {
      console.error("[StudioPage] Frame capture error:", err);
      if (showToast) showToast("Could not capture screenshot.", "error");
    }
  };

  // Send Image or Extracted Video Frame to Multi-Ref Image Slot (@image1..@image4)
  const handleUseAsMultiRefImage = async (item, slotIdx = null, e = null) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const showToast = useAppStore.getState().showToast;
    let targetImgUrl = item.url;

    // If item is video, extract screenshot frame first
    if (item.type === 'video' || (item.url && item.url.includes('.mp4'))) {
      if (showToast) showToast("Extracting video frame screenshot...", "info");
      try {
        targetImgUrl = await extractVideoFrame(item.url, 0);
      } catch (err) {
        console.error("[StudioPage] Frame extraction error:", err);
        if (showToast) showToast("Could not extract frame from video.", "error");
        return;
      }
    }

    // Determine slot index: if specified, use it; otherwise first empty slot or 0
    let targetIdx = slotIdx;
    if (targetIdx === null || targetIdx < 0 || targetIdx > 3) {
      const emptyIdx = omniMultiImages.findIndex(img => !img);
      targetIdx = emptyIdx !== -1 ? emptyIdx : 0;
    }

    setOmniMultiImages(prev => {
      const next = Array.isArray(prev) ? [...prev] : ['', '', '', ''];
      next[targetIdx] = targetImgUrl;
      return next;
    });
    setPanelTab('omni-multi');

    // Auto-insert tag in prompt if missing
    const tag = `@image${targetIdx + 1}`;
    if (omniPromptText && !omniPromptText.includes(tag)) {
      setOmniPromptText(prev => prev.trim() ? `${prev.trim()} ${tag}` : tag);
    }

    if (showToast) showToast(`Assigned to Multi-Ref ${tag}!`, "success");
  };

  // Send Video to Multi-Ref Video Slot (@video1..@video3) with strict 10s max duration check
  const handleUseAsMultiRefVideo = async (item, slotIdx = null, e = null) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const showToast = useAppStore.getState().showToast;

    if (item.type === 'image' || (!item.type && !item.url?.includes('.mp4'))) {
      if (showToast) showToast("This asset is an image. Use 'Send to Image Reference' instead.", "info");
      return;
    }

    // Strict 10-second duration validation
    let dur = Number(item.duration) || 0;
    if (!dur || dur <= 0) {
      dur = await getVideoDuration(item.url);
    }

    if (dur > 15.05) {
      const formattedDur = Math.round(dur * 10) / 10;
      const errMsg = `Video reference exceeds 15s limit (${formattedDur}s detected). Only clips up to 15s are allowed.`;
      if (showToast) showToast(errMsg, "error");
      else alert(errMsg);
      return;
    }

    // Determine target slot (0..2)
    let targetIdx = slotIdx;
    if (targetIdx === null || targetIdx < 0 || targetIdx > 2) {
      const emptyIdx = omniMultiVideos.findIndex(v => !v);
      targetIdx = emptyIdx !== -1 ? emptyIdx : 0;
    }

    setOmniMultiVideos(prev => {
      const next = Array.isArray(prev) ? [...prev] : ['', '', ''];
      next[targetIdx] = item.url;
      return next;
    });
    setPanelTab('omni-multi');

    // Auto-insert tag in prompt if missing
    const tag = `@video${targetIdx + 1}`;
    if (omniPromptText && !omniPromptText.includes(tag)) {
      setOmniPromptText(prev => prev.trim() ? `${prev.trim()} ${tag}` : tag);
    }

    if (showToast) showToast(`Assigned to Multi-Ref ${tag}!`, "success");
  };

  // Video Extension handler for Omni 1.1 Flash
  const handleExtendVideo = (item) => {
    if (!item) return;
    useAppStore.getState().setExtensionSourceVideo?.(item);
    setPanelTab('omni-multi');
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Loaded clip into Extension Panel (+4s / +8s)", "info");
  };

  // Send Image or Extracted Video Frame to Kling Motion Subject
  const handleUseAsMotionSubject = async (item, e = null) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const showToast = useAppStore.getState().showToast;
    let targetImgUrl = item.url;

    if (item.type === 'video' || (item.url && item.url.includes('.mp4'))) {
      if (showToast) showToast("Extracting video frame as Motion Subject...", "info");
      try {
        targetImgUrl = await extractVideoFrame(item.url, 0);
      } catch (err) {
        console.error("[StudioPage] Frame extraction error:", err);
        if (showToast) showToast("Could not extract frame from video.", "error");
        return;
      }
    }

    setMotionSubjectImage(targetImgUrl);
    setMotionSubjectPreview(targetImgUrl);
    setPanelTab('motion');
    if (showToast) showToast("Set as Kling Motion Subject Image!", "success");
  };

  // Send Video to Kling Motion Driving Video (3s-30s)
  const handleUseAsMotionVideo = async (item, e = null) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const showToast = useAppStore.getState().showToast;

    if (item.type === 'image' || (!item.type && !item.url?.includes('.mp4'))) {
      if (showToast) showToast("Please select a video file for Motion Pattern.", "info");
      return;
    }

    let dur = Number(item.duration) || 0;
    if (!dur || dur <= 0) {
      dur = await getVideoDuration(item.url);
    }

    if (dur > 30.5) {
      const errMsg = `Motion reference video exceeds 30s limit (${Math.round(dur)}s). Max allowed is 30s.`;
      if (showToast) showToast(errMsg, "error");
      return;
    }

    if (dur < 2.8) {
      const errMsg = `Motion reference video is too short (${Math.round(dur)}s). Min required is 3s.`;
      if (showToast) showToast(errMsg, "error");
      return;
    }

    const roundedDur = Math.max(3, Math.min(30, Math.round(dur)));
    setMotionRefVideo(item.url);
    setMotionRefVideoPreview(item.url);
    setMotionRefVideoDuration(roundedDur);
    setPanelTab('motion');
    if (showToast) showToast(`Set as Motion Reference Video (${roundedDur}s)!`, "success");
  };

  const handleUpscale = async (item) => {
    const showToast = useAppStore.getState().showToast;
    const user = useAppStore.getState().user;
    const userId = user?.id;
    const spendShorts = useAppStore.getState().spendShorts;

    setUpscalingItems(prev => ({ ...prev, [item.id]: true }));
    
    try {
      if (item.type === 'video') {
        const durationSec = Math.max(1, Math.round(Number(item.duration) || 5));
        const creditCost = durationSec * (SHORTS_COST.video_upscale_per_second || 5);

        if (spendShorts && userId) {
          const spendResult = await spendShorts(userId, creditCost, 'video_upscale_1080p');
          if (!spendResult.success) {
            if (showToast) showToast(`Insufficient Coins! Video upscale requires ${creditCost} Coins.`, "error");
            return;
          }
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
          aspect: item.aspect || '16:9',
          duration: durationSec,
          ts: Date.now(),
          projectId: activeProjectId
        };

        // Insert new generating card at top of gallery immediately
        setGallery(prev => [placeholderItem, ...prev]);

        if (showToast) showToast(`Compiling 1080p HD video in gallery (${durationSec}s · ${creditCost} Coins)...`, "info");

        const resp = await fetch(getApiUrl('/api/video/upscale'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            videoUrl: item.url,
            video: item.url,
            duration: durationSec,
            aspectRatio: item.aspect || '16:9',
            resolution: '1080p',
            prompt: item.prompt || 'Cinematic video',
            userId,
            creditReason: 'video_upscale_1080p'
          })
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
        if (spendShorts && userId) {
          const spendResult = await spendShorts(userId, 2, 'image_upscale_4k');
          if (!spendResult.success) {
            if (showToast) showToast("Insufficient Coins for 2K upscale.", "error");
            return;
          }
        }
        if (showToast) showToast("Initiating 2K image refinement...", "info");

        const resp = await fetch(getApiUrl('/api/generate-image'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'gemini-nano-banana-3',
            prompt: `REFINE TO 2K: Upscale this image to high resolution. [Semantic Context: ${item.prompt || 'Cinematic portrait'}]`,
            aspect_ratio: item.aspect || '16:9',
            quality: '2k',
            imageSize: '2K',
            resolution: '2K',
            referenceImages: [item.url],
            userId,
            creditReason: 'image_upscale_4k'
          })
        });

        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Upscale request failed.');

        if (data.url) {
          const newItem = {
            id: Date.now(),
            type: 'image',
            url: data.url,
            prompt: `${item.prompt || 'Generated image'} (2K Upscaled)`,
            engine: `${item.engine || 'Image'} (2K)`,
            aspect: item.aspect || "16:9",
            ts: Date.now(),
            projectId: activeProjectId
          };

          setGallery(prev => [newItem, ...prev]);
          setLightboxItem(newItem);
          if (showToast) showToast("Image successfully upscaled to 2K!", "success");
        }
      }
    } catch (err) {
      console.error("[Upscale Error]:", err);
      if (showToast) showToast(`Upscale failed: ${err.message}`, "error");
    } finally {
      setUpscalingItems(prev => ({ ...prev, [item.id]: false }));
    }
  };

  const handleGenerateAnglesGrid = () => {
    setShowAnglesModal(true);
  };

  const handleSaveRefBoard = () => {
    const snapshot = Object.fromEntries(Object.keys(DEFAULT_STAGED_REF_BOARD).map(category => [
      category,
      Array.isArray(stagedRefBoard?.[category]) ? stagedRefBoard[category] : []
    ]));
    setSavedRefBoard(snapshot);
    setStagedRefBoard(snapshot);
    try {
      const key = `zl_studio_ref_board_${userId && userId !== 'anon' ? userId : 'anon'}`;
      localStorage.setItem(key, JSON.stringify(snapshot));
    } catch (err) {
      console.debug('[StudioPage] Reference board cache write failed:', err);
    }
    setShowRefBoard(false);
  };

  const handleCancelRefBoard = () => {
    setStagedRefBoard(savedRefBoard);
    setShowRefBoard(false);
  };


  return {
    fileInputRef,
    refUploadInputRef,
    handleFileUpload,
    localExtensionSourceVideo,
    setLocalExtensionSourceVideo,
    extensionSourceVideo,
    setExtensionSourceVideo,
    extensionDuration,
    setExtensionDuration,
    extensionPrompt,
    setExtensionPrompt,
    checkAuthAndRun,
    activeEngine,
    setActiveEngine,
    activeTab,
    setActiveTab,
    panelTab,
    setPanelTab,
    promptText,
    setPromptText,
    omniPromptText,
    setOmniPromptText,
    duration,
    setDuration,
    aspectRatio,
    setAspectRatio,
    resolution,
    setResolution,
    generateAudio,
    setGenerateAudio,
    generateMusic,
    setGenerateMusic,
    omniTask,
    setOmniTask,
    firstFrameImage,
    setFirstFrameImage,
    firstFramePreview,
    setFirstFramePreview,
    lastFrameImage,
    setLastFrameImage,
    lastFramePreview,
    setLastFramePreview,
    omniFirstFrameImage,
    setOmniFirstFrameImage,
    omniFirstFramePreview,
    setOmniFirstFramePreview,
    omniLastFrameImage,
    setOmniLastFrameImage,
    omniLastFramePreview,
    setOmniLastFramePreview,
    omniRefImages,
    setOmniRefImages,
    omniRefPreviews,
    setOmniRefPreviews,
    omniMultiImages,
    setOmniMultiImages,
    omniMultiVideos,
    setOmniMultiVideos,
    omniRefVideoPreview,
    setOmniRefVideoPreview,
    omniRefVideoDuration,
    setOmniRefVideoDuration,
    motionSubjectImage,
    setMotionSubjectImage,
    motionSubjectPreview,
    setMotionSubjectPreview,
    motionRefVideo,
    setMotionRefVideo,
    motionRefVideoPreview,
    setMotionRefVideoPreview,
    motionRefVideoDuration,
    setMotionRefVideoDuration,
    motionMode,
    setMotionMode,
    characterOrientation,
    setCharacterOrientation,
    backgroundSource,
    setBackgroundSource,
    uploadTarget,
    setUploadTarget,
    isUploading,
    setIsUploading,
    showRefBoard,
    setShowRefBoard,
    stagedRefBoard,
    setStagedRefBoard,
    allRefItems: Object.values(stagedRefBoard || {}).flat(),
    handleRefBoardUpload,
    showLibPicker,
    setShowLibPicker,
    libPickerTarget,
    setLibPickerTarget,
    activeRefUploadCategory,
    setActiveRefUploadCategory,
    seedanceRefs,
    setSeedanceRefs,
    handleSeedanceRefUpload,
    handleRemoveSeedanceRef,
    showProjectDropdown,
    setShowProjectDropdown,
    showNewProjectModal,
    setShowNewProjectModal,
    newProjectName,
    setNewProjectName,
    gallery,
    setGallery,
    isGalleryLoading,
    setIsGalleryLoading,
    fetchAssets,
    activeJobs,
    activeJobsCount,
    maxConcurrent,
    isBusy,
    userCredits,
    canGenerate,
    isSubmitting,
    setIsSubmitting,
    lightboxItem,
    setLightboxItem,
    showInpaint,
    setShowInpaint,
    showStoryboard,
    setShowStoryboard,
    showAnglesModal,
    setShowAnglesModal,
    angle,
    setAngle,
    upscalingItems,
    setUpscalingItems,
    isSidebarOpen,
    setIsSidebarOpen,
    isMobile,
    setIsMobile,
    windowWidth,
    setWindowWidth,
    mobileTab,
    setMobileTab,
    galleryFilter,
    setGalleryFilter,
    folderFilter,
    setFolderFilter,
    aspectFilter,
    setAspectFilter,
    galleryLayout,
    setGalleryLayout,
    galleryDensity,
    setGalleryDensity,
    getAspectClass,
    currentProjectItems,
    galleryCounts,
    filteredGallery,
    displayGalleryItems,
    masonryColumns,
    handleClearRef,
    requiredCredits,
    handleExtensionGenerate,
    handleOmniEditGenerate,
    handleGenerate,
    handleClearGallery,
    handleDeleteItem,
    handleDownload,
    handleUseAsKeyframe,
    handleUseAsOmniRef,
    handleExtractScreenshotToGallery,
    handleUseAsMultiRefImage,
    handleUseAsMultiRefVideo,
    handleExtendVideo,
    handleUseAsMotionSubject,
    handleUseAsMotionVideo,
    handleUpscale,
    handleGenerateAnglesGrid,
    handleSaveRefBoard,
    handleCancelRefBoard,
    userId,
    userProfile,
    projects,
    setProjects,
    activeProjectId,
    setActiveProjectId
  };
}
