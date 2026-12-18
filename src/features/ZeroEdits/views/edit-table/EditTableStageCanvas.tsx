"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Loader2,
  Maximize2,
  Play,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { cn } from "../../../../lib/utils";
import BrandPlayButton from "../../../../components/common/BrandPlayButton";
import CaptionLayerOverlay from "../../components/CaptionLayerOverlay";
import { ensureGoogleFontsLoaded } from "../../lib/captions/styles";
import EditTableArt from "./EditTableArt";
import EditTableThreeOverlay, { isThreeJsTemplate } from "./EditTableThreeOverlay";
import {
  Icon3DLayers,
  Icon3DScissors,
  Icon3DSparkles,
  Icon3DUpload,
} from "../../components/SketchDirectorIcons";
import {
  type CaptionStyleId,
  type ColorGradePresetId,
  type ComputedTimelineClip,
  type EditedCaptionWord,
  type SamBackgroundSpan,
  type SfxCueItem,
  type TalkingPointAnimation,
  editTimeToRawTime,
  formatTimecode,
} from "./editTableTypes";

interface EditTableStageCanvasProps {
  hasMedia: boolean;
  videoUrl: string | null;
  aspectRatio: "9:16" | "16:9";
  onAspectRatioChange: (ratio: "9:16" | "16:9") => void;
  isIngesting: boolean;
  ingestStepText: string;
  onDropFiles: (files: File[]) => void;
  onDropLocalClip: (clipId: string) => void;
  onClearAllMedia: () => void;
  onOpenAnimationsShowcase?: () => void;
  recentPipelineBRunId?: string | null;
  onLoadRecentRun?: (runId: string) => void;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  playheadSec: number;
  setPlayheadSec: (sec: number) => void;
  totalEditDuration: number;
  activeClips: ComputedTimelineClip[];
  animations: TalkingPointAnimation[];
  backgrounds: SamBackgroundSpan[];
  editedWords: EditedCaptionWord[];
  captionsEnabled: boolean;
  captionStyle: CaptionStyleId;
  captionSizeScale: number;
  captionYPercent: number;
  colorGrade: ColorGradePresetId;
  sfxCues: SfxCueItem[];
  speakerCutoutUrl?: string | null;
  onMoveAnimation?: (animId: string, pos: { offsetX: number; offsetY: number }) => void;
  autoEditFx?: {
    active: boolean;
    currentIndex: number;
    total: number;
    currentLabel: string;
    currentEditSec: number;
    snipFlashKey: number;
  } | null;
}

const CANVAS_BG_STYLES: Record<string, string> = {
  midnight_slate: "linear-gradient(155deg, #1E2538 0%, #101420 55%, #090B11 100%)",
  warm_espresso: "linear-gradient(155deg, #3B2820 0%, #201511 58%, #0E0907 100%)",
  deep_emerald: "linear-gradient(155deg, #0E3A2F 0%, #091F1A 58%, #060D0B 100%)",
  soft_cream: "linear-gradient(155deg, #F3EFE6 0%, #E2DAC8 60%, #CFC4AE 100%)",
  royal_indigo: "linear-gradient(155deg, #272252 0%, #14122E 58%, #090814 100%)",
  obsidian_lime: "radial-gradient(circle at 50% 18%, rgba(213,255,64,0.28), #11151E 58%, #07090D 100%)",
};

const COLOR_GRADE_CSS: Record<ColorGradePresetId, string> = {
  none: "none",
  auto: "contrast(1.04) saturate(1.01) brightness(1.01)",
  subtle: "contrast(1.03) saturate(0.99)",
  neutral_punch: "contrast(1.08) saturate(1.03)",
  warm_cinematic: "contrast(1.1) brightness(0.99) saturate(0.9) sepia(0.08)",
};

function playProceduralSfxHit(kind: string) {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (kind === "pop" || kind === "click") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(kind === "click" ? 920 : 520, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.08);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (kind === "riser") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.35);
      gain.gain.setValueAtTime(0.03, now);
      gain.gain.linearRampToValueAtTime(0.15, now + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    } else {
      osc.type = kind === "impact" ? "sawtooth" : "sine";
      osc.frequency.setValueAtTime(kind === "impact" ? 130 : 340, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.22);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 500);
  } catch {}
}

const SANDBOX_SW_GUARD_SCRIPT = `<script>(function(){try{Object.defineProperty(Navigator.prototype,'serviceWorker',{get:function(){return undefined;},configurable:true});}catch(_){}})();</script>`;

function withSandboxedSwGuard(html?: string): string {
  const src = String(html || "");
  if (!src) return src;
  if (/<head[^>]*>/i.test(src)) {
    return src.replace(/<head[^>]*>/i, (match) => `${match}${SANDBOX_SW_GUARD_SCRIPT}`);
  }
  return `${SANDBOX_SW_GUARD_SCRIPT}${src}`;
}

function HtmlOverlayFrame({
  anim,
  playheadSec,
  onMoveAnimation,
}: {
  anim: TalkingPointAnimation;
  playheadSec: number;
  onMoveAnimation?: (animId: string, pos: { offsetX: number; offsetY: number }) => void;
}) {
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  // Use the same CSS viewport as captureHtmlCards even on narrow previews.
  useEffect(() => {
    const frame = frameRef.current;
    const parent = frame?.parentElement;
    if (!frame || !parent) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      const viewport = width > height ? 640 : 360;
      frame.style.width = `${viewport}px`;
      frame.style.height = `${Math.round(viewport * height / width)}px`;
      frame.style.transform = `scale(${width / viewport})`;
    });
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);
  const dur = Math.max(0.5, anim.endSec - anim.startSec);
  const localSec = Math.max(0, playheadSec - anim.startSec);

  const curX = dragPos ? dragPos.x : (Number(anim.offsetX) || 0);
  const curY = dragPos ? dragPos.y : (Number(anim.offsetY) || 0);

  useEffect(() => {
    const win = frameRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage({ type: "seek", localSec, durationSec: dur }, "*");
    } catch {}
  }, [localSec, dur]);

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onMoveAnimation) return;
    e.stopPropagation();
    e.preventDefault();
    const container = e.currentTarget.parentElement;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const baseX = Number(anim.offsetX) || 0;
    const baseY = Number(anim.offsetY) || 0;
    let latest = { x: baseX, y: baseY };

    const onMove = (ev: PointerEvent) => {
      const dxPct = ((ev.clientX - startClientX) / Math.max(1, rect.width)) * 100;
      const dyPct = ((ev.clientY - startClientY) / Math.max(1, rect.height)) * 100;
      latest = {
        x: Math.max(-35, Math.min(35, +(baseX + dxPct).toFixed(1))),
        y: Math.max(-10, Math.min(72, +(baseY + dyPct).toFixed(1))),
      };
      setDragPos(latest);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setDragPos(null);
      onMoveAnimation(anim.id, { offsetX: latest.x, offsetY: latest.y });
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const safeOverlayDoc = useMemo(() => withSandboxedSwGuard(anim.htmlOverlay), [anim.htmlOverlay]);

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
      style={{ transform: `translate(${curX}%, ${curY}%)` }}
    >
      <iframe
        ref={frameRef}
        srcDoc={safeOverlayDoc}
        sandbox="allow-scripts"
        title={anim.headline}
        onLoad={() => {
          try {
            frameRef.current?.contentWindow?.postMessage(
              { type: "seek", localSec, durationSec: dur },
              "*"
            );
          } catch {}
        }}
        className="pointer-events-none absolute left-0 top-0 origin-top-left border-none bg-transparent"
        style={{ backgroundColor: "transparent" }}
      />
      {onMoveAnimation && anim.placement !== "fullscreen" && (
        <div
          onPointerDown={startDrag}
          title="Drag to move animation anywhere in the frame"
          className={cn(
            "pointer-events-auto absolute left-[6%] right-[6%] h-[36%] rounded-2xl border transition cursor-grab active:cursor-grabbing",
            anim.placement === "below_chin" ? "bottom-[16%]" : "top-[4%]",
            dragPos
              ? "border-[#D5FF40] bg-[#D5FF40]/10"
              : "border-transparent hover:border-[#D5FF40]/60 hover:bg-[#D5FF40]/5"
          )}
        />
      )}
    </div>
  );
}

function VisualCalloutOverlay({
  anim,
  playheadSec,
}: {
  anim: TalkingPointAnimation;
  playheadSec: number;
}) {
  const dur = Math.max(0.4, anim.endSec - anim.startSec);
  const progress = Math.max(0, Math.min(1, (playheadSec - anim.startSec) / dur));
  const enter = Math.min(1, (playheadSec - anim.startSec) / 0.22);

  const placementClass =
    anim.placement === "below_chin"
      ? "inset-x-3 bottom-[24%] flex justify-center"
      : "inset-x-3 top-4 flex justify-center";

  return (
    <div
      className={cn("pointer-events-none absolute z-20 transition-transform duration-150 ease-out", placementClass)}
      style={{
        opacity: enter,
        transform: `translateY(${(1 - enter) * 8}px) scale(${0.96 + enter * 0.04})`,
      }}
    >
      <div className="w-full max-w-[260px] rounded-2xl border border-white/15 bg-gradient-to-b from-[#1A1E2B]/95 to-[#11131C]/95 px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_14px_32px_rgba(0,0,0,0.65)] backdrop-blur-md">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="mono text-[9px] font-bold uppercase tracking-wider text-[#D5FF40]">
            {anim.subtext || "Highlight"}
          </span>
          {anim.metric && (
            <span className="mono tabular-nums rounded-md bg-[#D5FF40] px-1.5 py-0.5 text-[10px] font-extrabold text-[#0A0B0E] shadow-xs">
              {anim.metric}
            </span>
          )}
        </div>
        <div className="text-xs font-bold tracking-tight text-white text-balance">
          {anim.headline}
        </div>

        {anim.template === "growth_chart" && (
          <div className="mt-2 flex items-end gap-1.5 h-11 pt-1">
            {[28, 44, 58, 76, 100].map((h, idx) => {
              const barGrow = Math.min(1, Math.max(0.15, progress * 1.6 - idx * 0.12));
              return (
                <div key={idx} className="flex-1 h-full flex items-end">
                  <div
                    className={cn(
                      "w-full rounded-t-sm transition-transform duration-150 origin-bottom",
                      idx === 4 ? "bg-[#D5FF40]" : "bg-[#00FF87]/70"
                    )}
                    style={{ height: `${h}%`, transform: `scaleY(${barGrow})` }}
                  />
                </div>
              );
            })}
          </div>
        )}

        {anim.template === "checklist" && (
          <div className="mt-2 space-y-1">
            {(anim.subtext && anim.subtext.includes("|")
              ? anim.subtext.split("|").map((s) => s.trim()).filter(Boolean).slice(0, 3)
              : ["Step 1 · Core Idea", "Step 2 · Key Detail", "Step 3 · Takeaway"]
            ).map((item, idx) => {
              const done = progress > idx * 0.25 + 0.1;
              return (
                <div key={`${item}-${idx}`} className="flex items-center gap-1.5 text-[10px] text-[#C0C2B8]">
                  <span
                    className={cn(
                      "size-3.5 rounded-full grid place-items-center border shrink-0",
                      done ? "bg-[#00FF87] border-[#00FF87] text-[#0A0B0E]" : "border-[#2A2E3D]"
                    )}
                  >
                    {done && <Check className="size-2.5 stroke-[3]" />}
                  </span>
                  <span className={cn("truncate", done ? "text-white font-medium" : "")}>{item}</span>
                </div>
              );
            })}
          </div>
        )}

        {anim.template === "comparison_split" && (
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-[9.5px] font-bold">
            <div className="rounded-lg border border-white/10 bg-[#0D1018] px-2 py-1 text-[#A4AAB9] truncate">
              Before
            </div>
            <div className="rounded-lg border border-[#00FF87]/40 bg-[#00FF87]/15 px-2 py-1 text-[#00FF87] truncate">
              After
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function EditTableStageCanvas({
  hasMedia,
  videoUrl,
  aspectRatio,
  onAspectRatioChange,
  isIngesting,
  ingestStepText,
  onDropFiles,
  onDropLocalClip,
  onClearAllMedia,
  onOpenAnimationsShowcase,
  recentPipelineBRunId,
  onLoadRecentRun,
  isPlaying,
  setIsPlaying,
  playheadSec,
  setPlayheadSec,
  totalEditDuration,
  activeClips,
  animations,
  backgrounds,
  editedWords,
  captionsEnabled,
  captionStyle,
  captionSizeScale,
  captionYPercent,
  colorGrade,
  sfxCues,
  speakerCutoutUrl = null,
  onMoveAnimation,
  autoEditFx = null,
}: EditTableStageCanvasProps) {
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [aiVideoError, setAiVideoError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const aiVideoRef = useRef<HTMLVideoElement | null>(null);
  const lastAiSyncUrlRef = useRef("");
  const pendingAiSeekRef = useRef<number | null>(null);
  const lastFiredSfxRef = useRef<string>("");
  const playheadRef = useRef(playheadSec);
  playheadRef.current = playheadSec;

  useEffect(() => {
    ensureGoogleFontsLoaded();
  }, []);

  const currentMapping = useMemo(
    () => editTimeToRawTime(playheadSec, activeClips),
    [playheadSec, activeClips]
  );

  const activeAiClip = currentMapping.clip?.aiVideoUrl ? currentMapping.clip : null;

  const activeAnimations = useMemo(
    () => animations.filter((a) => playheadSec >= a.startSec && playheadSec < a.endSec),
    [animations, playheadSec]
  );

  const activeBackground = useMemo(
    () =>
      backgrounds.find(
        (b) => b.preset !== "none" && playheadSec >= b.startSec && playheadSec <= b.endSec
      ) || null,
    [backgrounds, playheadSec]
  );

  const captionStudioWords = useMemo(
    () =>
      editedWords.map((w) => ({
        text: w.word,
        start: w.editStart,
        end: w.editEnd,
      })),
    [editedWords]
  );

  const cutoutRef = useRef<HTMLVideoElement>(null);
  const showCutout = activeAnimations.some(a => a.behindSpeaker) && !activeAiClip;
  useEffect(() => {
    const layer = cutoutRef.current;
    if (!layer) return;
    if (!showCutout) {
      layer.pause();
      return;
    }
    const sync = () => {
      const rate = Math.max(0.5, Math.min(4, currentMapping.clip?.playbackRate || 1));
      if (layer.playbackRate !== rate) layer.playbackRate = rate;
      if (Math.abs(layer.currentTime - currentMapping.rawSec) > (isPlaying ? 0.09 : 0.015)) {
        layer.currentTime = currentMapping.rawSec;
      }
      if (!isPlaying) layer.pause();
      else if (layer.paused) void layer.play().catch(() => {});
    };
    if (layer.readyState >= 1) sync();
    else layer.addEventListener("loadedmetadata", sync);
    return () => layer.removeEventListener("loadedmetadata", sync);
  }, [showCutout, currentMapping, isPlaying, speakerCutoutUrl]);

  const lastSyncedClipIdRef = useRef<string | null>(null);
  const pendingVideoSeekRef = useRef<number | null>(null);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !hasMedia || !currentMapping.clip) return;
    const targetRate = Math.max(0.5, Math.min(4.0, currentMapping.clip.playbackRate || 1.0));
    if (Math.abs(vid.playbackRate - targetRate) > 0.02) {
      vid.playbackRate = targetRate;
    }
    const clipChanged = lastSyncedClipIdRef.current !== currentMapping.clip.id;
    lastSyncedClipIdRef.current = currentMapping.clip.id;

    const drift = Math.abs(vid.currentTime - currentMapping.rawSec);
    if (!isPlaying && drift > 0.04) {
      // Single-flight seek while scrubbing so rapid timeline drags never stall the H.264 decoder
      if (vid.seeking) {
        pendingVideoSeekRef.current = currentMapping.rawSec;
      } else {
        pendingVideoSeekRef.current = null;
        vid.currentTime = currentMapping.rawSec;
      }
    } else if (isPlaying && !vid.seeking && vid.readyState >= 2 && (clipChanged ? drift > 0.06 : drift > 0.65)) {
      // Seek immediately across cut boundaries (including short 0.15s-0.25s filler cuts)
      vid.currentTime = currentMapping.rawSec;
    }

    const aiVid = aiVideoRef.current;
    const aiUrl = activeAiClip?.aiVideoUrl || "";
    const aiClipChanged = lastAiSyncUrlRef.current !== aiUrl;
    if (aiClipChanged) {
      lastAiSyncUrlRef.current = aiUrl;
      pendingAiSeekRef.current = null;
      setAiVideoError(false);
    }
    // Do not repeatedly seek the generated video during playback. The timeline
    // playhead ticks every frame; chasing it with currentTime seeks stalls the
    // decoder and makes the Maya preview appear frozen.
    if (aiVid && aiUrl && (aiClipChanged || !isPlaying)) {
      const localOffset = (activeAiClip?.aiOffsetSec || 0) + Math.max(0, playheadSec - (activeAiClip?.editStart || 0));
      const aiDur = Number.isFinite(aiVid.duration) && aiVid.duration > 0.2 ? aiVid.duration : null;
      const targetAiTime = aiDur ? Math.min(localOffset % aiDur, Math.max(0, aiDur - 0.05)) : localOffset;
      const aiDrift = Math.abs(aiVid.currentTime - targetAiTime);
      if ((aiClipChanged || !isPlaying) && aiDrift > 0.05) {
        if (aiVid.readyState >= HTMLMediaElement.HAVE_METADATA) {
          aiVid.currentTime = targetAiTime;
        } else {
          pendingAiSeekRef.current = targetAiTime;
        }
      }
    }
  }, [currentMapping, hasMedia, isPlaying, playheadSec, activeAiClip]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!hasMedia || !vid) return;

    if (!isPlaying) {
      vid.pause();
      aiVideoRef.current?.pause();
      return;
    }

    void vid.play().catch(() => {});
    if (aiVideoRef.current && activeAiClip?.aiVideoUrl) {
      void aiVideoRef.current.play().catch(() => {});
    }
    let rafId = 0;
    let prevTs = performance.now();
    let lastUiCommitTs = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - prevTs) / 1000);
      prevTs = now;

      // Use the <video> clock as master while playing inside the same clip so
      // playback never drifts ahead of the decoder and causes stutter seeks.
      let nextEdit = playheadRef.current;
      const activeMap = editTimeToRawTime(playheadRef.current, activeClips);
      if (activeMap.clip && !activeMap.clip.aiVideoUrl) {
        // If the video decoder is currently seeking across a cut or buffering from network,
        // hold the playhead steady instead of drifting ahead (which would trigger an infinite re-seek hang loop).
        if (vid.seeking || vid.readyState < 2) {
          rafId = requestAnimationFrame(tick);
          return;
        }
        if (!vid.paused) {
          const c = activeMap.clip;
          const speed = Math.max(0.5, Math.min(8, c.playbackRate || 1));
          if (vid.currentTime >= c.rawEnd - 0.015) {
            // Immediately jump video element over the cut slice in the same frame so short "uh" cuts are never heard
            nextEdit = c.editEnd;
            const nextMap = editTimeToRawTime(nextEdit, activeClips);
            if (nextMap.clip && !nextMap.clip.aiVideoUrl && Math.abs(c.rawEnd - nextMap.rawSec) > 0.001) {
              try { vid.currentTime = nextMap.rawSec; } catch {}
              lastSyncedClipIdRef.current = nextMap.clip.id;
            }
          } else if (vid.currentTime >= c.rawStart - 0.08) {
            nextEdit = c.editStart + Math.max(0, vid.currentTime - c.rawStart) / speed;
          } else {
            nextEdit = playheadRef.current + dt;
          }
        }
      } else {
        nextEdit = playheadRef.current + dt;
      }

      if (nextEdit >= totalEditDuration) {
        playheadRef.current = 0;
        setPlayheadSec(0);
        setIsPlaying(false);
        return;
      }

      playheadRef.current = nextEdit;

      if (!isMuted) {
        const hit = sfxCues.find(
          (c) => Math.abs(c.timeSec - nextEdit) < 0.06 && lastFiredSfxRef.current !== c.id
        );
        if (hit) {
          lastFiredSfxRef.current = hit.id;
          playProceduralSfxHit(hit.kind);
        }
      }

      // Throttle React state updates to ~24fps (every 42ms) instead of 60fps
      // so the entire Edit Table doesn't re-render 60x/sec while video plays at full 60fps.
      if (now - lastUiCommitTs >= 42) {
        lastUiCommitTs = now;
        setPlayheadSec(+nextEdit.toFixed(3));
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [hasMedia, isPlaying, totalEditDuration, activeClips, sfxCues, isMuted, setPlayheadSec, setIsPlaying]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    if (isIngesting) return;
    const localClipId = e.dataTransfer.getData("application/x-zeroedits-raw-clip");
    if (localClipId) {
      onDropLocalClip(localClipId);
      return;
    }
    const dropped = Array.from(e.dataTransfer.files || []).filter((f) => f.type.startsWith("video/"));
    if (dropped.length > 0) {
      onDropFiles(dropped.slice(0, 5));
    }
  };

  // EMPTY STATE: Premium Tactile 3D Main Drop Box (strictly contained above timeline)
  if (!hasMedia) {
    return (
      <div className="flex-1 min-h-0 overflow-hidden flex items-stretch justify-center p-3 sm:p-4 bg-[#0A0B0E]">
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*"
          multiple
          className="hidden"
          onChange={(e) => {
            const list = Array.from(e.target.files || []);
            if (list.length > 0) onDropFiles(list.slice(0, 5));
            e.target.value = "";
          }}
        />

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingOver(true);
          }}
          onDragLeave={() => setIsDraggingOver(false)}
          onDrop={handleDrop}
          onClick={() => {
            if (!isIngesting) fileInputRef.current?.click();
          }}
          className={cn(
            "et-art-card relative w-full h-full rounded-[20px] sm:rounded-[22px] px-4 py-3 sm:px-10 sm:py-4 text-center transition-all duration-200 cursor-pointer overflow-y-auto overflow-x-hidden flex flex-col items-center justify-center",
            "shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_20px_50px_rgba(0,0,0,0.65)]",
            isDraggingOver
              ? "border-2 border-[#D5FF40] scale-[1.01]"
              : "border border-white/[0.1] hover:border-[#D5FF40]/50"
          )}
          style={{ "--tone": "#d5ff52" } as React.CSSProperties}
        >
          {/* Ambient Top 3D Spotlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-72 h-36 rounded-full blur-3xl opacity-35"
            style={{
              background: "radial-gradient(circle, rgba(213,255,64,0.45) 0%, transparent 72%)",
            }}
          />

          {/* Interactive Upload Art (Voice / Studio style) */}
          <div className="relative mx-auto mb-1.5 sm:mb-2 shrink-0 grid place-items-center">
            {isIngesting ? (
              <div className="size-10 sm:size-12 rounded-2xl border border-[#EAFF8A]/45 bg-[#191E2B] grid place-items-center">
                <Loader2 className="size-5 sm:size-6 animate-spin text-[#D5FF40]" />
              </div>
            ) : (
              <EditTableArt kind="upload" className="w-16 h-12 sm:w-28 sm:h-20" />
            )}
          </div>

          <h2 className="relative text-sm sm:text-lg font-extrabold tracking-tight text-white text-balance">
            {isIngesting ? "Preparing Your Timeline" : "Drop Raw Videos to Start Editing"}
          </h2>

          <p className="relative mt-1 text-[11px] sm:text-xs text-[#C0C2B8] text-pretty max-w-md sm:max-w-xl mx-auto leading-snug line-clamp-2 sm:line-clamp-none">
            {isIngesting
              ? ingestStepText || "Loading your raw clip."
              : "Choose raw video files here or drag a clip onto the stage. Speech & captions run when you press Sync or Auto-Clean."}
          </p>

          {!isIngesting && (
            <div
              className="relative mt-2.5 sm:mt-3 flex flex-wrap items-center justify-center gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl border border-[#F0FF9E]/80 bg-gradient-to-b from-[#E5FF6B] via-[#D5FF40] to-[#9BC412] px-4 py-2 sm:px-5 sm:py-2.5 text-xs sm:text-sm font-extrabold text-[#0A0B0E] shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_3px_0_#597505,0_8px_20px_rgba(213,255,64,0.25)] hover:brightness-105 active:translate-y-[2px] active:shadow-[0_1px_0_#597505] transition-all cursor-pointer"
              >
                <Icon3DUpload className="size-3.5 sm:size-4" />
                <span>Choose Raw Videos</span>
              </button>

              {recentPipelineBRunId && onLoadRecentRun && (
                <button
                  type="button"
                  onClick={() => onLoadRecentRun(recentPipelineBRunId)}
                  className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl border border-white/[0.12] bg-gradient-to-b from-[#202534] to-[#141823] px-3.5 py-2 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_3px_0_#0A0C12] hover:border-[#D5FF40]/50 active:translate-y-[2px] transition-all cursor-pointer"
                >
                  <Icon3DLayers className="size-3.5 sm:size-4" />
                  <span>Open Recent Project</span>
                </button>
              )}
            </div>
          )}

          {/* Clean 3-Pill Capability Strip (desktop / tablet only so mobile never overflows) */}
          {!isIngesting && (
            <div className="relative mt-3 pt-3 border-t border-white/[0.07] hidden sm:grid grid-cols-3 gap-2 text-left w-full max-w-3xl">
              <div className="rounded-xl border border-white/[0.06] bg-[#0F1219]/90 p-2 flex items-center gap-2">
                <Icon3DScissors className="size-4 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10.5px] font-bold text-white truncate">Auto Cut</div>
                  <div className="text-[9.5px] text-[#7E828E] truncate">Trims pauses</div>
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-[#0F1219]/90 p-2 flex items-center gap-2">
                <Icon3DSparkles className="size-4 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10.5px] font-bold text-white truncate">Captions</div>
                  <div className="text-[9.5px] text-[#7E828E] truncate">10 styles</div>
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-[#0F1219]/90 p-2 flex items-center gap-2">
                <Icon3DLayers className="size-4 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10.5px] font-bold text-white truncate">Up to 5 Min</div>
                  <div className="text-[9.5px] text-[#7E828E] truncate">1 to 5 clips</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const currentZoom = currentMapping.clip?.zoom || 1.0;
  const currentSpeed = currentMapping.clip?.playbackRate || 1.0;
  const currentCamMotion = currentMapping.clip?.cameraMotion || "none";
  const clipProgress = currentMapping.clip
    ? Math.max(
        0,
        Math.min(
          1,
          (playheadSec - currentMapping.clip.editStart) /
            Math.max(0.1, currentMapping.clip.editDuration)
        )
      )
    : 0;
  const liveScale =
    currentCamMotion === "zoom_in"
      ? currentZoom * (1 + 0.18 * clipProgress)
      : currentCamMotion === "zoom_out"
      ? currentZoom * (1.18 - 0.18 * clipProgress)
      : currentCamMotion === "beast_punch"
      ? Math.max(1.14, currentZoom) * (1 + 0.08 * clipProgress)
      : currentCamMotion === "pan_left" || currentCamMotion === "pan_right"
      ? Math.max(1.16, currentZoom)
      : currentZoom;
  const liveTxPct =
    currentCamMotion === "pan_right"
      ? 5 - 10 * clipProgress
      : currentCamMotion === "pan_left"
      ? -5 + 10 * clipProgress
      : 0;
  const hasBackdrop = Boolean(activeBackground);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingOver(true);
      }}
      onDragLeave={() => setIsDraggingOver(false)}
      onDrop={handleDrop}
      className="flex-1 min-h-0 flex flex-col items-center justify-center p-2.5 sm:p-3.5 bg-[#0A0B0E] relative overflow-hidden"
    >
      {/* Top Stage Controls */}
      <div className="w-full flex flex-wrap gap-y-1 items-center justify-between sm:px-2 mb-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-white/[0.1] bg-[#141720] p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
            {(["9:16", "16:9"] as const).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => onAspectRatioChange(ratio)}
                className={cn(
                  "px-2.5 py-1 rounded-lg mono text-[10px] font-bold transition cursor-pointer",
                  aspectRatio === ratio
                    ? "bg-[#D5FF40] text-[#0A0B0E] shadow-xs"
                    : "text-[#C0C2B8] hover:text-white"
                )}
              >
                {ratio}
              </button>
            ))}
          </div>

          {currentSpeed !== 1 && (
            <span className="rounded-lg border border-[#D5FF40]/40 bg-[#D5FF40]/10 px-2 py-1 mono tabular-nums text-[10px] font-bold text-[#D5FF40]">
              {currentSpeed}x
            </span>
          )}

          {onOpenAnimationsShowcase && (
            <button
              type="button"
              aria-label="Add Animation"
              onClick={onOpenAnimationsShowcase}
              className="h-7 px-2 sm:px-2.5 rounded-xl border border-[#D5FF40]/45 bg-[#D5FF40]/12 hover:bg-[#D5FF40]/20 inline-flex items-center gap-1.5 text-[11px] font-bold text-[#D5FF40] transition cursor-pointer"
            >
              <Sparkles className="size-3.5" />
              <span className="hidden sm:inline">Add Animation</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="mono tabular-nums whitespace-nowrap text-[10px] sm:text-xs font-bold text-white bg-[#141720] border border-white/[0.08] rounded-xl px-2.5 py-1">
            {formatTimecode(playheadSec)}{" "}
            <span className="text-[#7E828E]">/ {formatTimecode(totalEditDuration)}</span>
          </span>

          <button
            type="button"
            aria-label={isMuted ? "Unmute Video" : "Mute Video"}
            onClick={() => setIsMuted(!isMuted)}
            className="size-7 rounded-xl border border-white/[0.08] bg-[#141720] grid place-items-center text-[#C0C2B8] hover:text-white cursor-pointer"
          >
            {isMuted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
          </button>

          <button
            type="button"
            aria-label="Remove Uploaded Video"
            onClick={onClearAllMedia}
            className="h-7 px-2.5 rounded-xl border border-[#FF3B5C]/35 bg-[#FF3B5C]/10 hover:bg-[#FF3B5C]/20 inline-flex items-center gap-1 text-[11px] font-bold text-[#FF3B5C] transition cursor-pointer"
          >
            <Trash2 className="size-3.5" />
            <span className="hidden sm:inline">Remove</span>
          </button>
        </div>
      </div>

      {/* Live Video Preview Frame (strictly bounded inside upper stage, never overlaps timeline) */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
        <div
          className={cn(
            "relative rounded-2xl overflow-hidden border border-white/[0.12] bg-[#07080B] shadow-[0_20px_56px_rgba(0,0,0,0.8)] flex items-center justify-center transition-all max-h-full max-w-full",
            aspectRatio === "9:16"
              ? "h-full w-auto aspect-[9/16]"
              : "h-full max-w-[680px] aspect-video",
            hasBackdrop && "p-3"
          )}
          style={
            hasBackdrop && activeBackground
              ? activeBackground.imageUrl
                ? {
                    backgroundImage: `url(${activeBackground.imageUrl})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }
                : {
                    background:
                      CANVAS_BG_STYLES[activeBackground.preset] || CANVAS_BG_STYLES.midnight_slate,
                  }
              : undefined
          }
        >
        {/* Video Layer */}
        {videoUrl && (
          <div
            className={cn(
              "relative z-10 w-full h-full overflow-hidden",
              hasBackdrop &&
                "rounded-xl border border-white/15 shadow-[0_14px_34px_rgba(0,0,0,0.75)]"
            )}
          >
            <video
              ref={videoRef}
              src={videoUrl}
              muted={isMuted}
              playsInline
              preload="auto"
              onSeeked={(e) => {
                const pending = pendingVideoSeekRef.current;
                if (pending !== null) {
                  pendingVideoSeekRef.current = null;
                  if (Math.abs(e.currentTarget.currentTime - pending) > 0.04) {
                    e.currentTarget.currentTime = pending;
                  }
                }
              }}
              onClick={() => setIsPlaying(!isPlaying)}
              className={cn(
                "w-full h-full object-cover cursor-pointer will-change-transform",
                !isPlaying && "transition-transform duration-150 ease-out"
              )}
              style={{
                transform: `scale(${liveScale.toFixed(4)}) translateX(${liveTxPct.toFixed(2)}%)`,
                filter: COLOR_GRADE_CSS[colorGrade] || "none",
              }}
            />

            {activeAiClip?.aiVideoUrl && (
              <>
                <video
                  ref={aiVideoRef}
                  key={activeAiClip.aiVideoUrl}
                  src={activeAiClip.aiVideoUrl}
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  onLoadedMetadata={(e) => {
                    const aiVid = e.currentTarget;
                    const pending = pendingAiSeekRef.current;
                    const localOffset = (activeAiClip.aiOffsetSec || 0) + Math.max(0, playheadRef.current - activeAiClip.editStart);
                    const requestedTime = isPlaying ? localOffset : (pending ?? localOffset);
                    const safeTime = Number.isFinite(aiVid.duration) && aiVid.duration > 0
                      ? Math.min(requestedTime % aiVid.duration, Math.max(0, aiVid.duration - 0.05))
                      : requestedTime;
                    if (Math.abs(aiVid.currentTime - safeTime) > 0.05) aiVid.currentTime = safeTime;
                    pendingAiSeekRef.current = null;
                    setAiVideoError(false);
                    if (isPlaying) void aiVid.play().catch(() => {});
                  }}
                  onError={() => setAiVideoError(true)}
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="absolute inset-0 z-10 w-full h-full object-cover cursor-pointer transition-transform duration-150 ease-out"
                  style={{
                    transform: `scale(${currentZoom})`,
                    filter: COLOR_GRADE_CSS[colorGrade] || "none",
                  }}
                />
                <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1.5 rounded-lg border border-[#D5FF40]/60 bg-[#0A0B0E]/85 px-2 py-1 text-[10px] font-extrabold text-[#D5FF40] backdrop-blur-md shadow-md">
                  <Sparkles className="size-3" />
                  <span>{aiVideoError ? "MAYA PREVIEW FAILED TO LOAD" : `MAYA AI · ${activeAiClip.aiVideoLabel || "AI Scene"}`}</span>
                </div>
              </>
            )}
          </div>
        )}

        {/* Behind-Speaker Animations (layered behind foreground speaker cutout) */}
        {activeAnimations
          .filter((anim) => Boolean(anim.behindSpeaker && speakerCutoutUrl))
          .map((anim) =>
            anim.htmlOverlay ? (
              <HtmlOverlayFrame key={anim.id} anim={anim} playheadSec={playheadSec} onMoveAnimation={onMoveAnimation} />
            ) : isThreeJsTemplate(anim.template) ? (
              <EditTableThreeOverlay key={anim.id} anim={anim} playheadSec={playheadSec} />
            ) : (
              <VisualCalloutOverlay key={anim.id} anim={anim} playheadSec={playheadSec} />
            )
          )}

        {/* Foreground Speaker Cutout (transparent cutout synced to video so speaker sits in front of animations) */}
        {speakerCutoutUrl && (
          <video
            ref={cutoutRef}
            preload="auto"
            src={speakerCutoutUrl}
            muted
            playsInline
            className="pointer-events-none absolute inset-0 z-20 w-full h-full object-cover"
            style={{
              visibility: showCutout ? "visible" : "hidden",
              transform: `scale(${liveScale.toFixed(4)}) translateX(${liveTxPct.toFixed(2)}%)`,
              filter: COLOR_GRADE_CSS[colorGrade] || "none",
            }}
          />
        )}

        {/* Front Animations */}
        {activeAnimations
          .filter((anim) => !(anim.behindSpeaker && speakerCutoutUrl))
          .map((anim) =>
            anim.htmlOverlay ? (
              <HtmlOverlayFrame key={anim.id} anim={anim} playheadSec={playheadSec} onMoveAnimation={onMoveAnimation} />
            ) : isThreeJsTemplate(anim.template) ? (
              <EditTableThreeOverlay key={anim.id} anim={anim} playheadSec={playheadSec} />
            ) : (
              <VisualCalloutOverlay key={anim.id} anim={anim} playheadSec={playheadSec} />
            )
          )}

        {/* Official ZeroEdits Caption Studio Layer */}
        <CaptionLayerOverlay
          words={captionStudioWords}
          currentTime={playheadSec}
          styleId={captionStyle}
          sizeScale={captionSizeScale}
          captionYPercent={captionYPercent}
          hideCaptions={!captionsEnabled}
        />

        {/* Live Autonomous Editing Laser & Snip HUD Overlay */}
        {autoEditFx?.active && (
          <div className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-between p-3 bg-[#0A0B0E]/25">
            <div className="w-full rounded-xl border border-[#D5FF40]/70 bg-[#0A0B0E]/90 px-3 py-1.5 backdrop-blur-md shadow-[0_8px_28px_rgba(213,255,64,0.3)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Icon3DScissors className="size-4 shrink-0 animate-pulse" />
                <span className="text-[11px] font-extrabold text-white truncate">
                  Snipping {autoEditFx.currentLabel}
                </span>
              </div>
              <span className="mono tabular-nums text-[10px] font-extrabold text-[#D5FF40] shrink-0">
                {autoEditFx.currentIndex}/{autoEditFx.total}
              </span>
            </div>

            <div className="w-full h-[2px] bg-gradient-to-r from-transparent via-[#D5FF40] to-transparent shadow-[0_0_18px_#D5FF40] animate-pulse" />

            <div className="rounded-full border border-[#FF3B5C]/70 bg-[#FF3B5C]/25 px-3 py-1 mono tabular-nums text-[10px] font-extrabold text-white backdrop-blur-md">
              CUT AT {formatTimecode(autoEditFx.currentEditSec)}
            </div>
          </div>
        )}

        {/* Center 3D Play Button when Paused */}
        {!isPlaying && (
          <BrandPlayButton
            size="md"
            ariaLabel="Play Video"
            onClick={() => setIsPlaying(true)}
            className="absolute z-30"
          />
        )}
        </div>
      </div>

      {isDraggingOver && (
        <div className="absolute inset-3 z-40 rounded-2xl border-2 border-dashed border-[#D5FF40] bg-[#0A0B0E]/90 grid place-items-center">
          <div className="flex items-center gap-2 text-sm font-bold text-[#D5FF40]">
            <Maximize2 className="size-4" />
            <span>Drop Videos to Load onto Timeline</span>
          </div>
        </div>
      )}
    </div>
  );
}
