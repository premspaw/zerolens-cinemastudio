// ─────────────────────────────────────────────────────────────────────────────
// CHALKBOARD EXPLAINER (3Blue1Brown Math & Concept Diagrams) — deterministic Spark TSX.
// ─────────────────────────────────────────────────────────────────────────────

export function buildChalkboardFallbackCode({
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
  const resolvedTopic = String(topic || storyboard?.title || 'How Gradient Descent Finds the Minimum').trim();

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
    headline: 'THE CURVE OF OPTIMIZATION',
    script: 'Follow the negative slope step by step to reach the exact minimum.',
  };

  const beatDur = Math.max(0.4, (beat.end || TOTAL_DURATION) - (beat.start || 0));
  const localT = Math.max(0, t - (beat.start || 0));
  const p = clamp(localT / beatDur, 0, 1);
  const enter = easeOutCubic(clamp(localT / 0.4, 0, 1));
  const sceneMode = activeIdx % 3;

  const fontSerif = "'Playfair Display', Georgia, serif";
  const fontMono = "'JetBrains Mono', monospace";
  const fontSans = "'Inter', system-ui, sans-serif";

  // Parabola helper y = a*(x-540)^2 + 1140
  const curveDraw = easeOutCubic(clamp(p / 0.75, 0, 1));
  const ptX = 220 + (sceneMode === 1 ? easeOutCubic(p) * 320 : 120 + p * 200);
  const dx = ptX - 540;
  const ptY = 1140 - (dx * dx) / 290;
  const slope = -(2 * dx) / 290;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: '#10151C',
        color: '#F3F4F6',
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
          <radialGradient id="slateBg" cx="50%" cy="45%" r="65%">
            <stop offset="0%" stopColor="#19222D" />
            <stop offset="100%" stopColor="#0C1015" />
          </radialGradient>
          <pattern id="chalkGrid" width="54" height="54" patternUnits="userSpaceOnUse">
            <path d="M 54 0 L 0 0 0 54" fill="none" stroke="rgba(255,255,255,0.055)" strokeWidth="1.2" />
          </pattern>
        </defs>

        <rect width="1080" height="1920" fill="url(#slateBg)" />
        <rect width="1080" height="1920" fill="url(#chalkGrid)" />

        {/* Chalk Title Header + Animated Gold Underline */}
        <g opacity={enter}>
          <text x="88" y="176" fill="#58C4DD" fontFamily={fontMono} fontSize="24" fontWeight="700" letterSpacing="2.5">
            VISUAL PROOF · STEP 0{activeIdx + 1}
          </text>
          <foreignObject x="88" y="198" width="904" height="160">
            <div style={{ fontFamily: fontSerif, fontSize: '56px', fontWeight: 700, color: '#F3F4F6', lineHeight: 1.15 }}>
              {beat.headline || TOPIC_TEXT.slice(0, 34)}
            </div>
          </foreignObject>
          <line
            x1="88"
            y1="358"
            x2={88 + 420 * enter}
            y2="358"
            stroke="#F7D046"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>

        {/* Coordinate Plane + Live Curve & Tangent Vector */}
        {(sceneMode === 0 || sceneMode === 1) && (
          <g>
            {/* X & Y Chalk Axes */}
            <line x1="120" y1="1220" x2="960" y2="1220" stroke="#F3F4F6" strokeWidth="3.5" />
            <line x1="540" y1="540" x2="540" y2="1280" stroke="#F3F4F6" strokeWidth="3.5" />
            <polygon points="968,1220 946,1208 946,1232" fill="#F3F4F6" />
            <polygon points="540,530 528,552 552,552" fill="#F3F4F6" />
            <text x="936" y="1264" fill="#9CA3AF" fontFamily={fontSerif} fontStyle="italic" fontSize="34">x</text>
            <text x="562" y="566" fill="#9CA3AF" fontFamily={fontSerif} fontStyle="italic" fontSize="34">f(x)</text>

            {/* Drawn Parabolic Loss Curve */}
            <path
              d="M 180 693 Q 540 1587 900 693"
              fill="none"
              stroke="#58C4DD"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray="1300"
              strokeDashoffset={1300 * (1 - curveDraw)}
            />

            {/* Moving Point + Tangent Line + Axis Projections */}
            <g opacity={clamp((p - 0.12) / 0.3, 0, 1)}>
              <line x1={ptX} y1={ptY} x2={ptX} y2="1220" stroke="#F7D046" strokeWidth="2.2" strokeDasharray="8 8" />
              <line x1={ptX} y1={ptY} x2="540" y2={ptY} stroke="#83C167" strokeWidth="2.2" strokeDasharray="8 8" />
              <line
                x1={ptX - 110}
                y1={ptY - slope * 110}
                x2={ptX + 110}
                y2={ptY + slope * 110}
                stroke="#FC6255"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <circle cx={ptX} cy={ptY} r="13" fill="#F7D046" stroke="#10151C" strokeWidth="3" />
              <text x={ptX + 22} y={ptY - 22} fill="#F7D046" fontFamily={fontMono} fontSize="24" fontWeight="700">
                df/dx = {(-slope).toFixed(2)}
              </text>
            </g>
          </g>
        )}

        {/* SCENE 2: Boxed Chalk Theorem Payoff */}
        {sceneMode === 2 && (
          <g opacity={enter}>
            <rect
              x="104"
              y="580"
              width="872"
              height="440"
              rx="18"
              fill="rgba(88, 196, 221, 0.08)"
              stroke="#58C4DD"
              strokeWidth="4"
              strokeDasharray="16 8"
            />
            <text x="540" y="690" textAnchor="middle" fill="#83C167" fontFamily={fontMono} fontSize="28" fontWeight="700" letterSpacing="2">
              CONVERGENCE RULE
            </text>
            <text x="540" y="830" textAnchor="middle" fill="#F7D046" fontFamily={fontSerif} fontStyle="italic" fontSize="82" fontWeight="700">
              xₙ₊₁ = xₙ − η · ∇f(xₙ)
            </text>
            <text x="540" y="934" textAnchor="middle" fill="#D1D5DB" fontFamily={fontMono} fontSize="26">
              SMALL STEPS → EXACT GLOBAL MINIMUM
            </text>
          </g>
        )}

        {/* Bottom Chalk Narration Explanation */}
        <rect x="88" y="1430" width="904" height="310" rx="20" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.16)" strokeWidth="2" />
        <foreignObject x="128" y="1484" width="824" height="210">
          <div style={{ fontFamily: fontSans, fontSize: '36px', fontWeight: 500, color: '#F3F4F6', lineHeight: 1.42 }}>
            {beat.script || 'By following the tangent slope downward, the algorithm converges cleanly to the minimum.'}
          </div>
        </foreignObject>
      </svg>
    </div>
  );
}
`;
}

