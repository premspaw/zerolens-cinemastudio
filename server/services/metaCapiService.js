import crypto from 'crypto';

const DEFAULT_META_PIXEL_ID = '937740248650918';
const META_GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION || 'v21.0';

let hasLoggedMissingToken = false;

export function getMetaPixelId() {
    return String(process.env.META_PIXEL_ID || DEFAULT_META_PIXEL_ID).trim();
}

export function isMetaCapiConfigured() {
    return Boolean(String(process.env.META_CAPI_ACCESS_TOKEN || '').trim());
}

function sha256Normalized(value) {
    if (value === undefined || value === null) return undefined;
    const normalized = String(value).trim().toLowerCase();
    if (!normalized) return undefined;
    return crypto.createHash('sha256').update(normalized).digest('hex');
}

function sha256Phone(value) {
    if (value === undefined || value === null) return undefined;
    const digits = String(value).replace(/\D+/g, '');
    if (!digits) return undefined;
    return crypto.createHash('sha256').update(digits).digest('hex');
}

export function buildMetaUserData({
    email,
    phone,
    firstName,
    lastName,
    externalId,
    clientIpAddress,
    clientUserAgent,
    fbp,
    fbc,
} = {}) {
    const userData = {};

    const em = sha256Normalized(email);
    if (em) userData.em = [em];

    const ph = sha256Phone(phone);
    if (ph) userData.ph = [ph];

    const fn = sha256Normalized(firstName);
    if (fn) userData.fn = [fn];

    const ln = sha256Normalized(lastName);
    if (ln) userData.ln = [ln];

    const ext = sha256Normalized(externalId);
    if (ext) userData.external_id = [ext];

    if (clientIpAddress) userData.client_ip_address = String(clientIpAddress).trim();
    if (clientUserAgent) userData.client_user_agent = String(clientUserAgent).trim();
    if (fbp) userData.fbp = String(fbp).trim();
    if (fbc) userData.fbc = String(fbc).trim();

    return userData;
}

/**
 * Sends a server-side conversion event to Meta Conversions API (CAPI).
 * Safe to call even if META_CAPI_ACCESS_TOKEN is not yet configured (no-ops gracefully).
 */
export async function sendMetaCapiEvent({
    eventName,
    eventId,
    eventTime,
    eventSourceUrl,
    actionSource = 'website',
    userData = {},
    customData = {},
    testEventCode,
} = {}) {
    const accessToken = String(process.env.META_CAPI_ACCESS_TOKEN || '').trim();
    const pixelId = getMetaPixelId();

    if (!accessToken) {
        if (!hasLoggedMissingToken) {
            hasLoggedMissingToken = true;
            console.log('[META_CAPI] META_CAPI_ACCESS_TOKEN not configured yet; skipping server-side CAPI events.');
        }
        return { ok: false, skipped: true, reason: 'META_CAPI_ACCESS_TOKEN not configured' };
    }

    if (!eventName) {
        return { ok: false, skipped: true, reason: 'Missing eventName' };
    }

    const normalizedUserData = buildMetaUserData(userData);
    const cleanedCustomData = {};
    for (const [k, v] of Object.entries(customData || {})) {
        if (v !== undefined && v !== null && v !== '') {
            cleanedCustomData[k] = v;
        }
    }

    const eventPayload = {
        event_name: String(eventName).trim(),
        event_time: Number.isFinite(Number(eventTime)) ? Math.floor(Number(eventTime)) : Math.floor(Date.now() / 1000),
        action_source: actionSource,
        user_data: normalizedUserData,
    };

    if (eventId) eventPayload.event_id = String(eventId).trim();
    if (eventSourceUrl) eventPayload.event_source_url = String(eventSourceUrl).trim();
    if (Object.keys(cleanedCustomData).length > 0) {
        eventPayload.custom_data = cleanedCustomData;
    }

    const body = { data: [eventPayload] };
    const resolvedTestCode = String(testEventCode || process.env.META_CAPI_TEST_EVENT_CODE || '').trim();
    if (resolvedTestCode) {
        body.test_event_code = resolvedTestCode;
    }

    const endpoint = `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`;

    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(8000),
        });

        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            console.warn(`[META_CAPI] Graph API error (${response.status}) for ${eventName}:`, result?.error?.message || result);
            return { ok: false, status: response.status, error: result?.error || result };
        }

        return { ok: true, eventsReceived: result?.events_received ?? 1, fbtraceId: result?.fbtrace_id };
    } catch (err) {
        console.warn(`[META_CAPI] Request failed for ${eventName}:`, err?.message || err);
        return { ok: false, error: err?.message || String(err) };
    }
}
