import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  FileImage,
  Loader2,
  Pause,
  Play,
  Plus,
  Settings2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store';
import { supabase } from '../../lib/supabase';
import { getApiUrl } from '../../config/apiConfig';
import { getVivixVideoQuality, isVivixVideoModel, vivixReferenceCredits, VIVIX_AUTO_MODEL_ID, VIVIX_MAX_MOTION_BYTES, VIVIX_MAX_MOTION_SECONDS, VIVIX_MODEL_ID, VIVIX_RESOLUTION, VIVIX_VIDEO_QUALITIES } from '../../config/vivixVideo';
import { cn } from '../../lib/utils';
import { DropUpSelect } from '../../components/marketing/components/DropUpSelect';
import { Icon3DCinema, Icon3DRealEstate } from '../../components/panels/Sidebar3DIcons';
import {
  configureWalkthroughShot,
  getPropertySources,
  planPropertyKeyframes,
  planPropertyShots,
  propertyKeyframeVideoInputs,
  PROPERTY_WALKTHROUGH,
  walkthroughScope,
  writePropertyShotPrompt,
} from './propertyFilmDirector';
import WalkthroughShotSettings from './WalkthroughShotSettings';
import RealEstateResults from './RealEstateResults';
import PropertyBanner from './PropertyBanner';
import { collectWorkflowMedia } from './realEstateGallery';
import { stopWorkflowAtCheckpoint, waitForNextPoll } from './realEstateWorkflow';
import './realEstateStudio.css';

const REFS_KEY = 'zerolens.real-estate.references.v1';
const WORKFLOW_KEY = 'zerolens.real-estate.workflow.v1';
const HISTORY_KEY = 'zerolens.real-estate.history.v1';
const LOGO_KEY = 'zerolens.real-estate.logo.v1';
const PORTRAIT_KEY = 'zerolens.real-estate.portrait.v1';
const QUALITY_KEY = 'zerolens.real-estate.video-quality.v1';
const SHOT_CONTROLS_KEY = 'zerolens.real-estate.shot-controls.v1';
const MAX_REFERENCES = 9;
const SIDEBAR_TABS = [
  { id: 'property', label: 'Property', Icon: Icon3DRealEstate },
  { id: 'shots', label: 'Shots', Icon: Icon3DCinema },
];
const SUPPORTED_BRAINS = ['gemini-4-hydrogen', 'gemini-4-carbon', 'gemini-4-neon'];
const IMAGE_MODELS = ['nano-banana-2.1', 'gemini-3.1-flash-image'];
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

const safeReadJson = (key, fallback) => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return value ?? fallback;
  } catch {
    return fallback;
  }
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
  const credits = useAppStore((state) => Number(state.userShorts) || 0);
  const fetchBalance = useAppStore((state) => state.fetchBalance);
  const setShowingAuthModal = useAppStore((state) => state.setShowingAuthModal);
  const showToast = useAppStore((state) => state.showToast);
  const setActiveTab = useAppStore((state) => state.setActiveTab);
  const fileInputRef = useRef(null);
  const presenterInputRef = useRef(null);
  const logoInputRef = useRef(null);
  const settingsScrollRef = useRef(null);
  const runningRef = useRef(null);
  const [references, setReferences] = useState(() => safeReadJson(REFS_KEY, []));
  const [presenterReference, setPresenterReference] = useState(() => safeReadJson(PORTRAIT_KEY, null));
  const [logoReference, setLogoReference] = useState(() => safeReadJson(LOGO_KEY, null));
  const [style, setStyle] = useState('Minimalist Indian');
  const [shotControls, setShotControls] = useState(() => safeReadJson(SHOT_CONTROLS_KEY, {}));
  const [duration, setDuration] = useState(30);
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [brain, setBrain] = useState('gemini-4-hydrogen');
  const [imageModel, setImageModel] = useState(IMAGE_MODELS[0]);
  const [videoEngine, setVideoEngine] = useState(VIVIX_MODEL_ID);
  const [videoQuality, setVideoQuality] = useState(() => {
    const savedQuality = safeReadJson(QUALITY_KEY, VIVIX_RESOLUTION);
    return getVivixVideoQuality(savedQuality)?.resolution || VIVIX_RESOLUTION;
  });
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState('');
  const [workflow, setWorkflow] = useState(() => {
    const saved = safeReadJson(WORKFLOW_KEY, null);
    return saved?.status === 'processing' ? { ...saved, status: 'paused' } : saved;
  });
  const [isPausing, setIsPausing] = useState(false);
  const [history, setHistory] = useState(() => safeReadJson(HISTORY_KEY, []));
  const [sidebarTab, setSidebarTab] = useState('property');
  const [mobilePane, setMobilePane] = useState('settings');

  const isBusy = workflow?.status === 'processing';
  const canContinue = workflow?.status === 'paused' || workflow?.status === 'failed';
  const actionDisabled = isUploading || isPausing || (!isBusy && !canContinue && !references.length);
  const isVivixEngine = isVivixVideoModel(videoEngine);
  const quality = getVivixVideoQuality(videoQuality);
  const videoRate = isVivixEngine ? quality.creditsPerSecond : ENGINE_RATES[videoEngine];
  const filmScope = walkthroughScope(duration);
  const estimate = useMemo(() => {
    const maxClips = Math.max(1, Math.ceil(duration / 5) - 1);
    const videoCost = Math.ceil(videoRate * duration);
    const maxImages = maxClips * 2 + 1;
    const imageCost = imageModel === 'nano-banana-2.1' ? 1.5 : 1;
    const referenceCost = isVivixEngine ? Object.values(shotControls).reduce((sum, control) => (
      sum + (control.mode === 'references' ? vivixReferenceCredits(videoQuality, 1, control.motionReference?.duration) : 0)
    ), 0) : 0;
    return Math.ceil(videoCost + maxImages * imageCost + referenceCost);
  }, [videoRate, duration, imageModel, isVivixEngine, shotControls, videoQuality]);

  const selectQuality = (event) => {
    const resolution = event.target.value;
    setVideoQuality(resolution);
    try { localStorage.setItem(QUALITY_KEY, JSON.stringify(resolution)); } catch { /* keep in memory */ }
  };

  useEffect(() => {
    try { localStorage.setItem(LOGO_KEY, JSON.stringify(logoReference)); } catch { /* keep in memory */ }
  }, [logoReference]);

  useEffect(() => {
    try { localStorage.setItem(PORTRAIT_KEY, JSON.stringify(presenterReference)); } catch { /* keep in memory */ }
  }, [presenterReference]);

  useEffect(() => {
    try { localStorage.setItem(SHOT_CONTROLS_KEY, JSON.stringify(shotControls)); } catch { /* keep in memory */ }
  }, [shotControls]);

  useEffect(() => {
    try {
      const stored = references.map(({ dataUrl, previewUrl, ...reference }) => reference);
      localStorage.setItem(REFS_KEY, JSON.stringify(stored));
    } catch {
      // Remote URLs remain the durable source if local storage is full.
    }
  }, [references]);

  useEffect(() => {
    if (userProfile?.id && userProfile.id !== 'local_admin') void fetchBalance(userProfile.id);
  }, [userProfile?.id, fetchBalance]);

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
      localStorage.setItem(WORKFLOW_KEY, JSON.stringify(snapshot));
    } catch {
      showToast?.('This project is too large to save in this browser. Keep this page open while it renders.', 'info');
    }
    return snapshot;
  }, [showToast]);

  const archiveMedia = (project) => {
    const assets = collectWorkflowMedia(project);
    if (!assets.length) return;
    setHistory((previous) => {
      const record = { id: project.id, url: project.filmUrl, duration: project.duration, createdAt: Date.now(), style: project.style, assets };
      const next = [record, ...previous.filter((item) => item.id !== project.id)].slice(0, 8);
      try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch { /* keep gallery in memory */ }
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
    parts.push({ text: 'Analyze every supplied real estate image against the JSON schema. Use the floor plan for layout, room names, connectivity, and openings. Use photographs for actual finishes, fixtures, and views. Classify each image by zero-based index as floor plan, property photograph, render, or other. For a photo or render, set space to the visible room name (use the plan’s name when supported) or Entrance, Exterior, or an empty string if unclear. List rooms in plausible walking order from the entrance. Record only evidence visible in the supplied references. Keep dimensions as written, and report unknowns in missingInformation.' });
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
      body: JSON.stringify({ model: selectedBrain, parts, responseSchema: schema, userId: userProfile?.id }),
    });
    if (!response.ok) throw new Error(await readApiError(response, 'Property analysis failed.'));
    const payload = await response.json();
    return parseJsonResponse(payload.text || payload.output || payload.result);
  };

  const generatePropertyImage = async ({ name, prompt, refs, imageModel, aspectRatio, savedJob, onJob, signal }) => {
    const fallbackModel = imageModel === IMAGE_MODELS[0] ? IMAGE_MODELS[1] : IMAGE_MODELS[0];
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

    if (isVivix) {
      let jobId = segment.jobId;
      let url;
      if (!jobId) {
        const inputs = segment.mode === 'references' ? {
          referenceImages: [...new Set([firstFrame, segment.endSource?.url].filter(Boolean))],
          motionReference: segment.motionReference?.url,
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
            current.statusLabel = payload.status === 'queued' ? 'Waiting for Vivix' : `Creating scene ${index + 1} of ${current.segments.length}`;
            onSave(current);
          },
        });
        url = result.url;
      }
      current.segments[index] = { ...current.segments[index], url, status: 'completed' };
      onSave(current);
      return url;
    }

    const keyframeInputs = firstFrame ? propertyKeyframeVideoInputs(current.videoEngine, firstFrame, lastFrame) : null;
    const refs = [current.masterReference, ...current.references].filter(Boolean).map((item) => item.url).slice(0, 9);
    const presenterRef = current.presenterReference?.url;
    if (presenterRef) refs.push(presenterRef);
    if (current.videoEngine === 'magi' || current.videoEngine === 'seedance') {
      if (!segment.jobId) {
        const isMagi = current.videoEngine === 'magi';
        const endpoint = isMagi ? '/api/magi2/generate' : '/api/seedance/generate';
        const body = isMagi
          ? { prompt, ...(keyframeInputs || { mode: 'multi_reference', images: refs }), duration: segment.duration, resolution: '1080p', aspect_ratio: current.aspectRatio, generate_audio: true, projectId: current.id, creditReason: 'real_estate_film_generation' }
          : { engine: 'seedance-2.5', model: 'bytedance/seedance-2-5', prompt, ...(keyframeInputs || { reference_image_urls: refs }), duration: segment.duration, aspectRatio: current.aspectRatio, resolution: '720p', generateAudio: true, projectId: current.id, idempotencyKey: `${nodeId}_${current.id}`, creditReason: 'real_estate_film_generation' };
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
          current.statusLabel = payload.queuePosition ? `Waiting in queue, position ${payload.queuePosition}` : 'Creating cinematic scenes';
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
        onStatus: (data) => {
          current.statusLabel = data.message || 'Creating cinematic scenes';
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
        onStatus: (data) => {
          current.statusLabel = data.message || 'Creating cinematic scenes';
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
    if (clipUrls.length === 1 && current.duration >= 15 && !current.logoReference && !isVivixVideoModel(current.videoEngine)) return clipUrls[0];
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
        current.statusLabel = payload.message || 'Editing your video';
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
        commit({ ...current, status: 'processing', phase: 'analysis', statusLabel: 'Analyzing your property' });
        const analysis = await analyzeProperty(current.references, current.brain, signal);
        current = { ...current, analysis, phase: 'analysis-complete', statusLabel: 'Property analyzed' };
        commit(current);
      }

      signal.throwIfAborted();
      if (!current.segments?.length) {
        commit({ ...current, phase: 'storyboard', statusLabel: 'Planning your film' });
        const shots = planPropertyShots(current);
        const segments = shots.map((shot) => ({
          ...shot,
          prompt: writePropertyShotPrompt(shot, current),
        }));
        commit({ ...current, segments });
      }

      signal.throwIfAborted();
      if (current.segments[0]?.kind) {
        const { floorPlan, visuals } = getPropertySources(current.analysis, current.references);
        if (floorPlan && !current.masterReference) {
          commit({ ...current, phase: 'reference', statusLabel: 'Designing your interiors' });
          const masterReference = await renderImage('master', {
            name: 'Furnished property reference',
            prompt: `Create a photorealistic overhead furnished visualization of the first image’s floor plan. Preserve room count, orientation, wall layout, room connectivity, entrance, windows, and openings. Match the actual materials in any supplied property photos. Apply a ${current.style} palette to unpictured areas. Furnish only rooms in the plan. Show no added balconies, exterior views, or dimensions.`,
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
          commit({ ...current, phase: 'reference', statusLabel: `Preparing keyframes (${specs.size - pending.length + 1} of ${specs.size})` });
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

      const clipUrls = [];
      for (let index = 0; index < current.segments.length; index += 1) {
        signal.throwIfAborted();
        const existing = current.segments[index];
        if (existing.url) {
          clipUrls.push(existing.url);
          continue;
        }
        current = { ...current, phase: 'video', statusLabel: `Creating scene ${index + 1} of ${current.segments.length}` };
        commit(current);
        activeShotIndex = index;
        const url = await generateVideoClip(current, index, commit);
        clipUrls.push(url);
      }
      signal.throwIfAborted();
      current = { ...current, phase: 'assembly', statusLabel: 'Editing your video' };
      commit(current);
      const filmUrl = await assembleFilm(current, clipUrls, commit);
      const balanceAfter = userProfile?.id ? await fetchBalance(userProfile.id) : credits;
      const creditsUsed = Number.isFinite(Number(balanceAfter)) && Number.isFinite(Number(current.startingCredits))
        ? Math.max(0, Number(current.startingCredits) - Number(balanceAfter))
        : null;
      const completed = { ...current, status: 'completed', phase: 'complete', statusLabel: 'Your film is ready', filmUrl, creditsUsed, completedAt: Date.now() };
      commit(completed);
      archiveMedia(completed);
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
    if (!workflow || runningRef.current || isUploading) return;
    setMobilePane('preview');
    await activeEstateRun?.done;
    const saved = safeReadJson(WORKFLOW_KEY, null);
    const checkpoint = saved?.id === workflow.id && saved.checkpointAt > (workflow.checkpointAt || 0) ? saved : workflow;
    if (checkpoint.status !== 'completed') void runWorkflow(checkpoint);
    else setWorkflow(checkpoint);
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
    const reuseMaster = sameReferences && workflow.imageModel === imageModel && workflow.style === style;
    const reuseKeyframes = reuseAnalysis && reuseMaster && workflow.template === PROPERTY_WALKTHROUGH
      && workflow.aspectRatio === aspectRatio && workflow.presenterReference?.id === presenterReference?.id
      && (workflow.duration < 15) === (duration < 15);
    const reuseInteriors = reuseKeyframes && workflow.duration === duration && workflow.videoEngine === videoEngine
      && JSON.stringify(workflow.shotControls) === JSON.stringify(shotControls);
    const keyframes = reuseInteriors ? workflow.keyframes : Object.fromEntries(
      Object.entries(workflow?.keyframes || {}).filter(([key]) => ['hook', 'chalk', 'raised', 'property-hook'].includes(key))
    );
    const starting = {
      id: makeId(),
      status: 'processing',
      phase: 'analysis',
      statusLabel: 'Analyzing your property',
      references: references.map(({ id, name, type, url, role }) => ({ id, name, type, url, role })),
      presenterReference: presenterReference ? { id: presenterReference.id, name: presenterReference.name, url: presenterReference.url } : null,
      logoReference,
      template: PROPERTY_WALKTHROUGH,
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

  const regenerateScene = (index) => {
    if (activeEstateRun || !workflow || !workflow.segments?.[index] || workflow.segments[index].still) return;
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
      statusLabel: `Creating scene ${index + 1} of ${segments.length}`,
      error: null,
      filmUrl: null,
      assemblyUrl: null,
      assemblyTaskId: null,
      startingCredits: credits,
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
      <div className="grid shrink-0 grid-cols-2 gap-1 border-b border-white/[0.08] bg-[#07070b] p-2 md:hidden">
        {['settings', 'preview'].map((pane) => (
          <button key={pane} type="button" aria-controls={`estate-${pane}-pane`} aria-pressed={mobilePane === pane} onClick={() => setMobilePane(pane)}
            className="min-h-10 rounded-lg text-xs font-semibold text-white/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] aria-pressed:bg-white/[0.08] aria-pressed:text-[#D5FF40]">
            {pane === 'settings' ? 'Film Settings' : 'Film Preview'}
          </button>
        ))}
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        <aside aria-label="Film Controls" className={cn(
          'flex min-h-0 min-w-0 flex-col overflow-hidden bg-[#07070b] md:order-none md:w-[350px] md:flex-none md:border-r md:border-white/[0.08] lg:w-[370px]',
          mobilePane === 'preview' ? 'order-last shrink-0' : 'flex-1',
        )}>
          <div aria-label="Settings tabs" className={cn('shrink-0 border-b border-white/[0.08] px-3 py-2 md:block', mobilePane === 'preview' && 'hidden')}>
            <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/[0.09] bg-[#0d0e12] p-1">
              {SIDEBAR_TABS.map(({ id, label, Icon }) => (
                <button key={id} type="button" aria-pressed={sidebarTab === id} aria-controls={`estate-${id}-settings`} onClick={() => {
                  setSidebarTab(id);
                  settingsScrollRef.current?.scrollTo({ top: 0 });
                }} className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-transparent px-2 text-xs font-semibold text-white/65 transition-colors hover:bg-white/[0.05] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] aria-pressed:border-[#D5FF40]/25 aria-pressed:bg-[#D5FF40]/10 aria-pressed:text-[#E5FF92] md:min-h-10">
                  <Icon className="size-5" active={sidebarTab === id} />
                  {label}
                </button>
              ))}
            </div>
          </div>
          <section ref={settingsScrollRef} id="estate-settings-pane" aria-label="Film Settings" className={cn(
            'custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 md:block',
            mobilePane === 'preview' && 'hidden',
          )}>
            <div id="estate-property-settings" hidden={sidebarTab !== 'property'} className="space-y-4">
            <PropertyBanner />
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-balance text-sm font-semibold">Property References</h2>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] tabular-nums text-white/55">{references.length}/{MAX_REFERENCES}</span>
                  <button type="button" disabled={isUploading || isBusy} onClick={() => logoInputRef.current?.click()} aria-label={logoReference ? 'Replace company logo' : 'Add company logo'} className="min-h-8 rounded-lg border border-white/10 px-2.5 text-xs text-white/75 hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:opacity-50">
                    {logoReference ? 'Replace Logo' : 'Add Logo'}
                  </button>
                </div>
              </div>
              <input ref={fileInputRef} type="file" accept="image/*,.pdf,application/pdf" multiple className="hidden" aria-label="Property reference files" disabled={isBusy || isUploading || references.length >= MAX_REFERENCES} onChange={(event) => void addFiles(event.target.files)} />
              <input ref={logoInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => void setLogoFile(event.target.files?.[0])} />
              <div
                onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
                onDragLeave={(event) => {
                  if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setIsDragging(false);
                }}
                onDrop={handleDrop}
                className={cn(
                  'rounded-xl border border-dashed bg-black/40 p-2 transition-colors',
                  isDragging ? 'border-[#D5FF40] bg-[#D5FF40]/[0.07]' : 'border-white/20',
                )}
              >
                {references.length ? (
                  <div className="grid grid-cols-3 gap-2">
                  {references.map((reference) => (
                    <div key={reference.id} className="relative aspect-[4/3] overflow-hidden rounded-lg border border-white/10 bg-[#13151A]">
                      <img src={reference.previewUrl || reference.url} alt="" className="size-full object-cover" />
                      <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-black/80 px-1.5 py-1 text-[10px] text-white/85">
                        {reference.type === 'application/pdf' && <FileImage className="size-3 shrink-0" aria-hidden="true" />}
                        <span className="truncate" title={reference.name}>{reference.name}</span>
                      </span>
                      <button type="button" disabled={isBusy || isUploading} aria-label={`Remove ${reference.name}`} onClick={() => removeReference(reference.id)} className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-black/80 text-white/75 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:opacity-50">
                        <X className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                    {references.length < MAX_REFERENCES && (
                      <button type="button" disabled={isBusy || isUploading} onClick={() => fileInputRef.current?.click()}
                        className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-white/20 px-1 text-center text-xs text-white/75 hover:border-[#D5FF40]/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:opacity-50">
                        {isUploading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Plus className="size-4 text-[#D5FF40]" aria-hidden="true" />} Add Files
                      </button>
                    )}
                  </div>
                ) : (
                  <button type="button" disabled={isBusy || isUploading} onClick={() => fileInputRef.current?.click()}
                    className="flex min-h-16 w-full items-center gap-3 rounded-lg px-2 text-left hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:opacity-50">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-[#D5FF40]">
                      {isUploading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
                    </span>
                    <span>
                      <span className="block text-xs font-medium">{isUploading ? 'Uploading References' : 'Drop Files or Browse'}</span>
                      <span className="mt-1 block text-[11px] text-white/60">Floor plan PDF or property photos · Up to {MAX_REFERENCES}</span>
                    </span>
                  </button>
                )}
              </div>
              {logoReference && (
                <div className="mt-2 flex min-w-0 items-center gap-2 text-xs text-white/55">
                  <img src={logoReference.url} alt="" className="size-6 shrink-0 object-contain" />
                  <span className="max-w-36 truncate">{logoReference.name}</span>
                  <button type="button" disabled={isBusy} aria-label="Remove company logo" onClick={() => setLogoReference(null)} className="rounded p-1 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:opacity-50"><X className="size-3.5" /></button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3 text-xs">
              <span className="text-white/60">Film Template</span>
              <span className="font-medium">Floor Plan to Home</span>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-5">
              <label className="block">
                <span className="mb-2 block text-xs font-medium text-white/75">Interior Style</span>
                <select value={style} onChange={(event) => setStyle(event.target.value)} className="real-estate-select">
                  {['Minimalist Indian', 'Modern Luxury', 'Minimalist', 'Contemporary', 'Scandinavian', 'Modern Indian', 'Classic Luxury', 'Preserve Existing Design'].map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <div className="min-w-0">
                <span className="mb-2 block text-xs font-medium text-white/75">Person in Opening · Optional</span>
                <div className="flex items-center gap-1">
                  <button type="button" disabled={isBusy || isUploading} onClick={() => presenterInputRef.current?.click()} className="min-h-10 rounded-lg border border-white/10 px-3 text-xs text-white/75 hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:opacity-50">
                    {presenterReference ? 'Replace Portrait' : 'Upload Portrait'}
                  </button>
                  {presenterReference && (
                    <button type="button" disabled={isBusy || isUploading} aria-label="Remove portrait" onClick={() => setPresenterReference(null)} className="grid size-10 place-items-center rounded-lg text-white/65 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]">
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <input ref={presenterInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => void setPresenterFile(event.target.files?.[0])} />
                {presenterReference && <p className="mt-2 truncate text-xs text-white/55">{presenterReference.name}</p>}
              </div>
            </div>

            <div className="border-t border-white/[0.08] pt-3">
              <button type="button" onClick={() => setAdvancedOpen((open) => !open)} aria-controls="estate-engine-settings" aria-expanded={advancedOpen} className="flex min-h-11 w-full items-center gap-2 rounded-lg text-left text-xs font-medium text-white/75 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]">
                <Settings2 className="size-4 text-[#D5FF40]" aria-hidden="true" />
                <span className="flex-1">Engine Settings</span>
                <ChevronDown className={cn('size-4 transition-transform duration-150', advancedOpen && 'rotate-180')} aria-hidden="true" />
              </button>
              {advancedOpen && (
                <div id="estate-engine-settings" className="mt-2 grid min-w-0 grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-1.5 block text-xs text-white/65">Analysis Model</span>
                    <select value={brain} onChange={(event) => setBrain(event.target.value)} className="real-estate-select">
                      {SUPPORTED_BRAINS.map((model) => <option key={model} value={model}>{model.replace('gemini-4-', 'Gemini 4 ').replace(/^./, (c) => c.toUpperCase())}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs text-white/65">Reference Image Engine</span>
                    <select value={imageModel} onChange={(event) => setImageModel(event.target.value)} className="real-estate-select">
                      <option value="nano-banana-2.1">Nano Banana 2.1</option>
                      <option value="gemini-3.1-flash-image">Gemini 3.1 Flash Image</option>
                    </select>
                  </label>
                  <label className="col-span-2 block">
                    <span className="mb-1.5 block text-xs text-white/65">Video Engine</span>
                    <select value={videoEngine} onChange={(event) => setVideoEngine(event.target.value)} disabled={isBusy} className="real-estate-select">
                      <option value={VIVIX_MODEL_ID}>Vivix W1.2</option>
                      <option value={VIVIX_AUTO_MODEL_ID}>Vivix W1.2 Auto</option>
                      <option value="omni">Omni</option>
                      <option value="magi">Magi</option>
                      <option value="seedance">Seedance</option>
                    </select>
                  </label>
                </div>
              )}
            </div>
            </div>
            <div id="estate-shots-settings" hidden={sidebarTab !== 'shots'}>
            <WalkthroughShotSettings
              controls={shotControls} duration={duration} images={references} isVivixEngine={isVivixEngine}
              quality={videoQuality} disabled={isBusy || isUploading} onChange={updateShotControl} onUploadMotion={uploadMotion}
              onUploadImage={uploadShotImage}
              hasFilm={workflow?.status === 'completed' && workflow.template === PROPERTY_WALKTHROUGH}
            />
            </div>
          </section>
          <footer className="real-estate-action shrink-0 space-y-2 border-t border-white/[0.09] bg-neutral-950 px-2 pt-2">
            <div className={cn("px-1 pb-1 md:block", mobilePane === 'preview' && 'hidden')}>

              <div className={cn('grid gap-2', isVivixEngine ? 'grid-cols-3' : 'grid-cols-2')}>
                <fieldset className="min-w-0" disabled={isBusy}>
                  <legend className="mb-1.5 text-xs font-medium text-white/75">Duration</legend>
                  <DropUpSelect
                    value={duration}
                    onChange={setDuration}
                    options={DURATION_OPTIONS}
                    menuTitle="Duration"
                    ariaLabel={`Film duration, ${duration} seconds`}
                    triggerClassName="min-h-11 gap-1.5 rounded-lg bg-black/20 px-2 py-2 tabular-nums"
                    minMenuWidth={144}
                  />
                </fieldset>
                {isVivixEngine && (
                  <label className="min-w-0">
                    <span className="mb-1.5 block text-xs font-medium text-white/75">Quality</span>
                    <select value={videoQuality} onChange={selectQuality} disabled={isBusy} aria-describedby="estate-quality-details" className="real-estate-select real-estate-output-select">
                      {VIVIX_VIDEO_QUALITIES.map(({ resolution }) => (
                        <option key={resolution} value={resolution}>{resolution}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="min-w-0">
                  <span className="mb-1.5 block text-xs font-medium text-white/75">Aspect Ratio</span>
                  <select disabled={isBusy} value={aspectRatio} onChange={(event) => setAspectRatio(event.target.value)} className="real-estate-select real-estate-output-select">
                    {['9:16', '16:9', '1:1'].map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
              </div>
              <div className="mt-2 flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-white/55">
                <p className="text-pretty">{filmScope}</p>
                {isVivixEngine && (
                  <p id="estate-quality-details" className="text-pretty tabular-nums">{quality.label} · {quality.creditsPerSecond} credits/sec</p>
                )}
              </div>

            </div>
            {error && <p role="alert" className="px-1 text-xs text-rose-300">{error}</p>}
            <p className="px-1 text-[11px] tabular-nums text-white/60">{credits.toLocaleString()} credits available</p>
            <button type="button" onClick={isBusy ? pauseWorkflow : canContinue ? () => void continueWorkflow() : () => void handleGenerate()} disabled={actionDisabled}
              className={cn(
                'flex h-12 w-full items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-bold tracking-tight transition-colors active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:border-white/[0.06] disabled:bg-white/[0.08] disabled:bg-none disabled:text-neutral-500 disabled:shadow-none',
                isBusy ? 'border-white/15 bg-[#17191a] text-white hover:bg-[#222526]'
                  : 'border-[#E3FF88]/65 bg-gradient-to-b from-[#e2ff75] to-[#bce62d] text-black shadow-[0_7px_20px_rgba(200,241,53,0.22)] hover:from-[#efffc2] hover:to-[#d5fa59]',
              )}>
              {isPausing ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : isBusy ? <Pause className="size-4" aria-hidden="true" /> : canContinue ? <Play className="size-4 fill-current" aria-hidden="true" /> : <Sparkles className="size-4 fill-current" aria-hidden="true" />}
              {isPausing ? 'Pausing Pipeline' : isBusy ? 'Pause Pipeline' : canContinue ? 'Continue Film' : 'Generate Film'}
              {!isBusy && !canContinue && <span className="rounded-full bg-black/15 px-2 py-0.5 text-[11px] tabular-nums disabled:text-white/60">~{estimate.toLocaleString()} credits</span>}
            </button>
          </footer>
        </aside>

        <section id="estate-preview-pane" aria-label="Film Preview" className={cn(
          'custom-scrollbar min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-4 md:block lg:p-6',
          mobilePane === 'settings' && 'hidden',
        )}>
          <RealEstateResults
            key={workflow?.id || 'draft'} workflow={workflow} history={history} isPausing={isPausing} uploadsBusy={isUploading}
            onNewFilm={canContinue && !isUploading && references.length > 0 ? () => void handleGenerate() : undefined}
            onRegenerateScene={regenerateScene} onOpenStudio={() => setActiveTab('studio')}
          />
        </section>
      </div>
    </main>
  );
}
