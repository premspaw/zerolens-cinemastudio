import React from "react";
import { Loader2, Check, RefreshCw, Edit3 } from "lucide-react";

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
  return (
    <div className="p-3.5 space-y-3 bg-[#0A0B0E] font-['Poppins',sans-serif]">
      {/* Header Controls */}
      <div className="rounded-xl border border-[#2A2E3D] bg-[#14161D] p-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E3D] pb-2 text-[11px]">
          <span className="mono font-semibold uppercase tracking-wider text-[#C0C2B8]">
            Word-Aligned Interactive Transcript
          </span>
          <div className="flex items-center gap-2">
            <span className="mono text-[9.5px] text-[#D5FF40] bg-[#0C0C0E] px-2 py-0.5 rounded border border-[#2A2E3D]">
              Click word to seek video
            </span>
            {pipelineBRunId && (
              <button
                type="button"
                disabled={isRebuilding || disabled}
                onClick={async () => {
                  setIsRebuilding(true);
                  setRebuildSuccess(false);
                  try {
                    const res = await fetch("/api/pipeline-b/resume", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        runId: pipelineBRunId,
                        customApprovedCuts: userCuts,
                        customCaptionOverrides: captionTexts,
                      }),
                    });
                    const data = await res.json();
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
                className="mono text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#D5FF40] text-[#0A0B0E] hover:bg-[#C0EC2B] transition inline-flex items-center gap-1 shadow-2xs active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {isRebuilding ? (
                  <>
                    <Loader2 size={11} className="animate-spin" />
                    <span>Rebuilding Cut...</span>
                  </>
                ) : rebuildSuccess ? (
                  <>
                    <Check size={11} />
                    <span>Rebuilt Successfully!</span>
                  </>
                ) : (
                  <>
                    <RefreshCw size={11} />
                    <span>Rebuild Video With Custom Cuts</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 pt-2 text-[10px] mono">
          <span className="inline-flex items-center gap-1.5 text-rose-300">
            <span className="w-2.5 h-2.5 rounded bg-rose-950/60 border border-rose-500/40 inline-block" />
            Cut Audio (Click Restore to Keep)
          </span>
          <span className="inline-flex items-center gap-1.5 text-emerald-300">
            <span className="w-2.5 h-2.5 rounded bg-emerald-950/60 border border-emerald-500/40 inline-block" />
            Protected Rhetorical Delivery
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-300">
            <span className="w-2.5 h-2.5 rounded bg-amber-950/60 border border-amber-500/40 inline-block" />
            Candidate Stutter / Filler
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#C0C2B8]">
            <span className="w-2.5 h-2.5 rounded bg-[#0C0C0E] border border-[#2A2E3D] inline-block" />
            Retained Speech
          </span>
        </div>
      </div>

      {/* Transcript Segments & Words */}
      {transcriptSegments.length === 0 ? (
        <div className="rounded-xl border border-[#2A2E3D] bg-[#14161D] p-5 text-center shadow-2xs">
          <Edit3 size={28} className="mx-auto text-[#D5FF40] mb-2" />
          <h5 className="font-semibold text-[13px] text-white">Transcript Synchronizing</h5>
          <p className="text-[11px] text-[#C0C2B8] mt-1 max-w-md mx-auto">
            Speech boundaries and word anchors are being aligned. Subtitles and word chips will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {transcriptSegments.map((seg: any) => {
          const segText = captionTexts[seg.id] ?? seg.text;
          return (
            <div
              key={seg.id}
              className="rounded-xl border border-[#2A2E3D] bg-[#14161D] p-3.5 shadow-2xs space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E3D] pb-2">
                <span className="mono text-[10px] font-bold bg-[#0A0B0E] text-white px-2 py-0.5 rounded-full border border-[#2A2E3D]">
                  Block {seg.id} • {Number(seg.start).toFixed(2)}s – {Number(seg.end).toFixed(2)}s
                </span>
                <div className="flex items-center gap-1.5 text-[10.5px]">
                  <Edit3 size={11} className="text-[#D5FF40]" />
                  <span className="mono text-[9px] uppercase tracking-wider text-[#C0C2B8]">
                    Editable Caption Subtitle:
                  </span>
                </div>
              </div>

              {/* Inline Caption Editor */}
              <div>
                <input
                  type="text"
                  value={segText}
                  onChange={(e) =>
                    setCaptionTexts((prev) => ({ ...prev, [seg.id]: e.target.value }))
                  }
                  className="w-full text-[12px] font-medium text-white bg-[#0C0C0E] border border-[#2A2E3D] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#D5FF40] placeholder-[#C0C2B8]/40 transition"
                  placeholder="Custom subtitle caption text..."
                />
              </div>

              {/* Interactive Word Chips */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {(seg.words || []).map((w: any, wIdx: number) => {
                  const mid = (w.start + w.end) / 2;
                  const isCut = userCuts.some((c: any) => mid >= c.start && mid <= c.end);
                  const isProtected = protectedRanges.some(
                    (pr: any) => mid >= pr.start && mid <= pr.end
                  );
                  const candidate = candidateCuts.find(
                    (c: any) => mid >= c.start && mid <= c.end
                  );

                  return (
                    <div
                      key={wIdx}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                        isCut
                          ? "bg-rose-950/40 border border-rose-500/40 text-rose-300"
                          : isProtected
                          ? "bg-emerald-950/40 border border-emerald-500/40 text-emerald-300"
                          : candidate
                          ? "bg-amber-950/40 border border-amber-500/40 text-amber-300"
                          : "bg-[#0C0C0E] border border-[#2A2E3D] text-[#C0C2B8] hover:border-[#D5FF40] hover:text-white"
                      }`}
                    >
                      <button
                        type="button"
                        title={`Seek to ${w.start}s`}
                        onClick={() => {
                          onSeekTime?.(w.start);
                          window.dispatchEvent(
                            new CustomEvent("seek-pipeline-b", { detail: { time: w.start } })
                          );
                        }}
                        className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <span className={isCut ? "line-through opacity-75" : "font-semibold"}>
                          {w.word}
                        </span>
                        <span className="mono text-[8.5px] opacity-60">
                          {w.start}s
                        </span>
                      </button>

                      {isCut ? (
                        <button
                          type="button"
                          title="Restore this word into clean video"
                          onClick={() => {
                            setUserCuts((prev) =>
                              prev.filter(
                                (c: any) => !(mid >= c.start && mid <= c.end)
                              )
                            );
                          }}
                          className="ml-1 text-[9px] mono px-1.5 py-0.2 rounded bg-rose-950/60 text-rose-300 border border-rose-500/40 hover:bg-rose-900/60 font-bold cursor-pointer transition"
                        >
                          Restore
                        </button>
                      ) : (
                        <button
                          type="button"
                          title="Cut this word from clean video"
                          onClick={() => {
                            setUserCuts((prev) => [
                              ...prev,
                              {
                                id: `cut-user-${Date.now()}-${wIdx}`,
                                start: Math.max(0, +w.start.toFixed(2)),
                                end: Math.max(w.start + 0.1, +w.end.toFixed(2)),
                                type: candidate?.type || "filler",
                                reason: `User cut word: '${w.word}'`,
                              },
                            ]);
                          }}
                          className="ml-1 text-[8.5px] mono px-1.5 py-0.2 rounded bg-[#14161D] text-[#C0C2B8] border border-[#2A2E3D] hover:border-rose-500 hover:text-rose-300 hover:bg-rose-950/50 font-bold cursor-pointer transition"
                        >
                          Cut
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
}
