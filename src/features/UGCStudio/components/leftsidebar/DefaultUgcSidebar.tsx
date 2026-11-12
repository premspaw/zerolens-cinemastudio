import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera, User, Package, MapPin, X, Search, Loader2, Film, Sparkles, Volume2,
  Upload, Wand2, FileText, Video, Play, Layers, BrainCircuit, Plus, ChevronDown
} from 'lucide-react';
import { useUGC, KnowledgeBaseEntry } from '../../context/UGCContext';
import { resolveUrl } from '../../../../config/apiConfig';

export function DefaultUgcSidebar() {
  const {
    isMobile,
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
    setShowTemplates,
    isAdmin,
    trainAgent,
    isTraining,
    knowledgeBase,
    setKnowledgeBase,
    testApiConnection,
    isTestingApi,
    isUploadingKB,
    handleKBUpload
  } = useUGC();

  const [expandedTools, setExpandedTools] = React.useState({ motion: false, voice: false, blueprint: false });
  const toggleTool = (tool: keyof typeof expandedTools) =>
    setExpandedTools(current => ({ ...current, [tool]: !current[tool] }));

  return (
    <div className="space-y-3.5 font-sans">
      <section className="rounded-2xl border border-white/[0.09] bg-white/[0.025] p-3.5 shadow-[0_8px_24px_rgba(0,0,0,0.12)]">
      <div className="flex items-center justify-between w-full mb-3">
        <h2 className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] flex items-center gap-2">
          <Camera size={12} className="text-[#c8f135]" /> Reference Assets
        </h2>
        <span className="text-[8px] font-black text-[#c8f135] bg-[#c8f135]/10 px-1.5 py-0.5 rounded border border-[#c8f135]/20 uppercase tracking-widest font-mono">
          ⚡ {getImageCost()}
        </span>
      </div>

      <p className="mb-2 text-[8px] font-medium text-[#C0C2B8]/60">Multi-Ref slots: 1 Person · 2 Product · 3 Stage · 4 Scene-specific</p>
      {/* Three fixed identity/product/location references; Image 4 is scene-specific in Multi-Ref video mode. */}
      <div className="grid grid-cols-[1.3fr_1fr_1fr] items-end gap-2">
        {/* Person */}
        <div className="space-y-1">
          <div className="relative group aspect-square bg-[#0C0C0E] border border-white/10 rounded-xl overflow-hidden cursor-pointer hover:border-[#c8f135]/50 transition-colors flex items-center justify-center">
            <input type="file" accept="image/*" onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleImageUpload(e, 'character')} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
            {characterImg ? (
              <>
                <img src={resolveUrl(characterImg.url)} alt="Person" className="w-full h-full object-cover transition-opacity duration-200 group-hover:opacity-0" />
                <button onClick={(ev) => { ev.stopPropagation(); setCharacterImg(null); }} className="absolute inset-0 z-20 flex items-center justify-center bg-black/90 text-red-500 hover:text-red-400 transition-all opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto cursor-pointer"><X size={18} strokeWidth={2} /></button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1 text-[#C0C2B8]/40 group-hover:text-[#c8f135] transition-colors">
                <User size={18} strokeWidth={1.5} />
              </div>
            )}
          </div>
          <p className="text-[8px] text-center font-semibold text-[#C0C2B8]/70">1 · Person</p>
        </div>

        {/* Product */}
        <div className="space-y-1">
          <div className="relative group aspect-square bg-[#0C0C0E] border border-white/10 rounded-xl overflow-hidden cursor-pointer hover:border-[#c8f135]/50 transition-colors flex items-center justify-center">
            <input type="file" accept="image/*" onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleImageUpload(e, 'product')} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
            {productImg ? (
              <>
                <img src={resolveUrl(productImg.url)} alt="Product" className="w-full h-full object-contain transition-opacity duration-200 group-hover:opacity-0" />
                <button onClick={(ev) => { ev.stopPropagation(); setProductImg(null); }} className="absolute inset-0 z-20 flex items-center justify-center bg-black/90 text-red-500 hover:text-red-400 transition-all opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto cursor-pointer"><X size={18} strokeWidth={2} /></button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1 text-[#C0C2B8]/40 group-hover:text-[#c8f135] transition-colors">
                <Package size={18} strokeWidth={1.5} />
              </div>
            )}
          </div>
          <p className="text-[8px] text-center font-semibold text-[#C0C2B8]/70">2 · Product</p>
          {isMobile && (
            <button
              type="button"
              onClick={() => void analyzeProduct()}
              disabled={isAnalyzing || !productImg}
              className="w-full flex items-center justify-center gap-1 rounded-md border border-[#c8f135]/25 bg-[#c8f135]/[0.08] px-1 py-1 text-[7px] font-bold uppercase tracking-wide text-[#d9ff72] disabled:cursor-not-allowed disabled:opacity-40"
              aria-label={productAnalysis ? 'Re-scan product' : 'Scan product'}
            >
              {isAnalyzing ? <Loader2 size={8} className="animate-spin" /> : <Search size={8} />}
              {isAnalyzing ? 'Scanning' : productAnalysis ? 'Re-scan' : 'Scan'}
            </button>
          )}
        </div>

        {/* Stage */}
        <div className="space-y-1">
          <div className="relative group aspect-square bg-[#0C0C0E] border border-white/10 rounded-xl overflow-hidden cursor-pointer hover:border-[#c8f135]/50 transition-colors flex items-center justify-center">
            <input type="file" accept="image/*" onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleImageUpload(e, 'location')} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
            {locationImg ? (
              <>
                <img src={resolveUrl(locationImg.url)} alt="Stage" className="w-full h-full object-cover transition-opacity duration-200 group-hover:opacity-0" />
                <button onClick={(ev) => { ev.stopPropagation(); setLocationImg(null); }} className="absolute inset-0 z-20 flex items-center justify-center bg-black/90 text-red-500 hover:text-red-400 transition-all opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto cursor-pointer"><X size={18} strokeWidth={2} /></button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1 text-[#C0C2B8]/40 group-hover:text-[#c8f135] transition-colors">
                <MapPin size={18} strokeWidth={1.5} />
              </div>
            )}
          </div>
          <p className="text-[8px] text-center font-semibold text-[#C0C2B8]/70">3 · Stage</p>
        </div>
      </div>
      </section>

      {/* Product Scan section */}
      <section className={`space-y-3 rounded-2xl border border-white/[0.09] bg-white/[0.025] p-3.5 shadow-[0_8px_24px_rgba(0,0,0,0.12)] ${isMobile ? 'hidden' : ''}`}>
        <h2 className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] flex items-center gap-1.5">
          <Search size={10} className="text-[#c8f135]" /> Product Scan
        </h2>
        <button
          onClick={() => void analyzeProduct()}
          disabled={isAnalyzing || !productImg}
          className={`w-full py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 cursor-pointer ${
            isAnalyzing
              ? 'bg-white/5 text-white/20 cursor-not-allowed'
              : !productImg
              ? 'bg-white/5 text-white/10 cursor-not-allowed border border-white/5'
              : 'bg-[#c8f135]/15 border border-[#c8f135]/30 text-[#c8f135] hover:bg-[#c8f135] hover:text-black'
          }`}
        >
          {isAnalyzing ? (
            <><Loader2 size={10} className="animate-spin" /> Scanning…</>
          ) : (
            <><Search size={10} /> {productAnalysis ? 'Re-Scan Product' : 'Scan Product'}</>
          )}
        </button>

        {productAnalysis && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border border-[#c8f135]/15 bg-[#c8f135]/[0.035] px-2.5 py-2">
            <p className="text-[9px] font-semibold text-[#eaff9d]">{productAnalysis.productName || 'Product scan ready'}</p>
            <details className="mt-1">
              <summary className="cursor-pointer text-[8px] font-medium text-[#C0C2B8]/65 hover:text-white">Show scan notes</summary>
              <div className="mt-2 space-y-2">
                {productAnalysis.description && <p className="text-[9px] text-[#C0C2B8]/75 leading-relaxed line-clamp-3">{productAnalysis.description}</p>}
                {productAnalysis.keyBenefits?.length ? (
                  <div className="flex flex-wrap gap-1">
                    {productAnalysis.keyBenefits.slice(0, 3).map((benefit, index) => (
                      <span key={index} className="rounded-md border border-cyan-300/20 bg-cyan-300/[0.08] px-1.5 py-0.5 text-[8px] font-medium text-cyan-100">{benefit}</span>
                    ))}
                  </div>
                ) : null}
                {productAnalysis.targetAudience && <p className="text-[8px] text-white/55">For: {productAnalysis.targetAudience}</p>}
              </div>
            </details>
          </motion.div>
        )}

        {!productImg && (
          <p className="text-[7px] text-[#C0C2B8]/40 font-mono uppercase tracking-widest text-center">Upload a product image first</p>
        )}
      </section>

      {/* Reference Video (Motion Placeholder) */}
      <motion.div layout className={`${isMobile ? 'hidden' : ''} overflow-hidden rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-cyan-300/[0.08] via-white/[0.025] to-white/[0.015] shadow-[0_8px_24px_rgba(0,0,0,0.16)]`}>
        <button type="button" aria-expanded={expandedTools.motion} onClick={() => toggleTool('motion')} className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-cyan-300/[0.05] cursor-pointer">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-200/20 bg-cyan-300/10 text-cyan-200"><Film size={19} /></span>
          <span className="min-w-0 flex-1"><span className="block text-[11px] font-black uppercase tracking-[0.14em] text-white">Motion Reference</span><span className="mt-1 block text-[9px] leading-relaxed text-white/55">Match movement and camera style · one clip up to 15s</span></span>
          <span className="text-[8px] font-bold uppercase tracking-wider text-cyan-100/70">{refVideoFile ? 'Ready' : 'Optional'}</span>
          <motion.span animate={{ rotate: expandedTools.motion ? 180 : 0 }} className="text-cyan-100/60"><ChevronDown size={16} /></motion.span>
        </button>
        <AnimatePresence initial={false}>
        {expandedTools.motion && <motion.div key="motion-body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
        <section className="space-y-2.5 px-4 pb-4">
        <p className="text-[8.5px] font-mono text-[#C0C2B8]/70 leading-relaxed">
          Use a 3-15s motion sample to guide one generated clip with your creator, product, and location references. Match All reuses this same sample; it does not track later sections of a longer video or stitch the clips together.
        </p>
        <label className={`relative flex flex-col items-center justify-center gap-2 px-3 py-4 rounded-xl border cursor-pointer transition-all ${
          refVideoFile ? 'border-[#c8f135]/40 bg-[#c8f135]/5' : 'border-dashed border-white/10 bg-[#0C0C0E] hover:border-[#c8f135]/30'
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
              <span className="text-[7px] font-black text-[#c8f135] uppercase tracking-widest truncate max-w-full px-2">{refVideoFile?.name}</span>
              <button
                onClick={ev => { ev.stopPropagation(); ev.preventDefault(); setRefVideoFile(null); setRefVideoUrl(null); }}
                className="absolute top-1.5 right-1.5 z-10 p-0.5 rounded-full bg-black/70 text-red-400 hover:text-red-300 transition-all cursor-pointer"
              >
                <X size={10} />
              </button>
            </>
          ) : (
            <>
              <Film size={16} className="text-[#C0C2B8]/40" />
              <span className="text-[8px] font-mono text-[#C0C2B8]/60 uppercase tracking-widest">Drop .mp4 / .mov / .webm</span>
              <span className="text-[7px] font-mono text-[#c8f135]/70 uppercase tracking-widest font-semibold">3-15s motion clip - 20 MB max</span>
            </>
          )}
        </label>
        {refVideoFile && (
          <div className="space-y-1.5">
            <p className="text-[7px] text-[#c8f135]/60 font-mono uppercase tracking-widest text-center">Motion blueprint ready; generated clip limit: 15 seconds</p>
            <button
              onClick={analyzeMotionReferenceVideo}
              disabled={isAnalyzingMotionRefVideo}
              className={`w-full py-2 rounded-xl text-[8px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                isAnalyzingMotionRefVideo
                  ? 'bg-white/5 text-white/20 cursor-not-allowed'
                  : 'bg-purple-500/10 border border-purple-500/30 text-purple-300 hover:bg-purple-500/20 hover:text-white'
              }`}
            >
              {isAnalyzingMotionRefVideo ? (
                <>
                  <Loader2 size={10} className="animate-spin" />
                  <span>{analysisMotionRefProgress || 'Extracting...'}</span>
                </>
              ) : (
                <>
                  <Sparkles size={10} />
                  <span>Extract Script &amp; Visuals</span>
                </>
              )}
            </button>
          </div>
        )}
        </section>
        </motion.div>}
        </AnimatePresence>
      </motion.div>

      {/* Voice Sample Upload — UGC */}
      <motion.div layout className={`${isMobile ? 'hidden' : ''} overflow-hidden rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-300/[0.08] via-white/[0.025] to-white/[0.015] shadow-[0_8px_24px_rgba(0,0,0,0.16)]`}>
        <button type="button" aria-expanded={expandedTools.voice} onClick={() => toggleTool('voice')} className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-violet-300/[0.05] cursor-pointer">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-200/20 bg-violet-300/10 text-violet-200"><Volume2 size={19} /></span>
          <span className="min-w-0 flex-1"><span className="block text-[11px] font-black uppercase tracking-[0.14em] text-white">Voice Sample</span><span className="mt-1 block text-[9px] leading-relaxed text-white/55">Guide voice, script and natural delivery</span></span>
          <span className="text-[8px] font-bold uppercase tracking-wider text-violet-100/70">{voiceSampleName ? 'Ready' : 'Optional'}</span>
          <motion.span animate={{ rotate: expandedTools.voice ? 180 : 0 }} className="text-violet-100/60"><ChevronDown size={16} /></motion.span>
        </button>
        <AnimatePresence initial={false}>
        {expandedTools.voice && <motion.div key="voice-body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
        <section className="space-y-2.5 px-4 pb-4">
        <p className="text-[8.5px] font-mono text-[#C0C2B8]/70 leading-relaxed">
          The same voice sample or selected Google TTS voice guides every scene; generated voices can still vary slightly between clips.
        </p>

        {/* Drop zone */}
        <label className={`relative flex items-center gap-2.5 px-3 py-2.5 rounded-xl border cursor-pointer transition-all ${
          voiceSampleName ? 'border-[#c8f135]/40 bg-[#c8f135]/5' : 'border-dashed border-white/10 bg-[#0C0C0E] hover:border-[#c8f135]/30'
        }`}>
          <input type="file" accept="audio/*,video/*" onChange={handleVoiceSampleUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
          {voiceSampleName ? (
            <>
              <Volume2 size={11} className="text-[#c8f135] shrink-0" />
              <span className="text-[8px] font-mono text-[#c8f135] truncate flex-1">{voiceSampleName}</span>
              <button
                onClick={e => {
                  e.preventDefault();
                  setVoiceSampleFile(null);
                  setVoiceSampleName(null);
                  setVoiceStyle('');
                  setVoiceTranscript('');
                }}
                className="shrink-0 hover:text-red-400 text-white/30 transition-colors cursor-pointer"
              >
                <X size={9} />
              </button>
            </>
          ) : (
            <>
              <Upload size={11} className="text-[#C0C2B8]/40 shrink-0" />
              <span className="text-[8px] font-mono text-[#C0C2B8]/60 uppercase tracking-widest">Drop MP3 / WAV / MP4 here</span>
            </>
          )}
        </label>

        {voiceSampleFile && !voiceTranscript && (
          <button
            onClick={analyzeVoiceSample}
            disabled={isAnalyzingVoice}
            className={`w-full py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all cursor-pointer ${
              isAnalyzingVoice
                ? 'bg-white/5 text-white/20 cursor-not-allowed'
                : 'bg-[#c8f135] text-black hover:bg-[#c8f135]/90 shadow-[0_4px_16px_rgba(200,241,53,0.25)]'
            }`}
          >
            {isAnalyzingVoice
              ? <><Loader2 size={11} className="animate-spin" /> Transcribing &amp; Analysing…</>
              : <><Wand2 size={11} /> Extract Transcript &amp; Voice Style</>}
          </button>
        )}

        {(voiceTranscript || voiceStyle) && (
          <div className="space-y-2">
            {voiceTranscript && (
              <div className="px-2.5 py-2 bg-[#0C0C0E] border border-[#c8f135]/15 rounded-xl space-y-2">
        <div className="flex items-center justify-between">
                  <p className="text-[7px] font-black text-[#c8f135]/70 uppercase tracking-widest flex items-center gap-1">
                    <FileText size={8} /> Transcript
                  </p>
                  <button onClick={() => setScript(voiceTranscript)} className="text-[7px] font-black text-[#c8f135] uppercase tracking-widest hover:underline cursor-pointer">
                    Use Transcript
                  </button>
                </div>
                <p className="text-[8px] font-mono text-white/60 leading-relaxed line-clamp-5">{voiceTranscript}</p>
                <button
                  onClick={() => { 
                    setScript(voiceTranscript); 
                    generateGeneralVideoPrompt(voiceTranscript);
                  }}
                  disabled={isGeneratingGeneralPrompt}
                  className={`w-full py-2 rounded-lg text-[8px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    isGeneratingGeneralPrompt
                      ? 'bg-white/5 text-white/20 cursor-not-allowed'
                      : 'bg-[#c8f135] text-black hover:bg-[#c8f135]/90'
                  }`}
                >
                  {isGeneratingGeneralPrompt ? <Loader2 size={10} className="animate-spin" /> : <Volume2 size={10} />}
                  {isGeneratingGeneralPrompt ? 'Generating Prompt...' : 'Use Transcript + Build Video Prompt'}
                </button>
              </div>
            )}
            {voiceStyle && (
              <div className="px-2.5 py-2 bg-black/40 border border-white/10 rounded-lg">
                <p className="text-[7px] font-black text-[#C0C2B8]/40 uppercase tracking-widest mb-1">Voice Style</p>
                <p className="text-[8px] font-mono text-white/60 leading-relaxed line-clamp-3">{voiceStyle}</p>
              </div>
            )}
            <button
              onClick={analyzeVoiceSample}
              disabled={isAnalyzingVoice}
              className="w-full py-1.5 rounded-lg border border-white/10 text-[7px] font-black uppercase tracking-widest text-[#C0C2B8]/60 hover:text-white hover:border-white/20 transition-all flex items-center justify-center gap-1 cursor-pointer"
            >
              <Loader2 size={8} /> Re-analyse
            </button>
          </div>
        )}
        </section>
        </motion.div>}
        </AnimatePresence>
      </motion.div>

      {/* Reference Video — UGC Remix Blueprint & Script Transcriber */}
      {!isMobile && leftPanelMode === 'video' && (
        <motion.div layout className="overflow-hidden rounded-2xl border border-[#c8f135]/25 bg-gradient-to-br from-[#c8f135]/[0.09] via-white/[0.025] to-white/[0.015] shadow-[0_8px_24px_rgba(0,0,0,0.16)]">
          <button type="button" aria-expanded={expandedTools.blueprint} onClick={() => toggleTool('blueprint')} className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-[#c8f135]/[0.05] cursor-pointer">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#c8f135]/25 bg-[#c8f135]/10 text-[#d9ff58]"><Video size={19} /></span>
            <span className="min-w-0 flex-1"><span className="block text-[11px] font-black uppercase tracking-[0.14em] text-white">Viral Video Clone</span><span className="mt-1 block text-[9px] leading-relaxed text-white/55">Turn a reference clip into a script and visual blueprint</span></span>
            <span className="text-[8px] font-bold uppercase tracking-wider text-[#d9ff58]/80">{sourceVideo ? 'Ready' : 'Optional'}</span>
            <motion.span animate={{ rotate: expandedTools.blueprint ? 180 : 0 }} className="text-[#d9ff58]/70"><ChevronDown size={16} /></motion.span>
          </button>
          <AnimatePresence initial={false}>
          {expandedTools.blueprint && <motion.div key="blueprint-body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
          <section className="space-y-2.5 px-4 pb-4">

          <div className="flex flex-wrap gap-1">
            <span className="text-[7px] font-mono text-[#C0C2B8]/60 bg-white/5 border border-white/10 px-1.5 py-0.5 rounded-md">
              📜 Script Transcribing
            </span>
            <span className="text-[7px] font-mono text-[#C0C2B8]/60 bg-white/5 border border-white/10 px-1.5 py-0.5 rounded-md">
              🎬 Action Extraction
            </span>
            <span className="text-[7px] font-mono text-[#c8f135]/80 bg-[#c8f135]/5 border border-[#c8f135]/20 px-1.5 py-0.5 rounded-md">
              ✨ Remix Blueprint
            </span>
          </div>

          <p className="text-[8.5px] font-mono text-[#C0C2B8]/70 leading-relaxed">
            Analyzes up to 30 seconds of dialogue, actions, camera work, pacing, and tone. Loads the transcript and visual direction into the editor. This is analysis only; use the results to generate a remake with your references.
          </p>

          <div className="relative group h-24 bg-[#0C0C0E] border border-dashed border-white/15 hover:border-[#c8f135]/50 rounded-xl overflow-hidden cursor-pointer transition-all flex flex-col items-center justify-center p-2 shadow-inner">
            <input 
              type="file" 
              accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
              onChange={handleVideoUpload} 
              className="absolute inset-0 opacity-0 cursor-pointer z-10" 
            />
            {sourceVideo ? (
              <>
                <video src={resolveUrl(sourceVideo.url)} className="w-full h-full object-cover opacity-60 rounded-lg" />
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                  <Play size={20} className="text-[#c8f135] drop-shadow-md" />
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1 text-[#C0C2B8]/40 group-hover:text-[#c8f135] transition-colors">
                <Video size={20} strokeWidth={1.5} className="text-[#C0C2B8]/50 group-hover:text-[#c8f135]" />
                <span className="text-[8px] font-black uppercase tracking-widest text-[#C0C2B8]/70 group-hover:text-white">
                  Upload Video Blueprint
                </span>
                <span className="text-[6.5px] font-mono text-[#C0C2B8]/30 uppercase tracking-wider">MP4 / MOV / WEBM - UP TO 30S - 20 MB MAX</span>
              </div>
            )}
          </div>

          {sourceVideo && (
            <button 
              onClick={analyzeVideo} 
              disabled={isAnalyzingVideo} 
              className={`w-full py-2.5 rounded-xl text-[8.5px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer ${
                isAnalyzingVideo 
                  ? 'bg-white/5 border border-white/5 text-white/30 cursor-not-allowed' 
                  : 'bg-[#c8f135]/15 border border-[#c8f135]/50 text-[#c8f135] hover:bg-[#c8f135]/25 hover:border-[#c8f135] hover:shadow-[0_0_15px_rgba(200,241,53,0.2)]'
              }`}
            >
              {isAnalyzingVideo ? (
                <><Loader2 size={10} className="animate-spin" /><span>{analysisProgress || 'Analyzing Video…'}</span></>
              ) : (
                <><Sparkles size={10} /><span>Analyze Script &amp; Visual Style</span></>
              )}
            </button>
          )}
          </section>
          </motion.div>}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Scene Templates shortcut */}
      <button
        onClick={() => setShowTemplates(true)}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-white/[0.09] bg-white/[0.025] text-slate-400 text-[8px] font-black uppercase tracking-widest hover:border-[#c8f135]/35 hover:bg-[#c8f135]/[0.04] hover:text-[#c8f135] transition-all cursor-pointer"
      >
        <Layers size={11} /> Scene Templates
      </button>

      {/* Admin KB */}
      {isAdmin && !isMobile && (
        <section className="space-y-3 rounded-2xl border border-white/[0.09] bg-white/[0.025] p-3.5 shadow-[0_8px_24px_rgba(0,0,0,0.12)]">
          <div className="flex items-center justify-between">
            <h2 className="text-[10px] font-black text-[#c8f135]/80 uppercase tracking-[0.2em] flex items-center gap-2">
              <BrainCircuit size={11} /> Viral DNA · Script Strategy
            </h2>
            <div className="flex gap-1.5">
              <button
                onClick={trainAgent}
                disabled={isTraining || knowledgeBase.length === 0}
                className="text-[7px] font-black uppercase px-2 py-1 rounded-lg bg-[#c8f135]/10 border border-[#c8f135]/20 text-[#c8f135] hover:bg-[#c8f135] hover:text-black transition-all disabled:opacity-30 cursor-pointer"
              >
                {isTraining ? 'Building...' : 'Build Strategy'}
              </button>
              <button
                onClick={testApiConnection}
                disabled={isTestingApi}
                className="text-[7px] font-black uppercase px-2 py-1 rounded-lg bg-[#c8f135]/10 border border-[#c8f135]/20 text-[#c8f135] hover:bg-[#c8f135] hover:text-black transition-all disabled:opacity-30 cursor-pointer"
              >
                {isTestingApi ? 'Testing...' : 'Test AI'}
              </button>
            </div>
          </div>
          <div className="relative group w-full py-5 bg-black/40 border border-dashed border-white/10 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-[#c8f135]/40 transition-all">
            <input type="file" multiple accept=".txt,.md,.pdf" onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleKBUpload(e)} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
            {isUploadingKB ? (
              <Loader2 size={18} className="text-[#c8f135] animate-spin" />
            ) : (
              <>
                <Plus size={16} className="text-[#C0C2B8]/40 group-hover:text-[#c8f135] transition-colors" />
                <span className="text-[7px] font-black text-[#C0C2B8]/60 group-hover:text-white uppercase tracking-widest mt-1 transition-colors">
                  Add Script Examples
                </span>
              </>
            )}
          </div>
          <p className="text-[8.5px] font-mono text-[#C0C2B8]/70 leading-relaxed">
            Add TXT, MD, or PDF examples. Build Strategy summarizes hook, pacing, emotion, and CTA patterns for future scripts. It adds prompt guidance; it does not fine-tune the model. Test AI only checks the connection. Examples and strategy are saved in this browser.
          </p>
          {knowledgeBase.length > 0 && (
            <div className="space-y-1.5 max-h-[100px] overflow-y-auto custom-scrollbar">
              {knowledgeBase.map((kb) => (
                <div key={kb.id} className="flex items-center justify-between px-2 py-1.5 bg-white/5 rounded-lg">
                  <span className="text-[8px] text-gray-400 truncate font-bold uppercase">{kb.name}</span>
                  <button onClick={() => setKnowledgeBase((prev: KnowledgeBaseEntry[]) => prev.filter((item: KnowledgeBaseEntry) => item.id !== kb.id))} className="text-gray-600 hover:text-red-400 transition-colors ml-1 shrink-0 cursor-pointer">
                    <X size={10} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

