// ─────────────────────────────────────────────────────────────────────────────
// KURZGESAGT SCIENCE (Flat-Vector Cosmic & Science Explainer) — deterministic Spark TSX.
// ─────────────────────────────────────────────────────────────────────────────

export function buildKurzgesagtFallbackCode({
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
  const resolvedTopic = String(topic || storyboard?.title || 'How Black Holes Bend Time').trim();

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

function hash(i: number) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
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
    headline: 'THE COSMIC ENGINE',
    script: 'Every star is a fusion reactor forging the atoms inside you.',
  };

  const beatDur = Math.max(0.4, (beat.end || TOTAL_DURATION) - (beat.start || 0));
  const localT = Math.max(0, t - (beat.start || 0));
  const p = clamp(localT / beatDur, 0, 1);
  const enter = easeOutCubic(clamp(localT / 0.4, 0, 1));
  const sceneMode = activeIdx % 3;

  const fontDisplay = "'Plus Jakarta Sans', 'Montserrat', system-ui, sans-serif";

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: '#0B1026',
        color: '#FFFFFF',
        fontFamily: fontDisplay,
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
          <linearGradient id="kurzSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#090D22" />
            <stop offset="55%" stopColor="#161E45" />
            <stop offset="100%" stopColor="#211C4A" />
          </linearGradient>
          <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFD166" stopOpacity="0.95" />
            <stop offset="45%" stopColor="#FF5E7E" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Deep Cosmic Canvas + Deterministic Starfield */}
        <rect width="1080" height="1920" fill="url(#kurzSky)" />
        {Array.from({ length: 34 }).map((_, i) => {
          const sx = hash(i * 3 + 1) * 1080;
          const sy = hash(i * 3 + 2) * 1820;
          const r = 1.8 + hash(i * 3 + 3) * 3.2;
          const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + i));
          return <circle key={i} cx={sx} cy={sy} r={r} fill={i % 4 === 0 ? '#00E5FF' : '#FFF8DC'} opacity={tw} />;
        })}

        {/* SCENE 0: Orbital Planetary System */}
        {sceneMode === 0 && (() => {
          const a1 = t * 1.3;
          const a2 = -t * 0.85 + 1.8;
          const a3 = t * 0.55 + 3.4;
          return (
            <g>
              <circle cx="540" cy="860" r="390" fill="url(#sunGlow)" />
              <ellipse cx="540" cy="860" rx="220" ry="96" fill="none" stroke="#00E5FF" strokeWidth="3" strokeDasharray="10 10" opacity="0.65" />
              <ellipse cx="540" cy="860" rx="340" ry="156" fill="none" stroke="#FFD166" strokeWidth="3" opacity="0.45" />
              <ellipse cx="540" cy="860" rx="440" ry="220" fill="none" stroke="#FF5E7E" strokeWidth="2.5" strokeDasharray="14 10" opacity="0.5" />

              {/* Central Flat-Vector Star with Crescent Shading */}
              <circle cx="540" cy="860" r="118" fill="#FFD166" />
              <path d="M 540 742 A 118 118 0 0 1 540 978 A 88 118 0 0 0 540 742 Z" fill="#F59E0B" />
              <circle cx="496" cy="816" r="22" fill="#FFFBEB" opacity="0.65" />

              {/* Orbiting Planets */}
              <g transform={\`translate(\${540 + Math.cos(a1) * 220}, \${860 + Math.sin(a1) * 96})\`}>
                <circle r="34" fill="#00E5FF" />
                <path d="M 0 -34 A 34 34 0 0 1 0 34 A 22 34 0 0 0 0 -34 Z" fill="#0284C7" />
              </g>
              <g transform={\`translate(\${540 + Math.cos(a2) * 340}, \${860 + Math.sin(a2) * 156})\`}>
                <circle r="46" fill="#FF5E7E" />
                <path d="M 0 -46 A 46 46 0 0 1 0 46 A 30 46 0 0 0 0 -46 Z" fill="#BE123C" />
              </g>
              <g transform={\`translate(\${540 + Math.cos(a3) * 440}, \${860 + Math.sin(a3) * 220})\`}>
                <circle r="28" fill="#2EE59D" />
              </g>
            </g>
          );
        })()}

        {/* SCENE 1: Geometric Cosmic Bird Mascot + Scale Comparison */}
        {sceneMode === 1 && (() => {
          const bob = Math.sin(t * 5) * 14;
          const wing = Math.sin(t * 8) * 12;
          return (
            <g>
              <circle cx="540" cy="860" r={320 + p * 40} fill="url(#sunGlow)" opacity="0.65" />
              {/* Concentric Scale Rings */}
              {[1, 2, 3].map((k) => (
                <circle
                  key={k}
                  cx="540"
                  cy="860"
                  r={130 * k + (p * 30)}
                  fill="none"
                  stroke={k === 1 ? '#00E5FF' : k === 2 ? '#FFD166' : '#FF5E7E'}
                  strokeWidth="4"
                  opacity={0.45}
                />
              ))}
              {/* Friendly Flat-Vector Science Bird */}
              <g transform={\`translate(540, \${860 + bob})\`}>
                <ellipse cx="0" cy="40" rx="110" ry="126" fill="#00E5FF" />
                <path d="M 0 -86 A 110 126 0 0 1 0 166 A 76 126 0 0 0 0 -86 Z" fill="#0EA5E9" />
                <ellipse cx="0" cy="70" rx="68" ry="82" fill="#E0F2FE" />
                <ellipse cx="-116" cy={30 + wing} rx="34" ry="74" fill="#0284C7" transform="rotate(18 -116 30)" />
                <ellipse cx="116" cy={30 - wing} rx="34" ry="74" fill="#0284C7" transform="rotate(-18 116 30)" />
                <circle cx="-38" cy="-32" r="22" fill="#FFFFFF" />
                <circle cx="38" cy="-32" r="22" fill="#FFFFFF" />
                <circle cx="-34" cy="-32" r="10" fill="#0B1026" />
                <circle cx="42" cy="-32" r="10" fill="#0B1026" />
                <polygon points="0,-16 -24,14 24,14" fill="#FFD166" />
              </g>
            </g>
          );
        })()}

        {/* SCENE 2: Expanding Supernova / Energy Wave Payoff */}
        {sceneMode === 2 && (() => {
          const wave = easeOutCubic(p);
          return (
            <g>
              {[0, 1, 2, 3].map((k) => {
                const rad = 120 + ((wave * 420 + k * 115) % 480);
                return (
                  <circle
                    key={k}
                    cx="540"
                    cy="860"
                    r={rad}
                    fill="none"
                    stroke={k % 2 === 0 ? '#FFD166' : '#00E5FF'}
                    strokeWidth="6"
                    opacity={clamp(1 - rad / 500, 0.08, 0.85)}
                  />
                );
              })}
              <circle cx="540" cy="860" r={104 + wave * 28} fill="#FF5E7E" />
              <circle cx="540" cy="860" r={66 + wave * 16} fill="#FFD166" />
              <circle cx="540" cy="860" r={34} fill="#FFFFFF" />
            </g>
          );
        })()}

        {/* Bold Kurzgesagt Top Display Header */}
        <g opacity={enter} transform={\`translate(0, \${(1 - enter) * 24})\`}>
          <rect x="86" y="136" width="908" height="156" rx="28" fill="rgba(11,16,38,0.72)" stroke="#00E5FF" strokeWidth="3" />
          <foreignObject x="114" y="160" width="852" height="114">
            <div style={{ textAlign: 'center', fontSize: '50px', fontWeight: 900, color: '#FFD166', letterSpacing: '0.02em', lineHeight: 1.12, textTransform: 'uppercase' }}>
              {beat.headline || TOPIC_TEXT.slice(0, 32)}
            </div>
          </foreignObject>
        </g>

        {/* Bottom Clean Science Subtitle Card */}
        <g opacity={enter}>
          <rect x="86" y="1470" width="908" height="270" rx="32" fill="rgba(15, 23, 56, 0.88)" stroke="rgba(255,209,102,0.55)" strokeWidth="3" />
          <foreignObject x="124" y="1518" width="832" height="184">
            <div style={{ textAlign: 'center', fontSize: '36px', fontWeight: 700, color: '#FFFFFF', lineHeight: 1.38 }}>
              {beat.script || 'Every atom in your body was forged in the heart of an ancient star.'}
            </div>
          </foreignObject>
        </g>
      </svg>
    </div>
  );
}
`;
}

