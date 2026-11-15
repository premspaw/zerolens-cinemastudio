import React from 'react';
import {
  ShieldCheck,
  CheckCircle,
  WarningCircle,
  Broadcast,
  Microphone,
  PaperPlaneTilt,
  Record,
  StopCircle,
  Atom,
  SlidersHorizontal,
} from '@phosphor-icons/react';
import { resolveUrl } from '../../../config/apiConfig';

export function ActivePersonaCard({
  activeCharacter,
  activeSubTab,
  setActiveSubTab,
  liveAvatarImgRef,
  liveCanvasRef,
  transcriptEndRef,
  isLiveActive,
  isLiveRecording,
  liveTranscript,
  liveError,
  handleToggleLiveStream,
  chatInputText,
  setChatInputText,
  sendLiveTextMessage,
  startLiveRecording,
  stopLiveRecording,
}) {
  return (
    <section className="border border-[#242836] bg-[#12141C]/90 backdrop-blur-xl p-4 sm:p-6 rounded-3xl flex flex-col gap-5 shadow-xl">
      {/* Hidden crossOrigin image to feed into the Canvas streamer */}
      {activeCharacter && (
        <img
          ref={liveAvatarImgRef}
          src={resolveUrl(activeCharacter.image)}
          alt="hidden-avatar-source"
          className="hidden"
          crossOrigin="anonymous"
        />
      )}

      {/* Header & Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#242836] pb-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-9 rounded-xl bg-[#D5FF40]/10 border border-[#D5FF40]/25 flex items-center justify-center shrink-0">
            <ShieldCheck weight="duotone" className="size-5 text-[#D5FF40]" />
          </div>
          <div className="min-w-0">
            <span className="block text-[11px] font-medium text-[#9CA3AF]">Active Persona</span>
            <h3 className="text-base font-bold text-white truncate">
              {activeCharacter ? activeCharacter.name : 'No Persona Selected'}
            </h3>
          </div>
        </div>

        {activeCharacter && (
          <div className="grid grid-cols-2 sm:inline-flex bg-[#181C26] border border-[#242836] p-1 rounded-xl gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSubTab('dna')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                activeSubTab === 'dna'
                  ? 'bg-[#D5FF40] text-[#0A0B0E]'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              <SlidersHorizontal weight="bold" className="size-3.5" />
              Profile
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('streamer')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                activeSubTab === 'streamer'
                  ? 'bg-[#D5FF40] text-[#0A0B0E]'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              <Broadcast weight="bold" className="size-3.5" />
              Live Stage
            </button>
          </div>
        )}
      </div>

      {activeCharacter ? (
        activeSubTab === 'dna' ? (
          <div className="space-y-4">
            {/* Reference Thumbnails */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-[#0A0B0E]/60 p-2.5 rounded-2xl border border-[#242836]">
              {[
                { label: 'Face 1', src: activeCharacter.image },
                { label: 'Face 2', src: activeCharacter.kitImages?.profile || activeCharacter.image },
                { label: 'Face 3', src: activeCharacter.kitImages?.closeUp || activeCharacter.image },
                { label: 'Outfit', src: activeCharacter.kitImages?.halfBody || activeCharacter.image },
              ].map((slot) => (
                <div
                  key={slot.label}
                  className="aspect-square bg-[#181C26] border border-white/10 rounded-xl overflow-hidden relative"
                >
                  <img
                    src={resolveUrl(slot.src)}
                    alt={slot.label}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/75 text-[10px] font-medium text-white">
                    {slot.label}
                  </span>
                </div>
              ))}
            </div>

            {/* Identity Metadata */}
            <div className="bg-[#181C26]/70 border border-[#242836] rounded-2xl divide-y divide-[#242836] text-xs">
              <div className="flex items-center justify-between px-3.5 py-2.5 gap-3">
                <span className="text-[#9CA3AF]">Visual Style</span>
                <span className="text-[#D5FF40] font-semibold text-right">
                  {activeCharacter.visualStyle}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5 gap-3">
                <span className="text-[#9CA3AF]">Niche</span>
                <span className="text-white font-medium text-right">
                  {activeCharacter.origin || 'Digital Creator'}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5 gap-3">
                <span className="text-[#9CA3AF]">Language</span>
                <span className="text-white font-medium text-right">
                  {activeCharacter.rawData?.metadata?.language ||
                    activeCharacter.metadata?.language ||
                    'English'}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5 gap-3">
                <span className="text-[#9CA3AF]">Voice</span>
                <span className="text-cyan-300 font-semibold truncate max-w-[180px] text-right">
                  {activeCharacter.rawData?.metadata?.voiceType === 'cloned'
                    ? 'Custom Voice Sample'
                    : activeCharacter.rawData?.metadata?.googleVoiceId ||
                      activeCharacter.metadata?.googleVoiceId ||
                      'Aoede'}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[#D5FF40]/10 border border-[#D5FF40]/25 text-xs text-[#C0C2B8] leading-relaxed">
              <CheckCircle weight="fill" className="size-4 text-[#D5FF40] shrink-0 mt-0.5" />
              <p>
                <strong className="text-white">Identity Lock Active.</strong> This character sheet
                keeps visual likeness and voice consistent across your generated scenes.
              </p>
            </div>
          </div>
        ) : (
          /* Live Interactive Stage */
          <div className="space-y-4">
            {liveError && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-200 p-3.5 rounded-2xl text-xs leading-relaxed flex items-start gap-2.5">
                <WarningCircle weight="fill" className="size-4 text-red-400 shrink-0 mt-0.5" />
                <span>{liveError}</span>
              </div>
            )}

            {!isLiveActive ? (
              <div className="flex flex-col items-center justify-center py-5 text-center gap-4">
                <div className="size-24 rounded-full border-2 border-[#D5FF40]/50 p-1 relative">
                  <img
                    src={resolveUrl(activeCharacter.image)}
                    alt={activeCharacter.name}
                    className="w-full h-full object-cover rounded-full"
                  />
                </div>
                <div className="space-y-1 max-w-xs">
                  <h4 className="text-sm font-semibold text-white">Start Live Voice Session</h4>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">
                    Connect with {activeCharacter.name} for real-time voice and text interaction.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleToggleLiveStream}
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#D5FF40] hover:bg-[#C3ED2E] text-[#0A0B0E] font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Broadcast weight="fill" className="size-4" />
                  Start Live Session
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* Live Streaming Visualizer Canvas */}
                <div className="relative aspect-video w-full rounded-2xl border border-[#242836] bg-[#0A0B0E] overflow-hidden">
                  <canvas
                    ref={liveCanvasRef}
                    width={640}
                    height={360}
                    className="w-full h-full object-cover"
                  />
                  {isLiveRecording && (
                    <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-600 text-[11px] font-bold text-white">
                      <span className="size-2 rounded-full bg-white animate-pulse" />
                      Recording
                    </div>
                  )}
                </div>

                {/* Dialogue Log */}
                <div className="h-44 bg-[#181C26]/70 border border-[#242836] rounded-2xl p-3.5 overflow-y-auto space-y-2.5 flex flex-col custom-scrollbar text-xs select-text">
                  {liveTranscript.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center text-[#6B7280] gap-2">
                      <Microphone weight="duotone" className="size-6" />
                      <span>Speak or send a message to begin</span>
                    </div>
                  ) : (
                    liveTranscript.map((msg, idx) => (
                      <div
                        key={idx}
                        className={`flex flex-col gap-1 ${
                          msg.role === 'model' ? 'items-start' : 'items-end'
                        }`}
                      >
                        <span
                          className={`text-[11px] font-semibold ${
                            msg.role === 'model' ? 'text-[#D5FF40]' : 'text-cyan-300'
                          }`}
                        >
                          {msg.role === 'model' ? activeCharacter.name : 'You'}
                        </span>
                        <div
                          className={`px-3 py-2 rounded-2xl max-w-[85%] leading-relaxed ${
                            msg.role === 'model'
                              ? 'bg-[#D5FF40]/10 border border-[#D5FF40]/25 text-white rounded-tl-sm'
                              : 'bg-cyan-500/10 border border-cyan-500/25 text-cyan-100 rounded-tr-sm'
                          }`}
                        >
                          {msg.text}
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={transcriptEndRef} />
                </div>

                {/* Message Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (chatInputText.trim()) {
                      sendLiveTextMessage(chatInputText.trim());
                      setChatInputText('');
                    }
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={chatInputText}
                    onChange={(e) => setChatInputText(e.target.value)}
                    placeholder={`Message ${activeCharacter.name}`}
                    className="flex-1 min-w-0 bg-[#181C26] border border-[#242836] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-[#6B7280] outline-none focus:border-[#D5FF40] transition-colors"
                  />
                  <button
                    type="submit"
                    aria-label="Send message"
                    className="px-4 py-2.5 bg-[#D5FF40] hover:bg-[#C3ED2E] text-[#0A0B0E] font-semibold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <PaperPlaneTilt weight="fill" className="size-4" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </form>

                {/* Stream & Recording Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#242836]">
                  {isLiveRecording ? (
                    <button
                      type="button"
                      onClick={stopLiveRecording}
                      className="py-2.5 px-3 bg-red-600 hover:bg-red-500 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <StopCircle weight="fill" className="size-4" />
                      Stop Recording
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        startLiveRecording(liveCanvasRef.current, liveAvatarImgRef.current, {
                          characterName: activeCharacter.name,
                          voice:
                            activeCharacter.rawData?.metadata?.googleVoiceId ||
                            activeCharacter.metadata?.googleVoiceId ||
                            'Aoede',
                        })
                      }
                      className="py-2.5 px-3 bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-200 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Record weight="fill" className="size-4 text-red-400" />
                      Record Session
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleToggleLiveStream}
                    className="py-2.5 px-3 bg-[#181C26] hover:bg-[#1F2433] text-white border border-[#242836] font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <StopCircle weight="bold" className="size-4" />
                    End Session
                  </button>
                </div>
              </div>
            )}
          </div>
        )
      ) : (
        <div className="py-10 flex flex-col items-center justify-center text-center gap-3 text-[#9CA3AF]">
          <div className="size-14 rounded-2xl bg-[#181C26] border border-[#242836] flex items-center justify-center">
            <Atom weight="duotone" className="size-7 text-[#6B7280]" />
          </div>
          <p className="text-xs max-w-xs leading-relaxed">
            Create a new character or pick one from Saved Personas to activate its profile and live
            voice stage.
          </p>
        </div>
      )}
    </section>
  );
}
