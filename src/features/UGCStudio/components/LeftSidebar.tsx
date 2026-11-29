import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useUGC } from '../context/UGCContext';
import { cn } from '../../../lib/utils';
import { EditTabSidebar } from './leftsidebar/EditTabSidebar';
import { AvatarTabSidebar } from './leftsidebar/AvatarTabSidebar';
import { TalkingHeadTabSidebar } from './leftsidebar/TalkingHeadTabSidebar';
import { PodcastTabSidebar } from './leftsidebar/PodcastTabSidebar';
import { DefaultUgcSidebar } from './leftsidebar/DefaultUgcSidebar';
import { SidebarBottomBar } from './leftsidebar/SidebarBottomBar';
import { UGCChatDock } from './UGCChatDock';
import { UGCOnboardingGuide } from './UGCOnboardingGuide';

export default function LeftSidebar() {
  const { isSidebarOpen, setIsSidebarOpen, activeTab, onboardingStep } = useUGC();

  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => {
      const mobile = typeof window !== 'undefined' && window.innerWidth < 768;
      setIsMobile(prev => (prev !== mobile ? mobile : prev));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  if (activeTab === 'home-tour') return null;

  return (
    <div className="w-full md:w-auto relative flex shrink-0 h-full z-[45] font-sans">
      <motion.div
        animate={isMobile ? { opacity: 1 } : { width: isSidebarOpen ? 300 : 0, opacity: isSidebarOpen ? 1 : 0 }}
        transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
        className={cn(
          "h-full flex flex-col relative z-[45]",
          isMobile
            ? "w-full flex-1 min-h-0 overflow-hidden bg-[#080A0F]"
            : "w-auto overflow-hidden border-r border-white/[0.09] bg-gradient-to-b from-[#111520] to-[#0A0C12] shadow-[12px_0_36px_rgba(0,0,0,0.45)]"
        )}
        style={{ minWidth: 0, willChange: isMobile ? 'opacity' : 'width, opacity', transform: 'translateZ(0)' }}
      >
        <div className={cn(
          isMobile
            ? "flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar px-1.5 pt-1.5 pb-1.5 space-y-1.5"
            : "flex-1 overflow-y-auto custom-scrollbar p-3.5 space-y-3.5"
        )}>
          {activeTab === 'edit' ? (
            <EditTabSidebar />
          ) : activeTab === 'ai-avatar' ? (
            <AvatarTabSidebar />
          ) : activeTab === 'talking-head' ? (
            <TalkingHeadTabSidebar />
          ) : activeTab === 'podcast' ? (
            <PodcastTabSidebar />
          ) : (
            <DefaultUgcSidebar />
          )}

          {/* On mobile, Image Generator is rendered inside DefaultUgcSidebar above Reference Tools & Viral DNA; render here for the other tabs */}
          {isMobile && (activeTab === 'edit' || activeTab === 'ai-avatar' || activeTab === 'talking-head' || activeTab === 'podcast') && <SidebarBottomBar />}
        </div>

        {/* Desktop Bottom Controls Bar */}
        {!isMobile && <SidebarBottomBar />}

        {/* Mobile Chat/Script/Video Dock pinned flush above MobileNav (and above soft keyboard when typing) */}
        {isMobile && (
          <div className="shrink-0 bg-neutral-950">
            {(onboardingStep === 3 || onboardingStep === 4) && (
              <div className="px-1.5 pb-1.5 pt-1">
                <UGCOnboardingGuide inlineMobile />
              </div>
            )}
            <UGCChatDock />
          </div>
        )}
      </motion.div>

      {/* Drawer toggle button (Desktop only) */}
      {!isMobile && (
        <button
          type="button"
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          aria-label={isSidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          className={`hidden md:flex absolute top-1/2 -translate-y-1/2 -right-7 z-[70] w-7 h-14 items-center justify-center rounded-r-2xl transition-colors shadow-xl cursor-pointer select-none
            ${isSidebarOpen
              ? 'bg-neutral-900 border border-white/[0.1] text-neutral-300 hover:text-white hover:bg-neutral-800'
              : 'bg-[#c8f135] border border-[#e0f78a] text-neutral-950 hover:bg-[#d8f85d]'
            }`}
          title={isSidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
        >
          {isSidebarOpen ? (
            <ChevronLeft className="size-4 stroke-[2.5]" />
          ) : (
            <ChevronRight className="size-4 stroke-[2.5]" />
          )}
        </button>
      )}
    </div>
  );
}
