"use client";

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useHomeTourState } from './hometour/hooks/useHomeTourState';
import { HomeTourLeftSidebar } from './hometour/components/HomeTourLeftSidebar';
import { HomeTourCenterContent } from './hometour/components/HomeTourCenterContent';
import {
  type RoomSlot,
  DEFAULT_ROOMS,
  buildRoomTourPrompt,
  buildRoomScript,
} from './hometour/homeTourConstants';

export default function HomeTourTab() {
  const state = useHomeTourState();
  const {
    isMobile,
    isSidebarOpen,
    setIsSidebarOpen,
    sidebarWidth,
  } = state;

  return (
    <div className="flex h-full bg-[#0C0C0E] text-white relative overflow-hidden font-sans">
      {/* Mobile backdrop overlay */}
      {isMobile && isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[40] md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* ── LEFT: Room Grid Sidebar ── */}
      <HomeTourLeftSidebar state={state} />

      {/* Drawer toggle button (Desktop only) */}
      <button
        type="button"
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        className={`absolute z-30 w-10 h-16 md:w-6 md:h-12 hidden md:flex items-center justify-center rounded-r-xl transition-all shadow-lg cursor-pointer
          ${isSidebarOpen
            ? 'bg-[#14161D] border border-[#D5FF40]/30 text-[#D5FF40]/70 hover:text-[#D5FF40] hover:border-[#D5FF40] hover:bg-[#D5FF40]/10 shadow-[0_0_8px_rgba(213,255,64,0.15)] hover:shadow-[0_0_12px_rgba(213,255,64,0.4)]'
            : 'bg-[#D5FF40] border border-[#D5FF40] text-black hover:bg-[#c2eb36] animate-pulse shadow-[0_0_14px_rgba(213,255,64,0.7)]'
          }`}
        style={{
          left: isSidebarOpen ? `${sidebarWidth}px` : '0px',
          top: '50%',
          transform: 'translateY(-50%)',
          transition: 'left 0.25s ease-in-out'
        }}
        title={isSidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
      >
        {isSidebarOpen ? (
          <ChevronLeft className="w-5 h-5 md:w-3 md:h-3" />
        ) : (
          <ChevronRight className="w-5 h-5 md:w-3 md:h-3" />
        )}
      </button>

      {/* ── CENTER COLUMN: Gallery Grid & Docked Walkthrough Panel ── */}
      <HomeTourCenterContent state={state} />
    </div>
  );
}

// Re-export constants and helpers for consumers
export type { RoomSlot };
export { DEFAULT_ROOMS, buildRoomTourPrompt, buildRoomScript };
