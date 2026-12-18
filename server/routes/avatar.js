import express from 'express';
import { GoogleGenAI } from '@google/genai';
import {fetchAllowedProxyResource} from '../utils/safeProxy.js';
import { v4 as uuidv4 } from 'uuid';
import fetch from 'node-fetch';
import { buildBoardPrompt } from '../services/avatarPromptBuilder.js';
import { NANO_3, NANO3_SAFETY_SETTINGS, isNanoBanana3Model, nano3Endpoint, nano3Config } from '../services/nanoBanana3.js';

import { createUtilityAuth } from '../utils/utilityAuth.js';
import { imageGenerationQueue as defaultImageGenerationQueue } from '../lib/imageGenerationQueue.js';
import { isFreePlanAllowedImageModel, isGpt26ImageModel, resolveUserPlanRankFromDb } from '../lib/planTiers.js';

export default function createRouter(deps) {
    const router = express.Router();
    const utilityAuth = createUtilityAuth(deps.requireAuth);
    const activeImageQueue = deps.imageGenerationQueue || defaultImageGenerationQueue;
    const {
        supabaseAdmin,
        supabase,
        storageService,
        getOpenAIClient,
        openaiChat,
        consumeCredits,
        refundCredits,
        requireAuth,
        resolveGoogleApiKey,
        getVertexToken,
        VERTEX_PROJECT_ID,
        VERTEX_LOCATION,
        VERTEX_KEY
    } = deps;

    // Helper to secure base64 decoding
    const toBuffer = (base64Str) => {
        if (!base64Str) return null;
        if (base64Str.startsWith('data:')) {
            return Buffer.from(base64Str.split(',')[1], 'base64');
        }
        return Buffer.from(base64Str, 'base64');
    };

    const resolveImageToBuffer = async (imgSrc) => {
        if (!imgSrc) return null;
        if (imgSrc.startsWith('http://') || imgSrc.startsWith('https://')) {
            const {buffer,contentType}=await fetchAllowedProxyResource(imgSrc,{maxBytes:25*1024*1024});
            return {buffer,mimeType:contentType};
        }
        if (imgSrc.startsWith('data:')) {
            const [header, b64] = imgSrc.split(',');
            const mimeType = header.match(/:(.*?);/)?.[1] || 'image/png';
            return { buffer: Buffer.from(b64, 'base64'), mimeType };
        }
        return { buffer: Buffer.from(imgSrc, 'base64'), mimeType: 'image/png' };
    };

    /**
     * POST /api/avatar/upload-ref
     * Body: { image: string (base64), userId: string }
     * Uploads the user reference image to Cloudflare R2
     */
    router.post(['/avatar/upload-ref', '/upload-ref'], utilityAuth, async (req, res) => {
        try {
            const { image, userId } = req.body;
            if (!image) {
                return res.status(400).json({ error: 'No reference image provided.' });
            }

            const buffer = toBuffer(image);
            if (!buffer) {
                return res.status(400).json({ error: 'Invalid image encoding.' });
            }

            const uid = userId || 'anon';
            const uuid = uuidv4();
            const fileName = `avatars/${uid}/${uuid}.png`;
            
            console.log(`[Avatar] Uploading reference photo: ${fileName}`);
            const publicUrl = await storageService.uploadToGCS(buffer, fileName, 'image/png');

            res.json({
                success: true,
                url: publicUrl,
                key: fileName
            });
        } catch (err) {
            console.error('[Avatar upload-ref error]:', err);
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * POST /api/avatar/generate-board
     * Body: { boardType: string, refImageUrl: string, additionalContext: string, userId: string }
     * Generates one of the 6 GPT Image 2 Reference Boards
     */
    router.post(['/avatar/generate-board', '/generate-board'], utilityAuth, async (req, res) => {
        const userId = req.utilityUser?.id || req.body?.userId;
        let creditsCharged = 0;
        let refundedOnce = false;
        let settled = false;
        const routeController = new AbortController();
        let timedOut = false;
        const hardTimeoutMs = 200000;
        const timeoutHandle = setTimeout(() => {
            timedOut = true;
            routeController.abort(new Error('Character sheet generation timed out after 200s'));
        }, hardTimeoutMs);

        const ensureBoardRefund = async () => {
            if (refundedOnce || creditsCharged <= 0 || !userId) return;
            refundedOnce = true;
            const amount = creditsCharged;
            creditsCharged = 0;
            try {
                if (typeof refundCredits === 'function') {
                    await refundCredits(userId, amount, 'avatar_board_refund');
                } else if (typeof consumeCredits === 'function') {
                    await consumeCredits(userId, -amount, 'avatar_board_refund');
                }
            } catch (refErr) {
                console.warn('[Avatar generate-board] Refund failed:', refErr.message);
            }
        };

        const onClientClose = () => {
            if (!settled && !res.writableFinished) {
                console.warn(`[Avatar Board] Client disconnected/cancelled before completion for user ${userId}`);
                routeController.abort(new Error('Client cancelled character sheet generation'));
                ensureBoardRefund().catch(() => {});
            }
        };
        res.on('close', onClientClose);

        try {
            const {
                boardType,
                refImageUrl,       // character likeness
                leftProfileRefUrl, // optional left profile likeness
                rightProfileRefUrl,// optional right profile likeness
                wardrobeRefUrl,    // wardrobe/outfit
                propRefUrl,        // prop/accessory
                additionalContext = '',
                model = 'gpt2',
                aspectRatio = '1:1',
                boardMeta = {}
            } = req.body;

            if (!userId) {
                return res.status(401).json({ error: 'User must be authenticated to generate.' });
            }
            if (!boardType) {
                return res.status(400).json({ error: 'Board type is required.' });
            }

            // 1. Charge credits conditionally (5 cr Nano Banana Pro, 4 cr Seedream 5, 3.5 cr 2.6 Sunburst, 2.5 cr 2.6 Flare, 2 cr Nano Banana 3)
            const modelLower = String(model || NANO_3).toLowerCase();
            const isBananaPro = modelLower === 'banana' || modelLower === 'banana-pro' || modelLower === 'gemini-3-pro-image-preview';
            const isLiteModel = modelLower === 'nano-banana-2-lite' || modelLower === 'nb2-lite' || modelLower === 'gemini-3.1-flash-lite-image';
            const isBanana3 = !isBananaPro && !isLiteModel && (modelLower === NANO_3 || isNanoBanana3Model(modelLower));
            const isBanana2 = isBanana3 || isLiteModel;
            const isSeedream = modelLower === 'seedream5' || modelLower === 'seedream-5-pro';
            const isGpt26Flare = modelLower.includes('2.6-flare') || modelLower === 'flare';
            const isGpt26Sunburst = modelLower.includes('2.6-sunburst') || modelLower === 'sunburst';
            const openaiImageModel = isGpt26Sunburst
                ? 'gpt-image-2.6-sunburst'
                : isGpt26Flare
                ? 'gpt-image-2.6-flare'
                : 'gpt-image-2';
            const isRawPrompt = boardType === 'CUSTOM' || Boolean(boardMeta?.rawPrompt);
            const requiredCredits = isSeedream
                ? 2
                : isBananaPro
                ? 2.5
                : isGpt26Sunburst
                ? 1.75
                : isGpt26Flare
                ? 1.25
                : isBanana2
                ? 1
                : 1.5;

            const seedreamRefs = [refImageUrl, leftProfileRefUrl, rightProfileRefUrl, wardrobeRefUrl, propRefUrl]
                .filter((u) => u && !['null', 'undefined', 'none'].includes(String(u).trim().toLowerCase()));

            const avatarDb = supabaseAdmin || supabase;
            let avatarProfile = null;
            if (avatarDb && userId && userId !== 'local_user' && userId !== 'local_admin') {
                try {
                    const { data } = await avatarDb.from('profiles').select('tier, role, email, brand_voice').eq('id', userId).maybeSingle();
                    avatarProfile = data;
                } catch (_) {}
            }
            const planRank = await resolveUserPlanRankFromDb({
                supabaseClient: avatarDb,
                userId,
                userEmail: req.utilityUser?.email,
                profile: avatarProfile,
            });
            let avatarGptTrialUsedNow = false;
            if (planRank < 1 && !isFreePlanAllowedImageModel(model)) {
                const gptUsed = Number(avatarProfile?.brand_voice?.free_gpt_images_used || 0);
                if (isGpt26ImageModel(model) && gptUsed < 1) {
                    avatarGptTrialUsedNow = true;
                    if (avatarDb && userId) {
                        try {
                            await avatarDb.from('profiles').update({
                                brand_voice: { ...(avatarProfile?.brand_voice || {}), free_gpt_images_used: gptUsed + 1 },
                            }).eq('id', userId);
                        } catch (_) {}
                    }
                } else if (isGpt26ImageModel(model)) {
                    return res.status(403).json({
                        error: 'You have used your 1 free GPT Image 2.6 trial. Switch to Nano Banana 3 or upgrade to any paid plan for full access.',
                    });
                } else {
                    return res.status(403).json({
                        error: 'Seedream 5.0 Pro and Nano Banana 2 Pro require a paid plan. On the Free plan, please use Nano Banana 3 (plus 1 free GPT Image 2.6 trial).',
                    });
                }
            }

            const isFreeTier = Boolean(req.body.isFreeTier && isBanana2 && !isBananaPro);
            if (isFreeTier) {
                console.log(`[Avatar Board] 🎁 Free tier image generation granted for user: ${userId} using engine: ${model}`);
            } else {
                console.log(`[Avatar Board] Consuming ${requiredCredits} credits for user: ${userId} using engine: ${model}`);
                await consumeCredits(userId, requiredCredits, 'avatar_board_generation');
                creditsCharged = requiredCredits;
            }

            const isValidImageUrl = (url) => {
                if (!url) return false;
                const s = String(url).trim().toLowerCase();
                return s !== '' && s !== 'null' && s !== 'undefined' && s !== 'none';
            };
            const hasRefImage = isValidImageUrl(refImageUrl) || 
                               isValidImageUrl(leftProfileRefUrl) || 
                               isValidImageUrl(rightProfileRefUrl) || 
                               isValidImageUrl(wardrobeRefUrl) || 
                               isValidImageUrl(propRefUrl);

            // Compute exact 1-based image tokens matching the urlsToFetch order below
            let nextImgIdx = 1;
            const faceToken = isValidImageUrl(refImageUrl) ? `[IMAGE_${nextImgIdx++}]` : '[IMAGE_1]';
            const leftSideToken = isValidImageUrl(leftProfileRefUrl) && (boardType === 'CHARACTER' || boardType === 'CUSTOM') ? `[IMAGE_${nextImgIdx++}]` : null;
            const rightSideToken = isValidImageUrl(rightProfileRefUrl) && (boardType === 'CHARACTER' || boardType === 'CUSTOM') ? `[IMAGE_${nextImgIdx++}]` : null;
            const sideToken = leftSideToken || rightSideToken || '[IMAGE_2]';
            const outfitToken = isValidImageUrl(wardrobeRefUrl) && (boardType === 'CHARACTER' || boardType === 'CUSTOM') ? `[IMAGE_${nextImgIdx++}]` : '[IMAGE_2]';

            // 2. Build the master prompt
            let prompt = buildBoardPrompt(boardType, additionalContext, model, {
                ...(boardMeta || {}),
                hasRefImage: isValidImageUrl(refImageUrl),
                hasSideProfileRef: Boolean(leftSideToken || rightSideToken),
                hasWardrobeRef: isValidImageUrl(wardrobeRefUrl),
                faceToken,
                sideToken,
                outfitToken,
            });
            if (!hasRefImage && !isRawPrompt) {
                // Remove reference image requirements/mentions in prompt templates
                prompt = prompt
                    .replace(/Use the uploaded image\(s\) as the ONLY identity reference\./gi, '')
                    .replace(/Preserve the exact facial identity with maximum accuracy\./gi, '')
                    .replace(/Do not beautify, stylize, or redesign the face\./gi, '')
                    .replace(/Lock the person's facial features, hairstyle, skin tone, facial proportions, body proportions, age, expression, and overall likeness across every panel\./gi, '')
                    .replace(/using the attached (photo|photos|image) of the (character|creature|object|location)? as the single source of truth/gi, 'based on the description')
                    .replace(/using the attached (photo|photos|image) as the single source of truth/gi, 'based on the description')
                    .replace(/using the attached (photo|photos|image) as the single source keyframe/gi, 'based on the description')
                    .replace(/using the attached (photo|photos|image)/gi, 'based on the description')
                    .replace(/attached photo of the character as the single source of truth/gi, 'character description')
                    .replace(/attached photos as the single source of truth/gi, 'character description')
                    .replace(/attached photo of the location as the single source of truth/gi, 'location description')
                    .replace(/attached photo of the object as the single source of truth/gi, 'object description')
                    .replace(/attached image of the creature as the single source of truth/gi, 'creature description')
                    .replace(/attached photo as the single source keyframe/gi, 'scene description')
                    .replace(/Keep the clothing and props exactly the same as the uploaded references unless explicitly changed\./gi, 'Generate the clothing and props based on the description parameters.')
                    .replace(/uploaded references/gi, 'description parameters')
                    .replace(/uploaded reference/gi, 'description parameters')
                    .replace(/uploaded image/gi, 'description')
                    .replace(/# IDENTITY LOCK[\s\S]*?(?=##|$)/gi, '')
                    .replace(/## FACE ANALYSIS[\s\S]*?(?=##|$)/gi, '')
                    .replace(/## IDENTITY CONSISTENCY[\s\S]*?(?=##|$)/gi, '')
                    .replace(/## MULTI-REFERENCE MODE[\s\S]*?(?=##|$)/gi, '')
                    .replace(/## PRIORITY ORDER[\s\S]*?(?=IDENTITY LOCK:|$)/gi, '')
                    .replace(/IDENTITY LOCK: MAXIMUM \| FACIAL CONSISTENCY: 100% \| CHARACTER CONSISTENCY: 100% \| NO IDENTITY DRIFT \| NO BEAUTIFICATION \| NO FACE REINTERPRETATION/gi, '');
            }
            if (!isRawPrompt && aspectRatio && aspectRatio !== '1:1') {
                prompt += `\n\nCompose cleanly for a ${aspectRatio} aspect ratio with strictly NO text, NO captions, NO banners, and NO labels on the image.`;
            }

            // Enforce clean text-free output at the model instruction layer without polluting the user's saved/displayed prompt
            const modelPrompt = `${prompt}\n\nIMPORTANT: Do NOT render any text, words, letters, numbers, captions, banners, camera/lens labels, titles, or watermarks anywhere on the image.`;

            console.log(`[Avatar Board] Assembled Prompt for ${boardType} [${model}] [Aspect: ${aspectRatio}]: \n"${prompt.substring(0, 150)}..."`);

            let r2Url = await activeImageQueue.run(
                async () => {
                    let r2Url = '';

            if (isSeedream) {
                const publicRefs = [];
                for (const src of seedreamRefs.slice(0, 10)) {
                    if (/^https?:\/\//i.test(src) && !/localhost|127\.0\.0\.1/i.test(src)) {
                        publicRefs.push(src);
                        continue;
                    }
                    const resolved = await resolveImageToBuffer(src);
                    if (!resolved) continue;
                    const refKey = `avatars/${userId}/${uuidv4()}.png`;
                    publicRefs.push(await storageService.uploadToGCS(resolved.buffer, refKey, 'image/png'));
                }

                const kieAllowedRatios = ['1:1', '4:3', '3:4', '16:9', '9:16', '2:3', '3:2', '21:9'];
                const hfAllowedRatios = ['auto', '1:1', '4:3', '16:9', '3:2', '21:9', '3:4', '9:16', '2:3'];
                const targetKieRatio = kieAllowedRatios.includes(aspectRatio) ? aspectRatio : '16:9';
                const targetHfRatio = hfAllowedRatios.includes(aspectRatio) ? aspectRatio : '16:9';
                const cleanSeedreamPrompt = String(modelPrompt || '').trim().slice(0, 4900);
                if (cleanSeedreamPrompt.length < 4) {
                    throw new Error('Please enter a prompt description (at least 4 characters) for Seedream 5.0 Pro.');
                }

                const kieApiKey = (process.env.KIE_API_KEY || process.env.KLING_API_KEY || '').trim();
                const hfCredentials = (process.env.HF_CREDENTIALS || process.env.HF_KEY || '').trim();
                if (!kieApiKey && !hfCredentials) {
                    throw new Error('Seedream 5.0 Pro credentials (KIE_API_KEY or HF_CREDENTIALS) are not configured on the server.');
                }

                let outUrl = '';
                let lastSeedreamErr = null;

                // 1. Primary: KIE Seedream 5.0 Pro (supports both text-to-image and multi-reference image-to-image at 2K)
                if (kieApiKey) {
                    try {
                        const kieModel = publicRefs.length > 0
                            ? 'seedream/5-pro-image-to-image'
                            : 'seedream/5-pro-text-to-image';
                        const kieInput = {
                            prompt: cleanSeedreamPrompt,
                            aspect_ratio: targetKieRatio,
                            quality: 'high',
                            output_format: 'png',
                            nsfw_checker: false,
                            ...(publicRefs.length > 0 ? { image_urls: publicRefs } : {}),
                        };
                        console.log(`[Avatar Board] Calling KIE ${kieModel} (refs: ${publicRefs.length}, ratio: ${targetKieRatio}, 2K)...`);
                        const createResp = await fetch('https://api.kie.ai/api/v1/jobs/createTask', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${kieApiKey}`,
                            },
                            body: JSON.stringify({ model: kieModel, input: kieInput }),
                            signal: routeController.signal,
                        });
                        const createData = await createResp.json().catch(() => ({}));
                        const taskId = createData?.data?.taskId;
                        if (createData?.code !== 200 || !taskId) {
                            throw new Error(createData?.msg || `KIE Seedream 5.0 Pro createTask failed (code=${createData?.code || createResp.status})`);
                        }

                        const pollDeadline = Date.now() + 180_000;
                        while (Date.now() < pollDeadline) {
                            if (routeController.signal.aborted) {
                                throw new Error('Character sheet generation cancelled.');
                            }
                            await new Promise((r) => setTimeout(r, 2000));
                            if (routeController.signal.aborted) {
                                throw new Error('Character sheet generation cancelled.');
                            }
                            const pollResp = await fetch(`https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`, {
                                headers: { Authorization: `Bearer ${kieApiKey}` },
                                signal: routeController.signal,
                            });
                            const pollData = await pollResp.json().catch(() => ({}));
                            const taskState = pollData?.data?.state;
                            if (taskState === 'success') {
                                const parsedResult = JSON.parse(pollData?.data?.resultJson || '{}');
                                outUrl = parsedResult?.resultUrls?.[0] || '';
                                break;
                            }
                            if (taskState === 'fail') {
                                throw new Error(pollData?.data?.failMsg || 'Seedream 5.0 Pro task failed on KIE.');
                            }
                        }
                        if (!outUrl) {
                            throw new Error('Seedream 5.0 Pro generation timed out on KIE.');
                        }
                    } catch (kieErr) {
                        lastSeedreamErr = kieErr;
                        console.warn('[Avatar Board] KIE Seedream 5.0 Pro failed, trying Higgsfield fallback:', kieErr.message);
                    }
                }

                // 2. Fallback: Higgsfield Seedream 5.0 Pro (supports both edit and text-to-image)
                if (!outUrl && hfCredentials) {
                    try {
                        const { config: hfConfig, higgsfield } = await import('@higgsfield/client/v2');
                        hfConfig({
                            credentials: hfCredentials,
                            baseURL: 'https://api.higgsfield.ai',
                        });
                        const hfEndpoint = publicRefs.length > 0
                            ? 'bytedance/seedream/v5.0/pro/edit'
                            : 'bytedance/seedream/v5.0/pro/text-to-image';
                        const hfInput = {
                            prompt: cleanSeedreamPrompt,
                            resolution: '2k',
                            aspect_ratio: targetHfRatio,
                            ...(publicRefs.length > 0 ? { image_urls: publicRefs } : {}),
                        };
                        console.log(`[Avatar Board] Calling Higgsfield ${hfEndpoint} (refs: ${publicRefs.length}, ratio: ${targetHfRatio}, 2k)...`);
                        const hfResult = await higgsfield.subscribe(hfEndpoint, {
                            input: hfInput,
                            withPolling: true,
                        });
                        if (hfResult?.status === 'failed' || hfResult?.status === 'nsfw') {
                            throw new Error(hfResult?.error || `Higgsfield Seedream 5.0 Pro returned status: ${hfResult.status}`);
                        }
                        outUrl =
                            hfResult?.images?.[0]?.url ||
                            (typeof hfResult?.images?.[0] === 'string' ? hfResult.images[0] : '') ||
                            hfResult?.result?.images?.[0]?.url ||
                            hfResult?.data?.images?.[0]?.url ||
                            '';
                    } catch (hfErr) {
                        lastSeedreamErr = hfErr;
                        console.error('[Avatar Board] Higgsfield Seedream 5.0 Pro fallback failed:', hfErr.message);
                    }
                }

                if (!outUrl) {
                    throw new Error(lastSeedreamErr?.message || 'Seedream 5.0 Pro returned no image.');
                }

                const sdResp = await fetch(outUrl);
                if (!sdResp.ok) {
                    throw new Error(`Failed to download Seedream 5.0 Pro output (${sdResp.status}).`);
                }
                const sdBuffer = await sdResp.buffer();
                const outputFileName = `outputs/boards/${userId}/${uuidv4()}.png`;
                console.log(`[Avatar Board] Transferring Seedream 5.0 Pro image to R2: ${outputFileName}`);
                r2Url = await storageService.uploadToGCS(sdBuffer, outputFileName, 'image/png');
            } else if (isBananaPro || isBanana2) {
                const apiKey = await resolveGoogleApiKey(req, userId, true);
                const activeModel = isBananaPro
                    ? 'gemini-3-pro-image-preview'
                    : isLiteModel
                    ? 'gemini-3.1-flash-lite-image'
                    : NANO_3;
                const useNano3Rest = activeModel === NANO_3;
                const requestedSize = String(req.body?.imageSize || req.body?.resolution || '').trim().toUpperCase();
                const targetImageSize = isLiteModel
                    ? '1K'
                    : ['1K', '2K', '4K'].includes(requestedSize)
                        ? requestedSize
                        : '2K';
                const resolvedAspectRatio = ['1:1', '16:9', '9:16', '3:4', '4:3'].includes(aspectRatio)
                    ? aspectRatio
                    : '16:9';

                const imageParts = [];
                const urlsToFetch = [];
                if (refImageUrl) {
                    urlsToFetch.push({
                        type: boardType === 'LOCATION' ? 'location atmosphere' : boardType === 'OBJECT' ? 'prop reference' : 'character likeness',
                        label: boardType === 'CHARACTER'
                            ? `=== ${faceToken} FACE & IDENTITY REFERENCE ONLY (copy ONLY this person's exact face, eyes, nose, lips, skin tone, expression, and hair; ignore the clothing in ${faceToken}${wardrobeRefUrl ? ` because the outfit comes strictly from ${outfitToken}` : ''}) ===`
                            : '',
                        url: refImageUrl,
                    });
                }
                if (leftProfileRefUrl && (boardType === 'CHARACTER' || boardType === 'CUSTOM')) {
                    urlsToFetch.push({
                        type: 'left profile likeness',
                        label: `=== ${leftSideToken || '[IMAGE_2]'} SIDE PROFILE FACE REFERENCE ONLY (copy this person's exact side face profile) ===`,
                        url: leftProfileRefUrl,
                    });
                }
                if (rightProfileRefUrl && (boardType === 'CHARACTER' || boardType === 'CUSTOM')) {
                    urlsToFetch.push({
                        type: 'right profile likeness',
                        label: `=== ${rightSideToken || '[IMAGE_2]'} RIGHT SIDE PROFILE FACE REFERENCE ONLY ===`,
                        url: rightProfileRefUrl,
                    });
                }
                if (wardrobeRefUrl && (boardType === 'CHARACTER' || boardType === 'CUSTOM')) {
                    urlsToFetch.push({
                        type: 'wardrobe reference',
                        label: `=== ${outfitToken} OUTFIT / COSTUME ONLY REFERENCE (EXTRACT AND COPY ONLY THE EXACT CLOTHING, GARMENTS, FABRIC PATTERN, COLORS, DRAPE, FOOTWEAR, AND ACCESSORIES FROM THIS IMAGE — COMPLETELY IGNORE ANY PERSON, FACE, BODY, OR BACKGROUND IN THIS IMAGE) ===`,
                        url: wardrobeRefUrl,
                    });
                }
                if (propRefUrl) urlsToFetch.push({ type: 'prop reference', label: '', url: propRefUrl });

                const resolvedImageParts = await Promise.all(urlsToFetch.map(async (item) => {
                    try {
                        console.log(`[Avatar Board] Resolving ${item.type} to pass to Gemini: ${String(item.url).slice(0, 120)}`);
                        const resolved = await resolveImageToBuffer(item.url);
                        if (!resolved?.buffer) {
                            throw new Error('Resolved image buffer was empty');
                        }
                        return {
                            label: item.label,
                            inlinePart: {
                                inlineData: {
                                    mimeType: resolved.mimeType || 'image/png',
                                    data: resolved.buffer.toString('base64')
                                }
                            }
                        };
                    } catch (fetchErr) {
                        console.warn(`[Avatar Board] Warning: Failed to resolve ${item.type} image for Gemini:`, fetchErr.message);
                        return null;
                    }
                }));
                for (const entry of resolvedImageParts) {
                    if (!entry) continue;
                    if (entry.label) imageParts.push({ text: entry.label });
                    imageParts.push(entry.inlinePart);
                }

                if (urlsToFetch.length > 0 && imageParts.length === 0) {
                    throw new Error('Failed to load the uploaded reference image(s). Please re-upload your reference photo and try again.');
                }

                // Only prepend reference anchoring notes for guided (non-raw) prompts
                if (!isRawPrompt) {
                    let multiRefNotes = '';
                    if (boardType === 'LOCATION') {
                        if (refImageUrl) multiRefNotes += `- The reference image represents the architectural style, environmental atmosphere, lighting mood, and color grade of the location.\n`;
                    } else if (boardType === 'OBJECT') {
                        if (propRefUrl || refImageUrl) multiRefNotes += `- The reference image is the EXACT prop/object to reproduce. Analyze its exact silhouette, proportions, materials, colors, and details, remove all background clutter/hands/distractions, and isolate it cleanly on a pure seamless white studio background.\n`;
                    } else {
                        if (refImageUrl) multiRefNotes += `- ${faceToken} (main face image) represents the character's exact facial likeness, identity, skin tone, expression, and hair.\n`;
                        if (leftSideToken) multiRefNotes += `- ${leftSideToken} (side profile image) represents the character's EXACT side face profile — use it strictly for the side face profile.\n`;
                        if (rightSideToken) multiRefNotes += `- ${rightSideToken} (right side profile image) represents the character's EXACT right side face profile.\n`;
                        if (wardrobeRefUrl) multiRefNotes += `- ${outfitToken} (outfit image) is STRICTLY the outfit/costume ONLY — copy ONLY the garments, fabric pattern, colors, drape, footwear, and accessories; completely ignore any person, face, or background inside ${outfitToken}.\n`;
                        if (propRefUrl) multiRefNotes += `- The prop reference image represents key prop/accessory design and detailing.\n`;
                    }

                    if (multiRefNotes) {
                        if (boardType === 'LOCATION') {
                            prompt = `[Visual Atmosphere Reference Notes:\n${multiRefNotes}Match the architectural styling, environmental lighting, and aesthetic mood of the reference image for this location scene. Keep the scene empty with no people and no text.]\n\n${prompt}`;
                        } else if (boardType === 'OBJECT') {
                            prompt = `[Visual Prop Reference Notes:\n${multiRefNotes}Reproduce the exact prop from the reference image with 100% fidelity on a pure seamless white studio background with all background distractions removed, no hands, and no text.]\n\n${prompt}`;
                        } else {
                            prompt = `[Dynamic Visual Source Anchoring Guidelines:\n${multiRefNotes}Maintain the exact character identity, outfit, and prop aesthetics shown in the reference images across all panels, with zero text or labels.]\n\n${prompt}`;
                        }
                    }
                }

                const geminiModelPrompt = `${prompt}\n\nIMPORTANT: Do NOT render any text, words, letters, numbers, captions, banners, camera/lens labels, titles, or watermarks anywhere on the image.`;
                const parts = [...imageParts, { text: geminiModelPrompt }];

                const safetySettings = [
                    { category: "HARM_CATEGORY_IMAGE_HATE", threshold: "OFF" },
                    { category: "HARM_CATEGORY_IMAGE_DANGEROUS_CONTENT", threshold: "OFF" },
                    { category: "HARM_CATEGORY_IMAGE_HARASSMENT", threshold: "OFF" },
                    { category: "HARM_CATEGORY_IMAGE_SEXUALLY_EXPLICIT", threshold: "OFF" },
                    { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" }
                ];

                const generationBody = JSON.stringify(
                    useNano3Rest
                        ? {
                              contents: [{ role: 'user', parts }],
                              safetySettings: NANO3_SAFETY_SETTINGS,
                              generationConfig: nano3Config(targetImageSize, resolvedAspectRatio),
                          }
                        : {
                              contents: [{ role: 'user', parts }],
                              safetySettings,
                              generationConfig: {
                                  maxOutputTokens: 8192,
                                  responseModalities: ["TEXT", "IMAGE"],
                                  imageConfig: {
                                      aspectRatio: resolvedAspectRatio,
                                      imageSize: targetImageSize,
                                      personGeneration: "ALLOW_ALL"
                                  }
                              }
                          }
                );

                let b64 = null;
                let result = null;
                const tokenCheck = await getVertexToken().catch(() => null);
                const canUseVertex = Boolean(VERTEX_KEY || apiKey === 'VERTEX_AI_CLIENT' || tokenCheck);
                const studioKey = (apiKey && apiKey !== 'VERTEX_AI_CLIENT') ? apiKey : (process.env.ADMIN_GOOGLE_API_KEY || process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || process.env.VITE_GOOGLE_API_KEY);

                // 1. Primary: Vertex AI global REST for Nano Banana 3, or Vertex AI SDK for Pro/Lite
                if (useNano3Rest) {
                    const nb3Ep = nano3Endpoint(VERTEX_PROJECT_ID, tokenCheck);
                    const maxNb3Attempts = 4;
                    for (let attempt = 1; attempt <= maxNb3Attempts; attempt++) {
                        console.log(`[Avatar Board] [Vertex AI NB3 PRIMARY] Calling ${nb3Ep.url} (attempt ${attempt}/${maxNb3Attempts}, aspectRatio: ${resolvedAspectRatio}, imageSize: ${targetImageSize})`);
                        const nb3Resp = await fetch(nb3Ep.url, {
                            method: 'POST',
                            headers: nb3Ep.headers,
                            body: generationBody,
                            signal: routeController.signal,
                        });
                        const nb3Json = await nb3Resp.json().catch(() => ({}));
                        result = nb3Json;
                        if (nb3Resp.ok) {
                            b64 = nb3Json?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData && !p.thought)?.inlineData?.data || null;
                            break;
                        }
                        console.warn(`[Avatar Board] [Vertex AI NB3] HTTP ${nb3Resp.status} (attempt ${attempt}/${maxNb3Attempts}):`, JSON.stringify(nb3Json).slice(0, 300));
                        if ((nb3Resp.status === 429 || nb3Resp.status === 503) && attempt < maxNb3Attempts && !routeController.signal.aborted) {
                            const waitMs = Math.min(8000, 2000 * Math.pow(2, attempt - 1)) + Math.floor(Math.random() * 500);
                            await new Promise((r) => setTimeout(r, waitMs));
                            continue;
                        }
                        break;
                    }
                } else if (canUseVertex && VERTEX_PROJECT_ID) {
                    try {
                        const authOptions = {};
                        if (VERTEX_KEY) {
                            if (typeof VERTEX_KEY === 'string') authOptions.keyFilename = VERTEX_KEY;
                            else authOptions.credentials = VERTEX_KEY;
                        }
                        const ai = new GoogleGenAI({
                            vertexai: true,
                            project: VERTEX_PROJECT_ID,
                            location: 'global',
                            googleAuthOptions: authOptions
                        });
                        console.log(`[Avatar Board] [Vertex AI SDK PRIMARY] Calling ${activeModel} (location: global, aspectRatio: ${resolvedAspectRatio}, imageSize: ${targetImageSize})`);
                        const sdkResp = await ai.models.generateContent({
                            model: activeModel,
                            contents: [{ role: 'user', parts }],
                            config: {
                                maxOutputTokens: 8192,
                                temperature: 1,
                                topP: 0.95,
                                safetySettings,
                                responseModalities: ['TEXT', 'IMAGE'],
                                imageConfig: {
                                    aspectRatio: resolvedAspectRatio,
                                    imageSize: targetImageSize,
                                    personGeneration: 'ALLOW_ALL'
                                }
                            }
                        });
                        result = sdkResp;
                        b64 = sdkResp?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData?.data || null;
                    } catch (sdkErr) {
                        console.warn(`[Avatar Board] [Vertex AI SDK] ${activeModel} failed (${sdkErr.message}), trying REST endpoint...`);
                    }
                }

                // Helper for direct REST fallback (Vertex AI v1beta1 or Google AI Studio)
                const executeGeneration = async (useVertex) => {
                    let ep = '';
                    const hdrs = { 'Content-Type': 'application/json' };
                    if (useVertex) {
                        const token = await getVertexToken();
                        if (!token) throw new Error('Vertex AI authentication token could not be acquired.');
                        ep = `https://aiplatform.googleapis.com/v1beta1/projects/${VERTEX_PROJECT_ID}/locations/global/publishers/google/models/${activeModel}:generateContent`;
                        hdrs['Authorization'] = `Bearer ${token}`;
                        console.log(`[Avatar Board] [Vertex AI REST] Calling model ${activeModel} (location: global, imageSize: ${targetImageSize})`);
                    } else {
                        if (!studioKey) throw new Error('No Google AI Studio API key configured.');
                        ep = `https://generativelanguage.googleapis.com/v1beta/models/${activeModel}:generateContent?key=${studioKey}`;
                        console.log(`[Avatar Board] [AI Studio FALLBACK] Calling model ${activeModel} (imageSize: ${targetImageSize})`);
                    }

                    const resp = await fetch(ep, {
                        method: 'POST',
                        headers: hdrs,
                        body: generationBody
                    });
                    const resJson = await resp.json().catch(() => ({}));
                    return { ok: resp.ok, status: resp.status, data: resJson };
                };

                // 2. Fallback: Vertex REST -> AI Studio REST if SDK didn't yield inlineData (skip for strict NB3)
                if (!b64 && !useNano3Rest) {
                    if (canUseVertex) {
                        try {
                            const res = await executeGeneration(true);
                            if (res.ok && res.data?.candidates?.[0]?.content?.parts?.some(p => p.inlineData)) {
                                result = res.data;
                            } else {
                                console.warn('[Avatar Board] Vertex AI REST response not successful:', JSON.stringify(res.data).slice(0, 300));
                                if (studioKey) {
                                    console.log('[Avatar Board] Attempting fallback to Google AI Studio...');
                                    const studioRes = await executeGeneration(false);
                                    if (studioRes.ok) result = studioRes.data;
                                    else if (!result) result = res.data;
                                } else if (!result) {
                                    result = res.data;
                                }
                            }
                        } catch (vertexErr) {
                            console.warn('[Avatar Board] Vertex AI REST invocation error:', vertexErr.message);
                            if (studioKey) {
                                const studioRes = await executeGeneration(false);
                                result = studioRes.data;
                            } else if (!result) {
                                throw vertexErr;
                            }
                        }
                    } else if (studioKey) {
                        console.log('[Avatar Board] Vertex credentials not found in env, attempting Google AI Studio...');
                        const studioRes = await executeGeneration(false);
                        result = studioRes.data;
                    }
                }

                if (!result && !b64) {
                    throw new Error("Failed to receive generation response from either Vertex AI or AI Studio.");
                }

                if (!b64 && result?.promptFeedback?.blockReason) {
                    const reason = result.promptFeedback.blockReason;
                    console.error('[Avatar Board] Google API prompt feedback block:', JSON.stringify(result.promptFeedback));
                    if (reason === 'OTHER') {
                        throw new Error("Google API blocked the request (blockReason: OTHER). This is typically caused by a sensitive reference photo, copyright/trademark restrictions, or a celebrity likeness filter.");
                    } else {
                        throw new Error(`Google API safety block: ${reason}. Please try a different reference image or prompt.`);
                    }
                }

                const candidate = result?.candidates?.[0];
                if (!b64 && candidate && candidate.finishReason === 'SAFETY') {
                    throw new Error("SAFETY_REFUSAL: The creative prompt was blocked by safety filters.");
                }

                if (!b64) {
                    b64 = candidate?.content?.parts?.find(p => p.inlineData && (!useNano3Rest || !p.thought))?.inlineData?.data;
                }
                if (!b64) {
                    console.error('[Avatar Board] Google API error response:', JSON.stringify(result));
                    throw new Error(result?.error?.message || "Google API returned no image candidates");
                }

                const buffer = Buffer.from(b64, 'base64');
                const uuid = uuidv4();
                const outputFileName = `outputs/boards/${userId}/${uuid}.png`;
                console.log(`[Avatar Board] Transferring image to Cloudflare R2: ${outputFileName}`);
                r2Url = await storageService.uploadToGCS(buffer, outputFileName, 'image/png');
            } else {
                // Trigger GPT Image 2 image generation (Force official client to prevent OpenRouter proxying)
                const openai = getOpenAIClient(true);
                
                 // Prepend visual likeness/subject description for GPT Image 2 if any reference photo is provided (guided mode only)
                 if (!isRawPrompt && boardType === 'CHARACTER' && (refImageUrl || leftProfileRefUrl || rightProfileRefUrl || wardrobeRefUrl || propRefUrl)) {
                    try {
                        console.log('[Avatar Board] Intercepting gpt-image-2 request to extract character visual details using gpt-4o vision...');
                        
                        const visionPrompt = `Analyze the provided reference images in detail.
- The main face likeness image (and profile images if provided) represents the character's facial likeness, features, and shape.
- The wardrobe image (if provided) represents the clothing style, colors, and textures.
- The prop image (if provided) represents the key prop/accessory design.

Provide a highly detailed, extremely precise, and unified physical description of this character, their facial features, their outfit, and their props. 

Specifically describe:
1. FACIAL LIKENESS: Define their exact face shape, estimated age, ethnicity/skin tone, eye shape/color, eyebrow structure, nose shape, lip thickness, cheekbones, jawline, facial hair (e.g. beard/stubble), hairstyle, hair color/texture, and any distinctive facial features. Be extremely specific so an AI image generator can recreate their face likeness with high accuracy.
2. OUTFIT/WARDROBE: Describe the garment types, colors, materials/textures (e.g., denim, leather, cotton), stitching, fit, footwear, and any logos or details visible.
3. PROPS/ACCESSORIES: Describe any props or objects (e.g., bags, tools, equipment) including their shapes, materials, and colors.

Limit the entire description to under 300 words. Do not refer to the images as "image 1" or "the uploaded photo"; write it as a direct physical description of a person. Focus entirely on absolute visual traits.`;
                        
                        const userContent = [{ type: 'text', text: visionPrompt }];
                        if (refImageUrl) userContent.push({ type: 'image_url', image_url: { url: refImageUrl } });
                        if (leftProfileRefUrl) userContent.push({ type: 'image_url', image_url: { url: leftProfileRefUrl } });
                        if (rightProfileRefUrl) userContent.push({ type: 'image_url', image_url: { url: rightProfileRefUrl } });
                        if (wardrobeRefUrl) userContent.push({ type: 'image_url', image_url: { url: wardrobeRefUrl } });
                        if (propRefUrl) userContent.push({ type: 'image_url', image_url: { url: propRefUrl } });

                        const response = await openai.chat.completions.create({
                            model: 'gpt-4o',
                            messages: [
                                {
                                    role: 'user',
                                    content: userContent
                                }
                            ]
                        });
                        const likenessDescription = response.choices?.[0]?.message?.content || '';
                        console.log(`[Avatar Board] Subject description extracted successfully: "${likenessDescription.substring(0, 100)}..."`);
                        
                        prompt = `The character's physical appearance is as follows:\n${likenessDescription}\n\n${prompt}`;
                        
                        // Replace the generic "Use the uploaded image(s) as the ONLY identity reference." with the specific description reference
                        prompt = prompt.replace(
                            /Use the uploaded image\(s\) as the ONLY identity reference\./gi,
                            'Use the physical appearance details described above as the ONLY identity reference.'
                        );
                    } catch (visionErr) {
                        console.warn('[Avatar Board] Warning: Failed to extract visual likeness via OpenAI Vision:', visionErr.message);
                    }
                } else if (!isRawPrompt && boardType === 'LOCATION' && refImageUrl) {
                    prompt = `[Atmosphere Reference Guidance: Use the architectural mood, lighting, and environmental tone of the attached image as inspiration for the location. Maintain an empty environment with no people and no text.]\n\n${prompt}`;
                } else if (!isRawPrompt && boardType === 'OBJECT' && (propRefUrl || refImageUrl)) {
                    prompt = `[Prop Reference Guidance: Analyze and reproduce the EXACT prop/object from the attached reference image with 100% fidelity (exact shape, colors, materials, and details). Remove all background distractions, hands, and clutter, and present it cleanly isolated on a pure seamless white studio background with soft natural floor shadow and zero text.]\n\n${prompt}`;
                }

                const sizeMap = {
                    '1:1': '1024x1024',
                    '16:9': '1536x1024',
                    '9:16': '1024x1536'
                };
                const gptSize = sizeMap[aspectRatio] || '1024x1024';

                let response;
                if (hasRefImage) {
                    const { toFile } = await import('openai');
                    const orderedRefSpecs = [
                        { url: refImageUrl, name: 'reference.png', label: 'primary reference' },
                        { url: leftProfileRefUrl, name: 'left_profile.png', label: 'left profile' },
                        { url: rightProfileRefUrl, name: 'right_profile.png', label: 'right profile' },
                        { url: wardrobeRefUrl, name: 'wardrobe.png', label: 'wardrobe' },
                        { url: propRefUrl, name: 'prop.png', label: 'prop' },
                    ].filter((spec) => isValidImageUrl(spec.url));

                    const imagesList = [];
                    for (const spec of orderedRefSpecs) {
                        try {
                            const resolved = await resolveImageToBuffer(spec.url);
                            if (resolved?.buffer) {
                                imagesList.push(await toFile(resolved.buffer, spec.name, { type: resolved.mimeType || 'image/png' }));
                            }
                        } catch (e) {
                            console.warn(`[Avatar Board] Failed to add ${spec.label} to OpenAI edit list:`, e.message);
                        }
                    }
                    if (imagesList.length === 0) {
                        throw new Error('Failed to resolve reference image to buffer.');
                    }
                    const imageFile = imagesList[0];

                    console.log(`[Avatar Board] Querying OpenAI ${openaiImageModel} (Edits/Reference)...`);
                    response = await openai.images.edit({
                        model: openaiImageModel,
                        image: imagesList.length > 1 ? imagesList : imageFile,
                        prompt: `${prompt}\n\nIMPORTANT: Do NOT render any text, words, letters, numbers, captions, banners, labels, or watermarks on the image.`,
                        size: gptSize,
                        n: 1
                    });
                } else {
                    console.log(`[Avatar Board] Querying OpenAI ${openaiImageModel} (Generate)...`);
                    response = await openai.images.generate({
                        model: openaiImageModel,
                        prompt: `${prompt}\n\nIMPORTANT: Do NOT render any text, words, letters, numbers, captions, banners, labels, or watermarks on the image.`,
                        quality: 'high',
                        size: gptSize,
                        n: 1
                    });
                }

                let buffer;
                const b64 = response.data?.[0]?.b64_json;
                const dallEUrl = response.data?.[0]?.url;

                if (b64) {
                    console.log(`[Avatar Board] Successfully received Base64 from ${openaiImageModel}...`);
                    buffer = Buffer.from(b64, 'base64');
                } else if (dallEUrl) {
                    console.log(`[Avatar Board] Downloading from OpenAI CDN: ${dallEUrl.slice(0, 100)}...`);
                    const dallEResp = await fetch(dallEUrl);
                    if (!dallEResp.ok) {
                        throw new Error(`Failed to download image from OpenAI CDN: ${dallEResp.statusText}`);
                    }
                    buffer = await dallEResp.buffer();
                } else {
                    throw new Error(`${openaiImageModel} failed to return an image.`);
                }

                const uuid = uuidv4();
                const outputFileName = `outputs/boards/${userId}/${uuid}.png`;
                console.log(`[Avatar Board] Transferring image to Cloudflare R2: ${outputFileName}`);
                r2Url = await storageService.uploadToGCS(buffer, outputFileName, 'image/png');
            }

                    return r2Url;
                },
                {
                    userId,
                    label: `avatar-board:${boardType}:${model}`,
                    signal: routeController.signal,
                }
            );

            // 5. Insert generation details into Supabase database
            const client = supabaseAdmin || supabase;
            if (client) {
                console.log('[Avatar Board] Logging generation details in Supabase...');

                let characterName = '';
                if (boardType === 'CHARACTER') {
                    const name = boardMeta.name || '';
                    const age = boardMeta.age || '';
                    if (name && age) {
                        characterName = `NAME: ${name.toUpperCase()}, AGE: ${age}`;
                    } else if (name) {
                        characterName = `NAME: ${name.toUpperCase()}`;
                    } else {
                        characterName = additionalContext || `${boardType} Target`;
                    }
                } else {
                    const name = boardMeta.name || '';
                    characterName = name ? `${name.toUpperCase()} — ${boardType} Board` : (additionalContext || `${boardType} Target`);
                }

                const { error: dbErr } = await client
                    .from('avatar_generations')
                    .insert({
                        user_id: userId,
                        type: boardType,
                        character_name: characterName,
                        style: 'Reference Board',
                        ref_image_url: refImageUrl || leftProfileRefUrl || rightProfileRefUrl || wardrobeRefUrl || propRefUrl || '',
                        output_url: r2Url,
                        prompt: prompt,
                        metadata: {
                            boardType,
                            additionalContext,
                            model,
                            refImageUrl,
                            leftProfileRefUrl,
                            rightProfileRefUrl,
                            wardrobeRefUrl,
                            propRefUrl
                        }
                    });
                if (dbErr) {
                    console.warn('[Avatar Board] Warning: Failed to write to Supabase log:', dbErr.message);
                }
            }

            settled = true;
            creditsCharged = 0;
            if (!res.headersSent) {
                res.json({
                    success: true,
                    outputUrl: r2Url,
                    prompt: prompt
                });
            }
        } catch (err) {
            console.error('[Avatar generate-board error]:', err.message);
            await ensureBoardRefund();
            if (err?.retryAfter && !res.headersSent) {
                res.setHeader('Retry-After', String(err.retryAfter));
            }
            if (timedOut && !res.headersSent) {
                settled = true;
                return res.status(504).json({
                    error: 'Character sheet generation timed out. Your Shorts credits were refunded automatically — please retry.',
                    code: 'generation_timeout',
                });
            }
            if (!res.headersSent) {
                settled = true;
                res.status(err.status || 500).json({ error: err.message });
            }
        } finally {
            clearTimeout(timeoutHandle);
            res.off('close', onClientClose);
        }
    });

    // ── AI Influencer (Higgsfield higgsfield/ai-influencer) ────────────────────
    const AI_INFLUENCER_TIERS = new Set([
        'normal', 'freak', 'total',
        'insects', 'frogs', 'cats', 'dogs', 'capybaras', 'birds'
    ]);
    const AI_INFLUENCER_HUMAN_TIERS = new Set(['normal', 'freak', 'total']);
    let aiInfluencerOptionsCache = { data: null, fetchedAt: 0 };
    const AI_INFLUENCER_CACHE_TTL_MS = 10 * 60 * 1000;

    /**
     * GET /api/ai-influencer/options
     * Proxies and caches the live Higgsfield AI Influencer appearance catalog
     */
    router.get('/ai-influencer/options', async (req, res) => {
        try {
            const forceRefresh = req.query?.refresh === '1';
            const now = Date.now();
            if (
                !forceRefresh &&
                aiInfluencerOptionsCache.data &&
                now - aiInfluencerOptionsCache.fetchedAt < AI_INFLUENCER_CACHE_TTL_MS
            ) {
                return res.json({ success: true, ...aiInfluencerOptionsCache.data });
            }

            const hfCredentials = process.env.HF_CREDENTIALS || process.env.HF_KEY || '';
            const headers = { Accept: 'application/json' };
            if (hfCredentials) {
                headers['Authorization'] = `Key ${hfCredentials}`;
            }

            const resp = await fetch('https://api.higgsfield.ai/models/higgsfield/ai-influencer/options', {
                method: 'GET',
                headers,
                signal: AbortSignal.timeout(15000),
            });
            if (!resp.ok) {
                const errText = await resp.text().catch(() => '');
                throw new Error(`Higgsfield options unavailable (${resp.status}): ${errText.slice(0, 200)}`);
            }
            const data = await resp.json();
            aiInfluencerOptionsCache = { data, fetchedAt: now };
            return res.json({ success: true, ...data });
        } catch (err) {
            console.error('[AI Influencer options error]:', err.message);
            if (aiInfluencerOptionsCache.data) {
                return res.json({ success: true, stale: true, ...aiInfluencerOptionsCache.data });
            }
            return res.status(502).json({ error: err.message || 'Failed to load AI Influencer options.' });
        }
    });

    /**
     * POST /api/ai-influencer/generate
     * Generates one 2K 16:9 AI Influencer character reference sheet via higgsfield/ai-influencer
     */
    router.post('/ai-influencer/generate', utilityAuth, async (req, res) => {
        const userId = req.utilityUser?.id || req.body?.userId;
        let creditsCharged = 0;
        let aiRefundedOnce = false;
        let aiSettled = false;
        const aiController = new AbortController();
        let aiTimedOut = false;
        const aiTimeoutHandle = setTimeout(() => {
            aiTimedOut = true;
            aiController.abort(new Error('AI Influencer generation timed out after 200s'));
        }, 200000);
        const REQUIRED_CREDITS = 1;

        const ensureAiRefund = async () => {
            if (aiRefundedOnce || creditsCharged <= 0 || !userId) return;
            aiRefundedOnce = true;
            const amount = creditsCharged;
            creditsCharged = 0;
            try {
                if (typeof refundCredits === 'function') {
                    await refundCredits(userId, amount, 'ai_influencer_refund');
                } else if (typeof consumeCredits === 'function') {
                    await consumeCredits(userId, -amount, 'ai_influencer_refund');
                }
            } catch (refErr) {
                console.warn('[AI Influencer] Refund failed:', refErr.message);
            }
        };

        const onAiClientClose = () => {
            if (!aiSettled && !res.writableFinished) {
                console.warn(`[AI Influencer] Client disconnected/cancelled before completion for user ${userId}`);
                aiController.abort(new Error('Client cancelled AI Influencer generation'));
                ensureAiRefund().catch(() => {});
            }
        };
        res.on('close', onAiClientClose);

        try {
            if (!userId) {
                return res.status(401).json({ error: 'User must be authenticated to generate.' });
            }

            const requestedEngine = String(req.body?.engine || req.body?.model || NANO_3).trim().toLowerCase();
            const useNano3Influencer = requestedEngine === NANO_3 || isNanoBanana3Model(requestedEngine);

            const hfCredentials = process.env.HF_CREDENTIALS || process.env.HF_KEY;
            if (!useNano3Influencer && !hfCredentials) {
                return res.status(503).json({
                    error: 'Higgsfield credentials (HF_CREDENTIALS / HF_KEY) are not configured on the server.',
                });
            }

            const rawTier = String(req.body?.tier || 'normal').trim().toLowerCase();
            if (!AI_INFLUENCER_TIERS.has(rawTier)) {
                return res.status(400).json({ error: `Invalid character tier "${rawTier}".` });
            }
            const isHuman = AI_INFLUENCER_HUMAN_TIERS.has(rawTier);

            const brief = String(req.body?.brief || '').trim().slice(0, 4000);

            // Parse optional seed (1..1000000 or null)
            let seed = null;
            if (req.body?.seed !== null && req.body?.seed !== undefined && req.body?.seed !== '') {
                const parsedSeed = Number(req.body.seed);
                if (Number.isInteger(parsedSeed) && parsedSeed >= 1 && parsedSeed <= 1000000) {
                    seed = parsedSeed;
                }
            }

            // Variation index: human tiers require 0; animal tiers accept 0..2147483647
            let variation_index = 0;
            if (!isHuman && req.body?.variation_index !== undefined && req.body?.variation_index !== null) {
                const parsedIdx = Number(req.body.variation_index);
                if (Number.isInteger(parsedIdx) && parsedIdx >= 0 && parsedIdx <= 2147483647) {
                    variation_index = parsedIdx;
                }
            }

            // Animal body_color (#RRGGBB) — human tiers require null
            let body_color = null;
            if (!isHuman && typeof req.body?.body_color === 'string') {
                const trimmedColor = req.body.body_color.trim();
                if (/^#[0-9a-fA-F]{6}$/.test(trimmedColor)) {
                    body_color = trimmedColor;
                }
            }

            // Insect pinned_species (1..64 chars) — only supported for tier === 'insects'
            let pinned_species = null;
            if (rawTier === 'insects' && typeof req.body?.pinned_species === 'string') {
                const trimmedSpecies = req.body.pinned_species.trim().slice(0, 64);
                if (trimmedSpecies.length >= 1) {
                    pinned_species = trimmedSpecies;
                }
            }

            // Sanitize selection object (max 18 categories, non-empty string arrays)
            const selection = {};
            if (req.body?.selection && typeof req.body.selection === 'object' && !Array.isArray(req.body.selection)) {
                const entries = Object.entries(req.body.selection).slice(0, 18);
                for (const [catKey, vals] of entries) {
                    if (!catKey || !Array.isArray(vals)) continue;
                    const cleanVals = vals
                        .map((v) => String(v || '').trim())
                        .filter(Boolean);
                    if (cleanVals.length > 0) {
                        selection[catKey] = cleanVals;
                    }
                }
            }

            // Helper to upload data URLs to R2 or pass through public http(s) URLs
            const resolvePublicImageUrl = async (src, folderTag) => {
                if (!src || typeof src !== 'string') return null;
                const trimmed = src.trim();
                if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return null;
                if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 2083);
                const resolved = await resolveImageToBuffer(trimmed);
                if (!resolved) return null;
                const ext = resolved.mimeType?.includes('jpeg') ? 'jpg' : resolved.mimeType?.includes('webp') ? 'webp' : 'png';
                const key = `ai-influencer/${userId}/${folderTag}_${uuidv4()}.${ext}`;
                return await storageService.uploadToGCS(resolved.buffer, key, resolved.mimeType || 'image/png');
            };

            // Charge credits before external inference
            console.log(`[AI Influencer] Consuming ${REQUIRED_CREDITS} credits for user: ${userId} (tier: ${rawTier})`);
            await consumeCredits(userId, REQUIRED_CREDITS, 'ai_influencer_sheet');
            creditsCharged = REQUIRED_CREDITS;

            const image_url = await resolvePublicImageUrl(req.body?.image_url, 'identity');
            const rawItems = Array.isArray(req.body?.item_image_urls) ? req.body.item_image_urls.slice(0, 3) : [];
            const item_image_urls = [];
            for (let i = 0; i < rawItems.length; i++) {
                const url = await resolvePublicImageUrl(rawItems[i], `item_${i + 1}`);
                if (url) item_image_urls.push(url);
            }

            const inputPayload = {
                seed,
                tier: rawTier,
                brief,
                image_url,
                selection,
                body_color,
                pinned_species,
                trait_variants: null,
                item_image_urls,
                variation_index,
            };

            const r2Url = await activeImageQueue.run(
                async () => {
                    if (useNano3Influencer) {
                        const token = await getVertexToken().catch(() => null);
                        const ep = nano3Endpoint(VERTEX_PROJECT_ID, token);
                        const parts = [];
                        const refList = [image_url, ...item_image_urls].filter(Boolean);
                        for (const refSrc of refList) {
                            try {
                                const resolved = await resolveImageToBuffer(refSrc);
                                if (resolved?.buffer) {
                                    parts.push({
                                        inlineData: {
                                            mimeType: resolved.mimeType || 'image/png',
                                            data: resolved.buffer.toString('base64'),
                                        },
                                    });
                                }
                            } catch (refErr) {
                                console.warn('[AI Influencer NB3] Failed to resolve ref image:', refErr.message);
                            }
                        }
                        const traitsDesc = Object.entries(selection || {})
                            .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
                            .filter(Boolean)
                            .join('; ');
                        const sheetPrompt = [
                            `Create a clean 16:9 2K photorealistic character turnaround reference sheet (front portrait, 3/4 view, side profile, and full-body outfit view on a neutral studio cyclorama backdrop).`,
                            `Category/Tier: ${rawTier}.`,
                            pinned_species ? `Species: ${pinned_species}.` : '',
                            body_color ? `Primary body color: ${body_color}.` : '',
                            traitsDesc ? `Selected traits: ${traitsDesc}.` : '',
                            brief ? `Creative brief: ${brief}.` : '',
                            image_url ? 'Preserve the exact facial likeness and identity of the first reference photo across every angle.' : '',
                            item_image_urls.length > 0 ? 'Incorporate the exact wardrobe/accessory items from the additional reference photos.' : '',
                            'Strictly NO text, NO words, NO labels, NO watermarks anywhere on the image.',
                        ].filter(Boolean).join(' ');
                        parts.push({ text: sheetPrompt });

                        console.log(`[AI Influencer] Calling Nano Banana 3 (${NANO_3}) (tier: ${rawTier}, refs: ${refList.length})...`);
                        const nb3Resp = await fetch(ep.url, {
                            method: 'POST',
                            headers: ep.headers,
                            signal: aiController.signal,
                            body: JSON.stringify({
                                contents: [{ role: 'user', parts }],
                                safetySettings: NANO3_SAFETY_SETTINGS,
                                generationConfig: nano3Config('2K', '16:9'),
                            }),
                        });
                        const nb3Json = await nb3Resp.json().catch(() => ({}));
                        if (!nb3Resp.ok) {
                            throw new Error(nb3Json?.error?.message || `Nano Banana 3 failed (${nb3Resp.status})`);
                        }
                        const nb3B64 = nb3Json?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData && !p.thought)?.inlineData?.data;
                        if (!nb3B64) {
                            throw new Error('Nano Banana 3 returned no image.');
                        }
                        const imgBuffer = Buffer.from(nb3B64, 'base64');
                        const outputKey = `outputs/ai-influencer/${userId}/${uuidv4()}.jpg`;
                        console.log(`[AI Influencer] Uploading NB3 2K sheet to R2: ${outputKey}`);
                        return await storageService.uploadToGCS(imgBuffer, outputKey, 'image/jpeg');
                    }

                    const { config: hfConfig, higgsfield } = await import('@higgsfield/client/v2');
                    hfConfig({
                        credentials: hfCredentials,
                        baseURL: 'https://api.higgsfield.ai',
                    });

                    console.log(`[AI Influencer] Calling higgsfield/ai-influencer (tier: ${rawTier}, items: ${item_image_urls.length}, identity: ${Boolean(image_url)})...`);
                    const hfResult = await higgsfield.subscribe('higgsfield/ai-influencer', {
                        input: inputPayload,
                        withPolling: true,
                    });

                    const outUrl =
                        hfResult?.images?.[0]?.url ||
                        (typeof hfResult?.images?.[0] === 'string' ? hfResult.images[0] : '') ||
                        hfResult?.result?.images?.[0]?.url ||
                        hfResult?.data?.images?.[0]?.url ||
                        '';

                    if (!outUrl) {
                        console.error('[AI Influencer] Unexpected Higgsfield response:', JSON.stringify(hfResult).slice(0, 400));
                        throw new Error('AI Influencer returned no image.');
                    }

                    const imgResp = await fetch(outUrl, { signal: aiController.signal });
                    if (!imgResp.ok) {
                        throw new Error(`Failed to download AI Influencer sheet (${imgResp.status}).`);
                    }
                    const imgBuffer = await imgResp.buffer();
                    const outputKey = `outputs/ai-influencer/${userId}/${uuidv4()}.png`;
                    console.log(`[AI Influencer] Uploading 2K sheet to R2: ${outputKey}`);
                    return await storageService.uploadToGCS(imgBuffer, outputKey, 'image/png');
                },
                {
                    userId,
                    label: `ai-influencer:${rawTier}`,
                    signal: aiController.signal,
                }
            );

            // Log generation in Supabase avatar_generations for History drawer
            const client = supabaseAdmin || supabase;
            if (client) {
                const labelName = String(req.body?.characterName || '').trim() || `AI Influencer (${rawTier})`;
                const { error: dbErr } = await client.from('avatar_generations').insert({
                    user_id: userId,
                    type: 'AI_INFLUENCER',
                    character_name: labelName,
                    style: `AI Influencer · ${rawTier}`,
                    ref_image_url: image_url || item_image_urls[0] || '',
                    output_url: r2Url,
                    prompt: brief || `AI Influencer ${rawTier} sheet`,
                    metadata: {
                        model: useNano3Influencer ? NANO_3 : 'higgsfield/ai-influencer',
                        tier: rawTier,
                        seed,
                        variation_index,
                        body_color,
                        pinned_species,
                        selection,
                        image_url,
                        item_image_urls,
                    },
                });
                if (dbErr) {
                    console.warn('[AI Influencer] Supabase log warning:', dbErr.message);
                }
            }

            aiSettled = true;
            creditsCharged = 0;
            if (!res.headersSent) {
                return res.json({
                    success: true,
                    outputUrl: r2Url,
                    tier: rawTier,
                    seed,
                    variation_index,
                });
            }
        } catch (err) {
            console.error('[AI Influencer generate error]:', err.message);
            await ensureAiRefund();
            if (err?.retryAfter && !res.headersSent) {
                res.setHeader('Retry-After', String(err.retryAfter));
            }
            if (aiTimedOut && !res.headersSent) {
                aiSettled = true;
                return res.status(504).json({
                    error: 'AI Influencer generation timed out. Your Shorts credits were refunded automatically — please retry.',
                    code: 'generation_timeout',
                });
            }
            if (!res.headersSent) {
                aiSettled = true;
                return res.status(err.status || 500).json({ error: err.message || 'AI Influencer generation failed.' });
            }
        } finally {
            clearTimeout(aiTimeoutHandle);
            res.off('close', onAiClientClose);
        }
    });

    return router;
}
