import React from "react";
import { Maximize2, Minimize2, Loader2 } from "lucide-react";

interface CinematicStoryCanvasProps {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  aspectRatio: "9:16" | "16:9";
  frameWidth: number;
  frameHeight: number;
  frameLabel: string;
  isFullscreen: boolean;
  isExporting: boolean;
  exportProgress: number;
  onTogglePlay: () => void;
  onToggleFullscreen: () => void;
}

export const CinematicStoryCanvas: React.FC<CinematicStoryCanvasProps> = ({
  canvasRef,
  aspectRatio,
  frameWidth,
  frameHeight,
  frameLabel,
  isFullscreen,
  isExporting,
  exportProgress,
  onTogglePlay,
  onToggleFullscreen,
}) => {
  return (
    <div
      onClick={onTogglePlay}
      className="relative mx-auto aspect-[9/16] rounded-[24px] overflow-hidden shadow-[0_24px_50px_rgba(0,0,0,0.48)] border-2 border-[#2A2E3D] bg-[#0C0C0E] cursor-pointer group"
      style={{
        width: "min(100%, calc(var(--preview-video-max-h, calc(100dvh - 210px)) * 9 / 16))",
      }}
    >
      <div
        className={
          aspectRatio === "16:9"
            ? "absolute inset-x-0 top-1/2 -translate-y-1/2 aspect-video overflow-hidden"
            : "absolute inset-0"
        }
      >
        <canvas
          ref={canvasRef}
          width={frameWidth}
          height={frameHeight}
          className="w-full h-full object-cover"
        />
      </div>

      {/* Fullscreen button on hover only */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleFullscreen();
        }}
        aria-label="Toggle fullscreen"
        className="opacity-0 group-hover:opacity-100 transition-opacity absolute top-3 right-3 w-8 h-8 rounded-full bg-[#0C0C0E]/75 backdrop-blur-md border border-[#C0C2B8]/20 text-white grid place-items-center hover:bg-[#0C0C0E] hover:border-[#D5FF40]"
      >
        {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
      </button>

      {/* Exporting Overlay */}
      {isExporting && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-0 bg-[#0C0C0E]/90 backdrop-blur-md flex flex-col items-center justify-center gap-3 z-30 text-white p-6 text-center"
        >
          <Loader2 size={36} className="animate-spin text-[#D5FF40]" />
          <div className="font-bold text-[14px] text-white">
            Rendering {frameLabel} Cinematic Anime MP4...
          </div>
          <div className="w-48 h-1.5 rounded-full bg-[#1F222E] overflow-hidden">
            <div
              className="h-full bg-[#D5FF40] transition-all duration-200"
              style={{ width: `${exportProgress}%` }}
            />
          </div>
          <div className="mono text-[11px] text-[#C0C2B8]">
            {exportProgress}% • Syncing voiceover & anime scenes
          </div>
        </div>
      )}
    </div>
  );
};

