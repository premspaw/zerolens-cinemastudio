import { resolveUrl } from '../../config/apiConfig';

// Normalizes image and video preview URLs, ensuring images mistakenly stored with .mp4 or CDN MIME quirks render reliably across mobile Safari & Chrome
const getMediaPreviewUrl = (url, isImage = false) => {
  if (!url || typeof url !== 'string') return '';
  if (isImage && (url.endsWith('.mp4') || url.includes('/veo_ai_influencer_') || url.includes('mode=ai-influencer'))) {
    return `/api/proxy-image?url=${encodeURIComponent(url)}&as=image`;
  }
  return url;
};

// Probe Video Duration in seconds safely using a detached HTML5 video element
const probeVideoDuration = (dataUrlOrBlob) => {
  return new Promise((resolve) => {
    if (!dataUrlOrBlob) return resolve(5);
    try {
      const v = document.createElement('video');
      v.preload = 'metadata';
      const cleanUrl = resolveUrl ? resolveUrl(dataUrlOrBlob) : dataUrlOrBlob;
      v.onloadedmetadata = () => {
        const dur = v.duration && !isNaN(v.duration) ? Math.round(v.duration) : 5;
        resolve(Math.max(1, dur));
      };
      v.onerror = () => resolve(5);
      v.src = cleanUrl;
    } catch {
      resolve(5);
    }
  });
};

export { getMediaPreviewUrl, probeVideoDuration };
