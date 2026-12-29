import express from 'express';
import crypto from 'crypto';
import {createUtilityAuth} from '../utils/utilityAuth.js';
import { assertFeatureTierAccess } from '../lib/planTiers.js';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { createHiggsfieldClient } from '@higgsfield/client/v2';
import { isValidUuid } from '../utils/validateUuid.js';
import { assertSafeMediaContentType } from '../utils/storageInput.js';
import { createVivixVideoService, vivixCdnUrl } from '../services/vivixVideoService.js';
import {
    loadCharacterSheetManifest,
    loadTemplateLocationImage,
    generateCharacterSheet,
    compileCharacterSheetVideoPrompt,
} from '../services/characterSheetTemplateService.js';
import { VIVIX_AUTO_MODEL_ID, filmCredits } from '../../src/config/vivixVideo.js';
import { getOmniFlashQuote } from '../../src/config/omniFlash.js';
import { calculateHappyWanQuote } from '../config/happyWanPricing.js';
import { loadHappyWanPricing } from '../services/happyWanPricingStore.js';
import { r2vTemplateQueue } from '../queues/r2vTemplateQueue.js';
import { muxTemplateMusicOntoVideo } from '../services/r2vAudioMuxService.js';

function sanitizeServerError(rawMsg) {
    if (!rawMsg) return 'High server demand or temporary service interruption. Any deducted Shorts have been refunded. Please try again or contact support at support@zerolens.in.';
    const str = typeof rawMsg === 'string' ? rawMsg : (rawMsg.message || JSON.stringify(rawMsg));
    const lower = str.toLowerCase();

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

    if (lower.includes('insufficient') && (lower.includes('shorts') || lower.includes('balance') || lower.includes('credit'))) {
        return 'Insufficient Shorts balance. Please pay via UPI or top up your Shorts credits to continue.';
    }

    return 'High server demand or temporary service interruption. Any deducted Shorts have been refunded. Please try again or contact support at support@zerolens.in.';
}

export default function createRouter(deps) {
    const router = express.Router();
    const authenticate=createUtilityAuth(deps.requireAuth);
    const { 
        uploadVideoToSupabase, 
        uploadImageToSupabase,
        storageService,
        resolveToPublicUrl, 
        requireAuth, 
        consumeCredits,
        refundCredits,
        supabase,
        supabaseAdmin,
        saveLocalAsset,
        upload
    } = deps;

    const refundRemixCharge = async (targetUserId, amount, reason) => {
        if (!targetUserId || !amount || amount <= 0) return false;
        try {
            if (typeof refundCredits === 'function') {
                await refundCredits(targetUserId, amount, reason);
                return true;
            }
            if (typeof consumeCredits === 'function') {
                await consumeCredits(targetUserId, -amount, reason);
                return true;
            }
        } catch (err) {
            console.warn('[REMIX-REFUND] Failed to refund credits:', err.message);
        }
        return false;
    };

    const templateUploadMiddleware = multer({
        storage: multer.memoryStorage(),
        limits: { fileSize: 150 * 1024 * 1024 }
    });

    const getHfClient = (credentials) => {
        return createHiggsfieldClient({
            credentials: credentials.trim(),
            timeout: 1800000,
            maxPollTime: 1800000,
            pollInterval: 3000
        });
    };

    // Configure Higgsfield credentials from environment
    const hfCredentials = process.env.HF_CREDENTIALS || process.env.HF_KEY;
    if (hfCredentials) {
        console.log('[REMIX] ✅ Higgsfield client configured (30m polling timeout)');
    } else {
        console.warn('[REMIX] ⚠️ HF_CREDENTIALS not found in environment');
    }

    // ── Genjutsu Motion Transfer (v1.0) ───────────────────────────────────────
    router.post(['/motion-transfer', '/api/remix/motion-transfer'], authenticate, async (req, res) => {
        const userId = req.utilityUser.id;
        const tierAccess = await assertFeatureTierAccess({
            supabaseClient: supabaseAdmin || supabase,
            userId,
            userEmail: req.utilityUser.email,
            featureKey: 'motion_transfer',
        });
        if (!tierAccess.allowed) {
            return res.status(tierAccess.status || 403).json({ error: tierAccess.error, requiredPlan: tierAccess.requiredPlan });
        }
        const { 
            prompt = '', 
            video_url, 
            videoUrl, 
            image_urls, 
            imageUrls, 
            reference_image,
            resolution = '720p'
        } = req.body;

        const rawVideo = video_url || videoUrl;
        const rawImages = image_urls || imageUrls || (reference_image ? [reference_image] : []);

        if (!rawVideo) {
            return res.status(400).json({ error: 'Source video_url is required for Motion Transfer.' });
        }

        if (!Array.isArray(rawImages) || rawImages.length === 0) {
            return res.status(400).json({ error: 'At least one reference image (image_urls) is required.' });
        }

        // Validate resolution
        const validResolutions = ['480p', '720p', '1080p'];
        const chosenResolution = validResolutions.includes(resolution) ? resolution : '720p';

        // Credit key mapping (+5% margin over Higgsfield wholesale @ ₹96/USD, billed per second up to 30s)
        const creditKey = `remix_motion_transfer_${chosenResolution}`;
        const ratePerSec = ({ '480p': 32, '720p': 57, '1080p': 82 })[chosenResolution];
        const billedDuration = Math.min(30, Math.max(1, Math.round(Number(req.body.duration_seconds ?? req.body.duration) || 5)));
        const motionCost = ratePerSec * billedDuration;
        let creditsCharged = 0;

        try {
            // Resolve URLs if sent as data URIs / local files / supabase paths
            console.log(`[REMIX] Resolving source video and ${rawImages.length} reference image(s)...`);
            const resolvedVideoUrl = await resolveToPublicUrl(rawVideo, userId);
            
            const resolvedImageUrls = (await Promise.all(
                rawImages.map(async (img) => {
                    const url = typeof img === 'object' ? img.url : img;
                    if (!url) return null;
                    return await resolveToPublicUrl(url, userId);
                })
            )).filter(Boolean);

            if (!resolvedVideoUrl) {
                return res.status(400).json({ error: 'Failed to resolve public URL for source video.' });
            }

            if (resolvedImageUrls.length === 0) {
                return res.status(400).json({ error: 'Failed to resolve public URLs for reference images.' });
            }

            // Check and configure credentials on the fly if needed
            const activeCredentials = process.env.HF_CREDENTIALS || process.env.HF_KEY;
            if (!activeCredentials) {
                return res.status(500).json({ 
                    error: 'Motion Transfer service temporarily unavailable. Please contact support@zerolens.in' 
                });
            }

            const client = getHfClient(activeCredentials);

            console.log(`[REMIX] Submitting Motion Transfer job to Higgsfield:`, {
                model: 'higgsfield/genjutsu/motion-transfer/v1.0',
                video_url: resolvedVideoUrl.substring(0, 60) + '...',
                images_count: resolvedImageUrls.length,
                resolution: chosenResolution,
                prompt: prompt.substring(0, 40)
            });

            const shouldPollServerSide = req.body.sync === true;

            if(!deps.claimOrCreateSpend)throw new Error('Billing service unavailable');
            await deps.claimOrCreateSpend(userId, motionCost, creditKey);
            creditsCharged = motionCost;
            const result = await client.subscribe(
                'higgsfield/genjutsu/motion-transfer/v1.0',
                {
                    input: {
                        prompt: prompt || '',
                        video_url: resolvedVideoUrl,
                        image_urls: resolvedImageUrls,
                        resolution: chosenResolution
                    },
                    withPolling: shouldPollServerSide
                }
            );

            if(result?.request_id)await deps.updateJobStatus?.(result.request_id,result.status,{userId, cost: motionCost, creditKey, refunded: false});
            console.log(`[REMIX] Job response received:`, {
                status: result.status,
                request_id: result.request_id,
                has_video: Boolean(result.video?.url)
            });

            // Async mode (default): Return immediately so client polls without gateway/proxy timeouts
            if (!shouldPollServerSide) {
                if (result.status === 'failed') {
                    await refundRemixCharge(userId, creditsCharged, `${creditKey}_refund`);
                    creditsCharged = 0;
                    if (result?.request_id) await deps.updateJobStatus?.(result.request_id, 'failed', { userId, cost: motionCost, creditKey, refunded: true });
                    return res.status(500).json({
                        error: sanitizeServerError(result.error) || 'Motion Transfer generation could not be completed.',
                        requestId: result.request_id
                    });
                }

                return res.json({
                    success: true,
                    status: result.status || 'processing',
                    requestId: result.request_id,
                    creditKey,
                    creditCost: motionCost,
                    meta: {
                        prompt,
                        resolution: chosenResolution
                    }
                });
            }

            if (result.status === 'failed') {
                await refundRemixCharge(userId, creditsCharged, `${creditKey}_refund`);
                creditsCharged = 0;
                return res.status(500).json({
                    error: sanitizeServerError(result.error) || 'Motion Transfer generation could not be completed. Any deducted Shorts have been refunded. Please try again or contact support@zerolens.in',
                    requestId: result.request_id
                });
            }

            const outputVideoUrl = result.video?.url;
            if (!outputVideoUrl) {
                await refundRemixCharge(userId, creditsCharged, `${creditKey}_refund`);
                creditsCharged = 0;
                return res.status(500).json({
                    error: 'Motion Transfer could not complete output synthesis. Please try again or contact support@zerolens.in',
                    details: result
                });
            }

            // Optionally upload to Supabase storage if function is provided
            let persistedUrl = outputVideoUrl;
            if (typeof uploadVideoToSupabase === 'function') {
                try {
                    const saved = await uploadVideoToSupabase(outputVideoUrl, `remix_${Date.now()}.mp4`, userId);
                    if (saved) persistedUrl = saved;
                } catch (saveErr) {
                    console.warn('[REMIX] Notice: fallback to direct CDN url:', saveErr.message);
                }
            }

            // Persist to local asset record
            if (typeof saveLocalAsset === 'function' && userId) {
                try {
                    saveLocalAsset({
                        name: prompt ? `Motion Remix: ${prompt.substring(0, 50)}` : 'Motion Remix Video',
                        type: 'video',
                        url: persistedUrl,
                        user_id: userId,
                        created_at: new Date().toISOString(),
                        aspect: '16:9',
                        resolution: chosenResolution,
                        metadata: {
                            engine: 'Higgsfield Motion Transfer',
                            mode: 'motion-transfer',
                            prompt,
                            resolution: chosenResolution,
                            requestId: result.request_id,
                            zipUrl: result.zip?.url || null,
                            movUrl: result.mov?.url || null
                        }
                    });
                } catch (saveErr) { /* ignore */ }
            }

            // Persist to Supabase database assets table
            const dbClient = supabaseAdmin || supabase;
            if (dbClient && isValidUuid(userId)) {
                try {
                    await dbClient.from('assets').insert([{
                        user_id: userId,
                        type: 'video',
                        url: persistedUrl,
                        name: prompt ? `Motion Remix: ${prompt.substring(0, 50)}` : 'Motion Remix Video',
                        created_at: new Date().toISOString(),
                        model: 'higgsfield-motion-transfer',
                        metadata: {
                            engine: 'Higgsfield Motion Transfer',
                            mode: 'motion-transfer',
                            prompt,
                            resolution: chosenResolution,
                            requestId: result.request_id,
                            zipUrl: result.zip?.url || null,
                            movUrl: result.mov?.url || null
                        }
                    }]);
                    console.log(`[REMIX] Saved Motion Transfer asset to database for user: ${userId}`);
                } catch (dbErr) {
                    console.warn('[REMIX] DB assets insert warning:', dbErr.message);
                }
            }

            return res.json({
                success: true,
                status: 'completed',
                videoUrl: persistedUrl,
                originalUrl: outputVideoUrl,
                requestId: result.request_id,
                zipUrl: result.zip?.url || null,
                movUrl: result.mov?.url || null,
                meta: {
                    prompt,
                    resolution: chosenResolution,
                    creditKey
                }
            });

        } catch (error) {
            console.error('[REMIX] Error executing motion-transfer:', error);
            if (creditsCharged > 0) {
                await refundRemixCharge(userId, creditsCharged, `${creditKey}_refund`);
            }
            const statusCode = error?.status === 402 ? 402 : 500;
            return res.status(statusCode).json({
                error: sanitizeServerError(error.message) || 'Motion Transfer service temporarily unavailable. Please contact support@zerolens.in.',
                details: error.toString()
            });
        }
    });

    // ── Genjutsu Object Swap (v1.0) ───────────────────────────────────────────
    router.post(['/object-swap', '/api/remix/object-swap', '/api/object-swap'], authenticate, async (req, res) => {
        const userId = req.utilityUser.id;
        const tierAccess = await assertFeatureTierAccess({
            supabaseClient: supabaseAdmin || supabase,
            userId,
            userEmail: req.utilityUser.email,
            featureKey: 'object_swap',
        });
        if (!tierAccess.allowed) {
            return res.status(tierAccess.status || 403).json({ error: tierAccess.error, requiredPlan: tierAccess.requiredPlan });
        }
        const { 
            prompt = '', 
            video_url, 
            videoUrl, 
            image_urls, 
            imageUrls, 
            reference_image,
            reference_images,
            resolution = '720p'
        } = req.body;

        const rawVideo = video_url || videoUrl;
        const rawImages = image_urls || imageUrls || reference_images || (reference_image ? [reference_image] : []);

        if (!rawVideo) {
            return res.status(400).json({ error: 'Source video_url is required for Object Swap.' });
        }

        if (!Array.isArray(rawImages) || rawImages.length === 0) {
            return res.status(400).json({ error: 'At least one reference image (image_urls) of the replacement object/item is required.' });
        }

        // Validate resolution
        const validResolutions = ['480p', '720p', '1080p'];
        const chosenResolution = validResolutions.includes(resolution) ? resolution : '720p';

        // Credit key mapping (+5% margin over Higgsfield wholesale @ ₹96/USD, billed per second up to 30s)
        const creditKey = `object_swap_${chosenResolution}`;
        const ratePerSec = ({ '480p': 32, '720p': 57, '1080p': 82 })[chosenResolution];
        const billedDuration = Math.min(30, Math.max(1, Math.round(Number(req.body.duration_seconds ?? req.body.duration) || 5)));
        const swapCost = ratePerSec * billedDuration;
        let creditsCharged = 0;

        try {
            // Resolve URLs if sent as data URIs / local files / supabase paths
            console.log(`[OBJECT-SWAP] Resolving source video and ${rawImages.length} replacement object image(s)...`);
            const resolvedVideoUrl = await resolveToPublicUrl(rawVideo, userId);
            
            const resolvedImageUrls = (await Promise.all(
                rawImages.map(async (img) => {
                    const url = typeof img === 'object' ? img.url : img;
                    if (!url) return null;
                    return await resolveToPublicUrl(url, userId);
                })
            )).filter(Boolean);

            if (!resolvedVideoUrl) {
                return res.status(400).json({ error: 'Failed to resolve public URL for source video.' });
            }

            if (resolvedImageUrls.length === 0) {
                return res.status(400).json({ error: 'Failed to resolve public URLs for replacement object images.' });
            }

            // Check and configure credentials on the fly if needed
            const activeCredentials = process.env.HF_CREDENTIALS || process.env.HF_KEY;
            if (!activeCredentials) {
                return res.status(500).json({ 
                    error: 'Object Swap service temporarily unavailable. Please contact support@zerolens.in' 
                });
            }

            const client = getHfClient(activeCredentials);

            console.log(`[OBJECT-SWAP] Submitting Object Swap job to Higgsfield:`, {
                model: 'higgsfield/genjutsu/object-swap/v1.0',
                video_url: resolvedVideoUrl.substring(0, 60) + '...',
                images_count: resolvedImageUrls.length,
                resolution: chosenResolution,
                prompt: prompt.substring(0, 40)
            });

            const shouldPollServerSide = req.body.sync === true;

            if(!deps.claimOrCreateSpend)throw new Error('Billing service unavailable');
            await deps.claimOrCreateSpend(userId, swapCost, creditKey);
            creditsCharged = swapCost;
            const result = await client.subscribe(
                'higgsfield/genjutsu/object-swap/v1.0',
                {
                    input: {
                        prompt: prompt || '',
                        video_url: resolvedVideoUrl,
                        image_urls: resolvedImageUrls,
                        resolution: chosenResolution
                    },
                    withPolling: shouldPollServerSide
                }
            );

            if(result?.request_id)await deps.updateJobStatus?.(result.request_id,result.status,{userId, cost: swapCost, creditKey, refunded: false});
            console.log(`[OBJECT-SWAP] Job response received:`, {
                status: result.status,
                request_id: result.request_id,
                has_video: Boolean(result.video?.url)
            });

            // Async mode (default): Return immediately so client polls without gateway/proxy timeouts
            if (!shouldPollServerSide) {
                if (result.status === 'failed') {
                    await refundRemixCharge(userId, creditsCharged, `${creditKey}_refund`);
                    creditsCharged = 0;
                    if (result?.request_id) await deps.updateJobStatus?.(result.request_id, 'failed', { userId, cost: swapCost, creditKey, refunded: true });
                    return res.status(500).json({
                        error: sanitizeServerError(result.error) || 'Object Swap generation could not be completed.',
                        requestId: result.request_id
                    });
                }

                return res.json({
                    success: true,
                    status: result.status || 'processing',
                    requestId: result.request_id,
                    creditKey,
                    creditCost: swapCost,
                    meta: {
                        prompt,
                        resolution: chosenResolution
                    }
                });
            }

            if (result.status === 'failed') {
                await refundRemixCharge(userId, creditsCharged, `${creditKey}_refund`);
                creditsCharged = 0;
                return res.status(500).json({
                    error: sanitizeServerError(result.error) || 'Object Swap generation could not be completed. Any deducted Shorts have been refunded. Please try again or contact support@zerolens.in',
                    requestId: result.request_id
                });
            }

            const outputVideoUrl = result.video?.url;
            if (!outputVideoUrl) {
                await refundRemixCharge(userId, creditsCharged, `${creditKey}_refund`);
                creditsCharged = 0;
                return res.status(500).json({
                    error: 'Object Swap could not complete output synthesis. Please try again or contact support@zerolens.in',
                    details: result
                });
            }

            // Persist to Supabase if available
            let persistedUrl = outputVideoUrl;
            if (typeof uploadVideoToSupabase === 'function') {
                try {
                    const saved = await uploadVideoToSupabase(outputVideoUrl, `object_swap_${Date.now()}.mp4`, userId);
                    if (saved) persistedUrl = saved;
                } catch (saveErr) {
                    console.warn('[OBJECT-SWAP] Notice: fallback to direct CDN url:', saveErr.message);
                }
            }

            // Persist to local asset record
            if (typeof saveLocalAsset === 'function' && userId) {
                try {
                    saveLocalAsset({
                        name: prompt ? `Object Swap: ${prompt.substring(0, 50)}` : 'Object Swap Video',
                        type: 'video',
                        url: persistedUrl,
                        user_id: userId,
                        created_at: new Date().toISOString(),
                        aspect: '16:9',
                        resolution: chosenResolution,
                        metadata: {
                            engine: 'Higgsfield Object Swap',
                            mode: 'object-swap',
                            prompt,
                            resolution: chosenResolution,
                            requestId: result.request_id,
                            zipUrl: result.zip?.url || null,
                            movUrl: result.mov?.url || null,
                            jsxUrl: result.jsx?.url || null,
                            fbxUrl: result.fbx?.url || null,
                            plyUrl: result.ply?.url || null
                        }
                    });
                } catch (saveErr) { /* ignore */ }
            }

            // Persist to Supabase database assets table
            const dbClient = supabaseAdmin || supabase;
            if (dbClient && isValidUuid(userId)) {
                try {
                    await dbClient.from('assets').insert([{
                        user_id: userId,
                        type: 'video',
                        url: persistedUrl,
                        name: prompt ? `Object Swap: ${prompt.substring(0, 50)}` : 'Object Swap Video',
                        created_at: new Date().toISOString(),
                        model: 'higgsfield-object-swap',
                        metadata: {
                            engine: 'Higgsfield Object Swap',
                            mode: 'object-swap',
                            prompt,
                            resolution: chosenResolution,
                            requestId: result.request_id,
                            zipUrl: result.zip?.url || null,
                            movUrl: result.mov?.url || null,
                            jsxUrl: result.jsx?.url || null,
                            fbxUrl: result.fbx?.url || null,
                            plyUrl: result.ply?.url || null
                        }
                    }]);
                    console.log(`[OBJECT-SWAP] Saved Object Swap asset to database for user: ${userId}`);
                } catch (dbErr) {
                    console.warn('[OBJECT-SWAP] DB assets insert warning:', dbErr.message);
                }
            }

            return res.json({
                success: true,
                status: 'completed',
                videoUrl: persistedUrl,
                originalUrl: outputVideoUrl,
                requestId: result.request_id,
                zipUrl: result.zip?.url || null,
                movUrl: result.mov?.url || null,
                jsxUrl: result.jsx?.url || null,
                fbxUrl: result.fbx?.url || null,
                plyUrl: result.ply?.url || null,
                meta: {
                    prompt,
                    resolution: chosenResolution,
                    creditKey
                }
            });

        } catch (error) {
            console.error('[OBJECT-SWAP] Error executing object-swap:', error);
            if (creditsCharged > 0) {
                await refundRemixCharge(userId, creditsCharged, `${creditKey}_refund`);
            }
            const statusCode = error?.status === 402 ? 402 : 500;
            return res.status(statusCode).json({
                error: sanitizeServerError(error.message) || 'Object Swap service temporarily unavailable. Please contact support@zerolens.in.',
                details: error.toString()
            });
        }
    });

    // ── Check Higgsfield Job Status by Request ID (Fault-Tolerant, Never Aborts Early) ──
    router.get(['/status/:requestId', '/api/remix/status/:requestId'], authenticate, async (req, res) => {
        const { requestId } = req.params;
        const ownedJob=await deps.getJobStatus?.(requestId);
        if(!ownedJob || ownedJob.userId!==req.utilityUser.id)return res.status(404).json({error:'Job not found'});
        const activeCredentials = process.env.HF_CREDENTIALS || process.env.HF_KEY;
        if (!activeCredentials) {
            return res.status(500).json({ error: 'Service temporarily unavailable. Please contact support@zerolens.in.' });
        }
        try {
            const parts = activeCredentials.trim().split(':');
            if (parts.length !== 2) {
                return res.status(500).json({ error: 'Invalid HF_CREDENTIALS format.' });
            }
            const authHeader = `Key ${parts[0]}:${parts[1]}`;
            // Correct Higgsfield status endpoint is /requests/${requestId}/status
            const ep = `https://api.higgsfield.ai/requests/${requestId}/status`;
            const resp = await fetch(ep, {
                headers: { 
                    'Authorization': authHeader, 
                    'Content-Type': 'application/json',
                    'User-Agent': 'ZeroLensStudio/2.5'
                },
                signal: AbortSignal.timeout(25000)
            });

            if (!resp.ok) {
                console.warn(`[REMIX-STATUS] Upstream HTTP ${resp.status} for ${requestId}. Continuing to wait.`);
                // Return processing so client keeps polling without failing
                return res.json({ success: true, status: 'processing', requestId });
            }

            const data = await resp.json();
            console.log(`[REMIX-STATUS] ${requestId} status:`, data.status);

            if (data.status === 'completed') {
                let finalVideoUrl = data.video?.url || null;
                let finalImageUrl = data.images?.[0]?.url || data.image?.url || null;

                // Re-host video to R2/Supabase if present
                if (finalVideoUrl && typeof uploadVideoToSupabase === 'function') {
                    try {
                        const saved = await uploadVideoToSupabase(finalVideoUrl, `remix_${Date.now()}.mp4`, req.utilityUser.id);
                        if (saved) finalVideoUrl = saved;
                    } catch (e) {
                        console.warn('[REMIX-STATUS] Video re-host notice:', e.message);
                    }
                }

                // Re-host image to R2 if present
                if (finalImageUrl && storageService && typeof storageService.uploadToGCS === 'function') {
                    try {
                        const imgResp = await fetch(finalImageUrl);
                        if (imgResp.ok) {
                            const ab = await imgResp.arrayBuffer();
                            const saved = await storageService.uploadToGCS(Buffer.from(ab), `users/${req.utilityUser.id}/generated/ai_influencer_${Date.now()}.png`, 'image/png');
                            if (saved) finalImageUrl = saved;
                        }
                    } catch (e) {
                        console.warn('[REMIX-STATUS] Image re-host notice:', e.message);
                    }
                }

                return res.json({
                    success: true,
                    status: 'completed',
                    requestId,
                    videoUrl: finalVideoUrl,
                    imageUrl: finalImageUrl,
                    url: finalVideoUrl || finalImageUrl,
                    images: data.images || (finalImageUrl ? [{ url: finalImageUrl }] : []),
                    zipUrl: data.zip?.url || null,
                    movUrl: data.mov?.url || null,
                    raw: data
                });
            }

            if (data.status === 'failed') {
                let refunded = false;
                if (ownedJob.cost > 0 && !ownedJob.refunded) {
                    await deps.updateJobStatus?.(requestId, 'failed', { ...ownedJob, refunded: true });
                    refunded = await refundRemixCharge(req.utilityUser.id, ownedJob.cost, `${ownedJob.creditKey || 'remix'}_refund`);
                }
                return res.json({
                    success: false,
                    status: 'failed',
                    refunded,
                    error: sanitizeServerError(data.error) || 'Generation could not be completed.'
                });
            }

            if (data.status === 'nsfw') {
                let refunded = false;
                if (ownedJob.cost > 0 && !ownedJob.refunded) {
                    await deps.updateJobStatus?.(requestId, 'nsfw', { ...ownedJob, refunded: true });
                    refunded = await refundRemixCharge(req.utilityUser.id, ownedJob.cost, `${ownedJob.creditKey || 'remix'}_refund`);
                }
                return res.json({
                    success: false,
                    status: 'nsfw',
                    refunded,
                    error: '⚠️ Content Safety Policy Restriction: Generation flagged by safety filter.'
                });
            }

            // Still in progress / queued / pending
            return res.json({
                success: true,
                status: 'processing',
                progress: data.progress || 50,
                requestId,
                raw: data
            });
        } catch (err) {
            console.warn(`[REMIX-STATUS] Temporary polling warning for ${requestId}:`, err.message);
            // CRITICAL: return 'processing' so transient network blips never fail or trigger premature refunds!
            return res.json({ 
                success: true, 
                status: 'processing',
                requestId,
                warning: 'Transient upstream polling delay, continuing to wait...' 
            });
        }
    });

    // ── AI Influencer Options Catalog ─────────────────────────────────────────
    router.get(['/ai-influencer/options', '/api/remix/ai-influencer/options', '/api/ai-influencer/options'], async (req, res) => {
        try {
            const resp = await fetch('https://api.higgsfield.ai/models/higgsfield/ai-influencer/options');
            if (!resp.ok) {
                return res.status(resp.status).json({ error: 'Options catalog temporarily unavailable.' });
            }
            const catalog = await resp.json();
            return res.json({ success: true, catalog });
        } catch (err) {
            console.error('[AI-INFLUENCER] Error fetching options catalog:', err);
            return res.status(500).json({ error: 'Options catalog temporarily unavailable.' });
        }
    });

    // ── Higgsfield AI Influencer Character Sheet Generation (v1.0) ───────────
    router.post(['/ai-influencer', '/api/remix/ai-influencer', '/api/ai-influencer'], authenticate, async (req, res) => {
        const userId = req.utilityUser.id;
        const tierAccess = await assertFeatureTierAccess({
            supabaseClient: supabaseAdmin || supabase,
            userId,
            userEmail: req.utilityUser.email,
            featureKey: 'ai_influencer',
        });
        if (!tierAccess.allowed) {
            return res.status(tierAccess.status || 403).json({ error: tierAccess.error, requiredPlan: tierAccess.requiredPlan });
        }
        const {
            tier = 'normal',
            brief = '',
            image_url = null,
            imageUrl = null,
            item_image_urls = [],
            itemImageUrls = [],
            selection = {},
            seed = null,
            variation_index = 0,
            variationIndex = 0,
            body_color = null,
            bodyColor = null,
            pinned_species = null,
            pinnedSpecies = null,
            trait_variants = null
        } = req.body;

        const activeTier = tier || 'normal';
        const rawImageUrl = image_url || imageUrl || null;
        const rawItemImageUrls = (item_image_urls && item_image_urls.length > 0) ? item_image_urls : itemImageUrls;
        const influencerCost = 6;
        let creditsCharged = 0;

        try {
            console.log(`[AI-INFLUENCER] Resolving input reference photos if provided...`);
            let resolvedImageUrl = null;
            if (rawImageUrl) {
                resolvedImageUrl = await resolveToPublicUrl(rawImageUrl, userId);
            }

            let resolvedItemImageUrls = [];
            if (Array.isArray(rawItemImageUrls) && rawItemImageUrls.length > 0) {
                resolvedItemImageUrls = (await Promise.all(
                    rawItemImageUrls.map(async (img) => {
                        const url = typeof img === 'object' ? img.url : img;
                        if (!url) return null;
                        return await resolveToPublicUrl(url, userId);
                    })
                )).filter(Boolean).slice(0, 3);
            }

            const activeCredentials = process.env.HF_CREDENTIALS || process.env.HF_KEY;
            if (!activeCredentials) {
                return res.status(500).json({
                    error: 'AI Influencer service temporarily unavailable. Please contact support@zerolens.in'
                });
            }

            const client = getHfClient(activeCredentials);

            const isHuman = ['normal', 'freak', 'total'].includes(activeTier);

            const inputPayload = {
                tier: activeTier,
                brief: (brief || '').substring(0, 4000),
                image_url: resolvedImageUrl || null,
                item_image_urls: resolvedItemImageUrls || [],
                selection: selection || {},
                seed: (seed !== null && seed !== undefined && !isNaN(Number(seed))) ? Math.max(1, Math.min(1000000, Number(seed))) : null,
                variation_index: isHuman ? 0 : Math.max(0, Number(variation_index || variationIndex || 0)),
                body_color: isHuman ? null : (body_color || bodyColor || null),
                pinned_species: (activeTier === 'insects') ? (pinned_species || pinnedSpecies || null) : null,
                trait_variants: trait_variants || null
            };

            console.log(`[AI-INFLUENCER] Submitting AI Influencer job to Higgsfield:`, {
                tier: activeTier,
                has_identity_photo: Boolean(resolvedImageUrl),
                item_images_count: resolvedItemImageUrls.length,
                selection_keys: Object.keys(selection || {}),
                seed: inputPayload.seed
            });

            const shouldPollServerSide = req.body.sync === true;

            if(!deps.claimOrCreateSpend)throw new Error('Billing service unavailable');
            await deps.claimOrCreateSpend(userId, influencerCost, 'ai_influencer');
            creditsCharged = influencerCost;
            const result = await client.subscribe(
                'higgsfield/ai-influencer',
                {
                    input: inputPayload,
                    withPolling: shouldPollServerSide
                }
            );

            if(result?.request_id)await deps.updateJobStatus?.(result.request_id,result.status,{userId, cost: influencerCost, creditKey: 'ai_influencer', refunded: false});
            console.log(`[AI-INFLUENCER] Job response received:`, {
                status: result.status,
                request_id: result.request_id,
                images_count: result.images?.length || 0
            });

            // Async mode (default): Return immediately so client polls without gateway/proxy timeouts
            if (!shouldPollServerSide) {
                if (result.status === 'failed') {
                    await refundRemixCharge(userId, creditsCharged, 'ai_influencer_refund');
                    creditsCharged = 0;
                    if (result?.request_id) await deps.updateJobStatus?.(result.request_id, 'failed', { userId, cost: influencerCost, creditKey: 'ai_influencer', refunded: true });
                    return res.status(500).json({
                        error: sanitizeServerError(result.error) || 'AI Influencer generation could not be completed.',
                        requestId: result.request_id
                    });
                }

                return res.json({
                    success: true,
                    status: result.status || 'processing',
                    requestId: result.request_id,
                    meta: {
                        tier: activeTier,
                        seed: inputPayload.seed,
                        selection,
                        creditCost: influencerCost
                    }
                });
            }

            if (result.status === 'failed') {
                await refundRemixCharge(userId, creditsCharged, 'ai_influencer_refund');
                creditsCharged = 0;
                return res.status(500).json({
                    error: sanitizeServerError(result.error) || 'AI Influencer generation could not be completed. Any deducted Shorts have been refunded. Please try again or contact support@zerolens.in',
                    requestId: result.request_id
                });
            }

            const outputImageUrl = result.images?.[0]?.url;
            if (!outputImageUrl) {
                await refundRemixCharge(userId, creditsCharged, 'ai_influencer_refund');
                creditsCharged = 0;
                return res.status(500).json({
                    error: 'AI Influencer sheet could not complete synthesis. Please try again or contact support@zerolens.in',
                    details: result
                });
            }

            let persistedUrl = outputImageUrl;
            try {
                let imgBuffer = null;
                if (typeof outputImageUrl === 'string' && (outputImageUrl.startsWith('http://') || outputImageUrl.startsWith('https://'))) {
                    const imgResp = await fetch(outputImageUrl);
                    if (imgResp.ok) {
                        const ab = await imgResp.arrayBuffer();
                        imgBuffer = Buffer.from(ab);
                    }
                } else if (typeof outputImageUrl === 'string' && outputImageUrl.startsWith('data:')) {
                    imgBuffer = Buffer.from(outputImageUrl.split(',')[1], 'base64');
                }

                if (imgBuffer && storageService && typeof storageService.uploadToGCS === 'function') {
                    const filename = `ai_influencer_${Date.now()}.png`;
                    const key = `users/${userId || 'anon'}/generated/${filename}`;
                    const saved = await storageService.uploadToGCS(imgBuffer, key, 'image/png');
                    if (saved) persistedUrl = saved;
                }
            } catch (saveErr) {
                console.warn('[AI-INFLUENCER] Notice: fallback to direct CDN url:', saveErr.message);
            }

            // Persist to local asset record
            if (typeof saveLocalAsset === 'function' && userId) {
                try {
                    saveLocalAsset({
                        name: brief ? `AI Influencer: ${brief.substring(0, 50)}` : 'AI Influencer Sheet',
                        type: 'image',
                        url: persistedUrl,
                        user_id: userId,
                        created_at: new Date().toISOString(),
                        aspect: '16:9',
                        resolution: '2K',
                        metadata: {
                            engine: 'Higgsfield AI Influencer',
                            mode: 'ai-influencer',
                            tier: activeTier,
                            brief,
                            prompt: brief,
                            seed: inputPayload.seed,
                            selection,
                            requestId: result.request_id
                        }
                    });
                } catch (saveErr) { /* ignore */ }
            }

            // Persist to Supabase database assets table
            const dbClient = supabaseAdmin || supabase;
            if (dbClient && isValidUuid(userId)) {
                try {
                    await dbClient.from('assets').insert([{
                        user_id: userId,
                        type: 'image',
                        url: persistedUrl,
                        name: brief ? `AI Influencer: ${brief.substring(0, 50)}` : 'AI Influencer Sheet',
                        created_at: new Date().toISOString(),
                        model: 'higgsfield-ai-influencer',
                        metadata: {
                            engine: 'Higgsfield AI Influencer',
                            mode: 'ai-influencer',
                            tier: activeTier,
                            brief,
                            prompt: brief,
                            seed: inputPayload.seed,
                            selection,
                            requestId: result.request_id
                        }
                    }]);
                    console.log(`[AI-INFLUENCER] Saved AI Influencer character sheet asset to database for user: ${userId}`);
                } catch (dbErr) {
                    console.warn('[AI-INFLUENCER] DB assets insert warning:', dbErr.message);
                }
            }

            return res.json({
                success: true,
                status: 'completed',
                imageUrl: persistedUrl,
                originalUrl: outputImageUrl,
                images: result.images || [{ url: persistedUrl }],
                requestId: result.request_id,
                meta: {
                    tier: activeTier,
                    seed: inputPayload.seed,
                    selection,
                    creditCost: influencerCost
                }
            });

        } catch (error) {
            console.error('[AI-INFLUENCER] Error executing ai-influencer:', error);
            if (creditsCharged > 0) {
                await refundRemixCharge(userId, creditsCharged, 'ai_influencer_refund');
            }
            const statusCode = error?.status === 402 ? 402 : 500;
            return res.status(statusCode).json({
                error: sanitizeServerError(error.message) || 'AI Influencer service temporarily unavailable. Please contact support@zerolens.in.',
                details: error.toString()
            });
        }
    });

    async function requireTemplateAdmin(req, res, next) {
        try {
            const user = await requireAuth(req);
            const client = supabaseAdmin || supabase;
            if (!client) return res.status(503).json({ error: 'Database unavailable' });
            const { data, error } = await client.from('profiles').select('role').eq('id', user.id).single();
            if (error || data?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
            next();
        } catch (error) {
            res.status(error.status || 401).json({ error: 'Authentication required' });
        }
    }

    const inferTemplateExtension = (mimeType = '', originalName = '') => {
        const mime = String(mimeType).split(';')[0].trim().toLowerCase();
        const map = {
            'image/jpeg': 'jpg',
            'image/jpg': 'jpg',
            'image/png': 'png',
            'image/webp': 'webp',
            'image/gif': 'gif',
            'image/avif': 'avif',
            'video/mp4': 'mp4',
            'video/quicktime': 'mov',
            'video/webm': 'webm',
        };
        if (map[mime]) return map[mime];
        const rawExt = String(originalName).split('.').pop()?.toLowerCase()?.replace(/[^a-z0-9]/g, '');
        return rawExt || (mime.startsWith('image/') ? 'png' : 'mp4');
    };

    const toPublicTemplateUrl = (u) => {
        if (!u || typeof u !== 'string') return u || null;
        return u.trim().replace(/pub-05a4fe33e706492e8d437c36f9a8aa94\.r2\.dev/g, 'cdn.zerolens.in');
    };

    const normalizeTemplateItem = (raw = {}) => {
        const meta = (typeof raw.metadata === 'object' && raw.metadata) ? raw.metadata : {};
        const merged = { ...meta, ...raw };
        const rawVideo = toPublicTemplateUrl(merged.video_url || (merged.media_type !== 'image' ? merged.url : null) || null);
        const rawImage = toPublicTemplateUrl(merged.image_url || merged.thumbnail_url || (merged.media_type === 'image' ? merged.url : null) || null);
        const looksLikeImage = merged.media_type === 'image' || (!rawVideo && Boolean(rawImage)) || (typeof rawVideo === 'string' && /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(rawVideo));
        const mediaType = looksLikeImage ? 'image' : 'video';
        const finalImageUrl = mediaType === 'image' ? toPublicTemplateUrl(merged.image_url || rawImage || rawVideo) : toPublicTemplateUrl(merged.thumbnail_url || null);
        const finalVideoUrl = mediaType === 'video' ? rawVideo : null;

        return {
            id: merged.id,
            title: merged.title || merged.name || 'Template',
            media_type: mediaType,
            video_url: finalVideoUrl,
            image_url: finalImageUrl,
            thumbnail_url: toPublicTemplateUrl(merged.thumbnail_url) || finalImageUrl || null,
            prompt: merged.prompt || '',
            category: merged.category || 'trending',
            aspect_ratio: merged.aspect_ratio || '9:16',
            duration: mediaType === 'video' ? (merged.duration || '5s') : null,
            default_model: merged.default_model || merged.model || (mediaType === 'image' ? 'gpt-image-2.5-sunburst' : null),
            use_template_as_reference: merged.use_template_as_reference !== false,
            reference_images: Array.isArray(merged.reference_images) ? merged.reference_images.map(toPublicTemplateUrl).filter(Boolean).slice(0, 9) : [],
            remix_count: merged.remix_count || 1,
            views_count: Number.isFinite(Number(merged.views_count)) && Number(merged.views_count) > 0 ? Math.round(Number(merged.views_count)) : null,
            likes_count: Number.isFinite(Number(merged.likes_count)) && Number(merged.likes_count) > 0 ? Math.round(Number(merged.likes_count)) : null,
            views_label: merged.views_label || null,
            likes_label: merged.likes_label || null,
            badge: merged.badge || null,
            engine_mode: ['non_ai', 'hybrid', 'ai', 'r2v_variable'].includes(merged.engine_mode) ? merged.engine_mode : 'ai',
            edit_preset: merged.edit_preset || null,
            default_grade: merged.default_grade || null,
            default_texts: (typeof merged.default_texts === 'object' && merged.default_texts) ? merged.default_texts : null,
            default_audio_url: toPublicTemplateUrl(merged.default_audio_url || null),
            credit_cost: Number.isFinite(Number(merged.credit_cost)) ? Number(merged.credit_cost) : null,
            created_by: merged.created_by || 'admin',
            created_at: merged.created_at || new Date().toISOString()
        };
    };

    // ── 9:16 Remix Video & Image Templates API ────────────────────────────────
    // Cloudflare R2 Media Upload (Video, Image, Video Poster Thumbnail, or UGC Scene Template)
    router.post('/templates/upload', requireTemplateAdmin, templateUploadMiddleware.single('file'), async (req, res) => {
        try {
            let buffer = null;
            let mimeType = 'video/mp4';
            let originalName = 'template.mp4';

            if (req.file) {
                buffer = req.file.buffer;
                mimeType = req.file.mimetype || 'video/mp4';
                originalName = req.file.originalname || 'template.mp4';
            } else if (req.body.data || req.body.file || req.body.image) {
                const raw = req.body.data || req.body.file || req.body.image;
                const match = raw.match(/^data:([^;]+);base64,/);
                if (match) {
                    mimeType = match[1];
                } else if (req.body.image) {
                    mimeType = 'image/png';
                }
                const base64Str = raw.replace(/^data:[^;]+;base64,/, '');
                buffer = Buffer.from(base64Str, 'base64');
            }

            if (!buffer || buffer.length === 0) {
                return res.status(400).json({ error: 'No media file provided for upload' });
            }

            assertSafeMediaContentType(mimeType);
            const ext = inferTemplateExtension(mimeType, originalName);
            const requestedFolder = String(req.body?.folder || req.query?.folder || '').trim().toLowerCase();
            let prefix = mimeType.startsWith('image/') ? 'templates/images' : 'templates/videos';
            if (requestedFolder === 'thumbnail' || requestedFolder === 'thumbnails') {
                prefix = 'templates/thumbnails';
            } else if (requestedFolder === 'ugc') {
                prefix = 'templates/ugc';
            }
            const cleanFileName = `${prefix}/template_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${ext}`;

            // Upload directly to Cloudflare R2 bucket (zerolensbucket-cdn)
            let publicUrl = null;
            if (storageService && typeof storageService.uploadToR2 === 'function') {
                publicUrl = await storageService.uploadToR2(buffer, cleanFileName, mimeType);
            } else if (storageService && typeof storageService.uploadToGCS === 'function') {
                publicUrl = await storageService.uploadToGCS(buffer, cleanFileName, mimeType);
            }

            if (!publicUrl) {
                throw new Error('Failed to upload media to Cloudflare R2 storage');
            }

            publicUrl = toPublicTemplateUrl(publicUrl);
            console.log(`[CLOUDFLARE-R2] ✅ Template media uploaded to R2 bucket: ${publicUrl}`);
            return res.json({
                success: true,
                url: publicUrl,
                path: cleanFileName,
                bucket: 'zerolensbucket-cdn',
                storage: 'r2',
                media_type: mimeType.startsWith('image/') ? 'image' : 'video'
            });
        } catch (err) {
            console.error('[CLOUDFLARE-R2] Error uploading template to R2:', err);
            return res.status(err.status || 500).json({ error: err.message || 'Upload to Cloudflare R2 failed' });
        }
    });

    // ── Organic Template Reuse Counter (public ranking: most reused rises to #1) ──
    const templateUsageFile = path.join(process.cwd(), 'server', 'data', 'template_usage_counts.json');
    let templateUsageCache = null;

    const loadTemplateUsageCounts = () => {
        if (templateUsageCache && typeof templateUsageCache === 'object') {
            return templateUsageCache;
        }
        try {
            if (fs.existsSync(templateUsageFile)) {
                const parsed = JSON.parse(fs.readFileSync(templateUsageFile, 'utf8'));
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    templateUsageCache = parsed;
                    return templateUsageCache;
                }
            }
        } catch (err) {
            console.warn('[REMIX] Failed to load template usage counts:', err.message);
        }
        templateUsageCache = {};
        return templateUsageCache;
    };

    const saveTemplateUsageCounts = (counts) => {
        try {
            const dir = path.dirname(templateUsageFile);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(templateUsageFile, JSON.stringify(counts, null, 2));
        } catch (err) {
            console.warn('[REMIX] Failed to persist template usage counts:', err.message);
        }
    };

    router.post('/templates/:id/use', async (req, res) => {
        try {
            const rawId = String(req.params?.id || '').trim();
            if (!rawId || rawId.length > 120 || !/^[a-zA-Z0-9_-]+$/.test(rawId)) {
                return res.status(400).json({ success: false, error: 'Invalid template id' });
            }

            const counts = loadTemplateUsageCounts();
            const nextCount = (Number(counts[rawId]) || 0) + 1;
            counts[rawId] = nextCount;
            saveTemplateUsageCounts(counts);

            // Best-effort sync to Supabase remix_templates.remix_count for UUID rows
            const client = supabaseAdmin || supabase;
            if (client && isValidUuid(rawId)) {
                try {
                    const { data: existing } = await client
                        .from('remix_templates')
                        .select('remix_count')
                        .eq('id', rawId)
                        .maybeSingle();
                    const dbCount = Math.max(nextCount, (Number(existing?.remix_count) || 0) + 1);
                    await client
                        .from('remix_templates')
                        .update({ remix_count: dbCount })
                        .eq('id', rawId);
                } catch (_) {
                    // Non-blocking: local counter remains authoritative even if DB column differs
                }
            }

            res.set('Access-Control-Allow-Origin', '*');
            return res.json({ success: true, id: rawId, count: nextCount });
        } catch (err) {
            console.error('[REMIX] Error recording template use:', err);
            return res.status(500).json({ success: false, error: 'Failed to record template usage' });
        }
    });

    router.get('/templates', async (req, res) => {
        try {
            let tableTemplates = [];
            let assetTemplates = [];
            const client = supabaseAdmin || supabase;

            if (client) {
                // Fetch remix_templates and assets in parallel for faster public loads
                const [tableRes, assetsRes] = await Promise.all([
                    (async () => {
                        try {
                            return await client
                                .from('remix_templates')
                                .select('*')
                                .order('created_at', { ascending: false });
                        } catch (_) {
                            return { data: null, error: true };
                        }
                    })(),
                    (async () => {
                        try {
                            return await client
                                .from('assets')
                                .select('*')
                                .eq('type', 'remix_template')
                                .order('created_at', { ascending: false });
                        } catch (_) {
                            return { data: null, error: true };
                        }
                    })(),
                ]);

                if (!tableRes?.error && Array.isArray(tableRes?.data)) {
                    tableTemplates = tableRes.data.map(row => normalizeTemplateItem(row));
                }
                if (!assetsRes?.error && Array.isArray(assetsRes?.data)) {
                    assetTemplates = assetsRes.data.map(row => normalizeTemplateItem({
                        ...row,
                        title: row.name || row.metadata?.title || 'Template'
                    }));
                }
            }

            // 3. Fallback: read from local_assets.json
            const localFile = path.join(process.cwd(), 'local_assets.json');
            let fileTemplates = [];
            try {
                if (fs.existsSync(localFile)) {
                    const raw = JSON.parse(fs.readFileSync(localFile, 'utf8'));
                    fileTemplates = raw
                        .filter(a => a && (a.type === 'remix_template' || a.category === 'remix_template'))
                        .map(a => normalizeTemplateItem(a));
                }
            } catch (_) {}

            // Merge & deduplicate (assets metadata first so rich image fields aren't lost, then tableTemplates, then local)
            const usageCounts = { ...loadTemplateUsageCounts() };
            const map = new Map();
            [...assetTemplates, ...tableTemplates, ...fileTemplates].forEach(item => {
                if (item && item.id && !map.has(item.id)) {
                    const dbRemixCount = Math.max(0, (Number(item.remix_count) || 0) - 1);
                    const fileCount = Number(usageCounts[item.id]) || 0;
                    const organicUses = Math.max(fileCount, dbRemixCount);
                    if (organicUses > 0) usageCounts[item.id] = organicUses;
                    map.set(item.id, { ...item, organic_uses: organicUses });
                }
            });

            res.set('Access-Control-Allow-Origin', '*');
            res.set('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
            return res.json({
                success: true,
                templates: Array.from(map.values()),
                usageCounts
            });
        } catch (err) {
            console.error('[REMIX] Error fetching templates:', err);
            return res.json({ success: true, templates: [] });
        }
    });

    router.post('/templates', requireTemplateAdmin, async (req, res) => {
        try {
            const {
                title,
                media_type,
                video_url,
                image_url,
                thumbnail_url,
                prompt,
                category,
                aspect_ratio,
                duration,
                default_model,
                use_template_as_reference,
                reference_images,
                views_count,
                likes_count,
                views_label,
                likes_label,
                engine_mode,
                edit_preset,
                default_grade,
                default_texts,
                default_audio_url,
                credit_cost,
                created_by
            } = req.body;

            const resolvedMediaType = media_type === 'image' ? 'image' : 'video';
            const primaryUrl = toPublicTemplateUrl(
                resolvedMediaType === 'image'
                    ? String(image_url || thumbnail_url || video_url || '').trim()
                    : String(video_url || '').trim()
            );

            if (!title || !primaryUrl) {
                return res.status(400).json({
                    error: resolvedMediaType === 'image'
                        ? 'title and image_url are required'
                        : 'title and video_url are required'
                });
            }

            const cleanedRefs = Array.isArray(reference_images)
                ? reference_images.map(r => toPublicTemplateUrl(typeof r === 'string' ? r.trim() : r?.url?.trim())).filter(Boolean).slice(0, 9)
                : [];

            const parsedViewsCount = Number.isFinite(Number(views_count)) && Number(views_count) > 0 ? Math.round(Number(views_count)) : null;
            const parsedLikesCount = Number.isFinite(Number(likes_count)) && Number(likes_count) > 0 ? Math.round(Number(likes_count)) : null;

            const templateData = {
                id: req.body.id || crypto.randomUUID(),
                title: title.trim(),
                media_type: resolvedMediaType,
                video_url: resolvedMediaType === 'video' ? primaryUrl : null,
                image_url: resolvedMediaType === 'image' ? primaryUrl : null,
                thumbnail_url: toPublicTemplateUrl(thumbnail_url) || (resolvedMediaType === 'image' ? primaryUrl : null),
                prompt: prompt || (resolvedMediaType === 'image'
                    ? 'Recreate this trending aesthetic using the uploaded person/subject photo with crisp studio lighting and realistic likeness'
                    : 'Transform subject with cinematic lighting and flawless motion transfer'),
                category: category || 'trending',
                aspect_ratio: aspect_ratio || '9:16',
                duration: resolvedMediaType === 'video' ? (duration || '5s') : null,
                default_model: resolvedMediaType === 'image' ? (default_model || 'gpt-image-2.5-sunburst') : null,
                use_template_as_reference: resolvedMediaType === 'image' ? (use_template_as_reference !== false) : true,
                reference_images: resolvedMediaType === 'image' ? cleanedRefs : [],
                remix_count: 1,
                views_count: parsedViewsCount,
                likes_count: parsedLikesCount,
                views_label: views_label ? String(views_label).trim() : null,
                likes_label: likes_label ? String(likes_label).trim() : null,
                engine_mode: ['non_ai', 'hybrid', 'ai', 'r2v_variable'].includes(engine_mode) ? engine_mode : 'ai',
                edit_preset: edit_preset ? String(edit_preset).trim() : null,
                default_grade: default_grade ? String(default_grade).trim() : null,
                default_texts: (typeof default_texts === 'object' && default_texts) ? default_texts : null,
                default_audio_url: toPublicTemplateUrl(default_audio_url || null),
                credit_cost: Number.isFinite(Number(credit_cost)) ? Number(credit_cost) : (engine_mode === 'non_ai' ? 0 : null),
                created_by: created_by || 'admin',
                created_at: new Date().toISOString()
            };

            const client = supabaseAdmin || supabase;
            let savedToDb = false;

            if (client) {
                // 1. Try full insert into remix_templates (works once migrations are applied)
                let savedRichToTable = false;
                try {
                    const { error } = await client.from('remix_templates').insert([templateData]);
                    if (!error) {
                        savedToDb = true;
                        savedRichToTable = true;
                    }
                } catch (_) {}

                // 2. For video templates on pre-migration schema, try legacy remix_templates column subset
                if (!savedToDb && resolvedMediaType === 'video') {
                    try {
                        const videoRow = {
                            id: templateData.id,
                            title: templateData.title,
                            video_url: templateData.video_url,
                            thumbnail_url: templateData.thumbnail_url,
                            prompt: templateData.prompt,
                            category: templateData.category,
                            aspect_ratio: templateData.aspect_ratio,
                            remix_count: templateData.remix_count,
                            created_by: templateData.created_by,
                            created_at: templateData.created_at
                        };
                        const { error } = await client.from('remix_templates').insert([videoRow]);
                        if (!error) savedToDb = true;
                    } catch (_) {}
                }

                // 3. Fallback (or rich metadata mirror when pre-migration schema dropped views/likes):
                //    store full rich metadata in public assets table so views_count/likes_count are never lost
                if (!savedRichToTable) {
                    try {
                        const { error } = await client.from('assets').insert([{
                            id: templateData.id,
                            name: templateData.title,
                            type: 'remix_template',
                            url: primaryUrl,
                            metadata: templateData,
                            user_id: null
                        }]);
                        if (!error) savedToDb = true;
                    } catch (_) {}
                }
            }

            // Always save locally as fallback
            if (typeof saveLocalAsset === 'function') {
                saveLocalAsset({
                    ...templateData,
                    url: primaryUrl,
                    type: 'remix_template'
                });
            }

            return res.json({
                success: true,
                template: templateData,
                savedToDb
            });
        } catch (err) {
            console.error('[REMIX] Error creating template:', err);
            return res.status(500).json({ error: err.message || 'Failed to save template' });
        }
    });

    const extractTemplateR2Keys = (item) => {
        if (!item || typeof item !== 'object') return [];
        const candidates = [
            item.video_url,
            item.image_url,
            item.thumbnail_url,
            item.preview_url,
            item.url,
            ...(Array.isArray(item.reference_images) ? item.reference_images : []),
        ].filter((v) => typeof v === 'string' && v.includes('/templates/'));
        return Array.from(new Set(candidates.map((u) => {
            const idx = u.indexOf('/templates/');
            return decodeURIComponent(u.slice(idx + 1).split('?')[0]);
        })));
    };

    router.delete('/templates/:id', requireTemplateAdmin, async (req, res) => {
        try {
            const { id } = req.params;
            const client = supabaseAdmin || supabase;
            const keysToDelete = [];

            if (client) {
                try {
                    const q = client.from('remix_templates').select('video_url,image_url,thumbnail_url,reference_images');
                    if (q && typeof q.eq === 'function') {
                        const resRow = await q.eq('id', id).maybeSingle?.();
                        if (resRow?.data) keysToDelete.push(...extractTemplateR2Keys(resRow.data));
                    }
                } catch (_) {}
                try { await client.from('remix_templates').delete().eq('id', id); } catch (_) {}
                try { await client.from('assets').delete().eq('id', id).eq('type', 'remix_template'); } catch (_) {}
            }
            const localFile = path.join(process.cwd(), 'local_assets.json');
            try {
                if (fs.existsSync(localFile)) {
                    const raw = JSON.parse(fs.readFileSync(localFile, 'utf8'));
                    if (Array.isArray(raw)) {
                        const match = raw.find(item => item?.id === id);
                        if (match) keysToDelete.push(...extractTemplateR2Keys(match));
                        const filtered = raw.filter(item => item?.id !== id);
                        if (filtered.length !== raw.length) {
                            fs.writeFileSync(localFile, JSON.stringify(filtered, null, 2));
                        }
                    }
                }
            } catch (_) {}

            if (storageService && typeof storageService.deleteAssetFromStorage === 'function') {
                for (const key of Array.from(new Set(keysToDelete))) {
                    try { await storageService.deleteAssetFromStorage(key); } catch (_) {}
                }
            }
            return res.json({ success: true, id });
        } catch (err) {
            return res.status(500).json({ error: err.message });
        }
    });

    // ── UGC Studio Scene Templates API (R2 media + Supabase ugc_scene_templates) ──
    const mapUgcSceneRow = (row = {}) => ({
        id: row.id,
        title: row.name || row.title || 'Scene Template',
        scene_context: row.lighting_style || row.camera_movement || row.scene_context || 'Studio',
        sceneContext: row.lighting_style || row.camera_movement || row.sceneContext || 'Studio',
        prompt: row.description || row.prompt || '',
        img: row.preview_url || row.img || '',
        preview_url: row.preview_url || row.img || '',
        camera_movement: row.camera_movement || '',
        lighting_style: row.lighting_style || '',
        created_at: row.created_at || new Date().toISOString(),
    });

    router.get('/ugc-templates', async (req, res) => {
        try {
            const client = supabaseAdmin || supabase;
            if (!client) return res.json({ success: true, templates: [] });
            const { data, error } = await client
                .from('ugc_scene_templates')
                .select('*')
                .order('created_at', { ascending: false });
            if (error) {
                console.warn('[UGC-TEMPLATES] Query warning:', error.message);
                return res.json({ success: true, templates: [] });
            }
            res.set('Access-Control-Allow-Origin', '*');
            res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
            return res.json({
                success: true,
                templates: (data || []).map(mapUgcSceneRow),
            });
        } catch (err) {
            return res.json({ success: true, templates: [] });
        }
    });

    router.post('/ugc-templates', requireTemplateAdmin, async (req, res) => {
        try {
            const name = String(req.body?.title || req.body?.name || '').trim();
            const description = String(req.body?.prompt || req.body?.description || '').trim();
            const previewUrl = String(req.body?.img || req.body?.preview_url || '').trim();
            const context = String(req.body?.scene_context || req.body?.lighting_style || 'Natural').trim();
            if (!name || !description || !previewUrl) {
                return res.status(400).json({ error: 'title, prompt, and preview_url are required' });
            }
            const client = supabaseAdmin || supabase;
            if (!client) return res.status(503).json({ error: 'Database unavailable' });
            const { data, error } = await client
                .from('ugc_scene_templates')
                .insert([{
                    name,
                    description,
                    preview_url: previewUrl,
                    camera_movement: String(req.body?.camera_movement || 'Dynamic').trim(),
                    lighting_style: context || 'Natural',
                }])
                .select('*')
                .single();
            if (error) throw error;
            return res.json({ success: true, template: mapUgcSceneRow(data) });
        } catch (err) {
            console.error('[UGC-TEMPLATES] Create failed:', err.message);
            return res.status(500).json({ error: err.message || 'Failed to save UGC scene template' });
        }
    });

    router.delete('/ugc-templates/:id', requireTemplateAdmin, async (req, res) => {
        try {
            const { id } = req.params;
            const client = supabaseAdmin || supabase;
            if (!client) return res.status(503).json({ error: 'Database unavailable' });
            const { data: row } = await client
                .from('ugc_scene_templates')
                .select('preview_url')
                .eq('id', id)
                .maybeSingle();
            const { error } = await client.from('ugc_scene_templates').delete().eq('id', id);
            if (error) throw error;
            if (row && storageService && typeof storageService.deleteAssetFromStorage === 'function') {
                for (const key of extractTemplateR2Keys(row)) {
                    try { await storageService.deleteAssetFromStorage(key); } catch (_) {}
                }
            }
            return res.json({ success: true, id });
        } catch (err) {
            return res.status(500).json({ error: err.message || 'Delete failed' });
        }
    });

    // ── R2V Variable-Only Template Recreate (No Reference Video Input) ─────────
    // Production BullMQ + Redis backed queue (`r2vTemplateQueue`).
    // Quality tiers: `360p` (Free Trial via Omni Flash 1.2) and `720p` (Paid HD).
    // `1080p` is intentionally removed to keep unit economics sustainable at mass scale.
    const isAdminUser = (user) => Boolean(user?.role === 'admin' || user?.email === 'premspaw@gmail.com');
    const finalizingR2VJobs = new Set();
    const cachedTemplateLocationUrls = new Map();

    const resolvePublicTemplateLocationUrl = async (manifest) => {
        if (!manifest?.locationImage) return null;
        const cacheKey = `${manifest._folder || manifest.id}/${manifest.locationImage}`;
        if (cachedTemplateLocationUrls.has(cacheKey)) {
            return cachedTemplateLocationUrls.get(cacheKey);
        }
        const loc = loadTemplateLocationImage(manifest);
        if (!loc) return null;
        let url = loc.dataUrl;
        try {
            if (typeof uploadImageToSupabase === 'function') {
                url = await uploadImageToSupabase(loc.dataUrl, 'r2v-template-location');
            } else if (storageService && typeof storageService.uploadImage === 'function') {
                url = await storageService.uploadImage(loc.dataUrl, 'r2v-template-location');
            }
        } catch (err) {
            console.warn('[TEMPLATE-R2V] Location image upload failed, using data URL:', err?.message || err);
        }
        if (/^https?:\/\//i.test(String(url || ''))) {
            cachedTemplateLocationUrls.set(cacheKey, url);
        }
        return url;
    };

    // Post-render FFmpeg music muxer: NEVER sends music to AI video generators (avoids copyright flags),
    // instead joins/mixes the template's music track onto the generated MP4 after generation completes.
    const finalizeR2VVideoWithMusic = async (job, rawVideoUrl) => {
        if (!rawVideoUrl) return;
        if (finalizingR2VJobs.has(job.jobId)) return;
        finalizingR2VJobs.add(job.jobId);
        try {
            let finalUrl = rawVideoUrl;
            if (job.musicSourceUrl) {
                job.stage = 'muxing_audio';
                job.stageLabel = 'Adding music...';
                await r2vTemplateQueue.saveJob(job);

                const mux = await muxTemplateMusicOntoVideo({
                    videoUrl: rawVideoUrl,
                    musicSourceUrl: job.musicSourceUrl,
                    jobId: job.jobId,
                    userId: job.userId,
                    storageService,
                    resolveToPublicUrl,
                    fetchAllowedProxyResource: deps.fetchAllowedProxyResource,
                    mixWithOriginalAudio: true,
                });
                if (mux?.videoUrl) {
                    finalUrl = mux.videoUrl;
                    job.musicMuxed = Boolean(mux.muxed);
                }
            }
            job.status = 'completed';
            job.stage = 'completed';
            job.stageLabel = 'Video ready';
            job.videoUrl = finalUrl;
            await r2vTemplateQueue.saveJob(job);
        } finally {
            finalizingR2VJobs.delete(job.jobId);
        }
    };

    const compileR2VVariablePrompt = ({ basePrompt = '', slotType = 'face', faceLock = true } = {}) => {
        let compiled = String(basePrompt || '').trim();
        const tokenRegex = /\{\{\s*(face|person|character|subject|location|background|object|product|image|variable)\s*\}\}/gi;
        const hadToken = tokenRegex.test(compiled);
        if (hadToken) {
            compiled = compiled.replace(tokenRegex, '@Image1');
        } else if (compiled) {
            compiled = `Featuring @Image1 as the primary ${slotType === 'location' ? 'location and environment' : slotType === 'object' ? 'featured object' : 'subject'}: ${compiled}`;
        } else {
            compiled = `Cinematic 9:16 vertical reel featuring @Image1 with natural camera motion and realistic lighting.`;
        }

        const normalizedSlot = String(slotType || 'face').toLowerCase();
        const lockDirectives = [];
        if (faceLock !== false && (normalizedSlot === 'face' || normalizedSlot === 'character' || normalizedSlot === 'person')) {
            lockDirectives.push(
                'STRICT FACE & IDENTITY LOCK: Use the attached reference image (@Image1) and make the face structure, facial symmetry, eyes, eyebrows, nose, lips, jawline, skin tone, and hairstyle 100% identical to the attached image. The face must stay exactly as it is across every single frame—it must never drift, morph, or change. Preserve natural skin texture and authentic expressions matching @Image1.'
            );
        } else if (normalizedSlot === 'location') {
            lockDirectives.push(
                'STRICT LOCATION LOCK: Anchor the environment, architecture, lighting, and atmosphere directly to the exact location shown in @Image1 across every frame.'
            );
        } else if (normalizedSlot === 'object') {
            lockDirectives.push(
                'STRICT OBJECT LOCK: Preserve the exact shape, proportions, colors, material finish, and branding details of the object in @Image1 across every frame.'
            );
        } else if (faceLock !== false) {
            lockDirectives.push(
                'STRICT IDENTITY LOCK: Faithfully preserve the exact appearance and visual identity of @Image1 across every frame without drift or distortion.'
            );
        }

        return `${compiled}\n\n${lockDirectives.join(' ')}`.trim().slice(0, 14500);
    };

    const resolveR2VEngineAndCost = async ({
        requestedEngine,
        durationSec,
        resolution,
        includeCharacterSheet = false,
        inputMode = 'selfie',
        freeTrialEligible = false,
    }) => {
        const dur = Math.max(5, Math.min(45, Math.round(Number(durationSec) || 10)));
        // 3 quality tiers:
        //   - '320p' (or '360p'): Free Trial via Omni Flash 1.2 (providerResolution '360p')
        //   - '720p': Good HD quality (₹60)
        //   - 'best' (or '1080p'): Best quality via HappyWan Prime (₹100)
        const rawRes = String(resolution || '720p').trim().toLowerCase();
        const qualityTier =
            rawRes === '320p' || rawRes === '360p'
                ? '320p'
                : rawRes === 'best' || rawRes === '1080p'
                ? 'best'
                : '720p';

        const validEngines = new Set(['omni_flash_1_2', 'muse_video_2', 'vivix_film', 'happywan_standard', 'happywan_prime']);
        let engine = validEngines.has(requestedEngine)
            ? requestedEngine
            : (includeCharacterSheet && dur <= 15 && typeof deps.generateMcpOmni === 'function'
                ? 'omni_flash_1_2'
                : (dur <= 15 ? 'vivix_film' : 'happywan_standard'));

        const hasHiggsfieldKey = Boolean((process.env.HF_CREDENTIALS || process.env.HF_KEY || '').trim());

        // Tier-based engine routing:
        //   - 320p Free Trial -> Omni Flash 1.2 (natively supports 360p at ~1/3 cost)
        //   - 720p (₹60)      -> Meta Muse 2.0 via Higgsfield API (native 720p, multi-reference)
        //   - Best (₹90)      -> HappyWan Prime (if TEIN_API_KEY configured)
        if (qualityTier === '320p' && typeof deps.generateMcpOmni === 'function') {
            engine = 'omni_flash_1_2';
        } else if (qualityTier === '720p' && hasHiggsfieldKey) {
            engine = 'muse_video_2';
        } else if (qualityTier === 'best') {
            if (process.env.TEIN_API_KEY?.trim()) {
                engine = 'happywan_prime';
            } else if (hasHiggsfieldKey) {
                engine = 'muse_video_2';
            } else if (typeof deps.generateMcpOmni === 'function' && dur <= 15) {
                engine = 'omni_flash_1_2';
            }
        }

        // Enforce <=15s cap for Omni Flash 1.2 and MAYA; longer clips automatically use Muse 2.0 (<=30s) or HappyWan Standard
        if ((engine === 'omni_flash_1_2' || engine === 'vivix_film') && dur > 15 && qualityTier !== '320p') {
            engine = hasHiggsfieldKey && dur <= 30 ? 'muse_video_2' : 'happywan_standard';
        }
        // Fallback if Muse 2.0 key is missing
        if (engine === 'muse_video_2' && !hasHiggsfieldKey) {
            engine = typeof deps.generateMcpOmni === 'function' ? 'omni_flash_1_2' : 'happywan_standard';
        }
        // Fallback if Omni Flash 1.2 service is unavailable
        if (engine === 'omni_flash_1_2' && typeof deps.generateMcpOmni !== 'function') {
            engine = hasHiggsfieldKey ? 'muse_video_2' : (process.env.VIVIX_API_KEY?.trim() ? 'vivix_film' : 'happywan_standard');
        }
        // Fallback to HappyWan Standard if MAYA key is not configured on this server
        if (engine === 'vivix_film' && !process.env.VIVIX_API_KEY?.trim() && process.env.TEIN_API_KEY?.trim()) {
            engine = 'happywan_standard';
        }

        const clampedDur =
            qualityTier === '320p' && engine === 'omni_flash_1_2'
                ? Math.min(10, Math.max(5, dur))
                : engine === 'muse_video_2'
                ? Math.min(30, Math.max(4, dur))
                : (engine === 'omni_flash_1_2' || engine === 'vivix_film')
                ? Math.min(15, Math.max(5, dur))
                : dur;

        // Provider-safe resolution per tier
        const providerResolution =
            qualityTier === '320p'
                ? (engine === 'omni_flash_1_2' ? '360p' : engine === 'vivix_film' ? '720p' : '480p')
                : qualityTier === 'best'
                ? (engine === 'muse_video_2' ? '720p' : '1080p')
                : '720p';

        const isExistingSheet = String(inputMode || 'selfie').trim().toLowerCase() === 'sheet';
        const needsSheetGeneration = Boolean(includeCharacterSheet && !isExistingSheet);
        const refImageCount = needsSheetGeneration ? 2 : 1;
        const sheetExtraShorts = needsSheetGeneration ? 3 : 0;

        let shorts = 43;
        let engineLabel = 'Omni Flash 1.2';
        if (qualityTier === '320p') {
            // 320p (Omni Flash 1.2 360p): strictly 1 Coin per second (10s = 10 Coins).
            // First-time users automatically spend their free signup welcome Coins; once consumed, no free bypass.
            engineLabel = engine === 'omni_flash_1_2' ? 'Omni Flash 1.2' : 'Omni Flash 1.2';
            shorts = Math.max(1, Math.round(clampedDur));
        } else if (engine === 'muse_video_2') {
            engineLabel = 'Meta Muse 2.0';
            // 10s = 35 Coins + 3 sheet = 38 Coins (fits cleanly inside the 50-Coin ₹60 pass)
            shorts = Math.max(12, Math.ceil(clampedDur * 3.5)) + sheetExtraShorts;
        } else if (engine === 'omni_flash_1_2') {
            engineLabel = 'Omni Flash 1.2';
            const omniQuote = getOmniFlashQuote({ resolution: providerResolution, duration: clampedDur, aspectRatio: '9:16' });
            shorts = Number(omniQuote?.credits || 40) + sheetExtraShorts;
        } else if (engine === 'vivix_film') {
            engineLabel = 'MAYA';
            // Exact Cinema Studio MAYA Film pricing (1 or 2 reference images, 0 motion video seconds)
            shorts = filmCredits(providerResolution, clampedDur, refImageCount, 0, 0) + sheetExtraShorts;
        } else {
            const hwModel = engine === 'happywan_prime' ? 'happywan-prime' : 'happywan-standard';
            engineLabel = engine === 'happywan_prime' ? 'HappyWan Prime' : 'HappyWan Standard';
            const liveConfig = await loadHappyWanPricing({ supabase: supabaseAdmin || supabase }).catch(() => null);
            const quote = calculateHappyWanQuote({
                model: hwModel,
                resolution: providerResolution,
                outputSeconds: clampedDur,
                referenceVideoSeconds: 0, // NO reference video -> Cinema output-only billing
                ...(liveConfig ? { config: liveConfig } : {}),
            });
            shorts = (Number(quote?.credits) > 0 ? quote.credits : (engine === 'happywan_prime' ? 110 : 80)) + sheetExtraShorts;
        }

        // No 0-coin bypass: 320p always consumes 1 Coin/sec from user's welcome/paid Coins balance.
        const isFreeTrial = false;

        const price720 = Math.max(1, parseInt(process.env.R2V_720P_INR_PRICE || '60', 10));
        const priceBest = Math.max(1, parseInt(process.env.R2V_BEST_INR_PRICE || '90', 10));
        const inrPrice = qualityTier === 'best' ? priceBest : price720;

        const defaultRazorpayLink = String(process.env.RAZORPAY_TEMPLATE_PAYMENT_LINK || '').trim();
        const razorpayBestLink = String(
            process.env.RAZORPAY_TEMPLATE_BEST_LINK || defaultRazorpayLink || 'https://rzp.io/rzp/PbL0NXB'
        ).trim();
        const razorpay720pLink = String(
            process.env.RAZORPAY_TEMPLATE_720P_LINK || defaultRazorpayLink || razorpayBestLink
        ).trim();
        const razorpayPaymentLink =
            qualityTier === 'best'
                ? razorpayBestLink
                : razorpay720pLink;

        return {
            engine,
            engineLabel,
            durationSec: clampedDur,
            resolution: qualityTier,
            qualityTier,
            providerResolution,
            shorts,
            isFreeTrial,
            inrPrice,
            price720,
            priceBest,
            razorpayPaymentLink,
            includeCharacterSheet: Boolean(includeCharacterSheet),
        };
    };

    router.get('/templates/recreate-r2v/queue-health', async (_req, res) => {
        try {
            const health = await r2vTemplateQueue.getHealth();
            return res.json({ ok: true, ...health });
        } catch (err) {
            return res.status(500).json({ ok: false, error: err.message });
        }
    });

    router.get('/templates/recreate-r2v/payment-status', authenticate, async (req, res) => {
        try {
            const userId = req.utilityUser?.id;
            const tier = String(req.query.tier || req.query.resolution || '720p').trim().toLowerCase() === 'best' ? 'best' : '720p';
            const requiredShorts = Math.max(0, Number(req.query.requiredShorts || 0));

            // 1. Check in-memory / Redis single-template paid pass
            const hasPass = userId ? await r2vTemplateQueue.hasPaidPass(userId, tier) : false;
            if (hasPass) {
                return res.json({ paid: true, source: 'pass', tier });
            }

            // 2. Check authoritative Supabase balance (handles multi-instance Cloud Run after Razorpay webhook credits profile)
            const db = supabaseAdmin || supabase;
            if (db && userId && requiredShorts > 0) {
                const { data: profile } = await db
                    .from('profiles')
                    .select('shorts_balance')
                    .eq('id', userId)
                    .maybeSingle();
                const balance = Number(profile?.shorts_balance || 0);
                if (balance >= requiredShorts) {
                    return res.json({ paid: true, source: 'balance', balance, tier });
                }
                return res.json({ paid: false, balance, requiredShorts, tier });
            }

            return res.json({ paid: false, tier });
        } catch (err) {
            return res.status(500).json({ paid: false, error: err.message || 'Failed to check payment status.' });
        }
    });

    router.get('/templates/recreate-r2v/quote', async (req, res) => {
        try {
            const includeCharacterSheet =
                req.query.characterSheet === '1' ||
                req.query.characterSheet === 'true' ||
                Boolean(loadCharacterSheetManifest(req.query.templateKey || req.query.templateId));

            // Check optional free 360p eligibility (if caller passes auth header, check per-user limit; else check global daily cap)
            let userId = null;
            let isAdmin = false;
            if (req.headers.authorization && typeof requireAuth === 'function') {
                try {
                    const u = await requireAuth(req);
                    userId = u?.id || null;
                    isAdmin = isAdminUser(u);
                } catch (_) {}
            }
            const freeCheck = await r2vTemplateQueue.checkFree360pEligibility(userId || 'anon', { isAdmin });

            const quote = await resolveR2VEngineAndCost({
                requestedEngine: String(req.query.engine || ''),
                durationSec: Number(req.query.durationSec || 10),
                resolution: String(req.query.resolution || '720p'),
                includeCharacterSheet,
                inputMode: String(req.query.inputMode || 'selfie'),
                freeTrialEligible: freeCheck.eligible,
            });
            return res.json({
                ...quote,
                freeTrialEligible: freeCheck.eligible,
                freeTrialReason: freeCheck.reason,
                remainingFreeTrials: freeCheck.remainingUserTrials,
            });
        } catch (err) {
            return res.status(500).json({ error: err.message || 'Failed to calculate quote.' });
        }
    });

    router.post('/templates/recreate-r2v', authenticate, async (req, res) => {
        const userId = req.utilityUser?.id;
        const isAdmin = isAdminUser(req.utilityUser);
        let chargedShorts = 0;
        let claimedFreeTrial = false;
        let consumedPaidPass = null;
        try {
            const {
                templateId,
                templateKey = '',
                prompt = '',
                imageUrl = '',
                imageDataUrl = '',
                slotType = 'face',
                faceLock = true,
                characterSheet: requestedCharacterSheet = false,
                inputMode: requestedInputMode = 'selfie',
                sheetPrompt = '',
                wardrobe = '',
                engine: requestedEngine = '',
                resolution: requestedResolution = '720p',
                durationSec: requestedDuration = 10,
                aspectRatio = '9:16',
                musicSourceUrl: requestedMusicSourceUrl = '',
            } = req.body || {};

            const rawImage = String(imageUrl || imageDataUrl || '').trim();
            if (!rawImage) {
                return res.status(400).json({ error: 'Please upload 1 reference photo into the placeholder first.' });
            }

            const manifest = loadCharacterSheetManifest(templateKey || templateId);
            const useCharacterSheet = Boolean(requestedCharacterSheet || manifest);
            const inputMode = String(requestedInputMode || 'selfie').trim().toLowerCase() === 'sheet' ? 'sheet' : 'selfie';
            const skipSheetGeneration = inputMode === 'sheet';
            const normalizedReqRes = String(requestedResolution || '720p').trim().toLowerCase();
            const wantsFree320p = normalizedReqRes === '320p' || normalizedReqRes === '360p';

            // Stage data URL to public HTTPS URL so Omni, MAYA, and HappyWan can read it cleanly
            let publicImageUrl = rawImage;
            if (rawImage.startsWith('data:image/')) {
                if (typeof uploadImageToSupabase === 'function') {
                    publicImageUrl = await uploadImageToSupabase(rawImage, userId || 'r2v-template');
                } else if (storageService && typeof storageService.uploadImage === 'function') {
                    publicImageUrl = await storageService.uploadImage(rawImage, userId || 'r2v-template');
                }
            } else if (!/^https?:\/\//i.test(rawImage) && typeof resolveToPublicUrl === 'function') {
                publicImageUrl = resolveToPublicUrl(rawImage);
            }

            // 320p consumes 1 Coin/sec from the user's welcome/paid Coins (no 0-Coin bypass)
            const freeTrialEligible = false;

            const {
                engine,
                engineLabel,
                durationSec,
                resolution,
                providerResolution,
                shorts,
                isFreeTrial,
                inrPrice,
                razorpayPaymentLink,
            } = await resolveR2VEngineAndCost({
                requestedEngine,
                durationSec: requestedDuration,
                resolution: requestedResolution,
                includeCharacterSheet: useCharacterSheet,
                inputMode,
                freeTrialEligible,
            });

            // First check if user has a single-video ₹60 / ₹90 Razorpay paid pass
            if (userId && shorts > 0 && !isFreeTrial) {
                consumedPaidPass = await r2vTemplateQueue.consumePaidPass(userId, resolution);
            }

            // Otherwise deduct Shorts for paid 720p/Best renders (or 320p after free trial is exhausted).
            // NOTE: creditService.consumeCredits() throws with status=402 on insufficient balance,
            // so we catch it here and ALWAYS return structured 402 + payment link (never "server down").
            if (!consumedPaidPass && typeof consumeCredits === 'function' && userId && shorts > 0) {
                try {
                    const debit = await consumeCredits(
                        userId,
                        shorts,
                        `Template R2V Recreate (${engineLabel}, ${durationSec}s ${resolution}${useCharacterSheet ? ', character sheet' : ''}, no input video)`
                    );
                    if (debit === false || debit?.error) {
                        return res.status(402).json({
                            error: debit?.error || `Insufficient Shorts balance. Need ${shorts} Shorts.`,
                            needsPayment: true,
                            inrPrice,
                            razorpayPaymentLink,
                        });
                    }
                    chargedShorts = shorts;
                } catch (debitErr) {
                    const msg = String(debitErr?.message || '');
                    const isPaymentError =
                        debitErr?.status === 402 ||
                        /insufficient|balance|credit|short/i.test(msg);
                    if (isPaymentError) {
                        return res.status(402).json({
                            error: `Insufficient Shorts balance. Need ${shorts} Coins (or pay ₹${inrPrice} via UPI).`,
                            needsPayment: true,
                            inrPrice,
                            razorpayPaymentLink,
                        });
                    }
                    throw debitErr;
                }
            }

            const validAspects = new Set(['16:9', '9:16', '1:1', '4:3', '3:4', '21:9']);
            const resolvedAspect = validAspects.has(aspectRatio) ? aspectRatio : '9:16';
            const jobId = `r2v_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

            const submitToTein = async ({ referenceImages, compiledPrompt, hwModel }) => {
                const teinKey = process.env.TEIN_API_KEY?.trim();
                if (!teinKey) {
                    throw new Error(`${engineLabel} is not configured on this server (missing TEIN_API_KEY).`);
                }
                const httpsImages = referenceImages.filter((u) => /^https:\/\//i.test(String(u || '')));
                if (httpsImages.length === 0) {
                    throw new Error('Reference image could not be uploaded to a public HTTPS URL.');
                }
                const teinBody = {
                    model: hwModel,
                    mode: 'multi_reference',
                    prompt: compiledPrompt,
                    images: httpsImages,
                    duration: durationSec,
                    resolution: providerResolution,
                    aspect_ratio: resolvedAspect,
                };
                const teinRes = await fetch('https://api.tein.ai/v1/generate', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${teinKey}`,
                    },
                    body: JSON.stringify(teinBody),
                    signal: AbortSignal.timeout(45000),
                });
                const teinJson = await teinRes.json().catch(() => null);
                if (!teinRes.ok || !teinJson) {
                    throw new Error(teinJson?.error?.message || teinJson?.message || `Tein ${hwModel} HTTP ${teinRes.status}`);
                }
                const providerJobId =
                    teinJson.job_id ||
                    teinJson.id ||
                    teinJson.task_id ||
                    teinJson.data?.job_id ||
                    teinJson.data?.id ||
                    null;
                if (!providerJobId) {
                    throw new Error(`${hwModel} did not return a job ID.`);
                }
                return { provider: 'tein', providerJobId: String(providerJobId) };
            };

            const submitToHiggsfieldMuse = async ({ referenceImages, compiledPrompt }) => {
                const hfKey = (process.env.HF_CREDENTIALS || process.env.HF_KEY || '').trim();
                if (!hfKey) {
                    throw new Error('Meta Muse 2.0 is not configured on this server (missing HF_CREDENTIALS / HF_KEY).');
                }
                const httpsImages = referenceImages
                    .filter((u) => /^https:\/\//i.test(String(u || '')))
                    .slice(0, 20);
                const hasRefs = httpsImages.length > 0;
                const endpoint = hasRefs
                    ? 'https://api.higgsfield.ai/meta/muse-video-2.0/reference-to-video'
                    : 'https://api.higgsfield.ai/meta/muse-video-2.0/text-to-video';
                const hfRatio = ['16:9', '9:16', '4:3', '3:4', '1:1', '21:9'].includes(resolvedAspect)
                    ? resolvedAspect
                    : '9:16';
                const hfBody = hasRefs
                    ? {
                          prompt: String(compiledPrompt || '').slice(0, 32000),
                          duration: Math.min(30, Math.max(4, durationSec)),
                          resolution: '720p',
                          aspect_ratio: hfRatio,
                          video_urls: [],
                          image_urls: httpsImages,
                      }
                    : {
                          prompt: String(compiledPrompt || '').slice(0, 32000),
                          duration: Math.min(30, Math.max(4, durationSec)),
                          resolution: '720p',
                          aspect_ratio: hfRatio,
                      };
                const hfRes = await fetch(endpoint, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Key ${hfKey}`,
                    },
                    body: JSON.stringify(hfBody),
                    signal: AbortSignal.timeout(45000),
                });
                const hfJson = await hfRes.json().catch(() => null);
                if (!hfRes.ok || !hfJson?.request_id) {
                    throw new Error(
                        hfJson?.detail || hfJson?.error?.message || hfJson?.error || `Higgsfield Muse 2.0 HTTP ${hfRes.status}`
                    );
                }
                return {
                    provider: 'higgsfield_muse',
                    providerJobId: String(hfJson.request_id),
                    statusUrl: hfJson.status_url || `https://api.higgsfield.ai/requests/${encodeURIComponent(hfJson.request_id)}/status`,
                };
            };

            const submitVideoJob = async ({ referenceImages, compiledPrompt }) => {
                if (engine === 'muse_video_2') {
                    return submitToHiggsfieldMuse({ referenceImages, compiledPrompt });
                }
                if (engine === 'vivix_film') {
                    const vivixKey = process.env.VIVIX_API_KEY?.trim();
                    if (!vivixKey) {
                        if (process.env.TEIN_API_KEY?.trim()) {
                            console.warn('[TEMPLATE-R2V] Missing VIVIX_API_KEY -> falling back to HappyWan Standard');
                            return submitToTein({ referenceImages, compiledPrompt, hwModel: 'happywan-standard' });
                        }
                        throw new Error('MAYA (Vivix) is not configured on this server (missing VIVIX_API_KEY).');
                    }
                    try {
                        const vivix = createVivixVideoService({ apiKey: vivixKey });
                        // Reference-to-Video WITHOUT any reference video (videos: [])
                        const shot = await vivix.prepareShot({
                            prompt: compiledPrompt,
                            duration: durationSec,
                            aspectRatio: resolvedAspect,
                            referenceImages,
                            videos: [],
                            resolution: providerResolution,
                        });
                        const providerJobId = await vivix.submitShot(shot, VIVIX_AUTO_MODEL_ID);
                        return { provider: 'vivix', providerJobId };
                    } catch (vivixErr) {
                        const msg = String(vivixErr?.message || '').toLowerCase();
                        const canFallbackToTein =
                            Boolean(process.env.TEIN_API_KEY?.trim()) &&
                            (vivixErr?.status === 503 ||
                                vivixErr?.status === 429 ||
                                msg.includes('balance') ||
                                msg.includes('capacity') ||
                                msg.includes('unavailable'));
                        if (canFallbackToTein) {
                            console.warn(`[TEMPLATE-R2V] MAYA unavailable (${vivixErr.message}) -> falling back to HappyWan Standard`);
                            return submitToTein({ referenceImages, compiledPrompt, hwModel: 'happywan-standard' });
                        }
                        throw vivixErr;
                    }
                }

                const hwModel = engine === 'happywan_prime' ? 'happywan-prime' : 'happywan-standard';
                return submitToTein({ referenceImages, compiledPrompt, hwModel });
            };

            const resolvedMusicSourceUrl = String(
                requestedMusicSourceUrl || manifest?.audioUrl || manifest?.audioFile || ''
            ).trim();

            const jobRecord = {
                jobId,
                templateId: templateId || null,
                templateKey: templateKey || manifest?.id || null,
                musicSourceUrl: resolvedMusicSourceUrl || null,
                musicMuxed: false,
                provider:
                    engine === 'muse_video_2'
                        ? 'higgsfield_muse'
                        : engine === 'omni_flash_1_2'
                        ? 'omni'
                        : engine === 'vivix_film'
                        ? 'vivix'
                        : 'tein',
                providerJobId: null,
                statusUrl: null,
                userId,
                isAdmin,
                chargedShorts,
                consumedPaidPass,
                isFreeTrial,
                refunded: false,
                engine,
                engineLabel,
                resolution,
                providerResolution,
                durationSec,
                compiledPrompt: '',
                status: 'queued',
                stage: useCharacterSheet && !skipSheetGeneration ? 'generating_sheet' : 'generating_video',
                stageLabel: 'In queue...',
                characterSheetUrl: skipSheetGeneration ? publicImageUrl : null,
                videoUrl: null,
                createdAt: Date.now(),
            };
            await r2vTemplateQueue.saveJob(jobRecord);

            const runQueuedJob = async () => {
                try {
                    jobRecord.status = 'processing';
                    jobRecord.stageLabel = useCharacterSheet && !skipSheetGeneration ? 'Preparing your video...' : 'Generating your video...';
                    await r2vTemplateQueue.saveJob(jobRecord);

                    let referenceImages = [publicImageUrl];
                    let compiledPrompt = '';
                    const publicLocationUrl = useCharacterSheet
                        ? await resolvePublicTemplateLocationUrl(manifest).catch(() => null)
                        : null;

                    if (useCharacterSheet && !skipSheetGeneration) {
                        const sheetResult = await generateCharacterSheet({
                            portraitSource: rawImage.startsWith('data:image/') ? rawImage : publicImageUrl,
                            manifest,
                            customSheetPrompt: sheetPrompt,
                            customWardrobe: wardrobe,
                            aspectRatio: '3:4',
                            deps,
                        });

                        let publicSheetUrl = sheetResult.dataUrl;
                        if (typeof uploadImageToSupabase === 'function') {
                            publicSheetUrl = await uploadImageToSupabase(sheetResult.dataUrl, userId || 'r2v-sheet');
                        } else if (storageService && typeof storageService.uploadImage === 'function') {
                            publicSheetUrl = await storageService.uploadImage(sheetResult.dataUrl, userId || 'r2v-sheet');
                        }

                        jobRecord.characterSheetUrl = publicSheetUrl;
                        jobRecord.stage = 'generating_video';
                        jobRecord.stageLabel = 'Generating your video...';
                        compiledPrompt = compileCharacterSheetVideoPrompt({
                            manifest,
                            basePrompt: prompt,
                            customWardrobe: wardrobe,
                            singleSheetReference: false,
                            hasLocationReference: Boolean(publicLocationUrl),
                        });
                        referenceImages = publicLocationUrl
                            ? [publicImageUrl, publicSheetUrl, publicLocationUrl]
                            : [publicImageUrl, publicSheetUrl];
                        await r2vTemplateQueue.saveJob(jobRecord);
                    } else if (useCharacterSheet && skipSheetGeneration) {
                        // User already uploaded / picked a Character Sheet from Project Box — skip 4-panel regeneration!
                        console.log(`[TEMPLATE-R2V-QUEUE] ${jobId} inputMode=sheet -> skipping 4-view character sheet generation, using provided sheet + location plate directly.`);
                        jobRecord.stage = 'generating_video';
                        jobRecord.stageLabel = 'Generating your video...';
                        compiledPrompt = compileCharacterSheetVideoPrompt({
                            manifest,
                            basePrompt: prompt,
                            customWardrobe: wardrobe,
                            singleSheetReference: true,
                            hasLocationReference: Boolean(publicLocationUrl),
                        });
                        referenceImages = publicLocationUrl
                            ? [publicImageUrl, publicLocationUrl]
                            : [publicImageUrl];
                        await r2vTemplateQueue.saveJob(jobRecord);
                    } else {
                        compiledPrompt = compileR2VVariablePrompt({
                            basePrompt: prompt,
                            slotType,
                            faceLock: faceLock !== false,
                        });
                    }

                    jobRecord.compiledPrompt = compiledPrompt;
                    await r2vTemplateQueue.saveJob(jobRecord);

                    // Omni Flash 1.2 path (handles both 360p Free Trial & 720p HD)
                    if (engine === 'omni_flash_1_2' && typeof deps.generateMcpOmni === 'function') {
                        try {
                            console.log(`[TEMPLATE-R2V-QUEUE] ${jobId} running Omni Flash 1.2 (${durationSec}s ${providerResolution}, ${referenceImages.length} ref images, free=${isFreeTrial})`);
                            const omniAspect = resolvedAspect === '16:9' ? '16:9' : '9:16';
                            const omniUrl = await deps.generateMcpOmni(userId, {
                                jobId,
                                prompt: compiledPrompt,
                                duration: durationSec,
                                resolution: providerResolution,
                                aspectRatio: omniAspect,
                                referenceImages,
                                generateAudio: true,
                            });
                            if (!omniUrl) {
                                throw new Error('Omni Flash 1.2 returned no video URL.');
                            }
                            jobRecord.provider = 'omni';
                            await finalizeR2VVideoWithMusic(jobRecord, omniUrl);
                            console.log(`[TEMPLATE-R2V-QUEUE] ✅ ${jobId} completed via Omni Flash 1.2 (${providerResolution}, muxed=${jobRecord.musicMuxed}) -> ${jobRecord.videoUrl}`);
                            return;
                        } catch (omniErr) {
                            console.warn(`[TEMPLATE-R2V-QUEUE] Omni Flash 1.2 failed (${omniErr?.message || omniErr}); attempting fallback...`);
                            if (isFreeTrial || (!process.env.TEIN_API_KEY?.trim() && !process.env.VIVIX_API_KEY?.trim())) {
                                throw omniErr;
                            }
                        }
                    }

                    const { provider, providerJobId, statusUrl } = await submitVideoJob({
                        referenceImages,
                        compiledPrompt,
                    });
                    jobRecord.provider = provider;
                    jobRecord.providerJobId = providerJobId;
                    if (statusUrl) jobRecord.statusUrl = statusUrl;
                    await r2vTemplateQueue.saveJob(jobRecord);
                    console.log(`[TEMPLATE-R2V-QUEUE] ${jobId} submitted ${provider} job ${providerJobId}`);
                } catch (bgErr) {
                    console.error(`[TEMPLATE-R2V-QUEUE] ${jobId} failed:`, bgErr?.message || bgErr);
                    jobRecord.status = 'failed';
                    jobRecord.stage = 'failed';
                    jobRecord.error = sanitizeServerError(bgErr?.message || bgErr);
                    if (!jobRecord.refunded) {
                        jobRecord.refunded = true;
                        if (jobRecord.chargedShorts > 0 && jobRecord.userId) {
                            await refundRemixCharge(jobRecord.userId, jobRecord.chargedShorts, `Refund failed Template R2V: ${bgErr?.message || 'error'}`);
                        }
                        if (jobRecord.consumedPaidPass && jobRecord.userId) {
                            await r2vTemplateQueue.grantPaidPass(jobRecord.userId, jobRecord.consumedPaidPass.tier, jobRecord.consumedPaidPass.txId);
                        }
                        if (jobRecord.isFreeTrial && jobRecord.userId) {
                            await r2vTemplateQueue.releaseFree360pTrial(jobRecord.userId, { isAdmin: jobRecord.isAdmin });
                        }
                    }
                    await r2vTemplateQueue.saveJob(jobRecord);
                }
            };

            // Priority queueing: Best/HappyWan Prime (1) > 720p Paid (2) > Free 320p Trial (5)
            const queuePriority = isFreeTrial ? 5 : resolution === 'best' ? 1 : 2;
            const queueInfo = await r2vTemplateQueue.enqueue(jobId, runQueuedJob, {
                priority: queuePriority,
            });

            console.log(`[TEMPLATE-R2V-QUEUE] Enqueued ${jobId} (${queueInfo.mode}, pos=${queueInfo.queuePosition}, ${engineLabel}, ${durationSec}s ${resolution}, ${chargedShorts} Shorts, free=${isFreeTrial})`);
            return res.json({
                success: true,
                jobId,
                status: queueInfo.queuePosition > 0 ? 'queued' : 'processing',
                queuePosition: queueInfo.queuePosition,
                queueMode: queueInfo.mode,
                stage: jobRecord.stage,
                stageLabel: queueInfo.queuePosition > 0 ? `In queue (#${queueInfo.queuePosition})...` : jobRecord.stageLabel,
                characterSheetUrl: null,
                engine,
                engineLabel,
                durationSec,
                resolution,
                isFreeTrial,
                chargedShorts,
            });
        } catch (err) {
            console.error('[TEMPLATE-R2V] Submit failed:', err.message);
            if (chargedShorts > 0 && userId) {
                await refundRemixCharge(userId, chargedShorts, `Refund failed Template R2V: ${err.message}`);
            }
            if (consumedPaidPass && userId) {
                await r2vTemplateQueue.grantPaidPass(userId, consumedPaidPass.tier, consumedPaidPass.txId);
            }
            if (claimedFreeTrial && userId) {
                await r2vTemplateQueue.releaseFree360pTrial(userId, { isAdmin });
            }
            return res.status(err.status || 500).json({ error: sanitizeServerError(err.message) });
        }
    });

    router.get('/templates/recreate-r2v/:jobId', authenticate, async (req, res) => {
        try {
            const job = await r2vTemplateQueue.getJob(req.params.jobId);
            if (!job) {
                return res.status(404).json({ error: 'Recreate job not found or expired.' });
            }
            if (job.userId && req.utilityUser?.id && job.userId !== req.utilityUser.id) {
                return res.status(403).json({ error: 'Not authorized to view this job.' });
            }
            const queuePosition = job.status === 'queued' ? await r2vTemplateQueue.getQueuePosition(job.jobId) : 0;
            if (job.status === 'completed' || job.status === 'failed' || !job.providerJobId) {
                return res.json({
                    jobId: job.jobId,
                    status: job.status,
                    queuePosition,
                    stage: job.stage || null,
                    stageLabel: queuePosition > 0 ? `In queue (#${queuePosition})...` : (job.stageLabel || null),
                    characterSheetUrl: job.characterSheetUrl || null,
                    videoUrl: job.videoUrl,
                    error: job.error || null,
                    engine: job.engine,
                    engineLabel: job.engineLabel,
                    resolution: job.resolution,
                    isFreeTrial: Boolean(job.isFreeTrial),
                    compiledPrompt: job.compiledPrompt,
                });
            }

            if (job.provider === 'higgsfield_muse') {
                const hfKey = (process.env.HF_CREDENTIALS || process.env.HF_KEY || '').trim();
                const pollUrl = job.statusUrl || `https://api.higgsfield.ai/requests/${encodeURIComponent(job.providerJobId)}/status`;
                const hfRes = await fetch(pollUrl, {
                    headers: { Authorization: `Key ${hfKey}` },
                    signal: AbortSignal.timeout(25000),
                });
                const statusData = await hfRes.json().catch(() => null);
                const state = String(statusData?.status || '').toLowerCase();
                const rawUrl = statusData?.video?.url || statusData?.url || null;
                if (state === 'completed' && rawUrl) {
                    await finalizeR2VVideoWithMusic(job, rawUrl);
                } else if (['failed', 'nsfw', 'canceled', 'cancelled'].includes(state)) {
                    job.status = 'failed';
                    job.stage = 'failed';
                    job.error = statusData?.error || `Meta Muse 2.0 generation ${state}.`;
                    if (!job.refunded) {
                        job.refunded = true;
                        if (job.chargedShorts > 0) {
                            await refundRemixCharge(job.userId, job.chargedShorts, `Refund failed Meta Muse 2.0 Template R2V (${state})`);
                        }
                        if (job.consumedPaidPass && job.userId) {
                            await r2vTemplateQueue.grantPaidPass(job.userId, job.consumedPaidPass.tier, job.consumedPaidPass.txId);
                        }
                        if (job.isFreeTrial && job.userId) {
                            await r2vTemplateQueue.releaseFree360pTrial(job.userId, { isAdmin: job.isAdmin });
                        }
                    }
                    await r2vTemplateQueue.saveJob(job);
                }
            } else if (job.provider === 'vivix') {
                const vivixKey = process.env.VIVIX_API_KEY?.trim();
                const vivix = createVivixVideoService({ apiKey: vivixKey });
                const data = await vivix.checkShot(job.providerJobId);
                const state = String(data?.status || data?.state || '').toLowerCase();
                const rawUrl = data?.video_url || data?.output?.video_url || data?.result?.video_url || data?.url || null;
                if (rawUrl && ['completed', 'succeeded', 'success', 'done'].includes(state || 'completed')) {
                    await finalizeR2VVideoWithMusic(job, vivixCdnUrl(rawUrl));
                } else if (['failed', 'error', 'cancelled', 'canceled'].includes(state)) {
                    job.status = 'failed';
                    job.stage = 'failed';
                    job.error = data?.error || data?.message || 'MAYA generation failed.';
                    if (!job.refunded) {
                        job.refunded = true;
                        if (job.chargedShorts > 0) {
                            await refundRemixCharge(job.userId, job.chargedShorts, 'Refund failed MAYA Template R2V');
                        }
                        if (job.isFreeTrial && job.userId) {
                            await r2vTemplateQueue.releaseFree360pTrial(job.userId, { isAdmin: job.isAdmin });
                        }
                    }
                    await r2vTemplateQueue.saveJob(job);
                }
            } else {
                const teinKey = process.env.TEIN_API_KEY?.trim();
                const teinRes = await fetch(`https://api.tein.ai/v1/jobs/${encodeURIComponent(job.providerJobId)}`, {
                    headers: { Authorization: `Bearer ${teinKey}` },
                    signal: AbortSignal.timeout(25000),
                });
                const statusData = await teinRes.json().catch(() => null);
                const state = String(statusData?.status || statusData?.state || statusData?.data?.status || '').toLowerCase();
                const rawUrl =
                    (Array.isArray(statusData?.data) && (statusData.data[0]?.url || statusData.data[0]?.video_url || (typeof statusData.data[0] === 'string' ? statusData.data[0] : null))) ||
                    statusData?.data?.url ||
                    statusData?.data?.video_url ||
                    statusData?.output?.url ||
                    statusData?.output?.video_url ||
                    statusData?.result?.url ||
                    statusData?.result?.video_url ||
                    statusData?.videoUrl ||
                    statusData?.video_url ||
                    statusData?.url ||
                    null;
                if (rawUrl) {
                    await finalizeR2VVideoWithMusic(job, rawUrl);
                } else if (['failed', 'error', 'cancelled', 'canceled'].includes(state)) {
                    job.status = 'failed';
                    job.stage = 'failed';
                    job.error = statusData?.error?.message || statusData?.error || statusData?.message || `${job.engineLabel} generation failed.`;
                    if (!job.refunded) {
                        job.refunded = true;
                        if (job.chargedShorts > 0) {
                            await refundRemixCharge(job.userId, job.chargedShorts, `Refund failed ${job.engineLabel} Template R2V`);
                        }
                        if (job.isFreeTrial && job.userId) {
                            await r2vTemplateQueue.releaseFree360pTrial(job.userId, { isAdmin: job.isAdmin });
                        }
                    }
                    await r2vTemplateQueue.saveJob(job);
                }
            }

            return res.json({
                jobId: job.jobId,
                status: job.status,
                queuePosition: 0,
                stage: job.stage || null,
                stageLabel: job.stageLabel || null,
                characterSheetUrl: job.characterSheetUrl || null,
                videoUrl: job.videoUrl,
                error: job.error || null,
                engine: job.engine,
                engineLabel: job.engineLabel,
                resolution: job.resolution,
                isFreeTrial: Boolean(job.isFreeTrial),
                compiledPrompt: job.compiledPrompt,
            });
        } catch (err) {
            return res.status(500).json({ error: err.message || 'Failed to poll recreate job.' });
        }
    });

    return router;
}

