import {
  CinematicStoryScene,
  CinematicWordItem,
  SpokenClauseItem,
  VisualEffectType,
} from "../cinematicStoryTypes";

export function easeInOutSine(x: number): number {
  return -(Math.cos(Math.PI * Math.max(0, Math.min(1, x))) - 1) / 2;
}

export function easeOutCubic(x: number): number {
  const clamped = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - clamped, 3);
}

export function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const clamped = Math.max(0, Math.min(1, x));
  return 1 + c3 * Math.pow(clamped - 1, 3) + c1 * Math.pow(clamped - 1, 2);
}

export function buildClausesFromWords(words: CinematicWordItem[], maxPerClause = 6): SpokenClauseItem[] {
  if (!words || words.length === 0) return [];
  const clauses: SpokenClauseItem[] = [];
  let current: CinematicWordItem[] = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    current.push(w);
    const nextW = words[i + 1];
    const endsPunct = /[.!?;,:]$/.test(w.word);
    const hasPause = nextW ? nextW.start - w.end > 0.36 : true;

    if (current.length >= maxPerClause || endsPunct || hasPause || !nextW) {
      clauses.push({
        text: current.map((item) => item.word).join(" "),
        start: current[0].start,
        end: current[current.length - 1].end,
        words: [...current],
      });
      current = [];
    }
  }
  return clauses;
}

export function drawSceneImageWithCamera(
  ctx: CanvasRenderingContext2D,
  scene: CinematicStoryScene,
  img: HTMLImageElement | undefined,
  t: number,
  W: number,
  H: number,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  const sceneDur = Math.max(0.5, scene.end - scene.start);
  const rawProg = Math.max(0, Math.min(1, (t - scene.start) / sceneDur));
  const easedProg = easeInOutSine(rawProg);

  // Organic handheld floating motion
  const floatX = Math.sin(t * 1.45 + scene.index) * 8;
  const floatY = Math.cos(t * 1.15 + scene.index) * 6;

  let zoom = 1.06;
  let panX = floatX;
  let panY = floatY;
  let rollRad = 0;

  switch (scene.cameraMotion) {
    case "push_in":
      zoom = 1.02 + 0.20 * easedProg;
      panY = -24 * easedProg + floatY;
      break;
    case "pull_out":
      zoom = 1.24 - 0.20 * easedProg;
      panY = 20 * (1 - easedProg) + floatY;
      break;
    case "pan_left":
      zoom = 1.15;
      panX = 68 * (0.5 - easedProg) + floatX;
      rollRad = -0.012 * Math.sin(rawProg * Math.PI);
      break;
    case "pan_right":
      zoom = 1.15;
      panX = -68 * (0.5 - easedProg) + floatX;
      rollRad = 0.012 * Math.sin(rawProg * Math.PI);
      break;
    case "tilt_up":
      zoom = 1.15;
      panY = 76 * (0.5 - easedProg) + floatY;
      break;
    case "dramatic_zoom":
      zoom = 1.02 + 0.26 * easeOutCubic(rawProg);
      if (rawProg < 0.22) {
        const shake = (1 - rawProg / 0.22) * 9;
        panX += Math.sin(t * 52) * shake;
        panY += Math.cos(t * 47) * shake;
      }
      break;
    default:
      zoom = 1.05 + 0.09 * Math.sin(rawProg * Math.PI);
      panX = 28 * Math.sin(rawProg * Math.PI * 2) + floatX;
      break;
  }

  if (img && img.complete && img.naturalWidth > 0) {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(W / iw, H / ih) * zoom;
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.translate(W / 2 + panX, H / 2 + panY);
    if (rollRad !== 0) ctx.rotate(rollRad);
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  } else {
    // Lush Procedural Makoto Shinkai Anime Sky & Horizon Fallback while artwork loads
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    if (scene.lightingMood === "neon_night" || scene.lightingMood === "moonlight") {
      skyGrad.addColorStop(0, "#090D24");
      skyGrad.addColorStop(0.5, "#192655");
      skyGrad.addColorStop(0.82, "#384B8C");
      skyGrad.addColorStop(1, "#7C68A6");
    } else {
      skyGrad.addColorStop(0, "#16193B");
      skyGrad.addColorStop(0.42, "#3E2F6D");
      skyGrad.addColorStop(0.74, "#9E4F6E");
      skyGrad.addColorStop(1, "#F29F6D");
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // Glowing celestial body
    ctx.save();
    ctx.shadowColor = "rgba(255, 228, 175, 0.85)";
    ctx.shadowBlur = 65;
    ctx.fillStyle = "#FFF9EC";
    ctx.beginPath();
    ctx.arc(W * 0.68 + panX * 0.4, H * 0.28 + panY * 0.4, 72 * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Renders the transparent foreground cutout layer over the background with
 * 2.5D parallax counter-drift and ease-in / ease-out pop-up / pop-in keyframes.
 */
export function drawForegroundCutoutLayer(
  ctx: CanvasRenderingContext2D,
  scene: CinematicStoryScene,
  fgImg: HTMLImageElement | undefined,
  t: number,
  W: number,
  H: number,
  alpha = 1
) {
  if (!fgImg || !fgImg.complete || fgImg.naturalWidth <= 0) return;

  const sceneDur = Math.max(0.5, scene.end - scene.start);
  const localT = Math.max(0, t - scene.start);
  const rawProg = Math.max(0, Math.min(1, localT / sceneDur));

  const enterDur = Math.min(0.65, sceneDur * 0.32);
  const enterP = Math.max(0, Math.min(1, localT / enterDur));
  const exitStart = sceneDur - Math.min(0.35, sceneDur * 0.16);
  const exitP = localT > exitStart ? Math.max(0, Math.min(1, (localT - exitStart) / Math.max(0.05, sceneDur - exitStart))) : 0;

  const easedEnter = easeOutBack(enterP);
  const easedHold = easeInOutSine(rawProg);
  const easedExit = easeInOutSine(exitP);

  // Subtle 2.5D parallax counter-drift relative to background camera
  let parallaxX = Math.sin(t * 1.15) * 14;
  let parallaxY = Math.cos(t * 1.35) * 8;
  switch (scene.cameraMotion) {
    case "pan_left":
      parallaxX += 38 * (0.5 - easedHold);
      break;
    case "pan_right":
      parallaxX -= 38 * (0.5 - easedHold);
      break;
    case "push_in":
      parallaxY -= 14 * easedHold;
      break;
    default:
      break;
  }

  let offsetX = parallaxX;
  let offsetY = parallaxY;
  let scaleBoost = 1 + 0.04 * easedHold;

  switch (scene.foregroundMotion || "pop_up") {
    case "pop_in_left":
      offsetX += (1 - easedEnter) * (-W * 0.42);
      break;
    case "pop_in_right":
      offsetX += (1 - easedEnter) * (W * 0.42);
      break;
    case "zoom_pop":
      scaleBoost *= 0.72 + 0.28 * easedEnter;
      offsetY += (1 - easedEnter) * (H * 0.08);
      break;
    case "float_parallax":
      offsetY += (1 - easedEnter) * (H * 0.1) + Math.sin(t * 1.9) * 10;
      break;
    case "pop_up":
    default:
      offsetY += (1 - easedEnter) * (H * 0.26);
      scaleBoost *= 0.92 + 0.08 * easedEnter;
      break;
  }

  const layerAlpha = alpha * Math.min(1, enterP * 2.2) * (1 - 0.35 * easedExit);
  if (layerAlpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = layerAlpha;

  const iw = fgImg.naturalWidth;
  const ih = fgImg.naturalHeight;
  const fitScale = Math.min((W * 0.92) / iw, (H * 0.88) / ih) * scaleBoost;
  const dw = iw * fitScale;
  const dh = ih * fitScale;

  ctx.translate(W / 2 + offsetX, H * 0.54 + offsetY);
  ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  ctx.drawImage(fgImg, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
}

export function drawSceneVisualEffects(
  ctx: CanvasRenderingContext2D,
  scene: CinematicStoryScene,
  t: number,
  W: number,
  H: number
) {
  const vfx = scene.visualEffect || "none";
  const textLower = `${scene.spokenText || ""} ${scene.visualPrompt || ""}`.toLowerCase();

  const activeVfx: VisualEffectType =
    vfx !== "none"
      ? vfx
      : /lightning|thunder|struck|indra|storm/i.test(textLower)
      ? "lightning_flash"
      : /soar|leap|race|fast|flew|rush|speed/i.test(textLower)
      ? "speed_lines"
      : /sun|golden fruit|blaze|solar/i.test(textLower)
      ? "sun_flare"
      : /bless|god|divine|heal|magic|spark/i.test(textLower)
      ? "divine_aura"
      : "magic_sparkles";

  const sceneDur = Math.max(0.5, scene.end - scene.start);
  const localT = Math.max(0, t - scene.start);
  const prog = Math.min(1, localT / sceneDur);

  ctx.save();

  if (activeVfx === "sun_flare" || activeVfx === "divine_aura") {
    const cx = W * 0.5;
    const cy = activeVfx === "sun_flare" ? H * 0.24 : H * 0.44;
    const rayCount = 12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.18);
    for (let i = 0; i < rayCount; i++) {
      ctx.rotate((Math.PI * 2) / rayCount);
      const rayGrad = ctx.createLinearGradient(0, 0, 0, H * 0.75);
      const pulse = 0.09 + 0.05 * Math.sin(t * 2.4 + i);
      rayGrad.addColorStop(0, `rgba(255, 226, 130, ${pulse})`);
      rayGrad.addColorStop(0.5, `rgba(255, 175, 70, ${pulse * 0.45})`);
      rayGrad.addColorStop(1, "rgba(255, 140, 30, 0)");
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(18, 0);
      ctx.lineTo(95, H * 0.75);
      ctx.lineTo(-95, H * 0.75);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const ringRadius = 110 + ((localT * 180) % 520);
    const ringAlpha = Math.max(0, 1 - ringRadius / 630) * 0.32;
    ctx.strokeStyle = `rgba(255, 232, 150, ${ringAlpha})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
    ctx.stroke();
  } else if (activeVfx === "lightning_flash") {
    const cycle = (localT * 1.45) % 1.0;
    if (cycle < 0.22) {
      const flashIntensity = (1 - cycle / 0.22) * 0.42;
      ctx.fillStyle = `rgba(210, 238, 255, ${flashIntensity})`;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.strokeStyle = `rgba(240, 250, 255, ${Math.min(1, flashIntensity * 2.3)})`;
      ctx.shadowColor = "rgba(90, 195, 255, 0.95)";
      ctx.shadowBlur = 28;
      ctx.lineWidth = 5;
      ctx.beginPath();
      let bx = W * (0.35 + ((Math.floor(localT * 2) * 0.23) % 0.35));
      let by = 0;
      ctx.moveTo(bx, by);
      for (let step = 1; step <= 9; step++) {
        bx += Math.sin(step * 7.3 + localT * 15) * 58;
        by = (H * 0.72 * step) / 9;
        ctx.lineTo(bx, by);
      }
      ctx.stroke();
      ctx.restore();
    }
  } else if (activeVfx === "speed_lines") {
    const cx = W * 0.5;
    const cy = H * 0.45;
    const lines = 36;
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < lines; i++) {
      const angle = (i / lines) * Math.PI * 2 + Math.sin(t * 8 + i) * 0.02;
      const innerR = W * (0.36 + ((i * 19 + t * 420) % 140) / 1000);
      const outerR = W * 0.95;
      const alpha = 0.14 + 0.12 * Math.sin(t * 14 + i * 3.1);
      ctx.strokeStyle = `rgba(255, 250, 235, ${alpha})`;
      ctx.lineWidth = 2 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * innerR, Math.sin(angle) * innerR);
      ctx.lineTo(Math.cos(angle) * outerR, Math.sin(angle) * outerR);
      ctx.stroke();
    }
    ctx.restore();
  } else if (activeVfx === "shockwave") {
    const waveProg = (localT * 0.75) % 1.0;
    const rad = waveProg * W * 0.85;
    const alpha = (1 - waveProg) * 0.45;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 220, 150, ${alpha})`;
    ctx.lineWidth = 6 * (1 - waveProg) + 1;
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.48, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Twinkling 4-point anime starlight sparkles
  const starCount = 10;
  for (let i = 0; i < starCount; i++) {
    const sx = ((i * 193 + Math.sin(t * 0.8 + i) * 60) % (W - 120)) + 60;
    const sy = ((i * 271 + Math.cos(t * 0.7 + i) * 50) % (H * 0.75)) + 70;
    const twinkle = Math.max(0, Math.sin(t * 3.4 + i * 1.9));
    if (twinkle > 0.25) {
      const size = (8 + (i % 3) * 5) * twinkle;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.fillStyle = `rgba(255, 248, 220, ${twinkle * 0.78})`;
      ctx.shadowColor = "rgba(255, 215, 120, 0.9)";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.quadraticCurveTo(size * 0.18, -size * 0.18, size, 0);
      ctx.quadraticCurveTo(size * 0.18, size * 0.18, 0, size);
      ctx.quadraticCurveTo(-size * 0.18, size * 0.18, -size, 0);
      ctx.quadraticCurveTo(-size * 0.18, -size * 0.18, 0, -size);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Anamorphic light-leak flash
  if (prog < 0.12 && scene.index > 1) {
    const leakAlpha = (1 - prog / 0.12) * 0.28;
    const leakGrad = ctx.createLinearGradient(0, 0, W, H * 0.6);
    leakGrad.addColorStop(0, `rgba(255, 210, 140, ${leakAlpha})`);
    leakGrad.addColorStop(0.5, `rgba(255, 140, 80, ${leakAlpha * 0.5})`);
    leakGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = leakGrad;
    ctx.fillRect(0, 0, W, H);
  }

  ctx.restore();
}

export function drawLightingAndAtmosphere(
  ctx: CanvasRenderingContext2D,
  scene: CinematicStoryScene,
  t: number,
  W: number,
  H: number
) {
  const mood = scene.lightingMood || "golden_hour";
  const atmosphere = scene.atmosphere || "golden_dust";

  ctx.save();
  if (mood === "golden_hour" || mood === "sunbeams") {
    const sunGrad = ctx.createRadialGradient(W * 0.8, H * 0.12, 20, W * 0.8, H * 0.12, W * 0.95);
    sunGrad.addColorStop(0, "rgba(255, 215, 140, 0.26)");
    sunGrad.addColorStop(0.5, "rgba(255, 165, 90, 0.10)");
    sunGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, W, H);
  } else if (mood === "twilight" || mood === "moonlight") {
    const moonGrad = ctx.createRadialGradient(W * 0.25, H * 0.15, 20, W * 0.25, H * 0.15, W * 0.85);
    moonGrad.addColorStop(0, "rgba(155, 195, 255, 0.20)");
    moonGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = moonGrad;
    ctx.fillRect(0, 0, W, H);
  } else if (mood === "neon_night") {
    const neonGrad = ctx.createLinearGradient(0, 0, W, H);
    neonGrad.addColorStop(0, "rgba(0, 217, 255, 0.10)");
    neonGrad.addColorStop(1, "rgba(255, 45, 135, 0.12)");
    ctx.fillStyle = neonGrad;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();

  if (atmosphere === "none") return;

  ctx.save();
  if (atmosphere === "rain") {
    const dropCount = 48;
    ctx.strokeStyle = "rgba(205, 228, 255, 0.38)";
    ctx.lineWidth = 2.2;
    for (let i = 0; i < dropCount; i++) {
      const rx = ((i * 97 + t * 240) % (W + 160)) - 80;
      const ry = ((i * 173 + t * 1350) % (H + 200)) - 100;
      const len = 36 + (i % 4) * 14;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - len * 0.18, ry + len);
      ctx.stroke();
    }
  } else if (atmosphere === "wind_streaks") {
    const streakCount = 12;
    for (let i = 0; i < streakCount; i++) {
      const sy = ((i * 157 + t * 40) % (H * 0.85)) + H * 0.05;
      const sx = ((i * 311 + t * 420) % (W + 500)) - 250;
      const sLen = 140 + (i % 3) * 80;
      const alpha = 0.12 + 0.12 * Math.sin(t * 2 + i);
      const grad = ctx.createLinearGradient(sx, sy, sx + sLen, sy);
      grad.addColorStop(0, "rgba(255,255,255,0)");
      grad.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + sLen * 0.5, sy - 16, sx + sLen, sy);
      ctx.stroke();
    }
  } else {
    const count = 30;
    for (let i = 0; i < count; i++) {
      const speedY = atmosphere === "embers" ? -68 : atmosphere === "sakura" ? 54 : 32;
      const driftX = Math.sin(t * 1.4 + i * 1.7) * 45;
      const rawX = (i * 137.5) % W;
      const px = (rawX + driftX + t * (atmosphere === "sakura" ? 28 : 10) + W) % W;
      const rawY = (i * 223 + t * speedY) % H;
      const py = rawY < 0 ? rawY + H : rawY;
      const pulse = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.6 + i * 2.1));

      if (atmosphere === "sakura") {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(t * 1.5 + i);
        ctx.fillStyle = `rgba(255, 205, 222, ${pulse * 0.85})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, 7 + (i % 3) * 2.5, 4 + (i % 2) * 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (atmosphere === "embers") {
        ctx.save();
        ctx.shadowColor = "rgba(255, 120, 40, 0.9)";
        ctx.shadowBlur = 14;
        ctx.fillStyle = `rgba(255, 195, 95, ${pulse})`;
        ctx.beginPath();
        ctx.arc(px, py, 2.5 + (i % 4) * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (atmosphere === "snow") {
        ctx.fillStyle = `rgba(255, 255, 255, ${pulse * 0.85})`;
        ctx.beginPath();
        ctx.arc(px, py, 3 + (i % 4) * 1.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.shadowColor =
          atmosphere === "starlight"
            ? "rgba(200, 230, 255, 0.85)"
            : "rgba(255, 225, 145, 0.85)";
        ctx.shadowBlur = 16;
        ctx.fillStyle =
          atmosphere === "starlight"
            ? `rgba(235, 248, 255, ${pulse * 0.8})`
            : `rgba(255, 236, 175, ${pulse * 0.78})`;
        ctx.beginPath();
        ctx.arc(px, py, 2.5 + (i % 5) * 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
  ctx.restore();
}

