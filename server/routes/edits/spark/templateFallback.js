// ─────────────────────────────────────────────────────────────────────────────
// PIPELINE A — TEMPLATE RICH FALLBACK SPARK CODE GENERATOR
// Fallback generator when all external LLMs are unreachable, ensuring every
// template (clay3d, paperCut, anime, blackNeon, cutout, glass, minimal,
// paperCard) renders a distinct, contract-valid, 60fps TSX animation.
// ─────────────────────────────────────────────────────────────────────────────
import { PIPELINE_A_TEMPLATES } from './templateDefinitions.js';
import { generateTemplatePalette, buildClayReelHtml } from '../../clayPipelineRenderer.js';
import { buildClay3dFallbackCode } from '../templates/clay3d/clayFallback.js';
import { buildStickmanFallbackCode } from '../templates/stickman/stickmanFallback.js';
import { getTemplateManifest } from '../templates/templateManifests.js';
import { validateWonderStoryboard } from './wonderStoryboard.js';
import { detectTopicFlags, getFallbackCenterStageJsx } from './fallbackHeroThemes.js';
import {
  buildProceduralFallbackCode,
  buildPaperCutFallbackCode,
  buildPaperCardFallbackCode,
  buildCutoutFallbackCode,
  buildAnimeFallbackCode,
  buildBlackNeonFallbackCode,
  buildMinimalFallbackCode,
  buildGlassFallbackCode,
  buildImageStoryFallbackCode,
} from './skillFormatFallbacks.js';

export function buildTemplateRichFallbackSparkCode({ storyboard, beats = [], format = 'paperCard', duration = 15, theme, characterBible = null }) {
  const resolvedFormat = format && format !== 'auto' ? format : storyboard?.format || 'paperCard';
  const activeTheme = theme || storyboard?.theme || PIPELINE_A_TEMPLATES[resolvedFormat] || PIPELINE_A_TEMPLATES.paperCard;
  const serializedBeats = JSON.stringify(beats, null, 2);
  const serializedTheme = JSON.stringify(activeTheme, null, 2);
  // Clay fallback must paint in the storyboard's own derived palette — never
  // a hardcoded cream/orange set that makes every topic look identical.
  const clayPalette =
    storyboard?.palette ||
    generateTemplatePalette('clay3d', storyboard?.analysis?.palette_seed || '#F4A23A', storyboard?.analysis?.mood || 'warm', storyboard?.title || '');
  const serializedClayPalette = JSON.stringify(clayPalette);

  const bible = characterBible || storyboard?.characterBible || null;
  const topicLower = `${storyboard?.title || ''} ${JSON.stringify(beats)} ${bible?.characterName || ''}`.toLowerCase();
  const topics = detectTopicFlags(topicLower);

  if (resolvedFormat === 'clay3d') {
    return buildClay3dFallbackCode({ serializedBeats, serializedClayPalette, duration });
  }
  if (resolvedFormat === 'stickman') {
    return buildStickmanFallbackCode({ serializedBeats, beats, storyboard, duration, topic: storyboard?.title || '' });
  }
  if (resolvedFormat === 'procedural') {
    return buildProceduralFallbackCode({ serializedBeats, duration });
  }
  if (resolvedFormat === 'paperCut') {
    return buildPaperCutFallbackCode({ serializedBeats, duration });
  }
  if (resolvedFormat === 'paperCard') {
    return buildPaperCardFallbackCode({ serializedBeats, duration });
  }
  if (resolvedFormat === 'cutout') {
    return buildCutoutFallbackCode({ serializedBeats, duration });
  }
  if (resolvedFormat === 'anime') {
    return buildAnimeFallbackCode({ serializedBeats, duration });
  }
  if (resolvedFormat === 'blackNeon') {
    return buildBlackNeonFallbackCode({ serializedBeats, duration });
  }
  if (resolvedFormat === 'minimal') {
    return buildMinimalFallbackCode({ serializedBeats, duration });
  }
  if (resolvedFormat === 'glass') {
    return buildGlassFallbackCode({ serializedBeats, duration });
  }
  if (resolvedFormat === 'imageStory') {
    return buildImageStoryFallbackCode({ serializedBeats, duration });
  }
  const customManifest = getTemplateManifest(resolvedFormat);
  if (customManifest?.fallbackBuilder) {
    return customManifest.fallbackBuilder({ serializedBeats, beats, storyboard, duration, topic: storyboard?.title || '' });
  }
  return `import React from 'react';

const BEATS = ${serializedBeats};
const THEME = ${serializedTheme};
const FORMAT = ${JSON.stringify(resolvedFormat)};
const TOTAL_DURATION = ${Number(duration) || 15};
const IS_HANUMAN = ${topics.isHanuman};
const IS_ASTRONAUT = ${topics.isAstronaut};
const IS_EGYPTIAN = ${topics.isEgyptian};
const IS_CAR = ${topics.isCar};
const IS_TECH = ${topics.isTech};
const IS_FINANCE = ${topics.isFinance};
const IS_NATURE = ${topics.isNature};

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
  const activeIdx = Math.max(
    0,
    BEATS.findIndex((b: any, i: number) => t >= b.start && (t < b.end || i === BEATS.length - 1))
  );
  const beat = BEATS[activeIdx] || BEATS[0] || {
    id: 1,
    start: 0,
    end: TOTAL_DURATION,
    headline: 'VISUAL STORY',
    script: 'Crafted by ZeroLens Studio.',
    label: 'SCENE 01',
  };

  const beatDur = Math.max(0.5, (beat.end || 3) - (beat.start || 0));
  const localT = Math.max(0, t - (beat.start || 0));
  const progress = clamp(localT / beatDur, 0, 1);
  const enter = easeOutBack(clamp(localT / 0.45, 0, 1));
  const midAction = clamp((progress - 0.28) / 0.35, 0, 1);
  const midActionEase = easeOutBack(midAction);
  const motionBeats = Array.isArray(beat.motionBeats) ? beat.motionBeats : [];
  const cueTime1 = (beat.start || 0) + (motionBeats[0]?.startSec ?? 0.8);
  const cueTime2 = (beat.start || 0) + (motionBeats[1]?.startSec ?? 2.0);
  const cueTime3 = (beat.start || 0) + (motionBeats[2]?.startSec ?? 3.4);
  const isCue1 = t >= cueTime1;
  const isCue2 = t >= cueTime2;
  const isCue3 = t >= cueTime3;
  const exit = clamp((beatDur - localT) / 0.28, 0, 1);
  const stageScale = (0.92 + 0.08 * enter) * (1 + progress * 0.08);
  const stageOpacity = clamp(Math.min(localT / 0.2, exit), 0, 1);

  const words = String(beat.script || beat.text || '').split(/\\s+/).filter(Boolean);
  const activeWordIdx = Math.min(words.length - 1, Math.floor(progress * words.length));
  const headlineWords = String(beat.headline || 'SCENE').split(/\\s+/).filter(Boolean);

  const isClay = FORMAT === 'clay3d';
  const isPaperCut = FORMAT === 'paperCut';
  const isNeon = FORMAT === 'blackNeon';
  const isAnime = FORMAT === 'anime';
  const isCutout = FORMAT === 'cutout';
  const isGlass = FORMAT === 'glass';
  const isProcedural = FORMAT === 'procedural';
  const isMinimal = FORMAT === 'minimal';
  const isPaperCard = FORMAT === 'paperCard';
  const isImageStory = FORMAT === 'imageStory';

  const bounceX = 1 + Math.sin(t * 5.5) * (isClay ? 0.055 : 0.015);
  const bounceY = 1 - Math.sin(t * 5.5) * (isClay ? 0.05 : 0.015);
  const floatY = Math.sin(t * 2.8) * 10;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: THEME.bg,
        color: THEME.ink,
        fontFamily: THEME.fontSans,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '50px 18px 82px',
        boxSizing: 'border-box',
        userSelect: 'none',
      }}
    >
      {/* Dynamic Template World Backdrop */}
      <svg
        viewBox="0 0 540 960"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
        preserveAspectRatio="none"
      >
        <defs>
          <radialGradient id="clayBodyGrad" cx="32%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#FFF5F8" />
            <stop offset="35%" stopColor={THEME.accent} />
            <stop offset="100%" stopColor="#7A1C4B" />
          </radialGradient>
          <radialGradient id="claySecGrad" cx="30%" cy="25%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="40%" stopColor={THEME.secondary} />
            <stop offset="100%" stopColor="#155E75" />
          </radialGradient>
          <filter id="deepShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="rgba(0,0,0,0.38)" />
          </filter>
        </defs>

        {isPaperCut && (
          <g>
            <circle cx={400 - progress * 35} cy={170 + Math.sin(t) * 8} r="58" fill={THEME.accent} filter="url(#deepShadow)" />
            <line x1={400 - progress * 35} y1="0" x2={400 - progress * 35} y2={112 + Math.sin(t) * 8} stroke={THEME.ink} strokeWidth="1.5" strokeDasharray="4 4" opacity="0.4" />
            <path d={\`M0,740 Q140,\${650 - progress * 20} 280,710 T540,680 L540,960 L0,960 Z\`} fill="#D8CFC2" filter="url(#deepShadow)" />
            <path d={\`M0,800 Q190,\${730 + progress * 18} 360,780 T540,750 L540,960 L0,960 Z\`} fill={THEME.secondary} opacity="0.85" filter="url(#deepShadow)" />
            <path d="M0,865 Q260,815 540,855 L540,960 L0,960 Z" fill={THEME.ink} filter="url(#deepShadow)" />
          </g>
        )}

        {isNeon && (
          <g opacity="0.35">
            {Array.from({ length: 12 }).map((_, i) => (
              <line key={\`v\${i}\`} x1={i * 50} y1="0" x2={i * 50} y2="960" stroke={THEME.accent} strokeWidth="0.7" opacity="0.25" />
            ))}
            {Array.from({ length: 18 }).map((_, i) => (
              <line key={\`h\${i}\`} x1="0" y1={((i * 56 + t * 40) % 960)} x2="540" y2={((i * 56 + t * 40) % 960)} stroke={THEME.secondary} strokeWidth="0.7" opacity="0.22" />
            ))}
          </g>
        )}

        {isAnime && (
          <g opacity="0.28">
            {Array.from({ length: 24 }).map((_, i) => {
              const angle = (i / 24) * Math.PI * 2 + t * 0.2;
              return (
                <line
                  key={i}
                  x1="270"
                  y1="460"
                  x2={270 + Math.cos(angle) * 600}
                  y2={460 + Math.sin(angle) * 600}
                  stroke={i % 2 === 0 ? THEME.accent : THEME.secondary}
                  strokeWidth={i % 3 === 0 ? '3' : '1'}
                />
              );
            })}
          </g>
        )}

        {isGlass && (
          <g>
            <circle cx={150 + Math.sin(t * 0.8) * 60} cy={240 + Math.cos(t * 0.6) * 50} r="160" fill={THEME.accent} opacity="0.22" />
            <circle cx={390 + Math.cos(t * 0.7) * 60} cy={620 + Math.sin(t * 0.9) * 50} r="180" fill={THEME.secondary} opacity="0.2" />
          </g>
        )}

        {isProcedural && (
          <g>
            {/* Seeded orbital starfield & FBM harmonic horizon */}
            {Array.from({ length: 36 }).map((_, i) => {
              const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
              const rx = (s - Math.floor(s)) * 540;
              const ry = ((s * 7.13 - Math.floor(s * 7.13)) * 680 + t * (8 + (i % 5) * 4)) % 680;
              const tw = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4 + i));
              return (
                <circle
                  key={\`star-\${i}\`}
                  cx={rx}
                  cy={ry}
                  r={1 + (i % 3) * 0.8}
                  fill={i % 3 === 0 ? THEME.accent : THEME.secondary}
                  opacity={tw}
                />
              );
            })}
            <path
              d={\`M0,740 Q135,\${685 + Math.sin(t * 0.9) * 22} 270,\${720 + Math.cos(t * 0.7) * 18} T540,700 L540,960 L0,960 Z\`}
              fill={THEME.secondary}
              opacity="0.18"
            />
            <path
              d={\`M0,805 Q180,\${760 + Math.cos(t * 1.1) * 18} 360,\${790 + Math.sin(t * 0.8) * 16} T540,775 L540,960 L0,960 Z\`}
              fill={THEME.accent}
              opacity="0.14"
            />
          </g>
        )}
      </svg>

      {/* Top Progress Bar (Shown on multi-beat reels, no template/scene/timer text) */}
      {BEATS.length > 1 && (
      <div style={{ position: 'relative', zIndex: 5 }}>
        <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
          {BEATS.map((b: any, idx: number) => {
            const fill = idx < activeIdx ? 1 : idx === activeIdx ? progress : 0;
            return (
              <div
                key={b.id || idx}
                style={{
                  flex: 1,
                  height: 5,
                  borderRadius: 999,
                  background: 'rgba(128,128,128,0.24)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: \`\${fill * 100}%\`,
                    height: '100%',
                    background: THEME.accent,
                    borderRadius: 999,
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* Center Stage: Headline + Bespoke Template Hero Illustration */}
      <div
        style={{
          position: 'relative',
          zIndex: 5,
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 18,
          transform: \`scale(\${stageScale})\`,
          opacity: stageOpacity,
        }}
      >
        {/* Kinetic Headline (Only shown on multi-beat story reels) */}
        {BEATS.length > 1 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '6px 10px',
            textAlign: 'center',
            maxWidth: '94%',
          }}
        >
          {headlineWords.map((w: string, wIdx: number) => {
            const wDelay = wIdx * 0.06;
            const wProg = easeOutBack(clamp((localT - wDelay) / 0.38, 0, 1));
            const isAccent = wIdx === headlineWords.length - 1 || wIdx === 1;
            return (
              <span
                key={wIdx}
                style={{
                  display: 'inline-block',
                  fontFamily: THEME.fontDisplay,
                  fontSize: headlineWords.length > 5 ? 30 : 36,
                  fontWeight: 900,
                  lineHeight: 1.08,
                  letterSpacing: '-0.02em',
                  color: isAccent ? THEME.accent : THEME.ink,
                  background: isCutout && isAccent ? '#FFFFFF' : 'transparent',
                  padding: isCutout && isAccent ? '2px 8px' : 0,
                  border: isCutout && isAccent ? '2.5px solid #0D0D0D' : 'none',
                  transform: \`translateY(\${(1 - wProg) * 22}px) scale(\${0.8 + 0.2 * wProg})\`,
                  textShadow: isNeon ? \`0 0 18px \${isAccent ? THEME.accent : 'rgba(255,255,255,0.25)'}\` : 'none',
                }}
              >
                {w}
              </span>
            );
          })}
        </div>
        )}

        {/* Hero Animated Vector Artwork Stage */}
        <div
          style={{
            width: '100%',
            flex: 1,
            minHeight: 310,
            borderRadius: isCutout ? 16 : 26,
            background: isGlass ? 'rgba(255,255,255,0.08)' : THEME.paper,
            backdropFilter: isGlass ? 'blur(20px)' : undefined,
            border: isCutout ? '3px solid #0D0D0D' : \`1.5px solid \${THEME.border}\`,
            boxShadow: isCutout
              ? '8px 8px 0px #0D0D0D'
              : isNeon
              ? \`0 0 36px rgba(0, 240, 255, 0.16)\`
              : '0 22px 48px -14px rgba(0,0,0,0.28)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <svg viewBox="0 0 320 260" style={{ width: '100%', height: '100%' }}>
            <defs>
              <radialGradient id="heroClayMain" cx="32%" cy="26%" r="68%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="28%" stopColor={THEME.accent} />
                <stop offset="100%" stopColor="#581C4A" />
              </radialGradient>
              <radialGradient id="heroClayOrb" cx="30%" cy="25%" r="70%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="35%" stopColor={THEME.secondary} />
                <stop offset="100%" stopColor="#0E4B68" />
              </radialGradient>
            </defs>

            {/* Ambient rings */}
            <circle
              cx="160"
              cy="130"
              r={78 + Math.sin(t * 2.2) * 6}
              fill="none"
              stroke={THEME.accent}
              strokeWidth="2"
              strokeDasharray="8 8"
              opacity="0.35"
              transform={\`rotate(\${t * 24} 160 130)\`}
            />
            <circle
              cx="160"
              cy="130"
              r={102 + Math.cos(t * 1.8) * 5}
              fill="none"
              stroke={THEME.secondary}
              strokeWidth="1.5"
              opacity="0.25"
            />

            ${getFallbackCenterStageJsx()}
          </svg>
        </div>
      </div>

      {/* Bottom Word-Synced Subtitle Card (Only shown on multi-beat story reels) */}
      {BEATS.length > 1 && (
      <div
        style={{
          position: 'relative',
          zIndex: 5,
          padding: '16px 18px',
          borderRadius: isCutout ? 12 : 20,
          background: isGlass ? 'rgba(15, 23, 42, 0.75)' : THEME.paper,
          backdropFilter: 'blur(16px)',
          border: isCutout ? '3px solid #0D0D0D' : \`1px solid \${THEME.border}\`,
          boxShadow: isCutout ? '6px 6px 0px #0D0D0D' : '0 14px 34px rgba(0,0,0,0.22)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '5px 7px',
          textAlign: 'center',
        }}
      >
        {words.map((word: string, i: number) => {
          const isCurrent = i === activeWordIdx;
          const isPast = i < activeWordIdx;
          return (
            <span
              key={i}
              style={{
                fontSize: 16,
                fontWeight: isCurrent ? 800 : 600,
                color: isCurrent ? THEME.accent : isPast ? THEME.ink : THEME.muted,
                transform: isCurrent ? 'scale(1.1)' : 'scale(1)',
                transition: 'transform 0.12s ease, color 0.12s ease',
                display: 'inline-block',
              }}
            >
              {word}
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

export function buildPipelineATemplateCode({ storyboard, beats = [], format = 'paperCard', duration = 15, theme, sourceText = '' } = {}) {
  const inputBeats = Array.isArray(beats) && beats.length ? beats : storyboard?.beats || [];
  // A2 already ran at storyboard time against the user input. Re-validation
  // here must not destroy verified figures, so the fact-check source is the
  // caller's source text plus the (already checked) beat text itself.
  const factSource = [sourceText, storyboard?.title || '', ...inputBeats.map((b) => `${b?.headline || ''} ${b?.script || ''}`)].join(' ');
  const normalized = validateWonderStoryboard(
    { title: storyboard?.title, beats: inputBeats },
    { durationNum: Number(duration) || 15, formatUsed: format && format !== 'auto' ? format : storyboard?.format || 'paperCard', prompt: factSource, aspectRatio: storyboard?.aspectRatio || '9:16' }
  );
  if (storyboard?.toon3dSpec) {
    normalized.toon3dSpec = storyboard.toon3dSpec;
  }
  const code = buildTemplateRichFallbackSparkCode({
    storyboard: normalized,
    beats: normalized.beats,
    format: normalized.format,
    duration: normalized.duration,
    theme: theme || normalized.theme,
  });
  const reelHtml = buildClayReelHtml({ storyboard: normalized });
  return { code, reelHtml, storyboard: normalized };
}
