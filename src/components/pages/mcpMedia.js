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
  video: { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' },
  audio: { mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4' },
};

export async function uploadMcpMedia(kind, file, endpoint, signal) {
  const ext = file.name.split('.').pop().toLowerCase();
  const formats = MEDIA_FORMATS[kind];
  if (!Object.hasOwn(formats, ext) || (file.type && !file.type.startsWith(kind + '/'))) {
    throw new Error('Choose a ' + Object.keys(formats).join(', ').toUpperCase() + ' file.');
  }
  if (!file.size || file.size > MCP_UPLOAD_MB * 1024 * 1024) {
    throw new Error('Choose a nonempty file up to ' + MCP_UPLOAD_MB + ' MB. Trim or compress larger files first.');
  }
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read this file. Choose it again.'));
    reader.readAsDataURL(file.slice(0, file.size, formats[ext]));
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
