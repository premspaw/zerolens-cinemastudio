// ─────────────────────────────────────────────────────────────────────────────
// CLAY 3D — deterministic fallback stage engine.
// Used when every LLM is unreachable or the clay quality gate rejects the
// LLM code AND it has no per-beat selection. Paints in the storyboard's own
// derived palette; hero/world/props change per beat (clayHeroes.js identity).
// ─────────────────────────────────────────────────────────────────────────────

export function buildClay3dFallbackCode({ serializedBeats = '[]', serializedClayPalette = '{}', duration = 15 } = {}) {
  return `import React from 'react';
import { ClayDefs, ClayText, PillCaption, ClayCounter, WaveLayer, GroundShadow, clamp, easeOutBack, easeInOut, easeOut, prog, fract, rnd, spring, scroll, drift } from './clay-kit';

const BEATS = ${serializedBeats};
const PAL = ${serializedClayPalette};
const TOTAL_DURATION = ${Number(duration) || 15};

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
    headline: 'CLAY ADVENTURE',
    script: 'Tactile handmade clay animation.',
  };

  const beatStart = beat.start || 0;
  const beatDur = Math.max(0.5, (beat.end || 3) - beatStart);
  const localT = Math.max(0, t - beatStart);
  const p = prog(t, beatStart, beatDur);

  const enterScale = p < 0.18 ? easeOutBack(p / 0.18) : 1;
  // Landing squash is a bounded sine settle window
  const settle = p >= 0.14 && p <= 0.34 ? Math.sin(((p - 0.14) / 0.2) * Math.PI) : 0;
  // Mid-beat story continuation: secondary squash & reaction at 2-3s as narration continues
  const midAction = p >= 0.36 && p <= 0.72 ? easeOut((p - 0.36) / 0.36) : p > 0.72 ? 1 : 0;
  const midSquash = p >= 0.38 && p <= 0.58 ? Math.sin(((p - 0.38) / 0.2) * Math.PI) * 0.07 : 0;
  const exitP = p > 0.86 ? (p - 0.86) / 0.14 : 0;
  const squashX = (1 + 0.13 * settle + midSquash) * (1 - 0.08 * exitP) + Math.sin(t * 5.5) * 0.03;
  const squashY = (1 - 0.13 * settle - midSquash) * (1 + 0.05 * exitP) - Math.sin(t * 5.5) * 0.03;

  const eyeBlink = (t % 2.6) < 0.09 ? 0.1 : 1;
  const breatheBob = Math.sin(t * 3.5) * 14 + (midAction > 0 ? Math.sin(t * 5.0) * 8 * midAction : 0);
  const cameraPunch = 1 + p * 0.08;

  const words = String(beat.headline || 'CLAY STORY').trim().split(/\\s+/);
  const keyWord = words[0] || 'CLAY';
  const restWords = words.slice(1).join(' ');

  const scriptText = String(beat.script || '');
  const numMatch = scriptText.match(/\\b(\\d+(?:,\\d+)?)\\b/);
  const targetNum = numMatch ? parseInt(numMatch[1].replace(/,/g, ''), 10) : 0;
  const unitLabel = ((scriptText.match(/\\b\\d[\\d,]*(?:\\.\\d+)?\\s*([A-Za-z%]{1,12})/) || [])[1] || '').toUpperCase();

  // Per-beat clay identity: hero, world and props come from the storyboard —
  // the drawn character MUST change when the beat's subject changes.
  const heroLibrary = ['honey_jar', 'rocket', 'planet', 'coin', 'heart', 'brain', 'book', 'sprout', 'robot', 'trophy', 'clock', 'shield', 'mountain'];
  const heroKey = String(beat.heroKey || (BEATS.length > 1 ? heroLibrary[activeIdx % heroLibrary.length] : 'honey_jar'));
  const world = String(beat.world || '').toLowerCase();
  const isOcean = /ocean|sea|water|river/.test(world);
  const isNight = /night|space/.test(world);
  const isForest = /forest|nature|garden/.test(world);
  const propsList = Array.isArray(beat.props) ? beat.props.slice(0, 4) : [];

  const clayFace = (
    <g>
      <circle cx="-62" cy="24" r="18" fill={PAL['--cheek']} opacity="0.85" />
      <circle cx="62" cy="24" r="18" fill={PAL['--cheek']} opacity="0.85" />
      <g transform={'scale(1 ' + eyeBlink + ')'}>
        <circle cx="-42" cy="-12" r="22" fill="#FFFFFF" stroke={PAL['--stroke']} strokeWidth="8" />
        <circle cx="-40" cy="-12" r="13" fill="#1A1030" />
        <circle cx="-45" cy="-17" r="5" fill="#FFFFFF" />
        <circle cx="42" cy="-12" r="22" fill="#FFFFFF" stroke={PAL['--stroke']} strokeWidth="8" />
        <circle cx="44" cy="-12" r="13" fill="#1A1030" />
        <circle cx="39" cy="-17" r="5" fill="#FFFFFF" />
      </g>
      <path d="M-24,38 Q0,62 24,38" fill="none" stroke={PAL['--stroke']} strokeWidth="10" strokeLinecap="round" />
      <path d="M-58,-42 Q-42,-54 -26,-44" fill="none" stroke={PAL['--stroke']} strokeWidth="9" strokeLinecap="round" transform={'translate(0 ' + (-p * 6) + ')'} />
      <path d="M26,-44 Q42,-54 58,-42" fill="none" stroke={PAL['--stroke']} strokeWidth="9" strokeLinecap="round" transform={'translate(0 ' + (-p * 6) + ')'} />
    </g>
  );

  const wheelRot = (t * 240) % 360;
  const flame = 1 + Math.sin(t * 22) * 0.22;
  const heroBody = (() => {
    switch (heroKey) {
      case 'coin':
        return (<g><circle r="132" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="14" /><circle r="96" fill="none" stroke={PAL['--stroke']} strokeWidth="7" strokeDasharray="4 14" strokeLinecap="round" /><path d="M0,-58 L14,-20 L54,-18 L22,6 L34,44 L0,20 L-34,44 L-22,6 L-54,-18 L-14,-20 Z" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="7" strokeLinejoin="round" /><g transform="translate(0 58) scale(0.72)">{clayFace}</g></g>);
      case 'heart':
        return (<g><path d="M0,120 C-150,30 -132,-96 -58,-110 C-24,-116 -4,-92 0,-70 C4,-92 24,-116 58,-110 C132,-96 150,30 0,120 Z" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="13" strokeLinejoin="round" /><ellipse cx="-52" cy="-58" rx="30" ry="16" fill="#FFFFFF" opacity="0.5" transform="rotate(-24 -52 -58)" /><g transform={'translate(0 -6) scale(' + (1 + Math.sin(t * 7) * 0.03) + ')'}>{clayFace}</g></g>);
      case 'brain':
        return (<g><ellipse rx="140" ry="112" fill={PAL['--cheek']} stroke={PAL['--stroke']} strokeWidth="13" /><path d="M-90,-40 Q-40,-76 0,-42 Q40,-80 88,-38 M-100,18 Q-52,-8 -12,16 Q34,-12 96,14 M-58,66 Q-16,40 30,64" fill="none" stroke={PAL['--stroke']} strokeWidth="9" strokeLinecap="round" opacity="0.55" /><ellipse cx="-48" cy="-52" rx="34" ry="18" fill="#FFFFFF" opacity="0.45" transform="rotate(-22 -48 -52)" /><g transform="translate(0 26) scale(0.78)">{clayFace}</g></g>);
      case 'planet':
        return (<g><circle r="108" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="13" /><ellipse rx="168" ry="42" fill="none" stroke="url(#clayPropGrad)" strokeWidth="20" transform="rotate(-14)" opacity="0.9" /><circle cx="-38" cy="-34" r="17" fill={PAL['--hero-dark']} opacity="0.5" /><circle cx="30" cy="30" r="12" fill={PAL['--hero-dark']} opacity="0.45" /><g transform="translate(0 2) scale(0.8)">{clayFace}</g></g>);
      case 'rocket':
        return (<g><path d={'M0,' + (-148 - Math.sin(t * 9) * 5) + ' C52,-92 62,-10 48,78 L-48,78 C-62,-10 -52,-92 0,-148 Z'} fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="13" strokeLinejoin="round" /><circle cy="-42" r="34" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="10" /><path d="M-48,52 L-92,116 L-46,108 Z" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="10" strokeLinejoin="round" /><path d="M48,52 L92,116 L46,108 Z" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="10" strokeLinejoin="round" /><g transform={'translate(0 118) scale(1 ' + flame + ')'}><path d="M-24,0 Q0,64 24,0 Q0,16 -24,0 Z" fill={PAL['--accent']} stroke={PAL['--stroke']} strokeWidth="7" strokeLinejoin="round" /></g><g transform="translate(0 -42) scale(0.5)">{clayFace}</g></g>);
      case 'book':
        return (<g><rect x="-118" y="-96" width="236" height="196" rx="26" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="13" /><rect x="-88" y="-96" width="176" height="196" rx="18" fill={PAL['--cream']} stroke={PAL['--stroke']} strokeWidth="8" /><path d="M-58,-48 H58 M-58,-8 H58 M-58,32 H34" stroke={PAL['--stroke']} strokeWidth="8" strokeLinecap="round" opacity="0.5" /><g transform="translate(0 58) scale(0.55)">{clayFace}</g></g>);
      case 'sprout':
        return (<g><path d="M-86,58 H86 L68,142 H-68 Z" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="12" strokeLinejoin="round" /><path d="M0,58 C0,8 -6,-22 -34,-52" fill="none" stroke={PAL['--hero-dark']} strokeWidth="13" strokeLinecap="round" /><path d="M-2,8 C6,-30 34,-48 66,-46 C64,-12 40,8 -2,8 Z" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="9" strokeLinejoin="round" transform={'rotate(' + (Math.sin(t * 2.6) * 5) + ')'} /><path d="M-4,-16 C-14,-48 -40,-62 -68,-58 C-64,-26 -42,-10 -4,-16 Z" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="9" strokeLinejoin="round" transform={'rotate(' + (-Math.sin(t * 2.6) * 5) + ')'} /><g transform="translate(0 96) scale(0.58)">{clayFace}</g></g>);
      case 'cloud':
        return (<g><ellipse rx="128" ry="76" fill="url(#clayCloudGrad)" stroke={PAL['--stroke']} strokeWidth="12" /><ellipse cx="-62" cy="22" rx="76" ry="50" fill="url(#clayCloudGrad)" /><ellipse cx="64" cy="20" rx="80" ry="54" fill="url(#clayCloudGrad)" /><g transform="translate(0 2) scale(0.85)">{clayFace}</g></g>);
      case 'robot':
        return (<g><line x1="0" y1="-118" x2="0" y2="-78" stroke={PAL['--stroke']} strokeWidth="11" strokeLinecap="round" /><circle cy="-128" r="15" fill={PAL['--accent']} stroke={PAL['--stroke']} strokeWidth="7" opacity={0.55 + 0.45 * Math.abs(Math.sin(t * 3))} /><rect x="-32" y="-66" width="20" height="52" rx="9" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="8" /><rect x="12" y="-66" width="20" height="52" rx="9" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="8" /><rect x="-108" y="-82" width="216" height="168" rx="42" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="13" />{clayFace}</g>);
      case 'trophy':
        return (<g><path d="M-84,-96 H84 V-8 C84,52 46,82 0,82 C-46,82 -84,52 -84,-8 Z" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="13" strokeLinejoin="round" /><path d="M-84,-72 C-138,-66 -136,4 -80,10 M84,-72 C138,-66 136,4 80,10" fill="none" stroke={PAL['--stroke']} strokeWidth="13" /><rect x="-18" y="82" width="36" height="32" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="9" /><rect x="-58" y="112" width="116" height="28" rx="12" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="9" /><g transform="translate(0 -22) scale(0.72)">{clayFace}</g></g>);
      case 'clock':
        return (<g><circle r="126" fill={PAL['--cream']} stroke={PAL['--stroke']} strokeWidth="14" /><circle r="104" fill="none" stroke="url(#clayHeroGrad)" strokeWidth="16" /><g transform={'rotate(' + ((t * 30) % 360) + ')'}><line x1="0" y1="0" x2="0" y2="-72" stroke={PAL['--stroke']} strokeWidth="11" strokeLinecap="round" /></g><g transform={'rotate(' + ((t * 5) % 360) + ')'}><line x1="0" y1="0" x2="52" y2="0" stroke={PAL['--accent-dark']} strokeWidth="9" strokeLinecap="round" /></g><circle r="13" fill={PAL['--accent']} stroke={PAL['--stroke']} strokeWidth="6" /><g transform="translate(0 52) scale(0.5)">{clayFace}</g></g>);
      case 'temple_stone':
        return (<g><rect x="-122" y="66" width="244" height="42" rx="14" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="11" /><rect x="-96" y="-58" width="46" height="128" rx="14" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="11" /><rect x="50" y="-58" width="46" height="128" rx="14" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="11" /><path d="M-128,-58 L0,-128 L128,-58 Z" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="11" strokeLinejoin="round" /><circle cy="-66" r="17" fill={PAL['--accent']} stroke={PAL['--stroke']} strokeWidth="7" /><g transform="translate(0 6) scale(0.66)">{clayFace}</g></g>);
      case 'shield':
        return (<g><path d="M0,-128 C42,-102 84,-98 108,-104 C112,-30 92,72 0,132 C-92,72 -112,-30 -108,-104 C-84,-98 -42,-102 0,-128 Z" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="13" strokeLinejoin="round" /><path d="M-52,2 L-14,42 L58,-38" fill="none" stroke={PAL['--cream']} strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" /><g transform="translate(0 -56) scale(0.55)">{clayFace}</g></g>);
      case 'battery':
        return (<g><rect x="-116" y="-72" width="208" height="150" rx="34" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="13" /><rect x="92" y="-34" width="30" height="74" rx="12" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="10" /><rect x="-94" y="-50" width={Math.max(14, 164 * p)} height="106" rx="24" fill="url(#clayPropGrad)" opacity="0.75" /><g transform="translate(-8 2) scale(0.7)">{clayFace}</g></g>);
      case 'magnifying_glass':
        return (<g><circle r="104" fill={PAL['--cream']} opacity="0.92" stroke={PAL['--stroke']} strokeWidth="14" /><ellipse cx="-34" cy="-38" rx="38" ry="20" fill="#FFFFFF" opacity="0.7" transform="rotate(-24 -34 -38)" /><line x1="72" y1="76" x2="138" y2="142" stroke={PAL['--stroke']} strokeWidth="26" strokeLinecap="round" /><g transform="scale(0.78)">{clayFace}</g></g>);
      case 'mountain':
        return (<g><path d="M-148,108 L-40,-96 L28,8 L66,-52 L148,108 Z" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="13" strokeLinejoin="round" /><path d="M-40,-96 L-12,-48 L-28,-30 L-44,-48 L-58,-28 Z" fill={PAL['--cream']} stroke={PAL['--stroke']} strokeWidth="7" strokeLinejoin="round" /><g transform="translate(-6 44) scale(0.62)">{clayFace}</g></g>);
      case 'water_drop':
        return (<g><path d="M0,-138 C52,-62 92,-6 92,44 C92,102 52,132 0,132 C-52,132 -92,102 -92,44 C-92,-6 -52,-62 0,-138 Z" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="13" strokeLinejoin="round" /><ellipse cx="-32" cy="6" rx="17" ry="30" fill="#FFFFFF" opacity="0.5" transform="rotate(14 -32 6)" /><g transform="translate(0 34) scale(0.78)">{clayFace}</g></g>);
      case 'warrior_deity':
        return (<g><rect x="-84" y="-40" width="168" height="176" rx="58" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="13" /><path d="M-64,-38 L-38,-116 L0,-78 L38,-116 L64,-38 Z" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="10" strokeLinejoin="round" /><circle cy="-128" r="15" fill={PAL['--accent']} stroke={PAL['--stroke']} strokeWidth="6" /><path d="M132,-96 L132,42" stroke={PAL['--stroke']} strokeWidth="14" strokeLinecap="round" /><circle cx="132" cy="-116" r="42" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="11" /><g transform="translate(-8 22) scale(0.82)">{clayFace}</g></g>);
      case 'car_driver':
        return (<g><path d="M-118,6 L-88,-58 C-80,-76 -62,-84 -38,-84 L44,-84 C70,-84 86,-72 98,-48 L124,6 Z" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="12" strokeLinejoin="round" /><rect x="-142" y="2" width="284" height="66" rx="30" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="12" /><g transform={'translate(-78 70) rotate(' + wheelRot + ')'}><circle r="27" fill={PAL['--stroke']} /><circle r="11" fill={PAL['--cream']} /></g><g transform={'translate(78 70) rotate(' + wheelRot + ')'}><circle r="27" fill={PAL['--stroke']} /><circle r="11" fill={PAL['--cream']} /></g><g transform="translate(0 -38) scale(0.55)">{clayFace}</g></g>);
      case 'cat':
        return (<g><path d={'M84,44 Q138,26 128,' + (-34 + Math.sin(t * 3.2) * 12)} fill="none" stroke={PAL['--hero-dark']} strokeWidth="17" strokeLinecap="round" /><circle r="104" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="13" /><path d="M-84,-62 L-98,-138 L-34,-92 Z" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="11" strokeLinejoin="round" /><path d="M84,-62 L98,-138 L34,-92 Z" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="11" strokeLinejoin="round" /><path d="M-138,10 L-84,20 M-134,36 L-84,36 M138,10 L84,20 M134,36 L84,36" stroke={PAL['--stroke']} strokeWidth="6" strokeLinecap="round" />{clayFace}</g>);
      case 'fish':
        return (<g><path d={'M-82,0 L' + (-168 + Math.sin(t * 6) * 14) + ',-54 L' + (-168 + Math.sin(t * 6) * 14) + ',54 Z'} fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="11" strokeLinejoin="round" /><ellipse rx="118" ry="80" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="13" /><path d="M-16,-76 Q12,-108 44,-78 Q14,-60 -16,-76 Z" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="9" strokeLinejoin="round" /><circle cx="58" cy="-16" r="17" fill="#FFFFFF" stroke={PAL['--stroke']} strokeWidth="7" /><circle cx="61" cy="-16" r="8" fill="#1A1030" /><path d="M84,16 Q96,26 106,14" fill="none" stroke={PAL['--stroke']} strokeWidth="8" strokeLinecap="round" /><circle cx="-38" cy="-34" r="9" fill={PAL['--cream']} opacity="0.7" /><circle cx="-62" cy="-58" r="6" fill={PAL['--cream']} opacity="0.55" /></g>);
      case 'bird':
        return (<g><path d={'M-82,4 Q-142,' + (-38 + Math.sin(t * 7) * 26) + ' -122,44 Q-88,50 -72,32 Z'} fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="10" strokeLinejoin="round" /><ellipse rx="94" ry="106" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="13" /><ellipse cy="46" rx="52" ry="56" fill={PAL['--cream']} opacity="0.88" /><path d="M-16,-100 Q2,-136 22,-104 Q4,-92 -16,-100 Z" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="9" strokeLinejoin="round" /><path d="M-20,-2 L20,-2 L0,24 Z" fill={PAL['--accent']} stroke={PAL['--stroke']} strokeWidth="7" strokeLinejoin="round" /><g transform="translate(0 -34) scale(0.8)">{clayFace}</g></g>);
      case 'elephant':
        return (<g><ellipse cx="-108" cy="-8" rx="46" ry="66" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="11" /><ellipse cx="108" cy="-8" rx="46" ry="66" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="11" /><circle r="100" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="13" /><path d={'M-14,34 Q' + (-6 + Math.sin(t * 2.6) * 12) + ',96 14,' + (128 + Math.sin(t * 2.6) * 8)} fill="none" stroke={PAL['--hero-dark']} strokeWidth="24" strokeLinecap="round" /><g transform="translate(0 -26) scale(0.82)">{clayFace}</g></g>);
      default:
        // honey_jar + any bespoke heroKey: a proper clay jar character.
        return (<g><path d="M-104,-72 H104 L88,118 C86,142 66,154 40,154 L-40,154 C-66,154 -86,142 -88,118 Z" fill="url(#clayHeroGrad)" stroke={PAL['--stroke']} strokeWidth="13" strokeLinejoin="round" /><rect x="-116" y="-108" width="232" height="42" rx="20" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="11" /><path d="M-70,-66 C-58,-30 -66,8 -52,34 C-38,8 -48,-28 -36,-66" fill={PAL['--cream']} opacity="0.4" /><g transform="translate(0 18) scale(0.85)">{clayFace}</g></g>);
    }
  })();

  return (
    <svg
      viewBox="0 0 1080 1920"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      style={{ background: PAL['--sky-top'], width: '100%', height: '100%', display: 'block' }}
    >
      <ClayDefs />
      <defs>
        <radialGradient id="skyGrad" cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor={PAL['--sky-top']} />
          <stop offset="65%" stopColor={PAL['--sky-bot']} />
          <stop offset="100%" stopColor={PAL['--ground-top']} />
        </radialGradient>
        <radialGradient id="clayHeroGrad" cx="32%" cy="26%" r="68%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="28%" stopColor={PAL['--hero-light']} />
          <stop offset="62%" stopColor={PAL['--hero-mid']} />
          <stop offset="100%" stopColor={PAL['--hero-dark']} />
        </radialGradient>
        <radialGradient id="clayPropGrad" cx="30%" cy="25%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="35%" stopColor={PAL['--accent']} />
          <stop offset="100%" stopColor={PAL['--accent-dark']} />
        </radialGradient>
        <radialGradient id="clayCloudGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="60%" stopColor="#F4F8FB" />
          <stop offset="100%" stopColor="#CFDCE8" />
        </radialGradient>
      </defs>

      <rect width="1080" height="1920" fill="url(#skyGrad)" />
      {/* Per-beat stage variation: tint + sun/moon travel so the world itself
          changes with the story beat, not only the hero on stage. */}
      <rect width="1080" height="1920" fill={activeIdx % 2 ? PAL['--accent'] : PAL['--ground-bot']} opacity={0.05 + (activeIdx % 3) * 0.03} />
      <circle cx={170 + (activeIdx % 5) * 185} cy={300 - (activeIdx % 3) * 60} r={isNight ? 62 : 84} fill={isNight ? PAL['--cream'] : PAL['--accent']} opacity={isNight ? 0.9 : 0.55} stroke={PAL['--stroke']} strokeWidth="9" />

      <g transform={\`translate(\${540 * (1 - cameraPunch)} \${960 * (1 - cameraPunch)}) scale(\${cameraPunch})\`}>
        {[0, 1, 2].map((i) => {
          const cx = drift(t, 220 + i * 360, 24 + i * 12, 1080, 220);
          const cy = 210 + i * 110;
          return (
            <g key={i} transform={\`translate(\${cx} \${cy})\`} filter="url(#softShadow)">
              <ellipse cx="0" cy="0" rx="90" ry="46" fill="url(#clayCloudGrad)" stroke="#3E2723" strokeWidth="10" />
              <ellipse cx="-45" cy="10" rx="60" ry="36" fill="url(#clayCloudGrad)" />
              <ellipse cx="45" cy="8" rx="65" ry="38" fill="url(#clayCloudGrad)" />
            </g>
          );
        })}

        {isNight && [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <circle key={'star' + i} cx={90 + rnd(i * 3 + activeIdx) * 900} cy={90 + rnd(i * 7 + 2) * 620} r={5 + rnd(i + 11) * 6} fill="#FFFFFF" opacity={0.45 + 0.4 * Math.abs(Math.sin(t * 1.6 + i))} />
        ))}

        {isOcean ? (
          <g>
            {/* Sunny beach sky & distant island */}
            <path d="M580,1360 Q760,1240 960,1360 Z" fill="#4DB6AC" stroke={PAL['--stroke']} strokeWidth="10" opacity="0.85" />
            {/* Rolling turquoise clay ocean waves */}
            <WaveLayer t={t} y={1360} speed={44} fill="#26C6DA" stroke={PAL['--stroke']} />
            <WaveLayer t={t} y={1435} speed={68} fill="#00ACC1" stroke={PAL['--stroke']} />
            {/* Golden sandy clay beach shoreline & road */}
            <path d="M-40,1490 Q540,1435 1120,1495 L1120,1960 L-40,1960 Z" fill="#FFE082" stroke={PAL['--stroke']} strokeWidth="14" filter="url(#softShadow)" />
            <path d="M-40,1610 Q540,1565 1120,1625 L1120,1960 L-40,1960 Z" fill="#FFCA28" stroke={PAL['--stroke']} strokeWidth="12" />
            {/* Swaying clay palm trees on the beach */}
            {[-1, 1].map((side, idx) => {
              const sway = Math.sin(t * 2.4 + idx) * 6;
              const tx = side === -1 ? 155 : 925;
              return (
                <g key={'palm' + side} transform={\`translate(\${tx} 1475) rotate(\${sway})\`} filter="url(#softShadow)">
                  <path d={\`M0,0 Q\${side * -18},-130 \${side * -8},-250\`} fill="none" stroke="#8D6E63" strokeWidth="28" strokeLinecap="round" />
                  <path d={\`M0,0 Q\${side * -18},-130 \${side * -8},-250\`} fill="none" stroke={PAL['--stroke']} strokeWidth="8" strokeLinecap="round" opacity="0.35" />
                  <g transform={\`translate(\${side * -8} -255)\`}>
                    <path d="M0,0 Q-95,-35 -135,25 Q-65,10 0,0 Z" fill="#66BB6A" stroke={PAL['--stroke']} strokeWidth="9" strokeLinejoin="round" />
                    <path d="M0,0 Q95,-35 135,25 Q65,10 0,0 Z" fill="#43A047" stroke={PAL['--stroke']} strokeWidth="9" strokeLinejoin="round" />
                    <path d="M0,0 Q-55,-95 -110,-60 Q-45,-35 0,0 Z" fill="#81C784" stroke={PAL['--stroke']} strokeWidth="9" strokeLinejoin="round" />
                    <path d="M0,0 Q55,-95 110,-60 Q45,-35 0,0 Z" fill="#66BB6A" stroke={PAL['--stroke']} strokeWidth="9" strokeLinejoin="round" />
                    <circle cx="-12" cy="14" r="14" fill="#5D4037" stroke={PAL['--stroke']} strokeWidth="6" />
                    <circle cx="14" cy="12" r="13" fill="#5D4037" stroke={PAL['--stroke']} strokeWidth="6" />
                  </g>
                </g>
              );
            })}
            {/* Clay beach ball & starfish on the sand */}
            <g transform={\`translate(\${280 + Math.sin(t * 3) * 18} 1555) rotate(\${t * 55})\`}>
              <circle r="28" fill="#FF7043" stroke={PAL['--stroke']} strokeWidth="8" />
              <path d="M-28,0 Q0,-18 28,0" fill="none" stroke="#FFF" strokeWidth="7" />
            </g>
          </g>
        ) : (
          <g>
            {/* Multi-beat diorama scene switching: background scenery evolves per beat */}
            {activeIdx % 4 === 0 ? (
              /* Scene 0: Cozy workshop / room diorama with clay table and shelf */
              <g>
                <path d="M-40,1480 Q540,1420 1120,1480 L1120,1960 L-40,1960 Z" fill={PAL['--ground-top']} stroke={PAL['--stroke']} strokeWidth="14" filter="url(#softShadow)" />
                <path d="M-40,1640 Q540,1570 1120,1640 L1120,1960 L-40,1960 Z" fill={PAL['--ground-bot']} stroke={PAL['--stroke']} strokeWidth="12" />
                <rect x="140" y="820" width="180" height="24" rx="10" fill={PAL['--hero-mid']} stroke={PAL['--stroke']} strokeWidth="8" filter="url(#softShadow)" />
                <rect x="760" y="780" width="190" height="24" rx="10" fill={PAL['--hero-mid']} stroke={PAL['--stroke']} strokeWidth="8" filter="url(#softShadow)" />
              </g>
            ) : activeIdx % 4 === 1 ? (
              /* Scene 1: Outdoors rolling hills diorama with clay trees & winding trail */
              <g>
                <path d="M-40,1440 Q340,1360 1120,1490 L1120,1960 L-40,1960 Z" fill={PAL['--ground-top']} stroke={PAL['--stroke']} strokeWidth="14" filter="url(#softShadow)" />
                <path d="M-40,1620 Q680,1540 1120,1660 L1120,1960 L-40,1960 Z" fill={PAL['--ground-bot']} stroke={PAL['--stroke']} strokeWidth="12" />
                {[-1, 1].map((side) => (
                  <g key={'tree' + side} transform={'translate(' + (540 + side * 380) + ' 1430)'}>
                    <rect x="-13" y="-30" width="26" height="72" rx="10" fill={PAL['--hero-dark']} stroke={PAL['--stroke']} strokeWidth="7" />
                    <circle cy="-86" r="66" fill={PAL['--accent']} stroke={PAL['--stroke']} strokeWidth="10" />
                    <circle cx={side * -34} cy="-52" r="42" fill={PAL['--accent-dark']} stroke={PAL['--stroke']} strokeWidth="9" />
                  </g>
                ))}
              </g>
            ) : activeIdx % 4 === 2 ? (
              /* Scene 2: Theatrical stage pedestal diorama with spotlight arch */
              <g>
                <path d="M-40,1500 Q540,1460 1120,1500 L1120,1960 L-40,1960 Z" fill={PAL['--ground-top']} stroke={PAL['--stroke']} strokeWidth="14" filter="url(#softShadow)" />
                <ellipse cx="540" cy="1440" rx="360" ry="110" fill={PAL['--ground-bot']} stroke={PAL['--stroke']} strokeWidth="12" filter="url(#softShadow)" />
                <circle cx="540" cy="420" r="280" fill="none" stroke={PAL['--cream']} strokeWidth="16" strokeDasharray="18 22" opacity="0.3" />
              </g>
            ) : (
              /* Scene 3: Majestic mountain peak / celestial diorama */
              <g>
                <polygon points="120,1560 380,1320 640,1560" fill={PAL['--hero-dark']} stroke={PAL['--stroke']} strokeWidth="12" filter="url(#softShadow)" />
                <polygon points="520,1560 760,1280 1000,1560" fill={PAL['--ground-bot']} stroke={PAL['--stroke']} strokeWidth="12" filter="url(#softShadow)" />
                <path d="M-40,1520 Q540,1470 1120,1520 L1120,1960 L-40,1960 Z" fill={PAL['--ground-top']} stroke={PAL['--stroke']} strokeWidth="14" />
              </g>
            )}
          </g>
        )}

        <GroundShadow x={heroKey === 'car_driver' ? 300 + p * 480 : 540} y={heroKey === 'car_driver' ? 1525 : 1452} w={heroKey === 'car_driver' ? 240 : 180} height={Math.max(0, -breatheBob)} />

        {heroKey === 'car_driver' && [0, 1, 2].map((pi) => {
          const puffAge = (t * 2.2 + pi * 0.33) % 1;
          const puffX = (300 + p * 480) - 165 - puffAge * 120;
          const puffY = 1455 - puffAge * 45 + Math.sin(t * 5 + pi) * 8;
          return (
            <circle
              key={'puff' + pi}
              cx={puffX}
              cy={puffY}
              r={18 + puffAge * 22}
              fill="url(#clayCloudGrad)"
              stroke={PAL['--stroke']}
              strokeWidth="6"
              opacity={Math.max(0, 0.78 * (1 - puffAge))}
            />
          );
        })}

        <g
          transform={
            heroKey === 'car_driver'
              ? \`translate(\${300 + p * 480} \${1415 + breatheBob * 0.45 - (activeIdx % 2 === 1 ? Math.sin(p * Math.PI) * 130 : 0)}) rotate(\${activeIdx % 2 === 1 ? Math.cos(p * Math.PI) * -10 : Math.sin(t * 6) * 1.8}) scale(\${enterScale * squashX * 1.25} \${enterScale * squashY * 1.25})\`
              : \`translate(540 \${1180 + breatheBob - exitP * 160}) scale(\${enterScale * squashX} \${enterScale * squashY})\`
          }
          opacity={1 - exitP * 0.85}
          filter="url(#softShadow)"
        >
          {heroBody}
        </g>

        {propsList.map((propName, i) => {
          const cue = Array.isArray(beat.motionBeats) && beat.motionBeats[i + 1];
          const cueDelay = cue && typeof cue.startSec === 'number' ? cue.startSec : (0.28 + i * 0.14) * beatDur;
          if (localT < cueDelay) return null;
          const propPop = easeOutBack(clamp((localT - cueDelay) / 0.45, 0, 1));
          const px = 268 + i * 180 + Math.sin(t * 2.1 + i * 1.7) * 22;
          const py = 920 + (i % 2) * 190 + Math.cos(t * 1.8 + i) * 18;
          return (
            <g key={'prop' + i} transform={\`translate(\${px} \${py}) scale(\${propPop})\`} opacity={propPop} filter="url(#softShadow)">
              {i % 3 === 0 ? <circle r="34" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="10" /> : i % 3 === 1 ? <path d="M0,-40 L11,-12 L40,-10 L17,8 L25,38 L0,20 L-25,38 L-17,8 L-40,-10 L-11,-12 Z" fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="7" strokeLinejoin="round" /> : <rect x="-28" y="-28" width="56" height="56" rx="14" transform={'rotate(' + (t * 24 + i * 40) + ')'} fill="url(#clayPropGrad)" stroke={PAL['--stroke']} strokeWidth="9" />}
              <ellipse cx="-10" cy="-12" rx="11" ry="6" fill="#FFFFFF" opacity="0.6" transform="rotate(-20 -10 -12)" />
            </g>
          );
        })}

        <g transform="translate(540 440)">
          <PillCaption x={0} y={0} size={110} text={keyWord} pill={PAL['--accent']} pillStroke={PAL['--accent-dark']} />
          {restWords ? (
            <ClayText x={0} y={150} size={88}>{restWords}</ClayText>
          ) : null}
        </g>

        {targetNum > 0 && (
          <ClayCounter x={540} y={1580} label={unitLabel} p={p} target={targetNum} fill={PAL['--hero-mid']} />
        )}

        <ClayText x={540} y={1760} size={48} fill="#FFF6E8" stroke="#3E2723">
          {beat.script ? beat.script.slice(0, 48) : 'ZeroLens Tactile Clay Engine'}
        </ClayText>
      </g>
    </svg>
  );
}`;
}
