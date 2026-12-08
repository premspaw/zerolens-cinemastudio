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
  Icon3DEditStudio,
  Icon3DLayers,
  Icon3DScissors,
  Icon3DShare,
  Icon3DUser,
  Icon3DZee,
} from "./SketchDirectorIcons";

export type HeaderTab = "z" | "u" | "script" | "director" | "edit" | "table" | "capsule" | "post";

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

const MOBILE_DOCK_POS_KEY = "zeroedits_mobile_dock_pos_v2";
const MOBILE_COLLAPSED_W = 54;
const MOBILE_COLLAPSED_H = 54;
const MOBILE_ITEM_STEP = 48;
const MOBILE_EDGE_PAD = 14;

function getSafeViewport() {
  if (typeof window === "undefined") return { w: 390, h: 844, offsetTop: 0 };
  const vv = window.visualViewport;
  const w = Math.round(vv?.width || document.documentElement?.clientWidth || window.innerWidth);
  const h = Math.round(vv?.height || document.documentElement?.clientHeight || window.innerHeight);
  const offsetTop = Math.max(0, Math.round(vv?.offsetTop || 0));
  return { w, h, offsetTop };
}

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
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
    label: "Prompter",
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
      <Icon3DEditStudio
        className={`shrink-0 transition-transform duration-200 ${
          isActive
            ? "size-[19px] scale-110 drop-shadow-[0_2px_8px_rgba(213,255,64,0.45)]"
            : "size-[16px] opacity-85 group-hover:scale-105 group-hover:opacity-100"
        }`}
      />
    ),
    accent: "#D5FF40",
  },
  {
    id: "table",
    label: "Table",
    sublabel: "Pinpoint AI Edit Table",
    icon: (isActive) => (
      <Icon3DScissors
        className={`shrink-0 transition-transform duration-200 ${
          isActive
            ? "size-[18px] scale-110 drop-shadow-[0_2px_8px_rgba(213,255,64,0.5)]"
            : "size-[15px] opacity-85 group-hover:scale-105 group-hover:opacity-100"
        }`}
      />
    ),
    accent: "#D5FF40",
  },
  {
    id: "capsule",
    label: "Capsule",
    sublabel: "Motion Sandbox Lab",
    icon: (isActive) => (
      <Icon3DLayers
        className={`shrink-0 transition-transform duration-200 ${
          isActive
            ? "size-[18px] scale-110 drop-shadow-[0_2px_6px_rgba(16,185,129,0.5)]"
            : "size-[15px] opacity-85 group-hover:scale-105 group-hover:opacity-100"
        }`}
      />
    ),
    accent: "#00FF87",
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
  isMobileFloating?: boolean;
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
  isMobileFloating = false,
  onClick,
  mouseX,
  reducedMotion,
}: DockItemProps) {
  const itemRef = useRef<HTMLButtonElement | null>(null);

  const distance = useTransform(mouseX, (val: number) => {
    const bounds = itemRef.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });

  const iconScaleSync = useTransform(distance, [-110, -55, 0, 55, 110], [1.0, 1.1, 1.24, 1.1, 1.0]);
  const iconScale = useSpring(iconScaleSync, { mass: 0.08, stiffness: 280, damping: 18 });

  const offset = index - activeIndex;
  const dist = Math.abs(offset);
  const spreadX = isMobileFloating
    ? index * MOBILE_ITEM_STEP
    : (index - (totalCount - 1) / 2) * 54;
  const restX = isMobileFloating
    ? 0
    : (index - (totalCount - 1) / 2) * 38;

  const isInteractive = isMobileFloating ? isOpen || isActive : true;
  // On mobile when collapsed, completely hide all non-active tabs so zero text bleeds behind the selected icon
  const isHiddenMobileItem = isMobileFloating && !isOpen && !isActive;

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
        y: 0,
        scale: isOpen
          ? 1
          : isMobileFloating
          ? isActive
            ? 1
            : 0.6
          : isActive
          ? 0.94
          : 0.84,
        opacity: isOpen
          ? 1
          : isMobileFloating
          ? isActive
            ? 1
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
              stiffness: 360,
              damping: 26,
              mass: 0.72,
              delay: isMobileFloating
                ? isOpen
                  ? dist * 0.015
                  : 0
                : isOpen
                ? dist * 0.012
                : 0,
            }
      }
      style={{
        width: isMobileFloating ? (isOpen ? 46 : 46) : 44,
        height: isMobileFloating ? 46 : 46,
        zIndex: isActive ? 30 : 20 - dist,
        pointerEvents: isInteractive ? "auto" : "none",
        visibility: isHiddenMobileItem ? "hidden" : "visible",
      }}
      whileTap={{ scale: 0.92 }}
      aria-current={isActive ? "page" : undefined}
      aria-hidden={isHiddenMobileItem || undefined}
      aria-label={`Open ${item.label} page`}
      title={`Open ${item.label}`}
      tabIndex={isInteractive ? 0 : -1}
      className={`touch-manipulation absolute ${
        isMobileFloating
          ? isOpen
            ? "left-[6px] top-[3px] rounded-full gap-0.5"
            : "left-[3px] top-[3px] rounded-full gap-0.5"
          : "left-1/2 inset-y-0 my-auto -ml-[22px] rounded-[12px] gap-1"
      } flex flex-col items-center justify-center cursor-pointer select-none transition-colors duration-200 ${
        isActive
          ? "text-[#D5FF40]"
          : "text-[#C0C2B8] hover:text-white hover:bg-white/10"
      }`}
    >
      {/* Active radial glow & underline */}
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
              isMobileFloating ? "top-[2px] size-6" : "top-[4px] size-8"
            } mx-auto rounded-full blur-[7px]`}
            style={{
              background:
                "radial-gradient(circle, rgba(213,255,64,0.42) 0%, rgba(213,255,64,0.14) 55%, transparent 80%)",
            }}
          />
          {(!isMobileFloating || isOpen) && (
            <motion.div
              layoutId="activeDockGlassCapsule"
              className="pointer-events-none absolute inset-x-0 bottom-[1px] mx-auto h-[2px] w-3.5 rounded-full bg-[#D5FF40]"
              style={{ boxShadow: "0 0 8px rgba(213,255,64,0.85)" }}
              transition={{ type: "spring", stiffness: 380, damping: 28 }}
            />
          )}
        </>
      )}

      {/* Scaled Icon */}
      <motion.div
        style={{ scale: isOpen && !isMobileFloating ? iconScale : 1 }}
        className="relative z-10 flex items-center justify-center shrink-0"
      >
        <span
          className="inline-flex items-center justify-center transition-transform duration-200 motion-reduce:transition-none"
          style={{
            transform: isActive
              ? isMobileFloating
                ? "scale(1)"
                : "scale(1.1)"
              : isMobileFloating
              ? "scale(0.92)"
              : "scale(1)",
          }}
        >
          {item.icon(isActive)}
        </span>
      </motion.div>
      <span
        className={`relative z-10 ${
          isMobileFloating ? "text-[8.5px]" : "text-[9px]"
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
  const [isMobileFloating, setIsMobileFloating] = React.useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth < 1024 : false
  );
  const [viewport, setViewport] = React.useState(() => getSafeViewport());
  const [floatingPos, setFloatingPos] = React.useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [isTypingMobile, setIsTypingMobile] = React.useState(false);

  const dockRef = React.useRef<HTMLDivElement | null>(null);
  const closeTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const justDraggedRef = React.useRef(false);
  const dragStateRef = React.useRef<{
    active: boolean;
    captured: boolean;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    moved: boolean;
  }>({
    active: false,
    captured: false,
    pointerId: -1,
    startClientX: 0,
    startClientY: 0,
    originX: 0,
    originY: 0,
    moved: false,
  });

  const reducedMotion = useReducedMotion();

  React.useEffect(() => {
    const syncViewport = () => {
      const { w, h, offsetTop } = getSafeViewport();
      setViewport({ w, h, offsetTop });
      const mobile = window.innerWidth < 1024;
      setIsMobileFloating(mobile);

      if (mobile) {
        setFloatingPos((prev) => {
          if (prev) return prev;
          try {
            const raw = sessionStorage.getItem(MOBILE_DOCK_POS_KEY);
            if (raw) {
              const parsed = JSON.parse(raw);
              if (typeof parsed?.x === "number" && typeof parsed?.y === "number") {
                return {
                  x: clamp(parsed.x, MOBILE_EDGE_PAD, w - MOBILE_COLLAPSED_W - MOBILE_EDGE_PAD),
                  y: clamp(parsed.y, MOBILE_EDGE_PAD, h - MOBILE_COLLAPSED_H - MOBILE_EDGE_PAD),
                };
              }
            }
          } catch {}
          // Default unobtrusive right-middle floating spot (well clear of right edge, top tabs & bottom chat bar)
          return {
            x: w - MOBILE_COLLAPSED_W - 18,
            y: clamp(Math.round(h * 0.42), 72, h - 230),
          };
        });
      }
    };
    const syncTyping = () => {
      if (window.innerWidth >= 1024) {
        setIsTypingMobile(false);
        return;
      }
      const el = document.activeElement;
      const typing =
        el instanceof HTMLElement &&
        el.matches(
          'textarea, input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), [contenteditable="true"]'
        );
      setIsTypingMobile(typing);
      if (typing) setOpen(false);
    };
    const handleFocusOut = () => window.setTimeout(syncTyping, 80);
    const vv = window.visualViewport;
    syncViewport();
    syncTyping();
    window.addEventListener("resize", syncViewport);
    vv?.addEventListener("resize", syncViewport);
    vv?.addEventListener("scroll", syncViewport);
    document.addEventListener("focusin", syncTyping);
    document.addEventListener("focusout", handleFocusOut);
    return () => {
      window.removeEventListener("resize", syncViewport);
      vv?.removeEventListener("resize", syncViewport);
      vv?.removeEventListener("scroll", syncViewport);
      document.removeEventListener("focusin", syncTyping);
      document.removeEventListener("focusout", handleFocusOut);
    };
  }, []);

  // Close mobile dock when tapping outside
  React.useEffect(() => {
    if (!open || !isMobileFloating) return;
    const handleOutside = (e: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, [open, isMobileFloating]);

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

  // Compute safe mobile floating coordinates (expanded pill stays 100% inside viewport)
  const mobileExpandedW = visibleTabs.length * MOBILE_ITEM_STEP + 12;
  const resolvedPos = floatingPos ?? {
    x: viewport.w - MOBILE_COLLAPSED_W - 18,
    y: clamp(Math.round(viewport.h * 0.42), 72, viewport.h - 230),
  };
  const mobileLeft = open
    ? clamp(
        resolvedPos.x + MOBILE_COLLAPSED_W / 2 - mobileExpandedW / 2,
        MOBILE_EDGE_PAD,
        Math.max(MOBILE_EDGE_PAD, viewport.w - mobileExpandedW - MOBILE_EDGE_PAD)
      )
    : clamp(resolvedPos.x, MOBILE_EDGE_PAD, viewport.w - MOBILE_COLLAPSED_W - MOBILE_EDGE_PAD);
  const mobileTop = clamp(
    resolvedPos.y,
    viewport.offsetTop + MOBILE_EDGE_PAD,
    Math.max(
      viewport.offsetTop + MOBILE_EDGE_PAD,
      viewport.offsetTop + viewport.h - MOBILE_COLLAPSED_H - MOBILE_EDGE_PAD
    )
  );

  const handleMobilePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isMobileFloating || e.button !== 0) return;
    dragStateRef.current = {
      active: true,
      captured: false,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: resolvedPos.x,
      originY: resolvedPos.y,
      moved: false,
    };
  };

  const handleMobilePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!isMobileFloating || !st.active || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startClientX;
    const dy = e.clientY - st.startClientY;

    if (!st.moved && Math.hypot(dx, dy) > 6) {
      st.moved = true;
      setIsDragging(true);
      if (open) setOpen(false);
      if (!st.captured) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
          st.captured = true;
        } catch {}
      }
    }

    if (st.moved) {
      const nextX = clamp(
        st.originX + dx,
        MOBILE_EDGE_PAD,
        viewport.w - MOBILE_COLLAPSED_W - MOBILE_EDGE_PAD
      );
      const nextY = clamp(
        st.originY + dy,
        MOBILE_EDGE_PAD,
        viewport.h - MOBILE_COLLAPSED_H - MOBILE_EDGE_PAD
      );
      setFloatingPos({ x: nextX, y: nextY });
    }
  };

  const finishMobilePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!isMobileFloating || !st.active || st.pointerId !== e.pointerId) return;
    st.active = false;
    if (st.captured) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
      st.captured = false;
    }
    if (st.moved) {
      setIsDragging(false);
      justDraggedRef.current = true;
      window.setTimeout(() => {
        justDraggedRef.current = false;
      }, 160);
      setFloatingPos((latest) => {
        if (latest) {
          try {
            sessionStorage.setItem(MOBILE_DOCK_POS_KEY, JSON.stringify(latest));
          } catch {}
        }
        return latest;
      });
    }
  };

  return (
    <motion.div
      key={isMobileFloating ? "mobile-floating-orb" : "desktop-top-dock"}
      ref={dockRef}
      onPointerDown={handleMobilePointerDown}
      onPointerMove={handleMobilePointerMove}
      onPointerUp={finishMobilePointer}
      onPointerCancel={finishMobilePointer}
      onMouseEnter={() => {
        if (!isMobileFloating) reveal();
      }}
      onMouseLeave={() => {
        mouseX.set(Infinity);
        if (!isMobileFloating) dismiss();
      }}
      onFocusCapture={() => {
        if (!isMobileFloating) reveal();
      }}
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
        isMobileFloating
          ? {
              left: mobileLeft,
              top: mobileTop,
              width: open ? mobileExpandedW : MOBILE_COLLAPSED_W,
              height: MOBILE_COLLAPSED_H,
              opacity: isTypingMobile ? 0 : 1,
              scale: isTypingMobile ? 0.85 : 1,
            }
          : {
              width: open ? visibleTabs.length * 54 + 20 : visibleTabs.length * 38 + 16,
              height: open ? 58 : 48,
              borderBottomLeftRadius: open ? 18 : 15,
              borderBottomRightRadius: open ? 18 : 15,
            }
      }
      transition={
        reducedMotion || isDragging
          ? { duration: 0 }
          : { type: "spring", stiffness: 340, damping: 28, mass: 0.8 }
      }
      className={`${isMobileFloating && isTypingMobile ? "pointer-events-none" : "pointer-events-auto"} max-w-[calc(100vw-24px)] overflow-visible ${
        isMobileFloating
          ? "fixed z-[9999] rounded-full border-[1.5px] touch-none select-none cursor-grab active:cursor-grabbing"
          : "relative border-x border-b"
      } ${
        open || isDragging ? "border-[#D5FF40]/80" : "border-[#D5FF40]/65"
      } bg-[#10130E]/95 backdrop-blur-2xl ${className}`}
      style={{
        boxShadow: isMobileFloating
          ? open
            ? "0 12px 32px rgba(0,0,0,0.68), 0 0 24px rgba(213,255,64,0.32), inset 0 0 10px rgba(213,255,64,0.1)"
            : "0 8px 24px rgba(0,0,0,0.62), 0 0 22px rgba(213,255,64,0.42), 0 0 8px rgba(213,255,64,0.28), inset 0 0 12px rgba(213,255,64,0.16)"
          : open
          ? "0 12px 32px rgba(0,0,0,0.65), 0 0 18px rgba(213,255,64,0.16)"
          : "0 8px 24px rgba(0,0,0,0.55), 0 0 16px rgba(213,255,64,0.18)",
      }}
    >
      {/* Subtle breathing ambient circular glow around the mobile orb */}
      {isMobileFloating && !open && !reducedMotion && (
        <motion.div
          aria-hidden="true"
          animate={{ opacity: [0.4, 0.78, 0.4], scale: [1, 1.12, 1] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -inset-[5px] rounded-full blur-[8px]"
          style={{
            background:
              "radial-gradient(circle, rgba(213,255,64,0.38) 0%, rgba(213,255,64,0.12) 58%, transparent 78%)",
          }}
        />
      )}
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
            isMobileFloating={isMobileFloating}
            onClick={() => {
              if (justDraggedRef.current) return;
              if (isMobileFloating && !open) {
                setOpen(true);
                return;
              }
              onTabChange(tab.id);
              if (isMobileFloating) {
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
