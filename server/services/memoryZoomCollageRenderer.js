import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';

const execFileAsync = promisify(execFile);

/**
 * Reusable template manifest for Memory Zoom Collage (pure FFmpeg, ₹0 AI cost).
 */
export const MEMORY_ZOOM_COLLAGE_MANIFEST = {
    id: 'memory_zoom_collage',
    name: 'Memory Zoom Collage',
    engine: 'ffmpeg',
    requiredImages: 10,
    duration: 16.5,
    fps: 30,
    aspectRatio: '9:16',
    supportedAspectRatios: ['9:16', '1:1', '4:3'],
    transition: {
        type: 'shrink_overlay',
        duration: 0.5,
        startScale: 1.0,
        endScale: 0.25,
        easing: 'smoothstep',
        positions: ['top-right', 'bottom-left', 'bottom-right', 'top-left'],
    },
    background: {
        fit: 'cover',
        zoom: 1.08,
    },
    overlay: {
        preserveAspectRatio: true,
        previousImageOnly: true,
    },
    outro: {
        enabled: true,
        duration: 4.0,
    },
    audio: {
        enabled: true,
        beatSync: false,
    },
    // Exact timeline from reference reconstruction (total = 16.5s):
    // 0.0–0.5s opening white canvas + Photo 1 (0.5s)
    // 9 transitions: [1.0, 1.5, 1.5, 1.5, 1.5, 1.5, 1.0, 1.5, 1.0] = 12.0s (0.5s -> 12.5s)
    // Outro: 4.0s (12.5s -> 16.5s)
    openingDuration: 0.5,
    segmentDurations: [1.0, 1.5, 1.5, 1.5, 1.5, 1.5, 1.0, 1.5, 1.0],
};

const ASPECT_DIMENSIONS = {
    '9:16': { width: 1080, height: 1920 },
    '1:1': { width: 1080, height: 1080 },
    '4:3': { width: 1440, height: 1080 },
};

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

function cornerTargetCenter(positionName, width, height) {
    const marginX = Math.round(width * 0.20);
    const marginY = Math.round(height * 0.22);
    switch (positionName) {
        case 'top-right':
            return { cx: width - marginX, cy: marginY };
        case 'bottom-left':
            return { cx: marginX, cy: height - marginY };
        case 'bottom-right':
            return { cx: width - marginX, cy: height - marginY };
        case 'top-left':
            return { cx: marginX, cy: marginY };
        default:
            return { cx: width - marginX, cy: marginY };
    }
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
        throw new Error(`Memory Zoom Collage FFmpeg render failed: ${stderr}`);
    }
}

/**
 * Pure FFmpeg renderer for Memory Zoom Collage (₹0 AI cost).
 *
 * Uses scale (eval=frame with smoothstep cubic easing & even dimensions),
 * crop, overlay, zoompan, pad, drawtext, fade, and concat.
 */
export async function renderMemoryZoomCollage({
    files = [],
    audioPath = null,
    aspectRatio = '9:16',
    texts = {},
    outroEnabled = true,
    outroBrandText = '',
    config = {},
    outputDir = null,
    onProgress = null,
}) {
    const startedAt = Date.now();
    const mergedCfg = {
        ...MEMORY_ZOOM_COLLAGE_MANIFEST,
        ...config,
        transition: {
            ...MEMORY_ZOOM_COLLAGE_MANIFEST.transition,
            ...(config.transition || {}),
        },
        background: {
            ...MEMORY_ZOOM_COLLAGE_MANIFEST.background,
            ...(config.background || {}),
        },
        outro: {
            ...MEMORY_ZOOM_COLLAGE_MANIFEST.outro,
            ...(config.outro || {}),
            enabled: outroEnabled !== false,
        },
    };

    const validFiles = (Array.isArray(files) ? files : []).filter((f) => f && f.path && fs.existsSync(f.path));
    if (validFiles.length < 2) {
        throw new Error('Memory Zoom Collage requires 10 uploaded photographs (at least 2 for testing).');
    }

    // Pad to 10 if fewer than 10 were supplied during quick tests; slice to 10 normally
    const photos = [];
    for (let i = 0; i < mergedCfg.requiredImages; i++) {
        photos.push(validFiles[i % validFiles.length]);
    }

    const dim = ASPECT_DIMENSIONS[aspectRatio] || ASPECT_DIMENSIONS['9:16'];
    const W = dim.width;
    const H = dim.height;
    const fps = mergedCfg.fps || 30;
    const transDur = Number(mergedCfg.transition.duration) || 0.5;
    const startScale = Number(mergedCfg.transition.startScale) || 1.0;
    const endScale = Number(mergedCfg.transition.endScale) || 0.25;
    const scaleDelta = Number((startScale - endScale).toFixed(4)); // 0.75
    const bgZoomMax = Number(mergedCfg.background.zoom) || 1.08;
    const positions = mergedCfg.transition.positions || ['top-right', 'bottom-left', 'bottom-right', 'top-left'];
    const openingDur = Number(mergedCfg.openingDuration) || 0.5;
    const segDurations = mergedCfg.segmentDurations || [1.0, 1.5, 1.5, 1.5, 1.5, 1.5, 1.0, 1.5, 1.0];
    const outroDur = mergedCfg.outro.enabled ? (Number(mergedCfg.outro.duration) || 4.0) : 0;

    const line1 = texts?.line1 !== undefined ? String(texts.line1) : 'my 2026';
    const line2 = texts?.line2 !== undefined ? String(texts.line2) : 'in pictures';
    const brandText = String(outroBrandText || texts?.brandText || '').trim();

    const outDir = outputDir || path.join(os.tmpdir(), 'zerolens-memory-zoom');
    fs.mkdirSync(outDir, { recursive: true });
    const segDir = path.join(outDir, `mzc_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`);
    fs.mkdirSync(segDir, { recursive: true });

    const fontfile = resolveFontFile();
    const segmentPaths = [];
    const totalSteps = 1 + (photos.length - 1) + (outroDur > 0 ? 1 : 0);
    let completedSteps = 0;

    const bumpProgress = (label) => {
        completedSteps += 1;
        const pct = Math.min(88, 10 + Math.round((completedSteps / totalSteps) * 76));
        onProgress?.(pct, label);
    };

    try {
        // ── SEGMENT 0 (0.0s – 0.5s): White canvas + Photo 1 large & centered (using pad) ──
        onProgress?.(8, 'Rendering opening white-canvas frame...');
        const openPath = path.join(segDir, 'seg_00_open.mp4');
        const openFitW = Math.round(W * 0.86);
        const openFitH = Math.round(H * 0.86);
        const openFilter = [
            `scale=${openFitW}:${openFitH}:force_original_aspect_ratio=decrease`,
            `pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=white`,
            'setsar=1',
            `fps=${fps}`,
            'format=yuv420p',
        ].join(',');

        await runFfmpeg([
            '-y',
            '-loop', '1',
            '-t', String(openingDur),
            '-i', photos[0].path,
            '-vf', openFilter,
            '-c:v', 'libx264',
            '-preset', 'veryfast',
            '-crf', '20',
            '-pix_fmt', 'yuv420p',
            '-an',
            openPath,
        ], 45000);
        segmentPaths.push(openPath);
        bumpProgress('Rendered opening frame (1/11)...');

        // ── SEGMENTS 1..9 (0.5s – 12.5s): Background zoompan + Shrinking Previous Photo Overlay ──
        // Smoothstep easing expressions (commas escaped for FFmpeg filtergraph):
        // p = min(1, t / transDur)
        // e = p * p * (3 - 2 * p)
        // scale = 1.0 - 0.75 * e
        const pExpr = `min(1\\,t/${transDur})`;
        const eExpr = `(${pExpr}*${pExpr}*(3-2*${pExpr}))`;
        const scaleExpr = `(${startScale}-${scaleDelta}*${eExpr})`;

        for (let i = 0; i < photos.length - 1; i++) {
            const prevPhoto = photos[i];
            const nextPhoto = photos[i + 1];
            const segDur = segDurations[i] || 1.5;
            const segFrames = Math.max(15, Math.round(segDur * fps));
            const posName = positions[i % positions.length];
            const { cx, cy } = cornerTargetCenter(posName, W, H);
            const segPath = path.join(segDir, `seg_${String(i + 1).padStart(2, '0')}.mp4`);

            // Input 0: nextPhoto (background cover-fit + subtle 100% -> 108% zoompan)
            // Input 1: prevPhoto (preserve aspect ratio, sharp rectangular edges, shrink 100% -> 25%, move to corner)
            const bgScaleW = Math.round(W * 1.12);
            const bgScaleH = Math.round(H * 1.12);
            const zoomStep = Number(((bgZoomMax - 1.0) / segFrames).toFixed(6));

            const filterComplex = [
                // Background: cover-fit crop + smooth zoompan 1.0 -> 1.08
                `[0:v]scale=${bgScaleW}:${bgScaleH}:force_original_aspect_ratio=increase,crop=${bgScaleW}:${bgScaleH},zoompan=z='min(${bgZoomMax}\\,1+${zoomStep}*on)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${segFrames}:s=${W}x${H}:fps=${fps},setsar=1,setpts=PTS-STARTPTS,format=yuv420p[bg]`,
                // Foreground inset: fit inside WxH preserving original aspect ratio first, then dynamically shrink with even dimensions
                `[1:v]scale=${W}:${H}:force_original_aspect_ratio=decrease,setsar=1,fps=${fps},setpts=PTS-STARTPTS,scale=w='max(2\\,trunc(iw*${scaleExpr}/2)*2)':h='max(2\\,trunc(ih*${scaleExpr}/2)*2)':eval=frame,format=yuva420p[fg]`,
                // Overlay: interpolate center from canvas center (W/2, H/2) to corner center (cx, cy) using smoothstep
                `[bg][fg]overlay=x='(W-w)/2+(${cx}-W/2)*${eExpr}':y='(H-h)/2+(${cy}-H/2)*${eExpr}':shortest=1,format=yuv420p[vout]`,
            ].join(';');

            await runFfmpeg([
                '-y',
                '-i', nextPhoto.path,
                '-loop', '1',
                '-t', String(segDur),
                '-r', String(fps),
                '-i', prevPhoto.path,
                '-filter_complex', filterComplex,
                '-map', '[vout]',
                '-t', String(segDur),
                '-c:v', 'libx264',
                '-preset', 'veryfast',
                '-crf', '20',
                '-pix_fmt', 'yuv420p',
                '-an',
                segPath,
            ], 60000);

            segmentPaths.push(segPath);
            bumpProgress(`Rendered transition ${i + 1}/9 (${posName})...`);
        }

        // ── SEGMENT 10 (12.5s – 16.5s): Darkened Final Photo Outro + Optional Branding ──
        if (outroDur > 0) {
            const outroPath = path.join(segDir, 'seg_10_outro.mp4');
            const finalPhoto = photos[photos.length - 1];
            const outroFrames = Math.round(outroDur * fps);
            const fadeOutStart = Math.max(0.5, Number((outroDur - 0.8).toFixed(2)));
            const darkenDur = 1.2;

            const outroFilters = [
                `scale=${Math.round(W * 1.08)}:${Math.round(H * 1.08)}:force_original_aspect_ratio=increase`,
                `crop=${Math.round(W * 1.08)}:${Math.round(H * 1.08)}`,
                `zoompan=z='min(1.06\\,1+0.06*on/${outroFrames})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${outroFrames}:s=${W}x${H}:fps=${fps}`,
                'setsar=1',
                'setpts=PTS-STARTPTS',
                // Gradually darken final photo smoothly over first 1.2s
                `eq=brightness='max(-0.38\\,-0.38*min(1\\,t/${darkenDur}))':eval=frame`,
            ];

            const cleanBrand = escapeDrawtext(brandText);
            if (cleanBrand) {
                const fontPart = fontfile ? `fontfile='${fontfile}':` : '';
                outroFilters.push(
                    `drawtext=${fontPart}text='${cleanBrand}':x=(w-text_w)/2:y=(h-text_h)/2:fontsize=${Math.round(W * 0.062)}:fontcolor=white:shadowcolor=black@0.7:shadowx=2:shadowy=2:alpha='min(1\\,max(0\\,(t-0.6)/0.6))'`
                );
            }

            outroFilters.push(`fade=t=out:st=${fadeOutStart}:d=0.8`);
            outroFilters.push('format=yuv420p');

            await runFfmpeg([
                '-y',
                '-i', finalPhoto.path,
                '-vf', outroFilters.join(','),
                '-t', String(outroDur),
                '-c:v', 'libx264',
                '-preset', 'veryfast',
                '-crf', '20',
                '-pix_fmt', 'yuv420p',
                '-an',
                outroPath,
            ], 60000);

            segmentPaths.push(outroPath);
            bumpProgress('Rendered darkened outro...');
        }

        // ── FINAL CONCAT + PERSISTENT STATIONARY TEXT + OPTIONAL AUDIO MUX ──
        onProgress?.(92, 'Compositing stationary text & encoding final MP4...', 'encoding');
        const concatListPath = path.join(segDir, 'concat.txt');
        fs.writeFileSync(
            concatListPath,
            segmentPaths.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'),
            'utf8'
        );

        const mainEndSec = Number((openingDur + segDurations.reduce((a, b) => a + b, 0)).toFixed(2));
        const totalDurationSec = Number((mainEndSec + outroDur).toFixed(2));

        const textFilters = [];
        const cleanLine1 = escapeDrawtext(line1);
        const cleanLine2 = escapeDrawtext(line2);
        const fontPart = fontfile ? `fontfile='${fontfile}':` : '';
        const fontSize1 = Math.round(W * 0.072);
        const fontSize2 = Math.round(W * 0.056);

        if (cleanLine1) {
            textFilters.push(
                `drawtext=${fontPart}text='${cleanLine1}':x=(w-text_w)/2:y=${Math.round(H * 0.455)}:fontsize=${fontSize1}:fontcolor=white:shadowcolor=black@0.75:shadowx=3:shadowy=3:enable='lt(t\\,${mainEndSec})'`
            );
        }
        if (cleanLine2) {
            textFilters.push(
                `drawtext=${fontPart}text='${cleanLine2}':x=(w-text_w)/2:y=${Math.round(H * 0.455 + fontSize1 * 1.18)}:fontsize=${fontSize2}:fontcolor=white:shadowcolor=black@0.75:shadowx=3:shadowy=3:enable='lt(t\\,${mainEndSec})'`
            );
        }

        const filename = `memory_zoom_collage_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.mp4`;
        const outputPath = path.join(outDir, filename);
        const hasAudio = Boolean(audioPath && fs.existsSync(audioPath));

        const finalArgs = [
            '-y',
            '-f', 'concat',
            '-safe', '0',
            '-i', concatListPath,
        ];

        if (hasAudio) {
            finalArgs.push('-i', audioPath);
        }

        if (textFilters.length > 0) {
            finalArgs.push('-vf', textFilters.join(','));
        }

        finalArgs.push(
            '-map', '0:v:0',
            '-c:v', 'libx264',
            '-preset', 'veryfast',
            '-crf', '20',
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

        await runFfmpeg(finalArgs, 90000);

        return {
            outputPath,
            filename,
            mediaType: 'video',
            durationSec: totalDurationSec,
            renderTimeMs: Date.now() - startedAt,
        };
    } finally {
        try {
            if (fs.existsSync(segDir)) {
                fs.rmSync(segDir, { recursive: true, force: true });
            }
        } catch (_) {}
    }
}
