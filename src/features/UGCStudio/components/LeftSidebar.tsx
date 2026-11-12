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

export default function LeftSidebar() {
  const { isSidebarOpen, setIsSidebarOpen, activeTab } = useUGC();

  if (activeTab === 'home-tour') return null;

  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => {
      const mobile = typeof window !== 'undefined' && window.innerWidth < 768;
      setIsMobile(prev => (prev !== mobile ? mobile : prev));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="w-full md:w-auto relative flex shrink-0 h-full z-[45] font-sans">
      <motion.div
        animate={isMobile ? { opacity: 1 } : { width: isSidebarOpen ? 280 : 0, opacity: isSidebarOpen ? 1 : 0 }}
        transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
        className={cn(
          "h-full border-r border-white/[0.12] bg-[#0c1118] flex flex-col overflow-hidden relative z-[45]",
          isMobile ? "w-full" : "w-auto"
        )}
        style={{ minWidth: 0, willChange: isMobile ? 'opacity' : 'width, opacity', transform: 'translateZ(0)' }}
      >
        <div className={`flex-1 overflow-y-auto custom-scrollbar p-3.5 space-y-3.5 ${isMobile && activeTab === 'ugc' ? 'pb-32' : ''}`}>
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
        </div>

        {/* Bottom Controls Bar */}
        {!(isMobile && activeTab === 'ugc') && <SidebarBottomBar />}
      </motion.div>

      {/* Drawer toggle button (Desktop only) */}
      {!isMobile && (
        <button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className={`hidden md:flex absolute top-1/2 -translate-y-1/2 -right-7 z-[70] w-7 h-14 items-center justify-center rounded-r-2xl transition-all shadow-2xl cursor-pointer select-none
            ${isSidebarOpen
              ? 'bg-[#0c1118] border border-[#c8f135]/40 text-[#c8f135] hover:border-[#c8f135]/70 hover:bg-[#c8f135]/[0.08] shadow-[0_0_12px_rgba(200,241,53,0.16)]'
              : 'bg-[#c8f135] border border-[#e0f78a] text-[#07130F] hover:bg-[#c8f135] shadow-[0_0_20px_rgba(200,241,53,0.32)] scale-105 active:scale-95'
            }`}
          title={isSidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
        >
          {isSidebarOpen ? (
            <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
          ) : (
            <ChevronRight className="w-4 h-4 stroke-[2.5]" />
          )}
        </button>
      )}
    </div>
  );
}
