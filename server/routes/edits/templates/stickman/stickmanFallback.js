// ─────────────────────────────────────────────────────────────────────────────
// STICKMAN (DEMIC Minimalist 2D Stick-Figure) — deterministic Spark TSX engine.
// Follows every DEMIC visual invariant:
// - Warm parchment paper gradient (#E4DFD3 -> #C8C1B2) + subtle diagonal grain
// - Ground horizon line at 71% height (#161614) + minimalist W-shaped grass tufts
// - 4-color ink discipline (#161614, #FFFFFF, #D93829, earthy props #C86D44/#6E9942)
// - Articulated 2-segment stick-figure rigs with calm/angry/sad expressions
// - Supports both Split-Screen Comparison (Archetype B) & Rewind Growth (Archetype A)
// ─────────────────────────────────────────────────────────────────────────────

export function buildStickmanFallbackCode({
  serializedBeats = '[]',
  beats = null,
  storyboard = null,
  duration = 15,
  topic = '',
} = {}) {
  const safeBeatsJson =
    Array.isArray(beats) && beats.length > 0
      ? JSON.stringify(beats, null, 2)
      : serializedBeats;
  const resolvedTopic = String(topic || storyboard?.title || 'Action Beats Perfection').trim();

  return `import React from 'react';

const BEATS = ${safeBeatsJson};
const TOTAL_DURATION = ${Number(duration) || 15};
const TOPIC_HINT = ${JSON.stringify(resolvedTopic)};

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(x: number) {
  const p = clamp(x, 0, 1);
  return 1 - Math.pow(1 - p, 3);
}

function easeOutBack(x: number) {
  const p = clamp(x, 0, 1) - 1;
  const c1 = 1.70158;
  return 1 + (c1 + 1) * p * p * p + c1 * p * p;
}

function StickFigure({
  x,
  groundY,
  facing = 1,
  lean = 0,
  headTilt = 0,
  mood = 'calm',
  isFemale = false,
  kneel = 0,
  armLAng = -0.5,
  armRAng = 0.5,
  bendL = 0.35,
  bendR = 0.35,
  bob = 0,
}: {
  x: number;
  groundY: number;
  facing?: number;
  lean?: number;
  headTilt?: number;
  mood?: 'calm' | 'angry' | 'sad' | 'happy';
  isFemale?: boolean;
  kneel?: number;
  armLAng?: number;
  armRAng?: number;
  bendL?: number;
  bendR?: number;
  bob?: number;
}) {
  const hipY = groundY - 82 + kneel * 32 + bob;
  const shoulderX = x + Math.sin(lean) * 78;
  const shoulderY = hipY - Math.cos(lean) * 78;
  const headX = shoulderX + Math.sin(headTilt) * 32;
  const headY = shoulderY - Math.cos(headTilt) * 32;

  const uLen = 36;
  const fLen = 34;
  const lElbX = shoulderX + Math.cos(armLAng) * uLen;
  const lElbY = shoulderY + 8 + Math.sin(armLAng) * uLen;
  const lHandX = lElbX + Math.cos(armLAng + bendL) * fLen;
  const lHandY = lElbY + Math.sin(armLAng + bendL) * fLen;

  const rElbX = shoulderX + Math.cos(armRAng) * uLen;
  const rElbY = shoulderY + 8 + Math.sin(armRAng) * uLen;
  const rHandX = rElbX + Math.cos(armRAng + bendR) * fLen;
  const rHandY = rElbY + Math.sin(armRAng + bendR) * fLen;

  const eyeX = headX + facing * 10;
  const eyeY = headY - 3;

  return (
    <g stroke="#161614" strokeLinecap="round" strokeLinejoin="round">
      {/* Legs */}
      {kneel > 0.25 ? (
        <path
          d={\`M \${x},\${hipY} L \${x + facing * 22},\${groundY} L \${x - facing * 24},\${groundY}\`}
          fill="none"
          strokeWidth="5.5"
        />
      ) : (
        <g fill="none" strokeWidth="5.5">
          <line x1={x} y1={hipY} x2={x - 13} y2={groundY} />
          <line x1={x} y1={hipY} x2={x + 13} y2={groundY} />
        </g>
      )}

      {/* Torso */}
      <line x1={x} y1={hipY} x2={shoulderX} y2={shoulderY} strokeWidth="6" />

      {/* Optional Female Red Dress */}
      {isFemale && (
        <polygon
          points={\`\${shoulderX - 9},\${shoulderY + 24} \${shoulderX + 9},\${shoulderY + 24} \${x + 22},\${hipY + 14} \${x - 22},\${hipY + 14}\`}
          fill="#D93829"
          stroke="#161614"
          strokeWidth="3.2"
        />
      )}

      {/* Articulated Arms */}
      <polyline points={\`\${shoulderX},\${shoulderY + 8} \${lElbX},\${lElbY} \${lHandX},\${lHandY}\`} fill="none" strokeWidth="5" />
      <polyline points={\`\${shoulderX},\${shoulderY + 8} \${rElbX},\${rElbY} \${rHandX},\${rHandY}\`} fill="none" strokeWidth="5" />

      {/* Female Flowing Hair */}
      {isFemale && (
        <g fill="#161614" stroke="none">
          <circle cx={headX - facing * 4} cy={headY} r="29" />
          <path d={\`M \${headX - facing * 28},\${headY} Q \${headX - facing * 40},\${headY + 42} \${headX - facing * 20},\${headY + 64} Q \${headX - facing * 6},\${headY + 44} \${headX - facing * 8},\${headY + 12} Z\`} />
        </g>
      )}

      {/* Head */}
      <circle cx={headX} cy={headY} r="25" fill="#FFFFFF" stroke="#161614" strokeWidth="4" />

      {/* Eye */}
      <circle cx={eyeX} cy={eyeY} r="2.8" fill="#161614" stroke="none" />

      {/* Expression */}
      {mood === 'angry' ? (
        <g>
          <line x1={eyeX - facing * 7} y1={eyeY - 9} x2={eyeX + facing * 6} y2={eyeY - 4} strokeWidth="2.8" />
          <ellipse cx={headX + facing * 13} cy={headY + 9} rx="5" ry="6" fill="#161614" stroke="none" />
        </g>
      ) : mood === 'sad' ? (
        <path
          d={\`M \${headX + facing * 6},\${headY + 14} Q \${headX + facing * 12},\${headY + 8} \${headX + facing * 18},\${headY + 14}\`}
          fill="none"
          strokeWidth="2.6"
        />
      ) : (
        <path
          d={\`M \${headX + facing * 5},\${headY + 8} Q \${headX + facing * 12},\${headY + 15} \${headX + facing * 19},\${headY + 8}\`}
          fill="none"
          strokeWidth="2.6"
        />
      )}
    </g>
  );
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, TOTAL_DURATION);
  const activeIdx = Math.max(
    0,
    BEATS.findIndex((b: any, i: number) => t >= b.start && (t < b.end || i === BEATS.length - 1))
  );
  const beat = BEATS[activeIdx] || BEATS[0] || {
    id: 1,
    start: 0,
    end: TOTAL_DURATION,
    headline: 'PERFECTION vs ACTION',
    script: 'Starting small beats waiting for perfect.',
    label: 'SCENE 01',
  };

  const globalP = clamp(t / Math.max(1, TOTAL_DURATION), 0, 1);
  const beatStart = Number(beat.start) || 0;
  const beatDur = Math.max(0.5, (Number(beat.end) || TOTAL_DURATION) - beatStart);
  const localT = Math.max(0, t - beatStart);
  const localP = clamp(localT / beatDur, 0, 1);
  const enter = easeOutBack(clamp(localT / 0.42, 0, 1));

  const combinedText = (TOPIC_HINT + ' ' + BEATS.map((b: any) => (b.headline || '') + ' ' + (b.script || '')).join(' ')).toLowerCase();
  const isComparisonMode = /vs\\b|versus|perfection|action|smart work|hard work|compare|slow|fast|win|fail|mindset|habit/.test(combinedText);

  const groundY = 682;
  const headlineRaw = String(beat.headline || TOPIC_HINT || 'ACTION CREATES PROGRESS').toUpperCase().trim();
  const vsParts = headlineRaw.split(/\\s+VS\\.?\\s+/i);
  const words = headlineRaw.split(/\\s+/).filter(Boolean);
  const splitMid = Math.max(1, Math.ceil(words.length / 2));
  const topLine1 = vsParts.length >= 2 ? vsParts[0] : words.slice(0, splitMid).join(' ');
  const topLine2 = vsParts.length >= 2 ? ('VS ' + vsParts.slice(1).join(' VS ')) : words.slice(splitMid).join(' ');

  // Typewriter reveal in final climax beat
  const isFinalBeat = activeIdx >= Math.max(0, BEATS.length - 1) && BEATS.length > 1;
  const revealFactor = isFinalBeat ? clamp(localT / Math.max(0.8, beatDur * 0.65), 0, 1) : 1;
  const fullTopChars = topLine1.length + topLine2.length;
  const visibleChars = Math.round(fullTopChars * revealFactor);
  const shownLine1 = topLine1.slice(0, Math.min(topLine1.length, visibleChars));
  const shownLine2 = visibleChars > topLine1.length ? topLine2.slice(0, visibleChars - topLine1.length) : '';

  // Clock angle synchronized cleanly to timeline
  const clockDeg = globalP * 360 * 3;
  const fastCount = 1 + Math.floor(clamp(globalP / 0.85, 0, 1) * 16);
  const flipPhase = (t * 1.45) % 1;
  const flipArcY = Math.sin(flipPhase * Math.PI) * 74;
  const flipRot = flipPhase * 360;

  // Archetype A states: Act 1 conflict -> brief rewind -> Act 2 growth
  const isRewindWindow = !isComparisonMode && BEATS.length >= 2 && localP < 0.22 && activeIdx === 1;
  const isPositiveAct = isComparisonMode || activeIdx >= Math.max(1, BEATS.length - 1);
  const growthP = isPositiveAct ? easeOutCubic(clamp((localP - 0.15) / 0.7, 0, 1)) : 0;

  const leftLabel = vsParts.length >= 2 ? vsParts[0].slice(0, 16) : isComparisonMode ? 'PERFECTIONIST' : 'WITH ANGER';
  const rightLabel = vsParts.length >= 2 ? vsParts[1].slice(0, 16) : isComparisonMode ? 'ACTION TAKER' : 'WITH CARE';

  const scriptWords = String(beat.script || '').trim().split(/\\s+/).filter(Boolean);
  const activeWordIdx = Math.min(Math.max(0, scriptWords.length - 1), Math.floor(localP * scriptWords.length));

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: 'radial-gradient(circle at 50% 42%, #E4DFD3 0%, #D5CEBF 58%, #C8C1B2 100%)',
        color: '#161614',
        fontFamily: "'Montserrat', 'Inter', 'Plus Jakarta Sans', sans-serif",
        userSelect: 'none',
      }}
    >
      <svg viewBox="0 0 540 960" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="demicHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(22,22,20,0.22)" strokeWidth="2" />
          </pattern>
          <pattern id="demicBelowHatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
            <line x1="0" y1="0" x2="0" y2="10" stroke="rgba(22,22,20,0.06)" strokeWidth="1.5" />
          </pattern>
          <linearGradient id="belowGroundGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EDE9DF" />
            <stop offset="100%" stopColor="#D6CFC0" />
          </linearGradient>
        </defs>

        {/* Subtle paper-grain diagonal lines */}
        <rect x="0" y="0" width="540" height={groundY} fill="url(#demicBelowHatch)" opacity="0.45" />

        {/* Below-Ground Cream Band (below 71% horizon) */}
        <rect x="0" y={groundY} width="540" height={960 - groundY} fill="url(#belowGroundGrad)" />
        <rect x="0" y={groundY} width="540" height={960 - groundY} fill="url(#demicBelowHatch)" />

        {/* Crisp Horizontal Ground Line & Minimalist Grass Tufts */}
        <line x1="0" y1={groundY} x2="540" y2={groundY} stroke="#161614" strokeWidth="4" />
        {[46, 132, 245, 372, 480].map((gx, gi) => (
          <path
            key={gi}
            d={\`M \${gx},\${groundY} l -4,-10 l 5,7 l 3,-11 l 3,11 l 5,-7 l -4,10\`}
            fill="none"
            stroke="#161614"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {/* Top Bold Two-Line Headline */}
        <g textAnchor="middle" transform={\`translate(270, \${120 - (1 - enter) * 14})\`}>
          <text
            x="0"
            y="0"
            fill="#161614"
            fontSize="29"
            fontWeight="800"
            letterSpacing="2.2"
          >
            {shownLine1}
          </text>
          {shownLine2 && (
            <text
              x="0"
              y="38"
              fill="#D93829"
              fontSize="29"
              fontWeight="800"
              letterSpacing="2.2"
            >
              {shownLine2}
            </text>
          )}
        </g>

        {isComparisonMode ? (
          <g>
            {/* Central Wall Clock driving urgency */}
            <g transform="translate(270, 265)">
              <circle cx="0" cy="0" r="46" fill="#FFFFFF" stroke="#161614" strokeWidth="4.5" />
              <line x1="0" y1="-36" x2="0" y2="-30" stroke="#161614" strokeWidth="3" />
              <line x1="36" y1="0" x2="30" y2="0" stroke="#161614" strokeWidth="3" />
              <line x1="0" y1="36" x2="0" y2="30" stroke="#161614" strokeWidth="3" />
              <line x1="-36" y1="0" x2="-30" y2="0" stroke="#161614" strokeWidth="3" />
              <line
                x1="0"
                y1="0"
                x2={Math.sin((clockDeg * Math.PI) / 180) * 30}
                y2={-Math.cos((clockDeg * Math.PI) / 180) * 30}
                stroke="#D93829"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <line
                x1="0"
                y1="0"
                x2={Math.sin((clockDeg * 0.1 * Math.PI) / 180) * 21}
                y2={-Math.cos((clockDeg * 0.1 * Math.PI) / 180) * 21}
                stroke="#161614"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <circle cx="0" cy="0" r="4" fill="#161614" />
            </g>

            {/* Shared Wooden Workbench in Center */}
            <rect x="198" y={groundY - 76} width="144" height="14" rx="2" fill="#C86D44" stroke="#161614" strokeWidth="3.5" />
            <line x1="214" y1={groundY - 62} x2="214" y2={groundY} stroke="#161614" strokeWidth="4.5" />
            <line x1="326" y1={groundY - 62} x2="326" y2={groundY} stroke="#161614" strokeWidth="4.5" />

            {/* Left Slow Counter (#1) */}
            <text x="150" y={groundY - 195} textAnchor="middle" fill="#161614" fontSize="34" fontWeight="800">
              #1
            </text>
            {/* Right Fast Action Counter */}
            <text x="392" y={groundY - 195} textAnchor="middle" fill="#D93829" fontSize="36" fontWeight="800">
              {\`#\${fastCount}\`}
            </text>

            {/* Thought Dots above Perfectionist */}
            {[0, 1, 2].map((di) => (
              <circle
                key={di}
                cx={118 + di * 13}
                cy={groundY - 220 - Math.sin(t * 4 + di) * 3}
                r={3.5 + di * 0.8}
                fill="#FFFFFF"
                stroke="#161614"
                strokeWidth="2.5"
              />
            ))}

            {/* Stack of Created Outputs growing on Right Side */}
            {Array.from({ length: Math.min(9, Math.max(1, Math.floor(fastCount / 2))) }).map((_, si) => (
              <rect
                key={si}
                x="284"
                y={groundY - 84 - si * 7}
                width="44"
                height="6"
                rx="3"
                fill="#C86D44"
                stroke="#161614"
                strokeWidth="2"
              />
            ))}

            {/* Flipping Output Arc */}
            <rect
              x="312"
              y={groundY - 135 - flipArcY}
              width="34"
              height="6"
              rx="3"
              fill="#D93829"
              stroke="#161614"
              strokeWidth="2"
              transform={\`rotate(\${flipRot} 329 \${groundY - 132 - flipArcY})\`}
            />

            {/* Left Stick Figure (Hesitating) */}
            <StickFigure
              x={132}
              groundY={groundY}
              facing={1}
              lean={-0.06 + Math.sin(t * 2.5) * 0.03}
              headTilt={0.12}
              mood="sad"
              armLAng={2.1}
              armRAng={-0.25 + Math.sin(t * 3) * 0.1}
              bendL={-1.1}
              bendR={-0.4}
              bob={Math.sin(t * 2.5) * 1.5}
            />

            {/* Right Stick Figure (Rapid Action) */}
            <StickFigure
              x={408}
              groundY={groundY}
              facing={-1}
              lean={-0.14 - Math.abs(Math.sin(t * 6)) * 0.08}
              mood="happy"
              armLAng={2.6}
              armRAng={2.8 + Math.sin(t * 8.5) * 0.55}
              bendL={0.5}
              bendR={0.7}
              bob={Math.abs(Math.sin(t * 8.5)) * -4}
            />

            {/* Split Below-Ground Labels */}
            <text x="132" y={groundY + 46} textAnchor="middle" fill="#161614" fontSize="19" fontWeight="800" letterSpacing="1.2">
              {leftLabel}
            </text>
            <text x="408" y={groundY + 46} textAnchor="middle" fill="#D93829" fontSize="19" fontWeight="800" letterSpacing="1.2">
              {rightLabel}
            </text>
          </g>
        ) : (
          <g>
            {/* Archetype A: Conflict / Rewind / Growth */}
            {!isPositiveAct && (
              <g transform={\`translate(375, \${350 + Math.sin(t * 4) * 5})\`}>
                {/* Storm Charcoal Hatched Anger Cloud */}
                <circle cx="-26" cy="0" r="24" fill="#4A4642" stroke="#161614" strokeWidth="3.5" />
                <circle cx="4" cy="-12" r="28" fill="#4A4642" stroke="#161614" strokeWidth="3.5" />
                <circle cx="32" cy="2" r="22" fill="#4A4642" stroke="#161614" strokeWidth="3.5" />
                <circle cx="-26" cy="0" r="24" fill="url(#demicHatch)" />
                <circle cx="4" cy="-12" r="28" fill="url(#demicHatch)" />
                {/* Red Lightning Strike */}
                {localP > 0.45 && (
                  <polygon
                    points="2,14 -14,52 2,52 -10,92 18,46 2,46"
                    fill="#D93829"
                    stroke="#161614"
                    strokeWidth="2.8"
                    opacity={clamp((localP - 0.45) * 3, 0, 1)}
                  />
                )}
              </g>
            )}

            {/* Potted Seedling -> Flourishing Hatched Tree */}
            <g transform={\`translate(270, \${groundY})\`}>
              <polygon points="-24,-46 24,-46 18,0 -18,0" fill="#C86D44" stroke="#161614" strokeWidth="3.5" />
              <rect x="-28" y="-54" width="56" height="10" rx="2" fill="#B85A32" stroke="#161614" strokeWidth="3.5" />
              {!isPositiveAct ? (
                <g>
                  <path
                    d={\`M 0,-54 Q \${12 + localP * 20},\${-95 + localP * 25} \${24 + localP * 24},\${-110 + localP * 38}\`}
                    fill="none"
                    stroke="#6E9942"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                  <ellipse cx={26 + localP * 24} cy={-110 + localP * 40} rx="12" ry="7" fill="#9E6240" stroke="#161614" strokeWidth="2.5" />
                </g>
              ) : (
                <g transform={\`scale(\${0.75 + growthP * 0.25})\`}>
                  <path d="M -8,-54 L -5,-175 L 5,-175 L 8,-54 Z" fill="#B85A32" stroke="#161614" strokeWidth="3.5" />
                  {[
                    [-42, -182, 34],
                    [42, -182, 34],
                    [0, -214, 42],
                    [-26, -158, 28],
                    [26, -158, 28],
                  ].map(([cx, cy, r], ci) => (
                    <g key={ci} transform={\`translate(\${cx}, \${cy}) scale(\${clamp(growthP * 1.4 - ci * 0.12, 0, 1)})\`}>
                      <circle cx="0" cy="0" r={r} fill="#6E9942" stroke="#161614" strokeWidth="3.5" />
                      <circle cx="0" cy="0" r={r} fill="url(#demicHatch)" />
                    </g>
                  ))}
                  {/* Signal Red Heart Blooms */}
                  {growthP > 0.4 && (
                    <path
                      d="M 0,-210 c -10,-12 -24,-2 -12,12 L 0,-186 L 12,-198 c 12,-14 -2,-24 -12,-12 Z"
                      fill="#D93829"
                      stroke="#161614"
                      strokeWidth="2.5"
                    />
                  )}
                </g>
              )}
            </g>

            {/* Left Stick Figure */}
            <StickFigure
              x={142}
              groundY={groundY}
              facing={1}
              isFemale
              kneel={isPositiveAct ? 0.65 * clamp(localP * 2, 0, 1) : 0}
              lean={isPositiveAct ? 0.14 : -0.05}
              mood={isPositiveAct ? 'happy' : 'sad'}
              armLAng={-0.3}
              armRAng={isPositiveAct ? 0.35 : 0.7}
              bob={Math.sin(t * 3) * 2}
            />

            {/* Right Stick Figure */}
            <StickFigure
              x={396}
              groundY={groundY}
              facing={-1}
              lean={isPositiveAct ? -0.1 : -0.18}
              mood={isPositiveAct ? 'happy' : 'angry'}
              armLAng={isPositiveAct ? 2.5 : 2.9}
              armRAng={isPositiveAct ? 2.8 : 2.3 + Math.sin(t * 14) * 0.25}
              bob={!isPositiveAct ? Math.sin(t * 12) * 2.5 : Math.sin(t * 3 + 1) * 2}
            />

            {/* Below-Ground Comparison Labels */}
            <text x="142" y={groundY + 46} textAnchor="middle" fill="#161614" fontSize="19" fontWeight="800" letterSpacing="1.2">
              {leftLabel}
            </text>
            <text x="396" y={groundY + 46} textAnchor="middle" fill="#D93829" fontSize="19" fontWeight="800" letterSpacing="1.2">
              {rightLabel}
            </text>
          </g>
        )}

        {/* VHS Tape Rewind Overlay */}
        {isRewindWindow && (
          <g>
            {[160, 290, 420, 560, 720].map((sy, si) => (
              <line key={si} x1="0" y1={sy + (t * 80) % 24} x2="540" y2={sy + (t * 80) % 24} stroke="#161614" strokeWidth="1.5" opacity="0.22" />
            ))}
            <g transform="translate(270, 430)">
              <polygon points="-4,0 -36,-22 -36,22" fill="#D93829" stroke="#161614" strokeWidth="3" transform="scale(-1,1)" />
              <polygon points="36,0 4,-22 4,22" fill="#D93829" stroke="#161614" strokeWidth="3" transform="scale(-1,1)" />
              <text x="0" y="48" textAnchor="middle" fill="#D93829" fontSize="18" fontWeight="800" letterSpacing="2">
                REWIND
              </text>
            </g>
          </g>
        )}
      </svg>

      {/* Spoken Story Captions (Safe Bottom Zone) */}
      {scriptWords.length > 0 && (
        <div
          style={{
            position: 'absolute',
            left: 20,
            right: 20,
            bottom: 86,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '4px 6px',
            pointerEvents: 'none',
          }}
        >
          {scriptWords.map((w: string, wi: number) => {
            const isActive = wi === activeWordIdx;
            return (
              <span
                key={wi}
                style={{
                  fontSize: 15,
                  fontWeight: 800,
                  lineHeight: 1.25,
                  padding: isActive ? '2px 7px' : '2px 2px',
                  borderRadius: 6,
                  background: isActive ? '#D93829' : 'transparent',
                  color: isActive ? '#FFFFFF' : '#161614',
                }}
              >
                {w}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
`;
}

