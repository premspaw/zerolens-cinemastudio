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
}

export default function EditTableTimeline({
  hasMedia,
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
}: EditTableTimelineProps) {
  const [pxPerSec, setPxPerSec] = useState<number>(34);
  const [razorMode, setRazorMode] = useState<boolean>(false);
  const [showPrunedSlices, setShowPrunedSlices] = useState<boolean>(false);
  const [toolHint, setToolHint] = useState<string | null>(null);
  const [camMenuPos, setCamMenuPos] = useState<{ left: number; bottom: number } | null>(null);
  const camBtnRef = useRef<HTMLButtonElement | null>(null);
  const scrollWrapRef = useRef<HTMLDivElement | null>(null);
  const rulerDragRef = useRef<{ mode: "scrub" | "range"; anchorSec: number } | null>(null);
  const selectionDragRef = useRef<{ mode: "move" | "start" | "end"; startX: number; initial: PinpointRange } | null>(null);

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

  // Group edited words into clean phrase blocks on Track 2
  const captionBlocks = useMemo(() => {
    if (!editedWords.length) return [];
    const groups: Array<{ id: string; start: number; end: number; text: string }> = [];
    for (let i = 0; i < editedWords.length; i += 5) {
      const slice = editedWords.slice(i, i + 5);
      groups.push({
        id: `cap-${i}`,
        start: slice[0].editStart,
        end: slice[slice.length - 1].editEnd,
        text: slice.map((w) => w.word).join(" "),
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

  const setRangeStart = (value: number) => {
    if (!selectedRange || !Number.isFinite(value)) return;
    const duration = selectedRange.end - selectedRange.start;
    const start = Math.max(0, Math.min(Math.max(0, totalEditDuration - duration), value));
    setSelectedRange({ start: +start.toFixed(2), end: +(start + duration).toFixed(2) });
  };

  const setRangeDuration = (value: number) => {
    if (!selectedRange || !Number.isFinite(value)) return;
    const duration = Math.max(0.25, Math.min(totalEditDuration - selectedRange.start, value));
    setSelectedRange({ start: selectedRange.start, end: +(selectedRange.start + duration).toFixed(2) });
  };

  const startTrimDrag = (
    e: React.PointerEvent,
    clipId: string,
    edge: "left" | "right"
  ) => {
    e.stopPropagation();
    const startX = e.clientX;
    let lastDelta = 0;
    const onMove = (ev: PointerEvent) => {
      const totalDeltaSec = (ev.clientX - startX) / pxPerSec;
      const stepDelta = totalDeltaSec - lastDelta;
      if (Math.abs(stepDelta) >= 0.05) {
        lastDelta = totalDeltaSec;
        onTrimClipRawEdge(clipId, edge, stepDelta);
      }
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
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
    if (razorMode) {
      return "Cut Tool is active: click anywhere on a Video Clip below to slice it into two parts.";
    }
    if (selectedRange) {
      return `Selected ${formatTimecode(selectedRange.start)} to ${formatTimecode(selectedRange.end)} (${(selectedRange.end - selectedRange.start).toFixed(2)}s). Drag the green section to move it, drag an edge to resize it, or set From and Length above.`;
    }
    return "Quick guide: hover any button above to see what it does, or click + Animation to add 3D motion graphics.";
  }, [toolHint, razorMode, selectedRange]);

  return (
    <section
      aria-label="Multi-Track Edit Table Timeline"
      className="h-[272px] sm:h-[286px] shrink-0 border-t border-[#2A2E3D] bg-[#101219] flex flex-col select-none"
    >
      {/* Timeline Toolbar */}
      <div className="h-11 px-3 border-b border-[#2A2E3D] bg-[#14161D] flex items-center justify-between gap-2 overflow-x-auto scrollbar-none shrink-0">
        {/* Left: Transport & Undo/Redo */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-label="Jump to Start"
            disabled={!hasMedia}
            onClick={() => setPlayheadSec(0)}
            className="size-7 rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] grid place-items-center text-[#C0C2B8] hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <SkipBack className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label={isPlaying ? "Pause" : "Play"}
            disabled={!hasMedia}
            onClick={() => setIsPlaying(!isPlaying)}
            className="h-7 px-2.5 rounded-lg bg-[#D5FF40] text-[#0A0B0E] inline-flex items-center gap-1 text-xs font-extrabold hover:bg-[#C0EC2B] disabled:opacity-40 cursor-pointer"
          >
            {isPlaying ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 fill-current" />}
            <span>{isPlaying ? "Pause" : "Play"}</span>
          </button>

          <div className="h-4 w-px bg-[#2A2E3D] mx-1" />

          <button
            type="button"
            aria-label="Undo Timeline Edit"
            disabled={!canUndo}
            onClick={onUndo}
            className="size-7 rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] grid place-items-center text-[#C0C2B8] hover:text-white disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Redo Timeline Edit"
            disabled={!canRedo}
            onClick={onRedo}
            className="size-7 rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] grid place-items-center text-[#C0C2B8] hover:text-white disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="size-3.5" />
          </button>
        </div>

        {/* Center: Auto-Clean Trigger, Plain-English Edit Tools, Speed, Zoom & + Animation */}
        <div className="flex items-center gap-1.5 shrink-0">
          {hasMedia && (pendingAutoCutsCount > 0 || !audioSyncComplete || isSyncingAudio || isApplyingAutoCuts || Boolean(autoEditFx?.active)) && onTriggerAutoClean && (
            <button
              type="button"
              disabled={isApplyingAutoCuts || isSyncingAudio || Boolean(autoEditFx?.active)}
              aria-busy={isApplyingAutoCuts || isSyncingAudio || Boolean(autoEditFx?.active)}
              onMouseEnter={() =>
                setToolHint("Auto-Clean: automatically snips out fillers (uhh/um), double words, retakes, and long pauses.")
              }
              onMouseLeave={() => setToolHint(null)}
              onClick={onTriggerAutoClean}
              className="h-7 px-2.5 rounded-lg border border-[#F0FF9E]/80 bg-gradient-to-b from-[#E5FF6B] via-[#D5FF40] to-[#9BC412] text-[#0A0B0E] inline-flex items-center gap-1.5 text-[11px] font-extrabold shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_0_#597505] hover:brightness-105 active:translate-y-[1px] transition cursor-pointer disabled:opacity-65 disabled:cursor-wait"
            >
              {isApplyingAutoCuts || isSyncingAudio ? <Sparkles className="size-3 animate-pulse" /> : <Sparkles className="size-3" />}
              <span>
                {isSyncingAudio
                  ? "Analyzing…"
                  : isApplyingAutoCuts || autoEditFx?.active
                    ? "Auto-Cutting…"
                    : audioSyncComplete
                      ? `Auto-Clean (${pendingAutoCutsCount})`
                      : "Auto-Clean"}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={!hasMedia}
            title="Click anywhere on a video clip below to slice it"
            onMouseEnter={() =>
              setToolHint("Cut Tool: turns your cursor into scissors so clicking any video clip slices it right where you click.")
            }
            onMouseLeave={() => setToolHint(null)}
            onClick={() => setRazorMode(!razorMode)}
            className={cn(
              "h-7 px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-[11px] font-bold transition cursor-pointer",
              razorMode
                ? "border-[#D5FF40] bg-[#D5FF40]/15 text-[#D5FF40]"
                : "border-[#2A2E3D] bg-[#0A0B0E] text-[#C0C2B8] hover:text-white"
            )}
          >
            <Scissors className="size-3.5" />
            <span>Cut Tool</span>
          </button>

          <button
            type="button"
            disabled={!hasMedia}
            title="Split the video clip at the yellow playhead line"
            onMouseEnter={() =>
              setToolHint(`Split Here: cuts the video clip cleanly at the yellow playhead (${formatTimecode(playheadSec)}).`)
            }
            onMouseLeave={() => setToolHint(null)}
            onClick={() => onSplitAt(playheadSec)}
            className="h-7 px-2.5 rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] hover:border-[#D5FF40]/50 inline-flex items-center gap-1 text-[11px] font-semibold text-white disabled:opacity-40 cursor-pointer"
          >
            <span>Split Here</span>
          </button>

          <button
            type="button"
            disabled={!hasMedia}
            title="Highlight a start-to-end section on the timeline"
            onMouseEnter={() =>
              setToolHint("Select Part: starts at the playhead for 6 seconds. Drag the green range to move it, pull either edge to resize, or enter exact From and Length values.")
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
            <span>
              {selectedRange
                ? `${selectedRange.start.toFixed(2)}s - ${selectedRange.end.toFixed(2)}s`
                : "Select Part"}
            </span>
          </button>

          {selectedRange && (
            <div className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#00FF87]/30 bg-[#0A0B0E] px-1.5 text-[9px] font-semibold text-[#C0C2B8]">
              <label className="inline-flex items-center gap-1" title="Selection start time in seconds">
                <span>From</span>
                <input
                  aria-label="Selected range start in seconds"
                  type="number"
                  min={0}
                  max={Math.max(0, totalEditDuration - (selectedRange.end - selectedRange.start))}
                  step={0.01}
                  value={selectedRange.start.toFixed(2)}
                  onChange={(e) => setRangeStart(Number(e.target.value))}
                  className="w-[48px] rounded border border-white/10 bg-[#151924] px-1 py-0.5 mono text-[9px] tabular-nums text-white outline-none focus:border-[#00FF87]/60"
                />
                <span>s</span>
              </label>
              <label className="inline-flex items-center gap-1" title="Selection length in seconds">
                <span>Length</span>
                <input
                  aria-label="Selected range length in seconds"
                  type="number"
                  min={0.25}
                  max={Math.max(0.25, totalEditDuration - selectedRange.start)}
                  step={0.01}
                  value={(selectedRange.end - selectedRange.start).toFixed(2)}
                  onChange={(e) => setRangeDuration(Number(e.target.value))}
                  className="w-[48px] rounded border border-white/10 bg-[#151924] px-1 py-0.5 mono text-[9px] tabular-nums text-white outline-none focus:border-[#00FF87]/60"
                />
                <span>s</span>
              </label>
            </div>
          )}

          {selectedRange && [5, 6, 10, 15].map((seconds) => (
            <button
              key={seconds}
              type="button"
              disabled={seconds > totalEditDuration - selectedRange.start + 0.01}
              title={`Set selected length to ${seconds} seconds from its current start`}
              onClick={() => setRangeDuration(seconds)}
              className="h-7 rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] px-1.5 mono text-[9px] font-bold text-[#C0C2B8] hover:border-[#00FF87]/50 hover:text-[#00FF87] disabled:opacity-35 cursor-pointer"
            >
              {seconds}s
            </button>
          ))}

          <button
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
            <span>Delete Part</span>
          </button>

          {onApplyCameraPreset && (
            <button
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
              <span>Camera</span>
              <ChevronUp className={cn("size-3 transition-transform", camMenuPos && "rotate-180")} />
            </button>
          )}

          <div className="h-4 w-px bg-[#2A2E3D] mx-0.5" />

          {/* Speed Pills */}
          <div
            onMouseEnter={() =>
              setToolHint("Speed: makes the selected clip or highlighted part play faster (1.5x, 2x, 4x) or normal (1x).")
            }
            onMouseLeave={() => setToolHint(null)}
            className="inline-flex items-center rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] p-0.5"
          >
            <FastForward className="size-3 text-[#7E828E] mx-1" />
            {[1, 1.5, 2, 4].map((spd) => {
              const isCurrent = selectedClip?.playbackRate === spd;
              return (
                <button
                  key={spd}
                  type="button"
                  disabled={!hasMedia}
                  onClick={() => onSetSpeed(spd)}
                  className={cn(
                    "px-1.5 py-0.5 rounded mono tabular-nums text-[10px] font-bold transition cursor-pointer",
                    isCurrent ? "bg-[#D5FF40] text-[#0A0B0E]" : "text-[#C0C2B8] hover:text-white"
                  )}
                >
                  {spd}x
                </button>
              );
            })}
          </div>

          <button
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
            <span>Zoom Closer</span>
          </button>

          <button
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
            <span>+ Animation</span>
          </button>
        </div>

        {/* Right: Pruned Dead-Air Restore & Timeline Scale */}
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

          <div className="inline-flex items-center rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] px-1 h-7">
            <button
              type="button"
              aria-label="Zoom Out Timeline"
              onClick={() => setPxPerSec((p) => Math.max(8, Math.round(p * 0.75)))}
              className="size-5 grid place-items-center text-[#C0C2B8] hover:text-white cursor-pointer"
            >
              <Minus className="size-3" />
            </button>
            <span className="mono tabular-nums text-[9px] text-[#7E828E] px-1">
              {pxPerSec}px/s
            </span>
            <button
              type="button"
              aria-label="Zoom In Timeline"
              onClick={() => setPxPerSec((p) => Math.min(96, Math.round(p * 1.3)))}
              className="size-5 grid place-items-center text-[#C0C2B8] hover:text-white cursor-pointer"
            >
              <Plus className="size-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Quiet 1-Line Plain-English Tool Guide */}
      <div className="h-6 px-3.5 border-b border-white/[0.06] bg-[#0D0F16] flex items-center justify-between gap-3 shrink-0">
        <p className="text-[11px] font-medium text-[#8E93A4] truncate">
          {activeHelperMessage}
        </p>
        <span className="hidden sm:inline mono text-[9.5px] text-[#686D7E] shrink-0">
          Space: Play · S: Split · Del: Remove · Ctrl+Z: Undo
        </span>
      </div>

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
        {/* Left Track Headers: Crisp Typography & Numbered Layer Order (01 -> 05) */}
        <div className="w-[152px] sm:w-[168px] shrink-0 border-r border-[#2A2E3D] bg-[#12151E] flex flex-col font-sans">
          <div className="h-6 border-b border-[#2A2E3D] px-3 flex items-center justify-between text-[10px] font-bold tracking-wider uppercase text-[#7E828E]">
            <span>Layer Order</span>
            <span className="mono text-[9px] font-normal">01-05</span>
          </div>

          {/* 01: Animations & 3D Motion */}
          <div className="h-9 border-b border-[#2A2E3D]/70 px-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <span className="mono text-[9.5px] font-bold text-[#7E828E]">01</span>
              <Icon3DMotionCube className="size-4 shrink-0" />
              <span className="text-[12px] font-semibold tracking-[-0.01em] text-white/95 truncate">
                Animations
              </span>
            </span>
            <button
              type="button"
              title="Browse & Add 3D or Motion Animations"
              aria-label="Add Animation"
              disabled={!hasMedia}
              onClick={onQuickAddAnimation}
              className="size-5 rounded-md bg-[#1A1F2E] border border-white/[0.1] grid place-items-center text-[#D5FF40] hover:bg-[#D5FF40] hover:text-[#0A0B0E] disabled:opacity-35 transition cursor-pointer shrink-0"
            >
              <Plus className="size-3" />
            </button>
          </div>

          {/* 02: Captions */}
          <div className="h-8 border-b border-[#2A2E3D]/70 px-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <span className="mono text-[9.5px] font-bold text-[#7E828E]">02</span>
              <Icon3DCaptions className="size-3.5 shrink-0" />
              <span className="text-[12px] font-semibold tracking-[-0.01em] text-white/90 truncate">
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
                  ? "border-[#D5FF40]/50 bg-[#D5FF40]/15 text-[#D5FF40]"
                  : "border-[#2A2E3D] text-[#7E828E]"
              )}
            >
              {isSyncingAudio ? "Syncing…" : audioSyncComplete ? (captionsEnabled ? "Show" : "Hide") : "Sync"}
            </button>
          </div>

          {/* 03: Video Clips (Primary Footage Track) */}
          <div className="h-14 border-b border-[#2A2E3D]/70 px-3 bg-[#161A26]/70 flex items-center justify-between">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="mono text-[9.5px] font-bold text-[#D5FF40]">03</span>
              <Icon3DClapper className="size-4 shrink-0" />
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold tracking-[-0.01em] text-white truncate">
                  Video Clips
                </div>
                <div className="text-[10px] font-medium text-[#8E93A4] truncate">
                  Main Footage
                </div>
              </div>
            </div>
          </div>

          {/* 04: Background */}
          <div className="h-9 border-b border-[#2A2E3D]/70 px-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <span className="mono text-[9.5px] font-bold text-[#7E828E]">04</span>
              <Icon3DBackdrop className="size-3.5 shrink-0" />
              <span className="text-[12px] font-semibold tracking-[-0.01em] text-white/90 truncate">
                Background
              </span>
            </span>
            <button
              type="button"
              title="Add Studio Background Frame"
              aria-label="Add Background at Playhead"
              disabled={!hasMedia}
              onClick={onQuickAddSamBg}
              className="size-5 rounded-md bg-[#1A1F2E] border border-white/[0.1] grid place-items-center text-[#00FF87] hover:bg-[#00FF87] hover:text-[#0A0B0E] disabled:opacity-35 transition cursor-pointer shrink-0"
            >
              <Plus className="size-3" />
            </button>
          </div>

          {/* 05: Sound FX */}
          <div className="flex-1 px-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <span className="mono text-[9.5px] font-bold text-[#7E828E]">05</span>
              <Icon3DSoundWave className="size-3.5 shrink-0" />
              <span className="text-[12px] font-semibold tracking-[-0.01em] text-white/90 truncate">
                Sound FX
              </span>
            </span>
            <button
              type="button"
              title="Add Transition Sound Effect at Playhead"
              aria-label="Add Sound Effect at Playhead"
              disabled={!hasMedia}
              onClick={onQuickAddSfx}
              className="size-5 rounded-md bg-[#1A1F2E] border border-white/[0.1] grid place-items-center text-white hover:bg-[#D5FF40] hover:text-[#0A0B0E] disabled:opacity-35 transition cursor-pointer shrink-0"
            >
              <Plus className="size-3" />
            </button>
          </div>
        </div>

        {/* Right Scrollable Multi-Track Canvas */}
        <div
          ref={scrollWrapRef}
          className={cn(
            "flex-1 min-w-0 overflow-x-auto overflow-y-hidden relative bg-[#0A0B0E]",
            razorMode && "cursor-crosshair"
          )}
        >
          <div className="relative h-full min-w-full" style={{ width: `${trackWidthPx}px` }}>
            {/* Timecode Ruler */}
            <div
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              onPointerUp={handleRulerPointerUp}
              className="h-6 border-b border-[#2A2E3D] bg-[#12141C] relative cursor-ew-resize"
            >
              {ticks.map((t) => (
                <div
                  key={t}
                  className="absolute top-0 bottom-0 border-l border-[#2A2E3D] pl-1 flex items-center"
                  style={{ left: `${t * pxPerSec}px` }}
                >
                  <span className="mono tabular-nums text-[9px] text-[#7E828E]">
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
                          {isHtml ? "HTML" : "3D"}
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
                  return (
                    <button
                      key={cb.id}
                      type="button"
                      onClick={() => setPlayheadSec(cb.start)}
                      className="absolute top-1 bottom-1 rounded-md border border-[#2A2E3D] bg-[#181C26] px-1.5 text-left text-[9.5px] font-medium text-[#C0C2B8] hover:border-[#D5FF40]/50 hover:text-white truncate cursor-pointer"
                      style={{ left: `${left}px`, width: `${width}px` }}
                    >
                      {cb.text}
                    </button>
                  );
                })}
            </div>

            {/* Track 3: Video A-Roll Clips + Trim Handles + CapsuleMotion Ribbon */}
            <div className="h-14 border-b border-[#2A2E3D]/55 relative bg-[#0F121A]">
              {activeClips.map((clip) => {
                const left = clip.editStart * pxPerSec;
                const width = Math.max(20, clip.editDuration * pxPerSec - 2);
                const isSelected = clip.id === selectedClipId;

                return (
                  <div
                    key={clip.id}
                    onClick={(e) => {
                      const clickSec = clientXToSec(e.clientX);
                      if (razorMode) {
                        onSplitAt(clickSec);
                      } else {
                        setSelectedClipId(clip.id);
                        setPlayheadSec(clickSec);
                      }
                    }}
                    className={cn(
                      "absolute top-1 bottom-1 rounded-xl border overflow-hidden flex flex-col justify-between px-2.5 py-1 transition-colors",
                      razorMode ? "cursor-crosshair" : "cursor-pointer",
                      isSelected
                        ? "border-[#D5FF40] bg-[#1C2230] shadow-[0_0_0_1px_#D5FF40]"
                        : clip.aiVideoUrl
                        ? "border-[#00FF87]/65 bg-gradient-to-r from-[#142520] to-[#17202C] hover:border-[#D5FF40]"
                        : "border-[#2A2E3D] bg-[#151924] hover:border-white/30"
                    )}
                    style={{ left: `${left}px`, width: `${width}px` }}
                  >
                    {/* Left Trim Handle */}
                    <div
                      onPointerDown={(e) => startTrimDrag(e, clip.id, "left")}
                      className="absolute left-0 top-0 bottom-0 w-2 bg-[#D5FF40]/30 hover:bg-[#D5FF40] cursor-ew-resize z-10"
                    />
                    {/* Right Trim Handle */}
                    <div
                      onPointerDown={(e) => startTrimDrag(e, clip.id, "right")}
                      className="absolute right-0 top-0 bottom-0 w-2 bg-[#D5FF40]/30 hover:bg-[#D5FF40] cursor-ew-resize z-10"
                    />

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
            <div className="h-9 border-b border-[#2A2E3D]/55 relative bg-[#0C0E14]">
              {backgrounds.map((bg) => {
                const left = bg.startSec * pxPerSec;
                const width = Math.max(42, (bg.endSec - bg.startSec) * pxPerSec);
                return (
                  <div
                    key={bg.id}
                    onClick={() => setPlayheadSec(bg.startSec)}
                    className="absolute top-1 bottom-1 rounded-lg border border-[#00FF87]/50 bg-[#00FF87]/12 px-2 flex items-center justify-between gap-1 text-[10px] font-bold text-[#00FF87] cursor-pointer overflow-hidden"
                    style={{ left: `${left}px`, width: `${width}px` }}
                  >
                    <span className="truncate capitalize">
                      {bg.preset.replace("_", " ")}
                    </span>
                    <button
                      type="button"
                      aria-label="Remove SAM Background"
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

            {/* Track 5: Audio Waveform Bars & SFX Cues */}
            <div className="h-9 relative bg-[#0A0B0E] flex items-center">
              {hasMedia && (
                <div
                  className="h-5 flex items-center gap-[2px] px-1 opacity-45 pointer-events-none"
                  style={{ width: `${totalEditDuration * pxPerSec}px` }}
                >
                  {Array.from({ length: Math.min(260, Math.max(24, Math.floor((totalEditDuration * pxPerSec) / 5))) }).map(
                    (_, idx) => {
                      const barH = 25 + ((idx * 37 + 13) % 75);
                      return (
                        <div
                          key={idx}
                          className="w-[2.5px] rounded-full bg-[#C0C2B8]"
                          style={{ height: `${barH}%` }}
                        />
                      );
                    }
                  )}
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
