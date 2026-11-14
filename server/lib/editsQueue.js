/**
 * Concurrency-controlled queue for heavy ZeroEdits / Pipeline A operations
 * (FFmpeg remuxing, audio muxing, Python Earshot SFX rendering, AI storyboarding).
 * Prevents 100+ concurrent users from spawning unbounded FFmpeg/Python processes
 * and crashing a Railway container.
 */

const DEFAULT_CONCURRENCY = Math.max(1, parseInt(process.env.EDITS_QUEUE_CONCURRENCY || '6', 10));

class EditsConcurrencyQueue {
  constructor(maxConcurrent = DEFAULT_CONCURRENCY) {
    this.maxConcurrent = maxConcurrent;
    this.activeCount = 0;
    this.waiting = [];
    this.completedCount = 0;
    this.failedCount = 0;
  }

  /**
   * Runs an async task with bounded concurrency.
   * Resolves/rejects with the task's own return value/error.
   */
  run(label, taskFn) {
    return new Promise((resolve, reject) => {
      const execute = async () => {
        this.activeCount += 1;
        try {
          const result = await taskFn();
          this.completedCount += 1;
          resolve(result);
        } catch (err) {
          this.failedCount += 1;
          reject(err);
        } finally {
          this.activeCount = Math.max(0, this.activeCount - 1);
          this._drain();
        }
      };

      if (this.activeCount < this.maxConcurrent) {
        execute();
      } else {
        this.waiting.push({ label, execute, enqueuedAt: Date.now() });
      }
    });
  }

  _drain() {
    while (this.activeCount < this.maxConcurrent && this.waiting.length > 0) {
      const next = this.waiting.shift();
      if (next) next.execute();
    }
  }

  getStats() {
    return {
      maxConcurrent: this.maxConcurrent,
      activeCount: this.activeCount,
      waitingCount: this.waiting.length,
      completedCount: this.completedCount,
      failedCount: this.failedCount,
    };
  }
}

export const editsRenderQueue = new EditsConcurrencyQueue(DEFAULT_CONCURRENCY);

