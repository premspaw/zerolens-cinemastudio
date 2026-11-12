import React from "react";
import { FileJson, Tv, Film, Trash2 } from "lucide-react";
import type { StudioProject } from "@zeroedits/lib/studio-projects";

interface ReelSavedProjectsTabProps {
  savedProjects: StudioProject[];
  activeProjectId?: string | null;
  isLoadingSaved: boolean;
  onRefresh: () => void;
  onSelectProject: (proj: StudioProject) => void;
  onDeleteProject: (id: string, e: React.MouseEvent) => void;
  onSwitchToCreate: () => void;
}

export default function ReelSavedProjectsTab({
  savedProjects,
  activeProjectId,
  isLoadingSaved,
  onRefresh,
  onSelectProject,
  onDeleteProject,
  onSwitchToCreate,
}: ReelSavedProjectsTabProps) {
  return (
    <div className="p-5 sm:p-6 overflow-y-auto space-y-3 flex-1 max-h-[calc(92vh-140px)] font-['Poppins',sans-serif]">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-[14px] font-black uppercase text-white">
          Saved Project Databases
        </h3>
        <button
          type="button"
          onClick={onRefresh}
          className="mono text-[10.5px] text-[#D5FF40] font-bold hover:underline cursor-pointer"
        >
          Refresh List
        </button>
      </div>

      {isLoadingSaved ? (
        <div className="p-8 text-center text-[#C0C2B8] mono text-[12px]">
          Loading projects...
        </div>
      ) : savedProjects.length === 0 ? (
        <div className="p-8 text-center rounded-2xl border-2 border-dashed border-[#2A2E3D] bg-[#14161D]">
          <FileJson size={28} className="mx-auto text-[#C0C2B8] mb-2" />
          <p className="text-[13px] font-bold text-white">No project database files yet</p>
          <p className="text-[11px] text-[#C0C2B8] mt-1">
            Create your first Series or Custom Template to lock consistent tones.
          </p>
          <button
            type="button"
            onClick={onSwitchToCreate}
            className="mt-3 px-3.5 py-1.5 rounded-xl bg-[#D5FF40] text-[#0A0B0E] mono text-[11px] font-bold cursor-pointer"
          >
            Create First Project
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {savedProjects.map((p) => {
            const isActive = activeProjectId === p.id;
            return (
              <div
                key={p.id}
                onClick={() => onSelectProject(p)}
                className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-center justify-between gap-3 ${
                  isActive
                    ? "bg-[#14161D] border-[#2A2E3D] shadow-[3px_3px_0px_#10B981]"
                    : "bg-[#14161D] border-[#2A2E3D] hover:border-[#2A2E3D]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#0A0B0E] border border-[#2A2E3D]/20 grid place-items-center shrink-0">
                    {p.formatType === "series" ? (
                      <Tv size={16} className="text-[#D5FF40]" />
                    ) : (
                      <Film size={16} className="text-[#3B82F6]" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-extrabold text-white">
                        {p.title}
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-[rgba(213,255,64,0.15)] text-[#D5FF40] mono text-[9px] font-bold uppercase">
                        {p.formatType}
                      </span>
                      {isActive && (
                        <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 mono text-[8.5px] font-bold">
                          ACTIVE IN STUDIO
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mono text-[10px] text-[#C0C2B8] mt-0.5">
                      <span>🔒 Tone: {p.lockedMemory?.tonality || "punchy"}</span>
                      <span>•</span>
                      <span>🔒 Voice: {p.lockedMemory?.voice || "EN-IN"}</span>
                      <span>•</span>
                      <span>Template: {p.lockedMemory?.template || "cutout"}</span>
                      {p.seriesMeta && (
                        <>
                          <span>•</span>
                          <span className="font-bold text-[#D5FF40]">
                            Ep {p.seriesMeta.currentEpisode} of {p.seriesMeta.totalPlannedEpisodes}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectProject(p)}
                    className="px-3 py-1 rounded-xl bg-[#0F172A] hover:bg-[#D5FF40] text-[#D5FF40] hover:text-[#0A0B0E] mono text-[10px] font-bold transition cursor-pointer"
                  >
                    Load Into Studio
                  </button>
                  <button
                    type="button"
                    onClick={(e) => onDeleteProject(p.id, e)}
                    className="p-1 text-[#C0C2B8] hover:text-rose-600 rounded-md transition cursor-pointer"
                    title="Delete Project File"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

