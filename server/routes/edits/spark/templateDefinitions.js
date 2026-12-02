// ─────────────────────────────────────────────────────────────────────────────
// PIPELINE A — TEMPLATE DEFINITIONS & VISUAL DESIGN SYSTEMS
// Every Spark template's theme + visual direction lives HERE (one place to
// pinpoint any template's look). Per-template behaviour files live in
// ../templates/<template>/; this file only defines themes + directions.
// ─────────────────────────────────────────────────────────────────────────────

import { getRegisteredTemplateManifests } from '../templates/templateManifests.js';

export const PIPELINE_A_TEMPLATES = {
  clay3d: {
    name: 'Clay 3D (Tactile Stop-Motion)',
    bg: '#1E152A',
    paper: '#2D1F3D',
    ink: '#FFF8F0',
    accent: '#FF7EB6',
    secondary: '#7CE8FF',
    muted: '#C8B6E2',
    border: 'rgba(255, 255, 255, 0.22)',
    fontDisplay: "'Plus Jakarta Sans', 'Fredoka', 'Outfit', sans-serif",
    fontSans: "'Plus Jakarta Sans', 'Inter', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'tactile handmade claymation 3D world with soft studio rim-lighting, rounded plasticine characters with specular clay sheen, puffy volumetric clouds, squash-and-stretch bounce physics, warm subsurface scattering, and playful stop-motion charm',
  },
  procedural: {
    name: 'Procedural (Generative Math & Noise)',
    bg: '#0D0F18',
    paper: '#151928',
    ink: '#F8FAFC',
    accent: '#F97316',
    secondary: '#38BDF8',
    muted: '#94A3B8',
    border: 'rgba(249, 115, 22, 0.28)',
    fontDisplay: "'Space Grotesk', 'Plus Jakarta Sans', sans-serif",
    fontSans: "'Plus Jakarta Sans', 'Inter', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'deterministic procedural canvas animation driven by FBM noise, mathematical wave harmonics, multi-layer parallax ridges, celestial sun/moon arcs, and continuous keyframe parameter tracks',
  },
  paperCut: {
    name: 'Paper-Cut Diorama (Layered Craft)',
    bg: '#F4EFE6',
    paper: '#FFFDF9',
    ink: '#1E242B',
    accent: '#E05A47',
    secondary: '#2A7B6F',
    muted: '#6E747B',
    border: 'rgba(30, 36, 43, 0.14)',
    fontDisplay: "'Fraunces', 'Playfair Display', Georgia, serif",
    fontSans: "'Plus Jakarta Sans', 'Inter', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'multi-layered physical paper-cut shadowbox diorama with deep cast drop-shadows between stacked cardstock ridges, hanging paper sun/moon on threads, origami birds, warm back-lit paper translucency, and tactile craft paper grain',
  },
  paperCard: {
    name: 'Paper Tactile (Warm Editorial)',
    bg: '#F5F1E8',
    paper: '#FFFEFB',
    ink: '#141413',
    accent: '#E4491B',
    secondary: '#2563EB',
    muted: '#66635B',
    border: 'rgba(20, 20, 19, 0.12)',
    fontDisplay: "'Instrument Serif', 'Playfair Display', Georgia, serif",
    fontSans: "'Plus Jakarta Sans', 'Inter', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'warm editorial cream paper (#F5F1E8), crisp ink typography, hand-drawn SVG diagram illustrations, torn paper cards, highlighter strokes, and tactile depth shadows',
  },
  blackNeon: {
    name: 'Cyber Neon (Dark Mode)',
    bg: '#08090C',
    paper: '#11131A',
    ink: '#F8FAFC',
    accent: '#00F0FF',
    secondary: '#A855F7',
    muted: '#94A3B8',
    border: 'rgba(0, 240, 255, 0.22)',
    fontDisplay: "'Space Grotesk', 'Inter', sans-serif",
    fontSans: "'Inter', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'deep obsidian void (#08090C), glowing cyan/violet neon laser borders, animated telemetry HUD grids, pulsing data nodes, and high-contrast cybernetic motion graphics',
  },
  minimal: {
    name: 'Clean Minimal (Swiss Grid)',
    bg: '#FAFAFA',
    paper: '#FFFFFF',
    ink: '#09090B',
    accent: '#2563EB',
    secondary: '#10B981',
    muted: '#71717A',
    border: 'rgba(9, 9, 11, 0.09)',
    fontDisplay: "'Inter', 'Helvetica Neue', sans-serif",
    fontSans: "'Inter', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'ultra-clean Swiss International Style grid, razor-sharp geometric alignment, Apple-keynote bento cards, mathematical kinetic typography, and subtle micro-shadows',
  },
  cutout: {
    name: 'Pop Cutout (Street Collage)',
    bg: '#FFE600',
    paper: '#FFFFFF',
    ink: '#0D0D0D',
    accent: '#FF2A85',
    secondary: '#00E5FF',
    muted: '#3F3F46',
    border: '#0D0D0D',
    fontDisplay: "'Syne', 'Impact', 'Arial Black', sans-serif",
    fontSans: "'Space Grotesk', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'neo-brutalist zine collage, thick 3px solid black borders, hard offset drop shadows (6px 6px 0px #0D0D0D), tilted sticker badges, halftone dots, and punchy pop-art energy',
  },
  anime: {
    name: 'Anime Blitz (Shonen Impact)',
    bg: '#0B0719',
    paper: '#161130',
    ink: '#FFFFFF',
    accent: '#FF2E63',
    secondary: '#08D9D6',
    muted: '#B8B5FF',
    border: '#FF2E63',
    fontDisplay: "'Anton', 'Syne', 'Impact', sans-serif",
    fontSans: "'Plus Jakarta Sans', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'Japanese anime impact aesthetic, radial speed-lines, diagonal slash panels, chromatic aberration accents, dramatic kanji/katakana decorative stamps, and explosive camera shakes',
  },
  glass: {
    name: 'Spatial Glass (VisionOS)',
    bg: '#0F172A',
    paper: 'rgba(255, 255, 255, 0.10)',
    ink: '#F8FAFC',
    accent: '#38BDF8',
    secondary: '#F472B6',
    muted: '#CBD5E1',
    border: 'rgba(255, 255, 255, 0.22)',
    fontDisplay: "'Plus Jakarta Sans', 'Inter', sans-serif",
    fontSans: "'Inter', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'Apple VisionOS spatial computing aesthetic, animated aurora mesh gradients, frosted glassmorphic cards with specular rim highlights, and fluid 3D parallax float',
  },
  imageStory: {
    name: 'Image Storyteller (2.5D Illustrated)',
    bg: '#08090E',
    paper: '#121521',
    ink: '#F8FAFC',
    accent: '#F59E0B',
    secondary: '#38BDF8',
    muted: '#94A3B8',
    border: 'rgba(245, 158, 11, 0.25)',
    fontDisplay: "'Instrument Serif', 'Playfair Display', Georgia, serif",
    fontSans: "'Plus Jakarta Sans', 'Inter', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'character-consistent AI-illustrated 9:16 scenes with 2.5D Ken Burns camera motion, atmospheric particle overlays, and synchronized word-by-word storytelling captions',
  },
  stickman: {
    name: 'Stickman DEMIC (Minimalist Contrast)',
    bg: '#E4DFD3',
    paper: '#EDE9DF',
    ink: '#161614',
    accent: '#D93829',
    secondary: '#6E9942',
    muted: '#4A4642',
    border: 'rgba(22, 22, 20, 0.22)',
    fontDisplay: "'Montserrat', 'Inter', 'Arial Black', sans-serif",
    fontSans: "'Inter', 'Plus Jakarta Sans', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'DEMIC-style minimalist 2D stick-figure storytelling on warm parchment (#E4DFD3) with crisp #161614 ink rigs, crimson #D93829 contrast highlights, hatched props, split-screen comparisons, and VHS rewind reveals',
  },
  fable_cutout_story: {
    name: 'Fable Cutout Story (5-Layer Storybook Diorama)',
    bg: '#161B26',
    paper: '#222A3A',
    ink: '#EAE8E0',
    accent: '#E8A849',
    secondary: '#6CA6C1',
    muted: '#B8B6AE',
    border: 'rgba(220, 218, 210, 0.35)',
    fontDisplay: "'Fraunces', 'Instrument Serif', 'Playfair Display', Georgia, serif",
    fontSans: "'Plus Jakarta Sans', 'Inter', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      '5-layer storybook cutout diorama with per-beat atmospheric palettePreset shifts (morning_pastoral, night_tragedy, stormy_maritime, feudal_noir, dusk_betrayal, dawn_redemption), ghosted far backdrops, 3-6 varied cutout cast members with crisp #DCDAD2-#EAE8E0 hairline outlines, micro-detailed props, foreground framing, and centered single-word captions',
  },
};

export const FORMAT_DIRECTIONS = {
  clay3d: `### VISUAL SYSTEM: CLAY 3D STOP-MOTION (TACTILE PLASTICINE WORLD) — CLAY REEL DIRECTOR v2
- **Coordinate System (Single Root 1080x1920 SVG)**:
  • The WHOLE reel is ONE single root \`<svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">\`.
  • Put \`<ClayDefs />\` (defining #softShadow and #blur14 filters) first inside the \`<svg>\`.
  • Outlines: \`#3E2723\`, 12-16 strokeWidth units. Specular highlights: white 45-55% ellipses offset top-left.
  • No outer HTML divs with padding or inner phone boxes — pure full-bleed SVG!
- **Clay Kit Components & Helpers (Import from './clay-kit' or use inline)**:
  • Helpers: \`prog(t, start, dur)\`, \`easeOutBack(x)\`, \`easeInOut(x)\`, \`easeOut(x)\`, \`spring(x)\`, \`rnd(i)\`, \`scroll(t, speed, tile)\`, \`drift(t, x0, speed, W, w)\`.
  • Components:
    - \`<ClayDefs />\`: Provides \`#softShadow\` and \`#blur14\`.
    - \`<ClayText x={...} y={...} size={...} fill="#FFF6E8" stroke="#3E2723">{text}</ClayText>\` (with \`paintOrder="stroke fill"\`).
    - \`<PillCaption x={...} y={...} size={...} text={keyword} pill="#E8644A" pillStroke="#8C2F1B" />\`: Coral accent pill behind the ONE keyword of the caption (teal \`#2B9891\` if the hero is reddish).
    - \`<ClayCounter x={...} y={...} label={...} p={progress} target={...} />\`: Chunky counted digits + rounded clay bar for number beats.
    - \`<WaveLayer t={t} y={...} speed={...} fill={...} stroke="#3E2723" />\`: Parallax rolling clay waves.
    - \`<GroundShadow x={...} y={...} w={...} height={...} />\`: Projected ground shadow that shrinks and fades as an airborne hero climbs.
- **Beat Choreography (Entrance, Living Hold, Exit)**:
  • Entrance (p 0.00-0.18): Hero + props pop in with overshoot: \`scale = easeOutBack(p / 0.18)\`, squash on landing (\`scaleX 1.12 / scaleY 0.88\`, settle by 0.26 via \`spring\`). Camera punch-in 1.00 -> 1.04.
  • Living Hold (p 0.18-0.82): Blinking eyes (closed 0.09s every ~2.6s, phase offset per character), breathing bob, floating props drift, cheeks/ears wiggle, clouds drift at 0.3x speed. Never a frozen hold!
  • Exit (p 0.82-1.00): Squash down + slide/whip to the next beat.
- **Tactile Clay Materiality**:
  • Multi-stop radial gradients (\`<radialGradient cx="32%" cy="26%" r="68%">\`) with bright specular highlight offset top-left, warm midtone, deep shadow bottom-right.
  • Outline: \`#3E2723\` (12-16 units).
  • Hero face: Big glossy eyes with white catchlight dots, coral \`#FF9E8A\` cheeks, simple smile, eyebrows that raise on the keyword beat.
- **Palette Moods from the Script**:
  • \`warm\`: skyTop \`#FFF3E0\`, skyBot \`#FBE8D3\`, ground \`['#E9BF9A', '#D49E76']\` (default studio diorama).
  • \`sunset\`: skyTop \`#FFE9B8\`, skyBot \`#FF9A6A\`, skyLow \`#E0627A\`, ground \`['#E9BF9A', '#D49E76']\` (epic, journeys, devotional).
  • \`cool\`: skyTop \`#E6F3FB\`, skyBot \`#BFDDF2\`, ground \`['#B3D1E6', '#8FB4D2']\` (water, tech, calm).
  • \`night\`: skyTop \`#2B2A5E\`, skyBot \`#4A3F8C\`, ground \`['#3A3A7A', '#2A2A5E']\` (space, mystery).
- **Sound (Earshot Bank IDs)**:
  • Hero land (p≈0.18): \`cut_hit/punch\` or \`knock/wood\`. Keyword pop: \`ui_pop/soft\` or \`pro_pop_in/round\`. Scene change: \`whoosh_fast/crisp\`. Counter ticks: \`mallet/glock\` rising. Insight accent: \`pluck/kalimba\`. World ambience: ocean waves, wind, or room tone.
- **Strict Zero Technical Text**: NEVER render "60 FPS", "30 FPS", "FBM", "mulberry32", "PARALLAX", "SEED", "TELEMETRY", or template names on screen.`,

  paperCut: `### VISUAL SYSTEM: PAPER-CUT SHADOWBOX DIORAMA (LAYERED CRAFT)
- **World & Background**: Warm textured archival craft paper backdrop (\`#F4EFE6\`) with subtle SVG \`feTurbulence\` paper fiber texture and warm sunlit theater lighting from top-center.
- **Multi-Layered Paper Depth**: Construct 4 to 5 overlapping paper-cut silhouette & illustrated layers (background sky/celestial disc hanging on a thin thread, distant mountain/city layer, mid-ground trees/architecture/props, foreground frame arch or hills). Every layer MUST cast a crisp depth shadow onto the layer behind it (\`drop-shadow(0 10px 16px rgba(20,18,15,0.28))\`).
- **Tactile Craft Details**: Include deckled/cut paper edges, folded origami accents, hanging paper lanterns or stars, and warm backlit paper glow.
- **Zero Technical Text**: NEVER display template names, parallax numbers, metadata tags, FPS readouts, or timer text on screen.`,

  paperCard: `### VISUAL SYSTEM: PAPER TACTILE (WARM EDITORIAL)
- **Background**: Warm cream archival paper (\`#F5F1E8\`) with subtle SVG noise grain overlay (\`opacity: 0.04\`) and subtle architectural grid lines (\`rgba(20,20,19,0.05)\`).
- **Cards & Surfaces**: Crisp ivory cards (\`#FFFEFB\`) with \`1.5px solid rgba(20,20,19,0.14)\`, rounded \`20px\` corners, and warm editorial shadows \`0 18px 40px -12px rgba(20,20,19,0.12)\`.
- **Accents**: International orange (\`#E4491B\`) and cobalt blue (\`#2563EB\`) highlighter marker sweeps behind key words, torn-paper edges, and rich hand-crafted SVG bespoke illustrations in every scene.
- **Zero Technical Text**: NEVER display template names, metadata tags, phase badges, FPS readouts, or timer text on screen.`,

  blackNeon: `### VISUAL SYSTEM: CYBER NEON (DARK NEON STAGE)
- **Background**: Deep obsidian void (\`#08090C\`) with perspective cybernetic grid lines, radial cyan/violet ambient glow orbs, and subtle CRT scanline texture.
- **Cards & Surfaces**: Dark translucent panels (\`rgba(17, 19, 26, 0.88)\`) with glowing \`1.5px solid rgba(0, 240, 255, 0.35)\` borders and neon box-shadows \`0 0 30px rgba(0, 240, 255, 0.18)\`.
- **Accents**: Electric cyan (\`#00F0FF\`), laser magenta/purple (\`#A855F7\`), and acid lime (\`#D5FF40\`) glowing SVG circuit traces, animated radar sweeps, live waveform visualizers, and holographic hero illustrations.
- **Zero Technical Text**: NEVER display template names, phase badges, FPS readouts, or timer text on screen.`,

  minimal: `### VISUAL SYSTEM: CLEAN MINIMAL (SWISS KEYNOTE BENTO)
- **Background**: Pure gallery alabaster (\`#FAFAFA\`) with ultra-crisp Swiss architectural hairlines (\`1px solid rgba(9,9,11,0.07)\`).
- **Cards & Surfaces**: Pure white bento modules (\`#FFFFFF\`) with \`1px solid rgba(9,9,11,0.09)\`, \`24px\` border-radius, and Apple-grade diffused elevation shadows \`0 20px 50px -15px rgba(0,0,0,0.07)\`.
- **Accents**: Precision royal blue (\`#2563EB\`) and emerald (\`#10B981\`) data arcs, clean geometric SVG vector illustrations, and smooth spring-driven reveals.
- **Zero Technical Text**: NEVER display template names, phase badges, FPS readouts, or timer text on screen.`,

  cutout: `### VISUAL SYSTEM: POP CUTOUT (NEO-BRUTALIST STREET COLLAGE)
- **Background**: High-voltage poster yellow (\`#FFE600\`) or contrasting pop-art split backgrounds with halftone dot patterns and bold geometric shapes.
- **Cards & Surfaces**: Stark white or hot-tinted cards with thick \`3px solid #0D0D0D\` outlines and hard unblurred offset shadows \`7px 7px 0px #0D0D0D\`.
- **Accents**: Hot magenta (\`#FF2A85\`), electric cyan (\`#00E5FF\`), jagged burst stars, and expressive street-art SVG character/object cutouts.
- **Zero Technical Text**: NEVER display template names, phase badges, FPS readouts, or timer text on screen.`,

  anime: `### VISUAL SYSTEM: ANIME BLITZ (SHONEN IMPACT & CEL-SHADED DRAMA)
- **Background**: Deep midnight indigo (\`#0B0719\`) with dynamic radiating speed-lines, diagonal manga panel splits, glowing energy auras, and floating ember/sakura particles.
- **Cards & Surfaces**: Angled slash containers (\`clipPath\` or skewed borders) with \`2px solid #FF2E63\`, glowing cyan/crimson rim lighting, and dramatic impact frames.
- **Accents**: Crimson impact (\`#FF2E63\`), cyber teal (\`#08D9D6\`), and golden aura (\`#FFE600\`), detailed anime-style SVG illustrations (expressive eyes, energy waves, cel-shaded characters & props), and punchy camera zoom-ins.
- **Zero Technical Text**: NEVER display template names, telemetry tags, phase badges, FPS readouts, or timer text on screen.`,

  glass: `### VISUAL SYSTEM: SPATIAL GLASS (VISION-OS AURORA)
- **Background**: Deep midnight slate (\`#0F172A\`) with smoothly orbiting multi-color aurora mesh gradients (sky blue \`#38BDF8\`, rose \`#F472B6\`, violet \`#818CF8\`).
- **Cards & Surfaces**: Frosted translucent glassmorphic panels (\`background: rgba(255,255,255,0.10)\`, \`backdropFilter: blur(20px)\`, \`border: 1px solid rgba(255,255,255,0.24)\`) with specular top-edge highlights and floating 3D parallax depth.
- **Accents**: Luminous gradient SVG rings, glowing glass orbs, and silky ease-out cubic motion.
- **Zero Technical Text**: NEVER display template names, phase badges, FPS readouts, or timer text on screen.`,

  procedural: `### VISUAL SYSTEM: PROCEDURAL GENERATIVE WORLD (LIVING SCENE CANVAS)
- **World & Background**: Full-bleed living landscape, coastal/ocean horizon, forest, or cosmic stage with multi-stop sky gradients, smooth multi-layer rolling horizon/wave silhouettes, and atmospheric particles.
- **Deterministic Motion**: Drive all motion smoothly from \`currentTime\` — never call \`Math.random()\` inside render.
- **Hero Subject & Environment**: Construct the exact hero subject/character/vehicle (e.g. a detailed beach car with spinning wheels and headlights, or Hanuman soaring above ocean waves) in rich multi-part SVG artwork moving naturally across the multi-layered environment.
- **STRICT ZERO HUD / ZERO TECHNICAL TEXT LAW**: NEVER render any telemetry HUD, and NEVER render technical words like \`"FBM"\`, \`"FBM × 3"\`, \`"mulberry32"\`, \`"ORGANIC SURFACE"\`, \`"PARALLAX"\`, \`"60 FPS"\`, \`"SEED"\`, \`"PHASE"\`, template names, or timer readouts anywhere on the screen!`,

  stickman: `### VISUAL SYSTEM: DEMIC STICKMAN 2D (MINIMALIST STICK-FIGURE STORYTELLING)
- **Parchment Stage & Horizon**: Warm parchment vignette backdrop (\`#E4DFD3\` to \`#C8C1B2\`), faint diagonal paper grain, crisp horizontal black ground line (\`#161614\`, 4–5px) at ~71% vertical height with subtle ground details, and cream below-ground band (\`#EDE9DF\` to \`#D6CFC0\`).
- **Base Ink Palette + Character Color Adaptation**: Default stage ink is crisp black (\`#161614\`), pure white (\`#FFFFFF\` default heads/clocks), crimson red (\`#D93829\` contrast words/highlights), and earthy terracotta (\`#C86D44\`) / sage green (\`#6E9942\`) hatched props. **CRITICAL CHARACTER ADAPTATION LAW**: Whenever the user prompt, character sheet, or story specifies distinct character colors, skin tones, crowns, garments, or signature props (e.g. a blue-skinned deity with a golden crown and flute, a superhero suit, or a colored outfit), render the character **AS AN AUTHENTIC STICKMAN RIG** (\`#161614\` ink outlines + round stickman head + articulated 2-segment stickman arms & legs) tinted/adorned with those exact requested colors, headwear, sashes, and props on the parchment stage!
- **Articulated Stick-Figure Rigs, Multi-Beat Scenes & Word-Synced Action**: 2-segment arms & legs anchored naturally to the scene, expressive eyes/brows/mouths and props that change on **EVERY** beat (\`switch (activeIdx)\`, never collapsing long audio into 3 acts!), plus word-by-word limb/gesture/expression pulses and progressive word reveals driven by \`activeBeat.words\` when audio is present. Render ONLY the skill's clean 2-line top punchline (strictly wrapped within \`x: 90..990\`, \`y: 120..260\`, max 22–26 chars/line) + short below-ground labels (\`y > 1400\`) — NEVER a full-script caption/subtitle box overlapping the stickman or overflowing outside its box!
- **Zero Cyber-Neon Backgrounds / Zero Technical Text**: Keep the warm parchment stickman stage aesthetic intact and never render debug strings (\`60 FPS\`, \`SEED\`, etc.) on screen.`,

  fable_cutout_story: `### VISUAL SYSTEM: FABLE CUTOUT STORY (5-LAYER STORYBOOK DIORAMA)
- **5-Layer Depth Stack & 6–8 Visual Elements Per Beat (Mandatory)**:
  1. **Layer 1 (Sky + Celestial Halo)**: Rich multi-stop atmospheric sky gradient matching the beat's \`palettePreset\` (\`morning_pastoral\`, \`night_tragedy\`, \`stormy_maritime\`, \`feudal_noir\`, \`dusk_betrayal\`, \`dawn_redemption\`, or custom tokens) with a radiant sun/moon celestial halo, mist bands, clouds, or stars.
  2. **Layer 2 (Ghosted Far Backdrop)**: Soft atmospheric-perspective silhouettes (distant hills, castle spires, harbor masts, village roofs, mountain ridges at 0.25–0.45 opacity).
  3. **Layer 3 (Detailed Midground Set Pieces)**: Layered architectural & natural set pieces (trees with foliage clusters, cobblestone roads, timber walls, ship hulls, bridges, glowing windows/lanterns, ground planes).
  4. **Layer 4 (Varied Cast + Micro-Detailed Props)**: Lock recurring \`cast[]\` IDs across cuts; render 3–6 varied cast silhouettes/characters (or the exact story cast) with crisp light hairline cutout outlines (\`#DCDAD2\` to \`#EAE8E0\`, \`strokeWidth="1.5"\`–\`"2.2"\`), varied heights/postures/wardrobe, plus story props with fine micro-details (folds, buckles, ripples, embers, instruments, tools).
  5. **Layer 5 (Foreground Framing + Centered Single-Word Captions)**: Edge-framing silhouettes (foliage boughs, reeds, stone arches, drifting dust/rain/snow particles) + crisp centered single-word kinetic narration captions synchronized deterministically to \`currentTime\`.
- **Dynamic Palette Shifts & Camera Variety**: Shift \`palettePreset\` across emotional turns and cycle framing (\`Wide\` establishing → \`Medium Action\` → \`Mood Cut\` close-up). Never reuse a single flat background or single-layer card across beats.
- **Zero Technical Text**: NEVER display template names, beat IDs, FPS readouts, or telemetry badges on screen.`,
};

// Merge any plug-in template manifests registered in templateManifests.js
for (const manifest of getRegisteredTemplateManifests()) {
  if (manifest.theme && !PIPELINE_A_TEMPLATES[manifest.id]) {
    PIPELINE_A_TEMPLATES[manifest.id] = manifest.theme;
  }
  if (manifest.direction && !FORMAT_DIRECTIONS[manifest.id]) {
    FORMAT_DIRECTIONS[manifest.id] = manifest.direction;
  }
}

export function pickSmartFormat(prompt = '') {
  const lower = String(prompt || '').toLowerCase();
  for (const manifest of getRegisteredTemplateManifests()) {
    if (manifest.keywordsRegex instanceof RegExp && manifest.keywordsRegex.test(lower)) {
      return manifest.id;
    }
  }
  if (/fable|parable|moral\s+story|folktale|folk\s+tale|aesop|panchatantra|allegory|once\s+upon\s+a\s+time|bedtime\s+story|fable_cutout_story/i.test(lower)) return 'fable_cutout_story';
  if (/stick[\s-]?man|stick[\s-]?figure|demic|whiteboard|doodle|perfectionist.*action|with anger/i.test(lower)) return 'stickman';
  if (/clay|claymation|plasticine|stop[\s-]?motion|3d cute|playful character/i.test(lower)) return 'clay3d';
  if (/paper[\s-]?cut|diorama|shadow\s*box|origami|layered paper/i.test(lower)) return 'paperCut';
  if (/anime|manga|shonen|samurai|ninja|mecha|katana|sakura|cyberpunk anime/i.test(lower)) return 'anime';
  if (/cyber|neon|hacker|ai\b|crypto|matrix|quantum|code|developer|futur|neural|terminal|dark mode/i.test(lower)) return 'blackNeon';
  if (/glass|spatial|vision\s?os|aurora|frosted|luxury|calm|meditat|sleep|mindful/i.test(lower)) return 'glass';
  if (/pop|street|punk|brutal|viral|hype|meme|sticker|collage|loud|energy/i.test(lower)) return 'cutout';
  if (/minimal|swiss|apple|clean|architect|design|product|metrics|saas/i.test(lower)) return 'minimal';
  return 'paperCard';
}
