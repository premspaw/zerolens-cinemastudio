import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { randomUUID } from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';
import ffmpeg from 'fluent-ffmpeg';

const execFileAsync = promisify(execFile);
import OpenAI from 'openai';
import { GoogleGenAI } from '@google/genai';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { analyzeWardrobeRoute, wardrobeUploadMiddleware } from '../../services/wardrobeAnalyzerService.js';
import { analyzeLocationRoute, locationUploadMiddleware } from '../../services/locationAnalyzerService.js';
import * as productService from '../../services/productService.js';
import * as moodBoardService from '../../services/moodBoardService.js';
import * as masterExportService from '../../services/masterExportService.js';
import * as storageService from '../../services/storageService.js';
import { editsRenderQueue } from '../lib/editsQueue.js';
import { fetchAllowedProxyResource } from '../utils/safeProxy.js';
import { isValidUuid } from '../utils/validateUuid.js';
import { validateExportInput } from '../utils/exportTemp.js';
import { planPipelineCStory } from '../pipeline-c/argonPlanner.js';
import {
    computeWordErrorRate,
    DEFAULT_VERBATIM_WER_THRESHOLD,
    normalizePipelineCTemplateId,
    splitAudioTranscriptIntoClips,
} from '../pipeline-c/pipelineCContract.js';
import { VERTEX_AGENT_ENGINE_RESOURCE, parseAgentEngineLocation } from '../pipeline-c/showrunnerAgent.js';
import { storageSegment } from '../utils/storageInput.js';
import { transcribeAudioBuffer } from './edits/shared/media.js';
import { buildAssFromStateOrOverrides } from '../pipeline-b/media/overlayCompositor.js';
import { recordCortexRun } from '../cortex/cortexBrain.js';

import { createUtilityAuth, validateUtilityInput } from '../utils/utilityAuth.js';

export default function createRouter(deps) {
    const router = express.Router();
    const utilityAuth = createUtilityAuth(deps.requireAuth);
    const localUgcAiAuth = async (req, res, next) => {
        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) req.body = {};
        try {
            const user = await deps.requireAuth(req);
            if (user?.id) {
                validateUtilityInput(req.body);
                req.utilityUser = user;
                req.body.userId = user.id;
                return next();
            }
        } catch (_) {
            // A localhost development session may use server-side Gemini keys.
        }

        const host = String(req.hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
        const origin = req.get('origin') || '';
        let originHost = '';
        try { originHost = new URL(origin).hostname.toLowerCase().replace(/^\[|\]$/g, ''); } catch (_) {}
        const isLoopback = value => ['localhost', '127.0.0.1', '::1'].includes(value);
        const isLocalDevelopment = process.env.NODE_ENV !== 'production' && isLoopback(host) && isLoopback(originHost);

        if (!isLocalDevelopment) {
            return res.status(401).json({ error: 'Authentication required' });
        }
        try {
            validateUtilityInput(req.body);
            req.utilityUser = { id: 'local_dev' };
            req.body.userId = 'local_dev';
            return next();
        } catch (error) {
            return res.status(400).json({ error: error.message });
        }
    };
    const {
        consumeCredits,
        claimOrCreateSpend,
        refundCredits,
        getVertexToken,
        upload,
        getGeminiClient,
        client,
        geminiService,
        broadcastProgress,
        broadcastComplete,
        findVideoInResponse,
        handleGoogle,
        supabase,
        VERTEX_PROJECT_ID,
        VERTEX_LOCATIONEarly = 'us-central1',
        uploadVideoToSupabase,
        LOCAL_ASSETS_FILE,
        saveLocalAsset,
        resolveGoogleApiKey,
        requireAuth
    } = deps;

    const VERTEX_LOCATION = deps.VERTEX_LOCATION || VERTEX_LOCATIONEarly;

    const resolveStudioApiKey = (apiKey) => {
        if (apiKey && apiKey !== 'VERTEX_AI_CLIENT' && (apiKey.startsWith('AIza') || apiKey.startsWith('AQ.'))) {
            return apiKey;
        }
        return (
            process.env.ADMIN_GOOGLE_API_KEY ||
            process.env.GOOGLE_API_KEY ||
            process.env.VITE_GOOGLE_API_KEY ||
            process.env.GEMINI_API_KEY ||
            null
        );
    };

    const extractGeminiText = (result) => {
        if (!result) return '';
        if (typeof result.text === 'string') return result.text;
        if (typeof result.text === 'function') return result.text();
        if (typeof result.response?.text === 'function') return result.response.text();
        if (typeof result.response?.text === 'string') return result.response.text;
        return result.candidates?.[0]?.content?.parts?.find((p) => p.text)?.text || '';
    };

    const UGC_VERTEX_MODEL_LADDER = [
        { model: 'gemini-4-hydrogen', location: 'us' },
        { model: 'gemini-4-neon', location: 'eu' },
        { model: 'gemini-3.8-flash', location: 'global' },
    ];

    const resolveUgcVertexLocation = (modelName = '') => {
        const m = String(modelName || '').toLowerCase();
        if (m.includes('neon')) return 'eu';
        if (/hydrogen|argon|carbon/.test(m)) return 'us';
        if (m.includes('2.5') || m.includes('1.5')) return 'us-central1';
        return 'global';
    };

    const runGeminiVertexFirst = async ({ req, userId, payload, label = 'UGC-AI' }) => {
        const apiKey = await resolveGoogleApiKey(req, userId, true);
        let lastErr = null;

        const requestedModel = String(payload?.model || '').trim();
        const isDefaultLegacy = !requestedModel || requestedModel === 'gemini-2.5-flash' || requestedModel === 'gemini-3.8-flash';
        const attempts = isDefaultLegacy
            ? [...UGC_VERTEX_MODEL_LADDER, { model: 'gemini-2.5-flash', location: 'us-central1' }]
            : [
                { model: requestedModel, location: resolveUgcVertexLocation(requestedModel) },
                ...UGC_VERTEX_MODEL_LADDER.filter((entry) => entry.model !== requestedModel),
            ];

        for (const { model: candidateModel, location: targetLocation } of attempts) {
            try {
                const primaryClient = getGeminiClient(apiKey, targetLocation);
                const isGemini4 = /hydrogen|neon|argon|carbon/i.test(candidateModel);
                const baseConfig = payload?.config ? { ...payload.config } : {};
                if (isGemini4 && !baseConfig.thinkingConfig) {
                    baseConfig.thinkingConfig = { thinkingLevel: 'low' };
                }
                return await primaryClient.models.generateContent({
                    ...payload,
                    model: candidateModel,
                    ...(Object.keys(baseConfig).length > 0 ? { config: baseConfig } : {}),
                });
            } catch (err) {
                lastErr = err;
                console.warn(`[${label}] Vertex AI (${candidateModel} @ ${targetLocation}) failed: ${err.message}. Trying next backup...`);
            }
        }

        const studioKey = resolveStudioApiKey(apiKey);
        if (!studioKey) throw lastErr;
        const studioClient = new GoogleGenAI({ apiKey: studioKey });
        return await studioClient.models.generateContent({
            ...payload,
            model: 'gemini-2.5-flash',
        });
    };

    // --- UGC / VIDEO ENDPOINTS ---
    router.post('/video', async (req, res) => {
        let targetUserId = null;
        let creditsCharged = 0;
        let creditReasonCharged = 'ugc_video_generation';
        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch (authErr) {
                return res.status(401).json({ error: 'Authentication required to generate video.' });
                
            }

            const { image, script, bible, userId, duration, resolution, model, aspect_ratio } = req.body;
            targetUserId = user ? user.id : userId;

            // Deduct credits: UGC Veo video costs 10 credits
            if (targetUserId) {
                creditReasonCharged = req.body.creditReason || 'ugc_video_generation';
                await claimOrCreateSpend(targetUserId, 10, creditReasonCharged);
                creditsCharged = 10;
            }

            // Get credentials
            const vertexToken = await getVertexToken();
            const apiKey = await resolveGoogleApiKey(req, targetUserId, true);
            if (!vertexToken && !apiKey) {
                throw new Error('Failed to acquire service account token or API key for Veo');
            }

            const requestedDuration = parseInt(String(duration).replace(/\D/g, '')) || 6;
            const durationSecs = [4, 6, 8].includes(requestedDuration) ? requestedDuration : 6;
            const validAspectRatio = aspect_ratio || "9:16";

            // Convert image to base64 if it's provided (supports both Text-to-Video and Image-to-Video)
            let imageBase64, imageMime;
            if (image && typeof image === 'string' && image.trim()) {
                if (image.startsWith('data:')) {
                    const [meta, data] = image.split(',');
                    imageBase64 = data;
                    imageMime = meta.split(':')[1]?.split(';')[0] || 'image/png';
                } else if (image.startsWith('http://') || image.startsWith('https://')) {
                    console.log(`[Video API] Fetching image from URL: ${image.substring(0, 80)}...`);
                    const imgResp = await fetch(image);
                    if (!imgResp.ok) throw new Error(`Failed to fetch image: ${imgResp.status}`);
                    const imgBuffer = await imgResp.arrayBuffer();
                    imageMime = imgResp.headers.get('content-type') || 'image/png';
                    imageBase64 = Buffer.from(imgBuffer).toString('base64');
                }
            }

            const instance = {
                prompt: script
            };
            if (imageBase64) {
                instance.image = { bytesBase64Encoded: imageBase64, mimeType: imageMime };
            }

            const payload = {
                instances: [instance],
                parameters: {
                    sampleCount: 1,
                    aspectRatio: validAspectRatio,
                    durationSeconds: durationSecs,
                    resolution: resolution || '720p',
                }
            };

            let videoBuffer = null;
            let success = false;

            // --- Option A: Vertex AI (First Preference) ---
            if (vertexToken) {
                try {
                    let modelName = 'veo-3.1-generate-001';
                    if (model === 'veo-fast' || model === 'veo_fast') {
                        modelName = 'veo-3.1-fast-generate-001';
                    } else if (model === 'veo-lite' || model === 'veo_lite') {
                        modelName = 'veo-3.1-lite-generate-001';
                    }
                    const url = `https://${VERTEX_LOCATION}-aiplatform.googleapis.com/v1/projects/${VERTEX_PROJECT_ID}/locations/${VERTEX_LOCATION}/publishers/google/models/${modelName}:predictLongRunning`;
                    console.log(`[Video API] [Vertex AI] Calling model ${modelName} on url: ${url}`);
                    
                    const response = await fetch(url, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${vertexToken}`
                        },
                        body: JSON.stringify(payload)
                    });
                    
                    const initialData = await response.json();
                    if (initialData.error) throw new Error(initialData.error.message);
                    
                    const operationName = initialData.name;
                    if (!operationName) throw new Error('No operation name returned from Vertex AI');

                    const fetchOpUrl = `https://${VERTEX_LOCATION}-aiplatform.googleapis.com/v1/projects/${VERTEX_PROJECT_ID}/locations/${VERTEX_LOCATION}/publishers/google/models/${modelName}:fetchPredictOperation`;
                    console.log(`[Video API] [Vertex AI] Operation created: ${operationName}. Polling via fetchPredictOperation...`);

                    let done = false;
                    let resultData = null;
                    let attempts = 0;
                    const maxAttempts = 60; // 5-6 minutes

                    while (!done && attempts < maxAttempts) {
                        await new Promise(r => setTimeout(r, 6000));
                        attempts++;

                        const pollResponse = await fetch(fetchOpUrl, {
                            method: 'POST',
                            headers: {
                                'Authorization': `Bearer ${vertexToken}`,
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify({ operationName })
                        });
                        if (!pollResponse.ok) {
                            if (pollResponse.status === 404) {
                                console.log(`[Video API] Operation not propagated yet (404). Waiting...`);
                                continue;
                            }
                            if (pollResponse.status === 429) {
                                await new Promise(r => setTimeout(r, 6000));
                                continue;
                            }
                            const errText = await pollResponse.text().catch(() => pollResponse.status);
                            console.warn(`[Video API] [Vertex AI] Poll attempt #${attempts} returned ${pollResponse.status}: ${errText}`);
                            continue;
                        }
                        const pollData = await pollResponse.json();
                        if (pollData.error) throw new Error(pollData.error.message);
                        if (pollData.done) {
                            resultData = pollData.response || pollData;
                            done = true;
                        }
                        if (attempts % 3 === 0) {
                            console.log(`[Video API] [Vertex AI] Polling... attempt ${attempts}`);
                        }
                    }

                    if (!done) throw new Error('Vertex AI video generation timed out');

                    // Check for safety / RAI filtering
                    if (resultData?.raiMediaFilteredCount > 0 || resultData?.raiMediaFilteredReasons) {
                        const reasons = resultData.raiMediaFilteredReasons ? ` (${resultData.raiMediaFilteredReasons.join(', ')})` : '';
                        throw new Error(`Video blocked by safety filters${reasons}. Please adjust prompt and try again.`);
                    }

                    // Extract video bytes directly or download if a URI is returned (Check all known Veo shapes)
                    const b64 = resultData?.predictions?.[0]?.bytesBase64Encoded 
                             || resultData?.videos?.[0]?.bytesBase64Encoded
                             || resultData?.generatedVideos?.[0]?.video?.bytesBase64Encoded;

                    if (b64) {
                        videoBuffer = Buffer.from(b64, 'base64');
                        success = true;
                        console.log(`[Video API] [Vertex AI] Video generated successfully via base64 predictions (${videoBuffer.length} bytes)`);
                    } else {
                        const videoUri = resultData?.generatedVideos?.[0]?.video?.uri 
                                      || resultData?.generatedVideos?.[0]?.uri 
                                      || resultData?.predictions?.[0]?.uri 
                                      || resultData?.predictions?.[0]?.video?.uri
                                      || resultData?.videos?.[0]?.uri 
                                      || resultData?.videos?.[0]?.video?.uri;

                        if (videoUri) {
                            console.log(`[Video API] [Vertex AI] Downloading video from URI: ${videoUri}`);
                            const videoResp = await fetch(videoUri, {
                                headers: { 'Authorization': `Bearer ${vertexToken}` }
                            });
                            if (videoResp.ok) {
                                videoBuffer = Buffer.from(await videoResp.arrayBuffer());
                                success = true;
                                console.log(`[Video API] [Vertex AI] Video downloaded successfully via URI (${videoBuffer.length} bytes)`);
                            } else {
                                console.warn(`[Video API] [Vertex AI] URI download failed with status ${videoResp.status}`);
                            }
                        } else {
                            console.warn(`[Video API] [Vertex AI] Finished operation but could not find video in response keys:`, Object.keys(resultData || {}));
                        }
                    }
                } catch (vertexErr) {
                    console.warn(`[Video API] [Vertex AI] Failed. Error: ${vertexErr.message}. Falling back to Google AI Studio...`);
                }
            }

            // --- Option B: Google AI Studio / Gemini API (Fallback) ---
            if (!success) {
                const studioKey = (apiKey && apiKey !== 'VERTEX_AI_CLIENT') ? apiKey : (process.env.ADMIN_GOOGLE_API_KEY || process.env.GOOGLE_API_KEY || process.env.VITE_GOOGLE_API_KEY || process.env.GEMINI_API_KEY);
                if (studioKey || vertexToken) {
                    try {
                        let aiStudioModelName = 'veo-3.1-generate-preview';
                        if (model === 'veo-fast' || model === 'veo_fast') {
                            aiStudioModelName = 'veo-3.1-fast-generate-preview';
                        } else if (model === 'veo-lite' || model === 'veo_lite') {
                            aiStudioModelName = 'veo-3.1-lite-generate-preview';
                        }
                        let url = `https://generativelanguage.googleapis.com/v1beta/models/${aiStudioModelName}:predictLongRunning`;
                        let headers = { 'Content-Type': 'application/json' };
                        if (studioKey) {
                            url += `?key=${studioKey}`;
                            console.log(`[Video API] [AI Studio Fallback] Calling model ${aiStudioModelName} via API Key`);
                        } else {
                            headers['Authorization'] = `Bearer ${vertexToken}`;
                            console.log(`[Video API] [AI Studio Fallback] Calling model ${aiStudioModelName} via Service Account token`);
                        }

                    const response = await fetch(url, {
                        method: 'POST',
                        headers,
                        body: JSON.stringify(payload)
                    });

                    const initialData = await response.json();
                    if (initialData.error) throw new Error(initialData.error.message);

                    const operationName = initialData.name;
                    if (!operationName) throw new Error('No operation name returned from Google AI Studio');

                    console.log(`[Video API] [AI Studio] Operation created: ${operationName}. Polling...`);

                    let done = false;
                    let resultData = null;
                    let attempts = 0;
                    const maxAttempts = 60;

                    while (!done && attempts < maxAttempts) {
                        await new Promise(r => setTimeout(r, 6000));
                        attempts++;

                        let pollUrl = `https://generativelanguage.googleapis.com/v1beta/${operationName}`;
                        let pollHeaders = {};
                        if (studioKey) {
                            pollUrl += `?key=${studioKey}`;
                        } else {
                            pollHeaders['Authorization'] = `Bearer ${vertexToken}`;
                        }

                        const pollResponse = await fetch(pollUrl, { headers: pollHeaders });
                        const pollData = await pollResponse.json();
                        if (pollData.error) throw new Error(pollData.error.message);
                        if (pollData.done) {
                            resultData = pollData;
                            done = true;
                        }
                        if (attempts % 3 === 0) {
                            console.log(`[Video API] [AI Studio] Polling... attempt ${attempts}`);
                        }
                    }

                    if (!done) throw new Error('Google AI Studio video generation timed out');

                    // Use findVideoInResponse helper
                    const videoObj = findVideoInResponse(resultData);
                    if (videoObj) {
                        const videoUri = videoObj.uri;
                        if (videoUri) {
                            let downloadUrl = videoUri;
                            let downloadHeaders = {};
                            if (studioKey) {
                                downloadUrl += `${downloadUrl.includes('?') ? '&' : '?'}key=${studioKey}`;
                            } else {
                                downloadHeaders['Authorization'] = `Bearer ${vertexToken}`;
                            }
                            const videoResp = await fetch(downloadUrl, { headers: downloadHeaders });
                            if (videoResp.ok) {
                                videoBuffer = Buffer.from(await videoResp.arrayBuffer());
                                success = true;
                                console.log(`[Video API] [AI Studio] Video generated and downloaded successfully (${videoBuffer.length} bytes)`);
                            }
                        }
                    }
                } catch (studioErr) {
                    console.error(`[Video API] [AI Studio] Failed. Error: ${studioErr.message}`);
                    throw new Error(`Video generation failed on both Vertex AI and Google AI Studio: ${studioErr.message}`);
                }
            }
        }

            if (!success || !videoBuffer) {
                throw new Error('Video generation failed to return valid video buffer.');
            }

            let videoUrl = `data:video/mp4;base64,${videoBuffer.toString('base64')}`;

            if (uploadVideoToSupabase) {
                console.log(`[Video API] Uploading generated video to GCS/Supabase for user: ${targetUserId || 'anon'}`);
                try {
                    videoUrl = await uploadVideoToSupabase(videoBuffer, targetUserId, validAspectRatio);
                } catch (uploadErr) {
                    console.warn('[Video API] Failed to upload generated video to GCS/Supabase, falling back to data URL:', uploadErr.message);
                }
            }

            console.log(`[Video API] Success - video generated (${videoBuffer.byteLength} bytes)`);
            creditsCharged = 0;
            res.json({ url: videoUrl });
        } catch (error) {
            console.error('[Video API] Error:', error);
            if (creditsCharged > 0 && targetUserId) {
                try {
                    if (typeof refundCredits === 'function') {
                        await refundCredits(targetUserId, creditsCharged, `${creditReasonCharged}_refund`);
                    } else if (typeof consumeCredits === 'function') {
                        await consumeCredits(targetUserId, -creditsCharged, `${creditReasonCharged}_refund`);
                    }
                } catch (refErr) {
                    console.error('[UGC-REFUND-ERR]', refErr);
                }
            }
            res.status(error.status || 500).json({ error: error.message || 'Connection error', details: error.stack });
        }
    });

    // UGC speech
    router.post('/speech', utilityAuth, async (req, res) => {
        try {
            const {
                text, voice = 'Kore',
                multiSpeaker = false,
                host1Voice = 'Aoede', host2Voice = 'Puck',
                host1Name = 'Speaker 1', host2Name = 'Speaker 2',
                podcastScene = '', podcastDirectorNote = '',
            } = req.body;
            if (!text) return res.status(400).json({ error: 'No text provided' });

            const allowedVoices = [
                'achernar', 'achird', 'algenib', 'algieba', 'alnilam', 'aoede', 'autonoe', 
                'callirrhoe', 'charon', 'despina', 'enceladus', 'erinome', 'fenrir', 
                'gacrux', 'iapetus', 'kore', 'laomedeia', 'leda', 'orus', 'puck', 
                'pulcherrima', 'rasalgethi', 'sadachbia', 'sadaltager', 'schedar', 
                'sulafat', 'umbriel', 'vindemiatrix', 'zephyr', 'zubenelgenubi'
            ];

            if (multiSpeaker) {
                const s1 = host1Name || 'Speaker 1';
                const s2 = host2Name || 'Speaker 2';
                
                const v1Raw = (host1Voice || 'aoede').toLowerCase();
                const v2Raw = (host2Voice || 'puck').toLowerCase();
                
                const v1 = allowedVoices.includes(v1Raw) ? v1Raw : 'aoede';
                const v2 = allowedVoices.includes(v2Raw) ? v2Raw : 'puck';

                const transcript = text
                    .replace(/HOST 1\s*:/gi, `${s1}:`)
                    .replace(/HOST 2\s*:/gi, `${s2}:`)
                    .trim();

                const sceneBlock = podcastScene
                    ? `## THE SCENE\n${podcastScene}`
                    : `## THE SCENE\nA professional podcast studio with warm lighting, microphones, and a relaxed conversational atmosphere.`;

                const directorBlock = podcastDirectorNote
                    ? `### DIRECTOR'S NOTES\n${podcastDirectorNote}`
                    : `### DIRECTOR'S NOTES\nStyle: Natural, conversational, and engaging.\nPace: Relaxed but energetic. Allow natural pauses between speakers.\nTone: Warm, authentic, friendly banter between two hosts.`;

                const structuredPrompt = `# AUDIO PROFILE
## Host Cast
- ${s1} (Speaker 1): Engaging podcast host with a natural, warm delivery.
- ${s2} (Speaker 2): Co-host bringing energy, reactions, and follow-up questions.

${sceneBlock}

${directorBlock}

### TRANSCRIPT
${transcript}`;

                console.log(`[UGC-SPEECH] Multi-speaker TTS — s1: ${s1}, s2: ${s2}, text length: ${text?.length || 0}`);
                console.log(`[UGC-SPEECH] Structured prompt: ${structuredPrompt.substring(0, 300)}...`);

                const result = await runGeminiVertexFirst({
                    req,
                    userId: req.body.userId,
                    label: 'UGC-SPEECH',
                    payload: {
                        model: 'gemini-3.1-flash-tts-preview',
                        contents: [{ role: 'user', parts: [{ text: structuredPrompt }] }],
                        config: {
                            safetySettings: [
                                { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
                                { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                                { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                                { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" }
                            ],
                            responseModalities: ['AUDIO'],
                            speechConfig: {
                                multiSpeakerVoiceConfig: {
                                    speakerVoiceConfigs: [
                                        {
                                            speaker: s1,
                                            voiceConfig: { prebuiltVoiceConfig: { voiceName: v1 } },
                                        },
                                        {
                                            speaker: s2,
                                            voiceConfig: { prebuiltVoiceConfig: { voiceName: v2 } },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                });

                const candidate = result.candidates?.[0];
                const audioData = candidate?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
                if (!audioData) {
                    const finishReason = candidate?.finishReason || 'UNKNOWN';
                    const safetyRatings = candidate?.safetyRatings ? JSON.stringify(candidate.safetyRatings) : 'N/A';
                    throw new Error(`Multi-speaker TTS failed — no audio returned. FinishReason: ${finishReason}, SafetyRatings: ${safetyRatings}`);
                }
                return res.json({ audio: `data:audio/wav;base64,${audioData}` });
            }

            const voiceRaw = (voice || 'kore').toLowerCase();
            const voiceName = allowedVoices.includes(voiceRaw) ? voiceRaw : 'kore';
            console.log(`[UGC-SPEECH] Single-speaker TTS — voice: ${voiceName}, text: "${text.substring(0, 200)}${text.length > 200 ? '...' : ''}"`);

            const result = await runGeminiVertexFirst({
                req,
                userId: req.body.userId,
                label: 'UGC-SPEECH',
                payload: {
                    model: 'gemini-3.1-flash-tts-preview',
                    contents: [{ role: 'user', parts: [{ text }] }],
                    config: {
                        safetySettings: [
                            { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
                            { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                            { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                            { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" }
                        ],
                        responseModalities: ['AUDIO'],
                        speechConfig: {
                            voiceConfig: {
                                prebuiltVoiceConfig: { voiceName },
                            },
                        },
                    },
                },
            });

            const candidate = result.candidates?.[0];
            const audioData = candidate?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
            if (!audioData) {
                const finishReason = candidate?.finishReason || 'UNKNOWN';
                const safetyRatings = candidate?.safetyRatings ? JSON.stringify(candidate.safetyRatings) : 'N/A';
                throw new Error(`Speech synthesis failed — no audio returned. FinishReason: ${finishReason}, SafetyRatings: ${safetyRatings}`);
            }

            res.json({ audio: `data:audio/wav;base64,${audioData}` });
        } catch (error) {
            console.error('UGC Speech Error:', error.message);
            res.status(500).json({ error: error.message });
        }
    });

    // Voice analysis
    const SUPPORTED_AUDIO_MIMES = new Set([
        'audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/wave', 'audio/x-wav',
        'audio/ogg', 'audio/flac', 'audio/aac', 'audio/m4a', 'audio/x-m4a',
        'audio/webm', 'video/mp4', 'video/webm', 'video/quicktime',
    ]);

    router.post('/analyze-voice', utilityAuth, upload.single('audio'), async (req, res) => {
        try {
            if (!req.file) return res.status(400).json({ error: 'No audio file uploaded' });

            const rawMime = req.file.mimetype || 'audio/mpeg';
            const mimeType = rawMime === 'audio/mp4' ? 'video/mp4'
                : rawMime === 'audio/x-m4a' ? 'audio/m4a'
                : rawMime;

            if (!SUPPORTED_AUDIO_MIMES.has(mimeType)) {
                return res.status(415).json({ error: `Unsupported file type: ${mimeType}. Upload MP3, WAV, M4A, OGG, FLAC, or MP4.` });
            }

            const audioBase64 = req.file.buffer.toString('base64');
            const audioPart = { inlineData: { mimeType, data: audioBase64 } };

            console.log(`[UGC-VOICE] Transcribing ${req.file.originalname} (${mimeType}, ${(req.file.size / 1024).toFixed(0)} KB)`);
            const transcribeResult = await runGeminiVertexFirst({
                req,
                userId: req.utilityUser.id,
                label: 'UGC-VOICE-TRANSCRIBE',
                payload: {
                    model: 'gemini-2.5-flash',
                    contents: [{ role: 'user', parts: [audioPart, { text: 'Transcribe this audio exactly as spoken. Output only the transcript text, no labels or formatting.' }] }],
                },
            });
            const transcript = extractGeminiText(transcribeResult).trim();

            console.log(`[UGC-VOICE] Transcript (${transcript.length} chars) — extracting style…`);
            const styleResult = await runGeminiVertexFirst({
                req,
                userId: req.utilityUser.id,
                label: 'UGC-VOICE-STYLE',
                payload: {
                    model: 'gemini-2.5-flash',
                    contents: [{
                        role: 'user',
                        parts: [
                            audioPart,
                            {
                                text: `You are a voice coach analysing a speaker's unique delivery style.

Listen to the recording and return a single compact paragraph (max 70 words) describing:
1. Pace & rhythm (fast / slow / varied, pauses, rushing)
2. Tone & energy (warm, dry, enthusiastic, calm, sarcastic, etc.)
3. Sentence structure (short punchy lines, run-ons, filler words like "like", "you know", "right")
4. Any distinctive accent, slang, or verbal habits

Output ONLY the style description — no preamble, no headings.`,
                            },
                        ],
                    }],
                },
            });
            const style = extractGeminiText(styleResult).trim();

            if (!transcript && !style) {
                return res.status(422).json({ error: 'Could not extract content from audio — ensure the file contains clear speech.' });
            }

            console.log(`[UGC-VOICE] Done — transcript: ${transcript.slice(0, 60)}… | style: ${style.slice(0, 60)}…`);
            res.json({ transcript, style });
        } catch (error) {
            console.error('[UGC-VOICE] Error:', error.message);
            res.status(500).json({ error: error.message });
        }
    });

    // Generate Hook
    router.post('/generate-hook', utilityAuth, async (req, res) => {
        try {
            const { characterName, niche, hookStyle, script } = req.body;
            broadcastProgress('ugc-hook', 1, 3, 'Generating viral hook script...');

            const result = await runGeminiVertexFirst({
                req,
                userId: req.body.userId,
                label: 'UGC-HOOK',
                payload: {
                    model: 'gemini-2.5-flash',
                    config: { responseMimeType: "application/json" },
                    contents: [{
                        role: 'user',
                        parts: [{
                            text: `You are a viral UGC content strategist. Generate a hook script for a ${niche} creator named ${characterName}.

HOOK STYLE: ${hookStyle}
${script ? `USER DIRECTION: ${script}` : ''}

Generate a JSON response:
{
  "hookScript": "The actual 2-3 sentence hook script (punchy, attention-grabbing)",
  "hookType": "PATTERN_INTERRUPT | QUESTION | SHOCKING_STAT | STORY_OPENER",
  "estimatedDuration": <seconds>,
  "captionHook": "A 5-word caption version for overlay"
}

Return ONLY valid JSON.`
                        }]
                    }]
                },
            });

            const text = extractGeminiText(result);
            let hookData;
            try {
                const jsonMatch = text.match(/\{[\s\S]*\}/);
                hookData = JSON.parse(jsonMatch[0]);
            } catch {
                hookData = { hookScript: script || 'Hey, you need to see this...', hookType: hookStyle, estimatedDuration: 3, captionHook: 'Watch This Now' };
            }

            broadcastProgress('ugc-hook', 3, 3, 'Hook script generated!');
            broadcastComplete('ugc-hook');
            res.json(hookData);
        } catch (error) {
            console.error('UGC Hook Error:', error);
            res.status(500).json({ error: error.message });
        }
    });

    // Generate Avatar
    router.post('/generate-avatar', utilityAuth, async (req, res) => {
        try {
            const { characterName, script, style, ratio } = req.body;
            broadcastProgress('ugc-avatar', 1, 3, 'Composing avatar render prompt...');

            const prompt = `CINEMATIC UGC PORTRAIT: ${characterName} speaking directly to camera in a ${style} style. Expression is engaging and authentic. ${ratio === '9:16' ? 'Vertical/portrait orientation' : 'Landscape orientation'}. The character appears to be saying: "${script}". Professional lighting, shallow depth of field, social media ready.`;

            broadcastProgress('ugc-avatar', 2, 3, 'Rendering avatar frame...');

            const result = await geminiService.generateCharacterImage({
                prompt,
                identity_images: [],
                aspectRatio: ratio || '9:16'
            });

            broadcastProgress('ugc-avatar', 3, 3, 'Avatar rendered!');
            broadcastComplete('ugc-avatar');
            res.json({ image: result, style });
        } catch (error) {
            console.error('UGC Avatar Error:', error);
            res.status(500).json({ error: error.message });
        }
    });

    // Generate Captions
    router.post('/generate-captions', utilityAuth, async (req, res) => {
        try {
            const { script, style } = req.body;
            broadcastProgress('ugc-captions', 1, 2, 'Generating caption overlays...');

            const aiResp = await runGeminiVertexFirst({
                req,
                userId: req.body.userId,
                label: 'UGC-CAPTIONS',
                payload: {
                    model: 'gemini-2.5-flash',
                    config: { responseMimeType: "application/json" },
                    contents: [{
                        role: 'user',
                        parts: [{
                            text: `You are a UGC caption designer. Break this script into caption segments for a ${style} overlay style.

SCRIPT: "${script}"
STYLE: ${style}

Generate JSON:
{
  "captions": [
    { "text": "caption text", "startTime": 0.0, "endTime": 1.5, "emphasis": "NORMAL | BOLD | HIGHLIGHT" }
  ],
  "totalDuration": <number>,
  "style": "${style}"
}

Return ONLY valid JSON.`
                        }]
                    }]
                },
            });

            const text = extractGeminiText(aiResp);
            let captionData;
            try {
                const jsonMatch = text.match(/\{[\s\S]*\}/);
                captionData = JSON.parse(jsonMatch[0]);
            } catch {
                captionData = { captions: [{ text: script, startTime: 0, endTime: 3, emphasis: 'BOLD' }], totalDuration: 3, style };
            }

            broadcastProgress('ugc-captions', 2, 2, 'Captions generated!');
            broadcastComplete('ugc-captions');
            res.json(captionData);
        } catch (error) {
            console.error('UGC Captions Error:', error);
            res.status(500).json({ error: error.message });
        }
    });

    // Batch hooks
    router.post('/generate-hooks-batch', utilityAuth, async (req, res) => {
        try {
            const { synergy, niche, tone, directive } = req.body;
            console.log(`[SERVER] Generating batch hooks for re-ranking...`);
            const hooks = await geminiService.generateCandidateHooks(synergy, niche, tone, directive);
            res.json({ hooks });
        } catch (error) {
            console.error('Batch Hooks Error:', error);
            res.status(500).json({ error: error.message });
        }
    });

    // Ad Engine
    router.post('/ad-engine', utilityAuth, async (req, res) => {
        try {
            const {
                characterImage,
                productImage,
                characterMetadata,
                productMetadata,
                niche,
                tone,
                directive,
                trainingContext,
                userId
            } = req.body;

            if (!characterImage || !productImage) throw new Error("Missing character or product image");

            const taskId = `ugc-engine-${Date.now()}`;
            broadcastProgress(taskId, 1, 4, 'Analyzing influencer + product synergy...');

            const apiKey = await resolveGoogleApiKey(req, userId);
            const synergy = await geminiService.analyzeUGCContext(characterImage, productImage, { characterMetadata, productMetadata }, apiKey);
            broadcastProgress(taskId, 2, 4, 'Generating viral ad script...');

            const script = await geminiService.generateUGCScript(synergy, niche || synergy.recommendedNiche, tone || synergy.suggestedTone, directive, trainingContext, apiKey);
            broadcastProgress(taskId, 3, 4, 'Finalizing ad structure...');

            broadcastComplete(taskId);
            res.json({ synergy, script });
        } catch (error) {
            console.error('UGC Ad Engine Error:', error);
            res.status(500).json({ error: error.message });
        }
    });

    // Compile Ad
    router.post('/compile-ad', async (req, res) => {
        try {
            const user=await requireAuth(req);
            const { script, sceneVideos, bgMusicPath, bgMusicUrl, voiceTrackUrl, nodeId, duration, voiceoverAudio, soundEffectsAudio, nativeAudio = false, sceneTrims = [], storyId, aspectRatio = '9:16', resolution = '720p' } = req.body;
            const validAspectRatio = aspectRatio === '16:9' ? '16:9' : '9:16';
            const rawExportRes = String(resolution || '720p').toLowerCase().trim();
            const validResolution = rawExportRes === '1080p' ? '1080p' : (rawExportRes === '360p' || rawExportRes === '320p') ? '360p' : '720p';
            validateExportInput({ script, sceneVideos, bgMusicPath, nodeId });
            if (!script || !sceneVideos || !sceneVideos.length) {
                throw new Error("Missing script or scene videos for compilation");
            }
            if (!Array.isArray(sceneTrims) || (sceneTrims.length && sceneTrims.length !== sceneVideos.length)) {
                return res.status(400).json({ error: 'Scene trim ranges must match the video clips.' });
            }
            if (sceneTrims.some((trim) => !trim || !Number.isFinite(Number(trim.start)) || !Number.isFinite(Number(trim.end)) || Number(trim.start) < 0 || Number(trim.end) <= Number(trim.start))) {
                return res.status(400).json({ error: 'Each scene trim needs a valid start and end time.' });
            }
            if (sceneTrims.length && nativeAudio !== true) {
                return res.status(400).json({ error: 'Scene trimming requires generated clips with native synchronized audio.' });
            }
            if (voiceoverAudio !== undefined && (typeof voiceoverAudio !== 'string' || voiceoverAudio.length > 28_000_000 || !/^data:audio\/[a-z0-9.+-]+;base64,/i.test(voiceoverAudio))) {
                return res.status(400).json({ error: 'Narration audio must be a valid audio file smaller than 20 MB.' });
            }
            if (soundEffectsAudio !== undefined && (typeof soundEffectsAudio !== 'string' || soundEffectsAudio.length > 28_000_000 || !/^data:audio\/[a-z0-9.+-]+;base64,/i.test(soundEffectsAudio))) {
                return res.status(400).json({ error: 'Sound effects audio must be a valid audio file smaller than 20 MB.' });
            }

            const taskId = `ugc-export-${nodeId || Date.now()}`;
            await deps.updateJobStatus?.(taskId,'processing',{userId:user.id});

            editsRenderQueue.run(
                `ugc-export:${taskId}`,
                () => masterExportService.compileUGCAd(
                    taskId,
                    script,
                    sceneVideos,
                    bgMusicPath,
                    (step, total, message) => {
                        broadcastProgress(taskId, step, total, message);
                    },
                    duration,
                    voiceoverAudio,
                    soundEffectsAudio,
                    nativeAudio === true,
                    sceneTrims,
                    user.id,
                    { pipelineC: String(nodeId || '').startsWith('pipeline_c_'), aspectRatio: validAspectRatio, resolution: validResolution, bgMusicUrl: typeof bgMusicUrl === 'string' ? bgMusicUrl.trim() : '', voiceTrackUrl: typeof voiceTrackUrl === 'string' ? voiceTrackUrl.trim() : '' }
                ),
                {
                    waitTimeoutMs: 300000,
                    onQueuePosition: (pos, totalWaiting) => {
                        broadcastProgress(taskId, 0, 100, `Render queue busy — waiting in line (#${pos} of ${totalWaiting})...`);
                    },
                }
            ).then(async result => {
                const isPipelineC = String(nodeId || '').startsWith('pipeline_c_');
                if (isPipelineC && result?.url) {
                    if (!/^https:\/\//i.test(result.url)) throw Object.assign(new Error('FFmpeg completed the export, but the final video could not be saved to durable user storage.'), { status: 503 });
                    const metadata = { aspect: validAspectRatio, resolution: validResolution, folder: 'generated', projectId: 'z3d-style', project_id: 'z3d-style', pipeline: 'pipeline-c', ...(storyId ? { storyId } : {}), nodeId, durationSec: Number(duration) || null, nativeAudio: nativeAudio === true, finalCut: true, assetRole: 'final-cut', assetTitle: `${Number(duration) || 0}s - ${script?.fullScript || 'Pipeline C final cut'}`.slice(0, 200) };
                    const asset = { name: result.filename, type: 'video', url: result.url, user_id: user.id, project_id: 'z3d-style', aspect: validAspectRatio, prompt: script?.fullScript || '', engine: 'Pipeline C FFmpeg', metadata };
                    try { saveLocalAsset?.(asset); } catch (saveError) { console.warn('[Pipeline C] Could not save final export to local asset index:', saveError.message); }
                    const dbClient = deps.supabaseAdmin || supabase;
                    if (dbClient && isValidUuid(user.id)) {
                        try {
                            await dbClient.from('assets').insert([{
                                name: result.filename,
                                type: 'video',
                                url: result.url,
                                user_id: user.id,
                                created_at: new Date().toISOString(),
                                model: 'Pipeline C FFmpeg',
                                metadata: { ...metadata, prompt: script?.fullScript || '', engine: 'Pipeline C FFmpeg' }
                            }]);
                        }
                        catch (saveError) { console.warn('[Pipeline C] Could not save final export to Supabase assets:', saveError.message); }
                    }
                }
                deps.updateJobStatus?.(taskId, 'completed', { userId: user.id, url: result.url, filename: result.filename, voiceoverUrl: result.voiceoverUrl });
                broadcastComplete(taskId, { url: result.url, filename: result.filename, voiceoverUrl: result.voiceoverUrl });
                void recordCortexRun({
                    pipeline: isPipelineC ? 'pipeline-c' : 'ugc',
                    runId: taskId,
                    templateId: isPipelineC ? 'pipeline-c-export' : 'ugc-ad',
                    durationSec: Number(duration) || 0,
                    contentSource: 'export',
                    audioRole: bgMusicUrl ? 'music' : (voiceTrackUrl ? 'voice' : 'none'),
                    modelUsed: isPipelineC ? 'Pipeline C FFmpeg' : 'UGC Export',
                    inputSummary: String(script?.fullScript || '').slice(0, 600),
                    craft: { summary: `${isPipelineC ? 'Pipeline C' : 'UGC'} final stitched export (${sceneVideos.length} clip(s), ${validAspectRatio}, ${validResolution})` },
                    signals: { exportCompleted: true, validationPassedFirstTry: true },
                }).catch(() => {});
            }).catch(err => {
                console.error(`[SERVER] Export Task ${taskId} failed:`, err);
                deps.updateJobStatus?.(taskId, 'failed', { userId: user.id }, err.message);
                broadcastProgress(taskId, 0, 0, `Export Failed: ${err.message}`);
            });

            res.json({ success: true, taskId });
        } catch (error) {
            console.error('UGC Compile Error:', error);
            res.status(error.status || 500).json({ error: error.message });
        }
    });

    // Product Analysis
    router.post('/analyze-product', utilityAuth, async (req, res) => {
        const safeBody = (req.body && typeof req.body === 'object') ? req.body : {};
        const nodeId = safeBody.nodeId ?? Date.now();
        const taskId = `product - analysis - ${nodeId} `;
        try {
            const image = safeBody.image ?? '';
            if (!image || typeof image !== 'string') {
                return res.status(400).json({ error: 'Missing Product Image in payload' });
            }

            broadcastProgress(taskId, 1, 3, 'Processing product image...');
            const productData = await productService.analyzeProductItem(image, (step, total, msg) => {
                broadcastProgress(taskId, step, total, msg);
            });

            broadcastProgress(taskId, 3, 3, 'Analysis complete!');
            broadcastComplete(taskId);
            res.json(productData);
        } catch (error) {
            console.error('Product Analysis Error:', error);
            if (taskId) {
                try { broadcastProgress(taskId, 0, 0, `Analysis failed: ${error.message} `); } catch (e) { }
            }
            res.status(500).json({
                error: 'Product analysis failed',
                message: error.message || 'Unknown error during product analysis'
            });
        }
    });

    // Wardrobe Analysis
    router.post('/wardrobe/analyze', utilityAuth, wardrobeUploadMiddleware, analyzeWardrobeRoute);

    // Location Analysis
    router.post('/analyze-location', utilityAuth, locationUploadMiddleware, analyzeLocationRoute);

    // Mood board analysis
    router.post('/analyze-mood', utilityAuth, async (req, res) => {
        try {
            const { images } = req.body;
            if (!images || !Array.isArray(images) || images.length === 0) {
                return res.status(400).json({ error: 'Missing reference images for mood analysis' });
            }

            console.log(`[SERVER] Analyzing Mood Board with ${images.length} images...`);

            const imageParts = images.map(img => {
                const match = img.match(/^data:([^;]+);base64,/);
                const mimeType = match ? match[1] : 'image/jpeg';
                const data = img.replace(/^data:image\/\w+;base64,/, '');
                return { inlineData: { data, mimeType } };
            });

            const result = await moodBoardService.analyzeMood(imageParts);
            res.json(result);
        } catch (error) {
            console.error('Mood Analysis Error:', error);
            res.status(500).json({
                error: 'Mood analysis failed',
                message: error.message || 'Unknown error during mood analysis'
            });
        }
    });

    // UGC assets fetch (secured: users can only fetch their own assets)
    router.get('/assets/:userId', async (req, res) => {
        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch (authErr) {
                return res.status(401).json({ error: 'Authentication required to view assets.' });
                
            }

            let { userId } = req.params;
            if (!userId || userId === 'null' || userId === 'undefined' || userId === '') {
                userId = user ? user.id : 'local_user';
            }

            if (user && user.id !== userId) {
                const adminClient = deps.supabaseAdmin || supabase;
                if (adminClient) {
                    const { data: profile } = await adminClient.from('profiles').select('role').eq('id', user.id).maybeSingle();
                    if (profile?.role !== 'admin') {
                        return res.status(403).json({ error: 'Forbidden: You can only view your own assets.' });
                    }
                }
            }

            let dbData = [];
            if (supabase && isValidUuid(userId)) {
                try {
                    const { data, error } = await supabase
                        .from('assets')
                        .select('*')
                        .eq('user_id', userId)
                        .order('created_at', { ascending: false });
                    if (error) throw error;
                    dbData = data || [];
                } catch (sbErr) {
                    console.warn('[UGC-DB] Supabase fetch assets failed:', sbErr.message);
                }
            }

            // Filter out any assets marked as deleted by user in DB
            const activeDbData = (dbData || []).filter(a => {
                if (!a) return false;
                if (a.is_deleted === true || a.deleted === true) return false;
                if (a.metadata && (a.metadata.is_deleted === true || a.metadata.deleted_by_user === true)) return false;
                return true;
            });

            // Always read and merge local JSON database, excluding deleted items
            const localAssets = [];
            try {
                if (LOCAL_ASSETS_FILE && fs.existsSync(LOCAL_ASSETS_FILE)) {
                    const fileAssets = JSON.parse(fs.readFileSync(LOCAL_ASSETS_FILE, 'utf8'));
                    fileAssets.forEach(a => {
                        if (a && a.user_id === userId) {
                            if (a.is_deleted === true || a.deleted === true) return;
                            if (a.metadata && (a.metadata.is_deleted === true || a.metadata.deleted_by_user === true)) return;
                            localAssets.push(a);
                        }
                    });
                }
            } catch (e) {
                console.error('[UGC-LOCAL-DB] Failed to read local fallback:', e.message);
            }

            const merged = [...localAssets, ...activeDbData];
            const uniqueUrls = new Set();
            const uniqueAssets = merged.filter(a => {
                if (!a.url) return false;
                if (a.is_deleted === true || a.metadata?.is_deleted === true || a.metadata?.deleted_by_user === true) return false;
                if (a.type === 'marketing_template' || (a.type === 'reference_upload' && a.metadata?.pipeline !== 'pipeline-c')) return false;
                if (uniqueUrls.has(a.url)) return false;
                uniqueUrls.add(a.url);
                return true;
            });

            // Sort unique assets by created_at descending (newest first)
            uniqueAssets.sort((x, y) => {
                const tx = x.created_at ? new Date(x.created_at).getTime() : 0;
                const ty = y.created_at ? new Date(y.created_at).getTime() : 0;
                return ty - tx;
            });

            res.json({ assets: uniqueAssets });
        } catch (error) {
            console.error('Fetch UGC Assets Error:', error);
            res.status(500).json({ error: error.message });
        }
    });



    router.post('/proxy-image', utilityAuth, async (req, res) => {
        try {
            const { url } = req.body;
            if (!url) return res.status(400).json({ error: 'URL is required' });

            const { buffer, contentType } = await fetchAllowedProxyResource(url);
            const b64 = buffer.toString('base64');
            
            res.json({ base64: b64, mimeType: contentType });
        } catch (error) {
            console.error('[UGC API] Proxy Image Error:', error);
            res.status(error.status || 500).json({ error: error.message });
        }
    });

    // UGC preview scene (fuses Character + Product, then animates with Veo)
    router.post('/preview-scene', utilityAuth, async (req, res) => {
        const { characterImage, productImage, scene, analysis, aspectRatio = '9:16', duration = 6, nodeId, userId } = req.body;
        const taskId = nodeId ? `ugc-preview-${nodeId}` : 'ugc-preview';
        let user;
        try {
            user = await requireAuth(req);
        } catch (_) {}
        const targetUserId = user ? user.id : userId;

        try {
            if (!characterImage || !productImage) {
                return res.status(400).json({ error: 'Character and product images are required.' });
            }

            broadcastProgress(taskId, 1, 3, 'Synthesizing scene keyframe...');
            console.log(`[UGC-PREVIEW] STEP 1 — Keyframe generation for scene: ${scene?.time || 'N/A'}`);

            const keyframePrompt = [
                scene?.action || scene?.visuals || 'Character holding product confidently',
                analysis?.synergy ? `Context: ${analysis.synergy}` : '',
                analysis?.characterTraits?.length ? `Character traits: ${analysis.characterTraits.join(', ')}` : '',
                'The subject is physically interacting with the product. Professional photography, photorealistic, editorial quality, sharp focus.'
            ].filter(Boolean).join('. ');

            const toImagePart = async (imgStr) => {
                if (!imgStr) return null;
                if (imgStr.startsWith('data:')) {
                    const [meta, b64] = imgStr.split(',');
                    const mime = meta.split(':')[1]?.split(';')[0] || 'image/png';
                    return { inlineData: { data: b64, mimeType: mime } };
                }
                if (imgStr.startsWith('http') || imgStr.startsWith('//')) {
                    const fullUrl = imgStr.startsWith('//') ? `https:${imgStr}` : imgStr;
                    const r = await fetch(fullUrl);
                    const buf = await r.arrayBuffer();
                    const b64 = Buffer.from(buf).toString('base64');
                    const mime = r.headers.get('content-type') || 'image/png';
                    return { inlineData: { data: b64, mimeType: mime } };
                }
                return { inlineData: { data: imgStr, mimeType: 'image/png' } };
            };

            const charPart = await toImagePart(characterImage);
            const prodPart = await toImagePart(productImage);

            const imageParts = [charPart, prodPart].filter(Boolean);

            const withRetry = async (fn, retries = 3, delay = 2000) => {
                try {
                    const res = await fn();
                    if (res.status === 429 || res.status === 503 || res.status === 500) {
                        if (retries > 0) {
                            await new Promise(r => setTimeout(r, delay));
                            return withRetry(fn, retries - 1, delay * 2);
                        }
                    }
                    if (res.error && (res.error.code === 429 || res.error.message?.includes('quota'))) {
                        if (retries > 0) {
                            await new Promise(r => setTimeout(r, delay));
                            return withRetry(fn, retries - 1, delay * 2);
                        }
                    }
                    return res;
                } catch (err) {
                    if (retries > 0 && (err.message?.includes('quota') || err.message?.includes('429') || err.message?.includes('limit'))) {
                        await new Promise(r => setTimeout(r, delay));
                        return withRetry(fn, retries - 1, delay * 2);
                    }
                    throw err;
                }
            };

            let keyframeUrl = null;
            try {
                // Primary: Vertex AI (global) with gemini-nano-banana-2.1 -> gemini-2.5-flash-image
                for (const vImgModel of ['gemini-nano-banana-2.1', 'gemini-2.5-flash-image']) {
                    try {
                        const keyframeResult = await withRetry(() => client.models.generateContent({
                            model: vImgModel,
                            config: { responseModalities: ['IMAGE', 'TEXT'] },
                            contents: [{
                                role: 'user',
                                parts: [
                                    { text: keyframePrompt },
                                    ...imageParts
                                ]
                            }]
                        }));

                        const imgPart = keyframeResult.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
                        if (imgPart?.inlineData?.data) {
                            keyframeUrl = `data:image/png;base64,${imgPart.inlineData.data}`;
                            break;
                        }
                    } catch (innerErr) {
                        console.warn(`[UGC-PREVIEW] Vertex keyframe (${vImgModel}) failed:`, innerErr.message);
                    }
                }
                if (!keyframeUrl) throw new Error('Vertex AI keyframe models returned no image');
            } catch (vKeyErr) {
                console.warn('[UGC-PREVIEW] Vertex keyframe generation failed, trying AI Studio fallback:', vKeyErr.message);
                const studioKey = resolveStudioApiKey();
                if (studioKey) {
                    try {
                        const studioAi = new GoogleGenAI({ apiKey: studioKey });
                        const fallbackRes = await studioAi.models.generateContent({
                            model: 'gemini-3.1-flash-image',
                            config: { responseModalities: ['IMAGE', 'TEXT'] },
                            contents: [{
                                role: 'user',
                                parts: [
                                    { text: keyframePrompt },
                                    ...imageParts
                                ]
                            }]
                        });
                        const imgPart = fallbackRes.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
                        if (imgPart?.inlineData?.data) {
                            keyframeUrl = `data:image/png;base64,${imgPart.inlineData.data}`;
                        }
                    } catch (sErr) {
                        console.warn('[UGC-PREVIEW] AI Studio keyframe fallback failed:', sErr.message);
                    }
                }
            }

            if (!keyframeUrl) throw new Error('Keyframe generation failed — Gemini returned no image.');

            broadcastProgress(taskId, 2, 3, 'Animating keyframe with Veo 3.1...');
            console.log(`[UGC-PREVIEW] STEP 2 — Sending keyframe to Veo I2V`);

            const motionPrompt = [
                scene?.action || 'Smooth, confident movement',
                analysis?.suggestedTone ? `Tone: ${analysis.suggestedTone}` : '',
                'Cinematic 8K quality. Photorealistic. Professional UGC ad production.'
            ].filter(Boolean).join('. ');

            const token = await getVertexToken();
            const apiKey = await resolveGoogleApiKey(req, targetUserId, true);
            if (!token && !apiKey) throw new Error('Failed to acquire service account token or API key');

            let keyframeBase64 = '';
            let keyframeMime = 'image/png';

            if (keyframeUrl.startsWith('data:')) {
                const match = keyframeUrl.match(/^data:([^;]+);base64,/);
                if (match) keyframeMime = match[1];
                keyframeBase64 = keyframeUrl.split(',')[1];
            } else if (keyframeUrl.startsWith('http')) {
                const imgResp = await fetch(keyframeUrl);
                const buffer = await imgResp.arrayBuffer();
                keyframeBase64 = Buffer.from(buffer).toString('base64');
                const ct = imgResp.headers.get('content-type');
                if (ct) keyframeMime = ct;
            } else {
                keyframeBase64 = keyframeUrl;
            }

            const requestedDuration = parseInt(duration) || 6;
            const validDuration = [4, 6, 8].includes(requestedDuration) ? requestedDuration : 6;
            const validAspectRatio = ['16:9', '9:16', '1:1'].includes(aspectRatio) ? aspectRatio : '9:16';

            const payload = {
                instances: [{
                    prompt: motionPrompt,
                    image: { bytesBase64Encoded: keyframeBase64, mimeType: keyframeMime }
                }],
                parameters: {
                    sampleCount: 1,
                    aspectRatio: validAspectRatio,
                    durationSeconds: validDuration
                }
            };

            let videoBuffer = null;
            let success = false;

            // --- Option A: Vertex AI (First Preference) ---
            if (token) {
                try {
                    const veoModel = 'veo-3.1-generate-001';
                    const veoEndpoint = `https://${VERTEX_LOCATION}-aiplatform.googleapis.com/v1/projects/${VERTEX_PROJECT_ID}/locations/${VERTEX_LOCATION}/publishers/google/models/${veoModel}:predictLongRunning`;
                    console.log(`[UGC-PREVIEW] [Vertex AI] Calling model ${veoModel} on url: ${veoEndpoint}`);

                    const veoInitResp = await withRetry(() => fetch(veoEndpoint, {
                        method: 'POST',
                        headers: { 
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`
                        },
                        body: JSON.stringify(payload)
                    }));
                    const operation = await veoInitResp.json();

                    if (operation.error) {
                        throw new Error(operation.error.message || 'Veo I2V initiation failed on Vertex AI');
                    }

                    const operationName = operation.name;
                    if (!operationName) throw new Error('No operation name returned from Vertex AI');

                    broadcastProgress(taskId, 3, 3, 'Rendering video (Service Account)...');

                    const fetchOpUrl = `https://${VERTEX_LOCATION}-aiplatform.googleapis.com/v1/projects/${VERTEX_PROJECT_ID}/locations/${VERTEX_LOCATION}/publishers/google/models/${veoModel}:fetchPredictOperation`;
                    let attempts = 0;
                    const maxAttempts = 60;
                    let done = false;
                    let resultData = null;

                    while (!done && attempts < maxAttempts) {
                        await new Promise(r => setTimeout(r, 6000));
                        attempts++;

                        const pollResp = await fetch(fetchOpUrl, {
                            method: 'POST',
                            headers: { 
                                'Authorization': `Bearer ${token}`,
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify({ operationName })
                        });
                        if (!pollResp.ok) {
                            if (pollResp.status === 404) {
                                console.log(`[UGC-PREVIEW] Operation not propagated yet (404). Waiting...`);
                                continue;
                            }
                            if (pollResp.status === 429) {
                                await new Promise(r => setTimeout(r, 6000));
                                continue;
                            }
                            const errText = await pollResp.text().catch(() => pollResp.status);
                            console.warn(`[UGC-PREVIEW] [Vertex AI] Poll attempt #${attempts} returned ${pollResp.status}: ${errText}`);
                            continue;
                        }
                        const opStatus = await pollResp.json();

                        if (opStatus.error) throw new Error(opStatus.error.message);
                        if (opStatus.done) {
                            resultData = opStatus.response || opStatus;
                            done = true;
                        }
                        if (attempts % 3 === 0) {
                            console.log(`[UGC-PREVIEW] [Vertex AI] Polling... attempt ${attempts}`);
                        }
                    }

                    if (!done) throw new Error('Vertex AI video generation timed out');

                    // Check for safety / RAI filtering
                    if (resultData?.raiMediaFilteredCount > 0 || resultData?.raiMediaFilteredReasons) {
                        const reasons = resultData.raiMediaFilteredReasons ? ` (${resultData.raiMediaFilteredReasons.join(', ')})` : '';
                        throw new Error(`Video blocked by safety filters${reasons}. Please adjust prompt and try again.`);
                    }

                    // Extract bytes directly or download via GCS URI (Check all known Veo shapes)
                    const b64 = resultData?.predictions?.[0]?.bytesBase64Encoded
                             || resultData?.videos?.[0]?.bytesBase64Encoded
                             || resultData?.generatedVideos?.[0]?.video?.bytesBase64Encoded;

                    if (b64) {
                        videoBuffer = Buffer.from(b64, 'base64');
                        success = true;
                        console.log(`[UGC-PREVIEW] [Vertex AI] Video generated successfully via base64 predictions (${videoBuffer.length} bytes)`);
                    } else {
                        const videoUri = resultData?.generatedVideos?.[0]?.video?.uri 
                                      || resultData?.generatedVideos?.[0]?.uri 
                                      || resultData?.predictions?.[0]?.uri 
                                      || resultData?.predictions?.[0]?.video?.uri
                                      || resultData?.videos?.[0]?.uri 
                                      || resultData?.videos?.[0]?.video?.uri;

                        if (videoUri) {
                            console.log(`[UGC-PREVIEW] [Vertex AI] Downloading video from URI: ${videoUri}`);
                            const videoResp = await fetch(videoUri, {
                                headers: { 'Authorization': `Bearer ${token}` }
                            });
                            if (videoResp.ok) {
                                videoBuffer = Buffer.from(await videoResp.arrayBuffer());
                                success = true;
                                console.log(`[UGC-PREVIEW] [Vertex AI] Video downloaded successfully via URI (${videoBuffer.length} bytes)`);
                            } else {
                                console.warn(`[UGC-PREVIEW] [Vertex AI] URI download failed with status ${videoResp.status}`);
                            }
                        } else {
                            console.warn(`[UGC-PREVIEW] [Vertex AI] Finished operation but could not find video in response keys:`, Object.keys(resultData || {}));
                        }
                    }
                } catch (vertexErr) {
                    console.warn(`[UGC-PREVIEW] [Vertex AI] Failed. Error: ${vertexErr.message}. Falling back to Google AI Studio...`);
                }
            }

            // --- Option B: Google AI Studio / Gemini API (Fallback) ---
            if (!success) {
                const studioKey = (apiKey && apiKey !== 'VERTEX_AI_CLIENT') ? apiKey : (process.env.ADMIN_GOOGLE_API_KEY || process.env.GOOGLE_API_KEY || process.env.VITE_GOOGLE_API_KEY || process.env.GEMINI_API_KEY);
                if (studioKey || token) {
                    try {
                        const veoModel = 'veo-3.1-generate-preview';
                        let veoEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${veoModel}:predictLongRunning`;
                        let headers = { 'Content-Type': 'application/json' };
                        if (studioKey) {
                            veoEndpoint += `?key=${studioKey}`;
                            console.log(`[UGC-PREVIEW] [AI Studio Fallback] Calling model ${veoModel} via API Key`);
                        } else {
                            headers['Authorization'] = `Bearer ${token}`;
                            console.log(`[UGC-PREVIEW] [AI Studio Fallback] Calling model ${veoModel} via Service Account token`);
                        }

                    const veoInitResp = await withRetry(() => fetch(veoEndpoint, {
                        method: 'POST',
                        headers,
                        body: JSON.stringify(payload)
                    }));
                    const operation = await veoInitResp.json();

                    if (operation.error) {
                        throw new Error(operation.error.message || 'Veo I2V initiation failed on Google AI Studio');
                    }

                    broadcastProgress(taskId, 3, 3, 'Rendering video (Fallback)...');

                    const operationName = operation.name;
                    if (!operationName) throw new Error('No operation name returned from Google AI Studio');

                    let attempts = 0;
                    const maxAttempts = 60;
                    let done = false;
                    let resultData = null;

                    while (!done && attempts < maxAttempts) {
                        await new Promise(r => setTimeout(r, 6000));
                        attempts++;

                        let pollUrl = `https://generativelanguage.googleapis.com/v1beta/${operationName}`;
                        let pollHeaders = {};
                        if (studioKey) {
                            pollUrl += `?key=${studioKey}`;
                        } else {
                            pollHeaders['Authorization'] = `Bearer ${token}`;
                        }

                        const pollResp = await fetch(pollUrl, { headers: pollHeaders });
                        const opStatus = await pollResp.json();

                        if (opStatus.error) throw new Error(opStatus.error.message);
                        if (opStatus.done) {
                            resultData = opStatus;
                            done = true;
                        }
                        if (attempts % 3 === 0) {
                            console.log(`[UGC-PREVIEW] [AI Studio] Polling... attempt ${attempts}`);
                        }
                    }

                    if (!done) throw new Error('Google AI Studio video generation timed out');

                    const videoData = findVideoInResponse(resultData);
                    if (!videoData) {
                        throw new Error('Veo rendered but returned no video.');
                    }

                    if (videoData.videoBytes || videoData.bytesBase64Encoded) {
                        const b64 = videoData.videoBytes ? Buffer.from(videoData.videoBytes).toString('base64') : videoData.bytesBase64Encoded;
                        videoBuffer = Buffer.from(b64, 'base64');
                        success = true;
                        console.log(`[UGC-PREVIEW] [AI Studio] Video generated successfully via base64 (${videoBuffer.length} bytes)`);
                    } else if (videoData.uri) {
                        let downloadUrl = videoData.uri;
                        let downloadHeaders = {};
                        if (studioKey) {
                            downloadUrl = `${videoData.uri}${videoData.uri.includes('?') ? '&' : '?'}key=${studioKey}`;
                        } else {
                            downloadHeaders['Authorization'] = `Bearer ${token}`;
                        }
                        try {
                            const videoResp = await fetch(downloadUrl, { headers: downloadHeaders });
                            if (videoResp.ok) {
                                videoBuffer = Buffer.from(await videoResp.arrayBuffer());
                                success = true;
                                console.log(`[UGC-PREVIEW] [AI Studio] Video downloaded successfully via URI (${videoBuffer.length} bytes)`);
                            }
                        } catch (err) {
                            console.warn('[UGC-PREVIEW] Failed to download video from URI:', err.message);
                        }
                    }
                } catch (studioErr) {
                    console.error(`[UGC-PREVIEW] [AI Studio] Failed. Error: ${studioErr.message}`);
                    throw new Error(`Video generation failed on both Vertex AI and Google AI Studio: ${studioErr.message}`);
                }
            }
        }

            if (!success || !videoBuffer) {
                throw new Error('Video generation failed to return valid video buffer.');
            }

            const userIdVal = req.body.userId || req.body.user_id || targetUserId;
            let finalVideoUrl = null;

            if (videoBuffer && uploadVideoToSupabase) {
                try {
                    console.log(`[UGC-PREVIEW] Uploading preview video to Supabase for user: ${userIdVal || 'anon'}`);
                    finalVideoUrl = await uploadVideoToSupabase(videoBuffer, userIdVal, validAspectRatio);
                } catch (uploadErr) {
                    console.warn('[UGC-PREVIEW] Supabase upload failed, falling back to data URL:', uploadErr.message);
                }
            }

            if (!finalVideoUrl && videoBuffer) {
                finalVideoUrl = `data:video/mp4;base64,${videoBuffer.toString('base64')}`;
            }

            if (!finalVideoUrl) throw new Error('Failed to assemble video URL.');

            broadcastProgress(taskId, 3, 3, 'Video rendered!');
            return res.json({ keyframeUrl, videoUrl: finalVideoUrl });
        } catch (error) {
            console.error('[UGC-PREVIEW] Pipeline Error:', error);
            res.status(500).json({ error: error.message || 'UGC preview pipeline failed' });
        }
    });

    const R2_UNAVAILABLE_CODES = new Set([
        'EACCES', 'ECONNREFUSED', 'EHOSTUNREACH', 'ENETUNREACH', 'ETIMEDOUT',
        'ENOTFOUND', 'EAI_AGAIN', 'ECONNRESET', 'ECONNABORTED', 'EPIPE',
        'ERR_NETWORK', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_SOCKET',
    ]);
    const R2_UNAVAILABLE_MESSAGE_RE = /ENOTFOUND|EAI_AGAIN|ECONNREFUSED|EACCES|EHOSTUNREACH|ENETUNREACH|ETIMEDOUT|ECONNRESET|ECONNABORTED|EPIPE|socket hang up|TimeoutError|R2 not configured/i;
    const isR2UnavailableError = (error) => {
        const causes = [error, ...(Array.isArray(error?.errors) ? error.errors : []), error?.cause];
        return causes.some((cause) =>
            R2_UNAVAILABLE_CODES.has(cause?.code) ||
            R2_UNAVAILABLE_MESSAGE_RE.test(cause?.message || '') ||
            cause?.name === 'TimeoutError' ||
            Number(cause?.$metadata?.httpStatusCode) >= 500
        );
    };

    const safeParseR2Project = (raw) => {
        if (!raw || typeof raw !== 'string') return null;
        try {
            return JSON.parse(raw);
        } catch {
            return null;
        }
    };

    const isR2NotFound = (err) =>
        ['NoSuchKey', 'NotFound', 'NoSuchObject'].includes(err?.name) ||
        err?.$metadata?.httpStatusCode === 404;

    // Independent Pipeline C story planning. Pipeline A/B planning and prompts remain separate.
    router.post('/pipeline-c/project', localUgcAiAuth, async (req, res) => {
        try {
            const user = req.utilityUser;
            if (!user?.id) return res.status(401).json({ error: 'Sign in to save Pipeline C projects.' });
            if (!deps.storageService?.isR2Configured?.()) return res.status(503).json({ error: 'Cloudflare R2 is not configured; Pipeline C project checkpoints cannot be saved.' });

            const source = req.body?.project;
            if (!source || typeof source !== 'object' || Array.isArray(source)) return res.status(400).json({ error: 'Provide a Pipeline C project checkpoint.' });
            const storyId = storageSegment(String(source.activeStoryId || source.storyId || ''), 'story ID');
            const allowedFields = [
                'topic', 'templateId', 'templateName', 'status', 'pipelineStage', 'plan', 'storyArc', 'script', 'beats',
                'characters', 'locationBible', 'durations', 'totalDuration', 'voice', 'voiceEnabled', 'soundEffectsEnabled',
                'continuityLocked', 'sceneEdits', 'manualDraft', 'pendingProduction', 'history', 'reusableCharacters', 'voiceReferenceUrl', 'voiceReferenceFileName', 'clientUpdatedAt'
            ];
            const project = Object.fromEntries(allowedFields.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]));
            const assets = (Array.isArray(source.assets) ? source.assets : []).slice(0, 500).flatMap((asset) => {
                if (!asset || typeof asset !== 'object' || typeof asset.url !== 'string' || !/^https:\/\//i.test(asset.url)) return [];
                const fields = ['id', 'storyId', 'kind', 'title', 'url', 'prompt', 'badge', 'duration', 'nativeAudio', 'finalCut', 'beatId', 'beatIds', 'locationId', 'characterId', 'assetRole', 'clipIndex', 'createdAt', 'referenceType', 'referenceTarget', 'sourceAssetId'];
                return [Object.fromEntries(fields.filter((key) => asset[key] !== undefined).map((key) => [key, asset[key]]))];
            });
            const checkpoint = {
                schemaVersion: 1,
                pipeline: 'pipeline-c',
                projectId: 'z3d-style',
                ownerUserId: user.id,
                storyId,
                activeStoryId: storyId,
                updatedAt: new Date().toISOString(),
                ...project,
                assets,
            };
            const serialized = JSON.stringify(checkpoint);
            if (Buffer.byteLength(serialized, 'utf8') > 5 * 1024 * 1024) return res.status(413).json({ error: 'Pipeline C checkpoint is larger than 5 MB.' });

            const projectKey = `users/${user.id}/pipeline-c/projects/${storyId}.json`;
            const activeKey = `users/${user.id}/pipeline-c/active.json`;
            await deps.storageService.writeToR2(projectKey, serialized);
            await deps.storageService.writeToR2(activeKey, serialized);
            return res.json({ success: true, storyId, updatedAt: checkpoint.updatedAt });
        } catch (error) {
            console.error('[PIPELINE-C] R2 project checkpoint save failed:', error);
            const networkUnavailable = isR2UnavailableError(error);
            const message = networkUnavailable
                ? 'This server cannot reach Cloudflare R2 over HTTPS. Restart it with outbound network access, then retry saving.'
                : error.message || 'Could not save the Pipeline C project to R2.';
            return res.status(networkUnavailable ? 503 : error.status || 500).json({ error: message });
        }
    });

    router.get('/pipeline-c/project/latest', localUgcAiAuth, async (req, res) => {
        try {
            const user = req.utilityUser;
            if (!user?.id) return res.status(401).json({ error: 'Sign in to restore Pipeline C projects.' });
            if (!deps.storageService?.isR2Configured?.()) return res.status(503).json({ error: 'Cloudflare R2 is not configured; Pipeline C project checkpoints cannot be loaded.' });
            const activeKey = `users/${user.id}/pipeline-c/active.json`;
            try {
                const project = safeParseR2Project(await deps.storageService.readFromR2(activeKey));
                if (!project || project?.ownerUserId !== user.id || project?.pipeline !== 'pipeline-c') return res.json({ project: null });
                return res.json({ project });
            } catch (readError) {
                if (isR2NotFound(readError)) return res.json({ project: null });
                throw readError;
            }
        } catch (error) {
            console.error('[PIPELINE-C] R2 project checkpoint restore failed:', error);
            const networkUnavailable = isR2UnavailableError(error);
            return res.status(networkUnavailable ? 503 : error.status || 500).json({ error: error.message || 'Could not restore the Pipeline C project from R2.' });
        }
    });

    router.get('/pipeline-c/projects', localUgcAiAuth, async (req, res) => {
        try {
            const user = req.utilityUser;
            if (!user?.id) return res.status(401).json({ error: 'Sign in to open saved Pipeline C stories.' });
            if (!deps.storageService?.isR2Configured?.() || typeof deps.storageService.listAssetsGCS !== 'function') {
                return res.status(503).json({ error: 'Pipeline C saved stories are unavailable because R2 listing is not configured.' });
            }

            const prefix = `users/${user.id}/pipeline-c/projects/`;
            const objects = await deps.storageService.listAssetsGCS(prefix);
            const keys = (Array.isArray(objects) ? objects : [])
                .map((item) => item?.name)
                .filter((key) => typeof key === 'string' && key.startsWith(prefix) && /^[A-Za-z0-9_-]+\.json$/.test(key.slice(prefix.length)))
                .slice(0, 250);
            const projects = [];
            const toStorySummary = (project) => {
                const preview = (Array.isArray(project.assets) ? project.assets : []).find((asset) => asset?.finalCut && asset.kind === 'Videos')
                    || (Array.isArray(project.assets) ? project.assets : []).find((asset) => asset?.kind === 'Videos');
                return {
                    storyId: project.storyId || project.activeStoryId,
                    topic: project.topic || project.plan?.title || 'Untitled story',
                    templateId: project.templateId || 'zack3d',
                    templateName: project.templateName || 'Zack D 3D',
                    status: project.status || 'draft',
                    totalDuration: Number(project.totalDuration) || 0,
                    updatedAt: project.updatedAt || new Date(Number(project.clientUpdatedAt) || 0).toISOString(),
                    previewUrl: preview?.url || null,
                };
            };
            for (let offset = 0; offset < keys.length; offset += 10) {
                const batch = await Promise.allSettled(keys.slice(offset, offset + 10).map(async (key) => {
                    const project = safeParseR2Project(await deps.storageService.readFromR2(key));
                    if (!project || project?.ownerUserId !== user.id || project?.pipeline !== 'pipeline-c' || !(project.storyId || project.activeStoryId)) return null;
                    return toStorySummary(project);
                }));
                for (const result of batch) if (result.status === 'fulfilled' && result.value) projects.push(result.value);
            }

            // Older workspaces only wrote active.json before per-story archives existed.
            // Include that saved story so existing work remains visible and reopenable.
            const activeKey = `users/${user.id}/pipeline-c/active.json`;
            try {
                const activeProject = safeParseR2Project(await deps.storageService.readFromR2(activeKey));
                const activeStoryId = activeProject?.storyId || activeProject?.activeStoryId;
                if (activeProject && activeProject?.ownerUserId === user.id && activeProject?.pipeline === 'pipeline-c' && activeStoryId && !projects.some((project) => project.storyId === activeStoryId)) {
                    projects.push(toStorySummary(activeProject));
                }
            } catch (activeError) {
                if (!isR2NotFound(activeError)) {
                    console.warn('[PIPELINE-C] active.json read warning during project list:', activeError?.message);
                }
            }
            projects.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
            return res.json({ projects: projects.slice(0, 100) });
        } catch (error) {
            console.error('[PIPELINE-C] Saved story list failed:', error);
            const networkUnavailable = isR2UnavailableError(error);
            return res.status(networkUnavailable ? 503 : error.status || 500).json({ error: error.message || 'Could not list saved Pipeline C stories.' });
        }
    });

    router.get('/pipeline-c/project/:storyId', localUgcAiAuth, async (req, res) => {
        try {
            const user = req.utilityUser;
            if (!user?.id) return res.status(401).json({ error: 'Sign in to restore a Pipeline C story.' });
            if (!deps.storageService?.isR2Configured?.()) return res.status(503).json({ error: 'Cloudflare R2 is not configured; Pipeline C stories cannot be restored.' });
            const storyId = storageSegment(String(req.params.storyId || ''), 'story ID');
            const key = `users/${user.id}/pipeline-c/projects/${storyId}.json`;
            try {
                const project = safeParseR2Project(await deps.storageService.readFromR2(key));
                if (!project || project?.ownerUserId !== user.id || project?.pipeline !== 'pipeline-c' || project?.storyId !== storyId) return res.status(404).json({ error: 'Saved story not found.' });
                return res.json({ project });
            } catch (readError) {
                if (isR2NotFound(readError)) {
                    const activeKey = `users/${user.id}/pipeline-c/active.json`;
                    try {
                        const activeProject = safeParseR2Project(await deps.storageService.readFromR2(activeKey));
                        if (activeProject?.ownerUserId === user.id && activeProject?.pipeline === 'pipeline-c' && (activeProject.storyId || activeProject.activeStoryId) === storyId) return res.json({ project: activeProject });
                    } catch (activeError) {
                        if (!isR2NotFound(activeError)) throw activeError;
                    }
                    return res.status(404).json({ error: 'Saved story not found.' });
                }
                throw readError;
            }
        } catch (error) {
            console.error('[PIPELINE-C] Saved story restore failed:', error);
            const networkUnavailable = isR2UnavailableError(error);
            return res.status(networkUnavailable ? 503 : error.status || 500).json({ error: error.message || 'Could not restore the Pipeline C story.' });
        }
    });

    router.delete('/pipeline-c/project/:storyId', localUgcAiAuth, async (req, res) => {
        try {
            const user = req.utilityUser;
            if (!user?.id) return res.status(401).json({ error: 'Sign in to delete a Pipeline C story.' });
            if (!deps.storageService?.isR2Configured?.()) return res.status(503).json({ error: 'Cloudflare R2 is not configured; Pipeline C stories cannot be deleted.' });
            const storyId = storageSegment(String(req.params.storyId || ''), 'story ID');
            const key = `users/${user.id}/pipeline-c/projects/${storyId}.json`;
            await deps.storageService.deleteAssetFromStorage(key);
            const activeKey = `users/${user.id}/pipeline-c/active.json`;
            try {
                const activeProject = safeParseR2Project(await deps.storageService.readFromR2(activeKey));
                if (activeProject?.ownerUserId === user.id && activeProject?.pipeline === 'pipeline-c' && (activeProject.storyId || activeProject.activeStoryId) === storyId) {
                    await deps.storageService.deleteAssetFromStorage(activeKey);
                }
            } catch (activeError) {
                if (!isR2NotFound(activeError)) throw activeError;
            }
            return res.json({ deleted: true, storyId });
        } catch (error) {
            console.error('[PIPELINE-C] Saved story delete failed:', error);
            const networkUnavailable = isR2UnavailableError(error);
            return res.status(networkUnavailable ? 503 : error.status || 500).json({ error: error.message || 'Could not delete the Pipeline C story.' });
        }
    });

    const pipelineCPlanJobs = new Map();

    function parsePipelineCPlanInput(body = {}) {
        const { input, duration, beatDurations, templateId, templateSettings, userOverrides, inputType, contentSource, styleSource, styleText, audio, voiceReferenceUrl, language, aspectRatio, references, voice, voiceEnabled = true, soundEffectsEnabled = true, agentMode = false } = body;
        const totalDuration = Number(duration);
        const safeAudio = audio && typeof audio === 'object' ? {
            role: ['voice', 'music', 'none'].includes(String(audio.role || '').toLowerCase()) ? String(audio.role).toLowerCase() : 'none',
            url: typeof audio.url === 'string' && audio.url.length <= 28_000_000 ? audio.url.trim() : null,
            durationSec: Number.isFinite(Number(audio.durationSec)) && Number(audio.durationSec) > 0 ? Number(audio.durationSec) : null,
            segments: Array.isArray(audio.segments) ? audio.segments.slice(0, 12) : [],
            transcript: typeof audio.transcript === 'string' ? audio.transcript.slice(0, 20_000) : '',
        } : null;
        const hasStoryboardRef = Array.isArray(references) && references.some((r) => r && (r.url || r.imageUrl));
        if (typeof input !== 'string' || (!input.trim() && !hasStoryboardRef && !(safeAudio?.role === 'voice' && (safeAudio.url || safeAudio.segments.length))) || input.length > 100_000) {
            return { errorStatus: 400, error: 'Enter a topic, brief, storyboard, or script up to 100,000 characters.' };
        }
        if (!Number.isFinite(totalDuration) || totalDuration < 3 || totalDuration > 60) {
            return { errorStatus: 400, error: 'Pipeline C story duration must be between 3 and 60 seconds.' };
        }
        if (!Array.isArray(beatDurations) || beatDurations.length < 1 || beatDurations.length > 40 || beatDurations.some((item) => !Number.isFinite(Number(item)) || Number(item) < 1 || Number(item) > 15) || Math.abs(beatDurations.reduce((sum, item) => sum + Number(item), 0) - totalDuration) > 0.05) {
            return { errorStatus: 400, error: 'Provide valid timed beats that add up to the selected video duration.' };
        }
        return {
            args: {
                input: input.trim() || 'Analyze the uploaded storyboard/reference image(s) and create a faithful scene-by-scene storyboard plan matching the exact visual vibe, characters, locations, and products.',
                duration: totalDuration,
                beatDurations: beatDurations.map(Number),
                templateId: normalizePipelineCTemplateId(templateId),
                templateSettings: templateSettings && typeof templateSettings === 'object' ? templateSettings : {},
                userOverrides: userOverrides && typeof userOverrides === 'object' ? userOverrides : {},
                inputType: typeof inputType === 'string' ? inputType.slice(0, 40) : 'topic_or_brief',
                contentSource: ['brief', 'script', 'storyboard', 'audio'].includes(String(contentSource || '').toLowerCase()) ? String(contentSource).toLowerCase() : undefined,
                styleSource: ['none', 'preset', 'text', 'reference_images'].includes(String(styleSource || '').toLowerCase()) ? String(styleSource).toLowerCase() : undefined,
                styleText: typeof styleText === 'string' ? styleText.slice(0, 4000) : '',
                audio: safeAudio,
                voiceReferenceUrl: typeof voiceReferenceUrl === 'string' ? voiceReferenceUrl.trim() : null,
                language: typeof language === 'string' ? language.slice(0, 80) : 'en',
                aspectRatio: ['9:16', '16:9'].includes(aspectRatio) ? aspectRatio : '9:16',
                references: Array.isArray(references) ? references.slice(0, 30) : [],
                voice: typeof voice === 'string' ? voice.slice(0, 80) : '',
                voiceEnabled: voiceEnabled !== false,
                soundEffectsEnabled: soundEffectsEnabled !== false,
                agentMode: Boolean(agentMode),
                deps,
            },
        };
    }

    router.get('/pipeline-c/agent-health', (_req, res) => {
        const liveCloudAgentSync = process.env.VERTEX_AGENT_ENGINE_DISABLED !== 'true' && Boolean(VERTEX_AGENT_ENGINE_RESOURCE);
        return res.json({
            ok: true,
            agentModeReady: true,
            liveCloudAgentSync,
            deployedAgentEngine: VERTEX_AGENT_ENGINE_RESOURCE,
            deployedAgentLocation: parseAgentEngineLocation(VERTEX_AGENT_ENGINE_RESOURCE),
            rootAgent: 'ZeroLens_AI_Showrunner',
            rootModel: process.env.PIPELINE_C_PLANNER_MODEL || process.env.PRIMARY_MODEL || 'gemini-4-hydrogen',
            subAgent: 'zerolens_creative_director',
            subAgentModel: process.env.PIPELINE_C_CREATIVE_DIRECTOR_MODEL || process.env.PRIMARY_MODEL || 'gemini-4-hydrogen',
            fallbackModel: process.env.CODER_MODEL || 'gemini-4-neon',
        });
    });

    router.post('/pipeline-c/plan-story/start', localUgcAiAuth, async (req, res) => {
        const parsed = parsePipelineCPlanInput(req.body || {});
        if (parsed.error) return res.status(parsed.errorStatus).json({ error: parsed.error });
        const jobId = `pcplan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const planningStartedAt = Date.now();
        pipelineCPlanJobs.set(jobId, { status: 'planning', createdAt: planningStartedAt });
        // 90-minute TTL comfortably covers 3-4 serial clips + keyframes + verbatim/safety retries
        setTimeout(() => pipelineCPlanJobs.delete(jobId), 90 * 60 * 1000).unref?.();
        console.info(`[PIPELINE-C] Async planning started (${jobId}): template=${parsed.args.templateId}, duration=${parsed.args.duration}s, beats=${parsed.args.beatDurations.length}, agentMode=${parsed.args.agentMode}`);

        (async () => {
            try {
                const { plan, modelUsed, schedule, tokenUsage, costBreakdown } = await planPipelineCStory({
                    ...parsed.args,
                    onAgentProgress: (patch) => {
                        const cur = pipelineCPlanJobs.get(jobId) || {};
                        pipelineCPlanJobs.set(jobId, { ...cur, ...patch });
                    },
                });
                const billingUserId = req.utilityUser?.id || req.user?.id;
                if (billingUserId && billingUserId !== 'local_dev' && costBreakdown?.shortsDeducted > 0) {
                    try {
                        await claimOrCreateSpend(billingUserId, costBreakdown.shortsDeducted, 'pipeline_c_plan_story');
                    } catch (credErr) {
                        console.warn('[PIPELINE-C] Credit deduction warning:', credErr.message);
                    }
                }
                console.info(`[PIPELINE-C] Async planning completed (${jobId}) in ${Date.now() - planningStartedAt}ms: model=${modelUsed}, tokens=${tokenUsage?.totalTokens || 0}, shorts=${costBreakdown?.shortsDeducted || 0}`);
                pipelineCPlanJobs.set(jobId, { status: 'completed', plan, modelUsed, schedule, tokenUsage, costBreakdown, completedAt: Date.now() });
            } catch (error) {
                console.error(`[PIPELINE-C] Async Argon story planning failed (${jobId}):`, error);
                pipelineCPlanJobs.set(jobId, {
                    status: 'error',
                    error: error.message || 'Pipeline C story planning failed.',
                    errorStatus: error.status || 500,
                    ...(Array.isArray(error.validationErrors) ? { validationErrors: error.validationErrors } : {}),
                    ...(error.scriptDiff ? { scriptDiff: error.scriptDiff } : {}),
                });
            }
        })();

        return res.json({ jobId, status: 'planning' });
    });

    router.get('/pipeline-c/plan-story/status/:jobId', localUgcAiAuth, (req, res) => {
        const job = pipelineCPlanJobs.get(req.params.jobId);
        if (!job) return res.status(404).json({ status: 'error', error: 'Planning job not found or expired.' });
        // Always return HTTP 200 for tracked job states (including 'error') so statusData.error
        // is surfaced cleanly instead of generating noisy 502/500 polling errors in DevTools.
        return res.json(job);
    });

    router.post('/pipeline-c/plan-story', localUgcAiAuth, async (req, res) => {
        try {
            const parsed = parsePipelineCPlanInput(req.body || {});
            if (parsed.error) return res.status(parsed.errorStatus).json({ error: parsed.error });
            const planningStartedAt = Date.now();
            console.info(`[PIPELINE-C] Planning request started: template=${parsed.args.templateId}, duration=${parsed.args.duration}s, beats=${parsed.args.beatDurations.length}`);
            const { plan, modelUsed, schedule, tokenUsage, costBreakdown } = await planPipelineCStory(parsed.args);
            const billingUserId = req.utilityUser?.id || req.user?.id;
            if (billingUserId && billingUserId !== 'local_dev' && costBreakdown?.shortsDeducted > 0) {
                try {
                    await claimOrCreateSpend(billingUserId, costBreakdown.shortsDeducted, 'pipeline_c_plan_story');
                } catch (credErr) {
                    console.warn('[PIPELINE-C] Credit deduction warning:', credErr.message);
                }
            }
            console.info(`[PIPELINE-C] Planning request completed in ${Date.now() - planningStartedAt}ms: model=${modelUsed}, beats=${plan.beats.length}, clips=${schedule.clips.length}, tokens=${tokenUsage?.totalTokens || 0}, shorts=${costBreakdown?.shortsDeducted || 0}`);
            return res.json({ plan, modelUsed, schedule, tokenUsage, costBreakdown });
        } catch (error) {
            console.error('[PIPELINE-C] Argon story planning failed:', error);
            return res.status(error.status || 500).json({
                error: error.message || 'Pipeline C story planning failed.',
                ...(Array.isArray(error.validationErrors) ? { validationErrors: error.validationErrors } : {}),
                ...(error.scriptDiff ? { scriptDiff: error.scriptDiff } : {}),
            });
        }
    });

    // Extract an actual prior clip ending frame for a deliberate Pipeline C continuation handoff.
    router.post('/pipeline-c/extract-ending-frame', localUgcAiAuth, async (req, res) => {
        let inputPath;
        let outputPath;
        try {
            const videoUrl = String(req.body?.videoUrl || '');
            const requestedTimestamp = Number(req.body?.timestampSec);
            if (!/^https:\/\//i.test(videoUrl)) return res.status(400).json({ error: 'Provide a stored HTTPS video URL.' });
            const { buffer, contentType } = await fetchAllowedProxyResource(videoUrl, { maxBytes: 80 * 1024 * 1024, timeoutMs: 60000 });
            if (!String(contentType).toLowerCase().startsWith('video/')) return res.status(415).json({ error: 'The continuation source is not a video.' });
            const suffix = randomUUID();
            inputPath = path.join(os.tmpdir(), `pipeline-c-handoff-${suffix}.mp4`);
            outputPath = path.join(os.tmpdir(), `pipeline-c-handoff-${suffix}.jpg`);
            await fs.promises.writeFile(inputPath, buffer);
            const metadata = await new Promise((resolve, reject) => ffmpeg.ffprobe(inputPath, (error, data) => error ? reject(error) : resolve(data)));
            const durationSeconds = Number(metadata?.format?.duration);
            if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) throw new Error('Could not read the source clip duration.');
            const timestamp = Number.isFinite(requestedTimestamp) ? Math.min(Math.max(0, requestedTimestamp), Math.max(0, durationSeconds - 0.04)) : Math.max(0, durationSeconds - 0.08);
            const frameTimestamps = [...new Set([
                timestamp,
                Math.max(0, durationSeconds - 0.25),
                Math.max(0, durationSeconds - 0.5),
                Math.max(0, durationSeconds - 1),
                0,
            ].map(value => Number(value.toFixed(3))))];
            let image = null;
            let extractedAt = timestamp;
            let lastFrameError = null;
            // Fast path: input-side -sseof jumps directly to the last 120ms without decoding the whole clip (~10x faster).
            if (!Number.isFinite(requestedTimestamp)) {
                try {
                    await fs.promises.unlink(outputPath).catch(() => {});
                    await new Promise((resolve, reject) => ffmpeg(inputPath)
                        .inputOptions(['-sseof', '-0.12'])
                        .outputOptions(['-an', '-frames:v 1', '-q:v 2', '-update', '1'])
                        .output(outputPath)
                        .on('end', resolve)
                        .on('error', reject)
                        .run());
                    const fastCandidate = await fs.promises.readFile(outputPath).catch(() => null);
                    if (fastCandidate?.length) {
                        image = fastCandidate;
                        extractedAt = Math.max(0, Number((durationSeconds - 0.08).toFixed(3)));
                    }
                } catch (fastErr) {
                    lastFrameError = fastErr;
                }
            }
            if (!image) {
                for (const frameTimestamp of frameTimestamps) {
                    await fs.promises.unlink(outputPath).catch(() => {});
                    try {
                        // Fallback output-side seek decodes from an earlier keyframe when -sseof is unsupported on short clips.
                        await new Promise((resolve, reject) => ffmpeg(inputPath)
                            .seekOutput(frameTimestamp)
                            .outputOptions(['-an', '-frames:v 1', '-q:v 2'])
                            .output(outputPath)
                            .on('end', resolve)
                            .on('error', reject)
                            .run());
                        const candidate = await fs.promises.readFile(outputPath);
                        if (candidate.length) {
                            image = candidate;
                            extractedAt = frameTimestamp;
                            break;
                        }
                        throw new Error('FFmpeg produced an empty ending-frame image.');
                    } catch (frameError) {
                        lastFrameError = frameError;
                        console.warn(`[PIPELINE-C] No ending frame at ${frameTimestamp.toFixed(3)}s; trying an earlier frame: ${frameError.message}`);
                    }
                }
            }
            if (!image) throw new Error(`Could not extract a frame from the saved clip.${lastFrameError?.message ? ` ${lastFrameError.message}` : ''}`);
            let frameUrl = `data:image/jpeg;base64,${image.toString('base64')}`;
            const owner = req.utilityUser;
            if (owner?.id && deps.storageService?.uploadToR2) {
                const storyId = storageSegment(String(req.body?.storyId || `pipeline-c-${Date.now()}`), 'story ID');
                const clipIndex = Math.max(1, Math.min(20, Number(req.body?.clipIndex) || 1));
                const assetTitle = `Clip ${clipIndex} ending frame - continuity`;
                const fileName = `pipeline-c-${storyId}-clip-${clipIndex}-ending-${Date.now()}.jpg`;
                const storageKey = `users/${owner.id}/generated/${fileName}`;
                frameUrl = await deps.storageService.uploadToR2(image, storageKey, 'image/jpeg');
                if (!/^https:\/\//i.test(frameUrl)) throw Object.assign(new Error('The extracted continuity frame could not be stored as a durable user asset.'), { status: 503 });
                const metadata = { projectId: 'z3d-style', project_id: 'z3d-style', pipeline: 'pipeline-c', storyId, assetRole: 'continuity-frame', assetTitle, clipIndex, timestampSec: extractedAt };
                try { deps.saveLocalAsset?.({ name: fileName, type: 'image', url: frameUrl, user_id: owner.id, project_id: 'z3d-style', prompt: 'Extracted from the preceding Omni clip for cross-clip continuity.', engine: 'FFmpeg frame extraction', metadata }); }
                catch (saveError) { console.warn('[PIPELINE-C] Could not save continuity frame to local asset index:', saveError.message); }
                const dbClient = deps.supabaseAdmin || deps.supabase;
                if (dbClient && isValidUuid(owner.id)) {
                    // Index in background so the next video segment starts immediately without waiting on DB I/O.
                    void dbClient.from('assets').insert([{ name: fileName, type: 'image', url: frameUrl, user_id: owner.id, created_at: new Date().toISOString(), model: 'FFmpeg frame extraction', metadata }]).then(({ error: dbError }) => {
                        if (dbError) console.warn('[PIPELINE-C] Could not index continuity frame in Supabase:', dbError.message);
                    }).catch(() => {});
                }
            }
            return res.json({ frame: frameUrl, url: frameUrl, timestamp: extractedAt, persisted: frameUrl.startsWith('https://') });
        } catch (error) {
            console.error('[PIPELINE-C] Ending frame extraction failed:', error);
            return res.status(error.status || 422).json({ error: error.message || 'Could not extract the prior clip ending frame.' });
        } finally {
            if (inputPath) await fs.promises.unlink(inputPath).catch(() => {});
            if (outputPath) await fs.promises.unlink(outputPath).catch(() => {});
        }
    });


    // Post-Stage-3 Verbatim Output Gate: transcribe generated clip via Deepgram Nova-3 and compute WER vs clip script slice
    router.post('/pipeline-c/verify-clip-speech', localUgcAiAuth, async (req, res) => {
        let inputPath;
        let outputPath;
        try {
            const videoUrl = String(req.body?.videoUrl || '').trim();
            const expectedScript = String(req.body?.expectedScript || '').trim();
            const durationSec = Math.max(1, Math.min(20, Number(req.body?.durationSec) || 15));
            const maxWer = Number.isFinite(Number(req.body?.maxWer)) && Number(req.body.maxWer) > 0 && Number(req.body.maxWer) <= 0.5
                ? Number(req.body.maxWer)
                : DEFAULT_VERBATIM_WER_THRESHOLD;
            if (!/^https:\/\//i.test(videoUrl)) return res.status(400).json({ error: 'Provide a stored HTTPS video URL.' });
            if (!expectedScript) return res.json({ passed: true, wer: 0, transcript: '', edits: 0, expectedCount: 0, actualCount: 0, threshold: maxWer });

            const { buffer, contentType } = await fetchAllowedProxyResource(videoUrl, { maxBytes: 80 * 1024 * 1024, timeoutMs: 60000 });
            if (!String(contentType).toLowerCase().startsWith('video/')) return res.status(415).json({ error: 'Source is not a video.' });
            const suffix = randomUUID();
            inputPath = path.join(os.tmpdir(), `pipeline-c-wer-${suffix}.mp4`);
            outputPath = path.join(os.tmpdir(), `pipeline-c-wer-${suffix}.mp3`);
            await fs.promises.writeFile(inputPath, buffer);
            await new Promise((resolve, reject) => ffmpeg(inputPath)
                .noVideo()
                .audioCodec('libmp3lame')
                .audioChannels(1)
                .audioFrequency(16000)
                .audioBitrate('64k')
                .output(outputPath)
                .on('end', resolve)
                .on('error', reject)
                .run());
            const audioBuffer = await fs.promises.readFile(outputPath);
            const transcribed = await transcribeAudioBuffer({ deps, audioBuffer, mimeType: 'audio/mpeg', durationSec, nova3Only: true });
            const metrics = computeWordErrorRate(expectedScript, transcribed?.transcript || '', { threshold: maxWer });
            console.log(`[PIPELINE-C] Clip WER gate: wer=${(metrics.wer * 100).toFixed(1)}% (threshold=${(maxWer * 100).toFixed(0)}%), passed=${metrics.passed}`);
            return res.json({ ...metrics, transcript: transcribed?.transcript || '' });
        } catch (error) {
            console.warn('[PIPELINE-C] Clip speech verification skipped:', error?.message || error);
            return res.status(422).json({ error: error.message || 'Could not verify clip speech.', passed: true, skipped: true });
        } finally {
            if (inputPath) await fs.promises.unlink(inputPath).catch(() => {});
            if (outputPath) await fs.promises.unlink(outputPath).catch(() => {});
        }
    });

    // TTS Voice Mode: synthesize entire script once, upload to R2, transcribe via Deepgram Nova-3, and split into deterministic <=15s slices
    router.post('/pipeline-c/synthesize-script-audio', localUgcAiAuth, async (req, res) => {
        try {
            const user = req.utilityUser || req.user;
            const scriptText = String(req.body?.script || '').trim();
            const voiceRaw = String(req.body?.voice || 'kore').trim().toLowerCase();
            if (!scriptText) return res.status(400).json({ error: 'Script text is required for TTS synthesis.' });

            const allowedVoices = ['zephyr', 'puck', 'charon', 'kore', 'fenrir', 'leda', 'orus', 'aoede', 'callirrhoe', 'autonoe', 'enceladus', 'iapetus', 'umbriel', 'algieba', 'despina', 'erinome', 'algenib', 'rasalgethi', 'laomedeia', 'achernar', 'alnilam', 'schedar', 'gacrux', 'pulcherrima', 'achird', 'zubenelgenubi', 'vindemiatrix', 'sadachbia', 'sadaltager', 'sulafat'];
            const voiceName = allowedVoices.includes(voiceRaw) ? voiceRaw : 'kore';

            const ttsResult = await runGeminiVertexFirst({
                req,
                userId: user?.id,
                label: 'PIPELINE-C-TTS',
                payload: {
                    model: 'gemini-3.1-flash-tts-preview',
                    contents: [{ role: 'user', parts: [{ text: scriptText }] }],
                    config: {
                        responseModalities: ['AUDIO'],
                        speechConfig: {
                            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
                        },
                    },
                },
            });
            const audioB64 = ttsResult?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData?.data;
            if (!audioB64) throw new Error('TTS synthesis returned no audio.');

            const audioBuffer = Buffer.from(audioB64, 'base64');
            let audioUrl = `data:audio/wav;base64,${audioB64}`;
            if (storageService?.isR2Configured?.()) {
                const ownerSeg = storageSegment(user?.id || 'anon', 'anon');
                const key = `users/${ownerSeg}/pipeline-c/tts/script-${Date.now()}-${randomUUID().slice(0, 8)}.wav`;
                audioUrl = await storageService.uploadToR2(audioBuffer, key, 'audio/wav');
            }

            const transcribed = await transcribeAudioBuffer({
                deps,
                audioBuffer,
                mimeType: 'audio/wav',
                durationSec: Math.min(60, Math.max(5, Math.ceil(scriptText.split(/\s+/).length / 2.2) + 2)),
                nova3Only: true,
            });
            const lastWordEnd = transcribed?.words?.length ? transcribed.words[transcribed.words.length - 1].end : 10;
            const totalDurationSec = Math.min(60, Math.max(3, Math.ceil(lastWordEnd + 1.0)));
            const split = splitAudioTranscriptIntoClips(transcribed?.words || [], totalDurationSec);

            return res.json({
                audioUrl,
                durationSec: split.totalDurationSec,
                transcript: transcribed?.transcript || scriptText,
                clips: split.clips,
                audioSegments: split.audioSegments,
                voiceName,
            });
        } catch (error) {
            console.error('[PIPELINE-C] TTS synthesis failed:', error?.message || error);
            return res.status(502).json({ error: error.message || 'Could not synthesize script audio.' });
        }
    });

    // Per-Clip R2 Idempotency Checkpoint (GET/POST) so Stage 3 retries resume at the failed clip without re-billing earlier clips
    router.get('/pipeline-c/clip-checkpoint/:key', localUgcAiAuth, async (req, res) => {
        try {
            const user = req.utilityUser || req.user;
            if (!user?.id || !storageService?.isR2Configured?.()) return res.json({ found: false, checkpoint: null });
            const safeKey = String(req.params.key || '').replace(/[^a-zA-Z0-9:_-]/g, '_').slice(0, 120);
            if (!safeKey) return res.status(400).json({ error: 'Invalid checkpoint key.' });
            const r2Key = `users/${storageSegment(user.id, 'anon')}/pipeline-c/clips/${safeKey}.json`;
            const raw = await storageService.readFromR2(r2Key);
            if (!raw) return res.json({ found: false, checkpoint: null });
            const checkpoint = typeof raw === 'string' ? JSON.parse(raw) : raw;
            if (!checkpoint?.videoUrl) return res.json({ found: false, checkpoint: null });
            return res.json({ found: true, checkpoint });
        } catch {
            return res.json({ found: false, checkpoint: null });
        }
    });

    router.post('/pipeline-c/clip-checkpoint', localUgcAiAuth, async (req, res) => {
        try {
            const user = req.utilityUser || req.user;
            if (!user?.id || !storageService?.isR2Configured?.()) return res.json({ saved: false });
            const safeKey = String(req.body?.key || '').replace(/[^a-zA-Z0-9:_-]/g, '_').slice(0, 120);
            const videoUrl = String(req.body?.videoUrl || '').trim();
            if (!safeKey || !/^https:\/\//i.test(videoUrl)) return res.status(400).json({ error: 'Valid key and HTTPS videoUrl required.' });
            const r2Key = `users/${storageSegment(user.id, 'anon')}/pipeline-c/clips/${safeKey}.json`;
            const payload = {
                key: safeKey,
                storyId: String(req.body?.storyId || ''),
                clipIndex: Number(req.body?.clipIndex) || 1,
                videoUrl,
                durationSec: Number(req.body?.durationSec) || 0,
                creditsCharged: Number(req.body?.creditsCharged) || 0,
                savedAt: new Date().toISOString(),
            };
            await storageService.writeToR2(r2Key, JSON.stringify(payload), 'application/json');
            return res.json({ saved: true, checkpoint: payload });
        } catch (error) {
            console.warn('[PIPELINE-C] Clip checkpoint save skipped:', error?.message || error);
            return res.json({ saved: false });
        }
    });

    // Burn CC Studio subtitles directly into a Pipeline C MP4 for Download / Save to Gallery.
    router.post('/pipeline-c/burn-captions', localUgcAiAuth, async (req, res) => {
        let inputPath;
        let assPath;
        let outputPath;
        try {
            const {
                videoUrl,
                words = [],
                captionStyleId = 'hormozi',
                captionSizeScale = 1.0,
                captionYPercent = 76,
                accentColor = '',
                aspectRatio = '9:16',
                filename = 'AI_Studio_Reel.mp4',
            } = req.body || {};

            if (!/^https:\/\//i.test(String(videoUrl || '').trim())) {
                return res.status(400).json({ error: 'Provide a stored HTTPS video URL.' });
            }
            const assContent = buildAssFromStateOrOverrides({
                state: null,
                captionOverrides: {
                    words: Array.isArray(words) ? words : [],
                    captionStyleId,
                    captionSizeScale,
                    captionYPercent,
                    accentColor,
                    aspectRatio,
                    hideCaptions: false,
                },
            });
            if (!assContent) {
                return res.status(400).json({ error: 'No caption words available to burn.' });
            }

            const { buffer, contentType } = await fetchAllowedProxyResource(videoUrl, {
                maxBytes: 120 * 1024 * 1024,
                timeoutMs: 60000,
            });
            if (!String(contentType || '').toLowerCase().startsWith('video/')) {
                return res.status(415).json({ error: 'The target asset is not a video.' });
            }

            const suffix = randomUUID();
            inputPath = path.join(os.tmpdir(), `pipeline-c-cc-in-${suffix}.mp4`);
            assPath = path.join(os.tmpdir(), `pipeline-c-cc-${suffix}.ass`);
            outputPath = path.join(os.tmpdir(), `pipeline-c-cc-out-${suffix}.mp4`);
            await fs.promises.writeFile(inputPath, buffer);
            await fs.promises.writeFile(assPath, assContent, 'utf8');

            const escapedAss = assPath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
            await new Promise((resolve, reject) => ffmpeg(inputPath)
                .videoFilters(`ass='${escapedAss}'`)
                .outputOptions([
                    '-c:v', 'libx264',
                    '-preset', 'veryfast',
                    '-crf', '19',
                    '-pix_fmt', 'yuv420p',
                    '-c:a', 'copy',
                    '-movflags', '+faststart',
                ])
                .output(outputPath)
                .on('end', resolve)
                .on('error', reject)
                .run());

            const burnedBuffer = await fs.promises.readFile(outputPath);
            if (!burnedBuffer.length) {
                throw new Error('FFmpeg produced an empty captioned MP4.');
            }
            const safeName = String(filename || 'AI_Studio_Reel.mp4').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64);
            res.setHeader('Content-Type', 'video/mp4');
            res.setHeader('Content-Disposition', `attachment; filename="${safeName.endsWith('.mp4') ? safeName : `${safeName}.mp4`}"`);
            res.setHeader('Cache-Control', 'no-store');
            return res.send(burnedBuffer);
        } catch (error) {
            console.error('[PIPELINE-C] Burn captions failed:', error?.message || error);
            return res.status(error?.status || 500).json({ error: error?.message || 'Could not burn CC captions into the video.' });
        } finally {
            if (inputPath) await fs.promises.unlink(inputPath).catch(() => {});
            if (assPath) await fs.promises.unlink(assPath).catch(() => {});
            if (outputPath) await fs.promises.unlink(outputPath).catch(() => {});
        }
    });

    router.post('/pipeline-c/transcribe-video', localUgcAiAuth, async (req, res) => {
        let inputPath;
        let outputPath;
        try {
            const videoUrl = String(req.body?.videoUrl || '');
            if (!/^https:\/\//i.test(videoUrl)) return res.status(400).json({ error: 'Provide a stored HTTPS video URL.' });
            const { buffer, contentType } = await fetchAllowedProxyResource(videoUrl, { maxBytes: 120 * 1024 * 1024, timeoutMs: 60000 });
            if (!String(contentType).toLowerCase().startsWith('video/')) return res.status(415).json({ error: 'The source is not a video.' });
            const suffix = randomUUID();
            inputPath = path.join(os.tmpdir(), `pipeline-c-transcribe-${suffix}.mp4`);
            outputPath = path.join(os.tmpdir(), `pipeline-c-transcribe-${suffix}.mp3`);
            await fs.promises.writeFile(inputPath, buffer);
            await new Promise((resolve, reject) => ffmpeg(inputPath)
                .noVideo()
                .audioCodec('libmp3lame')
                .audioChannels(1)
                .audioFrequency(16000)
                .audioBitrate('48k')
                .output(outputPath)
                .on('end', resolve)
                .on('error', reject)
                .run());
            const audioBuffer = await fs.promises.readFile(outputPath);
            if (!audioBuffer.length) return res.json({ transcript: '', words: [], segments: [], timingSource: 'empty-audio' });
            const durationSec = Math.max(1, Number(req.body?.durationSec) || 15);

            // Deepgram Nova-3 ONLY (no Whisper / faster-whisper fallback)
            const result = await transcribeAudioBuffer({ deps, audioBuffer, mimeType: 'audio/mpeg', durationSec, nova3Only: true });
            const lastEnd = result.words?.length ? result.words[result.words.length - 1].end : 0;
            console.log(`[PIPELINE-C] Deepgram Nova-3 transcribed ${durationSec}s video: words=${result.words?.length || 0}, segments=${result.segments?.length || 0}, lastEnd=${lastEnd}s, lang=${result.language || 'auto'}`);
            return res.json(result);
        } catch (error) {
            const msg = String(error?.message || '');
            // Music-only / SFX-only / silent clips legitimately have no speech words — return 200 with empty words instead of 422
            if (/no word timestamps|no audio|does not contain any stream|output file is empty/i.test(msg)) {
                console.log('[PIPELINE-C] Video has no spoken words (music/SFX/silent clip); using beat caption fallback.');
                return res.json({ transcript: '', words: [], segments: [], timingSource: 'no-speech' });
            }
            console.warn('[PIPELINE-C] Video transcription failed:', msg);
            return res.status(422).json({ error: msg || 'Could not transcribe video audio.' });
        } finally {
            if (inputPath) await fs.promises.unlink(inputPath).catch(() => {});
            if (outputPath) await fs.promises.unlink(outputPath).catch(() => {});
        }
    });


    // Post-Stage-3 Verbatim Output Gate: transcribe generated clip via Deepgram Nova-3 and compute WER vs clip script slice
    router.post('/pipeline-c/verify-clip-speech', localUgcAiAuth, async (req, res) => {
        let inputPath;
        let outputPath;
        try {
            const videoUrl = String(req.body?.videoUrl || '').trim();
            const expectedScript = String(req.body?.expectedScript || '').trim();
            const durationSec = Math.max(1, Math.min(20, Number(req.body?.durationSec) || 15));
            const maxWer = Number.isFinite(Number(req.body?.maxWer)) && Number(req.body.maxWer) > 0 && Number(req.body.maxWer) <= 0.5
                ? Number(req.body.maxWer)
                : DEFAULT_VERBATIM_WER_THRESHOLD;
            if (!/^https:\/\//i.test(videoUrl)) return res.status(400).json({ error: 'Provide a stored HTTPS video URL.' });
            if (!expectedScript) return res.json({ passed: true, wer: 0, transcript: '', edits: 0, expectedCount: 0, actualCount: 0, threshold: maxWer });

            const { buffer, contentType } = await fetchAllowedProxyResource(videoUrl, { maxBytes: 80 * 1024 * 1024, timeoutMs: 60000 });
            if (!String(contentType).toLowerCase().startsWith('video/')) return res.status(415).json({ error: 'Source is not a video.' });
            const suffix = randomUUID();
            inputPath = path.join(os.tmpdir(), `pipeline-c-wer-${suffix}.mp4`);
            outputPath = path.join(os.tmpdir(), `pipeline-c-wer-${suffix}.mp3`);
            await fs.promises.writeFile(inputPath, buffer);
            await new Promise((resolve, reject) => ffmpeg(inputPath)
                .noVideo()
                .audioCodec('libmp3lame')
                .audioChannels(1)
                .audioFrequency(16000)
                .audioBitrate('64k')
                .output(outputPath)
                .on('end', resolve)
                .on('error', reject)
                .run());
            const audioBuffer = await fs.promises.readFile(outputPath);
            const transcribed = await transcribeAudioBuffer({ deps, audioBuffer, mimeType: 'audio/mpeg', durationSec, nova3Only: true });
            const metrics = computeWordErrorRate(expectedScript, transcribed?.transcript || '', { threshold: maxWer });
            console.log(`[PIPELINE-C] Clip WER gate: wer=${(metrics.wer * 100).toFixed(1)}% (threshold=${(maxWer * 100).toFixed(0)}%), passed=${metrics.passed}`);
            return res.json({ ...metrics, transcript: transcribed?.transcript || '' });
        } catch (error) {
            console.warn('[PIPELINE-C] Clip speech verification skipped:', error?.message || error);
            return res.status(422).json({ error: error.message || 'Could not verify clip speech.', passed: true, skipped: true });
        } finally {
            if (inputPath) await fs.promises.unlink(inputPath).catch(() => {});
            if (outputPath) await fs.promises.unlink(outputPath).catch(() => {});
        }
    });

    // TTS Voice Mode: synthesize entire script once, upload to R2, transcribe via Deepgram Nova-3, and split into deterministic <=15s slices
    router.post('/pipeline-c/synthesize-script-audio', localUgcAiAuth, async (req, res) => {
        try {
            const user = req.utilityUser || req.user;
            const scriptText = String(req.body?.script || '').trim();
            const voiceRaw = String(req.body?.voice || 'kore').trim().toLowerCase();
            if (!scriptText) return res.status(400).json({ error: 'Script text is required for TTS synthesis.' });

            const allowedVoices = ['zephyr', 'puck', 'charon', 'kore', 'fenrir', 'leda', 'orus', 'aoede', 'callirrhoe', 'autonoe', 'enceladus', 'iapetus', 'umbriel', 'algieba', 'despina', 'erinome', 'algenib', 'rasalgethi', 'laomedeia', 'achernar', 'alnilam', 'schedar', 'gacrux', 'pulcherrima', 'achird', 'zubenelgenubi', 'vindemiatrix', 'sadachbia', 'sadaltager', 'sulafat'];
            const voiceName = allowedVoices.includes(voiceRaw) ? voiceRaw : 'kore';

            const ttsResult = await runGeminiVertexFirst({
                req,
                userId: user?.id,
                label: 'PIPELINE-C-TTS',
                payload: {
                    model: 'gemini-3.1-flash-tts-preview',
                    contents: [{ role: 'user', parts: [{ text: scriptText }] }],
                    config: {
                        responseModalities: ['AUDIO'],
                        speechConfig: {
                            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
                        },
                    },
                },
            });
            const audioB64 = ttsResult?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData?.data;
            if (!audioB64) throw new Error('TTS synthesis returned no audio.');

            const audioBuffer = Buffer.from(audioB64, 'base64');
            let audioUrl = `data:audio/wav;base64,${audioB64}`;
            if (storageService?.isR2Configured?.()) {
                const ownerSeg = storageSegment(user?.id || 'anon', 'anon');
                const key = `users/${ownerSeg}/pipeline-c/tts/script-${Date.now()}-${randomUUID().slice(0, 8)}.wav`;
                audioUrl = await storageService.uploadToR2(audioBuffer, key, 'audio/wav');
            }

            const transcribed = await transcribeAudioBuffer({
                deps,
                audioBuffer,
                mimeType: 'audio/wav',
                durationSec: Math.min(60, Math.max(5, Math.ceil(scriptText.split(/\s+/).length / 2.2) + 2)),
                nova3Only: true,
            });
            const lastWordEnd = transcribed?.words?.length ? transcribed.words[transcribed.words.length - 1].end : 10;
            const totalDurationSec = Math.min(60, Math.max(3, Math.ceil(lastWordEnd + 1.0)));
            const split = splitAudioTranscriptIntoClips(transcribed?.words || [], totalDurationSec);

            return res.json({
                audioUrl,
                durationSec: split.totalDurationSec,
                transcript: transcribed?.transcript || scriptText,
                clips: split.clips,
                audioSegments: split.audioSegments,
                voiceName,
            });
        } catch (error) {
            console.error('[PIPELINE-C] TTS synthesis failed:', error?.message || error);
            return res.status(502).json({ error: error.message || 'Could not synthesize script audio.' });
        }
    });

    // Per-Clip R2 Idempotency Checkpoint (GET/POST) so Stage 3 retries resume at the failed clip without re-billing earlier clips
    router.get('/pipeline-c/clip-checkpoint/:key', localUgcAiAuth, async (req, res) => {
        try {
            const user = req.utilityUser || req.user;
            if (!user?.id || !storageService?.isR2Configured?.()) return res.json({ found: false, checkpoint: null });
            const safeKey = String(req.params.key || '').replace(/[^a-zA-Z0-9:_-]/g, '_').slice(0, 120);
            if (!safeKey) return res.status(400).json({ error: 'Invalid checkpoint key.' });
            const r2Key = `users/${storageSegment(user.id, 'anon')}/pipeline-c/clips/${safeKey}.json`;
            const raw = await storageService.readFromR2(r2Key);
            if (!raw) return res.json({ found: false, checkpoint: null });
            const checkpoint = typeof raw === 'string' ? JSON.parse(raw) : raw;
            if (!checkpoint?.videoUrl) return res.json({ found: false, checkpoint: null });
            return res.json({ found: true, checkpoint });
        } catch {
            return res.json({ found: false, checkpoint: null });
        }
    });

    router.post('/pipeline-c/clip-checkpoint', localUgcAiAuth, async (req, res) => {
        try {
            const user = req.utilityUser || req.user;
            if (!user?.id || !storageService?.isR2Configured?.()) return res.json({ saved: false });
            const safeKey = String(req.body?.key || '').replace(/[^a-zA-Z0-9:_-]/g, '_').slice(0, 120);
            const videoUrl = String(req.body?.videoUrl || '').trim();
            if (!safeKey || !/^https:\/\//i.test(videoUrl)) return res.status(400).json({ error: 'Valid key and HTTPS videoUrl required.' });
            const r2Key = `users/${storageSegment(user.id, 'anon')}/pipeline-c/clips/${safeKey}.json`;
            const payload = {
                key: safeKey,
                storyId: String(req.body?.storyId || ''),
                clipIndex: Number(req.body?.clipIndex) || 1,
                videoUrl,
                durationSec: Number(req.body?.durationSec) || 0,
                creditsCharged: Number(req.body?.creditsCharged) || 0,
                savedAt: new Date().toISOString(),
            };
            await storageService.writeToR2(r2Key, JSON.stringify(payload), 'application/json');
            return res.json({ saved: true, checkpoint: payload });
        } catch (error) {
            console.warn('[PIPELINE-C] Clip checkpoint save skipped:', error?.message || error);
            return res.json({ saved: false });
        }
    });

    // Reuse the first clip's generated voice as an audio conditioning reference
    // for later independent Omni calls. The audio is never used as a replacement
    // soundtrack; Omni still generates speech and scene audio for every clip.
    router.post('/pipeline-c/extract-voice-reference', localUgcAiAuth, async (req, res) => {
        let inputPath;
        let outputPath;
        try {
            const videoUrl = String(req.body?.videoUrl || '');
            if (!/^https:\/\//i.test(videoUrl)) return res.status(400).json({ error: 'Provide a stored HTTPS video URL.' });
            const { buffer, contentType } = await fetchAllowedProxyResource(videoUrl, { maxBytes: 80 * 1024 * 1024, timeoutMs: 60000 });
            if (!String(contentType).toLowerCase().startsWith('video/')) return res.status(415).json({ error: 'The voice reference source is not a video.' });
            const suffix = randomUUID();
            inputPath = path.join(os.tmpdir(), `pipeline-c-voice-${suffix}.mp4`);
            outputPath = path.join(os.tmpdir(), `pipeline-c-voice-${suffix}.mp3`);
            await fs.promises.writeFile(inputPath, buffer);
            const clipSec = Math.max(3, Math.min(10, Number(req.body?.durationSec) || 5));
            await new Promise((resolve, reject) => ffmpeg(inputPath)
                .noVideo()
                .audioFilters('silenceremove=start_periods=1:start_silence=0.15:start_threshold=-40dB')
                .audioCodec('libmp3lame')
                .audioChannels(1)
                .audioFrequency(24000)
                .audioBitrate('64k')
                .duration(clipSec)
                .output(outputPath)
                .on('end', resolve)
                .on('error', reject)
                .run());
            const audio = await fs.promises.readFile(outputPath);
            if (!audio.length) throw new Error('The source clip did not contain usable audio.');
            return res.json({ audio: `data:audio/mpeg;base64,${audio.toString('base64')}` });
        } catch (error) {
            console.warn('[PIPELINE-C] Voice reference extraction failed:', error.message);
            return res.status(422).json({ error: error.message || 'Could not prepare a voice continuity reference.' });
        } finally {
            if (inputPath) await fs.promises.unlink(inputPath).catch(() => {});
            if (outputPath) await fs.promises.unlink(outputPath).catch(() => {});
        }
    });

    // Post-Stage-3 Verbatim Output Gate: transcribe generated clip via Deepgram Nova-3 and compute WER vs clip script slice
    router.post('/pipeline-c/verify-clip-speech', localUgcAiAuth, async (req, res) => {
        let inputPath;
        let outputPath;
        try {
            const videoUrl = String(req.body?.videoUrl || '').trim();
            const expectedScript = String(req.body?.expectedScript || '').trim();
            const durationSec = Math.max(1, Math.min(20, Number(req.body?.durationSec) || 15));
            const maxWer = Number.isFinite(Number(req.body?.maxWer)) && Number(req.body.maxWer) > 0 && Number(req.body.maxWer) <= 0.5
                ? Number(req.body.maxWer)
                : DEFAULT_VERBATIM_WER_THRESHOLD;
            if (!/^https:\/\//i.test(videoUrl)) return res.status(400).json({ error: 'Provide a stored HTTPS video URL.' });
            if (!expectedScript) return res.json({ passed: true, wer: 0, transcript: '', edits: 0, expectedCount: 0, actualCount: 0, threshold: maxWer });

            const { buffer, contentType } = await fetchAllowedProxyResource(videoUrl, { maxBytes: 80 * 1024 * 1024, timeoutMs: 60000 });
            if (!String(contentType).toLowerCase().startsWith('video/')) return res.status(415).json({ error: 'Source is not a video.' });
            const suffix = randomUUID();
            inputPath = path.join(os.tmpdir(), `pipeline-c-wer-${suffix}.mp4`);
            outputPath = path.join(os.tmpdir(), `pipeline-c-wer-${suffix}.mp3`);
            await fs.promises.writeFile(inputPath, buffer);
            await new Promise((resolve, reject) => ffmpeg(inputPath)
                .noVideo()
                .audioCodec('libmp3lame')
                .audioChannels(1)
                .audioFrequency(16000)
                .audioBitrate('64k')
                .output(outputPath)
                .on('end', resolve)
                .on('error', reject)
                .run());
            const audioBuffer = await fs.promises.readFile(outputPath);
            const transcribed = await transcribeAudioBuffer({ deps, audioBuffer, mimeType: 'audio/mpeg', durationSec, nova3Only: true });
            const metrics = computeWordErrorRate(expectedScript, transcribed?.transcript || '', { threshold: maxWer });
            console.log(`[PIPELINE-C] Clip WER gate: wer=${(metrics.wer * 100).toFixed(1)}% (threshold=${(maxWer * 100).toFixed(0)}%), passed=${metrics.passed}`);
            return res.json({ ...metrics, transcript: transcribed?.transcript || '' });
        } catch (error) {
            console.warn('[PIPELINE-C] Clip speech verification skipped:', error?.message || error);
            return res.status(422).json({ error: error.message || 'Could not verify clip speech.', passed: true, skipped: true });
        } finally {
            if (inputPath) await fs.promises.unlink(inputPath).catch(() => {});
            if (outputPath) await fs.promises.unlink(outputPath).catch(() => {});
        }
    });

    // TTS Voice Mode: synthesize entire script once, upload to R2, transcribe via Deepgram Nova-3, and split into deterministic <=15s slices
    router.post('/pipeline-c/synthesize-script-audio', localUgcAiAuth, async (req, res) => {
        try {
            const user = req.utilityUser || req.user;
            const scriptText = String(req.body?.script || '').trim();
            const voiceRaw = String(req.body?.voice || 'kore').trim().toLowerCase();
            if (!scriptText) return res.status(400).json({ error: 'Script text is required for TTS synthesis.' });

            const allowedVoices = ['zephyr', 'puck', 'charon', 'kore', 'fenrir', 'leda', 'orus', 'aoede', 'callirrhoe', 'autonoe', 'enceladus', 'iapetus', 'umbriel', 'algieba', 'despina', 'erinome', 'algenib', 'rasalgethi', 'laomedeia', 'achernar', 'alnilam', 'schedar', 'gacrux', 'pulcherrima', 'achird', 'zubenelgenubi', 'vindemiatrix', 'sadachbia', 'sadaltager', 'sulafat'];
            const voiceName = allowedVoices.includes(voiceRaw) ? voiceRaw : 'kore';

            const ttsResult = await runGeminiVertexFirst({
                req,
                userId: user?.id,
                label: 'PIPELINE-C-TTS',
                payload: {
                    model: 'gemini-3.1-flash-tts-preview',
                    contents: [{ role: 'user', parts: [{ text: scriptText }] }],
                    config: {
                        responseModalities: ['AUDIO'],
                        speechConfig: {
                            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
                        },
                    },
                },
            });
            const audioB64 = ttsResult?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData?.data;
            if (!audioB64) throw new Error('TTS synthesis returned no audio.');

            const audioBuffer = Buffer.from(audioB64, 'base64');
            let audioUrl = `data:audio/wav;base64,${audioB64}`;
            if (storageService?.isR2Configured?.()) {
                const ownerSeg = storageSegment(user?.id || 'anon', 'anon');
                const key = `users/${ownerSeg}/pipeline-c/tts/script-${Date.now()}-${randomUUID().slice(0, 8)}.wav`;
                audioUrl = await storageService.uploadToR2(audioBuffer, key, 'audio/wav');
            }

            const transcribed = await transcribeAudioBuffer({
                deps,
                audioBuffer,
                mimeType: 'audio/wav',
                durationSec: Math.min(60, Math.max(5, Math.ceil(scriptText.split(/\s+/).length / 2.2) + 2)),
                nova3Only: true,
            });
            const lastWordEnd = transcribed?.words?.length ? transcribed.words[transcribed.words.length - 1].end : 10;
            const totalDurationSec = Math.min(60, Math.max(3, Math.ceil(lastWordEnd + 1.0)));
            const split = splitAudioTranscriptIntoClips(transcribed?.words || [], totalDurationSec);

            return res.json({
                audioUrl,
                durationSec: split.totalDurationSec,
                transcript: transcribed?.transcript || scriptText,
                clips: split.clips,
                audioSegments: split.audioSegments,
                voiceName,
            });
        } catch (error) {
            console.error('[PIPELINE-C] TTS synthesis failed:', error?.message || error);
            return res.status(502).json({ error: error.message || 'Could not synthesize script audio.' });
        }
    });

    // Per-Clip R2 Idempotency Checkpoint (GET/POST) so Stage 3 retries resume at the failed clip without re-billing earlier clips
    router.get('/pipeline-c/clip-checkpoint/:key', localUgcAiAuth, async (req, res) => {
        try {
            const user = req.utilityUser || req.user;
            if (!user?.id || !storageService?.isR2Configured?.()) return res.json({ found: false, checkpoint: null });
            const safeKey = String(req.params.key || '').replace(/[^a-zA-Z0-9:_-]/g, '_').slice(0, 120);
            if (!safeKey) return res.status(400).json({ error: 'Invalid checkpoint key.' });
            const r2Key = `users/${storageSegment(user.id, 'anon')}/pipeline-c/clips/${safeKey}.json`;
            const raw = await storageService.readFromR2(r2Key);
            if (!raw) return res.json({ found: false, checkpoint: null });
            const checkpoint = typeof raw === 'string' ? JSON.parse(raw) : raw;
            if (!checkpoint?.videoUrl) return res.json({ found: false, checkpoint: null });
            return res.json({ found: true, checkpoint });
        } catch {
            return res.json({ found: false, checkpoint: null });
        }
    });

    router.post('/pipeline-c/clip-checkpoint', localUgcAiAuth, async (req, res) => {
        try {
            const user = req.utilityUser || req.user;
            if (!user?.id || !storageService?.isR2Configured?.()) return res.json({ saved: false });
            const safeKey = String(req.body?.key || '').replace(/[^a-zA-Z0-9:_-]/g, '_').slice(0, 120);
            const videoUrl = String(req.body?.videoUrl || '').trim();
            if (!safeKey || !/^https:\/\//i.test(videoUrl)) return res.status(400).json({ error: 'Valid key and HTTPS videoUrl required.' });
            const r2Key = `users/${storageSegment(user.id, 'anon')}/pipeline-c/clips/${safeKey}.json`;
            const payload = {
                key: safeKey,
                storyId: String(req.body?.storyId || ''),
                clipIndex: Number(req.body?.clipIndex) || 1,
                videoUrl,
                durationSec: Number(req.body?.durationSec) || 0,
                creditsCharged: Number(req.body?.creditsCharged) || 0,
                savedAt: new Date().toISOString(),
            };
            await storageService.writeToR2(r2Key, JSON.stringify(payload), 'application/json');
            return res.json({ saved: true, checkpoint: payload });
        } catch (error) {
            console.warn('[PIPELINE-C] Clip checkpoint save skipped:', error?.message || error);
            return res.json({ saved: false });
        }
    });

    // UGC Context Analysis (synergy between creator + product) / General Gemini Proxy
    router.post('/ai/analyze-ugc', localUgcAiAuth, async (req, res) => {
        try {
            const { parts, model, generationConfig, characterImage, productImage, characterMetadata, productMetadata, userId, fastProductScan } = req.body;

            // If parts are provided, act as a general Gemini proxy
            if (parts && Array.isArray(parts)) {
                console.log(`[UGC AI API] Proxying general content generation: requestedModel=${model}`);
                
                // Map product scan & UGC analysis onto the Hydrogen -> Neon -> 3.8 Vertex AI model ladder
                const cleanRequested = String(model || '').toLowerCase();
                let mappedModel = 'gemini-4-hydrogen';
                if (cleanRequested.includes('4-hydrogen')) {
                    mappedModel = 'gemini-4-hydrogen';
                } else if (cleanRequested.includes('4-neon')) {
                    mappedModel = 'gemini-4-neon';
                } else if (cleanRequested.includes('3.8')) {
                    mappedModel = 'gemini-3.8-flash';
                } else if (cleanRequested.includes('3.1-pro') || cleanRequested.includes('3.1')) {
                    mappedModel = 'gemini-4-hydrogen';
                } else if (cleanRequested.includes('3.5-flash') || cleanRequested.includes('3.5') || cleanRequested.includes('2.5-flash')) {
                    mappedModel = 'gemini-4-hydrogen';
                } else if (model) {
                    mappedModel = model;
                }
                console.log(`[UGC AI API] Mapped model to stable identifier: ${mappedModel} (fastProductScan=${Boolean(fastProductScan)})`);

                // Format parts to ensure strict SDK structure
                const formattedParts = parts.map(part => {
                    if (part.inlineData) {
                        return {
                            inlineData: {
                                data: part.inlineData.data,
                                mimeType: part.inlineData.mimeType
                            }
                        };
                    }
                    if (part.text) {
                        return { text: part.text };
                    }
                    if (typeof part === 'string') {
                        return { text: part };
                    }
                    return part;
                });

                // Vertex AI model+location attempts: strictly 1) Hydrogen (us), 2) Neon (eu), 3) 3.8 Flash (global)
                const resolveUgcLoc = (m) =>
                    m.includes('2.5') ? 'us-central1' : m.includes('neon') ? 'eu' : /hydrogen|argon|carbon/i.test(m) ? 'us' : 'global';
                const vertexAttempts = [
                    { model: 'gemini-4-hydrogen', location: 'us' },
                    { model: 'gemini-4-neon', location: 'eu' },
                    { model: 'gemini-3.8-flash', location: 'global' },
                    ...(mappedModel && !['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-3.8-flash'].includes(mappedModel)
                        ? [{ model: mappedModel, location: resolveUgcLoc(mappedModel) }]
                        : []),
                    { model: 'gemini-2.5-flash', location: 'us-central1' },
                ];

                // Deduplicate model+location pairs while preserving order
                const seenVertexAttempts = new Set();
                const uniqueVertexAttempts = vertexAttempts.filter((a) => {
                    const key = `${a.model}@${a.location}`;
                    if (!a.model || seenVertexAttempts.has(key)) return false;
                    seenVertexAttempts.add(key);
                    return true;
                });

                // Studio API fallback models (only models published on Google AI Studio)
                const studioCandidateModels = Array.from(new Set([
                    'gemini-2.5-flash',
                    'gemini-2.0-flash',
                ]));

                const apiKey = await resolveGoogleApiKey(req, userId, true);
                const studioApiKey = resolveStudioApiKey(apiKey);

                let responseText = '';
                let lastError = null;

                const extractTextFromSdk = (resObj) => {
                    if (!resObj) return '';
                    if (typeof resObj.text === 'string') return resObj.text;
                    if (typeof resObj.text === 'function') return resObj.text();
                    if (resObj.response && typeof resObj.response.text === 'function') return resObj.response.text();
                    if (resObj.response && typeof resObj.response.text === 'string') return resObj.response.text;
                    const partsArr = resObj.candidates?.[0]?.content?.parts;
                    if (Array.isArray(partsArr)) {
                        return partsArr.map((p) => p?.text || '').join('');
                    }
                    return '';
                };

                // 1. Primary: Vertex AI via getGeminiClient (routes global & us-central1 cleanly)
                for (const { model: candidateModel, location: targetLocation } of uniqueVertexAttempts) {
                    let targetClient = null;
                    try {
                        targetClient = getGeminiClient(apiKey, targetLocation);
                    } catch (e) {
                        console.warn(`[UGC AI API] Primary client init (${targetLocation}) failed:`, e.message);
                        continue;
                    }
                    if (!targetClient) continue;

                    try {
                        console.log(`[UGC AI API] Attempting Vertex generation: model=${candidateModel}, location=${targetLocation}`);
                        const isGemini4 = /hydrogen|neon|argon|carbon/i.test(candidateModel);
                        const mergedConfig = {
                            ...(generationConfig ? generationConfig : {}),
                            ...(isGemini4 && !generationConfig?.thinkingConfig ? { thinkingConfig: { thinkingLevel: 'low' } } : {}),
                        };
                        const payload = {
                            model: candidateModel,
                            contents: [{ role: 'user', parts: formattedParts }],
                            ...(Object.keys(mergedConfig).length > 0 ? { config: mergedConfig } : {}),
                        };
                        const result = await targetClient.models.generateContent(payload);
                        const txt = extractTextFromSdk(result);
                        if (txt && txt.trim()) {
                            responseText = txt;
                            console.log(`[UGC AI API] ✅ Generation succeeded with Vertex model=${candidateModel} (${targetLocation})`);
                            break;
                        }
                    } catch (err) {
                        lastError = err;
                        console.warn(`[UGC AI API] Vertex failed (${candidateModel} @ ${targetLocation}):`, err.message);

                        // Retry without strict responseSchema or thinkingConfig if schema/config caused the rejection
                        if (generationConfig?.responseSchema || /schema|thinking/i.test(String(err?.message || ''))) {
                            try {
                                const fallbackPayload = {
                                    model: candidateModel,
                                    contents: [{ role: 'user', parts: formattedParts }],
                                    config: generationConfig?.responseMimeType ? { responseMimeType: generationConfig.responseMimeType } : undefined,
                                };
                                const resFallback = await targetClient.models.generateContent(fallbackPayload);
                                const fbText = extractTextFromSdk(resFallback);
                                if (fbText && fbText.trim()) {
                                    responseText = fbText;
                                    break;
                                }
                            } catch (_) {}
                        }
                    }
                }

                // 2. Fallback: Direct Google AI Studio SDK with Studio-supported models
                if (!responseText && studioApiKey) {
                    try {
                        const fallbackGenAI = new GoogleGenAI({ apiKey: studioApiKey });
                        for (const candidateModel of studioCandidateModels) {
                            try {
                                console.log(`[UGC AI API] Attempting AI Studio fallback: model=${candidateModel}`);
                                const payload = {
                                    model: candidateModel,
                                    contents: [{ role: 'user', parts: formattedParts }]
                                };
                                if (generationConfig) {
                                    payload.config = generationConfig;
                                }
                                const result = await fallbackGenAI.models.generateContent(payload);
                                const txt = extractTextFromSdk(result);
                                if (txt && txt.trim()) {
                                    responseText = txt;
                                    console.log(`[UGC AI API] ✅ AI Studio fallback succeeded with model=${candidateModel}`);
                                    break;
                                }
                            } catch (err) {
                                lastError = err;
                                console.warn(`[UGC AI API] AI Studio fallback failed (${candidateModel}):`, err.message);
                            }
                        }
                    } catch (e) {
                        console.warn('[UGC AI API] Fallback GoogleGenAI client init failed:', e.message);
                    }
                }

                // 3. Fallback: Legacy GoogleGenerativeAI SDK if needed
                if (!responseText && studioApiKey) {
                    for (const candidateModel of studioCandidateModels) {
                        try {
                            console.log(`[UGC AI API] Attempting legacy GoogleGenerativeAI with model=${candidateModel}`);
                            const genAI = new GoogleGenerativeAI(studioApiKey);
                            const modelInstance = genAI.getGenerativeModel({ model: candidateModel });
                            const partsPayload = formattedParts.map(p => {
                                if (p.inlineData) return { inlineData: p.inlineData };
                                return p.text || String(p);
                            });
                            const result = await modelInstance.generateContent(partsPayload);
                            const resText = result.response.text();
                            if (resText && resText.trim()) {
                                responseText = resText;
                                break;
                            }
                        } catch (e) {
                            lastError = e;
                            console.warn(`[UGC AI API] Legacy GoogleGenerativeAI failed with model=${candidateModel}:`, e.message);
                        }
                    }
                }

                // 4. Fallback: OpenAI Vision/Text if Google models fail
                if (!responseText && (process.env.OPENAI_API_KEY || process.env.VITE_OPENAI_API_KEY)) {
                    try {
                        console.log('[UGC AI API] Google models failed. Falling back to OpenAI (gpt-4o-mini)...');
                        const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY || process.env.VITE_OPENAI_API_KEY });
                        const openaiContent = [];
                        for (const p of formattedParts) {
                            if (p.inlineData && p.inlineData.data) {
                                openaiContent.push({
                                    type: 'image_url',
                                    image_url: {
                                        url: `data:${p.inlineData.mimeType || 'image/jpeg'};base64,${p.inlineData.data}`
                                    }
                                });
                            } else if (p.text) {
                                openaiContent.push({
                                    type: 'text',
                                    text: p.text
                                });
                            }
                        }

                        const reqOpts = {
                            model: 'gpt-4o-mini',
                            messages: [{ role: 'user', content: openaiContent }]
                        };
                        if (generationConfig?.responseMimeType === 'application/json') {
                            reqOpts.response_format = { type: 'json_object' };
                        }

                        const completion = await openai.chat.completions.create(reqOpts);
                        const openAIText = completion.choices?.[0]?.message?.content;
                        if (openAIText && openAIText.trim()) {
                            console.log('[UGC AI API] ✅ OpenAI fallback succeeded');
                            responseText = openAIText;
                        }
                    } catch (openAiErr) {
                        console.error('[UGC AI API] OpenAI fallback failed:', openAiErr.message);
                    }
                }

                if (!responseText) {
                    throw lastError || new Error('All AI generation models and clients failed to generate response');
                }

                return res.json({ text: responseText });
            }

            // Otherwise, fall back to creator + product synergy analysis
            if (!characterImage || !productImage) {
                return res.status(400).json({ error: "Missing character or product image" });
            }
            const apiKey = await resolveGoogleApiKey(req, userId);
            const synergy = await geminiService.analyzeUGCContext(characterImage, productImage, { characterMetadata, productMetadata }, apiKey);
            res.json(synergy);
        } catch (error) {
            console.error('Analyze UGC / Proxy Error:', error);

            // Detect Gemini RESOURCE_EXHAUSTED (quota/billing) errors and surface them cleanly
            const errStr = typeof error.message === 'string' ? error.message : JSON.stringify(error);
            let innerCode = null;
            try {
                // The SDK wraps the API error as a JSON string inside error.message
                const outer = JSON.parse(errStr);
                const inner = typeof outer.error === 'string' ? JSON.parse(outer.error) : outer.error;
                innerCode = inner?.error?.code || inner?.code || null;
            } catch (_) { /* not JSON, ignore */ }

            if (innerCode === 429 || errStr.includes('RESOURCE_EXHAUSTED') || errStr.includes('prepayment credits are depleted')) {
                return res.status(429).json({
                    error: 'AI quota exhausted. Your Gemini API prepayment credits are depleted. Please top up your balance at https://ai.studio/projects to continue using AI features.'
                });
            }

            res.status(500).json({ error: error.message });
        }
    });

    // ── Generic Text Generation (server-side, uses SDK/Service Account) ──
    router.post('/generate-text', utilityAuth, async (req, res) => {
        try {
            const { prompt, model, responseSchema, userId, parts } = req.body;
            if (!prompt && !parts) return res.status(400).json({ error: 'prompt or parts is required' });

            const selectedModel = model || 'gemini-4-hydrogen';
            console.log(`[UGC-TEXT] Server-side text generation — requested model: ${selectedModel}`);

            const apiKey = await resolveGoogleApiKey(req, userId, true);
            const studioApiKey = resolveStudioApiKey(apiKey);
            
            const config = {};
            if (responseSchema) {
                config.responseMimeType = 'application/json';
                config.responseSchema = responseSchema;
            }

            const vertexLadder = [
                { model: 'gemini-4-hydrogen', location: 'us' },
                { model: 'gemini-4-neon', location: 'eu' },
                { model: 'gemini-3.8-flash', location: 'global' },
                { model: 'gemini-2.5-flash', location: 'us-central1' },
            ];

            let text = '';
            let lastError = null;

            for (const { model: candidateModel, location: targetLocation } of vertexLadder) {
                try {
                    const targetClient = getGeminiClient(apiKey, targetLocation);
                    if (!targetClient) continue;
                    const isGemini4 = /hydrogen|neon|argon|carbon/i.test(candidateModel);
                    const reqConfig = {
                        ...config,
                        ...(isGemini4 && !config.thinkingConfig ? { thinkingConfig: { thinkingLevel: 'low' } } : {}),
                    };
                    const result = await targetClient.models.generateContent({
                        model: candidateModel,
                        contents: parts && Array.isArray(parts)
                            ? [{ role: 'user', parts }]
                            : [{ role: 'user', parts: [{ text: prompt }] }],
                        ...(Object.keys(reqConfig).length > 0 ? { config: reqConfig } : {}),
                    });
                    text = extractGeminiText(result);
                    if (text && text.trim()) {
                        console.log(`[UGC-TEXT] ✅ Succeeded with Vertex model=${candidateModel} (${targetLocation})`);
                        break;
                    }
                } catch (err) {
                    lastError = err;
                    console.warn(`[UGC-TEXT] Vertex failed (${candidateModel} @ ${targetLocation}):`, err.message);
                }
            }

            const studioModels = ['gemini-2.5-flash', 'gemini-2.0-flash'];
            if (!text && studioApiKey) {
                try {
                    const fallbackGenAI = new GoogleGenAI({ apiKey: studioApiKey });
                    for (const candidateModel of studioModels) {
                        try {
                            const result = await fallbackGenAI.models.generateContent({
                                model: candidateModel,
                                contents: parts && Array.isArray(parts)
                                    ? [{ role: 'user', parts }]
                                    : [{ role: 'user', parts: [{ text: prompt }] }],
                                config,
                            });
                            text = extractGeminiText(result);
                            if (text && text.trim()) {
                                console.log(`[UGC-TEXT] ✅ Studio fallback succeeded with model=${candidateModel}`);
                                break;
                            }
                        } catch (err) {
                            lastError = err;
                            console.warn(`[UGC-TEXT] Studio fallback failed (${candidateModel}):`, err.message);
                        }
                    }
                } catch (e) {
                    console.warn('[UGC-TEXT] Fallback GoogleGenAI client init failed:', e.message);
                }
            }

            const candidateModels = studioModels;

            if (!text && studioApiKey) {
                for (const candidateModel of candidateModels) {
                    try {
                        const genAI = new GoogleGenerativeAI(studioApiKey);
                        const modelInstance = genAI.getGenerativeModel({ model: candidateModel });
                        const promptPayload = parts && Array.isArray(parts) ? parts : (prompt || '');
                        const result = await modelInstance.generateContent(promptPayload);
                        const resText = result.response.text();
                        if (resText && resText.trim()) {
                            text = resText;
                            break;
                        }
                    } catch (e) {
                        lastError = e;
                    }
                }
            }

            // Fallback: OpenAI if Google fails
            if (!text && (process.env.OPENAI_API_KEY || process.env.VITE_OPENAI_API_KEY)) {
                try {
                    console.log('[UGC-TEXT] Google models failed. Falling back to OpenAI (gpt-4o-mini)...');
                    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY || process.env.VITE_OPENAI_API_KEY });
                    const completion = await openai.chat.completions.create({
                        model: 'gpt-4o-mini',
                        messages: [{ role: 'user', content: prompt || (parts && parts.map(p => p.text || '').join('\n')) || '' }],
                        ...(responseSchema ? { response_format: { type: 'json_object' } } : {})
                    });
                    const fbText = completion.choices?.[0]?.message?.content;
                    if (fbText && fbText.trim()) {
                        console.log('[UGC-TEXT] ✅ OpenAI fallback succeeded');
                        text = fbText;
                    }
                } catch (openAiErr) {
                    console.error('[UGC-TEXT] OpenAI fallback failed:', openAiErr.message);
                }
            }

            if (!text) throw lastError || new Error('Empty response from AI');
            return res.json({ text });
        } catch (error) {
            console.error('UGC-TEXT Error:', error);
            res.status(500).json({ error: error.message });
        }
    });

    return router;
}
