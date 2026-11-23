#!/usr/bin/env node
/**
 * Submit ZeroLens URLs to IndexNow (Bing, Yandex, Seznam, Naver, ChatGPT Search).
 *
 * Usage:
 *   npm run seo:indexnow                                    # Submit all sitemap URLs
 *   npm run seo:indexnow -- --dry-run                       # Preview JSON payload without sending
 *   npm run seo:indexnow -- https://zerolens.in/pricing     # Submit one or more specific URLs
 */
import { generateDynamicSitemapXml } from '../server/lib/seoRouteMeta.js';

const HOST = process.env.INDEXNOW_HOST || 'zerolens.in';
const KEY = (process.env.INDEXNOW_KEY || '7f4e9b2c1a8d60e53b9f1c4d2e8a706b').trim();
const ENDPOINT = process.env.INDEXNOW_ENDPOINT || 'https://api.indexnow.org/indexnow';

if (!/^[a-zA-Z0-9-]{8,128}$/.test(KEY)) {
  console.error('Invalid INDEXNOW_KEY: must be 8-128 chars of [a-zA-Z0-9-].');
  process.exit(1);
}

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const explicitUrls = args.filter((a) => /^https?:\/\//i.test(a));

let urlList = explicitUrls;
if (urlList.length === 0) {
  const xml = generateDynamicSitemapXml();
  urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
}

const payload = {
  host: HOST,
  key: KEY,
  keyLocation: `https://${HOST}/${KEY}.txt`,
  urlList,
};

if (dryRun) {
  console.log('[DRY RUN] POST', ENDPOINT);
  console.log(JSON.stringify(payload, null, 2));
  process.exit(0);
}

console.log(`Submitting ${urlList.length} URL(s) to ${ENDPOINT} for host ${HOST}...`);

const res = await fetch(ENDPOINT, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
});

const text = await res.text();
if (res.status === 200 || res.status === 202) {
  console.log(`IndexNow accepted (${res.status}). ${urlList.length} URL(s) submitted.`);
} else {
  console.error(`IndexNow failed (${res.status}): ${text}`);
  process.exit(1);
}

