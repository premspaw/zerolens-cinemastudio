/**
 * Concurrency-controlled queue for heavy ZeroEdits / Pipeline A operations
 * (FFmpeg remuxing, audio muxing, Python Earshot SFX rendering, AI storyboarding).
 * Bounded concurrency + max waiting cap + wait timeout + live queue-position callbacks
 * prevent CPU/RAM thrashing and OOM restarts on Railway or Oracle ARM workers.
 */

const DEFAULT_CONCURRENCY = Math.max(1, parseInt(process.env.EDITS_QUEUE_CONCURRENCY || '2', 10));
const DEFAULT_MAX_WAITING = Math.max(4, parseInt(process.env.EDITS_QUEUE_MAX_WAITING || '24', 10));
const DEFAULT_WAIT_TIMEOUT_MS = Math.max(15000, parseInt(process.env.EDITS_QUEUE_WAIT_TIMEOUT_MS || '180000', 10));

class EditsConcurrencyQueue {
  constructor(
    maxConcurrent = DEFAULT_CONCURRENCY,
    { maxWaiting = DEFAULT_MAX_WAITING, waitTimeoutMs = DEFAULT_WAIT_TIMEOUT_MS } = {}
  ) {
    this.maxConcurrent = maxConcurrent;
    this.maxWaiting = maxWaiting;
    this.waitTimeoutMs = waitTimeoutMs;
    this.activeCount = 0;
    this.waiting = [];
    this.completedCount = 0;
    this.failedCount = 0;
  }

  /**
   * Runs an async task with bounded concurrency, backpressure, and queue position updates.
   * @param {string} label
   * @param {() => Promise<any>} taskFn
   * @param {{ onQueuePosition?: (pos: number, totalWaiting: number) => void, waitTimeoutMs?: number }} [options]
   */
  run(label, taskFn, options = {}) {
    return new Promise((resolve, reject) => {
      if (this.activeCount >= this.maxConcurrent && this.waiting.length >= this.maxWaiting) {
        const busyErr = new Error(
          `Render queue is currently full (${this.waiting.length} jobs waiting). Please retry in a few seconds.`
        );
        busyErr.statusCode = 429;
        busyErr.queuePosition = this.waiting.length + 1;
        busyErr.retryAfter = 15;
        this.failedCount += 1;
        return reject(busyErr);
      }

      let waitTimer = null;
      const clearWaitTimer = () => {
        if (waitTimer) {
          clearTimeout(waitTimer);
          waitTimer = null;
        }
      };

      const execute = async () => {
        clearWaitTimer();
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
        const entry = {
          label,
          execute,
          enqueuedAt: Date.now(),
          onQueuePosition: typeof options?.onQueuePosition === 'function' ? options.onQueuePosition : null,
        };
        const timeoutMs = Number(options?.waitTimeoutMs) || this.waitTimeoutMs;
        waitTimer = setTimeout(() => {
          const idx = this.waiting.indexOf(entry);
          if (idx !== -1) this.waiting.splice(idx, 1);
          const timeoutErr = new Error(`Render queue wait timed out after ${Math.round(timeoutMs / 1000)}s`);
          timeoutErr.statusCode = 503;
          timeoutErr.retryAfter = 10;
          this.failedCount += 1;
          this._notifyQueuePositions();
          reject(timeoutErr);
        }, timeoutMs);
        if ( typeof waitTimer.unref === 'function') waitTimer.unref();

        this.waiting.push(entry);
        this._notifyQueuePositions();
      }
    });
  }

  _notifyQueuePositions() {
    const total = this.waiting.length;
    for (let i = 0; i < total; i++) {
      const item = this.waiting[i];
      if (item?.onQueuePosition) {
        try {
          item.onQueuePosition(i + 1, total);
        } catch (_) {}
      }
    }
  }

  _drain() {
    while (this.activeCount < this.maxConcurrent && this.waiting.length > 0) {
      const next = this.waiting.shift();
      if (next) next.execute();
    }
    if (this.waiting.length > 0) {
      this._notifyQueuePositions();
    }
  }

  getStats() {
    return {
      maxConcurrent: this.maxConcurrent,
      maxWaiting: this.maxWaiting,
      activeCount: this.activeCount,
      waitingCount: this.waiting.length,
      completedCount: this.completedCount,
      failedCount: this.failedCount,
    };
  }
}

export const editsRenderQueue = new EditsConcurrencyQueue(DEFAULT_CONCURRENCY);
