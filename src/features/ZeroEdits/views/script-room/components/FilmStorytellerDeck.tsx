"use client";

import React from "react";
import {
  BookOpen,
  CheckCircle2,
  Clapperboard,
  Film,
  FileSearch,
  Layers,
  Plus,
  Sparkles,
  Tv,
  Users,
  Youtube,
} from "lucide-react";
import {
  type AgentTemplate,
  type FilmDeliverable,
  type FilmDelivery,
  type FilmFormat,
  type ScriptDraft,
  type SeriesProject,
} from "../types";

interface FilmWriterControlsProps {
  agentTemplate: AgentTemplate;
  onSetAgentTemplate: (t: AgentTemplate) => void;
  filmFormat: FilmFormat;
  onSetFilmFormat: (f: FilmFormat) => void;
  filmDelivery: FilmDelivery;
  onSetFilmDelivery: (d: FilmDelivery) => void;
  filmDeliverable: FilmDeliverable;
  onSetFilmDeliverable: (d: FilmDeliverable) => void;
  filmLanguage: string;
  onSetFilmLanguage: (l: string) => void;
  filmGenre: string;
  onSetFilmGenre: (g: string) => void;
  episodeNumber: number;
  onSetEpisodeNumber: (n: number) => void;
  seriesTitle: string;
  onSetSeriesTitle: (s: string) => void;
  seriesEngine: string;
  onSetSeriesEngine: (s: string) => void;
  seriesList: SeriesProject[];
  activeSeries: SeriesProject | null;
  onSelectSeries: (s: SeriesProject | null) => void;
  onSelectSeriesEpisode: (s: SeriesProject, ep: number) => void;
}

const FORMAT_ITEMS: { id: FilmFormat; label: string; icon: React.ReactNode }[] = [
  { id: "film", label: "Film", icon: <Film size={11} /> },
  { id: "documentary", label: "Documentary", icon: <BookOpen size={11} /> },
  { id: "youtube", label: "YouTube", icon: <Youtube size={11} /> },
  { id: "short_form", label: "Short-Form", icon: <Clapperboard size={11} /> },
];

const DELIVERABLE_ITEMS: { id: FilmDeliverable; label: string }[] = [
  { id: "full_script", label: "Full Script" },
  { id: "outline", label: "Outline" },
  { id: "treatment", label: "Treatment" },
  { id: "concept", label: "Concept & Logline" },
  { id: "episode_plan", label: "Episode Plan" },
  { id: "series_bible", label: "Series Bible" },
  { id: "revision", label: "Targeted Revision" },
];

export function FilmWriterToolbar({
  agentTemplate,
  onSetAgentTemplate,
  filmFormat,
  onSetFilmFormat,
  filmDelivery,
  onSetFilmDelivery,
  filmDeliverable,
  onSetFilmDeliverable,
  filmLanguage,
  onSetFilmLanguage,
  filmGenre,
  onSetFilmGenre,
  episodeNumber,
  onSetEpisodeNumber,
  seriesTitle,
  onSetSeriesTitle,
  seriesEngine,
  onSetSeriesEngine,
  seriesList,
  activeSeries,
  onSelectSeries,
  onSelectSeriesEpisode,
}: FilmWriterControlsProps) {
  return (
    <div className="mt-2 rounded-[16px] border border-[#2A2E3D] bg-[#0A0B0E] p-2.5 font-['Poppins',sans-serif]">
      {/* Top Row: Agent Skill / Template Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[8.5px] font-black uppercase tracking-[0.14em] text-[#C0C2B8]">
            Writer Skill
          </span>
          <div
            className="inline-flex rounded-full border border-[#2A2E3D] bg-[#14161D] p-0.5"
            role="group"
            aria-label="Select Script Agent Template"
          >
            <button
              type="button"
              onClick={() => onSetAgentTemplate("creator-voice")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[9.5px] font-bold transition cursor-pointer ${
                agentTemplate === "creator-voice"
                  ? "bg-[#D5FF40] text-[#0A0B0E] font-black shadow-xs"
                  : "text-[#C0C2B8] hover:text-white"
              }`}
            >
              <Sparkles size={11} />
              <span>Creator Voice (Z)</span>
            </button>
            <button
              type="button"
              onClick={() => onSetAgentTemplate("film-writer")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[9.5px] font-bold transition cursor-pointer ${
                agentTemplate === "film-writer"
                  ? "bg-[#D5FF40] text-[#0A0B0E] font-black shadow-xs"
                  : "text-[#C0C2B8] hover:text-white"
              }`}
            >
              <Clapperboard size={11} />
              <span>Film Writer</span>
              <span className="rounded-full bg-black/20 px-1.5 py-0.2 text-[7.5px] uppercase tracking-wider">
                Skill
              </span>
            </button>
          </div>
        </div>

        {agentTemplate === "film-writer" && (
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Delivery: Standalone vs Series */}
            <div className="inline-flex rounded-full border border-[#2A2E3D] bg-[#14161D] p-0.5">
              <button
                type="button"
                onClick={() => onSetFilmDelivery("standalone")}
                className={`rounded-full px-2.5 py-0.5 text-[8.5px] font-bold transition cursor-pointer ${
                  filmDelivery === "standalone"
                    ? "bg-[#D5FF40] text-[#0A0B0E] font-black"
                    : "text-[#C0C2B8] hover:text-white"
                }`}
              >
                Standalone
              </button>
              <button
                type="button"
                onClick={() => onSetFilmDelivery("series")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[8.5px] font-bold transition cursor-pointer ${
                  filmDelivery === "series"
                    ? "bg-[#D5FF40] text-[#0A0B0E] font-black"
                    : "text-[#C0C2B8] hover:text-white"
                }`}
              >
                <Tv size={10} />
                <span>Episodic Series</span>
              </button>
            </div>

            {/* Language Selector */}
            <select
              value={filmLanguage}
              onChange={(e) => onSetFilmLanguage(e.target.value)}
              aria-label="Script language"
              className="rounded-full border border-[#2A2E3D] bg-[#14161D] px-2.5 py-1 text-[8.5px] font-bold text-white outline-none focus:border-[#D5FF40]"
            >
              <option value="English">English</option>
              <option value="Kannada">Kannada</option>
              <option value="Kannada-English">Kannada-English</option>
              <option value="Hindi">Hindi</option>
            </select>
          </div>
        )}
      </div>

      {/* Expanded Film Writer Controls when Film Writer template is active */}
      {agentTemplate === "film-writer" && (
        <div className="mt-2.5 space-y-2 border-t border-[#2A2E3D]/70 pt-2.5">
          {/* Format & Deliverable Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1 text-[8px] font-black uppercase tracking-wider text-[#D5FF40]">
                Format
              </span>
              {FORMAT_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSetFilmFormat(item.id);
                    if (item.id === "documentary" && filmGenre === "Drama") {
                      onSetFilmGenre("Investigative Documentary");
                    }
                  }}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[8.5px] font-bold transition cursor-pointer ${
                    filmFormat === item.id
                      ? "border-[#D5FF40] bg-[#D5FF40]/15 text-[#D5FF40]"
                      : "border-[#2A2E3D] bg-[#14161D] text-[#C0C2B8] hover:text-white"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1 text-[8px] font-black uppercase tracking-wider text-[#C0C2B8]">
                Deliverable
              </span>
              <select
                value={filmDeliverable}
                onChange={(e) => onSetFilmDeliverable(e.target.value as FilmDeliverable)}
                aria-label="Deliverable type"
                className="rounded-full border border-[#2A2E3D] bg-[#14161D] px-2.5 py-0.5 text-[8.5px] font-bold text-[#D5FF40] outline-none focus:border-[#D5FF40]"
              >
                {DELIVERABLE_ITEMS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
              <input
                value={filmGenre}
                onChange={(e) => onSetFilmGenre(e.target.value)}
                placeholder="Genre / Tone (e.g. Sci-Fi, Investigative)"
                className="w-36 rounded-full border border-[#2A2E3D] bg-[#14161D] px-2.5 py-0.5 text-[8.5px] text-white outline-none placeholder:text-zinc-500 focus:border-[#D5FF40]"
              />
            </div>
          </div>

          {/* Series Planning Bar when Episodic Series is selected */}
          {filmDelivery === "series" && (
            <div className="rounded-[12px] border border-[#D5FF40]/30 bg-[#14161D] p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Tv size={12} className="text-[#D5FF40]" />
                  <span className="text-[9px] font-black uppercase tracking-wider text-[#D5FF40]">
                    Series &amp; Episode Continuity Planner
                  </span>
                </div>
                {seriesList.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <select
                      value={activeSeries?.id || ""}
                      onChange={(e) => {
                        const found = seriesList.find((s) => s.id === e.target.value) || null;
                        onSelectSeries(found);
                      }}
                      className="rounded-full border border-[#2A2E3D] bg-[#0A0B0E] px-2.5 py-0.5 text-[8.5px] font-semibold text-white outline-none focus:border-[#D5FF40]"
                    >
                      <option value="">+ New Series Project</option>
                      {seriesList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title} ({s.episodes?.length || 0} eps)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <input
                  value={seriesTitle}
                  onChange={(e) => onSetSeriesTitle(e.target.value)}
                  placeholder="Series title (e.g. Echoes of the Western Ghats)"
                  className="rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] px-2.5 py-1.5 text-[10px] text-white outline-none placeholder:text-zinc-500 focus:border-[#D5FF40]"
                />
                <input
                  value={seriesEngine}
                  onChange={(e) => onSetSeriesEngine(e.target.value)}
                  placeholder={
                    filmFormat === "documentary"
                      ? "Investigative series promise / recurring question..."
                      : "Recurring story engine & central conflict..."
                  }
                  className="rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] px-2.5 py-1.5 text-[10px] text-white outline-none placeholder:text-zinc-500 focus:border-[#D5FF40]"
                />
                <div className="flex items-center gap-1">
                  <span className="text-[8.5px] font-bold text-[#C0C2B8]">Ep #</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={episodeNumber}
                    onChange={(e) => onSetEpisodeNumber(Math.max(1, Number(e.target.value) || 1))}
                    className="w-12 rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] px-2 py-1 text-center text-[10px] font-bold text-[#D5FF40] outline-none focus:border-[#D5FF40]"
                  />
                </div>
              </div>

              {/* Episode Continuity Pills if activeSeries has episodes */}
              {activeSeries && activeSeries.episodes?.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[8px] font-bold uppercase tracking-wider text-zinc-400">
                    Saved Episodes:
                  </span>
                  {activeSeries.episodes.map((ep) => (
                    <button
                      key={ep.episodeNumber}
                      type="button"
                      onClick={() => onSelectSeriesEpisode(activeSeries, ep.episodeNumber)}
                      className={`rounded-full border px-2.5 py-0.5 text-[8px] font-bold transition cursor-pointer ${
                        episodeNumber === ep.episodeNumber
                          ? "border-[#D5FF40] bg-[#D5FF40] text-[#0A0B0E]"
                          : "border-[#2A2E3D] bg-[#0A0B0E] text-[#C0C2B8] hover:border-[#D5FF40]"
                      }`}
                    >
                      Ep {ep.episodeNumber}: {ep.title.slice(0, 24)}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      onSetEpisodeNumber(
                        Math.max(...activeSeries.episodes.map((e) => e.episodeNumber), 0) + 1
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#D5FF40]/50 px-2 py-0.5 text-[8px] font-bold text-[#D5FF40] hover:bg-[#D5FF40]/10 cursor-pointer"
                  >
                    <Plus size={9} /> Next Ep
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface FilmStorytellerDeckProps {
  activeDraft: ScriptDraft;
  onSendToZ: (instruction: string) => void;
  chatLoading: boolean;
  onAdvanceEpisode?: (nextEp: number) => void;
  episodeNumber?: number;
}

export function FilmStorytellerDeck({
  activeDraft,
  onSendToZ,
  chatLoading,
  onAdvanceEpisode,
  episodeNumber = 1,
}: FilmStorytellerDeckProps) {
  const story = activeDraft.story;
  const scenes = activeDraft.scenes || [];
  const characters = activeDraft.characters || [];
  const structure = activeDraft.structure || [];
  const claims = activeDraft.claims || [];
  const sources = activeDraft.sources || [];
  const continuity = activeDraft.continuity;
  const review = activeDraft.review;
  const isDoc = activeDraft.format === "documentary";
  const isSeries = activeDraft.delivery === "series";

  return (
    <div className="space-y-3 font-['Poppins',sans-serif]">
      {/* 1. Story Foundation & Format Banner */}
      <div className="rounded-[18px] border border-[#2A2E3D] bg-[#14161D] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-[#D5FF40] px-2.5 py-0.5 text-[8.5px] font-black uppercase tracking-wider text-[#0A0B0E]">
              {activeDraft.format || "film"} · {activeDraft.delivery || "standalone"}
            </span>
            {activeDraft.deliverable && (
              <span className="rounded-full border border-[#2A2E3D] bg-[#0A0B0E] px-2.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wider text-[#D5FF40]">
                {activeDraft.deliverable.replace("_", " ")}
              </span>
            )}
            {activeDraft.language && (
              <span className="rounded-full border border-[#2A2E3D] bg-[#0A0B0E] px-2 py-0.5 text-[8px] text-[#C0C2B8]">
                {activeDraft.language}
              </span>
            )}
          </div>
          {activeDraft.status && (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[8px] font-bold uppercase tracking-wider ${
                activeDraft.status === "research_pending"
                  ? "border-amber-400/40 bg-amber-400/10 text-amber-300"
                  : "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
              }`}
            >
              Status: {activeDraft.status.replace("_", " ")}
            </span>
          )}
        </div>

        {story && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-[12px] border border-[#2A2E3D] bg-[#0A0B0E] p-2.5 sm:col-span-2">
              <p className="text-[8px] font-black uppercase tracking-wider text-[#D5FF40]">
                {isDoc ? "Central Investigative Question" : "Premise / Logline"}
              </p>
              <p className="mt-1 text-[12.5px] font-semibold leading-relaxed text-white">
                {story.logline_or_question}
              </p>
            </div>
            <div className="rounded-[12px] border border-[#2A2E3D] bg-[#0A0B0E] p-2.5">
              <p className="text-[8px] font-black uppercase tracking-wider text-[#C0C2B8]">
                Audience Promise
              </p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-zinc-200">
                {story.audience_promise}
              </p>
            </div>
            <div className="rounded-[12px] border border-[#2A2E3D] bg-[#0A0B0E] p-2.5">
              <p className="text-[8px] font-black uppercase tracking-wider text-[#C0C2B8]">
                {isDoc ? "Core Uncertainty & Stakes" : "Central Conflict & Resistance"}
              </p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-zinc-200">
                {story.central_conflict_or_uncertainty}
              </p>
            </div>
            <div className="rounded-[12px] border border-[#2A2E3D] bg-[#0A0B0E] p-2.5">
              <p className="text-[8px] font-black uppercase tracking-wider text-[#C0C2B8]">
                Theme (Question Explored)
              </p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-zinc-200">{story.theme}</p>
            </div>
            <div className="rounded-[12px] border border-[#2A2E3D] bg-[#0A0B0E] p-2.5">
              <p className="text-[8px] font-black uppercase tracking-wider text-[#D5FF40]">
                Ending / Payoff
              </p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-zinc-200">
                {story.ending_or_conclusion}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 2. Series Continuity Tracker (for Series or when continuity is populated) */}
      {(isSeries || (continuity && (continuity.unresolved_threads?.length || 0) > 0)) && continuity && (
        <div className="rounded-[18px] border border-[#D5FF40]/30 bg-[#14161D] p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[9.5px] font-black uppercase tracking-wider text-[#D5FF40]">
              <Tv size={12} />
              <span>Series Continuity &amp; Season Progression</span>
            </p>
            {isSeries && onAdvanceEpisode && (
              <button
                type="button"
                disabled={chatLoading}
                onClick={() => {
                  const nextEp = episodeNumber + 1;
                  onAdvanceEpisode(nextEp);
                  void onSendToZ(
                    `Draft Episode ${nextEp} continuing directly from Episode ${episodeNumber}'s payoff ("${continuity.episode_payoff}") and unresolved threads (${(continuity.unresolved_threads || []).join("; ")}). Maintain all established canon.`
                  );
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#D5FF40] px-3 py-1 text-[8.5px] font-black text-[#0A0B0E] transition hover:bg-[#c3ef35] disabled:opacity-40 cursor-pointer"
              >
                <Plus size={10} /> Write Episode {episodeNumber + 1} with Canon
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="rounded-[12px] border border-[#2A2E3D] bg-[#0A0B0E] p-2.5">
              <p className="text-[7.5px] font-black uppercase tracking-wider text-[#D5FF40]">
                Established Canon
              </p>
              <ul className="mt-1 space-y-1 text-[9.5px] text-zinc-300">
                {(continuity.established_facts || []).map((f, i) => (
                  <li key={i}>• {f}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-[12px] border border-[#2A2E3D] bg-[#0A0B0E] p-2.5">
              <p className="text-[7.5px] font-black uppercase tracking-wider text-[#D5FF40]">
                Changes This Episode
              </p>
              <ul className="mt-1 space-y-1 text-[9.5px] text-zinc-300">
                {(continuity.changes || []).map((c, i) => (
                  <li key={i}>• {c}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-[12px] border border-[#2A2E3D] bg-[#0A0B0E] p-2.5">
              <p className="text-[7.5px] font-black uppercase tracking-wider text-amber-300">
                Unresolved Threads (Next Ep)
              </p>
              <ul className="mt-1 space-y-1 text-[9.5px] text-zinc-300">
                {(continuity.unresolved_threads || []).length > 0 ? (
                  continuity.unresolved_threads.map((u, i) => <li key={i}>• {u}</li>)
                ) : (
                  <li className="text-zinc-500">Resolved in standalone installment</li>
                )}
              </ul>
            </div>
          </div>
          {continuity.season_progression && (
            <p className="text-[9.5px] text-[#C0C2B8]">
              <span className="font-bold text-[#D5FF40]">Season Arc: </span>
              {continuity.season_progression}
            </p>
          )}
        </div>
      )}

      {/* 3. Characters / Contributors */}
      {characters.length > 0 && (
        <div className="rounded-[18px] border border-[#2A2E3D] bg-[#14161D] p-3.5 space-y-2">
          <p className="flex items-center gap-1.5 text-[9.5px] font-black uppercase tracking-wider text-[#D5FF40]">
            <Users size={12} />
            <span>{isDoc ? "Contributors & Perspectives" : "Characters & Agency"}</span>
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {characters.map((ch) => (
              <div
                key={ch.id}
                className="rounded-[12px] border border-[#2A2E3D] bg-[#0A0B0E] p-2.5 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-white">{ch.name}</span>
                  <span className="rounded-full border border-[#2A2E3D] bg-[#14161D] px-2 py-0.5 text-[7.5px] font-bold text-[#D5FF40]">
                    {ch.role}
                  </span>
                </div>
                {ch.goal && (
                  <p className="text-[9.5px] text-zinc-300">
                    <span className="font-semibold text-zinc-400">Objective: </span>
                    {ch.goal}
                  </p>
                )}
                {ch.contradiction && (
                  <p className="text-[9.5px] text-zinc-300">
                    <span className="font-semibold text-zinc-400">Tension: </span>
                    {ch.contradiction}
                  </p>
                )}
                {ch.arc && (
                  <p className="text-[9px] italic text-[#C0C2B8]">Arc: {ch.arc}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Scenes (Screenplay / Documentary Sequence) */}
      {scenes.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <p className="flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-wider text-[#D5FF40]">
              <Layers size={12} />
              <span>Screenplay &amp; Scene Plan ({scenes.length} scenes)</span>
            </p>
            <span className="text-[9.5px] text-zinc-400">
              Estimated total: {activeDraft.timing?.estimated_total_seconds || activeDraft.targetDurationSec}s
            </span>
          </div>

          {scenes.map((sc, idx) => (
            <article
              key={sc.id || idx}
              className="relative overflow-hidden rounded-[18px] border border-[#2A2E3D] bg-[#14161D] p-4 space-y-2.5 shadow-xs"
            >
              <div className="absolute bottom-0 left-0 top-0 w-[3px] bg-[#D5FF40]" />
              <div className="flex flex-wrap items-center justify-between gap-2 pl-2">
                <div className="flex items-center gap-2">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-[#D5FF40]/15 text-[10px] font-black text-[#D5FF40]">
                    {idx + 1}
                  </span>
                  <h3 className="font-mono text-[11.5px] font-bold uppercase tracking-wide text-[#D5FF40]">
                    {sc.heading}
                  </h3>
                </div>
                <span className="rounded-full border border-[#2A2E3D] bg-[#0A0B0E] px-2 py-0.5 font-mono text-[9.5px] text-zinc-300">
                  ~{sc.estimated_duration_seconds}s
                </span>
              </div>

              {sc.purpose && (
                <p className="pl-2 text-[10px] text-[#C0C2B8]">
                  <span className="font-bold uppercase tracking-wider text-zinc-400">Purpose: </span>
                  {sc.purpose}
                </p>
              )}

              {sc.action && (
                <div className="ml-2 rounded-[10px] border border-[#2A2E3D]/70 bg-[#0A0B0E] px-3 py-2 text-[11.5px] italic leading-relaxed text-zinc-200">
                  {sc.action}
                </div>
              )}

              {/* Spoken / Visual / Sound Lines */}
              {Array.isArray(sc.lines) && sc.lines.length > 0 && (
                <div className="ml-2 space-y-2 pt-1">
                  {sc.lines.map((line, lIdx) => (
                    <div
                      key={lIdx}
                      className={`rounded-[12px] px-3.5 py-2.5 ${
                        line.kind === "dialogue"
                          ? "border border-[#2A2E3D] bg-[#0A0B0E]"
                          : line.kind === "narration"
                          ? "border border-[#D5FF40]/25 bg-[#0A0B0E]"
                          : "border border-dashed border-[#2A2E3D] bg-[#0A0B0E]/60"
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="text-[9px] font-black uppercase tracking-[0.14em] text-[#D5FF40]">
                          {line.speaker
                            ? `${line.speaker}${line.kind === "narration" ? " (V.O.)" : ""}`
                            : line.kind.replace(/_/g, " ").toUpperCase()}
                        </span>
                        <span className="text-[8px] uppercase tracking-wider text-zinc-500">
                          {line.kind.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="text-[14px] leading-[1.65] text-white">{line.text}</p>
                    </div>
                  ))}
                </div>
              )}

              {sc.turn && (
                <p className="pl-2 text-[10px] text-emerald-300/90">
                  <span className="font-bold uppercase tracking-wider">Scene Turn: </span>
                  {sc.turn}
                </p>
              )}
            </article>
          ))}
        </div>
      )}

      {/* 5. Documentary Claim Ledger & Sources */}
      {(isDoc || claims.length > 0) && (
        <div className="rounded-[18px] border border-[#2A2E3D] bg-[#14161D] p-3.5 space-y-2">
          <p className="flex items-center gap-1.5 text-[9.5px] font-black uppercase tracking-wider text-[#D5FF40]">
            <FileSearch size={12} />
            <span>Factual Grounding &amp; Claim Ledger</span>
          </p>
          {claims.length > 0 ? (
            <div className="space-y-1.5">
              {claims.map((cl) => (
                <div
                  key={cl.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-[10px] border border-[#2A2E3D] bg-[#0A0B0E] p-2.5 text-[10px]"
                >
                  <p className="flex-1 text-zinc-200">{cl.text}</p>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[8px] font-bold uppercase ${
                      cl.status === "verified"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : cl.status === "attributed"
                        ? "bg-blue-500/20 text-blue-300"
                        : "bg-amber-500/20 text-amber-300"
                    }`}
                  >
                    {cl.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[9.5px] text-zinc-400">
              No external factual claims logged yet. Any unverified statements use explicit [SOURCE REQUIRED] placeholders.
            </p>
          )}
          {sources.length > 0 && (
            <p className="text-[8.5px] text-zinc-400">
              Sources tracked: {sources.map((s) => `${s.title} (${s.inspected ? "inspected" : "uninspected"})`).join(" · ")}
            </p>
          )}
        </div>
      )}

      {/* 6. Substantive Revision Pass & Next Actions */}
      {(review || (activeDraft.next_actions && activeDraft.next_actions.length > 0)) && (
        <div className="rounded-[18px] border border-[#2A2E3D] bg-[#14161D] p-3.5 space-y-2">
          <p className="flex items-center gap-1.5 text-[9.5px] font-black uppercase tracking-wider text-[#D5FF40]">
            <CheckCircle2 size={12} />
            <span>Substantive Revision Pass &amp; Next Actions</span>
          </p>
          {review?.checks_performed && review.checks_performed.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {review.checks_performed.map((chk, i) => (
                <span
                  key={i}
                  className="rounded-full border border-[#2A2E3D] bg-[#0A0B0E] px-2.5 py-0.5 text-[8px] text-zinc-300"
                >
                  ✓ {chk}
                </span>
              ))}
            </div>
          )}
          {activeDraft.next_actions && activeDraft.next_actions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[8px] font-bold uppercase tracking-wider text-[#C0C2B8]">
                Targeted Pass:
              </span>
              {activeDraft.next_actions.map((act, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={chatLoading}
                  onClick={() => void onSendToZ(act)}
                  className="rounded-full border border-[#D5FF40]/40 bg-[#D5FF40]/10 px-2.5 py-0.5 text-[8.5px] font-bold text-[#D5FF40] transition hover:bg-[#D5FF40] hover:text-[#0A0B0E] disabled:opacity-40 cursor-pointer"
                >
                  {act}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Structure Accordion */}
      {structure.length > 0 && (
        <details className="rounded-[16px] border border-[#2A2E3D] bg-[#14161D] px-3.5 py-2.5">
          <summary className="cursor-pointer text-[9px] font-black uppercase tracking-wider text-[#C0C2B8] hover:text-[#D5FF40]">
            Structural Outline ({structure.length} parts)
          </summary>
          <div className="mt-2 space-y-1.5">
            {structure.map((st) => (
              <div key={st.id} className="rounded-[10px] border border-[#2A2E3D] bg-[#0A0B0E] p-2 text-[9.5px]">
                <p className="font-bold text-[#D5FF40]">{st.label}</p>
                <p className="text-zinc-300">{st.purpose}</p>
                {st.payoff && <p className="mt-0.5 text-zinc-400">Payoff: {st.payoff}</p>}
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

