import React from "react";
import { Lock, Wand2, RefreshCw, ArrowUpRight } from "lucide-react";

interface StoryBankLockFooterProps {
  isScriptLocked: boolean;
  currentOptionTitle: string;
  handleRegenerateAngle: () => void;
  handleLockAndProceed: () => void;
}

export default function StoryBankLockFooter({
  isScriptLocked,
  currentOptionTitle,
  handleRegenerateAngle,
  handleLockAndProceed,
}: StoryBankLockFooterProps) {
  return (
    <div className="rounded-[18px] border border-[#2A2E3D] bg-[#14161D] p-3 sm:p-4 shadow-[0_4px_20px_rgba(0,0,0,0.5)] flex flex-col sm:flex-row gap-3 sm:items-center justify-between font-['Poppins',sans-serif]">
      <div className="flex items-center gap-2.5">
        <div
          className={`w-9 h-9 rounded-full grid place-items-center shrink-0 ${
            isScriptLocked
              ? "bg-[#D5FF40] text-[#0A0B0E]"
              : "bg-[#0C0C0E] border border-[#2A2E3D] text-[#D5FF40]"
          }`}
        >
          {isScriptLocked ? <Lock size={15} /> : <Wand2 size={15} />}
        </div>
        <div>
          <p className="text-[13px] font-bold text-white">
            {isScriptLocked ? "Script Locked & Ready ✓" : "Lock this Script & Go to Studio"}
          </p>
          <p className="text-[11px] text-[#C0C2B8]">
            Angle: <span className="font-semibold text-white">{currentOptionTitle}</span> • Ready to generate video in Studio
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <button data-zl-action="generate"
          type="button"
          onClick={handleRegenerateAngle}
          className="h-9 px-3.5 rounded-full border border-[#2A2E3D] bg-[#0C0C0E] hover:border-[#D5FF40] text-[#C0C2B8] hover:text-white text-[11px] mono font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
        >
          <RefreshCw size={12} /> Regenerate
        </button>

        <button
          type="button"
          onClick={handleLockAndProceed}
          className="h-9 px-5 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] border border-[#2A2E3D] text-[#0A0B0E] text-[12px] font-bold inline-flex items-center gap-2 transition cursor-pointer shadow-[0_4px_16px_rgba(213,255,64,0.4)] active:scale-95"
        >
          <Lock size={13} />
          <span>Lock Script &amp; Go to Studio</span>
          <ArrowUpRight size={13} className="opacity-70" />
        </button>
      </div>
    </div>
  );
}

