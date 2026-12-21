import {
  buildFloorplan3D,
  checkScultaAvailability,
  INTERIOR_STYLE_PRESETS,
  normalizeFloorplanLayout,
} from '../../services/scultaFloorplanService.js';

export function getRealEstate3dToolDefinitions() {
  return [
    {
      name: 'build_floorplan_3d',
      description:
        'Compile an exact 2D floor plan layout (rooms with x, y, width, length, units, wall_height) into a deterministic, watertight 3D house model (.glb) + Isometric 3D cutaway PNG + Top-Down Dollhouse PNG + SVG blueprint using the headless Sculta 3D engine (0 credits, GPU-free). Use this BEFORE generate_image and generate_video so every room photo and walkthrough clip obeys the exact floor plan geometry, wall layout, doorways, and proportions.',
      inputSchema: {
        type: 'object',
        properties: {
          property: {
            type: 'string',
            description: 'Property title or type (e.g. "2BHK East-Facing Apartment", "3BHK Villa").',
          },
          units: {
            type: 'string',
            enum: ['ft', 'm'],
            description: 'Measurement unit for room coordinates and dimensions (default: "ft").',
          },
          wall_height: {
            type: 'number',
            description: 'Ceiling/wall height in chosen units (default: 10 ft or 3.0 m).',
          },
          style: {
            type: 'string',
            enum: Object.keys(INTERIOR_STYLE_PRESETS),
            description: 'Interior design material preset for the 3D model.',
          },
          rooms: {
            type: 'array',
            description: 'List of rooms with exact 2D coordinates and dimensions extracted from the uploaded floor plan.',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', description: 'Room label (e.g. "Living Room", "Kitchen", "Master Bedroom", "Balcony").' },
                type: {
                  type: 'string',
                  enum: ['living', 'kitchen', 'bedroom', 'dining', 'bathroom', 'balcony', 'foyer', 'study'],
                  description: 'Room functional type for flooring & furniture massing.',
                },
                x: { type: 'number', description: 'Bottom-left X coordinate in floor plan units.' },
                y: { type: 'number', description: 'Bottom-left Y coordinate in floor plan units.' },
                width: { type: 'number', description: 'Room width along X axis.' },
                length: { type: 'number', description: 'Room length/depth along Y axis.' },
              },
              required: ['name', 'x', 'y', 'width', 'length'],
            },
          },
        },
        required: ['rooms'],
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false,
      },
    },
  ];
}

export async function executeBuildFloorplan3d(args, user, deps = {}) {
  if (!user?.id) {
    throw new Error('Authentication required: user context missing.');
  }

  const rooms = Array.isArray(args?.rooms) ? args.rooms : [];
  if (!rooms.length) {
    throw new Error('rooms array is required with at least one room (name, x, y, width, length).');
  }

  const availability = await checkScultaAvailability();
  if (!availability.available) {
    throw new Error(`Sculta 3D engine is unavailable on this server: ${availability.error || 'unknown error'}`);
  }

  const normalized = normalizeFloorplanLayout({
    property: args?.property || 'Residential Floor Plan',
    units: args?.units || 'ft',
    wallHeight: args?.wall_height,
    style: args?.style || 'Minimalist Indian',
    rooms,
  });

  const publicBaseUrl = String(
    deps.publicBaseUrl || process.env.PUBLIC_URL || process.env.VITE_API_URL || 'https://zerolens.in',
  ).replace(/\/+$/, '');

  const result = await buildFloorplan3D(normalized, {
    style: normalized.style,
    size: 1024,
    publicBaseUrl,
  });

  return {
    build_id: result.buildId,
    style: result.style,
    glb_url: result.glbUrl,
    iso_preview_url: result.isoPreviewUrl,
    top_preview_url: result.topPreviewUrl,
    blueprint_svg_url: result.blueprintSvgUrl,
    layout: result.layout,
    cameras: result.cameras,
    next_steps:
      'Pass top_preview_url and iso_preview_url (along with the original 2D floor plan) as reference_image_url into generate_image for each room in walkthrough order, then animate each room with generate_video and stitch_movie_clips.',
  };
}
