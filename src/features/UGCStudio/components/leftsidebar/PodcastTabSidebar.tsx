import React from 'react';
import { motion } from 'motion/react';
import { Volume2, User, Package, X, Upload, Wand2, Loader2, FileText, Search } from 'lucide-react';
import { useUGC } from '../../context/UGCContext';
import { VOICES } from '../../constants/sceneTemplates';
import { resolveUrl } from '../../../../config/apiConfig';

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
    productAnalysis
  } = useUGC();

  return (
    <div className="space-y-4 font-sans">
      <h2 className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] flex items-center gap-2">
        <Volume2 size={12} className="text-[#D5FF40]" /> Podcast Assets
      </h2>

      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Host 1', value: podcastHost1Img, target: 'podcastHost1' as const, icon: User, voiceVal: host1Voice, setVoice: setHost1Voice, clearFn: () => setPodcastHost1Img(null) },
          { label: 'Host 2', value: podcastHost2Img, target: 'podcastHost2' as const, icon: User, voiceVal: host2Voice, setVoice: setHost2Voice, clearFn: () => setPodcastHost2Img(null) },
          { label: 'Product', value: podcastProductImg, target: 'podcastProduct' as const, icon: Package, voiceVal: null, setVoice: null, clearFn: () => setPodcastProductImg(null) },
        ].map(({ label, value, target, icon: Icon, voiceVal, setVoice, clearFn }) => (
          <div className="space-y-1" key={target}>
            <div className="relative group aspect-square bg-[#0C0C0E] border border-white/10 rounded-xl overflow-hidden cursor-pointer hover:border-[#D5FF40]/50 transition-colors flex items-center justify-center">
              <input type="file" accept="image/*" onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleImageUpload(e, target)} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
              {value ? (
                <>
                  <img src={resolveUrl(value.url)} alt={label} className="w-full h-full object-cover transition-opacity duration-200 group-hover:opacity-0" />
                  <button
                    onClick={ev => {
                      ev.stopPropagation();
                      clearFn?.();
                    }}
                    className="absolute inset-0 z-20 flex items-center justify-center bg-black/90 text-red-500 hover:text-red-400 transition-all opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto cursor-pointer"
                  >
                    <X size={18} strokeWidth={2} />
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center gap-1 text-[#C0C2B8]/40 group-hover:text-[#D5FF40] transition-colors">
                  <Icon size={18} strokeWidth={1.5} />
                </div>
              )}
            </div>
            <p className="text-[7px] text-center font-black text-[#C0C2B8]/50 uppercase tracking-widest">{label}</p>
            {setVoice && (
              <select
                value={voiceVal || ''}
                onChange={e => setVoice(e.target.value)}
                onClick={e => e.stopPropagation()}
                className="w-full bg-[#0C0C0E] border border-white/10 rounded-lg px-1.5 py-1 text-[7px] font-mono text-[#D5FF40] focus:outline-none focus:border-[#D5FF40]/40 cursor-pointer"
              >
                {VOICES.map(v => <option key={v} value={v} className="bg-[#0C0C0E] text-white">{v}</option>)}
              </select>
            )}
          </div>
        ))}
      </div>

      {/* Voice Sample Upload — Podcast */}
      <section className="space-y-2 border-t border-white/10 pt-4">
        <h2 className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] flex items-center gap-1.5">
          <Volume2 size={10} className="text-[#D5FF40]" /> Voice Sample
        </h2>

        {/* Drop zone */}
        <label className={`relative flex items-center gap-2.5 px-3 py-2.5 rounded-xl border cursor-pointer transition-all ${
          voiceSampleName ? 'border-[#D5FF40]/40 bg-[#D5FF40]/5' : 'border-dashed border-white/10 bg-[#0C0C0E] hover:border-[#D5FF40]/30'
        }`}>
          <input type="file" accept="audio/*,video/*" onChange={handleVoiceSampleUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
          {voiceSampleName ? (
            <>
              <Volume2 size={11} className="text-[#D5FF40] shrink-0" />
              <span className="text-[8px] font-mono text-[#D5FF40] truncate flex-1">{voiceSampleName}</span>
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
                : 'bg-[#D5FF40] text-black hover:bg-[#D5FF40]/90 shadow-[0_4px_16px_rgba(213,255,64,0.25)]'
            }`}
          >
            {isAnalyzingVoice
              ? <><Loader2 size={11} className="animate-spin" /> Transcribing &amp; Analysing…</>
              : <><Wand2 size={11} /> Analyse Voice &amp; Extract Script</>}
          </button>
        )}

        {/* Results */}
        {(voiceTranscript || voiceStyle) && (
          <div className="space-y-2">
            {voiceTranscript && (
              <div className="px-2.5 py-2 bg-[#0C0C0E] border border-[#D5FF40]/15 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-[7px] font-black text-[#D5FF40]/70 uppercase tracking-widest flex items-center gap-1">
                    <FileText size={8} /> Transcript
                  </p>
                  <button onClick={() => setScript(voiceTranscript)} className="text-[7px] font-black text-[#D5FF40] uppercase tracking-widest hover:underline cursor-pointer">
                    Use as Script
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
                      : 'bg-[#D5FF40] text-black hover:bg-[#D5FF40]/90'
                  }`}
                >
                  {isGeneratingGeneralPrompt ? <Loader2 size={10} className="animate-spin" /> : <Volume2 size={10} />}
                  {isGeneratingGeneralPrompt ? 'Generating Prompt...' : 'Use Script & Use Voice'}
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

      <section className="space-y-3 border-t border-white/10 pt-4">
        <h2 className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] flex items-center gap-1.5">
          <FileText size={10} className="text-[#D5FF40]" /> Podcast Setup
        </h2>

        {/* Host names */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className="text-[7px] font-black text-[#C0C2B8]/40 uppercase tracking-widest mb-1">Host 1 Name</p>
            <input
              value={host1Name}
              onChange={e => setHost1Name(e.target.value)}
              placeholder="e.g. Jaz R."
              className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[10px] text-white/70 focus:outline-none focus:border-[#D5FF40]/50 font-mono"
            />
          </div>
          <div>
            <p className="text-[7px] font-black text-[#C0C2B8]/40 uppercase tracking-widest mb-1">Host 2 Name</p>
            <input
              value={host2Name}
              onChange={e => setHost2Name(e.target.value)}
              placeholder="e.g. Monica A."
              className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[10px] text-white/70 focus:outline-none focus:border-[#D5FF40]/50 font-mono"
            />
          </div>
        </div>

        {/* Topic / creative direction */}
        <div>
          <p className="text-[7px] font-black text-[#C0C2B8]/40 uppercase tracking-widest mb-1">Topic & Direction</p>
          <textarea
            value={userPrompt}
            onChange={(e) => setUserPrompt(e.target.value)}
            placeholder="Podcast topic, tone, guest angle, product talking points..."
            className="w-full min-h-[72px] bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-[11px] text-white/70 focus:outline-none focus:border-[#D5FF40]/60 resize-none leading-relaxed"
          />
        </div>

        {/* Scene setting */}
        <div>
          <p className="text-[7px] font-black text-[#C0C2B8]/40 uppercase tracking-widest mb-1">
            Scene Setting <span className="normal-case text-white/20">(sets vocal vibe)</span>
          </p>
          <textarea
            value={podcastScene}
            onChange={e => setPodcastScene(e.target.value)}
            placeholder="e.g. A glass-walled studio at 10 PM, red ON AIR light blazing, upbeat music in the background..."
            className="w-full min-h-[64px] bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-[10px] text-white/50 font-mono focus:outline-none focus:border-[#D5FF40]/50 resize-none leading-relaxed"
          />
        </div>

        {/* Director's notes */}
        <div>
          <p className="text-[7px] font-black text-[#C0C2B8]/40 uppercase tracking-widest mb-1">
            Director's Notes <span className="normal-case text-white/20">(style, pace, accent)</span>
          </p>
          <textarea
            value={podcastDirectorNote}
            onChange={e => setPodcastDirectorNote(e.target.value)}
            placeholder={`Style: Infectious enthusiasm, like two best friends.\nPace: Energetic, no dead air.\nAccent: American GenZ`}
            className="w-full min-h-[72px] bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-[10px] text-white/50 font-mono focus:outline-none focus:border-[#D5FF40]/50 resize-none leading-relaxed"
          />
        </div>

        {/* Audio tag chips */}
        <div>
          <p className="text-[7px] font-black text-[#C0C2B8]/40 uppercase tracking-widest mb-1.5">
            Audio Tags <span className="normal-case text-white/20">— click to copy, paste into script</span>
          </p>
          <div className="flex flex-wrap gap-1">
            {['[excitedly]','[whispers]','[laughs]','[shouting]','[sarcastic]','[serious]','[sighs]','[giggles]','[curious]','[amazed]','[tired]','[crying]','[gasp]','[panicked]','[trembling]'].map(tag => (
              <button
                key={tag}
                type="button"
                onClick={() => navigator.clipboard.writeText(tag)}
                className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[7px] font-mono text-[#C0C2B8]/60 hover:bg-[#D5FF40]/10 hover:border-[#D5FF40]/30 hover:text-[#D5FF40] transition-all cursor-pointer"
                title="Click to copy"
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        <p className="text-[7px] text-[#C0C2B8]/40 font-mono uppercase tracking-widest leading-relaxed">
          Host images stay separate from UGC assets. Gallery is shared.
        </p>
      </section>

      {/* Product Scan */}
      <section className="space-y-3 border-t border-white/10 pt-4">
        <h2 className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] flex items-center gap-1.5">
          <Search size={10} className="text-[#D5FF40]" /> Product Scan
        </h2>
        <button
          onClick={() => void analyzeProduct()}
          disabled={isAnalyzing || !podcastProductImg}
          className={`w-full py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 cursor-pointer ${
            isAnalyzing ? 'bg-white/5 text-white/20 cursor-not-allowed' :
            !podcastProductImg ? 'bg-white/5 text-white/10 cursor-not-allowed border border-white/5' :
            'bg-[#D5FF40]/15 border border-[#D5FF40]/30 text-[#D5FF40] hover:bg-[#D5FF40] hover:text-black'
          }`}
        >
          {isAnalyzing ? <><Loader2 size={10} className="animate-spin" /> Scanning…</> : <><Search size={10} /> {productAnalysis ? 'Re-Scan Product' : 'Scan Product'}</>}
        </button>
        {productAnalysis && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
            {productAnalysis.productName && <p className="text-[10px] font-black text-white tracking-wide leading-tight">{productAnalysis.productName}</p>}
            {productAnalysis.description && <p className="text-[8px] text-[#C0C2B8]/60 font-mono leading-relaxed line-clamp-4">{productAnalysis.description}</p>}
            {Array.isArray(productAnalysis.keyBenefits) && productAnalysis.keyBenefits.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {(productAnalysis.keyBenefits as string[]).slice(0, 4).map((b: string, i: number) => (
                  <span key={i} className="px-1.5 py-0.5 rounded-md bg-[#D5FF40]/10 border border-[#D5FF40]/20 text-[7px] font-black text-[#D5FF40] uppercase tracking-widest">{b}</span>
                ))}
              </div>
            )}
          </motion.div>
        )}
        {!podcastProductImg && <p className="text-[7px] text-[#C0C2B8]/40 font-mono uppercase tracking-widest text-center">Upload a product image first</p>}
      </section>
    </div>
  );
}

