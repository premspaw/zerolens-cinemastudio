import React, { useId } from 'react';
import { cn } from '../../../lib/utils';

/**
 * Bespoke 3D Sculpted Studio Icons for UGC Studio Sidebars.
 * Matches ZeroLens Cinema Studio & Main Navigation 3D Icon Craftsmanship:
 *   - Obsidian Dark-Glass (#3B4259 -> #1A1E2B -> #0B0D14)
 *   - Signature Electric Lime (#F4FF94 -> #D5FF40 / #C8F135 -> #65A30D)
 *   - Brushed Pearl / Titanium Silver (#FFFFFF -> #E2E8F0 -> #64748B)
 *   - Optical Electric Cyan (#7DD3FC -> #38BDF8 -> #0284C7)
 */

interface Ugc3DIconProps {
  className?: string;
  active?: boolean;
}

const iconCls = (active?: boolean, className?: string) =>
  cn(
    'shrink-0 select-none transition-transform duration-200 ease-out drop-shadow-[0_6px_14px_rgba(0,0,0,0.62)]',
    active && 'brightness-110 saturate-[1.15]',
    className
  );

/** 1. 3D Creator / Person Portrait Tile */
export function Ugc3DPersonIcon({ className, active }: Ugc3DIconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={iconCls(active, className || 'size-9')}>
      <defs>
        <linearGradient id={`${uid}-plate`} x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B4259" />
          <stop offset="52%" stopColor="#1A1E2B" />
          <stop offset="100%" stopColor="#0B0D14" />
        </linearGradient>
        <radialGradient id={`${uid}-pearl`} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="48%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#64748B" />
        </radialGradient>
        <linearGradient id={`${uid}-lime`} x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4FF94" />
          <stop offset="55%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#65A30D" />
        </linearGradient>
      </defs>
      <rect x="8" y="9.5" width="32" height="32" rx="10" fill="#06080E" />
      <rect x="8" y="7.5" width="32" height="32" rx="10" fill={`url(#${uid}-plate)`} stroke="rgba(255,255,255,0.24)" strokeWidth="1.2" />
      <path d="M15 9.2H33" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="24" cy="19.2" r="5.8" fill={`url(#${uid}-pearl)`} />
      <ellipse cx="22.1" cy="17.3" rx="1.9" ry="1.1" transform="rotate(-25 22.1 17.3)" fill="#FFFFFF" opacity="0.9" />
      <path d="M13.8 35C15 28.4 18.7 26.3 24 26.3C29.3 26.3 33 28.4 34.2 35H13.8Z" fill={`url(#${uid}-pearl)`} />
      <path d="M6.2 14.5V10.5C6.2 8.1 8.1 6.2 10.5 6.2H14.5" stroke={`url(#${uid}-lime)`} strokeWidth="2.3" strokeLinecap="round" />
      <path d="M41.8 14.5V10.5C41.8 8.1 39.9 6.2 37.5 6.2H33.5" stroke={`url(#${uid}-lime)`} strokeWidth="2.3" strokeLinecap="round" />
      <circle cx="36.5" cy="35.5" r="6.8" fill={`url(#${uid}-lime)`} stroke="#080A10" strokeWidth="1.8" />
      <path d="M36.5 32.7V38.3M33.7 35.5H39.3" stroke="#080A10" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

/** 2. 3D Isometric Luxury Product Box / Bottle */
export function Ugc3DProductIcon({ className, active }: Ugc3DIconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={iconCls(active, className || 'size-9')}>
      <defs>
        <linearGradient id={`${uid}-top`} x1="12" y1="8" x2="36" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4B556E" />
          <stop offset="100%" stopColor="#23293A" />
        </linearGradient>
        <linearGradient id={`${uid}-left`} x1="9" y1="16" x2="24" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2D3448" />
          <stop offset="100%" stopColor="#121622" />
        </linearGradient>
        <linearGradient id={`${uid}-right`} x1="24" y1="16" x2="39" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1B2030" />
          <stop offset="100%" stopColor="#090C13" />
        </linearGradient>
        <linearGradient id={`${uid}-ribbon`} x1="16" y1="10" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4FF94" />
          <stop offset="55%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#65A30D" />
        </linearGradient>
        <linearGradient id={`${uid}-cyan`} x1="28" y1="26" x2="43" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>
      {/* Isometric 3D Cube */}
      <path d="M24 7.5L39 15.8L24 24L9 15.8L24 7.5Z" fill={`url(#${uid}-top)`} stroke="rgba(255,255,255,0.32)" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M9 15.8L24 24V40.5L9 32.2V15.8Z" fill={`url(#${uid}-left)`} stroke="rgba(255,255,255,0.2)" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M39 15.8L24 24V40.5L39 32.2V15.8Z" fill={`url(#${uid}-right)`} stroke="rgba(255,255,255,0.18)" strokeWidth="1.1" strokeLinejoin="round" />
      {/* Electric Lime Seal Band */}
      <path d="M16.2 11.8L31.2 20.1V28.2L27.8 30.1V22L12.8 13.7L16.2 11.8Z" fill={`url(#${uid}-ribbon)`} />
      <path d="M11.5 16.2L23 22.5" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1" strokeLinecap="round" />
      {/* Cyan Plus Orb */}
      <circle cx="36.5" cy="35.5" r="6.8" fill={`url(#${uid}-cyan)`} stroke="#080A10" strokeWidth="1.8" />
      <path d="M36.5 32.7V38.3M33.7 35.5H39.3" stroke="#041019" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

/** 3. 3D Studio Stage / Location Set Pin */
export function Ugc3DStageIcon({ className, active }: Ugc3DIconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={iconCls(active, className || 'size-9')}>
      <defs>
        <linearGradient id={`${uid}-card`} x1="7" y1="9" x2="39" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#353D54" />
          <stop offset="55%" stopColor="#171B27" />
          <stop offset="100%" stopColor="#0A0C12" />
        </linearGradient>
        <linearGradient id={`${uid}-pin`} x1="17" y1="8" x2="31" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4FF94" />
          <stop offset="52%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#65A30D" />
        </linearGradient>
        <linearGradient id={`${uid}-ring`} x1="12" y1="29" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>
      <rect x="7.5" y="10" width="33" height="30" rx="9.5" fill={`url(#${uid}-card)`} stroke="rgba(255,255,255,0.24)" strokeWidth="1.2" />
      <path d="M14 11.6H34" stroke="#FFFFFF" strokeOpacity="0.42" strokeWidth="1.1" strokeLinecap="round" />
      {/* Glowing Cyan Stage Ring */}
      <ellipse cx="24" cy="33.2" rx="9.5" ry="3.2" stroke={`url(#${uid}-ring)`} strokeWidth="1.8" fill="rgba(56,189,248,0.14)" />
      {/* Sculpted 3D Lime Location Pin */}
      <path
        d="M24 9.5C19.3 9.5 15.5 13.2 15.5 17.9C15.5 23.8 24 32.2 24 32.2C24 32.2 32.5 23.8 32.5 17.9C32.5 13.2 28.7 9.5 24 9.5Z"
        fill={`url(#${uid}-pin)`}
        stroke="#0A0C12"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="17.8" r="3.2" fill="#0B0D14" />
      <circle cx="23.2" cy="17" r="1" fill="#FFFFFF" opacity="0.9" />
    </svg>
  );
}

/** 4. 3D Multi-Photo Reference Stack (Header & Extra Photos) */
export function Ugc3DRefsStackIcon({ className, active }: Ugc3DIconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={iconCls(active, className || 'size-7')}>
      <defs>
        <linearGradient id={`${uid}-back`} x1="6" y1="6" x2="32" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>
        <linearGradient id={`${uid}-front`} x1="10" y1="9" x2="40" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B4259" />
          <stop offset="55%" stopColor="#1A1E2B" />
          <stop offset="100%" stopColor="#0B0D14" />
        </linearGradient>
        <linearGradient id={`${uid}-mtn`} x1="14" y1="22" x2="33" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4FF94" />
          <stop offset="58%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id={`${uid}-orb`} x1="28" y1="26" x2="44" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4FF94" />
          <stop offset="55%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#65A30D" />
        </linearGradient>
      </defs>
      <g transform="rotate(-11 20 23)">
        <rect x="6" y="8" width="25" height="26" rx="6.5" fill={`url(#${uid}-back)`} stroke="rgba(255,255,255,0.32)" strokeWidth="1.1" />
      </g>
      <rect x="11" y="10" width="28" height="28" rx="7.5" fill={`url(#${uid}-front)`} stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
      <path d="M16 11.7H34" stroke="#FFFFFF" strokeOpacity="0.48" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="19.8" cy="18.6" r="2.6" fill="#FDE047" />
      <path d="M14.5 33L22.2 23.8L27.2 29.2L30.8 25.4L35.5 33H14.5Z" fill={`url(#${uid}-mtn)`} />
      <circle cx="36" cy="35" r="7.5" fill={`url(#${uid}-orb)`} stroke="#080A10" strokeWidth="1.9" />
      <path d="M36 31.8V38.2M32.8 35H39.2" stroke="#080A10" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** 5. 3D Product Optical Scanner Lens */
export function Ugc3DScanIcon({ className, active }: Ugc3DIconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={iconCls(active, className || 'size-6')}>
      <defs>
        <linearGradient id={`${uid}-tile`} x1="7" y1="7" x2="41" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B4259" />
          <stop offset="55%" stopColor="#191D2A" />
          <stop offset="100%" stopColor="#0A0C12" />
        </linearGradient>
        <radialGradient id={`${uid}-lens`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="50%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0369A1" />
        </radialGradient>
        <linearGradient id={`${uid}-beam`} x1="10" y1="24" x2="38" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D5FF40" stopOpacity="0.15" />
          <stop offset="50%" stopColor="#F4FF94" />
          <stop offset="100%" stopColor="#D5FF40" stopOpacity="0.15" />
        </linearGradient>
      </defs>
      <rect x="7" y="7" width="34" height="34" rx="10" fill={`url(#${uid}-tile)`} stroke="rgba(255,255,255,0.25)" strokeWidth="1.2" />
      <circle cx="24" cy="24" r="9.5" fill="#080B12" stroke="rgba(213,255,64,0.65)" strokeWidth="1.5" />
      <circle cx="24" cy="24" r="6.4" fill={`url(#${uid}-lens)`} />
      <circle cx="21.8" cy="21.8" r="2" fill="#FFFFFF" opacity="0.9" />
      <rect x="10" y="23" width="28" height="2.2" rx="1.1" fill={`url(#${uid}-beam)`} />
      <path d="M12 15V12H15M36 15V12H33M12 33V36H15M36 33V36H33" stroke="#D5FF40" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 6. 3D Reference Tools (Motion + Voice + Clone Deck) */
export function Ugc3DToolsIcon({ className, active }: Ugc3DIconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={iconCls(active, className || 'size-8')}>
      <defs>
        <linearGradient id={`${uid}-deck`} x1="6" y1="8" x2="42" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B4259" />
          <stop offset="55%" stopColor="#1A1E2B" />
          <stop offset="100%" stopColor="#0B0D14" />
        </linearGradient>
        <linearGradient id={`${uid}-lime`} x1="14" y1="14" x2="30" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4FF94" />
          <stop offset="55%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#65A30D" />
        </linearGradient>
        <linearGradient id={`${uid}-cyan`} x1="28" y1="14" x2="40" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>
      <rect x="6" y="9" width="36" height="30" rx="9.5" fill={`url(#${uid}-deck)`} stroke="rgba(255,255,255,0.26)" strokeWidth="1.2" />
      <path d="M13 10.6H35" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M15 17.5L26 24L15 30.5V17.5Z" fill={`url(#${uid}-lime)`} />
      <rect x="30" y="19" width="2.6" height="10" rx="1.3" fill={`url(#${uid}-cyan)`} />
      <rect x="34.5" y="16" width="2.6" height="16" rx="1.3" fill="#D5FF40" />
    </svg>
  );
}

/** 7. 3D Viral DNA Neural Core */
export function Ugc3DDnaIcon({ className, active }: Ugc3DIconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={iconCls(active, className || 'size-8')}>
      <defs>
        <linearGradient id={`${uid}-die`} x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B4259" />
          <stop offset="55%" stopColor="#1A1E2B" />
          <stop offset="100%" stopColor="#0B0D14" />
        </linearGradient>
        <linearGradient id={`${uid}-strandA`} x1="14" y1="12" x2="34" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4FF94" />
          <stop offset="55%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#65A30D" />
        </linearGradient>
        <linearGradient id={`${uid}-strandB`} x1="34" y1="12" x2="14" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>
      <rect x="7" y="7" width="34" height="34" rx="10" fill={`url(#${uid}-die)`} stroke="rgba(213,255,64,0.35)" strokeWidth="1.2" />
      <path d="M14 8.6H34" stroke="#FFFFFF" strokeOpacity="0.42" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M16 14C22 14 26 34 32 34" stroke={`url(#${uid}-strandA)`} strokeWidth="2.8" strokeLinecap="round" />
      <path d="M32 14C26 14 22 34 16 34" stroke={`url(#${uid}-strandB)`} strokeWidth="2.8" strokeLinecap="round" />
      <path d="M18.5 19H29.5M18.5 29H29.5" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="24" cy="24" r="2.6" fill="#F4FF94" />
    </svg>
  );
}

/** 8. 3D Studio Camera Icon (Image Generator) */
export function Ugc3DCameraGenIcon({ className, active }: Ugc3DIconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={iconCls(active, className || 'size-7')}>
      <defs>
        <linearGradient id={`${uid}-body`} x1="6" y1="12" x2="42" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B4259" />
          <stop offset="55%" stopColor="#1A1E2B" />
          <stop offset="100%" stopColor="#0B0D14" />
        </linearGradient>
        <radialGradient id={`${uid}-lens`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="55%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#082F49" />
        </radialGradient>
      </defs>
      <path d="M16.5 11.5L19 8.5H29L31.5 11.5H37C39.8 11.5 42 13.7 42 16.5V34.5C42 37.3 39.8 39.5 37 39.5H11C8.2 39.5 6 37.3 6 34.5V16.5C6 13.7 8.2 11.5 11 11.5H16.5Z" fill={`url(#${uid}-body)`} stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
      <circle cx="24" cy="25.5" r="8" fill="#080B12" stroke="#D5FF40" strokeWidth="1.5" />
      <circle cx="24" cy="25.5" r="5.5" fill={`url(#${uid}-lens)`} />
      <circle cx="22" cy="23.5" r="1.8" fill="#FFFFFF" opacity="0.9" />
      <circle cx="35.5" cy="17.5" r="2" fill="#D5FF40" />
    </svg>
  );
}

