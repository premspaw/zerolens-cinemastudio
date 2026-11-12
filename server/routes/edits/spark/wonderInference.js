// ─────────────────────────────────────────────────────────────────────────────
// WONDER INFERENCE — Visual elements, motion beats & contextual sound effects.
// Modularized to keep wonderStoryboard.js strictly under 600 lines.
// ─────────────────────────────────────────────────────────────────────────────

export const TECHNICAL_META_TEXT_RX = /\b(fbm|mulberry32|parallax\s*\d*(?:\.\d+)?x?|60\s*fps|30\s*fps|\bfps\b|seed\s*\/\/|telemetry|organic\s+surface|continuous\s+60fps|continuous\s+layered\s+svg|keyframe\s+animation|clay\s*3d|paper[\s-]*cut\s*diorama|paper\s*card|cyber\s*neon|black\s*neon|procedural\s*generative|scene\s*0?\d|beat\s*0?\d|0\d\s*\/\s*(?:hook|scene|beat|context|mechanism|climax|payoff|phase)|\d+(?:\.\d+)?s\s*\/\s*\d+(?:\.\d+)?s)\b/i;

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

  // Silence when a phrase is metaphorical (e.g. "your money grows" over a rising chart),
  // when a change is purely graphical, or when an accent would distract from spoken lines.
  const isPurelyGraphicalOrMetaphorical =
    /\b(chart|graph|diagram|metric|analytics|statistics|trend|bars|line chart|perspective|strategy)\b/.test(combined) &&
    !/\b(clink|tap|click|drop|pour|splash|keys|type|keyboard|coins?|shutter|door)\b/.test(visualDesc.toLowerCase());
  if (isPurelyGraphicalOrMetaphorical) {
    return [];
  }

  const cues = [];

  const resolveCueOffset = (rule) => {
    if (Array.isArray(motionBeats) && motionBeats.length > 0) {
      // Priority 1: Specifically anchor to the audible event marker (object contact, first keypress, notification arrival, button tap)
      const audibleHit = motionBeats.find((m) => {
        const action = `${m.action || ''} ${m.cueText || ''}`.toLowerCase();
        // Skip purely visual entrance/appearance beats unless that's the only cue
        if (/^(spring pop-in|enters|appears|fade-in|entrance|reveals)/i.test(action) && !/contact|hit|clink|drop|tap|press|strike|type|click|arrives|lands/i.test(action)) {
          return false;
        }
        if (rule.key.includes('money') && /clink|contact|hit|drop|table|slot|deposit|coin clink/.test(action)) return true;
        if (rule.key.includes('notification') && /notification|message arrives|alert|incoming|ping/.test(action)) return true;
        if (rule.key.includes('click') || rule.key.includes('tap')) {
          if (/tap|press|click|slot|button|contact/.test(action)) return true;
        }
        if (rule.key.includes('typing') && /type|key|keypress|tap|code/.test(action)) return true;
        if (rule.key.includes('water') && /pour|splash|drip|drop|wave|liquid/.test(action)) return true;
        if (rule.key.includes('camera') && /snap|shutter|photo|flash/.test(action)) return true;
        if (rule.key.includes('impact') && /contact|hit|slam|strike|land|landing|ground/.test(action)) return true;
        return false;
      });

      if (audibleHit && typeof audibleHit.startSec === 'number') {
        return audibleHit.startSec;
      }

      // Priority 2: General match across target + action
      const hitMb = motionBeats.find((m) => {
        const text = `${m.action || ''} ${m.target || ''} ${m.cueText || ''}`.toLowerCase();
        if (rule.key.includes('money') && /coin|cash|deposit|save|clink|contact/.test(text)) return true;
        if (rule.key.includes('notification') && /notification|message|alert|ping/.test(text)) return true;
        if (rule.key.includes('typing') && /type|key|terminal|code|chat/.test(text)) return true;
        if (rule.key.includes('water') && /pour|splash|drip|drop|wave|coffee/.test(text)) return true;
        if (rule.key.includes('camera') && /snap|photo|shutter|flash/.test(text)) return true;
        if (rule.key.includes('impact') && /land|hit|slam|strike|contact|drop/.test(text)) return true;
        if (rule.key.includes('click') || rule.key.includes('tap')) {
          if (/tap|click|press|button|slot/.test(text)) return true;
        }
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

    // 4. Technology, keyboards, notifications, coding, camera, glitches
    { key: 'notification_arrival', rx: /\b(customer message arrives|notification|incoming message|message arrives|new alert|notification ping|sms arrives)\b/, soundId: 'hover_tick/ping', category: 'notification', query: 'quiet subtle notification alert ping', offsetSec: 0.15, gainDb: -9.0, reason: 'Quiet notification arrival in scene' },
    { key: 'camera', rx: /\b(camera|shutter|photo|snap|flash|lens|picture|portrait|selfie|capture)\b/, soundId: 'shutter/dslr', category: 'camera_shutter', query: 'crisp DSLR camera shutter click', offsetSec: 0.18, gainDb: -7.5, reason: 'Camera shutter action in scene' },
    { key: 'typing', rx: /\b(type|typing|keyboard|code|coding|terminal|text message|chat|laptop|developer)\b/, soundId: 'typing_key/clicky', category: 'keyboard', query: 'mechanical keyboard key tap', offsetSec: 0.15, gainDb: -8.0, reason: 'Keyboard typing in scene' },
    { key: 'glitch', rx: /\b(glitch|matrix|bug|corrupt|distortion|cyber|pixel|error|static|hologram|hacker)\b/, soundId: 'glitch/burst', category: 'zap', query: 'digital glitch static burst', offsetSec: 0.12, gainDb: -8.0, reason: 'Digital glitch effect in scene' },

    // 5. Tactile crafts, paper, books, clay, wood, glass, button tap
    { key: 'button_tap', rx: /\b(taps a time slot|finger taps|button tap|tap slot|booking confirms|press button|clicks button)\b/, soundId: 'pro_tap/glass', category: 'click', query: 'soft clean tap button contact', offsetSec: 0.12, gainDb: -8.5, reason: 'Soft tap at contact' },
    { key: 'paper_book', rx: /\b(page|book|paper|letter|write|scroll|document|diary|notebook|origami)\b/, soundId: 'swipe/paper', category: 'page_turn', query: 'crisp paper page turn rustle', offsetSec: 0.12, gainDb: -8.0, reason: 'Paper/page movement in scene' },
    { key: 'clay_tactile', rx: /\b(clay sculpt|plasticine|mold clay|squish clay|wooden knock|knock on wood|knocks|slam on table|thud on desk)\b/, soundId: 'knock/wood', category: 'click', query: 'warm tactile wooden/clay knock', offsetSec: 0.16, gainDb: -8.0, reason: 'Tactile craft or wood knock in scene' },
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

