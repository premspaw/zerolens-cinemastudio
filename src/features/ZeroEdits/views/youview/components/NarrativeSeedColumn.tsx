"use client";

import React from "react";
import { Sparkles, ArrowRight, Wand2, Mic, Clapperboard } from "lucide-react";
import Pip from "../../../components/Pip";
import { CATEGORY_META, buildScriptBeatsForStory } from "@zeroedits/lib/zee-brain";

export function NarrativeSeedColumn({ studio }: { studio: any }) {
  const {
    brain,
    isAnalyzingBrain,
    activeStreamItem,
    activeItemPrompt,
    activeConversationItems,
    handleToggleMic,
    setSpokenOrTypedInput,
    setInputChannel,
    setReplyingToMemoryId,
    setSelectedPromptCategory,
    onSelectTopicForScript,
    onSwitchToTab,
  } = studio;

  return (
              <aside className="flex flex-col bg-gradient-to-b from-[#FAF8F3] to-[#F5F1E8]/60 h-full max-h-[860px]">
                <div className="px-4 pb-4 pt-1.5 border-b border-[#1E1E1C]/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Pip mood={isAnalyzingBrain ? "thinking" : "happy"} size={34} interactive={false} showDialogue={false} />
                    <div>
                      <span className="mono text-[10px] font-bold uppercase tracking-widest text-[#E4491B] block">
                        A thoughtful reflection
                      </span>
                      <h2 className="serif text-xl font-bold text-[#141414] tracking-tight">
                        What Zee heard
                      </h2>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#f6e6dc] text-[#925339] mono text-[10px] font-bold">Story partner</span>
                </div>

                {isAnalyzingBrain && <div aria-live="polite" className="mx-4 mt-3 flex items-center gap-2 rounded-xl border border-[#e5ddd1] bg-white/80 px-3 py-2 text-[10px] text-[#776d62]"><Pip mood="thinking" size={24} interactive={false} showDialogue={false} />Zee is listening and preparing a thoughtful follow-up...</div>}

                {activeStreamItem ? (
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {/* 1. ZEE'S CONVERSATIONAL REPLY & FOLLOW-UP QUESTION */}
                    <div className="rounded-2xl border-2 border-[#141414] bg-white p-4 shadow-[4px_4px_0px_#141414] relative">
                      <div className="flex items-center gap-3 mb-2.5">
                        <div className="w-11 h-11 rounded-xl border-2 border-[#141414] bg-[#F6D9CC] flex items-center justify-center shrink-0">
                          <Pip
                            mood="happy"
                            size={40}
                            interactive={false}
                            showDialogue={false}
                          />
                        </div>
                        <div>
                          <div className="mono text-[10px] font-bold uppercase text-[#E4491B]">
                            {brain.virtualYou.userName ? `Zee's reflection for ${brain.virtualYou.userName}` : "Zee's reflection on your story"}
                          </div>
                          <div className="serif text-base font-bold text-[#141414]">
                            Here is what I understood
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-[#1E1E1C] leading-relaxed bg-[#FAF8F3] p-3 rounded-xl border border-[#D5D2C8]">
                        {activeStreamItem.zeeAnalysis}
                      </p>

                      {/* Zee's Memory-Aware Follow-Up Question to Keep the Conversation Flowing */}
                      <div className="mt-3 p-3 rounded-xl bg-gradient-to-r from-[#F6D9CC]/60 to-[#FEF3C7]/60 border border-[#E4491B]/35">
                        <div className="mono text-[9px] font-bold uppercase text-[#E4491B] mb-1">
                          A useful next question
                        </div>
                        <p className="serif text-sm font-bold text-[#141414] leading-snug">
                          &ldquo;{activeStreamItem.followUpQuestion || activeItemPrompt.followUpQuestion}&rdquo;
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPromptCategory(activeStreamItem.category);
                              setInputChannel("studio_mic");
                              setReplyingToMemoryId(activeStreamItem.id);
                              setSpokenOrTypedInput("");
                              handleToggleMic();
                            }}
                            className="px-3 py-1 rounded-lg bg-[#141414] hover:bg-[#E4491B] text-white mono text-[10px] font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <Mic size={11} />
                            <span>Answer Zee with Mic</span>
                          </button>
                          <span className="mono text-[9.5px] font-bold text-[#6E6A63]">
                            Linked to {activeItemPrompt.matchedGalleryPlaceOrFolder}
                          </span>
                        </div>
                      </div>
                    </div>

                    {activeConversationItems.length > 0 && (
                      <div className="rounded-2xl border border-[#e7dfd5] bg-white/75 p-3">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8a7e70]">Earlier in this conversation</p>
                        <div className="mt-2 space-y-2">
                          {activeConversationItems.map((turn: any) => (
                            <div key={turn.id} className="border-l-2 border-[#d9a485] pl-2.5">
                              <p className="text-[10px] font-semibold text-[#554b41]">{turn.title}</p>
                              <p className="mt-0.5 line-clamp-2 text-[10px] leading-4 text-[#766d63]">{turn.story}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 2. STORYTELLING HOOK & NARRATIVE SEED (From your lived experience) */}
                    <div className="rounded-2xl border-2 border-[#141414] bg-white p-4 shadow-[3px_3px_0px_#141414] space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="mono text-[10px] font-bold uppercase tracking-wider text-[#E4491B]">
                          Storytelling Seed • Ready for Next Stage
                        </span>
                        <Sparkles size={13} className="text-[#E4491B]" />
                      </div>

                      <div className="p-3 rounded-xl bg-[#141414] text-white">
                        <div className="mono text-[9px] uppercase text-[#FFE17D] font-bold mb-1">
                          Humanized Story Hook:
                        </div>
                        <p className="serif text-sm font-bold leading-snug">
                          &ldquo;{activeStreamItem.reelHookIdea}&rdquo;
                        </p>
                      </div>

                      {/* 4-BEAT REEL SCRIPT CARD PREVIEW (Decoded from Voice/WhatsApp) */}
                      <div className="pt-1.5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="mono text-[10px] font-bold uppercase text-[#141414] flex items-center gap-1">
                            <Clapperboard size={11} className="text-[#E4491B]" />
                            <span>Decoded 4-Beat Reel Script</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (onSelectTopicForScript) {
                                onSelectTopicForScript(activeStreamItem.story);
                              } else if (onSwitchToTab) {
                                onSwitchToTab("script");
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#E4491B] hover:bg-[#141414] text-white mono text-[9.5px] font-bold flex items-center gap-1 transition cursor-pointer"
                          >
                            <span>Open in Scripting</span>
                            <ArrowRight size={10} />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-1.5">
                          {(
                            activeStreamItem.scriptBeats ||
                            buildScriptBeatsForStory(
                              activeStreamItem.title,
                              activeStreamItem.story,
                              activeStreamItem.category,
                              activeStreamItem.reelHookIdea
                            )
                          ).map((beat: any) => (
                            <div
                              key={beat.id}
                              className="p-2.5 rounded-xl bg-[#FAF8F3] border border-[#141414]/15 flex items-start gap-2"
                            >
                              <span className="px-1.5 py-0.5 rounded bg-[#141414] text-[#FFE17D] mono text-[9px] font-bold shrink-0 mt-0.5">
                                {beat.label} • {beat.range}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-[#141414] leading-snug">
                                  &ldquo;{beat.text}&rdquo;
                                </p>
                                <p className="mono text-[9.5px] text-[#6E6A63] truncate mt-0.5">
                                  🎬 {beat.visual}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                    </div>
                  </div>
                ) : (
                  <div className="m-4 rounded-2xl border border-[#e5ddd1] bg-white/80 p-4">
                    <p className="font-serif text-lg text-[#292722]">Your story can start here.</p>
                    <p className="mt-2 text-xs leading-5 text-[#766d63]">Share a real moment. Zee will reflect what it heard, ask one useful follow-up, and keep your answer connected to the same conversation.</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">{["Turning points", "People and relationships", "Work and craft", "Goals and ideas", "Voice and boundaries", "Visual taste"].map((topic) => <span key={topic} className="rounded-full border border-[#e8e1d7] bg-[#fbf9f5] px-2.5 py-1 text-[9px] text-[#73685d]">{topic}</span>)}</div>
                  </div>
                )}
              </aside>
  );
}
