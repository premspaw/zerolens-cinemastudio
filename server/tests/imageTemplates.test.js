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

