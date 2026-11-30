/**
 * Production concurrency-controlled queue for Image Generation & Inpaint routes
 * (`POST /api/generate-image`, `POST /api/edit-image`).
 *
 * Prevents upstream 429 rate-limit cascades and Node/Railway OOM spikes under
 * high concurrent traffic by enforcing:
 *   - Bounded global concurrency (IMAGE_QUEUE_CONCURRENCY, default 8)
 *   - Per-user concurrency cap (IMAGE_QUEUE_MAX_PER_USER, default 3) so one user
 *     cannot starve other users
 *   - Max waiting cap (IMAGE_QUEUE_MAX_WAITING, default 60) with clean HTTP 429
 *   - Queue wait timeout (IMAGE_QUEUE_WAIT_TIMEOUT_MS, default 45s) with HTTP 503
 *   - Cooperative AbortSignal eviction while waiting (instant credit refund on cancel)
 */

const DEFAULT_CONCURRENCY = Math.max(1, parseInt(process.env.IMAGE_QUEUE_CONCURRENCY || '8', 10));
const DEFAULT_MAX_PER_USER = Math.max(1, parseInt(process.env.IMAGE_QUEUE_MAX_PER_USER || '3', 10));
const DEFAULT_MAX_WAITING = Math.max(8, parseInt(process.env.IMAGE_QUEUE_MAX_WAITING || '60', 10));
const DEFAULT_WAIT_TIMEOUT_MS = Math.max(10000, parseInt(process.env.IMAGE_QUEUE_WAIT_TIMEOUT_MS || '45000', 10));

export class ImageGenerationQueue {
  constructor({
    maxConcurrent = DEFAULT_CONCURRENCY,
    maxPerUser = DEFAULT_MAX_PER_USER,
    maxWaiting = DEFAULT_MAX_WAITING,
    waitTimeoutMs = DEFAULT_WAIT_TIMEOUT_MS,
  } = {}) {
    this.maxConcurrent = maxConcurrent;
    this.maxPerUser = maxPerUser;
    this.maxWaiting = maxWaiting;
    this.waitTimeoutMs = waitTimeoutMs;

    this.activeCount = 0;
    this.activeByUser = new Map();
    this.waiting = [];

    this.completedCount = 0;
    this.failedCount = 0;
    this.cancelledInQueueCount = 0;
    this.rejectedBusyCount = 0;
  }

  _canRunNow(userKey) {
    if (this.activeCount >= this.maxConcurrent) return false;
    if (!userKey) return true;
    const userActive = this.activeByUser.get(userKey) || 0;
    return userActive < this.maxPerUser;
  }

  _incrementActive(userKey) {
    this.activeCount += 1;
    if (userKey) {
      this.activeByUser.set(userKey, (this.activeByUser.get(userKey) || 0) + 1);
    }
  }

  _decrementActive(userKey) {
    this.activeCount = Math.max(0, this.activeCount - 1);
    if (userKey) {
      const next = (this.activeByUser.get(userKey) || 1) - 1;
      if (next <= 0) this.activeByUser.delete(userKey);
      else this.activeByUser.set(userKey, next);
    }
  }

  /**
   * Enqueues and runs an image task respecting global + per-user concurrency limits.
   * @param {() => Promise<any>} taskFn
   * @param {{ userId?: string, label?: string, signal?: AbortSignal, waitTimeoutMs?: number }} [options]
   */
  run(taskFn, options = {}) {
    const userKey = options?.userId ? String(options.userId) : '';
    const signal = options?.signal || null;

    if (signal?.aborted) {
      const abortErr = new Error('Image generation cancelled before starting.');
      abortErr.status = 499;
      abortErr.code = 'generation_cancelled';
      return Promise.reject(abortErr);
    }

    return new Promise((resolve, reject) => {
      if (!this._canRunNow(userKey) && this.waiting.length >= this.maxWaiting) {
        this.rejectedBusyCount += 1;
        const busyErr = new Error(
          `Image studio is experiencing high demand (${this.waiting.length} jobs queued). Please retry in a few seconds.`
        );
        busyErr.status = 429;
        busyErr.code = 'queue_full';
        busyErr.retryAfter = 10;
        return reject(busyErr);
      }

      let settled = false;
      let waitTimer = null;

      const cleanupListeners = () => {
        if (waitTimer) {
          clearTimeout(waitTimer);
          waitTimer = null;
        }
        if (signal && onAbort) {
          signal.removeEventListener('abort', onAbort);
        }
      };

      const execute = async () => {
        if (settled) return;
        cleanupListeners();
        if (signal?.aborted) {
          settled = true;
          this.cancelledInQueueCount += 1;
          const abortErr = new Error('Image generation cancelled.');
          abortErr.status = 499;
          abortErr.code = 'generation_cancelled';
          reject(abortErr);
          this._drain();
          return;
        }

        this._incrementActive(userKey);
        try {
          const result = await taskFn();
          this.completedCount += 1;
          settled = true;
          resolve(result);
        } catch (err) {
          this.failedCount += 1;
          settled = true;
          reject(err);
        } finally {
          this._decrementActive(userKey);
          this._drain();
        }
      };

      const entry = {
        userKey,
        label: options?.label || 'image-gen',
        execute,
        enqueuedAt: Date.now(),
      };

      const onAbort = () => {
        if (settled) return;
        const idx = this.waiting.indexOf(entry);
        if (idx !== -1) {
          this.waiting.splice(idx, 1);
          cleanupListeners();
          settled = true;
          this.cancelledInQueueCount += 1;
          const abortErr = new Error('Image generation cancelled while waiting in queue.');
          abortErr.status = 499;
          abortErr.code = 'generation_cancelled';
          reject(abortErr);
          this._drain();
        }
      };

      if (this._canRunNow(userKey)) {
        execute();
        return;
      }

      if (signal) {
        signal.addEventListener('abort', onAbort, { once: true });
      }

      const timeoutMs = Number(options?.waitTimeoutMs) || this.waitTimeoutMs;
      waitTimer = setTimeout(() => {
        if (settled) return;
        const idx = this.waiting.indexOf(entry);
        if (idx !== -1) this.waiting.splice(idx, 1);
        cleanupListeners();
        settled = true;
        this.failedCount += 1;
        const timeoutErr = new Error(
          `Image queue wait timed out after ${Math.round(timeoutMs / 1000)}s. Your Shorts credits were refunded — please retry.`
        );
        timeoutErr.status = 503;
        timeoutErr.code = 'queue_timeout';
        timeoutErr.retryAfter = 10;
        reject(timeoutErr);
        this._drain();
      }, timeoutMs);
      if (typeof waitTimer.unref === 'function') waitTimer.unref();

      this.waiting.push(entry);
    });
  }

  _drain() {
    if (this.waiting.length === 0 || this.activeCount >= this.maxConcurrent) return;
    // Pick the first waiting entry whose user is below maxPerUser (fair FIFO with per-user cap)
    for (let i = 0; i < this.waiting.length; i += 1) {
      if (this.activeCount >= this.maxConcurrent) break;
      const candidate = this.waiting[i];
      if (this._canRunNow(candidate.userKey)) {
        this.waiting.splice(i, 1);
        i -= 1;
        candidate.execute();
      }
    }
  }

  getStats() {
    return {
      mode: 'concurrency-queue',
      active: this.activeCount,
      waiting: this.waiting.length,
      activeUsers: this.activeByUser.size,
      maxConcurrent: this.maxConcurrent,
      maxPerUser: this.maxPerUser,
      maxWaiting: this.maxWaiting,
      completed: this.completedCount,
      failed: this.failedCount,
      cancelledInQueue: this.cancelledInQueueCount,
      rejectedBusy: this.rejectedBusyCount,
    };
  }
}

export const imageGenerationQueue = new ImageGenerationQueue();
export default imageGenerationQueue;

