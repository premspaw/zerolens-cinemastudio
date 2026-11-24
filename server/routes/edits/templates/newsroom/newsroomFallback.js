// ─────────────────────────────────────────────────────────────────────────────
// NEWSROOM PRINT (Editorial Broadsheet & Press Explainer) — deterministic Spark TSX engine.
//
// Visual System:
//   - Warm off-white newsprint (#F7F4EB) + crisp ivory broadsheet cards (#FFFDF9)
//   - Deep crimson press ink accent (#B91C1C) + carbon press ink (#171614)
//   - Authoritative serif display headlines ('Playfair Display', 'Instrument Serif', Georgia)
//     paired with clean sans-serif body ('Inter', 'Plus Jakarta Sans')
//   - Zero decorative effects (no floating particles, no neon glow, no cartoons)
//   - Built-in choreography for print newspaper masthead + date, slow pan & red
//     highlighter sweep over native/original headline, translated English title card
//     + central thesis, 3 numbered/iconic key facts linked by an animated arrow flow,
//     and a clean source + date closing attribution card.
// ─────────────────────────────────────────────────────────────────────────────

export function buildNewsroomFallbackCode({
  serializedBeats = '[]',
  beats = null,
  storyboard = null,
  duration = 30,
  topic = '',
} = {}) {
  const safeBeatsJson =
    Array.isArray(beats) && beats.length > 0
      ? JSON.stringify(beats, null, 2)
      : serializedBeats;
  const resolvedTopic = String(topic || storyboard?.title || 'Newsroom Print Explainer').trim();

  return `import React from 'react';

const BEATS = ${safeBeatsJson};
const TOTAL_DURATION = ${Number(duration) || 30};
const TOPIC_TEXT = ${JSON.stringify(resolvedTopic)};

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(x: number) {
  const p = clamp(x, 0, 1);
  return 1 - Math.pow(1 - p, 3);
}

function easeInOutQuad(x: number) {
  const p = clamp(x, 0, 1);
  return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
}

function FactIcon({ kind, accent = '#B91C1C' }: { kind: number; accent?: string }) {
  if (kind === 0) {
    return (
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
        <circle cx="24" cy="24" r="19" stroke={accent} strokeWidth="2.4" />
        <ellipse cx="24" cy="24" rx="9" ry="19" stroke={accent} strokeWidth="1.8" />
        <line x1="5" y1="24" x2="43" y2="24" stroke={accent} strokeWidth="1.8" />
      </svg>
    );
  }
  if (kind === 1) {
    return (
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
        <rect x="9" y="9" width="30" height="30" rx="5" stroke={accent} strokeWidth="2.4" />
        <circle cx="24" cy="24" r="5" fill={accent} />
        <line x1="24" y1="9" x2="24" y2="16" stroke={accent} strokeWidth="2" />
        <line x1="24" y1="32" x2="24" y2="39" stroke={accent} strokeWidth="2" />
        <line x1="9" y1="24" x2="16" y2="24" stroke={accent} strokeWidth="2" />
        <line x1="32" y1="24" x2="39" y2="24" stroke={accent} strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
      <circle cx="12" cy="32" r="5" stroke={accent} strokeWidth="2.4" />
      <circle cx="24" cy="14" r="5" stroke={accent} strokeWidth="2.4" />
      <circle cx="36" cy="32" r="5" stroke={accent} strokeWidth="2.4" />
      <line x1="15.5" y1="28" x2="20.5" y2="18.5" stroke={accent} strokeWidth="2" />
      <line x1="27.5" y1="18.5" x2="32.5" y2="28" stroke={accent} strokeWidth="2" />
      <line x1="17" y1="32" x2="31" y2="32" stroke={accent} strokeWidth="2" />
    </svg>
  );
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, TOTAL_DURATION);
  const count = BEATS.length || 1;
  const activeIdx = Math.max(
    0,
    BEATS.findIndex((b: any, i: number) => t >= (b.start || 0) && (t < (b.end || TOTAL_DURATION) || i === count - 1))
  );
  const activeBeat = BEATS[activeIdx] || BEATS[0] || {
    id: 1,
    start: 0,
    end: TOTAL_DURATION,
    headline: '2026 APEC CEO SUMMIT SHENZHEN INITIATIVE',
    script: 'Asia-Pacific business leaders unite around openness, innovation, connectivity, and shared prosperity.',
  };

  const beatDur = Math.max(0.4, (activeBeat.end || TOTAL_DURATION) - (activeBeat.start || 0));
  const localT = Math.max(0, t - (activeBeat.start || 0));
  const p = clamp(localT / beatDur, 0, 1);
  const enter = easeOutCubic(clamp(localT / 0.45, 0, 1));

  // Derive publication metadata cleanly from topic / beats
  const isPeoplesDaily = /people'?s\\s*daily|人民日报|rmrb/i.test(TOPIC_TEXT + ' ' + JSON.stringify(BEATS));
  const mastheadTitle = isPeoplesDaily ? '人民日报' : 'THE DAILY BRIEFING';
  const mastheadSub = isPeoplesDaily ? "PEOPLE'S DAILY · PRINT EDITION" : 'PRINT EDITION · ARCHIVE';
  const dateMatch = (TOPIC_TEXT + ' ' + JSON.stringify(BEATS)).match(/\\b(\\d{1,2}\\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\\s+\\d{4}|\\d{4}年\\d{1,2}月\\d{1,2}日)\\b/i);
  const editionDate = dateMatch ? dateMatch[1] : '19 November 2026';

  const bgPaper = '#F7F4EB';
  const cardSurface = '#FFFDF9';
  const ink = '#171614';
  const muted = '#5C5852';
  const red = '#B91C1C';
  const ruleLine = 'rgba(23, 22, 20, 0.16)';
  const fontSerif = "'Playfair Display', 'Instrument Serif', 'Noto Serif SC', Georgia, serif";
  const fontSans = "'Inter', 'Plus Jakarta Sans', system-ui, sans-serif";

  // Map beat index onto the 8-part editorial explainer grammar smoothly regardless of beat count (4..8+)
  const normPhase = count >= 7 ? activeIdx : Math.floor((activeIdx / Math.max(1, count - 1)) * 7);

  // Gather up to 3 key fact beats for progressive accumulation & arrow linking
  const factBeats = count >= 7
    ? [BEATS[4] || activeBeat, BEATS[5] || activeBeat, BEATS[6] || activeBeat]
    : count >= 4
    ? [BEATS[Math.min(count - 1, 1)], BEATS[Math.min(count - 1, 2)], BEATS[Math.min(count - 1, 3)]]
    : [activeBeat, activeBeat, activeBeat];

  const titleBeat = BEATS[Math.min(count - 1, count >= 7 ? 2 : 1)] || activeBeat;
  const thesisBeat = BEATS[Math.min(count - 1, count >= 7 ? 3 : 1)] || activeBeat;
  const closingBeat = BEATS[count - 1] || activeBeat;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: bgPaper,
        color: ink,
        fontFamily: fontSans,
        boxSizing: 'border-box',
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
          <linearGradient id="paperTone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FAF8F2" />
            <stop offset="100%" stopColor="#F1EDE1" />
          </linearGradient>
          <clipPath id="broadsheetClip">
            <rect x="56" y="76" width="968" height="1768" rx="4" />
          </clipPath>
        </defs>

        {/* Layer 1: Clean Off-White Newsprint Sheet */}
        <rect x="0" y="0" width="1080" height="1920" fill="url(#paperTone)" />
        <rect x="44" y="64" width="992" height="1792" fill="none" stroke={ruleLine} strokeWidth="2" />

        {/* Phase 0 & 1: Full Print Broadsheet Page -> Slow Pan + Deep Red Headline Highlight */}
        {(normPhase === 0 || normPhase === 1) && (() => {
          const isHighlightBeat = normPhase === 1;
          const panProgress = isHighlightBeat ? easeInOutQuad(p) : easeInOutQuad(p * 0.65);
          const scale = isHighlightBeat ? 1.04 + panProgress * 0.14 : 1.0 + panProgress * 0.04;
          const panY = isHighlightBeat ? -110 - panProgress * 150 : -panProgress * 110;
          const highlightW = isHighlightBeat ? easeOutCubic(clamp((p - 0.18) / 0.55, 0, 1)) * 840 : 0;

          return (
            <g clipPath="url(#broadsheetClip)">
              <g transform={\`translate(540, \${960 + panY}) scale(\${scale}) translate(-540, -960)\`}>
                <rect x="64" y="88" width="952" height="1744" fill={cardSurface} stroke="rgba(23,22,20,0.22)" strokeWidth="2" />

                {/* Top Masthead & Print Edition Date */}
                <line x1="96" y1="138" x2="984" y2="138" stroke={red} strokeWidth="6" />
                <line x1="96" y1="150" x2="984" y2="150" stroke={red} strokeWidth="2" />
                <text x="100" y="252" fill={red} fontFamily={fontSerif} fontSize="96" fontWeight="800" letterSpacing="6">
                  {mastheadTitle}
                </text>
                <text x="980" y="212" textAnchor="end" fill={ink} fontFamily={fontSans} fontSize="24" fontWeight="700">
                  {editionDate}
                </text>
                <text x="980" y="248" textAnchor="end" fill={muted} fontFamily={fontSans} fontSize="20" letterSpacing="1.5">
                  {mastheadSub}
                </text>
                <line x1="96" y1="282" x2="984" y2="282" stroke={ink} strokeWidth="3" />
                <line x1="96" y1="292" x2="984" y2="292" stroke={ruleLine} strokeWidth="1.5" />

                {/* Upper Lead Column Grid */}
                {[0, 1, 2].map((col) => {
                  const cx = 100 + col * 298;
                  return (
                    <g key={col}>
                      <rect x={cx} y="324" width="272" height="26" fill="rgba(23,22,20,0.12)" />
                      {[0, 1, 2, 3, 4, 5].map((ln) => (
                        <rect
                          key={ln}
                          x={cx}
                          y={368 + ln * 24}
                          width={ln === 5 ? 190 : 272}
                          height="10"
                          fill="rgba(23,22,20,0.09)"
                        />
                      ))}
                      {col < 2 && (
                        <line x1={cx + 285} y1="320" x2={cx + 285} y2="516" stroke={ruleLine} strokeWidth="1.5" />
                      )}
                    </g>
                  );
                })}

                <line x1="96" y1="546" x2="984" y2="546" stroke={ink} strokeWidth="2.5" />

                {/* Featured Target Article Section with Red Highlight Bar */}
                <rect x="96" y="576" width="888" height="232" fill={isHighlightBeat ? 'rgba(185, 28, 28, 0.04)' : 'transparent'} />
                {highlightW > 0 && (
                  <rect x="108" y="622" width={highlightW} height="74" fill="rgba(185, 28, 28, 0.16)" rx="4" />
                )}
                {isHighlightBeat && (
                  <rect x="96" y="582" width="8" height="210" fill={red} />
                )}
                <text x="120" y="612" fill={red} fontFamily={fontSans} fontSize="21" fontWeight="700" letterSpacing="2">
                  FEATURED ARTICLE · PAGE 07
                </text>
                <text x="120" y="676" fill={ink} fontFamily={fontSerif} fontSize="44" fontWeight="800">
                  {(BEATS[0]?.headline || activeBeat.headline || '2026 APEC CEO Summit Initiative').slice(0, 34)}
                </text>
                <text x="120" y="736" fill={ink} fontFamily={fontSerif} fontSize="36" fontWeight="700">
                  {(BEATS[1]?.headline || activeBeat.script || 'Building an Open, Innovative Asia-Pacific').slice(0, 42)}
                </text>

                <line x1="96" y1="824" x2="984" y2="824" stroke={ruleLine} strokeWidth="2" />

                {/* Multi-column body lines below target headline */}
                {[0, 1, 2, 3].map((col) => {
                  const cx = 100 + col * 224;
                  return (
                    <g key={col}>
                      {Array.from({ length: 24 }).map((_, row) => (
                        <rect
                          key={row}
                          x={cx}
                          y={858 + row * 32}
                          width={row % 7 === 6 ? 148 : 202}
                          height="11"
                          fill={row < 4 && isHighlightBeat ? 'rgba(23,22,20,0.22)' : 'rgba(23,22,20,0.11)'}
                        />
                      ))}
                      {col < 3 && (
                        <line x1={cx + 213} y1="854" x2={cx + 213} y2="1630" stroke={ruleLine} strokeWidth="1.2" />
                      )}
                    </g>
                  );
                })}
              </g>
            </g>
          );
        })()}

        {/* Phase 2 & 3: Translated English Headline Title Card + One-Sentence Central Point */}
        {(normPhase === 2 || normPhase === 3) && (() => {
          const showThesis = normPhase === 3;
          const thesisOpacity = showThesis ? easeOutCubic(clamp(localT / 0.5, 0, 1)) : 0;
          return (
            <g>
              {/* Clean Editorial Masthead Strip */}
              <text x="96" y="148" fill={red} fontFamily={fontSans} fontSize="22" fontWeight="700" letterSpacing="3">
                ENGLISH TRANSLATION · {editionDate.toUpperCase()}
              </text>
              <line x1="96" y1="172" x2="984" y2="172" stroke={red} strokeWidth="4" />

              {/* Crisp Title Card */}
              <g opacity={normPhase === 2 ? enter : 1} transform={\`translate(0, \${normPhase === 2 ? (1 - enter) * 26 : 0})\`}>
                <rect x="88" y="340" width="904" height="580" fill={cardSurface} stroke="rgba(23,22,20,0.18)" strokeWidth="2" />
                <rect x="88" y="340" width="904" height="12" fill={red} />
                <text x="136" y="428" fill={muted} fontFamily={fontSans} fontSize="22" fontWeight="600" letterSpacing="2">
                  HEADLINE IN ENGLISH
                </text>
                <foreignObject x="136" y="458" width="808" height="420">
                  <div
                    style={{
                      fontFamily: fontSerif,
                      fontSize: '58px',
                      fontWeight: 700,
                      lineHeight: 1.18,
                      color: ink,
                      letterSpacing: '-0.01em',
                    }}
                  >
                    {titleBeat.headline || activeBeat.headline}
                  </div>
                </foreignObject>
              </g>

              {/* Central Point Beneath Title Card */}
              {showThesis && (
                <g opacity={thesisOpacity} transform={\`translate(0, \${(1 - thesisOpacity) * 24})\`}>
                  <line x1="136" y1="996" x2="296" y2="996" stroke={red} strokeWidth="5" />
                  <text x="136" y="1046" fill={red} fontFamily={fontSans} fontSize="22" fontWeight="700" letterSpacing="2.5">
                    CENTRAL POINT
                  </text>
                  <foreignObject x="136" y="1074" width="808" height="380">
                    <div
                      style={{
                        fontFamily: fontSans,
                        fontSize: '38px',
                        fontWeight: 500,
                        lineHeight: 1.42,
                        color: ink,
                      }}
                    >
                      {thesisBeat.script || activeBeat.script}
                    </div>
                  </foreignObject>
                </g>
              )}
            </g>
          );
        })()}

        {/* Phase 4, 5, 6: Three Key Facts + Simple Icons + Sequential Linking Arrow Graphic */}
        {(normPhase === 4 || normPhase === 5 || normPhase === 6) && (() => {
          const visibleCount = normPhase === 4 ? 1 : normPhase === 5 ? 2 : 3;
          const arrow1Progress = normPhase >= 5 ? (normPhase === 5 ? easeOutCubic(clamp((p - 0.15) / 0.55, 0, 1)) : 1) : 0;
          const arrow2Progress = normPhase === 6 ? easeOutCubic(clamp((p - 0.2) / 0.6, 0, 1)) : 0;

          return (
            <g>
              <text x="96" y="148" fill={red} fontFamily={fontSans} fontSize="22" fontWeight="700" letterSpacing="3">
                KEY FACTS FROM THE ARTICLE
              </text>
              <line x1="96" y1="172" x2="984" y2="172" stroke={red} strokeWidth="4" />

              {[0, 1, 2].map((idx) => {
                if (idx >= visibleCount) return null;
                const fb = factBeats[idx] || activeBeat;
                const isJustRevealed = idx === visibleCount - 1;
                const cardEnter = isJustRevealed ? enter : 1;
                const cardY = 250 + idx * 470;

                return (
                  <g
                    key={idx}
                    opacity={cardEnter}
                    transform={\`translate(0, \${isJustRevealed ? (1 - cardEnter) * 28 : 0})\`}
                  >
                    <rect
                      x="96"
                      y={cardY}
                      width="888"
                      height="360"
                      fill={cardSurface}
                      stroke={isJustRevealed ? red : 'rgba(23,22,20,0.18)'}
                      strokeWidth={isJustRevealed ? '3' : '2'}
                    />
                    <rect x="96" y={cardY} width="12" height="360" fill={red} />

                    {/* Number Badge + Simple Editorial Icon */}
                    <text x="142" y={cardY + 72} fill={red} fontFamily={fontSerif} fontSize="42" fontWeight="800">
                      0{idx + 1}
                    </text>
                    <g transform={\`translate(896, \${cardY + 34})\`}>
                      <FactIcon kind={idx} accent={red} />
                    </g>

                    <foreignObject x="142" y={cardY + 96} width="796" height="240">
                      <div>
                        <div
                          style={{
                            fontFamily: fontSerif,
                            fontSize: '36px',
                            fontWeight: 700,
                            color: ink,
                            marginBottom: '12px',
                            lineHeight: 1.22,
                          }}
                        >
                          {fb.headline || \`Key Fact \${idx + 1}\`}
                        </div>
                        <div
                          style={{
                            fontFamily: fontSans,
                            fontSize: '28px',
                            fontWeight: 400,
                            color: muted,
                            lineHeight: 1.38,
                          }}
                        >
                          {fb.script || ''}
                        </div>
                      </div>
                    </foreignObject>
                  </g>
                );
              })}

              {/* Linking Arrow 1 -> 2 */}
              {arrow1Progress > 0 && (
                <g opacity={arrow1Progress}>
                  <line
                    x1="540"
                    y1="616"
                    x2="540"
                    y2={616 + 88 * arrow1Progress}
                    stroke={red}
                    strokeWidth="4"
                  />
                  {arrow1Progress > 0.85 && (
                    <polygon points="540,714 526,692 554,692" fill={red} />
                  )}
                </g>
              )}

              {/* Linking Arrow 2 -> 3 */}
              {arrow2Progress > 0 && (
                <g opacity={arrow2Progress}>
                  <line
                    x1="540"
                    y1="1086"
                    x2="540"
                    y2={1086 + 88 * arrow2Progress}
                    stroke={red}
                    strokeWidth="4"
                  />
                  {arrow2Progress > 0.85 && (
                    <polygon points="540,1184 526,1162 554,1162" fill={red} />
                  )}
                </g>
              )}
            </g>
          );
        })()}

        {/* Phase 7: Clean Fade to Source & Date Closing Card */}
        {normPhase >= 7 && (() => {
          const fade = easeOutCubic(clamp(localT / 0.6, 0, 1));
          return (
            <g opacity={fade}>
              <rect x="88" y="640" width="904" height="580" fill={cardSurface} stroke="rgba(23,22,20,0.2)" strokeWidth="2" />
              <line x1="160" y1="736" x2="920" y2="736" stroke={red} strokeWidth="5" />
              <text x="540" y="838" textAnchor="middle" fill={red} fontFamily={fontSerif} fontSize="54" fontWeight="800" letterSpacing="4">
                {mastheadTitle}
              </text>
              <foreignObject x="148" y="886" width="784" height="190">
                <div
                  style={{
                    textAlign: 'center',
                    fontFamily: fontSerif,
                    fontSize: '40px',
                    fontWeight: 700,
                    color: ink,
                    lineHeight: 1.35,
                  }}
                >
                  {closingBeat.headline && !/closing|outro/i.test(closingBeat.headline)
                    ? closingBeat.headline
                    : isPeoplesDaily
                    ? "Source: People's Daily"
                    : 'Source: Print Archive'}
                </div>
              </foreignObject>
              <text x="540" y="1102" textAnchor="middle" fill={muted} fontFamily={fontSans} fontSize="30" fontWeight="500">
                {isPeoplesDaily ? \`Source: People's Daily, \${editionDate}\` : editionDate}
              </text>
              <line x1="380" y1="1148" x2="700" y2="1148" stroke={ruleLine} strokeWidth="2" />
            </g>
          );
        })()}
      </svg>
    </div>
  );
}
`;
}

