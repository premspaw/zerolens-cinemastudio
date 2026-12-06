import React, { useEffect, useRef } from 'react';
import {
  Icon3DEdits,
  Icon3DAI,
  Icon3DImage,
  Icon3DYourVoice,
  Icon3DTemplates,
  Icon3DRemix,
  Icon3DUGC,
  Icon3DAvatar,
  Icon3DStudio,
  Icon3DMarketing,
  Icon3DAdmin,
  Icon3DSettings,
  Icon3DRealEstate,
  Icon3DAssets,
  Icon3DMCP,
} from './Sidebar3DIcons';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store';

export function MobileNav({ activeTab, setActiveTab }) {
  const itemRefs = useRef({});
  const scrollTrackRef = useRef(null);
  const dragRef = useRef({ isDown: false, startX: 0, scrollLeft: 0, dragged: false });
  const userProfile = useAppStore((state) => state.userProfile);
  const storeIsAdmin = useAppStore((state) => state.isAdmin);
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.endsWith('.local'));
  const isAdmin = Boolean(
    storeIsAdmin ||
      userProfile?.role === 'admin' ||
      userProfile?.email === 'premspaw@gmail.com' ||
      isLocalhost
  );

  const mainNavItems = [
    { id: 'edits', label: 'EDITS', icon: Icon3DEdits, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.35)' },
    { id: 'ai', label: 'AI', icon: Icon3DAI, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.35)' },
    { id: 'image', label: 'Image', icon: Icon3DImage, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.35)' },
    { id: 'yourvoice', label: 'Voice', icon: Icon3DYourVoice, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.35)' },
    { id: 'templates', label: 'Templates', icon: Icon3DTemplates, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.35)' },
    { id: 'remix', label: 'Remix', icon: Icon3DRemix, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.35)' },
    { id: 'ugc', label: 'UGC', icon: Icon3DUGC, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.32)' },
    { id: 'avatar', label: 'Character', icon: Icon3DAvatar, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.32)' },
    { id: 'studio', label: 'Cinema', icon: Icon3DStudio, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.32)' },
    { id: 'real-estate-studio', label: 'Estate', icon: Icon3DRealEstate, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.32)' },
    { id: 'marketing', label: 'Market', icon: Icon3DMarketing, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.32)' },
    { id: 'assets', label: 'Assets', icon: Icon3DAssets, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.30)' },
    { id: 'mcp-connection', label: 'MCP', icon: Icon3DMCP, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.30)' },
    ...(isAdmin
      ? [{ id: 'admin', label: 'Admin', icon: Icon3DAdmin, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.38)' }]
      : []),
    { id: 'settings', label: 'Settings', icon: Icon3DSettings, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.28)' },
  ];

  useEffect(() => {
    const el = itemRefs.current[activeTab];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeTab]);

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 w-full z-[100] bg-[#08090C]/96 border-t border-white/10 py-1 pb-safe shadow-[0_-10px_35px_rgba(0,0,0,0.85)]"
    >
      <div
        ref={scrollTrackRef}
        onWheel={(e) => {
          if (!scrollTrackRef.current) return;
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            scrollTrackRef.current.scrollLeft += e.deltaY;
          }
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch' || !scrollTrackRef.current) return;
          dragRef.current = {
            isDown: true,
            startX: e.clientX,
            scrollLeft: scrollTrackRef.current.scrollLeft,
            dragged: false,
          };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.isDown || !scrollTrackRef.current) return;
          const dx = e.clientX - dragRef.current.startX;
          if (Math.abs(dx) > 5) {
            dragRef.current.dragged = true;
            scrollTrackRef.current.scrollLeft = dragRef.current.scrollLeft - dx;
          }
        }}
        onPointerUp={() => {
          dragRef.current.isDown = false;
          setTimeout(() => {
            dragRef.current.dragged = false;
          }, 60);
        }}
        onPointerLeave={() => {
          dragRef.current.isDown = false;
        }}
        style={{
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          WebkitOverflowScrolling: 'touch',
        }}
        className="flex w-full items-center overflow-x-auto no-scrollbar px-1.5 gap-0.5 scroll-smooth touch-pan-x relative"
      >
        {mainNavItems.map((item) => {
          const isActive = activeTab === item.id;
          const Icon3D = item.icon;
          return (
            <button
              key={item.id}
              ref={(el) => {
                itemRefs.current[item.id] = el;
              }}
              type="button"
              onClick={() => {
                if (dragRef.current.dragged) return;
                setActiveTab(item.id);
              }}
              className="flex-1 shrink-0 min-w-[54px] flex flex-col items-center justify-center gap-0.5 px-1.5 py-1.5 transition-all duration-200 relative select-none cursor-pointer group"
            >
              <div
                className={cn(
                  'p-1 rounded-xl transition-all duration-200 relative',
                  isActive ? cn('bg-white/[0.08] border border-white/15', item.color) : 'text-white/75 group-hover:text-white'
                )}
                style={isActive ? { boxShadow: `0 0 20px ${item.glow}` } : {}}
              >
                <Icon3D
                  active={isActive}
                  className={cn(
                    'w-[22px] h-[22px] transition-transform duration-200',
                    isActive ? 'scale-110' : 'group-hover:scale-105'
                  )}
                />
              </div>
              <span
                className={cn(
                  'text-[8.5px] font-black uppercase tracking-tight transition-all duration-200 whitespace-nowrap',
                  isActive ? 'text-white' : 'text-white/75 group-hover:text-white'
                )}
              >
                {item.label}
              </span>
              {isActive && (
                <div
                  className="absolute bottom-0 w-1 h-1 bg-[#D4FF00] rounded-full shadow-[0_0_8px_#D4FF00]"
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
