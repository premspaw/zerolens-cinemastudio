import React from "react";
import { Loader2, Check, RefreshCw } from "lucide-react";
import { Icon3DScript } from "../../../components/SketchDirectorIcons";
import { fetchGenerationWithPolling } from "@zeroedits/lib/studio-generators";

interface StoryboardTranscriptTabProps {
  pipelineBRunId?: string;
  isRebuilding: boolean;
  setIsRebuilding: React.Dispatch<React.SetStateAction<boolean>>;
  rebuildSuccess: boolean;
  setRebuildSuccess: React.Dispatch<React.SetStateAction<boolean>>;
  userCuts: any[];
  setUserCuts: React.Dispatch<React.SetStateAction<any[]>>;
  captionTexts: Record<number, string>;
  setCaptionTexts: React.Dispatch<React.SetStateAction<Record<number, string>>>;
  onRebuildCuts?: (customCuts: any[], updatedState?: any) => void;
  disabled?: boolean;
  transcriptSegments: any[];
  protectedRanges: any[];
  candidateCuts: any[];
  onSeekTime?: (timeSec: number) => void;
}

export default function StoryboardTranscriptTab({
  pipelineBRunId,
  isRebuilding,
  setIsRebuilding,
  rebuildSuccess,
  setRebuildSuccess,
  userCuts,
  setUserCuts,
  captionTexts,
  setCaptionTexts,
  onRebuildCuts,
  disabled,
  transcriptSegments,
  protectedRanges,
  candidateCuts,
  onSeekTime,
}: StoryboardTranscriptTabProps) {
  const [selectedWordKey, setSelectedWordKey] = React.useState<string | null>(null);

  return (
    <div className="p-3 sm:p-3.5 space-y-2.5 bg-[#0A0B0E] font-['Poppins',sans-serif]">
      {/* Clean Header Bar */}
      <div className="rounded-xl border border-[#2A2E3D] bg-[#14161D] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-[11px]">
          <span className="font-semibold text-white">Transcript &amp; Captions</span>
          <span className="text-[10px] text-[#9CA3AF] hidden sm:inline">
            Click any word to jump or cut/restore
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-2.5 text-[10px] text-[#9CA3AF] mr-1">
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400" /> Cut
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Kept
            </span>
          </div>

          {pipelineBRunId && (
            <button
              type="button"
              disabled={isRebuilding || disabled}
              onClick={async () => {
                setIsRebuilding(true);
                setRebuildSuccess(false);
                try {
                  const data = await fetchGenerationWithPolling(
                    "/api/pipeline-b/resume",
                    {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        runId: pipelineBRunId,
                        customApprovedCuts: userCuts,
                        customCaptionOverrides: captionTexts,
                      }),
                    },
                    "Zee Editor",
                    "/api/pipeline-b/jobs"
                  );
                  if (data.success) {
                    setRebuildSuccess(true);
                    onRebuildCuts?.(userCuts, data.state);
                    setTimeout(() => setRebuildSuccess(false), 3000);
                  }
                } catch (err) {
                  console.error("Rebuild error:", err);
                } finally {
                  setIsRebuilding(false);
                }
              }}
              className="text-[10.5px] font-bold px-3 py-1 rounded-full bg-sky-400 text-[#0A0B0E] hover:bg-sky-300 transition inline-flex items-center gap-1.5 active:scale-95 cursor-pointer disabled:opacity-50"
            >
              {isRebuilding ? (
                <>
                  <Loader2 size={11} className="animate-spin" />
                  <span>Updating...</span>
                </>
              ) : rebuildSuccess ? (
                <>
                  <Check size={11} />
                  <span>Updated</span>
                </>
              ) : (
                <>
                  <RefreshCw size={11} />
                  <span>Apply Changes</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Transcript Segments & Flowing Words */}
      {transcriptSegments.length === 0 ? (
        <div className="rounded-xl border border-sky-400/25 bg-[#14161D] p-5 text-center">
          <Icon3DScript className="size-6 mx-auto mb-2" />
          <h5 className="font-semibold text-[12.5px] text-white">Syncing transcript...</h5>
          <p className="text-[11px] text-[#9CA3AF] mt-1 max-w-md mx-auto">
            Spoken words and editable captions will appear here shortly.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {transcriptSegments.map((seg: any) => {
            const segText = captionTexts[seg.id] ?? seg.text;
            const words: any[] = seg.words || [];
            const selectedWordEntry = words.find(
              (_w: any, idx: number) => `${seg.id}-${idx}` === selectedWordKey
            );
            const selectedWordIdx = words.findIndex(
              (_w: any, idx: number) => `${seg.id}-${idx}` === selectedWordKey
            );

            return (
              <div
                key={seg.id}
                className="rounded-xl border border-[#2A2E3D]/70 bg-[#14161D] p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="mono text-[10px] text-[#9CA3AF]">
                    {Number(seg.start).toFixed(1)}s – {Number(seg.end).toFixed(1)}s
                  </span>

                  {selectedWordEntry && (
                    <div className="inline-flex items-center gap-2 rounded-full bg-[#0A0B0E] border border-[#2A2E3D] px-2.5 py-0.5 text-[10px]">
                      <span className="text-white font-semibold">
                        &ldquo;{selectedWordEntry.word}&rdquo;
                      </span>
                      <span className="mono text-[#9CA3AF]">
                        {Number(selectedWordEntry.start).toFixed(1)}s
                      </span>
                      {(() => {
                        const mid = (selectedWordEntry.start + selectedWordEntry.end) / 2;
                        const isCut = userCuts.some((c: any) => mid >= c.start && mid <= c.end);
                        const candidate = candidateCuts.find(
                          (c: any) => mid >= c.start && mid <= c.end
                        );
                        return isCut ? (
                          <button
                            type="button"
                            onClick={() =>
                              setUserCuts((prev) =>
                                prev.filter((c: any) => !(mid >= c.start && mid <= c.end))
                              )
                            }
                            className="text-[#D5FF40] font-bold hover:underline cursor-pointer"
                          >
                            Restore
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setUserCuts((prev) => [
                                ...prev,
                                {
                                  id: `cut-user-${Date.now()}-${selectedWordIdx}`,
                                  start: Math.max(0, +selectedWordEntry.start.toFixed(2)),
                                  end: Math.max(
                                    selectedWordEntry.start + 0.1,
                                    +selectedWordEntry.end.toFixed(2)
                                  ),
                                  type: candidate?.type || "filler",
                                  reason: `User cut word: '${selectedWordEntry.word}'`,
                                },
                              ])
                            }
                            className="text-rose-300 font-bold hover:underline cursor-pointer"
                          >
                            Cut word
                          </button>
                        );
                      })()}
                    </div>
                  )}
                </div>

                {/* Flowing Readable Transcript */}
                <div className="leading-relaxed text-[12.5px] flex flex-wrap items-baseline gap-x-1 gap-y-1">
                  {words.map((w: any, wIdx: number) => {
                    const key = `${seg.id}-${wIdx}`;
                    const mid = (w.start + w.end) / 2;
                    const isCut = userCuts.some((c: any) => mid >= c.start && mid <= c.end);
                    const isProtected = protectedRanges.some(
                      (pr: any) => mid >= pr.start && mid <= pr.end
                    );
                    const isSelected = selectedWordKey === key;

                    return (
                      <button
                        key={wIdx}
                        type="button"
                        title={`${Number(w.start).toFixed(1)}s — click to jump or ${
                          isCut ? "restore" : "cut"
                        }`}
                        onClick={() => {
                          setSelectedWordKey(isSelected ? null : key);
                          onSeekTime?.(w.start);
                          window.dispatchEvent(
                            new CustomEvent("seek-pipeline-b", { detail: { time: w.start } })
                          );
                        }}
                        className={`px-1 py-0.5 rounded transition cursor-pointer ${
                          isSelected
                            ? "bg-[#D5FF40] text-[#0A0B0E] font-semibold"
                            : isCut
                            ? "line-through text-rose-300/70 bg-rose-500/10 hover:bg-rose-500/20"
                            : isProtected
                            ? "text-white underline decoration-emerald-400/50 decoration-dotted underline-offset-4 hover:bg-[#1C1F2B]"
                            : "text-[#E5E7EB] hover:bg-[#1C1F2B]"
                        }`}
                      >
                        {w.word}
                      </button>
                    );
                  })}
                </div>

                {/* Inline Caption Editor */}
                <div className="flex items-center gap-2 pt-1 border-t border-[#2A2E3D]/50">
                  <Icon3DScript className="size-3.5 shrink-0" />
                  <input
                    type="text"
                    value={segText}
                    onChange={(e) =>
                      setCaptionTexts((prev) => ({ ...prev, [seg.id]: e.target.value }))
                    }
                    className="w-full text-[11.5px] font-medium text-[#E5E7EB] bg-[#0C0C0E] border border-[#2A2E3D] rounded-lg px-2.5 py-1 focus:outline-none focus:border-sky-400 placeholder-[#9CA3AF]/40 transition"
                    placeholder="Edit caption text..."
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
