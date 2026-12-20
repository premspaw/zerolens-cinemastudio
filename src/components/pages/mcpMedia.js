import { EDIT_SHORTCUTS, editRequest } from '../../config/editShortcuts.js';

// /api/upload-asset accepts 32 MiB JSON. Leave space for base64 and the request envelope.
export const MCP_UPLOAD_MB = 20;
export function getMcpServerUrl(location) {
  const origin = location.protocol === 'https:' && !['localhost', '127.0.0.1', 'www.zerolens.in'].includes(location.hostname)
    ? location.origin
    : 'https://zerolens.in';
  return origin + '/api/mcp';
}
export const MEDIA_FORMATS = {
  image: { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' },
  video: { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' },
  audio: { mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4' },
};

const KIND_MAX_MB = { image: 25, video: 200, audio: 50 };

export async function uploadMcpMedia(kind, file, endpoint, signal) {
  const ext = file.name.split('.').pop().toLowerCase();
  const formats = MEDIA_FORMATS[kind];
  if (!Object.hasOwn(formats, ext) || (file.type && !file.type.startsWith(kind + '/'))) {
    throw new Error('Choose a ' + Object.keys(formats).join(', ').toUpperCase() + ' file.');
  }
  const contentType = formats[ext];
  const canPresign = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'audio/wav', 'audio/mpeg'].includes(contentType);
  const maxMb = canPresign ? (KIND_MAX_MB[kind] || MCP_UPLOAD_MB) : MCP_UPLOAD_MB;
  if (!file.size || file.size > maxMb * 1024 * 1024) {
    throw new Error('Choose a nonempty file up to ' + maxMb + ' MB. Trim or compress larger files first.');
  }

  // Prefer direct presigned R2 PUT via /api/mcp/upload-url (same path as Claude/Muse MCP tool)
  if (canPresign) {
    try {
      const presignEndpoint = String(endpoint || '').replace(/\/api\/upload-asset\/?$/i, '/api/mcp/upload-url');
      if (presignEndpoint.includes('/api/mcp/upload-url')) {
        const metaRes = await fetch(presignEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            filename: file.name,
            content_type: contentType,
            size_bytes: file.size,
          }),
        });
        if ([401, 403].includes(metaRes.status)) throw new Error('Sign in to ZeroLens, then upload again.');
        if (metaRes.ok) {
          const meta = await metaRes.json();
          if (meta?.upload_url && meta?.media_url) {
            const putHeaders = { ...(meta.headers || { 'Content-Type': contentType }) };
            // Browsers forbid setting Content-Length manually on fetch.
            delete putHeaders['Content-Length'];
            const putRes = await fetch(meta.upload_url, {
              method: meta.method || 'PUT',
              headers: putHeaders,
              body: file,
              signal,
            });
            if (!putRes.ok) throw new Error(`Direct upload failed (HTTP ${putRes.status}).`);
            return meta.media_url;
          }
        }
      }
    } catch (err) {
      if (err?.message?.includes('Sign in to ZeroLens')) throw err;
      // Fall through to legacy base64 upload for smaller files
      if (file.size > MCP_UPLOAD_MB * 1024 * 1024) throw err;
    }
  }

  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read this file. Choose it again.'));
    reader.readAsDataURL(file.slice(0, file.size, contentType));
  });
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      data, type: kind, folder: 'uploads',
      filename: 'mcp_' + crypto.randomUUID() + '.' + ext,
    }),
  });
  if ([401, 403].includes(response.status)) throw new Error('Sign in to ZeroLens, then upload again.');
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.url) throw new Error('Upload failed. Check your connection and try again.');
  if (!/^https:\/\//i.test(result.url)) throw new Error('Only a local copy was saved. Retry when cloud storage is available.');
  return result.url;
}

export function buildMcpPrompts({ video, audio }) {
  const preferred = video ? (audio ? 'mix' : 'edit') : (audio ? 'voiceover' : 'animate');
  return EDIT_SHORTCUTS.map(item => {
    const needsVideo = item.media === 'video' || item.media === 'both' || (item.media === 'speech' && !audio);
    const needsAudio = item.media === 'audio' || item.media === 'both' || (item.media === 'speech' && !!audio);
    const links = [
      needsVideo && video && 'Video: ' + video,
      needsAudio && audio && 'Audio: ' + audio,
    ].filter(Boolean);
    const missing = [
      needsVideo && !video && (item.media === 'speech' ? 'audio or video' : 'video'),
      needsAudio && !audio && 'audio',
    ].filter(Boolean).join(' and ');
    return { ...item, text: editRequest(item), links, missing };
  }).sort((a, b) => Number(b.id === preferred) - Number(a.id === preferred));
}
