import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  MessageSquare,
  MonitorPlay,
  Pause,
  Play,
  Share2,
  Sparkles,
  SplitSquareHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import CaptionLayerOverlay from '../../ZeroEdits/components/CaptionLayerOverlay';
import { formatClock, resolvePlayableMediaUrl } from '../stylesHelpers';

export default function PreviewPanel({
  project,
  workspace,
  busy = false,
  selectedItem = null,
  onSelectItem,
  activePreviewItem = null,
  aiStudioCaptionWords = [],
  captionStyleId,
  captionSizeScale,
  captionYPercent,
  hideCaptions = false,
  showCCStudio = false,
  onToggleCCStudio,
  onSelectVideoVersion,
  onExportVideo,
  isDownloading = false,
  onClose,
}) {
  const localVideoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [useProxyFallback, setUseProxyFallback] = useState(false);
  const [playbackError, setPlaybackError] = useState('');

  const settings = project?.settings || {};
  const videoVersions = project?.videoVersions || [];
  const currentVideo = project?.currentVideo || null;
  const beats = useMemo(() => project?.beats || [], [project?.beats]);
  const lookAssets = useMemo(() => project?.lookAssets || [], [project?.lookAssets]);

  const defaultVideoUrl =
    currentVideo?.url ||
    (activePreviewItem?.kind === 'Videos' ? activePreviewItem.url : '');

  // Determine what is actively shown on the monitor:
  // 1) Explicit user-selected item (image or clip), 2) Final/current video, 3) Latest generated image
  const activeMedia = useMemo(() => {
    if (selectedItem?.url) {
      return {
        kind: selectedItem.kind === 'Videos' ? 'video' : 'image',
        url: selectedItem.url,
        title: selectedItem.title || 'Selected preview',
        badge: selectedItem.badge || (selectedItem.kind === 'Videos' ? 'VIDEO' : 'IMAGE'),
        isExplicitSelection: true,
      };
    }
    if (defaultVideoUrl) {
      return {
        kind: 'video',
        url: defaultVideoUrl,
        title: currentVideo?.title || project?.title || 'Final Video',
        badge: currentVideo?.version ? `FINAL · v${currentVideo.version}` : 'FINAL VIDEO',
        isExplicitSelection: false,
      };
    }
    const latestBeatClip = [...beats].reverse().find((b) => b.videoUrl);
    if (latestBeatClip?.videoUrl) {
      return {
        kind: 'video',
        url: latestBeatClip.videoUrl,
        title: `Beat ${latestBeatClip.id} · ${latestBeatClip.label || 'Shot clip'}`,
        badge: `SHOT B${latestBeatClip.id}`,
        isExplicitSelection: false,
      };
    }
    const latestImg = lookAssets[0];
    if (latestImg?.url) {
      return {
        kind: 'image',
        url: latestImg.url,
        title: latestImg.title || 'Project frame',
        badge: latestImg.badge || 'KEYFRAME',
        isExplicitSelection: false,
      };
    }
    return null;
  }, [selectedItem, defaultVideoUrl, currentVideo, project?.title, beats, lookAssets]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setUseProxyFallback(false);
    setPlaybackError('');
  }, [activeMedia?.url]);

  const playableVideoUrl = useMemo(
    () => (activeMedia?.kind === 'video' ? resolvePlayableMediaUrl(activeMedia.url, useProxyFallback) : ''),
    [activeMedia?.kind, activeMedia?.url, useProxyFallback]
  );

  useEffect(() => {
    if (!isPlaying) return undefined;
    let rafId = 0;
    const sync = () => {
      const v = localVideoRef.current;
      if (v && !v.paused) setCurrentTime(v.currentTime);
      rafId = window.requestAnimationFrame(sync);
    };
    rafId = window.requestAnimationFrame(sync);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const comparePrevVersion =
    videoVersions.length >= 2
      ? videoVersions.find((v) => v.version !== currentVideo?.version) ||
        videoVersions[videoVersions.length - 2]
      : null;

  // Build quick media strip items: Final Video -> Beat Clips -> Keyframes & Look Images
  const mediaStrip = useMemo(() => {
    const items = [];
    const seen = new Set();
    const pushUnique = (entry) => {
      if (!entry?.url || seen.has(entry.url)) return;
      seen.add(entry.url);
      items.push(entry);
    };

    if (defaultVideoUrl) {
      pushUnique({
        id: 'final-cut',
        kind: 'Videos',
        url: defaultVideoUrl,
        title: currentVideo?.version ? `Final v${currentVideo.version}` : 'Final Cut',
        shortLabel: currentVideo?.version ? `Final v${currentVideo.version}` : 'Final',
        badge: 'FINAL CUT',
        isFinal: true,
      });
    }

    for (const beat of beats) {
      if (beat.videoUrl) {
        pushUnique({
          id: `clip-b${beat.id}`,
          kind: 'Videos',
          url: beat.videoUrl,
          thumbUrl: beat.keyframeUrl || null,
          title: `Beat ${beat.id} Clip (${beat.durationSec || beat.duration || 5}s)`,
          shortLabel: `B${beat.id} Clip`,
          badge: `SHOT B${beat.id}`,
        });
      }
    }

    for (const beat of beats) {
      if (beat.keyframeUrl) {
        pushUnique({
          id: `kf-b${beat.id}`,
          kind: 'Images',
          url: beat.keyframeUrl,
          thumbUrl: beat.keyframeUrl,
          title: `Beat ${beat.id} Keyframe`,
          shortLabel: `B${beat.id} Frame`,
          badge: 'KEYFRAME',
        });
      }
    }

    for (const img of lookAssets) {
      pushUnique({
        id: img.id || img.url,
        kind: 'Images',
        url: img.url,
        thumbUrl: img.url,
        title: img.title || 'Reference image',
        shortLabel: (img.title || 'Ref').slice(0, 10),
        badge: img.badge || 'IMAGE',
      });
    }

    return items;
  }, [defaultVideoUrl, currentVideo?.version, beats, lookAssets]);

  const aspectClass =
    settings.ratio === '16:9'
      ? 'aspect-[16/9] w-full'
      : settings.ratio === '1:1'
        ? 'aspect-square w-full max-w-[380px]'
        : 'aspect-[9/16] h-[min(68dvh,640px)] max-w-full';

  const togglePlay = () => {
    const v = localVideoRef.current;
    if (!v) return;
    if (v.paused) {
      setPlaybackError('');
      const playPromise = v.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err) => {
          if (err?.name === 'NotAllowedError' && !v.muted) {
            v.muted = true;
            setMuted(true);
            v.play().catch(() => setPlaybackError('Tap Play to start video.'));
          } else if (!useProxyFallback && activeMedia?.url && /^https?:\/\//i.test(activeMedia.url)) {
            setUseProxyFallback(true);
          } else {
            setPlaybackError('Could not play preview here. Try Retry or Export.');
          }
        });
      }
    } else {
      v.pause();
    }
  };

  return (
    <aside className="flex h-full w-full flex-col bg-[#0D0F15] font-['Inter',system-ui,sans-serif] text-white antialiased select-none">
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] px-4">
        <div className="flex min-w-0 items-center gap-2">
          <MonitorPlay size={15} className="shrink-0 text-[#D5FF40]" />
          <span className="text-[13px] font-semibold uppercase tracking-wider text-white/90">
            Preview
          </span>
          <span className="rounded-md border border-white/[0.09] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
            {settings.ratio || '9:16'} · {settings.resolution || '720p'}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {videoVersions.length > 1 && (
            <select
              aria-label="Select video version"
              value={currentVideo?.version || videoVersions[videoVersions.length - 1]?.version || 1}
              onChange={(e) => {
                onSelectItem?.(null);
                onSelectVideoVersion?.(Number(e.target.value));
              }}
              className="h-7 rounded-lg border border-white/[0.1] bg-[#090B10] px-2 text-[11.5px] font-semibold text-white outline-none cursor-pointer"
            >
              {videoVersions.map((v) => (
                <option key={v.id || v.version} value={v.version}>
                  v{v.version} ({Math.round(v.durationSec || 10)}s)
                </option>
              ))}
            </select>
          )}
          {comparePrevVersion && activeMedia?.kind === 'video' && !activeMedia?.isExplicitSelection && (
            <button
              type="button"
              onClick={() => setCompareOpen((prev) => !prev)}
              title="Compare versions"
              className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition cursor-pointer ${
                compareOpen
                  ? 'border-[#D5FF40]/60 bg-[#D5FF40]/15 text-[#D5FF40]'
                  : 'border-white/[0.1] bg-white/[0.04] text-slate-300 hover:text-white'
              }`}
            >
              <SplitSquareHorizontal size={12} />
              <span>Compare</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              title="Hide preview panel"
              aria-label="Hide preview panel"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-white/65 hover:bg-white/[0.1] hover:text-white cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Monitor + Controls + Media Strip */}
      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-3 space-y-3">
        {/* Return to Final Video pill if inspecting a single image/clip */}
        {activeMedia?.isExplicitSelection && defaultVideoUrl && activeMedia.url !== defaultVideoUrl && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D5FF40]/30 bg-[#D5FF40]/[0.07] px-3 py-1.5">
            <span className="truncate text-[11.5px] font-medium text-white/85">
              Viewing: <strong className="text-white">{activeMedia.title}</strong>
            </span>
            <button
              type="button"
              onClick={() => onSelectItem?.(null)}
              className="shrink-0 rounded-lg bg-[#D5FF40] px-2.5 py-1 text-[11px] font-extrabold text-[#08090C] hover:brightness-105 cursor-pointer"
            >
              Final Video
            </button>
          </div>
        )}

        {/* MAIN MONITOR STAGE */}
        {!activeMedia ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#07090E] p-3">
            <div
              className={`relative flex flex-col items-center justify-center overflow-hidden rounded-[22px] border border-white/[0.12] bg-gradient-to-b from-[#151A2B] via-[#0E121E] to-[#080A10] p-6 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_54px_rgba(0,0,0,0.8)] ${
                settings.ratio === '16:9'
                  ? 'aspect-[16/9] w-full'
                  : settings.ratio === '1:1'
                    ? 'aspect-square w-full max-w-[360px]'
                    : 'aspect-[9/16] h-[min(68dvh,620px)] max-w-full'
              }`}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 inset-x-0 mx-auto h-52 w-52 rounded-full blur-2xl"
                style={{
                  background:
                    'radial-gradient(circle, rgba(213,255,64,0.16) 0%, rgba(213,255,64,0) 72%)',
                }}
              />
              {busy ? (
                <div className="relative z-10 flex flex-col items-center">
                  <Loader2 size={28} className="animate-spin text-[#D5FF40]" />
                  <p className="mt-4 text-[13.5px] font-semibold text-white">
                    {workspace?.stageMessage || 'Rendering your story…'}
                  </p>
                  <p className="mt-1.5 text-[12px] text-slate-400">
                    Generated frames and clips appear here live.
                  </p>
                </div>
              ) : (
                <div className="relative z-10 flex flex-col items-center">
                  <div className="grid h-14 w-14 place-items-center rounded-2xl border border-[#D5FF40]/30 bg-[#D5FF40]/10 text-[#D5FF40] shadow-[0_0_24px_rgba(213,255,64,0.14)]">
                    <Film size={24} />
                  </div>
                  <p className="mt-4 font-['Space_Grotesk','Inter',sans-serif] text-[15px] font-bold tracking-tight text-white">
                    {settings.ratio || '9:16'} Live Preview
                  </p>
                  <p className="mt-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1 font-mono text-[11.5px] text-slate-300">
                    {settings.engineLabel || 'MAYA'} · {settings.resolution === '1440p' ? '2K' : (settings.resolution || '720p')} ·{' '}
                    {settings.durationSec || 10}s
                  </p>
                  <p className="mt-3 max-w-[220px] text-[12px] leading-relaxed text-slate-400">
                    Your shots and finished video will appear here.
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : compareOpen && comparePrevVersion && activeMedia.kind === 'video' ? (
          <div className="grid grid-cols-2 gap-2">
            <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-black">
              <div className="border-b border-white/[0.08] bg-[#090B10] px-2.5 py-1.5 font-mono text-[11px] text-slate-400">
                Prev · v{comparePrevVersion.version}
              </div>
              <video
                src={comparePrevVersion.url}
                controls
                playsInline
                className="aspect-[9/16] w-full object-contain"
              />
            </div>
            <div className="overflow-hidden rounded-2xl border border-[#D5FF40]/45 bg-black">
              <div className="border-b border-white/[0.08] bg-[#090B10] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#D5FF40]">
                Current · v{currentVideo?.version}
              </div>
              <video
                src={activeMedia.url}
                controls
                playsInline
                className="aspect-[9/16] w-full object-contain"
              />
            </div>
          </div>
        ) : activeMedia.kind === 'video' ? (
          <div className="overflow-hidden rounded-2xl border border-white/[0.1] bg-[#050608] shadow-[0_16px_40px_rgba(0,0,0,0.65)]">
            <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#0A0C12] px-3 py-2">
              <span className="truncate text-[12px] font-semibold text-white/90">
                {activeMedia.title}
              </span>
              <span className="shrink-0 rounded-md bg-[#D5FF40]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#D5FF40]">
                {activeMedia.badge}
              </span>
            </div>

            <div className="flex items-center justify-center bg-black p-2">
              <div className={`relative mx-auto overflow-hidden rounded-xl border border-white/[0.08] bg-black ${aspectClass}`}>
                <video
                  ref={localVideoRef}
                  key={playableVideoUrl}
                  src={playableVideoUrl}
                  playsInline
                  preload="metadata"
                  loop
                  muted={muted}
                  onClick={togglePlay}
                  onPlay={() => {
                    setIsPlaying(true);
                    setPlaybackError('');
                  }}
                  onPause={() => setIsPlaying(false)}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onLoadedMetadata={(e) => {
                    setDuration(e.currentTarget.duration || Number(currentVideo?.durationSec) || 0);
                    setCurrentTime(0);
                    setPlaybackError('');
                  }}
                  onError={() => {
                    if (!useProxyFallback && activeMedia?.url && /^https?:\/\//i.test(activeMedia.url)) {
                      setUseProxyFallback(true);
                    } else {
                      setPlaybackError('Preview stream failed to load.');
                    }
                  }}
                  onEnded={() => setIsPlaying(false)}
                  className="h-full w-full cursor-pointer object-cover"
                />
                {!isPlaying && !playbackError && (
                  <button data-zl-action="play"
                    type="button"
                    onClick={togglePlay}
                    aria-label="Play preview video"
                    className="absolute inset-0 m-auto grid h-12 w-12 place-items-center rounded-full border border-white/25 bg-black/60 text-[#D5FF40] shadow-lg backdrop-blur-xs transition hover:scale-105 hover:bg-black/75 cursor-pointer"
                  >
                    <Play size={20} fill="currentColor" className="translate-x-0.5" />
                  </button>
                )}
                {playbackError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80 p-4 text-center">
                    <p className="text-[12px] text-white/80">{playbackError}</p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPlaybackError('');
                          setUseProxyFallback((prev) => !prev);
                        }}
                        className="rounded-lg bg-[#D5FF40] px-3 py-1.5 text-[11.5px] font-bold text-[#08090C] cursor-pointer"
                      >
                        Retry
                      </button>
                      {activeMedia?.url && (
                        <a
                          href={resolvePlayableMediaUrl(activeMedia.url, true)}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11.5px] font-semibold text-white/85 hover:text-white"
                        >
                          Open Video
                        </a>
                      )}
                    </div>
                  </div>
                )}
                {!activeMedia.isExplicitSelection && (
                  <CaptionLayerOverlay
                    words={aiStudioCaptionWords}
                    currentTime={currentTime}
                    styleId={captionStyleId}
                    sizeScale={captionSizeScale}
                    captionYPercent={captionYPercent}
                    hideCaptions={hideCaptions}
                  />
                )}
              </div>
            </div>

            {/* Video Transport Controls */}
            <div className="border-t border-white/[0.08] bg-[#0A0C12] p-3 space-y-2">
              <div className="flex items-center gap-2 font-mono text-[11.5px] text-slate-400">
                <span className="tabular-nums">{formatClock(currentTime)}</span>
                <input
                  aria-label="Seek preview video"
                  type="range"
                  min="0"
                  max={duration || 0}
                  step="0.05"
                  value={Math.min(currentTime, duration || 0)}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setCurrentTime(val);
                    if (localVideoRef.current) localVideoRef.current.currentTime = val;
                  }}
                  className="h-1 flex-1 cursor-pointer appearance-none rounded-full accent-[#D5FF40] bg-white/15"
                />
                <span className="tabular-nums">{formatClock(duration)}</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button data-zl-action="play"
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="grid h-8 w-8 place-items-center rounded-xl bg-[#D5FF40] text-[#08090C] hover:brightness-105 cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause size={14} fill="currentColor" />
                    ) : (
                      <Play size={14} fill="currentColor" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    aria-label={muted ? 'Unmute' : 'Mute'}
                    className="grid h-8 w-8 place-items-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-slate-300 hover:text-white cursor-pointer"
                  >
                    {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {onToggleCCStudio && !activeMedia.isExplicitSelection && (
                    <button
                      type="button"
                      onClick={onToggleCCStudio}
                      className={`inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-[11.5px] font-semibold cursor-pointer ${
                        showCCStudio
                          ? 'border-[#D5FF40] bg-[#D5FF40] text-[#08090C]'
                          : 'border-white/[0.1] bg-white/[0.04] text-slate-300 hover:text-white'
                      }`}
                    >
                      <MessageSquare size={12} />
                      <span>CC</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const v = localVideoRef.current;
                      if (v?.requestFullscreen) v.requestFullscreen().catch(() => {});
                    }}
                    aria-label="Fullscreen"
                    className="grid h-8 w-8 place-items-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-slate-300 hover:text-white cursor-pointer"
                  >
                    <Maximize2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* High-Res Image Preview Monitor */
          <div className="overflow-hidden rounded-2xl border border-white/[0.1] bg-[#050608] shadow-[0_16px_40px_rgba(0,0,0,0.65)]">
            <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#0A0C12] px-3 py-2">
              <span className="truncate text-[12px] font-semibold text-white/90">
                {activeMedia.title}
              </span>
              <span className="shrink-0 rounded-md bg-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300">
                {activeMedia.badge}
              </span>
            </div>
            <div className="flex items-center justify-center bg-black p-2">
              <div className={`relative mx-auto overflow-hidden rounded-xl border border-white/[0.08] bg-black ${aspectClass}`}>
                <img
                  src={activeMedia.url}
                  alt={activeMedia.title}
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
            {busy && (
              <div className="flex items-center gap-2 border-t border-white/[0.08] bg-[#0A0C12] px-3 py-2 text-[11.5px] text-[#D5FF40]">
                <Loader2 size={13} className="shrink-0 animate-spin" />
                <span className="truncate">{workspace?.stageMessage || 'Continuing production…'}</span>
              </div>
            )}
          </div>
        )}

        {/* Export & Share Bar when a Video is on the monitor */}
        {activeMedia?.kind === 'video' && (
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={isDownloading}
              onClick={() =>
                onExportVideo?.({
                  url: activeMedia.url,
                  kind: 'Videos',
                  title: activeMedia.title || project?.title || 'ZeroLens_Reel',
                })
              }
              className="col-span-2 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#D5FF40] px-3.5 text-[12.5px] font-extrabold text-[#08090C] hover:brightness-105 transition cursor-pointer disabled:opacity-50"
            >
              {isDownloading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Download size={14} />
              )}
              <span>{isDownloading ? 'Exporting…' : 'Export MP4'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!activeMedia?.url) return;
                navigator.clipboard
                  ?.writeText(activeMedia.url)
                  .then(() => {
                    setCopiedShare(true);
                    window.setTimeout(() => setCopiedShare(false), 2000);
                  })
                  .catch(() => {});
              }}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#090B10] px-3 text-[12px] font-semibold text-slate-200 hover:text-white cursor-pointer"
            >
              {copiedShare ? (
                <Check size={13} className="text-[#D5FF40]" />
              ) : (
                <Share2 size={13} />
              )}
              <span>{copiedShare ? 'Copied' : 'Share'}</span>
            </button>
          </div>
        )}

        {/* Live status pill during active generation when media already exists */}
        {busy && activeMedia?.kind === 'video' && (
          <div className="flex items-center gap-2 rounded-xl border border-[#D5FF40]/30 bg-[#D5FF40]/[0.07] px-3 py-2 text-[11.5px] text-white/90">
            <Sparkles size={13} className="shrink-0 text-[#D5FF40]" />
            <span className="truncate">{workspace?.stageMessage || 'Rendering in progress…'}</span>
          </div>
        )}

        {/* Project Media Strip: 1-click preview of Final Cut, Shot Clips, Keyframes & Cast/Set Refs */}
        {mediaStrip.length > 1 && (
          <div className="space-y-2 border-t border-white/[0.07] pt-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Clips &amp; Frames ({mediaStrip.length})
              </span>
              <span className="text-[11px] text-slate-500">Click to preview</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {mediaStrip.map((item) => {
                const isSelected = activeMedia?.url === item.url;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onSelectItem?.(item.isFinal ? null : item)
                    }
                    className={`group relative overflow-hidden rounded-xl border text-left transition cursor-pointer ${
                      isSelected
                        ? 'border-[#D5FF40] ring-1 ring-[#D5FF40]/50'
                        : 'border-white/[0.08] bg-[#090B10] hover:border-white/25'
                    }`}
                  >
                    <div className="relative aspect-[9/11] w-full bg-black">
                      {item.thumbUrl ? (
                        <img
                          src={item.thumbUrl}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      ) : item.kind === 'Videos' ? (
                        <video
                          src={item.url}
                          muted
                          playsInline
                          preload="metadata"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <img
                          src={item.url}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      )}
                      <span className="absolute top-1.5 left-1.5 rounded bg-black/70 px-1 py-0.5 font-mono text-[9.5px] font-bold text-white/90 backdrop-blur-xs">
                        {item.kind === 'Videos' ? (
                          <span className="inline-flex items-center gap-0.5 text-[#D5FF40]">
                            <Play size={8} fill="currentColor" />
                            {item.shortLabel}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5">
                            <ImageIcon size={8} />
                            {item.shortLabel}
                          </span>
                        )}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
