import React from 'react';
import {
  Fingerprint,
  User,
  Languages,
  Camera,
  Plus,
  X,
  Volume2,
  Loader2,
  Play,
  FileAudio,
  Activity,
  Wand2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  RECOMMENDED_VOICES,
  RECOMMENDED_LANGUAGES,
  VISUAL_STYLES,
} from '../livingAvatarConstants';

export function AvatarForgeForm({
  characterName,
  setCharacterName,
  niche,
  setNiche,
  visualStyle,
  setVisualStyle,
  language,
  setLanguage,
  face1,
  setFace1,
  face2,
  setFace2,
  face3,
  setFace3,
  costume,
  setCostume,
  voiceType,
  setVoiceType,
  googleVoiceId,
  setGoogleVoiceId,
  customVoiceBase64,
  customVoiceName,
  handleTestTts,
  testingTts,
  handleImageSelect,
  handleAudioSelect,
  handleForgeCharacter,
  isForging,
  forgeStep,
  face1InputRef,
  face2InputRef,
  face3InputRef,
  costumeInputRef,
  audioInputRef,
}) {
  return (
    <div className="lg:col-span-7 flex flex-col gap-6">
      <div className="border border-[#2A2E3D] bg-[#0C0C0E]/70 backdrop-blur-2xl p-6 rounded-3xl flex flex-col gap-6 shadow-2xl relative overflow-hidden">
        {/* Corner glowing border */}
        <div className="absolute top-0 right-0 w-24 h-px bg-[#D5FF40]/50" />
        <div className="absolute top-0 right-0 w-px h-24 bg-[#D5FF40]/50" />

        <div className="space-y-1">
          <h2 className="text-lg font-black italic uppercase tracking-wider flex items-center gap-2 text-[#D5FF40]">
            <Fingerprint className="w-5 h-5 text-[#D5FF40]" />
            Initialize Digital DNA
          </h2>
          <p className="text-[10px] text-[#C0C2B8]/70">
            Setup character names, niches, visual aesthetics, and voices.
          </p>
        </div>

        {/* Row 1: Name and Niche */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase text-[#C0C2B8] tracking-wider">
              Character Name
            </label>
            <div className="relative">
              <input
                type="text"
                value={characterName}
                onChange={(e) => setCharacterName(e.target.value)}
                className="w-full bg-[#14161F] border border-[#2A2E3D] rounded-xl px-3.5 py-2.5 text-xs text-white font-bold outline-none focus:border-[#D5FF40] transition-colors"
                placeholder="e.g. Luna Veda"
              />
              <User className="w-3.5 h-3.5 absolute right-3.5 top-3.5 text-[#C0C2B8]/40" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase text-[#C0C2B8] tracking-wider">
              Content Niche
            </label>
            <div className="relative">
              <select
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                className="w-full bg-[#14161F] border border-[#2A2E3D] rounded-xl px-3.5 py-2.5 text-xs text-white font-bold outline-none focus:border-[#D5FF40] appearance-none cursor-pointer"
              >
                <option value="Tech & Lifestyle" className="bg-[#111113] text-white font-bold">
                  Tech & Lifestyle
                </option>
                <option value="Fashion & Beauty" className="bg-[#111113] text-white font-bold">
                  Fashion & Beauty
                </option>
                <option value="Gaming & Virtual" className="bg-[#111113] text-white font-bold">
                  Gaming & Virtual
                </option>
                <option value="Luxury & Travel" className="bg-[#111113] text-white font-bold">
                  Luxury & Travel
                </option>
                <option value="Fitness & Wellness" className="bg-[#111113] text-white font-bold">
                  Fitness & Wellness
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* Row 2: Visual Style & Language */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase text-[#C0C2B8] tracking-wider">
              Visual Style
            </label>
            <div className="relative">
              <select
                value={visualStyle}
                onChange={(e) => setVisualStyle(e.target.value)}
                className="w-full bg-[#14161F] border border-[#2A2E3D] rounded-xl px-3.5 py-2.5 text-xs text-white font-bold outline-none focus:border-[#D5FF40] appearance-none cursor-pointer"
              >
                {VISUAL_STYLES.map((s) => (
                  <option key={s.id} value={s.id} className="bg-[#111113] text-white font-bold">
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase text-[#C0C2B8] tracking-wider">
              Language Model
            </label>
            <div className="relative">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full bg-[#14161F] border border-[#2A2E3D] rounded-xl px-3.5 py-2.5 text-xs text-white font-bold outline-none focus:border-[#D5FF40] appearance-none cursor-pointer"
              >
                {RECOMMENDED_LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id} className="bg-[#111113] text-white font-bold">
                    {l.label}
                  </option>
                ))}
              </select>
              <Languages className="w-3.5 h-3.5 absolute right-3.5 top-3.5 text-[#C0C2B8]/40 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Section 2: Visual DNA Matrices (3 Face Photos & Costume) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-[#2A2E3D] pb-2">
            <label className="text-[10px] font-black uppercase tracking-wider text-[#D5FF40] flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5" /> Visual Anchor Multi-Boards
            </label>
            <span className="text-[8px] text-[#C0C2B8]/60 font-mono uppercase">
              Upload 3 Faces (DNA lock) + 1 Costume
            </span>
          </div>

          <div className="grid grid-cols-4 gap-3">
            {/* Face 1 Slot */}
            <div
              onClick={() => face1InputRef.current.click()}
              className={`aspect-square relative rounded-2xl border ${
                face1 ? 'border-[#D5FF40]' : 'border-dashed border-[#2A2E3D]'
              } bg-black/40 hover:bg-black/60 transition-all flex flex-col items-center justify-center cursor-pointer group`}
            >
              {face1 ? (
                <>
                  <img src={face1} alt="face1" className="w-full h-full object-cover rounded-2xl" />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFace1(null);
                    }}
                    className="absolute -top-1.5 -right-1.5 p-1 bg-red-600 rounded-full border border-white/10 hover:bg-red-500"
                  >
                    <X className="w-3 h-3 text-white" />
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center text-center p-2 gap-1 opacity-40 group-hover:opacity-75 transition-opacity">
                  <Plus className="w-4 h-4 text-[#D5FF40]" />
                  <span className="text-[8px] font-black uppercase tracking-widest text-white">
                    Face Ref 1
                  </span>
                </div>
              )}
              <input
                ref={face1InputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageSelect(e, setFace1)}
              />
            </div>

            {/* Face 2 Slot */}
            <div
              onClick={() => face2InputRef.current.click()}
              className={`aspect-square relative rounded-2xl border ${
                face2 ? 'border-[#D5FF40]' : 'border-dashed border-[#2A2E3D]'
              } bg-black/40 hover:bg-black/60 transition-all flex flex-col items-center justify-center cursor-pointer group`}
            >
              {face2 ? (
                <>
                  <img src={face2} alt="face2" className="w-full h-full object-cover rounded-2xl" />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFace2(null);
                    }}
                    className="absolute -top-1.5 -right-1.5 p-1 bg-red-600 rounded-full border border-white/10 hover:bg-red-500"
                  >
                    <X className="w-3 h-3 text-white" />
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center text-center p-2 gap-1 opacity-40 group-hover:opacity-75 transition-opacity">
                  <Plus className="w-4 h-4 text-[#D5FF40]" />
                  <span className="text-[8px] font-black uppercase tracking-widest text-white">
                    Face Ref 2
                  </span>
                </div>
              )}
              <input
                ref={face2InputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageSelect(e, setFace2)}
              />
            </div>

            {/* Face 3 Slot */}
            <div
              onClick={() => face3InputRef.current.click()}
              className={`aspect-square relative rounded-2xl border ${
                face3 ? 'border-[#D5FF40]' : 'border-dashed border-[#2A2E3D]'
              } bg-black/40 hover:bg-black/60 transition-all flex flex-col items-center justify-center cursor-pointer group`}
            >
              {face3 ? (
                <>
                  <img src={face3} alt="face3" className="w-full h-full object-cover rounded-2xl" />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFace3(null);
                    }}
                    className="absolute -top-1.5 -right-1.5 p-1 bg-red-600 rounded-full border border-white/10 hover:bg-red-500"
                  >
                    <X className="w-3 h-3 text-white" />
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center text-center p-2 gap-1 opacity-40 group-hover:opacity-75 transition-opacity">
                  <Plus className="w-4 h-4 text-[#D5FF40]" />
                  <span className="text-[8px] font-black uppercase tracking-widest text-white">
                    Face Ref 3
                  </span>
                </div>
              )}
              <input
                ref={face3InputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageSelect(e, setFace3)}
              />
            </div>

            {/* Costume Slot */}
            <div
              onClick={() => costumeInputRef.current.click()}
              className={`aspect-square relative rounded-2xl border ${
                costume ? 'border-magenta-500' : 'border-dashed border-[#2A2E3D]'
              } bg-black/40 hover:bg-black/60 transition-all flex flex-col items-center justify-center cursor-pointer group`}
            >
              {costume ? (
                <>
                  <img
                    src={costume}
                    alt="costume"
                    className="w-full h-full object-cover rounded-2xl"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCostume(null);
                    }}
                    className="absolute -top-1.5 -right-1.5 p-1 bg-red-600 rounded-full border border-white/10 hover:bg-red-500"
                  >
                    <X className="w-3 h-3 text-white" />
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center text-center p-2 gap-1 opacity-40 group-hover:opacity-75 transition-opacity">
                  <Plus className="w-4 h-4 text-magenta-500 animate-pulse" />
                  <span className="text-[8px] font-black uppercase tracking-widest text-magenta-300">
                    Costume (Opt)
                  </span>
                </div>
              )}
              <input
                ref={costumeInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageSelect(e, setCostume)}
              />
            </div>
          </div>
        </div>

        {/* Section 3: Voice Synthesis Deck */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[#2A2E3D] pb-2">
            <label className="text-[10px] font-black uppercase tracking-wider text-[#D5FF40] flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5" /> Acoustic Voice DNA Blueprint
            </label>

            {/* Voice Type Switches */}
            <div className="flex bg-[#14161F] border border-[#2A2E3D] p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setVoiceType('google')}
                className={`px-3 py-1 rounded-md text-[8px] font-black uppercase transition-all ${
                  voiceType === 'google'
                    ? 'bg-[#D5FF40] text-[#0C0C0E] shadow-md'
                    : 'text-[#C0C2B8] hover:text-white'
                }`}
              >
                Google Synthesized
              </button>
              <button
                type="button"
                onClick={() => setVoiceType('cloned')}
                className={`px-3 py-1 rounded-md text-[8px] font-black uppercase transition-all ${
                  voiceType === 'cloned'
                    ? 'bg-[#D5FF40] text-[#0C0C0E] shadow-md'
                    : 'text-[#C0C2B8] hover:text-white'
                }`}
              >
                Voice Clone Upload
              </button>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {voiceType === 'google' ? (
              <motion.div
                key="google"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                className="grid grid-cols-12 gap-4 items-center bg-black/20 p-4 border border-[#2A2E3D] rounded-2xl"
              >
                <div className="col-span-8 space-y-1">
                  <label className="text-[8.5px] font-bold uppercase text-[#C0C2B8]/70">
                    Select Spoken Accent model
                  </label>
                  <select
                    value={googleVoiceId}
                    onChange={(e) => setGoogleVoiceId(e.target.value)}
                    className="w-full bg-[#14161F] border border-[#2A2E3D] rounded-xl px-3.5 py-2 text-xs text-white font-bold outline-none cursor-pointer"
                  >
                    {RECOMMENDED_VOICES.map((v) => (
                      <option key={v.id} value={v.id} className="bg-[#111113] text-white font-bold">
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-4 flex flex-col justify-end h-full">
                  <button
                    type="button"
                    onClick={handleTestTts}
                    disabled={testingTts}
                    className="w-full py-2 px-3.5 bg-[#D5FF40] hover:bg-[#BEE830] disabled:opacity-50 text-[#0C0C0E] font-black uppercase tracking-wider text-[9px] rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md mt-4.5 cursor-pointer"
                  >
                    {testingTts ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    )}
                    Test Sample
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="cloned"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                className="bg-black/20 p-4 border border-[#2A2E3D] rounded-2xl flex flex-col gap-3"
              >
                <div
                  onClick={() => audioInputRef.current.click()}
                  className="border border-dashed border-[#2A2E3D] bg-black/35 hover:bg-black/50 rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer transition-all gap-1.5 group"
                >
                  <FileAudio className="w-8 h-8 text-[#C0C2B8]/40 group-hover:text-[#D5FF40] transition-colors" />
                  <span className="text-xs font-bold text-white/70 group-hover:text-white uppercase tracking-wide">
                    {customVoiceName || 'Drop Voice Audio Blueprint'}
                  </span>
                  <span className="text-[9px] text-[#C0C2B8]/40">Supports WAV, MP3 up to 8MB</span>
                  <input
                    ref={audioInputRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={handleAudioSelect}
                  />
                </div>

                {customVoiceBase64 && (
                  <div className="flex items-center justify-between bg-zinc-950/80 p-2.5 rounded-lg border border-[#D5FF40]/20">
                    <div className="flex items-center gap-2">
                      <Activity className="w-3.5 h-3.5 text-[#D5FF40] animate-pulse" />
                      <span className="text-[9px] font-mono text-white/60 truncate max-w-[180px]">
                        {customVoiceName}
                      </span>
                    </div>
                    <span className="text-[8px] font-black text-[#D5FF40] uppercase border border-[#D5FF40]/40 px-2 py-0.5 rounded-full bg-[#D5FF40]/10">
                      Secure Ready
                    </span>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Pinned Action Button */}
        <div className="mt-2 pt-4 border-t border-[#2A2E3D] space-y-4">
          {isForging && (
            <div className="bg-[#D5FF40]/5 border border-[#D5FF40]/20 p-3 rounded-xl flex items-center gap-3">
              <Loader2 className="w-4 h-4 text-[#D5FF40] animate-spin" />
              <span className="text-[9px] font-mono text-[#D5FF40] uppercase tracking-wider">
                {forgeStep}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleForgeCharacter}
            disabled={isForging}
            className={`w-full py-4.5 rounded-2xl font-black uppercase tracking-[0.2em] text-xs flex items-center justify-center gap-2.5 transition-all shadow-xl cursor-pointer ${
              isForging
                ? 'bg-zinc-800 text-white/40 cursor-wait'
                : 'bg-[#D5FF40] text-[#0C0C0E] hover:bg-[#BEE830] shadow-[#D5FF40]/10 hover:scale-[1.01]'
            }`}
          >
            <Wand2 className="w-4.5 h-4.5" /> FORGE CHARACTER SHEET
          </button>
        </div>
      </div>
    </div>
  );
}

