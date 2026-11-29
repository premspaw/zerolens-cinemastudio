import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  RefreshCw,
  ScanSearch,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { getApiUrl } from '../../config/apiConfig';
import { supabase } from '../../lib/supabase';
import { useAppStore } from '../../store';
import {
  consumeFreeVideo,
  hasFreeVideoAvailable,
  resetFreeVideo,
} from '../../utils/freeTierTracker';
import { sanitizeUserErrorMessage } from '../../utils/errorSanitizer';

const DEFAULT_AUTO_PRODUCT = {
  productUrl: '/media/landing/features/photo-studio.jpg',
  productName: 'Radiance Glow Skincare Serum',
  selfieUrl: '/media/landing/features/ugc-ads.jpg',
  selfieName: 'AI UGC Creator',
};

function safeJsonParse(raw) {
  if (!raw || typeof raw !== 'string') return {};
  try {
    return JSON.parse(raw);
  } catch {
    const cleaned = raw
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      const start = cleaned.indexOf('{');
      const end = cleaned.lastIndexOf('}');
      if (start !== -1 && end > start) {
        try {
          return JSON.parse(cleaned.slice(start, end + 1));
        } catch {
          return {};
        }
      }
      return {};
    }
  }
}

async function resolveImageToDataUrl(src, maxDim = 1280) {
  if (!src || typeof src !== 'string') return null;

  // Load image into canvas to normalize format + cap dimensions so API payloads stay fast & reliable
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        let w = img.naturalWidth || img.width || 720;
        let h = img.naturalHeight || img.height || 1280;
        if (w > maxDim || h > maxDim) {
          const scale = maxDim / Math.max(w, h);
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src.startsWith('data:') ? src : null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      } catch {
        resolve(src.startsWith('data:') ? src : null);
      }
    };
    img.onerror = () => resolve(src.startsWith('data:') ? src : null);
    img.src = src;
  });
}

function dataUrlToInlinePart(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return {
    inlineData: {
      mimeType: match[1] || 'image/jpeg',
      data: match[2],
    },
  };
}

async function getAuthHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  try {
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.access_token) {
        headers.Authorization = `Bearer ${data.session.access_token}`;
      }
    }
  } catch {
    // Ignore session lookup errors
  }
  return headers;
}

const PIPELINE_STEPS = [
  { id: 1, label: 'Product Scan', icon: ScanSearch },
  { id: 2, label: '10s Script', icon: Wand2 },
  { id: 3, label: '10s Video', icon: Film },
];

export default function LandingInlineUgcModal({
  open,
  draft,
  userProfile,
  isAdmin = false,
  onClose,
  onOpenStudio,
  onOpenPricing,
}) {
  const [phase, setPhase] = useState('idle'); // idle | scanning | scripting | rendering | done | error | limit
  const [activeStep, setActiveStep] = useState(1);
  const [statusMessage, setStatusMessage] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [productInfo, setProductInfo] = useState(null);
  const [scriptText, setScriptText] = useState('');
  const [visualCue, setVisualCue] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [usedAutoProduct, setUsedAutoProduct] = useState(false);
  const [runNonce, setRunNonce] = useState(0);

  const abortRef = useRef(false);
  const runningKeyRef = useRef('');

  const userId = userProfile?.id || 'local_guest';
  const languageLabel = draft?.language || 'English';
  const aspectRatio =
    draft?.aspectRatio === '16:9' || draft?.aspectRatio === '1:1'
      ? draft.aspectRatio
      : '9:16';

  // Elapsed timer during generation
  useEffect(() => {
    if (phase !== 'scanning' && phase !== 'scripting' && phase !== 'rendering') {
      return undefined;
    }
    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [phase]);

  // Main automated 3-step 10s UGC pipeline
  useEffect(() => {
    if (!open || !draft) return undefined;

    const runKey = `${draft.savedAt || ''}_${draft.productName || ''}_${draft.language || ''}_${draft.prompt || ''}_${runNonce}`;
    if (runningKeyRef.current === runKey) return undefined;
    runningKeyRef.current = runKey;
    abortRef.current = false;

    const executePipeline = async () => {
      const latestProfile = useAppStore.getState().userProfile || userProfile;
      const latestUserId = latestProfile?.id || userId;
      const freeEligible = hasFreeVideoAvailable(latestUserId, latestProfile);
      const isPaidUser =
        latestProfile &&
        String(latestProfile.tier || 'FREE').toUpperCase() !== 'FREE';
      const canRun = isAdmin || freeEligible || isPaidUser;

      setElapsedSec(0);
      setErrorMsg('');
      setVideoUrl('');
      setProductInfo(null);
      setScriptText('');
      setVisualCue('');

      if (!canRun) {
        setPhase('limit');
        setStatusMessage(
          'You have already used your 1 free 10-second UGC sample video.'
        );
        return;
      }

      const headers = await getAuthHeaders();
      let consumedFreeTrial = false;

      try {
        // ─── STEP 1: Auto-choose product (if none uploaded) & Run Product Scan ───
        setPhase('scanning');
        setActiveStep(1);

        const hasUserProduct = Boolean(draft.productDataUrl);
        setUsedAutoProduct(!hasUserProduct);

        const resolvedProductSrc =
          draft.productDataUrl || DEFAULT_AUTO_PRODUCT.productUrl;
        const resolvedProductName =
          draft.productName || DEFAULT_AUTO_PRODUCT.productName;
        const resolvedSelfieSrc =
          draft.selfieDataUrl ||
          (!hasUserProduct ? DEFAULT_AUTO_PRODUCT.selfieUrl : null);
        const resolvedLocationSrc = draft.locationDataUrl || null;

        setStatusMessage(
          hasUserProduct
            ? `Scanning your product image for ${languageLabel} UGC...`
            : `Auto-selecting a product & running Product Scan for ${languageLabel}...`
        );

        const [productDataUrl, selfieDataUrl, locationDataUrl] =
          await Promise.all([
            resolveImageToDataUrl(resolvedProductSrc, 1280),
            resolvedSelfieSrc
              ? resolveImageToDataUrl(resolvedSelfieSrc, 1280)
              : Promise.resolve(null),
            resolvedLocationSrc
              ? resolveImageToDataUrl(resolvedLocationSrc, 1280)
              : Promise.resolve(null),
          ]);

        if (abortRef.current) return;

        let scannedProduct = {
          productName: resolvedProductName,
          description:
            draft.prompt ||
            `A premium ${resolvedProductName} designed for everyday results.`,
          keyBenefits: ['Visible results', 'Easy everyday use', 'Creator-loved quality'],
          targetAudience: 'Everyday shoppers looking for a trusted upgrade',
        };
        let scannedLocationText = '';

        const prodInlinePart = dataUrlToInlinePart(productDataUrl);
        const locInlinePart = dataUrlToInlinePart(locationDataUrl);

        const scanTasks = [];

        if (prodInlinePart) {
          const productPrompt = `You are an expert product analyst and UGC ad strategist. Analyze this product image and return strict JSON with:
- "productName": concise product name
- "description": 2-3 sentence description of appearance, packaging, and use
- "keyBenefits": array of 3-4 short selling points
- "targetAudience": ideal customer in one short phrase`;

          scanTasks.push(
            fetch(getApiUrl('/api/ai/analyze-ugc'), {
              method: 'POST',
              headers,
              body: JSON.stringify({
                parts: [prodInlinePart, { text: productPrompt }],
                model: 'gemini-3.8-flash',
                fastProductScan: true,
                userId: latestUserId,
                generationConfig: {
                  responseMimeType: 'application/json',
                  responseSchema: {
                    type: 'OBJECT',
                    properties: {
                      productName: { type: 'STRING' },
                      description: { type: 'STRING' },
                      keyBenefits: { type: 'ARRAY', items: { type: 'STRING' } },
                      targetAudience: { type: 'STRING' },
                    },
                    required: [
                      'productName',
                      'description',
                      'keyBenefits',
                      'targetAudience',
                    ],
                  },
                },
              }),
            })
              .then(async (res) => {
                if (!res.ok) return null;
                const json = await res.json();
                return json?.text ? safeJsonParse(json.text) : null;
              })
              .catch(() => null)
          );
        } else {
          scanTasks.push(Promise.resolve(null));
        }

        if (locInlinePart) {
          scanTasks.push(
            fetch(getApiUrl('/api/ai/analyze-ugc'), {
              method: 'POST',
              headers,
              body: JSON.stringify({
                parts: [
                  locInlinePart,
                  {
                    text: 'Describe this location for a realistic UGC product ad in 2 concise sentences (setting, lighting, background details). Do not invent brands or people.',
                  },
                ],
                model: 'gemini-3.8-flash',
                userId: latestUserId,
              }),
            })
              .then(async (res) => {
                if (!res.ok) return '';
                const json = await res.json();
                return typeof json?.text === 'string' ? json.text.trim() : '';
              })
              .catch(() => '')
          );
        } else {
          scanTasks.push(Promise.resolve(''));
        }

        const [scanProdRes, scanLocRes] = await Promise.all(scanTasks);
        if (abortRef.current) return;

        if (scanProdRes && scanProdRes.productName) {
          scannedProduct = {
            productName: scanProdRes.productName || resolvedProductName,
            description: scanProdRes.description || scannedProduct.description,
            keyBenefits:
              Array.isArray(scanProdRes.keyBenefits) &&
              scanProdRes.keyBenefits.length > 0
                ? scanProdRes.keyBenefits
                : scannedProduct.keyBenefits,
            targetAudience:
              scanProdRes.targetAudience || scannedProduct.targetAudience,
          };
        }
        if (typeof scanLocRes === 'string' && scanLocRes.trim()) {
          scannedLocationText = scanLocRes.trim();
        }
        setProductInfo(scannedProduct);

        // ─── STEP 2: Generate Strictly 10-Second Script in Selected Language ───
        setPhase('scripting');
        setActiveStep(2);
        setStatusMessage(
          `Writing a punchy 10-second ${languageLabel} UGC script for ${scannedProduct.productName}...`
        );

        const scriptPrompt = `You are a viral short-form UGC ad scriptwriter.
Write ONE complete, natural talking-head UGC ad script strictly timed for 10 SECONDS ONLY (around 20 to 26 spoken words max so it finishes comfortably inside 10 seconds with natural pacing).

PRODUCT: ${scannedProduct.productName}
DETAILS: ${scannedProduct.description}
KEY BENEFITS: ${(scannedProduct.keyBenefits || []).join(', ')}
${scannedLocationText ? `LOCATION: ${scannedLocationText}` : ''}
${draft.prompt ? `CREATOR DIRECTION: ${draft.prompt}` : ''}
SPOKEN LANGUAGE: ${languageLabel} (Write the spoken "dialogue" naturally in ${languageLabel} — conversational, authentic, zero robotic ad clichés.)

Return strict JSON:
{
  "dialogue": "The exact 10-second spoken lines in ${languageLabel} (20-26 words max)",
  "visualDirection": "One concise English visual direction describing a handheld smartphone UGC creator holding and naturally demonstrating ${scannedProduct.productName} in great natural lighting"
}`;

        let generatedDialogue = '';
        let generatedVisual = '';

        try {
          const scriptRes = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
            method: 'POST',
            headers,
            body: JSON.stringify({
              parts: [{ text: scriptPrompt }],
              model: 'gemini-3.8-flash',
              userId: latestUserId,
              generationConfig: {
                responseMimeType: 'application/json',
                responseSchema: {
                  type: 'OBJECT',
                  properties: {
                    dialogue: { type: 'STRING' },
                    visualDirection: { type: 'STRING' },
                  },
                  required: ['dialogue', 'visualDirection'],
                },
              },
            }),
          });
          if (scriptRes.ok) {
            const scriptJson = await scriptRes.json();
            const parsed = safeJsonParse(scriptJson?.text || '');
            generatedDialogue = String(parsed.dialogue || '').trim();
            generatedVisual = String(parsed.visualDirection || '').trim();
          }
        } catch {
          // Fallback below
        }

        if (abortRef.current) return;

        if (!generatedDialogue) {
          generatedDialogue = draft.prompt
            ? draft.prompt.slice(0, 140)
            : `Honestly, ${scannedProduct.productName} completely upgraded my routine — look at the quality right out of the box, you have to try it!`;
        }
        if (!generatedVisual) {
          generatedVisual = `Authentic handheld smartphone UGC shot of a friendly creator holding and showcasing ${scannedProduct.productName}${scannedLocationText ? ` in ${scannedLocationText}` : ' in soft natural daylight'}, speaking directly to camera with genuine enthusiasm.`;
        }

        setScriptText(generatedDialogue);
        setVisualCue(generatedVisual);

        // ─── STEP 3: Produce Complete 10-Second Video ───
        setPhase('rendering');
        setActiveStep(3);
        setStatusMessage(
          freeEligible && !isAdmin
            ? 'Producing your free 10-second UGC video (0₹)...'
            : 'Producing your 10-second UGC video...'
        );

        if (!isAdmin && freeEligible) {
          consumeFreeVideo(latestUserId);
          consumedFreeTrial = true;
        }

        const refImagesList = [
          selfieDataUrl,
          productDataUrl,
          locationDataUrl,
        ].filter(Boolean);
        const primaryImage = selfieDataUrl || productDataUrl || undefined;

        const audioMixDirective =
          'AUDIO MIX: Keep the supplied voice/dialogue continuous, clear, and foregrounded. Add subtle diegetic sound effects only when matched to visible actions; NO MUSIC, score, melody, or beat.';
        const fullMotionPrompt = [
          generatedVisual,
          `The creator speaks directly to camera in ${languageLabel} with natural lip-sync and authentic delivery: "${generatedDialogue}"`,
          `Product details to keep visually accurate: ${scannedProduct.productName} — ${scannedProduct.description}.`,
          scannedLocationText
            ? `Location Setting: ${scannedLocationText}.`
            : '',
          'Animate starting from the first reference image. Maintain strict visual consistency for the product packaging, label, and creator appearance across the entire 10-second shot.',
          audioMixDirective,
        ]
          .filter(Boolean)
          .join(' ')
          .slice(0, 3450);

        const videoResp = await fetch(getApiUrl('/api/omni-i2v'), {
          method: 'POST',
          headers,
          body: JSON.stringify({
            image: primaryImage,
            motionPrompt: fullMotionPrompt,
            duration: 10,
            aspectRatio,
            resolution: '720p',
            model: 'gemini-omni-1.2-flash',
            userId: latestUserId,
            generateAudio: true,
            creditReason:
              freeEligible && !isAdmin ? 'free_trial_sample_video' : 'veo_fast',
            freeTrialSample: Boolean(freeEligible && !isAdmin),
            ref_images: refImagesList,
          }),
        });

        const videoData = await videoResp.json().catch(() => ({}));
        if (abortRef.current) return;

        if (!videoResp.ok || !videoData?.videoUrl) {
          throw new Error(
            videoData?.error ||
              'Could not complete your 10-second video right now. Please try again.'
          );
        }

        setVideoUrl(videoData.videoUrl);
        setPhase('done');
        setActiveStep(3);
        setStatusMessage('Your 10-second UGC video is ready!');

        if (
          latestUserId &&
          latestUserId !== 'local_guest' &&
          latestUserId !== 'anon'
        ) {
          void useAppStore.getState().fetchBalance?.(latestUserId);
          void useAppStore
            .getState()
            .fetchUserProfile?.(latestUserId, { force: true });
        }
      } catch (err) {
        if (consumedFreeTrial) {
          resetFreeVideo(latestUserId);
        }
        if (abortRef.current) return;
        const cleanMsg = sanitizeUserErrorMessage
          ? sanitizeUserErrorMessage(err, 'google-omni')
          : err?.message || 'Something went wrong while generating your video.';
        setErrorMsg(cleanMsg);
        setPhase('error');
      }
    };

    void executePipeline();

    return () => {
      abortRef.current = true;
    };
  }, [open, draft, runNonce, isAdmin, languageLabel, aspectRatio, userId, userProfile]);

  const handleClose = () => {
    abortRef.current = true;
    runningKeyRef.current = '';
    onClose?.();
  };

  const handleRetry = () => {
    runningKeyRef.current = '';
    setRunNonce((n) => n + 1);
  };

  const handleDownload = async () => {
    if (!videoUrl) return;
    try {
      const res = await fetch(videoUrl);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = `zerolens-ugc-10s-${Date.now()}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
    } catch {
      window.open(videoUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const isWorking =
    phase === 'scanning' || phase === 'scripting' || phase === 'rendering';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-3 sm:p-5 backdrop-blur-xl"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            className="relative flex max-h-[92vh] w-full max-w-[560px] flex-col overflow-hidden rounded-3xl border border-white/[0.14] bg-[#0B0D14]/98 text-white shadow-[0_32px_90px_rgba(0,0,0,0.9)]"
          >
            {/* Top accent line */}
            <div
              aria-hidden="true"
              className="pointer-events-none h-[2px] w-full bg-gradient-to-r from-transparent via-[#D5FF40] to-transparent opacity-80"
            />

            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="grid size-8 shrink-0 place-items-center rounded-xl bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/30">
                  <Sparkles className="size-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-[15px] font-bold tracking-tight text-white">
                    {phase === 'done'
                      ? 'Your 10-Second UGC Video is Ready!'
                      : phase === 'limit'
                        ? 'Free Sample Already Used'
                        : 'Creating Your Free 10s UGC Video'}
                  </h3>
                  <p className="truncate text-[11.5px] text-white/55">
                    {languageLabel} · 10s Default · {aspectRatio}
                    {usedAutoProduct ? ' · Auto Product Selected' : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close"
                className="grid size-8 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-white/70 transition hover:bg-white/[0.1] hover:text-white cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4 custom-scrollbar">
              {/* 3-Step Pipeline Tracker */}
              {phase !== 'limit' && (
                <div className="grid grid-cols-3 gap-2">
                  {PIPELINE_STEPS.map((step) => {
                    const Icon = step.icon;
                    const isCompleted =
                      phase === 'done' || activeStep > step.id;
                    const isCurrent = isWorking && activeStep === step.id;
                    return (
                      <div
                        key={step.id}
                        className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-[11.5px] font-semibold transition ${
                          isCompleted
                            ? 'border-[#D5FF40]/40 bg-[#D5FF40]/10 text-[#D5FF40]'
                            : isCurrent
                              ? 'border-white/25 bg-white/[0.08] text-white'
                              : 'border-white/[0.07] bg-white/[0.02] text-white/40'
                        }`}
                      >
                        {isCompleted ? (
                          <Check className="size-3.5 shrink-0" />
                        ) : isCurrent ? (
                          <Loader2 className="size-3.5 shrink-0 animate-spin text-[#D5FF40]" />
                        ) : (
                          <Icon className="size-3.5 shrink-0" />
                        )}
                        <span className="truncate">{step.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Working State */}
              {isWorking && (
                <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-5 text-center space-y-3">
                  <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#D5FF40]/15 border border-[#D5FF40]/30 text-[#D5FF40]">
                    <Loader2 className="size-6 animate-spin" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[14px] font-semibold text-white">
                      {statusMessage}
                    </p>
                    <p className="text-[11.5px] text-white/50">
                      Running automatically right here on your dashboard · {elapsedSec}s elapsed
                    </p>
                  </div>
                </div>
              )}

              {/* Live Product Scan Preview */}
              {productInfo && phase !== 'limit' && (
                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#D5FF40]/90">
                    <span>Product Scan Complete</span>
                    <CheckCircle2 className="size-3.5" />
                  </div>
                  <p className="text-[13px] font-semibold text-white">
                    {productInfo.productName}
                  </p>
                  <p className="text-[12px] leading-relaxed text-white/65 line-clamp-2">
                    {productInfo.description}
                  </p>
                </div>
              )}

              {/* Live 10s Script Preview */}
              {scriptText && phase !== 'limit' && (
                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-sky-300">
                    <span>Auto-Written 10s Script ({languageLabel})</span>
                    <span className="rounded-full bg-sky-400/15 px-2 py-0.5 text-[10px]">
                      10 sec
                    </span>
                  </div>
                  <p className="text-[13px] leading-relaxed text-white/90 italic">
                    “{scriptText}”
                  </p>
                  {visualCue && phase !== 'done' && (
                    <p className="text-[11px] text-white/45 line-clamp-2">
                      Direction: {visualCue}
                    </p>
                  )}
                </div>
              )}

              {/* DONE STATE: Video Player + "Now Express Yourself" Popup Card */}
              {phase === 'done' && videoUrl && (
                <div className="space-y-4">
                  <div className="overflow-hidden rounded-2xl border border-white/[0.14] bg-black shadow-2xl">
                    <video
                      src={videoUrl}
                      controls
                      autoPlay
                      playsInline
                      loop
                      className="mx-auto max-h-[44vh] w-full object-contain bg-black"
                    />
                  </div>

                  {/* Celebratory Next-Step Card */}
                  <div className="rounded-2xl border border-[#D5FF40]/35 bg-gradient-to-br from-[#D5FF40]/15 via-[#D5FF40]/6 to-transparent p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#D5FF40] text-[#08090C]">
                        <Sparkles className="size-4.5" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-[14.5px] font-bold text-white">
                          Awesome! Now you can go and express yourself
                        </h4>
                        <p className="text-[12px] leading-relaxed text-white/75">
                          Your free 10-second UGC sample is done. Ready to take full creative control? Head into the Studio to customize scenes, switch creators, edit scripts, and make longer videos.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          handleClose();
                          onOpenStudio?.();
                        }}
                        className="inline-flex flex-1 min-w-[180px] items-center justify-center gap-2 rounded-xl bg-[#D5FF40] px-4 py-2.5 text-[13px] font-extrabold text-[#08090C] shadow-[0_10px_28px_rgba(213,255,64,0.3)] transition hover:brightness-105 cursor-pointer"
                      >
                        <span>Explore & Express Yourself</span>
                        <ArrowRight className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleDownload}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-[12.5px] font-semibold text-white transition hover:bg-white/[0.12] cursor-pointer"
                      >
                        <Download className="size-4" />
                        <span>Download MP4</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* FREE LIMIT REACHED STATE */}
              {phase === 'limit' && (
                <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-5 text-center space-y-3">
                  <p className="text-[14px] font-semibold text-white">
                    {statusMessage}
                  </p>
                  <p className="text-[12.5px] text-white/70">
                    Now you can jump into the full UGC Studio to create custom videos, or upgrade for Shorts credits.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleClose();
                        onOpenStudio?.();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#D5FF40] px-4 py-2.5 text-[13px] font-extrabold text-[#08090C] transition hover:brightness-105 cursor-pointer"
                    >
                      <span>Open UGC Studio</span>
                      <ArrowRight className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleClose();
                        onOpenPricing?.();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-[12.5px] font-semibold text-white transition hover:bg-white/[0.12] cursor-pointer"
                    >
                      <span>View Plans</span>
                    </button>
                  </div>
                </div>
              )}

              {/* ERROR STATE */}
              {phase === 'error' && (
                <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="size-5 shrink-0 text-rose-400 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-[13.5px] font-semibold text-white">
                        Video generation couldn’t finish
                      </p>
                      <p className="text-[12px] text-rose-200/85">
                        {errorMsg}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleRetry}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#D5FF40] px-4 py-2 text-[12.5px] font-extrabold text-[#08090C] transition hover:brightness-105 cursor-pointer"
                    >
                      <RefreshCw className="size-3.5" />
                      <span>Try Again</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleClose();
                        onOpenStudio?.();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2 text-[12px] font-semibold text-white/90 transition hover:bg-white/[0.12] cursor-pointer"
                    >
                      <span>Open Studio Instead</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
