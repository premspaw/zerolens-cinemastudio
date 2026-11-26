import React from 'react';
import { useUGC } from '../context/UGCContext';
import { Check, Loader2, Sparkles, X } from 'lucide-react';
import { hasFreeVideoAvailable } from '../../../utils/freeTierTracker';

export default function Header() {
  const {
    isAnalyzing,
    isGeneratingVideo,
    videoProgressMsg,
    isGeneratingScript,
    currentUserId,
    isAdmin,
    isGlobalAdmin,
    userProfile,
    landingTrialStatus,
    setLandingTrialStatus,
  } = useUGC() as any;

  const isFreeVideo = !isAdmin && !isGlobalAdmin && hasFreeVideoAvailable(currentUserId, userProfile);
  const hasMobileStatus = Boolean(
    landingTrialStatus || isFreeVideo || isAnalyzing || isGeneratingVideo || isGeneratingScript
  );

  return (
    <div
      className={`${
        hasMobileStatus ? 'flex' : 'hidden md:flex'
      } flex-none flex-col border-b border-white/[0.07] z-20 bg-neutral-950/90 backdrop-blur-md shrink-0`}
    >
      <div className="py-2 px-3 md:px-4 flex items-center justify-between gap-2.5 md:gap-3">
        <div className="flex items-center gap-2 flex-shrink-0">
          <h1 className="hidden md:block text-sm font-semibold tracking-tight text-white whitespace-nowrap">
            UGC Studio
          </h1>
          {isFreeVideo && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-medium">
              1 Free Sample Video Active
            </span>
          )}
        </div>

        {/* Global Progress Indicators */}
        {(isAnalyzing || isGeneratingVideo || isGeneratingScript) && (
          <div className="flex items-center gap-2 ml-auto shrink-0">
            {isAnalyzing && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-900 border border-white/[0.08]">
                <Loader2 className="size-3 animate-spin text-neutral-400" />
                <span className="text-[11px] font-medium text-neutral-300">Scanning Assets</span>
              </div>
            )}
            {isGeneratingVideo && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#c8f135]/10 border border-[#c8f135]/25">
                <Loader2 className="size-3 animate-spin text-[#c8f135]" />
                <span className="text-[11px] font-medium text-[#c8f135] truncate max-w-[180px]">
                  {videoProgressMsg || 'Generating'}
                </span>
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

      {/* Step-by-Step Guided Sample Video Pipeline Banner */}
      {landingTrialStatus && (
        <div className="px-3 pb-2 md:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c8f135]/35 bg-gradient-to-r from-[#18200D] via-[#121610] to-[#0E1117] px-3 py-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {landingTrialStatus.active ? (
                <Loader2 className="size-3.5 shrink-0 animate-spin text-[#c8f135]" />
              ) : (
                <Sparkles className="size-3.5 shrink-0 text-[#c8f135]" />
              )}
              <span className="font-semibold text-[#e6ff8a] truncate">
                {landingTrialStatus.message}
              </span>
            </div>

            <div className="flex items-center gap-1.5 ml-auto">
              {[
                { n: 1, label: '1. Scan' },
                { n: 2, label: '2. Script' },
                { n: 3, label: '3. Free Video' },
              ].map((item) => {
                const done = landingTrialStatus.step > item.n;
                const current = landingTrialStatus.step === item.n;
                return (
                  <span
                    key={item.n}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      done
                        ? 'bg-[#c8f135]/20 text-[#c8f135] border border-[#c8f135]/35'
                        : current
                          ? 'bg-[#c8f135] text-black'
                          : 'bg-white/[0.05] text-neutral-400 border border-white/[0.08]'
                    }`}
                  >
                    {done && <Check className="size-2.5" />}
                    <span>{item.label}</span>
                  </span>
                );
              })}
              {!landingTrialStatus.active && (
                <button
                  type="button"
                  onClick={() => setLandingTrialStatus?.(null)}
                  aria-label="Dismiss sample status"
                  className="ml-1 rounded-full p-0.5 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
