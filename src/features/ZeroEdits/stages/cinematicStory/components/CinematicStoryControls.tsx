import React from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Subtitles,
  Download,
  Loader2,
} from "lucide-react";

interface CinematicStoryControlsProps {
  currentTime: number;
  totalDuration: number;
  isPlaying: boolean;
  isMuted: boolean;
  showSubtitles: boolean;
  isExporting: boolean;
  exportProgress: number;
  onSeek: (val: number) => void;
  onTogglePlay: () => void;
  onReplay: () => void;
  onToggleMute: () => void;
  onToggleSubtitles: () => void;
  onExportMP4: () => void;
}

export const CinematicStoryControls: React.FC<CinematicStoryControlsProps> = ({
  currentTime,
  totalDuration,
  isPlaying,
  isMuted,
  showSubtitles,
  isExporting,
  exportProgress,
  onSeek,
  onTogglePlay,
  onReplay,
  onToggleMute,
  onToggleSubtitles,
  onExportMP4,
}) => {
  return (
    <div className="w-full mt-2.5 px-3 py-2 rounded-2xl bg-[#0C0C0E]/95 border border-[#2A2E3D]/80 shadow-lg flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <input
          type="range"
          min={0}
          max={totalDuration}
          step={0.05}
          value={currentTime}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="Seek story timeline"
          className="flex-1 h-1.5 accent-[#D5FF40] cursor-pointer"
        />
        <span className="mono text-[10px] text-[#C0C2B8] font-semibold tabular-nums shrink-0">
          {currentTime.toFixed(1)}s / {totalDuration.toFixed(1)}s
        </span>
      </div>

      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          <button data-zl-action="play"
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="w-8 h-8 rounded-full bg-[#1C1F2B] text-white flex items-center justify-center hover:bg-[#D5FF40] hover:text-[#0C0C0E] hover:scale-105 active:scale-95 transition"
          >
            {isPlaying ? <Pause size={13} /> : <Play size={13} className="ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={onReplay}
            aria-label="Replay"
            title="Replay from start"
            className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-[#C0C2B8] hover:text-white transition"
          >
            <RotateCcw size={13} />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label="Toggle mute"
            title={isMuted ? "Unmute voiceover" : "Mute voiceover"}
            className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-[#C0C2B8] hover:text-white transition"
          >
            {isMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>

          <button
            type="button"
            onClick={onToggleSubtitles}
            title={showSubtitles ? "Hide film subtitles" : "Show film subtitles"}
            className={`px-2 py-1 rounded-full mono text-[9.5px] font-bold flex items-center gap-1 transition ${
              showSubtitles
                ? "bg-[#D5FF40] text-[#0C0C0E]"
                : "bg-white/10 text-[#C0C2B8] hover:text-white"
            }`}
          >
            <Subtitles size={11} />
            <span>CC</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onExportMP4}
          disabled={isExporting}
          className="px-3 py-1.5 rounded-full bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-bold text-[11px] flex items-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer disabled:opacity-50"
        >
          {isExporting ? (
            <Loader2 size={12} className="animate-spin text-[#0C0C0E]" />
          ) : (
            <Download size={12} />
          )}
          <span>{isExporting ? `${exportProgress}%` : "Download MP4"}</span>
        </button>
      </div>
    </div>
  );
};

