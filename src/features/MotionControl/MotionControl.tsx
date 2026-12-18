import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles, Upload, Play, Loader2, HelpCircle, AlertCircle,
  Trash2, Settings, Coins, Film, ChevronDown, Video,
  Zap, Info, Check, Image as ImageIcon, ChevronLeft, ChevronRight
} from 'lucide-react';
import { useAppStore } from '../../store';
import { useShorts } from '../../hooks/useShorts';
import { canAccessStudioFeature, FEATURE_MIN_TIER } from '../../config/planTiers';
import { ensureSignedInOrRedirect } from '../../utils/authRedirect';
import { useUGCGallery } from '../UGCStudio/hooks/useUGCGallery';
import { UGCContext } from '../UGCStudio/context/UGCContext';
import GalleryGrid from '../UGCStudio/components/GalleryGrid';
import GalleryExpandModal from '../UGCStudio/components/modals/GalleryExpandModal';
import { getApiUrl } from '../../config/apiConfig';
import {
  buildCinemaVideoRequest,
  HAPPYWAN_RESOLUTIONS,
  HAPPYWAN_STANDARD_VIDEO_MODEL,
  HAPPYWAN_VIDEO_MODEL,
} from '../../config/cinemaVideoEngines';
import { useHappyWanQuote } from '../../components/cinemaStudio/sidepanel/hooks/useHappyWanQuote';
import { HappyWanPriceCard } from '../../components/cinemaStudio/sidepanel/HappyWanPriceCard';
import { MotionTransferLiveStage } from '../MotionTransfer/MotionTransferLiveStage';

/** Customer-safe HappyWan quote shape returned by `POST /api/magi2/quote`. */
type MotionControlHappyWanQuote = {
  credits?: number;
  outputDuration?: number;
  resolution?: string;
  modelLabel?: string;
  referenceSeconds?: number;
  savingsHint?: string;
} | null;

/**
 * `HappyWanPriceCard` is the shared Cinema side-panel card, authored in plain JS — TypeScript
 * therefore infers its props from the default values (all nullable) instead of the real contract.
 * Casting it once here keeps the single source of truth for the card instead of forking a copy.
 */
const HappyWanPriceCardView = HappyWanPriceCard as unknown as React.ComponentType<{
  quote?: MotionControlHappyWanQuote;
  loading?: boolean;
  error?: string | null;
  availableCredits?: number;
  brandLabel?: string;
}>;

const MotionTransferLiveStageView = MotionTransferLiveStage as unknown as React.ComponentType<{
  activeFiveIdx?: number;
  mode?: 'motion' | 'object';
  subjectThumb?: string;
  sourceVideoThumb?: string;
  engineLabel?: string;
  statusText?: string;
}>;

const MOTION_CONTROL_ENGINE_BRAND = 'Happy';

// Helper to convert File to Base64
const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
  });
};

export default function MotionControl() {
  const { userProfile, showToast } = useAppStore();
  const { shorts, isAdmin, refresh: refreshShorts } = useShorts();
  const userId = userProfile?.id || 'local_user';

  useEffect(() => {
    refreshShorts();
  }, [refreshShorts]);

  // Gallery grid hooks
  const {
    gallery,
    setGallery,
    galleryTab,
    setGalleryTab,
    galleryExpandItem,
    setGalleryExpandItem,
    addToGallery
  } = useUGCGallery(userId);

  // Engine & Parameters States
  const [engine, setEngine] = useState<'kling' | 'happywan'>('happywan');
  const [prompt, setPrompt] = useState('');

  // Files States
  const [refImage, setRefImage] = useState<{ file: File; url: string } | null>(null);
  const [motionVideo, setMotionVideo] = useState<{ file: File; url: string; duration?: number } | null>(null);

  // Upload progress/states
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);

  // Kling Parameters
  const [klingMode, setKlingMode] = useState<'std' | 'pro'>('std');
  const [characterOrientation, setCharacterOrientation] = useState<'video' | 'image'>('video');
  const [backgroundSource, setBackgroundSource] = useState<'input_video' | 'input_image'>('input_video');

  // HappyWan Parameters (Tein AI — Prime or Standard, both priced by the backend)
  // Standard is the default: Motion Control is a single cheap video-to-video step, so it opens
  // on the cheapest tier and the user opts into Prime deliberately.
  const [happyWanTier, setHappyWanTier] = useState<'prime' | 'standard'>('standard');
  const [happyWanResolution, setHappyWanResolution] = useState<string>('720p');
  const [duration, setDuration] = useState<number>(5);

  // Resolved HappyWan model id — the tier is what the pricing engine keys on.
  const happyWanModel = happyWanTier === 'standard' ? HAPPYWAN_STANDARD_VIDEO_MODEL : HAPPYWAN_VIDEO_MODEL;

  /**
   * HappyWan pricing is backend-quoted (`POST /api/magi2/quote`): provider rates, the fixed
   * USD→INR rate, the 30% Motion Control margin and the credit conversion live only on the
   * server and are admin-editable. The browser never computes a HappyWan number, so this reuses
   * the Cinema Studio hook instead of inventing a local rate.
   */
  const happyWanPricing = useHappyWanQuote({
    engine: happyWanModel,
    resolution: happyWanResolution,
    duration,
    // The driver clip is a REFERENCE video the provider bills by the second — its real length
    // has to travel with the quote or the preview would understate the charge.
    videos: motionVideo ? [{ url: motionVideo.url, duration: motionVideo.duration || 0 }] : [],
    enabled: engine === 'happywan',
    // Motion Control prices at its own flat margin (`motionControlMarginPct`) rather than the
    // duration tiers, because the clip length — not the user — sets the output duration.
    purpose: 'motion_control',
  } as any) as {
    quote: MotionControlHappyWanQuote;
    loading: boolean;
    error: string | null;
  };
  const {
    quote: happyWanQuote,
    loading: happyWanQuoteLoading,
    error: happyWanQuoteError,
  } = happyWanPricing;

  // Generation & Polling States
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [showParams, setShowParams] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Refs for file inputs & gallery focus
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const galleryPanelRef = useRef<HTMLDivElement>(null);

  // Default fallback Shorts calculation when /api/magi2/quote is unavailable
  const getDefaultHappyWanCredits = () => {
    const rates: Record<string, Record<string, number>> = {
      [HAPPYWAN_STANDARD_VIDEO_MODEL]: { '480p': 0.020, '720p': 0.040, '1080p': 0.080 },
      [HAPPYWAN_VIDEO_MODEL]: { '480p': 0.0272, '720p': 0.056, '1080p': 0.112 },
    };
    const resKey = String(happyWanResolution || '720p').toLowerCase();
    const rateUsd = rates[happyWanModel]?.[resKey] ?? 0.040;
    const refSec = motionVideo?.duration ? Math.ceil(motionVideo.duration) : 0;
    const billableSec = Math.max(1, Math.round(Number(duration) || 5)) + refSec;
    const sellingInr = (billableSec * rateUsd * 95) / (1 - 0.5335);
    return Math.max(1, Math.ceil(sellingInr / 0.8696));
  };

  // Calculate Credit Cost
  const getCreditCost = () => {
    if (engine === 'kling') {
      const rate = klingMode === 'pro' ? 18 : 14;
      const seconds = motionVideo?.duration || 5;
      return Math.ceil(rate * seconds);
    }
    const backendCredits = Number(happyWanQuote?.credits) || 0;
    return backendCredits > 0 ? backendCredits : getDefaultHappyWanCredits();
  };

  // Upload Reference Image handler
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.match('image/jpeg') && !file.type.match('image/png') && !file.type.match('image/jpg')) {
      showToast('Subject image must be in JPEG, JPG or PNG format', 'error');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showToast('Subject image exceeds 10MB limit', 'error');
      return;
    }

    setIsUploadingImage(true);
    try {
      const url = URL.createObjectURL(file);
      setRefImage({ file, url });
      showToast('Subject reference image loaded locally', 'success');
    } catch (err: any) {
      showToast('Failed to read subject image: ' + err.message, 'error');
    } finally {
      setIsUploadingImage(false);
    }
  };

  // Upload Motion Video handler
  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.match('video/mp4') && !file.type.match('video/quicktime') && !file.name.endsWith('.mov')) {
      showToast('Motion video must be in MP4 or QuickTime format', 'error');
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      showToast('Motion video exceeds 100MB limit', 'error');
      return;
    }

    setIsUploadingVideo(true);
    try {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        window.URL.revokeObjectURL(video.src);
        if (!Number.isFinite(video.duration) || video.duration < 3 || video.duration > 45) {
          showToast('Motion video must be between 3 and 45 seconds', 'error');
          setIsUploadingVideo(false);
          return;
        }
        const url = URL.createObjectURL(file);
        setMotionVideo({ file, url, duration: video.duration });
        // The output length follows the motion clip, so the quote (and the charge, which bills
        // output + driver seconds) scales with the video the user actually uploaded.
        setDuration(Math.round(video.duration));
        showToast('Motion reference video loaded locally', 'success');
        setIsUploadingVideo(false);
      };
      video.src = URL.createObjectURL(file);
    } catch (err: any) {
      showToast('Failed to parse motion video: ' + err.message, 'error');
      setIsUploadingVideo(false);
    }
  };

  // Helper to upload base64 file to storage
  const uploadToStorage = async (file: File, type: 'image' | 'video') => {
    const base64 = await fileToBase64(file);
    const res = await fetch(getApiUrl('/api/upload-asset'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: base64,
        type,
        userId,
        folder: 'uploads' // Excluded from main gallery
      })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'File upload failed');
    }
    const data = await res.json();
    return data.url;
  };

  // Trigger Generation
  const handleGenerate = async () => {
    if (!ensureSignedInOrRedirect({ userProfile, isAdmin, returnTab: 'motion-control' })) {
      return;
    }
    if (!canAccessStudioFeature('motion_control', userProfile, isAdmin)) {
      const rule = FEATURE_MIN_TIER.motion_control;
      showToast(`${rule.label} is unlocked on ${rule.planName} (${rule.priceInr} / ${rule.priceUsd}) and above.`, 'error');
      useAppStore.getState().setActiveTab('pricing');
      return;
    }
    if (!refImage) {
      showToast('Please upload a subject reference image first', 'error');
      return;
    }
    if (!motionVideo) {
      showToast('Please upload a motion reference video first', 'error');
      return;
    }

    const cost = getCreditCost();
    if (!isAdmin && shorts < cost) {
      showToast(`Insufficient Credits: You need ${cost} Coins, but only have ${shorts}.`, 'error');
      useAppStore.getState().setActiveTab('pricing');
      return;
    }

    setIsGenerating(true);
    setStatusMsg('Uploading subject image to cloud storage...');
    // Shift directly to the gallery so the user immediately sees the live 2D motion-transfer stage.
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
    setTimeout(() => {
      try {
        galleryPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch {
        // Ignore scrollIntoView errors
      }
    }, 50);

    let tempId = 'mc_' + Date.now();
    let imgPublicUrl = '';
    let vidPublicUrl = '';

    try {
      // 1. Upload assets to GCS
      imgPublicUrl = await uploadToStorage(refImage.file, 'image');
      setStatusMsg('Uploading motion video to cloud storage...');
      vidPublicUrl = await uploadToStorage(motionVideo.file, 'video');

      // 2. Add placeholder in gallery
      const tempItem = {
        id: tempId,
        type: 'video' as const,
        url: '',
        loading: true,
        prompt: prompt || 'Motion Control Video',
        createdAt: Date.now()
      };
      setGallery(prev => [tempItem, ...prev]);
      refreshShorts();

      // 3. Initiate job
      if (engine === 'kling') {
        setStatusMsg('Creating task on Kling Engine...');
        const resp = await fetch(getApiUrl('/api/kling/motion-control'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt,
            input_url: imgPublicUrl,
            video_url: vidPublicUrl,
            mode: klingMode,
            character_orientation: characterOrientation,
            background_source: backgroundSource,
            duration: motionVideo?.duration || 5,
            creditCost: cost,
            userId
          })
        });

        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Failed to start Kling task');

        pollTask(data.requestId, 'kling', tempId);
      } else {
        setStatusMsg(`Creating task on ${MOTION_CONTROL_ENGINE_BRAND}...`);
        // HappyWan bills the charge from its own pricing engine, so the request is built by the
        // shared Cinema builder (same body the Cinema Studio sends) instead of a hand-rolled one.
        const defaultPrompt =
          'Completely replace the person in @Video1 with the EXACT person from @Image1 — use the complete person from @Image1 including their exact face, facial features, eyes, nose, lips, jawline, skin tone, hairstyle, body build, and full costume/outfit. Do NOT keep or blend the original actor\'s face or head from @Video1. Use @Video1 strictly for body motion, gestures, head movement, camera motion, framing, and timing, keeping lighting, shadows, and background continuity natural throughout.';
        const { path, body } = buildCinemaVideoRequest(happyWanModel, [defaultPrompt, prompt.trim()].filter(Boolean).join(' '), {
          sceneId: tempId,
          duration,
          resolution: happyWanResolution,
          aspectRatio: '16:9',
          generateAudio: false,
          projectId: 'default',
          images: [imgPublicUrl],
          videos: [vidPublicUrl],
          inputVideoDuration: motionVideo?.duration || 0,
        } as any);

        const resp = await fetch(getApiUrl(path), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...body,
            purpose: 'motion_control',
            userId,
            creditCost: cost,
            creditReason: 'happywan_motion_control'
          })
        });

        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || `Failed to start ${MOTION_CONTROL_ENGINE_BRAND} task`);

        const immediateUrl = data.url || data.videoUrl;
        if (immediateUrl) {
          const finishedItem = {
            id: Date.now().toString(),
            type: 'video' as const,
            url: immediateUrl,
            prompt: prompt || 'Motion Control Output',
            createdAt: Date.now()
          };
          setGallery(prev => prev.some(item => item.id === tempId)
            ? prev.map(item => item.id === tempId ? finishedItem : item)
            : [finishedItem, ...prev]);
          showToast(`${MOTION_CONTROL_ENGINE_BRAND} Motion Transfer Completed!`, 'success');
          setIsGenerating(false);
          setStatusMsg('');
          refreshShorts();
        } else {
          pollTask(data.jobId || data.requestId || data.taskId, 'happywan', tempId);
        }
      }
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Generation failed', 'error');
      // Remove temporary placeholder
      setGallery(prev => prev.filter(item => item.id !== tempId));
      setIsGenerating(false);
      setStatusMsg('');
      refreshShorts();
    }
  };

  // Poll Task Status
  const pollTask = async (taskId: string, type: 'kling' | 'happywan', tempId: string) => {
    const maxAttempts = 250;
    const intervalMs = 6000;
    let attempt = 0;
    let notFoundCount = 0;
    const engineLabel = type === 'kling'
      ? 'Kling 3.0'
      : `${MOTION_CONTROL_ENGINE_BRAND} ${happyWanTier === 'standard' ? 'Standard' : 'Prime'}`;

    const interval = setInterval(async () => {
      attempt++;
      const elapsed = attempt * 6;
      setStatusMsg(`Rendering video... (${elapsed}s)`);

      try {
        // HappyWan runs through the shared MAGI-2 job tracker; the status route is owner-scoped
        // and resolves the provider job internally, so only the job id travels here.
        const url = type === 'kling'
          ? `/api/kling/status/${taskId}?userId=${userId}&aspectRatio=16:9`
          : `/api/magi2/status/${encodeURIComponent(taskId)}`;

        const res = await fetch(getApiUrl(url));
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            clearInterval(interval);
            showToast('Session expired while checking render status — please sign in again.', 'error');
            setIsGenerating(false);
            setStatusMsg('');
            return;
          }
          if (res.status === 404) {
            notFoundCount++;
            if (notFoundCount >= 3) {
              clearInterval(interval);
              showToast(`${engineLabel} job status expired — check your gallery.`, 'info');
              setIsGenerating(false);
              setStatusMsg('');
              refreshShorts();
            }
          }
          return; // network retry
        }
        notFoundCount = 0;
        const data = await res.json();
        const status = String(data.status || '').toLowerCase();
        const mediaUrl = data.url || data.videoUrl;

        if (mediaUrl && (!status || status === 'completed' || status === 'succeeded' || status === 'done' || status === 'finished' || status === 'success')) {
          clearInterval(interval);

          const finishedItem = {
            id: Date.now().toString(),
            type: 'video' as const,
            url: mediaUrl,
            prompt: prompt || 'Motion Control Output',
            createdAt: Date.now()
          };

          setGallery(prev => {
            if (prev.some(item => item.id === tempId)) {
              return prev.map(item => item.id === tempId ? finishedItem : item);
            }
            return [finishedItem, ...prev];
          });

          showToast(`${engineLabel} Motion Transfer Completed!`, 'success');
          setIsGenerating(false);
          setStatusMsg('');
          refreshShorts();
        } else if (status === 'failed' || status === 'error' || status === 'cancelled' || status === 'canceled') {
          clearInterval(interval);
          showToast(`${engineLabel} generation error: ${data.error || 'Generation failed'}`, 'error');
          setIsGenerating(false);
          setStatusMsg('');
          refreshShorts();
        }
      } catch (err: any) {
        console.warn(`[MotionControl] Transient poll check:`, err?.message);
      }

      if (attempt >= maxAttempts) {
        clearInterval(interval);
        showToast(`${engineLabel} still rendering on cloud. It will save to your gallery automatically.`, 'info');
        setIsGenerating(false);
        setStatusMsg('');
        refreshShorts();
      }
    }, intervalMs);
  };

  // Price shown on the Generate button (uses backend quote when available, or default fallback).
  const quotedCost = getCreditCost();
  const happyWanQuotePending = false;
  const displayHappyWanQuote: MotionControlHappyWanQuote = happyWanQuote || {
    credits: quotedCost,
    modelLabel: `${MOTION_CONTROL_ENGINE_BRAND} ${happyWanTier === 'standard' ? 'Standard' : 'Prime'}`,
    outputDuration: Math.max(1, Math.round(Number(duration) || 5)),
    resolution: String(happyWanResolution || '720p').toLowerCase(),
    referenceSeconds: motionVideo?.duration ? Math.ceil(motionVideo.duration) : 0,
  };

  return (
    <UGCContext.Provider value={{
      gallery,
      galleryTab,
      setGalleryTab,
      setGalleryExpandItem,
      galleryExpandItem,
      isGeneratingVideo: isGenerating,
      videoProgressMsg: statusMsg,
      isGeneratingImage: false,
      imageProgressMsg: '',
      thIsGeneratingImg: false,
      isGeneratingMontageImg: false,
      montageImgProgressMsg: '',
      isRegeneratingImage: false,
      setInpaintImg: () => {},
      splitScenes: [],
      setSplitScenes: () => {},
      activeSplitTab: 0,
      attachedRefImage: null,
      setAttachedRefImage: () => {},
      showToast
    } as any}>
      <div className="h-full flex flex-col bg-[#050507] text-white overflow-hidden relative font-sans">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-neutral-950 px-5 py-4">
          <div>
            <h1 className="text-xl font-semibold text-neutral-100">Motion Control</h1>
            <p className="mt-1 text-sm text-neutral-400">Animate a photo with the movement from a video.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex rounded-xl border border-white/10 bg-neutral-900 p-1" role="group" aria-label="Generation model">
              {(['standard', 'prime'] as const).map(tier => (
                <button key={tier} type="button" disabled={isGenerating}
                  aria-pressed={happyWanTier === tier}
                  onClick={() => { setEngine('happywan'); setHappyWanTier(tier); }}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${happyWanTier === tier
                    ? 'bg-[#c8f135] text-black' : 'text-neutral-300 hover:bg-neutral-800'}`}>
                  {tier === 'standard' ? 'Happy Standard' : 'Happy Prime'}
                </button>
              ))}
            </div>

            {/* Shorts tracker */}
            <div className="flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/10 rounded-xl">
              <Coins className="w-4 h-4 text-amber-400" />
              <div className="flex items-center gap-1">
                <span className="text-[12px] font-black text-white">{shorts}</span>
                <span className="text-[8px] text-white/30 font-medium">SHORTS</span>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Content */}
        <div className="flex-1 flex overflow-hidden relative">

          {/* Left panel wrapper with drawer toggle */}
          <div className="relative flex shrink-0 h-full z-[45]">
            <motion.div
              animate={{ width: isSidebarOpen ? 'min(380px, 100vw)' : '0px', opacity: isSidebarOpen ? 1 : 0 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              className="h-full border-r border-white/5 bg-neutral-900 flex flex-col overflow-hidden"
            >
              {/* Scrollable inputs panel */}
              <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6 w-[380px] max-w-[100vw] shrink-0">
                {/* Subject Image Input Zone */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-[#c8f135]" /> Subject photo
                    </label>
                    {refImage && (
                      <button
                        onClick={() => setRefImage(null)}
                        className="text-xs font-bold text-red-400 hover:text-red-300 flex items-center gap-1 uppercase tracking-wider"
                      >
                        <Trash2 size={10} /> Clear
                      </button>
                    )}
                  </div>

                  {!refImage ? (
                    <div
                      onClick={() => imageInputRef.current?.click()}
                      className="group relative flex flex-col items-center justify-center border border-dashed border-white/10 hover:border-lime-400/60 bg-white/[0.01] hover:bg-white/[0.03] rounded-2xl p-6 cursor-pointer transition-colors duration-300 min-h-[120px]"
                    >
                      <input
                        type="file"
                        ref={imageInputRef}
                        onChange={handleImageUpload}
                        accept="image/jpeg,image/png,image/jpg"
                        className="hidden"
                      />
                      {isUploadingImage ? (
                        <Loader2 className="w-6 h-6 text-[#c8f135] animate-spin" />
                      ) : (
                        <Upload className="w-6 h-6 text-white/20 group-hover:text-[#c8f135] transition-colors" />
                      )}
                      <span className="text-xs font-bold text-neutral-400 uppercase tracking-widest mt-3 group-hover:text-neutral-300 transition-colors">
                        Upload Subject Image
                      </span>
                      <span className="text-[8px] text-white/20 font-medium mt-1 text-center max-w-[240px]">
                        JPEG, PNG or JPG (Max 10MB). Best with clear head, shoulders and torso.
                      </span>
                    </div>
                  ) : (
                    <div className="relative rounded-2xl overflow-hidden border border-white/10 group aspect-video bg-black flex items-center justify-center">
                      <img src={refImage.url} alt="Subject Reference" className="w-full h-full object-contain" />
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button
                          onClick={() => imageInputRef.current?.click()}
                          className="px-4 py-2 rounded-xl bg-white text-black text-xs font-semibold hover:scale-105 transition-colors shadow-lg"
                        >
                          Change Image
                        </button>
                        <input
                          type="file"
                          ref={imageInputRef}
                          onChange={handleImageUpload}
                          accept="image/jpeg,image/png,image/jpg"
                          className="hidden"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Motion Video Input Zone */}
                <div className="space-y-2">
                  {!motionVideo && (
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
                        <Film className="w-3.5 h-3.5 text-[#c8f135]" /> Motion Pattern Video
                      </label>
                    </div>
                  )}

                  {!motionVideo ? (
                    <div
                      onClick={() => videoInputRef.current?.click()}
                      className="group relative flex flex-col items-center justify-center border border-dashed border-white/10 hover:border-lime-400/60 bg-white/[0.01] hover:bg-white/[0.03] rounded-2xl p-6 cursor-pointer transition-colors duration-300 min-h-[120px]"
                    >
                      <input
                        type="file"
                        ref={videoInputRef}
                        onChange={handleVideoUpload}
                        accept="video/mp4,video/quicktime,video/x-matroska"
                        className="hidden"
                      />
                      {isUploadingVideo ? (
                        <Loader2 className="w-6 h-6 text-[#c8f135] animate-spin" />
                      ) : (
                        <Upload className="w-6 h-6 text-white/20 group-hover:text-[#c8f135] transition-colors" />
                      )}
                      <span className="text-xs font-bold text-neutral-400 uppercase tracking-widest mt-3 group-hover:text-neutral-300 transition-colors">
                        Upload Motion Video
                      </span>
                      <span className="text-[8px] text-white/20 font-medium mt-1 text-center max-w-[240px]">
                        MP4 or MOV, 3 to 45 seconds, up to 100 MB
                      </span>
                    </div>
                  ) : (
                    <div className="relative rounded-2xl overflow-hidden border border-white/10 group aspect-video bg-black flex items-center justify-center">
                      <video
                        src={motionVideo.url}
                        className="w-full h-full object-contain"
                        controls
                        playsInline
                        preload="metadata"
                      />
                      <button
                        type="button"
                        onClick={() => setMotionVideo(null)}
                        aria-label="Remove Motion Video"
                        className="absolute top-3 left-3 z-10 p-1.5 rounded-lg bg-black/60 hover:bg-red-500/80 border border-white/10 backdrop-blur-md text-red-400 hover:text-white transition-colors"
                      >
                        <Trash2 size={12} />
                      </button>
                      <div className="absolute top-3 right-3 bg-black/60 border border-white/10 backdrop-blur-md px-2 py-1 rounded-lg text-[8px] font-mono text-white/80">
                        {motionVideo.duration ? `${motionVideo.duration.toFixed(1)}s` : 'Video Loaded'}
                      </div>
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                        <button
                          onClick={() => videoInputRef.current?.click()}
                          className="px-4 py-2 rounded-xl bg-white text-black text-xs font-semibold hover:scale-105 transition-colors shadow-lg pointer-events-auto"
                        >
                          Change Video
                        </button>
                        <input
                          type="file"
                          ref={videoInputRef}
                          onChange={handleVideoUpload}
                          accept="video/mp4,video/quicktime"
                          className="hidden"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Prompt Guidance Input */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-neutral-300">
                    Additional instructions (optional)
                  </label>
                  <textarea
                    value={prompt}
                    onChange={e => setPrompt(e.target.value)}
                    placeholder="Keep the red jacket and use warm evening light."
                    className="w-full h-20 bg-white/[0.02] border border-white/10 rounded-2xl p-4 text-xs text-white/90 placeholder-white/20 focus:outline-none focus:border-lime-400/60 transition-colors resize-none leading-relaxed"
                  />
                </div>

                {/* Advanced Parameter Toggle */}
                <div className="border-t border-white/5 pt-4">
                  <button
                    onClick={() => setShowParams(!showParams)}
                    className="flex items-center justify-between w-full text-xs font-semibold text-neutral-300 hover:text-white transition-colors"
                  >
                    <span className="flex items-center gap-1.5"><Settings size={12} /> Video settings</span>
                    <ChevronDown size={12} className={`transition-transform duration-200 ${showParams ? 'rotate-180' : ''}`} />
                  </button>

                  {showParams && (
                    <div className="mt-4 p-4 rounded-2xl bg-white/[0.01] border border-white/5 space-y-4">
                      {engine === 'kling' ? (
                        <>
                          {/* Kling Quality Mode */}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Video Quality Mode</label>
                              <span title="std is faster, pro is higher fidelity">
                                <HelpCircle size={10} className="text-white/20" />
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                onClick={() => setKlingMode('std')}
                                className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                                  klingMode === 'std'
                                    ? 'bg-orange-500/10 border-orange-500/50 text-[#c8f135]'
                                    : 'border-white/5 bg-transparent text-neutral-400 hover:text-white'
                                }`}
                              >
                                Standard (720p)
                              </button>
                              <button
                                onClick={() => setKlingMode('pro')}
                                className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                                  klingMode === 'pro'
                                    ? 'bg-orange-500/10 border-orange-500/50 text-[#c8f135]'
                                    : 'border-white/5 bg-transparent text-neutral-400 hover:text-white'
                                }`}
                              >
                                Professional (1080p)
                              </button>
                            </div>
                          </div>

                          {/* Character Orientation Reference */}
                          <div className="space-y-2">
                            <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Character Orientation Reference</label>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                onClick={() => setCharacterOrientation('video')}
                                className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                                  characterOrientation === 'video'
                                    ? 'bg-orange-500/10 border-orange-500/50 text-[#c8f135]'
                                    : 'border-white/5 bg-transparent text-neutral-400 hover:text-white'
                                }`}
                              >
                                Video (Recommended)
                              </button>
                              <button
                                onClick={() => setCharacterOrientation('image')}
                                className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                                  characterOrientation === 'image'
                                    ? 'bg-orange-500/10 border-orange-500/50 text-[#c8f135]'
                                    : 'border-white/5 bg-transparent text-neutral-400 hover:text-white'
                                }`}
                              >
                                Image
                              </button>
                            </div>
                          </div>

                          {/* Background Source */}
                          <div className="space-y-2">
                            <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Background Source</label>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                onClick={() => setBackgroundSource('input_video')}
                                className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                                  backgroundSource === 'input_video'
                                    ? 'bg-orange-500/10 border-orange-500/50 text-[#c8f135]'
                                    : 'border-white/5 bg-transparent text-neutral-400 hover:text-white'
                                }`}
                              >
                                Video Background
                              </button>
                              <button
                                onClick={() => setBackgroundSource('input_image')}
                                className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                                  backgroundSource === 'input_image'
                                    ? 'bg-orange-500/10 border-orange-500/50 text-[#c8f135]'
                                    : 'border-white/5 bg-transparent text-neutral-400 hover:text-white'
                                }`}
                              >
                                Image Background
                              </button>
                            </div>
                          </div>
                        </>
                      ) : (
                        <>
                          {/* HappyWan Resolution */}
                          <div className="space-y-2">
                            <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Resolution</label>
                            <div className="grid grid-cols-3 gap-2">
                              {HAPPYWAN_RESOLUTIONS.map((res) => (
                                <button
                                  key={res}
                                  onClick={() => setHappyWanResolution(res)}
                                  className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                                    happyWanResolution === res
                                      ? 'bg-[#c8f135]/10 border-[#c8f135]/50 text-[#c8f135]'
                                      : 'border-white/5 bg-transparent text-neutral-400 hover:text-white'
                                  }`}
                                >
                                  {res}
                                </button>
                              ))}
                            </div>
                          </div>

                          <p className="text-sm text-neutral-300" aria-live="polite">
                            {motionVideo ? `One ${duration}s video` : 'Output length follows your clip.'}
                          </p>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Generate Action Button */}
              <div className="pt-2 p-6 shrink-0">
                {engine === 'happywan' && (
                  <div className="pb-3">
                    <HappyWanPriceCardView
                      quote={displayHappyWanQuote}
                      loading={happyWanQuoteLoading && !happyWanQuote}
                      error={null}
                      availableCredits={shorts}
                      brandLabel={MOTION_CONTROL_ENGINE_BRAND}
                    />
                  </div>
                )}
                <button data-zl-action="generate"
                  onClick={handleGenerate}
                  disabled={isGenerating || isUploadingImage || isUploadingVideo || happyWanQuotePending}
                  className={`w-full py-4 rounded-2xl text-[11px] font-black uppercase tracking-[0.2em] transition-colors flex items-center justify-center gap-2 border shadow-lg ${
                    isGenerating
                      ? 'bg-white/5 border-white/10 text-neutral-400'
                      : engine === 'kling'
                        ? 'bg-gradient-to-r from-orange-500 via-amber-500 to-orange-500 hover:from-orange-400 hover:to-orange-500 text-black border-orange-400/20 shadow-[0_4px_25px_rgba(249,115,22,0.25)] hover:shadow-[0_4px_30px_rgba(249,115,22,0.4)] hover:scale-[1.01] active:scale-[0.99]'
                        : 'bg-gradient-to-r from-[#c8f135] via-[#d4f545] to-[#a8d31a] hover:from-[#d4f545] hover:to-[#c8f135] text-black border-[#c8f135]/20 shadow-[0_4px_25px_rgba(200,241,53,0.25)] hover:shadow-[0_4px_30px_rgba(200,241,53,0.4)] hover:scale-[1.01] active:scale-[0.99]'
                  }`}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>{statusMsg || 'Generating Video...'}</span>
                    </>
                  ) : (
                    <>
                      <span>Generate Video</span>
                      <span className="opacity-40 font-mono text-xs ml-1">
                        ({engine === 'happywan' && !quotedCost ? '…' : quotedCost} SHORTS)
                      </span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>

            {/* Drawer toggle button */}
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className={`absolute -right-5 md:-right-3 top-1/2 -translate-y-1/2 z-30 w-10 h-16 md:w-6 md:h-12 flex items-center justify-center rounded-r-xl transition-colors shadow-lg
                ${isSidebarOpen
                  ? engine === 'kling'
                    ? 'bg-[#111113] border border-orange-500/20 text-[#c8f135] hover:text-orange-300 hover:border-orange-500/60 hover:bg-orange-500/5 shadow-[0_0_8px_rgba(249,115,22,0.1)]'
                    : 'bg-[#111113] border border-[#c8f135]/20 text-[#c8f135]/60 hover:text-[#c8f135] hover:border-[#c8f135]/60 hover:bg-[#c8f135]/5 shadow-[0_0_8px_rgba(200,241,53,0.1)]'
                  : engine === 'kling'
                    ? 'bg-orange-500 border border-orange-500 text-black hover:bg-orange-400 shadow-[0_0_12px_rgba(249,115,22,0.7)] animate-pulse'
                    : 'bg-[#c8f135] border border-[#c8f135] text-black hover:bg-[#d4f545] shadow-[0_0_12px_rgba(200,241,53,0.7)] animate-pulse'
                }`}
              title={isSidebarOpen ? 'Hide parameters' : 'Show parameters'}
            >
              {isSidebarOpen ? (
                <ChevronLeft className="w-5 h-5 md:w-3 md:h-3" />
              ) : (
                <ChevronRight className="w-5 h-5 md:w-3 md:h-3" />
              )}
            </button>
          </div>

          {/* Right panel: Creation Gallery */}
          <div ref={galleryPanelRef} className="flex-1 bg-black/40 flex flex-col overflow-y-auto pl-6 pb-6 pt-4 pr-6 gap-4">
            {isGenerating && (
              <MotionTransferLiveStageView
                activeFiveIdx={
                  /uploading subject/i.test(statusMsg)
                    ? 0
                    : /uploading motion/i.test(statusMsg)
                      ? 1
                      : /creating task/i.test(statusMsg)
                        ? 2
                        : 3
                }
                mode="motion"
                subjectThumb={refImage?.url || ''}
                sourceVideoThumb={motionVideo?.url || ''}
                engineLabel={
                  engine === 'kling'
                    ? 'Kling 3.0'
                    : `${MOTION_CONTROL_ENGINE_BRAND} ${happyWanTier === 'standard' ? 'Standard' : 'Prime'}`
                }
                statusText={statusMsg || 'Motion transfer in progress — this usually takes 2–4 minutes.'}
              />
            )}
            <div className="flex-1 min-h-0">
              <GalleryGrid motionVideoActions />
            </div>
          </div>

        </div>

        {/* Gallery Expand Modal */}
        <GalleryExpandModal motionVideoActions />
      </div>
    </UGCContext.Provider>
  );
}
