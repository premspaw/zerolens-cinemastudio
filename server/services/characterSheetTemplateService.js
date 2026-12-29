import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  NANO_3,
  NANO3_SAFETY_SETTINGS,
  nano3Endpoint,
  nano3Config,
} from './nanoBanana3.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TEMPLATES_ROOT = path.resolve(__dirname, '../templates');

const TEMPLATE_MANIFEST_ALIASES = {
  'midnight-2027-v1': 'walk-into-2027',
  'seed-walk-into-2027': 'walk-into-2027',
  'walk-into-2027': 'walk-into-2027',
  'fashion-week-front-row-v1': 'fashion-week-wink',
  'seed-fashion-week-wink': 'fashion-week-wink',
  'fashion-week-wink': 'fashion-week-wink',
};

const VERTEX_SAFETY_SETTINGS = [
  ...NANO3_SAFETY_SETTINGS,
  { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
  { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
  { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
  { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
];

const manifestCache = new Map();

export function loadCharacterSheetManifest(templateKeyOrId) {
  const key = String(templateKeyOrId || '').trim().toLowerCase();
  const folder = TEMPLATE_MANIFEST_ALIASES[key];
  if (!folder) return null;

  if (manifestCache.has(folder)) {
    return manifestCache.get(folder);
  }

  const manifestPath = path.join(TEMPLATES_ROOT, folder, 'template.json');
  if (!fs.existsSync(manifestPath)) return null;

  try {
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    parsed._folder = folder;
    manifestCache.set(folder, parsed);
    return parsed;
  } catch (err) {
    console.warn(`[CharacterSheetTemplate] Failed to read manifest ${manifestPath}:`, err?.message || err);
    return null;
  }
}

const locationImageCache = new Map();

/**
 * Loads the template's bundled location/environment reference image (e.g. `location-2026.jpg`)
 * so the AI video model matches the exact 2026 structure, night lot, and curved fuel trail.
 */
export function loadTemplateLocationImage(manifest) {
  const rel = String(manifest?.locationImage || '').trim();
  const folder = String(manifest?._folder || '').trim();
  if (!rel || !folder) return null;

  const cacheKey = `${folder}/${rel}`;
  if (locationImageCache.has(cacheKey)) {
    return locationImageCache.get(cacheKey);
  }

  const fullPath = path.join(TEMPLATES_ROOT, folder, rel);
  if (!fs.existsSync(fullPath)) return null;

  const buffer = fs.readFileSync(fullPath);
  const ext = path.extname(fullPath).toLowerCase();
  const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const entry = {
    path: fullPath,
    buffer,
    mimeType,
    dataUrl: `data:${mimeType};base64,${buffer.toString('base64')}`,
  };
  locationImageCache.set(cacheKey, entry);
  return entry;
}

async function resolvePortraitToInlineData(portraitSource, fetchAllowedProxyResource) {
  const raw = String(portraitSource || '').trim();
  if (!raw) {
    throw Object.assign(new Error('Please upload your photo first.'), { status: 400 });
  }

  if (raw.startsWith('data:image/')) {
    const commaIdx = raw.indexOf(',');
    if (commaIdx < 0) {
      throw Object.assign(new Error('Invalid portrait image data.'), { status: 400 });
    }
    const header = raw.slice(0, commaIdx);
    const mimeMatch = header.match(/data:(image\/[a-zA-Z0-9.+-]+);base64/i);
    const mimeType = mimeMatch ? mimeMatch[1].toLowerCase() : 'image/jpeg';
    const data = raw.slice(commaIdx + 1);
    return { mimeType, data };
  }

  if (/^https?:\/\//i.test(raw)) {
    if (typeof fetchAllowedProxyResource === 'function') {
      const { buffer, contentType } = await fetchAllowedProxyResource(raw, {
        maxBytes: 15 * 1024 * 1024,
      });
      return {
        mimeType: (contentType || 'image/jpeg').split(';')[0].trim(),
        data: buffer.toString('base64'),
      };
    }
    const response = await fetch(raw, { signal: AbortSignal.timeout(25000) });
    if (!response.ok) {
      throw Object.assign(new Error('Could not download the uploaded portrait image.'), { status: 400 });
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    const contentType = response.headers.get('content-type') || 'image/jpeg';
    return {
      mimeType: contentType.split(';')[0].trim(),
      data: buffer.toString('base64'),
    };
  }

  throw Object.assign(new Error('Unsupported portrait format. Please upload a JPEG, PNG, or WebP photo.'), {
    status: 400,
  });
}

function extractInlineImageFromGeminiPayload(payload, skipThought = false) {
  const candidates = payload?.candidates || [];
  for (const candidate of candidates) {
    const parts = candidate?.content?.parts || [];
    for (const part of parts) {
      if (skipThought && part?.thought) continue;
      const inline = part?.inlineData || part?.inline_data;
      if (inline?.data) {
        return {
          data: inline.data,
          mimeType: inline.mimeType || inline.mime_type || 'image/jpeg',
        };
      }
    }
  }
  return null;
}

function describeNoImageResponse(payload) {
  const candidate = payload?.candidates?.[0];
  const finish = candidate?.finishReason || payload?.promptFeedback?.blockReason || 'UNKNOWN';
  const textPart = candidate?.content?.parts?.find((p) => typeof p?.text === 'string' && !p?.thought)?.text;
  return textPart ? `finishReason=${finish} text=${textPart.slice(0, 120)}` : `finishReason=${finish}`;
}

export function buildCharacterSheetPrompt({ manifest, customSheetPrompt = '', customWardrobe = '' } = {}) {
  const baseSheet =
    String(customSheetPrompt || '').trim() ||
    String(manifest?.sheet || '').trim() ||
    'Use the uploaded photo as the sole identity and wardrobe source. Produce a photorealistic 4-view casting character sheet on a clean neutral grey studio backdrop with separate crops for a large front portrait, a three-quarter view, a side profile looking screen right, and a full-length front view. Preserve exact facial geometry, age, skin tone, natural texture, hairline, hairstyle, distinguishing features, and the exact outfit worn in the uploaded photo. Soft even studio lighting. No text, watermarks, or extra people.';

  const wardrobe = String(customWardrobe || manifest?.wardrobe || '').trim();
  const styling = wardrobe ? `\n\nWARDROBE RULE (PRESERVE UPLOADED OUTFIT): ${wardrobe}` : '';
  return `${baseSheet}${styling}\n\nGenerate one single clean 4-panel studio casting sheet image in 3:4 portrait aspect ratio. Output the image directly.`;
}

/**
 * Generates a photorealistic 4-view character sheet from the user's uploaded portrait
 * using the exact Vertex AI multi-model REST ladder (Nano Banana 3 -> Gemini 3.1 Flash Image
 * -> Gemini 3.1 Flash Lite Image -> Vertex Regional Gemini 2.5 Flash Image), with optional
 * AI Studio fallback only when a real AI Studio key is configured.
 */
export async function generateCharacterSheet({
  portraitSource,
  manifest = null,
  customSheetPrompt = '',
  customWardrobe = '',
  aspectRatio = '3:4',
  deps = {},
} = {}) {
  const {
    VERTEX_PROJECT_ID,
    getVertexToken,
    resolveGoogleApiKey,
    fetchAllowedProxyResource,
  } = deps;

  const portraitInline = await resolvePortraitToInlineData(portraitSource, fetchAllowedProxyResource);
  const prompt = buildCharacterSheetPrompt({ manifest, customSheetPrompt, customWardrobe });
  const projectId = VERTEX_PROJECT_ID || process.env.GOOGLE_PROJECT_ID || 'new-zerolens-api';
  const mappedRatio = aspectRatio || '3:4';

  const sharedParts = [
    {
      inlineData: {
        mimeType: portraitInline.mimeType,
        data: portraitInline.data,
      },
    },
    { text: prompt },
  ];

  const errors = [];

  // 1. Primary: Vertex AI Global + Regional REST Ladder (identical to imageGenerationService.js)
  let token = null;
  if (typeof getVertexToken === 'function') {
    token = await getVertexToken().catch(() => null);
  }
  const cloudKey = process.env.GOOGLE_CLOUD_API_KEY?.trim() || '';

  if (token || cloudKey) {
    const vertexLadder = [
      { model: NANO_3, location: 'global', isNano3: true },
      ...(token
        ? [
            { model: 'gemini-3.1-flash-image-preview', location: 'global', isNano3: false },
            { model: 'gemini-3.1-flash-lite-image', location: 'global', isNano3: false },
            { model: 'gemini-2.5-flash-image', location: 'us-central1', isNano3: false },
          ]
        : []),
    ];

    for (const step of vertexLadder) {
      try {
        let url;
        let headers;
        let body;

        if (step.isNano3) {
          const ep = nano3Endpoint(projectId, token, cloudKey);
          url = ep.url;
          headers = ep.headers;
          body = {
            contents: [{ role: 'user', parts: sharedParts }],
            generationConfig: nano3Config('2K', mappedRatio),
            safetySettings: NANO3_SAFETY_SETTINGS,
          };
        } else if (step.location === 'global') {
          url = `https://aiplatform.googleapis.com/v1beta1/projects/${projectId}/locations/global/publishers/google/models/${step.model}:generateContent`;
          headers = {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          };
          body = {
            contents: [{ role: 'user', parts: sharedParts }],
            safetySettings: VERTEX_SAFETY_SETTINGS,
            generationConfig: {
              maxOutputTokens: 8192,
              responseModalities: ['TEXT', 'IMAGE'],
              imageConfig: {
                aspectRatio: mappedRatio,
                ...(step.model === 'gemini-3.1-flash-image-preview' ? { imageSize: '2K' } : {}),
              },
            },
          };
        } else {
          url = `https://${step.location}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${step.location}/publishers/google/models/${step.model}:generateContent`;
          headers = {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          };
          body = {
            contents: [{ role: 'user', parts: sharedParts }],
            safetySettings: VERTEX_SAFETY_SETTINGS,
            generationConfig: {
              maxOutputTokens: 8192,
              responseModalities: ['TEXT', 'IMAGE'],
              imageConfig: {
                aspectRatio: mappedRatio,
              },
            },
          };
        }

        console.log(`[CharacterSheetTemplate] Trying Vertex ${step.model} (${step.location})...`);
        const res = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(75000),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(json?.error?.message || `HTTP ${res.status}`);
        }
        const extracted = extractInlineImageFromGeminiPayload(json, step.isNano3);
        if (extracted?.data) {
          const buffer = Buffer.from(extracted.data, 'base64');
          const mimeType = extracted.mimeType || 'image/jpeg';
          console.log(`[CharacterSheetTemplate] ✅ Sheet generated via ${step.model} (${buffer.length} bytes)`);
          return {
            buffer,
            mimeType,
            dataUrl: `data:${mimeType};base64,${extracted.data}`,
            modelUsed: step.model,
            promptUsed: prompt,
          };
        }
        throw new Error(`No image returned (${describeNoImageResponse(json)})`);
      } catch (err) {
        errors.push(`${step.model}: ${err?.message || err}`);
        console.warn(`[CharacterSheetTemplate] ${step.model} failed:`, err?.message || err);
      }
    }
  }

  // 2. Last-resort fallback: AI Studio SDK (only if a real AIza... key is configured, never 'VERTEX_AI_CLIENT')
  try {
    const resolvedKey =
      typeof resolveGoogleApiKey === 'function'
        ? await resolveGoogleApiKey(null, null, false).catch(() => null)
        : null;
    const candidates = [resolvedKey, process.env.GEMINI_API_KEY, process.env.GOOGLE_API_KEY]
      .map((k) => String(k || '').trim())
      .filter((k) => k && k !== 'VERTEX_AI_CLIENT' && !k.startsWith('AQ.'));

    const apiKey = candidates[0];
    if (apiKey) {
      const ai = new GoogleGenAI({ apiKey });
      for (const model of ['gemini-3.1-flash-image-preview', 'gemini-2.5-flash-image']) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: [{ role: 'user', parts: sharedParts }],
            config: { responseModalities: ['IMAGE'] },
          });
          const extracted = extractInlineImageFromGeminiPayload(response, false);
          if (extracted?.data) {
            const buffer = Buffer.from(extracted.data, 'base64');
            const mimeType = extracted.mimeType || 'image/png';
            console.log(`[CharacterSheetTemplate] ✅ Sheet generated via AI Studio ${model} (${buffer.length} bytes)`);
            return {
              buffer,
              mimeType,
              dataUrl: `data:${mimeType};base64,${extracted.data}`,
              modelUsed: model,
              promptUsed: prompt,
            };
          }
        } catch (modelErr) {
          errors.push(`AIStudio:${model}: ${modelErr?.message || modelErr}`);
        }
      }
    }
  } catch (err) {
    errors.push(`AIStudio: ${err?.message || err}`);
  }

  throw Object.assign(
    new Error(`Character sheet generation failed (${errors.join(' | ')})`),
    { status: 502 }
  );
}

/**
 * Compiles a beat-accurate, non-video-to-video R2V prompt anchored to:
 *  - @Image1 = user's original portrait (primary facial likeness lock)
 *  - @Image2 = generated 4-view Character Sheet (wardrobe, profile, full-body continuity)
 */
export function compileCharacterSheetVideoPrompt({
  manifest = null,
  basePrompt = '',
  customWardrobe = '',
  singleSheetReference = false,
  hasLocationReference = false,
} = {}) {
  const fps = Number(manifest?.output?.fps) || 30;
  const wardrobe = String(customWardrobe || manifest?.wardrobe || '').trim();
  const scene = String(manifest?.scene || basePrompt || '').trim();
  const beats = Array.isArray(manifest?.beats) ? manifest.beats : [];
  const soundCues = Array.isArray(manifest?.soundCues) ? manifest.soundCues : [];
  const negative = String(manifest?.negative || '').trim();

  const locationTag = singleSheetReference ? '@Image2' : '@Image3';
  const locationLock = hasLocationReference
    ? ` LOCATION & SET LOCK (${locationTag}): ${locationTag} is the EXACT empty night location plate showing the cracked dark asphalt lot, the monumental heavy weathered gold 3D metallic "2026" structure on its dark base platform, the distant treeline, night sky, and the graceful sweeping S-curved dark glossy wet petrol trail on the left. Match the exact 3D "2026" sculpture proportions, material, night lighting, and sweeping S-curved fuel trail from ${locationTag}. When "2026" transforms into blazing "2027" behind the fireball, keep the EXACT same monumental 3D metallic font, thickness, scale, and base platform—only changing the final digit "6" into "7".`
    : '';

  const frameZeroLock =
    ' CRITICAL FRAME 0.00s RULE: Frame 0 MUST start IMMEDIATELY live inside the dark night asphalt lot with the subject already walking in front of the giant weathered gold "2026". NEVER display the grey character sheet, NEVER show a 4-panel grid, NEVER show a studio backdrop, and NEVER waste the first second morphing out of a character sheet.';

  const strictFaceRule =
    ' Use the attached reference image (@Image1) and make the face structure, facial symmetry, eyes, eyebrows, nose, lips, jawline, skin tone, and every facial detail 100% identical to the attached image. The face must stay exactly as it is across every single frame—it must never drift, morph, or change.';

  const identityLock = singleSheetReference
    ? `IDENTITY, OUTFIT & CHARACTER SHEET LOCK: @Image1 is the multi-angle character sheet of the performer (front, three-quarter, profile, and full-length views) wearing their EXACT outfit. Use @Image1 strictly as an off-screen visual identity and wardrobe reference—never render the 4-panel sheet layout itself.${strictFaceRule} Preserve the exact clothing/costume shown in @Image1 across every single frame. NEVER change or replace their outfit. Zero face drift, zero morphing, zero identity blending.${locationLock}${frameZeroLock}`
    : `IDENTITY, OUTFIT & CHARACTER SHEET LOCK: @Image1 is the sole facial identity and outfit source for the performer. @Image2 is the multi-angle character sheet of the EXACT same person wearing the EXACT SAME OUTFIT from @Image1 (front, three-quarter, profile, and full-length views). Use @Image2 strictly as an off-screen multi-angle reference—never render the 4-panel sheet layout itself.${strictFaceRule} Preserve the exact clothing/costume from @Image1 across every single frame. NEVER change or replace their outfit. Zero face drift, zero morphing, zero identity blending.${locationLock}${frameZeroLock}`;

  const sections = [identityLock];

  if (scene) {
    sections.push(`SCENE & CAMERA: ${scene}`);
  }
  if (wardrobe) {
    sections.push(`WARDROBE: ${wardrobe}`);
  }
  if (beats.length > 0) {
    const timeline = beats
      .map(([frame, action]) => `${(Number(frame) / fps).toFixed(2)}s: ${action}`)
      .join('\n');
    sections.push(`EXACT TIMED CHOREOGRAPHY (10 SECONDS, ONE CONTINUOUS SHOT):\n${timeline}`);
  }
  if (soundCues.length > 0) {
    const audioLine = soundCues
      .map(([frame, cue]) => `${(Number(frame) / fps).toFixed(2)}s: ${cue}`)
      .join('; ');
    sections.push(`NATURAL FOLEY & SOUND CUES: ${audioLine}`);
  }
  if (negative) {
    sections.push(`STRICT CONSTRAINTS: ${negative}`);
  }

  return sections.join('\n\n').trim().slice(0, 14500);
}
