import fs from 'node:fs';
import path from 'node:path';
import { sanitizeUserId } from './editTableR2Store.js';

export function mountEditTableHistoryRoute(router, runsRoot) {
  router.get('/edit-table/history', (req, res) => {
    try {
      if (!fs.existsSync(runsRoot)) return res.json({ success: true, runs: [], rawClips: [] });
      const requestedUserId = sanitizeUserId(req.query?.userId);
      const allRuns = fs.readdirSync(runsRoot, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && /^[a-zA-Z0-9_-]{1,96}$/.test(entry.name))
        .map((entry) => {
          const folder = path.join(runsRoot, entry.name);
          const statePath = path.join(folder, 'edit_table.json');
          const fallbackPath = path.join(folder, 'state.json');
          const file = fs.existsSync(statePath) ? statePath : fallbackPath;
          if (!fs.existsSync(file)) return null;
          try {
            const state = JSON.parse(fs.readFileSync(file, 'utf8'));
            if (sanitizeUserId(state?.userId) !== requestedUserId) return null;
            return {
              runId: entry.name,
              updatedAt: fs.statSync(file).mtime.toISOString(),
              duration: Number(state?.metadata?.duration || state?.editPlan?.cleanDuration || 0),
              name: String(state?.sourceClips?.[0]?.name || state?.filename || state?.originalName || 'Edited video'),
              rawLibraryOnly: Boolean(state?.rawLibraryOnly),
              sourceClips: Array.isArray(state?.sourceClips)
                ? state.sourceClips.map((clip) => ({
                    id: String(clip.id || ''),
                    name: String(clip.name || 'Raw clip'),
                    duration: Number(clip.duration) || 0,
                    rawStart: Number(clip.rawStart) || 0,
                    rawEnd: Number(clip.rawEnd) || 0,
                    sizeBytes: Number(clip.sizeBytes) || 0,
                  }))
                : [],
            };
          } catch { return null; }
        })
        .filter(Boolean)
        .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
      const rawClips = allRuns
        .filter((run) => run.rawLibraryOnly)
        .flatMap((run) => run.sourceClips.map((clip) => ({ ...clip, runId: run.runId })))
        .slice(0, 5);
      const runs = allRuns.filter((run) => !run.rawLibraryOnly).slice(0, 15);
      return res.json({ success: true, runs, rawClips });
    } catch (err) {
      console.error('[EDIT_TABLE_HISTORY_ERROR]:', err);
      return res.status(500).json({ success: false, error: 'Could not load Edit Table history.' });
    }
  });
}
