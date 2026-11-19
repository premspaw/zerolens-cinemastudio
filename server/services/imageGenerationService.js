/**
 * Unified image generation service supporting Google Vertex AI / AI Studio
 * (Nano Banana 2.1, Nano Banana 2 Lite, Nano Banana Pro, Imagen 3) and OpenAI
 * (GPT Image 2.5 Sunburst / Flare / GPT Image 2) with bounded upstream timeouts,
 * parallel reference resolution, and cooperative request abort handling.
 */
export function createImageGenerationService(deps) {
    const {
        GoogleGenAI,
        Jimp,
        fetchAllowedProxyResource,
        getOpenAIClient,
        resolveGoogleApiKey,
        getVertexToken,
        VERTEX_KEY,
        VERTEX_PROJECT_ID,
        VERTEX_LOCATION,
        resolveImageForGemini,
        resolveFrameUri,
        handleKling,
        handleKieVeo,
        uploadImageToSupabase,
    } = deps;

    function createUpstreamSignal(parentSignal, timeoutMs = 45000) {
        const timeoutSignal = AbortSignal.timeout(timeoutMs);
        if (!parentSignal) return timeoutSignal;
        if (typeof AbortSignal.any === 'function') {
            return AbortSignal.any([parentSignal, timeoutSignal]);
        }
        const controller = new AbortController();
        const onParentAbort = () => controller.abort(parentSignal.reason);
        const onTimeoutAbort = () => controller.abort(timeoutSignal.reason);
        if (parentSignal.aborted) {
            controller.abort(parentSignal.reason);
        } else {
            parentSignal.addEventListener('abort', onParentAbort, { once: true });
            timeoutSignal.addEventListener('abort', onTimeoutAbort, { once: true });
        }
        return controller.signal;
    }

    function sanitizeAIStudioPayload(restPayload, studioModel) {
        const cleanImageConfig = { ...(restPayload?.generationConfig?.imageConfig || {}) };
        delete cleanImageConfig.outputMimeType;
        delete cleanImageConfig.personGeneration;
        const nextGenConfig = {
            ...restPayload?.generationConfig,
            imageConfig: cleanImageConfig,
        };
        if (String(studioModel || '').includes('2.5')) {
            delete nextGenConfig.thinkingConfig;
        }
        return {
            ...restPayload,
            generationConfig: nextGenConfig,
        };
    }

    async function resolveImageToBuffer(imgSrcInput) {
        if (!imgSrcInput) return null;

        let imgSrc = imgSrcInput;
        while (imgSrc && typeof imgSrc === 'object') {
            imgSrc = imgSrc.url || imgSrc.data || imgSrc.dataUrl || imgSrc.imageUrl || '';
        }
        if (!imgSrc || typeof imgSrc !== 'string') return null;

        if (imgSrc.startsWith('//')) imgSrc = `https:${imgSrc}`;

        if (imgSrc.startsWith('http://') || imgSrc.startsWith('https://')) {
            const { buffer, contentType: mimeType } = await fetchAllowedProxyResource(imgSrc, {
                maxBytes: 25 * 1024 * 1024,
            });
            return { buffer, mimeType };
        }

        if (imgSrc.startsWith('data:')) {
            const [header, b64] = imgSrc.split(',');
            const mimeType = header.match(/:(.*?);/)?.[1] || 'image/png';
            return { buffer: Buffer.from(b64, 'base64'), mimeType };
        }

        return { buffer: Buffer.from(imgSrc, 'base64'), mimeType: 'image/png' };
    }

    async function handleOpenAI(req, res) {
        try {
            const {
                model,
                prompt,
                quality,
                size,
                image,
                secondImage,
                referenceImages = [],
                userId,
                folder = 'generated',
                output_format,
                format,
                output_compression,
                background,
                moderation,
            } = req.body;

            const openai = getOpenAIClient(true);
            const targetModel = model || 'gpt-image-2.6-sunburst';
            const modelLower = targetModel.toLowerCase();
            const isEdit = !!image || (Array.isArray(referenceImages) && referenceImages.length > 0);

            const rawFormat = String(output_format || format || 'png').toLowerCase();
            const finalFormat =
                rawFormat === 'jpg'
                    ? 'jpeg'
                    : ['png', 'jpeg', 'webp', 'gif'].includes(rawFormat)
                    ? rawFormat
                    : 'png';

            let finalQuality = 'auto';
            if (quality) {
                const qLower = String(quality).toLowerCase();
                if (['low', 'medium', 'high', 'xhigh', 'max', 'auto'].includes(qLower)) {
                    finalQuality = qLower;
                } else if (qLower === 'extra') {
                    finalQuality = 'xhigh';
                } else if (qLower === 'hd' || qLower === '2k') {
                    finalQuality = 'xhigh';
                } else if (qLower === '4k') {
                    finalQuality = 'max';
                } else if (qLower === 'sd') {
                    finalQuality = 'low';
                }
            }

            let finalBackground = null;
            if (background) {
                const bgLower = String(background).toLowerCase();
                if (['transparent', 'opaque', 'auto'].includes(bgLower)) {
                    finalBackground = bgLower === 'transparent' && finalFormat === 'jpeg' ? 'opaque' : bgLower;
                }
            }

            let finalSize = size || '1024x1024';
            if (finalSize === '1792x1024') finalSize = '1536x1024';
            if (finalSize === '1024x1792') finalSize = '1024x1536';
            if (finalFormat === 'gif') {
                // OpenAI lays out GIF frames onto a sprite sheet; fixed 1024+ sizes exceed the sheet pixel budget
                finalSize = 'auto';
            }

            const reqSignal = req?._generationSignal || null;
            if (reqSignal?.aborted) {
                return res.status(499).json({ error: 'Image generation cancelled.', code: 'generation_cancelled' });
            }

            let response;
            if (isEdit) {
                const { toFile } = await import('openai');

                const rawRefs = [
                    ...(image ? [image] : []),
                    ...(secondImage ? [secondImage] : []),
                    ...(Array.isArray(referenceImages) ? referenceImages : []),
                ];
                const allRefs = Array.from(new Set(rawRefs.filter(Boolean)));

                const resolvedFiles = await Promise.all(
                    allRefs.map(async (refItem, i) => {
                        try {
                            const resolved = await resolveImageToBuffer(refItem);
                            if (resolved) {
                                const refMime = resolved.mimeType || 'image/png';
                                const refExt = refMime.split('/')[1]?.split(';')[0] || 'png';
                                return await toFile(resolved.buffer, `ref_${i + 1}.${refExt}`, {
                                    type: refMime,
                                });
                            }
                        } catch (rErr) {
                            console.warn(`[handleOpenAI] Warning: Failed to resolve ref image ${i + 1}:`, rErr.message);
                        }
                        return null;
                    })
                );
                const imagesList = resolvedFiles.filter(Boolean);

                if (imagesList.length === 0) {
                    throw new Error('Failed to resolve any reference image to valid buffers.');
                }

                const isGPTImage =
                    modelLower.includes('gpt-image') ||
                    modelLower.includes('sunburst') ||
                    modelLower.includes('flare') ||
                    modelLower.includes('gpt-5');

                const editParams = {
                    model: targetModel,
                    image: isGPTImage && imagesList.length > 1 ? imagesList : imagesList[0],
                    prompt,
                    n: 1,
                    size: finalSize,
                    output_format: finalFormat,
                    ...((finalFormat === 'jpeg' || finalFormat === 'webp') && output_compression !== undefined
                        ? { output_compression: Number(output_compression) }
                        : {}),
                    ...(finalBackground ? { background: finalBackground } : {}),
                    ...(moderation ? { moderation } : {}),
                };

                if (isGPTImage && finalQuality) {
                    editParams.quality = finalQuality;
                }

                console.log(`[handleOpenAI] Dispatching edit with model: ${targetModel}, images: ${imagesList.length}, size: ${finalSize}, quality: ${finalQuality}, format: ${finalFormat}, bg: ${finalBackground || 'default'}`);
                response = await openai.images.edit(editParams, { signal: createUpstreamSignal(reqSignal, 130000) });
            } else {
                const genParams = {
                    model: targetModel,
                    prompt,
                    quality: finalQuality,
                    size: finalSize,
                    n: 1,
                    output_format: finalFormat,
                    ...((finalFormat === 'jpeg' || finalFormat === 'webp') && output_compression !== undefined
                        ? { output_compression: Number(output_compression) }
                        : {}),
                    ...(finalBackground ? { background: finalBackground } : {}),
                    ...(moderation ? { moderation } : {}),
                };

                console.log(`[handleOpenAI] Dispatching generation with model: ${targetModel}, size: ${finalSize}, quality: ${finalQuality}, format: ${finalFormat}, bg: ${finalBackground || 'default'}`);
                response = await openai.images.generate(genParams, { signal: createUpstreamSignal(reqSignal, 130000) });
            }

            let imageBuffer;
            const b64 = response.data?.[0]?.b64_json;
            const tempUrl = response.data?.[0]?.url;

            if (b64) {
                imageBuffer = Buffer.from(b64, 'base64');
            } else if (tempUrl) {
                const imageResp = await fetch(tempUrl, { signal: createUpstreamSignal(reqSignal, 30000) });
                if (!imageResp.ok) {
                    throw new Error(`Failed to download image from OpenAI: ${imageResp.statusText}`);
                }
                imageBuffer = Buffer.from(await imageResp.arrayBuffer());
            } else {
                throw new Error('OpenAI API returned no image candidates');
            }

            let aspectRatio = '1:1';
            if (finalSize === '1536x1024' || finalSize === '1792x1024') aspectRatio = '16:9';
            else if (finalSize === '1024x1536' || finalSize === '1024x1792') aspectRatio = '9:16';

            const mimeMap = {
                jpeg: 'image/jpeg',
                webp: 'image/webp',
                gif: 'image/gif',
                png: 'image/png',
            };
            const uploadMimeType = mimeMap[finalFormat] || 'image/png';

            const isGrid = !!req.body.isGrid;
            const extraMetadata = isGrid ? { isGrid: true } : {};
            const url = await uploadImageToSupabase(
                imageBuffer,
                userId,
                uploadMimeType,
                undefined,
                folder,
                aspectRatio,
                prompt || '',
                targetModel,
                extraMetadata
            );

            res.json({
                url,
                ...(req._fallbackTriggered
                    ? {
                          fallbackTriggered: true,
                          provider: 'openai-fallback',
                          diagnostics: req._fallbackDiagnostics,
                      }
                    : {}),
            });
        } catch (error) {
            console.error('[handleOpenAI Error]:', error.message);

            if (error?.code === 'moderation_blocked' || (error?.status === 400 && error.message?.includes('moderation'))) {
                const moderationDetails = error.error?.moderation_details;
                const categories = moderationDetails?.categories ?? [];
                const stage = moderationDetails?.moderation_stage;

                let hint = 'This prompt could not be completed because it did not meet safety requirements.';
                if (categories.includes('harassment')) {
                    hint = 'Try removing abusive or targeting language and focus on neutral visual descriptions instead.';
                } else if (stage === 'input') {
                    hint = 'Try revising the prompt or input reference images and submit the request again.';
                } else if (stage === 'output') {
                    hint = 'The generated image was blocked by safety checks. Try slightly adjusting your prompt and generating again.';
                }
                return res.status(400).json({ error: hint, code: 'moderation_blocked', moderation_details: moderationDetails });
            }

            res.status(500).json({ error: error.message });
        }
    }

    async function handleGoogle(req, res) {
        try {
            const {
                model,
                modelEngine,
                prompt,
                systemInstruction,
                systemPrompt,
                negativePrompt,
                negative_prompt,
                aspect_ratio,
                aspectRatio,
                userId,
                firstFrame,
                referenceImages = [],
                quality,
                resolution,
                imageSize,
                size,
                folder,
                projectId,
                pipeline,
                storyId,
                assetRole,
                assetTitle,
                characterId,
                beatId,
                locationId,
            } = req.body;
            const resolvedSystemInstruction = systemInstruction || systemPrompt || '';
            const targetModel = model || modelEngine;
            const modelLower = (targetModel || '').toLowerCase();
            const isGeminiImage = modelLower.includes('gemini') || modelLower.includes('banana') || modelLower.includes('nb2');
            const apiKey = await resolveGoogleApiKey(req, userId, !isGeminiImage);
            if (targetModel?.includes('kling')) {
                return await handleKling(req, res);
            }
            if (req.body.provider === 'kie') {
                return await handleKieVeo(req, res);
            }

            const isVeo = targetModel === 'veo' || targetModel === 'veo-fast' || targetModel?.includes('veo-3.1') || targetModel?.includes('veo3');

            if (isVeo) {
                const token = await getVertexToken();
                const endpoint = token
                    ? `https://${VERTEX_LOCATION}-aiplatform.googleapis.com/v1/projects/${VERTEX_PROJECT_ID}/locations/${VERTEX_LOCATION}/publishers/google/models/${targetModel}:predictLongRunning`
                    : `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:predictLongRunning?key=${apiKey}`;

                const headers = { 'Content-Type': 'application/json' };
                if (token) headers['Authorization'] = `Bearer ${token}`;

                const resp = await fetch(endpoint, {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({
                        instances: [{ prompt, image: await resolveFrameUri(firstFrame) }],
                        parameters: { aspectRatio: aspect_ratio || aspectRatio || '16:9' },
                    }),
                });
                const op = await resp.json();
                res.json(op);
                return;
            }

            let activeModel = 'gemini-nano-banana-2.1';
            const requestedLower = (model || '').toLowerCase();
            if (requestedLower.includes('lite') || requestedLower === 'gemini-3.1-flash-lite-image' || requestedLower === 'gemini-3.1-flash-lite') {
                activeModel = 'gemini-3.1-flash-lite-image';
            } else if (requestedLower.includes('pro') || requestedLower.includes('gemini-3-pro')) {
                activeModel = 'gemini-3-pro-image-preview';
            }

            let compiledPrompt = prompt || '';
            const neg = negativePrompt || negative_prompt;
            if (neg) {
                compiledPrompt += ` [Avoid including: ${neg}]`;
            }

            const activeRatio = aspect_ratio || aspectRatio || 'auto';
            const validRatios = ['auto', '1:1', '16:9', '9:16', '3:4', '4:3'];
            const mappedRatio = validRatios.includes(activeRatio) ? activeRatio : '1:1';

            let finalImageSize = '1K';
            const isLiteOrOpenModel =
                requestedLower === 'nano-banana-2-lite' ||
                requestedLower === 'nb2-lite' ||
                requestedLower === 'gemini-3.1-flash-lite' ||
                requestedLower === 'gemini-3.1-flash-lite-image' ||
                requestedLower === 'nano-banana-2-open' ||
                requestedLower === 'nb2-open';
            if (!isLiteOrOpenModel) {
                const sizeVal = (imageSize || resolution || quality || size || '').toUpperCase();
                if (sizeVal.includes('2K') || sizeVal.includes('2048')) {
                    finalImageSize = '2K';
                } else if (sizeVal.includes('4K') || sizeVal.includes('4096')) {
                    finalImageSize = '4K';
                } else if (sizeVal.includes('512')) {
                    finalImageSize = '512';
                } else if (sizeVal.includes('1K') || sizeVal.includes('1024')) {
                    finalImageSize = '1K';
                }
            }

            const ratioPhraseMap = {
                '16:9': 'wide landscape 16:9 aspect ratio',
                '9:16': 'tall portrait 9:16 aspect ratio',
                '3:4': 'portrait 3:4 aspect ratio',
                '4:3': 'landscape 4:3 aspect ratio',
                '1:1': 'square 1:1 aspect ratio',
            };
            const ratioHint = ratioPhraseMap[mappedRatio] || '';
            const promptWithHint = ratioHint ? `${compiledPrompt}. Compose image in ${ratioHint}.` : compiledPrompt;

            const safetyConfig = [
                { category: 'HARM_CATEGORY_IMAGE_HATE', threshold: 'OFF' },
                { category: 'HARM_CATEGORY_IMAGE_DANGEROUS_CONTENT', threshold: 'OFF' },
                { category: 'HARM_CATEGORY_IMAGE_HARASSMENT', threshold: 'OFF' },
                { category: 'HARM_CATEGORY_IMAGE_SEXUALLY_EXPLICIT', threshold: 'OFF' },
                { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
                { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
                { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
                { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
            ];

            const reqSignal = req?._generationSignal || null;
            if (reqSignal?.aborted) {
                return res.status(499).json({ error: 'Image generation cancelled.', code: 'generation_cancelled' });
            }

            const resolvedRefParts = [];
            if (referenceImages && referenceImages.length > 0) {
                const resolvedItems = await Promise.all(
                    referenceImages.map((imgUrl) => resolveImageForGemini(imgUrl))
                );
                for (const resolved of resolvedItems) {
                    if (!resolved) continue;
                    if (resolved.fileData) {
                        resolvedRefParts.push(resolved);
                    } else if (resolved.type === 'inline' && resolved.data) {
                        resolvedRefParts.push({
                            inlineData: {
                                mimeType: resolved.mimeType,
                                data: resolved.data,
                            },
                        });
                    }
                }
            }
            const sharedParts = [...resolvedRefParts, { text: promptWithHint }];

            if (reqSignal?.aborted) {
                return res.status(499).json({ error: 'Image generation cancelled.', code: 'generation_cancelled' });
            }

            let b64 = null;
            let success = false;
            const token = await getVertexToken();
            let lastVertexError = null;
            let lastStudioError = null;

            // --- Option A: Vertex AI SDK PRIMARY ---
            if ((VERTEX_KEY || apiKey === 'VERTEX_AI_CLIENT' || token) && !reqSignal?.aborted) {
                try {
                    const authOptions = {};
                    if (VERTEX_KEY) {
                        if (typeof VERTEX_KEY === 'string') {
                            authOptions.keyFilename = VERTEX_KEY;
                        } else {
                            authOptions.credentials = VERTEX_KEY;
                        }
                    }
                    const vertexLoc = 'global';
                    const ai = new GoogleGenAI({
                        vertexai: true,
                        project: VERTEX_PROJECT_ID,
                        location: vertexLoc,
                        googleAuthOptions: authOptions,
                    });
                    console.log(`[handleGoogle] [Vertex AI SDK PRIMARY] Calling model ${activeModel} (project: ${VERTEX_PROJECT_ID}, location: ${vertexLoc}, size: ${finalImageSize})`);

                    const response = await ai.models.generateContent({
                        model: activeModel,
                        contents: [{ role: 'user', parts: sharedParts }],
                        config: {
                            abortSignal: createUpstreamSignal(reqSignal, 95000),
                            ...(resolvedSystemInstruction ? { systemInstruction: resolvedSystemInstruction } : {}),
                            maxOutputTokens: 8192,
                            temperature: 1,
                            topP: 0.95,
                            safetySettings: safetyConfig,
                            responseModalities: ['TEXT', 'IMAGE'],
                            imageConfig: {
                                aspectRatio: mappedRatio,
                                imageSize: finalImageSize,
                                outputMimeType: 'image/jpeg',
                                personGeneration: 'ALLOW_ALL',
                            },
                        },
                    });

                    const candidate = response.candidates?.[0];
                    if (candidate && candidate.finishReason === 'SAFETY') {
                        throw new Error('SAFETY_REFUSAL: The creative prompt was blocked by safety filters.');
                    }

                    const fallbackB64 = candidate?.content?.parts?.find((p) => p.inlineData)?.inlineData?.data;
                    if (!fallbackB64) {
                        throw new Error(`Vertex AI GenAI SDK returned no image candidates. finishReason: ${candidate?.finishReason}`);
                    }

                    b64 = fallbackB64;
                    success = true;
                    console.log(`[handleGoogle] [Vertex AI SDK PRIMARY] Image generated successfully (${b64.length} base64 chars, resolution: ${finalImageSize})`);
                } catch (vErr) {
                    lastVertexError = vErr.message;
                    console.warn(`[handleGoogle] [Vertex AI SDK] Failed: ${vErr.message}. Trying direct REST generateContent fallback...`);
                }
            }

            // --- Option B: Fast REST Fallback (gemini-2.5-flash-image on Vertex AI, then AI Studio) ---
            if (!success && !reqSignal?.aborted) {
                try {
                    const restPayload = {
                        ...(resolvedSystemInstruction ? { systemInstruction: { parts: [{ text: resolvedSystemInstruction }] } } : {}),
                        contents: [{ role: 'user', parts: sharedParts }],
                        safetySettings: safetyConfig,
                        generationConfig: {
                            maxOutputTokens: 8192,
                            responseModalities: ['TEXT', 'IMAGE'],
                            imageConfig: {
                                aspectRatio: mappedRatio,
                                outputMimeType: 'image/jpeg',
                                personGeneration: 'ALLOW_ALL',
                            },
                        },
                    };

                    const systemKey =
                        process.env.ADMIN_GOOGLE_API_KEY ||
                        process.env.GOOGLE_API_KEY ||
                        process.env.VITE_GOOGLE_API_KEY ||
                        process.env.GEMINI_API_KEY;

                    if (token) {
                        const vertexGlobalModels = [
                            ...new Set(
                                activeModel === 'gemini-3.1-flash-lite-image'
                                    ? ['gemini-3.1-flash-lite-image', 'gemini-2.5-flash-image']
                                    : [activeModel, 'gemini-3.1-flash-image', 'gemini-2.5-flash-image', 'gemini-3.1-flash-lite-image']
                            ),
                        ];
                        for (const vModel of vertexGlobalModels) {
                            if (success || reqSignal?.aborted) break;
                            try {
                                const vertexUrl = `https://aiplatform.googleapis.com/v1beta1/projects/${VERTEX_PROJECT_ID}/locations/global/publishers/google/models/${vModel}:generateContent`;
                                const vPayload =
                                    vModel === 'gemini-nano-banana-2.1' || vModel === 'gemini-3.1-flash-image' || vModel === 'gemini-3-pro-image-preview'
                                        ? {
                                              ...restPayload,
                                              generationConfig: {
                                                  ...restPayload.generationConfig,
                                                  imageConfig: {
                                                      ...restPayload.generationConfig.imageConfig,
                                                      imageSize: finalImageSize,
                                                  },
                                              },
                                          }
                                        : restPayload;

                                console.log(`[handleGoogle] [REST Vertex${vModel === activeModel ? ' PRIMARY' : ' FALLBACK'}] Calling ${vertexUrl}`);
                                const restResp = await fetch(vertexUrl, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                                    signal: createUpstreamSignal(reqSignal, 60000),
                                    body: JSON.stringify(vPayload),
                                });
                                if (!restResp.ok) {
                                    const errTxt = await restResp.text().catch(() => '');
                                    lastVertexError = `${restResp.status} ${errTxt}`.slice(0, 300);
                                } else {
                                    const restData = await restResp.json();
                                    const candidate = restData.candidates?.[0];
                                    const inlineData = candidate?.content?.parts?.find((p) => p.inlineData)?.inlineData;
                                    if (inlineData && inlineData.data) {
                                        b64 = inlineData.data;
                                        success = true;
                                        console.log(`[handleGoogle] [REST Vertex (${vModel})] Image generated successfully (${b64.length} base64 chars)`);
                                        break;
                                    }
                                }
                            } catch (vRestErr) {
                                lastVertexError = vRestErr.message;
                                console.warn(`[handleGoogle] [REST Vertex (${vModel})] Failed:`, vRestErr.message);
                            }
                        }

                        if (!success && !reqSignal?.aborted) {
                            try {
                                const fallbackVertexUrl = `https://us-central1-aiplatform.googleapis.com/v1/projects/${VERTEX_PROJECT_ID}/locations/us-central1/publishers/google/models/gemini-2.5-flash-image:generateContent`;
                                console.log(`[handleGoogle] [REST Vertex Regional Fallback] Calling ${fallbackVertexUrl}`);
                                const regResp = await fetch(fallbackVertexUrl, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                                    signal: createUpstreamSignal(reqSignal, 20000),
                                    body: JSON.stringify(restPayload),
                                });
                                if (regResp.ok) {
                                    const regData = await regResp.json();
                                    const candidate = regData.candidates?.[0];
                                    const inlineData = candidate?.content?.parts?.find((p) => p.inlineData)?.inlineData;
                                    if (inlineData && inlineData.data) {
                                        b64 = inlineData.data;
                                        success = true;
                                        console.log(`[handleGoogle] [REST Vertex Regional Fallback] Image generated successfully (${b64.length} base64 chars)`);
                                    }
                                }
                            } catch (regErr) {
                                console.warn('[handleGoogle] [REST Vertex Regional Fallback] Failed:', regErr.message);
                            }
                        }

                        if (!success && !reqSignal?.aborted) {
                            try {
                                const targetLocation = VERTEX_LOCATION || 'us-central1';
                                const vertexImagenUrl = `https://${targetLocation}-aiplatform.googleapis.com/v1/projects/${VERTEX_PROJECT_ID}/locations/${targetLocation}/publishers/google/models/imagen-3.0-generate-002:predict`;
                                console.log(`[handleGoogle] [Vertex Imagen 3 Predict] Calling ${vertexImagenUrl}`);
                                const vImgResp = await fetch(vertexImagenUrl, {
                                    method: 'POST',
                                    headers: {
                                        'Content-Type': 'application/json',
                                        Authorization: `Bearer ${token}`,
                                    },
                                    signal: createUpstreamSignal(reqSignal, 35000),
                                    body: JSON.stringify({
                                        instances: [{ prompt: promptWithHint }],
                                        parameters: {
                                            sampleCount: 1,
                                            aspectRatio:
                                                mappedRatio === '1:1'
                                                    ? '1:1'
                                                    : mappedRatio === '16:9'
                                                      ? '16:9'
                                                      : mappedRatio === '9:16'
                                                        ? '9:16'
                                                        : mappedRatio === '4:3'
                                                          ? '4:3'
                                                          : '3:4',
                                            personGeneration: 'ALLOW_ADULT',
                                            safetySetting: 'block_only_high',
                                        },
                                    }),
                                });
                                if (vImgResp.ok) {
                                    const vImgData = await vImgResp.json();
                                    const predB64 = vImgData.predictions?.[0]?.bytesBase64Encoded;
                                    if (predB64) {
                                        b64 = predB64;
                                        success = true;
                                        console.log(`[handleGoogle] [Vertex Imagen 3 Predict] Image generated successfully (${b64.length} base64 chars)`);
                                    }
                                } else {
                                    const errTxt = await vImgResp.text().catch(() => '');
                                    lastVertexError = `Vertex Imagen 3 (${vImgResp.status}): ${errTxt}`.slice(0, 300);
                                    console.warn(`[handleGoogle] [Vertex Imagen 3 Predict] Response status ${vImgResp.status}:`, errTxt);
                                }
                            } catch (vImgErr) {
                                lastVertexError = vImgErr.message;
                                console.warn('[handleGoogle] [Vertex Imagen 3 Predict] Failed:', vImgErr.message);
                            }
                        }
                    }

                    const studioKey = apiKey && apiKey !== 'VERTEX_AI_CLIENT' ? apiKey : systemKey;
                    if (!success && studioKey && !reqSignal?.aborted) {
                        console.log('[handleGoogle] [AI Studio FALLBACK] Vertex AI did not produce an image. Falling back to Google AI Studio...');
                        const studioCandidateModels = [
                            ...new Set([activeModel, 'gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image', 'gemini-2.5-flash-image']),
                        ];
                        for (const studioModel of studioCandidateModels) {
                            if (reqSignal?.aborted) break;
                            try {
                                const studioUrl = `https://generativelanguage.googleapis.com/v1beta/models/${studioModel}:generateContent?key=${studioKey}`;
                                console.log(`[handleGoogle] Calling configured AI Studio endpoint (${studioModel})`);
                                const studioPayload = sanitizeAIStudioPayload(restPayload, studioModel);
                                const sResp = await fetch(studioUrl, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    signal: createUpstreamSignal(reqSignal, 35000),
                                    body: JSON.stringify(studioPayload),
                                });
                                if (!sResp.ok) {
                                    const errTxt = await sResp.text().catch(() => '');
                                    lastStudioError = `${sResp.status} ${errTxt}`.slice(0, 300);
                                } else {
                                    const restData = await sResp.json();
                                    const candidate = restData.candidates?.[0];
                                    const inlineData = candidate?.content?.parts?.find((p) => p.inlineData)?.inlineData;
                                    if (inlineData && inlineData.data) {
                                        b64 = inlineData.data;
                                        success = true;
                                        console.log(`[handleGoogle] [REST AI Studio FALLBACK (${studioModel})] Image generated successfully (${b64.length} base64 chars)`);
                                        break;
                                    }
                                }
                            } catch (sRestErr) {
                                lastStudioError = sRestErr.message;
                                console.warn(`[handleGoogle] [REST Fallback AI Studio (${studioModel})] Failed:`, sRestErr.message);
                            }
                        }

                        if (!success && !reqSignal?.aborted) {
                            try {
                                const imagenUrl = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${studioKey}`;
                                console.log('[handleGoogle] Calling configured Imagen endpoint');
                                const imgResp = await fetch(imagenUrl, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    signal: createUpstreamSignal(reqSignal, 35000),
                                    body: JSON.stringify({
                                        instances: [{ prompt: promptWithHint }],
                                        parameters: { sampleCount: 1, aspectRatio: mappedRatio },
                                    }),
                                });
                                if (imgResp.ok) {
                                    const imgData = await imgResp.json();
                                    const predB64 = imgData.predictions?.[0]?.bytesBase64Encoded;
                                    if (predB64) {
                                        b64 = predB64;
                                        success = true;
                                        console.log(`[handleGoogle] [REST Fallback Imagen 3] Image generated successfully (${b64.length} base64 chars)`);
                                    }
                                } else {
                                    const errTxt = await imgResp.text().catch(() => '');
                                    lastStudioError = `${imgResp.status} ${errTxt}`.slice(0, 300);
                                }
                            } catch (imgErr) {
                                console.warn('[handleGoogle] [REST Fallback Imagen 3] Failed:', imgErr.message);
                            }
                        }
                    }
                } catch (restErr) {
                    console.error(`[handleGoogle] [REST Fallback] Failed: ${restErr.message}`);
                }
            }

            if (reqSignal?.aborted) {
                if (res.headersSent || res.writableEnded) return;
                const reasonMsg = String(reqSignal.reason?.message || '');
                if (reasonMsg.toLowerCase().includes('timed out')) {
                    return res.status(504).json({
                        error: 'Google Image generation timed out. Credits have been refunded automatically.',
                        code: 'generation_timeout',
                    });
                }
                return res.status(499).json({ error: 'Image generation cancelled.', code: 'generation_cancelled' });
            }

            if (!success || !b64) {
                if (!reqSignal?.aborted && process.env.OPENAI_API_KEY) {
                    console.warn(`[handleGoogle] Google image generation failed (${lastVertexError || lastStudioError}); auto-falling back to OpenAI flare 2.6...`);
                    req.body.model = 'gpt-image-2.6-flare';
                    req._fallbackTriggered = true;
                    req._fallbackDiagnostics = {
                        requestedModel: model || activeModel,
                        vertexError: lastVertexError,
                        studioError: lastStudioError,
                    };
                    return await handleOpenAI(req, res);
                }

                console.warn(`[IMAGE-GENERATION-DIAGNOSTICS] ⚠️ Google Image generation failed:
  - Requested Model: ${model || 'gemini-3.1-flash-image'}
  - Vertex AI Error: ${lastVertexError || 'No candidate images returned'}
  - Google AI Studio Error: ${lastStudioError || 'No candidate images returned'}
  - Active GCP Project: ${VERTEX_PROJECT_ID}
  - Active Location: ${VERTEX_LOCATION}`);

                return res.status(503).json({
                    error: `Google Image generation failed (${lastVertexError || lastStudioError || 'Service unavailable'}). Try selecting Sunburst or Flare in Model settings.`,
                    code: 'google_image_failed',
                    hint: 'Try selecting Sunburst or Flare in the Model options for image generation.',
                    diagnostics: {
                        requestedModel: model || activeModel,
                        vertexError: lastVertexError,
                        studioError: lastStudioError,
                    },
                });
            }

            const isGrid = !!req.body.isGrid;
            const extraMetadata = {
                ...(isGrid ? { isGrid: true } : {}),
                ...(projectId ? { projectId } : {}),
                ...(pipeline ? { pipeline } : {}),
                ...(storyId ? { storyId } : {}),
                ...(assetRole ? { assetRole } : {}),
                ...(assetTitle ? { assetTitle } : {}),
                ...(characterId ? { characterId } : {}),
                ...(beatId !== undefined && beatId !== null ? { beatId } : {}),
                ...(locationId ? { locationId } : {}),
            };
            const imageBuffer = Buffer.from(b64, 'base64');

            const url = await uploadImageToSupabase(
                imageBuffer,
                userId,
                'image/jpeg',
                undefined,
                folder,
                mappedRatio,
                prompt || '',
                model || 'Nano Banana 2',
                extraMetadata
            );
            if (pipeline === 'pipeline-c' && !/^https:\/\//i.test(url)) {
                return res.status(503).json({
                    error: 'Pipeline C image was generated, but could not be saved to durable user storage. Check R2 storage configuration and retry.',
                });
            }
            res.json({ url });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message });
        }
    }

    return {
        createUpstreamSignal,
        sanitizeAIStudioPayload,
        resolveImageToBuffer,
        handleOpenAI,
        handleGoogle,
    };
}
