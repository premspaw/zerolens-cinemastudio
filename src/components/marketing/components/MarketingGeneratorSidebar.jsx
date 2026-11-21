import React, { useState, useRef } from 'react';
import {
  Sparkles, Zap, Image as ImageIcon, Video, Upload, X, Loader2,
  Trash2, Wand2, Plus, Building, ChevronRight, LayoutGrid, Volume2, VolumeX, Clock, Layers, Check, Slash, Palette
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';
import { resolveUrl } from '../../../config/apiConfig';
import { mapMarketingContextToSlashCategory, expandSlashPrompt } from '../../../constants/slashCommands';
import { SlashCommandMenu, getActiveSlashQuery } from '../../common/SlashCommandMenu';
import {
  ENGINES,
  IMAGE_ENGINES,
  MARKETING_PROMPT_CHIPS,
  MARKETING_CAMPAIGN_TYPES,
  ADS_STUDIO_ENGINES,
  ADS_NICHES,
  ADS_TARGET_AUDIENCES,
  ADS_ASPECT_RATIOS,
  ADS_PROMPT_PRESETS,
} from '../marketingConstants';
import { DropUpSelect } from './DropUpSelect';

const RATIO_BOX_MAP = {
  '1:1': 'w-3 h-3',
  '4:5': 'w-2.5 h-3',
  '3:4': 'w-2.5 h-3.5',
  '9:16': 'w-2 h-3.5',
  '16:9': 'w-3.5 h-2',
  '21:9': 'w-4 h-2',
};

const ADS_PRESET_COLORS = [
  'bg-amber-500/12 hover:bg-amber-500/20 border-amber-500/35 text-amber-300',
  'bg-rose-500/12 hover:bg-rose-500/20 border-rose-500/35 text-rose-300',
  'bg-emerald-500/12 hover:bg-emerald-500/20 border-emerald-500/35 text-emerald-300',
  'bg-cyan-500/12 hover:bg-cyan-500/20 border-cyan-500/35 text-cyan-300',
];

const ADS_VARIATION_OPTIONS = [
  { id: 1, label: '1 Ad Creative', shortLabel: '1 Ad', desc: 'Single hero creative' },
  { id: 2, label: '2 Variations', shortLabel: '2 Ads', desc: 'A/B test two concepts' },
  { id: 4, label: '4 Variations', shortLabel: '4 Ads', desc: 'Multi-angle ad set' },
  { id: 6, label: '6 Variations', shortLabel: '6 Ads', desc: 'Full campaign sprint' },
  { id: 8, label: '8 Variations', shortLabel: '8 Ads', desc: 'Maximum batch output' },
];

export function MarketingGeneratorSidebar({ studio }) {
  const {
    showGeneratorPanel,
    showTemplatePanel, setShowTemplatePanel,
    setTemplateTab,
    workspaceMode, setWorkspaceMode,
    generateMode, setGenerateMode,
    adsPrompt, setAdsPrompt,
    adsNiche, setAdsNiche,
    adsCustomNiche, setAdsCustomNiche,
    adsAudience, setAdsAudience,
    adsCustomAudience, setAdsCustomAudience,
    adsAspectRatio, setAdsAspectRatio,
    adsBatchSize, setAdsBatchSize,
    adsEngine, setAdsEngine,
    adsImages, setAdsImages,
    adsIsUploading,
    handleAdsGenerate,
    adsFileInputRef,
    referenceImages, setReferenceImages,
    fileInputRef,
    logoImage, setLogoImage,
    colorPaletteImage, setColorPaletteImage,
    logoInputRef,
    marketingCampaignType, setMarketingCampaignType,
    handleCampaignTypeChange,
    promptText, setPromptText,
    selectedTemplate, setSelectedTemplate,
    activeCategory,
    showPropertyDetails, setShowPropertyDetails,
    realEstateData, setRealEstateData,
    imageEngine, setImageEngine,
    imageSize, setImageSize,
    firstFrame,
    lastFrame,
    firstFrameRef, lastFrameRef,
    videoEngine, setVideoEngine,
    videoDuration, setVideoDuration,
    generateAudio, setGenerateAudio,
    isGenerating,
    handleGenerate,
    getAvailableSizes,
    activeDurationOptions,
    getRequiredCredits,
    userCredits,
  } = studio;

  const isMobileKeyboardOpen = useAppStore(state => state.isMobileKeyboardOpen);
  const [slashMenuOpenFor, setSlashMenuOpenFor] = useState(null); // 'ads' | 'campaign' | null
  const [slashDismissedValue, setSlashDismissedValue] = useState(null);
  const adsTextareaRef = useRef(null);
  const campaignTextareaRef = useRef(null);
  const colorPaletteInputRef = useRef(null);

  const adsSlashQuery = getActiveSlashQuery(adsPrompt);
  const campaignSlashQuery = getActiveSlashQuery(promptText);
  const isAdsSlashOpen =
    slashMenuOpenFor === 'ads' ||
    (adsSlashQuery !== null && slashDismissedValue !== adsPrompt);
  const isCampaignSlashOpen =
    slashMenuOpenFor === 'campaign' ||
    (campaignSlashQuery !== null && slashDismissedValue !== promptText);

  const adsPreferredSlashCat = mapMarketingContextToSlashCategory(activeCategory, adsCustomNiche || adsNiche);
  const campaignPreferredSlashCat = mapMarketingContextToSlashCategory(activeCategory);
  const activeCampaignSlashCmd = expandSlashPrompt(promptText, { scope: 'marketing' }).matchedCommand;

  const handleSelectAdsSlash = (cmd) => {
    const nextVal = `${cmd.command} `;
    setAdsPrompt(nextVal);
    setSlashMenuOpenFor(null);
    setSlashDismissedValue(null);
    requestAnimationFrame(() => adsTextareaRef.current?.focus());
  };

  const handleSelectCampaignSlash = (cmd) => {
    const nextVal = `${cmd.command} `;
    setPromptText(nextVal);
    setSlashMenuOpenFor(null);
    setSlashDismissedValue(null);
    requestAnimationFrame(() => campaignTextareaRef.current?.focus());
  };

  const dismissMobileKeyboard = (e) => {
    e.preventDefault();
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
  };
  const availableSizes = getAvailableSizes();
  const activeSizeObj = availableSizes.find(s => s.value === imageSize) || availableSizes[0];
  const activeRatioCode = activeSizeObj?.ratio || '1:1';
  const activeCampaignMeta = MARKETING_CAMPAIGN_TYPES.find(t => t.id === marketingCampaignType) || MARKETING_CAMPAIGN_TYPES[0];
  const activeAdsCredits = (ADS_STUDIO_ENGINES.find(e => e.id === adsEngine)?.cost || 3) * adsBatchSize;
  const activeMarketingCredits = getRequiredCredits(generateMode === 'image' ? imageEngine : videoEngine);

  const workspaceModeOptions = [
    {
      id: 'marketing',
      label: 'Campaign Studio',
      shortLabel: 'Campaign',
      desc: 'Social visuals, carousels & promos',
      icon: <Zap className="size-3.5 text-[#c8f135]" />,
    },
    {
      id: 'ads-studio',
      label: 'Ads Studio',
      shortLabel: 'Ads Studio',
      desc: 'High-converting multi-variation ads',
      icon: <Sparkles className="size-3.5 text-rose-400" />,
    },
  ];

  const handleToggleTemplates = () => {
    setTemplateTab(generateMode === 'video' ? 'video' : 'image');
    setShowTemplatePanel(prev => !prev);
  };

  return (
    <div
      className={cn(
        "border-r border-white/[0.08] bg-neutral-950 flex-col h-full min-h-0 transition-colors duration-200 relative shrink-0",
        showGeneratorPanel
          ? showTemplatePanel
            ? "hidden md:flex md:w-[370px] lg:w-[400px] xl:w-[420px]"
            : "flex w-full md:w-[370px] lg:w-[400px] xl:w-[420px]"
          : "hidden"
      )}
    >
      {/* Desktop Header */}
      <div className="hidden md:flex h-12 px-4 border-b border-white/[0.08] items-center justify-between shrink-0 bg-neutral-950/90 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div
            className={cn(
              "size-7 rounded-lg flex items-center justify-center transition-colors",
              workspaceMode === 'ads-studio'
                ? "bg-rose-500/15 border border-rose-500/30 text-rose-400"
                : "bg-[#c8f135]/15 border border-[#c8f135]/30 text-[#c8f135]"
            )}
          >
            <Sparkles className="size-3.5" />
          </div>
          <h2 className="text-xs font-semibold tracking-tight text-neutral-100 text-balance">
            {workspaceMode === 'ads-studio' ? 'Ads Studio' : 'Marketing Studio'}
          </h2>
        </div>

        <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-900 border border-white/[0.09] text-[#c8f135] text-[11px] font-mono font-semibold tabular-nums">
          <Zap className="size-3 fill-[#c8f135] text-[#c8f135]" />
          <span>{userCredits}</span>
        </div>
      </div>

      {/* Image / Video Sub-mode Switcher */}
      {workspaceMode === 'marketing' && (
        <div className={cn(
          "px-3 py-2 border-b border-white/[0.07] bg-neutral-950/70 shrink-0",
          isMobileKeyboardOpen && "hidden md:block"
        )}>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-900/90 border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setGenerateMode('image')}
              className={cn(
                "flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                generateMode === 'image'
                  ? "bg-white/[0.12] text-white shadow-sm"
                  : "text-neutral-400 hover:text-neutral-100"
              )}
            >
              <ImageIcon className="size-3.5" />
              <span>Image & Carousels</span>
            </button>
            <button
              type="button"
              onClick={() => setGenerateMode('video')}
              className={cn(
                "flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400",
                generateMode === 'video'
                  ? "bg-rose-500/85 text-white shadow-sm"
                  : "text-neutral-400 hover:text-neutral-100"
              )}
            >
              <Video className="size-3.5" />
              <span>Video Studio</span>
            </button>
          </div>
        </div>
      )}

      {/* Scrollable Workspace Body */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3.5 space-y-3.5">
        {workspaceMode === 'ads-studio' ? (
          <>
            {/* Product Photos */}
            <div className="p-3 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-neutral-200 tabular-nums">
                  Product Photos ({adsImages.length}/10)
                </label>
                {adsImages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAdsImages([])}
                    className="text-[11px] font-medium text-rose-400 hover:text-rose-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 rounded px-1"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {adsImages.map((url, i) => (
                  <div key={i} className="relative group size-12 rounded-xl overflow-hidden border border-white/[0.14] bg-neutral-950 shrink-0">
                    <img src={url} alt={`Product photo ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setAdsImages(prev => prev.filter((_, idx) => idx !== i))}
                      aria-label={`Remove product photo ${i + 1}`}
                      className="absolute top-0.5 right-0.5 size-4 rounded-full bg-black/80 hover:bg-red-600 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                    >
                      <X className="size-2.5 text-white" />
                    </button>
                  </div>
                ))}
                {adsImages.length < 10 && (
                  <button
                    type="button"
                    onClick={() => adsFileInputRef.current?.click()}
                    disabled={adsIsUploading}
                    aria-label="Add Product Photo"
                    className="size-12 rounded-xl border border-dashed border-white/20 hover:border-rose-400/60 bg-neutral-950/60 hover:bg-neutral-900 flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                  >
                    {adsIsUploading ? (
                      <Loader2 className="size-3.5 animate-spin text-rose-400" />
                    ) : (
                      <Plus className="size-3.5" />
                    )}
                    <span className="text-[10px] font-medium leading-none">
                      {adsIsUploading ? 'Wait' : 'Photo'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Creative Brief with One-Line Colorful Presets Above */}
            <div className="p-3 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-neutral-200">
                  Creative Brief
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSlashDismissedValue(null);
                      setSlashMenuOpenFor(prev => (prev === 'ads' ? null : 'ads'));
                    }}
                    className={cn(
                      "px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1 transition-colors cursor-pointer touch-manipulation",
                      isAdsSlashOpen
                        ? "bg-rose-500 text-white border-rose-400"
                        : "bg-rose-500/12 hover:bg-rose-500/20 text-rose-300 border-rose-400/35"
                    )}
                    title="Browse marketing slash prompts"
                  >
                    <Slash className="size-2.5 stroke-[2.5]" />
                    <span>Prompts</span>
                  </button>
                  <span className="text-[11px] text-neutral-500 tabular-nums">{adsPrompt.length}/8000</span>
                  {isMobileKeyboardOpen && (
                    <button
                      type="button"
                      onPointerDown={dismissMobileKeyboard}
                      className="md:hidden px-2.5 py-0.5 rounded-full bg-[#c8f135] text-black text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="size-2.5 stroke-[3]" />
                      <span>Done</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center flex-nowrap gap-1.5 overflow-x-auto no-scrollbar">
                {ADS_PROMPT_PRESETS.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setAdsPrompt(p.prompt)}
                    className={cn(
                      "shrink-0 whitespace-nowrap text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400",
                      ADS_PRESET_COLORS[idx % ADS_PRESET_COLORS.length]
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <SlashCommandMenu
                  open={isAdsSlashOpen}
                  scope="marketing"
                  query={adsSlashQuery || ''}
                  preferredCategory={adsPreferredSlashCat}
                  placement="up"
                  accent="rose"
                  onSelect={handleSelectAdsSlash}
                  onClose={() => {
                    setSlashMenuOpenFor(null);
                    setSlashDismissedValue(adsPrompt);
                  }}
                />
                <textarea
                  ref={adsTextareaRef}
                  value={adsPrompt}
                  onChange={e => {
                    setAdsPrompt(e.target.value);
                    setSlashDismissedValue(null);
                    if (!e.target.value.startsWith('/')) setSlashMenuOpenFor(null);
                  }}
                  placeholder="Type / for marketing prompts, or describe your ad brief..."
                  rows={4}
                  className="w-full bg-neutral-950/85 border border-white/[0.08] focus:border-rose-400/70 rounded-xl p-3 text-[16px] md:text-xs text-neutral-100 placeholder:text-neutral-500 outline-none resize-none leading-relaxed transition-colors select-text touch-manipulation"
                />
              </div>
            </div>

            {/* Industry Niche */}
            <div className="p-3 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2">
              <label className="text-xs font-semibold text-neutral-200 block">
                Industry Niche
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ADS_NICHES.map(n => {
                  const isSel = adsNiche === n && !adsCustomNiche;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => { setAdsNiche(n); setAdsCustomNiche(''); }}
                      className={cn(
                        "text-[11px] font-medium px-2.5 py-1 rounded-full border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400",
                        isSel
                          ? "bg-rose-500/20 border-rose-500/50 text-rose-200"
                          : "bg-neutral-950/70 border-white/[0.08] hover:border-white/20 text-neutral-400 hover:text-neutral-200"
                      )}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
              <input
                value={adsCustomNiche}
                onChange={e => setAdsCustomNiche(e.target.value)}
                placeholder="Or type a custom niche"
                className="w-full bg-neutral-950/85 border border-white/[0.08] focus:border-white/25 rounded-xl px-3 py-2 text-xs text-neutral-100 placeholder:text-neutral-500 outline-none transition-colors"
              />
            </div>

            {/* Target Audience */}
            <div className="p-3 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2">
              <label className="text-xs font-semibold text-neutral-200 block">
                Target Audience
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ADS_TARGET_AUDIENCES.map(a => {
                  const isSel = adsAudience === a && !adsCustomAudience;
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => { setAdsAudience(a); setAdsCustomAudience(''); }}
                      className={cn(
                        "text-[11px] font-medium px-2.5 py-1 rounded-full border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400",
                        isSel
                          ? "bg-rose-500/20 border-rose-500/50 text-rose-200"
                          : "bg-neutral-950/70 border-white/[0.08] hover:border-white/20 text-neutral-400 hover:text-neutral-200"
                      )}
                    >
                      {a}
                    </button>
                  );
                })}
              </div>
              <input
                value={adsCustomAudience}
                onChange={e => setAdsCustomAudience(e.target.value)}
                placeholder="Or type a custom audience"
                className="w-full bg-neutral-950/85 border border-white/[0.08] focus:border-white/25 rounded-xl px-3 py-2 text-xs text-neutral-100 placeholder:text-neutral-500 outline-none transition-colors"
              />
            </div>
          </>
        ) : generateMode === 'image' ? (
          <>
            {/* Reference Photos + Brand Logo + Optional Color Palette Card */}
            <div className="p-3 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-3">
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <label className="text-xs font-semibold text-neutral-200 truncate tabular-nums">
                      Photos ({referenceImages.length}/9)
                    </label>
                    {referenceImages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setReferenceImages([])}
                        className="text-[11px] font-medium text-rose-400 hover:text-rose-300 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 rounded px-1"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {referenceImages.map((img, index) => (
                      <div key={img.id || index} className="relative group size-11 rounded-xl overflow-hidden border border-white/[0.14] bg-neutral-950 shrink-0">
                        <img src={resolveUrl(img.url)} alt={`Reference ${index + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setReferenceImages(prev => prev.filter((_, i) => i !== index))}
                          aria-label={`Remove reference photo ${index + 1}`}
                          className="absolute top-0.5 right-0.5 size-4 rounded-full bg-black/80 hover:bg-red-600 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                        >
                          <X className="size-2.5 text-white" />
                        </button>
                      </div>
                    ))}
                    {referenceImages.length < 9 && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        aria-label="Add Reference Photo"
                        className="size-11 rounded-xl border border-dashed border-white/20 hover:border-[#c8f135]/60 bg-neutral-950/60 hover:bg-neutral-900 flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
                      >
                        <Plus className="size-3.5" />
                        <span className="text-[10px] font-medium leading-none">Photo</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Brand Logo & Optional Color Palette Upload Slots */}
                <div className="shrink-0 pl-3 border-l border-white/[0.08] flex items-start gap-2">
                  {/* Brand Logo */}
                  <div className="flex flex-col items-center gap-2">
                    <span className="text-xs font-semibold text-neutral-200 leading-none py-0.5">
                      Logo
                    </span>
                    {logoImage ? (
                      <div className="relative group size-11 rounded-xl overflow-hidden border border-amber-500/40 bg-neutral-950 p-1 flex items-center justify-center">
                        <img src={logoImage} alt="Brand Logo" className="w-full h-full object-contain" />
                        <button
                          type="button"
                          onClick={() => setLogoImage(null)}
                          aria-label="Remove Brand Logo"
                          className="absolute top-0.5 right-0.5 size-4 rounded-full bg-black/80 hover:bg-red-600 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                        >
                          <Trash2 className="size-2.5 text-red-300" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        aria-label="Upload Brand Logo"
                        className="size-11 rounded-xl border border-dashed border-white/20 hover:border-amber-400/60 bg-neutral-950/60 hover:bg-neutral-900 flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <Upload className="size-3.5" />
                        <span className="text-[10px] font-medium leading-none">Logo</span>
                      </button>
                    )}
                  </div>

                  {/* Optional Color Palette Image Upload */}
                  <div className="flex flex-col items-center gap-2">
                    <span className="text-xs font-semibold text-neutral-200 leading-none py-0.5">
                      Palette
                    </span>
                    <input
                      ref={colorPaletteInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            setColorPaletteImage(reader.result);
                          }
                        };
                        reader.readAsDataURL(file);
                        e.target.value = '';
                      }}
                    />
                    {colorPaletteImage ? (
                      <div className="relative group size-11 rounded-xl overflow-hidden border border-cyan-400/45 bg-neutral-950 p-0.5 flex items-center justify-center">
                        <img src={colorPaletteImage} alt="Color Palette" className="w-full h-full object-cover rounded-lg" />
                        <button
                          type="button"
                          onClick={() => setColorPaletteImage(null)}
                          aria-label="Remove Color Palette"
                          className="absolute top-0.5 right-0.5 size-4 rounded-full bg-black/80 hover:bg-red-600 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                        >
                          <Trash2 className="size-2.5 text-red-300" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => colorPaletteInputRef.current?.click()}
                        aria-label="Upload Color Palette (Optional)"
                        title="Upload your color palette image (optional)"
                        className="size-11 rounded-xl border border-dashed border-white/20 hover:border-cyan-400/60 bg-neutral-950/60 hover:bg-neutral-900 flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                      >
                        <Palette className="size-3.5" />
                        <span className="text-[9.5px] font-medium leading-none">Optional</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Campaign Format Card */}
            <div className="p-3 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-neutral-200">
                  Campaign Format
                </label>
                {activeCampaignSlashCmd ? (
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#c8f135]/15 text-[#c8f135] border border-[#c8f135]/35 truncate max-w-[175px]">
                    Using {activeCampaignSlashCmd.command}
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#c8f135]/10 text-[#c8f135] border border-[#c8f135]/25">
                    {activeCampaignMeta.badge}
                  </span>
                )}
              </div>
              <DropUpSelect
                value={marketingCampaignType}
                onChange={val => (handleCampaignTypeChange ? handleCampaignTypeChange(val) : setMarketingCampaignType(val))}
                options={MARKETING_CAMPAIGN_TYPES}
                accentColor="lime"
                menuTitle="Campaign Format"
                minMenuWidth={280}
                triggerClassName="bg-neutral-950/85 border-white/[0.09] hover:border-white/20"
              />
            </div>

            {/* Prompt Card — Single-Line Colorful Chips Above Input */}
            <div className="p-3 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-neutral-200">
                  Prompt
                </label>
                <div className="flex items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSlashDismissedValue(null);
                      setSlashMenuOpenFor(prev => (prev === 'campaign' ? null : 'campaign'));
                    }}
                    className={cn(
                      "px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1 transition-colors cursor-pointer touch-manipulation shrink-0",
                      isCampaignSlashOpen
                        ? "bg-[#c8f135] text-black border-[#c8f135]"
                        : "bg-[#c8f135]/12 hover:bg-[#c8f135]/20 text-[#d9ff52] border-[#c8f135]/35"
                    )}
                    title="Browse marketing slash prompts"
                  >
                    <Slash className="size-2.5 stroke-[2.5]" />
                    <span>Prompts</span>
                  </button>
                  {selectedTemplate && (
                    <div className="flex items-center gap-1 max-w-[140px] px-2 py-0.5 rounded-full bg-[#c8f135]/12 border border-[#c8f135]/30 text-[#c8f135]">
                      <span className="text-[10px] font-semibold truncate">{selectedTemplate.name}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedTemplate(null)}
                        aria-label="Clear selected template"
                        className="shrink-0 hover:text-white cursor-pointer"
                      >
                        <X className="size-2.5" />
                      </button>
                    </div>
                  )}
                  {isMobileKeyboardOpen && (
                    <button
                      type="button"
                      onPointerDown={dismissMobileKeyboard}
                      className="md:hidden px-2.5 py-0.5 rounded-full bg-[#c8f135] text-black text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Check className="size-2.5 stroke-[3]" />
                      <span>Done</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Strictly One-Line Colorful Quick-Prompt Chips Above Textarea */}
              <div className="flex items-center flex-nowrap gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {MARKETING_PROMPT_CHIPS.map(chip => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setPromptText(p => p ? `${p}, ${chip.value}` : chip.value)}
                    className={cn(
                      "shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                      chip.colorClass
                    )}
                  >
                    <span className={cn("size-1.5 rounded-full shrink-0", chip.dotClass)} />
                    <span>{chip.label}</span>
                  </button>
                ))}
              </div>

              <div className="relative">
                <SlashCommandMenu
                  open={isCampaignSlashOpen}
                  scope="marketing"
                  query={campaignSlashQuery || ''}
                  preferredCategory={campaignPreferredSlashCat}
                  placement="up"
                  accent="lime"
                  onSelect={handleSelectCampaignSlash}
                  onClose={() => {
                    setSlashMenuOpenFor(null);
                    setSlashDismissedValue(promptText);
                  }}
                />
                <textarea
                  ref={campaignTextareaRef}
                  value={promptText}
                  onChange={e => {
                    setPromptText(e.target.value);
                    setSlashDismissedValue(null);
                    if (!e.target.value.startsWith('/')) setSlashMenuOpenFor(null);
                  }}
                  placeholder="Type / for marketing prompts (e.g. /product-ad, /food-ad)..."
                  rows={4}
                  className="w-full bg-neutral-950/85 border border-white/[0.08] focus:border-[#c8f135]/75 rounded-xl p-3 text-[16px] md:text-xs text-neutral-100 placeholder:text-neutral-500 outline-none resize-none leading-relaxed transition-colors select-text touch-manipulation"
                />
              </div>
            </div>

            {/* Real Estate Property Details */}
            {activeCategory === 'realestate' && (
              <div className="bg-neutral-900/75 border border-white/[0.08] rounded-2xl overflow-hidden p-3 space-y-2">
                <button
                  type="button"
                  onClick={() => setShowPropertyDetails(p => !p)}
                  className="w-full flex items-center justify-between text-xs font-semibold text-neutral-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135] rounded"
                >
                  <span className="flex items-center gap-1.5">
                    <Building className="size-3.5 text-neutral-400" /> Property Details
                  </span>
                  <ChevronRight className={cn("size-3.5 text-neutral-400 transition-transform duration-150", showPropertyDetails ? "rotate-90" : "")} />
                </button>
                {showPropertyDetails && (
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.08]">
                    <input
                      value={realEstateData.property_name}
                      onChange={e => setRealEstateData(p => ({ ...p, property_name: e.target.value }))}
                      placeholder="Property Name"
                      className="col-span-2 bg-neutral-950/85 border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs text-neutral-100 placeholder:text-neutral-500 outline-none focus:border-white/30"
                    />
                    <input
                      value={realEstateData.location}
                      onChange={e => setRealEstateData(p => ({ ...p, location: e.target.value }))}
                      placeholder="Location"
                      className="bg-neutral-950/85 border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs text-neutral-100 placeholder:text-neutral-500 outline-none focus:border-white/30"
                    />
                    <input
                      value={realEstateData.price}
                      onChange={e => setRealEstateData(p => ({ ...p, price: e.target.value }))}
                      placeholder="Price"
                      className="bg-neutral-950/85 border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs text-neutral-100 placeholder:text-neutral-500 outline-none focus:border-white/30"
                    />
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          /* Video Mode Controls */
          <>
            <div className="space-y-2.5 p-3 rounded-2xl bg-neutral-900/75 border border-white/[0.08]">
              <span className="text-xs font-semibold text-neutral-200 block">
                Frame References
              </span>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-neutral-400">First Frame</span>
                  <button
                    type="button"
                    onClick={() => firstFrameRef.current?.click()}
                    className={cn(
                      "w-full aspect-video rounded-xl border border-dashed flex items-center justify-center overflow-hidden transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400",
                      firstFrame ? "border-white/30 bg-neutral-950" : "border-white/20 bg-neutral-950/60 hover:border-white/35"
                    )}
                  >
                    {firstFrame ? (
                      <img src={resolveUrl(firstFrame)} alt="First frame reference" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[11px] text-neutral-400 font-medium">Add Start Frame</span>
                    )}
                  </button>
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-neutral-400">Last Frame</span>
                  <button
                    type="button"
                    onClick={() => lastFrameRef.current?.click()}
                    className={cn(
                      "w-full aspect-video rounded-xl border border-dashed flex items-center justify-center overflow-hidden transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400",
                      lastFrame ? "border-white/30 bg-neutral-950" : "border-white/20 bg-neutral-950/60 hover:border-white/35"
                    )}
                  >
                    {lastFrame ? (
                      <img src={resolveUrl(lastFrame)} alt="Last frame reference" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[11px] text-neutral-400 font-medium">Add End Frame</span>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-neutral-200 block">
                  Video Motion Prompt
                </label>
                {isMobileKeyboardOpen && (
                  <button
                    type="button"
                    onPointerDown={dismissMobileKeyboard}
                    className="md:hidden px-2.5 py-0.5 rounded-full bg-[#c8f135] text-black text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="size-2.5 stroke-[3]" />
                    <span>Done</span>
                  </button>
                )}
              </div>
              <textarea
                value={promptText}
                onChange={e => setPromptText(e.target.value)}
                placeholder="Describe camera movement, subject motion, and lighting"
                rows={4}
                className="w-full bg-neutral-950/85 border border-white/[0.08] focus:border-rose-400/70 rounded-xl p-3 text-[16px] md:text-xs text-neutral-100 placeholder:text-neutral-500 outline-none resize-none leading-relaxed transition-colors select-text touch-manipulation"
              />
            </div>
          </>
        )}
      </div>

      {/* Fixed Bottom Action Dock (hidden on mobile while soft keyboard is active so prompt & paste stay clear) */}
      <div className={cn(
        "px-3 pt-2.5 pb-3 border-t border-white/[0.09] bg-neutral-950/95 backdrop-blur-xl shrink-0 z-20 space-y-2.5 mt-auto shadow-[0_-12px_32px_rgba(0,0,0,0.55)]",
        isMobileKeyboardOpen && "hidden md:block"
      )}>
        {/* Compact Single-Line Pill Controls Row (Drop-Ups + Templates) */}
        <div className="flex items-center flex-nowrap gap-1 overflow-x-auto no-scrollbar">
          {/* Templates Pill (in Marketing Mode) */}
          {workspaceMode === 'marketing' && (
            <button
              type="button"
              onClick={handleToggleTemplates}
              aria-label={showTemplatePanel ? 'Close Templates' : 'Open Templates'}
              className={cn(
                "h-8 px-2 rounded-full border text-[11px] font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                showTemplatePanel || selectedTemplate
                  ? "bg-[#c8f135]/15 border-[#c8f135]/45 text-[#d9ff52]"
                  : "bg-neutral-900/95 border-white/[0.09] hover:border-white/25 text-neutral-200"
              )}
            >
              <LayoutGrid className="size-3 shrink-0" />
              <span>Templates</span>
              {selectedTemplate && (
                <span className="size-1.5 rounded-full bg-[#c8f135] shrink-0" />
              )}
            </button>
          )}

          {/* Workspace Mode Pill (Campaign / Ads Studio) */}
          <DropUpSelect
            compact
            value={workspaceMode}
            onChange={val => setWorkspaceMode(val)}
            options={workspaceModeOptions}
            accentColor={workspaceMode === 'ads-studio' ? 'pink' : 'lime'}
            menuTitle="Workspace"
            ariaLabel="Switch Campaign or Ads Studio"
            minMenuWidth={230}
            triggerClassName={
              workspaceMode === 'ads-studio'
                ? "bg-rose-500/15 border-rose-500/35 text-rose-200 hover:border-rose-400/50"
                : "bg-neutral-900/95 border-white/[0.09] hover:border-white/25"
            }
          />

          {/* Mode-Specific Compact Pills */}
          {workspaceMode === 'ads-studio' ? (
            <>
              <DropUpSelect
                compact
                value={adsEngine}
                onChange={val => setAdsEngine(val)}
                options={ADS_STUDIO_ENGINES}
                accentColor="pink"
                menuTitle="Ads Engine"
                ariaLabel="Select Ads Engine"
                triggerIcon={<Sparkles className="size-3 text-rose-400" />}
                minMenuWidth={260}
              />
              <DropUpSelect
                compact
                value={adsAspectRatio}
                onChange={val => setAdsAspectRatio(val)}
                options={ADS_ASPECT_RATIOS}
                accentColor="fuchsia"
                menuTitle="Aspect Ratio"
                ariaLabel="Select Ad Aspect Ratio"
                triggerIcon={
                  <span
                    className={cn(
                      "inline-block rounded-[2px] border-[1.5px] border-fuchsia-400",
                      RATIO_BOX_MAP[adsAspectRatio] || 'w-3 h-3'
                    )}
                  />
                }
                minMenuWidth={210}
              />
              <DropUpSelect
                compact
                value={adsBatchSize}
                onChange={val => setAdsBatchSize(Number(val))}
                options={ADS_VARIATION_OPTIONS}
                accentColor="lime"
                menuTitle="Variations"
                ariaLabel="Select Ad Variations"
                triggerIcon={<Layers className="size-3 text-[#c8f135]" />}
                minMenuWidth={200}
              />
            </>
          ) : generateMode === 'image' ? (
            <>
              <DropUpSelect
                compact
                value={imageEngine}
                onChange={val => setImageEngine(val)}
                options={IMAGE_ENGINES}
                accentColor="lime"
                menuTitle="Image Engine"
                ariaLabel="Select Image Engine"
                triggerIcon={<Sparkles className="size-3 text-[#c8f135]" />}
                minMenuWidth={260}
              />
              <DropUpSelect
                compact
                value={imageSize}
                onChange={val => setImageSize(val)}
                options={availableSizes}
                accentColor="fuchsia"
                menuTitle="Aspect Ratio"
                ariaLabel="Select Canvas Ratio"
                triggerIcon={
                  <span
                    className={cn(
                      "inline-block rounded-[2px] border-[1.5px] border-[#c8f135]",
                      RATIO_BOX_MAP[activeRatioCode] || 'w-3 h-3'
                    )}
                  />
                }
                minMenuWidth={220}
              />
            </>
          ) : (
            <>
              <DropUpSelect
                compact
                value={videoEngine}
                onChange={val => setVideoEngine(val)}
                options={ENGINES.map(eng => ({
                  ...eng,
                  badge: `${eng.cost}/s`,
                }))}
                accentColor="pink"
                menuTitle="Video Engine"
                ariaLabel="Select Video Engine"
                triggerIcon={<Video className="size-3 text-rose-400" />}
                minMenuWidth={260}
              />
              <DropUpSelect
                compact
                value={videoDuration}
                onChange={val => setVideoDuration(Number(val))}
                options={activeDurationOptions.map(d => ({
                  ...d,
                  shortLabel: `${d.value}s`,
                }))}
                accentColor="cyan"
                menuTitle="Duration"
                ariaLabel="Select Video Duration"
                triggerIcon={<Clock className="size-3 text-cyan-400" />}
                minMenuWidth={200}
              />
              <button
                type="button"
                onClick={() => setGenerateAudio(!generateAudio)}
                aria-label="Toggle Video Audio"
                className={cn(
                  "h-8 px-2.5 rounded-full border text-[11px] font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                  generateAudio
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                    : "bg-neutral-900/95 border-white/[0.09] text-neutral-400 hover:text-neutral-200"
                )}
              >
                {generateAudio ? <Volume2 className="size-3" /> : <VolumeX className="size-3" />}
                <span>{generateAudio ? 'Audio' : 'Muted'}</span>
              </button>
            </>
          )}
        </div>

        {/* Big Primary Generate CTA Fixed at Bottom */}
        {workspaceMode === 'ads-studio' ? (
          <button
            type="button"
            onClick={handleAdsGenerate}
            disabled={isGenerating}
            className={cn(
              "w-full h-12 px-5 rounded-2xl font-bold text-sm tracking-tight flex items-center justify-center gap-2.5 transition-all cursor-pointer active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap",
              isGenerating
                ? "bg-white/10 text-neutral-500 cursor-not-allowed"
                : "bg-rose-500 hover:bg-rose-400 text-white shadow-[0_8px_24px_rgba(244,63,94,0.28)]"
            )}
          >
            {isGenerating ? (
              <>
                <Loader2 className="size-4 shrink-0 animate-spin" />
                <span>Creating Ad Campaign</span>
              </>
            ) : (
              <>
                <Wand2 className="size-4 shrink-0" />
                <span>Generate Ads</span>
                <span className="px-2 py-0.5 rounded-full bg-black/20 text-xs font-mono font-bold tabular-nums">
                  {activeAdsCredits}⚡
                </span>
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className={cn(
              "w-full h-12 px-5 rounded-2xl font-bold text-sm tracking-tight flex items-center justify-center gap-2.5 transition-all cursor-pointer active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap",
              isGenerating
                ? "bg-white/10 text-neutral-500 cursor-not-allowed"
                : generateMode === 'video'
                  ? "bg-rose-500 hover:bg-rose-400 text-white shadow-[0_8px_24px_rgba(244,63,94,0.28)]"
                  : "bg-[#c8f135] hover:bg-[#d6f556] text-black shadow-[0_8px_24px_rgba(200,241,53,0.22)]"
            )}
          >
            {isGenerating ? (
              <>
                <Loader2 className="size-4 shrink-0 animate-spin" />
                <span>Rendering {generateMode === 'video' ? 'Video' : 'Image'}</span>
              </>
            ) : (
              <>
                {generateMode === 'video' ? <Video className="size-4 shrink-0" /> : <Wand2 className="size-4 shrink-0" />}
                <span>Generate {generateMode === 'video' ? 'Video' : 'Image'}</span>
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-full text-xs font-mono font-bold tabular-nums",
                    generateMode === 'video' ? "bg-black/20 text-white" : "bg-black/15 text-black"
                  )}
                >
                  {activeMarketingCredits}⚡
                </span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
