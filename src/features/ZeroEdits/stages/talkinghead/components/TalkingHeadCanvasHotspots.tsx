import React from "react";
import { GripVertical, RefreshCw, Edit3, Trash2 } from "lucide-react";

interface TalkingHeadCanvasHotspotsProps {
  hideCaptions: boolean;
  showCCStudio: boolean;
  isEditMode: boolean;
  isDraggingCaptions: boolean;
  setIsDraggingCaptions: (val: boolean) => void;
  hasDraggedRef: React.MutableRefObject<boolean>;
  captionYPercent: number;
  captionPosition: string;
  isCutoutTemplate: boolean;
  layoutMode: string;
  handleCutoutPointerDown: (e: React.PointerEvent) => void;
  isDraggingCutout: boolean;
  hotspotLeftPct: number;
  hotspotTopPct: number;
  hotspotWidthPct: number;
  hotspotHeightPct: number;
  isCustomCutoutPos: boolean;
  cutoutSide: string;
  cutoutScale: number;
  activeSceneIndex: number;
  activeScenes: any[];
  hiddenCalloutIds: Set<string>;
  handleRestoreAll: () => void;
  activeFaceCallout: any;
  setEditingCallout: (val: any) => void;
  handleDeleteElement: (id: string, e: any) => void;
}

export default function TalkingHeadCanvasHotspots({
  hideCaptions,
  showCCStudio,
  isEditMode,
  isDraggingCaptions,
  setIsDraggingCaptions,
  hasDraggedRef,
  captionYPercent,
  captionPosition,
  isCutoutTemplate,
  layoutMode,
  handleCutoutPointerDown,
  isDraggingCutout,
  hotspotLeftPct,
  hotspotTopPct,
  hotspotWidthPct,
  hotspotHeightPct,
  isCustomCutoutPos,
  cutoutSide,
  cutoutScale,
  activeSceneIndex,
  activeScenes,
  hiddenCalloutIds,
  handleRestoreAll,
  activeFaceCallout,
  setEditingCallout,
  handleDeleteElement,
}: TalkingHeadCanvasHotspotsProps) {
  return (
    <>
      {/* On-Video Subtitle Drag Hotspot (Shown when CC Studio or Edit Mode is open) */}
      {!hideCaptions && (showCCStudio || isEditMode || isDraggingCaptions) && (
        <div
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            hasDraggedRef.current = false;
            setIsDraggingCaptions(true);
          }}
          className="pointer-events-auto touch-none absolute left-6 right-6 z-25 flex items-center justify-center select-none opacity-85 hover:opacity-100 transition-opacity font-['Poppins',sans-serif]"
          style={{
            top: `${captionYPercent}%`,
            transform: "translateY(-50%)",
          }}
        >
          <div
            className={`cursor-grab active:cursor-grabbing px-2.5 py-1 rounded-full border shadow-xl flex items-center gap-1.5 transition-all ${
              isDraggingCaptions
                ? "bg-[#D5FF40] text-[#0A0B0E] border-[#2A2E3D] ring-2 ring-[#D5FF40]/50 scale-105"
                : "bg-[#0C0C0E]/90 hover:bg-[#0C0C0E] text-[#D5FF40] border-[#2A2E3D] hover:border-[#D5FF40]"
            }`}
            title="Click and drag with mouse pointer to move CC titles up or down"
          >
            <GripVertical
              size={12}
              className={isDraggingCaptions ? "text-[#0A0B0E]" : "text-[#D5FF40]"}
            />
            <span className="text-[9px] font-mono font-bold uppercase tracking-wider">
              {isDraggingCaptions
                ? `CC: ${captionYPercent.toFixed(0)}%`
                : `↕ Drag CC (${captionPosition})`}
            </span>
          </div>
        </div>
      )}

      {/* On-Video Interactive Cutout Drag Hotspot (Only active when Cutout template was selected) */}
      {isCutoutTemplate && layoutMode === "cutout_reel" && (
        <div
          onPointerDown={handleCutoutPointerDown}
          className={`pointer-events-auto touch-none absolute z-26 select-none cursor-grab active:cursor-grabbing rounded-3xl transition-colors duration-75 flex flex-col items-center justify-between p-2 border-2 ${
            isDraggingCutout
              ? "border-[#D5FF40] bg-[#D5FF40]/20 shadow-[0_0_30px_rgba(213,255,64,0.6)] ring-2 ring-[#D5FF40]/50"
              : "border-transparent hover:border-[#D5FF40]/60 hover:bg-[#D5FF40]/10 group"
          }`}
          style={{
            left: `${hotspotLeftPct}%`,
            top: `${hotspotTopPct}%`,
            width: `${hotspotWidthPct}%`,
            height: `${hotspotHeightPct}%`,
          }}
          title="Click and hold to drag character anywhere on screen"
        >
          {/* Floating Handle Pill */}
          <div
            className={`px-2 py-0.5 rounded-full bg-[#0C0C0E]/90 text-[#D5FF40] border border-[#2A2E3D] text-[9px] font-mono font-bold flex items-center gap-1 shadow-lg transition-opacity ${
              isDraggingCutout
                ? "opacity-100 scale-105"
                : "opacity-0 group-hover:opacity-100"
            }`}
          >
            <GripVertical size={11} className="text-[#D5FF40]" />
            <span>
              {isDraggingCutout
                ? `Cutout: ${hotspotLeftPct.toFixed(0)}%, ${hotspotTopPct.toFixed(0)}%`
                : "Hold to Move Cutout"}
            </span>
          </div>

          {/* Corner guide indicators on active drag */}
          {isDraggingCutout && (
            <div className="w-full flex justify-between items-end px-1 pb-1">
              <span className="mono text-[8px] font-bold text-[#D5FF40] bg-[#0C0C0E]/90 px-1.5 py-0.5 rounded border border-[#2A2E3D]">
                {!isCustomCutoutPos && cutoutSide === "left"
                  ? "LEFT CORNER"
                  : !isCustomCutoutPos && cutoutSide === "right"
                  ? "RIGHT CORNER"
                  : "CUSTOM"}
              </span>
              <span className="mono text-[8px] text-[#C0C2B8] bg-[#0C0C0E]/90 px-1.5 py-0.5 rounded border border-[#2A2E3D]">
                {(cutoutScale * 1.25).toFixed(1)}x
              </span>
            </div>
          )}
        </div>
      )}

      {/* Magnetic Corner Snap Guides during Cutout Drag */}
      {isDraggingCutout && (
        <div className="absolute inset-0 pointer-events-none z-24">
          {/* Left Corner Target */}
          <div
            className={`absolute rounded-3xl border-2 border-dashed transition-all duration-150 flex items-center justify-center ${
              cutoutSide === "left" && !isCustomCutoutPos
                ? "border-[#D5FF40] bg-[#D5FF40]/20 scale-105 shadow-[0_0_20px_rgba(213,255,64,0.5)]"
                : "border-[#2A2E3D] bg-[#14161D]/20 opacity-50"
            }`}
            style={{
              left: "3.33%",
              bottom: "9.37%",
              width: `${hotspotWidthPct}%`,
              height: `${hotspotHeightPct}%`,
            }}
          >
            <span className="mono text-[8px] font-extrabold uppercase tracking-wider text-[#D5FF40] bg-[#0C0C0E]/90 px-2 py-0.5 rounded border border-[#2A2E3D] shadow">
              Left Corner
            </span>
          </div>

          {/* Right Corner Target */}
          <div
            className={`absolute rounded-3xl border-2 border-dashed transition-all duration-150 flex items-center justify-center ${
              cutoutSide === "right" && !isCustomCutoutPos
                ? "border-[#D5FF40] bg-[#D5FF40]/20 scale-105 shadow-[0_0_20px_rgba(213,255,64,0.5)]"
                : "border-[#2A2E3D] bg-[#14161D]/20 opacity-50"
            }`}
            style={{
              right: "3.33%",
              bottom: "9.37%",
              width: `${hotspotWidthPct}%`,
              height: `${hotspotHeightPct}%`,
            }}
          >
            <span className="mono text-[8px] font-extrabold uppercase tracking-wider text-[#D5FF40] bg-[#0C0C0E]/90 px-2 py-0.5 rounded border border-[#2A2E3D] shadow">
              Right Corner
            </span>
          </div>
        </div>
      )}

      {/* Interactive Mouse Edit Overlays (Active when Edit Mode is ON) */}
      {isEditMode && (
        <div className="absolute inset-0 z-35 pointer-events-none flex flex-col justify-between p-3 font-['Poppins',sans-serif]">
          {/* Top Banner Notice */}
          <div className="flex items-center justify-between bg-[#0C0C0E]/90 backdrop-blur-md rounded-xl p-2 border border-[#D5FF40]/40 pointer-events-auto shadow-xl">
            <div className="flex items-center gap-1.5 text-[10px] text-[#D5FF40]">
              <span className="w-2 h-2 rounded-full bg-[#D5FF40] animate-ping inline-block" />
              <span className="font-bold">Interactive Edit Mode</span>
              <span className="text-[#C0C2B8]">
                (Scene {activeSceneIndex + 1}/{activeScenes.length})
              </span>
            </div>
            {hiddenCalloutIds.size > 0 && (
              <button
                type="button"
                onClick={handleRestoreAll}
                className="px-2 py-0.5 rounded-full bg-[#14161D] hover:bg-[#2A2E3D] text-[#C0C2B8] hover:text-white border border-[#2A2E3D] text-[9px] font-bold flex items-center gap-1 cursor-pointer transition"
              >
                <RefreshCw size={9} />
                <span>Restore ({hiddenCalloutIds.size})</span>
              </button>
            )}
          </div>

          {/* Interactive Callout Bounding Capsule */}
          {activeFaceCallout && !hiddenCalloutIds.has(activeFaceCallout.id) && (
            <div
              className="pointer-events-auto absolute left-4 right-4 rounded-2xl border-2 border-dashed border-[#D5FF40]/80 bg-[#D5FF40]/10 backdrop-blur-xs p-2 flex items-center justify-between shadow-2xl transition animate-fade-in"
              style={{ bottom: "24.5%" }}
            >
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-1 text-[9px] uppercase font-mono font-bold text-[#D5FF40]">
                  <span>Badge Callout</span>
                  <span className="opacity-60">• Click to edit or trash</span>
                </div>
                <div className="text-[11px] font-bold text-white truncate">
                  {activeFaceCallout.title}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setEditingCallout({
                      sceneIdx: activeSceneIndex,
                      calloutId: activeFaceCallout.id,
                      title: activeFaceCallout.title,
                      subtitle: activeFaceCallout.subtitle,
                    })
                  }
                  className="px-2 py-1 rounded-lg bg-[#0C0C0E]/90 hover:bg-[#0C0C0E] text-[#D5FF40] border border-[#2A2E3D] text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                  title="Edit callout text"
                >
                  <Edit3 size={11} />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => handleDeleteElement(activeFaceCallout.id, e)}
                  className="w-7 h-7 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white grid place-items-center cursor-pointer transition shadow-md"
                  title="Delete this callout"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          )}

          {/* Magnetic Guidelines while Dragging with Mouse */}
          {isDraggingCaptions && (
            <div className="absolute inset-0 pointer-events-none z-30 flex flex-col justify-between">
              {/* Top Guideline */}
              <div
                className={`absolute inset-x-0 border-b border-dashed transition-all flex items-center justify-between px-3 ${
                  captionPosition === "top"
                    ? "border-[#D5FF40] bg-[#D5FF40]/15 py-1"
                    : "border-[#2A2E3D] py-0.5"
                }`}
                style={{ top: "14.5%" }}
              >
                <span className="mono text-[8px] font-extrabold uppercase tracking-wider text-[#D5FF40] bg-[#0C0C0E]/90 px-1.5 py-0.5 rounded border border-[#2A2E3D] shadow">
                  Top Header (Face Clear)
                </span>
                <span className="mono text-[8px] text-[#C0C2B8]">14.5%</span>
              </div>

              {/* Center Guideline */}
              <div
                className={`absolute inset-x-0 border-b border-dashed transition-all flex items-center justify-between px-3 ${
                  captionPosition === "center"
                    ? "border-[#D5FF40] bg-[#D5FF40]/15 py-1"
                    : "border-[#2A2E3D] py-0.5"
                }`}
                style={{ top: "50%" }}
              >
                <span className="mono text-[8px] font-extrabold uppercase tracking-wider text-[#D5FF40] bg-[#0C0C0E]/90 px-1.5 py-0.5 rounded border border-[#2A2E3D] shadow">
                  Center Kinetic (Viral Pop)
                </span>
                <span className="mono text-[8px] text-[#C0C2B8]">50.0%</span>
              </div>

              {/* Bottom Guideline */}
              <div
                className={`absolute inset-x-0 border-b border-dashed transition-all flex items-center justify-between px-3 ${
                  captionPosition === "bottom"
                    ? "border-[#D5FF40] bg-[#D5FF40]/15 py-1"
                    : "border-[#2A2E3D] py-0.5"
                }`}
                style={{ top: "84.6%" }}
              >
                <span className="mono text-[8px] font-extrabold uppercase tracking-wider text-[#D5FF40] bg-[#0C0C0E]/90 px-1.5 py-0.5 rounded border border-[#2A2E3D] shadow">
                  Bottom Lower-Third (Default)
                </span>
                <span className="mono text-[8px] text-[#C0C2B8]">84.6%</span>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

