import React, { useState } from "react";
import { AudioLines, Play, Square } from "lucide-react";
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
 * the story of its scene. "Preview all" plays the same decisions instantly
 * in the browser so the creator can hear them while editing.
 */
export default function ScriptEditorSoundDesign({ activeDraft, cues, mutedIndexes }: ScriptEditorSoundDesignProps) {
  const [playingAll, setPlayingAll] = useState(false);
  const [stopPreview, setStopPreview] = useState<(() => void) | null>(null);

  const activeCues = cues.filter((c) => !mutedIndexes.has(c.beatIndex));
  const lastCue = cues[cues.length - 1];
  const totalSec = lastCue ? lastCue.startSec + (Number(activeDraft.beats[lastCue.beatIndex]?.durationSec) || 6) : 0;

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
        </div>
      </div>

      <p className="mt-2 text-[10.5px] leading-relaxed text-[#949EBA]">
        Each scene card below shows its sound: <span className="text-[#e1e1ed]">what plays, when it lands, and why the story asks for it</span>.
        Tap ▶ on a card to hear it, ↻ to swap it, or mute it.
      </p>
    </div>
  );
}
