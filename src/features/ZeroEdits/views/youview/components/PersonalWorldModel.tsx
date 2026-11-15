"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  ArrowRight,
  Check,
  X,
  Shield,
  RefreshCw,
  Copy,
  Smartphone,
  Clapperboard,
  Film,
  Layers,
} from "lucide-react";
import BrandIdentityPanel from "../../../components/BrandIdentityPanel";
import type { ZeeMatchedVariables } from "@zeroedits/lib/zee-brain";
import { CATEGORY_ICONS, LIFE_CATEGORIES } from "../youViewConstants";

export function PersonalWorldModel({ studio }: { studio: any }) {
  const {
    brain,
    updateBrain,
    reelScanInput,
    setReelScanInput,
    isScanningReel,
    scanReelStep,
    handleScanLikedReel,
    activeStreamItem,
    waSetup,
    waSyncMessage,
    syncWhatsAppStories,
    setActiveSubTab,
    setInputChannel,
    isAdminMode,
    copiedVarKey,
    handleCopyVariable,
    onSelectTopicForScript,
    onSwitchToTab,
  } = studio;

  return (
    <div className="space-y-7">
          <section className="overflow-hidden rounded-[26px] border border-[#e5ddd1] bg-[#fffdfa] shadow-[0_16px_48px_rgba(54,42,28,0.06)]">
            <div className="grid gap-0 lg:grid-cols-[0.8fr_1.2fr]">
              <div className="bg-[#20211d] p-5 text-white sm:p-7">
                <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-[#e6ad82]">Anonymous style references</p>
                <h2 className="mt-2 max-w-sm font-serif text-3xl leading-tight">Save the feel. Keep your voice.</h2>
                <p className="mt-2 max-w-md text-xs leading-5 text-white/65">Paste a public video link or describe a creator’s style. Zee saves broad notes about tone, openings, pace, visuals, and captions. Those notes guide your own work without showing creator names or copying their lines.</p>
                <div className="mt-5 flex flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row">
                  <input type="text" value={reelScanInput} onChange={(event) => setReelScanInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void handleScanLikedReel(); }} placeholder="Paste a public reference video link or describe the style" className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-xs text-white outline-none placeholder:text-white/55 focus:border-[#e6ad82]" />
                  <button type="button" onClick={() => void handleScanLikedReel()} disabled={!reelScanInput.trim() || isScanningReel} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#e6ad82] px-4 py-2.5 text-xs font-semibold text-[#20211d] transition hover:bg-[#f0bf9a] disabled:cursor-not-allowed disabled:opacity-45"><Sparkles size={13} />{isScanningReel ? "Reading reference..." : "Save style reference"}</button>
                </div>
                {scanReelStep && <p aria-live="polite" className="mt-2 text-[10px] leading-4 text-white/70">{scanReelStep}</p>}
                <p className="mt-2 text-[10px] leading-4 text-white/45">Reference notes are private to this workspace. The generated work keeps your voice and does not name or copy the source creator.</p>
              </div>
              <div className="p-5 sm:p-7">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div><p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#a6573d]">From memory to making</p><h3 className="mt-1 font-serif text-2xl text-[#25231f]">What are we shaping next?</h3></div>
                  <span className="text-[10px] text-[#8c8378]">{brain.memories.length} lived stories available</span>
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  {[
                    { title: "One short story", kind: "reel", note: "A complete, spoken Instagram reel from one real moment." },
                    { title: "A story series", kind: "series", note: "A premise, connected episode angles and a first episode draft." },
                    { title: "A documentary", kind: "documentary", note: "A narrated treatment that connects moments, people and change." },
                  ].map((output) => (
                    <button key={output.kind} type="button" disabled={!activeStreamItem} onClick={() => {
                      if (!activeStreamItem) return;
                      const direction = output.kind === "series"
                        ? "Develop this into an original short-form storytelling series. Give me a series premise, three distinct episode angles, and a complete spoken script for episode one."
                        : output.kind === "documentary"
                        ? "Shape this into an original short documentary narration with a clear point of view, scene progression and an emotionally earned ending."
                        : "Write one complete, natural spoken short-form story from this real memory, with a strong opening, a clear turning point and an honest ending.";
                      onSelectTopicForScript?.(`${direction}\n\nUse this lived memory as the factual source. Keep first-person details accurate, preserve the meaning, and adapt broad structural patterns from my saved style references without mentioning or imitating any creator.\n\nMemory: ${activeStreamItem.story}`);
                    }} className="group rounded-2xl border border-[#e8e1d7] bg-[#fbf9f5] p-4 text-left transition hover:-translate-y-0.5 hover:border-[#c8a08a] hover:bg-white hover:shadow-[0_10px_24px_rgba(71,48,34,0.08)] disabled:cursor-not-allowed disabled:opacity-50">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f1e2d6] text-[#9c563c] transition group-hover:bg-[#20211d] group-hover:text-white">{output.kind === "series" ? <Layers size={16} /> : output.kind === "documentary" ? <Film size={16} /> : <Clapperboard size={16} />}</div>
                      <h4 className="mt-3 font-serif text-lg text-[#25231f]">{output.title}</h4><p className="mt-1 text-[10px] leading-4 text-[#756d63]">{output.note}</p>
                      <span className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold text-[#a6573d]">Take to Script <ArrowRight size={12} /></span>
                    </button>
                  ))}
                </div>
                {brain.likedReels.length > 0 && <div className="mt-4 border-t border-[#eee7dd] pt-3"><p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8a7e70]">Saved style references</p><div className="mt-2 flex flex-wrap gap-2">{brain.likedReels.slice(0, 4).map((reference: any) => <span key={reference.id} title={`${reference.hookPattern} / ${reference.pacingBpm}`} className="rounded-full border border-[#e8e1d7] bg-white px-3 py-1.5 text-[10px] text-[#675d52]">{reference.detectedFormat === "auto" ? "Style details needed" : `${reference.detectedFormat} / reusable structure`}</span>)}</div></div>}
              </div>
            </div>
          </section>

          <BrandIdentityPanel />

          <section className="rounded-[26px] border border-[#e5ddd1] bg-white p-5 shadow-[0_12px_40px_rgba(54,42,28,0.05)] sm:p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#71695f]">
                  <Smartphone size={13} className="text-[#55775b]" /> WhatsApp memory route
                  <span className={`rounded-full px-2.5 py-1 text-[9px] tracking-normal ${waSetup.configured ? "bg-[#eef7ee] text-[#55775b]" : "bg-[#f7f1e8] text-[#96744f]"}`}>
                    {waSetup.configured ? "Webhook configured" : "Setup pending"}
                  </span>
                </div>
                <h3 className="mt-2 font-serif text-2xl text-[#25231f]">A voice note can become a saved story.</h3>
                <p className="mt-1 text-xs leading-5 text-[#746b60]">
                  Incoming WhatsApp messages enter the story organizer at <code className="rounded bg-[#f6f2eb] px-1.5 py-0.5 text-[10px]">{waSetup.webhookUrl}</code>. Once the owner connection is set up, sync the sorted stories into this same memory gallery.
                </p>
              </div>
              <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                <button type="button" onClick={() => { setActiveSubTab("personalize"); setInputChannel("whatsapp_channel"); }} className="rounded-xl border border-[#ded5c9] bg-[#faf8f4] px-4 py-2.5 text-xs font-semibold text-[#51483e] transition hover:border-[#b58d71] hover:bg-white">
                  Open inbox
                </button>
                <button type="button" onClick={() => void syncWhatsAppStories()} disabled={!waSetup.memorySyncEnabled} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#315f4d] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#274d3e] disabled:cursor-not-allowed disabled:opacity-45">
                  <RefreshCw size={13} /> Sync stories
                </button>
              </div>
            </div>
            {waSyncMessage && <p aria-live="polite" className="mt-3 text-xs text-[#746b60]">{waSyncMessage}</p>}
            {!waSetup.configured && <p className="mt-3 text-[10px] leading-4 text-[#978e82]">The route is in place. Add the WhatsApp Cloud API credentials to enable real incoming messages; the editor’s inbox preview does not claim a live WhatsApp connection.</p>}
          </section>
          {/* ADMIN-ONLY VARIABLES REGISTRY (Hidden unless Admin Mode is toggled ON) */}
          <AnimatePresence>
            {isAdminMode && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 12 }}
                className="rounded-3xl border-2 border-[#141414] bg-[#141414] text-white p-6 shadow-[5px_5px_0px_#E4491B]"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/15 mb-5">
                  <div>
                    <div className="inline-flex items-center gap-1.5 mono text-[11px] font-bold text-[#FFE17D] uppercase tracking-wider">
                      <Shield size={13} />
                      <span>Admin Inspector • Cross-Page Brain Variables</span>
                    </div>
                    <h3 className="serif text-2xl font-bold text-white mt-0.5">
                      Matched Variables Registry (`ZeeMatchedVariables`)
                    </h3>
                    <p className="text-xs text-white/70">
                      Visible only in Admin Mode. These variables bind your saved context across Scripting, Editing, and Publishing.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {(
                    Object.entries(brain.variables) as [
                      keyof ZeeMatchedVariables,
                      string,
                    ][]
                  ).map(([key, value]) => (
                    <div
                      key={String(key)}
                      onClick={() => handleCopyVariable(key, value)}
                      className="p-3.5 rounded-2xl border border-white/15 bg-white/5 hover:border-[#FFE17D] transition cursor-pointer flex flex-col justify-between group"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <code className="mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#E4491B] text-white">
                          {`{{${String(key)}}}`}
                        </code>
                        <span className="mono text-[10px] text-white/60 flex items-center gap-1">
                          {copiedVarKey === key ? (
                            <>
                              <Check size={11} className="text-emerald-400" />
                              <span className="text-emerald-400 font-bold">
                                Copied
                              </span>
                            </>
                          ) : (
                            <>
                              <Copy size={11} />
                              <span>Copy</span>
                            </>
                          )}
                        </span>
                      </div>
                      <p className="text-xs text-white/90 font-medium line-clamp-2 leading-relaxed">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
    </div>
  );
}
