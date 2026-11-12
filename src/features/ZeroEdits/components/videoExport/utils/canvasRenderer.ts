import type { StoryboardBeat } from "../videoExportTypes.ts";

export const safeString = (val: any, fallback = ""): string => {
  if (typeof val === "string") return val;
  if (!val) return fallback;
  if (typeof val === "object") {
    if (typeof val.cue === "string") return val.cue;
    if (typeof val.effect === "string") return val.effect;
    if (typeof val.sfx === "string") return val.sfx;
    if (typeof val.script === "string") return val.script;
    if (typeof val.text === "string") return val.text;
    if (typeof val.description === "string") return val.description;
    if (typeof val.caption === "string") return val.caption;
    if (typeof val.name === "string") return val.name;
    if (typeof val.type === "string") return val.type;
    if (typeof val.query === "string") return val.query;
    if (Array.isArray(val)) return val.map((x) => safeString(x)).filter(Boolean).join(", ");
    try {
      return JSON.stringify(val);
    } catch {
      return fallback;
    }
  }
  return String(val);
};

export const wrapText = (
  ctx: CanvasRenderingContext2D,
  rawText: any,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number = 4
) => {
  const text = safeString(rawText);
  if (!text) return;
  const words = text.split(/\s+/);
  let line = "";
  const lines: string[] = [];

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + " ";
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      lines.push(line.trim());
      line = words[n] + " ";
      if (lines.length >= maxLines - 1) {
        break;
      }
    } else {
      line = testLine;
    }
  }
  if (line.trim() && lines.length < maxLines) {
    lines.push(line.trim());
  }

  const totalHeight = lines.length * lineHeight;
  const startY = y - totalHeight / 2 + lineHeight / 2;

  for (let k = 0; k < lines.length; k++) {
    ctx.fillText(lines[k], x, startY + k * lineHeight);
  }
};

interface RenderFrameOptions {
  activeBeatsList: StoryboardBeat[];
  totalDuration: number;
  format?: string;
  theme?: any;
  topic?: string;
  soundEffectsEnabled?: boolean;
}

export const renderFrameToCanvas = (
  ctx: CanvasRenderingContext2D,
  t: number,
  options: RenderFrameOptions
) => {
  const { activeBeatsList, totalDuration, format, theme, topic, soundEffectsEnabled = true } = options;
  const W = 1080;
  const H = 1920;

  // 1. Format-aware Styling Configuration
  const isClay = format === "clay3d" || (theme?.effect && theme.effect.toLowerCase().includes("clay"));
  const isNeon = format === "blackNeon" || theme?.bg === "#0A0A0A";
  const isAnime = format === "anime" || (theme?.effect && theme.effect.includes("anime"));
  const isGlass = format === "glass";
  const isPaper = !isClay && !isNeon && !isAnime && !isGlass;

  const bgColor =
    theme?.bg ||
    (isClay ? "#1E1610" : isNeon ? "#0A0A0A" : isAnime ? "#161626" : isGlass ? "#161622" : "#FAF7F2");
  const cardBg =
    theme?.paper ||
    (isClay ? "#2A1F18" : isNeon ? "#121212" : isAnime ? "#222238" : isGlass ? "rgba(255,255,255,0.08)" : "#FFFEFB");
  const accentColor =
    theme?.accent || (isClay ? "#F59E0B" : isNeon ? "#00F0FF" : isAnime ? "#FF3366" : "#D5FF40");
  const subTextColor =
    isClay ? "#FDE68A" : isNeon || isAnime || isGlass ? "#A8A8B8" : "#6B6557";
  const textColor =
    isClay ? "#FEF3C7" : isNeon || isAnime || isGlass ? "#FFFFFF" : theme?.ink || "#111111";
  const borderColor =
    isClay ? "rgba(245, 158, 11, 0.55)" : isNeon ? "rgba(0, 240, 255, 0.45)" : isAnime ? "rgba(255, 209, 102, 0.5)" : "#EAE2CC";

  // 2. Background Painting
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, W, H);

  if (isPaper) {
    // Warm paper texture & ambient vignette
    const grad = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, W * 0.85);
    grad.addColorStop(0, "#FAF7F2");
    grad.addColorStop(1, "#EFE7D8");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Tactile paper grain fibers
    ctx.strokeStyle = "rgba(40, 25, 15, 0.025)";
    ctx.lineWidth = 1;
    for (let y = 0; y < H; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  } else if (isNeon) {
    // Deep obsidian with ambient cyber glows
    const glow1 = ctx.createRadialGradient(200, 300, 10, 200, 300, 600);
    glow1.addColorStop(0, "rgba(0, 240, 255, 0.12)");
    glow1.addColorStop(1, "transparent");
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, W, H);

    const glow2 = ctx.createRadialGradient(W - 200, H - 400, 10, W - 200, H - 400, 700);
    glow2.addColorStop(0, "rgba(255, 0, 85, 0.12)");
    glow2.addColorStop(1, "transparent");
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, W, H);

    // Subtle cyber grid
    ctx.strokeStyle = "rgba(0, 240, 255, 0.05)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
  } else if (isAnime) {
    // Kinetic anime speed lines radiating outward
    ctx.save();
    ctx.translate(W / 2, H / 2 - 80);
    ctx.strokeStyle = "rgba(255, 209, 102, 0.08)";
    ctx.lineWidth = 2;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 16) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 360, Math.sin(a) * 360);
      ctx.lineTo(Math.cos(a) * 1200, Math.sin(a) * 1200);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Active Beat Calculation
  const beatCount = Math.max(1, activeBeatsList.length);
  const avgDuration = totalDuration / beatCount;

  let activeIndex = 0;
  let beatStart = 0;
  let beatEnd = avgDuration;

  for (let i = 0; i < activeBeatsList.length; i++) {
    const b = activeBeatsList[i];
    const s = typeof b.start === "number" ? b.start : i * avgDuration;
    const e = typeof b.end === "number" ? b.end : (i + 1) * avgDuration;
    if (t >= s && t <= e) {
      activeIndex = i;
      beatStart = s;
      beatEnd = e;
      break;
    }
  }

  const currentBeat = activeBeatsList[activeIndex] || activeBeatsList[0] || ({} as StoryboardBeat);
  const beatSpan = Math.max(0.1, beatEnd - beatStart);
  const beatProgress = Math.min(1, Math.max(0, (t - beatStart) / beatSpan));

  // 4. Central Storyboard Reel Card
  const cardX = 64;
  const cardY = 160;
  const cardW = W - cardX * 2; // 952
  const cardH = H - cardY * 2; // 1600
  const cardRadius = 40;

  // Spring entrance motion on beat transitions
  const springProg = Math.min(1, beatProgress * 4.5);
  const enterScale = 0.95 + 0.05 * Math.sin((springProg * Math.PI) / 2);
  const bobY = Math.sin(t * 3.2) * 6;
  const tiltAngle = (activeIndex % 2 === 0 ? -0.8 : 0.8) * (1 - springProg) * (Math.PI / 180);

  ctx.save();
  ctx.translate(W / 2, H / 2 + bobY);
  ctx.rotate(tiltAngle);
  ctx.scale(enterScale, enterScale);
  ctx.translate(-W / 2, -H / 2);

  // Card Drop Shadow
  ctx.save();
  ctx.shadowColor = isNeon
    ? "rgba(0, 240, 255, 0.28)"
    : "rgba(40, 25, 15, 0.16)";
  ctx.shadowBlur = isNeon ? 36 : 48;
  ctx.shadowOffsetY = isNeon ? 0 : 24;

  // Card Body Fill
  ctx.fillStyle = cardBg;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, cardRadius);
  ctx.fill();
  ctx.restore();

  // Card Border
  ctx.save();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = isNeon ? 3.5 : 2;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, cardRadius);
  ctx.stroke();
  ctx.restore();

  // For Paper Theme: Realistic Torn Paper Deckle Edges (Top & Bottom)
  if (isPaper) {
    ctx.save();
    ctx.fillStyle = "#FAF7F2";
    // Top deckle mask
    ctx.beginPath();
    ctx.moveTo(cardX + 20, cardY);
    const teeth = 18;
    const toothW = (cardW - 40) / teeth;
    for (let i = 0; i < teeth; i++) {
      const tx = cardX + 20 + i * toothW;
      const ty = cardY + (i % 2 === 0 ? 12 : 2);
      ctx.lineTo(tx + toothW / 2, ty);
      ctx.lineTo(tx + toothW, cardY);
    }
    ctx.lineTo(cardX + cardW - 20, cardY - 14);
    ctx.lineTo(cardX + 20, cardY - 14);
    ctx.closePath();
    ctx.fill();

    // Bottom deckle mask
    ctx.beginPath();
    ctx.moveTo(cardX + 20, cardY + cardH);
    for (let i = 0; i < teeth; i++) {
      const tx = cardX + 20 + i * toothW;
      const ty = cardY + cardH - (i % 2 === 0 ? 12 : 2);
      ctx.lineTo(tx + toothW / 2, ty);
      ctx.lineTo(tx + toothW, cardY + cardH);
    }
    ctx.lineTo(cardX + cardW - 20, cardY + cardH + 14);
    ctx.lineTo(cardX + 20, cardY + cardH + 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 5. Card Header: Multi-Segment Timeline & Live Timecode
  ctx.save();
  // Brand format tag
  ctx.font = "bold 22px 'JetBrains Mono', monospace";
  ctx.fillStyle = isNeon ? "#00F0FF" : subTextColor;
  ctx.textAlign = "left";
  ctx.fillText(
    `ZEROEDITS • ${(format || "paperCard").toUpperCase()}`,
    cardX + 50,
    cardY + 70
  );

  // Pulsing live indicator dot
  const dotPulse = 8 + 3 * Math.sin(t * 8);
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(cardX + cardW - 230, cardY + 63, dotPulse, 0, Math.PI * 2);
  ctx.fill();

  // Timecode
  ctx.font = "bold 22px 'JetBrains Mono', monospace";
  ctx.fillStyle = textColor;
  ctx.textAlign = "right";
  ctx.fillText(
    `0:${t.toFixed(1).padStart(4, "0")} / 0:${totalDuration.toFixed(1)}s`,
    cardX + cardW - 50,
    cardY + 70
  );

  // Multi-segment timeline bar (matching FullReel15s & PreviewCard)
  const barY = cardY + 104;
  const barTotalW = cardW - 100;
  const segW = (barTotalW - (beatCount - 1) * 10) / beatCount;

  for (let i = 0; i < beatCount; i++) {
    const sx = cardX + 50 + i * (segW + 10);
    const b = activeBeatsList[i];
    const s = typeof b?.start === "number" ? b.start : i * avgDuration;
    const e = typeof b?.end === "number" ? b.end : (i + 1) * avgDuration;

    let fillPct = 0;
    if (t >= e) fillPct = 1;
    else if (t >= s) fillPct = Math.min(1, Math.max(0, (t - s) / Math.max(0.1, e - s)));

    // Background track
    ctx.fillStyle = isNeon
      ? "rgba(255,255,255,0.12)"
      : "rgba(234, 226, 204, 0.7)";
    ctx.beginPath();
    ctx.roundRect(sx, barY, segW, 8, 4);
    ctx.fill();

    // Fill progress
    if (fillPct > 0) {
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.roundRect(sx, barY, segW * fillPct, 8, 4);
      ctx.fill();
    }
  }
  ctx.restore();

  // 6. Scene Role & Tone Pill Badge
  const roleText = safeString(
    currentBeat?.role ||
    currentBeat?.label ||
    `SCENE 0${activeIndex + 1}`
  ).toUpperCase();
  const toneStr = safeString(currentBeat?.tone);
  const toneText = toneStr ? `— ${toneStr.toUpperCase()}` : "";
  const fullBadgeText = `${roleText} ${toneText}`.trim();

  ctx.save();
  ctx.font = "bold 22px 'JetBrains Mono', monospace";
  const badgeMetrics = ctx.measureText(fullBadgeText);
  const pillW = Math.max(200, badgeMetrics.width + 48);
  const pillH = 46;
  const pillX = cardX + (cardW - pillW) / 2;
  const pillY = cardY + 160;

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();

  ctx.fillStyle = "#0C0C0E";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(fullBadgeText, pillX + pillW / 2, pillY + pillH / 2);
  ctx.restore();

  // 7. Hero Headline Typography
  ctx.save();
  const heroFontFamily = isAnime
    ? "'Impact', 'Arial Black', sans-serif"
    : isNeon
    ? "'JetBrains Mono', monospace"
    : "'Instrument Serif', Georgia, serif";

  ctx.font = isAnime
    ? `bold 54px ${heroFontFamily}`
    : isNeon
    ? `bold 44px ${heroFontFamily}`
    : `58px ${heroFontFamily}`;

  ctx.fillStyle = textColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const headlineText = safeString(
    currentBeat?.script ||
    currentBeat?.headline ||
    currentBeat?.text ||
    topic ||
    "60fps Studio Grade Paper Physics"
  );

  wrapText(ctx, headlineText, W / 2, cardY + 340, cardW - 140, 72, 3);
  ctx.restore();

  // 8. Scene Visual Direction Card
  const visualBoxX = cardX + 50;
  const visualBoxY = cardY + 470;
  const visualBoxW = cardW - 100;
  const visualBoxH = 500;

  ctx.save();
  ctx.fillStyle = isNeon
    ? "rgba(255, 255, 255, 0.04)"
    : isAnime
    ? "rgba(255, 209, 102, 0.06)"
    : "rgba(250, 247, 242, 0.9)";
  ctx.beginPath();
  ctx.roundRect(visualBoxX, visualBoxY, visualBoxW, visualBoxH, 24);
  ctx.fill();

  ctx.strokeStyle = isNeon
    ? "rgba(0, 240, 255, 0.25)"
    : isAnime
    ? "rgba(255, 209, 102, 0.3)"
    : "rgba(234, 226, 204, 0.8)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header inside Visual Box: Camera & Visual Badge
  ctx.font = "bold 18px 'JetBrains Mono', monospace";
  ctx.fillStyle = accentColor;
  ctx.textAlign = "left";
  ctx.fillText("🎬 SCENE VISUAL DIRECTION", visualBoxX + 30, visualBoxY + 44);

  if (currentBeat?.camera) {
    const cameraStr = safeString(currentBeat.camera);
    if (cameraStr) {
      ctx.font = "16px 'JetBrains Mono', monospace";
      ctx.fillStyle = subTextColor;
      ctx.textAlign = "right";
      ctx.fillText(
        `📷 ${cameraStr.slice(0, 28)}`,
        visualBoxX + visualBoxW - 30,
        visualBoxY + 44
      );
    }
  }

  // Dynamic Procedural Visual Element (Kinetic Framing Graphic)
  const graphicCenterY = visualBoxY + 190;
  ctx.save();
  ctx.translate(W / 2, graphicCenterY);

  // Rotating aperture framing reticle
  ctx.rotate(t * 0.5);
  ctx.strokeStyle = isNeon ? "rgba(0, 240, 255, 0.5)" : "rgba(213,255,64, 0.4)";
  ctx.lineWidth = 2.5;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, 72, 0, Math.PI * 2);
  ctx.stroke();

  // Inner glowing ring
  ctx.setLineDash([]);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Central Visual Cue Icon / Focal Mark
  ctx.save();
  ctx.translate(W / 2, graphicCenterY);
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();

  // Kinetic crosshair ticks
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.lineTo(24, 0);
  ctx.moveTo(0, -24);
  ctx.lineTo(0, 24);
  ctx.stroke();
  ctx.restore();

  // Visual Description Text from Storyboard
  ctx.font = "24px 'Inter', system-ui, sans-serif";
  ctx.fillStyle = textColor;
  ctx.textAlign = "center";
  const visualDescText = safeString(
    currentBeat?.visualDesc,
    "Layered kinetic motion and intentional scene composition."
  );
  wrapText(ctx, visualDescText, W / 2, visualBoxY + 340, visualBoxW - 60, 38, 3);

  // Camera / Motion cue note
  const motionStr = safeString(currentBeat?.motion);
  const lightingStr = safeString(currentBeat?.lighting);
  if (motionStr || lightingStr) {
    ctx.font = "17px 'JetBrains Mono', monospace";
    ctx.fillStyle = subTextColor;
    ctx.textAlign = "center";
    const cueNote = `Motion: ${motionStr || "Spring physics"} • ${lightingStr || "Studio ambient"}`;
    ctx.fillText(cueNote.slice(0, 60), W / 2, visualBoxY + 440);
  }
  ctx.restore();

  // 9. Voiceover / Narration Box (if available)
  const voY = visualBoxY + visualBoxH + 36;
  const voVal = safeString(
    typeof currentBeat?.voiceover === "object"
      ? (currentBeat.voiceover?.script || currentBeat.voiceover?.text || currentBeat.voiceover?.voiceover || currentBeat.voiceover)
      : currentBeat?.voiceover
  );
  if (voVal) {
    const voW = cardW - 100;
    const voH = 110;
    const voX = cardX + 50;

    ctx.save();
    ctx.fillStyle = isNeon
      ? "rgba(255, 0, 85, 0.08)"
      : "rgba(255, 107, 53, 0.08)";
    ctx.beginPath();
    ctx.roundRect(voX, voY, voW, voH, 18);
    ctx.fill();

    ctx.strokeStyle = isNeon
      ? "rgba(255, 0, 85, 0.3)"
      : "rgba(255, 107, 53, 0.3)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Audio visualizer waveform bars
    for (let b = 0; b < 9; b++) {
      const barH = 10 + 16 * Math.abs(Math.sin(t * 12 + b * 0.7));
      const bx = voX + 32 + b * 10;
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.roundRect(bx, voY + (voH - barH) / 2, 4, barH, 2);
      ctx.fill();
    }

    // Voiceover dialogue text
    ctx.font = "italic 21px 'Inter', system-ui, sans-serif";
    ctx.fillStyle = textColor;
    ctx.textAlign = "left";
    const voText = `"${voVal}"`;
    wrapText(ctx, voText, voX + 140, voY + voH / 2, voW - 160, 28, 2);
    ctx.restore();
  }

  // 10. Sound & Motion Pills at bottom
  const metaY = cardY + cardH - 120;
  ctx.save();
  ctx.font = "18px 'JetBrains Mono', monospace";
  ctx.fillStyle = subTextColor;
  ctx.textAlign = "center";

  const soundStr = safeString(currentBeat?.sound);
  const soundCue = soundEffectsEnabled !== false
    ? (soundStr ? `🔊 ${soundStr.slice(0, 32)}` : "🔊 Paper whoosh")
    : "🔇 SFX Muted";
  const motionCue = motionStr ? `⚡ ${motionStr.slice(0, 32)}` : "⚡ Spring physics";
  ctx.fillText(`${soundCue}   •   ${motionCue}`, W / 2, metaY);
  ctx.restore();

  // 11. Bottom Reel Brand & Scene Tracker
  ctx.save();
  ctx.font = "bold 20px 'JetBrains Mono', monospace";
  ctx.fillStyle = isNeon ? "#00F0FF" : subTextColor;
  ctx.textAlign = "center";
  ctx.fillText(
    `SCENE ${String(activeIndex + 1).padStart(2, "0")} OF ${String(beatCount).padStart(2, "0")} • 1080×1920 60FPS META REEL`,
    W / 2,
    cardY + cardH - 50
  );
  ctx.restore();

  ctx.restore(); // Restore translate/rotate/scale of the card
};

