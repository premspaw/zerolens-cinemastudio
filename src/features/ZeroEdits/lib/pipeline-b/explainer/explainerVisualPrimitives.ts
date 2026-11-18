import { type IconKey, type SceneSegment, type VisualPalette, STOP_WORDS } from './explainerTypesAndPalettes';
import { inferIconKey } from './explainerScenePlanner';
import { clamp01, easeOutBack, easeOutCubic } from './explainerSamCutout';

export function pickSpotlightVariant(scene: SceneSegment, idx: number): number {
  const hasNum = /\d/.test(scene.spokenReference || "");
  const order = [1, 2, 3, 4, 0];
  let v = order[((idx % order.length) + order.length) % order.length];
  if (v === 2 && !hasNum) v = 3;
  return v;
}

export function sceneContentWords(scene: SceneSegment): string[] {
  const raw = (scene.spokenReference || scene.headlineText || "")
    .replace(/[^a-zA-Z0-9\s'-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w.toLowerCase()));
  return raw.length > 0 ? raw : (scene.headlineText || "KEY IDEA").split(/\s+/);
}

export function drawVariantBigWords(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  scene: SceneSegment,
  t: number,
  palette: VisualPalette,
  yShift: number
) {
  const dt = Math.max(0, t - scene.start);
  const words = scene.headlineText.split(/\s+/).filter(Boolean).slice(0, 4);
  const lineH = 190;
  const startY = H / 2 - yShift - ((words.length - 1) * lineH) / 2 - 40;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  words.forEach((w, i) => {
    const local = Math.max(0, dt - i * 0.16);
    const k = easeOutBack(local / 0.32);
    const a = clamp01(local / 0.14);
    const y = startY + i * lineH;
    const isHot = i === words.length - 1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(W / 2, y);
    ctx.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k);
    ctx.rotate((i % 2 === 0 ? -1 : 1) * 0.025 * (1 - clamp01(local / 0.4)));
    ctx.font = "900 168px 'Montserrat', 'Inter', sans-serif";
    ctx.lineWidth = 14;
    ctx.strokeStyle = "rgba(0,0,0,0.65)";
    ctx.strokeText(w.toUpperCase(), 0, 0);
    ctx.fillStyle = isHot ? palette.highlight : palette.primaryText;
    ctx.fillText(w.toUpperCase(), 0, 0);
    ctx.restore();
  });
  // accent underline sweep
  const sweep = easeOutCubic(dt / 0.7);
  const uy = startY + (words.length - 1) * lineH + 120;
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 330 * sweep, uy, 660 * sweep, 18, 9);
  ctx.fill();
  ctx.restore();
}

export function drawVariantStat(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  scene: SceneSegment,
  t: number,
  palette: VisualPalette,
  yShift: number
) {
  const dt = Math.max(0, t - scene.start);
  const m = (scene.spokenReference || "").match(/(\d[\d,.]*)\s*([a-zA-Z%]+)?/);
  const target = m ? parseFloat(m[1].replace(/,/g, "")) || 0 : 0;
  const unit = (m?.[2] || "").toUpperCase();
  const prog = easeOutCubic(dt / 0.9);
  const shown = Math.round(target * prog);
  const cx = W / 2;
  const cy = H / 2 - yShift - 40;
  const R = 330;
  ctx.save();
  ctx.lineWidth = 34;
  ctx.strokeStyle = palette.isDarkCanvas ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.10)";
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = palette.accent;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog * 0.82);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 210px 'Instrument Serif', Georgia, serif";
  ctx.fillStyle = palette.primaryText;
  ctx.fillText(String(shown), cx, cy - 20);
  ctx.font = "800 48px 'JetBrains Mono', monospace";
  ctx.fillStyle = palette.highlight;
  ctx.fillText(unit || "KEY STAT", cx, cy + 120);
  ctx.font = "700 40px 'Plus Jakarta Sans', 'Inter', sans-serif";
  ctx.fillStyle = palette.secondaryText;
  const lines = wrapCanvasText(ctx, scene.headlineText, 780, 2);
  lines.forEach((ln, i) => ctx.fillText(ln, cx, cy + R + 90 + i * 54));
  ctx.restore();
}

export function drawVariantOrbit(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  scene: SceneSegment,
  t: number,
  palette: VisualPalette,
  yShift: number
) {
  const dt = Math.max(0, t - scene.start);
  const words = sceneContentWords(scene).slice(0, 5);
  const cx = W / 2;
  const cy = H / 2 - yShift - 30;
  const R = 330;
  const spin = t * 0.35;
  const keys: IconKey[] = ["sparkles", "zap", "rocket", "check", "clock"];
  ctx.save();
  ctx.strokeStyle = palette.accent + "55";
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 14]);
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  words.forEach((w, i) => {
    const ang = spin + (i / words.length) * Math.PI * 2 - Math.PI / 2;
    const local = clamp01((dt - i * 0.12) / 0.3);
    const rr = R * easeOutCubic(local);
    const nx = cx + Math.cos(ang) * rr;
    const ny = cy + Math.sin(ang) * rr;
    ctx.globalAlpha = local;
    ctx.strokeStyle = palette.accent + "88";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(nx, ny);
    ctx.stroke();
    ctx.fillStyle = palette.cardBg;
    ctx.beginPath();
    ctx.arc(nx, ny, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.stroke();
    drawCanvasIcon(ctx, inferIconKey(w) === "sparkles" ? keys[i % keys.length] : inferIconKey(w), nx, ny, 46, palette.accent);
    ctx.font = "800 30px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = palette.primaryText;
    ctx.fillText(truncateTextToWidth(ctx, w.toUpperCase(), 220), nx, ny + 100);
  });
  ctx.globalAlpha = 1;
  const pulse = 1 + 0.05 * Math.sin(t * 4);
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(cx, cy, 120 * pulse, 0, Math.PI * 2);
  ctx.fill();
  drawCanvasIcon(ctx, inferIconKey(scene.spokenReference), cx, cy, 96, "#FFFFFF");
  ctx.restore();
}

export function drawVariantQuote(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  scene: SceneSegment,
  t: number,
  palette: VisualPalette,
  yShift: number
) {
  const dt = Math.max(0, t - scene.start);
  const dur = Math.max(1, scene.end - scene.start);
  const tokens = (scene.spokenReference || scene.headlineText).split(/\s+/).filter(Boolean).slice(0, 18);
  const revealed = Math.min(tokens.length, Math.ceil((dt / (dur * 0.9)) * tokens.length));
  const cardW = 900;
  const cardH = 640;
  const cardX = (W - cardW) / 2;
  const cardY = H / 2 - yShift - cardH / 2 - 30;
  ctx.save();
  ctx.fillStyle = palette.cardBg;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 56);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = palette.cardBorder;
  ctx.stroke();
  ctx.font = "900 240px 'Instrument Serif', Georgia, serif";
  ctx.fillStyle = palette.accent;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("\u201C", cardX + 50, cardY - 10);
  ctx.font = "700 62px 'Plus Jakarta Sans', 'Inter', sans-serif";
  ctx.textBaseline = "middle";
  let x = cardX + 70;
  let y = cardY + 230;
  const maxX = cardX + cardW - 70;
  tokens.forEach((tok, i) => {
    const wW = ctx.measureText(tok + " ").width;
    if (x + wW > maxX) {
      x = cardX + 70;
      y += 84;
    }
    const on = i < revealed;
    const latest = i === revealed - 1;
    ctx.globalAlpha = on ? 1 : 0.18;
    ctx.fillStyle = latest ? palette.highlight : palette.primaryText;
    ctx.fillText(tok, x, y);
    x += wW;
  });
  ctx.restore();
}

export function truncateTextToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(s + "…").width > maxWidth) {
    s = s.slice(0, -1);
  }
  return s + "…";
}

export function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)].join(" ");
        lines.push(truncateTextToWidth(ctx, rest, maxWidth));
        return lines;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

/**
 * Draws crisp vector Lucide-style icons directly onto the 1080×1920 2D Canvas.
 */
export function drawCanvasIcon(
  ctx: CanvasRenderingContext2D,
  iconKey: IconKey | "layers",
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  const r = size / 2;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2.5, size * 0.11);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (iconKey) {
    case "scissors": {
      ctx.beginPath();
      ctx.arc(-r * 0.45, -r * 0.45, r * 0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-r * 0.45, r * 0.45, r * 0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, -r * 0.25);
      ctx.lineTo(r * 0.75, r * 0.65);
      ctx.moveTo(-r * 0.2, r * 0.25);
      ctx.lineTo(r * 0.75, -r * 0.65);
      ctx.stroke();
      break;
    }
    case "captions": {
      ctx.beginPath();
      ctx.roundRect(-r * 0.78, -r * 0.62, r * 1.56, r * 1.15, r * 0.28);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, -r * 0.18);
      ctx.lineTo(r * 0.42, -r * 0.18);
      ctx.moveTo(-r * 0.42, r * 0.18);
      ctx.lineTo(r * 0.15, r * 0.18);
      ctx.stroke();
      break;
    }
    case "sparkles": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.82);
      ctx.quadraticCurveTo(0, 0, r * 0.82, 0);
      ctx.quadraticCurveTo(0, 0, 0, r * 0.82);
      ctx.quadraticCurveTo(0, 0, -r * 0.82, 0);
      ctx.quadraticCurveTo(0, 0, 0, -r * 0.82);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case "sound": {
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, -r * 0.25);
      ctx.lineTo(-r * 0.35, -r * 0.25);
      ctx.lineTo(r * 0.1, -r * 0.65);
      ctx.lineTo(r * 0.1, r * 0.65);
      ctx.lineTo(-r * 0.35, r * 0.25);
      ctx.lineTo(-r * 0.75, r * 0.25);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.22, 0, r * 0.42, -Math.PI * 0.35, Math.PI * 0.35);
      ctx.stroke();
      break;
    }
    case "clock": {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.45);
      ctx.lineTo(0, 0);
      ctx.lineTo(r * 0.35, r * 0.22);
      ctx.stroke();
      break;
    }
    case "rocket": {
      ctx.beginPath();
      ctx.moveTo(r * 0.65, -r * 0.65);
      ctx.quadraticCurveTo(r * 0.65, r * 0.25, -r * 0.2, r * 0.55);
      ctx.lineTo(-r * 0.55, r * 0.2);
      ctx.quadraticCurveTo(-r * 0.25, -r * 0.65, r * 0.65, -r * 0.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.15, -r * 0.15, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "zap": {
      ctx.beginPath();
      ctx.moveTo(r * 0.1, -r * 0.8);
      ctx.lineTo(-r * 0.65, r * 0.08);
      ctx.lineTo(-r * 0.05, r * 0.08);
      ctx.lineTo(-r * 0.1, r * 0.8);
      ctx.lineTo(r * 0.65, -r * 0.08);
      ctx.lineTo(r * 0.05, -r * 0.08);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case "layers": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.7);
      ctx.lineTo(r * 0.78, -r * 0.25);
      ctx.lineTo(0, r * 0.2);
      ctx.lineTo(-r * 0.78, -r * 0.25);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, r * 0.2);
      ctx.lineTo(0, r * 0.65);
      ctx.lineTo(r * 0.78, r * 0.2);
      ctx.stroke();
      break;
    }
    default: {
      // check circle
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, r * 0.02);
      ctx.lineTo(-r * 0.08, r * 0.28);
      ctx.lineTo(r * 0.38, -r * 0.24);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

/**
 * Draws an AI-Directed Yapping Style Spatial Pop-Up Motion Graphic on A-Roll ("fullscreen_speaker").
 * Synced to 2.0s–2.8s word sub-beats and placed dynamically across 5 safe spatial zones
 * ("top-right", "top-left", "mid-right", "mid-left", "top-center") around the speaker's face.
 * Never collides with or repeats the Subtitle Studio (CC) captions at the bottom.
 */
