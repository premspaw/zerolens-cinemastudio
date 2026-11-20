import { randomUUID } from 'node:crypto';

const PART_BYTES = 8 * 1024 ** 2;
const MAX_BYTES = 512 * 1024 ** 2;
const formats = new Map([['video/mp4', 'mp4'], ['video/webm', 'webm'], ['video/quicktime', 'mov'], ['video/x-matroska', 'mkv']]);
const fail = (status, message) => Object.assign(new Error(message), { status });
const sizeOf = (total, number) => Math.min(PART_BYTES, total - (number - 1) * PART_BYTES);

const VALID_PACES = new Set(['fast', 'normal', 'slow']);
const normalizePace = (val) => (VALID_PACES.has(val) ? val : undefined);
const normalizeTemplate = (val) =>
  typeof val === 'string' && /^[a-zA-Z0-9_-]{2,40}$/.test(val.trim()) ? val.trim() : undefined;

export function mountMobileTakeUpload(router, { known, getSession, updateSession, storage }) {
  const active = new Set();
  function route(action, handler) {
    router.post('/mobile-director/take/' + action, known, async (req, res) => {
      const sid = req.recordSession;
      if (active.has(sid)) return res.status(409).json({ error: 'This take is being updated. Retry in a moment.' });
      active.add(sid);
      try {
        res.set('Cache-Control', 'no-store');
        const session = getSession(sid);
        if (session.hasVideo) {
          if (session.takeNonce && session.takeNonce !== req.body?.nonce) throw fail(409, 'A different take already completed this session.');
          return res.json({ complete: true, privateTake: session.takeStorage === 'r2' });
        }
        if (!storage?.isReelsPrivateR2Configured?.() || !session.creatorId) {
          return res.json({ legacy: true, maxBytes: 100 * 1024 ** 2 });
        }
        await handler(req.body || {}, session, sid, res);
      } catch (err) {
        const status = err.status || 502;
        res.status(status).json({ error: err.status ? err.message : 'Private recording storage is unavailable. Retry sending this take.' });
      } finally {
        active.delete(sid);
      }
    });
  }

  route('prepare', async (body, session, sid, res) => {
    const { size, type, nonce, duration, cuttingPace, templateId } = body;
    if (!Number.isSafeInteger(size) || size < 1 || size > MAX_BYTES) throw fail(413, 'Recording must be between 1 byte and 512 MiB.');
    if (!formats.has(type) || typeof nonce !== 'string' || !/^[a-f0-9-]{36}$/i.test(nonce)) throw fail(400, 'Invalid phone recording.');
    const safePace = normalizePace(cuttingPace);
    const safeTemplate = normalizeTemplate(templateId);
    if (safePace || safeTemplate) {
      updateSession(sid, {
        ...(safePace ? { cuttingPace: safePace } : {}),
        ...(safeTemplate ? { templateId: safeTemplate } : {}),
      });
    }
    let upload = session.phoneUpload;
    if (upload && upload.nonce === nonce && (upload.size !== size || upload.type !== type)) throw fail(409, 'Recording changed. Start a new take.');
    if (!upload || upload.nonce !== nonce) {
      if (upload) await storage.abortPhoneMultipart(upload);
      const key = 'zeroedits/uploads/phone/' + randomUUID() + '.' + formats.get(type);
      upload = { key, uploadId: await storage.startPhoneMultipart(key, type), type, size, nonce,
        duration: Math.min(3600, Math.max(1, Number(duration) || 1)) };
      updateSession(sid, { phoneUpload: upload });
    }
    const isNoSuchUpload = (e) => e?.name === 'NoSuchUpload' || e?.Code === 'NoSuchUpload' || e?.$metadata?.httpStatusCode === 404;
    let parts;
    try {
      parts = await storage.listPhoneParts(upload);
    } catch (err) {
      if (!isNoSuchUpload(err)) throw err;
      // Completion may have succeeded before the session was updated.
      try {
        const head = await storage.headPrivateR2Object(upload.key);
        if (head.ContentLength === size) return confirm(upload, sid, res);
      } catch (headErr) {
        if (headErr.$metadata?.httpStatusCode !== 404 && headErr.name !== 'NotFound') throw headErr;
      }
      upload = { ...upload, uploadId: await storage.startPhoneMultipart(upload.key, type) };
      updateSession(sid, { phoneUpload: upload });
      parts = [];
    }
    const available = new Map(parts.map(part => [part.PartNumber, part.Size]));
    const urls = [];
    for (let number = 1; number <= Math.ceil(size / PART_BYTES); number++) {
      const bytes = sizeOf(size, number);
      if (available.get(number) !== bytes) {
        urls.push({ number, url: await storage.signPhonePart(upload, number, bytes) });
      }
    }
    res.json({ partBytes: PART_BYTES, missing: urls });
  });

  function confirm(upload, sid, res) {
    updateSession(sid, { hasVideo: true, status: 'completed', takeStorage: 'r2', takeNonce: upload.nonce,
      mediaKey: upload.key, phoneUpload: null, takeSeconds: upload.duration,
      videoType: upload.type, videoFileName: 'phone-take.' + formats.get(upload.type) });
    return res.json({ complete: true, privateTake: true });
  }

  route('finish', async (body, session, sid, res) => {
    const upload = session.phoneUpload;
    if (!upload || upload.nonce !== body.nonce) throw fail(409, 'This upload is no longer active.');
    const safePace = normalizePace(body?.cuttingPace);
    const safeTemplate = normalizeTemplate(body?.templateId);
    if (safePace || safeTemplate) {
      updateSession(sid, {
        ...(safePace ? { cuttingPace: safePace } : {}),
        ...(safeTemplate ? { templateId: safeTemplate } : {}),
      });
    }
    let rawParts;
    try {
      rawParts = await storage.listPhoneParts(upload);
    } catch (err) {
      if (err?.name === 'NoSuchUpload' || err?.Code === 'NoSuchUpload' || err?.$metadata?.httpStatusCode === 404) {
        try {
          const head = await storage.headPrivateR2Object(upload.key);
          if (head.ContentLength === upload.size) return confirm(upload, sid, res);
        } catch {}
      }
      throw err;
    }
    const parts = [...rawParts].sort((a, b) => a.PartNumber - b.PartNumber);
    if (parts.length !== Math.ceil(upload.size / PART_BYTES) || parts.some((part, i) =>
      part.PartNumber !== i + 1 || part.Size !== sizeOf(upload.size, i + 1) || !part.ETag)) {
      throw fail(409, 'Upload incomplete. Retry sending the recording.');
    }
    await storage.completePhoneMultipart(upload, parts.map(({ ETag, PartNumber }) => ({ ETag, PartNumber })));
    const head = await storage.headPrivateR2Object(upload.key);
    if (head.ContentLength !== upload.size) throw fail(502, 'Stored recording size did not match.');
    return confirm(upload, sid, res);
  });
}
