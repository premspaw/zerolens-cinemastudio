"use client";

import React from "react";
import { FolderOpen } from "lucide-react";
import Pip from "../../../components/Pip";
import { CATEGORY_ICONS, LIFE_CATEGORIES } from "../youViewConstants";
import { CATEGORY_META } from "@zeroedits/lib/zee-brain";

export function YouViewHeader({ studio }: { studio: any }) {
  const {
    brain,
    isAnalyzingBrain,
    isListeningMic,
    selectedPromptCategory,
    setSelectedPromptCategory,
    activeSubTab,
    setActiveSubTab,
    editingName,
    setEditingName,
    tempNameInput,
    setTempNameInput,
    handleSaveUserName,
    cameraWallets,
    aiWallets,
  } = studio;

  return (
          <section className="grid items-center gap-3 border-b border-[#e5ddd1] bg-[#fffdfa] px-4 py-3 sm:px-5 lg:grid-cols-[minmax(280px,0.85fr)_1.5fr]">
            <div className="flex min-w-0 items-center gap-2.5">
              <Pip mood={isListeningMic ? "listening" : "happy"} size={38} interactive={false} showDialogue={false} />
              <div className="min-w-0">
                <h2 className="text-xs font-semibold text-[#292722]">Tell your story to Zee</h2>
                <p className="text-[10px] leading-4 text-[#786e64]">Talk for up to 2 minutes. Saved stories, voice, brand and style preferences become shared context for writing and video generation.</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {LIFE_CATEGORIES.map((cat) => {
                const meta = CATEGORY_META[cat];
                const selected = selectedPromptCategory === cat;
                const label = cat === "work" ? "Work" : cat === "personal" ? "Personal" : cat === "relationships" ? "Bonds" : meta.shortLabel;
                return <button key={cat} type="button" onClick={() => setSelectedPromptCategory(cat)} className="rounded-full border px-2.5 py-1 text-[10px] font-medium transition" style={{ backgroundColor: selected ? `${meta.color}14` : "#fff", color: selected ? meta.color : "#62594f", borderColor: selected ? meta.color : "#e8e1d7" }}>{CATEGORY_ICONS[cat]} <span className="ml-1">{label}</span></button>;
              })}
            </div>
          </section>
  );
}
