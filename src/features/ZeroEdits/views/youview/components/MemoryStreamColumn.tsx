"use client";

import React from "react";
import {
  Sparkles,
  Search,
  Sliders,
  Check,
  Smartphone,
  FolderOpen,
} from "lucide-react";
import { CATEGORY_ICONS, LIFE_CATEGORIES } from "../youViewConstants";
import { CATEGORY_META, type LifeCategory } from "@zeroedits/lib/zee-brain";

export function MemoryStreamColumn({ studio }: { studio: any }) {
  const {
    brain,
    memoryFilter,
    setMemoryFilter,
    selectedPromptCategory,
    setSelectedPromptCategory,
    streamSearchQuery,
    setStreamSearchQuery,
    selectedStreamItemId,
    setSelectedStreamItemId,
    activeStreamItem,
    filteredMemories,
    editingName,
    setEditingName,
    tempNameInput,
    setTempNameInput,
    handleSaveUserName,
  } = studio;

  return (
              <aside className="flex h-full max-h-[860px] flex-col bg-gradient-to-b from-[#fbf8f2] via-[#f8f4ed] to-[#f6e7dc]/60">
                <div className="px-4 pb-4 pt-1.5 border-b border-[#1E1E1C]/10">
                  <div className="mb-4">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#a6573d]">{brain.memories.length} stories / {brain.gallery.length} visuals</p>
                    <h1 className="mt-1 font-serif text-[25px] leading-none tracking-tight text-[#25231f]">Living memory</h1>
                    <div className="mt-1 flex items-center gap-1.5 text-[10px] text-[#746b60]">
                      {editingName ? <input autoFocus aria-label="Your name" value={tempNameInput} onChange={(event) => setTempNameInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") handleSaveUserName(); }} onBlur={handleSaveUserName} placeholder="Add your name" className="w-28 border-b border-[#a6573d]/40 bg-transparent outline-none" /> : <span>{brain.virtualYou.userName ? `of ${brain.virtualYou.userName}` : "Stories, voice and point of view"}</span>}
                      {!editingName && <button type="button" onClick={() => { setTempNameInput(brain.virtualYou.userName); setEditingName(true); }} className="rounded-full border border-[#ded5c9] bg-white px-2 py-0.5 text-[9px] hover:border-[#b58d71]">{brain.virtualYou.userName ? "Edit" : "Add name"}</button>}
                    </div>
                  </div>
                  <div className="flex items-center justify-between mb-2.5">
                    <div>
                      <span className="mono text-[10px] font-bold uppercase tracking-widest text-[#E4491B] block">
                        Personal Life • Business • Horizons
                      </span>
                      <h2 className="serif text-xl font-bold text-[#141414] tracking-tight">Living Stories</h2>
                    </div>
                    <span className="mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#141414] text-[#FFE17D] font-bold">
                      {brain.memories.length} Saved
                    </span>
                  </div>

                  {/* Search Input */}
                  <div className="relative mb-3">
                    <Search
                      size={14}
                      className="w-4 h-4 text-[#6E6A63] absolute left-3 top-1/2 -translate-y-1/2"
                    />
                    <input
                      type="text"
                      value={streamSearchQuery}
                      onChange={(e) => setStreamSearchQuery(e.target.value)}
                      placeholder="Search personal life, business, travel..."
                      className="w-full pl-9 pr-3 py-2 bg-white border-2 border-[#141414]/15 rounded-xl text-xs text-[#1E1E1C] placeholder:text-[#6E6A63]/65 focus:outline-none focus:border-[#E4491B] transition"
                    />
                  </div>

                  {/* Quiet, consistent life-story filters */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMemoryFilter("all")}
                      className={`rounded-xl border px-2.5 py-1.5 text-[10px] font-medium transition-all cursor-pointer ${
                        memoryFilter === "all"
                          ? "bg-[#292722] text-white border-[#292722]"
                          : "bg-white text-[#62594f] border-[#e8e1d7] hover:border-[#bca997]"
                      }`}
                    >
                      All <span className="ml-1 opacity-70">{brain.memories.length}</span>
                    </button>
                    {LIFE_CATEGORIES.map((cat) => {
                      const meta = CATEGORY_META[cat];
                      const active = memoryFilter === cat;
                      const displayLabel = cat === "work" ? "Work" : cat === "personal" ? "Personal" : cat === "relationships" ? "Relationships" : meta.shortLabel;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setMemoryFilter(cat)}
                          className="rounded-xl border px-2.5 py-1.5 text-[10px] font-medium transition-all cursor-pointer flex items-center gap-1.5"
                          style={{
                            backgroundColor: active ? `${meta.color}14` : "#fff",
                            color: active ? meta.color : "#62594f",
                            borderColor: active ? meta.color : "#e8e1d7",
                          }}
                        >
                          <span style={{ color: meta.color }}>{CATEGORY_ICONS[cat]}</span>
                          <span>{displayLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Colorful Differentiated Story Cards with Category Waveforms */}
                <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                  {filteredMemories.length === 0 && <div className="rounded-2xl border border-dashed border-[#d9c9b9] bg-white/65 p-4"><p className="font-serif text-lg text-[#332d27]">Your stories start here.</p><p className="mt-1 text-[10px] leading-4 text-[#786e64]">Share a turning point, a person who shaped you, what you are building, or what you want people to understand.</p></div>}
                  {filteredMemories.map((mem: any, idx: number) => {
                    const meta = CATEGORY_META[mem.category as LifeCategory] || CATEGORY_META.work;
                    const isSelected = activeStreamItem?.id === mem.id;
                    const pillarBadge =
                      mem.category === "work"
                        ? "Business & Craft"
                        : mem.category === "personal"
                        ? "Personal Life"
                        : meta.label;
                    const waveBars =
                      mem.waveform && mem.waveform.length > 0
                        ? mem.waveform
                        : Array.from(
                            { length: 30 },
                            (_, idx) =>
                              28 + ((idx * 19 + mem.title.length * 7) % 58)
                          );

                    return (
                      <button
                        key={`${mem.id}-${idx}`}
                        type="button"
                        onClick={() => {
                          setSelectedStreamItemId(mem.id);
                          setSelectedPromptCategory(mem.category);
                        }}
                        className={`w-full text-left p-3.5 rounded-2xl transition-all duration-200 border-2 relative group cursor-pointer overflow-hidden ${
                          isSelected
                            ? "bg-white border-[#b88268] shadow-[0_10px_26px_rgba(71,48,34,0.11)] -translate-y-0.5"
                            : "bg-white/75 border-[#e7dfd5] hover:-translate-y-0.5 hover:bg-white hover:border-[#cdb6a5] hover:shadow-[0_8px_22px_rgba(71,48,34,0.07)]"
                        }`}
                      >
                        {/* Top Color Bar Differentiator */}
                        <div
                          className="absolute top-0 left-0 right-0 h-1.5"
                          style={{ backgroundColor: meta.color }}
                        />

                        <div className="flex items-center justify-between gap-2 mt-1 mb-1.5">
                          <div className="flex flex-wrap items-center gap-1">
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] mono font-bold uppercase border"
                              style={{
                                backgroundColor: meta.bg,
                                color: meta.color,
                                borderColor: meta.color,
                              }}
                            >
                              {CATEGORY_ICONS[mem.category as LifeCategory]}
                              <span>{mem.subSegment || pillarBadge}</span>
                            </span>
                            {(mem.userPhone ||
                              mem.source === "whatsapp_voice" ||
                              mem.source === "whatsapp_chat") && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCF8C6] text-[#075E54] border border-[#25D366] mono text-[9px] font-bold">
                                <Smartphone size={9} />
                                <span>From {mem.userPhone || "+91..."}</span>
                              </span>
                            )}
                          </div>
                          <span className="mono text-[10px] font-bold text-[#6E6A63] bg-[#FAF8F3] px-2 py-0.5 rounded-md border border-[#D5D2C8] shrink-0">
                            {mem.durationLabel || "2:00"}
                          </span>
                        </div>

                        <h3 className="serif text-base font-bold text-[#141414] leading-snug mb-1 line-clamp-1">
                          {mem.title}
                        </h3>

                        <div className="flex items-center justify-between text-[10px] mono text-[#6E6A63] mb-1.5">
                          <span>{mem.date}</span>
                          <span
                            className="font-bold"
                            style={{ color: meta.color }}
                          >
                            ● {mem.emotionTone}
                          </span>
                        </div>

                        {/* Colorful 30-Bar Acoustic Waveform Strip */}
                        <div className="flex items-center gap-[2px] h-5 my-1.5 px-1.5 py-1 rounded-lg bg-[#FAF8F3]">
                          {waveBars.slice(0, 30).map((val: number, idx: number) => (
                            <div
                              key={idx}
                              className="flex-1 rounded-full transition-all duration-300"
                              style={{
                                height: `${Math.max(18, val)}%`,
                                backgroundColor: isSelected
                                  ? idx % 2 === 0
                                    ? meta.color
                                    : "#141414"
                                  : `${meta.color}88`,
                              }}
                            />
                          ))}
                        </div>

                        <p className="text-xs text-[#4A4842] line-clamp-2 leading-relaxed mt-1">
                          &ldquo;{mem.story}&rdquo;
                        </p>
                      </button>
                    );
                  })}
                </div>
              </aside>
  );
}
