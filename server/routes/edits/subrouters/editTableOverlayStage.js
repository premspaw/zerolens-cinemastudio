// server/routes/edits/subrouters/editTableOverlayStage.js
// Deterministic seekable HTML/SVG stage builder & rich fallback visual renderers
// supporting both full-screen B-roll cutaways (`fullscreen`) and floating cards (`above_head` / `below_chin`).

import { readFileSync, readdirSync } from 'node:fs';
import { setCardTime } from './editTableCardTime.js';

// Resolve once on first use so a CLI packaging change cannot prevent server startup.
let runtime;
function overlayRuntime() {
  if (runtime) return runtime;
  const vendor = new URL('../../../../node_modules/hyperframes/dist/vendor/npm/', import.meta.url);
  const version = readdirSync(vendor).filter(name => /^gsap@3\.\d+\.\d+$/.test(name))
    .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))[0];
  if (!version) throw new Error('The installed HyperFrames package is missing its GSAP runtime.');
  runtime = readFileSync(new URL(`${version}/dist/gsap.min.js`, vendor), 'utf8');
  return runtime;
}

export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function sanitizeOverlayHtml(rawHtml) {
  const str = String(rawHtml || '').trim();
  if (!str) return '';
  return str
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*["'][^"']*["']/gi, '')
    .trim();
}

/**
 * Wraps an AI-authored HTML/SVG scene in a seek-safe iframe document.
 * Supports:
 *  - 'fullscreen': Full-bleed 9:16 B-roll cutaway with bottom caption safe zone
 *  - 'above_head': Upper-frame floating motion card
 *  - 'below_chin': Lower-frame floating motion card
 */
export function buildSeekableOverlayDoc(innerHtml, placement = 'above_head', duration = 3.5, captions = false, aspectRatio = '9:16') {
  const wide = aspectRatio === '16:9';
  const seconds = Math.max(0.5, Number(duration) || 3.5);
  const isFullscreen = placement === 'fullscreen';
  const isBehindHero = placement === 'behind_hero';
  const stageCss = isFullscreen
    ? 'align-items:stretch;justify-content:stretch;padding:0;'
    : isBehindHero
    ? 'align-items:flex-start;justify-content:center;padding:12vh 5vw 26vh;'
    : placement === 'below_chin'
    ? 'align-items:flex-end;justify-content:center;padding:5vh 5vw 24vh;'
    : 'align-items:flex-start;justify-content:center;padding:5vh 5vw 12vh;';

  const wrapCss = isFullscreen
    ? `width:100%;height:100%;max-width:100%;max-height:100%;overflow:hidden;border-radius:0;
       transform-origin:center center;
       opacity:var(--enter,1);
       transform:scale(calc(0.96 + var(--enter,1) * 0.04));
       will-change:transform,opacity;`
    : isBehindHero
    ? `width:100%;max-width:96%;max-height:60%;overflow:visible;border-radius:0;
       transform-origin:center center;
       opacity:var(--enter,1);
       transform:translateY(calc((1 - var(--enter,1)) * 18px)) scale(calc(0.9 + var(--spring,1) * 0.1));
       will-change:transform,opacity;`
    : `width:100%;max-width:min(92%,332px);max-height:48%;overflow:hidden;border-radius:20px;
       transform-origin:${placement === 'below_chin' ? 'bottom center' : 'top center'};
       opacity:var(--enter,1);
       transform:translateY(calc((1 - var(--enter,1)) * 12px)) scale(calc(0.92 + var(--spring,1) * 0.08));
       will-change:transform,opacity;`;

  const svgClampCss = isFullscreen || isBehindHero
    ? 'width:100% !important;max-width:100% !important;max-height:100% !important;display:block;'
    : 'width:100% !important;max-width:100% !important;max-height:min(30vh,210px) !important;height:auto !important;display:block;';

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    background: transparent !important;
    font-family: 'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  #stage {
    width: 100%; height: 100%; overflow: hidden;
    display: flex; ${stageCss}
  }
  #card-wrap { ${wrapCss} }
  #card-wrap > * {
    width: 100% !important; max-width: 100% !important; min-width: 0 !important;
    ${isFullscreen ? 'height: 100% !important;' : ''}
    overflow: hidden !important;
  }
  #card-wrap svg { ${svgClampCss} }
  ${isFullscreen && captions ? '#card-wrap > :first-child:not(:has(img)) { padding-bottom:25vh !important; }' : ''}
  #card-wrap img { max-width: 100% !important; display: block; }

  .hf-pop {
    transform-box: fill-box; transform-origin: center;
    opacity: var(--enter, 1);
    transform: scale(calc(0.82 + var(--spring, 1) * 0.18));
  }
  .hf-rise {
    opacity: var(--enter, 1);
    transform: translateY(calc((1 - var(--enter, 1)) * 18px));
  }
  .hf-slide-l {
    opacity: var(--enter, 1);
    transform: translateX(calc((1 - var(--enter, 1)) * -28px));
  }
  .hf-slide-r {
    opacity: var(--enter, 1);
    transform: translateX(calc((1 - var(--enter, 1)) * 28px));
  }
  .hf-wipe {
    clip-path: inset(0 calc((1 - var(--wipe, 1)) * 100%) 0 0);
  }
  .hf-float {
    transform: translateY(calc(sin(var(--p, 0) * 6.28318) * -7px));
  }
  .hf-pan {
    transform: translateX(calc((var(--p, 0.5) - 0.5) * 18px));
  }
  .hf-zoom {
    transform-box: fill-box; transform-origin: center;
    transform: scale(calc(1 + var(--p, 0) * 0.08));
  }
  .hf-spin {
    transform-box: fill-box; transform-origin: center;
    transform: rotate(calc(var(--p, 0) * 360deg));
  }
  .hf-pulse {
    transform-box: fill-box; transform-origin: center;
    transform: scale(calc(0.95 + var(--spring, 1) * 0.09));
  }
  .hf-glow {
    filter: drop-shadow(0 0 calc(4px + var(--spring, 1) * 10px) currentColor);
  }
  .hf-bob {
    transform: translateY(calc(cos(var(--p, 0) * 6.28318) * 6px));
  }
  .hf-tilt {
    transform-box: fill-box; transform-origin: center;
    opacity: var(--enter, 1);
    transform: perspective(600px) rotateX(calc((1 - var(--enter, 1)) * 18deg)) scale(calc(0.92 + var(--spring, 1) * 0.08));
  }
  .hf-orbit {
    transform-box: view-box; transform-origin: center;
    transform: rotate(calc(var(--p, 0) * 180deg));
  }
  .hf-dash {
    stroke-dasharray: 10 8;
    stroke-dashoffset: calc(var(--p, 0) * -140);
  }
  .draw-path {
    stroke-dasharray: 820;
    stroke-dashoffset: calc(820 * (1 - var(--draw, 1)));
  }
  .bar-grow {
    transform-box: fill-box; transform-origin: bottom center;
    transform: scaleY(var(--draw, 1));
  }
  .step-1 { opacity: var(--s1, 1); transform: translateY(calc((1 - var(--s1, 1)) * 12px)); }
  .step-2 { opacity: var(--s2, 1); transform: translateY(calc((1 - var(--s2, 1)) * 12px)); }
  .step-3 { opacity: var(--s3, 1); transform: translateY(calc((1 - var(--s3, 1)) * 12px)); }
  .step-4 { opacity: var(--s4, 1); transform: translateY(calc((1 - var(--s4, 1)) * 12px)); }
  .step-5 { opacity: var(--s5, 1); transform: translateY(calc((1 - var(--s5, 1)) * 12px)); }
</style>
</head>
<body>
  <main data-composition-id="overlay" data-width="${wide ? 640 : 360}" data-height="${wide ? 360 : 640}" data-duration="${seconds}" style="width:100%;height:100%">
    <div id="stage" class="clip" data-track-index="0" data-track-kind="graphics" data-start="0" data-duration="${seconds}"><div id="card-wrap">${innerHtml}</div></div>
  </main>
  <script>${overlayRuntime()}</script>
  <script>
    const setCardTime = ${setCardTime.toString()};
    // A setter also runs on seeks with GSAP callbacks suppressed.
    const clock = {
      duration: ${seconds},
      get progress() { return 0; },
      set progress(p) { setCardTime([p * this.duration, this.duration]); }
    };
    const tl = gsap.timeline({ paused: true });
    tl.to(clock, { progress: 1, duration: ${seconds}, ease: 'none', lazy: false }, 0);
    window.__timelines = { overlay: tl };
    function applyTime(localSec, dur) {
      var d = Math.max(0.5, Number(dur) || 3.5);
      var t = Math.max(0, Number(localSec) || 0);
      clock.duration = d;
      tl.progress(Math.min(1, t / d));
      if (typeof window.__onOverlayTick === 'function') {
        try { window.__onOverlayTick(t, d); } catch (e) {}
      }
    }
    window.addEventListener('message', function(ev) {
      if (ev && ev.data && ev.data.type === 'seek') {
        applyTime(ev.data.localSec, ev.data.durationSec);
      }
    });
    setCardTime([0, clock.duration]);
  </script>
</body>
</html>`;
}

// Text is authored as data, never as executable markup from the director.
// Split on word boundaries and fit each line independently inside title safe.
export function buildKineticTitle(title, style = 'outline') {
  const words = String(title).trim().split(/\s+/);
  const lines = [words.join(' ')];
  if (words.length > 1 && lines[0].length > 10) {
    let split = 1;
    for (let i = 2; i < words.length; i++) {
      if (Math.abs(words.slice(0, i).join(' ').length - lines[0].length / 2)
        < Math.abs(words.slice(0, split).join(' ').length - lines[0].length / 2)) split = i;
    }
    lines.splice(0, 1, words.slice(0, split).join(' '), words.slice(split).join(' '));
  }
  const height = lines.length * 62;
  const rows = lines.map((line, i) => {
    const outline = style === 'outline';
    const width = Math.min(310, Math.max(130, Array.from(line).length * 48));
    return `<g class="step-${i + 1}"><g class="hf-wipe">
      <text x="180" y="${50 + i * 62}" text-anchor="middle" font-family="Arial Black, Arial, sans-serif"
        font-weight="900" font-size="58" letter-spacing="-1" textLength="${width}" lengthAdjust="spacingAndGlyphs"
        fill="${outline ? 'none' : '#fff'}" stroke="#fff" stroke-linejoin="round"
        stroke-width="${outline ? '1.6' : '0.5'}">${escapeHtml(line)}</text>
    </g></g>`;
  }).join('');
  return `<div style="background:transparent"><svg viewBox="0 0 360 ${height}" style="display:block;height:auto;max-height:38vh;filter:drop-shadow(0 2px 3px #0009);transform:translateY(calc(var(--p,0) * -1.6vh))">${rows}</svg></div>`;
}

export function buildIllustratedCardHtml({ headline, badge, imageUrl, placement = 'above_head' }) {
  const shortTag = String(badge || headline || '').trim().split(/\s+/).slice(0, 2).join(' ').toUpperCase();
  if (placement === 'fullscreen') {
    return `<div style="position:relative;width:100%;height:100%;background:#07090F;overflow:hidden;">
      <img src="${escapeHtml(imageUrl)}" alt="" style="width:100%;height:100%;object-fit:cover;transform:scale(calc(1.03 + var(--p,0.3) * 0.1)) translateY(calc((var(--p,0.3) - 0.5) * -10px));will-change:transform;" />
      <div style="position:absolute;inset:0;background:linear-gradient(to bottom, rgba(7,9,15,0.28) 0%, transparent 35%, rgba(7,9,15,0.78) 100%);"></div>
      ${shortTag ? `<div class="hf-pop" style="position:absolute;top:24px;left:20px;background:rgba(10,12,18,0.82);border:1px solid rgba(213,255,64,0.45);color:#D5FF40;font-weight:800;font-size:11px;padding:4px 10px;border-radius:999px;letter-spacing:0.08em;">${escapeHtml(shortTag)}</div>` : ''}
    </div>`;
  }
  return `<div style="border-radius:18px;overflow:hidden;border:1.5px solid rgba(255,255,255,0.2);background:#0A0C12;box-shadow:0 18px 42px rgba(0,0,0,0.72);">
    <div style="position:relative;width:100%;aspect-ratio:16/10;overflow:hidden;background:#0A0C12;">
      <img src="${escapeHtml(imageUrl)}" alt="" style="width:100%;height:100%;object-fit:cover;transform:scale(calc(1.02 + var(--p,0.3) * 0.12)) translateY(calc((var(--p,0.3) - 0.5) * -6px));will-change:transform;" />
      <div style="position:absolute;inset:0;background:linear-gradient(to top, rgba(10,12,18,0.65) 0%, transparent 45%);"></div>
      ${shortTag ? `<div class="hf-pop" style="position:absolute;bottom:8px;left:10px;background:rgba(10,12,18,0.78);border:1px solid rgba(213,255,64,0.45);color:#D5FF40;font-weight:800;font-size:9.5px;padding:3px 8px;border-radius:999px;letter-spacing:0.06em;">${escapeHtml(shortTag)}</div>` : ''}
    </div>
  </div>`;
}

export function buildFallbackEducationalHtml({
  headline,
  badge,
  templateId = 'minimal_edu',
  placement = 'above_head',
  variantIndex = 0,
}) {
  const shortTag = String(badge || headline || 'INSIGHT')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join(' ')
    .toUpperCase();
  const isDark =
    templateId === 'chalkboard_edu' ||
    templateId === 'blackNeon' ||
    templateId === 'glass' ||
    templateId === 'anime';
  const bg = isDark
    ? 'background:radial-gradient(circle at 50% 30%, #1C2540 0%, #0A0E19 100%);background-image:linear-gradient(to right,rgba(88,196,221,0.08) 1px,transparent 1px),linear-gradient(to bottom,rgba(88,196,221,0.08) 1px,transparent 1px);background-size:22px 22px;color:#F8FAFC;'
    : 'background:radial-gradient(circle at 50% 25%, #FFFDF9 0%, #F2ECE0 100%);background-image:linear-gradient(to right,rgba(20,20,19,0.05) 1px,transparent 1px),linear-gradient(to bottom,rgba(20,20,19,0.05) 1px,transparent 1px);background-size:20px 20px;color:#141413;';
  const accent = isDark ? '#D5FF40' : '#E4491B';
  const secondary = isDark ? '#58C4DD' : '#2563EB';
  const tertiary = isDark ? '#83C167' : '#10B981';
  const muted = isDark ? 'rgba(255,255,255,0.18)' : 'rgba(20,20,19,0.16)';
  const surface = isDark ? '#141B2D' : '#FFFFFF';
  const pad =
    placement === 'fullscreen'
      ? 'padding:5vh 6vw;height:100%;display:flex;flex-direction:column;justify-content:center;gap:18px;'
      : 'padding:14px 16px;border-radius:18px;border:1.5px solid rgba(20,20,19,0.14);box-shadow:0 18px 38px -10px rgba(10,12,18,0.58);';
  const svgH = placement === 'fullscreen' ? '280px' : '142px';
  const variant = Math.abs(Number(variantIndex) || 0) % 4;

  let svgBody = '';
  if (variant === 1) {
    // Orbiting Concept Hub & Signal Rings
    svgBody = `
      <circle class="draw-path" cx="160" cy="95" r="68" stroke="${muted}" stroke-width="1.5" stroke-dasharray="6 6"/>
      <circle class="draw-path step-1" cx="160" cy="95" r="46" stroke="${secondary}" stroke-width="2" stroke-opacity="0.55"/>
      <g class="hf-orbit" style="transform-origin:160px 95px;">
        <circle cx="228" cy="95" r="8" fill="${accent}"/>
        <circle cx="92" cy="95" r="6" fill="${tertiary}"/>
        <circle cx="160" cy="27" r="7" fill="${secondary}"/>
      </g>
      <path class="hf-dash step-2" d="M62 150 Q160 110 258 150" stroke="${accent}" stroke-width="2.5" stroke-linecap="round"/>
      <circle class="hf-pop step-1" cx="160" cy="95" r="24" fill="${surface}" stroke="${accent}" stroke-width="3"/>
      <polygon class="hf-pulse step-2" points="160,82 172,95 160,108 148,95" fill="${accent}"/>
      <rect class="hf-slide-l step-3" x="24" y="138" width="76" height="24" rx="12" fill="${surface}" stroke="${secondary}" stroke-width="1.5"/>
      <rect class="hf-slide-r step-4" x="220" y="138" width="76" height="24" rx="12" fill="${surface}" stroke="${tertiary}" stroke-width="1.5"/>
    `;
  } else if (variant === 2) {
    // Visual Comparison Split (Old vs New Signal)
    svgBody = `
      <rect class="hf-slide-l step-1" x="18" y="24" width="128" height="136" rx="16" fill="${surface}" stroke="${muted}" stroke-width="1.5"/>
      <path class="draw-path step-2" d="M58 68 L106 116 M106 68 L58 116" stroke="#FF5A6E" stroke-width="5" stroke-linecap="round"/>
      <rect class="hf-slide-r step-2" x="174" y="24" width="128" height="136" rx="16" fill="${surface}" stroke="${accent}" stroke-width="2.2"/>
      <circle class="hf-pop step-3" cx="238" cy="92" r="34" fill="${accent}" fill-opacity="0.18"/>
      <path class="draw-path step-3" d="M218 93 L233 108 L262 76" stroke="${accent}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path class="hf-dash step-4" d="M146 92 L174 92" stroke="${secondary}" stroke-width="3" stroke-linecap="round"/>
    `;
  } else if (variant === 3) {
    // 3-Node Connected Flow Pipeline
    svgBody = `
      <path class="draw-path step-1" d="M58 95 C105 95, 115 55, 160 55 C205 55, 215 125, 262 95" stroke="${secondary}" stroke-width="3" stroke-linecap="round"/>
      <path class="hf-dash step-2" d="M58 95 C105 95, 115 55, 160 55 C205 55, 215 125, 262 95" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
      <circle class="hf-pop step-1" cx="58" cy="95" r="22" fill="${surface}" stroke="${secondary}" stroke-width="2.5"/>
      <circle class="hf-pulse step-1" cx="58" cy="95" r="8" fill="${secondary}"/>
      <circle class="hf-pop step-2" cx="160" cy="55" r="24" fill="${surface}" stroke="${accent}" stroke-width="3"/>
      <rect class="hf-float step-3" x="151" y="46" width="18" height="18" rx="5" fill="${accent}"/>
      <circle class="hf-pop step-3" cx="262" cy="95" r="24" fill="${surface}" stroke="${tertiary}" stroke-width="3"/>
      <path class="draw-path step-4" d="M252 95 L259 102 L273 87" stroke="${tertiary}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <rect class="bar-grow step-4" x="40" y="142" width="240" height="8" rx="4" fill="${muted}"/>
      <rect class="hf-wipe step-4" x="40" y="142" width="210" height="8" rx="4" fill="${accent}"/>
    `;
  } else {
    // Rising Momentum Arc & Glowing Bars
    svgBody = `
      <defs>
        <linearGradient id="zlBarGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${accent}"/>
          <stop offset="100%" stop-color="${secondary}"/>
        </linearGradient>
      </defs>
      <line x1="20" y1="154" x2="300" y2="154" stroke="${muted}" stroke-width="1.6" stroke-linecap="round"/>
      <rect class="bar-grow step-1" x="38" y="112" width="38" height="42" rx="9" fill="${isDark ? '#27324A' : '#CBD5E1'}"/>
      <rect class="bar-grow step-2" x="102" y="82" width="38" height="72" rx="9" fill="${secondary}"/>
      <rect class="bar-grow step-3" x="166" y="52" width="38" height="102" rx="9" fill="${tertiary}"/>
      <rect class="bar-grow step-4" x="230" y="24" width="38" height="130" rx="9" fill="url(#zlBarGrad)"/>
      <path class="draw-path" d="M30 114 C90 98, 146 68, 206 40 C240 24, 264 18, 288 14" stroke="${accent}" stroke-width="3.8" stroke-linecap="round"/>
      <circle class="step-4 hf-pulse" cx="288" cy="14" r="7" fill="${accent}"/>
      <circle class="step-4 hf-float" cx="288" cy="14" r="14" stroke="${accent}" stroke-width="1.5" stroke-opacity="0.45"/>
    `;
  }

  return `<div style="${bg}${pad}">
    <div style="display:flex;align-items:center;justify-content:space-between;">
      <span class="hf-pop" style="font-size:10px;font-weight:800;letter-spacing:0.1em;color:${accent};background:${isDark ? 'rgba(213,255,64,0.14)' : 'rgba(228,73,27,0.12)'};padding:4px 10px;border-radius:999px;">${escapeHtml(shortTag)}</span>
      <span class="hf-pulse" style="width:9px;height:9px;border-radius:999px;background:${secondary};"></span>
    </div>
    <svg viewBox="0 0 320 180" style="width:100%;height:${svgH};display:block;overflow:visible;" fill="none">
      ${svgBody}
    </svg>
  </div>`;
}
