import { type SceneSegment, type StoryVisualArchetype, type VisualPalette, inferStoryVisualArchetype } from './explainerTypesAndPalettes';
import { clamp01, easeOutBack, easeOutCubic } from './explainerSamCutout';
import { wrapCanvasText, truncateTextToWidth, drawCanvasIcon, drawVariantOrbit } from './explainerVisualPrimitives';
import { drawWonderVisualRecipe } from './explainerPopupAndRecipes';

export function drawFullScreenStoryAnimation(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  scene: SceneSegment,
  t: number,
  palette: VisualPalette,
  yShift: number,
  hasVideo: boolean = false
) {
  const isWonderRecipe = Boolean(scene.visualRecipe?.objects?.length && scene.technique === "procedural_graphic");
  const winStart = scene.cutawayWindow ? scene.cutawayWindow.start : scene.start;
  const winEnd = scene.cutawayWindow
    ? scene.cutawayWindow.end
    : isWonderRecipe
    ? scene.end
    : Math.min(scene.end, scene.start + 3.2);
  const dt = Math.max(0, t - winStart);
  const dur = Math.max(1.2, winEnd - winStart);
  const prog = clamp01(dt / (dur * 0.85));
  const enterScale = 0.92 + 0.08 * easeOutBack(Math.min(1, dt / 0.26));
  const arch: StoryVisualArchetype =
    scene.storyArchetype ||
    inferStoryVisualArchetype(
      scene.spokenReference || "",
      scene.motionIntent || "",
      scene.headlineText || "",
      scene.technique || ""
    );

  const cx = W / 2;
  const cy = H / 2 - yShift - 40;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(enterScale, enterScale);
  ctx.translate(-cx, -cy);

  if (scene.visualRecipe?.objects?.length) {
    const recipeStyle = scene.visualRecipe.style || "procedural";
    const recipeBackground: [string, string] = recipeStyle === "clay_3d"
      ? ["#FFF1D6", "#F2C06B"]
      : recipeStyle === "paper_cut" || recipeStyle === "paper_card"
      ? ["#FFF9EB", "#E8DDC8"]
      : recipeStyle === "glass"
      ? ["#E5F7FF", "#A6DDF3"]
      : recipeStyle === "anime"
      ? ["#FFF0F4", "#FFE2AC"]
      : recipeStyle === "black_neon"
      ? ["#070A12", "#17152A"]
      : ["#FFF7E9", "#D8E9FA"];

    // In talking-head videos, NEVER erase the speaker with a solid full-screen backdrop!
    if (!hasVideo) {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, recipeBackground[0]);
      bg.addColorStop(1, recipeBackground[1]);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      const glow = ctx.createRadialGradient(cx, cy - 80, 30, cx, cy, 760);
      glow.addColorStop(0, recipeStyle === "black_neon" ? "rgba(94,75,190,0.48)" : "rgba(255,255,255,0.48)");
      glow.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 64px 'Montserrat', sans-serif";
    ctx.fillStyle = recipeStyle === "black_neon" || hasVideo ? "#FFFFFF" : "#172033";
    ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
    ctx.shadowBlur = hasVideo ? 14 : (recipeStyle === "black_neon" ? 18 : 0);
    ctx.fillText((scene.headlineText || scene.visualRecipe.metaphor || "").toUpperCase(), cx, 230, W - 120);
    ctx.shadowBlur = 0;
    drawWonderVisualRecipe(
      ctx,
      scene.visualRecipe,
      dt,
      { x: 70, y: 360, w: W - 140, h: 940 },
      palette
    );
    ctx.restore();
    return;
  }

  if (arch === "phone_timer") {
    // FULL-SCREEN UI MOCKUP: Hand-drawn / sleek Smartphone + Brand-Orange Screen + 5:00 -> 60:00 Timer
    const phoneW = 540;
    const phoneH = 980;
    const px = cx - phoneW / 2;
    const py = cy - phoneH / 2;

    // Outer ambient glow
    const glow = ctx.createRadialGradient(cx, cy, 80, cx, cy, 560);
    glow.addColorStop(0, palette.accent + "66");
    glow.addColorStop(1, palette.accent + "00");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 560, 0, Math.PI * 2);
    ctx.fill();

    // Phone chassis
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 55;
    ctx.shadowOffsetY = 24;
    ctx.fillStyle = "#12151E";
    ctx.beginPath();
    ctx.roundRect(px, py, phoneW, phoneH, 76);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 8;
    ctx.strokeStyle = palette.cardBorder;
    ctx.stroke();

    // Screen area lighting up in brand orange / accent gradient
    const sx = px + 26;
    const sy = py + 32;
    const sw = phoneW - 52;
    const sh = phoneH - 64;
    const screenGrad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    screenGrad.addColorStop(0, palette.accent);
    screenGrad.addColorStop(0.55, "#181C29");
    screenGrad.addColorStop(1, "#0E1018");
    ctx.fillStyle = screenGrad;
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sh, 54);
    ctx.fill();

    // Dynamic Island / Speaker Notch
    ctx.fillStyle = "#08090E";
    ctx.beginPath();
    ctx.roundRect(cx - 76, sy + 20, 152, 30, 15);
    ctx.fill();

    // Animated Social Feed Cards scrolling inside the phone screen
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(sx + 24, sy + 80, sw - 48, sh - 290, 32);
    ctx.clip();
    const feedScroll = (dt * 190) % 210;
    for (let i = -1; i < 4; i++) {
      const cardY = sy + 95 + i * 210 - feedScroll;
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.beginPath();
      ctx.roundRect(sx + 36, cardY, sw - 72, 180, 28);
      ctx.fill();

      // Avatar circle + skeleton bars (pure visual UI, no competing transcript text)
      ctx.fillStyle = palette.highlight;
      ctx.beginPath();
      ctx.arc(sx + 88, cardY + 54, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.beginPath();
      ctx.roundRect(sx + 132, cardY + 36, 190, 18, 9);
      ctx.roundRect(sx + 132, cardY + 66, 120, 14, 7);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      ctx.beginPath();
      ctx.roundRect(sx + 62, cardY + 106, sw - 124, 48, 14);
      ctx.fill();
    }
    ctx.restore();

    // Large Hero Timer Chip at bottom of phone screen: animates from 05:00 -> 60:00
    const mins = Math.round(5 + prog * 55);
    const chipW = sw - 56;
    const chipH = 148;
    const chipX = sx + 28;
    const chipY = sy + sh - chipH - 36;

    ctx.fillStyle = "#FFFDF9";
    ctx.beginPath();
    ctx.roundRect(chipX, chipY, chipW, chipH, 38);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#141414";
    ctx.stroke();

    ctx.font = "800 24px 'JetBrains Mono', monospace";
    ctx.fillStyle = palette.accent;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const phoneBanner = (scene.headlineText || scene.spokenReference.slice(0, 24) || "KEY FOCUS").toUpperCase();
    ctx.fillText(truncateTextToWidth(ctx, phoneBanner, chipW - 32), cx, chipY + 42);

    ctx.font = "900 68px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#141414";
    ctx.fillText(`⏱ ${String(mins).padStart(2, "0")}:00`, cx, chipY + 102);
  } else if (arch === "time_drain") {
    // FULL-SCREEN CHRONOGRAPH TIME VORTEX: 5 MIN -> 1 HOUR GONE
    const R = 340;
    ctx.fillStyle = palette.cardBg;
    ctx.beginPath();
    ctx.arc(cx, cy - 30, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = palette.cardBorder;
    ctx.stroke();

    // Tick marks around dial
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const r1 = R - 42;
      const r2 = R - 18;
      ctx.strokeStyle = i % 3 === 0 ? palette.accent : palette.secondaryText;
      ctx.lineWidth = i % 3 === 0 ? 7 : 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r1, cy - 30 + Math.sin(ang) * r1);
      ctx.lineTo(cx + Math.cos(ang) * r2, cy - 30 + Math.sin(ang) * r2);
      ctx.stroke();
    }

    // Sweeping depleted hour arc
    const arcEnd = -Math.PI / 2 + Math.PI * 2 * clamp01(0.15 + prog * 0.85);
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 28;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy - 30, R - 58, -Math.PI / 2, arcEnd);
    ctx.stroke();

    // Clock hands spinning rapidly
    const handAng = -Math.PI / 2 + dt * 5.2;
    ctx.strokeStyle = palette.primaryText;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 30);
    ctx.lineTo(cx + Math.cos(handAng) * 210, cy - 30 + Math.sin(handAng) * 210);
    ctx.stroke();

    // Center readout
    const elapsedMin = Math.min(60, Math.max(5, Math.round(5 + prog * 55)));
    ctx.font = "900 118px 'Instrument Serif', Georgia, serif";
    ctx.fillStyle = palette.primaryText;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${elapsedMin}m`, cx, cy - 42);

    ctx.font = "800 30px 'JetBrains Mono', monospace";
    ctx.fillStyle = palette.accent;
    ctx.fillText("1 HOUR VANISHED", cx, cy + 52);
  } else if (arch === "feed_vs_dreams") {
    // FULL-SCREEN SPLIT VISUAL DIAGRAM: "OTHER PEOPLE'S FEED" vs "YOUR OWN DREAMS"
    const cardW = 900;
    const cardH = 430;
    const leftX = cx - cardW / 2;
    const topY = cy - cardH - 28;
    const botY = cy + 28;

    // Top Card: Watching Other People's Feed (Scrolling Social Cards)
    ctx.fillStyle = palette.cardBg;
    ctx.beginPath();
    ctx.roundRect(leftX, topY, cardW, cardH, 48);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = palette.cardBorder;
    ctx.stroke();

    ctx.font = "800 28px 'JetBrains Mono', monospace";
    ctx.fillStyle = palette.secondaryText;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("👁 WATCHING OTHERS' LIFESTYLE", leftX + 44, topY + 58);

    // 3 animated social reel thumbnails inside Top Card
    for (let i = 0; i < 3; i++) {
      const tw = 240;
      const th = 270;
      const tx = leftX + 48 + i * 280;
      const ty = topY + 110;
      const pulse = 1 + 0.03 * Math.sin(t * 4 + i);
      ctx.save();
      ctx.translate(tx + tw / 2, ty + th / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-(tx + tw / 2), -(ty + th / 2));
      ctx.fillStyle = palette.isDarkCanvas ? "rgba(255,255,255,0.08)" : "#EFECE4";
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, th, 28);
      ctx.fill();
      drawCanvasIcon(ctx, i === 0 ? "sparkles" : i === 1 ? "rocket" : "zap", tx + tw / 2, ty + 110, 64, palette.accent);
      ctx.restore();
    }

    // Bottom Card: Your Own Dreams (Igniting with Brand Accent)
    const dreamActive = prog > 0.35;
    ctx.fillStyle = dreamActive ? palette.accentSoftBg : palette.cardBg;
    ctx.beginPath();
    ctx.roundRect(leftX, botY, cardW, cardH, 48);
    ctx.fill();
    ctx.lineWidth = dreamActive ? 7 : 5;
    ctx.strokeStyle = dreamActive ? palette.accent : palette.cardBorder;
    ctx.stroke();

    ctx.font = "800 28px 'JetBrains Mono', monospace";
    ctx.fillStyle = palette.accent;
    ctx.textAlign = "left";
    ctx.fillText("🎯 YOUR OWN DREAMS & GOALS", leftX + 44, botY + 58);

    // Animated rising goal trajectory inside Bottom Card
    const barBaseY = botY + cardH - 58;
    for (let i = 0; i < 5; i++) {
      const bw = 118;
      const targetH = 70 + i * 48;
      const bh = targetH * easeOutCubic(clamp01((prog - i * 0.08) / 0.5));
      const bx = leftX + 64 + i * 160;
      ctx.fillStyle = i >= 3 ? palette.accent : palette.highlight;
      ctx.beginPath();
      ctx.roundRect(bx, barBaseY - bh, bw, Math.max(18, bh), 18);
      ctx.fill();
    }
  } else if (arch === "battery_vs_life") {
    // FULL-SCREEN PROCEDURAL GRAPHIC: Two Draining Bars ("PHONE BATTERY" vs "YOUR LIFE TIME")
    const cardW = 910;
    const cardH = 860;
    const cardX = cx - cardW / 2;
    const cardY = cy - cardH / 2;

    ctx.fillStyle = palette.cardBg;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 58);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = palette.cardBorder;
    ctx.stroke();

    // Bar 1: Phone Battery (Rechargeable)
    const b1Y = cardY + 110;
    ctx.font = "800 30px 'JetBrains Mono', monospace";
    ctx.fillStyle = palette.secondaryText;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("🔋 PHONE BATTERY (RECHARGEABLE)", cardX + 56, b1Y);

    const trackW = cardW - 112;
    const trackH = 140;
    ctx.fillStyle = palette.isDarkCanvas ? "rgba(255,255,255,0.08)" : "#ECE9E0";
    ctx.beginPath();
    ctx.roundRect(cardX + 56, b1Y + 44, trackW, trackH, 34);
    ctx.fill();

    const phonePct = Math.max(0.18, 0.85 - prog * 0.65);
    ctx.fillStyle = "#10B981";
    ctx.beginPath();
    ctx.roundRect(cardX + 56, b1Y + 44, trackW * phonePct, trackH, 34);
    ctx.fill();

    ctx.font = "900 54px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(`${Math.round(phonePct * 100)}% ⚡`, cardX + 96, b1Y + 44 + trackH / 2);

    // Bar 2: Your Life Time (No Recharge - Brand Orange Urgency)
    const b2Y = cardY + 470;
    ctx.font = "800 30px 'JetBrains Mono', monospace";
    ctx.fillStyle = palette.accent;
    ctx.textAlign = "left";
    ctx.fillText("⏳ YOUR LIFE TIME (NO RECHARGE)", cardX + 56, b2Y);

    ctx.fillStyle = palette.isDarkCanvas ? "rgba(255,255,255,0.08)" : "#ECE9E0";
    ctx.beginPath();
    ctx.roundRect(cardX + 56, b2Y + 44, trackW, trackH, 34);
    ctx.fill();

    const lifePct = Math.max(0.22, 0.92 - prog * 0.58);
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.roundRect(cardX + 56, b2Y + 44, trackW * lifePct, trackH, 34);
    ctx.fill();

    ctx.font = "900 54px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText("FINITE ⏳", cardX + 96, b2Y + 44 + trackH / 2);
  } else if (arch === "scroll_to_build") {
    // FULL-SCREEN STOP SCROLLING -> START BUILDING ANIMATION
    const cardW = 910;
    const cardH = 880;
    const cardX = cx - cardW / 2;
    const cardY = cy - cardH / 2;

    ctx.fillStyle = palette.cardBg;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 58);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = palette.cardBorder;
    ctx.stroke();

    // Top badge
    ctx.font = "800 30px 'JetBrains Mono', monospace";
    ctx.fillStyle = palette.accent;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("✕ STOP SCROLLING  →  🚀 START BUILDING", cx, cardY + 78);

    // 4 stacking architectural blocks rising in center
    const labels = ["FOUNDATION", "DEEP FOCUS", "DAILY EXECUTION", "YOUR FUTURE 🚀"];
    for (let i = 0; i < 4; i++) {
      const stepProg = easeOutBack(clamp01((dt - i * 0.22) / 0.42));
      const bw = 720 - i * 70;
      const bh = 132;
      const bx = cx - bw / 2;
      const by = cardY + 640 - i * 152 - (1 - stepProg) * 60;

      ctx.save();
      ctx.globalAlpha = stepProg;
      ctx.fillStyle = i === 3 ? palette.accent : i % 2 === 0 ? palette.primaryText : palette.highlight;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 32);
      ctx.fill();

      ctx.font = "900 38px 'Plus Jakarta Sans', 'Inter', sans-serif";
      ctx.fillStyle = i === 3 || i % 2 === 0 ? "#FFFFFF" : "#111111";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(labels[i], cx, by + bh / 2);
      ctx.restore();
    }
  } else {
    // DEFAULT STORY VISUAL DIAGRAM: Animated Radial Concept Hub + Connected Visual Nodes
    drawVariantOrbit(ctx, W, H, scene, t, palette, yShift);
  }

  ctx.restore();
}

