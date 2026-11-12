import React from 'react';
import { Check, Loader2 } from 'lucide-react';

interface SplitSceneFooterActionsProps {
  onApproveAndMakeVideo: () => void;
  isGeneratingVideo: boolean;
  videoProgressMsg: string;
  cost: string | number;
}

export default function SplitSceneFooterActions({
  onApproveAndMakeVideo,
  isGeneratingVideo,
  videoProgressMsg,
  cost,
}: SplitSceneFooterActionsProps) {
  return (
    <button
      type="button"
      onClick={onApproveAndMakeVideo}
      disabled={isGeneratingVideo}
      className={`flex-1 md:flex-none px-4 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all duration-300 cursor-pointer flex items-center justify-center gap-2 font-['Poppins',sans-serif] ${
        isGeneratingVideo
          ? 'bg-white/5 text-white/20 cursor-not-allowed border border-white/5'
          : 'bg-[#D5FF40]/10 border border-[#D5FF40]/40 text-[#D5FF40] hover:bg-[#D5FF40]/20 hover:border-[#D5FF40]/70 hover:shadow-[0_0_20px_rgba(213,255,64,0.15)] active:scale-[0.98]'
      }`}
    >
      {isGeneratingVideo ? (
        <>
          <Loader2 size={11} className="animate-spin text-white/50" />
          <span className="text-white/40 text-[8.5px]">{videoProgressMsg || 'Rendering…'}</span>
        </>
      ) : (
        <>
          <Check size={11} className="text-[#D5FF40]" />
          <span>Approve &amp; Make Video (⚡ {cost})</span>
        </>
      )}
    </button>
  );
}

