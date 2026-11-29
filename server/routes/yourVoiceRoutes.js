import express from 'express';
import multer from 'multer';
import { createUtilityAuth } from '../utils/utilityAuth.js';
import { assertFeatureTierAccess } from '../lib/planTiers.js';
import { v4 as uuidv4 } from 'uuid';
import fetch from 'node-fetch';
import {
    isElevenLabsConfigured,
    listElevenLabsVoices,
    elevenLabsTextToSpeech,
    elevenLabsCloneVoice,
    elevenLabsDeleteVoice,
    elevenLabsSpeechToSpeech,
    elevenLabsGenerateSoundEffect,
    elevenLabsAudioIsolation,
} from '../services/elevenLabsVoiceService.js';

const audioUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 25 * 1024 * 1024, files: 5 },
});

export default function createRouter(deps) {
    const router = express.Router();
    const utilityAuth = createUtilityAuth(deps.requireAuth);
    const previewVoices = new Set(['Achernar', 'Achird', 'Algenib', 'Algieba', 'Alnilam', 'Aoede', 'Autonoe', 'Callirrhoe', 'Charon', 'Despina', 'Enceladus', 'Erinome', 'Fenrir', 'Gacrux', 'Iapetus', 'Kore', 'Laomedeia', 'Leda', 'Orus', 'Puck', 'Pulcherrima', 'Rasalgethi', 'Sadachbia', 'Sadaltager', 'Schedar', 'Sulafat', 'Umbriel', 'Vindemiatrix', 'Zephyr', 'Zubenelgenubi']);
    const {
        consumeCredits,
        getUserCreditSummary,
        requireAuth,
        storageService,
        supabaseAdmin,
        supabase,
        resolveGoogleApiKey,
        getVertexToken,
        VERTEX_PROJECT_ID,
        saveLocalAsset
    } = deps;

    // ── Google Vertex AI TTS ─────────────────────────────────────────────
    // Gemini 3.1 Flash TTS (Preview) on Vertex AI (aiplatform.googleapis.com)
    // with the service-account OAuth token. Falls back to the Google AI
    // Studio API key only when Vertex auth is unavailable.
    const VERTEX_TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts';
    async function geminiTtsGenerateContent({ text, voiceName, model = VERTEX_TTS_MODEL, apiKey }) {
        const body = {
            contents: [{ role: 'user', parts: [{ text }] }],
            generationConfig: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName }
                    }
                }
            }
        };

        // 1. PRIMARY: Vertex AI
        try {
            const token = typeof getVertexToken === 'function' ? await getVertexToken() : null;
            if (token) {
                const projectId = VERTEX_PROJECT_ID || process.env.GOOGLE_PROJECT_ID || 'zerolensai';
                const locations = [...new Set([process.env.VERTEX_TTS_LOCATION || 'global', 'global', 'us-central1'])];
                let lastError = null;
                for (const location of locations) {
                    try {
                        const host = location === 'global' ? 'aiplatform.googleapis.com' : `${location}-aiplatform.googleapis.com`;
                        const endpoint = `https://${host}/v1beta1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent`;
                        const vertexResp = await fetch(endpoint, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                            body: JSON.stringify(body)
                        });
                        const result = await vertexResp.json().catch(() => null);
                        if (!vertexResp.ok || result?.error) {
                            throw new Error(result?.error?.message || `Vertex TTS HTTP ${vertexResp.status}`);
                        }
                        if (!result?.candidates?.[0]?.content?.parts?.some(p => p.inlineData?.data)) {
                            throw new Error('Vertex TTS returned no audio.');
                        }
                        console.log(`[TTS] ✅ Vertex AI ${model} · project=${projectId} · location=${location} · voice=${voiceName}`);
                        return { result, provider: 'vertex-ai' };
                    } catch (locErr) {
                        lastError = locErr;
                        console.warn(`[TTS] Vertex ${location} failed:`, locErr.message);
                    }
                }
                if (lastError) throw lastError;
            }
        } catch (vertexErr) {
            console.warn('[TTS] Vertex AI unavailable, falling back to AI Studio key:', vertexErr.message);
        }

        // 2. FALLBACK: Google AI Studio API key
        if (!apiKey) throw new Error('No Vertex AI token and no Google API key configured for TTS.');
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const studioResp = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const result = await studioResp.json();
        return { result, provider: 'google-ai-studio-fallback' };
    }

    // Helper to wrap raw PCM (24kHz, 1-channel, 16-bit) in a playable WAV header
    function pcmToWav(pcmBuffer, sampleRate = 24000, numChannels = 1, bitDepth = 16) {
        const header = Buffer.alloc(44);
        
        // "RIFF" chunk descriptor
        header.write('RIFF', 0);
        header.writeUInt32LE(36 + pcmBuffer.length, 4);
        header.write('WAVE', 8);
        
        // "fmt " sub-chunk
        header.write('fmt ', 12);
        header.writeUInt32LE(16, 16); // sub-chunk size (16 for PCM)
        header.writeUInt16LE(1, 20);  // audio format (1 for PCM)
        header.writeUInt16LE(numChannels, 22);
        header.writeUInt32LE(sampleRate, 24);
        header.writeUInt32LE(sampleRate * numChannels * (bitDepth / 8), 28); // byte rate
        header.writeUInt16LE(numChannels * (bitDepth / 8), 32);              // block align
        header.writeUInt16LE(bitDepth, 34);                                  // bits per sample
        
        // "data" sub-chunk
        header.write('data', 36);
        header.writeUInt32LE(pcmBuffer.length, 40);
        
        return Buffer.concat([header, pcmBuffer]);
    }

    // Dynamic voice preview with permanent in-memory and storage caching
    router.get('/preview-voice', utilityAuth, async (req, res) => {
        const { voiceName } = req.query;
        if (!previewVoices.has(voiceName)) {
            return res.status(400).json({ error: 'Select a supported preview voice.' });
        }

        try {
            if (!global.voicePreviewCache) {
                global.voicePreviewCache = {};
            }

            if (global.voicePreviewCache[voiceName]) {
                return res.json({ url: global.voicePreviewCache[voiceName] });
            }

            const fileName = `voices/previews/preview-${voiceName.toLowerCase()}.wav`;
            
            const targetUserId = req.utilityUser.id;
            const rawApiKey = await resolveGoogleApiKey(req, targetUserId);
            const apiKey = (rawApiKey && rawApiKey !== 'VERTEX_AI_CLIENT') ? rawApiKey : (process.env.ADMIN_GOOGLE_API_KEY || process.env.GOOGLE_API_KEY || process.env.VITE_GOOGLE_API_KEY || process.env.GEMINI_API_KEY);
            const promptText = `Hi! I am the voice model, ${voiceName}.`;

            const { result } = await geminiTtsGenerateContent({ text: promptText, voiceName, apiKey });

            if (result.error) {
                throw new Error(result.error.message || "Google API preview failed");
            }

            const b64 = result.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
            if (!b64) {
                throw new Error("No inline audio data returned");
            }

            const rawPcmBuffer = Buffer.from(b64, 'base64');
            const wavBuffer = pcmToWav(rawPcmBuffer);

            const publicUrl = await storageService.uploadToGCS(wavBuffer, fileName, 'audio/wav');
            global.voicePreviewCache[voiceName] = publicUrl;

            res.json({ url: publicUrl });
        } catch (err) {
            console.error('[TTS Preview Route Error]:', err.message);
            res.status(500).json({ error: err.message });
        }
    });

    router.post('/generate-voice', async (req, res) => {
        const requiredCredits = 2; // Flat rate for voice generation
        let targetUserId = null;
        let creditsDeducted = false;

        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch (authErr) {
                return res.status(401).json({ error: 'Authentication required to generate speech.' });
                
            }

            const { prompt, voiceName = 'Kore', model = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts', userId, style, pace, accent, language } = req.body;
            if (!prompt) {
                return res.status(400).json({ error: 'Prompt text is required.' });
            }

            targetUserId = user ? user.id : userId;

            // Estimate credits cost based on prompt length
            const promptChars = prompt.length;
            const estInputTokens = Math.ceil(promptChars / 4);
            const estOutputTokens = Math.ceil(promptChars * 1.67);
            
            let baseInputRate = 1.00;
            let baseOutputRate = 20.00;
            if (model === 'gemini-3-flash-preview') {
                baseInputRate = 0.50;
                baseOutputRate = 3.00;
            } else if (model.includes('pro')) {
                baseInputRate = 5.00;
                baseOutputRate = 80.00;
            }

            const estGoogleCost = (estInputTokens / 1000000) * baseInputRate + (estOutputTokens / 1000000) * baseOutputRate;
            const estOurCostUSD = estGoogleCost * 1.05; // 5% margin
            const estimatedCredits = Math.max(0.5, Math.ceil((estOurCostUSD * 96) * 10) / 10);

            // Verify credit balance & expiry BEFORE calling Google TTS
            let preCheckBalance = Infinity;
            let isVoiceAdmin = false;
            if (targetUserId) {
                if (typeof getUserCreditSummary === 'function') {
                    const summary = await getUserCreditSummary(targetUserId, { email: user?.email });
                    isVoiceAdmin = summary.isAdmin;
                    preCheckBalance = summary.balance;
                    if (summary.isExpired) {
                        return res.status(402).json({ error: 'Your Shorts credits have expired. Please purchase a pack to continue.' });
                    }
                    if (!isVoiceAdmin && preCheckBalance < estimatedCredits) {
                        return res.status(402).json({ error: `Insufficient credits. This synthesis requires ~${estimatedCredits}⚡, but you only have ${preCheckBalance}⚡.` });
                    }
                } else {
                    const client = supabaseAdmin || supabase;
                    if (client) {
                        const { data: profile } = await client
                            .from('profiles')
                            .select('shorts_balance, brand_voice, role, email, credits_expires_at')
                            .eq('id', targetUserId)
                            .single();
                        isVoiceAdmin = profile?.role === 'admin' || profile?.email === 'premspaw@gmail.com' || user?.email === 'premspaw@gmail.com';
                        if (!isVoiceAdmin && profile?.credits_expires_at && new Date(profile.credits_expires_at) < new Date()) {
                            return res.status(402).json({ error: 'Your Shorts credits have expired. Please purchase a pack to continue.' });
                        }
                        const brandVoice = profile?.brand_voice || {};
                        const fractionalShorts = brandVoice.fractional_shorts || 0;
                        preCheckBalance = (profile?.shorts_balance ?? 0) + fractionalShorts;
                        if (!isVoiceAdmin && preCheckBalance < estimatedCredits) {
                            return res.status(402).json({ error: `Insufficient credits. This synthesis requires ~${estimatedCredits}⚡, but you only have ${preCheckBalance}⚡.` });
                        }
                    }
                }
            }

            const rawApiKey = await resolveGoogleApiKey(req, targetUserId);
            const apiKey = (rawApiKey && rawApiKey !== 'VERTEX_AI_CLIENT') ? rawApiKey : (process.env.ADMIN_GOOGLE_API_KEY || process.env.GOOGLE_API_KEY || process.env.VITE_GOOGLE_API_KEY || process.env.GEMINI_API_KEY);
            // TTS always uses Gemini 3.1 Flash TTS (Preview) on Vertex AI,
            // even if the client sent a different (text) model name.
            const ttsModel = String(model || '').includes('tts') ? model : VERTEX_TTS_MODEL;

            // Build final steerable prompt based on selected style, pace, accent, and language
            let finalPrompt = '';
            const directives = [];
            if (style && style !== 'none' && style !== 'Default' && style !== 'None') {
                directives.push(`style: ${style.toLowerCase()}`);
            }
            if (pace && pace !== 'none' && pace !== 'Default' && pace !== 'None') {
                directives.push(`pace: ${pace.toLowerCase()}`);
            }
            if (accent && accent !== 'none' && accent !== 'Default' && accent !== 'None' && accent !== 'Neutral') {
                directives.push(`accent: ${accent.toLowerCase()}`);
            }
            if (language && language !== 'none' && language !== 'Default' && language !== 'None' && language !== 'English') {
                directives.push(`language: ${language.toLowerCase()}`);
            }

            if (directives.length > 0) {
                finalPrompt = `[${directives.join(', ')}] ${prompt}`;
            } else {
                finalPrompt = prompt;
            }

            console.log(`[TTS] Requesting Vertex AI Gemini TTS model ${ttsModel} for voice: ${voiceName} with prompt: "${finalPrompt}"...`);
            const { result, provider: ttsProvider } = await geminiTtsGenerateContent({ text: finalPrompt, voiceName, model: ttsModel, apiKey });
            console.log(`[TTS] Provider used: ${ttsProvider}`);

            if (result.error) {
                console.error("[TTS Error Body]:", JSON.stringify(result.error, null, 2));
                throw new Error(result.error.message || "Google API returned an error");
            }

            const candidate = result.candidates?.[0];
            if (candidate && candidate.finishReason === 'SAFETY') {
                throw new Error("SAFETY_REFUSAL: The voice prompt was blocked by safety filters.");
            }

            const parts = candidate?.content?.parts;
            const hasTextOnly = parts?.some(p => p.text) && !parts?.some(p => p.inlineData);
            if (hasTextOnly) {
                throw new Error(`The selected model (${model}) returned text instead of audio. Please select a text-to-speech optimized model (e.g., Gemini 3.1 Flash TTS).`);
            }

            const b64 = parts?.find(p => p.inlineData)?.inlineData?.data;
            if (!b64) {
                console.error("[TTS Empty Body]:", JSON.stringify(result, null, 2));
                throw new Error("Google API returned no audio content");
            }

            // Convert base64 PCM back to binary buffer
            const rawPcmBuffer = Buffer.from(b64, 'base64');
            const wavBuffer = pcmToWav(rawPcmBuffer);

            // Upload the WAV file to GCS/R2
            const uuid = uuidv4();
            const fileName = `users/${targetUserId || 'anon'}/generated-voices/${uuid}.wav`;
            const publicUrl = await storageService.uploadToGCS(wavBuffer, fileName, 'audio/wav');

            // --- Token and Pricing Cost Calculation (Base vs 30% margin markup) ---
            let inputRate = 1.00;  // per 1M tokens (USD)
            let outputRate = 20.00; // per 1M tokens (USD)

            if (model === 'gemini-3-flash-preview') {
                inputRate = 0.50;
                outputRate = 3.00;
            } else if (model.includes('pro')) {
                inputRate = 5.00;
                outputRate = 80.00;
            }

            // Estimations for fallbacks
            const promptTokenCount = result.usageMetadata?.promptTokenCount || Math.ceil(finalPrompt.length / 4);
            const durationSec = rawPcmBuffer.length / 48000; // 24kHz 16-bit mono PCM = 48000 bytes/sec
            const candidatesTokenCount = result.usageMetadata?.candidatesTokenCount || Math.ceil(durationSec * 25);
            const totalTokens = promptTokenCount + candidatesTokenCount;

            const googleInputCostUSD = (promptTokenCount / 1000000) * inputRate;
            const googleOutputCostUSD = (candidatesTokenCount / 1000000) * outputRate;
            const totalGoogleCostUSD = googleInputCostUSD + googleOutputCostUSD;

            const ourInputCostUSD = googleInputCostUSD * 1.05;
            const ourOutputCostUSD = googleOutputCostUSD * 1.05;
            const totalOurCostUSD = ourInputCostUSD + ourOutputCostUSD;

            // Write detailed transaction record to user's database in R2
            try {
                const dbPath = `users/${targetUserId || 'anon'}/yourvoice-pricing-history.json`;
                let userHistory = [];
                try {
                    const existingData = await storageService.readFromR2(dbPath);
                    if (existingData) {
                        userHistory = JSON.parse(existingData);
                    }
                } catch (readErr) {
                    console.log(`[TTS DB] Creating new pricing database for user ${targetUserId || 'anon'}`);
                }

                const newRecord = {
                    id: `tts_${Date.now()}`,
                    timestamp: new Date().toISOString(),
                    model,
                    voiceName,
                    prompt: prompt,
                    style: style || 'Default',
                    pace: pace || 'Default',
                    accent: accent || 'Neutral',
                    language: language || 'English',
                    audioUrl: publicUrl,
                    tokens: {
                        input: promptTokenCount,
                        output: candidatesTokenCount,
                        total: totalTokens
                    },
                    pricing: {
                        googleInputCostUSD,
                        googleOutputCostUSD,
                        totalGoogleCostUSD,
                        ourInputCostUSD,
                        ourOutputCostUSD,
                        totalOurCostUSD,
                        marginPct: 5
                    }
                };

                userHistory.unshift(newRecord);
                if (userHistory.length > 100) {
                    userHistory = userHistory.slice(0, 100);
                }

                await storageService.writeToR2(dbPath, JSON.stringify(userHistory, null, 2), 'application/json');
                if (typeof saveLocalAsset === 'function') {
                    saveLocalAsset({
                        name: `${voiceName} — ${prompt.slice(0, 48)}`,
                        type: 'audio',
                        url: publicUrl,
                        user_id: targetUserId || 'local_user',
                        metadata: { provider: 'gemini', mode: 'tts', voiceName, model },
                    });
                }
                console.log(`[TTS DB] Successfully updated user billing records in R2: ${dbPath}`);
            } catch (dbErr) {
                console.error('[TTS DB Error]: Failed to save history to R2:', dbErr.message);
            }

            // Deduct credits after successful generation (5% margin @ ₹96/USD)
            let creditsCharged = 0;
            let newBalance = null;
            if (targetUserId) {
                const rawActualCredits = Math.max(0.5, Math.ceil((totalOurCostUSD * 96) * 10) / 10);
                const chargeAmount = (!isVoiceAdmin && Number.isFinite(preCheckBalance))
                    ? Math.max(0.5, Math.min(rawActualCredits, Math.floor(preCheckBalance * 10) / 10 || rawActualCredits))
                    : rawActualCredits;
                console.log(`[TTS] Consuming ${chargeAmount}⚡ credits (5% margin) for user: ${targetUserId}`);
                const spendResult = await consumeCredits(targetUserId, chargeAmount, 'yourvoice_tts', { email: user?.email });
                creditsCharged = chargeAmount;
                if (spendResult && typeof spendResult === 'object' && typeof spendResult.newBalance === 'number') {
                    newBalance = spendResult.newBalance;
                }
            }

            res.json({ 
                url: publicUrl, 
                fileName,
                creditsCharged,
                ...(newBalance !== null ? { newBalance } : {}),
                tokens: {
                    input: promptTokenCount,
                    output: candidatesTokenCount,
                    total: totalTokens
                },
                pricing: {
                    googleInputCostUSD,
                    googleOutputCostUSD,
                    totalGoogleCostUSD,
                    ourInputCostUSD,
                    ourOutputCostUSD,
                    totalOurCostUSD,
                    marginPct: 5
                }
            });

        } catch (err) {
            console.error('[TTS Generation Error]:', err.message);
            res.status(500).json({ error: err.message });
        }
    });

    // Fetch user pricing history from R2
    router.get('/voice-history', async (req, res) => {
        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch (authErr) {
                return res.status(401).json({ error: 'Authentication required.' });
                
            }
            const targetUserId = user ? user.id : (req.query.userId || 'anon');
            const dbPath = `users/${targetUserId}/yourvoice-pricing-history.json`;
            let userHistory = [];
            try {
                const existingData = await storageService.readFromR2(dbPath);
                if (existingData) {
                    userHistory = JSON.parse(existingData);
                }
            } catch (readErr) {
                console.log(`[TTS DB] Pricing history database not found or empty for user ${targetUserId}`);
            }
            const normalizedHistory = (Array.isArray(userHistory) ? userHistory : []).map((item) => ({
                ...item,
                url: item.url || item.audioUrl || '',
            }));
            res.json({ history: normalizedHistory });
        } catch (err) {
            console.error('[TTS History Route Error]:', err.message);
            res.status(500).json({ error: err.message });
        }
    });

    // ── Shared helpers for ElevenLabs routes ─────────────────────────────
    async function verifyCreditsOrFail(res, user, targetUserId, requiredCredits) {
        let preCheckBalance = Infinity;
        let isVoiceAdmin = false;
        if (!targetUserId) return { ok: true, preCheckBalance, isVoiceAdmin };

        if (typeof getUserCreditSummary === 'function') {
            const summary = await getUserCreditSummary(targetUserId, { email: user?.email });
            isVoiceAdmin = summary.isAdmin;
            preCheckBalance = summary.balance;
            if (summary.isExpired) {
                res.status(402).json({ error: 'Your Shorts credits have expired. Please purchase a pack to continue.' });
                return { ok: false };
            }
            if (!isVoiceAdmin && preCheckBalance < requiredCredits) {
                res.status(402).json({ error: `Insufficient credits. Requires ~${requiredCredits}⚡, but you only have ${preCheckBalance}⚡.` });
                return { ok: false };
            }
            return { ok: true, preCheckBalance, isVoiceAdmin };
        }

        const client = supabaseAdmin || supabase;
        if (client) {
            const { data: profile } = await client
                .from('profiles')
                .select('shorts_balance, brand_voice, role, email, credits_expires_at')
                .eq('id', targetUserId)
                .single();
            isVoiceAdmin = profile?.role === 'admin' || profile?.email === 'premspaw@gmail.com' || user?.email === 'premspaw@gmail.com';
            if (!isVoiceAdmin && profile?.credits_expires_at && new Date(profile.credits_expires_at) < new Date()) {
                res.status(402).json({ error: 'Your Shorts credits have expired. Please purchase a pack to continue.' });
                return { ok: false };
            }
            const fractionalShorts = profile?.brand_voice?.fractional_shorts || 0;
            preCheckBalance = (profile?.shorts_balance ?? 0) + fractionalShorts;
            if (!isVoiceAdmin && preCheckBalance < requiredCredits) {
                res.status(402).json({ error: `Insufficient credits. Requires ~${requiredCredits}⚡, but you only have ${preCheckBalance}⚡.` });
                return { ok: false };
            }
        }
        return { ok: true, preCheckBalance, isVoiceAdmin };
    }

    async function appendVoiceHistory(targetUserId, record) {
        try {
            const dbPath = `users/${targetUserId || 'anon'}/yourvoice-pricing-history.json`;
            let userHistory = [];
            try {
                const existingData = await storageService.readFromR2(dbPath);
                if (existingData) userHistory = JSON.parse(existingData);
            } catch {
                // new history file
            }
            userHistory.unshift(record);
            if (userHistory.length > 100) userHistory = userHistory.slice(0, 100);
            await storageService.writeToR2(dbPath, JSON.stringify(userHistory, null, 2), 'application/json');
            if (typeof saveLocalAsset === 'function' && record.url) {
                saveLocalAsset({
                    name: `${record.voiceName || 'Voice'} — ${(record.prompt || '').slice(0, 48)}`,
                    type: 'audio',
                    url: record.url,
                    user_id: targetUserId || 'local_user',
                    metadata: {
                        provider: record.provider || 'elevenlabs',
                        mode: record.mode || 'tts',
                        voiceName: record.voiceName,
                        model: record.model,
                    },
                });
            }
        } catch (dbErr) {
            console.error('[ElevenLabs DB Error]: Failed to save history to R2:', dbErr.message);
        }
    }

    async function readUserClones(targetUserId) {
        const clonesPath = `users/${targetUserId || 'anon'}/elevenlabs-clones.json`;
        try {
            const raw = await storageService.readFromR2(clonesPath);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    async function writeUserClones(targetUserId, clones) {
        const clonesPath = `users/${targetUserId || 'anon'}/elevenlabs-clones.json`;
        await storageService.writeToR2(clonesPath, JSON.stringify(clones, null, 2), 'application/json');
    }

    const VOICE_MARGIN_MULTIPLIER = 1.05; // 5% margin across all Voice Studio endpoints
    const VOICE_USD_TO_SHORTS = 96;       // ₹96/USD, 1 Short = ₹1
    const roundTenth = (n) => Math.ceil(Math.max(0, Number(n) || 0) * 10) / 10;

    function computeElevenLabsCredits({ mode, chars = 0, modelId = '', durationSeconds = null, fileBytes = 0 }) {
        let wholesaleUSD = 0;
        let minShorts = 0.5;
        if (mode === 'clone') {
            wholesaleUSD = 0.05;
            minShorts = 5;
        } else if (mode === 'sfx') {
            const dur = durationSeconds !== null && durationSeconds !== '' && Number.isFinite(Number(durationSeconds))
                ? Math.max(0.5, Math.min(22, Number(durationSeconds)))
                : null;
            wholesaleUSD = dur ? dur * 0.008 : 0.04;
            minShorts = 0.5;
        } else if (mode === 'voice-changer' || mode === 'audio-isolation') {
            const estSec = fileBytes > 0 ? Math.max(5, Math.min(300, Math.round(fileBytes / 16000))) : 15;
            wholesaleUSD = (estSec / 60) * 0.20;
            minShorts = 1.5;
        } else {
            // TTS
            const isFast = /flash|turbo/i.test(String(modelId || ''));
            const ratePer1k = isFast ? 0.10 : 0.20;
            wholesaleUSD = (Math.max(1, Number(chars) || 0) / 1000) * ratePer1k;
            minShorts = 0.5;
        }
        const totalOurCostUSD = +(wholesaleUSD * VOICE_MARGIN_MULTIPLIER).toFixed(6);
        const shorts = mode === 'clone' ? 5 : Math.max(minShorts, roundTenth(totalOurCostUSD * VOICE_USD_TO_SHORTS));
        return {
            shorts,
            pricing: {
                wholesaleUSD: +wholesaleUSD.toFixed(6),
                totalOurCostUSD,
                marginPct: 5,
            },
        };
    }

    async function chargeCredits(targetUserId, user, amount, reason, isVoiceAdmin, preCheckBalance) {
        if (!targetUserId || !amount) return { creditsCharged: 0, newBalance: null };
        const chargeAmount = (!isVoiceAdmin && Number.isFinite(preCheckBalance))
            ? Math.max(0.5, Math.min(amount, Math.floor(preCheckBalance * 10) / 10 || amount))
            : amount;
        const spendResult = await consumeCredits(targetUserId, chargeAmount, reason, { email: user?.email });
        const newBalance = (spendResult && typeof spendResult === 'object' && typeof spendResult.newBalance === 'number')
            ? spendResult.newBalance
            : null;
        return { creditsCharged: chargeAmount, newBalance };
    }

    // ── ElevenLabs: List Premade + User's Cloned Voices ──────────────────
    router.get('/elevenlabs/voices', async (req, res) => {
        try {
            let user = null;
            try {
                user = await requireAuth(req);
            } catch {
                // Allow listing premade voices even before auth finishes, clones require auth
            }
            const forceRefresh = req.query.refresh === '1';
            const { configured, voices, allAccountVoices } = await listElevenLabsVoices({ forceRefresh });

            let clonedVoices = [];
            if (user?.id) {
                const storedClones = await readUserClones(user.id);
                const accountMap = new Map((allAccountVoices || []).map((v) => [v.voice_id, v]));
                clonedVoices = storedClones.map((c) => {
                    const live = accountMap.get(c.voice_id);
                    return {
                        ...c,
                        category: 'cloned',
                        preview_url: live?.preview_url || c.preview_url || '',
                        tags: c.tags || [c.accent, c.use_case, 'Cloned'].filter(Boolean),
                    };
                });
            }

            res.json({
                configured,
                voices,
                clonedVoices,
            });
        } catch (err) {
            console.error('[ElevenLabs Voices Route Error]:', err.message);
            res.status(500).json({ error: err.message });
        }
    });

    // ── ElevenLabs: Text-to-Speech ───────────────────────────────────────
    router.post('/elevenlabs/tts', async (req, res) => {
        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch {
                return res.status(401).json({ error: 'Authentication required to generate speech.' });
            }

            const ttsTier = await assertFeatureTierAccess({
                supabaseClient: supabaseAdmin || supabase,
                userId: user?.id,
                userEmail: user?.email,
                featureKey: 'elevenlabs_tts_sfx',
            });
            if (!ttsTier.allowed) {
                return res.status(ttsTier.status || 403).json({ error: ttsTier.error, requiredPlan: ttsTier.requiredPlan });
            }

            if (!isElevenLabsConfigured()) {
                return res.status(503).json({ error: 'ElevenLabs API key (ELEVENLABS_API_KEY) is not configured on the server.' });
            }

            const {
                prompt,
                voiceId,
                voiceName = 'ElevenLabs Voice',
                modelId = 'eleven_multilingual_v2',
                stability = 0.5,
                similarityBoost = 0.75,
                style = 0.0,
                useSpeakerBoost = true,
                speed = 1.0,
                language = 'English',
                languageCode = '',
            } = req.body || {};

            if (!prompt || !String(prompt).trim()) {
                return res.status(400).json({ error: 'Prompt text is required.' });
            }
            if (!voiceId) {
                return res.status(400).json({ error: 'Please select an ElevenLabs voice.' });
            }

            const targetUserId = user.id;
            const preQuote = computeElevenLabsCredits({ mode: 'tts', chars: String(prompt).trim().length, modelId });
            const creditCheck = await verifyCreditsOrFail(res, user, targetUserId, preQuote.shorts);
            if (!creditCheck.ok) return;

            const { audioBuffer, contentType, ext, characterCost } = await elevenLabsTextToSpeech({
                text: prompt,
                voiceId,
                modelId,
                stability,
                similarityBoost,
                style,
                useSpeakerBoost,
                speed,
                languageCode,
            });

            const finalQuote = computeElevenLabsCredits({
                mode: 'tts',
                chars: characterCost || String(prompt).trim().length,
                modelId,
            });

            const uuid = uuidv4();
            const fileName = `users/${targetUserId}/generated-voices/${uuid}.${ext}`;
            const publicUrl = await storageService.uploadToGCS(audioBuffer, fileName, contentType);

            const { creditsCharged, newBalance } = await chargeCredits(
                targetUserId,
                user,
                finalQuote.shorts,
                'yourvoice_elevenlabs_tts',
                creditCheck.isVoiceAdmin,
                creditCheck.preCheckBalance
            );

            const id = `el_tts_${Date.now()}`;
            const record = {
                id,
                timestamp: Date.now(),
                provider: 'elevenlabs',
                mode: 'tts',
                model: modelId,
                voiceId,
                voiceName,
                prompt: String(prompt).trim(),
                language,
                format: 'MP3 44.1kHz',
                url: publicUrl,
                audioUrl: publicUrl,
                voiceSettings: { stability, similarityBoost, style, useSpeakerBoost, speed },
                characterCost,
                creditsCharged,
                pricing: finalQuote.pricing,
            };
            await appendVoiceHistory(targetUserId, record);

            res.json({
                ...record,
                fileName,
                ...(newBalance !== null ? { newBalance } : {}),
            });
        } catch (err) {
            console.error('[ElevenLabs TTS Error]:', err.message);
            res.status(500).json({ error: err.message });
        }
    });

    // ── ElevenLabs: Instant Voice Clone ──────────────────────────────────
    router.post('/elevenlabs/voice-clone', audioUpload.array('files', 5), async (req, res) => {
        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch {
                return res.status(401).json({ error: 'Authentication required to clone a voice.' });
            }

            const cloneTier = await assertFeatureTierAccess({
                supabaseClient: supabaseAdmin || supabase,
                userId: user?.id,
                userEmail: user?.email,
                featureKey: 'voice_clone',
            });
            if (!cloneTier.allowed) {
                return res.status(cloneTier.status || 403).json({ error: cloneTier.error, requiredPlan: cloneTier.requiredPlan });
            }

            if (!isElevenLabsConfigured()) {
                return res.status(503).json({ error: 'ElevenLabs API key (ELEVENLABS_API_KEY) is not configured on the server.' });
            }

            const files = req.files || [];
            const { name, description = '', accent = '', gender = 'Neutral', useCase = 'Narration', removeBackgroundNoise = 'false' } = req.body || {};

            if (!name || !String(name).trim()) {
                return res.status(400).json({ error: 'Please provide a name for your cloned voice.' });
            }
            if (files.length === 0) {
                return res.status(400).json({ error: 'Please upload or record at least one audio sample.' });
            }

            const targetUserId = user.id;
            const cloneQuote = computeElevenLabsCredits({ mode: 'clone' });
            const cloneCredits = cloneQuote.shorts;
            const creditCheck = await verifyCreditsOrFail(res, user, targetUserId, cloneCredits);
            if (!creditCheck.ok) return;

            const labels = {};
            if (accent) labels.accent = String(accent).trim();
            if (gender && gender !== 'Neutral') labels.gender = String(gender).toLowerCase();
            if (useCase) labels.use_case = String(useCase).trim();

            const cloned = await elevenLabsCloneVoice({
                name,
                description,
                files,
                labels,
                removeBackgroundNoise: removeBackgroundNoise === 'true' || removeBackgroundNoise === true,
            });

            const newClone = {
                voice_id: cloned.voice_id,
                name: String(name).trim(),
                description: String(description || '').trim(),
                category: 'cloned',
                gender: gender || 'Neutral',
                accent: accent || '',
                use_case: useCase || 'Narration',
                tags: [accent, useCase, 'Cloned'].filter(Boolean),
                sampleCount: files.length,
                createdAt: Date.now(),
            };

            const existingClones = await readUserClones(targetUserId);
            existingClones.unshift(newClone);
            await writeUserClones(targetUserId, existingClones);

            const { creditsCharged, newBalance } = await chargeCredits(
                targetUserId,
                user,
                cloneCredits,
                'yourvoice_elevenlabs_clone',
                creditCheck.isVoiceAdmin,
                creditCheck.preCheckBalance
            );

            res.json({
                voice: newClone,
                creditsCharged,
                ...(newBalance !== null ? { newBalance } : {}),
            });
        } catch (err) {
            console.error('[ElevenLabs Voice Clone Error]:', err.message);
            res.status(500).json({ error: err.message });
        }
    });

    // ── ElevenLabs: Delete Cloned Voice ──────────────────────────────────
    router.delete('/elevenlabs/voice-clone/:voiceId', async (req, res) => {
        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch {
                return res.status(401).json({ error: 'Authentication required.' });
            }

            const { voiceId } = req.params;
            if (!voiceId) {
                return res.status(400).json({ error: 'voiceId is required.' });
            }

            const targetUserId = user.id;
            const existingClones = await readUserClones(targetUserId);
            const ownsClone = existingClones.some((c) => c.voice_id === voiceId);
            if (!ownsClone) {
                return res.status(404).json({ error: 'Cloned voice not found in your library.' });
            }

            if (isElevenLabsConfigured()) {
                await elevenLabsDeleteVoice(voiceId);
            }

            const remaining = existingClones.filter((c) => c.voice_id !== voiceId);
            await writeUserClones(targetUserId, remaining);

            res.json({ success: true, voiceId });
        } catch (err) {
            console.error('[ElevenLabs Delete Clone Error]:', err.message);
            res.status(500).json({ error: err.message });
        }
    });

    // ── ElevenLabs: Voice Changer (Speech-to-Speech) ─────────────────────
    router.post('/elevenlabs/voice-changer', audioUpload.single('audio'), async (req, res) => {
        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch {
                return res.status(401).json({ error: 'Authentication required to transform speech.' });
            }

            const dubTier = await assertFeatureTierAccess({
                supabaseClient: supabaseAdmin || supabase,
                userId: user?.id,
                userEmail: user?.email,
                featureKey: 'voice_dubbing',
            });
            if (!dubTier.allowed) {
                return res.status(dubTier.status || 403).json({ error: dubTier.error, requiredPlan: dubTier.requiredPlan });
            }

            if (!isElevenLabsConfigured()) {
                return res.status(503).json({ error: 'ElevenLabs API key (ELEVENLABS_API_KEY) is not configured on the server.' });
            }

            const audioFile = req.file;
            const {
                voiceId,
                voiceName = 'ElevenLabs Voice',
                modelId = 'eleven_multilingual_sts_v2',
                stability = 0.5,
                similarityBoost = 0.75,
                style = 0.0,
                useSpeakerBoost = 'true',
                removeBackgroundNoise = 'false',
            } = req.body || {};

            if (!audioFile) {
                return res.status(400).json({ error: 'Please upload or record source speech audio.' });
            }
            if (!voiceId) {
                return res.status(400).json({ error: 'Please select a target ElevenLabs voice.' });
            }

            const targetUserId = user.id;
            const stsQuote = computeElevenLabsCredits({ mode: 'voice-changer', fileBytes: audioFile.size || audioFile.buffer?.length || 0 });
            const stsCredits = stsQuote.shorts;
            const creditCheck = await verifyCreditsOrFail(res, user, targetUserId, stsCredits);
            if (!creditCheck.ok) return;

            const { audioBuffer, contentType, ext } = await elevenLabsSpeechToSpeech({
                voiceId,
                audioFile,
                modelId,
                stability,
                similarityBoost,
                style,
                useSpeakerBoost: useSpeakerBoost === 'true' || useSpeakerBoost === true,
                removeBackgroundNoise: removeBackgroundNoise === 'true' || removeBackgroundNoise === true,
            });

            const uuid = uuidv4();
            const fileName = `users/${targetUserId}/generated-voices/${uuid}.${ext}`;
            const publicUrl = await storageService.uploadToGCS(audioBuffer, fileName, contentType);

            const { creditsCharged, newBalance } = await chargeCredits(
                targetUserId,
                user,
                stsCredits,
                'yourvoice_elevenlabs_sts',
                creditCheck.isVoiceAdmin,
                creditCheck.preCheckBalance
            );

            const id = `el_sts_${Date.now()}`;
            const record = {
                id,
                timestamp: Date.now(),
                provider: 'elevenlabs',
                mode: 'voice-changer',
                model: modelId,
                voiceId,
                voiceName,
                prompt: `Voice Changer (${audioFile.originalname || 'recording'}) → ${voiceName}`,
                format: 'MP3 44.1kHz',
                url: publicUrl,
                audioUrl: publicUrl,
                creditsCharged,
                pricing: stsQuote.pricing,
            };
            await appendVoiceHistory(targetUserId, record);

            res.json({
                ...record,
                fileName,
                ...(newBalance !== null ? { newBalance } : {}),
            });
        } catch (err) {
            console.error('[ElevenLabs Voice Changer Error]:', err.message);
            res.status(500).json({ error: err.message });
        }
    });

    // ── ElevenLabs: Sound Effects Generator ──────────────────────────────
    router.post('/elevenlabs/sfx', async (req, res) => {
        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch {
                return res.status(401).json({ error: 'Authentication required to generate sound effects.' });
            }

            const sfxTier = await assertFeatureTierAccess({
                supabaseClient: supabaseAdmin || supabase,
                userId: user?.id,
                userEmail: user?.email,
                featureKey: 'elevenlabs_tts_sfx',
            });
            if (!sfxTier.allowed) {
                return res.status(sfxTier.status || 403).json({ error: sfxTier.error, requiredPlan: sfxTier.requiredPlan });
            }

            if (!isElevenLabsConfigured()) {
                return res.status(503).json({ error: 'ElevenLabs API key (ELEVENLABS_API_KEY) is not configured on the server.' });
            }

            const { prompt, durationSeconds = null, promptInfluence = 0.3 } = req.body || {};
            if (!prompt || !String(prompt).trim()) {
                return res.status(400).json({ error: 'Please describe the sound effect to generate.' });
            }

            const targetUserId = user.id;
            const sfxQuote = computeElevenLabsCredits({ mode: 'sfx', durationSeconds });
            const sfxCredits = sfxQuote.shorts;
            const creditCheck = await verifyCreditsOrFail(res, user, targetUserId, sfxCredits);
            if (!creditCheck.ok) return;

            const { audioBuffer, contentType, ext } = await elevenLabsGenerateSoundEffect({
                text: prompt,
                durationSeconds,
                promptInfluence,
            });

            const uuid = uuidv4();
            const fileName = `users/${targetUserId}/generated-voices/${uuid}.${ext}`;
            const publicUrl = await storageService.uploadToGCS(audioBuffer, fileName, contentType);

            const { creditsCharged, newBalance } = await chargeCredits(
                targetUserId,
                user,
                sfxCredits,
                'yourvoice_elevenlabs_sfx',
                creditCheck.isVoiceAdmin,
                creditCheck.preCheckBalance
            );

            const id = `el_sfx_${Date.now()}`;
            const record = {
                id,
                timestamp: Date.now(),
                provider: 'elevenlabs',
                mode: 'sfx',
                model: 'eleven_sound_generation',
                voiceName: 'ElevenLabs SFX',
                prompt: String(prompt).trim(),
                durationSeconds: durationSeconds ? Number(durationSeconds) : null,
                promptInfluence: Number(promptInfluence) || 0.3,
                format: 'MP3 44.1kHz',
                url: publicUrl,
                audioUrl: publicUrl,
                creditsCharged,
                pricing: sfxQuote.pricing,
            };
            await appendVoiceHistory(targetUserId, record);

            res.json({
                ...record,
                fileName,
                ...(newBalance !== null ? { newBalance } : {}),
            });
        } catch (err) {
            console.error('[ElevenLabs SFX Error]:', err.message);
            res.status(500).json({ error: err.message });
        }
    });

    // ── ElevenLabs: Voice Isolator (Audio Isolation) ─────────────────────
    router.post('/elevenlabs/audio-isolation', audioUpload.single('audio'), async (req, res) => {
        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch {
                return res.status(401).json({ error: 'Authentication required to isolate vocals.' });
            }

            const isoTier = await assertFeatureTierAccess({
                supabaseClient: supabaseAdmin || supabase,
                userId: user?.id,
                userEmail: user?.email,
                featureKey: 'audio_isolation',
            });
            if (!isoTier.allowed) {
                return res.status(isoTier.status || 403).json({ error: isoTier.error, requiredPlan: isoTier.requiredPlan });
            }

            if (!isElevenLabsConfigured()) {
                return res.status(503).json({ error: 'ElevenLabs API key (ELEVENLABS_API_KEY) is not configured on the server.' });
            }

            const audioFile = req.file;
            if (!audioFile) {
                return res.status(400).json({ error: 'Please upload or record an audio file to clean.' });
            }

            const targetUserId = user.id;
            const isoQuote = computeElevenLabsCredits({ mode: 'audio-isolation', fileBytes: audioFile.size || audioFile.buffer?.length || 0 });
            const isoCredits = isoQuote.shorts;
            const creditCheck = await verifyCreditsOrFail(res, user, targetUserId, isoCredits);
            if (!creditCheck.ok) return;

            const { audioBuffer, contentType, ext } = await elevenLabsAudioIsolation({ audioFile });

            const uuid = uuidv4();
            const fileName = `users/${targetUserId}/generated-voices/${uuid}.${ext}`;
            const publicUrl = await storageService.uploadToGCS(audioBuffer, fileName, contentType);

            const { creditsCharged, newBalance } = await chargeCredits(
                targetUserId,
                user,
                isoCredits,
                'yourvoice_elevenlabs_isolation',
                creditCheck.isVoiceAdmin,
                creditCheck.preCheckBalance
            );

            const id = `el_iso_${Date.now()}`;
            const record = {
                id,
                timestamp: Date.now(),
                provider: 'elevenlabs',
                mode: 'audio-isolation',
                model: 'eleven_audio_isolation',
                voiceName: 'Voice Isolator',
                prompt: `Isolated clean vocals from "${audioFile.originalname || 'recording'}"`,
                format: 'MP3 44.1kHz',
                url: publicUrl,
                audioUrl: publicUrl,
                creditsCharged,
                pricing: isoQuote.pricing,
            };
            await appendVoiceHistory(targetUserId, record);

            res.json({
                ...record,
                fileName,
                ...(newBalance !== null ? { newBalance } : {}),
            });
        } catch (err) {
            console.error('[ElevenLabs Audio Isolation Error]:', err.message);
            res.status(500).json({ error: err.message });
        }
    });

    // Delete history item from R2 database
    router.post('/delete-voice-history-item', async (req, res) => {
        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch (authErr) {
                return res.status(401).json({ error: 'Authentication required.' });
                
            }
            const { id, userId } = req.body;
            if (!id) {
                return res.status(400).json({ error: 'ID is required.' });
            }
            const targetUserId = user ? user.id : (userId || 'anon');
            const dbPath = `users/${targetUserId}/yourvoice-pricing-history.json`;
            let userHistory = [];
            try {
                const existingData = await storageService.readFromR2(dbPath);
                if (existingData) {
                    userHistory = JSON.parse(existingData);
                }
            } catch (readErr) {
                // Ignore if not found
            }
            userHistory = userHistory.filter(item => item.id !== id);
            await storageService.writeToR2(dbPath, JSON.stringify(userHistory, null, 2), 'application/json');
            res.json({ success: true });
        } catch (err) {
            console.error('[TTS Delete History Route Error]:', err.message);
            res.status(500).json({ error: err.message });
        }
    });

    return router;
}
