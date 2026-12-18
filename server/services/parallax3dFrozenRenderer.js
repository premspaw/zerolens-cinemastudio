import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import { Jimp } from 'jimp';
import {
    NANO3_SAFETY_SETTINGS,
    nano3Endpoint,
    nano3Config,
} from './nanoBanana3.js';
import { getVertexAccessToken } from '../lib/vertexClient.js';
import { COLOR_GRADE_PRESETS } from './hybridTemplateRenderer.js';

const execFileAsync = promisify(execFile);

export const PARALLAX_3D_FROZEN_MANIFEST = {
    id: 'parallax_3d_frozen',
    name: '3D Frozen-Time Parallax',
    engine: 'nano_banana_3_ffmpeg',
    fps: 30,
    duration: 5.0,
};

const DIM_MAP = {
    '9:16': { w: 1080, h: 1920, ratio: '9:16' },
    '16:9': { w: 1920, h: 1080, ratio: '16:9' },
    '1:1': { w: 1080, h: 1080, ratio: '1:1' },
    '4:3': { w: 1440, h: 1080, ratio: '4:3' },
};

async function generateLayer({ image, mimeType, prompt, outPath, endpoint, signal, aspectRatio = 'auto', png = false }) {
    const body = JSON.stringify({
        contents: [{ role: 'user', parts: [
            { inlineData: { mimeType, data: image } }, { text: prompt },
        ] }],
        generationConfig: nano3Config(png ? undefined : '1K', aspectRatio),
        safetySettings: NANO3_SAFETY_SETTINGS,
    });
    for (let attempt = 0; attempt < 2; attempt++) {
        const response = await fetch(endpoint.url, {
            method: 'POST', headers: endpoint.headers, body, signal,
        });
        if (!response.ok) {
            await response.body?.cancel();
            if (!attempt && (response.status === 429 || response.status >= 500)) {
                await new Promise(resolve => setTimeout(resolve, 750));
                continue;
            }
            throw new Error('Layer generation unavailable (' + response.status + '). Please retry.');
        }
        const data = await response.json();
        const part = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data);
        if (!part) throw new Error('Could not separate the subject. Try a clearer photo.');
        signal.throwIfAborted();
        await fs.promises.writeFile(outPath, Buffer.from(part.inlineData.data, 'base64'));
        return;
    }
}

/**
 * Inspect a foreground cutout image to determine whether it already has
 * genuine RGBA transparency (native Nano Banana 3 PNG) or needs chroma-keying.
 */
async function inspectForegroundAlpha(filePath) {
    try {
        const img = await Jimp.read(filePath);
        const { width, height, data } = img.bitmap;
        const total = width * height;
        if (!total) return { hasAlpha: false, keyHex: '0x00FF00', isGreen: true };

        let transparentCount = 0;
        const step = Math.max(1, Math.floor(total / 20000));
        let sampled = 0;
        for (let idx = 0; idx < total; idx += step) {
            sampled++;
            if (data[idx * 4 + 3] < 200) transparentCount++;
        }
        if (sampled > 0 && transparentCount / sampled > 0.05) {
            return { hasAlpha: true, keyHex: null, isGreen: false };
        }

        // Sample the 4 corners to detect solid chroma-key backdrop color
        const corners = [
            0,
            (width - 1) * 4,
            ((height - 1) * width) * 4,
            ((height - 1) * width + (width - 1)) * 4,
        ];
        let rSum = 0, gSum = 0, bSum = 0;
        for (const offset of corners) {
            rSum += data[offset] || 0;
            gSum += data[offset + 1] || 0;
            bSum += data[offset + 2] || 0;
        }
        const r = Math.round(rSum / corners.length);
        const g = Math.round(gSum / corners.length);
        const b = Math.round(bSum / corners.length);
        const hex = '0x' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
        const isGreen = g > 140 && g > r * 1.4 && g > b * 1.4;
        return { hasAlpha: false, keyHex: hex, isGreen };
    } catch (_) {
        return { hasAlpha: false, keyHex: '0x00FF00', isGreen: true };
    }
}

/**
 * Center-crop and normalize the uploaded photo to the exact target aspect ratio
 * before layer extraction so L1 (background) and L2 (foreground) stay pixel-locked.
 */
async function normalizeInputToAspect(inputPath, outPath, targetW, targetH) {
    try {
        const img = await Jimp.read(inputPath);
        const srcRatio = img.width / img.height;
        const dstRatio = targetW / targetH;
        if (Math.abs(srcRatio - dstRatio) > 0.03) {
            if (srcRatio > dstRatio) {
                const newW = Math.round(img.height * dstRatio);
                const x = Math.max(0, Math.floor((img.width - newW) / 2));
                img.crop({ x, y: 0, w: newW, h: img.height });
            } else {
                const newH = Math.round(img.width / dstRatio);
                const y = Math.max(0, Math.floor((img.height - newH) / 2));
                img.crop({ x: 0, y, w: img.width, h: newH });
            }
        }
        const maxSide = 1536;
        if (img.width > maxSide || img.height > maxSide) {
            img.resize(img.width >= img.height ? { w: maxSide } : { h: maxSide });
        }
        const buf = await img.getBuffer('image/jpeg', { quality: 94 });
        await fs.promises.writeFile(outPath, buf);
        return { path: outPath, mimeType: 'image/jpeg' };
    } catch (_) {
        return { path: inputPath, mimeType: 'image/jpeg' };
    }
}

async function runFfmpeg(args, timeoutMs = 180000) {
    try {
        await execFileAsync(process.env.REELS_FFMPEG_PATH || 'ffmpeg', args, {
            timeout: timeoutMs,
            maxBuffer: 24 * 1024 * 1024,
            windowsHide: true,
        });
    } catch (err) {
        const stderr = err?.stderr ? String(err.stderr).slice(-1200) : err?.message;
        throw new Error(`3D Parallax FFmpeg failed: ${stderr}`);
    }
}

// Render two depth planes with true 3D differential zoom and opposing figure-8 parallax.
export async function renderParallax3dFrozen({
    files = [],
    grade = 'original',
    aspectRatio = '9:16',
    outputDir = null,
    onProgress = null,
} = {}) {
    const startedAt = Date.now();
    const hero = Array.isArray(files) ? files.find((f) => f && f.path && fs.existsSync(f.path)) : null;
    if (!hero) {
        throw new Error('3D Frozen-Time Parallax requires 1 uploaded photo.');
    }

    const outDir = outputDir || path.join(os.tmpdir(), 'zerolens-parallax-3d');
    fs.mkdirSync(outDir, { recursive: true });
    const workDir = path.join(outDir, `p3d_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`);
    fs.mkdirSync(workDir, { recursive: true });

    try {
        onProgress?.(10, 'Preparing 2.5D parallax layers...');
        const dim = DIM_MAP[aspectRatio] || DIM_MAP['9:16'];
        const W = dim.w;
        const H = dim.h;

        const normalizedInputPath = path.join(workDir, 'input_norm.jpg');
        const normalized = await normalizeInputToAspect(hero.path, normalizedInputPath, W, H);
        const l1Path = path.join(workDir, 'L1.png');
        const l2Path = path.join(workDir, 'L2.png');

        onProgress?.(20, 'Decomposing background & subject layers with Nano Banana 3...');
        const controller = new AbortController();
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(90000)]);
        const token = await Promise.race([
            getVertexAccessToken(),
            new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })),
        ]);
        const project = process.env.VERTEX_PROJECT_ID || 'new-zerolens-api';

        const l1Prompt = [
            'Extract ONLY the background environment plate from this photograph.',
            'Completely remove all foreground people, subjects, and main objects, and seamlessly inpaint the occluded background behind them so no ghost silhouette or halo remains.',
            'Preserve exact original framing, perspective, lighting, shadows, color grading, and pixel coordinates—do not crop, zoom, pan, or shift any element.',
        ].join(' ');
        const l2Prompt = [
            'Extract ONLY the main foreground person/subject(s) from this photograph.',
            'Output a PNG with a 100% true transparent alpha background (no solid color fill, no green screen, no white background, no black background, no checkerboard pattern) and clean sharp alpha edges around hair, skin, and clothing.',
            'Preserve exact original framing, perspective, lighting, facial identity, pose, clothing, and exact pixel coordinates—do not crop, zoom, pan, or shift the subject.',
        ].join(' ');

        const shared = {
            image: await fs.promises.readFile(normalized.path, 'base64'),
            mimeType: normalized.mimeType || hero.mimeType || 'image/jpeg',
            endpoint: nano3Endpoint(project, token, null),
            aspectRatio: dim.ratio,
            signal,
        };
        const layers = [
            generateLayer({ ...shared, prompt: l1Prompt, outPath: l1Path, png: false }),
            generateLayer({ ...shared, prompt: l2Prompt, outPath: l2Path, png: true }),
        ];
        try {
            await Promise.all(layers);
        } catch (error) {
            controller.abort();
            await Promise.allSettled(layers);
            console.warn('[Parallax] layer failure', error.name, Date.now() - startedAt);
            if (error.name === 'TimeoutError') throw new Error('Photo separation took too long. Please retry.');
            throw error;
        }
        const layerMs = Date.now() - startedAt;

        onProgress?.(70, 'Verifying foreground alpha & rendering 3D parallax MP4...');
        const alphaInfo = await inspectForegroundAlpha(l2Path);
        const fps = PARALLAX_3D_FROZEN_MANIFEST.fps;
        const dur = PARALLAX_3D_FROZEN_MANIFEST.duration;
        const totalFrames = Math.round(fps * dur);
        const gradeFilter = COLOR_GRADE_PRESETS[grade]?.filter || null;

        // Supersample 2x for smooth sub-pixel camera motion.
        // True 3D differential zoom: foreground expands ~2.7x faster than background
        // while both layers orbit in opposite figure-8 directions.
        const bgZ = `1.10+0.03*sin(2*PI*on/${totalFrames})`;
        const bgX = `(iw-iw/zoom)*(0.5-0.42*sin(2*PI*on/${totalFrames}))`;
        const bgY = `(ih-ih/zoom)*(0.5-0.22*sin(4*PI*on/${totalFrames}))`;

        const fgZ = `1.14+0.08*sin(2*PI*on/${totalFrames})`;
        const fgX = `(iw-iw/zoom)*(0.5+0.45*sin(2*PI*on/${totalFrames}))`;
        const fgY = `(ih-ih/zoom)*(0.5+0.24*sin(4*PI*on/${totalFrames}))`;

        const fgPreFilter = alphaInfo.hasAlpha
            ? `scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W * 2}:${H * 2},setsar=1,format=rgba`
            : `scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W * 2}:${H * 2},setsar=1,format=rgba,chromakey=${alphaInfo.keyHex}:0.22:0.10${alphaInfo.isGreen ? ',despill=green' : ''}`;

        // zoompan drops alpha, so animate RGB and alpha in lockstep then alphamerge.
        const filterComplex = [
            `[0:v]scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W * 2}:${H * 2},setsar=1,gblur=sigma=0.6,zoompan=z='${bgZ}':x='${bgX}':y='${bgY}':d=${totalFrames}:s=${W}x${H}:fps=${fps}[bg]`,
            `[1:v]${fgPreFilter},split[fg_rgb_in][fg_a_in]`,
            `[fg_rgb_in]zoompan=z='${fgZ}':x='${fgX}':y='${fgY}':d=${totalFrames}:s=${W}x${H}:fps=${fps}[fg_rgb]`,
            `[fg_a_in]alphaextract,zoompan=z='${fgZ}':x='${fgX}':y='${fgY}':d=${totalFrames}:s=${W}x${H}:fps=${fps}[fg_a]`,
            `[fg_rgb][fg_a]alphamerge[fg]`,
            `[bg][fg]overlay=0:0:shortest=1${gradeFilter ? `,${gradeFilter}` : ''},format=yuv420p[v_out]`,
        ].join(';');

        const filename = `parallax_3d_frozen_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.mp4`;
        const outputPath = path.join(outDir, filename);

        await runFfmpeg([
            '-y',
            '-i', l1Path,
            '-i', l2Path,
            '-filter_complex_threads', '2',
            '-filter_complex', filterComplex,
            '-map', '[v_out]',
            '-c:v', 'libx264',
            '-preset', 'veryfast',
            '-profile:v', 'high',
            '-level', '4.2',
            '-crf', '18',
            '-pix_fmt', 'yuv420p',
            '-r', String(fps),
            '-t', String(dur),
            '-movflags', '+faststart',
            '-an',
            outputPath,
        ], 120000);

        console.info('[Parallax] complete', {
            layerMs,
            encodeMs: Date.now() - startedAt - layerMs,
            nativeAlpha: alphaInfo.hasAlpha,
        });
        return {
            outputPath,
            filename,
            mediaType: 'video',
            durationSec: dur,
            renderTimeMs: Date.now() - startedAt,
        };
    } finally {
        try {
            if (fs.existsSync(workDir)) {
                fs.rmSync(workDir, { recursive: true, force: true });
            }
        } catch (_) {}
    }
}
