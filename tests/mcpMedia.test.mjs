import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMcpPrompts, getMcpServerUrl, MCP_UPLOAD_MB, uploadMcpMedia } from '../src/components/pages/mcpMedia.js';

import { filterShortcuts, templateChoices } from '../src/config/editShortcuts.js';
import { animationDraftPath, readAnimationDraft, ANIMATION_SECONDS } from '../src/config/animationTemplates.js';

const video = 'https://cdn.zerolens.in/uploads/clip.mp4';
const audio = 'https://cdn.zerolens.in/uploads/voice.mp3';

test('template examples and draft links keep the user brief and editor options intact', () => {
  const brief = 'A & B #1 + 2 ☕ (rain)\nThird scene?';
  assert.equal(templateChoices.length, 11);
  assert.equal(filterShortcuts(templateChoices, '/CLAY')[0].id, 'clay3d');
  for (const item of templateChoices) {
    assert.ok(item.text.includes(item.label) && item.draft.includes(item.label));
    assert.match(item.text, /approval/);
    for (const seconds of ANIMATION_SECONDS) {
      const url = new URL(animationDraftPath(item.id, brief, '16:9', seconds), 'https://zerolens.in');
      assert.equal(url.search, '?tab=animator');
      const draft = readAnimationDraft(url);
      assert.equal(draft.template.id, item.id);
      assert.equal(draft.brief, brief);
      assert.equal(draft.aspect, '16:9');
      assert.equal(draft.seconds, seconds);
    }
  }
  assert.throws(() => animationDraftPath('unknown', brief));
  assert.throws(() => animationDraftPath('toon3d', ' '));
  assert.throws(() => animationDraftPath('toon3d', 'a'.repeat(1501)));
  assert.throws(() => animationDraftPath('toon3d', brief, '1:1'));
  assert.throws(() => animationDraftPath('toon3d', brief, '16:9', -2));
  const url = new URL(animationDraftPath('toon3d', brief), 'https://zerolens.in');
  url.hash = url.hash.replace('toon3d', 'unknown');
  assert.equal(readAnimationDraft(url), null);
});

test('the connector points to an HTTPS MCP endpoint outside local development', () => {
  for (const url of ['http://127.0.0.1:5173', 'https://localhost:5173', 'https://www.zerolens.in', 'https://zerolens.in']) {
    assert.equal(getMcpServerUrl(new URL(url)), 'https://zerolens.in/api/mcp');
  }
  assert.equal(getMcpServerUrl(new URL('https://stage.zerolens.in')), 'https://stage.zerolens.in/api/mcp');
});

test('slash search and copied messages use plain words', () => {
  const commands = buildMcpPrompts({});
  assert.equal(commands[0].id, 'animate');
  assert.equal(filterShortcuts(commands, '/').length, commands.length);
  assert.equal(filterShortcuts(commands, '/SPL')[0].id, 'split');
  assert.equal(filterShortcuts(commands, '/edit video')[0].id, 'edit');
  assert.equal(filterShortcuts(commands, '/no-match').length, 0);
  for (const command of commands) {
    assert.doesNotMatch(command.text, /ffmpeg|hyperframes|\w_\w|undefined/i);
    if (!command.readOnly) assert.match(command.text, /approval/);
  }
});

test('shortcuts use only their relevant files, with explicit missing inputs', () => {
  const both = buildMcpPrompts({ video, audio });
  const find = id => both.find(item => item.id === id);
  assert.equal(both[0].id, 'mix');
  assert.deepEqual(find('mix').links, ['Video: ' + video, 'Audio: ' + audio]);
  assert.deepEqual(find('split').links, ['Video: ' + video]);
  assert.deepEqual(find('animate').links, []);
  assert.deepEqual(find('draft').links, []);
  assert.deepEqual(find('templates').links, []);
  assert.deepEqual(find('voiceover').links, ['Audio: ' + audio]);
  assert.deepEqual(find('transcribe').links, ['Audio: ' + audio]);
  assert.deepEqual(find('status').links, []);
  const onlyVideo = buildMcpPrompts({ video });
  assert.equal(onlyVideo[0].id, 'edit');
  assert.equal(onlyVideo.find(item => item.id === 'mix').missing, 'audio');
  assert.deepEqual(onlyVideo.find(item => item.id === 'transcribe').links, ['Video: ' + video]);
  assert.equal(buildMcpPrompts({ audio })[0].id, 'voiceover');
});

test('rejects mismatched, empty and oversized uploads before reading or sending data', async () => {
  await assert.rejects(uploadMcpMedia('audio', { name: 'x.mp3', type: 'video/mp4', size: 1 }), /MP3/);
  await assert.rejects(uploadMcpMedia('video', { name: 'x.mp4', size: 0 }), /nonempty/);
  await assert.rejects(uploadMcpMedia('video', { name: 'x.mov', size: MCP_UPLOAD_MB * 1024 * 1024 + 1 }), /MB/);
});
