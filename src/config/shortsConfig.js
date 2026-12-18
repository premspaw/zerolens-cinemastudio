import { getOmniFlashRatePerSec } from './omniFlash.js';
export { getOmniFlashRatePerSec };

export const INR_PER_COIN = 2; // 1 Coin = ₹2 (half the coin count, 2x value per coin)

export const SHORTS_COST = {
    // Image Gen (1 Coin = ₹2)
    image_nano_banana: 0.5,
    image_nano_banana_2: 1,
    image_nano_banana_pro: 1.5,
    image_upscale_4k: 1,
    image_grid_multishot: 1,

    // UGC
    ugc_product_scan: 0.25,
    ugc_script_gen: 0.5,
    ugc_video_scene: 2.5,
    ugc_full_video: 5,

    // Product Shoot
    product_single: 1.5,
    product_pack_5: 3,
    product_360: 2,

    // Video (Veo & Kling)
    magi2_1080p_video: 36,   // Wholesale ₹25.21/sec ($0.26256/s) × 1.40 -> 36 Coins/output sec (output frames only)
    veo_full: 20,
    kling: 3.5,
    kling_motion_std: 3.5,
    kling_motion_pro: 4.5,
    video_upscale_per_second: 2.5,

    // Seedance 2.5 (Topview Wholesale + 15% margin @ ₹96/USD, 1 Coin = ₹2)
    seedance_25_480p: 4.5,
    seedance_25_720p: 10,
    seedance_25_1080p: 24,
    seedance_25_video_480p: 3,
    seedance_25_video_720p: 6,
    seedance_25_video_1080p: 14.5,

    // Magic 2 (Tein AI Starter Tier + 40% margin @ ₹96/USD, 24 fps, 1 Coin = ₹2)
    magi2_720p: 3.25,        // Wholesale ₹4.61/sec ($0.048/s) × 1.40 -> 3.25 Coins/output sec
    magi2_720p_video: 2,     // Wholesale ₹2.79/billed sec ($0.02904/s) × 1.40 -> 2 Coins/billed sec (max(out+refVid, 1.67×out))
    magi2_1080p: 9,          // Wholesale ₹12.60/sec ($0.13128/s) × 1.40 -> 9 Coins/output sec
    magi2_1080p_video: 18,   // Wholesale ₹25.21/sec ($0.26256/s) × 1.40 -> 18 Coins/output sec (output frames only)

    // HappyWan Standard / Prime intentionally have NO entry here. Their price is dynamic
    // (provider rate × duration margin tier × fixed USD→INR × credit value) and is computed
    // only on the server in `server/config/happyWanPricing.js`. A flat client-side rate would
    // be a second source of price truth and would under-gate the Generate button.


    // Flash Pro (Wan 3.0 Prime via Higgsfield Wholesale + 20% margin @ ₹96/USD, 1 Coin = ₹2)
    vortex_30_480p: 2.9,
    vortex_30_720p: 5.75,
    vortex_30_1080p: 11.5,

    // Seedance 2.0 Fast (Topview Wholesale + 15% margin @ ₹96/USD, 1 Coin = ₹2)
    seedance_fast: 6,
    seedance_fast_video: 3.5,
    seedance_fast_480p: 3,
    seedance_fast_480p_video: 1.75,

    // Seedance 2.0 Mini (Kie - 20% margin, 1 Coin = ₹2)
    seedance_mini: 2.4,
    seedance_mini_video: 1.45,
    seedance_mini_480p: 1.1,
    seedance_mini_480p_video: 0.7,

    // Seedance 2.0 Pro / Seedace (Kie - 20% margin, 1 Coin = ₹2)
    seedace_480p: 5.5,
    seedace_720p: 12,
    seedace_1080p: 29.5,
    seedace_4k: 60,
    seedace: 12,

    // Storyboard
    storyboard_gen: 2.5,

    // Identity & Forge
    identity_kit: 3.5,
    movie_matrix: 2.5,

    // AI Refinement
    refine_prompt: 0.5,

    // Remix Studio (Higgsfield Genjutsu Motion Transfer - 5% margin over wholesale @ ₹96/USD, 1 Coin = ₹2)
    remix_motion_transfer_480p: 16,
    remix_motion_transfer_720p: 28.5,
    remix_motion_transfer_1080p: 41,

    // Object Swap Studio (Higgsfield Genjutsu Object Swap - 5% margin over wholesale @ ₹96/USD, 1 Coin = ₹2)
    object_swap_480p: 16,
    object_swap_720p: 28.5,
    object_swap_1080p: 41,

    // AI Influencer (Higgsfield AI Influencer - $0.05 wholesale + 30% margin = ₹6 / 3 Coins)
    ai_influencer: 3,

    // Ads Studio (Higgsfield Ads Studio v1.0 & Multi-Engine Commercial Workflows)
    ads_studio_higgsfield: 1.5,
    ads_studio_sunburst: 1.25,
    ads_studio_flare: 0.75,
    ads_studio_nano_banana: 0.5,

    // ZeroEdits Studio (Z Animator & Z Editor — includes Z Studio margin over wholesale tokens, 1 Coin = ₹2)
    zeroedits_script_gen: 1.2,
    zeroedits_story_render: 3,
    zeroedits_scene_regen: 0.6,
    zeroedits_spark_code: 1.8,
    zeroedits_token_settle: 0.5, // Dynamic per-token reconciliation key (overrideAmount passed at settlement)

    // Director & Script Room
    director_reference_clone: 1,
    director_beat_eval: 0.25,
    script_brain_gen: 0.5,
    script_transcribe: 0.5,

    // Your Voice Studio (Gemini TTS + ElevenLabs — strict 5% margin @ ₹96/USD, 1 Coin = ₹2)
    voice_gemini_tts_min: 0.25,
    voice_elevenlabs_tts_min: 0.25,
    voice_elevenlabs_clone: 2.5,
    voice_elevenlabs_sfx_auto: 2,
    voice_elevenlabs_changer_min: 0.75,
    voice_elevenlabs_isolator_min: 0.75,
};

export const COINS_COST = SHORTS_COST;

export const VOICE_MARGIN_MULTIPLIER = 1.05; // 5% margin
export const VOICE_USD_TO_SHORTS = 48; // ₹96/USD, 1 Coin = ₹2 => 48 Coins/USD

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
        return Math.max(0.25, roundTenth(wholesaleUsd * VOICE_MARGIN_MULTIPLIER * VOICE_USD_TO_SHORTS));
    }

    if (mode === 'voice-changer' || mode === 'audio-isolation') {
        // Wholesale: ~$0.20/min ($0.00333/sec). Estimate duration from file bytes (~16 KB/s for 128kbps MP3)
        const estSec = fileBytes > 0
            ? Math.max(5, Math.min(300, Math.round(fileBytes / 16000)))
            : 15;
        const wholesaleUsd = (estSec / 60) * 0.20;
        return Math.max(0.75, roundTenth(wholesaleUsd * VOICE_MARGIN_MULTIPLIER * VOICE_USD_TO_SHORTS));
    }

    // TTS modes
    const clean = String(text || '').trim();
    if (!clean) return 0;

    if (engine === 'elevenlabs') {
        const isFast = /flash|turbo/i.test(String(model || ''));
        // ElevenLabs wholesale: ~$0.10 / 1K chars (Flash/Turbo), ~$0.20 / 1K chars (Multilingual v2 / v3)
        const ratePer1k = isFast ? 0.10 : 0.20;
        const wholesaleUsd = (clean.length / 1000) * ratePer1k;
        return Math.max(0.25, roundTenth(wholesaleUsd * VOICE_MARGIN_MULTIPLIER * VOICE_USD_TO_SHORTS));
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
    return Math.max(0.25, roundTenth(wholesaleUsd * VOICE_MARGIN_MULTIPLIER * VOICE_USD_TO_SHORTS));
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
            'nano-banana': 0.5,
            'nano-banana-2': 1,
            'nano-banana-2.1': 1,
            'nano-banana-pro': 1.5,
            'gpt-image-standard': 1,
            'gpt-image-hd': 2,
            'gpt-image': 1,
            'sunburst': 1,
            'flare': 1
        };
        return imgMap[engineId] || 0.5;
    }

    const dur = Number(duration) || 5;
    const resLower = (resolution || '720p').toLowerCase();
    const engLower = (engineId || '').toLowerCase();

    // 1. Motion Control: Dual Sub-Engines (Motion Easy vs Kling Motion)
    if (panelTab === 'motion' || engLower.includes('motion')) {
        const isKling = motionEngine === 'kling' || engLower.includes('kling');
        if (isKling) {
            const klingDur = Math.max(3, Math.min(30, Math.round(Number(motionRefVideoDuration) || dur || 5)));
            const rate = (resLower === '1080p' || motionMode === 'pro' || motionMode === '1080p') ? 9 : 7;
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
            ? (resLower === '480p' ? 1.05 : 2.3)
            : (resLower === '1080p' ? 35 : (resLower === '480p' ? 3.5 : 7));
        return Math.ceil(costPerSec * dur);
    }

    // 4. Video Edit Studio (Omni 1.2 Video Edit)
    if (engLower.includes('ai-influencer') || engLower.includes('influencer')) {
        return SHORTS_COST.ai_influencer || 3;
    }
    if ((panelTab === 'remix' || engLower.includes('remix')) && remixEngine !== 'seedance-2.5' && !engLower.includes('seedance')) {
        if (remixEngine === 'ai-influencer' || options.mode === 'ai-influencer') {
            return SHORTS_COST.ai_influencer || 3;
        }
        const remixDur = Math.max(4, Math.min(10, Math.round(Number(motionRefVideoDuration) || dur || 5)));
        return Math.ceil(getOmniFlashRatePerSec(resLower) * remixDur);
    }

    // 4.35. HappyWan Standard / Prime — instant client-side Shorts calculation matching
    // `server/config/happyWanPricing.js` defaults (with live `/api/magi2/quote` override when available).
    // Must run BEFORE the Magic 2 and Flash Pro ("…wan…") branches so it is not mispriced.
    if (engLower === 'happywan-prime' || engLower === 'happywan-standard' || engLower.includes('happywan')) {
        const isStandard = engLower === 'happywan-standard' || engLower.includes('standard');
        const rates = isStandard
            ? { '480p': 0.020, '720p': 0.040, '1080p': 0.080 }
            : { '480p': 0.0272, '720p': 0.056, '1080p': 0.112 };
        const hwRes = Object.prototype.hasOwnProperty.call(rates, resLower) ? resLower : '720p';
        const rateMicroUsd = Math.round(rates[hwRes] * 1_000_000);
        const outSec = Math.min(45, Math.max(1, Math.round(Number(dur) || 5)));

        const rawVids = Array.isArray(options.magi2Videos)
            ? options.magi2Videos
            : (Array.isArray(options.videos) ? options.videos : []);
        let refSec = 0;
        if (rawVids.length > 0) {
            for (const item of rawVids.slice(0, 10)) {
                if (!item) continue;
                const s = Number(typeof item === 'object' ? (item.duration ?? item.seconds ?? 5) : 5);
                if (Number.isFinite(s) && s > 0) {
                    refSec += Math.ceil(Math.min(45, s));
                }
            }
        } else if (Number(options.inputVideoDuration) > 0) {
            refSec = Math.ceil(Math.min(45, Number(options.inputVideoDuration)));
        }

        const tiers = [
            { min: 2, max: 10, marginPct: 40 },
            { min: 11, max: 20, marginPct: 35 },
            { min: 21, max: 29, marginPct: 30 },
            { min: 30, max: 45, marginPct: 25 },
        ];
        const usdToInrMicro = 950_000; // ₹95 × 10_000
        const creditValueMicro = Math.round(1.7392 * 1_000_000); // 1 Coin = ₹2 (₹9,999 / 5,750 Coins ≈ ₹1.739)
        const ceilDiv = (a, b) => (b === 0 ? 0 : Math.floor((a + b - 1) / b));
        const sellingFor = (seconds, marginPct) => {
            const apiCostInrMicro = Math.round((seconds * rateMicroUsd * usdToInrMicro) / 10_000);
            const denom = 10_000 - Math.round(marginPct * 100);
            return ceilDiv(apiCostInrMicro * 10_000, denom);
        };

        const activeTier = tiers.find((t) => outSec >= t.min && outSec <= t.max)
            || (outSec < tiers[0].min ? tiers[0] : tiers[tiers.length - 1]);
        let sellingMicro = sellingFor(outSec + refSec, activeTier.marginPct);
        for (const t of tiers) {
            if (t.min > outSec) continue;
            const floorSelling = sellingFor(Math.min(outSec, t.max) + refSec, t.marginPct);
            if (floorSelling > sellingMicro) sellingMicro = floorSelling;
        }
        return Math.max(1, ceilDiv(sellingMicro, creditValueMicro));
    }

    // 4.38. Meta Muse Video 2 (muse-video-2 / muse-video-2.0 — 720p, 4–30s)
    // Wholesale: $0.08/sec output + $0.08/sec input video @ ₹96/USD, realized ₹1.7392/Coin (matches happyWanPricing.js).
    // True gross margin formula: sellingInr = apiCostInr / (1 - marginPct / 100); credits = ceil(sellingInr / 1.7392).
    // Cinema default: +15% gross margin (5.195 Coins/billable sec). AI Studio passes marginPct: 20 (5.520 Coins/billable sec).
    if (engLower === 'muse-video-2' || engLower === 'muse-video-2.0' || engLower.includes('muse-video') || engLower === 'muse_2') {
        const museDur = Math.max(4, Math.min(30, Math.round(dur || 10)));
        const marginPct = Number.isFinite(Number(options.marginPct)) ? Number(options.marginPct) : 15;
        const rawVids = [
            ...(Array.isArray(options.magi2Videos) ? options.magi2Videos : []),
            ...(Array.isArray(options.video_urls) ? options.video_urls : []),
            ...(Array.isArray(options.videos) ? options.videos : []),
            ...(Array.isArray(options.refVideos) ? options.refVideos : []),
            ...(Array.isArray(options.reference_video_urls) ? options.reference_video_urls : []),
        ].filter(Boolean);
        let inputVideoSec = 0;
        if (rawVids.length > 0) {
            for (const item of rawVids.slice(0, 5)) {
                const s = Number(typeof item === 'object' ? (item.duration ?? item.seconds ?? 5) : 5);
                if (Number.isFinite(s) && s > 0) inputVideoSec += Math.ceil(Math.min(30, s));
            }
        } else if (Number(options.inputVideoDuration) > 0) {
            inputVideoSec = Math.ceil(Math.min(30, Number(options.inputVideoDuration)));
        }
        if (Number(options.previousVideoDuration) > 0) {
            inputVideoSec += Math.ceil(Math.min(30, Number(options.previousVideoDuration)));
        }
        const billableSeconds = museDur + inputVideoSec;
        const apiCostInr = billableSeconds * 0.08 * 96; // $0.08/s × ₹96/USD = ₹7.68/s
        const sellingInr = apiCostInr / (1 - Math.min(80, Math.max(0, marginPct)) / 100);
        const realizedInrPerCoin = 1.7392;
        return Math.max(1, Math.ceil(sellingInr / realizedInrPerCoin));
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

    // 4.5. Flash Pro (Wan 3.0 via Higgsfield with +20% margin @ ₹96, 1 Coin = ₹2)
    const isVortex = engLower.includes('vortex') || engLower.includes('wan') || engLower.includes('flash-pro') || options.multiRefEngine === 'vortex-3.0';
    if (isVortex) {
        let costPerSec = 5.75;
        if (resLower === '480p') costPerSec = 2.9;
        else if (resLower === '1080p' || resLower === '4k') costPerSec = 11.5;
        else costPerSec = 5.75; // 720p HD
        return Math.ceil(costPerSec * dur);
    }

    // 5. Gemini Omni 1.2 Flash (omni-flash, gemini-omni-1.2-flash, gemini-omni-1.1-flash, omni)
    if (panelTab === 'omni' || panelTab === 'omni-multi' || engLower.includes('omni')) {
        return Math.ceil(getOmniFlashRatePerSec(resLower) * dur);
    }

    // 6. Veo 3.1 (1 Coin = ₹2)
    if (panelTab === 'veo' || engLower.startsWith('veo')) {
        let costPerSec = 2.5;
        if (engLower.includes('fast')) {
            if (resLower === '4k') costPerSec = generateAudio ? 9.5 : 7.5;
            else if (resLower === '1080p') costPerSec = generateAudio ? 4 : 3;
            else costPerSec = generateAudio ? 3 : 2.5; // 720p
        } else if (engLower.includes('lite')) {
            if (resLower === '4k' || resLower === '1080p') costPerSec = generateAudio ? 2.5 : 1.5;
            else costPerSec = generateAudio ? 1.5 : 1; // 720p
        } else {
            // standard / full
            if (resLower === '4k') costPerSec = generateAudio ? 20 : 13.5;
            else costPerSec = generateAudio ? 13.5 : 7.5; // 1080p, 720p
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
            // Seedance Mini (20% margin, 1 Coin = ₹2):
            const costPerSec = hasVideo
                ? (resLower === '480p' ? 0.7 : 1.45)
                : (resLower === '480p' ? 1.1 : 2.4);
            return Math.ceil(costPerSec * effectiveDuration);
        }

        if (isSeedace) {
            // Seedance 2.0 Pro / Seedace (20% margin, 1 Coin = ₹2):
            let costPerSec = 12.0;
            if (hasVideo) {
                costPerSec = resLower === '4k' ? 36.0 : (resLower === '1080p' ? 18.0 : (resLower === '480p' ? 3.35 : 7.25));
            } else {
                costPerSec = resLower === '4k' ? 60.0 : (resLower === '1080p' ? 29.5 : (resLower === '480p' ? 5.5 : 12.0));
            }
            return Math.ceil(costPerSec * effectiveDuration);
        }

        if (is25) {
            // Topview Seedance 2.5 Wholesale + 15% margin @ ₹96/USD (1 Coin = ₹2):
            const costPerSec = hasVideo
                ? (resLower === '1080p' ? 14.5 : (resLower === '480p' ? 3 : 6))
                : (resLower === '1080p' ? 24 : (resLower === '480p' ? 4.5 : 10));
            return Math.ceil(costPerSec * effectiveDuration);
        }

        // Seedance 2.0 Fast (Topview Wholesale + 15% margin @ ₹96/USD, 1 Coin = ₹2):
        const costPerSec = hasVideo
            ? (resLower === '480p' ? 1.75 : 3.5)
            : (resLower === '480p' ? 3 : 6);
        return Math.ceil(costPerSec * effectiveDuration);
    }

    return Math.round(dur * 1.25 * (generateAudio ? 1.5 : 1));
}


