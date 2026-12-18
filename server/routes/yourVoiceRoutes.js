import express from 'express';
import fs from 'fs';
import path from 'path';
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
import {
    GEMINI_TTS_VOICE_PROFILES,
    resolveVoiceProfile,
} from './edits/shared/voiceProfiles.js';

const audioUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 25 * 1024 * 1024, files: 5 },
});

const PREVIEW_SAMPLE_LINES = {
    TE: (charName) => `నమస్కారం! నేను ${charName}. మీ కథను సహజమైన తెలుగు గొంతులో వినిపిస్తాను.`,
    HI: (charName) => `नमस्ते! मैं ${charName} हूँ। आपकी कहानी को बिल्कुल नैचुरल अंदाज़ में सुनाने के लिए तैयार हूँ।`,
    HINGLISH: (charName) => `Hey guys! Main hoon ${charName} — chaliye aapke script ko ekdum punchy creator vibe dete hain!`,
    KN: (charName) => `ನಮಸ್ಕಾರ! ನಾನು ${charName}. ನಿಮ್ಮ ಕಥೆಯನ್ನು ಸ್ಪಷ್ಟ ಮತ್ತು ಸಹಜ ಕನ್ನಡದಲ್ಲಿ ನಿರೂಪಿಸುತ್ತೇನೆ.`,
    TA: (charName) => `வணக்கம்! நான் ${charName}. உங்கள் கதையை இயல்பான தமிழ் குரலில் வழங்குகிறேன்.`,
    ML: (charName) => `നമസ്കാരം! ഞാൻ ${charName}. നിങ്ങളുടെ കഥ സ്വാഭാവികമായ മലയാളം ശബ്ദത്തിൽ അവതരിപ്പിക്കാം.`,
    ES: (charName) => `¡Hola! Soy ${charName}, lista para narrar tu guion con voz natural y expresiva.`,
    FR: (charName) => `Bonjour ! Je suis ${charName}, prête à donner vie à votre texte avec naturel.`,
    DE: (charName) => `Hallo! Ich bin ${charName} und spreche dein Skript klar, natürlich und ausdrucksstark.`,
    'EN-IN': (charName) => `Hey there! I'm ${charName} — ready to bring your script to life with natural Indian creator energy.`,
    'EN-UK': (charName) => `Hello there! I'm ${charName}, ready to narrate your script with crisp British clarity.`,
    'EN-US': (charName) => `Hey! I'm ${charName}, ready to deliver your script with studio-grade clarity and punch.`,
};

function getPreviewSampleText(voiceKey) {
    const key = String(voiceKey || '');
    const profile = resolveVoiceProfile(key);
    // Extract clean character name from label like "Telugu • Shruti (Kore)" or fallback to voiceKey
    const labelParts = String(profile?.label || '').split('•');
    const rawChar = (labelParts[1] || labelParts[0] || key).replace(/\([^)]*\)/g, '').trim() || key;

    if (key === 'IN-HINGLISH') return PREVIEW_SAMPLE_LINES.HINGLISH(rawChar);
    if (key.startsWith('TE-')) return PREVIEW_SAMPLE_LINES.TE(rawChar);
    if (key.startsWith('HI-')) return PREVIEW_SAMPLE_LINES.HI(rawChar);
    if (key.startsWith('KN-') || key === 'IN-SOUTH') return PREVIEW_SAMPLE_LINES.KN(rawChar);
    if (key.startsWith('TA-')) return PREVIEW_SAMPLE_LINES.TA(rawChar);
    if (key.startsWith('ML-')) return PREVIEW_SAMPLE_LINES.ML(rawChar);
    if (key.startsWith('ES-')) return PREVIEW_SAMPLE_LINES.ES(rawChar);
    if (key.startsWith('FR-')) return PREVIEW_SAMPLE_LINES.FR(rawChar);
    if (key.startsWith('DE-')) return PREVIEW_SAMPLE_LINES.DE(rawChar);
    if (key === 'EN-IN' || key.startsWith('IN-')) return PREVIEW_SAMPLE_LINES['EN-IN'](rawChar);
    if (key.startsWith('UK-')) return PREVIEW_SAMPLE_LINES['EN-UK'](rawChar);
    if (key === 'EN-US' || key === 'GLOBAL-STUDIO' || key.startsWith('US-')) return PREVIEW_SAMPLE_LINES['EN-US'](rawChar);
    return `Hi! I'm ${rawChar}, ready to bring your story to life with natural studio expression.`;
}

function buildGeminiDirectorPrompt({ text, voiceKey, style, pace, accent, language }) {
    const profile = resolveVoiceProfile(voiceKey);
    const geminiVoiceName = profile.geminiVoice || 'Kore';
    const notes = [profile.directorNotes];

    if (language && !['none', 'Default', 'None'].includes(language)) {
        // Reinforce authentic pronunciation when user picks a specific language
        if (language !== 'English' || (!String(voiceKey || '').startsWith('TE-') && !String(voiceKey || '').startsWith('HI-') && !String(voiceKey || '').startsWith('KN-') && !String(voiceKey || '').startsWith('TA-') && !String(voiceKey || '').startsWith('ML-') && !String(voiceKey || '').startsWith('ES-') && !String(voiceKey || '').startsWith('FR-') && !String(voiceKey || '').startsWith('DE-'))) {
            if (language !== 'English') {
                notes.push(`Target language: ${language}. Speak with authentic native ${language} pronunciation and natural phrasing.`);
            }
        }
    }

    if (accent && !['none', 'Default', 'None', 'Neutral'].includes(accent)) {
        notes.push(`Vocal accent nuance: ${accent} accent.`);
    }

    if (style && !['none', 'Default', 'None'].includes(style)) {
        const styleMap = {
            'Vocal Smile': 'Deliver with a warm vocal smile — bright, sunny, and explicitly inviting tone.',
            'Newscaster': 'Deliver with authoritative, crisp broadcast newscaster articulation and cadence.',
            'Whisper': 'Deliver in an intimate, breathy, close-to-mic whisper.',
            'Empathetic': 'Deliver with warm, empathetic, gentle emotional inflections.',
            'Promo/Hype': 'Deliver with high-energy, punchy creator hype and dynamic emphasis.',
            'Deadpan': 'Deliver with dry, flat-affect deadpan comedic timing.',
        };
        notes.push(styleMap[style] || `Vocal delivery style: ${style}.`);
    }

    if (pace && !['none', 'Default', 'None'].includes(pace)) {
        const paceMap = {
            'Natural': 'Maintain a relaxed, natural conversational tempo.',
            'Rapid Fire': 'Speak at a fast, energetic, rapid-fire creator pace with zero dead air.',
            'The Drift': 'Speak slowly and unhurriedly with calm breathing room between phrases.',
            'Staccato': 'Use crisp, punchy staccato phrasing with distinct micro-pauses.',
        };
        notes.push(paceMap[pace] || `Speech pace: ${pace}.`);
    }

    notes.push('Keep pacing natural, expressive, and locked to human storytelling without flat monotone or robotic pauses.');

    const directorPrompt = [
        '# AUDIO PROFILE: ZeroLens Story Narrator',
        "### DIRECTOR'S NOTES",
        ...notes.filter(Boolean),
        '### TRANSCRIPT',
        String(text || '').trim(),
    ].join('\n');

    return {
        geminiVoiceName,
        profileLabel: profile.label,
        directorPrompt,
    };
}

export default function createRouter(deps) {
    const router = express.Router();
    const utilityAuth = createUtilityAuth(deps.requireAuth);
    const basePreviewVoices = ['Achernar', 'Achird', 'Algenib', 'Algieba', 'Alnilam', 'Aoede', 'Autonoe', 'Callirrhoe', 'Charon', 'Despina', 'Enceladus', 'Erinome', 'Fenrir', 'Gacrux', 'Iapetus', 'Kore', 'Laomedeia', 'Leda', 'Orus', 'Puck', 'Pulcherrima', 'Rasalgethi', 'Sadachbia', 'Sadaltager', 'Schedar', 'Sulafat', 'Umbriel', 'Vindemiatrix', 'Zephyr', 'Zubenelgenubi'];
    const previewVoices = new Set([
        ...basePreviewVoices,
        ...Object.keys(GEMINI_TTS_VOICE_PROFILES),
    ]);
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
    // Uses Gemini 3.8 Flash TTS (with 3.8 Flash-Lite TTS fallback) on Vertex AI,
    // matching Z Editor's media.js synthesis pipeline.
    const VERTEX_TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts';
    const VERTEX_TTS_FALLBACK_MODEL = process.env.GEMINI_TTS_FALLBACK_MODEL || 'gemini-3.8-flash-lite-tts';

    function resolveActiveTtsModel(requestedModel) {
        const m = String(requestedModel || '').trim();
        if (!m) return VERTEX_TTS_MODEL;
        // Remap deprecated/stale client TTS IDs to the live Vertex TTS model
        if (/gemini-(3\.1|2\.5)-flash.*tts/i.test(m)) return VERTEX_TTS_MODEL;
        if (!m.toLowerCase().includes('tts')) return VERTEX_TTS_MODEL;
        return m;
    }

    async function geminiTtsGenerateContent({ text, voiceName, model = VERTEX_TTS_MODEL, apiKey }) {
        const primaryModel = resolveActiveTtsModel(model);
        const candidateModels = [...new Set([primaryModel, VERTEX_TTS_FALLBACK_MODEL].filter(Boolean))];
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

        // 1. PRIMARY: Vertex AI (same model + location cascade as Z Editor)
        try {
            const token = typeof getVertexToken === 'function' ? await getVertexToken() : null;
            if (token) {
                const projectId = VERTEX_PROJECT_ID || process.env.GOOGLE_PROJECT_ID || 'zerolensai';
                const locations = [...new Set([process.env.VERTEX_TTS_LOCATION || 'global', 'global', 'us-central1'])];
                let lastError = null;
                for (const candidateModel of candidateModels) {
                    for (const location of locations) {
                        try {
                            const host = location === 'global' ? 'aiplatform.googleapis.com' : `${location}-aiplatform.googleapis.com`;
                            const endpoint = `https://${host}/v1beta1/projects/${projectId}/locations/${location}/publishers/google/models/${candidateModel}:generateContent`;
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
                            console.log(`[TTS] ✅ Vertex AI ${candidateModel} · project=${projectId} · location=${location} · voice=${voiceName}`);
                            return { result, provider: 'vertex-ai', modelUsed: candidateModel };
                        } catch (locErr) {
                            lastError = locErr;
                            console.warn(`[TTS] Vertex ${candidateModel} @ ${location} failed:`, locErr.message);
                        }
                    }
                }
                if (lastError) throw lastError;
            }
        } catch (vertexErr) {
            console.warn('[TTS] Vertex AI unavailable, falling back to AI Studio key:', vertexErr.message);
        }

        // 2. FALLBACK: Google AI Studio API key
        if (!apiKey) throw new Error('No Vertex AI token and no Google API key configured for TTS.');
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${primaryModel}:generateContent?key=${apiKey}`;
        const studioResp = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const result = await studioResp.json();
        return { result, provider: 'google-ai-studio-fallback', modelUsed: primaryModel };
    }

    // Helper to wrap raw PCM (24kHz, 1-channel, 16-bit) in a playable WAV header (skips if already WAV/MP3)
    function ensurePlayableWav(audioBuffer, mimeType = '', sampleRate = 24000, numChannels = 1, bitDepth = 16) {
        const mime = String(mimeType || '').toLowerCase();
        const isAlreadyContainer =
            audioBuffer.length > 4 &&
            (audioBuffer.slice(0, 4).toString('ascii') === 'RIFF' ||
             audioBuffer.slice(0, 3).toString('ascii') === 'ID3');
        if (isAlreadyContainer || mime.includes('wav') || mime.includes('mp3')) {
            return audioBuffer;
        }
        return pcmToWav(audioBuffer, sampleRate, numChannels, bitDepth);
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

    const LOCAL_PREVIEWS_DIR = path.join(process.cwd(), 'public', 'audio', 'voice-previews');
    const inFlightPreviews = new Map();

    // Dynamic voice preview with permanent multi-tier sample storage:
    // 1. In-memory cache -> 2. Local stored sample (public/audio/voice-previews/)
    // 3. Existing Cloudflare R2 CDN object (HEAD check) -> 4. Synthesize once & store permanently in R2 + local disk
    router.get('/preview-voice', utilityAuth, async (req, res) => {
        const { voiceName } = req.query;
        if (typeof voiceName !== 'string' || !previewVoices.has(voiceName)) {
            return res.status(400).json({ error: 'Select a supported preview voice.' });
        }

        try {
            if (!global.voicePreviewCache) {
                global.voicePreviewCache = {};
            }

            // Tier 1: In-memory cache
            if (Object.prototype.hasOwnProperty.call(global.voicePreviewCache, voiceName) && global.voicePreviewCache[voiceName]) {
                return res.json({ url: global.voicePreviewCache[voiceName], cached: 'memory' });
            }

            const safeSlug = voiceName.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
            const fileName = `voices/previews/preview-${safeSlug}-v2.wav`;
            const localFilePath = path.join(LOCAL_PREVIEWS_DIR, `preview-${safeSlug}.wav`);
            const localPublicUrl = `/audio/voice-previews/preview-${safeSlug}.wav`;

            // Tier 2: Permanently stored local sample file
            try {
                if (fs.existsSync(localFilePath) && fs.statSync(localFilePath).size > 200) {
                    global.voicePreviewCache[voiceName] = localPublicUrl;
                    return res.json({ url: localPublicUrl, cached: 'local' });
                }
            } catch {
                // ignore local fs errors
            }

            // Tier 3: Permanently stored Cloudflare R2 / CDN object (survives server restarts with zero TTS calls)
            if (storageService && typeof storageService.getPublicUrl === 'function') {
                try {
                    const candidateCdnUrl = storageService.getPublicUrl(fileName);
                    if (candidateCdnUrl) {
                        const headResp = await fetch(candidateCdnUrl, { method: 'HEAD' });
                        if (headResp.ok) {
                            global.voicePreviewCache[voiceName] = candidateCdnUrl;
                            return res.json({ url: candidateCdnUrl, cached: 'cdn' });
                        }
                    }
                } catch {
                    // not stored in R2 yet; proceed to generate once
                }
            }

            // Deduplicate concurrent preview clicks for the same voice
            if (inFlightPreviews.has(voiceName)) {
                const url = await inFlightPreviews.get(voiceName);
                return res.json({ url, cached: 'inflight' });
            }

            const generateAndStorePromise = (async () => {
                const targetUserId = req.utilityUser?.id;
                const rawApiKey = typeof resolveGoogleApiKey === 'function'
                    ? await resolveGoogleApiKey(req, targetUserId).catch(() => null)
                    : null;
                const apiKey = (rawApiKey && rawApiKey !== 'VERTEX_AI_CLIENT')
                    ? rawApiKey
                    : (process.env.ADMIN_GOOGLE_API_KEY || process.env.GOOGLE_API_KEY || process.env.VITE_GOOGLE_API_KEY || process.env.GEMINI_API_KEY);

                const sampleText = getPreviewSampleText(voiceName);
                const { geminiVoiceName, directorPrompt } = buildGeminiDirectorPrompt({
                    text: sampleText,
                    voiceKey: voiceName,
                });

                const { result } = await geminiTtsGenerateContent({
                    text: directorPrompt,
                    voiceName: geminiVoiceName,
                    apiKey,
                });

                if (result?.error) {
                    throw new Error(result.error.message || 'Google API preview failed');
                }

                const audioPart = result?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
                const b64 = audioPart?.inlineData?.data;
                if (!b64) {
                    throw new Error('No inline audio data returned');
                }

                const rawPcmBuffer = Buffer.from(b64, 'base64');
                const wavBuffer = ensurePlayableWav(rawPcmBuffer, audioPart?.inlineData?.mimeType);

                // Persist locally for instant zero-latency playback across restarts
                let savedLocal = false;
                try {
                    if (!fs.existsSync(LOCAL_PREVIEWS_DIR)) {
                        fs.mkdirSync(LOCAL_PREVIEWS_DIR, { recursive: true });
                    }
                    fs.writeFileSync(localFilePath, wavBuffer);
                    savedLocal = true;
                } catch (fsErr) {
                    console.warn('[TTS Preview] Could not write local preview file:', fsErr.message);
                }

                // Persist permanently to Cloudflare R2 / CDN
                let publicUrl = null;
                if (storageService && typeof storageService.uploadToGCS === 'function') {
                    try {
                        publicUrl = await storageService.uploadToGCS(wavBuffer, fileName, 'audio/wav');
                    } catch (uploadErr) {
                        console.warn('[TTS Preview] Cloud upload failed, using local sample:', uploadErr.message);
                    }
                }

                const finalUrl = publicUrl || (savedLocal ? localPublicUrl : null);
                if (!finalUrl) {
                    throw new Error('Failed to store generated voice preview sample.');
                }

                global.voicePreviewCache[voiceName] = finalUrl;
                return finalUrl;
            })();

            inFlightPreviews.set(voiceName, generateAndStorePromise);
            try {
                const finalUrl = await generateAndStorePromise;
                res.json({ url: finalUrl, cached: 'generated-and-stored' });
            } finally {
                inFlightPreviews.delete(voiceName);
            }
        } catch (err) {
            console.error('[TTS Preview Route Error]:', err.message);
            res.status(500).json({ error: err.message });
        }
    });

    router.post('/generate-voice', async (req, res) => {
        let targetUserId = null;

        try {
            let user;
            try {
                user = await requireAuth(req);
            } catch (authErr) {
                return res.status(401).json({ error: 'Authentication required to generate speech.' });
                
            }

            const {
                prompt,
                voiceId,
                voiceName = 'EN-IN',
                model = VERTEX_TTS_MODEL,
                userId,
                style,
                pace,
                accent,
                language,
            } = req.body || {};
            if (!prompt || !String(prompt).trim()) {
                return res.status(400).json({ error: 'Prompt text is required.' });
            }

            targetUserId = user ? user.id : userId;
            const ttsModel = resolveActiveTtsModel(model);
            const voiceKey = voiceId || voiceName || 'EN-IN';

            // Estimate credits cost based on prompt length
            const promptChars = String(prompt).length;
            const estInputTokens = Math.ceil(promptChars / 4);
            const estOutputTokens = Math.ceil(promptChars * 1.67);
            
            let baseInputRate = 1.00;
            let baseOutputRate = 20.00;
            if (model === 'gemini-3-flash-preview') {
                baseInputRate = 0.50;
                baseOutputRate = 3.00;
            } else if (String(model || '').includes('pro')) {
                baseInputRate = 5.00;
                baseOutputRate = 80.00;
            }

            const estGoogleCost = (estInputTokens / 1000000) * baseInputRate + (estOutputTokens / 1000000) * baseOutputRate;
            const estOurCostUSD = estGoogleCost * 1.05; // 5% margin
            const estimatedCredits = Math.max(0.25, Math.ceil((estOurCostUSD * 48) * 10) / 10);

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

            // Build structured Z Editor AUDIO PROFILE + DIRECTOR'S NOTES + TRANSCRIPT
            const { geminiVoiceName, profileLabel, directorPrompt } = buildGeminiDirectorPrompt({
                text: prompt,
                voiceKey,
                style,
                pace,
                accent,
                language,
            });

            console.log(`[TTS] Requesting Vertex AI Gemini TTS model ${ttsModel} · profile=${voiceKey} (prebuilt=${geminiVoiceName})...`);
            const { result, provider: ttsProvider, modelUsed } = await geminiTtsGenerateContent({
                text: directorPrompt,
                voiceName: geminiVoiceName,
                model: ttsModel,
                apiKey,
            });
            console.log(`[TTS] Provider used: ${ttsProvider} (${modelUsed || ttsModel})`);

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
                throw new Error(`The selected model (${modelUsed || ttsModel}) returned text instead of audio.`);
            }

            const audioPart = parts?.find(p => p.inlineData?.data);
            const b64 = audioPart?.inlineData?.data;
            if (!b64) {
                console.error("[TTS Empty Body]:", JSON.stringify(result, null, 2));
                throw new Error("Google API returned no audio content");
            }

            // Convert base64 PCM back to binary buffer (guarding against double WAV headers)
            const rawPcmBuffer = Buffer.from(b64, 'base64');
            const wavBuffer = ensurePlayableWav(rawPcmBuffer, audioPart?.inlineData?.mimeType);

            // Upload the WAV file to GCS/R2
            const uuid = uuidv4();
            const fileName = `users/${targetUserId || 'anon'}/generated-voices/${uuid}.wav`;
            const publicUrl = await storageService.uploadToGCS(wavBuffer, fileName, 'audio/wav');

            // --- Token and Pricing Cost Calculation (Base vs 5% margin markup) ---
            let inputRate = 1.00;  // per 1M tokens (USD)
            let outputRate = 20.00; // per 1M tokens (USD)

            if (model === 'gemini-3-flash-preview') {
                inputRate = 0.50;
                outputRate = 3.00;
            } else if (String(model || '').includes('pro')) {
                inputRate = 5.00;
                outputRate = 80.00;
            }

            // Estimations based on user's script length + synthesized audio duration
            const promptTokenCount = Math.ceil(String(prompt).length / 4);
            const durationSec = Math.max(0.5, (wavBuffer.length - 44) / 48000); // 24kHz 16-bit mono PCM = 48000 bytes/sec
            const candidatesTokenCount = result.usageMetadata?.candidatesTokenCount || Math.ceil(durationSec * 25);
            const totalTokens = promptTokenCount + candidatesTokenCount;

            const googleInputCostUSD = (promptTokenCount / 1000000) * inputRate;
            const googleOutputCostUSD = (candidatesTokenCount / 1000000) * outputRate;
            const totalGoogleCostUSD = googleInputCostUSD + googleOutputCostUSD;

            const ourInputCostUSD = googleInputCostUSD * 1.05;
            const ourOutputCostUSD = googleOutputCostUSD * 1.05;
            const totalOurCostUSD = ourInputCostUSD + ourOutputCostUSD;

            const resolvedDisplayVoice = voiceName && voiceName !== voiceKey ? voiceName : (profileLabel || voiceKey);
            const finalModelName = modelUsed || ttsModel;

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
                    provider: 'gemini',
                    mode: 'tts',
                    model: finalModelName,
                    voiceId: voiceKey,
                    voiceName: resolvedDisplayVoice,
                    geminiVoice: geminiVoiceName,
                    prompt: prompt,
                    style: style || 'Default',
                    pace: pace || 'Default',
                    accent: accent || 'Neutral',
                    language: language || 'English',
                    audioUrl: publicUrl,
                    url: publicUrl,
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
                        name: `${resolvedDisplayVoice} — ${String(prompt).slice(0, 48)}`,
                        type: 'audio',
                        url: publicUrl,
                        user_id: targetUserId || 'local_user',
                        metadata: { provider: 'gemini', mode: 'tts', voiceId: voiceKey, voiceName: resolvedDisplayVoice, model: finalModelName },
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
    const VOICE_USD_TO_SHORTS = 48;       // ₹96/USD, 1 Coin = ₹2 => 48 Coins/USD
    const roundTenth = (n) => Math.ceil(Math.max(0, Number(n) || 0) * 10) / 10;

    function computeElevenLabsCredits({ mode, chars = 0, modelId = '', durationSeconds = null, fileBytes = 0 }) {
        let wholesaleUSD = 0;
        let minShorts = 0.25;
        if (mode === 'clone') {
            wholesaleUSD = 0.05;
            minShorts = 2.5;
        } else if (mode === 'sfx') {
            const dur = durationSeconds !== null && durationSeconds !== '' && Number.isFinite(Number(durationSeconds))
                ? Math.max(0.5, Math.min(22, Number(durationSeconds)))
                : null;
            wholesaleUSD = dur ? dur * 0.008 : 0.04;
            minShorts = 0.25;
        } else if (mode === 'voice-changer' || mode === 'audio-isolation') {
            const estSec = fileBytes > 0 ? Math.max(5, Math.min(300, Math.round(fileBytes / 16000))) : 15;
            wholesaleUSD = (estSec / 60) * 0.20;
            minShorts = 0.75;
        } else {
            // TTS
            const isFast = /flash|turbo/i.test(String(modelId || ''));
            const ratePer1k = isFast ? 0.10 : 0.20;
            wholesaleUSD = (Math.max(1, Number(chars) || 0) / 1000) * ratePer1k;
            minShorts = 0.25;
        }
        const totalOurCostUSD = +(wholesaleUSD * VOICE_MARGIN_MULTIPLIER).toFixed(6);
        const shorts = mode === 'clone' ? 2.5 : Math.max(minShorts, roundTenth(totalOurCostUSD * VOICE_USD_TO_SHORTS));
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
