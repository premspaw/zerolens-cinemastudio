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
  Volume2, 
  Music 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  VOICES,
  LANGUAGE_GROUPS,
  STYLES, 
  PACES, 
  ACCENTS, 
  MODELS, 
  SAMPLE_TAGS 
} from '../yourVoiceConstants';

export default function YourVoiceComposer({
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
  model,
  setModel,
  getEstimatedShorts,
  generating
}) {
  return (
    <footer className="shrink-0 p-3 sm:p-5 bg-gradient-to-t from-[#07070a] via-[#07070a]/95 to-transparent border-t border-white/5 z-20 font-['Poppins',sans-serif]">
      <div className="max-w-4xl mx-auto w-full space-y-2.5">
        
        {/* Quick Speech Direction Tags Bar */}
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
              placeholder="Type your message to convert to speech... (Press Enter to generate, Shift+Enter for new line)"
              rows={2}
              className="w-full bg-transparent px-2 pt-1 text-xs sm:text-sm text-white placeholder-white/25 outline-none resize-none leading-relaxed font-sans"
            />

            {/* CHAT BAR SETTINGS ROW (Voice, Gender segregation, Language, Style, and more) */}
            <div className="flex flex-wrap items-center gap-2 px-1 pt-1.5 border-t border-white/5 text-[11px]">
              
              {/* 1. Voice Picker Button with Female/Male Segregation Popover */}
              <div className="relative" ref={voicePickerRef}>
                <button
                  type="button"
                  onClick={() => setIsVoicePickerOpen(!isVoicePickerOpen)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-white border border-white/10 hover:border-[#D5FF40]/40 transition-all font-bold cursor-pointer shadow-sm"
                  title="Select voice (Female or Male)"
                >
                  <Mic className="w-3.5 h-3.5 text-[#D5FF40]" />
                  <span className="text-[#D5FF40] text-[10.5px]">
                    {currentVoiceObj?.gender === 'Female' ? '♀' : '♂'} {voiceName}
                  </span>
                  <span className="text-[9px] text-[#C0C2B8] uppercase bg-white/5 px-1 py-0.2 rounded font-mono">
                    {currentVoiceObj?.gender}
                  </span>
                  <ChevronDown className={`w-3 h-3 text-white/40 transition-transform ${isVoicePickerOpen ? 'rotate-180' : ''}`} />
                </button>

                {/* Popover Menu for Voice with Segregated Female & Male tabs */}
                <AnimatePresence>
                  {isVoicePickerOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.96 }}
                      transition={{ duration: 0.15 }}
                      className="absolute bottom-full left-0 mb-2 w-80 sm:w-96 bg-[#0f0f16]/98 border border-white/15 rounded-2xl shadow-2xl p-3 z-50 backdrop-blur-2xl space-y-2.5"
                    >
                      <div className="flex items-center justify-between border-b border-white/5 pb-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-white/40 flex items-center gap-1.5">
                          <Mic className="w-3 h-3 text-[#D5FF40]" /> Choose Voice Profile
                        </span>
                        <span className="text-[9px] font-mono text-[#D5FF40]">{VOICES.length} Voices · All Languages</span>
                      </div>
                      <p className="text-[9px] leading-relaxed text-white/35 -mt-1">
                        Base details per voice: name · gender · pitch/style. Every voice can speak all 10 languages (5 International + 5 Indian Regional).
                      </p>

                      {/* Gender Segregation Filter Tabs */}
                      <div className="flex items-center bg-black/60 p-1 rounded-xl border border-white/5 text-[10px] font-bold">
                        <button
                          type="button"
                          onClick={() => setGenderFilter('all')}
                          className={`flex-1 py-1 rounded-lg transition-all cursor-pointer ${
                            genderFilter === 'all' ? 'bg-[#D5FF40] text-black shadow-sm font-black' : 'text-[#C0C2B8] hover:text-white'
                          }`}
                        >
                          All ({VOICES.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setGenderFilter('Female')}
                          className={`flex-1 py-1 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 ${
                            genderFilter === 'Female' ? 'bg-[#D5FF40] text-black shadow-sm font-black' : 'text-[#C0C2B8] hover:text-white'
                          }`}
                        >
                          <span>♀ Female</span>
                          <span className="text-[9px] opacity-70 font-mono">({femaleVoices.length})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setGenderFilter('Male')}
                          className={`flex-1 py-1 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 ${
                            genderFilter === 'Male' ? 'bg-[#D5FF40] text-black shadow-sm font-black' : 'text-[#C0C2B8] hover:text-white'
                          }`}
                        >
                          <span>♂ Male</span>
                          <span className="text-[9px] opacity-70 font-mono">({maleVoices.length})</span>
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
                        {filteredVoices.map(v => {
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
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* 2. Target Language Select (Directly in the chat bar) */}
              <div className="relative flex items-center">
                <Globe className="w-3 h-3 text-[#D5FF40] absolute left-2 pointer-events-none" />
                <select
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                  className="bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-[#D5FF40]/40 rounded-xl pl-6 pr-6 py-1 text-[10.5px] font-bold text-white outline-none cursor-pointer transition-all appearance-none"
                  title="Select output language"
                >
                  {LANGUAGE_GROUPS.map(group => (
                    <optgroup key={group.id} label={group.label} className="bg-zinc-950 text-white">
                      {group.languages.map(l => (
                        <option key={l.value} value={l.value} className="bg-zinc-950 text-white">
                          {l.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 text-white/40 absolute right-2 pointer-events-none" />
              </div>

              {/* 3. Style Select (Directly in the chat bar) */}
              <div className="relative flex items-center">
                <Sparkles className="w-3 h-3 text-amber-400 absolute left-2 pointer-events-none" />
                <select
                  value={selectedStyle}
                  onChange={(e) => setSelectedStyle(e.target.value)}
                  className="bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-[#D5FF40]/40 rounded-xl pl-6 pr-6 py-1 text-[10.5px] font-bold text-white outline-none cursor-pointer transition-all appearance-none"
                  title="Select vocal style"
                >
                  {STYLES.map(s => (
                    <option key={s.value} value={s.value} className="bg-zinc-950 text-white">
                      {s.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 text-white/40 absolute right-2 pointer-events-none" />
              </div>

              {/* 4. More Settings Toggle (Pace, Accent, Engine) */}
              <button
                type="button"
                onClick={() => setShowMoreDirectives(!showMoreDirectives)}
                className={`flex items-center gap-1 px-2 py-1 rounded-xl border text-[10px] font-bold transition-all cursor-pointer ${
                  showMoreDirectives || selectedPace !== 'Default' || selectedAccent !== 'Neutral'
                    ? 'bg-[#D5FF40]/15 border-[#D5FF40]/40 text-[#D5FF40]' 
                    : 'bg-white/[0.02] border-white/10 text-white/50 hover:text-white'
                }`}
                title="Toggle Pace & Accent settings"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Pace & Accent</span>
              </button>

              {/* Character & shorts info counter on the right */}
              <div className="ml-auto hidden md:flex items-center gap-2 font-mono text-[10px] text-[#C0C2B8]/50">
                <span>{prompt.length} chars</span>
                <span>•</span>
                <span className="text-[#D5FF40] font-bold">~{getEstimatedShorts()}⚡</span>
              </div>

            </div>

            {/* Optional Expanded Row for Pace & Accent right inside the chat bar */}
            <AnimatePresence>
              {showMoreDirectives && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/5 overflow-hidden"
                >
                  {/* Pace Select */}
                  <div className="relative flex items-center">
                    <Clock className="w-3 h-3 text-cyan-400 absolute left-2 pointer-events-none" />
                    <select
                      value={selectedPace}
                      onChange={(e) => setSelectedPace(e.target.value)}
                      className="bg-white/[0.04] border border-white/10 rounded-xl pl-6 pr-6 py-1 text-[10px] font-semibold text-white outline-none cursor-pointer appearance-none"
                    >
                      {PACES.map(p => (
                        <option key={p.value} value={p.value} className="bg-zinc-950 text-white">{p.label}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-3 h-3 text-white/40 absolute right-2 pointer-events-none" />
                  </div>

                  {/* Accent Select */}
                  <div className="relative flex items-center">
                    <Globe className="w-3 h-3 text-purple-400 absolute left-2 pointer-events-none" />
                    <select
                      value={selectedAccent}
                      onChange={(e) => setSelectedAccent(e.target.value)}
                      className="bg-white/[0.04] border border-white/10 rounded-xl pl-6 pr-6 py-1 text-[10px] font-semibold text-white outline-none cursor-pointer appearance-none"
                    >
                      {ACCENTS.map(a => (
                        <option key={a.value} value={a.value} className="bg-zinc-950 text-white">{a.label}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-3 h-3 text-white/40 absolute right-2 pointer-events-none" />
                  </div>

                  {/* Model Select */}
                  <div className="relative flex items-center">
                    <Volume2 className="w-3 h-3 text-[#D5FF40] absolute left-2 pointer-events-none" />
                    <select
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      className="bg-white/[0.04] border border-white/10 rounded-xl pl-6 pr-6 py-1 text-[10px] font-semibold text-white outline-none cursor-pointer appearance-none"
                    >
                      {MODELS.map(m => (
                        <option key={m.id} value={m.id} className="bg-zinc-950 text-white">{m.label}</option>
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
                </motion.div>
              )}
            </AnimatePresence>

          </div>

          {/* Right-hand Side: The VERY BIG Generate Button */}
          <button
            onClick={handleGenerate}
            disabled={generating || !prompt.trim()}
            className={`sm:w-36 md:w-40 h-16 sm:h-20 rounded-xl flex flex-col items-center justify-center gap-1 font-black uppercase tracking-wider text-black transition-all cursor-pointer shrink-0 select-none shadow-xl ${
              generating || !prompt.trim()
                ? 'bg-white/10 text-white/25 border border-white/5 cursor-not-allowed shadow-none'
                : 'bg-[#D5FF40] hover:bg-[#e4ff70] active:scale-95 shadow-[0_0_25px_rgba(213,255,64,0.3)] hover:shadow-[0_0_35px_rgba(213,255,64,0.5)]'
            }`}
            title="Generate speech audio"
          >
            {generating ? (
              <>
                <Loader2 className="w-6 h-6 animate-spin text-black" />
                <span className="text-[11px] font-black">CREATING...</span>
              </>
            ) : (
              <>
                <div className="flex items-center gap-1.5">
                  <Music className="w-5 h-5 fill-black stroke-black" />
                  <span className="text-sm font-black tracking-tight">GENERATE</span>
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

