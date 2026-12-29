import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Upload,
  Sparkles,
  Zap,
  Download,
  RefreshCw,
  Film,
  Image as ImageIcon,
  Check,
  Trash2,
  Sliders,
  AlertCircle,
  Loader2,
  Music,
  ChevronDown,
  Play,
  Pause,
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useAppStore } from '../../../store';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { ensureSignedInOrRedirect, redirectToAuthForGeneration } from '../../../utils/authRedirect';
import {
  HYBRID_EDIT_PRESETS_CLIENT,
  COLOR_GRADE_OPTIONS,
} from '../templatesConstants';
import { cn } from '../../../lib/utils';

const BPM_OPTIONS = [90, 105, 120, 128, 140];

const ASPECT_OPTIONS = [
  { id: '4:3', label: '4:3', sub: 'Classic', w: 16, h: 12 },
  { id: '16:9', label: '16:9', sub: 'Wide', w: 18, h: 10 },
  { id: '9:16', label: '9:16', sub: 'Reels', w: 10, h: 18 },
  { id: '1:1', label: '1:1', sub: 'Square', w: 14, h: 14 },
];

const TAGLINE_FONT_STYLES = [
  { id: 'editorial', label: 'Editorial Serif + Script', preview: 'my year / in pictures' },
  { id: 'script', label: 'Handwritten Diary', preview: 'Brush Script + Clean Sans' },
  { id: 'cinema', label: 'Bold Cinema Poster', preview: 'Condensed Display + Italic' },
];

const PENDING_DOWNLOAD_KEY = 'zerolens_pending_template_download_v1';

async function compressImageForUpload(file, maxDim = 1600, quality = 0.9) {
  if (!file || !file.type?.startsWith('image/') || file.size <= 350 * 1024) {
    return file;
  }
  try {
    const img = await new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = (err) => {
        URL.revokeObjectURL(url);
        reject(err);
      };
      image.src = url;
    });
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return file;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    const targetW = Math.max(2, Math.round(w * scale));
    const targetH = Math.max(2, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, targetW, targetH);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob || blob.size >= file.size) return file;
    const baseName = (file.name || 'photo').replace(/\.[^.]+$/, '');
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
  } catch (_) {
    return file;
  }
}

function GoogleGIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M21.8 12.23c0-.72-.06-1.41-.19-2.07H12v3.92h5.49a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.05-4.4 3.05-7.49Z" fill="#4285F4" />
      <path d="M12 22c2.76 0 5.07-.91 6.76-2.48l-3.3-2.56c-.91.61-2.08.98-3.46.98-2.66 0-4.91-1.8-5.72-4.21H2.87v2.64A10.2 10.2 0 0 0 12 22Z" fill="#34A853" />
      <path d="M6.28 13.73A6.13 6.13 0 0 1 5.96 12c0-.6.11-1.18.32-1.73V7.63H2.87A10.2 10.2 0 0 0 1.8 12c0 1.65.4 3.21 1.07 4.37l3.41-2.64Z" fill="#FBBC05" />
      <path d="M12 6.06c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.99 14.75 2 12 2A10.2 10.2 0 0 0 2.87 7.63l3.41 2.64C7.09 7.86 9.34 6.06 12 6.06Z" fill="#EA4335" />
    </svg>
  );
}

export function HybridTemplateStudioModal({ template, onClose }) {
  const preset = useMemo(() => {
    if (!template) return null;
    if (template.edit_preset && HYBRID_EDIT_PRESETS_CLIENT[template.edit_preset]) {
      return HYBRID_EDIT_PRESETS_CLIENT[template.edit_preset];
    }
    return template.media_type === 'image'
      ? HYBRID_EDIT_PRESETS_CLIENT.editorial_photo_edit
      : HYBRID_EDIT_PRESETS_CLIENT.infinite_memory_zoom;
  }, [template]);

  const isMemoryCollage =
    preset?.id === 'memory_zoom_collage' ||
    preset?.id === 'infinite_memory_zoom' ||
    preset?.id === 'memory_grid_year_recap';
  const isMemoryGrid = preset?.id === 'memory_grid_year_recap';
  const isInfiniteZoom = preset?.id === 'infinite_photo_zoom';
  const isHybridCapable =
    template?.engine_mode === 'hybrid' || preset?.engine_mode === 'hybrid';

  const [slotFiles, setSlotFiles] = useState({});
  const [audioFile, setAudioFile] = useState(null);
  const [fullHD, setFullHD] = useState(false);
  const supportsFullHD = isInfiniteZoom || preset?.id === 'memory_zoom_collage';
  const [aspectRatio, setAspectRatio] = useState('4:3');
  const [outroEnabled, setOutroEnabled] = useState(true);
  const [showTagline, setShowTagline] = useState(true);
  const [fontStyle, setFontStyle] = useState('editorial');
  const [bpm, setBpm] = useState(120);
  const [beatsPerZoom, setBeatsPerZoom] = useState(4);
  const [texts, setTexts] = useState({});
  const [grade, setGrade] = useState('original');
  const [useAiEnhance, setUseAiEnhance] = useState(false);

  // Clean popup dropdown states (mobile-friendly popovers)
  const [openDropdown, setOpenDropdown] = useState(null); // 'grade' | 'bpm' | null

  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderStageLabel, setRenderStageLabel] = useState('');
  const [renderError, setRenderError] = useState('');
  const [result, setResult] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [isResultPlaying, setIsResultPlaying] = useState(true);

  // Auth state + Download-time Google Sign-Up popup (preserves rendered video across OAuth redirect!)
  const storeUserId = useAppStore((s) => s.userProfile?.id || null);
  const [isSignedIn, setIsSignedIn] = useState(Boolean(storeUserId));
  const [showSignupGate, setShowSignupGate] = useState(false);
  const [googleAuthLoading, setGoogleAuthLoading] = useState(false);

  const latestSlots = useRef({});
  const audioInputRef = useRef(null);
  const resultVideoRef = useRef(null);
  const pollTimerRef = useRef(null);
  const uploadAbortRef = useRef(null);
  const prefetchedFileRef = useRef(null);
  const prefetchPromiseRef = useRef(null);
  const [isPreparingGallery, setIsPreparingGallery] = useState(false);
  const [galleryNeedsTap, setGalleryNeedsTap] = useState(false);

  const isIOSDevice = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }, []);

  const closedOnceRef = useRef(false);
  const handleSafeClose = (e) => {
    e?.stopPropagation?.();
    if (closedOnceRef.current) return;
    closedOnceRef.current = true;
    stopPolling();
    if (uploadAbortRef.current) {
      uploadAbortRef.current.abort();
      uploadAbortRef.current = null;
    }
    try {
      sessionStorage.removeItem(PENDING_DOWNLOAD_KEY);
    } catch (_) {}
    setIsRendering(false);
    setOpenDropdown(null);
    onClose?.();
  };

  useEffect(() => {
    closedOnceRef.current = false;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleSafeClose(e);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [template?.id]);

  const handleCancelRender = (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    stopPolling();
    if (uploadAbortRef.current) {
      uploadAbortRef.current.abort();
      uploadAbortRef.current = null;
    }
    setIsRendering(false);
    setRenderProgress(0);
    setRenderStageLabel('');
  };

  const isMobileDevice = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  }, []);

  const stopPolling = () => {
    if (pollTimerRef.current) {
      if (typeof pollTimerRef.current.cancel === 'function') {
        pollTimerRef.current.cancel();
      } else {
        clearInterval(pollTimerRef.current);
      }
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    let active = true;
    if (storeUserId) setIsSignedIn(true);
    supabase?.auth?.getSession().then(({ data }) => {
      if (active) setIsSignedIn(Boolean(data?.session?.user || storeUserId));
    }).catch(() => {});
    return () => { active = false; };
  }, [template?.id, storeUserId]);

  const handleGoogleSignUp = async () => {
    if (!supabase || googleAuthLoading) return;
    setGoogleAuthLoading(true);
    setRenderError('');
    try {
      try {
        sessionStorage.setItem('zerolens_oauth_pending', '1');
        // Preserve the user's rendered video so it reopens ready to download right after Google Sign-In!
        if (result?.outputUrl && template?.id) {
          sessionStorage.setItem(
            PENDING_DOWNLOAD_KEY,
            JSON.stringify({
              templateId: template.id,
              result,
              aspectRatio,
              savedAt: Date.now(),
            })
          );
        }
      } catch (_) {}
      const returnUrl = `${window.location.origin}${window.location.pathname}${window.location.search}`;
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: returnUrl,
          queryParams: { prompt: 'select_account' },
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err) {
      setRenderError(err?.message || 'Could not open Google Sign-In. Please try again.');
      setGoogleAuthLoading(false);
    }
  };

  useEffect(() => {
    if (!template || !preset) return;
    stopPolling();
    setSlotFiles({});
    setAudioFile(null);
    setAspectRatio(
      preset.id === 'infinite_memory_zoom'
        ? '4:3'
        : preset.id === 'infinite_photo_zoom' || preset.id === 'memory_zoom_collage'
          ? '16:9'
          : '9:16'
    );
    setOutroEnabled(true);
    setShowTagline(true);
    setFontStyle('editorial');
    setBpm(120);
    setBeatsPerZoom(4);
    const defaults = { ...preset.default_texts, ...template.default_texts };
    delete defaults.brandText;
    delete defaults.username;
    setTexts(defaults);
    setGrade(template.default_grade || preset.default_grade || 'original');
    setUseAiEnhance(false);
    setOpenDropdown(null);
    setShowSignupGate(false);
    setRenderProgress(0);
    setRenderStageLabel('');
    setRenderError('');
    setSaveMessage('');
    setIsResultPlaying(true);
    prefetchedFileRef.current = null;

    // Restore rendered video if user just returned from Google Sign-In!
    let restored = null;
    try {
      const raw = sessionStorage.getItem(PENDING_DOWNLOAD_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          parsed?.templateId === template.id &&
          parsed?.result?.outputUrl &&
          Date.now() - (parsed.savedAt || 0) < 30 * 60 * 1000
        ) {
          restored = parsed;
          sessionStorage.removeItem(PENDING_DOWNLOAD_KEY);
        }
      }
    } catch (_) {}

    if (restored) {
      if (restored.aspectRatio) setAspectRatio(restored.aspectRatio);
      setResult(restored.result);
    } else {
      setResult(null);
    }
  }, [template?.id, preset?.id]);

  // Pre-fetch rendered media into a ready File so mobile "Save to Gallery" triggers synchronously inside the tap gesture
  useEffect(() => {
    prefetchedFileRef.current = null;
    prefetchPromiseRef.current = null;
    setGalleryNeedsTap(false);
    setSaveMessage('');
    if (!result?.outputUrl) {
      setIsPreparingGallery(false);
      return undefined;
    }

    let cancelled = false;
    setIsPreparingGallery(true);
    const ext = result.mediaType === 'image' ? 'png' : 'mp4';
    const mime = result.mediaType === 'image' ? 'image/png' : 'video/mp4';
    const safeName = String(template?.title || 'zerolens-edit')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const filename = `${safeName || 'zerolens-edit'}.${ext}`;
    const resolvedOutputUrl = resolveUrl(result.outputUrl);
    const proxyUrl = getApiUrl(
      `/api/hybrid-templates/download?url=${encodeURIComponent(resolvedOutputUrl)}&filename=${encodeURIComponent(filename)}`
    );

    const p = (async () => {
      try {
        let resp = await fetch(proxyUrl, { cache: 'no-store' });
        if (!resp.ok) resp = await fetch(resolvedOutputUrl, { cache: 'no-store' });
        if (!resp.ok || cancelled) return null;
        const blob = await resp.blob();
        if (cancelled) return null;
        const typedBlob = new Blob([blob], { type: mime });
        const file = new File([typedBlob], filename, { type: mime });
        prefetchedFileRef.current = file;
        return file;
      } catch (_) {
        return null;
      } finally {
        if (!cancelled) setIsPreparingGallery(false);
      }
    })();
    prefetchPromiseRef.current = p;

    return () => {
      cancelled = true;
    };
  }, [result?.outputUrl, result?.mediaType, template?.title]);

  useEffect(() => {
    for (const [key, entry] of Object.entries(latestSlots.current)) {
      if (entry !== slotFiles[key]) URL.revokeObjectURL(entry.previewUrl);
    }
    latestSlots.current = slotFiles;
  }, [slotFiles]);

  useEffect(() => {
    return () => {
      stopPolling();
      Object.values(latestSlots.current).forEach((entry) => {
        if (entry?.previewUrl) URL.revokeObjectURL(entry.previewUrl);
      });
    };
  }, []);

  if (!template || !preset) return null;

  const filledCount = preset.slots.filter((s) => Boolean(slotFiles[s.key]?.file)).length;
  const remaining = preset.max_slots - filledCount;
  const acceptsFile = file => file.type.startsWith('image/') ||
    (preset.accept.includes('video/*') && file.type.startsWith('video/'));
  const canRender = remaining >= 0 && filledCount >= preset.min_slots && !isRendering;
  const activeGradeLabel =
    COLOR_GRADE_OPTIONS.find((g) => g.id === grade)?.label || 'Original';

  const handleAssignSlotFile = (slotKey, file) => {
    if (!file) return;
    if (!acceptsFile(file)) return setRenderError('Choose a supported photo.');
    const isVideo = file.type.startsWith('video/');
    const previewUrl = URL.createObjectURL(file);
    setSlotFiles((prev) => {
      return {
        ...prev,
        [slotKey]: { file, previewUrl, isVideo },
      };
    });
    setRenderError('');
  };

  const handleBatchPick = (fileList) => {
    const picked = Array.from(fileList || []);
    if (!picked.length) return;
    if (!picked.every(acceptsFile)) return setRenderError('Choose photos only for this template.');

    const emptySlots = preset.slots.filter((s) => !slotFiles[s.key]?.file);
    if (emptySlots.length === 0) {
      setRenderError(`Maximum ${preset.max_slots} photos already selected. Remove a photo to replace it.`);
      return;
    }

    const toAssign = picked.slice(0, Math.min(remaining, emptySlots.length));
    const additions = {};
    toAssign.forEach((file, index) => {
      additions[emptySlots[index].key] = {
        file, previewUrl: URL.createObjectURL(file), isVideo: file.type.startsWith('video/'),
      };
    });
    setSlotFiles(prev => ({ ...prev, ...additions }));

    if (picked.length > emptySlots.length) {
      setRenderError(`Limit is ${preset.max_slots} photos — added ${emptySlots.length} to fill the remaining slots.`);
    } else {
      setRenderError('');
    }
  };

  const handleClearSlot = (slotKey, e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    setRenderError('');
    setSlotFiles((prev) => {
      const next = { ...prev };

      delete next[slotKey];
      return next;
    });
  };

  const pollJobStatus = (jobId) => {
    stopPolling();
    let cancelled = false;
    let lastProgress = -1;
    let retries = 0;
    const pollAbort = new AbortController();
    pollTimerRef.current = {
      cancel: () => {
        cancelled = true;
        try { pollAbort.abort(); } catch (_) {}
      },
    };

    const formatCleanRenderError = (raw) => {
      const msg = String(raw || '').trim();
      if (!msg || /ffmpeg|bitrate=|kbits\/s|frame=|speed=/i.test(msg)) {
        return 'Video rendering timed out under heavy load. Please tap Generate Video to try again.';
      }
      return msg;
    };

    (async () => {
      while (!cancelled) {
        try {
          const res = await fetch(
            getApiUrl(`/api/hybrid-templates/jobs/${encodeURIComponent(jobId)}?wait=1&lastProgress=${lastProgress}`),
            { signal: pollAbort.signal }
          );
          if (cancelled) return;
          const json = await res.json().catch(() => ({}));
          if ((res.status === 404 || res.status >= 500) && retries < 4) {
            await new Promise(resolve => setTimeout(resolve, 500 * 2 ** retries++));
            continue;
          }
          if (!res.ok) {
            stopPolling();
            setIsRendering(false);
            setRenderError(formatCleanRenderError(json?.error || 'Lost connection to render job.'));
            return;
          }

          retries = 0;
          const nextProg = Number(json.progress) || 0;
          lastProgress = nextProg;
          setRenderProgress(nextProg);
          setRenderStageLabel(json.stageLabel || 'Rendering...');

          if (json.status === 'completed' && json.result) {
            stopPolling();
            setIsRendering(false);
            setRenderProgress(100);
            setResult({
              outputUrl: resolveUrl(json.result.outputUrl),
              mediaType: json.result.mediaType || preset.media_type,
              engineUsed: json.result.engineUsed || 'non_ai',
              renderTimeMs: json.result.renderTimeMs || 0,
              creditsUsed: json.result.creditsUsed || 0,
            });
            return;
          } else if (json.status === 'failed') {
            stopPolling();
            setIsRendering(false);
            setRenderError(formatCleanRenderError(json.error));
            return;
          }
        } catch (err) {
          if (cancelled || err?.name === 'AbortError') return;
          // Brief backoff on transient network hiccup before resuming long-poll
          await new Promise((r) => setTimeout(r, 1200));
        }
      }
    })();
  };

  const handleRender = async () => {
    if (!canRender) return;
    const signedIn = ensureSignedInOrRedirect({
      returnTab: 'templates',
      message: 'Please sign in first to generate this template.',
      reason: 'template_generate',
    });
    if (!signedIn) {
      onClose?.();
      return;
    }
    stopPolling();
    setOpenDropdown(null);
    setShowSignupGate(false);
    setIsRendering(true);
    setRenderProgress(4);
    setRenderStageLabel('Uploading photos...');
    setRenderError('');

    try {
      const formData = new FormData();
      formData.append('presetId', preset.id);
      formData.append('templateId', template.id || '');
      formData.append('aiEnhance', String(Boolean(isHybridCapable && useAiEnhance)));
      formData.append('grade', grade);
      formData.append('aspectRatio', aspectRatio);
      if (supportsFullHD && fullHD) formData.append('quality', 'fullHD');
      formData.append('outroEnabled', String(outroEnabled));
      formData.append('showTagline', String(showTagline));
      formData.append('fontStyle', fontStyle);
      formData.append('creditCost', String(Number(template?.credit_cost) || 0));
      formData.append('bpm', String(bpm));
      formData.append('beatsPerZoom', String(beatsPerZoom));
      formData.append('texts', JSON.stringify(texts));

      setRenderStageLabel('Optimizing & uploading photos...');
      const entries = preset.slots.map(slot => slotFiles[slot.key]).filter(entry => entry?.file);
      // Bound image decoding on phones while preserving slot order.
      for (let i = 0; i < entries.length; i += 2) {
        const batch = await Promise.all(entries.slice(i, i + 2).map(entry =>
          entry.isVideo ? entry.file : compressImageForUpload(entry.file, supportsFullHD && fullHD ? 2160 : 1600, 0.9)
        ));
        for (const file of batch) formData.append('files', file);
      }

      if (audioFile) {
        formData.append('audio', audioFile);
      }

      const headers = {};
      try {
        const { data } = await supabase.auth.getSession();
        const token = data?.session?.access_token;
        if (token) headers.Authorization = `Bearer ${token}`;
      } catch (_) {}

      const controller = new AbortController();
      uploadAbortRef.current = controller;

      const res = await fetch(getApiUrl('/api/hybrid-templates/render'), {
        method: 'POST',
        headers,
        body: formData,
        signal: controller.signal,
      });
      uploadAbortRef.current = null;

      if (res.status === 401) {
        setIsRendering(false);
        onClose?.();
        redirectToAuthForGeneration({
          returnTab: 'templates',
          message: 'Please sign in first to generate this template.',
          reason: 'template_generate',
        });
        return;
      }
      if (res.status === 402) {
        const json402 = await res.json().catch(() => ({}));
        setIsRendering(false);
        const store = useAppStore.getState();
        store.showToast?.(json402?.error || 'Insufficient Coins. Please top up to continue.', 'info');
        onClose?.();
        store.setActiveTab?.('pricing');
        return;
      }
      if (res.status === 413) {
        throw new Error('Selected photos exceed upload size limit. Please try fewer or smaller photos.');
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || `Could not start video generation (HTTP ${res.status}).`);
      }

      if (json.async && json.jobId) {
        setRenderStageLabel(json.stageLabel || 'Queued for rendering...');
        pollJobStatus(json.jobId);
      } else if (json.outputUrl) {
        setIsRendering(false);
        setResult({
          outputUrl: resolveUrl(json.outputUrl),
          mediaType: json.mediaType || preset.media_type,
          engineUsed: json.engineUsed || 'non_ai',
          renderTimeMs: json.renderTimeMs || 0,
          creditsUsed: json.creditsUsed || 0,
        });
      }
    } catch (err) {
      uploadAbortRef.current = null;
      setIsRendering(false);
      if (err?.name === 'AbortError') return;
      setRenderError(err?.message || 'Render failed. Please try again.');
    }
  };

  const buildDownloadMeta = () => {
    const ext = result?.mediaType === 'image' ? 'png' : 'mp4';
    const mime = result?.mediaType === 'image' ? 'image/png' : 'video/mp4';
    const safeName = String(template?.title || 'zerolens-edit')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const filename = `${safeName || 'zerolens-edit'}.${ext}`;
    const resolvedOutputUrl = resolveUrl(result?.outputUrl || '');
    const proxyUrl = getApiUrl(
      `/api/hybrid-templates/download?url=${encodeURIComponent(resolvedOutputUrl)}&filename=${encodeURIComponent(filename)}`
    );
    return { ext, mime, filename, proxyUrl, resolvedOutputUrl };
  };

  const triggerDirectDownload = (fileObj, filename, proxyUrl) => {
    if (fileObj) {
      const blobUrl = URL.createObjectURL(fileObj);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
      return;
    }
    const a = document.createElement('a');
    a.href = proxyUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownload = async () => {
    if (!result?.outputUrl || isSaving) return;

    // If guest is not signed in yet, pop up 1-click Free Google Sign-Up right on this page
    // while keeping their exact generated video ready to download right after sign-in!
    if (!isSignedIn) {
      setShowSignupGate(true);
      return;
    }

    const { mime, filename, proxyUrl, resolvedOutputUrl } = buildDownloadMeta();
    const actionLabel = result.mediaType === 'image' ? 'Save Image' : 'Save Video';
    const supportsNativeShare =
      isMobileDevice &&
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function';

    const buildSharePayload = (fileObj) =>
      // CRITICAL for iOS Safari: passing `title` alongside `files` hides "Save Video" / "Save Image"
      // and forces "Save to Files". Passing ONLY `{ files: [fileObj] }` guarantees Gallery / Photos!
      isIOSDevice
        ? { files: [fileObj] }
        : { files: [fileObj], title: template?.title || 'ZeroLens Video' };

    setIsSaving(true);
    setSaveMessage('');
    setGalleryNeedsTap(false);

    try {
      let readyFile = prefetchedFileRef.current;

      // FAST PATH (0ms — synchronous inside the user's tap gesture!):
      // File is already pre-fetched in memory, so navigator.share opens Gallery / "Save Video" reliably every time.
      if (supportsNativeShare && readyFile) {
        const canShareFiles =
          typeof navigator.canShare === 'function'
            ? navigator.canShare({ files: [readyFile] })
            : true;
        if (canShareFiles) {
          try {
            await navigator.share(buildSharePayload(readyFile));
            setSaveMessage(
              isIOSDevice
                ? `Tap "${actionLabel}" in the Share menu to save straight to Photos!`
                : 'Choose Photos / Gallery in the Share menu to save!'
            );
            return;
          } catch (shareErr) {
            if (shareErr?.name === 'AbortError') return;
            if (shareErr?.name === 'NotAllowedError' || shareErr?.name === 'InvalidStateError') {
              setGalleryNeedsTap(true);
              setSaveMessage(`Ready! Tap "Save to Gallery" once more to open "${actionLabel}".`);
              return;
            }
          }
        }
      }

      // If still pre-fetching, await the existing pre-fetch promise instead of double-downloading
      if (!readyFile && prefetchPromiseRef.current) {
        readyFile = await prefetchPromiseRef.current;
      }

      if (!readyFile) {
        try {
          let resp = await fetch(proxyUrl, { cache: 'no-store' });
          if (!resp.ok) resp = await fetch(resolvedOutputUrl, { cache: 'no-store' });
          if (resp.ok) {
            const blob = await resp.blob();
            const typedBlob = new Blob([blob], { type: mime });
            readyFile = new File([typedBlob], filename, { type: mime });
            prefetchedFileRef.current = readyFile;
          }
        } catch (_) {}
      }

      if (supportsNativeShare && readyFile) {
        const canShareFiles =
          typeof navigator.canShare === 'function'
            ? navigator.canShare({ files: [readyFile] })
            : true;
        if (canShareFiles) {
          try {
            await navigator.share(buildSharePayload(readyFile));
            setSaveMessage(
              isIOSDevice
                ? `Tap "${actionLabel}" in the Share menu to save straight to Photos!`
                : 'Choose Photos / Gallery in the Share menu to save!'
            );
            return;
          } catch (shareErr) {
            if (shareErr?.name === 'AbortError') return;
            // On mobile, if the async fetch expired the tap gesture (NotAllowedError),
            // NEVER silently dump to Files! Keep the file cached and prompt 1 instant tap for Gallery!
            setGalleryNeedsTap(true);
            setSaveMessage(`Video is ready! Tap once more to open "${actionLabel}" for your Gallery.`);
            return;
          }
        }
      }

      // Desktop (or mobile browsers without Web Share file support): clean direct download
      triggerDirectDownload(readyFile, filename, proxyUrl);
      setSaveMessage(
        isMobileDevice
          ? `Download started — open it and tap Share → "${actionLabel}" for Gallery.`
          : 'Download started!'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const toggleResultPlayback = () => {
    const v = resultVideoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().then(() => setIsResultPlaying(true)).catch(() => {});
    } else {
      v.pause();
      setIsResultPlaying(false);
    }
  };

  const remainingNeeded = Math.max(0, preset.min_slots - filledCount);

  const modalContent = (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={(e) => {
          if (e.target === e.currentTarget) handleSafeClose(e);
        }}
        className="fixed inset-0 z-[99999] flex items-end sm:items-center justify-center sm:p-5 bg-black/85 backdrop-blur-md"
      >
        <motion.div
          initial={{ y: 32, opacity: 0, scale: 0.98 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 24, opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            e.stopPropagation();
            if (openDropdown) setOpenDropdown(null);
          }}
          className="relative w-full max-w-2xl bg-[#0A0B0E] border-t sm:border border-[#2A2E3D] rounded-t-3xl sm:rounded-3xl shadow-[0_25px_80px_rgba(0,0,0,0.95)] flex flex-col max-h-[92dvh] sm:max-h-[90dvh] overflow-hidden"
        >
          {/* ── FIXED STICKY HEADER ── */}
          <div className="shrink-0 flex items-start justify-between gap-3 px-4 sm:px-6 pt-4 pb-3.5 border-b border-white/[0.08] bg-[#0A0B0E] relative z-30">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center flex-wrap gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border',
                    isHybridCapable
                      ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30'
                      : 'bg-[#D5FF40]/15 text-[#D5FF40] border-[#D5FF40]/35'
                  )}
                >
                  {isHybridCapable ? <Sparkles size={10} /> : <Zap size={10} />}
                  {isHybridCapable ? 'Pro Edit' : 'Free Template'}
                </span>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#A1A1AA]">
                  {preset.duration ? `${preset.duration} • HD MP4` : 'HD Export'}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-white tracking-tight truncate">
                {template.title || preset.title}
              </h3>
              <p className="text-xs text-[#A1A1AA] line-clamp-2">{preset.subtitle}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isRendering && (
                <button
                  type="button"
                  onClick={handleCancelRender}
                  onPointerUp={handleCancelRender}
                  className="h-10 px-3 rounded-full bg-red-500/20 hover:bg-red-500/30 border border-red-400/40 text-red-200 text-[11px] font-black uppercase tracking-wider flex items-center justify-center cursor-pointer touch-manipulation"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                onClick={handleSafeClose}
                onPointerUp={handleSafeClose}
                aria-label="Close template studio"
                className="relative z-40 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 text-white flex items-center justify-center transition-all shrink-0 cursor-pointer touch-manipulation"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* ── SCROLLABLE MIDDLE BODY ── */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-4 sm:px-6 py-4 space-y-5">
            {result ? (
              /* RESULT PREVIEW */
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row items-center gap-5">
                  <div
                    className={cn(
                      'relative rounded-2xl overflow-hidden bg-black border border-[#2A2E3D] shadow-2xl shrink-0',
                      aspectRatio === '16:9' && result.mediaType === 'video'
                        ? 'w-full sm:w-80 aspect-video'
                        : aspectRatio === '4:3' && result.mediaType === 'video'
                          ? 'w-full sm:w-72 aspect-[4/3]'
                          : aspectRatio === '1:1' && result.mediaType === 'video'
                            ? 'w-full sm:w-64 aspect-square'
                            : 'w-full sm:w-60 aspect-[9/16]'
                    )}
                  >
                    {result.mediaType === 'image' ? (
                      <img
                        src={result.outputUrl}
                        alt={template.title}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <>
                        <video
                          ref={resultVideoRef}
                          src={result.outputUrl}
                          controls
                          autoPlay
                          loop
                          playsInline
                          onPlay={() => setIsResultPlaying(true)}
                          onPause={() => setIsResultPlaying(false)}
                          className="w-full h-full object-contain"
                        />
                        <button
                          type="button"
                          data-zl-action="play"
                          onClick={toggleResultPlayback}
                          aria-label={isResultPlaying ? 'Pause preview' : 'Play preview'}
                          className="absolute bottom-3 right-3 w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
                        >
                          {isResultPlaying ? (
                            <Pause size={15} className="fill-current" />
                          ) : (
                            <Play size={15} className="fill-current translate-x-0.5" />
                          )}
                        </button>
                      </>
                    )}
                  </div>

                  <div className="flex-1 w-full space-y-3">
                    <div className="p-4 rounded-2xl bg-[#12141C] border border-white/10 space-y-2">
                      <div className="flex items-center gap-2 text-[#D5FF40] text-xs font-black uppercase tracking-wider">
                        <Check size={14} />
                        <span>Ready to Post</span>
                      </div>
                      <p className="text-xs text-[#A1A1AA]">
                        Engine: <strong className="text-white">ZeroLens Motion Engine</strong>
                      </p>
                      <p className="text-xs text-[#A1A1AA]">
                        Render Time:{' '}
                        <strong className="text-white">
                          {(result.renderTimeMs / 1000).toFixed(1)}s
                        </strong>{' '}
                        • Cost:{' '}
                        <strong className="text-[#D5FF40]">
                          {result.creditsUsed > 0 ? `${result.creditsUsed} Coins` : 'FREE'}
                        </strong>
                      </p>
                    </div>
                    {showSignupGate && (
                      <div className="p-4 rounded-2xl bg-gradient-to-br from-[#161925] to-[#0E1018] border border-[#D5FF40]/45 space-y-2.5 text-center">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D5FF40]/15 text-[#D5FF40] text-[10px] font-black uppercase tracking-wider">
                          <Sparkles size={11} />
                          <span>Free 1-Tap Sign Up</span>
                        </div>
                        <h4 className="text-sm font-black text-white">
                          Sign in with Google to save your video
                        </h4>
                        <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                          Your rendered video stays right here — sign in free with Google and download immediately.
                        </p>
                        <button
                          type="button"
                          disabled={googleAuthLoading}
                          onClick={handleGoogleSignUp}
                          className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-zinc-100 text-[#0A0B0E] text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition cursor-pointer disabled:opacity-60"
                        >
                          {googleAuthLoading ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <GoogleGIcon className="w-4 h-4 shrink-0" />
                          )}
                          <span>{googleAuthLoading ? 'Opening Google...' : 'Continue Free with Google'}</span>
                        </button>
                      </div>
                    )}
                    {saveMessage && (
                      <div className="p-3 rounded-xl bg-[#D5FF40]/10 border border-[#D5FF40]/30 text-xs text-[#D5FF40] font-medium">
                        {saveMessage}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* EDITOR CONTROLS */
              <>
                {/* 1. Photo Slots */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-white">1. Add your photos</span>
                    <span aria-live="polite" className="text-sm font-bold text-white tabular-nums">
                      {filledCount} / {preset.max_slots}
                    </span>
                  </div>
                  {preset.max_slots > 1 && (
                    <label className={cn(
                      'relative isolate flex min-h-[52px] w-full items-center justify-center gap-2 overflow-hidden rounded-xl px-4 py-3 text-sm font-bold touch-manipulation transition focus-within:ring-2 focus-within:ring-white',
                      remaining > 0
                        ? 'bg-[#D5FF40] text-black active:scale-[0.98] active:bg-[#bee634] hover:brightness-105'
                        : 'bg-white/10 text-white/70'
                    )}>
                      {remaining > 0 ? <Upload size={19} /> : <Check size={19} />}
                      {remaining <= 0 ? `All ${preset.max_slots} photos selected`
                        : `Select ${preset.min_slots === preset.max_slots ? '' : 'up to '}${remaining} ${remaining === 1 ? 'photo' : 'photos'}`}
                      <input
                        type="file"
                        multiple
                        disabled={remaining <= 0}
                        accept={preset.accept || 'image/*'}
                        className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
                        onChange={event => {
                          handleBatchPick(event.currentTarget.files);
                          event.currentTarget.value = '';
                        }}
                      />
                    </label>
                  )}

                  <div
                    className={cn(
                      'grid',
                      preset.slots.length === 1
                        ? 'grid-cols-1 max-w-[220px] gap-2'
                        : isMemoryCollage
                          ? 'grid-cols-3 min-[420px]:grid-cols-4 sm:grid-cols-5 gap-2'
                          : 'grid-cols-3 sm:grid-cols-3 gap-2'
                    )}
                  >
                    {preset.slots.map((slot, slotIdx) => {
                      const entry = slotFiles[slot.key];
                      return (
                        <div key={slot.key} className="min-w-0">
                          <div
                            className={cn(
                              'relative isolate rounded-lg sm:rounded-xl border border-dashed overflow-hidden transition group touch-manipulation focus-within:border-white',
                              isMemoryCollage ? 'aspect-square sm:aspect-[4/3]' : 'aspect-[4/3]',
                              entry
                                ? 'border-[#D5FF40]/70 bg-black'
                                : 'border-[#2A2E3D] bg-[#12141C] hover:border-[#D5FF40]/50'
                            )}
                          >
                            <input
                              type="file"
                              aria-label={`${entry ? 'Replace' : 'Add'} photo ${slotIdx + 1} - ${slot.label}`}
                              accept={slot.accept || preset.accept || 'image/*'}
                              className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleAssignSlotFile(slot.key, f);
                                e.target.value = '';
                              }}
                            />

                            {entry ? (
                              <>
                                {entry.isVideo ? (
                                  <video
                                    src={entry.previewUrl}
                                    muted
                                    loop
                                    autoPlay
                                    playsInline
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <img
                                    src={entry.previewUrl}
                                    alt={slot.label}
                                    className="w-full h-full object-cover"
                                  />
                                )}
                                <div className="hidden sm:flex absolute inset-x-0 bottom-0 p-1 bg-gradient-to-t from-black/90 to-transparent items-center">
                                  <span className="text-[9px] font-bold text-white truncate">
                                    {slot.label}
                                  </span>
                                </div>
                              </>
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center p-1 sm:p-2 text-center gap-0.5 sm:gap-1">
                                <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-md sm:rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-[#D5FF40] group-hover:scale-105 transition">
                                  {preset.media_type === 'image' ? (
                                    <ImageIcon size={11} className="sm:w-3.5 sm:h-3.5" />
                                  ) : (
                                    <Upload size={11} className="sm:w-3.5 sm:h-3.5" />
                                  )}
                                </div>
                                <span className="text-[9px] sm:text-[10px] font-bold text-white/85 leading-none">
                                  <span className="sm:hidden">{slotIdx + 1}</span>
                                  <span className="hidden sm:inline">{slot.label}</span>
                                </span>
                              </div>
                            )}
                          </div>
                          {entry && (
                            <button
                              type="button"
                              onClick={(event) => handleClearSlot(slot.key, event)}
                              className="mt-1 flex min-h-[44px] w-full items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 text-[11px] font-semibold text-white/90 touch-manipulation hover:bg-red-500/20 active:bg-red-500/30"
                              aria-label={`Remove photo ${slotIdx + 1} - ${slot.label}`}
                            >
                              <X size={15} aria-hidden="true" />
                              Remove
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Clean Visual Aspect Ratio Selector */}
                {supportsFullHD && (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={fullHD} disabled={isRendering}
                      onChange={event => setFullHD(event.target.checked)} />
                    Higher resolution (up to 1920 px, slower export)
                  </label>
                )}
                {((isMemoryCollage && !isMemoryGrid) || isInfiniteZoom) && (
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-wider text-white block">
                      2. Aspect Ratio
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {ASPECT_OPTIONS.map((ar) => {
                        const selected = aspectRatio === ar.id;
                        return (
                          <button
                            key={ar.id}
                            type="button"
                            onClick={() => setAspectRatio(ar.id)}
                            className={cn(
                              'py-2.5 px-2 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition cursor-pointer',
                              selected
                                ? 'bg-[#D5FF40]/12 border-[#D5FF40] text-[#D5FF40] shadow-[0_0_14px_rgba(213,255,64,0.12)]'
                                : 'bg-[#12141C] border-[#2A2E3D] text-[#A1A1AA] hover:border-white/25 hover:text-white'
                            )}
                          >
                            <div
                              className={cn(
                                'rounded-[3px] border-[1.5px]',
                                selected ? 'border-[#D5FF40] bg-[#D5FF40]/20' : 'border-[#94A3B8]/70'
                              )}
                              style={{ width: ar.w, height: ar.h }}
                            />
                            <div className="text-center leading-none">
                              <span className="text-[11px] font-black block">{ar.label}</span>
                              <span className="text-[9px] text-white/45 block mt-0.5">{ar.sub}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3. Music & Color Grade Dropdowns (Clarity Popups for Mobile & Desktop) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Music Upload */}
                  {(isMemoryCollage || isInfiniteZoom) && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-black uppercase tracking-wider text-[#A1A1AA] flex items-center gap-1.5">
                        <Music size={12} className="text-[#D5FF40]" />
                        <span>Background Music (Optional)</span>
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          ref={audioInputRef}
                          type="file"
                          accept="audio/mpeg,audio/wav,audio/mp4,audio/aac,audio/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) setAudioFile(f);
                            e.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => audioInputRef.current?.click()}
                          className="flex-1 h-10 px-3 rounded-xl bg-[#12141C] border border-[#2A2E3D] hover:border-[#D5FF40]/60 text-xs text-white flex items-center justify-between gap-2 transition cursor-pointer min-w-0"
                        >
                          <span className="truncate">
                            {audioFile
                              ? audioFile.name
                              : preset.id === 'infinite_memory_zoom'
                                ? 'Trending Song Included (Tap to Replace)'
                                : 'Choose MP3 / WAV / M4A'}
                          </span>
                          <Upload size={13} className="text-[#D5FF40] shrink-0" />
                        </button>
                        {audioFile && (
                          <button
                            type="button"
                            onClick={() => setAudioFile(null)}
                            className="h-10 w-10 rounded-xl bg-red-500/15 hover:bg-red-500/30 border border-red-500/30 text-red-300 flex items-center justify-center shrink-0 cursor-pointer"
                            title="Remove music"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Color Grade Clarity Dropdown Popup */}
                  <div className="space-y-1.5 relative">
                    <label className="text-[11px] font-black uppercase tracking-wider text-[#A1A1AA] flex items-center gap-1.5">
                      <Sliders size={12} className="text-[#D5FF40]" />
                      <span>Color Grade</span>
                    </label>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenDropdown((prev) => (prev === 'grade' ? null : 'grade'));
                      }}
                      className="w-full h-10 px-3 rounded-xl bg-[#12141C] border border-[#2A2E3D] hover:border-[#D5FF40]/60 text-xs font-bold text-white flex items-center justify-between gap-2 transition cursor-pointer"
                    >
                      <span>{activeGradeLabel}</span>
                      <ChevronDown
                        size={14}
                        className={cn(
                          'text-[#94A3B8] transition-transform',
                          openDropdown === 'grade' && 'rotate-180 text-[#D5FF40]'
                        )}
                      />
                    </button>

                    <AnimatePresence>
                      {openDropdown === 'grade' && (
                        <motion.div
                          initial={{ opacity: 0, y: 6, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 6, scale: 0.98 }}
                          transition={{ duration: 0.14 }}
                          onClick={(e) => e.stopPropagation()}
                          className="absolute left-0 right-0 bottom-full mb-1.5 z-40 rounded-2xl bg-[#141722] border border-[#2E3446] shadow-[0_18px_45px_rgba(0,0,0,0.85)] p-1.5 space-y-0.5"
                        >
                          {COLOR_GRADE_OPTIONS.map((opt) => {
                            const active = grade === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  setGrade(opt.id);
                                  setOpenDropdown(null);
                                }}
                                className={cn(
                                  'w-full px-3 py-2 rounded-xl text-left text-xs font-bold flex items-center justify-between transition cursor-pointer',
                                  active
                                    ? 'bg-[#D5FF40]/15 text-[#D5FF40]'
                                    : 'text-white/85 hover:bg-white/[0.06]'
                                )}
                              >
                                <span>{opt.label}</span>
                                {active && <Check size={13} className="text-[#D5FF40]" />}
                              </button>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* 4. Optional Creative Tagline & Font Style */}
                {Array.isArray(preset.text_fields) && preset.text_fields.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-[#12141C] border border-white/[0.08] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-white">
                        3. Tagline Text (Optional)
                      </span>
                      <label className="inline-flex items-center gap-2 text-[11px] font-bold text-[#A1A1AA] cursor-pointer">
                        <span>{showTagline ? 'On' : 'Off'}</span>
                        <input
                          type="checkbox"
                          checked={showTagline}
                          onChange={(e) => setShowTagline(e.target.checked)}
                          className="w-4 h-4 accent-[#D5FF40] rounded cursor-pointer"
                        />
                      </label>
                    </div>

                    {showTagline && (
                      <>
                        {/* Creative Font Style Dropdown */}
                        <div className="relative space-y-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] block">
                            Creative Font Style
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenDropdown((prev) => (prev === 'font' ? null : 'font'));
                            }}
                            className="w-full h-10 px-3 rounded-xl bg-[#0A0B0E] border border-[#2A2E3D] hover:border-[#D5FF40]/60 text-xs font-bold text-white flex items-center justify-between gap-2 transition cursor-pointer"
                          >
                            <span>
                              {TAGLINE_FONT_STYLES.find((f) => f.id === fontStyle)?.label || 'Editorial Serif + Script'}
                            </span>
                            <ChevronDown
                              size={14}
                              className={cn(
                                'text-[#94A3B8] transition-transform',
                                openDropdown === 'font' && 'rotate-180 text-[#D5FF40]'
                              )}
                            />
                          </button>
                          <AnimatePresence>
                            {openDropdown === 'font' && (
                              <motion.div
                                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                                transition={{ duration: 0.14 }}
                                onClick={(e) => e.stopPropagation()}
                                className="absolute left-0 right-0 bottom-full mb-1.5 z-40 rounded-2xl bg-[#141722] border border-[#2E3446] shadow-[0_18px_45px_rgba(0,0,0,0.85)] p-1.5 space-y-0.5"
                              >
                                {TAGLINE_FONT_STYLES.map((opt) => {
                                  const active = fontStyle === opt.id;
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() => {
                                        setFontStyle(opt.id);
                                        setOpenDropdown(null);
                                      }}
                                      className={cn(
                                        'w-full px-3 py-2 rounded-xl text-left flex items-center justify-between transition cursor-pointer',
                                        active
                                          ? 'bg-[#D5FF40]/15 text-[#D5FF40]'
                                          : 'text-white/85 hover:bg-white/[0.06]'
                                      )}
                                    >
                                      <div>
                                        <span className="text-xs font-bold block">{opt.label}</span>
                                        <span className="text-[10px] text-white/45 block">{opt.preview}</span>
                                      </div>
                                      {active && <Check size={13} className="text-[#D5FF40]" />}
                                    </button>
                                  );
                                })}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {preset.text_fields.map((field) => (
                            <div key={field.key} className="space-y-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                                {field.label}
                              </span>
                              <input
                                type="text"
                                value={texts[field.key] ?? ''}
                                onChange={(e) =>
                                  setTexts((prev) => ({ ...prev, [field.key]: e.target.value }))
                                }
                                placeholder={field.placeholder}
                                maxLength={60}
                                className="w-full h-10 px-3 rounded-xl bg-[#0A0B0E] border border-[#2A2E3D] focus:border-[#D5FF40] outline-none text-xs text-white placeholder:text-white/30"
                              />
                            </div>
                          ))}
                        </div>
                      </>
                    )}

                    {isMemoryCollage && (
                      <label className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06] cursor-pointer">
                        <span className="text-[11px] font-bold text-white/85">
                          Include Darkened Ending Fade
                        </span>
                        <input
                          type="checkbox"
                          checked={outroEnabled}
                          onChange={(e) => setOutroEnabled(e.target.checked)}
                          className="w-4 h-4 accent-[#D5FF40] rounded cursor-pointer"
                        />
                      </label>
                    )}
                  </div>
                )}

                {showSignupGate && (
                  <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#161925] to-[#0E1018] border border-[#D5FF40]/45 space-y-3 text-center">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D5FF40]/15 text-[#D5FF40] text-[10px] font-black uppercase tracking-wider">
                      <Sparkles size={11} />
                      <span>Free Account • Unlimited Templates</span>
                    </div>
                    <h4 className="text-base font-black text-white">
                      Sign in free to save your video!
                    </h4>
                    <p className="text-xs text-[#A1A1AA] max-w-sm mx-auto leading-relaxed">
                      Sign up free with Google in 1 tap to unlock unlimited free video templates and save all your exports.
                    </p>
                    <button
                      type="button"
                      disabled={googleAuthLoading}
                      onClick={handleGoogleSignUp}
                      className="w-full max-w-xs mx-auto py-3 px-4 rounded-xl bg-white hover:bg-zinc-100 text-[#0A0B0E] text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2.5 shadow-lg transition cursor-pointer disabled:opacity-60"
                    >
                      {googleAuthLoading ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <GoogleGIcon className="w-4 h-4 shrink-0" />
                      )}
                      <span>{googleAuthLoading ? 'Opening Google...' : 'Sign Up Free with Google'}</span>
                    </button>
                  </div>
                )}

                {renderError && (
                  <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>{renderError}</span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* ── FIXED STICKY BOTTOM BAR (Always visible on Mobile & Desktop) ── */}
          <div className="shrink-0 border-t border-white/[0.08] bg-[#0A0B0E]/95 backdrop-blur-md px-4 sm:px-6 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] space-y-2.5">
            {isRendering && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white flex items-center gap-2 truncate">
                    <Loader2 size={13} className="text-[#D5FF40] animate-spin shrink-0" />
                    <span className="truncate">{renderStageLabel || 'Rendering video...'}</span>
                  </span>
                  <span className="font-mono font-bold text-[#D5FF40] shrink-0">
                    {renderProgress}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#D5FF40] transition-all duration-300"
                    style={{ width: `${Math.max(4, renderProgress)}%` }}
                  />
                </div>
              </div>
            )}

            {result ? (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="py-3 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
                >
                  <RefreshCw size={13} />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  data-zl-action="generate"
                  disabled={isSaving}
                  onClick={handleDownload}
                  className="flex-1 min-h-[44px] py-3 px-5 rounded-xl text-xs sm:text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
                >
                  {isSaving || (isMobileDevice && isPreparingGallery && !prefetchedFileRef.current) ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Download size={15} />
                  )}
                  <span>
                    {isSaving
                      ? 'Opening Gallery...'
                      : isMobileDevice && isPreparingGallery && !prefetchedFileRef.current
                        ? 'Preparing for Gallery...'
                        : isMobileDevice && galleryNeedsTap
                          ? 'Tap to Save to Gallery'
                          : isMobileDevice
                            ? `Save ${result.mediaType === 'image' ? 'Photo' : 'Video'} to Gallery`
                            : `Download ${result.mediaType === 'image' ? 'HD Photo' : 'HD Video (MP4)'}`}
                  </span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-zl-action="generate"
                disabled={!canRender || isRendering}
                onClick={handleRender}
                className="w-full py-3.5 px-5 rounded-2xl text-xs sm:text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer touch-manipulation disabled:opacity-60"
              >
                {isRendering ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Rendering... ({renderProgress}%)</span>
                  </>
                ) : (
                  <>
                    <Film size={15} />
                    <span>
                      {remainingNeeded > 0
                        ? `Add ${remainingNeeded} More ${remainingNeeded === 1 ? 'Photo' : 'Photos'} to Generate`
                        : 'Generate Video • Free'}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
