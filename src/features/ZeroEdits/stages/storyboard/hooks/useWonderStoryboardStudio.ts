import { useEffect, useState } from "react";
import { StoryboardBeat, WonderStoryboardProps, suppliedText } from "../storyboardTypes";
import { getApiUrl } from "../../../../../config/apiConfig";

const EMPTY_LIST: any[] = [];

export function useWonderStoryboardStudio(props: WonderStoryboardProps) {
  const {
    beats,
    storyboard,
    editPlan,
    pipeline,
    pipelineBRunId,
    status,
    onRecreateScene,
  } = props;

  const isPipelineB = pipeline === "pipeline-b" || !!editPlan;
  const cuts = editPlan?.cuts ?? EMPTY_LIST;
  const protectedRanges = editPlan?.protectedRanges ?? EMPTY_LIST;
  const uncertainDecisions = editPlan?.uncertainDecisions ?? EMPTY_LIST;
  const candidateCuts = editPlan?.candidateCuts ?? EMPTY_LIST;
  const transcriptSegments = editPlan?.transcript ?? EMPTY_LIST;

  // Pipeline B defaults to Editorial Cuts ("cuts") so user sees what was cut & can review decision board; Pipeline A defaults to "scenes"
  const [activeBoardTab, setActiveBoardTab] = useState<"cuts" | "protected" | "transcript" | "scenes" | "sfx">(
    isPipelineB ? "cuts" : "scenes"
  );

  const [userCuts, setUserCuts] = useState<any[]>(cuts);
  const [captionTexts, setCaptionTexts] = useState<Record<number, string>>({});
  const [isRebuilding, setIsRebuilding] = useState(false);
  const [rebuildSuccess, setRebuildSuccess] = useState(false);

  // Single-Scene Recreate & Scissor Point Recreate states
  const [recreateOpenForScene, setRecreateOpenForScene] = useState<number | null>(null);
  const [recreatePrompt, setRecreatePrompt] = useState("");
  const [recreateStartSec, setRecreateStartSec] = useState("");
  const [recreateEndSec, setRecreateEndSec] = useState("");
  const [isRecreatingScene, setIsRecreatingScene] = useState(false);
  const [fastPacedEdit, setFastPacedEdit] = useState(false);
  const [recreateError, setRecreateError] = useState("");
  const [sceneSuggestions, setSceneSuggestions] = useState<string[]>([]);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);

  const [editingCutIdx, setEditingCutIdx] = useState<number | null>(null);
  const [cutStartInput, setCutStartInput] = useState("");
  const [cutEndInput, setCutEndInput] = useState("");

  useEffect(() => {
    setUserCuts((prev) => (prev === cuts ? prev : cuts));
  }, [cuts]);

  useEffect(() => {
    if (isPipelineB && cuts.length > 0) {
      setActiveBoardTab((prev) => (prev === "scenes" ? "cuts" : prev));
    }
  }, [isPipelineB, pipelineBRunId, cuts.length]);

  const [selectedScene, setSelectedScene] = useState(0);
  const [cycling, setCycling] = useState(false);

  useEffect(() => {
    if (!cycling || beats.length < 2 || activeBoardTab !== "scenes") return;
    const timer = setInterval(
      () => setSelectedScene((previous) => (previous + 1) % beats.length),
      10000
    );
    return () => clearInterval(timer);
  }, [cycling, beats.length, activeBoardTab]);

  const activeIndex = Math.min(selectedScene, Math.max(0, beats.length - 1));
  const activeScene = beats[activeIndex];

  // Do NOT auto-generate AI prompt suggestions when the user opens Re-edit —
  // let the user type their own exact change instruction cleanly.
  useEffect(() => {
    setRecreateError("");
    setSceneSuggestions([]);
  }, [recreateOpenForScene]);

  const concept = suppliedText(storyboard?.globalDirection?.concept);
  const visualStyle = suppliedText(storyboard?.globalDirection?.visualStyle);
  const isBuilding = status === "rendering";
  const isStoryboarding = status === "storyboarding";
  const isSample = status === undefined;
  const script = suppliedText(activeScene?.script);
  const voiceover = suppliedText(activeScene?.voiceover);
  const visual = suppliedText(activeScene?.visualDesc);
  const sceneDetails: [string, any][] = ([
    ["Movement", activeScene?.motion],
    ["Camera", activeScene?.camera],
    ["Transition", activeScene?.transition],
    ["Sound", activeScene?.sound],
  ] as [string, any][]).filter(([, value]) => suppliedText(value));

  const liveCutDuration = userCuts.reduce(
    (acc: number, c: any) => acc + Math.max(0, (c.end || 0) - (c.start || 0)),
    0
  );
  const totalCutDuration =
    userCuts.length !== cuts.length
      ? +liveCutDuration.toFixed(2)
      : (editPlan?.cutDuration ?? +liveCutDuration.toFixed(2));

  const regenerateSelectedScene = async (instruction: string, explicitSceneIdx?: number) => {
    if (!onRecreateScene) return;
    const targetIdx =
      typeof explicitSceneIdx === "number"
        ? explicitSceneIdx
        : recreateOpenForScene !== null
        ? recreateOpenForScene
        : activeIndex;
    const start = parseFloat(recreateStartSec);
    const end = parseFloat(recreateEndSec);
    const trimmedInstr = instruction.trim();
    const targetBeat = beats[targetIdx];
    const hasTimingChange =
      (Number.isFinite(start) && typeof targetBeat?.start === "number" && Math.abs(start - targetBeat.start) > 0.01) ||
      (Number.isFinite(end) && typeof targetBeat?.end === "number" && Math.abs(end - targetBeat.end) > 0.01);
    if (!trimmedInstr && !hasTimingChange) {
      setRecreateError("Describe what you want to change in this beat (or adjust its timing).");
      return;
    }
    setIsRecreatingScene(true);
    setRecreateError("");
    try {
      const sceneInstruction = fastPacedEdit
        ? `${trimmedInstr}\n\n[FAST_PACED_EDIT]`.trim()
        : trimmedInstr;
      const result = await onRecreateScene(
        targetIdx,
        sceneInstruction,
        Number.isFinite(start) ? start : undefined,
        Number.isFinite(end) ? end : undefined,
        "auto"
      );
      if (result?.error) throw new Error(result.error);
      setSceneSuggestions([]);
      setRecreateOpenForScene(null);
      setRecreatePrompt("");
    } catch (err: any) {
      setRecreateError(err?.message || "Could not update this scene. Please try again.");
    } finally {
      setIsRecreatingScene(false);
    }
  };

  return {
    isPipelineB,
    cuts,
    protectedRanges,
    uncertainDecisions,
    candidateCuts,
    transcriptSegments,
    activeBoardTab,
    setActiveBoardTab,
    userCuts,
    setUserCuts,
    captionTexts,
    setCaptionTexts,
    isRebuilding,
    setIsRebuilding,
    rebuildSuccess,
    setRebuildSuccess,
    recreateOpenForScene,
    setRecreateOpenForScene,
    recreatePrompt,
    setRecreatePrompt,
    recreateStartSec,
    setRecreateStartSec,
    recreateEndSec,
    setRecreateEndSec,
    isRecreatingScene,
    setIsRecreatingScene,
    fastPacedEdit,
    setFastPacedEdit,
    recreateError,
    setRecreateError,
    sceneSuggestions,
    setSceneSuggestions,
    isLoadingSuggestions,
    setIsLoadingSuggestions,
    editingCutIdx,
    setEditingCutIdx,
    cutStartInput,
    setCutStartInput,
    cutEndInput,
    setCutEndInput,
    selectedScene,
    setSelectedScene,
    cycling,
    setCycling,
    activeIndex,
    activeScene,
    concept,
    visualStyle,
    isBuilding,
    isStoryboarding,
    isSample,
    script,
    voiceover,
    visual,
    sceneDetails,
    totalCutDuration,
    regenerateSelectedScene,
  };
}

