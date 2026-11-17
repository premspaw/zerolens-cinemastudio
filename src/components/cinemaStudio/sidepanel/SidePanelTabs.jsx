import React from 'react';
import { Sparkles, Info, Film, X } from 'lucide-react';
import { cn } from '../../../lib/utils';

export function SidePanelTabs({
  showDocs,
  setShowDocs,
  onClose,
  panelTab,
  setPanelTab,
  setActiveTab,
  setActiveEngine,
  multiRefEngine,
  seedanceSubModel,
  resolution,
  setResolution,
  duration,
  setDuration,
  transitionSubTab,
  setRemixEngine,
  motionEngine
}) {
  return (
    <>
      {/* 1. Header with ZeroLens Aesthetic */}
      <div className="hidden md:flex px-3.5 py-2.5 sm:px-5 sm:py-3.5 border-b border-white/[0.07] items-center justify-between shrink-0 bg-white/[0.02]">
        <div className="flex items-center gap-2 min-w-0">
          <div className="size-7 sm:size-8 rounded-xl bg-[#c8f135]/15 border border-[#c8f135]/30 flex items-center justify-center shrink-0">
            <Sparkles className="size-3.5 text-[#c8f135]" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-black text-neutral-100 tracking-tight uppercase flex items-center gap-1.5 truncate">
              <span className="truncate">Studio Generator</span>
              <span className="text-[8px] sm:text-[8.5px] font-mono font-extrabold px-1.5 py-0.2 rounded bg-[#c8f135]/10 text-[#c8f135] border border-[#c8f135]/20 shrink-0">
                PRO
              </span>
            </h2>
            <p className="text-[8.5px] sm:text-[9.5px] font-semibold text-neutral-400 uppercase tracking-wider truncate">
              ZeroLens Cinema Engine v2.5
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowDocs(!showDocs)}
            aria-label="Engine Docs"
            className={cn(
              "p-1.5 sm:p-2 rounded-xl text-neutral-400 hover:text-neutral-100 transition-colors border border-transparent hover:border-white/10 hover:bg-white/[0.05] cursor-pointer focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none",
              showDocs && "bg-white/[0.08] text-[#c8f135] border-white/15"
            )}
            title="Omni 1.2 Docs"
          >
            <Info size={15} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="md:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/15 text-[#c8f135] text-[11px] font-bold uppercase tracking-wider border border-white/15 cursor-pointer transition-colors active:scale-95 min-h-[34px]"
            title="View Gallery"
          >
            <Film size={13} />
            <span>Gallery</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Panel"
            className="hidden md:flex p-1.5 sm:p-2 rounded-xl text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.08] transition-colors border border-transparent hover:border-white/10 cursor-pointer focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
            title="Close Panel"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* 2. ZeroLens Mode Switcher Tabs */}
      <div className="px-2.5 sm:px-4 py-2 border-b border-white/[0.07] bg-neutral-950/60 shrink-0">
        <div className="flex items-center gap-1.5 p-1 bg-neutral-950/80 rounded-2xl border border-white/[0.07] overflow-x-auto no-scrollbar scroll-smooth">
          {/* 1. Multi-Ref */}
          <button
            type="button"
            onClick={() => {
              setPanelTab('omni-multi');
              setActiveTab('video');
              setActiveEngine(multiRefEngine || 'vortex-3.0');
            }}
            className={cn(
              "flex-1 min-w-fit py-1.5 px-3 rounded-xl text-[11px] sm:text-xs font-bold transition-colors text-center select-none cursor-pointer whitespace-nowrap shrink-0",
              panelTab === 'omni-multi'
                ? "bg-[#c8f135]/15 text-[#c8f135] border border-[#c8f135]/40 font-black"
                : "text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.04]"
            )}
          >
            Multi-Ref
          </button>

          {/* 2. Seedance */}
          <button
            type="button"
            onClick={() => {
              setPanelTab('seedance');
              setActiveTab('video');
              const targetEngine = (seedanceSubModel === 'seedace' || seedanceSubModel === 'seedance-mini') ? seedanceSubModel : 'seedance-fast';
              setActiveEngine(targetEngine);
              if (targetEngine !== 'seedace' && (resolution === '1080p' || resolution === '4k')) {
                setResolution('720p');
              }
            }}
            className={cn(
              "flex-1 min-w-fit py-1.5 px-3 rounded-xl text-[11px] sm:text-xs font-bold transition-colors text-center select-none cursor-pointer whitespace-nowrap shrink-0",
              panelTab === 'seedance'
                ? "bg-[#c8f135]/15 text-[#c8f135] border border-[#c8f135]/40 font-black"
                : "text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.04]"
            )}
          >
            Seedance
          </button>

          {/* 3. Seedance 2.5 */}
          <button
            type="button"
            onClick={() => {
              setPanelTab('seedance-2.5');
              setActiveTab('video');
              setActiveEngine('seedance-2.5');
              if (duration < 5) setDuration(10);
              if (resolution === '4k') setResolution('1080p');
            }}
            className={cn(
              "flex-1 min-w-fit py-1.5 px-3 rounded-xl text-[11px] sm:text-xs font-bold transition-colors text-center select-none cursor-pointer whitespace-nowrap shrink-0",
              panelTab === 'seedance-2.5'
                ? "bg-[#c8f135]/15 text-[#c8f135] border border-[#c8f135]/40 font-black"
                : "text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.04]"
            )}
          >
            Seedance 2.5
          </button>

          {/* 4. Transition */}
          <button
            type="button"
            onClick={() => {
              setPanelTab('transition');
              setActiveTab('video');
              if (transitionSubTab === 'omni-keyframe') {
                setActiveEngine('gemini-omni-1.2-flash');
              } else {
                setActiveEngine('seedance-2.5');
                setDuration(5);
                if (resolution === '4k') setResolution('1080p');
              }
            }}
            className={cn(
              "flex-1 min-w-fit py-1.5 px-3 rounded-xl text-[11px] sm:text-xs font-bold transition-colors text-center select-none cursor-pointer whitespace-nowrap shrink-0",
              panelTab === 'transition'
                ? "bg-[#c8f135]/15 text-[#c8f135] border border-[#c8f135]/40 font-black"
                : "text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.04]"
            )}
          >
            Transition
          </button>

          {/* 5. Edit */}
          <button
            type="button"
            onClick={() => {
              setPanelTab('remix');
              setActiveTab('video');
              setRemixEngine('omni');
              setActiveEngine('gemini-omni-1.2-flash');
              if (resolution === '4k') setResolution('1080p');
            }}
            className={cn(
              "flex-1 min-w-fit py-1.5 px-3 rounded-xl text-[11px] sm:text-xs font-bold transition-colors text-center select-none cursor-pointer whitespace-nowrap shrink-0",
              panelTab === 'remix'
                ? "bg-[#c8f135]/15 text-[#c8f135] border border-[#c8f135]/40 font-black"
                : "text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.04]"
            )}
          >
            Edit
          </button>

          {/* 6. Motion Control */}
          <button
            type="button"
            onClick={() => {
              setPanelTab('motion');
              setActiveTab('video');
              if (motionEngine === 'kling') {
                setActiveEngine('kling-motion');
              } else {
                setActiveEngine('omni-motion');
                setDuration(10);
              }
            }}
            className={cn(
              "flex-1 min-w-fit py-1.5 px-3 rounded-xl text-[11px] sm:text-xs font-bold transition-colors text-center select-none cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-1",
              panelTab === 'motion'
                ? "bg-[#c8f135]/15 text-[#c8f135] border border-[#c8f135]/40 font-black"
                : "text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.04]"
            )}
          >
            <span>Motion Control</span>
          </button>
        </div>
      </div>
    </>
  );
}

