// ─────────────────────────────────────────────────────────────────────────────
// MOTION MEMORY BANK STANDALONE TEMPLATES (4 High-Demand Visual Formats)
// 1. textMessage  -> Text Message Story (text-message-animation)
// 2. dataChart    -> Data & Chart Reel (chart-animation + animated-infographic)
// 3. mapStory     -> Editorial Map Story (map-animation)
// 4. kineticType  -> Kinetic Typography (kinetic-typography)
// ─────────────────────────────────────────────────────────────────────────────

export function buildTextMessageFallbackCode({ duration = 6 } = {}) {
  const safeDur = Math.max(4, Number(duration) || 6);
  return `import React from 'react';

const TOTAL_DUR = ${safeDur};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(x) ? x : a));
const easeOutBack = (x) => {
  const u = clamp(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
};

const MESSAGES = [
  { at: 0.25, side: 'left', text: 'Are you still awake?', w: 460 },
  { at: 1.35, side: 'right', text: 'Yeah, why? Everything ok?', w: 520 },
  { at: 2.55, side: 'left', text: 'Dont open the front door.', w: 540 },
  { at: 3.75, side: 'right', text: 'Wait... who is outside?!', w: 510 },
  { at: 4.85, side: 'left', text: 'Check your camera. NOW.', w: 520, danger: true },
];

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(currentTime, 0, TOTAL_DUR);
  const showTyping = (t >= 2.0 && t < 2.55) || (t >= 4.25 && t < 4.85);
  const dotPhase = t * 7;

  return (
    <div style={{ width: '100%', height: '100%', background: '#07090F', overflow: 'hidden' }}>
      <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style={{ display: 'block' }}>
        <defs>
          <radialGradient id="chatGlow" cx="50%" cy="22%" r="72%">
            <stop offset="0%" stopColor="#16213E" />
            <stop offset="100%" stopColor="#07090F" />
          </radialGradient>
        </defs>
        <rect width="1080" height="1920" fill="url(#chatGlow)" />

        {/* Top Contact Header */}
        <rect x="0" y="0" width="1080" height="250" fill="rgba(15, 23, 42, 0.92)" />
        <line x1="0" y1="250" x2="1080" y2="250" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
        <circle cx="540" cy="126" r="46" fill="#2563EB" />
        <text x="540" y="142" textAnchor="middle" fill="#FFFFFF" fontFamily="Inter, sans-serif" fontSize="38" fontWeight="800">R</text>
        <text x="540" y="212" textAnchor="middle" fill="#FFFFFF" fontFamily="Inter, sans-serif" fontSize="30" fontWeight="700">Riya · Active now</text>
        <circle cx="428" cy="202" r="8" fill="#22C55E" />

        {/* Timestamp Divider */}
        <text x="540" y="330" textAnchor="middle" fill="#94A3B8" fontFamily="Inter, sans-serif" fontSize="24" fontWeight="600">Today 11:48 PM</text>

        {/* Animated Message Bubbles */}
        {MESSAGES.map((m, idx) => {
          const dt = t - m.at;
          if (dt < 0) return null;
          const pop = easeOutBack(dt / 0.28);
          const y = 410 + idx * 215;
          const isRight = m.side === 'right';
          const bx = isRight ? 1004 - m.w : 76;
          const fill = m.danger ? '#DC2626' : isRight ? '#2563EB' : '#1E293B';
          return (
            <g key={idx} transform={\`translate(\${bx + m.w / 2}, \${y + 56}) scale(\${(0.7 + 0.3 * pop).toFixed(4)}) translate(\${-(bx + m.w / 2)}, \${-(y + 56)})\`} opacity={clamp(dt / 0.16)}>
              <rect x={bx} y={y} width={m.w} height="116" rx="34" fill={fill} stroke={m.danger ? '#FCA5A5' : 'rgba(255,255,255,0.10)'} strokeWidth="2.5" />
              <text x={bx + 36} y={y + 70} fill="#FFFFFF" fontFamily="Inter, sans-serif" fontSize="34" fontWeight="700">{m.text}</text>
              {isRight && (
                <text x={bx + m.w - 14} y={y + 146} textAnchor="end" fill="#64748B" fontFamily="Inter, sans-serif" fontSize="20" fontWeight="600">Read 11:48 PM</text>
              )}
            </g>
          );
        })}

        {/* Live Typing Indicator */}
        {showTyping && (
          <g transform="translate(76, 1510)">
            <rect x="0" y="0" width="180" height="86" rx="30" fill="#1E293B" />
            {[0, 1, 2].map((d) => (
              <circle key={d} cx={52 + d * 38} cy={43 + Math.sin(dotPhase + d * 1.1) * 7} r="10" fill="#94A3B8" />
            ))}
          </g>
        )}
      </svg>
    </div>
  );
}
`;
}

export function buildDataChartFallbackCode({ duration = 6 } = {}) {
  const safeDur = Math.max(4, Number(duration) || 6);
  return `import React from 'react';

const TOTAL_DUR = ${safeDur};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(x) ? x : a));
const easeOutCubic = (x) => 1 - Math.pow(1 - clamp(x), 3);

const BARS = [
  { label: 'Q1', val: 28, color: '#38BDF8' },
  { label: 'Q2', val: 52, color: '#818CF8' },
  { label: 'Q3', val: 74, color: '#A855F7' },
  { label: 'Q4', val: 96, color: '#22C55E' },
];

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(currentTime, 0, TOTAL_DUR);
  const p = clamp(t / TOTAL_DUR);
  const growth = Math.round(easeOutCubic(clamp((t - 0.3) / 2.2)) * 312);

  return (
    <div style={{ width: '100%', height: '100%', background: '#090D16', overflow: 'hidden' }}>
      <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style={{ display: 'block' }}>
        <rect width="1080" height="1920" fill="#090D16" />
        {/* Subtle Grid */}
        {[420, 620, 820, 1020, 1220, 1420].map((gy) => (
          <line key={gy} x1="88" y1={gy} x2="992" y2={gy} stroke="rgba(148,163,184,0.12)" strokeWidth="2" />
        ))}

        {/* Top KPI Callout */}
        <rect x="88" y="160" width="904" height="310" rx="34" fill="#111827" stroke="rgba(56,189,248,0.28)" strokeWidth="2.5" />
        <text x="142" y="242" fill="#38BDF8" fontFamily="JetBrains Mono, monospace" fontSize="26" fontWeight="700" letterSpacing="3">ANNUAL REVENUE VELOCITY</text>
        <text x="142" y="388" fill="#FFFFFF" fontFamily="Montserrat, Inter, sans-serif" fontSize="132" fontWeight="900">+{growth}%</text>
        <rect x="748" y="295" width="190" height="62" rx="31" fill="rgba(34,197,94,0.18)" stroke="#22C55E" strokeWidth="2" />
        <text x="843" y="335" textAnchor="middle" fill="#4ADE80" fontFamily="Inter, sans-serif" fontSize="28" fontWeight="800">LIVE DATA</text>

        {/* Animated Bar Chart */}
        {BARS.map((b, i) => {
          const bp = easeOutCubic(clamp((t - (0.4 + i * 0.32)) / 1.1));
          const maxH = 740;
          const h = Math.max(12, (b.val / 100) * maxH * bp);
          const x = 138 + i * 212;
          const y = 1420 - h;
          return (
            <g key={b.label}>
              <rect x={x} y={y} width="142" height={h} rx="22" fill={b.color} />
              <text x={x + 71} y={y - 26} textAnchor="middle" fill="#FFFFFF" fontFamily="Montserrat, sans-serif" fontSize="38" fontWeight="900" opacity={bp}>
                {Math.round(b.val * bp)}M
              </text>
              <text x={x + 71} y={1488} textAnchor="middle" fill="#94A3B8" fontFamily="JetBrains Mono, monospace" fontSize="30" fontWeight="700">
                {b.label}
              </text>
            </g>
          );
        })}

        {/* Animated Trend Curve Above Bars */}
        <path
          d="M 209 1180 Q 420 1010 633 840 T 845 640"
          fill="none"
          stroke="#FACC15"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray="1200"
          strokeDashoffset={1200 * (1 - easeOutCubic(clamp((t - 1.2) / 2.2)))}
        />
        <text x="540" y="1680" textAnchor="middle" fill="#E2E8F0" fontFamily="Inter, sans-serif" fontSize="34" fontWeight="700" opacity={clamp(p * 3)}>
          Data-Driven Motion Graphics · 60 FPS
        </text>
      </svg>
    </div>
  );
}
`;
}

export function buildMapStoryFallbackCode({ duration = 6 } = {}) {
  const safeDur = Math.max(4, Number(duration) || 6);
  return `import React from 'react';

const TOTAL_DUR = ${safeDur};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(x) ? x : a));
const ease = (x) => {
  const u = clamp(x);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(currentTime, 0, TOTAL_DUR);
  const routeP = ease(clamp((t - 0.5) / 3.8));
  const camScale = 1.0 + routeP * 0.14;
  const camX = -40 * routeP;
  const camY = 30 * routeP;
  const km = Math.round(routeP * 7195);

  return (
    <div style={{ width: '100%', height: '100%', background: '#EAE4D5', overflow: 'hidden' }}>
      <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style={{ display: 'block' }}>
        <rect width="1080" height="1920" fill="#DDE6E8" />

        <g transform={\`translate(540 960) scale(\${camScale.toFixed(4)}) translate(\${(-540 + camX).toFixed(1)} \${(-960 + camY).toFixed(1)})\`}>
          {/* Stylized Editorial Landmasses */}
          <path d="M 60 320 L 420 260 L 660 440 L 580 760 L 320 820 L 120 680 Z" fill="#EFE9DB" stroke="#94A3B8" strokeWidth="3" />
          <path d="M 480 860 L 980 780 L 1040 1320 L 760 1540 L 520 1380 L 420 1080 Z" fill="#EFE9DB" stroke="#94A3B8" strokeWidth="3" />
          {/* Topographic Grid */}
          {[240, 480, 720, 960, 1200, 1440, 1680].map((y) => (
            <line key={y} x1="0" y1={y} x2="1080" y2={y} stroke="rgba(15,23,42,0.08)" strokeWidth="2" />
          ))}
          {[220, 440, 660, 880].map((x) => (
            <line key={x} x1={x} y1="0" x2={x} y2="1920" stroke="rgba(15,23,42,0.08)" strokeWidth="2" />
          ))}

          {/* Animated Red Editorial Flight / Trade Route */}
          <path
            d="M 760 1240 Q 520 920 290 540"
            fill="none"
            stroke="#D93829"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray="1100"
            strokeDashoffset={1100 * (1 - routeP)}
          />

          {/* Origin Pin: Mumbai */}
          <g transform="translate(760, 1240)">
            <circle cx="0" cy="0" r={22 + Math.sin(t * 6) * 6} fill="rgba(217,56,41,0.22)" />
            <circle cx="0" cy="0" r="16" fill="#D93829" stroke="#FFFFFF" strokeWidth="5" />
            <rect x="-110" y="28" width="220" height="54" rx="10" fill="#181816" />
            <text x="0" y="64" textAnchor="middle" fill="#FFFFFF" fontFamily="Montserrat, sans-serif" fontSize="26" fontWeight="800">MUMBAI</text>
          </g>

          {/* Destination Pin: London */}
          <g transform="translate(290, 540)" opacity={clamp((t - 2.6) / 0.5)}>
            <circle cx="0" cy="0" r={26 + Math.sin(t * 7) * 7} fill="rgba(31,110,108,0.25)" />
            <circle cx="0" cy="0" r="16" fill="#1F6E6C" stroke="#FFFFFF" strokeWidth="5" />
            <rect x="-110" y="-92" width="220" height="54" rx="10" fill="#1F6E6C" />
            <text x="0" y="-56" textAnchor="middle" fill="#FFFFFF" fontFamily="Montserrat, sans-serif" fontSize="26" fontWeight="800">LONDON</text>
          </g>
        </g>

        {/* Top Editorial Banner */}
        <rect x="76" y="110" width="928" height="120" rx="16" fill="#181816" />
        <rect x="76" y="110" width="16" height="120" fill="#FFE600" />
        <text x="128" y="164" fill="#FFE600" fontFamily="JetBrains Mono, monospace" fontSize="22" fontWeight="700" letterSpacing="2">EDITORIAL MAP ROUTE</text>
        <text x="128" y="206" fill="#FFFFFF" fontFamily="Montserrat, sans-serif" fontSize="34" fontWeight="900">DISTANCE COVERED: {km.toLocaleString('en-US')} KM</text>
      </svg>
    </div>
  );
}
`;
}

export function buildKineticTypeFallbackCode({ duration = 6 } = {}) {
  const safeDur = Math.max(4, Number(duration) || 6);
  return `import React from 'react';

const TOTAL_DUR = ${safeDur};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(x) ? x : a));
// Premium easeOutExpo (kinetic-typography SKILL.md §4: cubic-bezier(0.16, 1, 0.3, 1))
const easeOutExpo = (x) => {
  const u = clamp(x);
  return u >= 1 ? 1 : 1 - Math.pow(2, -10 * u);
};
const easeInOutCubic = (x) => {
  const u = clamp(x);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(currentTime, 0, TOTAL_DUR);
  const b1End = TOTAL_DUR * 0.34; // 0.00 - 2.04s: Obsidian Baseline Mask-Up + Char Stagger
  const b2End = TOTAL_DUR * 0.68; // 2.04 - 4.08s: Swiss Ivory Directional Wipe + Curved TextPath
  const phase = t < b1End ? 0 : t < b2End ? 1 : 2;
  const local = phase === 0 ? t : phase === 1 ? t - b1End : t - b2End;
  const phaseDur = phase === 0 ? b1End : phase === 1 ? b2End - b1End : TOTAL_DUR - b2End;
  const p = clamp(local / Math.max(0.1, phaseDur));

  const camScale = 1.0 + easeInOutCubic(p) * 0.06;

  return (
    <div style={{ width: '100%', height: '100%', background: phase === 1 ? '#F4F0E8' : '#0A0B0F', overflow: 'hidden' }}>
      <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style={{ display: 'block' }}>
        <defs>
          <radialGradient id="ktSpotDark" cx="50%" cy="42%" r="65%">
            <stop offset="0%" stopColor="#1C2030" />
            <stop offset="100%" stopColor="#090A0E" />
          </radialGradient>
          <radialGradient id="ktSpotWarm" cx="50%" cy="45%" r="72%">
            <stop offset="0%" stopColor="#FBF8F1" />
            <stop offset="100%" stopColor="#E6DFD1" />
          </radialGradient>
          {/* Baseline Mask Clip Rects for true overflow:hidden rise reveals */}
          <clipPath id="ktMaskL1"><rect x="70" y="640" width="940" height="175" /></clipPath>
          <clipPath id="ktMaskL2"><rect x="70" y="835" width="940" height="175" /></clipPath>
          <clipPath id="ktMaskL3"><rect x="70" y="1030" width="940" height="190" /></clipPath>
          {/* Directional Clip-Path Wipes for Beat 2 */}
          <clipPath id="ktWipe1"><rect x="84" y="620" width={912 * easeOutExpo((local - 0.05) / 0.52)} height="180" /></clipPath>
          <clipPath id="ktWipe2"><rect x="84" y="810" width={912 * easeOutExpo((local - 0.22) / 0.52)} height="180" /></clipPath>
          <clipPath id="ktWipe3"><rect x="84" y="1000" width={912 * easeOutExpo((local - 0.42) / 0.56)} height="210" /></clipPath>
          {/* Curved Path for SVG textPath kinetic ribbon */}
          <path id="ktArcPath" d="M -80 420 Q 540 240 1160 420" fill="none" />
          <path id="ktCircleSeal" d="M 0,-78 A 78,78 0 1,1 0,78 A 78,78 0 1,1 0,-78" fill="none" />
        </defs>

        {/* ================================================================= */}
        {/* BEAT 1: OBSIDIAN EDITORIAL MASK-UP + PER-CHAR STAGGER (0 - 2.04s) */}
        {/* ================================================================= */}
        {phase === 0 && (
          <g>
            <rect width="1080" height="1920" fill="url(#ktSpotDark)" />
            {/* Architectural Swiss Hairlines */}
            <line x1="88" y1="220" x2="992" y2="220" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
            <line x1="88" y1="1680" x2="992" y2="1680" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
            {/* Subtle Kinetic Ghost Typography Drifting Behind */}
            <text
              x={540 - p * 140}
              y="1020"
              textAnchor="middle"
              fill="rgba(255,255,255,0.045)"
              fontFamily="Montserrat, Inter, sans-serif"
              fontSize="360"
              fontWeight="900"
              letterSpacing="-12"
            >
              KINETIC
            </text>

            <g transform={\`translate(540 960) scale(\${camScale.toFixed(4)}) translate(-540 -960)\`}>
              {/* Top Eyebrow Tag */}
              <g opacity={easeOutExpo(local / 0.4)}>
                <circle cx="104" cy="560" r="8" fill="#FF5A36" />
                <text x="128" y="570" fill="#94A3B8" fontFamily="JetBrains Mono, monospace" fontSize="26" fontWeight="700" letterSpacing="4">
                  TYPOGRAPHY IN MOTION
                </text>
              </g>

              {/* Line 1: Baseline Mask-Up Reveal ("DESIGNED") */}
              <g clipPath="url(#ktMaskL1)">
                <text
                  x="88"
                  y={785 + (1 - easeOutExpo((local - 0.04) / 0.52)) * 180}
                  fill="#FFFFFF"
                  fontFamily="Montserrat, Inter, sans-serif"
                  fontSize="146"
                  fontWeight="900"
                  letterSpacing="-4"
                >
                  DESIGNED
                </text>
              </g>

              {/* Line 2: Mask-Up Reveal ("FOR PURE") with Vermilion Accent */}
              <g clipPath="url(#ktMaskL2)">
                <text
                  x="88"
                  y={980 + (1 - easeOutExpo((local - 0.16) / 0.54)) * 180}
                  fill="#FF5A36"
                  fontFamily="Montserrat, Inter, sans-serif"
                  fontSize="146"
                  fontWeight="900"
                  letterSpacing="-4"
                >
                  FOR PURE
                </text>
              </g>

              {/* Line 3: Per-Character Stagger Reveal ("MOTION.") */}
              <g clipPath="url(#ktMaskL3)">
                {'MOTION.'.split('').map((ch, idx) => {
                  const cp = easeOutExpo((local - (0.30 + idx * 0.045)) / 0.48);
                  return (
                    <text
                      key={idx}
                      x={92 + idx * 124}
                      y={1175 + (1 - cp) * 185}
                      fill="#FFFFFF"
                      opacity={clamp(cp * 1.4)}
                      fontFamily="Montserrat, Inter, sans-serif"
                      fontSize="148"
                      fontWeight="900"
                      letterSpacing="-3"
                    >
                      {ch}
                    </text>
                  );
                })}
              </g>

              {/* Expanding Precision Rule Below Headline */}
              <rect x="88" y="1240" width={904 * easeOutExpo((local - 0.42) / 0.65)} height="6" fill="#FF5A36" />
              <text
                x="88"
                y="1312"
                fill="#CBD5E1"
                fontFamily="Inter, sans-serif"
                fontSize="34"
                fontWeight="500"
                opacity={easeOutExpo((local - 0.55) / 0.5)}
              >
                Masked baseline rises · easeOutExpo rhythm
              </text>
            </g>
          </g>
        )}

        {/* ================================================================= */}
        {/* BEAT 2: SWISS IVORY CLIP WIPE + CURVED TEXTPATH RIBBON (2.04-4.08)*/}
        {/* ================================================================= */}
        {phase === 1 && (
          <g>
            <rect width="1080" height="1920" fill="url(#ktSpotWarm)" />
            {/* Curved Kinetic SVG textPath Ribbon Across Top */}
            <text fill="#141413" opacity="0.22" fontFamily="Montserrat, sans-serif" fontSize="34" fontWeight="900" letterSpacing="6">
              <textPath href="#ktArcPath" startOffset={\`\${(p * 32 - 8).toFixed(2)}%\`}>
                RHYTHM · TIMING · CONTRAST · RHYTHM · TIMING · CONTRAST ·
              </textPath>
            </text>

            <g transform={\`translate(540 960) scale(\${camScale.toFixed(4)}) translate(-540 -960)\`}>
              {/* Line 1 Directional Clip Wipe */}
              <g clipPath="url(#ktWipe1)">
                <text x="88" y="765" fill="#141413" fontFamily="Montserrat, Inter, sans-serif" fontSize="144" fontWeight="900" letterSpacing="-5">
                  EVERY
                </text>
              </g>

              {/* Line 2 Directional Clip Wipe */}
              <g clipPath="url(#ktWipe2)">
                <text x="88" y="955" fill="#141413" fontFamily="Montserrat, Inter, sans-serif" fontSize="144" fontWeight="900" letterSpacing="-5">
                  WORD
                </text>
              </g>

              {/* Sweeping Vermilion Highlight Bar Behind Line 3 */}
              <rect
                x="84"
                y="1028"
                width={820 * easeOutExpo((local - 0.36) / 0.52)}
                height="168"
                rx="16"
                fill="#E4491B"
              />
              <g clipPath="url(#ktWipe3)">
                <text x="114" y="1162" fill="#FFFDF9" fontFamily="Montserrat, Inter, sans-serif" fontSize="144" fontWeight="900" letterSpacing="-4">
                  LANDS.
                </text>
              </g>
            </g>

            {/* Rotating Editorial Circular Typography Stamp */}
            <g transform={\`translate(860, 1460) rotate(\${(local * 45).toFixed(2)})\`} opacity={easeOutExpo(local / 0.45)}>
              <circle cx="0" cy="0" r="102" fill="none" stroke="#141413" strokeWidth="2.5" strokeDasharray="6 6" />
              <circle cx="0" cy="0" r="14" fill="#E4491B" />
              <text fill="#141413" fontFamily="JetBrains Mono, monospace" fontSize="19" fontWeight="800" letterSpacing="4">
                <textPath href="#ktCircleSeal">KINETIC CRAFT · EDITORIAL MOTION ·</textPath>
              </text>
            </g>
          </g>
        )}

        {/* ================================================================= */}
        {/* BEAT 3: STROKE DRAW-ON -> SOLID FILL CLIMAX (4.08 - 6.00s)        */}
        {/* ================================================================= */}
        {phase === 2 && (
          <g>
            <rect width="1080" height="1920" fill="url(#ktSpotDark)" />
            <g transform={\`translate(540 960) scale(\${(1.0 + easeOutExpo(p) * 0.08).toFixed(4)}) translate(-540 -960)\`}>
              {/* Outlined Stroke-Draw Echo Above */}
              <text
                x="540"
                y="740"
                textAnchor="middle"
                fill="transparent"
                stroke="rgba(255,255,255,0.45)"
                strokeWidth="3"
                strokeDasharray="1600"
                strokeDashoffset={1600 * (1 - easeOutExpo(local / 0.75))}
                fontFamily="Montserrat, Inter, sans-serif"
                fontSize="144"
                fontWeight="900"
                letterSpacing="-4"
              >
                MAKE THEM
              </text>

              {/* Solid Center Climax Word */}
              <text
                x="540"
                y="970"
                textAnchor="middle"
                fill="#FFFFFF"
                opacity={easeOutExpo((local - 0.16) / 0.45)}
                fontFamily="Montserrat, Inter, sans-serif"
                fontSize="182"
                fontWeight="900"
                letterSpacing="-5"
              >
                WATCH.
              </text>

              {/* Outlined Stroke-Draw Echo Below */}
              <text
                x="540"
                y="1175"
                textAnchor="middle"
                fill="transparent"
                stroke="#FF5A36"
                strokeWidth="3.5"
                strokeDasharray="1600"
                strokeDashoffset={1600 * (1 - easeOutExpo((local - 0.25) / 0.75))}
                fontFamily="Montserrat, Inter, sans-serif"
                fontSize="144"
                fontWeight="900"
                letterSpacing="-4"
              >
                MAKE THEM
              </text>

              {/* Clean Editorial Accent Pill */}
              <g transform={\`translate(540, 1340) scale(\${(0.88 + 0.12 * easeOutExpo((local - 0.45) / 0.45)).toFixed(4)})\`} opacity={easeOutExpo((local - 0.45) / 0.45)}>
                <rect x="-230" y="-42" width="460" height="84" rx="42" fill="#FF5A36" />
                <text x="0" y="12" textAnchor="middle" fill="#FFFFFF" fontFamily="Montserrat, sans-serif" fontSize="34" fontWeight="900" letterSpacing="3">
                  TYPE THAT MOVES
                </text>
              </g>
            </g>
          </g>
        )}

        {/* Minimal Top Progress Dots (clean, zero technical text) */}
        <g transform="translate(88, 128)">
          {[0, 1, 2].map((i) => (
            <rect
              key={i}
              x={i * 76}
              y="0"
              width={i === phase ? 56 : 18}
              height="8"
              rx="4"
              fill={i === phase ? '#FF5A36' : phase === 1 ? 'rgba(20,20,19,0.22)' : 'rgba(255,255,255,0.25)'}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}
`;
}

