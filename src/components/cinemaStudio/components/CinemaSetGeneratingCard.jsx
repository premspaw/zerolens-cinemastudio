import React, { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const CINEMA_VIDEO_STAGES = [
  {
    id: 'character',
    badgeText: 'ON SET · BLOCKING',
    headline: 'Your cinema character is getting ready…',
    subline: 'Stepping onto set marks, costume flow & hero motion',
    stageTint: '#141926',
    halo: '#D5FF40',
  },
  {
    id: 'camera',
    badgeText: 'CAMERA & LENS',
    headline: 'Rigging cinema camera & anamorphic lens…',
    subline: 'Calibrating focal depth, aperture iris & 24fps shutter',
    stageTint: '#111B24',
    halo: '#38BDF8',
  },
  {
    id: 'lighting',
    badgeText: 'SET LIGHTING',
    headline: 'Dialing key, rim & volumetric set lights…',
    subline: 'Sweeping Fresnel spotlights & sculpting shadow depth',
    stageTint: '#1B1726',
    halo: '#FACC15',
  },
  {
    id: 'slate',
    badgeText: 'SLATE · ACTION!',
    headline: 'Clapperboard snapped — shoot begins!',
    subline: 'Camera rolling · Character moving through the scene',
    stageTint: '#1E1418',
    halo: '#FB7185',
  },
  {
    id: 'print',
    badgeText: 'DEVELOPING CUT',
    headline: 'Your cinema scene is coming to life…',
    subline: 'Grading 35mm film color, motion physics & final detail',
    stageTint: '#121D1A',
    halo: '#34D399',
  },
];

const CINEMA_IMAGE_STAGES = [
  CINEMA_VIDEO_STAGES[0],
  CINEMA_VIDEO_STAGES[1],
  CINEMA_VIDEO_STAGES[2],
  {
    id: 'print',
    badgeText: 'CAPTURING STILL',
    headline: 'Capturing your cinema frame…',
    subline: 'Locking lens bokeh, skin micro-texture & color grade',
    stageTint: '#121D1A',
    halo: '#D5FF40',
  },
];

function useStickerFilterId(prefix) {
  const raw = useId();
  return `${prefix}-${String(raw).replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

/** Stage 1: Hero Cinema Actor striding onto glowing soundstage T-mark with flowing coat */
function CinemaCharacterBlockingArt({ halo }) {
  const filterId = useStickerFilterId('cinChar');
  return (
    <svg viewBox="0 0 240 220" className="w-full h-full overflow-visible" aria-hidden="true">
      <defs>
        <filter id={filterId} x="-22%" y="-22%" width="144%" height="144%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="5.5" result="dilated" />
          <feFlood floodColor={halo} result="haloColor" />
          <feComposite in="haloColor" in2="dilated" operator="in" result="stickerEdge" />
          <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#000000" floodOpacity="0.45" />
          <feMerge>
            <feMergeNode in="stickerEdge" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Soundstage glowing T-mark tape on floor */}
      <motion.g
        animate={{ opacity: [0.55, 1, 0.55], scale: [0.96, 1.04, 0.96] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: '125px 194px' }}
      >
        <ellipse cx="125" cy="194" rx="64" ry="12" fill={halo} opacity="0.16" />
        <path d="M98 194 H152 M125 186 V203" stroke={halo} strokeWidth="4" strokeLinecap="round" />
      </motion.g>

      {/* Floating cinema viewfinder corners */}
      <g stroke="rgba(255,255,255,0.32)" strokeWidth="2" strokeLinecap="round" fill="none">
        <path d="M26 38 V26 H38" />
        <path d="M214 38 V26 H202" />
        <path d="M26 184 V196 H38" />
        <path d="M214 184 V196 H202" />
      </g>

      {/* Die-cut Cinema Lead Actor in motion */}
      <motion.g
        filter={`url(#${filterId})`}
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 0.95, repeat: Infinity, ease: 'easeInOut' }}
      >
        {/* Billowing cinema trench coat cape tail */}
        <motion.path
          d="M96 96 C66 108, 48 134, 40 162 C64 166, 86 156, 104 140 Z"
          fill="#1E293B"
          stroke="#090D16"
          strokeWidth="3"
          strokeLinejoin="round"
          style={{ transformOrigin: '96px 110px' }}
          animate={{ rotate: [-5, 7, -5] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Back striding leg */}
        <motion.g
          style={{ transformOrigin: '112px 136px' }}
          animate={{ rotate: [16, -15, 16] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path d="M108 136 L84 184 L102 190 L122 140 Z" fill="#334155" stroke="#090D16" strokeWidth="3" strokeLinejoin="round" />
          <path d="M78 184 L105 190 L102 196 L75 191 Z" fill="#0F172A" stroke="#090D16" strokeWidth="2.5" />
        </motion.g>

        {/* Front striding leg */}
        <motion.g
          style={{ transformOrigin: '130px 136px' }}
          animate={{ rotate: [-15, 16, -15] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path d="M122 134 L148 184 L168 177 L138 130 Z" fill="#475569" stroke="#090D16" strokeWidth="3" strokeLinejoin="round" />
          <path d="M146 184 L174 176 L176 183 L148 191 Z" fill="#D5FF40" stroke="#090D16" strokeWidth="2.5" />
        </motion.g>

        {/* Hero structured jacket torso */}
        <path
          d="M96 78 C110 71, 138 72, 148 82 L154 138 C134 144, 108 144, 92 136 Z"
          fill="#F8FAFC"
          stroke="#090D16"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Cinema lapel & scarf accent */}
        <path d="M114 76 L124 114 L136 78" fill="#0F172A" stroke="#090D16" strokeWidth="2.4" strokeLinejoin="round" />

        {/* Head & stylized hair + cinema sunglasses */}
        <circle cx="125" cy="54" r="16" fill="#FDBA8C" stroke="#090D16" strokeWidth="3" />
        <path
          d="M107 52 C105 36, 122 30, 134 35 C144 36, 146 48, 140 53 C134 44, 116 43, 109 53 Z"
          fill="#0F172A"
        />
        {/* Sleek cinema shades */}
        <rect x="115" y="48" width="23" height="8" rx="3" fill="#090D16" />
        <path d="M118 50 L124 50" stroke="#D5FF40" strokeWidth="1.8" strokeLinecap="round" />

        {/* Expressive forward arm */}
        <motion.g
          style={{ transformOrigin: '142px 88px' }}
          animate={{ rotate: [14, -16, 14] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path d="M142 88 C158 98, 170 110, 180 122" stroke="#090D16" strokeWidth="13" strokeLinecap="round" fill="none" />
          <path d="M142 88 C158 98, 170 110, 180 122" stroke="#F8FAFC" strokeWidth="8" strokeLinecap="round" fill="none" />
          <circle cx="182" cy="124" r="6" fill="#FDBA8C" stroke="#090D16" strokeWidth="2.5" />
        </motion.g>
      </motion.g>
    </svg>
  );
}

/** Stage 2: 35mm Cinema Camera + Spinning Dual Film Magazines + Anamorphic Lens Iris */
function CinemaCameraLensArt({ halo }) {
  const filterId = useStickerFilterId('cinCam');
  return (
    <svg viewBox="0 0 240 220" className="w-full h-full overflow-visible" aria-hidden="true">
      <defs>
        <filter id={filterId} x="-22%" y="-22%" width="144%" height="144%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="5.5" result="dilated" />
          <feFlood floodColor={halo} result="haloColor" />
          <feComposite in="haloColor" in2="dilated" operator="in" result="stickerEdge" />
          <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#000000" floodOpacity="0.45" />
          <feMerge>
            <feMergeNode in="stickerEdge" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Horizontal anamorphic blue/lime lens flare streak */}
      <motion.ellipse
        cx="166"
        cy="118"
        rx="66"
        ry="4"
        fill="#38BDF8"
        opacity="0.55"
        animate={{ scaleX: [0.7, 1.18, 0.7], opacity: [0.35, 0.85, 0.35] }}
        transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: '166px 118px' }}
      />

      <motion.g
        filter={`url(#${filterId})`}
        animate={{ y: [0, -4, 0] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
      >
        {/* Tripod fluid head legs */}
        <path d="M96 154 L72 198 M120 154 L120 200 M144 154 L168 198" stroke="#090D16" strokeWidth="9" strokeLinecap="round" />
        <path d="M96 154 L72 198 M120 154 L120 200 M144 154 L168 198" stroke="#475569" strokeWidth="4.5" strokeLinecap="round" />

        {/* Dual 35mm film reels spinning on top */}
        {[92, 134].map((cx, i) => (
          <motion.g
            key={cx}
            style={{ transformOrigin: `${cx}px 68px` }}
            animate={{ rotate: 360 }}
            transition={{ duration: i === 0 ? 3.2 : 2.6, repeat: Infinity, ease: 'linear' }}
          >
            <circle cx={cx} cy="68" r="21" fill="#1E293B" stroke="#090D16" strokeWidth="3" />
            <circle cx={cx} cy="68" r="6" fill="#D5FF40" stroke="#090D16" strokeWidth="2" />
            <circle cx={cx} cy="55" r="3.2" fill="#94A3B8" />
            <circle cx={cx} cy="81" r="3.2" fill="#94A3B8" />
            <circle cx={cx - 13} cy="68" r="3.2" fill="#94A3B8" />
            <circle cx={cx + 13} cy="68" r="3.2" fill="#94A3B8" />
          </motion.g>
        ))}

        {/* Cinema camera body */}
        <rect x="72" y="88" width="84" height="62" rx="10" fill="#F8FAFC" stroke="#090D16" strokeWidth="3.2" />
        <rect x="82" y="100" width="44" height="26" rx="5" fill="#0F172A" stroke="#090D16" strokeWidth="2" />
        {/* Tally REC indicator */}
        <motion.circle
          cx="142"
          cy="102"
          r="5"
          fill="#EF4444"
          animate={{ opacity: [1, 0.25, 1] }}
          transition={{ duration: 0.9, repeat: Infinity }}
        />
        {/* Side operator viewfinder */}
        <path d="M72 108 L50 100 L50 124 L72 118 Z" fill="#334155" stroke="#090D16" strokeWidth="2.8" strokeLinejoin="round" />

        {/* Anamorphic Prime Lens Barrel + Matte Box */}
        <rect x="156" y="98" width="22" height="42" rx="3" fill="#334155" stroke="#090D16" strokeWidth="3" />
        {/* Follow-focus gear ring */}
        <path d="M164 98 V140 M171 98 V140" stroke="#D5FF40" strokeWidth="2" />
        {/* Flared Matte Box */}
        <path d="M178 96 L204 84 V154 L178 142 Z" fill="#0F172A" stroke="#090D16" strokeWidth="3" strokeLinejoin="round" />

        {/* Pulsing Front Glass & Iris */}
        <motion.circle
          cx="194"
          cy="119"
          r="13"
          fill="#0EA5E9"
          stroke="#D5FF40"
          strokeWidth="2.5"
          animate={{ scale: [0.88, 1.08, 0.88] }}
          transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '194px 119px' }}
        />
        <circle cx="190" cy="114" r="4" fill="#FFFFFF" opacity="0.8" />
      </motion.g>
    </svg>
  );
}

/** Stage 3: Twin Barn-Door Studio Fresnel Spotlights sweeping volumetric beams */
function CinemaLightingRigArt({ halo }) {
  const filterId = useStickerFilterId('cinLight');
  return (
    <svg viewBox="0 0 240 220" className="w-full h-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={`${filterId}-beamL`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FACC15" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#FACC15" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${filterId}-beamR`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#D5FF40" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </linearGradient>
        <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="5" result="dilated" />
          <feFlood floodColor={halo} result="haloColor" />
          <feComposite in="haloColor" in2="dilated" operator="in" result="stickerEdge" />
          <feMerge>
            <feMergeNode in="stickerEdge" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Sweeping Key & Rim Volumetric Light Cones */}
      <motion.polygon
        points="54,68 176,192 84,196"
        fill={`url(#${filterId}-beamL)`}
        style={{ transformOrigin: '54px 68px' }}
        animate={{ rotate: [-6, 8, -6], opacity: [0.65, 1, 0.65] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.polygon
        points="186,68 64,192 156,196"
        fill={`url(#${filterId}-beamR)`}
        style={{ transformOrigin: '186px 68px' }}
        animate={{ rotate: [6, -8, 6], opacity: [0.6, 0.95, 0.6] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Rim-lit Subject Silhouette on Center Mark */}
      <ellipse cx="120" cy="192" rx="48" ry="9" fill="#FACC15" opacity="0.22" />
      <motion.g
        animate={{ scale: [0.98, 1.03, 0.98] }}
        transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: '120px 150px' }}
      >
        <circle cx="120" cy="122" r="13" fill="#0F172A" stroke="#FACC15" strokeWidth="2.5" />
        <path d="M98 190 L105 138 C112 133, 128 133, 135 138 L142 190 Z" fill="#0F172A" stroke="#D5FF40" strokeWidth="2.5" strokeLinejoin="round" />
      </motion.g>

      {/* Left & Right Fresnel C-Stand Lamps */}
      <g filter={`url(#${filterId})`}>
        {/* Left Lamp */}
        <path d="M42 82 V194 M28 194 H56" stroke="#090D16" strokeWidth="6" strokeLinecap="round" />
        <path d="M42 82 V194 M28 194 H56" stroke="#94A3B8" strokeWidth="2.8" strokeLinecap="round" />
        <g transform="rotate(24 46 66)">
          <rect x="28" y="52" width="32" height="26" rx="5" fill="#1E293B" stroke="#090D16" strokeWidth="2.8" />
          <circle cx="60" cy="65" r="9" fill="#FEF08A" stroke="#090D16" strokeWidth="2.4" />
        </g>

        {/* Right Lamp */}
        <path d="M198 82 V194 M184 194 H212" stroke="#090D16" strokeWidth="6" strokeLinecap="round" />
        <path d="M198 82 V194 M184 194 H212" stroke="#94A3B8" strokeWidth="2.8" strokeLinecap="round" />
        <g transform="rotate(-24 194 66)">
          <rect x="180" y="52" width="32" height="26" rx="5" fill="#1E293B" stroke="#090D16" strokeWidth="2.8" />
          <circle cx="180" cy="65" r="9" fill="#D5FF40" stroke="#090D16" strokeWidth="2.4" />
        </g>
      </g>
    </svg>
  );
}

/** Stage 4: Snapping Cinema Clapperboard Slate + Action Spark Burst */
function CinemaClapperSlateArt({ halo }) {
  const filterId = useStickerFilterId('cinSlate');
  return (
    <svg viewBox="0 0 240 220" className="w-full h-full overflow-visible" aria-hidden="true">
      <defs>
        <filter id={filterId} x="-22%" y="-22%" width="144%" height="144%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="5.5" result="dilated" />
          <feFlood floodColor={halo} result="haloColor" />
          <feComposite in="haloColor" in2="dilated" operator="in" result="stickerEdge" />
          <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#000000" floodOpacity="0.45" />
          <feMerge>
            <feMergeNode in="stickerEdge" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Snap impact burst rays */}
      <motion.g
        stroke="#D5FF40"
        strokeWidth="3.2"
        strokeLinecap="round"
        animate={{ scale: [0.6, 1.25, 0.6], opacity: [0, 1, 0] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut' }}
        style={{ transformOrigin: '176px 76px' }}
      >
        <path d="M180 62 L194 48 M190 76 L210 74 M182 90 L198 100" />
      </motion.g>

      <g filter={`url(#${filterId})`} transform="rotate(-5 120 124)">
        {/* Hinged top clapper stick snapping down */}
        <motion.g
          style={{ transformOrigin: '60px 88px' }}
          animate={{ rotate: [-26, 0, 0, -26] }}
          transition={{ duration: 1.5, times: [0, 0.32, 0.55, 1], repeat: Infinity, ease: 'easeInOut' }}
        >
          <rect x="58" y="68" width="124" height="20" rx="4" fill="#F8FAFC" stroke="#090D16" strokeWidth="3" />
          <path d="M74 88 L88 68 H106 L92 88 Z M118 88 L132 68 H150 L136 88 Z M162 88 L176 68 H182 V88 Z" fill="#090D16" />
        </motion.g>

        {/* Lower slate bar */}
        <rect x="58" y="88" width="124" height="18" rx="3" fill="#F8FAFC" stroke="#090D16" strokeWidth="3" />
        <path d="M74 88 L88 106 H106 L92 88 Z M118 88 L132 106 H150 L136 88 Z M162 88 L176 106 H182 V88 Z" fill="#090D16" />
        <circle cx="67" cy="96" r="4" fill="#D5FF40" stroke="#090D16" strokeWidth="2" />

        {/* Slate body */}
        <rect x="58" y="106" width="124" height="80" rx="8" fill="#0F172A" stroke="#090D16" strokeWidth="3.2" />
        <path d="M72 128 H168 M72 154 H168 M120 128 V174" stroke="rgba(255,255,255,0.28)" strokeWidth="2" />
        {/* Stylized slate markings */}
        <rect x="74" y="114" width="54" height="6" rx="3" fill="#D5FF40" />
        <rect x="80" y="138" width="26" height="8" rx="3" fill="#F8FAFC" />
        <rect x="134" y="138" width="24" height="8" rx="3" fill="#FB7185" />
        <rect x="78" y="162" width="84" height="6" rx="3" fill="#38BDF8" opacity="0.85" />
      </g>
    </svg>
  );
}

/** Stage 5: Glowing 35mm Film Strip & Cinema Color Grade Prism */
function CinemaFilmPrintArt({ halo }) {
  const filterId = useStickerFilterId('cinPrint');
  return (
    <svg viewBox="0 0 240 220" className="w-full h-full overflow-visible" aria-hidden="true">
      <defs>
        <filter id={filterId} x="-22%" y="-22%" width="144%" height="144%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="5.5" result="dilated" />
          <feFlood floodColor={halo} result="haloColor" />
          <feComposite in="haloColor" in2="dilated" operator="in" result="stickerEdge" />
          <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#000000" floodOpacity="0.45" />
          <feMerge>
            <feMergeNode in="stickerEdge" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Projector glow halo */}
      <motion.circle
        cx="120"
        cy="112"
        r="64"
        fill={halo}
        opacity="0.14"
        animate={{ scale: [0.9, 1.12, 0.9], opacity: [0.1, 0.22, 0.1] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: '120px 112px' }}
      />

      <motion.g
        filter={`url(#${filterId})`}
        animate={{ y: [0, -5, 0], rotate: [-4, -1, -4] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: '120px 112px' }}
      >
        {/* 35mm Film Strip */}
        <rect x="42" y="68" width="156" height="88" rx="10" fill="#0F172A" stroke="#090D16" strokeWidth="3.2" />
        {/* Top & bottom sprocket holes */}
        {[54, 74, 94, 114, 134, 154, 174].map((x) => (
          <g key={x}>
            <rect x={x} y="75" width="9" height="6" rx="1.5" fill="#F8FAFC" />
            <rect x={x} y="143" width="9" height="6" rx="1.5" fill="#F8FAFC" />
          </g>
        ))}
        {/* Three glowing cinema frames */}
        <rect x="52" y="88" width="40" height="48" rx="4" fill="#1E293B" stroke="#38BDF8" strokeWidth="2" />
        <rect x="100" y="88" width="40" height="48" rx="4" fill="#1E293B" stroke="#D5FF40" strokeWidth="2.5" />
        <rect x="148" y="88" width="40" height="48" rx="4" fill="#1E293B" stroke="#34D399" strokeWidth="2" />
        {/* Center hero frame play triangle / horizon */}
        <circle cx="120" cy="105" r="7" fill="#D5FF40" />
        <path d="M104 132 L115 116 L125 125 L136 112 L136 132 Z" fill="#34D399" />
      </motion.g>

      {/* Sparkle stars */}
      <motion.path
        d="M194 48 l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"
        fill="#D5FF40"
        animate={{ scale: [0.8, 1.25, 0.8], rotate: [0, 20, 0] }}
        transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: '197px 58px' }}
      />
    </svg>
  );
}

export function CinemaSetGeneratingCard({
  type = 'video',
  engineLabel = '',
  aspectLabel = '16:9',
  durationSec = 5,
  startedAt,
  promptText = '',
  progressMsg = '',
  isWide = false,
  onCancel,
}) {
  const stages = type === 'image' ? CINEMA_IMAGE_STAGES : CINEMA_VIDEO_STAGES;
  const fallbackStartRef = React.useRef(Date.now());
  const originMs = Number.isFinite(Number(startedAt)) && Number(startedAt) > 0
    ? Number(startedAt)
    : fallbackStartRef.current;
  const [stageIdx, setStageIdx] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(() => Math.max(0, Math.floor((Date.now() - originMs) / 1000)));

  useEffect(() => {
    setElapsedSec(Math.max(0, Math.floor((Date.now() - originMs) / 1000)));
    const stageTimer = window.setInterval(() => {
      setStageIdx((prev) => (prev + 1) % stages.length);
    }, 3400);
    const secTimer = window.setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - originMs) / 1000)));
    }, 1000);
    return () => {
      window.clearInterval(stageTimer);
      window.clearInterval(secTimer);
    };
  }, [stages.length, originMs]);

  const currentStage = stages[stageIdx] || stages[0];
  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');
  const cleanLiveStatus = String(progressMsg || '')
    .replace(/^[✨⚡🎬🔥🎨]+\s*/u, '')
    .trim();

  // Long takes (HappyWan Prime runs to 45s, MAYA to 30s) legitimately take several minutes.
  // A reassuring line stops users cancelling a render that is simply still working.
  const longRender = type !== 'image' && elapsedSec >= 120;

  const renderStageArt = () => {
    if (currentStage.id === 'character') return <CinemaCharacterBlockingArt halo={currentStage.halo} />;
    if (currentStage.id === 'camera') return <CinemaCameraLensArt halo={currentStage.halo} />;
    if (currentStage.id === 'lighting') return <CinemaLightingRigArt halo={currentStage.halo} />;
    if (currentStage.id === 'slate') return <CinemaClapperSlateArt halo={currentStage.halo} />;
    return <CinemaFilmPrintArt halo={currentStage.halo} />;
  };

  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden rounded-[inherit] select-none bg-[#07090F] p-2.5 sm:p-3">
      {/* Animated Soundstage Backdrop */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-1.5 rounded-[14px] overflow-hidden border border-white/[0.07]"
        animate={{ backgroundColor: currentStage.stageTint }}
        transition={{ duration: 0.65, ease: 'easeInOut' }}
      >
        {/* Subtle cinema soundstage radial spotlight */}
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 50% 38%, ${currentStage.halo}22 0%, transparent 68%)`,
          }}
        />
      </motion.div>

      {/* Top Director Viewfinder HUD Row */}
      <div className="relative z-10 flex items-center justify-between gap-1.5 px-1 pt-0.5 shrink-0">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/75 border border-white/15 text-[#D5FF40] text-[9.5px] font-black uppercase tracking-wider shadow-sm truncate">
          <span className="size-1.5 rounded-full bg-red-500 animate-ping shrink-0" />
          <span className="truncate">{currentStage.badgeText}</span>
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="px-2 py-0.5 rounded-full bg-black/70 border border-white/15 font-mono text-[9.5px] font-bold text-white/90 tabular-nums">
            REC {mins}:{secs}
          </span>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-red-500/25 border border-white/15 hover:border-red-400/40 text-[9.5px] font-bold text-white/80 hover:text-white transition-colors cursor-pointer"
              title="Cancel or Dismiss"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Main Content: Widescreen horizontal split for 16:9 vs Vertical theater stack for 9:16 / 1:1 */}
      {isWide ? (
        <div className="relative z-10 flex-1 min-h-0 flex items-center gap-2.5 sm:gap-3.5 px-1.5 py-1">
          <div className="w-[42%] max-w-[155px] h-full flex items-center justify-center shrink-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStage.id}
                initial={{ opacity: 0, scale: 0.9, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: -6 }}
                transition={{ duration: 0.32, ease: 'easeOut' }}
                className="w-full h-full max-h-[138px] flex items-center justify-center"
              >
                {renderStageArt()}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="flex-1 min-w-0 text-left space-y-1.5 pr-1">
            <div className="inline-flex items-center gap-1.5 text-[9.5px] font-mono font-bold uppercase tracking-wider text-neutral-300/90">
              <span className="truncate max-w-[140px] text-[#D5FF40]">{engineLabel || 'Cinema Engine'}</span>
              <span>·</span>
              <span>{aspectLabel}</span>
              {type !== 'image' && (
                <>
                  <span>·</span>
                  <span>{durationSec}s</span>
                </>
              )}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={currentStage.headline}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.24 }}
                className="space-y-0.5"
              >
                <p className="text-xs sm:text-[13.5px] font-extrabold text-white leading-snug line-clamp-2">
                  {currentStage.headline}
                </p>
                <p className="text-[10.5px] font-medium text-neutral-300 leading-snug line-clamp-1">
                  {cleanLiveStatus || currentStage.subline}
                </p>
              </motion.div>
            </AnimatePresence>

            {promptText && (
              <p className="text-[9.5px] text-neutral-400 italic line-clamp-1">
                “{promptText}”
              </p>
            )}

            <div className="flex items-center gap-1 pt-0.5">
              {stages.map((st, idx) => (
                <span
                  key={st.id}
                  className={`h-1 rounded-full transition-all duration-300 ${
                    idx === stageIdx ? 'w-5 bg-[#D5FF40]' : 'w-1.5 bg-white/20'
                  }`}
                />
              ))}
            </div>

            {longRender && (
              <p className="text-[9.5px] font-semibold text-[#D5FF40]/90 leading-snug">
                Still rendering — long takes can take a few more minutes.
              </p>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Center Animated Cinema Set Artwork */}
          <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center px-3 py-1">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStage.id}
                initial={{ opacity: 0, scale: 0.9, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: -8 }}
                transition={{ duration: 0.34, ease: 'easeOut' }}
                className="w-full h-full max-w-[190px] max-h-[195px] flex items-center justify-center"
              >
                {renderStageArt()}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Bottom Director Slate Copy Card */}
          <div className="relative z-10 px-0.5 pb-0.5">
            <div className="rounded-xl bg-[#090B11]/92 border border-white/[0.1] px-3 py-2 text-center shadow-lg backdrop-blur-md space-y-1">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentStage.headline}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.24 }}
                  className="space-y-0.5"
                >
                  <p className="text-[11.5px] sm:text-xs font-extrabold text-white leading-snug">
                    {currentStage.headline}
                  </p>
                  <p className="text-[10px] font-medium text-neutral-300 leading-tight line-clamp-1">
                    {cleanLiveStatus || currentStage.subline}
                  </p>
                </motion.div>
              </AnimatePresence>

              <div className="flex items-center justify-center gap-1 pt-1">
                {stages.map((st, idx) => (
                  <span
                    key={st.id}
                    className={`h-1 rounded-full transition-all duration-300 ${
                      idx === stageIdx ? 'w-5 bg-[#D5FF40]' : 'w-1.5 bg-white/20'
                    }`}
                  />
                ))}
              </div>

              {longRender && (
                <p className="text-[9.5px] font-semibold text-[#D5FF40]/90 leading-tight pt-1">
                  Still rendering — long takes can take a few more minutes.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default CinemaSetGeneratingCard;

