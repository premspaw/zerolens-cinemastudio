"use client";

import React from "react";
import {
  Mic,
  MicOff,
  Radio,
  Send,
  AlertTriangle,
  Sparkles,
  ArrowRight,
  Phone,
  MessageSquare,
  Bot,
  User,
  Smartphone,
} from "lucide-react";
import Pip from "../../../components/Pip";
import { CATEGORY_ICONS, LIFE_CATEGORIES, STORY_STARTERS } from "../youViewConstants";
import { CATEGORY_META, type LifeCategory } from "@zeroedits/lib/zee-brain";

export function VoiceChatColumn({ studio }: { studio: any }) {
  const {
    brain,
    inputChannel,
    setInputChannel,
    isListeningMic,
    handleToggleMic,
    spokenOrTypedInput,
    setSpokenOrTypedInput,
    hasRecordedAudio,
    recordingSec,
    radialTicks,
    isAnalyzingBrain,
    analysisStepText,
    handleAnalyzeAndSaveToMemory,
    selectedPromptCategory,
    setSelectedPromptCategory,
    dynamicZeePrompt,
    chatScrollRef,
    activeStreamItem,
    activeConversationItems,
    activeItemPrompt,
    waUserPhone,
    setWaUserPhone,
    waSimDurationSec,
    setWaSimDurationSec,
    waGuardAlert,
    setWaGuardAlert,
    waIsProcessing,
    handleSendWhatsAppChannel,
  } = studio;

  return (
              <section
                className="relative flex min-h-[680px] flex-col overflow-hidden p-0 transition-colors duration-500 lg:h-[calc(100vh-60px)] lg:min-h-[680px] lg:max-h-[calc(100vh-52px)]"
                style={{
                  background:
                    inputChannel === "whatsapp_channel"
                      ? "linear-gradient(180deg, #F0FDF4 0%, #FAF8F3 55%, #DCF8C6 100%)"
                      : `linear-gradient(180deg, #FFFEFB 0%, #FAF8F3 55%, ${(CATEGORY_META[selectedPromptCategory as LifeCategory] || CATEGORY_META.work).bg} 100%)`,
                }}
              >
                {/* INPUT CHANNEL SWITCHER PILL BAR (Studio Voice Mic vs WhatsApp Cloud Channel) */}
                <div className="order-1 relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#141414]/10 px-3 py-2">
                  <div className="inline-flex p-1 rounded-full border-2 border-[#141414] bg-white shadow-[2px_2px_0px_#141414]">
                    <button
                      type="button"
                      onClick={() => {
                        setInputChannel("studio_mic");
                        setWaGuardAlert(null);
                      }}
                      className={`px-3 py-1 rounded-full mono text-[10px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                        inputChannel === "studio_mic"
                          ? "bg-[#141414] text-[#FFE17D]"
                          : "text-[#4A4842] hover:text-[#141414]"
                      }`}
                    >
                      <Mic size={11} />
                      <span>Studio Voice Mic</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputChannel("whatsapp_channel")}
                      className={`px-3 py-1 rounded-full mono text-[10px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                        inputChannel === "whatsapp_channel"
                          ? "bg-[#075E54] text-white"
                          : "text-[#075E54] hover:bg-[#DCF8C6]/60"
                      }`}
                    >
                      <Smartphone size={11} className="text-[#25D366]" />
                      <span>WhatsApp inbox · 2m limit</span>
                    </button>
                  </div>

                  {inputChannel === "whatsapp_channel" ? (
                    <div className="flex items-center gap-1.5 bg-[#DCF8C6] border border-[#25D366] px-2.5 py-1 rounded-full">
                      <span className="w-2 h-2 rounded-full bg-[#075E54] animate-pulse" />
                      <span className="mono text-[9.5px] font-bold text-[#075E54]">
                        From:
                      </span>
                      <input
                        type="text"
                        value={waUserPhone}
                        onChange={(e) => setWaUserPhone(e.target.value)}
                        className="w-28 bg-transparent mono text-[10px] font-black text-[#141414] focus:outline-none"
                      />
                    </div>
                  ) : (
                    <span
                      className="px-2.5 py-1 rounded-full mono text-[9.5px] font-bold border"
                      style={{
                        backgroundColor:
                          (CATEGORY_META[selectedPromptCategory as LifeCategory] || CATEGORY_META.work).bg,
                        color: (CATEGORY_META[selectedPromptCategory as LifeCategory] || CATEGORY_META.work).color,
                        borderColor:
                          (CATEGORY_META[selectedPromptCategory as LifeCategory] || CATEGORY_META.work).color,
                      }}
                    >
                      ● {(CATEGORY_META[selectedPromptCategory as LifeCategory] || CATEGORY_META.work).label}
                    </span>
                  )}
                </div>

                {/* One capture surface for voice, typing, and WhatsApp notes. */}
                <div className="order-3 relative z-10 mx-3 mb-3 rounded-2xl border border-[#e5ddd1] bg-white/95 px-3 pb-3 pt-2 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex shrink-0 flex-col items-center gap-1">
                      <button
                        type="button"
                        onClick={handleToggleMic}
                        aria-label={isListeningMic ? "Stop recording" : "Tap to talk"}
                        aria-pressed={isListeningMic}
                        className="relative grid h-[76px] w-[76px] place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#a6573d]"
                      >
                        {radialTicks.slice(0, 32).map((tick: number, index: number) => (
                          <span
                            key={index}
                            aria-hidden="true"
                            className={`absolute left-1/2 top-1/2 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors ${isListeningMic ? "bg-[#a6573d]" : "bg-[#d9c6b8]"}`}
                            style={{
                              height: `${Math.max(7, Math.round(tick * 0.55))}px`,
                              transform: `rotate(${index * 11.25}deg) translateY(-31px)`,
                            }}
                          />
                        ))}
                        <span className={`relative z-10 grid h-11 w-11 place-items-center rounded-full text-white shadow-md transition ${isListeningMic ? "scale-110 bg-[#292722]" : "bg-[#a6573d] hover:bg-[#87462f]"}`}>
                          <Mic size={19} />
                        </span>
                      </button>
                      <span className="text-[9px] font-semibold text-[#796d62]">{isListeningMic ? "Listening" : "Tap to talk"}</span>
                    </div>
                    <textarea
                      rows={3}
                      value={spokenOrTypedInput}
                      onChange={(event) => setSpokenOrTypedInput(event.target.value)}
                      placeholder={inputChannel === "whatsapp_channel" ? "Add the moment or reply you want saved..." : brain.virtualYou.userName ? `Tell Zee what happened, ${brain.virtualYou.userName}...` : "Tell Zee what happened..."}
                      className="min-h-[76px] w-full resize-y bg-transparent px-1 py-2 text-sm leading-5 text-[#292722] outline-none placeholder:text-[#a39a8e]"
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#eee7dd] pt-2">
                    <span className="flex items-center gap-2 text-[10px] text-[#81786c]">
                      {isListeningMic ? <><span className="h-2 w-2 animate-pulse rounded-full bg-[#a6573d]" />Listening {Math.floor(recordingSec / 60)}:{String(recordingSec % 60).padStart(2, "0")}</> : hasRecordedAudio ? "Voice note ready" : isAnalyzingBrain ? analysisStepText || "Zee is listening..." : "Speak, type, or answer Zee"}
                    </span>
                    <div className="flex gap-2">
                      <button type="button" disabled={(!spokenOrTypedInput.trim() && !hasRecordedAudio && !isListeningMic) || isAnalyzingBrain || waIsProcessing || (inputChannel === "whatsapp_channel" && !waUserPhone.trim())} onClick={() => inputChannel === "whatsapp_channel" ? void handleSendWhatsAppChannel({ forceSegregate: true }) : void handleAnalyzeAndSaveToMemory()} className="inline-flex items-center gap-1.5 rounded-xl bg-[#20211d] px-3 py-2 text-[10px] font-semibold text-white transition hover:bg-[#3d3b34] disabled:cursor-not-allowed disabled:opacity-40"><Sparkles size={13} />{isAnalyzingBrain || waIsProcessing ? "Saving..." : inputChannel === "whatsapp_channel" ? "Save inbox story" : "Save & ask Zee"}</button>
                    </div>
                  </div>
                </div>

                {/* Conversation surface: the user's memories and Zee's replies live in one chat thread. */}
                <div className="order-2 relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden bg-white/45">
                  <div ref={chatScrollRef} aria-live="polite" className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
                    {!activeStreamItem && activeConversationItems.length === 0 && (
                      <div className="mx-auto flex min-h-[440px] w-full max-w-lg flex-col justify-center py-6 lg:min-h-full">
                        <div className="rounded-3xl border border-[#e5ddd1] bg-white/90 p-5 shadow-[0_12px_32px_rgba(54,42,28,0.07)] sm:p-6">
                          <div className="flex items-start gap-3">
                            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#f6e6dc]"><Pip mood={isAnalyzingBrain ? "thinking" : "happy"} size={42} interactive={false} showDialogue={false} /></div>
                            <div>
                              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#a6573d]">Start anywhere</p>
                              <h2 className="mt-1 font-serif text-2xl leading-tight text-[#292722]">One real moment is enough.</h2>
                            </div>
                          </div>
                          <p className="mt-3 text-xs leading-5 text-[#746b60]">Speak or type below. Share a detail, a choice, or something that stayed with you. Zee will reflect it back and ask one follow-up before you decide whether to turn it into a script.</p>
                          <div className="mt-4 rounded-2xl bg-[#faf7f1] p-3">
                            <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#8a7e70]">A simple first pass</p>
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] font-medium text-[#554b41]">
                              <span className="rounded-full bg-white px-2.5 py-1">1. Share the moment</span>
                              <ArrowRight size={12} className="text-[#b58d71]" />
                              <span className="rounded-full bg-white px-2.5 py-1">2. Review Zee&apos;s reflection</span>
                              <ArrowRight size={12} className="text-[#b58d71]" />
                              <span className="rounded-full bg-white px-2.5 py-1">3. Choose what comes next</span>
                            </div>
                          </div>
                          <div className="mt-4">
                            <p className="mb-2 text-[10px] font-semibold text-[#665d53]">Need a place to begin?</p>
                            <div className="flex flex-col gap-1.5">
                              {STORY_STARTERS.map((starter) => (
                                <button
                                  key={starter.label}
                                  type="button"
                                  onClick={() => {
                                    setSelectedPromptCategory(starter.category);
                                    setInputChannel("studio_mic");
                                    setSpokenOrTypedInput(starter.prompt);
                                  }}
                                  className="flex items-center justify-between gap-2 rounded-xl border border-[#e8e1d7] bg-white px-3 py-2 text-left text-[10px] font-medium text-[#554b41] transition hover:border-[#a6573d] hover:bg-[#fffdfa]"
                                >
                                  <span>{starter.label}</span><ArrowRight size={12} className="shrink-0 text-[#a6573d]" />
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {activeConversationItems.map((turn: any) => (
                      <div key={turn.id} className="space-y-2.5">
                        <div className="ml-auto max-w-[86%] rounded-2xl rounded-br-sm bg-[#a6573d] px-3.5 py-2.5 text-xs leading-5 text-white shadow-sm">
                          <span className="mb-1 block text-[9px] font-semibold uppercase tracking-wide text-white/70">You</span>{turn.story}
                        </div>
                        <div className="max-w-[90%] rounded-2xl rounded-bl-sm border border-[#e9e0d7] bg-white px-3.5 py-2.5 text-xs leading-5 text-[#37312b] shadow-sm">
                          <div className="mb-1 flex items-center gap-1.5"><Pip mood={isAnalyzingBrain ? "thinking" : "happy"} size={24} interactive={false} showDialogue={false} /><span className="text-[9px] font-semibold uppercase tracking-wide text-[#a6573d]">Zee</span></div>{turn.zeeAnalysis}
                        </div>
                      </div>
                    ))}

                    {activeStreamItem ? (
                      <div className="space-y-2.5">
                        <div className="ml-auto max-w-[86%] rounded-2xl rounded-br-sm bg-[#a6573d] px-3.5 py-2.5 text-xs leading-5 text-white shadow-sm">
                          <span className="mb-1 block text-[9px] font-semibold uppercase tracking-wide text-white/70">You</span>{activeStreamItem.story}
                        </div>
                        <div className="max-w-[90%] rounded-2xl rounded-bl-sm border border-[#e9e0d7] bg-white px-3.5 py-2.5 text-xs leading-5 text-[#37312b] shadow-sm">
                          <div className="mb-1 flex items-center gap-1.5"><Pip mood={isAnalyzingBrain ? "thinking" : "happy"} size={24} interactive={false} showDialogue={false} /><span className="text-[9px] font-semibold uppercase tracking-wide text-[#a6573d]">Zee</span></div>
                          <p>{activeStreamItem.zeeAnalysis}</p>
                          <p className="mt-2 border-t border-[#eee7dd] pt-2 font-semibold text-[#554338]">{activeStreamItem.followUpQuestion || activeItemPrompt.followUpQuestion}</p>
                        </div>
                      </div>
                    ) : activeConversationItems.length > 0 ? (
                      <div className="max-w-[90%] rounded-2xl rounded-bl-sm border border-[#e9e0d7] bg-white px-3.5 py-2.5 text-xs leading-5 text-[#37312b] shadow-sm">
                        <div className="mb-1 flex items-center gap-1.5"><Pip mood={isAnalyzingBrain ? "thinking" : "happy"} size={24} interactive={false} showDialogue={false} /><span className="text-[9px] font-semibold uppercase tracking-wide text-[#a6573d]">Zee</span></div>{dynamicZeePrompt.memoryAwareQuestion}
                      </div>
                    ) : null}
                    {isAnalyzingBrain && <div className="flex items-center gap-2 text-[10px] text-[#81786c]"><Pip mood="thinking" size={24} interactive={false} showDialogue={false} />{analysisStepText || "Zee is listening..."}</div>}
                  </div>
                </div>
                {/* 2-Min WhatsApp Guard Alert if > 120s */}
                {waGuardAlert && (
                  <div className="order-2 mx-3 mt-2 flex items-center justify-between gap-2 rounded-xl border-2 border-rose-600 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-900">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle size={14} className="text-rose-600 shrink-0" />
                      <span>{waGuardAlert}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setWaSimDurationSec(90);
                        setWaGuardAlert(null);
                      }}
                      className="px-2 py-0.5 rounded bg-rose-600 text-white mono text-[9.5px] font-bold shrink-0 cursor-pointer"
                    >
                      Set 1:30
                    </button>
                  </div>
                )}

              </section>
  );
}
