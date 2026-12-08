"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { DirectorTemplateId } from "../DirectorView";

interface PrompterCartoonStageProps {
  templateId: DirectorTemplateId;
  activeLine?: string;
  activeCue?: string;
  waitingForPhone?: boolean;
  analyzingRef?: boolean;
}

const STAGE_META: Record<
  DirectorTemplateId,
  { badge: string; accent: string; bg: string; tip: string }
> = {
  talking_head: {
    badge: "EYE-LINE LOCK",
    accent: "#D5FF40",
    bg: "linear-gradient(135deg, #161E14 0%, #0E131D 58%, #111622 100%)",
    tip: "Keep phone at eye height · 45° soft key light",
  },
  reference_clone: {
    badge: "STYLE MIRROR",
    accent: "#38BDF8",
    bg: "linear-gradient(135deg, #101D2E 0%, #0E131D 58%, #141726 100%)",
    tip: "Matches framing, camera angle & hook energy",
  },
  transition_reel: {
    badge: "SNAP MOTION",
    accent: "#C084FC",
    bg: "linear-gradient(135deg, #1E1430 0%, #0E131D 58%, #131624 100%)",
    tip: "Cover lens with palm on beat end · whip-pan right",
  },
  travel_vlog: {
    badge: "WALK-IN POV",
    accent: "#34D399",
    bg: "linear-gradient(135deg, #0E231D 0%, #0E131D 58%, #111824 100%)",
    tip: "Hold steady at chest height · show wide background",
  },
};

function CartoonTalkingHead() {
  return (
    <svg viewBox="0 0 380 156" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
      {/* Studio key-light cone */}
      <path d="M52 20 L184 56 L160 144 L22 118 Z" fill="#FDE047" opacity="0.09" />
      {/* Softbox light on left */}
      <g>
        <line x1="36" y1="74" x2="36" y2="146" stroke="#64748B" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="22" y1="146" x2="50" y2="146" stroke="#64748B" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="20" y="34" width="32" height="40" rx="8" fill="#FEF9C3" stroke="#0F172A" strokeWidth="3" transform="rotate(-12 36 54)" />
        <circle cx="36" cy="54" r="7" fill="#FDE047" />
      </g>

      {/* Floor shadow */}
      <ellipse cx="144" cy="144" rx="46" ry="6.5" fill="#000000" opacity="0.38" />

      {/* 2D Cartoon Creator speaking & gesturing */}
      <motion.g
        animate={{ y: [0, -4, 0] }}
        transition={{ duration: 2.1, repeat: Infinity, ease: "easeInOut" }}
      >
        {/* Hoodie body */}
        <rect x="116" y="84" width="56" height="58" rx="18" fill="#38BDF8" stroke="#0F172A" strokeWidth="3.2" />
        <path d="M134 94 V112 M154 94 V112" stroke="#E0F2FE" strokeWidth="2.4" strokeLinecap="round" />

        {/* Expressive gesturing hand */}
        <motion.g
          animate={{ rotate: [-8, 12, -8] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          style={{ originX: "172px", originY: "102px" }}
        >
          <path d="M170 100 C186 98, 196 86, 200 74" stroke="#0F172A" strokeWidth="11" strokeLinecap="round" />
          <path d="M170 100 C186 98, 196 86, 200 74" stroke="#38BDF8" strokeWidth="6.5" strokeLinecap="round" />
          <circle cx="201" cy="71" r="6" fill="#FDBA8C" stroke="#0F172A" strokeWidth="2.5" />
        </motion.g>

        {/* Cartoon Head */}
        <circle cx="144" cy="58" r="24" fill="#FDBA8C" stroke="#0F172A" strokeWidth="3.2" />
        {/* Hair */}
        <path d="M120 53 C121 32, 164 30, 168 50 C158 44, 136 44, 120 53 Z" fill="#0F172A" />
        {/* Eyes looking straight at phone lens */}
        <circle cx="151" cy="56" r="2.6" fill="#0F172A" />
        <circle cx="161" cy="56" r="2.6" fill="#0F172A" />
        <ellipse cx="146" cy="63" rx="3.5" ry="2" fill="#FB7185" opacity="0.65" />
        {/* Animated talking mouth */}
        <motion.path
          d="M150 66 Q156 72, 162 66"
          stroke="#0F172A"
          strokeWidth="2.5"
          strokeLinecap="round"
          animate={{ scaleY: [0.85, 1.35, 0.85] }}
          transition={{ duration: 0.7, repeat: Infinity }}
          style={{ originX: "156px", originY: "67px" }}
        />
      </motion.g>

      {/* Eye-line dashed sight beam to smartphone lens */}
      <motion.path
        d="M176 56 H274"
        stroke="#D5FF40"
        strokeWidth="2.4"
        strokeDasharray="6 5"
        animate={{ strokeDashoffset: [22, 0] }}
        transition={{ duration: 1.1, repeat: Infinity, ease: "linear" }}
      />
      <circle cx="278" cy="56" r="4" fill="#D5FF40" className="animate-pulse" />

      {/* Phone on Tripod with Live Teleprompter Screen */}
      <g>
        <line x1="306" y1="110" x2="290" y2="146" stroke="#64748B" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="306" y1="110" x2="322" y2="146" stroke="#64748B" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="282" y="28" width="52" height="84" rx="12" fill="#0F172A" stroke="#D5FF40" strokeWidth="2.6" />
        <rect x="288" y="36" width="40" height="68" rx="7" fill="#182234" />
        {/* Scrolling teleprompter lines */}
        <motion.g
          animate={{ y: [4, -6, 4] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
        >
          <rect x="293" y="46" width="30" height="4.5" rx="2.2" fill="#D5FF40" />
          <rect x="293" y="55" width="24" height="4" rx="2" fill="#E2E8F0" />
          <rect x="293" y="64" width="28" height="4" rx="2" fill="#94A3B8" />
          <rect x="293" y="73" width="20" height="3.5" rx="1.7" fill="#64748B" />
        </motion.g>
        {/* Red REC dot */}
        <circle cx="322" cy="41" r="2.8" fill="#FF3B5C" className="animate-pulse" />
      </g>
    </svg>
  );
}

function CartoonReferenceClone() {
  return (
    <svg viewBox="0 0 380 156" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
      {/* Left Reference Reel Phone */}
      <rect x="38" y="24" width="74" height="110" rx="15" fill="#DBEAFE" stroke="#0F172A" strokeWidth="3.2" />
      <circle cx="75" cy="64" r="14" fill="#38BDF8" stroke="#0F172A" strokeWidth="2.6" />
      <rect x="57" y="82" width="36" height="34" rx="10" fill="#0284C7" stroke="#0F172A" strokeWidth="2.6" />

      {/* Animated Style Sync Wave */}
      <motion.path
        d="M122 76 C158 46, 214 46, 250 76"
        stroke="#38BDF8"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="8 6"
        animate={{ strokeDashoffset: [28, 0] }}
        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
      />
      <motion.path
        d="M122 92 C158 118, 214 118, 250 92"
        stroke="#D5FF40"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="8 6"
        animate={{ strokeDashoffset: [28, 0] }}
        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
      />
      <motion.path
        d="M186 48 L190 56 L198 60 L190 64 L186 72 L182 64 L174 60 L182 56 Z"
        fill="#D5FF40"
        stroke="#0F172A"
        strokeWidth="1.8"
        animate={{ scale: [0.8, 1.2, 0.8] }}
        transition={{ duration: 1.6, repeat: Infinity }}
        style={{ originX: "186px", originY: "60px" }}
      />

      {/* Right Creator Frame Matching Pose */}
      <motion.g
        animate={{ y: [0, -4, 0] }}
        transition={{ duration: 1.9, repeat: Infinity, ease: "easeInOut" }}
      >
        <rect x="262" y="24" width="78" height="110" rx="15" fill="#ECFCCB" stroke="#0F172A" strokeWidth="3.2" />
        <circle cx="301" cy="64" r="15" fill="#FDBA8C" stroke="#0F172A" strokeWidth="2.8" />
        <path d="M286 60 C287 46, 314 45, 316 59 Z" fill="#0F172A" />
        <circle cx="296" cy="64" r="2" fill="#0F172A" />
        <circle cx="306" cy="64" r="2" fill="#0F172A" />
        <path d="M296 70 Q301 75, 306 70" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="282" y="82" width="38" height="36" rx="11" fill="#D5FF40" stroke="#0F172A" strokeWidth="2.8" />
      </motion.g>
    </svg>
  );
}

function CartoonSnapTransition() {
  return (
    <svg viewBox="0 0 380 156" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
      {/* Motion whip-pan arcs */}
      <motion.path
        d="M58 78 Q190 22, 322 78"
        stroke="#C084FC"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="12 8"
        animate={{ strokeDashoffset: [40, 0] }}
        transition={{ duration: 0.85, repeat: Infinity, ease: "linear" }}
      />
      {/* Cartoon creator snapping palm toward lens */}
      <motion.g
        animate={{ x: [-8, 10, -8], rotate: [-4, 4, -4] }}
        transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
        style={{ originX: "190px", originY: "90px" }}
      >
        <rect x="158" y="82" width="64" height="58" rx="18" fill="#A855F7" stroke="#0F172A" strokeWidth="3.2" />
        <circle cx="190" cy="56" r="22" fill="#FDBA8C" stroke="#0F172A" strokeWidth="3.2" />
        <path d="M168 51 C170 33, 208 32, 212 49 Z" fill="#0F172A" />
        <circle cx="183" cy="56" r="2.4" fill="#0F172A" />
        <circle cx="198" cy="56" r="2.4" fill="#0F172A" />
        <path d="M184 64 Q190 70, 197 64" stroke="#0F172A" strokeWidth="2.4" strokeLinecap="round" />

        {/* Big comic palm-cover snap hand */}
        <motion.g
          animate={{ scale: [0.9, 1.18, 0.9] }}
          transition={{ duration: 1.1, repeat: Infinity }}
          style={{ originX: "242px", originY: "78px" }}
        >
          <circle cx="242" cy="78" r="15" fill="#FDBA8C" stroke="#0F172A" strokeWidth="3" />
          <path d="M262 64 L274 56 M266 78 L279 78 M262 92 L274 100" stroke="#D5FF40" strokeWidth="3" strokeLinecap="round" />
        </motion.g>
      </motion.g>
    </svg>
  );
}

function CartoonTravelVlog() {
  return (
    <svg viewBox="0 0 380 156" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
      {/* Scenic moving clouds & horizon */}
      <motion.g
        animate={{ x: [0, -18, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      >
        <rect x="44" y="24" width="44" height="14" rx="7" fill="#FFFFFF" opacity="0.22" />
        <rect x="276" y="30" width="52" height="14" rx="7" fill="#FFFFFF" opacity="0.18" />
      </motion.g>
      <circle cx="316" cy="40" r="16" fill="#FDE047" opacity="0.85" />
      <path d="M14 134 L96 84 L168 122 L248 76 L366 134 Z" fill="#065F46" opacity="0.45" />

      {/* Walking cartoon vlogger holding phone gimbal */}
      <motion.g
        animate={{ y: [0, -5, 0], x: [-4, 6, -4] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
      >
        <rect x="148" y="82" width="52" height="54" rx="16" fill="#34D399" stroke="#0F172A" strokeWidth="3.2" />
        <circle cx="174" cy="58" r="21" fill="#FDBA8C" stroke="#0F172A" strokeWidth="3.2" />
        <path d="M153 54 C155 36, 192 35, 195 52 Z" fill="#0F172A" />
        <circle cx="169" cy="58" r="2.3" fill="#0F172A" />
        <circle cx="182" cy="58" r="2.3" fill="#0F172A" />
        <path d="M170 65 Q176 70, 182 65" stroke="#0F172A" strokeWidth="2.3" strokeLinecap="round" />

        {/* Extended arm holding phone vlog stick */}
        <path d="M198 98 L244 82" stroke="#0F172A" strokeWidth="10" strokeLinecap="round" />
        <path d="M198 98 L244 82" stroke="#34D399" strokeWidth="6" strokeLinecap="round" />
        <rect x="242" y="54" width="22" height="36" rx="5" fill="#0F172A" stroke="#D5FF40" strokeWidth="2.2" />
        <circle cx="253" cy="62" r="2.5" fill="#FF3B5C" className="animate-pulse" />
      </motion.g>
    </svg>
  );
}

export default function PrompterCartoonStage({
  templateId,
  activeLine,
  activeCue,
  waitingForPhone = false,
  analyzingRef = false,
}: PrompterCartoonStageProps) {
  const meta = STAGE_META[templateId] || STAGE_META.talking_head;

  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-2xl border border-white/[0.11] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_28px_rgba(0,0,0,0.45)]"
      style={{ background: meta.bg }}
    >
      {/* Subtle halftone dot texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.14) 1px, transparent 1px)",
          backgroundSize: "14px 14px",
        }}
      />

      {/* Top badge bar */}
      <div className="relative z-10 flex items-center justify-between gap-2 mb-1">
        <span
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-0.5 mono text-[9px] font-extrabold tracking-wider"
          style={{ color: meta.accent }}
        >
          <span
            className="size-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: meta.accent }}
          />
          {analyzingRef ? "CLONING STYLE..." : waitingForPhone ? "PHONE LIVE" : meta.badge}
        </span>
        <span className="text-[10px] text-neutral-300 font-medium truncate">{meta.tip}</span>
      </div>

      {/* Live 2D Cartoon Character Stage */}
      <div className="relative z-10 h-[126px] sm:h-[138px] w-full flex items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={templateId}
            initial={{ opacity: 0, scale: 0.95, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -6 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="w-full h-full max-w-[380px]"
          >
            {templateId === "talking_head" && <CartoonTalkingHead />}
            {templateId === "reference_clone" && <CartoonReferenceClone />}
            {templateId === "transition_reel" && <CartoonSnapTransition />}
            {templateId === "travel_vlog" && <CartoonTravelVlog />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Active Beat Teleprompter Preview Strip (follows zerolens-teleprompter-director) */}
      {activeLine && (
        <div className="relative z-10 mt-1 rounded-xl border border-white/[0.08] bg-black/55 backdrop-blur-md px-2.5 py-1.5">
          <p className="text-[11.5px] font-semibold text-white leading-snug line-clamp-1">
            “{activeLine}”
          </p>
          {activeCue && (
            <p className="mt-0.5 font-mono text-[9.5px] text-[#D5FF40] truncate">
              [{activeCue}]
            </p>
          )}
        </div>
      )}
    </div>
  );
}
