// ─────────────────────────────────────────────────────────────────────────────
// TEMPLATE HOUSE ROUTER — Auto-generated 6s template demo catalog, storage & routes.
//
// Lets users SEE each template's visual style as an auto-looping 6-second video
// or live animated preview instead of guessing from text names alone.
// Stored demos live in workspace/template-demos/<id>.mp4 (+ optional R2 persistence).
// ─────────────────────────────────────────────────────────────────────────────
import express from 'express';
import fs from 'fs';
import path from 'path';
import { PIPELINE_A_TEMPLATES } from '../spark/templateDefinitions.js';
import { buildPipelineATemplateCode } from '../spark/templateFallback.js';
import { renderClayReelToMp4 } from '../../clayPipelineRenderer.js';
import { editsRenderQueue } from '../../../lib/editsQueue.js';
import { streamFileWithRange } from './renderExportRouter.js';
import { getRegisteredTemplateManifests } from '../templates/templateManifests.js';
import { buildMotion3dFallbackCode } from '../templates/motion3d/motion3dGenerator.js';

const DEMO_STORAGE_DIR = path.join(process.cwd(), 'workspace', 'template-demos');
const PUBLIC_DEMO_DIR = path.join(process.cwd(), 'public', 'media', 'template-demos');
const SAVED_DEMOS_DIR = path.join(process.cwd(), 'server', 'routes', 'edits', 'templates', 'motion3d', 'demos');
const R2_MANIFEST_PATH = path.join(DEMO_STORAGE_DIR, 'r2-manifest.json');
const inFlightDemoRenders = new Map();

function sanitizeDemoId(id) {
  return String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

function readR2Manifest() {
  try {
    if (fs.existsSync(R2_MANIFEST_PATH)) {
      return JSON.parse(fs.readFileSync(R2_MANIFEST_PATH, 'utf-8')) || {};
    }
  } catch (_) {}
  return {};
}

function writeR2ManifestEntry(id, r2Url) {
  if (!r2Url) return;
  try {
    fs.mkdirSync(DEMO_STORAGE_DIR, { recursive: true });
    const manifest = readR2Manifest();
    manifest[sanitizeDemoId(id)] = { url: r2Url, updatedAt: new Date().toISOString() };
    fs.writeFileSync(R2_MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf-8');
  } catch (_) {}
}

const TRENDING_PATH = path.join(DEMO_STORAGE_DIR, 'trending.json');
const TRENDING_R2_KEY = 'template-demos/trending.json';

// Curated Template House catalog (all 3D Motion, 3D Mascot, and unused templates hidden for everyone).
// All 11 curated templates are included in Trending by default.
const CURATED_TEMPLATE_ORDER = [
  'storyBeatReel',
  'toon3d',
  'stickman',
  'clay3d',
  'textMessage',
  'minimal',
  'mapStory',
  'paperCard',
  'vox',
  'appleKeynote',
  'kineticType',
];
const CURATED_TEMPLATE_IDS = new Set(CURATED_TEMPLATE_ORDER);
const DEFAULT_TRENDING_IDS = [...CURATED_TEMPLATE_ORDER];

function readLocalTrendingRecord() {
  try {
    if (fs.existsSync(TRENDING_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(TRENDING_PATH, 'utf-8'));
      if (Array.isArray(parsed?.ids)) {
        return {
          ids: new Set(parsed.ids.map(sanitizeDemoId).filter((id) => CURATED_TEMPLATE_IDS.has(id))),
          updatedAt: parsed.updatedAt || null,
        };
      }
    }
  } catch (_) {}
  return { ids: new Set(DEFAULT_TRENDING_IDS), updatedAt: null };
}

function writeLocalTrendingRecord(set, updatedAt = new Date().toISOString()) {
  const payload = { ids: Array.from(set).map(sanitizeDemoId).filter(Boolean), updatedAt };
  fs.mkdirSync(DEMO_STORAGE_DIR, { recursive: true });
  fs.writeFileSync(TRENDING_PATH, JSON.stringify(payload, null, 2), 'utf-8');
  return payload;
}

function loadSavedTemplateDemo(id) {
  const safeId = sanitizeDemoId(id);
  const candidates = [
    path.join(SAVED_DEMOS_DIR, `${safeId}.json`),
    path.join(DEMO_STORAGE_DIR, `${safeId}.json`),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf-8'));
        if (parsed && typeof parsed.code === 'string' && parsed.code.trim().length > 50) {
          return parsed;
        }
      }
    } catch (_) {}
  }
  return null;
}

export const TEMPLATE_HOUSE_CATALOG = [
  {
    id: 'universalExplainer',
    targetFormat: 'universalExplainer',
    label: 'Universal Explainer',
    shortLabel: 'Explainer',
    category: 'Editorial & Minimal',
    tagline: 'Prompt-adaptive 15s–90s explainer cards: 3-step overview grid, live typewriter search, tilted 3D grid map, rolling counters & stamp slams.',
    swatch: 'linear-gradient(135deg, #241E1A 0%, #E8501A 52%, #F8F6F2 100%)',
    accent: '#E8501A',
    demoDurationSec: 6,
    samplePrompt: '6-second Universal Explainer breakdown: 3 steps to make high-retention D2C & checklist reels',
    sampleBeats: [
      { id: 1, start: 0, end: 2.0, headline: 'THE 3-STEP SYSTEM', script: 'Clear visual frameworks turn complex ideas into instant action.' },
      { id: 2, start: 2.0, end: 4.2, headline: 'VERIFY EVERY CHECK', script: 'Live typewriter checks, tilted grid maps & stamp slam reveals.' },
      { id: 3, start: 4.2, end: 6.0, headline: '+84% RETENTION LIFT', script: 'Rolling proof counters built for 15s hooks to 90s deep guides.' },
    ],
  },
  {
    id: 'logo3d',
    targetFormat: 'logo3d',
    label: '3D Logo Reveal',
    shortLabel: 'Logo 3D',
    category: '3D Motion',
    tagline: 'Beveled brushed-gold & obsidian 3D brand medallion with studio HDRI reflections, orbiting halo rings & gold dust.',
    swatch: 'linear-gradient(135deg, #09080A 0%, #D4AF37 55%, #FEF08A 100%)',
    accent: '#D4AF37',
    demoDurationSec: 6,
    samplePrompt: '6-second 3D gold metallic brand logo reveal for ZeroLens Studio',
    sampleBeats: [
      { id: 1, start: 0, end: 2.0, headline: 'ZEROLENS STUDIO', script: 'Forged in brushed gold and obsidian light.' },
      { id: 2, start: 2.0, end: 4.2, headline: 'CINEMA IDENTITY', script: '360-degree studio reflections on every bevel.' },
      { id: 3, start: 4.2, end: 6.0, headline: 'CREATE WITHOUT LIMITS', script: 'Signature 3D brand reveal ready in seconds.' },
    ],
  },
  {
    id: 'gourmetDish',
    targetFormat: 'gourmetDish',
    label: '3D Dish & Cafe',
    shortLabel: '3D Dish',
    category: '3D Motion',
    tagline: 'Spinning 3D ceramic bowl on walnut turntable with gourmet plated dish, rising steam, spice embers & price stamp.',
    swatch: 'linear-gradient(135deg, #120906 0%, #EA580C 52%, #F59E0B 100%)',
    accent: '#F59E0B',
    demoDurationSec: 6,
    samplePrompt: '6-second 3D restaurant promo for Royal Saffron Biryani ₹349 served piping hot',
    sampleBeats: [
      { id: 1, start: 0, end: 2.0, headline: 'ROYAL SAFFRON BIRYANI', script: 'Slow-cooked aromatic spices served piping hot.' },
      { id: 2, start: 2.0, end: 4.2, headline: 'CHEF SIGNATURE BOWL', script: 'Layered saffron grain, roasted garnish & fresh mint.' },
      { id: 3, start: 4.2, end: 6.0, headline: 'ORDER FRESH · ₹349', script: 'Delivered hot to your doorstep in minutes.' },
    ],
  },
  {
    id: 'mascot3d',
    targetFormat: 'mascot3d',
    label: '3D Character Mascot',
    shortLabel: 'Mascot 3D',
    category: 'Character & Story',
    tagline: 'Articulated 3D vinyl/clay chibi character on studio podium with blinking eyes, waving arms & orbiting 3D props.',
    swatch: 'linear-gradient(135deg, #1E1B4B 0%, #38BDF8 52%, #F43F5E 100%)',
    accent: '#38BDF8',
    demoDurationSec: 6,
    samplePrompt: '6-second cute 3D character mascot welcoming creators and celebrating milestones',
    sampleBeats: [
      { id: 1, start: 0, end: 2.0, headline: 'SAY HELLO IN 3D!', script: 'Meet your friendly 3D mascot ready to host every reel.' },
      { id: 2, start: 2.0, end: 4.2, headline: 'REACT TO EVERY BEAT', script: 'Blinking eyes, waving arms & orbiting 3D props.' },
      { id: 3, start: 4.2, end: 6.0, headline: 'LEVEL UP YOUR BRAND', script: 'Turn any script into a playful 3D character story.' },
    ],
  },
  {
    id: 'deviceMockup3d',
    targetFormat: 'deviceMockup3d',
    label: '3D App Mockup',
    shortLabel: 'App 3D',
    category: '3D Motion',
    tagline: 'Beveled brushed-titanium 3D smartphone with Dynamic Island, live animated UI screen & studio rim reflections.',
    swatch: 'linear-gradient(135deg, #060913 0%, #38BDF8 52%, #818CF8 100%)',
    accent: '#38BDF8',
    demoDurationSec: 6,
    samplePrompt: '6-second 3D titanium smartphone app launch showcasing a live AI creator dashboard',
    sampleBeats: [
      { id: 1, start: 0, end: 2.0, headline: 'SHIP YOUR APP IN 3D', script: 'Beveled titanium hardware framing live interactive screens.' },
      { id: 2, start: 2.0, end: 4.2, headline: 'REAL-TIME ANALYTICS', script: 'Animated charts and metrics glide across glossy glass.' },
      { id: 3, start: 4.2, end: 6.0, headline: 'DOWNLOAD TODAY', script: 'Launch your mobile product with studio-grade 3D polish.' },
    ],
  },
  {
    id: 'appleKeynote',
    targetFormat: 'appleKeynote',
    label: 'Apple Keynote',
    shortLabel: 'Apple',
    category: 'Editorial & Minimal',
    tagline: 'Cupertino OLED obsidian stage, glowing titanium silicon chip die, glass sheen & staggered bento spec grid.',
    swatch: 'linear-gradient(135deg, #000000 0%, #2997FF 52%, #A855F7 100%)',
    accent: '#2997FF',
    demoDurationSec: 6,
    samplePrompt: '6-second Apple Keynote style launch for a next-gen AI Neural Chip with 3.2x speed and 18h battery',
    sampleBeats: [
      { id: 1, start: 0, end: 2.0, headline: 'BUILT FOR INTELLIGENCE', script: '2nm titanium silicon engineered from the ground up.' },
      { id: 2, start: 2.0, end: 4.2, headline: '3.2X FASTER NEURAL CORE', script: 'All-day 18-hour battery with a 120Hz Pro Display.' },
      { id: 3, start: 4.2, end: 6.0, headline: 'THE FUTURE IS HERE.', script: 'Precision hardware meets effortless intelligence.' },
    ],
  },
  {
    id: 'vox',
    targetFormat: 'vox',
    label: 'Vox Documentary (Bengaluru 6s)',
    shortLabel: 'Vox',
    category: 'Editorial & Minimal',
    tagline: 'Archival newsprint, animated Vox yellow highlighter sweeps, annotated Bengaluru map, elbow callouts & live data charts.',
    swatch: 'linear-gradient(135deg, #F4EFE4 0%, #FFE600 52%, #181816 100%)',
    accent: '#FFE600',
    demoDurationSec: 6,
    samplePrompt: "6-second Vox-style documentary explainer on how Bengaluru became India's Silicon Valley",
    sampleBeats: [
      { id: 1, start: 0, end: 2.0, headline: 'BENGALURU TECH CORRIDOR', script: 'How Koramangala, Whitefield & Electronic City built a tech capital.' },
      { id: 2, start: 2.0, end: 4.2, headline: '14,000+ ACTIVE STARTUPS', script: 'Exports surged from $1B in 1995 to $85B+ — over 40% of India IT exports.' },
      { id: 3, start: 4.2, end: 6.0, headline: 'GARDEN CITY TO GLOBAL ENGINE', script: 'Engineering talent and bold founders turned Bengaluru into India Silicon Valley.' },
    ],
  },
  {
    id: 'kurzgesagt',
    targetFormat: 'kurzgesagt',
    label: 'Kurzgesagt Science',
    shortLabel: 'Science',
    category: 'Character & Story',
    tagline: 'Vibrant flat-vector cosmic skies, orbiting planetary systems, crescent-shaded spheres & science explainers.',
    swatch: 'linear-gradient(135deg, #0B1026 0%, #00E5FF 50%, #FFD166 100%)',
    accent: '#FFD166',
    demoDurationSec: 6,
    samplePrompt: '6-second Kurzgesagt-style cosmic science explainer on how stars forge the atoms inside us',
    sampleBeats: [
      { id: 1, start: 0, end: 2.0, headline: 'THE COSMIC ENGINE', script: 'Deep in space, giant stars fuse hydrogen into heavy elements.' },
      { id: 2, start: 2.0, end: 4.2, headline: 'YOU ARE STARDUST', script: 'Every atom of carbon and oxygen in your body was forged in a star.' },
      { id: 3, start: 4.2, end: 6.0, headline: 'SUPERNOVA REBIRTH', script: 'When stars explode, they seed the universe with new worlds.' },
    ],
  },
  {
    id: 'chalkboard',
    targetFormat: 'chalkboard',
    label: 'Chalkboard Math',
    shortLabel: 'Chalkboard',
    category: 'Editorial & Minimal',
    tagline: '3Blue1Brown slate blackboard, animated chalk axes & curves, moving tangent vectors & boxed theorems.',
    swatch: 'linear-gradient(135deg, #10151C 0%, #58C4DD 55%, #F7D046 100%)',
    accent: '#58C4DD',
    demoDurationSec: 6,
    samplePrompt: '6-second 3Blue1Brown chalkboard explainer on how gradient descent finds the minimum of a curve',
    sampleBeats: [
      { id: 1, start: 0, end: 2.0, headline: 'THE LOSS CURVE', script: 'Every machine learning model starts high on an error landscape.' },
      { id: 2, start: 2.0, end: 4.2, headline: 'FOLLOW THE SLOPE', script: 'Compute the tangent derivative and step downhill toward zero.' },
      { id: 3, start: 4.2, end: 6.0, headline: 'EXACT CONVERGENCE', script: 'Small repeated gradient steps lock straight onto the global minimum.' },
    ],
  },
  {
    id: 'newsroom',
    targetFormat: 'newsroom',
    label: 'Newsroom Print',
    shortLabel: 'Newsroom',
    category: 'Editorial & Minimal',
    tagline: 'Clean off-white newspaper broadsheet, deep red masthead & highlighter pans, serif title cards, linked key facts & source card.',
    swatch: 'linear-gradient(135deg, #F7F4EB 0%, #FFFDF9 52%, #B91C1C 100%)',
    accent: '#B91C1C',
    demoDurationSec: 15,
    samplePrompt: "30-second clean newsroom explainer of People's Daily (19 November 2026) APEC CEO Summit Shenzhen Initiative",
    sampleBeats: [
      { id: 1, start: 0, end: 2.0, headline: '人民日报 · 19 NOV 2026', script: 'Print edition page 07 opens with masthead and date.' },
      { id: 2, start: 2.0, end: 4.0, headline: '二〇二六年亚太经合组织工商领导人峰会深圳倡议', script: 'Slow pan across newsprint columns highlights the headline.' },
      { id: 3, start: 4.0, end: 6.0, headline: '2026 APEC CEO SUMMIT SHENZHEN INITIATIVE', script: 'Translated headline presented as a clean serif title card.' },
      { id: 4, start: 6.0, end: 8.0, headline: 'CENTRAL POINT', script: 'Asia-Pacific business leaders call to turn the Asia-Pacific community vision into concrete action.' },
      { id: 5, start: 8.0, end: 10.0, headline: '17–18 NOVEMBER · SHENZHEN', script: 'Business leaders gathered in Shenzhen under the theme Shared Prosperity, Win-Win Future.' },
      { id: 6, start: 10.0, end: 12.0, headline: 'FOUR PRIORITY PILLARS', script: 'Openness, innovation-driven AI growth, 2015–2025 connectivity upgrade, and win-win cooperation.' },
      { id: 7, start: 12.0, end: 13.6, headline: 'BAY AREA SUPER CONNECTOR', script: 'Shenzhen links regional rules, trade, digital payments, and green supply chains.' },
      { id: 8, start: 13.6, end: 15.0, headline: "Source: People's Daily", script: "Source: People's Daily, 19 November 2026" },
    ],
  },
  {
    id: 'storyBeatReel',
    targetFormat: 'storyBeatReel',
    label: 'Image Story',
    shortLabel: 'Image Story',
    category: 'Character & Story',
    tagline: 'Fast beat-synced illustrated story powered by Nano Banana Lite — works with your script or uploaded audio.',
    swatch: 'linear-gradient(135deg, #090A0F 0%, #FACC15 55%, #EA580C 100%)',
    accent: '#FACC15',
    demoDurationSec: 15,
    samplePrompt: 'A tiny lion cub proving courage to the savanna before finding his true crown',
    sampleBeats: [
      { id: 1, start: 0, end: 3.5, headline: 'A TINY CUB', script: 'A tiny cub stepped onto the sunlit cliff edge.' },
      { id: 2, start: 3.5, end: 9.0, headline: 'EVERYONE DOUBTED HIM', script: 'They measured his size, never his courage.' },
      { id: 3, start: 9.0, end: 15.0, headline: 'THE TRUE CROWN', script: 'Courage turns the smallest voice into a roar.' },
    ],
  },
  {
    id: 'motion3d',
    targetFormat: 'motion3d',
    label: '3D Motion (Adaptive)',
    shortLabel: '3D Motion',
    category: '3D Motion',
    tagline: 'Prompt-adaptive Three.js 3D products, kinetic posters, medical luxury & SaaS spatial UI.',
    swatch: 'linear-gradient(135deg, #E4002B 0%, #FFB800 50%, #0C0A09 100%)',
    accent: '#FFB800',
    demoDurationSec: 6,
    samplePrompt: '5 sec video for KFC Bucket Fest promotion ₹399',
    sampleBeats: [
      { id: 1, start: 0, end: 1.5, headline: 'CRAVING THE CRUNCH?', script: 'Hot and crispy crunch in every bite.' },
      { id: 2, start: 1.5, end: 4.1, headline: 'HOT & CRISPY · 10 PC', script: 'Ten pieces packed in the iconic striped bucket.' },
      { id: 3, start: 4.1, end: 6.0, headline: 'ORDER NOW · ₹399', script: 'Order on the KFC App for ₹399.' },
    ],
  },
  {
    id: 'motion3d-product',
    targetFormat: 'motion3d',
    forceArchetype: 'PHYSICAL_3D_PRODUCT',
    forceDomainSubType: 'product_promo',
    label: '3D Product Promo',
    shortLabel: '3D Product',
    category: '3D Motion',
    tagline: 'Three.js 3D product hero with wrap-around label, anisotropic rim glare & particle bursts.',
    swatch: 'linear-gradient(135deg, #090A0F 0%, #CCFF00 55%, #00F0FF 100%)',
    accent: '#CCFF00',
    demoDurationSec: 6,
    samplePrompt: 'Gym Whey Protein Isolate Tub promo with electric volt lime rim lighting',
    sampleBeats: [
      { id: 1, start: 0, end: 1.5, headline: 'FUEL EVERY REP', script: 'Pure isolate fuel engineered for peak recovery.' },
      { id: 2, start: 1.5, end: 4.1, headline: '27G ISOLATE · ZERO SUGAR', script: 'Spinning 3D protein tub with volt energy burst.' },
      { id: 3, start: 4.1, end: 6.0, headline: 'APEX WHEY PRO', script: 'Shop Apex Whey Pro now.' },
    ],
  },
  {
    id: 'motion3d-poster',
    targetFormat: 'motion3d',
    forceArchetype: 'KINETIC_RETAIL_POSTER',
    forceDomainSubType: 'retail_offer',
    label: 'Kinetic Retail Poster',
    shortLabel: 'Poster',
    category: '3D Motion',
    tagline: 'High-contrast beat color inversions, diagonal speed stripes & rotated retail sticker stamps.',
    swatch: 'linear-gradient(135deg, #FF2A85 0%, #FFE600 55%, #0B0B10 100%)',
    accent: '#FF2A85',
    demoDurationSec: 6,
    samplePrompt: 'Flash Sale 50% OFF weekend drop promotional poster reel',
    sampleBeats: [
      { id: 1, start: 0, end: 1.5, headline: 'FLASH DROP LIVE', script: 'Weekend exclusive drop starts right now.' },
      { id: 2, start: 1.5, end: 4.1, headline: '50% OFF · LIMITED RUN', script: 'Bold high-contrast kinetic poster promo.' },
      { id: 3, start: 4.1, end: 6.0, headline: 'CLAIM OFFER NOW', script: 'Grab yours before the timer runs out.' },
    ],
  },
  {
    id: 'motion3d-medical',
    targetFormat: 'motion3d',
    forceArchetype: 'EDITORIAL_LUXURY',
    forceDomainSubType: 'medical_luxury',
    label: 'Medical & Luxury',
    shortLabel: 'Medical',
    category: '3D Motion',
    tagline: 'Clinical emerald & champagne gold PBR pedestals with slow caustic glare & serif typography.',
    swatch: 'linear-gradient(135deg, #0D9488 0%, #D4AF37 55%, #0B1316 100%)',
    accent: '#D4AF37',
    demoDurationSec: 6,
    samplePrompt: 'Derma Aura Skin & Hair Clinic clinical serum promo with champagne gold caustic lighting',
    sampleBeats: [
      { id: 1, start: 0, end: 1.5, headline: 'CLINICAL RADIANCE', script: 'Dermatologist-led skin and hair restoration.' },
      { id: 2, start: 1.5, end: 4.1, headline: 'DERMATOLOGIST PROTOCOL', script: 'Sculpted glass serum pedestal under gold caustic light.' },
      { id: 3, start: 4.1, end: 6.0, headline: 'BOOK CONSULTATION', script: 'Reserve your private clinic consultation.' },
    ],
  },
  {
    id: 'motion3d-saas',
    targetFormat: 'motion3d',
    forceArchetype: 'SAAS_SPATIAL_UI',
    forceDomainSubType: 'saas_ui',
    label: 'SaaS Spatial UI',
    shortLabel: 'SaaS UI',
    category: '3D Motion',
    tagline: 'gl3d.js WebGL2 3D supersampled UI panels with glass sheen sweep & continuous orbit camera.',
    swatch: 'linear-gradient(135deg, #07080C 0%, #38BDF8 55%, #818CF8 100%)',
    accent: '#38BDF8',
    demoDurationSec: 6,
    samplePrompt: 'ZeroLens AI SaaS dashboard launch video with 3D spatial UI panels',
    sampleBeats: [
      { id: 1, start: 0, end: 1.5, headline: 'SHIP 10X FASTER', script: 'Your creative workflow in spatial 3D.' },
      { id: 2, start: 1.5, end: 4.1, headline: 'REAL-TIME WORKSPACE', script: 'Live telemetry dashboards orbiting with glass sheen.' },
      { id: 3, start: 4.1, end: 6.0, headline: 'START FREE TRIAL', script: 'Launch your workspace in seconds.' },
    ],
  },
  {
    id: 'motion3d-edu',
    targetFormat: 'motion3d',
    forceArchetype: 'PHYSICAL_3D_PRODUCT',
    forceDomainSubType: 'educational',
    label: 'Educational 3D',
    shortLabel: 'Edu 3D',
    category: '3D Motion',
    tagline: '3D orbital knowledge prism, step-by-step concept rings & crisp educational motion breakdowns.',
    swatch: 'linear-gradient(135deg, #0F172A 0%, #2563EB 55%, #F59E0B 100%)',
    accent: '#2563EB',
    demoDurationSec: 6,
    samplePrompt: 'Educational 3D explainer on how orbital physics and gravity work in 3 steps',
    sampleBeats: [
      { id: 1, start: 0, end: 1.5, headline: 'MASTER THE CONCEPT', script: 'Break complex science into three clear visual steps.' },
      { id: 2, start: 1.5, end: 4.1, headline: 'VISUAL BREAKDOWN', script: '3D geometric prism and orbiting rings show the mechanics.' },
      { id: 3, start: 4.1, end: 6.0, headline: 'LEARN STEP BY STEP', script: 'Understand every layer at a glance.' },
    ],
  },
  {
    id: 'toon3d',
    label: 'Toon 3D Story',
    shortLabel: 'Toon 3D',
    category: 'Character & Story',
    tagline: 'Three.js cel-shaded 3D worlds with parallax ridges, orbiting cameras, biped/animal rigs & ink outlines.',
    swatch: 'linear-gradient(135deg, #FFF6E3 0%, #E8644A 52%, #1B1330 100%)',
    accent: '#E8644A',
    demoDurationSec: 15,
    samplePrompt: 'The Kite and the Monsoon — a kid and dog chase a red kite from golden hour through monsoon rain to dawn',
    sampleBeats: [
      { id: 1, start: 0, end: 3.5, headline: 'ONE EVENING KITE', script: 'Every evening, one kite.' },
      { id: 2, start: 3.5, end: 7, headline: 'EARLY MONSOON', script: 'Then the monsoon came early.' },
      { id: 3, start: 7, end: 11, headline: 'LET IT FLY', script: 'Some things you let fly.' },
      { id: 4, start: 11, end: 15, headline: 'RETURN AT DAWN', script: 'The wind always brings it back.' },
    ],
  },
  {
    id: 'stickman',
    label: 'Stickman DEMIC',
    shortLabel: 'Stickman',
    category: 'Character & Story',
    tagline: 'Minimalist black-and-red stick figures on warm parchment with split comparisons & rewind reveals.',
    swatch: 'linear-gradient(135deg, #E4DFD3 0%, #D93829 65%, #161614 100%)',
    accent: '#D93829',
    demoDurationSec: 6,
    samplePrompt: 'Perfectionist vs Action Taker — starting messy beats waiting for perfect',
    sampleBeats: [
      {
        id: 1,
        start: 0,
        end: 3.2,
        headline: 'PERFECTION vs ACTION',
        script: 'Waiting for perfect keeps you stuck at #1 while steady action stacks wins.',
        visualDesc: 'Split-screen stick figures racing beside a ticking clock on warm parchment',
        label: 'SCENE 01',
      },
      {
        id: 2,
        start: 3.2,
        end: 6,
        headline: 'ACTION MAKES MANY',
        script: 'Ship messy reps daily and watch small steps compound fast.',
        visualDesc: 'Right stick figure flips 17th pancake onto tall stack as moral types out',
        label: 'SCENE 02',
      },
    ],
  },
  {
    id: 'clay3d',
    label: 'Clay 3D',
    shortLabel: 'Clay 3D',
    category: 'Character & Story',
    tagline: 'Handmade plasticine stop-motion characters with studio rim lighting & squash-and-stretch bounce.',
    swatch: 'linear-gradient(135deg, #FBE8D3 0%, #F4A261 50%, #E76F51 100%)',
    accent: '#E76F51',
    demoDurationSec: 6,
    samplePrompt: 'A clay car driving along a sunny sandy beach with turquoise ocean waves and palm trees',
    sampleBeats: [
      {
        id: 1,
        start: 0,
        end: 3,
        headline: 'BEACH CRUISE',
        script: 'Cruising golden coastal sand dunes beside rolling turquoise ocean waves.',
        visualDesc: 'A sculpted clay car driving along a sandy beach with palm trees and ocean waves',
        heroKey: 'car_driver',
        world: 'ocean',
        props: ['sun', 'wave'],
      },
      {
        id: 2,
        start: 3,
        end: 6,
        headline: 'COASTAL SUNSET JUMP',
        script: 'Catching joyful ocean breeze over warm sunlit beach dunes.',
        visualDesc: 'Clay car hopping over a sandy beach dune beside palm trees and ocean waves',
        heroKey: 'car_driver',
        world: 'ocean',
        props: ['star', 'shell'],
      },
    ],
  },
  {
    id: 'procedural',
    label: 'Procedural World',
    shortLabel: 'Procedural',
    category: 'Generative',
    tagline: 'Full-bleed mathematical rocket launch from ignition pad through atmosphere into orbital space.',
    swatch: 'linear-gradient(135deg, #1E1B4B 0%, #F97316 55%, #00F0FF 100%)',
    accent: '#F97316',
    demoDurationSec: 6,
    samplePrompt: 'A rocket launching from the pad through stratosphere clouds into orbital space',
    sampleBeats: [
      {
        id: 1,
        start: 0,
        end: 2,
        headline: 'IGNITION LIFTOFF',
        script: 'Main engines ignite on the launchpad as billowing exhaust clouds fill the dusk sky.',
        visualDesc: 'Rocket lifting off launchpad with retracting gantry towers and volumetric smoke',
        world: 'space',
      },
      {
        id: 2,
        start: 2,
        end: 4,
        headline: 'STAGE SEPARATION',
        script: 'Side boosters detach cleanly as the core stage punches into the upper stratosphere.',
        visualDesc: 'Supersonic rocket stage separation with Mach shockwave cones',
        world: 'space',
      },
      {
        id: 3,
        start: 4,
        end: 6,
        headline: 'ORBIT ACHIEVED',
        script: 'Payload fairing opens above Earths glowing horizon as solar wings unfold.',
        visualDesc: 'Orbital satellite deploying solar arrays above curved blue Earth horizon',
        world: 'space',
      },
    ],
  },
  {
    id: 'storyReel2d',
    targetFormat: 'storyReel2d',
    label: 'Suspense Series 2D',
    shortLabel: 'Suspense 2D',
    category: 'Character & Story',
    tagline: 'Flat night-noir 2D suspense series: calm slow push-ins, top-down bed & evidence-table inserts, ticking countdown HUD & boxless karaoke captions.',
    swatch: 'linear-gradient(135deg, #070B1E 0%, #6F8FE0 50%, #D7263D 100%)',
    accent: '#D7263D',
    demoDurationSec: 8,
    samplePrompt: '8-second Suspense Series 2D preview: cold top-down midnight bedroom call, warm evidence table sealed bag, and close-face scare hit',
    sampleBeats: [
      {
        id: 1,
        start: 0,
        end: 2.88,
        headline: 'CALL CUT HO GAYA',
        script: 'Call cut ho gaya.',
        visualDesc: 'Cold bedroom night (#070B1E) top-down bed, Neha awake with empty dented pillow beside her, phone glow (#6F8FE0), year + countdown HUD',
      },
      {
        id: 2,
        start: 2.88,
        end: 5.52,
        headline: 'SEALED EVIDENCE',
        script: 'Phone thaili mein tha.',
        visualDesc: 'Hard cut to warm police wood table (#5A3A22) under flickering amber lamp (#E8A857), centered -4deg sealed evidence bag, hand entering smoothly from right',
      },
      {
        id: 3,
        start: 5.52,
        end: 8.0,
        headline: 'BAGAL MEIN KAUN',
        script: 'Meri bagal mein kaun?',
        visualDesc: 'Return to cold bedroom close face above y640, single nervous eye dart left + 4-frame scare hit pulse, countdown ticks down',
      },
    ],
  },
  {
    id: 'textMessage',
    targetFormat: 'textMessage',
    label: 'Text Message Story',
    shortLabel: 'Chat Story',
    category: 'Character & Story',
    tagline: 'Viral iMessage/WhatsApp chat story reels with animated bubbles, typing indicators, read receipts & dramatic twists.',
    swatch: 'linear-gradient(135deg, #07090F 0%, #2563EB 55%, #DC2626 100%)',
    accent: '#2563EB',
    demoDurationSec: 6,
    samplePrompt: '6-second suspense Text Message Story: late-night chat warning not to open the front door',
    sampleBeats: [
      { id: 1, start: 0, end: 2.2, headline: 'LATE NIGHT TEXT', script: 'Are you still awake? Yeah, why?' },
      { id: 2, start: 2.2, end: 4.2, headline: 'DONT OPEN IT', script: 'Dont open the front door.' },
      { id: 3, start: 4.2, end: 6.0, headline: 'CHECK CAMERA', script: 'Check your camera. NOW.' },
    ],
  },
  {
    id: 'dataChart',
    targetFormat: 'dataChart',
    label: 'Data & Chart Reel',
    shortLabel: 'Data Chart',
    category: 'Editorial & Minimal',
    tagline: 'Animated bar/line charts, rolling KPI counters & high-contrast infographic storytelling for finance, SaaS & stats.',
    swatch: 'linear-gradient(135deg, #090D16 0%, #38BDF8 55%, #22C55E 100%)',
    accent: '#38BDF8',
    demoDurationSec: 6,
    samplePrompt: '6-second Data & Chart Reel showcasing +312% quarterly revenue growth across Q1 to Q4',
    sampleBeats: [
      { id: 1, start: 0, end: 2.0, headline: '+312% GROWTH', script: 'Annual revenue velocity accelerates.' },
      { id: 2, start: 2.0, end: 4.2, headline: 'Q1 TO Q4 SURGE', script: 'From 28M in Q1 to 96M in Q4.' },
      { id: 3, start: 4.2, end: 6.0, headline: 'DATA THAT MOVES', script: 'Studio-grade animated charts at 60 FPS.' },
    ],
  },
  {
    id: 'mapStory',
    targetFormat: 'mapStory',
    label: 'Editorial Map Story',
    shortLabel: 'Map Story',
    category: 'Editorial & Minimal',
    tagline: 'Vox-style animated maps with dashed flight/trade routes, pulsing city pins, camera zoom-pans & distance counters.',
    swatch: 'linear-gradient(135deg, #DDE6E8 0%, #1F6E6C 55%, #D93829 100%)',
    accent: '#D93829',
    demoDurationSec: 6,
    samplePrompt: '6-second Editorial Map Story tracing an animated route from Mumbai to London across 7,195 km',
    sampleBeats: [
      { id: 1, start: 0, end: 2.2, headline: 'DEPART MUMBAI', script: 'Origin pin locks in as the route begins.' },
      { id: 2, start: 2.2, end: 4.4, headline: '7,195 KM ROUTE', script: 'Smooth camera tracking follows the route.' },
      { id: 3, start: 4.4, end: 6.0, headline: 'ARRIVE LONDON', script: 'Destination callout locks with precision.' },
    ],
  },
  {
    id: 'kineticType',
    targetFormat: 'kineticType',
    label: 'Kinetic Typography',
    shortLabel: 'Kinetic Type',
    category: 'High Impact',
    tagline: 'Editorial kinetic typography: baseline mask-up rises, per-character staggers, curved textPath ribbons & stroke draw-on reveals.',
    swatch: 'linear-gradient(135deg, #0A0B0F 0%, #FF5A36 52%, #F4F0E8 100%)',
    accent: '#FF5A36',
    demoDurationSec: 6,
    samplePrompt: '6-second Kinetic Typography reel: STOP SCROLLING. WORDS THAT MOVE. BUILT AT 60 FPS.',
    sampleBeats: [
      { id: 1, start: 0, end: 2.0, headline: 'STOP SCROLLING', script: 'Stop scrolling.' },
      { id: 2, start: 2.0, end: 4.0, headline: 'WORDS THAT MOVE', script: 'Words that move.' },
      { id: 3, start: 4.0, end: 6.0, headline: 'BUILT AT 60 FPS', script: 'Built at 60 FPS.' },
    ],
  },
  {
    id: 'paperCut',
    label: 'Paper Cut Diorama',
    shortLabel: 'PaperCut',
    category: 'Character & Story',
    tagline: '5-layer shadowbox cardstock diorama with hinged paper sailboat, origami crane & hanging stars.',
    swatch: 'linear-gradient(135deg, #F4EFE6 0%, #E05A47 55%, #2A7B6F 100%)',
    accent: '#E05A47',
    demoDurationSec: 6,
    samplePrompt: 'Paper sailboat crossing moonlit ocean waves to a mountain lantern pagoda',
    sampleBeats: [
      {
        id: 1,
        start: 0,
        end: 3,
        headline: 'MOONLIT PAPER VOYAGE',
        script: 'A handcrafted paper sailboat glides across scalloped cardstock ocean waves.',
        visualDesc: '5-plane shadowbox diorama with backlit moon, paper sailboat on layered waves, and hanging stars',
        world: 'ocean',
      },
      {
        id: 2,
        start: 3,
        end: 6,
        headline: 'ORIGAMI CRANE FLIGHT',
        script: 'Hinged paper wings soar past a sunlit mountain cliff pagoda.',
        visualDesc: 'Articulated origami crane flying past tiered paper pagoda and pine ridges',
        world: 'forest',
      },
    ],
  },
  {
    id: 'paperCard',
    label: 'Paper Card Editorial',
    shortLabel: 'Paper',
    category: 'Editorial & Minimal',
    tagline: 'Warm cream archival cards, Instrument Serif headlines, highlighter sweeps & ink diagrams.',
    swatch: '#FFFEFB',
    accent: '#E4491B',
    demoDurationSec: 15,
    samplePrompt: 'Now Edit Reels with AI — 6 studio paper-physics scenes in 15 seconds',
    sampleBeats: [
      {
        id: 1,
        start: 0,
        end: 2.5,
        headline: 'EDIT REELS WITH AI',
        script: 'Drop raw footage or a script — studio cuts happen in seconds.',
        visualDesc: 'Editorial cream paper card with highlighted headline and kinetic marker sweep',
      },
      {
        id: 2,
        start: 2.5,
        end: 5.0,
        headline: 'ZERO DEAD AIR',
        script: 'Silences, stumbles and filler words vanish automatically.',
        visualDesc: 'Crisp timeline waveform card trimming pauses with paper fold physics',
      },
      {
        id: 3,
        start: 5.0,
        end: 7.5,
        headline: 'SMART PUNCH-INS',
        script: 'Alternating 100% and 110% framing hides every jump cut smoothly.',
        visualDesc: 'Editorial camera framing card with clean ink focus brackets',
      },
      {
        id: 4,
        start: 7.5,
        end: 10.0,
        headline: '60FPS MOTION CARDS',
        script: 'Deterministic paper cards & diagrams animate right on your beats.',
        visualDesc: 'Layered tactile paper diagram card sliding in with spring motion',
      },
      {
        id: 5,
        start: 10.0,
        end: 12.5,
        headline: 'STUDIO VOICE & SFX',
        script: 'Broadcast voice polish and transient-locked sound hits.',
        visualDesc: 'Editorial soundbar equalizer card with -14 LUFS broadcast badge',
      },
      {
        id: 6,
        start: 12.5,
        end: 15.0,
        headline: 'READY TO EXPORT',
        script: '1080×1920 30fps master MP4 ready to post anywhere.',
        visualDesc: 'Clean editorial export checklist card with vibrant orange stamp',
      },
    ],
  },
  {
    id: 'anime',
    label: 'Anime Blitz',
    shortLabel: 'Anime',
    category: 'High Impact',
    tagline: 'High-octane shonen impact frames, radiating speed lines, diagonal slashes & neon crimson aura.',
    swatch: 'linear-gradient(135deg, #0B0719 0%, #FF2E63 60%, #08D9D6 100%)',
    accent: '#FF2E63',
    demoDurationSec: 6,
    samplePrompt: 'Lord Hanuman leaps across the ocean with golden divine aura',
    sampleBeats: [
      {
        id: 1,
        start: 0,
        end: 3,
        headline: 'DIVINE OCEAN LEAP',
        script: 'Unshakable devotion awakens boundless cosmic strength.',
        visualDesc: 'Anime blitz diagonal slash frame with Hanuman golden aura and speed lines',
      },
      {
        id: 2,
        start: 3,
        end: 6,
        headline: 'UNSTOPPABLE FORCE',
        script: 'Soar past every barrier with fearless focus and blazing energy.',
        visualDesc: 'Explosive cyan and crimson anime impact burst with radiating lines',
      },
    ],
  },
  {
    id: 'blackNeon',
    label: 'Cyber Neon',
    shortLabel: 'Neon',
    category: 'High Impact',
    tagline: 'Obsidian dark mode with glowing cyan & violet laser grids, telemetry HUD nodes & pulse lines.',
    swatch: 'linear-gradient(135deg, #08090C 0%, #00F0FF 60%, #A855F7 100%)',
    accent: '#00F0FF',
    demoDurationSec: 6,
    samplePrompt: 'How neural AI coding agents orchestrate developer workflows in milliseconds',
    sampleBeats: [
      {
        id: 1,
        start: 0,
        end: 3,
        headline: 'NEURAL SIGNAL LOCK',
        script: 'Live AI code pipelines connect models and terminals in milliseconds.',
        visualDesc: 'Glowing cyan circuit network with pulsing AI nodes on obsidian dark canvas',
      },
      {
        id: 2,
        start: 3,
        end: 6,
        headline: 'AUTONOMOUS FLOW',
        script: 'Zero bottlenecks from developer prompt to deployed software.',
        visualDesc: 'Animated neon waveform bars and laser terminal frame highlight',
      },
    ],
  },
  {
    id: 'minimal',
    label: 'Clean Minimal',
    shortLabel: 'Minimal',
    category: 'Editorial & Minimal',
    tagline: 'Swiss International grid precision on pure white bento cards with crisp typography & metrics.',
    swatch: '#FFFFFF',
    accent: '#2563EB',
    demoDurationSec: 6,
    samplePrompt: 'How an astronaut reaches Mars orbit through three calm precision stages',
    sampleBeats: [
      {
        id: 1,
        start: 0,
        end: 3,
        headline: 'ORBITAL PRECISION',
        script: 'Every Mars trajectory relies on clean physics and zero wasted mass.',
        visualDesc: 'Clean white Swiss bento grid card with astronaut helmet and trajectory metric',
      },
      {
        id: 2,
        start: 3,
        end: 6,
        headline: 'MARS HORIZON LOCK',
        script: 'Calm telemetry and clear hierarchy guide the spacecraft home.',
        visualDesc: 'Minimal geometric orbital arc settling cleanly on alabaster card',
      },
    ],
  },
  {
    id: 'glass',
    label: 'Spatial Glass',
    shortLabel: 'Glass',
    category: 'Editorial & Minimal',
    tagline: 'VisionOS frosted translucent panels floating over smooth orbiting aurora mesh gradients.',
    swatch: 'linear-gradient(135deg, #0F172A 0%, #38BDF8 55%, #F472B6 100%)',
    accent: '#38BDF8',
    demoDurationSec: 6,
    samplePrompt: 'Secrets of the ancient Egyptian pyramids in spatial glass depth',
    sampleBeats: [
      {
        id: 1,
        start: 0,
        end: 3,
        headline: 'PYRAMID GEOMETRY',
        script: 'Ancient Egyptian builders aligned stone monuments to the stars.',
        visualDesc: 'Frosted VisionOS glass panel with glowing pyramid geometry over twilight aurora',
      },
      {
        id: 2,
        start: 3,
        end: 6,
        headline: 'TIMELESS HORIZON',
        script: 'Sacred proportions endure across millennia in crystal clarity.',
        visualDesc: 'Luminous glass ring expanding cleanly over desert starlight',
      },
    ],
  },
];

function getAllCatalogItems() {
  const custom = getRegisteredTemplateManifests().filter(
    (m) => !TEMPLATE_HOUSE_CATALOG.some((c) => c.id === m.id)
  );
  return [...TEMPLATE_HOUSE_CATALOG, ...custom]
    .filter((item) => CURATED_TEMPLATE_IDS.has(item.id))
    .sort((a, b) => CURATED_TEMPLATE_ORDER.indexOf(a.id) - CURATED_TEMPLATE_ORDER.indexOf(b.id));
}

function findTemplateItem(id) {
  return getAllCatalogItems().find((item) => item.id === String(id || '').trim()) || null;
}

function getDemoMp4Path(id) {
  const safeId = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const workspacePath = path.join(DEMO_STORAGE_DIR, `${safeId}.mp4`);
  if (fs.existsSync(workspacePath) && fs.statSync(workspacePath).size > 4096) {
    return workspacePath;
  }
  const publicPath = path.join(PUBLIC_DEMO_DIR, `${safeId}.mp4`);
  if (fs.existsSync(publicPath) && fs.statSync(publicPath).size > 4096) {
    return publicPath;
  }
  return workspacePath;
}

function buildTemplateDemoPreview(item) {
  const saved = loadSavedTemplateDemo(item.id);
  if (saved) {
    return {
      code: saved.code,
      source: saved.generatedBy || 'hydrogen',
      storyboard: saved.storyboard || {
        title: item.label,
        duration: item.demoDurationSec || 6,
        format: item.targetFormat || item.id,
        beats: item.sampleBeats,
      },
    };
  }
  const engineFormat = item.targetFormat || (PIPELINE_A_TEMPLATES[item.id] ? item.id : 'paperCard');
  if (engineFormat === 'motion3d') {
    const code = buildMotion3dFallbackCode({
      beats: item.sampleBeats,
      duration: item.demoDurationSec || 6,
      topic: item.samplePrompt,
      forceArchetype: item.forceArchetype || null,
      forceDomainSubType: item.forceDomainSubType || null,
      asHtml: true,
    });
    return {
      code,
      source: 'fallback',
      storyboard: {
        title: item.label,
        duration: item.demoDurationSec || 6,
        format: 'motion3d',
        beats: item.sampleBeats,
      },
    };
  }
  return buildPipelineATemplateCode({
    beats: item.sampleBeats,
    format: engineFormat,
    duration: item.demoDurationSec || 6,
    sourceText: item.samplePrompt,
  });
}

async function uploadDemoMp4ToR2(itemId, mp4Path, ctx) {
  if (typeof ctx?.storage?.uploadToR2 !== 'function') return null;
  try {
    const buf = fs.readFileSync(mp4Path);
    const r2Url = await ctx.storage.uploadToR2(
      buf,
      `template-demos/${sanitizeDemoId(itemId)}.mp4`,
      'video/mp4'
    );
    if (r2Url) writeR2ManifestEntry(itemId, r2Url);
    return r2Url || null;
  } catch (err) {
    console.warn(`[TemplateHouse] R2 upload failed for ${itemId}:`, err?.message || err);
    return null;
  }
}

async function ensureTemplateDemoMp4(item, ctx, { force = false } = {}) {
  fs.mkdirSync(DEMO_STORAGE_DIR, { recursive: true });
  const targetPath = getDemoMp4Path(item.id);
  if (!force && fs.existsSync(targetPath) && fs.statSync(targetPath).size > 4096) {
    const manifest = readR2Manifest();
    let r2Url = manifest[sanitizeDemoId(item.id)]?.url || null;
    if (!r2Url) {
      r2Url = await uploadDemoMp4ToR2(item.id, targetPath, ctx);
    }
    return { filePath: targetPath, cached: true, r2Url };
  }

  if (inFlightDemoRenders.has(item.id)) {
    return inFlightDemoRenders.get(item.id);
  }

  const renderPromise = (async () => {
    try {
      const built = buildTemplateDemoPreview(item);
      const rendered = await editsRenderQueue.run('render-video', async () => {
        if (!force && fs.existsSync(targetPath) && fs.statSync(targetPath).size > 4096) {
          return { outMp4Path: targetPath, alreadyReady: true };
        }
        return renderClayReelToMp4({
          sparkCode: built.code,
          html: undefined,
          storyboard: built.storyboard,
          width: 720,
          height: 1280,
          fps: 24,
          duration: item.demoDurationSec || 6,
          mobileFriendly: true,
        });
      });

      if (rendered?.alreadyReady && fs.existsSync(targetPath)) {
        const manifest = readR2Manifest();
        return { filePath: targetPath, cached: true, r2Url: manifest[sanitizeDemoId(item.id)]?.url || null };
      }

      if (!rendered?.outMp4Path || !fs.existsSync(rendered.outMp4Path)) {
        throw new Error(`Demo render failed for template ${item.id}`);
      }

      const tmpDest = `${targetPath}.tmp-${Date.now()}`;
      fs.copyFileSync(rendered.outMp4Path, tmpDest);
      fs.renameSync(tmpDest, targetPath);

      try {
        const workDir = path.dirname(rendered.outMp4Path);
        if (workDir && workDir.includes('zerolens-clay-a6-')) {
          fs.rmSync(workDir, { recursive: true, force: true });
        }
      } catch (_) {}

      const r2Url = await uploadDemoMp4ToR2(item.id, targetPath, ctx);
      return { filePath: targetPath, cached: false, r2Url };
    } finally {
      inFlightDemoRenders.delete(item.id);
    }
  })();

  inFlightDemoRenders.set(item.id, renderPromise);
  return renderPromise;
}

export function createTemplateHouseRouter(ctx) {
  const router = express.Router();

  // Cache R2-stored template-demos/<id>.mp4 URLs across ephemeral Cloud Run container restarts
  let r2DemoCache = { map: new Map(), expiresAt: 0 };
  const discoverR2TemplateDemos = async () => {
    const now = Date.now();
    if (now < r2DemoCache.expiresAt) return r2DemoCache.map;
    const nextMap = new Map();
    try {
      if (typeof ctx?.storage?.listAssetsGCS === 'function' && typeof ctx?.storage?.getPublicUrl === 'function') {
        const files = await ctx.storage.listAssetsGCS('template-demos/').catch(() => []);
        if (Array.isArray(files)) {
          for (const f of files) {
            const name = String(f?.name || f?.Key || '');
            const m = name.match(/template-demos\/([a-zA-Z0-9_-]+)\.mp4$/);
            if (m) {
              const pub = ctx.storage.getPublicUrl(`template-demos/${m[1]}.mp4`);
              if (pub) nextMap.set(m[1], pub);
            }
          }
        }
      }
    } catch (_) {}
    r2DemoCache = { map: nextMap, expiresAt: now + 5 * 60 * 1000 };
    return nextMap;
  };

  // Durable R2 + local-disk Trending IDs store so ★ Trending survives page refreshes,
  // multi-instance Cloud Run load balancing, and ephemeral container restarts.
  let trendingCache = { ids: null, updatedAt: null, expiresAt: 0 };

  const loadTrendingRecord = async ({ forceR2 = false } = {}) => {
    const now = Date.now();
    if (!forceR2 && trendingCache.ids && now < trendingCache.expiresAt) {
      return trendingCache;
    }
    const localRec = readLocalTrendingRecord();
    const canUseR2 =
      ctx?.storage &&
      typeof ctx.storage.readFromR2 === 'function' &&
      typeof ctx.storage.writeToR2 === 'function';

    if (canUseR2) {
      try {
        const rawR2 = await ctx.storage.readFromR2(TRENDING_R2_KEY);
        if (rawR2) {
          const parsed = typeof rawR2 === 'string' ? JSON.parse(rawR2) : rawR2;
          if (Array.isArray(parsed?.ids)) {
            const r2Set = new Set(
              parsed.ids.map(sanitizeDemoId).filter((id) => CURATED_TEMPLATE_IDS.has(id))
            );
            const r2Time = parsed.updatedAt ? Date.parse(parsed.updatedAt) : 0;
            const localTime = localRec.updatedAt ? Date.parse(localRec.updatedAt) : 0;
            // If local disk has a strictly newer timestamp (e.g. written while R2 was unreachable), sync local -> R2
            if (localTime > r2Time && localRec.ids.size > 0) {
              await ctx.storage
                .writeToR2(
                  TRENDING_R2_KEY,
                  JSON.stringify({ ids: Array.from(localRec.ids), updatedAt: localRec.updatedAt }),
                  'application/json'
                )
                .catch(() => {});
              trendingCache = { ids: localRec.ids, updatedAt: localRec.updatedAt, expiresAt: now + 15_000 };
              return trendingCache;
            }
            try {
              writeLocalTrendingRecord(r2Set, parsed.updatedAt || new Date().toISOString());
            } catch (_) {}
            trendingCache = {
              ids: r2Set,
              updatedAt: parsed.updatedAt || null,
              expiresAt: now + 15_000,
            };
            return trendingCache;
          }
        } else if (localRec.ids.size > 0) {
          // Seed R2 from existing local trending.json on first run so existing ★ picks persist to cloud
          const seedTs = localRec.updatedAt || new Date().toISOString();
          await ctx.storage
            .writeToR2(
              TRENDING_R2_KEY,
              JSON.stringify({ ids: Array.from(localRec.ids), updatedAt: seedTs }),
              'application/json'
            )
            .catch(() => {});
        }
      } catch (err) {
        console.warn('[TemplateHouse] R2 trending read warning:', err?.message || err);
      }
    }

    trendingCache = {
      ids: localRec.ids,
      updatedAt: localRec.updatedAt,
      expiresAt: now + 15_000,
    };
    return trendingCache;
  };

  const saveTrendingRecord = async (nextSet) => {
    const updatedAt = new Date().toISOString();
    const cleanArray = Array.from(nextSet).map(sanitizeDemoId).filter(Boolean);
    const cleanSet = new Set(cleanArray);
    let localErr = null;
    try {
      writeLocalTrendingRecord(cleanSet, updatedAt);
    } catch (err) {
      localErr = err;
    }

    let persistedR2 = false;
    if (ctx?.storage && typeof ctx.storage.writeToR2 === 'function') {
      try {
        await ctx.storage.writeToR2(
          TRENDING_R2_KEY,
          JSON.stringify({ ids: cleanArray, updatedAt }),
          'application/json'
        );
        persistedR2 = true;
      } catch (err) {
        console.warn('[TemplateHouse] R2 trending write warning:', err?.message || err);
      }
    }

    if (localErr && !persistedR2) {
      throw localErr;
    }

    trendingCache = {
      ids: cleanSet,
      updatedAt,
      expiresAt: Date.now() + 30_000,
    };
    return { ids: cleanArray, updatedAt };
  };

  const handleListCatalog = async (_req, res) => {
    fs.mkdirSync(DEMO_STORAGE_DIR, { recursive: true });
    const manifest = readR2Manifest();
    const [r2Discovered, trendingRec] = await Promise.all([
      discoverR2TemplateDemos(),
      loadTrendingRecord(),
    ]);
    const trendingIds = trendingRec.ids || new Set();
    const items = getAllCatalogItems().map((item) => {
      const mp4Path = getDemoMp4Path(item.id);
      const localReady = fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 4096;
      const saved = loadSavedTemplateDemo(item.id);
      const cleanId = sanitizeDemoId(item.id);
      const r2Url = manifest[cleanId]?.url || r2Discovered.get(cleanId) || saved?.r2Url || null;
      const demoReady = localReady || Boolean(r2Url);
      return {
        id: item.id,
        targetFormat: item.targetFormat || item.id,
        label: item.label,
        shortLabel: item.shortLabel,
        category: item.category,
        tagline: item.tagline,
        swatch: item.swatch,
        accent: item.accent,
        demoDurationSec: item.demoDurationSec,
        samplePrompt: item.samplePrompt,
        demoReady,
        trending: trendingIds.has(cleanId),
        hasSavedHydrogenDemo: !!saved,
        r2Url,
        demoVideoUrl: `/api/template-house/${item.id}/demo.mp4`,
        previewEndpoint: `/api/template-house/${item.id}/preview`,
        generateEndpoint: `/api/template-house/${item.id}/generate`,
      };
    });
    res.set('Access-Control-Allow-Origin', '*');
    // Never cache catalog JSON in browser/CDN so ★ Trending toggles are immediately visible after page refresh
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.set('Pragma', 'no-cache');
    res.json({
      success: true,
      data: {
        templates: items,
        trendingIds: Array.from(trendingIds),
        trendingUpdatedAt: trendingRec.updatedAt || null,
        storageDir: 'workspace/template-demos',
      },
    });
  };

  const handleGetPreviewCode = (req, res) => {
    const item = findTemplateItem(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'Unknown template ID' });
    }
    const built = buildTemplateDemoPreview(item);
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Cache-Control', 'public, max-age=60');
    return res.json({
      success: true,
      data: {
        id: item.id,
        duration: item.demoDurationSec || 6,
        source: built.source || 'template',
        previewCode: built.code,
        storyboard: built.storyboard,
      },
    });
  };

  const handleServeDemoMp4 = async (req, res) => {
    const item = findTemplateItem(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'Unknown template ID' });
    }
    res.set('Access-Control-Allow-Origin', '*');
    const mp4Path = getDemoMp4Path(item.id);
    if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 4096) {
      return streamFileWithRange(mp4Path, req, res, 'video/mp4');
    }
    // Check R2 CDN for persisted template demo MP4 on fresh Cloud Run containers
    const cleanId = sanitizeDemoId(item.id);
    const r2Discovered = await discoverR2TemplateDemos();
    const manifest = readR2Manifest();
    const r2Url = manifest[cleanId]?.url || r2Discovered.get(cleanId) || null;
    if (r2Url && /^https?:\/\//i.test(r2Url)) {
      return res.redirect(302, r2Url);
    }
    // In production, do not auto-trigger heavy headless Chromium renders on random visitor GET unless ?auto=1 is explicitly set.
    const allowAutoRender =
      req.query.auto === '1' ||
      (process.env.NODE_ENV !== 'production' && req.query.auto !== '0');
    if (!allowAutoRender) {
      return res.status(404).json({ success: false, error: 'Demo video not cached yet — use POST /generate or live preview' });
    }
    try {
      const { filePath } = await ensureTemplateDemoMp4(item, ctx);
      return streamFileWithRange(filePath, req, res, 'video/mp4');
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to render demo MP4' });
    }
  };

  const handleGenerateOneDemo = async (req, res) => {
    const item = findTemplateItem(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'Unknown template ID' });
    }
    const force = req.query.force === '1' || req.body?.force === true;
    try {
      const result = await ensureTemplateDemoMp4(item, ctx, { force });
      return res.json({
        success: true,
        data: {
          id: item.id,
          cached: result.cached,
          demoReady: true,
          r2Url: result.r2Url || null,
          demoVideoUrl: `/api/template-house/${item.id}/demo.mp4`,
        },
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Demo render failed' });
    }
  };

  const handleGenerateAllDemos = async (req, res) => {
    const force = req.query.force === '1' || req.body?.force === true;
    const results = [];
    for (const item of getAllCatalogItems()) {
      try {
        const out = await ensureTemplateDemoMp4(item, ctx, { force });
        results.push({ id: item.id, ok: true, cached: out.cached, r2Url: out.r2Url || null });
      } catch (err) {
        results.push({ id: item.id, ok: false, error: err?.message || 'failed' });
      }
    }
    return res.json({ success: true, data: { results } });
  };

  const handleSetTrending = async (req, res) => {
    const item = findTemplateItem(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'Unknown template ID' });
    }
    const currentRec = await loadTrendingRecord({ forceR2: true });
    const ids = new Set(currentRec.ids || []);
    const cleanId = sanitizeDemoId(item.id);
    const want = typeof req.body?.trending === 'boolean' ? req.body.trending : !ids.has(cleanId);
    if (want) ids.add(cleanId);
    else ids.delete(cleanId);
    try {
      const saved = await saveTrendingRecord(ids);
      res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
      return res.json({
        success: true,
        data: {
          id: item.id,
          trending: want,
          trendingIds: saved.ids,
          trendingUpdatedAt: saved.updatedAt,
        },
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Could not save trending' });
    }
  };

  // Primary routes (/api/template-house*) + alias (/api/edits/template-house*)
  router.post('/template-house/:id/trending', handleSetTrending);
  router.post('/edits/template-house/:id/trending', handleSetTrending);
  router.get('/template-house', handleListCatalog);
  router.get('/edits/template-house', handleListCatalog);
  router.get('/template-house/:id/preview', handleGetPreviewCode);
  router.get('/edits/template-house/:id/preview', handleGetPreviewCode);
  router.get('/template-house/:id/demo.mp4', handleServeDemoMp4);
  router.get('/edits/template-house/:id/demo.mp4', handleServeDemoMp4);
  router.post('/template-house/:id/generate', handleGenerateOneDemo);
  router.post('/edits/template-house/:id/generate', handleGenerateOneDemo);
  router.post('/template-house/generate-all', handleGenerateAllDemos);
  router.post('/edits/template-house/generate-all', handleGenerateAllDemos);

  return router;
}

