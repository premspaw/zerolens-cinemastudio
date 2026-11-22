import React, { useState } from "react";
import { AudioLines, Download, Loader2, Play, Square, Volume2 } from "lucide-react";
import { getApiUrl } from "../../../../../config/apiConfig";
import type { ScriptDraft } from "../types";
import {
  playSoundDesignSequence,
  type SceneSoundCue,
} from "../lib/sceneSoundDesign";

interface ScriptEditorSoundDesignProps {
  activeDraft: ScriptDraft;
  cues: SceneSoundCue[];
  mutedIndexes: Set<number>;
}

/**
 * Sound Design header for the Edit page: every cue below was decided from
 * the story of its scene. "Generate full track" renders the real mixed
 * SFX bed through POST /api/create-sound-effects (ElevenLabs SFX v3) using
 * these exact cues; "Preview all" plays the same decisions instantly in
 * the browser so the creator can hear them while editing.
 */
export default function ScriptEditorSoundDesign({ activeDraft, cues, mutedIndexes }: ScriptEditorSoundDesignProps) {
  const [trackUrl, setTrackUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState("");
  const [playingAll, setPlayingAll] = useState(false);
  const [stopPreview, setStopPreview] = useState<(() => void) | null>(null);

  const activeCues = cues.filter((c) => !mutedIndexes.has(c.beatIndex));
  const lastCue = cues[cues.length - 1];
  const totalSec = lastCue ? lastCue.startSec + (Number(activeDraft.beats[lastCue.beatIndex]?.durationSec) || 6) : 0;

  const generateFullTrack = async () => {
    setRendering(true);
    setError("");
    try {
      let elapsed = 0;
      const beats = activeDraft.beats.map((beat, i) => {
        const dur = Number(beat.durationSec) || 6;
        const start = elapsed;
        elapsed += dur;
        const cue = activeCues.find((c) => c.beatIndex === i);
        return {
          id: i + 1,
          start,
          end: elapsed,
          script: beat.spokenLine,
          visualDesc: beat.visualCutaway || "",
          sound: cue?.description || beat.soundEffect || "",
          sfxCues: cue
            ? [{ query: cue.label, category: cue.kind, reason: cue.reason, offsetSec: cue.offsetSec }]
            : [],
        };
      });
      const res = await fetch(getApiUrl("/api/create-sound-effects"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ duration: Math.max(1, elapsed), beats, format: "scriptRoom" }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || "Sound track render failed.");
      if (!json.data?.url) throw new Error("No sounds were needed for this story.");
      setTrackUrl(json.data.url);
    } catch (err: any) {
      setError(err?.message || "Could not render the sound track — use Preview all to hear the design instantly.");
    } finally {
      setRendering(false);
    }
  };

  const togglePreviewAll = () => {
    if (playingAll) {
      stopPreview?.();
      setPlayingAll(false);
      return;
    }
    const stop = playSoundDesignSequence(activeCues, activeDraft);
    setStopPreview(() => stop);
    setPlayingAll(true);
    window.setTimeout(() => setPlayingAll(false), Math.min(30_000, totalSec * 1000) + 600);
  };

  return (
    <div className="rounded-lg border border-[#00FF87]/35 bg-[#12141C] px-3.5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded bg-[#00FF87] text-[#0A0B0E]">
            <AudioLines size={14} />
          </span>
          <div>
            <p className="font-['Space_Grotesk',sans-serif] text-[12px] font-bold uppercase tracking-[0.06em] text-white">
              Sound Design · Generated From Your Story
            </p>
            <p className="font-mono text-[9px] text-[#949EBA]">
              {activeCues.length} CUES · ONLY WHERE THE SCENE DEMANDS A SOUND · QUIET UNDER THE VOICE — OTHER SCENES STAY SILENT
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={togglePreviewAll}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#00FF87]/50 bg-[#00FF87]/10 px-3 py-1.5 text-[10px] font-bold text-[#00FF87] transition hover:bg-[#00FF87] hover:text-black"
          >
            {playingAll ? <Square size={11} /> : <Play size={11} />}
            {playingAll ? "Stop" : "Preview all"}
          </button>
          <button
            type="button"
            onClick={generateFullTrack}
            disabled={rendering || !activeCues.length}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D5FF40] px-3 py-1.5 text-[10px] font-black text-black transition hover:bg-[#c3ef35] disabled:opacity-40"
          >
            {rendering ? <Loader2 size={11} className="animate-spin" /> : <Volume2 size={11} />}
            {rendering ? "Rendering…" : trackUrl ? "Re-render full track" : "Generate full SFX track"}
          </button>
        </div>
      </div>

      <p className="mt-2 text-[10.5px] leading-relaxed text-[#949EBA]">
        Each scene card below shows its sound: <span className="text-[#e1e1ed]">what plays, when it lands, and why the story asks for it</span>.
        Tap ▶ on a card to hear it, ↻ to swap it, or mute it — then generate the full track to use in Studio/export.
      </p>

      {error && <p className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[10px] text-red-300">{error}</p>}

      {trackUrl && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-[#282D3D] bg-[#0A0B0E] px-3 py-2">
          <span className="font-mono text-[8.5px] font-bold uppercase tracking-wider text-[#00FF87]">Full SFX track ready</span>
          <audio controls src={trackUrl} className="h-8 min-w-[220px] flex-1" />
          <a
            href={trackUrl}
            download="zeroedits-sound-effects.wav"
            className="inline-flex items-center gap-1 rounded-full border border-[#2E3446] px-2.5 py-1 text-[9.5px] font-bold text-[#e1e1ed] hover:border-[#D5FF40] hover:text-[#D5FF40]"
          >
            <Download size={11} /> Download
          </a>
        </div>
      )}
    </div>
  );
}
