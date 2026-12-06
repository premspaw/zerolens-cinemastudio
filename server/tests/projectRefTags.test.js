import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAiWriterRefContext,
  buildNamedRefEntries,
  buildProjectRefMeta,
  compileKeyframeNamedPrompt,
  compileNamedRefPrompt,
  sanitizeRefTagName,
} from '../../src/components/cinemaStudio/utils/projectRefTags.js';

test('uses Project Box asset names as @tags and falls back to @imageN when unnamed or generic', () => {
  assert.equal(sanitizeRefTagName('Ram'), '@Ram');
  assert.equal(sanitizeRefTagName('Royal Palace'), '@Royal_Palace');
  assert.equal(sanitizeRefTagName('Reference Image'), null);
  assert.equal(sanitizeRefTagName('IMG_4021.png'), null);
  assert.equal(sanitizeRefTagName(''), null);

  const ramUrl = 'https://cdn.zerolens.in/ram.png';
  const palaceUrl = 'https://cdn.zerolens.in/palace.png';
  const uploadUrl = 'https://cdn.zerolens.in/upload.png';
  const ramSideUrl = 'https://cdn.zerolens.in/ram-side.png';

  const metaMap = {
    [ramUrl]: buildProjectRefMeta({ url: ramUrl, name: 'Ram', category: 'character' }),
    [palaceUrl]: buildProjectRefMeta({ url: palaceUrl, name: 'Royal Palace', category: 'location' }),
    [ramSideUrl]: buildProjectRefMeta({ url: ramSideUrl, name: 'Ram', category: 'character_sheet' }),
  };

  const entries = buildNamedRefEntries([ramUrl, palaceUrl, uploadUrl, ramSideUrl], metaMap);
  assert.deepEqual(
    entries.map((e) => ({ tag: e.tag, fallback: e.fallbackTag, role: e.roleLabel, isNamed: e.isNamed })),
    [
      { tag: '@Ram', fallback: '@image1', role: 'character', isNamed: true },
      { tag: '@Royal_Palace', fallback: '@image2', role: 'location', isNamed: true },
      { tag: '@image3', fallback: '@image3', role: 'reference', isNamed: false },
      { tag: '@Ram_2', fallback: '@image4', role: 'character', isNamed: true },
    ]
  );
});

test('compiles named @tags into semantic role + slot references for @image and Vivix/MAYA engines', () => {
  const ramUrl = 'https://cdn.zerolens.in/ram.png';
  const palaceUrl = 'https://cdn.zerolens.in/palace.png';
  const metaMap = {
    [ramUrl]: buildProjectRefMeta({ url: ramUrl, name: 'Ram', category: 'character' }),
    [palaceUrl]: buildProjectRefMeta({ url: palaceUrl, name: 'Royal Palace', category: 'location' }),
  };
  const entries = buildNamedRefEntries([ramUrl, palaceUrl], metaMap);

  const atImagePrompt = compileNamedRefPrompt('@Ram walks through @Royal_Palace at dusk.', entries, { mode: 'at_image' });
  assert.equal(
    atImagePrompt,
    '[References: @image1 = character "Ram"; @image2 = location "Royal Palace"] Ram (@image1) walks through Royal Palace (@image2) at dusk.'
  );

  const vivixPrompt = compileNamedRefPrompt('@Ram walks through @Royal_Palace at dusk.', entries, { mode: 'vivix' });
  assert.equal(
    vivixPrompt,
    '[References: reference image 1 = character "Ram"; reference image 2 = location "Royal Palace"] Ram (reference image 1) walks through Royal Palace (reference image 2) at dusk.'
  );

  const keyframePrompt = compileKeyframeNamedPrompt('@Ram enters @Royal_Palace', ramUrl, palaceUrl, metaMap);
  assert.equal(
    keyframePrompt,
    '[Keyframes: opening frame = character "Ram"; closing frame = location "Royal Palace"] Ram (the opening frame) enters Royal Palace (the closing frame)'
  );

  const aiCtx = buildAiWriterRefContext(entries);
  assert.match(aiCtx, /@Ram \(character: Ram\)/);
  assert.match(aiCtx, /@Royal_Palace \(location: Royal Palace\)/);
});

test('leaves prompts completely unchanged when no named Project Box assets are attached', () => {
  const entries = buildNamedRefEntries(['https://cdn.zerolens.in/raw1.png'], {});
  assert.equal(compileNamedRefPrompt('@image1 walks in the rain', entries), '@image1 walks in the rain');
});
