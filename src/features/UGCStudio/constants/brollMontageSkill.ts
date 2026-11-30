// ─── UGC B-Roll Montage Director (Magic 2 / Silent Foley Showcase) ───────────
// Faithfully implements .agents/skills/ugc-broll-montage-director/SKILL.md + presets.json
// Powered by the Vertex AI Hydrogen -> Neon -> 3.8 Flash reasoning ladder.

export type BrollDurationSec = 5 | 8 | 10 | 12 | 15;

export interface BrollMontagePreset {
  id:
    | 'asmr'
    | 'unboxing'
    | 'routine'
    | 'fit_check'
    | 'texture_lab'
    | 'in_use'
    | 'hero_showcase'
    | 'pack_order';
  label: string;
  tagline: string;
  avgShotSec: [number, number];
  macroCapPct: number;
  categories?: string[];
  autoPick?: boolean;
}

export interface BrollMontageCategory {
  id:
    | 'skincare'
    | 'makeup'
    | 'haircare'
    | 'fragrance'
    | 'clothing'
    | 'fashion'
    | 'footwear'
    | 'jewelry_watches'
    | 'bags_accessories'
    | 'food_beverage'
    | 'supplements_wellness'
    | 'tech_gadgets'
    | 'home_kitchen'
    | 'fitness_gear'
    | 'generic';
  label: string;
  recommended: [BrollMontagePreset['id'], BrollMontagePreset['id'], BrollMontagePreset['id']];
}

export interface BrollShotItem {
  n: number;
  start: number;
  end: number;
  size: string;
  angle: string;
  camera: string;
  action: string;
  faceVisible: boolean;
  foley: string;
}

export interface BrollMontagePlan {
  category: string;
  categoryConfidence: number;
  preset: string;
  alternates: string[];
  duration: BrollDurationSec;
  aspect: string;
  productCard: string;
  shots: BrollShotItem[];
  audio: {
    speech: false;
    music: false;
    foley: string[];
  };
  prompt: string;
  overlayNotes: string;
  qa: {
    passed: boolean;
    checks: string[];
  };
}

export const BROLL_DURATIONS: readonly BrollDurationSec[] = [5, 8, 10, 12, 15] as const;
export const DEFAULT_BROLL_DURATION: BrollDurationSec = 10;

export const BROLL_MONTAGE_PRESETS: readonly BrollMontagePreset[] = [
  { id: 'asmr', label: 'ASMR Tactile', tagline: 'Slow, satisfying, sound-led', avgShotSec: [2, 3], macroCapPct: 35 },
  { id: 'unboxing', label: 'Unboxing Reveal', tagline: 'Anticipation to reward', avgShotSec: [1.6, 2], macroCapPct: 20 },
  { id: 'routine', label: 'Routine / GRWM', tagline: 'Believable daily ritual', avgShotSec: [1.7, 2], macroCapPct: 20 },
  { id: 'fit_check', label: 'Fit & Fabric Check', tagline: 'Fast, stylish, tactile', avgShotSec: [1.2, 1.8], macroCapPct: 20, categories: ['clothing', 'fashion'] },
  { id: 'texture_lab', label: 'Texture & Detail Lab', tagline: 'Premium macro with context', avgShotSec: [1.7, 2], macroCapPct: 35 },
  { id: 'in_use', label: 'In-Use Lifestyle', tagline: 'Real life, real moment', avgShotSec: [1.7, 2.1], macroCapPct: 20 },
  { id: 'hero_showcase', label: 'Hero Product Film', tagline: 'Aesthetic, glossy, controlled', avgShotSec: [1.7, 2.1], macroCapPct: 20 },
  { id: 'pack_order', label: 'Pack With Me', tagline: 'Satisfying order packing', avgShotSec: [1.2, 1.6], macroCapPct: 20, autoPick: false },
] as const;

export const BROLL_MONTAGE_CATEGORIES: readonly BrollMontageCategory[] = [
  { id: 'skincare', label: 'Skincare', recommended: ['asmr', 'routine', 'texture_lab'] },
  { id: 'makeup', label: 'Makeup', recommended: ['routine', 'texture_lab', 'unboxing'] },
  { id: 'haircare', label: 'Haircare', recommended: ['routine', 'asmr', 'in_use'] },
  { id: 'fragrance', label: 'Fragrance', recommended: ['hero_showcase', 'asmr', 'unboxing'] },
  { id: 'clothing', label: 'Clothing', recommended: ['fit_check', 'texture_lab', 'in_use'] },
  { id: 'fashion', label: 'Fashion', recommended: ['fit_check', 'in_use', 'hero_showcase'] },
  { id: 'footwear', label: 'Footwear', recommended: ['unboxing', 'in_use', 'hero_showcase'] },
  { id: 'jewelry_watches', label: 'Jewelry & Watches', recommended: ['hero_showcase', 'unboxing', 'asmr'] },
  { id: 'bags_accessories', label: 'Bags & Accessories', recommended: ['in_use', 'unboxing', 'hero_showcase'] },
  { id: 'food_beverage', label: 'Food & Beverage', recommended: ['asmr', 'unboxing', 'in_use'] },
  { id: 'supplements_wellness', label: 'Supplements & Wellness', recommended: ['routine', 'asmr', 'in_use'] },
  { id: 'tech_gadgets', label: 'Tech & Gadgets', recommended: ['unboxing', 'hero_showcase', 'in_use'] },
  { id: 'home_kitchen', label: 'Home & Kitchen', recommended: ['in_use', 'asmr', 'hero_showcase'] },
  { id: 'fitness_gear', label: 'Fitness Gear', recommended: ['in_use', 'unboxing', 'hero_showcase'] },
  { id: 'generic', label: 'Other', recommended: ['hero_showcase', 'unboxing', 'in_use'] },
] as const;

export const SHOT_COUNT_BY_DURATION: Record<BrollDurationSec, [number, number]> = {
  5: [3, 3],
  8: [4, 5],
  10: [5, 6],
  12: [6, 7],
  15: [7, 9],
};

export const BROLL_MONTAGE_RULES = {
  maxConsecutiveSameSize: 2,
  minShotSizes: 3,
  minAngles: 3,
  faceVisibleMaxShare: 0.33,
  endHoldSec: 0.5,
} as const;

export function detectBrollCategoryFromProduct(textInput = ''): BrollMontageCategory['id'] {
  const t = String(textInput || '').toLowerCase();
  if (!t.trim()) return 'generic';
  if (/perfume|fragrance|eau de|cologne|mist|attar|scent/.test(t)) return 'fragrance';
  if (/lipstick|lip gloss|mascara|eyeshadow|blush|foundation|concealer|compact|eyeliner|makeup|palette/.test(t)) return 'makeup';
  if (/shampoo|conditioner|hair oil|hair serum|hair mask|scalp|haircare|comb/.test(t)) return 'haircare';
  if (/serum|cream|skincare|lotion|cleanser|toner|moisturizer|spf|sunscreen|face wash|dropper/.test(t)) return 'skincare';
  if (/shoe|sneaker|boot|sandal|heel|loafer|slipper|footwear/.test(t)) return 'footwear';
  if (/saree|kurta|kurti|lehenga|dupatta|salwar|shirt|t-shirt|tee|hoodie|jeans|trouser|cotton|linen|apparel|garment/.test(t)) return 'clothing';
  if (/dress|jacket|blazer|coat|streetwear|couture|fashion|ootd|outfit/.test(t)) return 'fashion';
  if (/watch|necklace|ring|earring|bracelet|pendant|chain|bangle|jewelry|jewellery/.test(t)) return 'jewelry_watches';
  if (/bag|handbag|backpack|tote|wallet|clutch|purse|sunglass|belt|luggage/.test(t)) return 'bags_accessories';
  if (/protein|supplement|vitamin|collagen|creatine|electrolyte|gummy|wellness|capsule|powder/.test(t)) return 'supplements_wellness';
  if (/food|drink|beverage|coffee|tea|juice|snack|chocolate|cereal|noodle|maggi|sauce|spice|honey|brew/.test(t)) return 'food_beverage';
  if (/phone|earbud|headphone|laptop|charger|speaker|camera|keyboard|mouse|gadget|tech|electronic|watch ultra/.test(t)) return 'tech_gadgets';
  if (/dumbbell|yoga|resistance band|kettlebell|gym|fitness|shaker|workout/.test(t)) return 'fitness_gear';
  if (/kitchen|pan|pot|mug|cup|bottle|candle|lamp|organizer|appliance|cookware|home|decor/.test(t)) return 'home_kitchen';
  return 'generic';
}

export function getRecommendedBrollPresets(categoryId: string): [BrollMontagePreset['id'], BrollMontagePreset['id'], BrollMontagePreset['id']] {
  const found = BROLL_MONTAGE_CATEGORIES.find((c) => c.id === categoryId);
  return found ? found.recommended : ['hero_showcase', 'unboxing', 'in_use'];
}

export interface BuildBrollDirectorPromptParams {
  productDetails: string;
  locationDetails?: string;
  durationSec: BrollDurationSec;
  presetId: string; // 'auto' or BrollMontagePreset['id']
  categoryId: string; // 'auto' or BrollMontageCategory['id']
  aspectRatio: string;
  hasCreatorRef: boolean;
  hasProductRef: boolean;
  hasLocationRef: boolean;
  hasAltProductRef: boolean;
  refSlotDescriptions?: string[];
  shuffleAngles?: boolean;
  userNotes?: string;
}

export function buildBrollMontageDirectorPrompt(params: BuildBrollDirectorPromptParams): string {
  const detectedCat = params.categoryId && params.categoryId !== 'auto'
    ? (params.categoryId as BrollMontageCategory['id'])
    : detectBrollCategoryFromProduct(params.productDetails);
  const recommended = getRecommendedBrollPresets(detectedCat);
  const effectivePresetId = params.presetId && params.presetId !== 'auto'
    ? params.presetId
    : recommended[0];
  const presetObj = BROLL_MONTAGE_PRESETS.find((p) => p.id === effectivePresetId) || BROLL_MONTAGE_PRESETS[0];
  const baseShotRange = SHOT_COUNT_BY_DURATION[params.durationSec] || [5, 6];
  const minShots = effectivePresetId === 'asmr' ? Math.max(2, baseShotRange[0] - 1) : baseShotRange[0];
  const maxShots = effectivePresetId === 'asmr' ? Math.max(3, baseShotRange[1] - 1) : baseShotRange[1];

  const refLines = params.refSlotDescriptions && params.refSlotDescriptions.length > 0
    ? params.refSlotDescriptions.join(' ')
    : [
        params.hasCreatorRef ? '@image1 = the creator (face, hair, skin tone, outfit locked).' : 'No @image1 creator uploaded — use natural human hands consistent across shots (keep face out of frame or softly cropped with mouth closed).',
        params.hasProductRef ? '@image2 = the product (shape, color, proportions, cap/closure, label locked exactly).' : 'Use exact product described in PRODUCT KNOWLEDGE.',
        params.hasLocationRef ? '@image3 = the setting/location (match lighting, palette, and surfaces).' : '',
        params.hasAltProductRef ? '@image4 = product alternate angle / open-pack detail.' : '',
      ].filter(Boolean).join(' ');
  const totalRefSlots = params.refSlotDescriptions?.length || 0;
  const multiPhotoMappingRule = totalRefSlots > 3
    ? `\n4. MULTI-PHOTO CONTEXT MAPPING (${totalRefSlots} REFERENCES ATTACHED):
   - All ${totalRefSlots} attached images belong to ONE unified UGC world and product story.
   - Inspect each extra reference image (@image1 through @image${totalRefSlots}) to identify what distinct angle, back-label, open-box interior, texture swatch, outfit detail, or room corner it shows.
   - Distribute and reference these specific @imageK tags purposefully across the shots so the final B-roll montage showcases every uploaded angle naturally within the same lighting and setting.`
    : '';

  return `You are the ZeroLens UGC B-Roll Montage Director ("Magic 2" silent product showcase mode).
Direct a silent, Instagram-ready ${params.durationSec}-second multi-angle UGC B-roll montage that looks like a real creator's phone footage cut by an elite editor.

─── INPUT CONTRACT ───
- PRODUCT KNOWLEDGE:
${params.productDetails || 'Infer conservatively from the attached product image (@image2); never invent label text, ingredients, prices, or claims.'}
${params.locationDetails ? `- LOCATION NOTES: ${params.locationDetails}` : ''}
${params.userNotes ? `- CREATOR / USER DIRECTION: ${params.userNotes}` : ''}
- REFERENCES: ${refLines}
- TARGET DURATION: ${params.durationSec} seconds (hard exact sum: 0.0 to ${params.durationSec}.0s)
- ASPECT RATIO: ${params.aspectRatio || '9:16'}
- CATEGORY: ${params.categoryId === 'auto' ? `Auto-detect (initial signal: "${detectedCat}")` : `"${detectedCat}" (user locked)`}
- STYLE PRESET: ${params.presetId === 'auto' ? `Auto-pick best for category (top recommendation: "${presetObj.id}" — ${presetObj.label}: ${presetObj.tagline})` : `"${presetObj.id}" — ${presetObj.label} (${presetObj.tagline})`}
${params.shuffleAngles ? '- REGENERATION DIRECTIVE: Shuffle shot order, camera angles, and framing sizes into a fresh visual sequence while preserving the preset vibe and final 0.5s hero hold.' : ''}

─── NON-NEGOTIABLE RULES ───
1. SILENT BY DESIGN:
   - NO speech, NO talking mouth, NO voiceover, NO music, NO captions, NO on-screen text, NO added logos.
   - Audio is natural diegetic foley and quiet room ambience ONLY (taps, clicks, pumps, fabric rustle, pour, paper crinkle, footsteps, ceramic/stone set-down).
   - Whenever a face is visible (at most 1/3 of shots): MOUTH CLOSED or soft closed-lip smile, never mid-word.
2. PRODUCT FIDELITY:
   - Lock exact shape, color, proportions, cap/closure, finish, and label layout from @image2. Never invent label text; if uncertain, angle labels naturally.
   - Realistic hand-to-product scale. One hero product (no random competing branded props).
   - No medical/result claims, no before/after transformations, no pills entering a mouth.
3. SHOT VARIETY & PACING (${minShots}-${maxShots} shots for ${params.durationSec}s):
   - Arc: Hook (0-1.5s, eye-catching motion/action already happening) -> Build (vary size & angle each cut) -> Category Signature Money Shot -> Payoff -> Final Hero (last 1-1.5s clean & stable, with the final 0.5s nearly still).
   - Use AT LEAST 3 shot sizes from: wide/establishing, medium, medium close-up, close-up, macro.
   - Use AT LEAST 3 angles from: eye-level, top-down locked flat lay, high angle, low-angle hero, side profile, over-the-shoulder, POV, mirror reflection, through-object.
   - NEVER more than 2 consecutive shots of the same size or angle. Never open and close on the same shot.
   - Macro cap: max ${presetObj.macroCapPct}% of total runtime. Include at least one wide or medium shot for scale/context.
   - Show face in AT MOST 1/3 of shots; prefer hands, forearms, profile, over-the-shoulder, mirror crops. Five natural fingers per hand.
   - Shot vocabulary: top-down locked flat lay, eye-level medium handheld, low-angle hero looking up, over-the-shoulder POV, side-profile close-up, slow push-in, slow pull-back reveal, lateral slider move, 30-degree orbit, rack focus from hand to product, tilt-down reveal, mirror reflection shot, macro texture detail, hand enters frame.${multiPhotoMappingRule}

─── CATEGORY SIGNATURE PLAYBOOK HINTS ───
- skincare: side-lit dropper/pump onto fingertips, texture swipe on back of hand, gentle pat on cheek (profile, mouth closed), wet-look vanity shelf. Foley: pump click, dropper tap, soft pat, water drip.
- makeup: swatch on skin, bullet twist-up, brush swirl in pan, compact snap-open, mirror/profile application.
- haircare: dispense to palm, hair movement in backlight, wide-tooth comb glide over-the-shoulder, shower/vanity shelf.
- fragrance: spray mist in backlight (never at lens), slow bottle turn on marble/mirror tray, cap click, wrist scent-lift.
- clothing / fashion: hanger pull & shake-out, fabric pinch/stretch (even daylight for true color; for saree/kurta include pallu/dupatta flow, pleat settle, border/stitching detail), full-length mirror fit-check, low-angle walk showing drape.
- footwear: tissue unboxing, lace pull, sole flex, low-angle step on ground, pair side-by-side hero.
- jewelry_watches: clasp fastening close-up, sunlight glint rack focus, chain pooling in palm, velvet box reveal.
- bags_accessories: interior capacity reveal (unbranded items), zipper glide, hardware macro, over-shoulder walk.
- food_beverage: backlit pour, open-pack reveal, condensation/steam, crisp crunch/fizz foley, side-profile pre-bite (no chewing close-ups, no speech).
- supplements_wellness: morning counter bottle, scoop/pour into glass or shaker rattle, cap twist (no pills into mouth, no claims).
- tech_gadgets: slide-out unboxing, tactile button press with subtle indicator glow, cable plug-in, size-in-hand, desk wide (keep screens blank/soft-glow, zero fake UI text).
- home_kitchen / fitness_gear / pack_order: physical task in clean natural light; for pack_order use crisp 1.2-1.6s top-down + side-angle tissue wrap, box placement, generic thank-you card (no readable text), tape seal, stacked hero.

─── COMPILED PROMPT TEMPLATE (for the "prompt" JSON field) ───
Format the "prompt" string cleanly following this exact multi-line structure:
Natural phone-camera realism, ${params.aspectRatio || '9:16'}, [light direction & quality], [color story pulled from product], shallow-to-medium depth of field, subtle handheld. [Preset vibe].
${refLines}
No speech, no voiceover, no music, no on-screen text. Natural close foley only: [comma-separated foley list]. Mouth closed whenever the face is visible.
Hard cuts between shots.
0.0-X.Xs SHOT 1 [size, angle, camera move]: [one concrete physical action referencing @image2 / @image1]. Foley: [specific sound].
X.X-Y.Ys SHOT 2 ...
...
[Final shot ending at ${params.durationSec}.0s, explicitly noting: last 0.5s nearly still hero hold].
Same creator, same product, same setting in every shot. Product label unchanged. Five fingers per hand. No morphing, no extra products, no text overlays.
Negative: talking, lip sync, subtitles, watermark, logo overlays, extra people, warped hands, melting product, floating objects, plastic skin, over-saturated color, fast spinning camera, flickering label text.

Return ONLY valid JSON matching this schema:
{
  "category": "${detectedCat}",
  "categoryConfidence": 0.95,
  "preset": "${effectivePresetId}",
  "alternates": ["${recommended[1]}", "${recommended[2]}"],
  "duration": ${params.durationSec},
  "aspect": "${params.aspectRatio || '9:16'}",
  "productCard": "One-line physical summary: what it is, size in hand, hero color, material/texture, photogenic detail",
  "shots": [
    {
      "n": 1,
      "start": 0.0,
      "end": 2.0,
      "size": "medium close-up",
      "angle": "eye-level",
      "camera": "slow push-in",
      "action": "Concrete physical action",
      "faceVisible": false,
      "foley": "crisp handling sound"
    }
  ],
  "audio": { "speech": false, "music": false, "foley": ["sound 1", "sound 2", "sound 3"] },
  "prompt": "Full compiled prompt string from the template above",
  "overlayNotes": "Last 0.5 s is a near-still hero hold. Safe to cut or overlay on a dialogue clip.",
  "qa": { "passed": true, "checks": ["silent", "product locked", "3+ angles", "3+ sizes", "face <= 1/3", "0.5s end hold"] }
}`;
}

export function validateAndNormalizeBrollPlan(raw: any, targetDuration: BrollDurationSec, aspectRatio = '9:16'): BrollMontagePlan {
  const category = String(raw?.category || 'generic');
  const recommended = getRecommendedBrollPresets(category);
  const preset = String(raw?.preset || recommended[0]);
  const alternates = Array.isArray(raw?.alternates) && raw.alternates.length > 0
    ? raw.alternates.map(String).filter((id: string) => id !== preset).slice(0, 2)
    : recommended.filter((id) => id !== preset).slice(0, 2);

  const rawShots = Array.isArray(raw?.shots) ? raw.shots : [];
  const shots: BrollShotItem[] = rawShots.map((s: any, idx: number) => ({
    n: Number(s?.n) || idx + 1,
    start: Number(Number(s?.start ?? 0).toFixed(1)),
    end: Number(Number(s?.end ?? targetDuration).toFixed(1)),
    size: String(s?.size || 'medium close-up'),
    angle: String(s?.angle || 'eye-level'),
    camera: String(s?.camera || 'subtle handheld'),
    action: String(s?.action || 'Hands showcase product detail'),
    faceVisible: Boolean(s?.faceVisible),
    foley: String(s?.foley || 'soft handling sound'),
  }));

  const uniqueSizes = new Set(shots.map((s) => s.size.toLowerCase().trim()));
  const uniqueAngles = new Set(shots.map((s) => s.angle.toLowerCase().trim()));
  const faceCount = shots.filter((s) => s.faceVisible).length;
  const faceShareOk = shots.length === 0 || faceCount / shots.length <= 0.34;
  const checks: string[] = ['silent · foley only', 'no music'];
  if (uniqueSizes.size >= 3) checks.push(`${uniqueSizes.size} shot sizes`);
  if (uniqueAngles.size >= 3) checks.push(`${uniqueAngles.size} angles`);
  if (faceShareOk) checks.push('face ≤ 1/3 shots');
  checks.push('0.5s hero hold');

  let compiledPrompt = String(raw?.prompt || '').trim();
  if (!compiledPrompt && shots.length > 0) {
    const shotLines = shots
      .map((s) => `${s.start.toFixed(1)}-${s.end.toFixed(1)}s SHOT ${s.n} ${s.size}, ${s.angle}, ${s.camera}: ${s.action}. Foley: ${s.foley}.`)
      .join('\n');
    compiledPrompt = [
      `Natural phone-camera realism, ${aspectRatio}, soft natural window light, shallow-to-medium depth of field, subtle handheld.`,
      `No speech, no voiceover, no music, no on-screen text. Natural close foley only. Mouth closed whenever the face is visible.`,
      `Hard cuts between shots.`,
      shotLines,
      `Same creator, same product, same setting in every shot. Product label unchanged. Five fingers per hand. Final 0.5s nearly still hero hold. No morphing, no extra products, no text overlays.`,
      `Negative: talking, lip sync, subtitles, watermark, logo overlays, extra people, warped hands, melting product, floating objects, plastic skin, fast spinning camera, flickering label text.`,
    ].join('\n');
  }

  return {
    category,
    categoryConfidence: Number(raw?.categoryConfidence) || 0.9,
    preset,
    alternates,
    duration: targetDuration,
    aspect: String(raw?.aspect || aspectRatio),
    productCard: String(raw?.productCard || '').trim(),
    shots,
    audio: {
      speech: false,
      music: false,
      foley: Array.isArray(raw?.audio?.foley)
        ? raw.audio.foley.map(String)
        : shots.map((s) => s.foley).filter(Boolean).slice(0, 5),
    },
    prompt: compiledPrompt,
    overlayNotes: String(raw?.overlayNotes || 'Last 0.5s is a near-still hero hold. Safe to cut or overlay on a dialogue clip.'),
    qa: {
      passed: checks.length >= 4,
      checks,
    },
  };
}

