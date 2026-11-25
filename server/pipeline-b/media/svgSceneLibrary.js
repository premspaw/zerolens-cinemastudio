// server/pipeline-b/media/svgSceneLibrary.js — High-Craft Parametric SVG Motion Scenes
// Implements Tier-2 Yapping / Hydrogen visual craft fallback for Pipeline B: Scissors, Code/HTML, Charts, Timers, Alerts.
// Strict ZeroLens Law: File must remain <= 600 lines.

/**
 * Derives structured props for Tier 2 Micro-Callouts (PriceTag, StatCounter, BadgeAlert, etc.)
 * directly from spoken text without waiting for LLM code generation.
 */
export function deriveMicroCalloutData(sc, idx = 0) {
  const text = `${sc.headline || ''} ${sc.spokenDialogue || ''} ${sc.supportingText || ''}`;
  const accent = sc.accentColor || ['#8b2cf5', '#10b981', '#f59e0b', '#06b6d4', '#ec4899'][idx % 5];
  const numMatch = text.match(/\b\d+(\.\d+)?%?\b/);
  if (/\b(dollar|cost|price|\$|usd|inr|sale|spend)\b/i.test(text) || /\$\d+/.test(text)) {
    return { type: 'price_tag', value: numMatch ? numMatch[0] : '$99', label: (sc.headline || 'PRICE').slice(0, 24), accentColor: '#10b981', icon: 'dollar' };
  }
  if (/\b(percent|%|stat|retention|double|growth|speed|metric|ratio)\b/i.test(text) || text.includes('%')) {
    return { type: 'stat_counter', value: numMatch ? numMatch[0] : '100%', label: (sc.headline || 'GROWTH').slice(0, 24), accentColor: '#38bdf8', icon: 'trending_up' };
  }
  if (/\b(stop|don't|mistake|wrong|danger|alert|problem|struggle|never)\b/i.test(text)) {
    return { type: 'badge_alert', value: 'ALERT', label: (sc.headline || 'CRITICAL MISTAKE').slice(0, 28), accentColor: '#ef4444', icon: 'alert_triangle' };
  }
  if (/\b(check|proven|correct|true|win|success|done)\b/i.test(text)) {
    return { type: 'check_cross', value: 'VERIFIED', label: (sc.headline || 'PROVEN METHOD').slice(0, 28), accentColor: '#10b981', icon: 'check' };
  }
  if (/\b(time|hour|minute|fast|second|clock|drain)\b/i.test(text)) {
    return { type: 'timer_chip', value: '05:00', label: (sc.headline || 'TIME DRAIN').slice(0, 24), accentColor: '#f59e0b', icon: 'clock' };
  }
  return { type: 'headline_strap', value: '', label: (sc.headline || `KEY POINT ${idx + 1}`).slice(0, 32), accentColor: accent, icon: 'zap' };
}

/**
 * Detects the visual metaphor category from spoken dialogue and headline text.
 */
export function detectVisualMetaphor(text = '') {
  const t = String(text || '').toLowerCase();
  if (/\b(cut|cutting|trim|slice|scissors|snip|split|edit|jump cut|remove|silence|dead air)\b/i.test(t)) {
    return 'cutting_scissors';
  }
  if (/\b(html|code|coding|react|css|script|tag|developer|software|program|syntax|frontend|backend)\b/i.test(t)) {
    return 'code_html';
  }
  if (/\b(retention|growth|grow|scale|chart|stat|percent|%|double|triple|metric|views|subscribers|follower)\b/i.test(t)) {
    return 'growth_chart';
  }
  if (/\b(dollar|cost|price|\$|usd|inr|money|revenue|profit|spend|cash|rich|sale|fund)\b/i.test(t) || /\$\d+/.test(t)) {
    return 'money_finance';
  }
  if (/\b(time|fast|quick|second|minute|hour|speed|clock|watch|timer|drain|waste|pace)\b/i.test(t)) {
    return 'chronograph_timer';
  }
  if (/\b(stop|don't|mistake|wrong|danger|alert|problem|struggle|never|fail|bad|warning|trap)\b/i.test(t)) {
    return 'hazard_alert';
  }
  if (/\b(check|proven|correct|true|win|success|done|hack|secret|verified|solution|rule)\b/i.test(t)) {
    return 'verified_shield';
  }
  if (/\b(year|years|change|changes|decision|decisions|choice|choices|skill|skills|opportunity|opportunities|learn|learning|lesson|lessons|step|steps|habit|habits|mindset|future|life|goal|goals|path|transform|unlock|wonder|wondered|knowledge|study|improve|progress|journey|compound)\b/i.test(t)) {
    return 'educational_pathway';
  }
  return 'dynamic_concept';
}

/**
 * Resolves context-aware visual palette & surface tokens so Tier-2/fallback visuals
 * adapt to the video's chosen design style instead of forcing dark tech HUD boxes everywhere.
 */
export function resolveSvgCardTheme(visualStyle = 'minimal_kinetic', accent = '#38bdf8') {
  if (visualStyle === 'editorial_paper') {
    return {
      cardBg: 'rgba(250, 246, 238, 0.96)',
      cardBorder: '2px solid #E4DDD0',
      shadow: '0 14px 36px rgba(28, 25, 23, 0.22)',
      textPrimary: '#1C1917',
      textMuted: '#57534E',
      pillBg: '#FDE047',
      pillText: '#1C1917',
      trackStroke: 'rgba(28, 25, 23, 0.16)',
      radius: 18,
      fontFamily: "'Georgia', 'Times New Roman', serif",
      accent: accent || '#E4491B',
    };
  }
  if (visualStyle === 'minimal_kinetic') {
    return {
      cardBg: 'rgba(255, 255, 255, 0.95)',
      cardBorder: '1.5px solid rgba(15, 23, 42, 0.14)',
      shadow: '0 14px 38px rgba(15, 23, 42, 0.18)',
      textPrimary: '#0F172A',
      textMuted: '#475569',
      pillBg: accent || '#2563EB',
      pillText: '#FFFFFF',
      trackStroke: 'rgba(15, 23, 42, 0.14)',
      radius: 22,
      fontFamily: "'Inter', 'Poppins', sans-serif",
      accent: accent || '#2563EB',
    };
  }
  if (visualStyle === 'clay_tactile' || visualStyle === 'organic_story') {
    return {
      cardBg: 'rgba(255, 251, 245, 0.95)',
      cardBorder: `2.5px solid ${accent || '#F97316'}`,
      shadow: `0 16px 36px rgba(15, 23, 42, 0.2), inset 0 -4px 10px rgba(0,0,0,0.06)`,
      textPrimary: '#1E293B',
      textMuted: '#64748B',
      pillBg: accent || '#F97316',
      pillText: '#FFFFFF',
      trackStroke: 'rgba(30, 41, 59, 0.15)',
      radius: 28,
      fontFamily: "'Poppins', sans-serif",
      accent: accent || '#F97316',
    };
  }
  return {
    cardBg: 'rgba(10, 14, 23, 0.94)',
    cardBorder: `2px solid ${accent}`,
    shadow: `0 14px 40px rgba(0,0,0,0.75), 0 0 24px ${accent}44`,
    textPrimary: '#FFFFFF',
    textMuted: '#94A3B8',
    pillBg: accent,
    pillText: '#FFFFFF',
    trackStroke: 'rgba(255,255,255,0.2)',
    radius: 24,
    fontFamily: "'Poppins', 'Inter', sans-serif",
    accent,
  };
}

/**
 * Generates sleek, floating, context-faithful Micro-Callout JSX for speaker negative space.
 * ZERO fake numbers (+280%, +365D), ZERO fake code snippets (<MotionScene />), and ZERO giant
 * boxy dashboard cards — renders a clean animated floating icon emblem + crisp spoken-point pill!
 */
export function generateCraftSvgSceneCode(sc, idx = 0, _safeBox = null) {
  const fullText = `${sc.headline || ''} ${sc.spokenDialogue || ''} ${sc.supportingText || ''}`;
  const metaphor = sc.metaphor || detectVisualMetaphor(fullText);
  const visualStyle = sc.visualStyle || 'minimal_kinetic';
  const rawAccent = sc.accentColor || ['#2563EB', '#10B981', '#E4491B', '#F59E0B', '#8B5CF6'][idx % 5];
  const theme = resolveSvgCardTheme(visualStyle, rawAccent);
  const accent = theme.accent;

  // Derive a clean, authentic 2-5 word spoken callout label directly from the speaker's actual words/headline
  const rawHeadline = String(sc.headline || '').trim();
  const cleanSpokenWords = String(sc.spokenDialogue || '')
    .replace(/[^\w\s$%+-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const derivedHeadline =
    rawHeadline && !/^BEAT\s+\d+$/i.test(rawHeadline) && !/^SCENE\s+\d+$/i.test(rawHeadline)
      ? rawHeadline.slice(0, 32)
      : cleanSpokenWords.slice(0, 4).join(' ').slice(0, 32) || 'KEY POINT';
  const headline = derivedHeadline.replace(/\\/g, '\\\\').replace(/"/g, '\\"').toUpperCase();

  // Extract a real spoken number/stat ONLY if the speaker actually said one!
  const spokenNumberMatch = String(sc.spokenDialogue || sc.headline || '').match(/(?:\$|₹|€|£)?\d+(?:[.,]\d+)?(?:\s*(?:%|x|k|m|s|ms|min|hr|hrs|days?|yrs?))?/i);
  const realMetric = spokenNumberMatch ? spokenNumberMatch[0].trim().replace(/"/g, '\\"') : '';

  const iconSvg =
    metaphor === 'cutting_scissors'
      ? `<g stroke="${accent}" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none"><circle cx="9" cy="9" r="3.5"/><circle cx="9" cy="23" r="3.5"/><line x1="25" y1="7" x2="11.8" y2="20.2"/><line x1="11.8" y1="11.8" x2="25" y2="25"/></g>`
      : metaphor === 'growth_chart' || metaphor === 'money_finance'
      ? `<g stroke="${accent}" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none"><polyline points="5,23 12,15 17,19 27,8"/><polyline points="20,8 27,8 27,15"/></g>`
      : metaphor === 'chronograph_timer'
      ? `<g stroke="${accent}" strokeWidth="2.5" strokeLinecap="round" fill="none"><circle cx="16" cy="17" r="10"/><line x1="16" y1="17" x2="16" y2="11"/><line x1="16" y1="17" x2="20.5" y2="19.5"/><line x1="13" y1="4" x2="19" y2="4"/></g>`
      : metaphor === 'hazard_alert'
      ? `<g stroke="#EF4444" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none"><path d="M16,5 L28,26 L4,26 Z"/><line x1="16" y1="13" x2="16" y2="19"/><circle cx="16" cy="22.5" r="1" fill="#EF4444"/></g>`
      : metaphor === 'verified_shield'
      ? `<g stroke="#10B981" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none"><path d="M16,4 L26,8.5 V16 C26,22 21.5,26.2 16,28.5 C10.5,26.2 6,22 6,16 V8.5 Z" fill="#10B9811A"/><polyline points="11.5,16.2 14.8,19.5 21,13"/></g>`
      : `<g stroke="${accent}" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none"><path d="M16,4 L19,13 L28,16 L19,19 L16,28 L13,19 L4,16 L13,13 Z" fill="${accent}24"/></g>`;

  const fadeExpr = 'Math.min(1, t / 0.16) * (p > 0.86 ? Math.max(0, (1 - p) / 0.14) : 1)';

  return `function Scene${sc.scene}({ t, p }) {
  const u = Math.min(1, Math.max(0, t / 0.24));
  const spring = 1 - Math.pow(1 - u, 3) * Math.cos(u * Math.PI * 1.35);
  const scale = Math.max(0.78, Math.min(1.06, 0.82 + 0.18 * spring));
  const slideY = Math.round((1 - Math.min(1, t / 0.22)) * 18 + Math.sin(t * 3.2) * 3);
  const ringScale = 1 + 0.18 * Math.sin(t * 4.5);
  const barSweep = Math.min(1, Math.max(0, (t - 0.08) / 0.36));
  return (
    <div style={{
      position: "relative",
      width: "100%",
      height: "100%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      transform: "translateY(" + slideY + "px) scale(" + scale + ")",
      opacity: ${fadeExpr},
      pointerEvents: "none",
      zIndex: 30
    }}>
      <div style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 14,
        padding: "12px 20px 12px 14px",
        borderRadius: 999,
        background: "${theme.cardBg}",
        border: "${theme.cardBorder}",
        boxShadow: "${theme.shadow}",
        backdropFilter: "blur(16px)",
        maxWidth: 390
      }}>
        <div style={{
          position: "relative",
          width: 46,
          height: 46,
          borderRadius: "50%",
          background: "${accent}1E",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0
        }}>
          <div style={{
            position: "absolute",
            inset: -3,
            borderRadius: "50%",
            border: "1.5px solid ${accent}55",
            transform: "scale(" + ringScale + ")",
            opacity: 0.55
          }} />
          <svg width="28" height="28" viewBox="0 0 32 32" style={{ overflow: "visible" }}>
            ${iconSvg}
          </svg>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
          ${realMetric ? `<span style={{ fontSize: 22, fontWeight: 900, color: "${accent}", lineHeight: 1, letterSpacing: -0.5 }}>${realMetric}</span>` : ''}
          <span style={{
            fontSize: ${realMetric ? 14 : 17},
            fontWeight: 900,
            color: "${theme.textPrimary}",
            fontFamily: "${theme.fontFamily}",
            lineHeight: 1.15,
            letterSpacing: 0.3
          }}>${headline}</span>
          <div style={{ width: "100%", height: 3, borderRadius: 99, background: "${theme.trackStroke}", overflow: "hidden" }}>
            <div style={{ width: Math.round(barSweep * 100) + "%", height: "100%", borderRadius: 99, background: "${accent}" }} />
          </div>
        </div>
      </div>
    </div>
  );
}`;
}

