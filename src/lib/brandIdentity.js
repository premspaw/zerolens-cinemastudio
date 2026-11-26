import { useAppStore } from '../store';

/**
 * ZeroLens Brand Identity Variable Module
 *
 * Single source of truth for reading, formatting, and injecting the user's
 * saved Brand Identity across Marketing, Image Generation, UGC, and Video pages.
 *
 * Usage in any React component:
 *   import { useBrandIdentity } from '../lib/brandIdentity';
 *   const { brand, promptVariable, isConfigured } = useBrandIdentity();
 *
 * Usage outside React (e.g. store actions or API helpers):
 *   import { getBrandIdentity, buildBrandPromptVariable } from '../lib/brandIdentity';
 *   const brand = getBrandIdentity();
 *   const promptBlock = buildBrandPromptVariable(brand);
 */

export function normalizeBrandIdentity(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const brandName = String(src.brandName || '').trim();
  const tagline = String(src.tagline || '').trim();
  const logoUrl = String(src.logoUrl || '').trim();
  const brandColor = /^#([0-9A-Fa-f]{6})$/.test(String(src.brandColor || '').trim())
    ? String(src.brandColor).trim().toUpperCase()
    : '';
  const whatTheyDo = String(src.whatTheyDo || '').trim();
  const tone = String(src.tone || '').trim();
  const founderName = String(src.founderName || '').trim();
  const phoneNumber = String(src.phoneNumber || '').trim();
  const address = String(src.address || '').trim();
  const instagramHandle = String(src.instagramHandle || '').trim();
  const website = String(src.website || '').trim();

  const isConfigured = Boolean(brandName || whatTheyDo || logoUrl);

  return {
    brandName,
    tagline,
    logoUrl,
    brandColor,
    whatTheyDo,
    tone,
    founderName,
    phoneNumber,
    address,
    instagramHandle,
    website,
    isConfigured,
  };
}

export function getBrandIdentity(profileOverride = null) {
  const profile = profileOverride || useAppStore.getState()?.userProfile;
  const bv = profile?.brand_voice || profile?.metadata?.brand_voice || null;
  return normalizeBrandIdentity(bv);
}

/**
 * Compiles the saved brand identity into a clean prompt variable block
 * ready to prepend/append to Marketing, Image, or Video prompts.
 */
export function buildBrandPromptVariable(brandInput) {
  const b = brandInput?.isConfigured !== undefined ? brandInput : normalizeBrandIdentity(brandInput);
  if (!b.isConfigured) return '';

  const lines = [];
  if (b.brandName) lines.push(`Brand: ${b.brandName}`);
  if (b.tagline) lines.push(`Tagline: "${b.tagline}"`);
  if (b.whatTheyDo) lines.push(`About: ${b.whatTheyDo}`);
  if (b.tone) lines.push(`Voice & Tone: ${b.tone}`);
  if (b.brandColor) lines.push(`Primary Brand Color: ${b.brandColor}`);
  if (b.website) lines.push(`Website: ${b.website}`);
  if (b.instagramHandle) lines.push(`Instagram: ${b.instagramHandle}`);
  if (b.address) lines.push(`Location: ${b.address}`);
  if (b.founderName) lines.push(`Founder: ${b.founderName}`);

  return `[BRAND_IDENTITY]\n${lines.join('\n')}\n[/BRAND_IDENTITY]`;
}

/**
 * Downloads the complete Brand Identity as a clean JSON file.
 */
export function downloadBrandIdentityJson(brandInput) {
  const b = brandInput?.isConfigured !== undefined ? brandInput : normalizeBrandIdentity(brandInput);
  const payload = {
    schema: 'zerolens.brand_identity.v1',
    exportedAt: new Date().toISOString(),
    brand: {
      brandName: b.brandName,
      tagline: b.tagline,
      whatTheyDo: b.whatTheyDo,
      tone: b.tone,
      brandColor: b.brandColor,
      logoUrl: b.logoUrl,
      founderName: b.founderName,
      phoneNumber: b.phoneNumber,
      address: b.address,
      instagramHandle: b.instagramHandle,
      website: b.website,
    },
    promptVariable: buildBrandPromptVariable(b),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const slug = (b.brandName || 'zerolens-brand').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug || 'brand'}-identity.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * React hook for live Brand Identity access anywhere in the app.
 */
export function useBrandIdentity() {
  const userProfile = useAppStore((s) => s.userProfile);
  const brand = getBrandIdentity(userProfile);
  const promptVariable = buildBrandPromptVariable(brand);
  return {
    brand,
    promptVariable,
    isConfigured: brand.isConfigured,
  };
}

