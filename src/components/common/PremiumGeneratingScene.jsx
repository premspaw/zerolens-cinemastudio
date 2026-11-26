import React from 'react';
import { cn } from '../../lib/utils';

/**
 * Lightweight, GPU-composited 3D-feel animated generating backdrops for:
 * - variant="studio": Multi-plane parallax mountain chase scene + sunset glow + kinetic speed streaks
 * - variant="ugc": Stylized 3D creator holding & presenting a glowing product on an orbiting stage
 *
 * Uses pure SVG + CSS transform/opacity only (zero WebGL overhead, silky smooth on mobile & desktop).
 */
export function PremiumGeneratingBackdrop({ variant = 'studio', className = '' }) {
  if (variant === 'ugc') {
    return (
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-b from-[#0E1418] via-[#0A0D14] to-[#07080C]',
          className
        )}
      >
        {/* Top studio key-light cone */}
        <div
          className="zl-orb-breathe absolute -top-10 left-1/2 -translate-x-1/2 w-[130%] h-[65%] rounded-full"
          style={{
            background:
              'radial-gradient(50% 55% at 50% 35%, rgba(213, 255, 64, 0.18) 0%, rgba(0, 255, 135, 0.08) 42%, transparent 74%)',
          }}
        />

        {/* 3D Perspective Orbiting Studio Stage Rings */}
        <div
          className="absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2 size-44 sm:size-52"
          style={{ transform: 'translate(-50%, -50%) perspective(700px) rotateX(68deg)' }}
        >
          <div className="animate-spin-slow absolute inset-0 rounded-full border-2 border-dashed border-[#D5FF40]/40" />
          <div className="zl-ring-reverse absolute inset-4 rounded-full border border-[#00FF87]/45 border-t-[#D5FF40] border-r-transparent" />
          <div className="absolute inset-9 rounded-full bg-[#D5FF40]/10 blur-md" />
        </div>

        {/* Stylized 3D Creator Carrying & Presenting Glowing Product */}
        <div className="absolute inset-x-0 top-[14%] bottom-[22%] flex items-center justify-center">
          <svg
            viewBox="0 0 220 200"
            className="w-[76%] max-w-[190px] h-auto overflow-visible drop-shadow-[0_14px_28px_rgba(0,0,0,0.65)]"
          >
            <defs>
              <linearGradient id="ugcCharBody" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#3B4258" />
                <stop offset="55%" stopColor="#1E2436" />
                <stop offset="100%" stopColor="#121624" />
              </linearGradient>
              <linearGradient id="ugcCharHead" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F5F7FF" />
                <stop offset="60%" stopColor="#B8C2DC" />
                <stop offset="100%" stopColor="#6E7896" />
              </linearGradient>
              <linearGradient id="ugcProductBox" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F4FFB8" />
                <stop offset="48%" stopColor="#D5FF40" />
                <stop offset="100%" stopColor="#00FF87" />
              </linearGradient>
              <radialGradient id="ugcProdGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#D5FF40" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#D5FF40" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Soft stage shadow */}
            <ellipse cx="110" cy="172" rx="54" ry="11" fill="#000" opacity="0.55" />

            {/* Animated creator character */}
            <g className="zl-ugc-bob" style={{ transformOrigin: '105px 125px' }}>
              {/* Running/presenting legs */}
              <path
                d="M90 144 Q84 160 76 168"
                stroke="#272F45"
                strokeWidth="10"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M108 144 Q116 158 124 165"
                stroke="#353F5C"
                strokeWidth="10"
                strokeLinecap="round"
                fill="none"
              />
              {/* Torso */}
              <rect
                x="78"
                y="86"
                width="44"
                height="62"
                rx="20"
                fill="url(#ugcCharBody)"
                stroke="rgba(255,255,255,0.18)"
                strokeWidth="1.5"
              />
              {/* Rim highlight on hoodie */}
              <path
                d="M84 96 Q98 90 116 96"
                stroke="#D5FF40"
                strokeOpacity="0.45"
                strokeWidth="2"
                strokeLinecap="round"
                fill="none"
              />
              {/* Head */}
              <circle
                cx="100"
                cy="60"
                r="21"
                fill="url(#ugcCharHead)"
                stroke="rgba(255,255,255,0.35)"
                strokeWidth="1.5"
              />
              {/* Visor / expressive eyes */}
              <rect x="92" y="54" width="22" height="10" rx="5" fill="#101420" />
              <circle cx="99" cy="59" r="2.2" fill="#D5FF40" />
              <circle cx="109" cy="59" r="2.2" fill="#D5FF40" />

              {/* Presenting arm reaching forward to carry product */}
              <path
                d="M114 102 Q132 108 144 96"
                stroke="#434E70"
                strokeWidth="9.5"
                strokeLinecap="round"
                fill="none"
              />
            </g>

            {/* Floating Glowing 3D Product Bottle / Pack carried in hand */}
            <g className="zl-product-float" style={{ transformOrigin: '150px 84px' }}>
              <circle cx="152" cy="82" r="30" fill="url(#ugcProdGlow)" />
              {/* Product cap */}
              <rect x="145" y="56" width="14" height="8" rx="3" fill="#0B0E16" stroke="#D5FF40" strokeWidth="1.2" />
              {/* Product 3D body */}
              <rect
                x="138"
                y="65"
                width="28"
                height="38"
                rx="7"
                fill="url(#ugcProductBox)"
                stroke="#FFFFFF"
                strokeOpacity="0.6"
                strokeWidth="1.2"
              />
              {/* Glossy vertical specular highlight */}
              <rect x="143" y="70" width="5" height="27" rx="2.5" fill="#FFFFFF" opacity="0.55" />
              {/* Sparkle stars */}
              <path d="M174 58l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#D5FF40" />
              <path d="M128 52l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z" fill="#00FF87" />
            </g>
          </svg>
        </div>

        {/* Subtle sweeping studio sheen */}
        <div className="zl-sheen-sweep absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#D5FF40]/[0.08] to-transparent" />
      </div>
    );
  }

  // Default: variant="studio" — Cinematic 3D Parallax Mountain Chase Scene
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-b from-[#0E1322] via-[#0B0E17] to-[#06070B]',
        className
      )}
    >
      {/* Golden-Lime Sunset Horizon Sun & Atmospheric Glow */}
      <div
        className="zl-orb-breathe absolute left-1/2 top-[34%] -translate-x-1/2 -translate-y-1/2 w-[90%] h-[60%] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(213, 255, 64, 0.24) 0%, rgba(251, 191, 36, 0.12) 32%, rgba(99, 102, 241, 0.08) 58%, transparent 78%)',
        }}
      />
      <div
        className="absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 size-16 sm:size-20 rounded-full opacity-80"
        style={{
          background: 'radial-gradient(circle, #F8FFBE 0%, #D5FF40 48%, rgba(213, 255, 64, 0) 78%)',
        }}
      />

      {/* Far Parallax Mountain Range */}
      <div className="zl-parallax-far absolute inset-x-0 bottom-[26%] w-[200%] h-[42%] opacity-65">
        <svg viewBox="0 0 1200 180" preserveAspectRatio="none" className="w-full h-full">
          <path
            d="M0,180 L0,115 L95,55 L190,105 L310,32 L435,98 L540,48 L600,115 L695,55 L790,105 L910,32 L1035,98 L1140,48 L1200,115 L1200,180 Z"
            fill="#181F36"
          />
        </svg>
      </div>

      {/* Mid Parallax Craggy Ridge */}
      <div className="zl-parallax-mid absolute inset-x-0 bottom-[18%] w-[200%] h-[34%] opacity-85">
        <svg viewBox="0 0 1200 150" preserveAspectRatio="none" className="w-full h-full">
          <path
            d="M0,150 L0,96 L80,62 L175,92 L265,44 L370,88 L485,54 L600,96 L680,62 L775,92 L865,44 L970,88 L1085,54 L1200,96 L1200,150 Z"
            fill="#111626"
            stroke="rgba(213,255,64,0.18)"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      {/* Near High-Speed Ground + 3D Perspective Chase Road */}
      <div
        className="absolute inset-x-[-20%] bottom-[-6%] h-[34%]"
        style={{
          maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 100%)',
        }}
      >
        <div
          className="zl-perspective-grid w-full h-[160%]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(213, 255, 64, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(213, 255, 64, 0.12) 1px, transparent 1px)',
            backgroundSize: '36px 28px',
            transformOrigin: '50% 10%',
          }}
        />
      </div>

      {/* Kinetic Chasing Silhouette & Speed Streaks */}
      <div className="absolute inset-x-0 bottom-[21%] h-12 flex items-center justify-center">
        {/* Speed streaks */}
        <div
          className="zl-speed-streak absolute top-2 left-0 w-24 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#D5FF40] to-transparent"
          style={{ animationDelay: '0s' }}
        />
        <div
          className="zl-speed-streak absolute bottom-3 left-0 w-32 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#00FF87] to-transparent"
          style={{ animationDelay: '0.8s' }}
        />
        <div
          className="zl-speed-streak absolute top-6 left-0 w-20 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-amber-300 to-transparent"
          style={{ animationDelay: '1.4s' }}
        />

        {/* Sleek cinematic chase vehicle/rider silhouette */}
        <svg viewBox="0 0 120 44" className="w-24 sm:w-28 h-auto zl-ugc-bob drop-shadow-[0_4px_14px_rgba(213,255,64,0.35)]">
          {/* Glowing motion wake */}
          <path d="M4 30 L42 28 L36 33 Z" fill="#D5FF40" opacity="0.55" />
          {/* Bike / chase chassis silhouette */}
          <circle cx="52" cy="31" r="8" fill="#0B0E17" stroke="#D5FF40" strokeWidth="2" />
          <circle cx="92" cy="31" r="8" fill="#0B0E17" stroke="#D5FF40" strokeWidth="2" />
          <path
            d="M48 28 L66 18 L86 20 L95 29 L76 31 Z"
            fill="#1A2238"
            stroke="#D5FF40"
            strokeOpacity="0.7"
            strokeWidth="1.5"
          />
          {/* Rider leaning forward */}
          <circle cx="72" cy="11" r="5" fill="#E8F5B0" />
          <path d="M62 22 L72 15 L83 18" stroke="#E8F5B0" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          {/* Headlight beam */}
          <polygon points="98,22 120,16 120,30" fill="#D5FF40" opacity="0.25" />
        </svg>
      </div>

      {/* Subtle anamorphic sheen sweep */}
      <div className="zl-sheen-sweep absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#D5FF40]/[0.08] to-transparent" />
    </div>
  );
}

