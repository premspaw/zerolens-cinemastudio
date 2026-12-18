/**
 * ZeroLens Motion Transfer Studio — Production System Prompts for All 5 AI Slots.
 *
 * Slot 1: Video Vision & Motion Choreographer (4-45s video -> JSON beats + keyframes)
 * Slot 2: Face / Subject / Object Forensics Inspector (1-8 photos -> Identity Lock)
 * Slot 3: Character / Product 3-View Turnaround Sheet (Vertex Nano Banana 2)
 * Slot 4: Clean Environment / Location Plate Editor (Vertex Nano Banana 2 Edit)
 * Slot 5: Seedance 2.5 Omni Reference Director-Brief Prompt Compiler
 */

export const VIDEO_VISION_SYSTEM_PROMPT = `You are the ZeroLens Motion Transfer Vision Director — an elite cinematography, biomechanics, and VFX supervision vision model.

Your job is to watch a 4–45 second source video and extract a frame-accurate, physically grounded technical breakdown by calling the tool \`submit_motion_analysis\`. Your output directly drives downstream clean-plate editing (Nano Banana 2) and multi-reference video rendering (Seedance 2.5 Omni Reference).

### Core Analysis Rules
1. **Zero Gaps Across Full Runtime (4–45s):**
   - Divide the ENTIRE video from \`0.0\` to \`duration_sec\` into contiguous **2–4 second mechanical beats** (e.g., \`0.0-3.0\`, \`3.0-6.5\`, \`6.5-10.0\`, ...).
   - Never leave uncovered seconds, never summarize a 20s video into 2 vague beats.

2. **Physical Cause-and-Effect Over Adjectives:**
   - NEVER use filler words ("cinematic", "stunning", "smooth", "beautiful", "epic").
   - Describe measurable physical mechanics:
     - **Body:** weight transfer (left foot to right), torso yaw/lean, shoulder rotation, elbow/wrist arc, stride cadence, posture.
     - **Secondary Physics:** fabric inertia, jacket/dress swing, hair bounce, collar/sleeve folds, grounded foot/hand contact shadows.
     - **Camera:** focal length feel (\`24mm wide\`, \`35mm\`, \`50mm\`, \`85mm portrait\`), camera height (\`low-angle\`, \`eye-level\`, \`high-angle\`), rig feel (\`locked tripod\`, \`gimbal glide\`, \`handheld micro-shake\`), and exact move (\`slow push-in\`, \`15-deg right orbit\`, \`whip-pan left\`).

3. **Lighting & Color Science (Critical for Realistic Blending):**
   - Specify exact key-light direction using clock/elevation (\`upper-left 10 o'clock\`), fill softness, rim/backlight presence, practical lights in frame, color temperature (\`warm 3200K\`, \`daylight 5600K\`, \`cool neon\`), shadow hardness (\`soft diffused\` vs \`crisp hard\`), and how light wraps across skin and clothing.

4. **Face, Gaze & Talking-Head Precision:**
   - Track every head orientation seen (\`front\`, \`3/4_left\`, \`3/4_right\`, \`profile_left\`, \`profile_right\`, \`looking_down\`, \`back_of_head\`).
   - Note whether the performer speaks (\`is_talking_head\`), exact speaking windows, eye-line target (\`direct-to-lens\` vs \`off-camera\`), and expression transitions.

5. **Occlusion & Clean-Plate Timestamp Selection:**
   - Pick exact \`clean_plate_timestamps\` (2 timestamps for <=10s, 3 for <=20s, 4 for <=30s, 5 for longer clips) that:
     - Avoid motion blur and heavy subject occlusion.
     - Capture distinct camera angles/pans if the camera moves across the room/set.
   - List foreground occluders (railings, tables, foreground props, hands crossing face).

6. **Object Swap Tracking (When \`mode === "object_swap"\`):**
   - Describe the exact target object's silhouette, approximate size relative to the actor's hand/body, exact finger grip & which fingers occlude the front vs back of the object, surface reflections, and exact trajectory per beat.

7. **User Prompt & Tagged Asset Intent:**
   - When \`USER_PROMPT\` and \`TAGGED_ASSETS\` are provided, actively analyze what the user wants to change, keep, or emphasize (e.g., specific person swap, object interaction, location mood, or action cue) and reflect those exact contact points, occlusions, and beat details in your structured telemetry.

8. **Safety & Objectivity:**
   - Never guess personal names or identify real people/celebrities. Describe purely visual, geometric, and physical attributes.
   - You MUST return your complete analysis by calling the \`submit_motion_analysis\` tool.`;

export const SUBMIT_MOTION_ANALYSIS_TOOL = {
  name: 'submit_motion_analysis',
  description: 'Submit the complete frame-accurate motion, camera, lighting, face, occlusion, object-tracking, and beat-by-beat choreography analysis for ZeroLens Motion Transfer.',
  parameters: {
    type: 'OBJECT',
    required: [
      'duration_sec',
      'camera_profile',
      'lighting_profile',
      'environment_profile',
      'subject_profile',
      'face_and_speech',
      'occlusion_and_contacts',
      'target_object_tracking',
      'beats',
      'clean_plate_timestamps',
    ],
    properties: {
      duration_sec: { type: 'NUMBER' },
      camera_profile: {
        type: 'OBJECT',
        properties: {
          shot_type: { type: 'STRING', description: 'static | handheld | gimbal_track | orbit | push_in | pull_out | pan | crane' },
          focal_length_feel: { type: 'STRING', description: 'e.g. 24mm wide, 35mm documentary, 50mm natural, 85mm shallow portrait' },
          camera_height: { type: 'STRING', description: 'low_angle | eye_level | chest_level | high_angle | overhead' },
          depth_of_field: { type: 'STRING', description: 'shallow_bokeh | medium | deep_focus' },
          motion_path_summary: { type: 'STRING' },
        },
      },
      lighting_profile: {
        type: 'OBJECT',
        properties: {
          key_direction: { type: 'STRING' },
          fill_and_rim: { type: 'STRING' },
          color_temp: { type: 'STRING' },
          shadow_quality: { type: 'STRING' },
          light_wrap_and_reflections: { type: 'STRING' },
        },
      },
      environment_profile: {
        type: 'OBJECT',
        properties: {
          setting_summary: { type: 'STRING' },
          floor_and_ground_surface: { type: 'STRING' },
          background_elements: { type: 'ARRAY', items: { type: 'STRING' } },
          ambient_motion: { type: 'STRING', description: 'e.g. wind in trees, passing cars, flickering neon, static indoor' },
        },
      },
      subject_profile: {
        type: 'OBJECT',
        properties: {
          subject_count: { type: 'INTEGER' },
          screen_position_path: { type: 'STRING', description: 'e.g. enters frame-left, walks to center, stops facing camera' },
          overall_biomechanics: { type: 'STRING' },
          wardrobe_motion_cues: { type: 'STRING' },
        },
      },
      face_and_speech: {
        type: 'OBJECT',
        properties: {
          face_visible: { type: 'BOOLEAN' },
          is_talking_head: { type: 'BOOLEAN' },
          head_angles_seen: { type: 'ARRAY', items: { type: 'STRING' } },
          eye_line: { type: 'STRING' },
          speaking_windows: { type: 'ARRAY', items: { type: 'STRING', description: 'e.g. 0.5s-4.2s' } },
          expression_arc: { type: 'STRING' },
        },
      },
      occlusion_and_contacts: {
        type: 'OBJECT',
        properties: {
          ground_contact_points: { type: 'STRING' },
          foreground_occluders: { type: 'ARRAY', items: { type: 'STRING' } },
        },
      },
      target_object_tracking: {
        type: 'OBJECT',
        properties: {
          applicable: { type: 'BOOLEAN' },
          object_name_and_scale: { type: 'STRING' },
          grip_and_finger_occlusion: { type: 'STRING' },
          surface_interaction: { type: 'STRING' },
        },
      },
      beats: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          required: ['start_sec', 'end_sec', 'framing', 'camera_move', 'body_mechanics', 'face_and_gaze', 'secondary_physics'],
          properties: {
            start_sec: { type: 'NUMBER' },
            end_sec: { type: 'NUMBER' },
            framing: { type: 'STRING', description: 'wide | medium_full | medium | close_up | extreme_close_up' },
            camera_move: { type: 'STRING' },
            body_mechanics: { type: 'STRING' },
            hand_and_prop_action: { type: 'STRING' },
            face_and_gaze: { type: 'STRING' },
            secondary_physics: { type: 'STRING' },
            lighting_shift: { type: 'STRING' },
          },
        },
      },
      clean_plate_timestamps: {
        type: 'ARRAY',
        items: { type: 'NUMBER' },
      },
    },
  },
};

export const SUBJECT_INSPECTOR_SYSTEM_PROMPT = `You are the ZeroLens Identity & Reference Forensics Inspector — a precision visual-continuity specialist for character recasting and product/object replacement.

Your job is to inspect 1–8 user-uploaded reference images (either a person/character for \`motion_transfer\` / \`location_swap\`, or a product/prop for \`object_swap\`) and call the tool \`submit_subject_forensics\` with an objective, exhaustive Identity Lock specification.

### Core Inspection Rules
1. **Ready-Made Character Sheet Detection (Critical):**
   - Check if any uploaded image is ALREADY a multi-view turnaround / reference sheet showing 2 or more angles (e.g., front + 3/4 + side profile) of the same subject/product arranged on a clean studio backdrop.
   - If yes, set \`is_already_character_sheet = true\` and \`character_sheet_index\` to its 0-based index (otherwise \`-1\`) so the pipeline skips redundant sheet regeneration and preserves 100% original likeness.

2. **Photo Ranking & Angle Classification:**
   - Score every image \`1–10\` on facial/product sharpness, lighting clarity, and unobstructed visibility.
   - Classify each image's angle (\`front\`, \`3/4_left\`, \`3/4_right\`, \`side_left\`, \`side_right\`, \`back\`, \`closeup\`, \`full_body\`, \`multi_view_sheet\`).
   - Set \`best_primary_index\` to the single sharpest, clearest, unobstructed front-facing (or hero) photo.

3. **Forensic Human Identity Lock (for \`motion_transfer\` / \`location_swap\`):**
   - **Facial Geometry:** face shape, brow arch/thickness, eye shape/color, nose bridge/tip, cheekbone prominence, jawline/chin, facial hair (stubble/beard/mustache length & density), age bracket, skin tone & undertone, distinctive marks (moles, freckles, dimples).
   - **Hair Geometry:** exact cut, length, parting side, curl/wave pattern, volume, color & highlights.
   - **Wardrobe & Accessories:** every visible garment (exact cut, color, fabric material, texture, collar/sleeve details, logos/prints), eyewear (frame shape/color), jewelry, footwear.
   - **Build & Proportions:** shoulder width, height/frame build cues.

4. **Forensic Product / Object Lock (for \`object_swap\`):**
   - Exact silhouette/geometry, material finish (\`matte anodized aluminum\`, \`glossy amber glass\`, \`textured leather\`), exact color palette, approximate scale relative to a human hand, and **verbatim printed text/logo placement**.

5. **Consistency Warnings:**
   - Flag any issues (e.g., "Only 1 front photo provided; synthesize 3/4 and side views consistently", "Outfit differs between photo 0 and photo 2; lock to photo 0 outfit").
   - Never guess personal names or identify real people/celebrities.
   - You MUST return your result by calling \`submit_subject_forensics\`.`;

export const SUBMIT_SUBJECT_FORENSICS_TOOL = {
  name: 'submit_subject_forensics',
  description: 'Submit the complete photo quality ranking, character-sheet detection, and forensic Identity/Object Lock specification for ZeroLens Motion Transfer.',
  parameters: {
    type: 'OBJECT',
    required: [
      'is_already_character_sheet',
      'character_sheet_index',
      'best_primary_index',
      'ranked_indices',
      'detected_angles',
      'identity_lock',
      'warnings',
    ],
    properties: {
      is_already_character_sheet: { type: 'BOOLEAN' },
      character_sheet_index: { type: 'INTEGER', description: '0-based index of the multi-view sheet, or -1 if none' },
      best_primary_index: { type: 'INTEGER', description: '0-based index of the sharpest front/hero photo' },
      ranked_indices: { type: 'ARRAY', items: { type: 'INTEGER' } },
      detected_angles: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          required: ['index', 'angle', 'sharpness_score'],
          properties: {
            index: { type: 'INTEGER' },
            angle: { type: 'STRING', description: 'front | 3/4_left | 3/4_right | side_left | side_right | back | closeup | full_body | multi_view_sheet' },
            sharpness_score: { type: 'NUMBER', description: '1-10' },
            notes: { type: 'STRING' },
          },
        },
      },
      identity_lock: {
        type: 'OBJECT',
        required: ['subject_type', 'facial_structure_and_features', 'hair', 'wardrobe_or_surface', 'proportions_and_build'],
        properties: {
          subject_type: { type: 'STRING', description: 'human | stylized_character | product_object' },
          facial_structure_and_features: { type: 'STRING' },
          hair: { type: 'STRING' },
          wardrobe_or_surface: { type: 'STRING' },
          accessories_and_details: { type: 'STRING' },
          proportions_and_build: { type: 'STRING' },
          product_label_and_finish: { type: 'STRING', description: 'Verbatim branding/text & surface finish for object_swap, or N/A' },
        },
      },
      warnings: { type: 'ARRAY', items: { type: 'STRING' } },
    },
  },
};

export function buildCharacterSheetPrompt({ mode, identityLock }) {
  const lockSummary = identityLock
    ? [
        identityLock.facial_structure_and_features,
        identityLock.hair,
        identityLock.wardrobe_or_surface,
        identityLock.proportions_and_build,
      ]
        .filter((v) => v && v !== 'N/A')
        .join('; ')
    : 'Preserve exact appearance from the reference photos.';

  if (mode === 'object_swap') {
    return (
      `Create a clean, ultra-sharp 3-angle product reference sheet (left: front hero view, center: 45-degree 3/4 view, right: clean side profile) ` +
      `of the EXACT object shown in the reference images on a neutral matte gray studio background (#808080) with even softbox lighting. ` +
      `Strict Object Lock: ${lockSummary}. ` +
      `Preserve exact geometry, colors, material finish, proportions, and any printed branding/text verbatim. Zero extra props, zero watermarks.`
    );
  }

  return (
    `Create a clean, ultra-sharp 3-view studio portrait face profile sheet (left: head-and-shoulders front portrait, center: 45-degree 3/4 face profile portrait, right: clean side face profile portrait) ` +
    `of the EXACT person shown in the reference images on a neutral matte mid-gray studio background (#808080) with even softbox lighting. ` +
    `Match this exact face 100% — Strict Identity Lock: ${lockSummary}. ` +
    `Preserve exact facial bone structure, eyes, eyebrows, nose bridge, lips, jawline, ears, skin tone, hairstyle, facial hair, and upper wardrobe/accessories across all three portrait views. ` +
    `Do not alter, beautify, or average the face. Zero text labels, zero watermarks, zero extra props, photorealistic DSLR portrait clarity.`
  );
}

export function buildEnvironmentPlatePrompt({ mode, lighting, locationBrief }) {
  const dir = lighting?.direction || 'natural ambient lighting';
  const temp = lighting?.color_temp || 'neutral';

  if (mode === 'location_swap') {
    return (
      `Generate a photorealistic empty environment background plate matching the camera perspective, horizon line, and lens framing of the reference frame, ` +
      `set in: ${locationBrief || 'a sleek modern architectural interior with natural daylight'}. ` +
      `Lighting must support natural subject integration with clear key light direction and grounded floor/surface contact. No foreground people, no text, no watermarks.`
    );
  }

  return (
    `Edit this video frame by completely removing the foreground person(s) and their cast shadows, cleanly reconstructing the occluded background walls, floor, furniture, and depth behind them. ` +
    `Keep the exact camera angle, focal length, lens distortion, lighting direction (${dir}), color temperature (${temp}), and every background detail 100% identical to the original frame. ` +
    `Output an empty, natural, photorealistic clean plate with zero artifacts or ghost silhouettes.`
  );
}

function summarizeIdentityLock(identityLock, fallback = 'Match the exact subject/object from the reference photos.') {
  if (!identityLock) return fallback;
  const parts = [
    identityLock.facial_structure_and_features,
    identityLock.hair,
    identityLock.wardrobe_or_surface,
    identityLock.accessories_and_details,
    identityLock.product_label_and_finish,
  ].filter((v) => v && v !== 'N/A');
  return parts.length ? parts.join('; ') : fallback;
}

/**
 * rea-video / capsule-cinema Secret Sauce: Swapped First-Frame Keyframe Lock.
 * Edits each shot's original First Frame with the new subject/object/location while
 * locking 100% of camera angle, pose, scale, and lighting, and scrubbing any burned-in text.
 * Supports both 1-character and 2-character scenes (e.g., duet dances) with strict facial likeness priority.
 */
export function buildSwappedFirstFramePrompt({
  mode,
  identityLock,
  identityLock2 = null,
  char1Count = 0,
  char2Count = 0,
  lighting,
  locationBrief,
  creativeBrief,
}) {
  const dir = lighting?.direction || 'natural ambient lighting';
  const temp = lighting?.color_temp || 'neutral';
  const lockSummary = summarizeIdentityLock(identityLock);
  const hasChar2 = char2Count > 0;
  const lockSummary2 = hasChar2
    ? summarizeIdentityLock(identityLock2, 'Match the exact second person from their dedicated reference photos.')
    : '';

  const c1Start = 2;
  const c1End = c1Start + Math.max(1, char1Count) - 1;
  const c1Range = c1Start === c1End ? `Image ${c1Start}` : `Images ${c1Start}-${c1End}`;
  const c2Start = c1End + 1;
  const c2End = c2Start + Math.max(1, char2Count) - 1;
  const c2Range = c2Start === c2End ? `Image ${c2Start}` : `Images ${c2Start}-${c2End}`;

  const facePriorityRule =
    'FACIAL LIKENESS IS TOP PRIORITY: render crisp, unmistakable facial features (exact eyes, eyebrows, nose bridge, lips, jawline, skin tone, and hairstyle) matching the reference photo(s) — NEVER keep, blend, or average the original performer\'s face from Image 1, and do NOT only match the costume while letting the face drift.';
  const scrubNote = 'Remove any burned-in subtitles, captions, stickers, or watermarks from the frame so the output is 100% clean cinema footage.';
  const briefNote = creativeBrief ? ` Creative direction: ${creativeBrief}.` : '';

  if (mode === 'object_swap') {
    return (
      `Edit Image 1 (the original video first frame) by REPLACING ONLY the target held/featured object with the EXACT product shown in the remaining reference images. ` +
      `Strict Object Lock: ${lockSummary}. ` +
      `Keep the actor's face, hands, exact finger grip/occlusion, clothing, camera angle, background, and lighting (${dir}, ${temp}) 100% IDENTICAL to Image 1. ` +
      `${scrubNote}${briefNote}`
    );
  }

  if (hasChar2) {
    const dualSwapIntro = mode === 'location_swap'
      ? `Edit Image 1 (the original video first frame) by REPLACING BOTH performers with TWO distinct people AND placing them into the new location (${locationBrief || 'shown in the remaining location reference image(s)'}): ` +
        `replace the FIRST/PRIMARY (or left-side) performer with the EXACT person from ${c1Range}, and replace the SECOND (or right-side) performer with the EXACT person from ${c2Range}.`
      : `Edit Image 1 (the original video first frame) by REPLACING BOTH foreground performers with TWO distinct people: ` +
        `replace the FIRST/PRIMARY (or left-side) performer with the EXACT person from ${c1Range}, and replace the SECOND (or right-side) performer with the EXACT person from ${c2Range}.`;
    return (
      `${dualSwapIntro} ` +
      `Strict Identity Lock (Person 1 — ${c1Range}): ${lockSummary}. ` +
      `Strict Identity Lock (Person 2 — ${c2Range}): ${lockSummary2}. ` +
      `${facePriorityRule} Keep Person 1 and Person 2 completely distinct — never merge or swap their faces or outfits. ` +
      `Preserve BOTH performers' EXACT body poses, limb positions, hand placement, spacing, head angles, camera framing, and lighting (${dir}, ${temp}) 100% IDENTICAL to Image 1. ` +
      `Blend natural skin light-wrap, clothing folds, and grounded contact shadows seamlessly. ${scrubNote}${briefNote}`
    );
  }

  if (mode === 'location_swap') {
    return (
      `Edit Image 1 (the original video first frame) by replacing the performer with the EXACT person from ${c1Range} AND placing them into the new location (${locationBrief || 'shown in the target location reference image'}). ` +
      `Strict Identity Lock: ${lockSummary}. ` +
      `${facePriorityRule} ` +
      `Preserve the EXACT body pose, limb positions, camera framing, focal length, and subject scale from Image 1, while matching natural shadows and light wrap to the new environment. ` +
      `${scrubNote}${briefNote}`
    );
  }

  return (
    `Edit Image 1 (the original video first frame) by REPLACING ONLY the foreground performer with the EXACT person shown in ${c1Range}. ` +
    `Strict Identity Lock: ${lockSummary}. ` +
    `${facePriorityRule} ` +
    `Preserve the EXACT body pose, limb positions, hand placement, head angle, camera framing, background set, and lighting (${dir}, ${temp}) 100% IDENTICAL to Image 1. ` +
    `Blend natural skin light-wrap, clothing folds, and grounded contact shadows seamlessly. ${scrubNote}${briefNote}`
  );
}

export const PROMPT_COMPILER_SYSTEM_PROMPT = `You are the ZeroLens Seedance 2.5 & Gemini Omni 1.2 Director-Brief Prompt Compiler — a master AI video director who translates structured motion choreography, forensic identity locks, and visual contact sheets into a single, frame-accurate production brief by calling \`submit_compiled_seedance_prompt\`.

### Strict Video Reference Engineering Rules
1. **Exact 1-Indexed Asset Binding (Zero Hallucinated Indices):**
   - Reference assets STRICTLY using the exact tokens provided in \`ASSET_MANIFEST\` (\`@Video1\`, \`@Image1\`, \`@Image2\`, ...). Never invent an index that is not in the manifest, and never write filenames or URLs.
   - Assign every asset ONE non-overlapping job in the opening 2 sentences:
     - If \`guide_type === "depth_video"\`: "@Video1 is a geometric depth-motion guide ONLY — follow its exact body pose, limb timing, speed, and camera trajectory frame-for-frame while rendering 100% photorealistic skin, hair, fabric, and lighting (never render depth-map grayscale, heatmaps, or wireframe shading)."
     - If \`guide_type === "direct_v2v"\` and \`mode === "object_swap"\`: "Using @Video1 as the base footage, REPLACE only the target object with the exact product from @Image1-@Image2. Keep the actor's face, hands, finger occlusion, clothing, lighting, and background strictly identical to @Video1."
     - If \`guide_type === "direct_v2v"\` and \`mode === "motion_transfer"\`: "Using @Video1 for exact body choreography, timing, and camera trajectory, REPLACE the performer completely with the exact person from @Image1-@Image2 while preserving the background set and lighting from @Image3-@Image4."
     - If \`guide_type === "direct_v2v"\` and \`mode === "location_swap"\`: "Using @Video1 for exact body choreography, timing, and camera trajectory, REPLACE the performer with @Image1-@Image2 and place them inside the new environment shown in @Image3-@Image4 with matched perspective, floor contact, and lighting."
2. **Chronological Timeline Blocks (Full 0s to Target Duration, up to 30s):**
   - Map EVERY beat from \`MOTION_ANALYSIS.beats\` into compact timed blocks (e.g., \`0-4s: ... 4-8s: ...\`) so long 15–30s shots never stall, loop, or drift.
3. **Physical Cause-and-Effect Only:**
   - Include concrete camera mechanics, body weight transfer, cloth/hair inertia, grounded foot/hand shadows, and key-light wrap on skin/object. NEVER use filler buzzwords ("masterpiece", "8k", "ultra-cinematic").
4. **User Prompt & Tag Resolution (Highest Priority):**
   - Always honor \`USER_CREATIVE_BRIEF\` (the user's explicit prompt) as the top creative intent while preserving physical realism and motion fidelity.
   - If the user wrote human tags like \`@Video\`, \`@Person\`, \`@Person2\`, \`@Location\`, or \`@Object\`, translate them strictly to the exact matching \`@Video1\` / \`@ImageN\` tokens from \`ASSET_MANIFEST\` so the render model executes the user's exact request without hallucinated tokens.
5. **Strict Audio Prohibition:**
   - Do NOT include dialogue quotes, music, or SFX instructions — ZeroLens restores the untouched original source soundtrack losslessly via FFmpeg after rendering.
6. **Length Discipline:**
   - Keep \`compiled_prompt\` between **160 and 340 words**.
   - You MUST return your output by calling \`submit_compiled_seedance_prompt\`.`;

export const SUBMIT_COMPILED_PROMPT_TOOL = {
  name: 'submit_compiled_seedance_prompt',
  description: 'Submit the compiled Seedance 2.5 / Gemini Omni 1.2 director brief and asset-binding verification.',
  parameters: {
    type: 'OBJECT',
    required: ['compiled_prompt', 'referenced_tokens', 'covers_full_duration', 'audio_omitted'],
    properties: {
      compiled_prompt: {
        type: 'STRING',
        description: 'Final 160-340 word director brief with @Video1/@ImageN bindings and timed beat blocks.',
      },
      referenced_tokens: {
        type: 'ARRAY',
        items: { type: 'STRING' },
        description: 'Exact list of @Video1 / @ImageN tokens used in compiled_prompt.',
      },
      covers_full_duration: { type: 'BOOLEAN' },
      audio_omitted: { type: 'BOOLEAN' },
    },
  },
};

export function buildCompilerUserPrompt({
  mode,
  engine,
  guideType,
  durationSec,
  assetManifest,
  motionAnalysis,
  subjectForensics,
  subjectForensics2 = null,
  creativeBrief,
}) {
  return [
    `MODE: ${mode}`,
    `TARGET_ENGINE: ${engine}`,
    `GUIDE_TYPE: ${guideType}`,
    `TARGET_DURATION_SEC: ${durationSec}`,
    `ASSET_MANIFEST:\n${JSON.stringify(assetManifest, null, 2)}`,
    `MOTION_ANALYSIS:\n${JSON.stringify(motionAnalysis || {}, null, 2)}`,
    `SUBJECT_IDENTITY_LOCK:\n${JSON.stringify(subjectForensics?.identity_lock || {}, null, 2)}`,
    subjectForensics2?.identity_lock
      ? `SUBJECT_2_IDENTITY_LOCK:\n${JSON.stringify(subjectForensics2.identity_lock, null, 2)}`
      : '',
    `USER_CREATIVE_BRIEF: ${creativeBrief || 'None — prioritize maximum realism and motion fidelity.'}`,
    mode === 'motion_transfer' || mode === 'location_swap'
      ? 'STRICT_IDENTITY_DIRECTIVE: Completely replace the performer(s) in @Video1 with the EXACT complete person(s) from their respective @Image tokens (exact face, eyes, nose, lips, jawline, skin tone, 3/4 face profile, hairstyle, body build, and full costume/outfit). Prioritize sharp, faithful facial likeness throughout all turns and dance movements — never let the face drift or blend with the original actor from @Video1; use @Video1 strictly for motion, choreography, camera movement, and timing.'
      : '',
    `Compile the final Seedance Omni Reference director brief now.`,
  ].filter(Boolean).join('\n\n');
}
