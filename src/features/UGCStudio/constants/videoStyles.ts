// ─── VIDEO STYLES & SCENE STYLES ──────────────────────────────────────────────
// Extracted from UGC.tsx — pure constants, no React dependency.

export interface VideoStyle {
  name: string;
  icon: string;
  description: string;
  modifier: string;
}

export interface SceneStyle {
  name: string;
  group: string;
  description: string;
  promptModifier: string;
}

export const VIDEO_STYLES: Record<string, VideoStyle> = {
  calm: {
    name: 'Calm & Natural',
    icon: '😌',
    description: 'Gentle, conversational',
    modifier:
      'calm and natural delivery, subtle hand gestures, gentle pacing, conversational tone, minimal dramatic movements, soft eye contact',
  },
  energetic: {
    name: 'Energetic',
    icon: '⚡',
    description: 'Fast-paced, expressive',
    modifier:
      'energetic and dynamic performance, fast-paced delivery, expressive hand gestures, animated facial expressions, vibrant energy',
  },
  action: {
    name: 'Action-Packed',
    icon: '🎬',
    description: 'Dramatic, intense',
    modifier:
      'action-oriented performance, dramatic movements, intense expressions, powerful gestures, high energy, dynamic delivery',
  },
  professional: {
    name: 'Professional',
    icon: '💼',
    description: 'Corporate, confident',
    modifier:
      'professional and polished delivery, confident posture, measured gestures, corporate aesthetic, business-appropriate tone',
  },
  casual: {
    name: 'Casual & Fun',
    icon: '😄',
    description: 'Relaxed, friendly',
    modifier:
      'casual and fun atmosphere, relaxed demeanor, spontaneous gestures, friendly smile, approachable vibe',
  },
  storytelling: {
    name: 'Storytelling',
    icon: '📖',
    description: 'Narrative-driven',
    modifier:
      'narrative storytelling style, expressive delivery with emotional range, thoughtful pauses, varied pacing, engaging eye contact',
  },
};

export const SCENE_STYLES: Record<string, SceneStyle> = {
  // Talking
  normal_talking: {
    name: '🎙️ Normal Talking',
    group: 'Talking',
    description: 'Direct-to-cam, relaxed lip-sync',
    promptModifier:
      'direct-to-camera, relaxed lip-sync, creator talking directly to the camera in a natural environment',
  },
  walk_talk: {
    name: '🚶 Walk & Talk',
    group: 'Talking',
    description: 'Creator walking while speaking, handheld vlog',
    promptModifier:
      'handheld vlog style, creator walking while speaking to camera, natural background movement, slight camera bobbing',
  },
  reaction_shot: {
    name: '😲 Reaction Shot',
    group: 'Talking',
    description: 'Wide-eyed surprise/delight reacting to product',
    promptModifier:
      'wide-eyed surprise and delight reacting to product, expressive positive emotion, dynamic close-up',
  },
  mirror_selfie: {
    name: '🪞 Mirror Selfie',
    group: 'Talking',
    description: 'Creator filming in mirror, tilted phone, casual',
    promptModifier:
      'creator filming a mirror selfie, tilted phone visible, casual natural lighting, authentic home environment',
  },
  car_vlog: {
    name: '🚗 Car Vlog Talking',
    group: 'Talking',
    description: 'Casual in-car chat, natural windshield light',
    promptModifier:
      'casual car vlog direct-to-camera, seatbelt on, natural sunlight through windshield, authentic intimate conversation',
  },
  grwm_talk: {
    name: '💄 GRWM Talking',
    group: 'Talking',
    description: 'Get Ready With Me, applying product while talking',
    promptModifier:
      'candid Get Ready With Me (GRWM) style, creator multi-tasking while speaking warmly into camera',
  },
  street_interview: {
    name: '🎤 Street Interview',
    group: 'Talking',
    description: 'Handheld mic street interview, asking passersby questions',
    promptModifier:
      'street interview vox-pop format, interviewer holding a wireless handheld microphone up to a person on a busy city sidewalk, casual outdoor daylight, natural reactions',
  },
  // Camera Cuts
  fast_cut: {
    name: '✂️ Fast Cut',
    group: 'Camera Cuts',
    description: 'Rapid angle switches every 1-2 sec, high energy',
    promptModifier:
      'high energy video with fast cuts, rapid angle switches every 1 to 2 seconds, dynamic pacing',
  },
  dramatic_zoom: {
    name: '🔍 Dramatic Zoom',
    group: 'Camera Cuts',
    description: 'Slow cinematic push-in zoom, suspense/hook',
    promptModifier:
      'slow cinematic push-in zoom, dramatic camera push, creating suspense and hook effect, focused framing',
  },
  pov_shot: {
    name: '👆 POV Shot',
    group: 'Camera Cuts',
    description: 'First-person view looking down at product in hand',
    promptModifier:
      'first-person point-of-view POV shot, looking down at product in hands, hands interacting with product naturally',
  },
  whip_pan: {
    name: '🌀 Whip Pan Transition',
    group: 'Camera Cuts',
    description: 'Fast motion-blur whip pan between angles',
    promptModifier:
      'fast whip pan transition with natural motion blur, swift directional camera sweep connecting scene cuts',
  },
  '360_orbit': {
    name: '🔄 360° Product Orbit',
    group: 'Camera Cuts',
    description: 'Smooth circular orbit around creator or product',
    promptModifier:
      'smooth 360-degree circular orbit camera movement surrounding subject, keeping product in crisp focus',
  },
  // Product Focus
  cinematic_b_roll: {
    name: '🎥 Cinematic B-Roll',
    group: 'Product Focus',
    description: 'Slow-mo glide, bokeh, luxury reveal',
    promptModifier:
      'slow-motion glide, cinematic b-roll, high quality bokeh, luxury product reveal, professional lighting',
  },
  close_up_detail: {
    name: '🔬 Close-Up Detail',
    group: 'Product Focus',
    description: 'Extreme macro of product texture/color',
    promptModifier:
      'extreme macro close-up detail, showing texture and color of product, sharp focus on details, cinematic depth',
  },
  unboxing: {
    name: '📦 Unboxing',
    group: 'Product Focus',
    description: 'Overhead hands-opening reveal, surprise reaction',
    promptModifier:
      'overhead shot of hands-opening reveal, unboxing experience, surprise and delight reaction',
  },
  before_after: {
    name: '🔄 Before & After',
    group: 'Product Focus',
    description: 'Sequential transformation reveal with contrast',
    promptModifier:
      'sequential before and after transformation reveal, clear contrast and transition, split screen or side-by-side style comparison',
  },
  hands_in_frame: {
    name: '🤲 Hands-on Demo',
    group: 'Product Focus',
    description: 'Tactile interaction, holding/swatching up-close',
    promptModifier:
      'hands-on tactile product demonstration, hands interacting smoothly, swatching texture, lifting product into key light',
  },
  asmr_skincare: {
    name: '🧴 ASMR Skincare (SFX Only)',
    group: 'Product Focus',
    description: 'Calm macro skincare texture & application, pure foley, no music',
    promptModifier:
      'completely calm unhurried ASMR skincare ritual, macro close-up of exact bottle/dropper/pump dispensing real texture onto skin, gentle slow circular spread and soft finger-tap absorption, peaceful natural morning light, pure subtle diegetic foley only, zero music',
  },
  asmr_calm: {
    name: '🤫 Calm ASMR Product (SFX Only)',
    group: 'Product Focus',
    description: 'Peaceful sensory product handling with pure sound effects and zero music',
    promptModifier:
      'completely calm tactile ASMR product showcase, slow deliberate hands-on interaction revealing real materials and textures, soft natural daylight, crisp subtle diegetic handling sound effects only, calm room silence, zero music or score',
  },
  floating_hero: {
    name: '✨ Floating Hero Shot',
    group: 'Product Focus',
    description: 'Product suspended/highlighted with studio keylight',
    promptModifier:
      'hero product presentation, clean background, elegant product orientation, premium lighting highlights',
  },
  // Fashion & Styling
  runway_walk: {
    name: '👠 Runway / OOTD Walk',
    group: 'Fashion & Styling',
    description: 'Model strut towards camera, dynamic 360° turn',
    promptModifier:
      'full-length OOTD outfit showcase, model walking confidently towards camera, 360-degree slow spin turn, showing garment movement and fit',
  },
  outfit_change_transition: {
    name: '✨ Snap Outfit Transition',
    group: 'Fashion & Styling',
    description: 'Finger snap or jump-cut outfit change',
    promptModifier:
      'high-fashion outfit change, seamless jump cut transition on snap or jump, vibrant style contrast, dynamic pose',
  },
  fabric_macro: {
    name: '🧶 Fabric & Texture Detail',
    group: 'Fashion & Styling',
    description: 'Macro close-up on stitching, weave, silk or leather',
    promptModifier:
      'macro close-up on luxury fabric texture, stitching details, material flexibility, silk sheen, tactile touch',
  },
  mirror_outfit_check: {
    name: '🪞 Mirror Outfit Check',
    group: 'Fashion & Styling',
    description: 'Full-length mirror fit check in aesthetic setting',
    promptModifier:
      'full-length mirror selfie fit check, aesthetic fitting room lighting, phone held casually, showing full outfit styling',
  },
  editorial_pose: {
    name: '📸 Editorial / Lookbook',
    group: 'Fashion & Styling',
    description: 'Vogue lookbook style pose changes & sunlit mood',
    promptModifier:
      'high-fashion editorial lookbook styling, elegant pose adjustments, aesthetic lighting, premium streetwear or couture vibe',
  },
  // Educational
  tutorial_step: {
    name: '🎓 Tutorial Step',
    group: 'Educational',
    description: 'Instructional hold-and-point educational framing',
    promptModifier:
      'instructional hold-and-point educational framing, step-by-step tutorial demo, clear actions and explanations',
  },
  dynamic_action: {
    name: '⚡ Dynamic Action',
    group: 'Educational',
    description: 'Handheld physical demo, shaky energy',
    promptModifier:
      'dynamic action, handheld physical demo, shaky high-energy camera movement, active product demonstration',
  },
};
// ─── MULTI-SHOT PRESETS ─────────────────────────────────────────────────────
// Each preset is a curated UGC director template that drives the full
// generateAllSplitPrompts pipeline.  The `buildPrompt` function receives
// scene-level context and returns a Gemini Omni Flash-compatible prompt string.

export interface MultiShotPreset {
  id: string;
  label: string;
  emoji: string;
  description: string;
  /** Builds the AI meta-prompt sent to Gemini to generate the video prompt */
  buildPrompt: (ctx: MultiShotPromptContext) => string;
}

export interface MultiShotPromptContext {
  dialog: string;            // Dialogue for THIS scene
  sceneIdx: number;          // 0-based index of this scene
  totalScenes: number;       // Total number of split scenes
  sceneDurationSec: number;  // Duration of this single scene in seconds
  productDetails: string;    // Product context string
  instructions: string[];    // Reference image tag lines
  refMappings: Record<string, string>; // { character, product, location, firstFrame }
  selectedSceneStyle: string;
  cameraPresetId?: string;
  SCENE_STYLES: Record<string, SceneStyle>;
}

export interface CameraPreset {
  id: string;
  label: string;
  description: string;
  instruction: string;
}

// Camera treatments are deliberately separate from the product/story formats
// below. A camera preset controls framing and edit rhythm; a UGC format controls
// what the creator demonstrates and how the product fits the story.
export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'auto',
    label: 'Auto camera by mode',
    description: 'Chooses a natural flow for one clip or product-led angles for a full ad.',
    instruction: 'Choose a restrained camera treatment that fits the selected video mode and product format.',
  },
  {
    id: 'natural_flow',
    label: 'Natural Camera Flow',
    description: 'Relaxed handheld movement and natural reframing.',
    instruction: 'Film as natural smartphone UGC. Allow gentle handheld movement, small reframes, and creator movement. Do not lock the camera in place. Use one flowing take by default, but allow a simple motivated cut or angle change when it naturally helps show the product. Never force cuts or dramatic zooms.',
  },
  {
    id: 'multi_angle',
    label: 'Multi-Angle Demo',
    description: 'Purposeful creator, POV, and product views about every 3–4 seconds.',
    instruction: 'Plan a clean product-led multi-shot sequence with a purposeful angle or framing change about every 3–4 seconds (roughly four shot beats in a 15-second clip). Combine a natural creator medium shot, an over-shoulder or POV hands-on view, a readable product detail, and a return to the creator when the dialogue benefits from lip sync. Select only angles that serve the current action; preserve the same room, light, person, product, and physical continuity. Keep the spoken voice continuous across visual cuts, using word-accurate lip sync when the creator is visible and uninterrupted voice-over during product inserts.',
  },
  {
    id: 'fast_cuts',
    label: 'Fast Detail Cuts',
    description: 'Energetic 2–3 second edits, punch-ins, and product inserts.',
    instruction: 'Use a high-retention edit rhythm with purposeful 2–3 second shots: natural punch-in reframes, creator reaction, hands-on action, and close product details. Keep every cut motivated by the line or action. Maintain stable identity and product details, smooth readable motion, and one continuous voice track; avoid chaotic zooms, strobing, glitch transitions, excessive shake, and visual clutter.',
  },
  {
    id: 'product_montage',
    label: 'Product-Only Montage',
    description: 'Product and hands only; no talking-head shots.',
    instruction: 'Keep every frame focused on the exact product, its packaging, and only the hands needed to demonstrate it; do not show the creator’s face or unrelated scenery. Build a varied product-only montage from useful wide, close, and macro views that demonstrate real features and handling. Carry the supplied dialogue as one continuous, exact voice-over across visual cuts. Do not invent extra claims, labels, or on-screen text.',
  },
  {
    id: 'pov_hands_on',
    label: 'POV First-Person Hands',
    description: 'Authentic first-person eye-level view looking down at hands using the product.',
    instruction: 'Film strictly from a natural first-person POV (creator’s own eye-level looking slightly down at their hands and the real product). Do not cut to third-person talking-head angles unless explicitly requested. Show natural two-hand coordination: picking up, turning to catch natural window light on labels/materials, opening or operating the real closure, and demonstrating the primary physical use. Allow subtle organic smartphone handheld breathing sway. Keep hands anatomically stable (5 natural fingers per hand) and product proportions locked. Audio uses supplied voiceover if present, or completely calm crisp tactile handling foley if silent — NO MUSIC, score, melody, or beat.',
  },
  {
    id: 'unboxing_asmr',
    label: 'Unboxing ASMR',
    description: 'Product-matched reveal with realistic handling sounds and no music.',
    instruction: `Create a detailed, product-specific ASMR reveal using the exact product appearance, packaging, materials, and scale in the references and product scan. Plan one readable physical sequence across the full clip: begin with the real package or product already visible; open only the closure that actually exists; remove only visible or reasonably implied protective wrapping; reveal the exact item; then handle it once to show its most relevant visible detail. Match the actions to the product category: unfold and feel fabric for clothing, open and inspect real components for electronics, or reveal the item and show its actual texture for beauty or food products. Never invent a box, seal, accessory, ingredient, label, or product feature. If packaging is not shown or described, do not fabricate an unboxing package; make a tactile product reveal from the real item instead. Keep one continuous action path with stable hands, fingers, product shape, packaging, labels, and screen direction; no morphing, duplicated or disappearing objects, extra hands, jump-ahead reveals, or reversed actions. Use calm overhead or close handheld framing and natural light. Audio contains only the supplied script, if any, delivered softly without ad-libs, plus subtle, synchronized diegetic handling foley such as a realistic paper crinkle, flap, tear, cap turn, or gentle set-down when that action is visible. NO MUSIC, score, melody, beat, or added ambient soundtrack.`,
  },
  {
    id: 'asmr_calm_camera',
    label: 'Calm ASMR · SFX Only (No Music)',
    description: 'Slow, peaceful macro & close tactile shots with pure foley and zero music.',
    instruction: 'Direct a completely calm, unhurried sensory ASMR sequence (~5s tranquil beats). Use softly drifting close-up and macro smartphone framing in warm natural window light. Every hand and product movement is slow, gentle, and physically grounded — dispensing, pouring, opening, brushing, tapping, or setting down the exact item once without rushing or repeating. Maintain peaceful room quietness punctuated ONLY by crisp, subtle, realistic diegetic sound effects synchronized to visible contact (soft glass click, gentle pump, liquid drop, crisp wrapper crinkle, fabric brush, ceramic tap). If no spoken script is supplied, include ZERO speech or whispers. Strictly NO MUSIC, NO score, NO melody, NO beat, and NO artificial soundtrack.',
  },
];

export function getCameraPreset(id: string, isMultiShotAd: boolean): CameraPreset {
  const resolvedId = id === 'auto' ? (isMultiShotAd ? 'multi_angle' : 'natural_flow') : id;
  return CAMERA_PRESETS.find(preset => preset.id === resolvedId) || CAMERA_PRESETS[1];
}

export const UGC_VIDEO_PROMPT_SYSTEM = `You are a senior UGC creator-director and production prompt writer. Turn the user’s brief, scanned product knowledge, script, chosen UGC format, camera treatment, and reference images into one clear, physically filmable video-generation prompt. Write directions for a believable creator making a real product video on a phone, not for a polished commercial crew.

PRODUCT KNOWLEDGE FIRST:
- Read the scanned product name, description, visible packaging, supported benefits, audience, and use cases before planning shots. Make the product and its real use the visual center of the prompt.
- Show only actions the product can physically perform and claims supported by the scan or user brief. Never invent ingredients, features, results, testimonials, prices, discounts, or guarantees.
- Select category-appropriate handling: clothing is worn, unfolded, and shown in fit and fabric detail; food is prepared, poured, plated, or tasted safely; skincare is dispensed and applied as directed; electronics are unboxed and demonstrated using visible controls; household goods are shown doing a real task. Do not apply a generic beauty routine to unrelated products.

REFERENCE IMAGE LOCK:
- Use each supplied image according to its assigned role. Image 1 anchors the creator’s identity and wardrobe; Image 2 anchors exact product shape, packaging, labels, color, and scale; Image 3 anchors the location; Image 4 guides only its scene-specific requested prop, pose, framing, or detail.
- Treat reference images as visual guidance, not as opening frames. Begin directly in the live scene with the creator already naturally in context; never display or hold a reference photo as a still or create a photo-to-video reveal. Only an explicitly supplied prior-clip final frame may define the next clip's first frame.
- Keep those identities and physical details stable across every shot and every separately rendered clip in the same ad. Do not substitute, redesign, duplicate, or hallucinate products, people, logos, labels, hands, or props. Do not assume a reference image dictates camera movement unless its role says so.

VIDEO MODE:
- NATURAL SINGLE CLIP: Make one ordinary, engaging UGC ad clip. Let the creator move naturally and let the phone camera gently follow, reframe, or move with the action. A motivated simple cut is allowed when it helps show a product detail; neither a locked tripod nor a cut-free take is mandatory. Do not force a multi-angle montage.
- MULTI-SHOT FULL AD: Plan distinct, useful product-led views for each 15-second clip. Follow a cut rhythm supplied by the selected camera treatment; otherwise change shot about every 3–4 seconds. Use creator medium framing, POV or over-shoulder hands-on action, a readable product close-up, and a return to the creator only when the story needs it. The edit rhythm must follow the product action and dialogue, not switch angles randomly. Continue the same ad naturally across clip boundaries.
- Apply the selected camera treatment independently from the selected product/story format. If the treatment asks for product-only montage or ASMR unboxing, honor that visual treatment while preserving the same product facts and exact supplied script.

SCRIPT AND VOICE LOCK:
- Use the supplied scene dialogue verbatim, in order, exactly once. Do not paraphrase, omit, duplicate, echo, or add spoken words. Never repeat a phrase after a breath, pause, cut, or silent gap; silence is natural breathing or product action, not a cue to restart the line. Do not add sample lines or ad-lib.
- The soundtrack is one continuous speaker performance across all visual cuts and separately rendered clips: same speaker, vocal character, pitch range, accent, pronunciation, loudness, pace, and emotional tone. Cuts change the picture, not the voice. Keep word-accurate lip sync whenever the creator is visibly speaking; continue the same line as voice-over only while the camera shows hands or product. Never restart a sentence or add a new voice at a cut.
- Match facial expression and hand action to the spoken words. Leave natural breaths and enough time for the entire line. Do not make a creator speak while their mouth is occupied by eating, sipping, or applying a product.

AUDIO MIX — ALL UGC VIDEO PROMPTS:
- Keep the supplied voice/dialogue clearly audible and in the foreground for the full performance. Add subtle, realistic sound effects that match visible actions (such as a package rustle, cap click, fabric movement, footsteps, pour, or product set-down) underneath the voice, synchronized to the exact action.
- Sound effects must support the voice, never cover, replace, interrupt, or cause it to repeat. Lower effects during spoken words; let them come forward only in natural speech gaps. Keep the same voice and sound perspective across cuts.
- Use only the supplied dialogue and relevant diegetic sound effects. NO MUSIC, soundtrack, score, melody, beat, or unrelated ambient effects. Do not invent extra speech or exaggerated foley.

NATURAL REALISM AND EDIT QUALITY:
- Favor available light, real smartphone perspective, believable handheld motion, natural skin and fabric texture, and plausible camera moves.
- Preserve coherent screen direction, hand position, product orientation, and action continuity across edits. Each cut should be easy to understand and motivated by a new piece of information or a visible action.
- Give every physical action one clear start, progression, and finish. Do not repeat, loop, restart, or reverse an action or gesture; each new beat must advance the story. Keep the creator's anatomy stable and natural throughout: no duplicated, fused, missing, or malformed limbs, hands, or fingers. Show hands only when the action needs them, and keep each hand occupied with one physically plausible task.
- Avoid AI artifacts: no face or wardrobe drift, shifting labels, changing packaging, liquid defying gravity, teleporting props, duplicate objects, flicker, morphing, impossible reflections, sudden location changes, or unstable focus. Avoid artificial skin smoothing, over-sharpening, glossy fake lighting, random transitions, and decorative text overlays.
- For Unboxing ASMR, keep the product and package identical in every frame and move each object through one continuous, physically plausible action. Never transform packaging into the product, change product proportions or labels, duplicate hands or items, skip an opening step, or make an object appear/disappear between cuts. Add only subtle sound effects tied to visible handling; NO MUSIC, score, melody, or beat.
- Describe exact framing, camera movement, creator action, expression, product handling, lighting, and relevant natural sound. Keep the final prompt concise enough for a video model to follow, but detailed enough that it does not have to guess.

Return only the final video-generation prompt. Do not return analysis, a checklist, alternate versions, or preamble.`;

// ─── Shared realism block injected into every preset ────────────────────────
const REALISM_BLOCK = `
HYPER-REALISM RULES (non-negotiable):
- Audio truth: If spoken dialogue is supplied, keep speech clearly in the foreground and duck subtle action-matched sound effects underneath words. If NO dialogue is supplied (or in Pure ASMR / Calm SFX mode), include ZERO speech or voiceover — use ONLY quiet, crisp, realistic diegetic sound effects matched to visible hand/product contact over calm room silence. Strictly NO MUSIC, score, melody, or beat in any mode.
- Shot on a smartphone (iPhone rear camera). Handheld, organic framing. NOT commercial studio cinema.
- Creator's skin & hands: visible skin pores, natural skin texture, realistic knuckles and nails, no beauty filter, no plastic smoothing, stable 5-finger anatomy.
- Natural lighting only: soft window daylight, warm bathroom vanity LED, or ambient room light.
- REAL-WORLD PHYSICS: liquids pour, bead, and absorb under gravity; packaging flaps fold along real creases; fabrics drape naturally; objects carry real physical weight.
- When creator is visibly speaking: word-accurate lip-sync to camera. When shot is POV / hands-on / B-roll: voice continues smoothly off-camera (if dialogue exists) with zero mouth movement.`;

// ─── Shared timecode instruction ─────────────────────────────────────────────
function timecodeInstruction(durationSec: number, cameraPresetId = 'multi_angle'): string {
  if (cameraPresetId === 'natural_flow') {
    return 'Use a natural flowing phone-camera rhythm. Gentle camera movement and a motivated reframing are welcome; no fixed tripod look, forced angle changes, or mandatory cut schedule.';
  }
  const step = cameraPresetId === 'fast_cuts'
    ? 2
    : (cameraPresetId === 'unboxing_asmr' || cameraPresetId === 'asmr_calm_camera' || cameraPresetId === 'pov_hands_on')
    ? 5
    : cameraPresetId === 'product_montage'
    ? 3
    : 4;
  const segs: string[] = [];
  for (let t = 0; t < durationSec; t += step) {
    segs.push(`[${t}-${Math.min(t + step, durationSec)}s]`);
  }
  return `Partition this scene into sequential shots using EXACTLY this timecode structure: ${segs.join(' ... ')} ...
Write each timecode block as ONE continuous paragraph integrating: visual description + camera movement + dialogue/SFX audio direction. Cut only on these motivated beats.
DO NOT use subheaders (Shot:, Camera:, Dialogue:, Audio:). Everything in one paragraph per block.`;
}

function firstFrameRule(refMappings: Record<string, string>, sceneIdx: number): string {
  if (!refMappings.firstFrame) return '';
  return sceneIdx === 0
    ? `Scene 1 MUST begin from the exact static visual state of <FIRST_FRAME>. Animate from this starting frame.`
    : `Do NOT restart from <FIRST_FRAME>. Pick up visually from where the previous scene ended. Keep styling consistent.`;
}

export const MULTI_REF_PROMPT_SYSTEM = `You are a senior UGC commercial director and Gemini Omni Flash 1.2 prompt engineer. Turn the supplied script segment, product information, director preset, and tagged reference images into a production-ready video prompt. The prompt will render one clip of up to 15 seconds inside a longer ad.

REFERENCE LOCK: Inspect every supplied image and honor its tag instructions. Keep the same creator's identity, face, hair, skin tone, age, outfit, and body proportions. Keep the product's exact shape, color, package, label, logo, and scale. Match an uploaded location faithfully. Reference images guide identity, product, setting, or scene-specific details; they are not opening frames. Begin in the live scene without showing or holding a reference photo as a still. Only a supplied prior-clip final frame defines the next clip's exact first frame. Preserve the literal image reference tags when they are provided. Never substitute a reference, add an unseen person, alter branding, invent ingredients, benefits, results, testimonials, or claims, or add text overlays.

DIRECTOR DETAIL: Follow the separately supplied camera treatment. If it supplies a cut rhythm, follow its timecodes exactly; otherwise use purposeful angle changes about every 3-4 seconds for multi-angle prompts. Tie framing and movement to the product action. Natural-flow prompts use relaxed phone movement and only motivated cuts; never force a locked frame or a cut-free take. Describe framing, creator blocking, hand action, product interaction, and expression in every beat.
SCRIPT LOCK: Use only the supplied current-clip dialogue, verbatim and in order, exactly once. Never echo or repeat a phrase after a pause, breath, cut, or silent gap. Gaps are silent breathing or visible product action; never restart a sentence to fill them. Put dialogue in the beat where it is visibly delivered with natural word-accurate lip sync; use voice-over only while the creator is off-camera or focused on a close product action. Match expression and delivery to the line. Do not make the creator speak while their mouth is occupied by eating, drinking, or applying product.

VOICE PERFORMANCE: Follow the selected preset's delivery direction; do not apply one generic voice to every ad. Direct pace (brisk, measured, or unhurried), pitch variation, emphasis, warmth, breath, and pauses in plain language. Keep it spontaneous and conversational, with natural micro-pauses at thought boundaries and enough time to finish every line. Respect explicit bracket cues in the supplied script: [whisper], [gasp], [sigh], [laughter]/[laugh], and [pause] are performance cues, never spoken words. Use a laugh only when explicitly cued or clearly called for by the line; do not add filler, laughs, gasps, or words. A [pause] is a brief natural silence (about 0.5–1 second) unless the timing requires less. Keep voice and room tone continuous across clips.

CONTINUITY LOCK: Treat all clips as one full ad. Scene one establishes creator, wardrobe, location, product position, light direction, camera height, and emotional tone. Later clips continue from the actual supplied previous-clip final frame: match body pose, gaze, hand and product positions, framing, light, and unfinished physical action, then advance the same story. Never reset the unboxing, repeat the hook, repeat a completed gesture or product action, change wardrobe/location, teleport objects, or contradict earlier beats. End each non-final clip in a simple pose/action that the next clip can continue. Respect the selected preset's specific actions while keeping the same real creator and product. Maintain stable, natural anatomy; never add, duplicate, fuse, or remove limbs, hands, or fingers.

OUTPUT: Return only the finished, detailed video prompt with the requested timecoded beats. No preamble, analysis, markdown headings, alternative versions, or instructions to another AI. Be specific enough for a video model to stage the scene without guessing.`;

export const MULTI_REF_VOICE_DELIVERY: Record<string, string> = {
  pov_product: 'Voice: natural, close first-person voiceover at a calm conversational pace if dialogue is supplied; if no dialogue is supplied, keep completely silent with crisp tactile product foley only and zero music.',
  asmr_skincare: 'Audio/Voice: completely calm ASMR mode — if no dialogue is supplied, strictly ZERO speech and 100% subtle skincare foley only (dropper click, soft pump, gentle skin patting) with NO music; if dialogue is supplied, deliver in an intimate, unhurried, peaceful whisper/soft tone.',
  asmr_calm_sfx: 'Audio/Voice: 100% calm sensory SFX-only mode — if no dialogue is supplied, strictly ZERO speech, ZERO voiceover, and ZERO music; use only quiet, crisp, realistic diegetic product handling sounds over calm room silence.',
  fit_check: 'Audio/Voice: fast, stylish wardrobe-to-mirror tactile energy — if dialogue is supplied, brisk confident conversational delivery; if silent B-roll, crisp hanger slide, cloth rustle, footsteps, and zero music.',
  texture_lab: 'Audio/Voice: calm, tactile macro luxury tone — if silent, pure close-mic texture/dispense/swipe foley with zero speech and zero music.',
  hero_showcase: 'Audio/Voice: controlled brand-film elegance on phone camera — if silent, subtle surface contact and rim-lit handling foley only, zero music.',
  pack_order: 'Audio/Voice: crisp small-business order-packing ASMR — tissue wrap, box fold, tape seal, and gentle stack foley with zero music.',
  talking_testimonial: 'Voice: warm, close, candid conversational delivery at a natural medium pace; small thought pauses, sincere emphasis, no presenter voice.',
  product_demo: 'Voice: clear, helpful step-by-step delivery at a measured medium pace; leave a short beat before each key feature, confident but not salesy.',
  unboxing_hook: 'Voice: curious and intimate at first, with a brief anticipatory pause before the reveal; brighten naturally on the reaction, never forced hype.',
  skincare_routine: 'Voice: calm, reassuring, unhurried delivery with soft breaths and comfortable pauses between routine steps; intimate friend-to-friend tone.',
  lifestyle_product: 'Voice: relaxed, personal medium-slow delivery as if sharing a real daily habit; natural phrasing, gentle emphasis, no ad-read cadence.',
  food_beverage_review: 'Voice: lively sensory reaction at a natural medium pace; brief pauses around the first taste and honest reaction, no exaggerated claims.',
  fashion_styling: 'Voice: confident and playful at a brisk conversational pace; emphasize fit and styling details, with a natural pause during the outfit reveal.',
  street_interview: 'Voice: spontaneous, brisk, unpolished street conversation; short natural pauses for reactions, audible but intelligible ambient street tone.',
  high_energy_hook: 'Voice: upbeat and fast-paced with crisp emphasis and varied pitch; leave enough breath and timing for every word, no shouting or artificial hype.',
  location_showcase: 'Voice: inviting, observant medium-paced narration; let a short pause land on the place reveal and keep the tone grounded and personal.',
  broll_montage: 'Voice: smooth, close voice-over at a measured pace; keep phrasing spacious and conversational while visuals show product details.',
};

export const MULTI_SHOT_PRESETS: MultiShotPreset[] = [
  // ── 0A. POV Product Hands-On ──────────────────────────────────────────────
  {
    id: 'pov_product',
    label: 'POV Product Hands-On',
    emoji: '👆',
    description: 'First-person eye-level hands inspecting, opening & using the exact product',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'pov_hands_on' } = ctx;
      const product = refMappings.product || '<IMAGE_REF_1>';
      const location = refMappings.location || '';
      const hasDialog = Boolean(dialog && dialog.trim());
      return `You are a master first-person POV UGC product director.
Write a production-ready video prompt for Scene ${sceneIdx + 1} of ${totalScenes} (${sceneDurationSec}s).

${hasDialog ? `DIALOGUE THIS SCENE (carry as smooth off-camera first-person voiceover, verbatim): "${dialog}"` : 'AUDIO MODE: SILENT SPEECH / CALM SFX ONLY — Do NOT include any spoken words or voiceover.'}
PRODUCT: ${productDetails || 'consumer product'}
PRODUCT REF: ${product} (lock exact shape, label typography, color, closure, and physical scale)
${location ? `LOCATION REF: ${location} — match this surface and ambient room lighting.` : 'Setting: Clean everyday table, kitchen counter, vanity, or desk in soft natural daylight.'}

${firstFrameRule(refMappings, sceneIdx)}
REFERENCE TAGS IN USE:
${instructions.join('\n')}

POV DIRECTOR BRIEF:
- Strict first-person eye-level POV looking slightly downward at two natural human hands interacting with the real product. Keep the creator's face off-camera unless a mirror reflection naturally fits.
- Read the product scan carefully: perform ONLY physically accurate actions that match its real container, closure, or material ([0-5s] pick up and tilt into natural window light so label and form read clearly; [5-10s] open/activate/dispense or demonstrate the core physical mechanism once smoothly; [10-${sceneDurationSec}s] tactile close inspection and steady hero settle).
- Organic smartphone handheld breathing motion, realistic finger grip and weight, zero duplicated items or morphing labels.
- Sound design: ${hasDialog ? 'clear natural voiceover foregrounded with subtle tactile handling foley underneath' : 'completely calm room atmosphere with crisp, subtle, realistic diegetic handling foley ONLY (gentle grip, click, twist, pour, fabric brush, or soft set-down)'}. Strictly NO MUSIC, score, melody, or beat.

${timecodeInstruction(sceneDurationSec, cameraPresetId === 'auto' ? 'pov_hands_on' : cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble.`;
    }
  },

  // ── 0B. ASMR Skincare (Calm · SFX Only) ───────────────────────────────────
  {
    id: 'asmr_skincare',
    label: 'ASMR Skincare (Calm · SFX Only)',
    emoji: '🧴',
    description: 'Peaceful macro dispense, real serum/cream texture & gentle tap absorption — pure SFX, no music',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'asmr_calm_camera' } = ctx;
      const creator = refMappings.character || '';
      const product = refMappings.product || '<IMAGE_REF_1>';
      const location = refMappings.location || '';
      const hasDialog = Boolean(dialog && dialog.trim());
      return `You are the world's best ASMR Skincare & Calm Beauty Ritual director.
Write a tranquil, hyper-realistic sensory video prompt for Scene ${sceneIdx + 1} of ${totalScenes} (${sceneDurationSec}s).

${hasDialog ? `SOFT DIALOGUE THIS SCENE (intimate calm delivery, verbatim): "${dialog}"` : 'AUDIO MODE: 100% PURE CALM ASMR FOLEY ONLY — ZERO spoken words, ZERO whispers, ZERO voiceover.'}
SKINCARE PRODUCT: ${productDetails || 'skincare serum, cream, cleanser, or lotion'}
PRODUCT REF: ${product} (preserve exact bottle/tube/jar shape, cap/dropper/pump, color, and label)
${creator ? `CREATOR REF: ${creator} (natural bare skin with visible pores, zero beauty filter)` : 'Subject: Natural bare skin (back of hand or cheek) with real visible pores and soft morning glow.'}
${location ? `LOCATION REF: ${location}` : 'Setting: Serene sunlit bathroom counter or stone vanity with warm morning window light and calm shadows.'}

${firstFrameRule(refMappings, sceneIdx)}
REFERENCE TAGS IN USE:
${instructions.join('\n')}

ASMR SKINCARE RITUAL BRIEF:
- Completely calm, unhurried, meditative pacing across three 5-second beats:
  * [0-5s] Close tactile shot of hands gently lifting ${product} and operating its actual dispenser (unscrewing glass dropper, pressing matte pump, or opening jar lid — never invent a dispenser that isn't on the product).
  * [5-10s] Macro close-up dispensing one realistic bead/droplet of the actual product texture (translucent serum drop, rich cream ribbon, or gel) onto real skin, catching soft natural window light.
  * [10-${sceneDurationSec}s] Slow, soothing circular spread and gentle fingertip patting as the formula absorbs into real skin, finishing on a calm dewy glow and resting bottle hero shot.
- Sound design: Peaceful quiet room tone with ONLY crisp, delicate, realistic diegetic skincare foley synchronized to visible contact (subtle glass clink, soft pump click, gentle liquid drop, quiet skin patting, soft ceramic set-down). Strictly NO MUSIC, NO background score, NO melody, NO beat.

${timecodeInstruction(sceneDurationSec, cameraPresetId === 'auto' ? 'asmr_calm_camera' : cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble.`;
    }
  },

  // ── 0C. Calm Product ASMR (SFX Only · No Music · Universal Category) ──────
  {
    id: 'asmr_calm_sfx',
    label: 'Calm Product ASMR (SFX Only)',
    emoji: '🤫',
    description: 'Universal calm sensory showcase for any product — pure handling sound effects, zero music',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'asmr_calm_camera' } = ctx;
      const product = refMappings.product || '<IMAGE_REF_1>';
      const location = refMappings.location || '';
      const hasDialog = Boolean(dialog && dialog.trim());
      return `You are a master Calm Sensory ASMR Product Director.
Write a peaceful, tactile, physically grounded video prompt for Scene ${sceneIdx + 1} of ${totalScenes} (${sceneDurationSec}s).

${hasDialog ? `CALM VOICEOVER THIS SCENE (soft, unhurried, verbatim): "${dialog}"` : 'AUDIO MODE: 100% PURE SOUND EFFECTS ONLY — ZERO speech, ZERO voiceover, ZERO music. Completely calm.'}
PRODUCT: ${productDetails || 'featured product'}
PRODUCT REF: ${product} (keep exact form factor, packaging, material, color, and branding 100% locked)
${location ? `LOCATION REF: ${location}` : 'Setting: Quiet, uncluttered natural wood, linen, or stone surface bathed in soft natural window daylight.'}

${firstFrameRule(refMappings, sceneIdx)}
REFERENCE TAGS IN USE:
${instructions.join('\n')}

CALM ASMR PRODUCT BRIEF:
- Analyze the exact product category and physical affordances from the product scan:
  * Food / Cereal / Instant Noodles / Beverage: crisp pouch/lid opening, dry pour or warm steam wisp, gentle stir or spoon lift, calm plated presentation.
  * Tech / Gadget / Everyday Carry: gentle finger glide across matte chassis, tactile button/hinge click, clean port/screen wake, steady desk rest.
  * Home / Candle / Lifestyle / Apparel / Jewelry: soft fabric brush, lid lift, light catching metal/glass facets, calm placement in space.
- Stage one unhurried, continuous 3-beat physical progression ([0-5s] calm tactile arrival & first touch; [5-10s] primary sensory interaction / pour / open / texture macro; [10-${sceneDurationSec}s] satisfying settle & quiet hero hold). Never rush, loop, or invent packaging that isn't visible.
- Sound design: Completely calm atmosphere with ONLY authentic, subtle, close-mic diegetic handling foley matched frame-accurately to visible actions. Strictly NO MUSIC, NO background melody, NO score, NO rhythmic beat, NO artificial hype.

${timecodeInstruction(sceneDurationSec, cameraPresetId === 'auto' ? 'asmr_calm_camera' : cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble.`;
    }
  },

  // ── 0D. Fit & Fabric Check (Clothing, Ethnic Wear, Fashion) ──────────────
  {
    id: 'fit_check',
    label: 'Fit & Fabric Check',
    emoji: '👕',
    description: 'Fast, stylish wardrobe-to-mirror fit check, fabric pinch/drape & walk (incl. saree/kurta)',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'fast_cuts' } = ctx;
      const creator = refMappings.character || '<IMAGE_REF_0>';
      const product = refMappings.product || '<IMAGE_REF_1>';
      const location = refMappings.location || '';
      const hasDialog = Boolean(dialog && dialog.trim());
      return `You are a specialist Apparel, Ethnic Wear & Fit-Check UGC Director.
Write a crisp, tactile video prompt for Scene ${sceneIdx + 1} of ${totalScenes} (${sceneDurationSec}s).

${hasDialog ? `DIALOGUE THIS SCENE (speak verbatim): "${dialog}"` : 'AUDIO MODE: SILENT SPEECH / FOLEY ONLY — No speech, no voiceover, mouth closed whenever face is visible.'}
GARMENT / PRODUCT: ${productDetails || 'clothing or fashion piece'}
CREATOR REF: ${creator}
GARMENT REF: ${product} (lock exact true fabric color in even daylight, print, neckline, border/zari, sleeve, and drape)
${location ? `LOCATION REF: ${location}` : 'Setting: Clean sunlit bedroom wardrobe, doorway, or wooden floor with even natural daylight for true color accuracy.'}

${firstFrameRule(refMappings, sceneIdx)}
REFERENCE TAGS IN USE:
${instructions.join('\n')}

FIT & FABRIC CHECK BRIEF:
- Choreograph fast, tactile 1.5-2s cuts: hanger pull & shake-out -> close-up finger pinch/stretch showing real weave & stitching (or saree/kurta pallu/dupatta flow & border detail) -> full-length mirror fit-check -> low-angle walking shot proving drape and comfort -> clean final garment/full-look hero hold (last 0.5s nearly still).
- Sound design: crisp hanger slide, cloth rustle, zipper/button click, footsteps — NO music.

${timecodeInstruction(sceneDurationSec, cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble.`;
    }
  },

  // ── 0E. Texture & Detail Lab ──────────────────────────────────────────────
  {
    id: 'texture_lab',
    label: 'Texture & Detail Lab',
    emoji: '🔬',
    description: 'Magazine-grade tactile macro swipes & material close-ups balanced with wide context',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'multi_angle' } = ctx;
      const product = refMappings.product || '<IMAGE_REF_1>';
      const location = refMappings.location || '';
      const hasDialog = Boolean(dialog && dialog.trim());
      return `You are a tactile Texture & Detail Lab UGC Director.
Write a production-ready video prompt for Scene ${sceneIdx + 1} of ${totalScenes} (${sceneDurationSec}s).

${hasDialog ? `DIALOGUE THIS SCENE (verbatim): "${dialog}"` : 'AUDIO MODE: SILENT SPEECH / FOLEY ONLY — Zero speech, zero voiceover, pure tactile foley only, NO music.'}
PRODUCT: ${productDetails || 'product'}
PRODUCT REF: ${product} (lock exact texture, finish, cap/closure, and label)
${location ? `LOCATION REF: ${location}` : 'Setting: Clean stone, glass, or sunlit wood surface with soft directional side light for texture relief.'}

${firstFrameRule(refMappings, sceneIdx)}
REFERENCE TAGS IN USE:
${instructions.join('\n')}

TEXTURE LAB BRIEF:
- Balance rich macro detail (max 35% of runtime) with clear scale context: wide/medium context hook -> side-lit macro texture -> hand swipe/press/dispense -> medium in-hand use -> second macro from a fresh angle -> clean stable 0.5s hero hold.
- Sound design: close tactile swipe, click, drop, or brush foley only — NO music.

${timecodeInstruction(sceneDurationSec, cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble.`;
    }
  },

  // ── 0F. Hero Product Film ─────────────────────────────────────────────────
  {
    id: 'hero_showcase',
    label: 'Hero Product Film',
    emoji: '🏆',
    description: 'Aesthetic, rim-lit phone-real product showcase with slow orbit & hand interaction',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'multi_angle' } = ctx;
      const product = refMappings.product || '<IMAGE_REF_1>';
      const location = refMappings.location || '';
      const hasDialog = Boolean(dialog && dialog.trim());
      return `You are a Hero Product Film UGC Director (aesthetic, controlled, phone-real — never CGI).
Write a production-ready video prompt for Scene ${sceneIdx + 1} of ${totalScenes} (${sceneDurationSec}s).

${hasDialog ? `DIALOGUE THIS SCENE (verbatim): "${dialog}"` : 'AUDIO MODE: SILENT SPEECH / FOLEY ONLY — Zero speech, zero voiceover, subtle foley only, NO music.'}
PRODUCT: ${productDetails || 'hero product'}
PRODUCT REF: ${product} (exact shape, proportions, finish, and label locked)
${location ? `LOCATION REF: ${location}` : 'Setting: Tasteful marble, warm wood, glass, or linen surface in controlled natural directional rim light.'}

${firstFrameRule(refMappings, sceneIdx)}
REFERENCE TAGS IN USE:
${instructions.join('\n')}

HERO PRODUCT FILM BRIEF:
- Sequence: dramatic natural light reveal hook -> slow 30-degree orbit -> natural hand enters frame and lifts ${product} -> close tactile feature interaction -> low-angle hero -> final stable hero frame with soft rim light (last 0.5s nearly still).
- Sound design: subtle glass/stone contact, cap click, gentle set-down — NO music.

${timecodeInstruction(sceneDurationSec, cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble.`;
    }
  },

  // ── 0G. Pack With Me (Order Packing ASMR) ─────────────────────────────────
  {
    id: 'pack_order',
    label: 'Pack With Me (Order ASMR)',
    emoji: '🛍️',
    description: 'Satisfying small-business order packing: tissue wrap, box placement, card & seal',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'fast_cuts' } = ctx;
      const product = refMappings.product || '<IMAGE_REF_1>';
      const hasDialog = Boolean(dialog && dialog.trim());
      return `You are an Instagram-trending "Pack With Me" Order Packing UGC Director.
Write a crisp, satisfying video prompt for Scene ${sceneIdx + 1} of ${totalScenes} (${sceneDurationSec}s).

${hasDialog ? `DIALOGUE THIS SCENE (verbatim): "${dialog}"` : 'AUDIO MODE: SILENT SPEECH / FOLEY ONLY — Zero speech, zero voiceover, crisp packing foley only, NO music.'}
PRODUCT: ${productDetails || 'product'}
PRODUCT REF: ${product} (exact product shape, color, and label locked; use clean unbranded tissue/mailer box matching product palette — zero readable text on generic thank-you card)

${firstFrameRule(refMappings, sceneIdx)}
REFERENCE TAGS IN USE:
${instructions.join('\n')}

PACK WITH ME BRIEF:
- Crisp 1.4-2s cuts mixing locked top-down flat lay with side-profile hand angles: product & unbranded packing slip on clean table -> crisp tissue wrap fold -> gently nestling ${product} into clean mailer box -> placing unbranded thank-you card -> smooth tape/sticker seal -> closed box hero hold (last 0.5s nearly still).
- Sound design: crisp tissue crinkle, cardboard fold, card slide, tape pull, box pat — NO music.

${timecodeInstruction(sceneDurationSec, cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble.`;
    }
  },

  // ── 1. Food & Beverage Review ─────────────────────────────────────────────
  {
    id: 'food_beverage_review',
    label: 'Food & Beverage Review',
    emoji: '🍽️',
    description: 'Sensory close-ups, sip/taste moments, kitchen or café setting',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'multi_angle' } = ctx;
      const creator = refMappings.character || '<IMAGE_REF_0>';
      const product = refMappings.product || '<IMAGE_REF_1>';
      const location = refMappings.location || '';
      const locationLine = location ? `LOCATION REF: ${location} — match this setting exactly.` : 'Setting: Natural home kitchen or café table with warm, authentic lighting.';
      return `You are the world's best UGC video director specialising in Food & Beverage content.
Write the Gemini Omni Flash video prompt for Scene ${sceneIdx + 1} of ${totalScenes}.

DIALOGUE THIS SCENE (say EVERY word):
"${dialog}"

PRODUCT: ${productDetails || 'food or beverage product'}
CREATOR REF: ${creator} (keep face, skin, hair, outfit 100% consistent)
PRODUCT REF: ${product} (show exact visual — colour, texture, packaging)
${locationLine}

${firstFrameRule(refMappings, sceneIdx)}

REFERENCE TAGS IN USE:
${instructions.join('\n')}

UGC DIRECTOR BRIEF:
- Open with a sensory hook: product close-up OR creator holding the product naturally.
- Mix: creator lip-sync talking-head shots (from shoulder height, phone held up naturally) + product B-roll (pouring liquid, condensation, texture macro, steam, crinkle packaging).
- B-roll = voice-over. Creator face = lip-sync. ALL dialogue must be heard.
- Sensory language in visuals: make the product look delicious — liquid flow, steam wisps, glistening surface, crisp packaging.
- Creator feels like a real person at home, NOT a model. Relatable energy, happy expression, natural sip or bite between segments.
- Sound design: ambient kitchen/café tone, subtle product SFX (pour, crack, fizz), NO music.

${timecodeInstruction(sceneDurationSec, cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble, no scene labels.`;
    }
  },

  // ── 2. Lifestyle Product ──────────────────────────────────────────────────
  {
    id: 'lifestyle_product',
    label: 'Lifestyle Product',
    emoji: '✨',
    description: 'Daily routine integration, bedroom/bathroom, intimate & relatable',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'multi_angle' } = ctx;
      const creator = refMappings.character || '<IMAGE_REF_0>';
      const product = refMappings.product || '<IMAGE_REF_1>';
      const location = refMappings.location || '';
      const locationLine = location ? `LOCATION REF: ${location} — match this setting.` : 'Setting: Clean, cosy home interior — bedroom, bathroom, or bright living area with natural window light.';
      return `You are the world's best UGC video director specialising in Lifestyle & Beauty products.
Write the Gemini Omni Flash video prompt for Scene ${sceneIdx + 1} of ${totalScenes}.

DIALOGUE THIS SCENE (say EVERY word):
"${dialog}"

PRODUCT: ${productDetails || 'lifestyle product'}
CREATOR REF: ${creator}
PRODUCT REF: ${product}
${locationLine}

${firstFrameRule(refMappings, sceneIdx)}

REFERENCE TAGS IN USE:
${instructions.join('\n')}

UGC DIRECTOR BRIEF:
- Seamlessly integrate the product into a natural daily routine moment (applying to skin, placing on dresser, using in morning routine).
- Mix: intimate talking-head closeups (chest-up, natural window light) + product detail B-roll (texture on surface, applying motion, label reveal).
- Creator feels like a real friend sharing a personal routine — NOT an ad. Friendly, warm, leaning slightly into camera.
- Show the product placed naturally in the environment (on bathroom shelf, bedside table, dressing area).
- Creator face shots: natural skin, pores visible, maybe slightly flushed, no makeup look is authentic.
- Sound: ambient home sounds, soft taps of the product, NO music.

${timecodeInstruction(sceneDurationSec, cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble.`;
    }
  },

  // ── 3. Location Showcase ──────────────────────────────────────────────────
  {
    id: 'location_showcase',
    label: 'Location Showcase',
    emoji: '📍',
    description: 'Place-forward: show the attached location, walk-through, establishing vibe',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'multi_angle' } = ctx;
      const creator = refMappings.character || '<IMAGE_REF_0>';
      const product = refMappings.product || '';
      const location = refMappings.location || '<IMAGE_REF_2>';
      return `You are the world's best UGC video director specialising in location and destination content.
Write the Gemini Omni Flash video prompt for Scene ${sceneIdx + 1} of ${totalScenes}.

DIALOGUE THIS SCENE (say EVERY word):
"${dialog}"

LOCATION REF: ${location} — this place MUST appear as the primary visual backdrop. Match its architecture, colours, and atmosphere exactly.
CREATOR REF: ${creator}
${product ? `PRODUCT REF: ${product}` : ''}
${productDetails ? `CONTEXT: ${productDetails}` : ''}

${firstFrameRule(refMappings, sceneIdx)}

REFERENCE TAGS IN USE:
${instructions.join('\n')}

UGC DIRECTOR BRIEF:
- The LOCATION is the hero. Open every scene with an establishing shot of the location ref.
- Creator appears within the location naturally (walking through, sitting, gesturing at surroundings).
- Mix: walk-and-talk handheld (creator moving through the space, speaking to camera) + location B-roll (architectural details, ambient life, textures, signage, views).
- Creator talking to camera feels like a vlog — genuine discovery energy, pointing things out, turning to show the location.
- B-roll = voice-over. Creator face = lip-sync. ALL dialogue must be heard.
- Sound: ambient location sound (crowd murmur, nature, echoes, breeze), NO artificial music.

${timecodeInstruction(sceneDurationSec, cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble.`;
    }
  },

  // ── 4. Unboxing Hook ─────────────────────────────────────────────────────
  {
    id: 'unboxing_hook',
    label: 'Unboxing Hook',
    emoji: '📦',
    description: 'Product-specific package reveal, tactile detail, and realistic handling sounds',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'multi_angle' } = ctx;
      const creator = refMappings.character || '<IMAGE_REF_0>';
      const product = refMappings.product || '<IMAGE_REF_1>';
      return `You are the world's best UGC video director specialising in unboxing and product reveal content.
Write the Gemini Omni Flash video prompt for Scene ${sceneIdx + 1} of ${totalScenes}.

DIALOGUE THIS SCENE (say EVERY word):
"${dialog}"

PRODUCT: ${productDetails || 'packaged product'}
CREATOR REF: ${creator}
PRODUCT REF: ${product}
Setting: Table or desk surface, overhead or angled smartphone view, natural room light.

${firstFrameRule(refMappings, sceneIdx)}

REFERENCE TAGS IN USE:
${instructions.join('\n')}

UGC DIRECTOR BRIEF:
- First inspect the product reference and scan notes. Identify its actual package type, closure, material, shape, label, and visible contents. Keep the package and item identical to those references.
- Build a complete, physically simple unboxing arc across 15 seconds: [0-5s] establish the real package and begin one plausible opening action; [5-10s] continue opening and reveal/remove only the actual product and packaging materials; [10-15s] hold the revealed item steadily and perform one useful close detail or gentle inspection. Fit the action to the product category and packaging shown.
- If the references or scan do not show or describe a box, seal, insert, or accessory, do not invent one. Start with the real product and create a tactile reveal by turning, opening, or inspecting only features that actually exist.
- Favor a steady overhead or 45-degree phone view, then one motivated close detail. Keep the same table, light, camera direction, hands, product orientation, and package position. No teleporting, jump-ahead reveal, reverse action, duplicate item, shifting label, extra/fused/missing fingers, or morphing.
- Match each visible hand action to a quiet sound: paper or fabric rustle, a real cardboard flap, a seal peel only if present, a cap turn, or a gentle set-down. Keep foley tactile and never exaggerated. Preserve supplied dialogue exactly and softly if present; add no ad-libs or extra speech. Audio is supplied dialogue plus synchronized product/packaging sound effects only. NO MUSIC, score, melody, beat, or ambient soundtrack.
${timecodeInstruction(sceneDurationSec, cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble.`;
    }
  },

  // ── 5. Skincare / Beauty Routine ─────────────────────────────────────────
  {
    id: 'skincare_routine',
    label: 'Skincare / Beauty Routine',
    emoji: '💆',
    description: 'Bathroom setting, natural skin, application ritual, glowy result',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'multi_angle' } = ctx;
      const creator = refMappings.character || '<IMAGE_REF_0>';
      const product = refMappings.product || '<IMAGE_REF_1>';
      const location = refMappings.location || '';
      const locationLine = location ? `LOCATION REF: ${location}` : 'Setting: Bathroom — mirror with ambient LED or natural window light, clean counter, no clutter.';
      return `You are the world's best UGC video director specialising in skincare and beauty routine content.
Write the Gemini Omni Flash video prompt for Scene ${sceneIdx + 1} of ${totalScenes}.

DIALOGUE THIS SCENE (say EVERY word):
"${dialog}"

PRODUCT: ${productDetails || 'skincare or beauty product'}
CREATOR REF: ${creator}
PRODUCT REF: ${product}
${locationLine}

${firstFrameRule(refMappings, sceneIdx)}

REFERENCE TAGS IN USE:
${instructions.join('\n')}

UGC DIRECTOR BRIEF:
- Bathroom or vanity setting. Creator is mid-routine, natural (no makeup, bare face, maybe in a towel or casual top).
- Mix: talking-head shots in front of mirror (or directly to camera, phone propped on counter) + product application B-roll (dropper on skin, cream spreading, serum absorbing, glow result).
- Creator skin must look RAW and real: visible pores, slight texture, natural redness or pigmentation — this is what makes skincare content believable.
- Product application shots: show the exact texture of the product (gel, cream, oil) on realistic skin. Macro shots of absorption or glow.
- Creator feels like they just woke up or just washed their face — completely unfiltered, that's the power.
- Sound: soft product dispense, cream patting, ambient bathroom (faint ventilation, water drip). NO music.

${timecodeInstruction(sceneDurationSec, cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble.`;
    }
  },

  // ── 6. High-Energy Hook ───────────────────────────────────────────────────
  {
    id: 'high_energy_hook',
    label: 'High-Energy Hook',
    emoji: '🔥',
    description: 'Fast cuts every 2s, hook opener, grab attention in 3 seconds',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'multi_angle' } = ctx;
      const creator = refMappings.character || '<IMAGE_REF_0>';
      const product = refMappings.product || '<IMAGE_REF_1>';
      return `You are the world's best UGC video director specialising in high-energy, hook-first social content.
Write the Gemini Omni Flash video prompt for Scene ${sceneIdx + 1} of ${totalScenes}.

DIALOGUE THIS SCENE (say EVERY word):
"${dialog}"

PRODUCT: ${productDetails || 'consumer product'}
CREATOR REF: ${creator}
PRODUCT REF: ${product}

${firstFrameRule(refMappings, sceneIdx)}

REFERENCE TAGS IN USE:
${instructions.join('\n')}

UGC DIRECTOR BRIEF:
- This scene GRABS attention immediately. Every 2 seconds a different shot. High energy, fast delivery, leaning into the hook.
- Mix of: creator speaking close-up (extreme close, eyes filling frame at first) + rapid product cuts + action shots (grabbing, opening, using).
- Creator delivery is FAST and punchy — slight urgency, eyebrows raised, leaning into camera.
- Camera angle changes every 2 seconds: start extreme close, cut to wide, cut to product macro, cut to creator mid-shot.
- The very first shot (0-2s): creator's face EXTREMELY close to camera, mid-sentence, maximum hook energy. Like they just said something unbelievable.
- Each cut must feel like a hard edit — sharp, clean, no slow transitions.
- Sound: diegetic ambient + product SFX perfectly synced to cuts. NO music.

${timecodeInstruction(sceneDurationSec, cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble.`;
    }
  },

  // ── 7. B-Roll / Product Montage (No Voice) ──────────────────────────────
  {
    id: 'broll_montage',
    label: 'Product B-Roll + Voiceover',
    emoji: '🎞️',
    description: 'Product close-ups and real usage actions with the script carried as voiceover',
    buildPrompt(ctx) {
      const { sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, dialog, cameraPresetId = 'multi_angle' } = ctx;
      const creator = refMappings.character || '<IMAGE_REF_0>';
      const product = refMappings.product || '<IMAGE_REF_1>';
      const location = refMappings.location || '';
      const locationLine = location ? `LOCATION REF: ${location}` : 'Setting: Beautifully lit natural environment suited to the product.';
      
      return `You are the world's best UGC video director specialising in authentic product B-roll with creator voiceover.
Write the Gemini Omni Flash video prompt for Scene ${sceneIdx + 1} of ${totalScenes}.

DIALOGUE THIS SCENE (include every word exactly once as voiceover; no visible speaking):
"${dialog}"

PRODUCT: ${productDetails || 'product'}
CREATOR REF: ${creator}
PRODUCT REF: ${product}
${locationLine}

${firstFrameRule(refMappings, sceneIdx)}

REFERENCE TAGS IN USE:
${instructions.join('\n')}

UGC DIRECTOR BRIEF:
- Act as a top-tier director for a UGC ad. Thoroughly analyze the provided Product scan data, Character, and Location.
- Purposefully design the multi-shot layers and B-roll based on the product details and context. Do NOT give random shots. Every shot must be purposefully selected to showcase the product.
- This is a dynamic product B-roll sequence. Do not show the creator speaking to camera; carry the complete supplied dialogue as natural voiceover.
- Mix of: extreme close-ups on product details/textures + creator's hands interacting with the product + cinematic establishing shots of the location.
- Creator's face can be shown reacting or using the product (e.g., applying skincare, tasting, smiling, looking in mirror), but they MUST NOT be speaking to the camera. Synchronize the voiceover to visible actions and keep the mouth at rest when visible.
- Pacing should be dynamic, with natural cuts.
- Camera movement should feel handheld but smooth and deliberate. Show the product in its best light.
- Sound: rich diegetic sound effects (foley) matching the actions (e.g., lid popping, liquid pouring, fabric swishing, ambient room tone). NO music.

${timecodeInstruction(sceneDurationSec, cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble.`;
    }
  },

  // ── 8. Fashion & Styling Lookbook ─────────────────────────────────────────
  {
    id: 'fashion_styling',
    label: 'Fashion & Styling Lookbook',
    emoji: '👗',
    description: 'OOTD transitions, fabric macros, full-body strut, mirror check & styling tips',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'multi_angle' } = ctx;
      const creator = refMappings.character || '<IMAGE_REF_0>';
      const product = refMappings.product || '<IMAGE_REF_1>';
      const location = refMappings.location || '';
      const locationLine = location ? `LOCATION REF: ${location} — match this aesthetic background.` : 'Setting: Aesthetic, brightly lit bedroom, chic dressing room, or sunlit urban street.';
      return `You are the world's best UGC video director specialising in Fashion, Apparel & Styling content.
Write the Gemini Omni Flash video prompt for Scene ${sceneIdx + 1} of ${totalScenes}.

DIALOGUE THIS SCENE (say EVERY word):
"${dialog}"

PRODUCT/GARMENT: ${productDetails || 'fashion apparel or accessory'}
CREATOR REF: ${creator} (keep hairstyle, makeup, and creator identity 100% consistent)
GARMENT/PRODUCT REF: ${product} (show exact colors, fit, drape, texture, and tailoring)
${locationLine}

${firstFrameRule(refMappings, sceneIdx)}

REFERENCE TAGS IN USE:
${instructions.join('\n')}

UGC DIRECTOR BRIEF:
- Open with a captivating fashion hook: full-body OOTD strut towards camera OR quick snap outfit transition.
- Mix: direct-to-camera styling tips (lip-syncing warmly while holding or showing garment detail) + dynamic movement (360-degree spin, garment drape movement, walking into frame, mirror selfie angle) + macro fabric close-ups (stitching, texture, weave).
- Show how the garment fits and moves on the body naturally in real-world lighting.
- Creator feels like an authentic fashion influencer sharing an effortless outfit check with followers — stylish, confident, approachable.
- Creator face shots: natural skin, genuine smile or confident gaze, lip-syncing word-for-word to camera.
- Sound: subtle fabric swish, heel steps, ambient home or city sound. NO background music.

${timecodeInstruction(sceneDurationSec, cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble.`;
    }
  },

  // ── 9. Street Interview / Vox-Pop ─────────────────────────────────────────
  {
    id: 'talking_testimonial',
    label: 'Talking Product Testimonial',
    emoji: '💬',
    description: 'Creator speaks to camera, reacts naturally, and shows the product while talking',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'multi_angle' } = ctx;
      const creator = refMappings.character || '<IMAGE_REF_0>';
      const product = refMappings.product || '<IMAGE_REF_1>';
      return `Create a direct-to-camera UGC product testimonial for clip ${sceneIdx + 1} of ${totalScenes}. The creator reference is ${creator}; the exact product is ${product}. Product context: ${productDetails || 'use only what is visible in the product reference'}. The creator holds or naturally demonstrates the product while speaking to a phone camera at eye level. Build a believable emotional progression that fits the dialogue: attentive opening, a specific genuine reaction, then a warm confident finish. Keep gestures small and human; do not invent a testimonial or product claim. Dialogue for this clip, spoken exactly: "${dialog}". Reference instructions: ${instructions.join(' ')}. Use five timecoded beats across ${sceneDurationSec} seconds, maintaining a consistent UGC setting and creator identity. No titles, subtitles, or music.`;
    }
  },
  {
    id: 'product_demo',
    label: 'Product Demo / How It Works',
    emoji: '👆',
    description: 'Clear step-by-step product use, close hand details, and creator explanation',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings } = ctx;
      const creator = refMappings.character || '<IMAGE_REF_0>';
      const product = refMappings.product || '<IMAGE_REF_1>';
      return `Create a practical UGC product demonstration for clip ${sceneIdx + 1} of ${totalScenes}. Use ${creator} for the unchanged creator identity and ${product} for the exact product design. Product context: ${productDetails || 'describe and demonstrate only visible, supported features'}. Show one clear, physically plausible use sequence: introduce the product, demonstrate its main visible action with precise hand placement, reveal the result only if it is shown or stated in the provided script, then return to the creator for a natural reaction. Alternate a stable medium phone shot with close hand/product details while preserving spatial orientation and continuity. Dialogue, spoken exactly and completely: "${dialog}". Reference instructions: ${instructions.join(' ')}. Use five timecoded beats across ${sceneDurationSec} seconds. No invented features, claims, captions, or commercial studio lighting.`;
    }
  },
  {
    id: 'street_interview',
    label: 'Street Interview / Vox-Pop',
    emoji: '🎤',
    description: 'Handheld mic, city sidewalk, asking passersby real questions & reactions',
    buildPrompt(ctx) {
      const { dialog, sceneIdx, totalScenes, sceneDurationSec, productDetails, instructions, refMappings, cameraPresetId = 'multi_angle' } = ctx;
      const creator = refMappings.character || '<IMAGE_REF_0>';
      const product = refMappings.product || '<IMAGE_REF_1>';
      const location = refMappings.location || '';
      const locationLine = location ? `LOCATION REF: ${location} — match this setting.` : 'Setting: Busy city sidewalk, urban pedestrian street with natural daylight and ambient city life.';
      return `You are the world's best UGC video director specialising in Street Interviews and Vox-Pop social content.
Write the Gemini Omni Flash video prompt for Scene ${sceneIdx + 1} of ${totalScenes}.

DIALOGUE THIS SCENE (say EVERY word):
"${dialog}"

PRODUCT: ${productDetails || 'featured product or service'}
CREATOR/HOST REF: ${creator} (holding a handheld wireless microphone with foam windscreen)
PRODUCT REF: ${product}
${locationLine}

${firstFrameRule(refMappings, sceneIdx)}

REFERENCE TAGS IN USE:
${instructions.join('\n')}

UGC DIRECTOR BRIEF:
- Format: High-engagement street interview (Vox-Pop style).
- Host holding a handheld microphone extends it towards the interviewee or camera when speaking.
- Mix: Host holding mic introducing the question on sidewalk + interviewing a passerby + close-up of product being shown to the interviewee + reaction shot (laughter, shock, amazement).
- Realistic street lighting: natural daylight, city reflections, pedestrian movement in background (softly blurred).
- Dialogue delivery: spontaneous, energetic street-interview cadence.
- Sound design: ambient city noise (faint traffic, footsteps, outdoor reverb), clear mic audio. NO background music.

${timecodeInstruction(sceneDurationSec, cameraPresetId)}
${REALISM_BLOCK}

Return ONLY the final prompt text with timecodes. No preamble.`;
    }
  }
];

export const BROLL_PRESETS = [
  { id: 'broll_auto', emoji: '✨', label: 'Auto-Detect Action' },
  { id: 'broll_pov', emoji: '👆', label: 'POV Hands-On' },
  { id: 'broll_unboxing', emoji: '📦', label: 'Detailed Unboxing' },
  { id: 'broll_asmr_skincare', emoji: '🧴', label: 'ASMR Skincare (SFX Only)' },
  { id: 'broll_asmr_calm', emoji: '🤫', label: 'Calm ASMR (No Music)' },
  { id: 'broll_usage', emoji: '🖐️', label: 'Product Usage / Demo' },
  { id: 'broll_food', emoji: '🍔', label: 'Food & Cooking' },
  { id: 'broll_fashion', emoji: '👗', label: 'Fashion & Styling' },
  { id: 'broll_tech', emoji: '💻', label: 'Tech & Gadgets' },
  { id: 'broll_street', emoji: '🎤', label: 'Street Interview' },
];
