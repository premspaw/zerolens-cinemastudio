import React, { useId } from 'react';
import { cn } from '../../lib/utils';

/**
 * Complete bespoke 3D sculpted SVG icon suite for ZeroLens Sidebar & MobileNav.
 * Crafted on a unified 48x48 studio coordinate system with consistent top-left key light,
 * extruded depth undersides, dual-facet 3D bevels, specular highlights, and ambient shadows.
 * Pure GPU-composited SVG (zero WebGL overhead, crisp on all Retina/HiDPI displays).
 */

const baseIconClass = (active, className) =>
  cn(
    'shrink-0 select-none transition-all duration-300',
    active
      ? 'brightness-110 saturate-[1.2]'
      : 'opacity-90 group-hover/navitem:opacity-100 group-hover/navitem:brightness-110 group-hover/navitem:saturate-[1.15]',
    className
  );

/* 1. AI Reel Editor — Sculpted 3D obsidian timeline deck + magnetic cyan/lime clips + neon playhead + cut glint */
export function Icon3DEdits({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-base`} x1="6" y1="10" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B4259" />
          <stop offset="50%" stopColor="#1A1E2B" />
          <stop offset="100%" stopColor="#0B0D14" />
        </linearGradient>
        <linearGradient id={`${uid}-cyan`} x1="10" y1="16" x2="26" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="55%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>
        <linearGradient id={`${uid}-lime`} x1="16" y1="24" x2="38" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4FF94" />
          <stop offset="55%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#65A30D" />
        </linearGradient>
        <linearGradient id={`${uid}-violet`} x1="25" y1="16" x2="39" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DDD6FE" />
          <stop offset="55%" stopColor="#A78BFA" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Extruded 3D bottom lip */}
        <rect x="5" y="13" width="38" height="28" rx="9" fill="#07090F" />
        {/* Main glossy dark-glass deck */}
        <rect x="5" y="10" width="38" height="28" rx="9" fill={`url(#${uid}-base)`} stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
        {/* Specular top rim */}
        <path d="M13 11.6H35" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
        {/* Track 1 clips */}
        <rect x="9.5" y="17" width="12.5" height="6.2" rx="2.4" fill={`url(#${uid}-cyan)`} />
        <path d="M11.5 18.4H19.5" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="0.9" strokeLinecap="round" />
        <rect x="24.5" y="17" width="14" height="6.2" rx="2.4" fill={`url(#${uid}-violet)`} />
        <path d="M26.5 18.4H36" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="0.9" strokeLinecap="round" />
        {/* Track 2 clips */}
        <rect x="9.5" y="25.8" width="17.5" height="6.2" rx="2.4" fill={`url(#${uid}-lime)`} />
        <path d="M11.5 27.2H24.5" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="0.9" strokeLinecap="round" />
        <rect x="29.5" y="25.8" width="9" height="6.2" rx="2.4" fill={`url(#${uid}-cyan)`} opacity="0.88" />
        {/* Glowing 3D Playhead Blade */}
        <rect x="22" y="13.5" width="2.8" height="21.5" rx="1.4" fill={`url(#${uid}-lime)`} />
        <path d="M19 10.5H27.8L23.4 16L19 10.5Z" fill="#F4FF94" stroke="#0B0D14" strokeWidth="0.9" strokeLinejoin="round" />
      </g>
      {/* Floating 3D Sparkle Cut Glint */}
      <path d="M39 3.5L40.5 7.8L44.8 9.3L40.5 10.8L39 15.1L37.5 10.8L33.2 9.3L37.5 7.8L39 3.5Z" fill="#D5FF40" />
      <circle cx="39" cy="9.3" r="1.4" fill="#FFFFFF" />
    </svg>
  );
}

/* 2. AI — Sculpted 3D multifaceted holographic diamond-star prism + orbiting crystal orbs */
export function Icon3DAI({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-light`} x1="8" y1="4" x2="24" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="35%" stopColor="#F3FF96" />
          <stop offset="100%" stopColor="#C8F135" />
        </linearGradient>
        <linearGradient id={`${uid}-shade`} x1="22" y1="12" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C8F135" />
          <stop offset="55%" stopColor="#00E88F" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <linearGradient id={`${uid}-sub`} x1="32" y1="6" x2="44" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="55%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#D5FF40" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#00FF87" stopOpacity="0" />
        </radialGradient>
        <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.4" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      {/* Ambient plasma halo */}
      <circle cx="22" cy="25" r="15" fill={`url(#${uid}-glow)`} />
      <g filter={`url(#${uid}-sh)`}>
        {/* Left/Top lit 3D crystal facets */}
        <path d="M22 5L22 25L4 25L16.5 19.5L22 5Z" fill={`url(#${uid}-light)`} />
        <path d="M22 25L22 44L16.5 30.5L4 25L22 25Z" fill="#B6E62E" />
        {/* Right/Bottom deep beveled facets */}
        <path d="M22 5L27.5 19.5L40 25L22 25L22 5Z" fill="#E6FF70" />
        <path d="M22 25L40 25L27.5 30.5L22 44L22 25Z" fill={`url(#${uid}-shade)`} />
        {/* Inner glowing diamond core */}
        <path d="M22 17.5L26 25L22 32.5L18 25L22 17.5Z" fill="#FFFFFF" fillOpacity="0.88" />
        {/* Orbiting cyan secondary 3D star */}
        <path d="M37.5 5.5L39.6 10.9L45 13L39.6 15.1L37.5 20.5L35.4 15.1L30 13L35.4 10.9L37.5 5.5Z" fill={`url(#${uid}-sub)`} />
        <circle cx="37.5" cy="13" r="1.4" fill="#FFFFFF" />
        {/* Tiny warm accent orb */}
        <circle cx="10" cy="11" r="2.4" fill="#FDE047" />
        <circle cx="9.2" cy="10.2" r="0.8" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

/* 3. Image — Sculpted 3D tilted glossy polaroid stack + dual-facet mountain + 3D sun + lime badge */
export function Icon3DImage({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-back`} x1="4" y1="6" x2="32" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#1E1B4B" />
        </linearGradient>
        <linearGradient id={`${uid}-front`} x1="10" y1="9" x2="40" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2E364D" />
          <stop offset="55%" stopColor="#161B29" />
          <stop offset="100%" stopColor="#090C14" />
        </linearGradient>
        <linearGradient id={`${uid}-m1`} x1="14" y1="22" x2="28" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6FF70" />
          <stop offset="60%" stopColor="#84CC16" />
          <stop offset="100%" stopColor="#3F6212" />
        </linearGradient>
        <linearGradient id={`${uid}-m2`} x1="25" y1="23" x2="39" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <radialGradient id={`${uid}-sun`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="55%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#EA580C" />
        </radialGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Back tilted glossy card */}
        <g transform="rotate(-11 20 23)">
          <rect x="6" y="8" width="26" height="27" rx="7" fill={`url(#${uid}-back)`} stroke="rgba(255,255,255,0.28)" strokeWidth="1.1" />
        </g>
        {/* Front extruded frame underside */}
        <rect x="11" y="13" width="30" height="29" rx="8" fill="#06080E" />
        {/* Front glossy glass photo frame */}
        <rect x="11" y="10" width="30" height="29" rx="8" fill={`url(#${uid}-front)`} stroke="rgba(255,255,255,0.3)" strokeWidth="1.25" />
        <path d="M17 11.7H35" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.2" strokeLinecap="round" />
        {/* 3D Glowing Sun Orb */}
        <circle cx="21" cy="19" r="3.6" fill={`url(#${uid}-sun)`} />
        <circle cx="19.8" cy="17.8" r="1.1" fill="#FFFFFF" opacity="0.85" />
        {/* Dual-facet 3D Mountain Peaks */}
        <path d="M14.5 34.5L23.5 23L31 34.5H14.5Z" fill={`url(#${uid}-m1)`} />
        <path d="M23.5 23L27.5 34.5H31L23.5 23Z" fill="#4D7C0F" opacity="0.65" />
        <path d="M25.5 34.5L32 25.5L38 34.5H25.5Z" fill={`url(#${uid}-m2)`} />
        {/* Floating glossy corner sparkle */}
        <circle cx="38" cy="11" r="5" fill="#D5FF40" stroke="#090C14" strokeWidth="1.6" />
        <path d="M38 8.3L38.7 10.3L40.7 11L38.7 11.7L38 13.7L37.3 11.7L35.3 11L37.3 10.3L38 8.3Z" fill="#090C14" />
      </g>
    </svg>
  );
}

/* 4. UGC Engine — Sculpted 3D warm-gold creator phone + popping vinyl creator bust + glossy heart bubble */
export function Icon3DUGC({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-phone`} x1="8" y1="6" x2="34" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <radialGradient id={`${uid}-bust`} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="55%" stopColor="#FCD34D" />
          <stop offset="100%" stopColor="#D97706" />
        </radialGradient>
        <linearGradient id={`${uid}-heart`} x1="29" y1="8" x2="43" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDA4AF" />
          <stop offset="55%" stopColor="#F43F5E" />
          <stop offset="100%" stopColor="#9F1239" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Extruded gold phone chassis */}
        <rect x="9" y="8" width="24" height="36" rx="7" fill="#78350F" />
        <rect x="8" y="6" width="24" height="36" rx="7" fill={`url(#${uid}-phone)`} stroke="rgba(255,255,255,0.45)" strokeWidth="1.1" />
        {/* Inner OLED viewfinder screen */}
        <rect x="11" y="9.5" width="18" height="29" rx="4.5" fill="#14110D" />
        {/* Top pill speaker */}
        <rect x="16.5" y="11" width="7" height="1.6" rx="0.8" fill="rgba(255,255,255,0.28)" />
        {/* 3D Clay Creator Portrait inside screen */}
        <circle cx="20" cy="20.5" r="4.6" fill={`url(#${uid}-bust)`} />
        <ellipse cx="18.4" cy="18.9" rx="1.4" ry="0.9" transform="rotate(-25 18.4 18.9)" fill="#FFFFFF" opacity="0.8" />
        <path d="M12.5 34.5C13.3 28.4 16.2 26.2 20 26.2C23.8 26.2 26.7 28.4 27.5 34.5H12.5Z" fill={`url(#${uid}-bust)`} />
        {/* Floating 3D Viral Heart Medallion */}
        <circle cx="35.5" cy="15.5" r="8.2" fill={`url(#${uid}-heart)`} stroke="#14110D" strokeWidth="1.8" />
        <path d="M35.5 19.6C35.5 19.6 31.3 16.9 31.3 14.2C31.3 12.9 32.3 12 33.5 12C34.4 12 35.1 12.5 35.5 13.2C35.9 12.5 36.6 12 37.5 12C38.7 12 39.7 12.9 39.7 14.2C39.7 16.9 35.5 19.6 35.5 19.6Z" fill="#FFF1F2" />
      </g>
    </svg>
  );
}

/* 5. Avatar Studio — Sculpted 3D emerald holographic portrait bust inside glowing scanner corners */
export function Icon3DAvatar({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-bg`} x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#134E4A" />
          <stop offset="55%" stopColor="#0C2422" />
          <stop offset="100%" stopColor="#051010" />
        </linearGradient>
        <radialGradient id={`${uid}-fig`} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#ECFDF5" />
          <stop offset="48%" stopColor="#6EE7B7" />
          <stop offset="100%" stopColor="#059669" />
        </radialGradient>
        <linearGradient id={`${uid}-rim`} x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A7F3D0" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Extruded emerald glass tile */}
        <rect x="8" y="10" width="32" height="32" rx="10" fill="#030B0A" />
        <rect x="8" y="7.5" width="32" height="32" rx="10" fill={`url(#${uid}-bg)`} stroke="rgba(110,231,183,0.35)" strokeWidth="1.2" />
        <path d="M15 9.2H33" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.1" strokeLinecap="round" />
        {/* 3D Sculpted Clay Avatar Bust */}
        <circle cx="24" cy="19.5" r="6" fill={`url(#${uid}-fig)`} />
        <ellipse cx="22" cy="17.5" rx="2" ry="1.2" transform="rotate(-25 22 17.5)" fill="#FFFFFF" opacity="0.85" />
        <path d="M13.5 35.5C14.7 28.5 18.6 26.4 24 26.4C29.4 26.4 33.3 28.5 34.5 35.5H13.5Z" fill={`url(#${uid}-fig)`} />
        {/* 3D Glowing Focus Brackets */}
        <path d="M6 15V10.5C6 8 8 6 10.5 6H15" stroke={`url(#${uid}-rim)`} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M42 15V10.5C42 8 40 6 37.5 6H33" stroke={`url(#${uid}-rim)`} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M6 33V37.5C6 40 8 42 10.5 42H15" stroke={`url(#${uid}-rim)`} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M42 33V37.5C42 40 40 42 37.5 42H33" stroke={`url(#${uid}-rim)`} strokeWidth="2.6" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/* 6. Living Avatar — Sculpted 3D translucent electric-cyan holo chat bubble + live sonic core */
export function Icon3DLivingAvatar({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-bub`} x1="6" y1="6" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A5F3FC" />
          <stop offset="45%" stopColor="#06B6D4" />
          <stop offset="100%" stopColor="#155E75" />
        </linearGradient>
        <linearGradient id={`${uid}-inner`} x1="12" y1="12" x2="36" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#083344" />
          <stop offset="100%" stopColor="#041822" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Extruded bubble shadow */}
        <path d="M24 9C13.5 9 6 15.6 6 24C6 28.4 8.2 32.3 11.7 35L9.5 42.5L17.6 38.6C19.6 39.2 21.8 39.5 24 39.5C34.5 39.5 42 32.9 42 24C42 15.6 34.5 9 24 9Z" fill="#083344" />
        {/* Main glossy cyan 3D bubble */}
        <path d="M24 6.5C13.5 6.5 6 13.1 6 21.5C6 25.9 8.2 29.8 11.7 32.5L9.5 40L17.6 36.1C19.6 36.7 21.8 37 24 37C34.5 37 42 30.4 42 21.5C42 13.1 34.5 6.5 24 6.5Z" fill={`url(#${uid}-bub)`} stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" />
        {/* Recessed glass visor */}
        <rect x="12.5" y="14.5" width="23" height="14" rx="7" fill={`url(#${uid}-inner)`} stroke="rgba(165,243,252,0.45)" strokeWidth="1" />
        {/* Live neon cyan AI eyes + voice wave */}
        <circle cx="19" cy="21.5" r="2.3" fill="#00FFFF" />
        <circle cx="29" cy="21.5" r="2.3" fill="#00FFFF" />
        <rect x="23" y="18.2" width="2" height="6.6" rx="1" fill="#A5F3FC" />
        {/* Specular top gloss */}
        <path d="M16 9.5C19 8.4 25 8.2 30 9.6" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/* 7. Cinema Studio — Sculpted 3D fuchsia/magenta Hollywood clapperboard with hinged striped arm */
export function Icon3DCinema({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-slate`} x1="8" y1="18" x2="40" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B1D4A" />
          <stop offset="55%" stopColor="#1B1026" />
          <stop offset="100%" stopColor="#0C0712" />
        </linearGradient>
        <linearGradient id={`${uid}-clap`} x1="6" y1="6" x2="42" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5D0FE" />
          <stop offset="48%" stopColor="#E879F9" />
          <stop offset="100%" stopColor="#A21CAF" />
        </linearGradient>
        <linearGradient id={`${uid}-play`} x1="18" y1="24" x2="32" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FAE8FF" />
          <stop offset="55%" stopColor="#E879F9" />
          <stop offset="100%" stopColor="#C026D3" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Extruded slate bottom */}
        <rect x="7" y="21" width="34" height="22" rx="6" fill="#07040B" />
        {/* Main glossy slate */}
        <rect x="7" y="18.5" width="34" height="22" rx="6" fill={`url(#${uid}-slate)`} stroke="rgba(232,121,249,0.45)" strokeWidth="1.2" />
        {/* Hinged angled 3D top clapper bar */}
        <g transform="rotate(-11 8 18)">
          <rect x="6.5" y="9.5" width="35" height="8" rx="3" fill={`url(#${uid}-clap)`} stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
          {/* Diagonal dark slate stripes */}
          <path d="M13 10L17 17H21.5L17.5 10H13Z" fill="#1E0B29" opacity="0.82" />
          <path d="M24 10L28 17H32.5L28.5 10H24Z" fill="#1E0B29" opacity="0.82" />
          <path d="M35 10L38.5 16V10H35Z" fill="#1E0B29" opacity="0.82" />
        </g>
        {/* Chrome hinge rivet */}
        <circle cx="10.5" cy="18.5" r="2.2" fill="#F8FAFC" stroke="#1E0B29" strokeWidth="1" />
        {/* Glowing 3D Play Prism */}
        <path d="M20.5 24.5L31 29.8L20.5 35.1V24.5Z" fill={`url(#${uid}-play)`} />
        <path d="M20.5 24.5L31 29.8L20.5 29.8V24.5Z" fill="#FFFFFF" opacity="0.35" />
      </g>
    </svg>
  );
}

/* 8. Studio Generator — Sculpted 3D violet cinema camera with twin film reels, sapphire lens & red REC tally */
export function Icon3DStudio({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-cam`} x1="6" y1="16" x2="36" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C4B5FD" />
          <stop offset="45%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#4C1D95" />
        </linearGradient>
        <radialGradient id={`${uid}-reel`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#EDE9FE" />
          <stop offset="55%" stopColor="#A78BFA" />
          <stop offset="100%" stopColor="#5B21B6" />
        </radialGradient>
        <radialGradient id={`${uid}-lens`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="55%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0F172A" />
        </radialGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Twin 3D Film Reels */}
        <circle cx="15" cy="13.5" r="6.5" fill={`url(#${uid}-reel)`} stroke="rgba(255,255,255,0.4)" strokeWidth="1" />
        <circle cx="15" cy="13.5" r="2.1" fill="#1E1B4B" />
        <circle cx="27" cy="14.5" r="5.5" fill={`url(#${uid}-reel)`} stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
        <circle cx="27" cy="14.5" r="1.8" fill="#1E1B4B" />
        {/* Extruded matte lens cone */}
        <path d="M33 25L43 19.8V37.2L33 32V25Z" fill="#7C3AED" stroke="rgba(255,255,255,0.35)" strokeWidth="1" strokeLinejoin="round" />
        {/* Extruded camera underside */}
        <rect x="6" y="21" width="28" height="20" rx="6.5" fill="#2E1065" />
        {/* Main glossy violet camera chassis */}
        <rect x="6" y="18.5" width="28" height="20" rx="6.5" fill={`url(#${uid}-cam)`} stroke="rgba(255,255,255,0.42)" strokeWidth="1.2" />
        <path d="M12 20.2H28" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.2" strokeLinecap="round" />
        {/* Multi-coated Sapphire Optical Lens */}
        <circle cx="19" cy="28.5" r="5.8" fill="#0F172A" stroke="#DDD6FE" strokeWidth="1.4" />
        <circle cx="19" cy="28.5" r="4.1" fill={`url(#${uid}-lens)`} />
        <circle cx="17.4" cy="26.9" r="1.4" fill="#FFFFFF" opacity="0.9" />
        {/* Glowing Ruby REC Light */}
        <circle cx="29" cy="23.5" r="2" fill="#FB7185" />
        <circle cx="28.5" cy="23" r="0.7" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

/* 9. Marketing — Sculpted 3D coral-rose megaphone with chrome bell rim & glowing golden broadcast arcs */
export function Icon3DMarketing({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-horn`} x1="6" y1="10" x2="34" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FECDD3" />
          <stop offset="42%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#BE123C" />
        </linearGradient>
        <linearGradient id={`${uid}-rim`} x1="26" y1="8" x2="36" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>
        <linearGradient id={`${uid}-wave`} x1="36" y1="12" x2="45" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#FB7185" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Ergonomic 3D handle */}
        <path d="M13 28.5L16.5 39C17 40.5 18.6 41.2 20.1 40.7L21.5 40.2C22.8 39.8 23.4 38.4 23 37.1L19.8 27.5H13Z" fill="#334155" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
        {/* Megaphone Cone Body */}
        <path d="M8.5 19.5C6.6 19.9 5.5 21.8 5.9 23.7L6.7 26.8C7.1 28.7 9 29.8 10.9 29.4L32.5 33.5L28 9.5L8.5 19.5Z" fill={`url(#${uid}-horn)`} stroke="rgba(255,255,255,0.42)" strokeWidth="1.1" strokeLinejoin="round" />
        {/* Specular highlight stripe */}
        <path d="M11 20.8L25.5 13.8" stroke="#FFFFFF" strokeOpacity="0.62" strokeWidth="1.6" strokeLinecap="round" />
        {/* 3D Chrome Bell Opening */}
        <ellipse cx="30.3" cy="21.5" rx="4.4" ry="12.2" transform="rotate(-11 30.3 21.5)" fill={`url(#${uid}-rim)`} />
        <ellipse cx="30.6" cy="21.5" rx="2.5" ry="9.2" transform="rotate(-11 30.6 21.5)" fill="#4C0519" />
        {/* Broadcast Sound Waves */}
        <path d="M37.8 16.5C40.2 18.4 41.1 21.8 39.8 25" stroke={`url(#${uid}-wave)`} strokeWidth="2.8" strokeLinecap="round" />
        <path d="M41.5 12.8C45.1 16 46.2 21.8 44 27.2" stroke={`url(#${uid}-wave)`} strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
      </g>
    </svg>
  );
}

/* 10. 9:16 Templates — Sculpted 3D fanned vertical 9:16 reel cards (violet, cyan, hero neon-lime) */
export function Icon3DTemplates({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-left`} x1="6" y1="8" x2="24" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C4B5FD" />
          <stop offset="100%" stopColor="#5B21B6" />
        </linearGradient>
        <linearGradient id={`${uid}-right`} x1="24" y1="8" x2="42" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#0E7490" />
        </linearGradient>
        <linearGradient id={`${uid}-hero`} x1="14" y1="5" x2="34" y2="43" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2A3320" />
          <stop offset="55%" stopColor="#141812" />
          <stop offset="100%" stopColor="#090B09" />
        </linearGradient>
        <linearGradient id={`${uid}-lime`} x1="16" y1="12" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F3FF96" />
          <stop offset="55%" stopColor="#C8F135" />
          <stop offset="100%" stopColor="#65A30D" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Back left violet 9:16 card */}
        <g transform="rotate(-14 16 26)">
          <rect x="8" y="10" width="16" height="29" rx="4.5" fill={`url(#${uid}-left)`} stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
        </g>
        {/* Back right cyan 9:16 card */}
        <g transform="rotate(14 32 26)">
          <rect x="24" y="10" width="16" height="29" rx="4.5" fill={`url(#${uid}-right)`} stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
        </g>
        {/* Front hero 9:16 card */}
        <rect x="14.5" y="7.5" width="19" height="35" rx="5.5" fill="#060806" />
        <rect x="14.5" y="5.5" width="19" height="35" rx="5.5" fill={`url(#${uid}-hero)`} stroke={`url(#${uid}-lime)`} strokeWidth="1.7" />
        {/* Glossy top sheen */}
        <path d="M18.5 7.4H29.5" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.1" strokeLinecap="round" />
        {/* Mini layout blocks & 3D play triangle */}
        <path d="M21.5 16L28.5 20.2L21.5 24.4V16Z" fill={`url(#${uid}-lime)`} />
        <rect x="18" y="29" width="12" height="2.4" rx="1.2" fill="rgba(255,255,255,0.85)" />
        <rect x="19.5" y="33" width="9" height="2" rx="1" fill="#C8F135" opacity="0.85" />
      </g>
    </svg>
  );
}

/* 11. Remix Studio — Sculpted 3D twin-ribbon cycle arrows orbiting a glossy turntable disc */
export function Icon3DRemix({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-top`} x1="8" y1="6" x2="38" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5FF9E" />
          <stop offset="50%" stopColor="#D4FF00" />
          <stop offset="100%" stopColor="#65A30D" />
        </linearGradient>
        <linearGradient id={`${uid}-bot`} x1="10" y1="26" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5EEAD4" />
          <stop offset="55%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
        <radialGradient id={`${uid}-core`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="65%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#090D16" />
        </radialGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Center 3D glossy remix core */}
        <circle cx="24" cy="24" r="7.5" fill={`url(#${uid}-core)`} stroke="rgba(255,255,255,0.3)" strokeWidth="1.2" />
        <circle cx="24" cy="24" r="2.8" fill="#D4FF00" />
        <circle cx="23.1" cy="23.1" r="0.9" fill="#FFFFFF" />
        {/* Upper sculpted neon-lime 3D ribbon arc */}
        <path d="M10.5 20.5C12.2 13 18.8 8.5 26.5 9.2C31.2 9.6 35.1 12.1 37.4 15.8" stroke={`url(#${uid}-top)`} strokeWidth="5.2" strokeLinecap="round" />
        <path d="M38.8 9.2L39.6 18.2L30.8 16.4L38.8 9.2Z" fill="#E6FF70" />
        {/* Lower sculpted electric-teal 3D ribbon arc */}
        <path d="M37.5 27.5C35.8 35 29.2 39.5 21.5 38.8C16.8 38.4 12.9 35.9 10.6 32.2" stroke={`url(#${uid}-bot)`} strokeWidth="5.2" strokeLinecap="round" />
        <path d="M9.2 38.8L8.4 29.8L17.2 31.6L9.2 38.8Z" fill="#5EEAD4" />
      </g>
    </svg>
  );
}

/* 12. Motion Transfer — Sculpted 3D dual-facet high-voltage bolt bursting through cyan kinetic trail frames */
export function Icon3DMotionTransfer({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-boltL`} x1="12" y1="4" x2="26" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="32%" stopColor="#F5FF94" />
          <stop offset="100%" stopColor="#C8FF00" />
        </linearGradient>
        <linearGradient id={`${uid}-boltR`} x1="22" y1="14" x2="36" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C8FF00" />
          <stop offset="60%" stopColor="#84CC16" />
          <stop offset="100%" stopColor="#3F6212" />
        </linearGradient>
        <linearGradient id={`${uid}-trail`} x1="6" y1="12" x2="34" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#0284C7" stopOpacity="0.12" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Cascading kinetic motion-trail ghost plates */}
        <rect x="6" y="13" width="22" height="22" rx="6" fill={`url(#${uid}-trail)`} stroke="rgba(56,189,248,0.45)" strokeWidth="1" />
        <rect x="12" y="10" width="22" height="22" rx="6" fill="rgba(200,255,0,0.12)" stroke="rgba(200,255,0,0.35)" strokeWidth="1" />
        {/* Extruded dark shadow under bolt */}
        <path d="M29.5 6.5L14.5 27.5H24.5L21 43.5L37.5 22H27.2L29.5 6.5Z" fill="#1A2E05" />
        {/* Sculpted 3D Dual-Facet Lightning Bolt */}
        <path d="M28 4.5L13 25.5H23.2L19.5 41.5L25.5 23.5H17.5L28 4.5Z" fill={`url(#${uid}-boltL)`} />
        <path d="M28 4.5L25.5 20H36L19.5 41.5L25.5 23.5H17.5L28 4.5Z" fill={`url(#${uid}-boltR)`} />
        {/* Bright center ridge highlight */}
        <path d="M27.2 7.5L17 22.8" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="1.3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/* 13. MCP Connection — Sculpted 3D quantum silicon processor chip with gold-lime pins & glowing neural core */
export function Icon3DMCP({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-die`} x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#374151" />
          <stop offset="50%" stopColor="#181F2C" />
          <stop offset="100%" stopColor="#090C12" />
        </linearGradient>
        <linearGradient id={`${uid}-core`} x1="17" y1="17" x2="31" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F3FF96" />
          <stop offset="50%" stopColor="#C8F135" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
        <linearGradient id={`${uid}-pin`} x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#CA8A04" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Gold Metallic Connector Pins (all 4 sides) */}
        <g stroke={`url(#${uid}-pin)`} strokeWidth="2.8" strokeLinecap="round">
          <path d="M18 6V11M24 6V11M30 6V11" />
          <path d="M18 37V42M24 37V42M30 37V42" />
          <path d="M6 18H11M6 24H11M6 30H11" />
          <path d="M37 18H42M37 24H42M37 30H42" />
        </g>
        {/* Extruded obsidian silicon base */}
        <rect x="11" y="13" width="26" height="26" rx="6.5" fill="#05070B" />
        <rect x="11" y="10.5" width="26" height="26" rx="6.5" fill={`url(#${uid}-die)`} stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
        <path d="M16 12.2H32" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.1" strokeLinecap="round" />
        {/* Glowing 3D Neural Core */}
        <rect x="17" y="16.5" width="14" height="14" rx="3.8" fill={`url(#${uid}-core)`} />
        <rect x="20.5" y="20" width="7" height="7" rx="1.8" fill="#090C12" />
        <circle cx="24" cy="23.5" r="1.8" fill="#F3FF96" />
      </g>
    </svg>
  );
}

/* 14. Brand Voice — Sculpted 3D obsidian-gold biometric fingerprint jewel medallion */
export function Icon3DBrandVoice({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-disc`} x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#353B24" />
          <stop offset="52%" stopColor="#171A11" />
          <stop offset="100%" stopColor="#090B07" />
        </linearGradient>
        <linearGradient id={`${uid}-ring`} x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#D4FF00" />
          <stop offset="100%" stopColor="#65A30D" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Extruded medallion thickness */}
        <circle cx="24" cy="26" r="17.5" fill="#050704" />
        {/* Main glossy dark jewel disc */}
        <circle cx="24" cy="23.5" r="17.5" fill={`url(#${uid}-disc)`} stroke={`url(#${uid}-ring)`} strokeWidth="1.8" />
        {/* Top glass crescent reflection */}
        <path d="M14.5 11.5C17.8 9.1 22.8 8.3 27.5 9.2" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.4" strokeLinecap="round" />
        {/* Luminous 3D Raised Fingerprint Ridges */}
        <path d="M15 24.5C15 19.2 19 15 24 15C29 15 33 19.2 33 24.5C33 28.2 31.8 31.2 30.2 33.2" stroke={`url(#${uid}-ring)`} strokeWidth="2.3" strokeLinecap="round" />
        <path d="M18.8 32.5C18.3 30 18.2 27.2 18.2 24.5C18.2 21.1 20.8 18.5 24 18.5C27.2 18.5 29.8 21.1 29.8 24.5C29.8 27.6 28.6 30.5 26.8 33" stroke={`url(#${uid}-ring)`} strokeWidth="2.3" strokeLinecap="round" />
        <path d="M24 22.2C25.3 22.2 26.3 23.2 26.3 24.6C26.3 27.4 25.1 30.4 23.2 33.2" stroke="#FEF08A" strokeWidth="2.3" strokeLinecap="round" />
        <path d="M21.7 25.2C21.7 27.6 21.4 29.8 20.6 31.8" stroke="#D4FF00" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/* 15. Your Voice — Sculpted 3D studio broadcast condenser microphone + glowing emerald sound waves */
export function Icon3DYourVoice({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-cap`} x1="16" y1="6" x2="32" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5FF9E" />
          <stop offset="48%" stopColor="#C8F135" />
          <stop offset="100%" stopColor="#4D7C0F" />
        </linearGradient>
        <linearGradient id={`${uid}-metal`} x1="12" y1="22" x2="36" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="55%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id={`${uid}-wave`} x1="4" y1="14" x2="44" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Floating Side Sound Waves */}
        <rect x="6.5" y="16" width="3.2" height="10" rx="1.6" fill={`url(#${uid}-wave)`} />
        <rect x="38.3" y="16" width="3.2" height="10" rx="1.6" fill={`url(#${uid}-wave)`} />
        {/* Brushed Titanium U-Yoke & Stand */}
        <path d="M13.5 21.5V23C13.5 28.8 18.2 33.5 24 33.5C29.8 33.5 34.5 28.8 34.5 23V21.5" stroke={`url(#${uid}-metal)`} strokeWidth="3.2" strokeLinecap="round" />
        <path d="M24 33.5V40.5M17.5 41H30.5" stroke={`url(#${uid}-metal)`} strokeWidth="3.2" strokeLinecap="round" />
        {/* 3D Sculpted Lime-Chrome Condenser Capsule */}
        <rect x="17" y="6.5" width="14" height="22" rx="7" fill={`url(#${uid}-cap)`} stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" />
        {/* Specular capsule shine */}
        <path d="M20.2 10.5V21" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.6" strokeLinecap="round" />
        {/* Metallic Acoustic Mesh Slits */}
        <path d="M23.5 13H28.5M23.5 16.5H28.5M23.5 20H28.5" stroke="#1A2E05" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
      </g>
    </svg>
  );
}

/* 16. Assets Library — Sculpted 3D open media vault folder with colorful fanned media sheets */
export function Icon3DAssets({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-back`} x1="6" y1="8" x2="40" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#84CC16" />
          <stop offset="100%" stopColor="#365314" />
        </linearGradient>
        <linearGradient id={`${uid}-front`} x1="6" y1="18" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6FF70" />
          <stop offset="48%" stopColor="#AADD00" />
          <stop offset="100%" stopColor="#4D7C0F" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Folder Back Plate with Tab */}
        <path d="M7 14C7 11.2 9.2 9 12 9H19.5L23.5 13.5H36C38.8 13.5 41 15.7 41 18.5V36C41 38.8 38.8 41 36 41H12C9.2 41 7 38.8 7 36V14Z" fill={`url(#${uid}-back)`} />
        {/* Colorful Media Cards Peeking Out */}
        <rect x="13" y="13.5" width="14" height="14" rx="3" transform="rotate(-8 13 13.5)" fill="#38BDF8" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" />
        <rect x="22" y="11.5" width="14" height="14" rx="3" transform="rotate(7 22 11.5)" fill="#A78BFA" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" />
        {/* Extruded Front Folder Flap */}
        <path d="M5.5 23C5.1 20.5 7 18.5 9.5 18.5H38.5C41 18.5 42.9 20.5 42.5 23L40.3 37.5C39.9 39.8 38 41.5 35.6 41.5H12.4C10 41.5 8.1 39.8 7.7 37.5L5.5 23Z" fill={`url(#${uid}-front)`} stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" />
        {/* Specular top flap sheen */}
        <path d="M11 20.5H37" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.4" strokeLinecap="round" />
        {/* Recessed clasp notch */}
        <rect x="19" y="27.5" width="10" height="3" rx="1.5" fill="#1A2E05" opacity="0.45" />
      </g>
    </svg>
  );
}

/* 17. Admin — Sculpted 3D dual-facet ruby-crimson security shield with metallic silver armor rim */
export function Icon3DAdmin({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-rim`} x1="8" y1="6" x2="40" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="50%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id={`${uid}-rubyL`} x1="10" y1="8" x2="24" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDA4AF" />
          <stop offset="45%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#B91C1C" />
        </linearGradient>
        <linearGradient id={`${uid}-rubyR`} x1="24" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Metallic Silver Outer Armor Frame */}
        <path d="M24 5L9 11V23.2C9 33.4 15.6 40.6 24 43.5C32.4 40.6 39 33.4 39 23.2V11L24 5Z" fill={`url(#${uid}-rim)`} />
        {/* Dual-Facet 3D Ruby Core (Lit Left + Shaded Right) */}
        <path d="M24 8.2L12 13V23C12 31.3 17.3 37.3 24 39.8V8.2Z" fill={`url(#${uid}-rubyL)`} />
        <path d="M24 8.2L36 13V23C36 31.3 30.7 37.3 24 39.8V8.2Z" fill={`url(#${uid}-rubyR)`} />
        {/* Raised Pearl-Gold Checkmark */}
        <path d="M18 23.8L22.2 28L30.8 19" stroke="#FEF9C3" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/* 18. Shorts Credits — Sculpted 3D faceted electric-lime & gold energy bolt gem */
export function Icon3DShorts({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-l`} x1="12" y1="4" x2="26" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="35%" stopColor="#F5FF94" />
          <stop offset="100%" stopColor="#D5FF40" />
        </linearGradient>
        <linearGradient id={`${uid}-r`} x1="22" y1="12" x2="36" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D5FF40" />
          <stop offset="55%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#CA8A04" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="145%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" floodColor="#D5FF40" floodOpacity="0.35" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        <path d="M27.5 4.5L11.5 26H22.5L19 43.5L25.2 24H16.5L27.5 4.5Z" fill={`url(#${uid}-l)`} />
        <path d="M27.5 4.5L25 20.5H36.5L19 43.5L25.2 24H16.5L27.5 4.5Z" fill={`url(#${uid}-r)`} />
      </g>
    </svg>
  );
}

/* 19. Settings — Sculpted 3D CNC-machined titanium & neon-lime precision gear */
export function Icon3DSettings({ className, active = false }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={baseIconClass(active, className)}>
      <defs>
        <linearGradient id={`${uid}-steel`} x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="48%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <radialGradient id={`${uid}-axle`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#F5FF9E" />
          <stop offset="55%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#65A30D" />
        </radialGradient>
        <filter id={`${uid}-sh`} x="-18%" y="-18%" width="136%" height="145%">
          <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#000000" floodOpacity="0.65" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-sh)`}>
        {/* Extruded dark steel gear underside */}
        <path
          d="M21 7.5H27L28.2 12.2C29.5 12.6 30.8 13.1 32 13.8L36.2 11.2L40.4 15.4L37.8 19.6C38.5 20.8 39 22.1 39.4 23.4L44 24.6V30.6L39.4 31.8C39 33.1 38.5 34.4 37.8 35.6L40.4 39.8L36.2 44L32 41.4C30.8 42.1 29.5 42.6 28.2 43L27 47.6H21L19.8 43C18.5 42.6 17.2 42.1 16 41.4L11.8 44L7.6 39.8L10.2 35.6C9.5 34.4 9 33.1 8.6 31.8L4 30.6V24.6L8.6 23.4C9 22.1 9.5 20.8 10.2 19.6L7.6 15.4L11.8 11.2L16 13.8C17.2 13.1 18.5 12.6 19.8 12.2L21 7.5Z"
          transform="scale(0.84) translate(4.5 2.5)"
          fill="#0F172A"
        />
        {/* Main CNC Brushed Titanium Gear */}
        <path
          d="M21 5.5H27L28.2 10.2C29.5 10.6 30.8 11.1 32 11.8L36.2 9.2L40.4 13.4L37.8 17.6C38.5 18.8 39 20.1 39.4 21.4L44 22.6V28.6L39.4 29.8C39 31.1 38.5 32.4 37.8 33.6L40.4 37.8L36.2 42L32 39.4C30.8 40.1 29.5 40.6 28.2 41L27 45.6H21L19.8 41C18.5 40.6 17.2 40.1 16 39.4L11.8 42L7.6 37.8L10.2 33.6C9.5 32.4 9 31.1 8.6 29.8L4 28.6V22.6L8.6 21.4C9 20.1 9.5 18.8 10.2 17.6L7.6 13.4L11.8 9.2L16 11.8C17.2 11.1 18.5 10.6 19.8 10.2L21 5.5Z"
          transform="scale(0.84) translate(4.5 2.5)"
          fill={`url(#${uid}-steel)`}
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Recessed Dark Bearing Ring */}
        <circle cx="24" cy="24" r="8.2" fill="#0F172A" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
        {/* Glowing Lime 3D Axle Hub */}
        <circle cx="24" cy="24" r="4.6" fill={`url(#${uid}-axle)`} />
        <circle cx="22.6" cy="22.6" r="1.4" fill="#FFFFFF" opacity="0.85" />
      </g>
    </svg>
  );
}

