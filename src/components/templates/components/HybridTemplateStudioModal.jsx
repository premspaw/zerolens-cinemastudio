import React, { useState, useEffect, useMemo, useRef } from 'react';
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
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import {
  HYBRID_EDIT_PRESETS_CLIENT,
  COLOR_GRADE_OPTIONS,
} from '../templatesConstants';
import { cn } from '../../../lib/utils';

const BPM_OPTIONS = [90, 105, 120, 128, 140];

export function HybridTemplateStudioModal({ template, onClose }) {
  const preset = useMemo(() => {
    if (!template) return null;
    if (template.edit_preset && HYBRID_EDIT_PRESETS_CLIENT[template.edit_preset]) {
      return HYBRID_EDIT_PRESETS_CLIENT[template.edit_preset];
    }
    return template.media_type === 'image'
      ? HYBRID_EDIT_PRESETS_CLIENT.editorial_photo_edit
      : HYBRID_EDIT_PRESETS_CLIENT.infinite_photo_zoom;
  }, [template]);

  const isMemoryCollage =
    preset?.id === 'memory_zoom_collage' || preset?.id === 'infinite_memory_zoom';
  const isInfiniteZoom = preset?.id === 'infinite_photo_zoom';
  const isHybridCapable =
    template?.engine_mode === 'hybrid' || preset?.engine_mode === 'hybrid';

  const [slotFiles, setSlotFiles] = useState({});
  const [audioFile, setAudioFile] = useState(null);
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [outroEnabled, setOutroEnabled] = useState(true);
  const [bpm, setBpm] = useState(120);
  const [beatsPerZoom, setBeatsPerZoom] = useState(4);
  const [texts, setTexts] = useState({});
  const [grade, setGrade] = useState('original');
  const [useAiEnhance, setUseAiEnhance] = useState(false);

  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderStageLabel, setRenderStageLabel] = useState('');
  const [renderError, setRenderError] = useState('');
  const [result, setResult] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  const batchInputRef = useRef(null);
  const audioInputRef = useRef(null);
  const slotInputRefs = useRef({});
  const pollTimerRef = useRef(null);
  const prefetchedFileRef = useRef(null); // Pre-fetched File so mobile navigator.share stays inside user gesture!

  const isMobileDevice = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  }, []);

  const stopPolling = () => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!template || !preset) return;
    stopPolling();
    setSlotFiles((prev) => {
      Object.values(prev).forEach((entry) => {
        if (entry?.previewUrl) URL.revokeObjectURL(entry.previewUrl);
      });
      return {};
    });
    setAudioFile(null);
    setAspectRatio(
      preset.id === 'infinite_memory_zoom'
        ? '4:3'
        : preset.id === 'infinite_photo_zoom' || preset.id === 'memory_zoom_collage'
          ? '16:9'
          : '9:16'
    );
    setOutroEnabled(true);
    setBpm(120);
    setBeatsPerZoom(4);
    setTexts({
      ...(preset.default_texts || {}),
      ...(template.default_texts || {}),
    });
    setGrade(template.default_grade || preset.default_grade || 'original');
    setUseAiEnhance(false);
    setRenderProgress(0);
    setRenderStageLabel('');
    setRenderError('');
    setResult(null);
    setSaveMessage('');
    prefetchedFileRef.current = null;
  }, [template?.id, preset?.id]);

  // Pre-fetch rendered media into a local File right when result arrives so mobile
  // "Save to Gallery" (Web Share API) triggers synchronously within the tap gesture!
  useEffect(() => {
    prefetchedFileRef.current = null;
    setSaveMessage('');
    if (!result?.outputUrl) return undefined;

    let cancelled = false;
    const ext = result.mediaType === 'image' ? 'png' : 'mp4';
    const mime = result.mediaType === 'image' ? 'image/png' : 'video/mp4';
    const safeName = String(template?.title || 'zerolens-edit')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const filename = `${safeName || 'zerolens-edit'}.${ext}`;
    const proxyUrl = getApiUrl(
      `/api/hybrid-templates/download?url=${encodeURIComponent(result.outputUrl)}&filename=${encodeURIComponent(filename)}`
    );

    (async () => {
      try {
        let resp = await fetch(proxyUrl);
        if (!resp.ok) resp = await fetch(result.outputUrl);
        if (!resp.ok || cancelled) return;
        const blob = await resp.blob();
        if (cancelled) return;
        const typedBlob = blob.type ? blob : new Blob([blob], { type: mime });
        prefetchedFileRef.current = new File([typedBlob], filename, { type: mime });
      } catch (_) {}
    })();

    return () => {
      cancelled = true;
    };
  }, [result?.outputUrl, result?.mediaType, template?.title]);

  useEffect(() => {
    return () => {
      stopPolling();
      Object.values(slotFiles).forEach((entry) => {
        if (entry?.previewUrl) URL.revokeObjectURL(entry.previewUrl);
      });
    };
  }, []);

  if (!template || !preset) return null;

  const filledCount = preset.slots.filter((s) => Boolean(slotFiles[s.key]?.file)).length;
  const canRender = filledCount >= preset.min_slots && !isRendering;

  const handleAssignSlotFile = (slotKey, file) => {
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const previewUrl = URL.createObjectURL(file);
    setSlotFiles((prev) => {
      if (prev[slotKey]?.previewUrl) URL.revokeObjectURL(prev[slotKey].previewUrl);
      return {
        ...prev,
        [slotKey]: { file, previewUrl, isVideo },
      };
    });
    setRenderError('');
  };

  const handleBatchPick = (fileList) => {
    const picked = Array.from(fileList || []).filter(
      (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
    );
    if (!picked.length) return;
    setSlotFiles((prev) => {
      const next = { ...prev };
      let fileIdx = 0;
      for (const slot of preset.slots) {
        if (fileIdx >= picked.length) break;
        if (!next[slot.key]) {
          const f = picked[fileIdx++];
          next[slot.key] = {
            file: f,
            previewUrl: URL.createObjectURL(f),
            isVideo: f.type.startsWith('video/'),
          };
        }
      }
      if (fileIdx === 0) {
        picked.slice(0, preset.slots.length).forEach((f, idx) => {
          const key = preset.slots[idx].key;
          if (next[key]?.previewUrl) URL.revokeObjectURL(next[key].previewUrl);
          next[key] = {
            file: f,
            previewUrl: URL.createObjectURL(f),
            isVideo: f.type.startsWith('video/'),
          };
        });
      }
      return next;
    });
    setRenderError('');
  };

  const handleClearSlot = (slotKey, e) => {
    e?.stopPropagation();
    setSlotFiles((prev) => {
      const next = { ...prev };
      if (next[slotKey]?.previewUrl) URL.revokeObjectURL(next[slotKey].previewUrl);
      delete next[slotKey];
      return next;
    });
  };

  const pollJobStatus = (jobId) => {
    stopPolling();
    pollTimerRef.current = setInterval(async () => {
      try {
        const res = await fetch(getApiUrl(`/api/hybrid-templates/jobs/${encodeURIComponent(jobId)}`));
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          stopPolling();
          setIsRendering(false);
          setRenderError(json?.error || 'Lost connection to render job.');
          return;
        }

        setRenderProgress(Number(json.progress) || 0);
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
        } else if (json.status === 'failed') {
          stopPolling();
          setIsRendering(false);
          setRenderError(json.error || 'Render failed. Please try again.');
        }
      } catch {
        // Transient network hiccup — keep polling
      }
    }, 800);
  };

  const handleRender = async () => {
    if (!canRender) return;
    stopPolling();
    setIsRendering(true);
    setRenderProgress(4);
    setRenderStageLabel('Uploading photos to render queue...');
    setRenderError('');

    try {
      const formData = new FormData();
      formData.append('presetId', preset.id);
      formData.append('templateId', template.id || '');
      formData.append('aiEnhance', String(Boolean(isHybridCapable && useAiEnhance)));
      formData.append('grade', grade);
      formData.append('aspectRatio', aspectRatio);
      formData.append('outroEnabled', String(outroEnabled));
      formData.append('outroBrandText', texts?.brandText || '');
      formData.append('bpm', String(bpm));
      formData.append('beatsPerZoom', String(beatsPerZoom));
      formData.append('texts', JSON.stringify(texts));

      for (const slot of preset.slots) {
        const entry = slotFiles[slot.key];
        if (entry?.file) {
          formData.append('files', entry.file);
        }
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

      const res = await fetch(getApiUrl('/api/hybrid-templates/render'), {
        method: 'POST',
        headers,
        body: formData,
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Could not queue this template render.');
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
      setIsRendering(false);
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
    const proxyUrl = getApiUrl(
      `/api/hybrid-templates/download?url=${encodeURIComponent(result?.outputUrl || '')}&filename=${encodeURIComponent(filename)}`
    );
    return { ext, mime, filename, proxyUrl };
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
    // Same-origin attachment fallback (never blocked on mobile or desktop)
    const a = document.createElement('a');
    a.href = proxyUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Primary Save handler:
  // On mobile (iOS & Android): opens native Share Sheet with the video File so tapping
  // "Save Video" / "Save to Photos" saves directly to the Phone Gallery (not Files)!
  // On desktop: triggers instant direct download.
  const handleDownload = async () => {
    if (!result?.outputUrl || isSaving) return;
    const { mime, filename, proxyUrl } = buildDownloadMeta();
    setIsSaving(true);
    setSaveMessage('');

    try {
      let readyFile = prefetchedFileRef.current;

      // 1. If mobile & file is already pre-fetched, invoke native Share Sheet IMMEDIATELY
      //    (preserves iOS/Android user-gesture activation so "Save Video -> Gallery" works!)
      if (isMobileDevice && readyFile && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const canShareFiles =
          typeof navigator.canShare === 'function'
            ? navigator.canShare({ files: [readyFile] })
            : true;
        if (canShareFiles) {
          try {
            await navigator.share({
              files: [readyFile],
              title: template?.title || 'ZeroLens Video',
            });
            setSaveMessage('Opened Share Sheet — tap "Save Video" to save to Gallery!');
            return;
          } catch (shareErr) {
            if (shareErr?.name === 'AbortError') return;
          }
        }
      }

      // 2. If not pre-fetched yet, fetch via same-origin download proxy
      if (!readyFile) {
        try {
          let resp = await fetch(proxyUrl);
          if (!resp.ok) resp = await fetch(result.outputUrl);
          if (resp.ok) {
            const blob = await resp.blob();
            const typedBlob = blob.type ? blob : new Blob([blob], { type: mime });
            readyFile = new File([typedBlob], filename, { type: mime });
            prefetchedFileRef.current = readyFile;
          }
        } catch (_) {}
      }

      // 3. Try native mobile share once fetched (works on Android Chrome & newer Safari)
      if (isMobileDevice && readyFile && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const canShareFiles =
          typeof navigator.canShare === 'function'
            ? navigator.canShare({ files: [readyFile] })
            : true;
        if (canShareFiles) {
          try {
            await navigator.share({
              files: [readyFile],
              title: template?.title || 'ZeroLens Video',
            });
            setSaveMessage('Tap "Save Video" in the menu to save to your Gallery!');
            return;
          } catch (shareErr) {
            if (shareErr?.name === 'AbortError') return;
          }
        }
      }

      // 4. Direct download fallback (Desktop or browsers without Web Share Files)
      triggerDirectDownload(readyFile, filename, proxyUrl);
      setSaveMessage(
        isMobileDevice
          ? 'Download started — if it opens in Files, tap Share → Save Video for Gallery.'
          : 'Download started!'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-[130] flex items-center justify-center p-2.5 sm:p-5 bg-black/85 backdrop-blur-md overflow-y-auto"
      >
        <motion.div
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.96, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-2xl bg-[#0C0C0E] border border-[#2A2E3D] rounded-3xl p-4 sm:p-6 shadow-[0_25px_70px_rgba(0,0,0,0.95)] my-auto max-h-[92dvh] overflow-y-auto custom-scrollbar space-y-5"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-[#2A2E3D] pb-3.5">
            <div className="space-y-1">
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
                  {isHybridCapable ? 'Pro Edit • Optional AI' : 'Instant Template • Free'}
                </span>
                <span className="text-[10px] font-mono uppercase tracking-wider text-white/40">
                  {isInfiniteZoom ? 'Borderless • Ease-In-Out • Beat Sync' : preset.media_type === 'image' ? '9:16 Photo Edit' : '9:16 Reel'}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
                {template.title || preset.title}
              </h3>
              <p className="text-xs text-[#C0C2B8]">{preset.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>

          {/* RESULT VIEW */}
          {result ? (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-center gap-5">
                <div
                  className={cn(
                    'rounded-2xl overflow-hidden bg-black border border-[#2A2E3D] shadow-2xl shrink-0',
                    aspectRatio === '16:9' && result.mediaType === 'video'
                      ? 'w-full sm:w-80 aspect-video'
                      : 'w-full sm:w-64 aspect-[9/16]'
                  )}
                >
                  {result.mediaType === 'image' ? (
                    <img
                      src={result.outputUrl}
                      alt={template.title}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <video
                      src={result.outputUrl}
                      controls
                      autoPlay
                      loop
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>

                <div className="flex-1 w-full space-y-4">
                  <div className="p-3.5 rounded-2xl bg-[#14161F] border border-[#2A2E3D] space-y-2">
                    <div className="flex items-center gap-2 text-[#D5FF40] text-xs font-black uppercase tracking-wider">
                      <Check size={14} />
                      <span>Ready to Post</span>
                    </div>
                    <p className="text-xs text-[#C0C2B8]">
                      Engine:{' '}
                      <strong className="text-white">
                        {result.engineUsed === 'hybrid_ai'
                          ? 'AI Enhanced + Motion'
                          : 'ZeroLens Motion Engine'}
                      </strong>
                    </p>
                    <p className="text-xs text-[#C0C2B8]">
                      Render Time:{' '}
                      <strong className="text-white">
                        {(result.renderTimeMs / 1000).toFixed(1)}s
                      </strong>{' '}
                      • Cost:{' '}
                      <strong className="text-[#D5FF40]">
                        {result.creditsUsed > 0 ? `${result.creditsUsed} Shorts` : 'FREE (0 Shorts)'}
                      </strong>
                    </p>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={handleDownload}
                      className="w-full py-3 px-4 rounded-xl bg-[#D5FF40] hover:bg-[#c5ef35] text-[#0C0C0E] text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer shadow-[0_0_20px_rgba(213,255,64,0.25)] disabled:opacity-60"
                    >
                      {isSaving ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
                      <span>
                        {isSaving
                          ? 'Preparing...'
                          : isMobileDevice
                            ? `Save ${result.mediaType === 'image' ? 'Photo' : 'Video'} to Gallery`
                            : `Download ${result.mediaType === 'image' ? 'HD Photo' : 'HD Video (MP4)'}`}
                      </span>
                    </button>
                    {saveMessage && (
                      <p className="text-[11px] text-[#D5FF40] text-center font-medium">
                        {saveMessage}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => setResult(null)}
                      className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <RefreshCw size={13} />
                      <span>Tweak & Re-Render</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* EDITOR VIEW */
            <div className="space-y-5">
              {/* 1. Hybrid Engine Mode Toggle */}
              {isHybridCapable && (
                <div className="p-3 rounded-2xl bg-[#14161F] border border-[#2A2E3D] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-white/80">
                      Processing Mode
                    </span>
                    <span className="text-[10px] font-mono text-[#C0C2B8]">
                      Use AI only if you want studio relighting
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setUseAiEnhance(false)}
                      className={cn(
                        'py-2.5 px-3 rounded-xl border text-left transition cursor-pointer',
                        !useAiEnhance
                          ? 'bg-[#D5FF40]/15 border-[#D5FF40] text-white'
                          : 'bg-black/40 border-[#2A2E3D] text-[#C0C2B8] hover:border-white/25'
                      )}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-black text-[#D5FF40]">
                        <Zap size={12} />
                        <span>Instant • Free</span>
                      </div>
                      <p className="text-[10px] text-white/60 mt-0.5">
                        Free Trial • 0 Shorts credits
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseAiEnhance(true)}
                      className={cn(
                        'py-2.5 px-3 rounded-xl border text-left transition cursor-pointer',
                        useAiEnhance
                          ? 'bg-cyan-500/15 border-cyan-400 text-white'
                          : 'bg-black/40 border-[#2A2E3D] text-[#C0C2B8] hover:border-white/25'
                      )}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-black text-cyan-300">
                        <Sparkles size={12} />
                        <span>AI Enhanced</span>
                      </div>
                      <p className="text-[10px] text-white/60 mt-0.5">
                        AI studio polish ({preset.ai_credit_cost || 1.5} Shorts)
                      </p>
                    </button>
                  </div>
                </div>
              )}

              {/* 2. Media Slots */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase tracking-wider text-white">
                    1. Add Your {isInfiniteZoom ? '16:9 Photos' : preset.media_type === 'image' ? 'Photo' : 'Photos or Videos'} ({filledCount}/{preset.max_slots})
                  </label>
                  {preset.max_slots > 2 && (
                    <>
                      <input
                        ref={batchInputRef}
                        type="file"
                        multiple
                        accept={preset.accept || 'image/*'}
                        className="hidden"
                        onChange={(e) => {
                          handleBatchPick(e.target.files);
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => batchInputRef.current?.click()}
                        className="text-[11px] font-bold text-[#D5FF40] hover:underline cursor-pointer"
                      >
                        + Select Multiple Photos
                      </button>
                    </>
                  )}
                </div>

                <div
                  className={cn(
                    'grid gap-2.5',
                    preset.slots.length === 1
                      ? 'grid-cols-1 max-w-[220px]'
                      : isMemoryCollage
                        ? 'grid-cols-2 sm:grid-cols-5'
                        : isInfiniteZoom
                          ? 'grid-cols-2 sm:grid-cols-3'
                          : 'grid-cols-2'
                  )}
                >
                  {preset.slots.map((slot) => {
                    const entry = slotFiles[slot.key];
                    return (
                      <div
                        key={slot.key}
                        onClick={() => slotInputRefs.current[slot.key]?.click()}
                        className={cn(
                          'relative rounded-2xl border border-dashed overflow-hidden transition cursor-pointer group',
                          isInfiniteZoom ? 'aspect-video' : 'aspect-[4/5]',
                          entry
                            ? 'border-[#D5FF40]/60 bg-black'
                            : 'border-[#2A2E3D] bg-[#14161F]/70 hover:border-[#D5FF40]/50 hover:bg-[#14161F]'
                        )}
                      >
                        <input
                          ref={(el) => {
                            slotInputRefs.current[slot.key] = el;
                          }}
                          type="file"
                          accept={slot.accept || preset.accept || 'image/*,video/*'}
                          className="hidden"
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
                            <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/90 via-black/40 to-transparent flex items-center justify-between">
                              <span className="text-[10px] font-bold text-white truncate">
                                {slot.label}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => handleClearSlot(slot.key, e)}
                                className="w-6 h-6 rounded-full bg-red-500/80 hover:bg-red-500 text-white flex items-center justify-center shrink-0 cursor-pointer"
                                title="Remove"
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-2.5 text-center gap-1">
                            <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#D5FF40] group-hover:scale-105 transition">
                              {preset.media_type === 'image' ? (
                                <ImageIcon size={15} />
                              ) : (
                                <Upload size={15} />
                              )}
                            </div>
                            <span className="text-[10px] font-bold text-white leading-tight">
                              {slot.label}
                            </span>
                            <span className="text-[9px] font-mono uppercase text-white/40">
                              {slot.required ? 'Required' : 'Optional'}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3A. Memory Zoom Collage: Aspect Ratio (9:16, 1:1, 4:3), Outro Toggle & Optional Music */}
              {isMemoryCollage && (
                <div className="p-3.5 rounded-2xl bg-[#14161F] border border-[#2A2E3D] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                      <Music size={13} className="text-[#D5FF40]" />
                      <span>2. Aspect Ratio, Outro &amp; Music (16.5s)</span>
                    </span>
                    <div className="flex items-center gap-1 bg-black/50 p-1 rounded-xl border border-[#2A2E3D]">
                      {[
                        { id: '4:3', label: '4:3 Ref' },
                        { id: '16:9', label: '16:9 Full' },
                        { id: '9:16', label: '9:16 Reel' },
                        { id: '1:1', label: '1:1 Square' },
                      ].map((ar) => (
                        <button
                          key={ar.id}
                          type="button"
                          onClick={() => setAspectRatio(ar.id)}
                          className={cn(
                            'px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition cursor-pointer',
                            aspectRatio === ar.id
                              ? 'bg-[#D5FF40] text-[#0C0C0E]'
                              : 'text-[#C0C2B8] hover:text-white'
                          )}
                        >
                          {ar.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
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
                      className="flex-1 py-2 px-3 rounded-xl bg-black/50 border border-dashed border-[#2A2E3D] hover:border-[#D5FF40]/60 text-xs text-white flex items-center justify-between gap-2 transition cursor-pointer"
                    >
                      <span className="truncate text-left">
                        {audioFile ? `🎵 ${audioFile.name}` : '+ Add Background Music (MP3, WAV, M4A — Optional)'}
                      </span>
                      <Upload size={13} className="text-[#D5FF40] shrink-0" />
                    </button>
                    {audioFile && (
                      <button
                        type="button"
                        onClick={() => setAudioFile(null)}
                        className="p-2 rounded-xl bg-red-500/20 hover:bg-red-500/35 text-red-300 cursor-pointer"
                        title="Remove music"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>

                  <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer">
                    <span className="text-[11px] font-bold text-white/85">
                      Include 4s Darkened Branding Outro (12.5s–16.5s)
                    </span>
                    <input
                      type="checkbox"
                      checked={outroEnabled}
                      onChange={(e) => setOutroEnabled(e.target.checked)}
                      className="w-4 h-4 accent-[#D5FF40] rounded cursor-pointer"
                    />
                  </label>
                </div>
              )}

              {/* 3. Beat-Synced Song & Aspect Ratio (for Infinite Keyframe Photo Zoom) */}
              {isInfiniteZoom && (
                <div className="p-3.5 rounded-2xl bg-[#14161F] border border-[#2A2E3D] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                      <Music size={13} className="text-[#D5FF40]" />
                      <span>2. Song Beat-Sync &amp; Framing</span>
                    </span>
                    <div className="flex items-center gap-1 bg-black/50 p-1 rounded-xl border border-[#2A2E3D]">
                      {[
                        { id: '16:9', label: '16:9 Full' },
                        { id: '9:16', label: '9:16 Reel' },
                      ].map((ar) => (
                        <button
                          key={ar.id}
                          type="button"
                          onClick={() => setAspectRatio(ar.id)}
                          className={cn(
                            'px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition cursor-pointer',
                            aspectRatio === ar.id
                              ? 'bg-[#D5FF40] text-[#0C0C0E]'
                              : 'text-[#C0C2B8] hover:text-white'
                          )}
                        >
                          {ar.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Optional Song Upload */}
                  <div className="flex items-center gap-2">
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
                      className="flex-1 py-2 px-3 rounded-xl bg-black/50 border border-dashed border-[#2A2E3D] hover:border-[#D5FF40]/60 text-xs text-white flex items-center justify-between gap-2 transition cursor-pointer"
                    >
                      <span className="truncate text-left">
                        {audioFile ? `🎵 ${audioFile.name}` : '+ Attach Song / Beat Audio (MP3, WAV, M4A — Optional)'}
                      </span>
                      <Upload size={13} className="text-[#D5FF40] shrink-0" />
                    </button>
                    {audioFile && (
                      <button
                        type="button"
                        onClick={() => setAudioFile(null)}
                        className="p-2 rounded-xl bg-red-500/20 hover:bg-red-500/35 text-red-300 cursor-pointer"
                        title="Remove song"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>

                  {/* BPM + Beats Per Zoom */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center flex-wrap gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#C0C2B8]">
                        Song BPM:
                      </span>
                      {BPM_OPTIONS.map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setBpm(b)}
                          className={cn(
                            'px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer',
                            bpm === b
                              ? 'bg-[#D5FF40] text-[#0C0C0E] border-[#D5FF40]'
                              : 'bg-black/40 text-white/75 border-[#2A2E3D] hover:border-white/30'
                          )}
                        >
                          {b}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#C0C2B8]">
                        Zoom Hit:
                      </span>
                      {[
                        { label: 'Every 2 Beats', val: 2 },
                        { label: 'Every 4 Beats', val: 4 },
                      ].map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => setBeatsPerZoom(opt.val)}
                          className={cn(
                            'px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer',
                            beatsPerZoom === opt.val
                              ? 'bg-white text-black border-white'
                              : 'bg-black/40 text-white/75 border-[#2A2E3D] hover:border-white/30'
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 4. Text Overlays (for non-infinite templates) */}
              {!isInfiniteZoom && Array.isArray(preset.text_fields) && preset.text_fields.length > 0 && (
                <div className="space-y-2.5">
                  <label className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                    <Sliders size={12} className="text-[#D5FF40]" />
                    <span>2. Customize On-Screen Text (Optional)</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {preset.text_fields.map((field) => (
                      <div key={field.key} className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#C0C2B8]">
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
                          className="w-full px-3 py-2 rounded-xl bg-[#14161F] border border-[#2A2E3D] focus:border-[#D5FF40] outline-none text-xs text-white placeholder:text-white/30"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 5. Color Grade */}
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-wider text-white">
                  {isInfiniteZoom ? '3. Color Grade' : '3. Pro Color Grade'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_GRADE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setGrade(opt.id)}
                      className={cn(
                        'px-3 py-1.5 rounded-full text-[11px] font-bold border transition cursor-pointer',
                        grade === opt.id
                          ? 'bg-[#D5FF40] text-[#0C0C0E] border-[#D5FF40]'
                          : 'bg-[#14161F] text-[#C0C2B8] border-[#2A2E3D] hover:border-white/30 hover:text-white'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Queue & Render Progress Bar */}
              {isRendering && (
                <div className="p-3.5 rounded-2xl bg-[#14161F] border border-[#D5FF40]/35 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white flex items-center gap-2">
                      <Loader2 size={14} className="text-[#D5FF40] animate-spin" />
                      <span>{renderStageLabel || 'Rendering...'}</span>
                    </span>
                    <span className="font-mono font-bold text-[#D5FF40]">{renderProgress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-black/70 overflow-hidden">
                    <div
                      className="h-full bg-[#D5FF40] transition-all duration-300"
                      style={{ width: `${Math.max(4, renderProgress)}%` }}
                    />
                  </div>
                </div>
              )}

              {renderError && (
                <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{renderError}</span>
                </div>
              )}

              {/* Render Button */}
              <button
                type="button"
                disabled={!canRender}
                onClick={handleRender}
                className={cn(
                  'w-full py-3.5 px-5 rounded-2xl text-xs sm:text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 transition',
                  canRender
                    ? 'bg-[#D5FF40] hover:bg-[#c5ef35] text-[#0C0C0E] shadow-[0_0_25px_rgba(213,255,64,0.3)] cursor-pointer'
                    : 'bg-white/10 text-white/40 cursor-not-allowed'
                )}
              >
                {isRendering ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>{renderStageLabel || 'Rendering...'}</span>
                  </>
                ) : (
                  <>
                    {useAiEnhance ? <Sparkles size={15} /> : <Film size={15} />}
                    <span>
                      {filledCount < preset.min_slots
                        ? `Add at least ${preset.min_slots} ${preset.min_slots === 1 ? 'File' : 'Files'} to Continue`
                        : useAiEnhance
                          ? 'Render Hybrid AI Edit'
                          : 'Create Video (Free)'}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
