import express from 'express';
import { createUtilityAuth } from '../utils/utilityAuth.js';

function isBlockedHost(hostname) {
  const h = String(hostname || '').toLowerCase().trim();
  if (!h) return true;
  if (h === 'localhost' || h === '0.0.0.0' || h === '::1' || h === '[::1]') return true;
  if (h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  return false;
}

function decodeHtmlEntities(str = '') {
  return String(str)
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMeta(html, attrName, attrValue) {
  const re1 = new RegExp(
    `<meta[^>]*${attrName}=["']${attrValue}["'][^>]*content=["']([^"']+)["'][^>]*>`,
    'i'
  );
  const re2 = new RegExp(
    `<meta[^>]*content=["']([^"']+)["'][^>]*${attrName}=["']${attrValue}["'][^>]*>`,
    'i'
  );
  const m = html.match(re1) || html.match(re2);
  return m ? decodeHtmlEntities(m[1]) : '';
}

function extractLinkHref(html, relPattern) {
  const re1 = new RegExp(
    `<link[^>]*rel=["'][^"']*${relPattern}[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>`,
    'i'
  );
  const re2 = new RegExp(
    `<link[^>]*href=["']([^"']+)["'][^>]*rel=["'][^"']*${relPattern}[^"']*["'][^>]*>`,
    'i'
  );
  const m = html.match(re1) || html.match(re2);
  return m ? decodeHtmlEntities(m[1]) : '';
}

function resolveAbsoluteUrl(candidate, baseUrl) {
  if (!candidate) return '';
  try {
    return new URL(candidate, baseUrl).toString();
  } catch {
    return '';
  }
}

function stripHtmlToText(html) {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  );
}

function extractBrandFromHtml(html, finalUrl) {
  const parsedUrl = new URL(finalUrl);
  const domainRoot = parsedUrl.hostname.replace(/^www\./i, '');
  const domainLabel = domainRoot.split('.')[0] || '';
  const fallbackName = domainLabel
    ? domainLabel.charAt(0).toUpperCase() + domainLabel.slice(1)
    : '';

  const ogSiteName = extractMeta(html, 'property', 'og:site_name');
  const ogTitle = extractMeta(html, 'property', 'og:title');
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]) : '';
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const rawH1 = h1Match ? stripHtmlToText(h1Match[1]).slice(0, 140) : '';

  const ogDesc = extractMeta(html, 'property', 'og:description');
  const metaDesc = extractMeta(html, 'name', 'description');
  const themeColor = extractMeta(html, 'name', 'theme-color');

  // Brand name priority: og:site_name -> first segment of <title> -> domain name
  let brandName = ogSiteName;
  if (!brandName && rawTitle) {
    const seg = rawTitle.split(/\s+[|\-–—:]\s+/)[0]?.trim();
    if (seg && seg.length <= 42) brandName = seg;
  }
  if (!brandName) brandName = fallbackName;

  // Tagline priority: h1 (if concise) -> second segment of <title> -> og:title
  let tagline = '';
  if (rawH1 && rawH1.length >= 6 && rawH1.length <= 95 && rawH1.toLowerCase() !== brandName.toLowerCase()) {
    tagline = rawH1;
  } else if (rawTitle) {
    const parts = rawTitle.split(/\s+[|\-–—:]\s+/).map((p) => p.trim()).filter(Boolean);
    if (parts.length > 1) tagline = parts.slice(1).join(' — ').slice(0, 100);
  }
  if (!tagline && ogTitle && ogTitle.toLowerCase() !== brandName.toLowerCase()) {
    tagline = ogTitle.slice(0, 100);
  }

  // What they do: og:description -> meta description -> visible hero text snippet
  let whatTheyDo = ogDesc || metaDesc || '';
  if (!whatTheyDo) {
    const bodyText = stripHtmlToText(html).slice(0, 320);
    whatTheyDo = bodyText.slice(0, 220).trim();
  }

  // Logo URL priority: apple-touch-icon -> icon -> og:image
  const appleIcon = extractLinkHref(html, 'apple-touch-icon');
  const relIcon = extractLinkHref(html, 'icon');
  const ogImage = extractMeta(html, 'property', 'og:image');
  const logoUrl =
    resolveAbsoluteUrl(appleIcon, finalUrl) ||
    resolveAbsoluteUrl(relIcon, finalUrl) ||
    resolveAbsoluteUrl(ogImage, finalUrl) ||
    '';

  // Brand hex color
  let brandColor = '';
  if (/^#([0-9A-Fa-f]{6})$/.test(themeColor.trim())) {
    brandColor = themeColor.trim().toUpperCase();
  } else if (/^#([0-9A-Fa-f]{3})$/.test(themeColor.trim())) {
    const c = themeColor.trim().slice(1);
    brandColor = `#${c[0]}${c[0]}${c[1]}${c[1]}${c[2]}${c[2]}`.toUpperCase();
  }

  // Instagram handle if linked on page
  let instagramHandle = '';
  const igMatch = html.match(/https?:\/\/(?:www\.)?instagram\.com\/([a-zA-Z0-9._]{2,30})\/?/i);
  if (igMatch) {
    const handle = igMatch[1].toLowerCase();
    if (!['p', 'reel', 'reels', 'explore', 'stories', 'accounts', 'share'].includes(handle)) {
      instagramHandle = `@${igMatch[1]}`;
    }
  }

  const visibleExcerpt = stripHtmlToText(html).slice(0, 2000);

  return {
    brandName,
    tagline,
    whatTheyDo,
    logoUrl,
    brandColor,
    instagramHandle,
    website: parsedUrl.origin,
    visibleExcerpt,
  };
}

export default function createBrandRouter(deps = {}) {
  const { requireAuth, getVertexToken, VERTEX_PROJECT_ID } = deps;
  const router = express.Router();
  const authGuard = typeof requireAuth === 'function' ? createUtilityAuth(requireAuth) : (_req, _res, next) => next();

  router.post('/extract', authGuard, async (req, res) => {
    try {
      let rawUrl = String(req.body?.url || '').trim();
      if (!rawUrl) {
        return res.status(400).json({ error: 'Please enter a website URL.' });
      }
      if (!/^https?:\/\//i.test(rawUrl)) {
        rawUrl = `https://${rawUrl}`;
      }

      let parsed;
      try {
        parsed = new URL(rawUrl);
      } catch {
        return res.status(400).json({ error: 'Invalid website URL format.' });
      }

      if (!['http:', 'https:'].includes(parsed.protocol) || isBlockedHost(parsed.hostname)) {
        return res.status(400).json({ error: 'Please provide a valid public website URL.' });
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);

      let html = '';
      let finalUrl = parsed.toString();
      try {
        const response = await fetch(finalUrl, {
          method: 'GET',
          redirect: 'follow',
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
          },
        });
        if (!response.ok) {
          return res.status(422).json({
            error: `Website returned HTTP ${response.status}. Try another URL or fill details manually.`,
          });
        }
        finalUrl = response.url || finalUrl;
        const text = await response.text();
        html = text.slice(0, 250000);
      } finally {
        clearTimeout(timeout);
      }

      const extracted = extractBrandFromHtml(html, finalUrl);

      // Optional fast Vertex AI Gemini Flash refinement for crisp "whatTheyDo", "tagline", and "tone"
      let refined = {};
      if (typeof getVertexToken === 'function' && extracted.visibleExcerpt.length > 40) {
        try {
          const token = await getVertexToken();
          if (token) {
            const aiController = new AbortController();
            const aiTimer = setTimeout(() => aiController.abort(), 5000);
            try {
              const prompt = [
                'Extract concise brand identity JSON from this website text.',
                'Return ONLY valid JSON with keys: brandName, tagline, whatTheyDo, tone.',
                'Rules:',
                '- brandName: short official brand name.',
                '- tagline: crisp 4-10 word tagline.',
                '- whatTheyDo: clear 1-2 sentence description of what this company/brand does and who it serves.',
                '- tone: pick one of ["Bold & Cinematic", "Minimal & Luxury", "Warm & Authentic", "Playful & Viral", "Editorial & Sharp"].',
                `URL: ${extracted.website}`,
                `Meta Brand: ${extracted.brandName}`,
                `Meta Description: ${extracted.whatTheyDo}`,
                `Page Excerpt: ${extracted.visibleExcerpt.slice(0, 1400)}`,
              ].join('\n');

              const projectId = VERTEX_PROJECT_ID || process.env.GOOGLE_PROJECT_ID || 'new-zerolens-api';
              const aiRes = await fetch(
                `https://us-central1-aiplatform.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/locations/us-central1/publishers/google/models/gemini-2.5-flash:generateContent`,
                {
                  method: 'POST',
                  signal: aiController.signal,
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                  },
                  body: JSON.stringify({
                    contents: [{ role: 'user', parts: [{ text: prompt }] }],
                    generationConfig: {
                      temperature: 0.2,
                      responseMimeType: 'application/json',
                    },
                  }),
                }
              );
              if (aiRes.ok) {
                const aiJson = await aiRes.json();
                const rawText = aiJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                const parsedAi = JSON.parse(rawText);
                if (parsedAi && typeof parsedAi === 'object') {
                  refined = parsedAi;
                }
              }
            } finally {
              clearTimeout(aiTimer);
            }
          }
        } catch {
          // Graceful fallback to deterministic HTML metadata extraction
        }
      }

      return res.json({
        success: true,
        brand: {
          brandName: String(refined.brandName || extracted.brandName || '').trim(),
          tagline: String(refined.tagline || extracted.tagline || '').trim(),
          whatTheyDo: String(refined.whatTheyDo || extracted.whatTheyDo || '').trim(),
          tone: String(refined.tone || '').trim(),
          logoUrl: extracted.logoUrl,
          brandColor: extracted.brandColor,
          instagramHandle: extracted.instagramHandle,
          website: extracted.website,
        },
      });
    } catch (err) {
      const msg =
        err?.name === 'AbortError'
          ? 'Website took too long to respond. Please check the URL and try again.'
          : err?.message || 'Could not extract brand data from this website.';
      return res.status(500).json({ error: msg });
    }
  });

  return router;
}

