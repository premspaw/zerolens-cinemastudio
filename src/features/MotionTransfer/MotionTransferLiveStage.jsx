import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../lib/utils';

const CARTOON_SCENES = [
  {
    id: 'copy',
    pill: 'Copying Motion',
    accent: '#38BDF8',
    stageBg: 'linear-gradient(135deg, #101A2E 0%, #0B1220 55%, #111827 100%)',
    halo: '#38BDF8',
    caption: 'Capturing rhythm, pose & camera flow from your clip',
  },
  {
    id: 'paste',
    pill: 'Pasting Subject',
    accent: '#D5FF40',
    stageBg: 'linear-gradient(135deg, #161E14 0%, #0D1318 55%, #131926 100%)',
    halo: '#D5FF40',
    caption: 'Dropping your character right onto the live motion path',
  },
  {
    id: 'transfer',
    pill: 'Transferring Motion',
    accent: '#C084FC',
    stageBg: 'linear-gradient(135deg, #1D1430 0%, #0F1222 55%, #121828 100%)',
    halo: '#C084FC',
    caption: 'Animating every frame with pose, light & expression sync',
  },
  {
    id: 'polish',
    pill: 'Final Polish',
    accent: '#34D399',
    stageBg: 'linear-gradient(135deg, #0E221D 0%, #0B1419 55%, #101824 100%)',
    halo: '#34D399',
    caption: 'Adding final shadows, crisp detail & cinema color grade',
  },
];

/**
 * Shared reusable SVG sticker die-cut filter + comic sparkle helper
 */
function StickerDefs({ id, halo }) {
  return (
    <defs>
      <filter id={id} x="-20%" y="-20%" width="140%" height="140%">
        <feMorphology in="SourceAlpha" operator="dilate" radius="4" result="dilated" />
        <feFlood floodColor={halo} floodOpacity="0.92" result="haloColor" />
        <feComposite in="haloColor" in2="dilated" operator="in" result="stickerEdge" />
        <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#020617" floodOpacity="0.5" />
        <feMerge>
          <feMergeNode in="stickerEdge" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
}

/**
 * Scene 1: 2D Cartoon Dancer in Cyan Hoodie + MoCap Dots -> Motion Blueprint Card
 */
function CartoonCopyMotion({ sourceThumb }) {
  return (
    <svg viewBox="0 0 420 205" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
      <StickerDefs id="mtStickerCopy" halo="#FFFFFF" />

      {/* Ground floor shadow */}
      <ellipse cx="96" cy="176" rx="46" ry="7" fill="#000000" opacity="0.38" />
      <ellipse cx="332" cy="174" rx="44" ry="7" fill="#000000" opacity="0.35" />

      {/* Left pastel-framed studio monitor */}
      <rect
        x="26"
        y="24"
        width="140"
        height="148"
        rx="20"
        fill="#E0F2FE"
        stroke="#0F172A"
        strokeWidth="3.5"
      />
      <rect
        x="34"
        y="32"
        width="124"
        height="132"
        rx="14"
        fill="#F8FAFC"
        stroke="#38BDF8"
        strokeWidth="2"
        strokeDasharray="6 4"
      />

      {/* Bouncy 2D Cartoon Character Grooving */}
      <motion.g
        filter="url(#mtStickerCopy)"
        animate={{ y: [0, -6, 0], rotate: [-2.5, 3, -2.5] }}
        transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}
        style={{ originX: '96px', originY: '112px' }}
      >
        {/* Back arm waving */}
        <motion.path
          d="M78 96 C62 88, 52 78, 50 66"
          stroke="#0F172A"
          strokeWidth="12"
          strokeLinecap="round"
          animate={{ rotate: [-8, 10, -8] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '78px', originY: '96px' }}
        />
        <motion.path
          d="M78 96 C62 88, 52 78, 50 66"
          stroke="#38BDF8"
          strokeWidth="7.5"
          strokeLinecap="round"
          animate={{ rotate: [-8, 10, -8] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '78px', originY: '96px' }}
        />
        <circle cx="49" cy="64" r="5.5" fill="#FDBA8C" stroke="#0F172A" strokeWidth="2.4" />

        {/* Legs & chunky white sneakers */}
        <path d="M88 124 L76 150" stroke="#0F172A" strokeWidth="11" strokeLinecap="round" />
        <path d="M88 124 L76 150" stroke="#1E293B" strokeWidth="6.5" strokeLinecap="round" />
        <rect x="64" y="147" width="20" height="9" rx="4.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />

        <path d="M104 124 L117 148" stroke="#0F172A" strokeWidth="11" strokeLinecap="round" />
        <path d="M104 124 L117 148" stroke="#1E293B" strokeWidth="6.5" strokeLinecap="round" />
        <rect x="108" y="145" width="20" height="9" rx="4.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />

        {/* Hoodie torso */}
        <rect x="76" y="84" width="40" height="44" rx="14" fill="#38BDF8" stroke="#0F172A" strokeWidth="3" />
        <path d="M88 92 V106 M104 92 V106" stroke="#E0F2FE" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="85" y="108" width="22" height="12" rx="5" fill="#0284C7" stroke="#0F172A" strokeWidth="2" />

        {/* Front arm pointing out */}
        <path d="M114 95 C128 92, 138 82, 143 72" stroke="#0F172A" strokeWidth="12" strokeLinecap="round" />
        <path d="M114 95 C128 92, 138 82, 143 72" stroke="#38BDF8" strokeWidth="7.5" strokeLinecap="round" />
        <circle cx="144" cy="70" r="5.5" fill="#FDBA8C" stroke="#0F172A" strokeWidth="2.4" />

        {/* Cute cartoon head & hair */}
        <circle cx="96" cy="64" r="18" fill="#FDBA8C" stroke="#0F172A" strokeWidth="3" />
        {/* Stylish swept cartoon hair */}
        <path
          d="M78 60 C78 44, 110 40, 115 56 C110 52, 98 52, 86 58 Z"
          fill="#0F172A"
          stroke="#0F172A"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Expressive eyes, blush & happy grin */}
        <circle cx="90" cy="64" r="2.3" fill="#0F172A" />
        <circle cx="103" cy="64" r="2.3" fill="#0F172A" />
        <ellipse cx="85" cy="69" rx="3" ry="1.7" fill="#FB7185" opacity="0.65" />
        <ellipse cx="107" cy="69" rx="3" ry="1.7" fill="#FB7185" opacity="0.65" />
        <path d="M91 71 Q96.5 76, 102 71" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />

        {/* Glowing lime motion-capture tracker dots */}
        {[
          [96, 64],
          [49, 64],
          [144, 70],
          [96, 104],
          [76, 150],
          [117, 148],
        ].map(([cx, cy], i) => (
          <motion.circle
            key={i}
            cx={cx}
            cy={cy}
            r="3.6"
            fill="#D5FF40"
            stroke="#0F172A"
            strokeWidth="1.4"
            animate={{ scale: [0.85, 1.3, 0.85] }}
            transition={{ duration: 1.3, delay: i * 0.14, repeat: Infinity }}
          />
        ))}
      </motion.g>

      {/* Bold comic swoosh beam flying across */}
      <motion.path
        d="M174 96 C202 58, 236 58, 266 92"
        stroke="#D5FF40"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray="10 7"
        animate={{ strokeDashoffset: [34, 0] }}
        transition={{ duration: 1.1, repeat: Infinity, ease: 'linear' }}
      />
      <motion.path
        d="M256 80 L270 94 L252 99"
        stroke="#D5FF40"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        animate={{ x: [0, 3, 0] }}
        transition={{ duration: 1.1, repeat: Infinity }}
      />

      {/* Comic star sparkle */}
      <motion.path
        d="M218 42 L222 51 L231 55 L222 59 L218 68 L214 59 L205 55 L214 51 Z"
        fill="#FDE047"
        stroke="#0F172A"
        strokeWidth="1.8"
        animate={{ scale: [0.8, 1.2, 0.8], rotate: [0, 15, 0] }}
        transition={{ duration: 1.8, repeat: Infinity }}
        style={{ originX: '218px', originY: '55px' }}
      />

      {/* Right chunky cartoon Motion Blueprint Clipboard */}
      <g>
        <rect
          x="278"
          y="30"
          width="110"
          height="138"
          rx="18"
          fill="#FEF9C3"
          stroke="#0F172A"
          strokeWidth="3.5"
        />
        <rect
          x="308"
          y="20"
          width="50"
          height="18"
          rx="7"
          fill="#D5FF40"
          stroke="#0F172A"
          strokeWidth="3"
        />
        <circle cx="333" cy="29" r="2.5" fill="#0F172A" />

        {/* Cartoon wavy motion curves drawing inside clipboard */}
        {[72, 102, 132].map((y, idx) => (
          <motion.path
            key={y}
            d={`M296 ${y} Q315 ${y - 12}, 333 ${y} T370 ${y}`}
            stroke={idx === 1 ? '#0F172A' : idx === 0 ? '#0284C7' : '#F97316'}
            strokeWidth="3.5"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: [0, 1, 1] }}
            transition={{ duration: 1.6, delay: idx * 0.25, repeat: Infinity }}
          />
        ))}
        <rect x="296" y="148" width="74" height="10" rx="5" fill="#0F172A" opacity="0.14" />
      </g>

      {sourceThumb && (
        <text x="96" y="191" textAnchor="middle" fill="#7DD3FC" fontSize="9.5" fontWeight="800" fontFamily="monospace">
          SOURCE CLIP
        </text>
      )}
    </svg>
  );
}

/**
 * Scene 2: Cute 2D Cartoon Character Leaping from Polaroid into Neon Stage
 */
function CartoonPasteSubject() {
  return (
    <svg viewBox="0 0 420 205" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
      <StickerDefs id="mtStickerPaste" halo="#D5FF40" />

      {/* Left tilted cartoon Polaroid with tape */}
      <motion.g
        animate={{ y: [-5, 3, -5], rotate: [-5, 1, -5] }}
        transition={{ duration: 2.3, repeat: Infinity, ease: 'easeInOut' }}
        style={{ originX: '104px', originY: '102px' }}
      >
        <rect x="44" y="34" width="120" height="136" rx="16" fill="#FFFFFF" stroke="#0F172A" strokeWidth="3.5" />
        <rect x="56" y="46" width="96" height="90" rx="10" fill="#FEF3C7" stroke="#0F172A" strokeWidth="2.5" />
        {/* Washi tape */}
        <rect
          x="84"
          y="24"
          width="42"
          height="15"
          rx="4"
          fill="#FDE047"
          stroke="#0F172A"
          strokeWidth="2.2"
          transform="rotate(-7 105 31)"
        />
        {/* Smiling cartoon portrait inside polaroid */}
        <circle cx="104" cy="84" r="20" fill="#FDBA8C" stroke="#0F172A" strokeWidth="3" />
        <path d="M84 80 C84 62, 120 60, 124 78 C116 72, 98 72, 84 80 Z" fill="#4F46E5" stroke="#0F172A" strokeWidth="2.4" />
        <circle cx="97" cy="84" r="2.5" fill="#0F172A" />
        <circle cx="111" cy="84" r="2.5" fill="#0F172A" />
        <path d="M98 92 Q104 98, 110 92" stroke="#0F172A" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M78 134 C82 110, 126 110, 130 134" fill="#A855F7" stroke="#0F172A" strokeWidth="3" />
        <rect x="64" y="148" width="54" height="8" rx="4" fill="#CBD5E1" />
      </motion.g>

      {/* Dynamic comic jump arc */}
      <motion.path
        d="M174 96 C204 52, 232 52, 260 92"
        stroke="#D5FF40"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray="9 7"
        animate={{ strokeDashoffset: [32, 0] }}
        transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
      />
      <path d="M250 82 L263 94 L247 98" stroke="#D5FF40" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />

      {/* Right vibrant stage card with character landed & celebrating */}
      <rect x="272" y="26" width="122" height="148" rx="20" fill="#ECFCCB" stroke="#0F172A" strokeWidth="3.5" />
      <rect x="280" y="34" width="106" height="132" rx="14" fill="#FFFFFF" stroke="#84CC16" strokeWidth="2" />

      <motion.g
        filter="url(#mtStickerPaste)"
        animate={{ y: [0, -7, 0], scale: [0.97, 1.04, 0.97] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        style={{ originX: '333px', originY: '110px' }}
      >
        {/* Arms raised cheering */}
        <path d="M316 96 L298 76 M350 96 L368 76" stroke="#0F172A" strokeWidth="11" strokeLinecap="round" />
        <path d="M316 96 L298 76 M350 96 L368 76" stroke="#A855F7" strokeWidth="6.5" strokeLinecap="round" />
        <circle cx="297" cy="74" r="5" fill="#FDBA8C" stroke="#0F172A" strokeWidth="2.2" />
        <circle cx="369" cy="74" r="5" fill="#FDBA8C" stroke="#0F172A" strokeWidth="2.2" />

        {/* Legs */}
        <path d="M324 126 L316 150 M342 126 L350 150" stroke="#0F172A" strokeWidth="10" strokeLinecap="round" />
        <path d="M324 126 L316 150 M342 126 L350 150" stroke="#1E293B" strokeWidth="6" strokeLinecap="round" />

        {/* Jacket */}
        <rect x="315" y="88" width="36" height="40" rx="13" fill="#A855F7" stroke="#0F172A" strokeWidth="3" />
        <circle cx="333" cy="68" r="16" fill="#FDBA8C" stroke="#0F172A" strokeWidth="3" />
        <path d="M317 64 C317 49, 346 47, 350 62 C342 58, 326 58, 317 64 Z" fill="#4F46E5" stroke="#0F172A" strokeWidth="2.2" />
        <circle cx="328" cy="68" r="2.2" fill="#0F172A" />
        <circle cx="339" cy="68" r="2.2" fill="#0F172A" />
        <path d="M328 74 Q333.5 79, 339 74" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
      </motion.g>

      {/* Comic pop bursts */}
      <path d="M290 48 L282 40 M376 48 L384 40 M378 112 L387 116" stroke="#F97316" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Scene 3: 3 Cel-Shaded Onion-Skin Cartoon Keyframes Mid-Action
 */
function CartoonTransferFlow() {
  const frames = [
    { x: 78, bg: '#DBEAFE', jacket: '#60A5FA', opacity: 0.65, tilt: -6, lift: -4 },
    { x: 210, bg: '#F3E8FF', jacket: '#C084FC', opacity: 0.88, tilt: 0, lift: -10 },
    { x: 342, bg: '#ECFCCB', jacket: '#D5FF40', opacity: 1, tilt: 5, lift: -5 },
  ];

  return (
    <svg viewBox="0 0 420 205" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
      <StickerDefs id="mtStickerFlow" halo="#FFFFFF" />

      {/* Studio filmstrip rail */}
      <rect x="20" y="168" width="380" height="12" rx="6" fill="#0F172A" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
      {[42, 86, 130, 174, 218, 262, 306, 350, 382].map((rx) => (
        <rect key={rx} x={rx} y="171.5" width="16" height="5" rx="2.5" fill="#D5FF40" opacity="0.45" />
      ))}

      {/* Kinetic cartoon speed trails */}
      {[68, 100, 132].map((y, idx) => (
        <motion.path
          key={y}
          d={`M122 ${y} Q210 ${y - 10}, 298 ${y}`}
          stroke={idx === 1 ? '#D5FF40' : '#C084FC'}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray="14 10"
          animate={{ strokeDashoffset: [48, 0] }}
          transition={{ duration: 0.95, repeat: Infinity, ease: 'linear' }}
        />
      ))}

      {/* 3 Cartoon Keyframe Cards */}
      {frames.map((f, idx) => (
        <motion.g
          key={f.x}
          opacity={f.opacity}
          animate={{ y: [0, f.lift, 0], rotate: [f.tilt - 2, f.tilt + 2, f.tilt - 2] }}
          transition={{ duration: 1.7, delay: idx * 0.22, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: `${f.x}px`, originY: '98px' }}
        >
          <rect
            x={f.x - 46}
            y="30"
            width="92"
            height="124"
            rx="16"
            fill={f.bg}
            stroke="#0F172A"
            strokeWidth="3.5"
          />
          {/* Mini cartoon figure in action pose */}
          <g filter={idx === 2 ? 'url(#mtStickerFlow)' : undefined}>
            <circle cx={f.x} cy="64" r="14" fill="#FDBA8C" stroke="#0F172A" strokeWidth="2.8" />
            <path
              d={`M${f.x - 14} 60 C${f.x - 13} 47, ${f.x + 12} 46, ${f.x + 14} 59 Z`}
              fill="#0F172A"
            />
            <circle cx={f.x - 4} cy="64" r="1.9" fill="#0F172A" />
            <circle cx={f.x + 5} cy="64" r="1.9" fill="#0F172A" />
            <path d={`M${f.x - 3} 70 Q${f.x + 1} 74, ${f.x + 5} 70`} stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />

            {/* Jacket */}
            <rect x={f.x - 15} y="80" width="30" height="34" rx="10" fill={f.jacket} stroke="#0F172A" strokeWidth="2.8" />
            {/* Dynamic arms per frame */}
            <path
              d={
                idx === 0
                  ? `M${f.x - 14} 88 L${f.x - 28} 98 M${f.x + 14} 88 L${f.x + 28} 78`
                  : idx === 1
                  ? `M${f.x - 14} 88 L${f.x - 30} 74 M${f.x + 14} 88 L${f.x + 30} 74`
                  : `M${f.x - 14} 88 L${f.x - 26} 76 M${f.x + 14} 88 L${f.x + 30} 92`
              }
              stroke="#0F172A"
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            {/* Legs */}
            <path
              d={`M${f.x - 6} 114 L${f.x - 14} 138 M${f.x + 6} 114 L${f.x + 14} 138`}
              stroke="#0F172A"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
          </g>
        </motion.g>
      ))}
    </svg>
  );
}

/**
 * Scene 4: Glossy 2D Cartoon Director Clapperboard + Star Confetti
 */
function CartoonFinalPolish() {
  return (
    <svg viewBox="0 0 420 205" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
      <StickerDefs id="mtStickerPolish" halo="#FFFFFF" />

      <ellipse cx="210" cy="176" rx="74" ry="8" fill="#000000" opacity="0.38" />

      {/* Chunky 2D Cartoon Clapperboard */}
      <motion.g
        filter="url(#mtStickerPolish)"
        animate={{ y: [0, -5, 0] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
      >
        {/* Top snapping bar */}
        <motion.g
          animate={{ rotate: [-18, 0, -18] }}
          transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '132px', originY: '76px' }}
        >
          <rect x="132" y="48" width="156" height="26" rx="8" fill="#1E293B" stroke="#0F172A" strokeWidth="3.5" />
          <path d="M158 48 L146 74 M190 48 L178 74 M222 48 L210 74 M254 48 L242 74" stroke="#D5FF40" strokeWidth="8" />
          <rect x="132" y="48" width="156" height="26" rx="8" stroke="#0F172A" strokeWidth="3.5" />
        </motion.g>

        {/* Main clapper body */}
        <rect x="132" y="74" width="156" height="92" rx="14" fill="#F8FAFC" stroke="#0F172A" strokeWidth="3.5" />
        <rect x="144" y="84" width="132" height="14" rx="5" fill="#E2E8F0" />

        {/* Signature beveled lime Play icon in center */}
        <motion.g
          animate={{ scale: [0.94, 1.08, 0.94] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '210px', originY: '130px' }}
        >
          <rect x="186" y="106" width="48" height="48" rx="14" fill="#D5FF40" stroke="#0F172A" strokeWidth="3.2" />
          <path d="M204 120 L222 130 L204 140 Z" fill="#0F172A" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
        </motion.g>
      </motion.g>

      {/* Popping cartoon stars & confetti */}
      {[
        { x: 84, y: 66, s: 1.1, fill: '#FDE047' },
        { x: 336, y: 64, s: 1.2, fill: '#D5FF40' },
        { x: 326, y: 146, s: 0.95, fill: '#38BDF8' },
        { x: 96, y: 142, s: 0.95, fill: '#FB7185' },
      ].map((st, idx) => (
        <motion.path
          key={idx}
          d={`M${st.x} ${st.y - 12 * st.s} L${st.x + 3.5 * st.s} ${st.y - 3.5 * st.s} L${st.x + 12 * st.s} ${st.y} L${st.x + 3.5 * st.s} ${st.y + 3.5 * st.s} L${st.x} ${st.y + 12 * st.s} L${st.x - 3.5 * st.s} ${st.y + 3.5 * st.s} L${st.x - 12 * st.s} ${st.y} L${st.x - 3.5 * st.s} ${st.y - 3.5 * st.s} Z`}
          fill={st.fill}
          stroke="#0F172A"
          strokeWidth="2"
          animate={{ scale: [0.75, 1.22, 0.75], rotate: [-10, 12, -10] }}
          transition={{ duration: 1.6, delay: idx * 0.22, repeat: Infinity }}
          style={{ originX: `${st.x}px`, originY: `${st.y}px` }}
        />
      ))}
    </svg>
  );
}

const PIPELINE_STEPS = [
  { id: 'upload', label: 'Uploading' },
  { id: 'analyze', label: 'Analyzing Motion' },
  { id: 'lock', label: 'Locking Subject' },
  { id: 'render', label: 'Rendering Video' },
  { id: 'polish', label: 'Final Polish' },
];

export function MotionTransferLiveStage({
  activeFiveIdx = 0,
  mode = 'motion',
  subjectThumb = '',
  sourceVideoThumb = '',
  engineLabel = 'MAYA',
  statusText = '',
}) {
  const [tick, setTick] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 3600);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const clampedStep = Math.max(0, Math.min(PIPELINE_STEPS.length - 1, Number(activeFiveIdx) || 0));
  const progressPct = Math.min(96, Math.round(((clampedStep + 0.35) / PIPELINE_STEPS.length) * 100 + Math.min(12, elapsedSec * 0.08)));
  const elapsedLabel = `${Math.floor(elapsedSec / 60)}:${String(elapsedSec % 60).padStart(2, '0')}`;
  const sceneIdx = activeFiveIdx <= 1 ? activeFiveIdx : (activeFiveIdx + tick) % CARTOON_SCENES.length;
  const scene = CARTOON_SCENES[Math.max(0, Math.min(CARTOON_SCENES.length - 1, sceneIdx))];

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-white/[0.14] p-4 sm:p-5 shadow-[0_22px_60px_rgba(0,0,0,0.55)] space-y-3"
      style={{ background: scene.stageBg }}
    >
      {/* Subtle comic halftone dot texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)',
          backgroundSize: '16px 16px',
        }}
      />

      {/* Soft ambient stage glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-14 left-1/2 -translate-x-1/2 w-96 h-36 rounded-full blur-3xl opacity-35 transition-colors duration-500"
        style={{ background: scene.accent }}
      />

      {/* Top micro bar: active stage pill + live elapsed timer + attached subject chip */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/60 backdrop-blur-md px-3 py-1">
          <span
            className="size-2 rounded-full animate-pulse"
            style={{ backgroundColor: scene.accent, boxShadow: `0 0 10px ${scene.accent}` }}
          />
          <span className="text-[11px] font-extrabold tracking-tight text-white">
            {mode === 'object' && scene.id === 'paste' ? 'Swapping Object' : scene.pill}
          </span>
          <span className="text-[10px] font-mono text-neutral-400">· {engineLabel}</span>
          <span className="text-[10px] font-mono text-[#D5FF40] tabular-nums">· {elapsedLabel}</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/45 px-2.5 py-0.5 text-[10px] font-medium text-neutral-300">
            Takes ~2–4 min · Auto-saves to gallery
          </span>
          {subjectThumb && (
            <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 backdrop-blur-md p-0.5 pr-2.5">
              <img
                src={subjectThumb}
                alt="Subject"
                className="size-5 rounded-full object-cover border border-[#D5FF40]/70"
              />
              <span className="text-[10px] font-bold text-[#D5FF40]">Face Locked</span>
            </div>
          )}
        </div>
      </div>

      {/* 5-Stage Progress Stepper */}
      <div className="relative z-10 space-y-2">
        <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            style={{ background: `linear-gradient(90deg, #38BDF8, ${scene.accent}, #D5FF40)` }}
            initial={{ width: '8%' }}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />
        </div>
        <div className="grid grid-cols-5 gap-1">
          {PIPELINE_STEPS.map((step, idx) => {
            const isDone = idx < clampedStep;
            const isCurrent = idx === clampedStep;
            return (
              <div
                key={step.id}
                className={cn(
                  'flex items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-[9.5px] font-bold transition-all border',
                  isCurrent
                    ? 'bg-white/12 border-[#D5FF40]/50 text-[#D5FF40] shadow-[0_0_12px_rgba(213,255,64,0.18)]'
                    : isDone
                      ? 'bg-emerald-500/12 border-emerald-400/30 text-emerald-300'
                      : 'bg-black/30 border-white/[0.06] text-neutral-500'
                )}
              >
                <span className={cn('size-1.5 rounded-full shrink-0', isCurrent ? 'bg-[#D5FF40] animate-ping' : isDone ? 'bg-emerald-400' : 'bg-neutral-600')} />
                <span className="truncate">{step.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2D Cartoon Animated Stage with subtle scan beam */}
      <div className="relative z-10 h-[172px] sm:h-[205px] w-full flex items-center justify-center rounded-xl bg-black/25 border border-white/[0.07] overflow-hidden">
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-24 opacity-20"
          style={{ background: `linear-gradient(90deg, transparent, ${scene.accent}, transparent)` }}
          animate={{ x: ['-140%', '480%'] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
        />
        <AnimatePresence mode="wait">
          <motion.div
            key={scene.id}
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -8 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="w-full h-full max-w-[430px] px-2"
          >
            {scene.id === 'copy' && <CartoonCopyMotion sourceThumb={sourceVideoThumb} />}
            {scene.id === 'paste' && <CartoonPasteSubject />}
            {scene.id === 'transfer' && <CartoonTransferFlow />}
            {scene.id === 'polish' && <CartoonFinalPolish />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom caption + ETA mobile note + 4-dot story indicator */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-neutral-100 truncate">{statusText || scene.caption}</p>
          <p className="text-[10px] text-neutral-400 sm:hidden">Motion transfer takes ~2–4 min · Auto-saves to gallery</p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {CARTOON_SCENES.map((s, i) => (
            <span
              key={s.id}
              className={cn(
                'h-1.5 rounded-full transition-all duration-300',
                i === sceneIdx ? 'w-5 bg-[#D5FF40]' : 'w-1.5 bg-white/25'
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Compact 2D cartoon sticker mini-animation for in-progress Motion Control gallery cards.
 */
export function MotionCardGeneratingArt({ mode = 'motion_transfer' }) {
  return (
    <div
      className="relative w-full h-full flex flex-col items-center justify-center gap-2 p-3 overflow-hidden"
      style={{
        background: 'linear-gradient(145deg, #131B2E 0%, #0B0F1A 100%)',
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.14) 1px, transparent 1px)',
          backgroundSize: '12px 12px',
        }}
      />
      <svg viewBox="0 0 130 88" fill="none" className="relative z-10 w-28 h-20 overflow-visible" aria-hidden="true">
        {/* Cute bouncing cartoon character sticker */}
        <motion.g
          animate={{ y: [0, -5, 0], rotate: [-3, 3, -3] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '42px', originY: '48px' }}
        >
          <rect x="22" y="14" width="40" height="58" rx="11" fill="#E0F2FE" stroke="#0F172A" strokeWidth="2.6" />
          <circle cx="42" cy="34" r="9.5" fill="#FDBA8C" stroke="#0F172A" strokeWidth="2.2" />
          <path d="M33 32 C34 23, 50 22, 51 31 Z" fill="#0F172A" />
          <circle cx="39" cy="34" r="1.4" fill="#0F172A" />
          <circle cx="45" cy="34" r="1.4" fill="#0F172A" />
          <rect x="33" y="45" width="18" height="19" rx="6" fill="#38BDF8" stroke="#0F172A" strokeWidth="2.2" />
        </motion.g>

        {/* Comic motion arrow */}
        <motion.path
          d="M66 44 Q78 28, 88 44"
          stroke="#D5FF40"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray="6 5"
          animate={{ strokeDashoffset: [22, 0] }}
          transition={{ duration: 0.85, repeat: Infinity, ease: 'linear' }}
        />

        {/* Target lime frame */}
        <motion.g
          animate={{ scale: [0.95, 1.04, 0.95] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '108px', originY: '44px' }}
        >
          <rect x="90" y="14" width="36" height="58" rx="11" fill="#ECFCCB" stroke="#0F172A" strokeWidth="2.6" />
          <path d="M104 35 L116 43 L104 51 Z" fill="#0F172A" />
        </motion.g>
      </svg>

      <div className="relative z-10 flex flex-col items-center gap-1 w-full max-w-[160px]">
        <span className="rounded-full border border-[#D5FF40]/40 bg-black/60 px-2.5 py-0.5 text-[10px] font-extrabold tracking-tight text-[#D5FF40]">
          {mode === 'object_swap' ? 'Swapping...' : 'Motion Transfer...'}
        </span>
        <span className="text-[9px] text-neutral-400">Takes ~2–4 min</span>
        <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden">
          <motion.div
            className="h-full w-1/2 rounded-full bg-gradient-to-r from-sky-400 via-[#D5FF40] to-emerald-400"
            animate={{ x: ['-100%', '220%'] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
      </div>
    </div>
  );
}
