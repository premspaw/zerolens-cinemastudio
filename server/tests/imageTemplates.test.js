import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import createRemixRouter from '../routes/remixRoutes.js';

const adminUser = { id: '11111111-1111-4111-8111-111111111111' };

async function withRouter(router, fn) {
  const app = express();
  app.use(express.json());
  app.use('/api/remix', router);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    await fn(`http://127.0.0.1:${server.address().port}/api/remix`);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

test('image templates upload, save with default_model & reference_images, and coexist with video templates', async () => {
  const remixTableRows = [
    {
      id: 'vid_1',
      title: 'Viral Video 1',
      video_url: 'https://cdn.zerolens.in/templates/v1.mp4',
      category: 'trending',
      aspect_ratio: '9:16',
      duration: '5s',
    },
  ];
  const assetsRows = [];
  const uploadedPaths = [];

  const supabaseAdmin = {
    from(table) {
      if (table === 'profiles') {
        return {
          select() {
            return {
              eq() {
                return {
                  single: async () => ({ data: { role: 'admin' } }),
                };
              },
            };
          },
        };
      }
      if (table === 'remix_templates') {
        return {
          select() {
            return {
              order: async () => ({ data: remixTableRows, error: null }),
            };
          },
          delete() {
            return {
              eq() {
                return this;
              },
              then(resolve) {
                resolve({});
              },
            };
          },
        };
      }
      if (table === 'assets') {
        return {
          select() {
            return {
              eq() {
                return {
                  order: async () => ({ data: assetsRows, error: null }),
                };
              },
            };
          },
          insert: async (rows) => {
            assetsRows.push(...rows);
            return { error: null };
          },
          delete() {
            const filters = [];
            return {
              eq(k, v) {
                filters.push([k, v]);
                return this;
              },
              then(resolve) {
                const idFilter = filters.find(([k]) => k === 'id')?.[1];
                const idx = assetsRows.findIndex((r) => r.id === idFilter);
                if (idx >= 0) assetsRows.splice(idx, 1);
                resolve({});
              },
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };

  const router = createRemixRouter({
    requireAuth: async () => adminUser,
    supabaseAdmin,
    storageService: {
      uploadToGCS: async (_buffer, key, mimeType) => {
        uploadedPaths.push({ key, mimeType });
        return `https://cdn.zerolens.in/${key}`;
      },
    },
  });

  await withRouter(router, async (base) => {
    // 1. Upload an image template asset via base64 JSON
    const uploadRes = await fetch(`${base}/templates/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      }),
    });
    assert.equal(uploadRes.status, 200);
    const uploadJson = await uploadRes.json();
    assert.equal(uploadJson.success, true);
    assert.equal(uploadJson.media_type, 'image');
    assert.match(uploadJson.url, /^https:\/\/cdn\.zerolens\.in\/templates\/images\/template_.*\.png$/);

    // 2. Reject unsafe SVG uploads
    const badRes = await fetch(`${base}/templates/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      }),
    });
    assert.equal(badRes.status, 400);

    // 3. Create an image template with default_model & reference_images
    const createRes = await fetch(`${base}/templates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'img_tpl_1',
        title: 'Editorial Neon Portrait',
        media_type: 'image',
        image_url: uploadJson.url,
        category: 'trending',
        prompt: 'Place subject in neon cyberpunk rain',
        default_model: 'gpt-image-2.5-sunburst',
        use_template_as_reference: true,
        reference_images: ['https://cdn.zerolens.in/templates/images/extra1.png'],
      }),
    });
    assert.equal(createRes.status, 200);
    const created = await createRes.json();
    assert.equal(created.success, true);
    assert.equal(created.template.media_type, 'image');
    assert.equal(created.template.default_model, 'gpt-image-2.5-sunburst');
    assert.equal(created.template.use_template_as_reference, true);
    assert.deepEqual(created.template.reference_images, [
      'https://cdn.zerolens.in/templates/images/extra1.png',
    ]);

    // 4. GET /templates returns BOTH the existing video template AND the new image template
    const listRes = await fetch(`${base}/templates`);
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.equal(listJson.success, true);

    const videoItem = listJson.templates.find((t) => t.id === 'vid_1');
    const imageItem = listJson.templates.find((t) => t.id === 'img_tpl_1');
    assert.ok(videoItem, 'video template should be returned');
    assert.equal(videoItem.media_type, 'video');
    assert.ok(imageItem, 'image template from assets table should be returned even when remix_templates is non-empty');
    assert.equal(imageItem.media_type, 'image');
    assert.equal(imageItem.default_model, 'gpt-image-2.5-sunburst');
    assert.equal(imageItem.image_url, uploadJson.url);
    assert.deepEqual(imageItem.reference_images, [
      'https://cdn.zerolens.in/templates/images/extra1.png',
    ]);
  });
});

test('template uploads route directly to uploadToR2 folders, clean up on delete, and ugc-templates map DB columns', async () => {
  const r2Uploads = [];
  const deletedKeys = [];
  const ugcRows = [];
  const remixRows = [];

  const supabaseAdmin = {
    from(table) {
      if (table === 'profiles') {
        return {
          select: () => ({ eq: () => ({ single: async () => ({ data: { role: 'admin' } }) }) }),
        };
      }
      if (table === 'remix_templates') {
        return {
          select: () => ({
            eq: (_k, id) => ({
              maybeSingle: async () => ({ data: remixRows.find((r) => r.id === id) || null, error: null }),
            }),
            order: async () => ({ data: remixRows, error: null }),
          }),
          insert: async (rows) => {
            remixRows.push(...rows);
            return { error: null };
          },
          delete: () => ({
            eq: (_k, id) => {
              const idx = remixRows.findIndex((r) => r.id === id);
              if (idx >= 0) remixRows.splice(idx, 1);
              return Promise.resolve({});
            },
          }),
        };
      }
      if (table === 'assets') {
        return {
          select: () => ({ eq: () => ({ order: async () => ({ data: [], error: null }) }) }),
          delete: () => ({ eq: () => ({ eq: () => Promise.resolve({}) }) }),
        };
      }
      if (table === 'ugc_scene_templates') {
        return {
          select: () => ({
            order: async () => ({ data: ugcRows, error: null }),
            eq: (_k, id) => ({
              maybeSingle: async () => ({ data: ugcRows.find((r) => r.id === id) || null, error: null }),
            }),
          }),
          insert: (rows) => ({
            select: () => ({
              single: async () => {
                const inserted = { id: 'ugc_row_1', created_at: new Date().toISOString(), ...rows[0] };
                ugcRows.unshift(inserted);
                return { data: inserted, error: null };
              },
            }),
          }),
          delete: () => ({
            eq: (_k, id) => {
              const idx = ugcRows.findIndex((r) => r.id === id);
              if (idx >= 0) ugcRows.splice(idx, 1);
              return Promise.resolve({ error: null });
            },
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };

  const router = createRemixRouter({
    requireAuth: async () => adminUser,
    supabaseAdmin,
    storageService: {
      uploadToR2: async (_buf, key, mime) => {
        r2Uploads.push({ key, mime });
        return `https://cdn.zerolens.in/${key}`;
      },
      uploadToGCS: async () => {
        throw new Error('Should prefer uploadToR2 when available');
      },
      deleteAssetFromStorage: async (key) => {
        deletedKeys.push(key);
        return true;
      },
    },
  });

  await withRouter(router, async (base) => {
    const vidForm = new FormData();
    vidForm.append('file', new Blob([Uint8Array.from([0, 0, 0, 24])], { type: 'video/mp4' }), 'clip.mp4');
    const vidRes = await fetch(`${base}/templates/upload`, { method: 'POST', body: vidForm });
    assert.equal(vidRes.status, 200);
    const vidJson = await vidRes.json();
    assert.equal(vidJson.storage, 'r2');
    assert.match(vidJson.path, /^templates\/videos\/template_.*\.mp4$/);

    const thumbForm = new FormData();
    thumbForm.append('folder', 'thumbnail');
    thumbForm.append('file', new Blob([Uint8Array.from([1, 2, 3])], { type: 'image/jpeg' }), 'poster.jpg');
    const thumbRes = await fetch(`${base}/templates/upload`, { method: 'POST', body: thumbForm });
    assert.equal(thumbRes.status, 200);
    const thumbJson = await thumbRes.json();
    assert.match(thumbJson.path, /^templates\/thumbnails\/template_.*\.jpg$/);

    const saveRes = await fetch(`${base}/templates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'vid_r2_1',
        title: 'Dance Video',
        media_type: 'video',
        video_url: vidJson.url,
        thumbnail_url: thumbJson.url,
      }),
    });
    assert.equal(saveRes.status, 200);

    const delRes = await fetch(`${base}/templates/vid_r2_1`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);
    assert.ok(deletedKeys.includes(vidJson.path));
    assert.ok(deletedKeys.includes(thumbJson.path));

    const ugcForm = new FormData();
    ugcForm.append('folder', 'ugc');
    ugcForm.append('file', new Blob([Uint8Array.from([4, 5, 6])], { type: 'image/png' }), 'scene.png');
    const ugcUpRes = await fetch(`${base}/templates/upload`, { method: 'POST', body: ugcForm });
    assert.equal(ugcUpRes.status, 200);
    const ugcUpJson = await ugcUpRes.json();
    assert.match(ugcUpJson.path, /^templates\/ugc\/template_.*\.png$/);

    const ugcCreate = await fetch(`${base}/ugc-templates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Cafe Morning', scene_context: 'Cafe', prompt: 'Warm morning light', img: ugcUpJson.url }),
    });
    assert.equal(ugcCreate.status, 200);
    const ugcCreatedJson = await ugcCreate.json();
    assert.equal(ugcCreatedJson.template.title, 'Cafe Morning');
    assert.equal(ugcCreatedJson.template.img, ugcUpJson.url);

    const ugcList = await fetch(`${base}/ugc-templates`);
    assert.equal(ugcList.status, 200);
    const ugcListJson = await ugcList.json();
    assert.equal(ugcListJson.templates.length, 1);

    const ugcDel = await fetch(`${base}/ugc-templates/ugc_row_1`, { method: 'DELETE' });
    assert.equal(ugcDel.status, 200);
    assert.ok(deletedKeys.includes(ugcUpJson.path));
    assert.equal(r2Uploads.length, 3);
  });
});

