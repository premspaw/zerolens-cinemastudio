import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';

const TAB_SPRING = { type: 'spring', stiffness: 460, damping: 30, mass: 0.65 };

export function SidePanelTabs({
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
  remixEngine = 'omni',
  setRemixEngine,
  motionEngine,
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
      id: 'magi-2',
      label: 'MAGI-2',
      onClick: () => {
        setPanelTab('magi-2');
        setActiveTab('video');
        setActiveEngine('magi-2');
        setResolution('1080p');
        if (duration < 4 || duration > 30) setDuration(5);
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
        if (remixEngine === 'seedance-2.5') {
          setActiveEngine('seedance-2.5');
        } else {
          setRemixEngine('omni');
          setActiveEngine('gemini-omni-1.2-flash');
        }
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
    <div className={cn(
      "px-2.5 pt-3 pb-2.5 border-b border-white/[0.08] bg-neutral-950/95 shrink-0",
      isMobileKeyboardOpen && "hidden md:block"
    )}>
      <div className="p-1 rounded-2xl bg-[#090B10] border border-white/[0.09] shadow-[inset_0_2px_6px_rgba(0,0,0,0.75)]">
        <div className="flex items-center gap-1.5 w-full overflow-x-auto no-scrollbar scroll-smooth">
          {modeTabs.map((tab) => {
            const isActive = panelTab === tab.id;
            return (
              <motion.button
                key={tab.id}
                ref={(el) => { tabRefs.current[tab.id] = el; }}
                type="button"
                whileHover={{ y: -0.75 }}
                whileTap={{ y: 0.75, scale: 0.97 }}
                transition={TAB_SPRING}
                onClick={tab.onClick}
                className={cn(
                  "relative flex-1 min-w-fit py-1.5 px-2.5 rounded-xl text-[11px] font-bold tracking-tight transition-colors text-center select-none cursor-pointer whitespace-nowrap border",
                  isActive
                    ? "bg-gradient-to-b from-[#2A3318] via-[#1C2310] to-[#12170B] text-[#e6ff70] border-[#c8f135]/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_12px_rgba(200,241,53,0.16),0_2px_0_rgba(0,0,0,0.65)]"
                    : "bg-gradient-to-b from-[#1A1D27] to-[#11131B] text-neutral-300 hover:text-white border-white/[0.1] hover:border-white/[0.22] shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_2px_4px_rgba(0,0,0,0.45)]"
                )}
              >
                {tab.label}
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
