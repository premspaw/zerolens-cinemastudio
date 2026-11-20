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
 * Generates bespoke, high-craft SVG JSX code for a given scene.
 * Guaranteed 100% deterministic function of { t, p }.
 */
export function generateCraftSvgSceneCode(sc, idx = 0, safeBox = null) {
  const fullText = `${sc.headline || ''} ${sc.spokenDialogue || ''} ${sc.supportingText || ''}`;
  const metaphor = sc.metaphor || detectVisualMetaphor(fullText);
  const visualStyle = sc.visualStyle || 'minimal_kinetic';
  const rawAccent = sc.accentColor || ['#2563EB', '#10b981', '#E4491B', '#f59e0b', '#8b5cf6'][idx % 5];
  const theme = resolveSvgCardTheme(visualStyle, rawAccent);
  const accent = theme.accent;
  const headline = (sc.headline || `BEAT ${sc.scene}`).replace(/"/g, '\\"').toUpperCase();
  const subTag = (sc.badgeText || sc.beatRole || 'KEY INSIGHT').replace(/"/g, '\\"').toUpperCase();

  // Smooth deterministic enter + exit envelope so cards never chop off harshly
  const fadeExpr = 'Math.min(1, t / 0.18) * (p > 0.88 ? Math.max(0, (1 - p) / 0.12) : 1)';

  if (metaphor === 'cutting_scissors') {
    return `function Scene${sc.scene}({ t, p }) {
  const pop = Math.min(1, Math.max(0, t / 0.25));
  const scale = 0.85 + 0.15 * Math.sin(pop * Math.PI * 0.5);
  const snipAngle = Math.sin(t * 9.0) * 16;
  const cutProgress = Math.min(1, t / 1.4);
  const cutX = -120 + cutProgress * 240;
  return (
    <div style={{
      position: "relative",
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      transform: "scale(" + scale + ")",
      opacity: ${fadeExpr},
      pointerEvents: "none",
      zIndex: 30
    }}>
      <div style={{
        padding: "16px 22px",
        borderRadius: ${theme.radius},
        background: "${theme.cardBg}",
        border: "${theme.cardBorder}",
        boxShadow: "${theme.shadow}",
        backdropFilter: "blur(18px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 12
      }}>
        {/* Animated Scissors Snipping Dashed Cut Line */}
        <svg width="340" height="150" viewBox="-170 -75 340 150" style={{ overflow: "visible" }}>
          <defs>
            <linearGradient id="scisGrad${sc.scene}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="${theme.textPrimary}" />
              <stop offset="50%" stopColor="${accent}" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>
          </defs>
          {/* Filmstrip Dashed Cut Guide */}
          <line x1="-150" y1="0" x2="150" y2="0" stroke="${theme.trackStroke}" strokeWidth="3" strokeDasharray="10 8" />
          <line x1="-150" y1="0" x2={cutX} y2="0" stroke="#EF4444" strokeWidth="4" strokeDasharray="8 6" strokeDashoffset={t * -50} />

          {/* Cut Point Spark Burst */}
          <g transform={"translate(" + cutX + ", 0)"}>
            <circle cx="0" cy="0" r={8 + Math.sin(t * 12) * 3} fill="#EF4444" opacity="0.8" />
            <circle cx="0" cy="0" r="4" fill="#FFFFFF" />
            {[-1, 1].map((dir, k) => (
              <line key={k} x1="0" y1="0" x2={dir * 18} y2={-16 + dir * 6} stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" />
            ))}
          </g>

          {/* Animated Snapping Scissors */}
          <g transform={"translate(" + cutX + ", 0)"}>
            {/* Upper Blade */}
            <g transform={"rotate(" + snipAngle + " 0 0)"}>
              <path d="M-8,-4 L85,-10 L70,0 L-8,4 Z" fill="url(#scisGrad${sc.scene})" stroke="#0F172A" strokeWidth="2" />
              <circle cx="-28" cy="18" r="16" fill="none" stroke="${accent}" strokeWidth="4.5" />
              <line x1="-8" y1="0" x2="-22" y2="12" stroke="#64748B" strokeWidth="5" strokeLinecap="round" />
            </g>
            {/* Lower Blade */}
            <g transform={"rotate(" + (-snipAngle) + " 0 0)"}>
              <path d="M-8,4 L85,10 L70,0 L-8,-4 Z" fill="url(#scisGrad${sc.scene})" stroke="#0F172A" strokeWidth="2" />
              <circle cx="-28" cy="-18" r="16" fill="none" stroke="${accent}" strokeWidth="4.5" />
              <line x1="-8" y1="0" x2="-22" y2="-12" stroke="#64748B" strokeWidth="5" strokeLinecap="round" />
            </g>
            {/* Pivot Screw */}
            <circle cx="0" cy="0" r="5" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2" />
          </g>
        </svg>

        {/* Narrative Headline Pill */}
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 900, background: "#EF4444", color: "#FFF", padding: "3px 9px", borderRadius: 8, letterSpacing: 1 }}>CUT</span>
          <span style={{ fontSize: 16, fontWeight: 900, color: "${theme.textPrimary}", fontFamily: "${theme.fontFamily}", letterSpacing: 0.4 }}>${headline}</span>
        </div>
      </div>
    </div>
  );
}`;
  }

  if (metaphor === 'code_html') {
    return `function Scene${sc.scene}({ t, p }) {
  const pop = Math.min(1, Math.max(0, t / 0.25));
  const scale = 0.85 + 0.15 * Math.sin(pop * Math.PI * 0.5);
  const cursorBlink = Math.sin(t * 7.0) > 0 ? 1 : 0;
  return (
    <div style={{
      position: "relative",
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      transform: "scale(" + scale + ")",
      opacity: ${fadeExpr},
      pointerEvents: "none",
      zIndex: 30
    }}>
      <div style={{
        width: 380,
        borderRadius: ${theme.radius},
        background: "${theme.cardBg}",
        border: "${theme.cardBorder}",
        boxShadow: "${theme.shadow}",
        backdropFilter: "blur(18px)",
        overflow: "hidden"
      }}>
        {/* Editor Header */}
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 14px",
          background: "rgba(148,163,184,0.12)",
          borderBottom: "1px solid rgba(148,163,184,0.2)"
        }}>
          <div style={{ display: "flex", gap: 6 }}>
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#EF4444" }} />
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#F59E0B" }} />
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#10B981" }} />
          </div>
          <span style={{ fontSize: 11, fontFamily: "monospace", color: "${theme.textMuted}", fontWeight: 700 }}>${subTag}</span>
        </div>

        {/* Live Lines */}
        <div style={{ padding: "14px 18px", display: "flex", flexDirection: "column", gap: 7, fontFamily: "monospace", fontSize: 13 }}>
          <div style={{ color: "${accent}" }}>
            <span>&lt;</span><span>MotionScene</span>
          </div>
          <div style={{ paddingLeft: 18, color: "${theme.textMuted}" }}>
            pace=<span style={{ color: "#10B981" }}>"synced"</span>
          </div>
          <div style={{ color: "${accent}" }}>
            <span>/&gt;</span>
            <span style={{ opacity: cursorBlink, color: "${accent}", fontWeight: 900, marginLeft: 4 }}>|</span>
          </div>
        </div>

        {/* Bottom Headline Bar */}
        <div style={{
          padding: "8px 14px",
          background: "${accent}1F",
          borderTop: "1px solid ${accent}44",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between"
        }}>
          <span style={{ fontSize: 12, fontWeight: 900, color: "${theme.textPrimary}", fontFamily: "${theme.fontFamily}", textTransform: "uppercase" }}>${headline}</span>
        </div>
      </div>
    </div>
  );
}`;
  }

  if (metaphor === 'growth_chart') {
    return `function Scene${sc.scene}({ t, p }) {
  const pop = Math.min(1, Math.max(0, t / 0.25));
  const scale = 0.85 + 0.15 * Math.sin(pop * Math.PI * 0.5);
  const climb = Math.min(1, t / 0.8);
  const counterVal = Math.round(100 + climb * 180);
  return (
    <div style={{
      position: "relative",
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      transform: "scale(" + scale + ")",
      opacity: ${fadeExpr},
      pointerEvents: "none",
      zIndex: 30
    }}>
      <div style={{
        padding: "16px 24px",
        borderRadius: ${theme.radius},
        background: "${theme.cardBg}",
        border: "${theme.cardBorder}",
        boxShadow: "${theme.shadow}",
        backdropFilter: "blur(18px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 12
      }}>
        {/* Animated Bar & Spline Chart */}
        <svg width="320" height="130" viewBox="0 0 320 130" style={{ overflow: "visible" }}>
          {[30, 70, 110].map((y, k) => (
            <line key={k} x1="10" y1={y} x2="310" y2={y} stroke="${theme.trackStroke}" strokeWidth="1" strokeDasharray="4 4" />
          ))}

          {[
            { x: 30, h: 35 },
            { x: 95, h: 58 },
            { x: 160, h: 78 },
            { x: 225, h: 105 }
          ].map((bar, i) => {
            const curH = bar.h * climb;
            return (
              <g key={i}>
                <rect x={bar.x} y={115 - curH} width="36" height={curH} rx="8" fill={i === 3 ? "#10B981" : "${accent}"} opacity={0.6 + i * 0.12} />
                <rect x={bar.x} y={115 - curH} width="36" height="5" rx="2" fill="${theme.textPrimary}" opacity="0.6" />
              </g>
            );
          })}

          <polyline
            points={"48," + (115 - 35 * climb) + " 113," + (115 - 58 * climb) + " 178," + (115 - 78 * climb) + " 243," + (115 - 105 * climb)}
            fill="none"
            stroke="#10B981"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="243" cy={115 - 105 * climb} r="7" fill="#FFFFFF" stroke="#10B981" strokeWidth="3" />
        </svg>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 22, fontWeight: 900, color: "#10B981", lineHeight: 1 }}>+{counterVal}%</span>
          <span style={{ fontSize: 13, fontWeight: 800, color: "${theme.textPrimary}", fontFamily: "${theme.fontFamily}", textTransform: "uppercase" }}>${headline}</span>
        </div>
      </div>
    </div>
  );
}`;
  }

  if (metaphor === 'chronograph_timer') {
    return `function Scene${sc.scene}({ t, p }) {
  const pop = Math.min(1, Math.max(0, t / 0.25));
  const scale = 0.85 + 0.15 * Math.sin(pop * Math.PI * 0.5);
  const needleRot = (t * 220) % 360;
  return (
    <div style={{
      position: "relative",
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      transform: "scale(" + scale + ")",
      opacity: ${fadeExpr},
      pointerEvents: "none",
      zIndex: 30
    }}>
      <div style={{
        padding: "16px 24px",
        borderRadius: ${theme.radius},
        background: "${theme.cardBg}",
        border: "${theme.cardBorder}",
        boxShadow: "${theme.shadow}",
        backdropFilter: "blur(18px)",
        display: "flex",
        alignItems: "center",
        gap: 16
      }}>
        <svg width="90" height="90" viewBox="-45 -45 90 90">
          <circle cx="0" cy="0" r="40" fill="none" stroke="${accent}" strokeWidth="3.5" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <line key={deg} x1="0" y1="-38" x2="0" y2="-32" stroke="${theme.textPrimary}" strokeWidth="2" transform={"rotate(" + deg + " 0 0)"} />
          ))}
          <line x1="0" y1="6" x2="0" y2="-34" stroke="#EF4444" strokeWidth="3" strokeLinecap="round" transform={"rotate(" + needleRot + " 0 0)"} />
          <circle cx="0" cy="0" r="4" fill="${theme.textPrimary}" />
        </svg>

        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <span style={{ fontSize: 24, fontWeight: 900, color: "${theme.textPrimary}", fontFamily: "monospace" }}>
            00:0{Math.floor(t % 10)}.{Math.floor((t * 10) % 10)}s
          </span>
          <span style={{ fontSize: 13, fontWeight: 800, color: "${accent}", fontFamily: "${theme.fontFamily}", textTransform: "uppercase" }}>${headline}</span>
        </div>
      </div>
    </div>
  );
}`;
  }

  if (metaphor === 'educational_pathway') {
    return `function Scene${sc.scene}({ t, p }) {
  const pop = Math.min(1, Math.max(0, t / 0.28));
  const scale = 0.9 + 0.1 * Math.sin(pop * Math.PI * 0.5);
  const s1 = Math.min(1, Math.max(0, t / 0.25));
  const s2 = Math.min(1, Math.max(0, (t - 0.22) / 0.28));
  const s3 = Math.min(1, Math.max(0, (t - 0.48) / 0.30));
  const lineDraw = Math.round((1 - Math.min(1, Math.max(0, (t - 0.1) / 0.75))) * 340);
  const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", transform: "scale(" + scale + ")", opacity: ${fadeExpr}, pointerEvents: "none", zIndex: 30 }}>
      <div style={{ width: 410, padding: "18px 22px", borderRadius: ${theme.radius}, background: "${theme.cardBg}", border: "${theme.cardBorder}", boxShadow: "${theme.shadow}", backdropFilter: "blur(14px)", display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 10, fontWeight: 900, background: "${theme.pillBg}", color: "${theme.pillText}", padding: "3px 9px", borderRadius: 999, letterSpacing: 0.9, textTransform: "uppercase" }}>${subTag || '1-YEAR COMPOUND PATH'}</span>
          <span style={{ fontSize: 10, fontWeight: 800, color: "${accent}" }}>+365D</span>
        </div>
        <span style={{ fontSize: 19, fontWeight: 900, color: "${theme.textPrimary}", fontFamily: "${theme.fontFamily}", lineHeight: 1.15 }}>${headline}</span>
        <svg width="366" height="96" viewBox="0 0 366 96" style={{ overflow: "visible" }}>
          <path d="M 38 70 Q 112 68 183 46 T 328 20" fill="none" stroke="${theme.trackStroke}" strokeWidth="4" strokeLinecap="round" />
          <path d="M 38 70 Q 112 68 183 46 T 328 20" fill="none" stroke="${accent}" strokeWidth="4" strokeLinecap="round" strokeDasharray="340" strokeDashoffset={lineDraw} />
          <g transform={"translate(38,70) scale(" + (0.6 + 0.4 * s1) + ")"} opacity={s1}>
            <circle r="13" fill="${accent}28" stroke="${accent}" strokeWidth="2.5" />
            <circle r="4.5" fill="${accent}" />
            <text y="24" textAnchor="middle" fill="${theme.textPrimary}" fontSize="9.5" fontWeight="900">DECISION</text>
          </g>
          <g transform={"translate(183,46) scale(" + (0.6 + 0.4 * s2) + ")"} opacity={s2}>
            <circle r="14" fill="${accent}30" stroke="${accent}" strokeWidth="2.5" />
            <path d="M-5,0 L-1,4 L6,-4" fill="none" stroke="${accent}" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <text y="25" textAnchor="middle" fill="${theme.textPrimary}" fontSize="9.5" fontWeight="900">NEW SKILL</text>
          </g>
          <g transform={"translate(328,20) scale(" + (0.6 + 0.4 * s3) + ")"} opacity={s3}>
            <circle r={16 + pulse * 4} fill="${accent}22" />
            <circle r="14" fill="${accent}" />
            <path d="M-4,4 L4,-4 M0,-4 L4,-4 L4,0" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <text y="27" textAnchor="middle" fill="${accent}" fontSize="9.5" fontWeight="900">BREAKTHROUGH</text>
          </g>
        </svg>
      </div>
    </div>
  );
}`;
  }

  const badgeSpec = metaphor === 'money_finance'
    ? { tag: subTag || 'VALUE & ROI', icon: '<text x="16" y="21" textAnchor="middle" fill="' + accent + '" fontSize="16" fontWeight="900">$</text>', bars: [0.35, 0.58, 0.92] }
    : metaphor === 'hazard_alert'
      ? { tag: subTag || 'AVOID THIS TRAP', icon: '<path d="M16,6 L27,25 L5,25 Z" fill="none" stroke="' + accent + '" strokeWidth="2.4" strokeLinejoin="round" /><line x1="16" y1="13" x2="16" y2="19" stroke="' + accent + '" strokeWidth="2.4" strokeLinecap="round" /><circle cx="16" cy="22" r="1.4" fill="' + accent + '" />', bars: [0.85, 0.5, 0.25] }
      : metaphor === 'verified_shield'
        ? { tag: subTag || 'PROVEN RULE', icon: '<path d="M16,5 L25,9 V16 C25,21.5 21,25.5 16,27.5 C11,25.5 7,21.5 7,16 V9 Z" fill="' + accent + '22" stroke="' + accent + '" strokeWidth="2.2" /><path d="M11.5,16 L14.5,19 L20.5,13" fill="none" stroke="' + accent + '" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />', bars: [0.65, 0.85, 1] }
        : { tag: subTag || 'KEY INSIGHT', icon: '<circle cx="8" cy="22" r="3" fill="' + accent + '" /><circle cx="17" cy="11" r="3.5" fill="' + accent + '" /><circle cx="26" cy="18" r="3" fill="' + accent + '" /><path d="M8,22 L17,11 L26,18" fill="none" stroke="' + accent + '" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />', bars: [0.42, 0.72, 0.96] };

  // Context-Styled Animated Concept Callout (Paper / Minimal / Tactile / Glass)
  return `function Scene${sc.scene}({ t, p }) {
  const pop = Math.min(1, Math.max(0, t / 0.25));
  const scale = 0.88 + 0.12 * Math.sin(pop * Math.PI * 0.5);
  const floatY = Math.sin(t * 2.6) * 3.5;
  const sweep = Math.min(1, Math.max(0, (t - 0.12) / 0.45));
  const b0 = Math.round(${badgeSpec.bars[0]} * 44 * sweep);
  const b1 = Math.round(${badgeSpec.bars[1]} * 44 * sweep);
  const b2 = Math.round(${badgeSpec.bars[2]} * 44 * sweep);
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", transform: "scale(" + scale + ") translateY(" + floatY + "px)", opacity: ${fadeExpr}, pointerEvents: "none", zIndex: 30 }}>
      <div style={{ padding: "18px 24px", borderRadius: ${theme.radius}, background: "${theme.cardBg}", border: "${theme.cardBorder}", boxShadow: "${theme.shadow}", backdropFilter: "blur(14px)", display: "flex", flexDirection: "column", gap: 10, maxWidth: 410 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
          <span style={{ fontSize: 10, fontWeight: 900, background: "${theme.pillBg}", color: "${theme.pillText}", padding: "3px 9px", borderRadius: 999, letterSpacing: 0.9, textTransform: "uppercase" }}>${badgeSpec.tag}</span>
          <svg width="32" height="32" viewBox="0 0 32 32">${badgeSpec.icon}</svg>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <svg width="58" height="46" viewBox="0 0 58 46" style={{ flexShrink: 0 }}>
            <rect x="4" y={44 - b0} width="12" height={Math.max(4, b0)} rx="4" fill="${accent}55" />
            <rect x="22" y={44 - b1} width="12" height={Math.max(4, b1)} rx="4" fill="${accent}99" />
            <rect x="40" y={44 - b2} width="12" height={Math.max(4, b2)} rx="4" fill="${accent}" />
          </svg>
          <span style={{ fontSize: 20, fontWeight: 900, color: "${theme.textPrimary}", fontFamily: "${theme.fontFamily}", lineHeight: 1.15 }}>${headline}</span>
        </div>
        <div style={{ height: 4, width: Math.round(sweep * 100) + "%", borderRadius: 4, background: "${accent}" }} />
      </div>
    </div>
  );
}`;
}

