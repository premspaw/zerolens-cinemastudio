import React from 'react';

// Utility functions
const clamp = (num: number, min: number, max: number) => Math.max(min, Math.min(num, max));
const easeOutBack = (x: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const BEATS = [
    {
      id: "b1",
      start: 0,
      end: 5,
      headline: "3000 YEAR OLD HONEY",
      script: "Archaeologists found 3000-year-old honey in Egyptian tombs, and it was still perfectly edible.",
      visualDesc: "An ancient Egyptian clay jar sealed with beeswax, surrounded by warm desert hieroglyphics.",
      heroKey: "honey_jar",
      world: "temple",
      props: ["clay jar", "golden honey drip"],
      elements: [{ id: "e1", type: "illustration", content: "Clay honey jar" }],
      sfx: { cue: "swipe/paper", time: 0 },
    },
    {
      id: "b2",
      start: 5,
      end: 10,
      headline: "ZERO MOISTURE TRAP",
      script: "Honey has almost no water, so bacteria and microorganisms dry out instantly and cannot survive.",
      visualDesc: "Microscopic view of water-deprived bacteria shriveling next to dense hexagonal sugar lattices.",
      heroKey: "magnifying_glass",
      world: "studio",
      props: ["hexagonal sugar grid", "bacteria"],
      elements: [{ id: "e2", type: "illustration", content: "Hexagonal honey molecules" }],
      sfx: { cue: "tap/knuckle", time: 5 },
    },
    {
      id: "b3",
      start: 10,
      end: 15,
      headline: "PURE LIQUID GOLD",
      script: "With low pH and natural hydrogen peroxide, honey is nature's ultimate eternal food.",
      visualDesc: "A golden wooden honey dipper drizzling rich amber liquid onto warm textured archival parchment.",
      heroKey: "trophy",
      world: "kitchen",
      props: ["honey dipper", "golden glow"],
      elements: [{ id: "e3", type: "illustration", content: "Honey dipper" }],
      sfx: { cue: "shimmer/m1", time: 10 },
    },
  ];

  const theme = { bg: "#FAF6EE", ink: "#1E1A16", paper: "#F5EFE1", accent: "#D97706", secondary: "#92400E" };

  let activeBeat = BEATS[0];
  let localTime = 0;
  let progress = 0;
  let beatIndex = 0;

  for (let i = 0; i < BEATS.length; i++) {
    if (currentTime >= BEATS[i].start && currentTime < BEATS[i].end) {
      activeBeat = BEATS[i];
      localTime = currentTime - activeBeat.start;
      progress = clamp(localTime / (activeBeat.end - activeBeat.start), 0, 1);
      beatIndex = i;
      break;
    }
  }

  const headlinePopT = easeOutBack(clamp(localTime / 0.35, 0, 1));
  const cameraScale = 1 + progress * 0.02; // Subtle camera push

  const scriptWords = activeBeat.script.split(" ");
  const activeWordIndex = Math.min(
    Math.floor(progress * scriptWords.length * 1.1),
    scriptWords.length - 1
  );

  const renderBackgroundTexture = () => (
    <filter id="paperTexture">
      <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" result="noise" />
      <feDiffuseLighting in="noise" lighting-color={theme.paper} surfaceScale="2" result="light">
        <feDistantLight azimuth="225" elevation="45" />
      </feDiffuseLighting>
      <feBlend in="SourceGraphic" in2="light" mode="multiply" />
    </filter>
  );

  const renderPaperCard = (children: React.ReactNode, style?: React.CSSProperties) => (
    <div
      style={{
        backgroundColor: theme.paper,
        borderRadius: '12px',
        boxShadow: `7px 7px 0px ${theme.ink}44`,
        padding: '20px',
        margin: '0 auto',
        position: 'relative',
        width: 'calc(100% - 40px)',
        transformOrigin: 'center',
        transform: `scale(${headlinePopT})`,
        ...style,
      }}
    >
      <svg
        width="100%"
        height="100%"
        style={{ position: 'absolute', top: 0, left: 0, zIndex: 0 }}
      >
        <rect width="100%" height="100%" fill="url(#paperTexture)" />
      </svg>
      <div style={{ position: 'relative', zIndex: 1 }}>{children}</div>
    </div>
  );

  const renderSvgArtwork = () => {
    switch (activeBeat.id) {
      case "b1": {
        const jarShake = Math.sin(currentTime * 5) * 2;
        const dripOffset = clamp(localTime / 2 - 0.5, 0, 1);
        const dripLength = lerp(0, 50, dripOffset);
        const hieroglyphFade = clamp(localTime - 1.5, 0, 1);

        return (
          <g transform={`translate(0, ${jarShake}) scale(${cameraScale})`} style={{ transformOrigin: 'center' }}>
            {/* Hieroglyphics background */}
            <g opacity={hieroglyphFade}>
              {[...Array(5)].map((_, i) => (
                <text
                  key={i}
                  x={150 + i * 40 + Math.sin(currentTime * 0.5 + i) * 10}
                  y={400 + i * 50 + Math.cos(currentTime * 0.7 + i) * 10}
                  fontSize="30"
                  fill={theme.secondary}
                  opacity={0.3}
                  transform={`rotate(${Math.sin(currentTime * 0.3 + i) * 5}, ${150 + i * 40}, ${400 + i * 50})`}
                >
                  𓋹 𓂀 𓆃
                </text>
              ))}
            </g>

            {/* Clay Jar */}
            <path
              d="M200 300 C180 250, 180 150, 200 100 C220 50, 280 50, 300 100 C320 150, 320 250, 300 300 L280 400 H220 L200 300 Z"
              fill="#A0522D"
              stroke={theme.ink}
              strokeWidth="3"
            />
            {/* Jar opening */}
            <ellipse cx="250" cy="100" rx="50" ry="20" fill="#8B4513" stroke={theme.ink} strokeWidth="3" />
            {/* Wax seal */}
            <circle cx="250" cy="90" r="25" fill="#CD853F" stroke={theme.ink} strokeWidth="2" />
            <path d="M240 80 Q250 70, 260 80 T250 100 Q240 110, 230 100 T240 80" fill="#CD853F" stroke={theme.ink} strokeWidth="1" />

            {/* Honey inside jar */}
            <path
              d="M200 300 C180 250, 180 150, 200 100 C220 50, 280 50, 300 100 C320 150, 320 250, 300 300 L280 400 H220 L200 300 Z"
              fill="url(#honeyGradient)"
              mask="url(#honeyMask)"
            />
            <mask id="honeyMask">
              <rect x="180" y="100" width="140" height="300" fill="white" />
            </mask>
            <linearGradient id="honeyGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFD700" />
              <stop offset="100%" stopColor="#DAA520" />
            </linearGradient>

            {/* Golden Honey Drip */}
            <path
              d={`M250 100 C260 120, 240 140, 250 ${100 + dripLength} L245 ${105 + dripLength} C235 125, 255 145, 245 ${105 + dripLength} Z`}
              fill="#FFD700"
              opacity={dripOffset > 0 ? 1 : 0}
              filter="url(#dropShadow)"
            />
          </g>
        );
      }
      case "b2": {
        const hexGridScale = lerp(1, 1.1, progress);
        const hexFade = clamp(localTime - 0.5, 0, 1);
        const bacteriaShrink = easeOutBack(clamp(progress * 2 - 0.5, 0, 1)); // Shrink starts later
        const bacteriaOpacity = lerp(1, 0.2, bacteriaShrink);
        const magnifyScale = easeOutBack(clamp(localTime / 0.5, 0, 1));
        const magnifyJiggle = Math.sin(currentTime * 4) * 3;

        return (
          <g transform={`scale(${cameraScale})`} style={{ transformOrigin: 'center' }}>
            {/* Hexagonal Sugar Grid */}
            <g opacity={hexFade} transform={`scale(${hexGridScale}) translate(-50, -50)`} style={{ transformOrigin: 'center' }}>
              {[...Array(5)].map((_, row) =>
                [...Array(5)].map((_, col) => {
                  const x = col * 80 + (row % 2) * 40 + 80;
                  const y = row * 70 + 100;
                  return (
                    <polygon
                      key={`${row}-${col}`}
                      points={`${x + 40},${y} ${x + 80},${y + 20} ${x + 80},${y + 60} ${x + 40},${y + 80} ${x},${y + 60} ${x},${y + 20}`}
                      fill={theme.accent}
                      stroke={theme.secondary}
                      strokeWidth="2"
                      opacity={0.2 + (Math.sin(currentTime * 0.8 + row * col) + 1) * 0.1}
                    />
                  );
                })
              )}
            </g>

            {/* Magnifying Glass */}
            <g transform={`translate(250, 250) scale(${magnifyScale}) translate(-250, -250) translate(${magnifyJiggle}, 0)`}>
              <circle cx="250" cy="250" r="100" fill="rgba(255,255,255,0.3)" stroke={theme.ink} strokeWidth="5" />
              <path d="M320 320 L400 400" stroke={theme.ink} strokeWidth="8" strokeLinecap="round" />
            </g>

            {/* Bacteria (shriveling) */}
            {[...Array(5)].map((_, i) => {
              const x = 250 + Math.cos(i * Math.PI / 2.5 + currentTime * 0.5) * 70;
              const y = 250 + Math.sin(i * Math.PI / 2.5 + currentTime * 0.7) * 70;
              return (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r={lerp(15, 5, bacteriaShrink)}
                  fill="#8B0000"
                  opacity={bacteriaOpacity}
                  filter="url(#dropShadow)"
                />
              );
            })}
          </g>
        );
      }
      case "b3": {
        const dipperRotate = Math.sin(localTime * 1.5) * 15;
        const dripAmount = clamp(localTime / 2 - 0.2, 0, 1);
        const glowPulse = Math.sin(currentTime * 2) * 5 + 10;

        return (
          <g transform={`scale(${cameraScale})`} style={{ transformOrigin: 'center' }}>
            {/* Parchment background */}
            <rect x="0" y="0" width="500" height="500" fill={theme.paper} filter="url(#paperTexture)" />

            {/* Golden Honey Drip */}
            <defs>
              <linearGradient id="honeyDripGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFD700" />
                <stop offset="100%" stopColor="#DAA520" />
              </linearGradient>
            </defs>

            <path
              d={`M250 150 C260 180, 240 210, 250 ${150 + dripAmount * 150} L245 ${155 + dripAmount * 150} C235 185, 255 215, 245 ${155 + dripAmount * 150} Z`}
              fill="url(#honeyDripGradient)"
              filter="url(#dropShadow)"
            />

            {/* Honey Dipper */}
            <g transform={`translate(250, 100) rotate(${dipperRotate}) translate(-250, -100)`}>
              {/* Handle */}
              <rect x="240" y="50" width="20" height="100" fill={theme.secondary} rx="5" ry="5" stroke={theme.ink} strokeWidth="2" />
              {/* Head */}
              <circle cx="250" cy="160" r="30" fill={theme.accent} stroke={theme.ink} strokeWidth="2" />
              <circle cx="250" cy="160" r="20" fill={theme.secondary} />
              <circle cx="250" cy="160" r="10" fill={theme.accent} />
            </g>

            {/* Golden Glow */}
            <circle
              cx="250"
              cy="300"
              r={glowPulse}
              fill={theme.accent}
              filter="url(#glowFilter)"
              opacity={clamp(dripAmount * 2, 0, 1)}
            >
              <animate
                attributeName="r"
                values="10; 15; 10"
                dur="2s"
                repeatCount="indefinite"
              />
            </circle>
          </g>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '52px 18px 82px',
        boxSizing: 'border-box',
        backgroundColor: theme.bg,
        fontFamily: 'serif', // More fitting for paperCard
        color: theme.ink,
      }}
    >
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        {renderBackgroundTexture()}
        <filter id="dropShadow">
          <feDropShadow dx="3" dy="3" stdDeviation="2" floodColor="#000000" floodOpacity="0.3" />
        </filter>
        <filter id="glowFilter">
          <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="blur" />
          <feFlood floodColor={theme.accent} floodOpacity="0.7" result="color" />
          <feComposite in="color" in2="blur" operator="in" result="glow" />
          <feMerge>
            <feMergeNode in="glow" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </svg>

      {/* Headline */}
      <div
        style={{
          position: 'absolute',
          top: '20px',
          left: '50%',
          transform: `translateX(-50%) scale(${headlinePopT})`,
          zIndex: 10,
          backgroundColor: theme.paper,
          padding: '10px 20px',
          borderRadius: '8px',
          boxShadow: `5px 5px 0px ${theme.ink}33`,
          border: `2px solid ${theme.ink}`,
        }}
      >
        <h2 style={{ margin: 0, fontSize: '1.2em', textAlign: 'center', color: theme.ink }}>
          {activeBeat.headline}
        </h2>
      </div>

      {/* Main SVG Artwork */}
      <div
        style={{
          flexGrow: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: `scale(${cameraScale})`,
          transformOrigin: 'center center',
        }}
      >
        <svg
          viewBox="0 0 500 500"
          style={{
            width: 'calc(100% - 40px)',
            maxWidth: '450px',
            height: 'auto',
            maxHeight: '450px',
            backgroundColor: theme.paper,
            borderRadius: '12px',
            boxShadow: `7px 7px 0px ${theme.ink}44`,
            border: `2px solid ${theme.ink}`,
          }}
        >
          <rect width="100%" height="100%" fill="url(#paperTexture)" />
          {renderSvgArtwork()}
        </svg>
      </div>

      {/* Script / Subtitles */}
      <div
        style={{
          position: 'absolute',
          bottom: '20px',
          left: '50%',
          transform: `translateX(-50%)`,
          zIndex: 10,
          width: 'calc(100% - 40px)',
          textAlign: 'center',
        }}
      >
        {renderPaperCard(
          <p style={{ margin: 0, fontSize: '0.9em', lineHeight: '1.4', color: theme.ink }}>
            {scriptWords.map((word, i) => (
              <span
                key={i}
                style={{
                  backgroundColor: i === activeWordIndex ? theme.accent + '88' : 'transparent',
                  borderRadius: '4px',
                  padding: '2px 4px',
                  margin: '0 1px',
                  transition: 'background-color 0.2s ease-out',
                  fontWeight: i === activeWordIndex ? 'bold' : 'normal',
                }}
              >
                {word}{' '}
              </span>
            ))}
          </p>
        )}
      </div>
    </div>
  );
}