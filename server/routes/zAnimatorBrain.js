import fs from 'fs';
import path from 'path';

// ============================================================================
// Z ANIMATOR — DYNAMIC SKILL SCANNER, ASSET UNDERSTANDING & PERSISTENT MEMORY
// ============================================================================
// Automatically discovers and hot-reloads any skill added to:
//   1. .agents/skills/<skill-name>/SKILL.md
//   2. .agent/skills/<skill-name>/SKILL.md
//   3. data/z-animator/skills/<skill-name>/SKILL.md (or *.md)
// And persists evolving training rules, user preferences, and asset memory in:
//   data/z-animator/memory.json
// ============================================================================

const DATA_DIR = path.join(process.cwd(), 'data', 'z-animator');
const CUSTOM_SKILLS_DIR = path.join(DATA_DIR, 'skills');
const MEMORY_FILE = path.join(DATA_DIR, 'memory.json');

const DEFAULT_TEMPLATE_MASTERY = {
  clay3d: 'Clay Reel Director v2 plasticine 3D world: single root 1080x1920 SVG, <ClayDefs/> with softShadow & blur14 filters, multi-stop <radialGradient> with top-left specular highlight, squash-and-stretch bounce, blinking eyes, <PillCaption> keywords, <ClayCounter> bars, and contact shadows — distinct sculpted clay scene & hero pose per beat.',
  paperCut: 'Multi-layered physical shadowbox diorama: 4-5 overlapping paper-cut silhouette & illustrated ridges with feDropShadow depth, hanging celestial sun/moon on threads, origami birds, warm backlit paper grain, and distinct diorama composition per beat.',
  paperCard: 'Warm archival cream editorial (#F5F1E8): Instrument Serif display headlines, hand-drawn animated ink SVG diagrams (strokeDasharray draw-on), highlighter marker sweeps behind key words, tactile card shadows, and distinct semantic visual layouts per beat (chart -> diagram -> comparison -> timeline -> checklist).',
  blackNeon: 'Cybernetic neon world (#08090C): perspective neon grid, glowing cyan (#00F0FF) & violet (#A855F7) laser borders, animated neural/circuit nodes with traveling signal pulses, and distinct HUD/hologram scenes per beat.',
  anime: 'Shonen impact anime stage (#0B0719): radial speed-lines, diagonal manga slash panels, crimson (#FF2E63) & teal (#08D9D6) energy auras, chromatic impact frames, dramatic camera punch-ins, and distinct sakuga action frames per beat.',
  cutout: 'Neo-brutalist street collage (#FFE600 / split pop colors): 3px solid black borders, hard 7px offset shadows (#0D0D0D), halftone dots, tilted sticker badges, and bold pop-art vector cutouts changing layout every beat.',
  glass: 'VisionOS spatial glass (#0F172A): orbiting aurora mesh blobs, frosted backdropFilter blur(20px) spatial panels with specular top-edge highlights, and 3D parallax float with distinct spatial compositions per beat.',
  minimal: 'Swiss keynote precision grid (#FAFAFA): crisp 1px architectural hairlines, clean bento modules, animated radial/bar data visualizations, and high-contrast geometric vector art evolving every beat.',
  procedural: 'Seeded generative landscape & world: multi-stop morphing sky gradient, layered organic horizon/ocean waves, orbital particles, and detailed articulated SVG/Canvas subject driven purely by currentTime with distinct visual chapters per beat and zero HUD text.',
  toon3d: 'Toon 3D Story Director cel-shaded 3D world: single root 1080x1920 full-bleed SVG, 3-step cel-shading gradient ramps (lit -> mid -> shadow) with top-left specular highlights, unified #1B1330 dark violet ink outlines, 3 distant parallax ridges, varied 3D camera moves per beat (parallax_truck, dolly, orbit, crane, track), and bespoke articulated characters/vehicles/creatures per beat.',
  motion3d: 'Z8 Prompt-Adaptive 3D Motion (Argon Technician + Nitrogen Coder): dynamically classifies every prompt into PHYSICAL_3D_PRODUCT (Three.js 3D mesh + 2D kinetic poster + sunburst glare + particles), KINETIC_RETAIL_POSTER (color-inverting kinetic typography + speed stripes + rotated stamps), EDITORIAL_LUXURY (PBR metallic & caustic gold glare), or SAAS_SPATIAL_UI (3D glass UI panels + sheen sweep), transforming scene angle & composition on every beat.',
  stickman: 'DEMIC Stickman 2D contrast world: warm parchment gradient (#E4DFD3 -> #C8C1B2), horizontal #161614 ground line at 71% with grass tufts, crisp articulated stick-figure rigs (#FFFFFF heads, #161614 ink limbs, crimson #D93829 highlights), hatched earthy props (#C86D44 / #6E9942), split-screen comparison or sequential story vignettes with distinct poses/props on EVERY beat, and clean 2-line top punchline.',
  newsroom: 'Newsroom Print Broadsheet (#F7F4EB off-white newsprint, #FFFDF9 crisp cards, #B91C1C deep crimson accent, #171614 carbon ink): authoritative serif headlines + clean sans-serif body, printed newspaper masthead & pan to red-highlighted headline, translated title card + central thesis, sequential numbered fact cards linked by crimson SVG arrows, and source+date closing card.',
  vox: 'Vox Documentary Editorial (#F4EFE4 archival newsprint + grid, #FFE600 animated yellow marker highlighter sweeps, #181816 charcoal ink, #D93829 signal red, #1F6E6C map teal): cycle distinct broadcast plates per beat — archival press clipping with kraft tape -> annotated topographic/city map with pulsing pins & elbow callout leader lines -> live rising data-journalism bar/line chart -> split comparison diagram.',
  appleKeynote: 'Apple Cupertino Keynote (#000000 OLED obsidian, #12141B brushed titanium bento cards, #2997FF -> #A855F7 -> #FF375F spectrum glow): real Three.js PBR beveled titanium silicon/hardware with PMREMGenerator studio softbox reflections + radiating circuit traces + staggered titanium bento spec grids + hero emblem lockup across beats.',
  kurzgesagt: 'Kurzgesagt Flat-Vector Science (#0B1026 deep cosmic indigo, #FFD166 solar gold, #00E5FF cyan, #FF5E7E coral, #2EE59D mint): twinkling deterministic starfields, crescent-shaded planets/atoms/cells with zero heavy black outlines, friendly geometric vector creatures, and distinct cosmic/microscopic zoom scales per beat.',
  chalkboard: 'Chalkboard Math / 3Blue1Brown (#10151C slate blackboard, #58C4DD cyan, #F7D046 gold, #FC6255 coral, #83C167 green): animated strokeDashoffset coordinate axes & parametric curves, live moving tangent/vector arrows with dashed projections, geometric proof transformations, and boxed chalk theorem callouts per beat.',
  logo3d: '3D Logo Reveal (#05060A obsidian studio, #D4AF37 brushed champagne gold): Three.js ExtrudeGeometry beveled 3D brand medallion/monogram, PMREMGenerator studio softbox reflections, sweeping rim spotlights, orbiting halo rings, and InstancedMesh gold dust across dramatic camera angles.',
  gourmetDish: '3D Gourmet Dish Showcase: Three.js rotating ceramic bowl/plate on warm walnut/slate turntable, stylized 3D culinary ingredients, rising volumetric steam, warm spice particles, and bold menu/price callouts across hero macro & overhead angles.',
  mascot3d: '3D Character Mascot: Three.js articulated chibi vinyl/clay character rig (CapsuleGeometry + SphereGeometry + matte PBR) with blinking eyes, beat-synced expressions, waving/bouncing limbs, floating 3D props, and camera dolly/orbit per beat.',
  deviceMockup3d: '3D Smartphone & App Mockup: Three.js ExtrudeGeometry beveled titanium smartphone with Dynamic Island, live animated CanvasTexture app UI screens that change per beat, sweeping studio glass sheen, and floating feature callouts.',
  universalExplainer: 'Universal Explainer Engine: warm espresso radial stage (#241E1A -> #09090B) & cream editorial cards (#F8F6F2) with #E8501A vermilion & #1E8E4E emerald accents — MUST cycle distinct visual primitives across beats (full-bleed hero chart -> split comparison -> typewriter search + 2x2 grid -> tilted 3D habit/map grid -> stacked timeline -> StampSlam payoff), NEVER repeating the same static card layout across beats!',
  storyReel2d: 'Suspense Series 2D (flat night-noir 2D at 720x1280): hard-cut location-locked palettes across beats (cold midnight bedroom #070B1E + #6F8FE0 -> warm evidence table #5A3A22 + #E8A857 -> washed shrine #E9E4DA -> fog outdoor #0C1A1A), 3px dark outlines, varied camera angles (wide room, top-down bed, close eye reaction, macro prop insert), ticking countdown HUD, and boxless #FFC72C karaoke captions.',
  textMessage: 'Text Message Chat Story (#07090F dark mobile chat UI): realistic contact header, live 3-dot typing indicators, spring-popping left/right chat bubbles (#1E293B vs #2563EB), read receipts, inline photo/location attachment cards, and high-contrast #DC2626 twist reveal.',
  dataChart: 'Data & Chart Infographic Reel (#090D16 slate data stage, #38BDF8 cyan, #22C55E emerald): cycle distinct data-viz types per beat — rolling hero KPI counter -> staggered rising bar chart -> animated strokeDashoffset trend line -> radial donut/comparison breakdown.',
  mapStory: 'Editorial Map Story (#DDE6E8 cartographic stage, #EFE9DB landmasses, #D93829 route red, #1F6E6C teal): animated strokeDashoffset flight/trade routes, pulsing city pins, smooth camera zoom-pan tracking each leg per beat, and live distance/stat callouts.',
  kineticType: 'High-Impact Kinetic Typography (#0A0B0E <-> #D5FF40 / #FF5A36 beat-synced background color inversions): oversized Anton/Montserrat display words with baseline mask-up rises, spring overshoot word slams, geometric accent rules, and alternating layout alignments on every beat.',
  fable_cutout_story: '5-Layer Fable Cutout Storybook Diorama: per-beat atmospheric palettePreset shifts (morning_pastoral, night_tragedy, stormy_maritime, feudal_noir, dusk_betrayal, dawn_redemption), ghosted far backdrops, detailed midground set pieces, locked cast silhouettes with crisp #DCDAD2-#EAE8E0 hairline outlines, micro-detailed props, and centered single-word captions.',
};

const MOTION_BANK_DIR = path.join(process.cwd(), '.agents', 'skills', 'motion-bank');

const SKILL_ROOT_DIRS = [
  path.join(process.cwd(), '.agents', 'skills'),
  MOTION_BANK_DIR,
  path.join(process.cwd(), '.agent', 'skills'),
  CUSTOM_SKILLS_DIR,
];

// Relevant animation/video/audio/design skill keywords so we prioritize creative skills
// while still indexing any newly added custom skill in the workspace.
const ANIMATION_RELEVANT_SKILL_IDS = new Set([
  'zerolens-motion-as-code',
  'suspense-series-reel',
  'hyperframes',
  'hyperframes-animation',
  'hyperframes-creative',
  'hyperframes-media',
  'hyperframes-registry',
  'media-use',
  'style-sampling',
  'reverse-any-video',
  'talking-head-recut',
  'explainer-video',
  'clay-reel-director',
  'universal-reel-skill',
  'vox-editorial-motion',
  'apple-keynote-motion',
  'kurzgesagt-science-motion',
  'chalkboard-explainer-motion',
  'threejs-motion-craft',
  'logo-3d-reveal-motion',
  'gourmet-dish-3d-motion',
  'mascot-3d-character-motion',
  'device-mockup-3d-motion',
  'universal-explainer-motion',
  'kinetic-typography-pop',
  'anime-blitz-director',
  'paper-cut-shadowbox',
  'procedural-generative-world',
  'toon3d-story-director',
  'z8-motion-design',
  'demic-stick-figure-animation',
  'yapping-story-explainer',
  'hormozi-talking-head-editor',
  'motion-graphics',
  'faceless-explainer',
  'general-video',
  'music-to-video',
  'media-use',
  'ui-ux-pro-max',
  'veo3-prompting',
  'argon-video-editor',
  'zerolens-sfx-director',
  'sfx-director',
  'animation-multi-sfx',
  'talking-head-context-sfx',
  'openverse-earshot-sfx',
  'earshot',
  'real-sound',
  'film-storyteller',
  // Motion Memory Bank (Top 10 curated motion-graphics packs)
  'animation-principles',
  'beat-sync-editing',
  'color-motion',
  'logo-animation',
  'motion-art-direction',
  'motion-background',
  'shot-composition',
  'caption-animation',
  'countdown-video',
  'lower-thirds',
  'short-form-video',
  'kinetic-typography',
  'talking-head-b-roll',
  'diagram-animation',
  'explainer-video',
  'isometric-animation',
  'whiteboard-animation',
  'wrapped-video',
  'animated-infographic',
  'chart-animation',
  'presentation-video',
  'map-animation',
  'text-message-animation',
  'ad-creative-video',
  'launch-video',
  'testimonial-video',
  'particle-system',
  'shader-glsl',
  'threejs-animation',
]);

let cachedSkills = [];
let lastScanTimestamp = 0;

function ensureZAnimatorDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(CUSTOM_SKILLS_DIR)) fs.mkdirSync(CUSTOM_SKILLS_DIR, { recursive: true });
  if (!fs.existsSync(MEMORY_FILE)) {
    const initialMemory = {
      agentName: 'Z Animator',
      version: '2.0',
      updatedAt: new Date().toISOString(),
      coreDirectives: [
        'Every scene MUST contain 3 distinct depth layers: (1) Animated atmospheric backdrop with parallax/particles, (2) Bespoke multi-part SVG Hero Actor/Diagram in the center stage with continuous internal physics (never a static box), and (3) Kinetic word-by-word typography & lower-third karaoke captions.',
        'Every beat MUST follow a 3-phase motion arc driven purely by currentTime: Entrance (0.0–0.18 beatProgress with spring overshoot), Living Hold (0.18–0.82 beatProgress with continuous secondary motion, path morphing, floating props, or live data counters), and Transition Exit (0.82–1.0 beatProgress with whip-pan or scale morph).',
        'Sound Design Law: Powered by ElevenLabs SFX v3. In ANIMATION mode, analyze EVERY sub-section and motionBeat inside each beat and emit ALL matching `sfxCues` (2-4 cues when multiple visual events happen: action foley, minor/minute UI pops, ambience, and scene transitions) with exact `offsetSec`. NEVER add music.',
        'Asset Understanding Law: When a reference image, voiceover audio, or custom script is provided, extract its exact color palette, character identity, emotional cadence, and visual medium and lock it across all scenes.',
      ],
      learnedRules: [
        {
          id: 'rule-full-bleed',
          addedAt: new Date().toISOString(),
          category: 'layout',
          rule: 'Always fill 100% of the 9:16 stage (390x693 virtual viewport) edge-to-edge without any nested phone frame or small box wrapper.',
        },
        {
          id: 'rule-rich-svg-actors',
          addedAt: new Date().toISOString(),
          category: 'animation',
          rule: 'Never output plain text slideshows. Construct multi-part SVG illustrations (minimum 12-25 SVG primitives per scene: gradients, filters, paths, circles, animated groups) that visually act out the script.',
        },
        {
          id: 'rule-elevenlabs-sfx',
          addedAt: new Date().toISOString(),
          category: 'sound',
          rule: 'For animations, analyze all visual sections, transitions, and motionBeats to generate multiple ElevenLabs SFX cues per beat. For talking-head edits, keep SFX sparse & context-driven (transitions, opener, or payoff only).',
        },
      ],
      templateMastery: {
        clay3d: 'Clay Reel Director v2 plasticine 3D world: single root 1080x1920 SVG, <ClayDefs/> with softShadow & blur14 filters, multi-stop <radialGradient> with top-left specular highlight, squash-and-stretch bounce, blinking eyes, <PillCaption> keywords, <ClayCounter> bars, and contact shadows.',
        paperCut: 'Multi-layered physical shadowbox diorama: 4-5 overlapping paper-cut silhouette & illustrated ridges with feDropShadow depth, hanging celestial sun/moon on threads, origami birds, and warm backlit paper grain.',
        paperCard: 'Warm archival cream editorial (#F5F1E8): Instrument Serif display headlines, hand-drawn animated ink SVG diagrams (strokeDasharray draw-on), highlighter marker sweeps behind key words, and tactile card shadows.',
        blackNeon: 'Cybernetic neon world (#08090C): perspective neon grid, glowing cyan (#00F0FF) & violet (#A855F7) laser borders, and animated neural/circuit nodes with traveling signal pulses.',
        anime: 'Shonen impact anime stage (#0B0719): radial speed-lines, diagonal manga slash panels, crimson (#FF2E63) & teal (#08D9D6) energy auras, chromatic impact frames, and dramatic camera punch-ins.',
        cutout: 'Neo-brutalist street collage (#FFE600): 3px solid black borders, hard 7px offset shadows (#0D0D0D), halftone dots, and bold pop-art vector cutouts.',
        glass: 'VisionOS spatial glass (#0F172A): orbiting aurora mesh blobs, frosted backdropFilter blur(20px) cards with specular top-edge highlights, and 3D parallax float.',
        minimal: 'Swiss keynote precision grid (#FAFAFA): crisp 1px architectural hairlines, Apple bento cards, animated radial/bar data visualizations, and high-contrast geometric vector art.',
        procedural: 'Seeded generative landscape & world: multi-stop morphing sky gradient, layered organic horizon/ocean waves, orbital particles, and detailed articulated SVG subject/character driven purely by currentTime with zero HUD or technical text overlays.',
        toon3d: 'Toon 3D Story Director cel-shaded 3D world: single root 1080x1920 full-bleed SVG, 3-step cel-shading gradient ramps (lit -> mid -> shadow) with top-left specular highlights, unified #1B1330 dark violet ink outlines, 3 distant parallax mountain/horizon ridges, varied 3D camera moves per beat (parallax_truck, dolly, orbit, crane, track), bespoke articulated characters/vehicles/creatures for any user prompt, unobstructed center stage, and zero unnecessary blocking captions.',
        motion3d: 'Z8 Prompt-Adaptive 3D Motion (Argon Technician + Nitrogen Coder): dynamically classifies every prompt into PHYSICAL_3D_PRODUCT (Three.js 3D mesh + 2D kinetic poster + sunburst glare + particles), KINETIC_RETAIL_POSTER (color-inverting kinetic typography + speed stripes + rotated stamps), EDITORIAL_LUXURY (medical/clinic/luxury PBR metallic & caustic gold glare), or SAAS_SPATIAL_UI (gl3d.js supersampled 3D glass UI panels + sheen sweep). Supports ?alpha=1 transparent overlays and 60fps 1x preview / 12x export shutter blur.',
        stickman: 'DEMIC Stickman 2D contrast world: warm parchment gradient (#E4DFD3 -> #C8C1B2), horizontal #161614 ground line at 71% with grass tufts, crisp articulated stick-figure rigs (#FFFFFF heads, #161614 ink limbs, crimson #D93829 dress/highlights), hatched earthy props (#C86D44 / #6E9942), split comparison counters or << REWIND sequence, and typewriter moral header.',
        newsroom: 'Newsroom Print Broadsheet (#F7F4EB off-white newsprint, #FFFDF9 crisp cards, #B91C1C deep crimson accent, #171614 carbon ink): authoritative serif headlines + clean sans-serif body, full-bleed printed newspaper masthead & date, slow camera pan to red-highlighted original headline, translated title card + one-sentence central point, numbered/iconic fact cards connected in sequence by clean SVG arrows, closing source+date card, and ZERO decorative clutter/particles.',
        vox: 'Vox Documentary Editorial (#F4EFE4 archival paper + grain + grid, #FFE600 animated yellow marker highlighter sweeps, #181816 charcoal ink, #D93829 signal red, #1F6E6C map teal): multi-plane editorial collages, annotated topographic/city maps with animated dashed routes & pulsing pins, elbow callout leader lines, live animated data-journalism bar/line charts with tabular counters, angled press clippings with masking tape, and serif + monospace typography.',
        appleKeynote: 'Apple Cupertino Keynote (#000000 OLED obsidian, #12141B titanium bento cards, #2997FF -> #A855F7 -> #FF375F spectrum glow): glowing silicon chip die with animated circuit traces, diagonal glass sheen sweeps, staggered bento spec grids with giant tabular counters, and silky cubic eases.',
        kurzgesagt: 'Kurzgesagt Flat-Vector Science (#0B1026 deep cosmic indigo, #FFD166 solar gold, #00E5FF cyan, #FF5E7E coral, #2EE59D mint): twinkling deterministic starfields, orbiting crescent-shaded planets & atoms, friendly geometric flat-vector science mascots, and expanding cosmic energy waves.',
        chalkboard: 'Chalkboard Math / 3Blue1Brown (#10151C slate blackboard, #58C4DD cyan, #F7D046 gold, #FC6255 coral, #83C167 green): animated strokeDashoffset coordinate axes & parametric curves, live moving tangent/vector arrows with dashed projections, and boxed chalk theorem callouts.',
        storyReel2d: 'Suspense Series 2D (flat night-noir 2D at 720x1280): location-locked palettes (cold bedroom #070B1E + #6F8FE0, warm evidence wood #5A3A22 + #E8A857, washed shrine #E9E4DA), 3px dark outlines, calm 6-9% push-ins + drift, ticking countdown HUD, and boxless #FFC72C karaoke captions.',
      },
      assetMemory: [],
      generationCount: 0,
      recentGenerations: [],
    };
    fs.writeFileSync(MEMORY_FILE, JSON.stringify(initialMemory, null, 2), 'utf8');
  }
}

const NON_ANIMATOR_INFRA_SKILLS = new Set([
  'supabase',
  'supabase-postgres-best-practices',
  'kie-chat-agents',
  'kie-models',
  'mediapipe-web-vision',
  'shorts-system',
  'zerolens-live-camera-director',
  'zerolens-teleprompter-director',
  'zerolens-content-aware-editor',
  'talking-head-recut',
  'hormozi-talking-head-editor',
  'ugc-product-director',
  'ugc-broll-montage-director',
  'seedance-api',
]);

function parseSkillMarkdown(filePath, folderName) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const stat = fs.statSync(filePath);
    let name = folderName;
    let description = '';
    let body = raw;

    const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    if (fmMatch) {
      const fm = fmMatch[1];
      body = fmMatch[2];
      const nameMatch = fm.match(/^name:\s*(.+)$/m);
      const descMatch = fm.match(/^description:\s*(.+)$/m);
      if (nameMatch) name = nameMatch[1].trim().replace(/^['"]|['"]$/g, '');
      if (descMatch) description = descMatch[1].trim().replace(/^['"]|['"]$/g, '');
    }

    // Also load any companion craft/motion reference files inside `<skillDir>/references/*.md`
    // (e.g. `suspense-series-reel/references/visual-language.md`, `motion-recipes.md`, `caption-hud.md`)
    // so skills that split their visual & motion formulas into `references/` are 100% injected!
    let refAppendix = '';
    const refsDir = path.join(path.dirname(filePath), 'references');
    if (fs.existsSync(refsDir)) {
      try {
        const refFiles = fs
          .readdirSync(refsDir)
          .filter((f) => f.endsWith('.md'))
          .sort((a, b) => {
            const rank = (fn) => (/visual|motion|caption|palette|layout|choreograph|craft/i.test(fn) ? 0 : 1);
            return rank(a) - rank(b) || a.localeCompare(b);
          })
          .slice(0, 4);
        const refChunks = [];
        for (const rf of refFiles) {
          const refRaw = fs.readFileSync(path.join(refsDir, rf), 'utf8').replace(/\r/g, '');
          const refLines = refRaw
            .split('\n')
            .map((l) => l.trim())
            .filter((l) => l && !l.startsWith('<!--'))
            .slice(0, 65)
            .join('\n')
            .slice(0, 2600);
          if (refLines) {
            refChunks.push(`### Reference (${rf}):\n${refLines}`);
          }
        }
        if (refChunks.length > 0) {
          refAppendix = `\n\n${refChunks.join('\n\n')}`;
        }
      } catch {}
    }

    // Preserve complete kit & choreography code blocks up to 7500 chars so the coder
    // sees the full working primitives and motion equations from every uploaded skill.
    const combinedBody = `${body}${refAppendix}`;
    const cleanBody = combinedBody
      .replace(/```[\s\S]*?```/g, (block) => (block.length < 7500 ? block : block.slice(0, 2800) + '\n// ...\n```'))
      .replace(/\r/g, '')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('<!--'))
      .slice(0, 320)
      .join('\n')
      .slice(0, 18000);

    return {
      id: folderName,
      name,
      description: description || cleanBody.slice(0, 180),
      summary: cleanBody,
      filePath,
      mtimeMs: stat.mtimeMs,
    };
  } catch {
    return null;
  }
}

/**
 * Dynamically scans all skill directories (including nested pack subdirectories)
 * so ANY newly uploaded skill folder or .md file is automatically discovered and
 * used by Z Animator without restarting the server.
 */
export function scanAllZAnimatorSkills({ force = false } = {}) {
  ensureZAnimatorDirs();
  const now = Date.now();
  if (!force && cachedSkills.length > 0 && now - lastScanTimestamp < 4000) {
    return cachedSkills;
  }

  const discovered = new Map();

  const scanDirTree = (dirPath, depth = 0, rootDir = dirPath) => {
    if (!fs.existsSync(dirPath) || depth > 2) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dirPath, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (entry.isDirectory()) {
        const folderName = entry.name;
        if (folderName === 'references' || folderName === 'scripts' || folderName === 'examples' || folderName === 'resources' || folderName === 'node_modules') {
          continue;
        }
        if (NON_ANIMATOR_INFRA_SKILLS.has(folderName)) {
          continue;
        }
        const subDir = path.join(dirPath, folderName);
        const skillMdPath = path.join(subDir, 'SKILL.md');
        if (fs.existsSync(skillMdPath)) {
          const parsed = parseSkillMarkdown(skillMdPath, folderName);
          if (parsed) {
            discovered.set(folderName, parsed);
          }
        } else if (depth < 2) {
          // Recurse into nested skill packs (e.g. `.agents/skills/motion-bank/<skill>/SKILL.md` or custom packs)
          scanDirTree(subDir, depth + 1, rootDir);
        }
      } else if (entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'README.md' && rootDir === CUSTOM_SKILLS_DIR) {
        const baseName = path.basename(entry.name, '.md');
        const parsed = parseSkillMarkdown(path.join(dirPath, entry.name), baseName);
        if (parsed) {
          discovered.set(baseName, parsed);
        }
      }
    }
  };

  for (const rootDir of SKILL_ROOT_DIRS) {
    scanDirTree(rootDir, 0, rootDir);
  }

  cachedSkills = Array.from(discovered.values());
  lastScanTimestamp = now;
  return cachedSkills;
}

const ELEVENLABS_SFX_RULE = {
  id: 'rule-elevenlabs-sfx',
  category: 'sound',
  rule: 'Sound is rendered by ElevenLabs SFX v3 (with Earshot/procedural fallback). Animations get rich multi-section foley, minor/minute UI pops, world ambience, and cut transition sounds (2-4 cues per active beat). Talking-head Editor videos get context-sparse single cues ONLY at hook/cutaway transitions/ending. Ducked cleanly under voice.',
};

const BEAT_BY_BEAT_SCENE_EVOLUTION_RULE = {
  id: 'rule-beat-by-beat-scene-evolution',
  category: 'animation',
  rule: 'Beat-by-Beat Visual Transformation Law: NEVER render one static image, one frozen character, or one repeated card container across the reel! Every single beat (whether 3 beats in 6s, 5 beats in 15s, or 12-20 beats in 45s-60s uploaded audio) MUST stage a genuinely NEW visual scene composition — cycling distinct shot archetypes (1: Full-Bleed Establishing World + Hero, 2: Close-Up Focal/Reaction Cut, 3: Split-Screen / Dual Contrast, 4: Live Animated Diagram/Chart/Map/Mechanism, 5: Overhead/Tilted Perspective Cascade, 6: Climax Payoff Lockup), distinct background/stage layouts, camera moves, and continuous 60fps currentTime physics.',
};

const NO_TECHNICAL_TEXT_RULE = {
  id: 'rule-no-technical-meta-text',
  category: 'visual-cleanliness',
  rule: 'Zero Technical / Meta Text Law: NEVER render template names (Clay 3D, Procedural, Paper-Cut, etc.), phase/beat labels (HOOK, BEAT 1, SCENE 01, PHASE), time readouts (0.0s / 5.0s), FPS badges (60 FPS, 30 FPS), or technical/algorithmic terms (FBM, FBM x 3, mulberry32, PARALLAX 1.3x, ORGANIC SURFACE, SEED, TELEMETRY, HUD) anywhere on the animation stage. Concentrate 100% on the visual animation itself without unnecessary informational or debug text.',
};

export function loadZAnimatorMemory() {
  ensureZAnimatorDirs();
  try {
    const memory = JSON.parse(fs.readFileSync(MEMORY_FILE, 'utf8'));
    if (Array.isArray(memory.coreDirectives)) {
      memory.coreDirectives = memory.coreDirectives.map((d) =>
        typeof d === 'string' && d.includes('Sound Design Law:')
          ? 'Sound Design Law: Powered by ElevenLabs SFX v3. In ANIMATION mode, analyze EVERY sub-section and motionBeat inside each beat and emit ALL matching sfxCues (2-4 cues when multiple visual events happen: action foley, minor/minute UI pops, ambience, and scene transitions) with exact offsetSec. Never add music.'
          : d
      );
    }
    // Always backfill all 28+ templateMastery entries so newer templates never fall back to `paperCard`!
    memory.templateMastery = {
      ...DEFAULT_TEMPLATE_MASTERY,
      ...(memory.templateMastery || {}),
    };
    for (const [tplKey, defaultDesc] of Object.entries(DEFAULT_TEMPLATE_MASTERY)) {
      if (!memory.templateMastery[tplKey] || memory.templateMastery[tplKey].length < defaultDesc.length * 0.7) {
        memory.templateMastery[tplKey] = defaultDesc;
      }
    }
    if (Array.isArray(memory.learnedRules)) {
      const explicitTrainRx = /^(?:train:|rule:|always\s+remember|from\s+now\s+on|make\s+sure\s+every\s+reel)/i;
      memory.learnedRules = memory.learnedRules.filter(
        (r) =>
          r &&
          r.id !== 'rule-layered-sfx' &&
          r.id !== 'rule-story-specific-sfx' &&
          r.id !== 'rule-earshot-sfx' &&
          r.id !== 'rule-duration-scene-vs-reel' &&
          r.id !== ELEVENLABS_SFX_RULE.id &&
          r.id !== BEAT_BY_BEAT_SCENE_EVOLUTION_RULE.id &&
          r.id !== NO_TECHNICAL_TEXT_RULE.id &&
          !(r.category === 'auto-learned' && !explicitTrainRx.test(String(r.rule || '')))
      );
      memory.learnedRules.push(
        { ...BEAT_BY_BEAT_SCENE_EVOLUTION_RULE, addedAt: new Date().toISOString() },
        { ...ELEVENLABS_SFX_RULE, addedAt: new Date().toISOString() },
        { ...NO_TECHNICAL_TEXT_RULE, addedAt: new Date().toISOString() }
      );
      try { fs.writeFileSync(MEMORY_FILE, JSON.stringify(memory, null, 2), 'utf8'); } catch {}
    }
    return memory;
  } catch {
    return {
      agentName: 'Z Animator',
      version: '2.0',
      coreDirectives: [],
      learnedRules: [BEAT_BY_BEAT_SCENE_EVOLUTION_RULE, ELEVENLABS_SFX_RULE, NO_TECHNICAL_TEXT_RULE],
      templateMastery: { ...DEFAULT_TEMPLATE_MASTERY },
      assetMemory: [],
      generationCount: 0,
      recentGenerations: [],
    };
  }
}

export function saveZAnimatorMemory(memory) {
  ensureZAnimatorDirs();
  memory.updatedAt = new Date().toISOString();
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(memory, null, 2), 'utf8');
  return memory;
}

/**
 * Teach Z Animator a new persistent rule, skill note, or asset preference.
 */
export function trainZAnimatorMemory({ rule = '', category = 'general', template = '', assetNote = '' } = {}) {
  const memory = loadZAnimatorMemory();
  const cleanRule = String(rule || '').trim();
  if (cleanRule) {
    memory.learnedRules = memory.learnedRules || [];
    const exists = memory.learnedRules.some(
      (r) => String(r.rule || '').toLowerCase() === cleanRule.toLowerCase()
    );
    if (!exists) {
      memory.learnedRules.unshift({
        id: `rule-${Date.now()}`,
        addedAt: new Date().toISOString(),
        category,
        template: template || undefined,
        rule: cleanRule,
      });
      memory.learnedRules = memory.learnedRules.slice(0, 60);
    }
  }

  if (template && cleanRule) {
    memory.templateMastery = memory.templateMastery || {};
    const prev = memory.templateMastery[template] || '';
    if (!prev.includes(cleanRule)) {
      memory.templateMastery[template] = prev ? `${prev} | Learned: ${cleanRule}` : cleanRule;
    }
  }

  if (assetNote && String(assetNote).trim()) {
    memory.assetMemory = memory.assetMemory || [];
    memory.assetMemory.unshift({
      id: `asset-${Date.now()}`,
      addedAt: new Date().toISOString(),
      note: String(assetNote).trim(),
    });
    memory.assetMemory = memory.assetMemory.slice(0, 30);
  }

  return saveZAnimatorMemory(memory);
}

/**
 * Automatically extract any user training directive from a prompt (e.g. "always...", "remember...", "make sure...")
 * and record the generation in Z Animator's memory.
 */
export function recordZAnimatorGeneration({
  prompt = '',
  format = 'paperCard',
  engine = 'spark',
  modelUsed = '',
  hasReferenceImage = false,
  hasAudio = false,
  referenceAnalysis = '',
}) {
  const memory = loadZAnimatorMemory();
  memory.generationCount = (Number(memory.generationCount) || 0) + 1;

  // Auto-detect ONLY explicit training commands (never save ordinary user topics like "Why honey never spoils"!)
  const p = String(prompt || '').trim();
  if (/^(?:train:|rule:|always\s+remember\b|from\s+now\s+on,?\s+always\b|make\s+sure\s+every\s+reel\b)/i.test(p) && p.length < 320) {
    const exists = (memory.learnedRules || []).some((r) => r.rule === p);
    if (!exists) {
      memory.learnedRules = memory.learnedRules || [];
      memory.learnedRules.unshift({
        id: `auto-${Date.now()}`,
        addedAt: new Date().toISOString(),
        category: 'auto-learned',
        template: format,
        rule: p,
      });
      memory.learnedRules = memory.learnedRules.slice(0, 60);
    }
  }

  if (referenceAnalysis && String(referenceAnalysis).trim()) {
    memory.assetMemory = memory.assetMemory || [];
    memory.assetMemory.unshift({
      id: `ref-${Date.now()}`,
      addedAt: new Date().toISOString(),
      format,
      note: String(referenceAnalysis).trim().slice(0, 300),
    });
    memory.assetMemory = memory.assetMemory.slice(0, 25);
  }

  memory.recentGenerations = memory.recentGenerations || [];
  memory.recentGenerations.unshift({
    timestamp: new Date().toISOString(),
    prompt: p.slice(0, 140),
    format,
    engine,
    modelUsed,
    hasReferenceImage,
    hasAudio,
  });
  memory.recentGenerations = memory.recentGenerations.slice(0, 25);

  return saveZAnimatorMemory(memory);
}

/**
 * Selects the top matched skills for the current prompt + template and builds
 * the complete Z Animator Brain Context to inject into Stage 1 & Stage 2 LLMs.
 */
export function buildZAnimatorPromptContext({
  prompt = '',
  format = 'paperCard',
  hasReferenceImage = false,
  hasAudio = false,
  engine = '',
  overlayOnly = false,
  talkingHead = false,
} = {}) {
  const skills = scanAllZAnimatorSkills();
  const memory = loadZAnimatorMemory();
  const lowerPrompt = `${prompt} ${format}`.toLowerCase();
  const isHyperframesEngine = String(engine || '').toLowerCase() === 'hyperframes';

  // Score skills by relevance to the current format & prompt
  const scoredSkills = skills
    .map((skill) => {
      let score = 1;
      const idLower = skill.id.toLowerCase();
      const textLower = `${skill.name} ${skill.description}`.toLowerCase();

      // Core motion-as-code & animation skills are always high priority for Z Animator.
      // Gate GSAP/HTML-only hyperframes* skills to HyperFrames engine so they never inject
      // banned `gsap` / `<div class="clip">` syntax into React TSX prompts.
      if (idLower === 'zerolens-motion-as-code') score += 10;
      if (idLower === 'kinetic-typography-pop') score += 8;
      if (idLower.startsWith('hyperframes')) {
        if (isHyperframesEngine) {
          if (idLower === 'hyperframes-animation') score += 25;
          else if (idLower === 'hyperframes-creative' || idLower === 'hyperframes-media') score += 15;
          else score += 10;
        } else {
          score -= 50;
        }
      }

      if (format === 'clay3d') {
        if (idLower === 'clay-reel-director') score += 100;
        if (/clay|3d|plasticine/.test(idLower + ' ' + textLower)) score += 20;
      }
      if (format === 'paperCard') {
        if (idLower === 'universal-reel-skill') score += 100;
        if (/paper|editorial|motion-as-code/.test(idLower + ' ' + textLower)) score += 20;
      }
      if (format === 'paperCut') {
        if (idLower === 'paper-cut-shadowbox') score += 100;
        if (/paper|cut|shadowbox|diorama/.test(idLower + ' ' + textLower)) score += 20;
      }
      if (format === 'anime') {
        if (idLower === 'anime-blitz-director') score += 100;
        if (/anime|manga|cel|shonen/.test(idLower + ' ' + textLower)) score += 20;
      }
      if (format === 'procedural') {
        if (idLower === 'procedural-generative-world') score += 100;
        if (/procedural|generative|canvas/.test(idLower + ' ' + textLower)) score += 20;
      }
      if (format === 'stickman') {
        if (idLower === 'demic-stick-figure-animation') score += 100;
        if (/stick|demic|comparison|rewind|parchment/.test(idLower + ' ' + textLower)) score += 20;
      }
      if (format === 'toon3d') {
        if (idLower === 'toon3d-story-director') score += 100;
        if (/toon3d|toon\s*3d|cel[\s-]*shaded|3d\s*story|clay[\s-]*toon/.test(idLower + ' ' + textLower)) score += 25;
      }
      if (format === 'storyReel2d') {
        if (idLower === 'suspense-series-reel') score += 100;
        if (idLower === 'shot-composition' || idLower === 'color-motion') score += 45;
      }
      if (format === 'textMessage') {
        if (idLower === 'text-message-animation') score += 100;
        if (idLower === 'short-form-video' || idLower === 'animation-principles') score += 45;
      }
      if (format === 'dataChart') {
        if (idLower === 'chart-animation') score += 100;
        if (idLower === 'animated-infographic' || idLower === 'animation-principles') score += 55;
      }
      if (format === 'mapStory') {
        if (idLower === 'map-animation') score += 100;
        if (idLower === 'vox-editorial-motion' || idLower === 'shot-composition') score += 45;
      }
      if (format === 'kineticType') {
        if (idLower === 'kinetic-typography') score += 100;
        if (idLower === 'beat-sync-editing' || idLower === 'animation-principles') score += 55;
      }
      // Composable Motion Memory Bank routing (stacks 1 craft/kinetic/domain skill alongside the primary template skill)
      if (idLower === 'animation-principles') score += 32;
      if (idLower === 'motion-art-direction') score += 24;
      if (idLower === 'shot-composition') score += 22;
      if (hasAudio && (idLower === 'beat-sync-editing' || idLower === 'short-form-video')) score += 48;
      if (/\b(kinetic|typography|quote|bold\s+text|title\s+card|word\s+pop)\b/.test(lowerPrompt) && idLower === 'kinetic-typography') score += 62;
      if (/\b(map|route|country|border|geopolit|travel|city|flight|migration)\b/.test(lowerPrompt) && idLower === 'map-animation') score += 68;
      if (/\b(chart|graph|revenue|percent|metric|growth|data|stats|kpi|bar\s+chart|line\s+chart|infographic)\b/.test(lowerPrompt) && (idLower === 'chart-animation' || idLower === 'animated-infographic')) score += 66;
      if (/\b(text\s+message|imessage|whatsapp|chat\s+story|dm\s+story|sms)\b/.test(lowerPrompt) && idLower === 'text-message-animation') score += 78;
      if (/\b(ad|commercial|launch|product|promo|brand|testimonial|offer|discount|saas)\b/.test(lowerPrompt) && (idLower === 'ad-creative-video' || idLower === 'launch-video' || idLower === 'testimonial-video')) score += 55;
      if (/\b(diagram|architecture|flowchart|isometric|whiteboard|how\s+it\s+works|explain|system)\b/.test(lowerPrompt) && (idLower === 'diagram-animation' || idLower === 'isometric-animation' || idLower === 'explainer-video' || idLower === 'whiteboard-animation')) score += 56;
      if (/\b(countdown|top\s+\d|ranked|wrapped|year\s+in\s+review)\b/.test(lowerPrompt) && (idLower === 'countdown-video' || idLower === 'wrapped-video')) score += 58;
      if (/\b(particle|shader|glsl|three\.?js|webgl|3d)\b/.test(lowerPrompt) && (idLower === 'threejs-animation' || idLower === 'particle-system' || idLower === 'shader-glsl')) score += 52;
      if (format === 'vox') {
        if (idLower === 'vox-editorial-motion') score += 100;
      }
      if (format === 'newsroom') {
        if (idLower === 'vox-editorial-motion') score += 45;
      }
      if (format === 'appleKeynote') {
        if (idLower === 'apple-keynote-motion') score += 100;
        if (idLower === 'threejs-motion-craft') score += 92;
      }
      if (format === 'kurzgesagt') {
        if (idLower === 'kurzgesagt-science-motion') score += 100;
      }
      if (format === 'chalkboard') {
        if (idLower === 'chalkboard-explainer-motion') score += 100;
      }
      if (format === 'logo3d') {
        if (idLower === 'logo-3d-reveal-motion') score += 100;
        if (idLower === 'threejs-motion-craft') score += 92;
      }
      if (format === 'gourmetDish') {
        if (idLower === 'gourmet-dish-3d-motion') score += 100;
        if (idLower === 'threejs-motion-craft') score += 92;
      }
      if (format === 'mascot3d') {
        if (idLower === 'mascot-3d-character-motion') score += 100;
        if (idLower === 'threejs-motion-craft') score += 92;
      }
      if (format === 'deviceMockup3d') {
        if (idLower === 'device-mockup-3d-motion') score += 100;
        if (idLower === 'threejs-motion-craft') score += 92;
      }
      if (format === 'universalExplainer') {
        if (idLower === 'universal-explainer-motion') score += 100;
      }
      if (format === 'motion3d') {
        if (idLower === 'z8-motion-design') score += 100;
        if (idLower === 'threejs-motion-craft') score += 92;
      }
      if (format === 'blackNeon') {
        if (idLower === 'zerolens-motion-as-code') score += 100;
        if (/motion-graphics|ui-ux|neon|cyber/.test(idLower + ' ' + textLower)) score += 20;
      }
      if (format === 'glass') {
        if (idLower === 'zerolens-motion-as-code') score += 100;
        if (idLower === 'ui-ux-pro-max' || idLower === 'apple-keynote-motion') score += 35;
      }
      if (format === 'cutout') {
        if (idLower === 'kinetic-typography-pop') score += 100;
        if (idLower === 'kinetic-typography' || idLower === 'short-form-video') score += 35;
      }
      if (format === 'minimal') {
        if (idLower === 'zerolens-motion-as-code') score += 100;
        if (idLower === 'apple-keynote-motion' || idLower === 'motion-art-direction') score += 38;
      }
      if (format === 'fable_cutout_story') {
        if (idLower === 'paper-cut-shadowbox') score += 100;
        if (idLower === 'layered-story-lite' || idLower === 'shot-composition' || idLower === 'color-motion') score += 45;
      }
      if (
        idLower === 'threejs-motion-craft' &&
        /\b(three\.?js|webgl|3d\s+(?:scene|world|model|product|camera|orbit|room|city|planet|character|motion|render)|silicon|titanium|hardware|turntable|chip|iphone|macbook|metallic|product\s+spin|orbit)\b/.test(lowerPrompt)
      ) {
        score += 88;
      }

      // Custom user-added skills in data/z-animator/skills get automatic priority boost!
      if (skill.filePath.includes('z-animator')) score += 20;

      // Prompt keyword overlap
      const words = lowerPrompt.split(/\W+/).filter((w) => w.length > 3);
      for (const w of words) {
        if (textLower.includes(w)) score += 3;
      }

      return { skill, score };
    })
    .sort((a, b) => b.score - a.score);

  // Fragments have a host-owned clock. Avoid unrelated TSX kits and project memory.
  if (overlayOnly && isHyperframesEngine) {
    const ranked = scoredSkills.map(({ skill }) => skill);
    const pinned = ['hyperframes', 'hyperframes-animation'].map(id => ranked.find(s => s.id === id));
    // Recut is deliberately excluded from standalone generation. Load it only
    // when the host editor owns existing footage and a timed transcript.
    if (talkingHead) {
      const recut = SKILL_ROOT_DIRS.map(root => path.join(root, 'talking-head-recut', 'SKILL.md')).find(file => fs.existsSync(file));
      if (recut) pinned.push(parseSkillMarkdown(recut, 'talking-head-recut'));
      pinned.push(ranked.find(s => s.id === 'beat-sync-editing'));
    }
    const directors = ranked.filter(s => !s.id.startsWith('hyperframes') && !s.id.includes('remotion'));
    const selected = [...new Set([...pinned, ...directors.slice(0, 2)].filter(Boolean))];
    return {
      activeSkillNames: selected.map(s => s.name),
      promptBlock: selected.map(s => {
        const start = s.id === 'hyperframes' ? Math.max(0, s.summary.indexOf('## Contract')) : 0;
        return '[' + s.id + ']\n' + s.summary.slice(start, start + 2200);
      }).join('\n\n'),
    };
  }

  const activeSkills = scoredSkills.slice(0, 5).map((s) => s.skill);
  const templateMasteryNote =
    memory.templateMastery?.[format] ||
    memory.templateMastery?.paperCard ||
    'Build multi-layered bespoke SVG illustrations with continuous 60fps physics.';

  const learnedRulesList = (memory.learnedRules || [])
    .slice(0, 10)
    .map((r, i) => `${i + 1}. [${r.category || 'rule'}] ${r.rule}`)
    .join('\n');

  const coreDirectivesList = (memory.coreDirectives || [])
    .map((d, i) => `${i + 1}. ${d}`)
    .join('\n');

  // The top-scored skill (the selected format's director skill, boosted +100
  // above) gets a deep full-fidelity excerpt (up to 12,000 chars / 260 lines,
  // including its complete TSX kit & reference recipes). Co-director craft skills
  // (idx 1 & 2) also get substantial actionable rules so uploaded skills genuinely steer output!
  const skillsDigest = activeSkills
    .map((s, idx) => {
      if (idx === 0) {
        const lines = s.summary.split('\n');
        let excerpt = lines.slice(0, 260).join('\n').slice(0, 12000);
        const kitStart = s.summary.search(/ClayDefs|##.*[Kk]it|clay-kit|### Reference/);
        if (kitStart > 2000 && kitStart >= excerpt.length - 200) {
          excerpt += `\n--- KIT & CRAFT RECIPES ---\n${s.summary.slice(kitStart, kitStart + 3500)}`;
        }
        return `• **PRIMARY TEMPLATE DIRECTOR SKILL: ${s.name} (\`${s.id}\`)** — OBEY EVERY VISUAL, LAYOUT, COLOR & MOTION LAW IN THIS SKILL:\n${excerpt}`;
      }
      if (idx === 1 && s.id === 'threejs-motion-craft') {
        const threeExcerpt = s.summary.split('\n').slice(0, 110).join('\n').slice(0, 4200);
        return `• **CO-DIRECTOR 3D ENGINE SKILL: ${s.name} (\`${s.id}\`)** — use this deterministic Three.js PBR contract:\n${threeExcerpt}`;
      }
      if (idx === 1 || idx === 2) {
        const craftExcerpt = s.summary.split('\n').slice(0, 75).join('\n').slice(0, 3000);
        return `• **CO-DIRECTOR CRAFT & PACING SKILL: ${s.name} (\`${s.id}\`)** — apply these motion, beat-sync & composition rules across every beat:\n${craftExcerpt}`;
      }
      return `• **Supporting Skill: ${s.name} (\`${s.id}\`)**: ${s.description.slice(0, 240)}\n  Actionable Rules: ${s.summary
        .split('\n')
        .slice(0, 14)
        .join(' | ')
        .slice(0, 680)}`;
    })
    .join('\n\n');

  const recentAssetNotes = (memory.assetMemory || [])
    .slice(0, 3)
    .map((a) => `- ${a.note}`)
    .join('\n');

  const promptBlock = `
================================================================================
🧠 Z ANIMATOR AGENT BRAIN — ACTIVE SKILLS, ASSET MEMORY & CHOREOGRAPHY LAWS
================================================================================
Active Discovered Workspace Skills (${skills.length} total indexed, top ${activeSkills.length} activated for this reel):
${skillsDigest}

Core Z Animator Directives:
${coreDirectivesList}

Template Mastery Lock ("${format}"):
${templateMasteryNote}

Learned Studio Memory & User Training Rules:
${learnedRulesList || 'None yet.'}
${
  hasReferenceImage || hasAudio || recentAssetNotes
    ? `\nAsset Context & Memory:\n- Reference Image Attached: ${hasReferenceImage ? 'YES (lock character & palette to image)' : 'NO'}\n- Voiceover Audio Attached: ${hasAudio ? 'YES (sync beat pacing to spoken cadence)' : 'NO'}\n${recentAssetNotes ? `Recent Asset Notes:\n${recentAssetNotes}` : ''}`
    : ''
}
================================================================================`;

  return {
    promptBlock,
    totalSkillsIndexed: skills.length,
    activeSkillNames: activeSkills.map((s) => s.name),
    learnedRulesCount: (memory.learnedRules || []).length,
    generationCount: memory.generationCount || 0,
  };
}

/**
 * Compact Composable Motion Memory Bank slice for Pipeline B (Z Editor) talking-head
 * B-roll cutaways and floating speaker-side motion overlays.
 */
export function buildPipelineBMotionBankContext({
  spokenText = '',
  motionIntent = '',
  isFullScreen = false,
  cuttingPace = 'normal',
} = {}) {
  const skills = scanAllZAnimatorSkills();
  const bankSkills = skills.filter((s) => s.filePath.includes('motion-bank'));
  if (!bankSkills.length) return '';

  const text = `${spokenText} ${motionIntent}`.toLowerCase();
  const picked = [];
  const byId = new Map(bankSkills.map((s) => [s.id.toLowerCase(), s]));

  // Always pair talking-head-b-roll + one content-matched motion craft skill
  const broll = byId.get('talking-head-b-roll');
  if (broll) picked.push(broll);

  let specialist = null;
  if (/\b(chart|graph|percent|revenue|growth|data|stats|number|million|billion|\$|₹|%)\b/.test(text)) {
    specialist = byId.get('chart-animation') || byId.get('animated-infographic');
  } else if (/\b(map|city|country|route|travel|global|world)\b/.test(text)) {
    specialist = byId.get('map-animation');
  } else if (/\b(message|chat|text|dm|whatsapp|notification|phone)\b/.test(text)) {
    specialist = byId.get('text-message-animation');
  } else if (/\b(step|system|workflow|pipeline|architecture|how|process|diagram)\b/.test(text)) {
    specialist = byId.get('diagram-animation') || byId.get('explainer-video');
  } else if (cuttingPace === 'fast') {
    specialist = byId.get('beat-sync-editing') || byId.get('kinetic-typography');
  }
  if (!specialist) {
    specialist = isFullScreen ? (byId.get('shot-composition') || byId.get('animation-principles')) : byId.get('animation-principles');
  }
  if (specialist && !picked.includes(specialist)) picked.push(specialist);

  return picked
    .map((s) => {
      const cliNoiseRx =
        /\b(?:node\s+<skill>|scripts\/(?:transcribe|render|compare-timing)|npm\s+i\b|playwright-core|whisper\.cpp|ELEVENLABS_API_KEY|Work in a folder|Below,\s*`<skill>`|Make it in one go|The recording is never cut|##\s*1\.\s*Transcribe|##\s*3\.\s*Build the page|##\s*4\.\s*Check it|##\s*5\.\s*Render and deliver)\b/i;
      const lines = s.summary
        .split('\n')
        .filter((l) => l && !l.startsWith('```') && !cliNoiseRx.test(l));
      // For talking-head-b-roll, jump directly to visual treatments, timing, and surface craft rules
      let startIdx = 0;
      if (s.id.toLowerCase() === 'talking-head-b-roll') {
        const planIdx = lines.findIndex((l) => /^##\s*2\.\s*Plan|###\s*Visual timing/i.test(l));
        if (planIdx >= 0) startIdx = planIdx;
      }
      const compact = lines
        .slice(startIdx, startIdx + 24)
        .join(' | ')
        .slice(0, 1150);
      return `• [${s.id}]: ${compact}`;
    })
    .join('\n');
}

