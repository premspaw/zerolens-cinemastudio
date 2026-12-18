import React from 'react';
import { motion } from 'motion/react';
import { Volume2, X, Upload, Wand2, Loader2, FileText, Search, AlertCircle, RotateCcw } from 'lucide-react';
import { useUGC } from '../../context/UGCContext';
import { VOICES } from '../../constants/sceneTemplates';
import { resolveUrl } from '../../../../config/apiConfig';
import { Ugc3DPersonIcon, Ugc3DProductIcon, Ugc3DToolsIcon } from '../UGC3DIcons';

export function PodcastTabSidebar() {
  const {
    podcastHost1Img,
    setPodcastHost1Img,
    podcastHost2Img,
    setPodcastHost2Img,
    podcastProductImg,
    setPodcastProductImg,
    handleImageUpload,
    host1Voice,
    setHost1Voice,
    host2Voice,
    setHost2Voice,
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
    voiceStyle,
    host1Name,
    setHost1Name,
    host2Name,
    setHost2Name,
    userPrompt,
    setUserPrompt,
    generateGeneralVideoPrompt,
    isGeneratingGeneralPrompt,
    podcastScene,
    setPodcastScene,
    podcastDirectorNote,
    setPodcastDirectorNote,
    analyzeProduct,
    isAnalyzing,
    productAnalysis,
    setProductAnalysis,
    productScanError,
    setProductScanError,
  } = useUGC();

  return (
    <div className="space-y-3.5 font-sans">
      <section className="rounded-2xl border border-white/[0.09] bg-gradient-to-b from-[#151822]/95 to-[#0B0D14]/95 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_10px_28px_rgba(0,0,0,0.4)] space-y-2.5">
        <h2 className="text-xs font-semibold tracking-tight text-white flex items-center gap-2">
          <Ugc3DToolsIcon className="size-6" />
          <span>Podcast Assets</span>
        </h2>

        <div className="grid grid-cols-3 gap-2">
          {[
            { label: 'Host 1', value: podcastHost1Img, target: 'podcastHost1' as const, Icon3D: Ugc3DPersonIcon, voiceVal: host1Voice, setVoice: setHost1Voice, clearFn: () => setPodcastHost1Img(null) },
            { label: 'Host 2', value: podcastHost2Img, target: 'podcastHost2' as const, Icon3D: Ugc3DPersonIcon, voiceVal: host2Voice, setVoice: setHost2Voice, clearFn: () => setPodcastHost2Img(null) },
            { label: 'Product', value: podcastProductImg, target: 'podcastProduct' as const, Icon3D: Ugc3DProductIcon, voiceVal: null, setVoice: null, clearFn: () => { setPodcastProductImg(null); setProductAnalysis(null); setProductScanError(null); } },
          ].map(({ label, value, target, Icon3D, voiceVal, setVoice, clearFn }) => (
            <div className="space-y-1.5" key={target}>
              <div className="relative group h-20 sm:h-24 bg-gradient-to-b from-[#131722] to-[#080A10] border border-white/[0.09] rounded-xl overflow-hidden cursor-pointer hover:border-[#D5FF40]/45 transition-all flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                <input type="file" accept="image/*" onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleImageUpload(e, target)} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
                {value ? (
                  <>
                    <img src={resolveUrl(value.url)} alt={label} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={ev => {
                        ev.stopPropagation();
                        ev.preventDefault();
                        clearFn?.();
                      }}
                      aria-label={`Remove ${label} image`}
                      className="absolute top-1 right-1 z-20 size-5 rounded-full bg-black/80 text-neutral-200 hover:text-white hover:bg-red-500 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <X className="size-3" />
                    </button>
                  </>
                ) : (
                  <Icon3D className="size-9 group-hover:scale-105" />
                )}
              </div>
              <p className="text-[10.5px] text-center font-medium text-neutral-300">{label}</p>
            {setVoice && (
              <select
                value={voiceVal || ''}
                onChange={e => setVoice(e.target.value)}
                onClick={e => e.stopPropagation()}
                aria-label={`${label} voice`}
                className="w-full bg-neutral-950 border border-white/[0.08] rounded-lg px-1.5 py-1 text-[10px] font-medium text-[#c8f135] focus:outline-none focus:border-[#c8f135]/40 cursor-pointer"
              >
                {VOICES.map(v => <option key={v} value={v} className="bg-neutral-950 text-white">{v}</option>)}
              </select>
            )}
          </div>
        ))}
        </div>
      </section>

      {/* Voice Sample Upload — Podcast */}
      <section className="space-y-2 border-t border-white/[0.07] pt-3">
        <h2 className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
          <Volume2 className="size-3.5 text-[#c8f135]" /> Voice Sample
        </h2>

        {/* Drop zone */}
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
              : <><Wand2 className="size-3.5" /> Analyse Voice &amp; Extract Script</>}
          </button>
        )}

        {/* Results */}
        {(voiceTranscript || voiceStyle) && (
          <div className="space-y-2">
            {voiceTranscript && (
              <div className="px-2.5 py-2 bg-neutral-950 border border-[#c8f135]/20 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-medium text-[#c8f135] flex items-center gap-1">
                    <FileText className="size-3" /> Transcript
                  </p>
                  <button type="button" onClick={() => setScript(voiceTranscript)} className="text-[11px] font-medium text-[#c8f135] hover:underline cursor-pointer">
                    Use as Script
                  </button>
                </div>
                <p className="text-[11px] text-neutral-300 leading-relaxed line-clamp-5">{voiceTranscript}</p>
                <button data-zl-action="generate"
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
                  {isGeneratingGeneralPrompt ? 'Generating Prompt' : 'Use Script & Voice'}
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

      <section className="space-y-3 border-t border-white/[0.07] pt-3">
        <h2 className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
          <FileText className="size-3.5 text-[#c8f135]" /> Podcast Setup
        </h2>

        {/* Host names */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className="text-[11px] font-medium text-neutral-400 mb-1">Host 1 Name</p>
            <input
              value={host1Name}
              onChange={e => setHost1Name(e.target.value)}
              placeholder="e.g. Jaz R."
              className="w-full bg-neutral-950 border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#c8f135]/50"
            />
          </div>
          <div>
            <p className="text-[11px] font-medium text-neutral-400 mb-1">Host 2 Name</p>
            <input
              value={host2Name}
              onChange={e => setHost2Name(e.target.value)}
              placeholder="e.g. Monica A."
              className="w-full bg-neutral-950 border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#c8f135]/50"
            />
          </div>
        </div>

        {/* Topic / creative direction */}
        <div>
          <p className="text-[11px] font-medium text-neutral-400 mb-1">Topic &amp; Direction</p>
          <textarea
            value={userPrompt}
            onChange={(e) => setUserPrompt(e.target.value)}
            placeholder="Podcast topic, tone, guest angle, product talking points"
            className="w-full min-h-[72px] bg-neutral-950 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#c8f135]/50 resize-none leading-relaxed"
          />
        </div>

        {/* Scene setting */}
        <div>
          <p className="text-[11px] font-medium text-neutral-400 mb-1">
            Scene Setting <span className="text-neutral-500">(vocal vibe)</span>
          </p>
          <textarea
            value={podcastScene}
            onChange={e => setPodcastScene(e.target.value)}
            placeholder="e.g. A glass-walled studio at 10 PM, red ON AIR light glowing"
            className="w-full min-h-[60px] bg-neutral-950 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-[#c8f135]/50 resize-none leading-relaxed"
          />
        </div>

        {/* Director's notes */}
        <div>
          <p className="text-[11px] font-medium text-neutral-400 mb-1">
            Director's Notes <span className="text-neutral-500">(style, pace, accent)</span>
          </p>
          <textarea
            value={podcastDirectorNote}
            onChange={e => setPodcastDirectorNote(e.target.value)}
            placeholder={`Style: Two best friends chatting\nPace: Energetic, no dead air\nAccent: Conversational`}
            className="w-full min-h-[68px] bg-neutral-950 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-[#c8f135]/50 resize-none leading-relaxed"
          />
        </div>

        {/* Audio tag chips */}
        <div>
          <p className="text-[11px] font-medium text-neutral-400 mb-1.5">
            Audio Tags <span className="text-neutral-500">(tap to copy)</span>
          </p>
          <div className="flex flex-wrap gap-1">
            {['[excitedly]','[whispers]','[laughs]','[shouting]','[sarcastic]','[serious]','[sighs]','[giggles]','[curious]','[amazed]','[tired]','[crying]','[gasp]','[panicked]','[trembling]'].map(tag => (
              <button
                key={tag}
                type="button"
                onClick={() => navigator.clipboard.writeText(tag)}
                className="px-2 py-1 rounded-md bg-white/[0.05] border border-white/[0.07] text-[10px] font-mono text-neutral-300 hover:bg-[#c8f135]/10 hover:border-[#c8f135]/30 hover:text-[#c8f135] transition-colors cursor-pointer"
                title="Click to copy"
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        <p className="text-[11px] text-neutral-500 leading-relaxed">
          Host images stay separate from UGC assets. Gallery is shared.
        </p>
      </section>

      {/* Product Scan */}
      <section className="space-y-2.5 border-t border-white/[0.07] pt-3">
        <h2 className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
          <Search className="size-3.5 text-[#c8f135]" /> Product Scan
        </h2>
        <button
          type="button"
          onClick={() => void analyzeProduct()}
          disabled={isAnalyzing || !podcastProductImg}
          className={`w-full py-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer ${
            isAnalyzing ? 'bg-neutral-800 text-neutral-300 cursor-not-allowed' :
            !podcastProductImg ? 'bg-neutral-900 text-neutral-600 cursor-not-allowed border border-white/[0.05]' :
            productScanError ? 'bg-rose-500/15 border border-rose-400/40 text-rose-200 hover:bg-rose-500/25' :
            'bg-[#c8f135]/15 border border-[#c8f135]/30 text-[#c8f135] hover:bg-[#c8f135] hover:text-black'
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
        {productScanError && !isAnalyzing && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-200">
            <AlertCircle className="size-3.5 text-rose-400 shrink-0 mt-0.5" />
            <span className="leading-snug">{productScanError}</span>
          </div>
        )}
        {productAnalysis && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
            {productAnalysis.productName && <p className="text-xs font-semibold text-white leading-tight">{productAnalysis.productName}</p>}
            {productAnalysis.description && <p className="text-[11px] text-neutral-400 leading-relaxed line-clamp-4">{productAnalysis.description}</p>}
            {Array.isArray(productAnalysis.keyBenefits) && productAnalysis.keyBenefits.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {(productAnalysis.keyBenefits as string[]).slice(0, 4).map((b: string, i: number) => (
                  <span key={i} className="px-2 py-0.5 rounded-md bg-[#c8f135]/10 border border-[#c8f135]/20 text-[10px] font-medium text-[#c8f135]">{b}</span>
                ))}
              </div>
            )}
          </motion.div>
        )}
        {!podcastProductImg && <p className="text-[11px] text-neutral-500 text-center">Upload a product image first</p>}
      </section>
    </div>
  );
}

