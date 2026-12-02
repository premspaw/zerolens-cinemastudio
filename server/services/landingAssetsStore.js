import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { LANDING_ASSETS as LOCAL_FALLBACK_ASSETS } from '../../src/config/landingAssets.js';

const execFileAsync = promisify(execFile);

let cachedLandingAssets = null;
let cachedAtMs = 0;
const CACHE_TTL_MS = 30_000;

export function invalidateLandingAssetsCache() {
  cachedLandingAssets = null;
  cachedAtMs = 0;
}

export function setLandingAssetsCache(assets) {
  if (assets && typeof assets === 'object') {
    cachedLandingAssets = assets;
    cachedAtMs = Date.now();
  }
}

export async function loadActiveLandingAssets({ supabase, storageService } = {}) {
  const now = Date.now();
  if (cachedLandingAssets && now - cachedAtMs < CACHE_TTL_MS) {
    return cachedLandingAssets;
  }

  let resolved = null;

  // Priority 1: Live Supabase app_settings ('landing_assets') so mobile/admin edits go live immediately
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('app_settings')
        .select('setting_value')
        .eq('setting_key', 'landing_assets')
        .single();
      if (!error && data?.setting_value && typeof data.setting_value === 'object') {
        resolved = { ...LOCAL_FALLBACK_ASSETS, ...data.setting_value };
      }
    } catch {
      // Fall through to R2 / local fallback
    }
  }

  // Priority 2: Cloudflare R2 manifest backup ('landing/config.json')
  if (!resolved && storageService?.readFromR2) {
    try {
      const raw = await storageService.readFromR2('landing/config.json');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          resolved = { ...LOCAL_FALLBACK_ASSETS, ...parsed };
        }
      }
    } catch {
      // Fall through to local fallback
    }
  }

  // Priority 3: Local ES module fallback (src/config/landingAssets.js)
  if (!resolved) {
    try {
      const filePath = path.join(process.cwd(), 'src', 'config', 'landingAssets.js');
      if (fs.existsSync(filePath)) {
        const rawFile = fs.readFileSync(filePath, 'utf8');
        const jsonMatch = rawFile.match(/export\s+const\s+LANDING_ASSETS\s*=\s*(\{[\s\S]*\})\s*;?/);
        if (jsonMatch?.[1]) {
          resolved = { ...LOCAL_FALLBACK_ASSETS, ...JSON.parse(jsonMatch[1]) };
        }
      }
    } catch {
      // Ignore parse error and use imported constant
    }
  }

  const finalAssets = resolved || LOCAL_FALLBACK_ASSETS;
  setLandingAssetsCache(finalAssets);
  return finalAssets;
}

export function slugifySeoAssetName(value, fallback = 'zerolens-ai-video') {
  const clean = String(value || '')
    .toLowerCase()
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return clean || fallback;
}

function isPrivateOrLoopbackHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  if (!h || h === 'localhost' || h === '127.0.0.1' || h === '::1' || h.endsWith('.local')) return true;
  if (/^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return true;
  return false;
}

function decodeHtmlAttr(str = '') {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function extractMetaTag(html, prop) {
  const escaped = prop.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m =
    html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, 'i')) ||
    html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`, 'i'));
  return m?.[1] ? decodeHtmlAttr(m[1]) : '';
}

/**
 * Fetches a video or image from an external URL (Instagram Reel, TikTok, YouTube Shorts, or direct MP4/WebM/JPG URL)
 * so it can be re-hosted cleanly on ZeroLens R2 CDN with SEO-friendly filenames and posters.
 */
export async function downloadShowcaseMediaFromLink(rawUrl, maxBytes = 85 * 1024 * 1024) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw Object.assign(new Error('Enter a valid https:// video, image, or Instagram Reel link.'), { status: 400 });
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || isPrivateOrLoopbackHost(parsed.hostname)) {
    throw Object.assign(new Error('Invalid or unsupported link host.'), { status: 400 });
  }

  let discoveredTitle = '';
  let discoveredDescription = '';
  let discoveredPosterUrl = '';

  // 1. Direct media or OpenGraph HTML scrape
  try {
    const resp = await fetch(parsed.toString(), {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
        Accept: 'video/*,image/*,text/html,*/*',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(20000),
    });

    const ct = (resp.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();

    if (resp.ok && (ct.startsWith('video/') || ct.startsWith('image/'))) {
      const ab = await resp.arrayBuffer();
      const buffer = Buffer.from(ab);
      if (buffer.length === 0) throw new Error('Downloaded media is empty.');
      if (buffer.length > maxBytes) throw Object.assign(new Error('Media exceeds 85MB limit.'), { status: 413 });
      const urlName = path.basename(parsed.pathname).replace(/\.[^.]+$/, '');
      return {
        buffer,
        mimeType: ct,
        mediaType: ct.startsWith('image/') ? 'image' : 'video',
        title: urlName && urlName !== 'reel' ? urlName.replace(/[-_]+/g, ' ') : '',
        description: '',
        posterBuffer: null,
        posterMime: null,
      };
    }

    if (resp.ok && ct.includes('text/html')) {
      const html = await resp.text();
      discoveredTitle = extractMetaTag(html, 'og:title') || extractMetaTag(html, 'twitter:title');
      discoveredDescription = extractMetaTag(html, 'og:description') || extractMetaTag(html, 'description');
      discoveredPosterUrl = extractMetaTag(html, 'og:image') || extractMetaTag(html, 'twitter:image');

      const ogVideo =
        extractMetaTag(html, 'og:video:secure_url') ||
        extractMetaTag(html, 'og:video') ||
        extractMetaTag(html, 'twitter:player:stream');

      if (ogVideo) {
        const videoUrlObj = new URL(ogVideo, parsed.toString());
        if (!isPrivateOrLoopbackHost(videoUrlObj.hostname)) {
          const vidRes = await fetch(videoUrlObj.toString(), {
            redirect: 'follow',
            signal: AbortSignal.timeout(25000),
          });
          const vidType = (vidRes.headers.get('content-type') || 'video/mp4').toLowerCase().split(';')[0].trim();
          if (vidRes.ok && (vidType.startsWith('video/') || vidType === 'application/octet-stream')) {
            const buf = Buffer.from(await vidRes.arrayBuffer());
            if (buf.length > 0 && buf.length <= maxBytes) {
              const poster = await tryFetchPosterBuffer(discoveredPosterUrl);
              return {
                buffer: buf,
                mimeType: vidType.startsWith('video/') ? vidType : 'video/mp4',
                mediaType: 'video',
                title: cleanSocialTitle(discoveredTitle),
                description: cleanSocialDescription(discoveredDescription),
                ...poster,
              };
            }
          }
        }
      }
    }
  } catch (err) {
    if (err?.status === 413) throw err;
  }

  // 2. Fallback to yt-dlp for Instagram Reels / Shorts / TikTok when available on host/container
  const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const tmpFile = path.join(os.tmpdir(), `zl_admin_reel_${stamp}.mp4`);
  try {
    await execFileAsync(
      'yt-dlp',
      [
        '--no-playlist',
        '-f',
        'mp4/bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
        '--max-filesize',
        '80M',
        '-o',
        tmpFile,
        parsed.toString(),
      ],
      { timeout: 40000 }
    );
    if (fs.existsSync(tmpFile)) {
      const buf = fs.readFileSync(tmpFile);
      fs.rmSync(tmpFile, { force: true });
      if (buf.length > 0 && buf.length <= maxBytes) {
        const poster = await tryFetchPosterBuffer(discoveredPosterUrl);
        return {
          buffer: buf,
          mimeType: 'video/mp4',
          mediaType: 'video',
          title: cleanSocialTitle(discoveredTitle),
          description: cleanSocialDescription(discoveredDescription),
          ...poster,
        };
      }
    }
  } catch {
    try {
      fs.rmSync(tmpFile, { force: true });
    } catch {
      // ignore
    }
  }

  throw Object.assign(
    new Error(
      'Instagram/social link blocked direct download (private or login-gated). Download or screen-save the Reel to your phone gallery and tap Upload From Phone.'
    ),
    { status: 422 }
  );
}

async function tryFetchPosterBuffer(posterUrl) {
  if (!posterUrl) return { posterBuffer: null, posterMime: null };
  try {
    const u = new URL(posterUrl);
    if (isPrivateOrLoopbackHost(u.hostname)) return { posterBuffer: null, posterMime: null };
    const r = await fetch(u.toString(), { redirect: 'follow', signal: AbortSignal.timeout(10000) });
    const ct = (r.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
    if (!r.ok || !ct.startsWith('image/')) return { posterBuffer: null, posterMime: null };
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length === 0 || buf.length > 8 * 1024 * 1024) return { posterBuffer: null, posterMime: null };
    return { posterBuffer: buf, posterMime: ct };
  } catch {
    return { posterBuffer: null, posterMime: null };
  }
}

function cleanSocialTitle(raw = '') {
  return String(raw || '')
    .replace(/\s*on Instagram:.*$/i, '')
    .replace(/\s*\|\s*Instagram.*$/i, '')
    .replace(/#\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 70);
}

function cleanSocialDescription(raw = '') {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
}

