import React from "react";
import { AudioLines, Clock, Eye, Mic, Play, RefreshCw, VolumeX } from "lucide-react";
import { Icon3DClapper } from "@zeroedits/components/SketchDirectorIcons";
import { CARD_COLOR_THEMES, type ScriptDraft, type ScriptLength } from "../types";
import type { SceneSoundCue } from "../lib/sceneSoundDesign";

interface ScriptEditorBeatsListProps {
  activeDraft: ScriptDraft;
  activeMemory: any;
  scriptLength: ScriptLength;
  scriptWordCount: number;
  soundCues?: SceneSoundCue[];
  mutedSoundIndexes?: Set<number>;
  onPlaySoundCue?: (cue: SceneSoundCue) => void;
  onSwapSoundCue?: (cue: SceneSoundCue) => void;
  onToggleSoundCue?: (cue: SceneSoundCue) => void;
}

function formatParametricSec(sec: number) {
  return `${sec.toFixed(1).padStart(4, "0")}s`;
}

export default function ScriptEditorBeatsList({
  activeDraft,
  activeMemory,
  scriptLength,
  scriptWordCount,
  soundCues = [],
  mutedSoundIndexes,
  onPlaySoundCue,
  onSwapSoundCue,
  onToggleSoundCue,
}: ScriptEditorBeatsListProps) {
  let runningSeconds = 0;

  return (
    <div className="space-y-3 font-['Geist',sans-serif]">
      {/* Storyboard Deck Header (Obsidian Kinetic Studio Level 2 Module) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/20 bg-[#1A1D28] px-3.5 py-2">
        <div className="flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded-lg border border-sky-400/30 bg-sky-500/15">
            <Icon3DClapper className="w-3.5 h-3.5" />
          </span>
          <div>
            <p className="font-['Space_Grotesk',sans-serif] text-[12px] font-bold uppercase tracking-[0.06em] text-[#FFFFFF]">
              Storyboard Blocks
            </p>
            <p className="font-mono text-[9px] text-[#949EBA]">
              {activeDraft.beats.length} SCENE BLOCKS · TARGET{" "}
              {activeDraft.targetDurationSec || scriptLength}S · {scriptWordCount} WORDS
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {["#D5FF40", "#00FF87", "#FF3B5C", "#FFFFFF", "#c5c9ae"].map((hex) => (
            <span
              key={hex}
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      </div>

      {/* Storyboard Scene Blocks */}
      <div className="space-y-2.5">
        {activeDraft.beats.map((beat, index) => {
          const theme = CARD_COLOR_THEMES[index % CARD_COLOR_THEMES.length]!;
          const dur = Number(beat.durationSec) || 6;
          const startSec = runningSeconds;
          const endSec = runningSeconds + dur;
          runningSeconds = endSec;

          return (
            <article
              key={`${activeMemory?.id || "beat"}-${index}`}
              style={{
                background: theme.surfaceTint,
                borderColor: theme.border,
              }}
              className="group relative overflow-hidden rounded-lg border p-4 transition hover:border-[#D5FF40]"
            >
              {/* Top & Left Phosphor Accent Lines */}
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
                style={{
                  background: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})`,
                }}
              />
              <div
                className="pointer-events-none absolute bottom-0 left-0 top-0 w-[3.5px]"
                style={{ backgroundColor: theme.primary }}
              />

              {/* Scene Block Header Row */}
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 pl-2">
                <div className="flex items-center gap-2">
                  <span
                    className="grid h-6 w-6 place-items-center rounded font-mono text-[10px] font-bold"
                    style={{
                      backgroundColor: theme.badgeBg,
                      color: theme.badgeText,
                    }}
                  >
                    #{String(index + 1).padStart(2, "0")}
                  </span>
                  <span
                    className="rounded-full px-2.5 py-0.5 font-['Space_Grotesk',sans-serif] text-[10.5px] font-bold uppercase tracking-[0.06em]"
                    style={{
                      backgroundColor: "#1A1D28",
                      color: theme.primary,
                      border: `1px solid ${theme.border}`,
                    }}
                  >
                    {beat.phase?.replace(/\s*\([^)]*\)/, "") || `SCENE ${index + 1}`}
                  </span>
                </div>

                {/* Duration / Timecode Pill per Obsidian Kinetic Studio spec */}
                <div className="flex items-center gap-1.5 rounded-full border border-[#282D3D] bg-[#12141C] py-0.5 pl-1 pr-2.5">
                  <span className="rounded-full bg-[#D5FF40] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0A0B0E]">
                    {dur}s
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-[#949EBA]">
                    <Clock size={10} className="text-[#00FF87]" />
                    <span>
                      {formatParametricSec(startSec)} - {formatParametricSec(endSec)}
                    </span>
                  </span>
                </div>
              </div>

              {/* Spoken Script Line */}
              <p className="pl-2 text-[15px] font-medium leading-[1.6] text-[#FFFFFF]">
                {beat.spokenLine}
              </p>

              {/* Sound Effect — generated from what this scene's story demands */}
              {(() => {
                const cue = soundCues.find((c) => c.beatIndex === index);
                if (!cue) return null;
                const muted = mutedSoundIndexes?.has(index);
                return (
                  <div className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 pl-2 ${muted ? "border-[#282D3D] bg-[#0A0B0E] opacity-50" : "border-[#00FF87]/35 bg-[#0A0B0E]"}`}>
                    <AudioLines size={13} className="mt-0.5 shrink-0 text-[#00FF87]" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-mono text-[8.5px] font-bold uppercase tracking-wider text-[#00FF87]">
                          Sound effect · @{formatParametricSec(cue.startSec + cue.offsetSec)}
                        </p>
                        <span className="rounded-full border border-[#282D3D] px-1.5 py-px font-mono text-[8px] uppercase text-[#949EBA]">
                          {cue.source === "scene-cue" ? "from script [SFX]" : cue.source === "arc" ? "story arc" : "story cause"}
                        </span>
                        <span className="font-mono text-[8px] text-[#949EBA]">{Math.round(cue.intensity * 100)}% under voice</span>
                      </div>
                      <p className="mt-0.5 text-[11.5px] font-semibold leading-snug text-white">
                        {muted ? "Muted — no sound in this scene" : cue.label}
                      </p>
                      {!muted && (
                        <p className="mt-0.5 text-[10.5px] italic leading-snug text-[#949EBA]">
                          Why here: {cue.reason}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button data-zl-action="play" type="button" title="Hear this sound" onClick={() => onPlaySoundCue?.(cue)} className="grid h-6 w-6 place-items-center rounded-full bg-[#00FF87] text-black transition hover:bg-[#D5FF40]">
                        <Play size={11} />
                      </button>
                      <button type="button" title="Swap for a different sound" onClick={() => onSwapSoundCue?.(cue)} className="grid h-6 w-6 place-items-center rounded-full border border-[#2E3446] text-[#e1e1ed] transition hover:border-[#D5FF40] hover:text-[#D5FF40]">
                        <RefreshCw size={11} />
                      </button>
                      <button type="button" title={muted ? "Unmute this scene's sound" : "Mute this scene's sound"} onClick={() => onToggleSoundCue?.(cue)} className="grid h-6 w-6 place-items-center rounded-full border border-[#2E3446] text-[#e1e1ed] transition hover:border-[#FF3B5C] hover:text-[#FF3B5C]">
                        <VolumeX size={11} />
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Visual Cutaway & Delivery Cue Inspector Blocks */}
              {(beat.visualCutaway || beat.deliveryCue) && (
                <div className="mt-3 grid grid-cols-1 gap-2 pl-2 sm:grid-cols-2">
                  {beat.visualCutaway && (
                    <div className="flex items-start gap-2 rounded-lg border border-[#282D3D] bg-[#0A0B0E] px-3 py-2">
                      <Eye
                        size={13}
                        className="mt-0.5 shrink-0 text-[#00FF87]"
                      />
                      <div className="min-w-0">
                        <p className="font-mono text-[8.5px] font-bold uppercase tracking-wider text-[#00FF87]">
                          VISUAL PROMPT / CUTAWAY
                        </p>
                        <p className="mt-0.5 text-[11px] leading-snug text-[#e1e1ed]">
                          {beat.visualCutaway}
                        </p>
                      </div>
                    </div>
                  )}
                  {beat.deliveryCue && (
                    <div className="flex items-start gap-2 rounded-lg border border-[#282D3D] bg-[#0A0B0E] px-3 py-2">
                      <Mic
                        size={13}
                        className="mt-0.5 shrink-0 text-[#D5FF40]"
                      />
                      <div className="min-w-0">
                        <p className="font-mono text-[8.5px] font-bold uppercase tracking-wider text-[#c5c9ae]">
                          AUDIO / VOICE CUE
                        </p>
                        <p className="mt-0.5 text-[11px] italic leading-snug text-[#949EBA]">
                          {beat.deliveryCue}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Memory Details & Story Direction Accordion */}
      <details className="rounded-lg border border-[#282D3D] bg-[#12141C] px-3.5 py-2.5">
        <summary className="cursor-pointer font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#949EBA] hover:text-[#D5FF40] transition">
          MEMORY TELEMETRY &amp; STORY DIRECTION
        </summary>
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="rounded-lg bg-[#1A1D28] border border-[#2E3446] p-2.5">
            <p className="font-mono text-[8px] font-bold uppercase tracking-wider text-[#00FF87]">
              DATE
            </p>
            <p className="mt-0.5 truncate font-mono text-[10px] text-[#FFFFFF] font-medium">
              {activeMemory?.date || "NOT SET"}
            </p>
          </div>
          <div className="rounded-lg bg-[#1A1D28] border border-[#2E3446] p-2.5">
            <p className="font-mono text-[8px] font-bold uppercase tracking-wider text-[#D5FF40]">
              TONE
            </p>
            <p className="mt-0.5 truncate font-mono text-[10px] uppercase text-[#FFFFFF] font-medium">
              {activeMemory?.emotionTone || "FROM MEMORY"}
            </p>
          </div>
          <div className="rounded-lg bg-[#1A1D28] border border-[#2E3446] p-2.5">
            <p className="font-mono text-[8px] font-bold uppercase tracking-wider text-[#c5c9ae]">
              DURATION / TOKENS
            </p>
            <p className="mt-0.5 truncate font-mono text-[10px] text-[#FFFFFF] font-medium">
              {activeDraft.targetDurationSec || scriptLength}S · {scriptWordCount} WORDS
            </p>
          </div>
        </div>
        {activeDraft.treatment && (
          <div className="mt-2.5 rounded-lg bg-[#1A1D28] border border-[#2E3446] p-2.5">
            <p className="font-mono text-[8px] font-bold uppercase tracking-wider text-[#D5FF40]">
              DIRECTOR TREATMENT
            </p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-[#e1e1ed]">
              {activeDraft.treatment}
            </p>
          </div>
        )}
      </details>

      {/* Loop Payoff */}
      {activeDraft.loopPayoff && (
        <div className="rounded-lg border border-[#00FF87]/40 bg-[#1A1D28] px-3.5 py-2.5 text-[10.5px] leading-relaxed text-[#FFFFFF]">
          <span className="font-mono font-bold uppercase tracking-wider text-[#00FF87]">
            LOOP PAYOFF:{" "}
          </span>
          <span>{activeDraft.loopPayoff}</span>
        </div>
      )}
    </div>
  );
}
