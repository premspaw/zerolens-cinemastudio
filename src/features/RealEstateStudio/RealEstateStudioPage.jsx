import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Check,
  ChevronDown,
  FileImage,
  Film,
  Loader2,
  Pause,
  Play,
  Settings2,
  Sparkles,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store';
import { supabase } from '../../lib/supabase';
import { getApiUrl } from '../../config/apiConfig';
import { getVivixVideoQuality, isVivixVideoModel, vivixReferenceCredits, VIVIX_AUTO_MODEL_ID, VIVIX_MAX_MOTION_BYTES, VIVIX_MAX_MOTION_SECONDS, VIVIX_MODEL_ID, VIVIX_RESOLUTION, VIVIX_VIDEO_QUALITIES } from '../../config/vivixVideo';
import { cn } from '../../lib/utils';
import { Icon3DCinema, Icon3DRealEstate } from '../../components/panels/Sidebar3DIcons';
import { ReferenceBundleDeck } from '../../components/cinemaStudio/sidepanel/ReferenceBundleDeck';
import {
  configureWalkthroughShot,
  CUSTOM_DIRECTOR,
  DIRECT_INTERIOR_TOUR,
  floorPlanGeometryEvidence,
  getPropertySources,
  planPropertyKeyframes,
  planPropertyShots,
  propertyKeyframeVideoInputs,
  propertyStyleDirection,
  PROPERTY_WALKTHROUGH,
  walkthroughScope,
  writePropertyShotPrompt,
} from './propertyFilmDirector';
import WalkthroughShotSettings from './WalkthroughShotSettings';
import RoomVisualizerSection from './RoomVisualizerSection';
import { DEFAULT_3D_ROOMS, Floorplan3DSidebar, Floorplan3DViewport } from './Floorplan3DStudio';
import RealEstateDropUp from './RealEstateDropUp';
import RealEstateResults from './RealEstateResults';
import { PropertyAnalysisReview, PropertyKeyframeReview } from './RealEstateReview';
import PropertyBanner from './PropertyBanner';
import { collectWorkflowMedia } from './realEstateGallery';
import { resetPropertyKeyframe, stopWorkflowAtCheckpoint, updatePropertyAnalysis, waitForNextPoll } from './realEstateWorkflow';
import './realEstateStudio.css';

const REFS_KEY = 'zerolens.real-estate.references.v1';
const WORKFLOW_KEY = 'zerolens.real-estate.workflow.v1';
const HISTORY_KEY = 'zerolens.real-estate.history.v1';
const LOGO_KEY = 'zerolens.real-estate.logo.v1';
const PORTRAIT_KEY = 'zerolens.real-estate.portrait.v1';
const QUALITY_KEY = 'zerolens.real-estate.video-quality.v1';
const SHOT_CONTROLS_KEY = 'zerolens.real-estate.shot-controls.v1';
const TEMPLATE_KEY = 'zerolens.real-estate.template.v1';
const PROMPT_KEY = 'zerolens.real-estate.custom-prompt.v1';
const ROOM_PHOTOS_KEY = 'zerolens.real-estate.room-photos.v1';
const MAX_REFERENCES = 9;
const FILM_TEMPLATES = [
  { value: PROPERTY_WALKTHROUGH, label: 'Floor Plan to Home', badge: 'Part 1', desc: 'White land-plot markings on real land, walls rise into 3D home & interior tour' },
  { value: DIRECT_INTERIOR_TOUR, label: 'Direct Interior Tour', badge: 'Part 2', desc: 'Skips land reveal, tours rooms directly from 2D/3D plan & room photos' },
  { value: CUSTOM_DIRECTOR, label: 'Custom Film (AI Prompt)', badge: 'No Template', desc: 'AI analyzes your photos & prompt to direct custom cinematic shots' },
];
const DEFAULT_PROPERTY_BRAIN = 'gemini-4-neon';
const FALLBACK_PROPERTY_BRAIN = 'gemini-4-hydrogen';
const PANEL_OPTIONS = [
  { value: 'property', label: 'Property', eyebrow: 'Real Estate Studio', shortLabel: 'Property', desc: 'Turn photos & plans into property films', renderIcon: (cls = 'size-8') => <Icon3DRealEstate className={cn(cls, 'shrink-0')} active /> },
  { value: 'floorplan3d', label: '3D Home', eyebrow: '3D Floor Plan', shortLabel: '3D Home', desc: 'Turn your floor plan into a 3D home preview', renderIcon: (cls = 'size-8') => <span className={cn(cls, 'grid shrink-0 place-items-center rounded-xl border border-[#D5FF40]/35 bg-[#1B2210] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]')}><Box className="size-4 text-[#D5FF40]" /></span> },
  { value: 'rooms', label: 'Rooms', eyebrow: '2D & 3D Floor Plan', shortLabel: 'Rooms', desc: 'Analyze floor plan & generate room photos', renderIcon: (cls = 'size-8') => <span className={cn(cls, 'grid shrink-0 place-items-center rounded-xl border border-[#D5FF40]/35 bg-[#1B2210] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]')}><FileImage className="size-4 text-[#D5FF40]" /></span> },
  { value: 'shots', label: 'Shots', eyebrow: 'Camera & Keyframes', shortLabel: 'Shots', desc: 'Per-room frames, camera moves & motion clip', renderIcon: (cls = 'size-8') => <Icon3DCinema className={cn(cls, 'shrink-0')} active /> },
];
const INTERIOR_STYLES = ['Minimalist Indian', 'Modern Luxury', 'Minimalist', 'Contemporary', 'Scandinavian', 'Modern Indian', 'Classic Luxury', 'Preserve Existing Design'];
const SUPPORTED_BRAINS = [
  { value: DEFAULT_PROPERTY_BRAIN, label: 'Gemini 4 Neon' },
  { value: FALLBACK_PROPERTY_BRAIN, label: 'Gemini 4 Hydrogen' },
  { value: 'gemini-4-carbon', label: 'Gemini 4 Carbon' },
];
const IMAGE_MODELS = [
  { value: 'gemini-nano-banana-3', label: 'Nano Banana 3 (NB3)', desc: 'Latest NB3 architectural & interior staging' },
  { value: 'gpt-image-2.6-flare', label: 'GPT 2.6 (Flare)', desc: 'Photorealistic lighting & crisp interior renders' },
];
const VIDEO_ENGINES = [
  { value: VIVIX_MODEL_ID, label: 'MAYA', badge: 'Default', desc: 'Good quality · Budget-friendly property walkthroughs up to 2K' },
  { value: VIVIX_AUTO_MODEL_ID, label: 'Seedance Fast', desc: 'Fast quality · Auto-paced architectural motion & balanced lighting' },
  { value: 'magi', label: 'Magic', badge: 'Best', desc: 'Best cinema quality · Ultra-detailed luxury realism & native sound' },
  { value: 'seedance', label: 'Seedance', desc: 'High quality · Smooth wide-angle sweeps & cinematic room transitions' },
  { value: 'omni', label: 'Omni', desc: 'Quick previews · Fast architectural drafts & clean camera moves' },
];
const VIDEO_QUALITIES = VIVIX_VIDEO_QUALITIES.map(({ resolution, label }) => ({ value: resolution, label: resolution, desc: label }));
const ASPECT_RATIOS = ['9:16', '16:9', '1:1'];
const DURATION_OPTIONS = [5, 10, 15, 20, 25, 30, 35, 40, 60].map((seconds) => ({
  value: seconds,
  label: `${seconds} sec`,
}));

const ENGINE_RATES = {
  omni: 8,
  magi: 18,
  seedance: 20,
};

let activeEstateRun = null;

const userScopedKey = (baseKey, userId) => (userId ? `${baseKey}.${userId}` : baseKey);

const safeReadJson = (key, fallback) => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return value ?? fallback;
  } catch {
    return fallback;
  }
};

const safeReadScopedJson = (baseKey, userId, fallback) => {
  if (userId) {
    const scoped = safeReadJson(userScopedKey(baseKey, userId), undefined);
    if (scoped !== undefined) return scoped;
  }
  return safeReadJson(baseKey, fallback);
};

const makeId = () => globalThis.crypto?.randomUUID?.() || `estate_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

async function clipDuration(file) {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.preload = 'metadata';
    return await new Promise((resolve, reject) => {
      video.onloadedmetadata = () => resolve(video.duration);
      video.onerror = () => reject(new Error('This clip could not be read. Try an MP4 export.'));
      video.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function renderPdfFirstPage(file) {
  const pdfjs = await import('pdfjs-dist');
  try {
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default || worker;
  } catch {
    // Small PDFs can still be read by pdf.js on the main thread.
  }
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: Math.min(2, 1800 / Math.max(page.view[2], page.view[3])) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  return canvas.toDataURL('image/jpeg', 0.92);
}

function dataUrlParts(dataUrl) {
  const match = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/);
  if (!match) throw new Error('This reference image could not be prepared for analysis.');
  return { mimeType: match[1], data: match[2] };
}

function parseJsonResponse(value) {
  const raw = String(value || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('The property analysis did not return a usable result. Please try again.');
  }
}

async function readApiError(response, fallback) {
  const text = await response.text().catch(() => '');
  try {
    const payload = JSON.parse(text);
    return payload.error || payload.message || fallback;
  } catch {
    return text && text.length < 240 && !text.startsWith('<') ? text : fallback;
  }
}

export default function RealEstateStudioPage() {
  const userProfile = useAppStore((state) => state.userProfile);
  const userScope = userProfile?.id || '';
  const credits = useAppStore((state) => Number(state.userShorts) || 0);
  const fetchBalance = useAppStore((state) => state.fetchBalance);
  const setShowingAuthModal = useAppStore((state) => state.setShowingAuthModal);
  const showToast = useAppStore((state) => state.showToast);
  const fileInputRef = useRef(null);
  const presenterInputRef = useRef(null);
  const logoInputRef = useRef(null);
  const settingsScrollRef = useRef(null);
  const previewScrollRef = useRef(null);
  const runningRef = useRef(null);
  const [references, setReferences] = useState(() => safeReadScopedJson(REFS_KEY, userScope, []));
  const [presenterReference, setPresenterReference] = useState(() => safeReadScopedJson(PORTRAIT_KEY, userScope, null));
  const [logoReference, setLogoReference] = useState(() => safeReadScopedJson(LOGO_KEY, userScope, null));
  const [style, setStyle] = useState('Minimalist Indian');
  const [template, setTemplate] = useState(() => {
    const saved = safeReadScopedJson(TEMPLATE_KEY, userScope, PROPERTY_WALKTHROUGH);
    return [PROPERTY_WALKTHROUGH, DIRECT_INTERIOR_TOUR, CUSTOM_DIRECTOR].includes(saved) ? saved : PROPERTY_WALKTHROUGH;
  });
  const [customPrompt, setCustomPrompt] = useState(() => String(safeReadScopedJson(PROMPT_KEY, userScope, '') || ''));
  const [shotControls, setShotControls] = useState(() => safeReadScopedJson(SHOT_CONTROLS_KEY, userScope, {}));
  const [duration, setDuration] = useState(30);
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [brain, setBrain] = useState(DEFAULT_PROPERTY_BRAIN);
  const [imageModel, setImageModel] = useState(IMAGE_MODELS[0].value);
  const [videoEngine, setVideoEngine] = useState(VIVIX_MODEL_ID);
  const [videoQuality, setVideoQuality] = useState(() => {
    const savedQuality = safeReadScopedJson(QUALITY_KEY, userScope, VIVIX_RESOLUTION);
    return getVivixVideoQuality(savedQuality)?.resolution || VIVIX_RESOLUTION;
  });
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState('');
  const [workflow, setWorkflow] = useState(() => {
    const saved = safeReadScopedJson(WORKFLOW_KEY, userScope, null);
    return saved?.status === 'processing' ? { ...saved, status: 'paused' } : saved;
  });
  const [isPausing, setIsPausing] = useState(false);
  const [history, setHistory] = useState(() => safeReadScopedJson(HISTORY_KEY, userScope, []));
  const [generatedRooms, setGeneratedRooms] = useState(() => safeReadScopedJson(ROOM_PHOTOS_KEY, userScope, []));
  const [detectedPlanRooms, setDetectedPlanRooms] = useState([]);
  const [selectedRooms, setSelectedRooms] = useState(['Living Room', 'Kitchen', 'Master Bedroom']);
  const [detectedPlanAnalysis, setDetectedPlanAnalysis] = useState(null);
  const [isDetectingRooms, setIsDetectingRooms] = useState(false);
  const [roomMasterRef, setRoomMasterRef] = useState(null);
  const [isGeneratingRooms, setIsGeneratingRooms] = useState(false);
  const [isGeneratingShot, setIsGeneratingShot] = useState(false);
  const [roomGenStatus, setRoomGenStatus] = useState('');
  const [rooms3d, setRooms3d] = useState(DEFAULT_3D_ROOMS);
  const [units3d, setUnits3d] = useState('ft');
  const [wallHeight3d, setWallHeight3d] = useState(10);
  const [model3d, setModel3d] = useState(null);
  const [isExtracting3d, setIsExtracting3d] = useState(false);
  const [isBuilding3d, setIsBuilding3d] = useState(false);
  const [sidebarSection, setSidebarSection] = useState('property');
  const [previewTab, setPreviewTab] = useState('gallery');
  const [panelMenuOpen, setPanelMenuOpen] = useState(false);
  const panelMenuRef = useRef(null);
  const [refBundleOpen, setRefBundleOpen] = useState(false);

  useEffect(() => {
    if (!panelMenuOpen) return undefined;
    const onPointerDown = (e) => {
      if (panelMenuRef.current && !panelMenuRef.current.contains(e.target)) {
        setPanelMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setPanelMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [panelMenuOpen]);
  const [mobilePane, setMobilePane] = useState(() => workflow?.status === 'review' ? 'preview' : 'settings');

  const isBusy = workflow?.status === 'processing';
  const isReviewing = workflow?.status === 'review';
  const reviewPhase = isReviewing ? workflow.phase : null;
  const isMobileKeyboardOpen = useAppStore((s) => s.isMobileKeyboardOpen);
  const estateGalleryCount = (history?.length || 0) + (workflow?.filmUrl ? 1 : 0);
  const canContinue = workflow?.status === 'paused' || workflow?.status === 'failed';
  const actionDisabled = isUploading || isPausing || (!isBusy && !canContinue && !references.length);
  const isVivixEngine = isVivixVideoModel(videoEngine);
  const quality = getVivixVideoQuality(videoQuality);
  const videoRate = isVivixEngine ? quality.creditsPerSecond : ENGINE_RATES[videoEngine];
  const filmScope = walkthroughScope(duration, template);
  const estimate = useMemo(() => {
    const maxClips = Math.max(1, Math.ceil(duration / 5));
    const videoCost = Math.ceil(videoRate * duration);
    const maxImages = maxClips + 1;
    const imageCost = (imageModel === 'gemini-nano-banana-3' || imageModel === 'nano-banana-2.1' || imageModel === 'gpt-image-2.6-flare') ? 1.5 : 1;
    const referenceCost = isVivixEngine ? Object.values(shotControls).reduce((sum, control) => (
      sum + (control.mode === 'references' ? vivixReferenceCredits(videoQuality, 1, control.motionReference?.duration) : 0)
    ), 0) : 0;
    return Math.ceil(videoCost + maxImages * imageCost + referenceCost);
  }, [videoRate, duration, imageModel, isVivixEngine, shotControls, videoQuality]);

  const selectQuality = (resolution) => {
    setVideoQuality(resolution);
    try { localStorage.setItem(userScopedKey(QUALITY_KEY, userScope), JSON.stringify(resolution)); } catch { /* keep in memory */ }
  };

  // Re-hydrate per-user workspace when signed-in user changes
  const prevUserScopeRef = useRef(userScope);
  useEffect(() => {
    if (prevUserScopeRef.current === userScope) return;
    prevUserScopeRef.current = userScope;
    setReferences(safeReadScopedJson(REFS_KEY, userScope, []));
    setPresenterReference(safeReadScopedJson(PORTRAIT_KEY, userScope, null));
    setLogoReference(safeReadScopedJson(LOGO_KEY, userScope, null));
    setShotControls(safeReadScopedJson(SHOT_CONTROLS_KEY, userScope, {}));
    const savedWorkflow = safeReadScopedJson(WORKFLOW_KEY, userScope, null);
    setWorkflow(savedWorkflow?.status === 'processing' ? { ...savedWorkflow, status: 'paused' } : savedWorkflow);
    setHistory(safeReadScopedJson(HISTORY_KEY, userScope, []));
    setGeneratedRooms(safeReadScopedJson(ROOM_PHOTOS_KEY, userScope, []));
  }, [userScope]);

  const persistEstateAssetToCloud = useCallback(async ({ url, type = 'video', name, aspect, engine, prompt, projectId }) => {
    if (!url || !userScope || userScope === 'local_admin') return;
    try {
      await fetch(getApiUrl('/api/save-asset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData: url,
          type,
          fileName: name || `real_estate_${Date.now()}.${type === 'video' ? 'mp4' : 'png'}`,
          userId: userScope,
          aspect: aspect || aspectRatio,
          engine: engine || videoEngine,
          prompt: prompt || 'Real Estate Studio',
          projectId: projectId || null,
          extraMetadata: { source: 'real_estate_studio' },
        }),
      });
    } catch {
      // Non-blocking cloud gallery sync
    }
  }, [userScope, aspectRatio, videoEngine]);

  useEffect(() => {
    try { localStorage.setItem(userScopedKey(LOGO_KEY, userScope), JSON.stringify(logoReference)); } catch { /* keep in memory */ }
  }, [logoReference, userScope]);

  useEffect(() => {
    try { localStorage.setItem(userScopedKey(PORTRAIT_KEY, userScope), JSON.stringify(presenterReference)); } catch { /* keep in memory */ }
  }, [presenterReference, userScope]);

  useEffect(() => {
    try { localStorage.setItem(userScopedKey(SHOT_CONTROLS_KEY, userScope), JSON.stringify(shotControls)); } catch { /* keep in memory */ }
  }, [shotControls, userScope]);

  useEffect(() => {
    try { localStorage.setItem(userScopedKey(TEMPLATE_KEY, userScope), JSON.stringify(template)); } catch { /* keep in memory */ }
  }, [template, userScope]);

  useEffect(() => {
    try { localStorage.setItem(userScopedKey(PROMPT_KEY, userScope), JSON.stringify(customPrompt)); } catch { /* keep in memory */ }
  }, [customPrompt, userScope]);

  useEffect(() => {
    try { localStorage.setItem(userScopedKey(ROOM_PHOTOS_KEY, userScope), JSON.stringify(generatedRooms.slice(0, 24))); } catch { /* keep in memory */ }
  }, [generatedRooms, userScope]);

  useEffect(() => {
    try {
      const stored = references.map(({ dataUrl, previewUrl, ...reference }) => reference);
      localStorage.setItem(userScopedKey(REFS_KEY, userScope), JSON.stringify(stored));
    } catch {
      // Remote URLs remain the durable source if local storage is full.
    }
  }, [references, userScope]);

  useEffect(() => {
    if (userProfile?.id && userProfile.id !== 'local_admin') void fetchBalance(userProfile.id);
  }, [userProfile?.id, fetchBalance]);

  useEffect(() => {
    if (reviewPhase) previewScrollRef.current?.scrollTo({ top: 0 });
  }, [reviewPhase]);

  const saveWorkflow = useCallback((next) => {
    // Poll callbacks mutate the in-flight workflow object. Publish a fresh snapshot so
    // React rerenders live queue and scene progress even when the job is still running.
    const snapshot = {
      ...next,
      checkpointAt: Date.now(),
      segments: Array.isArray(next?.segments) ? next.segments.map((segment) => ({ ...segment })) : next?.segments,
    };
    setWorkflow(snapshot);
    try {
      localStorage.setItem(userScopedKey(WORKFLOW_KEY, userScope), JSON.stringify(snapshot));
    } catch {
      showToast?.('This project is too large to save in this browser. Keep this page open while it renders.', 'info');
    }
    return snapshot;
  }, [showToast, userScope]);

  const archiveMedia = (project) => {
    const assets = collectWorkflowMedia(project);
    if (!assets.length) return;
    setHistory((previous) => {
      const record = { id: project.id, url: project.filmUrl, duration: project.duration, createdAt: Date.now(), style: project.style, assets };
      const next = [record, ...previous.filter((item) => item.id !== project.id)].slice(0, 8);
      try { localStorage.setItem(userScopedKey(HISTORY_KEY, userScope), JSON.stringify(next)); } catch { /* keep gallery in memory */ }
      return next;
    });
  };

  const persistReference = async (file, role = 'property') => {
    let dataUrl;
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      dataUrl = await renderPdfFirstPage(file);
    } else if (file.type.startsWith('image/')) {
      dataUrl = await fileToDataUrl(file);
    } else {
      throw new Error('Upload a floor plan PDF or an image file.');
    }
    const userId = userProfile?.id || (await supabase.auth.getUser()).data?.user?.id;
    const response = await fetch(getApiUrl('/api/save-asset'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageData: dataUrl,
        type: 'reference_upload',
        fileName: `real_estate_${role}_${Date.now()}_${file.name.replace(/[^\w.-]/g, '_')}`,
        folder: 'reference',
        userId,
      }),
    });
    if (!response.ok) throw new Error(await readApiError(response, 'Could not save this reference.'));
    const saved = await response.json();
    const url = saved.url || saved.path;
    if (!url) throw new Error('The upload service did not return a saved image URL.');
    return {
      id: makeId(),
      name: file.name,
      type: file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : file.type,
      url,
      previewUrl: url,
      dataUrl,
      role,
    };
  };

  const addFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length || isBusy || isUploading) return;
    const room = MAX_REFERENCES - references.length;
    if (room <= 0) {
      setError(`You can add up to ${MAX_REFERENCES} property references.`);
      return;
    }
    setError('');
    setIsUploading(true);
    try {
      const accepted = files.slice(0, room);
      const items = [];
      for (const file of accepted) items.push(await persistReference(file));
      setReferences((previous) => [...previous, ...items]);
    } catch (uploadError) {
      setError(uploadError.message || 'Could not upload that file.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const setPresenterFile = async (file) => {
    if (!file) return;
    setIsUploading(true);
    setError('');
    try {
      if (!file.type.startsWith('image/')) throw new Error('Choose a portrait image.');
      const { id, name, url } = await persistReference(file, 'presenter');
      setPresenterReference({ id, name, url });
    } catch (uploadError) {
      setError(uploadError.message || 'Could not upload the presenter reference.');
    } finally {
      setIsUploading(false);
      if (presenterInputRef.current) presenterInputRef.current.value = '';
    }
  };

  const updateShotControl = (slot, change) => setShotControls((previous) => ({
    ...previous, [slot]: { ...previous[slot], ...change },
  }));

  const uploadShotImage = async (slot, frame, file) => {
    if (!file) return;
    setIsUploading(true);
    setError('');
    try {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || !file.size || file.size > 10 * 1024 * 1024) {
        throw new Error('Choose a JPG, PNG, or WebP image up to 10 MB.');
      }
      const { id, name, type, url } = await persistReference(file, 'shot');
      updateShotControl(slot, { [`${frame}Image`]: { id, name, type, url }, [`${frame}ImageId`]: '' });
    } catch (uploadError) {
      setError(uploadError.message || 'Could not upload the shot image.');
    } finally {
      setIsUploading(false);
    }
  };

  const uploadMotion = async (slot, file) => {
    if (!file) return;
    setIsUploading(true);
    setError('');
    try {
      const mime = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' }[file.name.split('.').pop().toLowerCase()];
      if (!mime || !file.size || file.size > VIVIX_MAX_MOTION_BYTES) throw new Error('Choose an MP4, MOV, or WebM clip up to 20 MB.');
      const duration = await clipDuration(file);
      if (!(duration > 0 && duration <= VIVIX_MAX_MOTION_SECONDS)) throw new Error('Trim the motion reference to 15 seconds or less.');
      const imageData = await fileToDataUrl(new File([file], file.name, { type: mime }));
      const response = await fetch(getApiUrl('/api/upload-asset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageData, type: 'video', folder: 'reference', filename: `real_estate_motion_${makeId()}_${file.name.replace(/[^\w.-]/g, '_')}` }),
      });
      if (!response.ok) throw new Error(await readApiError(response, 'Could not save the motion reference.'));
      const { url } = await response.json();
      if (!/^https:\/\//i.test(url || '')) throw new Error('The motion reference needs remote storage.');
      updateShotControl(slot, { motionReference: { name: file.name, url, duration } });
    } catch (uploadError) {
      setError(uploadError.message || 'Could not upload the motion reference.');
    } finally {
      setIsUploading(false);
    }
  };

  const setLogoFile = async (file) => {
    if (!file) return;
    setIsUploading(true);
    setError('');
    try {
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Choose a PNG, JPG, or WebP logo.');
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const png = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!png) throw new Error('The logo could not be prepared.');
      const { id, name, url } = await persistReference(new File([png], file.name.replace(/\.[^.]+$/, '') + '.png', { type: 'image/png' }), 'logo');
      setLogoReference({ id, name, url });
    } catch (uploadError) {
      setError(uploadError.message || 'Could not upload the logo.');
    } finally {
      setIsUploading(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  const removeReference = (id) => setReferences((previous) => previous.filter((item) => item.id !== id));

  const addGeneratedRoomToReferences = (item) => {
    if (!item?.url) return;
    setReferences((prev) => {
      if (prev.length >= MAX_REFERENCES || prev.some((r) => r.url === item.url)) return prev;
      return [...prev, { id: makeId(), name: `${item.name}.jpg`, type: 'image/jpeg', url: item.url, previewUrl: item.url, role: 'property' }];
    });
    showToast?.(`Added ${item.name} to Property References.`, 'success');
  };

  const handleExtract3dLayout = async () => {
    if (isExtracting3d || isBuilding3d || !references.length) return;
    setError('');
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user) {
      setShowingAuthModal(true);
      return;
    }
    setIsExtracting3d(true);
    try {
      // Always prefer the user's original uploaded floor plan (skip generated 3D views / snapshots)
      const originalUploads = references.filter((r) => !/^3D (Isometric|Top-Down|View)/i.test(r.name || ''));
      const pool = originalUploads.length ? originalUploads : references;
      const planRef = pool.find((r) => r.type === 'application/pdf' || /plan|floor|layout|blueprint/i.test(r.name || '')) || pool[0];
      let dataUrl = planRef.dataUrl;
      if (!dataUrl) {
        const image = await fetch(planRef.url).then((r) => {
          if (!r.ok) throw new Error('Could not load the uploaded floor plan image.');
          return r.blob();
        });
        dataUrl = await fileToDataUrl(new File([image], planRef.name || 'floorplan.jpg', { type: image.type || 'image/jpeg' }));
      }
      const imagePart = dataUrlParts(dataUrl);
      const schema = {
        type: 'OBJECT',
        properties: {
          property: { type: 'STRING' },
          units: { type: 'STRING' },
          wallHeight: { type: 'NUMBER' },
          rooms: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING' },
                type: { type: 'STRING' },
                x: { type: 'NUMBER' },
                y: { type: 'NUMBER' },
                width: { type: 'NUMBER' },
                length: { type: 'NUMBER' },
                openWalls: { type: 'ARRAY', items: { type: 'STRING' } },
                windowWalls: { type: 'ARRAY', items: { type: 'STRING' } },
              },
              required: ['name', 'type', 'x', 'y', 'width', 'length'],
            },
          },
        },
        required: ['property', 'units', 'wallHeight', 'rooms'],
      };
      const response = await fetch(getApiUrl('/api/ugc/generate-text'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-4-carbon',
          fallbackModel: FALLBACK_PROPERTY_BRAIN,
          parts: [
            { inlineData: { data: imagePart.data, mimeType: imagePart.mimeType } },
            {
              text: [
                'Carefully inspect the attached 2D architectural floor plan image and trace EVERY room in its TRUE position and TRUE size from the drawing.',
                'CRITICAL RULES:',
                '1. DO NOT invent a generic layout or use placeholder numbers. Extract ONLY the rooms actually visible in the attached image.',
                '2. Read every printed room label (e.g. Living, Dining, Kitchen, Master Bedroom, Bedroom 2, Toilet/Bath, Balcony, Utility, Foyer, Pooja) and every printed dimension on the plan.',
                '3. Coordinate system: bottom-left corner of the whole floor plan is (x=0, y=0). +X goes RIGHT (East), +Y goes UP (North, toward top of the image).',
                '4. Compute exact x and y for each room by summing the widths/lengths of the rooms to its left and below it so adjacent rooms touch edge-to-edge with NO gaps and NO overlap.',
                '5. If two rooms share an open space with NO wall between them (such as Living & Dining, or Foyer & Living), list the shared edge in openWalls ("north", "south", "east", "west").',
                '6. List exterior walls that clearly show windows or balcony glass sliders in windowWalls.',
                '7. Allowed room types: living, kitchen, bedroom, dining, bathroom, balcony, foyer, study. Use "ft" or "m" matching the drawing (default "ft", wallHeight 10). Return strict JSON.',
              ].join('\n'),
            },
          ],
          responseSchema: schema,
          userId: userProfile?.id,
        }),
      });
      if (!response.ok) throw new Error(await readApiError(response, 'Could not extract room coordinates from the floor plan.'));
      const payload = await response.json();
      const parsed = parseJsonResponse(payload.text || payload.output || payload.result);
      if (Array.isArray(parsed?.rooms) && parsed.rooms.length) {
        const nextRooms = parsed.rooms.map((r, i) => ({
          id: `ext_${Date.now()}_${i}`,
          name: String(r.name || `Room ${i + 1}`).trim(),
          type: String(r.type || 'living').toLowerCase(),
          x: Number(r.x) || 0,
          y: Number(r.y) || 0,
          width: Math.max(2, Number(r.width) || 12),
          length: Math.max(2, Number(r.length) || 10),
          openWalls: Array.isArray(r.openWalls) ? r.openWalls : [],
          windowWalls: Array.isArray(r.windowWalls) ? r.windowWalls : [],
        }));
        const nextUnits = (parsed.units === 'm' || parsed.units === 'ft') ? parsed.units : units3d;
        const nextWallH = Number(parsed.wallHeight) > 0 ? Number(parsed.wallHeight) : wallHeight3d;
        setRooms3d(nextRooms);
        setUnits3d(nextUnits);
        setWallHeight3d(nextWallH);
        showToast?.(`Extracted ${nextRooms.length} exact room coordinates from your floor plan.`, 'success');
        return {
          property: parsed.property || detectedPlanAnalysis?.propertyType || 'Residential Floor Plan',
          units: nextUnits,
          wallHeight: nextWallH,
          rooms: nextRooms,
        };
      }
      showToast?.('Could not detect room rectangles automatically — adjust rooms manually below.', 'info');
      return null;
    } catch (extractErr) {
      setError(extractErr?.message || 'Floor plan extraction failed.');
      return null;
    } finally {
      setIsExtracting3d(false);
    }
  };

  const handleBuild3dModel = async (override = null) => {
    const targetRooms = override?.rooms || rooms3d;
    if (isBuilding3d || !targetRooms.length) return;
    setError('');
    setIsBuilding3d(true);
    try {
      const response = await fetch(getApiUrl('/api/real-estate/floorplan-3d/build'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          property: override?.property || detectedPlanAnalysis?.propertyType || workflow?.analysis?.propertyType || 'Residential Floor Plan',
          units: override?.units || units3d,
          wallHeight: override?.wallHeight || wallHeight3d,
          style,
          rooms: targetRooms,
        }),
      });
      if (!response.ok) throw new Error(await readApiError(response, 'Sculta 3D build failed.'));
      const data = await response.json();
      setModel3d(data);
      setPreviewTab('3d');
      setMobilePane('preview');
      showToast?.('Your 3D home preview is ready!', 'success');
    } catch (buildErr) {
      setError(buildErr?.message || 'Could not build 3D floor plan.');
    } finally {
      setIsBuilding3d(false);
    }
  };

  const handleQuickPreview3D = async () => {
    setSidebarSection('floorplan3d');
    setPreviewTab('3d');
    setMobilePane('preview');
    if (references.length > 0) {
      const extracted = await handleExtract3dLayout();
      await handleBuild3dModel(extracted);
    } else {
      await handleBuild3dModel();
    }
  };

  const handleAdd3dRendersToFilm = (built) => {
    if (!built) return;
    const candidates = [
      built.isoPreviewUrl ? { name: '3D Isometric Cutaway (Sculta).png', url: built.isoPreviewUrl } : null,
      built.topPreviewUrl ? { name: '3D Top-Down Plan (Sculta).png', url: built.topPreviewUrl } : null,
    ].filter(Boolean);
    setReferences((prev) => {
      const next = [...prev];
      for (const item of candidates) {
        if (next.length < MAX_REFERENCES && !next.some((r) => r.url === item.url)) {
          next.push({ id: makeId(), name: item.name, type: 'image/png', url: item.url, previewUrl: item.url, role: 'property' });
        }
      }
      return next;
    });
    setSidebarSection('property');
    setPreviewTab('gallery');
    showToast?.('Added 3D views to Property References — ready to generate your film!', 'success');
  };

  const handleUse3dTourAsMotion = async ({ blob, durationSec, model3d: built }) => {
    if (!blob) return;
    setError('');
    try {
      const file = new File([blob], `3d_tour_${Date.now()}.webm`, { type: 'video/webm' });
      const imageData = await fileToDataUrl(file);
      const response = await fetch(getApiUrl('/api/upload-asset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData,
          type: 'video',
          folder: 'reference',
          filename: `real_estate_3d_tour_${makeId()}.webm`,
        }),
      });
      if (!response.ok) throw new Error(await readApiError(response, 'Could not upload the 3D tour video.'));
      const { url } = await response.json();
      if (!/^https:\/\//i.test(url || '')) throw new Error('The 3D tour video needs remote storage.');

      // Attach as camera-motion reference on MAYA so the photorealistic film follows this exact 3D camera path
      updateShotControl('room-1', {
        mode: 'references',
        motionReference: { name: '3D Floor Plan Tour.webm', url, duration: Math.min(15, Number(durationSec) || 10) },
      });
      if (!isVivixVideoModel(videoEngine)) {
        setVideoEngine(VIVIX_MODEL_ID);
      }
      if (built) {
        handleAdd3dRendersToFilm(built);
      } else {
        setSidebarSection('property');
        setPreviewTab('gallery');
      }
      showToast?.('3D Tour video attached as your camera-motion guide (MAYA)! Click Generate Film.', 'success');
    } catch (motionErr) {
      setError(motionErr?.message || 'Could not attach 3D tour video as camera guide.');
    }
  };

  const handleCapture3dSnapshot = async ({ dataUrl, label }) => {
    if (!dataUrl) return;
    try {
      const userId = userProfile?.id || (await supabase.auth.getUser()).data?.user?.id;
      const response = await fetch(getApiUrl('/api/save-asset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData: dataUrl,
          type: 'image',
          fileName: `real_estate_3d_${label.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now()}.png`,
          folder: 'reference',
          userId,
        }),
      });
      if (!response.ok) throw new Error(await readApiError(response, 'Could not save 3D camera snapshot.'));
      const saved = await response.json();
      const url = saved.url || saved.path;
      if (url) {
        setReferences((prev) => (
          prev.length < MAX_REFERENCES
            ? [...prev, { id: makeId(), name: `3D View - ${label}.png`, type: 'image/png', url, previewUrl: url, role: 'property' }]
            : prev
        ));
        showToast?.(`Saved 3D "${label}" camera angle to Property References.`, 'success');
      }
    } catch (snapErr) {
      setError(snapErr?.message || 'Could not capture 3D camera snapshot.');
    }
  };

  const handleDetectPlanRooms = async () => {
    if (isDetectingRooms || isGeneratingRooms || isBusy || !references.length) return [];
    setError('');
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user) {
      setShowingAuthModal(true);
      return [];
    }
    const controller = new AbortController();
    setIsDetectingRooms(true);
    try {
      const analysis = await analyzeProperty(references, brain, controller.signal);
      setDetectedPlanAnalysis(analysis);
      const found = Array.isArray(analysis?.rooms)
        ? [...new Set(analysis.rooms.map((r) => String(r || '').trim()).filter(Boolean))]
        : [];
      if (found.length) {
        setDetectedPlanRooms(found);
        showToast?.(`Detected ${found.length} rooms from your floor plan.`, 'success');
      } else {
        showToast?.('No distinct rooms found — you can still pick or type rooms below.', 'info');
      }
      return found;
    } catch (detectErr) {
      setError(detectErr?.message || 'Could not scan floor plan rooms.');
      return [];
    } finally {
      setIsDetectingRooms(false);
    }
  };

  const handleGenerateRoomPhotos = async (roomList) => {
    if (isGeneratingRooms || isBusy || !references.length || !roomList?.length) return;
    setError('');
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user) {
      setShowingAuthModal(true);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    setIsGeneratingRooms(true);
    try {
      let planAnalysis = detectedPlanAnalysis || workflow?.analysis || null;
      if (!planAnalysis) {
        setRoomGenStatus('Analyzing 2D floor plan geometry…');
        try {
          planAnalysis = await analyzeProperty(references, brain, signal);
          setDetectedPlanAnalysis(planAnalysis);
        } catch {
          planAnalysis = null;
        }
      }
      const styleGuide = propertyStyleDirection({ style, analysis: planAnalysis });
      const geometryEvidence = floorPlanGeometryEvidence(planAnalysis);
      const baseRefs = references.slice(0, 4);
      let topView = roomMasterRef || workflow?.masterReference || null;
      const hasPlan = references.some((r) => r.type === 'application/pdf' || /plan|floor/i.test(r.name || ''));
      if (!topView && hasPlan) {
        setRoomGenStatus('Building 3D top view…');
        topView = await generatePropertyImage({
          name: '3D Furnished Top View',
          prompt: `Create a photorealistic overhead 3D furnished top-view visualization of the supplied 2D floor plan. Preserve exact wall layout, room connectivity, doors, windows, and proportions. ${geometryEvidence} ${styleGuide} Clean architectural render with no labels or text.`,
          refs: baseRefs,
          imageModel,
          aspectRatio: '1:1',
          signal,
          onJob: () => {},
        });
        setRoomMasterRef(topView);
      }

      const newlyCreated = topView && !generatedRooms.some((g) => g.url === topView.url) ? [topView] : [];
      const refPool = [topView, ...baseRefs].filter(Boolean).slice(0, 4);

      for (let i = 0; i < roomList.length; i += 1) {
        const roomName = roomList[i];
        setRoomGenStatus(`Generating ${roomName} (${i + 1}/${roomList.length})…`);
        const photo = await generatePropertyImage({
          name: roomName,
          prompt: `Photorealistic eye-level interior architectural photograph of the ${roomName} based strictly on the supplied 2D floor plan and 3D furnished top view. 28 mm rectilinear architectural lens, true vertical walls, straight level horizon, realistic residential ceiling height (~9.5–10 ft), natural daylight matching the floor plan orientation. ${geometryEvidence} ${styleGuide} Pure real-world architectural photography, zero AI artifacts, no people, no text, no watermarks, no logos.`,
          refs: refPool,
          imageModel,
          aspectRatio,
          signal,
          onJob: () => {},
        });
        newlyCreated.push(photo);
        setGeneratedRooms((prev) => [photo, ...prev.filter((p) => p.url !== photo.url)].slice(0, 24));
      }

      if (newlyCreated.length) {
        const batchId = makeId();
        setHistory((previous) => {
          const assets = newlyCreated.map((img, idx) => ({
            id: `${batchId}-room-${idx}`,
            kind: 'images',
            name: img.name,
            url: img.url,
          }));
          const record = { id: batchId, url: newlyCreated[0].url, duration: null, createdAt: Date.now(), style, assets };
          const next = [record, ...previous].slice(0, 8);
          try { localStorage.setItem(userScopedKey(HISTORY_KEY, userScope), JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
        newlyCreated.forEach((img) => {
          void persistEstateAssetToCloud({
            url: img.url,
            type: 'image',
            name: `${img.name || 'room'}.png`,
            aspect: aspectRatio,
            engine: imageModel,
            prompt: `${img.name} (${style})`,
            projectId: batchId,
          });
        });
        showToast?.(`Generated ${roomList.length} room ${roomList.length === 1 ? 'photo' : 'photos'} and saved to your account.`, 'success');
      }
      if (userProfile?.id && userProfile.id !== 'local_admin') void fetchBalance(userProfile.id);
    } catch (roomErr) {
      setError(roomErr?.message || 'Could not generate room photos.');
    } finally {
      setIsGeneratingRooms(false);
      setRoomGenStatus('');
    }
  };

  const analyzeProperty = async (refs, selectedBrain, signal) => {
    const parts = [];
    for (const reference of refs.slice(0, MAX_REFERENCES)) {
      let dataUrl = reference.dataUrl;
      if (!dataUrl) {
        const image = await fetch(reference.url, { signal }).then((response) => {
          if (!response.ok) throw new Error('A saved reference could not be loaded for analysis.');
          return response.blob();
        });
        dataUrl = await fileToDataUrl(new File([image], reference.name || 'property-reference.jpg', { type: image.type || 'image/jpeg' }));
      }
      const image = dataUrlParts(dataUrl);
      parts.push({ inlineData: { data: image.data, mimeType: image.mimeType } });
    }
    parts.push({ text: 'Analyze every supplied real estate image against the JSON schema. IMPORTANT: Classify BOTH 2D architectural floor-plan drawings AND 3D floor plans / 3D cutaway top-view layouts / overhead dollhouse plans strictly as "floor plan" (never classify an overhead or cutaway 3D floor plan as an interior "render" or "property photograph"). Reserve "property photograph" and "render" strictly for eye-level or exterior room/building views. Use the floor plan (2D or 3D) for layout, room names, connectivity, and openings. Use eye-level photographs/renders for actual finishes, fixtures, and views. For an eye-level photo or render, set space to the visible room name (use the plan’s name when supported) or Entrance, Exterior, or an empty string if unclear. List rooms in plausible walking order from the entrance. Record only evidence visible in the supplied references. Keep dimensions as written, and report unknowns in missingInformation.' });
    const schema = {
      type: 'OBJECT',
      properties: {
        propertyType: { type: 'STRING' },
        references: { type: 'ARRAY', items: { type: 'OBJECT', properties: { index: { type: 'INTEGER' }, type: { type: 'STRING' }, space: { type: 'STRING' }, confidence: { type: 'NUMBER' } }, required: ['index', 'type', 'space', 'confidence'] } },
        rooms: { type: 'ARRAY', items: { type: 'STRING' } },
        confirmedFeatures: { type: 'ARRAY', items: { type: 'STRING' } },
        dimensions: { type: 'ARRAY', items: { type: 'STRING' } },
        entrancePositions: { type: 'ARRAY', items: { type: 'STRING' } },
        wallsAndOpenings: { type: 'ARRAY', items: { type: 'STRING' } },
        windowsAndDoors: { type: 'ARRAY', items: { type: 'STRING' } },
        furniturePlacement: { type: 'ARRAY', items: { type: 'STRING' } },
        layoutNotes: { type: 'STRING' },
        materials: { type: 'ARRAY', items: { type: 'STRING' } },
        designCharacteristics: { type: 'ARRAY', items: { type: 'STRING' } },
        exteriorViews: { type: 'ARRAY', items: { type: 'STRING' } },
        confidence: { type: 'NUMBER' },
        missingInformation: { type: 'ARRAY', items: { type: 'STRING' } },
      },
      required: ['propertyType', 'references', 'rooms', 'confirmedFeatures', 'dimensions', 'entrancePositions', 'wallsAndOpenings', 'windowsAndDoors', 'furniturePlacement', 'layoutNotes', 'materials', 'designCharacteristics', 'exteriorViews', 'confidence', 'missingInformation'],
    };
    signal.throwIfAborted();
    const response = await fetch(getApiUrl('/api/ugc/generate-text'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: selectedBrain || DEFAULT_PROPERTY_BRAIN,
        fallbackModel: FALLBACK_PROPERTY_BRAIN,
        parts,
        responseSchema: schema,
        userId: userProfile?.id,
      }),
    });
    if (!response.ok) throw new Error(await readApiError(response, 'Property analysis failed.'));
    const payload = await response.json();
    return parseJsonResponse(payload.text || payload.output || payload.result);
  };

  const directCustomPropertyShots = async (project, signal) => {
    const refSummary = (project.references || []).map((ref, idx) => {
      const classified = project.analysis?.references?.find((item) => item.index === idx);
      return `[${idx}] ${ref.name} (${classified?.type || ref.type || 'image'}, space: ${classified?.space || 'unspecified'})`;
    }).join('\n');
    const targetClips = Math.max(1, Math.round((Number(project.duration) || 15) / 5));
    const userBrief = String(project.customPrompt || '').trim();
    const promptText = [
      `You are a luxury real estate film director. Plan a cohesive ${project.duration}-second cinematic property video (${targetClips} clips of 5 seconds each, total strictly ${project.duration}s).`,
      `Style: ${project.style}.`,
      userBrief
        ? `User prompt / creative brief: ${userBrief}`
        : 'No custom brief supplied — automatically design an engaging, smooth cinematic sequence from the uploaded property photos with varied natural gimbal camera moves (slow push-in, gentle lateral slide, slow pull-out reveal, smooth pan).',
      `Uploaded references:\n${refSummary || 'None'}`,
      `Detected rooms: ${(project.analysis?.rooms || []).join(', ') || 'See references'}`,
      'Rules: Match each shot to the best photo referenceIndex (0-based integer, or -1 if a floor-plan-only room needs a generated frame). Never repeat the same camera move twice in a row. Keep camera moves physically grounded, slow, and cinematic. Return strict JSON matching the schema.',
    ].join('\n\n');
    const schema = {
      type: 'OBJECT',
      properties: {
        shots: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              label: { type: 'STRING' },
              room: { type: 'STRING' },
              referenceIndex: { type: 'INTEGER' },
              duration: { type: 'INTEGER' },
              movement: { type: 'STRING' },
              visualDirection: { type: 'STRING' },
            },
            required: ['label', 'room', 'referenceIndex', 'duration', 'movement', 'visualDirection'],
          },
        },
      },
      required: ['shots'],
    };
    const response = await fetch(getApiUrl('/api/ugc/generate-text'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: project.brain || DEFAULT_PROPERTY_BRAIN,
        fallbackModel: FALLBACK_PROPERTY_BRAIN,
        parts: [{ text: promptText }],
        responseSchema: schema,
        userId: userProfile?.id,
      }),
      signal,
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const parsed = parseJsonResponse(payload.text || payload.output || payload.result);
    return Array.isArray(parsed?.shots) && parsed.shots.length ? parsed.shots : null;
  };

  const generatePropertyImage = async ({ name, prompt, refs, imageModel, aspectRatio, savedJob, onJob, signal }) => {
    const fallbackModel = IMAGE_MODELS.find((item) => item.value !== imageModel)?.value || IMAGE_MODELS[0].value;
    const models = new Set([savedJob?.model || imageModel, imageModel, fallbackModel]);
    let lastError = null;
    for (const model of models) {
      signal.throwIfAborted();
      let jobId = savedJob?.model === model ? savedJob.jobId : null;
      try {
        let url;
        if (!jobId) {
          const response = await fetch(getApiUrl('/api/generate-image'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model, prompt, aspect_ratio: aspectRatio, imageSize: '2K', quality: 'medium',
              referenceImages: [...new Set(refs.filter(Boolean).map((item) => item.url))],
              userId: userProfile?.id, creditReason: 'real_estate_reference_generation', folder: 'ugc/generated',
            }),
          });
          if (!response.ok) throw new Error(await readApiError(response, 'The furnished reference could not be generated.'));
          const payload = await response.json();
          url = payload.imageUrl || payload.url;
          jobId = payload.jobId;
          if (!url && jobId) onJob({ jobId, model });
        }
        if (!url && jobId) {
          const result = await pollJob({
            jobId, signal, interval: 3000, maxAttempts: 90,
            endpoint: (id) => `/api/job-status/${encodeURIComponent(id)}`,
            isCompleted: (payload) => Boolean(payload.imageUrl || payload.url),
          });
          url = result.imageUrl || result.url;
        }
        if (!url) throw new Error('The image service did not return a furnished reference.');
        return { id: makeId(), name, type: 'image/jpeg', url, previewUrl: url, role: 'generated', model };
      } catch (imageError) {
        if (imageError.terminalJob && jobId) onJob(null);
        if (signal.aborted || (jobId && !imageError.terminalJob)) throw imageError;
        lastError = imageError;
      }
    }
    throw lastError || new Error('The furnished reference could not be generated.');
  };

  const pollJob = async ({ endpoint, jobId, isCompleted, signal = runningRef.current.signal, interval = 5000, maxAttempts = 720, onStatus }) => {
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      await waitForNextPoll(signal, interval);
      const response = await fetch(getApiUrl(endpoint(jobId)), { signal });
      if (response.status === 404) throw Object.assign(new Error('The saved render job has expired. Continue to retry this step.'), { terminalJob: true });
      if (response.status === 401) throw new Error('Sign in again to check your film.');
      if (!response.ok) continue;
      const data = await response.json();
      const status = String(data.status || data.state || '').toLowerCase();
      const payload = { ...data, status };
      onStatus?.(payload);
      if (['failed', 'error', 'canceled', 'cancelled'].includes(status)) {
        throw Object.assign(new Error(payload.error || payload.message || 'This render step failed.'), { terminalJob: true });
      }
      if (isCompleted(payload)) return payload;
    }
    throw new Error('The render is still running. Continue to check its status.');
  };

  const generateVideoClip = async (current, index, onSave) => {
    const segment = current.segments[index];
    const firstFrame = current.keyframes?.[segment.first]?.url;
    const lastFrame = current.keyframes?.[segment.last]?.url;
    if (segment.url) return segment.url;
    const isVivix = isVivixVideoModel(current.videoEngine);
    if ((segment.first || isVivix) && !firstFrame) {
      throw new Error(`The opening keyframe for ${segment.label} is missing.`);
    }
    if (segment.still) {
      current.segments[index] = { ...segment, url: firstFrame, status: 'completed' };
      onSave(current);
      return firstFrame;
    }
    const nodeId = `${current.id}_${index}${segment.attempt ? `_${segment.attempt}` : ''}`;
    const prompt = segment.prompt;

    const multiRefUrls = segment.kind === 'multi-scene' && Array.isArray(segment.multiRefs)
      ? [...new Set(segment.multiRefs.map((beat) => current.keyframes?.[beat.key]?.url || beat.source?.url).filter(Boolean))]
      : [];

    if (isVivix) {
      let jobId = segment.jobId;
      let url;
      if (!jobId) {
        const inputs = multiRefUrls.length > 0
          ? {
            referenceImages: multiRefUrls.slice(0, 8),
            ...(segment.motionReference?.url ? { motionReference: segment.motionReference.url } : {}),
          }
          : segment.mode === 'references' ? {
            referenceImages: [...new Set([firstFrame, segment.endSource?.url].filter(Boolean))],
            ...(segment.motionReference?.url ? { motionReference: segment.motionReference.url } : {}),
          } : { firstFrame, lastFrame };
        const response = await fetch(getApiUrl('/api/real-estate/vivix/jobs'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: current.videoEngine,
            resolution: current.resolution || VIVIX_RESOLUTION,
            sceneId: nodeId, prompt, duration: segment.duration, aspectRatio: current.aspectRatio, ...inputs,
          }),
        });
        if (!response.ok) throw new Error(await readApiError(response, 'The Vivix shot could not be started.'));
        const payload = await response.json();
        if (payload.status === 'failed') throw Object.assign(new Error(payload.error || 'The Vivix shot failed.'), { terminalJob: true });
        jobId = payload.jobId;
        url = payload.url;
        if (!jobId) throw new Error('Vivix did not return a video job.');
        current.segments[index] = { ...segment, jobId, provider: 'vivix', providerEngine: payload.engine || current.videoEngine, status: 'processing' };
        onSave(current);
      }
      if (!url) {
        const result = await pollJob({
          jobId,
          endpoint: (id) => `/api/real-estate/vivix/jobs/${encodeURIComponent(id)}`,
          isCompleted: (payload) => payload.status === 'completed' && Boolean(payload.url),
          onStatus: (payload) => {
            current.statusLabel = payload.status === 'queued' ? 'Waiting to make your clip' : `Making clip ${index + 1} of ${current.segments.length}`;
            onSave(current);
          },
        });
        url = result.url;
      }
      current.segments[index] = { ...current.segments[index], url, status: 'completed' };
      onSave(current);
      return url;
    }

    const keyframeInputs = multiRefUrls.length > 0
      ? null
      : (firstFrame ? propertyKeyframeVideoInputs(current.videoEngine, firstFrame, lastFrame) : null);
    const refs = multiRefUrls.length > 0
      ? multiRefUrls.slice(0, 10)
      : [current.masterReference, ...current.references].filter(Boolean).map((item) => item.url).slice(0, 9);
    const presenterRef = current.presenterReference?.url;
    if (presenterRef && !multiRefUrls.length) refs.push(presenterRef);
    if (current.videoEngine === 'magi' || current.videoEngine === 'seedance') {
      if (!segment.jobId) {
        const isMagi = current.videoEngine === 'magi';
        const endpoint = isMagi ? '/api/magi2/generate' : '/api/seedance/generate';
        const body = isMagi
          ? { prompt, ...(keyframeInputs || { mode: 'multi_reference', images: refs }), duration: segment.duration, resolution: '1080p', aspect_ratio: current.aspectRatio, generate_audio: true, projectId: current.id, creditReason: 'real_estate_film_generation' }
          : { engine: 'seedance-2.5', model: 'bytedance/seedance-2-5', prompt, ...(keyframeInputs || { reference_image_urls: refs.slice(0, 9) }), duration: segment.duration, aspectRatio: current.aspectRatio, resolution: '720p', generateAudio: true, projectId: current.id, idempotencyKey: `${nodeId}_${current.id}`, creditReason: 'real_estate_film_generation' };
        const response = await fetch(getApiUrl(endpoint), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        if (!response.ok) throw new Error(await readApiError(response, 'The video scene could not be started.'));
        const payload = await response.json();
        const jobId = isMagi ? payload.jobId : (payload.requestId || payload.taskId || payload.jobId);
        if (!jobId && (payload.videoUrl || payload.url)) {
          const url = payload.videoUrl || payload.url;
          current.segments[index] = { ...segment, url };
          onSave(current);
          return url;
        }
        if (!jobId) throw new Error('The video service did not return a job ID.');
        current.segments[index] = { ...segment, jobId, provider: payload.provider, providerEngine: payload.engine, status: 'processing' };
        onSave(current);
      }
      const isMagi = current.videoEngine === 'magi';
      const providerEngine = current.segments[index].providerEngine || 'seedance-2.5';
      const result = await pollJob({
        jobId: segment.jobId || current.segments[index].jobId,
        endpoint: (id) => isMagi
          ? `/api/magi2/status/${encodeURIComponent(id)}`
          : `/api/seedance/status/${encodeURIComponent(id)}?userId=${encodeURIComponent(userProfile?.id || '')}&aspectRatio=${encodeURIComponent(current.aspectRatio)}&engine=${encodeURIComponent(providerEngine)}&projectId=${encodeURIComponent(current.id)}&prompt=${encodeURIComponent(prompt)}`,
        isCompleted: (payload) => (payload.videoUrl || payload.url || payload.resultUrl || payload.video_url) && ['completed', 'done', 'success'].includes(String(payload.status || '').toLowerCase()),
        onStatus: (payload) => {
          current.statusLabel = payload.queuePosition ? `Waiting in queue, position ${payload.queuePosition}` : `Making clip ${index + 1} of ${current.segments.length}`;
          onSave(current);
        },
      });
      const url = result.videoUrl || result.url || result.video_url || result.resultUrl;
      if (!url) throw new Error('The video service completed without returning a clip.');
      current.segments[index] = { ...current.segments[index], provider: result.provider || current.segments[index].provider, url, status: 'completed' };
      onSave(current);
      return url;
    }

    const storedSegment = current.segments[index];
    if (storedSegment.started) {
      const result = await pollJob({
        jobId: `veo-${nodeId}`,
        endpoint: (id) => `/api/job-status/${encodeURIComponent(id)}`,
        isCompleted: (data) => Boolean(data.url || data.videoUrl) && ['completed', 'done', 'success'].includes(String(data.status || '').toLowerCase()),
        onStatus: () => {
          current.statusLabel = `Making clip ${index + 1} of ${current.segments.length}`;
          onSave(current);
        },
      });
      const resumedUrl = result.url || result.videoUrl;
      current.segments[index] = { ...storedSegment, url: resumedUrl, status: 'completed' };
      onSave(current);
      return resumedUrl;
    }
    current.segments[index] = { ...storedSegment, started: true };
    onSave(current);
    const response = await fetch(getApiUrl('/api/omni-i2v'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        motionPrompt: prompt,
        model: 'gemini-omni-1.2-flash',
        ...(keyframeInputs || { task: 'reference_to_video', ref_images: refs, image: refs[0] }),
        duration: segment.duration,
        aspectRatio: current.aspectRatio,
        resolution: '720p',
        generateAudio: true,
        nodeId,
        creditReason: 'real_estate_film_generation',
      }),
    });
    if (!response.ok) throw new Error(await readApiError(response, 'The video scene could not be started.'));
    const payload = await response.json();
    let url = payload.videoUrl || payload.url;
    if (!url) {
      const result = await pollJob({
        jobId: `veo-${nodeId}`,
        endpoint: (id) => `/api/job-status/${encodeURIComponent(id)}`,
        isCompleted: (data) => Boolean(data.url || data.videoUrl) && ['completed', 'done', 'success'].includes(String(data.status || '').toLowerCase()),
        onStatus: () => {
          current.statusLabel = `Making clip ${index + 1} of ${current.segments.length}`;
          onSave(current);
        },
      });
      url = result.url || result.videoUrl;
    }
    if (!url) throw new Error('The video service completed without returning a clip.');
    current.segments[index] = { ...segment, url, status: 'completed' };
    onSave(current);
    return url;
  };

  const assembleFilm = async (current, clipUrls, onSave) => {
    if (clipUrls.length === 1 && !current.logoReference && current.segments[0]?.kind === 'multi-scene') return clipUrls[0];
    if (clipUrls.length === 1 && current.duration >= 15 && !current.logoReference && !current.reviewRequired && !isVivixVideoModel(current.videoEngine)) return clipUrls[0];
    if (current.assemblyUrl) return current.assemblyUrl;
    if (!current.assemblyTaskId) {
      const nodeId = `realestate_${current.id}${current.assemblyAttempt ? `_${current.assemblyAttempt}` : ''}`;
      const script = {
        fullScript: `Real Estate Studio film, ${current.duration} seconds. Conceptual AI visualization based on uploaded property references.`,
        scenes: current.segments.map((segment, index) => ({ id: String(index + 1), label: `Scene ${index + 1}`, prompt: segment.prompt, duration: segment.duration })),
      };
      const response = await fetch(getApiUrl('/api/ugc/compile-ad'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script,
          sceneVideos: clipUrls,
          nodeId,
          duration: current.duration,
          aspectRatio: current.aspectRatio,
          resolution: current.resolution || VIVIX_RESOLUTION,
          nativeAudio: true,
          ...(current.segments[0]?.kind ? {
            sceneTrims: current.segments.map((segment) => ({ start: 0, end: segment.duration, ...(segment.still ? { still: true } : {}) })),
            hardCuts: true,
          } : {}),
          ...(current.logoReference ? { closingLogoUrl: current.logoReference.url } : {}),
        }),
      });
      if (!response.ok) throw new Error(await readApiError(response, 'The final film could not be assembled.'));
      const payload = await response.json();
      if (!payload.taskId) throw new Error('The video editor did not return a render task.');
      current.assemblyTaskId = payload.taskId;
      onSave(current);
    }
    const result = await pollJob({
      jobId: current.assemblyTaskId,
      endpoint: (id) => `/api/job-status/${encodeURIComponent(id)}`,
      isCompleted: (payload) => Boolean(payload.url || payload.videoUrl) && ['completed', 'done', 'success'].includes(String(payload.status || '').toLowerCase()),
      onStatus: (payload) => {
        current.statusLabel = payload.status === 'queued' ? 'Waiting to export' : 'Exporting your film';
        onSave(current);
      },
    });
    const url = result.url || result.videoUrl;
    if (!url) throw new Error('The editor finished without returning a film.');
    current.assemblyUrl = url;
    onSave(current);
    return url;
  };

  const runWorkflow = async (initial) => {
    if (activeEstateRun) return;
    const controller = new AbortController();
    const { signal } = controller;
    let finish;
    const run = { done: new Promise((resolve) => { finish = resolve; }) };
    activeEstateRun = run;
    runningRef.current = controller;
    let activeShotIndex = -1;
    let current = { ...initial, status: 'processing', error: null, segments: [...(initial.segments || [])] };
    const imageJobs = { ...current.imageJobs };
    const commit = (next) => {
      current = { ...next, imageJobs: { ...imageJobs } };
      saveWorkflow(current);
    };
    const renderImage = async (key, options) => {
      const image = await generatePropertyImage({
        ...options,
        imageModel: current.imageModel,
        savedJob: imageJobs[key],
        signal,
        onJob: (job) => {
          if (job) imageJobs[key] = job;
          else delete imageJobs[key];
          commit(current);
        },
      });
      delete imageJobs[key];
      return image;
    };
    try {
      commit(current);
      const resolution = current.resolution || VIVIX_RESOLUTION;
      if (isVivixVideoModel(current.videoEngine) && (!current.segments?.length || resolution !== VIVIX_RESOLUTION)) {
        const response = await fetch(getApiUrl('/api/real-estate/vivix/availability'), { signal });
        const availability = response.ok ? await response.json().catch(() => null) : null;
        if (!availability?.configured) {
          throw new Error('Vivix is unavailable on this server. Set VIVIX_API_KEY or select another video engine.');
        }
        if (resolution !== VIVIX_RESOLUTION && !availability.resolutions?.includes(resolution)) {
          throw new Error(`${resolution} is unavailable on this server. Choose 720p or restart the API to load support for higher resolutions.`);
        }
      }
      signal.throwIfAborted();
      if (!current.analysis) {
        commit({ ...current, status: 'processing', phase: 'analysis', statusLabel: 'Reading your property' });
        const analysis = await analyzeProperty(current.references, current.brain, signal);
        current = { ...current, analysis, phase: 'analysis-complete', statusLabel: 'Property details ready' };
        commit(current);
      }

      signal.throwIfAborted();
      if (current.reviewRequired && !current.analysisApproved) {
        commit({ ...current, status: 'review', phase: 'analysis-review', statusLabel: 'Property details ready for review' });
        return;
      }
      if (!current.segments?.length) {
        commit({ ...current, phase: 'storyboard', statusLabel: current.template === CUSTOM_DIRECTOR ? 'Directing custom shots' : 'Setting the scene' });
        let customShotPlan = null;
        if (current.template === CUSTOM_DIRECTOR) {
          try {
            customShotPlan = await directCustomPropertyShots(current, signal);
          } catch (directorError) {
            if (signal.aborted) throw directorError;
            customShotPlan = null;
          }
        }
        const shots = planPropertyShots({ ...current, customShotPlan });
        const segments = shots.map((shot) => ({
          ...shot,
          prompt: writePropertyShotPrompt(shot, current),
        }));
        commit({ ...current, segments });
      }

      signal.throwIfAborted();
      if (current.segments[0]?.kind) {
        const { floorPlan, visuals } = getPropertySources(current.analysis, current.references, current.template);
        if (floorPlan && !current.masterReference) {
          commit({ ...current, phase: 'reference', statusLabel: 'Building the furnished view' });
          const masterReference = await renderImage('master', {
            name: 'Furnished property reference',
            prompt: `Create a photorealistic overhead furnished visualization of the first image’s floor plan. Preserve room count, orientation, wall layout, room connectivity, entrance, windows, and openings. ${propertyStyleDirection(current)} Furnish only rooms in the plan. Show no added balconies, exterior views, or dimensions.`,
            refs: [floorPlan, ...visuals.slice(0, 3).map(({ asset }) => asset)],
            aspectRatio: '1:1',
          });
          commit({ ...current, masterReference });
        }

        const specs = planPropertyKeyframes(current, current.segments);
        const keyframes = { ...current.keyframes };
        const pending = [...specs.entries()].filter(([key]) => !keyframes[key]);
        while (pending.length) {
          signal.throwIfAborted();
          const ready = pending.filter(([, spec]) => !spec.refs?.some((ref) => typeof ref === 'string' && !keyframes[ref])).slice(0, 3);
          if (!ready.length) throw new Error('The keyframe plan is missing a reference.');
          commit({ ...current, phase: 'reference', statusLabel: `Building property views (${specs.size - pending.length + 1} of ${specs.size})` });
          const results = await Promise.allSettled(ready.map(async ([key, spec]) => {
            keyframes[key] = spec.source || await renderImage(key, {
              name: spec.name,
              prompt: spec.prompt,
              refs: spec.refs.map((ref) => typeof ref === 'string' ? keyframes[ref] : ref),
              aspectRatio: current.aspectRatio,
            });
            commit({ ...current, keyframes: { ...keyframes } });
          }));
          const failed = results.find((result) => result.status === 'rejected');
          if (failed) throw failed.reason;
          for (const entry of ready) pending.splice(pending.indexOf(entry), 1);
        }
      }

      signal.throwIfAborted();
      if (current.reviewRequired && !current.keyframesApproved) {
        commit({ ...current, status: 'review', phase: 'keyframe-review', statusLabel: 'Property views ready for approval' });
        return;
      }

      const clipUrls = [];
      for (let index = 0; index < current.segments.length; index += 1) {
        signal.throwIfAborted();
        const existing = current.segments[index];
        if (existing.url) {
          clipUrls.push(existing.url);
          continue;
        }
        current = { ...current, phase: 'video', statusLabel: `Making clip ${index + 1} of ${current.segments.length}` };
        commit(current);
        activeShotIndex = index;
        const url = await generateVideoClip(current, index, commit);
        clipUrls.push(url);
      }
      signal.throwIfAborted();
      current = { ...current, phase: 'assembly', statusLabel: 'Exporting your film' };
      commit(current);
      const filmUrl = await assembleFilm(current, clipUrls, commit);
      const balanceAfter = userProfile?.id ? await fetchBalance(userProfile.id) : credits;
      const creditsUsed = Number.isFinite(Number(balanceAfter)) && Number.isFinite(Number(current.startingCredits))
        ? Math.max(0, Number(current.startingCredits) - Number(balanceAfter))
        : null;
      const completed = { ...current, status: 'completed', phase: 'complete', statusLabel: 'Your film is ready', filmUrl, creditsUsed, completedAt: Date.now() };
      commit(completed);
      archiveMedia(completed);
      void persistEstateAssetToCloud({
        url: filmUrl,
        type: 'video',
        name: `property_film_${current.id}.mp4`,
        aspect: current.aspectRatio,
        engine: current.videoEngine,
        prompt: current.customPrompt || `${current.style} Property Film (${current.duration}s)`,
        projectId: current.id,
      });
    } catch (workflowError) {
      commit(stopWorkflowAtCheckpoint(current, workflowError, signal.aborted, activeShotIndex));
    } finally {
      runningRef.current = null;
      activeEstateRun = null;
      finish();
      setIsPausing(false);
    }
  };

  useEffect(() => () => runningRef.current?.abort(), []);

  const pauseWorkflow = () => {
    if (!runningRef.current) return;
    setIsPausing(true);
    runningRef.current.abort();
  };

  const continueWorkflow = async () => {
    if (!canContinue || runningRef.current || isUploading) return;
    setMobilePane('preview');
    await activeEstateRun?.done;
    const saved = safeReadScopedJson(WORKFLOW_KEY, userScope, null);
    const checkpoint = saved?.id === workflow.id && saved.checkpointAt > (workflow.checkpointAt || 0) ? saved : workflow;
    if (checkpoint.status !== 'completed') void runWorkflow(checkpoint);
    else setWorkflow(checkpoint);
  };

  const confirmAnalysis = (values) => {
    if (reviewPhase !== 'analysis-review' || activeEstateRun) return;
    void runWorkflow(updatePropertyAnalysis(workflow, values));
  };

  const editPropertyDetails = () => {
    if (reviewPhase !== 'keyframe-review' || activeEstateRun) return;
    saveWorkflow({ ...workflow, phase: 'analysis-review', statusLabel: 'Property details ready for review', analysisApproved: false });
  };

  const approveKeyframes = () => {
    if (reviewPhase !== 'keyframe-review' || activeEstateRun) return;
    void runWorkflow({ ...workflow, keyframesApproved: true });
  };

  const regenerateKeyframe = (key) => {
    if (reviewPhase !== 'keyframe-review' || activeEstateRun) return;
    const next = resetPropertyKeyframe(workflow, key);
    if (next !== workflow) void runWorkflow(next);
  };

  const handleGenerateSingleShot = async ({ shotTemplate, camera, mode, firstImage, lastImage, motionReference }) => {
    if (isGeneratingShot || activeEstateRun || isUploading || !firstImage?.url) return;
    setError('');
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user) {
      setShowingAuthModal(true);
      return;
    }
    const isTimelapse = shotTemplate === 'timelapse';
    if (isTimelapse && !lastImage?.url) {
      setError('Upload both Before (Empty) and After (Finished) photos for Work / Timelapse.');
      return;
    }
    const controller = new AbortController();
    runningRef.current = controller;
    setIsGeneratingShot(true);
    setMobilePane('preview');
    try {
      const styleGuide = propertyStyleDirection({ style, analysis: detectedPlanAnalysis || workflow?.analysis });
      const moveAction = (camera && {
        push: 'Move forward slowly on a straight line at eye level toward the room’s focal point, then settle. Keep the horizon level.',
        pull: 'Glide slowly backward at eye level to reveal more of the room’s scale and architecture, then settle.',
        slide: 'Slide smoothly to camera-right at eye level while keeping walls plumb and horizon level, then settle.',
        'slide-left': 'Slide smoothly to camera-left at eye level while keeping walls plumb and horizon level, then settle.',
        locked: 'Hold the exact opening composition on a locked tripod for the full 5 seconds with subtle natural light.',
      }[camera]) || 'Slow stabilized eye-level gimbal push-in.';

      const shotPrompt = isTimelapse
        ? [
          '5 seconds continuous high-speed architectural construction and interior fit-out time-lapse on a strictly locked stationary tripod camera.',
          'Start at the exact bare empty room in the opening frame. Craftsmen and workers enter in crisp fast-motion time-lapse, plastering and painting walls, laying flooring, installing ceiling lighting, cabinetry, doors, curtains, and placing every piece of furniture step by step until workers exit and the room settles cleanly into the exact finished closing frame.',
          styleGuide,
          'Keep wall structure, window frames, camera angle, and daylight strictly locked with zero camera drift, no blank frames, no text, and no watermarks.',
        ].join('\n')
        : [
          `5 seconds continuous architectural camera take at natural speed. Start at the exact supplied opening composition. ${motionReference ? 'Copy only the stabilized camera path and pace from reference video 1 while keeping the supplied room photo’s exact architecture, furniture, and lighting.' : moveAction}`,
          lastImage?.url && mode !== 'references' ? 'Land smoothly at the supplied closing composition.' : '',
          styleGuide,
          'Keep walls plumb, level horizon, and consistent daylight. No cuts, no morphing artifacts, no blank frames, no text, no watermarks, and no people.',
        ].filter(Boolean).join('\n');

      const shotId = makeId();
      const shotLabel = isTimelapse ? 'Work / Interior Timelapse' : `5s ${camera === 'slide-left' ? 'Slide Left' : camera === 'slide' ? 'Slide Right' : camera === 'pull' ? 'Pull-Out' : camera === 'locked' ? 'Locked Shot' : 'Push-In'}`;
      const shotWorkflow = {
        id: shotId,
        status: 'processing',
        phase: 'video',
        statusLabel: isTimelapse ? 'Generating 5s Work Timelapse' : 'Generating 5s Camera Shot',
        duration: 5,
        aspectRatio,
        videoEngine,
        resolution: isVivixEngine ? videoQuality : VIVIX_RESOLUTION,
        style,
        references: [firstImage, ...(lastImage ? [lastImage] : [])],
        keyframes: {
          'quick-first': firstImage,
          ...(lastImage ? { 'quick-last': lastImage } : {}),
        },
        segments: [{
          kind: isTimelapse ? 'timelapse' : 'room',
          label: shotLabel,
          duration: 5,
          first: 'quick-first',
          last: lastImage ? 'quick-last' : undefined,
          mode: isTimelapse ? 'keyframes' : mode,
          endSource: lastImage || undefined,
          motionReference: isTimelapse ? undefined : motionReference,
          prompt: shotPrompt,
          status: 'pending',
        }],
      };
      saveWorkflow(shotWorkflow);
      const videoUrl = await generateVideoClip(shotWorkflow, 0, (updated) => saveWorkflow(updated));
      const balanceAfter = userProfile?.id && userProfile.id !== 'local_admin' ? await fetchBalance(userProfile.id) : credits;
      const creditsUsed = Number.isFinite(Number(balanceAfter)) && Number.isFinite(Number(credits))
        ? Math.max(0, Number(credits) - Number(balanceAfter))
        : null;
      const completed = {
        ...shotWorkflow,
        status: 'completed',
        phase: 'complete',
        statusLabel: isTimelapse ? 'Work Timelapse ready' : '5s Camera Shot ready',
        filmUrl: videoUrl,
        creditsUsed,
        completedAt: Date.now(),
      };
      saveWorkflow(completed);
      archiveMedia(completed);
      void persistEstateAssetToCloud({
        url: videoUrl,
        type: 'video',
        name: `${isTimelapse ? 'work_timelapse' : `camera_${camera}`}_${shotWorkflow.id}.mp4`,
        aspect: aspectRatio,
        engine: videoEngine,
        prompt: shotPrompt,
        projectId: shotWorkflow.id,
      });
      showToast?.(`${shotLabel} is ready and saved!`, 'success');
    } catch (shotErr) {
      setError(shotErr?.message || 'Could not generate shot.');
      if (workflow) saveWorkflow({ ...workflow, status: 'failed', error: shotErr?.message || 'Could not generate shot.' });
      if (userProfile?.id && userProfile.id !== 'local_admin') void fetchBalance(userProfile.id);
    } finally {
      runningRef.current = null;
      setIsGeneratingShot(false);
    }
  };

  const handleGenerate = async () => {
    if (activeEstateRun || isUploading) return;
    setError('');
    if (!references.length) {
      setError('Add a floor plan or property photo to get started.');
      return;
    }
    const { data: authData } = await supabase.auth.getUser();
    const user = authData?.user;
    if (!user) {
      setShowingAuthModal(true);
      return;
    }
    if (activeEstateRun) return;
    archiveMedia(workflow);
    setMobilePane('preview');
    const sameReferences = workflow?.references?.length === references.length
      && workflow.references.every((item, index) => item.id === references[index].id);
    const reuseAnalysis = sameReferences && workflow.brain === brain
      && workflow.analysis?.references?.every((item) => typeof item.space === 'string');
    const reuseMaster = reuseAnalysis && workflow.reviewRequired && workflow.imageModel === imageModel && workflow.style === style;
    const reuseKeyframes = reuseAnalysis && reuseMaster && workflow.template === template
      && (workflow.customPrompt || '') === customPrompt
      && workflow.aspectRatio === aspectRatio && workflow.presenterReference?.id === presenterReference?.id
      && (workflow.duration < 15) === (duration < 15);
    const reuseInteriors = reuseKeyframes && workflow.duration === duration && workflow.videoEngine === videoEngine
      && JSON.stringify(workflow.shotControls) === JSON.stringify(shotControls);
    const keyframes = reuseInteriors ? workflow.keyframes : Object.fromEntries(
      Object.entries(workflow?.keyframes || {}).filter(([key]) => ['hook', 'chalk', 'raised', 'property-hook'].includes(key))
    );
    const starting = {
      id: makeId(),
      reviewRequired: true,
      status: 'processing',
      phase: 'analysis',
      statusLabel: 'Reading your property',
      references: references.map(({ id, name, type, url, role }) => ({ id, name, type, url, role })),
      presenterReference: presenterReference ? { id: presenterReference.id, name: presenterReference.name, url: presenterReference.url } : null,
      logoReference,
      template,
      customPrompt: template === CUSTOM_DIRECTOR ? customPrompt.trim() : '',
      shotControls,
      style,
      presenter: presenterReference ? 'custom' : 'none',
      duration,
      aspectRatio,
      brain,
      imageModel,
      videoEngine,
      resolution: isVivixEngine ? videoQuality : VIVIX_RESOLUTION,
      startingCredits: credits,
      segments: [],
      ...(reuseAnalysis ? { analysis: workflow.analysis } : {}),
      ...(reuseMaster ? { masterReference: workflow.masterReference } : {}),
      ...(reuseKeyframes ? { keyframes } : {}),
    };
    saveWorkflow(starting);
    void runWorkflow(starting);
  };

  const handleContinueToInteriorTour = async () => {
    if (activeEstateRun || isUploading || !workflow) return;
    setError('');
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user) {
      setShowingAuthModal(true);
      return;
    }
    archiveMedia(workflow);
    const tourDuration = duration >= 15 ? duration : 15;
    setTemplate(DIRECT_INTERIOR_TOUR);
    setDuration(tourDuration);
    setMobilePane('preview');
    const carriedMaster = workflow.masterReference || workflow.keyframes?.raised || roomMasterRef || null;
    const carriedRefs = references.length ? references : (workflow.references || []);
    const starting = {
      id: makeId(),
      reviewRequired: true,
      status: 'processing',
      phase: workflow.analysis ? 'analysis-review' : 'analysis',
      statusLabel: workflow.analysis ? 'Confirm rooms for your interior tour' : 'Reading your property',
      references: carriedRefs.map(({ id, name, type, url, role }) => ({ id, name, type, url, role })),
      presenterReference: null,
      logoReference,
      template: DIRECT_INTERIOR_TOUR,
      customPrompt: '',
      shotControls,
      style,
      presenter: 'none',
      duration: tourDuration,
      aspectRatio,
      brain,
      imageModel,
      videoEngine,
      resolution: isVivixEngine ? videoQuality : VIVIX_RESOLUTION,
      startingCredits: credits,
      segments: [],
      ...(workflow.analysis ? { analysis: workflow.analysis, analysisApproved: false } : {}),
      ...(carriedMaster ? { masterReference: carriedMaster } : {}),
    };
    saveWorkflow(starting);
    void runWorkflow(starting);
  };

  const regenerateScene = (index) => {
    if (activeEstateRun || workflow?.status !== 'completed' || !workflow.segments?.[index] || workflow.segments[index].still) return;
    const previous = workflow.segments[index];
    const keyframes = { ...workflow.keyframes };
    const revisedControls = { ...workflow.shotControls };
    let revised = previous;
    if (workflow.template === PROPERTY_WALKTHROUGH && previous.camera && shotControls[previous.slot]) {
      const control = shotControls[previous.slot];
      const savedImages = references.map(({ id, name, type, url, role }) => ({ id, name, type, url, role }));
      revised = configureWalkthroughShot(previous, control, savedImages, workflow.videoEngine);
      revisedControls[previous.slot] = control;
      if (previous.source?.id !== revised.source?.id) delete keyframes[previous.first];
      if (previous.last && previous.last !== previous.first && (
        previous.camera !== revised.camera || previous.source?.id !== revised.source?.id
        || previous.endSource?.id !== revised.endSource?.id || previous.last !== revised.last
      )) {
        delete keyframes[previous.last];
      }
      revised.prompt = writePropertyShotPrompt(revised, workflow);
    }
    const segments = [...workflow.segments];
    segments[index] = { ...revised, url: null, jobId: null, status: 'pending', started: false };
    const fresh = {
      ...workflow,
      id: makeId(),
      status: 'processing',
      phase: 'video',
      statusLabel: `Making clip ${index + 1} of ${segments.length}`,
      error: null,
      filmUrl: null,
      assemblyUrl: null,
      assemblyTaskId: null,
      startingCredits: credits,
      keyframesApproved: workflow.keyframesApproved && Object.keys(keyframes).length === Object.keys(workflow.keyframes || {}).length,
      keyframes,
      shotControls: revisedControls,
      segments,
    };
    saveWorkflow(fresh);
    void runWorkflow(fresh);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    void addFiles(event.dataTransfer.files);
  };

  return (
    <main aria-label="Real Estate Studio" className="real-estate-page flex h-full min-h-0 flex-col overflow-hidden bg-[#020202] text-white">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        <aside aria-label="Film Controls" className={cn(
          'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#07070b] md:w-[350px] md:flex-none md:border-r md:border-white/[0.08] lg:w-[370px]',
          mobilePane === 'preview' && 'hidden md:flex',
        )}>
          <div className="shrink-0">
            <div className={cn(isMobileKeyboardOpen && 'hidden md:block')}>
              <PropertyBanner
                topRightAction={(
                  <button
                    type="button"
                    onClick={() => setMobilePane('preview')}
                    aria-label="Open Studio Gallery"
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] px-2.5 text-[11px] font-extrabold tracking-tight text-[#08090C] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06,0_6px_16px_rgba(200,241,53,0.28)] transition-all active:translate-y-[2px] active:shadow-[0_1px_0_#5C7A06] cursor-pointer"
                  >
                    <Film className="size-3.5 stroke-[2.4]" aria-hidden="true" />
                    <span>Gallery</span>
                    {(isBusy || isGeneratingRooms || isGeneratingShot) && (
                      <span className="size-2 rounded-full bg-emerald-600 animate-ping" />
                    )}
                    {estateGalleryCount > 0 && (
                      <span className="rounded-md bg-[#08090C] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold tabular-nums leading-none text-[#D5FF40]">
                        {estateGalleryCount}
                      </span>
                    )}
                  </button>
                )}
              >
                {(() => {
                  const activePanel = PANEL_OPTIONS.find((p) => p.value === sidebarSection) || PANEL_OPTIONS[0];
                  return (
                    <div ref={panelMenuRef} className="absolute inset-0 z-30">
                      <button
                        type="button"
                        aria-haspopup="listbox"
                        aria-expanded={panelMenuOpen}
                        onClick={() => setPanelMenuOpen((prev) => !prev)}
                        className={cn(
                          'w-full h-full flex flex-col justify-between p-2.5 rounded-xl text-left transition-all cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]',
                          panelMenuOpen
                            ? 'ring-1 ring-[#c8f135]/70 bg-black/25'
                            : 'hover:bg-black/15',
                        )}
                      >
                        <div className="mt-auto flex items-end justify-between gap-2.5 min-w-0">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {activePanel.renderIcon('size-11')}
                            <div className="min-w-0">
                              <h2
                                style={{ fontFamily: "'Outfit', Inter, system-ui, sans-serif" }}
                                className="text-[22px] font-extrabold tracking-[-0.02em] leading-none text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] truncate"
                              >
                                {activePanel.label}
                              </h2>
                              <p className="text-[11px] font-medium text-white/80 leading-snug mt-1 truncate drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
                                {activePanel.desc}
                              </p>
                            </div>
                          </div>

                          <span
                            className={cn(
                              'size-8 rounded-full border flex items-center justify-center shrink-0 backdrop-blur-md transition-all',
                              panelMenuOpen
                                ? 'bg-[#c8f135] border-[#c8f135] text-black'
                                : 'bg-black/55 border-white/20 text-white/90',
                            )}
                          >
                            <ChevronDown
                              className={cn(
                                'size-4 transition-transform duration-200',
                                panelMenuOpen && 'rotate-180',
                              )}
                            />
                          </span>
                        </div>
                      </button>

                      {panelMenuOpen && (
                        <div
                          role="listbox"
                          aria-label="Real Estate Studio Modes"
                          style={{ backgroundColor: '#0D0F14' }}
                          className="absolute left-0 right-0 top-full mt-2 z-[300] rounded-2xl bg-[#0D0F14] border border-white/[0.15] p-1.5 shadow-[0_24px_60px_rgba(0,0,0,0.95)] space-y-1"
                        >
                          {PANEL_OPTIONS.map((tab) => {
                            const active = sidebarSection === tab.value;
                            return (
                              <button
                                key={tab.value}
                                type="button"
                                role="option"
                                aria-selected={active}
                                onClick={() => {
                                  setSidebarSection(tab.value);
                                  setPreviewTab(tab.value === 'floorplan3d' ? '3d' : 'gallery');
                                  setPanelMenuOpen(false);
                                  settingsScrollRef.current?.scrollTo({ top: 0 });
                                }}
                                className={cn(
                                  'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer border',
                                  active
                                    ? 'bg-gradient-to-r from-[#232B14] to-[#161B0D] border-[#c8f135]/45'
                                    : 'bg-transparent border-transparent hover:bg-white/[0.06] hover:border-white/[0.08]',
                                )}
                              >
                                {tab.renderIcon('size-8')}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    <span
                                      style={{ fontFamily: "'Outfit', Inter, system-ui, sans-serif" }}
                                      className={cn(
                                        'text-[13px] font-bold tracking-tight',
                                        active ? 'text-[#e6ff70]' : 'text-neutral-100',
                                      )}
                                    >
                                      {tab.label}
                                    </span>
                                    <span className="text-[9.5px] font-medium text-neutral-500 truncate">
                                      {tab.eyebrow}
                                    </span>
                                  </div>
                                  <p className="text-[10.5px] text-neutral-400 leading-snug mt-0.5 truncate">
                                    {tab.desc}
                                  </p>
                                </div>
                                {active && <Check className="size-3.5 text-[#d9ff52] shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </PropertyBanner>
            </div>
          </div>
          <section ref={settingsScrollRef} id="estate-settings-pane" aria-label="Film Settings" className={cn(
            'custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2 md:block',
            mobilePane === 'preview' && 'hidden',
          )}>
            <div id="estate-property-settings" hidden={sidebarSection !== 'property'} className="space-y-2.5">
            <div className="relative rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#171a24]/95 via-[#11131b]/95 to-[#0b0d13]/95 p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_12px_28px_rgba(0,0,0,0.45)]">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-balance text-sm font-semibold">Property References</h2>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono tabular-nums text-white/55">{references.length}/{MAX_REFERENCES}</span>
                  <button type="button" disabled={isUploading || isBusy} onClick={() => logoInputRef.current?.click()} aria-label={logoReference ? 'Replace company logo' : 'Add company logo'} className="min-h-7 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 text-[11px] font-medium text-white/80 hover:border-white/30 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:opacity-50 cursor-pointer">
                    {logoReference ? 'Replace Logo' : 'Add Logo'}
                  </button>
                </div>
              </div>
              {references.some((reference) => reference.type === 'application/pdf') && (
                <p className="mb-2 text-xs text-white/60">PDFs use page 1. If the floor plan is on a later page, upload that page as an image.</p>
              )}
              <input ref={fileInputRef} type="file" accept="image/*,.pdf,application/pdf" multiple className="hidden" aria-label="Property reference files" disabled={isBusy || isUploading || references.length >= MAX_REFERENCES} onChange={(event) => void addFiles(event.target.files)} />
              <input ref={logoInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => void setLogoFile(event.target.files?.[0])} />
              <div
                onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
                onDragLeave={(event) => {
                  if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setIsDragging(false);
                }}
                onDrop={handleDrop}
                className={cn(
                  'relative rounded-2xl transition-colors',
                  isDragging ? 'ring-2 ring-[#D5FF40] bg-[#D5FF40]/[0.06] p-1' : '',
                )}
              >
                <ReferenceBundleDeck
                  hideTag
                  maxTotal={MAX_REFERENCES}
                  emptyLabel={isUploading ? 'Uploading References…' : 'Drop Floor Plan or Photos'}
                  emptySubtitle={`PDF, JPG, PNG · Up to ${MAX_REFERENCES} images (stacks after 3)`}
                  bundleOpen={refBundleOpen}
                  setBundleOpen={setRefBundleOpen}
                  onAddClick={() => {
                    if (!isBusy && !isUploading) fileInputRef.current?.click();
                  }}
                  items={references.map((reference, idx) => ({
                    id: reference.id,
                    type: 'image',
                    url: reference.previewUrl || reference.url,
                    name: reference.name,
                    tag: `Photo ${idx + 1}`,
                    onRemove: () => {
                      if (!isBusy && !isUploading) removeReference(reference.id);
                    },
                  }))}
                />
              </div>
              {logoReference && (
                <div className="mt-2 flex min-w-0 items-center gap-2 text-xs text-white/55">
                  <img src={logoReference.url} alt="" className="size-6 shrink-0 object-contain" />
                  <span className="max-w-36 truncate">{logoReference.name}</span>
                  <button type="button" disabled={isBusy} aria-label="Remove company logo" onClick={() => setLogoReference(null)} className="rounded p-1 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:opacity-50"><X className="size-3.5" /></button>
                </div>
              )}
              {shotControls['room-1']?.motionReference?.url && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200">
                  <span className="truncate font-medium">
                    🎬 Camera Guide Active: {shotControls['room-1'].motionReference.name} ({Math.round(shotControls['room-1'].motionReference.duration || 10)}s)
                  </span>
                  <button
                    type="button"
                    onClick={() => updateShotControl('room-1', { motionReference: null })}
                    aria-label="Remove camera guide video"
                    className="rounded p-0.5 text-emerald-200/75 hover:text-white cursor-pointer"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              )}
              {references.length > 0 && (
                <button
                  type="button"
                  disabled={isBusy || isUploading || isExtracting3d || isBuilding3d}
                  onClick={() => void handleQuickPreview3D()}
                  className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-xl border border-[#D5FF40]/40 bg-[#D5FF40]/12 px-3 py-2 text-left text-xs font-semibold text-[#e6ff70] hover:bg-[#D5FF40] hover:text-black transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {(isExtracting3d || isBuilding3d)
                      ? <Loader2 className="size-3.5 animate-spin shrink-0" aria-hidden="true" />
                      : <Box className="size-3.5 shrink-0" aria-hidden="true" />}
                    <span className="truncate">
                      {isExtracting3d
                        ? 'Reading Your Floor Plan…'
                        : isBuilding3d
                          ? 'Preparing Your 3D Home…'
                          : model3d
                            ? 'Open Your 3D Home Preview'
                            : 'Preview Floor Plan in 3D'}
                    </span>
                  </span>
                </button>
              )}
            </div>

            <div className="space-y-2.5 rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#171a24]/95 via-[#11131b]/95 to-[#0b0d13]/95 p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_12px_28px_rgba(0,0,0,0.45)]">
              <RealEstateDropUp
                label="Film Template"
                options={FILM_TEMPLATES}
                value={template}
                onChange={setTemplate}
                disabled={isBusy}
              />
              {template === CUSTOM_DIRECTOR && (
                <div>
                  <label htmlFor="estate-custom-prompt" className="mb-1 flex items-center justify-between text-xs font-medium text-white/75">
                    <span>Director Prompt · Optional</span>
                    <span className="text-[10px] font-normal text-white/45">Auto-directs if blank</span>
                  </label>
                  <textarea
                    id="estate-custom-prompt"
                    rows={3}
                    value={customPrompt}
                    onChange={(event) => setCustomPrompt(event.target.value)}
                    disabled={isBusy}
                    placeholder="e.g. Start with a slow push-in on the hall, slide across the kitchen, then pull out on the bedroom in warm golden light..."
                    className="w-full resize-none rounded-xl border border-white/12 bg-neutral-950/90 px-2.5 py-2 text-xs leading-relaxed text-white placeholder:text-white/40 focus:border-[#D5FF40]/60 focus:outline-none focus:ring-2 focus:ring-[#D5FF40]/25 disabled:opacity-50"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                <RealEstateDropUp label="Interior Style" options={INTERIOR_STYLES} value={style} onChange={setStyle} />
                <div className="min-w-0">
                  <span className="mb-1.5 block text-xs font-medium text-white/75 truncate">Opening Person</span>
                  <div className="flex items-center gap-1">
                    <button type="button" disabled={isBusy || isUploading} onClick={() => presenterInputRef.current?.click()} className="min-h-11 w-full truncate rounded-lg border border-white/10 bg-[#111113] px-2.5 text-xs text-white/80 hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:opacity-50">
                      {presenterReference ? 'Replace Portrait' : 'Upload Portrait'}
                    </button>
                    {presenterReference && (
                      <button type="button" disabled={isBusy || isUploading} aria-label="Remove portrait" onClick={() => setPresenterReference(null)} className="grid size-10 shrink-0 place-items-center rounded-lg text-white/65 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]">
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <input ref={presenterInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => void setPresenterFile(event.target.files?.[0])} />
                  {presenterReference && <p className="mt-1 truncate text-[11px] text-white/55">{presenterReference.name}</p>}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#171a24]/95 via-[#11131b]/95 to-[#0b0d13]/95 px-2.5 py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_12px_28px_rgba(0,0,0,0.45)]">
              <button type="button" onClick={() => setAdvancedOpen((open) => !open)} aria-controls="estate-engine-settings" aria-expanded={advancedOpen} className="flex min-h-10 w-full items-center gap-2 rounded-lg text-left text-xs font-medium text-white/80 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]">
                <Settings2 className="size-3.5 text-[#D5FF40]" aria-hidden="true" />
                <span className="flex-1">Engine Settings</span>
                <ChevronDown className={cn('size-4 transition-transform duration-150', advancedOpen && 'rotate-180')} aria-hidden="true" />
              </button>
              {advancedOpen && (
                <div id="estate-engine-settings" className="mt-1.5 pb-2 grid min-w-0 grid-cols-2 gap-2.5">
                  <div className="min-w-0">
                    <RealEstateDropUp label="Analysis Model" options={SUPPORTED_BRAINS} value={brain} onChange={setBrain} />
                    {brain !== FALLBACK_PROPERTY_BRAIN && <p className="mt-1 text-[11px] text-white/50">Hydrogen fallback</p>}
                  </div>
                  <RealEstateDropUp label="Reference Image Engine" options={IMAGE_MODELS} value={imageModel} onChange={setImageModel} />
                  <RealEstateDropUp label="Video Engine" className="col-span-2" options={VIDEO_ENGINES} value={videoEngine} onChange={setVideoEngine} disabled={isBusy} />
                </div>
              )}
            </div>
            </div>
            <div id="estate-floorplan3d-settings" hidden={sidebarSection !== 'floorplan3d'}>
              <Floorplan3DSidebar
                references={references}
                rooms={rooms3d}
                onRoomsChange={setRooms3d}
                units={units3d}
                onUnitsChange={setUnits3d}
                wallHeight={wallHeight3d}
                onWallHeightChange={setWallHeight3d}
                style={style}
                isExtracting={isExtracting3d}
                isBuilding={isBuilding3d}
                model3d={model3d}
                disabled={isBusy || isUploading}
                onExtractLayout={handleExtract3dLayout}
                onUploadClick={() => {
                  if (!isBusy && !isUploading) fileInputRef.current?.click();
                }}
                onAdd3dRendersToFilm={handleAdd3dRendersToFilm}
                onRebuild3d={handleBuild3dModel}
              />
            </div>
            <div id="estate-rooms-settings" hidden={sidebarSection !== 'rooms'}>
              <RoomVisualizerSection
                references={references}
                detectedRooms={detectedPlanRooms.length ? detectedPlanRooms : (workflow?.analysis?.rooms || [])}
                selectedRooms={selectedRooms}
                onSelectedRoomsChange={setSelectedRooms}
                generatedRooms={generatedRooms}
                isGenerating={isGeneratingRooms}
                isDetecting={isDetectingRooms}
                style={style}
                disabled={isBusy || isUploading}
                onDetectRooms={handleDetectPlanRooms}
                onAddToReferences={addGeneratedRoomToReferences}
                onRemoveGenerated={(id) => setGeneratedRooms((prev) => prev.filter((item) => item.id !== id))}
              />
            </div>
            <div id="estate-shots-settings" hidden={sidebarSection !== 'shots'}>
            <WalkthroughShotSettings
              controls={shotControls} images={references}
              disabled={isBusy || isUploading} onChange={updateShotControl}
              onUploadImage={uploadShotImage}
              hasFilm={workflow?.status === 'completed' && workflow.template === PROPERTY_WALKTHROUGH}
            />
            </div>
          </section>
          <footer className="real-estate-action shrink-0 space-y-2 border-t border-white/[0.09] bg-neutral-950/95 backdrop-blur-xl px-2 py-2 shadow-[0_-12px_32px_rgba(0,0,0,0.65)]">
            <div className="space-y-1.5">
              <div className="flex items-center flex-nowrap gap-1.5 overflow-x-auto no-scrollbar">
                {sidebarSection === 'property' && (
                  <RealEstateDropUp
                    compact
                    menuTitle="Film Duration"
                    value={duration}
                    onChange={setDuration}
                    options={DURATION_OPTIONS}
                    ariaLabel={`Film duration, ${duration} seconds`}
                    disabled={isBusy}
                    minMenuWidth={150}
                    triggerClassName="h-8 min-h-8 rounded-full px-2.5"
                  />
                )}
                {sidebarSection !== 'rooms' && isVivixEngine && (
                  <RealEstateDropUp
                    compact
                    menuTitle="Quality"
                    options={VIDEO_QUALITIES}
                    value={videoQuality}
                    onChange={selectQuality}
                    disabled={isBusy}
                    ariaDescribedBy="estate-quality-details"
                    minMenuWidth={160}
                    triggerClassName="h-8 min-h-8 rounded-full px-2.5"
                  />
                )}
                <RealEstateDropUp
                  compact
                  menuTitle="Aspect Ratio"
                  options={ASPECT_RATIOS}
                  value={aspectRatio}
                  onChange={setAspectRatio}
                  disabled={isBusy}
                  minMenuWidth={140}
                  triggerClassName="h-8 min-h-8 rounded-full px-2.5"
                />
              </div>
              <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-white/55">
                <span className="truncate">
                  {sidebarSection === 'floorplan3d'
                    ? `${rooms3d.length} rooms · ${style}`
                    : sidebarSection === 'rooms'
                      ? `${selectedRooms.length} room ${selectedRooms.length === 1 ? 'photo' : 'photos'} · ${style}`
                      : sidebarSection === 'shots'
                        ? (shotControls['room-1']?.shotTemplate === 'timelapse' ? '5s Before → After Work Timelapse' : '5s Single-Room Camera Shot')
                        : filmScope}
                </span>
                <span id="estate-quality-details" className="shrink-0 tabular-nums text-white/60">
                  {credits.toLocaleString()} credits
                </span>
              </div>
            </div>
            {error && <p role="alert" className="px-1 text-xs text-rose-300">{error}</p>}
            {isReviewing ? (
              <button type="button" onClick={() => setMobilePane('preview')}
                className={cn('min-h-11 w-full rounded-xl bg-[#D5FF40] px-3 text-sm font-bold text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white md:hidden', mobilePane === 'preview' && 'hidden')}>
                Open Review
              </button>
            ) : (() => {
              if (sidebarSection === 'floorplan3d') {
                const disabled3d = isUploading || isBusy || isBuilding3d || rooms3d.length === 0;
                return (
                  <button
                    data-zl-action="build-3d"
                    type="button"
                    disabled={disabled3d}
                    onClick={() => void handleBuild3dModel()}
                    className={cn(
                      'flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl border px-4 text-sm font-bold tracking-tight transition-all active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer',
                      !disabled3d
                        ? 'border-[#e6ff8a]/65 bg-gradient-to-r from-[#d9ff4d] via-[#c8f135] to-[#b4e61e] text-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_10px_28px_rgba(200,241,53,0.28)] hover:brightness-105 hover:-translate-y-[1px]'
                        : 'border-white/[0.06] bg-white/[0.08] text-neutral-500 shadow-none cursor-not-allowed',
                    )}
                  >
                    {isBuilding3d ? (
                      <>
                        <Loader2 className="size-4 animate-spin shrink-0" aria-hidden="true" />
                        <span>Preparing Your 3D Home…</span>
                      </>
                    ) : (
                      <>
                        <Box className="size-4 shrink-0" aria-hidden="true" />
                        <span>{model3d ? 'Update 3D Home' : 'Create 3D Home'}</span>
                      </>
                    )}
                  </button>
                );
              }
              if (sidebarSection === 'rooms') {
                const roomsEst = Math.ceil(selectedRooms.length * 2 + (roomMasterRef || workflow?.masterReference ? 0 : 1.5));
                const roomsDisabled = isUploading || isBusy || isGeneratingRooms || !references.length || selectedRooms.length === 0;
                return (
                  <button data-zl-action="generate"
                    type="button"
                    disabled={roomsDisabled}
                    onClick={() => void handleGenerateRoomPhotos(selectedRooms)}
                    className={cn(
                      'flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl border px-4 text-sm font-bold tracking-tight transition-all active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer',
                      !roomsDisabled
                        ? 'border-[#e6ff8a]/65 bg-gradient-to-r from-[#d9ff4d] via-[#c8f135] to-[#b4e61e] text-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_10px_28px_rgba(200,241,53,0.28)] hover:brightness-105 hover:-translate-y-[1px]'
                        : 'border-white/[0.06] bg-white/[0.08] text-neutral-500 shadow-none cursor-not-allowed',
                    )}
                  >
                    {isGeneratingRooms ? (
                      <>
                        <Loader2 className="size-4 animate-spin shrink-0" aria-hidden="true" />
                        <span className="truncate">{roomGenStatus || 'Generating Room Photos…'}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="size-4 fill-current shrink-0" aria-hidden="true" />
                        <span>Generate {selectedRooms.length} Room {selectedRooms.length === 1 ? 'Photo' : 'Photos'}</span>
                        <span className="rounded-full bg-black/15 px-2 py-0.5 text-xs font-mono font-bold tabular-nums text-black">
                          ~{roomsEst}⚡
                        </span>
                      </>
                    )}
                  </button>
                );
              }
              if (sidebarSection === 'shots') {
                const slot = 'room-1';
                const slotSettings = shotControls[slot] || {};
                const isTimelapse = slotSettings.shotTemplate === 'timelapse';
                const shotCamera = slotSettings.camera || 'push';
                const photoRefs = references.filter((img) => img.type !== 'application/pdf');
                const firstImg = slotSettings.firstImage || photoRefs.find(({ id }) => id === slotSettings.firstImageId) || null;
                const lastImg = slotSettings.lastImage || photoRefs.find(({ id }) => id === slotSettings.lastImageId) || null;
                const shotEst = Math.ceil(videoRate * 5);
                const shotDisabled = isUploading || isBusy || isGeneratingShot || !firstImg || (isTimelapse && !lastImg);
                return (
                  <button data-zl-action="generate"
                    type="button"
                    disabled={shotDisabled}
                    onClick={() => void handleGenerateSingleShot({
                      slot,
                      shotTemplate: isTimelapse ? 'timelapse' : 'camera',
                      camera: isTimelapse ? 'locked' : shotCamera,
                      mode: 'keyframes',
                      firstImage: firstImg,
                      lastImage: isTimelapse ? lastImg : null,
                      motionReference: null,
                    })}
                    className={cn(
                      'flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl border px-4 text-sm font-bold tracking-tight transition-all active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer',
                      !shotDisabled
                        ? 'border-[#e6ff8a]/65 bg-gradient-to-r from-[#d9ff4d] via-[#c8f135] to-[#b4e61e] text-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_10px_28px_rgba(200,241,53,0.28)] hover:brightness-105 hover:-translate-y-[1px]'
                        : 'border-white/[0.06] bg-white/[0.08] text-neutral-500 shadow-none cursor-not-allowed',
                    )}
                  >
                    {isGeneratingShot ? (
                      <>
                        <Loader2 className="size-4 animate-spin shrink-0" aria-hidden="true" />
                        <span>{isTimelapse ? 'Generating Timelapse…' : 'Generating 5s Shot…'}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="size-4 fill-current shrink-0" aria-hidden="true" />
                        <span>{isTimelapse ? 'Generate Work Timelapse' : 'Generate 5s Shot'}</span>
                        <span className="rounded-full bg-black/15 px-2 py-0.5 text-xs font-mono font-bold tabular-nums text-black">
                          ~{shotEst}⚡
                        </span>
                      </>
                    )}
                  </button>
                );
              }
              return (
                <button data-zl-action={isBusy ? undefined : 'generate'} type="button" onClick={isBusy ? pauseWorkflow : canContinue ? () => void continueWorkflow() : () => void handleGenerate()} disabled={actionDisabled}
                  className={cn(
                    'flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl border px-4 text-sm font-bold tracking-tight transition-all active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:border-white/[0.06] disabled:bg-white/[0.08] disabled:bg-none disabled:text-neutral-500 disabled:shadow-none cursor-pointer',
                    isBusy ? 'border-white/15 bg-[#17191a] text-white hover:bg-[#222526]'
                      : 'border-[#e6ff8a]/65 bg-gradient-to-r from-[#d9ff4d] via-[#c8f135] to-[#b4e61e] text-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_10px_28px_rgba(200,241,53,0.28)] hover:brightness-105 hover:-translate-y-[1px]',
                  )}>
                  {isPausing ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : isBusy ? <Pause className="size-4" aria-hidden="true" /> : canContinue ? <Play className="size-4 fill-current" aria-hidden="true" /> : <Sparkles className="size-4 fill-current" aria-hidden="true" />}
                  <span>{isPausing ? 'Pausing Creation' : isBusy ? 'Pause Creation' : canContinue ? 'Continue Film' : 'Generate Film'}</span>
                  {!isBusy && !canContinue && (
                    <span className="rounded-full bg-black/15 px-2 py-0.5 text-xs font-mono font-bold tabular-nums text-black">
                      ~{estimate.toLocaleString()}⚡
                    </span>
                  )}
                </button>
              );
            })()}
          </footer>
        </aside>

        <section ref={previewScrollRef} id="estate-preview-pane" aria-label="Film Preview" className={cn(
          'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-neutral-950',
          mobilePane === 'settings' && 'hidden md:flex',
        )}>
          {/* Mobile Gallery Top Navigation Header (Matches StudioMediaGallery) */}
          <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-white/[0.07] bg-neutral-900/90 px-3 py-2 md:hidden">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobilePane('settings')}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#c8f135] px-2.5 py-1 text-[11px] font-bold text-black transition active:scale-95 cursor-pointer"
              >
                <span>← Studio</span>
              </button>
              <h2 className="truncate text-[11px] font-black uppercase tracking-wider text-neutral-100">Gallery</h2>
              <span className="shrink-0 rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[8.5px] tabular-nums text-[#c8f135]">
                {estateGalleryCount}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1 rounded-xl border border-[#c8f135]/30 bg-[#c8f135]/10 px-2 py-1">
              <Sparkles className="size-3 text-[#c8f135]" aria-hidden="true" />
              <span className="text-[11px] font-black tabular-nums text-[#c8f135]">{credits.toLocaleString()}</span>
            </div>
          </div>

          {(model3d || sidebarSection === 'floorplan3d') && (
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0d0f15] px-4 py-2">
              <div className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-black/50 p-1">
                <button
                  type="button"
                  onClick={() => setPreviewTab('gallery')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                    previewTab === 'gallery'
                      ? 'bg-[#D5FF40] text-black shadow-sm'
                      : 'text-white/65 hover:text-white',
                  )}
                >
                  <Film className="size-3.5" aria-hidden="true" />
                  <span>Film &amp; Gallery</span>
                  {estateGalleryCount > 0 && (
                    <span className={cn(
                      'rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums',
                      previewTab === 'gallery' ? 'bg-black/15 text-black' : 'bg-white/10 text-white/75',
                    )}>
                      {estateGalleryCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('3d')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                    previewTab === '3d'
                      ? 'bg-[#D5FF40] text-black shadow-sm'
                      : 'text-white/65 hover:text-white',
                  )}
                >
                  <Box className="size-3.5" aria-hidden="true" />
                  <span>3D Home View</span>
                </button>
              </div>
              <span className="hidden sm:inline text-[11px] text-white/45">
                {previewTab === '3d' ? 'Drag to rotate · Scroll to zoom' : 'Generated films & room reviews'}
              </span>
            </div>
          )}

          <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-6">
            {previewTab === '3d' ? (
              <Floorplan3DViewport
                model3d={model3d}
                isBuilding={isBuilding3d}
                onCaptureSnapshot={handleCapture3dSnapshot}
                onLockToFilm={handleAdd3dRendersToFilm}
                onUseTourAsMotion={handleUse3dTourAsMotion}
              />
            ) : (
              <RealEstateResults
                key={workflow?.id || 'draft'} workflow={workflow} history={history} isPausing={isPausing} uploadsBusy={isUploading}
                aspectRatio={aspectRatio}
                onNewFilm={(canContinue || isReviewing) && !isUploading && references.length > 0 ? () => void handleGenerate() : undefined}
                onContinueInteriorTour={workflow?.status === 'completed' && workflow.template === PROPERTY_WALKTHROUGH && !isUploading ? () => void handleContinueToInteriorTour() : undefined}
                onRegenerateScene={regenerateScene}
                onReviewKeyframes={workflow?.keyframes && Object.keys(workflow.keyframes).length > 0 && workflow?.status !== 'processing'
                  ? () => saveWorkflow({ ...workflow, status: 'review', phase: 'keyframe-review', statusLabel: 'Property views ready for approval' })
                  : undefined}
                review={reviewPhase === 'analysis-review' ? (
                  <PropertyAnalysisReview analysis={workflow.analysis} onConfirm={confirmAnalysis} />
                ) : reviewPhase === 'keyframe-review' ? (
                  <PropertyKeyframeReview workflow={workflow} onEditDetails={editPropertyDetails} onRegenerate={regenerateKeyframe} onApprove={approveKeyframes} />
                ) : null}
              />
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
