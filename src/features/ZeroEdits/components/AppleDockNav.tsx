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
  index: number;
  activeIndex: number;
  isOpen: boolean;
  isActive: boolean;
  onClick: () => void;
  mouseX: any;
  reducedMotion: boolean | null;
}

function DockItem({
  item,
  index,
  activeIndex,
  isOpen,
  isActive,
  onClick,
  mouseX,
  reducedMotion,
}: DockItemProps) {
  const itemRef = useRef<HTMLButtonElement | null>(null);

  // Smooth Apple macOS parabolic wave distance transform
  const distance = useTransform(mouseX, (val: number) => {
    const bounds = itemRef.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });

  // Subtle fluid magnification when hovered open
  const iconScaleSync = useTransform(distance, [-100, -50, 0, 50, 100], [1.0, 1.08, 1.18, 1.08, 1.0]);
  const iconScale = useSpring(iconScaleSync, { mass: 0.08, stiffness: 260, damping: 18 });

  const offset = index - activeIndex;
  const dist = Math.abs(offset);
  const spreadX = (index - (DOCK_TABS.length - 1) / 2) * 48;
  const stackedX = isActive ? 0 : Math.sign(offset) * Math.min(dist, 3) * 3.5;

  return (
    <motion.button
      ref={itemRef}
      type="button"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClick();
      }}
      initial={false}
      animate={{
        x: isOpen ? spreadX : stackedX,
        y: isOpen ? 0 : isActive ? 0 : Math.min(dist, 3) * 0.6,
        scale: isOpen ? 1 : isActive ? 1 : Math.max(0.76, 1 - dist * 0.06),
        opacity: isOpen ? 1 : isActive ? 1 : dist <= 2 ? Math.max(0, 0.35 - dist * 0.12) : 0,
      }}
      transition={
        reducedMotion
          ? { duration: 0 }
          : {
              type: "spring",
              stiffness: 360,
              damping: 26,
              mass: 0.78,
              delay: isOpen ? dist * 0.018 : Math.max(0, 4 - dist) * 0.015,
            }
      }
      style={{
        width: 44,
        height: 48,
        zIndex: isActive ? 30 : 20 - dist,
        pointerEvents: isOpen || isActive ? "auto" : "none",
      }}
      whileTap={{ scale: 0.92 }}
      aria-current={isActive ? "page" : undefined}
      aria-label={`Open ${item.label} page`}
      title={`Open ${item.label}`}
      tabIndex={isOpen || isActive ? 0 : -1}
      className={`touch-manipulation absolute left-1/2 top-[5px] -ml-[22px] rounded-[12px] flex flex-col items-center justify-center gap-1 cursor-pointer select-none transition-colors duration-200 ${
        isActive
          ? "text-[#D5FF40]"
          : "text-[#C0C2B8] hover:text-white hover:bg-white/10"
      }`}
    >
      {/* Animated high-visibility glow light on the selected tab */}
      {isActive && (
        <>
          <motion.div
            aria-hidden="true"
            animate={
              reducedMotion
                ? undefined
                : {
                    opacity: [0.45, 0.9, 0.45],
                    scale: [0.96, 1.06, 0.96],
                  }
            }
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            className="pointer-events-none absolute -inset-[2px] rounded-[13px] bg-[#D5FF40]/20 blur-[7px]"
          />
          <motion.div
            layoutId="activeDockGlassCapsule"
            animate={
              reducedMotion
                ? undefined
                : {
                    boxShadow: [
                      "0 0 10px rgba(213,255,64,0.32), inset 0 0 8px rgba(213,255,64,0.16)",
                      "0 0 18px rgba(213,255,64,0.62), inset 0 0 14px rgba(213,255,64,0.28)",
                      "0 0 10px rgba(213,255,64,0.32), inset 0 0 8px rgba(213,255,64,0.16)",
                    ],
                  }
            }
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            className="absolute inset-0 rounded-[11px] bg-[#161B12]/90 border border-[#D5FF40]/55 pointer-events-none"
          />
        </>
      )}

      {/* Scaled Icon */}
      <motion.div
        style={{ scale: isOpen ? iconScale : 1 }}
        className="relative z-10 flex items-center justify-center shrink-0"
      >
        <span
          className="inline-flex items-center justify-center transition-transform duration-200 motion-reduce:transition-none"
          style={{ transform: isActive ? "scale(1.1)" : "scale(1)" }}
        >
          {item.icon(isActive)}
        </span>
      </motion.div>
      <span
        className={`relative z-10 text-[9px] font-bold leading-none ${
          isActive ? "text-[#D5FF40]" : "text-[#C0C2B8]"
        }`}
      >
        {item.label}
      </span>
    </motion.button>
  );
}

export default function AppleDockNav({
  activeTab,
  onTabChange,
  className = "",
}: AppleDockNavProps) {
  const mouseX = useMotionValue(Infinity);
  const [open, setOpen] = React.useState(false);
  const closeTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const reducedMotion = useReducedMotion();
  const activeIndex = Math.max(
    0,
    DOCK_TABS.findIndex((tab) => tab.id === activeTab)
  );

  const reveal = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
  };

  const dismiss = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 180);
  };

  React.useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);

  return (
    <motion.div
      onMouseEnter={reveal}
      onMouseLeave={() => {
        mouseX.set(Infinity);
        dismiss();
      }}
      onFocusCapture={reveal}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) dismiss();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setOpen(false);
          (event.target as HTMLElement).blur();
        }
      }}
      initial={false}
      animate={{
        width: open ? 348 : 66,
        height: 58,
        borderBottomLeftRadius: open ? 18 : 15,
        borderBottomRightRadius: open ? 18 : 15,
      }}
      transition={
        reducedMotion
          ? { duration: 0 }
          : { type: "spring", stiffness: 320, damping: 28, mass: 0.85 }
      }
      className={`pointer-events-auto relative max-w-[calc(100vw-16px)] overflow-visible border-x border-b ${
        open ? "border-white/15" : "border-[#D5FF40]/30"
      } bg-[#11140F]/95 backdrop-blur-2xl ${className}`}
      style={{
        boxShadow: open
          ? "0 8px 24px rgba(0,0,0,0.42)"
          : "0 6px 22px rgba(0,0,0,0.45), 0 0 16px rgba(213,255,64,0.16)",
      }}
    >
      <nav
        id="studio-hover-dock"
        aria-label="Studio navigation"
        onMouseMove={(e) => mouseX.set(e.clientX)}
        onMouseLeave={() => mouseX.set(Infinity)}
        className="relative h-full w-full"
      >
        {DOCK_TABS.map((tab, idx) => (
          <DockItem
            key={tab.id}
            item={tab}
            index={idx}
            activeIndex={activeIndex}
            isOpen={open}
            isActive={activeTab === tab.id}
            onClick={() => onTabChange(tab.id)}
            mouseX={mouseX}
            reducedMotion={reducedMotion}
          />
        ))}
      </nav>
    </motion.div>
  );
}
