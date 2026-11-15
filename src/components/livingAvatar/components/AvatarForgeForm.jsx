import React from 'react';
import {
  IdentificationCard,
  UserCircle,
  Tag,
  PaintBrushBroad,
  GlobeHemisphereWest,
  CameraPlus,
  TShirt,
  XCircle,
  SpeakerHigh,
  MicrophoneStage,
  UploadSimple,
  PlayCircle,
  Waveform,
  Sparkle,
  SpinnerGap,
  CaretDown,
} from '@phosphor-icons/react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  RECOMMENDED_VOICES,
  RECOMMENDED_LANGUAGES,
  VISUAL_STYLES,
} from '../livingAvatarConstants';

function UploadSlot({ label, hint, image, onClear, inputRef, onSelect, isCostume = false }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      aria-label={`Upload ${label}`}
      className={`aspect-square relative rounded-2xl border transition-all flex flex-col items-center justify-center cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] ${
        image
          ? isCostume
            ? 'border-cyan-400/70 bg-[#0A0B0E]'
            : 'border-[#D5FF40]/70 bg-[#0A0B0E]'
          : 'border-dashed border-[#2E3446] bg-[#181C26]/50 hover:bg-[#181C26] hover:border-[#D5FF40]/50'
      }`}
    >
      {image ? (
        <>
          <img src={image} alt={label} className="w-full h-full object-cover rounded-2xl" />
          <button
            type="button"
            aria-label={`Remove ${label}`}
            onClick={(e) => {
              e.stopPropagation();
              onClear();
            }}
            className="absolute -top-2 -right-2 size-7 rounded-full bg-[#12141C] border border-[#242836] text-red-400 hover:text-red-300 hover:bg-[#1C202E] flex items-center justify-center shadow-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
          >
            <XCircle weight="fill" className="size-5" />
          </button>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center text-center p-2.5 gap-2">
          <div
            className={`size-9 rounded-xl flex items-center justify-center transition-colors ${
              isCostume
                ? 'bg-cyan-400/10 text-cyan-300 group-hover:bg-cyan-400/20'
                : 'bg-[#D5FF40]/10 text-[#D5FF40] group-hover:bg-[#D5FF40]/20'
            }`}
          >
            {isCostume ? (
              <TShirt weight="duotone" className="size-5" />
            ) : (
              <CameraPlus weight="duotone" className="size-5" />
            )}
          </div>
          <div className="space-y-0.5">
            <span className="block text-xs font-semibold text-white">{label}</span>
            {hint && <span className="block text-[11px] text-[#9CA3AF]">{hint}</span>}
          </div>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onSelect}
      />
    </div>
  );
}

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
      <div className="border border-[#242836] bg-[#12141C]/90 backdrop-blur-xl p-4 sm:p-6 rounded-3xl flex flex-col gap-6 shadow-xl">
        {/* Section Header */}
        <div className="flex items-start gap-3 border-b border-[#242836] pb-4">
          <div className="size-10 rounded-2xl bg-[#D5FF40]/10 border border-[#D5FF40]/25 flex items-center justify-center shrink-0">
            <IdentificationCard weight="duotone" className="size-5 text-[#D5FF40]" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">Character Identity</h2>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Configure persona details, visual references, and voice profile
            </p>
          </div>
        </div>

        {/* Row 1: Name and Niche */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="avatar-character-name"
              className="text-xs font-medium text-[#C0C2B8] flex items-center gap-1.5"
            >
              <UserCircle weight="duotone" className="size-4 text-[#D5FF40]" />
              Character Name
            </label>
            <input
              id="avatar-character-name"
              type="text"
              value={characterName}
              onChange={(e) => setCharacterName(e.target.value)}
              className="w-full bg-[#181C26] border border-[#242836] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-[#6B7280] outline-none focus:border-[#D5FF40] transition-colors"
              placeholder="e.g. Luna Veda"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="avatar-niche"
              className="text-xs font-medium text-[#C0C2B8] flex items-center gap-1.5"
            >
              <Tag weight="duotone" className="size-4 text-[#D5FF40]" />
              Content Niche
            </label>
            <div className="relative">
              <select
                id="avatar-niche"
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                className="w-full bg-[#181C26] border border-[#242836] rounded-xl px-3.5 py-2.5 pr-9 text-sm text-white outline-none focus:border-[#D5FF40] appearance-none cursor-pointer transition-colors"
              >
                <option value="Tech & Lifestyle" className="bg-[#12141C] text-white">
                  Tech & Lifestyle
                </option>
                <option value="Fashion & Beauty" className="bg-[#12141C] text-white">
                  Fashion & Beauty
                </option>
                <option value="Gaming & Virtual" className="bg-[#12141C] text-white">
                  Gaming & Virtual
                </option>
                <option value="Luxury & Travel" className="bg-[#12141C] text-white">
                  Luxury & Travel
                </option>
                <option value="Fitness & Wellness" className="bg-[#12141C] text-white">
                  Fitness & Wellness
                </option>
              </select>
              <CaretDown
                weight="bold"
                className="size-4 absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] pointer-events-none"
              />
            </div>
          </div>
        </div>

        {/* Row 2: Visual Style & Language */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="avatar-visual-style"
              className="text-xs font-medium text-[#C0C2B8] flex items-center gap-1.5"
            >
              <PaintBrushBroad weight="duotone" className="size-4 text-[#D5FF40]" />
              Visual Style
            </label>
            <div className="relative">
              <select
                id="avatar-visual-style"
                value={visualStyle}
                onChange={(e) => setVisualStyle(e.target.value)}
                className="w-full bg-[#181C26] border border-[#242836] rounded-xl px-3.5 py-2.5 pr-9 text-sm text-white outline-none focus:border-[#D5FF40] appearance-none cursor-pointer transition-colors"
              >
                {VISUAL_STYLES.map((s) => (
                  <option key={s.id} value={s.id} className="bg-[#12141C] text-white">
                    {s.label}
                  </option>
                ))}
              </select>
              <CaretDown
                weight="bold"
                className="size-4 absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] pointer-events-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="avatar-language"
              className="text-xs font-medium text-[#C0C2B8] flex items-center gap-1.5"
            >
              <GlobeHemisphereWest weight="duotone" className="size-4 text-[#D5FF40]" />
              Primary Language
            </label>
            <div className="relative">
              <select
                id="avatar-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full bg-[#181C26] border border-[#242836] rounded-xl px-3.5 py-2.5 pr-9 text-sm text-white outline-none focus:border-[#D5FF40] appearance-none cursor-pointer transition-colors"
              >
                {RECOMMENDED_LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id} className="bg-[#12141C] text-white">
                    {l.label}
                  </option>
                ))}
              </select>
              <CaretDown
                weight="bold"
                className="size-4 absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] pointer-events-none"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Visual References */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-b border-[#242836] pb-2.5">
            <span className="text-xs font-semibold text-white flex items-center gap-1.5">
              <CameraPlus weight="duotone" className="size-4 text-[#D5FF40]" />
              Visual Reference Photos
            </span>
            <span className="text-xs text-[#9CA3AF]">
              Up to 3 face angles and 1 optional outfit
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <UploadSlot
              label="Face 1"
              hint="Front view"
              image={face1}
              onClear={() => setFace1(null)}
              inputRef={face1InputRef}
              onSelect={(e) => handleImageSelect(e, setFace1)}
            />
            <UploadSlot
              label="Face 2"
              hint="Side angle"
              image={face2}
              onClear={() => setFace2(null)}
              inputRef={face2InputRef}
              onSelect={(e) => handleImageSelect(e, setFace2)}
            />
            <UploadSlot
              label="Face 3"
              hint="Close-up"
              image={face3}
              onClear={() => setFace3(null)}
              inputRef={face3InputRef}
              onSelect={(e) => handleImageSelect(e, setFace3)}
            />
            <UploadSlot
              label="Outfit"
              hint="Optional"
              image={costume}
              onClear={() => setCostume(null)}
              inputRef={costumeInputRef}
              onSelect={(e) => handleImageSelect(e, setCostume)}
              isCostume
            />
          </div>
        </div>

        {/* Section 3: Voice Profile */}
        <div className="space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#242836] pb-2.5">
            <span className="text-xs font-semibold text-white flex items-center gap-1.5">
              <SpeakerHigh weight="duotone" className="size-4 text-[#D5FF40]" />
              Voice Profile
            </span>

            <div className="grid grid-cols-2 sm:inline-flex bg-[#181C26] border border-[#242836] p-1 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setVoiceType('google')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  voiceType === 'google'
                    ? 'bg-[#D5FF40] text-[#0A0B0E]'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                <MicrophoneStage weight="bold" className="size-3.5" />
                Studio Voice
              </button>
              <button
                type="button"
                onClick={() => setVoiceType('cloned')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  voiceType === 'cloned'
                    ? 'bg-[#D5FF40] text-[#0A0B0E]'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                <UploadSimple weight="bold" className="size-3.5" />
                Custom Audio
              </button>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {voiceType === 'google' ? (
              <motion.div
                key="google"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="flex flex-col sm:flex-row sm:items-end gap-3 bg-[#181C26]/60 p-4 border border-[#242836] rounded-2xl"
              >
                <div className="flex-1 space-y-1.5">
                  <label
                    htmlFor="avatar-voice-preset"
                    className="text-xs font-medium text-[#C0C2B8]"
                  >
                    Voice Preset
                  </label>
                  <div className="relative">
                    <select
                      id="avatar-voice-preset"
                      value={googleVoiceId}
                      onChange={(e) => setGoogleVoiceId(e.target.value)}
                      className="w-full bg-[#12141C] border border-[#242836] rounded-xl px-3.5 py-2.5 pr-9 text-sm text-white outline-none focus:border-[#D5FF40] appearance-none cursor-pointer"
                    >
                      {RECOMMENDED_VOICES.map((v) => (
                        <option key={v.id} value={v.id} className="bg-[#12141C] text-white">
                          {v.label}
                        </option>
                      ))}
                    </select>
                    <CaretDown
                      weight="bold"
                      className="size-4 absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] pointer-events-none"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleTestTts}
                  disabled={testingTts}
                  className="w-full sm:w-auto px-4 py-2.5 bg-[#D5FF40] hover:bg-[#C3ED2E] disabled:opacity-50 text-[#0A0B0E] font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
                >
                  {testingTts ? (
                    <SpinnerGap weight="bold" className="size-4 animate-spin" />
                  ) : (
                    <PlayCircle weight="fill" className="size-4" />
                  )}
                  Preview Voice
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="cloned"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="bg-[#181C26]/60 p-4 border border-[#242836] rounded-2xl flex flex-col gap-3"
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => audioInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      audioInputRef.current?.click();
                    }
                  }}
                  className="border border-dashed border-[#2E3446] bg-[#12141C]/70 hover:bg-[#12141C] hover:border-[#D5FF40]/50 rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer transition-all gap-2 group text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
                >
                  <div className="size-10 rounded-xl bg-[#D5FF40]/10 text-[#D5FF40] flex items-center justify-center">
                    <Waveform weight="duotone" className="size-5" />
                  </div>
                  <span className="text-xs font-semibold text-white">
                    {customVoiceName || 'Upload Voice Sample'}
                  </span>
                  <span className="text-xs text-[#9CA3AF]">WAV or MP3 up to 8 MB</span>
                  <input
                    ref={audioInputRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={handleAudioSelect}
                  />
                </div>

                {customVoiceBase64 && (
                  <div className="flex items-center justify-between gap-2 bg-[#12141C] px-3.5 py-2.5 rounded-xl border border-[#D5FF40]/25">
                    <div className="flex items-center gap-2 min-w-0">
                      <Waveform weight="bold" className="size-4 text-[#D5FF40] shrink-0" />
                      <span className="text-xs text-[#C0C2B8] truncate">{customVoiceName}</span>
                    </div>
                    <span className="text-xs font-semibold text-[#D5FF40] bg-[#D5FF40]/10 px-2.5 py-0.5 rounded-full shrink-0">
                      Ready
                    </span>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Submit Action */}
        <div className="pt-4 border-t border-[#242836] space-y-3">
          {isForging && (
            <div className="bg-[#D5FF40]/10 border border-[#D5FF40]/25 px-3.5 py-2.5 rounded-xl flex items-center gap-2.5">
              <SpinnerGap weight="bold" className="size-4 text-[#D5FF40] animate-spin shrink-0" />
              <span className="text-xs font-medium text-[#D5FF40]">{forgeStep}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleForgeCharacter}
            disabled={isForging}
            className={`w-full py-3.5 px-5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
              isForging
                ? 'bg-[#242836] text-[#9CA3AF] cursor-wait'
                : 'bg-[#D5FF40] text-[#0A0B0E] hover:bg-[#C3ED2E] shadow-lg shadow-[#D5FF40]/10'
            }`}
          >
            <Sparkle weight="fill" className="size-4" />
            {isForging ? 'Creating Character Sheet' : 'Create Character Sheet'}
          </button>
        </div>
      </div>
    </div>
  );
}
