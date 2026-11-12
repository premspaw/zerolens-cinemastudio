import React, { useMemo, useState } from "react";
import { AudioLines, Download, Loader2, Play, RefreshCw, Volume2, VolumeX } from "lucide-react";
import type { Beat, ChatMessageItem } from "../types";
import { fmtTime, planStudioSoundDesign, type StudioSoundCue } from "../lib/studioSoundDesign";
import {
  SOUND_LABELS,
  nextSoundKind,
  playSceneSound,
  type SceneSoundKind,
} from "../views/script-room/lib/sceneSoundDesign";

interface StudioSoundDesignPanelProps {
  beats: Beat[];
  activeBeat: number;
  isGenerating: boolean;
  generatingStep?: string;
  soundEffectsTrack?: ChatMessageItem["soundEffectsTrack"];
  onSelectBeat?: (index: number) => void;
  onSoundTrackGenerated?: (track: NonNullable<ChatMessageItem["soundEffectsTrack"]>) => void;
}

/**
 * Sound Design in the Studio Edit page — visible *while the video is
 * generating*. As soon as the storyboard beats land, every scene gets a
 * sound decided from its own story (script / visual / motion / the AI's
 * judged cues), shown with its timing and reason. The creator can hear,
 * swap or mute each one, then render/re-render the full mixed SFX track
 * — which PreviewCard plays in sync with the video.
 */
export default function StudioSoundDesignPanel({
  beats,
  activeBeat,
  isGenerating,
  generatingStep,
  soundEffectsTrack,
  onSelectBeat,
  onSoundTrackGenerated,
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
      const payloadBeats = beats.map((beat, i) => {
        const cue = activeCues.find((c) => c.beatIndex === i);
        const existingSoundId = !overrides[i] ? cue?.soundId || (beat.sfxCues?.[0] as any)?.soundId : undefined;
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
      const res = await fetch("/api/create-sound-effects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ duration: Math.max(1, totalSec || beats.length * 3), beats: payloadBeats, format: "studioEdit", plan: false, force: true }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || "Sound track render failed.");
      if (!json.data?.url) throw new Error("No sounds were needed for this story.");
      onSoundTrackGenerated?.({
        url: json.data.url,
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
    <section className="mt-3 w-full rounded-2xl border border-[#00FF87]/30 bg-[#101319] p-3 text-left">
      <div className="flex items-center gap-2">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded bg-[#00FF87] text-[#0A0B0E]">
          <AudioLines size={14} />
        </span>
        <div className="min-w-0">
          <p className="font-['Space_Grotesk',sans-serif] text-[11.5px] font-bold uppercase tracking-[0.06em] text-white">
            Sound Design · Per Scene
          </p>
          <p className="truncate font-mono text-[8.5px] text-[#949EBA]">
            {beats.length ? `${activeCues.length} CUES DECIDED FROM EACH SCENE'S STORY` : "SOUNDS ARE DECIDED SCENE-BY-SCENE FROM YOUR STORY"}
          </p>
        </div>
        {isGenerating && <Loader2 size={13} className="ml-auto shrink-0 animate-spin text-[#D5FF40]" />}
      </div>

      {/* While generating, before beats exist */}
      {isGenerating && !beats.length && (
        <div className="mt-2.5 space-y-1.5" aria-live="polite">
          <p className="text-[10.5px] leading-relaxed text-[#C0C2B8]">
            {generatingStep || "Generating your video…"} Once the storyboard lands, Zee decides a sound for
            every scene — from its action, visual and emotion — and lists them here.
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
                  isActive ? "border-[#D5FF40]/60 bg-[#1A1D28]" : "border-[#282D3D] bg-[#0A0B0E] hover:border-[#00FF87]/40"
                } ${isMuted ? "opacity-50" : ""}`}
              >
                <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded font-mono text-[8.5px] font-bold ${isActive ? "bg-[#D5FF40] text-black" : "bg-[#1A1D28] text-[#949EBA]"}`}>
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
                  <button type="button" title="Hear this sound" onClick={() => playSceneSound(cue.kind, cue.intensity)} className="grid h-6 w-6 place-items-center rounded-full bg-[#00FF87] text-black transition hover:bg-[#D5FF40]">
                    <Play size={11} />
                  </button>
                  <button type="button" title="Swap sound" onClick={() => { const next = nextSoundKind(cue.kind, cue.beatIndex); setOverrides((p) => ({ ...p, [cue.beatIndex]: next })); playSceneSound(next, cue.intensity); }} className="grid h-6 w-6 place-items-center rounded-full border border-[#2E3446] text-[#e1e1ed] transition hover:border-[#D5FF40] hover:text-[#D5FF40]">
                    <RefreshCw size={11} />
                  </button>
                  <button type="button" title={isMuted ? "Unmute" : "Mute"} onClick={() => setMuted((p) => { const n = new Set(p); if (n.has(cue.beatIndex)) n.delete(cue.beatIndex); else n.add(cue.beatIndex); return n; })} className="grid h-6 w-6 place-items-center rounded-full border border-[#2E3446] text-[#e1e1ed] transition hover:border-[#FF3B5C] hover:text-[#FF3B5C]">
                    <VolumeX size={11} />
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
            disabled={rendering || !activeCues.length}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#D5FF40] px-3 py-2 text-[10.5px] font-black text-black transition hover:bg-[#c3ef35] disabled:opacity-40"
          >
            {rendering ? <Loader2 size={12} className="animate-spin" /> : <Volume2 size={12} />}
            {rendering ? "Rendering sound track…" : soundEffectsTrack?.url ? "Re-render full SFX track" : "Generate full SFX track"}
          </button>
          {error && <p className="mt-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1 text-[9.5px] text-red-300">{error}</p>}
          {soundEffectsTrack?.url && (
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-[#282D3D] bg-[#0A0B0E] px-2.5 py-1.5">
              <span className="shrink-0 font-mono text-[7.5px] font-bold uppercase tracking-wider text-[#00FF87]">
                SFX track{soundEffectsTrack.count ? ` · ${soundEffectsTrack.count} cues` : ""} · plays in sync in preview
              </span>
              <audio controls src={soundEffectsTrack.url} className="h-7 min-w-0 flex-1" />
              <a href={soundEffectsTrack.url} download="zeroedits-sound-effects.wav" title="Download SFX track" className="shrink-0 text-[#949EBA] hover:text-[#D5FF40]">
                <Download size={13} />
              </a>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
