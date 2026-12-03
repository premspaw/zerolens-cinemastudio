// ─────────────────────────────────────────────────────────────────────────────
// WONDER STORYBOARD — Stage 1 validation & normalization.
// Turns raw director JSON into a locked storyboard: contiguous timeline,
// per-beat clay hero/world/props, cleaned elements, 1 story SFX cue per
// beat, fact-checked text, template-locked theme, scenes + cue sheet.
// ─────────────────────────────────────────────────────────────────────────────
import { generateTemplatePalette, buildPipelineAContentHash } from '../../clayPipelineRenderer.js';
import { PIPELINE_A_TEMPLATES } from './templateDefinitions.js';
import { resolveClayHeroKey, normalizeClayProps } from '../templates/clay3d/clayHeroes.js';
import {
  PIPELINE_A_FPS, buildPipelineATimeline, buildCueSheet, buildCaptionsSrt,
  factCheckStoryboardText, buildStoryboardAnalysis, NUMERIC_RX,
} from '../shared/timeline.js';

export { PIPELINE_A_TEMPLATES, resolveClayHeroKey, normalizeClayProps };

const TECHNICAL_META_TEXT_RX = /\b(fbm|mulberry32|parallax\s*\d*(?:\.\d+)?x?|60\s*fps|30\s*fps|\bfps\b|seed\s*\/\/|telemetry|organic\s+surface|continuous\s+60fps|continuous\s+layered\s+svg|keyframe\s+animation|clay\s*3d|paper[\s-]*cut\s*diorama|paper\s*card|cyber\s*neon|black\s*neon|procedural\s*generative|scene\s*0?\d|beat\s*0?\d|0\d\s*\/\s*(?:hook|scene|beat|context|mechanism|climax|payoff|phase)|\d+(?:\.\d+)?s\s*\/\s*\d+(?:\.\d+)?s)\b/i;

export { TECHNICAL_META_TEXT_RX };

export function inferVisualElementsFromBeat(beat, idx, formatUsed, isSingleScene = false) {
  const headline = beat.headline || '';
  const script = beat.script || beat.text || '';
  const visualDesc = beat.visualDesc || `Detailed hero illustration for ${headline || script || 'scene'}`;
  if (isSingleScene) {
    return [
      {
        id: `b${idx + 1}_hero_art`,
        type: 'illustration',
        content: visualDesc,
        subtext: '',
        position: 'center-stage',
        style: formatUsed,
      },
    ];
  }
  return [
    {
      id: `b${idx + 1}_hero_art`,
      type: 'illustration',
      content: visualDesc,
      subtext: '',
      position: 'center-stage',
      style: formatUsed,
    },
    ...(headline && !TECHNICAL_META_TEXT_RX.test(headline)
      ? [
          {
            id: `b${idx + 1}_headline`,
            type: 'headline',
            content: headline,
            subtext: '',
            position: 'upper-center',
            style: 'kinetic-display',
          },
        ]
      : []),
    ...(script && !TECHNICAL_META_TEXT_RX.test(script)
      ? [
          {
            id: `b${idx + 1}_caption`,
            type: 'caption',
            content: script,
            subtext: '',
            position: 'lower-third',
            style: 'word-synced-subtitle',
          },
        ]
      : []),
  ];
}

export function inferMotionBeatsForBeat({
  headline = '',
  script = '',
  visualDesc = '',
  durNum = 3.5,
  elements = [],
  props = [],
} = {}) {
  const cleanScript = String(script || '').trim();
  const sentences = cleanScript
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const heroTarget = elements[0]?.id || 'hero-art';
  const firstPhrase = sentences[0] || headline || 'Visual Entrance';
  const secondPhrase = sentences[1] || (props[0] ? `Featuring ${props[0]}` : 'Dynamic Story Action');

  if (durNum >= 7.0) {
    const midSec = +(durNum * 0.35).toFixed(2);
    const finalSec = +(durNum * 0.70).toFixed(2);
    return [
      {
        cueText: firstPhrase.slice(0, 45),
        startSec: 0.0,
        target: heroTarget,
        action: 'Spring pop-in & scene establishment',
        endState: 'Hero and environment fully active on stage',
        holdReason: '',
      },
      {
        cueText: secondPhrase.slice(0, 45),
        startSec: midSec,
        target: props[0] ? `prop-${String(props[0]).replace(/\s+/g, '_')}` : 'action-layer',
        action: props[0] ? `Reveals and animates ${props[0]} into view` : 'Performs secondary physical gesture and scene development',
        endState: props[0] ? `${props[0]} actively visible alongside hero` : 'Action pose held on stage',
        holdReason: '',
      },
      {
        cueText: (sentences[2] || headline || 'Climax payoff').slice(0, 45),
        startSec: finalSec,
        target: 'stage-focus',
        action: 'Dynamic camera push-in and dramatic payoff elevation',
        endState: 'Key story reveal locked in position before transition',
        holdReason: '',
      },
    ];
  }

  const actionSec = +(Math.max(0.8, Math.min(durNum - 0.8, durNum * 0.40))).toFixed(2);
  return [
    {
      cueText: firstPhrase.slice(0, 45),
      startSec: 0.0,
      target: heroTarget,
      action: 'Spring entrance pop and kinetic headline reveal',
      endState: 'Hero character and scene established on stage',
      holdReason: '',
    },
    {
      cueText: secondPhrase.slice(0, 45),
      startSec: actionSec,
      target: props[0] ? `prop-${String(props[0]).replace(/\s+/g, '_')}` : 'hero-action',
      action: props[0] ? `Reveals ${props[0]} with secondary motion` : 'Secondary physical action and camera push-in',
      endState: 'Props and hero in evolved story state',
      holdReason: '',
    },
  ];
}

export function inferContextualSfxForBeat({ script = '', visualDesc = '', headline = '', role = '', motion = '', index = 0, usedCategories = new Set(), motionBeats = [] } = {}) {
  const combined = `${headline} ${script} ${visualDesc} ${motion}`.toLowerCase();

  // Use silence when a phrase is metaphorical (e.g. "your money grows" over a rising chart),
  // when a change is purely graphical, or when an accent would distract from the spoken line.
  const isPurelyGraphicalOrMetaphorical =
    /\b(chart|graph|diagram|metric|analytics|statistics|trend|bars|line chart|perspective|strategy)\b/.test(combined) &&
    !/\b(clink|tap|click|drop|pour|splash|keys|type|keyboard|coins?|shutter|door)\b/.test(visualDesc.toLowerCase());
  if (isPurelyGraphicalOrMetaphorical) {
    return [];
  }

  const cues = [];

  const resolveCueOffset = (rule) => {
    if (Array.isArray(motionBeats) && motionBeats.length > 0) {
      // Find matching motionBeat event marker (first keypress, contact, notification, button tap)
      const hitMb = motionBeats.find((m) => {
        const text = `${m.action || ''} ${m.target || ''} ${m.cueText || ''}`.toLowerCase();
        if (rule.key.includes('money') && /coin|cash|drop|hit|deposit|save|clink|contact/.test(text)) return true;
        if (rule.key.includes('typing') && /type|key|terminal|code|chat/.test(text)) return true;
        if (rule.key.includes('water') && /pour|splash|drip|drop|wave|coffee/.test(text)) return true;
        if (rule.key.includes('camera') && /snap|photo|shutter|flash/.test(text)) return true;
        if (rule.key.includes('impact') && /land|hit|slam|strike|contact|drop/.test(text)) return true;
        if (rule.key.includes('click') && /tap|click|press|button/.test(text)) return true;
        return false;
      });
      if (hitMb && typeof hitMb.startSec === 'number') {
        return hitMb.startSec;
      }
    }
    return rule.offsetSec;
  };

  const RULES = [
    // 1. Environmental nature: Ocean, water, waves, rain, wind, flight, sky, fire
    { key: 'nature_water', rx: /\b(water|ocean|rain|river|sea|wave|waves|drop|pour|liquid|tea|coffee|drink|splash|tide|current|deep sea|underwater)\b/, soundId: 'drip/drop', category: 'splash', query: 'ocean water wave splash foley', offsetSec: 0.12, gainDb: -6.5, reason: 'Ocean/water physical movement in scene' },
    { key: 'nature_wind', rx: /\b(wind|gust|gale|storm|tornado|hurricane|airborne|wings)\b/, soundId: 'whoosh_big/gust', category: 'whoosh', query: 'powerful wind gust soaring through sky', offsetSec: 0.08, gainDb: -6.5, reason: 'Flight/wind rushing across the scene' },
    { key: 'fire_heat', rx: /\b(fire|flame|burn|spark|heat|cook|kitchen|torch|sun|blaze|ember|inferno|lava)\b/, soundId: 'tap/knuckle', category: 'fire_crackle', query: 'warm fire crackle ember blaze', offsetSec: 0.15, gainDb: -7.5, reason: 'Fire/flame crackle in scene' },
    { key: 'bubble', rx: /\b(bubble|bloop|fizz|carbonated|foam|soap|boiling)\b/, soundId: 'drip/bubble', category: 'splash', query: 'organic liquid bubble pop', offsetSec: 0.15, gainDb: -7.5, reason: 'Liquid bubble effervescence in scene' },

    // 2. Heavy impacts, leaps, explosions, slams, combat, weaponry
    { key: 'blast', rx: /\b(explosion|explode|blast|bomb|detonate|boom|dynamite|grenade|thunder|lightning)\b/, soundId: 'impact/blast', category: 'impact', query: 'massive thunderous explosion blast', offsetSec: 0.18, gainDb: -5.5, reason: 'Explosion or thunderous blast in scene' },
    { key: 'heavy_impact', rx: /\b(earthquake|meteor|boulder|crush|smash|heavy impact|slam|shatter|collapse|crack|quake|break|rock|ground|leap|land|landing|giant|colossal|titan)\b/, soundId: 'impact/deep', category: 'impact', query: 'heavy earth-shaking ground impact rumble', offsetSec: 0.18, gainDb: -6.0, reason: 'Heavy physical impact, leap, or ground slam' },
    { key: 'blade', rx: /\b(sword|blade|slice|slash|katana|knife|cut|razor|sheath|dagger|weapon|spear|arrow|trident)\b/, soundId: 'swish/blade', category: 'whoosh', query: 'clean sharp blade slice whoosh', offsetSec: 0.15, gainDb: -6.5, reason: 'Sharp weapon or blade slash in scene' },
    { key: 'combat_punch', rx: /\b(punch|kick|fight|hit|strike|knockout|tackle|clash|boxing|martial|warrior|battle)\b/, soundId: 'cut_hit/punch', category: 'impact', query: 'powerful martial strike impact', offsetSec: 0.16, gainDb: -6.5, reason: 'Physical combat strike in scene' },
    { key: 'metal_clash', rx: /\b(metal|iron|steel|armor|anvil|hammer|chain|shield|mace|gada|crown)\b/, soundId: 'impact/metal', category: 'impact', query: 'resonant metallic armor/weapon strike', offsetSec: 0.18, gainDb: -7.0, reason: 'Metallic strike or armor resonance' },
    { key: 'fast_motion', rx: /\b(rocket|launch|supersonic|high speed dash)\b/, soundId: 'whoosh_fast/whip', category: 'whoosh', query: 'high-speed aerodynamic whip pass', offsetSec: 0.08, gainDb: -7.0, reason: 'High-velocity rush in scene' },
    { key: 'sub_drop', rx: /\b(sub drop|808|bass drop|deep rumble|earth rumble|sub bass|shockwave|gravity|black hole|void|abyss)\b/, soundId: 'sub_drop/808', category: 'impact', query: 'deep sub-bass shockwave rumble', offsetSec: 0.1, gainDb: -6.5, reason: 'Deep gravitational or shockwave rumble' },
    { key: 'heartbeat_tension', rx: /\b(fear|danger|shock|panic|trap|heart|heartbeat|nervous|pulse|dread)\b/, soundId: 'cut_hit/kick', category: 'heartbeat', query: 'deep sub heartbeat pulse tension', offsetSec: 0.2, gainDb: -7.5, reason: 'Heartbeat pulse for tension/danger beat' },

    // 3. Celestial, radiant aura, magic, vehicles, or coins (physical foley only, zero musical instruments)
    { key: 'divine_shimmer', rx: /\b(divine|god|hanuman|celestial|aura|halo|glow|radiant|cosmic|star|stars|galaxy|universe|shimmer|sacred|blessing|spirit|golden light)\b/, soundId: 'whoosh_big/swell', category: 'whoosh', query: 'powerful atmospheric air swell', offsetSec: 0.14, gainDb: -7.5, reason: 'Atmospheric air swell in scene' },
    { key: 'vehicle_drive', rx: /\b(car|drive|driving|vehicle|engine|motor|highway|drift|accelerate)\b/, soundId: 'whoosh_fast/whip', category: 'whoosh', query: 'aerodynamic road rush pass', offsetSec: 0.12, gainDb: -7.0, reason: 'Vehicle/motion rush in scene' },
    { key: 'money', rx: /\b(money|cash|revenue|profit|dollar|rupee|wealth|coin|coins|bank|price|cost|million|billion|treasure|\$)\b/, soundId: 'pro_tap/glass', category: 'click', query: 'crisp physical coin clink', offsetSec: 0.2, gainDb: -7.5, reason: 'Physical clink in scene' },

    // 4. Technology, keyboards, coding, camera, glitches
    { key: 'camera', rx: /\b(camera|shutter|photo|snap|flash|lens|picture|portrait|selfie|capture)\b/, soundId: 'shutter/dslr', category: 'camera_shutter', query: 'crisp DSLR camera shutter click', offsetSec: 0.18, gainDb: -7.5, reason: 'Camera shutter action in scene' },
    { key: 'typing', rx: /\b(type|typing|keyboard|code|coding|terminal|text message|chat|laptop|developer)\b/, soundId: 'typing_key/clicky', category: 'keyboard', query: 'mechanical keyboard key tap', offsetSec: 0.15, gainDb: -8.0, reason: 'Keyboard typing in scene' },
    { key: 'glitch', rx: /\b(glitch|matrix|bug|corrupt|distortion|cyber|pixel|error|static|hologram|hacker)\b/, soundId: 'glitch/burst', category: 'zap', query: 'digital glitch static burst', offsetSec: 0.12, gainDb: -8.0, reason: 'Digital glitch effect in scene' },

    // 5. Tactile crafts, paper, books, clay, wood, glass
    { key: 'paper_book', rx: /\b(page|book|paper|letter|write|scroll|document|diary|notebook|origami)\b/, soundId: 'swipe/paper', category: 'page_turn', query: 'crisp paper page turn rustle', offsetSec: 0.12, gainDb: -8.0, reason: 'Paper/page movement in scene' },
    { key: 'clay_tactile', rx: /\b(clay|plasticine|sculpt|mold|squish|wood|knock|table|desk|door|wooden)\b/, soundId: 'knock/wood', category: 'click', query: 'warm tactile wooden/clay knock', offsetSec: 0.16, gainDb: -8.0, reason: 'Tactile craft or wood knock in scene' },
    { key: 'glass', rx: /\b(glass|crystal|delicate|fragile|window|mirror|ice)\b/, soundId: 'pro_tap/glass', category: 'chime', query: 'delicate crystalline glass tap', offsetSec: 0.15, gainDb: -8.5, reason: 'Glass or crystal element in scene' },
    { key: 'timer_tick', rx: /\b(tick|clock|timer|stopwatch|countdown|watch)\b/, soundId: 'hover_tick/ping', category: 'click', query: 'precision clock tick', offsetSec: 0.1, gainDb: -8.5, reason: 'Clock/timer ticking in scene' },
  ];

  for (const rule of RULES) {
    if (rule.rx.test(combined) && !usedCategories.has(rule.key)) {
      cues.push({
        soundId: rule.soundId,
        category: rule.category,
        query: rule.query,
        offsetSec: resolveCueOffset(rule),
        gainDb: rule.gainDb,
        reason: rule.reason,
      });
      usedCategories.add(rule.key);
      break; // Strictly 1 story-matched sound effect per beat
    }
  }

  // Second pass without usedCategories restriction if the scene still matches a physical rule
  if (cues.length === 0) {
    for (const rule of RULES) {
      if (rule.rx.test(combined)) {
        cues.push({
          soundId: rule.soundId,
          category: rule.category,
          query: rule.query,
          offsetSec: resolveCueOffset(rule),
          gainDb: rule.gainDb,
          reason: rule.reason,
        });
        break;
      }
    }
  }

  // If no physical keyword matched, leave silent — never force fallback whooshes across cuts
  if (cues.length === 0) {
    return [];
  }

  return cues.slice(0, 1);
}

/**
 * Derives retention-optimized kinetic typography:
 * - caption: punchy on-screen hook (<= 3 words, uppercase)
 * - subtitle: clean spoken narration line (<= 30 characters per line)
 */
export function deriveCaptionAndSubtitle(headline = '', script = '') {
  const headWords = String(headline || '')
    .trim()
    .replace(/[^\w\s-]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  const caption = (headWords.slice(0, 3).join(' ') || 'VISUAL STORY').toUpperCase();

  const cleanScript = String(script || '').trim();
  const words = cleanScript.split(/\s+/).filter(Boolean);
  const lines = [];
  let currentLine = '';

  for (const w of words) {
    if (!currentLine) {
      currentLine = w;
    } else if ((currentLine + ' ' + w).length <= 30) {
      currentLine += ' ' + w;
    } else {
      lines.push(currentLine);
      if (lines.length >= 2) break;
      currentLine = w;
    }
  }
  if (currentLine && lines.length < 2) {
    lines.push(currentLine);
  }
  const subtitle = lines.join('\n') || cleanScript.slice(0, 58);

  return { caption, subtitle };
}

/**
 * Storyboard Normalizer — runs before code generation to guarantee contract validity.
 * - Aliases scenes ↔ beats without breaking Argon/Wonder contracts
 * - Derives caption (<=3 words) and subtitle (<=30 chars/line)
 * - Verifies heroKey and world presence with optional strict blocking
 */
export function normalizeWonderStoryboard(raw = {}, opts = {}) {
  const rawObj = raw && typeof raw === 'object' ? { ...raw } : {};
  // Alias scenes -> beats if beats is missing
  if (!Array.isArray(rawObj.beats) || rawObj.beats.length === 0) {
    if (Array.isArray(rawObj.scenes) && rawObj.scenes.length > 0) {
      rawObj.beats = rawObj.scenes;
    }
  }

  // Pre-validate heroKey / world if strict validation is requested
  const inputBeats = Array.isArray(rawObj.beats) ? rawObj.beats : [];
  if (opts.strict && inputBeats.length > 0) {
    for (let idx = 0; idx < inputBeats.length; idx++) {
      const b = inputBeats[idx] || {};
      const hero = String(b.heroKey || b.hero?.object || b.hero || '').trim();
      const world = String(b.world || '').trim();
      if (!hero && !b.visualDesc) {
        throw new Error(`Storyboard normalization error at beat ${idx + 1}: Missing required field "heroKey".`);
      }
      if (!world && !b.visualDesc) {
        throw new Error(`Storyboard normalization error at beat ${idx + 1}: Missing required field "world".`);
      }
    }
  }

  return validateWonderStoryboard(rawObj, opts);
}

export function validateWonderStoryboard(raw, { durationNum = 15, formatUsed = 'paperCard', prompt = '', aspectRatio = '9:16', singleSceneMode = false, soundEffectsEnabled = true, characterBible = null, audioLockedSchedule = [] } = {}) {
  const templateTheme = PIPELINE_A_TEMPLATES[formatUsed] || PIPELINE_A_TEMPLATES.paperCard;
  const rawBeatsInput = Array.isArray(raw?.beats) && raw.beats.length > 0
    ? raw.beats
    : Array.isArray(raw?.scenes) && raw.scenes.length > 0
    ? raw.scenes
    : [];

  const validAudioSlots = Array.isArray(audioLockedSchedule)
    ? audioLockedSchedule.filter((s) => s && typeof s.start === 'number' && typeof s.end === 'number' && s.end > s.start)
    : [];
  const hasLockedAudioSlots = !singleSceneMode && validAudioSlots.length >= 2;

  const isSingleScene = Boolean(!hasLockedAudioSlots && singleSceneMode && rawBeatsInput.length <= 1);
  const rawBeats = isSingleScene && rawBeatsInput.length > 1
    ? [
        {
          ...rawBeatsInput[0],
          start: 0,
          end: durationNum,
          durNum: durationNum,
          role: 'scene',
          label: 'Continuous Scene',
          headline: raw?.title || rawBeatsInput[0]?.headline || prompt,
          script: rawBeatsInput.map((b) => String(b?.script || b?.text || '').trim()).filter(Boolean).join(' ') || prompt,
          visualDesc: rawBeatsInput.map((b) => String(b?.visualDesc || '').trim()).filter(Boolean).join(' | '),
          motion: rawBeatsInput.map((b) => String(b?.motion || '').trim()).filter(Boolean).join(' '),
          elements: rawBeatsInput
            .flatMap((b) => (Array.isArray(b?.elements) ? b.elements : []))
            .filter((el) => el && String(el.type || '').toLowerCase() !== 'badge')
            .slice(0, 6),
        },
      ]
    : rawBeatsInput;

  // Duration-proportional natural count (~2.6s-3.2s per beat when audio uploaded, ~3.4s otherwise):
  const durationShotCap =
    durationNum <= 6 ? 2 : durationNum <= 12 ? 5 : durationNum <= 22 ? 8 : durationNum <= 38 ? 13 : 20;
  const naturalCount =
    Math.max(2, Math.min(durationShotCap, Math.round(durationNum / 3.2)));

  // HARD AUDIO-BEAT ENFORCEMENT LAW:
  // When uploaded audio schedule exists (`hasLockedAudioSlots`), NEVER accept a collapsed 2-3 beat LLM output!
  // Always lock `targetCount` strictly to `validAudioSlots.length` across ALL templates.
  const targetCount = isSingleScene
    ? 1
    : hasLockedAudioSlots
      ? validAudioSlots.length
      : rawBeats.length >= 2
        ? rawBeats.length
        : naturalCount;
  const step = +(durationNum / targetCount).toFixed(2);
  const minBeatDur = Math.max(0.6, Math.min(1.8, +(step * 0.65).toFixed(2)));

  // Calculate raw total duration so we can proportionally scale beats to fit durationNum cleanly
  const rawDurations = [];
  for (let i = 0; i < targetCount; i++) {
    if (hasLockedAudioSlots && validAudioSlots[i]) {
      rawDurations.push(Math.max(0.5, validAudioSlots[i].end - validAudioSlots[i].start));
      continue;
    }
    const rb = rawBeats[i] || {};
    const d = Number(rb.durNum) || (typeof rb.end === 'number' && typeof rb.start === 'number' && rb.end > rb.start ? rb.end - rb.start : step);
    rawDurations.push(Math.max(0.5, d));
  }
  const rawTotal = rawDurations.reduce((acc, v) => acc + v, 0) || durationNum;
  const scaleFactor = durationNum / rawTotal;

  let cursor = 0;
  const beats = [];
  const usedSfxKeys = new Set();

  const deriveHeadlineFromPhrase = (phrase = '', fallbackIdx = 0) => {
    const stop = new Set(['the', 'and', 'but', 'for', 'with', 'that', 'this', 'from', 'into', 'they', 'them', 'their', 'have', 'been', 'were', 'when', 'what', 'your', 'just', 'very', 'then']);
    const cleaned = String(phrase || '')
      .replace(/[^\w\s'-]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    if (!cleaned.length) return `SCENE ${fallbackIdx + 1}`;
    const salient = cleaned.filter((w) => w.length > 2 && !stop.has(w.toLowerCase()));
    const picked = (salient.length >= 2 ? salient.slice(0, 4) : cleaned.slice(0, 4)).join(' ').toUpperCase();
    return picked || `MOMENT ${fallbackIdx + 1}`;
  };

  for (let i = 0; i < targetCount; i++) {
    const audioSlot = hasLockedAudioSlots ? validAudioSlots[i] : null;
    const mappedRawIdx = rawBeats.length === targetCount
      ? i
      : rawBeats.length > 0
        ? Math.min(rawBeats.length - 1, Math.floor((i / Math.max(1, targetCount)) * rawBeats.length))
        : 0;
    const isSubdividedBeat = rawBeats.length > 0 && rawBeats.length !== targetCount;
    const rb = (rawBeats.length === targetCount ? rawBeats[i] : rawBeats[mappedRawIdx]) || {};
    const isLast = i === targetCount - 1;
    let start;
    let end;
    let durNum;
    if (audioSlot) {
      start = +Math.max(0, audioSlot.start).toFixed(2);
      end = isLast ? +durationNum.toFixed(2) : +Math.max(start + 0.5, audioSlot.end).toFixed(2);
      durNum = +Math.max(0.5, end - start).toFixed(2);
      cursor = end;
    } else {
      const scaledDur = +(rawDurations[i] * scaleFactor).toFixed(2);
      const maxRemainingForThisBeat = Math.max(minBeatDur, durationNum - cursor - (targetCount - 1 - i) * minBeatDur);
      const clampedDur = Math.max(minBeatDur, Math.min(maxRemainingForThisBeat, scaledDur || step));
      start = +cursor.toFixed(2);
      end = isLast ? +durationNum.toFixed(2) : +Math.min(durationNum - (targetCount - 1 - i) * minBeatDur, start + clampedDur).toFixed(2);
      durNum = +Math.max(0.6, end - start).toFixed(2);
      cursor = end;
    }

    const roles = ['hook', 'context', 'build', 'conflict', 'mechanism', 'shift', 'climax', 'revelation', 'payoff', 'takeaway', 'cta'];
    const role = isSingleScene
      ? 'scene'
      : String(rb.role || roles[i % roles.length]);
    const label = isSingleScene
      ? String(rb.label && !/\b(hook|climax|payoff|cta|beat\s*\d)\b/i.test(rb.label) ? rb.label : 'Continuous Scene')
      : String(rb.label || `Beat ${i + 1} • ${role.charAt(0).toUpperCase() + role.slice(1)}`);
    const normStr = (val, fallback = '') => {
      if (!val) return fallback;
      if (typeof val === 'string') return val.trim();
      if (typeof val === 'object') {
        if (typeof val.description === 'string') return val.description.trim();
        if (typeof val.text === 'string') return val.text.trim();
        if (typeof val.script === 'string') return val.script.trim();
        if (typeof val.action === 'string') return val.action.trim();
        return Object.entries(val).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join('; ');
      }
      return String(val).trim();
    };

    const slotScript = audioSlot?.text ? String(audioSlot.text).trim() : '';
    const script = slotScript || normStr(rb.script || rb.text || rb.voiceover?.script, prompt || `Scene ${i + 1}`);
    const headline = isSubdividedBeat
      ? deriveHeadlineFromPhrase(script, i)
      : normStr(
          rb.headline,
          deriveHeadlineFromPhrase(script, i)
        );
    const baseVisualDesc = normStr(
      rb.visualDesc,
      `Detailed hero illustration depicting "${prompt || headline}" with custom character anatomy, environment colors, multi-plane depth, and continuous lighting.`
    );
    const visualDesc = isSubdividedBeat
      ? `Scene ${i + 1} (${formatUsed}) visually acting out "${script}" (${headline}): ${baseVisualDesc}`
      : baseVisualDesc;
    const motion = normStr(
      rb.motion,
      'Smooth character and environment motion across depth layers.'
    );
    const cameraCycle = ['auto-zoom-in', 'parallax-drift', 'pan-right', 'zoom-out', 'handheld-breathe', 'tilt-up'];
    const camera = isSubdividedBeat
      ? cameraCycle[i % cameraCycle.length]
      : normStr(rb.camera, cameraCycle[i % cameraCycle.length]);
    const layoutCycle = [
      'establishing-world',
      'close-up-focal',
      'split-contrast',
      'animated-mechanism',
      'tilted-cascade',
      'climax-transformation',
    ];
    const prevBeatOut = i > 0 ? beats[i - 1] : null;
    const rawLayout = String(rb.layout || '').trim();
    const defaultLayout = isSingleScene
      ? 'full-bleed-scene'
      : i === targetCount - 1
        ? 'climax-transformation'
        : layoutCycle[i % layoutCycle.length];
    const layout =
      !isSingleScene && rawLayout && prevBeatOut && rawLayout === prevBeatOut.layout
        ? layoutCycle[(i + 1) % layoutCycle.length]
        : rawLayout || defaultLayout;
    const lighting = String(rb.lighting || templateTheme.effect).trim();
    const transition = String(rb.transition || (isSingleScene || i === targetCount - 1 ? 'continuous-loop' : 'whip-pan-morph')).trim();
    const tone = String(rb.tone || (isSingleScene ? 'cinematic' : i === 0 ? 'hook' : i === targetCount - 1 ? 'payoff' : 'revelation')).trim();

    const bannedElementTypes = new Set(['badge', 'hud', 'telemetry', 'tag', 'pill', 'meta', 'counter', 'timer']);
    const cleanedInputElements = Array.isArray(rb.elements)
      ? rb.elements.filter((el) => {
          if (!el) return false;
          const t = String(el.type || '').toLowerCase();
          if (bannedElementTypes.has(t)) return false;
          if (isSingleScene && (t === 'headline' || t === 'caption' || t === 'subtitle' || t === 'text')) return false;
          const c = String(el.content || el.text || '').trim();
          if (TECHNICAL_META_TEXT_RX.test(c)) return false;
          return true;
        })
      : [];

    const elements =
      cleanedInputElements.length >= 1
        ? cleanedInputElements.map((el, eIdx) => {
            const rawSub = String(el?.subtext || '').trim();
            return {
              id: String(el?.id || `b${i + 1}_el${eIdx + 1}`),
              type: String(el?.type || 'illustration'),
              content: String(el?.content || el?.text || visualDesc),
              subtext: TECHNICAL_META_TEXT_RX.test(rawSub) || isSingleScene ? '' : rawSub,
              position: String(el?.position || 'center'),
              style: String(el?.style || formatUsed),
            };
          })
        : inferVisualElementsFromBeat({ headline, script, visualDesc, motion, role, label }, i, formatUsed, isSingleScene);

    const animationCues =
      Array.isArray(rb.animationCues) && rb.animationCues.length > 0
        ? rb.animationCues.map((cue, cIdx) => ({
            at: typeof cue?.at === 'number' ? cue.at : +(cIdx * 0.25).toFixed(2),
            target: String(cue?.target || elements[0]?.id || 'hero'),
            action: String(cue?.action || 'spring-enter'),
            easing: String(cue?.easing || 'cubic-bezier(0.22, 1, 0.36, 1)'),
            detail: String(cue?.detail || motion),
          }))
        : [
            { at: 0.0, target: 'background-stage', action: 'atmosphere-fade-in', easing: 'ease-out', detail: lighting },
            { at: 0.12, target: `b${i + 1}_hero_art`, action: 'hero-svg-choreography', easing: 'spring(180,16)', detail: visualDesc },
            { at: 0.22, target: `b${i + 1}_headline`, action: 'kinetic-word-stagger', easing: 'cubic-bezier(0.16,1,0.3,1)', detail: headline },
            { at: 0.85, target: 'scene-container', action: transition, easing: 'ease-in-out', detail: camera },
          ];

    const rawMotionBeats = Array.isArray(rb.motionBeats) && rb.motionBeats.length > 0
      ? rb.motionBeats
      : Array.isArray(rb.motion_beats) && rb.motion_beats.length > 0
      ? rb.motion_beats
      : [];

    const inferredCues = inferContextualSfxForBeat({
      script,
      visualDesc,
      headline,
      role,
      motion,
      index: i,
      usedCategories: usedSfxKeys,
      motionBeats: rawMotionBeats,
    });

    const GENERIC_TEMPLATE_SOUND_IDS = new Set([
      'pluck/kalimba',
      'pluck/kalimba_soft',
      'ui_pop/soft',
      'pro_pop_in/round',
      'mallet/glock',
      'riser/dark',
      'whoosh_fast/crisp',
    ]);
    const sceneTextLower = `${headline} ${script} ${visualDesc}`.toLowerCase();

    // Give one stage authority over silence: explicit [] must survive normalization,
    // while valid ElevenLabs SFX v3 cues (`query` + optional `durationSec`, without legacy `soundId`)
    // MUST be preserved intact instead of being dropped into [].
    const hasExplicitArray = Array.isArray(rb.sfxCues);
    const normalizedExplicitCues = hasExplicitArray
      ? rb.sfxCues
          .filter((c) => c && (String(c.query || c.prompt || '').trim() || String(c.soundId || '').trim()) && String(c.query || c.prompt || '').trim().toLowerCase() !== 'none')
          .slice(0, 3) // Allow up to 3 foreground/transition cues per shot
          .map((c) => {
            const rawId = String(c.soundId || '').trim();
            const rawQuery = String(c.query || c.prompt || '').trim();
            const inferred = inferredCues[0];
            const isGenericTemplate =
              !rawQuery &&
              GENERIC_TEMPLATE_SOUND_IDS.has(rawId) &&
              inferred &&
              inferred.soundId !== rawId &&
              !/\b(kalimba|money|coin|cash|ui|button|badge|notification)\b/.test(sceneTextLower);
            const rawDur = Number(c.durationSec ?? c.durationSeconds);
            const durationSec = Number.isFinite(rawDur) && rawDur > 0
              ? Math.min(4.0, Math.max(0.25, +rawDur.toFixed(2)))
              : undefined;
            const maxOffset = Math.max(0, +(durNum - 0.12).toFixed(2));
            const offsetSec = Math.min(
              maxOffset,
              Math.max(0, typeof c.offsetSec === 'number' && Number.isFinite(c.offsetSec) ? +c.offsetSec.toFixed(2) : (inferred?.offsetSec ?? 0.15))
            );
            if (isGenericTemplate) {
              return {
                soundId: inferred.soundId,
                category: inferred.category,
                query: inferred.query,
                offsetSec,
                ...(durationSec !== undefined ? { durationSec } : {}),
                gainDb: typeof c.gainDb === 'number' ? c.gainDb : inferred.gainDb,
                reason: inferred.reason,
              };
            }
            const targetSoundId = rawId && rawId.toLowerCase() !== 'none'
              ? rawId
              : (inferred?.soundId && inferred.soundId.toLowerCase() !== 'none' ? inferred.soundId : '');
            const finalQuery = rawQuery || inferred?.query || targetSoundId;
            if (!finalQuery || finalQuery.toLowerCase() === 'none') {
              return null;
            }
            return {
              ...(targetSoundId ? { soundId: targetSoundId } : {}),
              category: String(c.category || inferred?.category || 'foley'),
              query: finalQuery,
              offsetSec,
              ...(durationSec !== undefined ? { durationSec } : {}),
              gainDb: typeof c.gainDb === 'number' ? c.gainDb : -7.5,
              reason: String(c.reason || inferred?.reason || 'Story-matched ElevenLabs sound cue'),
            };
          })
          .filter(Boolean)
      : [];
    const sfxCues = soundEffectsEnabled === false
      ? []
      : hasExplicitArray
      ? (rb.sfxCues.length === 0
          ? [] // Explicit silence: intentional [] must be preserved
          : (normalizedExplicitCues.length > 0 ? normalizedExplicitCues : inferredCues.slice(0, 2)))
      : inferredCues.slice(0, 2);

    const cleanCue = (val) => {
      const s = String(val || '').trim();
      if (!s || /^none$/i.test(s) || /soft air whoosh on entrance|subtle harmonic riser|warm tactile bass thud|subtle studio atmosphere/i.test(s)) {
        return 'none';
      }
      return s;
    };

    const primaryCue = sfxCues[0];
    const secondaryCue = sfxCues[1];

    // Clay hero identity for THIS beat: explicit LLM heroKey wins, keyword
    // inference from the beat's own text is the fallback — never a truncated
    // visualDesc sentence (that collapsed every beat to one preset icon).
    const heroKey = resolveClayHeroKey(rb.heroKey || rb.hero?.object || rb.hero, visualDesc, headline, script);
    let beatWorld = String(rb.world || '').trim().slice(0, 24);
    if (!beatWorld) {
      const combined = `${visualDesc} ${script} ${headline}`.toLowerCase();
      if (/beach|ocean|sea|coast|sand|waves|shore/i.test(combined)) beatWorld = 'beach';
      else if (/space|galaxy|planet|orbit|stars|cosmos/i.test(combined)) beatWorld = 'space';
      else if (/temple|egypt|tomb|pyramid|ruins/i.test(combined)) beatWorld = 'temple';
      else if (/kitchen|cook|food|recipe/i.test(combined)) beatWorld = 'kitchen';
      else if (/city|street|urban|road|highway/i.test(combined)) beatWorld = 'city';
      else if (/forest|jungle|woods|trees|nature/i.test(combined)) beatWorld = 'forest';
      else beatWorld = 'studio';
    }
    const beatProps = normalizeClayProps(rb.props || rb.hero?.props, visualDesc, headline, script);
    const { caption, subtitle } = deriveCaptionAndSubtitle(headline, script);

    const motionBeats = rawMotionBeats.length > 0
      ? rawMotionBeats
          .filter((mb) => mb && (mb.cueText || mb.action || mb.target))
          .map((mb, mIdx) => ({
            cueText: String(mb.cueText || mb.phrase || (mIdx === 0 ? headline : script.slice(0, 35))).trim(),
            startSec: +(Math.max(0, Math.min(durNum - 0.2, typeof mb.startSec === 'number' ? mb.startSec : typeof mb.time === 'number' ? mb.time : +(mIdx * (durNum / Math.max(1, rawMotionBeats.length))).toFixed(2)))).toFixed(2),
            target: String(mb.target || elements[0]?.id || 'hero').trim(),
            action: String(mb.action || 'develops story action and visual detail').trim(),
            endState: String(mb.endState || 'remains visible in final position').trim(),
            holdReason: String(mb.holdReason || '').trim(),
          }))
      : inferMotionBeatsForBeat({ headline, script, visualDesc, durNum, elements, props: beatProps });

    const rawPalettePreset = String(rb.palettePreset || '').trim();
    const palettePreset = rawPalettePreset || (
      i === 0 ? 'morning_pastoral' :
      /night|traged|dark|shadow|grief|fear/i.test(`${visualDesc} ${script}`) ? 'night_tragedy' :
      /storm|sea|ocean|ship|rain|thunder|wave/i.test(`${visualDesc} ${script}`) ? 'stormy_maritime' :
      /king|castle|lord|court|sword|feudal|noir/i.test(`${visualDesc} ${script}`) ? 'feudal_noir' :
      /dusk|betray|lie|sunset|twilight|cheat/i.test(`${visualDesc} ${script}`) ? 'dusk_betrayal' :
      /dawn|hope|moral|redemp|sunrise|lesson/i.test(`${visualDesc} ${script}`) ? 'dawn_redemption' :
      'morning_pastoral'
    );
    const paletteTokens = rb.paletteTokens && typeof rb.paletteTokens === 'object' ? rb.paletteTokens : null;
    const castIds = Array.isArray(rb.castIds)
      ? rb.castIds.map((c) => String(c || '').trim()).filter(Boolean)
      : Array.isArray(rb.cast)
        ? rb.cast.map((c) => (typeof c === 'string' ? c.trim() : String(c?.id || '').trim())).filter(Boolean)
        : [];
    const framingCycle = ['Wide', 'Medium Action', 'Mood Cut'];
    const cameraFraming = isSubdividedBeat
      ? framingCycle[i % framingCycle.length]
      : String(rb.cameraFraming || framingCycle[i % framingCycle.length]).trim();

    const rawWordList = Array.isArray(audioSlot?.words) && audioSlot.words.length > 0
      ? audioSlot.words
      : Array.isArray(rb.words) && rb.words.length > 0
        ? rb.words
        : [];
    const beatWords = rawWordList.length > 0
      ? rawWordList
          .map((w) => ({
            word: String(w?.word || w?.text || '').trim(),
            start: +Math.max(start, Math.min(end, Number(w?.start ?? start))).toFixed(3),
            end: +Math.max(start, Math.min(end, Number(w?.end ?? end))).toFixed(3),
          }))
          .filter((w) => w.word && w.end >= w.start)
      : (hasLockedAudioSlots && script)
        ? (() => {
            const toks = script.split(/\s+/).filter(Boolean);
            if (!toks.length) return [];
            const wStep = durNum / toks.length;
            return toks.map((tok, wi) => ({
              word: tok,
              start: +(start + wi * wStep).toFixed(3),
              end: +(start + (wi + 1) * wStep).toFixed(3),
            }));
          })()
        : [];

    beats.push({
      id: i + 1,
      role,
      label,
      start,
      end,
      durNum,
      duration: `${durNum}s`,
      headline,
      caption,
      subtitle,
      script,
      text: script,
      ...(beatWords.length > 0 ? { words: beatWords } : {}),
      visualDesc,
      palettePreset,
      ...(paletteTokens ? { paletteTokens } : {}),
      ...(castIds.length ? { castIds } : {}),
      cameraFraming,
      heroKey,
      world: beatWorld,
      props: beatProps,
      motion,
      camera,
      layout,
      lighting,
      transition,
      tone,
      renderNotes: String(
        rb.renderNotes ||
          `Draw custom multi-part SVG artwork for "${headline}" using ${templateTheme.name} palette (${templateTheme.bg}, ${templateTheme.accent}, ${templateTheme.secondary}).`
      ),
      voiceover: {
        enabled: true,
        script,
        voiceTone: String(rb.voiceover?.voiceTone || 'engaging, expressive storyteller'),
        emphasisWords: Array.isArray(rb.voiceover?.emphasisWords)
          ? rb.voiceover.emphasisWords
          : headline.split(/\s+/).slice(0, 3),
      },
      sfxCues,
      sound: {
        whoosh: cleanCue(rb.sound?.whoosh) !== 'none' ? cleanCue(rb.sound?.whoosh) : (primaryCue?.category === 'whoosh' ? primaryCue.query : 'none'),
        riser: cleanCue(rb.sound?.riser) !== 'none' ? cleanCue(rb.sound?.riser) : (primaryCue?.category === 'tonal' ? primaryCue.query : 'none'),
        impact: cleanCue(rb.sound?.impact) !== 'none' ? cleanCue(rb.sound?.impact) : (primaryCue?.category === 'impact' || primaryCue?.category === 'foley' || primaryCue?.category === 'ui' ? primaryCue.query : 'none'),
        ambience: cleanCue(rb.sound?.ambience) !== 'none' ? cleanCue(rb.sound?.ambience) : (secondaryCue?.category === 'ambience' ? secondaryCue.query : primaryCue?.category === 'ambience' ? primaryCue.query : 'none'),
      },
      elements,
      animationCues,
      motionBeats,
    });
  }

  // A2 Fact check: figures with no source in the user input are dropped from
  // on-screen/spoken text and recorded as unsupported claims.
  const claims = [];
  for (const beat of beats) {
    for (const field of ['headline', 'script']) {
      const checked = factCheckStoryboardText(beat[field], prompt);
      beat[field] = checked.text;
      for (const c of checked.claims) claims.push({ ...c, beatId: beat.id, field });
    }
    beat.text = beat.script;
    if (beat.voiceover) beat.voiceover.script = beat.script;
  }

  // Lock theme to the chosen template, UNLESS a customStyle / auto theme explicitly provides its own cloned palette
  const hasCustomThemeOverride = Boolean(
    raw?.customStyleMode ||
    raw?.customStyle?.palette ||
    (raw?.theme && formatUsed === 'auto')
  );
  const customPal = raw?.customStyle?.palette || (hasCustomThemeOverride ? raw?.theme : null) || {};
  const theme = {
    ...templateTheme,
    ...(hasCustomThemeOverride && raw?.theme ? raw.theme : {}),
    name: customPal.name || raw?.customStyle?.name || templateTheme.name,
    bg: customPal.bg || templateTheme.bg,
    paper: customPal.paper || templateTheme.paper,
    ink: customPal.ink || templateTheme.ink,
    accent: customPal.accent || templateTheme.accent,
    secondary: customPal.secondary || templateTheme.secondary,
    ...(customPal.muted ? { muted: customPal.muted } : {}),
    ...(customPal.border ? { border: customPal.border } : {}),
    effect: raw?.customStyle?.artDirection || templateTheme.effect,
  };

  const analysisObj = buildStoryboardAnalysis(beats, prompt, durationNum);
  const templatePalette = generateTemplatePalette(formatUsed, analysisObj.palette_seed, analysisObj.mood, `${prompt} ${beats[0]?.visualDesc || ''}`);
  const cueSheet = buildCueSheet(beats);
  const scenes = beats.map((b, idx) => {
    const t0 = Number(b.start) || 0;
    const t1 = Number(b.end) || durationNum;
    const capWords = String(b.headline || b.script || 'CLAY REEL').trim().split(/\s+/).slice(0, 5);
    const keyword = capWords[capWords.length - 1] || 'KEY';
    const subWords = String(b.script || '').trim().split(/\s+/).filter(Boolean);
    const wDur = subWords.length > 0 ? (t1 - t0) / subWords.length : 0;
    const parts = subWords.map((w, wi) => ({
      word: w,
      t0: +(t0 + wi * wDur).toFixed(3),
      t1: +(t0 + (wi + 1) * wDur).toFixed(3),
    }));
    const beatNumMatch = String(`${b.headline} ${b.script}`).match(NUMERIC_RX)?.[0]?.trim() || null;
    let sceneNumber = null;
    if (beatNumMatch) {
      const nv = parseFloat(beatNumMatch.replace(/,/g, ''));
      const nu = beatNumMatch.replace(/[\d,.\s]+/, '').trim();
      if (Number.isFinite(nv) && nv > 0) {
        sceneNumber = { value: nv, unit: nu, label: keyword, tin: +(t0 + 0.15).toFixed(2), tout: +(t1 - 0.1).toFixed(2) };
      }
    }
    const sceneSfx = cueSheet
      .filter((c) => c.beatId === b.id && c.kind !== 'ambience')
      .map((c) => ({ t: c.t, cue: c.cue, gain: c.gain }));
    return {
      id: b.id || idx + 1,
      t0,
      t1,
      world: b.world || analysisObj.world || 'studio',
      hero: {
        object: b.heroKey || resolveClayHeroKey('', b.visualDesc, b.headline, b.script),
        heroKey: b.heroKey || resolveClayHeroKey('', b.visualDesc, b.headline, b.script),
        personality: String(b.tone || 'curious'),
        action: String(b.motion || 'squash-and-stretch'),
        props: Array.isArray(b.props) && b.props.length ? b.props : ['sparkle', 'orb'],
      },
      caption: {
        text: capWords.join(' '),
        keyword,
        tin: +(t0 + 0.08).toFixed(2),
        tout: +(Math.max(t0 + 0.25, t1 - 0.08)).toFixed(2),
      },
      number: sceneNumber,
      subtitle: {
        text: String(b.script || ''),
        parts,
      },
      sfx: sceneSfx,
    };
  });

  const seedInt = [...String(prompt || 'zerolens')].reduce((acc, ch) => ((acc * 31 + ch.charCodeAt(0)) >>> 0), 1337) % 1000000;

  const normalizedCast = Array.isArray(raw?.cast)
    ? raw.cast
        .filter((c) => c && (c.id || c.name))
        .map((c, idx) => ({
          id: String(c.id || `cast_${idx + 1}`).trim(),
          name: String(c.name || c.id || `Character ${idx + 1}`).trim(),
          role: String(c.role || 'supporting').trim(),
          silhouette: String(c.silhouette || '').trim(),
          wardrobe: String(c.wardrobe || '').trim(),
          palette: String(c.palette || '').trim(),
          outlineColor: String(c.outlineColor || '#EAE8E0').trim(),
          signatureProp: String(c.signatureProp || '').trim(),
        }))
    : [];

  return {
    title: String(raw?.title || prompt || 'ZeroEdits Motion Reel').slice(0, 90),
    duration: durationNum,
    fps: PIPELINE_A_FPS,
    seed: seedInt,
    world: analysisObj.world || 'studio',
    aspectRatio,
    format: formatUsed,
    palette: templatePalette,
    ...(normalizedCast.length ? { cast: normalizedCast } : {}),
    globalDirection: {
      artStyle: String(raw?.globalDirection?.artStyle || templateTheme.effect),
      lighting: String(raw?.globalDirection?.lighting || 'Studio three-point lighting with rim highlights'),
      cameraPhilosophy: String(raw?.globalDirection?.cameraPhilosophy || 'Continuous 60fps parallax and depth-of-field motion'),
      colorProgression: String(
        raw?.globalDirection?.colorProgression ||
          `Primary ${templateTheme.bg} -> Surface ${templateTheme.paper} -> Accent ${templateTheme.accent} & ${templateTheme.secondary}`
      ),
      soundscape: String(raw?.globalDirection?.soundscape || 'Synchronized tactile foley, whooshes, and warm bass impacts'),
    },
    theme,
    beats,
    scenes,
    analysis: analysisObj,
    claims,
    timeline: buildPipelineATimeline(beats, durationNum),
    cueSheet,
    cues: cueSheet.filter((c) => c.kind !== 'ambience').map((c) => ({ t: c.t, cue: c.cue, gain: c.gain })),
    captionsSrt: buildCaptionsSrt(beats),
    contentHash: buildPipelineAContentHash({
      prompt,
      format: formatUsed,
      duration: durationNum,
      paletteSeed: analysisObj.palette_seed,
    }),
    characterBible: characterBible || raw?.characterBible || null,
  };
}
