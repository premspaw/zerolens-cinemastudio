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
  ELEVENLABS_MODELS,
  SFX_QUICK_PROMPTS,
} from '../yourVoiceConstants';

export default function YourVoiceComposer({
  studioMode,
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
  const isGoogleTts = !isSfx && ttsEngine === 'gemini';
  const isElevenTts = !isSfx && ttsEngine === 'elevenlabs';
  const shortElevenName = (currentElevenVoiceObj?.name || 'Voice').split(' - ')[0];

  return (
    <footer className="shrink-0 w-full max-w-full overflow-x-hidden px-2 pt-1.5 pb-1 md:p-4 bg-[#07070a] border-t border-white/10 z-30 font-['Poppins',sans-serif]">
      <div className="max-w-4xl mx-auto w-full min-w-0 space-y-1.5">

        {/* Optional Quick Row: SFX Ideas OR Google TTS Direction Tags */}
        {isSfx && (
          <div className="flex items-center flex-nowrap gap-1 overflow-x-auto no-scrollbar pb-0.5 text-[10px]">
            <span className="text-[9px] font-black uppercase tracking-wider text-[#C0C2B8]/50 shrink-0 mr-0.5 flex items-center gap-1">
              <AudioLines className="w-3 h-3 text-[#D5FF40]" /> Ideas:
            </span>
            {SFX_QUICK_PROMPTS.map((p) => (
              <button
                key={p.title}
                type="button"
                onClick={() => {
                  setPrompt(p.text);
                  textareaRef?.current?.focus();
                }}
                className="px-2 py-0.5 rounded-lg bg-white/[0.04] hover:bg-[#D5FF40]/15 border border-white/10 hover:border-[#D5FF40]/40 text-white/70 hover:text-[#D5FF40] transition-all shrink-0 text-[9.5px] font-semibold cursor-pointer whitespace-nowrap"
              >
                {p.title}
              </button>
            ))}
          </div>
        )}

        {isGoogleTts && (
          <div className="flex items-center flex-nowrap gap-1 overflow-x-auto no-scrollbar pb-0.5 text-[10px]">
            <span className="text-[9px] font-black uppercase tracking-wider text-[#C0C2B8]/50 shrink-0 mr-0.5 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#D5FF40]" /> Tags:
            </span>
            {SAMPLE_TAGS.map((t) => (
              <button
                key={t.tag}
                type="button"
                onClick={() => insertTag(t.tag)}
                className="px-2 py-0.5 rounded-lg bg-white/[0.04] hover:bg-[#D5FF40]/15 border border-white/10 hover:border-[#D5FF40]/40 text-white/70 hover:text-[#D5FF40] transition-all shrink-0 flex items-center gap-1 font-mono text-[9.5px] cursor-pointer whitespace-nowrap"
              >
                <span>{t.emoji}</span>
                <span>{t.tag}</span>
              </button>
            ))}
          </div>
        )}

        {/* Main Chat Box Container — locked width, zero horizontal wobble on mobile */}
        <div className="w-full min-w-0 rounded-2xl border border-white/10 bg-[#12121a]/95 p-2 sm:p-2.5 shadow-2xl backdrop-blur-2xl flex flex-col sm:flex-row items-stretch sm:items-center gap-2 focus-within:border-[#D5FF40]/60 transition-colors relative">

          {/* Left/Center: Textarea + Compact Single-Lane Pills */}
          <div className="flex-1 min-w-0 flex flex-col justify-between space-y-1.5">
            {/* 16px on mobile prevents iOS Safari auto-zoom & viewport jump */}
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
                  ? 'Describe any sound effect...'
                  : isGoogleTts
                  ? 'Type script for Google speech (supports 10 languages & [tags])...'
                  : 'Type your script to generate realistic speech...'
              }
              rows={2}
              className="w-full min-w-0 bg-transparent px-1.5 pt-0.5 text-[16px] sm:text-sm text-white placeholder-white/25 outline-none resize-none leading-snug font-sans"
            />

            {/* SINGLE-LANE COMPACT PILLS ROW */}
            <div className="flex items-center flex-nowrap gap-1.5 px-0.5 pt-1.5 border-t border-white/5 text-[10px] overflow-x-auto no-scrollbar max-w-full">

              {/* Voice Picker Pill (ElevenLabs OR Google TTS) */}
              {!isSfx && (
                <div className="relative shrink-0" ref={voicePickerRef}>
                  <button
                    type="button"
                    onClick={() => setIsVoicePickerOpen(!isVoicePickerOpen)}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-white border border-white/10 hover:border-[#D5FF40]/40 transition-all font-bold cursor-pointer whitespace-nowrap"
                    title={isGoogleTts ? voiceName : (currentElevenVoiceObj?.name || 'Select voice')}
                  >
                    <Mic className="w-3 h-3 text-[#D5FF40] shrink-0" />
                    <span className="text-[#D5FF40] text-[10px] max-w-[82px] truncate">
                      {isGoogleTts
                        ? `${currentVoiceObj?.gender === 'Female' ? '♀' : '♂'} ${voiceName}`
                        : shortElevenName}
                    </span>
                    <ChevronDown className={`w-2.5 h-2.5 text-white/40 transition-transform shrink-0 ${isVoicePickerOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {/* Voice Picker Popover (fixed centered sheet on mobile, anchored popover on desktop) */}
                  <AnimatePresence>
                    {isVoicePickerOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.96 }}
                        transition={{ duration: 0.15 }}
                        className="fixed sm:absolute bottom-24 sm:bottom-full left-2.5 right-2.5 sm:left-0 sm:right-auto sm:mb-2 sm:w-96 max-h-[58dvh] overflow-y-auto bg-[#111118] border border-white/20 rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.95)] p-3 z-[90] space-y-2.5"
                      >
                        <div className="flex items-center justify-between border-b border-white/5 pb-2">
                          <span className="text-[10px] font-black uppercase tracking-wider text-white/50 flex items-center gap-1.5">
                            <Mic className="w-3 h-3 text-[#D5FF40]" />
                            {isGoogleTts ? 'Google Voices' : 'ElevenLabs Voices'}
                          </span>
                          <span className="text-[9px] font-mono text-[#D5FF40]">
                            {isGoogleTts
                              ? `${VOICES.length} Voices`
                              : `${allElevenLabsVoices.length} (${clonedVoices.length} Cloned)`}
                          </span>
                        </div>

                        {/* Filter Tabs */}
                        <div className="flex items-center bg-black/60 p-0.5 rounded-xl border border-white/5 text-[10px] font-bold gap-0.5">
                          {(isGoogleTts ? ['all', 'Female', 'Male'] : ['all', 'Cloned', 'Female', 'Male']).map((tab) => (
                            <button
                              key={tab}
                              type="button"
                              onClick={() => setGenderFilter(tab)}
                              className={`flex-1 py-1 rounded-lg transition-all cursor-pointer ${
                                genderFilter === tab ? 'bg-[#D5FF40] text-black font-black' : 'text-[#C0C2B8] hover:text-white'
                              }`}
                            >
                              {tab === 'all'
                                ? 'All'
                                : tab === 'Cloned'
                                ? `Cloned (${clonedVoices.length})`
                                : tab === 'Female'
                                ? `♀ Female${isGoogleTts ? ` (${femaleVoices.length})` : ''}`
                                : `♂ Male${isGoogleTts ? ` (${maleVoices.length})` : ''}`}
                            </button>
                          ))}
                        </div>

                        {/* Search */}
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-white/30 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            placeholder="Filter voices..."
                            value={voiceSearchQuery}
                            onChange={(e) => setVoiceSearchQuery(e.target.value)}
                            className="w-full bg-black/50 border border-white/10 rounded-lg pl-8 pr-3 py-1.5 text-[16px] sm:text-xs text-white placeholder-white/30 outline-none focus:border-[#D5FF40]/50"
                          />
                        </div>

                        {/* Voice List */}
                        <div className="max-h-52 overflow-y-auto custom-scrollbar space-y-1 pr-1">
                          {isElevenTts ? (
                            filteredElevenVoices.length === 0 ? (
                              <div className="py-5 text-center text-[11px] text-white/40">
                                {genderFilter === 'Cloned'
                                  ? 'No cloned voices yet. Open Clone tab to create one!'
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
                                        ? 'bg-[#D5FF40]/15 border-[#D5FF40]'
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
                                        <div className="flex items-center gap-1">
                                          <span className={`text-xs font-bold truncate ${isSelected ? 'text-[#D5FF40]' : 'text-white'}`}>
                                            {v.name}
                                          </span>
                                          {v.category === 'cloned' && (
                                            <span className="text-[8px] font-black uppercase bg-purple-500/20 text-purple-300 px-1 rounded">
                                              Cloned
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
                                            ? 'bg-[#D5FF40] text-black'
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
                            filteredVoices.map((v) => {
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
                                      ? 'bg-[#D5FF40]/15 border-[#D5FF40]'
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
                                      <div className="flex items-center gap-1">
                                        <span className={`text-xs font-bold truncate ${isSelected ? 'text-[#D5FF40]' : 'text-white'}`}>
                                          {v.name}
                                        </span>
                                        <span className={`text-[8px] font-mono px-1 rounded ${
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
                                        ? 'bg-[#D5FF40] text-black'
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

              {/* ElevenLabs Model Selector Pill */}
              {isElevenTts && (
                <div className="relative flex items-center shrink-0">
                  <Sparkles className="w-2.5 h-2.5 text-purple-400 absolute left-2 pointer-events-none" />
                  <select
                    value={elevenModelId}
                    onChange={(e) => setElevenModelId(e.target.value)}
                    className="bg-[#181822] hover:bg-[#1f1f2c] [color-scheme:dark] border border-white/15 hover:border-purple-400/40 rounded-lg pl-5 pr-5 py-1 text-[10px] font-bold text-white outline-none cursor-pointer appearance-none max-w-[114px]"
                    title="Select ElevenLabs model"
                  >
                    {ELEVENLABS_MODELS.map((m) => (
                      <option key={m.id} value={m.id} className="bg-[#111118] text-white">
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-2.5 h-2.5 text-white/40 absolute right-1.5 pointer-events-none" />
                </div>
              )}

              {/* Google TTS Language & Style Pills */}
              {isGoogleTts && (
                <>
                  <div className="relative flex items-center shrink-0">
                    <Globe className="w-2.5 h-2.5 text-[#D5FF40] absolute left-2 pointer-events-none" />
                    <select
                      value={selectedLanguage}
                      onChange={(e) => setSelectedLanguage(e.target.value)}
                      className="bg-[#181822] hover:bg-[#1f1f2c] [color-scheme:dark] border border-white/15 hover:border-[#D5FF40]/40 rounded-lg pl-5 pr-5 py-1 text-[10px] font-bold text-white outline-none cursor-pointer appearance-none max-w-[96px]"
                      title="Select Google TTS language"
                    >
                      {LANGUAGE_GROUPS.map((group) => (
                        <optgroup key={group.id} label={group.label} className="bg-[#111118] text-white">
                          {group.languages.map((l) => (
                            <option key={l.value} value={l.value} className="bg-[#111118] text-white">
                              {l.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    <ChevronDown className="w-2.5 h-2.5 text-white/40 absolute right-1.5 pointer-events-none" />
                  </div>

                  <div className="relative flex items-center shrink-0">
                    <Sparkles className="w-2.5 h-2.5 text-amber-400 absolute left-2 pointer-events-none" />
                    <select
                      value={selectedStyle}
                      onChange={(e) => setSelectedStyle(e.target.value)}
                      className="bg-[#181822] hover:bg-[#1f1f2c] [color-scheme:dark] border border-white/15 hover:border-[#D5FF40]/40 rounded-lg pl-5 pr-5 py-1 text-[10px] font-bold text-white outline-none cursor-pointer appearance-none max-w-[96px]"
                      title="Select vocal style"
                    >
                      {STYLES.map((s) => (
                        <option key={s.value} value={s.value} className="bg-[#111118] text-white">
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-2.5 h-2.5 text-white/40 absolute right-1.5 pointer-events-none" />
                  </div>
                </>
              )}

              {/* Tune / Pace & Accent Toggle Pill */}
              {!isSfx && (
                <button
                  type="button"
                  onClick={() => setShowMoreDirectives(!showMoreDirectives)}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                    showMoreDirectives
                      ? 'bg-[#D5FF40]/15 border-[#D5FF40]/40 text-[#D5FF40]'
                      : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  <SlidersHorizontal className="w-2.5 h-2.5" />
                  <span>{isGoogleTts ? 'Pace' : 'Tune'}</span>
                </button>
              )}

              {/* SFX Compact Pills */}
              {isSfx && (
                <>
                  <div className="flex items-center gap-1 bg-[#181822] border border-white/15 rounded-lg px-2 py-1 shrink-0">
                    <Clock className="w-2.5 h-2.5 text-[#D5FF40]" />
                    <select
                      value={sfxDuration}
                      onChange={(e) => setSfxDuration(e.target.value)}
                      className="bg-transparent [color-scheme:dark] text-[10px] font-bold text-white outline-none cursor-pointer"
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

                  <div className="flex items-center gap-1.5 bg-[#181822] border border-white/15 rounded-lg px-2 py-1 shrink-0">
                    <span className="text-[9.5px] text-white/60">Influence</span>
                    <input
                      type="range"
                      min="0.1"
                      max="1"
                      step="0.05"
                      value={sfxPromptInfluence}
                      onChange={(e) => setSfxPromptInfluence(Number(e.target.value))}
                      className="w-14 accent-[#D5FF40] cursor-pointer"
                    />
                    <span className="text-[9.5px] font-mono text-[#D5FF40]">{Math.round(sfxPromptInfluence * 100)}%</span>
                  </div>
                </>
              )}

              {/* Shorts Estimate */}
              <div className="ml-auto flex items-center gap-1 font-mono text-[9.5px] text-[#C0C2B8]/60 shrink-0 whitespace-nowrap">
                <span className="hidden sm:inline">{prompt.length}c</span>
                <span className="text-[#D5FF40] font-bold">~{getEstimatedShorts()}⚡</span>
              </div>
            </div>

            {/* EXPANDED TUNING / PACE & ACCENT ROW */}
            <AnimatePresence>
              {showMoreDirectives && !isSfx && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex flex-wrap items-center gap-2.5 pt-1.5 border-t border-white/5 overflow-hidden text-[10px]"
                >
                  {isElevenTts ? (
                    <>
                      <label className="flex items-center gap-1 text-white/70">
                        <span>Stability</span>
                        <input type="range" min="0" max="1" step="0.05" value={elevenStability} onChange={(e) => setElevenStability(Number(e.target.value))} className="w-14 accent-[#D5FF40] cursor-pointer" />
                        <span className="font-mono text-[#D5FF40]">{Math.round(elevenStability * 100)}%</span>
                      </label>
                      <label className="flex items-center gap-1 text-white/70">
                        <span>Similarity</span>
                        <input type="range" min="0" max="1" step="0.05" value={elevenSimilarity} onChange={(e) => setElevenSimilarity(Number(e.target.value))} className="w-14 accent-[#D5FF40] cursor-pointer" />
                        <span className="font-mono text-[#D5FF40]">{Math.round(elevenSimilarity * 100)}%</span>
                      </label>
                      <label className="flex items-center gap-1 text-white/70">
                        <span>Style</span>
                        <input type="range" min="0" max="1" step="0.05" value={elevenStyle} onChange={(e) => setElevenStyle(Number(e.target.value))} className="w-14 accent-[#D5FF40] cursor-pointer" />
                        <span className="font-mono text-[#D5FF40]">{Math.round(elevenStyle * 100)}%</span>
                      </label>
                      <label className="flex items-center gap-1 text-white/70">
                        <span>Speed</span>
                        <input type="range" min="0.7" max="1.2" step="0.05" value={elevenSpeed} onChange={(e) => setElevenSpeed(Number(e.target.value))} className="w-12 accent-[#D5FF40] cursor-pointer" />
                        <span className="font-mono text-[#D5FF40]">{elevenSpeed.toFixed(2)}x</span>
                      </label>
                      <label className="flex items-center gap-1 text-white/70 cursor-pointer">
                        <input type="checkbox" checked={elevenSpeakerBoost} onChange={(e) => setElevenSpeakerBoost(e.target.checked)} className="accent-[#D5FF40]" />
                        <span>Boost</span>
                      </label>
                    </>
                  ) : (
                    <>
                      <div className="relative flex items-center">
                        <Clock className="w-3 h-3 text-cyan-400 absolute left-2 pointer-events-none" />
                        <select
                          value={selectedPace}
                          onChange={(e) => setSelectedPace(e.target.value)}
                          className="bg-[#181822] [color-scheme:dark] border border-white/15 rounded-lg pl-6 pr-5 py-1 text-[10px] font-semibold text-white outline-none cursor-pointer appearance-none"
                        >
                          {PACES.map((p) => (
                            <option key={p.value} value={p.value} className="bg-[#111118] text-white">{p.label}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-2.5 h-2.5 text-white/40 absolute right-1.5 pointer-events-none" />
                      </div>
                      <div className="relative flex items-center">
                        <Globe className="w-3 h-3 text-purple-400 absolute left-2 pointer-events-none" />
                        <select
                          value={selectedAccent}
                          onChange={(e) => setSelectedAccent(e.target.value)}
                          className="bg-[#181822] [color-scheme:dark] border border-white/15 rounded-lg pl-6 pr-5 py-1 text-[10px] font-semibold text-white outline-none cursor-pointer appearance-none"
                        >
                          {ACCENTS.map((a) => (
                            <option key={a.value} value={a.value} className="bg-[#111118] text-white">{a.label}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-2.5 h-2.5 text-white/40 absolute right-1.5 pointer-events-none" />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPace('Default');
                          setSelectedAccent('Neutral');
                        }}
                        className="text-[9.5px] text-white/40 hover:text-white underline cursor-pointer"
                      >
                        Reset
                      </button>
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right-hand Side: Engine Toggle (11Labs / Google TTS) right near Generate Button */}
          <div className="flex sm:flex-col items-center gap-1.5 shrink-0">
            {!isSfx && (
              <div
                className="flex items-center bg-black/70 p-0.5 rounded-xl border border-white/15 text-[9.5px] font-bold shrink-0 sm:w-full"
                title="Switch between ElevenLabs and Google"
              >
                <button
                  type="button"
                  onClick={() => {
                    setTtsEngine('elevenlabs');
                    setGenderFilter('all');
                    setVoiceSearchQuery('');
                  }}
                  className={`flex-1 px-2 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                    isElevenTts
                      ? 'bg-purple-500 text-white font-black shadow-sm'
                      : 'text-[#C0C2B8] hover:text-white'
                  }`}
                >
                  11Labs
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTtsEngine('gemini');
                    setGenderFilter('all');
                    setVoiceSearchQuery('');
                  }}
                  className={`flex-1 px-2 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                    isGoogleTts
                      ? 'bg-[#D5FF40] text-black font-black shadow-sm'
                      : 'text-[#C0C2B8] hover:text-white'
                  }`}
                >
                  Google
                </button>
              </div>
            )}

            <button
              onClick={handleGenerate}
              disabled={generating || !prompt.trim()}
              className={`flex-1 sm:flex-none sm:w-36 h-10 sm:h-12 rounded-xl flex items-center justify-center gap-1.5 px-3 font-black uppercase tracking-wider text-black transition-all cursor-pointer shrink-0 select-none shadow-xl ${
                generating || !prompt.trim()
                  ? 'bg-white/10 text-white/25 border border-white/5 cursor-not-allowed shadow-none'
                  : 'bg-[#D5FF40] hover:bg-[#e4ff70] active:scale-95 shadow-[0_0_20px_rgba(213,255,64,0.28)]'
              }`}
              title={isSfx ? 'Generate sound effect' : 'Generate speech audio'}
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-black" />
                  <span className="text-[10.5px] font-black">CREATING...</span>
                </>
              ) : (
                <>
                  {isSfx ? <AudioLines className="w-4 h-4" /> : <Music className="w-4 h-4 fill-black stroke-black" />}
                  <span className="text-xs font-black tracking-tight">{isSfx ? 'GEN SFX' : 'GENERATE'}</span>
                  <span className="text-[9px] font-mono bg-black/15 px-1.5 py-0.5 rounded-full font-bold">
                    {getEstimatedShorts()}⚡
                  </span>
                </>
              )}
            </button>
          </div>

        </div>
      </div>
    </footer>
  );
}
