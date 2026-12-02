import express from 'express';
import rateLimit from 'express-rate-limit';
import { getMetaPixelId, isMetaCapiConfigured, sendMetaCapiEvent } from '../services/metaCapiService.js';

const ALLOWED_EVENTS = new Set([
    'PageView',
    'ViewContent',
    'InitiateCheckout',
    'CompleteRegistration',
    'Lead',
    'Purchase',
    'Subscribe',
    'StartTrial',
    'AddToCart',
    'Contact',
]);

function extractClientIp(req) {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) {
        return forwarded.split(',')[0].trim();
    }
    return req.ip || req.socket?.remoteAddress || undefined;
}

export function createMetaCapiRouter() {
    const router = express.Router();

    const capiLimiter = rateLimit({
        windowMs: 60 * 1000,
        max: 60,
        standardHeaders: true,
        legacyHeaders: false,
    });

    router.get('/capi/status', (req, res) => {
        res.json({
            ok: true,
            pixelId: getMetaPixelId(),
            configured: isMetaCapiConfigured(),
            testMode: Boolean(String(process.env.META_CAPI_TEST_EVENT_CODE || '').trim()),
        });
    });

    router.post('/capi', capiLimiter, async (req, res) => {
        try {
            const {
                eventName,
                eventId,
                eventSourceUrl,
                fbp,
                fbc,
                customData,
                userData,
            } = req.body || {};

            if (!eventName || !ALLOWED_EVENTS.has(String(eventName))) {
                return res.status(400).json({ ok: false, error: 'Unsupported or missing eventName' });
            }

            const clientIpAddress = extractClientIp(req);
            const clientUserAgent = req.headers['user-agent'] || undefined;
            const resolvedSourceUrl =
                typeof eventSourceUrl === 'string' && eventSourceUrl.startsWith('http')
                    ? eventSourceUrl
                    : (typeof req.headers.referer === 'string' ? req.headers.referer : undefined);

            const safeUserData = {
                email: userData?.email,
                phone: userData?.phone,
                firstName: userData?.firstName,
                lastName: userData?.lastName,
                externalId: userData?.externalId,
                fbp: typeof fbp === 'string' ? fbp : userData?.fbp,
                fbc: typeof fbc === 'string' ? fbc : userData?.fbc,
                clientIpAddress,
                clientUserAgent,
            };

            const safeCustomData = {};
            if (customData && typeof customData === 'object') {
                if (customData.value !== undefined && Number.isFinite(Number(customData.value))) {
                    safeCustomData.value = Number(customData.value);
                }
                if (typeof customData.currency === 'string' && customData.currency.trim()) {
                    safeCustomData.currency = customData.currency.trim().toUpperCase().slice(0, 8);
                }
                if (typeof customData.content_name === 'string' && customData.content_name.trim()) {
                    safeCustomData.content_name = customData.content_name.trim().slice(0, 120);
                }
                if (typeof customData.content_category === 'string' && customData.content_category.trim()) {
                    safeCustomData.content_category = customData.content_category.trim().slice(0, 80);
                }
                if (Array.isArray(customData.content_ids)) {
                    safeCustomData.content_ids = customData.content_ids.slice(0, 20).map((id) => String(id).slice(0, 64));
                }
                if (typeof customData.content_type === 'string' && customData.content_type.trim()) {
                    safeCustomData.content_type = customData.content_type.trim().slice(0, 40);
                }
                if (customData.num_items !== undefined && Number.isFinite(Number(customData.num_items))) {
                    safeCustomData.num_items = Math.max(1, Math.floor(Number(customData.num_items)));
                }
                if (typeof customData.status === 'string' && customData.status.trim()) {
                    safeCustomData.status = customData.status.trim().slice(0, 40);
                }
            }

            const result = await sendMetaCapiEvent({
                eventName: String(eventName),
                eventId: typeof eventId === 'string' ? eventId.slice(0, 128) : undefined,
                eventSourceUrl: resolvedSourceUrl,
                actionSource: 'website',
                userData: safeUserData,
                customData: safeCustomData,
            });

            return res.status(200).json({ ok: true, ...result });
        } catch (err) {
            console.warn('[META_CAPI_ROUTE] Error:', err?.message || err);
            return res.status(200).json({ ok: false, error: 'CAPI dispatch failed' });
        }
    });

    return router;
}
