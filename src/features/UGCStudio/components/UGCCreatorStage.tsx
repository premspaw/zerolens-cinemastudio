import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Sparkles } from 'lucide-react';
import { resolveUrl } from '../../../config/apiConfig';

export type UgcArtKind = 'person' | 'product' | 'stage' | 'script' | 'video';

/**
 * Hand-crafted illustrated SVG art for UGC Studio (matching DirectorArt.tsx:
 * #191820 ink outline, #fffaf0 cream highlights, vibrant currentColor tone).
 */
export function UGCArt({ kind, className }: { kind: UgcArtKind; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 80"
      className={className}
      stroke="#191820"
      strokeWidth="2.5"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="#fffaf0"
    >
      <ellipse cx="60" cy="72" rx="34" ry="4" fill="#000" opacity=".32" stroke="none" />

      {kind === 'person' && (
        <>
          {/* Creator portrait badge */}
          <path d="M34 68 Q36 44 60 44 Q84 44 86 68 Z" fill="currentColor" />
          <path d="M51 45 Q60 53 69 45" fill="#fffaf0" />
          <rect x="54" y="34" width="12" height="12" rx="5" fill="#E8AC7E" />
          <path d="M44 24 Q45 10 60 10 Q75 10 76 24 V29 Q74 41 60 42 Q46 41 44 29 Z" fill="#FFD0A0" />
          <path d="M42 24 Q40 8 60 7 Q79 7 78 24 Q69 17 62 15 Q53 20 42 24 Z" fill="#2B2433" />
          <circle cx="54" cy="27" r="2.1" fill="#191820" stroke="none" />
          <circle cx="66" cy="27" r="2.1" fill="#191820" stroke="none" />
          <path d="M55 34 Q60 38 65 34" fill="none" strokeWidth="2.2" />
          <path d="M94 14v10m-5-5h10" stroke="currentColor" strokeWidth="2.8" />
        </>
      )}

      {kind === 'product' && (
        <>
          {/* Stylized skincare/product bottle + box */}
          <g transform="rotate(-7 42 44)">
            <rect x="22" y="24" width="32" height="42" rx="7" fill="#fffaf0" />
            <rect x="28" y="36" width="20" height="16" rx="3" fill="currentColor" />
            <path d="M33 44h10" stroke="#191820" strokeWidth="2.2" />
          </g>
          <g transform="rotate(6 76 42)">
            <rect x="64" y="13" width="16" height="9" rx="3" fill="#fffaf0" />
            <rect x="57" y="22" width="30" height="44" rx="9" fill="currentColor" />
            <rect x="63" y="33" width="18" height="17" rx="4" fill="#fffaf0" />
            <circle cx="72" cy="41.5" r="3.2" fill="#191820" stroke="none" />
          </g>
          <path d="M96 14q1 5 5 6-4 1-5 6-1-5-5-6 4-1 5-6Z" fill="#fffaf0" stroke="none" />
        </>
      )}

      {kind === 'stage' && (
        <>
          {/* Cozy studio backdrop frame + ring light */}
          <g transform="rotate(-3 56 42)">
            <rect x="16" y="14" width="76" height="50" rx="9" fill="#232B42" />
            <circle cx="72" cy="28" r="7" fill="#FFE28A" />
            <path d="M18 56 L38 36 L52 49 L64 38 L90 56 V62 H18 Z" fill="currentColor" />
            <path d="M32 45 L38 38 L44 44 L38 42 Z" fill="#fffaf0" />
          </g>
          {/* Mini ring light */}
          <circle cx="96" cy="34" r="11" fill="none" stroke="#fffaf0" strokeWidth="4" />
          <path d="M96 45v20m-8 0h16" stroke="currentColor" strokeWidth="2.8" />
        </>
      )}

      {kind === 'script' && (
        <>
          <g transform="rotate(-6 48 40)">
            <rect x="20" y="14" width="48" height="52" rx="8" fill="#fffaf0" />
            <path d="M30 27h24M30 36h28M30 45h18M30 54h22" fill="none" stroke="#191820" />
          </g>
          <g transform="rotate(8 82 38)">
            <rect x="70" y="14" width="22" height="34" rx="11" fill="currentColor" />
            <path d="M64 35a17 17 0 0 0 34 0M81 52v11m-9 0h18" fill="none" stroke="currentColor" />
          </g>
        </>
      )}

      {kind === 'video' && (
        <>
          <g transform="rotate(-5 58 40)">
            <rect x="34" y="10" width="52" height="60" rx="10" fill="currentColor" />
            <rect x="41" y="18" width="38" height="44" rx="5" fill="#171C2A" />
            <path d="M55 31v18l14-9Z" fill="#fffaf0" />
          </g>
          <path d="M22 22v10m-5-5h10" stroke="currentColor" strokeWidth="2.8" />
          <path d="M98 18q1 5 5 6-4 1-5 6-1-5-5-6 4-1 5-6Z" fill="#fffaf0" stroke="none" />
        </>
      )}
    </svg>
  );
}

interface UGCCreatorStageProps {
  characterImg?: { url: string } | null;
  productImg?: { url: string } | null;
  locationImg?: { url: string } | null;
}

type PersonaId = 'creator' | 'reviewer' | 'unboxer' | 'host';

const PERSONAS: {
  id: PersonaId;
  label: string;
  accent: string;
  shirt: string;
  hair: string;
  skin: string;
  bubble: string;
}[] = [
  {
    id: 'creator',
    label: 'Creator',
    accent: '#D5FF40',
    shirt: '#38BDF8',
    hair: '#251E2E',
    skin: '#FFD0A0',
    bubble: 'Wait till you try this!',
  },
  {
    id: 'reviewer',
    label: 'Reviewer',
    accent: '#5CE1E6',
    shirt: '#A78BFA',
    hair: '#3F271E',
    skin: '#E6A97A',
    bubble: 'Honest 15s test...',
  },
  {
    id: 'unboxer',
    label: 'Unboxing',
    accent: '#FFD074',
    shirt: '#FB7185',
    hair: '#1E2433',
    skin: '#F7C49B',
    bubble: 'First look inside!',
  },
  {
    id: 'host',
    label: 'Brand Host',
    accent: '#4ADE80',
    shirt: '#F59E0B',
    hair: '#2D201B',
    skin: '#C8895E',
    bubble: 'Here is why it works.',
  },
];

export default function UGCCreatorStage({
  characterImg,
  productImg,
  locationImg,
}: UGCCreatorStageProps) {
  const [personaIdx, setPersonaIdx] = useState(0);
  const [excited, setExcited] = useState(false);

  const persona = PERSONAS[personaIdx] || PERSONAS[0];
  const readyCount = [characterImg, productImg, locationImg].filter(Boolean).length;

  return (
    <div className="w-full max-w-[660px] mx-auto">
      <div
        onMouseEnter={() => setExcited(true)}
        onMouseLeave={() => setExcited(false)}
        className="relative overflow-hidden rounded-3xl border border-white/[0.1] bg-gradient-to-b from-[#161B29] via-[#10141F] to-[#0A0D15] p-3.5 sm:p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_20px_50px_rgba(0,0,0,0.55)]"
      >
        {/* Top bar: Persona Character Switcher + Live Slot Readiness */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#090C13]/90 p-1">
            {PERSONAS.map((p, idx) => {
              const active = idx === personaIdx;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPersonaIdx(idx);
                    setExcited(true);
                    window.setTimeout(() => setExcited(false), 900);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#D5FF40] text-[#090B0F] shadow-[0_2px_8px_rgba(213,255,64,0.28)]'
                      : 'text-[#9EA3B5] hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#0B0E17] px-2.5 py-1 text-[10px] font-mono font-bold text-[#C0C2B8]">
            <Sparkles className="size-3 text-[#D5FF40]" />
            <span>{readyCount}/3 SET</span>
          </div>
        </div>

        {/* Illustrated Interactive UGC Studio Scene */}
        <div
          onClick={() => setPersonaIdx((i) => (i + 1) % PERSONAS.length)}
          title="Click to switch creator character"
          className="relative h-[195px] sm:h-[225px] w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#1B2236] via-[#131929] to-[#0D111C] cursor-pointer"
        >
          {/* Optional uploaded Stage backdrop softly blended into the studio window */}
          {locationImg?.url && (
            <img
              src={resolveUrl(locationImg.url)}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-30 blur-[1px] scale-105 pointer-events-none"
            />
          )}

          <svg
            viewBox="0 0 520 210"
            className="relative z-10 h-full w-full"
            stroke="#191820"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {/* Studio floor / creator desk */}
            <rect x="0" y="162" width="520" height="48" fill="#0B0E17" stroke="none" opacity="0.92" />
            <line x1="0" y1="162" x2="520" y2="162" stroke="#2D3650" strokeWidth="1.8" />

            {/* Background window & cozy studio frame */}
            <rect x="34" y="24" width="76" height="58" rx="9" fill="#232C44" stroke="#364161" strokeWidth="1.8" />
            <circle cx="84" cy="42" r="7" fill="#FFE28A" stroke="none" opacity="0.85" />
            <path d="M36 78 L58 54 L72 67 L88 52 L108 78 Z" fill="#478D91" stroke="none" opacity="0.7" />

            {/* Soft key-light cone */}
            <path d="M126 26 L288 68 L266 164 L96 146 Z" fill={persona.accent} opacity="0.08" stroke="none" />

            {/* Left Ring Light on stand */}
            <g>
              <path d="M126 98 V166 M112 166 H140" stroke="#6F7A94" strokeWidth="3.2" />
              <circle cx="126" cy="68" r="24" fill="none" stroke="#FFF9E6" strokeWidth="6" />
              <circle cx="126" cy="68" r="24" fill="none" stroke="#191820" strokeWidth="1.6" />
              <circle cx="126" cy="68" r="14" fill={persona.accent} opacity="0.18" stroke="none" />
            </g>

            {/* Desk shadow */}
            <ellipse cx="242" cy="172" rx="68" ry="7" fill="#000" opacity="0.45" stroke="none" />
            <ellipse cx="412" cy="172" rx="40" ry="6" fill="#000" opacity="0.45" stroke="none" />

            {/* Animated Illustrated UGC Creator */}
            <motion.g
              animate={{ y: excited ? [-3, -8, -3] : [0, -3.5, 0] }}
              transition={{ duration: excited ? 0.85 : 2.3, repeat: Infinity, ease: 'easeInOut' }}
            >
              {/* Torso / Creator Jacket */}
              <path d="M188 166 Q192 108 236 108 Q280 108 284 166 Z" fill={persona.shirt} />
              <path d="M218 110 Q236 123 254 110" fill="#FFFAF0" />
              <path d="M227 118 V138 M245 118 V138" fill="none" stroke="#FFFAF0" strokeWidth="2.4" />

              {/* Left hand holding/presenting the Product */}
              <motion.g
                animate={{ rotate: excited ? [-8, 10, -8] : [-3, 5, -3] }}
                transition={{ duration: excited ? 0.9 : 1.9, repeat: Infinity, ease: 'easeInOut' }}
                style={{ originX: '278px', originY: '132px' }}
              >
                <path d="M274 134 Q296 132 308 112" fill="none" stroke="#191820" strokeWidth="12" />
                <path d="M274 134 Q296 132 308 112" fill="none" stroke={persona.shirt} strokeWidth="6.5" />
                {/* Stylized Product Bottle held up */}
                <g transform="translate(298 68) rotate(8 18 28)">
                  <rect x="11" y="0" width="14" height="8" rx="3" fill="#FFFAF0" />
                  <rect x="4" y="8" width="28" height="40" rx="8" fill={persona.accent} />
                  <rect x="9" y="18" width="18" height="16" rx="3.5" fill="#FFFAF0" />
                  <circle cx="18" cy="26" r="3" fill="#191820" stroke="none" />
                </g>
                <circle cx="308" cy="112" r="8" fill={persona.skin} />
              </motion.g>

              {/* Neck */}
              <rect x="226" y="88" width="20" height="22" rx="8" fill={persona.skin} />

              {/* Head */}
              <path
                d="M207 64 Q208 32 236 32 Q264 32 265 64 V74 Q263 98 236 100 Q209 98 207 74 Z"
                fill={persona.skin}
              />

              {/* Hair style varies per persona */}
              {persona.id === 'reviewer' ? (
                <path
                  d="M203 68 Q200 24 236 22 Q272 24 269 68 Q262 52 252 44 Q236 52 220 44 Q210 52 203 68 Z"
                  fill={persona.hair}
                />
              ) : persona.id === 'unboxer' ? (
                <>
                  <path d="M205 62 Q204 28 236 26 Q268 28 267 62 Q252 46 236 44 Q220 46 205 62 Z" fill={persona.hair} />
                  {/* Playful studio beanie/cap brim */}
                  <path d="M206 44 Q236 28 272 42 L266 49 Q236 39 206 49 Z" fill={persona.accent} />
                </>
              ) : (
                <path
                  d="M204 64 Q201 28 236 25 Q270 25 268 64 Q252 50 240 43 Q224 55 204 64 Z"
                  fill={persona.hair}
                />
              )}

              {/* Expressive Eyes & Smile */}
              <circle cx="226" cy="68" r="3.2" fill="#191820" stroke="none" />
              <circle cx="248" cy="68" r="3.2" fill="#191820" stroke="none" />
              <circle cx="227" cy="67" r="1.1" fill="#FFFFFF" stroke="none" />
              <circle cx="249" cy="67" r="1.1" fill="#FFFFFF" stroke="none" />
              {/* Warm cheek blushes */}
              <ellipse cx="218" cy="76" rx="4.5" ry="2.5" fill="#FF7A90" opacity="0.35" stroke="none" />
              <ellipse cx="255" cy="76" rx="4.5" ry="2.5" fill="#FF7A90" opacity="0.35" stroke="none" />
              {/* Friendly smile */}
              <path d="M228 80 Q237 88 246 80" fill="none" stroke="#191820" strokeWidth="2.8" />

              {/* Speech bubble */}
              <g transform="translate(150 12)">
                <rect x="0" y="0" width="128" height="24" rx="12" fill="#FFFAF0" />
                <text
                  x="64"
                  y="15.5"
                  textAnchor="middle"
                  fill="#191820"
                  stroke="none"
                  fontSize="9.5"
                  fontWeight="800"
                  fontFamily="system-ui, sans-serif"
                >
                  {persona.bubble}
                </text>
              </g>
            </motion.g>

            {/* Right: 9:16 Recording Phone on Tripod */}
            <g>
              <path d="M412 128 L394 170 M412 128 L430 170 M412 128 V168" stroke="#6F7A94" strokeWidth="3" />
              <g transform="rotate(-7 412 88)">
                <rect x="386" y="42" width="52" height="90" rx="11" fill="#1A2033" />
                <rect x="392" y="50" width="40" height="72" rx="6" fill="#0B0F1A" stroke="#364161" strokeWidth="1.4" />
                {/* REC indicator inside phone */}
                <circle cx="403" cy="60" r="3.5" fill="#FF3B5C" stroke="none" />
                <text
                  x="410"
                  y="63"
                  fill="#FFFFFF"
                  stroke="none"
                  fontSize="7"
                  fontWeight="800"
                  fontFamily="monospace"
                >
                  9:16
                </text>
                {/* Mini framing brackets */}
                <path
                  d="M398 78 V72 H404 M426 78 V72 H420 M398 108 V114 H404 M426 108 V114 H420"
                  fill="none"
                  stroke={persona.accent}
                  strokeWidth="1.8"
                />
                {/* Play icon */}
                <path d="M408 86 V100 L420 93 Z" fill={persona.accent} stroke="none" />
              </g>
            </g>

            {/* Sparkle accents */}
            <path d="M352 38 q2 7 7 8 -5 1 -7 8 -2 -7 -7 -8 5 -1 7 -8 Z" fill={persona.accent} stroke="none" />
          </svg>

          {/* Floating live thumbnails when user uploads real Person / Product / Stage */}
          <div className="absolute bottom-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between gap-2 pointer-events-none">
            <div className="flex items-center gap-1.5">
              {[
                { key: 'Person', img: characterImg, color: '#D5FF40' },
                { key: 'Product', img: productImg, color: '#5CE1E6' },
                { key: 'Location', img: locationImg, color: '#FFD074' },
              ].map((slot) => (
                <div
                  key={slot.key}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold backdrop-blur-md ${
                    slot.img
                      ? 'border-[#D5FF40]/45 bg-[#0A0E16]/85 text-white'
                      : 'border-white/[0.1] bg-[#0A0E16]/70 text-[#8E95A8]'
                  }`}
                >
                  {slot.img?.url ? (
                    <img
                      src={resolveUrl(slot.img.url)}
                      alt={slot.key}
                      className="size-4 rounded-full object-cover border border-white/20"
                    />
                  ) : (
                    <span
                      className="size-2 rounded-full"
                      style={{ background: slot.color, opacity: 0.55 }}
                    />
                  )}
                  <span>{slot.key}</span>
                  {slot.img && <Check className="size-2.5 text-[#D5FF40]" />}
                </div>
              ))}
            </div>

            <span className="hidden sm:inline-flex rounded-full bg-black/55 border border-white/[0.08] px-2 py-0.5 text-[9.5px] font-medium text-[#9EA3B5]">
              Tap scene to switch character
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
