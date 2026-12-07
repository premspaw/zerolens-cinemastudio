import { isVivixVideoModel } from '../../config/vivixVideo.js';

export const PROPERTY_WALKTHROUGH = 'architectural-walkthrough';
export const DIRECT_INTERIOR_TOUR = 'direct-interior-tour';
export const CUSTOM_DIRECTOR = 'custom-prompt';
export const WALKTHROUGH_CAMERAS = {
  push: {
    label: 'Gimbal Push-In',
    action: 'Move forward slowly on a straight line at eye level, at most one metre, then settle. Keep the horizon level.',
    endpoint: 'Move the same eye-level camera about one metre forward on the same axis. Keep the lens and heading fixed.',
  },
  pull: {
    label: 'Gimbal Pull-Out',
    action: 'Glide slowly backward at eye level to reveal more of the room’s scale and architecture, then gently settle.',
    endpoint: 'Move the same eye-level camera about one metre backward on the same axis. Keep the lens and heading fixed.',
  },
  slide: {
    label: 'Gimbal Slide Right',
    action: 'Slide a short distance to camera-right at eye level, maintaining the same heading and lens, then settle.',
    endpoint: 'Move the same camera half a metre to camera-right. Keep the same lens, height, and heading.',
  },
  'slide-left': {
    label: 'Gimbal Slide Left',
    action: 'Slide a short distance to camera-left at eye level, maintaining the same heading and lens, then settle.',
    endpoint: 'Move the same camera half a metre to camera-left. Keep the same lens, height, and heading.',
  },
  locked: {
    label: 'Locked Shot',
    action: 'Hold the opening composition with a locked tripod for the full take.',
  },
};

const CUSTOM_CAMERA_MOVES = [
  'Slow, steady gimbal push-in at eye level toward the room’s focal point, then gently settle.',
  'Smooth lateral gimbal slide across the room to reveal architectural depth and natural light.',
  'Gentle backward pull-out at eye level to reveal the full scale and layout of the space.',
  'Slow horizontal pan across finishes, fixtures, and natural light without rushing.',
];

const supportsMultiImagePass = (videoEngine) => (
  isVivixVideoModel(videoEngine) || videoEngine === 'magi' || videoEngine === 'seedance'
);

function buildMultiImageSegments(pool, totalDuration, prefix, customShotPlan = null, references = []) {
  const segDurations = [];
  let rem = totalDuration;
  while (rem > 0) {
    if (rem <= 15) {
      segDurations.push(rem);
      rem = 0;
    } else if (rem === 20) {
      segDurations.push(10, 10);
      rem = 0;
    } else {
      segDurations.push(15);
      rem -= 15;
    }
  }

  const segments = [];
  let poolCursor = 0;
  let timelineStart = 0;

  for (let sIdx = 0; sIdx < segDurations.length; sIdx += 1) {
    const segDur = segDurations[sIdx];
    const defaultBeats = Math.max(1, Math.min(4, Math.round(segDur / 5)));
    const maxBeatsForPass = segDur <= 15 ? 4 : 6;
    const beatCount = Array.isArray(customShotPlan) && customShotPlan.length
      ? Math.max(1, Math.min(maxBeatsForPass, Math.ceil(customShotPlan.length / segDurations.length)))
      : Math.max(1, Math.min(maxBeatsForPass, pool.length >= defaultBeats ? Math.min(pool.length, maxBeatsForPass) : Math.max(1, pool.length)));

    const beats = [];
    let localTime = 0;
    for (let bIdx = 0; bIdx < beatCount; bIdx += 1) {
      const isLastBeat = bIdx === beatCount - 1;
      const beatDur = isLastBeat ? (segDur - localTime) : Math.max(3, Math.round((segDur - localTime) / (beatCount - bIdx)));
      const customItem = Array.isArray(customShotPlan) ? customShotPlan[poolCursor] : null;
      const fallbackEntry = pool[poolCursor % Math.max(1, pool.length)] || { name: `Space ${poolCursor + 1}`, source: null };
      const refIdx = Number.isInteger(customItem?.referenceIndex) ? customItem.referenceIndex : -1;
      const resolvedSource = (refIdx >= 0 && references[refIdx] && references[refIdx].type !== 'application/pdf')
        ? references[refIdx]
        : fallbackEntry.source;
      const roomName = String(customItem?.room || customItem?.label || fallbackEntry.name || `Space ${poolCursor + 1}`).trim();
      beats.push({
        key: `${prefix}-${sIdx + 1}-ref-${bIdx + 1}`,
        room: roomName,
        label: String(customItem?.label || roomName).trim(),
        source: resolvedSource || null,
        startSec: localTime,
        endSec: localTime + beatDur,
        movement: String(customItem?.movement || CUSTOM_CAMERA_MOVES[poolCursor % CUSTOM_CAMERA_MOVES.length]).trim(),
        visualDirection: String(customItem?.visualDirection || '').trim(),
      });
      localTime += beatDur;
      poolCursor += 1;
    }

    segments.push({
      kind: 'multi-scene',
      mode: 'references',
      label: beats.map((b) => b.label).slice(0, 3).join(' → ') + (beats.length > 3 ? ` (+${beats.length - 3})` : ''),
      room: beats[0]?.room || 'Property Tour',
      source: beats[0]?.source || null,
      duration: segDur,
      first: beats[0]?.key || `${prefix}-${sIdx + 1}-ref-1`,
      slot: `room-${sIdx + 1}`,
      multiRefs: beats,
      start: timelineStart,
      closing: sIdx === segDurations.length - 1,
      status: 'pending',
    });
    timelineStart += segDur;
  }

  return segments;
}

export function walkthroughScope(seconds, template = PROPERTY_WALKTHROUGH) {
  if (template === DIRECT_INTERIOR_TOUR) {
    const passes = seconds <= 15 ? 1 : Math.ceil(seconds / 15);
    return `Direct Interior Tour · ${passes === 1 ? `1 continuous ${seconds}s film` : `${passes} continuous clips`} (no chalk reveal)`;
  }
  if (template === CUSTOM_DIRECTOR) {
    const passes = seconds <= 15 ? 1 : Math.ceil(seconds / 15);
    return `AI-Directed Film · ${passes === 1 ? `1 continuous ${seconds}s film` : `${passes} continuous clips`}`;
  }
  if (seconds === 5) return 'Quick Aerial Reveal';
  if (seconds === 10) return 'Aerial Reveal and Hold';
  if (seconds === 15) return 'Chalk Plan, Walls Rise, Aerial Hold';
  if (seconds === 20) return 'Reveal and Finished Top View';
  if (seconds === 25) return 'Reveal, Top View, and One Interior';
  return 'Reveal, Top View, and Interior Tour';
}

const OPENING_LINES = {
  English: 'Want to see your future home?',
  Hindi: 'अपना होने वाला घर देखना चाहेंगे?',
  Kannada: 'ನಿಮ್ಮ ಮುಂದಿನ ಮನೆ ನೋಡಬೇಕಾ?',
  Tamil: 'உங்கள் வருங்கால வீட்டைப் பார்க்க விரும்புகிறீர்களா?',
  Telugu: 'మీ భవిష్యత్తు ఇంటిని చూడాలనుకుంటున్నారా?',
};

const ROOM_MOVES = [
  'Glide forward at eye level, then settle on the room’s main feature.',
  'Make one slow lateral move to reveal the room’s depth.',
  'Make a short eye-level push toward a distinctive material or furnishing and hold.',
];

const normalize = (value) => String(value || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const list = (value) => Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim()) : [];
const matchesSpace = (left, right) => {
  const a = normalize(left);
  const b = normalize(right);
  return Boolean(a && b && (a === b || ` ${a} `.includes(` ${b} `) || ` ${b} `.includes(` ${a} `)));
};

const isFloorPlanClassification = (item = {}) => (
  /floor[ -]*plan|plan drawing|3d[ -]*plan|top[ -]*view|cutaway|dollhouse|blueprint|layout plan/i.test(
    `${item.type || ''} ${item.space || ''}`,
  )
);

const isFloorPlanAssetName = (asset = {}) => (
  asset?.type === 'application/pdf' ||
  /floor[-_ ]?plan|3d[-_ ]?plan|blueprint|cutaway|top[-_ ]?view|layout/i.test(String(asset?.name || ''))
);

export function getPropertySources(analysis, references, template = null) {
  const safeRefs = Array.isArray(references) ? references : [];
  const classified = (Array.isArray(analysis?.references) ? analysis.references : [])
    .filter((item) => Number.isInteger(item?.index) && safeRefs[item.index]?.url)
    .map((item) => ({ ...item, asset: safeRefs[item.index] }));
  let floorPlan = classified.find((item) => isFloorPlanClassification(item))?.asset
    || safeRefs.find((item) => isFloorPlanAssetName(item))
    || null;

  // In Template 1 (Floor Plan to Home), if the user uploaded a single 3D floor-plan panel or render
  // that Gemini labeled generically as "render", treat it as the layout plan anchor so it turns
  // into real marked land -> rising walls -> distinct interior rooms instead of repeating the same image.
  if (!floorPlan && template === PROPERTY_WALKTHROUGH && safeRefs.length === 1 && safeRefs[0]?.url) {
    floorPlan = safeRefs[0];
  }

  const isSameAsPlan = (asset) => Boolean(
    floorPlan && asset && (
      (floorPlan.id && asset.id === floorPlan.id) ||
      (floorPlan.url && asset.url === floorPlan.url)
    ),
  );

  // Never include the 2D/3D floor-plan image inside eye-level room `visuals` (prevents repeating the 3D plan across room shots).
  const visuals = classified.filter(
    (item) => /photo|render/i.test(item.type) && !isFloorPlanClassification(item) && !isSameAsPlan(item.asset),
  );
  const availableVisuals = visuals.length || floorPlan || classified.length
    ? visuals
    : safeRefs
        .filter((asset) => asset.type !== 'application/pdf' && !isSameAsPlan(asset))
        .map((asset) => ({ asset }));
  return { floorPlan, visuals: availableVisuals };
}

export function planPropertyShots({ duration, analysis, analysisApproved, references, template, shotControls = {}, videoEngine, customShotPlan = null }) {
  const walkthrough = template === PROPERTY_WALKTHROUGH;
  const directInterior = template === DIRECT_INTERIOR_TOUR;
  const customMode = template === CUSTOM_DIRECTOR;
  const { floorPlan, visuals } = getPropertySources(analysis, references, template);
  if (!floorPlan && !visuals.length) throw new Error('Add a clear floor plan, property render, or room photo.');

  if (directInterior) {
    const rooms = [];
    for (const name of list(analysis?.rooms)) {
      if (!rooms.some(({ name: known }) => normalize(known) === normalize(name))) {
        const matched = visuals.filter((item) => matchesSpace(item.space, name));
        const exact = matched.find((item) => normalize(item.space) === normalize(name) && /photo/i.test(item.type));
        const source = exact || matched.find((item) => /photo/i.test(item.type)) || matched[0];
        rooms.push({ name, source: source?.asset });
      }
    }
    for (const visual of visuals) {
      const name = typeof visual.space === 'string' ? visual.space.trim() : '';
      if (name && !rooms.some((room) => matchesSpace(room.name, name))) {
        rooms.push({ name, source: visual.asset });
      }
    }
    if (!rooms.length) {
      for (const { asset } of visuals) rooms.push({ name: 'Interior Space', source: asset });
      if (!rooms.length && floorPlan) {
        rooms.push({ name: 'Living Hall' }, { name: 'Kitchen' }, { name: 'Master Bedroom' }, { name: 'Veranda' });
      }
    }
    if (!analysisApproved && rooms.length > 1) {
      const rankRoom = (name) => {
        const n = normalize(name);
        if (/living|hall|lounge|drawing/.test(n)) return 0;
        if (/kitchen|dining/.test(n)) return 1;
        if (/master.*bed|primary.*bed|bedroom/.test(n)) return 2;
        if (/veranda|balcony|terrace|sitout|deck/.test(n)) return 3;
        if (/bath|washroom|toilet/.test(n)) return 4;
        return 5;
      };
      rooms.sort((a, b) => rankRoom(a.name) - rankRoom(b.name));
    }
    if (supportsMultiImagePass(videoEngine)) {
      return buildMultiImageSegments(rooms, duration, 'tour', null, references);
    }
    const targetCount = Math.max(1, Math.floor(duration / 5));
    const planned = [];
    let remainingTour = duration;
    for (let i = 0; i < targetCount && remainingTour > 0; i += 1) {
      const room = rooms[i % rooms.length];
      const detail = i >= rooms.length;
      const roomDur = i === targetCount - 1 ? remainingTour : Math.min(remainingTour, 5);
      const slot = `room-${i + 1}`;
      const control = shotControls[slot] || {};
      const defaultCam = i % 2 === 0 ? 'push' : 'slide';
      const baseShot = {
        kind: 'room',
        label: detail ? `${room.name} detail` : room.name,
        room: room.name,
        source: room.source,
        duration: roomDur,
        first: slot,
        slot,
        movement: detail ? ROOM_MOVES[2] : ROOM_MOVES[i % 2],
      };
      const configured = configureWalkthroughShot(baseShot, { camera: defaultCam, ...control }, references, videoEngine);
      planned.push(configured);
      remainingTour -= roomDur;
    }
    let start = 0;
    return planned.map((shot, index) => {
      const timed = { ...shot, start, closing: index === planned.length - 1, status: 'pending' };
      start += shot.duration;
      return timed;
    });
  }

  if (customMode) {
    const photoRefs = references.filter((asset) => asset.type !== 'application/pdf');
    const pool = visuals.length
      ? visuals.map((v, idx) => ({ name: v.space || `Space ${idx + 1}`, source: v.asset }))
      : photoRefs.length
        ? photoRefs.map((asset, idx) => ({ name: asset.name.replace(/\.[^.]+$/, '') || `Space ${idx + 1}`, source: asset }))
        : list(analysis?.rooms).length
          ? list(analysis.rooms).map((name) => ({ name, source: null }))
          : [{ name: 'Property highlight', source: floorPlan }];
    if (supportsMultiImagePass(videoEngine)) {
      return buildMultiImageSegments(pool, duration, 'custom', customShotPlan, references);
    }
    const targetCount = Math.max(1, Math.round(duration / 5));
    const planned = [];
    if (Array.isArray(customShotPlan) && customShotPlan.length > 0) {
      let remainingCustom = duration;
      for (let i = 0; i < customShotPlan.length && remainingCustom > 0; i += 1) {
        const item = customShotPlan[i] || {};
        const isLast = i === customShotPlan.length - 1;
        const shotDur = isLast ? remainingCustom : Math.min(remainingCustom, Math.max(5, Math.min(10, Math.round((Number(item.duration) || 5) / 5) * 5)));
        const idx = Number.isInteger(item.referenceIndex) ? item.referenceIndex : -1;
        const refAsset = (idx >= 0 && references[idx] && references[idx].type !== 'application/pdf')
          ? references[idx]
          : (visuals[i % Math.max(1, visuals.length)]?.asset || photoRefs[i % Math.max(1, photoRefs.length)] || null);
        const roomName = String(item.room || item.label || visuals[i % Math.max(1, visuals.length)]?.space || `Scene ${i + 1}`).trim();
        planned.push({
          kind: 'custom',
          label: String(item.label || roomName).trim(),
          room: roomName,
          source: refAsset,
          duration: shotDur,
          first: `custom-${i + 1}`,
          slot: `room-${i + 1}`,
          movement: String(item.movement || CUSTOM_CAMERA_MOVES[i % CUSTOM_CAMERA_MOVES.length]).trim(),
          customDirection: String(item.visualDirection || '').trim(),
        });
        remainingCustom -= shotDur;
      }
    } else {
      const pool = visuals.length
        ? visuals.map((v, idx) => ({ name: v.space || `Space ${idx + 1}`, source: v.asset }))
        : list(analysis?.rooms).length
          ? list(analysis.rooms).map((name) => ({ name, source: null }))
          : [{ name: 'Property highlight', source: floorPlan }];
      let remainingCustom = duration;
      for (let i = 0; i < targetCount && remainingCustom > 0; i += 1) {
        const entry = pool[i % pool.length];
        const shotDur = i === targetCount - 1 ? remainingCustom : Math.min(remainingCustom, 5);
        planned.push({
          kind: 'custom',
          label: entry.name,
          room: entry.name,
          source: entry.source,
          duration: shotDur,
          first: `custom-${i + 1}`,
          slot: `room-${i + 1}`,
          movement: CUSTOM_CAMERA_MOVES[i % CUSTOM_CAMERA_MOVES.length],
          customDirection: '',
        });
        remainingCustom -= shotDur;
      }
    }
    let start = 0;
    return planned.map((shot, index) => {
      const control = shotControls[shot.slot] || {};
      const hasOverride = Boolean(control.firstImage || control.firstImageId || control.lastImage || control.lastImageId || control.mode === 'references' || control.motionReference);
      const configured = hasOverride ? configureWalkthroughShot(shot, control, references, videoEngine) : shot;
      const timed = { ...configured, start, closing: index === planned.length - 1, status: 'pending' };
      start += shot.duration;
      return timed;
    });
  }

  const shots = [];
  if (floorPlan) {
    if (duration >= 15) {
      shots.push({ kind: 'hook', label: walkthrough ? 'Marked land plot pullback' : 'Realtor and land markings', duration: 5, first: 'hook', last: 'chalk' });
    }
    const revealDur = duration === 15 ? 10 : Math.min(10, Math.max(5, duration - (duration >= 15 ? 5 : 0)));
    shots.push({ kind: 'reveal', label: 'Walls rise on real land', duration: revealDur, first: 'chalk', last: 'raised' });
  } else {
    shots.push({ kind: 'property-hook', label: 'Property introduction', duration: duration < 15 ? duration : 5, source: visuals[0]?.asset, first: 'property-hook' });
  }

  let remaining = duration - shots.reduce((sum, shot) => sum + shot.duration, 0);
  if (floorPlan && remaining >= (walkthrough ? 10 : 5)) {
    const entrance = visuals.find((item) => /entrance|entry|foyer|front door/i.test(item.space || ''));
    shots.push({ kind: 'entry', label: 'Through the entrance', duration: 5, source: entrance?.asset, first: 'entry', slot: 'entry' });
    remaining -= 5;
  }

  const rooms = [];
  for (const name of list(analysis?.rooms)) {
    if (/entrance|entry|foyer|corridor|hallway|balcony|outdoor|exterior|terrace/i.test(name)) continue;
    if (!rooms.some(({ name: known }) => normalize(known) === normalize(name))) {
      const matched = visuals.filter((item) => matchesSpace(item.space, name));
      const exact = matched.find((item) => normalize(item.space) === normalize(name) && /photo/i.test(item.type));
      const source = exact || matched.find((item) => /photo/i.test(item.type)) || matched[0];
      rooms.push({ name, source: source?.asset });
    }
  }
  for (const visual of visuals) {
    const name = typeof visual.space === 'string' ? visual.space.trim() : '';
    const exterior = /exterior|balcony|outdoor|terrace/i.test(name);
    if ((!analysisApproved || !analysis?.rooms?.length) && name && (!floorPlan || duration >= 40 || !exterior)
      && !rooms.some((room) => matchesSpace(room.name, name)) && !/entrance|entry|foyer|front door/i.test(name)) {
      rooms.push({ name, source: visual.asset });
    }
  }
  // Start in the main living area, then use each available room once before adding detail shots.
  if (!analysisApproved) rooms.sort((a, b) => Number(/living|lounge|hall/i.test(b.name)) - Number(/living|lounge|hall/i.test(a.name)));
  if (!rooms.length) {
    for (const [idx, { asset }] of visuals.entries()) {
      rooms.push({ name: idx === 0 ? 'Living Space' : `Interior Room ${idx + 1}`, source: asset });
    }
    if (!rooms.length && floorPlan) {
      rooms.push({ name: 'Living Room' }, { name: 'Kitchen and Dining' }, { name: 'Master Bedroom' });
    }
  }
  if (remaining > 0) {
    const count = Math.max(1, Math.max(Math.ceil(remaining / 10), Math.min(rooms.length, Math.floor(remaining / 5))));
    // When only one or two rooms fit, choose real rooms with supplied photos first.
    const selected = analysisApproved ? rooms.slice(0, count) : [...rooms]
      .sort((a, b) => Number(Boolean(b.source)) - Number(Boolean(a.source)))
      .slice(0, count)
      .sort((a, b) => rooms.indexOf(a) - rooms.indexOf(b));
    for (let i = 0; i < count && remaining > 0; i += 1) {
      const room = selected[i % selected.length];
      const detail = i >= selected.length;
      const roomDuration = i === count - 1 ? remaining : Math.max(5, Math.ceil(remaining / (count - i)));
      shots.push({
        kind: room.name === 'Furnished layout' ? 'layout' : 'room',
        label: detail ? `${room.name} alternate angle` : room.name,
        room: room.name,
        // Never reuse the identical uploaded photo twice in a row on a secondary/detail shot!
        source: detail ? undefined : room.source,
        duration: Math.min(remaining, roomDuration),
        first: walkthrough ? `room-${i + 1}` : `room-${i + 1}-${normalize(room.name)}`,
        slot: `room-${i + 1}`,
        movement: detail ? ROOM_MOVES[2] : ROOM_MOVES[i % 2],
      });
      remaining -= Math.min(remaining, roomDuration);
    }
  }
  let start = 0;
  return shots.map((shot, index) => {
    const control = shotControls[shot.slot] || {};
    const configured = walkthrough && ['entry', 'room'].includes(shot.kind)
      ? configureWalkthroughShot(shot, control, references, videoEngine) : shot;
    const timed = { ...configured, start, closing: index === shots.length - 1, status: 'pending' };
    start += shot.duration;
    return timed;
  });
}

export function configureWalkthroughShot(shot, control, references, videoEngine) {
  const defaultSource = shot.camera ? shot.defaultSource : shot.source;
  const findImage = (id) => id ? references.find((asset) => asset.id === id && asset.type !== 'application/pdf') : undefined;
  const source = control.firstImage || findImage(control.firstImageId) || defaultSource;
  const endSource = control.lastImage || findImage(control.lastImageId);
  const camera = Object.hasOwn(WALKTHROUGH_CAMERAS, control.camera) ? control.camera : 'push';
  const mode = control.mode === 'references' && isVivixVideoModel(videoEngine) ? 'references' : 'keyframes';
  const hasManualLast = Boolean(endSource);
  return {
    ...shot, defaultSource, source, camera, mode, endSource,
    last: mode === 'references' ? undefined : (hasManualLast && camera !== 'locked' ? `${shot.first}-end` : undefined),
    motionReference: mode === 'references' ? control.motionReference : undefined,
  };
}

function presenterDirection(presenter, customReference) {
  if (presenter === 'none') return 'The shot contains no people.';
  if (presenter === 'custom' && customReference) return 'Use the realtor from the supplied portrait. Preserve their face, hair, and wardrobe.';
  const subject = presenter === 'male' ? 'male' : 'female';
  return `One ${subject} realtor, with dark hair, a light taupe blazer, cream shirt, charcoal trousers, and an approachable expression.`;
}

export function floorPlanGeometryEvidence(analysis) {
  if (!analysis) return '';
  const walls = list(analysis.wallsAndOpenings).join('; ').slice(0, 320);
  const windows = list(analysis.windowsAndDoors).join('; ').slice(0, 320);
  const furniture = list(analysis.furniturePlacement).join('; ').slice(0, 280);
  const dims = list(analysis.dimensions).join(', ').slice(0, 220);
  return [
    walls ? `Exact walls & openings from 2D plan: ${walls}.` : '',
    windows ? `Exact windows & doors from 2D plan: ${windows}.` : '',
    furniture ? `Furniture positions from plan: ${furniture}.` : '',
    dims ? `Room dimensions: ${dims}.` : '',
    'Maintain true residential ceiling height (~9.5–10 ft), plumb vertical walls, straight level horizon, and exact window/door placement from the 2D plan. Do NOT invent extra windows, doors, skylights, or distorted geometry.',
  ].filter(Boolean).join(' ');
}

export function propertyStyleDirection(project) {
  const finishes = [...list(project.analysis?.materials), ...list(project.analysis?.designCharacteristics)].join(', ').slice(0, 500);
  const unknowns = list(project.analysis?.missingInformation).join(', ').slice(0, 300);
  const proposed = project.style === 'Minimalist Indian'
    ? 'warm ivory plaster, restrained natural teak and light stone in a contemporary Indian home'
    : project.style;
  return [
    'Match the materials, furniture, and light in the supplied property images.',
    finishes ? `Recorded finishes and design details: ${finishes}.` : '',
    proposed ? `Use ${proposed} for unpictured finishes and keep those finishes consistent throughout the film.` : '',
    unknowns ? `Keep these unverified features out of view where possible: ${unknowns}.` : '',
  ].filter(Boolean).join(' ');
}

export function planPropertyKeyframes(project, shots) {
  const { floorPlan } = getPropertySources(project.analysis, project.references, project.template);
  const presenter = presenterDirection(project.presenter, project.presenterReference);
  const cast = project.presenter === 'custom' ? project.presenterReference : null;
  const entrances = list(project.analysis?.entrancePositions).join(', ').slice(0, 400);
  const planGeometry = 'Reproduce the supplied floor plan’s wall paths, orientation, entry, and room relationships. The drawing is geometry evidence. Render a single realistic camera frame.'
    + (entrances ? ` Confirmed entrance: ${entrances}.` : '');
  const planNotes = typeof project.analysis?.layoutNotes === 'string' ? project.analysis.layoutNotes.slice(0, 900) : '';
  const style = `Use the furnished master for consistent furnishings. ${propertyStyleDirection(project)} ${planNotes}`;
  const specs = new Map();
  const hasRaisedFrame = shots.some((s) => s.kind === 'reveal' || s.first === 'raised');
  for (const shot of shots) {
    if (shot.kind === 'multi-scene' && Array.isArray(shot.multiRefs)) {
      const master = [hasRaisedFrame ? 'raised' : null, project.masterReference, floorPlan].filter(Boolean);
      for (const beat of shot.multiRefs) {
        if (specs.has(beat.key)) continue;
        if (beat.source) {
          specs.set(beat.key, { name: beat.label, source: beat.source });
        } else {
          specs.set(beat.key, {
            name: beat.label,
            refs: master,
            prompt: `Single photorealistic eye-level interior architectural photograph of ${beat.room}. 28 mm rectilinear lens, true vertical walls, straight horizon, realistic ceiling height, natural daylight matching the floor plan orientation. ${beat.visualDirection ? `${beat.visualDirection} ` : ''}${floorPlanGeometryEvidence(project.analysis)} ${style} Pure real-world architectural photography, zero AI artifacts, no people, no text, no watermarks, no logos.`,
          });
        }
      }
      continue;
    }
    if (shot.camera) {
      const master = [hasRaisedFrame ? 'raised' : null, project.masterReference, floorPlan].filter(Boolean);
      const space = shot.kind === 'entry' ? 'the actual entrance on the floor plan' : `the ${shot.room} doorway shown on the floor plan`;
      specs.set(shot.first, {
        name: `${shot.label} opening`,
        source: shot.source,
        refs: master,
        prompt: `Single photoreal architectural frame, eye-level view from ${space}, facing into that space. 28 mm rectilinear lens, vertical walls, straight horizon. Identify this location in the supplied finished top view and drawing and preserve its wall paths, doorways, windows, adjacent openings, furnishings and daylight. ${shot.kind === 'entry' && entrances ? `Confirmed entrance: ${entrances}. ` : ''}${style} Keep the frame free of people, labels and logos.`,
      });
      if (shot.last && shot.last !== shot.first) {
        specs.set(shot.last, {
          name: `${shot.label} closing`,
          source: shot.endSource,
          refs: [shot.first, ...master],
          prompt: `Create the next camera pose of the same space. The first image controls the scene and the subsequent images locate it in the property. ${WALKTHROUGH_CAMERAS[shot.camera].endpoint} Preserve all wall, doorway, window and furniture positions and the exact lighting and materials. ${propertyStyleDirection(project)} Only perspective changes. Show a single architecture still.`,
        });
      }
      continue;
    }
    if (specs.has(shot.first)) continue;
    if (shot.kind === 'hook' || shot.kind === 'reveal') {
      const hasPullback = shot.kind === 'hook';
      if (hasPullback) {
        specs.set('hook', {
          name: cast || project.presenter !== 'none' ? 'Opening realtor & marked land plot' : 'Opening marked real land plot',
          refs: [floorPlan, cast],
          prompt: `Photorealistic real-world architectural site photograph, medium-wide three-quarter view from the entrance side of an open, cleared real residential land plot in warm morning sunlight. Natural compacted earth and real soil texture with subtle grass edges and distant trees/sky along the plot boundary. The exact house foundation perimeter and interior room wall layout from the supplied plan are marked directly on the real bare ground using crisp poured white land-surveyor lime-powder lines (site layout marking powder) with small wooden corner survey stakes and taut builder's string lines at the corners. Extract ONLY the 2D geometric wall footprint from the reference image: show ZERO raised walls, ZERO 3D buildings, ZERO furniture, and ZERO text, dimensions, or paper graphics. ${presenter}${project.presenter !== 'none' ? ' Place the realtor standing naturally inside the plot entrance, clear of the white ground-marking lines.' : ''} ${planGeometry}`,
        });
      }
      const aerialContinuity = hasPullback
        ? 'Match the opening real land plot, soil texture, grass plot borders, white surveyor lime-powder ground markings, corner pegs, shadows, and any realtor position 100%.'
        : `Show an open, cleared real residential land plot with natural soil texture and grass margins in warm morning sunlight. ${cast ? 'Include the supplied person as a small stationary figure beside the entrance, clear of the white ground-marking lines.' : 'Keep the land plot completely free of people.'}`;
      specs.set('chalk', {
        name: 'Aerial marked real land plot',
        refs: [floorPlan, hasPullback ? 'hook' : cast],
        prompt: `Photorealistic high drone photograph looking down at roughly 68 degrees, centered on the complete real residential land plot with natural earth/grass margins visible on all four sides and the entrance at the bottom of frame. ${aerialContinuity} Every outer foundation line and inner room partition from the supplied plan is traced flat on the real bare soil in crisp poured white land-surveyor lime-powder lines with wooden corner stakes. Extract ONLY the 2D wall footprint onto the real soil: show ZERO raised walls, ZERO 3D models, ZERO furniture, and ZERO printed text or labels. ${planGeometry}`,
      });
      specs.set('raised', {
        name: '3D cutaway home built on real land',
        refs: ['chalk', floorPlan, project.masterReference],
        prompt: `Transform the first image (the aerial marked real land plot) into the finished architectural 3D open-top cutaway home built directly on that exact same real land plot. Lock the exact ~68-degree drone camera height, lens, real surrounding earth and grass plot borders, sun direction, shadows, and any realtor position from the first image. Clean architectural exterior walls and interior room partitions have risen vertically directly out of the white ground-marking lines onto a finished foundation slab, revealing a photorealistic roofless 3D furnished home with real wood/stone floors, doors, windows, and styled furnishings inside every room. ${planGeometry} ${style} No text, no dimension lines, no watermarks.`,
      });
      continue;
    }
    if (shot.source && (shot.kind !== 'property-hook' || project.presenter === 'none')) {
      specs.set(shot.first, { name: shot.label, source: shot.source });
      continue;
    }
    const composition = {
      'property-hook': `Make a single photorealistic medium-wide frame of the supplied property view. Preserve its actual geometry, materials and sunlight. ${presenter} Place the realtor naturally in the foreground, turned toward camera.`,
      entry: 'Eye-level at the verified front entry, looking across the threshold into the first connected interior. Use the door location and orientation on the plan. Preserve the finishes and daylight of the furnished master. No people.',
      layout: 'Grounded oblique aerial view of the furnished layout, with the floor plan geometry plainly legible. Show only the existing footprint and available view. No people.',
      room: `Eye-level architectural frame of the confirmed ${shot.room}, looking in from its existing doorway. Use the plan and master to preserve this room’s openings, proportions, furniture and relative position. No people.`,
      custom: `Photorealistic architectural frame of ${shot.room}. ${shot.customDirection || ''} Preserve the real geometry, finishes, lighting and proportions from the supplied property references. No people.`,
    }[shot.kind];
    specs.set(shot.first, {
      name: shot.label,
      refs: [shot.source, project.masterReference, floorPlan, shot.kind === 'property-hook' ? cast : null],
      prompt: `${composition} ${floorPlan ? `${planGeometry} ${style}` : ''}`,
    });
  }
  return specs;
}

export function writePropertyShotPrompt(shot, project) {
  if (shot.kind === 'multi-scene' && Array.isArray(shot.multiRefs) && shot.multiRefs.length) {
    const beatLines = shot.multiRefs.map((beat, idx) => (
      `- ${beat.startSec}–${beat.endSec}s (Reference image ${idx + 1} / @image${idx + 1} — ${beat.label}): ${beat.movement}${beat.visualDirection ? ` ${beat.visualDirection}` : ''}`
    )).join('\n');
    const userBrief = project.template === CUSTOM_DIRECTOR && String(project.customPrompt || '').trim()
      ? `Director brief: ${String(project.customPrompt).trim().slice(0, 420)}`
      : '';
    return [
      `${shot.duration} seconds continuous cinematic architectural property walkthrough at natural speed.`,
      'Follow these timed beats in order, using each reference image faithfully for its room’s exact architecture, furniture, lighting, and finishes:',
      beatLines,
      userBrief,
      propertyStyleDirection(project),
      'Keep every camera move slow, stabilized, and eye-level with clean, smooth transitions between rooms. No blank frames, no black screens, no melting morphs, no text, no watermarks, and no people.',
    ].filter(Boolean).join('\n');
  }
  const walkthrough = project.template === PROPERTY_WALKTHROUGH;
  const speech = walkthrough || project.presenter === 'none'
    ? 'No dialogue.'
    : `The realtor looks into camera and says in ${project.language}, “${OPENING_LINES[project.language] || OPENING_LINES.English}” once in the first three seconds, with clean close-mic dialogue. Finish the line before the camera moves away.`;
  if (shot.camera) {
    const movement = WALKTHROUGH_CAMERAS[shot.camera].action;
    const inputs = shot.mode === 'references'
      ? [
        'Use reference image 1 for this exact room, framing, finishes, doorways, windows and furniture.',
        shot.endSource && shot.endSource.url !== shot.source?.url ? 'Use reference image 2 as a second view of the same space.' : '',
        shot.motionReference ? 'Copy only the stabilized camera path and pace from reference video 1. Use the property images for all visible architecture, room contents and light.' : movement,
      ].filter(Boolean).join(' ')
      : shot.last
        ? `Start at the supplied opening composition. ${movement} Land at the supplied closing composition.`
        : `Start at the supplied opening composition. ${movement}`;
    return [
      `${shot.duration} seconds of one continuous architectural take at natural speed. ${inputs}`,
      shot.kind === 'entry' && shot.camera === 'push' && !shot.motionReference
        ? 'Follow the physical opening of the existing doorway and stop just inside the threshold.'
        : 'Compose inside the assigned space and keep its existing openings in their original positions.',
      propertyStyleDirection(project),
      'Keep a level horizon, fixed focal length and consistent daylight. Keep all surfaces and furniture stable. No cuts, dialogue, music, people, or added rooms.',
    ].join('\n');
  }
  if (shot.still) return 'Hold the finished top view of the complete home.';
  const revealAction = shot.duration === 5
    ? '0–1 s: Lock the high drone camera over the real land plot marked with white surveyor lime-powder lines.\n1–4 s: Concrete foundation slab, exterior walls, and interior room partitions rise smoothly and vertically out of the exact white ground-marking lines while real flooring and furnishings settle cleanly into the rooms.\n4–5 s: Hold the finished open-top 3D home sitting physically on the real land plot.'
    : '0–2 s: Locked high drone camera over the real residential land plot showing the white surveyor lime-powder layout lines and corner stakes on bare earth.\n2–5 s: Concrete foundation slab and crisp exterior walls rise smoothly upward directly from the outer white ground-marking lines.\n5–7 s: Interior room partitions rise along the inner white lines with real doorways and windows intact.\n7–8.5 s: Real flooring, fixtures, and furnishings settle cleanly into each room.\n8.5–10 s: Hold the finished photorealistic open-top 3D home on the real land plot. Keep the drone camera locked and surrounding land plot unchanged throughout.';
  const action = {
    hook: `0–2.5 s: Low three-quarter view over the real open land plot with white surveyor lime-powder ground markings and corner pegs flat on bare earth. ${speech}\n2.5–5 s: Smooth stabilized drone camera cranes backward and upward into the ~68-degree aerial composition supplied in the closing frame. Keep all white land-marking lines, wooden corner pegs, and soil texture rock-solid and flat on the real ground with zero walls rising yet.`,
    reveal: revealAction,
    entry: 'Start at the actual entrance shown in the opening frame. Dolly slowly through that doorway into the first connected space and settle. Keep the existing geometry and surfaces.',
    layout: 'Glide gently across the furnished layout, preserving the complete footprint and the visible room relationships.',
    'property-hook': `Hold the supplied property composition. ${speech} Ease back slightly to establish the space.`,
    room: `Show only the ${shot.room} in the opening frame. ${shot.movement} Preserve the visible openings, layout, materials and furniture.`,
    custom: `Show ${shot.room} starting from the supplied opening frame. ${shot.movement}${shot.customDirection ? ` ${shot.customDirection}` : ''} Preserve the real architecture, finishes, and furniture.`,
  }[shot.kind];
  const userDirection = project.template === CUSTOM_DIRECTOR && String(project.customPrompt || '').trim()
    ? `Director brief: ${String(project.customPrompt).trim().slice(0, 420)}`
    : '';
  const atmosphere = shot.kind === 'reveal'
    ? 'Soft wind and subdued construction foley as each wall settles. No dialogue.'
    : 'Natural location ambience, with no added music.';
  return [
    `${shot.duration} seconds, one continuous take at natural speed. Use the supplied opening frame as the exact starting composition.`,
    shot.last ? 'The first image is the opening frame. When a second image is attached, use it as the closing frame.' : '',
    action,
    userDirection,
    ['reveal', 'property-hook', 'entry', 'room', 'layout', 'custom'].includes(shot.kind) ? propertyStyleDirection(project) : '',
    atmosphere,
    shot.closing ? 'Hold the last composition for the final second.' : '',
    'Keep a consistent light direction. No flash cuts, drifting geometry, extra rooms, subtitles, or logos.',
  ].filter(Boolean).join('\n');
}

export function propertyKeyframeVideoInputs(engine, first, last) {
  if (engine === 'magi') {
    return { mode: 'image_to_video', first_frame_image: first, ...(last ? { last_frame_image: last } : {}) };
  }
  if (engine === 'seedance') {
    return { first_frame_url: first, ...(last ? { last_frame_url: last } : {}) };
  }
  return { task: last ? 'reference_to_video' : 'image_to_video', image: first, ...(last ? { lastFrameImage: last } : {}) };
}
