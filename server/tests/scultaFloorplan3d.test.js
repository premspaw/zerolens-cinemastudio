import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  buildFloorplan3D,
  checkScultaAvailability,
  compileFloorplanToSculta,
  normalizeFloorplanLayout,
} from '../services/scultaFloorplanService.js';
import { getAllMcpTools } from '../mcp/server.js';
import { executeBuildFloorplan3d } from '../mcp/tools/realEstate3dTools.js';

const SAMPLE_2BHK = {
  property: '2BHK East-Facing Apartment',
  units: 'ft',
  wallHeight: 10,
  style: 'Modern Luxury',
  rooms: [
    { name: 'Living Room', type: 'living', x: 0, y: 0, width: 16, length: 12 },
    { name: 'Kitchen', type: 'kitchen', x: 16, y: 0, width: 10, length: 10 },
    { name: 'Master Bedroom', type: 'bedroom', x: 0, y: 12, width: 14, length: 12 },
    { name: 'Guest Bedroom', type: 'bedroom', x: 14, y: 12, width: 12, length: 10 },
    { name: 'Balcony', type: 'balcony', x: 14, y: 22, width: 12, length: 5 },
  ],
};

test('normalizeFloorplanLayout & compileFloorplanToSculta emit valid Sculta-Pipe + room cameras', () => {
  const layout = normalizeFloorplanLayout(SAMPLE_2BHK);
  assert.equal(layout.units, 'ft');
  assert.equal(layout.rooms.length, 5);
  assert.equal(layout.totalWidth, 26);
  assert.equal(layout.totalLength, 27);

  const compiled = compileFloorplanToSculta(layout, 'Modern Luxury');
  assert.match(compiled.scultaCode, /units\("ft"\)/);
  assert.match(compiled.scultaCode, /foundation\s*=/);
  assert.match(compiled.scultaCode, /group\("floorplan\/walls"\)/);
  assert.equal(compiled.cameras.length, 7); // iso + top + 5 rooms
});

test('ZeroLens MCP server exposes build_floorplan_3d tool with annotations', () => {
  const tools = getAllMcpTools();
  const tool = tools.find((t) => t.name === 'build_floorplan_3d');
  assert.ok(tool, 'build_floorplan_3d must be registered in ZeroLens MCP');
  assert.equal(tool.annotations.destructiveHint, false);
  assert.ok(tool.inputSchema.required.includes('rooms'));
});

test('Sculta 3D engine builds real GLB, Isometric PNG, Top-Down PNG, and SVG blueprint for 2BHK', async () => {
  const status = await checkScultaAvailability(true);
  assert.equal(status.available, true, `Expected Sculta CLI/WASM to be available: ${status.error || ''}`);

  const result = await buildFloorplan3D(SAMPLE_2BHK, {
    style: 'Modern Luxury',
    size: 512,
    publicBaseUrl: 'http://localhost:3001',
  });

  try {
    assert.ok(result.glbUrl.endsWith('/model.glb'));
    assert.ok(result.isoPreviewUrl.endsWith('/preview_iso.png'));
    assert.ok(result.topPreviewUrl.endsWith('/preview_top.png'));

    const [glbStat, isoStat, topStat, svgStat] = await Promise.all([
      fs.stat(result.files.glbFile),
      fs.stat(result.files.isoPngFile),
      fs.stat(result.files.topPngFile),
      fs.stat(result.files.svgFile),
    ]);

    assert.ok(glbStat.size > 1000, `GLB should be > 1KB, got ${glbStat.size}`);
    assert.ok(isoStat.size > 1000, `Iso PNG should be > 1KB, got ${isoStat.size}`);
    assert.ok(topStat.size > 1000, `Top PNG should be > 1KB, got ${topStat.size}`);
    assert.ok(svgStat.size > 100, `SVG blueprint should be > 100B, got ${svgStat.size}`);

    // Verify GLB magic header "glTF"
    const header = Buffer.alloc(4);
    const fh = await fs.open(result.files.glbFile, 'r');
    try {
      await fh.read(header, 0, 4, 0);
    } finally {
      await fh.close();
    }
    assert.equal(header.toString('ascii'), 'glTF', 'Exported file must have valid glTF binary header');
  } finally {
    // Clean up test build folder
    await fs.rm(result.files.glbFile.replace(/[\\/]model\.glb$/, ''), { recursive: true, force: true });
  }
});

test('executeBuildFloorplan3d returns MCP-formatted URLs and next_steps', async () => {
  const mcpResult = await executeBuildFloorplan3d(
    {
      property: '1BHK Studio',
      units: 'ft',
      wall_height: 10,
      style: 'Minimalist Indian',
      rooms: [
        { name: 'Living Room', type: 'living', x: 0, y: 0, width: 14, length: 12 },
        { name: 'Bedroom', type: 'bedroom', x: 14, y: 0, width: 12, length: 12 },
      ],
    },
    { id: 'test-user-1' },
    { publicBaseUrl: 'https://zerolens.in' },
  );
  try {
    assert.ok(mcpResult.glb_url.startsWith('https://zerolens.in/media/real-estate/3d/'));
    assert.ok(mcpResult.iso_preview_url.endsWith('/preview_iso.png'));
    assert.ok(mcpResult.top_preview_url.endsWith('/preview_top.png'));
    assert.ok(Array.isArray(mcpResult.cameras) && mcpResult.cameras.length === 4);
  } finally {
    // Clean up test build folder
    const dir = new URL(`../../public/media/real-estate/3d/${mcpResult.build_id}`, import.meta.url);
    await fs.rm(dir, { recursive: true, force: true });
  }
});
