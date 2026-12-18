import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import zlib from 'zlib';
import {
    MEMORY_GRID_YEAR_RECAP_CONFIG,
    getDefaultMemoryGridAssetPaths,
} from './memoryGridYearRecapConfig.js';
import { COLOR_GRADE_PRESETS } from './hybridTemplateRenderer.js';

const execFileAsync = promisify(execFile);

export { MEMORY_GRID_YEAR_RECAP_CONFIG };

// ── Pure-Node Minimal RGBA PNG Writer (for crisp anti-aliased Instagram icon) ──

function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
        crc ^= buf[i];
        for (let k = 0; k < 8; k++) {
            crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
        }
    }
    return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcInput = Buffer.concat([typeBuf, data]);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(crcInput), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodeRgbaPng(width, height, rgba) {
    const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 6; // RGBA
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

    const stride = width * 4;
    const raw = Buffer.alloc((stride + 1) * height);
    for (let y = 0; y < height; y++) {
        const rowStart = y * (stride + 1);
        raw[rowStart] = 0; // filter: none
        rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
    }

    const compressed = zlib.deflateSync(raw, { level: 6 });
    return Buffer.concat([
        signature,
        pngChunk('IHDR', ihdr),
        pngChunk('IDAT', compressed),
        pngChunk('IEND', Buffer.alloc(0)),
    ]);
}

/**
 * Generates crisp anti-aliased Instagram glyph PNGs (white + pink-purple gradient)
 * using signed distance fields (SDF) so zero external image/SVG tooling is required.
 */
function generateInstagramIconPngs(workDir, size = 136) {
    const whiteRgba = Buffer.alloc(size * size * 4);
    const gradRgba = Buffer.alloc(size * size * 4);
    const aa = 2.2 / size;

    const smoothstep = (edge0, edge1, x) => {
        const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
        return t * t * (3 - 2 * t);
    };

    const sdRoundedBox = (px, py, bx, by, r) => {
        const qx = Math.abs(px) - bx + r;
        const qy = Math.abs(py) - by + r;
        return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
    };

    for (let y = 0; y < size; y++) {
        const ny = ((y + 0.5) / size) * 2 - 1; // [-1, 1]
        for (let x = 0; x < size; x++) {
            const nx = ((x + 0.5) / size) * 2 - 1; // [-1, 1]

            // Outer rounded-square stroke
            const dBox = Math.abs(sdRoundedBox(nx, ny, 0.78, 0.78, 0.24)) - 0.072;
            // Center lens ring
            const dRing = Math.abs(Math.hypot(nx, ny) - 0.36) - 0.070;
            // Top-right flash dot
            const dDot = Math.hypot(nx - 0.44, ny + 0.44) - 0.092;

            const d = Math.min(dBox, dRing, dDot);
            const alpha = Math.round((1 - smoothstep(-aa, aa, d)) * 255);
            const idx = (y * size + x) * 4;

            // Pure white icon
            whiteRgba[idx] = 255;
            whiteRgba[idx + 1] = 255;
            whiteRgba[idx + 2] = 255;
            whiteRgba[idx + 3] = alpha;

            // Pink -> Magenta -> Purple gradient (bottom-left to top-right)
            const g = Math.max(0, Math.min(1, ((nx + 1) * 0.5 + (1 - (ny + 1) * 0.5)) * 0.5));
            let r;
            let gr;
            let b;
            if (g < 0.5) {
                const k = g * 2;
                // #FF2E93 (255,46,147) -> #D62976 (214,41,118) -> #C13584 (193,53,132)
                r = Math.round(255 + (214 - 255) * k);
                gr = Math.round(78 + (41 - 78) * k);
                b = Math.round(166 + (152 - 166) * k);
            } else {
                const k = (g - 0.5) * 2;
                // #D62976 -> #833AB4 (131,58,180)
                r = Math.round(214 + (142 - 214) * k);
                gr = Math.round(41 + (58 - 41) * k);
                b = Math.round(152 + (235 - 152) * k);
            }
            gradRgba[idx] = r;
            gradRgba[idx + 1] = gr;
            gradRgba[idx + 2] = b;
            gradRgba[idx + 3] = alpha;
        }
    }

    const whitePath = path.join(workDir, 'ig_icon_white.png');
    const gradPath = path.join(workDir, 'ig_icon_gradient.png');
    fs.writeFileSync(whitePath, encodeRgbaPng(size, size, whiteRgba));
    fs.writeFileSync(gradPath, encodeRgbaPng(size, size, gradRgba));
    return { whitePath, gradPath };
}

// ── Font & FFmpeg Helpers ─────────────────────────────────────────────────────

function formatFfmpegFontPath(p) {
    return p.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:');
}

function resolveFontFile() {
    const projectCandidates = [
        path.resolve(process.cwd(), 'public', 'fonts', 'Montserrat-Bold.ttf'),
        path.resolve(process.cwd(), 'public', 'fonts', 'Inter-Bold.ttf'),
    ];
    for (const p of projectCandidates) {
        if (fs.existsSync(p)) return formatFfmpegFontPath(p);
    }
    const candidates = process.platform === 'win32'
        ? [
            'C:/Windows/Fonts/segoeuib.ttf',
            'C:/Windows/Fonts/arialbd.ttf',
            'C:/Windows/Fonts/arial.ttf',
        ]
        : [
            '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
            '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
            '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
        ];
    for (const p of candidates) {
        if (fs.existsSync(p)) {
            return formatFfmpegFontPath(p);
        }
    }
    const fallback = path.resolve(process.cwd(), 'public', 'fonts', 'Montserrat.ttf');
    return fs.existsSync(fallback) ? formatFfmpegFontPath(fallback) : null;
}

// Keep user punctuation and Unicode out of the filter graph parser.
function writeCaption(dir, name, text) {
    const value = String(text || '').replace(/[\r\n\0]/g, ' ').trim().slice(0, 60);
    if (!value) return null;
    const file = path.join(dir, name + '.txt');
    fs.writeFileSync(file, value);
    return formatFfmpegFontPath(file);
}

function isLightHexColor(hex = '#FFFFFF') {
    const clean = String(hex || '').replace('#', '').trim();
    if (clean.length !== 6) return false;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return luma > 140;
}

function normalizeColorForFfmpeg(hex = '#FFFFFF') {
    const clean = String(hex || '#FFFFFF').trim();
    if (/^#[0-9a-fA-F]{6}$/.test(clean)) return `0x${clean.slice(1)}`;
    if (/^0x[0-9a-fA-F]{6}$/i.test(clean)) return clean;
    return '0xFFFFFF';
}

async function runFfmpeg(args, timeoutMs = 240000) {
    try {
        await execFileAsync(process.env.REELS_FFMPEG_PATH || 'ffmpeg', args, {
            timeout: timeoutMs,
            maxBuffer: 32 * 1024 * 1024,
            windowsHide: true,
        });
    } catch (err) {
        const timedOut = err.killed && err.signal === 'SIGTERM';
        console.error('[MemoryGrid] encoder failed', {
            code: err.code, signal: err.signal, timedOut,
            detail: String(err.stderr || '').slice(-800).replace(/[^ ]+\/(?:[^ ]+\/)*[^ ]+/g, '[file]'),
        });
        throw new Error(timedOut ? 'Memory Grid exceeded the render time limit.'
            : 'Memory Grid could not encode the slideshow. Check that your photos and soundtrack open correctly.');
    }
}

/**
 * Resolves the 18 slot photos from user uploads + default gallery assets.
 *
 * Preview assets are only for previews. Fill short selections using the user's photos.
 */
export function resolveMemoryGridPhotos(files = [], config = MEMORY_GRID_YEAR_RECAP_CONFIG, { allowDefaultOnly = false } = {}) {
    const validUserFiles = (Array.isArray(files) ? files : []).filter((f) => f && f.path && fs.existsSync(f.path));
    const emptyFramePath = path.join(config.defaultAssetsDir, 'empty_frame.jpg');
    const allDefaultAssets = getDefaultMemoryGridAssetPaths(config).map((a) => (fs.existsSync(a.path) ? a : { ...a, path: emptyFramePath, isEmptyFrame: true }));
    const defaultAssets = allDefaultAssets.filter((a) => fs.existsSync(a.path));

    if (validUserFiles.length === 0) {
        if (!allowDefaultOnly) {
            throw new Error(`Memory Grid – Year Recap requires at least ${config.minUserImages} photos.`);
        }
        if (defaultAssets.length === 0) {
            throw new Error('Default Memory Grid placeholder assets not found.');
        }
        // Keep slot positions stable; missing default files are skipped per group at render time.
        return allDefaultAssets;
    }

    if (validUserFiles.length < config.minUserImages) {
        throw new Error(`Memory Grid – Year Recap requires at least ${config.minUserImages} photos.`);
    }

    if (validUserFiles.length === 6) {
        const resolved = new Array(config.defaultPhotoCount);
        for (let g = 0; g < config.groups.length; g++) {
            const indices = config.groups[g].photoIndices || [];
            indices.forEach((slotIdx, pos) => {
                if (pos === indices.length - 1) {
                    resolved[slotIdx] = validUserFiles[g]; // Final settled photo for group g
                } else {
                    resolved[slotIdx] = validUserFiles[(g + pos + 1) % 6];
                }
            });
        }
        return resolved.map((item, i) => item || validUserFiles[i % 6]);
    }

    const resolved = new Array(config.defaultPhotoCount);
    // The picker presents groups in playback order. The config uses legacy asset indices.
    // When cycling a partial selection, avoid showing the same settled photo twice.
    const settled = new Set();
    let cursor = 0;
    for (const group of config.groups) {
        const last = group.photoIndices.at(-1);
        for (const index of group.photoIndices) {
            let photo = validUserFiles[cursor++ % validUserFiles.length];
            if (index === last) {
                if (settled.has(photo)) photo = validUserFiles.find(item => !settled.has(item)) || photo;
                settled.add(photo);
            }
            resolved[index] = photo;
        }
    }
    return resolved;
}

/**
 * Pure FFmpeg filter_complex renderer for "Memory Grid – Year Recap".
 * Zero generative AI calls. Same rendering pipeline powers both template previews and user exports.
 */
export async function renderMemoryGridYearRecap({
    files = [],
    audioPath = null,
    grade = 'original',
    texts = {},
    outroEnabled = true,
    outroBrandText = '',
    backgroundColor = null,
    sfxEnabled = null,
    allowDefaultOnly = false,
    configOverrides = {},
    outputDir = null,
    onProgress = null,
} = {}) {
    const startedAt = Date.now();
    const config = {
        ...MEMORY_GRID_YEAR_RECAP_CONFIG,
        ...configOverrides,
        foreground: {
            ...MEMORY_GRID_YEAR_RECAP_CONFIG.foreground,
            ...(configOverrides.foreground || {}),
        },
        settled: {
            ...MEMORY_GRID_YEAR_RECAP_CONFIG.settled,
            ...(configOverrides.settled || {}),
        },
        groupTimings: {
            ...MEMORY_GRID_YEAR_RECAP_CONFIG.groupTimings,
            ...(configOverrides.groupTimings || {}),
        },
        monthLabels: {
            ...MEMORY_GRID_YEAR_RECAP_CONFIG.monthLabels,
            ...(configOverrides.monthLabels || {}),
        },
        headerText: {
            ...MEMORY_GRID_YEAR_RECAP_CONFIG.headerText,
            ...(configOverrides.headerText || {}),
        },
        outro: {
            ...MEMORY_GRID_YEAR_RECAP_CONFIG.outro,
            ...(configOverrides.outro || {}),
        },
        audio: {
            ...MEMORY_GRID_YEAR_RECAP_CONFIG.audio,
            ...(configOverrides.audio || {}),
        },
        encoding: {
            ...MEMORY_GRID_YEAR_RECAP_CONFIG.encoding,
            ...(configOverrides.encoding || {}),
        },
        groups: Array.isArray(configOverrides.groups)
            ? configOverrides.groups
            : MEMORY_GRID_YEAR_RECAP_CONFIG.groups,
    };

    const photos = resolveMemoryGridPhotos(files, config, { allowDefaultOnly });
    const W = config.width;
    const H = config.height;
    const fps = config.fps;
    const totalDur = Number(config.duration);
    const bgHex = backgroundColor || config.backgroundColor || '#FFFFFF';
    const bgFfmpegColor = normalizeColorForFfmpeg(bgHex);
    const lightBg = isLightHexColor(bgHex);
    const useOutro = outroEnabled !== false && config.outro.enabled !== false;
    const useSfx = sfxEnabled !== null ? Boolean(sfxEnabled) : Boolean(config.audio.sfxEnabled);
    const gradeFilter = COLOR_GRADE_PRESETS[grade]?.filter || null;

    const rawUsername = String(
        outroBrandText ||
        texts?.username ||
        texts?.brandText ||
        config.outro.defaultUsername ||
        ''
    ).trim();
    const rawSubtext = String(texts?.subtext || config.outro.defaultSubtext || '').trim();
    const rawHeaderText = String(
        texts?.headerText ??
        texts?.title ??
        config.headerText?.defaultText ??
        'my year 2026'
    ).trim();
    const showHeaderText = config.headerText?.enabled !== false && Boolean(rawHeaderText);
    const showMonthLabels = config.monthLabels.enabled !== false;

    const outDir = outputDir || path.join(os.tmpdir(), 'zerolens-memory-grid');
    fs.mkdirSync(outDir, { recursive: true });
    const workDir = path.join(outDir, `mg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`);
    fs.mkdirSync(workDir, { recursive: true });

    try {
        onProgress?.(12, 'Preparing photos and animation timeline...');

        const fgW = config.foreground.width;
        const fgH = config.foreground.height;
        const fgX = config.foreground.x;
        const fgY = config.foreground.y;
        const popStartW = Math.round((fgW * (config.foreground.popScaleStart || 0.96)) / 2) * 2;
        const popStartH = Math.round((fgH * (config.foreground.popScaleStart || 0.96)) / 2) * 2;
        const popDur = Number(config.foreground.popDuration || 0.08);
        const setW = config.settled.width;
        const setH = config.settled.height;
        const gt = config.groupTimings;
        const easeExpr = config.easing.toFfmpegExpr;

        const ffmpegInputs = [];
        const filterParts = [];

        // Base canvas (1080x1920 @ 30fps, 12.2s)
        filterParts.push(`color=c=${bgFfmpegColor}:s=${W}x${H}:r=${fps}:d=${totalDur},format=rgba[v_base]`);
        let prevLabel = '[v_base]';
        let inputIdx = 0;

        // Track SFX cue timestamps
        const shutterTimes = [];
        const whooshTimes = [];
        const fontfile = resolveFontFile();
        const fontPart = fontfile ? `fontfile='${fontfile}':` : '';
        const labelColor = lightBg ? config.monthLabels.colorOnLight : config.monthLabels.colorOnDark;

        // Small header text ("my year 2026") on the canvas above the top row
        if (showHeaderText) {
            const cleanHeader = writeCaption(workDir, 'header', rawHeaderText);
            const headerColor = lightBg ? config.headerText.colorOnLight : config.headerText.colorOnDark;
            const headerFade = Number(config.headerText.fadeDuration || 0.3);
            filterParts.push(
                `${prevLabel}drawtext=${fontPart}expansion=none:textfile='${cleanHeader}':x=(w-text_w)/2:y=${config.headerText.y}:fontsize=${config.headerText.fontSize}:fontcolor=${headerColor}:alpha='clip(t/${headerFade},0,1)'[v_header]`
            );
            prevLabel = '[v_header]';
        }

        // Build all 6 groups in strict chronological + z-layer order.
        // Each group's photos (e.g. 5 per group) swap continuously while shrinking & flying back
        // along one shared easeOutCubic trajectory from foreground (1000x750) to its grid slot (480x360).
        for (let gIdx = 0; gIdx < config.groups.length; gIdx++) {
            const group = config.groups[gIdx];
            const t0 = Number(group.start);
            const t1 = Number(group.end);
            const groupPhotoIndices = Array.isArray(group.photoIndices) ? group.photoIndices : [];
            const count = groupPhotoIndices.length;

            const holdDur = Number(gt.holdBeforeMove ?? 0.10);
            const moveStart = Number((t0 + holdDur).toFixed(3));
            const moveDur = Math.max(0.3, Number((t1 - moveStart).toFixed(3)));
            const fadeInDur = Number(gt.fadeInDuration ?? 0.05);

            // Compute swap timestamps evenly across moveDur (or from config.groupTimings.swapFractions)
            const fracs = Array.isArray(gt.swapFractions) && gt.swapFractions.length === count - 1
                ? gt.swapFractions
                : Array.from({ length: Math.max(0, count - 1) }, (_, k) => (k + 1) / count);
            const splitTimes = fracs.map((f) => Number((moveStart + moveDur * Number(f)).toFixed(3)));

            // Global easeOutCubic trajectory shared by all photos in this group
            const globalP = `clip((t-${moveStart})/${moveDur},0,1)`;
            const globalE = easeExpr(globalP);
            const xExpr = `${fgX}+(${group.slot.x}-${fgX})*${globalE}`;
            const yExpr = `${fgY}+(${group.slot.y}-${fgY})*${globalE}`;

            shutterTimes.push(t0, ...splitTimes);
            whooshTimes.push(moveStart);

            for (let sIdx = 0; sIdx < count; sIdx++) {
                const isFirst = sIdx === 0;
                const isLast = sIdx === count - 1;
                const start = isFirst ? t0 : splitTimes[sIdx - 1];
                const end = isLast ? totalDur : splitTimes[sIdx];
                // Freeze each fifth image once its entrance finishes.
                const frames = Math.ceil(((isLast ? t1 : end) - start) * fps) + 2;
                const enableExpr = isLast ? `gte(t,${start})` : `between(t,${start},${end})`;
                const photo = photos[groupPhotoIndices[sIdx]];

                const inIdx = inputIdx++;
                ffmpegInputs.push('-threads', '1', '-framerate', String(fps), '-i', photo.path);

                // Fade and retime the fixed-size frame before resizing. FFmpeg 7 rejects size changes at fade.
                const localGlobalT = 't';
                const localP = `clip((${localGlobalT}-${moveStart})/${moveDur},0,1)`;
                const localE = easeExpr(localP);

                const chain = [
                    `[${inIdx}:v]scale=${fgW}:${fgH}:force_original_aspect_ratio=increase:flags=lanczos`,
                    `crop=${fgW}:${fgH}`,
                    'setsar=1',
                    ...(gradeFilter ? [gradeFilter] : []),
                    'format=yuva420p',
                    // Repeat a single cropped frame instead of decoding a high-res JPEG per tick.
                    `loop=loop=${frames - 1}:size=1:start=0,trim=end_frame=${frames},setpts=N/(${fps}*TB)`,
                    ...(isFirst ? [`fade=t=in:st=0:d=${fadeInDur}:alpha=1`] : []),
                    `setpts=PTS+${start}/TB`,
                    `scale=w='max(2,trunc((${fgW}+(${setW}-${fgW})*${localE})/2)*2)':h='max(2,trunc((${fgH}+(${setH}-${fgH})*${localE})/2)*2)':eval=frame:flags=bilinear[g${gIdx}_s${sIdx}]`,
                ].join(',');
                filterParts.push(chain);

                filterParts.push(
                    `${prevLabel}[g${gIdx}_s${sIdx}]overlay=x='${xExpr}':y='${yExpr}':eval=frame:eof_action=${isLast ? 'repeat' : 'pass'}:enable='${enableExpr}'[v_g${gIdx}_s${sIdx}]`
                );
                prevLabel = `[v_g${gIdx}_s${sIdx}]`;
            }

            // Draw this group's month label right after its settled slot so later foreground photos stay strictly above it
            if (showMonthLabels) {
                const labelText = writeCaption(workDir, 'month' + gIdx, String(group.label || '').replace(/–/g, '-'));
                const labelFadeStart = Number(Math.max(0, group.end - 0.14).toFixed(3));
                const labelFadeDur = Number(config.monthLabels.fadeDuration || 0.18);
                const xPos = `${group.slot.x}+(${setW}-text_w)/2`;
                const yPos = `${group.slot.y + config.monthLabels.offsetY}`;
                filterParts.push(
                    `${prevLabel}drawtext=${fontPart}expansion=none:textfile='${labelText}':x=${xPos}:y=${yPos}:fontsize=${config.monthLabels.fontSize}:fontcolor=${labelColor}:alpha='clip((t-${labelFadeStart})/${labelFadeDur},0,1)':enable='gte(t,${labelFadeStart})'[v_g${gIdx}_lbl]`
                );
                prevLabel = `[v_g${gIdx}_lbl]`;
            }
        }

        // ── Outro (8.0–8.4s dark scrim, 8.4–12.2s animated Instagram icon + editable username) ──
        if (useOutro) {
            const outro = config.outro;
            const scrimAlpha = Number(outro.overlayOpacity || 0.72);
            filterParts.push(
                `color=c=black@${scrimAlpha}:s=${W}x${H}:r=${fps}:d=${totalDur},format=rgba,fade=t=in:st=${outro.overlayStart}:d=${outro.overlayFadeDuration}:alpha=1[outro_scrim]`
            );
            filterParts.push(
                `${prevLabel}[outro_scrim]overlay=0:0:enable='gte(t,${outro.overlayStart})'[v_scrim]`
            );
            prevLabel = '[v_scrim]';

            // Generate crisp white + pink-purple gradient Instagram icons
            const iconSize = Number(outro.iconSize || 136);
            const { whitePath, gradPath } = generateInstagramIconPngs(workDir, iconSize);
            const whiteIconIn = inputIdx++;
            const gradIconIn = inputIdx++;
            ffmpegInputs.push('-threads', '1', '-loop', '1', '-t', String(totalDur), '-i', whitePath);
            ffmpegInputs.push('-threads', '1', '-loop', '1', '-t', String(totalDur), '-i', gradPath);

            const iconX = Math.round((W - iconSize) / 2);
            const glideE = easeExpr(`clip((t-${outro.contentStart})/${outro.iconGlideDuration},0,1)`);
            const iconYExpr = `${outro.iconY + outro.iconGlideDistance}-${outro.iconGlideDistance}*${glideE}`;

            // White icon fades in at 8.4s
            filterParts.push(
                `[${whiteIconIn}:v]fps=${fps},format=rgba,fade=t=in:st=${outro.contentStart}:d=${outro.contentFadeDuration}:alpha=1[ig_white]`
            );
            filterParts.push(
                `${prevLabel}[ig_white]overlay=x=${iconX}:y='${iconYExpr}':eval=frame:enable='gte(t,${outro.contentStart})'[v_ig_white]`
            );
            prevLabel = '[v_ig_white]';

            // Pink-purple gradient icon smoothly animates in and back out (white -> gradient -> white)
            filterParts.push(
                `[${gradIconIn}:v]fps=${fps},format=rgba,fade=t=in:st=${outro.gradientInStart}:d=${outro.gradientInDuration}:alpha=1,fade=t=out:st=${outro.gradientOutStart}:d=${outro.gradientOutDuration}:alpha=1[ig_grad]`
            );
            filterParts.push(
                `${prevLabel}[ig_grad]overlay=x=${iconX}:y='${iconYExpr}':eval=frame:enable='between(t,${outro.gradientInStart},${outro.gradientOutStart + outro.gradientOutDuration + 0.1})'[v_ig_grad]`
            );
            prevLabel = '[v_ig_grad]';

            // Editable username & optional custom branding subtext
            const outroTextFilters = [];
            const cleanUsername = writeCaption(workDir, 'username', rawUsername);
            const textStart = Number((outro.contentStart + 0.14).toFixed(3));
            if (cleanUsername) {
                outroTextFilters.push(
                    `drawtext=${fontPart}expansion=none:textfile='${cleanUsername}':x=(w-text_w)/2:y=${outro.usernameY}:fontsize=${outro.usernameFontSize}:fontcolor=white:shadowcolor=black@0.65:shadowx=0:shadowy=3:alpha='clip((t-${textStart})/${outro.contentFadeDuration},0,1)':enable='gte(t,${textStart})'`
                );
            }
            const cleanSubtext = writeCaption(workDir, 'subtext', rawSubtext);
            if (cleanSubtext) {
                const subStart = Number((textStart + 0.16).toFixed(3));
                outroTextFilters.push(
                    `drawtext=${fontPart}expansion=none:textfile='${cleanSubtext}':x=(w-text_w)/2:y=${outro.subtextY}:fontsize=${outro.subtextFontSize}:fontcolor=#E4E4E7:shadowcolor=black@0.55:shadowx=0:shadowy=2:alpha='clip((t-${subStart})/${outro.contentFadeDuration},0,1)':enable='gte(t,${subStart})'`
                );
            }
            if (outroTextFilters.length > 0) {
                filterParts.push(`${prevLabel}${outroTextFilters.join(',')}[v_outro_txt]`);
                prevLabel = '[v_outro_txt]';
            }
        }

        // Final video pixel format (strict yuv420p TV range for universal H.264 compatibility)
        filterParts.push(`${prevLabel}scale=in_range=full:out_range=tv,format=${config.encoding.pixelFormat}[v_final]`);

        // ── Audio Pipeline (No default music; optional user music + subtle shutter & movement SFX) ──
        const hasUserMusic = Boolean(audioPath && fs.existsSync(audioPath));
        let musicIn = null;
        if (hasUserMusic) {
            musicIn = inputIdx++;
            ffmpegInputs.push('-stream_loop', '-1', '-t', String(totalDur), '-i', audioPath);
        }

        const audioMixLabels = [];
        // Base silent bed so total audio duration always matches 12.2s exactly
        filterParts.push(`anullsrc=r=44100:cl=stereo,atrim=0:${totalDur}[a_silence]`);
        audioMixLabels.push('[a_silence]');

        if (useSfx) {
            const shutterVol = Number(config.audio.shutterVolume ?? 0.14);
            const whooshVol = Number(config.audio.whooshVolume ?? 0.10);

            // Subtle camera shutter click pulses at each foreground photo entrance
            shutterTimes.forEach((sec, idx) => {
                const ms = Math.max(0, Math.round(sec * 1000));
                filterParts.push(
                    `aevalsrc=exprs='exp(-t*130)*(0.55*sin(2*PI*1650*t)+0.45*sin(2*PI*3200*t))':s=44100:d=0.045,aformat=channel_layouts=stereo,volume=${shutterVol},adelay=${ms}|${ms}[a_sh_${idx}]`
                );
                audioMixLabels.push(`[a_sh_${idx}]`);
            });

            // Subtle soft movement whoosh when the 3rd photo glides into its grid slot
            whooshTimes.forEach((sec, idx) => {
                const ms = Math.max(0, Math.round(sec * 1000));
                filterParts.push(
                    `anoisesrc=c=pink:r=44100:d=0.22,bandpass=f=900:width_type=h:w=700,afade=t=in:st=0:d=0.04,afade=t=out:st=0.06:d=0.16,aformat=channel_layouts=stereo,volume=${whooshVol},adelay=${ms}|${ms}[a_wh_${idx}]`
                );
                audioMixLabels.push(`[a_wh_${idx}]`);
            });
        }

        if (hasUserMusic && musicIn !== null) {
            const musicVol = Number(config.audio.musicVolume ?? 0.85);
            const fadeOutDur = Number(config.audio.fadeOutDuration ?? 0.8);
            const fadeOutSt = Math.max(0, Number((totalDur - fadeOutDur).toFixed(2)));
            filterParts.push(
                `[${musicIn}:a]atrim=0:${totalDur},asetpts=PTS-STARTPTS,aformat=sample_rates=44100:channel_layouts=stereo,volume=${musicVol},afade=t=out:st=${fadeOutSt}:d=${fadeOutDur}[a_music]`
            );
            audioMixLabels.push('[a_music]');
        }

        if (audioMixLabels.length > 1) {
            filterParts.push(
                `${audioMixLabels.join('')}amix=inputs=${audioMixLabels.length}:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95[a_final]`
            );
        } else {
            filterParts.push('[a_silence]anull[a_final]');
        }

        const graphPath = path.join(workDir, 'grid.ffscript');
        await fs.promises.writeFile(graphPath, filterParts.join(';\n'));

        const filename = `memory_grid_year_recap_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.mp4`;
        const outputPath = path.join(outDir, filename);

        onProgress?.(40, 'Rendering Memory Grid collage & animations...');

        const ffmpegArgs = [
            '-y', '-hide_banner', '-loglevel', 'error', '-nostdin',
            ...ffmpegInputs,
            '-filter_complex_threads', '1', '-filter_complex_script', graphPath,
            '-map', '[v_final]',
            '-map', '[a_final]',
            '-c:v', config.encoding.codec, '-threads', '2',
            '-preset', config.encoding.preset,
            '-profile:v', config.encoding.profile,
            '-level', config.encoding.level,
            '-crf', String(config.encoding.crf),
            '-pix_fmt', config.encoding.pixelFormat,
            '-r', String(fps),
            '-c:a', config.encoding.audioCodec,
            '-b:a', config.encoding.audioBitrate,
            ...(config.encoding.faststart ? ['-movflags', '+faststart'] : []),
            '-t', String(totalDur),
            outputPath,
        ];

        await runFfmpeg(ffmpegArgs, 300000);
        console.info('[MemoryGrid] encoded', { count: files.length, renderMs: Date.now() - startedAt });
        onProgress?.(92, 'Finalizing HD MP4 export...', 'encoding');

        return {
            outputPath,
            filename,
            mediaType: 'video',
            durationSec: totalDur,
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
