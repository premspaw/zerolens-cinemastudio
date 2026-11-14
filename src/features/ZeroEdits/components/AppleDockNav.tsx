"use client";

import React, { useRef } from "react";
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
} from "framer-motion";
import {
  Icon3DBook,
  Icon3DClapper,
  Icon3DScissors,
  Icon3DShare,
  Icon3DSparkles,
  Icon3DUser,
  Icon3DZee,
} from "./SketchDirectorIcons";

export type HeaderTab = "z" | "u" | "script" | "director" | "edit" | "ai" | "post";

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
      <Icon3DZee
        className={`shrink-0 transition-transform duration-200 ${
          isActive
            ? "size-[18px] scale-110 drop-shadow-[0_2px_6px_rgba(213,255,64,0.45)]"
            : "size-[15px] opacity-85 group-hover:scale-105 group-hover:opacity-100"
        }`}
      />
    ),
    accent: "#D5FF40",
  },
  {
    id: "u",
    label: "You",
    sublabel: "Personal Studio Space",
    icon: (isActive) => (
      <Icon3DUser
        className={`shrink-0 transition-transform duration-200 ${
          isActive
            ? "size-[18px] scale-110 drop-shadow-[0_2px_6px_rgba(56,189,248,0.45)]"
            : "size-[15px] opacity-85 group-hover:scale-105 group-hover:opacity-100"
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
      <Icon3DBook
        className={`shrink-0 transition-transform duration-200 ${
          isActive
            ? "size-[18px] scale-110 drop-shadow-[0_2px_6px_rgba(56,189,248,0.45)]"
            : "size-[15px] opacity-85 group-hover:scale-105 group-hover:opacity-100"
        }`}
      />
    ),
    accent: "#D5FF40",
  },
  {
    id: "director",
    label: "Director",
    sublabel: "Teleprompter & Shoot",
    icon: (isActive) => (
      <Icon3DClapper
        className={`shrink-0 transition-transform duration-200 ${
          isActive
            ? "size-[18px] scale-110 drop-shadow-[0_2px_6px_rgba(213,255,64,0.45)]"
            : "size-[15px] opacity-85 group-hover:scale-105 group-hover:opacity-100"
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
      <Icon3DScissors
        className={`shrink-0 transition-transform duration-200 ${
          isActive
            ? "size-[18px] scale-110 drop-shadow-[0_2px_6px_rgba(244,63,94,0.45)]"
            : "size-[15px] opacity-85 group-hover:scale-105 group-hover:opacity-100"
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
      <Icon3DSparkles
        className={`shrink-0 transition-transform duration-200 ${
          isActive
            ? "size-[18px] scale-110 drop-shadow-[0_2px_6px_rgba(213,255,64,0.45)]"
            : "size-[15px] opacity-85 group-hover:scale-105 group-hover:opacity-100"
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
      <Icon3DShare
        className={`shrink-0 transition-transform duration-200 ${
          isActive
            ? "size-[18px] scale-110 drop-shadow-[0_2px_6px_rgba(0,255,135,0.45)]"
            : "size-[15px] opacity-85 group-hover:scale-105 group-hover:opacity-100"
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
      style={{ minWidth: 0, minHeight: 48, flex: 1 }}
      whileTap={{ scale: 0.92 }}
      aria-current={isActive ? "page" : undefined}
      aria-label={`Open ${item.label} page`}
      title={`Open ${item.label}`}
      className={`pointer-events-auto touch-manipulation relative rounded-[12px] flex flex-col items-center justify-center gap-1 cursor-pointer select-none transition-colors duration-200 ${
        isActive
          ? "text-[#D5FF40]"
          : "text-[#C0C2B8] hover:text-white hover:bg-white/10"
      }`}
    >
      {/* Restrained selection highlight inside the dock row. */}
      {isActive && (
        <motion.div
          layoutId="activeDockGlassCapsule"
          className="absolute inset-0 rounded-[11px] bg-[#D5FF40]/10 border border-[#D5FF40]/25 pointer-events-none"
          transition={{ type: "spring", stiffness: 380, damping: 28 }}
        />
      )}

      {/* Scaled Icon */}
      <motion.div
        style={{ scale: iconScale }}
        className="relative z-10 flex items-center justify-center shrink-0"
      >
        <span className="inline-flex items-center justify-center transition-transform duration-200 motion-reduce:transition-none" style={{ transform: isActive ? "scale(1.1)" : "scale(1)" }}>
          {item.icon(isActive)}
        </span>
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
  const [open, setOpen] = React.useState(true);
  const reducedMotion = useReducedMotion();
  const selected = DOCK_TABS.find((tab) => tab.id === activeTab) || DOCK_TABS[3];
  const reveal = () => setOpen(true);
  const hide = () => setOpen(false);

  return (
    <motion.div
      onKeyDown={(event) => { if (event.key === "Escape") { setOpen(false); (event.target as HTMLElement).blur(); } }}
      initial={false}
      animate={{ width: open ? 366 : 40, height: open ? 60 : 32, borderBottomLeftRadius: open ? 18 : 10, borderBottomRightRadius: open ? 18 : 10 }}
      transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 290, damping: 29, mass: 0.85 }}
      className={`pointer-events-auto relative max-w-[calc(100vw-16px)] overflow-hidden border-x border-b border-white/15 bg-[#11140F]/95 backdrop-blur-2xl ${className}`}
      style={{ boxShadow: "0 6px 20px rgba(0,0,0,0.35)" }}
    >
      <motion.button
        type="button"
        aria-label={`${selected.label}. Open studio navigation`}
        aria-expanded={open}
        aria-controls="studio-hover-dock"
        onClick={reveal}
        tabIndex={open ? -1 : 0}
        initial={false}
        animate={{ opacity: open ? 0 : 1, scale: open ? 0.85 : 1 }}
        transition={{ duration: reducedMotion ? 0 : 0.12 }}
        style={{ pointerEvents: open ? "none" : "auto" }}
        className="absolute inset-x-0 top-0 z-10 mx-auto flex h-[30px] w-[38px] items-center justify-center text-[#E4FF90] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D5FF40] rounded-b-[10px]"
      >
        <span className="inline-flex items-center justify-center" style={{ transform: "scale(1.1)" }}>
          {selected.icon(true)}
        </span>
      </motion.button>
      <motion.div
        id="studio-hover-dock"
        className="absolute inset-x-0 top-0"
        initial={false}
        animate={{ opacity: open ? 1 : 0, y: open ? 0 : -12, filter: open ? "blur(0px)" : "blur(4px)" }}
        transition={{ duration: reducedMotion ? 0 : 0.22 }}
        style={{ visibility: open ? "visible" : "hidden" }}
      >
        <nav aria-label="Studio navigation" onMouseMove={(e) => mouseX.set(e.clientX)} onMouseLeave={() => mouseX.set(Infinity)} className="flex items-center justify-center gap-1 p-[5px]">
          {DOCK_TABS.map((tab) => (
            <DockItem key={tab.id} item={tab} isActive={activeTab === tab.id} onClick={() => onTabChange(tab.id)} mouseX={mouseX} />
          ))}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              hide();
            }}
            title="Hide navigation"
            aria-label="Hide studio navigation"
            className="ml-0.5 flex h-6 w-5 shrink-0 items-center justify-center rounded-full text-[#C0C2B8]/70 hover:bg-white/10 hover:text-white transition-colors"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
          </button>
        </nav>
      </motion.div>
      <motion.span aria-hidden="true" initial={false} animate={{ opacity: open ? 0 : 0.5 }} transition={{ duration: reducedMotion ? 0 : 0.12 }} className="pointer-events-none absolute bottom-[3px] left-1/2 h-px w-2.5 -translate-x-1/2 rounded-full bg-[#D5FF40]" />
    </motion.div>
  );
}
