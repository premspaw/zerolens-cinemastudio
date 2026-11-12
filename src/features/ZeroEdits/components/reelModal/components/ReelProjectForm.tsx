import React from "react";
import { Database, ShieldCheck } from "lucide-react";
import type { ProjectFormatType } from "@zeroedits/lib/studio-projects";

interface ReelProjectFormProps {
  selectedFormat: ProjectFormatType;
  title: string;
  setTitle: (title: string) => void;
  episodeCount: number;
  setEpisodeCount: (count: number) => void;
  storyPrompt: string;
  setStoryPrompt: (prompt: string) => void;
  selectedTone: string;
  selectedVoice: string;
  selectedTemplate: string;
  selectedRatio: string;
}

export default function ReelProjectForm({
  selectedFormat,
  title,
  setTitle,
  episodeCount,
  setEpisodeCount,
  storyPrompt,
  setStoryPrompt,
  selectedTone,
  selectedVoice,
  selectedTemplate,
  selectedRatio,
}: ReelProjectFormProps) {
  return (
    <div className="pt-3 border-t border-[#2A2E3D] space-y-3 font-['Poppins',sans-serif]">
      {/* Step 6 Section Header */}
      <div className="flex items-center gap-2 mb-2">
        <span className="w-5 h-5 rounded-full bg-[#14161D] border border-[#2A2E3D] text-[#D5FF40] mono text-[10px] font-black grid place-items-center">
          6
        </span>
        <label className="text-[12.5px] font-extrabold uppercase tracking-wide text-white">
          {selectedFormat === "series" ? "Series Identity & Hook" : "Project Details & Story Topic"}
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-black uppercase tracking-wider text-[#C0C2B8] mb-1">
            {selectedFormat === "series" ? "Series Title / Theme Name" : "Reel Project Title"}
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Daily Founder Lessons, AI Decoded..."
            className="w-full px-3.5 py-2 rounded-xl border border-[#2A2E3D] bg-[#14161D] text-[13px] font-semibold text-white placeholder-[#C0C2B8]/40 outline-none hover:border-[#2A2E3D]/80 focus:border-[#D5FF40] focus:ring-1 focus:ring-[#D5FF40]/30 transition"
          />
        </div>

        {selectedFormat === "series" && (
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-[#C0C2B8] mb-1">
              Planned Episodes
            </label>
            <select
              value={episodeCount}
              onChange={(e) => setEpisodeCount(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-[#2A2E3D] bg-[#14161D] text-[13px] font-bold text-white outline-none hover:border-[#2A2E3D]/80 focus:border-[#D5FF40] cursor-pointer transition"
            >
              <option value={3} className="bg-[#14161D] text-white">3 Episodes (Mini-Series)</option>
              <option value={5} className="bg-[#14161D] text-white">5 Episodes (Standard)</option>
              <option value={10} className="bg-[#14161D] text-white">10 Episodes (Masterclass)</option>
              <option value={30} className="bg-[#14161D] text-white">30 Episodes (Daily Show)</option>
            </select>
          </div>
        )}
      </div>

      <div>
        <label className="block text-[11px] font-black uppercase tracking-wider text-[#C0C2B8] mb-1">
          Story Idea, Hook or Starting Topic
        </label>
        <textarea
          rows={2}
          value={storyPrompt}
          onChange={(e) => setStoryPrompt(e.target.value)}
          placeholder="Paste your script, write an opening hook, or describe what happens in Episode 1..."
          className="w-full px-3.5 py-2 rounded-xl border border-[#2A2E3D] bg-[#14161D] text-[12.5px] text-white placeholder-[#C0C2B8]/40 outline-none hover:border-[#2A2E3D]/80 focus:border-[#D5FF40] focus:ring-1 focus:ring-[#D5FF40]/30 resize-none transition"
        />
      </div>

      {/* Live Database File Preview Banner */}
      <div className="p-3.5 rounded-2xl border border-[#2A2E3D] bg-[#0C0C0E] shadow-[0_4px_16px_rgba(0,0,0,0.5)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#14161D] border border-[#2A2E3D] text-[#D5FF40] grid place-items-center shrink-0">
            <Database size={15} />
          </div>
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="mono text-[10.5px] font-bold text-white">
                Database File:
              </span>
              <code className="mono text-[10px] px-2 py-0.5 rounded bg-[#14161D] border border-[#2A2E3D] text-[#D5FF40] font-bold">
                data/storybank/projects/{selectedFormat}-
                {(title || "project").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 16)}.json
              </code>
            </div>
            <div className="flex items-center gap-2 mt-1 mono text-[9px] text-[#C0C2B8] flex-wrap">
              <span>🔒 Tone: <strong className="text-white">{selectedTone}</strong></span>
              <span>•</span>
              <span>🔒 Voice: <strong className="text-white">{selectedVoice}</strong></span>
              <span>•</span>
              <span>🔒 Template: <strong className="text-white">{selectedTemplate}</strong></span>
              <span>•</span>
              <span>Ratio: <strong className="text-white">{selectedRatio}</strong></span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 mono text-[10px] text-[#D5FF40] font-bold shrink-0 bg-[#D5FF40]/10 border border-[#D5FF40]/30 px-2.5 py-1 rounded-full">
          <ShieldCheck size={13} className="text-[#D5FF40]" />
          <span>Memory SD Auto-Lock</span>
        </div>
      </div>
    </div>
  );
}
