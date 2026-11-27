import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Film, Globe, Package, Sparkles, User, X } from 'lucide-react';
import { useUGC } from '../context/UGCContext';

const STEP_META: Record<
  1 | 2 | 3 | 4,
  {
    badge: string;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    nextLabel: string;
  }
> = {
  1: {
    badge: 'Step 1 of 4',
    title: 'Add a Person',
    desc: 'Upload a selfie or creator photo from your gallery — or tap Next to let AI cast a creator.',
    icon: User,
    nextLabel: 'Next: Product',
  },
  2: {
    badge: 'Step 2 of 4',
    title: 'Add a Product',
    desc: 'Upload your product or subject photo. ZeroLens scans its details automatically.',
    icon: Package,
    nextLabel: 'Next: Script',
  },
  3: {
    badge: 'Step 3 of 4',
    title: 'Select Language & Write Script',
    desc: 'Pick your spoken language, then type your script or click Write Script.',
    icon: Globe,
    nextLabel: 'Next: Video',
  },
  4: {
    badge: 'Step 4 of 4',
    title: 'Generate Your Video',
    desc: 'Switch to Video or click Generate Video below to render your UGC reel.',
    icon: Film,
    nextLabel: 'Done',
  },
};

export function UGCOnboardingGuide({ inlineMobile = false }: { inlineMobile?: boolean }) {
  const {
    activeTab,
    isMobile,
    onboardingStep,
    setOnboardingStep,
    dismissOnboardingGuide,
    setChatTab,
    setIsChatCollapsed,
    setIsSidebarOpen,
    isGeneratingVideo,
    isGeneratingImage,
  } = useUGC();

  // Auto-finish smoothly once video or image generation starts
  React.useEffect(() => {
    if (onboardingStep && (isGeneratingVideo || isGeneratingImage)) {
      dismissOnboardingGuide();
    }
  }, [onboardingStep, isGeneratingVideo, isGeneratingImage, dismissOnboardingGuide]);

  if (!onboardingStep || activeTab !== 'ugc') return null;
  if (inlineMobile && !isMobile) return null;
  if (!inlineMobile && isMobile) return null;

  const meta = STEP_META[onboardingStep];
  const Icon = meta.icon;

  const handleNext = () => {
    if (onboardingStep === 1) {
      setIsSidebarOpen(true);
      setOnboardingStep(2);
    } else if (onboardingStep === 2) {
      setChatTab('script');
      setIsChatCollapsed(false);
      setOnboardingStep(3);
    } else if (onboardingStep === 3) {
      setChatTab('video');
      setIsChatCollapsed(false);
      setOnboardingStep(4);
    } else {
      setChatTab('video');
      setIsChatCollapsed(false);
      dismissOnboardingGuide();
    }
  };

  const handleDirectToVideo = () => {
    setChatTab('video');
    setIsChatCollapsed(false);
    setOnboardingStep(4);
  };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={`ugc-guide-step-${onboardingStep}`}
        initial={{ opacity: 0, y: inlineMobile ? -6 : 8, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: inlineMobile ? -4 : 6, scale: 0.985 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className={
          inlineMobile
            ? 'w-full rounded-xl border border-[#c8f135]/40 bg-gradient-to-r from-[#141A0F]/95 via-[#10141D]/95 to-[#0C0F16]/95 px-3 py-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.65),0_0_20px_rgba(200,241,53,0.12)] backdrop-blur-xl'
            : `pointer-events-auto absolute z-40 w-[min(calc(100%-2rem),26.5rem)] rounded-2xl border border-[#c8f135]/40 bg-gradient-to-b from-[#151B12]/95 via-[#10141E]/95 to-[#0B0E15]/95 p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.78),0_0_26px_rgba(200,241,53,0.14)] backdrop-blur-xl ${
                onboardingStep <= 2 ? 'top-14 left-4' : 'top-14 left-1/2 -translate-x-1/2'
              }`
        }
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-xl border border-[#c8f135]/35 bg-[#c8f135]/15 text-[#c8f135]">
              <Icon className="size-3.5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#c8f135]">
                  {meta.badge}
                </span>
                <div className="flex items-center gap-1" aria-hidden="true">
                  {([1, 2, 3, 4] as const).map((stepNum) => (
                    <button
                      key={stepNum}
                      type="button"
                      onClick={() => {
                        if (stepNum <= 2) setIsSidebarOpen(true);
                        if (stepNum === 3) {
                          setChatTab('script');
                          setIsChatCollapsed(false);
                        }
                        if (stepNum === 4) {
                          setChatTab('video');
                          setIsChatCollapsed(false);
                        }
                        setOnboardingStep(stepNum);
                      }}
                      title={`Go to Step ${stepNum}`}
                      className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                        stepNum === onboardingStep
                          ? 'w-4 bg-[#c8f135]'
                          : stepNum < onboardingStep
                            ? 'w-1.5 bg-[#c8f135]/55'
                            : 'w-1.5 bg-white/20'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <h3 className="mt-0.5 text-xs sm:text-[13px] font-bold text-white leading-snug">
                {meta.title}
              </h3>
              <p className="mt-0.5 text-[11px] text-neutral-300 leading-relaxed">
                {meta.desc}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={dismissOnboardingGuide}
            aria-label="Skip studio guide"
            title="Skip guide"
            className="shrink-0 rounded-lg p-1 text-neutral-400 hover:bg-white/[0.06] hover:text-white transition-colors cursor-pointer"
          >
            <X className="size-3.5" />
          </button>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 pt-2 border-t border-white/[0.07]">
          {onboardingStep < 4 ? (
            <button
              type="button"
              onClick={handleDirectToVideo}
              className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-neutral-400 hover:text-[#c8f135] transition-colors cursor-pointer"
            >
              <Sparkles className="size-3 text-[#c8f135]/80" />
              <span>Direct to Generate Video</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#c8f135]/90">
              <Check className="size-3" />
              <span>All set to render</span>
            </span>
          )}

          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={dismissOnboardingGuide}
              className="px-2 py-1 rounded-lg text-[10.5px] font-medium text-neutral-400 hover:text-white transition-colors cursor-pointer"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1 rounded-lg bg-[#c8f135] hover:bg-[#d8f85d] px-2.5 py-1 text-[11px] font-bold text-neutral-950 transition-colors cursor-pointer"
            >
              <span>{meta.nextLabel}</span>
              <ArrowRight className="size-3" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

export default UGCOnboardingGuide;

