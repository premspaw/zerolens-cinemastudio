import React from "react";
import { FileText, Edit3, Copy, Check, QrCode, Mic } from "lucide-react";

interface StoryBankCompleteScriptProps {
  currentOption: any;
  activeFullScript: string;
  scriptDisplayMode: "fullScript" | "beats";
  setScriptDisplayMode: (mode: "fullScript" | "beats") => void;
  isEditingFullScript: boolean;
  setIsEditingFullScript: (val: boolean) => void;
  fullScriptCustomText: string;
  setFullScriptCustomText: (text: string) => void;
  handleSaveFullScriptEdits: () => void;
  handleCopyScript: () => void;
  copiedScript: boolean;
  handleOpenRecordStage: () => void;
  activeBeats: any[];
  activeBeatId: number;
  setActiveBeatId: (id: number) => void;
  editingBeatId: number | null;
  setEditingBeatId: (id: number | null) => void;
  handleUpdateBeatText: (id: number, text: string) => void;
  userName: string;
}

export default function StoryBankCompleteScript({
  currentOption,
  activeFullScript,
  scriptDisplayMode,
  setScriptDisplayMode,
  isEditingFullScript,
  setIsEditingFullScript,
  fullScriptCustomText,
  setFullScriptCustomText,
  handleSaveFullScriptEdits,
  handleCopyScript,
  copiedScript,
  handleOpenRecordStage,
  activeBeats,
  activeBeatId,
  setActiveBeatId,
  editingBeatId,
  setEditingBeatId,
  handleUpdateBeatText,
  userName,
}: StoryBankCompleteScriptProps) {
  return (
    <div className="rounded-[20px] border border-[#2A2E3D] bg-[#14161D] p-3.5 sm:p-5 shadow-[0_8px_30px_rgba(0,0,0,0.5)] relative overflow-hidden font-['Poppins',sans-serif]">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#2A2E3D]">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-[#0C0C0E] border border-[#2A2E3D] text-[#D5FF40] grid place-items-center">
            <FileText size={14} />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-[15px] font-bold text-white tracking-tight">
                Complete Script
              </h2>
              <span className="px-2 py-0.2 rounded-full bg-[#D5FF40]/10 border border-[#D5FF40]/30 text-[#D5FF40] text-[10px] mono font-semibold">
                {currentOption.title}
              </span>
            </div>
            <p className="text-[11px] mono text-[#C0C2B8]">
              ~{currentOption.targetLength} spoken pace • {activeFullScript.trim().split(/\s+/).filter(Boolean).length} words • {currentOption.tone}
            </p>
          </div>
        </div>

        {/* View & Action Controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="p-0.5 rounded-full bg-[#0C0C0E] border border-[#2A2E3D] flex items-center gap-0.5 text-[10px] mono font-semibold">
            <button
              type="button"
              onClick={() => {
                setScriptDisplayMode("fullScript");
                setIsEditingFullScript(false);
              }}
              className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
                scriptDisplayMode === "fullScript" && !isEditingFullScript
                  ? "bg-[#D5FF40] text-[#0A0B0E] font-bold shadow-xs"
                  : "text-[#C0C2B8] hover:text-white"
              }`}
            >
              Full Script
            </button>
            <button
              type="button"
              onClick={() => {
                setScriptDisplayMode("beats");
                setIsEditingFullScript(false);
              }}
              className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
                scriptDisplayMode === "beats"
                  ? "bg-[#D5FF40] text-[#0A0B0E] font-bold shadow-xs"
                  : "text-[#C0C2B8] hover:text-white"
              }`}
            >
              Beat Breakdown
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (isEditingFullScript) {
                handleSaveFullScriptEdits();
              } else {
                setFullScriptCustomText(activeFullScript);
                setIsEditingFullScript(true);
              }
            }}
            className={`h-7 px-2.5 rounded-full border text-[11px] mono font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
              isEditingFullScript
                ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40] font-bold"
                : "bg-[#0C0C0E] border-[#2A2E3D] hover:border-[#D5FF40] text-white"
            }`}
          >
            <Edit3 size={11} />
            <span>{isEditingFullScript ? "Save Script" : "Edit Full Script"}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyScript}
            className="h-7 px-2.5 rounded-full border border-[#2A2E3D] bg-[#0C0C0E] hover:border-[#D5FF40] text-white text-[11px] mono font-semibold inline-flex items-center gap-1 cursor-pointer transition"
          >
            {copiedScript ? <Check size={11} className="text-[#D5FF40]" /> : <Copy size={11} />}
            <span>{copiedScript ? "Copied" : "Copy"}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenRecordStage}
            className="h-7 px-2.5 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] border border-[#2A2E3D] text-[#0A0B0E] text-[11px] mono font-bold inline-flex items-center gap-1 transition cursor-pointer shadow-xs"
          >
            <QrCode size={11} />
            <span>Teleprompter</span>
          </button>
        </div>
      </div>

      {/* Script Display Body */}
      <div className="pt-3.5">
        {isEditingFullScript ? (
          <div>
            <p className="text-[11px] mono text-[#C0C2B8] mb-1.5 flex items-center justify-between">
              <span>Inline Script Editor — edit the complete spoken flow:</span>
              <span className="text-[#D5FF40]">Edits sync across studio beats</span>
            </p>
            <textarea
              rows={5}
              value={fullScriptCustomText}
              onChange={(e) => setFullScriptCustomText(e.target.value)}
              className="w-full rounded-[14px] border border-[#2A2E3D] bg-[#0C0C0E] p-3 text-[16px] sm:text-[18px] leading-relaxed text-white placeholder-[#C0C2B8]/40 focus:outline-none focus:border-[#D5FF40]"
              placeholder="Type or paste your complete continuous script here..."
            />
            <div className="mt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingFullScript(false)}
                className="px-3 py-1.5 rounded-full border border-[#2A2E3D] bg-[#0C0C0E] text-[#C0C2B8] hover:text-white text-[11px] mono font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveFullScriptEdits}
                className="px-4 py-1.5 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] text-[11px] mono font-bold cursor-pointer transition shadow-xs"
              >
                Save &amp; Apply Script ✓
              </button>
            </div>
          </div>
        ) : scriptDisplayMode === "fullScript" ? (
          <div className="space-y-3">
            {/* The Complete Spoken Narrative */}
            <div className="rounded-[16px] bg-[#0C0C0E] border border-[#2A2E3D] p-4 sm:p-5">
              <div className="text-[16px] sm:text-[19px] leading-[1.6] text-white tracking-tight space-y-2.5 font-medium">
                {activeBeats.map((beat) => (
                  <div key={beat.id} className="flex items-start gap-2">
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#14161D] border border-[#2A2E3D] text-[#D5FF40] text-[9px] mono font-bold shrink-0 mt-1 uppercase tracking-wider">
                      {beat.label}
                    </span>
                    <span className="flex-1">
                      &ldquo;{beat.text}&rdquo;
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Delivery Guidance Strip */}
            <div className="rounded-[14px] bg-[#D5FF40]/10 border border-[#D5FF40]/30 p-3 flex items-center justify-between gap-3 text-[12px] text-white">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#D5FF40] text-[#0A0B0E] grid place-items-center shrink-0 text-[10px] font-bold">
                  {userName ? userName.charAt(0).toUpperCase() : "Z"}
                </span>
                <span>
                  <strong className="text-[#D5FF40]">Delivery note for {userName}:</strong> Speak softly on the hook so viewers lean in, pause 0.5s before the transform, and nod warmly on the payoff.
                </span>
              </div>
              <span className="text-[10px] mono text-[#D5FF40] shrink-0 font-semibold uppercase">
                100% human ear rhythm
              </span>
            </div>
          </div>
        ) : (
          /* Beat Breakdown Mode */
          <div className="space-y-2.5">
            {activeBeats.map((beat) => {
              const isSelected = activeBeatId === beat.id;
              const isEditingThis = editingBeatId === beat.id;

              return (
                <div
                  key={beat.id}
                  onClick={() => setActiveBeatId(beat.id)}
                  className={`p-3 rounded-[16px] border transition cursor-pointer ${
                    isSelected
                      ? "bg-[#14161D] border-[#D5FF40] shadow-sm ring-1 ring-[#D5FF40]/50"
                      : "bg-[#0C0C0E] border-[#2A2E3D] hover:border-[#D5FF40]/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full bg-[#14161D] border border-[#2A2E3D] text-[#D5FF40] mono text-[9px] font-bold">
                        {beat.id} {beat.label}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full border border-[#2A2E3D] bg-[#14161D] mono text-[9px] text-[#C0C2B8]">
                        {beat.range}
                      </span>
                      {(beat.bRollLabel || beat.bRollWindow) && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#0C0C0E] border border-amber-500/30 text-amber-300 mono text-[8.5px] font-bold flex items-center gap-1">
                          🎞️ {beat.bRollLabel || beat.bRollWindow}
                        </span>
                      )}
                      {beat.memoryTag && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#0C0C0E] border border-emerald-500/30 text-emerald-300 mono text-[8.5px] font-semibold flex items-center gap-0.5">
                          🏷️ {beat.memoryTag}
                        </span>
                      )}
                      {(beat.isLoopBack || beat.id === 4) && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#0C0C0E] border border-[#D5FF40]/30 text-[#D5FF40] mono text-[8.5px] font-bold flex items-center gap-0.5">
                          ↻ Seamless Loop
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingBeatId(isEditingThis ? null : beat.id);
                      }}
                      className="text-[10px] mono text-[#C0C2B8] hover:text-[#D5FF40] flex items-center gap-1 ml-auto transition"
                    >
                      <Edit3 size={10} />
                      <span>{isEditingThis ? "Done" : "Edit"}</span>
                    </button>
                  </div>

                  {isEditingThis ? (
                    <textarea
                      rows={2}
                      value={beat.text}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        handleUpdateBeatText(beat.id, e.target.value)
                      }
                      className="w-full rounded-[10px] border border-[#D5FF40] bg-[#14161D] p-2 text-[15px] text-white focus:outline-none"
                    />
                  ) : (
                    <p className="text-[15px] sm:text-[17px] text-white leading-snug font-medium">
                      &ldquo;{beat.text}&rdquo;
                    </p>
                  )}

                  {beat.coaching && (
                    <div className="mt-1.5 text-[10.5px] text-amber-300 bg-amber-950/40 border border-amber-500/30 px-2 py-1 rounded-[8px] font-mono leading-tight">
                      🎯 <strong>A-Roll Delivery Cue:</strong> {beat.coaching}
                    </div>
                  )}

                  <div className="mt-2 pt-2 border-t border-[#2A2E3D] flex items-center justify-between gap-2 text-[10px] mono text-[#C0C2B8] flex-wrap">
                    <span className="flex items-center gap-1">
                      <Mic size={10} className="text-[#D5FF40]" /> {beat.voice}
                    </span>
                    <span className="text-emerald-400 font-semibold">
                      9:16 Central Safe Zone
                    </span>
                    <span className="text-[#D5FF40] truncate max-w-[260px]">
                      Visual: {beat.visual}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

