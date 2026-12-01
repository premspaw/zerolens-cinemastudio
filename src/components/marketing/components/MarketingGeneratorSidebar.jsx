import React, { useState, useRef } from 'react';
import {
  Sparkles, Zap, Image as ImageIcon, Video, Upload, X, Loader2,
  Trash2, Wand2, Plus, Building, ChevronRight, LayoutGrid, Volume2, VolumeX, Clock, Layers, Check, Slash, Palette, Copy, ScanEye
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';
import { resolveUrl } from '../../../config/apiConfig';
import { redirectToAuthForGeneration, saveMarketingGuestDraft } from '../../../utils/authRedirect';
import { mapMarketingContextToSlashCategory, expandSlashPrompt, getActiveSlashQuery } from '../../../constants/slashCommands';
import { SlashCommandMenu } from '../../common/SlashCommandMenu';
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
    setShowGeneratorPanel,
    showTemplatePanel, setShowTemplatePanel,
    generationHistory = [],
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
    isSkillBackedCampaign,
    campaignPlan, setCampaignPlan,
    isPlanningCampaign,
    campaignSlideCount, setCampaignSlideCount,
    referenceRole, setReferenceRole,
    useBrandVault, setUseBrandVault,
    savedBrandIdentity,
    handlePlanCampaign,
    handleUpdateSlidePrompt,
    pollMsg,
    promptText, setPromptText,
    selectedTemplate, setSelectedTemplate,
    activeCategory,
    showPropertyDetails, setShowPropertyDetails,
    realEstateData, setRealEstateData,
    imageEngine, setImageEngine,
    imageSize, setImageSize,
    quality, setQuality,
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
    isSignedIn,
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
  const isDirectedImageRun =
    generateMode === 'image' &&
    isSkillBackedCampaign &&
    !selectedTemplate &&
    !activeCampaignSlashCmd &&
    activeCategory !== 'realestate' &&
    activeCategory !== 'medical';
  const effectiveSlideTotal = isDirectedImageRun ? Math.max(1, campaignSlideCount || 1) : 1;
  const activeMarketingCredits =
    getRequiredCredits(generateMode === 'image' ? imageEngine : videoEngine) * effectiveSlideTotal;
  const [expandedPlanSlide, setExpandedPlanSlide] = useState(0);
  const [copiedCaption, setCopiedCaption] = useState(false);

  const slideUnitLabel =
    marketingCampaignType === 'product'
      ? 'Shot'
      : marketingCampaignType === 'brand_story'
        ? 'Beat'
        : 'Slide';
  const slideCountChoices =
    marketingCampaignType === 'offer' ? [1, 3, 5] : [1, 3, 5, 7];

  const handleCopyCaption = async () => {
    if (!campaignPlan?.captionText) return;
    try {
      await navigator.clipboard.writeText(campaignPlan.captionText);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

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
      {/* Image / Video Sub-mode Switcher (+ Left-side Credits Pill & Compact Mobile Vault Button) */}
      {workspaceMode === 'marketing' ? (
        <div className={cn(
          "px-3 py-2 border-b border-white/[0.07] bg-neutral-950/70 shrink-0",
          isMobileKeyboardOpen && "hidden md:block"
        )}>
          <div className="flex items-center gap-1.5">
            <div
              className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-neutral-900 border border-white/[0.09] text-[#c8f135] text-[11px] font-mono font-semibold tabular-nums shrink-0"
              title="Available Shorts Credits"
            >
              <Zap className="size-3 fill-[#c8f135] text-[#c8f135]" />
              <span>{userCredits}</span>
            </div>

            <div className="grid flex-1 grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-900/90 border border-white/[0.08]">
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
                <span>Image &amp; Carousels</span>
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

            <button
              type="button"
              onClick={() => { setShowGeneratorPanel(false); setShowTemplatePanel(false); }}
              aria-label="Open Asset Vault"
              className="md:hidden shrink-0 inline-flex items-center gap-1.5 h-[38px] px-3 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] text-[11.5px] font-extrabold tracking-tight shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06,0_6px_16px_rgba(200,241,53,0.28)] active:translate-y-[2px] active:shadow-[0_1px_0_#5C7A06] transition-all cursor-pointer"
            >
              <Layers className="size-3.5 stroke-[2.4]" />
              <span>Vault</span>
              {generationHistory.length > 0 && (
                <span className="rounded-md bg-[#08090C] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold text-[#D5FF40] tabular-nums leading-none">
                  {generationHistory.length}
                </span>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className={cn(
          "px-3 py-2 border-b border-white/[0.07] bg-neutral-950/70 shrink-0 flex items-center justify-start",
          isMobileKeyboardOpen && "hidden md:flex"
        )}>
          <div
            className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-neutral-900 border border-white/[0.09] text-[#c8f135] text-[11px] font-mono font-semibold tabular-nums"
            title="Available Shorts Credits"
          >
            <Zap className="size-3 fill-[#c8f135] text-[#c8f135]" />
            <span>{userCredits}</span>
          </div>
        </div>
      )}

      {/* Scrollable Workspace Body */}
      <div className={cn(
        "flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3.5 space-y-3.5",
        isMobileKeyboardOpen && "pb-10 md:pb-3.5"
      )}>
        {workspaceMode === 'ads-studio' ? (
          <>
            {/* Product Photos */}
            <div className="p-3 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-neutral-200 tabular-nums">
                  Product Photos ({adsImages.length}/10)
                </label>
                <div className="flex items-center gap-2">
                  {adsImages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setAdsImages([])}
                      className="text-[11px] font-medium text-rose-400 hover:text-rose-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 rounded px-1"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => { setShowGeneratorPanel(false); setShowTemplatePanel(false); }}
                    aria-label="Open Asset Vault"
                    className="md:hidden shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] text-[11px] font-extrabold tracking-tight shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06,0_6px_16px_rgba(200,241,53,0.28)] active:translate-y-[2px] active:shadow-[0_1px_0_#5C7A06] transition-all cursor-pointer"
                  >
                    <Layers className="size-3.5 stroke-[2.4]" />
                    <span>Vault</span>
                    {generationHistory.length > 0 && (
                      <span className="rounded-md bg-[#08090C] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold text-[#D5FF40] tabular-nums leading-none">
                        {generationHistory.length}
                      </span>
                    )}
                  </button>
                </div>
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
              {selectedTemplate && (selectedTemplate.maxItems > 1 || selectedTemplate.hint) && (
                <div className="mt-2.5 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#c8f135]/10 border border-[#c8f135]/30 text-[11px] text-[#e4ff7a]">
                  <span className="font-medium leading-snug">
                    {selectedTemplate.hint || `Upload 1 to ${selectedTemplate.maxItems} items — layout adapts automatically`}
                  </span>
                  {selectedTemplate.maxItems > 1 && (
                    <span className="shrink-0 font-mono font-bold text-[10px] px-1.5 py-0.5 rounded-md bg-black/50 border border-[#c8f135]/30 tabular-nums">
                      {Math.min(selectedTemplate.maxItems, referenceImages.length)}/{selectedTemplate.maxItems}
                    </span>
                  )}
                </div>
              )}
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
              <div className="flex items-stretch gap-2">
                <div className={cn("min-w-0", isSkillBackedCampaign && !activeCampaignSlashCmd ? "w-[68%] flex-1" : "w-full")}>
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
                {isSkillBackedCampaign && !activeCampaignSlashCmd && (
                  <button
                    type="button"
                    disabled={isPlanningCampaign || isGenerating}
                    onClick={() => handlePlanCampaign()}
                    className={cn(
                      "w-[32%] min-w-[104px] shrink-0 px-2.5 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1.5 transition-all cursor-pointer touch-manipulation",
                      isPlanningCampaign
                        ? "bg-cyan-500/20 text-cyan-200 border-cyan-400/40 cursor-wait"
                        : "bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border-cyan-400/40"
                    )}
                    title="Scan uploaded images and direct structured per-slide prompts before generating"
                  >
                    {isPlanningCampaign ? (
                      <Loader2 className="size-3.5 animate-spin shrink-0" />
                    ) : (
                      <ScanEye className="size-3.5 shrink-0" />
                    )}
                    <span className="truncate">{isPlanningCampaign ? 'Scanning...' : 'Scan & Direct'}</span>
                  </button>
                )}
              </div>

              {/* Skill-Directed Campaign Controls (Slide/Shot Count + Upload Scan Role + Saved Brand) */}
              {isSkillBackedCampaign && !activeCampaignSlashCmd && (
                <div className="pt-2 border-t border-white/[0.07] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-neutral-400">
                      {slideUnitLabel}s
                    </span>
                    <div className="flex items-center gap-1">
                      {slideCountChoices.map((count) => {
                        const active = campaignSlideCount === count;
                        return (
                          <button
                            key={count}
                            type="button"
                            onClick={() => {
                              setCampaignSlideCount(count);
                              if (campaignPlan && campaignPlan.slides?.length !== count) {
                                setCampaignPlan(null);
                              }
                            }}
                            className={cn(
                              "h-6 min-w-[30px] px-2 rounded-lg text-[11px] font-bold tabular-nums border transition-all cursor-pointer",
                              active
                                ? "bg-[#c8f135] text-black border-[#c8f135] shadow-[0_2px_8px_rgba(200,241,53,0.25)]"
                                : "bg-neutral-950/80 text-neutral-400 border-white/[0.08] hover:border-white/20 hover:text-neutral-200"
                            )}
                          >
                            {count}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {referenceImages.length > 0 && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-neutral-400 shrink-0">
                        Scan Upload As
                      </span>
                      <div className="flex items-center gap-1">
                        {[
                          { id: 'auto', label: 'Auto' },
                          { id: 'product', label: 'Product' },
                          { id: 'meme_reference', label: 'Meme / Ref' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setReferenceRole(opt.id)}
                            className={cn(
                              "h-6 px-2 rounded-lg text-[10px] font-semibold border transition-colors cursor-pointer",
                              referenceRole === opt.id
                                ? "bg-cyan-500/20 text-cyan-200 border-cyan-400/45"
                                : "bg-neutral-950/75 text-neutral-400 border-white/[0.08] hover:text-neutral-200"
                            )}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {savedBrandIdentity?.brandName && (
                    <button
                      type="button"
                      onClick={() => {
                        setUseBrandVault(prev => !prev);
                        setCampaignPlan(null);
                      }}
                      className={cn(
                        "w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer text-left",
                        useBrandVault
                          ? "bg-neutral-950/90 border-emerald-500/35 hover:border-emerald-400/55"
                          : "bg-neutral-950/50 border-white/[0.07] hover:border-white/15 opacity-70"
                      )}
                      title="Toggle whether your saved Brand Vault is included in AI campaign direction"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "size-4 rounded-md border flex items-center justify-center shrink-0 transition-colors",
                            useBrandVault
                              ? "bg-emerald-500 border-emerald-400 text-black"
                              : "bg-neutral-900 border-white/20 text-transparent"
                          )}
                        >
                          <Check className="size-2.5 stroke-[3]" />
                        </span>
                        <span
                          className="size-2.5 rounded-full shrink-0 border border-white/20"
                          style={{ backgroundColor: savedBrandIdentity.brandColor || '#c8f135' }}
                        />
                        <span className="text-[10.5px] font-semibold text-neutral-200 truncate">
                          Brand Vault: {savedBrandIdentity.brandName}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "text-[9.5px] font-bold uppercase tracking-wider shrink-0",
                          useBrandVault ? "text-emerald-400" : "text-neutral-500"
                        )}
                      >
                        {useBrandVault ? 'Included' : 'Off'}
                      </span>
                    </button>
                  )}
                </div>
              )}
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
                  placeholder={
                    selectedTemplate && generateMode === 'image'
                      ? `Template "${selectedTemplate.name}" prompt is active in payload — optionally type custom headline, dish name, offer, or tweaks...`
                      : "Type / for marketing prompts (e.g. /product-ad, /food-ad)..."
                  }
                  rows={4}
                  className="w-full bg-neutral-950/85 border border-white/[0.08] focus:border-[#c8f135]/75 rounded-xl p-3 text-[16px] md:text-xs text-neutral-100 placeholder:text-neutral-500 outline-none resize-none leading-relaxed transition-colors select-text touch-manipulation"
                />
              </div>
            </div>

            {/* Directed Campaign Blueprint Preview (Scanned Assets + Per-Slide Prompts + Caption) */}
            {campaignPlan && Array.isArray(campaignPlan.slides) && campaignPlan.slides.length > 0 && (
              <div className="p-3 rounded-2xl bg-neutral-900/85 border border-cyan-400/25 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="size-3.5 text-cyan-300 shrink-0" />
                      <span className="text-xs font-bold text-white truncate">
                        Campaign Blueprint ({campaignPlan.slides.length} {slideUnitLabel}{campaignPlan.slides.length > 1 ? 's' : ''})
                      </span>
                    </div>
                    {campaignPlan.summary?.title && (
                      <p className="text-[11px] text-neutral-300 mt-0.5 line-clamp-2 leading-snug">
                        {campaignPlan.summary.title}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCampaignPlan(null)}
                    aria-label="Clear campaign plan"
                    className="size-6 rounded-lg bg-white/[0.05] hover:bg-white/10 flex items-center justify-center text-neutral-400 hover:text-white shrink-0 cursor-pointer"
                  >
                    <X className="size-3" />
                  </button>
                </div>

                {/* Scanned Asset Vision Summary + Extracted Swatches */}
                {(campaignPlan.scanned_assets?.product_summary || (campaignPlan.summary?.palette?.length > 0)) && (
                  <div className="p-2 rounded-xl bg-neutral-950/80 border border-white/[0.07] space-y-1.5">
                    {campaignPlan.scanned_assets?.product_summary && (
                      <p className="text-[10.5px] text-cyan-200/90 leading-snug">
                        <span className="font-bold text-cyan-300">Scanned Asset: </span>
                        {campaignPlan.scanned_assets.product_summary}
                      </p>
                    )}
                    {campaignPlan.summary?.palette?.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-semibold text-neutral-400">Palette:</span>
                        {campaignPlan.summary.palette.map((hex) => (
                          <span
                            key={hex}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-[9.5px] font-mono text-neutral-300"
                          >
                            <span className="size-2.5 rounded-full border border-white/20" style={{ backgroundColor: hex }} />
                            {hex}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Per-Slide Editable Prompts */}
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                  {campaignPlan.slides.map((slide, idx) => {
                    const isOpen = expandedPlanSlide === idx;
                    return (
                      <div
                        key={slide.index || idx}
                        className="rounded-xl bg-neutral-950/85 border border-white/[0.08] overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => setExpandedPlanSlide(isOpen ? -1 : idx)}
                          className="w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-white/[0.03] cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="px-1.5 py-0.5 rounded bg-[#c8f135]/15 text-[#c8f135] text-[9.5px] font-bold uppercase shrink-0">
                              {idx + 1} · {slide.role || slideUnitLabel}
                            </span>
                            <span className="text-[11px] font-medium text-neutral-200 truncate">
                              {slide.headline || slide.image_prompt?.slice(0, 48)}
                            </span>
                          </div>
                          <ChevronRight className={cn("size-3 text-neutral-500 shrink-0 transition-transform", isOpen && "rotate-90")} />
                        </button>
                        {isOpen && (
                          <div className="px-2.5 pb-2.5 pt-1 border-t border-white/[0.06] space-y-1.5">
                            {slide.support && (
                              <p className="text-[10.5px] text-neutral-400">
                                <span className="text-neutral-300 font-semibold">Copy: </span>
                                {slide.support}
                              </p>
                            )}
                            <textarea
                              value={slide.image_prompt || ''}
                              onChange={(e) => handleUpdateSlidePrompt(idx, e.target.value)}
                              rows={3}
                              className="w-full bg-neutral-900/90 border border-white/[0.08] focus:border-cyan-400/60 rounded-lg p-2 text-[11px] text-neutral-200 outline-none resize-none leading-relaxed"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Copy Caption & Hashtags */}
                {campaignPlan.captionText && (
                  <button
                    type="button"
                    onClick={handleCopyCaption}
                    className="w-full h-8 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.08] text-[11px] font-semibold text-neutral-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedCaption ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3 text-neutral-400" />}
                    <span>{copiedCaption ? 'Caption Copied!' : 'Copy Post Caption & Hashtags'}</span>
                  </button>
                )}
              </div>
            )}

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
        "px-3 pt-2 pb-3 border-t border-white/[0.09] bg-neutral-950/95 backdrop-blur-xl shrink-0 z-20 space-y-2 mt-auto shadow-[0_-12px_32px_rgba(0,0,0,0.55)]",
        isMobileKeyboardOpen && "hidden md:block"
      )}>
        {!isSignedIn ? (
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#c8f135]/10 border border-[#c8f135]/30">
            <span className="text-[10.5px] font-medium text-neutral-200 leading-tight truncate">
              Sign in for <strong className="text-[#c8f135]">60 Free Shorts</strong> · 3+ free <strong className="text-white">NB2 2.1</strong> images
            </span>
            <button
              type="button"
              onClick={() => {
                saveMarketingGuestDraft({
                  workspaceMode,
                  generateMode,
                  activeCategory,
                  selectedTemplate,
                  promptText,
                  imageEngine,
                  quality,
                  imageSize,
                  adsPrompt,
                  adsEngine,
                  adsAspectRatio,
                });
                redirectToAuthForGeneration({
                  returnTab: workspaceMode === 'ads-studio' ? 'ads-studio' : 'marketing',
                  silentToast: true,
                });
              }}
              className="shrink-0 px-2.5 py-1 rounded-lg bg-[#c8f135] hover:bg-[#d6f556] text-black text-[10px] font-extrabold cursor-pointer transition-colors"
            >
              Sign In
            </button>
          </div>
        ) : workspaceMode === 'marketing' && generateMode === 'image' ? (
          <div className="flex items-center justify-between gap-2 px-1 text-[10px] text-neutral-400">
            <span className="truncate">
              Normal / free credits:{' '}
              <button
                type="button"
                onClick={() => setImageEngine('nano-banana-2')}
                className={cn(
                  "font-semibold underline-offset-2 cursor-pointer transition-colors",
                  imageEngine === 'nano-banana-2' ? "text-[#c8f135] underline" : "text-neutral-200 hover:text-[#c8f135]"
                )}
              >
                NB2 2.1
              </button>
              {' '}· Better quality:{' '}
              <button
                type="button"
                onClick={() => setImageEngine('gpt-image-2.6-sunburst')}
                className={cn(
                  "font-semibold underline-offset-2 cursor-pointer transition-colors",
                  imageEngine === 'gpt-image-2.6-sunburst' ? "text-[#c8f135] underline" : "text-neutral-200 hover:text-[#c8f135]"
                )}
              >
                Sunburst 2.6
              </button>
            </span>
          </div>
        ) : null}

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
                onChange={val => {
                  setImageEngine(val);
                  if (val === 'nano-banana-2' && quality === 'xhigh') {
                    setQuality('high');
                  }
                }}
                options={IMAGE_ENGINES}
                accentColor="lime"
                menuTitle="Image Engine"
                ariaLabel="Select Image Engine"
                triggerIcon={<Sparkles className="size-3 text-[#c8f135]" />}
                minMenuWidth={260}
              />
              <DropUpSelect
                compact
                value={imageEngine === 'nano-banana-2' && quality === 'xhigh' ? 'high' : (quality || 'low')}
                onChange={val => setQuality(val)}
                options={
                  imageEngine === 'nano-banana-2'
                    ? [
                        { value: 'low', label: 'Low · 1K', shortLabel: 'Low 1K', badge: '1⚡', desc: 'Fast 1K output (default)' },
                        { value: 'medium', label: 'Medium · 2K', shortLabel: 'Med 2K', badge: '1.5⚡', desc: 'Balanced 2K HD detail' },
                        { value: 'high', label: 'High · 4K', shortLabel: 'High 4K', badge: '2.5⚡', desc: 'Ultra-sharp 4K print quality' },
                      ]
                    : imageEngine.includes('sunburst')
                      ? [
                          { value: 'low', label: 'Low', shortLabel: 'Low', badge: '2⚡', desc: 'Fast draft · lowest Shorts (default)' },
                          { value: 'medium', label: 'Medium', shortLabel: 'Med', badge: '2.5⚡', desc: 'Balanced studio quality' },
                          { value: 'high', label: 'High', shortLabel: 'High', badge: '3⚡', desc: 'Crisp billboard typography & detail' },
                          { value: 'xhigh', label: 'Extra High', shortLabel: 'Extra', badge: '3.5⚡', desc: 'Maximum 2.6 fidelity' },
                        ]
                      : [
                          { value: 'low', label: 'Low', shortLabel: 'Low', badge: '1⚡', desc: 'Fast draft · lowest Shorts (default)' },
                          { value: 'medium', label: 'Medium', shortLabel: 'Med', badge: '1.5⚡', desc: 'Balanced commercial detail' },
                          { value: 'high', label: 'High', shortLabel: 'High', badge: '2⚡', desc: 'Sharp typography & textures' },
                          { value: 'xhigh', label: 'Extra High', shortLabel: 'Extra', badge: '2.5⚡', desc: 'Maximum 2.6 fidelity' },
                        ]
                }
                accentColor="lime"
                menuTitle="Image Quality"
                ariaLabel="Select Image Quality"
                triggerIcon={<Zap className="size-3 text-amber-400" />}
                minMenuWidth={230}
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

        {/* Big Primary Generate CTA Fixed at Bottom (with compact Shorts balance indicator like Remix) */}
        <div className="flex items-center justify-between px-1 pb-0.5 text-[10.5px] font-mono text-neutral-400 md:hidden">
          <span>Balance</span>
          <span className="inline-flex items-center gap-1 font-bold text-[#c8f135] tabular-nums">
            <Zap className="size-3 fill-[#c8f135] text-[#c8f135]" />
            <span>{userCredits} Shorts</span>
          </span>
        </div>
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
                <span className="truncate">
                  {pollMsg || `Rendering ${generateMode === 'video' ? 'Video' : 'Image'}`}
                </span>
              </>
            ) : (
              <>
                {generateMode === 'video' ? <Video className="size-4 shrink-0" /> : <Wand2 className="size-4 shrink-0" />}
                <span>
                  {generateMode === 'video'
                    ? 'Generate Video'
                    : effectiveSlideTotal > 1
                      ? `Generate ${effectiveSlideTotal} ${slideUnitLabel}s`
                      : 'Generate Image'}
                </span>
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
