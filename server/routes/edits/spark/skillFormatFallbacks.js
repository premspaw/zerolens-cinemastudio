// ─────────────────────────────────────────────────────────────────────────────
// SKILL-AUTHENTIC FORMAT FALLBACK ENGINES (1080x1920, 60fps Deterministic TSX)
//
// Each format in Template House / Pipeline A gets its own completely distinct
// visual architecture, choreography, and multi-scene storytelling engine
// matching its dedicated SKILL.md specification:
//   - procedural : Full-bleed 3-scene Rocket Launch generative world
//   - paperCut   : 5-plane Shadowbox Diorama (sailboat ocean -> crane & pagoda)
//   - paperCard  : Warm Cream Editorial (animated stat_card/bar_chart -> checklist/line_chart)
//   - cutout     : Neo-Brutalist Zine Poster Collage (street racer & starburst stickers)
//   - anime      : 4-scene Shonen Sakuga Strike (speed-lines, split manga panels, slash)
//   - blackNeon  : 3D Perspective Cyber Grid & Holographic Neural Core
//   - minimal    : Swiss International Multi-Card Bento Grid & Braun Chronograph
//   - glass      : VisionOS 3D Floating Frosted Glass Windows & Pyramid Constellation
//   - imageStory : 2.5D Layered Parallax Storybook (Emerald Canyon -> Celestial Temple)
// ─────────────────────────────────────────────────────────────────────────────

export function buildProceduralFallbackCode({ serializedBeats = '[]', duration = 6 } = {}) {
  return `import React from 'react';

const BEATS = ${serializedBeats};
const TOTAL_DURATION = ${Number(duration) || 6};

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}
function lerp(a: number, b: number, t: number) {
  return a + (b - a) * clamp(t, 0, 1);
}
function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, TOTAL_DURATION);
  const gProg = clamp(t / TOTAL_DURATION, 0, 1);

  // 3-Scene Storytelling Arc for 6s Rocket Launch:
  // Scene 0 (0.00 - 0.34): Launchpad Ignition & Liftoff at Dusk
  // Scene 1 (0.34 - 0.68): Supersonic Stratosphere Ascent & Booster Separation
  // Scene 2 (0.68 - 1.00): Orbital Insertion Above Earth's Curvature & Satellite Deploy
  const sceneIdx = gProg < 0.34 ? 0 : gProg < 0.68 ? 1 : 2;
  const sceneP =
    sceneIdx === 0
      ? clamp(gProg / 0.34, 0, 1)
      : sceneIdx === 1
      ? clamp((gProg - 0.34) / 0.34, 0, 1)
      : clamp((gProg - 0.68) / 0.32, 0, 1);

  // Camera shake on ignition, smooth drift in orbit
  const shakeAmt = sceneIdx === 0 ? (0.4 + 0.6 * sceneP) * 9 : sceneIdx === 1 ? 3.5 : 0;
  const shakeX = Math.sin(t * 52) * shakeAmt;
  const shakeY = Math.cos(t * 47) * shakeAmt;

  const beat = BEATS[Math.min(BEATS.length - 1, Math.floor(gProg * Math.max(1, BEATS.length)))] || {};
  const headline = String(beat.headline || (sceneIdx === 0 ? 'IGNITION LIFTOFF' : sceneIdx === 1 ? 'STAGE SEPARATION' : 'ORBIT ACHIEVED'));

  return (
    <svg
      viewBox="0 0 1080 1920"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      style={{ width: '100%', height: '100%', display: 'block', background: '#04060E', userSelect: 'none' }}
    >
      <defs>
        <linearGradient id="procSky0" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="45%" stopColor="#3B1D5A" />
          <stop offset="78%" stopColor="#EA580C" />
          <stop offset="100%" stopColor="#FDE047" />
        </linearGradient>
        <linearGradient id="procSky1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#030712" />
          <stop offset="50%" stopColor="#0F172A" />
          <stop offset="85%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id="procSky2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#020308" />
          <stop offset="65%" stopColor="#070B19" />
          <stop offset="100%" stopColor="#0B2545" />
        </linearGradient>
        <radialGradient id="plumeGlow" cx="50%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="30%" stopColor="#FEF08A" />
          <stop offset="65%" stopColor="#F97316" />
          <stop offset="100%" stopColor="rgba(234,88,12,0)" />
        </radialGradient>
        <linearGradient id="rocketBody" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="45%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <radialGradient id="earthAtmos" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.9" />
          <stop offset="70%" stopColor="#0284C7" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Sky Backdrop per Scene */}
      <rect width="1080" height="1920" fill={sceneIdx === 0 ? 'url(#procSky0)' : sceneIdx === 1 ? 'url(#procSky1)' : 'url(#procSky2)'} />

      {/* Seeded Starfield (brightens as rocket ascends into space) */}
      <g opacity={sceneIdx === 0 ? 0.35 : sceneIdx === 1 ? 0.75 : 1}>
        {Array.from({ length: 72 }).map((_, i) => {
          const sx = hash(i * 3.1) * 1080;
          const baseSy = hash(i * 7.3) * 1500;
          const sy = (baseSy + t * (sceneIdx === 1 ? 180 : 25)) % 1500;
          const r = 1.5 + (i % 4) * 1.1;
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 3.2 + i));
          return <circle key={i} cx={sx} cy={sy} r={r} fill={i % 5 === 0 ? '#38BDF8' : i % 7 === 0 ? '#FDE047' : '#FFFFFF'} opacity={tw} />;
        })}
      </g>

      <g transform={\`translate(\${shakeX} \${shakeY})\`}>
        {/* SCENE 0: LAUNCHPAD IGNITION & LIFTOFF */}
        {sceneIdx === 0 && (
          <g>
            {/* Distant FBM Mountain Silhouettes at Dusk */}
            <path d="M0,1480 Q240,1360 520,1430 T1080,1390 L1080,1920 L0,1920 Z" fill="#1E1B4B" opacity="0.85" />
            <path d="M0,1580 Q320,1510 680,1560 T1080,1530 L1080,1920 L0,1920 Z" fill="#0F172A" />

            {/* Launchpad Concrete Base & Retracting Gantry Towers */}
            <rect x="240" y="1620" width="600" height="90" rx="12" fill="#1E293B" stroke="#475569" strokeWidth="4" />
            <g transform={\`translate(330 1620) rotate(\${-sceneP * 28})\`}>
              <rect x="-28" y="-520" width="56" height="520" fill="none" stroke="#64748B" strokeWidth="8" />
              {Array.from({ length: 8 }).map((_, k) => (
                <line key={k} x1="-28" y1={-k * 65} x2="28" y2={-(k + 1) * 65} stroke="#64748B" strokeWidth="5" />
              ))}
            </g>
            <g transform={\`translate(750 1620) rotate(\${sceneP * 28})\`}>
              <rect x="-28" y="-520" width="56" height="520" fill="none" stroke="#64748B" strokeWidth="8" />
              {Array.from({ length: 8 }).map((_, k) => (
                <line key={k} x1="-28" y1={-k * 65} x2="28" y2={-(k + 1) * 65} stroke="#64748B" strokeWidth="5" />
              ))}
            </g>

            {/* Ascending Rocket */}
            {(() => {
              const rocketY = lerp(1280, 640, Math.pow(sceneP, 1.6));
              return (
                <g transform={\`translate(540 \${rocketY})\`}>
                  {/* Blinding Thruster Plume */}
                  <ellipse cx="0" cy="280" rx={95 + Math.sin(t * 40) * 18} ry={220 + sceneP * 140} fill="url(#plumeGlow)" />
                  <polygon points={\`-38,160 38,160 0,\${390 + Math.sin(t * 60) * 45}\`} fill="#FFFFFF" />
                  {/* Side Boosters */}
                  <rect x="-92" y="-40" width="38" height="200" rx="16" fill="url(#rocketBody)" stroke="#1E293B" strokeWidth="4" />
                  <polygon points="-92,-40 -54,-40 -73,-95" fill="#EA580C" />
                  <rect x="54" y="-40" width="38" height="200" rx="16" fill="url(#rocketBody)" stroke="#1E293B" strokeWidth="4" />
                  <polygon points="54,-40 92,-40 73,-95" fill="#EA580C" />
                  {/* Core Stage */}
                  <path d="M0,-280 C52,-190 56,-60 54,160 L-54,160 C-56,-60 -52,-190 0,-280 Z" fill="url(#rocketBody)" stroke="#1E293B" strokeWidth="5" />
                  <path d="M0,-280 C28,-225 38,-170 42,-130 L-42,-130 C-38,-170 -28,-225 0,-280 Z" fill="#EA580C" />
                  <circle cx="0" cy="-55" r="22" fill="#38BDF8" stroke="#0F172A" strokeWidth="6" />
                </g>
              );
            })()}

            {/* Volumetric Billowing Exhaust Clouds (Seeded Particle System) */}
            {Array.from({ length: 34 }).map((_, i) => {
              const side = i % 2 === 0 ? 1 : -1;
              const spread = hash(i * 5.7) * 420 * (0.3 + sceneP * 0.9);
              const cx = 540 + side * spread + Math.sin(t * 3 + i) * 24;
              const cy = 1610 - hash(i * 9.1) * 260 * sceneP - Math.cos(t * 2.5 + i) * 18;
              const r = 45 + hash(i * 2.3) * 75 * (0.5 + sceneP * 0.7);
              const warm = i % 3 === 0;
              return (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={warm ? '#FDBA74' : '#E2E8F0'}
                  opacity={0.78 - hash(i) * 0.3}
                />
              );
            })}
          </g>
        )}

        {/* SCENE 1: SUPERSONIC STRATOSPHERE ASCENT & STAGE SEPARATION */}
        {sceneIdx === 1 && (
          <g>
            {/* High-speed rushing cloud bands & Mach shockwave cones */}
            {Array.from({ length: 14 }).map((_, i) => {
              const lx = 120 + hash(i * 4.1) * 840;
              const ly = ((hash(i * 8.3) * 1920 + t * 1400) % 2100) - 100;
              return <line key={i} x1={lx} y1={ly} x2={lx} y2={ly + 180} stroke="#38BDF8" strokeWidth="3" opacity="0.45" strokeLinecap="round" />;
            })}

            {(() => {
              const sep = clamp((sceneP - 0.25) / 0.75, 0, 1);
              return (
                <g transform="translate(540 900)">
                  {/* Mach Shockwave Vapor Cone */}
                  <path d={\`M0,-240 L\${-260 - sep * 80},180 M0,-240 L\${260 + sep * 80},180\`} stroke="#E0F2FE" strokeWidth="6" strokeDasharray="16 12" opacity={0.65 - sep * 0.3} fill="none" />

                  {/* Detaching Left Booster */}
                  <g transform={\`translate(\${-95 - sep * 210} \${20 + sep * 240}) rotate(\${-sep * 38})\`}>
                    <rect x="-22" y="-110" width="44" height="220" rx="18" fill="url(#rocketBody)" stroke="#1E293B" strokeWidth="4" />
                    <polygon points="-22,-110 22,-110 0,-165" fill="#EA580C" />
                  </g>

                  {/* Detaching Right Booster */}
                  <g transform={\`translate(\${95 + sep * 210} \${20 + sep * 240}) rotate(\${sep * 38})\`}>
                    <rect x="-22" y="-110" width="44" height="220" rx="18" fill="url(#rocketBody)" stroke="#1E293B" strokeWidth="4" />
                    <polygon points="-22,-110 22,-110 0,-165" fill="#EA580C" />
                  </g>

                  {/* Stage Separation Plasma Ring */}
                  {sep > 0 && sep < 0.85 && (
                    <ellipse cx="0" cy="110" rx={80 + sep * 180} ry={24 + sep * 40} fill="none" stroke="#38BDF8" strokeWidth={12 * (1 - sep)} opacity={1 - sep} />
                  )}

                  {/* Upper Core Stage Igniting Vacuum Plume */}
                  <ellipse cx="0" cy="240" rx={75 + Math.sin(t * 50) * 15} ry="190" fill="url(#plumeGlow)" />
                  <path d="M0,-290 C54,-195 58,-60 56,150 L-56,150 C-58,-60 -54,-195 0,-290 Z" fill="url(#rocketBody)" stroke="#1E293B" strokeWidth="5" />
                  <path d="M0,-290 C30,-230 40,-175 44,-135 L-44,-135 C-40,-175 -30,-230 0,-290 Z" fill="#EA580C" />
                  <circle cx="0" cy="-65" r="24" fill="#38BDF8" stroke="#0F172A" strokeWidth="6" />
                </g>
              );
            })()}
          </g>
        )}

        {/* SCENE 2: ORBITAL INSERTION ABOVE EARTH & SATELLITE DEPLOYMENT */}
        {sceneIdx === 2 && (
          <g>
            {/* Glowing Curvature of Earth & Sunrise Limb */}
            <circle cx="540" cy="2420" r="1120" fill="url(#earthAtmos)" />
            <circle cx="540" cy="2440" r="1060" fill="#0369A1" stroke="#7DD3FC" strokeWidth="10" />
            <path d="M-200,1520 Q540,1260 1280,1520" fill="none" stroke="#E0F2FE" strokeWidth="18" opacity="0.75" />
            {/* Orbital Sunburst on Earth's Limb */}
            <circle cx={380 + sceneP * 120} cy="1365" r={65 + sceneP * 15} fill="#FEF08A" opacity="0.9" />
            <circle cx={380 + sceneP * 120} cy="1365" r={160} fill="url(#plumeGlow)" opacity="0.65" />

            {/* Deploying Orbital Satellite & Solar Wings */}
            {(() => {
              const deploy = clamp(sceneP * 1.25, 0, 1);
              return (
                <g transform={\`translate(540 \${860 - sceneP * 60}) rotate(\${-12 + sceneP * 8})\`}>
                  {/* Orbit Trajectory Arc */}
                  <ellipse cx="0" cy="80" rx="460" ry="140" fill="none" stroke="#38BDF8" strokeWidth="3" strokeDasharray="12 14" opacity="0.45" />

                  {/* Opening Fairing Petals */}
                  <path d={\`M-60,-40 C-140,-180 -90,-320 0,-380 L-20,-120 Z\`} fill="#CBD5E1" opacity={1 - deploy * 0.7} transform={\`translate(\${-deploy * 190} \${-deploy * 90}) rotate(\${-deploy * 42})\`} />
                  <path d={\`M60,-40 C140,-180 90,-320 0,-380 L20,-120 Z\`} fill="#94A3B8" opacity={1 - deploy * 0.7} transform={\`translate(\${deploy * 190} \${-deploy * 90}) rotate(\${deploy * 42})\`} />

                  {/* Unfolding Solar Array Wings */}
                  <g transform={\`scale(\${0.2 + 0.8 * deploy} 1)\`}>
                    <rect x="-390" y="-42" width="290" height="84" rx="8" fill="#1D4ED8" stroke="#60A5FA" strokeWidth="5" />
                    <line x1="-295" y1="-42" x2="-295" y2="42" stroke="#93C5FD" strokeWidth="3" />
                    <line x1="-195" y1="-42" x2="-195" y2="42" stroke="#93C5FD" strokeWidth="3" />
                    <rect x="100" y="-42" width="290" height="84" rx="8" fill="#1D4ED8" stroke="#60A5FA" strokeWidth="5" />
                    <line x1="195" y1="-42" x2="195" y2="42" stroke="#93C5FD" strokeWidth="3" />
                    <line x1="295" y1="-42" x2="295" y2="42" stroke="#93C5FD" strokeWidth="3" />
                  </g>

                  {/* Golden Foil Satellite Bus & Dish */}
                  <rect x="-78" y="-95" width="156" height="190" rx="22" fill="#F59E0B" stroke="#FEF08A" strokeWidth="6" />
                  <circle cx="0" cy="-145" r="52" fill="#E2E8F0" stroke="#38BDF8" strokeWidth="6" />
                  <line x1="0" y1="-145" x2="0" y2="-215" stroke="#38BDF8" strokeWidth="6" />
                  <circle cx="0" cy="-222" r="14" fill="#38BDF8" />
                  {/* Signal Waves */}
                  {[1, 2, 3].map((ring) => {
                    const rp = (t * 1.6 + ring * 0.33) % 1;
                    return <circle key={ring} cx="0" cy="-222" r={20 + rp * 160} fill="none" stroke="#38BDF8" strokeWidth="4" opacity={1 - rp} />;
                  })}
                </g>
              );
            })()}
          </g>
        )}
      </g>

      {/* Clean Story Banner */}
      <g transform="translate(540 220)">
        <rect x="-340" y="-54" width="680" height="92" rx="46" fill="rgba(7,11,25,0.72)" stroke="rgba(56,189,248,0.45)" strokeWidth="3" />
        <text x="0" y="8" textAnchor="middle" fill="#FFFFFF" fontFamily="Space Grotesk, Inter, sans-serif" fontSize="42" fontWeight="800" letterSpacing="0.06em">
          {headline}
        </text>
      </g>
    </svg>
  );
}
`;
}

export function buildPaperCutFallbackCode({ serializedBeats = '[]', duration = 6 } = {}) {
  return `import React from 'react';

const BEATS = ${serializedBeats};
const TOTAL_DURATION = ${Number(duration) || 6};

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}
function easeOutBack(x: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const p = clamp(x, 0, 1);
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, TOTAL_DURATION);
  const gProg = clamp(t / TOTAL_DURATION, 0, 1);
  // Scene 0 (0-3s): Paper Sailboat Crossing Moonlit Ocean Waves
  // Scene 1 (3-6s): Origami Crane Soaring Past Sunlit Mountain Pagoda
  const sceneIdx = gProg < 0.5 ? 0 : 1;
  const p = sceneIdx === 0 ? clamp(gProg * 2, 0, 1) : clamp((gProg - 0.5) * 2, 0, 1);
  const enter = easeOutBack(clamp(p / 0.22, 0, 1));

  return (
    <svg
      viewBox="0 0 1080 1920"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      style={{ width: '100%', height: '100%', display: 'block', background: '#1A162B', userSelect: 'none' }}
    >
      <defs>
        <filter id="paperShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="14" stdDeviation="10" floodColor="#090612" floodOpacity="0.48" />
        </filter>
        <linearGradient id="skyPaper0" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1A162B" />
          <stop offset="55%" stopColor="#2D2244" />
          <stop offset="100%" stopColor="#4A3560" />
        </linearGradient>
        <linearGradient id="skyPaper1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2B192E" />
          <stop offset="50%" stopColor="#8C3F4D" />
          <stop offset="100%" stopColor="#E88D67" />
        </linearGradient>
        <linearGradient id="creamCard" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="100%" stopColor="#EADBC8" />
        </linearGradient>
        <linearGradient id="coralCard" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F27A63" />
          <stop offset="100%" stopColor="#C94A38" />
        </linearGradient>
        <linearGradient id="tealCard" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3B9C8C" />
          <stop offset="100%" stopColor="#1F6357" />
        </linearGradient>
      </defs>

      {/* PLANE 0: Deep Atmospheric Paper Sky & Backlit Celestial Halo (Parallax 0.1x) */}
      <rect width="1080" height="1920" fill={sceneIdx === 0 ? 'url(#skyPaper0)' : 'url(#skyPaper1)'} />
      <g transform={\`translate(\${540 - p * 30} \${440 + Math.sin(t * 1.5) * 14})\`} filter="url(#paperShadow)">
        <circle r="240" fill={sceneIdx === 0 ? '#F6E3BA' : '#FFD180'} opacity="0.14" />
        <circle r="175" fill={sceneIdx === 0 ? '#F6E3BA' : '#FFB74D'} opacity="0.26" />
        <circle r="115" fill="url(#creamCard)" />
      </g>

      {/* PLANE 4 (Upper): Hanging Paper Stars & Clouds on Threads */}
      {[180, 420, 720, 910].map((hx, idx) => {
        const sway = Math.sin(t * 2.2 + idx * 1.4) * 14;
        const len = 180 + (idx % 2) * 110;
        return (
          <g key={idx} transform={\`translate(\${hx} 0) rotate(\${sway * 0.25})\`} filter="url(#paperShadow)">
            <line x1="0" y1="0" x2="0" y2={len} stroke="#F5E6D3" strokeWidth="2.5" strokeDasharray="6 6" opacity="0.65" />
            <g transform={\`translate(0 \${len}) rotate(\${sway})\`}>
              {idx % 2 === 0 ? (
                <polygon points="0,-28 8,-8 28,-8 12,5 18,26 0,14 -18,26 -12,5 -28,-8 -8,-8" fill="#F6E3BA" />
              ) : (
                <g fill="url(#creamCard)">
                  <ellipse cx="0" cy="0" rx="58" ry="30" />
                  <circle cx="-24" cy="-12" r="24" />
                  <circle cx="20" cy="-14" r="28" />
                </g>
              )}
            </g>
          </g>
        );
      })}

      {/* PLANE 1: Deckled Horizon Ridge (Parallax 0.25x) */}
      <g transform={\`translate(\${-p * 45} 0)\`} filter="url(#paperShadow)">
        <path
          d="M-120,1180 L80,960 L260,1110 L490,870 L740,1090 L960,910 L1220,1160 L1220,1920 L-120,1920 Z"
          fill="#3D2F54"
        />
        <path
          d="M-120,1310 L160,1120 L390,1260 L640,1040 L890,1220 L1220,1080 L1220,1920 L-120,1920 Z"
          fill="#2A203B"
        />
      </g>

      {/* PLANE 2: Hero Storytelling Stage (Parallax 0.55x) */}
      {sceneIdx === 0 ? (
        <g>
          {/* Back Paper Wave */}
          <path
            d={\`M-100,1380 Q180,\${1310 + Math.sin(t * 3) * 24} 460,1380 T1020,1360 T1240,1390 L1240,1920 L-100,1920 Z\`}
            fill="url(#tealCard)"
            filter="url(#paperShadow)"
          />
          {/* Hinged Paper Sailboat Crossing Stage */}
          <g
            transform={\`translate(\${300 + p * 460} \${1330 + Math.sin(t * 3.4) * 22}) rotate(\${Math.sin(t * 3.4) * 6}) scale(\${enter})\`}
            filter="url(#paperShadow)"
          >
            {/* Mast */}
            <rect x="-8" y="-310" width="16" height="310" fill="#5D4037" />
            {/* Hinged Main Sail */}
            <path
              d={\`M8,-295 Q\${175 + Math.sin(t * 4) * 22},-160 8,-35 Z\`}
              fill="url(#creamCard)"
            />
            {/* Hinged Front Jib Sail */}
            <path
              d={\`M-8,-265 Q\${-135 - Math.sin(t * 4) * 16},-145 -8,-45 Z\`}
              fill="url(#coralCard)"
            />
            {/* Red Paper Pennant Flag */}
            <polygon points={\`0,-310 \${-65 + Math.sin(t * 8) * 10},-292 0,-276\`} fill="url(#coralCard)" />
            {/* Origami Boat Hull */}
            <polygon points="-175,-25 175,-25 120,68 -120,68" fill="url(#coralCard)" />
            <polygon points="-155,-25 155,-25 0,32" fill="url(#creamCard)" opacity="0.45" />
          </g>
          {/* Mid & Front Scalloped Paper Waves */}
          <path
            d={\`M-100,1475 Q240,\${1415 - Math.sin(t * 3.2) * 26} 540,1475 T1180,1465 L1240,1920 L-100,1920 Z\`}
            fill="#237A6B"
            filter="url(#paperShadow)"
          />
          <path
            d={\`M-100,1590 Q280,\${1530 + Math.cos(t * 2.8) * 22} 620,1590 T1240,1575 L1240,1920 L-100,1920 Z\`}
            fill="#164E46"
            filter="url(#paperShadow)"
          />
        </g>
      ) : (
        <g>
          {/* Tiered Paper Pagoda on Pine Cliff */}
          <g transform={\`translate(\${730 - p * 40} 1260) scale(\${enter})\`} filter="url(#paperShadow)">
            <rect x="-90" y="-120" width="180" height="160" fill="url(#creamCard)" />
            <polygon points="-155,-110 155,-110 110,-165 -110,-165" fill="url(#coralCard)" />
            <rect x="-68" y="-235" width="136" height="80" fill="url(#creamCard)" />
            <polygon points="-130,-225 130,-225 88,-275 -88,-275" fill="url(#coralCard)" />
            <rect x="-46" y="-330" width="92" height="65" fill="url(#creamCard)" />
            <polygon points="-102,-320 102,-320 0,-395" fill="url(#coralCard)" />
            <circle cx="0" cy="-195" r="18" fill="#FFD180" />
          </g>

          {/* Soaring Articulated Origami Crane with Hinged Flapping Wings */}
          {(() => {
            const wingAngle = Math.sin(t * 9.5) * 26;
            return (
              <g
                transform={\`translate(\${260 + p * 420} \${860 - p * 140 + Math.sin(t * 4) * 24}) rotate(-8) scale(\${enter * 1.18})\`}
                filter="url(#paperShadow)"
              >
                {/* Back Wing */}
                <g transform={\`rotate(\${-wingAngle * 0.7})\`}>
                  <polygon points="-30,-10 70,-155 110,-10" fill="#EADBC8" />
                </g>
                {/* Origami Body & Tail & Neck */}
                <polygon points="-140,20 0,-38 125,10 0,48" fill="url(#creamCard)" />
                <polygon points="-120,15 -215,-95 -85,-10" fill="url(#coralCard)" />
                <polygon points="95,0 185,-110 135,-10" fill="url(#creamCard)" />
                <polygon points="185,-110 225,-92 172,-85" fill="url(#coralCard)" />
                {/* Front Hinged Wing */}
                <g transform={\`rotate(\${wingAngle})\`}>
                  <polygon points="-45,0 45,-185 115,0" fill="url(#coralCard)" />
                </g>
              </g>
            );
          })()}

          {/* Layered Paper Pine Forest Foreground Hills */}
          <path d="M-100,1490 Q360,1360 760,1450 T1220,1410 L1220,1920 L-100,1920 Z" fill="url(#tealCard)" filter="url(#paperShadow)" />
          <path d="M-100,1610 Q520,1510 1220,1590 L1220,1920 L-100,1920 Z" fill="#164E46" filter="url(#paperShadow)" />
        </g>
      )}

      {/* PLANE 3: Dark Cardstock Shadowbox Foreground Arch Frame (Parallax 1.4x) */}
      <g transform={\`translate(\${(0.5 - p) * 55} 0)\`} filter="url(#paperShadow)">
        <path
          d="M-80,-60 L1160,-60 L1160,1980 L-80,1980 Z M95,180 C95,95 165,95 540,95 C915,95 985,95 985,180 L985,1740 C985,1825 915,1825 540,1825 C165,1825 95,1825 95,1740 Z"
          fill="#120D20"
          fillRule="evenodd"
        />
        {/* Cutout Corner Botanical Leaves */}
        <path d="M70,260 Q190,210 220,110 Q120,140 70,260 Z" fill="url(#coralCard)" />
        <path d="M1010,260 Q890,210 860,110 Q960,140 1010,260 Z" fill="url(#tealCard)" />
      </g>
    </svg>
  );
}
`;
}

export function buildPaperCardFallbackCode({ serializedBeats = '[]', duration = 6 } = {}) {
  return `import React from 'react';

const BEATS = ${serializedBeats};
const TOTAL_DURATION = ${Number(duration) || 6};

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}
function easeOutBack(x: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const p = clamp(x, 0, 1);
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, TOTAL_DURATION);
  const gProg = clamp(t / TOTAL_DURATION, 0, 1);
  // Beat 0 (0-3s): Stat Counter ($100K) + Rising 5-Bar Compound Chart
  // Beat 1 (3-6s): Daily Habit Checklist + Self-Drawing Ink Growth Curve
  const sceneIdx = gProg < 0.5 ? 0 : 1;
  const p = sceneIdx === 0 ? clamp(gProg * 2, 0, 1) : clamp((gProg - 0.5) * 2, 0, 1);
  const cardEnter = easeOutBack(clamp(p / 0.22, 0, 1));
  const hlSweep = clamp((p - 0.08) / 0.32, 0, 1);

  const activeBeat = BEATS[Math.min(BEATS.length - 1, Math.floor(gProg * Math.max(1, BEATS.length)))] || {};
  const beatHeadline = String(activeBeat.headline || (sceneIdx === 0 ? 'Small Daily Habits' : 'Systems Beat Motivation'));
  const beatSubline = String(activeBeat.script || (sceneIdx === 0 ? 'Compound 37x Faster' : 'Every Single Day')).slice(0, 34);
  const countVal = Math.round(clamp(p / 0.75, 0, 1) * 100);

  return (
    <svg
      viewBox="0 0 1080 1920"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      style={{ width: '100%', height: '100%', display: 'block', background: '#F5F1E8', userSelect: 'none' }}
    >
      <defs>
        <filter id="cardDrop" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="22" stdDeviation="18" floodColor="#141413" floodOpacity="0.12" />
        </filter>
      </defs>

      {/* Warm Archival Paper Grid */}
      <rect width="1080" height="1920" fill="#F5F1E8" />
      <g stroke="rgba(20,20,19,0.055)" strokeWidth="1.5">
        {Array.from({ length: 12 }).map((_, i) => (
          <line key={\`v\${i}\`} x1={i * 96} y1="0" x2={i * 96} y2="1920" />
        ))}
        {Array.from({ length: 20 }).map((_, i) => (
          <line key={\`h\${i}\`} x1="0" y1={i * 96} x2="1080" y2={i * 96} />
        ))}
      </g>

      {/* Editorial Instrument Serif Headline + Highlighter Sweep */}
      <g transform="translate(540 310)">
        <rect
          x="-270"
          y="18"
          width={540 * hlSweep}
          height="68"
          rx="14"
          fill="#E4491B"
          opacity="0.28"
        />
        <text x="0" y="-12" textAnchor="middle" fill="#141413" fontFamily="Georgia, Instrument Serif, serif" fontSize="62" fontWeight="700">
          {beatHeadline.slice(0, 26)}
        </text>
        <text x="0" y="68" textAnchor="middle" fill="#141413" fontFamily="Georgia, Instrument Serif, serif" fontStyle="italic" fontSize="54" fontWeight="700">
          {beatSubline}
        </text>
      </g>

      {/* Semantic Paper Card Component */}
      {sceneIdx === 0 ? (
        <g
          transform={\`translate(540 \${1020 + (1 - cardEnter) * 120}) rotate(\${-1.2 + cardEnter * 0.7}) scale(\${0.9 + 0.1 * cardEnter})\`}
          filter="url(#cardDrop)"
        >
          <rect x="-410" y="-440" width="820" height="880" rx="32" fill="#FFFEFB" stroke="rgba(20,20,19,0.16)" strokeWidth="3" />
          {/* Tape Strip Garnish */}
          <rect x="-95" y="-464" width="190" height="48" rx="6" fill="#E4491B" opacity="0.85" transform="rotate(-2)" />

          {/* Stat Counter Header */}
          <text x="-330" y="-310" fill="#686662" fontFamily="Inter, sans-serif" fontSize="28" fontWeight="700" letterSpacing="0.08em">
            COMPOUND PORTFOLIO VALUE
          </text>
          <text x="-330" y="-195" fill="#141413" fontFamily="Georgia, serif" fontSize="118" fontWeight="700">
            {\`$\${countVal}K\`}
          </text>
          <g transform="translate(175 -245)">
            <rect x="0" y="-38" width="175" height="58" rx="29" fill="rgba(228,73,27,0.14)" />
            <text x="87" y="0" textAnchor="middle" fill="#E4491B" fontFamily="Inter, sans-serif" fontSize="28" fontWeight="800">
              +37.4x ROI
            </text>
          </g>

          <line x1="-330" y1="-130" x2="330" y2="-130" stroke="rgba(20,20,19,0.1)" strokeWidth="2" />

          {/* 5 Staggered Animated Bar Chart Columns */}
          {[
            { label: 'YR 1', h: 95, col: '#D6D1C4' },
            { label: 'YR 2', h: 165, col: '#B8B2A3' },
            { label: 'YR 3', h: 255, col: '#2563EB' },
            { label: 'YR 4', h: 365, col: '#2563EB' },
            { label: 'YR 5', h: 485, col: '#E4491B' },
          ].map((bar, idx) => {
            const barP = clamp((p - idx * 0.09) / 0.55, 0, 1);
            const bh = bar.h * easeOutBack(barP);
            const bx = -305 + idx * 132;
            const by = 320 - bh;
            return (
              <g key={bar.label}>
                <rect x={bx} y={by} width="84" height={Math.max(8, bh)} rx="14" fill={bar.col} />
                <text x={bx + 42} y="370" textAnchor="middle" fill="#141413" fontFamily="Inter, sans-serif" fontSize="24" fontWeight="700">
                  {bar.label}
                </text>
              </g>
            );
          })}

          {/* Hand-drawn Ink Trend Curve via strokeDashoffset */}
          <path
            d="M-265,205 Q-20,150 265,-165"
            fill="none"
            stroke="#141413"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray="680"
            strokeDashoffset={680 * (1 - clamp(p / 0.75, 0, 1))}
          />
        </g>
      ) : (
        <g
          transform={\`translate(540 \${1020 + (1 - cardEnter) * 120}) rotate(\${1.1 - cardEnter * 0.5}) scale(\${0.9 + 0.1 * cardEnter})\`}
          filter="url(#cardDrop)"
        >
          <rect x="-410" y="-440" width="820" height="880" rx="32" fill="#FFFEFB" stroke="rgba(20,20,19,0.16)" strokeWidth="3" />
          <text x="-330" y="-320" fill="#E4491B" fontFamily="Inter, sans-serif" fontSize="28" fontWeight="800" letterSpacing="0.08em">
            DAILY COMPOUND CHECKLIST
          </text>

          {[
            'Invest 1% before spending',
            'Automate deep-work blocks',
            'Track weekly compound curve',
          ].map((item, idx) => {
            const tickP = clamp((p - 0.12 - idx * 0.18) / 0.25, 0, 1);
            const rowY = -210 + idx * 135;
            return (
              <g key={idx} transform={\`translate(-330 \${rowY})\`}>
                <rect x="0" y="-44" width="660" height="96" rx="20" fill={tickP > 0.5 ? '#FAF6EE' : '#FFFFFF'} stroke="rgba(20,20,19,0.14)" strokeWidth="2.5" />
                <rect x="24" y="-22" width="52" height="52" rx="14" fill={tickP > 0.3 ? '#E4491B' : 'transparent'} stroke="#141413" strokeWidth="3" />
                {tickP > 0.3 && (
                  <path
                    d="M36,4 L48,16 L66,-8"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="60"
                    strokeDashoffset={60 * (1 - tickP)}
                  />
                )}
                <text x="102" y="14" fill="#141413" fontFamily="Inter, sans-serif" fontSize="33" fontWeight="700">
                  {item}
                </text>
              </g>
            );
          })}

          {/* Self-drawing Exponential Ink Line Chart at Bottom of Card */}
          <g transform="translate(0 250)">
            <rect x="-330" y="-95" width="660" height="220" rx="20" fill="#F5F1E8" />
            <path
              d="M-290,85 C-110,80 40,55 140,-10 C210,-55 260,-75 290,-80"
              fill="none"
              stroke="#2563EB"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray="720"
              strokeDashoffset={720 * (1 - clamp(p / 0.8, 0, 1))}
            />
            <circle cx="290" cy="-80" r={14 * clamp((p - 0.65) / 0.2, 0, 1)} fill="#E4491B" />
          </g>
        </g>
      )}
    </svg>
  );
}
`;
}

export function buildCutoutFallbackCode({ serializedBeats = '[]', duration = 6 } = {}) {
  return `import React from 'react';

const BEATS = ${serializedBeats};
const TOTAL_DURATION = ${Number(duration) || 6};

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}
function easeOutBack(x: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const p = clamp(x, 0, 1);
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, TOTAL_DURATION);
  const gProg = clamp(t / TOTAL_DURATION, 0, 1);
  const sceneIdx = gProg < 0.5 ? 0 : 1;
  const p = sceneIdx === 0 ? clamp(gProg * 2, 0, 1) : clamp((gProg - 0.5) * 2, 0, 1);
  const pop = easeOutBack(clamp(p / 0.2, 0, 1));
  const activeBeat = BEATS[Math.min(BEATS.length - 1, Math.floor(gProg * Math.max(1, BEATS.length)))] || {};
  const cutHeadline = String(activeBeat.headline || (sceneIdx === 0 ? 'FULL THROTTLE HOOK' : 'WIN IN 2 SECONDS!')).toUpperCase().slice(0, 22);
  const cutCaption = String(activeBeat.script || (sceneIdx === 0 ? 'NEVER START SLOW' : 'GRAB ATTENTION INSTANTLY')).toUpperCase().slice(0, 28);

  return (
    <svg
      viewBox="0 0 1080 1920"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      style={{ width: '100%', height: '100%', display: 'block', background: sceneIdx === 0 ? '#FFE600' : '#FF2A85', userSelect: 'none' }}
    >
      <defs>
        <pattern id="halftoneDots" width="36" height="36" patternUnits="userSpaceOnUse">
          <circle cx="18" cy="18" r="6" fill="rgba(13,13,13,0.14)" />
        </pattern>
      </defs>

      {/* Neo-Brutalist Halftone Backdrop + Diagonal Split */}
      <rect width="1080" height="1920" fill={sceneIdx === 0 ? '#FFE600' : '#FF2A85'} />
      <polygon points="0,0 1080,0 1080,680 0,940" fill={sceneIdx === 0 ? '#FF2A85' : '#00E5FF'} stroke="#0D0D0D" strokeWidth="10" />
      <rect width="1080" height="1920" fill="url(#halftoneDots)" />

      {/* Ransom-Note Cutout Headline Stickers */}
      <g transform={\`translate(540 270) rotate(\${sceneIdx === 0 ? -4 : 3}) scale(\${pop})\`}>
        <rect x="-385" y="-65" width="790" height="140" fill="#0D0D0D" transform="translate(14 14)" />
        <rect x="-385" y="-65" width="790" height="140" fill="#FFFFFF" stroke="#0D0D0D" strokeWidth="9" />
        <text x="0" y="25" textAnchor="middle" fill="#0D0D0D" fontFamily="Impact, Archivo Black, sans-serif" fontSize="74" fontWeight="900">
          {cutHeadline}
        </text>
      </g>

      {/* Comic Collage Center Frame with Hard Offset Shadow */}
      <g transform={\`translate(540 1020) rotate(\${sceneIdx === 0 ? 2 : -2}) scale(\${0.92 + 0.08 * pop})\`}>
        <rect x="-420" y="-430" width="840" height="860" rx="24" fill="#0D0D0D" transform="translate(18 18)" />
        <rect x="-420" y="-430" width="840" height="860" rx="24" fill={sceneIdx === 0 ? '#00E5FF' : '#FFE600'} stroke="#0D0D0D" strokeWidth="10" />

        {sceneIdx === 0 ? (
          /* Scene 0: Pop-Art Mustang Street Racer Drifting Out of Frame */
          <g transform={\`translate(\${-140 + p * 280} \${40 + Math.sin(t * 14) * 8}) rotate(-6)\`}>
            {/* Halftone Smoke Clouds */}
            {[0, 1, 2].map((si) => (
              <circle
                key={si}
                cx={-260 - si * 75 - p * 90}
                cy={110 - si * 30}
                r={55 + si * 22}
                fill="#FFFFFF"
                stroke="#0D0D0D"
                strokeWidth="8"
              />
            ))}
            {/* Muscle Car Cutout */}
            <polygon points="-310,95 -240,-55 -40,-95 160,-85 280,10 330,95" fill="#FF2A85" stroke="#0D0D0D" strokeWidth="10" strokeLinejoin="round" />
            <polygon points="-195,-40 -45,-75 125,-70 190,5 -210,5" fill="#FFFFFF" stroke="#0D0D0D" strokeWidth="8" strokeLinejoin="round" />
            <rect x="-330" y="35" width="660" height="85" rx="22" fill="#FFE600" stroke="#0D0D0D" strokeWidth="10" />
            {/* Spinning Thick-Bordered Wheels */}
            {[-185, 195].map((wx, wi) => (
              <g key={wi} transform={\`translate(\${wx} 125) rotate(\${t * 360})\`}>
                <circle r="68" fill="#0D0D0D" />
                <circle r="34" fill="#FFFFFF" stroke="#0D0D0D" strokeWidth="6" />
                <line x1="-34" y1="0" x2="34" y2="0" stroke="#0D0D0D" strokeWidth="8" />
                <line x1="0" y1="-34" x2="0" y2="34" stroke="#0D0D0D" strokeWidth="8" />
              </g>
            ))}
          </g>
        ) : (
          /* Scene 1: Giant Pop-Art Megaphone & Lightning Sticker Explosion */
          <g transform={\`scale(\${1 + Math.sin(t * 10) * 0.05})\`}>
            {/* Radiating Comic Stripes */}
            {Array.from({ length: 12 }).map((_, i) => {
              const a = (i / 12) * 360 + t * 40;
              return (
                <g key={i} transform={\`rotate(\${a})\`}>
                  <polygon points="0,0 -28,-380 28,-380" fill={i % 2 === 0 ? '#FF2A85' : '#FFFFFF'} opacity="0.45" />
                </g>
              );
            })}
            {/* Megaphone Cutout */}
            <g transform="rotate(-14)">
              <polygon points="-240,-35 160,-195 160,195 -240,55" fill="#FF2A85" stroke="#0D0D0D" strokeWidth="10" strokeLinejoin="round" />
              <ellipse cx="160" cy="0" rx="48" ry="195" fill="#FFFFFF" stroke="#0D0D0D" strokeWidth="10" />
              <rect x="-310" y="-45" width="85" height="110" rx="18" fill="#00E5FF" stroke="#0D0D0D" strokeWidth="10" />
              <rect x="-250" y="55" width="58" height="130" rx="14" fill="#0D0D0D" />
            </g>
          </g>
        )}

        {/* Spinning Starburst Sticker Badge */}
        <g transform={\`translate(265 -310) rotate(\${t * 45})\`}>
          <polygon
            points="0,-135 35,-45 130,-55 60,15 105,105 15,65 -45,130 -45,35 -135,10 -55,-45"
            fill="#FFE600"
            stroke="#0D0D0D"
            strokeWidth="8"
          />
          <text x="0" y="12" textAnchor="middle" fill="#0D0D0D" fontFamily="Impact, sans-serif" fontSize="44" fontWeight="900">
            {sceneIdx === 0 ? 'VROOM!' : 'POW!'}
          </text>
        </g>
      </g>

      {/* Bottom Cutout Tape Caption */}
      <g transform="translate(540 1665) rotate(-1.5)">
        <rect x="-360" y="-52" width="720" height="104" fill="#0D0D0D" transform="translate(10 10)" />
        <rect x="-360" y="-52" width="720" height="104" fill="#FFFFFF" stroke="#0D0D0D" strokeWidth="8" />
        <text x="0" y="16" textAnchor="middle" fill="#0D0D0D" fontFamily="Impact, sans-serif" fontSize="48">
          {cutCaption}
        </text>
      </g>
    </svg>
  );
}
`;
}

export function buildAnimeFallbackCode({ serializedBeats = '[]', duration = 6 } = {}) {
  return `import React from 'react';

const BEATS = ${serializedBeats};
const TOTAL_DURATION = ${Number(duration) || 6};

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, TOTAL_DURATION);
  const gProg = clamp(t / TOTAL_DURATION, 0, 1);
  // Scene 0 (0-2s): The Hook / Golden Aura Awakening & Eye Flare
  // Scene 1 (2-4s): Manga Split Panel Build & Rising Blazing Energy
  // Scene 2 (4-6s): Sakuga Diagonal Slash Strike & Chromatic Impact
  const sceneIdx = gProg < 0.34 ? 0 : gProg < 0.68 ? 1 : 2;
  const p =
    sceneIdx === 0
      ? clamp(gProg / 0.34, 0, 1)
      : sceneIdx === 1
      ? clamp((gProg - 0.34) / 0.34, 0, 1)
      : clamp((gProg - 0.68) / 0.32, 0, 1);

  const isImpactFrame = sceneIdx === 2 && p > 0.08 && p < 0.16;
  const shakeX = sceneIdx === 2 ? Math.sin(t * 65) * 14 * (1 - p) : 0;
  const shakeY = sceneIdx === 2 ? Math.cos(t * 58) * 14 * (1 - p) : 0;
  const activeBeat = BEATS[Math.min(BEATS.length - 1, Math.floor(gProg * Math.max(1, BEATS.length)))] || {};
  const animeHeadline = String(activeBeat.headline || (sceneIdx === 0 ? 'AWAKEN' : sceneIdx === 1 ? 'MAX AURA' : 'SAKUGA STRIKE')).toUpperCase().slice(0, 20);

  return (
    <svg
      viewBox="0 0 1080 1920"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
        background: isImpactFrame ? '#FFFFFF' : '#0B0719',
        userSelect: 'none',
      }}
    >
      <rect width="1080" height="1920" fill={isImpactFrame ? '#FFFFFF' : '#0B0719'} />

      {/* Rotating Tapered Anime Speed-Lines */}
      <g transform={\`translate(540 960) rotate(\${t * 18})\`} opacity={isImpactFrame ? 0.9 : 0.45}>
        {Array.from({ length: 36 }).map((_, i) => {
          const angle = (i / 36) * 360;
          const len = 520 + ((i * 37) % 180);
          return (
            <polygon
              key={i}
              points={\`0,\${len} -14,1200 14,1200\`}
              fill={isImpactFrame ? '#0B0719' : i % 3 === 0 ? '#FF2E63' : i % 2 === 0 ? '#08D9D6' : '#FFE600'}
              transform={\`rotate(\${angle})\`}
            />
          );
        })}
      </g>

      <g transform={\`translate(\${shakeX} \${shakeY})\`}>
        {sceneIdx === 0 && (
          /* SCENE 0: AWAKENING SILHOUETTE & BLAZING GOLDEN/CYAN EYE FLARE */
          <g transform={\`translate(540 980) scale(\${1 + p * 0.18})\`}>
            {/* Blazing Aura Rings */}
            <circle r={340 + Math.sin(t * 28) * 25} fill="none" stroke="#FFE600" strokeWidth="10" opacity="0.6" />
            <circle r={260 + Math.cos(t * 34) * 20} fill="none" stroke="#FF2E63" strokeWidth="14" opacity="0.75" />
            {/* Cel-shaded Warrior Silhouette & Crown */}
            <path d="M-240,420 L-160,-80 L-220,-240 L-80,-180 L0,-360 L80,-180 L220,-240 L160,-80 L240,420 Z" fill="#18122B" stroke="#FFE600" strokeWidth="8" />
            {/* Glowing Cyan Eye-Slit Flare */}
            <polygon points="-145,-40 -35,-15 -95,12" fill="#08D9D6" />
            <polygon points="145,-40 35,-15 95,12" fill="#08D9D6" />
            <line x1="-420" y1="-25" x2="420" y2="-25" stroke="#08D9D6" strokeWidth={12 * Math.sin(p * Math.PI)} opacity="0.9" />
          </g>
        )}

        {sceneIdx === 1 && (
          /* SCENE 1: DIAGONAL MANGA SPLIT PANELS & CHARGING AURA */
          <g>
            {/* Upper Manga Panel */}
            <g>
              <polygon points="60,160 1020,80 1020,880 60,1020" fill="#18122B" stroke="#FFFFFF" strokeWidth="8" />
              <circle cx="540" cy="540" r={180 + Math.sin(t * 30) * 18} fill="#FF2E63" opacity="0.35" />
              <path d="M340,780 L460,340 L540,440 L640,310 L740,780 Z" fill="#0B0719" stroke="#08D9D6" strokeWidth="7" />
              <polygon points="460,490 520,505 480,520" fill="#FFE600" />
              <polygon points="620,490 560,505 600,520" fill="#FFE600" />
            </g>
            {/* Lower Manga Panel */}
            <g>
              <polygon points="60,1080 1020,940 1020,1780 60,1840" fill="#140E26" stroke="#FF2E63" strokeWidth="8" />
              {/* Rising Lightning & Golden Gadha / Energy Orb */}
              <circle cx="540" cy="1410" r={120 + p * 95} fill="#FFE600" stroke="#FFFFFF" strokeWidth="10" />
              <circle cx="540" cy="1410" r={65 + p * 45} fill="#FFFFFF" />
            </g>
          </g>
        )}

        {sceneIdx === 2 && (
          /* SCENE 2: SAKUGA DIAGONAL SLASH STRIKE */
          <g>
            {/* Chromatic Offset Silhouettes */}
            <g transform="translate(-14 0)" opacity="0.7">
              <path d="M260,1480 L520,620 L820,1480 Z" fill="#FF2E63" />
            </g>
            <g transform="translate(14 0)" opacity="0.7">
              <path d="M260,1480 L520,620 L820,1480 Z" fill="#08D9D6" />
            </g>
            <path d="M260,1480 L520,620 L820,1480 Z" fill="#0B0719" stroke="#FFFFFF" strokeWidth="8" />

            {/* Giant Diagonal Sakuga Energy Slash */}
            <polygon
              points={\`0,\${1680 - p * 180} 1080,\${240 + p * 180} 1080,\${420 + p * 180} 0,\${1840 - p * 180}\`}
              fill="#08D9D6"
            />
            <polygon
              points={\`0,\${1730 - p * 180} 1080,\${290 + p * 180} 1080,\${360 + p * 180} 0,\${1790 - p * 180}\`}
              fill="#FFFFFF"
            />
          </g>
        )}
      </g>

      {/* Bold Anime Bracket Keyword */}
      <g transform="translate(540 240)">
        <text
          x="0"
          y="0"
          textAnchor="middle"
          fill="#FFE600"
          stroke="#0B0719"
          strokeWidth="14"
          paintOrder="stroke"
          fontFamily="Impact, Archivo Black, sans-serif"
          fontSize="74"
          fontWeight="900"
          letterSpacing="0.06em"
        >
          {\`【 \${animeHeadline} 】\`}
        </text>
      </g>
    </svg>
  );
}
`;
}

export function buildBlackNeonFallbackCode({ serializedBeats = '[]', duration = 6 } = {}) {
  return `import React from 'react';

const BEATS = ${serializedBeats};
const TOTAL_DURATION = ${Number(duration) || 6};

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, TOTAL_DURATION);
  const gProg = clamp(t / TOTAL_DURATION, 0, 1);
  const sceneIdx = gProg < 0.5 ? 0 : 1;
  const p = sceneIdx === 0 ? clamp(gProg * 2, 0, 1) : clamp((gProg - 0.5) * 2, 0, 1);

  return (
    <svg
      viewBox="0 0 1080 1920"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      style={{ width: '100%', height: '100%', display: 'block', background: '#05060B', userSelect: 'none' }}
    >
      <defs>
        <radialGradient id="neonCoreGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(0,240,255,0.42)" />
          <stop offset="55%" stopColor="rgba(168,85,247,0.18)" />
          <stop offset="100%" stopColor="rgba(5,6,11,0)" />
        </radialGradient>
      </defs>

      <rect width="1080" height="1920" fill="#05060B" />
      <circle cx="540" cy="920" r="520" fill="url(#neonCoreGlow)" />

      {/* 3D Perspective Moving Tron Floor Grid */}
      <g opacity="0.55">
        <line x1="0" y1="1340" x2="1080" y2="1340" stroke="#00F0FF" strokeWidth="3" />
        {Array.from({ length: 13 }).map((_, i) => {
          const topX = 540 + (i - 6) * 65;
          const botX = 540 + (i - 6) * 260;
          return <line key={i} x1={topX} y1="1340" x2={botX} y2="1920" stroke="#A855F7" strokeWidth="2" />;
        })}
        {Array.from({ length: 8 }).map((_, i) => {
          const gp = ((i / 8) + (t * 0.45)) % 1;
          const y = 1340 + Math.pow(gp, 1.8) * 580;
          return <line key={i} x1="0" y1={y} x2="1080" y2={y} stroke="#00F0FF" strokeWidth={1 + gp * 2.5} opacity={gp} />;
        })}
      </g>

      {/* Sweeping Laser Scanline */}
      <line x1="0" y1={(t * 420) % 1920} x2="1080" y2={(t * 420) % 1920} stroke="#00F0FF" strokeWidth="3" opacity="0.35" />

      {sceneIdx === 0 ? (
        /* SCENE 0: HOLOGRAPHIC NEURAL AI ROUTER & PULSING SYNAPSE NODES */
        <g transform="translate(540 860)">
          {/* Outer Rotating Cyber Rings */}
          <circle r="360" fill="none" stroke="#00F0FF" strokeWidth="3" strokeDasharray="28 18" transform={\`rotate(\${t * 25})\`} />
          <circle r="290" fill="none" stroke="#A855F7" strokeWidth="4" strokeDasharray="60 30" transform={\`rotate(\${-t * 35})\`} />

          {/* 6 Satellite Agent Nodes + Traveling Data Packets */}
          {Array.from({ length: 6 }).map((_, i) => {
            const ang = (i / 6) * Math.PI * 2 + t * 0.4;
            const nx = Math.cos(ang) * 290;
            const ny = Math.sin(ang) * 290;
            const pkt = (t * 1.8 + i * 0.17) % 1;
            return (
              <g key={i}>
                <line x1="0" y1="0" x2={nx} y2={ny} stroke="#00F0FF" strokeWidth="3" opacity="0.4" />
                <circle cx={nx * pkt} cy={ny * pkt} r="9" fill="#FFFFFF" stroke="#00F0FF" strokeWidth="4" />
                <circle cx={nx} cy={ny} r="36" fill="#0B0F1D" stroke="#00F0FF" strokeWidth="5" />
                <circle cx={nx} cy={ny} r="12" fill="#A855F7" />
              </g>
            );
          })}

          {/* Central Isometric Hologram Cube */}
          <g transform={\`scale(\${1 + Math.sin(t * 6) * 0.05})\`}>
            <polygon points="0,-135 120,-68 120,68 0,135 -120,68 -120,-68" fill="rgba(0,240,255,0.12)" stroke="#00F0FF" strokeWidth="6" />
            <polyline points="-120,-68 0,0 120,-68" fill="none" stroke="#00F0FF" strokeWidth="5" />
            <line x1="0" y1="0" x2="0" y2="135" stroke="#00F0FF" strokeWidth="5" />
            <circle r="28" fill="#FFFFFF" />
          </g>
        </g>
      ) : (
        /* SCENE 1: CYBER EQUALIZER SPECTRUM & TERMINAL MATRIX */
        <g transform="translate(540 860)">
          <rect x="-410" y="-320" width="820" height="620" rx="28" fill="rgba(11,15,29,0.85)" stroke="#00F0FF" strokeWidth="4" />
          {/* 16 Neon Equalizer Bars */}
          {Array.from({ length: 16 }).map((_, i) => {
            const bh = 80 + Math.abs(Math.sin(t * 7 + i * 0.55)) * 340;
            const bx = -352 + i * 45;
            return (
              <rect
                key={i}
                x={bx}
                y={220 - bh}
                width="30"
                height={bh}
                rx="8"
                fill={i % 2 === 0 ? '#00F0FF' : '#A855F7'}
              />
            );
          })}
        </g>
      )}

      {/* Glowing Cyber Headline */}
      <g transform="translate(540 270)">
        <text x="0" y="0" textAnchor="middle" fill="#00F0FF" fontFamily="Space Grotesk, monospace" fontSize="56" fontWeight="800" letterSpacing="0.08em">
          {String((BEATS[Math.min(BEATS.length - 1, Math.floor(gProg * Math.max(1, BEATS.length)))] || {}).headline || (sceneIdx === 0 ? 'NEURAL AGENT CORE' : 'ZERO LATENCY PIPELINE')).toUpperCase().slice(0, 24)}
        </text>
      </g>
    </svg>
  );
}
`;
}

export function buildMinimalFallbackCode({ serializedBeats = '[]', duration = 6 } = {}) {
  return `import React from 'react';

const BEATS = ${serializedBeats};
const TOTAL_DURATION = ${Number(duration) || 6};

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, TOTAL_DURATION);
  const gProg = clamp(t / TOTAL_DURATION, 0, 1);
  const pct = Math.round(clamp(gProg * 1.15, 0, 1) * 99);
  const circ = 2 * Math.PI * 155;

  return (
    <svg
      viewBox="0 0 1080 1920"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      style={{ width: '100%', height: '100%', display: 'block', background: '#F4F5F7', userSelect: 'none' }}
    >
      <rect width="1080" height="1920" fill="#F4F5F7" />

      {/* Swiss International Header */}
      <g transform="translate(90 220)">
        <circle cx="22" cy="-24" r="14" fill="#FF4F00" />
        <text x="54" y="-12" fill="#0F172A" fontFamily="Inter, Helvetica, sans-serif" fontSize="28" fontWeight="700" letterSpacing="0.12em">
          SWISS PRECISION GRID // 01
        </text>
        <text x="0" y="82" fill="#0F172A" fontFamily="Inter, Helvetica, sans-serif" fontSize="64" fontWeight="900" letterSpacing="-0.03em">
          {String((BEATS[Math.min(BEATS.length - 1, Math.floor(gProg * Math.max(1, BEATS.length)))] || {}).headline || 'Less, But Better.').slice(0, 24)}
        </text>
      </g>

      {/* Bento Card 1: Orbital Precision Gauge */}
      <g transform="translate(90 410)">
        <rect width="430" height="560" rx="36" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="3" />
        <text x="44" y="68" fill="#64748B" fontFamily="Inter, sans-serif" fontSize="24" fontWeight="700">
          ORBITAL ALIGNMENT
        </text>
        <g transform="translate(215 310)">
          <circle r="155" fill="none" stroke="#F1F5F9" strokeWidth="26" />
          <circle
            r="155"
            fill="none"
            stroke="#2563EB"
            strokeWidth="26"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - pct / 100)}
            transform="rotate(-90)"
          />
          <text x="0" y="22" textAnchor="middle" fill="#0F172A" fontFamily="Inter, sans-serif" fontSize="68" fontWeight="900">
            {\`\${pct}%\`}
          </text>
        </g>
      </g>

      {/* Bento Card 2: Dieter Rams Braun Chronograph Dial */}
      <g transform="translate(560 410)">
        <rect width="430" height="560" rx="36" fill="#0F172A" />
        <text x="44" y="68" fill="#94A3B8" fontFamily="Inter, sans-serif" fontSize="24" fontWeight="700">
          CHRONOGRAPH
        </text>
        <g transform="translate(215 310)">
          <circle r="155" fill="none" stroke="#334155" strokeWidth="4" />
          {Array.from({ length: 12 }).map((_, i) => (
            <line
              key={i}
              x1="0"
              y1="-132"
              x2="0"
              y2="-150"
              stroke="#94A3B8"
              strokeWidth="4"
              transform={\`rotate(\${i * 30})\`}
            />
          ))}
          <line x1="0" y1="25" x2="0" y2="-125" stroke="#FF4F00" strokeWidth="7" strokeLinecap="round" transform={\`rotate(\${t * 60})\`} />
          <circle r="12" fill="#FFFFFF" />
        </g>
      </g>

      {/* Bento Card 3: Wide Harmonic Telemetry Wave & Stage Progress */}
      <g transform="translate(90 1010)">
        <rect width="900" height="640" rx="36" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="3" />
        <text x="52" y="76" fill="#64748B" fontFamily="Inter, sans-serif" fontSize="24" fontWeight="700">
          SIGNAL CLARITY & HIERARCHY
        </text>

        {[
          { label: '01  Visual Grid Alignment', w: 780, col: '#2563EB' },
          { label: '02  Typographic Contrast', w: 690, col: '#0F172A' },
          { label: '03  Zero Noise Motion', w: 740, col: '#FF4F00' },
        ].map((row, idx) => {
          const rp = clamp((gProg - idx * 0.15) / 0.55, 0, 1);
          const ry = 150 + idx * 145;
          return (
            <g key={idx} transform={\`translate(52 \${ry})\`}>
              <text x="0" y="0" fill="#0F172A" fontFamily="Inter, sans-serif" fontSize="30" fontWeight="700">
                {row.label}
              </text>
              <rect x="0" y="24" width="796" height="32" rx="16" fill="#F1F5F9" />
              <rect x="0" y="24" width={Math.max(24, row.w * rp)} height="32" rx="16" fill={row.col} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
`;
}

export function buildGlassFallbackCode({ serializedBeats = '[]', duration = 6 } = {}) {
  return `import React from 'react';

const BEATS = ${serializedBeats};
const TOTAL_DURATION = ${Number(duration) || 6};

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, TOTAL_DURATION);
  const gProg = clamp(t / TOTAL_DURATION, 0, 1);

  return (
    <svg
      viewBox="0 0 1080 1920"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      style={{ width: '100%', height: '100%', display: 'block', background: '#070B19', userSelect: 'none' }}
    >
      <defs>
        <radialGradient id="auroraCyan" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="auroraRose" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F472B6" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#F472B6" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="auroraIndigo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#818CF8" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#818CF8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="glassSurface" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="rgba(255,255,255,0.24)" />
          <stop offset="50%" stopColor="rgba(255,255,255,0.08)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.16)" />
        </linearGradient>
        <linearGradient id="glassBorder" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(255,255,255,0.65)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.12)" />
        </linearGradient>
      </defs>

      <rect width="1080" height="1920" fill="#070B19" />

      {/* Orbiting Aurora Mesh Blobs */}
      <circle cx={320 + Math.sin(t * 1.1) * 180} cy={520 + Math.cos(t * 0.9) * 140} r="460" fill="url(#auroraCyan)" />
      <circle cx={760 + Math.cos(t * 1.0) * 170} cy={1180 + Math.sin(t * 1.2) * 150} r="480" fill="url(#auroraRose)" />
      <circle cx={540 + Math.sin(t * 0.8) * 140} cy={880 + Math.cos(t * 1.3) * 120} r="440" fill="url(#auroraIndigo)" />

      {/* Back Floating Spatial Glass Card */}
      <g transform={\`translate(\${540 + Math.sin(t * 1.4) * 35} \${440 + Math.cos(t * 1.2) * 20})\`}>
        <rect x="-360" y="-110" width="720" height="220" rx="44" fill="url(#glassSurface)" stroke="url(#glassBorder)" strokeWidth="3" />
        <text x="0" y="-12" textAnchor="middle" fill="#E0F2FE" fontFamily="Inter, sans-serif" fontSize="26" fontWeight="600" letterSpacing="0.14em">
          SPATIAL GLASS ARCHITECTURE
        </text>
        <text x="0" y="48" textAnchor="middle" fill="#FFFFFF" fontFamily="Space Grotesk, sans-serif" fontSize="46" fontWeight="700">
          {String((BEATS[Math.min(BEATS.length - 1, Math.floor(gProg * Math.max(1, BEATS.length)))] || {}).headline || (gProg < 0.5 ? 'Sacred Pyramid Geometry' : 'Luminous Starlight Depth')).slice(0, 26)}
        </text>
      </g>

      {/* Main VisionOS Frosted Glass Window with 3D Holographic Pyramid */}
      <g transform={\`translate(540 \${1040 + Math.sin(t * 1.8) * 18})\`}>
        <rect x="-420" y="-420" width="840" height="840" rx="56" fill="url(#glassSurface)" stroke="url(#glassBorder)" strokeWidth="3.5" />

        {/* Refracting Concentric Glass Rings */}
        <circle r={280 + Math.sin(t * 2) * 12} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2.5" />
        <circle r={210 - Math.sin(t * 2) * 10} fill="none" stroke="rgba(56,189,248,0.4)" strokeWidth="3" strokeDasharray="16 14" transform={\`rotate(\${t * 20})\`} />

        {/* Rotating 3D Crystal Pyramid inside Glass Sphere */}
        {(() => {
          const rot = Math.sin(t * 1.5) * 45;
          return (
            <g transform="translate(0 40)">
              <polygon
                points={\`0,-240 \${-220 + rot},140 \${20 + rot * 0.6},200\`}
                fill="rgba(56,189,248,0.38)"
                stroke="#E0F2FE"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <polygon
                points={\`0,-240 \${20 + rot * 0.6},200 \${220 + rot * 0.3},130\`}
                fill="rgba(244,114,182,0.34)"
                stroke="#FCE7F3"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <circle cx="0" cy="-240" r="14" fill="#FFFFFF" />
            </g>
          );
        })()}
      </g>

      {/* Bottom VisionOS Floating Glass Control Pill */}
      <g transform="translate(540 1620)">
        <rect x="-220" y="-28" width="440" height="56" rx="28" fill="rgba(255,255,255,0.22)" stroke="rgba(255,255,255,0.5)" strokeWidth="2" />
        <circle cx={-140 + gProg * 280} cy="0" r="16" fill="#FFFFFF" />
      </g>
    </svg>
  );
}
`;
}

export function buildImageStoryFallbackCode({ serializedBeats = '[]', duration = 6 } = {}) {
  return `import React from 'react';

const BEATS = ${serializedBeats};
const TOTAL_DURATION = ${Number(duration) || 6};

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, TOTAL_DURATION);
  const gProg = clamp(t / TOTAL_DURATION, 0, 1);
  // Scene 0 (0-3s): Explorer Crossing Glowing Canyon Bridge at Golden Hour
  // Scene 1 (3-6s): Starlit Celestial Sanctuary Above Floating Clouds
  const sceneIdx = gProg < 0.5 ? 0 : 1;
  const p = sceneIdx === 0 ? clamp(gProg * 2, 0, 1) : clamp((gProg - 0.5) * 2, 0, 1);

  // 2.5D Ken Burns Camera Zoom & Parallax
  const bgScale = 1 + p * 0.08;
  const midShift = (0.5 - p) * 45;
  const fgShift = (0.5 - p) * 110;

  return (
    <svg
      viewBox="0 0 1080 1920"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      style={{ width: '100%', height: '100%', display: 'block', background: '#120E24', userSelect: 'none' }}
    >
      <defs>
        <linearGradient id="storySky0" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="45%" stopColor="#9D174D" />
          <stop offset="80%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#FDE047" />
        </linearGradient>
        <linearGradient id="storySky1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#090D16" />
          <stop offset="55%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
      </defs>

      {/* LAYER 0: Painterly Sky & Sun/Moon with Ken Burns Zoom */}
      <g transform={\`translate(540 960) scale(\${bgScale}) translate(-540 -960)\`}>
        <rect width="1080" height="1920" fill={sceneIdx === 0 ? 'url(#storySky0)' : 'url(#storySky1)'} />
        <circle cx={sceneIdx === 0 ? 540 : 720} cy={sceneIdx === 0 ? 780 : 480} r={sceneIdx === 0 ? 220 : 150} fill="#FEF08A" opacity="0.88" />
        <circle cx={sceneIdx === 0 ? 540 : 720} cy={sceneIdx === 0 ? 780 : 480} r="340" fill="#F59E0B" opacity="0.22" />
      </g>

      {/* LAYER 1: Midground Illustrated Canyon / Sanctuary (2.5D Parallax) */}
      <g transform={\`translate(\${midShift} 0)\`}>
        {sceneIdx === 0 ? (
          <g>
            {/* Glowing Canyon Arches & Waterfall */}
            <path d="M-120,1450 L140,680 L390,980 L680,620 L920,940 L1200,660 L1200,1920 L-120,1920 Z" fill="#4C1D95" opacity="0.7" />
            <path d="M-120,1520 L240,880 L480,1180 L840,820 L1200,1120 L1200,1920 L-120,1920 Z" fill="#311042" />
            {/* Suspension Bridge & Explorer Carrying Glowing Lantern */}
            <path d="M120,1220 Q540,1340 960,1190" fill="none" stroke="#FDE047" strokeWidth="6" />
            <g transform={\`translate(\${380 + p * 260} \${1255 - p * 18})\`}>
              <path d="M-28,65 L0,-35 L28,65 Z" fill="#0F172A" />
              <circle cx="0" cy="-58" r="22" fill="#0F172A" />
              <path d="M-18,-25 L-65,30 L-12,25 Z" fill="#E11D48" />
              {/* Glowing Lantern */}
              <circle cx="48" cy="-10" r="36" fill="#FDE047" opacity="0.35" />
              <circle cx="48" cy="-10" r="14" fill="#FFFFFF" />
            </g>
          </g>
        ) : (
          <g>
            {/* Starlit Desert Arches & Caravan */}
            <path d="M-120,1380 Q280,1120 640,1320 T1220,1240 L1220,1920 L-120,1920 Z" fill="#1E1B4B" />
            <path d="M180,1380 C180,920 880,920 880,1380 L720,1380 C720,1080 340,1080 340,1380 Z" fill="#312E81" />
            {/* Glowing Floating Sky Lanterns */}
            {Array.from({ length: 14 }).map((_, i) => {
              const lx = 140 + ((i * 173) % 820);
              const ly = 1350 - ((i * 137 + p * 320) % 980);
              return (
                <g key={i} transform={\`translate(\${lx} \${ly})\`}>
                  <circle r="28" fill="#F59E0B" opacity="0.3" />
                  <rect x="-10" y="-14" width="20" height="28" rx="6" fill="#FEF08A" />
                </g>
              );
            })}
          </g>
        )}
      </g>

      {/* LAYER 2: Foreground Silhouette Frame & Drifting Fireflies (Fastest Parallax) */}
      <g transform={\`translate(\${fgShift} 0)\`}>
        <path d="M-160,1640 Q320,1520 680,1640 T1260,1580 L1260,1920 L-160,1920 Z" fill="#090614" />
        {Array.from({ length: 18 }).map((_, i) => {
          const fx = (i * 197 + t * 65) % 1080;
          const fy = 420 + ((i * 113) % 1100) + Math.sin(t * 3 + i) * 24;
          return <circle key={i} cx={fx} cy={fy} r={4 + (i % 3) * 2} fill="#FEF08A" opacity={0.45 + 0.5 * Math.abs(Math.sin(t * 4 + i))} />;
        })}
      </g>

      {/* Storybook Caption Banner */}
      <g transform="translate(540 1720)">
        <rect x="-410" y="-56" width="820" height="108" rx="28" fill="rgba(15,12,32,0.82)" stroke="rgba(253,224,71,0.4)" strokeWidth="3" />
        <text x="0" y="14" textAnchor="middle" fill="#FEF08A" fontFamily="Georgia, serif" fontSize="40" fontWeight="700">
          {String((BEATS[Math.min(BEATS.length - 1, Math.floor(gProg * Math.max(1, BEATS.length)))] || {}).headline || (sceneIdx === 0 ? 'Across the Golden Canyon' : 'Into the Starlit Sanctuary')).slice(0, 28)}
        </text>
      </g>
    </svg>
  );
}
`;
}

