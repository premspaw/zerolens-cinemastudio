// server/pipeline-b/brain/manifestSchema.js — Strict Schema & Validator for EditManifest
// Upgraded: Multi-Template Manifests, 3-Tier Beat Classification, and Post-Zoom Safe Boxes.
// Strict ZeroLens Law: File must remain <= 600 lines.

export const TEMPLATE_MANIFESTS = Object.freeze({
  yappingStory: Object.freeze({
    id: 'yappingStory',
    name: 'Yapping & Story Explainer',
    allowedLayouts: ['jump_cut_only', 'negative_space_overlay', 'full_broll_cutaway', 'TOP_BOTTOM_50', 'SIDE_BY_SIDE_50'],
    tierRatios: { tier1: 0.70, tier2: 0.15, tier3: 0.15 },
    maxCutawayDuration: 3.2,
    faceValueTargetPercent: 0.85,
    zoomLevels: [1.0, 1.12, 1.18],
    captionPlacement: 'bottom_safe_band',
  }),
  storyExplainer: Object.freeze({
    id: 'storyExplainer',
    name: 'Yapping & Story Explainer',
    allowedLayouts: ['jump_cut_only', 'negative_space_overlay', 'full_broll_cutaway', 'TOP_BOTTOM_50', 'SIDE_BY_SIDE_50'],
    tierRatios: { tier1: 0.70, tier2: 0.15, tier3: 0.15 },
    maxCutawayDuration: 3.2,
    faceValueTargetPercent: 0.85,
    zoomLevels: [1.0, 1.15, 1.04, 1.18],
    captionPlacement: 'bottom_safe_band',
  }),
  paperCard: Object.freeze({
    id: 'paperCard',
    name: 'Warm Editorial Paper Card',
    allowedLayouts: ['negative_space_overlay', 'split_screen_card', 'jump_cut_only'],
    tierRatios: { tier1: 0.50, tier2: 0.25, tier3: 0.25 },
    maxCutawayDuration: 3.5,
    faceValueTargetPercent: 0.75,
    zoomLevels: [1.0, 1.10],
    captionPlacement: 'bottom_safe_band',
  }),
  clay3d: Object.freeze({
    id: 'clay3d',
    name: 'Clay 3D Stop Motion',
    allowedLayouts: ['negative_space_overlay', 'full_broll_cutaway', 'jump_cut_only'],
    tierRatios: { tier1: 0.50, tier2: 0.25, tier3: 0.25 },
    maxCutawayDuration: 3.2,
    faceValueTargetPercent: 0.80,
    zoomLevels: [1.0, 1.12],
    captionPlacement: 'bottom_safe_band',
  }),
  motion3d: Object.freeze({
    id: 'motion3d',
    name: '3D Motion (Argon + Nitrogen)',
    allowedLayouts: ['negative_space_overlay', 'full_broll_cutaway', 'jump_cut_only'],
    tierRatios: { tier1: 0.45, tier2: 0.25, tier3: 0.30 },
    maxCutawayDuration: 3.8,
    faceValueTargetPercent: 0.72,
    zoomLevels: [1.0, 1.12, 1.16],
    captionPlacement: 'bottom_safe_band',
  }),
  imageStory: Object.freeze({
    id: 'imageStory',
    name: 'Image Story (Talking Head + AI Visuals)',
    allowedLayouts: ['jump_cut_only', 'negative_space_overlay', 'full_broll_cutaway', 'TOP_BOTTOM_50'],
    tierRatios: { tier1: 0.60, tier2: 0.20, tier3: 0.20 },
    maxCutawayDuration: 3.5,
    faceValueTargetPercent: 0.80,
    zoomLevels: [1.0, 1.14, 1.04, 1.16],
    captionPlacement: 'bottom_safe_band',
  }),
});

export const VISUAL_DESIGN_STYLES = Object.freeze([
  'editorial_paper',
  'ui_ux_glass',
  'minimal_kinetic',
  'clay_tactile',
  'blueprint_diagram',
  'organic_story',
  'cinematic_dark',
  'motion_3d',
  'image_story',
  'medical_luxury',
  'educational_explainer',
  'product_promo',
]);

export const EDIT_MANIFEST_JSON_SCHEMA = {
  type: 'object',
  required: ['totalDuration', 'edlSegments', 'scenes', 'sfxEvents'],
  properties: {
    totalDuration: {
      type: 'number',
      description: 'Total edited duration in seconds including any appended finale.',
    },
    titleCard: {
      type: 'object',
      description: 'Standalone opening title card element (separate from Caption Studio captions).',
      properties: {
        enabled: { type: 'boolean' },
        text: { type: 'string' },
        subtitle: { type: 'string' },
        start: { type: 'number' },
        end: { type: 'number' },
        accentColor: { type: 'string' },
      },
    },
    visualDirection: {
      type: 'object',
      description: 'Holistic context-aware aesthetic & editorial pacing plan chosen by AI for this video.',
      properties: {
        domain: { type: 'string' },
        designStyle: { type: 'string', enum: VISUAL_DESIGN_STYLES },
        paletteMood: { type: 'string' },
        primaryAccent: { type: 'string' },
        secondaryAccent: { type: 'string' },
        editingRhythmNote: { type: 'string' },
      },
    },
    edlSegments: {
      type: 'array',
      items: {
        type: 'object',
        required: ['idx', 'editStart', 'editEnd', 'rawStart', 'rawEnd', 'layout', 'zoom'],
        properties: {
          idx: { type: 'integer' },
          editStart: { type: 'number' },
          editEnd: { type: 'number' },
          rawStart: { type: 'number' },
          rawEnd: { type: 'number' },
          layout: {
            type: 'string',
            enum: [
              'TOP_BOTTOM_50',
              'SIDE_BY_SIDE_50',
              'APPENDED_FULL_ANIMATION',
              'jump_cut_only',
              'negative_space_overlay',
              'split_screen_card',
              'full_broll_cutaway',
            ],
          },
          zoom: { type: 'number' },
          tier: {
            type: 'string',
            enum: ['tier1_rhythm', 'tier2_callout', 'tier3_hero'],
          },
          placement: {
            type: 'string',
            enum: ['none', 'above_head', 'below_chin', 'shoulder_left', 'shoulder_right', 'fullscreen'],
          },
          beatRole: {
            type: 'string',
            enum: ['hook', 'setup', 'explanation', 'comparison', 'climax', 'takeaway', 'clean_breath'],
          },
          motionIntent: { type: 'string' },
          safeBox: {
            type: 'object',
            properties: {
              x: { type: 'number' },
              y: { type: 'number' },
              width: { type: 'number' },
              height: { type: 'number' },
              zone: { type: 'string' },
            },
          },
          microCallout: {
            type: 'object',
            properties: {
              type: { type: 'string' },
              value: { type: 'string' },
              label: { type: 'string' },
              icon: { type: 'string' },
              accentColor: { type: 'string' },
            },
          },
        },
      },
    },
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        required: ['segIdx', 'template', 'title', 'subtitle', 'accentColor', 'items'],
        properties: {
          segIdx: { type: 'integer' },
          tier: {
            type: 'string',
            enum: ['tier1_rhythm', 'tier2_callout', 'tier3_hero'],
          },
          shouldAnimate: { type: 'boolean' },
          placement: {
            type: 'string',
            enum: ['none', 'above_head', 'below_chin', 'shoulder_left', 'shoulder_right', 'fullscreen'],
          },
          visualStyle: {
            type: 'string',
            enum: VISUAL_DESIGN_STYLES,
          },
          beatRole: {
            type: 'string',
            enum: ['hook', 'setup', 'explanation', 'comparison', 'climax', 'takeaway', 'clean_breath'],
          },
          template: {
            type: 'string',
            enum: [
              'CONCEPT_HOOK',
              'ANALOGY_CARD',
              'WHEEL_LIST',
              'ORBIT_ENGINE',
              'DUAL_CARDS',
              'COSMIC_FINALE',
              'MICRO_CALLOUT',
              'HERO_MOTION',
              'FULLSCREEN_EXPLAINER',
              'CLEAN_SPEAKER',
              'PAPER_EDITORIAL',
              'DIAGRAM_FLOW',
              'KINETIC_TYPE',
              'UI_MOCKUP',
            ],
          },
          title: { type: 'string' },
          subtitle: { type: 'string' },
          motionIntent: { type: 'string' },
          badgeText: { type: 'string' },
          accentColor: { type: 'string' },
          sfxCues: {
            type: 'array',
            description: 'Optional per-scene ElevenLabs sound effects anchored to exact motion or word events inside this scene.',
            items: {
              type: 'object',
              properties: {
                offsetSec: { type: 'number', description: 'Exact seconds from scene start when the sound occurs.' },
                prompt: { type: 'string', description: 'Vivid 4-14 word ElevenLabs SFX description (no music, no voices).' },
                durationSeconds: { type: 'number', description: 'Clip duration 0.5-3.0s.' },
                category: { type: 'string', enum: ['foley', 'hard', 'design', 'ambience', 'ui'] },
                reason: { type: 'string' },
              },
            },
          },
          items: {
            type: 'array',
            items: {
              type: 'object',
              required: ['label', 'sublabel', 'color'],
              properties: {
                label: { type: 'string' },
                sublabel: { type: 'string' },
                color: { type: 'string' },
              },
            },
          },
        },
      },
    },
    captions: {
      type: 'array',
      items: {
        type: 'object',
        required: ['start', 'end', 'words'],
        properties: {
          start: { type: 'number' },
          end: { type: 'number' },
          words: { type: 'array', items: { type: 'string' } },
        },
      },
    },
    sfxEvents: {
      type: 'array',
      items: {
        type: 'object',
        required: ['time', 'type', 'intensity'],
        properties: {
          time: { type: 'number', description: 'Exact timestamp on the CLEAN edited timeline in seconds.' },
          segIdx: { type: 'integer', description: 'Index of the matching edlSegment.' },
          type: {
            type: 'string',
            enum: [
              'WHOOSH',
              'POP',
              'DING',
              'RISER',
              'SUCCESS_CHORD',
              'FOLEY',
              'TRANSITION',
              'IMPACT',
              'UI_TAP',
              'NOTIFICATION',
              'CASH_REGISTER',
              'KEYBOARD',
              'AMBIENCE',
              'whoosh_in',
              'pop',
              'riser',
              'ding',
            ],
          },
          prompt: {
            type: 'string',
            description: 'Descriptive ElevenLabs SFX prompt matched to the visual or spoken action (e.g. "Crisp subtle UI pop reveal, dry studio, no music, no voices").',
          },
          durationSeconds: { type: 'number', description: 'Recommended clip length (0.5 to 3.0s).' },
          intensity: { type: 'number' },
          reason: { type: 'string', description: 'What visual transition, graphic popup, or spoken cue this sound aligns to.' },
        },
      },
    },
  },
};

export const CALIBRATED_DEFAULT_MANIFEST = {
  totalDuration: 30.0,
  edlSegments: [
    { idx: 0, editStart: 0.0, editEnd: 4.5, rawStart: 0.5, rawEnd: 5.0, layout: 'TOP_BOTTOM_50', zoom: 1.08 },
    { idx: 1, editStart: 4.5, editEnd: 10.5, rawStart: 5.8, rawEnd: 11.8, layout: 'SIDE_BY_SIDE_50', zoom: 1.15 },
    { idx: 2, editStart: 10.5, editEnd: 16.0, rawStart: 12.3, rawEnd: 17.8, layout: 'TOP_BOTTOM_50', zoom: 1.10 },
    { idx: 3, editStart: 16.0, editEnd: 24.5, rawStart: 18.2, rawEnd: 26.7, layout: 'TOP_BOTTOM_50', zoom: 1.12 },
    { idx: 4, editStart: 24.5, editEnd: 30.0, rawStart: 26.7, rawEnd: 26.7, layout: 'APPENDED_FULL_ANIMATION', zoom: 1.0 },
  ],
  scenes: [
    {
      segIdx: 0,
      template: 'CONCEPT_HOOK',
      title: 'THE CORE HOOK',
      subtitle: '⚡ Instant Clarity & Retention',
      badgeText: '🔥 HOOK',
      accentColor: '#10b981',
      items: [],
    },
    {
      segIdx: 1,
      template: 'ANALOGY_CARD',
      title: 'HOW IT WORKS',
      subtitle: 'Side-by-Side Breakdown',
      badgeText: 'ANALOGY',
      accentColor: '#38bdf8',
      items: [],
    },
    {
      segIdx: 2,
      template: 'WHEEL_LIST',
      title: '3 Core Steps',
      subtitle: 'Execution Plan',
      badgeText: 'STEPS',
      accentColor: '#8b2cf5',
      items: [
        { label: '1. Understand Intent', sublabel: 'Zero Stumbles', color: '#10b981' },
        { label: '2. Frame-Locked Cuts', sublabel: '1:1 Continuity', color: '#38bdf8' },
        { label: '3. High Retention', sublabel: 'Kinetic Visuals', color: '#f59e0b' },
      ],
    },
    {
      segIdx: 3,
      template: 'DUAL_CARDS',
      title: 'Key Takeaways',
      subtitle: 'Transformational Results',
      badgeText: 'RESULTS',
      accentColor: '#10b981',
      items: [
        { label: 'CLEAN CUTS', sublabel: 'Zero filler words', color: '#10b981' },
        { label: 'VIRAL RETENTION', sublabel: 'Higher viewer watch-time', color: '#38bdf8' },
      ],
    },
    {
      segIdx: 4,
      template: 'COSMIC_FINALE',
      title: 'ZeroLens Pipeline B',
      subtitle: 'AI-Edited with Gemini 4 Argon',
      badgeText: 'SUMMARY & CTA',
      accentColor: '#10b981',
      items: [],
    },
  ],
  captions: [
    { start: 0.0, end: 2.2, words: ['This', 'is', 'how', 'you', 'turn'] },
    { start: 2.2, end: 4.5, words: ['raw', 'talking', 'video', 'into', 'viral', 'reels.'] },
    { start: 4.5, end: 7.5, words: ['First,', 'we', 'cut', 'all', 'dead', 'air'] },
    { start: 7.5, end: 10.5, words: ['and', 'remove', 'every', 'single', 'stumble.'] },
    { start: 10.5, end: 13.5, words: ['Next,', 'we', 'layer', 'dynamic', 'cards'] },
    { start: 13.5, end: 16.0, words: ['and', 'animated', 'split', 'screens.'] },
    { start: 16.0, end: 20.0, words: ['Finally,', 'karaoke', 'captions', 'and', 'sound', 'effects'] },
    { start: 20.0, end: 24.5, words: ['make', 'the', 'entire', 'video', 'impossible', 'to', 'skip!'] },
    { start: 24.5, end: 30.0, words: ['ZeroLens', 'Pipeline', 'B', '•', 'Gemini', '4', 'Argon'] },
  ],
  sfxEvents: [
    { time: 0.05, type: 'POP', intensity: 0.8 },
    { time: 4.5, type: 'WHOOSH', intensity: 0.9 },
    { time: 4.6, type: 'POP', intensity: 0.75 },
    { time: 10.5, type: 'WHOOSH', intensity: 0.85 },
    { time: 10.6, type: 'DING', intensity: 0.7 },
    { time: 16.0, type: 'WHOOSH', intensity: 0.9 },
    { time: 16.1, type: 'POP', intensity: 0.8 },
    { time: 24.0, type: 'RISER', intensity: 0.85 },
    { time: 24.5, type: 'SUCCESS_CHORD', intensity: 0.95 },
  ],
};

/**
 * Validates and sanitizes an EditManifest returned by the LLM.
 * Guarantees contiguous timeline and 1:1 cut duration math.
 */
export function validateAndSanitizeManifest(manifest, rawDuration = 30) {
  if (!manifest || typeof manifest !== 'object') {
    return { valid: false, manifest: CALIBRATED_DEFAULT_MANIFEST, errors: ['Manifest is not an object'] };
  }

  const errors = [];
  const sanitized = {
    totalDuration: Number(manifest.totalDuration) || rawDuration,
    ...(manifest.visualDirection && typeof manifest.visualDirection === 'object'
      ? { visualDirection: { ...manifest.visualDirection } }
      : {}),
    edlSegments: Array.isArray(manifest.edlSegments) ? manifest.edlSegments.map((s) => ({ ...s })) : [],
    scenes: Array.isArray(manifest.scenes) ? manifest.scenes.map((s) => ({ ...s })) : [],
    captions: Array.isArray(manifest.captions) ? [...manifest.captions] : [],
    sfxEvents: Array.isArray(manifest.sfxEvents) ? [...manifest.sfxEvents] : [],
  };

  if (sanitized.edlSegments.length === 0) {
    errors.push('No EDL segments found');
    return { valid: false, manifest: CALIBRATED_DEFAULT_MANIFEST, errors };
  }

  // Ensure 1:1 duration math and strict contiguity
  let runningEditTime = 0.0;
  for (let i = 0; i < sanitized.edlSegments.length; i++) {
    const seg = sanitized.edlSegments[i];
    const origEditDur = Number(seg.editEnd) - Number(seg.editStart);
    seg.idx = i;
    seg.editStart = +runningEditTime.toFixed(2);

    const isFinale = seg.layout === 'APPENDED_FULL_ANIMATION' || seg.rawStart === seg.rawEnd;
    if (isFinale) {
      seg.layout = 'APPENDED_FULL_ANIMATION';
      const finaleDur = Math.max(3.0, Math.min(6.0, Number.isFinite(origEditDur) && origEditDur > 0 ? origEditDur : 5.0));
      seg.editEnd = +(runningEditTime + finaleDur).toFixed(2);
      seg.rawEnd = seg.rawStart;
      seg.zoom = 1.0;
      seg.tier = 'tier3_hero';
      if (!seg.placement) seg.placement = 'fullscreen';
    } else {
      const sourceDur = Math.max(0.2, (Number(seg.rawEnd) || 0) - (Number(seg.rawStart) || 0));
      seg.editEnd = +(runningEditTime + sourceDur).toFixed(2);
      seg.zoom = Number(seg.zoom) || (i % 2 === 0 ? 1.0 : 1.12);

      const VALID_LAYOUTS = [
        'TOP_BOTTOM_50',
        'SIDE_BY_SIDE_50',
        'APPENDED_FULL_ANIMATION',
        'jump_cut_only',
        'negative_space_overlay',
        'split_screen_card',
        'full_broll_cutaway',
      ];
      if (!VALID_LAYOUTS.includes(seg.layout)) {
        seg.layout = seg.placement === 'fullscreen'
          ? 'full_broll_cutaway'
          : seg.placement === 'none'
            ? 'jump_cut_only'
            : 'negative_space_overlay';
      }

      const matchingScene = sanitized.scenes.find((sc) => sc.segIdx === i) || sanitized.scenes[i];
      if (!seg.placement && matchingScene?.placement) seg.placement = matchingScene.placement;
      if (!seg.motionIntent && matchingScene?.motionIntent) seg.motionIntent = matchingScene.motionIntent;

      // Respect AI-declared tier/placement first; never force every segment into a card
      if (!seg.tier) {
        if (matchingScene?.tier) {
          seg.tier = matchingScene.tier;
        } else if (seg.placement === 'none' || matchingScene?.shouldAnimate === false || seg.layout === 'jump_cut_only') {
          seg.tier = 'tier1_rhythm';
        } else if (seg.placement === 'fullscreen' || seg.layout === 'full_broll_cutaway') {
          seg.tier = 'tier3_hero';
        } else if (seg.microCallout || seg.layout === 'negative_space_overlay') {
          seg.tier = (i === 0) ? 'tier3_hero' : 'tier2_callout';
        } else {
          seg.tier = (i % 3 === 0) ? 'tier3_hero' : (i % 3 === 1 ? 'tier2_callout' : 'tier1_rhythm');
        }
      }
    }
    runningEditTime = seg.editEnd;
  }
  sanitized.totalDuration = +runningEditTime.toFixed(2);

  return { valid: errors.length === 0, manifest: sanitized, errors };
}

