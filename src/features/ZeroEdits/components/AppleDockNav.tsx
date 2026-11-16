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
  isAdmin?: boolean;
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
  totalCount: number;
  activeIndex: number;
  isOpen: boolean;
  isActive: boolean;
  isComingSoon?: boolean;
  isMobileLeft?: boolean;
  onClick: () => void;
  mouseX: any;
  reducedMotion: boolean | null;
}

function DockItem({
  item,
  index,
  totalCount,
  activeIndex,
  isOpen,
  isActive,
  isComingSoon = false,
  isMobileLeft = false,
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

  // Smooth fluid magnification when hovered open
  const iconScaleSync = useTransform(distance, [-110, -55, 0, 55, 110], [1.0, 1.1, 1.24, 1.1, 1.0]);
  const iconScale = useSpring(iconScaleSync, { mass: 0.08, stiffness: 280, damping: 18 });

  const offset = index - activeIndex;
  const dist = Math.abs(offset);
  const spreadX = isMobileLeft
    ? index * 46
    : (index - (totalCount - 1) / 2) * 54;
  const restX = isMobileLeft
    ? isActive
      ? 0
      : Math.min(dist, 3) * 2
    : (index - (totalCount - 1) / 2) * 38;

  const isInteractive = isMobileLeft ? isOpen || isActive : true;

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
        x: isOpen ? spreadX : restX,
        y: isOpen ? 0 : isMobileLeft ? (isActive ? 0 : Math.min(dist, 3) * 0.3) : 0,
        scale: isOpen
          ? 1
          : isMobileLeft
          ? isActive
            ? 1
            : Math.max(0.76, 1 - dist * 0.06)
          : isActive
          ? 0.94
          : 0.84,
        opacity: isOpen
          ? 1
          : isMobileLeft
          ? isActive
            ? 1
            : dist <= 2
            ? Math.max(0, 0.35 - dist * 0.12)
            : 0
          : isActive
          ? 1
          : 0.8,
      }}
      transition={
        reducedMotion
          ? { duration: 0 }
          : {
              type: "spring",
              stiffness: 340,
              damping: 25,
              mass: 0.75,
              delay: isMobileLeft
                ? isOpen
                  ? dist * 0.018
                  : Math.max(0, 4 - dist) * 0.015
                : isOpen
                ? dist * 0.012
                : 0,
            }
      }
      style={{
        width: 44,
        height: isMobileLeft ? 34 : 46,
        zIndex: isActive ? 30 : 20 - dist,
        pointerEvents: isInteractive ? "auto" : "none",
      }}
      whileTap={{ scale: 0.92 }}
      aria-current={isActive ? "page" : undefined}
      aria-label={`Open ${item.label} page`}
      title={`Open ${item.label}`}
      tabIndex={isInteractive ? 0 : -1}
      className={`touch-manipulation absolute ${
        isMobileLeft
          ? "left-[4px] top-[2px] rounded-[10px] gap-0.5"
          : "left-1/2 inset-y-0 my-auto -ml-[22px] rounded-[12px] gap-1"
      } flex flex-col items-center justify-center cursor-pointer select-none transition-colors duration-200 ${
        isActive
          ? "text-[#D5FF40]"
          : "text-[#C0C2B8] hover:text-white hover:bg-white/10"
      }`}
    >
      {/* Soft circular radial glow light on the selected tab (no square box) */}
      {isActive && (
        <>
          <motion.div
            aria-hidden="true"
            animate={
              reducedMotion
                ? undefined
                : {
                    opacity: [0.55, 0.95, 0.55],
                    scale: [0.9, 1.15, 0.9],
                  }
            }
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            className={`pointer-events-none absolute inset-x-0 ${
              isMobileLeft ? "top-[1px] h-6 w-6" : "top-[4px] h-8 w-8"
            } mx-auto rounded-full blur-[7px]`}
            style={{
              background:
                "radial-gradient(circle, rgba(213,255,64,0.42) 0%, rgba(213,255,64,0.14) 55%, transparent 80%)",
            }}
          />
          <motion.div
            layoutId="activeDockGlassCapsule"
            className="pointer-events-none absolute inset-x-0 bottom-[1px] mx-auto h-[2px] w-3.5 rounded-full bg-[#D5FF40]"
            style={{ boxShadow: "0 0 8px rgba(213,255,64,0.85)" }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
          />
        </>
      )}

      {/* Scaled Icon */}
      <motion.div
        style={{ scale: isOpen && !isMobileLeft ? iconScale : 1 }}
        className="relative z-10 flex items-center justify-center shrink-0"
      >
        <span
          className="inline-flex items-center justify-center transition-transform duration-200 motion-reduce:transition-none"
          style={{ transform: isActive ? (isMobileLeft ? "scale(0.95)" : "scale(1.1)") : isMobileLeft ? "scale(0.9)" : "scale(1)" }}
        >
          {item.icon(isActive)}
        </span>
      </motion.div>
      <span
        className={`relative z-10 ${
          isMobileLeft ? "text-[8px]" : "text-[9px]"
        } font-bold leading-none ${
          isActive ? "text-[#D5FF40]" : "text-[#C0C2B8]"
        }`}
      >
        {item.label}
      </span>
      {isComingSoon && isOpen && (
        <span className="pointer-events-none absolute -top-1 right-0 z-20 rounded-full bg-[#D5FF40]/20 border border-[#D5FF40]/45 px-1 py-[1px] text-[6.5px] font-bold uppercase tracking-wider text-[#D5FF40] leading-none">
          Soon
        </span>
      )}
    </motion.button>
  );
}

export default function AppleDockNav({
  activeTab,
  onTabChange,
  isAdmin = false,
  className = "",
}: AppleDockNavProps) {
  const mouseX = useMotionValue(Infinity);
  const [open, setOpen] = React.useState(false);
  const [isMobileLeft, setIsMobileLeft] = React.useState(false);
  const dockRef = React.useRef<HTMLDivElement | null>(null);
  const closeTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const reducedMotion = useReducedMotion();

  React.useEffect(() => {
    const checkViewport = () => {
      setIsMobileLeft(window.innerWidth < 1024);
    };
    checkViewport();
    window.addEventListener("resize", checkViewport);
    return () => window.removeEventListener("resize", checkViewport);
  }, []);

  // Close mobile dock when tapping outside
  React.useEffect(() => {
    if (!open || !isMobileLeft) return;
    const handleOutside = (e: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, [open, isMobileLeft]);

  const visibleTabs = React.useMemo(
    () => (isAdmin ? DOCK_TABS : DOCK_TABS.filter((tab) => tab.id !== "u" && tab.id !== "script")),
    [isAdmin]
  );
  const activeIndex = Math.max(
    0,
    visibleTabs.findIndex((tab) => tab.id === activeTab)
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
      ref={dockRef}
      onMouseEnter={() => {
        if (!isMobileLeft) reveal();
      }}
      onMouseLeave={() => {
        mouseX.set(Infinity);
        if (!isMobileLeft) dismiss();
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
      animate={
        isMobileLeft
          ? {
              width: open ? visibleTabs.length * 46 + 8 : 52,
              height: 38,
              borderRadius: 12,
            }
          : {
              width: open ? visibleTabs.length * 54 + 20 : visibleTabs.length * 38 + 16,
              height: open ? 58 : 48,
              borderBottomLeftRadius: open ? 18 : 15,
              borderBottomRightRadius: open ? 18 : 15,
            }
      }
      transition={
        reducedMotion
          ? { duration: 0 }
          : { type: "spring", stiffness: 320, damping: 28, mass: 0.85 }
      }
      className={`pointer-events-auto relative max-w-[calc(100vw-16px)] overflow-visible ${
        isMobileLeft ? "border rounded-xl" : "border-x border-b"
      } ${
        open ? "border-white/20" : "border-[#D5FF40]/35"
      } bg-[#11140F]/95 backdrop-blur-2xl ${className}`}
      style={{
        boxShadow: open
          ? "0 8px 24px rgba(0,0,0,0.52)"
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
        {visibleTabs.map((tab, idx) => (
          <DockItem
            key={tab.id}
            item={tab}
            index={idx}
            totalCount={visibleTabs.length}
            activeIndex={activeIndex}
            isOpen={open}
            isActive={activeTab === tab.id}
            isComingSoon={!isAdmin && tab.id === "post"}
            isMobileLeft={isMobileLeft}
            onClick={() => {
              if (isMobileLeft && !open) {
                setOpen(true);
                return;
              }
              onTabChange(tab.id);
              if (isMobileLeft) {
                setOpen(false);
              }
            }}
            mouseX={mouseX}
            reducedMotion={reducedMotion}
          />
        ))}
      </nav>
    </motion.div>
  );
}
