// ─────────────────────────────────────────────────────────────────────────────
// SHARED IMAGE ENGINE — Nano Banana scene image generation.
// Vertex AI first, then Google AI Studio key, then Meta muse-image fallback.
// Used by Image Storyteller 1 & 2 (v2 pins Nano Banana 2 Lite via imageModel).
// ─────────────────────────────────────────────────────────────────────────────
import fs from 'fs';
import path from 'path';
import { GoogleAuth } from 'google-auth-library';
import { parseDataUri } from './llmParsers.js';
import { buildTokenUsage, estimateTokensFromText } from './tokenUsage.js';

export { parseDataUri };

let _cachedFallbackVertexToken = '';
let _cachedFallbackVertexExp = 0;

async function resolveVertexTokenForImage(deps = {}) {
  if (typeof deps?.getVertexToken === 'function') {
    const t = await deps.getVertexToken();
    if (t) return t;
  }
  if (_cachedFallbackVertexToken && Date.now() < _cachedFallbackVertexExp) {
    return _cachedFallbackVertexToken;
  }
  const rawJson = (
    process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS_J ||
    process.env.NEW_GOOGLE_APPLICATION_CREDENTIALS_JSON ||
    ''
  ).trim();
  const keyFilePath = [
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
    path.join(process.cwd(), 'zerolensai-sa.json'),
    path.join(process.cwd(), 'new-zerolens-api.json'),
  ].filter(Boolean).find((p) => fs.existsSync(p)) || path.join(process.cwd(), 'zerolensai-sa.json');
  let authOpts = null;
  if (rawJson) {
    try {
      let clean = rawJson.replace(/^['"]|['"]$/g, '').trim();
      if (!clean.startsWith('{') && clean.length > 50) {
        const decoded = Buffer.from(clean, 'base64').toString('utf8').trim();
        if (decoded.startsWith('{')) clean = decoded;
      }
      const creds = JSON.parse(clean);
      if (creds.private_key) creds.private_key = creds.private_key.replace(/\\n/g, '\n');
      authOpts = { credentials: creds, scopes: ['https://www.googleapis.com/auth/cloud-platform'] };
    } catch (_) {}
  } else if (fs.existsSync(keyFilePath)) {
    authOpts = { keyFilename: keyFilePath, scopes: ['https://www.googleapis.com/auth/cloud-platform'] };
  }
  if (!authOpts) return '';
  const auth = new GoogleAuth(authOpts);
  const client = await auth.getClient();
  const tokRes = await client.getAccessToken();
  const tok = tokRes?.token || tokRes || '';
  if (tok) {
    _cachedFallbackVertexToken = tok;
    _cachedFallbackVertexExp = Date.now() + 45 * 60 * 1000;
  }
  return tok;
}

export async function generateSceneImageNanoBanana({
  deps = {},
  prompt = '',
  runId = 'story-run',
  assetId = `scene_${Date.now()}`,
  referenceImageDataUri = null,
  aspectRatio = '9:16',
  // Image Storyteller 2 pins Nano Banana 2 Lite for now; pass a different
  // model id here later to swap engines without touching the pipeline.
  imageModel = '',
}) {
  const runAssetsDir = path.join(process.cwd(), 'workspace', 'audio-stories', runId, 'assets');
  if (!fs.existsSync(runAssetsDir)) {
    fs.mkdirSync(runAssetsDir, { recursive: true });
  }
  const publicAssetsDir = path.join(process.cwd(), 'public', 'assets', runId);
  if (!fs.existsSync(publicAssetsDir)) {
    fs.mkdirSync(publicAssetsDir, { recursive: true });
  }

  const resolvedAspectRatio =
    aspectRatio === '16:9' ? '16:9' : aspectRatio === '1:1' ? '1:1' : '9:16';
  const composition =
    resolvedAspectRatio === '16:9'
      ? '16:9 widescreen horizontal cinematic composition (1920x1080)'
      : resolvedAspectRatio === '1:1'
      ? '1:1 square full-bleed comic storybook composition (1024x1024)'
      : '9:16 vertical portrait full-bleed mobile reel composition (1080x1920)';

  const enhancedPrompt = referenceImageDataUri
    ? `Maintain exact visual character consistency, facial features, hairstyle, outfit, color palette, and illustration style with the attached reference image. Generate a ${composition}: ${prompt}. Masterpiece illustration, cinematic lighting, rich environment depth, strictly NO text, NO captions, NO watermarks, NO speech bubbles.`
    : `Generate a ${composition}: ${prompt}. Masterpiece illustration, consistent character proportions, cinematic lighting, rich atmospheric depth, strictly NO text, NO captions, NO watermarks, NO speech bubbles.`;

  // Verified live Vertex AI publisher models (ordered fastest -> highest fidelity; dead -preview 404 IDs removed)
  const defaultNbModels = [
    'gemini-3.1-flash-lite-image',
    'gemini-2.5-flash-image',
    'gemini-3.1-flash-image',
  ];
  const nbModels = imageModel
    ? [imageModel, ...defaultNbModels.filter((m) => m !== imageModel)]
    : defaultNbModels;

  const googleKey =
    (typeof deps.resolveGoogleApiKey === 'function' ? deps.resolveGoogleApiKey() : '') ||
    process.env.ADMIN_GOOGLE_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GEMINI_API_KEY ||
    '';

  const buildGeminiImagePayload = (includeRef) => {
    const parts = [];
    if (includeRef && referenceImageDataUri) {
      const parsed = parseDataUri(referenceImageDataUri);
      if (parsed?.data && parsed?.mimeType) {
        parts.push({
          inlineData: {
            mimeType: parsed.mimeType,
            data: parsed.data,
          },
        });
      }
    }
    parts.push({ text: enhancedPrompt });
    return {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseModalities: ['IMAGE', 'TEXT'],
        imageConfig: {
          aspectRatio: resolvedAspectRatio,
        },
      },
    };
  };

  const extractBase64FromGeminiResponse = (data) => {
    const candidates = data?.candidates || [];
    for (const cand of candidates) {
      const parts = cand?.content?.parts || [];
      for (const p of parts) {
        if (p?.inlineData?.data) {
          return {
            base64: p.inlineData.data,
            mimeType: p.inlineData.mimeType || 'image/png',
          };
        }
      }
    }
    return null;
  };

  let generatedBase64 = null;
  let modelUsed = 'nano-banana-2';
  let imageUsageMetadata = null;

  // 1. Try Vertex AI Nano Banana models first (self-resolves token even if caller omitted deps.getVertexToken)
  try {
    const token = await resolveVertexTokenForImage(deps);
    if (token) {
      const projectId = deps.VERTEX_PROJECT_ID || process.env.GOOGLE_PROJECT_ID || 'new-zerolens-api';

      for (const modelId of nbModels) {
        for (const useRef of referenceImageDataUri ? [true, false] : [false]) {
          try {
            const url = `https://aiplatform.googleapis.com/v1beta1/projects/${projectId}/locations/global/publishers/google/models/${modelId}:generateContent`;
            const res = await fetch(url, {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(buildGeminiImagePayload(useRef)),
              signal: AbortSignal.timeout(45000),
            });
            if (!res.ok) {
              const errSnippet = await res.text().catch(() => '');
              console.warn(`[NanoBanana Vertex ${modelId}] HTTP ${res.status} (ref=${useRef}): ${errSnippet.slice(0, 160)}`);
              if (res.status === 429 || res.status === 503) {
                await new Promise((r) => setTimeout(r, 1200));
              }
              continue;
            }
            const data = await res.json();
            const extracted = extractBase64FromGeminiResponse(data);
            if (extracted?.base64) {
              generatedBase64 = extracted.base64;
              imageUsageMetadata = data?.usageMetadata || null;
              const isLite = modelId.includes('lite');
              modelUsed = `${modelId} (${isLite ? 'nano-banana-2-lite' : 'nano-banana-2'})`;
              break;
            }
            console.warn(`[NanoBanana Vertex ${modelId}] HTTP 200 but no inlineData image (finishReason=${data?.candidates?.[0]?.finishReason || 'unknown'})`);
          } catch (err) {
            console.warn(`[NanoBanana2 Vertex ${modelId}] attempt failed:`, err?.message);
          }
        }
        if (generatedBase64) break;
      }
    }
  } catch (e) {
    console.warn('[NanoBanana2 Vertex token] error:', e?.message);
  }

  // 2. Try Google AI Studio API Key with Nano Banana 2 models
  if (!generatedBase64 && googleKey) {
    for (const modelId of nbModels) {
      for (const useRef of referenceImageDataUri ? [true, false] : [false]) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${googleKey}`;
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(buildGeminiImagePayload(useRef)),
            signal: AbortSignal.timeout(90000),
          });
          if (!res.ok) continue;
          const data = await res.json();
          const extracted = extractBase64FromGeminiResponse(data);
          if (extracted?.base64) {
            generatedBase64 = extracted.base64;
            const isLite = modelId.includes('lite');
            modelUsed = `${modelId} (${isLite ? 'nano-banana-2-lite' : 'nano-banana-2'})`;
            break;
          }
        } catch (err) {
          console.warn(`[NanoBanana2 API ${modelId}] attempt failed:`, err?.message);
        }
      }
      if (generatedBase64) break;
    }
  }

  if (!generatedBase64) {
    throw new Error(`Failed to generate scene image for ${assetId} with Gemini Nano Banana 2 image models.`);
  }

  const imageBuffer = Buffer.from(generatedBase64, 'base64');
  const fileName = `${assetId}.png`;
  const filePath = path.join(runAssetsDir, fileName);
  const publicPath = path.join(publicAssetsDir, fileName);

  fs.writeFileSync(filePath, imageBuffer);
  fs.writeFileSync(publicPath, imageBuffer);

  // Serve via /api/audio-story/media/:runId?type=image&file=... so both Vite dev & Express prod work 100%
  const mediaApiUrl = `/api/audio-story/media/${encodeURIComponent(runId)}?type=image&file=${encodeURIComponent(fileName)}`;

  console.log(`[ImageStory] Generated ${fileName} using ${modelUsed} (${imageBuffer.length} bytes)`);

  const imageTokenUsage = imageUsageMetadata
    ? buildTokenUsage({ userPrompt: enhancedPrompt, outputText: '', usage: imageUsageMetadata })
    : (() => {
        const promptTokens = estimateTokensFromText(enhancedPrompt);
        const completionTokens = 1290; // Standard 1024x1024 Gemini image output token count
        return {
          promptTokens,
          completionTokens,
          totalTokens: promptTokens + completionTokens,
          estimated: true,
        };
      })();

  return {
    assetId,
    prompt,
    filePath,
    publicUrl: mediaApiUrl,
    fileSizeBytes: imageBuffer.length,
    base64DataUri: `data:image/png;base64,${generatedBase64}`,
    modelUsed,
    usage: imageTokenUsage,
  };
}
