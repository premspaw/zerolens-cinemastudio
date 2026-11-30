import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface UGCStickerGeneratingCardProps {
  type: 'video' | 'image';
  progressMsg?: string;
  compact?: boolean;
}

interface StageScene {
  id: 'stride' | 'camera' | 'dialogue' | 'product';
  headline: string;
  subline: string;
  accentBg: string;
  stickerHalo: string;
  badgeText: string;
}

const VIDEO_STAGES: StageScene[] = [
  {
    id: 'stride',
    headline: 'Your model is getting ready…',
    subline: 'Stepping onto set & locking wardrobe look',
    accentBg: '#F8F3E6',
    stickerHalo: '#D5FF40',
    badgeText: 'ON SET',
  },
  {
    id: 'camera',
    headline: 'Making camera & lighting ready…',
    subline: 'Dialing in 9:16 phone framing & natural light',
    accentBg: '#EEF6FF',
    stickerHalo: '#A5B4FC',
    badgeText: 'CAMERA CHECK',
  },
  {
    id: 'dialogue',
    headline: 'Preparing dialogue & expressions…',
    subline: 'Rehearsing natural pacing, blinks & sound cues',
    accentBg: '#F6F0FF',
    stickerHalo: '#DDD6FE',
    badgeText: 'REHEARSAL',
  },
  {
    id: 'product',
    headline: 'Rolling take & polishing your reel…',
    subline: 'Locking product details, motion & crisp foley',
    accentBg: '#FFF5EC',
    stickerHalo: '#FDE68A',
    badgeText: 'ROLLING',
  },
];

const IMAGE_STAGES: StageScene[] = [
  {
    id: 'stride',
    headline: 'Your model is getting ready…',
    subline: 'Styling outfit & stepping into the frame',
    accentBg: '#F8F3E6',
    stickerHalo: '#D5FF40',
    badgeText: 'STYLING',
  },
  {
    id: 'camera',
    headline: 'Making camera & lighting ready…',
    subline: 'Setting natural window light & lens angle',
    accentBg: '#EEF6FF',
    stickerHalo: '#A5B4FC',
    badgeText: 'LIGHTING',
  },
  {
    id: 'product',
    headline: 'Snapping your crisp reference shot…',
    subline: 'Locking product fidelity & natural skin texture',
    accentBg: '#FFF5EC',
    stickerHalo: '#FDE68A',
    badgeText: 'CAPTURING',
  },
];

/** Scene 1: Original bouncy monoline/sticker creator striding onto set */
function StickerStrideArtwork({ halo }: { halo: string }) {
  return (
    <svg viewBox="0 0 220 250" className="w-full h-full overflow-visible" aria-hidden="true">
      <defs>
        <filter id="ugcStickerCut1" x="-20%" y="-20%" width="140%" height="140%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="6.5" result="dilated" />
          <feFlood floodColor={halo} result="haloColor" />
          <feComposite in="haloColor" in2="dilated" operator="in" result="stickerEdge" />
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.14" />
          <feMerge>
            <feMergeNode in="stickerEdge" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Floating hand-drawn doodle sparkles */}
      <motion.path
        d="M36 52 Q42 52 42 44 Q42 52 48 52 Q42 52 42 60 Q42 52 36 52 Z"
        fill="#FF8A4C"
        animate={{ scale: [0.85, 1.2, 0.85], rotate: [0, 12, 0] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.path
        d="M178 66 C183 56, 195 58, 190 69 C200 67, 201 79, 190 79 C194 89, 181 90, 181 80 C171 82, 170 70, 178 66 Z"
        fill="none"
        stroke="#1E293B"
        strokeWidth="1.8"
        animate={{ rotate: [-6, 8, -6], y: [0, -4, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Ground shadow */}
      <motion.ellipse
        cx="112"
        cy="218"
        rx="56"
        ry="9"
        fill="#0F172A"
        opacity="0.12"
        style={{ transformOrigin: '112px 218px' }}
        animate={{ scaleX: [0.92, 1.08, 0.92] }}
        transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Die-cut sticker character */}
      <motion.g
        filter="url(#ugcStickerCut1)"
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
      >
        {/* Back arm swinging */}
        <motion.g
          style={{ transformOrigin: '92px 96px' }}
          animate={{ rotate: [-14, 16, -14] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path d="M90 96 C70 106, 56 122, 48 140" stroke="#1E293B" strokeWidth="14" strokeLinecap="round" fill="none" />
          <path d="M90 96 C70 106, 56 122, 48 140" stroke="#FFFFFF" strokeWidth="9.5" strokeLinecap="round" fill="none" />
          <circle cx="46" cy="143" r="7" fill="#FDBA8C" stroke="#1E293B" strokeWidth="2.5" />
        </motion.g>

        {/* Back leg striding */}
        <motion.g
          style={{ transformOrigin: '98px 146px' }}
          animate={{ rotate: [14, -14, 14] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path d="M96 146 L72 198 L94 204 L112 150 Z" fill="#6366F1" stroke="#1E293B" strokeWidth="2.8" strokeLinejoin="round" />
          {/* Chunky sneaker */}
          <path d="M68 198 C64 208, 72 212, 96 210 C98 204, 95 200, 90 199 Z" fill="#1E293B" stroke="#1E293B" strokeWidth="2.2" />
          <path d="M67 209 L96 210" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
        </motion.g>

        {/* Front wide-leg pant */}
        <motion.g
          style={{ transformOrigin: '118px 146px' }}
          animate={{ rotate: [-14, 14, -14] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path d="M108 144 L136 198 L160 190 L128 140 Z" fill="#818CF8" stroke="#1E293B" strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M122 158 L142 188" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" opacity="0.5" />
          {/* Front sneaker */}
          <path d="M135 198 C138 208, 166 202, 170 192 C166 186, 156 187, 148 191 Z" fill="#1E293B" stroke="#1E293B" strokeWidth="2.2" />
          <path d="M138 204 L168 195" stroke="#D5FF40" strokeWidth="3" strokeLinecap="round" />
        </motion.g>

        {/* Boxy creator tee / jacket */}
        <path
          d="M82 84 C96 78, 126 80, 136 88 L144 144 C122 148, 94 148, 76 142 Z"
          fill="#FFFFFF"
          stroke="#1E293B"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Subtle sketchy fold lines */}
        <path d="M98 118 L120 108 M102 126 L118 119" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />

        {/* Head & curly hair / cap */}
        <path d="M105 74 L105 86 C105 90, 116 90, 116 85 L116 74 Z" fill="#FDBA8C" stroke="#1E293B" strokeWidth="2.5" />
        <circle cx="112" cy="62" r="15" fill="#FDBA8C" stroke="#1E293B" strokeWidth="2.8" />
        {/* Stylized curly hair puff */}
        <path
          d="M95 60 C92 48, 102 40, 111 44 C117 38, 129 43, 128 53 C134 56, 131 66, 125 65 C122 54, 104 53, 98 63 Z"
          fill="#1E293B"
        />
        {/* Cheerful face */}
        <circle cx="117" cy="61" r="1.8" fill="#1E293B" />
        <path d="M112 67 Q117 71 121 66" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" fill="none" />

        {/* Front arm swinging with coffee/prop */}
        <motion.g
          style={{ transformOrigin: '130px 94px' }}
          animate={{ rotate: [16, -14, 16] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path d="M130 94 C148 104, 162 116, 172 130" stroke="#1E293B" strokeWidth="13" strokeLinecap="round" fill="none" />
          <path d="M130 94 C148 104, 162 116, 172 130" stroke="#FFFFFF" strokeWidth="8.5" strokeLinecap="round" fill="none" />
          <circle cx="174" cy="132" r="6.5" fill="#FDBA8C" stroke="#1E293B" strokeWidth="2.5" />
        </motion.g>
      </motion.g>
    </svg>
  );
}

/** Scene 2: Original perspective creator framing a 9:16 phone camera with live REC dot */
function StickerCameraReadyArtwork({ halo }: { halo: string }) {
  return (
    <svg viewBox="0 0 220 250" className="w-full h-full overflow-visible" aria-hidden="true">
      <defs>
        <filter id="ugcStickerCut2" x="-20%" y="-20%" width="140%" height="140%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="6" result="dilated" />
          <feFlood floodColor={halo} result="haloColor" />
          <feComposite in="haloColor" in2="dilated" operator="in" result="stickerEdge" />
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.14" />
          <feMerge>
            <feMergeNode in="stickerEdge" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Viewfinder focus brackets */}
      <motion.g
        stroke="#1E293B"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
        opacity="0.45"
        animate={{ scale: [0.97, 1.03, 0.97] }}
        transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: '110px 125px' }}
      >
        <path d="M30 48 L30 34 L44 34" />
        <path d="M190 48 L190 34 L176 34" />
        <path d="M30 204 L30 218 L44 218" />
        <path d="M190 204 L190 218 L176 218" />
      </motion.g>

      {/* Light burst doodle */}
      <motion.g
        animate={{ rotate: [0, 15, 0], scale: [0.92, 1.1, 0.92] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: '174px 62px' }}
      >
        <circle cx="174" cy="62" r="10" fill="#FACC15" stroke="#1E293B" strokeWidth="2.2" />
        <path d="M174 44 V38 M174 86 V80 M156 62 H150 M198 62 H192" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
      </motion.g>

      <g filter="url(#ugcStickerCut2)">
        {/* Creator torso & cobalt jacket */}
        <path
          d="M72 214 L84 122 C98 112, 136 112, 150 124 L164 214 Z"
          fill="#2563EB"
          stroke="#1E293B"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Inner crisp white tee */}
        <path d="M106 118 L116 214 L132 214 L126 118 Z" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.4" />

        {/* Creator head & beanie */}
        <circle cx="120" cy="92" r="16" fill="#FDBA8C" stroke="#1E293B" strokeWidth="2.8" />
        <path d="M102 88 C102 72, 138 72, 138 88 Z" fill="#7C3AED" stroke="#1E293B" strokeWidth="2.6" />
        <rect x="100" y="84" width="40" height="7" rx="3.5" fill="#8B5CF6" stroke="#1E293B" strokeWidth="2.4" />
        {/* Winking/smiling eyes */}
        <circle cx="114" cy="94" r="1.8" fill="#1E293B" />
        <path d="M123 93 Q126 91 129 93" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M115 100 Q120 104 125 100" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" fill="none" />

        {/* Foreground arm & smartphone held up in perspective */}
        <motion.g
          style={{ transformOrigin: '92px 150px' }}
          animate={{ rotate: [-3, 3.5, -3], y: [0, -4, 0] }}
          transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
        >
          {/* Sleeve reaching forward */}
          <path d="M86 146 L58 124 L76 106 L102 132 Z" fill="#1D4ED8" stroke="#1E293B" strokeWidth="2.6" strokeLinejoin="round" />
          {/* Smartphone body */}
          <rect
            x="44"
            y="48"
            width="52"
            height="92"
            rx="10"
            transform="rotate(-8 70 94)"
            fill="#FFFFFF"
            stroke="#1E293B"
            strokeWidth="3"
          />
          {/* Dual camera lenses */}
          <circle cx="56" cy="62" r="4.5" fill="#1E293B" />
          <circle cx="57" cy="74" r="4.5" fill="#1E293B" />
          {/* Live pulsing REC dot */}
          <motion.circle
            cx="78"
            cy="62"
            r="4"
            fill="#EF4444"
            animate={{ opacity: [1, 0.25, 1], scale: [1, 1.25, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
          />
          {/* Gripping fingers */}
          <rect x="38" y="76" width="18" height="8" rx="4" fill="#FDBA8C" stroke="#1E293B" strokeWidth="2.3" />
          <rect x="39" y="88" width="20" height="8" rx="4" fill="#FDBA8C" stroke="#1E293B" strokeWidth="2.3" />
          <rect x="41" y="100" width="18" height="8" rx="4" fill="#FDBA8C" stroke="#1E293B" strokeWidth="2.3" />
          <rect x="86" y="94" width="14" height="9" rx="4.5" fill="#FDBA8C" stroke="#1E293B" strokeWidth="2.3" />
        </motion.g>
      </g>
    </svg>
  );
}

/** Scene 3: Original sketch creator rehearsing dialogue with floating voice waves */
function StickerDialogueArtwork({ halo }: { halo: string }) {
  return (
    <svg viewBox="0 0 220 250" className="w-full h-full overflow-visible" aria-hidden="true">
      <defs>
        <filter id="ugcStickerCut3" x="-20%" y="-20%" width="140%" height="140%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="6" result="dilated" />
          <feFlood floodColor={halo} result="haloColor" />
          <feComposite in="haloColor" in2="dilated" operator="in" result="stickerEdge" />
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.14" />
          <feMerge>
            <feMergeNode in="stickerEdge" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Floating speech bubble with animated equalizer bars */}
      <motion.g
        animate={{ y: [0, -6, 0], rotate: [-2, 2, -2] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
      >
        <rect x="128" y="34" width="66" height="38" rx="14" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.6" />
        <path d="M140 72 L132 82 L150 72 Z" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round" />
        {[0, 1, 2, 3, 4].map((bar) => (
          <motion.rect
            key={bar}
            x={142 + bar * 9}
            y={43}
            width="4.5"
            height="20"
            rx="2.2"
            fill={bar % 2 === 0 ? '#7C3AED' : '#1E293B'}
            style={{ transformOrigin: `${144.25 + bar * 9}px 53px` }}
            animate={{ scaleY: [0.4, 0.95, 0.5, 1, 0.4] }}
            transition={{ duration: 1.1, delay: bar * 0.12, repeat: Infinity, ease: 'easeInOut' }}
          />
        ))}
      </motion.g>

      <g filter="url(#ugcStickerCut3)">
        {/* Plaid/checkered overshirt torso */}
        <path
          d="M66 212 L76 116 C94 106, 128 106, 146 116 L156 212 Z"
          fill="#EDE9FE"
          stroke="#1E293B"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Minimalist grid check lines */}
        <path d="M84 138 H138 M80 164 H142 M76 190 H146 M96 112 V212 M126 112 V212" stroke="#1E293B" strokeWidth="1.8" opacity="0.55" />

        {/* Head nodding gently while rehearsing */}
        <motion.g
          style={{ transformOrigin: '110px 96px' }}
          animate={{ rotate: [-3, 4, -3] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          {/* Wavy hair silhouette */}
          <path d="M82 94 C78 72, 92 56, 110 58 C128 56, 142 72, 138 94 C144 104, 134 114, 124 108 L96 108 C86 114, 76 104, 82 94 Z" fill="#1E293B" />
          <circle cx="110" cy="86" r="16" fill="#FDBA8C" stroke="#1E293B" strokeWidth="2.8" />
          {/* Baseball cap */}
          <path d="M93 80 C95 64, 125 64, 127 80 Z" fill="#C8F135" stroke="#1E293B" strokeWidth="2.6" />
          <path d="M108 78 L138 82" stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" />
          {/* Expressive speaking face */}
          <circle cx="105" cy="86" r="1.8" fill="#1E293B" />
          <circle cx="117" cy="86" r="1.8" fill="#1E293B" />
          <motion.ellipse
            cx="112"
            cy="94"
            rx="4"
            ry="3"
            fill="#1E293B"
            style={{ transformOrigin: '112px 94px' }}
            animate={{ scaleY: [0.5, 1.35, 0.65, 1.15, 0.5] }}
            transition={{ duration: 0.9, repeat: Infinity }}
          />
        </motion.g>

        {/* Hand holding script cue card + mini wireless mic */}
        <motion.g
          style={{ transformOrigin: '86px 158px' }}
          animate={{ y: [0, -3, 0], rotate: [-2, 3, -2] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        >
          <rect x="48" y="128" width="46" height="34" rx="5" transform="rotate(-8 71 145)" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.6" />
          <path d="M56 138 L82 134 M58 146 L78 143 M59 153 L72 151" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
          <circle cx="88" cy="156" r="7" fill="#FDBA8C" stroke="#1E293B" strokeWidth="2.5" />
        </motion.g>

        {/* Other hand holding clip-on wireless mic */}
        <motion.g
          style={{ transformOrigin: '134px 150px' }}
          animate={{ y: [0, -2, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <circle cx="132" cy="136" r="6.5" fill="#FDBA8C" stroke="#1E293B" strokeWidth="2.5" />
          <rect x="126" y="118" width="11" height="16" rx="4" fill="#1E293B" />
          <circle cx="131.5" cy="123" r="2" fill="#D5FF40" />
        </motion.g>
      </g>
    </svg>
  );
}

/** Scene 4: Original creator hands showcasing glowing product hero + clapperboard */
function StickerProductHeroArtwork({ halo }: { halo: string }) {
  return (
    <svg viewBox="0 0 220 250" className="w-full h-full overflow-visible" aria-hidden="true">
      <defs>
        <filter id="ugcStickerCut4" x="-20%" y="-20%" width="140%" height="140%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="6" result="dilated" />
          <feFlood floodColor={halo} result="haloColor" />
          <feComposite in="haloColor" in2="dilated" operator="in" result="stickerEdge" />
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.14" />
          <feMerge>
            <feMergeNode in="stickerEdge" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Sparkling 4-point doodle stars */}
      {[
        { x: 48, y: 66, c: '#F97316', d: 0 },
        { x: 174, y: 58, c: '#10B981', d: 0.4 },
        { x: 178, y: 158, c: '#6366F1', d: 0.8 },
      ].map((st, idx) => (
        <motion.path
          key={idx}
          d={`M${st.x - 8} ${st.y} Q${st.x} ${st.y} ${st.x} ${st.y - 10} Q${st.x} ${st.y} ${st.x + 8} ${st.y} Q${st.x} ${st.y} ${st.x} ${st.y + 10} Q${st.x} ${st.y} ${st.x - 8} ${st.y} Z`}
          fill={st.c}
          animate={{ scale: [0.7, 1.25, 0.7], opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 1.8, delay: st.d, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}

      <g filter="url(#ugcStickerCut4)">
        {/* Floating hero product bottle / package */}
        <motion.g
          animate={{ y: [0, -8, 0], rotate: [-2, 2, -2] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '110px 115px' }}
        >
          {/* Cap / dropper */}
          <rect x="98" y="54" width="24" height="14" rx="4" fill="#1E293B" />
          <rect x="94" y="66" width="32" height="9" rx="3" fill="#D5FF40" stroke="#1E293B" strokeWidth="2.5" />
          {/* Bottle body */}
          <rect x="82" y="75" width="56" height="84" rx="14" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3" />
          {/* Minimalist label */}
          <rect x="90" y="94" width="40" height="44" rx="6" fill="#FEF3C7" stroke="#1E293B" strokeWidth="2.2" />
          <path d="M98 108 H122 M98 117 H118 M98 126 H112" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
        </motion.g>

        {/* Two stylized creator hands presenting from below */}
        <motion.g
          animate={{ y: [0, -3, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        >
          {/* Left sleeve & hand */}
          <path d="M36 212 L62 168 L84 178 L66 212 Z" fill="#FB7185" stroke="#1E293B" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M64 170 C68 156, 86 156, 96 164 C92 174, 78 178, 68 176 Z" fill="#FDBA8C" stroke="#1E293B" strokeWidth="2.6" />
          {/* Right sleeve & hand */}
          <path d="M184 212 L158 168 L136 178 L154 212 Z" fill="#FB7185" stroke="#1E293B" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M156 170 C152 156, 134 156, 124 164 C128 174, 142 178, 152 176 Z" fill="#FDBA8C" stroke="#1E293B" strokeWidth="2.6" />
        </motion.g>
      </g>
    </svg>
  );
}

export function UGCStickerGeneratingCard({
  type,
  progressMsg,
  compact = false,
}: UGCStickerGeneratingCardProps) {
  const stages = type === 'video' ? VIDEO_STAGES : IMAGE_STAGES;
  const [stageIdx, setStageIdx] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    const stageTimer = setInterval(() => {
      setStageIdx((prev) => (prev + 1) % stages.length);
    }, 3400);
    const secTimer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => {
      clearInterval(stageTimer);
      clearInterval(secTimer);
    };
  }, [stages.length]);

  const currentStage = stages[stageIdx] || stages[0];
  const cleanLiveStatus = (progressMsg || '')
    .replace(/^[✨⚡🎬🔥]+\s*/, '')
    .trim();

  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden rounded-[inherit] select-none bg-[#0B0E15]">
      {/* Warm editorial sketch-paper backdrop that shifts tint gently per stage */}
      <motion.div
        aria-hidden="true"
        className="absolute inset-1.5 rounded-[14px] overflow-hidden"
        animate={{ backgroundColor: currentStage.accentBg }}
        transition={{ duration: 0.6, ease: 'easeInOut' }}
      >
        {/* Subtle dot-grid sketchbook texture */}
        <div
          className="absolute inset-0 opacity-[0.22]"
          style={{
            backgroundImage: 'radial-gradient(#1E293B 1px, transparent 1px)',
            backgroundSize: '14px 14px',
          }}
        />
      </motion.div>

      {/* Top status bar */}
      <div className="relative z-10 flex items-center justify-between gap-1.5 px-3 pt-3">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#0F172A] text-[#D5FF40] text-[9.5px] font-extrabold uppercase tracking-wider shadow-sm">
          <span className="size-1.5 rounded-full bg-[#D5FF40] animate-ping" />
          <span>{currentStage.badgeText}</span>
        </span>
        <span className="px-2 py-0.5 rounded-full bg-white/85 border border-slate-900/10 font-mono text-[10px] font-bold text-slate-800 tabular-nums shadow-xs">
          {elapsedSec}s
        </span>
      </div>

      {/* Center Animated Sticker Character */}
      <div className={`relative z-10 flex-1 min-h-0 flex items-center justify-center ${compact ? 'px-3 py-1' : 'px-4 py-2'}`}>
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStage.id}
            initial={{ opacity: 0, scale: 0.9, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -8 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="w-full h-full max-w-[185px] max-h-[205px] flex items-center justify-center"
          >
            {currentStage.id === 'stride' && <StickerStrideArtwork halo={currentStage.stickerHalo} />}
            {currentStage.id === 'camera' && <StickerCameraReadyArtwork halo={currentStage.stickerHalo} />}
            {currentStage.id === 'dialogue' && <StickerDialogueArtwork halo={currentStage.stickerHalo} />}
            {currentStage.id === 'product' && <StickerProductHeroArtwork halo={currentStage.stickerHalo} />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Friendly Copy Card */}
      <div className="relative z-10 px-2.5 pb-2.5">
        <div className="rounded-xl bg-[#0B0E15]/95 border border-white/[0.1] px-3 py-2.5 text-center shadow-lg backdrop-blur-md space-y-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStage.headline}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.25 }}
              className="space-y-0.5"
            >
              <p className={`${compact ? 'text-[11px]' : 'text-xs'} font-extrabold text-white leading-snug`}>
                {currentStage.headline}
              </p>
              <p className="text-[10px] font-medium text-neutral-300 leading-tight line-clamp-1">
                {cleanLiveStatus && /\(\d+s\)|shot \d+/i.test(cleanLiveStatus)
                  ? cleanLiveStatus
                  : currentStage.subline}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Animated stage progress pills */}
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
        </div>
      </div>
    </div>
  );
}

export default UGCStickerGeneratingCard;

