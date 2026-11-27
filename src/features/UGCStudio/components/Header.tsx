import React from 'react';
import { useUGC } from '../context/UGCContext';
import { Check, Loader2, Sparkles, X, Film, ArrowRight } from 'lucide-react';
import { hasFreeVideoAvailable } from '../../../utils/freeTierTracker';

export default function Header() {
  const {
    isMobile,
    mobileTab,
    setMobileTab,
    isAnalyzing,
    isGeneratingVideo,
    isGeneratingImage,
    isGeneratingMontageImg,
    thIsGeneratingImg,
    videoProgressMsg,
    imageProgressMsg,
    isGeneratingScript,
    currentUserId,
    isAdmin,
    isGlobalAdmin,
    userProfile,
    landingTrialStatus,
    setLandingTrialStatus,
  } = useUGC() as any;

  const isFreeVideo = !isAdmin && !isGlobalAdmin && hasFreeVideoAvailable(currentUserId, userProfile);
  const isGeneratingImgAny = Boolean(isGeneratingImage || isGeneratingMontageImg || thIsGeneratingImg);
  const isCreatingMedia = Boolean(isGeneratingVideo || isGeneratingImgAny);
  const hasSecondaryStatus = Boolean(landingTrialStatus || isFreeVideo || isAnalyzing || isGeneratingScript);
  const hasAnyStatus = Boolean(isCreatingMedia || hasSecondaryStatus);

  if (!hasAnyStatus) return null;

  return (
    <div className="flex flex-none flex-col border-b border-white/[0.08] z-20 bg-neutral-950/95 backdrop-blur-md shrink-0">
      {/* Mobile Prominent Creating Video / Image Banner */}
      {isMobile && isCreatingMedia && (
        <div className="px-3 py-2.5 bg-gradient-to-r from-[#1A240B] via-[#12180C] to-[#0D1017] border-b border-[#c8f135]/25">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="size-9 rounded-xl bg-[#c8f135]/15 border border-[#c8f135]/40 flex items-center justify-center shrink-0">
                <Loader2 className="size-4.5 animate-spin text-[#c8f135]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#E8FF8E] leading-tight truncate">
                  {isGeneratingVideo ? 'Creating Your Video...' : 'Creating Your Image...'}
                </p>
                <p className="text-[11px] text-neutral-300 truncate mt-0.5">
                  {isGeneratingVideo
                    ? (videoProgressMsg || 'Rendering in background — check gallery soon')
                    : (imageProgressMsg || 'Generating frame — check gallery soon')}
                </p>
              </div>
            </div>

            {mobileTab !== 'gallery' && (
              <button
                type="button"
                onClick={() => setMobileTab('gallery')}
                className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#c8f135] hover:bg-[#d8ff59] px-3 py-2 text-[11px] font-extrabold text-[#08090C] shadow-[0_3px_12px_rgba(200,241,53,0.3)] active:scale-95 transition cursor-pointer"
              >
                <Film className="size-3.5" />
                <span>Gallery</span>
                <ArrowRight className="size-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Compact Secondary Status Strip (Free sample / Scanning / Writing Script) */}
      {(isFreeVideo || isAnalyzing || isGeneratingScript || (!isMobile && isCreatingMedia)) && (
        <div className="py-1.5 px-3 md:px-4 flex items-center justify-between gap-2">
          {isFreeVideo && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-medium">
              1 Free Sample Video Active
            </span>
          )}

          {(isAnalyzing || isGeneratingScript || (!isMobile && isCreatingMedia)) && (
            <div className="flex items-center gap-2 ml-auto shrink-0">
              {isAnalyzing && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-900 border border-white/[0.08]">
                  <Loader2 className="size-3 animate-spin text-neutral-400" />
                  <span className="text-[11px] font-medium text-neutral-300">Scanning Assets</span>
                </div>
              )}
              {!isMobile && isGeneratingVideo && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#c8f135]/10 border border-[#c8f135]/25">
                  <Loader2 className="size-3 animate-spin text-[#c8f135]" />
                  <span className="text-[11px] font-medium text-[#c8f135] truncate max-w-[180px]">
                    {videoProgressMsg || 'Generating Video'}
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
      )}

      {/* Step-by-Step Guided Sample Video Pipeline Banner */}
      {landingTrialStatus && (
        <div className="px-3 py-2 md:px-4">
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
