import test from 'node:test';
import assert from 'node:assert';

// Mock canvas 2D context
function createMockCtx() {
  const noop = () => {};
  return {
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    beginPath: noop,
    closePath: noop,
    arc: noop,
    moveTo: noop,
    lineTo: noop,
    stroke: noop,
    fill: noop,
    fillRect: noop,
    fillText: noop,
    roundRect: noop,
    setLineDash: noop,
    measureText: (text) => ({ width: (String(text).length || 1) * 10 }),
    createRadialGradient: () => ({ addColorStop: noop }),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: '',
    textBaseline: '',
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetY: 0,
  };
}

test('canvasRenderer: safeString handles null, objects, arrays, and primitives without throwing', async () => {
  const { safeString, wrapText } = await import('../src/features/ZeroEdits/components/videoExport/utils/canvasRenderer.ts');

  assert.strictEqual(safeString(null), '');
  assert.strictEqual(safeString(undefined), '');
  assert.strictEqual(safeString('hello'), 'hello');
  assert.strictEqual(safeString(123), '123');
  assert.strictEqual(safeString({ effect: 'whoosh' }), 'whoosh');
  assert.strictEqual(safeString({ cue: 'car on beach' }), 'car on beach');
  assert.strictEqual(safeString({ sfx: 'engine rev' }), 'engine rev');
  assert.strictEqual(safeString({ script: 'welcome to the beach' }), 'welcome to the beach');
  assert.strictEqual(safeString(['whoosh', 'engine']), 'whoosh, engine');
  assert.strictEqual(safeString({ unknownProp: 42 }), '{"unknownProp":42}');

  const ctx = createMockCtx();
  assert.doesNotThrow(() => {
    wrapText(ctx, { script: 'test text object' }, 100, 100, 200, 20, 3);
    wrapText(ctx, null, 100, 100, 200, 20, 3);
    wrapText(ctx, undefined, 100, 100, 200, 20, 3);
    wrapText(ctx, 42, 100, 100, 200, 20, 3);
  });
});

test('canvasRenderer: renderFrameToCanvas renders beats with object-structured sound, motion, and camera', async () => {
  const { renderFrameToCanvas } = await import('../src/features/ZeroEdits/components/videoExport/utils/canvasRenderer.ts');

  const ctx = createMockCtx();
  const trickyBeats = [
    {
      id: 1,
      role: 'HOOK',
      label: 'SCENE 1',
      start: 0,
      end: 3,
      script: { script: 'car driving on the beach' },
      sound: { effect: 'car tires on wet sand', volume: 0.8 },
      motion: { type: 'zoom in', intensity: 1.2 },
      camera: { zoom: 1.5, angle: 'low-angle' },
      lighting: { mood: 'golden hour', warm: true },
      voiceover: { script: 'The engine roars along the coastline.', speaker: 'narrator' },
      visualDesc: { text: 'Red sports car speeding on the sandy shore beside breaking waves.' },
      tone: { feeling: 'cinematic excitement' },
    },
    {
      id: 2,
      role: 'BUILD',
      start: 3,
      end: 6,
      sound: ['whoosh', 'tires screech'],
      motion: ['pan right', 'drift'],
      camera: null,
      voiceover: 'Dramatic turn around the dunes',
    },
  ];

  assert.doesNotThrow(() => {
    renderFrameToCanvas(ctx, 0, {
      activeBeatsList: trickyBeats,
      totalDuration: 6,
      format: 'paperCard',
      topic: 'Beach Car Reel',
    });

    renderFrameToCanvas(ctx, 1.5, {
      activeBeatsList: trickyBeats,
      totalDuration: 6,
      format: 'anime',
      topic: 'Beach Car Reel',
    });

    renderFrameToCanvas(ctx, 4.0, {
      activeBeatsList: trickyBeats,
      totalDuration: 6,
      format: 'blackNeon',
      topic: 'Beach Car Reel',
    });
  });
});

test('canvasRenderer: soundEffectsEnabled=false displays muted SFX indicator without error', async () => {
  const { renderFrameToCanvas } = await import('../src/features/ZeroEdits/components/videoExport/utils/canvasRenderer.ts');

  const renderedTexts = [];
  const ctx = createMockCtx();
  ctx.fillText = (text, x, y) => {
    renderedTexts.push(String(text));
  };

  const beats = [
    {
      id: 1,
      role: 'HOOK',
      start: 0,
      end: 5,
      sound: 'ocean waves roaring',
      motion: 'drift right',
    },
  ];

  renderFrameToCanvas(ctx, 1.0, {
    activeBeatsList: beats,
    totalDuration: 5,
    soundEffectsEnabled: false,
  });

  const hasMutedCue = renderedTexts.some((t) => t.includes('🔇 SFX Muted'));
  assert.strictEqual(hasMutedCue, true, 'Expected canvas to display 🔇 SFX Muted when soundEffectsEnabled is false');
  const hasSoundCue = renderedTexts.some((t) => t.includes('🔊 ocean waves'));
  assert.strictEqual(hasSoundCue, false, 'Expected canvas NOT to display sound cue when soundEffectsEnabled is false');
});


