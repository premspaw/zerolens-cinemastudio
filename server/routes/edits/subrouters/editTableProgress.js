export function startEditTableProgressHeartbeat(report, {
  initialProgress,
  maxProgress,
  estimateProgress,
  getStep,
  errorTag = 'EDIT_TABLE_PROGRESS',
  intervalMs = 3000,
}) {
  let progress = initialProgress;
  let queue = Promise.resolve();
  const publish = (nextProgress, step) => {
    progress = Math.max(progress, Math.min(maxProgress, Number(nextProgress) || initialProgress));
    queue = queue
      .catch(() => {})
      .then(() => report(progress, step))
      .catch((err) => console.warn(`[${errorTag}_ERROR]:`, err?.message || err));
    return queue;
  };
  const startedAt = Date.now();
  const timer = setInterval(() => {
    const elapsedSec = Math.floor((Date.now() - startedAt) / 1000);
    void publish(estimateProgress(elapsedSec), getStep(elapsedSec));
  }, intervalMs);
  timer.unref?.();
  return {
    publish,
    get progress() { return progress; },
    async stop() {
      clearInterval(timer);
      await queue;
    },
  };
}
