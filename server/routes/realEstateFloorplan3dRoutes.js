import express from 'express';
import {
  buildFloorplan3D,
  checkScultaAvailability,
  INTERIOR_STYLE_PRESETS,
  normalizeFloorplanLayout,
} from '../services/scultaFloorplanService.js';

export default function createRealEstateFloorplan3dRouter(deps = {}) {
  const router = express.Router();

  router.get('/status', async (_req, res) => {
    try {
      const status = await checkScultaAvailability();
      res.json({
        ...status,
        presets: Object.keys(INTERIOR_STYLE_PRESETS),
      });
    } catch (error) {
      res.status(500).json({ available: false, error: error.message || 'Could not inspect Sculta 3D engine.' });
    }
  });

  router.post('/build', async (req, res) => {
    try {
      const { layout, rooms, units, wallHeight, wallThickness, property, style, size } = req.body || {};
      const sourceLayout = layout && typeof layout === 'object'
        ? { ...layout, ...(style ? { style } : {}) }
        : {
            property: property || 'Residential Floor Plan',
            units: units || 'ft',
            wallHeight,
            wallThickness,
            style: style || 'Minimalist Indian',
            rooms: Array.isArray(rooms) ? rooms : undefined,
          };

      const normalized = normalizeFloorplanLayout(sourceLayout);
      if (!normalized.rooms.length) {
        return res.status(400).json({ error: 'Provide at least one room with width and length to build a 3D floor plan.' });
      }

      const publicBaseUrl = `${req.protocol}://${req.get('host')}`;
      const result = await buildFloorplan3D(normalized, {
        style: style || normalized.style,
        size: Number(size) || 1024,
        publicBaseUrl,
      });

      // Optionally mirror preview PNGs to cloud storage if upload helper is configured
      let cloudIsoUrl = result.isoPreviewUrl;
      let cloudTopUrl = result.topPreviewUrl;
      if (typeof deps.uploadLocalFileToCloud === 'function') {
        try {
          const [isoUpload, topUpload] = await Promise.all([
            deps.uploadLocalFileToCloud(result.files.isoPngFile, `real-estate/3d/${result.buildId}/preview_iso.png`, 'image/png'),
            deps.uploadLocalFileToCloud(result.files.topPngFile, `real-estate/3d/${result.buildId}/preview_top.png`, 'image/png'),
          ]);
          if (isoUpload) cloudIsoUrl = isoUpload;
          if (topUpload) cloudTopUrl = topUpload;
        } catch {
          // Local static /media/real-estate/3d URLs remain valid
        }
      }

      res.json({
        success: true,
        buildId: result.buildId,
        style: result.style,
        layout: result.layout,
        cameras: result.cameras,
        tourPath: result.tourPath,
        glbUrl: result.glbUrl,
        isoPreviewUrl: cloudIsoUrl,
        topPreviewUrl: cloudTopUrl,
        blueprintSvgUrl: result.blueprintSvgUrl,
        scultaUrl: result.scultaUrl,
        scultaCode: result.scultaCode,
        stats: result.stats,
      });
    } catch (error) {
      console.error('[RealEstate3D] Build failed:', error);
      res.status(500).json({
        error: error.message || 'Sculta 3D floor plan generation failed.',
      });
    }
  });

  return router;
}
