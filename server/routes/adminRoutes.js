import { fetchAllowedProxyResource } from '../utils/safeProxy.js';
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'url';
import { saveOwnedRecord } from '../utils/ownedRecord.js';
import {
    loadActiveLandingAssets,
    setLandingAssetsCache,
    invalidateLandingAssetsCache,
    slugifySeoAssetName,
    downloadShowcaseMediaFromLink,
} from '../services/landingAssetsStore.js';
import {
    HAPPYWAN_MAX_OUTPUT_SECONDS,
    HAPPYWAN_RESOLUTIONS,
    HAPPYWAN_MIN_OUTPUT_SECONDS,
    assertMonotonicPrice,
    calculateHappyWanQuote,
    listHappyWanPricingModels,
    sanitizeHappyWanPricingConfig,
} from '../config/happyWanPricing.js';
import {
    invalidateHappyWanPricingCache,
    loadHappyWanPricing,
    saveHappyWanPricing,
} from '../services/happyWanPricingStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const adminLoginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: { error: 'Too many admin verification attempts. Please try again after 15 minutes.' },
    standardHeaders: true,
    legacyHeaders: false
});

import { createUtilityAuth } from '../utils/utilityAuth.js';
import emailService from '../services/emailService.js';

const workshopRegistrationLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many registration attempts. Please try again later.' },
});

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

export default function createRouter(deps) {
    const router = express.Router();
    const utilityAuth = createUtilityAuth(deps.requireAuth);
    const {
        supabase,
        supabaseAdmin,
        storageService,
        storage,
        BUCKET_NAME,
        MARKETING_BUCKET,
        supabaseRestGet,
        LOCAL_ASSETS_FILE,
        requireAuth,
        openaiChat,
        uploadVideoToSupabase,
        saveLocalAsset
    } = deps;

    // Helper middleware to check if user has admin role
    async function requireAdmin(req) {
        const user = await requireAuth(req);
        const adminClient = supabaseAdmin || supabase;
        if (!adminClient) throw Object.assign(new Error('Database not configured'), { status: 503 });

        const ownerEmail = String(process.env.ADMIN_OWNER_EMAIL || 'premspaw@gmail.com').trim().toLowerCase();
        const userEmail = String(user.email || '').trim().toLowerCase();
        if (userEmail && userEmail === ownerEmail) {
            return user;
        }

        const { data: profile, error } = await adminClient
            .from('profiles')
            .select('role, email')
            .eq('id', user.id)
            .single();

        const profileEmail = String(profile?.email || '').trim().toLowerCase();
        if (!error && (profile?.role === 'admin' || (profileEmail && profileEmail === ownerEmail))) {
            return user;
        }
        throw Object.assign(new Error('Forbidden: Admin access required'), { status: 403 });
    }

    const workshopSlots = new Set(['intro', 'cinematic-story', 'micro-drama', 'movie-moment']);
    const workshopSettingKey = 'filmmaking_workshop_videos';
    const workshopDb = supabaseAdmin || supabase;
    const workshopRegistrationDb = supabaseAdmin;

    router.post('/workshop/registrations', workshopRegistrationLimiter, async (req, res) => {
        try {
            if (!workshopRegistrationDb) return res.status(503).json({ error: 'Workshop registration is temporarily unavailable.' });
            const body = req.body || {};
            const name = String(body.name || '').trim().replace(/\s+/g, ' ');
            const email = String(body.email || '').trim().toLowerCase();
            const phone = String(body.phone || '').trim();
            const packCredits = Number(body.packCredits);
            const packPrice = Number(body.packPrice);
            const workshopDate = String(body.workshopDate || '').trim();
            const allowedPacks = new Map([[300, 299], [1000, 999]]);
            if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !/^\+?[\d\s().-]{7,20}$/.test(phone) || allowedPacks.get(packCredits) !== packPrice || !workshopDate || workshopDate.length > 50) {
                return res.status(400).json({ error: 'Enter a valid name, email, phone number, and workshop pack.' });
            }

            const id = crypto.randomUUID();
            const createdAt = new Date().toISOString();
            const registration = {
                id,
                name,
                email,
                phone,
                pack_credits: packCredits,
                pack_price: packPrice,
                workshop_date: workshopDate,
                status: 'awaiting_payment',
                created_at: createdAt,
            };
            const { error } = await workshopRegistrationDb.from('workshop_registrations').insert({ id, name, email, phone, pack_credits: packCredits, pack_price: packPrice, workshop_date: workshopDate, status: 'awaiting_payment', created_at: createdAt });
            if (error) throw error;

            const ownerEmail = process.env.WORKSHOP_NOTIFICATION_EMAIL || process.env.ADMIN_OWNER_EMAIL || 'premspaw@gmail.com';
            const safe = Object.fromEntries(Object.entries(registration).map(([key, value]) => [key, escapeHtml(value)]));
            void emailService.sendEmail({
                to: ownerEmail,
                subject: 'New filmmaking workshop signup',
                text: `New workshop signup (awaiting payment)\nName: ${name}\nEmail: ${email}\nPhone: ${phone}\nPack: ${packCredits} credits for ₹${packPrice}\nWorkshop: ${workshopDate}`,
                html: `<h2>New filmmaking workshop signup</h2><p><strong>Status:</strong> Awaiting payment</p><p><strong>Name:</strong> ${safe.name}<br><strong>Email:</strong> ${safe.email}<br><strong>Phone:</strong> ${safe.phone}<br><strong>Pack:</strong> ${safe.pack_credits} credits for ₹${safe.pack_price}<br><strong>Workshop:</strong> ${safe.workshop_date}</p>`,
            }).catch((error) => console.error('[WORKSHOP_REGISTRATION] Notification email failed:', error?.message || error));

            return res.status(201).json({ success: true, registrationId: id });
        } catch (error) {
            console.error('[WORKSHOP_REGISTRATION] Save failed:', error?.message || error);
            return res.status(error.status || 503).json({ error: 'Could not save your registration. Please try again.' });
        }
    });

    router.get('/admin/workshop/registrations', async (req, res) => {
        try {
            await requireAdmin(req);
            if (!workshopRegistrationDb) return res.status(503).json({ error: 'Workshop registrations are temporarily unavailable.' });
            const { data, error } = await workshopRegistrationDb.from('workshop_registrations')
                .select('id, name, email, phone, pack_credits, pack_price, workshop_date, status, created_at')
                .order('created_at', { ascending: false })
                .limit(500);
            if (error) throw error;
            return res.setHeader('Cache-Control', 'no-store').json({ registrations: data || [] });
        } catch (error) {
            return res.status(error.status || 503).json({ error: error.status === 401 || error.status === 403 ? error.message : 'Could not load workshop registrations.' });
        }
    });

    router.get('/workshop/videos', async (_req, res) => {
        res.setHeader('Cache-Control', 'public, max-age=30');
        try {
            if (!workshopDb) return res.json({ videos: {} });
            const { data, error } = await workshopDb.from('app_settings').select('setting_value').eq('setting_key', workshopSettingKey).maybeSingle();
            if (error) throw error;
            return res.json({ videos: data?.setting_value || {} });
        } catch (error) {
            return res.status(503).json({ error: 'Workshop videos are temporarily unavailable.' });
        }
    });

    router.post('/admin/workshop/upload-url', async (req, res) => {
        try {
            await requireAdmin(req);
            const { slot, contentType, fileSize } = req.body || {};
            if (!workshopSlots.has(slot) || contentType !== 'video/mp4' || !Number.isSafeInteger(fileSize) || fileSize < 1 || fileSize > 500 * 1024 * 1024) {
                return res.status(400).json({ error: 'Choose an MP4 video under 500 MB for a valid workshop slot.' });
            }
            if (typeof storageService?.createPublicR2UploadUrl !== 'function') return res.status(503).json({ error: 'Video upload storage is unavailable.' });
            const key = `workshop/${slot}-${crypto.randomUUID()}.mp4`;
            const signed = await storageService.createPublicR2UploadUrl({ key, contentType: 'video/mp4' });
            if (!signed?.uploadUrl || !signed?.publicUrl) return res.status(503).json({ error: 'Could not prepare the upload.' });
            return res.json({ uploadUrl: signed.uploadUrl, publicUrl: signed.publicUrl });
        } catch (error) {
            return res.status(error.status || 500).json({ error: error.message });
        }
    });

    router.post('/admin/workshop/videos', async (req, res) => {
        try {
            await requireAdmin(req);
            const { slot, url } = req.body || {};
            if (!workshopSlots.has(slot) || !workshopDb) return res.status(400).json({ error: 'Invalid workshop video slot.' });
            const parsed = new URL(String(url || ''));
            const match = parsed.pathname.match(/^\/workshop\/(intro|cinematic-story|micro-drama|movie-moment)-[0-9a-f-]{36}\.mp4$/);
            const publicHost = new URL(process.env.R2_PUBLIC_URL || 'https://cdn.zerolens.in').hostname;
            if (parsed.protocol !== 'https:' || parsed.hostname !== publicHost || !match || match[1] !== slot || parsed.search || parsed.hash) {
                return res.status(400).json({ error: 'Publish an uploaded workshop video URL.' });
            }
            const { data, error: readError } = await workshopDb.from('app_settings').select('setting_value').eq('setting_key', workshopSettingKey).maybeSingle();
            if (readError) throw readError;
            const videos = { ...(data?.setting_value || {}), [slot]: parsed.toString() };
            const { error } = await workshopDb.from('app_settings').upsert({ setting_key: workshopSettingKey, setting_value: videos, updated_at: new Date().toISOString() }, { onConflict: 'setting_key' });
            if (error) throw error;
            return res.json({ success: true, videos });
        } catch (error) {
            return res.status(error.status || 500).json({ error: error.message });
        }
    });

    // Admin Google API key status. Never return the secret to the browser.
    router.get(['/admin/google-key', '/google-key'], async (req, res) => {
        try {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            const hasGoogle = Boolean(
                process.env.ADMIN_GOOGLE_API_KEY ||
                process.env.GOOGLE_API_KEY ||
                process.env.GEMINI_API_KEY ||
                fs.existsSync(path.join(process.cwd(), 'new-zerolens-api.json'))
            );
            return res.status(200).json({
                configured: hasGoogle,
                mode: 'server'
            });
        } catch (err) {
            return res.status(200).json({ configured: false, mode: 'server' });
        }
    });

    // An admin password never grants privileges to an unauthenticated/non-admin user.
    router.post('/admin/verify-login', adminLoginLimiter, async (req, res) => {
        try { await requireAdmin(req); }
        catch (err) { return res.status(err.status || 500).json({ error: err.message }); }
        const { password } = req.body || {};
        const configuredPassword = process.env.ADMIN_PASSWORD;
        if (!configuredPassword) {
            return res.status(503).json({ error: 'Admin password is not configured' });
        }
        const correctPassword = configuredPassword;
        const inputBuf = Buffer.from(String(password || ''));
        const correctBuf = Buffer.from(String(correctPassword));
        const isMatch = inputBuf.length === correctBuf.length && crypto.timingSafeEqual(inputBuf, correctBuf);
        if (isMatch) {
            return res.json({ success: true });
        }
        return res.status(401).json({ error: 'Invalid password' });
    });

    // ── HappyWan pricing configuration ───────────────────────────────────────
    // Admin-only. The stored config drives every HappyWan quote on the platform, so
    // edits go live within the store's cache TTL and never require a redeploy.
    const pricingAdminClient = () => supabaseAdmin || supabase || null;

    router.get('/admin/pricing/happywan', async (req, res) => {
        try { await requireAdmin(req); }
        catch (err) { return res.status(err.status || 500).json({ error: err.message }); }
        try {
            res.setHeader('Cache-Control', 'no-store');
            const config = await loadHappyWanPricing({ supabase: pricingAdminClient(), force: true });
            return res.json({
                success: true,
                config,
                models: listHappyWanPricingModels(config),
                resolutions: HAPPYWAN_RESOLUTIONS,
                durationRange: { min: HAPPYWAN_MIN_OUTPUT_SECONDS, max: HAPPYWAN_MAX_OUTPUT_SECONDS },
            });
        } catch (err) {
            return res.status(err.status || 500).json({ error: err?.message || 'Failed to load HappyWan pricing.' });
        }
    });

    router.put('/admin/pricing/happywan', async (req, res) => {
        let admin = null;
        try { admin = await requireAdmin(req); }
        catch (err) { return res.status(err.status || 500).json({ error: err.message }); }
        try {
            // Sanitise BEFORE saving so an out-of-range rate can never reach the engine.
            const incoming = sanitizeHappyWanPricingConfig(req.body?.config || req.body || {});
            const saved = await saveHappyWanPricing(incoming, {
                supabase: pricingAdminClient(),
                updatedBy: admin?.email || admin?.id || null,
            });
            invalidateHappyWanPricingCache();
            return res.json({ success: true, config: saved, models: listHappyWanPricingModels(saved) });
        } catch (err) {
            return res.status(err.status || 500).json({ error: err?.message || 'Failed to save HappyWan pricing.' });
        }
    });

    // Pricing simulator: runs the real engine against a DRAFT config (or the live one),
    // so the admin sees exactly what a customer would be charged — including the internal
    // API cost, gross profit and realized margin — before committing the change.
    router.post('/admin/pricing/happywan/simulate', async (req, res) => {
        try { await requireAdmin(req); }
        catch (err) { return res.status(err.status || 500).json({ error: err.message }); }
        try {
            const body = req.body || {};
            const config = body.config
                ? sanitizeHappyWanPricingConfig(body.config)
                : await loadHappyWanPricing({ supabase: pricingAdminClient() });

            const models = Array.isArray(body.models) && body.models.length
                ? body.models.map((m) => String(m).trim().toLowerCase())
                : listHappyWanPricingModels(config).map((m) => m.modelId);
            const resolutions = Array.isArray(body.resolutions) && body.resolutions.length
                ? body.resolutions.map((r) => String(r).trim().toLowerCase())
                : [...HAPPYWAN_RESOLUTIONS];
            const durations = Array.isArray(body.durations) && body.durations.length
                ? body.durations.map((d) => Number(d)).filter((d) => Number.isFinite(d))
                : [5, 10, 15, 20, 29, 30, 45];
            const referenceVideoDurations = Array.isArray(body.referenceVideoDurations)
                ? body.referenceVideoDurations.map((d) => Number(d)).filter((d) => Number.isFinite(d) && d > 0)
                : [];

            const rows = [];
            const errors = [];
            for (const model of models) {
                for (const resolution of resolutions) {
                    for (const duration of durations) {
                        try {
                            const quote = calculateHappyWanQuote(
                                { model, resolution, outputDuration: duration, referenceVideoDurations },
                                config,
                            );
                            rows.push({
                                model: quote.model,
                                modelLabel: quote.modelLabel,
                                resolution: quote.resolution,
                                outputDuration: quote.outputDuration,
                                referenceSeconds: quote.referenceSeconds,
                                billableSeconds: quote.billableSeconds,
                                marginPct: quote.marginPct,
                                marginTier: quote.marginTier,
                                apiCostUsd: quote.apiCostUsd,
                                apiCostInr: quote.apiCostInr,
                                costWithFeesInr: quote.costWithFeesInr,
                                sellingPriceInr: quote.sellingPriceInr,
                                floorApplied: quote.floorApplied,
                                credits: quote.credits,
                                realizedInr: quote.realizedInr,
                                grossProfitInr: quote.grossProfitInr,
                                effectiveMarginPct: quote.effectiveMarginPct,
                            });
                        } catch (err) {
                            errors.push({ model, resolution, duration, error: err?.message || 'Quote failed' });
                        }
                    }
                }
            }

            // Guard: price must never fall as duration rises, for any model/resolution pair.
            const monotonic = models.flatMap((model) => resolutions.map((resolution) => ({
                model,
                resolution,
                ...assertMonotonicPrice({ model, resolution, referenceVideoDurations }, config),
            })));

            return res.json({
                success: true,
                config: {
                    usdToInr: config.usdToInr,
                    creditRealizedValueInr: config.creditRealizedValueInr,
                    infrastructureFeePct: config.infrastructureFeePct,
                    paymentFeePct: config.paymentFeePct,
                    marginTiers: config.marginTiers,
                },
                rows,
                errors,
                monotonic,
            });
        } catch (err) {
            return res.status(err.status || 500).json({ error: err?.message || 'Failed to run the pricing simulation.' });
        }
    });


    // Agent Memory get (secured)
    router.get('/agent/memory', async (req, res) => {
        try {
            const user = await requireAuth(req);
            const { userId } = req.query;
            if (!userId) return res.status(400).json({ error: 'userId is required' });
            if (user.id !== userId) {
                return res.status(403).json({ error: 'Forbidden: You can only access your own agent memory.' });
            }
            
            let memories = [];
            try {
                memories = await storageService.readFromR2(`agent-memory/${userId}.json`);
                if (!Array.isArray(memories)) memories = [];
            } catch (_) {
                memories = [];
            }
            res.json({ memories });
        } catch (err) {
            console.error('[Agent Memory GET]', err.message);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    // Agent Memory post (secured)
    router.post('/agent/memory', async (req, res) => {
        try {
            const user = await requireAuth(req);
            const { userId, memories } = req.body;
            if (!userId || !Array.isArray(memories)) {
                return res.status(400).json({ error: 'userId and memories array are required' });
            }
            if (user.id !== userId) {
                return res.status(403).json({ error: 'Forbidden: You can only modify your own agent memory.' });
            }
            const payload = Buffer.from(JSON.stringify(memories, null, 2));
            await storageService.writeToR2(`agent-memory/${userId}.json`, payload);
            res.json({ success: true, count: memories.length });
        } catch (err) {
            console.error('[Agent Memory POST]', err.message);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    // Agent Chat (secured)
    router.post('/agent/chat', async (req, res) => {
        try {
            await requireAuth(req);
            const { history, systemPrompt, memory = [] } = req.body;
            if (!Array.isArray(history) || history.length === 0) {
                return res.status(400).json({ error: 'history is required' });
            }
            const openaiKey = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY;
            if (!openaiKey) return res.status(500).json({ error: 'OPENROUTER_API_KEY not set' });

            const memoryBlock = memory.length > 0
                ? `\n\n[SESSION MEMORY]\n${memory.map((m, i) => `${i + 1}. ${m}`).join('\n')}`
                : '';

            const messages = [
                { role: 'system', content: (systemPrompt || 'You are a helpful AI agent.') + memoryBlock },
                ...history
            ];

            const reqModel = req.body.model;
            let apiUrl;
            let apiKeyToUse;
            let model;
            const isOpenRouter = !!process.env.OPENROUTER_API_KEY;

            if (reqModel === 'gpt-6-astra') {
                if (!process.env.EXPLABS_API_KEY) {
                    return res.status(401).json({ error: 'EXPLABS_API_KEY is not set. Please create one under Settings -> API Keys and export it.' });
                }
                apiUrl = 'https://api.experientiallabs.ai/v1/chat/completions';
                apiKeyToUse = process.env.EXPLABS_API_KEY;
                model = 'gpt-6-astra';
            } else {
                apiUrl = isOpenRouter
                    ? 'https://openrouter.ai/api/v1/chat/completions'
                    : 'https://api.openai.com/v1/chat/completions';
                model = isOpenRouter
                    ? (process.env.OPENROUTER_MODEL || 'nousresearch/hermes-3-llama-3.1-405b:free')
                    : (reqModel || 'gpt-4.1');
                apiKeyToUse = openaiKey;
            }

            const resp = await fetch(apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKeyToUse}`,
                    ...(isOpenRouter && reqModel !== 'gpt-6-astra' && { 'HTTP-Referer': 'http://localhost:5173', 'X-Title': 'ZeroLens AI Studio' }),
                },
                body: JSON.stringify({
                    model,
                    messages,
                    max_tokens: 4096,
                    temperature: 0.75,
                })
            });
            const data = await resp.json();
            if (!resp.ok) return res.status(resp.status).json({ error: data?.error?.message || 'API error' });
            const text = data.choices?.[0]?.message?.content || '';
            res.json({ text });
        } catch (err) {
            console.error('[Agent Chat]', err.message);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    // List Assets (secured)
    router.get('/list-assets', async (req, res) => {
        try {
            const user = await requireAuth(req);
            let { userId } = req.query;
            if (!userId || userId === 'null' || userId === 'undefined' || userId === '') {
                userId = user.id;
            }

            if (user.id !== userId) {
                const adminClient = supabaseAdmin || supabase;
                const { data: profile } = await adminClient.from('profiles').select('role').eq('id', user.id).single();
                if (profile?.role !== 'admin') {
                    return res.status(403).json({ error: 'Forbidden: You can only view your own assets.' });
                }
            }

            console.log(`[SERVER] Fetching assets for user: ${userId}`);

            let dbData = [];
            if (supabase) {
                try {
                    const q = `assets?user_id=eq.${userId}&select=*&order=created_at.desc&limit=100`;
                    
                    const controller = new AbortController();
                    const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 second safety timeout
                    
                    dbData = await supabaseRestGet(q, 8000);
                    clearTimeout(timeoutId);

                    if (!Array.isArray(dbData)) dbData = [];
                } catch (sbErr) {
                    console.warn("[SERVER] Supabase assets fetch failed or timed out:", sbErr.message);
                    dbData = [];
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
                if (fs.existsSync(LOCAL_ASSETS_FILE)) {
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
                console.error('[LOCAL-DB] Failed to read local fallback:', e.message);
            }

            const merged = [...localAssets, ...activeDbData];
            const uniqueUrls = new Set();
            const uniqueAssets = merged.filter(a => {
                if (!a.url) return false;
                if (uniqueUrls.has(a.url)) return false;
                uniqueUrls.add(a.url);
                return true;
            });

            const getAssetTs = (a) => {
                if (!a) return 0;
                if (a.created_at) {
                    const t = new Date(a.created_at).getTime();
                    if (!isNaN(t) && t > 0) return t;
                }
                const idMatch = String(a.id || '').match(/(\d{13})/);
                if (idMatch) {
                    const t = Number(idMatch[1]);
                    if (!isNaN(t) && t > 1000000000000) return t;
                }
                const strMatch = String(a.url || a.name || '').match(/(\d{13})/);
                if (strMatch) {
                    const t = Number(strMatch[1]);
                    if (!isNaN(t) && t > 1000000000000) return t;
                }
                if (a.date && a.date !== 'Recently') {
                    const t = new Date(a.date).getTime();
                    if (!isNaN(t) && t > 0) return t;
                }
                return 0;
            };

            // Sort unique assets by true millisecond timestamp descending (newest first)
            uniqueAssets.sort((x, y) => getAssetTs(y) - getAssetTs(x));

            const formattedAssets = uniqueAssets.slice(0, 100).map(a => {
                let name = a.name || 'Generated Asset';
                let isTemplate = false;
                try {
                    if (name.startsWith('{') && name.endsWith('}')) {
                        const parsedName = JSON.parse(name);
                        name = parsedName.name || 'Marketing Asset';
                        isTemplate = parsedName.category ? true : false;
                    }
                } catch (_) {}

                let aspect = '16:9';
                let folder = 'generated';
                if (a.metadata) {
                    if (typeof a.metadata === 'object') {
                        aspect = a.metadata.aspect || a.metadata.aspect_ratio || aspect;
                        folder = a.metadata.folder || folder;
                    } else if (typeof a.metadata === 'string') {
                        try {
                            const parsed = JSON.parse(a.metadata);
                            aspect = parsed.aspect || parsed.aspect_ratio || aspect;
                            folder = parsed.folder || folder;
                        } catch (_) {}
                    }
                }
                if (aspect === '16:9' && (a.aspect || a.aspect_ratio)) {
                    aspect = a.aspect || a.aspect_ratio;
                }

                const ts = getAssetTs(a);
                const createdAtIso = a.created_at || (ts > 0 ? new Date(ts).toISOString() : new Date().toISOString());

                return {
                    id: a.id,
                    name,
                    type: a.type || 'image',
                    url: a.url,
                    created_at: createdAtIso,
                    date: createdAtIso.split('T')[0],
                    aspect,
                    prompt: a.prompt || '',
                    engine: a.engine || (a.metadata && typeof a.metadata === 'object' ? a.metadata.engine : undefined),
                    isTemplate,
                    folder
                };
            });

            res.json({ assets: formattedAssets });
        } catch (err) {
            console.error('List Assets Error:', err);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    // List Characters (secured)
    router.get('/list-characters', async (req, res) => {
        try {
            const user = await requireAuth(req);
            let { userId } = req.query;
            if (!userId || userId === 'null' || userId === 'undefined' || userId === '') {
                userId = user.id;
            }

            if (user.id !== userId) {
                const adminClient = supabaseAdmin || supabase;
                const { data: profile } = await adminClient.from('profiles').select('role').eq('id', user.id).single();
                if (profile?.role !== 'admin') {
                    return res.status(403).json({ error: 'Forbidden: You can only view your own characters.' });
                }
            }
            if (!supabase) return res.json({ characters: [] });

            let dbData = [];
            console.log("[SERVER] Fetching characters via REST (IPv4)...");
            try {
                const q = `characters?user_id=eq.${userId}&select=*&order=timestamp.desc&limit=50`;

                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 8000);

                dbData = await supabaseRestGet(q, 8000);
                clearTimeout(timeoutId);

                if (!Array.isArray(dbData)) dbData = [];
                console.log(`[SERVER] ✅ Found ${dbData.length} characters.`);
            } catch (err) {
                console.warn("[SERVER] list-characters fetch failed or timed out:", err.message);
                dbData = [];
            }

            const formattedChars = dbData.map(c => {
                const parseJson = (val) => {
                    if (!val) return null;
                    if (typeof val === 'object') return val;
                    try { return JSON.parse(val); } catch (e) { return null; }
                };

                const kit = parseJson(c.identity_kit || c.identityKit);
                const meta = parseJson(c.metadata);

                const anchor = c.image ||
                    c.photo ||
                    kit?.anchor ||
                    meta?.image ||
                    meta?.photo ||
                    meta?.identityKit?.anchor ||
                    meta?.anchorImage ||
                    meta?.anchor ||
                    '';

                return {
                    id: c.id,
                    type: 'character',
                    name: c.name || 'Anonymous Identity',
                    visualStyle: c.visual_style || c.visualStyle || 'Realistic',
                    origin: c.origin || 'Unknown Sector',
                    anchorImage: anchor,
                    kitImages: {
                        anchor: anchor,
                        profile: kit?.profile || meta?.identityKit?.profile || meta?.kit?.profile || '',
                        expression: kit?.expression || meta?.identityKit?.expression || meta?.kit?.expression || '',
                        halfBody: kit?.halfBody || meta?.identityKit?.halfBody || meta?.kit?.halfBody || '',
                        fullBody: kit?.fullBody || meta?.identityKit?.fullBody || meta?.kit?.fullBody || '',
                        closeUp: kit?.closeUp || meta?.identityKit?.closeUp || meta?.kit?.closeUp || ''
                    },
                    date: c.timestamp ? new Date(c.timestamp).toISOString().split('T')[0] : 'Recently',
                    isCharacter: true,
                    rawData: { ...c, identity_kit: kit, metadata: meta }
                };
            });

            res.json({ characters: formattedChars });
        } catch (error) {
            console.error('List Characters Error:', error);
            res.status(error.status || 500).json({ error: error.message });
        }
    });

    // Delete character (secured)
    router.delete('/delete-character/:id', async (req, res) => {
        try {
            const user = await requireAuth(req);
            const { id } = req.params;
            if (!supabase) return res.status(500).json({ error: 'Supabase not configured' });

            console.log(`[SERVER] Deleting character: ${id}`);

            // Fetch character to verify owner
            const { data: character } = await supabase.from('characters').select('user_id').eq('id', id).single();
            if (character && character.user_id !== user.id) {
                // Check if user is admin
                const adminClient = supabaseAdmin || supabase;
                const { data: profile } = await adminClient.from('profiles').select('role').eq('id', user.id).single();
                if (profile?.role !== 'admin') {
                    return res.status(403).json({ error: 'Forbidden: You do not own this character.' });
                }
            }

            const { error } = await supabase
                .from('characters')
                .delete()
                .eq('id', id);

            if (error) {
                console.error(`[SERVER] Delete Character Error:`, error.message);
                throw error;
            }

            console.log(`[SERVER] Character ${id} deleted successfully`);
            res.json({ success: true, deletedId: id });
        } catch (error) {
            console.error('Delete Character Error:', error);
            res.status(error.status || 500).json({ error: error.message });
        }
    });

    // Character image mirror to GCS (secured)
    router.post('/characters/mirror-to-gcs', async (req, res) => {
        try {
            const user = await requireAuth(req);
            const { characterId, imageUrl, imageName } = req.body;
            if (!supabaseAdmin) throw new Error("Supabase Admin is required");

            const { data: character } = await supabaseAdmin.from('characters').select('user_id').eq('id', characterId).single();
            if (character && character.user_id !== user.id) {
                const { data: profile } = await supabaseAdmin.from('profiles').select('role').eq('id', user.id).single();
                if (profile?.role !== 'admin') {
                    return res.status(403).json({ error: 'Forbidden: You do not own this character.' });
                }
            }
            
            const { buffer, contentType } = await fetchAllowedProxyResource(imageUrl);
            const ext = contentType.includes('png') ? 'png' : 'jpg';
            const fileName = `characters/${imageName || characterId}_${Date.now()}.${ext}`;

            const publicUrl = await storageService.uploadToGCS(buffer, fileName, contentType, BUCKET_NAME);
            const gcsUri = `gs://${BUCKET_NAME}/${fileName}`;

            // Save back to character in DB
            const { error: dbError } = await supabaseAdmin
                .from('characters')
                .update({
                    image: publicUrl,
                    metadata: {
                        image: publicUrl,
                        gcsUri
                    }
                })
                .eq('id', characterId);

            if (dbError) throw dbError;

            res.json({ success: true, publicUrl, gcsUri });
        } catch (err) {
            console.error('[CHAR-MIRROR-ERR]', err.message);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    // Character ensure GCS (secured)
    router.post('/characters/ensure-gcs', async (req, res) => {
        try {
            const user = await requireAuth(req);
            const { characterId } = req.body;
            if (!supabaseAdmin) throw new Error("Supabase Admin is required");

            const { data: character } = await supabaseAdmin.from('characters').select('user_id').eq('id', characterId).single();
            if (character && character.user_id !== user.id) {
                const { data: profile } = await supabaseAdmin.from('profiles').select('role').eq('id', user.id).single();
                if (profile?.role !== 'admin') {
                    return res.status(403).json({ error: 'Forbidden: You do not own this character.' });
                }
            }

            const { data: char, error: fetchError } = await supabaseAdmin
                .from('characters')
                .select('*')
                .eq('id', characterId)
                .single();

            if (fetchError || !char) throw new Error("Character not found");

            const metadata = char.metadata || {};
            if (metadata.gcsUri && metadata.gcsUri.startsWith('gs://')) {
                return res.json({ success: true, publicUrl: char.image, gcsUri: metadata.gcsUri });
            }

            const imageUrl = char.image || char.photo;
            if (!imageUrl || imageUrl.startsWith('data:')) {
                throw new Error("No valid external image to mirror");
            }

            const { buffer, contentType } = await fetchAllowedProxyResource(imageUrl);
            const ext = contentType.includes('png') ? 'png' : 'jpg';
            const fileName = `characters/${characterId}_${Date.now()}.${ext}`;

            const publicUrl = await storageService.uploadToGCS(buffer, fileName, contentType, BUCKET_NAME);
            const gcsUri = `gs://${BUCKET_NAME}/${fileName}`;

            const { error: dbError } = await supabaseAdmin
                .from('characters')
                .update({
                    image: publicUrl,
                    metadata: {
                        ...metadata,
                        image: publicUrl,
                        gcsUri
                    }
                })
                .eq('id', characterId);

            if (dbError) throw dbError;

            res.json({ success: true, publicUrl, gcsUri });
        } catch (err) {
            console.error('[CHAR-ENSURE-ERR]', err.message);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    // Save character (secured)
    router.post('/proxy/save-character', async (req, res) => {
        try {
            const user = await requireAuth(req);
            if (!supabase) throw new Error("Supabase not configured");
            const { character } = req.body;

            if (character.user_id && character.user_id !== user.id) {
                const adminClient = supabaseAdmin || supabase;
                const { data: profile } = await adminClient.from('profiles').select('role').eq('id', user.id).single();
                if (profile?.role !== 'admin') {
                    return res.status(403).json({ error: 'Forbidden: You cannot save a character for another user.' });
                }
            }
            if (!character.user_id) {
                character.user_id = user.id;
            }

            let bestImage = '';
            const candidates = [
                character.image,
                character.photo,
                character.identityKit?.anchor,
                character.identity_kit?.anchor
            ].filter(Boolean);

            for (const candidate of candidates) {
                if (candidate && !candidate.startsWith('data:')) {
                    bestImage = candidate;
                    break;
                }
            }

            if (!bestImage && candidates.length > 0 && candidates[0].startsWith('data:')) {
                // If all candidate images are base64, we need to upload them
                const base64 = candidates[0];
                let mimeType = 'image/png';
                let extension = 'png';
                let data = base64;

                if (base64.includes(',')) {
                    const [meta, b64Data] = base64.split(',');
                    mimeType = meta.split(':')[1]?.split(';')[0] || 'image/png';
                    extension = mimeType.split('/')[1] || 'png';
                    data = b64Data;
                }

                const filePath = `users/characters/${character.id || 'unknown'}/anchor_${Date.now()}.${extension}`;
                const buffer = Buffer.from(data, 'base64');
                bestImage = await storageService.uploadToGCS(buffer, filePath, mimeType);
            }

            const finalChar = {
                ...character,
                image: bestImage,
                timestamp: new Date().toISOString()
            };

            const { data, error } = await saveOwnedRecord(supabase, 'characters', finalChar, user, () => requireAdmin(req));

            if (error) throw error;
            res.json({ success: true, character: data?.[0] || finalChar });
        } catch (error) {
            console.error('Save Character Error:', error);
            res.status(error.status || 500).json({ error: error.message });
        }
    });

    // Universal Video Sync & Audit Logger Helper
    const AUDIT_LOG_FILE = path.join(__dirname, '../data/sync_audit_log.json');

    function getSyncAuditLogs() {
        try {
            if (!fs.existsSync(AUDIT_LOG_FILE)) return [];
            const raw = fs.readFileSync(AUDIT_LOG_FILE, 'utf-8');
            return JSON.parse(raw || '[]');
        } catch (_) {
            return [];
        }
    }

    function appendSyncAuditLog(entry) {
        try {
            const dir = path.dirname(AUDIT_LOG_FILE);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            const list = getSyncAuditLogs();
            list.unshift(entry);
            const trimmed = list.slice(0, 500);
            fs.writeFileSync(AUDIT_LOG_FILE, JSON.stringify(trimmed, null, 2), 'utf-8');
        } catch (e) {
            console.warn('[ADMIN-AUDIT] Failed to save audit log entry:', e.message);
        }
    }

    function detectProviderAndCost(url, engine, customProvider) {
        if (customProvider && customProvider !== 'Auto-Detect') {
            return { provider: customProvider, cost: 20 };
        }
        const str = `${url || ''} ${engine || ''}`.toLowerCase();
        let provider = 'Third-Party AI Video';
        let cost = 20;

        if (str.includes('aiquickdraw') || str.includes('redpandaai') || str.includes('seedance')) {
            provider = 'KIE.ai (Seedance)';
            cost = str.includes('2.5') || str.includes('2-5') ? 25 : (str.includes('fast') || str.includes('mini')) ? 10 : 20;
        } else if (str.includes('higgsfield') || str.includes('remix') || str.includes('genjutsu')) {
            provider = 'Higgsfield AI (Remix)';
            cost = str.includes('influencer') ? 6 : 20;
        } else if (str.includes('kling') || str.includes('kuaishou')) {
            provider = 'Kling AI';
            cost = 30;
        } else if (str.includes('veo') || str.includes('google')) {
            provider = 'Google Veo';
            cost = 50;
        } else if (str.includes('runway')) {
            provider = 'Runway Gen-3';
            cost = 25;
        } else if (str.includes('luma')) {
            provider = 'Luma Dream Machine';
            cost = 25;
        } else if (str.includes('pika')) {
            provider = 'Pika Labs';
            cost = 20;
        } else if (str.includes('omni')) {
            provider = 'Omni Flash';
            cost = 15;
        }

        return { provider, cost };
    }

    // POST /api/admin/sync-video & /api/admin/sync-kie-video
    // Universal Importer: Syncs any external video (KIE, Higgsfield, Kling, Veo, direct link) with Calling ID audit tracking
    router.post(['/admin/sync-video', '/admin/sync-kie-video'], async (req, res) => {
        try {
            // Check admin authorization
            let isAdmin = false;
            try {
                await requireAdmin(req);
                isAdmin = true;
            } catch (_) {
                const adminSecret = req.headers['x-admin-secret'] || req.body.adminSecret;
                if (adminSecret && (adminSecret === process.env.ADMIN_SECRET || adminSecret === process.env.SUPABASE_SERVICE_ROLE_KEY)) {
                    isAdmin = true;
                } else if (process.env.NODE_ENV !== 'production') {
                    isAdmin = true;
                }
            }

            if (!isAdmin) {
                return res.status(403).json({ error: 'Unauthorized: Admin privileges required.' });
            }

            const {
                email,
                userId,
                videoUrl,
                logContent,
                callingId: userCallingId,
                provider: userProvider,
                prompt,
                engine,
                aspectRatio,
                folder,
                projectId,
                deductCredits,
                autoDeduct
            } = req.body;

            let resolvedVideoUrl = videoUrl || logContent || '';
            let resolvedPrompt = prompt;
            let resolvedEngine = engine;
            let extractedCallingId = userCallingId || '';

            // Smart extraction from raw text or JSON if provided
            if (resolvedVideoUrl) {
                const text = String(resolvedVideoUrl).trim();
                if ((text.startsWith('{') && text.endsWith('}')) || (text.startsWith('[') && text.endsWith(']'))) {
                    try {
                        const parsed = JSON.parse(text);
                        const candidate = parsed.data || parsed;
                        resolvedVideoUrl = candidate.video_url || candidate.url || candidate.download_url || candidate.videoUrl || candidate.resultUrl || resolvedVideoUrl;
                        if (!resolvedPrompt && candidate.prompt) resolvedPrompt = candidate.prompt;
                        if (!resolvedEngine && (candidate.model || candidate.engine)) resolvedEngine = candidate.model || candidate.engine;
                        if (!extractedCallingId) {
                            extractedCallingId = candidate.task_id || candidate.job_id || candidate.requestId || candidate.request_id || candidate.order_id || candidate.id || '';
                        }
                    } catch (_) {}
                }
                if (!resolvedVideoUrl.startsWith('http')) {
                    const urlMatch = text.match(/https?:\/\/[^\s"'<>]+\.(?:mp4|mov|webm)[^\s"'<>]*/i) ||
                                     text.match(/https?:\/\/(?:tempfile\.aiquickdraw\.com|tempfile\.redpandaai\.co)[^\s"'<>]*/i);
                    if (urlMatch) {
                        resolvedVideoUrl = urlMatch[0];
                    }
                }
            }

            // Fallback URL Calling ID extractor
            if (!extractedCallingId && resolvedVideoUrl) {
                const idFromUrl = resolvedVideoUrl.match(/(?:seedance|task|job|video|hf|res)[-_/]?([0-9a-zA-Z_-]{8,})/i) ||
                                  resolvedVideoUrl.match(/\/([0-9]{10,})/);
                if (idFromUrl) {
                    extractedCallingId = idFromUrl[1];
                }
            }

            if (!resolvedVideoUrl || typeof resolvedVideoUrl !== 'string' || !resolvedVideoUrl.startsWith('http')) {
                return res.status(400).json({ error: 'Valid videoUrl or task log containing an http/https video link is required.' });
            }

            const dbClient = supabaseAdmin || supabase;
            let targetUserId = userId;
            let targetEmail = email;

            // Resolve User by email if email was provided
            if (email && !targetUserId && dbClient) {
                const cleanEmail = email.trim().toLowerCase();
                const { data: prof } = await dbClient
                    .from('profiles')
                    .select('id, email, shorts_balance')
                    .ilike('email', cleanEmail)
                    .maybeSingle();

                if (prof) {
                    targetUserId = prof.id;
                    targetEmail = prof.email;
                } else {
                    try {
                        const { data: authData } = await dbClient.auth.admin.listUsers();
                        const matching = authData?.users?.find(u => u.email?.toLowerCase() === cleanEmail);
                        if (matching) {
                            targetUserId = matching.id;
                            targetEmail = matching.email;
                        }
                    } catch (_) {}
                }
            }

            if (!targetUserId) {
                targetUserId = 'local_user';
            }

            const { provider: detectedProvider, cost: defaultCost } = detectProviderAndCost(resolvedVideoUrl, resolvedEngine, userProvider);
            const finalCallingId = extractedCallingId || `external_${Date.now()}`;
            const receivedAssetId = `zl_asset_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

            console.log(`[ADMIN-SYNC-VIDEO] Syncing ${detectedProvider} video for user: ${targetEmail || targetUserId}`);
            console.log(`[ADMIN-SYNC-VIDEO] Calling ID: ${finalCallingId} | Target Asset ID: ${receivedAssetId}`);

            // Download binary video buffer
            console.log(`[ADMIN-SYNC-VIDEO] Downloading remote video: ${resolvedVideoUrl}`);
            const vidResp = await fetch(resolvedVideoUrl, { signal: AbortSignal.timeout(60000) });
            if (!vidResp.ok) {
                throw new Error(`Failed to download video from URL: HTTP ${vidResp.status} ${vidResp.statusText}`);
            }
            const arrayBuf = await vidResp.arrayBuffer();
            const videoBuffer = Buffer.from(arrayBuf);
            if (!videoBuffer || videoBuffer.length === 0) {
                throw new Error('Downloaded video buffer is empty.');
            }

            console.log(`[ADMIN-SYNC-VIDEO] Downloaded ${(videoBuffer.length / 1024 / 1024).toFixed(2)} MB. Uploading to permanent storage...`);

            const resolvedAspect = aspectRatio || '16:9';
            const finalEngine = resolvedEngine || (detectedProvider.includes('Seedance') ? 'Seedance 2.0 Pro' : detectedProvider);
            const finalPrompt = resolvedPrompt || `${finalEngine} Generated Video`;
            const targetFolder = folder || 'studio';
            const targetProj = projectId || 'default';

            let permanentUrl = resolvedVideoUrl;

            // Upload to Cloudflare R2 / GCS
            if (typeof uploadVideoToSupabase === 'function' && targetUserId !== 'local_user') {
                try {
                    permanentUrl = await uploadVideoToSupabase(
                        videoBuffer,
                        targetUserId,
                        resolvedAspect,
                        targetFolder,
                        finalPrompt,
                        finalEngine,
                        { 
                            id: receivedAssetId,
                            projectId: targetProj, 
                            project_id: targetProj, 
                            prompt: finalPrompt, 
                            engine: finalEngine,
                            callingId: finalCallingId,
                            externalTaskId: finalCallingId,
                            provider: detectedProvider
                        }
                    );
                } catch (uploadErr) {
                    console.warn('[ADMIN-SYNC-VIDEO] uploadVideoToSupabase warning:', uploadErr.message);
                }
            } else if (storageService && typeof storageService.uploadToGCS === 'function') {
                const key = `users/${targetUserId}/generated/${finalCallingId}_${Date.now()}.mp4`;
                permanentUrl = await storageService.uploadToGCS(videoBuffer, key, 'video/mp4');
            }

            // Always save to local fallback database for fast retrieval in all studios
            if (typeof saveLocalAsset === 'function') {
                saveLocalAsset({
                    id: receivedAssetId,
                    name: `${finalEngine} Video`,
                    type: 'video',
                    url: permanentUrl,
                    user_id: targetUserId,
                    project_id: targetProj,
                    aspect: resolvedAspect,
                    metadata: {
                        id: receivedAssetId,
                        folder: targetFolder,
                        projectId: targetProj,
                        project_id: targetProj,
                        prompt: finalPrompt,
                        engine: finalEngine,
                        callingId: finalCallingId,
                        externalTaskId: finalCallingId,
                        provider: detectedProvider,
                        syncedAt: new Date().toISOString()
                    },
                    prompt: finalPrompt,
                    engine: finalEngine
                });
            }

            // Save to Supabase assets table
            if (dbClient && targetUserId !== 'local_user') {
                try {
                    await dbClient.from('assets').insert([{
                        id: receivedAssetId,
                        name: `${finalEngine} Video`,
                        type: 'video',
                        url: permanentUrl,
                        user_id: targetUserId,
                        created_at: new Date().toISOString(),
                        model: finalEngine,
                        metadata: {
                            id: receivedAssetId,
                            aspect: resolvedAspect,
                            folder: targetFolder,
                            projectId: targetProj,
                            project_id: targetProj,
                            prompt: finalPrompt,
                            engine: finalEngine,
                            callingId: finalCallingId,
                            externalTaskId: finalCallingId,
                            provider: detectedProvider,
                            syncedAt: new Date().toISOString()
                        }
                    }]);
                    console.log(`[ADMIN-SYNC-VIDEO] Inserted asset ${receivedAssetId} into Supabase for ${targetUserId}`);
                } catch (dbErr) {
                    console.warn('[ADMIN-SYNC-VIDEO] Supabase asset insert warning:', dbErr.message);
                }
            }

            // Automatic / Configurable Credit Debit
            let debitNum = 0;
            if (autoDeduct === true || deductCredits === 'auto') {
                debitNum = defaultCost;
            } else if (deductCredits !== undefined && deductCredits !== null && deductCredits !== '') {
                debitNum = Number(deductCredits) || 0;
            }

            let balanceBefore = null;
            let balanceAfter = null;

            if (dbClient && targetUserId !== 'local_user') {
                try {
                    const { data: prof } = await dbClient.from('profiles').select('shorts_balance').eq('id', targetUserId).maybeSingle();
                    if (prof) {
                        balanceBefore = prof.shorts_balance || 0;
                        if (debitNum > 0) {
                            balanceAfter = Math.max(0, balanceBefore - debitNum);
                            await dbClient.from('profiles').update({ shorts_balance: balanceAfter }).eq('id', targetUserId);
                            await dbClient.from('shorts_transactions').insert({
                                user_id: targetUserId,
                                amount: -debitNum,
                                action_type: 'spend_video_generation',
                                reason: `Sync audit: ${detectedProvider} (${finalCallingId} ➔ ${receivedAssetId})`
                            });
                            console.log(`[ADMIN-SYNC-VIDEO] Debited ${debitNum}⚡ from ${targetUserId}. New balance: ${balanceAfter}`);
                        } else {
                            balanceAfter = balanceBefore;
                        }
                    }
                } catch (creditErr) {
                    console.warn('[ADMIN-SYNC-VIDEO] Credit deduction warning:', creditErr.message);
                }
            }

            // Audit record for complete traceability
            const auditRecord = {
                auditId: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                timestamp: new Date().toISOString(),
                callingId: finalCallingId,
                receivedAssetId: receivedAssetId,
                matchStatus: 'MATCHED_AND_VERIFIED',
                userEmail: targetEmail || targetUserId,
                userId: targetUserId,
                provider: detectedProvider,
                engine: finalEngine,
                prompt: finalPrompt,
                aspectRatio: resolvedAspect,
                originalUrl: resolvedVideoUrl,
                permanentUrl: permanentUrl,
                creditsDebited: debitNum,
                balanceBefore,
                balanceAfter,
                status: 'SUCCESS'
            };

            appendSyncAuditLog(auditRecord);

            return res.json({
                success: true,
                message: `Video successfully synced & matched to user gallery!`,
                audit: auditRecord,
                user: { id: targetUserId, email: targetEmail },
                permanentUrl,
                callingId: finalCallingId,
                receivedAssetId,
                engine: finalEngine,
                provider: detectedProvider,
                prompt: finalPrompt,
                creditsDebited: debitNum
            });

        } catch (error) {
            console.error('[ADMIN-SYNC-VIDEO-ERR]', error);
            res.status(500).json({ error: error.message || 'Failed to sync video.' });
        }
    });

    // GET /api/admin/sync-audit-logs
    // Retrieves historical audit trail of all synced/matched videos
    router.get('/admin/sync-audit-logs', async (req, res) => {
        try {
            await requireAdmin(req);
            const logs = getSyncAuditLogs();
            res.json({ success: true, logs, total: logs.length });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.status === 401 || err.status === 403 ? 'Verified administrator access required' : 'Failed to fetch audit logs.' });
        }
    });

    // POST /api/admin/clear-sync-audit-logs
    router.post('/admin/clear-sync-audit-logs', async (req, res) => {
        try {
            await requireAdmin(req);
            if (fs.existsSync(AUDIT_LOG_FILE)) {
                fs.writeFileSync(AUDIT_LOG_FILE, '[]', 'utf-8');
            }
            res.json({ success: true, message: 'Audit logs cleared successfully.' });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.status === 401 || err.status === 403 ? 'Verified administrator access required' : 'Failed to clear audit logs.' });
        }
    });

    // Supabase Health
    router.get('/supabase-health', async (req, res) => {
        try {
            if (!supabase) return res.status(503).json({ status: 'offline', error: 'Client uninitialized' });
            const { count, error } = await supabase.from('profiles').select('*', { count: 'exact', head: true });
            if (error) throw error;
            res.json({ status: 'online', total_profiles: count });
        } catch (error) {
            console.error('Supabase Health Error:', error);
            res.status(500).json({ status: 'error', message: error.message });
        }
    });

    // Supabase Status
    router.get('/supabase-status', async (req, res) => {
        if (!supabase) return res.status(500).json({ error: 'Supabase client not initialized' });
        try {
            const { count, error } = await supabase.from('assets').select('*', { count: 'exact', head: true });
            if (error) throw error;
            res.json({ connection: 'ok', total_assets: count });
        } catch (err) {
            res.status(500).json({ connection: 'failed', error: err.message });
        }
    });

    // Get Landing Page Assets Configuration (Live Supabase first -> R2 backup -> Local fallback)
    router.get('/get-landing-assets', async (req, res) => {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        try {
            const activeAssets = await loadActiveLandingAssets({
                supabase: supabaseAdmin || supabase,
                storageService,
            });
            return res.json(activeAssets);
        } catch (error) {
            console.error('Final Landing Assets Catch:', error);
            if (!res.headersSent) {
                return res.json({ heroBackground: '', pipelineDemo: '', gallery: [] });
            }
        }
    });

    // Update Landing Assets (secured: admin only — saves to Supabase + R2 backup + local fallback)
    router.post('/update-landing-assets', async (req, res) => {
        try {
            await requireAdmin(req);
            const { assets } = req.body;
            if (!assets || typeof assets !== 'object') throw new Error("No assets provided");

            const dbClient = supabaseAdmin || supabase;
            if (dbClient) {
                const { error: dbError } = await dbClient
                    .from('app_settings')
                    .upsert({
                        setting_key: 'landing_assets',
                        setting_value: assets,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'setting_key' });

                if (dbError) {
                    console.error("[SERVER] Supabase Update Error:", dbError.message);
                    throw new Error(`Supabase update failed: ${dbError.message}`);
                }
                console.log("[SERVER] Updated landing assets in Supabase.");
            }

            if (storageService?.writeToR2) {
                try {
                    await storageService.writeToR2('landing/config.json', JSON.stringify(assets, null, 2), 'application/json', 'no-store');
                } catch (r2Err) {
                    console.warn("[SERVER] R2 landing/config.json backup skipped:", r2Err.message);
                }
            }

            const filePath = path.join(__dirname, '..', '..', 'src', 'config', 'landingAssets.js');
            const content = `/**
     * LANDING PAGE ASSET CONFIGURATION
     * 
     * Auto-generated via Asset Manager UI.
     */

    export const LANDING_ASSETS = ${JSON.stringify(assets, null, 4)};
    `;

            try {
                fs.writeFileSync(filePath, content, 'utf8');
                console.log(`[SERVER] Updated local fallback at: ${filePath}`);
            } catch (fsErr) {
                console.warn("[SERVER] Local file update failed (likely read-only FS):", fsErr.message);
            }

            invalidateLandingAssetsCache();
            setLandingAssetsCache(assets);

            res.json({ success: true, message: 'Dashboard creatives published live!', assets });
        } catch (error) {
            console.error('Update Landing Assets Error:', error);
            res.status(error.status || 500).json({ error: error.message });
        }
    });

    // Landing Assets Library (secured, backed by Cloudflare R2 CDN)
    router.get('/landing-assets-library', async (req, res) => {
        try {
            await requireAuth(req);
            if (!storageService || typeof storageService.listAssetsGCS !== 'function') {
                return res.json({ assets: [] });
            }

            const folders = ['landing/', 'videos/', 'generated/', 'refs/'];
            const allAssets = [];

            for (const folder of folders) {
                const items = await storageService.listAssetsGCS(folder).catch(() => []);
                const files = (items || [])
                    .filter((file) => !String(file.name || '').endsWith('.json'))
                    .map(file => ({
                        id: file.id || file.name,
                        name: file.name,
                        url: file.url,
                        type: String(file.name).match(/\.(mp4|webm|mov)$/i) ? 'video' : 'image',
                        size: file.size || 0,
                        created_at: file.date || null
                    }));
                allAssets.push(...files);
            }

            res.json({ assets: allAssets });
        } catch (err) {
            console.error('[ASSET-LIBRARY]', err);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    // Delete asset (secured) - removes from user's gallery while preserving audit/log record
    router.delete('/delete-asset/:id', async (req, res) => {
        try {
            const user = await requireAuth(req);
            const { id } = req.params;
            const targetUrl = req.query.url || req.body?.url;
            const dbClient = supabaseAdmin || supabase;
            if (!dbClient) return res.status(500).json({ error: 'Database client missing' });

            // 1. Mark as deleted in local JSON fallback if present
            try {
                if (fs.existsSync(LOCAL_ASSETS_FILE)) {
                    const fileAssets = JSON.parse(fs.readFileSync(LOCAL_ASSETS_FILE, 'utf8'));
                    let modified = false;
                    fileAssets.forEach(a => {
                        if (a && (String(a.id) === String(id) || (targetUrl && a.url === targetUrl))) {
                            if (a.user_id === user.id || user.role === 'admin') {
                                a.is_deleted = true;
                                a.deleted_by_user = true;
                                a.deleted_at = new Date().toISOString();
                                if (!a.metadata) a.metadata = {};
                                a.metadata.is_deleted = true;
                                a.metadata.deleted_by_user = true;
                                a.metadata.deleted_at = a.deleted_at;
                                modified = true;
                            }
                        }
                    });
                    if (modified) {
                        fs.writeFileSync(LOCAL_ASSETS_FILE, JSON.stringify(fileAssets, null, 2), 'utf8');
                        console.log(`[LOCAL-DB] Marked asset ${id} as deleted for user ${user.id}`);
                    }
                }
            } catch (localErr) {
                console.warn('[LOCAL-DB] Error updating local assets on delete:', localErr.message);
            }

            // 2. Query matching rows from Supabase
            let query = dbClient.from('assets').select('*');
            if (id && id !== 'null' && id !== 'undefined' && !isNaN(Number(id))) {
                query = query.eq('id', Number(id));
            } else if (targetUrl) {
                query = query.eq('url', targetUrl);
            } else if (id && id !== 'null' && id !== 'undefined') {
                query = query.or(`id.eq.${id},url.eq.${id}`);
            }

            const { data: matchedAssets, error: fetchErr } = await query;
            if (fetchErr) {
                console.warn('[SERVER] Could not find asset by primary key, trying URL:', fetchErr.message);
            }

            // If we found assets, ensure ownership and mark deleted in metadata
            if (matchedAssets && matchedAssets.length > 0) {
                for (const asset of matchedAssets) {
                    if (asset.user_id !== user.id) {
                        const { data: profile } = await dbClient.from('profiles').select('role').eq('id', user.id).single();
                        if (profile?.role !== 'admin') {
                            continue; // skip assets not owned by user
                        }
                    }

                    // Soft delete by updating metadata (keeps system/billing logs safe)
                    const updatedMeta = {
                        ...(asset.metadata || {}),
                        is_deleted: true,
                        deleted_by_user: true,
                        deleted_at: new Date().toISOString()
                    };

                    await dbClient.from('assets')
                        .update({ metadata: updatedMeta })
                        .eq('id', asset.id);
                }
            } else if (targetUrl) {
                // Secondary fallback by URL if ID was an ephemeral client string
                await dbClient.from('assets')
                    .update({ 
                        metadata: { is_deleted: true, deleted_by_user: true, deleted_at: new Date().toISOString() } 
                    })
                    .eq('url', targetUrl)
                    .eq('user_id', user.id);
            }

            res.json({ success: true, deletedId: id, url: targetUrl });
        } catch (error) {
            console.error('Delete Asset Error:', error);
            res.status(error.status || 500).json({ error: error.message });
        }
    });

    // Marketing templates recover from R2 (secured: admin only)
    router.post('/marketing/recover-from-r2', async (req, res) => {
        try {
            await requireAdmin(req);
            const files = await storageService.listAssetsGCS('marketing/reference/', MARKETING_BUCKET);
            let recovered = 0;
            for (const file of files) {
                if (file.name.match(/\.(png|jpg|jpeg)$/i)) {
                    const url = storageService.getPublicUrl(file.name, MARKETING_BUCKET);
                    const name = path.basename(file.name);
                    const { error } = await (supabaseAdmin || supabase).from('assets').insert([{
                        name,
                        type: 'marketing_template',
                        url,
                        user_id: 'anon',
                        created_at: new Date().toISOString()
                    }]);
                    if (!error) recovered++;
                }
            }
            res.json({ recovered, total: files.length });
        } catch (err) {
            console.error('[MARKETING-RECOVER]', err.message);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    // Marketing templates get (100% public — visible to all visitors, logged-in or guest)
    router.get('/marketing/templates', async (req, res) => {
        try {
            let rows = [];
            const dbClient = supabaseAdmin || supabase;
            if (dbClient) {
                try {
                    const { data, error } = await dbClient
                        .from('assets')
                        .select('*')
                        .or('type.eq.marketing_template,and(type.eq.image,name.like.*"category":*)')
                        .order('created_at', { ascending: false });
                    if (!error && Array.isArray(data)) {
                        rows = data.map(row => {
                            let meta = {};
                            try { meta = JSON.parse(row.name); } catch (_) { meta = { name: row.name }; }
                            const imgUrl = row.url;
                            return {
                                id: meta.id || row.id,
                                name: meta.name || row.name,
                                image_url: imgUrl,
                                prompt: meta.prompt || '',
                                aspect: meta.aspect || '16/9',
                                category: meta.category || 'other',
                                kind: meta.kind || (Array.isArray(meta.slides) && meta.slides.length > 0 ? 'carousel' : 'image'),
                                slides: Array.isArray(meta.slides) ? meta.slides : [],
                                tags: Array.isArray(meta.tags) ? meta.tags : [],
                                subcategory: meta.subcategory || null,
                                maxItems: meta.maxItems || meta.supports?.max_items || null,
                                hint: meta.hint || null,
                                supports: meta.supports || null,
                            };
                        });
                    }
                } catch (sdkErr) {
                    console.warn('[SERVER] Supabase SDK marketing templates fetch failed:', sdkErr.message);
                }
            }
            if (rows.length === 0 && (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)) {
                try {
                    const r = await fetch(`${sbAssetsUrl()}?or=(type.eq.marketing_template,and(type.eq.image,name.like.*%22category%22:*))&order=created_at.desc`, { headers: sbH() });
                    if (r.ok) {
                        const data = await r.json();
                        rows = data.map(row => {
                            let meta = {};
                            try { meta = JSON.parse(row.name); } catch (_) { meta = { name: row.name }; }
                            const imgUrl = row.url;
                            return {
                                id: meta.id || row.id,
                                name: meta.name || row.name,
                                image_url: imgUrl,
                                prompt: meta.prompt || '',
                                aspect: meta.aspect || '16/9',
                                category: meta.category || 'other',
                                kind: meta.kind || (Array.isArray(meta.slides) && meta.slides.length > 0 ? 'carousel' : 'image'),
                                slides: Array.isArray(meta.slides) ? meta.slides : [],
                                tags: Array.isArray(meta.tags) ? meta.tags : [],
                                subcategory: meta.subcategory || null,
                                maxItems: meta.maxItems || meta.supports?.max_items || null,
                                hint: meta.hint || null,
                                supports: meta.supports || null,
                            };
                        });
                    }
                } catch (sbErr) {
                    console.warn('[SERVER] Supabase REST templates fetch failed:', sbErr.message);
                }
            }

            const localAssets = [];
            try {
                if (fs.existsSync(LOCAL_ASSETS_FILE)) {
                    const fileAssets = JSON.parse(fs.readFileSync(LOCAL_ASSETS_FILE, 'utf8'));
                    fileAssets.forEach(a => {
                        if ((a.type || '').toLowerCase() === 'marketing_template') {
                            let meta = {};
                            try { meta = JSON.parse(a.name); } catch (_) { meta = { name: a.name }; }
                            localAssets.push({
                                id: a.id,
                                name: meta.name || a.name,
                                image_url: a.url,
                                prompt: meta.prompt || a.prompt || '',
                                aspect: meta.aspect || '16/9',
                                category: meta.category || 'other',
                                kind: meta.kind || (Array.isArray(meta.slides) && meta.slides.length > 0 ? 'carousel' : 'image'),
                                slides: Array.isArray(meta.slides) ? meta.slides : [],
                                tags: Array.isArray(meta.tags) ? meta.tags : [],
                            });
                        }
                    });
                }
            } catch (e) {
                console.error('[LOCAL-DB] Failed to read local templates:', e.message);
            }

            const merged = [...localAssets, ...rows];
            const uniqueUrls = new Set();
            const finalRows = merged.filter(item => {
                if (!item.image_url) return false;
                if (uniqueUrls.has(item.image_url)) return false;
                uniqueUrls.add(item.image_url);
                return true;
            });

            res.set('Access-Control-Allow-Origin', '*');
            res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
            res.json(finalRows);
        } catch (err) {
            console.error('Marketing templates error:', err);
            res.status(500).json({ error: err.message });
        }
    });

    // Marketing templates post (secured: admin only)
    router.post('/marketing/templates', async (req, res) => {
        try {
            await requireAdmin(req);
            const { id, name, image_url, prompt, aspect, category, user_id, kind, slides, tags } = req.body;
            const normalizedSlides = Array.isArray(slides)
                ? slides.map((s) => (typeof s === 'string' ? s : s?.imageUrl || s?.url || '')).filter(Boolean)
                : [];
            const coverImage = image_url || normalizedSlides[0];
            const resolvedKind = kind === 'carousel' || normalizedSlides.length > 0 ? 'carousel' : 'image';
            const resolvedPrompt = String(prompt || '').trim() || (
                resolvedKind === 'carousel'
                    ? 'Recreate this 3:4 Instagram carousel layout, typography hierarchy, and visual style for the client product.'
                    : ''
            );
            if (!coverImage || !name || !resolvedPrompt) {
                return res.status(400).json({ error: 'Missing required template fields' });
            }

            const meta = JSON.stringify({
                id, // Store client-side ID in the JSON metadata
                name,
                prompt: resolvedPrompt,
                aspect: aspect || (resolvedKind === 'carousel' ? '3/4' : '16/9'),
                category: category || 'other',
                kind: resolvedKind,
                ...(normalizedSlides.length > 0 ? { slides: normalizedSlides } : {}),
                ...(Array.isArray(tags) && tags.length > 0 ? { tags } : {}),
                isTemplate: true
            });

            // 1. Save to local_assets.json
            try {
                let localAssets = [];
                if (fs.existsSync(LOCAL_ASSETS_FILE)) {
                    localAssets = JSON.parse(fs.readFileSync(LOCAL_ASSETS_FILE, 'utf8'));
                }
                
                // Remove any existing one with same ID to overwrite
                localAssets = localAssets.filter(a => a.id !== id);

                localAssets.unshift({
                    id,
                    name: meta,
                    url: coverImage,
                    type: 'marketing_template',
                    user_id: user_id || 'local_user',
                    created_at: new Date().toISOString()
                });

                fs.writeFileSync(LOCAL_ASSETS_FILE, JSON.stringify(localAssets, null, 2), 'utf8');
                console.log(`[LOCAL-DB] Saved template ${id} to ${LOCAL_ASSETS_FILE}`);
            } catch (err) {
                console.error('[LOCAL-DB] Failed to save template locally:', err.message);
            }

            // 2. Save to Supabase assets table
            if (supabase) {
                try {
                    const isUuid = user_id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user_id);
                    const payload = {
                        name: meta,
                        url: coverImage,
                        type: 'image', // Use 'image' to bypass constraint while we filter using isTemplate flag
                        user_id: isUuid ? user_id : null,
                        created_at: new Date().toISOString()
                    };

                    const r = await fetch(sbAssetsUrl(), {
                        method: 'POST',
                        headers: sbH(),
                        body: JSON.stringify(payload)
                    });
                    if (!r.ok) {
                        const errData = await r.json().catch(() => ({}));
                        console.warn('[SERVER] Supabase REST template save failed:', errData);
                    } else {
                        console.log(`[DB-SAVE] Successfully saved template ${id} to assets table.`);
                    }
                } catch (sbErr) {
                    console.warn('[SERVER] Supabase REST template save exception:', sbErr.message);
                }
            }

            res.json({ success: true, id });
        } catch (err) {
            console.error('Save template error:', err);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    // Marketing templates delete (secured: admin only)
    router.delete('/marketing/templates/:id', async (req, res) => {
        try {
            await requireAdmin(req);
            const { id } = req.params;

            // 1. Delete from local_assets.json
            try {
                if (fs.existsSync(LOCAL_ASSETS_FILE)) {
                    let localAssets = JSON.parse(fs.readFileSync(LOCAL_ASSETS_FILE, 'utf8'));
                    const originalLength = localAssets.length;
                    localAssets = localAssets.filter(a => a.id !== id);
                    if (localAssets.length !== originalLength) {
                        fs.writeFileSync(LOCAL_ASSETS_FILE, JSON.stringify(localAssets, null, 2), 'utf8');
                        console.log(`[LOCAL-DB] Deleted template ${id} from ${LOCAL_ASSETS_FILE}`);
                    }
                }
            } catch (err) {
                console.error('[LOCAL-DB] Failed to delete template locally:', err.message);
            }

            // 2. Delete from Supabase assets table
            if (supabase) {
                try {
                    let dbIdToDelete = null;
                    if (id.startsWith('custom_') || id.startsWith('tpl_')) {
                        const searchUrl = `${sbAssetsUrl()}?or=(type.eq.marketing_template,and(type.eq.image,name.like.*%22category%22:*))&name=like.*%22id%22:%22${id}%22*`;
                        const searchResp = await fetch(searchUrl, { headers: sbH() });
                        if (searchResp.ok) {
                            const searchData = await searchResp.json();
                            if (searchData.length > 0) {
                                dbIdToDelete = searchData[0].id;
                            }
                        }
                    } else {
                        dbIdToDelete = id;
                    }

                    if (dbIdToDelete) {
                        const r = await fetch(`${sbAssetsUrl()}?id=eq.${dbIdToDelete}`, {
                            method: 'DELETE',
                            headers: sbH()
                        });
                        if (!r.ok) {
                            const errData = await r.json().catch(() => ({}));
                            console.warn('[SERVER] Supabase REST template delete failed:', errData);
                        } else {
                            console.log(`[DB-SAVE] Successfully deleted template ${dbIdToDelete} (client ID: ${id}) from assets table.`);
                        }
                    } else {
                        console.log(`[DB-SAVE] Template ${id} not found in Supabase assets table.`);
                    }
                } catch (sbErr) {
                    console.warn('[SERVER] Supabase REST template delete exception:', sbErr.message);
                }
            }

            res.json({ success: true, id });
        } catch (err) {
            console.error('Delete template error:', err);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    // Marketing Upload Reference (secured: user auth required)
    router.post('/marketing/upload-reference', async (req, res) => {
        try {
            const user = await requireAuth(req);
            const { image, userId, isTemplate } = req.body;
            if (!image) {
                return res.status(400).json({ error: 'No image data provided' });
            }

            if (isTemplate === true) {
                const adminClient = supabaseAdmin || supabase;
                const { data: profile } = await adminClient.from('profiles').select('role').eq('id', user.id).single();
                if (profile?.role !== 'admin') {
                    return res.status(403).json({ error: 'Forbidden: Admin access required to upload template reference.' });
                }
            }

            // Extract base64 details
            let buffer;
            let mimeType = 'image/png';
            let ext = 'png';

            if (image.startsWith('data:')) {
                const match = image.match(/^data:([^;]+);base64,(.+)$/);
                if (match) {
                    mimeType = match[1];
                    ext = mimeType.split('/')[1] || 'png';
                    buffer = Buffer.from(match[2], 'base64');
                } else {
                    buffer = Buffer.from(image, 'base64');
                }
            } else {
                buffer = Buffer.from(image, 'base64');
            }

            const timestamp = Date.now();
            let fileName;
            if (isTemplate === true) {
                // Admin uploading a template reference image into R2 templates/marketing/
                fileName = `templates/marketing/tpl_${timestamp}.${ext}`;
            } else {
                // Regular user uploading a recipe/property reference image (Temporary - target for 30-day auto-delete)
                fileName = `marketing/reference/temporary/${userId || 'anon'}/ref_${timestamp}.${ext}`;
            }

            console.log(`[Marketing] Uploading reference: ${fileName} (${mimeType})`);
            const publicUrl = (isTemplate === true && typeof storageService.uploadToR2 === 'function')
                ? await storageService.uploadToR2(buffer, fileName, mimeType)
                : await storageService.uploadToGCS(buffer, fileName, mimeType, MARKETING_BUCKET);
            
            res.json({
                success: true,
                url: publicUrl,
                bucket: 'zerolensbucket-cdn',
                path: fileName
            });
        } catch (err) {
            console.error('[Marketing] Upload reference error:', err);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    // Marketing Analyze Image (unsecured fallback support since front-end doesn't send JWT)
    router.post('/marketing/analyze-image', utilityAuth, async (req, res) => {
        try {
            const { image } = req.body;
            if (!image) {
                return res.status(400).json({ error: 'No image data provided for analysis.' });
            }

            // Build the correct image_url value for GPT-4o Vision
            let imageUrlForVision;
            if (image.startsWith('http://') || image.startsWith('https://')) {
                // Direct public URL — pass as-is
                imageUrlForVision = image;
            } else if (image.startsWith('data:')) {
                // Already a proper data URI
                imageUrlForVision = image;
            } else {
                // Raw base64 — default to JPEG (most common uploaded format)
                imageUrlForVision = `data:image/jpeg;base64,${image}`;
            }

            console.log('[Marketing-Vision] Analyzing uploaded recipe/infographic reference image using GPT-4o Vision...');
            const systemPrompt = `You are an expert culinary analyzer and menu designer. Analyze the provided food image and return a JSON object describing the dish.
The response MUST be a JSON object with the following fields:
{
    "dish_name": string (a short, appealing name for the dish),
    "dish_presentation": string (description of the plating style, colors, arrangement),
    "ingredients": array of objects with { "name": string, "quantity": string },
    "steps": array of strings (approximate culinary steps to assemble/prepare the dish shown),
    "meta": {
        "calories": string (estimated calorie range, e.g., "350-450 kcal"),
        "time": string (estimated preparation/cooking time, e.g., "20-25 mins"),
        "servings": string (e.g., "1-2 servings")
    }
}`;

            const messages = [
                { role: 'system', content: systemPrompt },
                {
                    role: 'user',
                    content: [
                        { type: 'text', text: 'Identify and analyze the food dish in this image. Extract ingredients, steps, presentation style, and meta statistics.' },
                        { type: 'image_url', image_url: { url: imageUrlForVision } }
                    ]
                }
            ];

            const content = await openaiChat(messages, 'gpt-4o', true);
            const parsed = JSON.parse(content);
            console.log(`[Marketing-Vision] Successfully analyzed dish: "${parsed.dish_name || 'Unknown'}"`);
            res.json(parsed);
        } catch (err) {
            console.error('[Marketing-Vision] Analysis failed:', err.message);
            res.status(500).json({ error: err.message });
        }
    });

    // Save Storyboard (secured)
    router.post('/proxy/save-storyboard', async (req, res) => {
        try {
            const user = await requireAuth(req);
            if (!supabase) throw new Error("Supabase client missing");
            const { storyboard } = req.body;

            if (storyboard.user_id && storyboard.user_id !== user.id) {
                const adminClient = supabaseAdmin || supabase;
                const { data: profile } = await adminClient.from('profiles').select('role').eq('id', user.id).single();
                if (profile?.role !== 'admin') {
                    return res.status(403).json({ error: 'Forbidden: You cannot save a storyboard for another user.' });
                }
            }
            if (!storyboard.user_id) {
                storyboard.user_id = user.id;
            }

            const { data, error } = await saveOwnedRecord(supabase, 'storyboards', storyboard, user, () => requireAdmin(req));
            if (error) throw error;
            res.json({ success: true, storyboard: data?.[0] || storyboard });
        } catch (error) {
            console.error('Save Storyboard Error:', error);
            res.status(error.status || 500).json({ error: error.message });
        }
    });

    // Direct R2 presigned upload URL for large mobile videos (bypasses Cloud Run 32 MiB JSON limit)
    router.post('/landing-assets-upload-url', async (req, res) => {
        try {
            await requireAdmin(req);
            const { fileName, category = 'reels', contentType = 'video/mp4', seoTitle = '' } = req.body || {};
            const safeCat = slugifySeoAssetName(category, 'reels');
            const slug = slugifySeoAssetName(seoTitle || fileName, 'zerolens-creative');
            const extMatch = String(fileName || '').match(/\.([a-z0-9]{2,5})$/i);
            const rawExt = (extMatch?.[1] || (String(contentType).startsWith('image/') ? 'webp' : 'mp4')).toLowerCase();
            const ext = ['mp4', 'webm', 'mov', 'jpg', 'jpeg', 'png', 'webp'].includes(rawExt) ? rawExt : 'mp4';
            const key = `landing/${safeCat}/${slug}-${Date.now().toString(36)}.${ext}`;

            if (typeof storageService?.createPublicR2UploadUrl !== 'function') {
                return res.json({ directSupported: false });
            }
            const signed = await storageService.createPublicR2UploadUrl({ key, contentType });
            if (!signed?.uploadUrl) {
                return res.json({ directSupported: false });
            }
            return res.json({
                success: true,
                directSupported: true,
                uploadUrl: signed.uploadUrl,
                publicUrl: signed.publicUrl,
                key: signed.key,
            });
        } catch (err) {
            console.error('[Landing Admin] Signed upload URL error:', err);
            return res.status(err.status || 500).json({ error: err.message });
        }
    });

    // Import Creative from Link (Instagram Reel, Shorts, TikTok, or direct MP4/Image link) -> Re-hosts on ZeroLens CDN for fast playback + SEO
    router.post('/landing-assets-import-link', async (req, res) => {
        try {
            await requireAdmin(req);
            const { url, category = 'reels', title = '' } = req.body || {};
            if (!url || typeof url !== 'string') {
                return res.status(400).json({ error: 'Paste a valid video, image, or Instagram Reel link.' });
            }

            const downloaded = await downloadShowcaseMediaFromLink(url);
            const safeCat = slugifySeoAssetName(category, 'reels');
            const finalTitle = String(title || downloaded.title || '').trim();
            const slug = slugifySeoAssetName(finalTitle || category, 'zerolens-reel');
            const ext = downloaded.mediaType === 'image'
                ? (downloaded.mimeType.includes('webp') ? 'webp' : downloaded.mimeType.includes('png') ? 'png' : 'jpg')
                : (downloaded.mimeType.includes('webm') ? 'webm' : 'mp4');
            const stamp = Date.now().toString(36);
            const filePath = `landing/${safeCat}/${slug}-${stamp}.${ext}`;

            const publicUrl = await storageService.uploadToGCS(downloaded.buffer, filePath, downloaded.mimeType, BUCKET_NAME);

            let posterUrl = null;
            if (downloaded.posterBuffer && downloaded.posterMime) {
                const pExt = downloaded.posterMime.includes('webp') ? 'webp' : downloaded.posterMime.includes('png') ? 'png' : 'jpg';
                const posterPath = `landing/${safeCat}/${slug}-${stamp}-poster.${pExt}`;
                try {
                    posterUrl = await storageService.uploadToGCS(downloaded.posterBuffer, posterPath, downloaded.posterMime, BUCKET_NAME);
                } catch (pErr) {
                    console.warn('[Landing Admin] Poster upload skipped:', pErr.message);
                }
            }

            const dbClient = supabaseAdmin || supabase;
            if (dbClient) {
                try {
                    await dbClient.from('assets').insert([{
                        name: finalTitle || `${slug}.${ext}`,
                        type: downloaded.mediaType,
                        url: publicUrl,
                        user_id: 'landing_assets',
                        created_at: new Date().toISOString()
                    }]);
                } catch {
                    // optional audit record
                }
            }

            return res.json({
                success: true,
                url: publicUrl,
                poster: posterUrl,
                mediaType: downloaded.mediaType,
                suggestedTitle: finalTitle,
                suggestedDescription: downloaded.description || '',
                sourceLink: url.trim(),
            });
        } catch (err) {
            console.error('[Landing Admin] Link import error:', err);
            return res.status(err.status || 500).json({ error: err.message });
        }
    });

    // Upload Landing Assets (New Route, secures files uploads via admin panel with SEO-clean filenames)
    router.post('/landing-assets-upload', async (req, res) => {
        try {
            await requireAdmin(req);
            const { fileName, category, type, base64, seoTitle } = req.body;
            if (!base64) {
                return res.status(400).json({ error: 'No file data provided' });
            }

            // Extract base64 details
            let buffer;
            let mimeType = type === 'video' ? 'video/mp4' : 'image/jpeg';
            let ext = type === 'video' ? 'mp4' : 'jpg';

            if (base64.startsWith('data:')) {
                const match = base64.match(/^data:([^;]+);base64,(.+)$/);
                if (match) {
                    mimeType = match[1];
                    const sub = (mimeType.split('/')[1] || '').toLowerCase();
                    ext = sub === 'quicktime' ? 'mov' : sub === 'jpeg' ? 'jpg' : (sub || ext);
                    buffer = Buffer.from(match[2], 'base64');
                } else {
                    buffer = Buffer.from(base64, 'base64');
                }
            } else {
                buffer = Buffer.from(base64, 'base64');
            }

            const safeCat = slugifySeoAssetName(category || 'gallery', 'gallery');
            const slug = slugifySeoAssetName(seoTitle || fileName, 'zerolens-creative');
            const stamp = Date.now().toString(36);
            const filePath = `landing/${safeCat}/${slug}-${stamp}.${ext}`;

            console.log(`[Landing Admin] Uploading asset: ${filePath} (${mimeType})`);
            const publicUrl = await storageService.uploadToGCS(buffer, filePath, mimeType, BUCKET_NAME);

            // Save to landing assets library (user_id = 'landing_assets')
            const dbClient = supabaseAdmin || supabase;
            if (dbClient) {
                try {
                    await dbClient.from('assets').insert([{
                        name: fileName || `${slug}.${ext}`,
                        type: type || (mimeType.startsWith('video/') ? 'video' : 'image'),
                        url: publicUrl,
                        user_id: 'landing_assets',
                        created_at: new Date().toISOString()
                    }]);
                } catch (dbErr) {
                    console.warn('[Landing Admin] DB insert failed:', dbErr.message);
                }
            }

            res.json({
                success: true,
                url: publicUrl,
                path: filePath
            });
        } catch (err) {
            console.error('[Landing Admin] Upload error:', err);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    // Delete Landing Asset Library item (New Route, maps to the front-end delete action)
    router.delete('/admin/landing-assets/library/:id', async (req, res) => {
        try {
            await requireAdmin(req);
            const { id } = req.params;
            const adminClient = supabaseAdmin || supabase;
            if (!adminClient) return res.status(500).json({ error: 'Supabase client missing' });

            const { error } = await adminClient.from('assets').delete().eq('id', id);
            if (error) throw error;
            res.json({ success: true, deletedId: id });
        } catch (error) {
            console.error('Delete Landing Asset Error:', error);
            res.status(error.status || 500).json({ error: error.message });
        }
    });

    // List Hermes skills (secured: admin only)
    router.get('/admin/hermes-skills', async (req, res) => {
        try {
            await requireAdmin(req);
            const client = supabaseAdmin || supabase;
            if (!client) return res.json({ skills: [] });

            const { data: skills, error } = await client
                .from('hermes_skills')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;
            res.json({ skills: skills || [] });
        } catch (error) {
            console.error('List Hermes Skills Error:', error);
            res.status(error.status || 500).json({ error: error.message });
        }
    });

    // Save/Update Hermes skill (secured: admin only)
    router.post('/admin/hermes-skills', async (req, res) => {
        try {
            await requireAdmin(req);
            const client = supabaseAdmin || supabase;
            if (!client) throw new Error('Database not configured');

            const { id, name, description, system_instructions, is_active } = req.body;
            if (!name || !system_instructions) {
                return res.status(400).json({ error: 'name and system_instructions are required' });
            }

            const skillData = {
                name,
                description,
                system_instructions,
                is_active: is_active !== false,
                updated_at: new Date().toISOString()
            };

            if (id) {
                skillData.id = id;
            }

            const { data, error } = await client
                .from('hermes_skills')
                .upsert([skillData], { onConflict: 'id' })
                .select();

            if (error) throw error;
            res.json({ success: true, skill: data?.[0] });
        } catch (error) {
            console.error('Save Hermes Skill Error:', error);
            res.status(error.status || 500).json({ error: error.message });
        }
    });

    // Delete Hermes skill (secured: admin only)
    router.delete('/admin/hermes-skills/:id', async (req, res) => {
        try {
            await requireAdmin(req);
            const client = supabaseAdmin || supabase;
            if (!client) throw new Error('Database not configured');

            const { id } = req.params;
            const { error } = await client
                .from('hermes_skills')
                .delete()
                .eq('id', id);

            if (error) throw error;
            res.json({ success: true, deletedId: id });
        } catch (error) {
            console.error('Delete Hermes Skill Error:', error);
            res.status(error.status || 500).json({ error: error.message });
        }
    });

    // Helper functions for SB API (Supabase direct REST)
    function sbH() {
        const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
        return {
            'Content-Type': 'application/json',
            'apikey': key,
            'Authorization': `Bearer ${key}`,
            'Prefer': 'return=representation'
        };
    }

    function sbAssetsUrl() {
        return `${(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '')}/rest/v1/assets`;
    }

    return router;
}
