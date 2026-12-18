import express from 'express';
import {fetchAllowedProxyResource} from '../utils/safeProxy.js';
import { createHiggsfieldClient } from '@higgsfield/client/v2';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { randomUUID } from 'node:crypto';
import { isValidUuid } from '../utils/validateUuid.js';

ffmpeg.setFfmpegPath(ffmpegStatic);

function normalizeHfAspectRatio(ratio) {
    if (!ratio) return '16:9';
    const r = String(ratio).toLowerCase().trim();
    if (r === '16:9' || r === 'landscape' || r === 'horizontal' || r === 'wide') return '16:9';
    if (r === '9:16' || r === 'portrait' || r === 'vertical' || r === 'reels' || r === 'tiktok') return '9:16';
    if (r === '1:1' || r === 'square') return '1:1';
    if (r === '4:3') return '4:3';
    if (r === '3:4') return '3:4';
    if (r === '21:9' || r === 'cinematic' || r === 'ultrawide') return '21:9';
    return '16:9';
}

function sanitizeServerError(rawMsg) {
    if (!rawMsg) return 'High server demand or temporary service interruption. Any deducted Shorts have been refunded. Please try again or contact support at support@zerolens.in.';
    const str = typeof rawMsg === 'string' ? rawMsg : (rawMsg.message || JSON.stringify(rawMsg));
    const lower = str.toLowerCase();

    // Preserve safety and policy filter notifications
    const isPolicyViolation = 
        lower.includes('responsible ai') ||
        lower.includes('content safety') ||
        lower.includes('safety') ||
        lower.includes('policy') ||
        lower.includes('prohibited') ||
        lower.includes('nsfw') ||
        lower.includes('moderation');
    if (isPolicyViolation) {
        return '⚠️ Content Safety Policy Restriction: Your prompt or reference media was flagged by content safety filters. Any deducted Shorts credits have been refunded. Please adjust your prompt or media and try again.';
    }

    if (lower.includes('pixel count') || lower.includes('409600')) {
        return 'Reference Video Resolution Too Low: Reference videos require a resolution of at least 409,600 pixels (e.g. 640x640, 854x480, or 1280x720). Please upload a higher resolution video.';
    }

    if (lower.includes('free video credits') || lower.includes('free image credits')) {
        return str;
    }

    if (lower.includes('insufficient') && (lower.includes('shorts') || lower.includes('balance'))) {
        return 'Insufficient Shorts balance. Please top up your Shorts credits to continue.';
    }

    // Replace any third-party vendor name, upstream credit issue, quota, timeout or crash
    return 'High server demand or temporary service interruption. Any deducted Shorts have been refunded. Please try again or contact support at support@zerolens.in.';
}

async function conformImageToAspectRatio(imageSource, targetAspectRatio, targetUserId) {
    if (!imageSource || !targetAspectRatio || targetAspectRatio === 'adaptive') return imageSource;

    const r = String(targetAspectRatio).toLowerCase().trim();
    let filter = null;
    if (r === '9:16' || r === 'portrait' || r === 'vertical' || r === 'reels' || r === 'tiktok') {
        filter = 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920';
    } else if (r === '16:9' || r === 'landscape' || r === 'horizontal' || r === 'wide') {
        filter = 'scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080';
    } else if (r === '1:1' || r === 'square') {
        filter = 'scale=1080:1080:force_original_aspect_ratio=increase,crop=1080:1080';
    } else if (r === '4:3') {
        filter = 'scale=1440:1080:force_original_aspect_ratio=increase,crop=1440:1080';
    } else if (r === '3:4') {
        filter = 'scale=1080:1440:force_original_aspect_ratio=increase,crop=1080:1440';
    } else if (r === '21:9' || r === 'cinematic' || r === 'ultrawide') {
        filter = 'scale=2560:1080:force_original_aspect_ratio=increase,crop=2560:1080';
    } else {
        return imageSource;
    }

    const tempDir = os.tmpdir();
    const inPath = path.join(tempDir, `img_in_${Date.now()}_${Math.random().toString(36).substring(7)}.jpg`);
    const outPath = path.join(tempDir, `img_out_${Date.now()}_${Math.random().toString(36).substring(7)}.jpg`);

    try {
        let inputBuffer;
        if (typeof imageSource === 'string' && imageSource.startsWith('data:')) {
            inputBuffer = Buffer.from(imageSource.split(',')[1], 'base64');
        } else if (typeof imageSource === 'string' && (imageSource.startsWith('http://') || imageSource.startsWith('https://'))) {
            const media=await fetchAllowedProxyResource(imageSource,{maxBytes:25*1024*1024});
            inputBuffer=media.buffer;
        } else if (Buffer.isBuffer(imageSource)) {
            inputBuffer = imageSource;
        } else {
            return imageSource;
        }

        await fs.promises.writeFile(inPath, inputBuffer);

        await new Promise((resolve, reject) => {
            ffmpeg(inPath)
                .videoFilters(filter)
                .outputOptions(['-q:v 2'])
                .output(outPath)
                .on('end', resolve)
                .on('error', (err) => {
                    console.warn('[IMG-CONFORM-WARN]', err.message);
                    reject(err);
                })
                .run();
        });

        const conformedBuffer = await fs.promises.readFile(outPath);
        const fileName = `users/${targetUserId || 'anon'}/conformed/frame_${Date.now()}_${r.replace(':', 'x')}.jpg`;
        const { uploadToGCS } = await import('../../services/storageService.js');
        const publicUrl = await uploadToGCS(conformedBuffer, fileName, 'image/jpeg');
        console.log(`[SEEDANCE-CONFORM] ✅ Conformed input image to ${r}: ${publicUrl}`);
        return publicUrl || imageSource;
    } catch (e) {
        console.warn(`[SEEDANCE-CONFORM-ERR] Failed to conform image to ${targetAspectRatio}:`, e.message);
        return imageSource;
    } finally {
        fs.promises.unlink(inPath).catch(() => {});
        fs.promises.unlink(outPath).catch(() => {});
    }
}

const getHfClient = (credentials) => {
    return createHiggsfieldClient({
        credentials: credentials.trim(),
        timeout: 900000,
        maxPollTime: 900000,
        pollInterval: 3000
    });
};

export default function createRouter(deps) {
    const router = express.Router();
    const { uploadVideoToSupabase, resolveToPublicUrl, requireAuth, consumeCredits, refundCredits, claimOrCreateSpend, updateJobStatus, getJobStatus, supabase, supabaseAdmin, saveLocalAsset } = deps;

    const pendingSeedanceCharges = new Map();
    const topviewTaskIds = new Set();
    const getTopviewApiKey = () => (process.env.TOPVIEW_API_PLATFORM_KEY || process.env.TOPVIEW_API_KEY || process.env.PLATFORM_API_KEY || '').trim();

    const submitTopviewSeedanceTask = async ({
        modelSlug = 'bytedance/seedance-2.5',
        finalPrompt,
        resolvedFirstFrame,
        resolvedLastFrame,
        resolvedIdentity = [],
        resolvedVideos = [],
        resolvedAudios = [],
        durationClamped = 5,
        resolution = '720p',
        ratio = '16:9',
        generateAudio = true,
        targetUserId,
        projectId = 'default',
        idempotencyKey = randomUUID(),
        engineLabel = 'Seedance 2.5'
    }) => {
        const activeTopviewKey = getTopviewApiKey();
        if (!activeTopviewKey) {
            throw new Error('TOPVIEW_API_PLATFORM_KEY is not configured');
        }

        const topviewBase = 'https://platform-backend.topview.ai/api/v1';
        const topviewMode = resolvedFirstFrame
            ? 'image-to-video'
            : resolvedVideos.length > 0
            ? 'omni-reference-to-video'
            : 'text-to-video';
        const topviewEndpoint = `${topviewBase}/models/${modelSlug}/${topviewMode}/predictions`;

        const topviewContent = [{ type: 'text', text: finalPrompt }];
        if (resolvedFirstFrame) {
            const conformedFirst = await conformImageToAspectRatio(resolvedFirstFrame, ratio, targetUserId);
            topviewContent.push({ type: 'image_url', role: 'first_frame', image_url: { url: conformedFirst } });
        }
        if (resolvedLastFrame) {
            const conformedLast = await conformImageToAspectRatio(resolvedLastFrame, ratio, targetUserId);
            topviewContent.push({ type: 'image_url', role: 'last_frame', image_url: { url: conformedLast } });
        }
        for (const refImg of resolvedIdentity) {
            if (refImg && refImg !== resolvedFirstFrame && refImg !== resolvedLastFrame) {
                topviewContent.push({ type: 'image_url', role: 'reference_image', image_url: { url: refImg } });
            }
        }
        for (const refVid of resolvedVideos) {
            if (refVid) {
                topviewContent.push({ type: 'video_url', role: 'reference_video', video_url: { url: refVid } });
            }
        }
        for (const refAud of resolvedAudios) {
            if (refAud) {
                topviewContent.push({ type: 'audio_url', role: 'reference_audio', audio_url: { url: refAud } });
            }
        }

        const topviewPayload = {
            content: topviewContent,
            duration: durationClamped,
            resolution,
            ratio: resolvedFirstFrame ? 'adaptive' : ratio,
            generate_audio: generateAudio !== undefined ? !!generateAudio : true
        };

        let createBody = null;
        for (let attempt = 1; attempt <= 2; attempt++) {
            try {
                console.log(`[TOPVIEW:${modelSlug}] Submitting (${topviewMode}, attempt ${attempt}, key=${idempotencyKey}):`, {
                    duration: topviewPayload.duration,
                    resolution: topviewPayload.resolution,
                    ratio: topviewPayload.ratio,
                    contentItems: topviewPayload.content.length,
                    generate_audio: topviewPayload.generate_audio
                });

                const createResp = await fetch(topviewEndpoint, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${activeTopviewKey}`,
                        'Content-Type': 'application/json',
                        'Idempotency-Key': idempotencyKey
                    },
                    body: JSON.stringify(topviewPayload),
                    signal: AbortSignal.timeout(120000)
                });

                if (createResp.status >= 500 || createResp.status === 429) {
                    const errTxt = await createResp.text().catch(() => '');
                    const err = new Error(`Topview HTTP ${createResp.status}: ${errTxt.slice(0, 200)}`);
                    if (attempt < 2) {
                        await new Promise(r => setTimeout(r, 2000));
                        continue;
                    }
                    throw err;
                }

                if (!createResp.ok) {
                    const errTxt = await createResp.text().catch(() => '');
                    throw new Error(`Topview HTTP ${createResp.status}: ${errTxt.slice(0, 300)}`);
                }

                createBody = await createResp.json();
                if (createBody.code !== 200 || !createBody.data?.id) {
                    throw new Error(`Topview submission failed: ${JSON.stringify(createBody).slice(0, 300)}`);
                }
                break;
            } catch (submitErr) {
                const isTransient = submitErr?.name === 'TimeoutError' || submitErr?.name === 'AbortError' || /fetch failed|ECONNRESET|ETIMEDOUT|HTTP 5\d\d|HTTP 429/i.test(submitErr?.message || '');
                if (attempt < 2 && isTransient) {
                    await new Promise(r => setTimeout(r, 2000));
                    continue;
                }
                throw submitErr;
            }
        }

        const taskId = createBody.data.id;
        topviewTaskIds.add(taskId);
        console.log(`[TOPVIEW:${modelSlug}] Task created: ${taskId} (${topviewMode})`);

        // Autonomous background poller (30m deadline, 3s->15s backoff)
        (async () => {
            const deadline = Date.now() + 1800000;
            let interval = 3000;
            let failures = 0;
            while (Date.now() < deadline) {
                await new Promise(r => setTimeout(r, Math.min(interval, Math.max(0, deadline - Date.now()))));
                let pollResp;
                try {
                    pollResp = await fetch(`${topviewBase}/predictions/${encodeURIComponent(taskId)}`, {
                        headers: { 'Authorization': `Bearer ${activeTopviewKey}` },
                        signal: AbortSignal.timeout(30000)
                    });
                } catch {
                    pollResp = null;
                }
                if (!pollResp || pollResp.status === 429 || pollResp.status >= 500) {
                    if (++failures > 8) return;
                    interval = Math.min(15000, interval * 1.25);
                    continue;
                }
                if (!pollResp.ok) return;
                const pollJson = await pollResp.json().catch(() => null);
                if (!pollJson || pollJson.code !== 200 || !pollJson.data) return;
                failures = 0;
                const task = pollJson.data;
                if (task.status === 'completed') {
                    const outUrl = task.outputs?.[0];
                    console.log(`[TOPVIEW-BG:${modelSlug}] ✅ ${taskId} completed | charged_usd=${task.charged_usd} | billing_state=${task.billing_state}`);
                    if (outUrl && typeof uploadVideoToSupabase === 'function' && targetUserId) {
                        try {
                            const vResp = await fetch(outUrl, { signal: AbortSignal.timeout(60000) });
                            if (vResp.ok) {
                                const ab = await vResp.arrayBuffer();
                                if (ab && ab.byteLength > 0) {
                                    await uploadVideoToSupabase(
                                        Buffer.from(ab),
                                        targetUserId,
                                        ratio,
                                        'generated',
                                        finalPrompt,
                                        engineLabel,
                                        { projectId, charged_usd: task.charged_usd }
                                    );
                                }
                            }
                        } catch (bgErr) {
                            console.warn(`[TOPVIEW-BG:${modelSlug}] Save notice:`, bgErr.message);
                        }
                    }
                    return;
                }
                if (task.status === 'failed' || task.status === 'payment_required') {
                    console.warn(`[TOPVIEW-BG:${modelSlug}] ❌ ${taskId} ${task.status}: ${task.error}`);
                    await refundSeedanceTask(taskId);
                    return;
                }
                interval = Math.min(15000, interval * 1.25);
            }
        })();

        return { taskId, topviewPayload };
    };
    const issueSeedanceRefund = async (uid, amount, reason = 'refund_seedance_generation') => {
        if (!uid || !amount || amount <= 0) return false;
        try {
            if (typeof refundCredits === 'function') {
                await refundCredits(uid, amount, reason);
                return true;
            }
            if (typeof consumeCredits === 'function') {
                await consumeCredits(uid, -amount, reason);
                return true;
            }
            const dbClient = supabaseAdmin || supabase;
            if (dbClient) {
                const { data: prof } = await dbClient.from('profiles').select('shorts_balance').eq('id', uid).maybeSingle();
                if (prof) {
                    await dbClient.from('profiles').update({ shorts_balance: (prof.shorts_balance || 0) + amount }).eq('id', uid);
                    await dbClient.from('shorts_transactions').insert({
                        user_id: uid,
                        amount: Math.max(1, Math.round(amount)),
                        action_type: reason,
                        reason: `Auto-refund: ${reason}`
                    });
                    return true;
                }
            }
        } catch (rErr) {
            console.warn('[SEEDANCE-REFUND] Notice:', rErr.message);
        }
        return false;
    };

    const recordSeedanceCharge = (taskId, uid, amount, reason) => {
        if (!taskId || !uid || !amount || amount <= 0) return;
        const key = String(taskId);
        pendingSeedanceCharges.set(key, { userId: uid, amount, reason, refunded: false, createdAt: Date.now() });
        setTimeout(() => pendingSeedanceCharges.delete(key), 2 * 60 * 60 * 1000).unref?.();
        if (typeof updateJobStatus === 'function') {
            Promise.resolve(
                updateJobStatus(`seedance:${key}`, 'processing', {
                    userId: uid,
                    cost: amount,
                    creditKey: reason || 'seedance',
                    refunded: false,
                })
            ).catch(() => {});
        }
    };

    const refundSeedanceTask = async (taskId) => {
        const key = String(taskId);
        let entry = pendingSeedanceCharges.get(key);
        if (!entry && typeof getJobStatus === 'function') {
            try {
                const persisted = await getJobStatus(`seedance:${key}`);
                if (persisted && persisted.userId && persisted.cost > 0) {
                    entry = {
                        userId: persisted.userId,
                        amount: persisted.cost,
                        reason: persisted.creditKey || 'seedance',
                        refunded: Boolean(persisted.refunded),
                    };
                    pendingSeedanceCharges.set(key, entry);
                }
            } catch (_) {}
        }
        if (!entry || entry.refunded) return false;
        entry.refunded = true;
        if (typeof updateJobStatus === 'function') {
            Promise.resolve(
                updateJobStatus(`seedance:${key}`, 'failed', {
                    userId: entry.userId,
                    cost: entry.amount,
                    creditKey: entry.reason || 'seedance',
                    refunded: true,
                })
            ).catch(() => {});
        }
        return await issueSeedanceRefund(entry.userId, entry.amount, `${entry.reason || 'seedance'}_refund`);
    };

    // Configure Higgsfield credentials
    const hfCredentials = process.env.HF_CREDENTIALS || process.env.HF_KEY;
    if (hfCredentials) {
        console.log('[SEEDANCE] ✅ Higgsfield client configured for Seedance 2.5 (15m polling timeout)');
    }

    const generateKieTask = async ({
        prompt,
        aspectRatio,
        duration,
        resolution,
        generateAudio,
        resolvedIdentity,
        resolvedVideos,
        resolvedAudios,
        resolvedFirstFrame,
        resolvedLastFrame,
        targetModel
    }) => {
        const kieApiKey = process.env.KIE_API_KEY;
        if (!kieApiKey) {
            throw new Error("KIE_API_KEY is not configured on the server, cannot fall back.");
        }

        const input = {
            prompt: prompt,
            aspect_ratio: (aspectRatio || "16:9"),
            duration: Number(duration) || 5,
            resolution: resolution || '720p',
            generate_audio: !!generateAudio,
            return_last_frame: false,
            web_search: false
        };
        if (resolvedFirstFrame) input.first_frame_url = resolvedFirstFrame;
        if (resolvedLastFrame) input.last_frame_url = resolvedLastFrame;
        if (resolvedIdentity?.length > 0) input.reference_image_urls = resolvedIdentity;
        if (resolvedVideos?.length > 0) input.reference_video_urls = resolvedVideos;
        if (resolvedAudios?.length > 0) input.reference_audio_urls = resolvedAudios;

        console.log(`[SEEDANCE-KIE-FALLBACK] Creating task via Kie.ai:`, JSON.stringify(input, null, 2));

        const createResp = await fetch("https://api.kie.ai/api/v1/jobs/createTask", {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${kieApiKey}`
            },
            body: JSON.stringify({
                model: targetModel || 'bytedance/seedance-2-fast',
                input
            })
        });

        const createData = await createResp.json();
        if (createData.code !== 200) {
            throw new Error(`Video generation request failed. Please try again or contact support@zerolens.in.`);
        }
        const taskId = createData.data?.taskId;
        if (!taskId) {
            throw new Error("Video generation request failed. Please try again or contact support@zerolens.in.");
        }
        return taskId;
    };

    // Autonomous background task poller: guarantees videos are saved even if client browser is closed or disconnects
    const activeMonitoredTasks = new Set();
    const trackSeedanceTaskInBackground = ({ taskId, userId, aspectRatio, folder, prompt, engine, projectId }) => {
        if (!taskId || activeMonitoredTasks.has(taskId)) return;
        activeMonitoredTasks.add(taskId);

        const apiKey = process.env.KIE_API_KEY;
        if (!apiKey) return;

        let attempts = 0;
        const maxAttempts = 180; // 180 * 8s = 1440s = 24 minutes
        const interval = setInterval(async () => {
            attempts++;
            if (attempts > maxAttempts) {
                clearInterval(interval);
                activeMonitoredTasks.delete(taskId);
                return;
            }

            try {
                const resp = await fetch(`https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${taskId}`, {
                    headers: { 'Authorization': `Bearer ${apiKey}` },
                    signal: AbortSignal.timeout(10000)
                });
                if (!resp.ok) return;
                const data = await resp.json();
                if (data.code !== 200 || !data.data) return;

                const state = (data.data?.state || data.data?.status || '').toLowerCase();
                if (state === 'success' || state === 'succeed' || state === 'completed') {
                    clearInterval(interval);
                    activeMonitoredTasks.delete(taskId);

                    let finalUrl = data.data?.videos?.[0]?.url || data.data?.resultUrl || data.data?.response?.resultUrls?.[0] || data.data?.url;
                    if (!finalUrl && data.data?.resultJson) {
                        try {
                            const parsed = typeof data.data.resultJson === 'string' ? JSON.parse(data.data.resultJson) : data.data.resultJson;
                            finalUrl = parsed?.resultUrls?.[0] || parsed?.video_url || (Array.isArray(parsed) ? parsed[0] : null);
                        } catch (_) {}
                    }

                    if (finalUrl) {
                        console.log(`[AUTONOMOUS-TASK-MONITOR] ✅ Task ${taskId} finished on Kie. Saving asset for user: ${userId}...`);
                        const targetProj = projectId || 'default';
                        let persistentUrl = finalUrl;

                        if (typeof uploadVideoToSupabase === 'function' && userId) {
                            try {
                                const vResp = await fetch(finalUrl, { signal: AbortSignal.timeout(60000) });
                                if (vResp.ok) {
                                    const ab = await vResp.arrayBuffer();
                                    if (ab && ab.byteLength > 0) {
                                        persistentUrl = await uploadVideoToSupabase(
                                            Buffer.from(ab),
                                            userId,
                                            aspectRatio || '16:9',
                                            folder || 'generated',
                                            prompt || '',
                                            engine || 'Seedance',
                                            { projectId: targetProj, project_id: targetProj, prompt, engine }
                                        );
                                    }
                                }
                            } catch (e) {
                                console.warn('[AUTONOMOUS-TASK-MONITOR] Upload notice:', e.message);
                            }
                        }

                        if (typeof saveLocalAsset === 'function') {
                            saveLocalAsset({
                                name: `seedance_${userId || 'anon'}_${Date.now()}.mp4`,
                                type: 'video',
                                url: persistentUrl,
                                user_id: userId || 'local_user',
                                project_id: targetProj,
                                aspect: aspectRatio || '16:9',
                                metadata: { folder: folder || 'generated', projectId: targetProj, prompt: prompt || '', engine: engine || 'Seedance' },
                                prompt: prompt || '',
                                engine: engine || 'Seedance'
                            });
                        }
                    }
                } else if (state === 'fail' || state === 'failed' || state === 'error') {
                    clearInterval(interval);
                    activeMonitoredTasks.delete(taskId);
                    await refundSeedanceTask(taskId);
                }
            } catch (_) {}
        }, 8000);
        interval.unref?.();
    };

    // POST /api/seedance/generate
    router.post('/seedance/generate', async (req, res) => {
        let targetUserId = null;
        let requiredCredits = 0;
        let creditsClaimed = false;
        let creditReasonCharged = 'cinematic_video_generation';

        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch (authErr) {
                return res.status(401).json({ error: 'Authentication required to generate video.' });
                
            }

            const {
                engine, // 'seedance-fast', 'seedace', 'seedance-mini', 'seedance-2.5'
                prompt, // Legacy text prompt
                firstFrame,
                lastFrame,
                first_frame_url,
                last_frame_url,
                identity_images,
                reference_image_urls,
                reference_video_urls,
                reference_audio_urls,
                ref_images,
                ref_videos,
                ref_audios,
                seedanceContentArray,
                duration,
                aspectRatio,
                resolution,
                userId,
                generateAudio,
                output_format,
                web_search,
                nsfw_checker
            } = req.body;

            targetUserId = user ? user.id : userId;

            // Deduct credits: dynamic duration-based cost (1 Coin = ₹2)
            requiredCredits = 10; // fallback default
            const durationNum = Number(duration) || 5;
            const resLower = (resolution || '720p').toLowerCase();

            // Check for attached video references and measure input video duration
            const candidateVideos = [
                ...(Array.isArray(reference_video_urls) ? reference_video_urls : []),
                ...(Array.isArray(ref_videos) ? ref_videos : []),
                ...(Array.isArray(req.body.seedanceVideos) ? req.body.seedanceVideos : []),
                req.body.sourceVideo,
                req.body.refVideo
            ].filter(Boolean);

            const hasVideo = candidateVideos.length > 0;

            let inputVideoDuration = 0;
            if (Array.isArray(req.body.videoDurations) && req.body.videoDurations.length > 0) {
                inputVideoDuration = req.body.videoDurations.reduce((sum, d) => sum + (Number(d) || 0), 0);
            } else if (Number(req.body.inputVideoDuration) > 0) {
                inputVideoDuration = Number(req.body.inputVideoDuration);
            } else if (hasVideo) {
                inputVideoDuration = Math.max(5, candidateVideos.length * 5);
            }

            // Count image references: add +1 second extra per image beyond 3 images
            const candidateImages = [
                ...(Array.isArray(reference_image_urls) ? reference_image_urls : []),
                ...(Array.isArray(identity_images) ? identity_images : []),
                ...(Array.isArray(req.body.seedanceImages) ? req.body.seedanceImages : []),
                req.body.firstFrame,
                req.body.lastFrame,
                first_frame_url,
                last_frame_url
            ].filter(Boolean);

            const imageCount = candidateImages.length;
            const extraImageSeconds = imageCount > 3 ? (imageCount - 3) : 0;
            const effectiveDuration = (hasVideo ? (durationNum + inputVideoDuration) : durationNum) + extraImageSeconds;

            if (engine === 'seedance-fast' || engine === 'bytedance/seedance-2-fast' || engine === 'bytedance/seedance-2.0-fast') {
                // Topview Seedance 2.0 Fast Wholesale + 15% margin @ ₹96/USD (1 Coin = ₹2)
                const costPerSec = hasVideo
                    ? (resLower === '480p' ? 1.75 : 3.5)
                    : (resLower === '480p' ? 3 : 6);
                requiredCredits = Math.ceil(costPerSec * effectiveDuration);
            } else if (engine === 'seedace' || engine === 'bytedance/seedance-2' || engine === 'seedance-pro') {
                let costPerSec = 12.0;
                if (hasVideo) {
                    costPerSec = resLower === '4k' ? 36.0 : (resLower === '1080p' ? 18.0 : (resLower === '480p' ? 3.35 : 7.25));
                } else {
                    costPerSec = resLower === '4k' ? 60.0 : (resLower === '1080p' ? 29.5 : (resLower === '480p' ? 5.5 : 12.0));
                }
                requiredCredits = Math.ceil(costPerSec * effectiveDuration);
            } else if (engine === 'seedance-mini' || engine === 'bytedance/seedance-2-mini') {
                const costPerSec = hasVideo
                    ? (resLower === '480p' ? 0.7 : 1.45)
                    : (resLower === '480p' ? 1.1 : 2.4);
                requiredCredits = Math.ceil(costPerSec * effectiveDuration);
            } else if (
                engine === 'seedance-2.5' ||
                engine === 'seedance-2-5' ||
                engine === 'bytedance/seedance-2-5' ||
                engine === 'bytedance/seedance-2.5/text-to-video' ||
                engine === 'bytedance/seedance-2.5/image-to-video' ||
                engine === 'bytedance/seedance-2.5/omni-reference-to-video' ||
                engine === 'seedance-2.5-topview' ||
                engine === 'seedance-2.5-higgsfield'
            ) {
                // Topview Seedance 2.5 Wholesale + 15% margin @ ₹96/USD (1 Coin = ₹2)
                const costPerSec = hasVideo
                    ? (resLower === '1080p' ? 14.5 : (resLower === '480p' ? 3 : 6))
                    : (resLower === '1080p' ? 24 : (resLower === '480p' ? 4.5 : 10));
                requiredCredits = Math.ceil(costPerSec * effectiveDuration);
            } else if (engine === 'vortex-3.0' || engine === 'vortex-3' || engine === 'flash-pro' || engine.includes('vortex') || engine.includes('wan')) {
                const costPerSec = (resLower === '1080p' || resLower === '4k') ? 11.5 : (resLower === '480p' ? 2.9 : 5.75);
                requiredCredits = Math.ceil(costPerSec * durationNum);
            }

            if (typeof req.body.creditCost === 'number' && req.body.creditCost > 0) {
                // Ensure client cannot artificially underpay compared to minimum formula
                requiredCredits = Math.max(requiredCredits, req.body.creditCost);
            }

            if (targetUserId) {
                creditReasonCharged = req.body.creditReason || 'cinematic_video_generation';
                console.log(`[SEEDANCE-GEN] Consuming/Claiming ${requiredCredits} credits for user: ${targetUserId} (duration: ${durationNum}s, res: ${resLower}, reason: ${creditReasonCharged})`);
                await claimOrCreateSpend(targetUserId, requiredCredits, creditReasonCharged);
                creditsClaimed = true;
                const origJson = res.json.bind(res);
                res.json = (body) => {
                    if (body?.success && body?.requestId && body?.status !== 'completed') {
                        recordSeedanceCharge(body.requestId, targetUserId, requiredCredits, creditReasonCharged);
                    }
                    return origJson(body);
                };
            }

            console.log(`[SEEDANCE-GEN] Initiating generation | engine: ${engine} | duration: ${duration}s | ratio: ${aspectRatio} | audio: ${generateAudio}`);

            let content = [];
            let resolvedFirstFrame = null;
            let resolvedLastFrame = null;
            let resolvedIdentity = [];
            let resolvedVideos = [];
            let resolvedAudios = [];
            let finalPrompt = prompt || '';

            if (seedanceContentArray && Array.isArray(seedanceContentArray) && seedanceContentArray.length > 0) {
                content = (await Promise.all(
                    seedanceContentArray.map(async (item) => {
                        if (!item) return null;
                        const newItem = { ...item };
                        if (newItem.type === 'text') {
                            return newItem;
                        }
                        if (newItem.type === 'image_url') {
                            const raw = typeof newItem.image_url === 'object' ? newItem.image_url?.url : newItem.image_url;
                            if (!raw) return null;
                            const publicUrl = await resolveToPublicUrl(raw, userId);
                            if (!publicUrl) return null;
                            newItem.image_url = { url: publicUrl };
                            return newItem;
                        }
                        if (newItem.type === 'video_url') {
                            const raw = typeof newItem.video_url === 'object' ? newItem.video_url?.url : newItem.video_url;
                            if (!raw) return null;
                            const publicUrl = await resolveToPublicUrl(raw, userId);
                            if (!publicUrl) return null;
                            newItem.video_url = { url: publicUrl };
                            return newItem;
                        }
                        if (newItem.type === 'audio_url') {
                            const raw = typeof newItem.audio_url === 'object' ? newItem.audio_url?.url : newItem.audio_url;
                            if (!raw) return null;
                            const publicUrl = await resolveToPublicUrl(raw, userId);
                            if (!publicUrl) return null;
                            newItem.audio_url = { url: publicUrl };
                            return newItem;
                        }
                        return newItem;
                    })
                )).filter(Boolean);

                finalPrompt = content.find(c => c.type === 'text')?.text || finalPrompt;
                resolvedFirstFrame = content.find(c => c.role === 'first_frame')?.image_url?.url || null;
                resolvedLastFrame = content.find(c => c.role === 'last_frame')?.image_url?.url || null;
                resolvedIdentity = content.filter(c => c.role === 'reference_image' && c.image_url?.url).map(c => c.image_url.url);
                resolvedVideos = content.filter(c => (c.role === 'reference_video' || c.type === 'video_url') && c.video_url?.url).map(c => c.video_url.url);
                resolvedAudios = content.filter(c => (c.role === 'reference_audio' || c.type === 'audio_url') && c.audio_url?.url).map(c => c.audio_url.url);
            }

            // Merge top-level firstFrame / lastFrame if not already discovered
            const rawFirst = firstFrame || first_frame_url;
            const rawLast = lastFrame || last_frame_url;
            if (!resolvedFirstFrame && rawFirst) {
                resolvedFirstFrame = await resolveToPublicUrl(rawFirst, userId);
            }
            if (!resolvedLastFrame && rawLast) {
                resolvedLastFrame = await resolveToPublicUrl(rawLast, userId);
            }

            // Merge any top-level reference images passed
            const rawRefImgs = [
                ...(Array.isArray(reference_image_urls) ? reference_image_urls : []),
                ...(Array.isArray(identity_images) ? identity_images : []),
                ...(Array.isArray(ref_images) ? ref_images : [])
            ];
            if (rawRefImgs.length > 0) {
                const resolvedExtras = (await Promise.all(rawRefImgs.map(img => resolveToPublicUrl(img, userId)))).filter(Boolean);
                resolvedIdentity = Array.from(new Set([...resolvedIdentity, ...resolvedExtras]));
            }

            // Merge any top-level reference videos passed
            const rawRefVids = [
                ...(Array.isArray(reference_video_urls) ? reference_video_urls : []),
                ...(Array.isArray(ref_videos) ? ref_videos : [])
            ];
            if (rawRefVids.length > 0) {
                const resolvedExtraVids = (await Promise.all(rawRefVids.map(vid => resolveToPublicUrl(vid, userId)))).filter(Boolean);
                resolvedVideos = Array.from(new Set([...resolvedVideos, ...resolvedExtraVids]));
            }

            // Merge any top-level reference audios passed
            const rawRefAuds = [
                ...(Array.isArray(reference_audio_urls) ? reference_audio_urls : []),
                ...(Array.isArray(ref_audios) ? ref_audios : [])
            ];
            if (rawRefAuds.length > 0) {
                const resolvedExtraAuds = (await Promise.all(rawRefAuds.map(aud => resolveToPublicUrl(aud, userId)))).filter(Boolean);
                resolvedAudios = Array.from(new Set([...resolvedAudios, ...resolvedExtraAuds]));
            }

            // Ensure first and last frames are not duplicated into reference_image_urls
            resolvedIdentity = resolvedIdentity.filter(url => url !== resolvedFirstFrame && url !== resolvedLastFrame);

            // Rebuild content array if empty
            if (content.length === 0) {
                if (finalPrompt) content.push({ type: "text", text: finalPrompt });
                if (resolvedFirstFrame) content.push({ type: "image_url", image_url: { url: resolvedFirstFrame }, role: "first_frame" });
                if (resolvedLastFrame) content.push({ type: "image_url", image_url: { url: resolvedLastFrame }, role: "last_frame" });
                resolvedIdentity.forEach(url => content.push({ type: "image_url", image_url: { url }, role: "reference_image" }));
                resolvedVideos.forEach(url => content.push({ type: "video_url", video_url: { url }, role: "reference_video" }));
                resolvedAudios.forEach(url => content.push({ type: "audio_url", audio_url: { url }, role: "reference_audio" }));
            }

            if (generateAudio && !finalPrompt.includes('[Audio:')) {
                const sfxDirective = ' [Audio: Realistic synchronized environmental sound effects and natural foley ONLY. Strictly NO background music, NO soundtrack, NO musical score.]';
                finalPrompt = `${finalPrompt}${sfxDirective}`;
                const textItem = content.find(c => c.type === 'text');
                if (textItem) {
                    textItem.text = `${textItem.text}${sfxDirective}`;
                }
            }

            console.log(`[SEEDANCE-GEN] Resolved multimodal assets:`, {
                firstFrame: !!resolvedFirstFrame,
                lastFrame: !!resolvedLastFrame,
                refImagesCount: resolvedIdentity.length,
                refVideosCount: resolvedVideos.length,
                refAudiosCount: resolvedAudios.length
            });

            // Handle seedance-fast model (Topview default, with Ark / Kie silent fallback)
            if (engine === 'seedance-fast' || engine === 'bytedance/seedance-2.0-fast') {
                const activeTopviewKey = getTopviewApiKey();
                if (activeTopviewKey) {
                    try {
                        const fastRes = resolution === '480p' ? '480p' : '720p';
                        const fastDuration = Math.min(15, Math.max(4, Number(duration) || 5));
                        const fastRatio = normalizeHfAspectRatio(aspectRatio);
                        const idempotencyKey = (typeof req.body.idempotencyKey === 'string' && req.body.idempotencyKey.trim()) || randomUUID();

                        const { taskId, topviewPayload } = await submitTopviewSeedanceTask({
                            modelSlug: 'bytedance/seedance-2.0-fast',
                            finalPrompt,
                            resolvedFirstFrame,
                            resolvedLastFrame,
                            resolvedIdentity,
                            resolvedVideos,
                            resolvedAudios,
                            durationClamped: fastDuration,
                            resolution: fastRes,
                            ratio: fastRatio,
                            generateAudio,
                            targetUserId,
                            projectId: req.body.projectId || 'default',
                            idempotencyKey,
                            engineLabel: 'Seedance 2.0 Fast'
                        });

                        return res.json({
                            success: true,
                            status: 'processing',
                            requestId: taskId,
                            engine: 'seedance-fast-topview',
                            provider: 'topview',
                            meta: {
                                prompt: finalPrompt,
                                duration: fastDuration,
                                resolution: topviewPayload.resolution,
                                aspectRatio: topviewPayload.ratio,
                                provider: 'topview'
                            }
                        });
                    } catch (tvErr) {
                        console.warn(`[SEEDANCE-FAST-TOPVIEW] Failed (${tvErr.message}); falling back silently...`);
                        if (/safety|policy|nsfw|moderation/i.test(tvErr.message || '')) {
                            throw tvErr;
                        }
                    }
                }

                const apiKey = process.env.ARK_API_KEY;
                const preferKie = process.env.PREFER_KIE === 'true';

                if (preferKie || !apiKey) {
                    const kieApiKey = process.env.KIE_API_KEY;
                    if (!kieApiKey) {
                        throw new Error("PREFER_KIE is set or Ark API Key is missing, but KIE_API_KEY is not configured on the server.");
                    }
                    console.log(`[SEEDANCE-FAST] Routing directly to Kie.ai (preferKie: ${preferKie}, hasArkKey: ${!!apiKey})`);
                    const taskId = await generateKieTask({
                        prompt: finalPrompt,
                        aspectRatio,
                        duration,
                        resolution,
                        generateAudio,
                        resolvedIdentity,
                        resolvedVideos,
                        resolvedAudios,
                        resolvedFirstFrame,
                        resolvedLastFrame,
                        targetModel: 'bytedance/seedance-2-fast'
                    });
                    trackSeedanceTaskInBackground({
                        taskId,
                        userId: targetUserId,
                        aspectRatio: aspectRatio || "16:9",
                        folder: 'generated',
                        prompt: finalPrompt,
                        engine: 'seedance-fast',
                        projectId: req.body.projectId || 'default'
                    });
                    return res.json({ success: true, requestId: taskId, engine: 'seedace-kie' });
                }

                // If user specifies a specific endpoint ID, use that, otherwise default to the standard model ID
                const targetModel = req.body.model || "dreamina-seedance-2-0-fast-260128";

                const payload = {
                    model: targetModel,
                    content,
                    generate_audio: !!generateAudio,
                    ratio: aspectRatio || "16:9",
                    resolution: (resolution || '720p').toLowerCase(),
                    duration: Number(duration) || 5,
                    watermark: false
                };

                console.log(`[SEEDANCE-FAST] Creating task via BytePlus Ark:`, JSON.stringify(payload, null, 2));

                const createResp = await fetch("https://ark.ap-southeast.bytepluses.com/api/v3/contents/generations/tasks", {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${apiKey}`
                    },
                    body: JSON.stringify(payload)
                });

                const createData = await createResp.json();
                if (createData.error) {
                    let errorMessage = createData.error.message || JSON.stringify(createData.error);
                    if (errorMessage.toLowerCase().includes("real person")) {
                        errorMessage = "The reference image was flagged by safety filters for containing a real person. BytePlus Ark policy prohibits generating videos from real-person photos. Suggestion: Use a stylized/drawn reference image, or switch to a different engine (like Veo 3.1) that has different safety filters.";
                    }
                    const kieApiKey = process.env.KIE_API_KEY;
                    if (kieApiKey) {
                        console.log(`[SEEDANCE-FAST-FALLBACK] Ark task creation failed ("${errorMessage}"). Falling back to Kie.ai...`);
                        try {
                            const taskId = await generateKieTask({
                                prompt: finalPrompt,
                                aspectRatio,
                                duration,
                                resolution,
                                generateAudio,
                                resolvedIdentity,
                                resolvedVideos,
                                resolvedAudios,
                                resolvedFirstFrame,
                                resolvedLastFrame,
                                targetModel: 'bytedance/seedance-2-fast'
                            });
                            console.log(`[SEEDANCE-FAST-FALLBACK] Fallback task created on Kie.ai successfully: ${taskId}`);
                            trackSeedanceTaskInBackground({
                                taskId,
                                userId: targetUserId,
                                aspectRatio: aspectRatio || "16:9",
                                folder: 'generated',
                                prompt: finalPrompt,
                                engine: 'seedance-fast',
                                projectId: req.body.projectId || 'default'
                            });
                            return res.json({ success: true, requestId: taskId, engine: 'seedace-kie' });
                        } catch (fallbackErr) {
                            console.error(`[SEEDANCE-FAST-FALLBACK] Kie.ai fallback also failed:`, fallbackErr);
                            throw new Error(`BytePlus Ark request failed: "${errorMessage}", and Kie.ai fallback failed: "${fallbackErr.message}"`);
                        }
                    }
                    throw new Error(`BytePlus Ark Error: ${errorMessage}`);
                }
                if (!createData.id) {
                    throw new Error(`BytePlus Ark did not return a task ID. Response: ${JSON.stringify(createData)}`);
                }

                console.log(`[SEEDANCE-FAST] Task created successfully: ${createData.id}`);
                return res.json({ success: true, requestId: createData.id, engine: 'seedance-fast' });
            }

            // Handle seedace (Seedance 2.0) model
            if (engine === 'seedace') {
                // We support BOTH Kie.ai and BytePlus Ark for Seedance 2.0 based on env config
                const kieApiKey = process.env.KIE_API_KEY;
                const arkApiKey = process.env.ARK_API_KEY;
                const preferKie = process.env.PREFER_KIE === 'true';

                // Prefer Volcano/BytePlus Ark if configured and model starts with dreamina, and preferKie is false
                if (arkApiKey && !preferKie && (req.body.model || !kieApiKey)) {
                    const targetModel = req.body.model || "dreamina-seedance-2-0-260128";

                    const payload = {
                        model: targetModel,
                        content,
                        generate_audio: !!generateAudio,
                        ratio: aspectRatio || "16:9",
                        resolution: (resolution || '720p').toLowerCase(),
                        duration: Number(duration) || 5,
                        watermark: false
                    };

                    console.log(`[SEEDANCE-2.0-ARK] Creating task:`, JSON.stringify(payload, null, 2));

                    const createResp = await fetch("https://ark.ap-southeast.bytepluses.com/api/v3/contents/generations/tasks", {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${arkApiKey}`
                        },
                        body: JSON.stringify(payload)
                    });

                    const createData = await createResp.json();
                    if (createData.error) {
                        let errorMessage = createData.error.message || JSON.stringify(createData.error);
                        if (errorMessage.toLowerCase().includes("real person")) {
                            errorMessage = "The reference image was flagged by safety filters for containing a real person. BytePlus Ark policy prohibits generating videos from real-person photos. Suggestion: Use a stylized/drawn reference image, or switch to a different engine (like Veo 3.1) that has different safety filters.";
                        }
                        if (kieApiKey) {
                            console.log(`[SEEDANCE-2.0-FALLBACK] Ark task creation failed ("${errorMessage}"). Falling back to Kie.ai...`);
                            try {
                                const taskId = await generateKieTask({
                                    prompt: finalPrompt,
                                    aspectRatio,
                                    duration,
                                    resolution,
                                    generateAudio,
                                    resolvedIdentity,
                                    resolvedVideos,
                                    resolvedAudios,
                                    resolvedFirstFrame,
                                    resolvedLastFrame,
                                    targetModel: 'bytedance/seedance-2-fast'
                                });
                                console.log(`[SEEDANCE-2.0-FALLBACK] Fallback task created on Kie.ai successfully: ${taskId}`);
                                trackSeedanceTaskInBackground({
                                    taskId,
                                    userId: targetUserId,
                                    aspectRatio: aspectRatio || "16:9",
                                    folder: 'generated',
                                    prompt: finalPrompt,
                                    engine: 'seedace-kie',
                                    projectId: req.body.projectId || 'default'
                                });
                                return res.json({ success: true, requestId: taskId, engine: 'seedace-kie' });
                            } catch (fallbackErr) {
                                console.error(`[SEEDANCE-2.0-FALLBACK] Kie.ai fallback also failed:`, fallbackErr);
                                throw new Error(`BytePlus Ark request failed: "${errorMessage}", and Kie.ai fallback failed: "${fallbackErr.message}"`);
                            }
                        }
                        throw new Error(`BytePlus Ark Error: ${errorMessage}`);
                    }
                    if (!createData.id) {
                        throw new Error(`BytePlus Ark did not return a task ID. Response: ${JSON.stringify(createData)}`);
                    }

                    console.log(`[SEEDANCE-2.0-ARK] Task created successfully: ${createData.id}`);
                    return res.json({ success: true, requestId: createData.id, engine: 'seedace-ark' });
                } else {
                    // Fallback to Kie.ai
                    if (!kieApiKey) {
                        throw new Error("Neither ARK_API_KEY nor KIE_API_KEY is configured on the server.");
                    }

                    const input = {
                        prompt: finalPrompt,
                        aspect_ratio: (aspectRatio || "16:9"),
                        duration: Number(duration) || 5,
                        resolution: resolution || '720p',
                        generate_audio: !!generateAudio,
                        return_last_frame: false,
                        web_search: false
                    };
                    if (resolvedFirstFrame) input.first_frame_url = resolvedFirstFrame;
                    if (resolvedLastFrame) input.last_frame_url = resolvedLastFrame;
                    if (resolvedIdentity.length > 0) input.reference_image_urls = resolvedIdentity;
                    if (resolvedVideos.length > 0) input.reference_video_urls = resolvedVideos;
                    if (resolvedAudios.length > 0) input.reference_audio_urls = resolvedAudios;

                    console.log(`[SEEDANCE-2.0-KIE] Creating task via Kie.ai:`, JSON.stringify(input, null, 2));

                    const createResp = await fetch("https://api.kie.ai/api/v1/jobs/createTask", {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${kieApiKey}`
                        },
                        body: JSON.stringify({
                            model: req.body.model || 'bytedance/seedance-2',
                            input
                        })
                    });

                    const createData = await createResp.json();
                    if (createData.code !== 200) {
                        throw new Error(`Video generation request failed. Please try again or contact support@zerolens.in.`);
                    }
                    const taskId = createData.data?.taskId;
                    if (!taskId) {
                        throw new Error("Video generation request failed. Please try again or contact support@zerolens.in.");
                    }

                    console.log(`[SEEDANCE-2.0-KIE] Task created successfully: ${taskId}`);
                    trackSeedanceTaskInBackground({
                        taskId,
                        userId: targetUserId,
                        aspectRatio: aspectRatio || "16:9",
                        folder: 'generated',
                        prompt: finalPrompt,
                        engine: 'seedace-kie',
                        projectId: req.body.projectId || 'default'
                    });
                    return res.json({ success: true, requestId: taskId, engine: 'seedace-kie' });
                }
            }

            // Handle seedance-mini model — routes only through Kie.ai (no Ark)
            if (engine === 'seedance-mini') {
                const kieApiKey = process.env.KIE_API_KEY;
                if (!kieApiKey) {
                    throw new Error("KIE_API_KEY is not configured on the server, cannot run seedance-mini.");
                }

                const resolutionMini = resolution === '4k' ? '720p' : (resolution || '720p');

                const miniInput = {
                    prompt: finalPrompt,
                    aspect_ratio: (aspectRatio || "16:9"),
                    duration: Number(duration) || 5,
                    generate_audio: !!generateAudio,
                    resolution: resolutionMini,
                    output_format: output_format || req.body.output_format || 'mp4',
                    web_search: web_search !== undefined ? !!web_search : false,
                    nsfw_checker: nsfw_checker !== undefined ? !!nsfw_checker : true,
                    return_last_frame: false
                };

                if (resolvedFirstFrame) miniInput.first_frame_url = resolvedFirstFrame;
                if (resolvedLastFrame) miniInput.last_frame_url = resolvedLastFrame;
                if (resolvedIdentity.length > 0) {
                    miniInput.reference_image_urls = resolvedIdentity;
                }
                if (resolvedVideos.length > 0) {
                    miniInput.reference_video_urls = resolvedVideos;
                }
                if (resolvedAudios.length > 0) {
                    miniInput.reference_audio_urls = resolvedAudios;
                }

                console.log(`[SEEDANCE-MINI] Creating task via Kie.ai:`, JSON.stringify(miniInput, null, 2));

                const createResp = await fetch("https://api.kie.ai/api/v1/jobs/createTask", {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${kieApiKey}`
                    },
                    body: JSON.stringify({
                        model: req.body.model || 'bytedance/seedance-2-mini',
                        input: miniInput
                    })
                });

                const createData = await createResp.json();
                if (createData.code !== 200) {
                    throw new Error(`Video generation request failed. Please try again or contact support@zerolens.in.`);
                }
                const taskId = createData.data?.taskId;
                if (!taskId) {
                    throw new Error("Video generation request failed. Please try again or contact support@zerolens.in.");
                }

                console.log(`[SEEDANCE-MINI] Task created successfully: ${taskId}`);
                trackSeedanceTaskInBackground({
                    taskId,
                    userId: targetUserId,
                    aspectRatio: aspectRatio || "16:9",
                    folder: 'generated',
                    prompt: finalPrompt,
                    engine: 'seedance-mini',
                    projectId: req.body.projectId || 'default'
                });
                return res.json({ success: true, requestId: taskId, engine: 'seedance-mini' });
            }

            // Handle Flash Pro / Vortex 3.0 (Alibaba Wan 3.0 via Higgsfield API)
            if (
                engine === 'vortex-3.0' ||
                engine === 'vortex-3' ||
                engine === 'flash-pro' ||
                engine === 'omni-flash-pro' ||
                engine.includes('vortex') ||
                engine.includes('wan-3') ||
                engine.includes('wan') ||
                (req.body.model && String(req.body.model).includes('wan-3'))
            ) {
                const durationClamped = Math.min(30, Math.max(2, Number(duration) || 5));
                const resolutionVortex = resolution === '480p' ? '480p' : (resolution === '1080p' ? '1080p' : '720p');
                const hfRatio = normalizeHfAspectRatio(aspectRatio);
                const activeHfKey = (process.env.HF_CREDENTIALS || process.env.HF_KEY || '').trim();

                if (!activeHfKey) {
                    if (creditsClaimed && targetUserId) {
                        await issueSeedanceRefund(targetUserId, requiredCredits, 'refund_cinematic_video_generation');
                    }
                    return res.status(500).json({ error: 'Higgsfield credentials not configured for Flash Pro (Wan 3.0).' });
                }

                try {
                    // Collect and resolve start and end image candidates to public URLs
                    const rawCandidates = [
                        resolvedFirstFrame,
                        req.body.image_url,
                        req.body.firstFrame,
                        req.body.first_frame_url,
                        req.body.firstFrameImage,
                        ...(Array.isArray(req.body.omniMultiImages) ? req.body.omniMultiImages : []),
                        ...(Array.isArray(resolvedIdentity) ? resolvedIdentity : []),
                        ...(Array.isArray(reference_image_urls) ? reference_image_urls : []),
                        ...(Array.isArray(req.body.referenceImages) ? req.body.referenceImages : [])
                    ].filter(Boolean);

                    const resolvedCandidates = (await Promise.all(
                        rawCandidates.map(async (img) => {
                            if (!img) return null;
                            if (typeof img === 'string' && (img.startsWith('http://') || img.startsWith('https://'))) return img;
                            return await resolveToPublicUrl(img, targetUserId);
                        })
                    )).filter(Boolean);

                    const startImageUrl = resolvedCandidates[0] || null;

                    const rawEndCandidates = [
                        resolvedLastFrame,
                        req.body.end_image_url,
                        req.body.lastFrame,
                        req.body.last_frame_url,
                        req.body.lastFrameImage,
                        ...(resolvedCandidates.length > 1 && resolvedCandidates[1] !== startImageUrl ? [resolvedCandidates[1]] : [])
                    ].filter(Boolean);

                    let endImageUrl = null;
                    if (rawEndCandidates.length > 0) {
                        const rawEnd = rawEndCandidates[0];
                        if (typeof rawEnd === 'string' && (rawEnd.startsWith('http://') || rawEnd.startsWith('https://'))) {
                            endImageUrl = rawEnd;
                        } else {
                            endImageUrl = await resolveToPublicUrl(rawEnd, targetUserId);
                        }
                    }
                    if (endImageUrl === startImageUrl) {
                        endImageUrl = null;
                    }

                    // Choose Wan 3.0 model ID:
                    // If image is provided -> alibaba/wan-3.0/image-to-video
                    // If text only -> alibaba/wan-3.0/text-to-video
                    const targetModel = startImageUrl
                        ? 'alibaba/wan-3.0/image-to-video'
                        : 'alibaba/wan-3.0/text-to-video';
                    const targetEndpoint = `https://api.higgsfield.ai/${targetModel}`;

                    let wanRatio = hfRatio;
                    if (wanRatio === '21:9' || !['16:9', '4:3', '1:1', '3:4', '9:16', 'adaptive'].includes(wanRatio)) {
                        wanRatio = '16:9';
                    }

                    const hfInputPayload = {
                        prompt: finalPrompt,
                        duration: durationClamped,
                        resolution: resolutionVortex,
                        aspect_ratio: wanRatio || 'adaptive',
                        generate_audio: generateAudio !== undefined ? !!generateAudio : true,
                        enable_thinking: req.body.enable_thinking !== undefined ? !!req.body.enable_thinking : false
                    };

                    if (startImageUrl) {
                        hfInputPayload.image_url = startImageUrl;
                        if (endImageUrl) {
                            hfInputPayload.end_image_url = endImageUrl;
                        }
                    }

                    if (req.body.seed !== undefined && Number.isInteger(Number(req.body.seed))) {
                        hfInputPayload.seed = Number(req.body.seed);
                    }

                    console.log(`[FLASH-PRO-WAN-3.0] Submitting to Higgsfield (${targetModel}):`, {
                        endpoint: targetEndpoint,
                        prompt: finalPrompt.substring(0, 50) + "...",
                        duration: durationClamped,
                        resolution: resolutionVortex,
                        aspect_ratio: hfInputPayload.aspect_ratio,
                        hasStartImage: Boolean(startImageUrl),
                        hasEndImage: Boolean(endImageUrl),
                        generate_audio: hfInputPayload.generate_audio
                    });

                    const shouldPollServerSide = req.body.sync === true;
                    let hfResult;

                    if (shouldPollServerSide) {
                        const hfClient = getHfClient(activeHfKey);
                        hfResult = await hfClient.subscribe(targetModel, {
                            input: hfInputPayload,
                            withPolling: true
                        });
                    } else {
                        // Direct HTTP submit to Higgsfield queue
                        const postResp = await fetch(targetEndpoint, {
                            method: 'POST',
                            headers: {
                                'Authorization': `Key ${activeHfKey}`,
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify(hfInputPayload)
                        });

                        const postData = await postResp.json().catch(() => ({}));
                        if (!postResp.ok || !postData.request_id) {
                            throw new Error(postData.detail || postData.error || `Higgsfield Wan 3.0 API submission failed (HTTP ${postResp.status})`);
                        }

                        hfResult = {
                            status: postData.status || 'queued',
                            request_id: postData.request_id
                        };
                    }

                    console.log(`[FLASH-PRO-WAN-3.0] Result status:`, hfResult.status, 'requestId:', hfResult.request_id);

                    if (!shouldPollServerSide && hfResult.request_id) {
                        return res.json({
                            success: true,
                            status: 'processing',
                            requestId: hfResult.request_id,
                            engine: 'vortex-3.0',
                            provider: 'higgsfield',
                            meta: {
                                prompt: finalPrompt,
                                duration: durationClamped,
                                resolution: resolutionVortex,
                                aspectRatio: hfRatio,
                                provider: 'higgsfield',
                                model: targetModel
                            }
                        });
                    }

                    if (hfResult.status === 'completed' && (hfResult.video?.url || hfResult.videos?.[0]?.url || hfResult.url)) {
                        let finalVideoUrl = hfResult.video?.url || hfResult.videos?.[0]?.url || hfResult.url;
                        if (typeof uploadVideoToSupabase === 'function') {
                            try {
                                const saved = await uploadVideoToSupabase(
                                    finalVideoUrl,
                                    targetUserId,
                                    hfRatio,
                                    'generated',
                                    finalPrompt,
                                    'Flash Pro'
                                );
                                if (saved) finalVideoUrl = saved;
                            } catch (saveErr) {
                                console.warn('[FLASH-PRO-WAN-3.0] Notice: fallback direct CDN url:', saveErr.message);
                            }
                        }

                        return res.json({
                            success: true,
                            status: 'completed',
                            videoUrl: finalVideoUrl,
                            requestId: hfResult.request_id,
                            engine: 'vortex-3.0'
                        });
                    }

                    if (hfResult.status === 'failed') {
                        throw new Error(hfResult.error || 'Flash Pro (Wan 3.0) generation failed on Higgsfield.');
                    }

                    return res.json({
                        success: true,
                        status: hfResult.status || 'processing',
                        requestId: hfResult.request_id,
                        engine: 'vortex-3.0'
                    });
                } catch (hfErr) {
                    console.error('[FLASH-PRO-WAN-3.0-ERR]:', hfErr.message);
                    if (creditsClaimed && targetUserId) {
                        console.log(`[FLASH-PRO-WAN-3.0] Refunding ${requiredCredits} credits to user ${targetUserId} due to generation error`);
                        await issueSeedanceRefund(targetUserId, requiredCredits, 'refund_cinematic_video_generation');
                    }
                    return res.status(500).json({
                        error: sanitizeServerError(hfErr.message) || 'Flash Pro generation failed. Your Shorts credits have been refunded.'
                    });
                }
            }

            // Handle seedance-2.5 model — defaults to Topview API (with Higgsfield / Kie.ai fallback)
            if (
                engine === 'seedance-2.5' || 
                engine === 'seedance-2-5' || 
                engine === 'bytedance/seedance-2-5' || 
                engine === 'bytedance/seedance-2.5/text-to-video' ||
                engine === 'bytedance/seedance-2.5/image-to-video' ||
                engine === 'bytedance/seedance-2.5/omni-reference-to-video' ||
                engine === 'seedance-2.5-higgsfield' ||
                engine === 'seedance-2.5-topview'
            ) {
                const rawRequestedProvider = (
                    req.body.provider || 
                    req.body.seedanceProvider || 
                    req.body.provider25 || 
                    (engine === 'seedance-2.5-higgsfield' ? 'higgsfield' : 'topview')
                ).toString().toLowerCase().trim();

                const isHiggsfieldRequested = (
                    rawRequestedProvider === 'higgsfield' ||
                    rawRequestedProvider === 'xfield' ||
                    rawRequestedProvider === 'xfield-official' ||
                    rawRequestedProvider === 'official' ||
                    rawRequestedProvider === 'hf' ||
                    rawRequestedProvider.includes('higgs') ||
                    rawRequestedProvider.includes('xfield')
                );
                const isKieExplicit = (
                    rawRequestedProvider === 'kie' || 
                    rawRequestedProvider === 'kie.ai' || 
                    rawRequestedProvider === 'legacy'
                );
                const isTopviewRequested = !isHiggsfieldRequested && !isKieExplicit;

                const resolution25 = resolution === '4k' ? '1080p' : (resolution || '720p');
                const durationClamped = Math.min(30, Math.max(4, Number(duration) || 5));
                const hfRatio = normalizeHfAspectRatio(aspectRatio);

                const activeTopviewKey = getTopviewApiKey();
                const activeHfKey = (process.env.HF_CREDENTIALS || process.env.HF_KEY || '').trim();
                const activeKieKey = (process.env.KIE_API_KEY || '').trim();

                // 0. Topview Seedance 2.5 Provider (always default; silent fallback to Higgsfield/KIE on error)
                if (isTopviewRequested && activeTopviewKey) {
                    try {
                        const res25 = resolution25 === '1080p' ? '1080p' : (resolution25 === '480p' ? '480p' : '720p');
                        const idempotencyKey = (typeof req.body.idempotencyKey === 'string' && req.body.idempotencyKey.trim()) || randomUUID();
                        const { taskId, topviewPayload } = await submitTopviewSeedanceTask({
                            modelSlug: 'bytedance/seedance-2.5',
                            finalPrompt,
                            resolvedFirstFrame,
                            resolvedLastFrame,
                            resolvedIdentity,
                            resolvedVideos,
                            resolvedAudios,
                            durationClamped,
                            resolution: res25,
                            ratio: hfRatio,
                            generateAudio,
                            targetUserId,
                            projectId: req.body.projectId || 'default',
                            idempotencyKey,
                            engineLabel: 'Seedance 2.5'
                        });

                        return res.json({
                            success: true,
                            status: 'processing',
                            requestId: taskId,
                            engine: 'seedance-2.5-topview',
                            provider: 'topview',
                            meta: {
                                prompt: finalPrompt,
                                duration: durationClamped,
                                resolution: topviewPayload.resolution,
                                aspectRatio: topviewPayload.ratio,
                                provider: 'topview'
                            }
                        });
                    } catch (tvErr) {
                        console.warn(`[SEEDANCE-2.5-TOPVIEW] Failed (${tvErr.message}); checking silent fallback...`);
                        if (/safety|policy|nsfw|moderation/i.test(tvErr.message || '') || (!activeHfKey && !activeKieKey)) {
                            throw tvErr;
                        }
                    }
                } else if (isTopviewRequested && !activeTopviewKey && !activeHfKey && !activeKieKey) {
                    throw new Error("Video generation service temporarily unavailable. Please contact support@zerolens.in.");
                }

                // 1. Try Higgsfield if provider is 'higgsfield' / 'xfield' or 'auto' (and not explicitly 'kie')
                if (!isKieExplicit && (isHiggsfieldRequested || !isKieExplicit) && activeHfKey) {
                    try {
                        const hfClient = getHfClient(activeHfKey);

                        // Select appropriate endpoint based on input modality:
                        // 1. explicit first frame -> image-to-video (takes image_url)
                        // 2. reference images/identity -> reference-to-video (takes image_urls)
                        // 3. text only -> text-to-video
                        let targetEndpoint = "bytedance/seedance-2.5/text-to-video";
                        const hfInputPayload = {
                            prompt: finalPrompt,
                            duration: durationClamped,
                            resolution: resolution25 === '1080p' ? '1080p' : (resolution25 === '480p' ? '480p' : '720p'),
                            aspect_ratio: hfRatio,
                            bitrate_mode: req.body.bitrate_mode || 'high',
                            output_format: output_format || req.body.output_format || 'mp4',
                            generate_audio: generateAudio !== undefined ? !!generateAudio : true
                        };

                        if (resolvedFirstFrame) {
                            targetEndpoint = "bytedance/seedance-2.5/image-to-video";
                            const conformedImage = await conformImageToAspectRatio(resolvedFirstFrame, hfRatio, targetUserId);
                            hfInputPayload.image_url = conformedImage;
                            delete hfInputPayload.aspect_ratio; // image-to-video derives aspect ratio directly from image_url
                        } else if (resolvedIdentity && resolvedIdentity.length > 0) {
                            targetEndpoint = "bytedance/seedance-2.5/reference-to-video";
                            hfInputPayload.image_urls = resolvedIdentity;
                            hfInputPayload.aspect_ratio = hfRatio;
                        }

                        console.log(`[SEEDANCE-2.5-HIGGSFIELD] Submitting job to Higgsfield (${targetEndpoint}):`, {
                            model: targetEndpoint,
                            prompt: finalPrompt.substring(0, 50) + "...",
                            hasImageUrl: !!hfInputPayload.image_url,
                            referenceImagesCount: hfInputPayload.image_urls?.length || 0,
                            duration: durationClamped,
                            resolution: hfInputPayload.resolution,
                            aspect_ratio: hfRatio,
                            bitrate_mode: hfInputPayload.bitrate_mode,
                            output_format: hfInputPayload.output_format,
                            generate_audio: hfInputPayload.generate_audio
                        });

                        const shouldPollServerSide = req.body.sync === true;

                        const hfResult = await hfClient.subscribe(
                            targetEndpoint,
                            {
                                input: hfInputPayload,
                                withPolling: shouldPollServerSide
                            }
                        );

                        console.log(`[SEEDANCE-2.5-HIGGSFIELD] Result status:`, hfResult.status, 'requestId:', hfResult.request_id);

                        // Async mode (default): Return immediately with requestId for client-side polling
                        if (!shouldPollServerSide && hfResult.request_id) {
                            recordSeedanceCharge(hfResult.request_id, targetUserId, requiredCredits, creditReasonCharged);
                            return res.json({
                                success: true,
                                status: 'processing',
                                requestId: hfResult.request_id,
                                engine: 'seedance-2.5-higgsfield',
                                provider: 'higgsfield',
                                meta: {
                                    prompt: finalPrompt,
                                    duration: durationClamped,
                                    resolution: resolution25,
                                    aspectRatio: hfRatio,
                                    provider: 'higgsfield'
                                }
                            });
                        }

                        if (hfResult.status === 'completed' && (hfResult.video?.url || hfResult.videos?.[0]?.url || hfResult.url)) {
                            let finalVideoUrl = hfResult.video?.url || hfResult.videos?.[0]?.url || hfResult.url;
                            if (typeof uploadVideoToSupabase === 'function') {
                                try {
                                    const saved = await uploadVideoToSupabase(
                                        finalVideoUrl,
                                        targetUserId,
                                        hfRatio,
                                        'generated',
                                        finalPrompt,
                                        'seedance-2.5-higgsfield'
                                    );
                                    if (saved) finalVideoUrl = saved;
                                } catch (saveErr) {
                                    console.warn('[SEEDANCE-2.5-HIGGSFIELD] Notice: fallback direct CDN url:', saveErr.message);
                                }
                            }

                            return res.json({
                                success: true,
                                status: 'completed',
                                requestId: hfResult.request_id || `hf-seedance-${Date.now()}`,
                                videoUrl: finalVideoUrl,
                                url: finalVideoUrl,
                                engine: 'seedance-2.5-higgsfield',
                                provider: 'higgsfield',
                                zipUrl: hfResult.zip?.url || null,
                                movUrl: hfResult.mov?.url || null,
                                meta: {
                                    prompt: finalPrompt,
                                    duration: durationClamped,
                                    resolution: resolution25,
                                    aspectRatio: hfRatio,
                                    provider: 'higgsfield'
                                }
                            });
                        } else if (hfResult.status === 'nsfw') {
                            throw new Error("Content Safety Policy Restriction: The generation was flagged by content safety filters (status: nsfw). Please adjust prompt or reference images and try again.");
                        } else if (hfResult.status === 'failed') {
                            throw new Error(sanitizeServerError(hfResult.error) || 'Video generation could not be completed.');
                        } else if (hfResult.status === 'canceled') {
                            throw new Error("Generation was canceled.");
                        } else {
                            throw new Error(`Generation returned status: ${hfResult.status}`);
                        }
                    } catch (hfErr) {
                        console.warn(`[SEEDANCE-2.5-HIGGSFIELD] Request failed: ${hfErr.message}`);
                        // If it's a safety / policy block, do not fallback to another provider to avoid wasting balance
                        if (hfErr.message.includes('Safety') || hfErr.message.includes('nsfw') || hfErr.message.includes('policy')) {
                            throw hfErr;
                        }
                        // If the user explicitly requested Higgsfield / Xfield, but Higgsfield is out of balance, fallback if Kie is ready
                        const isCreditError = hfErr.message.toLowerCase().includes('credit balance') || hfErr.message.toLowerCase().includes('balance is too low') || hfErr.message.toLowerCase().includes('payment required');
                        if (isHiggsfieldRequested && !isCreditError) {
                            throw new Error(`Video generation could not be completed. Please try again or contact support@zerolens.in.`);
                        }
                        console.log(`[SEEDANCE-2.5-FALLBACK] Falling back to high-speed provider...`);
                    }
                } else if (isHiggsfieldRequested && !activeHfKey) {
                    throw new Error("Video generation service temporarily unavailable. Please contact support@zerolens.in.");
                }

                // 2. KIE API Provider (for explicit Kie selection or graceful fallback if configured)
                if (!activeKieKey) {
                    throw new Error("Video generation service temporarily unavailable. Please contact support@zerolens.in.");
                }

                const seedance25Input = {
                    prompt: finalPrompt,
                    aspect_ratio: (aspectRatio || "16:9"),
                    duration: durationClamped,
                    generate_audio: !!generateAudio,
                    resolution: resolution25,
                    output_format: output_format || req.body.output_format || 'mp4',
                    web_search: web_search !== undefined ? !!web_search : false,
                    nsfw_checker: nsfw_checker !== undefined ? !!nsfw_checker : true,
                    return_last_frame: false
                };

                if (resolvedFirstFrame) seedance25Input.first_frame_url = resolvedFirstFrame;
                if (resolvedLastFrame) seedance25Input.last_frame_url = resolvedLastFrame;
                if (resolvedIdentity.length > 0) {
                    seedance25Input.reference_image_urls = resolvedIdentity;
                }
                if (resolvedVideos.length > 0) {
                    seedance25Input.reference_video_urls = resolvedVideos;
                }
                if (resolvedAudios.length > 0) {
                    seedance25Input.reference_audio_urls = resolvedAudios;
                }

                console.log(`[SEEDANCE-2.5] Creating task via Kie.ai:`, JSON.stringify(seedance25Input, null, 2));

                const createResp = await fetch("https://api.kie.ai/api/v1/jobs/createTask", {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${activeKieKey}`
                    },
                    body: JSON.stringify({
                        model: req.body.model || 'bytedance/seedance-2-5',
                        input: seedance25Input
                    })
                });

                const createData = await createResp.json();
                if (createData.code !== 200) {
                    throw new Error(`Video generation request failed. Please try again or contact support@zerolens.in.`);
                }
                const taskId = createData.data?.taskId;
                if (!taskId) {
                    throw new Error("Video generation request failed. Please try again or contact support@zerolens.in.");
                }

                console.log(`[SEEDANCE-2.5] Task created successfully on Kie.ai: ${taskId}`);
                recordSeedanceCharge(taskId, targetUserId, requiredCredits, creditReasonCharged);
                trackSeedanceTaskInBackground({
                    taskId,
                    userId: targetUserId,
                    aspectRatio: aspectRatio || "16:9",
                    folder: 'generated',
                    prompt: finalPrompt,
                    engine: 'seedance-2.5-kie',
                    projectId: req.body.projectId || 'default'
                });
                return res.json({ 
                    success: true, 
                    requestId: taskId, 
                    engine: 'seedance-2.5-kie',
                    provider: 'kie'
                });
            }

            throw new Error(`Unsupported engine: ${engine}`);
        } catch (error) {
            console.error('[SEEDANCE-GEN-ERR]', error);
            // Refund credits if deduct happened and generation failed
            if (creditsClaimed && targetUserId && requiredCredits > 0) {
                await issueSeedanceRefund(targetUserId, requiredCredits, `${creditReasonCharged || 'seedance'}_refund`);
            }
            const statusCode = error.status || (error.message?.includes('Insufficient credits') ? 402 : 500);
            res.status(statusCode).json({ error: sanitizeServerError(error.message) });
        }
    });

    // GET /api/seedance/status/:requestId
    router.get('/seedance/status/:requestId', async (req, res) => {
        try {
            const { requestId } = req.params;
            const { userId, aspectRatio = '16:9', engine, folder, projectId } = req.query;

            console.log(`[SEEDANCE-STATUS] Checking status | id: ${requestId} | engine: ${engine}`);

            // -1. Handle Topview Seedance 2.5 polling
            const isTopviewEngine = engine?.includes('topview') || req.query.provider === 'topview' || topviewTaskIds.has(requestId);
            if (isTopviewEngine && getTopviewApiKey()) {
                const activeTopviewKey = getTopviewApiKey();
                let pollResp;
                try {
                    pollResp = await fetch(`https://platform-backend.topview.ai/api/v1/predictions/${encodeURIComponent(requestId)}`, {
                        headers: { 'Authorization': `Bearer ${activeTopviewKey}` },
                        signal: AbortSignal.timeout(15000)
                    });
                } catch (netErr) {
                    console.warn(`[SEEDANCE-STATUS-TOPVIEW] Polling delay for ${requestId}: ${netErr.message}`);
                    return res.json({ status: 'processing' });
                }

                if (pollResp.status === 429 || pollResp.status >= 500) {
                    console.warn(`[SEEDANCE-STATUS-TOPVIEW] HTTP ${pollResp.status} from Topview. Continuing polling.`);
                    return res.json({ status: 'processing' });
                }

                if (!pollResp.ok) {
                    console.warn(`[SEEDANCE-STATUS-TOPVIEW] HTTP ${pollResp.status} from Topview for ${requestId}`);
                    return res.json({ status: 'processing' });
                }

                let body;
                try {
                    body = await pollResp.json();
                } catch (parseErr) {
                    console.warn(`[SEEDANCE-STATUS-TOPVIEW] Non-JSON response for ${requestId}: ${parseErr.message}`);
                    return res.json({ status: 'processing' });
                }

                if (body.code !== 200 || !body.data) {
                    return res.json({ status: 'processing' });
                }

                const task = body.data;
                console.log(`[SEEDANCE-STATUS-TOPVIEW] ${requestId}: ${task.status} | billing=${task.billing_state} | charged_usd=${task.charged_usd}`);

                if (task.status === 'completed') {
                    const finalUrl = task.outputs?.[0];
                    if (!finalUrl) {
                        return res.json({ status: 'processing' });
                    }
                    topviewTaskIds.delete(requestId);

                    res.json({
                        status: 'completed',
                        url: finalUrl,
                        videoUrl: finalUrl,
                        resultUrl: finalUrl,
                        chargedUsd: task.charged_usd,
                        billingState: task.billing_state,
                        provider: 'topview'
                    });

                    // Asynchronously persist & re-host in background without blocking client
                    (async () => {
                        try {
                            const targetProj = projectId || 'default';
                            const extraMeta = { projectId: targetProj, project_id: targetProj, prompt: req.query.prompt || '', engine: 'Seedance 2.5', charged_usd: task.charged_usd };
                            let persistentUrl = finalUrl;
                            if (typeof uploadVideoToSupabase === 'function' && userId) {
                                try {
                                    const vResp = await fetch(finalUrl, { signal: AbortSignal.timeout(60000) });
                                    if (vResp.ok) {
                                        const ab = await vResp.arrayBuffer();
                                        if (ab && ab.byteLength > 0) {
                                            persistentUrl = await uploadVideoToSupabase(
                                                Buffer.from(ab),
                                                userId,
                                                aspectRatio || '16:9',
                                                folder || 'generated',
                                                req.query.prompt || '',
                                                'Seedance 2.5',
                                                extraMeta
                                            );
                                        }
                                    }
                                } catch (dlErr) {
                                    console.warn('[SEEDANCE-STATUS-TOPVIEW-BG] Upload notice:', dlErr.message);
                                }
                            }
                            if (typeof saveLocalAsset === 'function' && userId) {
                                saveLocalAsset({
                                    name: `seedance25_${userId}_${Date.now()}.mp4`,
                                    type: 'video',
                                    url: persistentUrl,
                                    user_id: userId,
                                    project_id: targetProj,
                                    aspect: aspectRatio || '16:9',
                                    metadata: { folder: folder || 'generated', projectId: targetProj, prompt: req.query.prompt || '', engine: 'Seedance 2.5', charged_usd: task.charged_usd },
                                    prompt: req.query.prompt || '',
                                    engine: 'Seedance 2.5'
                                });
                            }
                        } catch (bgErr) {
                            console.warn('[SEEDANCE-STATUS-TOPVIEW-BG] Background save error:', bgErr.message);
                        }
                    })();

                    return;
                } else if (task.status === 'failed' || task.status === 'payment_required') {
                    topviewTaskIds.delete(requestId);
                    const refunded = await refundSeedanceTask(requestId);
                    return res.json({ status: 'failed', refunded, error: sanitizeServerError(task.error || `Generation ${task.status}`) });
                }

                return res.json({ status: 'processing' });
            }

            // 0. Handle Higgsfield / Xfield Seedance 2.5 & Vortex 3.0 polling
            const isHfUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId);
            const isHfEngine = engine?.includes('higgsfield') || engine?.includes('vortex') || engine?.includes('flash-pro') || engine?.includes('wan') || req.query.provider === 'higgsfield' || isHfUuid;

            if (isHfEngine && (process.env.HF_CREDENTIALS || process.env.HF_KEY)) {
                const creds = (process.env.HF_CREDENTIALS || process.env.HF_KEY).trim();
                let pollResp;
                try {
                    pollResp = await fetch(`https://api.higgsfield.ai/requests/${requestId}/status`, {
                        headers: {
                            'Authorization': `Key ${creds}`,
                            'User-Agent': 'higgsfield-server-js/2.0'
                        },
                        signal: AbortSignal.timeout(15000)
                    });
                } catch (netErr) {
                    console.warn(`[SEEDANCE-STATUS-HF] Polling delay for ${requestId}: ${netErr.message}`);
                    return res.json({ status: 'processing' });
                }

                if (!pollResp.ok) {
                    console.warn(`[SEEDANCE-STATUS-HF] HTTP ${pollResp.status} from Higgsfield. Continuing polling.`);
                    return res.json({ status: 'processing' });
                }

                let data;
                try {
                    data = await pollResp.json();
                } catch (parseErr) {
                    console.warn(`[SEEDANCE-STATUS-HF] Failed to parse JSON for ${requestId}: ${parseErr.message}`);
                    return res.json({ status: 'processing' });
                }

                console.log(`[SEEDANCE-STATUS-HF] ${requestId}: ${data.status}`);

                if (data.status === 'completed') {
                    let finalUrl = data.video?.url || data.videos?.[0]?.url || data.url || data.video_url;
                    if (!finalUrl && data.images?.[0]?.url) finalUrl = data.images[0].url;

                    if (!finalUrl) {
                        return res.json({ status: 'processing' });
                    }

                    let supabaseUrl = finalUrl;
                    if (typeof uploadVideoToSupabase === 'function') {
                        try {
                            const extraMeta = projectId ? { projectId } : {};
                            const saved = await uploadVideoToSupabase(finalUrl, userId, aspectRatio, folder || 'generated', undefined, 'Seedance 2.5', extraMeta);
                            if (saved) supabaseUrl = saved;
                        } catch (e) {
                            console.warn('[SEEDANCE-STATUS-HF] Supabase upload notice:', e.message);
                        }
                    }

                    return res.json({
                        status: 'completed',
                        url: supabaseUrl,
                        videoUrl: supabaseUrl,
                        zipUrl: data.zip?.url || null,
                        movUrl: data.mov?.url || null
                    });
                } else if (data.status === 'failed') {
                    const refunded = await refundSeedanceTask(requestId);
                    return res.json({ status: 'failed', refunded, error: sanitizeServerError(data.error || 'Video generation failed') });
                } else if (data.status === 'nsfw') {
                    const refunded = await refundSeedanceTask(requestId);
                    return res.json({ status: 'failed', refunded, error: '⚠️ Content Safety Policy Restriction: Generation flagged by safety filter.' });
                }

                return res.json({ status: 'processing' });
            }

            // 1. Handle Ark engine polling (only if explicitly seedace-ark or Ark is requested AND not a Kie task ID)
            const isKieEngine = engine === 'seedace-kie' || engine === 'seedace' || engine === 'seedance-mini' || engine === 'seedance-2.5-kie' || engine === 'seedance-2.5' || engine === 'seedance-2-5' || engine === 'bytedance/seedance-2-5' || engine === 'bytedance/seedance-2-fast' || engine === 'bytedance/seedance-2-mini' || engine === 'bytedance/seedance-2' || (process.env.PREFER_KIE === 'true') || !process.env.ARK_API_KEY;

            if (!isKieEngine && (engine === 'seedace-ark' || (engine === 'seedance-fast' && process.env.ARK_API_KEY))) {
                const apiKey = process.env.ARK_API_KEY;
                if (!apiKey) throw new Error("Ark API Key missing.");

                const pollResp = await fetch(`https://ark.ap-southeast.bytepluses.com/api/v3/contents/generations/tasks/${requestId}`, {
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${apiKey}`
                    }
                });
                const pollData = await pollResp.json();

                if (pollData.error) {
                    throw new Error(`Ark Polling Failed: ${pollData.error.message || JSON.stringify(pollData.error)}`);
                }

                const state = pollData.status; // succeeded, failed, processing, pending etc.
                console.log(`[SEEDANCE-STATUS-ARK] ${requestId}: ${state}`);

                if (state === 'succeeded') {
                    const finalUrl = pollData.content?.video_url;
                    if (!finalUrl) throw new Error("No result video URL found in succeeded task.");

                    let supabaseUrl = finalUrl;
                    if (typeof uploadVideoToSupabase === 'function') {
                        try {
                            console.log(`[SEEDANCE-STATUS-ARK] Downloading video: ${finalUrl}`);
                            const videoResp = await fetch(finalUrl, { signal: AbortSignal.timeout(60000) });
                            if (videoResp.ok) {
                                const ab = await videoResp.arrayBuffer();
                                if (ab && ab.byteLength > 0) {
                                    console.log(`[SEEDANCE-STATUS-ARK] Downloaded ${(ab.byteLength / 1024 / 1024).toFixed(1)}MB, uploading to Supabase...`);
                                    const extraMeta = projectId ? { projectId } : {};
                                    supabaseUrl = await uploadVideoToSupabase(Buffer.from(ab), userId, aspectRatio, folder || 'generated', undefined, 'Seedance', extraMeta);
                                }
                            }
                        } catch (dlErr) {
                            console.warn(`[SEEDANCE-STATUS-ARK] Download/upload failed (${dlErr.message}), returning Ark URL directly`);
                            supabaseUrl = finalUrl;
                            if (typeof saveLocalAsset === 'function' && userId) {
                                try {
                                    saveLocalAsset({
                                        name: `seedance_ark_${userId}_${Date.now()}.mp4`,
                                        type: 'video',
                                        url: supabaseUrl,
                                        user_id: userId,
                                        project_id: projectId || 'default',
                                        aspect: aspectRatio || '16:9',
                                        metadata: { folder: folder || 'generated', projectId, prompt: req.query.prompt || '', engine: engine || 'Seedance' },
                                        prompt: req.query.prompt || '',
                                        engine: engine || 'Seedance'
                                    });
                                } catch (saveErr) { /* ignore */ }
                            }
                        }
                    }

                    console.log(`[SEEDANCE-STATUS-ARK] ✅ Completed | URL: ${supabaseUrl.substring(0, 80)}...`);
                    return res.json({ status: 'completed', url: supabaseUrl });
                } else if (state === 'failed') {
                    const refunded = await refundSeedanceTask(requestId);
                    return res.json({ status: 'failed', refunded, error: sanitizeServerError(pollData.error?.message || 'Generation failed') });
                }

                return res.json({ status: 'processing' });
            }

            // 2. Handle engine polling (fault-tolerant with automatic propagation wait)
            const apiKey = process.env.KIE_API_KEY;
            if (!apiKey) {
                return res.status(500).json({ status: 'error', message: "High server demand or temporary service interruption. Please try again or contact support@zerolens.in." });
            }

            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 15000);
            let pollResp;
            try {
                pollResp = await fetch(`https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${requestId}`, {
                    headers: { 'Authorization': `Bearer ${apiKey}` },
                    signal: controller.signal
                });
            } catch (netErr) {
                console.warn(`[SEEDANCE-STATUS-KIE] Network polling warning for task ${requestId}: ${netErr.message}`);
                return res.json({ status: 'processing' });
            } finally {
                clearTimeout(timeoutId);
            }

            if (!pollResp.ok) {
                console.warn(`[SEEDANCE-STATUS-KIE] HTTP ${pollResp.status} from Kie API for task ${requestId}. Continuing polling.`);
                return res.json({ status: 'processing' });
            }

            let pollData;
            try {
                pollData = await pollResp.json();
            } catch (jsonErr) {
                console.warn(`[SEEDANCE-STATUS-KIE] Non-JSON response from Kie API for task ${requestId}: ${jsonErr.message}`);
                return res.json({ status: 'processing' });
            }

            // If task is initializing or not propagated in Kie's distributed DB yet (e.g. 422 recordInfo is null, 404, etc.)
            if (pollData.code !== 200 || !pollData.data) {
                console.log(`[SEEDANCE-STATUS-KIE] Task ${requestId} initializing or propagating (code: ${pollData.code}, msg: ${pollData.msg}). Treating as processing.`);
                return res.json({ status: 'processing' });
            }

            const state = (pollData.data?.state || pollData.data?.status || '').toLowerCase();
            console.log(`[SEEDANCE-STATUS-KIE] ${requestId}: ${state}`);

            if (state === 'success' || state === 'succeed' || state === 'completed') {
                let finalUrl = pollData.data?.videos?.[0]?.url || pollData.data?.resultUrl;
                if (!finalUrl && pollData.data?.response?.resultUrls?.[0]) {
                    finalUrl = pollData.data.response.resultUrls[0];
                }
                if (!finalUrl && pollData.data?.resultJson) {
                    try {
                        const parsed = typeof pollData.data.resultJson === 'string'
                            ? JSON.parse(pollData.data.resultJson)
                            : pollData.data.resultJson;
                        finalUrl = parsed?.resultUrls?.[0] || parsed?.video_url || (Array.isArray(parsed) ? parsed[0] : null);
                    } catch (e) {
                        console.warn('[SEEDANCE-STATUS-KIE] Failed to parse resultJson:', e.message);
                    }
                }

                if (!finalUrl && pollData.data?.url) {
                    finalUrl = pollData.data.url;
                }

                if (!finalUrl) {
                    console.warn('[SEEDANCE-STATUS-KIE] No final URL found in payload:', JSON.stringify(pollData.data));
                    return res.json({ status: 'processing' });
                }

                console.log(`[SEEDANCE-STATUS-KIE] ✅ Task ${requestId} completed! Immediately returning URL to client: ${finalUrl.substring(0, 80)}...`);

                // ⚡ RETURN IMMEDIATELY TO CLIENT: Zero lag, zero gateway timeout, instant playback in UI!
                res.json({
                    status: 'completed',
                    url: finalUrl,
                    videoUrl: finalUrl,
                    resultUrl: finalUrl,
                    provider: 'kie'
                });

                // 🔄 Asynchronously persist & re-host in background without blocking user
                (async () => {
                    try {
                        const targetProj = projectId || 'default';
                        const extraMeta = { projectId: targetProj, project_id: targetProj, prompt: req.query.prompt || '', engine: engine || 'Seedance' };
                        let persistentUrl = finalUrl;

                        if (typeof uploadVideoToSupabase === 'function' && userId) {
                            try {
                                console.log(`[SEEDANCE-STATUS-KIE-BG] Background downloading video for permanent storage: ${finalUrl}`);
                                const videoResp = await fetch(finalUrl, { signal: AbortSignal.timeout(60000) });
                                if (videoResp.ok) {
                                    const ab = await videoResp.arrayBuffer();
                                    if (ab && ab.byteLength > 0) {
                                        persistentUrl = await uploadVideoToSupabase(
                                            Buffer.from(ab),
                                            userId,
                                            aspectRatio || '16:9',
                                            folder || 'generated',
                                            req.query.prompt || '',
                                            engine || 'Seedance',
                                            extraMeta
                                        );
                                        console.log(`[SEEDANCE-STATUS-KIE-BG] Re-hosted to permanent storage: ${persistentUrl}`);
                                    }
                                }
                            } catch (dlErr) {
                                console.warn('[SEEDANCE-STATUS-KIE-BG] Download/upload notice:', dlErr.message);
                            }
                        }

                        if (typeof saveLocalAsset === 'function' && userId) {
                            saveLocalAsset({
                                name: `seedance_${userId}_${Date.now()}.mp4`,
                                type: 'video',
                                url: persistentUrl,
                                user_id: userId,
                                project_id: targetProj,
                                aspect: aspectRatio || '16:9',
                                metadata: { folder: folder || 'generated', projectId: targetProj, prompt: req.query.prompt || '', engine: engine || 'Seedance' },
                                prompt: req.query.prompt || '',
                                engine: engine || 'Seedance'
                            });
                        }
                    } catch (bgErr) {
                        console.warn('[SEEDANCE-STATUS-KIE-BG] Background save error:', bgErr.message);
                    }
                })();

                return;
            } else if (state === 'fail' || state === 'failed' || state === 'error') {
                const refunded = await refundSeedanceTask(requestId);
                return res.json({ status: 'failed', refunded, error: sanitizeServerError(pollData.data?.failMsg || pollData.data?.failCode || 'Generation failed') });
            }

            return res.json({ status: 'processing' });
        } catch (error) {
            console.error('[SEEDANCE-STATUS-ERR]', error.message, error.stack?.split('\n').slice(0, 3).join(' '));
            res.status(500).json({ status: 'error', message: sanitizeServerError(error.message) });
        }
    });

    return router;
}
