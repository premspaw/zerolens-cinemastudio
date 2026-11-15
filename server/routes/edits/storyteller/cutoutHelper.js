import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { Jimp } from 'jimp';

const execFileAsync = promisify(execFile);

/**
 * Tier 1: Cloud AI background removal via KIE `recraft/remove-background`.
 * Uploads the generated foreground PNG to KIE's temp file store, runs
 * `recraft/remove-background`, and saves a clean RGBA PNG cutout.
 */
async function removeBackgroundViaKieRecraft(inputPath, outputPath) {
  const kieKey = process.env.KIE_API_KEY;
  if (!kieKey) return { ok: false, reason: 'KIE_API_KEY not set' };

  const rawBuf = fs.readFileSync(inputPath);
  const base64Data = `data:image/png;base64,${rawBuf.toString('base64')}`;

  const uploadRes = await fetch('https://kieai.redpandaai.co/api/file-base64-upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${kieKey}`,
    },
    body: JSON.stringify({
      base64Data,
      uploadPath: 'layered-story-cutout',
      fileName: path.basename(inputPath),
    }),
    signal: AbortSignal.timeout(20000),
  });
  const uploadJson = await uploadRes.json().catch(() => null);
  const sourceUrl = uploadJson?.data?.downloadUrl;
  if (!uploadRes.ok || !sourceUrl) {
    throw new Error(uploadJson?.msg || `KIE file upload failed (${uploadRes.status})`);
  }

  const createRes = await fetch('https://api.kie.ai/api/v1/jobs/createTask', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${kieKey}`,
    },
    body: JSON.stringify({
      model: 'recraft/remove-background',
      input: { image: sourceUrl },
    }),
    signal: AbortSignal.timeout(20000),
  });
  const createJson = await createRes.json().catch(() => null);
  const taskId = createJson?.data?.taskId;
  if (createJson?.code !== 200 || !taskId) {
    throw new Error(createJson?.msg || `KIE createTask failed (code=${createJson?.code})`);
  }

  const deadline = Date.now() + 35000;
  let resultUrl = null;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1200));
    const pollRes = await fetch(`https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`, {
      headers: { Authorization: `Bearer ${kieKey}` },
      signal: AbortSignal.timeout(15000),
    });
    const pollJson = await pollRes.json().catch(() => null);
    const state = pollJson?.data?.state;
    if (state === 'success') {
      const parsed = JSON.parse(pollJson.data.resultJson || '{}');
      resultUrl = parsed?.resultUrls?.[0] || null;
      break;
    }
    if (state === 'fail') {
      throw new Error(pollJson?.data?.failMsg || 'recraft/remove-background task failed');
    }
  }

  if (!resultUrl) {
    throw new Error('recraft/remove-background timed out');
  }

  const imgRes = await fetch(resultUrl, { signal: AbortSignal.timeout(20000) });
  if (!imgRes.ok) {
    throw new Error(`Failed to download cutout result (${imgRes.status})`);
  }
  const outBuf = Buffer.from(await imgRes.arrayBuffer());
  const tmpDownloaded = `${outputPath}.tmp${path.extname(new URL(resultUrl).pathname) || '.webp'}`;
  fs.writeFileSync(tmpDownloaded, outBuf);

  try {
    if (tmpDownloaded.toLowerCase().endsWith('.png')) {
      fs.renameSync(tmpDownloaded, outputPath);
    } else {
      // Convert webp/other format to lossless RGBA PNG for FFmpeg & Canvas
      await execFileAsync('ffmpeg', ['-y', '-i', tmpDownloaded, '-pix_fmt', 'rgba', outputPath], {
        timeout: 15000,
        windowsHide: true,
      });
    }
  } finally {
    if (fs.existsSync(tmpDownloaded)) {
      fs.unlinkSync(tmpDownloaded);
    }
  }

  return {
    ok: fs.existsSync(outputPath) && fs.statSync(outputPath).size > 512,
    method: 'kie-recraft-remove-background',
    outputPath,
  };
}

/**
 * Tier 3 Fallback: Chroma-key / border-color transparency extractor using Jimp.
 */
async function fallbackChromaCutout(inputPath, outputPath) {
  const image = await Jimp.read(inputPath);
  const { width, height, data } = image.bitmap;

  const sampleCoords = [
    [2, 2],
    [width - 3, 2],
    [2, height - 3],
    [width - 3, height - 3],
  ];
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (const [sx, sy] of sampleCoords) {
    const idx = (Math.max(0, sy) * width + Math.max(0, sx)) * 4;
    sumR += data[idx];
    sumG += data[idx + 1];
    sumB += data[idx + 2];
  }
  const bgR = sumR / sampleCoords.length;
  const bgG = sumG / sampleCoords.length;
  const bgB = sumB / sampleCoords.length;
  const isGreenBackdrop = bgG > bgR + 35 && bgG > bgB + 35;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    if (isGreenBackdrop) {
      const greenExcess = g - Math.max(r, b);
      if (greenExcess > 38) {
        data[i + 3] = 0;
      } else if (greenExcess > 16) {
        const alphaScale = 1 - (greenExcess - 16) / 22;
        data[i + 3] = Math.max(0, Math.min(255, Math.round(data[i + 3] * alphaScale)));
        data[i + 1] = Math.min(g, Math.round(Math.max(r, b) + 8));
      }
    } else {
      const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
      if (dist < 32) {
        data[i + 3] = 0;
      } else if (dist < 56) {
        const alphaScale = (dist - 32) / 24;
        data[i + 3] = Math.max(0, Math.min(255, Math.round(data[i + 3] * alphaScale)));
      }
    }
  }

  await image.write(outputPath);
  return fs.existsSync(outputPath);
}

/**
 * Extracts a transparent RGBA PNG cutout from a generated foreground image:
 * 1. KIE `recraft/remove-background` (AI matting model)
 * 2. Local `hyperframes remove-background` (u2net_human_seg ONNX)
 * 3. Jimp chroma-key fallback
 */
export async function extractForegroundCutout({ inputPath, outputPath }) {
  if (!inputPath || !fs.existsSync(inputPath)) {
    throw new Error(`Foreground source image not found: ${inputPath}`);
  }

  try {
    const kieRes = await removeBackgroundViaKieRecraft(inputPath, outputPath);
    if (kieRes.ok) {
      console.log(`[LayeredStoryLite] Cutout extracted via ${kieRes.method}: ${path.basename(outputPath)}`);
      return kieRes;
    }
  } catch (err) {
    console.warn('[LayeredStoryLite] KIE recraft/remove-background failed, trying hyperframes:', err?.message || err);
  }

  try {
    const isWin = process.platform === 'win32';
    const cmd = isWin ? 'npx.cmd' : 'npx';
    await execFileAsync(
      cmd,
      ['hyperframes', 'remove-background', inputPath, '-o', outputPath],
      { timeout: 60000, windowsHide: true }
    );
    if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 512) {
      console.log(`[LayeredStoryLite] Cutout extracted via hyperframes remove-background: ${path.basename(outputPath)}`);
      return { ok: true, method: 'hyperframes-remove-background', outputPath };
    }
  } catch (err) {
    console.warn('[LayeredStoryLite] hyperframes remove-background fallback to chroma-key:', err?.message || err);
  }

  await fallbackChromaCutout(inputPath, outputPath);
  return { ok: fs.existsSync(outputPath), method: 'jimp-chroma-fallback', outputPath };
}
