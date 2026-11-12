import React from "react";
import { Video, Minimize2, X } from "lucide-react";

interface ExportModalHeaderProps {
  outputResolution: string;
  renderedFps: number;
  isExporting: boolean;
  onMinimize: () => void;
  onClose: () => void;
}

export const ExportModalHeader: React.FC<ExportModalHeaderProps> = ({
  outputResolution,
  renderedFps,
  isExporting,
  onMinimize,
  onClose,
}) => {
  return (
    <div className="px-5 py-4 border-b border-white/10 bg-[#0C0C0E] flex items-center justify-between font-['Poppins']">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-xl border border-white/10 bg-[#D5FF40] grid place-items-center text-black shadow-md shadow-[#D5FF40]/20">
          <Video size={16} />
        </div>
        <div>
          <div className="text-[12px] font-bold tracking-wider text-white uppercase flex items-center gap-1.5">
            <span>EXPORT VIDEO REEL</span>
            <span className="px-1.5 py-0.2 rounded-full border border-[#D5FF40]/30 bg-[#D5FF40]/15 text-[#D5FF40] text-[9px] font-bold">
              {outputResolution} • {renderedFps}FPS
            </span>
          </div>
          <div className="text-[10px] text-[#C0C2B8] font-medium">
            Meta Hackathon Ready • Ready for Reels, Shorts & TikTok
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onMinimize}
          aria-label="Minimize export window"
          className="w-8 h-8 rounded-full bg-[#18181B] border border-white/10 text-[#C0C2B8] hover:text-white grid place-items-center hover:bg-white/10 transition"
        >
          <Minimize2 size={14} />
        </button>
        <button
          onClick={isExporting ? onMinimize : onClose}
          aria-label={isExporting ? "Minimize export window" : "Close export window"}
          className="w-8 h-8 rounded-full bg-[#18181B] border border-white/10 text-[#C0C2B8] hover:text-white grid place-items-center hover:bg-white/10 transition"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
};

