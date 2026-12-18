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

let quotaWarningLogged = false;

/**
 * Performs a fast TCP + PING health check before initializing ioredis / BullMQ,
 * preventing unhandled connection or Upstash quota-exceeded retry loops.
 */
export async function isRedisReachable(redisUrl, timeoutMs = 3000) {
  if (!redisUrl) return false;
  const tcpOk = await new Promise((resolve) => {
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
  if (!tcpOk) return false;

  // Verify Redis actually accepts commands (catches Upstash "ERR max requests limit exceeded" & auth errors)
  let probe;
  try {
    const { default: Redis } = await import('ioredis');
    const isTls = /^rediss:\/\//i.test(redisUrl);
    probe = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 0,
      enableReadyCheck: false,
      enableOfflineQueue: false,
      connectTimeout: timeoutMs,
      ...(isTls ? { tls: { rejectUnauthorized: false } } : {}),
      retryStrategy: () => null,
    });
    probe.on('error', () => {});
    await Promise.race([
      probe.connect().then(() => probe.set('zerolens:health:probe', '1', 'EX', 5)),
      new Promise((_, reject) => setTimeout(() => reject(new Error('redis probe timeout')), timeoutMs).unref()),
    ]);
    return true;
  } catch (err) {
    const msg = String(err?.message || '');
    if (/max requests limit exceeded/i.test(msg) && !quotaWarningLogged) {
      quotaWarningLogged = true;
      console.warn('[REDIS] Upstash request limit reached (500k/500k) — falling back to local in-memory queues cleanly.');
    }
    return false;
  } finally {
    try { probe?.disconnect(); } catch (_) {}
  }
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

let sharedKvClientPromise = null;
let sharedKvDisabledUntil = 0;

/**
 * Lightweight single-connection KV Redis client for durable job state across Cloud Run instances.
 * Supports:
 *   1. Upstash HTTP REST (UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN) — zero persistent sockets
 *   2. Upstash TLS (rediss://...) or Redis Cloud (redis://...) via a single shared ioredis client
 */
async function getSharedKvClient() {
  if (Date.now() < sharedKvDisabledUntil) return null;
  if (sharedKvClientPromise) return sharedKvClientPromise;

  const redisUrl = resolveRedisUrl({ allowLocalDefault: false });
  if (!redisUrl) return null;

  sharedKvClientPromise = (async () => {
    try {
      const ok = await isRedisReachable(redisUrl, 2000);
      if (!ok) {
        sharedKvDisabledUntil = Date.now() + 30_000;
        sharedKvClientPromise = null;
        return null;
      }
      const { default: Redis } = await import('ioredis');
      const isTls = /^rediss:\/\//i.test(redisUrl);
      const client = new Redis(redisUrl, {
        maxRetriesPerRequest: 2,
        enableReadyCheck: false,
        enableOfflineQueue: false,
        connectTimeout: 3000,
        ...(isTls ? { tls: { rejectUnauthorized: false } } : {}),
        retryStrategy(times) {
          if (times > 3) return null;
          return Math.min(times * 400, 1500);
        },
      });
      client.on('error', (err) => {
        const msg = String(err?.message || '');
        if (/max requests limit exceeded|max number of clients|WRONGPASS|NOAUTH|ENOTFOUND|ECONNREFUSED/i.test(msg)) {
          sharedKvDisabledUntil = Date.now() + 5 * 60_000;
          sharedKvClientPromise = null;
          try { client.disconnect(); } catch (_) {}
        }
      });
      return client;
    } catch (_) {
      sharedKvDisabledUntil = Date.now() + 30_000;
      sharedKvClientPromise = null;
      return null;
    }
  })();

  return sharedKvClientPromise;
}

export async function redisSetJson(key, value, ttlSec = 2700) {
  if (!key || value === undefined) return false;
  const raw = typeof value === 'string' ? value : JSON.stringify(value);
  if (raw.length > 4 * 1024 * 1024) return false; // Keep Redis lean (<4MB per job); larger payloads stay in R2

  const restUrl = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const restToken = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (restUrl && restToken) {
    try {
      const res = await fetch(restUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${restToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['SET', key, raw, 'EX', String(Math.max(60, Math.round(ttlSec)))]),
        signal: AbortSignal.timeout(2500),
      });
      if (res.ok) return true;
    } catch (_) {}
  }

  const client = await getSharedKvClient();
  if (!client) return false;
  try {
    await Promise.race([
      client.set(key, raw, 'EX', Math.max(60, Math.round(ttlSec))),
      new Promise((_, reject) => setTimeout(() => reject(new Error('redis timeout')), 2000)),
    ]);
    return true;
  } catch (_) {
    return false;
  }
}

export async function redisGetJson(key) {
  if (!key) return null;

  const restUrl = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const restToken = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (restUrl && restToken) {
    try {
      const res = await fetch(`${restUrl}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${restToken}` },
        signal: AbortSignal.timeout(2500),
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (typeof data?.result === 'string' && data.result) {
          return JSON.parse(data.result);
        }
      }
    } catch (_) {}
  }

  const client = await getSharedKvClient();
  if (!client) return null;
  try {
    const raw = await Promise.race([
      client.get(key),
      new Promise((resolve) => setTimeout(() => resolve(null), 2000)),
    ]);
    return typeof raw === 'string' && raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

export async function redisDel(key) {
  if (!key) return false;

  const restUrl = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const restToken = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (restUrl && restToken) {
    try {
      const res = await fetch(restUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${restToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['DEL', key]),
        signal: AbortSignal.timeout(2500),
      });
      if (res.ok) return true;
    } catch (_) {}
  }

  const client = await getSharedKvClient();
  if (!client) return false;
  try {
    await Promise.race([
      client.del(key),
      new Promise((_, reject) => setTimeout(() => reject(new Error('redis timeout')), 2000)),
    ]);
    return true;
  } catch (_) {
    return false;
  }
}

