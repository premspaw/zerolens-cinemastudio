// ─────────────────────────────────────────────────────────────────────────────
// UNIVERSAL EXPLAINER ENGINE (v2) — Prompt-Adaptive Cards, StampSlam, Typewriter
// Search, Rolling Numbers, 3D Tilted Grid Map & Adaptive Progress HUD.
// Deterministic ZeroLens Pipeline A TSX (zero Remotion/external dependencies).
// ─────────────────────────────────────────────────────────────────────────────

export function buildUniversalExplainerFallbackCode({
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
  const resolvedTopic = String(topic || storyboard?.title || 'UNIVERSAL EXPLAINER FRAMEWORK').trim();

  return `import React from 'react';

const BEATS = ${safeBeatsJson};
const TOTAL_DURATION = ${Number(duration) || 6};
const TOPIC_TEXT = ${JSON.stringify(resolvedTopic)};

const THEME = {
  bgCenter: '#241E1A',
  bgEdge: '#09090B',
  surfaceCard: '#F8F6F2',
  surfaceMuted: '#E5E2DC',
  accent: '#E8501A',
  positive: '#1E8E4E',
  danger: '#DC2626',
  warning: '#D97706',
  textLight: '#FFFFFF',
  textDark: '#14110F',
};

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(x: number) {
  const p = clamp(x, 0, 1);
  return 1 - Math.pow(1 - p, 3);
}

function easeOutBack(x: number) {
  const p = clamp(x, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}

function StampSlam({
  text,
  progress,
  tone = 'positive',
  rotationDeg = -7,
}: {
  text: string;
  progress: number;
  tone?: 'positive' | 'danger' | 'accent';
  rotationDeg?: number;
}) {
  if (progress <= 0) return null;
  const p = easeOutBack(clamp(progress, 0, 1));
  const scale = 1.85 - 0.85 * p;
  const color = tone === 'danger' ? THEME.danger : tone === 'accent' ? THEME.accent : THEME.positive;
  return (
    <div
      style={{
        display: 'inline-block',
        padding: '14px 34px',
        borderRadius: 16,
        border: \`7px solid \${color}\`,
        backgroundColor: 'rgba(12, 10, 9, 0.88)',
        color,
        fontFamily: "'Inter', 'Montserrat', system-ui, sans-serif",
        fontSize: 44,
        fontWeight: 900,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        transform: \`rotate(\${rotationDeg}deg) scale(\${scale})\`,
        opacity: clamp(progress * 2.5, 0, 1),
        boxShadow: '0 22px 54px rgba(0,0,0,0.55)',
      }}
    >
      {text}
    </div>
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
    headline: 'THE 3-STEP SYSTEM',
    script: 'Clear visual frameworks turn complex ideas into instant action.',
  };

  const beatDur = Math.max(0.4, (beat.end || TOTAL_DURATION) - (beat.start || 0));
  const localT = Math.max(0, t - (beat.start || 0));
  const p = clamp(localT / beatDur, 0, 1);
  const enter = easeOutCubic(clamp(localT / 0.36, 0, 1));
  const globalProg = clamp(t / Math.max(0.1, TOTAL_DURATION), 0, 1);
  const sceneIndex = activeIdx % 4;

  const fontSans = "'Inter', 'Plus Jakarta Sans', system-ui, sans-serif";
  const fontDisplay = "'Montserrat', 'Inter', system-ui, sans-serif";

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: \`radial-gradient(circle at 50% 34%, \${THEME.bgCenter} 0%, \${THEME.bgEdge} 100%)\`,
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
          <pattern id="ueGrid" width="54" height="54" patternUnits="userSpaceOnUse">
            <path d="M 54 0 L 0 0 0 54" fill="none" stroke="rgba(255,255,255,0.045)" strokeWidth="1.2" />
          </pattern>
        </defs>
        <rect width="1080" height="1920" fill="url(#ueGrid)" />
        <foreignObject x="0" y="0" width="1080" height="1920">
          <div
            style={{
              width: 1080,
              height: 1920,
              position: 'relative',
              overflow: 'hidden',
              color: THEME.textLight,
              fontFamily: fontSans,
            }}
          >

      {/* Adaptive Top Progress HUD (Bar + Step Pill) */}
      <div
        style={{
          position: 'absolute',
          top: 72,
          left: 64,
          right: 64,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          zIndex: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 14,
              padding: '10px 22px',
              borderRadius: 999,
              backgroundColor: 'rgba(248, 246, 242, 0.1)',
              border: '1.5px solid rgba(248, 246, 242, 0.2)',
            }}
          >
            <span style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: THEME.accent, display: 'inline-block' }} />
            <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: '0.12em', color: THEME.surfaceCard }}>
              STEP {String(activeIdx + 1).padStart(2, '0')} OF {String(count).padStart(2, '0')}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {Array.from({ length: Math.min(6, count) }).map((_, i) => (
              <div
                key={i}
                style={{
                  width: i === activeIdx ? 42 : 14,
                  height: 14,
                  borderRadius: 999,
                  backgroundColor: i <= activeIdx ? THEME.accent : 'rgba(255,255,255,0.22)',
                }}
              />
            ))}
          </div>
        </div>
        <div style={{ width: '100%', height: 7, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
          <div style={{ width: \`\${Math.round(globalProg * 100)}%\`, height: '100%', backgroundColor: THEME.accent }} />
        </div>
      </div>

      {/* Main Content Stage (1080x1920 Safe Zone) */}
      <div
        style={{
          position: 'absolute',
          top: 220,
          left: 64,
          right: 64,
          bottom: 300,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 36,
          opacity: enter,
          transform: \`translateY(\${(1 - enter) * 28}px)\`,
        }}
      >
        {/* Dynamic Headline Header */}
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              fontFamily: fontDisplay,
              fontSize: 66,
              fontWeight: 900,
              lineHeight: 1.06,
              letterSpacing: '-0.025em',
              color: THEME.textLight,
              textTransform: 'uppercase',
            }}
          >
            {(beat.headline || TOPIC_TEXT).slice(0, 34)}
          </div>
        </div>

        {/* PRIMITIVE 0: overview_grid (3-Step Archival Cream Cards + Spotlight) */}
        {sceneIndex === 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}>
              {[
                { num: 1, title: 'HOOK', sub: '0–3s Grab' },
                { num: 2, title: 'PROOF', sub: 'Visual Data' },
                { num: 3, title: 'ACTION', sub: 'Clear CTA' },
              ].map((card, i) => {
                const cp = easeOutBack(clamp((localT - i * 0.12) / 0.42, 0, 1));
                return (
                  <div
                    key={card.num}
                    style={{
                      backgroundColor: THEME.surfaceCard,
                      borderRadius: 24,
                      padding: '32px 18px',
                      textAlign: 'center',
                      boxShadow: '0 24px 60px rgba(0,0,0,0.48)',
                      transform: \`translateY(\${(1 - cp) * 44}px)\`,
                      opacity: clamp(cp, 0, 1),
                    }}
                  >
                    <div style={{ fontSize: 20, fontWeight: 800, color: '#6B7280', letterSpacing: '0.12em' }}>STEP</div>
                    <div style={{ fontFamily: fontDisplay, fontSize: 88, fontWeight: 900, color: THEME.accent, lineHeight: 1.02 }}>
                      {card.num}
                    </div>
                    <div style={{ fontSize: 28, fontWeight: 800, color: THEME.textDark, marginTop: 8 }}>{card.title}</div>
                    <div style={{ fontSize: 21, fontWeight: 600, color: '#57534E', marginTop: 4 }}>{card.sub}</div>
                  </div>
                );
              })}
            </div>

            {/* Callout Pill Stack below Overview */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {['Adaptive 15s–90s pacing budget', 'Zero clutter · high-contrast proof cards'].map((pill, idx) => {
                const pp = easeOutCubic(clamp((p - 0.25 - idx * 0.16) / 0.28, 0, 1));
                return (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 18,
                      padding: '20px 28px',
                      borderRadius: 18,
                      backgroundColor: THEME.surfaceCard,
                      color: THEME.textDark,
                      fontSize: 30,
                      fontWeight: 700,
                      transform: \`translateX(\${(1 - pp) * -36}px)\`,
                      opacity: pp,
                      boxShadow: '0 16px 40px rgba(0,0,0,0.35)',
                    }}
                  >
                    <span style={{ color: THEME.positive, fontSize: 32, fontWeight: 900 }}>✓</span>
                    <span>{pill}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* PRIMITIVE 1: search_or_prompt_bar + interactive_grid_map + StampSlam */}
        {sceneIndex === 1 && (() => {
          const query = 'VERIFY_CHECKLIST // 100% MATCH';
          const typedCount = Math.min(query.length, Math.floor(p * query.length * 1.45));
          const verifiedPop = easeOutBack(clamp((p - 0.5) / 0.28, 0, 1));
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 34, position: 'relative' }}>
              <div
                style={{
                  backgroundColor: THEME.surfaceCard,
                  borderRadius: 26,
                  padding: 40,
                  boxShadow: '0 28px 70px rgba(0,0,0,0.52)',
                }}
              >
                <div style={{ fontSize: 22, fontWeight: 800, color: '#78716C', letterSpacing: '0.14em', marginBottom: 16 }}>
                  LIVE VERIFICATION CHECK
                </div>
                <div
                  style={{
                    backgroundColor: THEME.surfaceMuted,
                    borderRadius: 16,
                    padding: '24px 28px',
                    fontSize: 34,
                    fontWeight: 700,
                    color: THEME.textDark,
                    fontFamily: "'JetBrains Mono', monospace",
                  }}
                >
                  {query.slice(0, typedCount)}
                  <span style={{ color: THEME.accent }}>|</span>
                </div>
                {p >= 0.48 && (
                  <div style={{ marginTop: 24, transform: \`scale(\${0.85 + verifiedPop * 0.15})\`, opacity: clamp(verifiedPop, 0, 1) }}>
                    <span
                      style={{
                        display: 'inline-block',
                        backgroundColor: THEME.positive,
                        color: '#FFFFFF',
                        padding: '12px 24px',
                        borderRadius: 12,
                        fontSize: 26,
                        fontWeight: 800,
                      }}
                    >
                      ✓ VERIFIED &amp; READY
                    </span>
                  </div>
                )}
              </div>

              {/* 3D Tilted Interactive Grid Map */}
              <div style={{ perspective: 920, display: 'flex', justifyContent: 'center' }}>
                <div
                  style={{
                    width: '100%',
                    padding: 24,
                    borderRadius: 24,
                    backgroundColor: THEME.surfaceMuted,
                    transform: 'rotateX(28deg)',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: 14,
                    boxShadow: '0 34px 70px rgba(0,0,0,0.58)',
                  }}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((cell, idx) => {
                    const lit = [2, 3, 6, 7].includes(cell) && p > 0.2 + idx * 0.06;
                    return (
                      <div
                        key={cell}
                        style={{
                          height: 76,
                          borderRadius: 12,
                          backgroundColor: lit ? THEME.positive : '#FFFFFF',
                          color: lit ? '#FFFFFF' : THEME.textDark,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 30,
                          fontWeight: 800,
                        }}
                      >
                        0{cell}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ position: 'absolute', right: 24, bottom: 26 }}>
                <StampSlam text="APPROVED" progress={(p - 0.56) / 0.25} tone="positive" rotationDeg={-8} />
              </div>
            </div>
          );
        })()}

        {/* PRIMITIVE 2: rolling_number_card + metric_comparison_card + StampSlam */}
        {sceneIndex === 2 && (() => {
          const metricVal = Math.round(12 + 72 * easeOutCubic(clamp(p / 0.72, 0, 1)));
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 28, position: 'relative' }}>
              <div
                style={{
                  backgroundColor: THEME.surfaceCard,
                  borderRadius: 28,
                  padding: 46,
                  boxShadow: '0 28px 70px rgba(0,0,0,0.52)',
                }}
              >
                <div style={{ fontSize: 22, fontWeight: 800, color: '#78716C', letterSpacing: '0.14em' }}>
                  RETENTION &amp; CONVERSION LIFT
                </div>
                <div style={{ fontFamily: fontDisplay, fontSize: 124, fontWeight: 900, color: THEME.accent, lineHeight: 1.04, marginTop: 10 }}>
                  +{metricVal}%
                </div>
                <div style={{ display: 'flex', gap: 18, marginTop: 28 }}>
                  <div style={{ flex: 1, padding: '20px 24px', borderRadius: 16, backgroundColor: THEME.positive, color: '#FFFFFF', fontSize: 28, fontWeight: 800, textAlign: 'center' }}>
                    3.2x HOOK HOLD
                  </div>
                  <div style={{ flex: 1, padding: '20px 24px', borderRadius: 16, backgroundColor: THEME.textDark, color: '#FFFFFF', fontSize: 28, fontWeight: 800, textAlign: 'center' }}>
                    ZERO FLUFF
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', marginTop: 8 }}>
                <StampSlam text="PROVEN IMPACT" progress={(p - 0.52) / 0.28} tone="accent" rotationDeg={-5} />
              </div>
            </div>
          );
        })()}

        {/* PRIMITIVE 3: card_timeline + social_cta_overlay */}
        {sceneIndex === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
            <div
              style={{
                backgroundColor: THEME.accent,
                borderRadius: 28,
                padding: 48,
                color: '#FFFFFF',
                boxShadow: '0 28px 70px rgba(0,0,0,0.55)',
              }}
            >
              <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: '0.16em', opacity: 0.9 }}>
                UNIVERSAL EXPLAINER ENGINE
              </div>
              <div style={{ fontFamily: fontDisplay, fontSize: 72, fontWeight: 900, lineHeight: 1.05, marginTop: 14 }}>
                BUILD ANY GUIDE IN SECONDS
              </div>
              <div style={{ fontSize: 30, fontWeight: 600, marginTop: 20, opacity: 0.95 }}>
                15s hooks · 30s SaaS promos · 90s deep checklists
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Live Checklist & Narration Subtitle Bar */}
      <div
        style={{
          position: 'absolute',
          left: 64,
          right: 64,
          bottom: 84,
          padding: '24px 32px',
          borderRadius: 24,
          backgroundColor: 'rgba(18, 16, 15, 0.88)',
          border: '1.5px solid rgba(248, 246, 242, 0.16)',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 34, fontWeight: 700, color: '#F8F6F2', lineHeight: 1.35 }}>
          {beat.script || 'Clear, structured visual explainers adapted to every beat.'}
        </div>
      </div>
          </div>
        </foreignObject>
      </svg>
    </div>
  );
}
`;
}
