import net from 'net';

/**
 * Resolves the Redis connection URL from Railway / standard environment variables.
 * Returns null if no explicit Redis configuration is present and local fallback is disabled.
 */
export function resolveRedisUrl({ allowLocalDefault = false } = {}) {
  if (process.env.REDIS_URL && process.env.REDIS_URL.trim()) {
    return process.env.REDIS_URL.trim();
  }
  if (process.env.REDISHOST) {
    const user = encodeURIComponent(process.env.REDISUSER || 'default');
    const pass = process.env.REDISPASSWORD ? `:${encodeURIComponent(process.env.REDISPASSWORD)}` : '';
    const auth = pass ? `${user}${pass}@` : '';
    const port = process.env.REDISPORT || '6379';
    return `redis://${auth}${process.env.REDISHOST}:${port}`;
  }
  return allowLocalDefault ? 'redis://127.0.0.1:6379' : null;
}

/**
 * Performs a fast TCP reachability check before initializing ioredis / BullMQ,
 * preventing unhandled connection loops when Redis is not running locally.
 */
export function isRedisReachable(redisUrl, timeoutMs = 3000) {
  return new Promise((resolve) => {
    if (!redisUrl) return resolve(false);
    try {
      const parsed = new URL(redisUrl);
      const host = parsed.hostname || '127.0.0.1';
      const port = parseInt(parsed.port || '6379', 10);
      const socket = net.createConnection({ host, port });
      socket.setTimeout(timeoutMs);
      socket.on('connect', () => {
        socket.destroy();
        resolve(true);
      });
      socket.on('error', () => {
        socket.destroy();
        resolve(false);
      });
      socket.on('timeout', () => {
        socket.destroy();
        resolve(false);
      });
    } catch (_) {
      resolve(false);
    }
  });
}

/**
 * Creates an ioredis connection configured for BullMQ (maxRetriesPerRequest: null).
 */
export async function createBullRedisConnection(redisUrl) {
  const { default: Redis } = await import('ioredis');
  const isTls = /^rediss:\/\//i.test(redisUrl);
  const conn = new Redis(redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    ...(isTls ? { tls: { rejectUnauthorized: false } } : {}),
    retryStrategy(times) {
      return Math.min(times * 500, 5000);
    },
  });
  return conn;
}

