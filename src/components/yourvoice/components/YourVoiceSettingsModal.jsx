import React from 'react';
import { 
  SlidersHorizontal, 
  X, 
  Mic, 
  Sparkles, 
  Search, 
  Check, 
  Loader2, 
  Play, 
  Clock, 
  Globe 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  VOICES, 
  STYLES, 
  PACES, 
  ACCENTS, 
  LANGUAGES,
  LANGUAGE_GROUPS,
  TTS_ENGINES,
  ELEVENLABS_MODELS
} from '../yourVoiceConstants';

export default function YourVoiceSettingsModal({
  isSettingsOpen,
  setIsSettingsOpen,
  activeSettingsTab,
  setActiveSettingsTab,
  ttsEngine,
  setTtsEngine,
  genderFilter,
  setGenderFilter,
  femaleVoices,
  maleVoices,
  voiceSearchQuery,
  setVoiceSearchQuery,
  filteredVoices,
  filteredElevenVoices,
  allElevenLabsVoices,
  clonedVoices,
  selectedElevenVoiceId,
  setSelectedElevenVoiceId,
  elevenModelId,
  setElevenModelId,
  elevenStability,
  setElevenStability,
  elevenSimilarity,
  setElevenSimilarity,
  elevenStyle,
  setElevenStyle,
  elevenSpeakerBoost,
  setElevenSpeakerBoost,
  elevenSpeed,
  setElevenSpeed,
  voiceName,
  setVoiceName,
  playingPreviewId,
  playPreview,
  selectedStyle,
  setSelectedStyle,
  selectedPace,
  setSelectedPace,
  selectedAccent,
  setSelectedAccent,
  selectedLanguage,
  setSelectedLanguage,
  currentVoiceObj,
  activeVoiceDisplayName
}) {
  const isEleven = ttsEngine === 'elevenlabs';
  return (
    <AnimatePresence>
      {isSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md font-['Poppins',sans-serif]">
          
          {/* Modal backdrop tap to close */}
          <div 
            className="absolute inset-0"
            onClick={() => setIsSettingsOpen(false)}
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="relative w-full max-w-3xl max-h-[85vh] bg-[#0C0C0E] border border-white/15 rounded-3xl shadow-2xl flex flex-col overflow-hidden z-10"
          >
            
            {/* Modal Header */}
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between bg-zinc-950/60">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#D5FF40]/20 border border-[#D5FF40]/30 flex items-center justify-center">
                  <SlidersHorizontal className="w-4 h-4 text-[#D5FF40]" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-white">Voice Studio Settings</h3>
                  <p className="text-[10px] text-[#C0C2B8]">Select voices and directorial performance controls</p>
                </div>
              </div>

              <button
                onClick={() => setIsSettingsOpen(false)}
                className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Navigation Tabs inside Settings */}
            <div className="flex flex-wrap items-center justify-between border-b border-white/5 px-4 sm:px-6 bg-black/40 gap-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setActiveSettingsTab('voice')}
                  className={`py-3 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeSettingsTab === 'voice' 
                      ? 'border-[#D5FF40] text-[#D5FF40]' 
                      : 'border-transparent text-white/40 hover:text-white'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>Voices ({isEleven ? (allElevenLabsVoices?.length || 0) : VOICES.length})</span>
                </button>

                <button
                  onClick={() => setActiveSettingsTab('director')}
                  className={`py-3 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeSettingsTab === 'director' 
                      ? 'border-[#D5FF40] text-[#D5FF40]' 
                      : 'border-transparent text-white/40 hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isEleven ? 'ElevenLabs Controls' : "Director's Note"}</span>
                </button>
              </div>

              {/* Engine Switcher inside Modal */}
              <div className="flex items-center bg-black/60 p-0.5 rounded-xl border border-white/10 text-[10px] font-bold my-1.5">
                {TTS_ENGINES.map((eng) => (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() => {
                      setTtsEngine(eng.id);
                      setGenderFilter('all');
                    }}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                      ttsEngine === eng.id
                        ? eng.id === 'elevenlabs'
                          ? 'bg-purple-500 text-white font-black'
                          : 'bg-[#D5FF40] text-black font-black'
                        : 'text-[#C0C2B8] hover:text-white'
                    }`}
                  >
                    {eng.id === 'gemini' ? 'Google TTS' : '11Labs'}
                  </button>
                ))}
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-5">
              
              {/* TAB 1: Voice Profiles with Female and Male Segregation */}
              {activeSettingsTab === 'voice' && (
                <div className="space-y-4">
                  <p className="text-[10.5px] leading-relaxed text-white/50">
                    All {VOICES.length} studio voices with their base details — name · gender · pitch/style tags.
                    Voices are not locked to a language: any voice can speak all 10 languages
                    (International 5: English, Spanish, Mandarin, Arabic, French · India Regional 5: Hindi, Kannada, Telugu, Tamil, Malayalam).
                  </p>

                  {/* Filter & Search Bar */}
                  <div className="flex flex-col sm:flex-row items-center gap-3">
                    {/* Female / Male Filter Segment */}
                    <div className="flex items-center bg-black/60 p-1 rounded-xl border border-white/10 text-xs font-bold w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => setGenderFilter('all')}
                        className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                          genderFilter === 'all' ? 'bg-[#D5FF40] text-black shadow-sm font-black' : 'text-[#C0C2B8] hover:text-white'
                        }`}
                      >
                        All ({isEleven ? (allElevenLabsVoices?.length || 0) : VOICES.length})
                      </button>
                      {isEleven && (
                        <button
                          type="button"
                          onClick={() => setGenderFilter('Cloned')}
                          className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                            genderFilter === 'Cloned' ? 'bg-[#D5FF40] text-black shadow-sm font-black' : 'text-[#C0C2B8] hover:text-white'
                          }`}
                        >
                          <span>Cloned</span>
                          <span className="text-[10px] opacity-70 font-mono">({clonedVoices?.length || 0})</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setGenderFilter('Female')}
                        className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                          genderFilter === 'Female' ? 'bg-[#D5FF40] text-black shadow-sm font-black' : 'text-[#C0C2B8] hover:text-white'
                        }`}
                      >
                        <span>♀ Female</span>
                        <span className="text-[10px] opacity-70 font-mono">({femaleVoices.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setGenderFilter('Male')}
                        className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                          genderFilter === 'Male' ? 'bg-[#D5FF40] text-black shadow-sm font-black' : 'text-[#C0C2B8] hover:text-white'
                        }`}
                      >
                        <span>♂ Male</span>
                        <span className="text-[10px] opacity-70 font-mono">({maleVoices.length})</span>
                      </button>
                    </div>

                    {/* Search input */}
                    <div className="relative flex-1 w-full">
                      <Search className="w-4 h-4 text-white/30 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search voices by name or pitch (e.g. Kore, Soft, Clear)..."
                        value={voiceSearchQuery}
                        onChange={(e) => setVoiceSearchQuery(e.target.value)}
                        className="w-full bg-black/50 border border-white/10 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-white/30 outline-none focus:border-[#D5FF40]/50 transition-colors"
                      />
                    </div>
                  </div>

                  {/* Voices Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-[360px] overflow-y-auto custom-scrollbar pr-1">
                    {isEleven ? (
                      (filteredElevenVoices || []).map(v => {
                        const isSelected = v.voice_id === selectedElevenVoiceId;
                        const isPreviewPlaying = playingPreviewId === v.voice_id;

                        return (
                          <div
                            key={v.voice_id}
                            onClick={() => setSelectedElevenVoiceId(v.voice_id)}
                            className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-2.5 group ${
                              isSelected
                                ? 'bg-[#D5FF40]/10 border-[#D5FF40] shadow-[0_0_20px_rgba(213,255,64,0.15)]'
                                : 'bg-white/[0.02] border-white/5 hover:border-white/20 hover:bg-white/[0.04]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 transition-colors ${
                                isSelected ? 'bg-[#D5FF40] text-black' : 'bg-white/5 text-white/60 group-hover:text-white'
                              }`}>
                                {isSelected ? <Check className="w-4 h-4 stroke-[3px]" /> : v.name.substring(0, 2).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className={`text-xs font-black truncate ${isSelected ? 'text-[#D5FF40]' : 'text-white'}`}>
                                    {v.name}
                                  </span>
                                  {v.category === 'cloned' ? (
                                    <span className="text-[7.5px] font-black uppercase bg-purple-500/20 text-purple-300 px-1 py-0.2 rounded">
                                      Cloned
                                    </span>
                                  ) : (
                                    <span className={`text-[7.5px] font-mono px-1 py-0.2 rounded ${
                                      v.gender === 'Female' ? 'bg-pink-500/10 text-pink-300' : 'bg-blue-500/10 text-blue-300'
                                    }`}>
                                      {v.gender}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap gap-1 mt-0.5">
                                  {(v.tags || []).slice(0, 2).map(t => (
                                    <span key={t} className="text-[7.5px] bg-white/5 text-[#C0C2B8] px-1 py-0.2 rounded-full">
                                      {t}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>

                            {v.preview_url && (
                              <button
                                type="button"
                                onClick={(e) => playPreview(v, e)}
                                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all ${
                                  isPreviewPlaying
                                    ? 'bg-[#D5FF40] text-black scale-105'
                                    : 'bg-white/5 text-white/50 hover:bg-[#D5FF40]/20 hover:text-[#D5FF40]'
                                }`}
                                title={`Preview ${v.name}`}
                              >
                                {isPreviewPlaying ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Play className="w-3 h-3 fill-current ml-0.5" />
                                )}
                              </button>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      filteredVoices.map(v => {
                        const isSelected = v.name === voiceName;
                        const isPreviewPlaying = playingPreviewId === v.name;

                        return (
                          <div
                            key={v.name}
                            onClick={() => setVoiceName(v.name)}
                            className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-2.5 group ${
                              isSelected 
                                ? 'bg-[#D5FF40]/10 border-[#D5FF40] shadow-[0_0_20px_rgba(213,255,64,0.15)]' 
                                : 'bg-white/[0.02] border-white/5 hover:border-white/20 hover:bg-white/[0.04]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 transition-colors ${
                                isSelected ? 'bg-[#D5FF40] text-black' : 'bg-white/5 text-white/60 group-hover:text-white'
                              }`}>
                                {isSelected ? <Check className="w-4 h-4 stroke-[3px]" /> : v.name.substring(0, 2).toUpperCase()}
                              </div>

                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className={`text-xs font-black truncate ${isSelected ? 'text-[#D5FF40]' : 'text-white'}`}>
                                    {v.name}
                                  </span>
                                  <span className={`text-[7.5px] font-mono px-1 py-0.2 rounded ${
                                    v.gender === 'Female' ? 'bg-pink-500/10 text-pink-300' : 'bg-blue-500/10 text-blue-300'
                                  }`}>
                                    {v.gender}
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-1 mt-0.5">
                                  {v.tags.map(t => (
                                    <span key={t} className="text-[7.5px] bg-white/5 text-[#C0C2B8] px-1 py-0.2 rounded-full">
                                      {t}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>

                            {/* Play Preview Button */}
                            <button
                              type="button"
                              onClick={(e) => playPreview(v.name, e)}
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all ${
                                isPreviewPlaying 
                                  ? 'bg-[#D5FF40] text-black scale-105' 
                                  : 'bg-white/5 text-white/50 hover:bg-[#D5FF40]/20 hover:text-[#D5FF40]'
                              }`}
                              title={`Preview ${v.name}`}
                            >
                              {isPreviewPlaying ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Play className="w-3 h-3 fill-current ml-0.5" />
                              )}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: Director's Note OR ElevenLabs Controls */}
              {activeSettingsTab === 'director' && isEleven && (
                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-white/40 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-purple-400" /> ElevenLabs Model
                    </label>
                    <select
                      value={elevenModelId}
                      onChange={(e) => setElevenModelId(e.target.value)}
                      className="w-full bg-black/60 [color-scheme:dark] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-[#D5FF40]/50 cursor-pointer font-bold"
                    >
                      {ELEVENLABS_MODELS.map((m) => (
                        <option key={m.id} value={m.id}>{m.label} — {m.badge}</option>
                      ))}
                    </select>
                    <p className="text-[10px] text-[#C0C2B8]">
                      {ELEVENLABS_MODELS.find((m) => m.id === elevenModelId)?.desc}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5 p-3.5 rounded-2xl bg-white/[0.02] border border-white/10">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-white">Stability</span>
                        <span className="font-mono text-[#D5FF40]">{Math.round(elevenStability * 100)}%</span>
                      </div>
                      <input type="range" min="0" max="1" step="0.05" value={elevenStability} onChange={(e) => setElevenStability(Number(e.target.value))} className="w-full accent-[#D5FF40] cursor-pointer" />
                      <p className="text-[9.5px] text-[#C0C2B8]">Lower = more expressive & variable · Higher = steadier narration</p>
                    </div>

                    <div className="space-y-1.5 p-3.5 rounded-2xl bg-white/[0.02] border border-white/10">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-white">Similarity Boost</span>
                        <span className="font-mono text-[#D5FF40]">{Math.round(elevenSimilarity * 100)}%</span>
                      </div>
                      <input type="range" min="0" max="1" step="0.05" value={elevenSimilarity} onChange={(e) => setElevenSimilarity(Number(e.target.value))} className="w-full accent-[#D5FF40] cursor-pointer" />
                      <p className="text-[9.5px] text-[#C0C2B8]">Higher keeps speech closer to the original / cloned voice</p>
                    </div>

                    <div className="space-y-1.5 p-3.5 rounded-2xl bg-white/[0.02] border border-white/10">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-white">Style Exaggeration</span>
                        <span className="font-mono text-[#D5FF40]">{Math.round(elevenStyle * 100)}%</span>
                      </div>
                      <input type="range" min="0" max="1" step="0.05" value={elevenStyle} onChange={(e) => setElevenStyle(Number(e.target.value))} className="w-full accent-[#D5FF40] cursor-pointer" />
                      <p className="text-[9.5px] text-[#C0C2B8]">Amplifies vocal personality (keep 0–30% for best stability)</p>
                    </div>

                    <div className="space-y-1.5 p-3.5 rounded-2xl bg-white/[0.02] border border-white/10">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-white">Speaking Speed</span>
                        <span className="font-mono text-[#D5FF40]">{elevenSpeed.toFixed(2)}x</span>
                      </div>
                      <input type="range" min="0.7" max="1.2" step="0.05" value={elevenSpeed} onChange={(e) => setElevenSpeed(Number(e.target.value))} className="w-full accent-[#D5FF40] cursor-pointer" />
                      <p className="text-[9.5px] text-[#C0C2B8]">Adjust pacing from 0.7x (slower) to 1.2x (faster)</p>
                    </div>
                  </div>

                  <label className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 cursor-pointer">
                    <div>
                      <p className="text-xs font-bold text-white">Speaker Boost</p>
                      <p className="text-[10px] text-[#C0C2B8]">Enhances voice clarity and similarity to the target speaker</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={elevenSpeakerBoost}
                      onChange={(e) => setElevenSpeakerBoost(e.target.checked)}
                      className="w-4 h-4 accent-[#D5FF40] cursor-pointer"
                    />
                  </label>
                </div>
              )}

              {/* TAB 2: Director's Note (Gemini TTS) */}
              {activeSettingsTab === 'director' && !isEleven && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    
                    {/* Style dropdown */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase tracking-wider text-white/40 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#D5FF40]" /> Vocal Style
                      </label>
                      <select
                        value={selectedStyle}
                        onChange={(e) => setSelectedStyle(e.target.value)}
                        className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-[#D5FF40]/50 cursor-pointer font-bold"
                      >
                        {STYLES.map(s => (
                          <option key={s.value} value={s.value}>{s.label}</option>
                        ))}
                      </select>
                      <p className="text-[9.5px] text-[#C0C2B8] italic">
                        {STYLES.find(s => s.value === selectedStyle)?.desc}
                      </p>
                    </div>

                    {/* Pace dropdown */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase tracking-wider text-white/40 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#D5FF40]" /> Speech Pace
                      </label>
                      <select
                        value={selectedPace}
                        onChange={(e) => setSelectedPace(e.target.value)}
                        className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-[#D5FF40]/50 cursor-pointer font-bold"
                      >
                        {PACES.map(p => (
                          <option key={p.value} value={p.value}>{p.label}</option>
                        ))}
                      </select>
                      <p className="text-[9.5px] text-[#C0C2B8] italic">
                        {PACES.find(p => p.value === selectedPace)?.desc}
                      </p>
                    </div>

                    {/* Accent dropdown */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase tracking-wider text-white/40 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-[#D5FF40]" /> Vocal Accent
                      </label>
                      <select
                        value={selectedAccent}
                        onChange={(e) => setSelectedAccent(e.target.value)}
                        className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-[#D5FF40]/50 cursor-pointer font-bold"
                      >
                        {ACCENTS.map(a => (
                          <option key={a.value} value={a.value}>{a.label}</option>
                        ))}
                      </select>
                      <p className="text-[9.5px] text-[#C0C2B8] italic">
                        {ACCENTS.find(a => a.value === selectedAccent)?.desc}
                      </p>
                    </div>

                    {/* Language dropdown */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase tracking-wider text-white/40 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-[#D5FF40]" /> Target Language
                      </label>
                      <select
                        value={selectedLanguage}
                        onChange={(e) => setSelectedLanguage(e.target.value)}
                        className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-[#D5FF40]/50 cursor-pointer font-bold"
                      >
                        {LANGUAGE_GROUPS.map(group => (
                          <optgroup key={group.id} label={group.label}>
                            {group.languages.map(l => (
                              <option key={l.value} value={l.value}>{l.label}</option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                      <p className="text-[9.5px] text-[#C0C2B8] italic">
                        {LANGUAGES.find(l => l.value === selectedLanguage)?.desc}
                      </p>
                    </div>

                  </div>
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-white/10 bg-zinc-950/60 flex items-center justify-between">
              <div className="text-[11px] text-[#C0C2B8]">
                Active: <strong className="text-white">{activeVoiceDisplayName || voiceName}</strong> · <strong className="text-white">{isEleven ? 'ElevenLabs' : selectedStyle}</strong> · <strong className="text-white">{selectedLanguage}</strong>
              </div>

              <button
                onClick={() => setIsSettingsOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-[#D5FF40] hover:bg-[#e4ff70] text-black font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md shadow-[#D5FF40]/20 active:scale-95"
              >
                Done & Apply
              </button>
            </div>

          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

