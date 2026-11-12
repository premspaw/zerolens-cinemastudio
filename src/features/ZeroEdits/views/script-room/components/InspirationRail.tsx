"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, BookmarkPlus, Check, Plus, Sparkles, Tag, Trash2 } from "lucide-react";
import {
  CARD_COLOR_THEMES,
  draftText,
  durationLabel,
  type SavedScriptItem,
  type ScriptDraft,
  type ScriptLength,
  type SeriesProject,
} from "../types";

interface SavedReel {
  id: string;
  creatorStyle?: string;
  detectedFormat?: string;
  hookPattern?: string;
  pacingBpm?: string;
  inputUrlOrNote?: string;
}

interface InspirationRailProps {
  isOpen: boolean;
  onToggle: (open: boolean) => void;
  savedReels: SavedReel[];
  activeMemory: any;
  activeDraft?: ScriptDraft | null;
  chatLoading: boolean;
  onReuseReelFormat: (reel: SavedReel) => void;
  onOpenInstagramPlan: () => void;
  // Saved Scripts & Episode Recall props
  savedScripts?: SavedScriptItem[];
  taggedScriptIds?: string[];
  episodeNumber?: number;
  totalPlannedEpisodes?: number;
  seriesList?: SeriesProject[];
  activeSeries?: SeriesProject | null;
  onSetTotalPlannedEpisodes?: (count: number) => void;
  onSaveActiveScript?: () => void;
  onToggleTagScript?: (id: string, label?: string) => void;
  onLoadSavedScript?: (item: SavedScriptItem) => void;
  onDeleteSavedScript?: (id: string) => void;
  onPlanNextEpisode?: (targetEpNumber?: number) => void;
}

export function InspirationRail({
  isOpen,
  onToggle,
  savedReels,
  activeMemory,
  activeDraft,
  chatLoading,
  onReuseReelFormat,
  savedScripts = [],
  taggedScriptIds = [],
  episodeNumber = 1,
  totalPlannedEpisodes = 6,
  seriesList = [],
  activeSeries = null,
  onSetTotalPlannedEpisodes,
  onSaveActiveScript,
  onToggleTagScript,
  onLoadSavedScript,
  onDeleteSavedScript,
  onPlanNextEpisode,
}: InspirationRailProps) {
  const [rightTab, setRightTab] = useState<"saved" | "reels">("saved");

  // Merge savedScripts + series episodes so every completed episode is visible and taggable
  const allVaultItems = useMemo(() => {
    const byId = new Map<string, SavedScriptItem>();
    savedScripts.forEach((item) => {
      if (item?.id) byId.set(item.id, item);
    });
    seriesList.forEach((ser) => {
      (ser.episodes || []).forEach((ep) => {
        const epId = `ep-${ser.id}-${ep.episodeNumber}`;
        if (!byId.has(epId) && ep.draft) {
          byId.set(epId, {
            id: epId,
            title: ep.title || `Episode ${ep.episodeNumber}`,
            episodeNumber: ep.episodeNumber,
            seriesId: ser.id,
            seriesTitle: ser.title,
            format: ser.format,
            delivery: "series",
            targetDurationSec: ep.draft.targetDurationSec || 45,
            summary: ep.summary || ep.payoff || "",
            scriptText: draftText(ep.draft),
            draft: ep.draft,
            continuity: ep.draft.continuity || ser.continuity,
            createdAt: ep.updatedAt,
            updatedAt: ep.updatedAt,
          });
        }
      });
    });
    return Array.from(byId.values());
  }, [savedScripts, seriesList]);

  const completedByEpisode = useMemo(() => {
    const map = new Map<number, SavedScriptItem>();
    allVaultItems.forEach((item) => {
      if (item.episodeNumber && !map.has(item.episodeNumber)) {
        map.set(item.episodeNumber, item);
      }
    });
    return map;
  }, [allVaultItems]);

  if (!isOpen) {
    return (
      <aside
        aria-label="Saved scripts & recall vault collapsed"
        className="oks-zone-vault hidden min-h-0 flex-col items-center overflow-hidden rounded-lg border border-[#232734] bg-[#12141C] p-2.5 md:flex"
      >
        <button
          onClick={() => onToggle(true)}
          aria-label="Show saved scripts & episode recall"
          className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#2E3446] bg-[#1A1D28] font-mono text-xs font-bold text-[#00FF87] transition hover:border-[#D5FF40] cursor-pointer"
        >
          S
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Saved scripts and episode recall"
      className="oks-zone-vault hidden min-h-0 flex-col overflow-hidden rounded-lg border border-[#232734] bg-[#12141C] p-3 md:flex"
    >
      {/* 2-Tab Header: "Saved & Episodes" & "Saved Reels" + Hide */}
      <div className="mb-2.5 flex shrink-0 items-center justify-between gap-1.5">
        <div
          className="grid flex-1 grid-cols-2 gap-1 rounded-full border border-[#282D3D] bg-[#0A0B0E] p-1"
          role="tablist"
          aria-label="Saved vault tabs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={rightTab === "saved"}
            onClick={() => setRightTab("saved")}
            className={`inline-flex items-center justify-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold transition cursor-pointer ${
              rightTab === "saved"
                ? "bg-[#D5FF40] text-[#0A0B0E] shadow-xs"
                : "text-[#949EBA] hover:text-[#FFFFFF]"
            }`}
          >
            <span>Episodes</span>
            <span
              className={`rounded-full px-1.5 py-0.2 font-mono text-[8.5px] font-bold ${
                rightTab === "saved"
                  ? "bg-[#0A0B0E]/15 text-[#0A0B0E]"
                  : "bg-[#1A1D28] text-[#D5FF40]"
              }`}
            >
              {allVaultItems.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={rightTab === "reels"}
            onClick={() => setRightTab("reels")}
            className={`inline-flex items-center justify-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold transition cursor-pointer ${
              rightTab === "reels"
                ? "bg-[#00FF87] text-[#00210c] shadow-xs"
                : "text-[#949EBA] hover:text-[#FFFFFF]"
            }`}
          >
            <span>Saved Reels</span>
            <span
              className={`rounded-full px-1.5 py-0.2 font-mono text-[8.5px] font-bold ${
                rightTab === "reels"
                  ? "bg-[#00210c]/15 text-[#00210c]"
                  : "bg-[#1A1D28] text-[#00FF87]"
              }`}
            >
              {savedReels.length}
            </span>
          </button>
        </div>

        <button
          onClick={() => onToggle(false)}
          className="shrink-0 rounded-full border border-[#282D3D] bg-[#1A1D28] px-2 py-1 font-mono text-[8.5px] text-[#949EBA] hover:border-[#D5FF40] hover:text-[#FFFFFF] transition cursor-pointer"
        >
          Hide
        </button>
      </div>

      {rightTab === "saved" ? (
        <>
          {/* Series & Multi-Episode Planner Card (Plan 5–10 Episodes + Recall Previous) */}
          <div className="relative mb-2.5 shrink-0 overflow-hidden !rounded-[14px] border border-[#2E3446] bg-[#1A1D28] p-2.5">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#D5FF40] via-[#00FF87] to-[#ffdada]" />

            <div className="flex items-center justify-between gap-1.5">
              <div>
                <p className="font-['Space_Grotesk',sans-serif] text-[11.5px] font-bold text-[#FFFFFF]">
                  Episode Planner &amp; Recall
                </p>
                <p className="text-[9px] text-[#c5c9ae]">
                  Tag any finished episode so Z recalls it next
                </p>
              </div>

              <select
                aria-label="Planned episode count"
                value={totalPlannedEpisodes}
                onChange={(e) => onSetTotalPlannedEpisodes?.(Number(e.target.value))}
                className="rounded-full border border-[#282D3D] bg-[#0A0B0E] px-2 py-0.5 font-mono text-[8.5px] font-bold text-[#D5FF40] outline-none cursor-pointer"
              >
                {[3, 5, 6, 8, 10, 12].map((count) => (
                  <option key={count} value={count} className="bg-[#12141C] text-white">
                    {count} Eps
                  </option>
                ))}
              </select>
            </div>

            {/* Interactive Episode Slots (Ep 1 .. Ep N) */}
            <div className="mt-2 grid grid-cols-5 gap-1">
              {Array.from({ length: totalPlannedEpisodes }, (_, i) => i + 1).map((epNum) => {
                const completedItem = completedByEpisode.get(epNum);
                const isCurrent = episodeNumber === epNum;
                const isRecalled = completedItem && taggedScriptIds.includes(completedItem.id);
                return (
                  <button
                    key={epNum}
                    type="button"
                    onClick={() => {
                      if (completedItem && !isCurrent) {
                        onLoadSavedScript?.(completedItem);
                      } else {
                        onPlanNextEpisode?.(epNum);
                      }
                    }}
                    title={
                      completedItem
                        ? `Ep ${epNum}: ${completedItem.title} (Click to load)`
                        : `Plan Episode ${epNum} (recalls previous episodes)`
                    }
                    className={`relative flex items-center justify-center gap-0.5 rounded-md border py-1 font-mono text-[8.5px] font-bold transition cursor-pointer ${
                      isCurrent
                        ? "border-[#D5FF40] bg-[#D5FF40] text-[#0A0B0E] font-black shadow-xs"
                        : completedItem
                        ? "border-[#00FF87]/60 bg-[#00FF87]/15 text-[#00FF87] hover:bg-[#00FF87]/25"
                        : "border-[#282D3D] bg-[#0A0B0E] text-[#949EBA] hover:border-[#D5FF40]/60 hover:text-white"
                    }`}
                  >
                    <span>E{epNum}</span>
                    {isRecalled && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#00FF87]"
                        title="Tagged for Z recall"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quick Actions: Save Current Script + Plan Next Episode */}
            <div className="mt-2 flex items-center gap-1.5">
              {activeDraft && (
                <button
                  type="button"
                  onClick={() => onSaveActiveScript?.()}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-[#D5FF40]/50 bg-[#12141C] px-2.5 py-1 font-mono text-[8.5px] font-bold text-[#D5FF40] transition hover:bg-[#D5FF40] hover:text-[#0A0B0E] cursor-pointer"
                >
                  <BookmarkPlus size={10} />
                  <span>Save Ep {episodeNumber}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onPlanNextEpisode?.(episodeNumber + 1)}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#00FF87] px-2.5 py-1 font-mono text-[8.5px] font-bold text-[#00210c] transition hover:brightness-110 cursor-pointer"
              >
                <Plus size={10} />
                <span>Next: Ep {episodeNumber + 1}</span>
              </button>
            </div>
          </div>

          {/* Active Recall Summary Pill */}
          {taggedScriptIds.length > 0 && (
            <div className="mb-2 flex shrink-0 items-center justify-between gap-1.5 rounded-lg border border-[#00FF87]/40 bg-[#00FF87]/10 px-2.5 py-1.5">
              <span className="flex items-center gap-1 font-mono text-[8.5px] font-bold text-[#00FF87]">
                <Tag size={10} />
                <span>{taggedScriptIds.length} Ep/Script Recalled in Z</span>
              </span>
              <span className="font-mono text-[8px] text-[#c5c9ae]">Active Memory</span>
            </div>
          )}

          {/* Saved Scripts & Completed Episodes Cards */}
          <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-0.5 py-0.5">
            {allVaultItems.map((item, idx) => {
              const theme = CARD_COLOR_THEMES[idx % CARD_COLOR_THEMES.length]!;
              const isTagged = taggedScriptIds.includes(item.id);
              const durSec = (item.targetDurationSec || 45) as ScriptLength;

              return (
                <article
                  key={item.id}
                  style={{
                    background: isTagged
                      ? "linear-gradient(155deg, #1E2926 0%, #12171B 100%)"
                      : "linear-gradient(155deg, #1B1F2E 0%, #12151F 100%)",
                    borderColor: isTagged ? "#00FF87" : theme.border,
                    boxShadow: isTagged
                      ? "inset 0 1px 0 rgba(255,255,255,0.2), 0 8px 18px -6px rgba(0,0,0,0.65), 0 0 12px rgba(0, 255, 135, 0.14)"
                      : "inset 0 1px 0 rgba(255,255,255,0.12), 0 6px 14px -6px rgba(0,0,0,0.6)",
                  }}
                  className="relative flex shrink-0 flex-col justify-between overflow-hidden !rounded-[14px] border p-3 transition"
                >
                  {/* Top Bevel Color Bar */}
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
                    style={{
                      background: isTagged
                        ? "linear-gradient(90deg, #00FF87, #D5FF40)"
                        : `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})`,
                    }}
                  />

                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="rounded-full px-2 py-0.5 font-mono text-[8px] font-bold uppercase tracking-wider"
                        style={{
                          backgroundColor: isTagged ? "#00FF87" : theme.badgeBg,
                          color: isTagged ? "#00210c" : theme.badgeText,
                        }}
                      >
                        {item.episodeNumber ? `EP ${String(item.episodeNumber).padStart(2, "0")}` : "SAVED"}
                      </span>
                      <span className="rounded-full border border-[#282D3D] bg-[#0A0B0E] px-1.5 py-0.5 font-mono text-[8px] text-[#949EBA]">
                        {durationLabel(durSec)}
                      </span>
                    </div>

                    {onDeleteSavedScript && (
                      <button
                        type="button"
                        onClick={() => onDeleteSavedScript(item.id)}
                        title="Remove from vault"
                        className="rounded-full p-1 text-[#949EBA] hover:bg-[#0A0B0E] hover:text-[#ffdada] transition cursor-pointer"
                      >
                        <Trash2 size={10} />
                      </button>
                    )}
                  </div>

                  <div className="mt-2">
                    <h3 className="line-clamp-1 font-['Space_Grotesk',sans-serif] text-[12px] font-bold leading-snug text-[#FFFFFF]">
                      {item.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-[9.5px] leading-relaxed text-[#c5c9ae]">
                      {item.summary || item.scriptText}
                    </p>
                  </div>

                  {/* Card Actions: @Tag/Recall + Load into Editor */}
                  <div className="mt-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onToggleTagScript?.(
                          item.id,
                          item.episodeNumber ? `Ep ${item.episodeNumber}` : item.title
                        )
                      }
                      className={`inline-flex flex-1 items-center justify-center gap-1 rounded-full border px-2 py-1 font-mono text-[8.5px] font-bold uppercase transition cursor-pointer ${
                        isTagged
                          ? "border-[#00FF87] bg-[#00FF87] text-[#00210c] font-black"
                          : "border-[#282D3D] bg-[#0A0B0E] text-[#FFFFFF] hover:border-[#00FF87] hover:text-[#00FF87]"
                      }`}
                    >
                      {isTagged ? <Check size={9} /> : <Tag size={9} />}
                      <span>{isTagged ? "Recalled" : "@ Recall"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onLoadSavedScript?.(item)}
                      className="inline-flex items-center justify-center gap-1 rounded-full border border-[#282D3D] bg-[#12141C] px-2.5 py-1 font-mono text-[8.5px] font-bold uppercase text-[#c5c9ae] hover:border-[#D5FF40] hover:text-[#D5FF40] transition cursor-pointer"
                    >
                      <span>Open</span>
                      <ArrowRight size={9} />
                    </button>
                  </div>
                </article>
              );
            })}

            {!allVaultItems.length && (
              <div className="rounded-[14px] border border-dashed border-[#282D3D] bg-[#0A0B0E] p-3.5 text-center text-[10px] leading-relaxed text-[#949EBA]">
                Write or lock a script to save it here. Tag <span className="text-[#00FF87] font-bold">@ Recall</span> on Episode 1 when writing Episode 2 so Z remembers everything.
              </div>
            )}
          </div>
        </>
      ) : (
        /* Saved Reel Format References Tab */
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-0.5">
          {savedReels.map((reel, index) => {
            const theme = CARD_COLOR_THEMES[index % CARD_COLOR_THEMES.length]!;
            return (
              <article
                key={reel.id}
                style={{
                  background: "linear-gradient(155deg, #1B1F2E 0%, #12151F 100%)",
                  borderColor: theme.border,
                }}
                className="relative flex shrink-0 flex-col justify-between overflow-hidden !rounded-[14px] border p-3 transition"
              >
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
                  style={{
                    background: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})`,
                  }}
                />
                <div>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span
                      className="rounded-full px-2 py-0.5 font-mono text-[8px] font-bold uppercase tracking-wide"
                      style={{
                        backgroundColor: theme.badgeBg,
                        color: theme.badgeText,
                      }}
                    >
                      {reel.detectedFormat || "SAVED FORMAT"}
                    </span>
                    <span className="font-mono text-[8.5px] font-bold text-[#949EBA]">
                      REF #{String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className="mt-1.5 line-clamp-1 font-['Space_Grotesk',sans-serif] text-[12px] font-bold text-[#FFFFFF]">
                    {reel.creatorStyle || "Creator format"}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-[9.5px] leading-relaxed text-[#c5c9ae]">
                    Hook: {reel.hookPattern}
                  </p>
                </div>
                <button
                  onClick={() => onReuseReelFormat(reel)}
                  disabled={!activeMemory || chatLoading}
                  className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#2E3446] bg-[#0A0B0E] px-2.5 py-1.5 font-mono text-[8.5px] font-bold uppercase text-[#FFFFFF] transition hover:border-[#D5FF40] hover:bg-[#D5FF40] hover:text-[#0A0B0E] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  ADAPT FORMAT <ArrowRight size={10} />
                </button>
              </article>
            );
          })}
          {!savedReels.length && (
            <div className="rounded-[14px] border border-dashed border-[#282D3D] bg-[#0A0B0E] p-3.5 text-center text-[10px] leading-relaxed text-[#949EBA]">
              No saved Reel references yet.
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
