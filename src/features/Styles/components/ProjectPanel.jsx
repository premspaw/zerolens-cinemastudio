import { usesSceneKeyframes } from '../filmWorkflow.js';
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  Copy,
  Download,
  Eye,
  Film,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Lock,
  MapPin,
  Maximize2,
  MessageSquare,
  Mic,
  Package,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Scissors,
  Share2,
  Sparkles,
  SplitSquareHorizontal,
  Square,
  Unlock,
  Upload,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import CaptionLayerOverlay from '../../ZeroEdits/components/CaptionLayerOverlay';
import { formatClock, resolvePlayableMediaUrl } from '../stylesHelpers';

const STAGES = [
  { id: 'plan', num: '①', label: 'Plan' },
  { id: 'look', num: '②', label: 'Look' },
  { id: 'shots', num: '③', label: 'Shots' },
  { id: 'video', num: '④', label: 'Video' },
];

export default function ProjectPanel({
  project,
  workspace,
  activeStage = 'plan',
  onSelectStage,
  onClose,
  busy = false,
  onStop,
  canResume = false,
  onResume,
  videoEngine = 'happywan-standard',
  onSelectVideoEngine,
  // Stage 1: Plan actions
  onUpdateScript,
  onUpdateBeatText,
  onUpdateBeatPatch,
  onReorderBeats,
  onReplaceAudio,
  onPrepareLookFromPlan,
  onGenerateVideoFromDraft,
  onOpenStoryboardModal,
  onRemoveAsset,
  onSelectPreviewItem,
  manualDraft = null,
  // Stage 2: Look actions
  continuityLocked = true,
  onToggleContinuity,
  onUploadLookReference,
  isUploadingReference = false,
  recreatingCharacterId = null,
  onRecreateCharacter,
  recreatingLocationId = null,
  onRecreateLocation,
  onApproveLookKeyframes,
  onRedoBeat,
  // Stage 3: Shots actions
  onRetryFailedBeat,
  onUndoBeat,
  // Stage 4: Video + Export + Recut
  activePreviewItem = null,
  previewVideoRef,
  isPreviewPlaying = false,
  setIsPreviewPlaying,
  previewTime = 0,
  setPreviewTime,
  previewDuration = 0,
  setPreviewDuration,
  previewMuted = false,
  setPreviewMuted,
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
  sceneEditFor,
  updateSceneEdit,
  onApplyRecut,
}) {
  const [previewingClipBeatId, setPreviewingClipBeatId] = useState(null);
  const [recutOpen, setRecutOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [useProxyFallback, setUseProxyFallback] = useState(false);
  const [playbackError, setPlaybackError] = useState('');
  const lookRefInputRef = useRef(null);
  const replaceAudioInputRef = useRef(null);
  const slotInputRefs = useRef({});

  const beats = project?.beats || [];
  const lookAssets = project?.lookAssets || [];
  const videoVersions = project?.videoVersions || [];
  const currentVideo = project?.currentVideo || null;
  const settings = project?.settings || {};
  const usesKeyframes = usesSceneKeyframes(settings.template, settings.mode === 'agent');

  const rawPlan = workspace?.plan || manualDraft?.plan || null;
  const planCharacters =
    Array.isArray(rawPlan?.characters) && rawPlan.characters.length
      ? rawPlan.characters
      : project?.characters || [];
  const planLocations = Array.isArray(rawPlan?.locations) ? rawPlan.locations : [];
  const planProps = Array.isArray(rawPlan?.props) ? rawPlan.props : [];
  const styleBible = rawPlan?.styleBible || null;
  const uploadedSlotRefs = lookAssets.filter((a) => a.badge === 'UPLOADED');

  const findUploadedForSlot = (kind, id, name) => {
    const cleanId = String(id || '').toLowerCase();
    const cleanName = String(name || '').trim().toLowerCase();
    return uploadedSlotRefs.find((asset) => {
      if (asset.referenceType !== kind) return false;
      const target = String(asset.referenceTarget || '').toLowerCase();
      if (
        cleanId &&
        (target === cleanId ||
          String(asset.characterId || '').toLowerCase() === cleanId ||
          String(asset.locationId || '').toLowerCase() === cleanId)
      ) {
        return true;
      }
      if (cleanName && target === cleanName) return true;
      if (kind === 'product' && (!target || target === 'auto' || target === cleanId)) return true;
      return false;
    });
  };

  const hasPlan = Boolean(beats.length > 0 || project?.plan?.script);
  const hasLook = Boolean(lookAssets.length > 0);
  const hasAnyShotReady = beats.some((b) => b.status === 'ready');
  const hasVideo = Boolean(currentVideo?.url || (activePreviewItem?.kind === 'Videos' && activePreviewItem?.url));

  const stageReached = {
    plan: hasPlan,
    look: hasLook,
    shots: hasAnyShotReady || busy && workspace?.pipelineStage === 'motion',
    video: hasVideo,
  };

  // Cumulative beat start/end timestamps
  let runningSec = 0;
  const timedBeats = beats.map((b) => {
    const start = runningSec;
    const dur = Number(b.durationSec || b.duration) || 5;
    runningSec += dur;
    return { ...b, startSecComputed: start, endSecComputed: runningSec };
  });
  const totalTimelineSec = Math.max(1, runningSec || project?.plan?.totalDuration || 10);

  const characterSheets = lookAssets.filter(
    (a) => a.assetRole === 'character-bible' || a.assetRole === 'character-sheet' || a.referenceType === 'character'
  );
  const locationSheets = lookAssets.filter(
    (a) => a.assetRole === 'location-reference' || a.referenceType === 'location'
  );
  const uploadedProductRefs = lookAssets.filter(
    (a) => a.badge === 'UPLOADED' && a.referenceType === 'product'
  );
  const shownUrls = new Set([
    ...characterSheets.map((a) => a.url),
    ...locationSheets.map((a) => a.url),
    ...uploadedProductRefs.map((a) => a.url),
    ...timedBeats.map((b) => b.keyframeUrl).filter(Boolean),
  ]);
  const otherLookImages = lookAssets.filter((a) => a?.url && !shownUrls.has(a.url));

  const isManualLookGate = Boolean(
    manualDraft && manualDraft.stage === 'references_ready' && !busy
  );
  const isManualScriptGate = Boolean(
    manualDraft && manualDraft.stage !== 'references_ready' && !busy
  );

  const videoUrlToPlay =
    currentVideo?.url ||
    (activePreviewItem?.kind === 'Videos' ? activePreviewItem.url : '');

  useEffect(() => {
    setUseProxyFallback(false);
    setPlaybackError('');
  }, [videoUrlToPlay]);

  const playableVideoUrl = resolvePlayableMediaUrl(videoUrlToPlay, useProxyFallback);

  const togglePanelVideoPlay = () => {
    const v = previewVideoRef?.current;
    if (!v) return;
    if (v.paused) {
      setPlaybackError('');
      const p = v.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => {
          if (err?.name === 'NotAllowedError' && !v.muted) {
            v.muted = true;
            setPreviewMuted?.(true);
            v.play().catch(() => setPlaybackError('Tap Play to start video.'));
          } else if (!useProxyFallback && videoUrlToPlay && /^https?:\/\//i.test(videoUrlToPlay)) {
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

  // Compact single-line overall progress across Plan -> Look -> Shots -> Video
  const readyBeatCount = timedBeats.filter((b) => b.status === 'ready').length;
  const totalBeatCount = timedBeats.length;
  const pipeStage = String(workspace?.pipelineStage || workspace?.status || '').toLowerCase();
  const progressPercent = hasVideo || pipeStage === 'complete'
    ? 100
    : pipeStage === 'voice'
      ? 92
      : pipeStage === 'motion' || hasAnyShotReady
        ? totalBeatCount > 0
          ? Math.min(88, Math.round(55 + (readyBeatCount / totalBeatCount) * 33))
          : 70
        : hasLook || pipeStage === 'keyframes' || pipeStage === 'character'
          ? (busy ? 42 : 50)
          : hasPlan
            ? 25
            : busy
              ? 12
              : 0;
  const progressLabel = busy
    ? (workspace?.stageMessage || 'Working on your video…')
    : hasVideo || pipeStage === 'complete'
      ? 'Video ready'
      : hasAnyShotReady
        ? `Shots ${readyBeatCount}/${totalBeatCount}`
        : hasLook
          ? 'Look ready'
          : hasPlan
            ? 'Plan ready'
            : 'Ready to start';

  const maxShotSec =
    String(settings.engine || '').startsWith('happywan')
      ? 45
      : settings.engine === 'magi-2' && settings.resolution === '1080p' ? 30 : 15;
  const uniqueShotUrls = new Set(timedBeats.map((b) => b.videoUrl).filter(Boolean));
  const plannedShotCount =
    settings.template === 'collageBroll'
      ? timedBeats.length
      : Math.max(1, Math.ceil(totalTimelineSec / maxShotSec));
  const displayShotCount = uniqueShotUrls.size > 0 ? uniqueShotUrls.size : plannedShotCount;
  const targetPerShotSec = plannedShotCount === 1
    ? maxShotSec
    : Math.min(maxShotSec, Math.ceil(totalTimelineSec / plannedShotCount));
  let curShotIdx = 1;
  let curShotDur = 0;
  const beatShotNumberById = new Map();
  for (const b of timedBeats) {
    const dur = Number(b.durationSec || b.duration) || 3;
    if (settings.template === 'collageBroll') {
      beatShotNumberById.set(b.id, curShotIdx);
      curShotIdx += 1;
    } else {
      if (curShotDur > 0 && (curShotDur + dur > maxShotSec || (curShotDur + dur > targetPerShotSec && curShotIdx < plannedShotCount))) {
        curShotIdx += 1;
        curShotDur = 0;
      }
      beatShotNumberById.set(b.id, Math.min(displayShotCount, curShotIdx));
      curShotDur += dur;
    }
  }

  const comparePrevVersion =
    videoVersions.length >= 2
      ? videoVersions.find((v) => v.version !== currentVideo?.version) || videoVersions[videoVersions.length - 2]
      : null;

  return (
    <aside className="flex h-full w-full flex-col bg-[#111318] text-white">
      <input
        ref={lookRefInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => onUploadLookReference?.(e)}
      />
      <input
        ref={replaceAudioInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onReplaceAudio?.(file);
        }}
      />

      {/* Panel Header */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="text-[13px] font-semibold uppercase tracking-wider text-white/80">
            Project
          </span>
          {videoVersions.length > 0 && (
            <select
              aria-label="Select video version"
              value={currentVideo?.version || videoVersions[videoVersions.length - 1]?.version || 1}
              onChange={(e) => {
                onSelectVideoVersion?.(Number(e.target.value));
                onSelectStage?.('video');
              }}
              className="h-7 rounded-lg border border-white/[0.1] bg-[#0A0B0E] px-2 text-[12px] font-semibold text-white outline-none cursor-pointer"
            >
              {videoVersions.map((v) => (
                <option key={v.id || v.version} value={v.version}>
                  v{v.version} ({Math.round(v.durationSec || 10)}s)
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {busy && onStop && (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-2.5 text-[12px] font-semibold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
            >
              <Square size={11} fill="currentColor" />
              <span>Stop</span>
            </button>
          )}
          {!busy && canResume && (workspace?.status === 'interrupted' || workspace?.status === 'error') && (
            <div className="flex items-center gap-1.5">
              {onSelectVideoEngine && (
                <select
                  aria-label="Video model for resume"
                  value={videoEngine || workspace?.videoEngine || 'happywan-standard'}
                  onChange={(e) => onSelectVideoEngine(e.target.value)}
                  className="h-8 max-w-[138px] rounded-xl border border-white/15 bg-[#0B0E17] px-2 text-[11.5px] font-semibold text-white outline-none focus:border-[#D5FF40]/60 cursor-pointer"
                >
                  <option value="happywan-standard">HappyWan Std (45s)</option>
                  <option value="happywan-prime">HappyWan Prime (45s)</option>
                  <option value="magi-2">Magic (30s)</option>
                  <option value="maya">MAYA (15s)</option>
                  <option value="omni-flash-1.2">Omni Flash (15s)</option>
                </select>
              )}
              <button
                type="button"
                onClick={() => onResume?.(videoEngine)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl bg-[#D5FF40] px-3 text-[12px] font-bold text-[#0A0B0E] hover:brightness-105 cursor-pointer"
              >
                <Play size={11} fill="currentColor" />
                <span>Resume</span>
              </button>
            </div>
          )}
          {onClose && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              title="Close project panel"
              aria-label="Close project panel"
              className="grid h-9 w-9 lg:h-8 lg:w-8 shrink-0 place-items-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-white/75 transition hover:bg-white/[0.12] hover:text-white active:scale-95 cursor-pointer"
            >
              <X size={17} />
            </button>
          )}
        </div>
      </div>

      {/* Compact One-Line Progress Bar */}
      <div className="flex shrink-0 items-center gap-2.5 border-b border-white/[0.06] bg-[#0B0D12] px-3.5 py-1.5">
        <span className="flex min-w-0 max-w-[46%] items-center gap-1.5 text-[11px] font-medium text-white/65">
          {busy ? (
            <Loader2 size={11} className="shrink-0 animate-spin text-[#D5FF40]" />
          ) : (
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                progressPercent >= 100
                  ? 'bg-emerald-400'
                  : progressPercent > 0
                    ? 'bg-[#D5FF40]'
                    : 'bg-white/25'
              }`}
            />
          )}
          <span className="truncate">{progressLabel}</span>
        </span>
        <div
          role="progressbar"
          aria-label="Project progress"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/[0.08]"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              progressPercent >= 100
                ? 'bg-emerald-400'
                : busy
                  ? 'bg-[#D5FF40] animate-pulse'
                  : 'bg-[#D5FF40]'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-white/65">
          {progressPercent}%
        </span>
      </div>

      {/* 4-Stage Stepper (Always in exact order: Plan -> Look -> Shots -> Video) */}
      <div
        role="tablist"
        aria-label="Project stages"
        className="grid shrink-0 grid-cols-4 gap-1 border-b border-white/[0.08] bg-[#0D0F14] px-3 py-2"
      >
        {STAGES.map((st) => {
          const isActive = activeStage === st.id;
          const isDone = stageReached[st.id];
          return (
            <button
              key={st.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectStage?.(st.id)}
              className={`flex min-h-[40px] lg:min-h-[36px] items-center justify-center gap-1.5 rounded-xl px-2 text-[12px] font-semibold transition cursor-pointer ${
                isActive
                  ? 'bg-[#D5FF40] text-[#0A0B0E]'
                  : isDone
                    ? 'bg-white/[0.04] text-white/85 hover:bg-white/[0.08]'
                    : 'text-white/40 hover:text-white/65'
              }`}
            >
              {isDone && !isActive ? (
                <Check size={12} className="shrink-0 text-emerald-400" />
              ) : (
                <span className="shrink-0">{st.num}</span>
              )}
              <span>{st.label}</span>
            </button>
          );
        })}
      </div>

      {/* Stage Body */}
      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-4 space-y-4">
        {/* ═══════════════════════════ ① PLAN ═══════════════════════════ */}
        {activeStage === 'plan' && (
          <>
            {!hasPlan && !busy ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#0A0B0E] p-6 text-center space-y-3">
                <div>
                  <p className="text-[13.5px] font-semibold text-white/85">Start Your Storyboard</p>
                  <p className="mt-1 text-[12px] leading-relaxed text-white/50">
                    Describe your video in chat or import a script or storyboard.
                  </p>
                </div>
                {onOpenStoryboardModal && (
                  <button
                    type="button"
                    onClick={onOpenStoryboardModal}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D5FF40]/40 bg-[#D5FF40]/12 px-3.5 text-[12px] font-bold text-[#D5FF40] hover:bg-[#D5FF40]/20 transition cursor-pointer"
                  >
                    <LayoutGrid size={13} />
                    <span>Import Script or Storyboard</span>
                  </button>
                )}
              </div>
            ) : !hasPlan && busy ? (
              <div className="rounded-2xl border border-[#D5FF40]/25 bg-[#0A0B0E] p-6 text-center space-y-2">
                <Loader2 size={20} className="mx-auto animate-spin text-[#D5FF40]" />
                <p className="text-[13px] font-semibold text-white">
                  {workspace?.stageMessage || 'Analyzing storyboard & planning shots…'}
                </p>
                <p className="text-[11.5px] text-white/50">
                  Extracting scenes, camera angles, cast, locations, and timing.
                </p>
              </div>
            ) : (
              <>
                {/* Draft action banner at top when paused at Plan / Storyboard review */}
                {isManualScriptGate && (
                  <div className="rounded-2xl border border-[#D5FF40]/40 bg-[#D5FF40]/[0.08] p-3.5 space-y-2.5">
                    <div>
                      <div className="text-[13px] font-bold text-white">
                        Storyboard ready · {timedBeats.length} shots ({Math.round(totalTimelineSec)}s)
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-white/65">
                        Attach optional photos for cast, locations, or products below, edit any shot, then preview references or generate video.
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(usesKeyframes || !settings.template) && (
                        <button data-zl-action="generate"
                          type="button"
                          disabled={busy}
                          onClick={() => onPrepareLookFromPlan?.()}
                          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#D5FF40] px-3.5 text-[12px] font-extrabold text-[#0A0B0E] hover:brightness-105 transition cursor-pointer disabled:opacity-45"
                        >
                          <Sparkles size={13} />
                          <span>{usesKeyframes ? 'Generate Keyframes' : 'Preview References'}</span>
                        </button>
                      )}
                      <button data-zl-action="generate"
                        type="button"
                        disabled={busy}
                        onClick={() => onGenerateVideoFromDraft?.({ skipReferenceRebuild: false })}
                        className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3.5 text-[12px] font-bold transition cursor-pointer disabled:opacity-45 ${
                          usesKeyframes
                            ? 'border border-white/[0.14] bg-white/[0.06] text-white hover:bg-white/[0.12]'
                            : 'flex-1 bg-[#D5FF40] text-[#0A0B0E] hover:brightness-105'
                        }`}
                      >
                        <Play size={12} fill="currentColor" />
                        <span>{usesKeyframes ? 'Direct Video' : 'Generate Video'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* SMART STORYBOARD ASSET CHECKLIST (Products, Characters, Locations, Vibe) */}
                {(planProps.length > 0 ||
                  settings.template === 'productAd' ||
                  planCharacters.length > 0 ||
                  planLocations.length > 0 ||
                  styleBible) && (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#0A0B0E] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[12px] font-semibold uppercase tracking-wider text-white/75">
                          Storyboard Asset Slots
                        </div>
                        <div className="text-[11px] text-white/45">
                          Lock photos for cast, set, or product (unfilled = AI Auto)
                        </div>
                      </div>
                      {isUploadingReference && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D5FF40]">
                          <Loader2 size={12} className="animate-spin" />
                          <span>Uploading…</span>
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {/* Products / Hero Props */}
                      {(planProps.length > 0 || settings.template === 'productAd') &&
                        (planProps.length > 0
                          ? planProps
                          : [{ propId: 'product-hero', name: 'Hero Product', description: 'Exact packaging & label lock' }]
                        ).map((prop, idx) => {
                          const slotKey = `slot-prod-${prop.propId || idx}`;
                          const matched = findUploadedForSlot('product', prop.propId, prop.name);
                          return (
                            <div
                              key={slotKey}
                              className={`flex items-center justify-between gap-2 rounded-xl border p-2 ${
                                matched ? 'border-emerald-400/35 bg-emerald-500/[0.06]' : 'border-white/[0.07] bg-[#111318]'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                {matched ? (
                                  <img src={matched.url} alt={prop.name || 'Product'} className="h-9 w-9 shrink-0 rounded-lg border border-white/15 object-cover" />
                                ) : (
                                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-amber-400/25 bg-amber-500/10 text-amber-300">
                                    <Package size={14} />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Product</span>
                                    <span className="text-[10px] text-white/45">{matched ? 'Locked' : 'AI Auto'}</span>
                                  </div>
                                  <div className="truncate text-[12px] font-semibold text-white">{prop.name || prop.propId || 'Featured Product'}</div>
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isUploadingReference || busy}
                                  onClick={() => slotInputRefs.current[slotKey]?.click()}
                                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2 text-[11px] font-semibold text-white hover:border-[#D5FF40]/50 hover:text-[#D5FF40] cursor-pointer disabled:opacity-40"
                                >
                                  <Upload size={11} />
                                  <span>{matched ? 'Change' : 'Photo'}</span>
                                </button>
                                {matched && onRemoveAsset && (
                                  <button
                                    type="button"
                                    onClick={() => onRemoveAsset(matched.id)}
                                    aria-label="Remove product photo"
                                    className="grid h-7 w-7 place-items-center rounded-lg text-white/45 hover:bg-rose-500/15 hover:text-rose-200 cursor-pointer"
                                  >
                                    <X size={13} />
                                  </button>
                                )}
                                <input
                                  ref={(el) => { slotInputRefs.current[slotKey] = el; }}
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) =>
                                    onUploadLookReference?.(e, {
                                      referenceType: 'product',
                                      referenceTarget: prop.propId || 'auto',
                                      assetTitle: `${prop.name || 'Product'} Reference`,
                                    })
                                  }
                                />
                              </div>
                            </div>
                          );
                        })}

                      {/* Characters */}
                      {planCharacters.map((char, idx) => {
                        const charId = char.characterId || char.id || `character-${idx + 1}`;
                        const slotKey = `slot-char-${charId}`;
                        const matched = findUploadedForSlot('character', charId, char.name);
                        return (
                          <div
                            key={slotKey}
                            className={`flex items-center justify-between gap-2 rounded-xl border p-2 ${
                              matched ? 'border-emerald-400/35 bg-emerald-500/[0.06]' : 'border-white/[0.07] bg-[#111318]'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              {matched ? (
                                <img src={matched.url} alt={char.name || 'Character'} className="h-9 w-9 shrink-0 rounded-lg border border-white/15 object-cover" />
                              ) : (
                                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-emerald-400/25 bg-emerald-500/10 text-emerald-300">
                                  <User size={14} />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">Character</span>
                                  <span className="text-[10px] text-white/45">{matched ? 'Locked' : 'AI Auto'}</span>
                                </div>
                                <div className="truncate text-[12px] font-semibold text-white">{char.name || `Character ${idx + 1}`}</div>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                disabled={isUploadingReference || busy}
                                onClick={() => slotInputRefs.current[slotKey]?.click()}
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2 text-[11px] font-semibold text-white hover:border-[#D5FF40]/50 hover:text-[#D5FF40] cursor-pointer disabled:opacity-40"
                              >
                                <Upload size={11} />
                                <span>{matched ? 'Change' : 'Photo'}</span>
                              </button>
                              {matched && onRemoveAsset && (
                                <button
                                  type="button"
                                  onClick={() => onRemoveAsset(matched.id)}
                                  aria-label="Remove character photo"
                                  className="grid h-7 w-7 place-items-center rounded-lg text-white/45 hover:bg-rose-500/15 hover:text-rose-200 cursor-pointer"
                                >
                                  <X size={13} />
                                </button>
                              )}
                              <input
                                ref={(el) => { slotInputRefs.current[slotKey] = el; }}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) =>
                                  onUploadLookReference?.(e, {
                                    referenceType: 'character',
                                    referenceTarget: charId,
                                    characterId: charId,
                                    assetTitle: `${char.name || 'Character'} Reference`,
                                  })
                                }
                              />
                            </div>
                          </div>
                        );
                      })}

                      {/* Locations */}
                      {planLocations.map((loc, idx) => {
                        const locId = loc.locationId || `location-${idx + 1}`;
                        const slotKey = `slot-loc-${locId}`;
                        const matched = findUploadedForSlot('location', locId, loc.name);
                        return (
                          <div
                            key={slotKey}
                            className={`flex items-center justify-between gap-2 rounded-xl border p-2 ${
                              matched ? 'border-emerald-400/35 bg-emerald-500/[0.06]' : 'border-white/[0.07] bg-[#111318]'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              {matched ? (
                                <img src={matched.url} alt={loc.name || locId} className="h-9 w-9 shrink-0 rounded-lg border border-white/15 object-cover" />
                              ) : (
                                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-sky-400/25 bg-sky-500/10 text-sky-300">
                                  <MapPin size={14} />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">Location</span>
                                  <span className="text-[10px] text-white/45">{matched ? 'Locked' : 'AI Auto'}</span>
                                </div>
                                <div className="truncate text-[12px] font-semibold text-white">{loc.name || `Location ${idx + 1}`}</div>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                disabled={isUploadingReference || busy}
                                onClick={() => slotInputRefs.current[slotKey]?.click()}
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2 text-[11px] font-semibold text-white hover:border-[#D5FF40]/50 hover:text-[#D5FF40] cursor-pointer disabled:opacity-40"
                              >
                                <Upload size={11} />
                                <span>{matched ? 'Change' : 'Photo'}</span>
                              </button>
                              {matched && onRemoveAsset && (
                                <button
                                  type="button"
                                  onClick={() => onRemoveAsset(matched.id)}
                                  aria-label="Remove location photo"
                                  className="grid h-7 w-7 place-items-center rounded-lg text-white/45 hover:bg-rose-500/15 hover:text-rose-200 cursor-pointer"
                                >
                                  <X size={13} />
                                </button>
                              )}
                              <input
                                ref={(el) => { slotInputRefs.current[slotKey] = el; }}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) =>
                                  onUploadLookReference?.(e, {
                                    referenceType: 'location',
                                    referenceTarget: locId,
                                    locationId: locId,
                                    assetTitle: `${loc.name || locId} Reference`,
                                  })
                                }
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {styleBible?.look && (
                      <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-2 text-[11px] text-white/60">
                        <span className="font-semibold text-[#D5FF40]">Vibe:</span>
                        <span className="truncate">{styleBible.look}</span>
                        {Array.isArray(styleBible.paletteHex) && styleBible.paletteHex.length > 0 && (
                          <span className="inline-flex items-center gap-1 ml-auto">
                            {styleBible.paletteHex.slice(0, 5).map((hex) => (
                              <span
                                key={hex}
                                title={hex}
                                style={{ backgroundColor: hex }}
                                className="h-2.5 w-2.5 rounded-full border border-white/20"
                              />
                            ))}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Audio bar with beat markers */}
                <div className="rounded-2xl border border-white/[0.08] bg-[#0A0B0E] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Mic size={14} className="shrink-0 text-white/55" />
                      <span className="truncate text-[13px] font-semibold text-white">
                        {project?.plan?.voiceReferenceFileName ||
                          (settings.voice?.enabled
                            ? `${settings.engineLabel} · Voice speaker`
                            : 'Scene audio / SFX')}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {onOpenStoryboardModal && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={onOpenStoryboardModal}
                          title="Import or replace storyboard"
                          className="min-h-[32px] rounded-lg border border-white/[0.1] bg-white/[0.04] px-2 text-[11.5px] font-medium text-white/75 hover:text-white cursor-pointer disabled:opacity-45"
                        >
                          Storyboard
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => replaceAudioInputRef.current?.click()}
                        className="min-h-[32px] rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 text-[11.5px] font-medium text-white/75 hover:text-white cursor-pointer disabled:opacity-45"
                      >
                        {project?.plan?.voiceReferenceUrl ? 'Replace audio' : 'Upload audio'}
                      </button>
                    </div>
                  </div>

                  {/* Visual beat-marker timeline */}
                  {timedBeats.length > 0 && (
                    <div className="mt-3">
                      <div className="flex h-6 w-full overflow-hidden rounded-lg border border-white/[0.08] bg-[#111318]">
                        {timedBeats.map((b, idx) => {
                          const widthPct = Math.max(6, ((b.endSecComputed - b.startSecComputed) / totalTimelineSec) * 100);
                          return (
                            <div
                              key={b.id}
                              style={{ width: `${widthPct}%` }}
                              title={`B${b.id}: ${b.startSecComputed}–${b.endSecComputed}s`}
                              className={`flex items-center justify-center text-[11.5px] font-mono text-white/65 ${
                                idx > 0 ? 'border-l border-white/[0.12]' : ''
                              }`}
                            >
                              B{b.id}
                            </div>
                          );
                        })}
                      </div>
                      <div className="mt-1 flex justify-between font-mono text-[11.5px] text-white/40">
                        <span>0s</span>
                        <span>{Math.round(totalTimelineSec)}s total</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Script editor */}
                <div className="rounded-2xl border border-white/[0.08] bg-[#0A0B0E] p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[12px] font-semibold uppercase tracking-wider text-white/45">
                      Script / Narration
                    </span>
                    <span className="font-mono text-[12px] text-white/45">
                      {project?.plan?.totalDuration || 10}s · {settings.ratio}
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    disabled={busy}
                    value={project?.plan?.script || ''}
                    onChange={(e) => onUpdateScript?.(e.target.value)}
                    placeholder="Spoken narration or dialogue (optional if visual-only)…"
                    className="custom-scrollbar w-full resize-y rounded-xl border border-white/[0.08] bg-[#111318] p-2.5 text-[13px] leading-relaxed text-white placeholder:text-white/35 outline-none focus:border-white/25 disabled:opacity-60"
                  />
                </div>

                {/* Beats list with timings, editable visual, camera move, and reorder */}
                <div className="space-y-2">
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45">
                    Storyboard Shots ({timedBeats.length})
                  </div>
                  {timedBeats.map((beat, idx) => {
                    const spokenLine =
                      Array.isArray(beat.spokenLines) && beat.spokenLines.length
                        ? beat.spokenLines.map((l) => l.text).filter(Boolean).join(' ')
                        : beat.dialogue || beat.narration || '';
                    return (
                      <div
                        key={beat.id}
                        className="rounded-2xl border border-white/[0.08] bg-[#0A0B0E] p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="shrink-0 rounded-lg bg-[#D5FF40]/15 px-2 py-0.5 font-mono text-[11.5px] font-bold text-[#D5FF40]">
                              B{beat.id}
                            </span>
                            <span className="shrink-0 font-mono text-[11.5px] text-white/50">
                              {beat.startSecComputed}–{beat.endSecComputed}s
                            </span>
                            <span className="truncate text-[12px] font-medium text-white/75">
                              {beat.label}
                            </span>
                          </div>
                          {timedBeats.length > 1 && onReorderBeats && (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                disabled={busy || idx === 0}
                                onClick={() => onReorderBeats(idx, idx - 1)}
                                aria-label="Move beat up"
                                className="grid h-7 w-7 place-items-center rounded-lg text-white/45 hover:bg-white/[0.06] hover:text-white cursor-pointer disabled:opacity-25"
                              >
                                <ArrowUp size={13} />
                              </button>
                              <button
                                type="button"
                                disabled={busy || idx === timedBeats.length - 1}
                                onClick={() => onReorderBeats(idx, idx + 1)}
                                aria-label="Move beat down"
                                className="grid h-7 w-7 place-items-center rounded-lg text-white/45 hover:bg-white/[0.06] hover:text-white cursor-pointer disabled:opacity-25"
                              >
                                <ArrowDown size={13} />
                              </button>
                            </div>
                          )}
                        </div>

                        {beat.keyframeUrl && (
                          <img
                            src={beat.keyframeUrl}
                            alt={beat.label || `Beat ${beat.id}`}
                            className="h-28 w-full rounded-xl border border-white/[0.08] bg-black object-cover"
                          />
                        )}

                        <textarea
                          rows={2}
                          disabled={busy}
                          value={beat.text || beat.visual || ''}
                          onChange={(e) => onUpdateBeatText?.(beat.id, e.target.value)}
                          placeholder="Shot visual composition & action…"
                          className="w-full resize-y rounded-xl border border-white/[0.08] bg-[#111318] p-2 text-[12.5px] leading-snug text-white/90 outline-none focus:border-[#D5FF40]/45 disabled:opacity-60"
                        />

                        <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#111318] px-2.5 py-1.5">
                          <Camera size={12} className="shrink-0 text-sky-300" />
                          <input
                            type="text"
                            disabled={busy}
                            value={beat.cameraMove || beat.camera || ''}
                            onChange={(e) =>
                              onUpdateBeatPatch?.(beat.id, {
                                cameraMove: e.target.value,
                                camera: e.target.value,
                              })
                            }
                            placeholder="Camera move (e.g. 35mm slow push-in)"
                            className="min-w-0 flex-1 bg-transparent text-[12px] text-sky-100 placeholder:text-white/30 outline-none disabled:opacity-60"
                          />
                        </div>

                        {spokenLine && (
                          <div className="rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-[11.5px] italic text-white/65">
                            “{spokenLine}”
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}

        {/* ═══════════════════════════ ② LOOK ═══════════════════════════ */}
        {activeStage === 'look' && (
          <>
            {/* Manual Mode Gate Banner */}
            {isManualLookGate && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D5FF40]/45 bg-[#D5FF40]/[0.08] p-3.5">
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-white">
                    {usesKeyframes ? 'Approve keyframes to render shots' : 'Approve references to render shots'}
                  </div>
                  <div className="text-[12px] text-white/65">
                    Review or redo any image below, then generate video.
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onApproveLookKeyframes}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#D5FF40] px-4 text-[13px] font-bold text-[#0A0B0E] hover:brightness-105 cursor-pointer"
                >
                  <span>Approve → Video</span>
                  <Play size={13} fill="currentColor" />
                </button>
              </div>
            )}

            {/* Top controls: Continuity lock + Upload own ref */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onToggleContinuity}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#0A0B0E] px-3 text-[12px] font-semibold text-white/80 hover:text-white cursor-pointer"
              >
                {continuityLocked ? (
                  <Lock size={13} className="text-[#D5FF40]" />
                ) : (
                  <Unlock size={13} className="text-white/45" />
                )}
                <span>{continuityLocked ? 'Character continuity locked' : 'Continuity unlocked'}</span>
              </button>

              <button
                type="button"
                disabled={isUploadingReference}
                onClick={() => lookRefInputRef.current?.click()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#0A0B0E] px-3 text-[12px] font-semibold text-white/80 hover:text-white cursor-pointer disabled:opacity-45"
              >
                {isUploadingReference ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <ImagePlus size={13} />
                )}
                <span>Upload own ref</span>
              </button>
            </div>

            {/* Cast, Product & Location Sheets */}
            {(characterSheets.length > 0 || locationSheets.length > 0 || uploadedProductRefs.length > 0 || (project?.characters || []).length > 0) && (
              <div className="space-y-2">
                <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45">
                  Cast &amp; Location Sheets
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {characterSheets.map((sheet) => {
                    const matchedChar = (project?.characters || [])[0];
                    const isRedoing = Boolean(recreatingCharacterId);
                    return (
                      <div
                        key={sheet.id || sheet.url}
                        className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0A0B0E]"
                      >
                        <img
                          src={sheet.url}
                          alt={sheet.title || 'Character sheet'}
                          onClick={() =>
                            onSelectPreviewItem?.({
                              kind: 'Images',
                              url: sheet.url,
                              title: sheet.title || 'Cast sheet',
                              badge: 'CAST SHEET',
                            })
                          }
                          className="aspect-square w-full object-cover bg-black cursor-pointer hover:opacity-90 transition"
                        />
                        <div className="flex items-center justify-between gap-1 p-2.5">
                          <span className="truncate text-[12px] font-medium text-white/85">
                            {sheet.title || 'Cast sheet'}
                          </span>
                          {matchedChar && onRecreateCharacter && (
                            <button
                              type="button"
                              disabled={busy || isRedoing}
                              onClick={() => onRecreateCharacter(matchedChar)}
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.1] px-2 text-[12px] text-white/70 hover:text-white cursor-pointer disabled:opacity-40"
                            >
                              <RefreshCw size={11} className={isRedoing ? 'animate-spin' : ''} />
                              <span>Redo</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {locationSheets.map((loc) => {
                    const isRedoing = recreatingLocationId === loc.locationId;
                    return (
                      <div
                        key={loc.id || loc.url}
                        className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0A0B0E]"
                      >
                        <img
                          src={loc.url}
                          alt={loc.title || 'Location'}
                          onClick={() =>
                            onSelectPreviewItem?.({
                              kind: 'Images',
                              url: loc.url,
                              title: loc.title || 'Location reference',
                              badge: 'LOCATION',
                            })
                          }
                          className="aspect-square w-full object-cover bg-black cursor-pointer hover:opacity-90 transition"
                        />
                        <div className="flex items-center justify-between gap-1 p-2.5">
                          <span className="truncate text-[12px] font-medium text-white/85">
                            {loc.title || 'Location'}
                          </span>
                          {loc.locationId && onRecreateLocation && (
                            <button
                              type="button"
                              disabled={busy || isRedoing}
                              onClick={() =>
                                onRecreateLocation({
                                  locationId: loc.locationId,
                                  name: loc.title,
                                  description: workspace?.locationBible || '',
                                })
                              }
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.1] px-2 text-[12px] text-white/70 hover:text-white cursor-pointer disabled:opacity-40"
                            >
                              <RefreshCw size={11} className={isRedoing ? 'animate-spin' : ''} />
                              <span>Redo</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {uploadedProductRefs.map((prod) => (
                    <div
                      key={prod.id || prod.url}
                      className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0A0B0E]"
                    >
                      <img
                        src={prod.url}
                        alt={prod.title || 'Product'}
                        onClick={() =>
                          onSelectPreviewItem?.({
                            kind: 'Images',
                            url: prod.url,
                            title: prod.title || 'Product reference',
                            badge: 'PRODUCT',
                          })
                        }
                        className="aspect-square w-full object-cover bg-black cursor-pointer hover:opacity-90 transition"
                      />
                      <div className="p-2.5">
                        <span className="block truncate text-[12px] font-medium text-white/85">
                          {prod.title || 'Product reference'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Any additional saved / uploaded / generated images for this project */}
            {otherLookImages.length > 0 && (
              <div className="space-y-2">
                <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45">
                  Project Images ({otherLookImages.length})
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {otherLookImages.map((img) => (
                    <div
                      key={img.id || img.url}
                      className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0A0B0E]"
                    >
                      <img
                        src={img.url}
                        alt={img.title || 'Project image'}
                        onClick={() =>
                          onSelectPreviewItem?.({
                            kind: 'Images',
                            url: img.url,
                            title: img.title || 'Project image',
                            badge: img.badge || 'IMAGE',
                          })
                        }
                        className="aspect-square w-full object-cover bg-black cursor-pointer hover:opacity-90 transition"
                      />
                      <div className="p-2.5">
                        <span className="block truncate text-[12px] font-medium text-white/85">
                          {img.title || 'Reference / Frame'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Per-beat Keyframe Grid (Auto & Manual) vs Agent continuity explanation */}
            {usesKeyframes ? (
              <div className="space-y-2">
                <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45">
                  Scene Keyframes ({timedBeats.filter((b) => b.keyframeUrl).length}/{timedBeats.length})
                </div>
                {timedBeats.length === 0 ? (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#0A0B0E] p-5 text-center text-[12px] text-white/45">
                    Keyframes appear here once planning completes.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    {timedBeats.map((beat) => (
                      <div
                        key={beat.id}
                        className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0A0B0E]"
                      >
                        {beat.keyframeUrl ? (
                          <img
                            src={beat.keyframeUrl}
                            alt={`Beat ${beat.id}`}
                            onClick={() =>
                              onSelectPreviewItem?.({
                                kind: 'Images',
                                url: beat.keyframeUrl,
                                title: `Beat ${beat.id} Keyframe`,
                                badge: 'KEYFRAME',
                              })
                            }
                            className="aspect-[9/12] w-full object-cover bg-black cursor-pointer hover:opacity-90 transition"
                          />
                        ) : (
                          <div className="flex aspect-[9/12] w-full flex-col items-center justify-center gap-2 bg-[#141720] text-[12px] text-white/40">
                            {busy ? (
                              <>
                                <Loader2 size={16} className="animate-spin text-white/50" />
                                <span>Generating…</span>
                              </>
                            ) : (
                              <span>Waiting</span>
                            )}
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-1 p-2.5">
                          <span className="truncate font-mono text-[12px] font-semibold text-white">
                            B{beat.id} · {beat.startSecComputed}–{beat.endSecComputed}s
                          </span>
                          {beat.keyframeUrl && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onRedoBeat?.(beat)}
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.1] px-2 text-[12px] text-white/75 hover:text-white cursor-pointer disabled:opacity-40"
                            >
                              <RefreshCw size={11} />
                              <span>Redo</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-white/[0.08] bg-[#0A0B0E] p-4 text-[12px] leading-relaxed text-white/65">
                <span className="font-semibold text-white">Agent Continuity Active:</span> Shots render directly from the Cast, Product, and Location references above using rolling clip continuation rather than static per-beat keyframes.
              </div>
            )}
          </>
        )}

        {/* ═══════════════════════════ ③ SHOTS ═══════════════════════════ */}
        {activeStage === 'shots' && (
          <div className="space-y-2.5">
            {timedBeats.length > 0 && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0A0B0E] px-3 py-2 text-[11.5px] text-white/65">
                <span className="truncate">
                  <strong className="text-white">{displayShotCount}</strong>{' '}
                  {displayShotCount === 1 ? 'generation shot' : 'generation shots'} · {Math.round(totalTimelineSec)}s total ({timedBeats.length} beats)
                </span>
                <span className="shrink-0 font-mono text-[11px] text-[#D5FF40]">
                  {settings.engineLabel || 'MAYA'} · ≤{maxShotSec}s/shot
                </span>
              </div>
            )}
            {timedBeats.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#0A0B0E] p-6 text-center text-[12px] text-white/45">
                Shot rows appear here once your plan is ready.
              </div>
            ) : (
              timedBeats.map((beat) => {
                const isFailed = beat.status === 'failed';
                const isMaking = beat.status === 'making';
                const isReady = beat.status === 'ready';
                const isPreviewing = previewingClipBeatId === beat.id;

                return (
                  <div
                    key={beat.id}
                    className={`rounded-2xl border p-3 transition ${
                      isFailed
                        ? 'border-rose-500/45 bg-rose-500/[0.08]'
                        : 'border-white/[0.08] bg-[#0A0B0E]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {/* Thumbnail */}
                      <div className="relative h-14 w-11 shrink-0 overflow-hidden rounded-xl border border-white/[0.08] bg-[#141720]">
                        {beat.keyframeUrl ? (
                          <img
                            src={beat.keyframeUrl}
                            alt={`B${beat.id}`}
                            className="h-full w-full object-cover"
                          />
                        ) : beat.videoUrl ? (
                          <video
                            src={beat.videoUrl}
                            muted
                            playsInline
                            preload="metadata"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center font-mono text-[12px] text-white/40">
                            B{beat.id}
                          </div>
                        )}
                      </div>

                      {/* Info */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[13px] font-semibold text-white">
                            B{beat.id} {beat.startSecComputed}–{beat.endSecComputed}s
                          </span>
                          {beat.activeVersionNumber > 1 && (
                            <span className="rounded-md bg-white/[0.08] px-1.5 py-0.5 font-mono text-[12px] text-white/75">
                              v{beat.activeVersionNumber}
                            </span>
                          )}
                          {/* Status pill */}
                          {isReady && (
                            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-400">
                              <Check size={12} /> ready
                            </span>
                          )}
                          {isMaking && (
                            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-amber-300">
                              <Loader2 size={12} className="animate-spin" /> making
                            </span>
                          )}
                          {isFailed && (
                            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-rose-300">
                              <AlertCircle size={12} /> failed
                            </span>
                          )}
                          {!isReady && !isMaking && !isFailed && (
                            <span className="text-[12px] text-white/40">○ waiting</span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[12px] text-white/55">
                          {beat.text || beat.label}
                        </p>
                        <div className="mt-0.5 font-mono text-[12px] text-white/40">
                          {displayShotCount === 1
                            ? `Single ${Math.round(totalTimelineSec)}s shot · ${settings.engineLabel}`
                            : `Shot ${beatShotNumberById.get(beat.id) || 1}/${displayShotCount} · ${settings.engineLabel}`}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex shrink-0 items-center gap-1.5">
                        {isFailed ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onRetryFailedBeat?.(beat)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-400/50 bg-rose-500/20 px-3 text-[12px] font-semibold text-rose-100 hover:bg-rose-500/30 cursor-pointer disabled:opacity-45"
                          >
                            <RotateCcw size={13} />
                            <span>{workspace.pendingProduction && workspace.status === 'error' ? 'Retry project' : 'Retry'}</span>
                          </button>
                        ) : (
                          <>
                            {beat.videoUrl && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPreviewingClipBeatId(isPreviewing ? null : beat.id);
                                  onSelectPreviewItem?.({
                                    kind: 'Videos',
                                    url: beat.videoUrl,
                                    title: `Beat ${beat.id} · ${beat.label || 'Shot clip'}`,
                                    badge: `SHOT B${beat.id}`,
                                  });
                                }}
                                title="Preview single clip"
                                aria-label={`Preview beat ${beat.id}`}
                                className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-white/75 hover:text-white cursor-pointer"
                              >
                                <Eye size={14} />
                              </button>
                            )}
                            {beat.canUndo && (
                              <button
                                type="button"
                                onClick={() => onUndoBeat?.(beat.id)}
                                title="Instant Undo (0⚡)"
                                className="inline-flex h-9 items-center gap-1 rounded-xl border border-white/[0.1] bg-white/[0.04] px-2.5 text-[12px] font-medium text-white/80 hover:text-white cursor-pointer"
                              >
                                <RotateCcw size={12} />
                                <span>Undo</span>
                              </button>
                            )}
                            {isReady && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => onRedoBeat?.(beat)}
                                title={`Redo beat ${beat.id} (${beat.redoShortsCost}⚡)`}
                                aria-label={`Redo beat ${beat.id}`}
                                className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-white/75 hover:text-white cursor-pointer disabled:opacity-40"
                              >
                                <RefreshCw size={14} />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Inline single-clip player when Preview is clicked */}
                    {isPreviewing && beat.videoUrl && (
                      <div className="mt-3 overflow-hidden rounded-xl border border-white/[0.1] bg-black">
                        <video
                          src={resolvePlayableMediaUrl(beat.videoUrl)}
                          controls
                          autoPlay
                          playsInline
                          preload="metadata"
                          className="max-h-64 w-full object-contain"
                        />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ═══════════════════════════ ④ VIDEO ═══════════════════════════ */}
        {activeStage === 'video' && (
          <>
            {!videoUrlToPlay ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#0A0B0E] px-6 py-12 text-center">
                <Film size={24} className="text-white/35" />
                <p className="mt-3 text-[13px] font-semibold text-white/80">No finished video yet</p>
                <p className="mt-1 text-[12px] text-white/45">
                  Once your shots finish rendering, your assembled video and export tools appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* Version pills + Compare toggle */}
                {videoVersions.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {videoVersions.map((ver) => {
                        const active =
                          (currentVideo?.version || videoVersions[videoVersions.length - 1]?.version) ===
                          ver.version;
                        return (
                          <button
                            key={ver.id || ver.version}
                            type="button"
                            onClick={() => onSelectVideoVersion?.(ver.version)}
                            className={`min-h-[34px] rounded-xl border px-3 font-mono text-[12px] font-semibold transition cursor-pointer ${
                              active
                                ? 'border-[#D5FF40] bg-[#D5FF40] text-[#0A0B0E]'
                                : 'border-white/[0.1] bg-[#0A0B0E] text-white/70 hover:text-white'
                            }`}
                          >
                            v{ver.version}
                          </button>
                        );
                      })}
                    </div>

                    {comparePrevVersion && (
                      <button
                        type="button"
                        onClick={() => setCompareOpen((prev) => !prev)}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 text-[12px] font-semibold cursor-pointer ${
                          compareOpen
                            ? 'border-white/30 bg-white/[0.1] text-white'
                            : 'border-white/[0.1] bg-[#0A0B0E] text-white/70 hover:text-white'
                        }`}
                      >
                        <SplitSquareHorizontal size={13} />
                        <span>Compare</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Video Player (or Side-by-Side Compare) */}
                {compareOpen && comparePrevVersion ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-black">
                      <div className="border-b border-white/[0.08] bg-[#0A0B0E] px-2.5 py-1.5 font-mono text-[12px] text-white/60">
                        Previous · v{comparePrevVersion.version}
                      </div>
                      <video
                        src={comparePrevVersion.url}
                        controls
                        playsInline
                        className="aspect-[9/16] w-full object-contain"
                      />
                    </div>
                    <div className="overflow-hidden rounded-2xl border border-[#D5FF40]/40 bg-black">
                      <div className="border-b border-white/[0.08] bg-[#0A0B0E] px-2.5 py-1.5 font-mono text-[12px] font-semibold text-[#D5FF40]">
                        Current · v{currentVideo?.version}
                      </div>
                      <video
                        src={videoUrlToPlay}
                        controls
                        playsInline
                        className="aspect-[9/16] w-full object-contain"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-2xl border border-white/[0.1] bg-black">
                    <div
                      className={`relative mx-auto w-full ${
                        settings.ratio === '16:9'
                          ? 'aspect-[16/9]'
                          : settings.ratio === '1:1'
                            ? 'aspect-square max-w-[340px]'
                            : 'aspect-[9/16] max-h-[54dvh]'
                      }`}
                    >
                      <video
                        ref={previewVideoRef}
                        key={playableVideoUrl}
                        src={playableVideoUrl}
                        playsInline
                        preload="metadata"
                        muted={previewMuted}
                        onClick={togglePanelVideoPlay}
                        onPlay={() => {
                          setIsPreviewPlaying?.(true);
                          setPlaybackError('');
                        }}
                        onPause={() => setIsPreviewPlaying?.(false)}
                        onTimeUpdate={(e) => setPreviewTime?.(e.currentTarget.currentTime)}
                        onLoadedMetadata={(e) => {
                          setPreviewDuration?.(
                            e.currentTarget.duration || Number(currentVideo?.durationSec) || 0
                          );
                          setPreviewTime?.(0);
                          setPlaybackError('');
                        }}
                        onError={() => {
                          if (!useProxyFallback && videoUrlToPlay && /^https?:\/\//i.test(videoUrlToPlay)) {
                            setUseProxyFallback(true);
                          } else {
                            setPlaybackError('Preview stream failed to load.');
                          }
                        }}
                        onEnded={() => setIsPreviewPlaying?.(false)}
                        className="h-full w-full cursor-pointer object-contain"
                      />
                      {!isPreviewPlaying && !playbackError && (
                        <button data-zl-action="play"
                          type="button"
                          onClick={togglePanelVideoPlay}
                          aria-label="Play video"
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
                            {videoUrlToPlay && (
                              <a
                                href={resolvePlayableMediaUrl(videoUrlToPlay, true)}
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
                      <CaptionLayerOverlay
                        words={aiStudioCaptionWords}
                        currentTime={previewTime}
                        styleId={captionStyleId}
                        sizeScale={captionSizeScale}
                        captionYPercent={captionYPercent}
                        hideCaptions={hideCaptions}
                      />
                    </div>

                    {/* Clean player transport bar */}
                    <div className="border-t border-white/[0.08] bg-[#0A0B0E] p-3 space-y-2">
                      <div className="flex items-center gap-2 font-mono text-[12px] text-white/60">
                        <span className="tabular-nums">{formatClock(previewTime)}</span>
                        <input
                          aria-label="Seek video"
                          type="range"
                          min="0"
                          max={previewDuration || 0}
                          step="0.05"
                          value={Math.min(previewTime, previewDuration || 0)}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setPreviewTime?.(val);
                            if (previewVideoRef?.current) previewVideoRef.current.currentTime = val;
                          }}
                          className="h-1 flex-1 cursor-pointer appearance-none rounded-full accent-[#D5FF40] bg-white/15"
                        />
                        <span className="tabular-nums">{formatClock(previewDuration)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <button data-zl-action="play"
                            type="button"
                            onClick={togglePanelVideoPlay}
                            aria-label={isPreviewPlaying ? 'Pause' : 'Play'}
                            className="grid h-9 w-9 place-items-center rounded-xl bg-[#D5FF40] text-[#0A0B0E] hover:brightness-105 cursor-pointer"
                          >
                            {isPreviewPlaying ? (
                              <Pause size={15} fill="currentColor" />
                            ) : (
                              <Play size={15} fill="currentColor" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewMuted?.((m) => !m)}
                            aria-label={previewMuted ? 'Unmute' : 'Mute'}
                            className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-white/75 hover:text-white cursor-pointer"
                          >
                            {previewMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={onToggleCCStudio}
                            className={`inline-flex h-9 items-center gap-1 rounded-xl border px-3 text-[12px] font-semibold cursor-pointer ${
                              showCCStudio
                                ? 'border-[#D5FF40] bg-[#D5FF40] text-[#0A0B0E]'
                                : 'border-white/[0.1] bg-white/[0.04] text-white/80 hover:text-white'
                            }`}
                          >
                            <MessageSquare size={13} />
                            <span>Captions</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const v = previewVideoRef?.current;
                              if (v?.requestFullscreen) v.requestFullscreen().catch(() => {});
                            }}
                            aria-label="Fullscreen"
                            className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-white/75 hover:text-white cursor-pointer"
                          >
                            <Maximize2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Primary Actions: Export MP4, Share link, Recut */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={() =>
                      onExportVideo?.({
                        url: videoUrlToPlay,
                        kind: 'Videos',
                        title: project?.title || 'ZeroLens_Reel',
                      })
                    }
                    className="col-span-2 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#D5FF40] px-4 text-[13px] font-bold text-[#0A0B0E] hover:brightness-105 cursor-pointer disabled:opacity-50"
                  >
                    {isDownloading ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Download size={15} />
                    )}
                    <span>{isDownloading ? 'Exporting…' : 'Export MP4'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!videoUrlToPlay) return;
                      navigator.clipboard
                        ?.writeText(videoUrlToPlay)
                        .then(() => {
                          setCopiedShare(true);
                          window.setTimeout(() => setCopiedShare(false), 2000);
                        })
                        .catch(() => {});
                    }}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#0A0B0E] px-3 text-[12px] font-semibold text-white/85 hover:text-white cursor-pointer"
                  >
                    {copiedShare ? (
                      <Check size={14} className="text-[#D5FF40]" />
                    ) : (
                      <Share2 size={14} />
                    )}
                    <span>{copiedShare ? 'Copied' : 'Share'}</span>
                  </button>
                </div>

                {/* Recut accordion */}
                {timedBeats.length > 0 && sceneEditFor && (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#0A0B0E] p-3">
                    <button
                      type="button"
                      onClick={() => setRecutOpen((prev) => !prev)}
                      className="flex w-full items-center justify-between text-[13px] font-semibold text-white/85 hover:text-white cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Scissors size={14} className="text-white/55" />
                        <span>Recut &amp; trim scenes</span>
                      </span>
                      <span className="text-[12px] text-white/45">
                        {recutOpen ? 'Hide' : 'Open'}
                      </span>
                    </button>

                    {recutOpen && (
                      <div className="mt-3 space-y-2.5 border-t border-white/[0.08] pt-3">
                        {timedBeats.map((beat) => {
                          const edit = sceneEditFor(beat);
                          const maxDur = Number(beat.sourceDuration || beat.duration) || 5;
                          return (
                            <div
                              key={beat.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#111318] px-3 py-2 text-[12px]"
                            >
                              <label className="inline-flex items-center gap-2 font-medium text-white cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={edit.include}
                                  onChange={(e) =>
                                    updateSceneEdit?.(beat.id, { include: e.target.checked })
                                  }
                                  className="rounded accent-[#D5FF40]"
                                />
                                <span>B{beat.id}</span>
                              </label>
                              <div className="flex items-center gap-1.5 font-mono text-white/70">
                                <span>In</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={maxDur}
                                  step={0.5}
                                  value={edit.start}
                                  onChange={(e) =>
                                    updateSceneEdit?.(beat.id, { start: Number(e.target.value) })
                                  }
                                  className="h-7 w-14 rounded-lg border border-white/[0.1] bg-[#0A0B0E] px-1.5 text-center text-white"
                                />
                                <span>Out</span>
                                <input
                                  type="number"
                                  min={0.5}
                                  max={maxDur}
                                  step={0.5}
                                  value={edit.end}
                                  onChange={(e) =>
                                    updateSceneEdit?.(beat.id, { end: Number(e.target.value) })
                                  }
                                  className="h-7 w-14 rounded-lg border border-white/[0.1] bg-[#0A0B0E] px-1.5 text-center text-white"
                                />
                              </div>
                            </div>
                          );
                        })}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={onApplyRecut}
                          className="min-h-[38px] w-full rounded-xl bg-[#D5FF40] text-[12px] font-bold text-[#0A0B0E] hover:brightness-105 cursor-pointer disabled:opacity-45"
                        >
                          Apply Recut (New Version)
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

