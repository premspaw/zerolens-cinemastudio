/* ─── URL NORMALIZATION & DEDUPLICATION HELPERS ─────────────────── */
/* ─── URL NORMALIZATION & DEDUPLICATION HELPERS ─────────────────── */
const getNormalizedPath = (url) => {
  if (!url || typeof url !== 'string') return '';
  let target = url;
  if (target.includes('/api/proxy-image')) {
    try {
      const u = new URL(target.startsWith('http') ? target : `http://localhost${target}`);
      const decoded = u.searchParams.get('url');
      if (decoded) {
        target = decoded;
      }
    } catch (_) {
      /* ignore */
    }
  }
  try {
    if (target.startsWith('http://') || target.startsWith('https://')) {
      return new URL(target).pathname;
    }
  } catch (_) {
    /* ignore */
  }
  if (target.startsWith('/')) {
    return target;
  }
  if (!target.includes(':') && !target.startsWith('data:') && !target.startsWith('blob:')) {
    return '/' + target;
  }
  return target;
};

const deduplicateGallery = (items) => {
  if (!Array.isArray(items)) return [];
  const seenPaths = new Set();
  const seenIds = new Set();
  const result = [];
  for (const item of items) {
    if (!item) continue;
    // Always preserve generating or loading items
    if (item.status === 'generating' || item.loading) {
      result.push(item);
      continue;
    }
    if (!item.url) continue;
    const path = getNormalizedPath(item.url);
    const idStr = String(item.id || '');
    if (idStr && seenIds.has(idStr)) continue;
    if (path && seenPaths.has(path)) {
      const existingIdx = result.findIndex(r => getNormalizedPath(r.url) === path);
      if (existingIdx !== -1) {
        result[existingIdx] = { ...result[existingIdx], ...item };
      }
      continue;
    }
    if (path) seenPaths.add(path);
    if (idStr) seenIds.add(idStr);
    result.push(item);
  }
  return result;
};

const extractItemTimestamp = (asset) => {
  if (!asset) return 0;
  if (asset.loading || asset.status === 'generating' || asset.isLoader) return Date.now() + 10000000;
  if (asset.created_at) {
    const t = new Date(asset.created_at).getTime();
    if (!isNaN(t) && t > 0) return t;
  }
  if (asset.createdAt) {
    const t = typeof asset.createdAt === 'number' ? asset.createdAt : new Date(asset.createdAt).getTime();
    if (!isNaN(t) && t > 0) return t;
  }
  const idMatch = String(asset.id || '').match(/(\d{13})/);
  if (idMatch) {
    const t = Number(idMatch[1]);
    if (!isNaN(t) && t > 1000000000000) return t;
  }
  const strMatch = String(asset.url || asset.name || '').match(/(\d{13})/);
  if (strMatch) {
    const t = Number(strMatch[1]);
    if (!isNaN(t) && t > 1000000000000) return t;
  }
  if (asset.date && asset.date !== 'Recently') {
    const t = new Date(asset.date).getTime();
    if (!isNaN(t) && t > 0) return t;
  }
  if (typeof asset.timestamp === 'number' && asset.timestamp > 0) return asset.timestamp;
  if (typeof asset.ts === 'number' && asset.ts > 0) return asset.ts;
  return 0;
};

function formatRelativeTime(timestamp) {
  if (!timestamp) return '';
  const now = Date.now();
  const tsNum = Number(timestamp);
  if (tsNum > now + 60000) return 'Generating...';
  const diffSec = Math.max(0, Math.floor((now - tsNum) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}


export { getNormalizedPath, deduplicateGallery, extractItemTimestamp, formatRelativeTime };
