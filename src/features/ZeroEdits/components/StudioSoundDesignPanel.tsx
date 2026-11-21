import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Icon3DDownload,
  Icon3DMute,
  Icon3DPlay,
  Icon3DSoundWave,
  Icon3DSwap,
} from "./SketchDirectorIcons";
import type { Beat, ChatMessageItem } from "../types";
import { fmtTime, planStudioSoundDesign, type StudioSoundCue } from "../lib/studioSoundDesign";
import { getApiUrl } from "../../../config/apiConfig";
import {
  SOUND_LABELS,
  nextSoundKind,
  playSceneSound,
  type SceneSoundKind,
} from "../views/script-room/lib/sceneSoundDesign";

interface StudioSoundDesignPanelProps {
  beats: any[];
  activeBeat: number;
  isGenerating: boolean;
  generatingStep?: string;
  soundEffectsTrack?: ChatMessageItem["soundEffectsTrack"] | { url?: string; count?: number; cues?: any[] };
  onSelectBeat?: (index: number) => void;
  onSoundTrackGenerated?: (track: NonNullable<ChatMessageItem["soundEffectsTrack"]>) => void;
  isPipelineB?: boolean;
  voiceEnabled?: boolean;
  topic?: string;
  format?: string;
  embedded?: boolean;
}

/**
 * Sound Design inside the Storyboard — visible *while the video is
 * generating*. Uses ElevenLabs SFX v3 + zerolens-sfx-director rules:
 * - Z-Editor (talkingHead): sparse UI/graphic SFX ducked under speech
 * - Animator (animation): environment ambience + foley + minute micro-beats
 */
export default function StudioSoundDesignPanel({
  beats,
  activeBeat,
  isGenerating,
  generatingStep,
  soundEffectsTrack,
  onSelectBeat,
  onSoundTrackGenerated,
  isPipelineB = false,
  voiceEnabled = false,
  topic = "",
  format,
  embedded = false,
}: StudioSoundDesignPanelProps) {
  const [overrides, setOverrides] = useState<Record<number, SceneSoundKind>>({});
  const [muted, setMuted] = useState<Set<number>>(new Set());
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState("");
  const renderSeqRef = useRef(0);
  const renderAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      try { renderAbortRef.current?.abort(); } catch {}
    };
  }, []);

  const cues = useMemo<StudioSoundCue[]>(() => {
    return planStudioSoundDesign(beats).map((cue) => {
      const override = overrides[cue.beatIndex];
      return override && override !== cue.kind
        ? { ...cue, kind: override, label: SOUND_LABELS[override], description: `${SOUND_LABELS[override]} — scene ${cue.beatIndex + 1} (creator swapped)` }
        : cue;
    });
  }, [beats, overrides]);

  const activeCues = cues.filter((c) => !muted.has(c.beatIndex));
  const totalSec = beats.reduce((m, b) => Math.max(m, typeof b.end === "number" ? b.end : 0), 0);

  const renderFullTrack = async (
    overrideMap: Record<number, SceneSoundKind> = overrides,
    mutedSet: Set<number> = muted
  ) => {
    const seq = ++renderSeqRef.current;
    try { renderAbortRef.current?.abort(); } catch {}
    const controller = new AbortController();
    renderAbortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 95000);
    setRendering(true);
    setError("");
    try {
      const rebuiltCues = planStudioSoundDesign(beats)
        .map((cue) => {
          const ov = overrideMap[cue.beatIndex];
          return ov && ov !== cue.kind
            ? { ...cue, kind: ov, label: SOUND_LABELS[ov], description: `${SOUND_LABELS[ov]} — scene ${cue.beatIndex + 1} (creator swapped)` }
            : cue;
        })
        .filter((c) => !mutedSet.has(c.beatIndex));

      const hasManualAdjustments = Object.keys(overrideMap).length > 0 || mutedSet.size > 0;
      const payloadBeats = beats.map((beat, i) => {
        const cue = rebuiltCues.find((c) => c.beatIndex === i);
        const existingSoundId = !overrideMap[i] ? cue?.soundId || (beat.sfxCues?.[0] as any)?.soundId : undefined;
        if (!hasManualAdjustments && !cue) {
          const { sfxCues: _ignored, ...rest } = beat || {};
          return { ...rest, sound: beat.sound || "" };
        }
        return {
          ...beat,
          sound: cue?.description || beat.sound || "",
          sfxCues: cue
            ? [
                {
                  soundId: existingSoundId,
                  query: cue.description || cue.label,
                  category: cue.kind,
                  reason: cue.reason,
                  offsetSec: cue.offsetSec,
                },
              ]
            : [],
        };
      });
      const resolvedMode = isPipelineB ? "talkingHead" : "animation";
      const resolvedFormat = isPipelineB ? "talkingHead" : (format || "paperCard");
      const res = await fetch(getApiUrl("/api/create-sound-effects"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          duration: Math.max(1, totalSec || beats.length * 3),
          beats: payloadBeats,
          format: resolvedFormat,
          mode: resolvedMode,
          topic,
          voiceEnabled: Boolean(isPipelineB || voiceEnabled),
          plan: !hasManualAdjustments,
          force: true,
        }),
      });
      const json = await res.json().catch(() => null);
      if (seq !== renderSeqRef.current) return;
      if (!res.ok || !json?.success) throw new Error(json?.error || "Sound track render failed.");
      if (!json.data?.url) throw new Error("No sounds were needed for this story.");
      const rawUrl = String(json.data.url);
      const bustUrl = rawUrl.includes("?") ? `${rawUrl}&t=${Date.now()}` : `${rawUrl}?t=${Date.now()}`;
      const resolvedUrl = bustUrl.startsWith("/api/")
        ? getApiUrl(bustUrl)
        : bustUrl;
      onSoundTrackGenerated?.({
        url: resolvedUrl,
        count: json.data.count ?? json.data.cues?.length ?? rebuiltCues.length,
        cues: json.data.cues || [],
      });
    } catch (err: any) {
      if (seq !== renderSeqRef.current) return;
      const isTimeout = err?.name === "AbortError";
      setError(
        isTimeout
          ? "Sound track took too long — tap Generate Sound Track to retry."
          : err?.message || "Could not render — preview each sound with ▶ instead."
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (seq === renderSeqRef.current) {
        setRendering(false);
      }
    }
  };

  return (
    <section
      className={
        embedded
          ? "w-full bg-[#0A0B0E] p-2.5 sm:p-3 text-left"
          : "mt-3 w-full rounded-2xl border border-[#2A2E3D] bg-[#14161D] p-3 text-left"
      }
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-white">
            {beats.length ? `${activeCues.length} Sound Cues` : "Sound Effects"}
          </p>
          {!embedded && (
            <p className="truncate mono text-[10px] text-[#9CA3AF]">
              Audio cues match each scene automatically
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isGenerating && <Loader2 size={13} className="shrink-0 animate-spin text-[#D5FF40]" />}
          <span className="mono text-[10px] text-[#7E828E]">
            {isPipelineB || voiceEnabled ? "Voice-ducked" : "Scene-synced"}
          </span>
        </div>
      </div>

      {/* While generating, before beats exist */}
      {isGenerating && !beats.length && (
        <div className="mt-2 space-y-1.5" aria-live="polite">
          <p className="text-[11px] leading-relaxed text-[#9CA3AF]">
            Sound cues will appear once scenes are ready.
          </p>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-9 animate-pulse rounded-lg bg-[#1A1D28]" style={{ animationDelay: `${i * 180}ms` }} />
          ))}
        </div>
      )}

      {/* Per-scene cue list — only scenes whose story demands a sound appear */}
      {beats.length > 0 && cues.length === 0 && (
        <p className="mt-2 rounded-xl border border-[#242938] bg-[#12141C] px-3 py-2.5 text-[11px] leading-relaxed text-[#9CA3AF]">
          No sound effects needed for these scenes.
        </p>
      )}
      {beats.length > 0 && cues.length > 0 && (
        <div className="mt-2 divide-y divide-[#222736]/80 rounded-xl border border-[#242938] bg-[#12141C] overflow-hidden">
          {cues.map((cue) => {
            const isMuted = muted.has(cue.beatIndex);
            const isActive = cue.beatIndex === activeBeat;
            return (
              <div
                key={cue.beatIndex}
                onClick={() => onSelectBeat?.(cue.beatIndex)}
                className={`flex cursor-pointer items-center gap-2.5 px-2.5 py-2 transition-colors ${
                  isActive ? "bg-[#1A1F2E]" : "hover:bg-[#161924]"
                } ${isMuted ? "opacity-50" : ""}`}
              >
                <span className={`grid size-5 shrink-0 place-items-center rounded mono text-[9px] font-bold tabular-nums ${isActive ? "bg-[#D5FF40] text-[#0A0B0E]" : "bg-[#1A1D28] text-[#949EBA]"}`}>
                  {String(cue.beatIndex + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11.5px] font-semibold text-white truncate">{isMuted ? "Muted" : cue.label}</span>
                    <span className="mono text-[9.5px] text-[#7E828E] tabular-nums shrink-0">{fmtTime(cue.startSec + cue.offsetSec)}</span>
                  </div>
                  {!isMuted && <p className="truncate text-[10.5px] text-[#9CA3AF]">{cue.reason}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    title="Preview sound"
                    aria-label="Preview sound"
                    onClick={() => playSceneSound(cue.kind, cue.intensity)}
                    className="grid size-7 place-items-center rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] transition hover:border-[#D5FF40] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] cursor-pointer"
                  >
                    <Icon3DPlay className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Swap sound"
                    aria-label="Swap sound"
                    onClick={() => {
                      const next = nextSoundKind(cue.kind, cue.beatIndex);
                      const nextOverrides = { ...overrides, [cue.beatIndex]: next };
                      setOverrides(nextOverrides);
                      playSceneSound(next, cue.intensity);
                      void renderFullTrack(nextOverrides, muted);
                    }}
                    className="grid size-7 place-items-center rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] transition hover:border-[#D5FF40] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] cursor-pointer"
                  >
                    <Icon3DSwap className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    title={isMuted ? "Unmute" : "Mute"}
                    aria-label={isMuted ? "Unmute" : "Mute"}
                    onClick={() => {
                      const nextMuted = new Set(muted);
                      if (nextMuted.has(cue.beatIndex)) nextMuted.delete(cue.beatIndex);
                      else nextMuted.add(cue.beatIndex);
                      setMuted(nextMuted);
                      void renderFullTrack(overrides, nextMuted);
                    }}
                    className="grid size-7 place-items-center rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] transition hover:border-[#FF3B5C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] cursor-pointer"
                  >
                    <Icon3DMute className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full track */}
      {beats.length > 0 && (
        <div className="mt-2.5">
          <button
            type="button"
            onClick={() => void renderFullTrack()}
            disabled={rendering || !beats.length}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#D5FF40] hover:bg-[#C0EC2B] px-3 py-2 text-[11.5px] font-bold text-[#0A0B0E] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40 cursor-pointer"
          >
            {rendering ? <Loader2 size={13} className="animate-spin" /> : <Icon3DSoundWave className="size-3.5" />}
            <span>
              {rendering
                ? "Rendering Sound Track"
                : soundEffectsTrack?.url
                  ? "Rebuild Sound Track"
                  : "Generate Sound Track"}
            </span>
          </button>
          {error && <p className="mt-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1 text-[9.5px] text-red-300">{error}</p>}
          {soundEffectsTrack?.url && (() => {
            const rawTrackUrl = String(soundEffectsTrack.url);
            const cdnMatch = rawTrackUrl.match(/\/pipeline-b\/([^/?#]+)\/sfx\.wav/i);
            const normalizedUrl = cdnMatch
              ? `/api/pipeline-b/media/${cdnMatch[1]}/sfx?download=1`
              : rawTrackUrl;
            const trackHref = normalizedUrl.startsWith("/api/")
              ? getApiUrl(normalizedUrl)
              : normalizedUrl;
            return (
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-[#2A2E3D] bg-[#0A0B0E] px-2.5 py-1.5">
                <span className="shrink-0 font-mono text-[8.5px] font-bold uppercase tracking-wider text-[#00FF87]">
                  SFX{soundEffectsTrack.count ? ` · ${soundEffectsTrack.count} cues` : ""}
                </span>
                <audio controls src={trackHref} className="h-7 min-w-0 flex-1" />
                <a
                  href={trackHref}
                  download="zeroedits-sound-effects.m4a"
                  title="Download SFX track"
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[#2A2E3D] bg-[#14161D] transition hover:border-[#D5FF40]"
                >
                  <Icon3DDownload className="size-3.5" />
                </a>
              </div>
            );
          })()}
        </div>
      )}
    </section>
  );
}
