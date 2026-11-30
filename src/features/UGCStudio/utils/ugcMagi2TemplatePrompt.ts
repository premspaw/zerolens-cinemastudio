import { getApiUrl } from '../../../config/apiConfig';

/**
 * Universal Magi 2 Template Prompt Architect & Hydrator
 * Converts any specific video prompt into a reusable Magi 2 multi-reference template
 * using @image1 (Person), @image2 (Product), @image3 (Stage), {{PRODUCT_DETAILS}}, and {{DIALOGUE}}.
 */

export async function convertToUniversalMagi2Prompt(params: {
  rawPrompt: string;
  title?: string;
  sceneContext?: string;
  userId?: string;
}): Promise<string> {
  const { rawPrompt, title = '', sceneContext = '', userId = '' } = params;
  const cleaned = String(rawPrompt || '').trim();
  if (!cleaned) {
    throw new Error('Enter a prompt first before converting to a Universal Magi 2 template.');
  }

  const systemPrompt = `You are a Senior Magi 2 Multi-Reference Video Prompt Architect for ZeroLens UGC Studio.

TASK:
Convert the user's specific video prompt into a UNIVERSAL, reusable **Magi 2** template prompt that works for ANY creator, ANY product, and ANY setting uploaded by a future user.

STRICT CONVERSION RULES:
1. PRESERVE 100% of the visual craft from the input prompt: exact shot list / timing beats, camera movements, lens feel, lighting style, pacing, hand/body choreography, framing, and diegetic sound effects.
2. REMOVE all hardcoded brand names, specific product names, specific flavor/color names, and specific person names/ethnicities/outfits unless they are pure camera/lighting style cues.
3. REPLACE subjects with Magi 2's native reference tags and universal placeholders:
   - Creator / Person -> "@image1" (keep face, hair, skin tone, and outfit 100% consistent with @image1)
   - Hero Product -> "{{PRODUCT_DETAILS}} shown in @image2" (keep exact shape, packaging, label, and proportions locked to @image2)
   - Location / Stage -> "@image3" (match setting, surfaces, and lighting from @image3; if not provided, use the template's scene context)
   - Extra angles/details (when multi-shot close-ups appear) -> mention "using additional product angles from @image4-@image10 when provided"
   - Spoken lines (if the original prompt has dialogue/voiceover) -> "{{DIALOGUE}}"
   - If the original prompt is silent B-roll / ASMR / POV -> explicitly enforce "Zero speech, zero voiceover, zero music; crisp realistic diegetic foley and handling SFX only."
4. MAGI 2 FORMATTING:
   - Write ONE clean, production-ready Magi 2 prompt (no markdown headings, no bullet commentary, no meta-explanation).
   - Keep natural physical realism, believable 5-finger hand interaction, authentic handheld/cinematic motion, and zero on-screen text or watermarks.

TEMPLATE TITLE: ${title || 'UGC Template'}
SCENE CONTEXT: ${sceneContext || 'Natural UGC setting'}

ORIGINAL PROMPT TO UNIVERSALIZE:
"""
${cleaned}
"""

Return ONLY the final Universal Magi 2 Template Prompt text.`;

  const resp = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gemini-4-hydrogen',
      userId,
      parts: [{ text: systemPrompt }],
    }),
  });

  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err?.error || `Universal prompt conversion failed (${resp.status})`);
  }

  const data = await resp.json();
  const text = String(data?.text || '').trim().replace(/^```[\w-]*\n?|```$/g, '').trim();
  if (!text) {
    throw new Error('AI returned an empty universal prompt.');
  }
  return text;
}

/**
 * Hydrates a stored Universal Magi 2 Template Prompt with the current user's
 * uploaded Person (@image1), Product (@image2), Stage (@image3), Extra Refs (@image4..@image10),
 * scanned product knowledge, and script dialogue.
 */
export function hydrateUniversalMagi2Template(params: {
  templatePrompt: string;
  sceneContext?: string;
  productName?: string;
  productDetails?: string;
  script?: string;
  hasCharacterRef: boolean;
  hasProductRef: boolean;
  hasLocationRef: boolean;
  totalRefs: number;
}): string {
  const {
    templatePrompt,
    sceneContext = '',
    productName = '',
    productDetails = '',
    script = '',
    hasCharacterRef,
    hasProductRef,
    hasLocationRef,
    totalRefs,
  } = params;

  let out = String(templatePrompt || '').trim();
  if (!out) return '';

  const compactProduct = (productName || productDetails || '').replace(/\s+/g, ' ').trim().slice(0, 180);
  const productFill = compactProduct || 'the hero product';
  const cleanScript = String(script || '').replace(/\s+/g, ' ').trim();

  out = out.replace(/\{\{\s*PRODUCT_DETAILS\s*\}\}|\[PRODUCT\]/gi, productFill);
  out = out.replace(/\{\{\s*SCENE_CONTEXT\s*\}\}|\[STAGE\]/gi, sceneContext || 'the uploaded stage');

  if (/\{\{\s*DIALOGUE\s*\}\}|\[SCRIPT\]|\[DIALOGUE\]/i.test(out)) {
    const dialogueFill = cleanScript
      ? `Spoken dialogue (speak verbatim once with natural lip-sync): "${cleanScript}"`
      : 'Silent visual delivery with natural expressions and crisp diegetic sound effects only (no speech, no music).';
    out = out.replace(/\{\{\s*DIALOGUE\s*\}\}|\[SCRIPT\]|\[DIALOGUE\]/gi, dialogueFill);
  }

  // Append active slot lock summary so Magi 2 maps every uploaded photo cleanly
  const slotHints: string[] = [];
  if (hasCharacterRef && !out.includes('@image1')) slotHints.push('Keep creator identity locked to @image1.');
  if (hasProductRef && !out.includes('@image2')) slotHints.push(`Keep ${productFill} packaging and shape locked to @image2.`);
  if (hasLocationRef && !out.includes('@image3')) slotHints.push('Match environment and lighting to @image3.');
  if (totalRefs > 3 && !/@image[4-9]|@image10/.test(out)) {
    slotHints.push(`Weave additional uploaded reference angles (@image4${totalRefs > 4 ? `-@image${Math.min(10, totalRefs)}` : ''}) naturally across close-up beats.`);
  }

  if (slotHints.length > 0) {
    out = `${out}\n\n${slotHints.join(' ')}`;
  }

  return out.trim();
}

