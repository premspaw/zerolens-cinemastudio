import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import {
    HYBRID_EDIT_PRESETS,
    COLOR_GRADE_PRESETS,
    getPresetById,
    listHybridEditPresets,
    renderHybridTemplate,
} from '../services/hybridTemplateRenderer.js';
import { renderAeInfinitePhotoZoom } from '../services/aeMotionTemplateEngine.js';
import { renderMemoryZoomCollage, MEMORY_ZOOM_COLLAGE_MANIFEST } from '../services/memoryZoomCollageRenderer.js';
import { renderInfiniteMemoryZoom, INFINITE_MEMORY_ZOOM_MANIFEST } from '../services/infiniteMemoryZoomRenderer.js';
import { hybridTemplateQueue } from '../services/hybridTemplateQueue.js';

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 80 * 1024 * 1024, // 80 MB per file
        files: 14,
    },
});

const uploadFields = upload.fields([
    { name: 'files', maxCount: 12 },
    { name: 'audio', maxCount: 1 },
]);

function inferExtFromFile(file) {
    const mime = String(file?.mimetype || '').toLowerCase();
    const map = {
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'video/mp4': 'mp4',
        'video/quicktime': 'mov',
        'video/webm': 'webm',
        'audio/mpeg': 'mp3',
        'audio/mp3': 'mp3',
        'audio/wav': 'wav',
        'audio/x-wav': 'wav',
        'audio/mp4': 'm4a',
        'audio/aac': 'aac',
        'audio/ogg': 'ogg',
    };
    if (map[mime]) return map[mime];
    const ext = path.extname(file?.originalname || '').replace('.', '').toLowerCase();
    if (ext) return ext;
    if (mime.startsWith('audio/')) return 'mp3';
    if (mime.startsWith('video/')) return 'mp4';
    return 'jpg';
}

async function tryAiEnhanceImage({ filePath, mimeType, prompt, apiKey }) {
    if (!apiKey || !filePath || !fs.existsSync(filePath)) return null;
    try {
        const ai = new GoogleGenAI({ apiKey });
        const imgB64 = fs.readFileSync(filePath).toString('base64');
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: [
                {
                    role: 'user',
                    parts: [
                        { inlineData: { mimeType: mimeType || 'image/jpeg', data: imgB64 } },
                        { text: prompt || 'Enhance this photo with crisp cinematic lighting and clean studio color while preserving the exact person and composition.' },
                    ],
                },
            ],
            config: {
                responseModalities: ['IMAGE'],
            },
        });

        const parts = response?.candidates?.[0]?.content?.parts || [];
        const imgPart = parts.find((p) => p?.inlineData?.data);
        if (!imgPart?.inlineData?.data) return null;

        const outMime = imgPart.inlineData.mimeType || 'image/png';
        const outExt = outMime.includes('jpeg') ? 'jpg' : 'png';
        const enhancedPath = `${filePath}_ai_enhanced.${outExt}`;
        fs.writeFileSync(enhancedPath, Buffer.from(imgPart.inlineData.data, 'base64'));
        return { path: enhancedPath, mimeType: outMime };
    } catch (err) {
        console.warn('[HybridTemplates] Optional AI enhance skipped/failed, falling back to deterministic edit:', err?.message || err);
        return null;
    }
}

export default function createHybridTemplateRouter(deps = {}) {
    const router = express.Router();
    const {
        requireAuth,
        consumeCredits,
        refundCredits,
        storageService,
        uploadVideoToSupabase,
        uploadImageToSupabase,
        resolveGoogleApiKey,
    } = deps;

    // ── GET /api/hybrid-templates/presets ──────────────────────────────────────
    router.get('/presets', (_req, res) => {
        return res.json({
            success: true,
            presets: listHybridEditPresets(),
            grades: Object.values(COLOR_GRADE_PRESETS),
        });
    });

    // ── GET /api/hybrid-templates/queue-stats ──────────────────────────────────
    router.get('/queue-stats', (_req, res) => {
        return res.json({
            success: true,
            ...hybridTemplateQueue.getStats(),
        });
    });

    // ── GET /api/hybrid-templates/download ────────────────────────────────────
    // Same-origin download proxy with Content-Disposition: attachment so mobile &
    // desktop browsers can fetch/download rendered videos cleanly without CORS issues.
    router.get('/download', async (req, res) => {
        try {
            const rawUrl = String(req.query?.url || '').trim();
            const rawName = String(req.query?.filename || 'zerolens-video.mp4').trim();
            const safeFilename = rawName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'zerolens-video.mp4';
            if (!rawUrl) {
                return res.status(400).json({ error: 'Missing url parameter.' });
            }

            // Local static render fallback
            if (rawUrl.startsWith('/generated-templates/') || rawUrl.startsWith('/templates/')) {
                const relPath = rawUrl.replace(/^\/+/, '');
                const absPath = path.resolve(process.cwd(), 'public', relPath);
                const publicRoot = path.resolve(process.cwd(), 'public');
                if (!absPath.startsWith(publicRoot) || !fs.existsSync(absPath)) {
                    return res.status(404).json({ error: 'File not found.' });
                }
                const mime = absPath.endsWith('.png') ? 'image/png' : 'video/mp4';
                res.setHeader('Content-Type', mime);
                res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
                return fs.createReadStream(absPath).pipe(res);
            }

            // Allowlist only ZeroLens CDN / R2 / Supabase storage hosts
            let parsed;
            try {
                parsed = new URL(rawUrl);
            } catch {
                return res.status(400).json({ error: 'Invalid download URL.' });
            }
            const host = parsed.hostname.toLowerCase();
            const allowed =
                host === 'cdn.zerolens.in' ||
                host.endsWith('.zerolens.in') ||
                host.endsWith('.r2.dev') ||
                host.endsWith('.supabase.co');
            if (!allowed) {
                return res.status(403).json({ error: 'Download host not allowed.' });
            }

            const upstream = await fetch(parsed.toString());
            if (!upstream.ok) {
                return res.status(upstream.status).json({ error: 'Could not fetch rendered file.' });
            }

            const contentType = upstream.headers.get('content-type') || (safeFilename.endsWith('.png') ? 'image/png' : 'video/mp4');
            res.setHeader('Content-Type', contentType);
            res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
            res.setHeader('Cache-Control', 'private, max-age=3600');
            const arrayBuf = await upstream.arrayBuffer();
            return res.send(Buffer.from(arrayBuf));
        } catch (err) {
            console.error('[HybridTemplates] Download proxy error:', err);
            return res.status(500).json({ error: 'Download failed.' });
        }
    });

    // ── GET /api/hybrid-templates/jobs/:jobId ──────────────────────────────────
    // Supports optional `?wait=1&lastProgress=N` long-polling (up to 12s) so Cloud Run
    // `--cpu-throttling` keeps 100% full CPU allocated while a render is actively running,
    // while still scaling to ₹0 idle cost the moment the render finishes.
    router.get('/jobs/:jobId', async (req, res) => {
        const jobId = req.params.jobId;
        const shouldWait = req.query?.wait === '1' || req.query?.wait === 'true';
        const lastProgress = Number(req.query?.lastProgress ?? -1);
        let job = await hybridTemplateQueue.getJob(jobId);
        if (!job) {
            return res.status(404).json({ error: 'Render job not found or expired.' });
        }

        if (shouldWait && job.status !== 'completed' && job.status !== 'failed') {
            const deadline = Date.now() + 12000;
            let clientClosed = false;
            const onClose = () => { clientClosed = true; };
            req.on('close', onClose);
            try {
                while (!clientClosed && Date.now() < deadline) {
                    await new Promise((r) => setTimeout(r, 350));
                    job = await hybridTemplateQueue.getJob(jobId);
                    if (!job) break;
                    if (
                        job.status === 'completed' ||
                        job.status === 'failed' ||
                        (Number.isFinite(lastProgress) && lastProgress >= 0 && Number(job.progress) !== lastProgress)
                    ) {
                        break;
                    }
                }
            } finally {
                req.off('close', onClose);
            }
            if (clientClosed) return undefined;
            if (!job) {
                return res.status(404).json({ error: 'Render job not found or expired.' });
            }
        }

        return res.json({
            success: true,
            jobId: job.jobId,
            status: job.status,
            progress: job.progress,
            queuePosition: job.queuePosition,
            stageLabel: job.stageLabel,
            result: job.result,
            error: job.error,
        });
    });

    // ── POST /api/hybrid-templates/render ──────────────────────────────────────
    // Queued async render (Redis-backed when REDIS_URL is set, bounded concurrency fallback locally).
    // Safe for high-traffic free trials (100k followers).
    router.post('/render', uploadFields, async (req, res) => {
        let userId = null;
        let chargedCredits = 0;

        try {
            if (typeof requireAuth === 'function') {
                try {
                    const user = await requireAuth(req);
                    userId = user?.id || null;
                } catch (_) {
                    userId = null;
                }
            }

            const presetId = String(req.body?.presetId || req.body?.edit_preset || 'infinite_photo_zoom').trim();
            const preset = getPresetById(presetId) || HYBRID_EDIT_PRESETS.infinite_photo_zoom;
            const requestedAi = String(req.body?.aiEnhance || 'false').toLowerCase() === 'true';
            const grade = req.body?.grade ? String(req.body.grade).trim() : preset.default_grade;
            const durationPerSlide = Number(req.body?.durationPerSlide) || 1.8;
            const rawAspect = String(req.body?.aspectRatio || '9:16').trim();
            const aspectRatio = ['9:16', '16:9', '1:1', '4:3'].includes(rawAspect) ? rawAspect : '9:16';
            const outroEnabled = String(req.body?.outroEnabled ?? 'true').toLowerCase() !== 'false';
            const outroBrandText = req.body?.outroBrandText ? String(req.body.outroBrandText).trim() : '';
            const showTagline = String(req.body?.showTagline ?? 'true').toLowerCase() !== 'false';
            const fontStyle = ['editorial', 'script', 'cinema'].includes(String(req.body?.fontStyle || '').trim())
                ? String(req.body.fontStyle).trim()
                : 'editorial';
            const bpm = Math.max(60, Math.min(200, Number(req.body?.bpm) || 120));
            const beatsPerZoom = Math.max(1, Math.min(8, Number(req.body?.beatsPerZoom) || 4));
            const customAiPrompt = req.body?.aiPrompt ? String(req.body.aiPrompt).trim() : '';

            let texts = {};
            if (req.body?.texts) {
                try {
                    texts = typeof req.body.texts === 'string' ? JSON.parse(req.body.texts) : req.body.texts;
                } catch (_) {
                    texts = {};
                }
            }

            const uploadedFiles = Array.isArray(req.files?.files) ? req.files.files : [];
            const uploadedAudio = Array.isArray(req.files?.audio) && req.files.audio[0] ? req.files.audio[0] : null;

            if (uploadedFiles.length < preset.min_slots) {
                return res.status(400).json({
                    error: `"${preset.title}" requires at least ${preset.min_slots} ${preset.min_slots === 1 ? 'photo or video' : 'photos/videos'}.`,
                });
            }

            // Deduct credits only when template is marked Paid (creditCost > 0) or AI Enhance is requested
            const templateCreditCost = Math.max(0, Number(req.body?.creditCost) || 0);
            const aiCreditCost = requestedAi ? Number(preset.ai_credit_cost || 1.5) : 0;
            const totalCreditCost = templateCreditCost + aiCreditCost;
            if (totalCreditCost > 0) {
                if (!userId) {
                    return res.status(401).json({ error: 'Please sign in with Google to use this paid template.' });
                }
                if (typeof consumeCredits === 'function') {
                    await consumeCredits(userId, totalCreditCost, `template_render:${preset.id}`);
                    chargedCredits = totalCreditCost;
                }
            }

            // Write uploaded buffers to isolated temp directory owned by the queued job
            const tmpDir = path.join(os.tmpdir(), `zerolens-hybrid-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`);
            fs.mkdirSync(tmpDir, { recursive: true });

            const localFiles = uploadedFiles.map((file, idx) => {
                const ext = inferExtFromFile(file);
                const dest = path.join(tmpDir, `slot_${idx + 1}.${ext}`);
                fs.writeFileSync(dest, file.buffer);
                return {
                    path: dest,
                    mimeType: file.mimetype || '',
                    originalName: file.originalname || `slot_${idx + 1}.${ext}`,
                };
            });

            let localAudioPath = null;
            if (uploadedAudio?.buffer) {
                const audioExt = inferExtFromFile(uploadedAudio);
                localAudioPath = path.join(tmpDir, `song.${audioExt}`);
                fs.writeFileSync(localAudioPath, uploadedAudio.buffer);
            }

            const userKey = userId || req.ip || 'guest';

            // Enqueue the render job so concurrent free users never overload the server
            const job = hybridTemplateQueue.enqueue(
                {
                    userKey,
                    presetId: preset.id,
                    engineMode: requestedAi ? 'hybrid' : 'non_ai',
                },
                async (updateProgress) => {
                    try {
                        let aiApplied = false;
                        if (requestedAi && localFiles[0] && String(localFiles[0].mimeType).startsWith('image/')) {
                            updateProgress(8, 'Running optional AI studio enhancement...');
                            const apiKey = typeof resolveGoogleApiKey === 'function'
                                ? resolveGoogleApiKey()
                                : (process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || '');
                            const enhanced = await tryAiEnhanceImage({
                                filePath: localFiles[0].path,
                                mimeType: localFiles[0].mimeType,
                                prompt: customAiPrompt || preset.ai_enhance_prompt,
                                apiKey,
                            });
                            if (enhanced?.path) {
                                localFiles[0] = { ...localFiles[0], path: enhanced.path, mimeType: enhanced.mimeType };
                                aiApplied = true;
                            } else if (chargedCredits > 0 && typeof refundCredits === 'function' && userId) {
                                await refundCredits(userId, chargedCredits, `hybrid_template_ai_fallback:${preset.id}`).catch(() => {});
                                chargedCredits = 0;
                            }
                        }

                        // Route to the matching deterministic template renderer
                        let renderResult;
                        if (preset.id === 'infinite_memory_zoom') {
                            renderResult = await renderInfiniteMemoryZoom({
                                files: localFiles,
                                audioPath: localAudioPath,
                                aspectRatio,
                                texts,
                                showTagline,
                                fontStyle,
                                outroEnabled,
                                outroBrandText,
                                outputDir: tmpDir,
                                onProgress: updateProgress,
                            });
                        } else if (preset.id === 'memory_zoom_collage' || preset.id === 'infinite_photo_zoom') {
                            renderResult = await renderAeInfinitePhotoZoom({
                                files: localFiles,
                                audioPath: localAudioPath,
                                aspectRatio,
                                bpm,
                                beatsPerZoom: preset.id === 'memory_zoom_collage' ? 3 : beatsPerZoom,
                                grade,
                                texts,
                                outroEnabled: preset.id === 'memory_zoom_collage' ? outroEnabled : false,
                                outroBrandText,
                                outputDir: tmpDir,
                                onProgress: updateProgress,
                            });
                        } else {
                            updateProgress(35, 'Rendering edit template...');
                            renderResult = await renderHybridTemplate({
                                presetId: preset.id,
                                files: localFiles,
                                texts,
                                grade,
                                durationPerSlide,
                                outputDir: tmpDir,
                            });
                        }

                        updateProgress(96, 'Uploading your HD export...', 'encoding');
                        const fileBuffer = fs.readFileSync(renderResult.outputPath);
                        let publicUrl = null;

                        if (storageService && typeof storageService.uploadToR2 === 'function') {
                            try {
                                const mimeType = renderResult.mediaType === 'image' ? 'image/png' : 'video/mp4';
                                const key = `templates/renders/${renderResult.filename}`;
                                const uploaded = await storageService.uploadToR2(fileBuffer, key, mimeType);
                                publicUrl = typeof uploaded === 'string'
                                    ? uploaded.replace(/pub-05a4fe33e706492e8d437c36f9a8aa94\.r2\.dev/g, 'cdn.zerolens.in')
                                    : (uploaded?.url || uploaded?.publicUrl || null);
                            } catch (e) {
                                console.warn('[HybridTemplates] R2 upload fallback:', e?.message || e);
                            }
                        }

                        if (!publicUrl) {
                            try {
                                if (renderResult.mediaType === 'image' && typeof uploadImageToSupabase === 'function') {
                                    publicUrl = await uploadImageToSupabase(fileBuffer, userId || 'anon');
                                } else if (renderResult.mediaType === 'video' && typeof uploadVideoToSupabase === 'function') {
                                    publicUrl = await uploadVideoToSupabase(fileBuffer, userId || 'anon');
                                }
                            } catch (e) {
                                console.warn('[HybridTemplates] Supabase upload fallback:', e?.message || e);
                            }
                        }

                        if (!publicUrl) {
                            const publicDir = path.resolve(process.cwd(), 'public', 'generated-templates');
                            fs.mkdirSync(publicDir, { recursive: true });
                            const localTarget = path.join(publicDir, renderResult.filename);
                            fs.writeFileSync(localTarget, fileBuffer);
                            publicUrl = `/generated-templates/${renderResult.filename}`;
                        }

                        return {
                            outputUrl: publicUrl,
                            mediaType: renderResult.mediaType,
                            presetId: preset.id,
                            engineUsed: aiApplied ? 'hybrid_ai' : 'non_ai',
                            creditsUsed: chargedCredits,
                            durationSec: renderResult.durationSec,
                            renderTimeMs: renderResult.renderTimeMs,
                        };
                    } catch (err) {
                        if (chargedCredits > 0 && userId && typeof refundCredits === 'function') {
                            await refundCredits(userId, chargedCredits, 'hybrid_template_render_error').catch(() => {});
                        }
                        throw err;
                    } finally {
                        try {
                            if (fs.existsSync(tmpDir)) {
                                fs.rmSync(tmpDir, { recursive: true, force: true });
                            }
                        } catch (_) {}
                    }
                }
            );

            return res.status(202).json({
                success: true,
                async: true,
                jobId: job.jobId,
                status: job.status,
                queuePosition: job.queuePosition,
                stageLabel: job.stageLabel,
            });
        } catch (err) {
            console.error('[HybridTemplates] Enqueue error:', err);
            if (chargedCredits > 0 && userId && typeof refundCredits === 'function') {
                await refundCredits(userId, chargedCredits, 'hybrid_template_enqueue_error').catch(() => {});
            }
            return res.status(err?.status || 500).json({
                error: err?.message || 'Failed to queue editing template render.',
            });
        }
    });

    return router;
}
