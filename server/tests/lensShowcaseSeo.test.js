import test from 'node:test';
import assert from 'node:assert/strict';
import { LANDING_ASSETS } from '../../src/config/landingAssets.js';
import {
  extractSeoShowcaseVideos,
  generateDynamicSitemapXml,
  injectRouteSeoMeta,
  NOINDEX_ROUTES,
} from '../lib/seoRouteMeta.js';
import { slugifySeoAssetName } from '../services/landingAssetsStore.js';

test('extractSeoShowcaseVideos collects distinct Lens category videos with SEO metadata', () => {
  const videos = extractSeoShowcaseVideos(LANDING_ASSETS);
  assert.ok(videos.length >= 12, `Expected >= 12 unique showcase videos, got ${videos.length}`);

  const categories = new Set(videos.map((v) => v.category));
  assert.ok(categories.has('Viral Short Reel'));
  assert.ok(categories.has('My Ad · UGC'));
  assert.ok(categories.has('Micro Drama'));
  assert.ok(categories.has('Marketing'));
  assert.ok(categories.has('Trending'));
  assert.ok(categories.has('4K Creatives'));

  for (const v of videos) {
    assert.ok(v.contentUrl.startsWith('https://'));
    assert.ok(v.thumbnailUrl.startsWith('https://'));
    assert.equal(v.contentUrl.endsWith('.mp4_'), false, 'Should exclude broken .mp4_ URLs');
  }
});

test('generateDynamicSitemapXml includes Google Video Sitemap namespace and <video:video> entries', () => {
  const xml = generateDynamicSitemapXml(LANDING_ASSETS);
  assert.match(xml, /xmlns:video="http:\/\/www\.google\.com\/schemas\/sitemap-video\/1\.1"/);
  assert.match(xml, /<video:video>/);
  assert.match(xml, /<video:content_loc>https:\/\/cdn\.zerolens\.in\//);
  assert.match(xml, /<video:thumbnail_loc>https:\/\/zerolens\.in\//);
});

test('injectRouteSeoMeta injects VideoObject ItemList JSON-LD and SSR video links on /', () => {
  const baseHtml = '<!doctype html><html><head><title>Old</title></head><body><div id="root"></div></body></html>';
  const rendered = injectRouteSeoMeta(baseHtml, '/', LANDING_ASSETS);
  assert.match(rendered, /"@type":"VideoObject"/);
  assert.match(rendered, /Featured AI Reels, Micro Dramas &amp; Commercials/);
  assert.ok(NOINDEX_ROUTES.has('/admin'));
});

test('slugifySeoAssetName creates clean SEO file slugs', () => {
  assert.equal(slugifySeoAssetName('Midnight Episode 01.MP4'), 'midnight-episode-01');
  assert.equal(slugifySeoAssetName('   ', 'micro-drama-reel'), 'micro-drama-reel');
});

