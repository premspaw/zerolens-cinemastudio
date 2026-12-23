/**
 * API Configuration
 * Centralizes the backend URL for production and development.
 */

// Determine if we're in a development environment
const isDev = typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.DEV;

// Safe environment variable retrieval (handles runtime injection via window.__ENV__)
const getEnv = (key) => {
    // 1. Check runtime injected environment (for Railway/Docker deployments)
    if (typeof window !== 'undefined' && window.__ENV__ && window.__ENV__[key]) {
        return window.__ENV__[key];
    }
    // 2. Check Vite build-time environment
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
        return import.meta.env[key];
    }
    // 3. Check Node.js process environment (for SSR/Backend context)
    try {
        if (typeof globalThis !== 'undefined' && globalThis.process && globalThis.process.env) {
            return globalThis.process.env[key];
        }
    } catch (_err) {
        // Ignore environment access errors in restricted browser contexts
        return undefined;
    }
    return undefined;
};

const VITE_API_URL = getEnv('VITE_API_URL') || (isDev ? 'http://127.0.0.1:3002' : '');
const VITE_WS_URL = getEnv('VITE_WS_URL') || (isDev ? 'ws://127.0.0.1:3002' : '');

// Ensure base URL doesn't have a trailing slash
export const API_BASE_URL = VITE_API_URL ? (VITE_API_URL.endsWith('/') ? VITE_API_URL.slice(0, -1) : VITE_API_URL) : '';

// Alias for API_BASE
export const API_BASE = API_BASE_URL;

/**
 * Helper to ensure URLs don't have double slashes
 * @param {string} endpoint - The API endpoint path
 * @returns {string} - The full API URL
 */
export const getApiUrl = (endpoint = '') => {
    if (!endpoint) return API_BASE_URL;
    const path = String(endpoint).startsWith('/') ? endpoint : `/${endpoint}`;

    if (typeof window !== 'undefined') {
        const host = window.location.hostname;
        // Local dev: use relative path so Vite's dev proxy forwards /api cleanly
        if (host === 'localhost' || host === '127.0.0.1') {
            return path;
        }
        // Google Cloud Run & Railway single-container deployments serve frontend + /api on the same origin.
        // Always use same-origin relative /api paths so Cloud Run works before a custom domain is mapped.
        if (host.endsWith('.run.app') || host.endsWith('.railway.app') || host.endsWith('.up.railway.app')) {
            return path;
        }
        // www.zerolens.in has a Cloudflare 301 redirect to zerolens.in, which turns
        // browser POST requests into GET (causing 404/400 on POST /api/* endpoints).
        if (host.toLowerCase() === 'www.zerolens.in') {
            return `https://zerolens.in${path}`;
        }
        // Production same-site (e.g. zerolens.in <-> www.zerolens.in):
        // Avoid cross-origin preflight failures when frontend & backend share the same domain
        if (API_BASE_URL) {
            try {
                const apiHost = new URL(API_BASE_URL).hostname;
                const rootHost = host.replace(/^www\./i, '');
                const rootApiHost = apiHost.replace(/^www\./i, '');
                if (rootHost && rootHost === rootApiHost) {
                    return path;
                }
            } catch (_) {
                // Ignore malformed URL
            }
        }
    }

    return `${API_BASE_URL}${path}`;
};

/**
 * Helper to get the WebSocket URL
 * @returns {string} - The full WebSocket URL
 */
export const getWsUrl = () => {
    if (VITE_WS_URL) return VITE_WS_URL;
    if (!API_BASE_URL) {
        // If relative URL, build WS from current window location
        if (typeof window !== 'undefined') {
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            return `${protocol}//${window.location.host}`;
        }
        return '';
    }
    const base = API_BASE_URL.replace('http://', 'ws://').replace('https://', 'wss://');
    return base;
};

/**
 * Resolves a URL to its correct form (handles base64, remote, and relative paths)
 * @param {string} url - The URL or base64 string
 * @returns {string} - The resolved URL
 */
export const resolveUrl = (url, options = {}) => {
    if (!url) return '';
    if (typeof url !== 'string') return url;
    
    // Remap legacy R2 dev domain to the public custom CDN domain
    const normalizedUrl = url.replace(/pub-05a4fe33e706492e8d437c36f9a8aa94\.r2\.dev/g, 'cdn.zerolens.in');

    // 1. Identify video for proxying
    const isVideo = normalizedUrl.toLowerCase().split('?')[0].endsWith('.mp4') || 
                    normalizedUrl.toLowerCase().split('?')[0].endsWith('.webm') ||
                    normalizedUrl.toLowerCase().split('?')[0].endsWith('.mov');

    // Public CDN assets (cdn.zerolens.in / *.r2.dev) support direct public streaming & Range requests.
    // Only proxy public CDN URLs when explicitly requested (options.cors/proxy) or on localhost dev.
    const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    const isCdn = normalizedUrl.includes('cdn.zerolens.in') || normalizedUrl.includes('.r2.dev') || normalizedUrl.includes('r2.cloudflarestorage.com');

    if (
        (options?.cors || options?.proxy || (isLocal && isCdn) || (isVideo && !isCdn)) &&
        normalizedUrl.startsWith('http') &&
        !normalizedUrl.includes('/api/proxy-image')
    ) {
        return getApiUrl(`/api/proxy-image?url=${encodeURIComponent(normalizedUrl)}&cors=1`);
    }

    if (normalizedUrl !== url) {
        return normalizedUrl;
    }

    // 2. Already fully qualified or data/blob
    if (url.startsWith('http') || url.startsWith('data:') || url.startsWith('blob:'))
        return url;
        
    // 3. Detect and prefix raw base64 image strings
    // Patterns: 
    // - /9j/ -> JPEG
    // - iVBORw0KGgo -> PNG
    // - R0lGOD -> GIF
    // - UklGR -> WebP
    const isLikelyBase64 = 
        url.startsWith('/9j/') || 
        url.startsWith('9j/') ||
        url.startsWith('iVBORw0KGgo') ||
        url.startsWith('R0lGOD') || 
        url.startsWith('UklGR') ||
        (url.length > 2000 && !url.includes(' ') && !url.includes('-'));

    if (isLikelyBase64) {
        if (url.startsWith('/9j/') || url.startsWith('9j/')) {
            const cleanUrl = url.startsWith('/') ? url : '/' + url;
            return `data:image/jpeg;base64,${cleanUrl}`;
        }
        if (url.startsWith('iVBORw0KGgo')) return `data:image/png;base64,${url}`;
        if (url.startsWith('R0lGOD')) return `data:image/gif;base64,${url}`;
        if (url.startsWith('UklGR')) return `data:image/webp;base64,${url}`;
        
        // Generic fallback for long strings
        return `data:image/jpeg;base64,${url}`;
    }
    
    // 4. Relative paths
    const path = url.startsWith('/') ? url : '/' + url;
    return `${API_BASE_URL}${path}`;
};

/**
 * Resolves a lightweight, cache-stable thumbnail URL for gallery grids & instant lightbox previews.
 * Preserves Cloudflare caching on cdn.zerolens.in (never adds random cache-busters) and
 * skips data:/blob:/SVG/video URLs.
 */
export const resolveThumbnailUrl = (url, { width = 480, quality = 76 } = {}) => {
    const resolved = resolveUrl(url);
    if (!resolved || typeof resolved !== 'string') return resolved;
    if (resolved.startsWith('data:') || resolved.startsWith('blob:') || !resolved.startsWith('http')) {
        return resolved;
    }
    const cleanPath = resolved.toLowerCase().split('?')[0];
    if (/\.(mp4|webm|mov|m4v|svg)(\?|$)/i.test(cleanPath)) {
        return resolved;
    }
    if (resolved.includes('/api/proxy-image')) {
        if (/[?&]w=\d+/i.test(resolved)) return resolved;
        const sep = resolved.includes('?') ? '&' : '?';
        return `${resolved}${sep}w=${width}&q=${quality}&as=image`;
    }
    return getApiUrl(`/api/proxy-image?url=${encodeURIComponent(resolved)}&w=${width}&q=${quality}&as=image`);
};
