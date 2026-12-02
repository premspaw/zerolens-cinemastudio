import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Database,
  ExternalLink,
  Film,
  Globe,
  Image as ImageIcon,
  Link2,
  Loader2,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { LENS_CATEGORIES, resolveLandingAsset } from '../../../landing/landingData';
import { landingVideoPoster } from '../../../../config/landingMedia';
import { cn } from '../../../../lib/utils';

const EXTRA_DASHBOARD_POOLS = [
  {
    id: 'gallery-wall',
    focal: 'GRID',
    label: 'Bottom Output Gallery',
    shortDesc: 'Lower "Generated in Studio" multi-column showcase grid',
    assetKey: 'gallery',
    defaultTag: 'STUDIO',
    seoRoute: '/',
  },
  {
    id: 'cinema-widescreen',
    focal: '16:9',
    label: 'Cinema Widescreen Banner',
    shortDesc: 'Full-width 16:9 Cinema Director highlight video on dashboard',
    assetKey: 'cinemaAssets',
    defaultTag: 'CINEMA',
    seoRoute: '/cinematic-studio',
  },
];

const ALL_SHOWCASE_TABS = [...LENS_CATEGORIES, ...EXTRA_DASHBOARD_POOLS];

export function LensShowcaseAdminTab({
  assets,
  isUploading,
  isSaving,
  handleArrayChange,
  reorderCategoryItem,
  removeCategoryItem,
  uploadCategoryFiles,
  importCategoryFromLink,
  persistAssetsLive,
  setPickerConfig,
  setIsLibraryOpen,
}) {
  const [selectedCatId, setSelectedCatId] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = sessionStorage.getItem('zl_admin_lens_category');
        if (saved && ALL_SHOWCASE_TABS.some((c) => c.id === saved)) {
          sessionStorage.removeItem('zl_admin_lens_category');
          return saved;
        }
      } catch {
        // ignore
      }
    }
    return LENS_CATEGORIES[0].id;
  });

  const [quickMode, setQuickMode] = useState('phone'); // 'phone' | 'link'
  const [linkInput, setLinkInput] = useState('');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDesc, setQuickDesc] = useState('');
  const [expandedEditIdx, setExpandedEditIdx] = useState(null);

  const activeCategory =
    ALL_SHOWCASE_TABS.find((c) => c.id === selectedCatId) || LENS_CATEGORIES[0];
  const arrayName = activeCategory.assetKey;
  const items = Array.isArray(assets?.[arrayName]) ? assets[arrayName] : [];

  useEffect(() => {
    setExpandedEditIdx(null);
  }, [selectedCatId]);

  const handlePhoneFilesSelected = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const ok = await uploadCategoryFiles({
      files,
      arrayName,
      categoryId: activeCategory.id,
      defaultTag: activeCategory.defaultTag || 'STUDIO',
      defaultRoute: activeCategory.seoRoute || '/',
      customTitle: quickTitle,
      customDescription: quickDesc,
    });
    e.target.value = '';
    if (ok) {
      setQuickTitle('');
      setQuickDesc('');
    }
  };

  const handleLinkSubmit = async (e) => {
    e.preventDefault();
    if (!linkInput.trim()) return;
    const ok = await importCategoryFromLink({
      url: linkInput,
      arrayName,
      categoryId: activeCategory.id,
      defaultTag: activeCategory.defaultTag || 'STUDIO',
      defaultRoute: activeCategory.seoRoute || '/',
      customTitle: quickTitle,
      customDescription: quickDesc,
    });
    if (ok) {
      setLinkInput('');
      setQuickTitle('');
      setQuickDesc('');
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {/* 1. Category Selector Pills (Touch-Scrollable on Mobile, Grid on Desktop) */}
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#D5FF40]">
            1. Choose Lens Category
          </p>
          <span className="font-mono text-[10px] text-[#9EA5B7] tabular-nums">
            {items.length} Creative{items.length === 1 ? '' : 's'} Live
          </span>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1.5 no-scrollbar sm:flex-wrap">
          {ALL_SHOWCASE_TABS.map((cat) => {
            const count = Array.isArray(assets?.[cat.assetKey]) ? assets[cat.assetKey].length : 0;
            const isSelected = cat.id === activeCategory.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCatId(cat.id)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
                  isSelected
                    ? 'border-[#D5FF40] bg-[#D5FF40]/14 text-white shadow-[0_0_18px_rgba(213,255,64,0.18)]'
                    : 'border-white/10 bg-[#14161D] text-white/75 hover:border-white/25 hover:text-white'
                )}
              >
                <span className="font-mono text-[10px] font-bold text-[#D5FF40] tabular-nums">
                  {cat.focal}
                </span>
                <span className="text-xs font-bold whitespace-nowrap">{cat.label}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 font-mono text-[9.5px] font-bold tabular-nums',
                    isSelected ? 'bg-[#D5FF40] text-[#08090C]' : 'bg-white/10 text-white/70'
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-xs text-[#9EA5B7]">
          {activeCategory.shortDesc}
          {activeCategory.isAllMix && (
            <span className="ml-1.5 text-[#D5FF40]/90">
              (Auto-mixes all videos from 18mm–85mm, plus any featured videos you upload here.)
            </span>
          )}
        </p>
      </div>

      {/* 2. Mobile-First Quick Add Box (Upload From Phone OR Paste Instagram / Video Link) */}
      <div className="rounded-2xl border border-white/10 bg-[#12141C] p-3.5 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-white/10 bg-[#0A0B0E] p-1">
            <button
              type="button"
              onClick={() => setQuickMode('phone')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer',
                quickMode === 'phone'
                  ? 'bg-[#D5FF40] text-[#08090C]'
                  : 'text-white/70 hover:text-white'
              )}
            >
              <Smartphone className="size-3.5" />
              <span>Upload From Phone</span>
            </button>
            <button
              type="button"
              onClick={() => setQuickMode('link')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer',
                quickMode === 'link'
                  ? 'bg-[#D5FF40] text-[#08090C]'
                  : 'text-white/70 hover:text-white'
              )}
            >
              <Link2 className="size-3.5" />
              <span>Paste Reel / Video Link</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setPickerConfig({
                field: 'src',
                type: 'all',
                index: null,
                arrayName,
                defaultTag: activeCategory.defaultTag || 'STUDIO',
                defaultRoute: activeCategory.seoRoute || '/',
              });
              setIsLibraryOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-white/85 transition hover:border-[#D5FF40]/45 hover:text-[#D5FF40] cursor-pointer"
          >
            <Database className="size-3.5 text-[#D5FF40]" />
            <span>Pick From CDN Library</span>
          </button>
        </div>

        {/* Optional SEO Title & Caption before uploading */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9EA5B7]">
              SEO Title (Optional)
            </label>
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={`e.g. ${activeCategory.label} Showcase`}
              className="w-full rounded-xl border border-white/10 bg-[#0A0B0E] px-3 py-2.5 text-xs text-white placeholder:text-white/35 focus:border-[#D5FF40] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9EA5B7]">
              SEO Description (For Google Video Search)
            </label>
            <input
              type="text"
              value={quickDesc}
              onChange={(e) => setQuickDesc(e.target.value)}
              placeholder="Short description indexed in Google Video Sitemap"
              className="w-full rounded-xl border border-white/10 bg-[#0A0B0E] px-3 py-2.5 text-xs text-white placeholder:text-white/35 focus:border-[#D5FF40] focus:outline-none"
            />
          </div>
        </div>

        {quickMode === 'phone' ? (
          <label
            className={cn(
              'flex min-h-[88px] w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed px-4 py-4 text-center transition cursor-pointer',
              isUploading
                ? 'border-[#D5FF40]/50 bg-[#D5FF40]/10 pointer-events-none'
                : 'border-[#D5FF40]/40 bg-[#D5FF40]/[0.06] hover:border-[#D5FF40] hover:bg-[#D5FF40]/12 active:scale-[0.99]'
            )}
          >
            {isUploading ? (
              <>
                <Loader2 className="size-6 animate-spin text-[#D5FF40]" />
                <span className="text-xs font-bold text-[#D5FF40]">
                  Uploading to ZeroLens CDN &amp; Generating SEO Poster
                </span>
              </>
            ) : (
              <>
                <div className="inline-flex items-center gap-2 text-sm font-bold text-[#D5FF40]">
                  <Upload className="size-4" />
                  <span>Tap to Select Videos or 4K Images</span>
                </div>
                <span className="text-[11px] text-[#A7ADBC]">
                  Supports multiple MP4 / MOV reels &amp; JPG / PNG / WebP creatives · Auto-publishes live
                </span>
              </>
            )}
            <input
              type="file"
              accept="video/*,image/*"
              multiple
              onChange={handlePhoneFilesSelected}
              disabled={isUploading}
              className="hidden"
            />
          </label>
        ) : (
          <form onSubmit={handleLinkSubmit} className="space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                required
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="Paste Instagram Reel, Shorts, or direct .mp4 / image link"
                className="flex-1 rounded-xl border border-white/12 bg-[#0A0B0E] px-3.5 py-3 text-xs text-white placeholder:text-white/35 focus:border-[#D5FF40] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isUploading || !linkInput.trim()}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D5FF40] px-5 py-2.5 text-xs font-bold text-[#08090C] transition hover:bg-[#c8f135] disabled:opacity-50 cursor-pointer"
              >
                {isUploading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Sparkles className="size-4" />
                )}
                <span>{isUploading ? 'Importing...' : 'Import & Publish Live'}</span>
              </button>
            </div>
            <p className="text-[11px] text-[#8E94A6]">
              Public reels &amp; direct MP4/CDN links are downloaded onto <code className="text-[#D5FF40]">cdn.zerolens.in</code> so they play instantly without Instagram login popups and rank on your domain SEO.
            </p>
          </form>
        )}
      </div>

      {/* 3. Live Creatives Grid for Selected Category */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            Live in <span className="text-[#D5FF40]">{activeCategory.label}</span> ({items.length})
          </h3>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#00FF87]">
            <Globe className="size-3" />
            <span>Indexed in Video Sitemap</span>
          </span>
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#12141C] p-8 text-center">
            <Film className="mx-auto size-7 text-white/30" />
            <p className="mt-2 text-xs font-semibold text-white/80">
              No creatives in {activeCategory.label} yet
            </p>
            <p className="mt-1 text-[11px] text-[#8E94A6]">
              Tap Upload From Phone or Paste Link above to add your first creative.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {items.map((item, idx) => {
              const resolved = resolveLandingAsset(item?.src);
              const isImg =
                item?.mediaType === 'image' ||
                /\.(jpg|jpeg|png|webp|avif)$/i.test(String(item?.src || '').split('?')[0]);
              const thumbPoster = isImg
                ? resolved
                : item?.poster || landingVideoPoster(item?.src) || landingVideoPoster(resolved);
              const isEditing = expandedEditIdx === idx;

              return (
                <div
                  key={`${item?.src || 'slot'}-${idx}`}
                  style={{ contentVisibility: 'auto' }}
                  className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#12141C]"
                >
                  <div className="flex gap-3 p-3">
                    {/* Compact Lazy 9:16 Thumbnail Preview */}
                    <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black">
                      {thumbPoster ? (
                        <img
                          src={thumbPoster}
                          alt={item?.name || 'Creative'}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : resolved ? (
                        <video
                          src={`${resolved}#t=0.1`}
                          muted
                          playsInline
                          preload="none"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-white/30">
                          <ImageIcon className="size-4" />
                        </div>
                      )}
                      <span className="absolute top-1 left-1 rounded bg-black/75 px-1 py-0.5 font-mono text-[8px] font-bold text-[#D5FF40] tabular-nums">
                        #{idx + 1}
                      </span>
                    </div>

                    {/* Details + Mobile Controls */}
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="truncate rounded border border-[#D5FF40]/30 bg-[#D5FF40]/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#D5FF40]">
                            {item?.tag || activeCategory.defaultTag}
                          </span>
                          {isImg && (
                            <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] text-white/80">
                              IMAGE
                            </span>
                          )}
                        </div>
                        <p className="mt-1 truncate text-xs font-bold text-white">
                          {item?.name || 'Untitled Creative'}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-[#8E94A6]">
                          {item?.description || 'SEO description auto-generated'}
                        </p>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0 || isSaving}
                            onClick={() => reorderCategoryItem(arrayName, idx, -1)}
                            aria-label="Move creative earlier"
                            className="inline-flex size-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white/80 disabled:opacity-30 hover:border-white/25 cursor-pointer"
                          >
                            <ArrowUp className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === items.length - 1 || isSaving}
                            onClick={() => reorderCategoryItem(arrayName, idx, 1)}
                            aria-label="Move creative later"
                            className="inline-flex size-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white/80 disabled:opacity-30 hover:border-white/25 cursor-pointer"
                          >
                            <ArrowDown className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedEditIdx(isEditing ? null : idx)}
                            className={cn(
                              'rounded-lg border px-2.5 py-1 text-[10.5px] font-semibold transition cursor-pointer',
                              isEditing
                                ? 'border-[#D5FF40] bg-[#D5FF40]/15 text-[#D5FF40]'
                                : 'border-white/10 bg-white/[0.04] text-white/80 hover:text-white'
                            )}
                          >
                            {isEditing ? 'Close SEO' : 'Edit SEO'}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeCategoryItem(arrayName, idx, true)}
                          aria-label={`Remove ${item?.name || 'creative'}`}
                          className="inline-flex size-7 items-center justify-center rounded-lg border border-red-500/25 bg-red-500/10 text-red-400 hover:bg-red-500/20 cursor-pointer"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expandable SEO & Link Drawer */}
                  {isEditing && (
                    <div className="space-y-2.5 border-t border-white/10 bg-[#0A0B0E] p-3">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block font-mono text-[9px] uppercase text-[#8E94A6]">
                            Badge Tag
                          </label>
                          <input
                            type="text"
                            value={item?.tag || ''}
                            onChange={(e) => handleArrayChange(arrayName, idx, 'tag', e.target.value)}
                            className="w-full rounded-lg border border-white/10 bg-[#14161D] px-2.5 py-1.5 text-xs text-white focus:border-[#D5FF40] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-mono text-[9px] uppercase text-[#8E94A6]">
                            Title (H3 &amp; Video Title)
                          </label>
                          <input
                            type="text"
                            value={item?.name || ''}
                            onChange={(e) => handleArrayChange(arrayName, idx, 'name', e.target.value)}
                            className="w-full rounded-lg border border-white/10 bg-[#14161D] px-2.5 py-1.5 text-xs text-white focus:border-[#D5FF40] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block font-mono text-[9px] uppercase text-[#8E94A6]">
                          SEO Description (Google VideoObject &amp; Alt Text)
                        </label>
                        <input
                          type="text"
                          value={item?.description || ''}
                          onChange={(e) =>
                            handleArrayChange(arrayName, idx, 'description', e.target.value)
                          }
                          placeholder="Describe this reel or creative for search engines"
                          className="w-full rounded-lg border border-white/10 bg-[#14161D] px-2.5 py-1.5 text-xs text-white focus:border-[#D5FF40] focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block font-mono text-[9px] uppercase text-[#8E94A6]">
                            Click Destination Route / URL
                          </label>
                          <input
                            type="text"
                            value={item?.ctaUrl || ''}
                            onChange={(e) => handleArrayChange(arrayName, idx, 'ctaUrl', e.target.value)}
                            placeholder="/ugc, /edits, or https://..."
                            className="w-full rounded-lg border border-white/10 bg-[#14161D] px-2.5 py-1.5 font-mono text-[11px] text-white focus:border-[#D5FF40] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-mono text-[9px] uppercase text-[#8E94A6]">
                            Instagram / Original Post Link (Optional)
                          </label>
                          <input
                            type="text"
                            value={item?.sourceLink || ''}
                            onChange={(e) =>
                              handleArrayChange(arrayName, idx, 'sourceLink', e.target.value)
                            }
                            placeholder="https://www.instagram.com/reel/..."
                            className="w-full rounded-lg border border-white/10 bg-[#14161D] px-2.5 py-1.5 font-mono text-[11px] text-white focus:border-[#D5FF40] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        {resolved ? (
                          <a
                            href={resolved}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[10px] text-[#9EA5B7] hover:text-white"
                          >
                            <span>Open CDN File</span>
                            <ExternalLink className="size-3" />
                          </a>
                        ) : (
                          <span />
                        )}
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={async () => {
                            await persistAssetsLive(assets, 'SEO details saved & published live!');
                            setExpandedEditIdx(null);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#D5FF40] px-3 py-1.5 text-xs font-bold text-[#08090C] hover:bg-[#c8f135] cursor-pointer"
                        >
                          <Check className="size-3.5" />
                          <span>Save SEO</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

