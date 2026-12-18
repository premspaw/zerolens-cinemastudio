import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { renderMemoryGridYearRecap } from '../server/services/memoryGridYearRecapRenderer.js';

const execFileAsync = promisify(execFile);

async function main() {
    const publicTemplatesDir = path.resolve(process.cwd(), 'public', 'templates');
    fs.mkdirSync(publicTemplatesDir, { recursive: true });

    console.log('[MemoryGridDemo] Rendering preview using the exact same FFmpeg pipeline as final export...');
    const result = await renderMemoryGridYearRecap({
        files: [],
        allowDefaultOnly: true,
        audioPath: null, // No music
        sfxEnabled: false, // No sound effects
        grade: 'original',
        outroEnabled: false, // No Instagram outro tag
        texts: { headerText: 'my year 2026' },
        backgroundColor: '#FFFFFF',
        outputDir: publicTemplatesDir,
        onProgress: (pct, label) => console.log(`[MemoryGridDemo] ${pct}% — ${label}`),
    });

    const finalDemoPath = path.join(publicTemplatesDir, 'memory-grid-year-recap-demo.mp4');
    if (fs.existsSync(finalDemoPath)) fs.unlinkSync(finalDemoPath);
    fs.renameSync(result.outputPath, finalDemoPath);

    // Extract a crisp poster thumbnail at 7.9s (completed 2x3 collage before outro fade)
    const posterPath = path.join(publicTemplatesDir, 'memory-grid-year-recap-poster.jpg');
    await execFileAsync('ffmpeg', [
        '-y',
        '-ss', '7.9',
        '-i', finalDemoPath,
        '-frames:v', '1',
        '-q:v', '2',
        posterPath,
    ], { windowsHide: true });

    console.log(`[MemoryGridDemo] Done! Video: ${finalDemoPath} (${result.durationSec}s, rendered in ${(result.renderTimeMs / 1000).toFixed(1)}s)`);
    console.log(`[MemoryGridDemo] Poster: ${posterPath}`);
}

main().catch((err) => {
    console.error('[MemoryGridDemo] Failed:', err);
    process.exit(1);
});
