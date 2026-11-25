import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Upload,
  Film,
  Image as ImageIcon,
  Sparkles,
  Play,
  Pause,
  Download,
  RefreshCw,
  Trash2,
  CheckCircle2,
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
  Layers,
  MapPin,
  Box,
  UserCheck,
  Sliders,
  Zap,
  Columns,
  SplitSquareHorizontal,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getApiUrl } from '../../config/apiConfig';
import { useAppStore } from '../../store';
import { useShorts } from '../../hooks/useShorts';

const STAGES = [
  { key: 'uploading', label: '1. Validate & Upload', desc: 'Archive untouched source video & photos' },
  { key: 'depth_and_vision', label: '2. Motion Guide & Vision', desc: 'Vertex AI choreography & subject forensics' },
  { key: 'preparing_references', label: '3. Plates & Character Sheet', desc: 'Vertex AI turnaround sheet & clean plates' },
  { key: 'compiling_prompt', label: '4. Prompt Compile', desc: 'Seedance 2.5 director-brief synthesis' },
  { key: 'rendering', label: '5. Video Render', desc: 'Omni Reference frame-accurate generation' },
  { key: 'restoring_audio', label: '6. Audio Restore', desc: 'FFmpeg lossless source soundtrack remux' },
];

const STAGE_ORDER = STAGES.map((s) => s.key);

const MODES = [
  {
    id: 'motion_transfer',
    label: 'Motion Transfer',
    subtitle: 'Recast performer, keep original location',
    icon: UserCheck,
  },
  {
    id: 'object_swap',
    label: 'Object Swap',
    subtitle: 'Replace held or featured product/prop',
    icon: Box,
  },
  {
    id: 'location_swap',
    label: 'Location Swap',
    subtitle: 'Keep exact motion, move to a new set',
    icon: MapPin,
  },
];

const ASPECT_RATIOS = ['auto', '9:16', '16:9', '1:1', '4:5'];

async function getAuthHeaders() {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export default function MotionTransferStudio() {
  const { showToast, setShowingAuthModal } = useAppStore();
  const { shorts, refresh: refreshShorts } = useShorts();

  // Studio config fetched from backend
  const [studioConfig, setStudioConfig] = useState(null);

  // Inputs
  const [sourceVideo, setSourceVideo] = useState(null); // { file, previewUrl, duration, width, height, hasAudio }
  const [characterPhotos, setCharacterPhotos] = useState([]); // [{ id, file, previewUrl }]
  const [locationPhotos, setLocationPhotos] = useState([]); // [{ id, file, previewUrl }]
  const [mode, setMode] = useState('motion_transfer');
  const [engine, setEngine] = useState('seedance_pro');
  const [aspectRatio, setAspectRatio] = useState('auto');
  const [resolution, setResolution] = useState('1080p');
  const [duration, setDuration] = useState(8);
  const [creativeBrief, setCreativeBrief] = useState('');
  const [locationBrief, setLocationBrief] = useState('');
  const [isCharacterSheet, setIsCharacterSheet] = useState(false);

  // Job & Polling
  const [activeJob, setActiveJob] = useState(null);
  const [recentJobs, setRecentJobs] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [editablePrompt, setEditablePrompt] = useState('');
  const [openDrawer, setOpenDrawer] = useState(null);

  // Synchronized comparison player
  const [compareMode, setCompareMode] = useState('side-by-side'); // 'side-by-side' | 'split'
  const [splitPercent, setSplitPercent] = useState(50);
  const [isPlaying, setIsPlaying] = useState(false);
  const srcVideoRef = useRef(null);
  const outVideoRef = useRef(null);
  const videoInputRef = useRef(null);
  const charInputRef = useRef(null);
  const locInputRef = useRef(null);

  // Load config + recent jobs on mount
  useEffect(() => {
    refreshShorts?.();
    fetch(getApiUrl('/api/motion-transfer/config'))
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok) setStudioConfig(d);
      })
      .catch(() => {});

    (async () => {
      try {
        const headers = await getAuthHeaders();
        const r = await fetch(getApiUrl('/api/motion-transfer/jobs'), { headers });
        const d = await r.json();
        if (d?.ok && Array.isArray(d.jobs)) {
          setRecentJobs(d.jobs);
        }
      } catch {
        // ignore if not signed in yet
      }
    })();
  }, [refreshShorts]);

  // Poll active job while queued/running
  useEffect(() => {
    if (!activeJob?.id) return;
    if (activeJob.status === 'completed' || activeJob.status === 'failed') return;

    const timer = setInterval(async () => {
      try {
        const headers = await getAuthHeaders();
        const resp = await fetch(getApiUrl(`/api/motion-transfer/jobs/${activeJob.id}`), { headers });
        const data = await resp.json();
        if (data?.ok && data.job) {
          setActiveJob(data.job);
          if (data.job.compiled_prompt && !editablePrompt) {
            setEditablePrompt(data.job.compiled_prompt);
          }
          if (data.job.status === 'completed') {
            showToast?.('Motion Transfer ready! Original audio restored losslessly.', 'success');
            refreshShorts?.();
            setRecentJobs((prev) => [data.job, ...prev.filter((j) => j.id !== data.job.id)].slice(0, 15));
          } else if (data.job.status === 'failed') {
            showToast?.(data.job.error || 'Motion Transfer failed. Shorts refunded.', 'error');
            refreshShorts?.();
          }
        }
      } catch {
        // retry next tick
      }
    }, 3000);

    return () => clearInterval(timer);
  }, [activeJob?.id, activeJob?.status, editablePrompt, refreshShorts, showToast]);

  // Keep resolution & duration clamped when engine switches
  useEffect(() => {
    if (engine === 'seedance_lite') {
      if (resolution === '1080p') setResolution('720p');
      if (duration > 15) setDuration(15);
    } else {
      if (resolution === '480p') setResolution('1080p');
    }
  }, [engine, resolution, duration]);

  const maxDurationForEngine = engine === 'seedance_lite' ? 15 : 30;

  const estimatedShorts = useMemo(() => {
    const perSecMap =
      engine === 'seedance_lite'
        ? { '480p': 8, '720p': 14 }
        : engine === 'gemini_omni'
        ? { '720p': 12, '1080p': 18 }
        : { '720p': 20, '1080p': 30 };
    const perSec = perSecMap[resolution] || 20;
    const clamped = Math.max(4, Math.min(maxDurationForEngine, duration));
    return Math.ceil(clamped * perSec + 6);
  }, [engine, resolution, duration, maxDurationForEngine]);

  const handleSourceVideoPick = (file) => {
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) {
      showToast?.('Source video must be under 100 MB.', 'error');
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    const probeEl = document.createElement('video');
    probeEl.preload = 'metadata';
    probeEl.src = previewUrl;
    probeEl.onloadedmetadata = () => {
      const dur = Number(probeEl.duration || 0);
      if (dur < 4 || dur > 30.5) {
        showToast?.(`Source video must be 4-30 seconds (detected ${dur.toFixed(1)}s).`, 'error');
        URL.revokeObjectURL(previewUrl);
        return;
      }
      const rounded = Math.max(4, Math.min(30, Math.round(dur)));
      setSourceVideo({
        file,
        previewUrl,
        duration: Number(dur.toFixed(1)),
        width: probeEl.videoWidth,
        height: probeEl.videoHeight,
        hasAudio: true, // exact stream check happens on server via ffprobe
      });
      if (rounded > 15 && engine === 'seedance_lite') {
        setEngine('seedance_pro');
      }
      setDuration(rounded);
    };
    probeEl.onerror = () => {
      showToast?.('Could not read video metadata. Upload a valid MP4 or MOV.', 'error');
      URL.revokeObjectURL(previewUrl);
    };
  };

  const handlePhotoAdd = (files, target) => {
    const list = Array.from(files || []);
    const limit = target === 'location' ? 3 : 8;
    const setter = target === 'location' ? setLocationPhotos : setCharacterPhotos;
    setter((prev) => {
      const next = [...prev];
      for (const file of list) {
        if (next.length >= limit) break;
        if (file.size > 10 * 1024 * 1024) {
          showToast?.(`${file.name} exceeds 10 MB limit.`, 'error');
          continue;
        }
        next.push({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          previewUrl: URL.createObjectURL(file),
        });
      }
      return next;
    });
  };

  const handleGenerate = async () => {
    if (!sourceVideo?.file) {
      showToast?.('Upload a 4-30s source video first.', 'error');
      return;
    }
    if (characterPhotos.length === 0) {
      showToast?.('Upload at least 1 subject/object reference photo.', 'error');
      return;
    }

    const headers = await getAuthHeaders();
    if (!headers.Authorization) {
      showToast?.('Please sign in first to run Motion Transfer.', 'error');
      setShowingAuthModal?.(true);
      return;
    }

    setIsSubmitting(true);
    try {
      const form = new FormData();
      form.append('source_video', sourceVideo.file);
      characterPhotos.forEach((p) => form.append('character_images', p.file));
      if (mode === 'location_swap') {
        locationPhotos.forEach((p) => form.append('location_images', p.file));
        if (locationBrief.trim()) form.append('location_brief', locationBrief.trim());
      }
      form.append('mode', mode);
      form.append('engine', engine);
      form.append('aspect_ratio', aspectRatio);
      form.append('resolution', resolution);
      form.append('duration', String(Math.min(maxDurationForEngine, duration)));
      form.append('is_character_sheet', String(isCharacterSheet));
      if (creativeBrief.trim()) form.append('creative_brief', creativeBrief.trim());

      const resp = await fetch(getApiUrl('/api/motion-transfer/jobs'), {
        method: 'POST',
        headers,
        body: form,
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Failed to launch Motion Transfer job.');
      }

      setActiveJob(data.job);
      setEditablePrompt('');
      setOpenDrawer(null);
      refreshShorts?.();
      showToast?.('Motion Transfer pipeline started!', 'success');
    } catch (err) {
      showToast?.(err.message || 'Could not start Motion Transfer.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegenerate = async (opts = {}) => {
    if (!activeJob?.id) return;
    setIsRegenerating(true);
    try {
      const headers = {
        ...(await getAuthHeaders()),
        'Content-Type': 'application/json',
      };
      const resp = await fetch(getApiUrl(`/api/motion-transfer/jobs/${activeJob.id}/regenerate`), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: editablePrompt || activeJob.compiled_prompt,
          engine: opts.engine || activeJob.engine,
          resolution: opts.resolution || activeJob.resolution,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Regeneration failed.');
      }
      setActiveJob(data.job);
      refreshShorts?.();
      showToast?.('Re-rendering with updated settings (reusing plates & motion map)...', 'success');
    } catch (err) {
      showToast?.(err.message || 'Regeneration failed.', 'error');
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleRegenerateSingleShot = async (shotIndex) => {
    if (!activeJob?.id) return;
    setIsRegenerating(true);
    try {
      const headers = {
        ...(await getAuthHeaders()),
        'Content-Type': 'application/json',
      };
      const resp = await fetch(
        getApiUrl(`/api/motion-transfer/jobs/${activeJob.id}/shots/${shotIndex}/regenerate`),
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            prompt: editablePrompt || '',
            engine: activeJob.engine,
            resolution: activeJob.resolution,
          }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || `Shot ${shotIndex + 1} regeneration failed.`);
      }
      setActiveJob(data.job);
      refreshShorts?.();
      showToast?.(`Re-rendering Shot ${shotIndex + 1} only and reassembling exact timeline...`, 'success');
    } catch (err) {
      showToast?.(err.message || 'Single-shot regeneration failed.', 'error');
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleClearFiles = async () => {
    if (!activeJob?.id) return;
    try {
      const headers = await getAuthHeaders();
      await fetch(getApiUrl(`/api/motion-transfer/jobs/${activeJob.id}/files`), {
        method: 'DELETE',
        headers,
      });
      showToast?.('Temporary session files cleared.', 'success');
    } catch {
      showToast?.('Could not clear session files.', 'error');
    }
  };

  const toggleSyncPlay = () => {
    const v1 = srcVideoRef.current;
    const v2 = outVideoRef.current;
    if (!v1 && !v2) return;
    if (isPlaying) {
      v1?.pause();
      v2?.pause();
      setIsPlaying(false);
    } else {
      if (v1 && v2) v2.currentTime = v1.currentTime;
      v1?.play().catch(() => {});
      v2?.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const currentStageIdx = activeJob
    ? activeJob.status === 'completed'
      ? STAGES.length
      : STAGE_ORDER.indexOf(activeJob.stage)
    : -1;

  return (
    <div className="h-full w-full bg-[#0A0A0B] text-[#F4F4F6] flex flex-col overflow-hidden font-sans">
      {/* Top Studio Header */}
      <header className="shrink-0 border-b border-[#26262C] bg-[#0A0A0B]/95 px-5 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-[#C8FF00]/15 border border-[#C8FF00]/40 flex items-center justify-center">
            <Zap className="w-4 h-4 text-[#C8FF00]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-black uppercase tracking-wider text-[#F4F4F6]">
                Motion Transfer Studio
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-[#C8FF00]/15 text-[#C8FF00] border border-[#C8FF00]/30">
                Up to 30s
              </span>
            </div>
            <p className="text-[11px] text-[#9A9AA6]">
              Vertex AI Vision + Plates · Seedance 2.5 Omni Reference · Lossless Source Audio
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-2 text-[11px] text-[#9A9AA6] bg-[#141417] border border-[#26262C] rounded-lg px-3 py-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#C8FF00]" />
            <span>Balance:</span>
            <span className="font-bold text-[#F4F4F6]">{Number(shorts || 0).toFixed(0)} Shorts</span>
          </div>
        </div>
      </header>

      {/* Main 2-Column Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT COLUMN: Inputs & Direction Controls (420px on desktop) */}
        <aside className="w-full lg:w-[420px] shrink-0 border-b lg:border-b-0 lg:border-r border-[#26262C] bg-[#0E0E11] overflow-y-auto p-4 space-y-5">
          {/* 1. Source Video Dropzone */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#9A9AA6]">
                1. Source Video (4–30s)
              </label>
              <span className="text-[10px] text-[#9A9AA6]">MP4 / MOV · Max 100 MB</span>
            </div>

            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/quicktime,.mp4,.mov"
              className="hidden"
              onChange={(e) => handleSourceVideoPick(e.target.files?.[0])}
            />

            {!sourceVideo ? (
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="w-full rounded-xl border border-dashed border-[#26262C] hover:border-[#C8FF00]/60 bg-[#141417] p-5 flex flex-col items-center justify-center gap-2 transition cursor-pointer group"
              >
                <div className="w-10 h-10 rounded-full bg-[#C8FF00]/10 flex items-center justify-center group-hover:scale-105 transition">
                  <Film className="w-5 h-5 text-[#C8FF00]" />
                </div>
                <p className="text-xs font-semibold text-[#F4F4F6]">Drop or click to upload source clip</p>
                <p className="text-[11px] text-[#9A9AA6]">Exact choreography, camera & soundtrack preserved</p>
              </button>
            ) : (
              <div className="rounded-xl border border-[#26262C] bg-[#141417] p-2.5 space-y-2">
                <div className="relative rounded-lg overflow-hidden bg-black aspect-video">
                  <video
                    src={sourceVideo.previewUrl}
                    className="w-full h-full object-contain"
                    controls
                    muted
                  />
                  <button
                    type="button"
                    onClick={() => setSourceVideo(null)}
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/75 text-[#F4F4F6] hover:text-[#EF4444] transition cursor-pointer"
                    title="Remove source video"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span className="px-2 py-0.5 rounded bg-[#26262C] text-[#F4F4F6] font-mono">
                    {sourceVideo.duration}s
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#26262C] text-[#9A9AA6] font-mono">
                    {sourceVideo.width}×{sourceVideo.height}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 flex items-center gap-1">
                    <Volume2 className="w-3 h-3" /> Original Audio Ready
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* 2. Subject / Object Photos (1-8) */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#9A9AA6]">
                2. {mode === 'object_swap' ? 'Target Object Photos' : 'Identity / Subject Photos'} ({characterPhotos.length}/8)
              </label>
              <button
                type="button"
                onClick={() => charInputRef.current?.click()}
                className="text-[11px] font-semibold text-[#C8FF00] hover:underline cursor-pointer"
              >
                + Add Photos
              </button>
            </div>

            <input
              ref={charInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handlePhotoAdd(e.target.files, 'character')}
            />

            {characterPhotos.length === 0 ? (
              <button
                type="button"
                onClick={() => charInputRef.current?.click()}
                className="w-full rounded-xl border border-dashed border-[#26262C] hover:border-[#C8FF00]/60 bg-[#141417] p-4 flex items-center justify-center gap-2.5 text-xs text-[#9A9AA6] hover:text-[#F4F4F6] transition cursor-pointer"
              >
                <ImageIcon className="w-4 h-4 text-[#C8FF00]" />
                <span>Upload 1–8 clear reference photos</span>
              </button>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {characterPhotos.map((p) => (
                  <div key={p.id} className="relative aspect-square rounded-lg overflow-hidden border border-[#26262C] bg-black group">
                    <img src={p.previewUrl} alt="ref" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setCharacterPhotos((prev) => prev.filter((item) => item.id !== p.id))}
                      className="absolute top-1 right-1 p-1 rounded bg-black/80 text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {characterPhotos.length < 8 && (
                  <button
                    type="button"
                    onClick={() => charInputRef.current?.click()}
                    className="aspect-square rounded-lg border border-dashed border-[#26262C] hover:border-[#C8FF00]/60 flex items-center justify-center text-[#9A9AA6] hover:text-[#C8FF00] transition cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
            <p className="text-[10px] text-[#9A9AA6]">
              Tip: Upload 1 front-facing + 1–2 side-angle photos — or upload a ready-made character sheet directly.
            </p>
            <label className="flex items-center gap-2 rounded-lg border border-[#26262C] bg-[#141417] px-2.5 py-2 cursor-pointer hover:border-[#C8FF00]/50 transition">
              <input
                type="checkbox"
                checked={isCharacterSheet}
                onChange={(e) => setIsCharacterSheet(e.target.checked)}
                className="accent-[#C8FF00] rounded cursor-pointer"
              />
              <span className="text-[11px] text-[#F4F4F6] font-medium">
                Already a Character Sheet <span className="text-[#9A9AA6]">(use directly, skip sheet gen)</span>
              </span>
            </label>
          </section>

          {/* 3. Direction & Mode Selector */}
          <section className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#9A9AA6]">
              3. Direction Mode
            </label>
            <div className="grid grid-cols-3 gap-2">
              {MODES.map((m) => {
                const Icon = m.icon;
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`rounded-xl p-2.5 text-left border transition cursor-pointer ${
                      active
                        ? 'bg-[#C8FF00]/12 border-[#C8FF00] text-[#F4F4F6]'
                        : 'bg-[#141417] border-[#26262C] text-[#9A9AA6] hover:border-white/20'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mb-1.5 ${active ? 'text-[#C8FF00]' : 'text-[#9A9AA6]'}`} />
                    <div className="text-[11px] font-bold leading-tight">{m.label}</div>
                    <div className="text-[9px] text-[#9A9AA6] mt-0.5 leading-snug">{m.subtitle}</div>
                  </button>
                );
              })}
            </div>

            {mode === 'location_swap' && (
              <div className="rounded-xl border border-[#26262C] bg-[#141417] p-3 space-y-2.5 mt-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#C8FF00]">
                    Target Location Plates (0–3)
                  </span>
                  <button
                    type="button"
                    onClick={() => locInputRef.current?.click()}
                    className="text-[10px] text-[#C8FF00] hover:underline cursor-pointer"
                  >
                    + Upload Location
                  </button>
                </div>
                <input
                  ref={locInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handlePhotoAdd(e.target.files, 'location')}
                />
                {locationPhotos.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {locationPhotos.map((p) => (
                      <div key={p.id} className="relative aspect-video rounded-lg overflow-hidden border border-[#26262C]">
                        <img src={p.previewUrl} alt="loc" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setLocationPhotos((prev) => prev.filter((item) => item.id !== p.id))}
                          className="absolute top-1 right-1 p-1 rounded bg-black/80 text-white cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <input
                  type="text"
                  value={locationBrief}
                  onChange={(e) => setLocationBrief(e.target.value)}
                  placeholder="Or describe target setting (e.g., Tokyo rooftop at sunset)..."
                  className="w-full rounded-lg bg-[#0A0A0B] border border-[#26262C] px-3 py-2 text-xs text-[#F4F4F6] placeholder-[#9A9AA6]/60 focus:outline-none focus:border-[#C8FF00]"
                />
              </div>
            )}
          </section>

          {/* 4. Render Settings */}
          <section className="space-y-3 rounded-xl border border-[#26262C] bg-[#141417] p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9A9AA6]">
              <Sliders className="w-3.5 h-3.5 text-[#C8FF00]" />
              <span>4. Render Settings</span>
            </div>

            {/* Engine Toggle */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setEngine('seedance_pro')}
                className={`rounded-lg p-2 text-left border transition cursor-pointer ${
                  engine === 'seedance_pro'
                    ? 'bg-[#C8FF00]/15 border-[#C8FF00] text-[#F4F4F6]'
                    : 'bg-[#0A0A0B] border-[#26262C] text-[#9A9AA6]'
                }`}
              >
                <div className="text-[10px] font-bold">Seedance 2.5</div>
                <div className="text-[9px] text-[#9A9AA6] mt-0.5">Pro · 30s · 1080p</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEngine('gemini_omni');
                  setResolution('720p');
                }}
                className={`rounded-lg p-2 text-left border transition cursor-pointer ${
                  engine === 'gemini_omni'
                    ? 'bg-[#C8FF00]/15 border-[#C8FF00] text-[#F4F4F6]'
                    : 'bg-[#0A0A0B] border-[#26262C] text-[#9A9AA6]'
                }`}
              >
                <div className="text-[10px] font-bold">Omni 1.2 Flash</div>
                <div className="text-[9px] text-[#9A9AA6] mt-0.5">Vertex · V2V Edit</div>
              </button>

              <button
                type="button"
                onClick={() => setEngine('seedance_lite')}
                className={`rounded-lg p-2 text-left border transition cursor-pointer ${
                  engine === 'seedance_lite'
                    ? 'bg-[#C8FF00]/15 border-[#C8FF00] text-[#F4F4F6]'
                    : 'bg-[#0A0A0B] border-[#26262C] text-[#9A9AA6]'
                }`}
              >
                <div className="text-[10px] font-bold">Seedance Lite</div>
                <div className="text-[9px] text-[#9A9AA6] mt-0.5">Fast · 15s · 720p</div>
              </button>
            </div>

            {engine === 'seedance_lite' && (
              <p className="text-[10px] text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/25 rounded-lg px-2.5 py-1.5">
                Lite mode is faster for previews but tracks rapid choreography less tightly than Seedance 2.5 Pro.
              </p>
            )}

            {/* Aspect Ratio + Resolution */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-[#9A9AA6] block mb-1">Aspect Ratio</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                  className="w-full rounded-lg bg-[#0A0A0B] border border-[#26262C] px-2.5 py-1.5 text-xs text-[#F4F4F6] focus:outline-none focus:border-[#C8FF00]"
                >
                  {ASPECT_RATIOS.map((r) => (
                    <option key={r} value={r}>
                      {r === 'auto' ? 'Auto (Match Source)' : r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] text-[#9A9AA6] block mb-1">Resolution</label>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value)}
                  className="w-full rounded-lg bg-[#0A0A0B] border border-[#26262C] px-2.5 py-1.5 text-xs text-[#F4F4F6] focus:outline-none focus:border-[#C8FF00]"
                >
                  {engine === 'seedance_pro' ? (
                    <>
                      <option value="1080p">1080p Full HD</option>
                      <option value="720p">720p HD</option>
                    </>
                  ) : (
                    <>
                      <option value="720p">720p HD</option>
                      <option value="480p">480p Draft</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            {/* Duration Slider */}
            <div>
              <div className="flex items-center justify-between text-[10px] mb-1">
                <span className="text-[#9A9AA6]">Output Duration</span>
                <span className="font-mono font-bold text-[#C8FF00]">{Math.min(maxDurationForEngine, duration)}s</span>
              </div>
              <input
                type="range"
                min={4}
                max={maxDurationForEngine}
                step={1}
                value={Math.min(maxDurationForEngine, duration)}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full accent-[#C8FF00] cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-[#9A9AA6] font-mono">
                <span>4s</span>
                <span>{maxDurationForEngine}s max</span>
              </div>
            </div>

            {/* Creative Brief */}
            <div>
              <label className="text-[10px] text-[#9A9AA6] block mb-1">Optional Creative Brief</label>
              <textarea
                rows={2}
                value={creativeBrief}
                onChange={(e) => setCreativeBrief(e.target.value)}
                placeholder="Wardrobe, lighting mood, or camera notes..."
                className="w-full rounded-lg bg-[#0A0A0B] border border-[#26262C] px-2.5 py-2 text-xs text-[#F4F4F6] placeholder-[#9A9AA6]/60 focus:outline-none focus:border-[#C8FF00] resize-none"
              />
            </div>
          </section>

          {/* 5. Primary CTA */}
          <button
            type="button"
            disabled={isSubmitting || !sourceVideo || characterPhotos.length === 0}
            onClick={handleGenerate}
            className="w-full rounded-xl bg-[#C8FF00] hover:bg-[#d5ff38] disabled:opacity-40 disabled:cursor-not-allowed text-[#0A0A0B] font-black text-xs uppercase tracking-wider py-3.5 px-4 flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(200,255,0,0.2)] transition cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Launching Pipeline...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate Motion Transfer · ~{estimatedShorts} Shorts</span>
              </>
            )}
          </button>

          {/* Active Model Map Pill */}
          {studioConfig?.activeModels && (
            <div className="rounded-lg border border-[#26262C] bg-[#141417]/70 px-3 py-2 text-[10px] text-[#9A9AA6] space-y-0.5">
              <div className="font-bold text-[#F4F4F6] uppercase tracking-wider text-[9px]">Active Vertex + Seedance Map</div>
              <div className="truncate">Vision: <span className="text-[#C8FF00] font-mono">{studioConfig.activeModels.videoVision}</span></div>
              <div className="truncate">Plates/Sheet: <span className="text-[#C8FF00] font-mono">{studioConfig.activeModels.characterSheetGen}</span></div>
              <div className="truncate">Render: <span className="text-[#C8FF00] font-mono">{engine === 'gemini_omni' ? studioConfig.activeModels.renderOmni : engine === 'seedance_lite' ? studioConfig.activeModels.renderLite : studioConfig.activeModels.renderPro}</span></div>
            </div>
          )}
        </aside>

        {/* RIGHT COLUMN: Live 6-Stage Stepper & Side-by-Side Comparison Stage */}
        <main className="flex-1 min-w-0 overflow-y-auto p-5 space-y-5">
          {/* 6-Stage Live Pipeline Stepper */}
          <section className="rounded-2xl border border-[#26262C] bg-[#141417] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#C8FF00]" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#F4F4F6]">
                  6-Stage Motion Pipeline
                </h2>
              </div>
              {activeJob && (
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                    activeJob.status === 'completed'
                      ? 'bg-[#22C55E]/15 text-[#22C55E]'
                      : activeJob.status === 'failed'
                      ? 'bg-[#EF4444]/15 text-[#EF4444]'
                      : 'bg-[#C8FF00]/15 text-[#C8FF00]'
                  }`}
                >
                  {activeJob.status}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
              {STAGES.map((stage, idx) => {
                const isDone = activeJob && (activeJob.status === 'completed' || idx < currentStageIdx);
                const isActive = activeJob && activeJob.status !== 'completed' && activeJob.status !== 'failed' && idx === currentStageIdx;
                const isFailed = activeJob && activeJob.status === 'failed' && idx === currentStageIdx;

                return (
                  <div
                    key={stage.key}
                    className={`rounded-xl border p-2.5 transition ${
                      isDone
                        ? 'border-[#22C55E]/40 bg-[#22C55E]/5'
                        : isActive
                        ? 'border-[#C8FF00] bg-[#C8FF00]/10'
                        : isFailed
                        ? 'border-[#EF4444]/60 bg-[#EF4444]/10'
                        : 'border-[#26262C] bg-[#0A0A0B]/70'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold text-[#F4F4F6] truncate">{stage.label}</span>
                      {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />}
                      {isActive && <Loader2 className="w-3.5 h-3.5 text-[#C8FF00] animate-spin shrink-0" />}
                      {isFailed && <AlertCircle className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />}
                    </div>
                    <p className="text-[9px] text-[#9A9AA6] leading-snug">{stage.desc}</p>
                  </div>
                );
              })}
            </div>

            {activeJob?.error && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#EF4444] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{activeJob.error}</p>
                  {activeJob.credits_refunded && (
                    <p className="text-[11px] text-[#F4F4F6]/80 mt-0.5">
                      Deducted Shorts credits have been automatically refunded.
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Output Comparison Stage */}
          <section className="rounded-2xl border border-[#26262C] bg-[#141417] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#F4F4F6]">
                  Comparison Stage
                </h2>
                {activeJob?.status === 'completed' && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 flex items-center gap-1">
                    {activeJob.source_meta?.hasAudio ? (
                      <>
                        <Volume2 className="w-3 h-3" /> Original Source Audio Restored
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-3 h-3" /> Silent Source (Clean Export)
                      </>
                    )}
                  </span>
                )}
              </div>

              {activeJob?.final_export_url && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCompareMode('side-by-side')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 border cursor-pointer ${
                      compareMode === 'side-by-side'
                        ? 'bg-[#C8FF00]/15 border-[#C8FF00] text-[#C8FF00]'
                        : 'bg-[#0A0A0B] border-[#26262C] text-[#9A9AA6]'
                    }`}
                  >
                    <Columns className="w-3.5 h-3.5" /> Side-by-Side
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareMode('split')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 border cursor-pointer ${
                      compareMode === 'split'
                        ? 'bg-[#C8FF00]/15 border-[#C8FF00] text-[#C8FF00]'
                        : 'bg-[#0A0A0B] border-[#26262C] text-[#9A9AA6]'
                    }`}
                  >
                    <SplitSquareHorizontal className="w-3.5 h-3.5" /> Split Wipe
                  </button>
                </div>
              )}
            </div>

            {!activeJob?.final_export_url ? (
              <div className="rounded-xl border border-dashed border-[#26262C] bg-[#0A0A0B] min-h-[340px] flex flex-col items-center justify-center p-8 text-center space-y-3">
                {activeJob && activeJob.status !== 'failed' ? (
                  <>
                    <Loader2 className="w-9 h-9 text-[#C8FF00] animate-spin" />
                    <p className="text-sm font-bold text-[#F4F4F6]">
                      Running Stage: {STAGES.find((s) => s.key === activeJob.stage)?.label || activeJob.stage}
                    </p>
                    <p className="text-xs text-[#9A9AA6] max-w-md">
                      Your job ID (<span className="font-mono text-[#F4F4F6]">{activeJob.id}</span>) is persisted safely. Intermediate plates and compiled prompts will appear below as each stage completes.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="w-14 h-14 rounded-2xl bg-[#141417] border border-[#26262C] flex items-center justify-center">
                      <Film className="w-7 h-7 text-[#C8FF00]" />
                    </div>
                    <h3 className="text-sm font-bold text-[#F4F4F6]">Ready for ZeroLens Motion Transfer</h3>
                    <p className="text-xs text-[#9A9AA6] max-w-md">
                      Upload a 4–30s source clip and 1–8 subject/object photos on the left. We separate motion, identity, and location automatically and restore your untouched source soundtrack losslessly.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {compareMode === 'side-by-side' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-xl overflow-hidden border border-[#26262C] bg-black">
                      <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#9A9AA6] bg-[#0A0A0B] border-b border-[#26262C]">
                        Source Clip
                      </div>
                      <video
                        ref={srcVideoRef}
                        src={activeJob.source_video_url || sourceVideo?.previewUrl}
                        className="w-full max-h-[420px] object-contain"
                        muted
                        playsInline
                        loop
                      />
                    </div>
                    <div className="rounded-xl overflow-hidden border border-[#C8FF00]/40 bg-black">
                      <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#C8FF00] bg-[#0A0A0B] border-b border-[#26262C]">
                        ZeroLens Recast
                      </div>
                      <video
                        ref={outVideoRef}
                        src={activeJob.final_export_url}
                        className="w-full max-h-[420px] object-contain"
                        playsInline
                        loop
                      />
                    </div>
                  </div>
                ) : (
                  <div className="relative rounded-xl overflow-hidden border border-[#26262C] bg-black max-h-[460px] flex items-center justify-center">
                    <video
                      ref={outVideoRef}
                      src={activeJob.final_export_url}
                      className="w-full max-h-[460px] object-contain"
                      playsInline
                      loop
                    />
                    <div
                      className="absolute inset-0 overflow-hidden pointer-events-none"
                      style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
                    >
                      <video
                        ref={srcVideoRef}
                        src={activeJob.source_video_url || sourceVideo?.previewUrl}
                        className="w-full h-full object-contain"
                        muted
                        playsInline
                        loop
                      />
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={95}
                      value={splitPercent}
                      onChange={(e) => setSplitPercent(Number(e.target.value))}
                      className="absolute bottom-3 left-1/2 -translate-x-1/2 w-2/3 accent-[#C8FF00] cursor-pointer z-10"
                    />
                  </div>
                )}

                {/* Sync Play + Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={toggleSyncPlay}
                    className="px-4 py-2 rounded-xl bg-[#0A0A0B] border border-[#26262C] hover:border-[#C8FF00] text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-4 h-4 text-[#C8FF00]" /> : <Play className="w-4 h-4 text-[#C8FF00]" />}
                    <span>{isPlaying ? 'Pause Sync' : 'Play Synced'}</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={activeJob.final_export_url}
                      download={`zerolens_motion_${activeJob.id}.mp4`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2 rounded-xl bg-[#C8FF00] text-[#0A0A0B] text-xs font-black flex items-center gap-1.5 hover:bg-[#d5ff38] transition"
                    >
                      <Download className="w-3.5 h-3.5" /> Download MP4
                    </a>

                    <button
                      type="button"
                      disabled={isRegenerating}
                      onClick={() => handleRegenerate()}
                      className="px-3.5 py-2 rounded-xl bg-[#0A0A0B] border border-[#26262C] hover:border-[#C8FF00] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
                      Regenerate with Prompt Edit
                    </button>

                    {activeJob.engine === 'seedance_lite' && (
                      <button
                        type="button"
                        disabled={isRegenerating}
                        onClick={() => handleRegenerate({ engine: 'seedance_pro', resolution: '1080p' })}
                        className="px-3.5 py-2 rounded-xl bg-[#C8FF00]/15 border border-[#C8FF00]/40 text-[#C8FF00] text-xs font-bold cursor-pointer"
                      >
                        Switch to Pro 1080p
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleClearFiles}
                      className="px-3 py-2 rounded-xl bg-[#0A0A0B] border border-[#26262C] hover:border-[#EF4444]/60 text-xs text-[#9A9AA6] hover:text-[#EF4444] flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Clear Session Files
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Collapsible Pipeline Inspection Drawers */}
          {activeJob && (
            <section className="space-y-2">
              {[
                {
                  id: 'shots',
                  title: `Detected Shots & Swapped First-Frame Locks (${activeJob.source_meta?.shots?.length || 0} shot${(activeJob.source_meta?.shots?.length || 0) === 1 ? '' : 's'})`,
                  ready: (activeJob.source_meta?.shots?.length || 0) > 0,
                  content: (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {(activeJob.source_meta?.shots || []).map((shot) => (
                        <div key={`shot_${shot.index}`} className="rounded-xl border border-[#26262C] bg-[#0A0A0B] overflow-hidden flex flex-col">
                          {shot.swappedFirstFrameUrl ? (
                            <img
                              src={shot.swappedFirstFrameUrl}
                              alt={`Shot ${shot.index + 1} First-Frame Lock`}
                              className="w-full aspect-video object-cover bg-black"
                            />
                          ) : (
                            <div className="w-full aspect-video bg-[#141417] flex items-center justify-center text-[10px] text-[#9A9AA6]">
                              Preparing First-Frame Lock...
                            </div>
                          )}
                          <div className="p-2.5 flex items-center justify-between gap-2">
                            <div>
                              <div className="text-[11px] font-bold text-[#F4F4F6]">
                                Shot {shot.index + 1} · <span className="font-mono text-[#C8FF00]">{shot.start}s–{shot.end}s</span>
                              </div>
                              <div className="text-[9px] text-[#9A9AA6]">
                                {shot.duration}s · {shot.status || 'pending'}
                              </div>
                            </div>
                            {(activeJob.source_meta?.shots?.length || 0) > 1 && activeJob.status === 'completed' && (
                              <button
                                type="button"
                                disabled={isRegenerating}
                                onClick={() => handleRegenerateSingleShot(shot.index)}
                                className="px-2 py-1 rounded-lg bg-[#141417] border border-[#26262C] hover:border-[#C8FF00] text-[10px] font-semibold text-[#C8FF00] cursor-pointer"
                              >
                                Regen Shot
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ),
                },
                {
                  id: 'plates',
                  title: `Character Sheet (${activeJob.character_sheets?.length || 0}) & Environment Plates (${activeJob.environment_plates?.length || 0})`,
                  ready: (activeJob.character_sheets?.length || 0) > 0 || (activeJob.environment_plates?.length || 0) > 0,
                  content: (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                      {(activeJob.character_sheets || []).map((url, idx) => (
                        <div key={`cs_${idx}`} className="rounded-lg overflow-hidden border border-[#26262C] bg-black">
                          <img src={url} alt={`sheet-${idx}`} className="w-full aspect-square object-cover" />
                          <div className="px-2 py-1 text-[9px] text-[#C8FF00] font-mono">@Image{idx + 1} · Identity</div>
                        </div>
                      ))}
                      {(activeJob.environment_plates || []).map((url, idx) => (
                        <div key={`ep_${idx}`} className="rounded-lg overflow-hidden border border-[#26262C] bg-black">
                          <img src={url} alt={`plate-${idx}`} className="w-full aspect-square object-cover" />
                          <div className="px-2 py-1 text-[9px] text-[#9A9AA6] font-mono">
                            @Image{(activeJob.character_sheets?.length || 0) + idx + 1} · Plate
                          </div>
                        </div>
                      ))}
                    </div>
                  ),
                },
                {
                  id: 'prompt',
                  title: 'Compiled Seedance 2.5 Director Brief (Editable)',
                  ready: Boolean(activeJob.compiled_prompt),
                  content: (
                    <textarea
                      rows={5}
                      value={editablePrompt || activeJob.compiled_prompt || ''}
                      onChange={(e) => setEditablePrompt(e.target.value)}
                      className="w-full rounded-xl bg-[#0A0A0B] border border-[#26262C] p-3 text-xs text-[#F4F4F6] font-mono focus:outline-none focus:border-[#C8FF00]"
                    />
                  ),
                },
                {
                  id: 'vision',
                  title: 'Vertex AI Motion Choreography & Beats JSON',
                  ready: Object.keys(activeJob.motion_analysis || {}).length > 0,
                  content: (
                    <pre className="rounded-xl bg-[#0A0A0B] border border-[#26262C] p-3 text-[10px] text-[#9A9AA6] overflow-x-auto max-h-64">
                      {JSON.stringify(activeJob.motion_analysis, null, 2)}
                    </pre>
                  ),
                },
              ].map((drawer) => {
                if (!drawer.ready) return null;
                const isOpen = openDrawer === drawer.id;
                return (
                  <div key={drawer.id} className="rounded-xl border border-[#26262C] bg-[#141417] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenDrawer(isOpen ? null : drawer.id)}
                      className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-[#F4F4F6] hover:bg-white/[0.02] cursor-pointer"
                    >
                      <span>{drawer.title}</span>
                      {isOpen ? <ChevronUp className="w-4 h-4 text-[#9A9AA6]" /> : <ChevronDown className="w-4 h-4 text-[#9A9AA6]" />}
                    </button>
                    {isOpen && <div className="px-4 pb-4">{drawer.content}</div>}
                  </div>
                );
              })}
            </section>
          )}

          {/* Recent Sessions */}
          {recentJobs.length > 0 && (
            <section className="rounded-2xl border border-[#26262C] bg-[#141417] p-4 space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#9A9AA6]">
                Recent Motion Transfer Sessions
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                {recentJobs.slice(0, 6).map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => {
                      setActiveJob(j);
                      setEditablePrompt(j.compiled_prompt || '');
                    }}
                    className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                      activeJob?.id === j.id
                        ? 'border-[#C8FF00] bg-[#C8FF00]/10'
                        : 'border-[#26262C] bg-[#0A0A0B] hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="capitalize">{String(j.mode || '').replace('_', ' ')}</span>
                      <span className="font-mono text-[10px] text-[#9A9AA6]">{j.duration_sec}s</span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#9A9AA6] mt-1">
                      <span className="font-mono">{j.id}</span>
                      <span
                        className={
                          j.status === 'completed'
                            ? 'text-[#22C55E]'
                            : j.status === 'failed'
                            ? 'text-[#EF4444]'
                            : 'text-[#C8FF00]'
                        }
                      >
                        {j.status}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
