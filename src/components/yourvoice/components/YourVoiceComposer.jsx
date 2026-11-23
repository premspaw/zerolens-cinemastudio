import React from 'react';
import {
  Sparkles,
  Mic,
  ChevronDown,
  Check,
  Search,
  Loader2,
  Play,
  Globe,
  SlidersHorizontal,
  Clock,
  Music,
  CopyPlus,
  AudioLines,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  VOICES,
  LANGUAGE_GROUPS,
  STYLES,
  PACES,
  ACCENTS,
  SAMPLE_TAGS,
  TTS_ENGINES,
  ELEVENLABS_MODELS,
  SFX_QUICK_PROMPTS,
} from '../yourVoiceConstants';

export default function YourVoiceComposer({
  studioMode,
  setStudioMode,
  ttsEngine,
  setTtsEngine,
  insertTag,
  textareaRef,
  prompt,
  setPrompt,
  handleGenerate,
  voicePickerRef,
  isVoicePickerOpen,
  setIsVoicePickerOpen,
  currentVoiceObj,
  voiceName,
  setVoiceName,
  genderFilter,
  setGenderFilter,
  femaleVoices,
  maleVoices,
  voiceSearchQuery,
  setVoiceSearchQuery,
  filteredVoices,
  // ElevenLabs props
  allElevenLabsVoices,
  filteredElevenVoices,
  clonedVoices,
  selectedElevenVoiceId,
  setSelectedElevenVoiceId,
  currentElevenVoiceObj,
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
  sfxDuration,
  setSfxDuration,
  sfxPromptInfluence,
  setSfxPromptInfluence,
  // Shared props
  playingPreviewId,
  playPreview,
  selectedLanguage,
  setSelectedLanguage,
  selectedStyle,
  setSelectedStyle,
  showMoreDirectives,
  setShowMoreDirectives,
  selectedPace,
  setSelectedPace,
  selectedAccent,
  setSelectedAccent,
  getEstimatedShorts,
  generating,
}) {
  const isSfx = studioMode === 'sfx';
  const isElevenTts = !isSfx && ttsEngine === 'elevenlabs';

  return (
    <footer className="shrink-0 p-2.5 sm:p-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[#07070a] border-t border-white/10 z-30 font-['Poppins',sans-serif]">
      <div className="max-w-4xl mx-auto w-full space-y-2">

        {/* Top Quick Bar: Tags for Gemini TTS, Quick Prompts for SFX, or Engine Info for ElevenLabs */}
        {isSfx ? (
          <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1 text-[11px]">
            <span className="text-[9px] font-black uppercase tracking-wider text-[#C0C2B8]/50 shrink-0 mr-1 flex items-center gap-1">
              <AudioLines className="w-3 h-3 text-[#D5FF40]" /> SFX Ideas:
            </span>
            {SFX_QUICK_PROMPTS.map((p) => (
              <button
                key={p.title}
                type="button"
                onClick={() => {
                  setPrompt(p.text);
                  textareaRef?.current?.focus();
                }}
                className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-[#D5FF40]/15 border border-white/10 hover:border-[#D5FF40]/40 text-white/70 hover:text-[#D5FF40] transition-all shrink-0 text-[10px] font-semibold cursor-pointer"
              >
                {p.title}
              </button>
            ))}
          </div>
        ) : !isElevenTts ? (
          <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1 text-[11px]">
            <span className="text-[9px] font-black uppercase tracking-wider text-[#C0C2B8]/50 shrink-0 mr-1 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#D5FF40]" /> Quick Tags:
            </span>
            {SAMPLE_TAGS.map(t => (
              <button
                key={t.tag}
                type="button"
                onClick={() => insertTag(t.tag)}
                className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-[#D5FF40]/15 border border-white/10 hover:border-[#D5FF40]/40 text-white/70 hover:text-[#D5FF40] transition-all shrink-0 flex items-center gap-1 font-mono text-[10px] cursor-pointer shadow-sm active:scale-95"
              >
                <span>{t.emoji}</span>
                <span>{t.tag}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 pb-1 text-[10.5px] text-[#C0C2B8]/70">
            <span className="flex items-center gap-1.5 truncate">
              <Sparkles className="w-3 h-3 text-purple-400 shrink-0" />
              <span>ElevenLabs Pro TTS · Supports premade & your cloned voices across 29+ languages</span>
            </span>
            <button
              type="button"
              onClick={() => setStudioMode('clone')}
              className="shrink-0 flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 text-[#D5FF40] border border-[#D5FF40]/30 font-bold text-[10px] cursor-pointer"
            >
              <CopyPlus className="w-3 h-3" />
              <span>Clone a Voice</span>
            </button>
          </div>
        )}

        {/* Main Chat Box Container with Inline Settings Bar */}
        <div className="rounded-2xl border border-white/10 bg-[#12121a]/95 p-2 sm:p-3 shadow-2xl backdrop-blur-2xl flex flex-col sm:flex-row items-stretch sm:items-center gap-3 focus-within:border-[#D5FF40]/60 focus-within:shadow-[0_0_30px_rgba(213,255,64,0.15)] transition-all relative">

          {/* Left/Center: Textarea + Full Inline Settings Bar */}
          <div className="flex-1 flex flex-col justify-between min-h-[72px] sm:min-h-[84px] space-y-2.5">

            {/* Text input */}
            <textarea
              ref={textareaRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleGenerate();
                }
              }}
              placeholder={
                isSfx
                  ? 'Describe any sound effect (e.g., "Heavy wooden door creaking open in a quiet hall")...'
                  : isElevenTts
                  ? 'Type your script for ElevenLabs speech synthesis... (Enter to generate, Shift+Enter for new line)'
                  : 'Type your message to convert to speech... (Press Enter to generate, Shift+Enter for new line)'
              }
              rows={2}
              className="w-full bg-transparent px-2 pt-1 text-xs sm:text-sm text-white placeholder-white/25 outline-none resize-none leading-relaxed font-sans"
            />

            {/* CHAT BAR SETTINGS ROW */}
            <div className="flex flex-wrap items-center gap-2 px-1 pt-1.5 border-t border-white/5 text-[11px]">

              {/* TTS ENGINE SWITCHER (Gemini TTS vs ElevenLabs) */}
              {!isSfx && (
                <div className="flex items-center bg-black/60 p-0.5 rounded-xl border border-white/10 text-[10px] font-bold">
                  {TTS_ENGINES.map((eng) => {
                    const active = ttsEngine === eng.id;
                    return (
                      <button
                        key={eng.id}
                        type="button"
                        onClick={() => {
                          setTtsEngine(eng.id);
                          setGenderFilter('all');
                          setVoiceSearchQuery('');
                        }}
                        className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                          active
                            ? eng.id === 'elevenlabs'
                              ? 'bg-purple-500 text-white font-black shadow-sm'
                              : 'bg-[#D5FF40] text-black font-black shadow-sm'
                            : 'text-[#C0C2B8] hover:text-white'
                        }`}
                        title={eng.desc}
                      >
                        {eng.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* VOICE PICKER (Gemini OR ElevenLabs) */}
              {!isSfx && (
                <div className="relative" ref={voicePickerRef}>
                  <button
                    type="button"
                    onClick={() => setIsVoicePickerOpen(!isVoicePickerOpen)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-white border border-white/10 hover:border-[#D5FF40]/40 transition-all font-bold cursor-pointer shadow-sm"
                    title="Select voice"
                  >
                    <Mic className="w-3.5 h-3.5 text-[#D5FF40]" />
                    <span className="text-[#D5FF40] text-[10.5px] max-w-[120px] truncate">
                      {isElevenTts
                        ? (currentElevenVoiceObj?.name || 'Rachel')
                        : `${currentVoiceObj?.gender === 'Female' ? '♀' : '♂'} ${voiceName}`}
                    </span>
                    <span className="text-[9px] text-[#C0C2B8] uppercase bg-white/5 px-1 py-0.2 rounded font-mono">
                      {isElevenTts
                        ? (currentElevenVoiceObj?.category === 'cloned' ? 'Cloned' : currentElevenVoiceObj?.gender || '11L')
                        : currentVoiceObj?.gender}
                    </span>
                    <ChevronDown className={`w-3 h-3 text-white/40 transition-transform ${isVoicePickerOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {/* Popover Menu */}
                  <AnimatePresence>
                    {isVoicePickerOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.96 }}
                        transition={{ duration: 0.15 }}
                        className="absolute bottom-full left-0 mb-2 w-[min(calc(100vw-2rem),25rem)] max-h-[65dvh] overflow-y-auto bg-[#111118] border border-white/20 rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.9)] p-3 z-[60] space-y-2.5"
                      >
                        <div className="flex items-center justify-between border-b border-white/5 pb-2">
                          <span className="text-[10px] font-black uppercase tracking-wider text-white/40 flex items-center gap-1.5">
                            <Mic className="w-3 h-3 text-[#D5FF40]" />
                            {isElevenTts ? 'ElevenLabs Voices' : 'Gemini Studio Voices'}
                          </span>
                          <span className="text-[9px] font-mono text-[#D5FF40]">
                            {isElevenTts
                              ? `${allElevenLabsVoices.length} Voices (${clonedVoices.length} Cloned)`
                              : `${VOICES.length} Voices · All Languages`}
                          </span>
                        </div>

                        {/* Filter Tabs */}
                        <div className="flex items-center bg-black/60 p-1 rounded-xl border border-white/5 text-[10px] font-bold gap-0.5">
                          <button
                            type="button"
                            onClick={() => setGenderFilter('all')}
                            className={`flex-1 py-1 rounded-lg transition-all cursor-pointer ${
                              genderFilter === 'all' ? 'bg-[#D5FF40] text-black shadow-sm font-black' : 'text-[#C0C2B8] hover:text-white'
                            }`}
                          >
                            All
                          </button>
                          {isElevenTts && (
                            <button
                              type="button"
                              onClick={() => setGenderFilter('Cloned')}
                              className={`flex-1 py-1 rounded-lg transition-all cursor-pointer ${
                                genderFilter === 'Cloned' ? 'bg-[#D5FF40] text-black shadow-sm font-black' : 'text-[#C0C2B8] hover:text-white'
                              }`}
                            >
                              Cloned ({clonedVoices.length})
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setGenderFilter('Female')}
                            className={`flex-1 py-1 rounded-lg transition-all cursor-pointer ${
                              genderFilter === 'Female' ? 'bg-[#D5FF40] text-black shadow-sm font-black' : 'text-[#C0C2B8] hover:text-white'
                            }`}
                          >
                            ♀ Female {!isElevenTts && `(${femaleVoices.length})`}
                          </button>
                          <button
                            type="button"
                            onClick={() => setGenderFilter('Male')}
                            className={`flex-1 py-1 rounded-lg transition-all cursor-pointer ${
                              genderFilter === 'Male' ? 'bg-[#D5FF40] text-black shadow-sm font-black' : 'text-[#C0C2B8] hover:text-white'
                            }`}
                          >
                            ♂ Male {!isElevenTts && `(${maleVoices.length})`}
                          </button>
                        </div>

                        {/* Search input */}
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-white/30 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            placeholder="Filter voices..."
                            value={voiceSearchQuery}
                            onChange={(e) => setVoiceSearchQuery(e.target.value)}
                            className="w-full bg-black/50 border border-white/10 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-white/30 outline-none focus:border-[#D5FF40]/50 transition-colors"
                          />
                        </div>

                        {/* Scrollable voice list */}
                        <div className="max-h-56 overflow-y-auto custom-scrollbar space-y-1 pr-1">
                          {isElevenTts ? (
                            filteredElevenVoices.length === 0 ? (
                              <div className="py-6 text-center text-[11px] text-white/40">
                                {genderFilter === 'Cloned'
                                  ? 'No cloned voices yet. Use the Voice Clone tab to create one!'
                                  : 'No matching voices found.'}
                              </div>
                            ) : (
                              filteredElevenVoices.map((v) => {
                                const isSelected = v.voice_id === selectedElevenVoiceId;
                                const isPreviewPlaying = playingPreviewId === v.voice_id;
                                return (
                                  <div
                                    key={v.voice_id}
                                    onClick={() => {
                                      setSelectedElevenVoiceId(v.voice_id);
                                      setIsVoicePickerOpen(false);
                                    }}
                                    className={`p-2 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                      isSelected
                                        ? 'bg-[#D5FF40]/15 border-[#D5FF40] shadow-sm'
                                        : 'bg-white/[0.02] border-transparent hover:bg-white/[0.05] hover:border-white/10'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0 ${
                                        isSelected ? 'bg-[#D5FF40] text-black' : 'bg-white/5 text-white/60'
                                      }`}>
                                        {isSelected ? <Check className="w-3.5 h-3.5 stroke-[3px]" /> : v.name.substring(0, 2).toUpperCase()}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                          <span className={`text-xs font-bold truncate ${isSelected ? 'text-[#D5FF40]' : 'text-white'}`}>
                                            {v.name}
                                          </span>
                                          {v.category === 'cloned' ? (
                                            <span className="text-[8px] font-black uppercase bg-purple-500/20 text-purple-300 px-1 py-0.2 rounded">
                                              Cloned
                                            </span>
                                          ) : (
                                            <span className={`text-[8px] font-mono px-1 py-0.2 rounded ${
                                              v.gender === 'Female' ? 'bg-pink-500/10 text-pink-300' : 'bg-blue-500/10 text-blue-300'
                                            }`}>
                                              {v.gender}
                                            </span>
                                          )}
                                        </div>
                                        <p className="text-[9px] text-[#C0C2B8] truncate">
                                          {(v.tags || []).join(', ') || v.description || 'ElevenLabs Voice'}
                                        </p>
                                      </div>
                                    </div>

                                    {v.preview_url && (
                                      <button
                                        type="button"
                                        onClick={(e) => playPreview(v, e)}
                                        className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition-all ${
                                          isPreviewPlaying
                                            ? 'bg-[#D5FF40] text-black scale-105'
                                            : 'bg-white/5 text-white/40 hover:bg-[#D5FF40]/20 hover:text-[#D5FF40]'
                                        }`}
                                        title={`Preview ${v.name}`}
                                      >
                                        {isPreviewPlaying ? (
                                          <Loader2 className="w-3 h-3 animate-spin" />
                                        ) : (
                                          <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                                        )}
                                      </button>
                                    )}
                                  </div>
                                );
                              })
                            )
                          ) : (
                            filteredVoices.map(v => {
                              const isSelected = v.name === voiceName;
                              const isPreviewPlaying = playingPreviewId === v.name;
                              return (
                                <div
                                  key={v.name}
                                  onClick={() => {
                                    setVoiceName(v.name);
                                    setIsVoicePickerOpen(false);
                                  }}
                                  className={`p-2 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                    isSelected
                                      ? 'bg-[#D5FF40]/15 border-[#D5FF40] shadow-sm'
                                      : 'bg-white/[0.02] border-transparent hover:bg-white/[0.05] hover:border-white/10'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0 ${
                                      isSelected ? 'bg-[#D5FF40] text-black' : 'bg-white/5 text-white/60'
                                    }`}>
                                      {isSelected ? <Check className="w-3.5 h-3.5 stroke-[3px]" /> : v.name.substring(0, 2).toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5">
                                        <span className={`text-xs font-bold truncate ${isSelected ? 'text-[#D5FF40]' : 'text-white'}`}>
                                          {v.name}
                                        </span>
                                        <span className={`text-[8px] font-mono px-1 py-0.2 rounded ${
                                          v.gender === 'Female' ? 'bg-pink-500/10 text-pink-300' : 'bg-blue-500/10 text-blue-300'
                                        }`}>
                                          {v.gender}
                                        </span>
                                      </div>
                                      <p className="text-[9px] text-[#C0C2B8] truncate">{v.tags.join(', ')}</p>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={(e) => playPreview(v.name, e)}
                                    className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition-all ${
                                      isPreviewPlaying
                                        ? 'bg-[#D5FF40] text-black scale-105'
                                        : 'bg-white/5 text-white/40 hover:bg-[#D5FF40]/20 hover:text-[#D5FF40]'
                                    }`}
                                    title={`Listen to sample of ${v.name}`}
                                  >
                                    {isPreviewPlaying ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                                    )}
                                  </button>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* ELEVENLABS MODEL SELECTOR */}
              {isElevenTts && (
                <div className="relative flex items-center">
                  <Sparkles className="w-3 h-3 text-purple-400 absolute left-2 pointer-events-none" />
                  <select
                    value={elevenModelId}
                    onChange={(e) => setElevenModelId(e.target.value)}
                    className="bg-[#181822] hover:bg-[#1f1f2c] [color-scheme:dark] border border-white/15 hover:border-purple-400/40 rounded-xl pl-6 pr-6 py-1.5 text-[10.5px] font-bold text-white outline-none cursor-pointer transition-all appearance-none"
                    title="Select ElevenLabs model"
                  >
                    {ELEVENLABS_MODELS.map((m) => (
                      <option key={m.id} value={m.id} className="bg-[#111118] text-white">
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3 h-3 text-white/40 absolute right-2 pointer-events-none" />
                </div>
              )}

              {/* GEMINI LANGUAGE & STYLE CONTROLS */}
              {!isSfx && !isElevenTts && (
                <>
                  <div className="relative flex items-center">
                    <Globe className="w-3 h-3 text-[#D5FF40] absolute left-2 pointer-events-none" />
                    <select
                      value={selectedLanguage}
                      onChange={(e) => setSelectedLanguage(e.target.value)}
                      className="bg-[#181822] hover:bg-[#1f1f2c] [color-scheme:dark] border border-white/15 hover:border-[#D5FF40]/40 rounded-xl pl-6 pr-6 py-1.5 text-[10.5px] font-bold text-white outline-none cursor-pointer transition-all appearance-none"
                      title="Select output language"
                    >
                      {LANGUAGE_GROUPS.map(group => (
                        <optgroup key={group.id} label={group.label} className="bg-[#111118] text-white">
                          {group.languages.map(l => (
                            <option key={l.value} value={l.value} className="bg-[#111118] text-white">
                              {l.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    <ChevronDown className="w-3 h-3 text-white/40 absolute right-2 pointer-events-none" />
                  </div>

                  <div className="relative flex items-center">
                    <Sparkles className="w-3 h-3 text-amber-400 absolute left-2 pointer-events-none" />
                    <select
                      value={selectedStyle}
                      onChange={(e) => setSelectedStyle(e.target.value)}
                      className="bg-[#181822] hover:bg-[#1f1f2c] [color-scheme:dark] border border-white/15 hover:border-[#D5FF40]/40 rounded-xl pl-6 pr-6 py-1.5 text-[10.5px] font-bold text-white outline-none cursor-pointer transition-all appearance-none"
                      title="Select vocal style"
                    >
                      {STYLES.map(s => (
                        <option key={s.value} value={s.value} className="bg-[#111118] text-white">
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3 h-3 text-white/40 absolute right-2 pointer-events-none" />
                  </div>
                </>
              )}

              {/* SFX INLINE CONTROLS */}
              {isSfx && (
                <>
                  <div className="flex items-center gap-1.5 bg-[#181822] border border-white/15 rounded-xl px-2.5 py-1">
                    <Clock className="w-3 h-3 text-[#D5FF40]" />
                    <span className="text-[10px] text-white/60">Duration:</span>
                    <select
                      value={sfxDuration}
                      onChange={(e) => setSfxDuration(e.target.value)}
                      className="bg-transparent [color-scheme:dark] text-[10.5px] font-bold text-white outline-none cursor-pointer"
                    >
                      <option value="" className="bg-[#111118]">Auto</option>
                      <option value="1" className="bg-[#111118]">1s</option>
                      <option value="2" className="bg-[#111118]">2s</option>
                      <option value="4" className="bg-[#111118]">4s</option>
                      <option value="8" className="bg-[#111118]">8s</option>
                      <option value="15" className="bg-[#111118]">15s</option>
                      <option value="22" className="bg-[#111118]">22s</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2 bg-[#181822] border border-white/15 rounded-xl px-2.5 py-1">
                    <span className="text-[10px] text-white/60">Prompt Influence:</span>
                    <input
                      type="range"
                      min="0.1"
                      max="1"
                      step="0.05"
                      value={sfxPromptInfluence}
                      onChange={(e) => setSfxPromptInfluence(Number(e.target.value))}
                      className="w-16 accent-[#D5FF40] cursor-pointer"
                    />
                    <span className="text-[10px] font-mono text-[#D5FF40]">{Math.round(sfxPromptInfluence * 100)}%</span>
                  </div>
                </>
              )}

              {/* MORE SETTINGS TOGGLE (Pace/Accent for Gemini, Voice Tuning for ElevenLabs) */}
              {!isSfx && (
                <button
                  type="button"
                  onClick={() => setShowMoreDirectives(!showMoreDirectives)}
                  className={`flex items-center gap-1 px-2 py-1 rounded-xl border text-[10px] font-bold transition-all cursor-pointer ${
                    showMoreDirectives
                      ? 'bg-[#D5FF40]/15 border-[#D5FF40]/40 text-[#D5FF40]'
                      : 'bg-white/[0.02] border-white/10 text-white/50 hover:text-white'
                  }`}
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>{isElevenTts ? 'Voice Tuning' : 'Pace & Accent'}</span>
                </button>
              )}

              {/* Character & shorts counter */}
              <div className="ml-auto hidden md:flex items-center gap-2 font-mono text-[10px] text-[#C0C2B8]/50">
                <span>{prompt.length} chars</span>
                <span>•</span>
                <span className="text-[#D5FF40] font-bold">~{getEstimatedShorts()}⚡</span>
              </div>
            </div>

            {/* EXPANDED TUNING ROW */}
            <AnimatePresence>
              {showMoreDirectives && !isSfx && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex flex-wrap items-center gap-3 pt-1.5 border-t border-white/5 overflow-hidden text-[10px]"
                >
                  {isElevenTts ? (
                    <>
                      <label className="flex items-center gap-1.5 text-white/70">
                        <span>Stability</span>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={elevenStability}
                          onChange={(e) => setElevenStability(Number(e.target.value))}
                          className="w-16 accent-[#D5FF40] cursor-pointer"
                        />
                        <span className="font-mono text-[#D5FF40]">{Math.round(elevenStability * 100)}%</span>
                      </label>

                      <label className="flex items-center gap-1.5 text-white/70">
                        <span>Similarity</span>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={elevenSimilarity}
                          onChange={(e) => setElevenSimilarity(Number(e.target.value))}
                          className="w-16 accent-[#D5FF40] cursor-pointer"
                        />
                        <span className="font-mono text-[#D5FF40]">{Math.round(elevenSimilarity * 100)}%</span>
                      </label>

                      <label className="flex items-center gap-1.5 text-white/70">
                        <span>Style</span>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={elevenStyle}
                          onChange={(e) => setElevenStyle(Number(e.target.value))}
                          className="w-16 accent-[#D5FF40] cursor-pointer"
                        />
                        <span className="font-mono text-[#D5FF40]">{Math.round(elevenStyle * 100)}%</span>
                      </label>

                      <label className="flex items-center gap-1.5 text-white/70">
                        <span>Speed</span>
                        <input
                          type="range"
                          min="0.7"
                          max="1.2"
                          step="0.05"
                          value={elevenSpeed}
                          onChange={(e) => setElevenSpeed(Number(e.target.value))}
                          className="w-14 accent-[#D5FF40] cursor-pointer"
                        />
                        <span className="font-mono text-[#D5FF40]">{elevenSpeed.toFixed(2)}x</span>
                      </label>

                      <label className="flex items-center gap-1 text-white/70 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={elevenSpeakerBoost}
                          onChange={(e) => setElevenSpeakerBoost(e.target.checked)}
                          className="accent-[#D5FF40]"
                        />
                        <span>Speaker Boost</span>
                      </label>
                    </>
                  ) : (
                    <>
                      <div className="relative flex items-center">
                        <Clock className="w-3 h-3 text-cyan-400 absolute left-2 pointer-events-none" />
                        <select
                          value={selectedPace}
                          onChange={(e) => setSelectedPace(e.target.value)}
                          className="bg-[#181822] [color-scheme:dark] border border-white/15 rounded-xl pl-6 pr-6 py-1.5 text-[10px] font-semibold text-white outline-none cursor-pointer appearance-none"
                        >
                          {PACES.map(p => (
                            <option key={p.value} value={p.value} className="bg-[#111118] text-white">{p.label}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-3 h-3 text-white/40 absolute right-2 pointer-events-none" />
                      </div>

                      <div className="relative flex items-center">
                        <Globe className="w-3 h-3 text-purple-400 absolute left-2 pointer-events-none" />
                        <select
                          value={selectedAccent}
                          onChange={(e) => setSelectedAccent(e.target.value)}
                          className="bg-[#181822] [color-scheme:dark] border border-white/15 rounded-xl pl-6 pr-6 py-1.5 text-[10px] font-semibold text-white outline-none cursor-pointer appearance-none"
                        >
                          {ACCENTS.map(a => (
                            <option key={a.value} value={a.value} className="bg-[#111118] text-white">{a.label}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-3 h-3 text-white/40 absolute right-2 pointer-events-none" />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPace('Default');
                          setSelectedAccent('Neutral');
                        }}
                        className="text-[9.5px] text-white/40 hover:text-white underline cursor-pointer ml-1"
                      >
                        Reset
                      </button>
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

          </div>

          {/* Right-hand Side: Generate Button */}
          <button
            onClick={handleGenerate}
            disabled={generating || !prompt.trim()}
            className={`w-full sm:w-36 md:w-40 h-12 sm:h-20 rounded-xl flex sm:flex-col items-center justify-center gap-2 sm:gap-1 font-black uppercase tracking-wider text-black transition-all cursor-pointer shrink-0 select-none shadow-xl ${
              generating || !prompt.trim()
                ? 'bg-white/10 text-white/25 border border-white/5 cursor-not-allowed shadow-none'
                : 'bg-[#D5FF40] hover:bg-[#e4ff70] active:scale-95 shadow-[0_0_25px_rgba(213,255,64,0.3)] hover:shadow-[0_0_35px_rgba(213,255,64,0.5)]'
            }`}
            title={isSfx ? 'Generate sound effect' : 'Generate speech audio'}
          >
            {generating ? (
              <>
                <Loader2 className="w-6 h-6 animate-spin text-black" />
                <span className="text-[11px] font-black">CREATING...</span>
              </>
            ) : (
              <>
                <div className="flex items-center gap-1.5">
                  {isSfx ? <AudioLines className="w-5 h-5" /> : <Music className="w-5 h-5 fill-black stroke-black" />}
                  <span className="text-sm font-black tracking-tight">{isSfx ? 'GEN SFX' : 'GENERATE'}</span>
                </div>
                <span className="text-[9px] font-mono tracking-widest bg-black/15 px-2 py-0.5 rounded-full font-bold">
                  {getEstimatedShorts()}⚡ SHORTS
                </span>
              </>
            )}
          </button>

        </div>

      </div>
    </footer>
  );
}
