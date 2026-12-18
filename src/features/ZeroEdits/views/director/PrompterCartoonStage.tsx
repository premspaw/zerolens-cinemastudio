"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import type { DirectorTemplateId } from "../DirectorView";

interface PrompterCartoonStageProps {
  templateId: DirectorTemplateId;
  activeLine?: string;
  activeCue?: string;
  waitingForPhone?: boolean;
  analyzingRef?: boolean;
}

const STAGE_THEME: Record<
  DirectorTemplateId,
  { accent: string; shirt: string; badge: string; tip: string }
> = {
  talking_head: {
    accent: "#D5FF40",
    shirt: "#38BDF8",
    badge: "45° PHONE · EYE LOCK",
    tip: "Keep your phone at a 45° angle · soft key light",
  },
  reference_clone: {
    accent: "#5CE1E6",
    shirt: "#818CF8",
    badge: "STYLE MIRROR",
    tip: "Match reference framing & 45° lens angle",
  },
  transition_reel: {
    accent: "#FFD074",
    shirt: "#FB7185",
    badge: "SNAP CUTS",
    tip: "Palm cover at beat end · clean whip-pan",
  },
  travel_vlog: {
    accent: "#FF7A90",
    shirt: "#34D399",
    badge: "SCENIC POV",
    tip: "Keep phone angled 45° · show wide backdrop",
  },
};

export default function PrompterCartoonStage({
  templateId,
  activeLine,
  waitingForPhone = false,
  analyzingRef = false,
}: PrompterCartoonStageProps) {
  const [excited, setExcited] = useState(false);
  const theme = STAGE_THEME[templateId] || STAGE_THEME.talking_head;

  return (
    <div
      onMouseEnter={() => setExcited(true)}
      onMouseLeave={() => setExcited(false)}
      onClick={() => setExcited((v) => !v)}
      className="relative shrink-0 overflow-hidden rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#171C2A] via-[#111521] to-[#0B0E16] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] cursor-pointer select-none"
    >
      {/* Top minimal status pill */}
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[9.5px] font-bold tracking-wider uppercase"
          style={{
            borderColor: `${theme.accent}55`,
            background: `${theme.accent}18`,
            color: theme.accent,
          }}
        >
          <span
            className="size-1.5 rounded-full"
            style={{ background: waitingForPhone ? "#00FF87" : theme.accent }}
          />
          {waitingForPhone ? "LISTENING FOR PHONE" : analyzingRef ? "ANALYZING STYLE" : theme.badge}
        </span>
        <span className="truncate text-[10.5px] font-medium text-[#9EA3B5]">
          {theme.tip}
        </span>
      </div>

      {/* Illustrated 2D Studio Picture Scene (Voice / Remix Art Language) */}
      <div className="relative h-[168px] w-full overflow-hidden rounded-xl border border-white/[0.07] bg-gradient-to-b from-[#1B2235] via-[#141A29] to-[#0E121D]">
        <svg
          viewBox="0 0 420 180"
          className="h-full w-full"
          stroke="#191820"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {/* Warm ambient studio room wall & window glow */}
          <rect x="0" y="138" width="420" height="42" fill="#0B0E17" stroke="none" />
          <line x1="0" y1="138" x2="420" y2="138" stroke="#283046" strokeWidth="1.5" />

          {/* Soft framed studio wall picture & plant for cozy illustrated picture feel */}
          <rect x="82" y="24" width="44" height="34" rx="6" fill="#232B42" stroke="#333D59" strokeWidth="1.6" />
          <circle cx="96" cy="37" r="5" fill="#FFE28A" stroke="none" opacity="0.8" />
          <path d="M84 56 L98 42 L108 50 L116 44 L124 56 Z" fill="#478D91" stroke="none" opacity="0.7" />

          {/* Studio 45° Key Light Cone */}
          <path d="M58 26 L205 62 L182 146 L26 122 Z" fill="#FDE047" opacity="0.1" stroke="none" />

          {/* Softbox Studio Light (Left) */}
          <g>
            <path d="M36 78 V146 M22 146 H50" stroke="#6F7A94" strokeWidth="3.2" />
            <g transform="rotate(-14 38 54)">
              <rect x="20" y="34" width="34" height="40" rx="8" fill="#FFF9E6" />
              <circle cx="37" cy="54" r="8" fill="#FFD074" stroke="none" />
            </g>
          </g>

          {/* Ground shadows */}
          <ellipse cx="164" cy="148" rx="46" ry="6" fill="#000" opacity="0.4" stroke="none" />
          <ellipse cx="322" cy="148" rx="34" ry="5" fill="#000" opacity="0.4" stroke="none" />

          {/* 2D Illustrated Creator Character */}
          <motion.g
            animate={{ y: excited ? [-3, -7, -3] : [0, -3.5, 0] }}
            transition={{ duration: excited ? 0.9 : 2.2, repeat: Infinity, ease: "easeInOut" }}
          >
            {/* Torso / Studio Hoodie */}
            <path
              d="M124 146 Q126 94 164 94 Q202 94 204 146 Z"
              fill={theme.shirt}
            />
            {/* Hoodie collar & drawstrings */}
            <path d="M148 96 Q164 108 180 96" fill="#FFFAF0" />
            <path d="M155 103 V122 M173 103 V122" fill="none" stroke="#FFFAF0" strokeWidth="2.4" />

            {/* Expressive Animated Hand Gesturing */}
            <motion.g
              animate={{ rotate: excited ? [-14, 18, -14] : [-6, 10, -6] }}
              transition={{ duration: excited ? 0.75 : 1.6, repeat: Infinity, ease: "easeInOut" }}
              style={{ originX: "198px", originY: "112px" }}
            >
              <path d="M196 112 Q214 108 224 90" fill="none" stroke="#191820" strokeWidth="11" />
              <path d="M196 112 Q214 108 224 90" fill="none" stroke={theme.shirt} strokeWidth="6" />
              <circle cx="226" cy="86" r="7.5" fill="#FFD0A0" />
            </motion.g>

            {/* Neck */}
            <rect x="155" y="78" width="18" height="19" rx="7" fill="#E8AC7E" />

            {/* Head */}
            <path
              d="M138 56 Q139 28 164 28 Q189 28 190 56 V64 Q188 86 164 88 Q140 86 138 64 Z"
              fill="#FFD0A0"
            />

            {/* Styled Hair */}
            <path
              d="M135 56 Q131 24 164 22 Q196 22 193 56 Q178 44 168 38 Q154 49 135 56 Z"
              fill="#2B2433"
            />
            {/* Hair shine */}
            <path d="M150 31 Q164 27 176 31" fill="none" stroke="#FFFFFF" strokeWidth="2" opacity="0.35" />

            {/* Expressive Eyes looking straight toward the 45° phone */}
            <circle cx="158" cy="58" r="3" fill="#191820" stroke="none" />
            <circle cx="174" cy="58" r="3" fill="#191820" stroke="none" />
            <circle cx="159" cy="57" r="1" fill="#FFFFFF" stroke="none" />
            <circle cx="175" cy="57" r="1" fill="#FFFFFF" stroke="none" />

            {/* Warm cheek tint */}
            <ellipse cx="149" cy="66" rx="4.5" ry="2.4" fill="#FF7A90" opacity="0.55" stroke="none" />
            <ellipse cx="182" cy="66" rx="4.5" ry="2.4" fill="#FF7A90" opacity="0.55" stroke="none" />

            {/* Animated Speaking Smile */}
            <motion.path
              d="M158 72 Q166 78 174 72"
              animate={{
                d: excited
                  ? ["M157 71 Q166 82 175 71", "M159 72 Q166 76 173 72", "M157 71 Q166 82 175 71"]
                  : ["M158 72 Q166 78 174 72", "M159 72 Q166 74 173 72", "M158 72 Q166 78 174 72"],
              }}
              transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
              fill="none"
              stroke="#191820"
              strokeWidth="2.6"
            />
          </motion.g>

          {/* Eye-Line Lock Beam from Creator Eyes to 45° Phone Lens */}
          <motion.line
            x1="186"
            y1="58"
            x2="294"
            y2="68"
            stroke={theme.accent}
            strokeWidth="2"
            strokeDasharray="5 5"
            animate={{ strokeDashoffset: [0, -20] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
          />

          {/* 45° Angle Guide Arc & Label */}
          <path
            d="M322 100 L356 100 M338 100 A18 18 0 0 0 332 86"
            fill="none"
            stroke={theme.accent}
            strokeWidth="1.8"
            opacity="0.8"
          />
          <text
            x="358"
            y="95"
            fill={theme.accent}
            stroke="none"
            fontSize="11"
            fontWeight="800"
            fontFamily="ui-monospace, SFMono-Regular, monospace"
          >
            45°
          </text>

          {/* Tripod + Smartphone Tilted Cleanly at 45° Angle */}
          <g>
            {/* Tripod stand */}
            <path d="M322 96 L300 148 M322 96 L344 148 M322 96 V144" stroke="#6F7A94" strokeWidth="3.2" />
            <circle cx="322" cy="94" r="5" fill="#2A3145" />

            {/* Phone Tilted at 45° */}
            <motion.g
              animate={{ rotate: excited ? [-42, -47, -42] : [-45, -43, -45] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
              style={{ originX: "322px", originY: "78px" }}
            >
              <rect x="302" y="42" width="40" height="68" rx="9" fill="#1E2436" stroke="#191820" strokeWidth="2.8" />
              <rect x="307" y="49" width="30" height="54" rx="5" fill={theme.accent} />
              {/* Teleprompter script lines inside phone screen */}
              <path d="M312 62 H332 M312 71 H328 M312 80 H331 M312 89 H323" stroke="#191820" strokeWidth="2.4" />
              {/* Camera lens + REC dot */}
              <circle cx="322" cy="46" r="2" fill="#FF3B5C" stroke="none" />
            </motion.g>
          </g>

          {/* Sparkle accent */}
          <path
            d="M254 24 Q255 31 262 32 Q255 33 254 40 Q253 33 246 32 Q253 31 254 24 Z"
            fill="#FFF9E6"
            stroke="none"
          />
        </svg>
      </div>

      {/* Minimal 1-Line Live Active Beat Caption */}
      {activeLine && (
        <p className="mt-2 truncate rounded-lg bg-[#0A0C12] px-2.5 py-1.5 text-[11px] font-medium text-[#D2D6E2]">
          <span className="mr-1.5 font-mono text-[10px] font-bold" style={{ color: theme.accent }}>
            LIVE
          </span>
          {activeLine}
        </p>
      )}
    </div>
  );
}
