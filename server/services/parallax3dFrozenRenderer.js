import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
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

async function generateLayer({ image, mimeType, prompt, outPath, endpoint, signal }) {
    const body = JSON.stringify({
        contents: [{ role: 'user', parts: [
            { inlineData: { mimeType, data: image } }, { text: prompt },
        ] }],
        generationConfig: nano3Config('1K', 'auto'),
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

// Render two static depth planes with opposing motion.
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
        const cleanImage = hero.path;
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
            'Completely remove all foreground people, subjects, and main objects, and seamlessly inpaint the occluded background behind them.',
            'Preserve exact original framing, perspective, lighting, shadows, and photographic color grading.',
        ].join(' ');
        const l2Prompt = [
            'Extract ONLY the main foreground person/subject(s) from this photograph.',
            'Place the person on a 100% solid pure bright green (#00FF00) studio chroma-key background with clean sharp edges around hair and clothing.',
            'Preserve exact original framing, perspective, lighting, facial identity, pose, clothing, and pixel coordinates.',
        ].join(' ');

        const shared = {
            image: await fs.promises.readFile(cleanImage, 'base64'),
            mimeType: hero.mimeType || 'image/jpeg',
            endpoint: nano3Endpoint(project, token, null), signal,
        };
        const layers = [l1Prompt, l2Prompt].map((prompt, index) =>
            generateLayer({ ...shared, prompt, outPath: index ? l2Path : l1Path }));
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

        onProgress?.(75, 'Rendering 2.5D multi-plane parallax MP4...');
        const dimMap = {
            '9:16': { w: 1080, h: 1920 },
            '16:9': { w: 1920, h: 1080 },
            '1:1': { w: 1080, h: 1080 },
            '4:3': { w: 1440, h: 1080 },
        };
        const dim = dimMap[aspectRatio] || dimMap['9:16'];
        const W = dim.w;
        const H = dim.h;
        const fps = PARALLAX_3D_FROZEN_MANIFEST.fps;
        const dur = 5.0;
        const totalFrames = Math.round(fps * dur);
        const gradeFilter = COLOR_GRADE_PRESETS[grade]?.filter || null;

        // Overlay repeats the keyed still. Decode, scale and key it only once.
        const fgW = Math.round(W * 1.12);
        const fgH = Math.round(H * 1.12);
        const bgZ = `1.06+0.03*sin(2*PI*on/${totalFrames})`;
        const bgX = `(iw-iw/zoom)*(0.5+0.18*sin(2*PI*on/${totalFrames}))`;
        const bgY = `(ih-ih/zoom)*(0.5+0.10*sin(4*PI*on/${totalFrames}))`;
        const fgX = `(${W}-w)/2-${Math.round(W * 0.028)}*sin(2*PI*t/${dur})`;
        const fgY = `(${H}-h)/2-${Math.round(H * 0.012)}*sin(4*PI*t/${dur})`;

        const filterComplex = [
            `[0:v]scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W * 2}:${H * 2},setsar=1,zoompan=z='${bgZ}':x='${bgX}':y='${bgY}':d=${totalFrames}:s=${W}x${H}:fps=${fps}[bg]`,
            `[1:v]scale=${fgW}:${fgH}:force_original_aspect_ratio=increase:flags=lanczos,crop=${fgW}:${fgH},setsar=1,format=rgba,chromakey=0x00FF00:0.18:0.08,despill=green[fg]`,
            `[bg][fg]overlay=repeatlast=1:x='${fgX}':y='${fgY}':eval=frame${gradeFilter ? `,${gradeFilter}` : ''},format=yuv420p[v_out]`,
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
            '-preset', 'ultrafast',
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

        console.info('[Parallax] complete', { layerMs, encodeMs: Date.now() - startedAt - layerMs });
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
