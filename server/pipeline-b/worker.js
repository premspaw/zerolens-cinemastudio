// server/pipeline-b/worker.js — Standalone Railway Worker Entrypoint for Pipeline B
// Connects to Railway Redis (REDIS_URL) and processes heavy FFmpeg/Argon/Hydrogen jobs
// independently of the web API service.
// Strict ZeroLens Law: File must remain <= 600 lines.

import 'dotenv/config';
import { globalPipelineBQueue } from './queue/jobQueue.js';

async function startWorker() {
  process.env.PIPELINE_B_ROLE = 'worker';
  await globalPipelineBQueue._initPromise;

  if (!globalPipelineBQueue.isBullActive || !globalPipelineBQueue.bullWorker) {
    console.error('[PIPELINE-B-WORKER] ❌ Redis/BullMQ is not reachable. Set REDIS_URL to run the worker service.');
    process.exit(1);
  }

  console.log(`[PIPELINE-B-WORKER] 🚀 Standalone Worker online (concurrency: ${globalPipelineBQueue.maxConcurrent})`);

  const shutdown = async (sig) => {
    console.log(`[PIPELINE-B-WORKER] Received ${sig}, closing worker gracefully...`);
    try { await globalPipelineBQueue.bullWorker?.close(); } catch (_) {}
    try { await globalPipelineBQueue.redisClient?.quit(); } catch (_) {}
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startWorker().catch((err) => {
  console.error('[PIPELINE-B-WORKER] Fatal startup error:', err);
  process.exit(1);
});

