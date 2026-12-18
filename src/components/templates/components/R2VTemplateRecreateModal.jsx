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
} from 'lucide-react';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { supabase } from '../../../lib/supabase';
import { useAppStore } from '../../../store';
import { filmCredits } from '../../../config/vivixVideo';
import { compressImageFileToDataUrl } from '../templatesConstants';
import { cn } from '../../../lib/utils';

function estimateLocalCinemaShorts(engine, durationSec, resolution) {
  const dur = Math.max(5, Math.min(45, Math.round(Number(durationSec) || 10)));
  if (engine === 'vivix_film') {
    // Exact Cinema Studio MAYA Film pricing (1 reference image, 0 motion video)
    return filmCredits(resolution === '1080p' ? '1080p' : '720p', Math.min(15, dur), 1, 0, 0);
  }
  // Exact Cinema Studio HappyWan output-only formula (referenceVideoSeconds = 0)
  const perSecUsd =
    engine === 'happywan_prime'
      ? resolution === '1080p'
        ? 0.112
        : 0.056
      : resolution === '1080p'
      ? 0.08
      : 0.04;
  const margin = dur <= 10 ? 0.4 : dur <= 20 ? 0.35 : 0.3;
  const sellingInr = (dur * perSecUsd * 95) / (1 - margin);
  return Math.max(10, Math.ceil(sellingInr / 0.8696));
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

  const r2vConfig = template?.default_texts?.r2v_config || template?.r2v_config || {};
  const slotType = r2vConfig.slotType || 'face';
  const slotLabel = r2vConfig.slotLabel || getDefaultSlotLabel(slotType);

  // Detect real duration from the reference video once loaded; fallback to template.duration
  const [detectedDuration, setDetectedDuration] = useState(() =>
    parseTemplateDurationSeconds(template?.duration || '10s')
  );
  const [muted, setMuted] = useState(true);
  const [resolution, setResolution] = useState('720p');

  // Supports both local file upload (dataUrl) and Project Box pick (remoteUrl)
  const [uploadedPreview, setUploadedPreview] = useState('');
  const [uploadedDataUrl, setUploadedDataUrl] = useState('');
  const [uploadedRemoteUrl, setUploadedRemoteUrl] = useState('');

  const [serverQuoteShorts, setServerQuoteShorts] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [resultVideoUrl, setResultVideoUrl] = useState('');

  const fileInputRef = useRef(null);
  const pollTimerRef = useRef(null);

  // Auto-select engine silently: MAYA for <=15s, HappyWan Standard for >15s (never Omni)
  const engine = useMemo(() => {
    if (r2vConfig.defaultEngine && !(r2vConfig.defaultEngine === 'vivix_film' && detectedDuration > 15)) {
      return r2vConfig.defaultEngine;
    }
    return detectedDuration <= 15 ? 'vivix_film' : 'happywan_standard';
  }, [r2vConfig.defaultEngine, detectedDuration]);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  // Fetch exact Cinema Studio Shorts quote from backend so displayed price == deducted price
  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({
      engine,
      durationSec: String(detectedDuration),
      resolution,
    });
    fetch(getApiUrl(`/api/remix/templates/recreate-r2v/quote?${params.toString()}`))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Number.isFinite(Number(data?.shorts))) {
          setServerQuoteShorts(Number(data.shorts));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [engine, detectedDuration, resolution]);

  const displayShorts = useMemo(
    () => serverQuoteShorts ?? estimateLocalCinemaShorts(engine, detectedDuration, resolution),
    [serverQuoteShorts, engine, detectedDuration, resolution]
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

  const handlePickFromProjectBox = () => {
    if (!openProjectVault) return;
    setErrorMessage('');
    openProjectVault(getVaultCategory(slotType), (item) => {
      if (!item?.url) return;
      setUploadedPreview(resolveUrl(item.url));
      setUploadedRemoteUrl(item.url);
      setUploadedDataUrl('');
    });
  };

  const handleClearImage = () => {
    setUploadedPreview('');
    setUploadedDataUrl('');
    setUploadedRemoteUrl('');
  };

  const handleGenerate = async () => {
    if (!hasReferenceImage) {
      setErrorMessage(`Please ${slotLabel.toLowerCase()} first.`);
      return;
    }

    setErrorMessage('');
    setResultVideoUrl('');
    setIsGenerating(true);
    setStatusMessage('Generating your video...');

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };

      const res = await fetch(getApiUrl('/api/remix/templates/recreate-r2v'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          templateId: template.id,
          prompt: template.prompt || '',
          imageUrl: uploadedRemoteUrl || '',
          imageDataUrl: uploadedDataUrl || '',
          slotType,
          faceLock: true, // Always ON silently
          engine,
          resolution,
          durationSec: detectedDuration,
          aspectRatio: template.aspect_ratio || '9:16',
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.jobId) {
        throw new Error(data?.error || 'Could not start generation.');
      }

      const jobId = data.jobId;
      pollTimerRef.current = setInterval(async () => {
        try {
          const pollRes = await fetch(
            getApiUrl(`/api/remix/templates/recreate-r2v/${encodeURIComponent(jobId)}`),
            { headers }
          );
          const pollData = await pollRes.json().catch(() => ({}));
          if (!pollRes.ok) {
            throw new Error(pollData?.error || 'Status check failed.');
          }
          if (pollData.status === 'completed' && pollData.videoUrl) {
            clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
            setResultVideoUrl(pollData.videoUrl);
            setIsGenerating(false);
            setStatusMessage('');
          } else if (pollData.status === 'failed') {
            clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
            setIsGenerating(false);
            setStatusMessage('');
            setErrorMessage(pollData.error || 'Generation failed. Credits refunded.');
          }
        } catch (pollErr) {
          clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
          setIsGenerating(false);
          setStatusMessage('');
          setErrorMessage(pollErr?.message || 'Error while checking generation status.');
        }
      }, 3000);
    } catch (err) {
      setIsGenerating(false);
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
        onClick={onClose}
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
              onClick={onClose}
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
                <a
                  href={resultVideoUrl}
                  download={`${(template.title || 'zerolens').replace(/\s+/g, '-').toLowerCase()}.mp4`}
                  target="_blank"
                  rel="noreferrer"
                  data-zl-action="generate"
                  className="w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                >
                  <Download size={14} /> Download Video
                </a>
              </div>
            ) : (
              <>
                {/* 1. Reference Reel ABOVE */}
                <div className="relative aspect-[9/16] max-h-[275px] w-full mx-auto rounded-2xl overflow-hidden bg-black border border-white/[0.08] shadow-[0_12px_36px_rgba(0,0,0,0.55)]">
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

                {/* 2. Compact Single Placeholder + Project Box */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-white/75">
                      {slotLabel}
                    </span>
                    <button
                      type="button"
                      onClick={handlePickFromProjectBox}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] text-[11px] font-semibold text-white/85 hover:text-white transition cursor-pointer"
                    >
                      <FolderOpen size={12} className="text-[#D5FF40]" />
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
                </div>

                {/* 3. Quality Toggle: 720p / 1080p */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/50 border border-white/[0.07]">
                  {['720p', '1080p'].map((res) => (
                    <button
                      key={res}
                      type="button"
                      onClick={() => setResolution(res)}
                      className={cn(
                        'py-1.5 rounded-xl text-[11px] font-black tracking-wide transition cursor-pointer',
                        resolution === res
                          ? 'bg-white/[0.14] text-white shadow-sm border border-white/[0.12]'
                          : 'text-white/45 hover:text-white/80'
                      )}
                    >
                      {res}
                    </button>
                  ))}
                </div>

                {/* Error / Progress */}
                {errorMessage && (
                  <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-200 text-xs flex items-start gap-2">
                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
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
                  ) : (
                    <>
                      <Wand2 size={14} />
                      <span>Generate</span>
                      <span className="opacity-75 font-bold">• {displayShorts} Coins</span>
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
