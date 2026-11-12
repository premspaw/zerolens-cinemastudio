import React from 'react';
import {
  Sparkles, Zap, Image as ImageIcon, Video, Layers, Upload, X, Loader2,
  Trash2, Wand2, Plus, Sliders
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../../lib/utils';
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
    pollMsg,
    userCredits
  } = studio;

  return (
    <div className={cn(
                    "border-r border-white/10 bg-[#0c0c10] flex flex-col h-full min-h-0 transition-all duration-300 relative shrink-0",
                    showGeneratorPanel
                        ? "flex w-full md:w-[360px] lg:w-[390px] xl:w-[410px]"
                        : "hidden"
                )}>

                    {/* Header */}
                    <div className="p-3 border-b border-white/10 flex items-center justify-between shrink-0 bg-black/60 backdrop-blur-md">
                        <div className="flex items-center gap-2">
                            <div className={cn(
                                "w-7 h-7 rounded-lg flex items-center justify-center transition-all",
                                workspaceMode === 'ads-studio'
                                    ? "bg-rose-500/20 border border-rose-500/40 text-rose-400"
                                    : "bg-[#c8f135]/15 border border-[#c8f135]/30 text-[#c8f135]"
                            )}>
                                <Sparkles className="w-3.5 h-3.5" />
                            </div>
                            <div>
                                <h2 className="text-xs font-black uppercase tracking-wider text-white">
                                    {workspaceMode === 'ads-studio' ? 'Ads Studio 1.0' : 'Marketing Studio'}
                                </h2>
                                <p className="text-[8px] text-white/40 font-mono">
                                    {workspaceMode === 'ads-studio' ? 'Brief-to-Ad Commercial Workflow' : 'Viral Marketing Engine'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-amber-400/10 border border-amber-400/20 text-amber-300 text-[10px] font-mono font-bold">
                                <Zap className="w-3 h-3 fill-amber-400 text-amber-400" />
                                <span>{userCredits}⚡</span>
                            </div>
                        </div>
                    </div>

                    {/* Mode Switcher: Campaign Studio vs Ads Studio 1.0 */}
                    <div className="p-2 border-b border-white/5 bg-black/30 shrink-0">
                        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/5 border border-white/8">
                            <button
                                type="button"
                                onClick={() => setWorkspaceMode('marketing')}
                                className={cn(
                                    "flex items-center justify-center gap-1.5 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all",
                                    workspaceMode === 'marketing'
                                        ? "bg-white text-black shadow-md font-black"
                                        : "text-white/50 hover:text-white"
                                )}
                            >
                                <Zap className="w-3.5 h-3.5" />
                                <span>Campaign Studio</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setWorkspaceMode('ads-studio')}
                                className={cn(
                                    "flex items-center justify-center gap-1.5 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all",
                                    workspaceMode === 'ads-studio'
                                        ? "bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-md font-black"
                                        : "text-rose-400/80 hover:text-rose-300"
                                )}
                            >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Ads Studio 1.0</span>
                            </button>
                        </div>
                    </div>

                    {/* Image / Video Sub-mode switcher (ONLY in Campaign Studio mode) */}
                    {workspaceMode === 'marketing' && (
                        <div className="p-2 border-b border-white/5 bg-black/20 shrink-0">
                            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-white/5 border border-white/8">
                                <button
                                    type="button"
                                    onClick={() => setGenerateMode("image")}
                                    className={cn(
                                        "flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[9px] font-black uppercase tracking-wider transition-all",
                                        generateMode === "image"
                                            ? "bg-white/20 text-white font-bold"
                                            : "text-white/40 hover:text-white"
                                    )}
                                >
                                    <ImageIcon className="w-3 h-3" />
                                    <span>Image & Carousels</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setGenerateMode("video")}
                                    className={cn(
                                        "flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[9px] font-black uppercase tracking-wider transition-all",
                                        generateMode === "video"
                                            ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold"
                                            : "text-white/40 hover:text-white"
                                    )}
                                >
                                    <Video className="w-3 h-3" />
                                    <span>Video Studio</span>
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Scrollable Form Body */}
                    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3.5 space-y-3.5">
                        {workspaceMode === 'ads-studio' ? (
                            /* ── ADS STUDIO 1.0 CONTROLS ── */
                            <>
                                {/* 1. Product Reference Photos (TOP) */}
                                <div className="space-y-3 p-3 rounded-2xl bg-white/[0.02] border border-white/8">
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <label className="text-[10px] font-black uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                                                <span>📸</span>
                                                <span>Product Reference Photos ({adsImages.length}/10)</span>
                                            </label>
                                            {adsImages.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setAdsImages([])}
                                                    className="text-[8px] font-bold text-red-400 hover:text-red-300 uppercase tracking-wider cursor-pointer"
                                                >
                                                    Clear All
                                                </button>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-4 gap-2">
                                            {adsImages.map((url, i) => (
                                                <div key={i} className="relative group aspect-square rounded-xl overflow-hidden border border-rose-500/40 bg-black/60 shadow-md">
                                                    <img src={url} alt={`product-${i}`} className="w-full h-full object-cover" />
                                                    <button
                                                        type="button"
                                                        onClick={() => setAdsImages(prev => prev.filter((_, idx) => idx !== i))}
                                                        className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                                                    >
                                                        <X className="w-4 h-4 text-white" />
                                                    </button>
                                                </div>
                                            ))}
                                            {adsImages.length < 10 && (
                                                <button
                                                    type="button"
                                                    onClick={() => adsFileInputRef.current?.click()}
                                                    disabled={adsIsUploading}
                                                    className="aspect-square rounded-xl border-2 border-dashed border-white/20 hover:border-rose-400/60 bg-white/[0.02] hover:bg-rose-500/5 flex flex-col items-center justify-center gap-1 text-white/40 hover:text-white transition-all cursor-pointer group"
                                                >
                                                    {adsIsUploading ? (
                                                        <Loader2 className="w-4 h-4 animate-spin text-rose-400" />
                                                    ) : (
                                                        <Plus className="w-4 h-4 group-hover:scale-110 transition-transform text-rose-400" />
                                                    )}
                                                    <span className="text-[8px] font-bold uppercase tracking-wider">
                                                        {adsIsUploading ? "Uploading…" : "Add Photo"}
                                                    </span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* 2. Creative Brief / Vision (BELOW PHOTOS) */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <label className="text-[10px] font-black uppercase tracking-wider text-rose-400 flex items-center gap-1">
                                            <span>✍️</span>
                                            <span>Ad Creative Brief / Vision</span>
                                        </label>
                                        <span className="text-[9px] font-mono text-white/30">{adsPrompt.length}/8000</span>
                                    </div>
                                    <textarea
                                        value={adsPrompt}
                                        onChange={e => setAdsPrompt(e.target.value)}
                                        placeholder="Describe your ad creative concept (e.g. Luxury skincare bottle resting on black volcanic sand at golden hour, rim lighting, sleek mist...)"
                                        rows={4}
                                        className="w-full bg-[#141419] border border-white/15 focus:border-rose-400 rounded-xl p-3 text-xs text-white placeholder:text-white/25 outline-none resize-none leading-relaxed transition-all"
                                    />

                                    {/* Presets */}
                                    <div className="flex flex-wrap gap-1 pt-1">
                                        <span className="text-[8px] font-black uppercase text-white/30 self-center">Presets:</span>
                                        {ADS_PROMPT_PRESETS.map((p, idx) => (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => setAdsPrompt(p.prompt)}
                                                className="text-[9px] px-2 py-0.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 hover:text-white transition-all font-medium cursor-pointer"
                                            >
                                                {p.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* 3. Industry Niche */}
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black uppercase tracking-wider text-white/60 block">
                                        Industry Niche
                                    </label>
                                    <div className="flex flex-wrap gap-1">
                                        {ADS_NICHES.map(n => {
                                            const isSel = adsNiche === n && !adsCustomNiche;
                                            return (
                                                <button
                                                    key={n}
                                                    type="button"
                                                    onClick={() => { setAdsNiche(n); setAdsCustomNiche(''); }}
                                                    className={cn(
                                                        "text-[9px] font-bold px-2 py-0.5 rounded-lg border transition-all cursor-pointer",
                                                        isSel ? "bg-rose-500/20 border-rose-500/60 text-rose-300" : "bg-[#141419] border-white/10 hover:border-white/20 text-white/60"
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
                                        placeholder="Or custom niche (e.g. Specialty Matcha Tea)..."
                                        className="w-full bg-[#141419] border border-white/10 focus:border-rose-400 rounded-xl px-2.5 py-1.5 text-xs text-white placeholder:text-white/25 outline-none"
                                    />
                                </div>

                                {/* 4. Target Audience */}
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black uppercase tracking-wider text-white/60 block">
                                        Target Audience
                                    </label>
                                    <div className="flex flex-wrap gap-1">
                                        {ADS_TARGET_AUDIENCES.map(a => {
                                            const isSel = adsAudience === a && !adsCustomAudience;
                                            return (
                                                <button
                                                    key={a}
                                                    type="button"
                                                    onClick={() => { setAdsAudience(a); setAdsCustomAudience(''); }}
                                                    className={cn(
                                                        "text-[9px] font-bold px-2 py-0.5 rounded-lg border transition-all cursor-pointer",
                                                        isSel ? "bg-rose-500/20 border-rose-500/60 text-rose-300" : "bg-[#141419] border-white/10 hover:border-white/20 text-white/60"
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
                                        placeholder="Or custom audience (e.g. Urban sneakerheads aged 18-28)..."
                                        className="w-full bg-[#141419] border border-white/10 focus:border-rose-400 rounded-xl px-2.5 py-1.5 text-xs text-white placeholder:text-white/25 outline-none"
                                    />
                                </div>

                                {/* 5. Aspect Ratio & Variations in ONE ROW */}
                                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                                    <div className="space-y-1 min-w-0">
                                        <label className="text-[10px] font-black uppercase tracking-wider text-rose-400 block truncate">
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

                                    <div className="space-y-1 min-w-0">
                                        <div className="flex items-center justify-between">
                                            <label className="text-[10px] font-black uppercase tracking-wider text-cyan-400 block truncate">
                                                Variations
                                            </label>
                                            <span className="text-[9px] font-mono text-[#c8f135] font-bold">{adsBatchSize} {adsBatchSize === 1 ? 'Ad' : 'Ads'}</span>
                                        </div>
                                        <input
                                            type="range"
                                            min={1}
                                            max={8}
                                            value={adsBatchSize}
                                            onChange={e => setAdsBatchSize(Number(e.target.value))}
                                            className="w-full accent-[#c8f135] cursor-pointer mt-1"
                                        />
                                        <div className="flex justify-between text-[7.5px] text-white/30 font-mono">
                                            <span>1</span>
                                            <span>4</span>
                                            <span>8 Ads</span>
                                        </div>
                                    </div>
                                </div>
                            </>
                        ) : (
                            /* ── CAMPAIGN STUDIO CONTROLS ── */
                            <>
                        {generateMode === "image" ? (
                            <>
                                {/* 1. TOP: Placeholders & Media Uploads */}
                                <div className="space-y-3 p-3 rounded-2xl bg-white/[0.02] border border-white/8">
                                    {/* Product / Reference Photos Slot */}
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <label className="text-[10px] font-black uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                                                <span>📸</span>
                                                <span>Product & Reference Photos ({referenceImages.length}/9)</span>
                                            </label>
                                            {referenceImages.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setReferenceImages([])}
                                                    className="text-[8px] font-bold text-red-400 hover:text-red-300 uppercase tracking-wider"
                                                >
                                                    Clear All
                                                </button>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-4 gap-2">
                                            {referenceImages.map((img, index) => (
                                                <div key={img.id || index} className="relative group aspect-square rounded-xl overflow-hidden border border-lime-500/40 bg-black/60 shadow-md">
                                                    <img src={resolveUrl(img.url)} alt={`ref-${index}`} className="w-full h-full object-cover" />
                                                    <button
                                                        type="button"
                                                        onClick={() => setReferenceImages(prev => prev.filter((_, i) => i !== index))}
                                                        className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                                                    >
                                                        <X className="w-4 h-4 text-white" />
                                                    </button>
                                                </div>
                                            ))}
                                            {referenceImages.length < 9 && (
                                                <button
                                                    type="button"
                                                    onClick={() => fileInputRef.current?.click()}
                                                    className="aspect-square rounded-xl border-2 border-dashed border-white/20 hover:border-lime-400/60 bg-white/[0.02] hover:bg-lime-500/5 flex flex-col items-center justify-center gap-1 text-white/40 hover:text-white transition-all cursor-pointer group"
                                                >
                                                    <Plus className="w-4 h-4 group-hover:scale-110 transition-transform" />
                                                    <span className="text-[8px] font-bold uppercase tracking-wider">Add Photo</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Brand Logo Placeholder Slot */}
                                    <div className="space-y-1.5 pt-2 border-t border-white/5">
                                        <div className="flex items-center justify-between">
                                            <label className="text-[10px] font-black uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                                                <span>🏷️</span>
                                                <span>Brand Logo Placeholder (PNG)</span>
                                            </label>
                                            {logoImage && (
                                                <span className="text-[8px] font-bold text-orange-400 bg-orange-500/10 px-1.5 py-0.5 rounded border border-orange-500/20">
                                                    Active Watermark
                                                </span>
                                            )}
                                        </div>
                                        {logoImage ? (
                                            <div className="relative p-2 rounded-xl border border-orange-500/40 bg-orange-500/5 flex items-center justify-between gap-3">
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className="w-10 h-10 rounded-lg bg-black/80 border border-white/10 p-1 flex items-center justify-center shrink-0">
                                                        <img src={logoImage} alt="Brand Logo" className="w-full h-full object-contain" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-[10px] font-black text-white truncate">Logo Watermark Loaded</p>
                                                        <p className="text-[8px] text-white/40 font-mono">Will be embedded into campaign layout</p>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setLogoImage(null)}
                                                    className="p-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/40 text-red-300 border border-red-500/30 transition-colors shrink-0"
                                                    title="Remove Logo"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => logoInputRef.current?.click()}
                                                className="w-full py-2.5 px-3 rounded-xl border border-dashed border-white/20 hover:border-orange-400/60 bg-white/[0.02] hover:bg-orange-500/5 flex items-center justify-center gap-2 text-white/50 hover:text-white transition-all cursor-pointer group"
                                            >
                                                <Upload className="w-3.5 h-3.5 text-white/40 group-hover:text-orange-400 transition-colors" />
                                                <span className="text-[10px] font-bold">Upload Brand Logo (Transparent PNG)</span>
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* 2. MIDDLE: Marketing Campaign Objective & Prompt */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <label className="text-[10px] font-black uppercase tracking-wider text-lime-400 flex items-center gap-1.5">
                                            <span>🎯</span>
                                            <span>Marketing Objective & Format</span>
                                        </label>
                                        <span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-lime-400/10 text-lime-400 border border-lime-400/30 uppercase">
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
                                    <p className="text-[8.5px] text-white/40 leading-relaxed font-mono px-1">
                                        {MARKETING_CAMPAIGN_TYPES.find(t => t.id === marketingCampaignType)?.desc}
                                    </p>
                                </div>

                                {/* Campaign Prompt Box */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <label className="text-[10px] font-black uppercase tracking-wider text-white/60">
                                            Campaign Prompt & Headline
                                        </label>
                                        {selectedTemplate && (
                                            <span className="text-[8px] text-lime-400 truncate max-w-[140px] font-mono">
                                                Tpl: {selectedTemplate.name}
                                            </span>
                                        )}
                                    </div>
                                    <textarea
                                        value={promptText}
                                        onChange={e => setPromptText(e.target.value)}
                                        placeholder="Describe your marketing visual, offer text, headline, style, lighting..."
                                        rows={3}
                                        className="w-full bg-[#141419] border border-white/15 focus:border-[#c8f135] rounded-xl p-3 text-xs text-white placeholder:text-white/25 outline-none resize-none leading-relaxed transition-all"
                                    />
                                    {/* Preset Quick Tags */}
                                    <div className="flex flex-wrap gap-1 pt-0.5">
                                        {[
                                            "🔥 Viral Hook Slide",
                                            "⚡ 50% Off Flash Promo",
                                            "💎 Luxury Minimalist",
                                            "🌟 Limited Edition",
                                            "🚀 New Arrival",
                                        ].map(tag => (
                                            <button
                                                key={tag}
                                                type="button"
                                                onClick={() => setPromptText(p => p ? `${p}, ${tag}` : tag)}
                                                className="text-[8px] px-2 py-0.5 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-white/60 hover:text-white transition-all"
                                            >
                                                {tag}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Real Estate property details if applicable */}
                                {activeCategory === "realestate" && (
                                    <div className="bg-[#141419] border border-blue-500/30 rounded-xl overflow-hidden p-3 space-y-2">
                                        <button
                                            type="button"
                                            onClick={() => setShowPropertyDetails(p => !p)}
                                            className="w-full flex items-center justify-between text-[10px] font-black text-blue-400 uppercase tracking-wider"
                                        >
                                            <span className="flex items-center gap-1.5">
                                                <Building className="w-3.5 h-3.5" /> Property Details
                                            </span>
                                            <ChevronRight className={cn("w-3.5 h-3.5 transition-transform", showPropertyDetails ? "rotate-90" : "")} />
                                        </button>
                                        {showPropertyDetails && (
                                            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                                                <input
                                                    value={realEstateData.property_name}
                                                    onChange={e => setRealEstateData(p => ({ ...p, property_name: e.target.value }))}
                                                    placeholder="Property name"
                                                    className="col-span-2 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-blue-400"
                                                />
                                                <input
                                                    value={realEstateData.location}
                                                    onChange={e => setRealEstateData(p => ({ ...p, location: e.target.value }))}
                                                    placeholder="Location"
                                                    className="bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-blue-400"
                                                />
                                                <input
                                                    value={realEstateData.price}
                                                    onChange={e => setRealEstateData(p => ({ ...p, price: e.target.value }))}
                                                    placeholder="Price (e.g. ₹45L)"
                                                    className="bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-blue-400"
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* 3. BOTTOM: AI Image Engine & Canvas Aspect Ratio in ONE ROW */}
                                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                                    <div className="space-y-1 min-w-0">
                                        <label className="text-[10px] font-black uppercase tracking-wider text-lime-400 block truncate">
                                            AI Engine
                                        </label>
                                        <DropUpSelect
                                            value={imageEngine}
                                            onChange={val => setImageEngine(val)}
                                            options={IMAGE_ENGINES}
                                            accentColor="lime"
                                            minMenuWidth={240}
                                        />
                                    </div>

                                    <div className="space-y-1 min-w-0">
                                        <label className="text-[10px] font-black uppercase tracking-wider text-fuchsia-400 block truncate">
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
                                {/* 1. TOP: First / Last Frame Slots */}
                                <div className="space-y-2 p-3 rounded-2xl bg-white/[0.02] border border-white/8">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-white/70 block">
                                        Starting & Ending Frame Reference
                                    </span>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="space-y-1">
                                            <span className="text-[8.5px] font-black uppercase tracking-wider text-white/40">First Frame</span>
                                            <button
                                                type="button"
                                                onClick={() => firstFrameRef.current?.click()}
                                                className={cn(
                                                    "w-full aspect-video rounded-xl border-2 border-dashed flex items-center justify-center overflow-hidden transition-all",
                                                    firstFrame ? "border-blue-400 bg-black/60 shadow-md" : "border-white/15 bg-white/[0.02] hover:border-white/30"
                                                )}
                                            >
                                                {firstFrame ? (
                                                    <img src={resolveUrl(firstFrame)} alt="first frame" className="w-full h-full object-cover" />
                                                ) : (
                                                    <span className="text-[9px] text-white/40 font-bold">+ Start Frame</span>
                                                )}
                                            </button>
                                        </div>
                                        <div className="space-y-1">
                                            <span className="text-[8.5px] font-black uppercase tracking-wider text-white/40">Last Frame</span>
                                            <button
                                                type="button"
                                                onClick={() => lastFrameRef.current?.click()}
                                                className={cn(
                                                    "w-full aspect-video rounded-xl border-2 border-dashed flex items-center justify-center overflow-hidden transition-all",
                                                    lastFrame ? "border-blue-400 bg-black/60 shadow-md" : "border-white/15 bg-white/[0.02] hover:border-white/30"
                                                )}
                                            >
                                                {lastFrame ? (
                                                    <img src={resolveUrl(lastFrame)} alt="last frame" className="w-full h-full object-cover" />
                                                ) : (
                                                    <span className="text-[9px] text-white/40 font-bold">+ End Frame</span>
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* 2. MIDDLE: Video Prompt Box */}
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black uppercase tracking-wider text-white/60">
                                        Video Motion Prompt
                                    </label>
                                    <textarea
                                        value={promptText}
                                        onChange={e => setPromptText(e.target.value)}
                                        placeholder="Describe the cinematic camera motion, subject movement, lighting dynamics..."
                                        rows={3}
                                        className="w-full bg-[#141419] border border-white/15 focus:border-pink-500 rounded-xl p-3 text-xs text-white placeholder:text-white/25 outline-none resize-none leading-relaxed transition-all"
                                    />
                                </div>

                                {/* 3. BOTTOM: Video Engine & Duration/Audio in ONE ROW */}
                                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                                    <div className="space-y-1 min-w-0">
                                        <label className="text-[10px] font-black uppercase tracking-wider text-pink-400 block truncate">
                                            Video Engine
                                        </label>
                                        <DropUpSelect
                                            value={videoEngine}
                                            onChange={val => setVideoEngine(val)}
                                            options={ENGINES.map(eng => ({
                                                ...eng,
                                                badge: `${eng.cost}⚡/s`,
                                            }))}
                                            accentColor="pink"
                                            minMenuWidth={260}
                                        />
                                    </div>

                                    <div className="space-y-1 min-w-0">
                                        <div className="flex items-center justify-between">
                                            <label className="text-[10px] font-black uppercase tracking-wider text-cyan-400 block truncate">
                                                Duration
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => setGenerateAudio(!generateAudio)}
                                                className={cn(
                                                    "text-[8px] font-bold px-1.5 py-0.5 rounded border transition-colors",
                                                    generateAudio ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40" : "bg-white/5 text-gray-500 border-white/10"
                                                )}
                                                title="Toggle Video Audio Track"
                                            >
                                                🎵 {generateAudio ? "ON" : "OFF"}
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

                    {/* Bottom Fixed Sticky Generate Action — always visible above navigation */}
                    <div className="p-2.5 pb-2 md:pb-2 border-t border-white/10 bg-[#0c0c10]/95 backdrop-blur-xl shrink-0 z-20 shadow-2xl space-y-2 mt-auto">
                        {workspaceMode === 'ads-studio' ? (
                            <>
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                        <label className="text-[10px] font-black uppercase tracking-wider text-white/60 flex items-center gap-1.5">
                                            <span>⚡</span>
                                            <span>Ads Engine</span>
                                        </label>
                                        <span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-lime-400/10 text-lime-400 border border-lime-400/30 uppercase">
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
                                <button
                                    type="button"
                                    onClick={handleAdsGenerate}
                                    disabled={isGenerating}
                                    className={cn(
                                        "w-full py-3.5 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl transition-all cursor-pointer active:scale-95",
                                        isGenerating
                                            ? "bg-white/10 text-white/30 cursor-not-allowed"
                                            : "bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 text-white hover:scale-[1.02] shadow-[0_0_20px_rgba(244,63,94,0.35)]"
                                    )}
                                >
                                    {isGenerating ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                            <span>Creating Ad Campaign…</span>
                                        </>
                                    ) : (
                                        <>
                                            <Wand2 className="w-4 h-4" />
                                            <span>Generate Ads Creative</span>
                                            <span className="opacity-40">|</span>
                                            <span className="font-mono text-xs">{((ADS_STUDIO_ENGINES.find(e => e.id === adsEngine)?.cost || 3) * adsBatchSize)}⚡</span>
                                        </>
                                    )}
                                </button>
                            </>
                        ) : (
                            <button
                                type="button"
                                onClick={handleGenerate}
                                disabled={isGenerating}
                                className={cn(
                                    "w-full py-3.5 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl transition-all cursor-pointer active:scale-95",
                                    isGenerating
                                        ? "bg-white/10 text-white/30 cursor-not-allowed"
                                        : generateMode === "video"
                                            ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white hover:scale-[1.02] shadow-pink-900/30"
                                            : "bg-gradient-to-r from-lime-400 to-emerald-500 text-black hover:scale-[1.02] shadow-[0_0_20px_rgba(200,241,53,0.35)]"
                                )}
                            >
                                {isGenerating ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Rendering {generateMode === "video" ? "Video" : "Asset"}…</span>
                                    </>
                                ) : (
                                    <>
                                        {generateMode === "video" ? <Video className="w-4 h-4" /> : <Wand2 className="w-4 h-4" />}
                                        <span>Generate {generateMode === "video" ? "Video" : "Image"}</span>
                                        <span className="opacity-40">|</span>
                                        <span className="font-mono text-xs">{getRequiredCredits(generateMode === "image" ? imageEngine : videoEngine)}⚡</span>
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                </div>

  );
}
