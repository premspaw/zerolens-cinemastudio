import React, { useMemo, useState } from "react";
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

  const renderFullTrack = async () => {
    setRendering(true);
    setError("");
    try {
      const hasManualAdjustments = Object.keys(overrides).length > 0 || muted.size > 0;
      const payloadBeats = beats.map((beat, i) => {
        const cue = activeCues.find((c) => c.beatIndex === i);
        const existingSoundId = !overrides[i] ? cue?.soundId || (beat.sfxCues?.[0] as any)?.soundId : undefined;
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
      if (!res.ok || !json?.success) throw new Error(json?.error || "Sound track render failed.");
      if (!json.data?.url) throw new Error("No sounds were needed for this story.");
      const resolvedUrl = String(json.data.url).startsWith("/api/")
        ? getApiUrl(json.data.url)
        : json.data.url;
      onSoundTrackGenerated?.({
        url: resolvedUrl,
        count: json.data.count ?? json.data.cues?.length ?? activeCues.length,
        cues: json.data.cues || [],
      });
    } catch (err: any) {
      setError(err?.message || "Could not render — preview each sound with ▶ instead.");
    } finally {
      setRendering(false);
    }
  };

  return (
    <section
      className={
        embedded
          ? "w-full bg-[#0A0B0E] p-3 sm:p-3.5 text-left font-['Poppins',sans-serif]"
          : "mt-3 w-full rounded-2xl border border-[#2A2E3D] bg-[#14161D] p-3 text-left"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-teal-400/25 bg-teal-500/10">
            <Icon3DSoundWave className="size-4.5" />
          </span>
          <div className="min-w-0">
            <p className="font-['Space_Grotesk',sans-serif] text-xs font-bold text-white">
              Sound Effects
            </p>
            <p className="truncate font-mono text-[9.5px] text-[#C0C2B8]">
              {beats.length ? `${activeCues.length} scene-synced audio cues` : "Audio cues match each scene automatically"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="rounded-full border border-teal-400/30 bg-teal-500/10 px-2 py-0.5 font-mono text-[8.5px] font-semibold text-teal-200">
            {isPipelineB ? "ElevenLabs SFX · Voice-Ducked" : voiceEnabled ? "ElevenLabs SFX · Narrator-Ducked" : "ElevenLabs SFX · Scene-Synced"}
          </span>
          {isGenerating && <Loader2 size={13} className="shrink-0 animate-spin text-teal-300" />}
        </div>
      </div>

      {/* While generating, before beats exist */}
      {isGenerating && !beats.length && (
        <div className="mt-2.5 space-y-1.5" aria-live="polite">
          <p className="text-[11px] leading-relaxed text-[#C0C2B8]">
            {generatingStep || "Generating video"} — sound cues will appear once scenes are ready.
          </p>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-9 animate-pulse rounded-lg bg-[#1A1D28]" style={{ animationDelay: `${i * 180}ms` }} />
          ))}
        </div>
      )}

      {/* While generating, beats already landed */}
      {isGenerating && beats.length > 0 && (
        <p className="mt-2 font-mono text-[8.5px] uppercase tracking-wider text-[#D5FF40]" aria-live="polite">
          {generatingStep || "Rendering video…"} · sound design ready below
        </p>
      )}

      {/* Per-scene cue list — only scenes whose story demands a sound appear */}
      {beats.length > 0 && cues.length === 0 && (
        <p className="mt-2.5 rounded-lg border border-[#282D3D] bg-[#0A0B0E] px-2.5 py-2 text-[10px] leading-relaxed text-[#949EBA]">
          No sound effects needed — none of these scenes has a literal sound cause, so they stay silent under the voice (by design, not a bug).
        </p>
      )}
      {beats.length > 0 && (
        <div className="mt-2.5 max-h-[300px] space-y-1.5 overflow-y-auto pr-0.5">
          {cues.map((cue) => {
            const isMuted = muted.has(cue.beatIndex);
            const isActive = cue.beatIndex === activeBeat;
            return (
              <div
                key={cue.beatIndex}
                onClick={() => onSelectBeat?.(cue.beatIndex)}
                className={`flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-2 transition ${
                  isActive ? "border-teal-400/60 bg-teal-500/10" : "border-[#282D3D] bg-[#12141A] hover:border-teal-400/40"
                } ${isMuted ? "opacity-50" : ""}`}
              >
                <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded font-mono text-[8.5px] font-bold ${isActive ? "bg-teal-400 text-[#0A0B0E]" : "bg-[#1A1D28] text-[#949EBA]"}`}>
                  {String(cue.beatIndex + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-white">{isMuted ? "Muted" : cue.label}</span>
                    <span className="font-mono text-[8px] text-[#00FF87]">@{fmtTime(cue.startSec + cue.offsetSec)}</span>
                    <span className="rounded-full border border-[#282D3D] px-1.5 py-px font-mono text-[7.5px] uppercase text-[#949EBA]">
                      {cue.source === "ai-cue" ? "AI judged" : cue.source === "arc" ? "story arc" : "story cause"}
                    </span>
                  </div>
                  {!isMuted && <p className="mt-0.5 line-clamp-2 text-[9.5px] italic leading-snug text-[#949EBA]">Why: {cue.reason}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    title="Hear this sound"
                    aria-label="Hear this sound"
                    onClick={() => playSceneSound(cue.kind, cue.intensity)}
                    className="grid h-7 w-7 place-items-center rounded-lg border border-[#2A2E3D] bg-[#14161D] transition hover:border-[#00FF87] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] cursor-pointer"
                  >
                    <Icon3DPlay className="size-4" />
                  </button>
                  <button
                    type="button"
                    title="Swap sound"
                    aria-label="Swap sound"
                    onClick={() => {
                      const next = nextSoundKind(cue.kind, cue.beatIndex);
                      setOverrides((p) => ({ ...p, [cue.beatIndex]: next }));
                      playSceneSound(next, cue.intensity);
                    }}
                    className="grid h-7 w-7 place-items-center rounded-lg border border-[#2A2E3D] bg-[#14161D] transition hover:border-[#D5FF40] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] cursor-pointer"
                  >
                    <Icon3DSwap className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    title={isMuted ? "Unmute" : "Mute"}
                    aria-label={isMuted ? "Unmute" : "Mute"}
                    onClick={() =>
                      setMuted((p) => {
                        const n = new Set(p);
                        if (n.has(cue.beatIndex)) n.delete(cue.beatIndex);
                        else n.add(cue.beatIndex);
                        return n;
                      })
                    }
                    className="grid h-7 w-7 place-items-center rounded-lg border border-[#2A2E3D] bg-[#14161D] transition hover:border-[#FF3B5C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] cursor-pointer"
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
            onClick={renderFullTrack}
            disabled={rendering || !beats.length}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-teal-400/50 bg-teal-400 px-3 py-2 text-xs font-bold text-[#0A0B0E] transition hover:bg-teal-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 disabled:opacity-40 cursor-pointer"
          >
            {rendering ? <Loader2 size={13} className="animate-spin" /> : <Icon3DSoundWave className="size-4" />}
            <span>
              {rendering
                ? "Rendering sound track..."
                : soundEffectsTrack?.url
                  ? "Recreate full SFX track"
                  : "Generate full SFX track"}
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
