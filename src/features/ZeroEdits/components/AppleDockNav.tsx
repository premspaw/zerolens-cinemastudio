"use client";

import React, { useRef } from "react";
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  User,
  BookOpen,
  Scissors,
  Share2,
  Sparkles,
} from "lucide-react";

export type HeaderTab = "z" | "u" | "script" | "edit" | "ai" | "post";

export interface DockTabItem {
  id: HeaderTab;
  label: string;
  sublabel: string;
  badge?: string;
  icon: (isActive: boolean) => React.ReactNode;
  accent: string;
}

interface AppleDockNavProps {
  activeTab: HeaderTab;
  onTabChange: (tab: HeaderTab) => void;
  className?: string;
}

export const DOCK_TABS: DockTabItem[] = [
  {
    id: "z",
    label: "Zee",
    sublabel: "AI Creative Director",
    icon: (isActive) => (
      <span
        className={`serif font-bold text-[13px] tracking-tight leading-none select-none transition-colors ${
          isActive ? "text-[#D5FF40]" : "text-[#C0C2B8]"
        }`}
      >
        Z
      </span>
    ),
    accent: "#D5FF40",
  },
  {
    id: "u",
    label: "You",
    sublabel: "Personal Studio Space",
    icon: (isActive) => (
      <User
        size={15}
        strokeWidth={isActive ? 2.2 : 1.8}
        className={`shrink-0 transition-colors ${
          isActive ? "text-[#D5FF40]" : "text-[#C0C2B8]"
        }`}
      />
    ),
    accent: "#D5FF40",
  },
  {
    id: "script",
    label: "Script",
    sublabel: "Story Bank & Beats",
    icon: (isActive) => (
      <BookOpen
        size={15}
        strokeWidth={isActive ? 2.2 : 1.8}
        className={`shrink-0 transition-colors ${
          isActive ? "text-[#D5FF40]" : "text-[#C0C2B8]"
        }`}
      />
    ),
    accent: "#D5FF40",
  },
  {
    id: "edit",
    label: "Edit",
    sublabel: "Video Studio & Stage",
    icon: (isActive) => (
      <Scissors
        size={15}
        strokeWidth={isActive ? 2.2 : 1.8}
        className={`shrink-0 transition-colors ${
          isActive ? "text-[#D5FF40]" : "text-[#C0C2B8]"
        }`}
      />
    ),
    accent: "#D5FF40",
  },
  {
    id: "ai",
    label: "AI Studio",
    sublabel: "Z3D video production",
    badge: "Z3D",
    icon: (isActive) => (
      <Sparkles
        size={15}
        strokeWidth={isActive ? 2.2 : 1.8}
        className={`shrink-0 transition-colors ${
          isActive ? "text-[#D5FF40]" : "text-[#C0C2B8]"
        }`}
      />
    ),
    accent: "#D5FF40",
  },
  {
    id: "post",
    label: "Post",
    sublabel: "Publish & Export Hub",
    icon: (isActive) => (
      <Share2
        size={15}
        strokeWidth={isActive ? 2.2 : 1.8}
        className={`shrink-0 transition-colors ${
          isActive ? "text-[#D5FF40]" : "text-[#C0C2B8]"
        }`}
      />
    ),
    accent: "#D5FF40",
  },
];

interface DockItemProps {
  item: DockTabItem;
  isActive: boolean;
  onClick: () => void;
  mouseX: any;
}

function DockItem({ item, isActive, onClick, mouseX }: DockItemProps) {
  const itemRef = useRef<HTMLButtonElement | null>(null);

  // Smooth Apple macOS parabolic wave distance transform
  const distance = useTransform(mouseX, (val: number) => {
    const bounds = itemRef.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });

  // Compact height & width with subtle fluid magnification
  const iconScaleSync = useTransform(distance, [-100, -50, 0, 50, 100], [1.0, 1.08, 1.18, 1.08, 1.0]);
  const iconScale = useSpring(iconScaleSync, { mass: 0.08, stiffness: 260, damping: 18 });

  return (
    <motion.button
      ref={itemRef}
      type="button"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClick();
      }}
      style={{ minWidth: 50, minHeight: 48 }}
      whileTap={{ scale: 0.92 }}
      aria-label={`Open ${item.label} page`}
      title={`Open ${item.label}`}
      className={`pointer-events-auto touch-manipulation relative rounded-[12px] flex flex-col items-center justify-center gap-1 cursor-pointer select-none transition-colors duration-200 ${
        isActive
          ? "text-[#D5FF40]"
          : "text-[#C0C2B8] hover:text-white hover:bg-white/10"
      }`}
    >
      {/* Translucent Dark Glass Capsule with Neon Lime Glow */}
      {isActive && (
        <motion.div
          layoutId="activeDockGlassCapsule"
          className="absolute inset-0 rounded-[11px] bg-[#D5FF40]/15 backdrop-blur-xl border border-[#D5FF40]/30 shadow-[0_0_16px_rgba(213,255,64,0.3)] pointer-events-none"
          transition={{ type: "spring", stiffness: 380, damping: 28 }}
        />
      )}

      {/* Scaled Icon */}
      <motion.div
        style={{ scale: iconScale }}
        className="relative z-10 flex items-center justify-center shrink-0"
      >
        {item.icon(isActive)}
      </motion.div>
      <span className={`relative z-10 text-[9px] font-bold leading-none ${isActive ? "text-[#D5FF40]" : "text-[#C0C2B8]"}`}>{item.label}</span>
    </motion.button>
  );
}

export default function AppleDockNav({
  activeTab,
  onTabChange,
  className = "",
}: AppleDockNavProps) {
  const mouseX = useMotionValue(Infinity);

  return (
    <nav
      aria-label="Apple Dynamic Dock Navigation"
      onMouseMove={(e) => mouseX.set(e.clientX)}
      onMouseLeave={() => mouseX.set(Infinity)}
      className={`relative inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded-[18px] bg-[#14161D]/85 backdrop-blur-2xl backdrop-saturate-150 border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.6)] select-none transition-all ${className}`}
    >
      {DOCK_TABS.map((tab) => (
        <DockItem
          key={tab.id}
          item={tab}
          isActive={activeTab === tab.id}
          onClick={() => onTabChange(tab.id)}
          mouseX={mouseX}
        />
      ))}
    </nav>
  );
}
