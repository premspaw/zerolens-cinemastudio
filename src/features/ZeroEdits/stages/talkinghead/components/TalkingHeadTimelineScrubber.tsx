"use client";

import React from "react";
import {
  Film,
  Sparkles,
  ChevronRight,
  Clock,
  RotateCcw,
  Scissors,
  Zap,
  Loader2,
} from "lucide-react";
import { type TalkingHeadStudio } from "../hooks/useTalkingHeadStudio";
import { type SceneSegment } from "../talkingHeadConstants";

export function TalkingHeadTimelineScrubber({ studio }: { studio: TalkingHeadStudio }) {
  const {
    activeSceneIndex = 0,
    activeScenes = [],
    drawSingleFrame,
    isCutoutTemplate = false,
    handleSeekScene,
    setUserScenes,
    onRecreateScene,
    recreatingSceneIdx = null,
    setRecreatingSceneIdx,
  } = studio;

  return (
      <div className="w-full bg-[#12141C] border border-white/15 rounded-2xl p-2.5 flex flex-col gap-1.5 shadow-md text-white">
        <div className="flex items-center justify-between px-1 gap-2">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span className="mono text-[10px] font-extrabold uppercase text-amber-300 tracking-wider">
              Scene Timeline
            </span>
            <span className="mono text-[9px] text-white/50">
              ({activeSceneIndex + 1}/{activeScenes.length})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto py-1 px-0.5 scrollbar-thin">
          {activeScenes.map((sc, idx) => {
            const isActive = idx === activeSceneIndex;
            const durSec = Math.max(0.5, sc.end - sc.start).toFixed(1);
            const shotBadge = isCutoutTemplate
              ? sc.shotType === "sam_cutout" || sc.shotType === "depth_cutout"
                ? "CUTOUT"
                : sc.shotType === "fullscreen_animation"
                ? "STORY ANIM"
                : "SPEAKER"
              : sc.shotType === "fullscreen_animation" || sc.shotType === "SPLIT"
              ? "STORY ANIM"
              : "SPEAKER";
            const shotColor =
              shotBadge === "CUTOUT"
                ? "bg-[#D5FF40]/30 text-[#FFE600] border-[#D5FF40]/60"
                : shotBadge === "STORY ANIM"
                ? "bg-emerald-500/25 text-emerald-300 border-emerald-400/50"
                : "bg-[#14161D]/10 text-white/75 border-white/20";

            return (
              <div
                key={sc.id || idx}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl shrink-0 transition cursor-pointer border ${
                  isActive
                    ? "bg-[#14161D]/20 text-white border-white/40 shadow-md ring-1 ring-white/30"
                    : "bg-[#14161D]/5 text-white/75 hover:bg-[#14161D]/10 hover:text-white border-transparent"
                }`}
                onClick={() => handleSeekScene(idx)}
              >
                <div className="flex flex-col text-left gap-0.5">
                  <div className="flex items-center gap-1">
                    <span className="mono text-[9px] font-black text-amber-400">
                      S{idx + 1}
                    </span>
                    <span className="mono text-[8px] text-white/60">
                      {durSec}s
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const order: SceneSegment["shotType"][] = isCutoutTemplate
                          ? ["sam_cutout", "fullscreen_animation", "fullscreen_speaker"]
                          : ["fullscreen_animation", "fullscreen_speaker"];
                        const curIdx = order.indexOf(sc.shotType);
                        const nextShot = order[(curIdx + 1) % order.length];
                        setUserScenes((prev) => (prev.length > 0 ? prev : activeScenes).map((item, sIdx) =>
                          sIdx === idx
                            ? {
                                ...item,
                                shotType: nextShot,
                                manualShotOverride: true,
                                animationLeadInSec: nextShot === "sam_cutout" ? 0.8 : undefined,
                              }
                            : item
                        ));
                        if (activeSceneIndex !== idx) {
                          handleSeekScene(idx);
                        } else if (typeof drawSingleFrame === "function") {
                          requestAnimationFrame(() => drawSingleFrame());
                        }
                      }}
                      className={`px-1.5 py-0.2 rounded mono text-[7.5px] font-extrabold border transition cursor-pointer ${shotColor}`}
                      title="Switch this scene between face and animation"
                    >
                      {shotBadge}
                    </button>
                    {onRecreateScene && (
                      <button
                        type="button"
                        disabled={recreatingSceneIdx !== null}
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (activeSceneIndex !== idx) {
                            handleSeekScene(idx);
                          }
                          try {
                            setRecreatingSceneIdx(idx);
                            const wantsFull = sc.shotType === "fullscreen_animation" || sc.shotType === "sam_cutout";
                            await onRecreateScene(
                              idx,
                              wantsFull
                                ? `Create a brand new full-screen animation for Scene ${idx + 1}: ${sc.headlineText || sc.spokenReference || ""}`
                                : `Create a fresh speaker-safe overlay animation for Scene ${idx + 1}: ${sc.headlineText || sc.spokenReference || ""}`,
                              wantsFull ? "fullscreen" : "auto"
                            );
                          } catch (err) {
                            console.warn("Failed to recreate scene:", err);
                          } finally {
                            setRecreatingSceneIdx(null);
                          }
                        }}
                        className="px-1.5 py-0.5 rounded mono text-[7.5px] font-extrabold bg-amber-500/15 hover:bg-amber-400 hover:text-black text-amber-300 border border-amber-400/40 transition flex items-center gap-0.5 cursor-pointer ml-auto"
                        title="Recreate a brand new animation for this scene"
                      >
                        {recreatingSceneIdx === idx ? (
                          <Loader2 size={7.5} className="animate-spin" />
                        ) : (
                          <Sparkles size={7.5} />
                        )}
                        <span>{recreatingSceneIdx === idx ? "..." : "Recreate"}</span>
                      </button>
                    )}
                  </div>
                  <span className="text-[9px] font-bold truncate max-w-[105px]">
                    {sc.headlineText || `Scene ${idx + 1}`}
                  </span>
                </div>

              </div>
            );
          })}
        </div>
      </div>
  );
}
