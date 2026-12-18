import express from 'express';
import { NANO3_SHORTS } from '../../src/config/nano3Pricing.js';
import { NANO_3, NANO3_SAFETY_SETTINGS, isNanoBanana3Model, nano3Endpoint, nano3Config, nano3MaskParts, nano3Resolution } from '../services/nanoBanana3.js';
import fs from 'fs';
import path from 'path';

import { createUtilityAuth } from '../utils/utilityAuth.js';
import { imageGenerationQueue as defaultImageGenerationQueue } from '../lib/imageGenerationQueue.js';
import { isFreePlanAllowedImageModel, isGpt26ImageModel, resolveUserPlanRankFromDb } from '../lib/planTiers.js';

export default function createRouter(deps) {
    const router = express.Router();
    const utilityAuth = createUtilityAuth(deps.requireAuth);
    const activeImageQueue = deps.imageGenerationQueue || defaultImageGenerationQueue;
    const {
        consumeCredits,
        claimOrCreateSpend,
        refundCredits,
        handleGoogle,
        handleOpenAI,
        openaiChat,
        geminiService,
        requireAuth,
        resolveGoogleApiKey,
        getVertexToken,
        VERTEX_PROJECT_ID,
        VERTEX_LOCATION,
        storageService,
        uploadImageToSupabase,
        fetchAllowedProxyResource,
    } = deps;

    const issueRefund = async (uid, amount, reason) => {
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
        } catch (err) {
            console.warn('[ImageRoutes] Refund failed:', err.message);
        }
        return false;
    };

    router.get('/test-key-image', utilityAuth, async (req, res) => {
        try {
            if (process.env.NODE_ENV === 'production') {
                return res.status(404).json({ error: 'Endpoint not found' });
            }
            const apiKey = resolveGoogleApiKey(req) || process.env.ADMIN_GOOGLE_API_KEY || process.env.GOOGLE_API_KEY || process.env.VITE_GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
            
            // Test 1: Generate small text to see if API key is active
            const testTextUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
            const textResp = await fetch(testTextUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: "Hello, say 'Key Active!'" }] }]
                })
            });
            const textData = await textResp.json();
            if (!textResp.ok) {
                return res.status(textResp.status).json({ success: false, phase: 'Text test failed', error: textData.error });
            }

            // Test 2: Try generating an image to verify image generation capabilities
            const testImgUrl = `https://generativelanguage.googleapis.com/v1beta/models/${NANO_3}:generateContent?key=${apiKey}`;
            const imgResp = await fetch(testImgUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ role: 'user', parts: [{ text: "A tiny red apple on a clean white table, close-up." }] }],
                    generationConfig: { responseModalities: ["IMAGE"] }
                })
            });
            const imgData = await imgResp.json();
            if (!imgResp.ok) {
                return res.status(imgResp.status).json({ success: false, phase: 'Image test failed', error: imgData.error });
            }

            const b64 = imgData.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
            if (b64) {
                return res.json({ success: true, text: textData.candidates?.[0]?.content?.parts?.[0]?.text, imageLength: b64.length });
            } else {
                return res.json({ success: false, phase: 'Image generated but no base64 bytes found', data: imgData });
            }
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // Generate Image (Multi-Model Support)
    router.post('/generate-image', async (req, res) => {
        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch (authErr) {
                return res.status(401).json({ error: 'Authentication required to generate images.' });
                
            }

            const { model } = req.body;
            if (!user?.id) {
                return res.status(401).json({ error: 'Authentication required to generate images.' });
            }
            const targetUserId = user.id;
            // handleGoogle / handleOpenAI use this ID for per-user R2 storage (users/<userId>/...)
            // and the assets table. Always take it from the authenticated session, never the request body.
            req.body.userId = targetUserId;

            // Deduct credits based on the model (1 Coin = ₹2)
            let requiredCredits = 0.5; // Default (Nano Banana 2)
            const modelLower = (model || '').toLowerCase();
            const q = (req.body.quality || 'medium').toLowerCase();
            const referenceImages = Array.isArray(req.body.referenceImages) ? req.body.referenceImages : [];
            const bodyModel = String(model || '').toLowerCase();
            const isSunburstOrFlare = bodyModel.includes('sunburst') || bodyModel.includes('flare');
            const suppliedImageCount = new Set([
                req.body.image,
                req.body.secondImage,
                ...referenceImages,
            ].filter(Boolean)).size;
            // The first subject/template image is included in the base model price.
            // Each additional distinct user-provided image adds 0.25 Coins (up to 9 total).
            const extraReferenceImageCredits = isSunburstOrFlare
                ? Math.max(0, Math.min(9, suppliedImageCount) - 1) * 0.25
                : 0;

            if (modelLower.includes('sunburst') || modelLower === 'gpt-image-2.5-sunburst' || modelLower === 'gpt-image-2.6-sunburst') {
                if (q === 'low') requiredCredits = 1;
                else if (q === 'xhigh' || q === 'extra' || q === 'max') requiredCredits = 1.75;
                else if (q === 'high') requiredCredits = 1.5;
                else requiredCredits = 1.25; // medium / auto
            } else if (modelLower.includes('flare') || modelLower === 'gpt-image-2.5-flare' || modelLower === 'gpt-image-2.6-flare') {
                if (q === 'low') requiredCredits = 0.5;
                else if (q === 'xhigh' || q === 'extra' || q === 'max') requiredCredits = 1.25;
                else if (q === 'high') requiredCredits = 1;
                else requiredCredits = 0.75; // medium / auto
            } else if (modelLower === 'gpt-image-2' || modelLower === 'gpt-image-pro') {
                if (q === 'low') requiredCredits = 0.5;
                else if (q === 'high' || q === 'xhigh') requiredCredits = 1.5;
                else requiredCredits = 1; // medium / auto
            } else if (modelLower.includes('gpt') || modelLower.includes('openai') || modelLower.includes('dall')) {
                requiredCredits = 1.5;
            } else if (modelLower.includes('pro')) {
                requiredCredits = 1.5;
            } else if (modelLower === 'nano-banana-2-lite' || modelLower === 'nb2-lite' || modelLower === 'gemini-3.1-flash-lite' || modelLower === 'gemini-3.1-flash-lite-image') {
                requiredCredits = 0.25;
            } else if (modelLower === NANO_3 || modelLower === 'nano-banana-3' || modelLower === 'nb3' || modelLower === 'banana3') {
                requiredCredits = NANO3_SHORTS[nano3Resolution(req.body)];
            } else if (modelLower === 'nano-banana-2' || modelLower === 'nano-banana-2.1' || modelLower === 'nb2') {
                const nbSize = String(req.body.imageSize || req.body.resolution || '').toUpperCase();
                if (q === 'high' || q === 'xhigh' || q === 'max' || nbSize.includes('4K')) requiredCredits = 1.25;
                else if (q === 'medium' || nbSize.includes('2K')) requiredCredits = 0.75;
                else requiredCredits = 0.5; // low / 1K default
            } else if (modelLower === 'nano-banana-2-open' || modelLower === 'nb2-open' || modelLower === 'gemini-3.1-flash-image') {
                requiredCredits = 0.5; // Legacy alias -> NB3
            } else if (modelLower === 'nano-banana' || modelLower === 'banana') {
                requiredCredits = 0.5;
            }

            requiredCredits += extraReferenceImageCredits;

            // Lightbox Upscale (NB2 2.1 at native 2K / 4K): flat 1 / 2.5 Coins, never below the base model price
            if (req.body.upscale === true) {
                const upscaleSize = String(req.body.imageSize || req.body.resolution || req.body.quality || '').toUpperCase();
                requiredCredits = Math.max(requiredCredits, upscaleSize.includes('4K') ? 2.5 : 1);
            }

            const client = deps.supabaseAdmin || deps.supabase;
            let profile = null;
            if (client && targetUserId) {
                const { data } = await client
                    .from('profiles')
                    .select('*')
                    .eq('id', targetUserId)
                    .maybeSingle();
                profile = data;
            }

            const isLiteModel = modelLower === 'nano-banana-2-lite' || modelLower === 'nb2-lite' || modelLower === 'gemini-3.1-flash-lite' || modelLower === 'gemini-3.1-flash-lite-image';
            const hasActiveUnlimitedLite = Boolean(isLiteModel && profile?.unlimited_lite_until && new Date(profile.unlimited_lite_until) > new Date());
            if (hasActiveUnlimitedLite) {
                requiredCredits = 0;
            }

            const planRank = await resolveUserPlanRankFromDb({
                supabaseClient: client,
                userId: targetUserId,
                userEmail: user?.email,
                profile,
            });
            const isFreeTier = planRank < 1;
            const isGptModel = modelLower.includes('gpt') || modelLower.includes('sunburst') || modelLower.includes('flare') || modelLower.includes('dall') || modelLower.includes('openai');
            const isGpt26Model = isGpt26ImageModel(model);

            if (isFreeTier && !isFreePlanAllowedImageModel(model)) {
                const brandVoice = profile?.brand_voice || {};
                const gptUsed = Number(brandVoice.free_gpt_images_used || 0);
                if (isGpt26Model && gptUsed < 1) {
                    // Allow 1 free GPT Image 2.6 trial generation for promotion
                    console.log(`[Generate Image] 🎁 Granting 1 free GPT 2.6 trial to free user ${targetUserId}`);
                } else if (isGpt26Model) {
                    return res.status(403).json({
                        error: "You have used your 1 free GPT Image 2.6 trial. Switch to Nano Banana 3 / Lite or upgrade to any paid plan for full GPT Image 2.6 access."
                    });
                } else {
                    return res.status(403).json({
                        error: "Seedream and Pro models require a paid plan. On the Free plan, you can use Nano Banana 3, Nano Banana Lite, or 1 free GPT Image 2.6 trial."
                    });
                }
            }

            if (isFreeTier && !hasActiveUnlimitedLite) {
                const brandVoice = profile?.brand_voice || {};
                const freeImgCredits = typeof brandVoice.free_image_credits === 'number'
                    ? brandVoice.free_image_credits
                    : Math.min(10, Math.max(0, (profile?.shorts_balance || 0) - 50));
                
                if (freeImgCredits < requiredCredits) {
                    return res.status(402).json({
                        error: "Free image credits exhausted (10⚡ limit reached). Your remaining 50⚡ credits are reserved for 1 full Video generation! Please top up Shorts to unlock unlimited images."
                    });
                }
            }

            let creditsCharged = 0;
            const creditReason = req.body.creditReason || 'cinematic_image_generation';
            if (targetUserId && requiredCredits > 0) {
                console.log(`[Generate Image] Consuming/Claiming ${requiredCredits} credits for user: ${targetUserId} using model: ${model} (reason: ${creditReason})`);
                await claimOrCreateSpend(targetUserId, requiredCredits, creditReason);
                creditsCharged = requiredCredits;
            }

            let gptIncremented = false;
            if (isGptModel && isFreeTier && client && targetUserId) {
                try {
                    const latestBv = profile?.brand_voice || {};
                    const newGptCount = (latestBv.free_gpt_images_used || 0) + 1;
                    await client.from('profiles').update({
                        brand_voice: { ...latestBv, free_gpt_images_used: newGptCount }
                    }).eq('id', targetUserId);
                    gptIncremented = true;
                    console.log(`[Generate Image] ✅ Free tier user ${targetUserId} used GPT image (${newGptCount}/2).`);
                } catch (gptCountErr) {
                    console.warn('[Generate Image] Failed to increment free_gpt_images_used:', gptCountErr.message);
                }
            }

            // Capture non-2xx responses from handleOpenAI/handleGoogle so deducted credits are auto-refunded on generation failure
            let capturedStatus = 200;
            const origStatus = res.status.bind(res);
            const origJson = res.json.bind(res);
            let refundedOnce = false;
            let settled = false;
            const routeController = new AbortController();
            req._generationSignal = routeController.signal;

            const ensureRefundOnFailure = async () => {
                if (refundedOnce || creditsCharged <= 0 || !targetUserId) return;
                refundedOnce = true;
                await issueRefund(targetUserId, creditsCharged, `${creditReason}_refund`);
                if (gptIncremented && client) {
                    try {
                        const { data: curProf } = await client.from('profiles').select('brand_voice').eq('id', targetUserId).maybeSingle();
                        if (curProf?.brand_voice) {
                            const curUsed = curProf.brand_voice.free_gpt_images_used || 0;
                            await client.from('profiles').update({
                                brand_voice: { ...curProf.brand_voice, free_gpt_images_used: Math.max(0, curUsed - 1) }
                            }).eq('id', targetUserId);
                        }
                    } catch (_) {}
                }
            };

            const hardTimeoutMs = 150000;
            let timedOut = false;
            const timeoutHandle = setTimeout(() => {
                timedOut = true;
                routeController.abort(new Error('Image generation timed out after 150s'));
            }, hardTimeoutMs);

            const onClientClose = () => {
                if (!settled && !res.writableFinished) {
                    console.warn(`[Generate Image] Client disconnected/cancelled before completion for user ${targetUserId}`);
                    routeController.abort(new Error('Client cancelled image generation'));
                    ensureRefundOnFailure().catch(() => {});
                }
            };
            res.on('close', onClientClose);

            const guardedRes = new Proxy(res, {
                get(target, prop) {
                    if (prop === 'status') {
                        return (code) => {
                            capturedStatus = code;
                            origStatus(code);
                            return guardedRes;
                        };
                    }
                    if (prop === 'json') {
                        return async (body) => {
                            settled = true;
                            const isFailure = capturedStatus >= 400 || (!body?.url && !body?.imageUrl && !body?.jobId && body?.error);
                            if (isFailure) {
                                await ensureRefundOnFailure();
                            }
                            if (res.headersSent || res.writableEnded) return res;
                            return origJson(body);
                        };
                    }
                    const val = target[prop];
                    return typeof val === 'function' ? val.bind(target) : val;
                }
            });

            try {
                return await activeImageQueue.run(
                    async () => {
                        if (modelLower.includes('gpt') || modelLower.includes('sunburst') || modelLower.includes('flare') || modelLower.includes('dall') || modelLower.includes('openai')) {
                            return await handleOpenAI(req, guardedRes);
                        }
                        return await handleGoogle(req, guardedRes);
                    },
                    {
                        userId: targetUserId,
                        label: `generate-image:${modelLower || 'default'}`,
                        signal: routeController.signal,
                    }
                );
            } catch (handlerErr) {
                await ensureRefundOnFailure();
                if (handlerErr?.retryAfter && !res.headersSent) {
                    res.setHeader('Retry-After', String(handlerErr.retryAfter));
                }
                if (timedOut && !res.headersSent) {
                    settled = true;
                    return res.status(504).json({
                        error: 'Image generation timed out. Your Shorts credits were refunded automatically — please retry or switch models.',
                        code: 'generation_timeout'
                    });
                }
                throw handlerErr;
            } finally {
                clearTimeout(timeoutHandle);
                res.off('close', onClientClose);
            }
        } catch (err) {
            console.error('[Generate Image Error]:', err.message);
            if (!res.headersSent) {
                res.status(err.status || 500).json({ error: err.message });
            }
        }
    });



    // Edit Image (Inpainting/Outpainting)
    router.post('/edit-image', async (req, res) => {
        let targetUserId = null;
        let editCreditsCharged = 0;
        let editRefundedOnce = false;
        let editSettled = false;
        const editController = new AbortController();
        let editTimedOut = false;
        const editTimeoutHandle = setTimeout(() => {
            editTimedOut = true;
            editController.abort(new Error('Image edit timed out after 150s'));
        }, 150000);

        const ensureEditRefund = async () => {
            if (editRefundedOnce || editCreditsCharged <= 0 || !targetUserId) return;
            editRefundedOnce = true;
            const amount = editCreditsCharged;
            editCreditsCharged = 0;
            await issueRefund(targetUserId, amount, 'image_inpaint_refund');
        };

        const onEditClientClose = () => {
            if (!editSettled && !res.writableFinished) {
                console.warn(`[Inpaint] Client disconnected/cancelled before completion for user ${targetUserId}`);
                editController.abort(new Error('Client cancelled image edit'));
                ensureEditRefund().catch(() => {});
            }
        };
        res.on('close', onEditClientClose);

        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch (authErr) {
                return res.status(401).json({ error: 'Authentication required to edit images.' });
                
            }

            const { imageBase64, maskBase64, openaiMaskBase64, prompt, referenceImage, userId, model = 'gemini' } = req.body;
            if (!imageBase64 || !maskBase64) {
                return res.status(400).json({ error: 'Base image and mask image are required.' });
            }

            if (!user?.id) {
                return res.status(401).json({ error: 'Authentication required to edit images.' });
            }
            targetUserId = user.id;
            const { default: fetch } = await import('node-fetch');

            // 1. Deduct credits: aligned 100% with NANO3_SHORTS (1K=0.75, 2K=1, 3K=1.5, 4K=1.25) and GPT 2.6 rates (1 Coin = ₹2)
            let requiredCredits = NANO3_SHORTS['2K'];
            const mLower = (model || '').toLowerCase();
            if (mLower === NANO_3 || isNanoBanana3Model(mLower) || mLower === 'gemini') {
                const resKey = req.body.imageSize || req.body.resolution
                    ? nano3Resolution(req.body)
                    : '2K';
                requiredCredits = NANO3_SHORTS[resKey] || NANO3_SHORTS['2K'];
            } else if (mLower.includes('sunburst') || mLower === 'gpt-image-2.5-sunburst') {
                requiredCredits = 1.75;
            } else if (mLower.includes('flare') || mLower === 'gpt-image-2.5-flare') {
                requiredCredits = 1.25;
            } else if (mLower === 'gpt' || mLower === 'gpt-image-2') {
                requiredCredits = 1.5;
            } else if (mLower === 'gemini-3-pro-image-preview' || mLower === 'nano-banana-pro' || mLower === 'pro') {
                requiredCredits = 2.5;
            } else if (mLower === 'nano-banana-2-lite' || mLower === 'nb2-lite' || mLower === 'gemini-3.1-flash-lite' || mLower === 'gemini-3.1-flash-lite-image') {
                requiredCredits = 0.25;
            }

            const suppliedImageCount = new Set([
                req.body.image,
                req.body.secondImage,
                ...(Array.isArray(req.body.referenceImages) ? req.body.referenceImages : []),
            ].filter(Boolean)).size;
            const isSunburstOrFlare = mLower.includes('sunburst') || mLower.includes('flare');
            if (isSunburstOrFlare) {
                requiredCredits += Math.max(0, Math.min(9, suppliedImageCount) - 1) * 0.25;
            }

            // Free-tier plan guard on masked edit / inpaint: Nano Banana 3 & Lite + 1 free GPT 2.6 trial
            const editClient = deps.supabaseAdmin || deps.supabase;
            let editProfile = null;
            if (editClient && targetUserId) {
                try {
                    const { data } = await editClient.from('profiles').select('tier, role, email, brand_voice').eq('id', targetUserId).maybeSingle();
                    editProfile = data;
                } catch (_) {}
            }
            const editPlanRank = await resolveUserPlanRankFromDb({
                supabaseClient: editClient,
                userId: targetUserId,
                userEmail: user?.email,
                profile: editProfile,
            });
            if (editPlanRank < 1 && !isFreePlanAllowedImageModel(model)) {
                const gptUsed = Number(editProfile?.brand_voice?.free_gpt_images_used || 0);
                if (isGpt26ImageModel(model) && gptUsed < 1) {
                    if (editClient && targetUserId) {
                        try {
                            await editClient.from('profiles').update({
                                brand_voice: { ...(editProfile?.brand_voice || {}), free_gpt_images_used: gptUsed + 1 },
                            }).eq('id', targetUserId);
                        } catch (_) {}
                    }
                } else if (isGpt26ImageModel(model)) {
                    return res.status(403).json({
                        error: 'You have used your 1 free GPT Image 2.6 trial. Switch to Nano Banana 3 or upgrade to any paid plan.',
                    });
                } else {
                    return res.status(403).json({
                        error: 'Pro models require a paid plan. On the Free plan, please use Nano Banana 3 or Nano Banana Lite.',
                    });
                }
            }

            if (targetUserId) {
                console.log(`[Inpaint] Consuming ${requiredCredits} credits for user: ${targetUserId} using model: ${model}`);
                await consumeCredits(targetUserId, requiredCredits, 'image_inpaint');
                editCreditsCharged = requiredCredits;
            }

            const toBuffer = async (str) => {
                if (!str) return null;
                const trimmed = String(str).trim();
                if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
                    if (typeof fetchAllowedProxyResource === 'function') {
                        try {
                            const { buffer: safeBuf } = await fetchAllowedProxyResource(trimmed, {
                                maxBytes: 25 * 1024 * 1024,
                            });
                            return safeBuf;
                        } catch (proxyErr) {
                            console.warn('[Inpaint] fetchAllowedProxyResource rejected URL, trying direct fetch:', proxyErr?.message);
                        }
                    }
                    const response = await fetch(trimmed, { signal: editController.signal });
                    if (!response.ok) {
                        const err = new Error(`Failed to fetch remote image from URL (HTTP ${response.status}).`);
                        err.status = 400;
                        throw err;
                    }
                    if (typeof response.buffer === 'function') {
                        return await response.buffer();
                    }
                    const arrayBuf = await response.arrayBuffer();
                    return Buffer.from(arrayBuf);
                }
                if (trimmed.startsWith('data:')) {
                    const commaIdx = trimmed.indexOf(',');
                    return commaIdx >= 0 ? Buffer.from(trimmed.slice(commaIdx + 1), 'base64') : null;
                }
                return Buffer.from(trimmed, 'base64');
            };

            const detectImageMime = (buf) => {
                if (!buf || buf.length < 12) return { mime: 'image/png', ext: 'png' };
                if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
                if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
                    return { mime: 'image/webp', ext: 'webp' };
                }
                return { mime: 'image/png', ext: 'png' };
            };

            const r2Url = await activeImageQueue.run(
                async () => {
                    const imageBuffer = await toBuffer(imageBase64);
                    const maskBuffer = await toBuffer(maskBase64);
                    if (!imageBuffer?.length || !maskBuffer?.length) {
                        const badReq = new Error('Could not decode base image or mask image. Please reload and try again.');
                        badReq.status = 400;
                        throw badReq;
                    }
                    const imgInfo = detectImageMime(imageBuffer);
                    const maskInfo = detectImageMime(maskBuffer);

                    let buffer;

                    const isLiteEdit = mLower === 'nano-banana-2-lite' || mLower === 'nb2-lite' || mLower === 'gemini-3.1-flash-lite' || mLower === 'gemini-3.1-flash-lite-image';
                    const isProEdit = mLower === 'nano-banana-pro' || mLower === 'gemini-3-pro-image-preview' || mLower === 'pro';
                    const nano3 = !isLiteEdit && !isProEdit && (mLower === NANO_3 || isNanoBanana3Model(mLower) || !mLower);
                    if (nano3 || isLiteEdit || isProEdit) {
                        const apiKey = await resolveGoogleApiKey(req, targetUserId, true);
                        let activeModel = nano3 ? NANO_3 : isLiteEdit ? 'gemini-3.1-flash-lite-image' : 'gemini-3-pro-image-preview';

                        const editSizeRaw = String(req.body.imageSize || req.body.resolution || '').toUpperCase();
                        const editSize = ['1K', '2K', '4K'].includes(editSizeRaw) ? editSizeRaw : undefined;
                        const editRatio = req.body.aspectRatio && req.body.aspectRatio !== 'auto' ? req.body.aspectRatio : undefined;

                        const parts = nano3 ? await nano3MaskParts(imageBuffer, maskBuffer) : [
                            {
                                inlineData: {
                                    mimeType: imgInfo.mime,
                                    data: imageBuffer.toString('base64')
                                }
                            },
                            {
                                inlineData: {
                                    mimeType: maskInfo.mime,
                                    data: maskBuffer.toString('base64')
                                }
                            }
                        ];

                        if (referenceImage) {
                            try {
                                console.log('[Inpaint] Downloading style/guidance reference image...');
                                const refBuffer = await toBuffer(referenceImage);
                                if (refBuffer?.length) {
                                    const refInfo = detectImageMime(refBuffer);
                                    parts.push({
                                        inlineData: {
                                            mimeType: refInfo.mime,
                                            data: refBuffer.toString('base64')
                                        }
                                    });
                                    console.log('[Inpaint] Style reference image loaded successfully.');
                                }
                            } catch (refErr) {
                                console.warn('[Inpaint] Warning: Failed to download reference image:', refErr.message);
                            }
                        }

                        parts.push({
                            text: `You are an expert precision image editor. Image 1 is the BASE_IMAGE and Image 2 is the binary MASK (white = area to edit, black = area to keep 100% unchanged). Edit ONLY the white-masked region of the base image following this exact instruction: "${prompt}". If the instruction asks to remove or erase an object/head/part inside the white mask, completely remove it and seamlessly infill with the surrounding clean background texture and lighting. Preserve every pixel outside the white mask (black region) identically — exact framing, aspect ratio, colors, faces, and details.${referenceImage ? ' Use the third provided reference image as a strong visual style, detail, and likeness guide for what to draw inside the edited area.' : ''}`
                        });

                        const safetySettings = [
                            { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
                            { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                            { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                            { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" }
                        ];

                        const requestBody = {
                            contents: [{ role: 'user', parts }],
                            safetySettings: nano3 ? NANO3_SAFETY_SETTINGS : safetySettings,
                            generationConfig: nano3 ? nano3Config(editSize, editRatio) : { responseModalities: ["IMAGE", "TEXT"] }
                        };

                        let b64 = null;
                        let lastError = null;

                        // 1. Vertex AI ONLY (try activeModel, then fallback within Vertex AI image models if needed)
                        const token = await getVertexToken();
                        const vertexModelsToTry = nano3 ? [NANO_3] : [...new Set([activeModel, NANO_3])];
                        const endpoint = nano3 ? nano3Endpoint(VERTEX_PROJECT_ID, token) : null;
                        if (token || endpoint || apiKey === 'VERTEX_AI_CLIENT') {
                            for (const vModel of vertexModelsToTry) {
                                if (b64) break;
                                try {
                                    const vertexUrl = endpoint?.url ?? `https://aiplatform.googleapis.com/v1beta1/projects/${VERTEX_PROJECT_ID}/locations/global/publishers/google/models/${vModel}:generateContent`;
                                    console.log(`[Inpaint] [Vertex AI PRIMARY] Calling ${vertexUrl} with active model: ${vModel}`);

                                    let vResp = await fetch(vertexUrl, {
                                        method: 'POST',
                                        headers: endpoint?.headers ?? {
                                            'Content-Type': 'application/json',
                                            'Authorization': `Bearer ${token}`
                                        },
                                        body: JSON.stringify(requestBody),
                                        signal: editController.signal,
                                    });

                                    let vData = await vResp.json().catch(() => ({}));
                                    // If the v1 express endpoint rejects imageMetadata on mask parts, retry cleanly without imageMetadata
                                    if (!vResp.ok && vResp.status === 400 && nano3 && /imageMetadata|referenceType/i.test(JSON.stringify(vData))) {
                                        const strippedBody = {
                                            ...requestBody,
                                            contents: [{
                                                role: 'user',
                                                parts: parts.map(({ imageMetadata: _ignored, ...rest }) => rest),
                                            }],
                                        };
                                        vResp = await fetch(vertexUrl, {
                                            method: 'POST',
                                            headers: endpoint?.headers ?? {
                                                'Content-Type': 'application/json',
                                                'Authorization': `Bearer ${token}`
                                            },
                                            body: JSON.stringify(strippedBody),
                                            signal: editController.signal,
                                        });
                                        vData = await vResp.json().catch(() => ({}));
                                    }
                                    if (vResp.ok) {
                                        const candidate = vData.candidates?.[0];
                                        if (candidate && candidate.finishReason === 'SAFETY') {
                                            throw new Error("SAFETY_REFUSAL: The edit was blocked by safety filters.");
                                        }
                                        const inlineData = candidate?.content?.parts?.find(p => p.inlineData && (!nano3 || !p.thought))?.inlineData;
                                        if (inlineData?.data) {
                                            b64 = inlineData.data;
                                            console.log(`[Inpaint] [Vertex AI PRIMARY] Inpaint succeeded with ${vModel} (${b64.length} base64 chars)`);
                                        }
                                    } else {
                                        const errMsg = vData.error?.message || JSON.stringify(vData.error || vData);
                                        console.warn(`[Inpaint] [Vertex AI PRIMARY] ${vModel} Error (${vResp.status}):`, errMsg);
                                        lastError = errMsg;
                                    }
                                } catch (vErr) {
                                    if (editController.signal.aborted || String(vErr?.message || '').startsWith('SAFETY_REFUSAL')) throw vErr;
                                    console.warn(`[Inpaint] [Vertex AI PRIMARY] ${vModel} Exception:`, vErr.message);
                                    lastError = vErr.message;
                                }
                            }
                        }

                        // Vertex AI ONLY for Nano Banana inpainting (AI Studio fallback intentionally omitted)

                        if (!b64) {
                            throw new Error(lastError || "Failed to generate inpaint edit image via Vertex AI.");
                        }

                        buffer = Buffer.from(b64, 'base64');
                    } else {
                        // Call OpenAI Edit API
                        const apiKey = process.env.OPENAI_API_KEY;
                        if (!apiKey) throw new Error('OPENAI_API_KEY not configured');
                        const { default: OpenAI, toFile } = await import('openai');
                        const openai = new OpenAI({ apiKey });

                        const normalizedModel = String(model || 'gpt-image-2').trim();
                        const targetModel =
                            normalizedModel === 'gpt' || normalizedModel === 'gpt2'
                                ? 'gpt-image-2'
                                : normalizedModel === 'sunburst'
                                ? 'gpt-image-2.6-sunburst'
                                : normalizedModel === 'flare'
                                ? 'gpt-image-2.6-flare'
                                : normalizedModel;
                        console.log(`[Inpaint] Calling OpenAI edit API with model: ${targetModel} (${imgInfo.mime})...`);

                        // OpenAI /v1/images/edits requires explicit image MIME type (otherwise SDK sends application/octet-stream -> 400!)
                        const imageFile = await toFile(imageBuffer, `image.${imgInfo.ext}`, { type: imgInfo.mime });
                        // OpenAI needs an RGBA PNG mask where transparent pixels = edit region
                        const oaiMaskBuffer = openaiMaskBase64 ? await toBuffer(openaiMaskBase64) : maskBuffer;
                        const maskFile = await toFile(oaiMaskBuffer, 'mask.png', { type: 'image/png' });

                        const imagesList = [imageFile];
                        if (referenceImage) {
                            try {
                                const refBuffer = await toBuffer(referenceImage);
                                if (refBuffer?.length) {
                                    const refInfo = detectImageMime(refBuffer);
                                    const refFile = await toFile(refBuffer, `reference.${refInfo.ext}`, { type: refInfo.mime });
                                    imagesList.push(refFile);
                                }
                            } catch (refErr) {
                                console.warn('[Inpaint] Warning: Failed to load reference image for OpenAI:', refErr.message);
                            }
                        }

                        const isGPTImage = targetModel === 'gpt-image-2' || targetModel === 'gpt-image-1.5' || targetModel.startsWith('gpt-image');

                        const response = await openai.images.edit(
                            {
                                model: targetModel,
                                image: (isGPTImage && imagesList.length > 1) ? imagesList : imageFile,
                                mask: maskFile,
                                prompt: prompt,
                                n: 1,
                                // gpt-image models keep the source aspect with 'auto'; legacy models need a fixed square
                                size: isGPTImage ? 'auto' : '1024x1024',
                            },
                            { signal: editController.signal }
                        );

                        const resultB64 = response.data?.[0]?.b64_json;
                        const resultUrl = response.data?.[0]?.url;
                        if (resultB64) {
                            buffer = Buffer.from(resultB64, 'base64');
                        } else if (resultUrl) {
                            // Download image buffer from OpenAI CDN
                            const dallEResp = await fetch(resultUrl, { signal: editController.signal });
                            if (!dallEResp.ok) {
                                throw new Error(`Failed to download image from OpenAI CDN: ${dallEResp.statusText}`);
                            }
                            buffer = await dallEResp.buffer();
                        } else {
                            throw new Error(`${targetModel} edit API failed to return an image.`);
                        }
                    }

                    // Save per-user to Cloudflare R2 under users/<userId>/edits/
                    if (typeof uploadImageToSupabase === 'function') {
                        return await uploadImageToSupabase(
                            buffer,
                            targetUserId,
                            'image/png',
                            undefined,
                            'edits',
                            '1:1',
                            prompt || '',
                            model || 'inpaint'
                        );
                    }
                    const { v4: uuidv4 } = await import('uuid');
                    const uuid = uuidv4();
                    const cleanUid = String(targetUserId).trim().replace(/[^a-zA-Z0-9_-]/g, '');
                    const outputFileName = `users/${cleanUid}/edits/${uuid}.png`;
                    console.log(`[Inpaint] Transferring edited image to Cloudflare R2: ${outputFileName}`);
                    const activeStorage = storageService || await import('../../services/storageService.js');
                    return await activeStorage.uploadToGCS(buffer, outputFileName, 'image/png');
                },
                {
                    userId: targetUserId,
                    label: `edit-image:${mLower || 'default'}`,
                    signal: editController.signal,
                }
            );

            editSettled = true;
            editCreditsCharged = 0;
            if (!res.headersSent) {
                res.json({ url: r2Url });
            }
        } catch (error) {
            console.error('Edit Image Error:', error.message);
            await ensureEditRefund();
            if (error?.retryAfter && !res.headersSent) {
                res.setHeader('Retry-After', String(error.retryAfter));
            }
            if (editTimedOut && !res.headersSent) {
                editSettled = true;
                return res.status(504).json({
                    error: 'Image edit timed out. Your Shorts credits were refunded automatically — please retry.',
                    code: 'generation_timeout',
                });
            }
            if (!res.headersSent) {
                editSettled = true;
                res.status(error.status || 500).json({ error: error.message });
            }
        } finally {
            clearTimeout(editTimeoutHandle);
            res.off('close', onEditClientClose);
        }
    });

    // Analyze Frames
    router.post('/analyze-frames', utilityAuth, async (req, res) => {
        try {
            const { frames } = req.body;
            if (!frames || !frames.length) {
                return res.status(400).json({ error: 'No frames provided' });
            }
            const actualService = geminiService || await import('../../src/services/geminiService.js');
            const analysis = await actualService.analyzeStoryboardFrames(frames);
            res.json({ analysis });
        } catch (error) {
            console.error('Frame Analysis Error:', error);
            res.status(500).json({ error: error.message });
        }
    });

    // OpenAI Canvas: Copy Generation
    router.post('/canvas/copy', utilityAuth, async (req, res) => {
        try {
            try {
                await requireAuth(req);
            } catch (authErr) {
                return res.status(401).json({ error: 'Authentication required' });
                
            }
            const { intent, tone, projectType } = req.body;
            const systemPrompt = `You are a professional marketing copywriter. Create short, bold poster copy for a ${projectType}. Tone: ${tone}. Rules: Headline max 6 words, Subtext max 10 words, CTA max 3 words. Return JSON only with keys: headline, subtext, cta.`;
            const content = await openaiChat([
                { role: "system", content: systemPrompt },
                { role: "user", content: intent }
            ], "gpt-4o", true);
            const result = JSON.parse(content);
            res.json(result);
        } catch (error) {
            console.error('OpenAI Copy Error:', error);
            res.status(500).json({ error: error.message });
        }
    });

    // OpenAI Canvas: Image Generation (DALL-E 3)
    router.post('/canvas/image', utilityAuth, async (req, res) => {
        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch (authErr) {
                return res.status(401).json({ error: 'Authentication required' });
            }
            if (!user?.id) {
                return res.status(401).json({ error: 'Authentication required' });
            }
            const { prompt, width, height } = req.body;
            let size = "1024x1024";
            if (width > height) size = "1536x1024";
            else if (height > width) size = "1024x1536";
            
            // Reuse handleOpenAI standard behavior for safety and per-user R2 storage
            const mockReq = {
                body: {
                    ...req.body,
                    userId: user.id,
                    folder: 'canvas',
                    model: 'gpt-image-2',
                    prompt: `Professional poster background, no text, ${prompt}`,
                    size,
                    quality: 'hd'
                }
            };
            return await handleOpenAI(mockReq, res);
        } catch (error) {
            console.error('OpenAI Image Error:', error);
            res.status(500).json({ error: error.message });
        }
    });

    // OpenAI Canvas: AI Director Analysis
    router.post('/canvas/analyze', utilityAuth, async (req, res) => {
        try {
            try {
                await requireAuth(req);
            } catch (authErr) {
                return res.status(401).json({ error: 'Authentication required' });
                
            }
            const { context, url, brandName, projectType } = req.body;
            const systemPrompt = `You are an expert Creative Director. Analyze the request for a "${projectType}".
            Input Context: "${context}"
            Reference URL: "${url || 'None'}"
            Brand: "${brandName || 'Generic'}"
            Produce a comprehensive Design Plan in JSON format with keys: theme, visualDirection, headline, subtext, cta, suggestedPalette.`;
            const content = await openaiChat([
                { role: "system", content: systemPrompt },
                { role: "user", content: "Create the plan." }
            ], "gpt-4o", true);
            const result = JSON.parse(content);
            res.json(result);
        } catch (error) {
            console.error('Analyst Error:', error);
            res.status(500).json({ error: error.message });
        }
    });

    // Marketing Studio: GPT-4o Prompt Generation
    router.post('/marketing/generate-prompt', utilityAuth, async (req, res) => {
        try {
            try {
                await requireAuth(req);
            } catch (authErr) {
                return res.status(401).json({ error: 'Authentication required' });
                
            }
            const { category, recipeData, medicalData, specialIngredients, brandColors, selectedStyle, referenceImage } = req.body;
            const isMedical = category === 'medical';

            const systemPrompt = `You are an expert marketing prompt engineer. Given business inputs, generate a JSON prompt object for an AI image generator.
            Return ONLY valid JSON matching this structure:
            {
                "goal": string,
                "mode": "premium_product_ad" | "detailed_infographic",
                "scene": string (lighting, mood, background description),
                "subject": string,
                "details": {
                    "composition": string,
                    "visual_quality": string
                },
                "constraints": string[]
            }`;

            let userContext = '';
            if (isMedical) {
                userContext = `Create a professional medical clinic marketing asset.
                Clinic: ${medicalData.clinic_name || 'Medical Clinic'}
                Doctor: ${medicalData.doctor_name || ''}
                Specialization: ${medicalData.specialization || ''}
                Services: ${medicalData.services || ''}
                Tagline: ${medicalData.tagline || ''}
                Style: ${selectedStyle}`;
            } else {
                userContext = `Create a marketing asset for a food/restaurant business.
                Dish: ${recipeData.dish_name || ''}
                Presentation: ${recipeData.dish_presentation || 'Modern editorial plating'}
                Ingredients: ${recipeData.ingredients?.map(i => `${i.quantity} ${i.name}`).join(', ') || ''}
                Steps: ${recipeData.steps?.join(' | ') || ''}
                Stats: ${recipeData.meta?.calories || ''} cal, ${recipeData.meta?.time || ''}, ${recipeData.meta?.servings || ''} servings
                Special Ingredients: ${specialIngredients?.join(', ') || 'None'}
                Style: ${selectedStyle}`;
            }

            const content = await openaiChat([
                { role: "system", content: systemPrompt },
                { role: "user", content: userContext + `\nBrand Colors: ${brandColors?.join(', ')}\nReference image provided: ${referenceImage ? 'Yes' : 'No'}` }
            ], "gpt-4o", true);

            const parsed = JSON.parse(content);
            res.json({ prompt: parsed, raw: content });
        } catch (err) {
            console.error('[MARKETING-PROMPT-ERR]', err);
            res.status(500).json({ error: err.message });
        }
    });

    // ──────────────────────────────────────────────────────────────────────────
    // Per-user Cloudflare R2 Image Chat history (users/<userId>/image-chat/history.json)
    // Strictly isolated to the authenticated session user — never shared across users.
    // ──────────────────────────────────────────────────────────────────────────
    const SHARED_PLACEHOLDER_IDS = new Set([
        '', 'anon', 'anonymous', 'default', 'default-creator', 'default_creator',
        'guest', 'public', 'unknown', 'null', 'undefined'
    ]);
    const cleanImageChatUserId = (raw) => {
        const s = String(raw || '').trim();
        if (SHARED_PLACEHOLDER_IDS.has(s.toLowerCase())) return null;
        const cleaned = s.replace(/[^a-zA-Z0-9_-]/g, '');
        return cleaned || null;
    };
    const isRemoteOrAssetUrl = (u) => typeof u === 'string' && (/^https?:\/\//i.test(u) || u.startsWith('/assets/'));
    const sanitizeImageChatTurns = (rawTurns) => {
        if (!Array.isArray(rawTurns)) return [];
        return rawTurns
            .filter((t) => t && typeof t === 'object' && isRemoteOrAssetUrl(t.resultUrl))
            .slice(-80)
            .map((t) => {
                const safePhotos = Array.isArray(t.userPhotos)
                    ? t.userPhotos
                        .filter((p) => p && isRemoteOrAssetUrl(p.dataUrl || p.url))
                        .slice(0, 9)
                        .map((p, idx) => ({
                            id: String(p.id || `ref_${idx}`).slice(0, 64),
                            dataUrl: p.dataUrl || p.url,
                            name: String(p.name || `Ref ${idx + 1}`).slice(0, 80),
                        }))
                    : [];
                const snap = t.snapshot && typeof t.snapshot === 'object' ? t.snapshot : null;
                return {
                    id: String(t.id || `turn_${Date.now()}`).slice(0, 80),
                    prompt: String(t.prompt || '').slice(0, 2000),
                    modelLabel: String(t.modelLabel || 'Image').slice(0, 80),
                    modelCost: Number.isFinite(Number(t.modelCost)) ? Number(t.modelCost) : 1,
                    qualityLabel: String(t.qualityLabel || 'Auto').slice(0, 32),
                    outputFormat: String(t.outputFormat || 'png').slice(0, 16),
                    background: String(t.background || 'auto').slice(0, 24),
                    isReEdit: Boolean(t.isReEdit),
                    isLoading: false,
                    cancelled: false,
                    resultUrl: t.resultUrl,
                    error: null,
                    userPhotos: safePhotos,
                    createdAt: t.createdAt || new Date().toISOString(),
                    ...(snap ? {
                        snapshot: {
                            trimmedInput: String(snap.trimmedInput || t.prompt || '').slice(0, 2000),
                            userPhotos: safePhotos,
                            modelId: String(snap.modelId || 'gpt-image-2.6-sunburst').slice(0, 80),
                            ratioObj: snap.ratioObj && typeof snap.ratioObj === 'object'
                                ? { value: String(snap.ratioObj.value || '9:16').slice(0, 16), size: String(snap.ratioObj.size || '1024x1536').slice(0, 24) }
                                : { value: '9:16', size: '1024x1536' },
                            quality: String(snap.quality || 'auto').slice(0, 24),
                            outputFormat: String(snap.outputFormat || t.outputFormat || 'png').slice(0, 16),
                            background: String(snap.background || t.background || 'auto').slice(0, 24),
                            includeTemplateRef: false,
                            reEditTarget: snap.reEditTarget && isRemoteOrAssetUrl(snap.reEditTarget.url)
                                ? { url: snap.reEditTarget.url, turnId: String(snap.reEditTarget.turnId || '').slice(0, 80) }
                                : null,
                        }
                    } : {}),
                };
            });
    };
    const getImageChatDiskFile = (cleanUid) =>
        path.join(process.cwd(), 'data', 'image-chat', 'users', `${cleanUid}.json`);
    const getActiveStorage = async () => storageService || await import('../../services/storageService.js');

    router.get('/image-chat/history', async (req, res) => {
        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch (_) {
                return res.status(401).json({ error: 'Authentication required.' });
            }
            const cleanUid = cleanImageChatUserId(user?.id);
            if (!cleanUid) {
                return res.status(401).json({ error: 'Valid authenticated user required.' });
            }

            const r2Key = `users/${cleanUid}/image-chat/history.json`;
            const diskFile = getImageChatDiskFile(cleanUid);
            const activeStorage = await getActiveStorage();

            let turns = null;
            let source = 'r2';

            if (activeStorage?.isR2Configured?.() && typeof activeStorage.readFromR2 === 'function') {
                try {
                    const raw = await activeStorage.readFromR2(r2Key);
                    if (raw) {
                        const parsed = JSON.parse(raw);
                        if (parsed?.ownerUserId === cleanUid && Array.isArray(parsed.turns)) {
                            turns = sanitizeImageChatTurns(parsed.turns);
                        }
                    }
                } catch (r2Err) {
                    const msg = String(r2Err?.name || r2Err?.Code || r2Err?.message || '');
                    if (!/NoSuchKey|NotFound|404/i.test(msg)) {
                        console.warn(`[IMAGE-CHAT-R2] Read warning for ${r2Key}:`, r2Err.message);
                    }
                }
            }

            if (turns === null && fs.existsSync(diskFile)) {
                try {
                    const parsed = JSON.parse(fs.readFileSync(diskFile, 'utf8'));
                    if (parsed?.ownerUserId === cleanUid && Array.isArray(parsed.turns)) {
                        turns = sanitizeImageChatTurns(parsed.turns);
                        source = 'local';
                    }
                } catch (_) {}
            }

            // Backfill from existing per-user R2 images under users/<userId>/image-chat/ on first load
            if (turns === null && activeStorage?.isR2Configured?.() && typeof activeStorage.listAssetsGCS === 'function') {
                try {
                    const prefix = `users/${cleanUid}/image-chat/`;
                    const items = await activeStorage.listAssetsGCS(prefix);
                    const imgItems = (Array.isArray(items) ? items : [])
                        .filter((item) => typeof item?.name === 'string' && item.name.startsWith(prefix) && /\.(png|jpe?g|webp|gif)$/i.test(item.name))
                        .sort((a, b) => String(a.name).localeCompare(String(b.name)))
                        .slice(-40);
                    if (imgItems.length > 0) {
                        turns = imgItems.map((item, idx) => {
                            const extMatch = item.name.match(/\.([a-z0-9]+)$/i);
                            const ext = extMatch ? extMatch[1].toLowerCase() : 'png';
                            return {
                                id: `r2_${idx}_${item.name.split('/').pop()}`,
                                prompt: 'Generated image',
                                modelLabel: 'Saved in R2',
                                modelCost: 0,
                                qualityLabel: 'Saved',
                                outputFormat: ext === 'jpg' ? 'jpeg' : ext,
                                background: 'auto',
                                isReEdit: false,
                                isLoading: false,
                                cancelled: false,
                                resultUrl: item.url,
                                error: null,
                                userPhotos: [],
                                createdAt: item.date || new Date().toISOString(),
                            };
                        });
                        source = 'r2-backfill';
                    }
                } catch (listErr) {
                    console.warn(`[IMAGE-CHAT-R2] List backfill failed for ${cleanUid}:`, listErr.message);
                }
            }

            return res.json({
                success: true,
                userId: cleanUid,
                r2Prefix: `users/${cleanUid}/image-chat/`,
                source,
                turns: turns || [],
            });
        } catch (err) {
            console.error('[IMAGE-CHAT-HISTORY-GET]', err.message);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    router.put('/image-chat/history', async (req, res) => {
        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch (_) {
                return res.status(401).json({ error: 'Authentication required.' });
            }
            const cleanUid = cleanImageChatUserId(user?.id);
            if (!cleanUid) {
                return res.status(401).json({ error: 'Valid authenticated user required.' });
            }

            const turns = sanitizeImageChatTurns(req.body?.turns);
            const payload = {
                ownerUserId: cleanUid,
                updatedAt: new Date().toISOString(),
                turns,
            };
            const serialized = JSON.stringify(payload);
            const r2Key = `users/${cleanUid}/image-chat/history.json`;
            const diskFile = getImageChatDiskFile(cleanUid);

            let savedToR2 = false;
            const activeStorage = await getActiveStorage();
            if (activeStorage?.isR2Configured?.() && typeof activeStorage.writeToR2 === 'function') {
                try {
                    await activeStorage.writeToR2(r2Key, serialized, 'application/json');
                    savedToR2 = true;
                } catch (r2Err) {
                    console.warn(`[IMAGE-CHAT-R2] Write failed for ${r2Key}:`, r2Err.message);
                }
            }

            try {
                fs.mkdirSync(path.dirname(diskFile), { recursive: true });
                fs.writeFileSync(diskFile, JSON.stringify(payload, null, 2), 'utf8');
            } catch (_) {}

            return res.json({
                success: true,
                userId: cleanUid,
                r2Key,
                savedToR2,
                count: turns.length,
            });
        } catch (err) {
            console.error('[IMAGE-CHAT-HISTORY-PUT]', err.message);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    router.delete('/image-chat/history', async (req, res) => {
        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch (_) {
                return res.status(401).json({ error: 'Authentication required.' });
            }
            const cleanUid = cleanImageChatUserId(user?.id);
            if (!cleanUid) {
                return res.status(401).json({ error: 'Valid authenticated user required.' });
            }

            const payload = {
                ownerUserId: cleanUid,
                updatedAt: new Date().toISOString(),
                turns: [],
            };
            const r2Key = `users/${cleanUid}/image-chat/history.json`;
            const diskFile = getImageChatDiskFile(cleanUid);

            const activeStorage = await getActiveStorage();
            if (activeStorage?.isR2Configured?.() && typeof activeStorage.writeToR2 === 'function') {
                try {
                    await activeStorage.writeToR2(r2Key, JSON.stringify(payload), 'application/json');
                } catch (r2Err) {
                    console.warn(`[IMAGE-CHAT-R2] Clear failed for ${r2Key}:`, r2Err.message);
                }
            }

            try {
                fs.mkdirSync(path.dirname(diskFile), { recursive: true });
                fs.writeFileSync(diskFile, JSON.stringify(payload, null, 2), 'utf8');
            } catch (_) {}

            return res.json({ success: true, userId: cleanUid, cleared: true });
        } catch (err) {
            console.error('[IMAGE-CHAT-HISTORY-DELETE]', err.message);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    return router;
}
