export const SHORTS_COST = {
    // Image Gen
    image_nano_banana: 1,
    image_nano_banana_2: 2,
    image_nano_banana_pro: 3,
    image_upscale_4k: 2,
    image_grid_multishot: 2,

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

    // Seedance 2.5 (Topview Wholesale + 15% margin @ ₹96/USD)
    seedance_25_480p: 9,
    seedance_25_720p: 20,
    seedance_25_1080p: 48,
    seedance_25_video_480p: 6,
    seedance_25_video_720p: 12,
    seedance_25_video_1080p: 29,

    // Magic 2 (Tein AI Starter Tier + 40% margin @ ₹96/USD, 24 fps)
    magi2_720p: 6.5,         // Wholesale ₹4.61/sec ($0.048/s) × 1.40 -> 6.5 Shorts/output sec
    magi2_720p_video: 4,     // Wholesale ₹2.79/billed sec ($0.02904/s) × 1.40 -> 4 Shorts/billed sec (max(out+refVid, 1.67×out))
    magi2_1080p: 18,         // Wholesale ₹12.60/sec ($0.13128/s) × 1.40 -> 18 Shorts/output sec
    magi2_1080p_video: 36,   // Wholesale ₹25.21/sec ($0.26256/s) × 1.40 -> 36 Shorts/output sec (output frames only)

    // HappyWan Standard / Prime intentionally have NO entry here. Their price is dynamic
    // (provider rate × duration margin tier × fixed USD→INR × credit value) and is computed
    // only on the server in `server/config/happyWanPricing.js`. A flat client-side rate would
    // be a second source of price truth and would under-gate the Generate button.


    // Flash Pro (Wan 3.0 Prime via Higgsfield Wholesale + 20% margin @ ₹96/USD)
    vortex_30_480p: 5.8,
    vortex_30_720p: 11.5,
    vortex_30_1080p: 23.0,

    // Seedance 2.0 Fast (Topview Wholesale + 15% margin @ ₹96/USD)
    seedance_fast: 12,
    seedance_fast_video: 7,
    seedance_fast_480p: 6,
    seedance_fast_480p_video: 3.5,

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

    // Remix Studio (Higgsfield Genjutsu Motion Transfer - 5% margin over wholesale @ ₹96/USD, 720p exact middle)
    remix_motion_transfer_480p: 32,
    remix_motion_transfer_720p: 57,
    remix_motion_transfer_1080p: 82,

    // Object Swap Studio (Higgsfield Genjutsu Object Swap - 5% margin over wholesale @ ₹96/USD, 720p exact middle)
    object_swap_480p: 32,
    object_swap_720p: 57,
    object_swap_1080p: 82,

    // AI Influencer (Higgsfield AI Influencer - $0.05 wholesale + 30% margin = ₹6 / 6 Shorts)
    ai_influencer: 6,

    // Ads Studio (Higgsfield Ads Studio v1.0 & Multi-Engine Commercial Workflows)
    ads_studio_higgsfield: 3,
    ads_studio_sunburst: 2.5,
    ads_studio_flare: 1.5,
    ads_studio_nano_banana: 1,

    // ZeroEdits Studio (Z Animator & Z Editor — includes +70% Z Studio margin over wholesale tokens)
    zeroedits_script_gen: 2.4,
    zeroedits_story_render: 6,
    zeroedits_scene_regen: 1.2,
    zeroedits_spark_code: 3.6,
    zeroedits_token_settle: 1, // Dynamic per-token reconciliation key (overrideAmount passed at settlement)

    // Director & Script Room
    director_reference_clone: 2,
    director_beat_eval: 0.5,
    script_brain_gen: 1,
    script_transcribe: 1,

    // Your Voice Studio (Gemini TTS + ElevenLabs — strict 5% margin @ ₹96/USD)
    voice_gemini_tts_min: 0.5,
    voice_elevenlabs_tts_min: 0.5,
    voice_elevenlabs_clone: 5,
    voice_elevenlabs_sfx_auto: 4,
    voice_elevenlabs_changer_min: 1.5,
    voice_elevenlabs_isolator_min: 1.5,
};

export const VOICE_MARGIN_MULTIPLIER = 1.05; // 5% margin
export const VOICE_USD_TO_SHORTS = 96; // ₹96/USD, 1 Short = ₹1

const roundTenth = (n) => Math.ceil(Math.max(0, Number(n) || 0) * 10) / 10;

/**
 * Single-source-of-truth 5% margin Shorts calculator for Your Voice Studio
 * (Gemini TTS + ElevenLabs TTS, Clone, Voice Changer, SFX, Voice Isolator).
 */
export function calculateVoiceShorts({
    mode = 'tts',
    engine = 'gemini',
    text = '',
    model = 'gemini-3.1-flash-tts-preview',
    durationSeconds = null,
    fileBytes = 0,
} = {}) {
    if (mode === 'clone') {
        // $0.05 wholesale * 1.05 * 96 = 5.04 -> 5⚡
        return SHORTS_COST.voice_elevenlabs_clone;
    }

    if (mode === 'sfx') {
        const clean = String(text || '').trim();
        if (!clean) return 0;
        const dur = durationSeconds !== null && durationSeconds !== '' && Number.isFinite(Number(durationSeconds))
            ? Math.max(0.5, Math.min(22, Number(durationSeconds)))
            : null;
        // Wholesale: ~$0.04 for auto, or ~$0.008/sec for explicit duration
        const wholesaleUsd = dur ? dur * 0.008 : 0.04;
        return Math.max(0.5, roundTenth(wholesaleUsd * VOICE_MARGIN_MULTIPLIER * VOICE_USD_TO_SHORTS));
    }

    if (mode === 'voice-changer' || mode === 'audio-isolation') {
        // Wholesale: ~$0.20/min ($0.00333/sec). Estimate duration from file bytes (~16 KB/s for 128kbps MP3)
        const estSec = fileBytes > 0
            ? Math.max(5, Math.min(300, Math.round(fileBytes / 16000)))
            : 15;
        const wholesaleUsd = (estSec / 60) * 0.20;
        return Math.max(1.5, roundTenth(wholesaleUsd * VOICE_MARGIN_MULTIPLIER * VOICE_USD_TO_SHORTS));
    }

    // TTS modes
    const clean = String(text || '').trim();
    if (!clean) return 0;

    if (engine === 'elevenlabs') {
        const isFast = /flash|turbo/i.test(String(model || ''));
        // ElevenLabs wholesale: ~$0.10 / 1K chars (Flash/Turbo), ~$0.20 / 1K chars (Multilingual v2 / v3)
        const ratePer1k = isFast ? 0.10 : 0.20;
        const wholesaleUsd = (clean.length / 1000) * ratePer1k;
        return Math.max(0.5, roundTenth(wholesaleUsd * VOICE_MARGIN_MULTIPLIER * VOICE_USD_TO_SHORTS));
    }

    // Gemini TTS (Vertex AI)
    const estInputTokens = Math.ceil(clean.length / 4);
    const estOutputTokens = Math.ceil(clean.length * 1.67);
    let baseInputRate = 1.00;
    let baseOutputRate = 20.00;
    if (model === 'gemini-3-flash-preview') {
        baseInputRate = 0.50;
        baseOutputRate = 3.00;
    } else if (String(model || '').includes('pro')) {
        baseInputRate = 5.00;
        baseOutputRate = 80.00;
    }
    const wholesaleUsd = (estInputTokens / 1000000) * baseInputRate + (estOutputTokens / 1000000) * baseOutputRate;
    return Math.max(0.5, roundTenth(wholesaleUsd * VOICE_MARGIN_MULTIPLIER * VOICE_USD_TO_SHORTS));
}

/**
 * Gemini Omni 1.2 Flash per-second credit rate (@ ₹96/USD, $12.00/1M video output tokens):
 * - 360p/320p (+20% margin): ₹2.22/s × 1.20 = 2.7⚡/s
 * - 720p (+20% margin):      ₹6.67/s × 1.20 = 8⚡/s
 * - 1080p (+30% margin):     ₹10.01/s × 1.30 = 13⚡/s
 * - 4K (+30% margin):        ₹20.02/s × 1.30 = 27⚡/s
 */
export function getOmniFlashRatePerSec(resolution = '720p') {
    const resLower = String(resolution || '720p').toLowerCase();
    if (resLower === '4k') return 27;
    if (resLower === '1080p') return 13;
    if (resLower === '360p' || resLower === '320p') return 2.7;
    return 8; // 720p default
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
        const imgMap = {
            'nano-banana': 1,
            'nano-banana-2': 2,
            'nano-banana-2.1': 2,
            'nano-banana-pro': 3,
            'gpt-image-standard': 2,
            'gpt-image-hd': 4,
            'gpt-image': 2,
            'sunburst': 2,
            'flare': 2
        };
        return imgMap[engineId] || 1;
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
        return Math.ceil(getOmniFlashRatePerSec(motionRes) * motionDur);
    }

    // 2. Video Extension (Gemini Omni 1.2 Flash)
    if ((panelTab === 'omni-multi' && extensionSourceVideo) || engLower === 'omni_video_extension') {
        return Math.ceil(getOmniFlashRatePerSec(resLower) * (Number(extensionDuration) || 4));
    }

    // 3. Video Transition
    if (panelTab === 'transition') {
        const isOmniKeyframe = transitionSubTab === 'omni-keyframe' || engLower.includes('omni');
        if (isOmniKeyframe) {
            return Math.ceil(getOmniFlashRatePerSec(resLower) * dur);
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
    if ((panelTab === 'remix' || engLower.includes('remix')) && remixEngine !== 'seedance-2.5' && !engLower.includes('seedance')) {
        if (remixEngine === 'ai-influencer' || options.mode === 'ai-influencer') {
            return SHORTS_COST.ai_influencer || 6;
        }
        const remixDur = Math.max(4, Math.min(10, Math.round(Number(motionRefVideoDuration) || dur || 5)));
        return Math.ceil(getOmniFlashRatePerSec(resLower) * remixDur);
    }

    // 4.35. HappyWan Standard / Prime — priced dynamically by the server only.
    // Must run BEFORE the Magic 2 and Flash Pro ("…wan…") branches so it is not mispriced.
    // The browser cannot reproduce the price: it needs the admin-editable provider rates, the
    // fixed USD→INR rate and the duration margin tiers, all of which live server-side and must
    // never be duplicated here (§10). Returning 0 means "no client estimate — the server is the
    // single source of truth": the Cinema side panel shows the real number from
    // POST /api/magi2/quote and the submit route re-prices and re-validates the balance.
    if (engLower === 'happywan-prime' || engLower === 'happywan-standard' || engLower.includes('happywan')) {
        return 0;
    }

    // 4.4. Magic 2 (Tein AI Starter Tier + 40% margin @ ₹96/USD, 24 fps; images/audio/SFX add 0)
    if (panelTab === 'magi-2' || engLower === 'magi-2' || engLower.includes('magi-2')) {
        const is1080 = resLower === '1080p';
        const maxDur = is1080 ? 30 : 15;
        const magiDur = Math.max(4, Math.min(maxDur, Math.round(dur || 5)));
        const magiVids = Array.isArray(options.magi2Videos) ? options.magi2Videos.filter(Boolean) : [];
        const hasRefVideo = magiVids.length > 0 || Number(options.inputVideoDuration || 0) > 0;

        if (is1080) {
            const rate = hasRefVideo ? SHORTS_COST.magi2_1080p_video : SHORTS_COST.magi2_1080p;
            return Math.ceil(magiDur * rate);
        }
        if (hasRefVideo) {
            const refVidDur = Number(options.inputVideoDuration) > 0
                ? Number(options.inputVideoDuration)
                : magiVids.reduce((acc, v) => acc + (Number(typeof v === 'object' ? v.duration : 5) || 5), 0);
            const billedSec = Math.max(magiDur + refVidDur, magiDur * (5 / 3));
            return Math.ceil(billedSec * SHORTS_COST.magi2_720p_video);
        }
        return Math.ceil(magiDur * SHORTS_COST.magi2_720p);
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
        return Math.ceil(getOmniFlashRatePerSec(resLower) * dur);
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
            // Topview Seedance 2.5 Wholesale + 15% margin @ ₹96/USD:
            // With ref video:    480p=6 ⚡/s, 720p=12 ⚡/s, 1080p=29 ⚡/s
            // Without ref video: 480p=9 ⚡/s, 720p=20 ⚡/s, 1080p=48 ⚡/s
            const costPerSec = hasVideo
                ? (resLower === '1080p' ? 29 : (resLower === '480p' ? 6 : 12))
                : (resLower === '1080p' ? 48 : (resLower === '480p' ? 9 : 20));
            return Math.ceil(costPerSec * effectiveDuration);
        }

        // Seedance 2.0 Fast (Topview Wholesale + 15% margin @ ₹96/USD):
        // With ref video: 720p=7 ⚡/total s, 480p=3.5 ⚡/total s | No video: 720p=12 ⚡/s, 480p=6 ⚡/s
        const costPerSec = hasVideo
            ? (resLower === '480p' ? 3.5 : 7)
            : (resLower === '480p' ? 6 : 12);
        return Math.ceil(costPerSec * effectiveDuration);
    }

    return Math.round(dur * 2.5 * (generateAudio ? 1.5 : 1));
}


