import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getVertexAccessToken } from '../lib/vertexClient.js';
import { createUtilityAuth } from '../utils/utilityAuth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');

const SKILL_MAP = {
  carousel: {
    id: 'carousel',
    label: 'Instagram Carousel',
    skillDir: 'marketing-carousel-director',
    defaultSlides: 5,
    maxSlides: 10,
  },
  offer: {
    id: 'offer',
    label: 'Flash Sale & Promo',
    skillDir: 'flash-sale-promo',
    defaultSlides: 3,
    maxSlides: 5,
  },
  product: {
    id: 'product',
    label: 'Hero Product Shot',
    skillDir: 'hero-product-shot',
    defaultSlides: 3,
    maxSlides: 7,
  },
  brand_story: {
    id: 'brand_story',
    label: 'Brand Story Ad',
    skillDir: 'brand-story-ad',
    defaultSlides: 5,
    maxSlides: 7,
  },
};

const skillCache = new Map();

function loadSkillMarkdown(campaignType) {
  const entry = SKILL_MAP[campaignType];
  if (!entry) return null;
  if (skillCache.has(campaignType)) {
    return skillCache.get(campaignType);
  }
  const skillPath = path.join(ROOT_DIR, '.agents', 'skills', entry.skillDir, 'SKILL.md');
  try {
    const content = fs.readFileSync(skillPath, 'utf8');
    skillCache.set(campaignType, content);
    return content;
  } catch (err) {
    console.warn(`[MarketingDirector] Failed to load skill file at ${skillPath}:`, err.message);
    return null;
  }
}

function isBlockedHost(hostname) {
  const h = String(hostname || '').toLowerCase().trim();
  if (!h) return true;
  if (h === 'localhost' || h === '0.0.0.0' || h === '::1' || h === '[::1]') return true;
  if (h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  return false;
}

/**
 * Converts a base64 data URL or public HTTPS image URL into a Gemini inlineData part
 * so the multimodal vision model can scan products, logos, color palettes, and meme/style refs.
 */
async function imageInputToInlinePart(src) {
  if (!src || typeof src !== 'string') return null;
  const trimmed = src.trim();
  if (!trimmed) return null;

  // Unwrap relative /api/proxy-image?url=... into its underlying HTTPS URL
  let normalizedSrc = trimmed;
  if (normalizedSrc.startsWith('/api/proxy-image')) {
    try {
      const dummy = new URL(normalizedSrc, 'https://zerolens.in');
      const inner = dummy.searchParams.get('url');
      if (inner) normalizedSrc = inner;
    } catch {
      // ignore malformed proxy URL
    }
  }

  // Case 1: data URL
  const dataMatch = normalizedSrc.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  if (dataMatch) {
    const mimeType = dataMatch[1].toLowerCase();
    const data = dataMatch[2].replace(/\s+/g, '');
    if (data.length > 0 && data.length < 7_000_000) {
      return { inlineData: { mimeType, data } };
    }
    return null;
  }

  // Case 2: public HTTPS URL (SSRF-guarded)
  if (/^https?:\/\//i.test(normalizedSrc)) {
    try {
      const parsed = new URL(normalizedSrc);
      if (!['http:', 'https:'].includes(parsed.protocol) || isBlockedHost(parsed.hostname)) {
        return null;
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const resp = await fetch(parsed.toString(), {
          signal: controller.signal,
          headers: { 'User-Agent': 'ZeroLens-MarketingDirector/1.0' },
        });
        if (!resp.ok) return null;
        const contentType = (resp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
        if (!contentType.startsWith('image/')) return null;
        const arrayBuf = await resp.arrayBuffer();
        if (!arrayBuf || arrayBuf.byteLength === 0 || arrayBuf.byteLength > 4_500_000) return null;
        const base64 = Buffer.from(arrayBuf).toString('base64');
        return { inlineData: { mimeType: contentType, data: base64 } };
      } finally {
        clearTimeout(timer);
      }
    } catch {
      return null;
    }
  }

  return null;
}

function stripJsonFences(rawText = '') {
  const cleaned = String(rawText || '').trim();
  if (cleaned.startsWith('```')) {
    return cleaned
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }
  return cleaned;
}

function safeJsonParse(rawText) {
  const cleaned = stripJsonFences(rawText);
  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Could not parse structured campaign plan from AI response.');
  }
}

/**
 * Normalizes any of the 4 skill JSON formats (slides / variants[].slides / shots / beats)
 * into a unified `slides[]` array the Marketing Studio renderer can execute directly.
 */
function normalizePlan(rawPlan, campaignType, aspectRatio, slideCount) {
  const plan = rawPlan && typeof rawPlan === 'object' ? { ...rawPlan } : {};

  let sourceItems = [];
  if (Array.isArray(plan.slides) && plan.slides.length > 0) {
    sourceItems = plan.slides;
  } else if (Array.isArray(plan.variants) && plan.variants.length > 0) {
    const firstWithSlides = plan.variants.find((v) => Array.isArray(v?.slides) && v.slides.length > 0);
    if (firstWithSlides) sourceItems = firstWithSlides.slides;
  } else if (Array.isArray(plan.shots) && plan.shots.length > 0) {
    sourceItems = plan.shots;
  } else if (Array.isArray(plan.beats) && plan.beats.length > 0) {
    sourceItems = plan.beats;
  }

  const normalizedSlides = sourceItems.slice(0, slideCount).map((item, idx) => {
    const overlay = item?.text_overlay || {};
    const headline = String(overlay.headline || item?.headline || '').trim();
    const support = String(overlay.support || item?.support || '').trim();
    return {
      index: Number(item?.index) || idx + 1,
      role: String(item?.role || (idx === 0 ? 'hook' : 'slide')).trim(),
      aspect: String(item?.aspect || aspectRatio || '4:5').trim(),
      headline,
      support,
      image_prompt: String(item?.image_prompt || '').trim(),
      layout_notes: String(item?.layout_notes || item?.photographer_note || '').trim(),
      swipe_cue: String(item?.swipe_cue || '').trim(),
      voiceover: String(item?.voiceover || '').trim(),
      video_prompt: String(item?.video_prompt || '').trim(),
      references: Array.isArray(item?.references) ? item.references : [],
    };
  }).filter((s) => s.image_prompt);

  // Extract palette swatches cleanly from brand_lock, style.palette, or scanned_assets
  const paletteObj = plan.brand_lock?.palette || plan.style?.palette || {};
  const scannedPalette = Array.isArray(plan.scanned_assets?.extracted_palette)
    ? plan.scanned_assets.extracted_palette
    : [];
  const paletteSwatches = [
    ...Object.values(paletteObj),
    ...scannedPalette,
  ]
    .map((v) => String(v || '').trim())
    .filter((v) => /^#[0-9a-fA-F]{3,8}$/.test(v));
  const uniqueSwatches = Array.from(new Set(paletteSwatches)).slice(0, 5);

  // Extract top-level summary headline / hook
  const summaryTitle =
    plan.strategy?.hook ||
    plan.offer?.headline ||
    plan.story?.one_line_premise ||
    plan.product_lock?.name ||
    normalizedSlides[0]?.headline ||
    SKILL_MAP[campaignType]?.label ||
    'Campaign Plan';

  const summarySubtitle =
    plan.strategy?.angle ||
    plan.offer?.type ||
    plan.story?.angle ||
    plan.style?.recipe ||
    '';

  const captionObj = plan.caption || {};
  const captionText = [
    captionObj.first_line || '',
    captionObj.body || '',
    Array.isArray(captionObj.hashtags) && captionObj.hashtags.length > 0
      ? captionObj.hashtags.map((h) => (String(h).startsWith('#') ? h : `#${h}`)).join(' ')
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    ...plan,
    campaignType,
    category: plan.category || campaignType,
    summary: {
      title: String(summaryTitle),
      subtitle: String(summarySubtitle),
      palette: uniqueSwatches,
      cta: String(plan.strategy?.cta || plan.offer?.cta || plan.story?.cta || ''),
    },
    scanned_assets: plan.scanned_assets || null,
    slides: normalizedSlides,
    captionText,
  };
}

async function callVertexMultimodal({ getVertexToken, projectId }, systemInstruction, parts) {
  let token = null;
  if (typeof getVertexToken === 'function') {
    token = await getVertexToken();
  }
  if (!token) {
    try {
      token = await getVertexAccessToken();
    } catch {
      token = null;
    }
  }
  if (!token) {
    throw new Error('Vertex AI authentication token is not available on the server.');
  }

  const resolvedProject = projectId || process.env.GOOGLE_PROJECT_ID || 'new-zerolens-api';
  const attempts = [
    { model: 'gemini-3.8-flash', location: 'global', apiVersion: 'v1beta1' },
    { model: 'gemini-4-neon', location: 'eu', apiVersion: 'v1beta1' },
    { model: 'gemini-4-hydrogen', location: 'us', apiVersion: 'v1beta1' },
    { model: 'gemini-2.5-flash', location: 'global', apiVersion: 'v1beta1' },
    { model: 'gemini-2.5-flash', location: 'us-central1', apiVersion: 'v1' },
  ];
  let lastError = null;

  for (const { model, location, apiVersion } of attempts) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const host = (location === 'global' || location === 'us' || location === 'eu') ? 'aiplatform.googleapis.com' : `${location}-aiplatform.googleapis.com`;
      const endpoint = `https://${host}/${apiVersion}/projects/${encodeURIComponent(resolvedProject)}/locations/${location}/publishers/google/models/${model}:generateContent`;
      const resp = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents: [{ role: 'user', parts }],
          generationConfig: {
            temperature: 0.45,
            responseMimeType: 'application/json',
          },
        }),
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        const msg = data?.error?.message || `HTTP ${resp.status}`;
        console.warn(`[MarketingDirector] Vertex ${model} (${location}) failed: ${msg}`);
        lastError = new Error(`Vertex ${model}: ${msg}`);
        continue;
      }

      const text = data?.candidates?.[0]?.content?.parts
        ?.map((p) => p?.text || '')
        .join('')
        .trim();
      if (!text) {
        lastError = new Error(`Vertex ${model}: empty response`);
        continue;
      }
      return { text, model };
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }

  // Fallback: OpenAI / OpenRouter vision-capable JSON chat completion if Vertex is rate-limited
  const fallbackKey = process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY;
  if (fallbackKey) {
    const isOpenRouter = !process.env.OPENAI_API_KEY && Boolean(process.env.OPENROUTER_API_KEY);
    const baseUrl = isOpenRouter ? 'https://openrouter.ai/api/v1' : 'https://api.openai.com/v1';
    const fallbackModel = isOpenRouter ? 'google/gemini-2.5-flash' : 'gpt-4o-mini';
    const contentBlocks = parts.map((p) => {
      if (p.inlineData) {
        return {
          type: 'image_url',
          image_url: { url: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}` },
        };
      }
      return { type: 'text', text: p.text || '' };
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const resp = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${fallbackKey}`,
        },
        body: JSON.stringify({
          model: fallbackModel,
          temperature: 0.45,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: contentBlocks },
          ],
        }),
      });
      const data = await resp.json().catch(() => ({}));
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (resp.ok && text) {
        return { text, model: fallbackModel };
      }
    } catch (fbErr) {
      console.warn('[MarketingDirector] Fallback provider failed:', fbErr.message);
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError || new Error('AI campaign planning failed.');
}

export default function createMarketingDirectorRouter(deps = {}) {
  const { requireAuth, getVertexToken, VERTEX_PROJECT_ID } = deps;
  const router = express.Router();
  const authGuard = typeof requireAuth === 'function' ? createUtilityAuth(requireAuth) : (_req, _res, next) => next();

  router.get('/skills', (_req, res) => {
    const available = Object.values(SKILL_MAP).map((entry) => ({
      id: entry.id,
      label: entry.label,
      defaultSlides: entry.defaultSlides,
      maxSlides: entry.maxSlides,
      loaded: Boolean(loadSkillMarkdown(entry.id)),
    }));
    res.json({ success: true, skills: available });
  });

  router.post('/plan-campaign', authGuard, async (req, res) => {
    try {
      const {
        campaignType = 'carousel',
        prompt = '',
        aspectRatio = '4:5',
        slideCount: rawSlideCount,
        templateSlides = [],
        referenceImages = [],
        logoImage = null,
        colorPaletteImage = null,
        referenceRole = 'auto',
        brandIdentity = null,
        brandColors = [],
        selectedStyle = '',
      } = req.body || {};

      const skillMeta = SKILL_MAP[campaignType];
      if (!skillMeta) {
        return res.status(400).json({
          error: `Unsupported campaign format "${campaignType}". Supported formats: ${Object.keys(SKILL_MAP).join(', ')}.`,
        });
      }

      const skillMarkdown = loadSkillMarkdown(campaignType);
      if (!skillMarkdown) {
        return res.status(500).json({ error: 'Campaign director blueprint could not be loaded.' });
      }

      const slideCount = Math.max(
        1,
        Math.min(skillMeta.maxSlides, Number(rawSlideCount) || skillMeta.defaultSlides)
      );

      const templateSlideList = Array.isArray(templateSlides) ? templateSlides.slice(0, 10) : [];
      const effectiveSlideCount = templateSlideList.length > 0
        ? Math.max(1, Math.min(skillMeta.maxSlides, templateSlideList.length))
        : slideCount;

      // Convert uploaded images & optional carousel template slides into multimodal Gemini parts
      const refList = Array.isArray(referenceImages) ? referenceImages.slice(0, 4) : [];
      const [refParts, templateSlideParts, logoPart, palettePart] = await Promise.all([
        Promise.all(refList.map((img) => imageInputToInlinePart(typeof img === 'string' ? img : img?.base64 || img?.url))),
        Promise.all(templateSlideList.map((img) => imageInputToInlinePart(typeof img === 'string' ? img : img?.imageUrl || img?.url))),
        logoImage ? imageInputToInlinePart(logoImage) : Promise.resolve(null),
        colorPaletteImage ? imageInputToInlinePart(colorPaletteImage) : Promise.resolve(null),
      ]);

      const validRefs = refParts.filter(Boolean);
      const validTemplateSlides = templateSlideParts.filter(Boolean);
      const hasLogo = Boolean(logoPart);
      const hasPaletteImg = Boolean(palettePart);

      const templateRecreationRules = validTemplateSlides.length > 0
        ? [
            '',
            `CAROUSEL TEMPLATE RECREATION MODE (${validTemplateSlides.length} TEMPLATE SLIDES ATTACHED):`,
            `- You are given ${validTemplateSlides.length} reference slides from an existing Carousel Template AND ${validRefs.length} client product photo(s).`,
            `- Produce EXACTLY ${effectiveSlideCount} slides matching Slide 1..${effectiveSlideCount} of the template.`,
            '- For each Slide i, keep the template slide\'s exact visual composition, camera framing, typography hierarchy/placement, lighting, and color mood, while REPLACING the template\'s product/subject and copy with the client\'s exact product from the uploaded product photo(s) and brief.',
            '- Never copy the template\'s old brand name, old product label, or old logo — swap in the client\'s product and brand cleanly.',
          ].join('\n')
        : '';

      const systemInstruction = [
        'You are the Senior Marketing Creative Director inside ZeroLens Studio.',
        'Follow the attached creative direction skill specification strictly and output ONLY valid JSON.',
        '',
        '=== CREATIVE DIRECTION SKILL SPECIFICATION ===',
        skillMarkdown,
        '=== END SKILL SPECIFICATION ===',
        '',
        'ADDITIONAL EXECUTION RULES FOR MULTIMODAL ASSET SCANNING & IMAGE GENERATION:',
        '1. If any images are attached (product photo, logo, color palette image, or meme/style reference), you MUST visually scan every attached image first.',
        '2. Extract exact visual details into a top-level `scanned_assets` JSON object:',
        '   `scanned_assets: { "product_summary": "...", "material_and_packaging": "...", "exact_label_text": "...", "extracted_palette": ["#HEX1", "#HEX2", "#HEX3"], "logo_detected": true/false, "reference_mode": "mode_a_text_only | mode_b_locked_assets | mode_c_meme_or_style_ref", "lighting_and_mood": "..." }`',
        `3. Produce EXACTLY ${effectiveSlideCount} ${campaignType === 'product' ? 'shots' : campaignType === 'brand_story' ? 'beats' : 'slides'} matching the requested count (${effectiveSlideCount}).`,
        `4. Target aspect ratio for every image_prompt: ${aspectRatio}.`,
        '5. Every `image_prompt` MUST be a self-contained, richly detailed, production-ready commercial image generation prompt (camera angle, lens, lighting, surface, exact locked product description from the scan, exact hex palette, typography placement / clean copy space, and negative constraints).',
        '6. When a product image or logo is attached, explicitly lock its exact shape, packaging, label text, and colors in every `image_prompt` ("exact product from reference image 1, unchanged label and proportions").',
        '7. Never invent fake discounts, fake prices, fake certifications, or fake statistics. Use user-provided facts or clearly bracketed placeholders like [OFFER] and note them in `assumptions`.',
        '8. Never mention internal model names or internal skill names in user-facing copy.',
        templateRecreationRules,
      ].filter(Boolean).join('\n');

      const brandContextLines = [];
      if (brandIdentity && typeof brandIdentity === 'object') {
        if (brandIdentity.brandName) brandContextLines.push(`Brand Name: ${brandIdentity.brandName}`);
        if (brandIdentity.tagline) brandContextLines.push(`Tagline: ${brandIdentity.tagline}`);
        if (brandIdentity.whatTheyDo) brandContextLines.push(`What Brand Does: ${brandIdentity.whatTheyDo}`);
        if (brandIdentity.tone) brandContextLines.push(`Brand Tone: ${brandIdentity.tone}`);
        if (brandIdentity.brandColor) brandContextLines.push(`Primary Brand Color: ${brandIdentity.brandColor}`);
        if (brandIdentity.website) brandContextLines.push(`Website: ${brandIdentity.website}`);
        if (brandIdentity.instagramHandle) brandContextLines.push(`Instagram Handle: ${brandIdentity.instagramHandle}`);
      }
      if (Array.isArray(brandColors) && brandColors.length > 0) {
        brandContextLines.push(`Selected Brand Colors: ${brandColors.join(', ')}`);
      }

      const briefLines = [
        `CAMPAIGN FORMAT: ${skillMeta.label} (${campaignType})`,
        `REQUESTED COUNT: ${effectiveSlideCount} ${effectiveSlideCount === 1 ? 'single high-impact visual' : 'coordinated slides/shots'}`,
        `ASPECT RATIO: ${aspectRatio}`,
        selectedStyle ? `VISUAL STYLE PREFERENCE: ${selectedStyle}` : '',
        `REFERENCE UPLOAD ROLE HINT: ${referenceRole}`,
        `ATTACHED ASSETS COUNT: ${validRefs.length} reference image(s), ${hasLogo ? '1 brand logo' : 'no logo'}, ${hasPaletteImg ? '1 color palette image' : 'no palette image'}`,
        brandContextLines.length > 0 ? `\nSAVED BRAND IDENTITY:\n${brandContextLines.join('\n')}` : '',
        `\nUSER BRIEF / PROMPT:\n${String(prompt || '').trim() || '(No text brief provided — derive the full campaign direction directly from the scanned uploaded assets and saved brand identity.)'}`,
      ].filter(Boolean);

      const userParts = [{ text: briefLines.join('\n') }];

      validTemplateSlides.forEach((part, idx) => {
        userParts.push({
          text: `[CAROUSEL TEMPLATE SLIDE ${idx + 1} of ${validTemplateSlides.length} — extract layout, typography placement, lighting, and visual structure for Slide ${idx + 1}.]`,
        });
        userParts.push(part);
      });

      validRefs.forEach((part, idx) => {
        userParts.push({
          text: `[CLIENT PRODUCT / SUBJECT IMAGE ${idx + 1} — role hint: ${referenceRole}. Scan exact product shape, packaging, label text, materials, and colors to place into every recreated slide.]`,
        });
        userParts.push(part);
      });

      if (logoPart) {
        userParts.push({
          text: '[UPLOADED BRAND LOGO — extract exact brand colors, typography mood, and lock logo integrity without distorting or redrawing it.]',
        });
        userParts.push(logoPart);
      }

      if (palettePart) {
        userParts.push({
          text: '[UPLOADED COLOR PALETTE IMAGE — extract exact dominant hex codes and lock the campaign color palette to these tones.]',
        });
        userParts.push(palettePart);
      }

      const { text } = await callVertexMultimodal(
        { getVertexToken, projectId: VERTEX_PROJECT_ID },
        systemInstruction,
        userParts
      );
      const parsed = safeJsonParse(text);
      const normalized = normalizePlan(parsed, campaignType, aspectRatio, effectiveSlideCount);

      if (!normalized.slides || normalized.slides.length === 0) {
        return res.status(502).json({
          error: 'Campaign director returned no slide prompts. Please try again with a slightly clearer brief.',
        });
      }

      return res.json({
        success: true,
        plan: normalized,
      });
    } catch (err) {
      console.error('[MarketingDirector] /plan-campaign error:', err);
      return res.status(500).json({
        error: err?.message || 'Failed to plan marketing campaign.',
      });
    }
  });

  return router;
}

