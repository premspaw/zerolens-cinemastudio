import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';

const execFileAsync = promisify(execFile);

/**
 * Reusable Template Manifest for Infinite Memory Zoom (Pure FFmpeg, ₹0 AI cost).
 * Implements continuous recursive zoom-out with coordinated background pan & scale.
 */
export const INFINITE_MEMORY_ZOOM_MANIFEST = {
    id: 'infinite_memory_zoom',
    name: 'Infinite Memory Zoom',
    engine: 'ffmpeg',
    requiredImages: 10,
    width: 1440,
    height: 1080,
    aspectRatio: '4:3',
    supportedAspectRatios: ['4:3', '16:9', '9:16', '1:1'],
    fps: 30,
    duration: 12.4,
    outroDuration: 4.1,
    recursiveComposition: true,
    transitions: [
        { from: 1, to: 2, start: 0.2, direction: 'top-right', x: 0.80, y: 0.19, scale: 0.12 },
        { from: 2, to: 3, start: 1.6, direction: 'bottom-left', x: 0.20, y: 0.80, scale: 0.12 },
        { from: 3, to: 4, start: 3.2, direction: 'bottom-right', x: 0.80, y: 0.80, scale: 0.13 },
        { from: 4, to: 5, start: 4.4, direction: 'top-left', x: 0.20, y: 0.20, scale: 0.12 },
        { from: 5, to: 6, start: 5.6, direction: 'top-right', x: 0.80, y: 0.19, scale: 0.12 },
        { from: 6, to: 7, start: 7.0, direction: 'bottom-right', x: 0.78, y: 0.78, scale: 0.14 },
        { from: 7, to: 8, start: 8.4, direction: 'bottom-left', x: 0.20, y: 0.79, scale: 0.12 },
        { from: 8, to: 9, start: 9.8, direction: 'top-left', x: 0.20, y: 0.20, scale: 0.13 },
        { from: 9, to: 10, start: 11.2, direction: 'top-right', x: 0.80, y: 0.21, scale: 0.14 },
    ],
    animation: {
        startScale: 1.0,
        startX: 0.5,
        startY: 0.5,
        transitionDuration: 0.65,
        easing: 'smoothstep',
        rotation: 0,
        borderWidth: 0,
        cornerRadius: 0,
        shadow: false,
        opacity: 1,
    },
};

const ASPECT_DIMENSIONS = {
    '4:3': { width: 1440, height: 1080 },
    '16:9': { width: 1920, height: 1080 },
    '9:16': { width: 1080, height: 1920 },
    '1:1': { width: 1080, height: 1080 },
};

function formatFfmpegFontPath(p) {
    return p.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:');
}

function resolveProjectFont(filename) {
    const projectPath = path.resolve(process.cwd(), 'public', 'fonts', filename);
    if (fs.existsSync(projectPath)) {
        return formatFfmpegFontPath(projectPath);
    }
    return resolveFontFile();
}

function resolveTaglineFontPair(fontStyle = 'editorial') {
    if (fontStyle === 'script') {
        return {
            line1Font: resolveProjectFont('Pacifico-Regular.ttf'),
            line2Font: resolveProjectFont('Montserrat.ttf'),
            line1Scale: 0.095,
            line2Scale: 0.044,
        };
    }
    if (fontStyle === 'cinema') {
        return {
            line1Font: resolveProjectFont('Anton.ttf'),
            line2Font: resolveProjectFont('InstrumentSerif-Italic.ttf'),
            line1Scale: 0.098,
            line2Scale: 0.064,
        };
    }
    // Default: 'editorial' — Instrument Serif Italic ("my year") + Pacifico Script ("in pictures")
    return {
        line1Font: resolveProjectFont('InstrumentSerif-Italic.ttf'),
        line2Font: resolveProjectFont('Pacifico-Regular.ttf'),
        line1Scale: 0.112,
        line2Scale: 0.062,
    };
}

function resolveFontFile() {
    const candidates = process.platform === 'win32'
        ? [
            'C:/Windows/Fonts/arialbd.ttf',
            'C:/Windows/Fonts/segoeuib.ttf',
            'C:/Windows/Fonts/arial.ttf',
        ]
        : [
            '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
            '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
            '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
        ];
    for (const p of candidates) {
        if (fs.existsSync(p)) {
            return p.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:');
        }
    }
    return null;
}

function escapeDrawtext(str = '') {
    return String(str || '')
        .replace(/[^\x20-\x7E]/g, '')
        .trim()
        .slice(0, 60)
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/:/g, '\\:')
        .replace(/%/g, '\\%')
        .replace(/\[/g, '\\[')
        .replace(/\]/g, '\\]')
        .replace(/,/g, '\\,')
        .replace(/;/g, '\\;');
}

async function runFfmpeg(args, timeoutMs = 180000) {
    try {
        await execFileAsync('ffmpeg', args, {
            timeout: timeoutMs,
            maxBuffer: 24 * 1024 * 1024,
            windowsHide: true,
        });
    } catch (err) {
        const stderr = err?.stderr ? String(err.stderr).slice(-1200) : err?.message;
        throw new Error(`Infinite Memory Zoom FFmpeg failed: ${stderr}`);
    }
}

/**
 * Pure FFmpeg renderer for Infinite Memory Zoom (₹0 AI cost).
 *
 * Step 1: Recursively build 10 lossless PNG compositions:
 *   Comp[1] = Photo 1 (cover-fit WxH)
 *   Comp[k] = Photo k (cover-fit WxH) + scaled Comp[k-1] overlaid at exact (x, y, scale)
 *   (Zero borders, zero shadows, zero rotation, nested memories preserved!)
 *
 * Step 2: For each transition (k-1 -> k), animate a virtual FFmpeg zoompan camera
 *   OUTWARD from the exact inset rectangle of Comp[k-1] inside Comp[k] to the full WxH canvas
 *   using smoothstep easing — creating one continuous, coordinated camera pull-back!
 *
 * Step 3: Concat all segments + stationary title text + optional darkened 4.1s outro + optional audio.
 */
export async function renderInfiniteMemoryZoom({
    files = [],
    audioPath = null,
    aspectRatio = '4:3',
    texts = {},
    showTagline = true,
    fontStyle = 'editorial',
    outroEnabled = true,
    outroBrandText = '',
    manifestOverrides = {},
    outputDir = null,
    onProgress = null,
}) {
    const startedAt = Date.now();
    const manifest = {
        ...INFINITE_MEMORY_ZOOM_MANIFEST,
        ...manifestOverrides,
        animation: {
            ...INFINITE_MEMORY_ZOOM_MANIFEST.animation,
            ...(manifestOverrides.animation || {}),
        },
        transitions: Array.isArray(manifestOverrides.transitions)
            ? manifestOverrides.transitions
            : INFINITE_MEMORY_ZOOM_MANIFEST.transitions,
    };

    const validFiles = (Array.isArray(files) ? files : []).filter((f) => f && f.path && fs.existsSync(f.path));
    if (validFiles.length < 2) {
        throw new Error('Infinite Memory Zoom requires 10 uploaded photographs.');
    }

    const photos = [];
    for (let i = 0; i < manifest.requiredImages; i++) {
        photos.push(validFiles[i % validFiles.length]);
    }

    const dim = ASPECT_DIMENSIONS[aspectRatio] || ASPECT_DIMENSIONS['4:3'];
    const W = dim.width;
    const H = dim.height;
    const fps = manifest.fps || 30;
    const transDur = Number(manifest.animation.transitionDuration) || 0.65;
    const mainEndSec = Number(manifest.duration) || 12.4;
    const outroDur = outroEnabled ? (Number(manifest.outroDuration) || 4.1) : 0;

    const line1 = showTagline ? (texts?.line1 !== undefined ? String(texts.line1) : 'my year') : '';
    const line2 = showTagline ? (texts?.line2 !== undefined ? String(texts.line2) : 'in pictures') : '';
    const brandText = String(outroBrandText || texts?.brandText || '').trim();

    const outDir = outputDir || path.join(os.tmpdir(), 'zerolens-inf-mem-zoom');
    fs.mkdirSync(outDir, { recursive: true });
    const workDir = path.join(outDir, `imz_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`);
    fs.mkdirSync(workDir, { recursive: true });

    const fontfile = resolveFontFile();
    const compPaths = [];
    const insetRects = []; // insetRects[i] = exact rect of Comp[i] inside Comp[i+1]

    try {
        // ── PHASE 1: Build 10 Recursive 2x Supersampled Lossless PNG Compositions ──
        // Supersampling compositions at 2x (CW x CH) keeps nested inset photos 4x sharper during deep zoom-outs!
        const CW = W * 2;
        const CH = H * 2;
        onProgress?.(8, 'Building HD recursive photo compositions...');

        // Comp[0] = Photo 1 (cover-fit CWxCH, lossless PNG)
        const comp0 = path.join(workDir, 'comp_01.png');
        await runFfmpeg([
            '-y',
            '-i', photos[0].path,
            '-vf', `scale=${CW}:${CH}:force_original_aspect_ratio=increase:flags=lanczos,crop=${CW}:${CH},setsar=1`,
            '-frames:v', '1',
            comp0,
        ], 30000);
        compPaths.push(comp0);

        for (let i = 0; i < manifest.transitions.length; i++) {
            const tr = manifest.transitions[i];
            const prevComp = compPaths[i];
            const nextPhoto = photos[i + 1];
            const nextComp = path.join(workDir, `comp_${String(i + 2).padStart(2, '0')}.png`);

            // Compute exact even inset dimensions & clamped top-left in 2x supersampled canvas coordinates
            const insetW = Math.max(2, Math.floor((CW * tr.scale) / 2) * 2);
            const insetH = Math.max(2, Math.floor((CH * tr.scale) / 2) * 2);
            const rawX = Math.round(CW * tr.x - insetW / 2);
            const rawY = Math.round(CH * tr.y - insetH / 2);
            const insetX = Math.max(0, Math.min(CW - insetW, rawX));
            const insetY = Math.max(0, Math.min(CH - insetH, rawY));
            insetRects.push({ insetX, insetY, insetW, insetH, scale: insetW / CW, direction: tr.direction });

            // Overlay scaled Comp[i] onto cover-fitted Photo[i+1] at 2x resolution — ZERO borders, ZERO shadows!
            const filterComplex = [
                `[0:v]scale=${CW}:${CH}:force_original_aspect_ratio=increase:flags=lanczos,crop=${CW}:${CH},setsar=1[bg]`,
                `[1:v]scale=${insetW}:${insetH}:flags=lanczos,setsar=1[fg]`,
                `[bg][fg]overlay=${insetX}:${insetY}:format=auto[out]`,
            ].join(';');

            await runFfmpeg([
                '-y',
                '-i', nextPhoto.path,
                '-i', prevComp,
                '-filter_complex', filterComplex,
                '-map', '[out]',
                '-frames:v', '1',
                nextComp,
            ], 30000);

            compPaths.push(nextComp);
            onProgress?.(8 + Math.round(((i + 1) / manifest.transitions.length) * 22), `Composited memory ${i + 2}/10...`);
        }

        // ── PHASE 2: Animate Continuous Directional Zoom-Out Camera Across All 9 Transitions ──
        const segmentPaths = [];

        // Opening hold on Comp[0] (0.0s -> first transition start, e.g. 0.2s)
        const firstStart = Number(manifest.transitions[0]?.start) || 0.2;
        if (firstStart > 0.03) {
            const openPath = path.join(workDir, 'seg_00_open.mp4');
            await runFfmpeg([
                '-y',
                '-loop', '1',
                '-t', String(firstStart),
                '-i', compPaths[0],
                '-vf', `scale=${W}:${H}:flags=lanczos,fps=${fps},setsar=1,format=yuv420p`,
                '-c:v', 'libx264',
                '-preset', 'superfast',
                '-crf', '14',
                '-pix_fmt', 'yuv420p',
                '-an',
                openPath,
            ], 30000);
            segmentPaths.push(openPath);
        }

        // Transitions 1..9 rendered in parallel batches of 3 for 2.5x faster rendering!
        const transitionSegPaths = new Array(manifest.transitions.length);
        const renderOneTransition = async (i) => {
            const tr = manifest.transitions[i];
            const thisStart = Number(tr.start);
            const nextStart = i + 1 < manifest.transitions.length
                ? Number(manifest.transitions[i + 1].start)
                : mainEndSec;
            const segDur = Math.max(0.65, Number((nextStart - thisStart).toFixed(3)));
            const segFrames = Math.max(20, Math.round(segDur * fps));
            // Exact beat-locked transitionDuration (0.65s) with quintic ease-in-out curve!
            const zoomFrames = Math.min(segFrames, Math.max(10, Math.round(transDur * fps)));

            const rect = insetRects[i];
            const s = rect.scale;
            const zoomStart = Number((1 / s).toFixed(6));
            const invDenom = Number((1 - s).toFixed(6));

            const pExpr = `min(1\\,on/${zoomFrames})`;
            const eExpr = `(${pExpr}*${pExpr}*${pExpr}*(${pExpr}*(6*${pExpr}-15)+10))`;
            const zExpr = `pow(${zoomStart}\\,(1-${eExpr}))`;
            const xExpr = `${rect.insetX}*(1-1/zoom)/${invDenom}`;
            const yExpr = `${rect.insetY}*(1-1/zoom)/${invDenom}`;

            const segPath = path.join(workDir, `seg_${String(i + 1).padStart(2, '0')}.mp4`);
            await runFfmpeg([
                '-y',
                '-i', compPaths[i + 1],
                '-vf', `zoompan=z='${zExpr}':x='${xExpr}':y='${yExpr}':d=${segFrames}:s=${W}x${H}:fps=${fps},setsar=1,setpts=PTS-STARTPTS,format=yuv420p`,
                '-t', String(segDur),
                '-c:v', 'libx264',
                '-preset', 'superfast',
                '-crf', '14',
                '-pix_fmt', 'yuv420p',
                '-an',
                segPath,
            ], 60000);

            transitionSegPaths[i] = segPath;
        };

        for (let b = 0; b < manifest.transitions.length; b += 3) {
            const batch = [];
            for (let j = b; j < Math.min(manifest.transitions.length, b + 3); j++) {
                batch.push(renderOneTransition(j));
            }
            await Promise.all(batch);
            const doneCount = Math.min(manifest.transitions.length, b + 3);
            const pct = 30 + Math.round((doneCount / manifest.transitions.length) * 56);
            onProgress?.(pct, `Rendering smooth transitions (${doneCount}/9)...`);
        }

        segmentPaths.push(...transitionSegPaths);

        // ── PHASE 3: Optional Darkened Branding Outro (12.4s -> 16.5s) ──
        if (outroDur > 0) {
            const outroPath = path.join(workDir, 'seg_10_outro.mp4');
            const outroFrames = Math.round(outroDur * fps);
            const fadeOutSt = Math.max(0.5, Number((outroDur - 0.8).toFixed(2)));
            const outroFilters = [
                `scale=${Math.round(W * 1.06)}:${Math.round(H * 1.06)}:force_original_aspect_ratio=increase`,
                `crop=${Math.round(W * 1.06)}:${Math.round(H * 1.06)}`,
                `zoompan=z='max(1.0\\,1.04-0.04*on/${outroFrames})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${outroFrames}:s=${W}x${H}:fps=${fps}`,
                'setsar=1',
                'setpts=PTS-STARTPTS',
                `eq=brightness='max(-0.42\\,-0.42*min(1\\,t/1.2))':eval=frame`,
            ];

            const cleanBrand = escapeDrawtext(brandText);
            if (cleanBrand) {
                const fontPart = fontfile ? `fontfile='${fontfile}':` : '';
                const titleSz = Math.round(H * 0.078);
                const tagSz = Math.round(H * 0.032);
                const isZeroLensDemo = cleanBrand.toLowerCase() === 'zerolens';
                outroFilters.push(
                    `drawtext=${fontPart}text='${cleanBrand}':x=(w-text_w)/2:y=(h-text_h)/2${isZeroLensDemo ? `-${Math.round(tagSz * 0.8)}` : ''}:fontsize=${titleSz}:fontcolor=white:shadowcolor=black@0.75:shadowx=2:shadowy=2:alpha='min(1\\,max(0\\,(t-0.45)/0.55))'`
                );
                if (isZeroLensDemo) {
                    outroFilters.push(
                        `drawtext=${fontPart}text='zerolens.in':x=(w-text_w)/2:y=(h-text_h)/2+${Math.round(titleSz * 0.72)}:fontsize=${tagSz}:fontcolor=#D5FF40:shadowcolor=black@0.7:shadowx=1:shadowy=1:alpha='min(1\\,max(0\\,(t-0.75)/0.55))'`
                    );
                }
            }
            outroFilters.push(`fade=t=out:st=${fadeOutSt}:d=0.8`);
            outroFilters.push('format=yuv420p');

            await runFfmpeg([
                '-y',
                '-i', compPaths[compPaths.length - 1],
                '-vf', outroFilters.join(','),
                '-t', String(outroDur),
                '-c:v', 'libx264',
                '-preset', 'superfast',
                '-crf', '14',
                '-pix_fmt', 'yuv420p',
                '-an',
                outroPath,
            ], 60000);

            segmentPaths.push(outroPath);
        }

        // ── PHASE 4: Concat + Stationary Text + Optional Audio Mux ──
        onProgress?.(91, 'Compositing stationary text & encoding final MP4...', 'encoding');
        const concatListPath = path.join(workDir, 'concat.txt');
        fs.writeFileSync(
            concatListPath,
            segmentPaths.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'),
            'utf8'
        );

        const totalDurationSec = Number((mainEndSec + outroDur).toFixed(2));
        const textFilters = [];
        const cleanLine1 = escapeDrawtext(line1);
        const cleanLine2 = escapeDrawtext(line2);
        const pair = resolveTaglineFontPair(fontStyle);
        const font1Part = pair.line1Font ? `fontfile='${pair.line1Font}':` : '';
        const font2Part = pair.line2Font ? `fontfile='${pair.line2Font}':` : '';
        const fontSize1 = Math.round(H * pair.line1Scale);
        const fontSize2 = Math.round(H * pair.line2Scale);

        if (cleanLine1) {
            textFilters.push(
                `drawtext=${font1Part}text='${cleanLine1}':x=(w-text_w)/2:y=${Math.round(H * 0.415)}:fontsize=${fontSize1}:fontcolor=white:shadowcolor=black@0.72:shadowx=3:shadowy=4:enable='lt(t\\,${mainEndSec})'`
            );
        }
        if (cleanLine2) {
            textFilters.push(
                `drawtext=${font2Part}text='${cleanLine2}':x=(w-text_w)/2:y=${Math.round(H * 0.415 + fontSize1 * 0.96)}:fontsize=${fontSize2}:fontcolor=#FFFDF5:shadowcolor=black@0.72:shadowx=2:shadowy=3:enable='lt(t\\,${mainEndSec})'`
            );
        }

        const filename = `infinite_memory_zoom_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.mp4`;
        const outputPath = path.join(outDir, filename);

        // Use user-uploaded audio if provided; otherwise attach the built-in template song automatically!
        const defaultTemplateAudio = path.resolve(process.cwd(), 'public', 'templates', 'infinite-memory-zoom-audio.mp3');
        const resolvedAudioPath =
            audioPath && fs.existsSync(audioPath)
                ? audioPath
                : fs.existsSync(defaultTemplateAudio)
                    ? defaultTemplateAudio
                    : null;
        const hasAudio = Boolean(resolvedAudioPath);

        const finalArgs = [
            '-y',
            '-f', 'concat',
            '-safe', '0',
            '-i', concatListPath,
        ];

        if (hasAudio) {
            finalArgs.push('-i', resolvedAudioPath);
        }
        if (textFilters.length > 0) {
            finalArgs.push('-vf', textFilters.join(','));
        }

        finalArgs.push(
            '-map', '0:v:0',
            '-c:v', 'libx264',
            '-preset', 'veryfast',
            '-profile:v', 'high',
            '-level', '4.2',
            '-crf', '15',
            '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart'
        );

        if (hasAudio) {
            const fadeAudioSt = Math.max(0, Number((totalDurationSec - 1.0).toFixed(2)));
            finalArgs.push(
                '-map', '1:a:0',
                '-c:a', 'aac',
                '-b:a', '192k',
                '-af', `afade=t=out:st=${fadeAudioSt}:d=1.0`,
                '-shortest'
            );
        } else {
            finalArgs.push('-an');
        }

        finalArgs.push('-t', String(totalDurationSec), outputPath);
        await runFfmpeg(finalArgs, 240000);

        return {
            outputPath,
            filename,
            mediaType: 'video',
            durationSec: totalDurationSec,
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
