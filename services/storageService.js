import { createHash } from 'node:crypto';
import https from 'node:https';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { Storage } from '@google-cloud/storage';
import { CreateMultipartUploadCommand, UploadPartCommand, ListPartsCommand, CompleteMultipartUploadCommand, AbortMultipartUploadCommand } from '@aws-sdk/client-s3';
import { S3Client, PutObjectCommand, ListObjectsV2Command, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand, PutBucketCorsCommand, GetBucketLifecycleConfigurationCommand, PutBucketLifecycleConfigurationCommand } from '@aws-sdk/client-s3';
import { NodeHttpHandler } from '@smithy/node-http-handler';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Initialize Supabase Client
const supabaseUrl = (process.env.VITE_SUPABASE_URL || '').trim();
const supabaseKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
const supabase = (supabaseUrl && supabaseKey && supabaseUrl.startsWith('https://'))
    ? createClient(supabaseUrl, supabaseKey)
    : null;

// ── Bucket / folder constants ────────────────────────────────────────────────
const GCS_BUCKET   = process.env.GCS_BUCKET_NAME || 'zerolensbucket_1';
const R2_BUCKET    = process.env.R2_BUCKET_NAME  || 'zerolensbucket-cdn';
// Do not put customer originals in the public CDN bucket. This must be a
// distinct, private R2 bucket with no public domain attached.
const REELS_PRIVATE_R2_BUCKET = (process.env.REELS_R2_BUCKET_NAME || '').trim();
export const REELS_PRIVATE_R2_BUCKET_NAME = REELS_PRIVATE_R2_BUCKET;

// Marketing assets live under marketing/ subfolder — no separate bucket needed.
export const MARKETING_BUCKET = R2_BUCKET;   // R2 is now primary
export const MARKETING_FOLDER = 'marketing';

// Public CDN base — set GCS_CDN_BASE_URL=https://pub-xxx.r2.dev in .env
const CDN_BASE = (process.env.GCS_CDN_BASE_URL || 'https://pub-05a4fe33e706492e8d437c36f9a8aa94.r2.dev').replace(/\/$/, '');

// ── Cloudflare R2 client (S3-compatible) ─────────────────────────────────────
// Runtime credentials only. Configure these in Railway variables.
const cleanEnv = (v) => String(v || '').trim().replace(/^['"]|['"]$/g, '');
const R2_ACCOUNT_ID        = cleanEnv(process.env.R2_ACCOUNT_ID);
const R2_ACCESS_KEY_ID     = cleanEnv(process.env.R2_ACCESS_KEY_ID);
const R2_SECRET_ACCESS_KEY = cleanEnv(process.env.R2_SECRET_ACCESS_KEY);
const rawR2Endpoint        = cleanEnv(process.env.R2_ENDPOINT).replace(/\/+$/, '');
const isPlaceholderEndpoint = !rawR2Endpoint || /your_account_id|<account_id>|placeholder/i.test(rawR2Endpoint);
const R2_ENDPOINT_URL      = isPlaceholderEndpoint ? `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : rawR2Endpoint;

const R2_CONFIGURED = !!(R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY);

let r2Client = null;
if (R2_CONFIGURED) {
    const r2HttpsAgent = new https.Agent({
        keepAlive: true,
        minVersion: 'TLSv1.2',
        maxVersion: 'TLSv1.2',
    });
    r2Client = new S3Client({
        region: 'auto',
        endpoint: R2_ENDPOINT_URL,
        forcePathStyle: true,
        // Presigned part URLs are created before the phone supplies the bytes.
        requestChecksumCalculation: 'WHEN_REQUIRED',
        requestHandler: new NodeHttpHandler({ httpsAgent: r2HttpsAgent }),
        credentials: {
            accessKeyId:     R2_ACCESS_KEY_ID,
            secretAccessKey: R2_SECRET_ACCESS_KEY,
        },
    });
    console.log('[R2] ✅ Cloudflare R2 client initialised — primary storage active');
    console.log('[R2] Bucket:', R2_BUCKET, '| Endpoint:', R2_ENDPOINT_URL);
    console.log('[R2] CDN Base:', CDN_BASE);

    // Ensure R2 Bucket permits CORS for local dev and web client streaming
    // Test imports must never rewrite live bucket policies.
    if (!process.env.NODE_TEST_CONTEXT && process.env.NODE_ENV !== 'test' && process.env.R2_SKIP_BUCKET_SETUP !== '1') {
    r2Client.send(new PutBucketCorsCommand({
        Bucket: R2_BUCKET,
        CORSConfiguration: {
            CORSRules: [
                {
                    AllowedHeaders: ['*'],
                    AllowedMethods: ['PUT', 'GET', 'HEAD'],
                    AllowedOrigins: ['*'],
                    ExposeHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length', 'ETag'],
                    MaxAgeSeconds: 3600,
                },
            ],
        },
    })).then(() => {
        console.log('[R2] ✅ Bucket CORS rules verified/active');
    }).catch(corsErr => {
        console.warn('[R2] ⚠️ Could not verify CORS rules:', corsErr.message);
    });

    // Ensure auto-expiry lifecycle rules ONLY on large editing-video prefixes (never on saved images/assets)
    const VIDEO_RETENTION_DAYS = Math.max(1, Number(process.env.R2_VIDEO_RETENTION_DAYS) || 10);
    const ensureR2ExpiryRules = async (bucketName, wantedRules) => {
        try {
            const existing = await r2Client.send(new GetBucketLifecycleConfigurationCommand({ Bucket: bucketName }))
                .catch(() => ({ Rules: [] }));
            let rules = Array.isArray(existing?.Rules) ? existing.Rules : [];
            let changed = false;
            const wantedIds = new Set(wantedRules.map((rule) => rule.ID));
            const supersededIds = new Set([
                'pipeline-b-30d-expiry',
                'zeroedits-uploads-30d-expiry',
                'zeroedits-exports-30d-expiry',
            ]);
            const filteredRules = rules.filter((rule) => {
                const id = String(rule.ID || '');
                if (wantedIds.has(id)) return true;
                if (id.startsWith('zeroedits-uploads-7d-expiry')) return false;
                if (supersededIds.has(id)) return false;
                return true;
            });
            if (filteredRules.length !== rules.length) {
                rules = filteredRules;
                changed = true;
            }
            for (const wanted of wantedRules) {
                const idx = rules.findIndex((rule) => rule.ID === wanted.ID);
                if (idx < 0) {
                    rules.push(wanted);
                    changed = true;
                } else if (JSON.stringify(rules[idx]) !== JSON.stringify(wanted)) {
                    rules[idx] = wanted;
                    changed = true;
                }
            }
            if (changed) {
                await r2Client.send(new PutBucketLifecycleConfigurationCommand({
                    Bucket: bucketName,
                    LifecycleConfiguration: { Rules: rules },
                }));
                console.log(`[R2] ✅ Lifecycle expiry rules updated on ${bucketName}: ${wantedRules.map((rule) => `${rule.Filter.Prefix} (${rule.Expiration?.Days || '?'} days)`).join(', ')}`);
            }
        } catch (lcErr) {
            console.warn(`[R2] ⚠️ Could not verify lifecycle rules on ${bucketName}:`, lcErr.message);
        }
    };
    const videoExpiryRule = (id, prefix, days = VIDEO_RETENTION_DAYS) => ({ ID: id, Filter: { Prefix: prefix }, Status: 'Enabled', Expiration: { Days: days } });
    ensureR2ExpiryRules(R2_BUCKET, [
        videoExpiryRule(`pipeline-b-${VIDEO_RETENTION_DAYS}d-expiry`, 'pipeline-b/', VIDEO_RETENTION_DAYS),
        videoExpiryRule(`zeroedits-uploads-${VIDEO_RETENTION_DAYS}d-expiry`, 'zeroedits/uploads/', VIDEO_RETENTION_DAYS),
        videoExpiryRule(`zeroedits-exports-${VIDEO_RETENTION_DAYS}d-expiry`, 'zeroedits/exports/', VIDEO_RETENTION_DAYS),
    ]);
    if (REELS_PRIVATE_R2_BUCKET) {
        ensureR2ExpiryRules(REELS_PRIVATE_R2_BUCKET, [
            videoExpiryRule(`zeroedits-uploads-${VIDEO_RETENTION_DAYS}d-expiry`, 'zeroedits/uploads/', VIDEO_RETENTION_DAYS),
        ]);
    }
    if (REELS_PRIVATE_R2_BUCKET) {
        const allowedOrigins = process.env.REELS_R2_CORS_ORIGINS
            ? String(process.env.REELS_R2_CORS_ORIGINS).split(',').map((origin) => origin.trim()).filter(Boolean)
            : ['*'];
        r2Client.send(new PutBucketCorsCommand({
            Bucket: REELS_PRIVATE_R2_BUCKET,
            CORSConfiguration: {
                CORSRules: [{
                    AllowedHeaders: ['*'],
                    AllowedMethods: ['PUT', 'GET', 'HEAD'],
                    AllowedOrigins: allowedOrigins,
                    ExposeHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length', 'ETag'],
                    MaxAgeSeconds: 900,
                }],
            },
        })).then(() => console.log('[R2] Private Reels bucket CORS rules verified/active'))
            .catch((corsErr) => console.warn('[R2] Could not verify private Reels bucket CORS:', corsErr.message));
    }
    }
} else {
    console.log('[R2] ⚠️  R2 not configured — falling back to GCS');
}

// ── Google Cloud Storage client (fallback) ───────────────────────────────────
let storageOptions = {};
try {
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
        let cleanJson = String(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON).replace(/^['"]|['"]$/g, '').trim();
        if (!cleanJson.startsWith('{') && cleanJson.length > 50) {
            const decoded = Buffer.from(cleanJson, 'base64').toString('utf8').trim();
            if (decoded.startsWith('{')) cleanJson = decoded;
        }
        const credentials = JSON.parse(cleanJson);
        if (credentials.private_key) credentials.private_key = credentials.private_key.replace(/\\n/g, '\n');
        storageOptions.credentials = credentials;
    }
} catch (e) {
    console.error('[GCS] Failed to parse GOOGLE_APPLICATION_CREDENTIALS_JSON:', e.message);
}
const gcsStorage = new Storage(storageOptions);
const gcsBucket  = gcsStorage.bucket(GCS_BUCKET);

// ── URL builder ──────────────────────────────────────────────────────────────
const toPublicUrl = (fileName, bucketName) => {
    const encoded = fileName.split('/').map(encodeURIComponent).join('/');
    if (CDN_BASE) return `${CDN_BASE}/${encoded}`;
    if (r2Client)  return `https://${R2_BUCKET}.${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${encoded}`;
    return `https://storage.googleapis.com/${bucketName || GCS_BUCKET}/${encoded}`;
};

// ── toBuffer helper ───────────────────────────────────────────────────────────
const toBuffer = async (data) => {
    if (Buffer.isBuffer(data)) return data;
    if (typeof data === 'string' && data.startsWith('data:')) return Buffer.from(data.split(',')[1], 'base64');
    if (typeof data === 'string' && (data.startsWith('http://') || data.startsWith('https://'))) {
        const resp = await fetch(data);
        if (!resp.ok) throw new Error(`Failed to fetch media from URL: ${data} (${resp.status})`);
        const ab = await resp.arrayBuffer();
        return Buffer.from(ab);
    }
    if (typeof data === 'string') return Buffer.from(data, 'base64');
    return data;
};

const uploadToSupabase = async (buffer, fileName, contentType) => {
    if (!supabase) return null;
    try {
        console.log(`[SUPABASE-STORAGE] Uploading ${fileName} → assets...`);
        const cleanPath = fileName.replace(/\\/g, '/').replace(/\/+/g, '/');
        const { data, error } = await supabase.storage
            .from('assets')
            .upload(cleanPath, buffer, {
                contentType: contentType,
                upsert: true
            });
        if (error) throw error;
        const { data: { publicUrl } } = supabase.storage
            .from('assets')
            .getPublicUrl(cleanPath);
        console.log(`[SUPABASE-STORAGE] ✅ Uploaded: ${publicUrl}`);
        return publicUrl;
    } catch (err) {
        console.error('[SUPABASE-STORAGE] Upload Failed:', err.message);
        return null;
    }
};

/**
 * Upload a binary asset — R2 first, GCS fallback.
 * @param {Buffer|string} data
 * @param {string} fileName
 * @param {string} contentType
 * @param {string} targetBucket  - ignored when R2 is active (uses R2_BUCKET)
 */
export const uploadToGCS = async (data, fileName, contentType = 'image/png', targetBucket) => {
    const buffer = await toBuffer(data);

    if (r2Client) {
        const isVideo = contentType.startsWith('video/');
        const isImmutableLanding = String(fileName || '').replace(/^\/+/, '').startsWith('landing/');
        const putParams = {
            Bucket:        R2_BUCKET,
            Key:           fileName,
            Body:          buffer,
            ContentType:   contentType,
            ContentLength: buffer.length,   // ← critical: prevents chunked encoding that breaks range requests
            // Immutable timestamped landing showcase assets cache 1y; mutable videos use no-store
            CacheControl:  isImmutableLanding
                ? 'public, max-age=31536000, immutable'
                : (isVideo ? 'no-store, no-cache, must-revalidate, max-age=0' : 'public, max-age=31536000'),
            // For video: signal range-request support so CDN can forward Accept-Ranges correctly
            ...(isVideo ? {
                Metadata: {
                    'accept-ranges': 'bytes',
                    'x-content-type-options': 'nosniff',
                }
            } : {})
        };
        for (let attempt = 1; attempt <= 2; attempt++) {
            try {
                console.log(`[R2] Uploading ${fileName} → ${R2_BUCKET} (${buffer.length} bytes, ${contentType})${attempt > 1 ? ` [retry ${attempt}]` : ''}...`);
                await r2Client.send(new PutObjectCommand(putParams));
                const url = toPublicUrl(fileName);
                console.log(`[R2] ✅ Uploaded: ${url}`);
                return url;
            } catch (err) {
                console.error(`[R2] Upload attempt ${attempt} failed:`, err.message);
                if (attempt < 2) {
                    await new Promise(r => setTimeout(r, 400));
                }
            }
        }
        console.warn('[R2] Exhausted retries, falling back to GCS...');
    }

    // GCS fallback (only when explicit GCS credentials exist — never fall back to Supabase Storage)
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
        try {
            const bkt  = targetBucket && targetBucket !== GCS_BUCKET
                ? gcsStorage.bucket(targetBucket)
                : gcsBucket;
            console.log(`[GCS] Uploading ${fileName} → ${targetBucket || GCS_BUCKET}...`);
            const file = bkt.file(fileName);
            await file.save(buffer, {
                contentType,
                resumable: false,
                metadata: { cacheControl: 'public, max-age=31536000' },
            });
            const url = toPublicUrl(fileName, targetBucket || GCS_BUCKET);
            console.log(`[GCS] ✅ Uploaded: ${url}`);
            return url;
        } catch (err) {
            console.error('[GCS] Upload Failed:', err.message);
        }
    }

    // Final fallback: local storage (never dump media into Supabase Storage)
    try {
        const baseName = `${createHash('sha256').update(fileName).digest('hex')}${path.extname(fileName).replace(/[^.a-zA-Z0-9]/g, '')}`;
        const publicAssetsDir = path.join(process.cwd(), 'public', 'assets');
        if (!fs.existsSync(publicAssetsDir)) {
            fs.mkdirSync(publicAssetsDir, { recursive: true });
        }
        const localFilePath = path.join(publicAssetsDir, baseName);
        fs.writeFileSync(localFilePath, buffer);
        const url = `/assets/${baseName}`;
        console.log(`[LOCAL-STORAGE-FALLBACK] ✅ Saved locally: ${url}`);
        return url;
    } catch (localErr) {
        console.error('[LOCAL-STORAGE-FALLBACK] Failed to save locally:', localErr.message);
        throw localErr;
    }
};

/** Store a Pipeline C asset only in the configured Cloudflare R2 bucket. */
export const uploadToR2 = async (data, fileName, contentType = 'application/octet-stream') => {
    if (!r2Client) throw Object.assign(new Error('Cloudflare R2 is not configured.'), { status: 503 });
    const buffer = await toBuffer(data);
    const isVideo = contentType.startsWith('video/');
    const contentLength = Buffer.isBuffer(buffer) ? buffer.length : undefined;
    try {
        await r2Client.send(new PutObjectCommand({
            Bucket: R2_BUCKET,
            Key: fileName,
            Body: buffer,
            ContentType: contentType,
            ...(Number.isFinite(contentLength) ? { ContentLength: contentLength } : {}),
            CacheControl: isVideo ? 'no-store, no-cache, must-revalidate, max-age=0' : 'public, max-age=31536000',
            ...(isVideo ? { Metadata: { 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff' } } : {}),
        }));
    } catch (error) {
        error.status ||= 503;
        throw error;
    }
    return toPublicUrl(fileName, R2_BUCKET);
};

/**
 * Stream a local file directly to Cloudflare R2 with exact ContentLength (O(1) RAM, safe for 500MB videos).
 */
export const uploadFileToR2 = async (filePath, fileName, contentType = 'application/octet-stream') => {
    if (!r2Client) throw Object.assign(new Error('Cloudflare R2 is not configured.'), { status: 503 });
    if (!filePath || !fs.existsSync(filePath)) {
        throw Object.assign(new Error(`Local file not found for R2 upload: ${filePath}`), { status: 404 });
    }
    const fileSize = fs.statSync(filePath).size;
    const isVideo = contentType.startsWith('video/');
    let lastError = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const stream = fs.createReadStream(filePath);
            await r2Client.send(new PutObjectCommand({
                Bucket: R2_BUCKET,
                Key: fileName,
                Body: stream,
                ContentType: contentType,
                ContentLength: fileSize,
                CacheControl: isVideo ? 'no-store, no-cache, must-revalidate, max-age=0' : 'public, max-age=31536000',
                ...(isVideo ? { Metadata: { 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff' } } : {}),
            }));
            return toPublicUrl(fileName, R2_BUCKET);
        } catch (error) {
            lastError = error;
            console.warn(`[R2] Stream upload attempt ${attempt} failed for ${fileName}:`, error?.message || error);
            if (attempt < 2) await new Promise((r) => setTimeout(r, 400));
        }
    }
    if (lastError) lastError.status ||= 503;
    throw lastError || new Error('R2 file upload failed');
};

/**
 * Get public URL for any stored asset.
 */
export const getPublicUrl = (fileName, bucketName) => toPublicUrl(fileName, bucketName);

/**
 * Read a file from R2 as a string (for JSON/text files).
 */
export const readFromR2 = async (fileName) => {
    if (!r2Client) throw Object.assign(new Error('R2 not configured'), { status: 503 });
    const res = await r2Client.send(new GetObjectCommand({
        Bucket: R2_BUCKET,
        Key: fileName,
    }));
    if (!res?.Body) return '';
    const chunks = [];
    for await (const chunk of res.Body) chunks.push(chunk);
    return Buffer.concat(chunks).toString('utf-8');
};

/**
 * Upload a JSON/text file to R2.
 */
export const writeToR2 = async (fileName, content, contentType = 'application/json', cacheControl = 'no-store') => {
    if (!r2Client) throw Object.assign(new Error('R2 not configured'), { status: 503 });
    const body = Buffer.from(content, 'utf-8');
    await r2Client.send(new PutObjectCommand({
        Bucket:        R2_BUCKET,
        Key:           fileName,
        Body:          body,
        ContentType:   contentType,
        ContentLength: body.length,
        CacheControl:  cacheControl,
    }));
};

/** Store editor originals without exposing them through the public CDN. */
export const uploadPrivateToR2 = async (data, fileName, contentType = 'application/octet-stream') => {
    if (!r2Client || !REELS_PRIVATE_R2_BUCKET) return { stored: false, provider: null, key: null };
    const buffer = await toBuffer(data);
    await r2Client.send(new PutObjectCommand({
        Bucket: REELS_PRIVATE_R2_BUCKET, Key: fileName, Body: buffer, ContentType: contentType,
        ContentLength: buffer.length, CacheControl: 'private, no-store',
        Metadata: { visibility: 'private', purpose: 'reels-original' },
    }));
    return { stored: true, provider: 'r2', key: fileName };
};

/**
 * Issue a short-lived, object-scoped URL for the Reels browser uploader.
 * The private bucket is never made public and this URL cannot be reused for a
 * different key. Callers must validate owner/project/key before invoking it.
 */
export const createPrivateR2UploadUrl = async ({ key, contentType = 'application/octet-stream', expiresIn = 900 } = {}) => {
    if (!r2Client || !REELS_PRIVATE_R2_BUCKET) throw Object.assign(new Error('Private Reels R2 storage is not configured'), { status: 503 });
    const command = new PutObjectCommand({
        Bucket: REELS_PRIVATE_R2_BUCKET,
        Key: key,
        ContentType: contentType,
        CacheControl: 'private, no-store',
        Metadata: { visibility: 'private', purpose: 'reels-original' },
    });
    return getSignedUrl(r2Client, command, { expiresIn: Math.max(60, Math.min(900, Number(expiresIn) || 900)) });
};

/** Issue a short-lived upload URL for admin/public CDN assets (bypasses Cloud Run 32 MiB JSON limit for large mobile MP4s). */
export const createPublicR2UploadUrl = async ({ key, contentType = 'video/mp4', contentLength = null, expiresIn = 900 } = {}) => {
    if (!r2Client || !R2_BUCKET) return null;
    const cleanKey = String(key || '').replace(/^\/+/, '');
    if (!cleanKey) return null;
    const isVideo = String(contentType || '').startsWith('video/');
    const isImmutableLanding = cleanKey.startsWith('landing/');
    const cacheControl = isImmutableLanding
        ? 'public, max-age=31536000, immutable'
        : (isVideo ? 'no-store, no-cache, must-revalidate, max-age=0' : 'public, max-age=31536000');
    const safeLength = Number.isFinite(Number(contentLength)) && Number(contentLength) > 0
        ? Math.floor(Number(contentLength))
        : null;
    const command = new PutObjectCommand({
        Bucket: R2_BUCKET,
        Key: cleanKey,
        ContentType: contentType,
        CacheControl: cacheControl,
        ...(safeLength ? { ContentLength: safeLength } : {}),
        ...(isVideo ? { Metadata: { 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff' } } : {}),
    });
    const safeExpires = Math.max(60, Math.min(900, Number(expiresIn) || 900));
    const uploadUrl = await getSignedUrl(r2Client, command, { expiresIn: safeExpires });
    const headers = {
        'Content-Type': contentType,
        'Cache-Control': cacheControl,
        ...(safeLength ? { 'Content-Length': String(safeLength) } : {}),
    };
    return {
        uploadUrl,
        publicUrl: toPublicUrl(cleanKey, R2_BUCKET),
        key: cleanKey,
        headers,
        expiresIn: safeExpires,
    };
};

/** Issue a short-lived read/download URL for an object in the primary R2 CDN bucket (bypasses Cloud Run 32 MiB response cap). */
export const createR2ReadUrl = async ({ key, contentType, downloadName, expiresIn = 1800 } = {}) => {
    if (!r2Client || !R2_BUCKET) return null;
    const cleanKey = String(key || '').replace(/^\/+/, '');
    if (!cleanKey) return null;
    const command = new GetObjectCommand({
        Bucket: R2_BUCKET,
        Key: cleanKey,
        ...(contentType ? { ResponseContentType: contentType } : {}),
        ...(downloadName ? { ResponseContentDisposition: `attachment; filename="${String(downloadName).replace(/[^\w.-]+/g, '_')}"` } : {}),
    });
    return getSignedUrl(r2Client, command, { expiresIn: Math.max(60, Math.min(3600, Number(expiresIn) || 1800)) });
};

/** Issue a short-lived read URL for a private original or rendered artifact. */
export const createPrivateR2ReadUrl = async ({ key, contentType, downloadName, expiresIn = 900 } = {}) => {
    if (!r2Client || !REELS_PRIVATE_R2_BUCKET) throw Object.assign(new Error('Private Reels R2 storage is not configured'), { status: 503 });
    const command = new GetObjectCommand({
        Bucket: REELS_PRIVATE_R2_BUCKET,
        Key: key,
        ...(contentType ? { ResponseContentType: contentType } : {}),
        ...(downloadName ? { ResponseContentDisposition: `attachment; filename="${String(downloadName).replace(/[^\\w.-]+/g, '_')}"` } : {}),
    });
    return getSignedUrl(r2Client, command, { expiresIn: Math.max(60, Math.min(900, Number(expiresIn) || 900)) });
};

/** Download a private object to a worker temp file without exposing its URL. */
export const downloadPrivateR2ToFile = async (key, destination) => {
    if (!r2Client || !REELS_PRIVATE_R2_BUCKET) throw Object.assign(new Error('Private Reels R2 storage is not configured'), { status: 503 });
    const response = await r2Client.send(new GetObjectCommand({ Bucket: REELS_PRIVATE_R2_BUCKET, Key: key }));
    if (!response.Body) throw new Error('Private R2 object returned no body');
    const { createWriteStream } = await import('fs');
    const { pipeline } = await import('stream/promises');
    await pipeline(response.Body, createWriteStream(destination));
    return { contentLength: response.ContentLength || null, contentType: response.ContentType || null, etag: response.ETag || null };
};

export const headPrivateR2Object = async (key) => {
    if (!r2Client || !REELS_PRIVATE_R2_BUCKET) throw Object.assign(new Error('Private Reels R2 storage is not configured'), { status: 503 });
    return r2Client.send(new HeadObjectCommand({ Bucket: REELS_PRIVATE_R2_BUCKET, Key: key }));
};

export const deletePrivateR2Object = async (key) => {
    if (!r2Client || !REELS_PRIVATE_R2_BUCKET) return false;
    await r2Client.send(new DeleteObjectCommand({ Bucket: REELS_PRIVATE_R2_BUCKET, Key: key }));
    return true;
};

export const isR2Configured = () => Boolean(r2Client);
// Phone recordings use the private Reels bucket and its existing CORS policy.
const phoneMultipart = ({ key, uploadId }) => ({ Bucket: REELS_PRIVATE_R2_BUCKET, Key: key, UploadId: uploadId });
export async function startPhoneMultipart(key, type) {
    if (REELS_PRIVATE_R2_BUCKET === R2_BUCKET) {
        throw Object.assign(new Error('Configure a separate private Reels bucket for phone recordings.'), { status: 503 });
    }
    const result = await r2Client.send(new CreateMultipartUploadCommand({
        Bucket: REELS_PRIVATE_R2_BUCKET, Key: key, ContentType: type, CacheControl: 'private, no-store',
    }));
    return result.UploadId;
}
export async function listPhoneParts(upload) {
    const result = await r2Client.send(new ListPartsCommand(phoneMultipart(upload)));
    return result.Parts || [];
}
export function signPhonePart(upload, number, size) {
    // The browser sets Content-Length from the actual Blob slice.
    return getSignedUrl(r2Client, new UploadPartCommand({
        ...phoneMultipart(upload), PartNumber: number, ContentLength: size,
    }), { expiresIn: 900 });
}
export function completePhoneMultipart(upload, parts) {
    return r2Client.send(new CompleteMultipartUploadCommand({
        ...phoneMultipart(upload), MultipartUpload: { Parts: parts },
    }));
}
export async function abortPhoneMultipart(upload) {
    try { await r2Client.send(new AbortMultipartUploadCommand(phoneMultipart(upload))); }
    catch (err) { if (err.name !== 'NoSuchUpload') throw err; }
}

export const isReelsPrivateR2Configured = () => Boolean(r2Client && REELS_PRIVATE_R2_BUCKET);

/**
 * Generates a short-lived presigned R2 GET URL with Content-Disposition: attachment
 * so large videos stream straight from Cloudflare R2 to the browser (bypassing Cloud Run's
 * 32 MiB response limit and avoiding JS Blob RAM buffering).
 */
export async function getR2SignedDownloadUrl(key, filename = '', expiresInSec = 600) {
    if (!r2Client || !key) return null;
    const cleanKey = String(key).replace(/^\/+/, '');
    if (!cleanKey) return null;
    const safeName = String(filename || cleanKey.split('/').pop() || 'download.mp4')
        .replace(/["\\\r\n]/g, '_');
    const cmd = new GetObjectCommand({
        Bucket: R2_BUCKET,
        Key: cleanKey,
        ResponseContentDisposition: `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
    });
    return getSignedUrl(r2Client, cmd, { expiresIn: expiresInSec });
}

/**
 * List assets (R2 first, GCS fallback).
 */
export const listAssetsGCS = async (prefix = '', targetBucket) => {
    if (r2Client) {
        try {
            const res = await r2Client.send(new ListObjectsV2Command({
                Bucket: R2_BUCKET,
                Prefix: prefix,
            }));
            return (res.Contents || []).map(obj => ({
                id:   obj.Key,
                name: obj.Key,
                url:  toPublicUrl(obj.Key),
                size: ((obj.Size || 0) / (1024 * 1024)).toFixed(2) + ' MB',
                date: obj.LastModified?.toISOString().split('T')[0],
            }));
        } catch (err) {
            console.error('[R2] List failed, falling back to GCS:', err.message);
        }
    }

    try {
        const bkt = targetBucket && targetBucket !== GCS_BUCKET
            ? gcsStorage.bucket(targetBucket)
            : gcsBucket;
        const [files] = await bkt.getFiles({ prefix });
        return files.map(file => ({
            id:   file.id,
            name: file.name,
            url:  toPublicUrl(file.name, targetBucket || GCS_BUCKET),
            size: (parseInt(file.metadata.size || 0) / (1024 * 1024)).toFixed(2) + ' MB',
            date: file.metadata.updated?.split('T')[0],
        }));
    } catch (err) {
        console.error('[GCS] List Failed:', err);
        return [];
    }
};

/**
 * Delete a file from R2 or GCS.
 */
export const deleteAssetFromStorage = async (fileName, targetBucket) => {
    if (r2Client) {
        try {
            console.log(`[R2] Deleting ${fileName} from ${R2_BUCKET}...`);
            await r2Client.send(new DeleteObjectCommand({
                Bucket: R2_BUCKET,
                Key:    fileName,
            }));
            return true;
        } catch (err) {
            console.error('[R2] Delete failed, trying GCS fallback:', err.message);
        }
    }

    try {
        const bkt = targetBucket && targetBucket !== GCS_BUCKET
            ? gcsStorage.bucket(targetBucket)
            : gcsBucket;
        console.log(`[GCS] Deleting ${fileName} from ${targetBucket || GCS_BUCKET}...`);
        await bkt.file(fileName).delete();
        return true;
    } catch (err) {
        console.error('[GCS] Delete failed, trying Supabase Storage fallback:', err.message);
        if (supabase) {
            try {
                const cleanPath = fileName.replace(/\\/g, '/').replace(/\/+/g, '/');
                await supabase.storage.from('assets').remove([cleanPath]);
                return true;
            } catch (sbErr) {
                console.error('[SUPABASE-STORAGE] Delete failed:', sbErr.message);
            }
        }
        
        // Try local file delete fallback
        try {
            const baseName = `${createHash('sha256').update(fileName).digest('hex')}${path.extname(fileName).replace(/[^.a-zA-Z0-9]/g, '')}`;
            const localFilePath = path.join(process.cwd(), 'public', 'assets', baseName);
            if (fs.existsSync(localFilePath)) {
                fs.unlinkSync(localFilePath);
                return true;
            }
        } catch (localErr) {
            console.error('[LOCAL-STORAGE] Delete failed:', localErr.message);
        }
    }
    return false;
};
