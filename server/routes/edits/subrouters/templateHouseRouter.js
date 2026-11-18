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

const DEMO_STORAGE_DIR = path.join(process.cwd(), 'workspace', 'template-demos');
const inFlightDemoRenders = new Map();

export const TEMPLATE_HOUSE_CATALOG = [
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
  const engineFormat = PIPELINE_A_TEMPLATES[item.id] ? item.id : 'paperCard';
  return buildPipelineATemplateCode({
    beats: item.sampleBeats,
    format: engineFormat,
    duration: item.demoDurationSec || 6,
    sourceText: item.samplePrompt,
  });
}

async function ensureTemplateDemoMp4(item, ctx) {
  fs.mkdirSync(DEMO_STORAGE_DIR, { recursive: true });
  const targetPath = getDemoMp4Path(item.id);
  if (fs.existsSync(targetPath) && fs.statSync(targetPath).size > 4096) {
    return { filePath: targetPath, cached: true };
  }

  if (inFlightDemoRenders.has(item.id)) {
    return inFlightDemoRenders.get(item.id);
  }

  const renderPromise = (async () => {
    try {
      const built = buildTemplateDemoPreview(item);
      const rendered = await editsRenderQueue.run('render-video', async () => {
        if (fs.existsSync(targetPath) && fs.statSync(targetPath).size > 4096) {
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
        return { filePath: targetPath, cached: true };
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

      let r2Url = null;
      try {
        if (ctx?.storage?.isR2Configured?.() && typeof ctx?.storage?.uploadToR2 === 'function') {
          r2Url = await ctx.storage.uploadToR2(
            fs.createReadStream(targetPath),
            `template-demos/${item.id}.mp4`,
            'video/mp4'
          );
        }
      } catch (_) {}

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
    const items = getAllCatalogItems().map((item) => {
      const mp4Path = getDemoMp4Path(item.id);
      const demoReady = fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 4096;
      return {
        id: item.id,
        label: item.label,
        shortLabel: item.shortLabel,
        category: item.category,
        tagline: item.tagline,
        swatch: item.swatch,
        accent: item.accent,
        demoDurationSec: item.demoDurationSec,
        samplePrompt: item.samplePrompt,
        demoReady,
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
    try {
      const result = await ensureTemplateDemoMp4(item, ctx);
      return res.json({
        success: true,
        data: {
          id: item.id,
          cached: result.cached,
          demoReady: true,
          demoVideoUrl: `/api/template-house/${item.id}/demo.mp4`,
        },
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Demo render failed' });
    }
  };

  const handleGenerateAllDemos = async (_req, res) => {
    const results = [];
    for (const item of getAllCatalogItems()) {
      try {
        const out = await ensureTemplateDemoMp4(item, ctx);
        results.push({ id: item.id, ok: true, cached: out.cached });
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

