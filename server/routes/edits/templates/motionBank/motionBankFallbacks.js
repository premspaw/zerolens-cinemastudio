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
const easeInOut = (x) => {
  const u = clamp(x);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};
const easeOutBack = (x) => {
  const u = clamp(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
};
// Quadratic Bezier point sampler for traveling lead dot on route
function quadPt(p0, p1, p2, u) {
  const t = clamp(u);
  const m = 1 - t;
  return {
    x: m * m * p0.x + 2 * m * t * p1.x + t * t * p2.x,
    y: m * m * p0.y + 2 * m * t * p1.y + t * t * p2.y,
  };
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(currentTime, 0, TOTAL_DUR);
  // Signature Vox Map Look (map-animation SKILL.md §2):
  // Smooth 24fps base camera + deliberate 12fps quantized stutter on graphic overlays!
  const t12 = Math.floor(t * 12) / 12;

  // Smooth 24fps camera pan & zoom from Mumbai (770,1320) -> Dubai (565,1085) -> London (245,565)
  const camP = easeInOut(clamp((t - 0.35) / (TOTAL_DUR - 0.85)));
  const camScale = 1.18 + Math.sin(camP * Math.PI) * 0.14 + camP * 0.18;
  const targetX = 720 + (320 - 720) * camP;
  const targetY = 1240 + (660 - 1240) * camP;

  // 12fps stuttered route draw progress (2 legs: Mumbai->Dubai, Dubai->London)
  const leg1 = easeInOut(clamp((t12 - 0.55) / 1.75));
  const leg2 = easeInOut(clamp((t12 - 2.35) / 2.05));
  const totalRoute = (leg1 + leg2) * 0.5;
  const km = Math.round(totalRoute * 7195);

  // Lead dot position along active leg
  const leadPos =
    t12 < 2.35
      ? quadPt({ x: 770, y: 1320 }, { x: 675, y: 1175 }, { x: 565, y: 1085 }, leg1)
      : quadPt({ x: 565, y: 1085 }, { x: 425, y: 785 }, { x: 245, y: 565 }, leg2);

  // 12fps pin drops
  const pin1Drop = easeOutBack(clamp((t12 - 0.12) / 0.42));
  const pin2Drop = easeOutBack(clamp((t12 - 2.15) / 0.42));
  const pin3Drop = easeOutBack(clamp((t12 - 4.15) / 0.42));

  return (
    <div style={{ width: '100%', height: '100%', background: '#CBD8DD', overflow: 'hidden' }}>
      <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style={{ display: 'block' }}>
        <defs>
          <radialGradient id="mapOcean" cx="50%" cy="48%" r="72%">
            <stop offset="0%" stopColor="#D7E3E7" />
            <stop offset="100%" stopColor="#BACAD0" />
          </radialGradient>
          <radialGradient id="mapVignette" cx="50%" cy="50%" r="70%">
            <stop offset="55%" stopColor="rgba(24,24,22,0)" />
            <stop offset="100%" stopColor="rgba(24,24,22,0.28)" />
          </radialGradient>
          <filter id="landShadow" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#1E293B" floodOpacity="0.16" />
          </filter>
        </defs>

        {/* Base Archival Ocean */}
        <rect width="1080" height="1920" fill="url(#mapOcean)" />

        {/* SMOOTH 24FPS CAMERA LAYER (Map Geography + Tracked 12fps Graphic Overlays) */}
        <g transform={\`translate(540 960) scale(\${camScale.toFixed(4)}) translate(\${(-targetX).toFixed(2)} \${(-targetY).toFixed(2)})\`}>
          {/* Lat/Lon Editorial Graticule */}
          {[320, 560, 800, 1040, 1280, 1520].map((gy, i) => (
            <g key={gy}>
              <line x1="-200" y1={gy} x2="1400" y2={gy} stroke="rgba(30,41,59,0.11)" strokeWidth="1.5" strokeDasharray="6 6" />
              <text x="58" y={gy - 8} fill="rgba(30,41,59,0.38)" fontFamily="JetBrains Mono, monospace" fontSize="16" fontWeight="600">
                {60 - i * 10}°N
              </text>
            </g>
          ))}
          {[140, 380, 620, 860, 1100].map((gx, i) => (
            <line key={gx} x1={gx} y1="-100" x2={gx} y2="2000" stroke="rgba(30,41,59,0.11)" strokeWidth="1.5" strokeDasharray="6 6" />
          ))}

          {/* Context Landmasses (Muted Archival Parchment — Dimmed Context) */}
          <g filter="url(#landShadow)">
            {/* Continental Europe */}
            <path
              d="M 170 430 L 340 390 L 540 420 L 720 480 L 820 620 L 680 760 L 520 790 L 410 730 L 310 750 L 210 660 Z"
              fill="#ECE6D8"
              stroke="#9CA3AF"
              strokeWidth="2.5"
            />
            {/* Arabian Peninsula & Middle East */}
            <path
              d="M 430 820 L 620 840 L 710 980 L 640 1160 L 530 1210 L 420 1120 L 380 960 Z"
              fill="#EFE9DB"
              stroke="#9CA3AF"
              strokeWidth="2.5"
            />
            {/* Northeast Africa */}
            <path
              d="M 80 860 L 360 880 L 440 1150 L 380 1480 L 90 1520 Z"
              fill="#E7E0D0"
              stroke="#9CA3AF"
              strokeWidth="2"
              opacity="0.72"
            />

            {/* FOCUS REGION 1: INDIA SUBCONTINENT (Warm Highlight) */}
            <path
              d="M 700 940 L 880 960 L 970 1140 L 890 1350 L 795 1540 L 745 1420 L 715 1280 L 685 1120 Z"
              fill="#F3D5B5"
              stroke="#C86D44"
              strokeWidth="3.5"
            />
            {/* Subtle Topographic Contour Inside India */}
            <path
              d="M 740 1040 L 860 1060 L 895 1210 L 810 1420 L 755 1290 Z"
              fill="none"
              stroke="rgba(200,109,68,0.28)"
              strokeWidth="2"
            />

            {/* FOCUS REGION 2: UNITED KINGDOM (Teal Focus Highlight Appears on Arrival) */}
            <path
              d="M 215 470 L 265 460 L 285 535 L 270 595 L 218 600 L 200 545 Z"
              fill={t12 > 3.9 ? '#88C4BE' : '#ECE6D8'}
              stroke={t12 > 3.9 ? '#1F6E6C' : '#9CA3AF'}
              strokeWidth={t12 > 3.9 ? '4' : '2.5'}
            />
          </g>

          {/* 12FPS GRAPHIC OVERLAY: ANIMATED CORRIDOR ROUTES */}
          {/* Subtle shadow under route */}
          <path d="M 770 1320 Q 675 1175 565 1085" fill="none" stroke="rgba(24,24,22,0.18)" strokeWidth="14" strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - leg1} />
          <path d="M 565 1085 Q 425 785 245 565" fill="none" stroke="rgba(24,24,22,0.18)" strokeWidth="14" strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - leg2} />

          {/* Crisp Crimson Route Draw-On (pathLength=1, 12fps stuttered) */}
          <path d="M 770 1320 Q 675 1175 565 1085" fill="none" stroke="#D93829" strokeWidth="9" strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - leg1} />
          <path d="M 565 1085 Q 425 785 245 565" fill="none" stroke="#D93829" strokeWidth="9" strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - leg2} />

          {/* Traveling Glowing Lead Dot */}
          {t12 >= 0.55 && t12 <= 4.5 && (
            <g transform={\`translate(\${leadPos.x.toFixed(1)}, \${leadPos.y.toFixed(1)})\`}>
              <circle cx="0" cy="0" r="18" fill="rgba(217,56,41,0.28)" />
              <circle cx="0" cy="0" r="9" fill="#FFE600" stroke="#181816" strokeWidth="3" />
            </g>
          )}

          {/* PIN 1: MUMBAI (Drops in at 12fps + Elbow Callout) */}
          {t12 >= 0.12 && (
            <g transform={\`translate(770, \${(1320 - 42 * (1 - pin1Drop)).toFixed(1)})\`}>
              <circle cx="0" cy="0" r={18 + ((t12 * 18) % 22)} fill="none" stroke="#D93829" strokeWidth="2.5" opacity={Math.max(0, 1 - ((t12 * 18) % 22) / 22)} />
              <circle cx="0" cy="0" r="11" fill="#D93829" stroke="#FFFFFF" strokeWidth="4" />
              {/* Elbow Leader Line + Crisp Horizontal Box */}
              <polyline points="12,-10 42,-42 92,-42" fill="none" stroke="#181816" strokeWidth="3" />
              <rect x="92" y="-68" width="194" height="52" rx="8" fill="#181816" />
              <rect x="92" y="-68" width="8" height="52" fill="#FFE600" />
              <text x="112" y="-34" fill="#FFFFFF" fontFamily="Montserrat, sans-serif" fontSize="22" fontWeight="900">MUMBAI</text>
            </g>
          )}

          {/* PIN 2: DUBAI WAYPOINT */}
          {t12 >= 2.15 && (
            <g transform={\`translate(565, \${(1085 - 38 * (1 - pin2Drop)).toFixed(1)})\`}>
              <circle cx="0" cy="0" r="10" fill="#181816" stroke="#FFE600" strokeWidth="4" />
              <polyline points="-10,8 -38,34 -80,34" fill="none" stroke="#181816" strokeWidth="3" />
              <rect x="-235" y="10" width="155" height="46" rx="8" fill="#FFFDF9" stroke="#181816" strokeWidth="2.5" />
              <text x="-157" y="40" textAnchor="middle" fill="#181816" fontFamily="Montserrat, sans-serif" fontSize="20" fontWeight="900">DUBAI</text>
            </g>
          )}

          {/* PIN 3: LONDON DESTINATION */}
          {t12 >= 4.15 && (
            <g transform={\`translate(245, \${(565 - 42 * (1 - pin3Drop)).toFixed(1)})\`}>
              <circle cx="0" cy="0" r={18 + ((t12 * 20) % 26)} fill="none" stroke="#1F6E6C" strokeWidth="3" opacity={Math.max(0, 1 - ((t12 * 20) % 26) / 26)} />
              <circle cx="0" cy="0" r="12" fill="#1F6E6C" stroke="#FFFFFF" strokeWidth="4" />
              <polyline points="12,-10 46,-46 92,-46" fill="none" stroke="#181816" strokeWidth="3" />
              <rect x="92" y="-74" width="212" height="54" rx="8" fill="#1F6E6C" />
              <text x="198" y="-39" textAnchor="middle" fill="#FFFFFF" fontFamily="Montserrat, sans-serif" fontSize="22" fontWeight="900">LONDON</text>
            </g>
          )}
        </g>

        {/* Subtle Archival Vignette */}
        <rect width="1080" height="1920" fill="url(#mapVignette)" pointerEvents="none" />

        {/* TOP VOX EDITORIAL CORRIDOR CARD */}
        <g transform="translate(72, 92)">
          <rect x="0" y="0" width="936" height="148" rx="14" fill="#181816" />
          <rect x="0" y="0" width="14" height="148" fill="#FFE600" />
          <text x="42" y="54" fill="#FFE600" fontFamily="JetBrains Mono, monospace" fontSize="22" fontWeight="700" letterSpacing="2.5">
            WESTBOUND AIR CORRIDOR · LIVE TRACK
          </text>
          <text x="42" y="112" fill="#FFFFFF" fontFamily="Montserrat, sans-serif" fontSize="42" fontWeight="900">
            MUMBAI → LONDON · {km.toLocaleString('en-US')} KM
          </text>
        </g>

        {/* BOTTOM EDITORIAL HIGHLIGHTER CARD */}
        <g transform="translate(72, 1620)" opacity={clamp(t / 0.5)}>
          <rect x="0" y="0" width="936" height="150" rx="14" fill="#FFFDF9" stroke="#181816" strokeWidth="3" />
          <rect x="34" y="34" width={420 * clamp((t12 - 0.8) / 1.2)} height="42" fill="#FFE600" />
          <text x="42" y="66" fill="#181816" fontFamily="Montserrat, sans-serif" fontSize="30" fontWeight="900">
            3 CITIES · 1 CONTINUOUS ROUTE
          </text>
          <text x="42" y="118" fill="#4B5563" fontFamily="Inter, sans-serif" fontSize="26" fontWeight="600">
            Smooth 24fps camera pan with 12fps editorial vector overlays
          </text>
        </g>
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

