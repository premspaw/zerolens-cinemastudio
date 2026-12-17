import React, { useEffect, useId, useState } from 'react';
import {
  PROFILE_CHARACTER_CHANGE_EVENT,
  getSavedProfileCharacterId,
  resolveProfileCharacter,
} from '../../utils/profileCharacters';

const INK = '#161B26';

function GlossyEye({ cx, cy, r = 2.8, iris = '#1E293B', sparkle = '#FFFFFF', wink = false }) {
  if (wink) {
    return (
      <path
        d={`M${cx - r} ${cy + 0.5} Q${cx} ${cy - r * 0.95} ${cx + r} ${cy + 0.5}`}
        fill="none"
        stroke={INK}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    );
  }
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#FFFFFF" stroke={INK} strokeWidth="1.15" />
      <circle cx={cx} cy={cy + 0.15} r={r * 0.68} fill={iris} />
      <circle cx={cx} cy={cy + 0.25} r={r * 0.36} fill={INK} />
      <circle cx={cx - r * 0.3} cy={cy - r * 0.32} r={r * 0.32} fill={sparkle} />
      <circle cx={cx + r * 0.28} cy={cy + r * 0.28} r={r * 0.14} fill="#FFFFFF" opacity="0.85" />
    </g>
  );
}

function PowerpuffEye({ cx, cy, iris }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r="5.5" fill="#FFFFFF" stroke={INK} strokeWidth="1.35" />
      <circle cx={cx} cy={cy + 0.2} r="4.0" fill={iris} />
      <circle cx={cx} cy={cy + 0.3} r="2.25" fill={INK} />
      <circle cx={cx - 1.7} cy={cy - 1.7} r="1.65" fill="#FFFFFF" />
      <circle cx={cx + 1.5} cy={cy + 1.4} r="0.7" fill="#FFFFFF" opacity="0.9" />
    </g>
  );
}

function CreativeWhiteBackdrop({ pattern, accent, soft }) {
  const halo = soft || '#F1F5F9';
  return (
    <g>
      {/* Clean soft studio circle on crisp white */}
      <circle cx="32" cy="35" r="23.5" fill={halo} opacity="0.92" />
      {pattern === 'arch' && (
        <g>
          <path d="M12 64 V27 A20 20 0 0 1 52 27 V64 Z" fill={halo} opacity="0.7" />
          <circle cx="53" cy="13" r="2.8" fill={accent} opacity="0.26" />
          <circle cx="10" cy="17" r="1.8" fill={accent} opacity="0.22" />
        </g>
      )}
      {pattern === 'sunburst' && (
        <g stroke={accent} strokeWidth="1.7" strokeLinecap="round" opacity="0.34">
          <path d="M32 3.5 V8 M10 13 L13.5 16 M54 13 L50.5 16 M5.5 32 H9.5 M54.5 32 H58.5" />
        </g>
      )}
      {pattern === 'slashes' && (
        <path
          d="M8 17 L17 8 M48 15 L56.5 6.5 M51 55 L58 48"
          stroke={accent}
          strokeWidth="2.1"
          strokeLinecap="round"
          opacity="0.28"
        />
      )}
      {pattern === 'grid' && (
        <g stroke={accent} strokeWidth="0.75" opacity="0.16">
          <path d="M16 4 V60 M32 4 V60 M48 4 V60 M4 16 H60 M4 32 H60 M4 48 H60" />
        </g>
      )}
      {pattern === 'dots' && (
        <g fill={accent} opacity="0.3">
          <circle cx="10.5" cy="13" r="2.1" />
          <circle cx="53.5" cy="14" r="2.5" />
          <circle cx="8.5" cy="45" r="1.7" />
          <circle cx="55.5" cy="44" r="1.9" />
        </g>
      )}
      {pattern === 'rings' && (
        <circle
          cx="32"
          cy="35"
          r="26.5"
          fill="none"
          stroke={accent}
          strokeWidth="1.25"
          strokeDasharray="4 4"
          opacity="0.32"
        />
      )}
      {pattern === 'sparkles' && (
        <g fill={accent} opacity="0.46">
          <path d="M11 9.5 L12.3 12.8 L15.5 14 L12.3 15.2 L11 18.5 L9.7 15.2 L6.5 14 L9.7 12.8 Z" />
          <path d="M53.5 11.5 L54.4 13.7 L56.6 14.6 L54.4 15.5 L53.5 17.7 L52.6 15.5 L50.4 14.6 L52.6 13.7 Z" />
          <circle cx="53" cy="48" r="1.6" />
        </g>
      )}
    </g>
  );
}

function CharacterArtwork({ species, accent, uid }) {
  switch (species) {
    case 'cat':
      return (
        <g>
          {/* Tailored Tuxedo Suit */}
          <path d="M10 64 C12 49 20 45 32 45 C44 45 52 49 54 64 Z" fill={`url(#${uid}-suit)`} stroke={INK} strokeWidth="1.5" />
          <path d="M24.5 45.5 L32 60.5 L39.5 45.5 Z" fill="#FFFFFF" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          {/* Crimson Tie with highlight */}
          <path d="M30.2 48 L33.8 48 L34.6 59 L32 62.5 L29.4 59 Z" fill="#EF4444" stroke={INK} strokeWidth="1.05" strokeLinejoin="round" />
          <path d="M31.4 49.5 L32.2 58" stroke="#FCA5A5" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" />
          {/* Lapels & Pocket Square */}
          <path d="M22 45.5 L28.5 55.5 L23 56.5 Z" fill="#27272A" stroke={INK} strokeWidth="1" strokeLinejoin="round" />
          <path d="M42 45.5 L35.5 55.5 L41 56.5 Z" fill="#27272A" stroke={INK} strokeWidth="1" strokeLinejoin="round" />
          <polygon points="42.5,56.5 47.5,54.8 46.5,59" fill="#EF4444" />
          {/* Chin Shadow */}
          <ellipse cx="32" cy="45" rx="9" ry="2.6" fill={INK} opacity="0.18" />
          {/* Pointed Cat Ears */}
          <polygon points="16.5,27 18,10.5 29.5,20" fill="#F59E0B" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <polygon points="47.5,27 46,10.5 34.5,20" fill="#F59E0B" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <polygon points="19.5,24.5 20.5,15.5 26.5,21" fill="#FDBA74" />
          <polygon points="44.5,24.5 43.5,15.5 37.5,21" fill="#FDBA74" />
          {/* Sculpted Cat Head with Fur Gradient */}
          <path
            d="M16.5 31.5 C16.5 22.5 23 18.5 32 18.5 C41 18.5 47.5 22.5 47.5 31.5 C47.5 38.5 42.5 44.5 32 44.5 C21.5 44.5 16.5 38.5 16.5 31.5 Z"
            fill={`url(#${uid}-warm)`}
            stroke={INK}
            strokeWidth="1.55"
          />
          {/* Tabby Forehead Stripes */}
          <path d="M29 19.8 V23.5 M32 19.2 V24.5 M35 19.8 V23.5" stroke="#92400E" strokeWidth="1.65" strokeLinecap="round" />
          {/* Cheek Fluff & Muzzle */}
          <ellipse cx="32" cy="36.8" rx="8.2" ry="5.2" fill="#FFFBEB" />
          <circle cx="21" cy="35.5" r="2.2" fill="#FB923C" opacity="0.35" />
          <circle cx="43" cy="35.5" r="2.2" fill="#FB923C" opacity="0.35" />
          {/* Glossy Emerald Eyes */}
          <GlossyEye cx={25.5} cy={30.5} r={3.1} iris="#16A34A" />
          <GlossyEye cx={38.5} cy={30.5} r={3.1} iris="#16A34A" />
          {/* Nose, Smirk & Whiskers */}
          <polygon points="30.2,34.4 33.8,34.4 32,36.8" fill="#F43F5E" />
          <path d="M28 38.6 Q32 41 36.8 37.9" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M12 33 L21 34 M12.5 37 L21 36.6 M52 33 L43 34 M51.5 37 L43 36.6" stroke={INK} strokeWidth="1.15" strokeLinecap="round" />
        </g>
      );

    case 'lion':
      return (
        <g>
          {/* Royal Crimson Cape & Gold Trim */}
          <path d="M11 64 C13 50 21 46 32 46 C43 46 51 50 53 64 Z" fill="#991B1B" stroke={INK} strokeWidth="1.5" />
          <path d="M23 47 Q32 54 41 47" fill="none" stroke="#FACC15" strokeWidth="2.4" strokeLinecap="round" />
          {/* Scalloped Layered Mane */}
          <g fill="#B45309" stroke={INK} strokeWidth="1.4">
            <circle cx="17" cy="27.5" r="6" />
            <circle cx="47" cy="27.5" r="6" />
            <circle cx="15" cy="37.5" r="6" />
            <circle cx="49" cy="37.5" r="6" />
            <circle cx="21" cy="46.5" r="6" />
            <circle cx="43" cy="46.5" r="6" />
            <circle cx="32" cy="48.5" r="6.2" />
            <circle cx="32" cy="35" r="17.5" stroke="none" />
          </g>
          <circle cx="32" cy="35" r="16" fill="#D97706" opacity="0.55" />
          {/* Ears & Golden Face */}
          <circle cx="20" cy="23.5" r="4.4" fill="#F59E0B" stroke={INK} strokeWidth="1.45" />
          <circle cx="44" cy="23.5" r="4.4" fill="#F59E0B" stroke={INK} strokeWidth="1.45" />
          <ellipse cx="32" cy="35.5" rx="13.2" ry="12.2" fill={`url(#${uid}-warm)`} stroke={INK} strokeWidth="1.5" />
          <ellipse cx="32" cy="40.2" rx="7.6" ry="5.4" fill="#FFFBEB" />
          {/* Jeweled Royal Crown */}
          <polygon points="21,20.5 19,9.5 26.5,14.8 32,7 37.5,14.8 45,9.5 43,20.5" fill="#FACC15" stroke={INK} strokeWidth="1.45" strokeLinejoin="round" />
          <rect x="21.2" y="18.2" width="21.6" height="2.6" rx="1" fill="#F59E0B" />
          <circle cx="32" cy="15.2" r="1.8" fill="#EF4444" />
          <circle cx="25.5" cy="16.5" r="1.2" fill="#3B82F6" />
          <circle cx="38.5" cy="16.5" r="1.2" fill="#3B82F6" />
          {/* Eyes & Proud Smile */}
          <GlossyEye cx={26.5} cy={33} r={2.6} iris="#92400E" />
          <GlossyEye cx={37.5} cy={33} r={2.6} iris="#92400E" />
          <polygon points="29.4,37.2 34.6,37.2 32,40.3" fill="#78350F" />
          <path d="M28 41.8 Q32 44.5 36 41.8" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );

    case 'tiger':
      return (
        <g>
          {/* Sleek Street/Royal Collar */}
          <path d="M11 64 C13 50 21 46 32 46 C43 46 51 50 53 64 Z" fill="#18181B" stroke={INK} strokeWidth="1.5" />
          <path d="M25 46.5 L32 56 L39 46.5" fill="none" stroke="#FB923C" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Ears */}
          <circle cx="17.5" cy="21" r="5.3" fill="#EA580C" stroke={INK} strokeWidth="1.5" />
          <circle cx="46.5" cy="21" r="5.3" fill="#EA580C" stroke={INK} strokeWidth="1.5" />
          <circle cx="17.5" cy="21" r="2.6" fill="#FFEDD5" />
          <circle cx="46.5" cy="21" r="2.6" fill="#FFEDD5" />
          {/* Head */}
          <ellipse cx="32" cy="35" rx="16.2" ry="14.5" fill="#FB923C" stroke={INK} strokeWidth="1.55" />
          <ellipse cx="32" cy="40.8" rx="8.6" ry="5.8" fill="#FFFFFF" />
          {/* Bold Bengal Stripes */}
          <path d="M28.5 21 L32 27.2 L35.5 21 M23.5 22 L26 26.5 M40.5 22 L38 26.5" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M16.2 32.8 L22 34 M16.2 37.5 L22 37.5 M47.8 32.8 L42 34 M47.8 37.5 L42 37.5" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
          {/* Fierce Brows & Amber Eyes */}
          <path d="M21 28.5 L28.5 31 M43 28.5 L35.5 31" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          <GlossyEye cx={26} cy={33.5} r={2.8} iris="#F59E0B" />
          <GlossyEye cx={38} cy={33.5} r={2.8} iris="#F59E0B" />
          <polygon points="29.4,37.8 34.6,37.8 32,40.8" fill={INK} />
          <path d="M27.5 42.8 Q32 45.4 36.5 42.8" fill="none" stroke={INK} strokeWidth="1.55" strokeLinecap="round" />
        </g>
      );

    case 'wolf':
      return (
        <g>
          {/* Techwear High Collar */}
          <path d="M11 64 C13 49 21 45 32 45 C43 45 51 49 53 64 Z" fill="#0F172A" stroke={INK} strokeWidth="1.5" />
          <path d="M22 46 L32 58 L42 46" fill="none" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
          {/* Wolf Ears */}
          <polygon points="15.5,28 18.5,10 29,20.5" fill="#64748B" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <polygon points="48.5,28 45.5,10 35,20.5" fill="#64748B" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <polygon points="19,25 20.5,15 26.5,21" fill="#CBD5E1" />
          <polygon points="45,25 43.5,15 37.5,21" fill="#CBD5E1" />
          {/* Head */}
          <path d="M16 33 C16 21.5 23 18.5 32 18.5 C41 18.5 48 21.5 48 33 C48 43.5 40 49 32 49 C24 49 16 43.5 16 33 Z" fill="#94A3B8" stroke={INK} strokeWidth="1.55" />
          <path d="M21.5 37.5 C21.5 33.5 26.5 31.5 32 31.5 C37.5 31.5 42.5 33.5 42.5 37.5 C42.5 44.5 37.5 48.2 32 48.2 C26.5 48.2 21.5 44.5 21.5 37.5 Z" fill="#FFFFFF" />
          {/* Cyber Visor */}
          <rect x="18" y="26" width="28" height="7.8" rx="3.5" fill="#0F172A" stroke="#0284C7" strokeWidth="1.5" />
          <path d="M21.5 29.8 H42.5" stroke="#38BDF8" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M21.5 27.8 L24.8 32" stroke="#FFFFFF" strokeWidth="1.15" opacity="0.7" strokeLinecap="round" />
          <polygon points="29.5,38 34.5,38 32,41" fill={INK} />
          <path d="M28 43 Q32 45.3 36.8 42.6" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );

    case 'bear':
      return (
        <g>
          {/* Emerald Street Hoodie */}
          <path d="M11 64 C13 49 21 45 32 45 C43 45 51 49 53 64 Z" fill="#059669" stroke={INK} strokeWidth="1.5" />
          <path d="M26.5 49 V58 M37.5 49 V58" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="18" cy="21" r="5.8" fill="#92400E" stroke={INK} strokeWidth="1.5" />
          <circle cx="46" cy="21" r="5.8" fill="#92400E" stroke={INK} strokeWidth="1.5" />
          <circle cx="18" cy="21" r="2.8" fill="#D97706" />
          <circle cx="46" cy="21" r="2.8" fill="#D97706" />
          <ellipse cx="32" cy="34" rx="15.8" ry="14.2" fill="#B45309" stroke={INK} strokeWidth="1.55" />
          <ellipse cx="32" cy="39" rx="7.8" ry="5.5" fill="#FEF3C7" />
          {/* Aviator Shades */}
          <rect x="18" y="26.5" width="12.5" height="8" rx="2.8" fill="#111827" stroke={accent} strokeWidth="1.4" />
          <rect x="33.5" y="26.5" width="12.5" height="8" rx="2.8" fill="#111827" stroke={accent} strokeWidth="1.4" />
          <path d="M30.5 29.5 H33.5" stroke={accent} strokeWidth="1.5" />
          <path d="M20.5 28.8 L24 32.4 M36 28.8 L39.5 32.4" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.65" strokeLinecap="round" />
          <ellipse cx="32" cy="37.4" rx="3" ry="2.1" fill={INK} />
          <path d="M28.5 41.4 Q32 43.6 35.5 41.4" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );

    case 'shiba':
      return (
        <g>
          {/* Indigo Haori Collar */}
          <path d="M11 64 C13 49 21 45 32 45 C43 45 51 49 53 64 Z" fill="#1E293B" stroke={INK} strokeWidth="1.5" />
          <path d="M23 46 L32 58 L41 46" fill="none" stroke="#E11D48" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          {/* Shiba Ears */}
          <polygon points="15.5,28 19,11.5 29,21.5" fill="#D97706" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <polygon points="48.5,28 45,11.5 35,21.5" fill="#D97706" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <polygon points="19,25 20.5,16 26.5,22" fill="#FEF3C7" />
          <polygon points="45,25 43.5,16 37.5,22" fill="#FEF3C7" />
          {/* Head */}
          <ellipse cx="32" cy="35" rx="15.8" ry="13.8" fill={`url(#${uid}-warm)`} stroke={INK} strokeWidth="1.55" />
          <path d="M18 37 C18 31 24 31 32 34 C40 31 46 31 46 37 C46 44.5 40 48.2 32 48.2 C24 48.2 18 44.5 18 37 Z" fill="#FFFFFF" />
          {/* Samurai Headband */}
          <rect x="16" y="22.8" width="32" height="5" rx="2.3" fill="#E11D48" stroke={INK} strokeWidth="1.3" />
          <circle cx="32" cy="25.3" r="1.8" fill="#FDE047" />
          {/* Wink & Sparkle Eye */}
          <GlossyEye cx={25.5} cy={33.2} r={2.6} iris="#1E293B" />
          <GlossyEye cx={38.5} cy={33.2} r={2.8} wink />
          <ellipse cx="32" cy="37.8" rx="2.8" ry="2" fill={INK} />
          <path d="M28.5 41.8 Q32 44.4 35.5 41.8" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );

    case 'gorilla':
      return (
        <g>
          {/* Bomber Jacket */}
          <path d="M11 64 C13 49 21 45 32 45 C43 45 51 49 53 64 Z" fill="#1E293B" stroke={INK} strokeWidth="1.5" />
          <path d="M26 46 L32 54 L38 46" fill="none" stroke="#84CC16" strokeWidth="2.2" strokeLinecap="round" />
          {/* Studio Headphones */}
          <path d="M13 33.5 C13 15.5 51 15.5 51 33.5" fill="none" stroke="#84CC16" strokeWidth="3.4" strokeLinecap="round" />
          <rect x="10" y="27.5" width="6" height="12.5" rx="3" fill="#A3E635" stroke={INK} strokeWidth="1.4" />
          <rect x="48" y="27.5" width="6" height="12.5" rx="3" fill="#A3E635" stroke={INK} strokeWidth="1.4" />
          {/* Gorilla Head */}
          <ellipse cx="32" cy="35" rx="14.8" ry="15" fill="#334155" stroke={INK} strokeWidth="1.55" />
          <ellipse cx="32" cy="39" rx="10.8" ry="8.8" fill="#94A3B8" />
          <path d="M21 29 Q32 26 43 29" fill="none" stroke={INK} strokeWidth="2.7" strokeLinecap="round" />
          <GlossyEye cx={26.5} cy={32.2} r={2.5} iris="#1E293B" sparkle="#D5FF40" />
          <GlossyEye cx={37.5} cy={32.2} r={2.5} iris="#1E293B" sparkle="#D5FF40" />
          <circle cx="29.5" cy="37.8" r="1.3" fill={INK} />
          <circle cx="34.5" cy="37.8" r="1.3" fill={INK} />
          <path d="M26 42.8 Q32 45.8 38 42.8" fill="none" stroke={INK} strokeWidth="1.75" strokeLinecap="round" />
        </g>
      );

    case 'fox':
      return (
        <g>
          {/* Teal Varsity Jacket */}
          <path d="M11 64 C13 49 21 45 32 45 C43 45 51 49 53 64 Z" fill="#0F766E" stroke={INK} strokeWidth="1.5" />
          <path d="M25 46 L32 56 L39 46" fill="#FFFFFF" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
          {/* Fox Ears & Head */}
          <polygon points="15,28 19,10.5 29,20.5" fill="#EA580C" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <polygon points="49,28 45,10.5 35,20.5" fill="#EA580C" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <path d="M16 33 C16 22.5 23 19.5 32 19.5 C41 19.5 48 22.5 48 33 L32 49 Z" fill="#F97316" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <path d="M17.2 33.5 L32 47.8 L46.8 33.5 C43.5 37.2 38 38.2 32 38.2 C26 38.2 20.5 37.2 17.2 33.5 Z" fill="#FFFFFF" />
          {/* Tilted Streetwear Cap */}
          <path d="M18 24.5 C18 16 46 16 46 24.5 Z" fill="#0D9488" stroke={INK} strokeWidth="1.5" />
          <path d="M32 22 L53 24.5 L46 26.8 L32 24.5 Z" fill="#14B8A6" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
          <circle cx="32" cy="20.8" r="1.7" fill="#FEF08A" />
          <GlossyEye cx={25.5} cy={32.2} r={2.5} iris="#1E293B" />
          <GlossyEye cx={38.5} cy={32.2} r={2.5} iris="#1E293B" />
          <circle cx="32" cy="43" r="2.5" fill={INK} />
        </g>
      );

    case 'monkey':
      return (
        <g>
          {/* Astronaut Suit Collar */}
          <path d="M12 64 C14 50 21 47 32 47 C43 47 50 50 52 64 Z" fill="#F8FAFC" stroke={INK} strokeWidth="1.5" />
          <rect x="23" y="48.5" width="18" height="4" rx="2" fill="#7C3AED" />
          {/* Space Helmet Bubble */}
          <circle cx="32" cy="34" r="20.5" fill="#EDE9FE" fillOpacity="0.48" stroke="#7C3AED" strokeWidth="2.1" />
          <circle cx="17.5" cy="33" r="4.8" fill="#92400E" stroke={INK} strokeWidth="1.45" />
          <circle cx="46.5" cy="33" r="4.8" fill="#92400E" stroke={INK} strokeWidth="1.45" />
          <circle cx="32" cy="34" r="13.2" fill="#78350F" stroke={INK} strokeWidth="1.5" />
          <ellipse cx="32" cy="38" rx="9.2" ry="6.8" fill="#FEF3C7" />
          <circle cx="27" cy="30.2" r="4" fill="#FEF3C7" />
          <circle cx="37" cy="30.2" r="4" fill="#FEF3C7" />
          <GlossyEye cx={27} cy={30.8} r={2.3} iris="#451A03" />
          <GlossyEye cx={37} cy={30.8} r={2.3} iris="#451A03" />
          <path d="M27.5 39.2 Q32 43.2 36.5 39.2" fill="none" stroke={INK} strokeWidth="1.55" strokeLinecap="round" />
          <path d="M19 19.5 Q27 15 36 16.8" fill="none" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
        </g>
      );

    case 'bull':
      return (
        <g>
          {/* Rockstar Leather Jacket */}
          <path d="M11 64 C13 49 21 45 32 45 C43 45 51 49 53 64 Z" fill="#18181B" stroke={INK} strokeWidth="1.5" />
          <path d="M23 46 L32 57 L41 46" fill="none" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
          {/* Curved Horns */}
          <path d="M18 24 C10 20 10 11 16 10 C15 15 18 18 22 20 Z" fill="#FEF08A" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M46 24 C54 20 54 11 48 10 C49 15 46 18 42 20 Z" fill="#FEF08A" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          {/* Bull Head */}
          <path d="M18 24 C18 18 46 18 46 24 L43 44.5 C42 48.5 22 48.5 21 44.5 Z" fill="#57534E" stroke={INK} strokeWidth="1.55" />
          <ellipse cx="32" cy="41" rx="9.8" ry="6.2" fill="#D6D3D1" stroke={INK} strokeWidth="1.3" />
          <GlossyEye cx={25.5} cy={30.2} r={2.6} iris="#F59E0B" />
          <GlossyEye cx={38.5} cy={30.2} r={2.6} iris="#F59E0B" />
          {/* Gold Nose Ring */}
          <circle cx="32" cy="44" r="4" fill="none" stroke="#F59E0B" strokeWidth="2.2" />
          <circle cx="28.5" cy="40" r="1.3" fill={INK} />
          <circle cx="35.5" cy="40" r="1.3" fill={INK} />
        </g>
      );

    // ========================
    // GIRLS (10 Characters)
    // ========================
    case 'powerpuff-blossom':
      return (
        <g>
          {/* Powerpuff Pink Dress Collar */}
          <path d="M14 64 C16 51 22 48 32 48 C42 48 48 51 50 64 Z" fill="#EC4899" stroke={INK} strokeWidth="1.5" />
          <rect x="17" y="55" width="30" height="4.2" fill={INK} />
          {/* Iconic Red Bow */}
          <polygon points="32,16.5 18.5,7.5 21.5,20.5" fill="#EF4444" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="32,16.5 45.5,7.5 42.5,20.5" fill="#EF4444" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="32" cy="16.5" r="3" fill="#DC2626" stroke={INK} strokeWidth="1.3" />
          {/* Lush Ginger Hair */}
          <ellipse cx="32" cy="34.5" rx="18" ry="15.8" fill="#F97316" stroke={INK} strokeWidth="1.55" />
          <ellipse cx="32" cy="36.2" rx="14.4" ry="12.8" fill="#FFE4D6" stroke={INK} strokeWidth="1.45" />
          <path d="M17.6 31.2 Q25 22.5 32 28.5 Q39 22.5 46.4 31.2 Q43 20.5 32 20.5 Q21 20.5 17.6 31.2 Z" fill="#F97316" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M23 23.2 Q32 20.5 41 23.2" fill="none" stroke="#FDBA74" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
          <PowerpuffEye cx={25} cy={36.2} iris="#EC4899" />
          <PowerpuffEye cx={39} cy={36.2} iris="#EC4899" />
          <circle cx="19.5" cy="40.8" r="1.9" fill="#FB7185" opacity="0.5" />
          <circle cx="44.5" cy="40.8" r="1.9" fill="#FB7185" opacity="0.5" />
          <path d="M29.5 43.8 Q32 46 34.5 43.8" fill="none" stroke={INK} strokeWidth="1.45" strokeLinecap="round" />
        </g>
      );

    case 'powerpuff-bubbles':
      return (
        <g>
          {/* Powerpuff Sky-Blue Dress Collar */}
          <path d="M14 64 C16 51 22 48 32 48 C42 48 48 51 50 64 Z" fill="#0EA5E9" stroke={INK} strokeWidth="1.5" />
          <rect x="17" y="55" width="30" height="4.2" fill={INK} />
          {/* Golden Pigtails */}
          <circle cx="12.5" cy="27.5" r="6.5" fill="#FACC15" stroke={INK} strokeWidth="1.5" />
          <circle cx="51.5" cy="27.5" r="6.5" fill="#FACC15" stroke={INK} strokeWidth="1.5" />
          <circle cx="17.5" cy="28.5" r="2.2" fill="#0EA5E9" stroke={INK} strokeWidth="1" />
          <circle cx="46.5" cy="28.5" r="2.2" fill="#0EA5E9" stroke={INK} strokeWidth="1" />
          {/* Head & Hair */}
          <ellipse cx="32" cy="34.8" rx="14.8" ry="13.8" fill="#FFE4D6" stroke={INK} strokeWidth="1.55" />
          <path d="M17.2 31.2 Q24 23.2 32 27.2 Q40 23.2 46.8 31.2 Q44.8 18.5 32 18.5 Q19.2 18.5 17.2 31.2 Z" fill="#FACC15" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M23 22 Q32 19.5 41 22" fill="none" stroke="#FEF9C3" strokeWidth="1.4" strokeLinecap="round" />
          <PowerpuffEye cx={25} cy={35.8} iris="#0EA5E9" />
          <PowerpuffEye cx={39} cy={35.8} iris="#0EA5E9" />
          <circle cx="19.5" cy="40.8" r="2" fill="#FB7185" opacity="0.55" />
          <circle cx="44.5" cy="40.8" r="2" fill="#FB7185" opacity="0.55" />
          <path d="M29.5 42.8 Q32 45.2 34.5 42.8" fill="none" stroke={INK} strokeWidth="1.45" strokeLinecap="round" />
        </g>
      );

    case 'powerpuff-buttercup':
      return (
        <g>
          {/* Powerpuff Emerald Dress Collar */}
          <path d="M14 64 C16 51 22 48 32 48 C42 48 48 51 50 64 Z" fill="#22C55E" stroke={INK} strokeWidth="1.5" />
          <rect x="17" y="55" width="30" height="4.2" fill={INK} />
          {/* Spiky Dark Bob */}
          <path d="M13.5 34.5 L18 18 L27 21.5 L32 14 L37 21.5 L46 18 L50.5 34.5 L46 42.5 L18 42.5 Z" fill="#18181B" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <ellipse cx="32" cy="35.2" rx="14.4" ry="13.2" fill="#FFE4D6" stroke={INK} strokeWidth="1.45" />
          <path d="M17.6 30.2 L25 24.2 L32 29.2 L39 24.2 L46.4 30.2 Q43 19.5 32 19.5 Q21 19.5 17.6 30.2 Z" fill="#18181B" />
          <PowerpuffEye cx={25} cy={35.8} iris="#22C55E" />
          <PowerpuffEye cx={39} cy={35.8} iris="#22C55E" />
          <path d="M28.5 43.2 Q32.5 44.8 36.8 41.8" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );

    case 'tigress':
      return (
        <g>
          {/* Royal Berry-Gold Cape */}
          <path d="M11 64 C13 49 21 45 32 45 C43 45 51 49 53 64 Z" fill="#881337" stroke={INK} strokeWidth="1.5" />
          <path d="M24 46 Q32 52 40 46" fill="none" stroke="#FACC15" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="17.5" cy="22" r="5.2" fill="#F59E0B" stroke={INK} strokeWidth="1.5" />
          <circle cx="46.5" cy="22" r="5.2" fill="#F59E0B" stroke={INK} strokeWidth="1.5" />
          <circle cx="17.5" cy="22" r="2.5" fill="#FEF3C7" />
          <circle cx="46.5" cy="22" r="2.5" fill="#FEF3C7" />
          {/* Jeweled Tiara */}
          <polygon points="25,20.2 27.5,12 32,16.8 36.5,12 39,20.2" fill="#FACC15" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <circle cx="32" cy="18" r="1.4" fill="#EC4899" />
          {/* Face */}
          <ellipse cx="32" cy="35" rx="15.2" ry="13.8" fill={`url(#${uid}-warm)`} stroke={INK} strokeWidth="1.55" />
          <ellipse cx="32" cy="40.5" rx="7.6" ry="5.4" fill="#FFFFFF" />
          <path d="M17.2 33 L22 34 M17.2 37.5 L22 37.5 M46.8 33 L42 34 M46.8 37.5 L42 37.5" stroke={INK} strokeWidth="1.75" strokeLinecap="round" />
          {/* Winged Eyeliner + Emerald Eyes */}
          <path d="M20 30.8 L28 32.5 M44 30.8 L36 32.5" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
          <GlossyEye cx={25.5} cy={33.2} r={2.8} iris="#10B981" />
          <GlossyEye cx={38.5} cy={33.2} r={2.8} iris="#10B981" />
          <polygon points="30,38 34,38 32,40.5" fill="#E11D48" />
          <path d="M28.5 42.2 Q32 44.3 35.5 42.2" fill="none" stroke={INK} strokeWidth="1.45" strokeLinecap="round" />
        </g>
      );

    case 'suit-kitty':
      return (
        <g>
          {/* Tailored Violet Blazer + Gold Bowtie */}
          <path d="M11 64 C13 49 21 45 32 45 C43 45 51 49 53 64 Z" fill="#7E22CE" stroke={INK} strokeWidth="1.5" />
          <path d="M25.5 45.5 L32 58.5 L38.5 45.5 Z" fill="#FFFFFF" stroke={INK} strokeWidth="1.15" />
          <polygon points="32,49 25.5,45.8 25.5,52.2" fill="#FACC15" stroke={INK} strokeWidth="1" />
          <polygon points="32,49 38.5,45.8 38.5,52.2" fill="#FACC15" stroke={INK} strokeWidth="1" />
          {/* Kitty Head */}
          <polygon points="16.5,27.5 19,11.5 29,20.5" fill="#FFFFFF" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <polygon points="47.5,27.5 45,11.5 35,20.5" fill="#FFFFFF" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <polygon points="19.5,24.8 20.5,16 26.5,21.2" fill="#F472B6" />
          <polygon points="44.5,24.8 43.5,16 37.5,21.2" fill="#F472B6" />
          <ellipse cx="32" cy="32.2" rx="14.5" ry="13" fill="#FFFFFF" stroke={INK} strokeWidth="1.55" />
          <GlossyEye cx={26} cy={31.2} r={2.9} iris="#9333EA" />
          <GlossyEye cx={38} cy={31.2} r={2.9} iris="#9333EA" />
          <circle cx="20.5" cy="35.5" r="2" fill="#F472B6" opacity="0.45" />
          <circle cx="43.5" cy="35.5" r="2" fill="#F472B6" opacity="0.45" />
          <polygon points="30.5,35 33.5,35 32,37" fill="#EC4899" />
          <path d="M28.5 38.6 Q32 40.6 35.5 38.6" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );

    case 'neon-fox':
      return (
        <g>
          {/* Stylish Magenta Turtleneck */}
          <path d="M12 64 C14 50 21 46 32 46 C43 46 50 50 52 64 Z" fill="#BE185D" stroke={INK} strokeWidth="1.5" />
          <polygon points="15,28 19,10 29,20.5" fill="#EC4899" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <polygon points="49,28 45,10 35,20.5" fill="#EC4899" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <path d="M16 33 C16 23 23 20 32 20 C41 20 48 23 48 33 L32 49 Z" fill="#F43F5E" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <path d="M17.2 33.5 L32 47.8 L46.8 33.5 C43.5 37.2 38 38.2 32 38.2 C26 38.2 20.5 37.2 17.2 33.5 Z" fill="#FFFFFF" />
          <GlossyEye cx={25.5} cy={31.8} r={2.9} iris="#E11D48" />
          <GlossyEye cx={38.5} cy={31.8} r={2.9} iris="#E11D48" />
          <circle cx="32" cy="43" r="2.3" fill={INK} />
        </g>
      );

    case 'cyber-bunny':
      return (
        <g>
          {/* Lavender Hoodie */}
          <path d="M12 64 C14 50 21 46 32 46 C43 46 50 50 52 64 Z" fill="#7C3AED" stroke={INK} strokeWidth="1.5" />
          <ellipse cx="24" cy="17.5" rx="4.6" ry="12" fill="#EDE9FE" stroke={INK} strokeWidth="1.5" />
          <ellipse cx="40" cy="17.5" rx="4.6" ry="12" fill="#EDE9FE" stroke={INK} strokeWidth="1.5" />
          <ellipse cx="24" cy="17.5" rx="2.2" ry="8" fill="#F472B6" />
          <ellipse cx="40" cy="17.5" rx="2.2" ry="8" fill="#F472B6" />
          <ellipse cx="32" cy="36" rx="14.8" ry="12.8" fill="#F5F3FF" stroke={INK} strokeWidth="1.55" />
          {/* Star Hairclip */}
          <circle cx="43.5" cy="27.2" r="3" fill="#8B5CF6" stroke={INK} strokeWidth="1.2" />
          <GlossyEye cx={26} cy={35.2} r={2.9} iris="#6D28D9" />
          <GlossyEye cx={38} cy={35.2} r={2.9} iris="#6D28D9" />
          <circle cx="20.2" cy="39.2" r="2.1" fill="#F472B6" opacity="0.55" />
          <circle cx="43.8" cy="39.2" r="2.1" fill="#F472B6" opacity="0.55" />
          <polygon points="30.5,38.5 33.5,38.5 32,40.5" fill="#EC4899" />
        </g>
      );

    case 'starlight-lynx':
      return (
        <g>
          {/* Cosmic Indigo Cape */}
          <path d="M11 64 C13 49 21 45 32 45 C43 45 51 49 53 64 Z" fill="#312E81" stroke={INK} strokeWidth="1.5" />
          <path d="M24 46 Q32 52 40 46" fill="none" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" />
          <polygon points="16.5,27.5 18,11 29,20.5" fill="#94A3B8" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <polygon points="47.5,27.5 46,11 35,20.5" fill="#94A3B8" stroke={INK} strokeWidth="1.55" strokeLinejoin="round" />
          <path d="M18 11 L14.5 6.5 M46 11 L49.5 6.5" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="32" cy="34.2" rx="14.8" ry="13.2" fill="#E2E8F0" stroke={INK} strokeWidth="1.55" />
          <path d="M30 23.8 A3 3 0 1 0 34.5 27.2 A2.4 2.4 0 1 1 30 23.8 Z" fill="#F59E0B" />
          <GlossyEye cx={26} cy={33.2} r={2.8} iris="#4F46E5" sparkle="#FDE047" />
          <GlossyEye cx={38} cy={33.2} r={2.8} iris="#4F46E5" sparkle="#FDE047" />
          <polygon points="30.5,37.8 33.5,37.8 32,39.8" fill="#F43F5E" />
          <path d="M28.5 41.8 Q32 43.8 35.5 41.8" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );

    case 'mochi-panda':
      return (
        <g>
          {/* Pastel Coral Sweater */}
          <path d="M12 64 C14 50 21 46 32 46 C43 46 50 50 52 64 Z" fill="#FB7185" stroke={INK} strokeWidth="1.5" />
          <circle cx="17.5" cy="21" r="5.8" fill="#18181B" />
          <circle cx="46.5" cy="21" r="5.8" fill="#18181B" />
          {/* Bubblegum Bow */}
          <polygon points="44.5,18.5 39,14 39,23" fill="#FB7185" stroke={INK} strokeWidth="1.25" strokeLinejoin="round" />
          <polygon points="44.5,18.5 50,14 50,23" fill="#FB7185" stroke={INK} strokeWidth="1.25" strokeLinejoin="round" />
          <ellipse cx="32" cy="35" rx="15.8" ry="13.8" fill="#FFFFFF" stroke={INK} strokeWidth="1.55" />
          <ellipse cx="25" cy="33.5" rx="4.5" ry="5" transform="rotate(-15 25 33.5)" fill="#18181B" />
          <ellipse cx="39" cy="33.5" rx="4.5" ry="5" transform="rotate(15 39 33.5)" fill="#18181B" />
          <circle cx="25.4" cy="33" r="1.8" fill="#FFFFFF" />
          <circle cx="38.6" cy="33" r="1.8" fill="#FFFFFF" />
          <circle cx="19.5" cy="39.5" r="2.2" fill="#FDA4AF" opacity="0.78" />
          <circle cx="44.5" cy="39.5" r="2.2" fill="#FDA4AF" opacity="0.78" />
          <ellipse cx="32" cy="38.5" rx="2.5" ry="1.8" fill={INK} />
          <path d="M29 42 Q32 44.2 35 42" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );

    case 'cosmic-owl':
    default:
      return (
        <g>
          {/* Plum Academic Cape */}
          <path d="M12 64 C14 50 21 46 32 46 C43 46 50 50 52 64 Z" fill="#5B21B6" stroke={INK} strokeWidth="1.5" />
          <polygon points="18,24 16,13 27,20" fill="#7C3AED" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="46,24 48,13 37,20" fill="#7C3AED" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <ellipse cx="32" cy="35" rx="15.8" ry="14.5" fill="#8B5CF6" stroke={INK} strokeWidth="1.55" />
          <circle cx="25" cy="33" r="6.4" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="1.8" />
          <circle cx="39" cy="33" r="6.4" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="1.8" />
          <path d="M31.4 33 H32.6" stroke="#F59E0B" strokeWidth="1.8" />
          <GlossyEye cx={25.5} cy={33} r={2.8} iris="#4C1D95" />
          <GlossyEye cx={38.5} cy={33} r={2.8} iris="#4C1D95" />
          <polygon points="29.5,38 34.5,38 32,43" fill="#F59E0B" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        </g>
      );
  }
}

export default function ProfileAvatar({
  name,
  email,
  userKey,
  avatarUrl,
  characterId = null,
  className = 'w-full h-full',
  preferCharacter = true,
}) {
  const uid = useId().replace(/:/g, '');
  const resolvedKey = userKey || email || 'default';
  const [savedId, setSavedId] = useState(() => getSavedProfileCharacterId(resolvedKey));

  useEffect(() => {
    setSavedId(getSavedProfileCharacterId(resolvedKey));
    const onChanged = (e) => {
      if (!e?.detail?.userKey || e.detail.userKey === resolvedKey) {
        setSavedId(getSavedProfileCharacterId(resolvedKey));
      }
    };
    window.addEventListener(PROFILE_CHARACTER_CHANGE_EVENT, onChanged);
    return () => window.removeEventListener(PROFILE_CHARACTER_CHANGE_EVENT, onChanged);
  }, [resolvedKey]);

  const effectiveOverride = characterId || savedId;

  if (avatarUrl && !preferCharacter && !effectiveOverride) {
    return (
      <img
        src={avatarUrl}
        alt={name || 'Creator'}
        className={`${className} object-cover`}
      />
    );
  }

  const character = resolveProfileCharacter(name || email || 'ZeroLens Creator', effectiveOverride);

  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label={`${character.name} (${character.title})`}
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={character.bgGradient[0]} />
          <stop offset="100%" stopColor={character.bgGradient[1]} />
        </linearGradient>
        <linearGradient id={`${uid}-warm`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id={`${uid}-suit`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#27272A" />
          <stop offset="100%" stopColor="#09090B" />
        </linearGradient>
      </defs>

      <rect width="64" height="64" fill={`url(#${uid}-bg)`} />
      <CreativeWhiteBackdrop
        pattern={character.bgPattern}
        accent={character.bgAccent}
        soft={character.bgSoft}
      />
      <CharacterArtwork species={character.species} accent={character.bgAccent} uid={uid} />
    </svg>
  );
}
