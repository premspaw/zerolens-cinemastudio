import { isVivixVideoModel } from '../../config/vivixVideo.js';

export const PROPERTY_WALKTHROUGH = 'architectural-walkthrough';
export const WALKTHROUGH_CAMERAS = {
  push: {
    label: 'Gimbal Push',
    action: 'Move forward slowly on a straight line at eye level, at most one metre, then settle. Keep the horizon level.',
    endpoint: 'Move the same eye-level camera about one metre forward on the same axis. Keep the lens and heading fixed.',
  },
  slide: {
    label: 'Gimbal Slide',
    action: 'Slide a short distance to camera-right at eye level, maintaining the same heading and lens, then settle.',
    endpoint: 'Move the same camera half a metre to camera-right. Keep the same lens, height, and heading.',
  },
  locked: {
    label: 'Locked Shot',
    action: 'Hold the opening composition with a locked tripod for the full take.',
  },
};

export function walkthroughScope(seconds) {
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

export function getPropertySources(analysis, references) {
  const classified = (Array.isArray(analysis?.references) ? analysis.references : [])
    .filter((item) => Number.isInteger(item?.index) && references[item.index]?.url)
    .map((item) => ({ ...item, asset: references[item.index] }));
  const floorPlan = classified.find((item) => /floor[ -]*plan|plan drawing/i.test(item.type))?.asset
    || references.find((item) => item.type === 'application/pdf') || null;
  const visuals = classified.filter((item) => /photo|render/i.test(item.type));
  const availableVisuals = visuals.length || floorPlan || classified.length
    ? visuals
    : references.filter((asset) => asset.type !== 'application/pdf').map((asset) => ({ asset }));
  return { floorPlan, visuals: availableVisuals };
}

export function planPropertyShots({ duration, analysis, references, template, shotControls = {}, videoEngine }) {
  const walkthrough = template === PROPERTY_WALKTHROUGH;
  const { floorPlan, visuals } = getPropertySources(analysis, references);
  if (!floorPlan && !visuals.length) throw new Error('Add a clear floor plan, property render, or room photo.');
  const shots = [];
  if (floorPlan) {
    if (duration >= 15) {
      shots.push({ kind: 'hook', label: walkthrough ? 'Chalk plan pullback' : 'Realtor and chalk plan', duration: 5, first: 'hook', last: 'chalk' });
    }
    shots.push({ kind: 'reveal', label: 'Walls rise', duration: Math.min(10, duration), first: 'chalk', last: 'raised' });
  } else {
    shots.push({ kind: 'property-hook', label: 'Property introduction', duration: duration < 15 ? duration : 5, source: visuals[0]?.asset, first: 'property-hook' });
  }

  let remaining = duration - shots.reduce((sum, shot) => sum + shot.duration, 0);
  if (floorPlan && walkthrough && remaining >= 5) {
    shots.push({ kind: 'overview', label: 'Finished top view', duration: 5, first: 'raised', still: true });
    remaining -= 5;
  }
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
    if (name && (!floorPlan || duration >= 40 || !exterior)
      && !rooms.some((room) => matchesSpace(room.name, name)) && !/entrance|entry|foyer|front door/i.test(name)) {
      rooms.push({ name, source: visual.asset });
    }
  }
  // Start in the main living area, then use each available room once before adding detail shots.
  rooms.sort((a, b) => Number(/living|lounge/i.test(b.name)) - Number(/living|lounge/i.test(a.name)));
  if (!rooms.length) {
    for (const { asset } of visuals) rooms.push({ name: 'Uploaded property view', source: asset });
    if (!rooms.length && floorPlan) rooms.push({ name: 'Furnished layout' });
  }
  const count = Math.max(Math.ceil(remaining / 10), Math.min(rooms.length, Math.floor(remaining / 5)));
  // When only one or two rooms fit, choose real rooms with supplied photos first.
  const selected = [...rooms]
    .sort((a, b) => Number(Boolean(b.source)) - Number(Boolean(a.source)))
    .slice(0, count)
    .sort((a, b) => rooms.indexOf(a) - rooms.indexOf(b));
  for (let i = 0; i < count; i += 1) {
    const room = selected[i % selected.length];
    const detail = i >= selected.length;
    const roomDuration = Math.ceil(remaining / (count - i));
    shots.push({
      kind: room.name === 'Furnished layout' ? 'layout' : 'room',
      label: detail ? `${room.name} detail` : room.name,
      room: room.name,
      source: room.source,
      duration: roomDuration,
      first: walkthrough ? `room-${i + 1}` : `room-${rooms.indexOf(room)}-${normalize(room.name)}`,
      slot: `room-${i + 1}`,
      movement: detail ? ROOM_MOVES[2] : ROOM_MOVES[i % 2],
    });
    remaining -= roomDuration;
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
  return {
    ...shot, defaultSource, source, camera, mode, endSource,
    last: mode === 'references' ? undefined : camera === 'locked' ? shot.first : `${shot.first}-end`,
    motionReference: mode === 'references' ? control.motionReference : undefined,
  };
}

function presenterDirection(presenter, customReference) {
  if (presenter === 'none') return 'The shot contains no people.';
  if (presenter === 'custom' && customReference) return 'Use the realtor from the supplied portrait. Preserve their face, hair, and wardrobe.';
  const subject = presenter === 'male' ? 'male' : 'female';
  return `One ${subject} realtor, with dark hair, a light taupe blazer, cream shirt, charcoal trousers, and an approachable expression.`;
}

export function planPropertyKeyframes(project, shots) {
  const { floorPlan } = getPropertySources(project.analysis, project.references);
  const presenter = presenterDirection(project.presenter, project.presenterReference);
  const cast = project.presenter === 'custom' ? project.presenterReference : null;
  const planGeometry = 'Reproduce the supplied floor plan’s wall paths, orientation, entry, and room relationships. The drawing is geometry evidence. Render a single realistic camera frame.';
  const planNotes = typeof project.analysis?.layoutNotes === 'string' ? project.analysis.layoutNotes.slice(0, 900) : '';
  const style = `Use the furnished master as the design authority. Apply the ${project.style} palette only where real reference photos do not establish an existing finish. ${planNotes}`;
  const specs = new Map();
  for (const shot of shots) {
    if (shot.camera) {
      const master = floorPlan ? ['raised', project.masterReference, floorPlan] : [];
      const space = shot.kind === 'entry' ? 'the actual entrance on the floor plan' : `the ${shot.room} doorway shown on the floor plan`;
      const framing = project.style === 'Minimalist Indian'
        ? 'For unpictured finishes only, use warm ivory plaster, restrained natural teak and light stone in a contemporary Indian home.'
        : style;
      specs.set(shot.first, {
        name: `${shot.label} opening`,
        source: shot.source,
        refs: master,
        prompt: `Single photoreal architectural frame, eye-level view from ${space}, facing into that space. 28 mm rectilinear lens, vertical walls, straight horizon. Identify this location in the supplied finished top view and drawing and preserve its wall paths, doorways, windows, adjacent openings, furnishings and daylight. ${framing} Keep the frame free of people, labels and logos.`,
      });
      if (shot.last && shot.last !== shot.first) {
        specs.set(shot.last, {
          name: `${shot.label} closing`,
          source: shot.endSource,
          refs: [shot.first, ...master],
          prompt: `Create the next camera pose of the same space. The first image controls the scene and the subsequent images locate it in the property. ${WALKTHROUGH_CAMERAS[shot.camera].endpoint} Preserve all wall, doorway, window and furniture positions and the exact lighting and materials. Only perspective changes. Show a single architecture still.`,
        });
      }
      continue;
    }
    if (specs.has(shot.first)) continue;
    if (shot.kind === 'hook' || shot.kind === 'reveal') {
      const hasPullback = shot.kind === 'hook';
      if (hasPullback) {
        specs.set('hook', { name: 'Opening realtor frame', refs: [floorPlan, cast], prompt: `Medium-wide three-quarter view from the entry side of a flat, bare compacted-earth lot in soft morning light. The house footprint is drawn on the ground with matte white chalk. No structures. ${presenter} Place the realtor inside the footprint by its entrance, facing the camera with feet clear of the chalk line. ${planGeometry}` });
      }
      const aerialContinuity = hasPullback
        ? 'Match the opening lot, chalk, shadows and any realtor exactly. Any realtor is small in frame, at the same entrance position.'
        : `Show a flat, bare compacted-earth lot in soft morning light. ${cast ? 'Include the supplied person as a small, stationary figure beside the entrance, clear of the chalk lines.' : 'Keep the lot empty.'}`;
      specs.set('chalk', { name: 'Aerial chalk plan', refs: [floorPlan, hasPullback ? 'hook' : cast], prompt: `High drone view, looking down at an angle of roughly 70 degrees, centered on the full chalk footprint with visible margin on all sides and the entrance at the bottom of frame. ${aerialContinuity} Every wall is still a chalk line on the earth. ${planGeometry}` });
      specs.set('raised', { name: 'Raised walls and furnished home', refs: ['chalk', floorPlan, project.masterReference], prompt: `Edit the aerial chalk frame into the final state of the same shot. Match camera height, angle, scale, lot edge, sun direction, and any realtor position exactly. Raise exterior walls from the chalk perimeter and partitions from the inner chalk lines. Show the finished roofless home with floors, doors, windows and furnishings visible from above. ${planGeometry} ${style}` });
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
      : `Start at the supplied opening composition. ${movement} Land at the supplied closing composition.`;
    return [
      `${shot.duration} seconds of one continuous architectural take at natural speed. ${inputs}`,
      shot.kind === 'entry' && shot.camera === 'push' && !shot.motionReference
        ? 'Follow the physical opening of the existing doorway and stop just inside the threshold.'
        : 'Compose inside the assigned space and keep its existing openings in their original positions.',
      'Keep a level horizon, fixed focal length and consistent daylight. Keep all surfaces and furniture stable. No cuts, dialogue, music, people, or added rooms.',
    ].join('\n');
  }
  if (shot.still) return 'Hold the finished top view of the complete home.';
  const revealAction = shot.duration === 5
    ? '0–1 s: Lock the high drone camera on the full chalk footprint.\n1–4 s: Raise exterior walls and interior partitions from their chalk lines. Settle floors and furnishings into the rooms.\n4–5 s: Hold the finished roofless home in the supplied aerial composition.'
    : '0–2 s: Locked high drone camera on the entire chalk footprint.\n2–5 s: Exterior walls rise vertically from the perimeter lines.\n5–7 s: Interior partitions rise on the inner lines, leaving the drawn doors and windows open.\n7–8 s: Floors and furnishings settle into the verified rooms.\n8–10 s: Hold the finished roofless home at the supplied aerial composition. Keep the camera fixed throughout; the home grows out of the ground at full scale.';
  const action = {
    hook: `0–3 s: The chalk layout is still flat on bare earth. ${speech}\n3–5 s: The camera cranes backward and up to the high drone composition. Preserve the chalk lines and the realtor’s placement. Hold the whole footprint at the end. The walls stay flat chalk throughout.`,
    reveal: revealAction,
    entry: 'Start at the actual entrance shown in the opening frame. Dolly slowly through that doorway into the first connected space and settle. Keep the existing geometry and surfaces.',
    layout: 'Glide gently across the furnished layout, preserving the complete footprint and the visible room relationships.',
    'property-hook': `Hold the supplied property composition. ${speech} Ease back slightly to establish the space.`,
    room: `Show only the ${shot.room} in the opening frame. ${shot.movement} Preserve the visible openings, layout, materials and furniture.`,
  }[shot.kind];
  const atmosphere = shot.kind === 'reveal'
    ? 'Soft wind and subdued construction foley as each wall settles. No dialogue.'
    : 'Natural location ambience, with no added music.';
  return [
    `${shot.duration} seconds, one continuous take at natural speed. Use the supplied opening frame as the exact starting composition.`,
    shot.last ? 'The first image is the opening frame. When a second image is attached, use it as the closing frame.' : '',
    action,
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
