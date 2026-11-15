// server/pipeline-b/media/svgSceneLibrary.js — High-Craft Parametric SVG Motion Scenes
// Implements Tier-2 Yapping / Hydrogen visual craft fallback for Pipeline B: Scissors, Code/HTML, Charts, Timers, Alerts.
// Strict ZeroLens Law: File must remain <= 600 lines.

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
  return 'dynamic_concept';
}

/**
 * Generates bespoke, high-craft SVG JSX code for a given scene.
 * Guaranteed 100% deterministic function of { t, p }.
 */
export function generateCraftSvgSceneCode(sc, idx = 0, safeBox = null) {
  const fullText = `${sc.headline || ''} ${sc.spokenDialogue || ''} ${sc.supportingText || ''}`;
  const metaphor = sc.metaphor || detectVisualMetaphor(fullText);
  const accent = sc.accentColor || ['#38bdf8', '#10b981', '#f59e0b', '#8b2cf5', '#ec4899'][idx % 5];
  const headline = (sc.headline || `BEAT ${sc.scene}`).replace(/"/g, '\\"').toUpperCase();

  // Position prominently in the upper-half / shoulder safe zone inside 1080x1920 margins
  const boxWidth = Math.max(380, Math.min(460, Number(safeBox?.width ?? 440)));
  const boxHeight = Math.max(280, Math.min(340, Number(safeBox?.height ?? 320)));
  const boxX = Math.max(56, Math.min(1080 - boxWidth - 56, Number(safeBox?.x ?? 310)));
  const boxY = Math.max(120, Math.min(1280 - boxHeight, Number(safeBox?.y ?? 220)));

  if (metaphor === 'cutting_scissors') {
    return `function Scene${sc.scene}({ t, p }) {
  const pop = Math.min(1, Math.max(0, t / 0.25));
  const scale = 0.85 + 0.15 * Math.sin(pop * Math.PI * 0.5);
  const snipAngle = Math.sin(t * 9.0) * 16;
  const cutProgress = Math.min(1, t / 1.4);
  const cutX = -120 + cutProgress * 240;
  return (
    <div style={{
      position: "absolute",
      left: ${boxX},
      top: ${boxY},
      width: ${boxWidth},
      height: ${boxHeight},
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      transform: "scale(" + scale + ")",
      opacity: Math.min(1, t * 5),
      pointerEvents: "none",
      zIndex: 30
    }}>
      <div style={{
        padding: "16px 22px",
        borderRadius: 24,
        background: "rgba(10, 14, 23, 0.94)",
        border: "2px solid ${accent}",
        boxShadow: "0 14px 40px rgba(0,0,0,0.75), 0 0 24px ${accent}55",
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
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="50%" stopColor="${accent}" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>
          </defs>
          {/* Filmstrip Dashed Cut Guide */}
          <line x1="-150" y1="0" x2="150" y2="0" stroke="rgba(255,255,255,0.25)" strokeWidth="3" strokeDasharray="10 8" />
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
          <span style={{ fontSize: 16, fontWeight: 900, color: "#FFFFFF", letterSpacing: 0.5 }}>${headline}</span>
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
      position: "absolute",
      left: ${boxX},
      top: ${boxY},
      width: ${boxWidth},
      height: ${boxHeight},
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      transform: "scale(" + scale + ")",
      opacity: Math.min(1, t * 5),
      pointerEvents: "none",
      zIndex: 30
    }}>
      <div style={{
        width: 380,
        borderRadius: 22,
        background: "rgba(10, 14, 24, 0.95)",
        border: "2px solid ${accent}",
        boxShadow: "0 16px 42px rgba(0,0,0,0.8), 0 0 26px ${accent}44",
        backdropFilter: "blur(18px)",
        overflow: "hidden"
      }}>
        {/* Code Editor Header */}
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 14px",
          background: "rgba(255,255,255,0.06)",
          borderBottom: "1px solid rgba(255,255,255,0.1)"
        }}>
          <div style={{ display: "flex", gap: 6 }}>
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#EF4444" }} />
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#F59E0B" }} />
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#10B981" }} />
          </div>
          <span style={{ fontSize: 11, fontFamily: "monospace", color: "#94A3B8", fontWeight: 700 }}>Animation.tsx</span>
          <span style={{ fontSize: 11, fontWeight: 800, color: "${accent}" }}>HTML/TSX</span>
        </div>

        {/* Live Code Lines */}
        <div style={{ padding: "14px 18px", display: "flex", flexDirection: "column", gap: 7, fontFamily: "monospace", fontSize: 13 }}>
          <div style={{ color: "#38BDF8" }}>
            <span style={{ color: "#F472B6" }}>&lt;</span><span style={{ color: "#FBBF24" }}>HeroMotion</span>
          </div>
          <div style={{ paddingLeft: 18, color: "#94A3B8" }}>
            retention=<span style={{ color: "#34D399" }}>"100%"</span>
          </div>
          <div style={{ paddingLeft: 18, color: "#94A3B8" }}>
            renderAs=<span style={{ color: "${accent}" }}>"DynamicSVG"</span>
          </div>
          <div style={{ color: "#38BDF8" }}>
            <span style={{ color: "#F472B6" }}>/&gt;</span>
            <span style={{ opacity: cursorBlink, color: "${accent}", fontWeight: 900, marginLeft: 4 }}>|</span>
          </div>
        </div>

        {/* Bottom Headline Bar */}
        <div style={{
          padding: "8px 14px",
          background: "${accent}22",
          borderTop: "1px solid ${accent}44",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between"
        }}>
          <span style={{ fontSize: 12, fontWeight: 900, color: "#FFFFFF", textTransform: "uppercase" }}>${headline}</span>
          <span style={{ fontSize: 11, fontWeight: 800, color: "${accent}" }}>60 FPS CODE</span>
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
      position: "absolute",
      left: ${boxX},
      top: ${boxY},
      width: ${boxWidth},
      height: ${boxHeight},
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      transform: "scale(" + scale + ")",
      opacity: Math.min(1, t * 5),
      pointerEvents: "none",
      zIndex: 30
    }}>
      <div style={{
        padding: "16px 24px",
        borderRadius: 24,
        background: "rgba(10, 14, 23, 0.94)",
        border: "2px solid #10B981",
        boxShadow: "0 16px 40px rgba(0,0,0,0.75), 0 0 24px #10B98144",
        backdropFilter: "blur(18px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 12
      }}>
        {/* Animated Bar & Spline Chart */}
        <svg width="320" height="130" viewBox="0 0 320 130" style={{ overflow: "visible" }}>
          {/* Background Grid Lines */}
          {[30, 70, 110].map((y, k) => (
            <line key={k} x1="10" y1={y} x2="310" y2={y} stroke="rgba(255,255,255,0.12)" strokeWidth="1" strokeDasharray="4 4" />
          ))}

          {/* 4 Animated Rising Bars */}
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
                <rect x={bar.x} y={115 - curH} width="36" height="5" rx="2" fill="#FFFFFF" opacity="0.8" />
              </g>
            );
          })}

          {/* Glowing Climbing Polyline */}
          <polyline
            points={"48," + (115 - 35 * climb) + " 113," + (115 - 58 * climb) + " 178," + (115 - 78 * climb) + " 243," + (115 - 105 * climb)}
            fill="none"
            stroke="#10B981"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="243" cy={115 - 105 * climb} r="7" fill="#FFFFFF" stroke="#10B981" strokeWidth="3" />
        </svg>

        {/* Growth Metric Badge */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 22, fontWeight: 900, color: "#10B981", lineHeight: 1 }}>+{counterVal}%</span>
          <span style={{ fontSize: 13, fontWeight: 800, color: "#FFFFFF", textTransform: "uppercase" }}>${headline}</span>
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
      position: "absolute",
      left: ${boxX},
      top: ${boxY},
      width: ${boxWidth},
      height: ${boxHeight},
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      transform: "scale(" + scale + ")",
      opacity: Math.min(1, t * 5),
      pointerEvents: "none",
      zIndex: 30
    }}>
      <div style={{
        padding: "16px 24px",
        borderRadius: 24,
        background: "rgba(10, 14, 23, 0.94)",
        border: "2px solid #F59E0B",
        boxShadow: "0 16px 40px rgba(0,0,0,0.75), 0 0 24px #F59E0B44",
        backdropFilter: "blur(18px)",
        display: "flex",
        alignItems: "center",
        gap: 16
      }}>
        {/* Animated Stopwatch Dial */}
        <svg width="90" height="90" viewBox="-45 -45 90 90">
          <circle cx="0" cy="0" r="40" fill="#0F172A" stroke="#F59E0B" strokeWidth="3" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <line key={deg} x1="0" y1="-38" x2="0" y2="-32" stroke="#F8FAFC" strokeWidth="2" transform={"rotate(" + deg + " 0 0)"} />
          ))}
          {/* Sweeping Hand */}
          <line x1="0" y1="6" x2="0" y2="-34" stroke="#EF4444" strokeWidth="3" strokeLinecap="round" transform={"rotate(" + needleRot + " 0 0)"} />
          <circle cx="0" cy="0" r="4" fill="#FFFFFF" />
        </svg>

        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <span style={{ fontSize: 24, fontWeight: 900, color: "#FFFFFF", fontFamily: "monospace" }}>
            00:0{Math.floor(t % 10)}.{Math.floor((t * 10) % 10)}s
          </span>
          <span style={{ fontSize: 13, fontWeight: 800, color: "#F59E0B", textTransform: "uppercase" }}>${headline}</span>
        </div>
      </div>
    </div>
  );
}`;
  }

  // Default / Dynamic Concept: Verified Shield & Spark Burst
  return `function Scene${sc.scene}({ t, p }) {
  const pop = Math.min(1, Math.max(0, t / 0.25));
  const scale = 0.85 + 0.15 * Math.sin(pop * Math.PI * 0.5);
  const floatY = Math.sin(t * 3.0) * 4;
  return (
    <div style={{
      position: "absolute",
      left: ${boxX},
      top: ${boxY},
      width: ${boxWidth},
      height: ${boxHeight},
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      transform: "scale(" + scale + ") translateY(" + floatY + "px)",
      opacity: Math.min(1, t * 5),
      pointerEvents: "none",
      zIndex: 30
    }}>
      <div style={{
        padding: "16px 24px",
        borderRadius: 24,
        background: "rgba(10, 14, 23, 0.94)",
        border: "2px solid ${accent}",
        boxShadow: "0 16px 40px rgba(0,0,0,0.75), 0 0 24px ${accent}44",
        backdropFilter: "blur(18px)",
        display: "flex",
        alignItems: "center",
        gap: 14
      }}>
        {/* Animated Verified Shield Icon */}
        <svg width="56" height="56" viewBox="0 0 56 56">
          <path d="M28,6 L48,14 L48,28 C48,40 28,50 28,50 C28,50 8,40 8,28 L8,14 Z" fill="${accent}33" stroke="${accent}" strokeWidth="3" />
          <path d="M18,28 L24,34 L38,18" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 18, fontWeight: 900, color: "#FFFFFF", lineHeight: 1.1 }}>${headline}</span>
          <span style={{ fontSize: 11, fontWeight: 800, color: "${accent}", textTransform: "uppercase", letterSpacing: 0.8, marginTop: 4 }}>ZEROLENS AI STUDIO</span>
        </div>
      </div>
    </div>
  );
}`;
}

