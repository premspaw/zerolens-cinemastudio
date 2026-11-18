// ─────────────────────────────────────────────────────────────────────────────
// TOON 3D STORY DIRECTOR — Full-Bleed 1080x1920 Cel-Shaded 3D Story Engine
// Powered by .agents/skills/toon3d-story-director (5 Pillars: 3-step cel ramps,
// #1B1330 dark violet ink outlines, 8 atmospheric moods, 3 parallax ridge depth
// layers, and per-beat 3D camera moves: parallax_truck, dolly, orbit, crane, track).
// Renders a 100% full-bleed 9:16 React/TSX component with unobstructed hero
// framing and zero unnecessary blocking captions.
// ─────────────────────────────────────────────────────────────────────────────
import { VOCAB } from '../../../../../.agents/skills/toon3d-story-director/scripts/vocab.mjs';

export function validateToon3dSpec(spec) {
  const errs = [];
  const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
  const isVec = (a, n = 3) => Array.isArray(a) && a.length === n && a.every(isNum);
  const oneOf = (p, v, list, what) => {
    if (!list.includes(v)) errs.push(`${p}: unknown ${what} "${v}"`);
  };

  const meta = spec?.meta || {};
  if (!/^\d+:\d+$/.test(meta.aspect || '')) errs.push('meta.aspect invalid');
  if (!isNum(meta.duration) || meta.duration <= 0) errs.push('meta.duration invalid');
  const chars = spec?.characters || {};
  for (const [id, c] of Object.entries(chars)) {
    const p = `characters.${id}`;
    oneOf(p + '.type', c.type || 'biped', VOCAB.bodyTypes, 'body type');
  }
  const scenes = spec?.scenes;
  if (!Array.isArray(scenes) || !scenes.length) {
    errs.push('scenes: at least one scene required');
    return { ok: false, errors: errs };
  }
  let prevEnd = 0;
  scenes.forEach((s, i) => {
    const P = `scenes[${i}]`;
    if (!isNum(s.start) || !isNum(s.end) || s.end <= s.start) {
      errs.push(`${P}: invalid start/end`);
      return;
    }
    if (Math.abs(s.start - prevEnd) > 1e-4) {
      errs.push(`${P}: scenes must tile timeline`);
    }
    prevEnd = s.end;
    if (s.mood) oneOf(P + '.mood', s.mood, VOCAB.moods, 'mood');
    const w = s.world || {};
    (w.props || []).forEach((p, j) => {
      oneOf(`${P}.world.props[${j}]`, p.prop, VOCAB.props, 'prop');
      if (!p.attach && !isVec(p.pos)) errs.push(`${P}.world.props[${j}].pos invalid`);
    });
  });
  return { ok: errs.length === 0, errors: errs };
}

export function buildToon3dSpecFromBeats({ beats = [], storyboard = null, duration = 15, topic = '' } = {}) {
  const totalDur = Math.max(4, Number(duration) || 15);
  const sourceBeats = Array.isArray(beats) && beats.length > 0
    ? beats
    : [
        { start: 0, end: +(totalDur / 3).toFixed(2), headline: '', script: '' },
        { start: +(totalDur / 3).toFixed(2), end: +((totalDur * 2) / 3).toFixed(2), headline: '', script: '' },
        { start: +((totalDur * 2) / 3).toFixed(2), end: totalDur, headline: '', script: '' },
      ];
  const moodCycle = ['golden_hour', 'storm', 'dusk', 'dawn'];
  const shotCycle = ['parallax_truck', 'dolly', 'orbit', 'crane'];
  let cursor = 0;
  const scenes = sourceBeats.map((b, idx) => {
    const segDur = idx === sourceBeats.length - 1 ? +(totalDur - cursor).toFixed(3) : +(totalDur / sourceBeats.length).toFixed(3);
    const start = cursor;
    const end = +(cursor + segDur).toFixed(3);
    cursor = end;
    return {
      id: `s${idx + 1}`,
      start,
      end,
      mood: moodCycle[idx % moodCycle.length],
      world: {
        layers: [
          { kind: 'ridge', z: -45, height: 14, seed: idx + 1 },
          { kind: 'ridge', z: -85, height: 24, seed: idx + 4 },
          { kind: 'ridge', z: -140, height: 38, seed: idx + 7 },
        ],
        props: [],
      },
      actors: [{ id: 'lead', ref: 'lead', face: 'camera', path: [{ t: 0, pos: [0, 0, 2.2] }], clips: [{ t: 0, clip: 'idle' }] }],
      camera: { shot: shotCycle[idx % shotCycle.length], keys: [{ t: 0, pos: [0, 1.4, 9.5], look: [0, 1.2, 0], fov: 42 }] },
      captions: [],
    };
  });
  return {
    meta: { title: storyboard?.title || topic || 'Toon 3D Story', duration: totalDur, fps: 30, aspect: '9:16', seed: 7 },
    style: { hero: '#E8644A', mood: 'golden_hour', rampSteps: 3, outline: { enabled: true, color: '#1b1330', scale: 1 } },
    characters: { lead: { type: 'biped', build: 'kid', skin: 'tan', hair: 'short' } },
    scenes,
  };
}

export function buildToon3dFallbackCode({
  serializedBeats = '[]',
  beats = null,
  storyboard = null,
  duration = 15,
  topic = '',
} = {}) {
  const safeBeatsJson =
    Array.isArray(beats) && beats.length > 0
      ? JSON.stringify(beats, null, 2)
      : serializedBeats || '[]';
  const resolvedTopic = String(
    topic ||
      storyboard?.title ||
      (Array.isArray(beats) ? beats.map((b) => `${b?.headline || ''} ${b?.script || ''} ${b?.visualDesc || ''}`).join(' ') : '')
  ).trim();

  return `import React from 'react';

const BEATS = ${safeBeatsJson};
const TOTAL_DURATION = ${Math.max(4, Number(duration) || 15)};
const TOPIC_TEXT = ${JSON.stringify(resolvedTopic)};

function clamp(v: number, a = 0, b = 1) {
  return Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
}
function lerp(a: number, b: number, t: number) {
  return a + (b - a) * clamp(t, 0, 1);
}
function easeInOutCubic(x: number) {
  const u = clamp(x, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}
function easeOutBack(x: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = clamp(x, 0, 1);
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}
function rnd(seed: number) {
  const f = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return f - Math.floor(f);
}

const INK = '#1B1330';

const MOOD_THEMES: Record<string, {
  skyTop: string;
  skyMid: string;
  skyBot: string;
  ridgeFar: string;
  ridgeMid: string;
  ridgeNear: string;
  groundTop: string;
  groundBot: string;
  sunColor: string;
  isNight?: boolean;
  isStorm?: boolean;
}> = {
  golden_hour: {
    skyTop: '#2B1E58',
    skyMid: '#D95B43',
    skyBot: '#FFCF6B',
    ridgeFar: '#6C4975',
    ridgeMid: '#52345E',
    ridgeNear: '#3A2349',
    groundTop: '#C98A4B',
    groundBot: '#8F5B34',
    sunColor: '#FFE57F',
  },
  noon: {
    skyTop: '#1A669E',
    skyMid: '#56B4E9',
    skyBot: '#D6F0FF',
    ridgeFar: '#7FAAC7',
    ridgeMid: '#5C88A8',
    ridgeNear: '#3F6787',
    groundTop: '#8CC152',
    groundBot: '#5E9432',
    sunColor: '#FFF59D',
  },
  storm: {
    skyTop: '#161C24',
    skyMid: '#313E4C',
    skyBot: '#5A6D7C',
    ridgeFar: '#465666',
    ridgeMid: '#344250',
    ridgeNear: '#232E3A',
    groundTop: '#4A5D5E',
    groundBot: '#2E3B3E',
    sunColor: '#B0BEC5',
    isStorm: true,
  },
  dusk: {
    skyTop: '#18112B',
    skyMid: '#7B3264',
    skyBot: '#FF8A65',
    ridgeFar: '#5D3558',
    ridgeMid: '#432444',
    ridgeNear: '#2B1630',
    groundTop: '#7D4E57',
    groundBot: '#4A2C3A',
    sunColor: '#FFAB91',
  },
  dawn: {
    skyTop: '#3B2D66',
    skyMid: '#E57399',
    skyBot: '#FFE0B2',
    ridgeFar: '#7E5E8A',
    ridgeMid: '#5E436E',
    ridgeNear: '#422D52',
    groundTop: '#9CCC65',
    groundBot: '#689F38',
    sunColor: '#FFE082',
  },
  night: {
    skyTop: '#080716',
    skyMid: '#161838',
    skyBot: '#29325C',
    ridgeFar: '#262C52',
    ridgeMid: '#1B203E',
    ridgeNear: '#12152B',
    groundTop: '#28334A',
    groundBot: '#181F30',
    sunColor: '#FFF9C4',
    isNight: true,
  },
};

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, TOTAL_DURATION);

  const sceneCount = Math.max(3, Array.isArray(BEATS) && BEATS.length > 0 ? BEATS.length : 4);
  const activeIdx =
    Array.isArray(BEATS) && BEATS.length > 0
      ? Math.max(0, BEATS.findIndex((b: any, i: number) => t >= (b.start || 0) && (t < (b.end || TOTAL_DURATION) || i === BEATS.length - 1)))
      : Math.min(sceneCount - 1, Math.floor((t / TOTAL_DURATION) * sceneCount));

  const beat = (Array.isArray(BEATS) && BEATS[activeIdx]) || {
    start: (activeIdx * TOTAL_DURATION) / sceneCount,
    end: ((activeIdx + 1) * TOTAL_DURATION) / sceneCount,
  };
  const beatStart = typeof beat.start === 'number' ? beat.start : (activeIdx * TOTAL_DURATION) / sceneCount;
  const beatEnd = typeof beat.end === 'number' ? beat.end : ((activeIdx + 1) * TOTAL_DURATION) / sceneCount;
  const beatDur = Math.max(0.6, beatEnd - beatStart);
  const localT = clamp(t - beatStart, 0, beatDur);
  const p = clamp(localT / beatDur, 0, 1);
  const easeP = easeInOutCubic(p);

  const fullText = \`\${TOPIC_TEXT} \${beat.headline || ''} \${beat.script || ''} \${beat.visualDesc || ''}\`.toLowerCase();
  const isRocket = /rocket|space|launch|mars|astronaut|orbit|moon\s+mission|galaxy/.test(fullText);
  const isCar = /\bcar\b|drive|driving|road|beach|highway|race|vehicle/.test(fullText);
  const isTemple = /temple|hanuman|spiritual|meditat|monk|sacred|india|deity|prayer/.test(fullText);
  const isRobot = /robot|ai\b|cyber|tech|machine|future|drone/.test(fullText);

  // Mood progression across beats (never static!)
  const moodOrder = isRocket
    ? ['golden_hour', 'noon', 'dusk', 'night']
    : isTemple
    ? ['dawn', 'golden_hour', 'dusk', 'night']
    : ['golden_hour', 'noon', 'storm', 'dawn'];
  const moodKey = moodOrder[activeIdx % moodOrder.length];
  const mood = MOOD_THEMES[moodKey] || MOOD_THEMES.golden_hour;

  // Distinct 3D camera choreography per beat (never repeating the same camera move!)
  // Beat 0: parallax_truck (horizontal depth sweep)
  // Beat 1: dolly (confident push-in toward hero action)
  // Beat 2: crane (vertical lift revealing scale & horizon)
  // Beat 3: orbit (simulated 3D orbital turnaround around hero)
  const shotType = activeIdx % 4;
  const camX =
    shotType === 0
      ? lerp(-85, 85, easeP)
      : shotType === 1
      ? lerp(25, -25, easeP)
      : shotType === 2
      ? Math.sin(easeP * Math.PI) * 35
      : lerp(110, -110, easeP);
  const camY =
    shotType === 2
      ? lerp(95, -75, easeP)
      : shotType === 1
      ? lerp(20, -30, easeP)
      : Math.cos(easeP * Math.PI) * 14;
  const camScale =
    shotType === 1
      ? lerp(1.0, 1.22, easeP)
      : shotType === 2
      ? lerp(1.16, 1.0, easeP)
      : shotType === 3
      ? 1.06 + Math.sin(easeP * Math.PI) * 0.08
      : lerp(1.02, 1.1, easeP);
  const shakeX = mood.isStorm ? Math.sin(t * 19) * 5 : 0;
  const shakeY = mood.isStorm ? Math.cos(t * 15) * 4 : 0;

  // True multi-layer 3D parallax offsets driven by camera travel
  const pxSky = -camX * 0.15;
  const pxFar = -camX * 0.32;
  const pxMid = -camX * 0.56;
  const pxNear = -camX * 0.82;
  const pxStage = -camX * 1.0;
  const pxFore = -camX * 1.38;

  const pyFar = -camY * 0.25;
  const pyMid = -camY * 0.45;
  const pyNear = -camY * 0.7;
  const pyStage = -camY * 1.0;

  const enterPop = localT < 0.35 ? easeOutBack(localT / 0.35) : 1;
  const blink = (t + 0.4) % 2.8 < 0.09 ? 0.12 : 1;
  const stridePhase = t * 6.5;
  const walkBob = Math.abs(Math.sin(stridePhase)) * 18;

  return (
    <svg
      viewBox="0 0 1080 1920"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      style={{ width: '100%', height: '100%', display: 'block', background: mood.skyTop, userSelect: 'none' }}
    >
      <defs>
        <linearGradient id="toonSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={mood.skyTop} />
          <stop offset="52%" stopColor={mood.skyMid} />
          <stop offset="100%" stopColor={mood.skyBot} />
        </linearGradient>

        {/* 3-Step Cel-Shaded Toon Material Ramps */}
        <linearGradient id="celHeroRed" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF9478" />
          <stop offset="38%" stopColor="#FF9478" />
          <stop offset="39%" stopColor="#E8644A" />
          <stop offset="76%" stopColor="#E8644A" />
          <stop offset="77%" stopColor="#A83823" />
          <stop offset="100%" stopColor="#A83823" />
        </linearGradient>

        <linearGradient id="celGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF0A8" />
          <stop offset="40%" stopColor="#FFF0A8" />
          <stop offset="41%" stopColor="#FFCF6B" />
          <stop offset="78%" stopColor="#FFCF6B" />
          <stop offset="79%" stopColor="#D48B28" />
          <stop offset="100%" stopColor="#D48B28" />
        </linearGradient>

        <linearGradient id="celTeal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#80E8E0" />
          <stop offset="40%" stopColor="#80E8E0" />
          <stop offset="41%" stopColor="#2FA3A3" />
          <stop offset="78%" stopColor="#2FA3A3" />
          <stop offset="79%" stopColor="#1B666B" />
          <stop offset="100%" stopColor="#1B666B" />
        </linearGradient>

        <linearGradient id="celFoliage" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#A2D96C" />
          <stop offset="42%" stopColor="#A2D96C" />
          <stop offset="43%" stopColor="#689F38" />
          <stop offset="78%" stopColor="#689F38" />
          <stop offset="79%" stopColor="#38691E" />
          <stop offset="100%" stopColor="#38691E" />
        </linearGradient>

        <linearGradient id="celGround" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={mood.groundTop} />
          <stop offset="100%" stopColor={mood.groundBot} />
        </linearGradient>

        <filter id="toonShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="10" stdDeviation="6" floodColor="#1B1330" floodOpacity="0.35" />
        </filter>
      </defs>

      {/* LAYER 0: Full-Bleed Atmospheric Sky */}
      <rect width="1080" height="1920" fill="url(#toonSky)" />

      {/* 3D Camera Rig Container */}
      <g
        transform={\`translate(\${540 + shakeX} \${1180 + shakeY}) scale(\${camScale}) translate(-540 -1180)\`}
      >
        {/* Celestial Sun / Moon & Halo (Parallax 0.15x) */}
        <g transform={\`translate(\${pxSky} \${pyFar * 0.5})\`}>
          <circle
            cx={activeIdx % 2 === 0 ? 780 : 300}
            cy={390 - activeIdx * 28}
            r="148"
            fill={mood.sunColor}
            opacity="0.22"
          />
          <circle
            cx={activeIdx % 2 === 0 ? 780 : 300}
            cy={390 - activeIdx * 28}
            r="92"
            fill={mood.sunColor}
            stroke={INK}
            strokeWidth="7"
          />
          {/* Volumetric Toon Clouds */}
          {[0, 1, 2].map((ci) => {
            const cx = ((220 + ci * 360 + t * (22 + ci * 8) + pxSky * 1.4) % 1360) - 140;
            const cy = 280 + ci * 105;
            return (
              <g key={ci} transform={\`translate(\${cx} \${cy})\`}>
                <path
                  d="M-95,28 H95 C122,28 135,-8 105,-22 C98,-58 52,-68 28,-44 C8,-74 -45,-70 -62,-36 C-92,-40 -118,-12 -95,28 Z"
                  fill="#FFF6E3"
                  stroke={INK}
                  strokeWidth="7"
                  strokeLinejoin="round"
                />
                <ellipse cx="-24" cy="-26" rx="34" ry="14" fill="#FFFFFF" opacity="0.7" />
              </g>
            );
          })}
        </g>

        {/* LAYER 1A: Far Ridge z = -140 (Parallax 0.32x) */}
        <g transform={\`translate(\${pxFar} \${pyFar})\`}>
          <path
            d="M-320,1320 L-120,940 L90,1090 L310,870 L540,1060 L790,890 L1020,1070 L1240,920 L1440,1320 Z"
            fill={mood.ridgeFar}
            stroke={INK}
            strokeWidth="5"
            strokeLinejoin="round"
          />
        </g>

        {/* LAYER 1B: Mid Ridge z = -85 (Parallax 0.56x) */}
        <g transform={\`translate(\${pxMid} \${pyMid})\`}>
          <path
            d="M-320,1360 L-160,1090 L60,1180 L270,1020 L510,1170 L740,1040 L980,1190 L1220,1060 L1440,1360 Z"
            fill={mood.ridgeMid}
            stroke={INK}
            strokeWidth="6"
            strokeLinejoin="round"
          />
        </g>

        {/* LAYER 1C: Near Ridge z = -45 (Parallax 0.82x) */}
        <g transform={\`translate(\${pxNear} \${pyNear})\`}>
          <path
            d="M-320,1410 Q-40,1160 220,1260 T760,1230 T1440,1390 L1440,1480 L-320,1480 Z"
            fill={mood.ridgeNear}
            stroke={INK}
            strokeWidth="7"
            strokeLinejoin="round"
          />
        </g>

        {/* LAYER 2: Midground World & Curved 3D Ground Plane (Parallax 1.0x) */}
        <g transform={\`translate(\${pxStage} \${pyStage})\`}>
          <path
            d="M-340,1360 Q540,1290 1420,1360 L1420,2100 L-340,2100 Z"
            fill="url(#celGround)"
            stroke={INK}
            strokeWidth="9"
          />
          {/* Perspective 3D Winding Path / Road on Ground */}
          <path
            d="M490,1325 Q420,1510 260,1960 L820,1960 Q660,1510 590,1325 Z"
            fill="#E6C28B"
            stroke={INK}
            strokeWidth="7"
            opacity="0.88"
          />

          {/* Flanking Midground Props (Strictly on Left x<220 & Right x>860 so Center Hero is 100% Unobstructed!) */}
          {[-1, 1].map((side) => {
            const tx = side === -1 ? 150 : 930;
            const sway = Math.sin(t * 2.2 + side) * 4;
            return (
              <g key={side} transform={\`translate(\${tx} 1355) rotate(\${sway})\`} filter="url(#toonShadow)">
                {isTemple && side === 1 ? (
                  /* Stepped Cel-Shaded Temple Gopuram on Right Flank */
                  <g transform="translate(0 -150)">
                    <rect x="-78" y="60" width="156" height="95" rx="8" fill="url(#celGold)" stroke={INK} strokeWidth="8" />
                    <polygon points="-92,60 92,60 66,-10 -66,-10" fill="url(#celHeroRed)" stroke={INK} strokeWidth="8" strokeLinejoin="round" />
                    <polygon points="-68,-10 68,-10 42,-75 -42,-75" fill="url(#celGold)" stroke={INK} strokeWidth="8" strokeLinejoin="round" />
                    <circle cx="0" cy="-96" r="18" fill="#FFE57F" stroke={INK} strokeWidth="6" />
                    <rect x="-24" y="92" width="48" height="63" rx="22" fill={INK} />
                  </g>
                ) : (
                  /* Stylized 3D Cel-Shaded Toon Tree */
                  <g>
                    <rect x="-22" y="-120" width="44" height="125" rx="14" fill="#8D5B4C" stroke={INK} strokeWidth="8" />
                    <circle cx="0" cy="-185" r="78" fill="url(#celFoliage)" stroke={INK} strokeWidth="8" />
                    <circle cx={side * -38} cy="-148" r="56" fill="url(#celFoliage)" stroke={INK} strokeWidth="8" />
                    <circle cx={side * 38} cy="-152" r="52" fill="url(#celFoliage)" stroke={INK} strokeWidth="8" />
                    <ellipse cx="-24" cy="-215" rx="26" ry="12" fill="#DCEDC8" opacity="0.65" transform="rotate(-18 -24 -215)" />
                  </g>
                )}
              </g>
            );
          })}

          {/* LAYER 3: Unobstructed Center Hero Action Stage (x = 540, y = 1430) */}
          {isRocket ? (
            /* Bespoke Toon 3D Rocket Launch Story */
            <g transform={\`translate(540 \${1420 - activeIdx * 110 - easeP * 160}) scale(\${enterPop})\`} filter="url(#toonShadow)">
              {/* Exhaust Plume */}
              <ellipse
                cx="0"
                cy={155 + Math.sin(t * 28) * 14}
                rx={46 + Math.sin(t * 24) * 10}
                ry={95 + Math.cos(t * 26) * 22}
                fill="url(#celGold)"
                stroke={INK}
                strokeWidth="8"
              />
              {/* Rocket Fins */}
              <path d="M-72,48 L-138,132 L-58,112 Z" fill="url(#celHeroRed)" stroke={INK} strokeWidth="10" strokeLinejoin="round" />
              <path d="M72,48 L138,132 L58,112 Z" fill="url(#celHeroRed)" stroke={INK} strokeWidth="10" strokeLinejoin="round" />
              {/* Rocket Fuselage */}
              <path
                d="M0,-210 C78,-130 92,-10 72,110 L-72,110 C-92,-10 -78,-130 0,-210 Z"
                fill="#FFF6E3"
                stroke={INK}
                strokeWidth="11"
                strokeLinejoin="round"
              />
              <path d="M0,-210 C42,-165 56,-115 62,-75 L-62,-75 C-56,-115 -42,-165 0,-210 Z" fill="url(#celHeroRed)" stroke={INK} strokeWidth="10" />
              {/* Porthole Window */}
              <circle cx="0" cy="-12" r="42" fill="url(#celTeal)" stroke={INK} strokeWidth="10" />
              <ellipse cx="-14" cy="-26" rx="14" ry="8" fill="#FFFFFF" opacity="0.8" transform="rotate(-25 -14 -26)" />
            </g>
          ) : isCar ? (
            /* Bespoke Toon 3D Car Cruiser Story */
            <g transform={\`translate(\${540 + Math.sin(t * 2.5) * 45} \${1450 - Math.abs(Math.sin(t * 7)) * 10}) scale(\${enterPop})\`} filter="url(#toonShadow)">
              <ellipse cx="0" cy="88" rx="195" ry="28" fill={INK} opacity="0.28" />
              {/* Car Body */}
              <path
                d="M-145,0 L-102,-88 C-90,-112 -64,-122 -30,-122 L62,-122 C96,-122 120,-106 136,-76 L168,0 Z"
                fill="url(#celTeal)"
                stroke={INK}
                strokeWidth="10"
                strokeLinejoin="round"
              />
              <rect x="-185" y="-6" width="370" height="84" rx="36" fill="url(#celHeroRed)" stroke={INK} strokeWidth="11" />
              <ellipse cx="-85" cy="14" rx="52" ry="12" fill="#FFFFFF" opacity="0.45" />
              {/* Spinning Toon Wheels */}
              {[-105, 105].map((wx, wi) => (
                <g key={wi} transform={\`translate(\${wx} 78) rotate(\${(t * 280) % 360})\`}>
                  <circle r="38" fill="#2B2638" stroke={INK} strokeWidth="10" />
                  <circle r="16" fill="#FFF6E3" stroke={INK} strokeWidth="6" />
                  <line x1="-16" y1="0" x2="16" y2="0" stroke={INK} strokeWidth="5" />
                </g>
              ))}
            </g>
          ) : (
            /* Articulated Toon 3D Biped Hero + Companion & Floating Story Motif */
            <g>
              {/* Projected Ground Shadow */}
              <ellipse cx={540 + lerp(-55, 55, easeP)} cy="1515" rx="92" ry="22" fill={INK} opacity="0.3" />

              {/* Hero Biped Character */}
              <g
                transform={\`translate(\${540 + lerp(-55, 55, easeP)} \${1490 - walkBob}) scale(\${enterPop})\`}
                filter="url(#toonShadow)"
              >
                {/* Legs with distance-driven walk stride */}
                <g transform={\`translate(-26 -95) rotate(\${Math.sin(stridePhase) * 24})\`}>
                  <rect x="-15" y="0" width="30" height="86" rx="14" fill="#3B4A6B" stroke={INK} strokeWidth="9" />
                  <ellipse cx="4" cy="88" rx="22" ry="13" fill={INK} />
                </g>
                <g transform={\`translate(26 -95) rotate(\${-Math.sin(stridePhase) * 24})\`}>
                  <rect x="-15" y="0" width="30" height="86" rx="14" fill="#3B4A6B" stroke={INK} strokeWidth="9" />
                  <ellipse cx="4" cy="88" rx="22" ry="13" fill={INK} />
                </g>

                {/* Cel-Shaded Tunic / Torso */}
                <path
                  d="M-58,-215 C-52,-232 52,-232 58,-215 L68,-92 C68,-78 -68,-78 -68,-92 Z"
                  fill={isRobot ? 'url(#celTeal)' : 'url(#celHeroRed)'}
                  stroke={INK}
                  strokeWidth="10"
                  strokeLinejoin="round"
                />
                <ellipse cx="-24" cy="-185" rx="16" ry="32" fill="#FFFFFF" opacity="0.32" transform="rotate(-12 -24 -185)" />

                {/* Left & Right Articulated Arms */}
                <g transform={\`translate(-62 -202) rotate(\${-Math.sin(stridePhase) * 28 + 18})\`}>
                  <rect x="-14" y="0" width="28" height="82" rx="14" fill="url(#celHeroRed)" stroke={INK} strokeWidth="9" />
                  <circle cx="0" cy="86" r="15" fill="#E8A87C" stroke={INK} strokeWidth="8" />
                </g>
                <g transform={\`translate(62 -202) rotate(\${activeIdx % 2 === 0 ? -125 + Math.sin(t * 4) * 12 : Math.sin(stridePhase) * 28 - 18})\`}>
                  <rect x="-14" y="0" width="28" height="82" rx="14" fill="url(#celHeroRed)" stroke={INK} strokeWidth="9" />
                  <circle cx="0" cy="86" r="15" fill="#E8A87C" stroke={INK} strokeWidth="8" />
                </g>

                {/* Head & Expressive Face */}
                <g transform={\`translate(0 -292) rotate(\${Math.sin(t * 2.4) * 4})\`}>
                  <circle cx="0" cy="0" r="68" fill={isRobot ? '#E2E8F0' : '#E8A87C'} stroke={INK} strokeWidth="10" />
                  {/* Hair / Turban / Helmet */}
                  <path
                    d="M-68,-14 C-72,-68 -32,-88 4,-86 C44,-88 74,-62 68,-10 C42,-36 -38,-36 -68,-14 Z"
                    fill={isTemple ? 'url(#celGold)' : INK}
                    stroke={INK}
                    strokeWidth="8"
                    strokeLinejoin="round"
                  />
                  {/* Cheeks */}
                  <ellipse cx="-34" cy="14" rx="12" ry="7" fill="#FF8A80" opacity="0.65" />
                  <ellipse cx="34" cy="14" rx="12" ry="7" fill="#FF8A80" opacity="0.65" />
                  {/* Blinking Eyes with Catchlights */}
                  <g transform={\`scale(1 \${blink})\`}>
                    <ellipse cx="-22" cy="-4" rx="8" ry="11" fill={INK} />
                    <circle cx="-25" cy="-8" r="3" fill="#FFFFFF" />
                    <ellipse cx="22" cy="-4" rx="8" ry="11" fill={INK} />
                    <circle cx="19" cy="-8" r="3" fill="#FFFFFF" />
                  </g>
                  {/* Smile */}
                  <path d="M-14,22 Q0,34 14,22" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
                </g>
              </g>

              {/* Floating Story Motif (Lantern / Glowing Orb / Kite high in the sky) */}
              <g
                transform={\`translate(\${690 + Math.sin(t * 2.1) * 45} \${760 + Math.cos(t * 1.7) * 35}) rotate(\${Math.sin(t * 2.8) * 10})\`}
                filter="url(#toonShadow)"
              >
                {isTemple ? (
                  <g>
                    <circle cx="0" cy="0" r="68" fill="#FFE57F" opacity="0.28" />
                    <rect x="-28" y="-38" width="56" height="76" rx="18" fill="url(#celGold)" stroke={INK} strokeWidth="8" />
                  </g>
                ) : (
                  <g>
                    <polygon points="0,-65 55,0 0,65 -55,0" fill="url(#celGold)" stroke={INK} strokeWidth="8" strokeLinejoin="round" />
                    <line x1="-55" y1="0" x2="55" y2="0" stroke={INK} strokeWidth="5" />
                    <line x1="0" y1="-65" x2="0" y2="65" stroke={INK} strokeWidth="5" />
                    <path
                      d={\`M0,65 Q\${25 + Math.sin(t * 6) * 22},115 \${-15 + Math.cos(t * 5) * 24},165\`}
                      fill="none"
                      stroke="url(#celHeroRed)"
                      strokeWidth="7"
                      strokeLinecap="round"
                    />
                  </g>
                )}
              </g>
            </g>
          )}
        </g>

        {/* LAYER 4: Foreground Atmospheric Particles (Parallax 1.38x — Never Blocking Center) */}
        <g transform={\`translate(\${pxFore} 0)\`}>
          {mood.isStorm
            ? Array.from({ length: 36 }).map((_, i) => {
                const rx = (rnd(i * 3.7) * 1240) - 80;
                const ry = ((rnd(i * 9.1) * 1920) + t * 980) % 1920;
                return (
                  <line
                    key={i}
                    x1={rx}
                    y1={ry}
                    x2={rx - 18}
                    y2={ry + 68}
                    stroke="#CFE8FF"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    opacity="0.55"
                  />
                );
              })
            : Array.from({ length: 24 }).map((_, i) => {
                const px = (rnd(i * 5.3) * 1180) - 50;
                const py = (rnd(i * 8.7) * 1700) + 100 + Math.sin(t * 2 + i) * 28;
                const glow = 0.35 + 0.55 * Math.abs(Math.sin(t * 2.6 + i));
                return (
                  <circle
                    key={i}
                    cx={px}
                    cy={py}
                    r={mood.isNight ? 5.5 : 4}
                    fill={mood.isNight ? '#FFE57F' : '#FFF6E3'}
                    opacity={glow}
                  />
                );
              })}
        </g>
      </g>
    </svg>
  );
}
`;
}
