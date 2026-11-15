import React from 'react';
import {
  Sparkles, Zap, Image as ImageIcon, Video, Layers, Upload, X, Loader2,
  Trash2, Wand2, Plus, Sliders, Building, ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';
import {
  ENGINES,
  IMAGE_ENGINES,
  MARKETING_CAMPAIGN_TYPES,
  ADS_STUDIO_ENGINES,
  ADS_NICHES,
  ADS_TARGET_AUDIENCES,
  ADS_ASPECT_RATIOS,
  ADS_PROMPT_PRESETS,
  DURATION_OPTIONS,
  SEEDANCE_DURATION_OPTIONS,
  VEO_DURATION_OPTIONS,
  OMNI_DURATION_OPTIONS,
  SIZE_OPTIONS,
  QUALITY_OPTIONS
} from '../marketingConstants';
import { DropUpSelect } from './DropUpSelect';
import { CyclingLoadingText } from './CyclingLoadingText';

export function MarketingGeneratorSidebar({ studio }) {
  const {
    showGeneratorPanel, setShowGeneratorPanel,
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
    logoInputRef,
    marketingCampaignType, setMarketingCampaignType,
    promptText, setPromptText,
    selectedTemplate,
    activeCategory,
    showPropertyDetails, setShowPropertyDetails,
    recipeData, setRecipeData,
    realEstateData, setRealEstateData,
    medicalData, setMedicalData,
    specialIngredients, setSpecialIngredients,
    ingredientInput, setIngredientInput,
    imageEngine, setImageEngine,
    imageSize, setImageSize,
    quality, setQuality,
    firstFrame, setFirstFrame,
    lastFrame, setLastFrame,
    firstFrameRef, lastFrameRef,
    videoEngine, setVideoEngine,
    videoDuration, setVideoDuration,
    generateAudio, setGenerateAudio,
    omniTask, setOmniTask,
    isGenerating,
    isGeneratingPrompt,
    handleGeneratePrompt,
    handleGenerate,
    getAvailableSizes,
    activeDurationOptions,
    getRequiredCredits,
    pollMsg,
    userCredits
  } = studio;

  return (
    <div className={cn(
                    "border-r border-white/[0.07] bg-neutral-950 flex flex-col h-full min-h-0 transition-colors duration-200 relative shrink-0",
                    showGeneratorPanel
                        ? "flex w-full md:w-[360px] lg:w-[390px] xl:w-[410px]"
                        : "hidden"
                )}>

                    {/* Header */}
                    <div className="hidden md:flex h-12 px-3.5 border-b border-white/[0.07] items-center justify-between shrink-0 bg-neutral-950/90 backdrop-blur-md">
                        <div className="flex items-center gap-2.5">
                            <div className={cn(
                                "size-7 rounded-lg flex items-center justify-center transition-colors",
                                workspaceMode === 'ads-studio'
                                    ? "bg-rose-500/15 border border-rose-500/30 text-rose-400"
                                    : "bg-[#c8f135]/15 border border-[#c8f135]/30 text-[#c8f135]"
                            )}>
                                <Sparkles className="size-3.5" />
                            </div>
                            <h2 className="text-xs font-semibold tracking-tight text-neutral-100 text-balance">
                                {workspaceMode === 'ads-studio' ? 'Ads Studio' : 'Marketing Studio'}
                            </h2>
                        </div>

                        <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] font-medium tabular-nums">
                            <Zap className="size-3 fill-amber-400 text-amber-400" />
                            <span>{userCredits}</span>
                        </div>
                    </div>

                    {/* Image / Video Sub-mode Switcher */}
                    {workspaceMode === 'marketing' && (
                        <div className="px-2 py-1.5 border-b border-white/[0.06] bg-neutral-950/60 shrink-0">
                            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-neutral-900/80 border border-white/[0.06]">
                                <button
                                    type="button"
                                    onClick={() => setGenerateMode("image")}
                                    className={cn(
                                        "flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                                        generateMode === "image"
                                            ? "bg-white/[0.12] text-neutral-100 font-semibold"
                                            : "text-neutral-400 hover:text-neutral-100"
                                    )}
                                >
                                    <ImageIcon className="size-3" />
                                    <span>Image & Carousels</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setGenerateMode("video")}
                                    className={cn(
                                        "flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                                        generateMode === "video"
                                            ? "bg-rose-500/85 text-white font-semibold"
                                            : "text-neutral-400 hover:text-neutral-100"
                                    )}
                                >
                                    <Video className="size-3" />
                                    <span>Video Studio</span>
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Scrollable Form Body */}
                    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3.5 space-y-4">
                        {workspaceMode === 'ads-studio' ? (
                            <>
                                {/* Product Photos */}
                                <div className="p-2.5 rounded-xl bg-neutral-900/90 border border-white/[0.07] space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-medium text-neutral-300 tabular-nums">
                                            Product Photos ({adsImages.length}/10)
                                        </label>
                                        {adsImages.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => setAdsImages([])}
                                                className="text-[11px] font-medium text-red-400 hover:text-red-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 rounded px-1"
                                            >
                                                Clear
                                            </button>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5">
                                        {adsImages.map((url, i) => (
                                            <div key={i} className="relative group size-11 rounded-lg overflow-hidden border border-white/[0.14] bg-neutral-950 shrink-0">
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
                                                className="size-11 rounded-lg border border-dashed border-white/20 hover:border-white/40 bg-neutral-800/50 hover:bg-neutral-800 flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                                            >
                                                {adsIsUploading ? (
                                                    <Loader2 className="size-3.5 animate-spin text-rose-400" />
                                                ) : (
                                                    <Plus className="size-3.5" />
                                                )}
                                                <span className="text-[10px] font-medium leading-none">
                                                    {adsIsUploading ? "Wait" : "Photo"}
                                                </span>
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Creative Brief */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-medium text-neutral-200">
                                            Creative Brief
                                        </label>
                                        <span className="text-[11px] text-neutral-500 tabular-nums">{adsPrompt.length}/8000</span>
                                    </div>
                                    <textarea
                                        value={adsPrompt}
                                        onChange={e => setAdsPrompt(e.target.value)}
                                        placeholder="Describe the product setting, lighting, and visual mood"
                                        rows={4}
                                        className="w-full bg-neutral-900/90 border border-white/[0.08] focus:border-white/30 rounded-xl p-3 text-xs text-neutral-100 placeholder:text-neutral-500 outline-none resize-none leading-relaxed transition-colors"
                                    />

                                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                        <span className="text-[11px] font-medium text-neutral-500">Presets</span>
                                        {ADS_PROMPT_PRESETS.map((p, idx) => (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => setAdsPrompt(p.prompt)}
                                                className="text-[11px] px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-white/[0.07] text-neutral-300 hover:text-white transition-colors font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                                            >
                                                {p.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Industry Niche */}
                                <div className="space-y-2">
                                    <label className="text-xs font-medium text-neutral-300 block">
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
                                                        "text-[11px] font-medium px-2.5 py-1 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400",
                                                        isSel ? "bg-rose-500/20 border-rose-500/50 text-rose-200" : "bg-neutral-900/90 border-white/[0.07] hover:border-white/20 text-neutral-400 hover:text-neutral-200"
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
                                        placeholder="Add a custom niche"
                                        className="w-full bg-neutral-900/90 border border-white/[0.08] focus:border-white/30 rounded-xl px-3 py-2 text-xs text-neutral-100 placeholder:text-neutral-500 outline-none transition-colors"
                                    />
                                </div>

                                {/* Target Audience */}
                                <div className="space-y-2">
                                    <label className="text-xs font-medium text-neutral-300 block">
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
                                                        "text-[11px] font-medium px-2.5 py-1 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400",
                                                        isSel ? "bg-rose-500/20 border-rose-500/50 text-rose-200" : "bg-neutral-900/90 border-white/[0.07] hover:border-white/20 text-neutral-400 hover:text-neutral-200"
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
                                        placeholder="Add a custom audience"
                                        className="w-full bg-neutral-900/90 border border-white/[0.08] focus:border-white/30 rounded-xl px-3 py-2 text-xs text-neutral-100 placeholder:text-neutral-500 outline-none transition-colors"
                                    />
                                </div>

                                {/* Aspect Ratio & Variations */}
                                <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-white/[0.07]">
                                    <div className="space-y-1.5 min-w-0">
                                        <label className="text-xs font-medium text-neutral-300 block truncate">
                                            Aspect Ratio
                                        </label>
                                        <DropUpSelect
                                            value={adsAspectRatio}
                                            onChange={val => setAdsAspectRatio(val)}
                                            options={ADS_ASPECT_RATIOS}
                                            accentColor="fuchsia"
                                            minMenuWidth={220}
                                        />
                                    </div>

                                    <div className="space-y-1.5 min-w-0">
                                        <div className="flex items-center justify-between">
                                            <label className="text-xs font-medium text-neutral-300 block truncate">
                                                Variations
                                            </label>
                                            <span className="text-[11px] text-[#c8f135] font-semibold tabular-nums">{adsBatchSize} {adsBatchSize === 1 ? 'Ad' : 'Ads'}</span>
                                        </div>
                                        <input
                                            type="range"
                                            min={1}
                                            max={8}
                                            value={adsBatchSize}
                                            onChange={e => setAdsBatchSize(Number(e.target.value))}
                                            className="w-full accent-[#c8f135] cursor-pointer mt-1"
                                        />
                                        <div className="flex justify-between text-[10px] text-neutral-500 tabular-nums">
                                            <span>1</span>
                                            <span>4</span>
                                            <span>8</span>
                                        </div>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <>
                        {generateMode === "image" ? (
                            <>
                                {/* Compact Reference Photos Strip + Separate Logo Placeholder */}
                                <div className="p-2.5 rounded-xl bg-neutral-900/90 border border-white/[0.07] flex items-start gap-2.5">
                                    <div className="flex-1 min-w-0 space-y-2">
                                        <div className="flex items-center justify-between gap-1">
                                            <label className="text-xs font-medium text-neutral-300 truncate tabular-nums">
                                                Reference Photos ({referenceImages.length}/9)
                                            </label>
                                            {referenceImages.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setReferenceImages([])}
                                                    className="text-[11px] font-medium text-red-400 hover:text-red-300 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 rounded px-1"
                                                >
                                                    Clear
                                                </button>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5">
                                            {referenceImages.map((img, index) => (
                                                <div key={img.id || index} className="relative group size-11 rounded-lg overflow-hidden border border-white/[0.14] bg-neutral-950 shrink-0">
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
                                                    className="size-11 rounded-lg border border-dashed border-white/20 hover:border-white/40 bg-neutral-800/50 hover:bg-neutral-800 flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
                                                >
                                                    <Plus className="size-3.5" />
                                                    <span className="text-[10px] font-medium leading-none">Photo</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Dedicated Small Brand Logo Placeholder */}
                                    <div className="shrink-0 pl-2.5 border-l border-white/[0.08] flex flex-col items-center gap-2">
                                        <span className="text-xs font-medium text-neutral-300 leading-none py-0.5">
                                            Logo
                                        </span>
                                        {logoImage ? (
                                            <div className="relative group size-11 rounded-lg overflow-hidden border border-amber-500/40 bg-neutral-950 p-1 flex items-center justify-center">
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
                                                className="size-11 rounded-lg border border-dashed border-white/20 hover:border-amber-400/60 bg-neutral-800/50 hover:bg-neutral-800 flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                                            >
                                                <Upload className="size-3.5" />
                                                <span className="text-[10px] font-medium leading-none">Logo</span>
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Campaign Format */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-medium text-neutral-200">
                                            Campaign Format
                                        </label>
                                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-white/[0.06] text-neutral-300 border border-white/[0.07]">
                                            {MARKETING_CAMPAIGN_TYPES.find(t => t.id === marketingCampaignType)?.badge || "Viral"}
                                        </span>
                                    </div>
                                    <DropUpSelect
                                        value={marketingCampaignType}
                                        onChange={val => setMarketingCampaignType(val)}
                                        options={MARKETING_CAMPAIGN_TYPES}
                                        accentColor="lime"
                                        minMenuWidth={280}
                                    />
                                </div>

                                {/* Campaign Prompt */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <label className="text-xs font-medium text-neutral-200">
                                            Prompt
                                        </label>
                                        {selectedTemplate && (
                                            <span className="text-[11px] text-[#c8f135] truncate max-w-[170px] font-medium">
                                                {selectedTemplate.name}
                                            </span>
                                        )}
                                    </div>
                                    <textarea
                                        value={promptText}
                                        onChange={e => setPromptText(e.target.value)}
                                        placeholder="Describe the subject, headline, visual mood, and lighting"
                                        rows={3}
                                        className="w-full bg-neutral-900/90 border border-white/[0.08] focus:border-[#c8f135] rounded-xl p-3 text-xs text-neutral-100 placeholder:text-neutral-500 outline-none resize-none leading-relaxed transition-colors"
                                    />
                                    <div className="flex flex-wrap gap-1.5">
                                        {[
                                            "Viral Hook Slide",
                                            "50% Off Flash Promo",
                                            "Luxury Minimalist",
                                            "Limited Edition",
                                            "New Arrival",
                                        ].map(tag => (
                                            <button
                                                key={tag}
                                                type="button"
                                                onClick={() => setPromptText(p => p ? `${p}, ${tag}` : tag)}
                                                className="text-[11px] px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-white/[0.07] text-neutral-300 hover:text-white transition-colors font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
                                            >
                                                {tag}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Real Estate property details */}
                                {activeCategory === "realestate" && (
                                    <div className="bg-neutral-900/90 border border-white/[0.07] rounded-xl overflow-hidden p-3 space-y-2">
                                        <button
                                            type="button"
                                            onClick={() => setShowPropertyDetails(p => !p)}
                                            className="w-full flex items-center justify-between text-xs font-medium text-neutral-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135] rounded"
                                        >
                                            <span className="flex items-center gap-1.5">
                                                <Building className="size-3.5 text-neutral-400" /> Property Details
                                            </span>
                                            <ChevronRight className={cn("size-3.5 text-neutral-400 transition-transform duration-150", showPropertyDetails ? "rotate-90" : "")} />
                                        </button>
                                        {showPropertyDetails && (
                                            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.07]">
                                                <input
                                                    value={realEstateData.property_name}
                                                    onChange={e => setRealEstateData(p => ({ ...p, property_name: e.target.value }))}
                                                    placeholder="Property Name"
                                                    className="col-span-2 bg-neutral-800/60 border border-white/[0.07] rounded-lg px-2.5 py-1.5 text-xs text-neutral-100 placeholder:text-neutral-500 outline-none focus:border-white/30"
                                                />
                                                <input
                                                    value={realEstateData.location}
                                                    onChange={e => setRealEstateData(p => ({ ...p, location: e.target.value }))}
                                                    placeholder="Location"
                                                    className="bg-neutral-800/60 border border-white/[0.07] rounded-lg px-2.5 py-1.5 text-xs text-neutral-100 placeholder:text-neutral-500 outline-none focus:border-white/30"
                                                />
                                                <input
                                                    value={realEstateData.price}
                                                    onChange={e => setRealEstateData(p => ({ ...p, price: e.target.value }))}
                                                    placeholder="Price"
                                                    className="bg-neutral-800/60 border border-white/[0.07] rounded-lg px-2.5 py-1.5 text-xs text-neutral-100 placeholder:text-neutral-500 outline-none focus:border-white/30"
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Image Engine & Canvas Ratio */}
                                <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-white/[0.07]">
                                    <div className="space-y-1.5 min-w-0">
                                        <label className="text-xs font-medium text-neutral-300 block truncate">
                                            Image Engine
                                        </label>
                                        <DropUpSelect
                                            value={imageEngine}
                                            onChange={val => setImageEngine(val)}
                                            options={IMAGE_ENGINES}
                                            accentColor="lime"
                                            minMenuWidth={240}
                                        />
                                    </div>

                                    <div className="space-y-1.5 min-w-0">
                                        <label className="text-xs font-medium text-neutral-300 block truncate">
                                            Canvas Ratio
                                        </label>
                                        <DropUpSelect
                                            value={imageSize}
                                            onChange={val => setImageSize(val)}
                                            options={getAvailableSizes()}
                                            accentColor="fuchsia"
                                            minMenuWidth={220}
                                        />
                                    </div>
                                </div>
                            </>
                        ) : (
                            /* Video Mode Controls */
                            <>
                                {/* First / Last Frame Slots */}
                                <div className="space-y-2 p-3 rounded-xl bg-neutral-900/90 border border-white/[0.07]">
                                    <span className="text-xs font-medium text-neutral-300 block">
                                        Frame References
                                    </span>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="space-y-1">
                                            <span className="text-[11px] font-medium text-neutral-400">First Frame</span>
                                            <button
                                                type="button"
                                                onClick={() => firstFrameRef.current?.click()}
                                                className={cn(
                                                    "w-full aspect-video rounded-xl border border-dashed flex items-center justify-center overflow-hidden transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                                                    firstFrame ? "border-white/30 bg-neutral-950" : "border-white/20 bg-neutral-800/40 hover:border-white/35"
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
                                                    "w-full aspect-video rounded-xl border border-dashed flex items-center justify-center overflow-hidden transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                                                    lastFrame ? "border-white/30 bg-neutral-950" : "border-white/20 bg-neutral-800/40 hover:border-white/35"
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

                                {/* Video Prompt */}
                                <div className="space-y-1.5">
                                    <label className="text-xs font-medium text-neutral-200">
                                        Video Motion Prompt
                                    </label>
                                    <textarea
                                        value={promptText}
                                        onChange={e => setPromptText(e.target.value)}
                                        placeholder="Describe camera movement, subject motion, and lighting"
                                        rows={3}
                                        className="w-full bg-neutral-900/90 border border-white/[0.08] focus:border-white/30 rounded-xl p-3 text-xs text-neutral-100 placeholder:text-neutral-500 outline-none resize-none leading-relaxed transition-colors"
                                    />
                                </div>

                                {/* Video Engine & Duration */}
                                <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-white/[0.07]">
                                    <div className="space-y-1.5 min-w-0">
                                        <label className="text-xs font-medium text-neutral-300 block truncate">
                                            Video Engine
                                        </label>
                                        <DropUpSelect
                                            value={videoEngine}
                                            onChange={val => setVideoEngine(val)}
                                            options={ENGINES.map(eng => ({
                                                ...eng,
                                                badge: `${eng.cost}/s`,
                                            }))}
                                            accentColor="pink"
                                            minMenuWidth={260}
                                        />
                                    </div>

                                    <div className="space-y-1.5 min-w-0">
                                        <div className="flex items-center justify-between">
                                            <label className="text-xs font-medium text-neutral-300 block truncate">
                                                Duration
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => setGenerateAudio(!generateAudio)}
                                                className={cn(
                                                    "text-[11px] font-medium px-2 py-0.5 rounded-md border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                                                    generateAudio ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35" : "bg-neutral-900 text-neutral-400 border-white/[0.08]"
                                                )}
                                                aria-label="Toggle Video Audio Track"
                                            >
                                                Audio {generateAudio ? "On" : "Off"}
                                            </button>
                                        </div>
                                        <DropUpSelect
                                            value={videoDuration}
                                            onChange={val => setVideoDuration(Number(val))}
                                            options={activeDurationOptions}
                                            accentColor="cyan"
                                            minMenuWidth={200}
                                        />
                                    </div>
                                </div>
                            </>
                        )}
                    </>
                )}
            </div>

                    {/* Sticky Bottom Action */}
                    <div className="p-3 border-t border-white/[0.07] bg-neutral-950/95 backdrop-blur-xl shrink-0 z-20 space-y-2.5 mt-auto">
                        {workspaceMode === 'ads-studio' && (
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-medium text-neutral-300">
                                        Ads Engine
                                    </label>
                                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-white/[0.06] text-neutral-300 border border-white/[0.07]">
                                        {ADS_STUDIO_ENGINES.find(e => e.id === adsEngine)?.badge || "1.0 Workflow"}
                                    </span>
                                </div>
                                <DropUpSelect
                                    value={adsEngine}
                                    onChange={val => setAdsEngine(val)}
                                    options={ADS_STUDIO_ENGINES}
                                    accentColor="lime"
                                    minMenuWidth={280}
                                />
                            </div>
                        )}

                        <div className="flex items-center gap-2">
                            <DropUpSelect
                                value={workspaceMode}
                                onChange={val => setWorkspaceMode(val)}
                                options={[
                                    {
                                        id: 'marketing',
                                        label: 'Campaign',
                                        desc: 'Image & Video Campaigns',
                                        icon: <Zap className="size-3.5 text-[#c8f135]" />,
                                    },
                                    {
                                        id: 'ads-studio',
                                        label: 'Ads Studio',
                                        desc: 'High-converting Ad Creatives',
                                        icon: <Sparkles className="size-3.5 text-rose-400" />,
                                    },
                                ]}
                                accentColor={workspaceMode === 'ads-studio' ? 'pink' : 'lime'}
                                className="w-auto shrink-0"
                                triggerClassName={cn(
                                    "rounded-full px-3 py-3 text-xs",
                                    workspaceMode === 'ads-studio'
                                        ? "bg-rose-500/15 border-rose-500/35 text-rose-200 hover:border-rose-400/50"
                                        : "bg-neutral-900 border-white/[0.12] hover:border-white/25"
                                )}
                                minMenuWidth={220}
                            />

                            {workspaceMode === 'ads-studio' ? (
                                <button
                                    type="button"
                                    onClick={handleAdsGenerate}
                                    disabled={isGenerating}
                                    className={cn(
                                        "flex-1 min-w-0 py-3 px-3 sm:px-4 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 sm:gap-2 transition-colors cursor-pointer active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap",
                                        isGenerating
                                            ? "bg-white/10 text-neutral-500 cursor-not-allowed"
                                            : "bg-rose-500 hover:bg-rose-400 text-white shadow-sm"
                                    )}
                                >
                                    {isGenerating ? (
                                        <>
                                            <Loader2 className="size-4 shrink-0 animate-spin" />
                                            <span className="truncate">Creating Ad Campaign</span>
                                        </>
                                    ) : (
                                        <>
                                            <Wand2 className="size-4 shrink-0" />
                                            <span className="hidden sm:inline">Generate Ads Creative</span>
                                            <span className="sm:hidden">Generate Ads</span>
                                            <span className="opacity-40">|</span>
                                            <span className="tabular-nums shrink-0">{((ADS_STUDIO_ENGINES.find(e => e.id === adsEngine)?.cost || 3) * adsBatchSize)} Credits</span>
                                        </>
                                    )}
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={handleGenerate}
                                    disabled={isGenerating}
                                    className={cn(
                                        "flex-1 min-w-0 py-3 px-3 sm:px-4 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 sm:gap-2 transition-colors cursor-pointer active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap",
                                        isGenerating
                                            ? "bg-white/10 text-neutral-500 cursor-not-allowed"
                                            : generateMode === "video"
                                                ? "bg-rose-500 hover:bg-rose-400 text-white shadow-sm"
                                                : "bg-[#c8f135] hover:bg-[#d6f556] text-black shadow-sm"
                                    )}
                                >
                                    {isGenerating ? (
                                        <>
                                            <Loader2 className="size-4 shrink-0 animate-spin" />
                                            <span className="truncate">Rendering {generateMode === "video" ? "Video" : "Image"}</span>
                                        </>
                                    ) : (
                                        <>
                                            {generateMode === "video" ? <Video className="size-4 shrink-0" /> : <Wand2 className="size-4 shrink-0" />}
                                            <span>Generate {generateMode === "video" ? "Video" : "Image"}</span>
                                            <span className="opacity-40">|</span>
                                            <span className="tabular-nums shrink-0">{getRequiredCredits(generateMode === "image" ? imageEngine : videoEngine)} Credits</span>
                                        </>
                                    )}
                                </button>
                            )}
                        </div>
                    </div>
                </div>

  );
}
