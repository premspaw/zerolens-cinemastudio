import React, { useMemo, useState } from "react";
import { Loader2, Check, RefreshCw, Scissors, Undo2, ChevronDown } from "lucide-react";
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

interface ScriptWordItem {
  key: string;
  segId: number;
  word: string;
  start: number;
  end: number;
}

interface ScriptBlock {
  id: string;
  label: string;
  words: ScriptWordItem[];
  segments: any[];
}

type GroupingMode = 10 | 5 | 0;

function flattenSegmentWords(transcriptSegments: any[]): ScriptWordItem[] {
  const result: ScriptWordItem[] = [];
  for (const seg of transcriptSegments) {
    const rawWords: any[] = Array.isArray(seg.words) ? seg.words : [];
    if (rawWords.length > 0) {
      rawWords.forEach((w, idx) => {
        const start = Number(w.start) || 0;
        const end = Math.max(start + 0.08, Number(w.end) || start + 0.2);
        result.push({
          key: `${seg.id}-${idx}`,
          segId: seg.id,
          word: String(w.word || "").trim(),
          start,
          end,
        });
      });
      continue;
    }

    const tokens = String(seg.text || "").trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    const segStart = Number(seg.start) || 0;
    const segEnd = Math.max(segStart + 0.3, Number(seg.end) || segStart + tokens.length * 0.3);
    const step = (segEnd - segStart) / tokens.length;
    tokens.forEach((tok, idx) => {
      const start = segStart + idx * step;
      result.push({
        key: `${seg.id}-t-${idx}`,
        segId: seg.id,
        word: tok,
        start,
        end: start + Math.max(0.08, step),
      });
    });
  }
  return result.filter((w) => w.word.length > 0);
}

function buildTimedBlocks(transcriptSegments: any[], groupSec: GroupingMode): ScriptBlock[] {
  const allWords = flattenSegmentWords(transcriptSegments);
  if (allWords.length === 0) return [];

  if (groupSec === 0) {
    const startSec = Math.floor(allWords[0].start);
    const endSec = Math.ceil(allWords[allWords.length - 1].end);
    return [
      {
        id: "full-script",
        label: `${startSec}s – ${endSec}s`,
        words: allWords,
        segments: transcriptSegments,
      },
    ];
  }

  const bucketMap = new Map<number, ScriptBlock>();
  const ensureBucket = (idx: number) => {
    let block = bucketMap.get(idx);
    if (!block) {
      block = {
        id: `bucket-${groupSec}-${idx}`,
        label: `${idx * groupSec}s – ${(idx + 1) * groupSec}s`,
        words: [],
        segments: [],
      };
      bucketMap.set(idx, block);
    }
    return block;
  };

  for (const w of allWords) {
    const idx = Math.max(0, Math.floor(w.start / groupSec));
    ensureBucket(idx).words.push(w);
  }
  for (const seg of transcriptSegments) {
    const idx = Math.max(0, Math.floor((Number(seg.start) || 0) / groupSec));
    ensureBucket(idx).segments.push(seg);
  }

  return Array.from(bucketMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, block]) => block)
    .filter((block) => block.words.length > 0);
}

function wordMidpoint(w: ScriptWordItem) {
  return (w.start + w.end) / 2;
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
  const [groupSec, setGroupSec] = useState<GroupingMode>(10);
  const [quickScratch, setQuickScratch] = useState(false);
  const [selectedWordKey, setSelectedWordKey] = useState<string | null>(null);
  const [expandedCaptionBlocks, setExpandedCaptionBlocks] = useState<Record<string, boolean>>({});

  const blocks = useMemo(
    () => buildTimedBlocks(transcriptSegments, groupSec),
    [transcriptSegments, groupSec]
  );

  const selectedWord = useMemo(() => {
    if (!selectedWordKey) return null;
    for (const block of blocks) {
      const match = block.words.find((w) => w.key === selectedWordKey);
      if (match) return match;
    }
    return null;
  }, [blocks, selectedWordKey]);

  const toggleWordCut = (wordItem: ScriptWordItem) => {
    const mid = wordMidpoint(wordItem);
    const isAlreadyCut = userCuts.some((c: any) => mid >= c.start && mid <= c.end);
    if (isAlreadyCut) {
      setUserCuts((prev) => prev.filter((c: any) => !(mid >= c.start && mid <= c.end)));
      return;
    }
    const candidate = candidateCuts.find((c: any) => mid >= c.start && mid <= c.end);
    setUserCuts((prev) => [
      ...prev,
      {
        id: `cut-user-${Date.now()}-${Math.round(wordItem.start * 100)}`,
        start: Math.max(0, +wordItem.start.toFixed(2)),
        end: Math.max(wordItem.start + 0.1, +wordItem.end.toFixed(2)),
        type: candidate?.type || "filler",
        reason: `User cut word: '${wordItem.word}'`,
      },
    ]);
  };

  const handleApplyChanges = async () => {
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
  };

  return (
    <div className="p-3 sm:p-3.5 space-y-2.5 bg-[#0A0B0E] font-['Poppins',sans-serif]">
      {/* Compact Header Bar with Chunk Grouping & Quick Scratch Toggle */}
      <div className="rounded-xl border border-[#2A2E3D] bg-[#14161D] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="font-semibold text-white">Script Writer</span>

          {/* Interval Grouping Switch: 10s default, 5s, or Full Script */}
          <div
            className="inline-flex items-center rounded-lg bg-[#0A0B0E] border border-[#2A2E3D] p-0.5 text-[10px]"
            title="Group script into readable intervals"
          >
            {([
              { id: 10 as GroupingMode, label: "10s" },
              { id: 5 as GroupingMode, label: "5s" },
              { id: 0 as GroupingMode, label: "Full" },
            ]).map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => setGroupSec(opt.id)}
                className={`px-2 py-0.5 rounded-md font-semibold transition cursor-pointer ${
                  groupSec === opt.id
                    ? "bg-sky-500/25 text-sky-200 border border-sky-400/40"
                    : "text-[#9CA3AF] hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setQuickScratch((v) => !v)}
            title="Toggle direct click to scratch or restore words"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition cursor-pointer ${
              quickScratch
                ? "bg-rose-500/20 text-rose-200 border-rose-400/50"
                : "bg-[#0A0B0E] text-[#9CA3AF] hover:text-white border-[#2A2E3D]"
            }`}
          >
            <Scissors size={10} />
            <span>{quickScratch ? "Scratching on click" : "Quick scratch"}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedWord && (
            <div className="inline-flex items-center gap-2 rounded-full bg-[#0A0B0E] border border-[#2A2E3D] px-2.5 py-0.5 text-[10px]">
              <span className="text-white font-semibold truncate max-w-[110px]">
                &ldquo;{selectedWord.word}&rdquo;
              </span>
              <span className="mono text-[#9CA3AF]">
                {selectedWord.start.toFixed(1)}s
              </span>
              {userCuts.some((c: any) => {
                const mid = wordMidpoint(selectedWord);
                return mid >= c.start && mid <= c.end;
              }) ? (
                <button
                  type="button"
                  onClick={() => toggleWordCut(selectedWord)}
                  className="text-[#D5FF40] font-bold hover:underline cursor-pointer"
                >
                  Restore
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => toggleWordCut(selectedWord)}
                  className="text-rose-300 font-bold hover:underline cursor-pointer"
                >
                  Scratch
                </button>
              )}
            </div>
          )}

          {userCuts.length > 0 && (
            <button
              type="button"
              onClick={() => setUserCuts([])}
              title="Restore all scratched words"
              className="inline-flex items-center gap-1 text-[10px] text-emerald-300/85 hover:text-emerald-200 transition cursor-pointer"
            >
              <Undo2 size={10} />
              <span>Restore all</span>
            </button>
          )}

          <div className="hidden lg:flex items-center gap-2 text-[10px] text-[#9CA3AF] mr-1">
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
              onClick={handleApplyChanges}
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

      {/* Wide Readable Script Flow Grouped by 10s / 5s / Full */}
      {blocks.length === 0 ? (
        <div className="rounded-xl border border-sky-400/25 bg-[#14161D] p-5 text-center">
          <Icon3DScript className="size-6 mx-auto mb-2" />
          <h5 className="font-semibold text-[12.5px] text-white">Syncing transcript...</h5>
          <p className="text-[11px] text-[#9CA3AF] mt-1 max-w-md mx-auto">
            Spoken words and editable captions will appear here shortly.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {blocks.map((block) => {
            const captionsOpen = Boolean(expandedCaptionBlocks[block.id]);
            return (
              <div
                key={block.id}
                className="rounded-xl border border-[#2A2E3D]/70 bg-[#14161D] px-3.5 py-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="mono text-[10px] font-semibold text-sky-300/90">
                    {block.label} · {block.words.length} words
                  </span>

                  {block.segments.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCaptionBlocks((prev) => ({
                          ...prev,
                          [block.id]: !captionsOpen,
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[10px] text-[#9CA3AF] hover:text-white transition cursor-pointer"
                    >
                      <Icon3DScript className="size-3" />
                      <span>Edit captions ({block.segments.length})</span>
                      <ChevronDown
                        size={11}
                        className={`transition-transform ${captionsOpen ? "rotate-180" : ""}`}
                      />
                    </button>
                  )}
                </div>

                {/* Continuous Side-by-Side Script Paragraph Across Full Width */}
                <div className="leading-[1.75] text-[13px] flex flex-wrap items-baseline gap-x-1 gap-y-0.5">
                  {block.words.map((w) => {
                    const mid = wordMidpoint(w);
                    const isCut = userCuts.some((c: any) => mid >= c.start && mid <= c.end);
                    const isProtected = protectedRanges.some(
                      (pr: any) => mid >= pr.start && mid <= pr.end
                    );
                    const isSelected = selectedWordKey === w.key;

                    return (
                      <button
                        key={w.key}
                        type="button"
                        title={`${w.start.toFixed(1)}s — ${
                          quickScratch
                            ? isCut
                              ? "Click to restore"
                              : "Click to scratch"
                            : "Click to jump · double-click to scratch/restore"
                        }`}
                        onClick={() => {
                          setSelectedWordKey(w.key);
                          onSeekTime?.(w.start);
                          window.dispatchEvent(
                            new CustomEvent("seek-pipeline-b", { detail: { time: w.start } })
                          );
                          if (quickScratch) {
                            toggleWordCut(w);
                          }
                        }}
                        onDoubleClick={() => toggleWordCut(w)}
                        className={`px-1 py-0.5 rounded transition cursor-pointer ${
                          isSelected
                            ? "bg-[#D5FF40] text-[#0A0B0E] font-semibold"
                            : isCut
                            ? "line-through text-rose-300/75 bg-rose-500/15 hover:bg-rose-500/25"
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

                {/* On-demand Caption Line Editors for this Interval */}
                {captionsOpen && (
                  <div className="pt-2 border-t border-[#2A2E3D]/60 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {block.segments.map((seg: any) => (
                      <div key={seg.id} className="flex items-center gap-1.5">
                        <span className="mono text-[9.5px] text-[#9CA3AF] shrink-0 w-12">
                          {Number(seg.start).toFixed(1)}s
                        </span>
                        <input
                          type="text"
                          value={captionTexts[seg.id] ?? seg.text}
                          onChange={(e) =>
                            setCaptionTexts((prev) => ({
                              ...prev,
                              [seg.id]: e.target.value,
                            }))
                          }
                          className="w-full text-[11px] font-medium text-[#E5E7EB] bg-[#0C0C0E] border border-[#2A2E3D] rounded-lg px-2 py-1 focus:outline-none focus:border-sky-400 placeholder-[#9CA3AF]/40 transition"
                          placeholder="Edit caption text..."
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
