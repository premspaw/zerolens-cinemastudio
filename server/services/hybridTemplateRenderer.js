import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';

const execFileAsync = promisify(execFile);

/**
 * Pro Color Grade presets built with deterministic FFmpeg eq/colorbalance/curves filters.
 * Zero AI cost, instant execution, consistent filmic look.
 */
export const COLOR_GRADE_PRESETS = {
    original: {
        id: 'original',
        label: 'Original',
        filter: null,
    },
    teal_orange: {
        id: 'teal_orange',
        label: 'Teal & Orange',
        filter: 'eq=contrast=1.12:saturation=1.22:brightness=0.01,colorbalance=rs=0.04:gs=-0.02:bs=-0.06:rm=0.05:gm=0.01:bm=-0.04:rh=0.06:gh=0.02:bh=-0.05',
    },
    kodak_warm: {
        id: 'kodak_warm',
        label: 'Kodak Warm Film',
        filter: 'eq=contrast=1.08:saturation=1.15:brightness=0.02,colorbalance=rs=0.06:gs=0.02:bs=-0.05:rm=0.04:gm=0.02:bm=-0.03:rh=0.05:gh=0.03:bh=-0.02',
    },
    moody_noir: {
        id: 'moody_noir',
        label: 'Moody Dark',
        filter: 'eq=contrast=1.22:saturation=0.72:brightness=-0.05,colorbalance=rs=-0.03:gs=0.01:bs=0.05:rm=-0.02:gm=0.0:bm=0.03',
    },
    bw_editorial: {
        id: 'bw_editorial',
        label: 'B&W Editorial',
        filter: 'hue=s=0,eq=contrast=1.25:brightness=0.01',
    },
    crisp_pop: {
        id: 'crisp_pop',
        label: 'Crisp Reel Pop',
        filter: 'eq=contrast=1.14:saturation=1.28:brightness=0.02,unsharp=5:5:0.7:5:5:0.0',
    },
};

/**
 * Built-in viral Instagram editing template presets (Non-AI & Hybrid).
 * Used both as ready-to-use templates and as engine recipes for Admin-created templates.
 */
export const HYBRID_EDIT_PRESETS = {
    parallax_3d_frozen: {
        id: 'parallax_3d_frozen',
        title: '3D Frozen-Time Parallax',
        subtitle: 'Upload one photo for a five-second parallax video with separate subject and background motion.',
        category: 'editing_tips',
        media_type: 'video',
        engine_mode: 'hybrid',
        credit_cost: 4,
        ai_credit_cost: 0,
        aspect_ratio: '9:16',
        duration: '5s',
        default_grade: 'original',
        min_slots: 1,
        max_slots: 1,
        accept: 'image/*',
        slots: [
            { key: 'slot_1', label: 'Your Photo', required: true, accept: 'image/*' },
        ],
        default_texts: {},
        text_fields: [],
    },
    memory_grid_year_recap: {
        id: 'memory_grid_year_recap',
        title: 'Memory Grid – Year Recap',
        subtitle: 'Add 6–30 photos (5 per group) for a rapid 9:16 year-in-review 2×3 collage (12.2s)',
        category: 'editing_tips',
        media_type: 'video',
        engine_mode: 'non_ai',
        credit_cost: 0,
        ai_credit_cost: 0,
        aspect_ratio: '9:16',
        duration: '12.2s',
        default_grade: 'original',
        min_slots: 6,
        max_slots: 30,
        accept: 'image/*',
        slots: [
            'JAN–FEB', 'MAR–APR', 'MAY–JUN', 'JUL–AUG', 'SEP–OCT', 'NOV–DEC',
        ].flatMap((month, gIdx) =>
            [1, 2, 3, 4, 5].map((num, pIdx) => ({
                key: `slot_${gIdx * 5 + pIdx + 1}`,
                label: num === 5 ? `${month} 5 (Final)` : `${month} ${num}`,
                required: gIdx * 5 + pIdx < 6,
                accept: 'image/*',
            }))
        ),
        default_texts: {
            headerText: 'my year 2026',
        },
        text_fields: [
            { key: 'headerText', label: 'Small Top Title', placeholder: 'e.g. my year 2026' },
        ],
    },
    infinite_memory_zoom: {
        id: 'infinite_memory_zoom',
        title: 'Infinite Memory Zoom',
        subtitle: 'Add 10 photos for a smooth continuous directional zoom-out video (16.5s)',
        category: 'editing_tips',
        media_type: 'video',
        engine_mode: 'non_ai',
        credit_cost: 0,
        ai_credit_cost: 0,
        aspect_ratio: '4:3',
        duration: '12.4s',
        default_grade: 'original',
        min_slots: 10,
        max_slots: 10,
        accept: 'image/*',
        slots: Array.from({ length: 10 }, (_, i) => ({
            key: `slot_${i + 1}`,
            label: `Photo ${i + 1}`,
            required: true,
            accept: 'image/*',
        })),
        default_texts: {
            line1: 'my year',
            line2: 'in pictures',
        },
        text_fields: [
            { key: 'line1', label: 'Tagline Line 1', placeholder: 'my year' },
            { key: 'line2', label: 'Tagline Line 2', placeholder: 'in pictures' },
        ],
    },
    memory_zoom_collage: {
        id: 'memory_zoom_collage',
        title: 'Memory Zoom Collage',
        subtitle: 'Add 10 photos for a smooth picture-in-picture zoom collage (16.5s)',
        category: 'editing_tips',
        media_type: 'video',
        engine_mode: 'non_ai',
        credit_cost: 0,
        ai_credit_cost: 0,
        aspect_ratio: '9:16',
        duration: '16.5s',
        default_grade: 'original',
        min_slots: 10,
        max_slots: 10,
        accept: 'image/*',
        slots: Array.from({ length: 10 }, (_, i) => ({
            key: `slot_${i + 1}`,
            label: `Photo ${i + 1}`,
            required: true,
            accept: 'image/*',
        })),
        default_texts: {
            line1: 'my year',
            line2: 'in pictures',
        },
        text_fields: [
            { key: 'line1', label: 'Tagline Line 1', placeholder: 'my year' },
            { key: 'line2', label: 'Tagline Line 2', placeholder: 'in pictures' },
        ],
    },
    infinite_photo_zoom: {
        id: 'infinite_photo_zoom',
        title: 'Infinite Keyframe Photo Zoom',
        subtitle: 'Viral nested photo zoom — each next photo pops inside the frame & zooms in',
        category: 'editing_tips',
        media_type: 'video',
        engine_mode: 'non_ai',
        credit_cost: 0,
        ai_credit_cost: 2,
        aspect_ratio: '9:16',
        duration: '8s',
        default_grade: 'crisp_pop',
        min_slots: 2,
        max_slots: 6,
        accept: 'image/*',
        slots: [
            { key: 'slot_1', label: 'Photo 1 (Start)', required: true, accept: 'image/*' },
            { key: 'slot_2', label: 'Photo 2 (Zoom Target 1)', required: true, accept: 'image/*' },
            { key: 'slot_3', label: 'Photo 3 (Zoom Target 2)', required: false, accept: 'image/*' },
            { key: 'slot_4', label: 'Photo 4 (Zoom Target 3)', required: false, accept: 'image/*' },
            { key: 'slot_5', label: 'Photo 5 (Zoom Target 4)', required: false, accept: 'image/*' },
            { key: 'slot_6', label: 'Photo 6 (Finale)', required: false, accept: 'image/*' },
        ],
        default_texts: {
            headline: '',
            subtext: '',
        },
        text_fields: [
            { key: 'headline', label: 'Optional Top Title', placeholder: 'Leave blank for clean full-screen zoom' },
            { key: 'subtext', label: 'Optional Bottom Caption', placeholder: 'e.g. Keyframe Zoom Trend' },
        ],
    },
    cinematic_grade_reel: {
        id: 'cinematic_grade_reel',
        title: 'Cinematic Film Grade Reel',
        subtitle: 'Pro LUT grade + 2.35:1 cinema bars + optional AI relight',
        category: 'editing_tips',
        media_type: 'video',
        engine_mode: 'hybrid',
        credit_cost: 0,
        ai_credit_cost: 2,
        aspect_ratio: '9:16',
        duration: '6s',
        default_grade: 'teal_orange',
        min_slots: 1,
        max_slots: 1,
        accept: 'image/*,video/*',
        slots: [
            { key: 'hero', label: 'Your Photo or Video Clip', required: true, accept: 'image/*,video/*' },
        ],
        default_texts: {
            headline: 'CINEMA MODE',
            subtext: 'Teal & Orange • 24fps Look',
        },
        text_fields: [
            { key: 'headline', label: 'Cinema Title', placeholder: 'e.g. CINEMA MODE' },
            { key: 'subtext', label: 'Bottom Subtitle', placeholder: 'e.g. Shot on Phone' },
        ],
        ai_enhance_prompt: 'Enhance this photo with dramatic cinematic film lighting, crisp studio detail, natural skin tones, and rich depth of field while strictly preserving the exact subject, pose, and composition.',
    },
    editorial_photo_edit: {
        id: 'editorial_photo_edit',
        title: 'Editorial Poster Photo Edit',
        subtitle: 'Instant magazine frame + film grade + optional AI studio polish',
        category: 'editing_tips',
        media_type: 'image',
        engine_mode: 'hybrid',
        credit_cost: 0,
        ai_credit_cost: 1.5,
        aspect_ratio: '9:16',
        duration: null,
        default_grade: 'kodak_warm',
        min_slots: 1,
        max_slots: 1,
        accept: 'image/*',
        slots: [
            { key: 'hero', label: 'Your Photo', required: true, accept: 'image/*' },
        ],
        default_texts: {
            headline: 'VISUAL DIARY',
            subtext: 'EDITION 01 • ZERO LENS',
        },
        text_fields: [
            { key: 'headline', label: 'Magazine Headline', placeholder: 'e.g. VISUAL DIARY' },
            { key: 'subtext', label: 'Bottom Tagline', placeholder: 'e.g. EDITION 01' },
        ],
        ai_enhance_prompt: 'Retouch this photograph into a high-fashion editorial magazine cover shot with crisp lighting, clean background depth, and rich Kodak film texture while preserving the exact person and composition.',
    },
};

export function getPresetById(presetId) {
    if (!presetId) return null;
    return HYBRID_EDIT_PRESETS[String(presetId).trim()] || null;
}

export function listHybridEditPresets() {
    return Object.values(HYBRID_EDIT_PRESETS);
}

/**
 * Find a usable bold TTF font on Windows or Linux for FFmpeg drawtext.
 */
function resolveDrawtextFontFile() {
    const candidates = process.platform === 'win32'
        ? [
            'C:/Windows/Fonts/arialbd.ttf',
            'C:/Windows/Fonts/segoeuib.ttf',
            'C:/Windows/Fonts/arial.ttf',
            'C:/Windows/Fonts/impact.ttf',
        ]
        : [
            '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
            '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
            '/usr/share/fonts/TTF/DejaVuSans-Bold.ttf',
            '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
        ];

    for (const p of candidates) {
        if (fs.existsSync(p)) {
            // FFmpeg filtergraph requires escaping drive-letter colon on Windows: C\:/Windows/Fonts/...
            return p.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:');
        }
    }
    return null;
}

/**
 * Escape text safely for FFmpeg drawtext filter.
 */
function escapeDrawtext(raw = '') {
    return String(raw || '')
        .replace(/[^\x20-\x7E]/g, '') // Keep ASCII safe for system fonts (strips emojis that render as boxes)
        .trim()
        .slice(0, 64)
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/:/g, '\\:')
        .replace(/%/g, '\\%')
        .replace(/\[/g, '\\[')
        .replace(/\]/g, '\\]')
        .replace(/,/g, '\\,')
        .replace(/;/g, '\\;');
}

function buildDrawtextFilter({
    text,
    y = '140',
    x = '(w-text_w)/2',
    fontsize = 64,
    fontcolor = 'white',
    box = true,
    boxcolor = 'black@0.65',
    boxborderw = 22,
    enable = null,
}) {
    const clean = escapeDrawtext(text);
    if (!clean) return null;
    const fontfile = resolveDrawtextFontFile();
    const parts = [
        fontfile ? `fontfile='${fontfile}'` : null,
        `text='${clean}'`,
        `x=${x}`,
        `y=${y}`,
        `fontsize=${fontsize}`,
        `fontcolor=${fontcolor}`,
        'shadowcolor=black@0.6',
        'shadowx=2',
        'shadowy=2',
        box ? `box=1:boxcolor=${boxcolor}:boxborderw=${boxborderw}` : null,
        enable ? `enable='${enable}'` : null,
    ].filter(Boolean);
    return `drawtext=${parts.join(':')}`;
}

function isImagePath(filePath, mimeType = '') {
    if (String(mimeType).toLowerCase().startsWith('image/')) return true;
    return /\.(png|jpe?g|webp|bmp|avif|tiff?)$/i.test(String(filePath || ''));
}

function buildNormalizeClipChain({
    inputIdx,
    isImage,
    width = 1080,
    height = 1920,
    fps = 30,
    durationSec = 2.5,
    zoomDirection = 'in',
    gradeFilter = null,
}) {
    const frames = Math.max(15, Math.round(durationSec * fps));
    const parts = [];

    if (isImage) {
        // Upscale slightly first so zoompan is buttery smooth and fills 1080x1920 with zero black bars
        parts.push(`scale=${Math.round(width * 1.15)}:${Math.round(height * 1.15)}:force_original_aspect_ratio=increase`);
        parts.push(`crop=${Math.round(width * 1.15)}:${Math.round(height * 1.15)}`);
        if (zoomDirection === 'out') {
            parts.push(
                `zoompan=z='max(1.0,1.12-0.12*on/${frames})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`
            );
        } else if (zoomDirection === 'none') {
            parts.push(`scale=${width}:${height},fps=${fps}`);
        } else {
            parts.push(
                `zoompan=z='min(1.12,1.0+0.12*on/${frames})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`
            );
        }
    } else {
        parts.push(`scale=${width}:${height}:force_original_aspect_ratio=increase`);
        parts.push(`crop=${width}:${height}`);
        parts.push(`fps=${fps}`);
    }

    parts.push('setsar=1');
    parts.push('setpts=PTS-STARTPTS');
    parts.push('format=yuv420p');
    if (gradeFilter) {
        parts.push(gradeFilter);
    }

    return `[${inputIdx}:v]${parts.join(',')}`;
}

async function runFfmpeg(args, timeoutMs = 120000) {
    try {
        await execFileAsync('ffmpeg', args, {
            timeout: timeoutMs,
            maxBuffer: 16 * 1024 * 1024,
            windowsHide: true,
        });
    } catch (err) {
        const stderr = err?.stderr ? String(err.stderr).slice(-900) : err?.message;
        throw new Error(`FFmpeg render failed: ${stderr}`);
    }
}

/**
 * Main deterministic FFmpeg renderer for Non-AI & Hybrid editing templates.
 *
 * @param {Object} options
 * @param {string} options.presetId - Preset ID from HYBRID_EDIT_PRESETS
 * @param {Array<{path: string, mimeType?: string, slotKey?: string}>} options.files - Local paths to user media
 * @param {Object} [options.texts] - Text overrides ({ headline, subtext, beforeLabel, afterLabel, topLabel, bottomLabel })
 * @param {string} [options.grade] - Color grade ID from COLOR_GRADE_PRESETS
 * @param {number} [options.durationPerSlide] - Seconds per slide for beat_photo_dump (default 2.0)
 * @param {string} [options.outputDir] - Directory to write rendered output
 * @returns {Promise<{outputPath: string, filename: string, mediaType: 'video'|'image', durationSec: number|null, renderTimeMs: number}>}
 */
export async function renderHybridTemplate({
    presetId,
    files = [],
    texts = {},
    grade = null,
    durationPerSlide = 2.0,
    outputDir = null,
}) {
    const startedAt = Date.now();
    const preset = getPresetById(presetId) || HYBRID_EDIT_PRESETS.infinite_photo_zoom;
    const validFiles = (Array.isArray(files) ? files : []).filter((f) => f && f.path && fs.existsSync(f.path));

    if (validFiles.length < preset.min_slots) {
        throw new Error(
            `"${preset.title}" needs at least ${preset.min_slots} ${preset.min_slots === 1 ? 'file' : 'files'} (received ${validFiles.length}).`
        );
    }

    const outDir = outputDir || path.join(os.tmpdir(), 'zerolens-hybrid-templates');
    fs.mkdirSync(outDir, { recursive: true });

    const gradeKey = grade && COLOR_GRADE_PRESETS[grade] ? grade : preset.default_grade || 'original';
    const gradeFilter = COLOR_GRADE_PRESETS[gradeKey]?.filter || null;
    const mergedTexts = { ...(preset.default_texts || {}), ...(texts || {}) };

    const uniqueId = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    // ── PRESET 5: Editorial Poster Photo Edit (Output: Crisp 1080x1920 PNG) ──
    if (preset.id === 'editorial_photo_edit') {
        const hero = validFiles[0];
        const filename = `template_photo_${uniqueId}.png`;
        const outputPath = path.join(outDir, filename);

        const filters = [
            'scale=960:1440:force_original_aspect_ratio=increase',
            'crop=960:1440',
            gradeFilter,
            // Clean off-white editorial gallery frame around the photo (1080x1920)
            'pad=1080:1920:(ow-iw)/2:180:color=#F4F1EA',
            // Crisp hairline border around inner frame
            'drawbox=x=58:y=178:w=964:h=1444:color=#141414@0.85:t=3',
            buildDrawtextFilter({
                text: mergedTexts.headline || 'VISUAL DIARY',
                y: '68',
                fontsize: 68,
                fontcolor: '#111111',
                box: false,
            }),
            buildDrawtextFilter({
                text: mergedTexts.subtext || 'EDITION 01',
                y: '1705',
                fontsize: 34,
                fontcolor: '#3A3A3A',
                box: false,
            }),
        ].filter(Boolean);

        const args = [
            '-y',
            '-i', hero.path,
            '-vf', filters.join(','),
            '-frames:v', '1',
            outputPath,
        ];

        await runFfmpeg(args, 45000);
        return {
            outputPath,
            filename,
            mediaType: 'image',
            durationSec: null,
            renderTimeMs: Date.now() - startedAt,
        };
    }

    // ── VIDEO PRESETS (Output: 1080x1920 30fps H.264 MP4) ──
    const filename = `template_reel_${uniqueId}.mp4`;
    const outputPath = path.join(outDir, filename);
    const fps = 30;
    const args = ['-y'];
    let filterComplex = '';
    let finalVideoLabel = 'vout';
    let totalDurationSec = 6;

    if (preset.id === 'infinite_photo_zoom') {
        // Viral Infinite Keyframe Photo Zoom:
        // Each step i places a mini framed Photo[i+1] inside Photo[i] at an alternating focal spot,
        // holds briefly on beat, then eases smoothly (exponential smoothstep zoom) straight into Photo[i+1].
        const photos = validFiles.slice(0, 6);
        const stepDur = Math.max(1.2, Math.min(3.0, Number(durationPerSlide) || 1.7));
        const holdFrames = Math.max(6, Math.round(fps * 0.32));
        const totalStepFrames = Math.max(holdFrames + 18, Math.round(stepDur * fps));
        const zoomFrames = totalStepFrames - holdFrames;
        const finalHoldSec = 1.4;
        const finalHoldFrames = Math.round(finalHoldSec * fps);

        // Mini-photo scale factor S=3.6 => 300x534 mini frame inside 1080x1920
        const zoomMax = 3.6;
        const miniW = Math.round(1080 / zoomMax); // 300
        const miniH = Math.round(1920 / zoomMax); // 533
        const invDenom = Number((1 - 1 / zoomMax).toFixed(6)); // 0.722222

        // Alternating focal anchor points across the 9:16 frame
        const anchors = [
            { ax: 0.72, ay: 0.28 }, // upper-right
            { ax: 0.24, ay: 0.66 }, // lower-left
            { ax: 0.70, ay: 0.68 }, // lower-right
            { ax: 0.26, ay: 0.30 }, // upper-left
            { ax: 0.50, ay: 0.48 }, // dead center
        ];

        photos.forEach((f) => {
            args.push('-i', f.path);
        });

        const filterParts = [];
        // Normalize every uploaded photo to crisp 1080x1920 (+ optional color grade)
        photos.forEach((_, idx) => {
            const norm = [
                'scale=1080:1920:force_original_aspect_ratio=increase',
                'crop=1080:1920',
                'setsar=1',
                gradeFilter,
                'format=rgba',
            ].filter(Boolean);
            filterParts.push(`[${idx}:v]${norm.join(',')}[p${idx}]`);
        });

        const segLabels = [];
        const numTransitions = photos.length - 1;

        for (let i = 0; i < numTransitions; i++) {
            const anchor = anchors[i % anchors.length];
            const px = Math.round(anchor.ax * (1080 - miniW));
            const py = Math.round(anchor.ay * (1920 - miniH));

            // Split current photo if it's needed again? No, we can split all p_k up front cleanly!
            // Actually, p[i] is used once as base (step i) and once as mini (step i-1), so split p[1..N-2].
            const baseRef = i === 0 ? `p0` : `p${i}_base`;
            const nextRef = i === numTransitions - 1 ? `p${i + 1}_mini` : `p${i + 1}_mini`;

            // Build mini framed inset (crisp white border around the target photo)
            const innerW = miniW - 12;
            const innerH = miniH - 12;
            filterParts.push(
                `[${nextRef}]scale=${innerW}:${innerH}:force_original_aspect_ratio=increase,crop=${innerW}:${innerH},pad=${miniW}:${miniH}:6:6:color=white[mini${i}]`
            );
            // Composite base + mini inset
            filterParts.push(
                `[${baseRef}][mini${i}]overlay=${px}:${py}:format=auto,format=yuv420p[comp${i}]`
            );

            // Eased exponential keyframe zoom into (px, py, miniW, miniH):
            // p = clamp((on - holdFrames) / zoomFrames, 0, 1)
            // e = p*p*(3 - 2*p)
            // z = pow(zoomMax, e)
            // x = px * (1 - 1/z) / (1 - 1/zoomMax)
            // y = py * (1 - 1/z) / (1 - 1/zoomMax)
            const pExpr = `min(1\\,max(0\\,(on-${holdFrames})/${zoomFrames}))`;
            const eExpr = `(${pExpr}*${pExpr}*(3-2*${pExpr}))`;
            const zExpr = `pow(${zoomMax}\\,${eExpr})`;
            const xExpr = `${px}*(1-1/zoom)/${invDenom}`;
            const yExpr = `${py}*(1-1/zoom)/${invDenom}`;

            filterParts.push(
                `[comp${i}]zoompan=z='${zExpr}':x='${xExpr}':y='${yExpr}':d=${totalStepFrames}:s=1080x1920:fps=${fps},setsar=1,setpts=PTS-STARTPTS,format=yuv420p[seg${i}]`
            );
            segLabels.push(`[seg${i}]`);
        }

        // Insert split filters right after normalization so every p[1..N-1] has both _mini and _base
        const splitParts = [];
        for (let k = 1; k < photos.length; k++) {
            splitParts.push(`[p${k}]split=2[p${k}_mini][p${k}_base]`);
        }
        // Final landing hold on the last photo (subtle settle zoom 1.04 -> 1.0)
        const lastIdx = photos.length - 1;
        filterParts.push(
            `[p${lastIdx}_base]scale=1188:2112:force_original_aspect_ratio=increase,crop=1188:2112,zoompan=z='max(1.0,1.04-0.04*on/${finalHoldFrames})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${finalHoldFrames}:s=1080x1920:fps=${fps},setsar=1,setpts=PTS-STARTPTS,format=yuv420p[seg_end]`
        );
        segLabels.push('[seg_end]');

        // Place splitParts right after the N normalization entries
        const orderedFilters = [
            ...filterParts.slice(0, photos.length),
            ...splitParts,
            ...filterParts.slice(photos.length),
        ];

        const overlays = [
            buildDrawtextFilter({
                text: mergedTexts.headline,
                y: '140',
                fontsize: 60,
                fontcolor: 'white',
                boxcolor: 'black@0.65',
                boxborderw: 20,
            }),
            buildDrawtextFilter({
                text: mergedTexts.subtext,
                y: '1720',
                fontsize: 36,
                fontcolor: '#D5FF40',
                boxcolor: 'black@0.65',
                boxborderw: 16,
            }),
        ].filter(Boolean);

        const overlayChain = overlays.length ? `,${overlays.join(',')}` : '';
        orderedFilters.push(
            `${segLabels.join('')}concat=n=${segLabels.length}:v=1:a=0${overlayChain}[${finalVideoLabel}]`
        );

        filterComplex = orderedFilters.join(';');
        totalDurationSec = Number((numTransitions * stepDur + finalHoldSec).toFixed(2));
    } else if (preset.id === 'before_after_wipe') {
        const beforeFile = validFiles[0];
        const afterFile = validFiles[1];
        const beforeIsImg = isImagePath(beforeFile.path, beforeFile.mimeType);
        const afterIsImg = isImagePath(afterFile.path, afterFile.mimeType);
        const segDur = 3.5;
        const xfadeDur = 1.0;
        const offset = 2.0;
        totalDurationSec = segDur * 2 - xfadeDur;

        if (beforeIsImg) args.push('-loop', '1', '-t', String(segDur), '-i', beforeFile.path);
        else args.push('-stream_loop', '-1', '-t', String(segDur), '-i', beforeFile.path);

        if (afterIsImg) args.push('-loop', '1', '-t', String(segDur), '-i', afterFile.path);
        else args.push('-stream_loop', '-1', '-t', String(segDur), '-i', afterFile.path);

        const v0 = buildNormalizeClipChain({
            inputIdx: 0,
            isImage: beforeIsImg,
            fps,
            durationSec: segDur,
            zoomDirection: 'none',
            gradeFilter: null,
        });
        const v1 = buildNormalizeClipChain({
            inputIdx: 1,
            isImage: afterIsImg,
            fps,
            durationSec: segDur,
            zoomDirection: 'none',
            gradeFilter,
        });

        const beforeBadge = buildDrawtextFilter({
            text: mergedTexts.beforeLabel || 'BEFORE',
            x: '64',
            y: '1640',
            fontsize: 46,
            fontcolor: 'white',
            boxcolor: 'black@0.75',
            boxborderw: 18,
            enable: `lt(t,${offset + xfadeDur * 0.5})`,
        });
        const afterBadge = buildDrawtextFilter({
            text: mergedTexts.afterLabel || 'AFTER',
            x: 'w-text_w-64',
            y: '1640',
            fontsize: 46,
            fontcolor: '#0C0C0E',
            boxcolor: '#D5FF40@0.95',
            boxborderw: 18,
            enable: `gte(t,${offset + xfadeDur * 0.4})`,
        });
        const headlineDraw = buildDrawtextFilter({
            text: mergedTexts.headline,
            y: '150',
            fontsize: 62,
            fontcolor: 'white',
            boxcolor: 'black@0.7',
            boxborderw: 22,
        });

        const postFilters = [beforeBadge, afterBadge, headlineDraw].filter(Boolean);
        const postChain = postFilters.length ? `,${postFilters.join(',')}` : '';

        filterComplex = [
            `${v0}[v0]`,
            `${v1}[v1]`,
            `[v0][v1]xfade=transition=wiperight:duration=${xfadeDur}:offset=${offset}${postChain}[${finalVideoLabel}]`,
        ].join(';');
    } else if (preset.id === 'split_screen_tips') {
        const topFile = validFiles[0];
        const bottomFile = validFiles[1];
        const topIsImg = isImagePath(topFile.path, topFile.mimeType);
        const bottomIsImg = isImagePath(bottomFile.path, bottomFile.mimeType);
        totalDurationSec = 5.5;

        if (topIsImg) args.push('-i', topFile.path);
        else args.push('-stream_loop', '-1', '-t', String(totalDurationSec), '-i', topFile.path);

        if (bottomIsImg) args.push('-i', bottomFile.path);
        else args.push('-stream_loop', '-1', '-t', String(totalDurationSec), '-i', bottomFile.path);

        const topChain = buildNormalizeClipChain({
            inputIdx: 0,
            isImage: topIsImg,
            width: 1080,
            height: 960,
            fps,
            durationSec: totalDurationSec,
            zoomDirection: 'in',
            gradeFilter: null,
        });
        const bottomChain = buildNormalizeClipChain({
            inputIdx: 1,
            isImage: bottomIsImg,
            width: 1080,
            height: 960,
            fps,
            durationSec: totalDurationSec,
            zoomDirection: 'out',
            gradeFilter,
        });

        const postFilters = [
            // Crisp white divider bar across center
            'drawbox=x=0:y=956:w=1080:h=8:color=white@0.95:t=fill',
            buildDrawtextFilter({
                text: mergedTexts.headline,
                y: '80',
                fontsize: 58,
                fontcolor: '#0C0C0E',
                boxcolor: '#D5FF40@0.95',
                boxborderw: 20,
            }),
            buildDrawtextFilter({
                text: mergedTexts.topLabel || 'MISTAKE',
                x: '56',
                y: '860',
                fontsize: 40,
                fontcolor: 'white',
                boxcolor: '#DC2626@0.9',
                boxborderw: 14,
            }),
            buildDrawtextFilter({
                text: mergedTexts.bottomLabel || 'PRO EDIT',
                x: '56',
                y: '1010',
                fontsize: 40,
                fontcolor: '#0C0C0E',
                boxcolor: '#22C55E@0.95',
                boxborderw: 14,
            }),
        ].filter(Boolean);

        filterComplex = [
            `${topChain}[vtop]`,
            `${bottomChain}[vbot]`,
            `[vtop][vbot]vstack=inputs=2,${postFilters.join(',')}[${finalVideoLabel}]`,
        ].join(';');
    } else if (preset.id === 'cinematic_grade_reel') {
        const hero = validFiles[0];
        const heroIsImg = isImagePath(hero.path, hero.mimeType);
        totalDurationSec = 5.5;

        if (heroIsImg) args.push('-i', hero.path);
        else args.push('-stream_loop', '-1', '-t', String(totalDurationSec), '-i', hero.path);

        const baseChain = buildNormalizeClipChain({
            inputIdx: 0,
            isImage: heroIsImg,
            fps,
            durationSec: totalDurationSec,
            zoomDirection: 'in',
            gradeFilter,
        });

        const postFilters = [
            // Cinematic top & bottom letterbox bars
            'drawbox=x=0:y=0:w=1080:h=240:color=black@1.0:t=fill',
            'drawbox=x=0:y=1680:w=1080:h=240:color=black@1.0:t=fill',
            buildDrawtextFilter({
                text: mergedTexts.headline,
                y: '100',
                fontsize: 56,
                fontcolor: 'white',
                box: false,
            }),
            buildDrawtextFilter({
                text: mergedTexts.subtext,
                y: '1770',
                fontsize: 34,
                fontcolor: '#D5FF40',
                box: false,
            }),
        ].filter(Boolean);

        filterComplex = `${baseChain},${postFilters.join(',')}[${finalVideoLabel}]`;
    } else {
        // Default: beat_photo_dump (2 to 6 photos/clips with alternating Ken Burns zoom + xfade beat cuts)
        const clips = validFiles.slice(0, 6);
        const slideDur = Math.max(1.2, Math.min(4.0, Number(durationPerSlide) || 2.0));
        const xfadeDur = Math.min(0.45, slideDur * 0.25);
        const transitions = ['fade', 'wipeleft', 'smoothleft', 'dissolve', 'wiperight'];

        clips.forEach((f) => {
            const img = isImagePath(f.path, f.mimeType);
            if (img) args.push('-i', f.path);
            else args.push('-stream_loop', '-1', '-t', String(slideDur), '-i', f.path);
        });

        const filterParts = [];
        clips.forEach((f, idx) => {
            const img = isImagePath(f.path, f.mimeType);
            const chain = buildNormalizeClipChain({
                inputIdx: idx,
                isImage: img,
                fps,
                durationSec: slideDur,
                zoomDirection: idx % 2 === 0 ? 'in' : 'out',
                gradeFilter,
            });
            filterParts.push(`${chain}[v${idx}]`);
        });

        let prevLabel = 'v0';
        for (let i = 1; i < clips.length; i++) {
            const offset = Number((i * (slideDur - xfadeDur)).toFixed(3));
            const trans = transitions[(i - 1) % transitions.length];
            const nextLabel = i === clips.length - 1 ? 'vmerged' : `vx${i}`;
            filterParts.push(
                `[${prevLabel}][v${i}]xfade=transition=${trans}:duration=${xfadeDur}:offset=${offset}[${nextLabel}]`
            );
            prevLabel = nextLabel;
        }
        if (clips.length === 1) {
            prevLabel = 'v0';
        }

        totalDurationSec = Number((clips.length * slideDur - Math.max(0, clips.length - 1) * xfadeDur).toFixed(2));

        const overlays = [
            buildDrawtextFilter({
                text: mergedTexts.headline,
                y: '150',
                fontsize: 64,
                fontcolor: 'white',
                boxcolor: 'black@0.65',
                boxborderw: 22,
            }),
            buildDrawtextFilter({
                text: mergedTexts.subtext,
                y: '1720',
                fontsize: 36,
                fontcolor: '#D5FF40',
                boxcolor: 'black@0.65',
                boxborderw: 16,
            }),
        ].filter(Boolean);

        if (overlays.length) {
            filterParts.push(`[${prevLabel}]${overlays.join(',')}[${finalVideoLabel}]`);
        } else {
            finalVideoLabel = prevLabel;
        }

        filterComplex = filterParts.join(';');
    }

    args.push(
        '-filter_complex', filterComplex,
        '-map', `[${finalVideoLabel}]`,
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-crf', '21',
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        '-an',
        outputPath
    );

    await runFfmpeg(args, 120000);

    return {
        outputPath,
        filename,
        mediaType: 'video',
        durationSec: totalDurationSec,
        renderTimeMs: Date.now() - startedAt,
    };
}
