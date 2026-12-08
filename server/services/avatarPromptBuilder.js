/**
 * Avatar Character Prompt Builder Service
 * Compiles clean, text-free reference sheet prompts while passing external/raw prompts untouched.
 */

const NO_TEXT_GUARD =
    'STRICT VISUAL RULE: Render ZERO text, ZERO words, ZERO letters, ZERO numbers, ZERO captions, ZERO banners, ZERO labels, ZERO titles, ZERO watermarks, and ZERO logos anywhere in the image.';

const BOARDS = {
    CHARACTER: `Use the uploaded image(s) as the ONLY identity reference. Preserve the exact facial identity, hairstyle, skin tone, facial proportions, body proportions, and clothing across every panel without stylization or identity drift.

Three clean vertical panels on a seamless neutral light gray studio background with generous spacing between panels:
- Left Panel (approx. 45% width): Close-up portrait (head and shoulders), looking directly at the camera with a neutral expression.
- Center Panel (approx. 27.5% width): Full-body front view, standing upright in a neutral relaxed A-pose from head to footwear.
- Right Panel (approx. 27.5% width): Full-body back view at the exact same scale, showing back of hairstyle, outfit, and footwear.

Eye-level orthographic character-sheet framing, soft three-point studio lighting, ultra-sharp photorealistic detail, realistic skin and fabric textures, nothing cropped.
${NO_TEXT_GUARD}`,

    LOCATION: `Wide high-resolution cinematic establishing location photograph.
Rich architectural and environmental detail, realistic materials, natural spatial depth, and clean atmospheric lighting in a single unified frame.
Completely empty environment with NO people, NO characters, NO crowds, and NO split panels.
${NO_TEXT_GUARD}`,

    OBJECT: `High-resolution studio prop reference sheet photograph isolated cleanly on a pure seamless white studio background (#FFFFFF).
Analyze the exact object in the uploaded reference image and reproduce it with 100% fidelity (exact silhouette, proportions, materials, colors, and details). Remove all background clutter, hands, people, surfaces, and distractions.
Soft three-point studio lighting with a subtle natural contact shadow, crisp edges, and authentic material textures. Completely isolated object with NO human hands, NO people, and NO extra props.
${NO_TEXT_GUARD}`,

    POSE: `Clean multi-angle full-body character pose study on a seamless neutral light gray studio background, preserving identical facial features, hair, proportions, and outfit across all poses.
${NO_TEXT_GUARD}`,

    SHOT: `Clean multi-frame visual sequence maintaining consistent character identity, environment, and lighting continuity across frames.
${NO_TEXT_GUARD}`,

    CREATURE: `High-resolution 3-panel creature turnaround sheet on a seamless neutral light gray studio background: close-up head portrait on the left, full-body front three-quarter view in the center, and full-body side/back view on the right, with identical anatomy, markings, and proportions across every panel.
${NO_TEXT_GUARD}`
};

/**
 * Retrieves the compiled prompt for the selected Reference Board.
 * When boardType === 'CUSTOM' or boardMeta.rawPrompt is true, returns the user's prompt untouched.
 */
export function buildBoardPrompt(boardType, additionalContext = '', model = 'banana2', boardMeta = {}) {
    const trimmedContext = (additionalContext || '').trim();

    // External / direct prompt mode: carry ONLY the user's prompt into the payload
    if (boardType === 'CUSTOM' || boardMeta?.rawPrompt) {
        return trimmedContext || BOARDS.CHARACTER;
    }

    if (boardType === 'OBJECT') {
        if (trimmedContext) {
            return `Photorealistic studio prop reference photograph of ${trimmedContext}, isolated cleanly on a pure seamless white studio background (#FFFFFF) with all background distractions removed, soft studio lighting, and a subtle contact shadow. No human hands, no people, no split panels. ${NO_TEXT_GUARD}`;
        }
        return BOARDS.OBJECT;
    }

    if (boardType === 'LOCATION') {
        if (trimmedContext) {
            return `High-resolution wide establishing location photography: ${trimmedContext}. Realistic spatial depth, authentic materials, completely empty scene with no people or silhouettes, single unified composition. ${NO_TEXT_GUARD}`;
        }
        return BOARDS.LOCATION;
    }

    if (boardType === 'CHARACTER' && boardMeta?.subjectType === 'animal') {
        if (trimmedContext) {
            return `${BOARDS.CREATURE}\n\nSubject details: ${trimmedContext}`;
        }
        return BOARDS.CREATURE;
    }

    const basePrompt = BOARDS[boardType] || BOARDS.CHARACTER;
    if (trimmedContext) {
        return `${basePrompt}\n\nSubject & styling details: ${trimmedContext}`;
    }

    return basePrompt;
}
