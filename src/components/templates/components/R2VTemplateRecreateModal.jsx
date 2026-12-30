import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Upload,
  FolderOpen,
  Loader2,
  Download,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Wand2,
  Volume2,
  VolumeX,
  User,
  LayoutGrid,
} from 'lucide-react';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { supabase } from '../../../lib/supabase';
import { useAppStore } from '../../../store';
import { filmCredits } from '../../../config/vivixVideo';
import { getOmniFlashQuote } from '../../../config/omniFlash';
import { compressImageFileToDataUrl } from '../templatesConstants';
import { cn } from '../../../lib/utils';
import { saveMediaToGallery } from '../../../features/ZeroEdits/utils/mobileGallerySave';
import { ensureSignedInOrRedirect, redirectToAuthForGeneration } from '../../../utils/authRedirect';
import { openRazorpayCheckout } from '../../../utils/paymentCheckout';

function estimateLocalCinemaShorts(engine, durationSec, resolution, includeCharacterSheet = false) {
  const dur = Math.max(5, Math.min(45, Math.round(Number(durationSec) || 10)));
  const rawRes = String(resolution || '720p').toLowerCase();
  const tier = rawRes === '320p' || rawRes === '360p' ? '320p' : rawRes === 'best' || rawRes === '1080p' ? 'best' : '720p';
  if (tier === '320p') {
    // 320p (Omni Flash 1.2 360p): strictly 0.7 Coins per second (10s = 7 Coins)
    return Math.max(1, Math.ceil(Math.min(10, Math.max(5, dur)) * 0.7));
  }
  const sheetExtra = includeCharacterSheet ? 3 : 0;
  if (tier === 'best') {
    // HappyWan Prime (Best Quality, 1080p output-only)
    const perSecUsd = 0.112;
    const margin = dur <= 10 ? 0.4 : dur <= 20 ? 0.35 : 0.3;
    const sellingInr = (dur * perSecUsd * 95) / (1 - margin);
    return Math.max(10, Math.ceil(sellingInr / 0.8696)) + sheetExtra;
  }
  if (engine === 'omni_flash_1_2') {
    const q = getOmniFlashQuote({
      resolution: '720p',
      duration: Math.min(15, dur),
      aspectRatio: '9:16',
    });
    return Number(q?.credits || 40) + sheetExtra;
  }
  if (engine === 'vivix_film') {
    // Exact Cinema Studio MAYA Film pricing (1 or 2 reference images, 0 motion video)
    return filmCredits('720p', Math.min(15, dur), includeCharacterSheet ? 2 : 1, 0, 0) + sheetExtra;
  }
  // Exact Cinema Studio HappyWan Standard output-only formula (referenceVideoSeconds = 0, 720p)
  const perSecUsd = engine === 'happywan_prime' ? 0.056 : 0.04;
  const margin = dur <= 10 ? 0.4 : dur <= 20 ? 0.35 : 0.3;
  const sellingInr = (dur * perSecUsd * 95) / (1 - margin);
  return Math.max(10, Math.ceil(sellingInr / 0.8696)) + sheetExtra;
}

function parseTemplateDurationSeconds(durationStr) {
  const num = parseFloat(String(durationStr || '10').replace(/[^\d.]/g, ''));
  if (!Number.isFinite(num) || num < 5) return 10;
  return Math.min(45, Math.round(num));
}

function getVaultCategory(slotType) {
  if (slotType === 'location') return 'location';
  if (slotType === 'object') return 'prop';
  return 'character';
}

function getDefaultSlotLabel(slotType) {
  if (slotType === 'location') return 'Upload Location';
  if (slotType === 'object') return 'Upload Object';
  return 'Upload Face';
}

function SlotGhostArtwork({ slotType }) {
  if (slotType === 'location') {
    return (
      <svg
        viewBox="0 0 120 120"
        fill="none"
        aria-hidden="true"
        className="w-16 h-16 text-white/[0.14] pointer-events-none select-none"
      >
        <path
          d="M60 14C41.222 14 26 29.222 26 48C26 73 60 106 60 106C60 106 94 73 94 48C94 29.222 78.778 14 60 14Z"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeDasharray="4 4"
          fill="currentColor"
          fillOpacity="0.22"
        />
        <circle cx="60" cy="48" r="12" stroke="currentColor" strokeWidth="2.5" />
      </svg>
    );
  }

  if (slotType === 'object') {
    return (
      <svg
        viewBox="0 0 120 120"
        fill="none"
        aria-hidden="true"
        className="w-16 h-16 text-white/[0.14] pointer-events-none select-none"
      >
        <path
          d="M60 16L98 37V83L60 104L22 83V37L60 16Z"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeDasharray="4 4"
          fill="currentColor"
          fillOpacity="0.22"
        />
        <path d="M22 37L60 58L98 37" stroke="currentColor" strokeWidth="2" />
        <path d="M60 58V104" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }

  // Subtle ghost face/head-and-shoulders guide silhouette in background
  return (
    <svg
      viewBox="0 0 120 130"
      fill="none"
      aria-hidden="true"
      className="w-20 h-20 text-white/[0.16] pointer-events-none select-none"
    >
      <path
        d="M60 14C43 14 32 28 32 49C32 69 43 86 60 86C77 86 88 69 88 49C88 28 77 14 60 14Z"
        fill="currentColor"
        fillOpacity="0.3"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeDasharray="5 4"
      />
      <path
        d="M45 48C48 45.5 52 45.5 55 48M65 48C68 45.5 72 45.5 75 48"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeOpacity="0.75"
      />
      <path
        d="M20 122C23 102 38 92 60 92C82 92 97 102 100 122"
        fill="currentColor"
        fillOpacity="0.24"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray="5 4"
      />
    </svg>
  );
}

export function R2VTemplateRecreateModal({ template, onClose }) {
  const openProjectVault = useAppStore((s) => s.openProjectVault);
  const userProfile = useAppStore((s) => s.userProfile);
  const isAdmin = useAppStore((s) => s.isAdmin);

  const r2vConfig = template?.default_texts?.r2v_config || template?.r2v_config || {};
  const slotType = r2vConfig.slotType || 'face';
  const slotLabel = r2vConfig.slotLabel || getDefaultSlotLabel(slotType);
  const slotHint = r2vConfig.slotHint || '';
  const useCharacterSheet = Boolean(r2vConfig.characterSheet);
  const templateKey = r2vConfig.templateKey || '';

  // Detect real duration from the reference video once loaded; fallback to template.duration
  const [detectedDuration, setDetectedDuration] = useState(() =>
    parseTemplateDurationSeconds(template?.duration || '10s')
  );
  const [muted, setMuted] = useState(true);
  const [resolution, setResolution] = useState('320p');
  // 'selfie' = normal face photo (generates 4-view sheet if template uses one)
  // 'sheet'  = already a character sheet (e.g. from Project Box) -> skips 4-view regeneration
  const [inputMode, setInputMode] = useState('selfie');

  // Supports both local file upload (dataUrl) and Project Box pick (remoteUrl)
  const [uploadedPreview, setUploadedPreview] = useState('');
  const [uploadedDataUrl, setUploadedDataUrl] = useState('');
  const [uploadedRemoteUrl, setUploadedRemoteUrl] = useState('');

  const [serverQuoteShorts, setServerQuoteShorts] = useState(null);
  const [freeTrialEligible, setFreeTrialEligible] = useState(true);
  const [price720, setPrice720] = useState(60);
  const [priceBest, setPriceBest] = useState(90);
  const [inrPrice, setInrPrice] = useState(0);
  const [razorpayLink, setRazorpayLink] = useState('');
  const [needsPayment, setNeedsPayment] = useState(false);
  const [awaitingPayment, setAwaitingPayment] = useState(false);
  const [queuePosition, setQueuePosition] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStage, setGenerationStage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [resultVideoUrl, setResultVideoUrl] = useState('');
  const [resultResolution, setResultResolution] = useState('320p');

  const fileInputRef = useRef(null);
  const pollTimerRef = useRef(null);
  const paymentPollRef = useRef(null);
  const checkPaymentNowRef = useRef(null);
  const activeJobIdRef = useRef('');
  const consecutivePollErrorsRef = useRef(0);
  const activeJobStorageKey = `zerolens_r2v_active_job_${template?.id || templateKey || 'default'}`;

  const stopPaymentPolling = () => {
    if (paymentPollRef.current) {
      clearInterval(paymentPollRef.current);
      paymentPollRef.current = null;
    }
    checkPaymentNowRef.current = null;
  };

  const getFreshAuthHeaders = async () => {
    let token = '';
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      token = sessionData?.session?.access_token || '';
    } catch {
      // Ignore transient storage/session read hiccups; authenticatedFetch will also attach if available
    }
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const clearPersistedJob = () => {
    activeJobIdRef.current = '';
    try {
      window.localStorage?.removeItem(activeJobStorageKey);
    } catch {
      // Ignore storage quota/privacy mode errors
    }
  };

  const stopPolling = () => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const pollJobOnce = async (jobId, targetRes) => {
    if (!jobId) return;
    try {
      let headers = await getFreshAuthHeaders();
      let pollRes = await fetch(
        getApiUrl(`/api/remix/templates/recreate-r2v/${encodeURIComponent(jobId)}`),
        { headers }
      );

      // If JWT expired while tab was backgrounded, silently refresh session and retry once (never log out)
      if (pollRes.status === 401 && typeof supabase.auth?.refreshSession === 'function') {
        try {
          await supabase.auth.refreshSession();
          headers = await getFreshAuthHeaders();
          pollRes = await fetch(
            getApiUrl(`/api/remix/templates/recreate-r2v/${encodeURIComponent(jobId)}`),
            { headers }
          );
        } catch {
          // Keep polling on next tick without logging out
        }
      }

      // Transient network/gateway/auth hiccups while tab is backgrounded should NOT abort a running job
      if (pollRes.status === 401 || pollRes.status === 429 || pollRes.status >= 500) {
        consecutivePollErrorsRef.current += 1;
        if (consecutivePollErrorsRef.current >= 20) {
          stopPolling();
          clearPersistedJob();
          setGenerationStage('');
          setIsGenerating(false);
          setQueuePosition(0);
          setStatusMessage('');
          setErrorMessage('Connection interrupted while checking video status. Please refresh to check your video.');
        }
        return;
      }

      const pollData = await pollRes.json().catch(() => ({}));
      if (!pollRes.ok) {
        // 404 = job expired or not found
        stopPolling();
        clearPersistedJob();
        setGenerationStage('');
        setIsGenerating(false);
        setQueuePosition(0);
        setStatusMessage('');
        setErrorMessage(pollData?.error || 'Status check failed.');
        return;
      }

      consecutivePollErrorsRef.current = 0;

      if (pollData.stage) {
        setGenerationStage(pollData.stage);
      }
      const pos = Number(pollData.queuePosition || 0);
      setQueuePosition(pos);
      if (pollData.status === 'queued' && pos > 0) {
        setStatusMessage(`In queue (#${pos})...`);
      } else if (pollData.status === 'processing') {
        setStatusMessage(
          pollData.stage === 'muxing_audio'
            ? 'Adding music...'
            : pollData.stage === 'generating_video'
            ? 'Generating your video...'
            : 'Preparing your video...'
        );
      }

      if (pollData.status === 'completed' && pollData.videoUrl) {
        stopPolling();
        clearPersistedJob();
        setResultVideoUrl(pollData.videoUrl);
        setResultResolution(pollData.resolution || targetRes || resolution);
        setGenerationStage('completed');
        setIsGenerating(false);
        setQueuePosition(0);
        setStatusMessage('');
        if (pollData.isFreeTrial) {
          setFreeTrialEligible(false);
        }
      } else if (pollData.status === 'failed') {
        stopPolling();
        clearPersistedJob();
        setGenerationStage('');
        setIsGenerating(false);
        setQueuePosition(0);
        setStatusMessage('');
        setErrorMessage(pollData.error || 'Generation failed. Credits refunded.');
      }
    } catch {
      // Transient fetch failure (e.g., browser suspended background tab / mobile screen off) -> retry next tick
      consecutivePollErrorsRef.current += 1;
      if (consecutivePollErrorsRef.current >= 25) {
        stopPolling();
        clearPersistedJob();
        setGenerationStage('');
        setIsGenerating(false);
        setQueuePosition(0);
        setStatusMessage('');
        setErrorMessage('Network connection lost while checking generation status. Please try again.');
      }
    }
  };

  const startPollingJob = (jobId, targetRes) => {
    stopPolling();
    activeJobIdRef.current = jobId;
    consecutivePollErrorsRef.current = 0;
    try {
      window.localStorage?.setItem(
        activeJobStorageKey,
        JSON.stringify({ jobId, resolution: targetRes || resolution, startedAt: Date.now() })
      );
    } catch {
      // Ignore storage errors
    }
    pollTimerRef.current = setInterval(() => {
      void pollJobOnce(jobId, targetRes);
    }, 3000);
  };

  // Auto-select engine silently: respects template defaultEngine (e.g. omni_flash_1_2), else MAYA <=15s, HappyWan >15s
  const engine = useMemo(() => {
    if (
      r2vConfig.defaultEngine &&
      !((r2vConfig.defaultEngine === 'vivix_film' || r2vConfig.defaultEngine === 'omni_flash_1_2') && detectedDuration > 15)
    ) {
      return r2vConfig.defaultEngine;
    }
    return useCharacterSheet && detectedDuration <= 15
      ? 'omni_flash_1_2'
      : detectedDuration <= 15
      ? 'vivix_film'
      : 'happywan_standard';
  }, [r2vConfig.defaultEngine, detectedDuration, useCharacterSheet]);

  useEffect(() => {
    // Auto-resume an in-flight generation if the user switched tabs, refreshed, or reopened the modal
    try {
      const raw = window.localStorage?.getItem(activeJobStorageKey);
      if (raw) {
        const saved = JSON.parse(raw);
        const ageMs = Date.now() - Number(saved?.startedAt || 0);
        if (saved?.jobId && ageMs < 30 * 60 * 1000) {
          setIsGenerating(true);
          setStatusMessage('Resuming your video...');
          startPollingJob(saved.jobId, saved.resolution || resolution);
          void pollJobOnce(saved.jobId, saved.resolution || resolution);
        } else {
          window.localStorage?.removeItem(activeJobStorageKey);
        }
      }
    } catch {
      // Ignore malformed storage
    }

    // When the user returns from another tab or mobile app (e.g. Razorpay/UPI), immediately refresh job or payment status
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (activeJobIdRef.current) {
          void pollJobOnce(activeJobIdRef.current, resolution);
        } else if (typeof checkPaymentNowRef.current === 'function') {
          void checkPaymentNowRef.current();
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      stopPolling();
      stopPaymentPolling();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeJobStorageKey]);

  // Fetch exact Cinema Studio Shorts quote + free 360p trial eligibility from backend
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        const params = new URLSearchParams({
          engine,
          durationSec: String(detectedDuration),
          resolution,
          inputMode,
          ...(useCharacterSheet ? { characterSheet: '1' } : {}),
          ...(templateKey ? { templateKey } : {}),
        });
        const res = await fetch(getApiUrl(`/api/remix/templates/recreate-r2v/quote?${params.toString()}`), {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = res.ok ? await res.json() : null;
        if (!cancelled && data) {
          if (Number.isFinite(Number(data.shorts))) {
            setServerQuoteShorts(Number(data.shorts));
          }
          if (typeof data.freeTrialEligible === 'boolean') {
            setFreeTrialEligible(data.freeTrialEligible);
          }
          if (Number.isFinite(Number(data.inrPrice))) {
            setInrPrice(Number(data.inrPrice));
          }
          if (Number.isFinite(Number(data.price720)) && Number(data.price720) > 0) {
            setPrice720(Number(data.price720));
          }
          if (Number.isFinite(Number(data.priceBest)) && Number(data.priceBest) > 0) {
            setPriceBest(Number(data.priceBest));
          }
          if (typeof data.razorpayPaymentLink === 'string') {
            setRazorpayLink(data.razorpayPaymentLink.trim());
          }
        }
      } catch {
        // Ignore quote lookup failures; local estimate fallback stays active
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [engine, detectedDuration, resolution, useCharacterSheet, templateKey, inputMode]);

  const isFree320p = resolution === '320p' && freeTrialEligible;
  const activeInrPrice = resolution === 'best' ? priceBest : resolution === '720p' ? price720 : inrPrice;
  const activeRazorpayLink =
    razorpayLink ||
    (resolution === '720p'
      ? String(import.meta.env?.VITE_RAZORPAY_TEMPLATE_720P_LINK || import.meta.env?.VITE_RAZORPAY_TEMPLATE_BEST_LINK || 'https://rzp.io/rzp/PbL0NXB').trim()
      : resolution === 'best'
      ? String(import.meta.env?.VITE_RAZORPAY_TEMPLATE_BEST_LINK || 'https://rzp.io/rzp/PbL0NXB').trim()
      : '');
  const needsSheetGen = useCharacterSheet && inputMode !== 'sheet';
  const displayShorts = useMemo(
    () =>
      serverQuoteShorts ??
      estimateLocalCinemaShorts(engine, detectedDuration, resolution, needsSheetGen),
    [serverQuoteShorts, engine, detectedDuration, resolution, needsSheetGen]
  );

  const hasReferenceImage = Boolean(uploadedDataUrl || uploadedRemoteUrl);

  const handleFilePicked = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage('');
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1440, 0.9);
      setUploadedPreview(dataUrl);
      setUploadedDataUrl(dataUrl);
      setUploadedRemoteUrl('');
    } catch (err) {
      setErrorMessage(err?.message || 'Could not read image. Please try another photo.');
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handlePickFromProjectBox = (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    if (!openProjectVault) return;
    setErrorMessage('');
    openProjectVault(getVaultCategory(slotType), (item) => {
      const pickedUrl =
        typeof item === 'string'
          ? item
          : item?.url || item?.imageUrl || item?.media_url || item?.public_url || '';
      if (!pickedUrl) return;
      setUploadedPreview(resolveUrl(pickedUrl));
      setUploadedRemoteUrl(pickedUrl);
      setUploadedDataUrl('');
      // Auto-select "Sheet" mode if the picked Project Box asset is already a character sheet
      const metaText = typeof item === 'object' && item
        ? `${item.name || ''} ${item.title || ''} ${item.type || ''} ${item.category || ''} ${pickedUrl}`
        : pickedUrl;
      if (/sheet|turnaround|character[_-\s]?sheet|4-view/i.test(metaText)) {
        setInputMode('sheet');
      }
    });
  };

  const handleClearImage = () => {
    setUploadedPreview('');
    setUploadedDataUrl('');
    setUploadedRemoteUrl('');
  };

  const startPaymentWaitAndAutoGenerate = (paymentUrl, tierForPay, requiredCoins) => {
    stopPaymentPolling();
    setAwaitingPayment(true);
    setNeedsPayment(true);
    setErrorMessage('');
    if (paymentUrl) {
      openRazorpayCheckout(paymentUrl, { userProfile });
    }

    const checkPaid = async () => {
      try {
        const headers = await getFreshAuthHeaders();
        const q = new URLSearchParams({
          tier: tierForPay === 'best' ? 'best' : '720p',
          requiredShorts: String(requiredCoins || 0),
        });
        const res = await fetch(
          getApiUrl(`/api/remix/templates/recreate-r2v/payment-status?${q.toString()}`),
          { headers }
        );
        const data = res.ok ? await res.json().catch(() => null) : null;
        if (data?.paid) {
          stopPaymentPolling();
          setAwaitingPayment(false);
          setNeedsPayment(false);
          void handleGenerate({ skipAutoOpenPayment: true });
        }
      } catch {
        // Keep polling while user completes UPI payment
      }
    };

    checkPaymentNowRef.current = checkPaid;
    paymentPollRef.current = setInterval(() => {
      void checkPaid();
    }, 2500);
  };

  const handleGenerate = async ({ skipAutoOpenPayment = false } = {}) => {
    // Always gate generation behind sign-in and send guests straight to the Sign-In page
    const signedIn = ensureSignedInOrRedirect({
      userProfile,
      isAdmin,
      returnTab: 'templates',
      message: 'Please sign in first to generate this template.',
      reason: 'template_generate',
    });
    if (!signedIn) {
      onClose?.();
      return;
    }

    if (!hasReferenceImage) {
      setErrorMessage(`Please ${slotLabel.toLowerCase()} first.`);
      return;
    }

    stopPaymentPolling();
    setAwaitingPayment(false);
    setErrorMessage('');
    setNeedsPayment(false);
    setQueuePosition(0);
    setResultVideoUrl('');
    setGenerationStage(needsSheetGen ? 'generating_sheet' : 'generating_video');
    setIsGenerating(true);
    setStatusMessage('Preparing your video...');

    try {
      const headers = await getFreshAuthHeaders();

      const res = await fetch(getApiUrl('/api/remix/templates/recreate-r2v'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          templateId: template.id,
          templateKey,
          characterSheet: useCharacterSheet,
          inputMode,
          prompt: template.prompt || '',
          imageUrl: uploadedRemoteUrl || '',
          imageDataUrl: uploadedDataUrl || '',
          slotType,
          faceLock: true, // Always ON silently
          engine,
          resolution,
          durationSec: detectedDuration,
          aspectRatio: template.aspect_ratio || '9:16',
          // Passed ONLY for post-render FFmpeg music joining — never sent to AI video generators
          musicSourceUrl: r2vConfig.audioUrl || template.audio_url || template.video_url || '',
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onClose?.();
        redirectToAuthForGeneration({
          returnTab: 'templates',
          message: 'Please sign in first to generate this template.',
          reason: 'template_generate',
        });
        return;
      }
      if (res.status === 402 || data?.needsPayment) {
        const payLink = String(data?.razorpayPaymentLink || activeRazorpayLink || '').trim();
        if (payLink) setRazorpayLink(payLink);
        if (Number(data?.inrPrice) > 0) setInrPrice(Number(data.inrPrice));
        setGenerationStage('');
        setIsGenerating(false);
        setQueuePosition(0);
        setStatusMessage('');
        if (payLink && !skipAutoOpenPayment) {
          startPaymentWaitAndAutoGenerate(payLink, resolution, displayShorts);
          return;
        }
        setNeedsPayment(true);
        setErrorMessage(`Complete ₹${Number(data?.inrPrice) || activeInrPrice} UPI payment to start generating.`);
        return;
      }
      if (!res.ok || !data?.jobId) {
        throw new Error(data?.error || 'Could not start generation.');
      }

      if (data.stage) setGenerationStage(data.stage);
      const initialPos = Number(data.queuePosition || 0);
      setQueuePosition(initialPos);
      setStatusMessage(
        initialPos > 0
          ? `In queue (#${initialPos})...`
          : data.stage === 'generating_video'
          ? 'Generating your video...'
          : 'Preparing your video...'
      );

      startPollingJob(data.jobId, resolution);
    } catch (err) {
      setGenerationStage('');
      setIsGenerating(false);
      setQueuePosition(0);
      setStatusMessage('');
      setErrorMessage(err?.message || 'Failed to generate video.');
    }
  };

  if (!template) return null;

  const previewVideoUrl = template.video_url ? resolveUrl(template.video_url) : '';
  const previewThumbUrl = template.thumbnail_url ? resolveUrl(template.thumbnail_url) : '';

  return createPortal(
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => {
          if (!isGenerating) onClose();
        }}
        className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-xl flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 14 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[400px] rounded-[28px] bg-gradient-to-b from-[#161821] via-[#101218] to-[#0B0C10] border border-white/[0.1] shadow-[0_32px_80px_rgba(0,0,0,0.75)] overflow-hidden my-auto"
        >
          {/* Minimal Glass Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
            <h2 className="text-[13px] font-bold tracking-tight text-white/95 truncate pr-3">
              {template.title || 'Recreate'}
            </h2>
            <button
              type="button"
              onClick={() => {
          if (!isGenerating) onClose();
        }}
              className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
              aria-label="Close"
            >
              <X size={14} />
            </button>
          </div>

          <div className="p-4 space-y-3.5">
            {resultVideoUrl ? (
              /* Generated Output View */
              <div className="space-y-3.5">
                <div className="flex items-center justify-between px-0.5">
                  <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-bold">
                    <CheckCircle2 size={14} />
                    <span>Recreated</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setResultVideoUrl('')}
                    className="text-[11px] font-semibold text-white/60 hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw size={12} /> Try another
                  </button>
                </div>
                <div className="relative aspect-[9/16] max-h-[380px] mx-auto rounded-2xl overflow-hidden bg-black border border-white/[0.08] shadow-inner">
                  <video
                    src={resultVideoUrl}
                    controls
                    autoPlay
                    loop
                    playsInline
                    className="w-full h-full object-contain"
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const showToast = useAppStore.getState().showToast;
                    const filename = `${(template.title || 'zerolens').replace(/\s+/g, '-').toLowerCase()}.mp4`;
                    const res = await saveMediaToGallery({
                      url: resolveUrl(resultVideoUrl),
                      filename,
                      kind: 'video',
                      title: template.title || 'ZeroLens Video',
                    });
                    if (res.status === 'cancelled') return;
                    if (showToast && res.message) {
                      showToast(res.message, res.status === 'error' ? 'error' : res.status === 'needs_tap' ? 'info' : 'success');
                    }
                  }}
                  data-zl-action="generate"
                  className="w-full min-h-[44px] py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
                >
                  <Download size={14} /> Save to Gallery
                </button>
                {(resultResolution === '320p' || resultResolution === '360p') && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setResolution('720p');
                        setResultVideoUrl('');
                      }}
                      className="py-2.5 px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.14] text-white font-bold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                    >
                      <Wand2 size={12} className="text-[#D5FF40]" /> 720p HD • ₹{price720}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResolution('best');
                        setResultVideoUrl('');
                      }}
                      className="py-2.5 px-3 rounded-xl bg-[#D5FF40]/15 hover:bg-[#D5FF40]/25 border border-[#D5FF40]/40 text-[#D5FF40] font-bold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                    >
                      <Wand2 size={12} /> Best • ₹{priceBest}
                    </button>
                  </div>
                )}
              </div>
            ) : isGenerating ? (
              /* Clean In-Place Rolling Loader (stays centered on screen, never expands down) */
              <div className="py-10 px-4 flex flex-col items-center justify-center text-center space-y-4">
                <div className="relative w-20 h-20 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-2 border-white/10" />
                  <div className="absolute inset-0 rounded-full border-2 border-t-[#D5FF40] border-r-[#D5FF40]/40 border-b-transparent border-l-transparent animate-spin" />
                  <div className="w-12 h-12 rounded-full bg-[#D5FF40]/10 border border-[#D5FF40]/25 flex items-center justify-center">
                    <Wand2 size={18} className="text-[#D5FF40] animate-pulse" />
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-black tracking-tight text-white">
                    {statusMessage || 'Preparing your video...'}
                  </p>
                  <p className="text-[11px] text-white/55">
                    {queuePosition > 0
                      ? `High demand — you are #${queuePosition} in the render queue.`
                      : generationStage === 'generating_video'
                      ? `Rendering your ${resolution} video. This usually takes 1–2 minutes.`
                      : 'Setting up your scene and identity lock...'}
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* 1. Reference Reel ABOVE */}
                <div className="relative aspect-[9/16] max-h-[240px] w-full mx-auto rounded-2xl overflow-hidden bg-black border border-white/[0.08] shadow-[0_12px_36px_rgba(0,0,0,0.55)]">
                  {previewVideoUrl ? (
                    <video
                      src={previewVideoUrl}
                      poster={previewThumbUrl || undefined}
                      autoPlay
                      loop
                      muted={muted}
                      playsInline
                      onLoadedMetadata={(e) => {
                        const d = e.currentTarget?.duration;
                        if (Number.isFinite(d) && d >= 4) {
                          setDetectedDuration(Math.min(45, Math.max(5, Math.round(d))));
                        }
                      }}
                      className="w-full h-full object-cover"
                    />
                  ) : previewThumbUrl ? (
                    <img
                      src={previewThumbUrl}
                      alt={template.title}
                      className="w-full h-full object-cover"
                    />
                  ) : null}

                  {/* Subtle bottom vignette + mute toggle */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/70 to-transparent" />
                  {previewVideoUrl && (
                    <button
                      type="button"
                      onClick={() => setMuted((m) => !m)}
                      className="absolute bottom-2.5 right-2.5 w-7 h-7 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/15 text-white/90 flex items-center justify-center transition cursor-pointer"
                      aria-label={muted ? 'Unmute preview' : 'Mute preview'}
                    >
                      {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                    </button>
                  )}
                </div>

                {/* Hidden File Input */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  onChange={handleFilePicked}
                  className="hidden"
                />

                {/* 2. Mobile-Friendly Selfie/Sheet Toggle + Project Box + Upload Placeholder */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-white/75">
                      {inputMode === 'sheet' ? 'Character Sheet' : slotLabel}
                    </span>
                    {useCharacterSheet && (
                      <span className="text-[10px] text-white/45">
                        {inputMode === 'sheet' ? 'Skips 4-view rebuild' : 'Auto 4-view lock'}
                      </span>
                    )}
                  </div>

                  {/* Dedicated spacious touch row so mobile taps NEVER miss onto the file picker below */}
                  <div className={cn('grid gap-2', useCharacterSheet ? 'grid-cols-2' : 'grid-cols-1')}>
                    {useCharacterSheet && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="grid grid-cols-2 p-1 rounded-xl bg-white/[0.06] border border-white/[0.1] min-h-[40px]"
                        title="Choose Selfie to auto-build a 4-view sheet, or Sheet if you already have a character sheet"
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setInputMode('selfie');
                          }}
                          className={cn(
                            'inline-flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer touch-manipulation select-none',
                            inputMode === 'selfie'
                              ? 'bg-white/[0.18] text-white shadow-sm'
                              : 'text-white/55 hover:text-white/85'
                          )}
                        >
                          <User size={12} />
                          <span>Selfie</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setInputMode('sheet');
                          }}
                          className={cn(
                            'inline-flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer touch-manipulation select-none',
                            inputMode === 'sheet'
                              ? 'bg-[#D5FF40]/20 text-[#D5FF40] shadow-sm'
                              : 'text-white/55 hover:text-white/85'
                          )}
                        >
                          <LayoutGrid size={12} />
                          <span>Sheet</span>
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={handlePickFromProjectBox}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] active:bg-white/[0.18] border border-white/[0.12] text-[11.5px] font-bold text-white/90 hover:text-white transition cursor-pointer touch-manipulation select-none flex items-center justify-center gap-2"
                    >
                      <FolderOpen size={14} className="text-[#D5FF40] shrink-0" />
                      <span>Project Box</span>
                    </button>
                  </div>

                  {uploadedPreview ? (
                    <div className="relative rounded-2xl bg-white/[0.04] border border-[#D5FF40]/45 p-2.5 flex items-center gap-3">
                      <img
                        src={uploadedPreview}
                        alt={slotLabel}
                        className="w-16 h-16 rounded-xl object-cover border border-white/15 shrink-0"
                      />
                      <div className="flex-1 min-w-0 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-[11px] font-bold text-white transition cursor-pointer"
                        >
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={handleClearImage}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-[11px] font-bold text-rose-300 transition cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="relative w-full h-28 rounded-2xl border border-dashed border-white/[0.18] hover:border-[#D5FF40]/70 bg-gradient-to-b from-white/[0.03] to-white/[0.015] hover:bg-[#D5FF40]/[0.04] transition-all flex items-center justify-center overflow-hidden cursor-pointer group"
                    >
                      {/* Subtle viewfinder corners */}
                      <span className="pointer-events-none absolute top-2.5 left-2.5 w-3 h-3 border-t-2 border-l-2 border-white/15 rounded-tl-sm group-hover:border-[#D5FF40]/60 transition-colors" />
                      <span className="pointer-events-none absolute top-2.5 right-2.5 w-3 h-3 border-t-2 border-r-2 border-white/15 rounded-tr-sm group-hover:border-[#D5FF40]/60 transition-colors" />
                      <span className="pointer-events-none absolute bottom-2.5 left-2.5 w-3 h-3 border-b-2 border-l-2 border-white/15 rounded-bl-sm group-hover:border-[#D5FF40]/60 transition-colors" />
                      <span className="pointer-events-none absolute bottom-2.5 right-2.5 w-3 h-3 border-b-2 border-r-2 border-white/15 rounded-br-sm group-hover:border-[#D5FF40]/60 transition-colors" />

                      {/* Subtle ghost face / location / object silhouette in background */}
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-24 h-24 rounded-full bg-[#D5FF40]/[0.04] blur-xl absolute" />
                        <SlotGhostArtwork slotType={slotType} />
                      </div>

                      {/* Foreground upload pill */}
                      <div className="relative z-10 flex items-center gap-2 px-3.5 py-2 rounded-full bg-black/65 backdrop-blur-md border border-white/12 group-hover:border-[#D5FF40]/50 transition">
                        <Upload size={13} className="text-[#D5FF40]" />
                        <span className="text-xs font-bold text-white">{slotLabel}</span>
                      </div>
                    </button>
                  )}

                  {slotHint && (
                    <p className="text-[10.5px] text-white/50 px-0.5 leading-relaxed">
                      {slotHint}
                    </p>
                  )}
                </div>

                {/* 3. Quality Toggle: 320p (0.7 Coins/sec = 7 Coins for 10s) / 720p (₹60 Muse 2.0) / Best (₹90 HappyWan Prime) */}
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-black/50 border border-white/[0.07]">
                  {[
                    { id: '320p', label: '320p', badge: `${Math.max(1, Math.ceil(Math.min(10, Math.max(5, detectedDuration)) * 0.7))}⚡` },
                    { id: '720p', label: '720p', badge: `₹${price720}` },
                    { id: 'best', label: 'Best', badge: `₹${priceBest}` },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setResolution(opt.id);
                        setNeedsPayment(false);
                        setErrorMessage('');
                      }}
                      className={cn(
                        'py-1.5 px-1 rounded-xl text-[11px] font-black tracking-wide transition cursor-pointer flex items-center justify-center gap-1',
                        resolution === opt.id
                          ? 'bg-white/[0.14] text-white shadow-sm border border-white/[0.12]'
                          : 'text-white/45 hover:text-white/80'
                      )}
                    >
                      <span>{opt.label}</span>
                      <span
                        className={cn(
                          'px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wider',
                          opt.id === '320p'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                            : opt.id === 'best'
                            ? 'bg-amber-400/20 text-amber-200 border border-amber-400/35'
                            : 'bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/25'
                        )}
                      >
                        {opt.badge}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Waiting for Direct Razorpay UPI Payment (Auto-Starts Generation on Confirmation) */}
                {awaitingPayment && (
                  <div className="p-3 rounded-2xl bg-[#D5FF40]/10 border border-[#D5FF40]/35 space-y-2.5">
                    <div className="flex items-center gap-2 text-[#D5FF40] text-xs font-black">
                      <Loader2 size={14} className="animate-spin shrink-0" />
                      <span>Waiting for ₹{activeInrPrice} UPI payment...</span>
                    </div>
                    <p className="text-[11px] text-white/75 leading-relaxed">
                      Complete the payment in the Razorpay window using the same email. Your video will start generating automatically right after payment.
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => openRazorpayCheckout(activeRazorpayLink, { userProfile })}
                        className="py-2 px-2.5 rounded-lg bg-[#D5FF40] hover:bg-[#e2ff70] text-black font-black text-[10.5px] uppercase tracking-wider cursor-pointer transition"
                      >
                        Open Razorpay ₹{activeInrPrice}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleGenerate({ skipAutoOpenPayment: true })}
                        className="py-2 px-2.5 rounded-lg bg-white/[0.1] hover:bg-white/[0.18] text-white font-bold text-[10.5px] cursor-pointer transition"
                      >
                        I&apos;ve Paid — Start
                      </button>
                    </div>
                  </div>
                )}

                {/* Error / Progress */}
                {errorMessage && !awaitingPayment && (
                  <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-200 text-xs space-y-2">
                    <div className="flex items-start gap-2">
                      <AlertCircle size={14} className="shrink-0 mt-0.5" />
                      <span>{errorMessage}</span>
                    </div>
                    {needsPayment && activeRazorpayLink && (
                      <button
                        type="button"
                        onClick={() => startPaymentWaitAndAutoGenerate(activeRazorpayLink, resolution, displayShorts)}
                        className="w-full py-2 px-3 rounded-lg bg-[#D5FF40] hover:bg-[#e2ff70] text-black font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        Pay ₹{activeInrPrice} via UPI (Razorpay)
                      </button>
                    )}
                  </div>
                )}

                {isGenerating && (
                  <div className="p-2.5 rounded-xl bg-[#D5FF40]/10 border border-[#D5FF40]/30 text-[#D5FF40] text-xs font-bold flex items-center justify-center gap-2">
                    <Loader2 size={14} className="animate-spin" />
                    <span>{statusMessage}</span>
                  </div>
                )}

                {/* 4. Standard ZeroLens Studio Generate Button */}
                <button
                  type="button"
                  data-zl-action="generate"
                  disabled={isGenerating || !hasReferenceImage}
                  onClick={handleGenerate}
                  className="w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : resolution === '320p' ? (
                    <>
                      <Wand2 size={14} />
                      <span>Generate 320p</span>
                      <span className="opacity-85 font-bold">• {displayShorts} Coins</span>
                    </>
                  ) : resolution === 'best' ? (
                    <>
                      <Wand2 size={14} />
                      <span>Generate Best Quality</span>
                      <span className="opacity-75 font-bold">• ₹{priceBest} / {displayShorts} Coins</span>
                    </>
                  ) : (
                    <>
                      <Wand2 size={14} />
                      <span>Generate 720p HD</span>
                      <span className="opacity-75 font-bold">• ₹{price720} / {displayShorts} Coins</span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}
