import { storageSegment, storageUserId, assertSafeMediaContentType, assertOrdinaryAssetType, isLocalAssetUrl, validateStoredAssetUrl } from '../utils/storageInput.js';
// Storage Routes Handler
import express from 'express';
import { createHash } from 'node:crypto';
import { fetchAllowedProxyResponse, readProxyBody, validateProxyUrl, createProxyByteLimit } from '../utils/safeProxy.js';
import { isValidUuid } from '../utils/validateUuid.js';

let _sharpModule = null;
async function getSharp() {
    if (_sharpModule !== null) return _sharpModule || null;
    try {
        const mod = await import('sharp');
        _sharpModule = mod.default || mod;
    } catch {
        _sharpModule = false;
    }
    return _sharpModule || null;
}

import { createUtilityAuth } from '../utils/utilityAuth.js';

export default function createRouter(deps) {
    const router = express.Router();
    const utilityAuth = createUtilityAuth(deps.requireAuth);
    const {
        storage,
        BUCKET_NAME,
        MARKETING_BUCKET,
        supabase,
        supabaseAdmin,
        storageService,
        audioService,
        workspaceService,
        geminiService,
        saveLocalAsset,
        requireAuth
    } = deps;

    // Image/Video proxy — fetches R2/GCS/Supabase remote assets server-side and returns with CORS + Range headers
    router.get('/proxy-image', async (req, res) => {
        const abortController = new AbortController();
        let nodeStream = null;

        // CORS headers — always required so browser receives valid responses (including errors)
        res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges, ETag');

        // Ensure compression middleware does not touch streaming media or partial content
        res.setHeader('x-no-compression', '1');

        // Handle client abort / disconnect (e.g. video scrub, seek, unmount)
        res.on('close', () => {
            abortController.abort();
            if (nodeStream && !nodeStream.destroyed) {
                try { nodeStream.destroy(); } catch (_) {}
            }
        });

        try {
            let { url } = req.query;
            if (!url) {
                return res.status(400).json({ error: 'url parameter is required' });
            }

            // Unwrap any accidentally nested proxy URLs
            while (typeof url === 'string' && url.includes('/api/proxy-image?url=')) {
                try {
                    const match = url.match(/proxy-image\?url=([^&]+)/);
                    if (match && match[1]) {
                        url = decodeURIComponent(match[1]);
                    } else {
                        break;
                    }
                } catch (_) {
                    break;
                }
            }

            // Remap legacy or DNS-unresolvable R2 dev domain to the custom CDN domain cdn.zerolens.in
            if (typeof url === 'string') {
                url = url.replace(/pub-05a4fe33e706492e8d437c36f9a8aa94\.r2\.dev/g, 'cdn.zerolens.in');
            }

            // Secure validation to prevent SSRF
            const parsedUrl = await validateProxyUrl(url);
            const finalUrl = parsedUrl.toString();

            // Fast-path direct R2 attachment downloads: redirect straight to a presigned R2 URL
            // with Content-Disposition: attachment so large videos (30-200+ MB) bypass Cloud Run's
            // 32 MiB HTTP response limit and start downloading immediately in the browser.
            const downloadFilename = req.query.download;
            if (
                downloadFilename &&
                parsedUrl.hostname === 'cdn.zerolens.in' &&
                typeof storageService?.getR2SignedDownloadUrl === 'function'
            ) {
                try {
                    const r2Key = decodeURIComponent(parsedUrl.pathname.replace(/^\/+/, ''));
                    const signedUrl = await storageService.getR2SignedDownloadUrl(r2Key, String(downloadFilename));
                    if (signedUrl) {
                        res.setHeader('Cache-Control', 'no-store');
                        return res.redirect(302, signedUrl);
                    }
                } catch (signErr) {
                    console.warn('[PROXY-IMAGE] Presigned R2 download fallback to stream:', signErr?.message || signErr);
                }
            }

            // Detect video by extension (needs Range + streaming support) unless explicitly requested as image
            const isImageParam = req.query.as === 'image' || req.query.type === 'image' || req.query.format === 'image';
            const isVideo = !isImageParam && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(finalUrl);
            const rangeHeader = req.headers['range'];

            // Forward Range and caching headers to upstream if present
            const upstreamHeaders = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ZerolensProxy/1.0',
                'Accept': '*/*'
            };
            if (rangeHeader) upstreamHeaders['Range'] = rangeHeader;
            if (req.headers['if-range']) upstreamHeaders['If-Range'] = req.headers['if-range'];
            if (req.headers['if-none-match']) upstreamHeaders['If-None-Match'] = req.headers['if-none-match'];

            let upstream;
            let lastErr;
            for (let attempt = 1; attempt <= 3; attempt++) {
                try {
                    upstream = await fetchAllowedProxyResponse(finalUrl, {
                        headers: upstreamHeaders,
                        maxBytes: 200 * 1024 * 1024,
                        signal: abortController.signal
                    });
                    if (upstream.ok || upstream.status === 206 || upstream.status === 304) {
                        break;
                    }
                    if (attempt < 3) await new Promise(r => setTimeout(r, 400));
                } catch (err) {
                    lastErr = err;
                    if (abortController.signal.aborted) return;
                    if (attempt < 3) await new Promise(r => setTimeout(r, 400));
                }
            }

            if (!upstream || (!upstream.ok && upstream.status !== 206 && upstream.status !== 304)) {
                if (res.writableEnded || res.headersSent) return;
                const status = upstream ? upstream.status : (lastErr?.status || 500);
                const statusText = upstream ? upstream.statusText : (lastErr ? lastErr.message : 'Unknown proxy fetch error');
                console.error(`[Proxy Error]: Failed to fetch ${finalUrl} after 3 attempts. Status: ${status}, Error: ${statusText}`);
                return res.status(status).json({ error: `Upstream error: ${statusText}` });
            }

            const ct = upstream.headers.get('content-type') || (isVideo ? 'video/mp4' : 'application/octet-stream');
            assertSafeMediaContentType(ct);
            res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
            res.setHeader('Content-Type', ct);

            // Force download if requested via query parameter
            if (downloadFilename) {
                const encodedFilename = encodeURIComponent(downloadFilename);
                res.setHeader('Content-Disposition', `attachment; filename="${encodedFilename}"; filename*=UTF-8''${encodedFilename}`);
            }

            if (isVideo || rangeHeader) {
                // ✅ Video streaming: Chrome requires Accept-Ranges + Content-Length to seek without ERR_CACHE_OPERATION_NOT_SUPPORTED
                res.setHeader('Accept-Ranges', 'bytes');
                const cl = upstream.headers.get('content-length');
                if (cl) res.setHeader('Content-Length', cl);
                const cr = upstream.headers.get('content-range');
                if (cr) res.setHeader('Content-Range', cr);
                const etag = upstream.headers.get('etag');
                if (etag) res.setHeader('ETag', etag);
                // MUST be no-store / no-cache to avoid Chrome ERR_CACHE_OPERATION_NOT_SUPPORTED on sparse media cache
                res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
                res.status(upstream.status === 206 ? 206 : 200);

                // Stream directly — handle both Node.js streams and Web ReadableStreams
                if (upstream.body) {
                    if (typeof upstream.body.pipe === 'function') {
                        nodeStream = upstream.body;
                    } else {
                        const { Readable } = await import('stream');
                        nodeStream = Readable.fromWeb(upstream.body);
                    }

                    nodeStream.on('error', () => {
                        if (!res.writableEnded) {
                            try { res.destroy(); } catch (_) {}
                        }
                    });

                    const sourceStream = nodeStream;
                    const limitedStream = sourceStream.pipe(createProxyByteLimit(200 * 1024 * 1024));
                    limitedStream.on('error', () => {
                        abortController.abort();
                        sourceStream.destroy();
                        if (!res.writableEnded) res.destroy();
                    });
                    nodeStream = limitedStream;
                    limitedStream.pipe(res);
                } else {
                    res.end();
                }
            } else {
                // Images / small assets — buffer and send
                const rawBuffer = await readProxyBody(upstream);

                // Auto-detect image MIME type from binary signature if Content-Type was octet-stream or video/mp4
                let finalCt = ct;
                if (rawBuffer.length >= 8) {
                    if (rawBuffer[0] === 0x89 && rawBuffer[1] === 0x50 && rawBuffer[2] === 0x4e && rawBuffer[3] === 0x47) {
                        finalCt = 'image/png';
                    } else if (rawBuffer[0] === 0xff && rawBuffer[1] === 0xd8 && rawBuffer[2] === 0xff) {
                        finalCt = 'image/jpeg';
                    } else if (rawBuffer[0] === 0x52 && rawBuffer[1] === 0x49 && rawBuffer[2] === 0x46 && rawBuffer[3] === 0x46) {
                        finalCt = 'image/webp';
                    } else if (isImageParam && !finalCt.startsWith('image/')) {
                        finalCt = 'image/png';
                    }
                }

                let outputBuffer = rawBuffer;
                const reqWidth = Number(req.query.w);
                const reqQuality = Math.max(40, Math.min(92, Math.round(Number(req.query.q) || 76)));
                const targetWidth = Number.isFinite(reqWidth) && reqWidth > 0
                    ? Math.max(64, Math.min(1600, Math.round(reqWidth)))
                    : 0;

                // Optional lightweight thumbnail resize for galleries & MCP previews (never applied to ?download=)
                if (
                    targetWidth > 0 &&
                    !downloadFilename &&
                    finalCt.startsWith('image/') &&
                    !finalCt.includes('svg') &&
                    !finalCt.includes('gif')
                ) {
                    try {
                        const sharp = await getSharp();
                        if (sharp) {
                            const useJpeg = req.query.format === 'jpeg' || req.query.format === 'jpg';
                            const pipeline = sharp(rawBuffer, { failOn: 'none' })
                                .rotate()
                                .resize({ width: targetWidth, withoutEnlargement: true });
                            outputBuffer = useJpeg
                                ? await pipeline.jpeg({ quality: reqQuality, mozjpeg: true }).toBuffer()
                                : await pipeline.webp({ quality: reqQuality, effort: 2 }).toBuffer();
                            finalCt = useJpeg ? 'image/jpeg' : 'image/webp';
                        }
                    } catch (thumbErr) {
                        console.warn('[PROXY-IMAGE] Thumbnail resize fallback to original:', thumbErr?.message || thumbErr);
                        outputBuffer = rawBuffer;
                    }
                }

                const etag = `"${createHash('sha1').update(outputBuffer).digest('hex').slice(0, 16)}"`;
                res.setHeader('ETag', etag);
                if (req.headers['if-none-match'] === etag) {
                    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
                    return res.status(304).end();
                }

                res.setHeader('Content-Type', finalCt);
                res.setHeader('Cache-Control', targetWidth > 0 ? 'public, max-age=31536000, immutable' : 'public, max-age=86400');
                res.status(upstream.status).send(outputBuffer);
            }
        } catch (err) {
            if (abortController.signal.aborted || res.writableEnded) return;
            console.error('[PROXY-IMAGE]', err.message);
            if (!res.headersSent) {
                res.status(err.status || 500).json({ error: err.message });
            }
        }
    });

    // Save Asset (Universal for Image/Video, Local/Remote)
    router.post('/save-asset', async (req, res) => {
        try {
            const user = await requireAuth(req);
            if (!req.body || typeof req.body !== 'object') {
                return res.status(400).json({ error: "Invalid request: missing JSON body or Content-Type header." });
            }

            const imageData = req.body.imageData || req.body.url || req.body.imageUrl;
            const userId = storageUserId(req.body, user);
            const type = req.body.type || 'image';
            assertOrdinaryAssetType(type);
            const fileName = storageSegment(req.body.fileName || `asset_${Date.now()}.png`, 'filename', { filename: true });
            
            const aspect = req.body.aspect || req.body.aspectRatio || req.body.aspect_ratio || '16:9';
            const prompt = req.body.prompt || req.body.promptText || '';
            const engine = req.body.engine || req.body.model || '';
            const projectId = req.body.projectId || req.body.metadata?.projectId || 'default';
            const isGrid = !!req.body.isGrid;
            const extraMetadata = {
                ...(req.body.metadata && typeof req.body.metadata === 'object' ? req.body.metadata : {}),
                ...(isGrid ? { isGrid: true } : {}),
                projectId
            };
            
            if (typeof imageData !== "string" || !imageData) throw new Error("No asset data provided");
            if (!/^(?:https?:\/\/|data:)/.test(imageData) && !isLocalAssetUrl(imageData)) throw Object.assign(new Error("Unsupported asset source"), { status: 400 });

            if (/^https?:\/\//.test(imageData) || isLocalAssetUrl(imageData)) {
                if (!isLocalAssetUrl(imageData)) validateStoredAssetUrl(imageData);
                const isGCS = imageData.startsWith('https://storage.googleapis.com/');
                console.log(`[SAVE-ASSET] ${isGCS ? 'GCS' : 'Public'} URL detected, saving to DB only`);
                
                const name = fileName || `asset_${Date.now()}`;
                let dbInsertedId = `asset_${Date.now()}`;
                
                // Save locally to local_assets.json
                saveLocalAsset({
                    name: fileName || `asset_${Date.now()}`,
                    type: type,
                    url: imageData,
                    user_id: userId || 'local_user',
                    aspect: aspect,
                    metadata: { aspect, ...extraMetadata, projectId },
                    prompt,
                    engine
                });

                const dbClient = supabaseAdmin || supabase;
                if (dbClient && isValidUuid(userId)) {
                    console.log(`[DB-SAVE] Attempting insert for User: ${userId}, Type: ${type}`);
                    
                    const { data: insertedData, error: dbError } = await dbClient.from('assets').insert([{
                        name: fileName || `asset_${Date.now()}`,
                        type: type,
                        url: imageData,
                        user_id: userId,
                        created_at: new Date().toISOString(),
                        metadata: { aspect, engine, prompt, ...extraMetadata, projectId }
                    }]).select();

                    if (dbError) {
                        console.error("CRITICAL DATABASE ERROR:", dbError.message, dbError.details);
                        return res.status(500).json({ success: false, error: dbError.message });
                    }
                    
                    console.log('[DB-INSERT_SUCCESS] ✅ Asset Saved to DB');
                    dbInsertedId = insertedData[0].id;
                }

                return res.json({
                    success: true,
                    path: imageData,
                    url: imageData,
                    id: dbInsertedId,
                    name
                });
            }

            let publicUrl = imageData; 
            const ext = type === 'video' ? 'mp4' : type === 'audio' ? 'mp3' : 'png';
            const mimeType = type === 'video' ? 'video/mp4' : type === 'audio' ? 'audio/mpeg' : 'image/png';
            const name = fileName || `gen_${userId || 'anon'}_${Date.now()}.${ext}`;
            // Reference uploads (ref_, upload_) go to /uploads/ so gallery filters exclude them
            const isRefUpload = name.startsWith('ref_') || name.startsWith('upload_');
            let gcsPath = `users/${userId || 'anon'}/${isRefUpload ? 'uploads' : 'generated'}/${name}`;

            if (imageData.startsWith('data:')) {
                const base64Str = imageData.split(',')[1];
                const buffer = Buffer.from(base64Str, 'base64');
                
                try {
                    const gcsUrl = await storageService.uploadToGCS(buffer, gcsPath, mimeType);
                    if (gcsUrl) {
                        publicUrl = gcsUrl;
                        console.log(`[STORAGE] Uploaded ${type} to GCS: ${publicUrl}`);
                    }
                } catch (gcsErr) {
                    console.error(`[SERVER] GCS Upload failed:`, gcsErr.message);
                    throw gcsErr;
                }
            }

            // Reference uploads are NOT gallery items — skip local_assets.json save
            if (!isRefUpload) {
                saveLocalAsset({
                    name,
                    type,
                    url: publicUrl,
                    user_id: userId || 'local_user',
                    aspect: aspect,
                    metadata: { aspect, ...extraMetadata },
                    prompt,
                    engine
                });
            }

            let insertedId = `asset_${Date.now()}`;
            const dbClient = supabaseAdmin || supabase;
            if (dbClient && isValidUuid(userId)) {
                const dbType = type;
                const finalMetadata = { aspect, engine, prompt, ...extraMetadata };
                if (isRefUpload) {
                    finalMetadata.isReferenceUpload = true;
                }
                const { data: dbData, error: dbError } = await dbClient
                    .from('assets')
                    .insert([{
                        name,
                        type: dbType,
                        url: publicUrl,
                        user_id: userId,
                        created_at: new Date().toISOString(),
                        metadata: finalMetadata
                    }])
                    .select();
                if (dbError) {
                    console.error("❌ [SERVER] Supabase DB Insert Error:", dbError.message, dbError.details);
                } else if (dbData && dbData.length > 0) {
                    insertedId = dbData[0].id;
                    console.log(`✅ [GCS-DB-SAVE] Success:`, insertedId);
                }
            }

            res.json({ success: true, path: gcsPath, url: publicUrl, id: insertedId });
        } catch (err) {
            console.error('[BACKEND_SAVE_ERROR]:', err);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    // Proxy TTS
    router.post('/proxy/tts', utilityAuth, async (req, res) => {
        try {
            const { text, voiceId } = req.body;
            if (!text) throw new Error('No text provided');

            console.log(`[SERVER] Synthesizing speech via Gemini Engine for: ${voiceId}`);
            const audioData = await geminiService.synthesizeSpeech(text, voiceId);

            if (audioData) {
                return res.json({ audioContent: audioData });
            }

            throw new Error('Speech synthesis failed');
        } catch (error) {
            console.error('TTS Proxy Error:', error);
            res.status(500).json({ error: error.message });
        }
    });

    // Proxy STT
    router.post('/proxy/stt', utilityAuth, async (req, res) => {
        try {
            const { audio } = req.body;
            if (!audio) throw new Error('No audio data provided');
            const result = await audioService.transcribeSpeech(audio);
            if (!result.success) throw new Error(result.error);
            res.json({ transcription: result.transcription });
        } catch (error) {
            console.error('STT Proxy Error:', error);
            res.status(500).json({ error: error.message });
        }
    });

    // Workspace Script Import
    router.post('/workspace/import-doc', utilityAuth, async (req, res) => {
        try {
            const { docId } = req.body;
            if (!docId) throw new Error('No Doc ID provided');
            const result = await workspaceService.parseGoogleDocScript(docId);
            if (!result) throw new Error('Failed to parse Google Doc');
            res.json(result);
        } catch (error) {
            console.error('Workspace Import Error:', error);
            res.status(500).json({ error: error.message });
        }
    });

    // Upload asset
    router.post('/upload-asset', async (req, res) => {
        try {
            const user = await requireAuth(req);
            const userId = storageUserId(req.body, user);
            const image = req.body.image || req.body.data || req.body.imageData;
            const { type = 'image', filename, folder } = req.body;
            assertOrdinaryAssetType(type);
            if (!image) throw new Error("No image data provided");

            const mimeMatch = image.match(/^data:(image\/[a-zA-Z+.-]+|video\/[a-zA-Z0-9.+-]+|audio\/[a-zA-Z0-9.+-]+);base64,/);
            const mimeType = mimeMatch ? mimeMatch[1] : (type === 'video' ? 'video/mp4' : type === 'audio' ? 'audio/mpeg' : 'image/png');
            assertSafeMediaContentType(mimeType);
            const ext = type === 'audio' && mimeType === 'audio/mpeg' ? 'mp3' : mimeType.split('/')[1] || (type === 'video' ? 'mp4' : type === 'audio' ? 'mp3' : 'png');
            
            const aspect = req.body.aspect || req.body.aspectRatio || req.body.aspect_ratio || '16:9';

            const base64Str = image.split(',')[1] || image;
            const buffer = Buffer.from(base64Str, 'base64');

            // Determine if this is a reference upload or a generated asset
            const isRefUpload = folder === 'reference' || folder === 'uploads';
            const namePrefix = isRefUpload ? 'ref_' : 'gen_';
            const name = storageSegment(filename || `${namePrefix}${Date.now()}.${ext}`, 'filename', { filename: true });
            const storagePath = storageSegment(isRefUpload ? 'uploads' : (folder || 'generated'), 'folder');
            const filePath = `users/${userId || 'anon'}/${storagePath}/${name}`;
            const dbType = isRefUpload ? 'reference_upload' : type;
            const pipelineC = req.body.pipeline === 'pipeline-c';
            const storyId = pipelineC && req.body.storyId ? storageSegment(String(req.body.storyId), 'story ID') : undefined;
            const referenceType = ['character', 'location', 'product'].includes(req.body.referenceType) ? req.body.referenceType : undefined;
            const metadata = {
                aspect,
                folder: storagePath,
                ...(pipelineC ? { projectId: 'z3d-style', project_id: 'z3d-style', pipeline: 'pipeline-c', mediaType: mimeType, assetRole: String(req.body.assetRole || (isRefUpload ? 'reference-upload' : 'generated')).slice(0, 80), assetTitle: String(req.body.assetTitle || name).slice(0, 200) } : {}),
                ...(storyId ? { storyId } : {}),
                ...(referenceType ? { referenceType } : {}),
                ...(typeof req.body.referenceTarget === 'string' ? { referenceTarget: req.body.referenceTarget.slice(0, 120) } : {}),
                ...(typeof req.body.characterId === 'string' ? { characterId: req.body.characterId.slice(0, 120) } : {}),
                ...(typeof req.body.locationId === 'string' ? { locationId: req.body.locationId.slice(0, 120) } : {}),
            };

            const publicUrl = pipelineC
                ? await storageService.uploadToR2(buffer, filePath, mimeType)
                : await storageService.uploadToGCS(buffer, filePath, mimeType, BUCKET_NAME);
            if (pipelineC && !/^https:\/\//i.test(publicUrl)) throw Object.assign(new Error('Pipeline C upload did not reach durable remote storage.'), { status: 503 });
            
            // Only save generated assets to local_assets.json (not reference uploads)
            if (!isRefUpload) {
                saveLocalAsset({
                    name,
                    type,
                    url: publicUrl,
                    user_id: userId || 'local_user',
                    aspect: aspect,
                        metadata
                });
            }

            // Save to assets database table in Supabase
            const dbClient = supabaseAdmin || supabase;
            if (dbClient && isValidUuid(userId)) {
                try {
                    await dbClient.from('assets').insert([{
                        name,
                        type: dbType,
                        url: publicUrl,
                        user_id: userId,
                        created_at: new Date().toISOString(),
                        metadata
                    }]);
                    console.log(`[UPLOAD-ASSET] Saved ${dbType} to DB for user ${userId}`);
                } catch (dbErr) {
                    console.warn('[UPLOAD-ASSET] DB insert failed:', dbErr.message);
                }
            }

            res.json({ success: true, url: publicUrl, path: filePath });
        } catch (err) {
            console.error('[UPLOAD-ASSET-ERR]', err.message);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    // Proxy asset
    router.get('/proxy/asset', async (req, res) => {
        try {
            const user = await requireAuth(req);
            const { path: assetPath, bucket: targetBucket } = req.query;
            if (!assetPath) return res.status(400).send("path is required");
            
            if ((targetBucket && targetBucket !== BUCKET_NAME) || typeof assetPath !== 'string' || !assetPath.startsWith(`users/${user.id}/`) || assetPath.split('/').some(p => p === '..' || p === '.') || assetPath.includes('\\')) {
                return res.status(403).send('Asset access denied');
            }
            const activeBucket = BUCKET_NAME;
            const file = storage.bucket(activeBucket).file(assetPath);
            const [exists] = await file.exists();
            
            if (!exists) {
                return res.status(404).send(`Asset ${assetPath} not found in ${activeBucket}`);
            }

            const [metadata] = await file.getMetadata();
            assertSafeMediaContentType(metadata.contentType || 'application/octet-stream');
            res.set({
                'Content-Type': metadata.contentType || 'application/octet-stream',
                'Access-Control-Allow-Origin': '*',
                'Cache-Control': 'private, no-store',
                'Content-Security-Policy': "default-src 'none'; sandbox",
            });

            const stream = file.createReadStream();
            stream.on('error', (streamErr) => {
                console.error('[PROXY-STREAM-ERR]', streamErr.message);
                if (!res.headersSent) res.status(500).send(streamErr.message);
            });
            stream.pipe(res);
        } catch (err) {
            console.error('[PROXY-ERR]', err.message);
            res.status(err.status || 500).send(err.message);
        }
    });

    return router;
}
