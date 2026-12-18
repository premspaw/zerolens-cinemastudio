import path from 'path';

/**
 * Separated animation & layout configuration for "Memory Grid – Year Recap".
 * Timings, coordinates, image dimensions, easing curves, colors, and audio defaults
 * can all be edited here without modifying the FFmpeg rendering pipeline.
 */
export const MEMORY_GRID_YEAR_RECAP_CONFIG = {
    id: 'memory_grid_year_recap',
    name: 'Memory Grid – Year Recap',
    engine: 'ffmpeg',
    version: '1.0.0',

    // Video output spec
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    fps: 30,
    duration: 12.2,

    // Canvas background: '#FFFFFF' (clean white gallery canvas) or '#242424' (dark studio)
    backgroundColor: '#FFFFFF',
    darkBackgroundColor: '#242424',

    // Asset constraints (5 photos per group x 6 groups = 30 default photos)
    defaultPhotoCount: 30,
    photosPerGroup: 5,
    minUserImages: 6,
    maxUserImages: 30,
    defaultAssetsDir: path.resolve(process.cwd(), 'public', 'templates', 'memory-grid-demo'),

    // Image dimensions (strict 4:3 cover crop, never stretched)
    foreground: {
        width: 1000,
        height: 750,
        // Centered on 1080x1920
        x: 40,
        y: 585,
        popScaleStart: 0.96,
        popDuration: 0.08,
    },
    settled: {
        width: 480,
        height: 360,
    },

    // Easing curve definition (cubic ease-out: 1 - (1 - t)^3)
    easing: {
        name: 'easeOutCubic',
        // Returns an FFmpeg expression for easeOutCubic(p) given a normalized progress expression pExpr in [0, 1]
        toFfmpegExpr(pExpr) {
            return `(1-pow(1-(${pExpr}),3))`;
        },
    },

    // Relative timing splits within each group's [start, end] window.
    // All 5 photos swap continuously (1 -> 2 -> 3 -> 4 -> 5) while shrinking & flying back into the grid slot.
    groupTimings: {
        holdBeforeMove: 0.10, // Brief foreground hold at 1000x750 before shrink/fly-back starts
        swapFractions: [0.20, 0.40, 0.60, 0.80],
        fadeInDuration: 0.05,
    },

    // Six photo groups (5 images per group -> 2 columns x 3 rows final collage)
    groups: [
        {
            index: 1,
            label: 'JAN–FEB',
            position: 'top-left',
            start: 0.0,
            end: 1.3,
            slot: { x: 48, y: 280 },
            photoIndices: [0, 18, 1, 19, 2],
        },
        {
            index: 2,
            label: 'MAR–APR',
            position: 'top-right',
            start: 1.3,
            end: 2.7,
            slot: { x: 552, y: 280 },
            photoIndices: [3, 20, 4, 21, 5],
        },
        {
            index: 3,
            label: 'MAY–JUN',
            position: 'middle-left',
            start: 2.7,
            end: 4.0,
            slot: { x: 48, y: 740 },
            photoIndices: [6, 22, 7, 23, 8],
        },
        {
            index: 4,
            label: 'JUL–AUG',
            position: 'middle-right',
            start: 4.0,
            end: 5.3,
            slot: { x: 552, y: 740 },
            photoIndices: [9, 24, 10, 25, 11],
        },
        {
            index: 5,
            label: 'SEP–OCT',
            position: 'bottom-left',
            start: 5.3,
            end: 6.6,
            slot: { x: 48, y: 1200 },
            photoIndices: [12, 26, 13, 27, 14],
        },
        {
            index: 6,
            label: 'NOV–DEC',
            position: 'bottom-right',
            start: 6.6,
            end: 8.0,
            slot: { x: 552, y: 1200 },
            photoIndices: [15, 28, 16, 29, 17],
        },
    ],

    // Small header text above the collage (e.g. "my year 2026")
    headerText: {
        enabled: true,
        defaultText: 'my year 2026',
        fontSize: 28,
        y: 205,
        colorOnLight: '#3F3F46',
        colorOnDark: '#E4E4E7',
        fadeDuration: 0.3,
    },

    // Optional month labels under each settled collage tile
    monthLabels: {
        enabled: true,
        fontSize: 22,
        offsetY: 374,
        colorOnLight: '#4A4A4A',
        colorOnDark: '#D4D4D8',
        fadeDuration: 0.18,
    },

    // Outro (disabled by default; can be re-enabled via config/outroEnabled)
    outro: {
        enabled: false,
        overlayStart: 8.0,
        overlayFadeDuration: 0.4,
        overlayOpacity: 0.72,
        contentStart: 8.4,
        contentFadeDuration: 0.35,
        iconSize: 136,
        iconY: 820,
        iconGlideDistance: 24,
        iconGlideDuration: 0.45,
        // White -> pink-purple gradient -> white pulse window
        gradientInStart: 8.85,
        gradientInDuration: 1.35,
        gradientOutStart: 10.2,
        gradientOutDuration: 1.35,
        usernameY: 982,
        usernameFontSize: 42,
        defaultUsername: '@zerolens.in',
        subtextY: 1044,
        subtextFontSize: 24,
        defaultSubtext: '',
    },

    // Audio defaults (silent by default — no music, no SFX; optional user music supported)
    audio: {
        musicEnabledByDefault: false,
        sfxEnabled: false,
        shutterVolume: 0.14,
        whooshVolume: 0.10,
        musicVolume: 0.85,
        fadeOutDuration: 0.8,
    },

    // Export encoding settings
    encoding: {
        codec: 'libx264',
        preset: 'veryfast',
        profile: 'high',
        level: '4.2',
        crf: '18',
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        audioBitrate: '192k',
        faststart: true,
    },
};

export function getDefaultMemoryGridAssetPaths(config = MEMORY_GRID_YEAR_RECAP_CONFIG) {
    const dir = config.defaultAssetsDir || MEMORY_GRID_YEAR_RECAP_CONFIG.defaultAssetsDir;
    return Array.from({ length: config.defaultPhotoCount || 18 }, (_, i) => ({
        index: i,
        path: path.join(dir, `photo_${String(i + 1).padStart(2, '0')}.jpg`),
        originalName: `photo_${String(i + 1).padStart(2, '0')}.jpg`,
        isDefault: true,
    }));
}
