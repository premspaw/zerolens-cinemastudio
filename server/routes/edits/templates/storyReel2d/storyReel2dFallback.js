// ─────────────────────────────────────────────────────────────────────────────
// SUSPENSE SERIES 2D (Flat Night-Noir 2D — `.agents/skills/suspense-series-reel/SKILL.md`)
// Authored at 720x1280 logical units per `references/visual-language.md`,
// `references/motion-recipes.md`, and `references/caption-hud.md`.
// 8-second 3-location showcase: Cold Bedroom Night -> Warm Evidence Table -> Close Face Scare Hit
// ─────────────────────────────────────────────────────────────────────────────

export function buildStoryReel2dFallbackCode({
  beats = [],
  duration = 8,
  topic = 'Baayin Taraf — Suspense Series 2D',
} = {}) {
  const safeDuration = Math.max(4, Number(duration) || 8);

  return `import React from 'react';

const TOTAL_DUR = ${safeDuration};

// Pure deterministic motion recipes (references/motion-recipes.md)
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(x) ? x : a));
const ease = (x) => {
  const u = clamp(x);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (t, t0, d) => clamp((t - t0) / Math.max(0.001, d));
const noise = (t, seed = 1) => Math.sin(t * 1.7 + seed) * 0.5 + Math.sin(t * 2.9 + seed * 2.3) * 0.5;
const pushIn = (t, dur, from = 1.0, to = 1.075) => lerp(from, to, ease(clamp(t / Math.max(0.1, dur))));
const drift = (t, ax = 6, ay = 4) => ({ x: noise(t * 0.15, 1) * ax, y: noise(t * 0.15, 2) * ay });
const breathe = (t) => 1 + Math.sin(t * 1.6) * 0.006;
const blink = (t) => {
  const p = t % 4.2;
  return p < 0.12 ? 1 - Math.sin((p / 0.12) * Math.PI) : 0;
};
const eyeDart = (t, t0, dx) => lerp(0, dx, ease(seg(t, t0, 0.12)));
const handEnter = (t, t0, dur = 0.9) => lerp(260, 0, ease(seg(t, t0, dur)));
const ringPulse = (t) => 0.5 + 0.5 * Math.sin(t * 9);
const flicker = (t) => 0.9 + noise(t * 8, 3) * 0.1;
const hit = (t, t0) => {
  const k = seg(t, t0, 0.13);
  return k > 0 && k < 1 ? Math.sin(k * Math.PI) * 0.03 : 0;
};

// Boxless Karaoke Caption (references/caption-hud.md: y=830 at 720x1280, active word #FFC72C, 6px dark stroke)
function KaraokeCaption({ words, localT, dur, y = 830 }) {
  const fade = Math.min(clamp(localT / 0.08), clamp((dur - localT) / 0.08));
  if (fade <= 0.01 || !words.length) return null;
  const activeIdx = Math.min(words.length - 1, Math.floor(clamp(localT / Math.max(0.2, dur)) * words.length));
  return (
    <g transform={\`translate(360, \${y})\`} opacity={fade}>
      <text
        x="0"
        y="0"
        textAnchor="middle"
        fontFamily="'Noto Sans Devanagari', 'Montserrat', 'Poppins', sans-serif"
        fontWeight="900"
        fontSize="50"
        stroke="#0B0B12"
        strokeWidth="10"
        strokeLinejoin="round"
        paintOrder="stroke fill"
        filter="url(#capShadow)"
      >
        {words.map((w, i) => (
          <tspan
            key={i}
            fill={i === activeIdx ? '#FFC72C' : '#FFFFFF'}
            fontSize={i === activeIdx ? '54' : '50'}
          >
            {i > 0 ? ' ' : ''}{w}
          </tspan>
        ))}
      </text>
    </g>
  );
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(currentTime, 0, TOTAL_DUR);
  const s1Dur = TOTAL_DUR * 0.36; // 0.00 - 2.88s: Cold Bedroom Night (Top-Down Bed)
  const s2Dur = TOTAL_DUR * 0.33; // 2.88 - 5.52s: Warm Evidence Table (Object Table)
  const s3Dur = TOTAL_DUR - s1Dur - s2Dur; // 5.52 - 8.00s: Cold Bedroom Close Face + 1 Scare Hit

  const shotIdx = t < s1Dur ? 0 : t < s1Dur + s2Dur ? 1 : 2;
  const localT = shotIdx === 0 ? t : shotIdx === 1 ? t - s1Dur : t - (s1Dur + s2Dur);
  const shotDur = shotIdx === 0 ? s1Dur : shotIdx === 1 ? s2Dur : s3Dur;

  const scareHit = shotIdx === 2 ? hit(localT, 0.72) : 0;
  const camScale = pushIn(localT, shotDur, 1.0, 1.075) + scareHit;
  const camDrift = drift(t, 6, 4);
  const lidClosed = blink(t + 1.4);
  const eyeScaleY = Math.max(0.08, 1 - lidClosed);
  const breathY = breathe(t);

  return (
    <div style={{ width: '100%', height: '100%', background: '#070B1E', overflow: 'hidden', position: 'relative' }}>
      <svg
        viewBox="0 0 720 1280"
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid slice"
        style={{ display: 'block', width: '100%', height: '100%' }}
      >
        <defs>
          {/* Soft radial vignette (55-70% black at corners) */}
          <radialGradient id="noirVignette" cx="50%" cy="48%" r="68%">
            <stop offset="42%" stopColor="rgba(0,0,0,0)" />
            <stop offset="100%" stopColor="rgba(3,4,10,0.70)" />
          </radialGradient>
          {/* Bedroom cold moonlight / phone glow (#6F8FE0) */}
          <radialGradient id="coldPhoneGlow" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="rgba(111, 143, 224, 0.52)" />
            <stop offset="60%" stopColor="rgba(111, 143, 224, 0.14)" />
            <stop offset="100%" stopColor="rgba(7, 11, 30, 0)" />
          </radialGradient>
          {/* Evidence table warm amber lamp (#E8A857) */}
          <radialGradient id="warmLampPool" cx="50%" cy="42%" r="62%">
            <stop offset="0%" stopColor="rgba(232, 168, 87, 0.42)" />
            <stop offset="65%" stopColor="rgba(90, 58, 34, 0.12)" />
            <stop offset="100%" stopColor="rgba(20, 11, 5, 0.65)" />
          </radialGradient>
          {/* Flat 2-tone skin & shadow */}
          <linearGradient id="skinCold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#B88E72" />
            <stop offset="65%" stopColor="#946D58" />
            <stop offset="100%" stopColor="#5B4A66" />
          </linearGradient>
          <filter id="bgSoftBlur" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
          <filter id="capShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#000000" floodOpacity="0.6" />
          </filter>
        </defs>

        {/* CAMERA STAGE GROUP (always calm pushIn + subtle drift) */}
        <g transform={\`translate(360 640) scale(\${camScale.toFixed(4)}) translate(\${(-360 + camDrift.x).toFixed(2)} \${(-640 + camDrift.y).toFixed(2)})\`}>

          {/* ================================================================= */}
          {/* SHOT 1: TOP-DOWN BEDROOM NIGHT (Cold Palette #070B1E + #6F8FE0)   */}
          {/* ================================================================= */}
          {shotIdx === 0 && (
            <g data-id="shot_bedroom_topdown">
              <rect width="720" height="1280" fill="#070B1E" />
              {/* Wooden Headboard */}
              <rect x="28" y="130" width="664" height="58" rx="8" fill="#131932" stroke="#04060F" strokeWidth="3" />
              {/* Mattress Sheet filling frame */}
              <rect x="34" y="182" width="652" height="1060" rx="18" fill="#101730" stroke="#04060F" strokeWidth="3" />

              {/* Left Pillow (Empty — with subtle head dent!) */}
              <g data-id="pillow_empty">
                <rect x="64" y="218" width="278" height="218" rx="34" fill="#1D2748" stroke="#04060F" strokeWidth="3" />
                <ellipse cx="204" cy="326" rx="74" ry="48" fill="#131B36" />
                <path d="M 145 316 Q 204 344 262 316" fill="none" stroke="#0D1329" strokeWidth="3" />
              </g>

              {/* Right Pillow (Neha lying awake — head centered at ~30% height = y 360) */}
              <g data-id="pillow_neha">
                <rect x="378" y="218" width="278" height="218" rx="34" fill="#233058" stroke="#04060F" strokeWidth="3" />
                <ellipse cx="516" cy="336" rx="84" ry="52" fill="#17203F" />
              </g>

              {/* Blanket lower half */}
              <g data-id="blanket" transform={\`translate(0 \${(breathY - 1) * 180})\`}>
                <path d="M 34 556 Q 220 520 385 554 Q 540 582 686 540 L 686 1242 L 34 1242 Z" fill="#182245" stroke="#04060F" strokeWidth="3" />
                <path d="M 34 556 Q 220 520 385 554 Q 540 582 686 540 L 686 592 Q 540 626 385 598 Q 220 564 34 600 Z" fill="#253463" stroke="#04060F" strokeWidth="3" />
                <path d="M 110 680 Q 340 650 610 700" fill="none" stroke="#111833" strokeWidth="3" />
              </g>

              {/* Neha Character Groups (head, eyes, lids, torso) — stays above y=640 */}
              <g data-id="neha_topdown" transform="translate(505, 362)">
                {/* Spread dark hair */}
                <path d="M -92 -34 C -106 34, -92 106, -54 142 L 62 142 C 98 102, 108 32, 92 -38 C 66 -98, -66 -98, -92 -34 Z" fill="#0B0C14" stroke="#04060F" strokeWidth="3" />
                {/* Purple Kurta Shoulders */}
                <g data-id="torso" transform={\`scale(1, \${breathY.toFixed(4)})\`}>
                  <path d="M -86 112 C -50 86, 50 86, 86 112 L 106 196 L -106 196 Z" fill="#4C3F6E" stroke="#04060F" strokeWidth="3" />
                </g>
                {/* Neck shadow */}
                <rect x="-20" y="62" width="40" height="36" rx="12" fill="#5B4A66" stroke="#04060F" strokeWidth="3" />
                {/* Head */}
                <g data-id="head">
                  <ellipse cx="0" cy="4" rx="64" ry="76" fill="url(#skinCold)" stroke="#04060F" strokeWidth="3" />
                  {/* Parted hair + Sindoor */}
                  <path d="M -62 -10 C -56 -64, -18 -78, 0 -66 C 18 -78, 56 -64, 62 -10 C 44 -34, 16 -46, 0 -38 C -16 -46, -44 -34, -62 -10 Z" fill="#0B0C14" stroke="#04060F" strokeWidth="3" />
                  <line x1="0" y1="-68" x2="0" y2="-40" stroke="#C8283C" strokeWidth="4" strokeLinecap="round" />
                  {/* Bindi */}
                  <circle cx="0" cy="-18" r="4.5" fill="#C8283C" />
                </g>
                {/* Eyes — primary animation: one nervous eyeDart toward the empty left pillow at t=1.1s */}
                <g data-id="eyes">
                  {[-23, 23].map((ex, i) => {
                    const gx = eyeDart(localT, 1.1, -6.5);
                    return (
                      <g key={i} transform={\`translate(\${ex}, 2) scale(1, \${eyeScaleY.toFixed(3)})\`}>
                        <ellipse cx="0" cy="0" rx="14" ry="9" fill="#E8EEF8" stroke="#04060F" strokeWidth="2.5" />
                        <circle cx={gx} cy="0" r="5.5" fill="#0B0D18" />
                        <circle cx={gx + 2} cy="-2" r="1.8" fill="#FFFFFF" />
                      </g>
                    );
                  })}
                </g>
                {/* Eyebrows (fear via brow + lid only) */}
                <path d="M -38 -14 Q -22 -20 -10 -12" fill="none" stroke="#04060F" strokeWidth="3" strokeLinecap="round" />
                <path d="M 10 -12 Q 22 -20 38 -14" fill="none" stroke="#04060F" strokeWidth="3" strokeLinecap="round" />
                {/* Small quiet mouth */}
                <path d="M -11 42 Q 0 38 11 42" fill="none" stroke="#5B3644" strokeWidth="2.8" strokeLinecap="round" />
              </g>

              {/* Glowing Phone on Empty Side of Bed (Cold Blue Light Source) */}
              <g data-id="bed_phone" transform="translate(198, 520) rotate(-9)">
                <circle cx="0" cy="0" r={118 + ringPulse(localT) * 14} fill="url(#coldPhoneGlow)" opacity={localT < 1.8 ? 0.95 : 0.35} />
                <rect x="-34" y="-62" width="68" height="124" rx="12" fill="#090D1A" stroke="#04060F" strokeWidth="3" />
                <rect x="-28" y="-54" width="56" height="106" rx="8" fill={localT < 1.8 ? '#6F8FE0' : '#1A2342'} />
                {localT < 1.8 && (
                  <g>
                    <circle cx="0" cy="-16" r="12" fill="#0F172A" />
                    <rect x="-18" y="10" width="36" height="6" rx="3" fill="#0F172A" />
                    <circle cx="-12" cy="34" r="7" fill="#D7263D" />
                    <circle cx="12" cy="34" r="7" fill="#22C55E" />
                  </g>
                )}
              </g>
            </g>
          )}

          {/* ================================================================= */}
          {/* SHOT 2: EVIDENCE / POLICE TABLE (Warm Wood #5A3A22 + Lamp #E8A857) */}
          {/* ================================================================= */}
          {shotIdx === 1 && (
            <g data-id="shot_evidence_table">
              {/* Warm Dirty Wood Table Surface */}
              <rect width="720" height="1280" fill="#5A3A22" />
              {/* Subtle Wood Grain Planks */}
              {[180, 390, 610, 840, 1060].map((wy, i) => (
                <line key={i} x1="0" y1={wy} x2="720" y2={wy + (i % 2 === 0 ? 6 : -5)} stroke="#422916" strokeWidth="3" opacity="0.65" />
              ))}
              {/* Subtle Edge Props (Case Folder & Pen) */}
              <rect x="-40" y="160" width="210" height="290" rx="6" fill="#C9B38C" stroke="#1E120A" strokeWidth="3" transform="rotate(8 65 305)" />
              <rect x="580" y="190" width="16" height="210" rx="6" fill="#1E2430" stroke="#0B0C10" strokeWidth="3" transform="rotate(-14 588 295)" />

              {/* Centered Sealed Evidence Bag (-4 deg rotation per visual-language.md) */}
              <g data-id="evidence_bag" transform="translate(350, 560) rotate(-4)">
                {/* Bag Shadow */}
                <rect x="-152" y="-212" width="316" height="442" rx="14" fill="rgba(22, 12, 5, 0.42)" />
                {/* Translucent Plastic Zip Bag */}
                <rect x="-162" y="-224" width="324" height="448" rx="14" fill="rgba(244, 240, 232, 0.22)" stroke="#1B120C" strokeWidth="3.5" />
                {/* Red Evidence Seal Tape (#C8283C) */}
                <rect x="-162" y="-196" width="324" height="46" fill="#C8283C" stroke="#1B120C" strokeWidth="3" />
                <text x="0" y="-165" textAnchor="middle" fill="#FFFFFF" fontFamily="Montserrat, sans-serif" fontSize="19" fontWeight="900" letterSpacing="2">SEALED · EVIDENCE</text>
                {/* Phone Inside Sealed Bag — pulsing muted glow */}
                <g transform="translate(0, 16) rotate(3)">
                  <circle cx="0" cy="0" r={92 + ringPulse(localT) * 16} fill="rgba(111, 143, 224, 0.30)" />
                  <rect x="-66" y="-114" width="132" height="228" rx="20" fill="#0B0F1C" stroke="#111111" strokeWidth="3.5" />
                  <rect x="-56" y="-102" width="112" height="202" rx="13" fill="#1C2847" />
                  <circle cx="0" cy="-22" r="22" fill="#6F8FE0" opacity={0.55 + ringPulse(localT) * 0.4} />
                  <rect x="-34" y="18" width="68" height="10" rx="5" fill="#CBD5E1" />
                  <rect x="-22" y="38" width="44" height="7" rx="3.5" fill="#94A3B8" />
                </g>
                {/* Blue Evidence Tag (#3B4FA0) */}
                <rect x="-126" y="152" width="252" height="44" rx="6" fill="#3B4FA0" stroke="#1B120C" strokeWidth="3" />
                <text x="0" y="180" textAnchor="middle" fill="#FFFFFF" fontFamily="JetBrains Mono, monospace" fontSize="17" fontWeight="800">ITEM #04 · 13 AUG</text>
                {/* Diagonal Plastic Specular Glare */}
                <polygon points="-136,-132 -88,-132 108,198 60,198" fill="rgba(255,255,255,0.16)" />
              </g>

              {/* Hand Entering Smoothly From Right Edge (handEnter 260->0 over 0.9s) */}
              <g data-id="hand_near" transform={\`translate(\${530 + handEnter(localT, 0.35, 0.9)}, 620) rotate(-8)\`}>
                <path d="M 38 -26 L 260 -38 L 260 36 L 38 42 Z" fill="#A67B5B" stroke="#1B120C" strokeWidth="3.5" />
                {/* Red & Gold Bangles */}
                <rect x="68" y="-32" width="9" height="74" rx="4" fill="#C8283C" stroke="#1B120C" strokeWidth="2.5" />
                <rect x="82" y="-33" width="9" height="74" rx="4" fill="#E8A857" stroke="#1B120C" strokeWidth="2.5" />
                {/* Hand & Fingers */}
                <path d="M 42 -26 C 8 -34, -28 -26, -54 -10 C -62 -2, -56 8, -40 8 L -72 10 C -82 16, -78 26, -62 28 L -58 38 C -60 48, -46 52, -32 48 L 42 42 Z" fill="#A67B5B" stroke="#1B120C" strokeWidth="3.5" strokeLinejoin="round" />
              </g>

              {/* Flickering Warm Amber Lamp Pool (#E8A857) */}
              <rect width="720" height="1280" fill="url(#warmLampPool)" opacity={flicker(localT)} pointerEvents="none" />
            </g>
          )}

          {/* ================================================================= */}
          {/* SHOT 3: CLOSE FACE RETURN TO COLD BEDROOM + 1 SCARE HIT (5.5-8s)  */}
          {/* ================================================================= */}
          {shotIdx === 2 && (
            <g data-id="shot_close_face">
              <rect width="720" height="1280" fill="#070B1E" />
              {/* Blurred Night Room Background (4-8px blur for depth) */}
              <g filter="url(#bgSoftBlur)" opacity="0.65">
                <rect x="40" y="140" width="220" height="360" fill="#131C3A" />
                <rect x="460" y="180" width="220" height="320" fill="#101833" />
              </g>

              {/* Close-Up Face (eyes + brow positioned strictly above y=640 so caption never overlaps!) */}
              <g data-id="close_face_group" transform="translate(360, 445)">
                {/* Hair Frame */}
                <path d="M -210 -120 C -240 60, -210 240, -170 360 L 170 360 C 210 240, 240 60, 210 -120 C 150 -240, -150 -240, -210 -120 Z" fill="#090B14" stroke="#04060F" strokeWidth="3.5" />
                {/* Neck & Shoulders */}
                <path d="M -180 230 C -110 185, 110 185, 180 230 L 220 420 L -220 420 Z" fill="#4C3F6E" stroke="#04060F" strokeWidth="3.5" />
                <rect x="-42" y="132" width="84" height="72" rx="22" fill="#5B4A66" stroke="#04060F" strokeWidth="3" />
                {/* Face Oval */}
                <ellipse cx="0" cy="-6" rx="142" ry="172" fill="url(#skinCold)" stroke="#04060F" strokeWidth="3.5" />
                {/* Parted Hair + Sindoor + Red Bindi */}
                <path d="M -140 -34 C -126 -146, -34 -178, 0 -156 C 34 -178, 126 -146, 140 -34 C 96 -90, 34 -112, 0 -94 C -34 -112, -96 -90, -140 -34 Z" fill="#090B14" stroke="#04060F" strokeWidth="3.5" />
                <line x1="0" y1="-158" x2="0" y2="-96" stroke="#C8283C" strokeWidth="6" strokeLinecap="round" />
                <circle cx="0" cy="-54" r="8.5" fill="#C8283C" />

                {/* Large Expressive Eyes — single nervous eyeDart left at t=0.68s */}
                {[-50, 50].map((ex, i) => {
                  const gx = eyeDart(localT, 0.68, -11);
                  return (
                    <g key={i} transform={\`translate(\${ex}, -6) scale(1, \${eyeScaleY.toFixed(3)})\`}>
                      <ellipse cx="0" cy="0" rx="31" ry="20" fill="#EBF1FA" stroke="#04060F" strokeWidth="3.5" />
                      <circle cx={gx} cy="0" r="12" fill="#090B14" />
                      <circle cx={gx + 4} cy="-4" r="3.5" fill="#FFFFFF" />
                    </g>
                  );
                })}
                {/* Fear via Eyebrows + Eyelids Only */}
                <path d="M -86 -38 Q -52 -56 -22 -34" fill="none" stroke="#04060F" strokeWidth="5" strokeLinecap="round" />
                <path d="M 22 -34 Q 52 -56 86 -38" fill="none" stroke="#04060F" strokeWidth="5" strokeLinecap="round" />
                {/* Small Quiet Mouth */}
                <ellipse cx="0" cy="92" rx="14" ry={8 + scareHit * 180} fill="#3B1A26" stroke="#04060F" strokeWidth="3" />
              </g>

              {/* Single 4-frame Exposure Bump on the Scare Hit */}
              {scareHit > 0.001 && (
                <rect width="720" height="1280" fill="#6F8FE0" opacity={scareHit * 5.5} pointerEvents="none" />
              )}
            </g>
          )}
        </g>

        {/* SOFT RADIAL VIGNETTE (55-70% black at corners) */}
        <rect width="720" height="1280" fill="url(#noirVignette)" pointerEvents="none" />

        {/* TOP HUD ZONE (references/caption-hud.md: y 24-110 at 720x1280) */}
        <g data-id="hud_top">
          {/* Top-Left Year Chip */}
          <rect x="20" y="28" width="128" height="42" rx="21" fill="rgba(0, 0, 0, 0.70)" />
          <circle cx="42" cy="49" r="5" fill="#FFFFFF" />
          <text x="58" y="56" fill="#FFFFFF" fontFamily="Montserrat, Inter, sans-serif" fontSize="21" fontWeight="700" letterSpacing="1">2026</text>
          {/* Cast Tag Under Chip */}
          <text x="24" y="92" fill="rgba(255,255,255,0.85)" fontFamily="Montserrat, Inter, sans-serif" fontSize="14" fontWeight="700" letterSpacing="1.2">
            NEHA · KABIR KI BIWI
          </text>

          {/* Top-Right Red Countdown Pill (#D7263D + white-30% outline; ticks down in Shot 3!) */}
          <rect x="446" y="28" width="254" height="42" rx="21" fill="#D7263D" stroke="rgba(255,255,255,0.32)" strokeWidth="3" />
          <text x="573" y="55" textAnchor="middle" fill="#FFFFFF" fontFamily="Montserrat, Inter, sans-serif" fontSize="18" fontWeight="800" letterSpacing="0.8">
            {shotIdx < 2 ? '19 AUG · 6 DIN BAAKI' : '19 AUG · 5 DIN BAAKI'}
          </text>
        </g>

        {/* DATE STAMP WITH THIN 1px RULES (y=1000, first 2.0s of Shot 1) */}
        {shotIdx === 0 && localT < 2.2 && (
          <g transform="translate(360, 1000)" opacity={Math.min(clamp(localT / 0.25), clamp((2.2 - localT) / 0.3))}>
            <line x1="-290" y1="-6" x2="-156" y2="-6" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
            <text x="0" y="0" textAnchor="middle" fill="rgba(255,255,255,0.88)" fontFamily="Montserrat, Inter, sans-serif" fontSize="18" fontWeight="600" letterSpacing="2">
              13 AUG 2026 · 11:45 PM
            </text>
            <line x1="156" y1="-6" x2="290" y2="-6" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
          </g>
        )}

        {/* BOXLESS KARAOKE CAPTIONS (y=830, <= 4 words, #FFC72C active highlight) */}
        {shotIdx === 0 && (
          <KaraokeCaption words={['Call', 'cut', 'ho', 'gaya.']} localT={localT} dur={s1Dur} y={830} />
        )}
        {shotIdx === 1 && (
          <KaraokeCaption words={['Phone', 'thaili', 'mein', 'tha.']} localT={localT} dur={s2Dur} y={830} />
        )}
        {shotIdx === 2 && (
          <KaraokeCaption words={['Meri', 'bagal', 'mein', 'kaun?']} localT={localT} dur={s3Dur} y={830} />
        )}
      </svg>
    </div>
  );
}
`;
}
