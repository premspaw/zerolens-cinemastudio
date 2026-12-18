import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X, Search, Loader2, Film, Sparkles, Volume2,
  Upload, Wand2, FileText, Video, Play, Plus, ChevronDown, AlertCircle, RotateCcw
} from 'lucide-react';
import { useUGC, KnowledgeBaseEntry } from '../../context/UGCContext';
import { resolveUrl } from '../../../../config/apiConfig';
import { UGCArt } from '../UGCCreatorStage';
import {
  Ugc3DPersonIcon,
  Ugc3DProductIcon,
  Ugc3DStageIcon,
  Ugc3DRefsStackIcon,
  Ugc3DScanIcon,
  Ugc3DToolsIcon,
  Ugc3DDnaIcon,
} from '../UGC3DIcons';
import { SidebarBottomBar } from './SidebarBottomBar';

export function DefaultUgcSidebar() {
  const ugc = useUGC();
  const {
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
    handleKBUpload,
    attachedRefImages,
    setAttachedRefImages,
    videoGenMode,
    setVideoGenMode,
    videoResolution,
    setVideoResolution,
    setIsChatCollapsed,
  } = ugc;
  const { trainedStrategy, setTrainedStrategy } = ugc as any;

  const [motionOpen, setMotionOpen] = React.useState(false);
  const [voiceOpen, setVoiceOpen] = React.useState(false);
  const [cloneOpen, setCloneOpen] = React.useState(false);
  const [extraRefsOpen, setExtraRefsOpen] = React.useState(false);

  const baseSlotCount = [characterImg, productImg, locationImg].filter(Boolean).length;
  const extraRefCount = (attachedRefImages || []).length;
  const uploadedRefCount = baseSlotCount + extraRefCount;
  const isMultiRefEngine = videoGenMode === 'muse-video-2' || videoGenMode === 'magi-2';
  const activeMaxRefs = videoGenMode === 'muse-video-2' ? 20 : videoGenMode === 'magi-2' ? 10 : 4;
  const remainingTenSlots = Math.max(0, activeMaxRefs - uploadedRefCount);

  const handleExtraRefFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.currentTarget.value = '';
    if (!files.length) return;
    const allowedCount = Math.max(0, 20 - uploadedRefCount);
    if (allowedCount <= 0) {
      showToast?.('Maximum 20 reference images reached.', 'info');
      return;
    }
    const chosen = files.slice(0, allowedCount);
    const urls = chosen.map((file) => URL.createObjectURL(file));
    const nextTotal = uploadedRefCount + urls.length;
    setAttachedRefImages((prev) => [...prev, ...urls].slice(0, Math.max(1, 20 - baseSlotCount)));
    setExtraRefsOpen(true);
    if (nextTotal > 4 && !isMultiRefEngine) {
      setVideoGenMode('muse-video-2');
      showToast?.(`Switched to Meta Muse 2 to support ${nextTotal} reference images!`, 'info');
    } else if (nextTotal > 10 && videoGenMode === 'magi-2') {
      setVideoGenMode('muse-video-2');
      showToast?.(`Switched to Meta Muse 2 (supports up to 20 reference images)!`, 'info');
    }
  };
  const isGalleryBusy = Boolean(isGeneratingImage || isGeneratingVideo || isGeneratingMontageImg || thIsGeneratingImg);

  return (
    <div className="space-y-1.5 md:space-y-3 font-sans">
      <section className="rounded-2xl border border-white/[0.09] bg-gradient-to-b from-[#151822]/95 to-[#0B0D14]/95 p-2.5 md:p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_10px_28px_rgba(0,0,0,0.42)] transition-all duration-300">
      <div className="flex items-center justify-between w-full mb-2.5 gap-2">
        <h2 className="text-xs font-semibold tracking-tight text-white flex items-center gap-2">
          <Ugc3DRefsStackIcon className="size-6" active={uploadedRefCount > 0} />
          <span>Reference Assets</span>
        </h2>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[10px] font-semibold tabular-nums text-[#D5FF40] bg-[#D5FF40]/10 px-2 py-0.5 rounded-lg border border-[#D5FF40]/25 font-mono">
            {uploadedRefCount}/{activeMaxRefs}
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

      {/* Three sculpted 3D studio slots: Person, Product, Stage */}
      <div className="grid grid-cols-3 items-start gap-2">
        {/* Person */}
        <div className="space-y-1.5 rounded-xl">
          <div className={`relative group h-16 md:h-[72px] rounded-xl overflow-hidden cursor-pointer transition-all duration-200 flex items-center justify-center touch-manipulation bg-gradient-to-b from-[#131722] to-[#080A10] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ${characterImg ? 'border border-[#D5FF40]/45' : 'border border-white/[0.09] hover:border-[#D5FF40]/45'}`}>
            <input type="file" accept="image/*" onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleImageUpload(e, 'character')} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
            {characterImg ? (
              <>
                <img src={resolveUrl(characterImg.url)} alt="Person" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={(ev) => { ev.stopPropagation(); ev.preventDefault(); setCharacterImg(null); }}
                  aria-label="Remove person image"
                  className="absolute top-1 right-1 z-20 size-5 rounded-full bg-black/85 text-neutral-200 hover:text-white hover:bg-red-500 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer touch-manipulation"
                >
                  <X className="size-3" />
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center gap-0.5 px-1 text-[#D5FF40]">
                <UGCArt kind="person" className="w-11 h-8 md:w-12 md:h-9 transition-transform duration-200 group-hover:scale-105" />
                <span className="text-[10px] font-bold text-neutral-200 md:hidden">Person</span>
              </div>
            )}
          </div>
          <p className="hidden md:block text-[10.5px] text-center font-medium text-neutral-300">Person</p>
        </div>

        {/* Product */}
        <div className="space-y-1.5 rounded-xl">
          <div className={`relative group h-16 md:h-[72px] rounded-xl overflow-hidden cursor-pointer transition-all duration-200 flex items-center justify-center touch-manipulation bg-gradient-to-b from-[#131722] to-[#080A10] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ${productImg ? 'border border-[#D5FF40]/45' : 'border border-white/[0.09] hover:border-[#D5FF40]/45'}`}>
            <input type="file" accept="image/*" onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleImageUpload(e, 'product')} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
            {productImg ? (
              <>
                <img src={resolveUrl(productImg.url)} alt="Product" className="w-full h-full object-contain p-1" />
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
                  className="absolute top-1 right-1 z-20 size-5 rounded-full bg-black/85 text-neutral-200 hover:text-white hover:bg-red-500 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer touch-manipulation"
                >
                  <X className="size-3" />
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center gap-0.5 px-1 text-[#5CE1E6]">
                <UGCArt kind="product" className="w-11 h-8 md:w-12 md:h-9 transition-transform duration-200 group-hover:scale-105" />
                <span className="text-[10px] font-bold text-neutral-200 md:hidden">Product</span>
              </div>
            )}
          </div>
          <p className="hidden md:block text-[10.5px] text-center font-medium text-neutral-300">Product</p>
        </div>

        {/* Location */}
        <div className="space-y-1.5">
          <div className={`relative group h-16 md:h-[72px] rounded-xl overflow-hidden cursor-pointer transition-all duration-200 flex items-center justify-center touch-manipulation bg-gradient-to-b from-[#131722] to-[#080A10] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ${locationImg ? 'border border-[#D5FF40]/45' : 'border border-white/[0.09] hover:border-[#D5FF40]/45'}`}>
            <input type="file" accept="image/*" onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleImageUpload(e, 'location')} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
            {locationImg ? (
              <>
                <img src={resolveUrl(locationImg.url)} alt="Location" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={(ev) => { ev.stopPropagation(); ev.preventDefault(); setLocationImg(null); }}
                  aria-label="Remove location image"
                  className="absolute top-1 right-1 z-20 size-5 rounded-full bg-black/85 text-neutral-200 hover:text-white hover:bg-red-500 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer touch-manipulation"
                >
                  <X className="size-3" />
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center gap-0.5 px-1 text-[#FFD074]">
                <UGCArt kind="stage" className="w-11 h-8 md:w-12 md:h-9 transition-transform duration-200 group-hover:scale-105" />
                <span className="text-[10px] font-bold text-neutral-200 md:hidden">Location</span>
              </div>
            )}
          </div>
          <p className="hidden md:block text-[10.5px] text-center font-medium text-neutral-300">Location</p>
        </div>
      </div>

      {/* Clean Additional Reference Photos Strip (Slots 4–10, zero clutter text) */}
      <div className="mt-2.5 pt-2.5 border-t border-white/[0.06]">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setExtraRefsOpen((prev) => !prev)}
            className="flex items-center gap-2 text-left text-[11px] font-semibold text-neutral-200 hover:text-white transition-colors cursor-pointer"
          >
            <Ugc3DRefsStackIcon className="size-5" active={extraRefCount > 0} />
            <span>More Photos</span>
            {extraRefCount > 0 && (
              <span className="rounded-md bg-[#D5FF40]/12 border border-[#D5FF40]/25 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#D5FF40] tabular-nums">
                +{extraRefCount}
              </span>
            )}
          </button>

          {remainingTenSlots > 0 && (
            <label className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.04] hover:border-[#D5FF40]/45 hover:bg-[#D5FF40]/12 px-2.5 py-1 text-[10.5px] font-semibold text-neutral-200 hover:text-[#D5FF40] cursor-pointer transition-colors">
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleExtraRefFiles}
                className="hidden"
              />
              <Plus className="size-3 text-[#D5FF40]" />
              <span>Add</span>
            </label>
          )}
        </div>

        {(extraRefsOpen || extraRefCount > 0) && extraRefCount > 0 && (
          <div className="mt-2 space-y-1.5">
            {uploadedRefCount > 4 && !isMultiRefEngine && (
              <button
                type="button"
                onClick={() => {
                  setVideoGenMode('muse-video-2');
                }}
                className="w-full flex items-center justify-between rounded-lg border border-[#D5FF40]/30 bg-[#D5FF40]/10 px-2.5 py-1 text-[10px] font-semibold text-[#D5FF40] hover:bg-[#D5FF40]/18 cursor-pointer transition-colors"
              >
                <span>4/{uploadedRefCount} Active</span>
                <span>Unlock {uploadedRefCount} on Meta Muse 2</span>
              </button>
            )}
            <div className="grid grid-cols-4 gap-1.5">
              {attachedRefImages.map((refUrl, idx) => {
                const slotNum = baseSlotCount + idx + 1;
                return (
                  <div key={`${refUrl.slice(0, 36)}_${idx}`} className="relative group aspect-square rounded-lg overflow-hidden border border-white/[0.12] bg-[#080A10]">
                    <img src={resolveUrl(refUrl)} alt={`Ref ${slotNum}`} className="w-full h-full object-cover" />
                    <span className="absolute bottom-0.5 left-0.5 rounded bg-black/80 px-1 py-0.2 font-mono text-[8.5px] font-bold text-[#D5FF40] tabular-nums">
                      #{slotNum}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachedRefImages((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove reference ${slotNum}`}
                      className="absolute top-0.5 right-0.5 size-4 rounded-full bg-black/85 hover:bg-red-500 text-white flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <X className="size-2.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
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

      <div className="space-y-1.5 md:space-y-3">
      {/* Product Scan section (on mobile, shows notes once scanned; button lives under Product slot) */}
      <section className={`space-y-2 rounded-2xl border border-white/[0.09] bg-gradient-to-b from-[#151822]/90 to-[#0B0D14]/90 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ${isMobile && !productAnalysis ? 'hidden' : ''}`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold tracking-tight text-white flex items-center gap-2">
            <Ugc3DScanIcon className="size-6" active={Boolean(productAnalysis)} />
            <span>Product Scan</span>
          </h2>
          {!isMobile && (
            <button
              type="button"
              onClick={() => void analyzeProduct()}
              disabled={isAnalyzing || !productImg}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                isAnalyzing
                  ? 'bg-neutral-800 text-neutral-300 cursor-not-allowed'
                  : !productImg
                  ? 'bg-white/[0.04] text-neutral-500 cursor-not-allowed border border-white/[0.06]'
                  : productScanError
                  ? 'bg-rose-500/15 border border-rose-400/40 text-rose-200 hover:bg-rose-500/25'
                  : 'bg-[#D5FF40]/14 border border-[#D5FF40]/35 text-[#D5FF40] hover:bg-[#D5FF40] hover:text-[#08090C]'
              }`}
            >
              {isAnalyzing ? (
                <><Loader2 className="size-3 animate-spin" /> Scanning</>
              ) : productScanError ? (
                <><RotateCcw className="size-3" /> Retry</>
              ) : (
                <><Search className="size-3" /> {productAnalysis ? 'Re-Scan' : 'Scan'}</>
              )}
            </button>
          )}
        </div>

        {!isMobile && productScanError && !isAnalyzing && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-200">
            <AlertCircle className="size-3.5 text-rose-400 shrink-0 mt-0.5" />
            <span className="leading-snug">{productScanError}</span>
          </div>
        )}

        {productAnalysis && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border border-[#D5FF40]/20 bg-[#D5FF40]/[0.04] px-2.5 py-2">
            <p className="text-xs font-medium text-[#eaff9d]">{productAnalysis.productName || 'Product Ready'}</p>
            <details className="mt-1">
              <summary className="cursor-pointer text-[11px] font-medium text-neutral-400 hover:text-white">Scan Notes</summary>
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
      </section>

      {/* 1. Image Generator (top optional foldable card on mobile) */}
      {isMobile && <SidebarBottomBar />}

      {/* 2. Motion Control — Separate Card */}
      <motion.div layout className="overflow-hidden rounded-2xl border border-white/[0.09] bg-gradient-to-b from-[#151822]/90 to-[#0B0D14]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <button
          type="button"
          aria-expanded={motionOpen}
          onClick={() => {
            const next = !motionOpen;
            setMotionOpen(next);
            if (next) {
              setVoiceOpen(false);
              setCloneOpen(false);
              if (isMobile) setIsChatCollapsed?.(true);
            }
          }}
          className="flex w-full items-center gap-2.5 px-2.5 py-2 md:px-3 md:py-2.5 text-left transition-colors hover:bg-white/[0.03] cursor-pointer touch-manipulation"
        >
          <img
            src="/assets/ugc/motion-control-icon.jpg?v=3"
            alt="Motion Control"
            className={`size-9 rounded-xl object-cover border shrink-0 transition-all ${refVideoFile ? 'border-[#D5FF40]/60 ring-1 ring-[#D5FF40]/30' : 'border-white/[0.12]'}`}
          />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-white">Motion Control</span>
            <span className="block text-[10px] text-neutral-400 truncate">
              {refVideoFile ? refVideoFile.name : '4–30s Reel motion or script remix'}
            </span>
          </span>
          {refVideoFile && (
            <span className="rounded-md bg-[#D5FF40]/12 border border-[#D5FF40]/25 px-1.5 py-0.5 text-[9.5px] font-semibold text-[#D5FF40] shrink-0">
              Active
            </span>
          )}
          <motion.span animate={{ rotate: motionOpen ? 180 : 0 }} className="text-neutral-400">
            <ChevronDown className="size-4" />
          </motion.span>
        </button>

        <AnimatePresence initial={false}>
          {motionOpen && (
            <motion.div
              key="motion-control-body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <section className="space-y-2.5 px-3 pb-3 pt-2 border-t border-white/[0.06]">
                <p className="text-[11px] text-neutral-400 leading-relaxed">
                  Upload a 4–30s Reel to copy its motion with your Person/Product, or keep the same script with a brand-new video concept.
                </p>
                <label className={`relative flex flex-col items-center justify-center gap-1.5 px-3 py-3.5 rounded-xl border cursor-pointer transition-colors ${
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

                      if (f.size > 50 * 1024 * 1024) {
                        showToast("Motion reference videos must be 50 MB or smaller.", "error");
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
                        if (actualDuration > 30) {
                          showToast("Meta Muse Pro supports motion reference clips up to 30 seconds. Please choose a shorter clip.", "error");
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
                        className="w-full rounded-lg max-h-[110px] object-cover pointer-events-none"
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
                      <span className="text-[10px] text-neutral-500">4–30s clip, 50 MB max</span>
                    </>
                  )}
                </label>
                {refVideoFile && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => analyzeMotionReferenceVideo('same-motion')}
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
                          <span>{analysisMotionRefProgress || 'Extracting...'}</span>
                        </>
                      ) : (
                        <>
                          <Film className="size-3.5 text-cyan-300" />
                          <span>Copy Motion &amp; Script</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => analyzeMotionReferenceVideo('new-concept')}
                      disabled={isAnalyzingMotionRefVideo}
                      className={`w-full py-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                        isAnalyzingMotionRefVideo
                          ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                          : 'bg-[#c8f135]/15 border border-[#c8f135]/40 text-[#efffb1] hover:bg-[#c8f135]/25'
                      }`}
                    >
                      <Sparkles className="size-3.5 text-[#c8f135]" />
                      <span>Same Script · New Concept</span>
                    </button>
                  </div>
                )}
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* 3. Voice Clone — Separate Card */}
      <motion.div layout className="overflow-hidden rounded-2xl border border-white/[0.09] bg-gradient-to-b from-[#151822]/90 to-[#0B0D14]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <button
          type="button"
          aria-expanded={voiceOpen}
          onClick={() => {
            const next = !voiceOpen;
            setVoiceOpen(next);
            if (next) {
              setMotionOpen(false);
              setCloneOpen(false);
              if (isMobile) setIsChatCollapsed?.(true);
            }
          }}
          className="flex w-full items-center gap-2.5 px-2.5 py-2 md:px-3 md:py-2.5 text-left transition-colors hover:bg-white/[0.03] cursor-pointer touch-manipulation"
        >
          <img
            src="/assets/ugc/voice-clone-icon.jpg?v=2"
            alt="Voice Clone"
            className={`size-9 rounded-xl object-cover border shrink-0 transition-all ${voiceSampleName ? 'border-[#D5FF40]/60 ring-1 ring-[#D5FF40]/30' : 'border-white/[0.12]'}`}
          />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-white">Voice Clone</span>
            <span className="block text-[10px] text-neutral-400 truncate">
              {voiceSampleName ? voiceSampleName : 'Upload 10–12s voice sample'}
            </span>
          </span>
          {voiceSampleName && (
            <span className="rounded-md bg-[#D5FF40]/12 border border-[#D5FF40]/25 px-1.5 py-0.5 text-[9.5px] font-semibold text-[#D5FF40] shrink-0">
              Active
            </span>
          )}
          <motion.span animate={{ rotate: voiceOpen ? 180 : 0 }} className="text-neutral-400">
            <ChevronDown className="size-4" />
          </motion.span>
        </button>

        <AnimatePresence initial={false}>
          {voiceOpen && (
            <motion.div
              key="voice-clone-body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <section className="space-y-2.5 px-3 pb-3 pt-2 border-t border-white/[0.06]">
                <p className="text-[11px] text-neutral-400 leading-relaxed">
                  Upload your own voice (10–12s WAV/MP3) so Muse Pro speaks your script in that cloned voice.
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
                    className={`w-full py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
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
                          data-zl-action="generate"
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
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* 4. Video Clone — Separate Card */}
      <motion.div layout className="overflow-hidden rounded-2xl border border-white/[0.09] bg-gradient-to-b from-[#151822]/90 to-[#0B0D14]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <button
            type="button"
            aria-expanded={cloneOpen}
            onClick={() => {
              const next = !cloneOpen;
              setCloneOpen(next);
              if (next) {
                setMotionOpen(false);
                setVoiceOpen(false);
                if (isMobile) setIsChatCollapsed?.(true);
              }
            }}
            className="flex w-full items-center gap-2.5 px-2.5 py-2 md:px-3 md:py-2.5 text-left transition-colors hover:bg-white/[0.03] cursor-pointer touch-manipulation"
          >
            <img
              src="/assets/ugc/video-clone-icon.jpg?v=2"
              alt="Video Clone"
              className={`size-9 rounded-xl object-cover border shrink-0 transition-all ${sourceVideo ? 'border-[#D5FF40]/60 ring-1 ring-[#D5FF40]/30' : 'border-white/[0.12]'}`}
            />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-white">Video Clone</span>
              <span className="block text-[10px] text-neutral-400 truncate">
                {sourceVideo ? 'Reel ready to clone' : 'Clone any Reel to your Creator'}
              </span>
            </span>
            {sourceVideo && (
              <span className="rounded-md bg-[#D5FF40]/12 border border-[#D5FF40]/25 px-1.5 py-0.5 text-[9.5px] font-semibold text-[#D5FF40] shrink-0">
                Active
              </span>
            )}
            <motion.span animate={{ rotate: cloneOpen ? 180 : 0 }} className="text-neutral-400">
              <ChevronDown className="size-4" />
            </motion.span>
          </button>

          <AnimatePresence initial={false}>
            {cloneOpen && (
              <motion.div
                key="video-clone-body"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <section className="space-y-2.5 px-3 pb-3 pt-2 border-t border-white/[0.06]">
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
                        <span className="text-xs font-medium text-neutral-300">Upload Video Blueprint</span>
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
              </motion.div>
            )}
          </AnimatePresence>
      </motion.div>
      </div>
    </div>
  );
}

