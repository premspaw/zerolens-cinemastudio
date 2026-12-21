import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const PUBLIC_3D_DIR = path.join(PROJECT_ROOT, 'public', 'media', 'real-estate', '3d');

export const INTERIOR_STYLE_PRESETS = {
  'Minimalist Indian': {
    label: 'Minimalist Indian',
    wall: [0.95, 0.93, 0.89],
    exteriorWall: [0.89, 0.86, 0.81],
    slab: [0.22, 0.23, 0.26],
    floorLiving: [0.86, 0.82, 0.75],
    floorBedroom: [0.74, 0.58, 0.42],
    floorKitchen: [0.80, 0.79, 0.76],
    floorBath: [0.76, 0.79, 0.80],
    floorBalcony: [0.62, 0.54, 0.45],
    wood: [0.54, 0.36, 0.22],
    fabric: [0.79, 0.75, 0.68],
    accent: [0.76, 0.60, 0.36],
    counter: [0.20, 0.21, 0.23],
    glass: [0.68, 0.84, 0.92],
  },
  'Modern Luxury': {
    label: 'Modern Luxury',
    wall: [0.96, 0.96, 0.95],
    exteriorWall: [0.84, 0.84, 0.86],
    slab: [0.14, 0.15, 0.18],
    floorLiving: [0.91, 0.90, 0.88],
    floorBedroom: [0.64, 0.52, 0.40],
    floorKitchen: [0.87, 0.86, 0.85],
    floorBath: [0.82, 0.83, 0.84],
    floorBalcony: [0.50, 0.48, 0.46],
    wood: [0.36, 0.26, 0.19],
    fabric: [0.32, 0.34, 0.38],
    accent: [0.84, 0.69, 0.34],
    counter: [0.15, 0.15, 0.17],
    glass: [0.70, 0.86, 0.95],
  },
  'Indian Contemporary': {
    label: 'Indian Contemporary',
    wall: [0.94, 0.91, 0.85],
    exteriorWall: [0.86, 0.81, 0.74],
    slab: [0.21, 0.20, 0.22],
    floorLiving: [0.84, 0.78, 0.69],
    floorBedroom: [0.68, 0.50, 0.34],
    floorKitchen: [0.77, 0.75, 0.71],
    floorBath: [0.72, 0.75, 0.74],
    floorBalcony: [0.58, 0.44, 0.35],
    wood: [0.46, 0.28, 0.16],
    fabric: [0.74, 0.67, 0.57],
    accent: [0.72, 0.45, 0.24],
    counter: [0.22, 0.20, 0.19],
    glass: [0.68, 0.83, 0.91],
  },
  Scandinavian: {
    label: 'Scandinavian',
    wall: [0.97, 0.97, 0.96],
    exteriorWall: [0.90, 0.90, 0.89],
    slab: [0.24, 0.25, 0.27],
    floorLiving: [0.84, 0.74, 0.59],
    floorBedroom: [0.86, 0.77, 0.63],
    floorKitchen: [0.90, 0.90, 0.89],
    floorBath: [0.85, 0.87, 0.88],
    floorBalcony: [0.72, 0.64, 0.52],
    wood: [0.78, 0.65, 0.48],
    fabric: [0.75, 0.78, 0.80],
    accent: [0.46, 0.58, 0.54],
    counter: [0.92, 0.91, 0.89],
    glass: [0.74, 0.88, 0.96],
  },
  Minimalist: {
    label: 'Minimalist',
    wall: [0.95, 0.95, 0.94],
    exteriorWall: [0.85, 0.85, 0.85],
    slab: [0.18, 0.18, 0.20],
    floorLiving: [0.82, 0.81, 0.79],
    floorBedroom: [0.78, 0.73, 0.66],
    floorKitchen: [0.80, 0.80, 0.79],
    floorBath: [0.78, 0.79, 0.80],
    floorBalcony: [0.60, 0.60, 0.60],
    wood: [0.58, 0.47, 0.36],
    fabric: [0.68, 0.68, 0.67],
    accent: [0.28, 0.29, 0.31],
    counter: [0.26, 0.26, 0.28],
    glass: [0.72, 0.85, 0.93],
  },
  'Traditional Indian': {
    label: 'Traditional Indian',
    wall: [0.95, 0.90, 0.80],
    exteriorWall: [0.86, 0.77, 0.64],
    slab: [0.24, 0.19, 0.17],
    floorLiving: [0.80, 0.72, 0.58],
    floorBedroom: [0.62, 0.42, 0.26],
    floorKitchen: [0.74, 0.68, 0.58],
    floorBath: [0.72, 0.70, 0.66],
    floorBalcony: [0.64, 0.40, 0.28],
    wood: [0.38, 0.21, 0.11],
    fabric: [0.76, 0.58, 0.36],
    accent: [0.78, 0.56, 0.20],
    counter: [0.18, 0.16, 0.15],
    glass: [0.69, 0.82, 0.89],
  },
  'Premium Villa': {
    label: 'Premium Villa',
    wall: [0.96, 0.95, 0.92],
    exteriorWall: [0.86, 0.84, 0.80],
    slab: [0.15, 0.16, 0.18],
    floorLiving: [0.90, 0.88, 0.84],
    floorBedroom: [0.68, 0.54, 0.40],
    floorKitchen: [0.86, 0.85, 0.82],
    floorBath: [0.84, 0.85, 0.85],
    floorBalcony: [0.56, 0.49, 0.40],
    wood: [0.42, 0.29, 0.19],
    fabric: [0.82, 0.79, 0.74],
    accent: [0.82, 0.66, 0.32],
    counter: [0.16, 0.17, 0.19],
    glass: [0.70, 0.86, 0.94],
  },
};

function resolvePalette(styleName = 'Minimalist Indian') {
  if (INTERIOR_STYLE_PRESETS[styleName]) return INTERIOR_STYLE_PRESETS[styleName];
  const lower = String(styleName || '').toLowerCase();
  if (lower.includes('luxury') || lower.includes('classic')) return INTERIOR_STYLE_PRESETS['Modern Luxury'];
  if (lower.includes('scandi')) return INTERIOR_STYLE_PRESETS.Scandinavian;
  if (lower.includes('traditional')) return INTERIOR_STYLE_PRESETS['Traditional Indian'];
  if (lower.includes('villa')) return INTERIOR_STYLE_PRESETS['Premium Villa'];
  if (lower.includes('contemporary')) return INTERIOR_STYLE_PRESETS['Indian Contemporary'];
  if (lower.includes('minimal') && !lower.includes('indian')) return INTERIOR_STYLE_PRESETS.Minimalist;
  return INTERIOR_STYLE_PRESETS['Minimalist Indian'];
}

function classifyRoomType(name = '', explicitType = '') {
  const s = `${explicitType} ${name}`.toLowerCase();
  if (/balcon|veranda|terrace|sit[- ]?out|deck|patio|porch/.test(s)) return 'balcony';
  if (/corridor|passage|hallway|foyer|entry|entrance|lobby/.test(s)) return 'foyer';
  if (/kitchen|pantry|utility/.test(s)) return 'kitchen';
  if (/bath|toilet|wc|washroom|powder/.test(s)) return 'bathroom';
  if (/dining/.test(s)) return 'dining';
  if (/bed|master|guest|kids/.test(s)) return 'bedroom';
  if (/living|hall|lounge|drawing|family/.test(s)) return 'living';
  if (/study|office|pooja|puja|store/.test(s)) return 'study';
  return 'living';
}

function safeIdent(str, fallback = 'part') {
  const clean = String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!clean) return fallback;
  return /^[0-9]/.test(clean) ? `r_${clean}` : clean;
}

const fmt = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return '0';
  return Number(v.toFixed(3)).toString();
};

const rgb = (arr) => `(${arr.map((v) => fmt(v)).join(',')})`;

/**
 * Normalize raw floor-plan JSON (from Gemini Vision or user edits) into a clean,
 * validated layout with guaranteed non-negative coordinates and sensible defaults.
 */
export function normalizeFloorplanLayout(raw = {}) {
  const units = ['ft', 'm'].includes(String(raw.units || '').toLowerCase())
    ? String(raw.units).toLowerCase()
    : 'ft';
  const isMeters = units === 'm';
  const defaultWallH = isMeters ? 3.0 : 10.0;
  const defaultWallT = isMeters ? 0.18 : 0.6;

  const wallHeight = Math.max(
    isMeters ? 2.2 : 7.5,
    Math.min(isMeters ? 5.0 : 16.0, Number(raw.wallHeight ?? raw.wall_height) || defaultWallH),
  );
  const wallThickness = Math.max(
    isMeters ? 0.1 : 0.35,
    Math.min(isMeters ? 0.4 : 1.2, Number(raw.wallThickness ?? raw.wall_thickness) || defaultWallT),
  );

  const rawRooms = Array.isArray(raw.rooms) && raw.rooms.length ? raw.rooms : [
    { name: 'Living Room', type: 'living', x: 0, y: 0, width: isMeters ? 5.0 : 16, length: isMeters ? 3.8 : 12 },
    { name: 'Kitchen', type: 'kitchen', x: isMeters ? 5.0 : 16, y: 0, width: isMeters ? 3.2 : 10, length: isMeters ? 3.0 : 10 },
    { name: 'Master Bedroom', type: 'bedroom', x: 0, y: isMeters ? 3.8 : 12, width: isMeters ? 4.2 : 14, length: isMeters ? 3.6 : 12 },
    { name: 'Balcony', type: 'balcony', x: isMeters ? 4.2 : 14, y: isMeters ? 3.8 : 12, width: isMeters ? 4.0 : 12, length: isMeters ? 1.8 : 6 },
  ];

  const rooms = rawRooms.map((r, idx) => {
    const pos = Array.isArray(r.position) ? r.position : null;
    const x = Number.isFinite(Number(r.x)) ? Number(r.x) : (pos ? Number(pos[0]) || 0 : idx * (isMeters ? 4 : 12));
    const y = Number.isFinite(Number(r.y)) ? Number(r.y) : (pos ? Number(pos[1]) || 0 : 0);
    const width = Math.max(isMeters ? 1.2 : 4, Math.min(isMeters ? 20 : 65, Number(r.width) || (isMeters ? 3.6 : 12)));
    const length = Math.max(isMeters ? 1.2 : 4, Math.min(isMeters ? 20 : 65, Number(r.length ?? r.depth ?? r.height) || (isMeters ? 3.4 : 11)));
    const name = String(r.name || `Room ${idx + 1}`).trim();
    const type = classifyRoomType(name, r.type);
    const validWalls = new Set(['north', 'south', 'east', 'west']);
    const cleanWallList = (arr) => (
      Array.isArray(arr)
        ? [...new Set(arr.map((w) => String(w || '').toLowerCase().trim()).filter((w) => validWalls.has(w)))]
        : []
    );
    return {
      id: r.id || safeIdent(`${name}_${idx + 1}`, `room_${idx + 1}`),
      name,
      type,
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      width: Number(width.toFixed(2)),
      length: Number(length.toFixed(2)),
      openWalls: cleanWallList(r.openWalls || r.open_walls),
      windowWalls: cleanWallList(r.windowWalls || r.window_walls),
      doorWalls: cleanWallList(r.doorWalls || r.door_walls),
    };
  });

  // Shift origin so minX = 0, minY = 0
  const minX = Math.min(...rooms.map((r) => r.x));
  const minY = Math.min(...rooms.map((r) => r.y));
  const shiftedRooms = rooms.map((r) => ({
    ...r,
    x: Number((r.x - minX).toFixed(2)),
    y: Number((r.y - minY).toFixed(2)),
  }));

  const totalWidth = Number(Math.max(...shiftedRooms.map((r) => r.x + r.width)).toFixed(2));
  const totalLength = Number(Math.max(...shiftedRooms.map((r) => r.y + r.length)).toFixed(2));

  return {
    property: String(raw.property || raw.propertyType || 'Residential Floor Plan').trim(),
    units,
    wallHeight: Number(wallHeight.toFixed(2)),
    wallThickness: Number(wallThickness.toFixed(2)),
    style: String(raw.style || 'Minimalist Indian').trim(),
    totalWidth,
    totalLength,
    rooms: shiftedRooms,
    walkthroughOrder: Array.isArray(raw.walkthroughOrder) && raw.walkthroughOrder.length
      ? raw.walkthroughOrder
      : shiftedRooms.map((r) => r.name),
  };
}

/**
 * Emit a box positioned by its min corner (x0, y0, z0) and size (sx, sy, sz).
 * Sculta's `box(sx, sy, sz, at=(cx, cy, cz))` places the box center at `at`.
 */
function boxMin(sx, sy, sz, x0, y0, z0) {
  const cx = x0 + sx / 2;
  const cy = y0 + sy / 2;
  const cz = z0 + sz / 2;
  return `box(${fmt(sx)}, ${fmt(sy)}, ${fmt(sz)}, at=(${fmt(cx)}, ${fmt(cy)}, ${fmt(cz)}))`;
}

/**
 * Detect whether a room edge overlaps with another room (shared interior wall)
 * so we automatically cut a clean doorway between adjacent interior rooms,
 * and place a window on exterior edges.
 */
function findSharedOverlap(roomA, edge, allRooms, eps = 0.35) {
  const overlaps = [];
  for (const roomB of allRooms) {
    if (roomB.id === roomA.id) continue;
    if (edge === 'north') {
      const yA = roomA.y + roomA.length;
      if (Math.abs(roomB.y - yA) <= eps) {
        const s = Math.max(roomA.x, roomB.x);
        const e = Math.min(roomA.x + roomA.width, roomB.x + roomB.width);
        if (e - s > 1.0) overlaps.push({ start: s, end: e, other: roomB });
      }
    } else if (edge === 'south') {
      const yA = roomA.y;
      if (Math.abs(roomB.y + roomB.length - yA) <= eps) {
        const s = Math.max(roomA.x, roomB.x);
        const e = Math.min(roomA.x + roomA.width, roomB.x + roomB.width);
        if (e - s > 1.0) overlaps.push({ start: s, end: e, other: roomB });
      }
    } else if (edge === 'east') {
      const xA = roomA.x + roomA.width;
      if (Math.abs(roomB.x - xA) <= eps) {
        const s = Math.max(roomA.y, roomB.y);
        const e = Math.min(roomA.y + roomA.length, roomB.y + roomB.length);
        if (e - s > 1.0) overlaps.push({ start: s, end: e, other: roomB });
      }
    } else if (edge === 'west') {
      const xA = roomA.x;
      if (Math.abs(roomB.x + roomB.width - xA) <= eps) {
        const s = Math.max(roomA.y, roomB.y);
        const e = Math.min(roomA.y + roomA.length, roomB.y + roomB.length);
        if (e - s > 1.0) overlaps.push({ start: s, end: e, other: roomB });
      }
    }
  }
  return overlaps;
}

/**
 * Compile normalized floorplan layout into watertight Sculta-Pipe source code
 * plus 3D camera waypoints for Three.js walkthrough preview & angle capture.
 */
export function compileFloorplanToSculta(rawLayout, styleOverride) {
  const layout = normalizeFloorplanLayout({
    ...rawLayout,
    ...(styleOverride ? { style: styleOverride } : {}),
  });
  const palette = resolvePalette(layout.style);
  const isMeters = layout.units === 'm';
  const toMeters = isMeters ? 1 : 0.3048;
  const u = (ftVal) => (isMeters ? ftVal * 0.3048 : ftVal);
  const camPt = (x, y, z) => [
    Number((x * toMeters).toFixed(3)),
    Number((y * toMeters).toFixed(3)),
    Number((z * toMeters).toFixed(3)),
  ];

  const wallH = layout.wallHeight;
  const wallT = layout.wallThickness;
  const slabH = u(0.5);
  const floorTileH = u(0.12);
  const doorW = u(3.2);
  const doorH = Math.min(wallH - u(1.2), u(7.2));
  const winW = u(4.5);
  const winSill = u(3.0);
  const winHead = Math.min(wallH - u(1.0), u(7.5));
  const railH = u(3.4);

  const lines = [
    `# ZeroLens Architecture Studio — Sculta 3D Floor Plan`,
    `# Property: ${layout.property} | Style: ${palette.label} | Rooms: ${layout.rooms.length}`,
    `units("${layout.units}")`,
    '',
    `# Foundation slab`,
    `foundation = ${boxMin(layout.totalWidth + wallT * 2, layout.totalLength + wallT * 2, slabH, -wallT, -wallT, -slabH)} | mat("slab", color=${rgb(palette.slab)}, roughness=0.85) | group("floorplan/structure")`,
    '',
  ];

  const cameras = [
    {
      id: 'iso',
      label: 'Isometric View',
      position: camPt(layout.totalWidth * 1.15, -layout.totalLength * 0.35, Math.max(layout.totalWidth, layout.totalLength) * 0.95),
      target: camPt(layout.totalWidth / 2, layout.totalLength / 2, wallH * 0.3),
    },
    {
      id: 'top',
      label: 'Top View',
      position: camPt(layout.totalWidth / 2, layout.totalLength / 2 - 0.05, Math.max(layout.totalWidth, layout.totalLength) * 1.35),
      target: camPt(layout.totalWidth / 2, layout.totalLength / 2, 0),
    },
  ];

  let partIdx = 0;
  const nextId = (prefix) => `${prefix}_${++partIdx}`;

  // Track emitted interior wall edges between pairs so we don't duplicate shared walls
  const emittedPairs = new Set();

  for (const room of layout.rooms) {
    const rSlug = safeIdent(room.id || room.name, `room_${partIdx}`);
    const floorColor = room.type === 'bedroom'
      ? palette.floorBedroom
      : room.type === 'kitchen'
        ? palette.floorKitchen
        : room.type === 'bathroom'
          ? palette.floorBath
          : room.type === 'balcony'
            ? palette.floorBalcony
            : palette.floorLiving;

    lines.push(`# Room: ${room.name} (${room.width} x ${room.length} ${layout.units})`);
    lines.push(
      `floor_${rSlug} = ${boxMin(Math.max(0.2, room.width - 0.04), Math.max(0.2, room.length - 0.04), floorTileH, room.x + 0.02, room.y + 0.02, 0)} | mat("floor_${rSlug}", color=${rgb(floorColor)}, roughness=0.45) | group("floorplan/rooms/${rSlug}")`,
    );

    // Emit walls for each of the 4 edges of the room
    const edges = ['south', 'north', 'west', 'east'];
    for (const edge of edges) {
      const overlaps = findSharedOverlap(room, edge, layout.rooms);
      const isHorizontal = edge === 'south' || edge === 'north';
      const segStart = isHorizontal ? room.x : room.y;
      const segEnd = isHorizontal ? room.x + room.width : room.y + room.length;
      const fixedCoord = edge === 'south'
        ? room.y
        : edge === 'north'
          ? room.y + room.length
          : edge === 'west'
            ? room.x
            : room.x + room.width;

      // Balcony exterior edges get a waist-high glass + metal railing instead of a solid wall
      const isBalconyExterior = room.type === 'balcony' && overlaps.length === 0;
      if (isBalconyExterior) {
        const span = segEnd - segStart;
        const railThick = u(0.25);
        const railBox = isHorizontal
          ? boxMin(span, railThick, railH, segStart, fixedCoord - railThick / 2, floorTileH)
          : boxMin(railThick, span, railH, fixedCoord - railThick / 2, segStart, floorTileH);
        lines.push(
          `${nextId('rail')} = ${railBox} | mat("glass_rail", color=${rgb(palette.glass)}, roughness=0.15, alpha=0.45, transmission=0.5) | group("floorplan/walls")`,
        );
        continue;
      }

      // If shared with another room, emit only once (lowest id wins)
      if (overlaps.length > 0) {
        const primaryOther = overlaps[0].other;
        const pairKey = [room.id, primaryOther.id].sort().join('::');
        if (emittedPairs.has(pairKey)) continue;
        emittedPairs.add(pairKey);

        const oppositeEdge = { north: 'south', south: 'north', east: 'west', west: 'east' }[edge];
        const isOpenPlan = (room.openWalls || []).includes(edge)
          || (primaryOther.openWalls || []).includes(oppositeEdge)
          || ((room.type === 'living' && primaryOther.type === 'dining') || (room.type === 'dining' && primaryOther.type === 'living'));

        // Open-plan connection (e.g. Living <-> Dining): leave completely open (no solid dividing wall)
        if (isOpenPlan) continue;

        const ovStart = overlaps[0].start;
        const ovEnd = overlaps[0].end;
        const ovSpan = ovEnd - ovStart;
        const openW = Math.min(doorW, Math.max(u(2.4), ovSpan * 0.42));
        const openStart = ovStart + (ovSpan - openW) / 2;
        const openEnd = openStart + openW;

        const emitWallPiece = (a, b, z0, h) => {
          const len = b - a;
          if (len <= 0.05 || h <= 0.05) return;
          const expr = isHorizontal
            ? boxMin(len, wallT, h, a, fixedCoord - wallT / 2, z0)
            : boxMin(wallT, len, h, fixedCoord - wallT / 2, a, z0);
          lines.push(
            `${nextId('iwall')} = ${expr} | mat("wall_int", color=${rgb(palette.wall)}, roughness=0.82) | group("floorplan/walls")`,
          );
        };

        // Left / bottom solid part, lintel over doorway, right / top solid part
        emitWallPiece(segStart, openStart, floorTileH, wallH - floorTileH);
        emitWallPiece(openStart, openEnd, doorH, wallH - doorH);
        emitWallPiece(openEnd, segEnd, floorTileH, wallH - floorTileH);
        continue;
      }

      // Exterior wall: honor explicit windowWalls if extracted, otherwise put a window on wide exterior walls
      const span = segEnd - segStart;
      const hasExplicitWin = Array.isArray(room.windowWalls) && room.windowWalls.length > 0;
      const canWindow = hasExplicitWin
        ? room.windowWalls.includes(edge) && span >= u(3.5)
        : (span >= u(6.5) && room.type !== 'foyer' && room.type !== 'bathroom');
      const emitExtPiece = (a, b, z0, h, isGlass = false) => {
        const len = b - a;
        if (len <= 0.05 || h <= 0.05) return;
        const thick = isGlass ? wallT * 0.25 : wallT;
        const expr = isHorizontal
          ? boxMin(len, thick, h, a, fixedCoord - thick / 2, z0)
          : boxMin(thick, len, h, fixedCoord - thick / 2, a, z0);
        const matExpr = isGlass
          ? `mat("window_glass", color=${rgb(palette.glass)}, roughness=0.1, alpha=0.38, transmission=0.6)`
          : `mat("wall_ext", color=${rgb(palette.exteriorWall)}, roughness=0.8)`;
        lines.push(`${nextId(isGlass ? 'win' : 'ewall')} = ${expr} | ${matExpr} | group("floorplan/walls")`);
      };

      if (canWindow) {
        const actualWinW = Math.min(winW, span * 0.48);
        const wStart = segStart + (span - actualWinW) / 2;
        const wEnd = wStart + actualWinW;
        emitExtPiece(segStart, wStart, floorTileH, wallH - floorTileH);
        emitExtPiece(wStart, wEnd, floorTileH, winSill - floorTileH);
        emitExtPiece(wStart, wEnd, winSill, winHead - winSill, true);
        emitExtPiece(wStart, wEnd, winHead, wallH - winHead);
        emitExtPiece(wEnd, segEnd, floorTileH, wallH - floorTileH);
      } else {
        emitExtPiece(segStart, segEnd, floorTileH, wallH - floorTileH);
      }
    }

    // Add proportional 3D furniture massing inside each room
    const pad = wallT + u(0.8);
    const ix = room.x + pad;
    const iy = room.y + pad;
    const iw = Math.max(u(2), room.width - pad * 2);
    const il = Math.max(u(2), room.length - pad * 2);
    const cx = room.x + room.width / 2;
    const cy = room.y + room.length / 2;

    if (room.type === 'living') {
      const sofaW = Math.min(iw * 0.58, u(7.5));
      const sofaD = Math.min(il * 0.28, u(3.0));
      const sofaH = u(2.5);
      lines.push(
        `${nextId('sofa')} = ${boxMin(sofaW, sofaD, sofaH, cx - sofaW / 2, iy, floorTileH)} | mat("sofa", color=${rgb(palette.fabric)}, roughness=0.9) | group("floorplan/furniture/${rSlug}")`,
      );
      const tblW = sofaW * 0.55;
      const tblD = Math.min(il * 0.2, u(2.0));
      lines.push(
        `${nextId('table')} = ${boxMin(tblW, tblD, u(1.4), cx - tblW / 2, iy + sofaD + u(1.2), floorTileH)} | mat("wood", color=${rgb(palette.wood)}, roughness=0.55) | group("floorplan/furniture/${rSlug}")`,
      );
      const tvW = Math.min(iw * 0.5, u(6.0));
      lines.push(
        `${nextId('tv_unit')} = ${boxMin(tvW, u(1.4), u(1.8), cx - tvW / 2, iy + il - u(1.4), floorTileH)} | mat("accent", color=${rgb(palette.wood)}, roughness=0.5) | group("floorplan/furniture/${rSlug}")`,
      );
    } else if (room.type === 'bedroom') {
      const bedW = Math.min(iw * 0.56, u(6.0));
      const bedL = Math.min(il * 0.58, u(6.8));
      lines.push(
        `${nextId('bed')} = ${boxMin(bedW, bedL, u(1.9), cx - bedW / 2, iy, floorTileH)} | mat("bed", color=${rgb(palette.fabric)}, roughness=0.88) | group("floorplan/furniture/${rSlug}")`,
      );
      lines.push(
        `${nextId('headboard')} = ${boxMin(bedW, u(0.45), u(3.8), cx - bedW / 2, iy, floorTileH)} | mat("wood", color=${rgb(palette.wood)}, roughness=0.6) | group("floorplan/furniture/${rSlug}")`,
      );
      if (iw > u(6.5)) {
        const wardW = u(2.0);
        const wardL = Math.min(il * 0.6, u(6.0));
        lines.push(
          `${nextId('wardrobe')} = ${boxMin(wardW, wardL, u(7.0), ix + iw - wardW, cy - wardL / 2, floorTileH)} | mat("wood", color=${rgb(palette.wood)}, roughness=0.55) | group("floorplan/furniture/${rSlug}")`,
        );
      }
    } else if (room.type === 'kitchen') {
      const cntD = Math.min(il * 0.28, u(2.2));
      lines.push(
        `${nextId('counter')} = ${boxMin(iw, cntD, u(2.9), ix, iy, floorTileH)} | mat("counter", color=${rgb(palette.counter)}, roughness=0.35, metallic=0.1) | group("floorplan/furniture/${rSlug}")`,
      );
      if (il > u(5.5)) {
        lines.push(
          `${nextId('counter_side')} = ${boxMin(u(2.1), il - cntD, u(2.9), ix, iy + cntD, floorTileH)} | mat("counter", color=${rgb(palette.counter)}, roughness=0.35, metallic=0.1) | group("floorplan/furniture/${rSlug}")`,
        );
      }
    } else if (room.type === 'dining') {
      const dtW = Math.min(iw * 0.55, u(5.5));
      const dtL = Math.min(il * 0.45, u(3.4));
      lines.push(
        `${nextId('dining_table')} = ${boxMin(dtW, dtL, u(2.5), cx - dtW / 2, cy - dtL / 2, floorTileH)} | mat("wood", color=${rgb(palette.wood)}, roughness=0.45) | group("floorplan/furniture/${rSlug}")`,
      );
    } else if (room.type === 'bathroom') {
      const vanW = Math.min(iw * 0.55, u(3.2));
      lines.push(
        `${nextId('vanity')} = ${boxMin(vanW, u(1.7), u(2.7), ix, iy, floorTileH)} | mat("vanity", color=${rgb(palette.counter)}, roughness=0.3) | group("floorplan/furniture/${rSlug}")`,
      );
    }

    // Elevated 3/4 architectural cutaway camera for this room (never clips walls; clearly shows full room, furniture & doorways)
    const cxRoom = room.x + room.width / 2;
    const cyRoom = room.y + room.length / 2;
    const roomSpan = Math.max(room.width, room.length, u(10));
    const camPullBack = Math.max(u(8), roomSpan * 0.72);
    const camElev = Math.max(wallH * 1.55, u(15.5));
    cameras.push({
      id: rSlug,
      label: room.name,
      roomType: room.type,
      roomBox: { x: room.x, y: room.y, width: room.width, length: room.length },
      position: camPt(
        cxRoom - camPullBack * 0.45,
        cyRoom - camPullBack * 0.85,
        camElev,
      ),
      target: camPt(
        cxRoom,
        cyRoom,
        Math.min(wallH * 0.22, u(2.2)),
      ),
    });
    lines.push('');
  }

  // Sort room cameras in natural architectural walking order from the Main Entry
  const roomRank = (cam) => {
    const t = cam.roomType || '';
    const n = String(cam.label || '').toLowerCase();
    if (t === 'balcony' && /entry|porch|foyer/.test(n)) return 0;
    if (t === 'foyer' && /entry|entrance|foyer/.test(n)) return 0;
    if (t === 'living' || /living|hall|lounge|drawing/.test(n)) return 1;
    if (t === 'dining' || /dining/.test(n)) return 2;
    if (t === 'kitchen' || /kitchen/.test(n)) return 3;
    if (t === 'bedroom' && /master|primary/.test(n)) return 4;
    if (t === 'bedroom') return 5;
    if (t === 'study' || /pooja|study|office/.test(n)) return 6;
    if (t === 'balcony' || /balcony|veranda|terrace|sit/.test(n)) return 7;
    if (t === 'bathroom' || /bath|toilet/.test(n)) return 8;
    return 9;
  };
  const overviewCams = cameras.slice(0, 2);
  // Skip narrow connector corridors in the main tour stops so the camera focuses on real rooms
  const roomCams = cameras
    .slice(2)
    .filter((c) => !/corridor|passage|hallway/i.test(c.label || ''))
    .sort((a, b) => roomRank(a) - roomRank(b));
  const orderedCameras = [...overviewCams, ...roomCams];

  // Build smooth elevated 3/4 architectural flyover tour: Wide Entry Overview -> Room by Room -> Final Aerial Reveal
  const tourPath = [];
  if (overviewCams[0]) tourPath.push({ ...overviewCams[0], holdMs: 900, travelMs: 2600 });
  for (let i = 0; i < roomCams.length; i += 1) {
    tourPath.push({ ...roomCams[i], holdMs: 1100, travelMs: 3000 });
  }
  if (overviewCams[1]) tourPath.push({ ...overviewCams[1], holdMs: 900, travelMs: 2800 });
  if (overviewCams[0]) tourPath.push({ ...overviewCams[0], holdMs: 800, travelMs: 2600 });

  return {
    layout,
    scultaCode: lines.join('\n'),
    cameras: orderedCameras.map(({ roomBox, ...rest }) => rest),
    tourPath: tourPath.map(({ roomBox, ...rest }) => rest),
    palette: palette.label,
  };
}

/**
 * Resolve how to invoke the isolated Sculta CLI subprocess (prefers native binary
 * via SCULTA_BIN if configured, otherwise `npx -y -p sculta-3d sculta`).
 */
function resolveScultaCommand(args) {
  const customBin = (process.env.SCULTA_BIN || '').trim();
  if (customBin) {
    return { cmd: customBin, cmdArgs: args, shell: false };
  }
  const isWin = process.platform === 'win32';
  return {
    cmd: isWin ? 'npx.cmd' : 'npx',
    cmdArgs: ['-y', '-p', 'sculta-3d', 'sculta', ...args],
    shell: isWin,
  };
}

function runScultaProcess(args, timeoutMs = 45000) {
  return new Promise((resolve, reject) => {
    const { cmd, cmdArgs, shell } = resolveScultaCommand(args);
    const child = spawn(cmd, cmdArgs, {
      cwd: PROJECT_ROOT,
      shell,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { child.kill('SIGKILL'); } catch { /* ignore */ }
      reject(new Error(`Sculta 3D engine timed out after ${Math.round(timeoutMs / 1000)}s.`));
    }, timeoutMs);

    child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code === 0) {
        resolve({ stdout: stdout.trim(), stderr: stderr.trim() });
      } else {
        reject(new Error(`Sculta exited with code ${code}: ${stderr.trim() || stdout.trim()}`));
      }
    });
  });
}

let cachedAvailability = null;

export async function checkScultaAvailability(force = false) {
  if (cachedAvailability && !force) return cachedAvailability;
  try {
    const { stdout } = await runScultaProcess(['--version'], 20000);
    cachedAvailability = {
      available: true,
      version: stdout || 'sculta-3d',
      mode: process.env.SCULTA_BIN ? 'native-binary' : 'isolated-npx-wasm',
      licenseNote: 'GPL-3.0-or-later isolated subprocess',
      presets: Object.keys(INTERIOR_STYLE_PRESETS),
    };
  } catch (err) {
    cachedAvailability = {
      available: false,
      error: err.message,
      mode: 'unavailable',
      presets: Object.keys(INTERIOR_STYLE_PRESETS),
    };
  }
  return cachedAvailability;
}

/**
 * Compile floor-plan layout JSON -> Sculta-Pipe -> GLB + Isometric PNG + Top-Down PNG + SVG Blueprint.
 * Files are written to public/media/real-estate/3d/<buildId>/ so they are immediately
 * served by Express and loadable in Three.js and AI image/video pipelines.
 */
export async function buildFloorplan3D(rawLayout, options = {}) {
  const { style, size = 1024, publicBaseUrl = '' } = options;
  const compiled = compileFloorplanToSculta(rawLayout, style);
  const buildId = `fp3d_${Date.now()}_${randomUUID().slice(0, 8)}`;
  const outDir = path.join(PUBLIC_3D_DIR, buildId);
  await fs.mkdir(outDir, { recursive: true });

  const scultaFile = path.join(outDir, 'scene.sculta');
  const glbFile = path.join(outDir, 'model.glb');
  const isoPngFile = path.join(outDir, 'preview_iso.png');
  const topPngFile = path.join(outDir, 'preview_top.png');
  const svgFile = path.join(outDir, 'blueprint.svg');

  await fs.writeFile(scultaFile, compiled.scultaCode, 'utf8');

  // Pass 1: Evaluate Sculta-Pipe -> export GLB + Isometric 3D cutaway PNG + SVG blueprint
  const evalResult = await runScultaProcess([
    'eval',
    '--scene',
    '--no-strict',
    '--json',
    '--out', glbFile,
    '--render', isoPngFile,
    '--view', 'iso',
    '--size', String(Math.max(512, Math.min(1536, Number(size) || 1024))),
    '--draw', svgFile,
    scultaFile,
  ]);

  // Pass 2: Render clean orthographic top-down dollhouse PNG for exact floor-plan locking
  await runScultaProcess([
    'render',
    '--scene',
    '--no-strict',
    '--out', topPngFile,
    '--view', 'top',
    '--size', String(Math.max(512, Math.min(1536, Number(size) || 1024))),
    scultaFile,
  ]);

  let stats = null;
  try {
    stats = JSON.parse(evalResult.stdout);
  } catch {
    stats = { raw: evalResult.stdout };
  }

  const base = String(publicBaseUrl || '').replace(/\/+$/, '');
  const relPrefix = `/media/real-estate/3d/${buildId}`;
  const toUrl = (file) => `${base}${relPrefix}/${file}`;

  return {
    buildId,
    layout: compiled.layout,
    style: compiled.palette,
    cameras: compiled.cameras,
    tourPath: compiled.tourPath,
    scultaCode: compiled.scultaCode,
    glbUrl: toUrl('model.glb'),
    isoPreviewUrl: toUrl('preview_iso.png'),
    topPreviewUrl: toUrl('preview_top.png'),
    blueprintSvgUrl: toUrl('blueprint.svg'),
    scultaUrl: toUrl('scene.sculta'),
    files: {
      glbFile,
      isoPngFile,
      topPngFile,
      svgFile,
      scultaFile,
    },
    stats,
  };
}
