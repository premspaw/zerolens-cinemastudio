// server/pipeline-b/media/playwrightQueue.js — Concurrency Semaphore for Headless Chromium
// Prevents RAM exhaustion / OOM crashes when multiple users export or validate overlays concurrently.

const MAX_CONCURRENCY = Math.max(1, Number(process.env.PLAYWRIGHT_MAX_CONCURRENCY) || 2);

let activeCount = 0;
const waitQueue = [];

function acquireSlot() {
  if (activeCount < MAX_CONCURRENCY) {
    activeCount += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    waitQueue.push(resolve);
  });
}

function releaseSlot() {
  const next = waitQueue.shift();
  if (next) {
    next();
  } else {
    activeCount = Math.max(0, activeCount - 1);
  }
}

export async function withPlaywrightSlot(fn) {
  await acquireSlot();
  try {
    return await fn();
  } finally {
    releaseSlot();
  }
}

export function getPlaywrightQueueStats() {
  return {
    maxConcurrency: MAX_CONCURRENCY,
    active: activeCount,
    queued: waitQueue.length,
  };
}

