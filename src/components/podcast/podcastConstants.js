import { useAppStore } from '../../store';
import { getApiUrl } from '../../config/apiConfig';

export const LANGUAGES = [
  { code: 'ta', label: 'Tamil',     flag: '🇮🇳', voice: 'Kore'   },
  { code: 'te', label: 'Telugu',    flag: '🇮🇳', voice: 'Puck'   },
  { code: 'kn', label: 'Kannada',   flag: '🇮🇳', voice: 'Fenrir' },
  { code: 'ml', label: 'Malayalam', flag: '🇮🇳', voice: 'Charon' },
  { code: 'hi', label: 'Hindi',     flag: '🇮🇳', voice: 'Zephyr' },
  { code: 'en', label: 'English',   flag: '🌐',  voice: 'Kore'   },
];

export const VOICES = ['Kore', 'Puck', 'Fenrir', 'Charon', 'Zephyr'];

export const THEMES = [
  { id: 'studio',   icon: '🎙️', label: 'Pro Studio',    prompt: 'professional podcast recording studio, acoustic panels, large condenser microphones, warm neon lighting, cinematic' },
  { id: 'office',   icon: '🏢', label: 'Modern Office',  prompt: 'sleek modern office, glass walls, city skyline background, wireless microphones, cool daylight' },
  { id: 'cafe',     icon: '☕', label: 'Cozy Café',      prompt: 'cozy café, warm amber lighting, small table mic, bokeh background, relaxed authentic vibe' },
  { id: 'rooftop',  icon: '🌆', label: 'Rooftop',        prompt: 'rooftop terrace, golden hour cityscape, outdoor directional mics, natural sunlight' },
  { id: 'home',     icon: '🏠', label: 'Home Studio',    prompt: 'home studio setup, ring lights, bookshelf background, USB mic, warm creator aesthetic' },
];

export const SEG_TYPES = ['Intro', 'Discussion', 'Q&A', 'Story', 'Outro'];

export const HOST_COLORS = ['#D5FF40', '#00FFE0'];
export const HOST_BG     = ['rgba(213,255,64,0.08)', 'rgba(0,255,224,0.08)'];
export const HOST_BORDER = ['rgba(213,255,64,0.25)', 'rgba(0,255,224,0.25)'];

export const fileToBase64 = (f) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result.split(',')[1]);
  r.onerror = rej;
  r.readAsDataURL(f);
});

export const resizeImageBlob = (blob, maxDim = 1024) => new Promise((res, rej) => {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    let w = img.width, h = img.height;
    if (w > h) { if (w > maxDim) { h = h * maxDim / w; w = maxDim; } }
    else        { if (h > maxDim) { w = w * maxDim / h; h = maxDim; } }
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);
    res(c.toDataURL('image/jpeg', 0.85).split(',')[1]);
  };
  img.onerror = rej;
  img.src = url;
});

export const createWavUrl = (b64) => {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const f32 = new Float32Array(bytes.length / 2);
  const dv = new DataView(bytes.buffer);
  for (let i = 0; i < f32.length; i++) f32[i] = dv.getInt16(i * 2, true) / 32768;
  const buf = new ArrayBuffer(44 + f32.length * 2);
  const v = new DataView(buf);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  ws(0,'RIFF'); v.setUint32(4, 36 + f32.length * 2, true);
  ws(8,'WAVE'); ws(12,'fmt '); v.setUint32(16,16,true);
  v.setUint16(20,1,true); v.setUint16(22,1,true);
  v.setUint32(24,24000,true); v.setUint32(28,48000,true);
  v.setUint16(32,2,true); v.setUint16(34,16,true);
  ws(36,'data'); v.setUint32(40, f32.length * 2, true);
  let o = 44;
  for (let i = 0; i < f32.length; i++, o += 2) {
    const s = Math.max(-1, Math.min(1, f32[i]));
    v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
  }
  return URL.createObjectURL(new Blob([v], { type: 'audio/wav' }));
};

export const uid = () => Math.random().toString(36).slice(2, 9);

export const uploadToGCS = async (data, type, prompt = '') => {
  try {
    let base64 = data;
    if (!data.startsWith('data:')) {
      const res = await fetch(data);
      const blob = await res.blob();
      base64 = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(blob);
      });
    }
    const res = await fetch(getApiUrl('/api/upload-asset'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: base64,
        type,
        prompt,
        userId: useAppStore.getState().userProfile?.id || null,
      }),
    });
    if (!res.ok) throw new Error(res.statusText);
    const { url } = await res.json();
    return url;
  } catch (err) {
    console.warn('[PODCAST→GCS] Upload failed (non-blocking):', err.message);
    return data;
  }
};

