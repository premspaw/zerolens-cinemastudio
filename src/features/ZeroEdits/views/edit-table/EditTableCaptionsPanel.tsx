"use client";

import React from "react";
import { Loader2, Scissors } from "lucide-react";
import { cn } from "../../../../lib/utils";
import { CAPTION_STYLES } from "../../lib/captions/styles";
import type { CaptionStyleId, EditedCaptionWord } from "./editTableTypes";

const CAPTION_PRESET_LIST = Object.values(CAPTION_STYLES);

interface EditTableCaptionsPanelProps {
  hasMedia: boolean;
  captionsEnabled: boolean;
  onToggleCaptions: () => void;
  captionStyle: CaptionStyleId;
  onChangeCaptionStyle: (style: CaptionStyleId) => void;
  captionSizeScale: number;
  onChangeCaptionSizeScale: (scale: number) => void;
  captionYPercent: number;
  onChangeCaptionYPercent: (yPercent: number) => void;
  burnSubtitlesOnExport: boolean;
  onToggleBurnSubtitles: () => void;
  editedWords: EditedCaptionWord[];
  playheadSec: number;
  onSeekTo: (editSec: number) => void;
  onPinpointCutRange: (startEditSec: number, endEditSec: number, reason: string) => void;
  onSyncAudioCaptions: () => void;
  audioSyncComplete: boolean;
  isSyncingAudio: boolean;
  audioSyncStatus: string;
}

export default function EditTableCaptionsPanel({
  hasMedia,
  captionsEnabled,
  onToggleCaptions,
  captionStyle,
  onChangeCaptionStyle,
  captionSizeScale,
  onChangeCaptionSizeScale,
  captionYPercent,
  onChangeCaptionYPercent,
  burnSubtitlesOnExport,
  onToggleBurnSubtitles,
  editedWords,
  playheadSec,
  onSeekTo,
  onPinpointCutRange,
  onSyncAudioCaptions,
  audioSyncComplete,
  isSyncingAudio,
  audioSyncStatus,
}: EditTableCaptionsPanelProps) {
  const [wordSelStartIdx, setWordSelStartIdx] = React.useState<number | null>(null);
  const [wordSelEndIdx, setWordSelEndIdx] = React.useState<number | null>(null);

  const selectedWordsRange = React.useMemo(() => {
    if (wordSelStartIdx === null || wordSelEndIdx === null) return null;
    const lo = Math.min(wordSelStartIdx, wordSelEndIdx);
    const hi = Math.max(wordSelStartIdx, wordSelEndIdx);
    const a = editedWords[lo];
    const b = editedWords[hi];
    if (!a || !b) return null;
    return { start: a.editStart, end: b.editEnd };
  }, [wordSelStartIdx, wordSelEndIdx, editedWords]);

  return (
    <>
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-extrabold text-white">Caption Studio</span>
        <div className="flex items-center gap-1">
          {hasMedia && (
            <button
              type="button"
              onClick={onSyncAudioCaptions}
              disabled={isSyncingAudio}
              title="Transcribe speech and align captions only when requested"
              className="inline-flex items-center gap-1 rounded-lg border border-[#D5FF40]/40 bg-[#D5FF40]/10 px-2 py-1 text-[9px] font-bold text-[#D5FF40] hover:bg-[#D5FF40]/20 disabled:opacity-50 cursor-pointer"
            >
              {isSyncingAudio && <Loader2 className="size-3 animate-spin" />}
              {isSyncingAudio ? "Syncing…" : audioSyncComplete ? "Re-sync" : "Sync Audio + Captions"}
            </button>
          )}
          <button
            type="button"
            onClick={onToggleCaptions}
            className={cn(
              "rounded-lg border px-2.5 py-0.5 text-[10.5px] font-bold cursor-pointer",
              captionsEnabled
                ? "border-[#00FF87]/50 bg-[#00FF87]/15 text-[#00FF87]"
                : "border-white/[0.1] bg-[#161A24] text-[#8E93A4]"
            )}
          >
            {captionsEnabled ? "Showing" : "Hidden"}
          </button>
        </div>
      </div>
      <p className="text-[9px] leading-snug text-[#8E93A4]" aria-live="polite">
        {isSyncingAudio ? audioSyncStatus || "Syncing speech and audio markers…" : audioSyncComplete ? "Audio and captions are synced. Choose Re-sync only if you want to run it again." : "Upload stays fast. Speech and audio are analyzed only when you press Sync Audio + Captions."}
      </p>

      <div className="grid grid-cols-2 gap-1.5">
        {CAPTION_PRESET_LIST.map((preset) => {
          const isSelected = captionStyle === preset.id;
          const accent = preset.colors.active[0] || "#FFE600";
          const isPill = preset.id === "pill";
          const isNeon = preset.id === "neon";
          const isEditorial = preset.id === "editorial";
          const isPinterest = preset.id === "pinterest";
          const isBeast = preset.id === "beast";
          const isHormozi = preset.id === "hormozi";
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChangeCaptionStyle(preset.id)}
              className={cn(
                "rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5",
                isSelected
                  ? "border-[#D5FF40] bg-[#D5FF40]/12 shadow-[0_0_0_1px_rgba(213,255,64,0.35)]"
                  : "border-white/[0.08] bg-[#12151F] hover:border-white/25"
              )}
            >
              <div className="w-full h-9 rounded-lg bg-[#090B11] border border-white/[0.06] flex items-center justify-center px-1.5 overflow-hidden">
                <span
                  className="truncate leading-none select-none"
                  style={{
                    fontFamily: preset.loadFont(),
                    fontWeight: preset.weight,
                    fontStyle: isEditorial ? "italic" : "normal",
                    textTransform: preset.uppercase ? "uppercase" : "none",
                    letterSpacing: `${Math.min(0.18, preset.letterSpacing)}em`,
                    fontSize:
                      isBeast || preset.id === "trailer"
                        ? "15px"
                        : preset.id === "clean" || preset.id === "whisper"
                        ? "10.5px"
                        : "13px",
                    color: preset.colors.text,
                    ...(isHormozi || isBeast
                      ? { WebkitTextStroke: "1px #000", paintOrder: "stroke fill", textShadow: "0 2px 0 #000" }
                      : {}),
                    ...(isNeon && preset.colors.glow
                      ? { textShadow: `0 0 8px ${preset.colors.glow[0]}, 0 0 14px ${preset.colors.glow[1]}` }
                      : {}),
                  }}
                >
                  {isBeast ? (
                    <span style={{ color: "#FFE600" }}>BOOM</span>
                  ) : isPill ? (
                    <>
                      <span>Say </span>
                      <span
                        style={{
                          background: accent,
                          color: "#FFFFFF",
                          padding: "1px 5px",
                          borderRadius: "5px",
                        }}
                      >
                        this
                      </span>
                    </>
                  ) : isPinterest ? (
                    <>
                      <span>soft </span>
                      <span style={{ fontStyle: "italic" }}>glow</span>
                    </>
                  ) : (
                    <>
                      <span>Say </span>
                      <span style={{ color: accent }}>this</span>
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between gap-1">
                <span
                  className={cn(
                    "text-[10.5px] font-bold truncate",
                    isSelected ? "text-[#D5FF40]" : "text-white"
                  )}
                >
                  {preset.label}
                </span>
                <span className="text-[9px] text-[#7E828E] shrink-0">
                  {preset.maxWords === 1 ? "1w" : `${preset.maxWords}w`}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-[#10131B] p-3 space-y-2.5">
        <div>
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="text-[#C0C2B8] font-medium">Text Size</span>
            <span className="mono tabular-nums text-white font-bold">
              {Math.round(captionSizeScale * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.35}
            max={1.5}
            step={0.05}
            value={captionSizeScale}
            onChange={(e) => onChangeCaptionSizeScale(Number(e.target.value))}
            className="w-full accent-[#D5FF40] cursor-pointer"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="text-[#C0C2B8] font-medium">Vertical Position</span>
            <span className="mono tabular-nums text-white font-bold">
              {captionYPercent}%
            </span>
          </div>
          <input
            type="range"
            min={22}
            max={86}
            step={2}
            value={captionYPercent}
            onChange={(e) => onChangeCaptionYPercent(Number(e.target.value))}
            className="w-full accent-[#D5FF40] cursor-pointer"
          />
        </div>

        <button
          type="button"
          onClick={onToggleBurnSubtitles}
          className={cn(
            "w-full py-1.5 rounded-xl border text-[11px] font-bold transition cursor-pointer",
            burnSubtitlesOnExport
              ? "border-[#D5FF40]/45 bg-[#D5FF40]/12 text-[#D5FF40]"
              : "border-white/[0.08] bg-[#161923] text-[#C0C2B8]"
          )}
        >
          {burnSubtitlesOnExport ? "Burn Captions on Export: On" : "Burn Captions on Export: Off"}
        </button>
      </div>

      <div className="pt-1 space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-white">Spoken Words</span>
          {selectedWordsRange && (
            <button
              type="button"
              onClick={() => {
                onPinpointCutRange(
                  selectedWordsRange.start,
                  selectedWordsRange.end,
                  "Trimmed Spoken Words"
                );
                setWordSelStartIdx(null);
                setWordSelEndIdx(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#FF3B5C] px-2 py-0.5 text-[10px] font-bold text-white cursor-pointer"
            >
              <Scissors className="size-2.5" />
              <span>Cut Words</span>
            </button>
          )}
        </div>

        {editedWords.length === 0 ? (
          <div className="rounded-xl border border-white/[0.07] bg-[#0B0D13] p-3 text-[11px] text-[#8E93A4]">
            {hasMedia
              ? audioSyncComplete
                ? "Sync finished, but no spoken words were found in this clip."
                : "This clip has not been synced yet. Press Sync Audio + Captions when you are ready."
              : "Upload a talking video to edit words and captions."}
          </div>
        ) : (
          <div className="rounded-xl border border-white/[0.07] bg-[#0B0D13] p-2 max-h-44 overflow-y-auto flex flex-wrap gap-1">
            {editedWords.map((w, idx) => {
              const isNow =
                playheadSec >= w.editStart - 0.08 && playheadSec <= w.editEnd + 0.12;
              const inSel =
                wordSelStartIdx !== null &&
                wordSelEndIdx !== null &&
                idx >= Math.min(wordSelStartIdx, wordSelEndIdx) &&
                idx <= Math.max(wordSelStartIdx, wordSelEndIdx);
              return (
                <button
                  key={`${w.word}-${idx}`}
                  type="button"
                  onClick={(e) => {
                    if (e.shiftKey && wordSelStartIdx !== null) {
                      setWordSelEndIdx(idx);
                    } else {
                      setWordSelStartIdx(idx);
                      setWordSelEndIdx(idx);
                      onSeekTo(w.editStart);
                    }
                  }}
                  className={cn(
                    "px-1.5 py-0.5 rounded text-[11px] transition cursor-pointer",
                    inSel
                      ? "bg-[#FF3B5C]/25 text-[#FF3B5C] border border-[#FF3B5C]/50 font-bold"
                      : isNow
                      ? "bg-[#D5FF40] text-[#0A0B0E] font-bold"
                      : "text-[#C0C2B8] hover:bg-white/[0.06] hover:text-white"
                  )}
                >
                  {w.word}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
