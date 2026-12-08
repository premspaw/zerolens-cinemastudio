// Browser-side lightweight video metadata + 16 kHz mono WAV audio extractor.
// Runs 100% on the user's laptop so single-clip uploads get captions in ~3 seconds
// without waiting for server FFmpeg video normalization.

export interface LocalVideoProbe {
  duration: number;
  width: number;
  height: number;
}

const MAX_BROWSER_DECODE_BYTES = 150 * 1024 * 1024; // 150 MB RAM safety guard

export function probeLocalVideoMetadata(file: File): Promise<LocalVideoProbe> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    const cleanup = () => {
      try { URL.revokeObjectURL(url); } catch {}
    };
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("Metadata probe timed out"));
    }, 8000);
    v.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number(v.duration);
      const width = Number(v.videoWidth) || 1080;
      const height = Number(v.videoHeight) || 1920;
      cleanup();
      if (!Number.isFinite(dur) || dur <= 0.1) {
        reject(new Error("Invalid video duration"));
        return;
      }
      resolve({ duration: +dur.toFixed(2), width, height });
    };
    v.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      reject(new Error("Browser could not read video metadata"));
    };
    v.src = url;
  });
}

function encodeMonoPcm16Wav(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // 16-bit
  writeStr(36, "data");
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

/**
 * Decodes a video file's audio track in the browser and downsamples it to a compact
 * 16 kHz mono WAV (~1.9 MB/minute). Returns null if unsupported or too large so
 * the caller falls back cleanly to standard R2 + server ingest.
 */
export async function extractCompactAudioWavInBrowser(file: File): Promise<Blob | null> {
  if (typeof window === "undefined") return null;
  if (file.size > MAX_BROWSER_DECODE_BYTES) return null;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  const OfflineCtx = window.OfflineAudioContext || (window as any).webkitOfflineAudioContext;
  if (!AudioCtx || !OfflineCtx) return null;

  let ctx: AudioContext | null = null;
  try {
    const arrayBuf = await file.arrayBuffer();
    ctx = new AudioCtx();
    const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
    const targetRate = 16000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetRate));
    // Cap at 5 minutes (300s)
    if (decoded.duration > 305) return null;

    const offline = new OfflineCtx(1, frameCount, targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    const mono = rendered.getChannelData(0);
    const wavBlob = encodeMonoPcm16Wav(mono, targetRate);
    // Keep under 20 MB for fast HTTP transcription upload
    if (wavBlob.size > 20 * 1024 * 1024) return null;
    return wavBlob;
  } catch {
    return null;
  } finally {
    try { await ctx?.close(); } catch {}
  }
}
