import { type SceneSegment, type VisualPalette, buildYappingPopupsForScene } from './explainerTypesAndPalettes';
import { inferIconKey } from './explainerScenePlanner';
import { clamp01, easeOutBack, easeOutCubic } from './explainerSamCutout';
import { wrapCanvasText, truncateTextToWidth, drawCanvasIcon } from './explainerVisualPrimitives';

export function drawStoryPopUpMotionOnSpeaker(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  scene: SceneSegment,
  t: number,
  palette: VisualPalette
) {
  const popups =
    scene.yappingPopups && scene.yappingPopups.length > 0
      ? scene.yappingPopups
      : buildYappingPopupsForScene(
          [],
          scene.spokenReference || "",
          scene.start,
          scene.end,
          scene.motionIntent || "",
          scene.headlineText || "",
          0
        );

  let activeBeat =
    popups.find((p) => t >= p.start - 0.04 && t <= p.end + 0.04) || popups[0];
  if (!activeBeat) return;

  const beatDt = Math.max(0, t - activeBeat.start);
  const beatRem = Math.max(0, activeBeat.end - t);
  const enterScale = 0.72 + 0.28 * easeOutBack(Math.min(1, beatDt / 0.24));
  const exitScale = beatRem < 0.16 ? 0.88 + 0.12 * clamp01(beatRem / 0.16) : 1.0;
  const popScale = enterScale * exitScale;
  const popAlpha = clamp01(beatDt / 0.14) * (beatRem < 0.14 ? clamp01(beatRem / 0.14) : 1);
  const floatY = Math.sin(t * 4.2) * 6;

  // Resolve spatial zone around speaker's face so pop-ups move dynamically across the screen
  let cx = W - 215;
  let cy = 265;
  let tiltDeg = -4.5;
  switch (activeBeat.zone) {
    case "top-left":
      cx = 215;
      cy = 265;
      tiltDeg = 4.5;
      break;
    case "top-right":
      cx = W - 215;
      cy = 265;
      tiltDeg = -4.5;
      break;
    case "mid-left":
      cx = 210;
      cy = 535;
      tiltDeg = 3.5;
      break;
    case "mid-right":
      cx = W - 210;
      cy = 535;
      tiltDeg = -3.5;
      break;
    case "top-center":
      cx = W / 2;
      cy = 215;
      tiltDeg = 0;
      break;
  }

  ctx.save();
  ctx.globalAlpha = popAlpha;
  ctx.translate(cx, cy + floatY);
  ctx.rotate((tiltDeg * Math.PI) / 180);
  ctx.scale(popScale, popScale);

  // Wonder's validated per-scene recipe drives the actual animated objects.
  // Older saved plans without a recipe continue through the legacy renderer below.
  if (scene.visualRecipe?.objects?.length) {
    const box = { x: -158, y: -112, w: 316, h: 224 };
    ctx.fillStyle = "rgba(9, 12, 20, 0.88)";
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.w, box.h, 28);
    ctx.fill();
    ctx.stroke();
    drawWonderVisualRecipe(ctx, scene.visualRecipe, t - activeBeat.start, box, palette);
    ctx.restore();
    return;
  }

  // Ambient glow behind pop-up object
  const glow = ctx.createRadialGradient(0, 0, 16, 0, 0, 175);
  glow.addColorStop(0, palette.accent + "88");
  glow.addColorStop(1, palette.accent + "00");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 175, 0, Math.PI * 2);
  ctx.fill();

  const prop = activeBeat.propKind;

  if (prop === "stealing_radar") {
    // Sweeping Radar Lock + "TIME THIEF" Scanner Pop-Up
    const r = 112;
    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = 28;
    ctx.fillStyle = "rgba(12, 15, 24, 0.94)";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#EF4444";
    ctx.stroke();

    // Concentric radar rings
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(239, 68, 68, 0.35)";
    for (const rr of [42, 76]) {
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Rotating radar sweep beam
    const sweepAng = t * 5.2;
    ctx.fillStyle = "rgba(239, 68, 68, 0.34)";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r - 8, sweepAng, sweepAng + 0.75);
    ctx.closePath();
    ctx.fill();

    // Pulsing target lock blip
    const blipPulse = 6 + 4 * Math.sin(t * 10);
    ctx.fillStyle = palette.highlight;
    ctx.beginPath();
    ctx.arc(28, -24, blipPulse, 0, Math.PI * 2);
    ctx.fill();

    // Bottom pill tag
    ctx.fillStyle = "#EF4444";
    ctx.beginPath();
    ctx.roundRect(-102, r - 18, 204, 46, 23);
    ctx.fill();
    ctx.font = "900 22px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`🚨 ${activeBeat.chipLabel}`, 0, r + 5);
  } else if (prop === "diamond_value") {
    // Glowing Faceted Diamond + "MOST VALUABLE" Vault Card
    const cw = 236;
    const ch = 215;
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 30;
    ctx.fillStyle = "rgba(14, 17, 28, 0.94)";
    ctx.beginPath();
    ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 36);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = palette.highlight;
    ctx.stroke();

    // Animated rotating/pulsing diamond vector
    const dScale = 1 + 0.08 * Math.sin(t * 5.5);
    ctx.save();
    ctx.translate(0, -24);
    ctx.scale(dScale, dScale);
    ctx.fillStyle = "#38BDF8";
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-36, -34);
    ctx.lineTo(36, -34);
    ctx.lineTo(58, -8);
    ctx.lineTo(0, 48);
    ctx.lineTo(-58, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = palette.highlight;
    ctx.beginPath();
    ctx.roundRect(-98, ch / 2 - 58, 196, 44, 22);
    ctx.fill();
    ctx.font = "900 21px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#111111";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`💎 ${activeBeat.chipLabel}`, 0, ch / 2 - 36);
  } else if (prop === "phone_timer") {
    // 3D-tilted Smartphone Pop-Up + Ticking 05:00 Timer Badge
    const pw = 186;
    const ph = 300;
    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = "#11131A";
    ctx.beginPath();
    ctx.roundRect(-pw / 2, -ph / 2, pw, ph, 34);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 5;
    ctx.strokeStyle = palette.highlight;
    ctx.stroke();

    const sx = -pw / 2 + 12;
    const sy = -ph / 2 + 16;
    const sw = pw - 24;
    const sh = ph - 32;
    const scrGrad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    scrGrad.addColorStop(0, "#1F2437");
    scrGrad.addColorStop(1, "#0F121C");
    ctx.fillStyle = scrGrad;
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sh, 24);
    ctx.fill();

    // Dynamic notch
    ctx.fillStyle = "#07080D";
    ctx.beginPath();
    ctx.roundRect(-28, sy + 8, 56, 12, 6);
    ctx.fill();

    // Scrolling mini feed cards inside phone
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(sx + 8, sy + 28, sw - 16, sh - 84, 16);
    ctx.clip();
    const scrollOffset = (t * 95) % 86;
    for (let i = -1; i < 3; i++) {
      const cardY = sy + 34 + i * 64 - scrollOffset;
      ctx.fillStyle = i % 2 === 0 ? palette.accent + "CC" : "rgba(255,255,255,0.16)";
      ctx.beginPath();
      ctx.roundRect(sx + 14, cardY, sw - 28, 50, 12);
      ctx.fill();
    }
    ctx.restore();

    const mins = Math.min(60, 5 + Math.floor(beatDt * 18));
    const chipW = 168;
    const chipH = 52;
    ctx.fillStyle = palette.highlight;
    ctx.beginPath();
    ctx.roundRect(-chipW / 2, ph / 2 - 40, chipW, chipH, 26);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#111111";
    ctx.stroke();

    ctx.font = "900 26px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#111111";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`⏱ ${String(mins).padStart(2, "0")}:00`, 0, ph / 2 - 14);
  } else if (prop === "time_drain") {
    // High-Speed Spinning Chronograph Clock Pop-Up with Draining Time Arc
    const r = 116;
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 30;
    ctx.fillStyle = "rgba(14, 17, 26, 0.94)";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.stroke();

    const sweep = clamp01(0.25 + (beatDt % 2.0) / 2.0) * Math.PI * 1.85;
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 12;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, r - 12, -Math.PI / 2, -Math.PI / 2 + sweep);
    ctx.stroke();

    const minAng = t * 7.5;
    const hrAng = t * 1.6;
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(hrAng) * 46, Math.sin(hrAng) * 46);
    ctx.stroke();

    ctx.strokeStyle = palette.highlight;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(minAng) * 74, Math.sin(minAng) * 74);
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.roundRect(-96, r - 14, 192, 46, 23);
    ctx.fill();
    ctx.font = "900 22px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(activeBeat.chipLabel, 0, r + 9);
  } else if (prop === "social_feed") {
    // Floating 3D Social Reel Card Stack ("OTHERS' FEED")
    const cw = 228;
    const ch = 248;
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 28;
    ctx.fillStyle = "rgba(14, 17, 26, 0.94)";
    ctx.beginPath();
    ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 36);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 4;
    ctx.strokeStyle = palette.accent;
    ctx.stroke();

    // 2 sliding reel cards inside
    for (let i = 0; i < 2; i++) {
      const yOff = -62 + i * 66 - ((t * 48) % 32);
      ctx.fillStyle = i === 0 ? "rgba(255,255,255,0.16)" : palette.accent + "55";
      ctx.beginPath();
      ctx.roundRect(-cw / 2 + 22, yOff, cw - 44, 52, 16);
      ctx.fill();
      ctx.fillStyle = palette.highlight;
      ctx.beginPath();
      ctx.arc(-cw / 2 + 50, yOff + 26, 14, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.roundRect(-96, ch / 2 - 54, 192, 42, 21);
    ctx.fill();
    ctx.font = "900 20px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`👁 ${activeBeat.chipLabel}`, 0, ch / 2 - 33);
  } else if (prop === "dream_target" || prop === "future_rocket") {
    // Glowing Target / Rocket Launch Trajectory Widget ("YOUR DREAMS" / "YOUR FUTURE")
    const cw = 236;
    const ch = 228;
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 28;
    ctx.fillStyle = "rgba(14, 17, 26, 0.94)";
    ctx.beginPath();
    ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 36);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = palette.highlight;
    ctx.stroke();

    drawCanvasIcon(
      ctx,
      prop === "future_rocket" ? "rocket" : "sparkles",
      0,
      -26 + Math.sin(t * 6) * 5,
      78,
      palette.highlight
    );

    ctx.fillStyle = palette.highlight;
    ctx.beginPath();
    ctx.roundRect(-100, ch / 2 - 56, 200, 44, 22);
    ctx.fill();
    ctx.font = "900 21px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#111111";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`🚀 ${activeBeat.chipLabel}`, 0, ch / 2 - 34);
  } else if (prop === "battery_alert") {
    // Animated Draining Battery + Urgent Low-Time Alert
    const bw = 220;
    const bh = 124;
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 28;
    ctx.fillStyle = "rgba(14, 17, 26, 0.94)";
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 28);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#FFFFFF";
    ctx.stroke();

    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(bw / 2 + 4, -22, 12, 44, 5);
    ctx.fill();

    const pct = Math.max(0.1, 0.85 - (beatDt % 2.2) / 2.6);
    const fillW = (bw - 24) * pct;
    ctx.fillStyle = pct < 0.35 ? "#EF4444" : palette.highlight;
    ctx.beginPath();
    ctx.roundRect(-bw / 2 + 12, -bh / 2 + 12, fillW, bh - 24, 18);
    ctx.fill();

    ctx.font = "900 30px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`⚡ ${Math.round(pct * 100)}%`, 0, 0);
  } else if (prop === "build_blocks") {
    // Rising 3D Building Blocks + Rocket Pop-Up
    const boxW = 228;
    const boxH = 224;
    ctx.shadowColor = "rgba(0,0,0,0.58)";
    ctx.shadowBlur = 28;
    ctx.fillStyle = "rgba(14, 17, 26, 0.94)";
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 36);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = palette.highlight;
    ctx.stroke();

    for (let i = 0; i < 3; i++) {
      const stepProg = easeOutBack(clamp01((beatDt - i * 0.14) / 0.3));
      const bw = 156 - i * 22;
      const bh = 38;
      const by = 44 - i * 46 - (1 - stepProg) * 32;
      ctx.globalAlpha = popAlpha * stepProg;
      ctx.fillStyle = i === 2 ? palette.highlight : palette.accent;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, by, bw, bh, 12);
      ctx.fill();
    }
    ctx.globalAlpha = popAlpha;
    ctx.font = "900 21px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`🚀 ${activeBeat.chipLabel}`, 0, 84);
  } else if (prop === "money_ticker" || prop === "metric_counter") {
    // Live Animated Bar Chart + Counter Pop-Up
    const boxW = 236;
    const boxH = 216;
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 28;
    ctx.fillStyle = "rgba(14, 17, 26, 0.94)";
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 34);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#10B981";
    ctx.stroke();

    // 4 rising bars
    for (let i = 0; i < 4; i++) {
      const p = easeOutCubic(clamp01((beatDt - i * 0.08) / 0.4));
      const bh = (32 + i * 22) * p;
      const bx = -72 + i * 38;
      ctx.fillStyle = i === 3 ? "#10B981" : palette.highlight;
      ctx.beginPath();
      ctx.roundRect(bx, 34 - bh, 26, Math.max(10, bh), 8);
      ctx.fill();
    }

    ctx.font = "900 22px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(activeBeat.chipLabel, 0, 72);
  } else if (prop === "code_terminal") {
    // macOS-Style Live Code Terminal Pop-Up
    const boxW = 244;
    const boxH = 196;
    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = 28;
    ctx.fillStyle = "#0D1117";
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 28);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 4;
    ctx.strokeStyle = palette.accent;
    ctx.stroke();

    // Window traffic lights
    const dotColors = ["#EF4444", "#F59E0B", "#10B981"];
    dotColors.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(-boxW / 2 + 28 + i * 20, -boxH / 2 + 26, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    // Animated code lines
    for (let i = 0; i < 3; i++) {
      const wProg = easeOutCubic(clamp01((beatDt - i * 0.12) / 0.35));
      ctx.fillStyle = i === 1 ? palette.highlight : "rgba(255,255,255,0.45)";
      ctx.beginPath();
      ctx.roundRect(-boxW / 2 + 24, -24 + i * 26, (150 - i * 24) * wProg, 12, 6);
      ctx.fill();
    }

    ctx.font = "800 20px 'JetBrains Mono', monospace";
    ctx.fillStyle = palette.highlight;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`> ${activeBeat.chipLabel}`, 0, boxH / 2 - 28);
  } else {
    // Dynamic Script Glassmorphic UI Card tailored to the exact spoken words
    const boxW = 248;
    const boxH = 192;
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 28;
    ctx.fillStyle = "rgba(14, 17, 26, 0.92)";
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 34);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = palette.highlight;
    ctx.stroke();

    // Animated icon badge
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(0, -24, 42, 0, Math.PI * 2);
    ctx.fill();
    drawCanvasIcon(
      ctx,
      inferIconKey(activeBeat.chipLabel || scene.spokenReference),
      0,
      -24,
      46,
      "#FFFFFF"
    );

    ctx.font = "900 22px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(truncateTextToWidth(ctx, activeBeat.chipLabel, boxW - 32), 0, 54);
  }

  ctx.restore();
}

export function drawWonderVisualRecipe(
  ctx: CanvasRenderingContext2D,
  recipe: NonNullable<SceneSegment["visualRecipe"]>,
  elapsed: number,
  bounds: { x: number; y: number; w: number; h: number },
  palette: VisualPalette
) {
  const positions: Record<string, [number, number]> = {
    "upper-left": [0.23, 0.28],
    "upper-right": [0.77, 0.28],
    center: [0.5, 0.52],
    "lower-left": [0.23, 0.76],
    "lower-right": [0.77, 0.76],
  };
  const objects = recipe.objects.slice(0, 5);
  const style = recipe.style || "procedural";
  const fallbackSlots: Array<keyof typeof positions> = objects.length <= 2
    ? ["upper-left", "lower-right", "upper-right", "lower-left", "center"]
    : ["upper-left", "upper-right", "center", "lower-left", "lower-right"];
  const occupiedSlots = new Set<string>();
  const backdropColors: [string, string] = style === "clay_3d"
    ? ["#FFF1D6", "#F2C06B"]
    : style === "paper_cut" || style === "paper_card"
    ? ["#FFF9EB", "#E8DDC8"]
    : style === "glass"
    ? ["#E5F7FF", "#A6DDF3"]
    : style === "anime"
    ? ["#FFF0F4", "#FFE2AC"]
    : style === "black_neon"
    ? ["#070A12", "#17152A"]
    : ["#FFF7E9", "#D8E9FA"];
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(bounds.x, bounds.y, bounds.w, bounds.h, 32);
  ctx.clip();
  const recipeBg = ctx.createLinearGradient(bounds.x, bounds.y, bounds.x + bounds.w, bounds.y + bounds.h);
  recipeBg.addColorStop(0, backdropColors[0]);
  recipeBg.addColorStop(1, backdropColors[1]);
  ctx.fillStyle = recipeBg;
  ctx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
  const recipeGlow = ctx.createRadialGradient(bounds.x + bounds.w * 0.5, bounds.y + bounds.h * 0.42, 12, bounds.x + bounds.w * 0.5, bounds.y + bounds.h * 0.42, bounds.w * 0.72);
  recipeGlow.addColorStop(0, style === "black_neon" ? "rgba(94,75,190,0.48)" : "rgba(255,255,255,0.48)");
  recipeGlow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = recipeGlow;
  ctx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
  ctx.restore();

  ctx.save();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = palette.accent || "#D5FF40";
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.roundRect(bounds.x, bounds.y, bounds.w, bounds.h, 32);
  ctx.stroke();
  ctx.restore();
  objects.forEach((item, index) => {
    let resolvedPosition: keyof typeof positions = positions[item.position] ? item.position : "center";
    if (occupiedSlots.has(resolvedPosition)) {
      resolvedPosition = fallbackSlots.find((position) => !occupiedSlots.has(position)) || "center";
    }
    occupiedSlots.add(resolvedPosition);
    const [baseX, baseY] = positions[resolvedPosition];
    const phase = elapsed * 4 + index * 1.7;
    const scatterX = item.motion === "scatter" ? Math.sin(phase * 0.8) * 0.035 : 0;
    const scatterY = item.motion === "scatter" ? Math.cos(phase * 0.65) * 0.035 : 0;
    const float = item.motion === "rise" || item.motion === "scatter" ? -Math.min(bounds.h * 0.08, Math.max(0, elapsed) * 42) : 0;
    const slideX = item.motion === "slide" ? Math.sin(phase) * bounds.w * 0.035 : 0;
    const pulse = item.motion === "pulse" || item.motion === "unfold" ? 0.86 + Math.sin(phase) * 0.14 : 1;
    const orbit = item.motion === "orbit" ? phase * 0.35 : 0;
    const cx = bounds.x + bounds.w * (baseX + scatterX) + slideX;
    const cy = bounds.y + bounds.h * (baseY + scatterY) + float;
    // Scale recipe objects to the actual canvas region. The old fixed 82px marks
    // were tiny on a 1080x1920 frame and their 12px labels were nearly unreadable.
    const size = Math.min(
      bounds.w / (objects.length <= 2 ? 3.1 : objects.length >= 4 ? 4.0 : 3.45),
      bounds.h / 3.1
    ) * (index % 2 === 0 ? 1 : 0.9);
    const color = style === "clay_3d"
      ? (index % 2 === 0 ? "#F4A261" : "#E76F51")
      : style === "paper_cut" || style === "paper_card"
      ? (index % 2 === 0 ? "#D1495B" : "#00798C")
      : style === "black_neon"
      ? (index % 2 === 0 ? "#00F0FF" : "#FF2BD6")
      : style === "anime"
      ? (index % 2 === 0 ? "#FF3366" : "#FFE600")
      : ["#E8473F", "#2563EB", "#0F9D78", "#8B4FE8", "#D97706"][index % 5];

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(orbit + (item.shape === "diamond" ? Math.PI / 4 : 0));
    ctx.scale(pulse, pulse);
    ctx.shadowColor = color + "99";
    ctx.shadowBlur = style === "black_neon" ? 34 : style === "clay_3d" ? 30 : style === "glass" ? 26 : 18;
    ctx.shadowOffsetY = style === "clay_3d" ? 14 : style === "paper_cut" || style === "paper_card" ? 10 : 2;
    if (style === "clay_3d" && item.shape !== "line") {
      const clay = ctx.createRadialGradient(-size * 0.16, -size * 0.2, 2, 0, 0, size * 0.8);
      clay.addColorStop(0, "#FFF2D8");
      clay.addColorStop(0.35, color);
      clay.addColorStop(1, "#A94F3F");
      ctx.fillStyle = clay;
    } else if (style === "paper_card") {
      ctx.fillStyle = "#FFFDF7";
    } else if (style === "paper_cut") {
      ctx.fillStyle = color;
    } else if (style === "glass") {
      ctx.fillStyle = "rgba(255,255,255,0.78)";
    } else if (style === "black_neon") {
      ctx.fillStyle = item.shape === "line" ? color : "rgba(8,10,18,0.82)";
    } else {
      ctx.fillStyle = color;
    }
    ctx.strokeStyle = style === "paper_cut" || style === "paper_card" ? "#253247" : style === "glass" ? "#FFFFFF" : color;
    ctx.lineWidth = item.shape === "line" ? 9 : style === "black_neon" ? 5 : 4;
    ctx.beginPath();
    if (item.shape === "circle") ctx.arc(0, 0, size * 0.43, 0, Math.PI * 2);
    else if (item.shape === "diamond") {
      ctx.moveTo(0, -size * 0.48); ctx.lineTo(size * 0.48, 0);
      ctx.lineTo(0, size * 0.48); ctx.lineTo(-size * 0.48, 0); ctx.closePath();
    } else if (item.shape === "line") {
      ctx.moveTo(-size * 0.5, 0); ctx.lineTo(size * 0.5, 0);
    } else if (item.shape === "rect") ctx.roundRect(-size * 0.48, -size * 0.36, size * 0.96, size * 0.72, 12);
    if (item.shape === "line") ctx.stroke();
    else if (item.shape !== "text") {
      if (item.shape === "rect" && style === "paper_card") {
        ctx.fillStyle = "#FFFDF7";
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#2B2723";
        ctx.font = "800 11px 'JetBrains Mono', monospace";
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText("SCENE NOTE", -size * 0.36, -size * 0.24, size * 0.7);
        ctx.fillStyle = color;
        ctx.font = "900 14px 'Montserrat', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(item.label || "").slice(0, 20), 0, size * 0.05, size * 0.78);
      } else {
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.shadowBlur = 0;
    // Draw a semantic pictogram from Wonder's concrete object label so the scene
    // reads as an illustration instead of a row of arbitrary geometry.
    const objectLabel = String(item.label || "").toLowerCase();
    const pictogramColor = style === "paper_card" || style === "glass" ? color : "#FFFFFF";
    const iconSize = size * 0.62;
    if (/phone|mobile|screen|feed|app/.test(objectLabel)) {
      ctx.strokeStyle = pictogramColor;
      ctx.lineWidth = Math.max(4, size * 0.045);
      ctx.beginPath(); ctx.roundRect(-iconSize * 0.28, -iconSize * 0.47 - size * 0.12, iconSize * 0.56, iconSize * 0.94, iconSize * 0.09); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-iconSize * 0.12, -iconSize * 0.36 - size * 0.12); ctx.lineTo(iconSize * 0.12, -iconSize * 0.36 - size * 0.12); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, iconSize * 0.37 - size * 0.12, size * 0.012, 0, Math.PI * 2); ctx.fillStyle = pictogramColor; ctx.fill();
    } else if (/chart|graph|growth|sales|money|revenue|coin|profit|metric/.test(objectLabel)) {
      const iconY = -size * 0.12;
      ctx.strokeStyle = pictogramColor;
      ctx.fillStyle = pictogramColor;
      ctx.lineWidth = Math.max(4, size * 0.045);
      [-0.25, -0.02, 0.21].forEach((x, barIndex) => {
        ctx.beginPath(); ctx.roundRect(size * x, iconY + size * (0.15 - barIndex * 0.13), size * 0.13, size * (0.18 + barIndex * 0.13), size * 0.025); ctx.fill();
      });
      ctx.beginPath(); ctx.moveTo(-size * 0.30, iconY - size * 0.12); ctx.lineTo(-size * 0.04, iconY - size * 0.27); ctx.lineTo(size * 0.12, iconY - size * 0.16); ctx.lineTo(size * 0.32, iconY - size * 0.39); ctx.stroke();
    } else {
      drawCanvasIcon(ctx, inferIconKey(objectLabel), 0, -size * 0.12, iconSize, pictogramColor);
    }
    ctx.fillStyle = style === "black_neon" ? "#FFFFFF" : "#172033";
    ctx.font = `900 ${item.shape === "text" ? 27 : 22}px 'Montserrat', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const label = String(item.label || "").slice(0, 20);
    ctx.fillText(label, 0, size * 0.30, size * 1.65);
    ctx.restore();
  });

  if (recipe.metaphor) {
    ctx.save();
    ctx.fillStyle = style === "black_neon" ? "#FFFFFF" : "#172033";
    ctx.font = "800 24px 'Montserrat', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(recipe.metaphor.slice(0, 72).toUpperCase(), bounds.x + bounds.w / 2, bounds.y + bounds.h - 12, bounds.w - 24);
    ctx.restore();
  }
  void palette;
}

/**
 * Draws a 100% Full-Screen AI-Directed Story Visual Animation on short 3-second B-Roll bursts
 * ("fullscreen_animation" or "sam_cutout"). Completes its full energetic motion arc inside the
 * 3.0s–3.2s cutaway window so it never drags or bores the viewer.
 */
