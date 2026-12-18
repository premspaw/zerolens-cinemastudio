import { isNanoBanana3Model } from './nanoBanana3.js';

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

function buildNanoBanana3CharacterSheetPrompt({
    additionalContext = '',
    hasWardrobeRef = false,
    hasSideProfileRef = false,
    faceToken = '[IMAGE_1]',
    sideToken = '[IMAGE_2]',
    outfitToken = '[IMAGE_2]',
}) {
    const trimmed = (additionalContext || '').trim();
    const extra = trimmed ? `\nAdditional styling notes: ${trimmed}` : '';

    const outfitDirective = hasWardrobeRef
        ? `Dress the subject in the EXACT outfit, fabric pattern, colors, drape, footwear, and accessories shown in ${outfitToken}. Treat ${outfitToken} STRICTLY as the outfit/costume reference ONLY — completely ignore any person, face, body, mannequin, or background inside ${outfitToken}.`
        : trimmed
            ? `Dress the subject in ${trimmed}.`
            : `Dress the subject in the exact outfit, fabric, colors, and accessories shown in ${faceToken}.`;

    const outfitSourceLabel = hasWardrobeRef ? `from ${outfitToken}` : '';

    // When a side profile reference is uploaded, use the center panel for the side-face portrait.
    // Otherwise, use the center panel for a strictly HEADLESS (neck-to-toe, no head/face) full-body front view.
    const centerPanelLine = hasSideProfileRef
        ? `2. Center panel: Close-up clean side-profile face portrait from chest up matching the EXACT side facial profile, nose bridge, jawline, ear, hairline, skin tone, and natural lighting brightness from ${sideToken} (same person as ${faceToken}, wearing the collar/top of the outfit ${outfitSourceLabel}).`
        : `2. Center panel: STRICTLY HEADLESS full-body front-facing standing pose from the base of the neck down to the feet with natural human proportions (5'6"–5'7" height), showing the full outfit and footwear ${outfitSourceLabel}. CRITICAL VISUAL RULE FOR CENTER PANEL: Completely erase/omit the entire head, face, and hair above the base of the neck — leave ONLY pure solid neutral grey background (#7F7F7F) above the neck so NO face or head appears anywhere in the center panel.`;

    return `Photorealistic 16:9 studio character sheet on a solid neutral grey seamless background (#7F7F7F), zero text, no labels, no borders. Lock 100% exact facial identity, bone structure, skin tone, natural brightness, expression, makeup, eyes, nose, lips, and hairstyle from ${faceToken}. ${outfitDirective} Arrange into three evenly spaced panels side-by-side:
1. Left panel: Close-up 3/4 portrait from chest up matching the exact face, expression, and natural lighting brightness of ${faceToken}.
${centerPanelLine}
3. Right panel: Full-body 180-degree rear back view showing the back of the hair from ${faceToken} and the back of the outfit drape, silhouette, and footwear ${outfitSourceLabel}.
Consistent soft diffused studio lighting, realistic skin pores, authentic fabric texture, 8k raw studio photograph.${hasWardrobeRef ? extra : ''}
${NO_TEXT_GUARD}`;
}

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

    if (boardType === 'CHARACTER' && boardMeta?.subjectType !== 'animal' && isNanoBanana3Model(model) && boardMeta?.hasRefImage) {
        return buildNanoBanana3CharacterSheetPrompt({
            additionalContext: trimmedContext,
            hasWardrobeRef: Boolean(boardMeta?.hasWardrobeRef),
            hasSideProfileRef: Boolean(boardMeta?.hasSideProfileRef),
            faceToken: boardMeta?.faceToken || '[IMAGE_1]',
            sideToken: boardMeta?.sideToken || '[IMAGE_2]',
            outfitToken: boardMeta?.outfitToken || '[IMAGE_2]',
        });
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
