"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Brackets,
  Camera,
  ChevronUp,
  FastForward,
  Minus,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Scissors,
  SkipBack,
  Sparkles,
  Trash2,
  Undo2,
  X,
  ZoomIn,
} from "lucide-react";
import { cn } from "../../../../lib/utils";
import {
  Icon3DBackdrop,
  Icon3DCaptions,
  Icon3DClapper,
  Icon3DMotionCube,
  Icon3DSoundWave,
} from "../../components/SketchDirectorIcons";
import {
  type CameraStylePresetId,
  type CapsuleMotionTelemetry,
  type ComputedTimelineClip,
  type EditedCaptionWord,
  type PinpointRange,
  type SamBackgroundSpan,
  type SfxCueItem,
  type TalkingPointAnimation,
  type TimelineClip,
  formatTimecode,
} from "./editTableTypes";

interface EditTableTimelineProps {
  hasMedia: boolean;
  videoUrl?: string | null;
  isPlaying: boolean;
  setIsPlaying: (v: boolean) => void;
  playheadSec: number;
  setPlayheadSec: (sec: number) => void;
  totalEditDuration: number;
  prunedDuration: number;
  computedClips: ComputedTimelineClip[];
  activeClips: ComputedTimelineClip[];
  selectedClipId: string | null;
  setSelectedClipId: (id: string | null) => void;
  selectedRange: PinpointRange | null;
  setSelectedRange: (r: PinpointRange | null) => void;
  animations: TalkingPointAnimation[];
  backgrounds: SamBackgroundSpan[];
  editedWords: EditedCaptionWord[];
  captionsEnabled: boolean;
  onSyncAudioCaptions: () => void;
  audioSyncComplete: boolean;
  isSyncingAudio: boolean;
  onToggleCaptions: () => void;
  sfxCues: SfxCueItem[];
  capsuleMotion: CapsuleMotionTelemetry | null;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSplitAt: (editSec: number) => void;
  onCutClipOrRange: () => void;
  pendingAutoCutsCount?: number;
  onTriggerAutoClean?: () => void;
  isApplyingAutoCuts?: boolean;
  autoEditFx?: {
    active: boolean;
    currentIndex: number;
    total: number;
    currentLabel: string;
    currentEditSec: number;
    snipFlashKey: number;
  } | null;
  onRestoreSingleClip: (clipId: string) => void;
  onRestoreAllCuts: () => void;
  onTrimClipRawEdge: (clipId: string, edge: "left" | "right", deltaSec: number) => void;
  onSetSpeed: (rate: number) => void;
  onToggleZoomPunch: () => void;
  onQuickAddAnimation: () => void;
  onDeleteAnimation: (animId: string) => void;
  onMoveAnimation: (animId: string, newStartSec: number) => void;
  onQuickAddSamBg: () => void;
  onDeleteSamBg: (bgId: string) => void;
  onQuickAddSfx: () => void;
  onDeleteSfx: (sfxId: string) => void;
  onRevertMayaClip?: (clipId: string) => void;
  onApplyCameraPreset?: (preset: CameraStylePresetId) => void;
  onPolishMyReel?: () => void;
  isPolishingReel?: boolean;
  onEditCaptionPhrase?: (words: EditedCaptionWord[], nextText: string) => void;
}

export default function EditTableTimeline({
  hasMedia,
  videoUrl = null,
  isPlaying,
  setIsPlaying,
  playheadSec,
  setPlayheadSec,
  totalEditDuration,
  prunedDuration,
  computedClips,
  activeClips,
  selectedClipId,
  setSelectedClipId,
  selectedRange,
  setSelectedRange,
  animations,
  backgrounds,
  editedWords,
  captionsEnabled,
  onSyncAudioCaptions,
  audioSyncComplete,
  isSyncingAudio,
  onToggleCaptions,
  sfxCues,
  capsuleMotion,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSplitAt,
  onCutClipOrRange,
  pendingAutoCutsCount = 0,
  onTriggerAutoClean,
  isApplyingAutoCuts = false,
  autoEditFx = null,
  onRestoreSingleClip,
  onRestoreAllCuts,
  onTrimClipRawEdge,
  onSetSpeed,
  onToggleZoomPunch,
  onQuickAddAnimation,
  onDeleteAnimation,
  onMoveAnimation,
  onQuickAddSamBg,
  onDeleteSamBg,
  onQuickAddSfx,
  onDeleteSfx,
  onRevertMayaClip,
  onApplyCameraPreset,
  onPolishMyReel,
  isPolishingReel = false,
  onEditCaptionPhrase,
}: EditTableTimelineProps) {
  const [pxPerSec, setPxPerSec] = useState<number>(34);
  const [showPrunedSlices, setShowPrunedSlices] = useState<boolean>(false);
  const [toolHint, setToolHint] = useState<string | null>(null);
  const [camMenuPos, setCamMenuPos] = useState<{ left: number; bottom: number } | null>(null);
  const [autoMenuPos, setAutoMenuPos] = useState<{ left: number; bottom: number } | null>(null);
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);
  const [editingCaptionId, setEditingCaptionId] = useState<string | null>(null);
  const [editingCaptionDraft, setEditingCaptionDraft] = useState<string>("");
  const camBtnRef = useRef<HTMLButtonElement | null>(null);
  const autoBtnRef = useRef<HTMLButtonElement | null>(null);
  const scrollWrapRef = useRef<HTMLDivElement | null>(null);
  const rulerDragRef = useRef<{ mode: "scrub" | "range"; anchorSec: number } | null>(null);
  const selectionDragRef = useRef<{ mode: "move" | "start" | "end"; startX: number; initial: PinpointRange } | null>(null);

  // Decode real PCM audio waveform peaks only for small local/blob videos so large remote MP4s
  // never download twice or starve the <video> player's streaming buffer.
  React.useEffect(() => {
    if (!hasMedia || !videoUrl || typeof window === "undefined") {
      setWaveformPeaks([]);
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const isBlob = videoUrl.startsWith("blob:");
          if (!isBlob) {
            const head = await fetch(videoUrl, { method: "HEAD", signal: controller.signal }).catch(() => null);
            const headLen = Number(head?.headers.get("content-length") || 0);
            // Skip downloading >15MB remote MP4s a second time for waveform bars (fallback bars stay instant)
            if (headLen > 15 * 1024 * 1024) return;
          }
          const res = await fetch(videoUrl, { signal: controller.signal });
          if (!res.ok) return;
          const contentLen = Number(res.headers.get("content-length") || 0);
          if (contentLen > 15 * 1024 * 1024) return;
          const buf = await res.arrayBuffer();
          if (cancelled || buf.byteLength > 15 * 1024 * 1024) return;
          const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
          if (!AudioCtx) return;
          const ctx = new AudioCtx();
          try {
            const decoded = await ctx.decodeAudioData(buf);
            if (cancelled) return;
            const channel = decoded.getChannelData(0);
            const barCount = 180;
            const blockSize = Math.max(1, Math.floor(channel.length / barCount));
            const rawPeaks: number[] = [];
            let maxPeak = 0.001;
            for (let i = 0; i < barCount; i++) {
              const start = i * blockSize;
              const end = Math.min(channel.length, start + blockSize);
              let sumSq = 0;
              const stride = Math.max(1, Math.floor((end - start) / 64));
              let count = 0;
              for (let j = start; j < end; j += stride) {
                const s = channel[j];
                sumSq += s * s;
                count++;
              }
              const rms = Math.sqrt(sumSq / Math.max(1, count));
              rawPeaks.push(rms);
              if (rms > maxPeak) maxPeak = rms;
            }
            const normalized = rawPeaks.map((v) => Math.max(0.08, Math.min(1, v / maxPeak)));
            if (!cancelled) setWaveformPeaks(normalized);
          } finally {
            void ctx.close().catch(() => {});
          }
        } catch {
          // Silently keep fallback bars if CORS or codec blocks Web Audio decode
        }
      })();
    }, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [hasMedia, videoUrl]);

  // Auto-follow animated ghost-editor scissors smoothly along the timeline
  React.useEffect(() => {
    if (!autoEditFx?.active || !scrollWrapRef.current) return;
    const el = scrollWrapRef.current;
    const targetX = autoEditFx.currentEditSec * pxPerSec - el.clientWidth * 0.45;
    el.scrollTo({ left: Math.max(0, targetX), behavior: "smooth" });
  }, [autoEditFx?.active, autoEditFx?.currentEditSec, pxPerSec]);

  const safeDuration = Math.max(6, totalEditDuration);
  const trackWidthPx = Math.max(640, Math.ceil(safeDuration * pxPerSec) + 80);

  const selectedClip: TimelineClip | null = useMemo(
    () => computedClips.find((c) => c.id === selectedClipId) || null,
    [computedClips, selectedClipId]
  );

  // Group edited words into clean phrase blocks on Track 2 (with click-to-edit word refs)
  const captionBlocks = useMemo(() => {
    if (!editedWords.length) return [];
    const groups: Array<{ id: string; start: number; end: number; text: string; words: EditedCaptionWord[] }> = [];
    for (let i = 0; i < editedWords.length; i += 5) {
      const slice = editedWords.slice(i, i + 5);
      groups.push({
        id: `cap-${i}`,
        start: slice[0].editStart,
        end: slice[slice.length - 1].editEnd,
        text: slice.map((w) => w.word).join(" "),
        words: slice,
      });
    }
    return groups;
  }, [editedWords]);

  // Ruler tick interval adapts cleanly from 5-sec reels up to 5-minute (300s) reels
  const tickStepSec = pxPerSec >= 48 ? 1 : pxPerSec >= 22 ? 2 : pxPerSec >= 12 ? 5 : 10;
  const ticks = useMemo(() => {
    const list: number[] = [];
    const limit = Math.ceil(safeDuration) + tickStepSec;
    for (let t = 0; t <= limit; t += tickStepSec) list.push(t);
    return list;
  }, [safeDuration, tickStepSec]);

  const clientXToSec = (clientX: number): number => {
    const el = scrollWrapRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const xInTrack = clientX - rect.left + el.scrollLeft;
    return Math.max(0, Math.min(totalEditDuration, +(xInTrack / pxPerSec).toFixed(3)));
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hasMedia) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const sec = clientXToSec(e.clientX);
    if (e.shiftKey) {
      const anchorSec = Math.min(Math.max(0, totalEditDuration - 0.25), sec);
      rulerDragRef.current = { mode: "range", anchorSec };
      setSelectedRange({ start: anchorSec, end: Math.min(totalEditDuration, anchorSec + 0.5) });
    } else {
      rulerDragRef.current = { mode: "scrub", anchorSec: sec };
      setPlayheadSec(sec);
    }
  };

  const handleRulerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!rulerDragRef.current || !hasMedia) return;
    const sec = clientXToSec(e.clientX);
    if (rulerDragRef.current.mode === "range") {
      const a = rulerDragRef.current.anchorSec;
      setSelectedRange({
        start: Math.min(a, sec),
        end: Math.max(a + 0.15, Math.max(a, sec)),
      });
    } else {
      setPlayheadSec(sec);
    }
  };

  const handleRulerPointerUp = () => {
    rulerDragRef.current = null;
  };

  const startSelectedRangeDrag = (e: React.PointerEvent, mode: "move" | "start" | "end") => {
    if (!selectedRange) return;
    e.preventDefault();
    e.stopPropagation();
    selectionDragRef.current = { mode, startX: e.clientX, initial: { ...selectedRange } };
    const onMove = (ev: PointerEvent) => {
      const drag = selectionDragRef.current;
      if (!drag) return;
      const delta = (ev.clientX - drag.startX) / pxPerSec;
      const duration = drag.initial.end - drag.initial.start;
      if (drag.mode === "move") {
        const start = Math.max(0, Math.min(totalEditDuration - duration, drag.initial.start + delta));
        setSelectedRange({ start: +start.toFixed(2), end: +(start + duration).toFixed(2) });
      } else if (drag.mode === "start") {
        const start = Math.max(0, Math.min(drag.initial.end - 0.25, drag.initial.start + delta));
        setSelectedRange({ start: +start.toFixed(2), end: drag.initial.end });
      } else {
        const end = Math.min(totalEditDuration, Math.max(drag.initial.start + 0.25, drag.initial.end + delta));
        setSelectedRange({ start: drag.initial.start, end: +end.toFixed(2) });
      }
    };
    const onUp = () => {
      selectionDragRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const createOrClearSelectedRange = () => {
    if (selectedRange) {
      setSelectedRange(null);
      return;
    }
    const duration = Math.min(6, totalEditDuration);
    const start = Math.max(0, Math.min(Math.max(0, totalEditDuration - 0.25), playheadSec));
    setSelectedRange({ start: +start.toFixed(2), end: +Math.min(totalEditDuration, start + duration).toFixed(2) });
  };

  const startTrimDrag = (
    e: React.PointerEvent,
    clipId: string,
    edge: "left" | "right"
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedRange(null);
    setSelectedClipId(clipId);
    const startX = e.clientX;
    let lastDelta = 0;
    const onMove = (ev: PointerEvent) => {
      const totalDeltaSec = (ev.clientX - startX) / pxPerSec;
      const stepDelta = totalDeltaSec - lastDelta;
      if (Math.abs(stepDelta) >= 0.02) {
        lastDelta = totalDeltaSec;
        onTrimClipRawEdge(clipId, edge, stepDelta);
      }
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const startMoveAnimDrag = (
    e: React.PointerEvent,
    anim: TalkingPointAnimation
  ) => {
    e.stopPropagation();
    const startX = e.clientX;
    const origStart = anim.startSec;
    const onMove = (ev: PointerEvent) => {
      const deltaSec = (ev.clientX - startX) / pxPerSec;
      onMoveAnimation(anim.id, Math.max(0, +(origStart + deltaSec).toFixed(2)));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const prunedClips = useMemo(
    () => computedClips.filter((c) => !c.enabled),
    [computedClips]
  );

  const activeHelperMessage = useMemo(() => {
    if (toolHint) return toolHint;
    if (selectedRange) {
      return "Part selected. Drag the green section to move it, or drag either edge to adjust the selection.";
    }
    return "Quick guide: hover any button above to see what it does, or click + Animation to add 3D motion graphics.";
  }, [toolHint, selectedRange]);

  return (
    <section
      aria-label="Multi-Track Edit Table Timeline"
      className="edit-timeline h-[258px] sm:h-[272px] shrink-0 border-t border-white/[0.08] bg-[#0C0E15] flex flex-col select-none"
    >
      {/* Timeline Toolbar */}
      <div className="edit-timeline-toolbar h-11 px-3 border-b border-white/[0.07] bg-[#11141E]/95 backdrop-blur-md flex items-center justify-start gap-2 overflow-x-auto scrollbar-none shrink-0">
        {/* Left: Transport, Live Timecode & Undo/Redo */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-label="Jump to Start"
            disabled={!hasMedia}
            onClick={() => setPlayheadSec(0)}
            className="size-7 rounded-lg border border-white/[0.08] bg-[#171B26] grid place-items-center text-[#C0C2B8] hover:text-white hover:border-white/20 disabled:opacity-40 transition cursor-pointer"
          >
            <SkipBack className="size-3.5" />
          </button>
          <button data-zl-action="play"
            type="button"
            aria-label={isPlaying ? "Pause" : "Play"}
            disabled={!hasMedia}
            onClick={() => setIsPlaying(!isPlaying)}
            className="h-7 px-3 rounded-lg bg-[#D5FF40] text-[#0A0B0E] inline-flex items-center gap-1.5 text-xs font-extrabold hover:bg-[#E2FF70] shadow-[0_2px_10px_rgba(213,255,64,0.2)] disabled:opacity-40 transition cursor-pointer"
          >
            {isPlaying ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 fill-current" />}
            <span>{isPlaying ? "Pause" : "Play"}</span>
          </button>

          <div className="inline-flex h-7 items-center rounded-lg border border-white/[0.08] bg-[#141824] px-1" title="Zoom the timeline in or out">
            <button
              type="button"
              aria-label="Zoom Out Timeline"
              onClick={() => setPxPerSec((p) => Math.max(8, Math.round(p * 0.75)))}
              className="size-5 grid place-items-center text-[#9EA3B5] hover:text-white cursor-pointer"
            >
              <Minus className="size-3" />
            </button>
            <span className="mono tabular-nums text-[9px] text-[#7E828E] px-1">{pxPerSec}px/s</span>
            <button
              type="button"
              aria-label="Zoom In Timeline"
              onClick={() => setPxPerSec((p) => Math.min(96, Math.round(p * 1.3)))}
              className="size-5 grid place-items-center text-[#9EA3B5] hover:text-white cursor-pointer"
            >
              <Plus className="size-3" />
            </button>
          </div>

          <div className="h-4 w-px bg-white/[0.08] mx-0.5" />

          <button
            type="button"
            aria-label="Undo Timeline Edit"
            disabled={!canUndo}
            onClick={onUndo}
            className="size-7 rounded-lg border border-white/[0.08] bg-[#141824] grid place-items-center text-[#C0C2B8] hover:text-white hover:border-white/20 disabled:opacity-35 transition cursor-pointer"
          >
            <Undo2 className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Redo Timeline Edit"
            disabled={!canRedo}
            onClick={onRedo}
            className="size-7 rounded-lg border border-white/[0.08] bg-[#141824] grid place-items-center text-[#C0C2B8] hover:text-white hover:border-white/20 disabled:opacity-35 transition cursor-pointer"
          >
            <Redo2 className="size-3.5" />
          </button>
        </div>

        <div className="h-4 w-px bg-white/[0.1] mx-0.5 shrink-0" />

        {/* Center: Unified Auto-Edit Drop-Up, Edit Tools, Camera & + Animation */}
        <div className="flex items-center gap-1.5 shrink-0">
          {hasMedia && (onPolishMyReel || onTriggerAutoClean) && (
            <button
              ref={autoBtnRef}
              type="button"
              disabled={isPolishingReel || isApplyingAutoCuts || isSyncingAudio || Boolean(autoEditFx?.active)}
              aria-busy={isPolishingReel || isApplyingAutoCuts || isSyncingAudio || Boolean(autoEditFx?.active)}
              onMouseEnter={() =>
                setToolHint("Auto-Edit: choose Full 1-Click Polish or Auto-Clean Cuts Only.")
              }
              onMouseLeave={() => setToolHint(null)}
              onClick={() => {
                if (autoMenuPos) {
                  setAutoMenuPos(null);
                  return;
                }
                const rect = autoBtnRef.current?.getBoundingClientRect();
                if (rect) {
                  setAutoMenuPos({
                    left: Math.max(8, Math.min(window.innerWidth - 260, rect.left)),
                    bottom: window.innerHeight - rect.top + 8,
                  });
                }
              }}
              className="h-7 px-2.5 rounded-lg border border-[#F0FF9E]/80 bg-gradient-to-b from-[#E5FF6B] via-[#D5FF40] to-[#9BC412] text-[#0A0B0E] inline-flex items-center gap-1.5 text-[11px] font-extrabold shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_0_#597505] hover:brightness-105 active:translate-y-[1px] transition cursor-pointer disabled:opacity-65 disabled:cursor-wait"
            >
              <Sparkles className={cn("size-3", (isPolishingReel || isApplyingAutoCuts || isSyncingAudio) && "animate-spin")} />
              <span>
                {isPolishingReel
                  ? "Polishing…"
                  : isSyncingAudio
                  ? "Analyzing…"
                  : isApplyingAutoCuts || autoEditFx?.active
                  ? "Auto-Cutting…"
                  : "Auto-Edit"}
              </span>
              <ChevronUp className={cn("size-3 transition-transform", autoMenuPos && "rotate-180")} />
            </button>
          )}

          <button
            type="button"
            disabled={!hasMedia}
            aria-label="Split clip at playhead"
            title="Split the video clip at the playhead"
            onMouseEnter={() =>
              setToolHint(`Split clip at playhead (${formatTimecode(playheadSec)}).`)
            }
            onMouseLeave={() => setToolHint(null)}
            onClick={() => onSplitAt(playheadSec)}
            className="size-7 rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] text-[#C0C2B8] hover:border-[#D5FF40]/50 hover:text-[#D5FF40] grid place-items-center disabled:opacity-40 cursor-pointer"
          >
            <Scissors className="size-3.5" />
          </button>

          <button
            aria-label="Select Part"
            type="button"
            disabled={!hasMedia}
            title="Highlight a start-to-end section on the timeline"
            onMouseEnter={() =>
              setToolHint("Select Part: creates a range at the playhead. Drag the green range to move it or either edge to resize it.")
            }
            onMouseLeave={() => setToolHint(null)}
            onClick={createOrClearSelectedRange}
            className={cn(
              "h-7 px-2.5 rounded-lg border inline-flex items-center gap-1 text-[11px] font-semibold transition cursor-pointer",
              selectedRange
                ? "border-[#00FF87]/60 bg-[#00FF87]/15 text-[#00FF87]"
                : "border-[#2A2E3D] bg-[#0A0B0E] text-[#C0C2B8] hover:text-white"
            )}
          >
            <Brackets className="size-3.5" />
            <span className="et-tool-label">Select Part</span>
          </button>

          <button
            aria-label="Delete Part"
            type="button"
            disabled={!hasMedia || (!selectedClipId && !selectedRange)}
            title="Remove the selected clip or highlighted part"
            onMouseEnter={() =>
              setToolHint("Delete Part: removes the selected clip or highlighted green range (you can restore cuts anytime).")
            }
            onMouseLeave={() => setToolHint(null)}
            onClick={onCutClipOrRange}
            className="h-7 px-2.5 rounded-lg border border-[#FF3B5C]/40 bg-[#FF3B5C]/12 text-[#FF3B5C] hover:bg-[#FF3B5C]/20 inline-flex items-center gap-1 text-[11px] font-bold disabled:opacity-35 cursor-pointer"
          >
            <Trash2 className="size-3" />
            <span className="et-tool-label">Delete Part</span>
          </button>

          {onApplyCameraPreset && (
            <button
            aria-label="Camera"
              ref={camBtnRef}
              type="button"
              disabled={!hasMedia}
              title="Add free camera motion or Beast fast-paced cuts"
              onMouseEnter={() =>
                setToolHint("Camera Motion: apply Beast fast-paced punch-in cuts, smooth zoom-in, pull-back, or cinema pan.")
              }
              onMouseLeave={() => setToolHint(null)}
              onClick={() => {
                if (camMenuPos) {
                  setCamMenuPos(null);
                  return;
                }
                const rect = camBtnRef.current?.getBoundingClientRect();
                if (rect) {
                  setCamMenuPos({
                    left: Math.max(8, Math.min(window.innerWidth - 220, rect.left)),
                    bottom: window.innerHeight - rect.top + 8,
                  });
                }
              }}
              className={cn(
                "h-7 px-2.5 rounded-lg border inline-flex items-center gap-1 text-[11px] font-bold disabled:opacity-35 transition cursor-pointer",
                camMenuPos || (selectedClip?.cameraMotion && selectedClip.cameraMotion !== "none")
                  ? "border-[#D5FF40] bg-[#D5FF40]/15 text-[#D5FF40]"
                  : "border-[#2A2E3D] bg-[#0A0B0E] text-[#C0C2B8] hover:border-[#D5FF40]/50 hover:text-white"
              )}
            >
              <Camera className="size-3" />
              <span className="et-tool-label">Camera</span>
              <ChevronUp className={cn("size-3 transition-transform", camMenuPos && "rotate-180")} />
            </button>
          )}

          <div className="h-4 w-px bg-[#2A2E3D] mx-0.5" />

          <button
            aria-label="Zoom Closer"
            type="button"
            disabled={!hasMedia}
            title="Zoom camera 18% closer on speaker for emphasis"
            onMouseEnter={() =>
              setToolHint("Zoom Closer: punches the camera 18% closer on the speaker to emphasize an important moment.")
            }
            onMouseLeave={() => setToolHint(null)}
            onClick={onToggleZoomPunch}
            className={cn(
              "h-7 px-2.5 rounded-lg border inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer",
              (selectedClip?.zoom || 1) > 1.05
                ? "border-[#D5FF40]/50 bg-[#D5FF40]/12 text-[#D5FF40]"
                : "border-[#2A2E3D] bg-[#0A0B0E] text-[#C0C2B8] hover:text-white"
            )}
          >
            <ZoomIn className="size-3" />
            <span className="et-tool-label">Zoom Closer</span>
          </button>

          <button
            aria-label="+ Animation"
            type="button"
            disabled={!hasMedia}
            title="Open 3D & Motion Graphics Showcase"
            onMouseEnter={() =>
              setToolHint("+ Animation: opens the 3D & Motion Graphics showcase so you can drop Three.js 3D charts, badges, or callouts onto your video.")
            }
            onMouseLeave={() => setToolHint(null)}
            onClick={onQuickAddAnimation}
            className="h-7 px-2.5 rounded-lg border border-[#D5FF40]/45 bg-[#D5FF40]/12 hover:bg-[#D5FF40]/20 text-[#D5FF40] inline-flex items-center gap-1.5 text-[11px] font-bold disabled:opacity-35 transition cursor-pointer"
          >
            <Icon3DMotionCube className="size-3.5" />
            <span className="et-tool-label">+ Animation</span>
          </button>
        </div>

        {/* Right: Pruned Dead-Air Restore */}
        <div className="flex items-center gap-1.5 shrink-0">
          {prunedClips.length > 0 && (
            <button
              type="button"
              onClick={() => setShowPrunedSlices(!showPrunedSlices)}
              className={cn(
                "h-7 px-2 rounded-lg border mono tabular-nums text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer",
                showPrunedSlices
                  ? "border-[#00FF87]/50 bg-[#00FF87]/12 text-[#00FF87]"
                  : "border-[#2A2E3D] bg-[#0A0B0E] text-[#C0C2B8]"
              )}
            >
              <RotateCcw className="size-3" />
              <span>{prunedClips.length} Cuts (-{prunedDuration.toFixed(1)}s)</span>
            </button>
          )}

        </div>
      </div>

      {/* Contextual 1-Line Tool Guide (only shown on hover or active range) */}
      {(toolHint || selectedRange) && (
        <div className="h-6 px-3.5 border-b border-white/[0.06] bg-[#0D1018] flex items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] font-medium text-[#B8BECE] truncate">
            {activeHelperMessage}
          </p>
          <span className="hidden sm:inline mono text-[9.5px] text-[#686D7E] shrink-0">
            Space: Play · S: Split · Del: Remove · Ctrl+Z: Undo
          </span>
        </div>
      )}

      {isApplyingAutoCuts && isSyncingAudio && (
        <div
          role="status"
          aria-live="polite"
          className="px-3.5 py-1.5 bg-gradient-to-r from-[#38BDF8]/20 via-[#D5FF40]/12 to-[#14161D] border-b border-[#38BDF8]/40 flex items-center justify-between gap-3 shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Scissors className="size-3.5 text-[#7DD3FC] animate-bounce shrink-0" />
            <span className="mono text-[10.5px] font-extrabold text-[#7DD3FC] shrink-0">
              AUTO-CUT · ANALYZING
            </span>
            <span className="text-xs font-bold text-white truncate">
              Listening for speech, fillers &amp; pauses
            </span>
          </div>
          <div className="relative w-32 h-1.5 rounded-full bg-[#0A0B0E] overflow-hidden shrink-0">
            <div className="auto-cut-analysis-sweep absolute inset-y-0 left-0 w-[38%] rounded-full bg-gradient-to-r from-[#38BDF8] via-[#D5FF40] to-[#00FF87] shadow-[0_0_10px_rgba(56,189,248,0.7)]" />
          </div>
        </div>
      )}

      {/* Live Autonomous Editing Progress Strip */}
      {autoEditFx?.active && (
        <div className="px-3.5 py-1.5 bg-gradient-to-r from-[#D5FF40]/20 via-[#00FF87]/15 to-[#14161D] border-b border-[#D5FF40]/45 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Scissors className="size-3.5 text-[#D5FF40] animate-bounce shrink-0" />
            <span className="mono text-[10.5px] font-extrabold text-[#D5FF40] shrink-0">
              AUTO-EDITING {autoEditFx.currentIndex}/{autoEditFx.total}
            </span>
            <span className="text-xs font-bold text-white truncate">
              Snipping {autoEditFx.currentLabel}
            </span>
          </div>
          <div className="w-32 h-1.5 rounded-full bg-[#0A0B0E] overflow-hidden shrink-0">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#D5FF40] to-[#00FF87] transition-all duration-200"
              style={{ width: `${Math.round((autoEditFx.currentIndex / Math.max(1, autoEditFx.total)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Optional Pruned Cuts Drawer (1-click non-destructive restore) */}
      {showPrunedSlices && prunedClips.length > 0 && (
        <div className="px-3 py-1.5 bg-[#0A0B0E] border-b border-[#2A2E3D] flex items-center gap-2 overflow-x-auto scrollbar-none shrink-0">
          <span className="mono text-[10px] font-bold text-[#7E828E] shrink-0">
            PRUNED SLICES (CLICK TO RESTORE):
          </span>
          {prunedClips.map((pc) => (
            <button
              key={pc.id}
              type="button"
              onClick={() => onRestoreSingleClip(pc.id)}
              className="shrink-0 inline-flex items-center gap-1 rounded-md border border-[#2A2E3D] bg-[#14161D] hover:border-[#00FF87] px-2 py-0.5 mono tabular-nums text-[10px] text-[#C0C2B8] hover:text-[#00FF87] cursor-pointer"
            >
              <RotateCcw className="size-2.5 shrink-0" />
              <span className="truncate max-w-[160px]">
                {pc.cutReason || "Cut"} · {pc.rawStart.toFixed(1)}s-{pc.rawEnd.toFixed(1)}s
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={onRestoreAllCuts}
            className="ml-auto shrink-0 rounded-md bg-[#00FF87]/15 border border-[#00FF87]/40 px-2 py-0.5 mono text-[10px] font-bold text-[#00FF87] cursor-pointer"
          >
            Restore All
          </button>
        </div>
      )}

      {/* Main 5-Track Timeline Grid (Fixed Left Track Headers + Scrollable Right Canvas) */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Track Headers: Color-Coded Studio Tracks */}
        <div className="w-[144px] sm:w-[160px] shrink-0 border-r border-white/[0.07] bg-[#10131C] flex flex-col font-sans">
          <div className="h-6 border-b border-white/[0.07] px-3 flex items-center justify-between text-[10px] font-semibold tracking-wide text-[#7E8599]">
            <span>Tracks</span>
            <span className="mono text-[9px] text-[#5B6073]">5</span>
          </div>

          {/* Motion / Animations */}
          <div className="h-9 border-b border-white/[0.06] px-3 flex items-center justify-between hover:bg-white/[0.02] transition">
            <span className="inline-flex items-center gap-2 min-w-0">
              <span className="size-2 rounded-full bg-[#5CE1E6] shadow-[0_0_8px_rgba(92,225,230,0.6)] shrink-0" />
              <span className="text-[11.5px] font-semibold tracking-[-0.01em] text-white/90 truncate">
                Animations
              </span>
            </span>
            <button
              type="button"
              title="Browse & Add 3D or Motion Animations"
              aria-label="Add Animation"
              disabled={!hasMedia}
              onClick={onQuickAddAnimation}
              className="size-5 rounded-md bg-white/[0.05] border border-white/[0.09] grid place-items-center text-[#5CE1E6] hover:bg-[#5CE1E6] hover:text-[#0A0B0E] disabled:opacity-30 transition cursor-pointer shrink-0"
            >
              <Plus className="size-3" />
            </button>
          </div>

          {/* Captions */}
          <div className="h-8 border-b border-white/[0.06] px-3 flex items-center justify-between hover:bg-white/[0.02] transition">
            <span className="inline-flex items-center gap-2 min-w-0">
              <span className="size-2 rounded-full bg-[#FFD074] shadow-[0_0_8px_rgba(255,208,116,0.55)] shrink-0" />
              <span className="text-[11.5px] font-semibold tracking-[-0.01em] text-white/90 truncate">
                Captions
              </span>
            </span>
            <button
              type="button"
              disabled={!hasMedia || isSyncingAudio}
              onClick={audioSyncComplete ? onToggleCaptions : onSyncAudioCaptions}
              title={audioSyncComplete ? "Show or hide captions" : "Run speech and caption sync"}
              className={cn(
                "px-1.5 py-0.5 rounded-md text-[9.5px] font-bold border transition cursor-pointer shrink-0",
                captionsEnabled
                  ? "border-[#FFD074]/50 bg-[#FFD074]/15 text-[#FFD074]"
                  : "border-white/[0.1] text-[#7E828E]"
              )}
            >
              {isSyncingAudio ? "Syncing…" : audioSyncComplete ? (captionsEnabled ? "On" : "Off") : "Sync"}
            </button>
          </div>

          {/* Video Clips (Primary Footage Track) */}
          <div className="h-14 border-b border-white/[0.06] px-3 bg-[#151A27]/80 flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <span className="size-2 rounded-full bg-[#D5FF52] shadow-[0_0_8px_rgba(213,255,82,0.7)] shrink-0" />
              <div className="min-w-0">
                <div className="text-[12px] font-bold tracking-[-0.01em] text-white truncate">
                  Video Clips
                </div>
                <div className="text-[9.5px] font-medium text-[#8E93A4] truncate">
                  Main Footage
                </div>
              </div>
            </div>
          </div>

          {/* Background */}
          <div className="h-9 border-b border-white/[0.06] px-3 flex items-center justify-between hover:bg-white/[0.02] transition">
            <span className="inline-flex items-center gap-2 min-w-0">
              <span className="size-2 rounded-full bg-[#FF7A90] shadow-[0_0_8px_rgba(255,122,144,0.55)] shrink-0" />
              <span className="text-[11.5px] font-semibold tracking-[-0.01em] text-white/90 truncate">
                Background
              </span>
            </span>
            <button
              type="button"
              title="Add Studio Background Frame"
              aria-label="Add Background at Playhead"
              disabled={!hasMedia}
              onClick={onQuickAddSamBg}
              className="size-5 rounded-md bg-white/[0.05] border border-white/[0.09] grid place-items-center text-[#FF7A90] hover:bg-[#FF7A90] hover:text-[#0A0B0E] disabled:opacity-30 transition cursor-pointer shrink-0"
            >
              <Plus className="size-3" />
            </button>
          </div>

          {/* Sound FX */}
          <div className="flex-1 px-3 flex items-center justify-between hover:bg-white/[0.02] transition">
            <span className="inline-flex items-center gap-2 min-w-0">
              <span className="size-2 rounded-full bg-[#B39DFF] shadow-[0_0_8px_rgba(179,157,255,0.55)] shrink-0" />
              <span className="text-[11.5px] font-semibold tracking-[-0.01em] text-white/90 truncate">
                Sound FX
              </span>
            </span>
            <button
              type="button"
              title="Add Transition Sound Effect at Playhead"
              aria-label="Add Sound Effect at Playhead"
              disabled={!hasMedia}
              onClick={onQuickAddSfx}
              className="size-5 rounded-md bg-white/[0.05] border border-white/[0.09] grid place-items-center text-[#B39DFF] hover:bg-[#B39DFF] hover:text-[#0A0B0E] disabled:opacity-30 transition cursor-pointer shrink-0"
            >
              <Plus className="size-3" />
            </button>
          </div>
        </div>

        {/* Right Scrollable Multi-Track Canvas */}
        <div
          ref={scrollWrapRef}
          className="flex-1 min-w-0 overflow-x-auto overflow-y-hidden relative bg-[#090B10]"
        >
          <div className="relative h-full min-w-full" style={{ width: `${trackWidthPx}px` }}>
            {/* Timecode Ruler */}
            <div
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              onPointerUp={handleRulerPointerUp}
              className="h-6 border-b border-white/[0.07] bg-[#0F121B] relative cursor-ew-resize"
            >
              {ticks.map((t) => (
                <div
                  key={t}
                  className="absolute bottom-0 h-3.5 border-l border-white/[0.14] pl-1.5 flex items-start"
                  style={{ left: `${t * pxPerSec}px` }}
                >
                  <span className="mono tabular-nums text-[9px] leading-none text-[#7E8599] -mt-0.5">
                    {formatTimecode(t, false)}
                  </span>
                </div>
              ))}
            </div>

            {/* Pinpoint In/Out Selection Bracket Overlay */}
            {selectedRange && (
              <div
                role="group"
                aria-label={`Selected range from ${selectedRange.start.toFixed(2)} to ${selectedRange.end.toFixed(2)} seconds. Drag the fill to move it or either handle to resize it.`}
                onPointerDown={(e) => startSelectedRangeDrag(e, "move")}
                className="absolute top-0 bottom-0 z-20 touch-none cursor-grab active:cursor-grabbing border-x-2 border-[#00FF87] bg-[#00FF87]/[0.14] shadow-[0_0_12px_rgba(0,255,135,0.12)]"
                style={{
                  left: `${selectedRange.start * pxPerSec}px`,
                  width: `${Math.max(6, (selectedRange.end - selectedRange.start) * pxPerSec)}px`,
                }}
              >
                <button
                  type="button"
                  aria-label="Drag selection start"
                  onPointerDown={(e) => startSelectedRangeDrag(e, "start")}
                  className="absolute left-[-5px] top-0 bottom-0 z-10 w-[10px] cursor-ew-resize rounded-l bg-[#00FF87] shadow-[0_0_8px_rgba(0,255,135,0.8)]"
                />
                <button
                  type="button"
                  aria-label="Drag selection end"
                  onPointerDown={(e) => startSelectedRangeDrag(e, "end")}
                  className="absolute right-[-5px] top-0 bottom-0 z-10 w-[10px] cursor-ew-resize rounded-r bg-[#00FF87] shadow-[0_0_8px_rgba(0,255,135,0.8)]"
                />
              </div>
            )}

            {/* Track 1: 3D & Motion Graphics Animations */}
            <div className="h-9 border-b border-[#2A2E3D]/55 relative bg-[#0D0F15]">
              {animations.map((anim) => {
                const left = anim.startSec * pxPerSec;
                const width = Math.max(44, (anim.endSec - anim.startSec) * pxPerSec);
                const is3d = anim.template.startsWith("three_");
                const isHtml = Boolean(anim.htmlOverlay);
                return (
                  <div
                    key={anim.id}
                    onPointerDown={(e) => startMoveAnimDrag(e, anim)}
                    onClick={() => setPlayheadSec(anim.startSec)}
                    className={cn(
                      "absolute top-1 bottom-1 rounded-lg border px-2 flex items-center justify-between gap-1 text-[10.5px] font-bold cursor-grab active:cursor-grabbing overflow-hidden",
                      isHtml || is3d
                        ? "border-[#D5FF40]/75 bg-gradient-to-r from-[#D5FF40]/25 to-[#00FF87]/15 text-[#EAFF8A]"
                        : "border-[#D5FF40]/50 bg-[#D5FF40]/15 text-[#D5FF40]"
                    )}
                    style={{ left: `${left}px`, width: `${width}px` }}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                      {(isHtml || is3d) && (
                        <span className="rounded bg-[#D5FF40] px-1 py-[0.5px] mono text-[8.5px] font-extrabold text-[#0A0B0E] shrink-0">
                          {isHtml ? "Animation" : "3D"}
                        </span>
                      )}
                      <span className="truncate">{anim.headline}</span>
                    </span>
                    <button
                      type="button"
                      aria-label="Delete Animation"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteAnimation(anim.id);
                      }}
                      className="size-4 rounded hover:bg-[#0A0B0E]/60 grid place-items-center shrink-0 cursor-pointer"
                    >
                      <X className="size-2.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Track 2: Word-Synced Captions */}
            <div className="h-8 border-b border-[#2A2E3D]/55 relative bg-[#0B0D12]">
              {captionsEnabled &&
                captionBlocks.map((cb) => {
                  const left = cb.start * pxPerSec;
                  const width = Math.max(24, (cb.end - cb.start) * pxPerSec - 2);
                  const isEditingThis = editingCaptionId === cb.id;
                  if (isEditingThis) {
                    const commitCaptionEdit = () => {
                      const trimmed = editingCaptionDraft.trim();
                      if (trimmed && trimmed !== cb.text && onEditCaptionPhrase) {
                        onEditCaptionPhrase(cb.words, trimmed);
                      }
                      setEditingCaptionId(null);
                    };
                    return (
                      <input
                        key={cb.id}
                        type="text"
                        autoFocus
                        value={editingCaptionDraft}
                        onChange={(e) => setEditingCaptionDraft(e.target.value)}
                        onBlur={commitCaptionEdit}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === "Enter") commitCaptionEdit();
                          if (e.key === "Escape") setEditingCaptionId(null);
                        }}
                        className="absolute top-0.5 bottom-0.5 z-30 rounded-md border border-[#FFD074] bg-[#0B0E16] px-2 text-[10px] font-semibold text-white shadow-[0_0_12px_rgba(255,208,116,0.35)] focus:outline-none"
                        style={{ left: `${left}px`, width: `${Math.max(140, width)}px` }}
                      />
                    );
                  }
                  return (
                    <button
                      key={cb.id}
                      type="button"
                      title="Click to jump · Double-click (or click when selected) to edit caption words"
                      onClick={() => {
                        setPlayheadSec(cb.start);
                        if (onEditCaptionPhrase) {
                          setEditingCaptionId(cb.id);
                          setEditingCaptionDraft(cb.text);
                        }
                      }}
                      className="absolute top-1 bottom-1 rounded-md border border-white/[0.09] bg-[#171B26] px-1.5 text-left text-[9.5px] font-medium text-[#D2D6E2] hover:border-[#FFD074]/70 hover:text-white truncate cursor-text transition-colors"
                      style={{ left: `${left}px`, width: `${width}px` }}
                    >
                      {cb.text}
                    </button>
                  );
                })}
            </div>

            {/* Track 3: Video A-Roll Clips + Trim Handles + CapsuleMotion Ribbon */}
            <div className="h-14 border-b border-[#2A2E3D]/55 relative bg-[#0F121A]">
              {activeClips.map((clip, index) => {
                const left = clip.editStart * pxPerSec;
                const width = Math.max(1, clip.editDuration * pxPerSec);
                const isSelected = clip.id === selectedClipId;
                const joinedLeft = index > 0 && Math.abs(activeClips[index - 1].editEnd - clip.editStart) < 0.01;
                const joinedRight = index < activeClips.length - 1 && Math.abs(clip.editEnd - activeClips[index + 1].editStart) < 0.01;

                return (
                  <div
                    key={clip.id}
                    onClick={(e) => {
                      const clickSec = clientXToSec(e.clientX);
                      setSelectedRange(null);
                      setSelectedClipId(clip.id);
                      setPlayheadSec(clickSec);
                    }}
                    className={cn(
                      "absolute top-1 bottom-1 border overflow-hidden flex flex-col justify-between px-2.5 py-1 transition-colors cursor-pointer",
                      joinedLeft ? "rounded-l-none" : "rounded-l-xl",
                      joinedRight ? "rounded-r-none" : "rounded-r-xl",
                      isSelected
                        ? "border-[#D5FF40] bg-[#1C2230] shadow-[0_0_0_1px_#D5FF40]"
                        : clip.aiVideoUrl
                        ? "border-[#00FF87]/65 bg-gradient-to-r from-[#142520] to-[#17202C] hover:border-[#D5FF40]"
                        : "border-[#2A2E3D] bg-[#151924] hover:border-white/30"
                    )}
                    style={{ left: `${left}px`, width: `${width}px` }}
                  >
                    {isSelected && (
                      <>
                        {/* Trim controls appear only while this clip is selected. */}
                        <div
                          title="Drag to trim clip start"
                          onClick={(e) => e.stopPropagation()}
                          onPointerDown={(e) => startTrimDrag(e, clip.id, "left")}
                          className="absolute left-0 top-0 bottom-0 w-2.5 touch-none bg-[#D5FF40]/35 hover:bg-[#D5FF40] cursor-ew-resize z-10 flex items-center justify-center transition-colors"
                        >
                          <span className="h-4 w-[2px] rounded-full bg-[#0A0B0E]/70" />
                        </div>
                        <div
                          title="Drag to trim clip end"
                          onClick={(e) => e.stopPropagation()}
                          onPointerDown={(e) => startTrimDrag(e, clip.id, "right")}
                          className="absolute right-0 top-0 bottom-0 w-2.5 touch-none bg-[#D5FF40]/35 hover:bg-[#D5FF40] cursor-ew-resize z-10 flex items-center justify-center transition-colors"
                        >
                          <span className="h-4 w-[2px] rounded-full bg-[#0A0B0E]/70" />
                        </div>
                      </>
                    )}

                    <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-white truncate">
                      <span className="inline-flex items-center gap-1 min-w-0 truncate">
                        {clip.aiVideoUrl && (
                          <span className="rounded bg-[#00FF87] px-1 py-[0.5px] mono text-[8px] font-extrabold text-[#0A0B0E] shrink-0">
                            MAYA
                          </span>
                        )}
                        <span className="truncate">{clip.aiVideoLabel || clip.label}</span>
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {clip.aiVideoUrl && onRevertMayaClip && (
                          <button
                            type="button"
                            title="Revert to original raw camera"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRevertMayaClip(clip.id);
                            }}
                            className="size-3.5 rounded bg-black/40 hover:bg-[#FF3B5C] grid place-items-center text-white/80 hover:text-white cursor-pointer"
                          >
                            <X className="size-2.5" />
                          </button>
                        )}
                        {clip.cameraMotion && clip.cameraMotion !== "none" && (
                          <span className="rounded bg-[#5CE1E6]/20 border border-[#5CE1E6]/50 px-1 mono text-[8px] font-extrabold text-[#5CE1E6] uppercase shrink-0">
                            {clip.cameraMotion === "zoom_in"
                              ? "ZOOM IN"
                              : clip.cameraMotion === "zoom_out"
                              ? "ZOOM OUT"
                              : clip.cameraMotion === "beast_punch"
                              ? "BEAST"
                              : clip.cameraMotion === "pan_right"
                              ? "PAN →"
                              : "PAN ←"}
                          </span>
                        )}
                        {clip.playbackRate !== 1 && (
                          <span className="rounded bg-[#D5FF40] px-1 mono tabular-nums text-[8.5px] font-extrabold text-[#0A0B0E]">
                            {clip.playbackRate}x
                          </span>
                        )}
                        {clip.zoom > 1.04 && (
                          <span className="rounded bg-[#00FF87]/20 border border-[#00FF87]/40 px-1 mono tabular-nums text-[8.5px] text-[#00FF87]">
                            {clip.zoom.toFixed(2)}x
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Embedded CapsuleMotion Activity Ribbon */}
                    <div className="h-1.5 w-full rounded-full bg-[#0A0B0E] overflow-hidden flex">
                      {capsuleMotion && capsuleMotion.segments.length > 0 ? (
                        capsuleMotion.segments
                          .filter((seg) => seg.endSec > clip.rawStart && seg.startSec < clip.rawEnd)
                          .map((seg) => {
                            const overlapStart = Math.max(clip.rawStart, seg.startSec);
                            const overlapEnd = Math.min(clip.rawEnd, seg.endSec);
                            const pct =
                              ((overlapEnd - overlapStart) / Math.max(0.1, clip.rawEnd - clip.rawStart)) * 100;
                            const color =
                              seg.state === "OBSOLETE_STATIC"
                                ? "bg-[#FF3B5C]"
                                : seg.state === "SLOW_DRIFT"
                                ? "bg-amber-400"
                                : "bg-[#00FF87]";
                            return (
                              <div
                                key={seg.id}
                                className={cn("h-full", color)}
                                style={{ width: `${pct}%` }}
                              />
                            );
                          })
                      ) : (
                        <div className="h-full w-full bg-[#00FF87]/70" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Track 4: AI Background / Meta SAM Cutout Spans */}
            <div className="h-9 border-b border-white/[0.06] relative bg-[#0C0E14]">
              {backgrounds.map((bg) => {
                const left = bg.startSec * pxPerSec;
                const width = Math.max(42, (bg.endSec - bg.startSec) * pxPerSec);
                return (
                  <div
                    key={bg.id}
                    onClick={() => setPlayheadSec(bg.startSec)}
                    className="absolute top-1 bottom-1 rounded-lg border border-[#FF7A90]/55 bg-[#FF7A90]/14 px-2 flex items-center justify-between gap-1 text-[10px] font-bold text-[#FF9EB0] cursor-pointer overflow-hidden"
                    style={{ left: `${left}px`, width: `${width}px` }}
                  >
                    <span className="truncate capitalize">
                      {(bg as any).label || bg.preset.replace("_", " ")}
                    </span>
                    <button
                      type="button"
                      aria-label="Remove Background"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteSamBg(bg.id);
                      }}
                      className="size-4 rounded hover:bg-[#0A0B0E]/60 grid place-items-center shrink-0 cursor-pointer"
                    >
                      <X className="size-2.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Track 5: Real Audio Waveform & SFX Cues */}
            <div className="h-9 relative bg-[#090B10] flex items-center">
              {hasMedia && (
                <div
                  className="h-6 flex items-center gap-[2px] px-1 pointer-events-none"
                  style={{ width: `${totalEditDuration * pxPerSec}px` }}
                >
                  {(waveformPeaks.length > 0
                    ? waveformPeaks
                    : Array.from(
                        { length: Math.min(200, Math.max(24, Math.floor((totalEditDuration * pxPerSec) / 5))) },
                        (_, idx) => (25 + ((idx * 37 + 13) % 75)) / 100
                      )
                  ).map((amp, idx) => {
                    const barH = Math.max(12, Math.round(amp * 100));
                    const isPeak = waveformPeaks.length > 0 && amp >= 0.45;
                    const isQuiet = waveformPeaks.length > 0 && amp < 0.16;
                    return (
                      <div
                        key={idx}
                        className={cn(
                          "flex-1 min-w-[2px] max-w-[3.5px] rounded-full transition-colors",
                          isPeak
                            ? "bg-[#D5FF40]/75"
                            : isQuiet
                            ? "bg-[#3A4055]/45"
                            : "bg-[#B39DFF]/60"
                        )}
                        style={{ height: `${barH}%` }}
                      />
                    );
                  })}
                </div>
              )}

              {sfxCues.map((cue) => (
                <div
                  key={cue.id}
                  onClick={() => setPlayheadSec(cue.timeSec)}
                  className="absolute top-1.5 bottom-1.5 rounded-md border border-white/25 bg-[#1C1F2B] px-1.5 inline-flex items-center gap-1 text-[9.5px] font-bold text-white cursor-pointer"
                  style={{ left: `${cue.timeSec * pxPerSec}px` }}
                >
                  <span className="size-1.5 rounded-full bg-[#D5FF40]" />
                  <span>{cue.label}</span>
                  <button
                    type="button"
                    aria-label="Delete Sound Cue"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSfx(cue.id);
                    }}
                    className="hover:text-[#FF3B5C] cursor-pointer"
                  >
                    <X className="size-2.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Autonomous Flying Scissors & Laser Slice Beam during Auto-Clean */}
            {autoEditFx?.active && (
              <div
                key={autoEditFx.snipFlashKey}
                className="pointer-events-none absolute top-0 bottom-0 z-40 transition-transform duration-200 ease-out"
                style={{ transform: `translateX(${autoEditFx.currentEditSec * pxPerSec}px)` }}
              >
                <div className="absolute -left-5 top-0 bottom-0 w-10 bg-gradient-to-r from-transparent via-[#FF3B5C]/40 to-transparent animate-pulse" />
                <div className="w-[3px] h-full bg-[#FF3B5C] shadow-[0_0_16px_#FF3B5C,0_0_28px_#D5FF40]" />
                <div className="absolute top-12 -left-4 size-8 rounded-full bg-[#D5FF40] text-[#0A0B0E] shadow-[0_0_24px_rgba(213,255,64,0.95)] grid place-items-center animate-ping opacity-45" />
                <div className="absolute top-12 -left-4 size-8 rounded-full border-2 border-white bg-[#D5FF40] text-[#0A0B0E] shadow-[0_6px_18px_rgba(213,255,64,0.85)] grid place-items-center">
                  <Scissors className="size-4 stroke-[2.5] -rotate-45" />
                </div>
              </div>
            )}

            {/* Playhead Scrubber Line */}
            {hasMedia && (
              <div
                className="pointer-events-none absolute top-0 bottom-0 z-30 w-[2px] bg-[#D5FF40] shadow-[0_0_10px_rgba(213,255,64,0.75)]"
                style={{ transform: `translateX(${playheadSec * pxPerSec}px)` }}
              >
                <div className="size-2.5 -ml-[4px] rounded-b-full bg-[#D5FF40]" />
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Unified Auto-Edit Drop-Up Menu (Polish My Reel vs Auto-Clean Cuts Only) */}
      {autoMenuPos && (onPolishMyReel || onTriggerAutoClean) && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setAutoMenuPos(null)}
          />
          <div
            style={{ left: autoMenuPos.left, bottom: autoMenuPos.bottom }}
            className="fixed z-50 w-64 rounded-2xl border border-[#D5FF40]/35 bg-[#121622]/98 backdrop-blur-xl p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.78)] space-y-1"
          >
            <div className="px-2 py-1 flex items-center justify-between border-b border-white/[0.07]">
              <span className="text-[10px] font-extrabold text-white">Choose Auto-Edit Mode</span>
              <span className="mono text-[8.5px] font-bold text-[#D5FF40]">1-CLICK</span>
            </div>
            {onPolishMyReel && (
              <button
                type="button"
                onClick={() => {
                  setAutoMenuPos(null);
                  onPolishMyReel();
                }}
                className="w-full rounded-xl px-2.5 py-2 text-left bg-[#D5FF40]/12 hover:bg-[#D5FF40]/22 border border-[#D5FF40]/40 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-[#D5FF40]">Polish My Reel</span>
                  <span className="rounded bg-[#D5FF40]/20 px-1.5 py-0.5 mono text-[8px] font-bold text-[#D5FF40]">FULL REEL</span>
                </div>
                <div className="mt-0.5 text-[9.5px] text-[#B8BECE] leading-snug">
                  Cuts pauses & fillers + dynamic camera pacing + captions + animations.
                </div>
              </button>
            )}
            {onTriggerAutoClean && (
              <button
                type="button"
                onClick={() => {
                  setAutoMenuPos(null);
                  onTriggerAutoClean();
                }}
                className="w-full rounded-xl px-2.5 py-2 text-left hover:bg-white/[0.07] border border-transparent hover:border-white/[0.1] transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-white">
                    Auto-Clean{audioSyncComplete && pendingAutoCutsCount > 0 ? ` (${pendingAutoCutsCount})` : ""}
                  </span>
                  <span className="rounded bg-white/[0.08] px-1.5 py-0.5 mono text-[8px] font-bold text-[#9EA3B5]">CUTS ONLY</span>
                </div>
                <div className="mt-0.5 text-[9.5px] text-[#8E93A4] leading-snug">
                  Only trims uhh/um fillers, double words &amp; pauses — you control camera, captions &amp; motion.
                </div>
              </button>
            )}
          </div>
        </>
      )}

      {/* Camera Motion Drop-Up Menu (floating cleanly above the timeline toolbar) */}
      {camMenuPos && onApplyCameraPreset && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setCamMenuPos(null)}
          />
          <div
            style={{ left: camMenuPos.left, bottom: camMenuPos.bottom }}
            className="fixed z-50 w-52 rounded-2xl border border-[#D5FF40]/35 bg-[#121622]/98 backdrop-blur-xl p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.75)] space-y-1"
          >
            <div className="px-2 py-1 flex items-center justify-between border-b border-white/[0.07]">
              <span className="text-[10px] font-extrabold text-white">Camera Motion</span>
              <span className="mono text-[8.5px] font-bold text-[#00FF87]">FREE</span>
            </div>
            {(
              [
                { id: "beast_fast", label: "Beast Fast Cuts", desc: "Punch-in zooms + 1.06x pace", highlight: true },
                { id: "zoom_in", label: "Smooth Zoom-In", desc: "Slow push-in on speaker", highlight: false },
                { id: "zoom_out", label: "Pull-Back Zoom", desc: "Smooth reveal zoom-out", highlight: false },
                { id: "pan_sweep", label: "Cinema Pan", desc: "Gentle horizontal sweep", highlight: false },
                { id: "reset", label: "Reset Camera", desc: "Back to 1.0x normal", highlight: false },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onApplyCameraPreset(opt.id);
                  setCamMenuPos(null);
                }}
                className={cn(
                  "w-full rounded-xl px-2.5 py-1.5 text-left transition cursor-pointer",
                  opt.highlight
                    ? "bg-[#D5FF40]/12 hover:bg-[#D5FF40]/22 border border-[#D5FF40]/35"
                    : "hover:bg-white/[0.07] border border-transparent"
                )}
              >
                <div className={cn("text-[11px] font-bold", opt.highlight ? "text-[#D5FF40]" : "text-white")}>
                  {opt.label}
                </div>
                <div className="text-[9.5px] text-[#8E93A4] leading-tight">{opt.desc}</div>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
