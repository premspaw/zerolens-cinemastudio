export const SHORTS_COST = {
    // Image Gen (1K / standard +30% margin @ ₹96/USD)
    image_nano_banana: 9,
    image_nano_banana_lite: 5,
    image_nano_banana_2: 9,
    image_nano_banana_pro: 19,
    image_upscale_4k: 13, // 2K NB2 refinement (40 for NB Pro 4K)
    image_grid_multishot: 9,

    // UGC
    ugc_product_scan: 0.5,
    ugc_script_gen: 1,
    ugc_video_scene: 5,
    ugc_full_video: 10,

    // Product Shoot
    product_single: 3,
    product_pack_5: 6,
    product_360: 4,

    // Video (Veo & Kling)
    veo_fast: 10,
    veo_full: 40,
    kling: 7,
    kling_motion_std: 7,
    kling_motion_pro: 9,
    video_upscale_per_second: 5,

    // Seedance 2.5 Pro (Higgsfield API Wholesale + 20% margin @ ₹96/USD)
    seedance_25_480p: 17,
    seedance_25_720p: 55,
    seedance_25_1080p: 92,
    seedance_25_multiref_480p: 20,
    seedance_25_multiref_720p: 65,
    seedance_25_multiref_1080p: 110,

    // Flash Pro (Wan 3.0 Prime via Higgsfield Wholesale + 20% margin @ ₹96/USD)
    vortex_30_480p: 5.8,
    vortex_30_720p: 11.5,
    vortex_30_1080p: 23.0,

    // Seedance 2.0 Fast (Kie / BytePlus Ark - 20% margin)
    seedance_fast: 14.5,
    seedance_fast_video: 8.7,
    seedance_fast_480p: 6.8,
    seedance_fast_480p_video: 4.0,

    // Seedance 2.0 Mini (Kie - 20% margin)
    seedance_mini: 4.8,
    seedance_mini_video: 2.9,
    seedance_mini_480p: 2.2,
    seedance_mini_480p_video: 1.4,

    // Seedance 2.0 Pro / Seedace (Kie - 20% margin)
    seedace_480p: 11,
    seedace_720p: 24,
    seedace_1080p: 59,
    seedace_4k: 120,
    seedace: 24,

    // Storyboard
    storyboard_gen: 5,

    // Identity & Forge
    identity_kit: 7,
    movie_matrix: 5,

    // AI Refinement
    refine_prompt: 1,

    // Remix Studio (Higgsfield Genjutsu Motion Transfer - 15% margin over wholesale @ ₹96/USD, 720p exact middle)
    remix_motion_transfer_480p: 36,
    remix_motion_transfer_720p: 63,
    remix_motion_transfer_1080p: 90,

    // Object Swap Studio (Higgsfield Genjutsu Object Swap - 15% margin over wholesale @ ₹96/USD, 720p exact middle)
    object_swap_480p: 36,
    object_swap_720p: 63,
    object_swap_1080p: 90,

    // AI Influencer (Higgsfield AI Influencer - $0.05 wholesale + 30% margin = ₹6 / 6 Shorts)
    ai_influencer: 6,

    // Ads Studio (Higgsfield Ads Studio v1.0 & Multi-Engine Commercial Workflows, +30% margin)
    ads_studio_higgsfield: 9,
    ads_studio_sunburst: 8,
    ads_studio_flare: 6,
    ads_studio_nano_banana: 19,

    // ZeroEdits Studio (Tactile Story & Editorial AI)
    zeroedits_script_gen: 2,
    zeroedits_story_render: 5,
    zeroedits_scene_regen: 1,
    zeroedits_spark_code: 3,

    // Director & Script Room
    director_reference_clone: 2,
    director_beat_eval: 0.5,
    script_brain_gen: 1,
    script_transcribe: 1,
};

/**
 * Gemini Omni 1.2 Flash per-second credit rate (+30% margin @ ₹96/USD,
 * accounting for $1.50/1M input + $9.00/1M text output + $12.00/1M video output).
 */
export function getOmniFlashRatePerSec(resolution = '720p') {
    const resLower = String(resolution || '720p').toLowerCase();
    if (resLower === '4k') return 27;
    if (resLower === '1080p') return 14;
    if (resLower === '360p') return 3;
    return 9; // 720p default
}

/**
 * Image generation credit rate (+30% margin @ ₹96/USD, factoring input prompt/ref tokens,
 * thinking/text output tokens, and image output tokens across Google & OpenAI engines).
 */
export function calculateImageEngineCredits(engineId, options = {}) {
    const engLower = String(engineId || 'nano-banana-2').toLowerCase();
    const resHint = String(options.imageSize || options.resolution || '720p').toLowerCase();
    const qHint = String(options.quality || '').toLowerCase();

    const is4K = resHint.includes('4k') || resHint.includes('4096') || qHint === 'max';
    const is2K = !is4K && (resHint.includes('2k') || resHint.includes('2048') || resHint.includes('1080p') || qHint === 'high' || qHint === 'hd' || qHint === 'xhigh');
    const isLow = qHint === 'low' || qHint === 'sd' || (!qHint && resHint.includes('480p'));

    if (engLower.includes('sunburst')) {
        if (qHint === 'xhigh' || qHint === 'max' || is4K) return 30;
        if (qHint === 'high' || is2K) return 22;
        if (isLow) return 4;
        return 8; // medium / auto (1K)
    }
    if (engLower.includes('flare')) {
        if (qHint === 'xhigh' || qHint === 'max' || is4K) return 25;
        if (qHint === 'high' || is2K) return 18;
        if (isLow) return 4;
        return 6; // medium / auto (1K)
    }
    if (engLower === 'gpt-image-2' || engLower === 'gpt-image-pro' || engLower === 'gpt2' || engLower === 'gpt-image' || engLower === 'gpt-image-standard' || engLower === 'gpt-image-hd') {
        if (engLower === 'gpt-image-hd' || qHint === 'high' || is2K) return 20;
        if (qHint === 'xhigh' || qHint === 'max' || is4K) return 27;
        if (isLow) return 4;
        return 7; // medium / auto (1K)
    }
    if (engLower.includes('lite')) {
        return 5; // NB2 Lite (1K capped)
    }
    if (engLower === 'nano-banana-2-open' || engLower === 'nb2-open') {
        return 9; // NB2 Open (1K capped)
    }
    if (engLower.includes('pro') || engLower === 'nano_banana') {
        if (is4K) return 40;
        if (is2K) return 27;
        return 19; // 1K
    }
    // Nano Banana 2 / 2.1 (gemini-3.1-flash-image)
    if (is4K) return 20;
    if (is2K) return 13;
    return 9; // 1K
}

/**
 * Calculates the exact credit cost for any studio engine based on user parameters
 * (duration, resolution, audio toggle, mode).
 * Guaranteed to keep SidePanel and generation execution in 100% parity.
 */
export function calculateEngineCredits(engineId, options = {}) {
    const {
        duration = 5,
        resolution = '720p',
        generateAudio = true,
        activeTab = 'video',
        panelTab,
        transitionSubTab,
        remixEngine,
        motionEngine,
        motionMode = '720p',
        motionRefVideoDuration,
        extensionSourceVideo,
        extensionDuration,
        seedanceSubModel,
        hasVideoInput,
        hasVideoRef,
        sourceVideo,
        refVideo,
        refVideos
    } = options;

    if (activeTab === 'image') {
        return calculateImageEngineCredits(engineId, options);
    }

    const dur = Number(duration) || 5;
    const resLower = (resolution || '720p').toLowerCase();
    const engLower = (engineId || '').toLowerCase();

    // 1. Motion Control: Dual Sub-Engines (Motion Easy vs Kling Motion)
    if (panelTab === 'motion' || engLower.includes('motion')) {
        const isKling = motionEngine === 'kling' || engLower.includes('kling');
        if (isKling) {
            const klingDur = Math.max(3, Math.min(30, Math.round(Number(motionRefVideoDuration) || dur || 5)));
            const rate = (resLower === '1080p' || motionMode === 'pro' || motionMode === '1080p') ? 18 : 14;
            return rate * klingDur;
        }
        // Motion Control Easy (Omni 1.2 Flash - 10s fixed)
        const motionDur = 10;
        const motionRes = (resLower === '1080p' || motionMode === 'pro' || motionMode === '1080p') ? '1080p' : resLower;
        return getOmniFlashRatePerSec(motionRes) * motionDur;
    }

    // 2. Video Extension (Gemini Omni 1.2 Flash)
    if ((panelTab === 'omni-multi' && extensionSourceVideo) || engLower === 'omni_video_extension') {
        return getOmniFlashRatePerSec(resLower) * (Number(extensionDuration) || 4);
    }

    // 3. Video Transition
    if (panelTab === 'transition') {
        const isOmniKeyframe = transitionSubTab === 'omni-keyframe' || engLower.includes('omni');
        if (isOmniKeyframe) {
            return getOmniFlashRatePerSec(resLower) * dur;
        }
        const isMini = engLower.includes('mini') || seedanceSubModel === 'seedance-mini';
        const costPerSec = isMini
            ? (resLower === '480p' ? 2.1 : 4.6)
            : (resLower === '1080p' ? 70 : (resLower === '480p' ? 7 : 14));
        return Math.ceil(costPerSec * dur);
    }

    // 4. Video Edit Studio (Omni 1.2 Video Edit)
    if (engLower.includes('ai-influencer') || engLower.includes('influencer')) {
        return SHORTS_COST.ai_influencer || 6;
    }
    if (panelTab === 'remix' || engLower.includes('remix')) {
        if (remixEngine === 'ai-influencer' || options.mode === 'ai-influencer') {
            return SHORTS_COST.ai_influencer || 6;
        }
        const remixDur = Math.max(4, Math.min(10, Math.round(Number(motionRefVideoDuration) || dur || 5)));
        return getOmniFlashRatePerSec(resLower) * remixDur;
    }

    // 4.5. Flash Pro (Wan 3.0 via Higgsfield with +20% margin @ ₹96)
    const isVortex = engLower.includes('vortex') || engLower.includes('wan') || engLower.includes('flash-pro') || options.multiRefEngine === 'vortex-3.0';
    if (isVortex) {
        let costPerSec = 11.5;
        if (resLower === '480p') costPerSec = 5.8;
        else if (resLower === '1080p' || resLower === '4k') costPerSec = 23.0;
        else costPerSec = 11.5; // 720p HD
        return Math.ceil(costPerSec * dur);
    }

    // 5. Gemini Omni 1.2 Flash (omni-flash, gemini-omni-1.2-flash, gemini-omni-1.1-flash, omni)
    if (panelTab === 'omni' || panelTab === 'omni-multi' || engLower.includes('omni')) {
        return getOmniFlashRatePerSec(resLower) * dur;
    }

    // 6. Veo 3.1 (veo-3.1-generate-preview, veo-3.1-fast-generate-preview, veo-3.1-lite-generate-preview, veo3)
    if (panelTab === 'veo' || engLower.startsWith('veo')) {
        let costPerSec = 5;
        if (engLower.includes('fast')) {
            if (resLower === '4k') costPerSec = generateAudio ? 19 : 15;
            else if (resLower === '1080p') costPerSec = generateAudio ? 8 : 6;
            else costPerSec = generateAudio ? 6 : 5; // 720p
        } else if (engLower.includes('lite')) {
            if (resLower === '4k' || resLower === '1080p') costPerSec = generateAudio ? 5 : 3;
            else costPerSec = generateAudio ? 3 : 2; // 720p
        } else {
            // standard / full
            if (resLower === '4k') costPerSec = generateAudio ? 40 : 27;
            else costPerSec = generateAudio ? 27 : 15; // 1080p, 720p
        }
        return Math.ceil(costPerSec * dur);
    }

    // 7. Seedance (2.0 Fast / Mini / 2.5 / Pro / Seedace) — 20% margin over wholesale costs
    if (panelTab === 'seedance' || panelTab === 'seedance-2.5' || engLower.includes('seedan') || engLower.includes('seedac')) {
        const isMini = engLower.includes('mini') || seedanceSubModel === 'seedance-mini';
        const is25 = engLower.includes('2.5') || panelTab === 'seedance-2.5';
        const isSeedace = engLower.includes('seedace') || seedanceSubModel === 'seedace' || engLower.includes('seedance-2-pro') || engLower.includes('seedance-pro');

        // Check for attached video references
        const candidateVideos = [
            ...(Array.isArray(options.seedanceVideos) ? options.seedanceVideos : []),
            ...(Array.isArray(options.reference_video_urls) ? options.reference_video_urls : []),
            ...(Array.isArray(options.ref_videos) ? options.ref_videos : []),
            ...(Array.isArray(options.refVideos) ? options.refVideos : []),
            ...(Array.isArray(options.omniMultiVideos) ? options.omniMultiVideos : []),
            options.sourceVideo,
            options.refVideo,
            options.motionRefVideo,
            hasVideoInput ? 'has_video' : null,
            hasVideoRef ? 'has_video' : null
        ].filter(Boolean);

        // Calculate input video duration (KIE bills input video duration + output video duration):
        let inputVideoDuration = 0;
        if (Array.isArray(options.seedanceVideoDurations) && options.seedanceVideoDurations.length > 0) {
            inputVideoDuration = options.seedanceVideoDurations.reduce((sum, d) => sum + (Number(d) || 0), 0);
        } else if (Array.isArray(options.videoDurations) && options.videoDurations.length > 0) {
            inputVideoDuration = options.videoDurations.reduce((sum, d) => sum + (Number(d) || 0), 0);
        } else if (Number(options.inputVideoDuration) > 0) {
            inputVideoDuration = Number(options.inputVideoDuration);
        } else if (Number(options.motionRefVideoDuration) > 0) {
            inputVideoDuration = Number(options.motionRefVideoDuration);
        } else if (candidateVideos.length > 0) {
            // Sensible fallback default of 5 seconds per attached video reference if duration not yet loaded
            inputVideoDuration = Math.max(5, candidateVideos.length * 5);
        }

        const hasVideo = candidateVideos.length > 0 || inputVideoDuration > 0;

        // Count image references: add +1 second extra per image beyond 3 images
        const candidateImages = [
            ...(Array.isArray(options.seedanceImages) ? options.seedanceImages : []),
            ...(Array.isArray(options.reference_image_urls) ? options.reference_image_urls : []),
            ...(Array.isArray(options.identity_images) ? options.identity_images : []),
            ...(Array.isArray(options.images) ? options.images : []),
            options.firstFrame,
            options.lastFrame,
            options.firstFrameImage,
            options.lastFrameImage
        ].filter(Boolean);

        const imageCount = candidateImages.length;
        const extraImageSeconds = imageCount > 3 ? (imageCount - 3) : 0;

        // Effective total billed duration (KIE bills input duration + output duration + extra media penalties)
        const effectiveDuration = (hasVideo ? (dur + inputVideoDuration) : dur) + extraImageSeconds;

        if (isMini) {
            // Seedance Mini (20% margin):
            // with video: 720p=2.9 ⚡/total s, 480p=1.4 ⚡/total s | no video: 720p=4.8 ⚡/s, 480p=2.2 ⚡/s
            const costPerSec = hasVideo
                ? (resLower === '480p' ? 1.4 : 2.9)
                : (resLower === '480p' ? 2.2 : 4.8);
            return Math.ceil(costPerSec * effectiveDuration);
        }

        if (isSeedace) {
            // Seedance 2.0 Pro / Seedace (20% margin):
            // with video: 4K=72/s, 1080p=36/s, 720p=14.5/s, 480p=6.7/s
            // no video:   4K=120/s, 1080p=59/s, 720p=24/s, 480p=11/s
            let costPerSec = 24.0;
            if (hasVideo) {
                costPerSec = resLower === '4k' ? 72.0 : (resLower === '1080p' ? 36.0 : (resLower === '480p' ? 6.7 : 14.5));
            } else {
                costPerSec = resLower === '4k' ? 120.0 : (resLower === '1080p' ? 59.0 : (resLower === '480p' ? 11.0 : 24.0));
            }
            return Math.ceil(costPerSec * effectiveDuration);
        }

        if (is25) {
            const isMultiRef = Boolean(
                options.isMultiRef ||
                candidateImages.length > 1 ||
                candidateVideos.length > 1 ||
                options.multiReferenceMode ||
                options.mode === 'multi-ref'
            );
            // Higgsfield API Wholesale + 20% margin (@ ₹96/USD):
            // Multi-ref: 480p=20 ⚡/s, 720p=65 ⚡/s, 1080p=110 ⚡/s
            // Standard:  480p=17 ⚡/s, 720p=55 ⚡/s, 1080p=92 ⚡/s
            const costPerSec = isMultiRef
                ? (resLower === '1080p' ? 110 : (resLower === '480p' ? 20 : 65))
                : (resLower === '1080p' ? 92 : (resLower === '480p' ? 17 : 55));
            return Math.ceil(costPerSec * effectiveDuration);
        }

        // Seedance 2.0 Fast (20% margin):
        // with video: 720p=8.7/total s, 480p=4.0/total s | no video: 720p=14.5/s, 480p=6.8/s
        const costPerSec = hasVideo
            ? (resLower === '480p' ? 4.0 : 8.7)
            : (resLower === '480p' ? 6.8 : 14.5);
        return Math.ceil(costPerSec * effectiveDuration);
    }

    return Math.round(dur * 2.5 * (generateAudio ? 1.5 : 1));
}


