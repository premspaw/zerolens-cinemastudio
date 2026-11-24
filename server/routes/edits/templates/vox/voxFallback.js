// ─────────────────────────────────────────────────────────────────────────────
// VOX EDITORIAL (Broadcast Documentary & Data Journalism) — deterministic Spark TSX engine.
//
// Craft Signature:
//   - Warm archival paper (#F4EFE4 -> #EAE3D2) + SVG paper grain + editorial grid
//   - Signature Vox yellow marker highlighter sweeps (#FFE600, skewed animated wipe)
//   - Annotated topographic / city map with animated dashed corridor routes & pulsing pins
//   - Elbow callout leader lines (anchor dot -> diagonal -> horizontal shelf -> mono label)
//   - Live animated data-journalism bar chart with dashed axis lines & tabular counter
//   - Angled archival press clipping cutout with kraft masking tape strips & column rules
// ─────────────────────────────────────────────────────────────────────────────

export function buildVoxFallbackCode({
  serializedBeats = '[]',
  beats = null,
  storyboard = null,
  duration = 6,
  topic = '',
} = {}) {
  const safeBeatsJson =
    Array.isArray(beats) && beats.length > 0
      ? JSON.stringify(beats, null, 2)
      : serializedBeats;
  const resolvedTopic = String(topic || storyboard?.title || 'How Bengaluru Became India Tech Capital').trim();

  return `import React from 'react';

const BEATS = ${safeBeatsJson};
const TOTAL_DURATION = ${Number(duration) || 6};
const TOPIC_TEXT = ${JSON.stringify(resolvedTopic)};

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(x: number) {
  const p = clamp(x, 0, 1);
  return 1 - Math.pow(1 - p, 3);
}

function easeOutBack(x: number) {
  const p = clamp(x, 0, 1) - 1;
  const c1 = 1.45;
  return 1 + (c1 + 1) * p * p * p + c1 * p * p;
}

function ElbowCallout({
  x,
  y,
  dx,
  dy,
  shelf,
  label,
  sub,
  p,
  accent = '#D93829',
}: {
  x: number;
  y: number;
  dx: number;
  dy: number;
  shelf: number;
  label: string;
  sub?: string;
  p: number;
  accent?: string;
}) {
  const draw = easeOutCubic(clamp(p, 0, 1));
  const ex = x + dx;
  const ey = y + dy;
  const sx = ex + shelf;
  const isLeft = shelf < 0;
  const pulse = 1 + Math.sin(p * Math.PI * 3) * 0.28;

  return (
    <g opacity={draw}>
      <circle cx={x} cy={y} r={14 * pulse} fill={accent} opacity={0.18 * draw} />
      <circle cx={x} cy={y} r="7" fill={accent} stroke="#FFFDF8" strokeWidth="2.5" />
      <path
        d={\`M \${x} \${y} L \${ex} \${ey} L \${sx} \${ey}\`}
        fill="none"
        stroke="#181816"
        strokeWidth="2.6"
        strokeDasharray="360"
        strokeDashoffset={360 * (1 - draw)}
      />
      <rect
        x={isLeft ? sx - 6 : ex + 8}
        y={ey - 44}
        width={Math.abs(shelf) - 6}
        height="34"
        fill="#FFE600"
        opacity={clamp((draw - 0.35) / 0.4, 0, 1)}
      />
      <text
        x={isLeft ? sx + 4 : ex + 18}
        y={ey - 19}
        fill="#181816"
        fontFamily="'JetBrains Mono', monospace"
        fontSize="21"
        fontWeight="800"
        letterSpacing="1.2"
      >
        {label}
      </text>
      {sub && (
        <text
          x={isLeft ? sx + 4 : ex + 18}
          y={ey + 24}
          fill="#5A574F"
          fontFamily="'Inter', sans-serif"
          fontSize="18"
          fontWeight="600"
        >
          {sub}
        </text>
      )}
    </g>
  );
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, TOTAL_DURATION);
  const count = BEATS.length || 1;
  const activeIdx = Math.max(
    0,
    BEATS.findIndex((b: any, i: number) => t >= (b.start || 0) && (t < (b.end || TOTAL_DURATION) || i === count - 1))
  );
  const beat = BEATS[activeIdx] || BEATS[0] || {
    id: 1,
    start: 0,
    end: TOTAL_DURATION,
    headline: 'BENGALURU: TECH CAPITAL',
    script: 'How a garden city became India tech powerhouse.',
  };

  const beatDur = Math.max(0.4, (beat.end || TOTAL_DURATION) - (beat.start || 0));
  const localT = Math.max(0, t - (beat.start || 0));
  const p = clamp(localT / beatDur, 0, 1);
  const enter = easeOutCubic(clamp(localT / 0.38, 0, 1));

  const isBengaluru = /bengaluru|bangalore|silicon\\s*valley\\s*of\\s*india|koramangala|whitefield/i.test(
    TOPIC_TEXT + ' ' + JSON.stringify(BEATS)
  );
  const sceneMode = activeIdx % 3;

  const ink = '#181816';
  const muted = '#5A574F';
  const yellow = '#FFE600';
  const red = '#D93829';
  const teal = '#1F6E6C';
  const paperCard = '#FFFDF8';
  const fontSerif = "'Playfair Display', 'Instrument Serif', Georgia, serif";
  const fontSans = "'Inter', 'Plus Jakarta Sans', system-ui, sans-serif";
  const fontMono = "'JetBrains Mono', monospace";

  const camScale = 1 + p * 0.055;
  const camDriftX = (sceneMode === 0 ? -1 : 1) * p * 14;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: '#F4EFE4',
        color: ink,
        fontFamily: fontSans,
      }}
    >
      <svg
        viewBox="0 0 1080 1920"
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid slice"
        style={{ width: '100%', height: '100%', display: 'block' }}
      >
        <defs>
          <linearGradient id="voxPaperBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F6F2E7" />
            <stop offset="100%" stopColor="#E9E1CF" />
          </linearGradient>
          <pattern id="voxGrid" width="44" height="44" patternUnits="userSpaceOnUse">
            <path d="M 44 0 L 0 0 0 44" fill="none" stroke="rgba(24,24,22,0.06)" strokeWidth="1.2" />
          </pattern>
          <pattern id="voxHalftone" width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="3" cy="3" r="1.4" fill="rgba(24,24,22,0.12)" />
          </pattern>
          <filter id="voxCardShadow" x="-10%" y="-10%" width="125%" height="125%">
            <feDropShadow dx="0" dy="18" stdDeviation="16" floodColor="#181816" floodOpacity="0.16" />
          </filter>
        </defs>

        {/* Layer 1: Archival Newsprint Base + Editorial Grid */}
        <rect width="1080" height="1920" fill="url(#voxPaperBg)" />
        <rect width="1080" height="1920" fill="url(#voxGrid)" />

        {/* Top Editorial Masthead Rule */}
        <g>
          <rect x="64" y="78" width="112" height="38" fill={yellow} />
          <text x="80" y="106" fill={ink} fontFamily={fontSerif} fontSize="28" fontWeight="900" fontStyle="italic">
            EXPLAINED
          </text>
          <text x="1016" y="104" textAnchor="end" fill={muted} fontFamily={fontMono} fontSize="20" fontWeight="700" letterSpacing="1.8">
            {isBengaluru ? '12.97° N · 77.59° E · BENGALURU' : 'DATA JOURNALISM · BRIEF'}
          </text>
          <line x1="64" y1="132" x2="1016" y2="132" stroke={ink} strokeWidth="3" />
        </g>

        {/* SCENE 0: Annotated Topographic City Map + Animated Route + Elbow Callouts */}
        {sceneMode === 0 && (() => {
          const routeDraw = easeOutCubic(clamp((p - 0.08) / 0.65, 0, 1));
          const hlWidth = easeOutCubic(clamp((p - 0.14) / 0.45, 0, 1)) * 760;
          return (
            <g>
              {/* Animated Vox Yellow Highlight Headline */}
              <g opacity={enter} transform={\`translate(0, \${(1 - enter) * 20})\`}>
                <rect x="64" y="190" width={hlWidth} height="68" fill={yellow} transform="skewX(-6)" />
                <text x="72" y="242" fill={ink} fontFamily={fontSerif} fontSize="58" fontWeight="900">
                  {(beat.headline || 'BENGALURU TECH CORRIDOR').slice(0, 28)}
                </text>
                <text x="72" y="302" fill={muted} fontFamily={fontSans} fontSize="29" fontWeight="500">
                  {(beat.script || 'How three neighborhoods reshaped global technology.').slice(0, 56)}
                </text>
              </g>

              {/* Framed Map Collage Card with Slow Camera Push-In */}
              <g filter="url(#voxCardShadow)">
                <rect x="64" y="356" width="952" height="1060" fill={paperCard} stroke={ink} strokeWidth="2.5" />
                {/* Masking Tape Strips */}
                <rect x="128" y="330" width="136" height="44" fill="rgba(226,205,162,0.78)" transform="rotate(-7 196 352)" />
                <rect x="816" y="330" width="136" height="44" fill="rgba(226,205,162,0.78)" transform="rotate(6 884 352)" />
              </g>

              <g transform={\`translate(\${540 + camDriftX}, 886) scale(\${camScale}) translate(-540, -886)\`}>
                {/* Topographic Contour Rings */}
                <ellipse cx="530" cy="870" rx="390" ry="330" fill="rgba(31,110,108,0.06)" stroke="rgba(31,110,108,0.28)" strokeWidth="2" />
                <ellipse cx="545" cy="880" rx="285" ry="235" fill="rgba(31,110,108,0.08)" stroke="rgba(31,110,108,0.34)" strokeWidth="2" strokeDasharray="8 6" />
                <ellipse cx="560" cy="890" rx="170" ry="140" fill="rgba(255,230,0,0.12)" stroke={teal} strokeWidth="2.2" />

                {/* Arterial Ring Road / Tech Corridor Path */}
                <path
                  d="M 270 760 C 370 610, 680 610, 795 750 C 875 855, 815 1070, 650 1150 C 480 1230, 295 1130, 265 965 Z"
                  fill="none"
                  stroke={teal}
                  strokeWidth="7"
                  strokeDasharray="1900"
                  strokeDashoffset={1900 * (1 - routeDraw)}
                />
                <path
                  d="M 380 870 L 580 830 L 790 770 M 580 830 L 665 1110"
                  fill="none"
                  stroke={red}
                  strokeWidth="5"
                  strokeDasharray="12 8"
                  strokeDashoffset={600 * (1 - routeDraw)}
                />

                {/* City Tech Hub Elbow Callouts */}
                <ElbowCallout
                  x={580}
                  y={830}
                  dx={-85}
                  dy={-110}
                  shelf={-220}
                  label={isBengaluru ? 'KORAMANGALA' : 'CORE HUB'}
                  sub={isBengaluru ? 'Startup density peak' : 'Primary origin'}
                  p={(p - 0.15) / 0.45}
                  accent={red}
                />
                <ElbowCallout
                  x={790}
                  y={770}
                  dx={-45}
                  dy={-150}
                  shelf={-205}
                  label={isBengaluru ? 'WHITEFIELD' : 'GLOBAL CAMPUS'}
                  sub={isBengaluru ? 'ITPL & global R&D' : 'Enterprise scale'}
                  p={(p - 0.32) / 0.45}
                  accent={teal}
                />
                <ElbowCallout
                  x={665}
                  y={1110}
                  dx={-95}
                  dy={115}
                  shelf={-230}
                  label={isBengaluru ? 'ELECTRONIC CITY' : 'EXPORT ENGINE'}
                  sub={isBengaluru ? '1978 KEONICS seed' : 'Tech corridor'}
                  p={(p - 0.48) / 0.45}
                  accent={red}
                />
              </g>

              {/* Bottom Editorial Caption Band */}
              <rect x="64" y="1480" width="952" height="290" fill={ink} />
              <rect x="64" y="1480" width="16" height="290" fill={yellow} />
              <text x="116" y="1552" fill={yellow} fontFamily={fontMono} fontSize="22" fontWeight="700" letterSpacing="2">
                {isBengaluru ? 'GEOGRAPHY OF INNOVATION' : 'KEY CONTEXT'}
              </text>
              <foreignObject x="116" y="1576" width="856" height="170">
                <div style={{ color: '#FAF8F2', fontFamily: fontSans, fontSize: '34px', fontWeight: 600, lineHeight: 1.35 }}>
                  {beat.script || 'From public aerospace & research labs to Asia fastest-growing startup corridor.'}
                </div>
              </foreignObject>
            </g>
          );
        })()}

        {/* SCENE 1: Vox Live Data-Journalism Bar Chart + Counting Stat Callout */}
        {sceneMode === 1 && (() => {
          const bars = isBengaluru
            ? [
                { yr: '1995', val: 18, tag: '$1B' },
                { yr: '2005', val: 38, tag: '$12B' },
                { yr: '2015', val: 68, tag: '$45B' },
                { yr: '2026', val: 96, tag: '$85B+' },
              ]
            : [
                { yr: 'PHASE 1', val: 22, tag: '1x' },
                { yr: 'PHASE 2', val: 48, tag: '3x' },
                { yr: 'PHASE 3', val: 74, tag: '7x' },
                { yr: 'NOW', val: 95, tag: '12x' },
              ];
          const counterVal = Math.round(14000 * easeOutCubic(clamp(p / 0.72, 0, 1)));
          const hlWidth = easeOutCubic(clamp((p - 0.1) / 0.45, 0, 1)) * 780;

          return (
            <g>
              <rect x="64" y="186" width={hlWidth} height="68" fill={yellow} transform="skewX(-6)" />
              <text x="72" y="240" fill={ink} fontFamily={fontSerif} fontSize="56" fontWeight="900">
                {(beat.headline || '14,000+ ACTIVE STARTUPS').slice(0, 28)}
              </text>

              {/* Big Tabular Data Callout Card */}
              <g filter="url(#voxCardShadow)" transform={\`scale(\${0.94 + easeOutBack(enter) * 0.06})\`} style={{ transformOrigin: '540px 440px' }}>
                <rect x="64" y="310" width="952" height="230" fill={paperCard} stroke={ink} strokeWidth="2.5" />
                <rect x="64" y="310" width="952" height="12" fill={red} />
                <text x="108" y="382" fill={muted} fontFamily={fontMono} fontSize="22" fontWeight="700" letterSpacing="2">
                  {isBengaluru ? 'BENGALURU TECH ECOSYSTEM SCALE' : 'VERIFIED GROWTH METRIC'}
                </text>
                <text x="108" y="492" fill={ink} fontFamily={fontSerif} fontSize="98" fontWeight="900">
                  {isBengaluru ? \`\${counterVal.toLocaleString()}+\` : \`\${Math.round(96 * easeOutCubic(p))}%\`}
                </text>
                <text x="580" y="458" fill={teal} fontFamily={fontMono} fontSize="26" fontWeight="800">
                  {isBengaluru ? '40% OF INDIA IT EXPORTS' : 'EXPONENTIAL SHIFT'}
                </text>
                <text x="580" y="496" fill={muted} fontFamily={fontSans} fontSize="22" fontWeight="500">
                  {isBengaluru ? 'Global R&D centers + unicorns' : 'Measured across every wave'}
                </text>
              </g>

              {/* Data-Journalism Bar Chart Stage */}
              <g filter="url(#voxCardShadow)">
                <rect x="64" y="592" width="952" height="840" fill={paperCard} stroke={ink} strokeWidth="2.5" />
                <rect x="64" y="592" width="952" height="840" fill="url(#voxHalftone)" opacity="0.22" />
                <text x="108" y="654" fill={ink} fontFamily={fontMono} fontSize="22" fontWeight="800" letterSpacing="1.8">
                  {isBengaluru ? 'SOFTWARE & TECH EXPORT TRAJECTORY (USD)' : 'COMPARATIVE GROWTH INDEX'}
                </text>

                {/* Horizontal Dashed Gridlines */}
                {[0, 1, 2, 3, 4].map((step) => {
                  const gy = 1310 - step * 145;
                  return (
                    <g key={step}>
                      <line x1="120" y1={gy} x2="964" y2={gy} stroke="rgba(24,24,22,0.16)" strokeWidth="1.5" strokeDasharray="6 6" />
                    </g>
                  );
                })}
                <line x1="120" y1="1310" x2="964" y2="1310" stroke={ink} strokeWidth="3" />

                {/* Animated Rising Bars */}
                {bars.map((bar, idx) => {
                  const barP = easeOutCubic(clamp((p - idx * 0.12) / 0.55, 0, 1));
                  const barH = (bar.val / 100) * 560 * barP;
                  const bx = 172 + idx * 204;
                  const by = 1310 - barH;
                  const fill = idx === 3 ? red : idx === 2 ? yellow : teal;
                  return (
                    <g key={bar.yr}>
                      <rect x={bx} y={by} width="124" height={barH} fill={fill} stroke={ink} strokeWidth="2.5" />
                      <text
                        x={bx + 62}
                        y={by - 18}
                        textAnchor="middle"
                        fill={ink}
                        fontFamily={fontMono}
                        fontSize="26"
                        fontWeight="800"
                        opacity={barP}
                      >
                        {bar.tag}
                      </text>
                      <text
                        x={bx + 62}
                        y="1364"
                        textAnchor="middle"
                        fill={ink}
                        fontFamily={fontMono}
                        fontSize="24"
                        fontWeight="700"
                      >
                        {bar.yr}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* Bottom Caption */}
              <rect x="64" y="1496" width="952" height="270" fill={ink} />
              <rect x="64" y="1496" width="16" height="270" fill={yellow} />
              <foreignObject x="116" y="1548" width="856" height="190">
                <div style={{ color: '#FAF8F2', fontFamily: fontSans, fontSize: '34px', fontWeight: 600, lineHeight: 1.38 }}>
                  {beat.script || 'Over 40% of India software exports now flow out of Bengaluru.'}
                </div>
              </foreignObject>
            </g>
          );
        })()}

        {/* SCENE 2: Angled Archival Press Clipping Cutout + Yellow Highlight Payoff */}
        {sceneMode === 2 && (() => {
          const hlW = easeOutCubic(clamp((p - 0.15) / 0.5, 0, 1)) * 780;
          const cardScale = 0.96 + p * 0.06;
          return (
            <g>
              <g
                filter="url(#voxCardShadow)"
                transform={\`translate(540, 820) rotate(-1.6) scale(\${cardScale}) translate(-540, -820)\`}
              >
                <rect x="86" y="260" width="908" height="1120" fill={paperCard} stroke={ink} strokeWidth="3" />
                {/* Masking Tape Corners */}
                <rect x="130" y="232" width="150" height="46" fill="rgba(226,205,162,0.82)" transform="rotate(-10 205 255)" />
                <rect x="800" y="232" width="150" height="46" fill="rgba(226,205,162,0.82)" transform="rotate(9 875 255)" />

                {/* Press Clipping Header */}
                <line x1="132" y1="322" x2="948" y2="322" stroke={red} strokeWidth="6" />
                <text x="132" y="382" fill={red} fontFamily={fontMono} fontSize="24" fontWeight="800" letterSpacing="2.4">
                  {isBengaluru ? 'BENGALURU · SILICON VALLEY OF INDIA' : 'EDITORIAL TAKEAWAY'}
                </text>
                <line x1="132" y1="406" x2="948" y2="406" stroke={ink} strokeWidth="2" />

                {/* Animated Yellow Marker Sweep Behind Pull Quote */}
                <rect x="132" y="476" width={hlW} height="86" fill={yellow} />
                <rect x="132" y="576" width={hlW * 0.78} height="86" fill={yellow} />

                <foreignObject x="138" y="468" width="800" height="310">
                  <div style={{ fontFamily: fontSerif, fontSize: '64px', fontWeight: 900, color: ink, lineHeight: 1.24 }}>
                    {beat.headline || 'GARDEN CITY TO GLOBAL ENGINE'}
                  </div>
                </foreignObject>

                {/* Simulated Multi-Column Archival Print Below */}
                <line x1="132" y1="812" x2="948" y2="812" stroke="rgba(24,24,22,0.2)" strokeWidth="2" />
                {[0, 1, 2].map((col) => (
                  <g key={col}>
                    {Array.from({ length: 11 }).map((_, r) => (
                      <rect
                        key={r}
                        x={132 + col * 276}
                        y={852 + r * 36}
                        width={r === 10 ? 156 : 244}
                        height="12"
                        fill={r < 2 ? 'rgba(24,24,22,0.22)' : 'rgba(24,24,22,0.11)'}
                      />
                    ))}
                  </g>
                ))}
              </g>

              {/* Crisp Dark Payoff Strip */}
              <rect x="64" y="1480" width="952" height="290" fill={ink} />
              <rect x="64" y="1480" width="952" height="10" fill={yellow} />
              <text x="116" y="1552" fill={yellow} fontFamily={fontMono} fontSize="22" fontWeight="800" letterSpacing="2">
                {isBengaluru ? 'BENGALURU · 6-SECOND VOX BRIEF' : 'THE BOTTOM LINE'}
              </text>
              <foreignObject x="116" y="1578" width="856" height="170">
                <div style={{ color: '#FAF8F2', fontFamily: fontSans, fontSize: '34px', fontWeight: 600, lineHeight: 1.38 }}>
                  {beat.script || 'Engineering talent, venture capital, and ambition turned Bengaluru into India Silicon Valley.'}
                </div>
              </foreignObject>
            </g>
          );
        })()}
      </svg>
    </div>
  );
}
`;
}
