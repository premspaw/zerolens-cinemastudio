import React from "react";
import { Sparkles, Minus, Plus, RotateCcw } from "lucide-react";

interface TalkingHeadCutoutHeaderProps {
  isCutoutTemplate: boolean;
  layoutMode: string;
  isCustomCutoutPos: boolean;
  setIsCustomCutoutPos: (val: boolean) => void;
  cutoutSide: string;
  setCutoutSide: (side: "left" | "right") => void;
  cutoutScale: number;
  setCutoutScale: React.Dispatch<React.SetStateAction<number>>;
}

export default function TalkingHeadCutoutHeader({
  isCutoutTemplate,
  layoutMode,
  isCustomCutoutPos,
  setIsCustomCutoutPos,
  cutoutSide,
  setCutoutSide,
  cutoutScale,
  setCutoutScale,
}: TalkingHeadCutoutHeaderProps) {
  if (!isCutoutTemplate || layoutMode !== "cutout_reel") return null;

  return (
    <div className="w-full bg-[#14161D] border border-[#2A2E3D] rounded-2xl px-2.5 py-1.5 flex items-center justify-between gap-2 shadow-lg animate-fade-in text-white font-['Poppins',sans-serif]">
      <div className="flex items-center gap-1.5">
        <span className="mono text-[9px] font-extrabold text-[#D5FF40] uppercase tracking-wider flex items-center gap-1">
          <Sparkles size={11} className="text-[#D5FF40]" />
          Cutout:
        </span>
        <div className="inline-flex items-center gap-0.5 bg-[#0C0C0E] p-0.5 rounded-lg border border-[#2A2E3D]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsCustomCutoutPos(false);
              setCutoutSide("left");
            }}
            className={`px-2 py-0.5 rounded-md text-[9px] font-bold transition cursor-pointer flex items-center gap-1 ${
              !isCustomCutoutPos && cutoutSide === "left"
                ? "bg-[#D5FF40] text-[#0A0B0E] font-extrabold shadow-sm"
                : "text-[#C0C2B8] hover:text-white"
            }`}
            title="Place character in bottom-left corner"
          >
            <span>Left Corner</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsCustomCutoutPos(false);
              setCutoutSide("right");
            }}
            className={`px-2 py-0.5 rounded-md text-[9px] font-bold transition cursor-pointer flex items-center gap-1 ${
              !isCustomCutoutPos && cutoutSide === "right"
                ? "bg-[#D5FF40] text-[#0A0B0E] font-extrabold shadow-sm"
                : "text-[#C0C2B8] hover:text-white"
            }`}
            title="Place character in bottom-right corner"
          >
            <span>Right Corner</span>
          </button>
        </div>
      </div>

      {/* Size Controls (+25% bigger default base) */}
      <div className="flex items-center gap-1.5">
        <span className="mono text-[8px] font-bold text-[#C0C2B8] uppercase">Scale:</span>
        <div className="inline-flex items-center gap-0.5 bg-[#0C0C0E] p-0.5 rounded-lg border border-[#2A2E3D]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setCutoutScale((s) => Math.max(0.7, Number((s - 0.1).toFixed(2))));
            }}
            className="w-5 h-5 rounded flex items-center justify-center hover:bg-[#14161D] text-[#C0C2B8] hover:text-white cursor-pointer"
            title="Make cutout smaller"
          >
            <Minus size={10} />
          </button>
          <span className="mono text-[9px] font-extrabold text-[#D5FF40] px-1 min-w-[34px] text-center">
            {(cutoutScale * 1.25).toFixed(2).replace(/\.?0+$/, "")}x
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setCutoutScale((s) => Math.min(1.6, Number((s + 0.1).toFixed(2))));
            }}
            className="w-5 h-5 rounded flex items-center justify-center hover:bg-[#14161D] text-[#C0C2B8] hover:text-white cursor-pointer"
            title="Make cutout bigger"
          >
            <Plus size={10} />
          </button>
        </div>

        {isCustomCutoutPos && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsCustomCutoutPos(false);
              setCutoutSide("left");
            }}
            className="px-1.5 py-0.5 rounded bg-[#0C0C0E] border border-[#2A2E3D] hover:border-[#D5FF40] text-[#C0C2B8] hover:text-white text-[8px] font-bold flex items-center gap-1 cursor-pointer transition"
            title="Reset cutout position to bottom-left corner"
          >
            <RotateCcw size={9} />
            <span>Reset</span>
          </button>
        )}
      </div>
    </div>
  );
}

