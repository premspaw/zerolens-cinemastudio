import React from 'react';
import { useUGC } from '../context/UGCContext';
import { Loader2 } from 'lucide-react';
import { hasFreeVideoAvailable } from '../../../utils/freeTierTracker';

export default function Header() {
  const {
    isAnalyzing,
    isGeneratingVideo,
    videoProgressMsg,
    isGeneratingScript,
    currentUserId,
    isAdmin,
    isGlobalAdmin
  } = useUGC();

  const isFreeVideo = !isAdmin && !isGlobalAdmin && hasFreeVideoAvailable(currentUserId);
  const hasMobileStatus = isFreeVideo || isAnalyzing || isGeneratingVideo || isGeneratingScript;

  return (
    <div className={`${hasMobileStatus ? 'flex' : 'hidden md:flex'} flex-none py-2 px-3 md:px-4 border-b border-white/[0.07] items-center justify-between gap-2.5 md:gap-3 z-20 bg-neutral-950/90 backdrop-blur-md shrink-0`}>
      <div className="flex items-center gap-2 flex-shrink-0">
        <h1 className="hidden md:block text-sm font-semibold tracking-tight text-white whitespace-nowrap">
          UGC Studio
        </h1>
        {isFreeVideo && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-medium">
            1 Free Video Active
          </span>
        )}
      </div>

      {/* Global Progress Indicators */}
      {(isAnalyzing || isGeneratingVideo || isGeneratingScript) && (
        <div className="flex items-center gap-2 ml-auto shrink-0">
          {isAnalyzing && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-900 border border-white/[0.08]">
              <Loader2 className="size-3 animate-spin text-neutral-400" />
              <span className="text-[11px] font-medium text-neutral-300">Scanning Product</span>
            </div>
          )}
          {isGeneratingVideo && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#c8f135]/10 border border-[#c8f135]/25">
              <Loader2 className="size-3 animate-spin text-[#c8f135]" />
              <span className="text-[11px] font-medium text-[#c8f135] truncate max-w-[180px]">{videoProgressMsg || 'Generating'}</span>
            </div>
          )}
          {isGeneratingScript && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-900 border border-white/[0.08]">
              <Loader2 className="size-3 animate-spin text-neutral-400" />
              <span className="text-[11px] font-medium text-neutral-300">Writing Script</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
