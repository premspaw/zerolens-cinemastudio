import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../lib/utils';

const SKETCH_SCENES = [
  {
    id: 'copy',
    pill: 'Copying Motion',
    accent: '#38BDF8',
    caption: 'Lifting movement & camera path from your clip',
  },
  {
    id: 'paste',
    pill: 'Pasting Subject',
    accent: '#D5FF40',
    caption: 'Placing your subject onto the live motion path',
  },
  {
    id: 'transfer',
    pill: 'Transferring Motion',
    accent: '#C084FC',
    caption: 'Syncing pose, lighting & expression frame by frame',
  },
  {
    id: 'polish',
    pill: 'Final Polish',
    accent: '#34D399',
    caption: 'Blending shadows, detail & final cinema grade',
  },
];

function SketchCopyMotion({ sourceThumb }) {
  return (
    <svg viewBox="0 0 420 200" fill="none" className="w-full h-full" aria-hidden="true">
      {/* Left hand-drawn source frame */}
      <motion.rect
        x="34"
        y="34"
        width="104"
        height="132"
        rx="14"
        stroke="#38BDF8"
        strokeWidth="2.4"
        strokeDasharray="7 5"
        fill="rgba(56,189,248,0.06)"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
      />
      {/* Hand-drawn stick/figure dancing inside left frame */}
      <motion.g
        animate={{ y: [0, -4, 0], rotate: [-2, 3, -2] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        style={{ originX: '86px', originY: '100px' }}
      >
        <circle cx="86" cy="64" r="11" stroke="#E0F2FE" strokeWidth="2.5" />
        <path
          d="M86 76 C85 92, 87 104, 86 116 M64 90 C74 84, 96 82, 108 92 M86 116 C78 128, 74 140, 70 148 M86 116 C95 128, 100 138, 106 146"
          stroke="#E0F2FE"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Motion joint dots */}
        {[[86, 64], [64, 90], [108, 92], [86, 116], [70, 148], [106, 146]].map(([cx, cy], i) => (
          <motion.circle
            key={i}
            cx={cx}
            cy={cy}
            r="3.4"
            fill="#D5FF40"
            animate={{ scale: [0.85, 1.35, 0.85], opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 1.4, delay: i * 0.14, repeat: Infinity }}
          />
        ))}
      </motion.g>

      {/* Hand-drawn curved dashed copy arrow sweeping across */}
      <motion.path
        d="M150 96 C188 52, 232 52, 268 92"
        stroke="#D5FF40"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeDasharray="8 6"
        initial={{ pathLength: 0, opacity: 0.3 }}
        animate={{ pathLength: [0, 1, 1], opacity: [0.4, 1, 0.85] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.path
        d="M259 83 L271 94 L256 97"
        stroke="#D5FF40"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        animate={{ x: [0, 3, 0] }}
        transition={{ duration: 1.8, repeat: Infinity }}
      />

      {/* Floating hand-drawn copy sparkles */}
      <motion.path
        d="M208 42 L211 50 L219 53 L211 56 L208 64 L205 56 L197 53 L205 50 Z"
        fill="#D5FF40"
        animate={{ scale: [0.7, 1.15, 0.7], rotate: [0, 18, 0] }}
        transition={{ duration: 1.9, repeat: Infinity }}
        style={{ originX: '208px', originY: '53px' }}
      />

      {/* Right hand-drawn clipboard / motion blueprint */}
      <rect
        x="282"
        y="34"
        width="104"
        height="132"
        rx="14"
        stroke="#D5FF40"
        strokeWidth="2.4"
        fill="rgba(213,255,64,0.06)"
      />
      {/* Clipboard top clip */}
      <rect x="314" y="26" width="40" height="14" rx="5" fill="#141926" stroke="#D5FF40" strokeWidth="2" />
      {/* Copied motion waves appearing inside clipboard */}
      {[72, 98, 124].map((y, idx) => (
        <motion.path
          key={y}
          d={`M300 ${y} Q318 ${y - 10}, 334 ${y} T368 ${y}`}
          stroke={idx === 1 ? '#D5FF40' : '#38BDF8'}
          strokeWidth="2.4"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: [0, 1, 1] }}
          transition={{ duration: 1.6, delay: idx * 0.25, repeat: Infinity }}
        />
      ))}
      {sourceThumb && (
        <text x="86" y="182" textAnchor="middle" fill="#7DD3FC" fontSize="9.5" fontWeight="700" fontFamily="monospace">
          SOURCE CLIP
        </text>
      )}
    </svg>
  );
}

function SketchPasteSubject() {
  return (
    <svg viewBox="0 0 420 200" fill="none" className="w-full h-full" aria-hidden="true">
      {/* Hand-drawn polaroid card dropping in */}
      <motion.g
        animate={{ y: [-6, 2, -6], rotate: [-4, 2, -4] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        style={{ originX: '108px', originY: '98px' }}
      >
        <rect x="52" y="36" width="112" height="126" rx="12" fill="#131926" stroke="#D5FF40" strokeWidth="2.5" />
        <rect x="64" y="48" width="88" height="84" rx="8" fill="rgba(213,255,64,0.08)" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
        {/* Cute hand-drawn smiling portrait inside polaroid */}
        <circle cx="108" cy="78" r="14" stroke="#F8FAFC" strokeWidth="2.4" />
        <circle cx="103" cy="75" r="1.8" fill="#D5FF40" />
        <circle cx="113" cy="75" r="1.8" fill="#D5FF40" />
        <path d="M103 83 Q108 88, 113 83" stroke="#D5FF40" strokeWidth="2" strokeLinecap="round" />
        <path d="M84 126 C87 106, 129 106, 132 126" stroke="#F8FAFC" strokeWidth="2.4" strokeLinecap="round" />
        {/* Tape strip at top */}
        <rect x="90" y="28" width="36" height="12" rx="3" fill="rgba(253,224,71,0.35)" stroke="#FDE047" strokeWidth="1.4" transform="rotate(-6 108 34)" />
      </motion.g>

      {/* Hand-drawn paste swoosh + comic bursts */}
      <motion.path
        d="M174 102 C204 82, 224 118, 256 96"
        stroke="#38BDF8"
        strokeWidth="2.8"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: [0, 1, 1] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.path
        d="M248 88 L260 95 L249 104"
        stroke="#38BDF8"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Target scene frame receiving the pasted subject */}
      <rect x="272" y="34" width="112" height="132" rx="14" fill="rgba(56,189,248,0.07)" stroke="#38BDF8" strokeWidth="2.4" />
      <motion.g
        animate={{ scale: [0.92, 1.04, 0.92] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        style={{ originX: '328px', originY: '100px' }}
      >
        <circle cx="328" cy="70" r="12" stroke="#D5FF40" strokeWidth="2.6" />
        <path
          d="M328 82 L328 118 M306 94 Q328 84, 350 94 M328 118 L314 146 M328 118 L342 146"
          stroke="#D5FF40"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        {/* Comic pop rays */}
        <path d="M294 54 L286 46 M362 54 L370 46 M364 114 L374 118 M292 114 L282 118" stroke="#FDE047" strokeWidth="2.2" strokeLinecap="round" />
      </motion.g>
    </svg>
  );
}

function SketchTransferFlow() {
  return (
    <svg viewBox="0 0 420 200" fill="none" className="w-full h-full" aria-hidden="true">
      {/* Hand-drawn filmstrip rail across the bottom */}
      <path d="M24 166 H396" stroke="rgba(255,255,255,0.18)" strokeWidth="2" strokeDasharray="6 6" />

      {/* Three ghost motion keyframes morphing left -> right */}
      {[
        { x: 74, opacity: 0.38, stroke: '#38BDF8', shift: -6 },
        { x: 210, opacity: 0.72, stroke: '#C084FC', shift: 0 },
        { x: 342, opacity: 1, stroke: '#D5FF40', shift: 6 },
      ].map((f, idx) => (
        <motion.g
          key={f.x}
          animate={{ y: [0, idx === 1 ? -8 : -4, 0], x: [0, f.shift * 0.4, 0] }}
          transition={{ duration: 1.9, delay: idx * 0.25, repeat: Infinity, ease: 'easeInOut' }}
        >
          <rect
            x={f.x - 42}
            y="38"
            width="84"
            height="112"
            rx="13"
            stroke={f.stroke}
            strokeOpacity={f.opacity}
            strokeWidth="2.3"
            fill={`rgba(255,255,255,${idx === 2 ? 0.06 : 0.02})`}
          />
          <circle cx={f.x} cy="68" r="10" stroke={f.stroke} strokeOpacity={f.opacity} strokeWidth="2.4" />
          <path
            d={
              idx === 0
                ? `M${f.x} 79 L${f.x - 2} 112 M${f.x - 18} 96 L${f.x + 16} 86 M${f.x - 2} 112 L${f.x - 14} 136 M${f.x - 2} 112 L${f.x + 12} 134`
                : idx === 1
                ? `M${f.x} 79 L${f.x} 110 M${f.x - 20} 84 L${f.x + 20} 84 M${f.x} 110 L${f.x - 16} 134 M${f.x} 110 L${f.x + 16} 136`
                : `M${f.x} 79 L${f.x + 2} 112 M${f.x - 16} 86 L${f.x + 20} 78 M${f.x + 2} 112 L${f.x - 10} 136 M${f.x + 2} 112 L${f.x + 16} 132`
            }
            stroke={f.stroke}
            strokeOpacity={f.opacity}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </motion.g>
      ))}

      {/* Kinetic speed lines connecting the poses */}
      {[72, 102, 130].map((y, idx) => (
        <motion.path
          key={y}
          d={`M124 ${y} Q166 ${y - 6}, 290 ${y}`}
          stroke={idx === 1 ? '#D5FF40' : '#C084FC'}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="10 8"
          animate={{ strokeDashoffset: [36, 0] }}
          transition={{ duration: 1.1, repeat: Infinity, ease: 'linear' }}
        />
      ))}
    </svg>
  );
}

function SketchFinalPolish() {
  return (
    <svg viewBox="0 0 420 200" fill="none" className="w-full h-full" aria-hidden="true">
      {/* Hand-drawn cinema clapperboard */}
      <g>
        <motion.g
          animate={{ rotate: [-14, 0, -14] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '140px', originY: '76px' }}
        >
          <rect x="140" y="54" width="140" height="22" rx="6" fill="#162030" stroke="#34D399" strokeWidth="2.4" />
          <path d="M164 54 L154 76 M192 54 L182 76 M220 54 L210 76 M248 54 L238 76" stroke="#D5FF40" strokeWidth="2.4" />
        </motion.g>
        <rect x="140" y="76" width="140" height="82" rx="10" fill="rgba(52,211,153,0.08)" stroke="#34D399" strokeWidth="2.4" />
        {/* Play triangle inside clapper */}
        <motion.path
          d="M198 102 L228 118 L198 134 Z"
          fill="#D5FF40"
          animate={{ scale: [0.92, 1.08, 0.92] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          style={{ originX: '210px', originY: '118px' }}
        />
      </g>
      {/* Hand-drawn stars popping around */}
      {[
        { x: 96, y: 66, s: 1 },
        { x: 324, y: 64, s: 1.1 },
        { x: 312, y: 142, s: 0.85 },
        { x: 108, y: 138, s: 0.85 },
      ].map((st, idx) => (
        <motion.path
          key={idx}
          d={`M${st.x} ${st.y - 11 * st.s} L${st.x + 3 * st.s} ${st.y - 3 * st.s} L${st.x + 11 * st.s} ${st.y} L${st.x + 3 * st.s} ${st.y + 3 * st.s} L${st.x} ${st.y + 11 * st.s} L${st.x - 3 * st.s} ${st.y + 3 * st.s} L${st.x - 11 * st.s} ${st.y} L${st.x - 3 * st.s} ${st.y - 3 * st.s} Z`}
          fill={idx % 2 === 0 ? '#D5FF40' : '#34D399'}
          animate={{ scale: [0.65, 1.2, 0.65], opacity: [0.45, 1, 0.45] }}
          transition={{ duration: 1.7, delay: idx * 0.25, repeat: Infinity }}
          style={{ originX: `${st.x}px`, originY: `${st.y}px` }}
        />
      ))}
    </svg>
  );
}

export function MotionTransferLiveStage({
  activeFiveIdx = 0,
  mode = 'motion',
  subjectThumb = '',
  sourceVideoThumb = '',
  engineLabel = 'MAYA',
}) {
  // Gently cycle through the 4 hand-drawn scenes while rendering so the preview feels alive
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 3600);
    return () => clearInterval(id);
  }, []);

  // Anchor to the active pipeline stage, then cycle through scenes during long render
  const sceneIdx = activeFiveIdx <= 1 ? activeFiveIdx : (activeFiveIdx + tick) % SKETCH_SCENES.length;
  const scene = SKETCH_SCENES[Math.max(0, Math.min(SKETCH_SCENES.length - 1, sceneIdx))];

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-[#D5FF40]/25 bg-[#070A12] p-3.5 sm:p-4"
      style={{
        backgroundImage:
          'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)',
        backgroundSize: '18px 18px',
      }}
    >
      {/* Soft ambient stage glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-80 h-32 rounded-full blur-3xl opacity-30"
        style={{ background: scene.accent }}
      />

      {/* Top micro bar: active hand-drawn stage pill + attached thumbnails */}
      <div className="relative z-10 flex items-center justify-between gap-2 mb-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/55 px-2.5 py-1">
          <span
            className="size-2 rounded-full animate-pulse"
            style={{ backgroundColor: scene.accent, boxShadow: `0 0 10px ${scene.accent}` }}
          />
          <span className="text-[11px] font-extrabold tracking-tight text-white">
            {mode === 'object' && scene.id === 'paste' ? 'Swapping Object' : scene.pill}
          </span>
          <span className="text-[10px] font-mono text-neutral-400">· {engineLabel}</span>
        </div>

        {/* Attached user asset mini-chips */}
        {subjectThumb && (
          <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/55 p-0.5 pr-2">
            <img
              src={subjectThumb}
              alt="Subject"
              className="size-5 rounded-full object-cover border border-[#D5FF40]/60"
            />
            <span className="text-[10px] font-bold text-[#D5FF40]">Locked</span>
          </div>
        )}
      </div>

      {/* Hand-drawn animated stage illustration */}
      <div className="relative z-10 h-[155px] sm:h-[185px] w-full flex items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={scene.id}
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -6 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="w-full h-full max-w-[420px]"
          >
            {scene.id === 'copy' && <SketchCopyMotion sourceThumb={sourceVideoThumb} />}
            {scene.id === 'paste' && <SketchPasteSubject />}
            {scene.id === 'transfer' && <SketchTransferFlow />}
            {scene.id === 'polish' && <SketchFinalPolish />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom caption + 4-dot story indicator */}
      <div className="relative z-10 flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
        <p className="text-[11px] font-medium text-neutral-300 truncate">{scene.caption}</p>
        <div className="flex items-center gap-1 shrink-0">
          {SKETCH_SCENES.map((s, i) => (
            <span
              key={s.id}
              className={cn(
                'h-1.5 rounded-full transition-all duration-300',
                i === sceneIdx ? 'w-5 bg-[#D5FF40]' : 'w-1.5 bg-white/20'
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Compact hand-drawn animated mini-graphic for in-progress Remix Gallery cards
 * (replaces plain grey "processing" text).
 */
export function MotionCardGeneratingArt({ mode = 'motion_transfer' }) {
  return (
    <div
      className="relative w-full h-full flex flex-col items-center justify-center gap-2 bg-[#080C15] p-3 overflow-hidden"
      style={{
        backgroundImage: 'radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px)',
        backgroundSize: '12px 12px',
      }}
    >
      <svg viewBox="0 0 120 76" fill="none" className="w-24 h-16" aria-hidden="true">
        <rect x="6" y="10" width="38" height="54" rx="8" stroke="#38BDF8" strokeWidth="2" strokeDasharray="4 3" />
        <motion.g
          animate={{ y: [0, -3, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <circle cx="25" cy="26" r="5" stroke="#E0F2FE" strokeWidth="2" />
          <path d="M25 31 L25 46 M16 37 L34 35 M25 46 L18 57 M25 46 L32 57" stroke="#E0F2FE" strokeWidth="2" strokeLinecap="round" />
        </motion.g>
        <motion.path
          d="M48 38 Q60 22, 72 38"
          stroke="#D5FF40"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray="4 4"
          animate={{ strokeDashoffset: [16, 0] }}
          transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
        />
        <rect x="76" y="10" width="38" height="54" rx="8" stroke="#D5FF40" strokeWidth="2" fill="rgba(213,255,64,0.06)" />
        <motion.circle
          cx="95"
          cy="37"
          r="9"
          stroke="#D5FF40"
          strokeWidth="2"
          strokeDasharray="16 10"
          animate={{ rotate: 360 }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
          style={{ originX: '95px', originY: '37px' }}
        />
      </svg>
      <span className="text-[10px] font-extrabold tracking-tight text-[#D5FF40]">
        {mode === 'object_swap' ? 'Swapping...' : 'Transferring...'}
      </span>
    </div>
  );
}
