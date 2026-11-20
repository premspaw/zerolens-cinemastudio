import React, { useEffect, useRef } from 'react';
import { Sparkles, Info, X, Zap } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';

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
  motionEngine,
  userCredits = 0
}) {
  const isMobileKeyboardOpen = useAppStore(state => state.isMobileKeyboardOpen);
  const tabRefs = useRef({});

  useEffect(() => {
    const el = tabRefs.current[panelTab];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [panelTab]);

  const modeTabs = [
    {
      id: 'omni-multi',
      label: 'Multi-Ref',
      onClick: () => {
        setPanelTab('omni-multi');
        setActiveTab('video');
        setActiveEngine(multiRefEngine || 'vortex-3.0');
      },
    },
    {
      id: 'seedance',
      label: 'Seedance',
      onClick: () => {
        setPanelTab('seedance');
        setActiveTab('video');
        const targetEngine = (seedanceSubModel === 'seedace' || seedanceSubModel === 'seedance-mini') ? seedanceSubModel : 'seedance-fast';
        setActiveEngine(targetEngine);
        if (targetEngine !== 'seedace' && (resolution === '1080p' || resolution === '4k')) {
          setResolution('720p');
        }
      },
    },
    {
      id: 'seedance-2.5',
      label: 'Seedance 2.5',
      onClick: () => {
        setPanelTab('seedance-2.5');
        setActiveTab('video');
        setActiveEngine('seedance-2.5');
        if (duration < 5) setDuration(10);
        if (resolution === '4k') setResolution('1080p');
      },
    },
    {
      id: 'transition',
      label: 'Transition',
      onClick: () => {
        setPanelTab('transition');
        setActiveTab('video');
        if (transitionSubTab === 'omni-keyframe') {
          setActiveEngine('gemini-omni-1.2-flash');
        } else {
          setActiveEngine('seedance-2.5');
          setDuration(5);
          if (resolution === '4k') setResolution('1080p');
        }
      },
    },
    {
      id: 'remix',
      label: 'Edit',
      onClick: () => {
        setPanelTab('remix');
        setActiveTab('video');
        setRemixEngine('omni');
        setActiveEngine('gemini-omni-1.2-flash');
        if (resolution === '4k') setResolution('1080p');
      },
    },
    {
      id: 'motion',
      label: 'Motion Control',
      onClick: () => {
        setPanelTab('motion');
        setActiveTab('video');
        if (motionEngine === 'kling') {
          setActiveEngine('kling-motion');
        } else {
          setActiveEngine('omni-motion');
          setDuration(10);
        }
      },
    },
  ];

  return (
    <>
      {/* Desktop Header */}
      <div className="hidden md:flex h-12 px-3.5 border-b border-white/[0.08] items-center justify-between shrink-0 bg-neutral-950/90 backdrop-blur-md">
        <div className="flex items-center gap-2 min-w-0">
          <div className="size-7 rounded-lg bg-[#c8f135]/15 border border-[#c8f135]/30 flex items-center justify-center shrink-0">
            <Sparkles className="size-3.5 text-[#c8f135]" />
          </div>
          <h2 className="text-xs font-semibold text-neutral-100 tracking-tight truncate">
            Studio Generator
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-900 border border-white/[0.09] text-[#c8f135] text-[11px] font-mono font-semibold tabular-nums">
            <Zap className="size-3 fill-[#c8f135] text-[#c8f135]" />
            <span>{userCredits}</span>
          </div>
          <button
            type="button"
            onClick={() => setShowDocs(!showDocs)}
            aria-label="Engine Docs"
            className={cn(
              "p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 transition-colors border border-transparent hover:border-white/10 hover:bg-white/[0.05] cursor-pointer focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none",
              showDocs && "bg-white/[0.08] text-[#c8f135] border-white/15"
            )}
            title="Engine Info"
          >
            <Info size={14} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Panel"
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.08] transition-colors border border-transparent hover:border-white/10 cursor-pointer focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
            title="Close Panel"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Mode Switcher Tabs — Clearly Divided Distinct Pills (hidden on mobile while keypad is active) */}
      <div className={cn(
        "px-2 py-1.5 border-b border-white/[0.08] bg-neutral-950/95 shrink-0",
        isMobileKeyboardOpen && "hidden md:block"
      )}>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth">
          {modeTabs.map((tab) => {
            const isActive = panelTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => { tabRefs.current[tab.id] = el; }}
                type="button"
                onClick={tab.onClick}
                className={cn(
                  "py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition-colors text-center select-none cursor-pointer whitespace-nowrap shrink-0 border",
                  isActive
                    ? "bg-[#c8f135]/15 text-[#d9ff52] border-[#c8f135]/50 shadow-sm"
                    : "bg-neutral-900/90 text-neutral-400 hover:text-neutral-100 border-white/[0.08] hover:border-white/20"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
