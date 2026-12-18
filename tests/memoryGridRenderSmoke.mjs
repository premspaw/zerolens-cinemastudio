import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { renderMemoryGridYearRecap, resolveMemoryGridPhotos, MEMORY_GRID_YEAR_RECAP_CONFIG as config } from '../server/services/memoryGridYearRecapRenderer.js';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'grid-check-'));
const ff = process.env.REELS_FFMPEG_PATH || 'ffmpeg';
const run = args => execFileSync(ff, ['-v', 'error', '-xerror', ...args]);
try {
    run(['-f', 'lavfi', '-i', 'testsrc2=size=1200x1600:rate=10', '-frames:v', '30',
        '-threads', '1', path.join(root, '%d.jpg')]);
    const files = Array.from({ length: 30 }, (_, i) => ({ path: path.join(root, (i + 1) + '.jpg') }));
    for (let n = 6; n <= 30; n++) {
        const selected = files.slice(0, n);
        const slots = resolveMemoryGridPhotos(selected);
        assert.equal(new Set(slots).size, n);
        assert.ok(slots.every(item => selected.includes(item)));
        assert.equal(new Set(config.groups.map(g => slots[g.photoIndices.at(-1)])).size, 6);
    }
    const music = path.join(root, 'song.wav');
    run(['-f', 'lavfi', '-i', 'sine=frequency=400:duration=2', music]);
    for (const count of [6, 30]) {
        const result = await renderMemoryGridYearRecap({
            files: files.slice(0, count), outputDir: root,
            texts: { headerText: "Hemanth's year: 100% fun" },
            grade: count === 6 ? 'original' : 'crisp_pop',
            audioPath: count === 6 ? null : music,
        });
        const frameBytes = run(['-i', result.outputPath, '-map', '0:v', '-vf', 'scale=4:4',
            '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-']);
        assert.equal(frameBytes.length, 366 * 4 * 4 * 3);
        run(['-i', result.outputPath, '-map', '0:a', '-f', 'null', '-']);
        console.log('Memory Grid verified', count, result.renderTimeMs);
    }
} finally {
    fs.rmSync(root, { recursive: true, force: true });
}
