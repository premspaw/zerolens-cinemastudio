// ─────────────────────────────────────────────────────────────────────────────
// 2D STORY REEL (2D Procedural Vector-Cutout + 2.5D Depth + Puppet Rigging)
// Implements `.agents/skills/2d-story-reel-cinematography/SKILL.md`
// 8-second multi-angle 9:16 showcase: Top-Down Phone Call -> 1-Point Corridor -> Close-Up + Evidence Bag
// ─────────────────────────────────────────────────────────────────────────────

export function buildStoryReel2dFallbackCode({
  beats = [],
  duration = 8,
  topic = 'Midnight Call — 2D Story Reel',
} = {}) {
  const safeDuration = Math.max(4, Number(duration) || 8);
  const safeTitle = String(topic || 'Midnight Call').replace(/[`$\\]/g, '').slice(0, 48);

  return `import React from 'react';

const TOTAL_DUR = ${safeDuration};

function clamp01(v) {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
}
function easeOutCubic(x) {
  const u = clamp01(x);
  return 1 - Math.pow(1 - u, 3);
}
function easeOutBack(x) {
  const u = clamp01(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}

function CaptionLine({ words, highlightSet, accent = '#F5A623', danger = '#EF4444', y = 1390, progress = 0 }) {
  const activeIdx = Math.min(words.length - 1, Math.floor(clamp01(progress) * words.length));
  return (
    <g transform={\`translate(540, \${y})\`}>
      <rect x="-430" y="-44" width="860" height="88" rx="22" fill="rgba(8, 12, 22, 0.72)" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
      <text
        x="0"
        y="16"
        textAnchor="middle"
        fontFamily="Montserrat, Poppins, Inter, sans-serif"
        fontWeight="900"
        fontSize="48"
        letterSpacing="0.5"
        stroke="#05070D"
        strokeWidth="9"
        strokeLinejoin="round"
        paintOrder="stroke fill"
      >
        {words.map((w, i) => {
          const isHl = highlightSet.includes(w.toLowerCase());
          const isNow = i <= activeIdx;
          const fill = isHl ? (w.toLowerCase() === 'kat' || w.toLowerCase() === 'wahi' || w.toLowerCase() === 'andar' ? danger : accent) : (isNow ? '#FFFFFF' : 'rgba(255,255,255,0.62)');
          return (
            <tspan key={i} fill={fill}>
              {i > 0 ? ' ' : ''}{w}
            </tspan>
          );
        })}
      </text>
    </g>
  );
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = Math.max(0, Math.min(TOTAL_DUR, Number.isFinite(currentTime) ? currentTime : 0));
  const s1End = TOTAL_DUR * 0.35;
  const s2End = TOTAL_DUR * 0.675;
  const sceneIdx = t < s1End ? 0 : t < s2End ? 1 : 2;

  const s1T = Math.max(0, t);
  const s1P = clamp01(s1T / s1End);
  const s2T = Math.max(0, t - s1End);
  const s2P = clamp01(s2T / Math.max(0.1, s2End - s1End));
  const s3T = Math.max(0, t - s2End);
  const s3P = clamp01(s3T / Math.max(0.1, TOTAL_DUR - s2End));

  // Blink helper (120ms close every ~2.4s)
  const blinkPhase = (t % 2.4);
  const eyeOpen = blinkPhase > 1.05 && blinkPhase < 1.18 ? 0.12 : 1;

  // Camera transforms per scene (pan_reveal + punch_zoom, slow_push, punch_zoom + micro_shake)
  let camX = 0;
  let camY = 0;
  let camScale = 1;
  if (sceneIdx === 0) {
    const pan = -64 * (1 - easeOutCubic(s1P * 1.15));
    const punch = s1T > 1.35 ? 0.06 * easeOutBack((s1T - 1.35) / 0.18) : 0;
    camX = pan;
    camScale = 1.0 + s1P * 0.04 + punch;
  } else if (sceneIdx === 1) {
    camScale = 1.0 + easeOutCubic(s2P) * 0.13;
    camY = Math.sin(s2T * 4.5) * 4;
  } else {
    const punch = 0.07 * easeOutBack(s3T / 0.18);
    const shakeDecay = s3T < 0.32 ? Math.exp(-s3T * 10) : 0;
    camX = Math.sin(s3T * 72) * 11 * shakeDecay;
    camY = Math.cos(s3T * 60) * 8 * shakeDecay;
    camScale = 1.02 + punch + s3P * 0.05;
  }

  return (
    <div style={{ width: '100%', height: '100%', background: '#0B1120', overflow: 'hidden', position: 'relative' }}>
      <svg
        viewBox="0 0 1080 1920"
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid slice"
        style={{ display: 'block', width: '100%', height: '100%' }}
      >
        <defs>
          <radialGradient id="vignette" cx="50%" cy="48%" r="72%">
            <stop offset="42%" stopColor="rgba(0,0,0,0)" />
            <stop offset="100%" stopColor="rgba(3,6,14,0.80)" />
          </radialGradient>
          <radialGradient id="skinTone" cx="38%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#C49672" />
            <stop offset="65%" stopColor="#A67B5B" />
            <stop offset="100%" stopColor="#7C563C" />
          </radialGradient>
          <radialGradient id="phoneGlow" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="rgba(96, 165, 250, 0.55)" />
            <stop offset="55%" stopColor="rgba(56, 189, 248, 0.16)" />
            <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
          </radialGradient>
          <linearGradient id="moonCone" x1="0%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor="rgba(147, 197, 253, 0.32)" />
            <stop offset="100%" stopColor="rgba(147, 197, 253, 0)" />
          </linearGradient>
          <linearGradient id="amberDoorCone" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="rgba(245, 158, 11, 0.52)" />
            <stop offset="65%" stopColor="rgba(245, 158, 11, 0.14)" />
            <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
          </linearGradient>
          <linearGradient id="pillowGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#CBD5E1" />
            <stop offset="55%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#64748B" />
          </linearGradient>
          <filter id="bgBlur" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <filter id="softGlow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="12" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* CAMERA GROUP */}
        <g transform={\`translate(540 960) scale(\${camScale.toFixed(4)}) translate(\${(-540 + camX).toFixed(2)} \${(-960 + camY).toFixed(2)})\`}>

          {/* =============================================================== */}
          {/* SCENE 1: TOP-DOWN BEDROOM + GLOWING SMARTPHONE CALL UI (0-2.8s) */}
          {/* =============================================================== */}
          {sceneIdx === 0 && (
            <g>
              {/* Blurred Background Room Floor & Moonlight Beam (2.5D depth) */}
              <g filter="url(#bgBlur)">
                <rect width="1080" height="1920" fill="#0F172A" />
                <rect x="0" y="0" width="1080" height="460" fill="#1E293B" />
                <polygon points="0,120 760,0 1080,980 220,1220" fill="url(#moonCone)" />
              </g>

              {/* Crisp Bed Sheet & Pillow (Top-Down Orthographic Angle) */}
              <rect x="64" y="250" width="952" height="1480" rx="48" fill="#1E293B" stroke="#111111" strokeWidth="4" />
              <path d="M 64 780 Q 540 710 1016 790 L 1016 1730 L 64 1730 Z" fill="#312E81" stroke="#111111" strokeWidth="4" />
              <path d="M 110 880 Q 480 830 960 905" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="4" />

              {/* Two Pillows with soft shading dents */}
              <rect x="112" y="310" width="410" height="295" rx="52" fill="url(#pillowGrad)" stroke="#111111" strokeWidth="4" />
              <ellipse cx="318" cy="458" rx="115" ry="74" fill="rgba(15,23,42,0.22)" />
              <rect x="558" y="310" width="410" height="295" rx="52" fill="url(#pillowGrad)" stroke="#111111" strokeWidth="4" />
              <ellipse cx="764" cy="458" rx="90" ry="56" fill="rgba(15,23,42,0.14)" />

              {/* Protagonist Neha (Top-Down Portrait with Locked Identity Markers) */}
              <g transform={\`translate(320, \${468 + Math.sin(s1T * 2.2) * 3})\`}>
                {/* Dark flowing hair spread on pillow */}
                <path d="M -135 -45 C -155 45, -130 145, -85 190 L 95 190 C 140 135, 150 35, 132 -48 C 95 -135, -95 -135, -135 -45 Z" fill="#18141A" stroke="#111111" strokeWidth="4" />
                {/* Shoulders & Plum Kurta */}
                <path d="M -112 135 C -75 102, 75 102, 112 135 L 138 250 L -138 250 Z" fill="#6B678E" stroke="#111111" strokeWidth="4" />
                {/* Neck shadow */}
                <rect x="-26" y="74" width="52" height="46" rx="16" fill="#7C563C" stroke="#111111" strokeWidth="3" />
                {/* Head */}
                <ellipse cx="0" cy="4" rx="88" ry="104" fill="url(#skinTone)" stroke="#111111" strokeWidth="4" />
                {/* Parted Hairline + Sindoor */}
                <path d="M -86 -12 C -78 -86, -24 -106, 0 -92 C 24 -106, 78 -86, 86 -12 C 62 -46, 22 -64, 0 -54 C -22 -64, -62 -46, -86 -12 Z" fill="#141118" stroke="#111111" strokeWidth="3.5" />
                <line x1="0" y1="-94" x2="0" y2="-56" stroke="#DC2626" strokeWidth="5" strokeLinecap="round" />
                {/* Red Bindi */}
                <circle cx="0" cy="-24" r="6.5" fill="#DC2626" stroke="#111111" strokeWidth="1.5" />
                {/* Gold Jhumkas */}
                <circle cx="-90" cy="24" r="9" fill="#F59E0B" stroke="#111111" strokeWidth="2.5" />
                <circle cx="90" cy="24" r="9" fill="#F59E0B" stroke="#111111" strokeWidth="2.5" />
                {/* Expressive Eyes with Pupil Darting toward Phone */}
                {[-32, 32].map((ex, ei) => {
                  const dartX = 5 + Math.sin(s1T * 3.2) * 3;
                  return (
                    <g key={ei} transform={\`translate(\${ex}, 2) scale(1, \${eyeOpen})\`}>
                      <ellipse cx="0" cy="0" rx="19" ry="12" fill="#FFFFFF" stroke="#111111" strokeWidth="3" />
                      <circle cx={dartX} cy="0" r="8" fill="#1E1B24" />
                      <circle cx={dartX + 3} cy="-3" r="2.6" fill="#FFFFFF" />
                    </g>
                  );
                })}
                {/* Tense Eyebrows */}
                <path d="M -52 -18 Q -32 -26 -14 -16" fill="none" stroke="#111111" strokeWidth="4" strokeLinecap="round" />
                <path d="M 14 -16 Q 32 -26 52 -18" fill="none" stroke="#111111" strokeWidth="4" strokeLinecap="round" />
                {/* Nose & Worried Mouth */}
                <path d="M 0 12 L -4 34 L 5 38" fill="none" stroke="#6B4630" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M -18 58 Q 0 50 18 58" fill="none" stroke="#7F1D1D" strokeWidth="3.5" strokeLinecap="round" />
              </g>

              {/* Soft Cyan Phone Screen Glow Cone */}
              <circle cx="725" cy="960" r="320" fill="url(#phoneGlow)" />

              {/* High-Contrast Diegetic Smartphone Call UI Insert */}
              <g transform={\`translate(725, 955) rotate(\${-3 + Math.sin(s1T * 28) * (s1T < 1.85 ? 2.4 : 0)}) scale(\${0.92 + 0.08 * easeOutBack(s1P * 2.2)})\`}>
                <rect x="-195" y="-290" width="390" height="580" rx="44" fill="#090D16" stroke="#111111" strokeWidth="5" />
                <rect x="-178" y="-270" width="356" height="540" rx="34" fill="#111827" stroke="rgba(147,197,253,0.35)" strokeWidth="2.5" />
                {/* Top speaker notch */}
                <rect x="-46" y="-254" width="92" height="12" rx="6" fill="#030712" />
                {/* Incoming Call Header */}
                <text x="0" y="-196" textAnchor="middle" fill="#93C5FD" fontFamily="Inter, sans-serif" fontSize="22" fontWeight="700" letterSpacing="2">
                  {s1T < 1.85 ? 'INCOMING CALL' : 'CALL ENDED'}
                </text>
                {/* Caller Avatar */}
                <circle cx="0" cy="-105" r="56" fill="#1E293B" stroke="#60A5FA" strokeWidth="3.5" />
                <circle cx="0" cy="-118" r="20" fill="#CBD5E1" />
                <path d="M -30 -72 C -26 -96, 26 -96, 30 -72" fill="#CBD5E1" />
                {/* Caller Name & Number */}
                <text x="0" y="2" textAnchor="middle" fill="#FFFFFF" fontFamily="Montserrat, sans-serif" fontSize="42" fontWeight="800">Riya</text>
                <text x="0" y="42" textAnchor="middle" fill="#94A3B8" fontFamily="JetBrains Mono, monospace" fontSize="22" fontWeight="600">+91 93720 41808</text>
                {/* Pulsing Decline / Accept Buttons */}
                <g transform="translate(-82, 165)">
                  <circle cx="0" cy="0" r="44" fill="#DC2626" stroke="#111111" strokeWidth="3" />
                  <path d="M -16 4 Q 0 -10 16 4" fill="none" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
                  <text x="0" y="68" textAnchor="middle" fill="#FCA5A5" fontFamily="Inter, sans-serif" fontSize="20" fontWeight="700">Decline</text>
                </g>
                <g transform={\`translate(82, 165) scale(\${1 + Math.sin(s1T * 10) * 0.06})\`}>
                  <circle cx="0" cy="0" r="44" fill="#16A34A" stroke="#111111" strokeWidth="3" />
                  <path d="M -14 -8 Q -4 14 14 10" fill="none" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
                  <text x="0" y="68" textAnchor="middle" fill="#86EFAC" fontFamily="Inter, sans-serif" fontSize="20" fontWeight="700">Accept</text>
                </g>
              </g>

              {/* Articulated 5-Fingered Hand Reaching Toward Phone */}
              <g transform={\`translate(\${440 + easeOutCubic(s1P) * 165}, \${1175 - easeOutCubic(s1P) * 58}) rotate(-18)\`}>
                <path d="M -180 60 L 15 10 L 38 78 L -165 130 Z" fill="url(#skinTone)" stroke="#111111" strokeWidth="4" />
                {/* Gold Bangles on Wrist */}
                <rect x="-42" y="16" width="12" height="72" rx="6" fill="#F59E0B" stroke="#111111" strokeWidth="2.5" transform="rotate(-14 -36 52)" />
                <rect x="-24" y="12" width="12" height="72" rx="6" fill="#FBBF24" stroke="#111111" strokeWidth="2.5" transform="rotate(-14 -18 48)" />
                {/* Palm + 5 Articulated Fingers */}
                <path d="M 10 8 C 48 -8, 86 -4, 114 14 C 122 24, 116 34, 98 34 L 136 28 C 148 32, 146 46, 130 48 L 138 56 C 146 66, 136 76, 120 74 L 118 82 C 122 92, 108 98, 92 94 L 30 82 Z" fill="url(#skinTone)" stroke="#111111" strokeWidth="4" strokeLinejoin="round" />
              </g>
            </g>
          )}

          {/* =============================================================== */}
          {/* SCENE 2: 1-POINT PERSPECTIVE CORRIDOR + WET FOOTPRINTS (2.8-5.4s) */}
          {/* =============================================================== */}
          {sceneIdx === 1 && (
            <g>
              {/* Deep Navy Hallway Walls (1-Point Vanishing Perspective) */}
              <rect width="1080" height="1920" fill="#0B1120" />
              {/* Left & Right Perspective Walls */}
              <polygon points="0,0 410,560 410,1180 0,1920" fill="#172033" stroke="#111111" strokeWidth="4" />
              <polygon points="1080,0 670,560 670,1180 1080,1920" fill="#172033" stroke="#111111" strokeWidth="4" />
              {/* Perspective Floor */}
              <polygon points="0,1920 410,1180 670,1180 1080,1920" fill="#1E293B" stroke="#111111" strokeWidth="4" />

              {/* Blurred Rainy Hallway Window on Left Wall (2.5D depth) */}
              <g filter="url(#bgBlur)" opacity="0.85">
                <polygon points="75,380 265,560 265,1020 75,1180" fill="#1E3A5F" />
                {[0, 1, 2, 3, 4, 5].map((ri) => {
                  const ry = 420 + ((ri * 110 + s2T * 360) % 680);
                  return <line key={ri} x1={110 + ri * 24} y1={ry} x2={95 + ri * 24} y2={ry + 44} stroke="#93C5FD" strokeWidth="4" opacity="0.7" />;
                })}
              </g>

              {/* Glowing Amber Open Doorway at Vanishing Point */}
              <rect x="435" y="590" width="210" height="590" fill="#0F172A" stroke="#111111" strokeWidth="4" />
              <polygon points="445,596 635,596 635,1178 445,1178" fill="#F59E0B" opacity={0.28 + Math.sin(s2T * 6) * 0.05} />
              <polygon points="445,1178 635,1178 940,1920 140,1920" fill="url(#amberDoorCone)" />
              {/* Half-open Wooden Door Leaf */}
              <polygon points="435,590 520,640 520,1145 435,1180" fill="#3B2314" stroke="#111111" strokeWidth="4" />
              <circle cx="502" cy="910" r="7" fill="#F59E0B" stroke="#111111" strokeWidth="2" />

              {/* Sequential Wet Footprints Appearing One-by-One + Ripples */}
              {[
                { x: 515, y: 1255, sc: 0.55, at: 0.15, rot: -6 },
                { x: 580, y: 1355, sc: 0.68, at: 0.55, rot: 8 },
                { x: 492, y: 1480, sc: 0.84, at: 1.0, rot: -5 },
                { x: 595, y: 1630, sc: 1.04, at: 1.5, rot: 7 },
              ].map((fp, idx) => {
                const local = s2T - fp.at;
                if (local < 0) return null;
                const op = clamp01(local / 0.22);
                const rippleR = 26 + easeOutCubic(local / 0.9) * 58;
                const rippleOp = Math.max(0, 0.65 * (1 - clamp01(local / 0.9)));
                return (
                  <g key={idx} transform={\`translate(\${fp.x}, \${fp.y}) rotate(\${fp.rot}) scale(\${fp.sc})\`} opacity={op}>
                    <ellipse cx="0" cy="10" rx={rippleR} ry={rippleR * 0.36} fill="none" stroke="#60A5FA" strokeWidth="3.5" opacity={rippleOp} />
                    <ellipse cx="0" cy="-16" rx="22" ry="30" fill="#38BDF8" fillOpacity="0.65" stroke="#111111" strokeWidth="3" />
                    <ellipse cx="2" cy="24" rx="14" ry="18" fill="#38BDF8" fillOpacity="0.65" stroke="#111111" strokeWidth="3" />
                  </g>
                );
              })}

              {/* Parallax Floating Dust Motes */}
              {[0, 1, 2, 3, 4, 5, 6, 7].map((di) => {
                const dx = 180 + ((di * 137) % 720) + Math.sin(s2T * 1.4 + di) * 24;
                const dy = 420 + ((di * 193 + s2T * 42) % 980);
                return <circle key={di} cx={dx} cy={dy} r={3 + (di % 3)} fill="#FDE68A" opacity="0.45" />;
              })}
            </g>
          )}

          {/* =============================================================== */}
          {/* SCENE 3: CLOSE-UP PORTRAIT + SEALED EVIDENCE BAG (5.4-8.0s)      */}
          {/* =============================================================== */}
          {sceneIdx === 2 && (
            <g>
              {/* Blurred Night Backdrop */}
              <g filter="url(#bgBlur)">
                <rect width="1080" height="1920" fill="#0B1120" />
                <circle cx="240" cy="480" r="240" fill="rgba(220, 38, 38, 0.22)" />
                <circle cx="880" cy="620" r="260" fill="rgba(59, 130, 246, 0.24)" />
              </g>

              {/* Radial White Impact Lines on Shock Beat */}
              {s3T < 0.7 && (
                <g opacity={Math.max(0, 0.65 * (1 - s3T / 0.7))}>
                  {Array.from({ length: 14 }).map((_, i) => {
                    const ang = (i / 14) * Math.PI * 2;
                    const x1 = 540 + Math.cos(ang) * 360;
                    const y1 = 760 + Math.sin(ang) * 360;
                    const x2 = 540 + Math.cos(ang) * 760;
                    const y2 = 760 + Math.sin(ang) * 760;
                    return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />;
                  })}
                </g>
              )}

              {/* Close-Up 3/4 Expressive Portrait of Neha */}
              <g transform={\`translate(370, \${740 + Math.sin(s3T * 2.5) * 4})\`}>
                {/* Hair Silhouette */}
                <path d="M -215 -140 C -255 60, -230 270, -175 410 L 185 410 C 235 260, 240 60, 200 -145 C 145 -290, -155 -290, -215 -140 Z" fill="#141118" stroke="#111111" strokeWidth="5" />
                {/* Shoulders + Plum Top + Crimson Saree Drape */}
                <path d="M -230 280 C -140 205, 140 205, 230 280 L 290 560 L -290 560 Z" fill="#6B678E" stroke="#111111" strokeWidth="5" />
                <path d="M -210 265 L 115 560 L -280 560 Z" fill="#7F1D1D" stroke="#111111" strokeWidth="5" />
                <line x1="-195" y1="280" x2="92" y2="555" stroke="#F59E0B" strokeWidth="7" />
                {/* Neck + Chin Shadow */}
                <rect x="-48" y="135" width="96" height="98" rx="28" fill="#8C6245" stroke="#111111" strokeWidth="4" />
                {/* Face */}
                <ellipse cx="0" cy="-10" rx="156" ry="188" fill="url(#skinTone)" stroke="#111111" strokeWidth="5" />
                {/* Cheek Soft Blush */}
                <ellipse cx="-82" cy="48" rx="34" ry="18" fill="rgba(220,38,38,0.16)" />
                <ellipse cx="82" cy="48" rx="34" ry="18" fill="rgba(220,38,38,0.16)" />
                {/* Parted Hair + Sindoor */}
                <path d="M -154 -40 C -138 -170, -40 -202, 0 -178 C 40 -202, 138 -170, 154 -40 C 110 -100, 40 -128, 0 -108 C -40 -128, -110 -100, -154 -40 Z" fill="#141118" stroke="#111111" strokeWidth="4.5" />
                <line x1="0" y1="-180" x2="0" y2="-112" stroke="#DC2626" strokeWidth="8" strokeLinecap="round" />
                {/* Red Bindi */}
                <circle cx="0" cy="-64" r="11" fill="#DC2626" stroke="#111111" strokeWidth="2.5" />
                {/* Gold Jhumkas */}
                <path d="M -158 34 L -174 68 L -142 68 Z" fill="#F59E0B" stroke="#111111" strokeWidth="3.5" />
                <path d="M 158 34 L 142 68 L 174 68 Z" fill="#F59E0B" stroke="#111111" strokeWidth="3.5" />
                {/* Wide Shocked Eyes with Catchlight + Darting Pupils + Tear Streak */}
                {[-56, 56].map((ex, ei) => {
                  const pupilShift = 6 + Math.sin(s3T * 4) * 3;
                  return (
                    <g key={ei} transform={\`translate(\${ex}, -12) scale(1, \${eyeOpen})\`}>
                      <ellipse cx="0" cy="0" rx="36" ry="24" fill="#FFFFFF" stroke="#111111" strokeWidth="4.5" />
                      <circle cx={pupilShift} cy="0" r="15" fill="#18151E" />
                      <circle cx={pupilShift + 5} cy="-5" r="4.5" fill="#FFFFFF" />
                    </g>
                  );
                })}
                {/* Animated Tear Sheen */}
                <path d={\`M -72 18 Q -78 \${52 + s3P * 38} -70 \${72 + s3P * 46}\`} fill="none" stroke="rgba(186,230,253,0.85)" strokeWidth="6" strokeLinecap="round" />
                {/* Angled Shock Eyebrows */}
                <path d="M -94 -48 Q -58 -68 -24 -44" fill="none" stroke="#111111" strokeWidth="6.5" strokeLinecap="round" />
                <path d="M 24 -44 Q 58 -68 94 -48" fill="none" stroke="#111111" strokeWidth="6.5" strokeLinecap="round" />
                {/* Nose + Gasp Mouth */}
                <path d="M 0 4 L -8 46 L 8 52" fill="none" stroke="#6B4630" strokeWidth="3.5" strokeLinecap="round" />
                <ellipse cx="0" cy="102" rx="22" ry={14 + Math.sin(s3T * 6) * 2} fill="#450A0A" stroke="#111111" strokeWidth="4" />
              </g>

              {/* Diegetic Translucent SEALED EVIDENCE Bag Insert */}
              <g transform={\`translate(\${770}, \${980}) rotate(-4) scale(\${easeOutBack((s3T - 0.25) / 0.35)})\`} opacity={clamp01((s3T - 0.2) / 0.2)}>
                <rect x="-185" y="-235" width="370" height="470" rx="22" fill="rgba(226, 232, 240, 0.20)" stroke="#E2E8F0" strokeWidth="4" />
                {/* Yellow Police Seal Tape */}
                <rect x="-185" y="-210" width="370" height="58" fill="#F59E0B" stroke="#111111" strokeWidth="3.5" />
                <text x="0" y="-173" textAnchor="middle" fill="#111111" fontFamily="Montserrat, sans-serif" fontSize="26" fontWeight="900" letterSpacing="2">SEALED · EVIDENCE</text>
                {/* Cracked Phone Silhouette Inside Bag */}
                <rect x="-82" y="-95" width="164" height="255" rx="20" fill="#0F172A" stroke="#111111" strokeWidth="4" />
                <path d="M -52 -45 L 18 12 L -22 65 L 48 115" fill="none" stroke="#93C5FD" strokeWidth="3.5" opacity="0.85" />
                <circle cx="0" cy="130" r="10" fill="#DC2626" />
                {/* Specular Plastic Glare Diagonal */}
                <polygon points="-160,-130 -95,-130 140,210 75,210" fill="rgba(255,255,255,0.16)" />
                {/* Stamped Case Tag */}
                <rect x="-145" y="176" width="290" height="40" rx="8" fill="#FFFDF7" stroke="#111111" strokeWidth="2.5" />
                <text x="0" y="203" textAnchor="middle" fill="#DC2626" fontFamily="JetBrains Mono, monospace" fontSize="20" fontWeight="800">CASE #2026 · 11:45 PM</text>
              </g>
            </g>
          )}
        </g>

        {/* ATMOSPHERIC DARK RADIAL EDGE VIGNETTE */}
        <rect width="1080" height="1920" fill="url(#vignette)" pointerEvents="none" />

        {/* TOP HUD ZONE (Y: 75 - 165) */}
        <g>
          <rect x="64" y="80" width="236" height="62" rx="31" fill="rgba(10, 15, 28, 0.82)" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
          <circle cx="98" cy="111" r="7" fill="#F5A623" />
          <text x="118" y="119" fill="#FFFFFF" fontFamily="Montserrat, sans-serif" fontSize="24" fontWeight="800" letterSpacing="1.5">2026 · NEHA</text>

          <rect x="708" y="80" width="308" height="62" rx="31" fill="rgba(220, 38, 38, 0.88)" stroke="#111111" strokeWidth="2.5" />
          <text x="862" y="119" textAnchor="middle" fill="#FFFFFF" fontFamily="Montserrat, sans-serif" fontSize="23" fontWeight="900" letterSpacing="1.2">
            {sceneIdx === 0 ? '13 AUG · 11:45 PM' : sceneIdx === 1 ? 'HALLWAY · 11:47 PM' : 'EVIDENCE · PART 1'}
          </text>
        </g>

        {/* WORD-HIGHLIGHTED CAPTIONS (SAFE LOWER BAND Y: 1410, NEVER OVER UI/FACE) */}
        {sceneIdx === 0 && (
          <CaptionLine
            words={s1T < 1.55 ? ['Us', 'raat', 'phone', 'baja...'] : ['Aur', 'call', 'kat', 'gaya.']}
            highlightSet={['phone', 'kat']}
            y={1565}
            progress={s1T < 1.55 ? s1T / 1.55 : (s1T - 1.55) / Math.max(0.1, s1End - 1.55)}
          />
        )}
        {sceneIdx === 1 && (
          <CaptionLine
            words={s2T < 1.3 ? ['Darwaze', 'par', 'geele', 'kadam'] : ['Koi', 'andar', 'aaya', 'tha.']}
            highlightSet={['geele', 'andar']}
            y={1565}
            progress={s2T < 1.3 ? s2T / 1.3 : (s2T - 1.3) / Math.max(0.1, (s2End - s1End) - 1.3)}
          />
        )}
        {sceneIdx === 2 && (
          <CaptionLine
            words={['Evidence', 'bag', 'mein', 'wahi', 'phone', 'tha!']}
            highlightSet={['wahi', 'phone']}
            y={1565}
            progress={s3P}
          />
        )}
      </svg>
    </div>
  );
}
`;
}

