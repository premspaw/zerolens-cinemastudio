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
    id: 'storyBeatReel',
    targetFormat: 'storyBeatReel',
    label: 'Story-Beat Comic Reel',
    shortLabel: 'Story Beat',
    category: 'Storytelling',
    tagline: 'Hydrogen beat-synced comic story + Nano Banana Lite 1:1 frames + 1080x1920 letterbox & karaoke.',
    swatch: 'linear-gradient(135deg, #090A0F 0%, #FACC15 55%, #EA580C 100%)',
    accent: '#FACC15',
    demoDurationSec: 6,
    samplePrompt: 'Moral story about a tiny sparrow trying to empty the ocean with its beak until all birds unite',
    sampleBeats: [
      { id: 1, start: 0, end: 1.5, headline: 'ONE TINY SPARROW', script: 'One tiny sparrow stood before the endless ocean.' },
      { id: 2, start: 1.5, end: 4.1, headline: 'EVERY DROP COUNTS', script: 'Every single drop carried in its beak mattered.' },
      { id: 3, start: 4.1, end: 6.0, headline: 'UNITY MOVES MOUNTAINS', script: 'Together, even the impossible bows.' },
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
    demoDurationSec: 6,
    samplePrompt: 'How compound wealth & daily finance habits multiply $100 into freedom',
    sampleBeats: [
      {
        id: 1,
        start: 0,
        end: 3,
        headline: 'THE WEALTH CURVE',
        script: 'Small daily investments look quiet until compound profit kicks in.',
        visualDesc: 'Editorial cream paper card with highlighted wealth curve and coin diagram',
      },
      {
        id: 2,
        start: 3,
        end: 6,
        headline: '37X COMPOUND GAIN',
        script: 'Consistent capital habits multiply long-term returns effortlessly.',
        visualDesc: 'Crisp editorial finance chart card with orange highlighter emphasis',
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
    id: 'cutout',
    label: 'Pop Cutout',
    shortLabel: 'Cutout',
    category: 'High Impact',
    tagline: 'Neo-brutalist yellow & magenta poster collage with thick 3px ink outlines & hard offset shadows.',
    swatch: 'linear-gradient(135deg, #FFE600 0%, #FF2A85 60%, #00E5FF 100%)',
    accent: '#FF2A85',
    demoDurationSec: 6,
    samplePrompt: 'Mustang speed racing — win attention in the first 2 seconds',
    sampleBeats: [
      {
        id: 1,
        start: 0,
        end: 3,
        headline: 'FULL THROTTLE HOOK',
        script: 'Launch at maximum speed before viewers even blink.',
        visualDesc: 'Bold poster yellow cutout card with racing car silhouette and sticker burst',
      },
      {
        id: 2,
        start: 3,
        end: 6,
        headline: 'VICTORY LAP PUNCH',
        script: 'High-contrast graphic stamps hold attention effortlessly.',
        visualDesc: 'Magenta and cyan neo-brutalist speed sticker card pop',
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
  {
    id: 'imageStory',
    label: 'Image Storyteller',
    shortLabel: 'Story',
    category: 'Character & Story',
    tagline: 'Consistent AI-illustrated 9:16 artwork panels with 2.5D Ken Burns pan & synchronized captions.',
    swatch: 'linear-gradient(135deg, #16193B 0%, #9E4F6E 55%, #FFE17D 100%)',
    accent: '#F59E0B',
    demoDurationSec: 6,
    samplePrompt: 'Illustrated tale of an explorer crossing glowing canyons',
    sampleBeats: [
      {
        id: 1,
        start: 0,
        end: 3,
        headline: 'ILLUSTRATED TALES',
        script: 'Every scene locks character look and cinematic mood consistently.',
        visualDesc: 'Illustrated story panel drifting across twilight canyon panorama',
      },
      {
        id: 2,
        start: 3,
        end: 6,
        headline: 'CINEMATIC DEPTH',
        script: 'Smooth Ken Burns push brings painted illustrations to life.',
        visualDesc: 'Warm amber spotlight over painterly story frame',
      },
    ],
  },
];

function getAllCatalogItems() {
  const custom = getRegisteredTemplateManifests().filter(
    (m) => !TEMPLATE_HOUSE_CATALOG.some((c) => c.id === m.id)
  );
  return [...TEMPLATE_HOUSE_CATALOG, ...custom];
}

function findTemplateItem(id) {
  return getAllCatalogItems().find((item) => item.id === String(id || '').trim()) || null;
}

function getDemoMp4Path(id) {
  const safeId = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(DEMO_STORAGE_DIR, `${safeId}.mp4`);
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

  const handleListCatalog = (_req, res) => {
    fs.mkdirSync(DEMO_STORAGE_DIR, { recursive: true });
    const manifest = readR2Manifest();
    const items = getAllCatalogItems().map((item) => {
      const mp4Path = getDemoMp4Path(item.id);
      const demoReady = fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 4096;
      const saved = loadSavedTemplateDemo(item.id);
      const r2Url = manifest[sanitizeDemoId(item.id)]?.url || saved?.r2Url || null;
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
        hasSavedHydrogenDemo: !!saved,
        r2Url,
        demoVideoUrl: `/api/template-house/${item.id}/demo.mp4`,
        previewEndpoint: `/api/template-house/${item.id}/preview`,
        generateEndpoint: `/api/template-house/${item.id}/generate`,
      };
    });
    res.json({ success: true, data: { templates: items, storageDir: 'workspace/template-demos' } });
  };

  const handleGetPreviewCode = (req, res) => {
    const item = findTemplateItem(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'Unknown template ID' });
    }
    const built = buildTemplateDemoPreview(item);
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
    const mp4Path = getDemoMp4Path(item.id);
    if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 4096) {
      return streamFileWithRange(mp4Path, req, res, 'video/mp4');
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

  // Primary routes (/api/template-house*) + alias (/api/edits/template-house*)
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

