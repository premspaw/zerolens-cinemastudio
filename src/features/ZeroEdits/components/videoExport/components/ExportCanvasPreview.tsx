import React from "react";
import { Play } from "lucide-react";
import SparkLiveRunner from "@zeroedits/stages/SparkLiveRunner";

interface ExportCanvasPreviewProps {
  hasSparkCode: boolean;
  effectiveSparkCode: string;
  totalDuration: number;
  theme?: any;
  aspectRatio: "9:16" | "16:9";
  canvasRef: React.RefObject<HTMLCanvasElement>;
  isExporting: boolean;
  exportComplete: boolean;
  outputResolution: string;
}

export const ExportCanvasPreview: React.FC<ExportCanvasPreviewProps> = ({
  hasSparkCode,
  effectiveSparkCode,
  totalDuration,
  theme,
  aspectRatio,
  canvasRef,
  isExporting,
  exportComplete,
  outputResolution,
}) => {
  return (
    <div className="relative w-[144px] h-[256px] sm:w-[216px] sm:h-[384px] rounded-[20px] border border-white/10 shadow-[0_6px_24px_rgba(0,0,0,0.6)] overflow-hidden bg-[#0C0C0E] mb-3 sm:mb-5 shrink-0 font-['Poppins']">
      {hasSparkCode && (
        <div className="w-full h-full relative pointer-events-none">
          <SparkLiveRunner
            code={effectiveSparkCode}
            duration={totalDuration}
            theme={theme}
            previewCropRatio={aspectRatio}
            showControls={false}
          />
        </div>
      )}
      <div
        className={
          hasSparkCode
            ? "absolute inset-0 pointer-events-none opacity-0 -z-50"
            : aspectRatio === "16:9"
            ? "absolute inset-x-0 top-1/2 -translate-y-1/2 aspect-video overflow-hidden"
            : "w-full h-full"
        }
      >
        <canvas
          ref={canvasRef}
          width={aspectRatio === "16:9" ? 1920 : 1080}
          height={aspectRatio === "16:9" ? 1080 : 1920}
          className={
            aspectRatio === "16:9"
              ? "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[316.05%] h-[316.05%] max-w-none"
              : "w-full h-full object-cover"
          }
        />
      </div>
      {aspectRatio === "16:9" && <div className="absolute inset-x-0 top-[34.18%] bottom-[34.18%] border-y border-white/30 pointer-events-none" aria-hidden="true" />}
      {!isExporting && !exportComplete && (
        <div className="absolute inset-0 bg-black/40 hover:bg-black/30 transition backdrop-blur-[1px] flex flex-col items-center justify-center text-white text-center p-4">
          <div className="w-11 h-11 rounded-full bg-[#18181B]/80 backdrop-blur-md grid place-items-center mb-2 shadow-sm border border-white/10">
            <Play size={22} className="text-[#D5FF40] ml-0.5" fill="currentColor" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider drop-shadow-sm text-white">
            Ready to Download
          </span>
          <span className="text-[11px] text-[#C0C2B8] drop-shadow-sm mt-0.5">
            {outputResolution} • {totalDuration}s • 60fps
          </span>
        </div>
      )}
      {isExporting && (
        <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full border border-white/20 bg-black/90 text-white text-[9px] font-mono flex items-center gap-1.5 shadow-sm">
          <span className="w-2 h-2 rounded-full bg-[#D5FF40] animate-ping" />
          <span>REC 60FPS</span>
        </div>
      )}
    </div>
  );
};

