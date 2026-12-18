import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import vm from 'vm';
import { spawn } from 'child_process';
import ffmpegStatic from 'ffmpeg-static';
import { buildSparkRenderHtml } from './edits/spark/sparkHtmlBuilder.js';
import {
  getChromiumLaunchArgs,
  getH264VideoEncodeArgs,
  isRemoteGpuWorkerConfigured,
  isGpuWorkerStrict,
  GpuWorkerError,
  fetchGpuWorker,
} from '../lib/gpuAcceleration.js';

const TEMPLATE_HTML_PATH = path.join(
  process.cwd(),
  '.agents',
  'skills',
  'clay-reel-director',
  'references',
  'template.html'
);

export const PIPELINE_A_TEMPLATE_VERSION = 'clay-v2.0.0';

const DOMAIN_SEED_COLORS = {
  heritage: '#D9822B',
  food: '#F4A23A',
  health: '#E05A47',
  money: '#EAB308',
  space: '#3B82F6',
  nature: '#2E9E5B',
  tech: '#0EA5E9',
  mind: '#8B5CF6',
  sport: '#F97316',
  education: '#F59E0B',
  weather: '#38BDF8',
  other: '#F4A23A',
};

const MOOD_BACKDROPS = {
  warm: ['#FFF3E0', '#FBE8D3', '#EED2B5', '#D7B38E'],
  cool: ['#ECF6FF', '#D8ECFF', '#BBD9F5', '#94BCE2'],
  night: ['#1D2747', '#141B34', '#28355E', '#192240'],
  fresh: ['#F1FBEF', '#DCF3D7', '#BFE4B8', '#97C98F'],
  pastel: ['#FFF5F8', '#F8E6F0', '#E8D0DF', '#CFAFC3'],
};

function hexToRgb(hex = '#F4A23A') {
  const clean = String(hex || '#F4A23A').replace(/[^0-9a-fA-F]/g, '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h: h * 360, s, l };
}

function hslToHex(hDeg, s, l) {
  const h = ((hDeg % 360) + 360) % 360;
  const sc = Math.max(0, Math.min(1, s));
  const lc = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * lc - 1)) * sc;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lc - c / 2;
  let r1 = 0, g1 = 0, b1 = 0;
  if (h < 60) { r1 = c; g1 = x; b1 = 0; }
  else if (h < 120) { r1 = x; g1 = c; b1 = 0; }
  else if (h < 180) { r1 = 0; g1 = c; b1 = x; }
  else if (h < 240) { r1 = 0; g1 = x; b1 = c; }
  else if (h < 300) { r1 = x; g1 = 0; b1 = c; }
  else { r1 = c; g1 = 0; b1 = x; }
  const toHex = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

export function inferDomainAndSeedFromPrompt(prompt = '') {
  const p = String(prompt || '').toLowerCase();
  if (/temple|monument|history|ancient|fort|king|dynasty|heritage|hanuman|ram|vedic/.test(p)) {
    return { domain: 'heritage', seed: '#D9822B', mood: 'warm', world: 'temple' };
  }
  if (/honey|food|cook|spice|fruit|milk|tea|coffee|kitchen|sugar|bread/.test(p)) {
    return { domain: 'food', seed: '#F4A23A', mood: 'warm', world: 'kitchen' };
  }
  if (/heart|health|blood|sleep|doctor|body|vitamin|immune|red|apple/.test(p)) {
    return { domain: 'health', seed: '#E05A47', mood: 'warm', world: 'studio' };
  }
  if (/money|coin|rupee|bank|invest|wealth|gold|tax|saving|compound/.test(p)) {
    return { domain: 'money', seed: '#EAB308', mood: 'warm', world: 'studio' };
  }
  if (/space|planet|star|galaxy|moon|orbit|rocket|astronaut|mars/.test(p)) {
    return { domain: 'space', seed: '#3B82F6', mood: 'cool', world: 'space' };
  }
  if (/tree|forest|plant|nature|ocean|sea|water|river|animal|earth/.test(p)) {
    return { domain: 'nature', seed: /ocean|sea|water|river/.test(p) ? '#2589BD' : '#2E9E5B', mood: 'fresh', world: /ocean|sea|water/.test(p) ? 'ocean' : 'forest' };
  }
  if (/ai|robot|code|tech|computer|chip|phone|cyber|app/.test(p)) {
    return { domain: 'tech', seed: '#0EA5E9', mood: 'cool', world: 'studio' };
  }
  if (/brain|mind|focus|habit|think|memory|dream|psychology/.test(p)) {
    return { domain: 'mind', seed: '#8B5CF6', mood: 'pastel', world: 'studio' };
  }
  if (/sport|run|win|trophy|game|match|fitness|athlete/.test(p)) {
    return { domain: 'sport', seed: '#F97316', mood: 'warm', world: 'studio' };
  }
  if (/rain|cloud|storm|wind|weather|sun|snow/.test(p)) {
    return { domain: 'weather', seed: '#38BDF8', mood: 'cool', world: 'sky' };
  }
  if (/book|learn|school|study|read|science|math/.test(p)) {
    return { domain: 'education', seed: '#F59E0B', mood: 'warm', world: 'studio' };
  }
  return { domain: 'other', seed: DOMAIN_SEED_COLORS.other, mood: 'warm', world: 'studio' };
}

/**
 * Deterministic JS equivalent of palette.py (Stage A3)
 * Coral accent (#E8644A) automatically switches to Teal (#0E7C86) if hero hue is red/orange-red.
 */
export function generateTemplatePalette(format = 'clay3d', seedHex = '#F4A23A', mood = 'warm', promptHint = '') {
  const fmt = String(format || 'clay3d');
  if (fmt === 'clay3d') {
    return generateClayPalette(seedHex, mood, promptHint);
  }
  const FORMAT_PALETTE_PRESETS = {
    paperCut: {
      '--sky-top': '#F7EFE6',
      '--sky-bot': '#EADBC8',
      '--ground-top': '#C89D7C',
      '--ground-bot': '#8C5E3C',
      '--hero-light': '#F4A261',
      '--hero-mid': '#E76F51',
      '--hero-dark': '#9E3B24',
      '--accent': '#D94E34',
      '--accent-dark': '#9E321E',
      '--stroke': '#2B1B12',
      '--cream': '#FFFDF9',
      '--cheek': '#F4A261',
    },
    anime: {
      '--sky-top': '#120C24',
      '--sky-bot': '#080610',
      '--ground-top': '#1E1538',
      '--ground-bot': '#0D091A',
      '--hero-light': '#FF6B8B',
      '--hero-mid': '#FF1E56',
      '--hero-dark': '#990B30',
      '--accent': '#00F0FF',
      '--accent-dark': '#0099A8',
      '--stroke': '#080610',
      '--cream': '#FFFFFF',
      '--cheek': '#FF1E56',
    },
    blackNeon: {
      '--sky-top': '#0A1022',
      '--sky-bot': '#05070F',
      '--ground-top': '#0F1A36',
      '--ground-bot': '#060A17',
      '--hero-light': '#67F9FF',
      '--hero-mid': '#00F0FF',
      '--hero-dark': '#007788',
      '--accent': '#8B5CF6',
      '--accent-dark': '#5B21B6',
      '--stroke': '#04060C',
      '--cream': '#ECFEFF',
      '--cheek': '#00F0FF',
    },
    paperCard: {
      '--sky-top': '#FAF6EE',
      '--sky-bot': '#F2ECE1',
      '--ground-top': '#E6DEC8',
      '--ground-bot': '#D0C4A8',
      '--hero-light': '#FB923C',
      '--hero-mid': '#EA580C',
      '--hero-dark': '#9A3412',
      '--accent': '#EA580C',
      '--accent-dark': '#9A3412',
      '--stroke': '#1C1917',
      '--cream': '#FAF6EE',
      '--cheek': '#FDE047',
    },
    cutout: {
      '--sky-top': '#FEF08A',
      '--sky-bot': '#FDE047',
      '--ground-top': '#FF3366',
      '--ground-bot': '#CC1144',
      '--hero-light': '#FF6688',
      '--hero-mid': '#FF3366',
      '--hero-dark': '#990033',
      '--accent': '#2563EB',
      '--accent-dark': '#1D4ED8',
      '--stroke': '#0D0D0D',
      '--cream': '#FFFFFF',
      '--cheek': '#FF3366',
    },
    glass: {
      '--sky-top': '#0F172A',
      '--sky-bot': '#070B16',
      '--ground-top': '#1E293B',
      '--ground-bot': '#0F172A',
      '--hero-light': '#7DD3FC',
      '--hero-mid': '#38BDF8',
      '--hero-dark': '#0284C7',
      '--accent': '#818CF8',
      '--accent-dark': '#4F46E5',
      '--stroke': '#090D16',
      '--cream': '#F8FAFC',
      '--cheek': '#F472B6',
    },
    minimal: {
      '--sky-top': '#F8FAFC',
      '--sky-bot': '#EEF2F6',
      '--ground-top': '#E2E8F0',
      '--ground-bot': '#CBD5E1',
      '--hero-light': '#60A5FA',
      '--hero-mid': '#2563EB',
      '--hero-dark': '#1E40AF',
      '--accent': '#2563EB',
      '--accent-dark': '#1D4ED8',
      '--stroke': '#0F172A',
      '--cream': '#FFFFFF',
      '--cheek': '#94A3B8',
    },
    procedural: {
      '--sky-top': '#0B132B',
      '--sky-bot': '#050814',
      '--ground-top': '#1C2541',
      '--ground-bot': '#0B132B',
      '--hero-light': '#5BC0BE',
      '--hero-mid': '#2EC4B6',
      '--hero-dark': '#0F766E',
      '--accent': '#6FFFE9',
      '--accent-dark': '#14B8A6',
      '--stroke': '#050814',
      '--cream': '#F0FDFA',
      '--cheek': '#5BC0BE',
    },
    stickman: {
      '--sky-top': '#E4DFD3',
      '--sky-bot': '#C8C1B2',
      '--ground-top': '#EDE9DF',
      '--ground-bot': '#D6CFC0',
      '--hero-light': '#FFFFFF',
      '--hero-mid': '#161614',
      '--hero-dark': '#161614',
      '--accent': '#D93829',
      '--accent-dark': '#991B1B',
      '--stroke': '#161614',
      '--cream': '#FFFFFF',
      '--cheek': '#C86D44',
    },
    imageStory: {
      '--sky-top': '#121521',
      '--sky-bot': '#08090E',
      '--ground-top': '#1E2438',
      '--ground-bot': '#0D101B',
      '--hero-light': '#FBBF24',
      '--hero-mid': '#F59E0B',
      '--hero-dark': '#B45309',
      '--accent': '#38BDF8',
      '--accent-dark': '#0284C7',
      '--stroke': '#08090E',
      '--cream': '#FFFBEB',
      '--cheek': '#F59E0B',
    },
    motion3d: {
      '--sky-top': '#140407',
      '--sky-bot': '#08090C',
      '--ground-top': '#1C1014',
      '--ground-bot': '#08090C',
      '--hero-light': '#FFE082',
      '--hero-mid': '#E4002B',
      '--hero-dark': '#88001A',
      '--accent': '#FFB800',
      '--accent-dark': '#B27B00',
      '--stroke': '#111111',
      '--cream': '#FFFFFF',
      '--cheek': '#FFB800',
    },
  };
  return FORMAT_PALETTE_PRESETS[fmt] || generateClayPalette(seedHex, mood, promptHint);
}

export function generateClayPalette(seedHex = '#F4A23A', mood = 'warm', promptHint = '') {
  const validHex = /^#[0-9A-Fa-f]{6}$/.test(String(seedHex || ''))
    ? String(seedHex).toUpperCase()
    : inferDomainAndSeedFromPrompt(promptHint).seed;
  const { r, g, b } = hexToRgb(validHex);
  const { h, s, l } = rgbToHsl(r, g, b);

  const clampedL = Math.max(0.46, Math.min(0.62, l));
  const clampedS = Math.max(0.58, Math.min(0.92, s));

  const heroMid = hslToHex(h, clampedS, clampedL);
  const heroLight = hslToHex(h, Math.max(0.48, clampedS - 0.08), Math.min(0.84, clampedL + 0.22));
  const heroDark = hslToHex(h - 8, Math.min(0.95, clampedS + 0.08), Math.max(0.24, clampedL - 0.22));

  const isRedHero = h <= 32 || h >= 335 || /\b(red|crimson|scarlet|ruby|tomato|strawberry|heart)\b/i.test(promptHint);
  const accent = isRedHero ? '#0E7C86' : '#E8644A';
  const accentDark = isRedHero ? '#09545B' : '#B9432C';

  const [skyTop, skyBot, groundTop, groundBot] = MOOD_BACKDROPS[mood] || MOOD_BACKDROPS.warm;

  return {
    '--sky-top': skyTop,
    '--sky-bot': skyBot,
    '--ground-top': groundTop,
    '--ground-bot': groundBot,
    '--hero-light': heroLight,
    '--hero-mid': heroMid,
    '--hero-dark': heroDark,
    '--accent': accent,
    '--accent-dark': accentDark,
    '--stroke': '#3E2723',
    '--cream': '#FFF6E8',
    '--cheek': '#FF9E8A',
  };
}

export function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const chan = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
}

export function computeContrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return +((bright + 0.05) / (dark + 0.05)).toFixed(2);
}

/**
 * Generates HEROES registrations for bespoke heroKeys (e.g. "chef",
 * "red_dragon") that are not in the template library, so a custom hero is
 * drawn instead of silently collapsing to the default honey_jar.
 */
function buildCustomHeroSlot(storyboard, templateRaw) {
  const known = new Set([...String(templateRaw).matchAll(/^\s{4}([a-z_]+): function/gm)].map((m) => m[1]));
  const keys = new Set();
  for (const s of storyboard?.scenes || []) {
    const k = String(s?.hero?.heroKey || s?.hero?.object || '').toLowerCase();
    if (/^[a-z][a-z0-9_]{1,30}$/.test(k) && !known.has(k)) keys.add(k);
  }
  for (const b of storyboard?.beats || []) {
    const k = String(b?.heroKey || '').toLowerCase();
    if (/^[a-z][a-z0-9_]{1,30}$/.test(k) && !known.has(k)) keys.add(k);
  }
  return [...keys]
    .map((key) => {
      const variant = [...key].reduce((a, c) => a + c.charCodeAt(0), 0) % 3;
      const crown =
        variant === 0
          ? '<path d="M -30 -46 L -20 -72 L 0 -54 L 20 -72 L 30 -46 Z" fill="url(#accentClayGrad)" stroke="var(--stroke)" stroke-width="3.2" stroke-linejoin="round"/>'
          : variant === 1
            ? '<line x1="0" y1="-52" x2="0" y2="-78" stroke="var(--stroke)" stroke-width="4" stroke-linecap="round"/><circle cx="0" cy="-84" r="10" fill="url(#accentClayGrad)" stroke="var(--stroke)" stroke-width="3"/>'
            : '<path d="M -34 -38 Q -52 -58 -44 -72 M 34 -38 Q 52 -58 44 -72" fill="none" stroke="var(--hero-dark)" stroke-width="6" stroke-linecap="round"/>';
      return `HEROES['${key}'] = function (t, p) {
    var sway = Math.sin(t * 3.1) * 4;
    return '<g transform="rotate(' + sway.toFixed(2) + ')">' +
      '<rect x="-46" y="-52" width="92" height="108" rx="40" fill="url(#heroClayGrad)" stroke="var(--stroke)" stroke-width="3.6" filter="url(#clayShadow)"/>' +
      '${crown}' +
      '<circle cx="0" cy="34" r="13" fill="url(#accentClayGrad)" stroke="var(--stroke)" stroke-width="3"/>' +
      clayFace(t, { y: 0, browLift: p.browLift }) +
    '</g>';
  };`;
    })
    .join('\n  ');
}

/**
 * Builds self-contained reel.html from template.html + storyboard JSON (Stage A4)
 */
export function buildClayReelHtml({ storyboard, customHeroCode = '' } = {}) {
  const templateRaw = fs.readFileSync(TEMPLATE_HTML_PATH, 'utf8');
  const safeJson = JSON.stringify(storyboard || {}, null, 2).replace(/<\/script/gi, '<\\/script');
  let html = templateRaw.replace('__STORYBOARD_JSON__', safeJson);
  const slotCode = String(customHeroCode || '').trim() || buildCustomHeroSlot(storyboard, templateRaw);
  if (slotCode) {
    html = html.replace('/* __CUSTOM_HERO_SLOT__ */', slotCode);
  }
  return html;
}

/**
 * Stage A5 Static Contract & VM Deterministic Dry-Run Validator for reel.html
 */
export function validateClayReelHtml(html = '', expectedStoryboard = null) {
  const violations = [];
  const src = String(html || '');
  if (!src.trim()) {
    return { passed: false, violations: ['Empty HTML document'] };
  }

  // 1. Check <script id="storyboard" type="application/json">
  const sbMatch = src.match(/<script\s+id=["']storyboard["']\s+type=["']application\/json["']\s*>([\s\S]*?)<\/script>/i);
  if (!sbMatch) {
    violations.push('Missing <script id="storyboard" type="application/json"> block');
  } else {
    try {
      const parsed = JSON.parse(sbMatch[1]);
      if (expectedStoryboard && Number(parsed.duration) !== Number(expectedStoryboard.duration)) {
        violations.push('Embedded storyboard duration does not match expected storyboard duration');
      }
    } catch (e) {
      violations.push(`Invalid JSON in <script id="storyboard">: ${e.message}`);
    }
  }

  // 2. Check window.CLAY and window.renderFrame(t)
  if (!/window\.CLAY\s*=/.test(src)) {
    violations.push('Missing window.CLAY = { duration, fps: 30 } export');
  }
  if (!/window\.renderFrame\s*=\s*function/.test(src)) {
    violations.push('Missing window.renderFrame(t) function');
  }

  // 3. Check SVG viewBox="0 0 360 640" and 8-layer order
  if (!/viewBox=["']0 0 360 640["']/.test(src)) {
    violations.push('Missing SVG viewBox="0 0 360 640"');
  }
  const layerOrder = [
    'layer-background',
    'layer-world',
    'layer-props',
    'layer-hero',
    'layer-captions',
    'layer-number',
    'layer-subtitles',
    'layer-grain',
  ];
  let lastIdx = -1;
  for (const layerId of layerOrder) {
    const idx = src.indexOf(`id="${layerId}"`);
    if (idx === -1) {
      violations.push(`Missing required SVG layer #${layerId}`);
    } else if (idx < lastIdx) {
      violations.push(`SVG layer #${layerId} is out of contract order`);
    } else {
      lastIdx = idx;
    }
  }

  // 4. Banned APIs: no fetch, XMLHttpRequest, localStorage, Math.random, Date.now, or external URLs
  const scriptBlocks = [...src.matchAll(/<script(?![^>]*application\/json)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join('\n');
  const bannedChecks = [
    [/\bfetch\s*\(/, 'fetch() is forbidden in reel.html'],
    [/\bXMLHttpRequest\b/, 'XMLHttpRequest is forbidden in reel.html'],
    [/\bWebSocket\b/, 'WebSocket is forbidden in reel.html'],
    [/\blocalStorage\b|\bsessionStorage\b/, 'localStorage/sessionStorage is forbidden in reel.html'],
    [/\bMath\.random\s*\(/, 'Math.random() is forbidden — use seeded rng()'],
    [/\bDate\.now\s*\(/, 'Date.now() is forbidden — renderFrame must be pure function of t'],
    [/\bperformance\.now\s*\(/, 'performance.now() is forbidden in reel.html'],
  ];
  for (const [rx, msg] of bannedChecks) {
    if (rx.test(scriptBlocks)) violations.push(msg);
  }
  if (/(?:src|href)\s*=\s*["']https?:\/\//i.test(src)) {
    violations.push('External network URLs in src/href are forbidden in reel.html');
  }

  // 5. Headless VM Dry-Run of renderFrame(t) — verifies 0 console/runtime errors, pure determinism, and non-frozen hold
  if (violations.length === 0 && sbMatch) {
    try {
      const elements = {};
      for (const id of ['storyboard', ...layerOrder]) {
        elements[id] = { id, textContent: id === 'storyboard' ? sbMatch[1] : '', innerHTML: '', style: {} };
      }
      const rootVars = {};
      const sandbox = {
        window: {
          location: { search: '?render=1' },
          addEventListener: () => {},
          requestAnimationFrame: () => {},
        },
        document: {
          documentElement: {
            style: {
              setProperty: (k, v) => { rootVars[k] = v; },
            },
          },
          getElementById: (id) => elements[id] || null,
        },
        Math,
        Number,
        String,
        Boolean,
        Array,
        Object,
        JSON,
         RegExp,
        parseInt,
        parseFloat,
        isNaN,
        isFinite,
      };
      sandbox.window.window = sandbox.window;
      sandbox.window.document = sandbox.document;
      vm.createContext(sandbox);
      vm.runInContext(scriptBlocks, sandbox, { timeout: 1500 });

      if (typeof sandbox.window.renderFrame !== 'function') {
        violations.push('window.renderFrame did not initialize in render mode');
      } else {
        const dur = Number(sandbox.window.CLAY?.duration) || 10;
        // Determinism test: calling renderFrame(t) twice after another time must yield identical DOM
        sandbox.window.renderFrame(dur * 0.35);
        const snapA = layerOrder.map((id) => elements[id].innerHTML).join('||');
        sandbox.window.renderFrame(dur * 0.8);
        sandbox.window.renderFrame(dur * 0.35);
        const snapB = layerOrder.map((id) => elements[id].innerHTML).join('||');
        if (snapA !== snapB) {
          violations.push('renderFrame(t) is not deterministic (same t produced different DOM)');
        }
        // Living hold motion test: frame at 30% vs 55% of first scene must differ
        sandbox.window.renderFrame(0.32);
        const hold1 = elements['layer-hero'].innerHTML + elements['layer-world'].innerHTML;
        sandbox.window.renderFrame(0.62);
        const hold2 = elements['layer-hero'].innerHTML + elements['layer-world'].innerHTML;
        if (hold1 === hold2) {
          violations.push('Frozen hold detected: hero and world layers did not move between t=0.32s and t=0.62s');
        }
      }
    } catch (vmErr) {
      violations.push(`Runtime error during dry-run: ${vmErr.message}`);
    }
  }

  return {
    passed: violations.length === 0,
    violations,
  };
}

/**
 * Stage A9 Geometry, Safe-Area & WCAG Contrast Inspector
 */
export function runClayGeometryAndContrastChecks(storyboard) {
  const issues = [];
  const palette = storyboard?.palette || generateClayPalette();
  const cream = palette['--cream'] || '#FFF6E8';
  const stroke = palette['--stroke'] || '#3E2723';
  const heroMid = palette['--hero-mid'] || '#F4A23A';
  const skyBot = palette['--sky-bot'] || '#FBE8D3';

  // 1. Text vs Stroke Contrast >= 9:1
  const textStrokeRatio = computeContrastRatio(cream, stroke);
  if (textStrokeRatio < 9.0) {
    issues.push({
      stage: 'A9',
      code: 'contrast-text-stroke',
      message: `Text vs outline contrast is ${textStrokeRatio}:1 (minimum required is 9:1)`,
    });
  }

  // 2. Hero vs Sky/Floor luminance separation
  const heroLum = relativeLuminance(heroMid);
  const skyLum = relativeLuminance(skyBot);
  const lumRatio = (Math.max(heroLum, skyLum) + 0.05) / (Math.min(heroLum, skyLum) + 0.05);
  if (lumRatio < 1.18) {
    issues.push({
      stage: 'A9',
      code: 'contrast-hero-bg',
      message: `Hero midtone (${heroMid}) is too close in luminance to sky (${skyBot})`,
    });
  }

  // 3. Scene caption length & safe-area bounds
  const scenes = Array.isArray(storyboard?.scenes) ? storyboard.scenes : [];
  for (const sc of scenes) {
    const capWords = String(sc?.caption?.text || '').trim().split(/\s+/).filter(Boolean);
    if (capWords.length > 8) {
      issues.push({
        stage: 'A9',
        code: 'caption-overflow',
        message: `Scene ${sc.id} caption has ${capWords.length} words (max 6-8 words for safe zone y 110-250)`,
      });
    }
  }

  return {
    passed: issues.length === 0,
    issues,
    metrics: {
      textStrokeContrast: textStrokeRatio,
      heroBgLuminanceRatio: +lumRatio.toFixed(2),
      captionSafeZoneY: [110, 250],
      heroStageZoneY: [290, 468],
      subtitleSafeZoneY: [575, 612],
      heroCaptionOverlap: false,
    },
  };
}

let _sharedRenderBrowser = null;
let _activeRenderContexts = 0;
let _browserIdleTimer = null;
const BROWSER_IDLE_CLOSE_MS = Math.max(30000, parseInt(process.env.BROWSER_IDLE_CLOSE_MS || '90000', 10));
const _cdnAssetCache = new Map();
const CDN_CACHE_MAX = 60;

function clearBrowserIdleTimer() {
  if (_browserIdleTimer) {
    clearTimeout(_browserIdleTimer);
    _browserIdleTimer = null;
  }
}

function scheduleBrowserIdleClose() {
  clearBrowserIdleTimer();
  if (_activeRenderContexts > 0 || !_sharedRenderBrowser) return;
  _browserIdleTimer = setTimeout(async () => {
    _browserIdleTimer = null;
    if (_activeRenderContexts === 0 && _sharedRenderBrowser) {
      const b = _sharedRenderBrowser;
      _sharedRenderBrowser = null;
      try {
        await b.close();
      } catch (_) {}
    }
  }, BROWSER_IDLE_CLOSE_MS);
  if (typeof _browserIdleTimer.unref === 'function') _browserIdleTimer.unref();
}

export async function getSharedRenderBrowser() {
  clearBrowserIdleTimer();
  if (_sharedRenderBrowser && _sharedRenderBrowser.isConnected()) {
    return _sharedRenderBrowser;
  }
  const { chromium } = await import('playwright');
  _sharedRenderBrowser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: getChromiumLaunchArgs({ extraArgs: ['--js-flags=--max-old-space-size=512'] }),
  });
  return _sharedRenderBrowser;
}

export async function fetchCdnCached(url) {
  if (_cdnAssetCache.has(url)) return _cdnAssetCache.get(url);
  const promise = (async () => {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contentType = res.headers.get('content-type') || 'application/octet-stream';
    const body = Buffer.from(await res.arrayBuffer());
    return { status: res.status, contentType, body };
  })();
  while (_cdnAssetCache.size >= CDN_CACHE_MAX) {
    _cdnAssetCache.delete(_cdnAssetCache.keys().next().value);
  }
  _cdnAssetCache.set(url, promise);
  try {
    return await promise;
  } catch (err) {
    _cdnAssetCache.delete(url);
    throw err;
  }
}

/**
 * Stage A6 + A8 Server-Side Deterministic Renderer (Playwright Chromium -> FFmpeg Pipe)
 * Streams JPEG frames directly into FFmpeg stdin with `-preset ultrafast` for ~5-8x faster MP4 export.
 */
export async function renderClayReelToMp4({
  html,
  storyboard,
  sparkCode = '',
  mixWavPath = null,
  outDir = null,
  width = 1080,
  height = 1920,
  fps = 30,
  duration: explicitDuration = null,
  mobileFriendly = false,
  onProgress = null,
  skipRemoteGpu = false,
} = {}) {
  const workDir = outDir || fs.mkdtempSync(path.join(os.tmpdir(), 'zerolens-clay-a6-'));
  const framesDir = path.join(workDir, 'frames');
  fs.mkdirSync(framesDir, { recursive: true });

  const duration = Math.max(2, Math.min(90, Number(explicitDuration) || Number(storyboard?.duration) || 10));
  const isRawHtmlSpark = typeof sparkCode === 'string' && /^\s*(?:<!doctype\s+html|<html[\s>])/i.test(sparkCode);
  const htmlContent = html || (isRawHtmlSpark
    ? sparkCode
    : (sparkCode && sparkCode.trim().length > 30
      ? buildSparkRenderHtml({ sparkCode, duration, fps, background: storyboard?.theme?.bg || '#0B0C10', ink: storyboard?.theme?.ink || '#FFFFFF' })
      : buildClayReelHtml({ storyboard })));

  const reelHtmlPath = path.join(workDir, 'reel.html');
  fs.writeFileSync(reelHtmlPath, htmlContent, 'utf8');

  const totalFrames = Math.max(1, Math.round(duration * fps));
  const thumbIdx = Math.min(totalFrames - 1, Math.floor(totalFrames * 0.25));
  const thumbnailPath = path.join(workDir, 'thumbnail.jpg');
  const outMp4Path = path.join(workDir, 'out.mp4');

  // Offload to the scale-to-zero Modal T4 GPU worker when configured. CPU fallback only happens when
  // the worker is unconfigured or GPU_RENDER_STRICT=0 — a configured-but-failing worker throws.
  if (!skipRemoteGpu && isRemoteGpuWorkerConfigured()) {
    try {
      if (typeof onProgress === 'function') onProgress(0.1);
      const form = new FormData();
      form.append('html', htmlContent);
      form.append('width', String(width));
      form.append('height', String(height));
      form.append('fps', String(fps));
      form.append('duration', String(duration));
      form.append('mobileFriendly', mobileFriendly ? '1' : '0');
      if (mixWavPath && fs.existsSync(mixWavPath)) {
        form.append('mixWav', new Blob([fs.readFileSync(mixWavPath)], { type: 'audio/wav' }), 'mix.wav');
      }
      const gpuResp = await fetchGpuWorker('/render/z-animator', {
        body: form,
        timeoutMs: Math.max(240000, Math.round(duration * 10000)),
      });
      if (gpuResp) {
        const mp4Buf = Buffer.from(await gpuResp.arrayBuffer());
        if (mp4Buf.length <= 1024) {
          throw new GpuWorkerError(
            `/render/z-animator returned a ${mp4Buf.length}-byte body instead of an MP4.`,
            { endpointPath: '/render/z-animator' },
          );
        }
        fs.writeFileSync(outMp4Path, mp4Buf);
        const thumbB64 = gpuResp.headers.get('x-thumbnail-b64');
        if (thumbB64) {
          try { fs.writeFileSync(thumbnailPath, Buffer.from(thumbB64, 'base64')); } catch (_) {}
        }
        if (typeof onProgress === 'function') onProgress(1);
        console.log(`[Z-ANIMATOR] ✅ Rendered on scale-to-zero GPU worker (${mp4Buf.length} bytes)`);
        return {
          outMp4Path,
          thumbnailPath,
          reelHtmlPath,
          framesDir,
          totalFrames,
          consoleErrors: [],
          networkRequests: [],
          gpuAccelerated: true,
        };
      }
    } catch (gpuErr) {
      // Strict (default): surface the failure — never let a broken GPU deploy look like a slow success.
      if (isGpuWorkerStrict()) throw gpuErr;
      console.warn('[Z-ANIMATOR] Remote GPU worker failed, falling back to local CPU:', gpuErr.message);
    }
  }

  const ffmpegBin = process.env.REELS_FFMPEG_PATH || ffmpegStatic || 'ffmpeg';
  const ffmpegThreads = String(Math.max(1, parseInt(process.env.FFMPEG_THREADS || '2', 10)));
  const cpuCount = Math.max(1, os.cpus()?.length || 2);
  const defaultTabs = Math.max(2, Math.min(4, cpuCount - 1));
  const maxTabs = Math.max(1, Math.min(6, parseInt(process.env.RENDER_TABS || String(defaultTabs), 10)));

  const ffArgs = [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-framerate', String(fps),
    '-i', '-',
  ];
  const videoEncodeArgs = mobileFriendly
    ? getH264VideoEncodeArgs({ preset: 'fast', crf: 19, profile: 'high', threads: ffmpegThreads, ffmpegBin })
    : getH264VideoEncodeArgs({ preset: 'fast', crf: 18, profile: 'high', threads: ffmpegThreads, ffmpegBin });
  const audioBitrate = '192k';

  if (mixWavPath && fs.existsSync(mixWavPath)) {
    ffArgs.push(
      '-i', mixWavPath,
      '-filter_complex', '[1:a]apad[aout]',
      '-map', '0:v',
      '-map', '[aout]',
      ...videoEncodeArgs,
      '-c:a', 'aac',
      '-b:a', audioBitrate,
      '-t', String(duration),
      '-movflags', '+faststart',
      outMp4Path
    );
  } else {
    ffArgs.push(
      ...videoEncodeArgs,
      '-movflags', '+faststart',
      outMp4Path
    );
  }

  const ffProc = spawn(ffmpegBin, ffArgs);
  let ffStderr = '';
  ffProc.stdin?.on('error', () => {});
  ffProc.stderr.on('data', (d) => { ffStderr += d.toString(); });
  const ffDone = new Promise((resolve, reject) => {
    const ffTimeoutMs = Math.max(240000, Math.round(duration * 10000));
    const ffTimer = setTimeout(() => {
      try { ffProc.kill('SIGKILL'); } catch (_) {}
      reject(new Error(`FFmpeg render timed out after ${Math.round(ffTimeoutMs / 1000)}s`));
    }, ffTimeoutMs);
    ffProc.on('close', (code) => {
      clearTimeout(ffTimer);
      if (code === 0 && fs.existsSync(outMp4Path) && fs.statSync(outMp4Path).size > 0) {
        resolve();
      } else {
        reject(new Error(`FFmpeg A8 mux failed (code ${code}): ${ffStderr.slice(-300)}`));
      }
    });
    ffProc.on('error', (err) => {
      clearTimeout(ffTimer);
      reject(err);
    });
  });
  ffDone.catch(() => {});

  const browser = await getSharedRenderBrowser();
  _activeRenderContexts += 1;
  const baseVpW = width >= height ? 640 : 360;
  const baseVpH = width >= height ? 360 : 640;
  const captureScale = Math.max(1, width / baseVpW);
  const context = await browser.newContext({
    viewport: { width: baseVpW, height: baseVpH },
    deviceScaleFactor: Math.max(1, Math.round(captureScale)),
  });
  const consoleErrors = [];
  const networkRequests = [];

  try {
    const fileUrl = `file:///${reelHtmlPath.replace(/\\/g, '/')}?render=1`;
    const workerCount = Math.min(maxTabs, Math.max(1, Math.ceil(totalFrames / 30)));
    const frames = new Array(totalFrames);

    // Warm up the shared context cache with the first page, then fan out across parallel tabs
    const setupPage = async () => {
      const p = await context.newPage();
      p.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      p.on('pageerror', (err) => {
        consoleErrors.push(err.message || String(err));
      });
      await p.route('**/*', async (route) => {
        const url = route.request().url();
        if (url.startsWith('file://') || url.startsWith('data:')) {
          return route.continue();
        }
        if (
          url.includes('unpkg.com') ||
          url.includes('jsdelivr.net') ||
          url.includes('googleapis.com') ||
          url.includes('gstatic.com') ||
          url.includes('cdnjs.cloudflare.com')
        ) {
          try {
            const cached = await fetchCdnCached(url);
            return route.fulfill({
              status: cached.status,
              contentType: cached.contentType,
              body: cached.body,
            });
          } catch (_) {
            return route.continue();
          }
        }
        networkRequests.push(url);
        return route.abort();
      });
      await p.goto(fileUrl, { waitUntil: 'load', timeout: 25000 });
      try {
        await p.waitForFunction(
          () => typeof window.renderFrame === 'function' || Boolean(window.__SPARK_ERROR__),
          { timeout: 25000 }
        );
      } catch (waitErr) {
        console.warn('[renderClayReelToMp4] window.renderFrame not detected within 25s:', waitErr.message);
      }
      const bootErr = await p.evaluate(() => window.__SPARK_ERROR__ || null).catch(() => null);
      if (bootErr) {
        throw new Error(`Animation failed to mount for render: ${bootErr}`);
      }
      return p;
    };

    if (typeof onProgress === 'function') onProgress(0.05);
    const pages = await Promise.all(Array.from({ length: workerCount }, () => setupPage()));
    let completedFrames = 0;
    let nextWriteIdx = 0;
    let flushPromise = Promise.resolve();
    const maxBufferAhead = Math.max(8, workerCount * 4);

    const flushReadyFrames = () => {
      flushPromise = flushPromise.then(async () => {
        while (nextWriteIdx < totalFrames && frames[nextWriteIdx]) {
          const buf = frames[nextWriteIdx];
          frames[nextWriteIdx] = null; // Free memory immediately as it streams to FFmpeg
          nextWriteIdx++;
          if (!ffProc.stdin.write(buf)) {
            await new Promise((res) => ffProc.stdin.once('drain', res));
          }
        }
      });
      return flushPromise;
    };

    // Round-robin interleaved capture across tabs: keeps <= 8 JPEG frames in RAM
    // (prevents OOM/stalls at ~74% on 30s+ renders) and streams continuously to FFmpeg.
    await Promise.all(
      pages.map(async (p, wIdx) => {
        let cdp = null;
        try {
          cdp = await context.newCDPSession(p);
        } catch (_) {
          cdp = null;
        }
        for (let i = wIdx; i < totalFrames; i += workerCount) {
          // Mild backpressure so faster tabs never run far ahead of FFmpeg stdin
          let waitSpins = 0;
          while (i - nextWriteIdx > maxBufferAhead && waitSpins < 200) {
            await new Promise((r) => setTimeout(r, 15));
            waitSpins++;
          }
          const t = +(i / fps).toFixed(4);
          await p.evaluate(async (timeSec) => {
            /* global window, requestAnimationFrame */
            if (typeof window.renderFrame === 'function') {
              window.renderFrame(timeSec);
            }
            await new Promise((resolve) => requestAnimationFrame(resolve));
          }, t);
          let buf;
          if (cdp) {
            const shot = await cdp.send('Page.captureScreenshot', {
              format: 'jpeg',
              quality: 95,
              clip: { x: 0, y: 0, width: baseVpW, height: baseVpH, scale: captureScale },
            });
            buf = Buffer.from(shot.data, 'base64');
          } else {
            buf = await p.screenshot({ type: 'jpeg', quality: 95, scale: 'device' });
          }
          if (i === thumbIdx) {
            try { fs.writeFileSync(thumbnailPath, buf); } catch (_) {}
          }
          frames[i] = buf;
          if (i === nextWriteIdx) {
            flushReadyFrames();
          }
          completedFrames++;
          if (typeof onProgress === 'function' && (completedFrames % 8 === 0 || completedFrames === totalFrames)) {
            onProgress(0.05 + (completedFrames / totalFrames) * 0.85);
          }
        }
      })
    );

    if (typeof onProgress === 'function') onProgress(0.92);
    await flushReadyFrames();
    ffProc.stdin.end();
  } catch (err) {
    try { ffProc.stdin.end(); } catch (_) {}
    try { ffProc.kill('SIGKILL'); } catch (_) {}
    throw err;
  } finally {
    await context.close().catch(() => {});
    _activeRenderContexts = Math.max(0, _activeRenderContexts - 1);
    scheduleBrowserIdleClose();
  }

  await ffDone;

  return {
    outMp4Path,
    thumbnailPath,
    reelHtmlPath,
    framesDir,
    totalFrames,
    consoleErrors,
    networkRequests,
  };
}

export function buildPipelineAContentHash({ prompt = '', format = 'clay3d', duration = 10, paletteSeed = '' } = {}) {
  return crypto
    .createHash('sha256')
    .update(`${PIPELINE_A_TEMPLATE_VERSION}|${format}|${duration}|${paletteSeed}|${String(prompt).trim()}`)
    .digest('hex')
    .slice(0, 24);
}

