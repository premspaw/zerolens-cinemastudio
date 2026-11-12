import React from 'react';

type Beat = {
  id: string;
  start: number;
  end: number;
  headline: string;
  script: string;
  visualDesc: string;
  heroKey: string;
  world: string;
  props: string[];
  elements: { id: string; type: string; content: string }[];
  sfx?: { cue: string; time: number };
};

const BEATS: Beat[] = [
  {
    id: 'b1',
    start: 0,
    end: 5,
    headline: '3000 YEAR OLD HONEY',
    script: 'Archaeologists found 3000-year-old honey in Egyptian tombs, and it was still perfectly edible.',
    visualDesc: 'An ancient Egyptian clay jar sealed with beeswax, surrounded by warm desert hieroglyphics.',
    heroKey: 'honey_jar',
    world: 'temple',
    props: ['clay jar', 'golden honey drip'],
    elements: [{ id: 'e1', type: 'illustration', content: 'Clay honey jar' }],
    sfx: { cue: 'swipe/paper', time: 0 },
  },
  {
    id: 'b2',
    start: 5,
    end: 10,
    headline: 'ZERO MOISTURE TRAP',
    script: 'Honey has almost no water, so bacteria and microorganisms dry out instantly and cannot survive.',
    visualDesc: 'Microscopic view of water-deprived bacteria shriveling next to dense hexagonal sugar lattices.',
    heroKey: 'magnifying_glass',
    world: 'studio',
    props: ['hexagonal sugar grid', 'bacteria'],
    elements: [{ id: 'e2', type: 'illustration', content: 'Hexagonal honey molecules' }],
    sfx: { cue: 'tap/knuckle', time: 5 },
  },
  {
    id: 'b3',
    start: 10,
    end: 15,
    headline: 'PURE LIQUID GOLD',
    script: "With low pH and natural hydrogen peroxide, honey is nature's ultimate eternal food.",
    visualDesc: 'A golden wooden honey dipper drizzling rich amber liquid onto warm textured archival parchment.',
    heroKey: 'trophy',
    world: 'kitchen',
    props: ['honey dipper', 'golden glow'],
    elements: [{ id: 'e3', type: 'illustration', content: 'Honey dipper' }],
    sfx: { cue: 'shimmer/m1', time: 10 },
  },
];

const bg = '#FAF6EE';
const ink = '#1E1A16';
const paper = '#F5EFE1';
const accent = '#D97706';
const secondary = '#92400E';

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp(t);
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

function splitWords(text: string) {
  return text.split(/\s+/).filter(Boolean);
}

function HighlightCaption({ text, progress }: { text: string; progress: number }) {
  const words = splitWords(text);
  const active = Math.min(words.length - 1, Math.max(0, Math.floor(progress * words.length)));
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '8px 6px',
        justifyContent: 'center',
        alignItems: 'center',
        lineHeight: 1.15,
        textAlign: 'center',
        color: ink,
        fontSize: '16px',
        fontWeight: 600,
      }}
    >
      {words.map((w, i) => (
        <span
          key={`${w}-${i}`}
          style={{
            display: 'inline-block',
            padding: i === active ? '6px 10px' : '0',
            borderRadius: 999,
            background: i === active ? accent : 'transparent',
            color: i === active ? '#fff8ef' : ink,
            transform: i === active ? 'translateY(-1px) scale(1.02)' : 'none',
            boxShadow: i === active ? '0 8px 18px rgba(217,119,6,0.25)' : 'none',
            transition: 'none',
          }}
        >
          {w}
        </span>
      ))}
    </div>
  );
}

function PaperTexture() {
  const lines = Array.from({ length: 8 }, (_, i) => i);
  return (
    <svg width="100%" height="100%" viewBox="0 0 390 693" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0 }}>
      <defs>
        <filter id="paperNoise">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="table" tableValues="0 0.08" />
          </feComponentTransfer>
        </filter>
        <linearGradient id="paperGlow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fffaf0" />
          <stop offset="100%" stopColor="#efe2c7" />
        </linearGradient>
      </defs>
      <rect width="390" height="693" fill="url(#paperGlow)" />
      <rect width="390" height="693" filter="url(#paperNoise)" opacity="0.25" />
      {lines.map((i) => (
        <path
          key={i}
          d={`M-20 ${70 + i * 84} C 80 ${50 + i * 84}, 160 ${92 + i * 84}, 410 ${70 + i * 84}`}
          stroke="rgba(30,26,22,0.045)"
          strokeWidth="2"
          fill="none"
        />
      ))}
    </svg>
  );
}

function Header({ beat, progress }: { beat: Beat; progress: number }) {
  const pop = easeOutBack(clamp(progress / 0.35));
  return (
    <div style={{ position: 'relative', zIndex: 3, paddingTop: 4 }}>
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          background: 'rgba(245,239,225,0.82)',
          backdropFilter: 'blur(8px)',
          border: `2px solid rgba(30,26,22,0.12)`,
          borderRadius: 18,
          padding: '10px 14px',
          boxShadow: '0 10px 26px rgba(30,26,22,0.08)',
          transform: `translateY(${(1 - pop) * -14}px) scale(${0.95 + pop * 0.05})`,
          transformOrigin: 'center top',
        }}
      >
        <div
          style={{
            width: 10,
            height: 10,
            borderRadius: 999,
            background: accent,
            boxShadow: `0 0 0 6px rgba(217,119,6,0.12)`,
          }}
        />
        <div style={{ color: ink, fontSize: 18, fontWeight: 800, letterSpacing: 0.8 }}>{beat.headline}</div>
      </div>
    </div>
  );
}

function JarScene({ t, progress }: { t: number; progress: number }) {
  const bob = Math.sin(t * 2.2) * 6;
  const shimmer = 0.55 + 0.45 * Math.sin(t * 4.5);
  const reveal = easeOutBack(clamp(progress / 0.55));
  return (
    <svg viewBox="0 0 390 420" width="100%" height="100%" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id="jarBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C9975A" />
          <stop offset="55%" stopColor="#A66B2F" />
          <stop offset="100%" stopColor="#6F3F1C" />
        </linearGradient>
        <radialGradient id="jarHighlight" cx="30%" cy="20%" r="75%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.85)" />
          <stop offset="35%" stopColor="rgba(255,255,255,0.22)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </radialGradient>
        <filter id="softShadow1" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="14" stdDeviation="10" floodColor="rgba(30,26,22,0.22)" />
        </filter>
      </defs>

      <g transform={`translate(0 ${10 + bob}) scale(${0.96 + reveal * 0.04})`}>
        <path
          d="M90 320 C120 286, 270 286, 300 320 C306 330, 304 357, 295 372 C274 408, 116 408, 95 372 C86 357, 84 330, 90 320 Z"
          fill="#C78C4E"
          opacity="0.18"
        />
        <g filter="url(#softShadow1)">
          <path
            d="M128 86 C126 68, 130 52, 150 48 L240 48 C260 52, 264 68, 262 86 L274 112 C279 120, 279 142, 272 151 L266 163 C255 175, 245 178, 235 178 L155 178 C145 178, 135 175, 124 163 L118 151 C111 142, 111 120, 116 112 Z"
            fill="#8A5A2B"
          />
          <path
            d="M118 150 C108 186, 102 242, 108 314 C113 368, 145 394, 195 396 C245 394, 277 368, 282 314 C288 242, 282 186, 272 150 C254 131, 237 124, 195 123 C153 124, 136 131, 118 150 Z"
            fill="url(#jarBody)"
          />
          <path
            d="M137 166 C144 218, 144 283, 146 327 C149 356, 158 373, 173 381 C161 364, 160 342, 159 312 C158 257, 158 204, 162 162 Z"
            fill="rgba(255,248,230,0.12)"
          />
          <ellipse cx="195" cy="118" rx="76" ry="22" fill="#E4B86A" />
          <ellipse cx="195" cy="118" rx="66" ry="13" fill="#AD712E" />
          <path
            d="M117 115 C140 92, 250 92, 272 115"
            stroke="#F1D9A3"
            strokeWidth="8"
            strokeLinecap="round"
            opacity="0.8"
          />
          <ellipse cx="195" cy="140" rx="80" ry="20" fill="rgba(245,239,225,0.1)" />
          <path
            d="M219 380 C228 390, 239 397, 253 402 C224 405, 164 405, 136 402 C150 397, 161 390, 170 380 Z"
            fill="#7A471F"
            opacity="0.9"
          />
        </g>

        <path
          d="M245 166 C275 182, 288 208, 290 240 C292 272, 281 312, 263 334"
          fill="none"
          stroke="rgba(245,239,225,0.65)"
          strokeWidth="10"
          strokeLinecap="round"
          opacity={0.6 * reveal}
        />
        <path
          d="M242 168 C268 183, 277 210, 279 239 C281 272, 271 303, 258 323"
          fill="none"
          stroke="#F8E8BC"
          strokeWidth="4"
          strokeLinecap="round"
          opacity={0.9}
        />

        <g opacity={reveal * shimmer}>
          <path
            d="M102 86 C128 58, 162 44, 195 42 C231 44, 266 58, 292 86"
            stroke="rgba(217,119,6,0.35)"
            strokeWidth="18"
            strokeLinecap="round"
            fill="none"
          />
          {Array.from({ length: 9 }, (_, i) => (
            <path
              key={i}
              d={`M${76 + i * 34} ${310 + Math.sin(t * 2 + i) * 4} C ${82 + i * 34} ${300 + Math.sin(t * 2.2 + i) * 4}, ${88 + i * 34} ${320 + Math.sin(t * 2.1 + i) * 4}, ${94 + i * 34} ${312 + Math.sin(t * 1.9 + i) * 4}`}
              stroke="rgba(217,119,6,0.34)"
              strokeWidth="5"
              strokeLinecap="round"
              fill="none"
            />
          ))}
        </g>

        <g opacity="0.55">
          {['𓂀', '𓆣', '𓏏', '𓃭', '𓀭'].map((s, i) => (
            <text
              key={s + i}
              x={40 + i * 68}
              y={52 + (i % 2) * 52}
              fontSize="24"
              fill="rgba(30,26,22,0.22)"
              transform={`rotate(${(i - 2) * 8} ${40 + i * 68} ${52 + (i % 2) * 52})`}
            >
              {s}
            </text>
          ))}
        </g>
      </g>
    </svg>
  );
}

function MicroScene({ t, progress }: { t: number; progress: number }) {
  const zoom = 1 + progress * 0.08;
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.6);
  const shrink = clamp((progress - 0.15) / 0.75);
  return (
    <svg viewBox="0 0 390 420" width="100%" height="100%">
      <defs>
        <radialGradient id="lensGlow" cx="50%" cy="45%" r="65%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.95)" />
          <stop offset="55%" stopColor="rgba(255,244,214,0.55)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </radialGradient>
        <linearGradient id="cellGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F7D67D" />
          <stop offset="100%" stopColor="#B9771D" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="390" height="420" fill="url(#lensGlow)" opacity="0.7" />
      <g transform={`translate(195 210) scale(${zoom}) translate(-195 -210)`}>
        <g opacity="0.25">
          {Array.from({ length: 8 }, (_, i) => (
            <path
              key={i}
              d={`M${60 + i * 34} 95 L${95 + i * 34} 75 L${130 + i * 34} 95 L${130 + i * 34} 135 L${95 + i * 34} 155 L${60 + i * 34} 135 Z`}
              fill="none"
              stroke="rgba(146,64,14,0.35)"
              strokeWidth="2"
            />
          ))}
        </g>
        {Array.from({ length: 6 }, (_, i) => {
          const x = 80 + i * 48;
          const y = 150 + (i % 2) * 58;
          const s = 1 - shrink * 0.38 - i * 0.012;
          return (
            <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
              <ellipse cx="0" cy="0" rx="22" ry="18" fill="#8E5B2A" opacity="0.9" />
              <path d="M-17 -2 C-6 -20, 9 -20, 16 -1 C4 10, -7 10, -17 -2 Z" fill="#A86D37" />
              <path d="M-19 7 C-4 18, 8 17, 18 7 C15 24, 2 28, -10 26 C-17 24, -20 16, -19 7 Z" fill="#6C3D1B" opacity="0.9" />
              <circle cx="-7" cy="-4" r="3" fill="#F2E7D3" opacity="0.9" />
              <circle cx="8" cy="-4" r="3" fill="#F2E7D3" opacity="0.9" />
              <path
                d={`M-10 14 C-2 20, 7 20, 14 13`}
                stroke="#F4D7AA"
                strokeWidth="2"
                strokeLinecap="round"
                fill="none"
                opacity="0.9"
              />
              <path
                d={`M-18 0 C-26 ${-4 + pulse * 2}, -24 ${-18 + pulse * 4}, -12 ${-18 + pulse * 2}`}
                stroke="rgba(146,64,14,0.7)"
                strokeWidth="2"
                fill="none"
              />
            </g>
          );
        })}
        <g opacity="0.95">
          {Array.from({ length: 12 }, (_, i) => {
            const x = 44 + (i % 6) * 52;
            const y = 80 + Math.floor(i / 6) * 80;
            return (
              <path
                key={i}
                d={`M${x} ${y} L${x + 22} ${y - 13} L${x + 44} ${y} L${x + 44} ${y + 26} L${x + 22} ${y + 40} L${x} ${y + 26} Z`}
                fill={i % 2 === 0 ? 'rgba(247,214,125,0.85)' : 'rgba(184,121,29,0.74)'}
                stroke="rgba(30,26,22,0.18)"
                strokeWidth="1.5"
              />
            );
          })}
        </g>
      </g>
    </svg>
  );
}

function DipperScene({ t, progress }: { t: number; progress: number }) {
  const drip = clamp((progress - 0.18) / 0.7);
  const sway = Math.sin(t * 2.1) * 4;
  const pour = 140 + drip * 72;
  return (
    <svg viewBox="0 0 390 420" width="100%" height="100%">
      <defs>
        <linearGradient id="wood" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#D4A56B" />
          <stop offset="100%" stopColor="#8A5727" />
        </linearGradient>
        <linearGradient id="amber" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE2A1" />
          <stop offset="55%" stopColor="#E59B1E" />
          <stop offset="100%" stopColor="#A85E13" />
        </linearGradient>
        <filter id="glow3">
          <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="rgba(217,119,6,0.22)" />
        </filter>
      </defs>

      <rect x="0" y="0" width="390" height="420" fill="rgba(255,248,230,0.35)" />
      <g transform={`translate(195 196) rotate(${sway}) translate(-195 -196)`} filter="url(#glow3)">
        <rect x="170" y="88" width="42" height="186" rx="18" fill="url(#wood)" />
        <path d="M170 96 C158 81, 160 62, 177 54 C186 50, 203 50, 212 54 C230 62, 231 81, 219 96" fill="url(#wood)" />
        <path d="M176 92 C184 79, 206 79, 214 92" stroke="rgba(255,255,255,0.35)" strokeWidth="4" strokeLinecap="round" />
        {Array.from({ length: 7 }, (_, i) => (
          <path
            key={i}
            d={`M176 ${112 + i * 22} C187 ${106 + i * 22}, 202 ${106 + i * 22}, 214 ${112 + i * 22}`}
            stroke="rgba(30,26,22,0.12)"
            strokeWidth="2"
            fill="none"
          />
        ))}
      </g>

      <g opacity={0.94}>
        <path
          d={`M203 260 C201 282, 198 ${pour}, 203 360 C208 ${pour}, 205 282, 203 260 Z`}
          fill="url(#amber)"
          opacity={0.85}
        />
        <path
          d={`M186 258 C176 292, 168 ${pour - 6}, 161 362 C166 ${pour - 5}, 183 292, 186 258 Z`}
          fill="rgba(217,119,6,0.7)"
          opacity={0.55}
        />
        <path d="M144 352 C171 334, 223 334, 246 352 C223 364, 170 364, 144 352 Z" fill="#D08B2D" opacity={0.18} />
        <g transform="translate(90 252)">
          {Array.from({ length: 5 }, (_, i) => (
            <path
              key={i}
              d={`M${i * 45} ${50 + Math.sin(t * 2 + i) * 4} C ${12 + i * 45} ${30 + Math.sin(t * 2.2 + i) * 2}, ${24 + i * 45} ${84 + Math.sin(t * 2.1 + i) * 3}, ${36 + i * 45} ${54 + Math.sin(t * 2.4 + i) * 4}`}
              stroke="rgba(146,64,14,0.55)"
              strokeWidth="10"
              strokeLinecap="round"
              fill="none"
              opacity={0.35 + i * 0.08}
            />
          ))}
        </g>
      </g>
    </svg>
  );
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const beat = BEATS.find((b) => currentTime >= b.start && currentTime < b.end) ?? BEATS[BEATS.length - 1];
  const localT = Math.max(0, currentTime - beat.start);
  const progress = clamp(localT / Math.max(0.5, beat.end - beat.start));
  const sceneProgress = progress;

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
        background: bg,
        color: ink,
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
    >
      <PaperTexture />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 50% 12%, rgba(217,119,6,0.12), transparent 28%), radial-gradient(circle at 50% 80%, rgba(146,64,14,0.08), transparent 34%)',
          pointerEvents: 'none',
        }}
      />
      <Header beat={beat} progress={progress} />

      <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div
          style={{
            position: 'absolute',
            inset: '12px 0 auto',
            textAlign: 'center',
            padding: '0 20px',
            zIndex: 3,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              marginBottom: 14,
              color: secondary,
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: 1.8,
              textTransform: 'uppercase',
              opacity: 0.92,
            }}
          >
            Why Honey Never Spoils
          </div>
        </div>

        <div
          style={{
            width: '100%',
            height: '100%',
            maxHeight: 430,
            position: 'relative',
            transform: `translateY(${Math.sin(currentTime * 0.8) * 2}px) scale(${1 + progress * 0.025})`,
          }}
        >
          {beat.id === 'b1' && <JarScene t={currentTime} progress={sceneProgress} />}
          {beat.id === 'b2' && <MicroScene t={currentTime - 5} progress={sceneProgress} />}
          {beat.id === 'b3' && <DipperScene t={currentTime - 10} progress={sceneProgress} />}
        </div>
      </div>

      <div
        style={{
          position: 'relative',
          zIndex: 3,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          alignItems: 'center',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: 350,
            background: 'rgba(245,239,225,0.82)',
            backdropFilter: 'blur(8px)',
            border: '2px solid rgba(30,26,22,0.12)',
            borderRadius: 24,
            padding: '14px 16px',
            boxShadow: '0 16px 34px rgba(30,26,22,0.08)',
          }}
        >
          <HighlightCaption text={beat.script} progress={clamp(progress * 1.15)} />
        </div>

        <div
          style={{
            width: 150,
            height: 6,
            borderRadius: 999,
            background: 'rgba(30,26,22,0.10)',
            overflow: 'hidden',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.6)',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${((currentTime / 15) * 100).toFixed(2)}%`,
              background: `linear-gradient(90deg, ${accent}, #F59E0B)`,
              borderRadius: 999,
            }}
          />
        </div>
      </div>
    </div>
  );
}