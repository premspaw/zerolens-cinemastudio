import React from 'react';

export const clamp = (v: number, a = 0, b = 1) => Math.min(Math.max(a, b), Math.max(Math.min(a, b), Number.isFinite(v) ? v : a));
export const easeOutBack = (x: number) => { const c = 1.70158, c3 = c + 1, u = clamp(x); return 1 + c3 * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
export const easeInOut = (x: number) => { const u = clamp(x); return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; };
export const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
export const prog = (t: number, start: number, dur: number) => (dur <= 0 ? 1 : clamp(((Number.isFinite(t) ? t : 0) - start) / dur));
export const fract = (x: number) => x - Math.floor(x);
export const rnd = (i: number) => fract(Math.sin(i * 12.9898) * 43758.5453);
export const spring = (x: number, k = 6, f = 18) => Math.exp(-k * (Number.isFinite(x) ? x : 0)) * Math.cos(f * (Number.isFinite(x) ? x : 0));

/** Seamless scroll: shift is ALWAYS -((t*speed) % tile). Never scale the shift after the modulo. */
export const scroll = (t: number, speed: number, tile: number) => (tile <= 0 ? 0 : -(((Number.isFinite(t) ? t : 0) * speed) % tile));
/** Seamless drift for objects of width w crossing a stage of width W: wraps fully off-screen, no pop. */
export const drift = (t: number, x0: number, speed: number, W: number, w: number) => {
  const span = W + 2 * w;
  if (span <= 0) return x0;
  return (((((x0 - (Number.isFinite(t) ? t : 0) * speed) % span) + span) % span) - w);
};

/** One wave row. count must be >= ceil(1080 / tile) + 2. */
export function WaveLayer({ t = 0, y, tile = 160, count = 9, speed, fill, stroke, depth = 420 }:
  { t?: number; y: number; tile?: number; count?: number; speed: number; fill: string; stroke: string; depth?: number }) {
  const dx = scroll(t, speed, tile);
  return (
    <g transform={`translate(${dx} ${y})`}>
      {Array.from({ length: count }, (_, k) => (
        <path key={k} transform={`translate(${k * tile} 0)`}
          d={`M0,0 Q${tile / 4},${-tile * 0.35} ${tile / 2},0 T${tile},0 L${tile},${depth} L0,${depth} Z`}
          fill={fill} stroke={stroke} strokeWidth={14} strokeLinejoin="round" />
      ))}
    </g>
  );
}

/** Clay text: SVG text, outline drawn UNDER the fill, one soft shadow filter (#softShadow) defined in <defs>. */
export function ClayText({ x, y, size, children, scale = 1, rot = 0, fill = '#FFF6E8', stroke = '#3E2723' }:
  { x: number; y: number; size: number; children: React.ReactNode; scale?: number; rot?: number; fill?: string; stroke?: string }) {
  if (scale <= 0.01) return null;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${scale})`} filter="url(#softShadow)">
      <text textAnchor="middle" dominantBaseline="central" fontFamily="Poppins, Montserrat, sans-serif" fontWeight={800}
        fontSize={size} fill={fill} stroke={stroke} strokeWidth={size * 0.2} strokeLinejoin="round" paintOrder="stroke fill">{children}</text>
    </g>
  );
}

/** Accent pill behind the ONE keyword of a caption. */
export function PillCaption({ x, y, size, text = '', scale = 1, rot = 0, pill = '#E8644A', pillStroke = '#8C2F1B' }:
  { x: number; y: number; size: number; text?: string; scale?: number; rot?: number; pill?: string; pillStroke?: string }) {
  if (scale <= 0.01) return null;
  const safeText = String(text || '');
  const w = safeText.length * size * 0.66 + size * 0.9, h = size * 1.35;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${scale})`} filter="url(#softShadow)">
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2} fill={pill} stroke={pillStroke} strokeWidth={size * 0.1} />
      <text textAnchor="middle" dominantBaseline="central" fontFamily="Poppins, Montserrat, sans-serif" fontWeight={800}
        fontSize={size} fill="#FFF6E8" stroke={pillStroke} strokeWidth={size * 0.12} strokeLinejoin="round" paintOrder="stroke fill">{safeText}</text>
    </g>
  );
}

/** Clay counter + bar for a number beat. value in [0, target]. */
export function ClayCounter({ x, y, label = '', p = 0, target = 0, scale = 1, fill = '#F0A22C' }:
  { x: number; y: number; label?: string; p?: number; target?: number; scale?: number; fill?: string }) {
  const safeTarget = Number.isFinite(target) ? target : 0;
  const safeP = Number.isFinite(p) ? p : 0;
  const n = Math.round(safeTarget * easeOut(safeP));
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} filter="url(#softShadow)">
      <ClayText x={0} y={0} size={120}>{`${n.toLocaleString('en-US')} ${label}`}</ClayText>
      <rect x={-390} y={96} width={780} height={54} rx={27} fill="#B98A66" opacity={0.55} />
      <rect x={-390} y={96} width={Math.max(0, 780 * easeOut(safeP))} height={54} rx={27} fill={fill} stroke="#3E2723" strokeWidth={8} />
    </g>
  );
}

/** Shadow for an AIRBORNE hero: projected on the ground/water below, shrinks and fades with height. */
export function GroundShadow({ x, y, w, height = 0, maxHeight = 600, color = '#1A1030' }:
  { x: number; y: number; w: number; height?: number; maxHeight?: number; color?: string }) {
  const k = 1 - 0.45 * clamp((Number.isFinite(height) ? height : 0) / (maxHeight || 600));
  return <ellipse cx={x} cy={y} rx={w * k} ry={w * 0.12 * k} fill={color} opacity={0.3 * k} filter="url(#blur14)" />;
}

/** Defs every reel needs once, at the top of the single root <svg>. */
export const ClayDefs = () => (
  <defs>
    <filter id="softShadow" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="14" stdDeviation="10" floodColor="#0F0A19" floodOpacity="0.42" /></filter>
    <filter id="blur14"><feGaussianBlur stdDeviation="14" /></filter>
  </defs>
);

