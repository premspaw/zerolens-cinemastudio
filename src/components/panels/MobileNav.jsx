import React, { useEffect, useRef } from 'react';
import {
  VideoCamera,
  Megaphone,
  UsersThree,
  GearSix,
  ArrowsClockwise,
  MagicWand,
  NotePencil,
  Palette,
  Image as ImageIcon,
  Microphone,
} from '@phosphor-icons/react';
import { cn } from '../../lib/utils';
import { motion } from 'framer-motion';

export function MobileNav({ activeTab, setActiveTab }) {
  const itemRefs = useRef({});
  const scrollTrackRef = useRef(null);
  const dragRef = useRef({ isDown: false, startX: 0, scrollLeft: 0, dragged: false });

  const mainNavItems = [
    { id: 'edits', label: 'EDITS', icon: NotePencil, color: 'text-[#E4491B]', glow: 'rgba(228,73,27,0.35)' },
    { id: 'ai', label: 'AI', icon: MagicWand, color: 'text-[#c8f135]', glow: 'rgba(200,241,53,0.35)' },
    { id: 'image', label: 'Image', icon: ImageIcon, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.35)' },
    { id: 'yourvoice', label: 'Voice', icon: Microphone, color: 'text-[#D5FF40]', glow: 'rgba(213,255,64,0.35)' },
    { id: 'templates', label: 'Templates', icon: Palette, color: 'text-[#c8f135]', glow: 'rgba(200,241,53,0.35)' },
    { id: 'remix', label: 'Remix', icon: ArrowsClockwise, color: 'text-[#D4FF00]', glow: 'rgba(212,255,0,0.35)' },
    { id: 'ugc', label: 'UGC', icon: UsersThree, color: 'text-amber-400', glow: 'rgba(251,191,36,0.15)' },
    { id: 'studio', label: 'Studio', icon: VideoCamera, color: 'text-violet-400', glow: 'rgba(167,139,250,0.25)' },
    { id: 'marketing', label: 'Marketing', icon: Megaphone, color: 'text-rose-400', glow: 'rgba(251,113,133,0.25)' },
    { id: 'settings', label: 'Settings', icon: GearSix, color: 'text-neutral-300', glow: 'rgba(163,163,163,0.2)' },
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
      className="md:hidden fixed bottom-0 inset-x-0 w-full z-[100] bg-black/90 backdrop-blur-2xl border-t border-white/10 py-1 pb-safe shadow-[0_-10px_35px_rgba(0,0,0,0.85)]"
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
              className="flex-1 shrink-0 min-w-[52px] flex flex-col items-center justify-center gap-0.5 px-1.5 py-1.5 transition-all duration-200 relative select-none cursor-pointer group"
            >
              <div
                className={cn(
                  'p-1 rounded-xl transition-all duration-200 relative',
                  isActive ? cn('bg-white/5', item.color) : 'text-white/75 group-hover:text-white'
                )}
                style={isActive ? { boxShadow: `0 0 20px ${item.glow}` } : {}}
              >
                <item.icon
                  weight="duotone"
                  className={cn(
                    'w-4.5 h-4.5 transition-transform duration-200',
                    isActive && 'scale-110'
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
                <motion.div
                  layoutId="mobileNavActiveDot"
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
