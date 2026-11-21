const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

function buildCleanLogoSvg({ solidSquareBg = false } = {}) {
  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
  ${solidSquareBg
    ? '<rect width="160" height="160" fill="#0D0F0A"/>'
    : '<circle cx="80" cy="80" r="80" fill="#0D0F0A"/>'}
  <!-- Outer aperture ring -->
  <circle cx="80" cy="80" r="68" fill="none" stroke="#C8F135" stroke-width="5.5"/>
  <!-- 6 faceted camera-aperture blade lines -->
  <g stroke="#C8F135" stroke-width="1.8" opacity="0.45">
    <line x1="80" y1="12" x2="112" y2="38"/>
    <line x1="139" y1="46" x2="122" y2="90"/>
    <line x1="139" y1="114" x2="94" y2="128"/>
    <line x1="80" y1="148" x2="48" y2="122"/>
    <line x1="21" y1="114" x2="38" y2="70"/>
    <line x1="21" y1="46" x2="66" y2="32"/>
  </g>
  <!-- Subtle inner iris ring -->
  <circle cx="80" cy="80" r="52" fill="none" stroke="#C8F135" stroke-width="1.2" opacity="0.24"/>
  <!-- Geometric blade-cut Z letterform -->
  <path d="M48 52 H112 L106 64 H68 L112 108 H48 L54 96 H92 L48 52 Z" fill="none"/>
  <polygon points="48,50 112,50 105,62 67,62 112,108 48,108 55,96 93,96 48,50" fill="none"/>
  <!-- Sharp razor-cut aperture blade Z -->
  <path d="M50 51 L110 51 L104 62 L50 62 Z" fill="#C8F135"/>
  <path d="M98 62 L110 62 L62 98 L50 98 Z" fill="#C8F135"/>
  <path d="M56 98 L110 98 L110 109 L50 109 Z" fill="#C8F135"/>
</svg>`.trim();
}

async function generateAssets() {
  const browser = await chromium.launch();
  const publicDir = path.resolve(__dirname, '../public');

  // 1) Update SVG favicons
  const cleanCircleSvg = buildCleanLogoSvg({ solidSquareBg: false });
  fs.writeFileSync(path.join(publicDir, 'zerolens-favicon-dark.svg'), cleanCircleSvg, 'utf8');
  fs.writeFileSync(path.join(publicDir, 'zerolens-favicon.svg'), cleanCircleSvg, 'utf8');

  // 2) Render PNG app icons
  const iconTargets = [
    { file: 'apple-touch-icon.png', size: 180, solidSquareBg: true },
    { file: 'favicon-32x32.png', size: 32, solidSquareBg: false },
    { file: 'zerolens-icon-192.png', size: 192, solidSquareBg: true },
    { file: 'zerolens-icon-512.png', size: 512, solidSquareBg: true },
    { file: 'zerolens-logo.png', size: 512, solidSquareBg: false },
  ];

  for (const target of iconTargets) {
    const iconPage = await browser.newPage({
      viewport: { width: target.size, height: target.size },
      deviceScaleFactor: 1,
    });
    const svgMarkup = buildCleanLogoSvg({ solidSquareBg: target.solidSquareBg });
    await iconPage.setContent(`
      <!doctype html>
      <html>
        <head>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            html, body {
              width: ${target.size}px;
              height: ${target.size}px;
              overflow: hidden;
              background: ${target.solidSquareBg ? '#0D0F0A' : 'transparent'};
              display: flex;
              align-items: center;
              justify-content: center;
            }
            svg {
              width: ${target.solidSquareBg ? Math.round(target.size * 0.86) : target.size}px;
              height: ${target.solidSquareBg ? Math.round(target.size * 0.86) : target.size}px;
              display: block;
            }
          </style>
        </head>
        <body>${svgMarkup}</body>
      </html>
    `);
    await iconPage.screenshot({
      path: path.join(publicDir, target.file),
      type: 'png',
      omitBackground: !target.solidSquareBg,
    });
    await iconPage.close();
    console.log(`[ICON] Generated ${target.file} (${target.size}x${target.size})`);
  }

  // 3) Render Flagship Hero OG Banner (1200x630 @ 2x DPI = 2400x1260)
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 2,
  });

  const logoSvgEncoded = `data:image/svg+xml;base64,${Buffer.from(cleanCircleSvg).toString('base64')}`;

  const features = [
    {
      title: 'Kinetic Typography & Reels',
      badge: '9:16',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="#C8F135" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V5h16v2"/><path d="M12 5v14"/><path d="M9 19h6"/><path d="M3 12h4"/><path d="M17 12h4"/></svg>`
    },
    {
      title: 'AI Reel & Talking-Head Editor',
      badge: 'AUTO',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="#C8F135" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>`
    },
    {
      title: 'UGC Video Ads Engine',
      badge: 'ADS',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="#C8F135" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><polygon points="10.5,9.5 15,12 10.5,14.5" fill="none"/><line x1="11" y1="18.5" x2="13" y2="18.5"/></svg>`
    },
    {
      title: 'AI Cinema & Film Studio',
      badge: '4K',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="#C8F135" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><line x1="3" y1="9.5" x2="21" y2="9.5"/><line x1="8" y1="5" x2="10.5" y2="9.5"/><line x1="14" y1="5" x2="16.5" y2="9.5"/></svg>`
    },
    {
      title: 'AI & Living Avatars',
      badge: 'SYNC',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="#C8F135" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="3.5"/><path d="M5.5 19.5a6.5 6.5 0 0 1 13 0"/><path d="M3 5V3h2"/><path d="M21 5V3h-2"/></svg>`
    },
    {
      title: '4K Image & Remix Studio',
      badge: 'SWAP',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="#C8F135" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9.5" r="1.5"/><path d="M21 15l-4.5-4.5L7 20"/></svg>`
    },
    {
      title: '9:16 Viral Templates',
      badge: 'FAST',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="#C8F135" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="10" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="6" rx="1.5"/><rect x="13.5" y="12.5" width="7" height="8" rx="1.5"/><rect x="3.5" y="16.5" width="7" height="4" rx="1.5"/></svg>`
    },
    {
      title: 'Brand Voice & Voice Clone',
      badge: 'SFX',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="#C8F135" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="10" x2="4" y2="14"/><line x1="8" y1="6" x2="8" y2="18"/><line x1="12" y1="3.5" x2="12" y2="20.5"/><line x1="16" y1="7" x2="16" y2="17"/><line x1="20" y1="10" x2="20" y2="14"/></svg>`
    }
  ];

  const featureCardsHtml = features.map((f) => `
    <div class="feat-card">
      <div class="feat-top">
        <div class="feat-icon">${f.icon}</div>
        <span class="feat-badge">${f.badge}</span>
      </div>
      <div class="feat-title">${f.title}</div>
    </div>
  `).join('');

  // Generate voice waveform bars
  const waveHeights = [28, 62, 44, 92, 55, 80, 34, 98, 66, 48, 86, 40, 74, 94, 52, 68, 36, 82, 58, 42, 76, 90, 46, 64, 30];
  const waveBarsHtml = waveHeights.map((h) => `<span style="height:${h}%"></span>`).join('');

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Anton&family=DM+Mono:wght@400;500&family=Inter:wght@500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1200px;
      height: 630px;
      overflow: hidden;
      background: #0D0F0A;
      color: #ffffff;
      font-family: 'Inter', -apple-system, sans-serif;
      position: relative;
    }

    /* Soft Acid-Lime Radial Glow behind center */
    .center-glow {
      position: absolute;
      top: 42%;
      left: 52%;
      transform: translate(-50%, -50%);
      width: 820px;
      height: 460px;
      background: radial-gradient(ellipse at center, rgba(200, 241, 53, 0.17) 0%, rgba(200, 241, 53, 0.06) 44%, transparent 72%);
      filter: blur(28px);
      pointer-events: none;
    }

    /* Secondary focused glow behind 3D card */
    .card-glow {
      position: absolute;
      top: 30px;
      right: 95px;
      width: 340px;
      height: 360px;
      background: radial-gradient(circle, rgba(200, 241, 53, 0.22) 0%, rgba(200, 241, 53, 0.04) 55%, transparent 75%);
      filter: blur(36px);
      pointer-events: none;
    }

    /* Subtle architectural grid */
    .editorial-grid {
      position: absolute;
      inset: 0;
      background-image:
        linear-gradient(to right, rgba(200, 241, 53, 0.03) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(200, 241, 53, 0.03) 1px, transparent 1px);
      background-size: 48px 48px;
      mask-image: radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0.95) 20%, rgba(0,0,0,0.2) 85%);
      pointer-events: none;
    }

    /* Subtle film grain SVG overlay */
    .film-grain {
      position: absolute;
      inset: 0;
      opacity: 0.065;
      pointer-events: none;
      z-index: 50;
      mix-blend-mode: overlay;
    }

    /* Outer hairline border */
    .outer-frame {
      position: absolute;
      inset: 14px;
      border: 1px solid rgba(200, 241, 53, 0.18);
      border-radius: 18px;
      pointer-events: none;
      z-index: 40;
    }

    /* Main Layout */
    .page {
      position: relative;
      z-index: 10;
      width: 100%;
      height: 100%;
      padding: 28px 44px 20px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }

    /* HERO ROW: Left (Logo + 3-line kinetic headline) + Right (3D 9:16 card) */
    .hero-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      height: 378px;
      position: relative;
    }

    .hero-left {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      height: 100%;
      width: 680px;
      padding-bottom: 12px;
    }

    /* TOP-LEFT LOGO */
    .brand-lockup {
      display: inline-flex;
      align-items: center;
      gap: 12px;
    }
    .brand-mark {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      box-shadow: 0 0 22px rgba(200, 241, 53, 0.28);
    }
    .brand-wordmark {
      display: flex;
      flex-direction: column;
    }
    .brand-title {
      font-family: 'Anton', sans-serif;
      font-size: 26px;
      letter-spacing: 2px;
      line-height: 1;
      color: #ffffff;
    }
    .brand-title span { color: #C8F135; }
    .brand-sub {
      font-family: 'DM Mono', monospace;
      font-size: 9.5px;
      letter-spacing: 2.8px;
      color: rgba(200, 241, 53, 0.72);
      text-transform: uppercase;
      margin-top: 3px;
    }

    /* CENTER-LEFT: 3-LINE KINETIC TYPOGRAPHY HEADLINE */
    .headline-wrap {
      position: relative;
      margin-top: 10px;
    }

    /* Motion-blur streaks & speed lines trailing letters */
    .speed-lines-svg {
      position: absolute;
      left: -30px;
      top: -12px;
      width: 720px;
      height: 290px;
      pointer-events: none;
      z-index: 1;
    }

    .headline {
      position: relative;
      z-index: 5;
      font-family: 'Anton', sans-serif;
      font-size: 82px;
      line-height: 0.91;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 5px;
    }

    .hl-line {
      position: relative;
      display: inline-block;
      color: #C8F135;
      /* Subtle directional motion trail echo */
      text-shadow:
        -10px 0 18px rgba(200, 241, 53, 0.22),
        -24px 0 32px rgba(200, 241, 53, 0.08);
    }
    .hl-line.white-line {
      color: #ffffff;
      text-shadow:
        -10px 0 18px rgba(255, 255, 255, 0.16),
        -24px 0 30px rgba(200, 241, 53, 0.1);
    }

    .cinema-pill {
      display: inline-block;
      background: #C8F135;
      color: #0D0F0A;
      padding: 4px 26px 6px;
      border-radius: 10px;
      transform: skewX(-10deg);
      box-shadow:
        -16px 4px 30px rgba(200, 241, 53, 0.34),
        0 0 42px rgba(200, 241, 53, 0.32);
      margin-top: 2px;
      margin-left: 4px;
    }
    .cinema-pill span {
      display: inline-block;
      transform: skewX(2deg);
    }

    /* CENTER-RIGHT: 3D TILTED 9:16 KINETIC ENGINE PREVIEW CARD */
    .hero-right {
      width: 390px;
      height: 374px;
      display: flex;
      align-items: center;
      justify-content: center;
      perspective: 1100px;
      position: relative;
    }

    .engine-card {
      width: 246px;
      height: 364px;
      border-radius: 22px;
      background: linear-gradient(155deg, rgba(22, 26, 17, 0.92) 0%, rgba(13, 15, 10, 0.97) 65%, rgba(18, 22, 13, 0.95) 100%);
      border: 1.5px solid rgba(200, 241, 53, 0.72);
      box-shadow:
        -24px 28px 55px rgba(0, 0, 0, 0.85),
        0 0 36px rgba(200, 241, 53, 0.24),
        inset 0 1px 0 rgba(200, 241, 53, 0.55),
        inset 0 0 24px rgba(200, 241, 53, 0.06);
      transform: rotateY(-12deg) rotateX(5deg) rotateZ(8deg) translateY(-4px);
      padding: 13px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      position: relative;
      overflow: hidden;
    }

    /* Rim light reflection */
    .engine-card::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 120px;
      background: linear-gradient(180deg, rgba(200, 241, 53, 0.12) 0%, transparent 100%);
      pointer-events: none;
    }

    .ec-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      position: relative;
      z-index: 2;
    }
    .ec-chip {
      font-family: 'DM Mono', monospace;
      font-size: 8.5px;
      font-weight: 500;
      letter-spacing: 1.2px;
      color: #0D0F0A;
      background: #C8F135;
      padding: 3px 8px;
      border-radius: 5px;
      text-transform: uppercase;
    }
    .ec-ratio {
      font-family: 'DM Mono', monospace;
      font-size: 8.5px;
      color: rgba(200, 241, 53, 0.8);
      border: 1px solid rgba(200, 241, 53, 0.35);
      padding: 2px 6px;
      border-radius: 4px;
    }

    /* Vertical Reel Viewport inside card */
    .reel-viewport {
      position: relative;
      z-index: 2;
      flex: 1;
      margin: 9px 0;
      border-radius: 13px;
      background:
        radial-gradient(circle at 50% 45%, rgba(200, 241, 53, 0.14) 0%, rgba(13, 15, 10, 0.95) 75%);
      border: 1px solid rgba(200, 241, 53, 0.24);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 12px 10px;
      overflow: hidden;
      gap: 6px;
    }
    .reel-scanlines {
      position: absolute;
      inset: 0;
      background: repeating-linear-gradient(
        0deg,
        transparent,
        transparent 6px,
        rgba(200, 241, 53, 0.025) 6px,
        rgba(200, 241, 53, 0.025) 7px
      );
      pointer-events: none;
    }
    .rv-kicker {
      font-family: 'DM Mono', monospace;
      font-size: 8px;
      letter-spacing: 1.6px;
      color: rgba(255, 255, 255, 0.72);
      text-transform: uppercase;
      position: relative;
      z-index: 2;
    }
    .rv-pop {
      font-family: 'Anton', sans-serif;
      font-size: 36px;
      line-height: 0.94;
      color: #0D0F0A;
      background: #C8F135;
      padding: 3px 14px 4px;
      border-radius: 7px;
      transform: skewX(-7deg);
      box-shadow: 0 6px 20px rgba(200, 241, 53, 0.38);
      letter-spacing: 1px;
      position: relative;
      z-index: 2;
    }
    .rv-sub-word {
      font-family: 'Anton', sans-serif;
      font-size: 30px;
      line-height: 0.95;
      color: #ffffff;
      letter-spacing: 1.2px;
      position: relative;
      z-index: 2;
    }
    .rv-label {
      font-family: 'DM Mono', monospace;
      font-size: 7px;
      font-weight: 500;
      letter-spacing: 0.65px;
      color: #C8F135;
      text-align: center;
      line-height: 1.35;
      margin-top: 4px;
      padding: 4px 7px;
      border-radius: 5px;
      background: rgba(13, 15, 10, 0.78);
      border: 1px solid rgba(200, 241, 53, 0.3);
      position: relative;
      z-index: 2;
    }

    /* Multi-Track AI Editing Timeline (Video, Caption, SFX, Voice Waveform) */
    .timeline-box {
      position: relative;
      z-index: 2;
      background: rgba(13, 15, 10, 0.88);
      border: 1px solid rgba(200, 241, 53, 0.25);
      border-radius: 11px;
      padding: 8px 9px;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .playhead {
      position: absolute;
      top: 4px;
      bottom: 4px;
      left: 62%;
      width: 1.5px;
      background: #C8F135;
      box-shadow: 0 0 8px #C8F135;
      z-index: 5;
    }
    .tl-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .tl-lbl {
      font-family: 'DM Mono', monospace;
      font-size: 7px;
      width: 24px;
      color: rgba(200, 241, 53, 0.72);
      letter-spacing: 0.5px;
      flex-shrink: 0;
    }
    .tl-bar {
      flex: 1;
      height: 8px;
      background: rgba(200, 241, 53, 0.08);
      border-radius: 3px;
      display: flex;
      gap: 3px;
      padding: 1px;
      align-items: center;
    }
    .clip {
      height: 100%;
      border-radius: 2px;
      background: rgba(200, 241, 53, 0.85);
    }
    .clip.dim { background: rgba(200, 241, 53, 0.42); }
    .clip.outline {
      background: rgba(200, 241, 53, 0.16);
      border: 0.75px solid rgba(200, 241, 53, 0.75);
    }
    .wave-bar {
      flex: 1;
      height: 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.5px;
      padding: 0 2px;
      background: rgba(200, 241, 53, 0.06);
      border-radius: 3px;
    }
    .wave-bar span {
      width: 2.5px;
      background: #C8F135;
      border-radius: 1px;
      opacity: 0.88;
    }

    /* BOTTOM 4x2 GLASS FEATURE CARDS GRID */
    .features-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-top: 8px;
    }
    .feat-card {
      background: linear-gradient(145deg, rgba(200, 241, 53, 0.055) 0%, rgba(18, 21, 14, 0.74) 100%);
      border: 1px solid rgba(200, 241, 53, 0.24);
      border-radius: 12px;
      padding: 10px 13px 11px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 8px;
      box-shadow: inset 0 1px 0 rgba(200, 241, 53, 0.14);
    }
    .feat-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .feat-icon {
      width: 20px;
      height: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .feat-icon svg {
      width: 18px;
      height: 18px;
    }
    .feat-badge {
      font-family: 'DM Mono', monospace;
      font-size: 9px;
      font-weight: 500;
      color: #C8F135;
      background: rgba(200, 241, 53, 0.1);
      border: 1px solid rgba(200, 241, 53, 0.42);
      padding: 2px 6px;
      border-radius: 4px;
      letter-spacing: 0.8px;
    }
    .feat-title {
      font-size: 12.5px;
      font-weight: 600;
      color: #ffffff;
      letter-spacing: -0.1px;
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* BOTTOM CENTERED TAGLINE */
    .bottom-tagline {
      text-align: center;
      font-family: 'DM Mono', monospace;
      font-size: 11px;
      font-weight: 500;
      letter-spacing: 5.5px;
      color: rgba(200, 241, 53, 0.82);
      text-transform: uppercase;
      margin-top: 10px;
    }
  </style>
</head>
<body>
  <div class="center-glow"></div>
  <div class="card-glow"></div>
  <div class="editorial-grid"></div>
  <div class="outer-frame"></div>

  <!-- Film-grain texture -->
  <svg class="film-grain" width="1200" height="630">
    <filter id="grain">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>
    <rect width="100%" height="100%" filter="url(#grain)"/>
  </svg>

  <div class="page">
    <div class="hero-row">
      <!-- TOP-LEFT + CENTER-LEFT -->
      <div class="hero-left">
        <div class="brand-lockup">
          <img src="${logoSvgEncoded}" class="brand-mark" alt="ZeroLens" />
          <div class="brand-wordmark">
            <div class="brand-title">ZERO<span>LENS</span></div>
            <div class="brand-sub">AI CINEMA STUDIO</div>
          </div>
        </div>

        <div class="headline-wrap">
          <!-- Motion-blur streaks & speed lines trailing the kinetic letters -->
          <svg class="speed-lines-svg" viewBox="0 0 720 290" fill="none">
            <defs>
              <linearGradient id="streak1" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#C8F135" stop-opacity="0"/>
                <stop offset="65%" stop-color="#C8F135" stop-opacity="0.32"/>
                <stop offset="100%" stop-color="#C8F135" stop-opacity="0"/>
              </linearGradient>
              <linearGradient id="streak2" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#C8F135" stop-opacity="0"/>
                <stop offset="50%" stop-color="#C8F135" stop-opacity="0.5"/>
                <stop offset="100%" stop-color="#C8F135" stop-opacity="0"/>
              </linearGradient>
            </defs>
            <line x1="0" y1="34" x2="490" y2="34" stroke="url(#streak1)" stroke-width="2"/>
            <line x1="20" y1="68" x2="580" y2="68" stroke="url(#streak2)" stroke-width="1.5"/>
            <line x1="0" y1="118" x2="430" y2="118" stroke="url(#streak1)" stroke-width="2.5"/>
            <line x1="40" y1="154" x2="520" y2="154" stroke="url(#streak1)" stroke-width="1.2"/>
            <line x1="0" y1="212" x2="360" y2="212" stroke="url(#streak2)" stroke-width="3"/>
            <line x1="15" y1="244" x2="460" y2="244" stroke="url(#streak1)" stroke-width="1.5"/>
          </svg>

          <div class="headline">
            <div class="hl-line white-line">KINETIC REELS,</div>
            <div class="hl-line white-line">UGC ADS &amp;</div>
            <div class="cinema-pill"><span>CINEMA</span></div>
          </div>
        </div>
      </div>

      <!-- CENTER-RIGHT: 3D TILTED 9:16 KINETIC ENGINE CARD -->
      <div class="hero-right">
        <div class="engine-card">
          <div class="ec-header">
            <span class="ec-chip">KINETIC ENGINE</span>
            <span class="ec-ratio">9:16 · 60FPS</span>
          </div>

          <div class="reel-viewport">
            <div class="reel-scanlines"></div>
            <div class="rv-kicker">AI MOTION PREVIEW</div>
            <div class="rv-pop">VIRAL</div>
            <div class="rv-sub-word">MOTION</div>
            <div class="rv-label">TURN IDEAS INTO VIRAL MOTION · AUTO CAPTIONS + SFX</div>
          </div>

          <div class="timeline-box">
            <div class="playhead"></div>
            <div class="tl-row">
              <span class="tl-lbl">VID</span>
              <div class="tl-bar">
                <div class="clip" style="width:36%"></div>
                <div class="clip dim" style="width:40%"></div>
                <div class="clip" style="width:20%"></div>
              </div>
            </div>
            <div class="tl-row">
              <span class="tl-lbl">CAP</span>
              <div class="tl-bar">
                <div class="clip outline" style="width:28%"></div>
                <div class="clip" style="width:32%"></div>
                <div class="clip outline" style="width:34%"></div>
              </div>
            </div>
            <div class="tl-row">
              <span class="tl-lbl">SFX</span>
              <div class="tl-bar">
                <div class="clip dim" style="width:16%"></div>
                <div class="clip" style="width:12%; margin-left:14%"></div>
                <div class="clip dim" style="width:22%; margin-left:10%"></div>
              </div>
            </div>
            <div class="tl-row">
              <span class="tl-lbl">VOX</span>
              <div class="wave-bar">${waveBarsHtml}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- BOTTOM 4x2 GLASS FEATURE CARDS -->
    <div class="features-grid">
      ${featureCardsHtml}
    </div>

    <!-- CENTERED TAGLINE -->
    <div class="bottom-tagline">ONE APP. INFINITE CINEMA.</div>
  </div>
</body>
</html>
  `;

  await page.setContent(htmlContent, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 600));

  const outputPath = path.join(publicDir, 'og-image.jpg');
  await page.screenshot({
    path: outputPath,
    type: 'jpeg',
    quality: 95,
  });

  console.log(`[SUCCESS] Flagship Hero og-image.jpg saved to: ${outputPath}`);
  await browser.close();
}

generateAssets().catch((err) => {
  console.error('[ERROR] Failed to generate flagship hero banner:', err);
  process.exit(1);
});
