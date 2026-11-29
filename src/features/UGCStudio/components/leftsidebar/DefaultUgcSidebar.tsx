import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera, User, Package, MapPin, X, Search, Loader2, Film, Sparkles, Volume2,
  Upload, Wand2, FileText, Video, Play, BrainCircuit, Plus, ChevronDown, AlertCircle, RotateCcw
} from 'lucide-react';
import { useUGC, KnowledgeBaseEntry } from '../../context/UGCContext';
import { resolveUrl } from '../../../../config/apiConfig';
import { UGCOnboardingGuide } from '../UGCOnboardingGuide';
import { SidebarBottomBar } from './SidebarBottomBar';

export function DefaultUgcSidebar() {
  const ugc = useUGC();
  const {
    onboardingStep,
    startOnboardingGuide,
    isMobile,
    setMobileTab,
    gallery,
    isGeneratingImage,
    isGeneratingVideo,
    isGeneratingMontageImg,
    thIsGeneratingImg,
    getImageCost,
    characterImg,
    setCharacterImg,
    productImg,
    setProductImg,
    locationImg,
    setLocationImg,
    handleImageUpload,
    analyzeProduct,
    isAnalyzing,
    productAnalysis,
    setProductAnalysis,
    productScanError,
    setProductScanError,
    refVideoFile,
    setRefVideoFile,
    refVideoUrl,
    setRefVideoUrl,
    setRefVideoDuration,
    showToast,
    analyzeMotionReferenceVideo,
    isAnalyzingMotionRefVideo,
    analysisMotionRefProgress,
    voiceSampleName,
    handleVoiceSampleUpload,
    setVoiceSampleFile,
    setVoiceSampleName,
    setVoiceStyle,
    setVoiceTranscript,
    voiceSampleFile,
    analyzeVoiceSample,
    isAnalyzingVoice,
    voiceTranscript,
    setScript,
    generateGeneralVideoPrompt,
    isGeneratingGeneralPrompt,
    voiceStyle,
    leftPanelMode,
    sourceVideo,
    handleVideoUpload,
    analyzeVideo,
    isAnalyzingVideo,
    analysisProgress,
    isAdmin,
    trainAgent,
    isTraining,
    knowledgeBase,
    setKnowledgeBase,
    testApiConnection,
    isTestingApi,
    isUploadingKB,
    handleKBUpload
  } = ugc;
  const { trainedStrategy, setTrainedStrategy } = ugc as any;

  const [toolsOpen, setToolsOpen] = React.useState(false);
  const [viralDnaOpen, setViralDnaOpen] = React.useState(false);
  const [activeToolTab, setActiveToolTab] = React.useState<'motion' | 'voice' | 'blueprint'>('motion');
  const effectiveToolTab = activeToolTab === 'blueprint' && leftPanelMode !== 'video' ? 'motion' : activeToolTab;
  const activeToolCount = [
    Boolean(refVideoFile),
    Boolean(voiceSampleName),
    leftPanelMode === 'video' && Boolean(sourceVideo),
  ].filter(Boolean).length;

  const uploadedRefCount = [characterImg, productImg, locationImg].filter(Boolean).length;
  const isGalleryBusy = Boolean(isGeneratingImage || isGeneratingVideo || isGeneratingMontageImg || thIsGeneratingImg);
  const isStep3Or4 = onboardingStep === 3 || onboardingStep === 4;

  return (
    <div
      className={`space-y-1.5 md:space-y-3 font-sans transition-all duration-500 ease-out ${
        isStep3Or4 ? 'opacity-40 blur-[1.5px] hover:opacity-90 hover:blur-0' : ''
      }`}
    >
      {isMobile && (onboardingStep === 1 || onboardingStep === 2) && (
        <UGCOnboardingGuide inlineMobile />
      )}
      <section className="rounded-xl md:rounded-2xl border border-white/[0.07] bg-neutral-900/70 p-2 md:p-3 transition-all duration-500">
      <div className="flex items-center justify-between w-full mb-1.5 md:mb-2 gap-2">
        <h2 className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
          <Camera className="size-3.5 text-[#c8f135]" /> Reference Assets
        </h2>
        <div className="flex items-center gap-1.5 shrink-0">
          {isMobile && !onboardingStep && (
            <button
              type="button"
              onClick={startOnboardingGuide}
              className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-semibold text-neutral-300 hover:text-[#c8f135] cursor-pointer"
            >
              <Sparkles className="size-2.5 text-[#c8f135]" />
              <span>Guide</span>
            </button>
          )}
          <span className="text-[10px] font-medium tabular-nums text-[#c8f135] bg-[#c8f135]/10 px-2 py-0.5 rounded-md border border-[#c8f135]/20 font-mono">
            {isMobile ? `${uploadedRefCount}/3` : getImageCost()}
          </span>
          <button
            type="button"
            onClick={() => setMobileTab('gallery')}
            className="md:hidden inline-flex items-center gap-1.5 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] px-3 py-1.5 text-[11px] font-extrabold tracking-tight text-[#08090C] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06,0_6px_16px_rgba(200,241,53,0.28)] active:translate-y-[2px] active:shadow-[0_1px_0_#5C7A06] transition-all cursor-pointer shrink-0"
          >
            <Film className="size-3.5 stroke-[2.4]" />
            <span>Gallery</span>
            {isGalleryBusy && <span className="size-2 rounded-full bg-emerald-600 animate-ping" />}
            {gallery?.length > 0 && (
              <span className="rounded-md bg-[#08090C] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold text-[#D5FF40] tabular-nums leading-none">
                {gallery.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {!isMobile && (
        <p className="mb-2.5 text-[11px] text-neutral-400">Slots: 1 Person, 2 Product, 3 Stage, 4 Scene-specific</p>
      )}
      {/* Three fixed identity/product/location references; Image 4 is scene-specific in Multi-Ref video mode. */}
      <div className="grid grid-cols-3 items-start gap-1.5 md:gap-2">
        {/* Person */}
        <div
          className={`space-y-1 rounded-xl transition-all duration-500 ease-out ${
            onboardingStep === 1
              ? 'ring-2 ring-[#c8f135]/85 shadow-[0_0_22px_rgba(200,241,53,0.22)] bg-[#c8f135]/[0.05] p-1 -m-1'
              : onboardingStep === 2
                ? 'opacity-45 blur-[1px] hover:opacity-90 hover:blur-0'
                : ''
          }`}
        >
          <div className={`relative group h-24 md:h-auto md:aspect-square bg-neutral-950 rounded-xl overflow-hidden cursor-pointer hover:border-[#c8f135]/50 transition-colors flex items-center justify-center touch-manipulation ${characterImg ? 'border border-[#c8f135]/40' : onboardingStep === 1 ? 'border border-[#c8f135]/70' : 'border border-dashed border-white/[0.15]'}`}>
            <input type="file" accept="image/*" onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleImageUpload(e, 'character')} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
            {characterImg ? (
              <>
                <img src={resolveUrl(characterImg.url)} alt="Person" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={(ev) => { ev.stopPropagation(); ev.preventDefault(); setCharacterImg(null); }}
                  aria-label="Remove person image"
                  className="absolute top-1.5 right-1.5 z-20 size-5 rounded-full bg-black/85 text-neutral-200 hover:text-white hover:bg-red-500 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer touch-manipulation"
                >
                  <X className="size-3" />
                </button>
              </>
            ) : (
              <div className={`flex flex-col items-center gap-1 transition-colors ${onboardingStep === 1 ? 'text-[#c8f135]' : 'text-neutral-400 group-hover:text-[#c8f135]'}`}>
                <User className="size-5 md:size-4" />
                <span className="text-[11px] font-medium md:hidden">Person</span>
                {onboardingStep === 1 && (
                  <span className="text-[9px] font-semibold text-[#c8f135]/90 px-1 text-center leading-tight">
                    Selfie / Gallery
                  </span>
                )}
              </div>
            )}
          </div>
          <p className={`hidden md:block text-[10px] text-center font-medium ${onboardingStep === 1 ? 'text-[#c8f135] font-semibold' : 'text-neutral-300'}`}>1. Person</p>
        </div>

        {/* Product */}
        <div
          className={`space-y-1 rounded-xl transition-all duration-500 ease-out ${
            onboardingStep === 2
              ? 'ring-2 ring-[#c8f135]/85 shadow-[0_0_22px_rgba(200,241,53,0.22)] bg-[#c8f135]/[0.05] p-1 -m-1'
              : onboardingStep === 1
                ? 'opacity-45 blur-[1px] hover:opacity-90 hover:blur-0'
                : ''
          }`}
        >
          <div className={`relative group h-24 md:h-auto md:aspect-square bg-neutral-950 rounded-xl overflow-hidden cursor-pointer hover:border-[#c8f135]/50 transition-colors flex items-center justify-center touch-manipulation ${productImg ? 'border border-[#c8f135]/40' : onboardingStep === 2 ? 'border border-[#c8f135]/70' : 'border border-dashed border-white/[0.15]'}`}>
            <input type="file" accept="image/*" onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleImageUpload(e, 'product')} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
            {productImg ? (
              <>
                <img src={resolveUrl(productImg.url)} alt="Product" className="w-full h-full object-contain" />
                <button
                  type="button"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    ev.preventDefault();
                    setProductImg(null);
                    setProductAnalysis(null);
                    setProductScanError(null);
                  }}
                  aria-label="Remove product image"
                  className="absolute top-1.5 right-1.5 z-20 size-5 rounded-full bg-black/85 text-neutral-200 hover:text-white hover:bg-red-500 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer touch-manipulation"
                >
                  <X className="size-3" />
                </button>
              </>
            ) : (
              <div className={`flex flex-col items-center gap-1 transition-colors ${onboardingStep === 2 ? 'text-[#c8f135]' : 'text-neutral-400 group-hover:text-[#c8f135]'}`}>
                <Package className="size-5 md:size-4" />
                <span className="text-[11px] font-medium md:hidden">Product</span>
                {onboardingStep === 2 && (
                  <span className="text-[9px] font-semibold text-[#c8f135]/90 px-1 text-center leading-tight">
                    Upload Product
                  </span>
                )}
              </div>
            )}
          </div>
          <p className={`hidden md:block text-[10px] text-center font-medium ${onboardingStep === 2 ? 'text-[#c8f135] font-semibold' : 'text-neutral-300'}`}>2. Product</p>
        </div>

        {/* Stage */}
        <div
          className={`space-y-1 transition-all duration-500 ease-out ${
            onboardingStep === 1 || onboardingStep === 2
              ? 'opacity-45 blur-[1px] hover:opacity-90 hover:blur-0'
              : ''
          }`}
        >
          <div className={`relative group h-24 md:h-auto md:aspect-square bg-neutral-950 rounded-xl overflow-hidden cursor-pointer hover:border-[#c8f135]/50 transition-colors flex items-center justify-center touch-manipulation ${locationImg ? 'border border-[#c8f135]/40' : 'border border-dashed border-white/[0.15]'}`}>
            <input type="file" accept="image/*" onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleImageUpload(e, 'location')} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
            {locationImg ? (
              <>
                <img src={resolveUrl(locationImg.url)} alt="Stage" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={(ev) => { ev.stopPropagation(); ev.preventDefault(); setLocationImg(null); }}
                  aria-label="Remove stage image"
                  className="absolute top-1.5 right-1.5 z-20 size-5 rounded-full bg-black/85 text-neutral-200 hover:text-white hover:bg-red-500 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer touch-manipulation"
                >
                  <X className="size-3" />
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1 text-neutral-400 group-hover:text-[#c8f135] transition-colors">
                <MapPin className="size-5 md:size-4" />
                <span className="text-[11px] font-medium md:hidden">Stage</span>
              </div>
            )}
          </div>
          <p className="hidden md:block text-[10px] text-center font-medium text-neutral-300">3. Stage</p>
        </div>
      </div>

      {/* Mobile full-width Scan Product status / error + retry CTA directly under 3-slot grid */}
      {isMobile && productImg && (
        <div className="mt-2 space-y-1.5">
          {productScanError && !isAnalyzing && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-200">
              <AlertCircle className="size-3.5 text-rose-400 shrink-0 mt-0.5" />
              <span className="flex-1 leading-snug">{productScanError}</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => void analyzeProduct()}
            disabled={isAnalyzing}
            className={`w-full min-h-8 flex items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-semibold disabled:opacity-50 cursor-pointer touch-manipulation active:scale-[0.99] transition-all ${
              productScanError && !isAnalyzing
                ? 'border-rose-400/45 bg-rose-500/15 hover:bg-rose-500/25 text-rose-100'
                : 'border-[#c8f135]/30 bg-[#c8f135]/10 hover:bg-[#c8f135]/20 text-[#d9ff72]'
            }`}
          >
            {isAnalyzing ? (
              <Loader2 className="size-3 animate-spin" />
            ) : productScanError ? (
              <RotateCcw className="size-3" />
            ) : (
              <Search className="size-3" />
            )}
            <span>
              {isAnalyzing
                ? 'Auto-Scanning Product...'
                : productScanError
                ? 'Retry Product Scan'
                : productAnalysis
                ? 'Re-Scan Product'
                : 'Scan Product Details'}
            </span>
          </button>
        </div>
      )}
      </section>

      {/* Softly dim lower optional sections while guided onboarding focuses on Reference Assets */}
      <div
        className={`space-y-1.5 md:space-y-3 transition-all duration-500 ease-out ${
          onboardingStep === 1 || onboardingStep === 2
            ? 'opacity-40 blur-[1.5px] hover:opacity-90 hover:blur-0'
            : ''
        }`}
      >
      {/* Product Scan section (on mobile, shows notes once scanned; button lives under Product slot) */}
      <section className={`space-y-2.5 rounded-2xl border border-white/[0.07] bg-neutral-900/70 p-3 ${isMobile && !productAnalysis ? 'hidden' : ''}`}>
        <h2 className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
          <Search className="size-3.5 text-[#c8f135]" /> Product Scan
        </h2>
        {!isMobile && (
          <button
            type="button"
            onClick={() => void analyzeProduct()}
            disabled={isAnalyzing || !productImg}
            className={`w-full py-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer ${
              isAnalyzing
                ? 'bg-neutral-800 text-neutral-300 cursor-not-allowed'
                : !productImg
                ? 'bg-neutral-800/50 text-neutral-600 cursor-not-allowed border border-white/[0.05]'
                : productScanError
                ? 'bg-rose-500/15 border border-rose-400/40 text-rose-200 hover:bg-rose-500/25'
                : 'bg-[#c8f135]/15 border border-[#c8f135]/30 text-[#c8f135] hover:bg-[#c8f135] hover:text-black'
            }`}
          >
            {isAnalyzing ? (
              <><Loader2 className="size-3.5 animate-spin text-[#c8f135]" /> Scanning Product...</>
            ) : productScanError ? (
              <><RotateCcw className="size-3.5" /> Retry Product Scan</>
            ) : (
              <><Search className="size-3.5" /> {productAnalysis ? 'Re-Scan Product' : 'Scan Product'}</>
            )}
          </button>
        )}

        {!isMobile && productScanError && !isAnalyzing && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-200">
            <AlertCircle className="size-3.5 text-rose-400 shrink-0 mt-0.5" />
            <span className="leading-snug">{productScanError}</span>
          </div>
        )}

        {productAnalysis && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border border-[#c8f135]/20 bg-[#c8f135]/[0.04] px-2.5 py-2">
            <p className="text-xs font-medium text-[#eaff9d]">{productAnalysis.productName || 'Product scan ready'}</p>
            <details className="mt-1">
              <summary className="cursor-pointer text-[11px] font-medium text-neutral-400 hover:text-white">Show scan notes</summary>
              <div className="mt-2 space-y-2">
                {productAnalysis.description && <p className="text-[11px] text-neutral-300 leading-relaxed line-clamp-3">{productAnalysis.description}</p>}
                {productAnalysis.keyBenefits?.length ? (
                  <div className="flex flex-wrap gap-1">
                    {productAnalysis.keyBenefits.slice(0, 3).map((benefit, index) => (
                      <span key={index} className="rounded-md border border-white/[0.08] bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-neutral-200">{benefit}</span>
                    ))}
                  </div>
                ) : null}
                {productAnalysis.targetAudience && <p className="text-[10px] text-neutral-400">For: {productAnalysis.targetAudience}</p>}
              </div>
            </details>
          </motion.div>
        )}

        {!isMobile && !productImg && (
          <p className="text-[11px] text-neutral-500 text-center">Upload a product image first</p>
        )}
      </section>

      {/* 1. Image Generator (top optional foldable card on mobile) */}
      {isMobile && <SidebarBottomBar />}

      {/* 2. Combined Reference Tools Dropdown (Motion Reference, Voice Sample, Viral Video Clone) */}
      <motion.div layout className="overflow-hidden rounded-2xl border border-white/[0.07] bg-neutral-900/70">
        <button
          type="button"
          aria-expanded={toolsOpen}
          onClick={() => setToolsOpen(prev => !prev)}
          className="flex w-full items-center gap-2.5 md:gap-3 px-2.5 py-2 md:p-3 text-left transition-colors hover:bg-white/[0.03] cursor-pointer touch-manipulation"
        >
          <span className="flex size-8 md:size-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-neutral-950 text-[#c8f135]">
            <Film className="size-3.5 md:size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-white">Reference Tools</span>
            <span className="mt-0.5 block text-[11px] text-neutral-400 truncate">
              Motion, voice sample{leftPanelMode === 'video' ? ' & video clone' : ''}
            </span>
          </span>
          <span className={`text-[10px] font-medium shrink-0 ${activeToolCount > 0 ? 'text-[#c8f135]' : 'text-neutral-400'}`}>
            {activeToolCount > 0 ? `${activeToolCount} Ready` : 'Optional'}
          </span>
          <motion.span animate={{ rotate: toolsOpen ? 180 : 0 }} className="text-neutral-400">
            <ChevronDown className="size-4" />
          </motion.span>
        </button>

        <AnimatePresence initial={false}>
          {toolsOpen && (
            <motion.div
              key="reference-tools-body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
              <div className="space-y-3 px-3 pb-3 pt-1 border-t border-white/[0.06]">
                {/* Tool Selector Pills */}
                <div className={`grid gap-1 p-1 rounded-xl bg-neutral-950 border border-white/[0.07] ${leftPanelMode === 'video' ? 'grid-cols-3' : 'grid-cols-2'}`}>
                  <button
                    type="button"
                    onClick={() => setActiveToolTab('motion')}
                    className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      effectiveToolTab === 'motion'
                        ? 'bg-neutral-800 text-white border border-white/[0.08]'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    <Film className="size-3 text-cyan-300 shrink-0" />
                    <span className="truncate">Motion</span>
                    {refVideoFile && <span className="size-1.5 rounded-full bg-[#c8f135] shrink-0" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveToolTab('voice')}
                    className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      effectiveToolTab === 'voice'
                        ? 'bg-neutral-800 text-white border border-white/[0.08]'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    <Volume2 className="size-3 text-violet-300 shrink-0" />
                    <span className="truncate">Voice</span>
                    {voiceSampleName && <span className="size-1.5 rounded-full bg-[#c8f135] shrink-0" />}
                  </button>
                  {leftPanelMode === 'video' && (
                    <button
                      type="button"
                      onClick={() => setActiveToolTab('blueprint')}
                      className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                        effectiveToolTab === 'blueprint'
                          ? 'bg-neutral-800 text-white border border-white/[0.08]'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      <Video className="size-3 text-[#c8f135] shrink-0" />
                      <span className="truncate">Clone</span>
                      {sourceVideo && <span className="size-1.5 rounded-full bg-[#c8f135] shrink-0" />}
                    </button>
                  )}
                </div>

                {/* Motion Reference */}
                {effectiveToolTab === 'motion' && (
                  <section className="space-y-2.5">
                    <p className="text-[11px] text-neutral-400 leading-relaxed">
                      Use a 3-15s motion sample to guide movement and camera style with your creator, product, and stage references.
                    </p>
                    <label className={`relative flex flex-col items-center justify-center gap-1.5 px-3 py-4 rounded-xl border cursor-pointer transition-colors ${
                      refVideoFile ? 'border-[#c8f135]/40 bg-[#c8f135]/5' : 'border-dashed border-white/[0.1] bg-neutral-950 hover:border-[#c8f135]/40'
                    }`}>
                      <input
                        type="file"
                        accept="video/mp4,video/mov,video/webm,video/quicktime"
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        onChange={e => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const inputTarget = e.target;

                          if (f.size > 20 * 1024 * 1024) {
                            showToast("Motion reference videos must be 20 MB or smaller.", "error");
                            inputTarget.value = '';
                            return;
                          }

                          const video = document.createElement('video');
                          video.preload = 'metadata';
                          video.onloadedmetadata = () => {
                            window.URL.revokeObjectURL(video.src);
                            const actualDuration = video.duration;
                            if (!Number.isFinite(actualDuration)) {
                              showToast("Could not read the motion reference video duration.", "error");
                              inputTarget.value = '';
                              return;
                            }
                            if (actualDuration > 15) {
                              showToast("Motion matching supports one reference clip up to 15 seconds. Please choose a shorter clip.", "error");
                              inputTarget.value = '';
                              return;
                            }
                            if (actualDuration < 3) {
                              showToast("Motion reference video must be at least 3 seconds long.", "error");
                              inputTarget.value = '';
                              return;
                            }
                            const dur = Math.round(actualDuration);
                            setRefVideoFile(f);
                            setRefVideoUrl(URL.createObjectURL(f));
                            setRefVideoDuration(dur);
                          };
                          video.src = URL.createObjectURL(f);
                        }}
                      />
                      {refVideoUrl ? (
                        <>
                          <video
                            src={refVideoUrl}
                            className="w-full rounded-lg max-h-[120px] object-cover pointer-events-none"
                            muted
                            playsInline
                          />
                          <span className="text-[10px] font-medium text-[#c8f135] truncate max-w-full px-2">{refVideoFile?.name}</span>
                          <button
                            type="button"
                            onClick={ev => { ev.stopPropagation(); ev.preventDefault(); setRefVideoFile(null); setRefVideoUrl(null); }}
                            aria-label="Remove motion video"
                            className="absolute top-1.5 right-1.5 z-20 size-5 rounded-full bg-black/80 text-neutral-200 hover:text-white hover:bg-red-500 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <X className="size-3" />
                          </button>
                        </>
                      ) : (
                        <>
                          <Film className="size-4 text-neutral-400" />
                          <span className="text-xs font-medium text-neutral-300">Drop .mp4 / .mov / .webm</span>
                          <span className="text-[10px] text-neutral-500">3-15s clip, 20 MB max</span>
                        </>
                      )}
                    </label>
                    {refVideoFile && (
                      <div className="space-y-1.5">
                        <p className="text-[10px] text-[#c8f135]/80 text-center">Motion blueprint ready (15s clip limit)</p>
                        <button
                          type="button"
                          onClick={analyzeMotionReferenceVideo}
                          disabled={isAnalyzingMotionRefVideo}
                          className={`w-full py-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                            isAnalyzingMotionRefVideo
                              ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                              : 'bg-neutral-800 border border-white/[0.08] text-white hover:bg-neutral-700'
                          }`}
                        >
                          {isAnalyzingMotionRefVideo ? (
                            <>
                              <Loader2 className="size-3.5 animate-spin" />
                              <span>{analysisMotionRefProgress || 'Extracting'}</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="size-3.5" />
                              <span>Extract Script &amp; Visuals</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </section>
                )}

                {/* Voice Sample */}
                {effectiveToolTab === 'voice' && (
                  <section className="space-y-2.5">
                    <p className="text-[11px] text-neutral-400 leading-relaxed">
                      Guide voice, script and natural delivery across every scene in your video.
                    </p>

                    <label className={`relative flex items-center gap-2.5 px-3 py-2.5 rounded-xl border cursor-pointer transition-colors ${
                      voiceSampleName ? 'border-[#c8f135]/40 bg-[#c8f135]/5' : 'border-dashed border-white/[0.1] bg-neutral-950 hover:border-[#c8f135]/40'
                    }`}>
                      <input type="file" accept="audio/*,video/*" onChange={handleVoiceSampleUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                      {voiceSampleName ? (
                        <>
                          <Volume2 className="size-3.5 text-[#c8f135] shrink-0" />
                          <span className="text-[11px] font-mono text-[#c8f135] truncate flex-1">{voiceSampleName}</span>
                          <button
                            type="button"
                            onClick={e => {
                              e.preventDefault();
                              e.stopPropagation();
                              setVoiceSampleFile(null);
                              setVoiceSampleName(null);
                              setVoiceStyle('');
                              setVoiceTranscript('');
                            }}
                            aria-label="Remove voice sample"
                            className="shrink-0 z-10 hover:text-red-400 text-neutral-400 transition-colors cursor-pointer"
                          >
                            <X className="size-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <Upload className="size-3.5 text-neutral-400 shrink-0" />
                          <span className="text-xs text-neutral-400">Upload MP3 / WAV / MP4</span>
                        </>
                      )}
                    </label>

                    {voiceSampleFile && !voiceTranscript && (
                      <button
                        type="button"
                        onClick={analyzeVoiceSample}
                        disabled={isAnalyzingVoice}
                        className={`w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                          isAnalyzingVoice
                            ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                            : 'bg-white text-neutral-950 hover:bg-neutral-200'
                        }`}
                      >
                        {isAnalyzingVoice
                          ? <><Loader2 className="size-3.5 animate-spin" /> Transcribing &amp; Analysing</>
                          : <><Wand2 className="size-3.5" /> Extract Transcript &amp; Voice Style</>}
                      </button>
                    )}

                    {(voiceTranscript || voiceStyle) && (
                      <div className="space-y-2">
                        {voiceTranscript && (
                          <div className="px-2.5 py-2 bg-neutral-950 border border-[#c8f135]/20 rounded-xl space-y-2">
                            <div className="flex items-center justify-between">
                              <p className="text-[11px] font-medium text-[#c8f135] flex items-center gap-1">
                                <FileText className="size-3" /> Transcript
                              </p>
                              <button type="button" onClick={() => setScript(voiceTranscript)} className="text-[11px] font-medium text-[#c8f135] hover:underline cursor-pointer">
                                Use Transcript
                              </button>
                            </div>
                            <p className="text-[11px] text-neutral-300 leading-relaxed line-clamp-5">{voiceTranscript}</p>
                            <button
                              type="button"
                              onClick={() => {
                                setScript(voiceTranscript);
                                generateGeneralVideoPrompt(voiceTranscript);
                              }}
                              disabled={isGeneratingGeneralPrompt}
                              className={`w-full py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                isGeneratingGeneralPrompt
                                  ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                                  : 'bg-white text-neutral-950 hover:bg-neutral-200'
                              }`}
                            >
                              {isGeneratingGeneralPrompt ? <Loader2 className="size-3.5 animate-spin" /> : <Volume2 className="size-3.5" />}
                              {isGeneratingGeneralPrompt ? 'Generating Prompt' : 'Use Transcript & Build Prompt'}
                            </button>
                          </div>
                        )}
                        {voiceStyle && (
                          <div className="px-2.5 py-2 bg-neutral-950 border border-white/[0.08] rounded-lg">
                            <p className="text-[10px] font-medium text-neutral-400 mb-1">Voice Style</p>
                            <p className="text-[11px] text-neutral-300 leading-relaxed line-clamp-3">{voiceStyle}</p>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={analyzeVoiceSample}
                          disabled={isAnalyzingVoice}
                          className="w-full py-1.5 rounded-lg border border-white/[0.08] text-[11px] font-medium text-neutral-400 hover:text-white hover:border-white/20 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                        >
                          Re-analyse
                        </button>
                      </div>
                    )}
                  </section>
                )}

                {/* Viral Video Clone */}
                {leftPanelMode === 'video' && effectiveToolTab === 'blueprint' && (
                  <section className="space-y-2.5">
                    <div className="flex flex-wrap gap-1">
                      <span className="text-[10px] font-medium text-neutral-300 bg-white/[0.05] border border-white/[0.07] px-2 py-0.5 rounded-md">
                        Script Transcribing
                      </span>
                      <span className="text-[10px] font-medium text-neutral-300 bg-white/[0.05] border border-white/[0.07] px-2 py-0.5 rounded-md">
                        Action Extraction
                      </span>
                      <span className="text-[10px] font-medium text-[#c8f135] bg-[#c8f135]/10 border border-[#c8f135]/20 px-2 py-0.5 rounded-md">
                        Remix Blueprint
                      </span>
                    </div>

                    <p className="text-[11px] text-neutral-400 leading-relaxed">
                      Turn a clip into a script and visual blueprint (up to 30s of dialogue, actions, camera work, and pacing).
                    </p>

                    <div className="relative group h-24 bg-neutral-950 border border-dashed border-white/[0.1] hover:border-[#c8f135]/40 rounded-xl overflow-hidden cursor-pointer transition-colors flex flex-col items-center justify-center p-2">
                      <input
                        type="file"
                        accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
                        onChange={handleVideoUpload}
                        className="absolute inset-0 opacity-0 cursor-pointer z-10"
                      />
                      {sourceVideo ? (
                        <>
                          <video src={resolveUrl(sourceVideo.url)} className="w-full h-full object-cover opacity-70 rounded-lg" />
                          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                            <Play className="size-5 text-[#c8f135]" />
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center gap-1 text-neutral-400 group-hover:text-white transition-colors">
                          <Video className="size-5 text-neutral-500 group-hover:text-[#c8f135]" />
                          <span className="text-xs font-medium text-neutral-300">
                            Upload Video Blueprint
                          </span>
                          <span className="text-[10px] text-neutral-500">MP4 / MOV / WEBM, 30s, 20 MB max</span>
                        </div>
                      )}
                    </div>

                    {sourceVideo && (
                      <button
                        type="button"
                        onClick={analyzeVideo}
                        disabled={isAnalyzingVideo}
                        className={`w-full py-2.5 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                          isAnalyzingVideo
                            ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                            : 'bg-white text-neutral-950 hover:bg-neutral-200'
                        }`}
                      >
                        {isAnalyzingVideo ? (
                          <><Loader2 className="size-3.5 animate-spin" /><span>{analysisProgress || 'Analyzing Video'}</span></>
                        ) : (
                          <><Sparkles className="size-3.5" /><span>Analyze Script &amp; Visual Style</span></>
                        )}
                      </button>
                    )}
                  </section>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* 3. Viral DNA Strategy — Optional & foldable (collapsed by default) */}
      <motion.div layout className="overflow-hidden rounded-2xl border border-white/[0.07] bg-neutral-900/70">
        <button
          type="button"
          aria-expanded={viralDnaOpen}
          onClick={() => setViralDnaOpen(prev => !prev)}
          className="flex w-full items-center gap-2.5 md:gap-3 px-2.5 py-2 md:p-3 text-left transition-colors hover:bg-white/[0.03] cursor-pointer touch-manipulation"
        >
          <span className="flex size-8 md:size-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-neutral-950 text-[#c8f135]">
            <BrainCircuit className="size-3.5 md:size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-white">Viral DNA Strategy</span>
            <span className="mt-0.5 block text-[11px] text-neutral-400 truncate">
              Upload script skills to match hook &amp; pacing
            </span>
          </span>
          <span className={`text-[10px] font-medium shrink-0 ${trainedStrategy || knowledgeBase.length > 0 ? 'text-[#c8f135]' : 'text-neutral-400'}`}>
            {isTraining ? 'Learning...' : trainedStrategy ? 'Active' : knowledgeBase.length > 0 ? `${knowledgeBase.length} File${knowledgeBase.length > 1 ? 's' : ''}` : 'Optional'}
          </span>
          <motion.span animate={{ rotate: viralDnaOpen ? 180 : 0 }} className="text-neutral-400">
            <ChevronDown className="size-4" />
          </motion.span>
        </button>

        <AnimatePresence initial={false}>
          {viralDnaOpen && (
            <motion.div
              key="viral-dna-body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
              <div className="space-y-2.5 px-3 pb-3 pt-2 border-t border-white/[0.06]">
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => void trainAgent()}
                    disabled={isTraining || knowledgeBase.length === 0}
                    className="text-[10px] font-medium px-2 py-1 rounded-lg bg-[#c8f135]/10 border border-[#c8f135]/20 text-[#c8f135] hover:bg-[#c8f135] hover:text-black transition-colors disabled:opacity-30 cursor-pointer flex items-center gap-1"
                  >
                    {isTraining && <Loader2 className="size-2.5 animate-spin" />}
                    <span>{isTraining ? 'Learning...' : trainedStrategy ? 'Rebuild' : 'Build Strategy'}</span>
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={testApiConnection}
                      disabled={isTestingApi}
                      className="text-[10px] font-medium px-2 py-1 rounded-lg bg-white/[0.05] border border-white/[0.1] text-neutral-300 hover:text-white transition-colors disabled:opacity-30 cursor-pointer"
                    >
                      {isTestingApi ? 'Testing' : 'Test AI'}
                    </button>
                  )}
                </div>

                <div className="relative group w-full py-4 bg-neutral-950 border border-dashed border-white/[0.12] rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-[#c8f135]/45 transition-colors">
                  <input
                    type="file"
                    multiple
                    accept=".txt,.md,.pdf"
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleKBUpload(e)}
                    className="absolute inset-0 opacity-0 cursor-pointer z-10"
                  />
                  {isUploadingKB || isTraining ? (
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#c8f135]">
                      <Loader2 className="size-3.5 animate-spin" />
                      <span>{isUploadingKB ? 'Reading Script File...' : 'Learning Viral DNA...'}</span>
                    </div>
                  ) : (
                    <>
                      <Plus className="size-4 text-neutral-400 group-hover:text-[#c8f135] transition-colors" />
                      <span className="text-[11px] font-medium text-neutral-300 group-hover:text-white mt-1 transition-colors">
                        Upload Script Skills (TXT, MD, PDF)
                      </span>
                    </>
                  )}
                </div>

                <p className="text-[11px] text-neutral-400 leading-relaxed">
                  Upload script examples or skill docs. AI automatically learns your hook, pacing, tone, and CTA patterns and applies them to every script you generate.
                </p>

                {knowledgeBase.length > 0 && (
                  <div className="space-y-1.5 max-h-[110px] overflow-y-auto custom-scrollbar">
                    {knowledgeBase.map((kb: KnowledgeBaseEntry) => (
                      <div key={kb.id} className="flex items-center justify-between px-2 py-1.5 bg-white/[0.05] rounded-lg">
                        <span className="text-[11px] text-neutral-300 truncate font-medium">{kb.name}</span>
                        <button
                          type="button"
                          onClick={() => setKnowledgeBase((prev: KnowledgeBaseEntry[]) => prev.filter((item: KnowledgeBaseEntry) => item.id !== kb.id))}
                          aria-label={`Remove ${kb.name}`}
                          className="text-neutral-500 hover:text-red-400 transition-colors ml-1 shrink-0 cursor-pointer"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {trainedStrategy && (
                  <div className="rounded-xl border border-[#c8f135]/25 bg-[#c8f135]/[0.05] px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-semibold text-[#d9ff72] flex items-center gap-1">
                        <Sparkles className="size-3" /> Viral DNA Active
                      </span>
                      <button
                        type="button"
                        onClick={() => setTrainedStrategy?.('')}
                        className="text-[10px] text-neutral-400 hover:text-rose-300 cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                    <details className="mt-1">
                      <summary className="cursor-pointer text-[10.5px] text-neutral-400 hover:text-white">
                        View learned script strategy
                      </summary>
                      <p className="mt-1.5 text-[10.5px] text-neutral-300 whitespace-pre-wrap leading-relaxed max-h-[140px] overflow-y-auto custom-scrollbar">
                        {trainedStrategy}
                      </p>
                    </details>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      </div>
    </div>
  );
}

