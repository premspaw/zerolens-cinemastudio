import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Layout, FileText, Sparkles, Loader2, Film, X, ImagePlus, ClipboardPaste, Shuffle, CheckCircle2 } from 'lucide-react';
import { useUGC } from '../context/UGCContext';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { safeJsonParse, resizeImage } from '../utils/imageUtils';
import DropUpPortal from './DropUpPortal';
import { Dropdown } from './Dropdown';
import { CAMERA_PRESETS, MULTI_SHOT_PRESETS, getCameraPreset } from '../constants/videoStyles';
import {
  BROLL_DURATIONS,
  DEFAULT_BROLL_DURATION,
  BROLL_MONTAGE_PRESETS,
  BROLL_MONTAGE_CATEGORIES,
  detectBrollCategoryFromProduct,
  getRecommendedBrollPresets,
  buildBrollMontageDirectorPrompt,
  validateAndNormalizeBrollPlan,
  type BrollDurationSec,
  type BrollMontagePlan,
} from '../constants/brollMontageSkill';
import { parseUgcDurationSec, getUgcClipDurations } from '../utils/ugcConstants';
import SplitSceneRefImages from './splitScenes/SplitSceneRefImages';

const MULTI_REF_PRESET_ORDER = [
  'pov_product', 'unboxing_hook', 'asmr_skincare', 'asmr_calm_sfx',
  'fit_check', 'texture_lab', 'hero_showcase', 'pack_order',
  'product_demo', 'talking_testimonial', 'skincare_routine',
  'lifestyle_product', 'food_beverage_review', 'fashion_styling',
  'street_interview', 'high_energy_hook', 'location_showcase', 'broll_montage',
];

export default function VideoTab() {
  const {
    currentUserId,
    activeTab,
    isMobile,
    videoPrompt,
    setVideoPrompt,
    videoGenMode,
    setVideoGenMode,
    videoResolution,
    setVideoResolution,
    aspectRatio,
    setAspectRatio,
    script,
    scriptDuration,
    characterImg,
    productImg,
    locationImg,
    productDetails,
    ensureProductKnowledge,
    fetchImageAsBlob,
    showPromptDropdown,
    setShowPromptDropdown,
    generateVideo,
    isGeneratingVideo,
    videoProgressMsg,
    getCurrentCost,
    splitScenes,
    setSplitScenes,
    activeSplitTab,
    generateAllSceneVideos,
    videoOutputMode,
    setVideoOutputMode,
    selectedMultiShotPreset,
    setSelectedMultiShotPreset,
    selectedCameraPreset,
    setSelectedCameraPreset,
    generateAllSplitPrompts,
    setShowTemplates,
    isGeneratingSplitPrompt,
    generateSplitScenePrompt,
    generateGeneralVideoPrompt,
    isGeneratingGeneralPrompt,
    attachedRefImage,
    setAttachedRefImage,
    attachedRefImages,
    setAttachedRefImages,
    showToast,
  } = useUGC();
  const isMultiRef = videoOutputMode === 'multi-ref';
  const isTenRefEngine = videoGenMode === 'magi-2' || videoGenMode === 'seedance-2.5';
  const activeMaxRefs = isTenRefEngine ? 10 : 4;
  const baseSlotCount = [characterImg, productImg, locationImg].filter(Boolean).length;
  const maxSceneExtraRefs = Math.max(1, activeMaxRefs - baseSlotCount);
  const combinedExtraRefs = Array.from(
    new Set([
      ...(attachedRefImage ? [attachedRefImage] : []),
      ...(attachedRefImages || []),
    ].filter(Boolean))
  );
  const totalGlobalRefs = baseSlotCount + combinedExtraRefs.length;
  const isPromptUpdating = isGeneratingSplitPrompt || isGeneratingGeneralPrompt;
  const totalScriptDurationSec = parseUgcDurationSec(scriptDuration, 15);
  const clipDurations = getUgcClipDurations(totalScriptDurationSec);
  const activeClipDurationSec = splitScenes[activeSplitTab]?.duration || clipDurations[activeSplitTab] || clipDurations[0] || 15;
  const totalVideoCreditCost = (splitScenes.length > 0
    ? splitScenes.map((scene: any, idx: number) => scene.duration || clipDurations[idx] || 15)
    : clipDurations
  ).reduce((sum: number, sec: number) => sum + getCurrentCost(false, sec), 0);

  const presetsBtnRef = useRef<HTMLButtonElement>(null);
  const multiRefPresetsBtnRef = useRef<HTMLButtonElement>(null);
  const cameraPresetsBtnRef = useRef<HTMLButtonElement>(null);
  const brollShotsBtnRef = useRef<HTMLButtonElement>(null);
  const referenceInputRef = useRef<HTMLInputElement>(null);
  const [showCameraPresets, setShowCameraPresets] = useState(false);
  const [showFormatPresets, setShowFormatPresets] = useState(false);
  const [isBrollMode, setIsBrollMode] = useState(false);
  const [brollPreset, setBrollPreset] = useState<string>('auto');
  const [brollCategory, setBrollCategory] = useState<string>('auto');
  const [brollDuration, setBrollDuration] = useState<BrollDurationSec>(DEFAULT_BROLL_DURATION);
  const [brollPlan, setBrollPlan] = useState<BrollMontagePlan | null>(null);
  const [isPlanningBroll, setIsPlanningBroll] = useState(false);
  const [showBrollShots, setShowBrollShots] = useState(false);
  const [localPrompt, setLocalPrompt] = useState(videoPrompt || '');
  const isTypingRef = useRef(false);
  const debounceRef = useRef<any>(null);

  useEffect(() => {
    if (!isTypingRef.current && (!document.activeElement || document.activeElement.tagName !== 'TEXTAREA')) {
      setLocalPrompt(videoPrompt || '');
    }
  }, [videoPrompt]);

  const handlePromptChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    isTypingRef.current = true;
    setLocalPrompt(val);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (!document.activeElement || document.activeElement.tagName !== 'TEXTAREA') {
        isTypingRef.current = false;
      }
      React.startTransition(() => {
        setVideoPrompt(val);
        if (splitScenes.length > 0) {
          setSplitScenes((prev: any[]) =>
            prev.map((s, idx) => (idx === activeSplitTab ? { ...s, prompt: val } : s))
          );
        }
      });
    }, 600);
  };

  const handlePromptBlur = () => {
    isTypingRef.current = false;
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    setVideoPrompt(localPrompt);
    if (splitScenes.length > 0) {
      setSplitScenes((prev: any[]) =>
        prev.map((s, idx) => (idx === activeSplitTab ? { ...s, prompt: localPrompt, promptMode: isMultiRef } : s))
      );
    }
  };

  const selectVideoMode = (multiRef: boolean) => {
    setIsBrollMode(false);
    if (isMultiRef === multiRef) return;
    setVideoOutputMode(multiRef ? 'multi-ref' : 'normal');
    if (splitScenes.length > 0) void generateAllSplitPrompts(splitScenes, multiRef);
  };

  const detectedBrollCategory = brollCategory !== 'auto'
    ? brollCategory
    : detectBrollCategoryFromProduct(productDetails || '');
  const recommendedBrollPresets = getRecommendedBrollPresets(detectedBrollCategory);
  const bestBrollPresetId = recommendedBrollPresets[0];

  const runBrollMontageDirector = async (opts?: {
    presetOverride?: string;
    categoryOverride?: string;
    durationOverride?: BrollDurationSec;
    shuffleAngles?: boolean;
  }) => {
    if (!productImg && !productDetails.trim() && !localPrompt.trim()) {
      showToast?.('Upload a product image or describe your product first.', 'info');
      return;
    }
    setIsPlanningBroll(true);
    try {
      const knowledge = await ensureProductKnowledge();
      const effectiveDetails = knowledge?.details || productDetails || '';
      const targetDur = opts?.durationOverride ?? brollDuration;
      const targetPreset = opts?.presetOverride ?? brollPreset;
      const targetCategory = opts?.categoryOverride ?? brollCategory;

      const toInlinePart = async (assetUrl?: string | null) => {
        if (!assetUrl) return null;
        try {
          const blob = await fetchImageAsBlob(assetUrl);
          const b64 = await resizeImage(blob, 1024);
          return { inlineData: { mimeType: 'image/jpeg', data: b64 } };
        } catch {
          return null;
        }
      };

      // Up to 10 references on Magi 2 / Seedance 2.5 (or 4 on Omni Flash 1.2) in exact slot order
      const refCap = (videoGenMode === 'magi-2' || videoGenMode === 'seedance-2.5') ? 10 : 4;
      const rawRefCandidates: Array<{ url: string; roleDesc: string }> = [];
      if (characterImg?.url) rawRefCandidates.push({ url: characterImg.url, roleDesc: 'the creator (face, hair, skin tone, outfit locked)' });
      if (productImg?.url) rawRefCandidates.push({ url: productImg.url, roleDesc: 'the hero product (exact shape, color, proportions, label locked)' });
      if (locationImg?.url) rawRefCandidates.push({ url: locationImg.url, roleDesc: 'the setting/stage (lighting, surfaces, and palette)' });
      combinedExtraRefs.forEach((extraUrl, i) => {
        if (!rawRefCandidates.some((c) => c.url === extraUrl)) {
          rawRefCandidates.push({
            url: extraUrl,
            roleDesc: `extra product/angle/detail reference #${i + 1} (same UGC context — weave this angle/detail into a shot)`,
          });
        }
      });

      const cappedCandidates = rawRefCandidates.slice(0, refCap);
      const encodedEntries = await Promise.all(
        cappedCandidates.map(async (item) => ({
          part: await toInlinePart(item.url),
          roleDesc: item.roleDesc,
        }))
      );
      const validEntries = encodedEntries.filter((e): e is { part: NonNullable<typeof e.part>; roleDesc: string } => Boolean(e.part));
      const parts: any[] = validEntries.map((e) => e.part);
      const refSlotDescriptions = validEntries.map((e, idx) => `@image${idx + 1} = ${e.roleDesc}.`);

      const directorPrompt = buildBrollMontageDirectorPrompt({
        productDetails: effectiveDetails,
        durationSec: targetDur,
        presetId: targetPreset,
        categoryId: targetCategory,
        aspectRatio: aspectRatio === '1:1' ? '9:16' : aspectRatio,
        hasCreatorRef: Boolean(characterImg?.url),
        hasProductRef: Boolean(productImg?.url),
        hasLocationRef: Boolean(locationImg?.url),
        hasAltProductRef: combinedExtraRefs.length > 0,
        refSlotDescriptions,
        shuffleAngles: opts?.shuffleAngles,
      });
      parts.push({ text: directorPrompt });

      const resp = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parts,
          model: 'gemini-4-hydrogen',
          userId: currentUserId,
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      if (!resp.ok) throw new Error(`B-Roll planner error (${resp.status})`);
      const data = await resp.json();
      const parsed = safeJsonParse(data.text);
      const normalized = validateAndNormalizeBrollPlan(parsed, targetDur, aspectRatio === '1:1' ? '9:16' : aspectRatio);
      setBrollPlan(normalized);
      if (normalized.prompt) {
        setLocalPrompt(normalized.prompt);
        setVideoPrompt(normalized.prompt);
      }
      showToast?.(`🎬 ${normalized.shots.length}-shot silent B-roll montage planned!`, 'success');
    } catch (err) {
      console.error('[BrollMontageDirector]', err);
      showToast?.('Could not generate B-Roll shot plan. Please try again.', 'error');
    } finally {
      setIsPlanningBroll(false);
    }
  };

  const activateBrollMode = () => {
    setIsBrollMode(true);
    setVideoOutputMode('normal');
    if (!brollPlan && (productImg || productDetails.trim())) {
      void runBrollMontageDirector();
    }
  };

  const chooseMultiRefPreset = (presetId: string) => {
    setSelectedMultiShotPreset(presetId);
    setSplitScenes((prev: any[]) => prev.map(scene => ({ ...scene, promptMode: false })));
    if (splitScenes.length > 0) void generateAllSplitPrompts(splitScenes, isMultiRef, presetId, selectedCameraPreset);
    else if (productImg || productDetails || script.trim() || videoPrompt.trim()) void generateGeneralVideoPrompt(undefined, selectedCameraPreset, presetId);
  };

  const updateActiveSceneRefs = (update: (refs: string[]) => string[]) => {
    setSplitScenes((prev: any[]) => prev.map((scene, index) => {
      if (index !== activeSplitTab) return scene;
      const refs = scene.refImages || (scene.refImage ? [scene.refImage] : []);
      const nextRefs = update(refs).slice(0, Math.max(1, 10 - baseSlotCount));
      const nextTotal = baseSlotCount + nextRefs.length;
      if (nextTotal > 4 && videoGenMode !== 'magi-2' && videoGenMode !== 'seedance-2.5') {
        setVideoGenMode('magi-2');
        if (nextTotal === 10 && videoResolution === '720p') setVideoResolution('1080p');
        showToast?.(`Switched to Magi 2 for ${nextTotal} scene references (Seedance 2.5 also supports 10)!`, 'info');
      } else if (nextTotal === 10 && videoGenMode === 'magi-2' && videoResolution === '720p') {
        setVideoResolution('1080p');
      }
      return { ...scene, refImage: nextRefs[0] || null, refImages: nextRefs };
    }));
  };

  const selectedDirectorPreset = MULTI_SHOT_PRESETS.find(preset => preset.id === selectedMultiShotPreset);
  const selectedCamera = getCameraPreset(selectedCameraPreset, isMultiRef);
  const multiRefPresets = MULTI_SHOT_PRESETS.slice().sort(
    (a, b) => MULTI_REF_PRESET_ORDER.indexOf(a.id) - MULTI_REF_PRESET_ORDER.indexOf(b.id)
  );

  const setStartReference = (url: string) => {
    setAttachedRefImage(url || null);
    const updatedScenes = splitScenes.map((scene: any, index: number) => {
      if (index !== 0) return scene;
      const rest = (scene.refImages || []).filter((ref: string) => ref !== attachedRefImage);
      const refs = url ? [url, ...rest].slice(0, 3) : rest;
      return { ...scene, refImage: refs[0] || null, refImages: refs };
    });
    setSplitScenes(updatedScenes);
    if (updatedScenes.length) void generateAllSplitPrompts(updatedScenes, false);
  };

  const handlePasteVideoPrompt = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim()) {
        const text = clip.trim();
        setLocalPrompt(text);
        setVideoPrompt(text);
        if (splitScenes.length > 0) {
          setSplitScenes((prev: any[]) =>
            prev.map((s, idx) => (idx === activeSplitTab ? { ...s, prompt: text, promptMode: isMultiRef } : s))
          );
        }
        showToast?.('Prompt pasted from clipboard', 'success');
      } else {
        showToast?.('Clipboard is empty', 'info');
      }
    } catch {
      showToast?.('Tap inside the box and long-press to Paste', 'info');
    }
  };

  const hasVideoInput = Boolean(script.trim() || localPrompt.trim() || videoPrompt.trim() || productImg || productDetails.trim());

  return (
    <div className="px-2.5 sm:px-3 pt-2 sm:pt-2.5 pb-2 sm:pb-2.5 space-y-2 sm:space-y-2.5 bg-neutral-900/40">
      {isGeneratingVideo && (
        <div role="status" aria-live="polite" className="flex items-center gap-2.5 rounded-xl border border-[#c8f135]/25 bg-[#c8f135]/[0.07] px-3 py-2 text-[#efffb1]">
          <Loader2 className="size-3.5 shrink-0 animate-spin text-[#c8f135]" />
          <span className="min-w-0 text-xs font-medium leading-relaxed">{videoProgressMsg || 'Preparing your video'}</span>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex items-center rounded-xl border border-white/[0.08] bg-neutral-950 p-1">
          <button type="button" onClick={() => selectVideoMode(false)} aria-pressed={!isMultiRef && !isBrollMode} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${!isMultiRef && !isBrollMode ? 'bg-white text-neutral-950 font-semibold' : 'text-neutral-400 hover:text-white'}`}>Single Clip ({clipDurations[0]}s)</button>
          <button type="button" onClick={() => selectVideoMode(true)} aria-pressed={isMultiRef && !isBrollMode} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${isMultiRef && !isBrollMode ? 'bg-white text-neutral-950 font-semibold' : 'text-neutral-400 hover:text-white'}`}>Multi-Ref Ad</button>
          <button type="button" onClick={activateBrollMode} aria-pressed={isBrollMode} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer flex items-center gap-1 ${isBrollMode ? 'bg-[#c8f135] text-neutral-950 font-semibold' : 'text-neutral-400 hover:text-white'}`}>
            <Sparkles className="size-3" />
            <span>B-Roll / ASMR</span>
          </button>
        </div>
        {isMultiRef && splitScenes.length > 0 && (
          <div className="flex items-center gap-1.5 rounded-lg border border-cyan-400/25 bg-cyan-400/[0.07] px-2 py-1">
            <span className="whitespace-nowrap text-[10px] font-medium tabular-nums text-cyan-200">Scene {activeSplitTab + 1} ({activeClipDurationSec}s)</span>
            <SplitSceneRefImages
              refImages={splitScenes[activeSplitTab]?.refImages || []}
              maxRefs={maxSceneExtraRefs}
              startSlotIndex={baseSlotCount + 1}
              onRemoveRefImage={(refUrl) => updateActiveSceneRefs(refs => refs.filter(ref => ref !== refUrl))}
              onAddRefImage={(dataUrl) => updateActiveSceneRefs(refs => [...refs, dataUrl])}
            />
          </div>
        )}
        {!isMultiRef && (
          <>
            <input
              ref={referenceInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={event => {
                const files = Array.from(event.target.files || []);
                event.currentTarget.value = '';
                if (!files.length) return;
                const remaining = Math.max(0, 10 - totalGlobalRefs);
                if (remaining <= 0) {
                  showToast?.('Maximum 10 reference images reached.', 'info');
                  return;
                }
                const newUrls = files.slice(0, remaining).map(f => URL.createObjectURL(f));
                const nextTotal = totalGlobalRefs + newUrls.length;
                setAttachedRefImages(prev => {
                  const merged = Array.from(new Set([...(attachedRefImage ? [attachedRefImage] : []), ...prev, ...newUrls]));
                  return merged.slice(0, Math.max(1, 10 - baseSlotCount));
                });
                if (attachedRefImage) setAttachedRefImage(null);
                if (nextTotal > 4 && videoGenMode !== 'magi-2' && videoGenMode !== 'seedance-2.5') {
                  setVideoGenMode('magi-2');
                  if (nextTotal === 10 && videoResolution === '720p') setVideoResolution('1080p');
                  showToast?.(`Switched to Magi 2 to unlock ${nextTotal} reference images (Seedance 2.5 also supports 10)!`, 'info');
                } else if (nextTotal === 10 && videoGenMode === 'magi-2' && videoResolution === '720p') {
                  setVideoResolution('1080p');
                }
              }}
            />
            <button
              type="button"
              onClick={() => referenceInputRef.current?.click()}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/[0.08] bg-neutral-900 text-[11px] font-medium text-neutral-300 hover:text-white hover:border-white/20 transition-colors cursor-pointer"
              title="Attach extra product angles, packaging, or lifestyle references (up to 10 total on Magi 2 & Seedance 2.5)"
            >
              <ImagePlus className="size-3.5 text-[#c8f135]" />
              <span>+ Add Refs ({totalGlobalRefs}/{activeMaxRefs})</span>
            </button>
          </>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          <span className="hidden sm:inline text-[11px] font-medium text-neutral-400">Model</span>
          <Dropdown
            ariaLabel="Video Model"
            value={videoGenMode === 'seedance-fast' ? 'seedance-2.5' : (videoGenMode || 'omni-flash-1.2')}
            direction="up"
            menuWidth={185}
            className="w-[128px] sm:w-[138px] shrink-0"
            options={[
              { value: 'omni-flash-1.2', label: 'Omni Flash 1.2', badge: 'UGC' },
              { value: 'magi-2', label: 'Magi 2', badge: 'New' },
              { value: 'seedance-2.5', label: 'Seedance 2.5', badge: 'Pro' },
            ]}
            onChange={(val: string) => setVideoGenMode(val as any)}
          />
          <Dropdown
            ariaLabel="Video Resolution"
            value={videoResolution}
            direction="up"
            menuWidth={140}
            className="w-[84px] shrink-0"
            options={[
              { value: '720p', label: '720p HD', badge: 'Fast' },
              { value: '1080p', label: '1080p', badge: 'FHD' },
            ]}
            onChange={(val: string) => setVideoResolution(val as any)}
          />
        </div>
      </div>

      {/* Chat box + Generate button */}
      <div className="flex flex-col sm:flex-row gap-2 items-stretch">

        {/* Prompt Input Container */}
        <div className="flex-1 min-w-0 flex flex-col border border-white/[0.08] focus-within:border-[#c8f135]/45 rounded-2xl transition-colors bg-neutral-950 relative z-10">
          {/* Textarea */}
          <div className="relative">
            <textarea
              value={localPrompt}
              onChange={handlePromptChange}
              onBlur={handlePromptBlur}
              rows={2}
              aria-busy={isPromptUpdating}
              className="w-full bg-transparent border-0 text-[16px] sm:text-xs text-neutral-100 placeholder:text-neutral-500 focus:outline-none resize-none leading-relaxed px-3 pt-2.5 pb-1.5 pr-16 min-h-[62px] font-sans rounded-t-2xl select-text touch-manipulation"
              placeholder="Paste or describe your video prompt..."
            />
            {!isPromptUpdating && (
              <div className="absolute right-2 top-2 flex items-center gap-1">
                {!localPrompt ? (
                  <button
                    type="button"
                    onClick={handlePasteVideoPrompt}
                    title="Paste prompt from clipboard"
                    aria-label="Paste video prompt"
                    className="flex items-center gap-1 rounded-lg bg-neutral-900 border border-white/[0.12] px-2 py-1 text-[11px] font-medium text-[#c8f135] hover:bg-neutral-800 transition-colors cursor-pointer touch-manipulation"
                  >
                    <ClipboardPaste className="size-3" />
                    <span>Paste</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalPrompt('');
                      setVideoPrompt('');
                      if (splitScenes.length > 0) {
                        setSplitScenes((prev: any[]) =>
                          prev.map((s, idx) => (idx === activeSplitTab ? { ...s, prompt: '' } : s))
                        );
                      }
                    }}
                    title="Clear prompt"
                    aria-label="Clear video prompt"
                    className="p-1 rounded-lg bg-neutral-900 border border-white/[0.1] text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer touch-manipulation"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </div>
            )}
            {isPromptUpdating && (
              <div role="status" aria-live="polite" className="absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-t-2xl border border-[#c8f135]/20 bg-neutral-950/85 text-xs font-medium text-[#eaff9d] backdrop-blur-sm">
                <Loader2 className="size-3.5 animate-spin text-[#c8f135]" />
                Updating prompt for {selectedCamera.label}
              </div>
            )}
          </div>

          {/* Attached Start Frame & Reference Images Row */}
          {(() => {
            const activeSceneRefList = splitScenes.length > 0
              ? (splitScenes[activeSplitTab]?.refImages || (splitScenes[activeSplitTab]?.refImage ? [splitScenes[activeSplitTab].refImage] : []))
              : [];
            const refs = Array.from(
              new Set([
                ...(attachedRefImage ? [attachedRefImage] : []),
                ...combinedExtraRefs,
                ...(!isMultiRef ? activeSceneRefList : []),
              ].filter((u): u is string => Boolean(u)))
            );

            if (!refs || refs.length === 0) return null;

            const lockedStartUrl = attachedRefImage || (splitScenes.length > 0 ? splitScenes[0]?.refImage : null) || null;

            return (
              <div className="flex flex-wrap gap-2 items-center px-3 py-1.5 bg-white/[0.02] border-t border-white/[0.06]">
                <span className="text-[10.5px] font-semibold tabular-nums text-neutral-300 mr-0.5">
                  {lockedStartUrl ? 'Start Frame & Refs' : `Refs (${totalGlobalRefs}/${activeMaxRefs})`}
                </span>
                {refs.map((refUrl, idx) => {
                  const isStart = Boolean(lockedStartUrl && refUrl === lockedStartUrl && idx === 0);
                  const slotNum = baseSlotCount + idx + 1;
                  return (
                    <div key={`${refUrl.slice(0, 40)}_${idx}`} className="relative group/att">
                      <img
                        src={resolveUrl(refUrl)}
                        alt={isStart ? 'Start Frame' : `ref-${slotNum}`}
                        className={`size-9 rounded-lg object-cover border ${isStart ? 'border-[#D5FF40] ring-1 ring-[#D5FF40]/40' : 'border-white/[0.15]'}`}
                      />
                      <span className={`absolute bottom-0.5 left-0.5 rounded px-1 py-0.2 font-mono text-[7.5px] font-extrabold ${isStart ? 'bg-[#D5FF40] text-black' : 'bg-black/80 text-[#D5FF40]'}`}>
                        {isStart ? 'START' : `@${slotNum}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const nextExtras = (attachedRefImages || []).filter(r => r !== refUrl);
                          setAttachedRefImages(nextExtras);
                          if (refUrl === attachedRefImage) {
                            setAttachedRefImage(nextExtras[0] || null);
                          }
                          if (splitScenes.length > 0) {
                            setSplitScenes((prev: any[]) =>
                              prev.map((s) => {
                                const cur: string[] = s.refImages || (s.refImage ? [s.refImage] : []);
                                const filtered = cur.filter(r => r !== refUrl);
                                return { ...s, refImage: filtered[0] || null, refImages: filtered };
                              })
                            );
                          }
                        }}
                        aria-label="Remove reference image"
                        className="absolute -top-1.5 -right-1.5 size-4 rounded-full bg-red-500 text-white flex items-center justify-center opacity-100 md:opacity-0 md:group-hover/att:opacity-100 transition-opacity shadow-md cursor-pointer"
                      >
                        <X className="size-2.5" />
                      </button>
                    </div>
                  );
                })}
                {totalGlobalRefs > 4 && !isTenRefEngine && (
                  <button
                    type="button"
                    onClick={() => {
                      setVideoGenMode('magi-2');
                      if (totalGlobalRefs === 10 && videoResolution === '720p') setVideoResolution('1080p');
                    }}
                    className="ml-auto rounded-lg border border-[#D5FF40]/30 bg-[#D5FF40]/10 px-2 py-1 text-[10px] font-semibold text-[#D5FF40] hover:bg-[#D5FF40]/20 cursor-pointer"
                  >
                    Use Magi 2 ({totalGlobalRefs})
                  </button>
                )}
              </div>
            );
          })()}

          {/* Bottom Toolbar inside Chat Box */}
          <div className="flex items-center gap-1.5 px-2.5 py-2 border-t border-white/[0.07] bg-neutral-900/50 rounded-b-2xl overflow-x-auto no-scrollbar select-none" style={{ scrollbarWidth: 'none' }}>
            {/* Aspect Ratio Pill */}
            {!(isMobile && activeTab === 'ugc') && (
              <Dropdown
                ariaLabel="Aspect Ratio"
                value={aspectRatio}
                options={['9:16', '16:9', '1:1']}
                onChange={(ratio: string) => setAspectRatio(ratio as any)}
                direction="up"
                icon={Layout}
                menuWidth={120}
                className="w-[82px] flex-shrink-0"
              />
            )}

            {isBrollMode ? (
              <>
                {/* Style Preset Drop-Up */}
                <Dropdown
                  ariaLabel="B-Roll Style Preset"
                  value={brollPreset}
                  direction="up"
                  menuWidth={225}
                  className="w-[152px] flex-shrink-0"
                  options={[
                    { value: 'auto', label: 'Auto Match', badge: 'Smart' },
                    ...BROLL_MONTAGE_PRESETS.map((p) => ({
                      value: p.id,
                      label: p.label,
                      badge: p.id === bestBrollPresetId ? 'Best' : undefined,
                    })),
                  ]}
                  onChange={(val: string) => {
                    setBrollPreset(val);
                    if (productImg || productDetails.trim()) void runBrollMontageDirector({ presetOverride: val });
                  }}
                />

                {/* Timing Drop-Up */}
                <Dropdown
                  ariaLabel="B-Roll Duration"
                  value={String(brollDuration)}
                  direction="up"
                  menuWidth={125}
                  className="w-[74px] flex-shrink-0"
                  options={BROLL_DURATIONS.map((sec) => ({
                    value: String(sec),
                    label: `${sec}s`,
                    badge: sec === 10 ? 'Rec' : undefined,
                  }))}
                  onChange={(val: string) => {
                    const sec = Number(val) as BrollDurationSec;
                    setBrollDuration(sec);
                    if (brollPlan) void runBrollMontageDirector({ durationOverride: sec });
                  }}
                />

                {/* Plan / Re-Plan */}
                <button
                  type="button"
                  disabled={isPlanningBroll || (!productImg && !productDetails.trim())}
                  onClick={() => void runBrollMontageDirector()}
                  className="flex px-2.5 py-1.5 rounded-lg border border-[#c8f135]/40 bg-[#c8f135]/10 hover:bg-[#c8f135]/20 text-[#c8f135] items-center gap-1 flex-shrink-0 text-[11px] font-medium disabled:opacity-40 cursor-pointer"
                >
                  {isPlanningBroll ? <Loader2 className="size-3 animate-spin" /> : <Sparkles className="size-3" />}
                  <span>{brollPlan ? 'Re-Plan' : 'Plan'}</span>
                </button>

                {/* New Angles */}
                {brollPlan && (
                  <button
                    type="button"
                    disabled={isPlanningBroll}
                    onClick={() => void runBrollMontageDirector({ shuffleAngles: true })}
                    title="Shuffle shot angles & order"
                    className="flex px-2 py-1.5 rounded-lg border border-white/[0.1] bg-neutral-900 hover:bg-neutral-800 text-neutral-200 items-center gap-1 flex-shrink-0 text-[11px] font-medium disabled:opacity-40 cursor-pointer"
                  >
                    <Shuffle className="size-3" />
                    <span>Angles</span>
                  </button>
                )}

                {/* Shots Drop-Up Popover (includes optional Category override) */}
                {brollPlan && brollPlan.shots.length > 0 && (
                  <div className="relative flex-shrink-0">
                    <button
                      ref={brollShotsBtnRef}
                      type="button"
                      onClick={() => setShowBrollShots((v) => !v)}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                        showBrollShots
                          ? 'border-[#c8f135]/50 bg-[#c8f135]/15 text-[#c8f135]'
                          : 'border-white/[0.08] bg-neutral-900 hover:bg-neutral-800 text-neutral-200'
                      }`}
                    >
                      <CheckCircle2 className="size-3 text-[#c8f135]" />
                      <span>{brollPlan.shots.length} Shots</span>
                      <ChevronDown className={`size-3 transition-transform ${showBrollShots ? 'rotate-180' : ''}`} />
                    </button>
                    <DropUpPortal
                      triggerRef={brollShotsBtnRef}
                      isOpen={showBrollShots}
                      onClose={() => setShowBrollShots(false)}
                      width={360}
                    >
                      <div className="px-3 py-2 border-b border-white/[0.08] bg-neutral-900 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-white truncate">
                            {brollPlan.productCard || `${brollPlan.duration}s Silent B-Roll Plan`}
                          </p>
                          <select
                            aria-label="Category override"
                            value={brollCategory}
                            disabled={isPlanningBroll}
                            onChange={(e) => {
                              const val = e.target.value;
                              setBrollCategory(val);
                              if (productImg || productDetails.trim()) void runBrollMontageDirector({ categoryOverride: val });
                            }}
                            className="bg-neutral-950 border border-white/[0.1] rounded-md px-1.5 py-0.5 text-[10px] text-neutral-300 focus:outline-none cursor-pointer shrink-0"
                          >
                            <option value="auto">Auto: {detectedBrollCategory}</option>
                            {BROLL_MONTAGE_CATEGORIES.map((c) => (
                              <option key={c.id} value={c.id}>{c.label}</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {brollPlan.qa.checks.map((chk) => (
                            <span key={chk} className="rounded bg-[#c8f135]/15 px-1.5 py-0.5 text-[10px] text-[#c8f135]">{chk}</span>
                          ))}
                        </div>
                      </div>
                      <div className="max-h-60 overflow-y-auto p-2 space-y-1.5 custom-scrollbar">
                        {brollPlan.shots.map((s) => (
                          <div key={s.n} className="rounded-lg border border-white/[0.06] bg-neutral-950/70 px-2 py-1.5 text-[11px] space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono tabular-nums text-[#c8f135]">{s.start.toFixed(1)}–{s.end.toFixed(1)}s</span>
                              <span className="text-[10px] text-neutral-400 truncate">{s.size} · {s.angle}</span>
                            </div>
                            <p className="text-neutral-200 leading-snug">{s.action}</p>
                            <p className="text-[10px] text-cyan-300/80">🔊 {s.foley}</p>
                          </div>
                        ))}
                      </div>
                    </DropUpPortal>
                  </div>
                )}
              </>
            ) : (
            <>
            <div className="relative flex-shrink-0">
              <button
                ref={cameraPresetsBtnRef}
                type="button"
                onClick={() => setShowCameraPresets(open => !open)}
                disabled={isPromptUpdating}
                aria-label="Choose a camera treatment preset"
                className={`max-w-[180px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors text-[11px] font-medium cursor-pointer ${
                  showCameraPresets
                    ? 'border-[#c8f135]/40 bg-[#c8f135]/10 text-[#c8f135]'
                    : 'border-white/[0.08] bg-neutral-900 text-neutral-200 hover:bg-neutral-800'
                }`}
              >
                <Film className="size-3 shrink-0" />
                <span className="truncate">Camera: {selectedCamera.label}</span>
                {isPromptUpdating ? <Loader2 className="size-3 shrink-0 animate-spin" /> : <ChevronDown className="size-3 shrink-0" />}
              </button>
              <DropUpPortal
                triggerRef={cameraPresetsBtnRef}
                isOpen={showCameraPresets}
                onClose={() => setShowCameraPresets(false)}
                width={300}
              >
                <div className="px-3 py-2.5 border-b border-white/[0.08] bg-neutral-900">
                  <p className="text-xs font-semibold text-white">Camera &amp; Edit Style</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">Controls camera movement, framing, cuts, and pacing.</p>
                </div>
                <div className="max-h-72 overflow-y-auto py-1 custom-scrollbar">
                  {CAMERA_PRESETS.map(preset => (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={isPromptUpdating}
                      onClick={() => {
                        setSelectedCameraPreset(preset.id);
                        setShowCameraPresets(false);
                        if (splitScenes.length > 0) void generateAllSplitPrompts(splitScenes, isMultiRef, selectedMultiShotPreset, preset.id);
                        else if (productImg || productDetails || script.trim() || videoPrompt.trim()) void generateGeneralVideoPrompt(undefined, preset.id);
                      }}
                      className={`w-full px-3 py-2.5 text-left transition-colors cursor-pointer ${selectedCameraPreset === preset.id ? 'bg-[#c8f135]/10' : 'hover:bg-white/[0.05]'}`}
                    >
                      <p className={`text-xs font-medium ${selectedCameraPreset === preset.id ? 'text-[#c8f135]' : 'text-neutral-100'}`}>{preset.label}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-400">{preset.description}</p>
                    </button>
                  ))}
                </div>
              </DropUpPortal>
            </div>

            <div className="relative flex-shrink-0">
                <button
                  ref={multiRefPresetsBtnRef}
                  type="button"
                  onClick={() => setShowFormatPresets(open => !open)}
                  disabled={isPromptUpdating}
                  aria-label="Choose a UGC product format"
                  className={`max-w-[190px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors text-[11px] font-medium cursor-pointer ${
                    showFormatPresets
                      ? 'border-[#c8f135]/40 bg-[#c8f135]/10 text-[#c8f135]'
                      : 'border-white/[0.08] bg-neutral-900 text-neutral-200 hover:bg-neutral-800'
                  }`}
                >
                  <Sparkles className="size-3 shrink-0" />
                  <span className="truncate">Preset: {selectedDirectorPreset?.label || 'Auto'}</span>
                  <ChevronDown className="size-3 shrink-0" />
                </button>
                <DropUpPortal
                  triggerRef={multiRefPresetsBtnRef}
                  isOpen={showFormatPresets}
                  onClose={() => setShowFormatPresets(false)}
                  width={290}
                >
                  <div className="px-3 py-2.5 border-b border-white/[0.08] bg-neutral-900">
                    <p className="text-xs font-semibold text-white">UGC Style Preset</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">Chooses what the creator does with the product.</p>
                  </div>
                  <div className="max-h-72 overflow-y-auto py-1 custom-scrollbar">
                    <button
                      type="button"
                      disabled={isPromptUpdating}
                      onClick={() => { chooseMultiRefPreset('auto'); setShowFormatPresets(false); }}
                      className={`w-full px-3 py-2.5 text-left transition-colors cursor-pointer ${selectedMultiShotPreset === 'auto' ? 'bg-[#c8f135]/10' : 'hover:bg-white/[0.05]'}`}
                    >
                      <p className={`text-xs font-medium ${selectedMultiShotPreset === 'auto' ? 'text-[#c8f135]' : 'text-neutral-100'}`}>Auto / Unselected (Smart Match)</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-400">Analyzes your product; uses calm SFX-only (no music) when no script is entered.</p>
                    </button>
                    {multiRefPresets.map(preset => (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={isPromptUpdating}
                        onClick={() => { chooseMultiRefPreset(preset.id); setShowFormatPresets(false); }}
                        className={`w-full px-3 py-2.5 text-left transition-colors cursor-pointer ${selectedMultiShotPreset === preset.id ? 'bg-[#c8f135]/10' : 'hover:bg-white/[0.05]'}`}
                      >
                        <p className={`text-xs font-medium ${selectedMultiShotPreset === preset.id ? 'text-[#c8f135]' : 'text-neutral-100'}`}>{preset.label}</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-400">{preset.description}</p>
                      </button>
                    ))}
                  </div>
                </DropUpPortal>
            </div>

            {/* Subtle Divider */}
            <div className="w-[1px] h-4 bg-white/[0.08] shrink-0 mx-0.5" />

            {/* From Script Shortcut */}
            {script && !isMultiRef && (
              <button
                type="button"
                onClick={() => setVideoPrompt(script.replace(/\[[^\]]+\]/g, '').replace(/HOOK:|PAYOFF:|Scene \d+:/gi, '').trim())}
                className="flex px-2.5 py-1.5 rounded-lg border border-white/[0.08] hover:border-white/20 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white transition-colors items-center gap-1.5 flex-shrink-0 text-[11px] font-medium cursor-pointer"
              >
                <FileText className="size-3 text-[#c8f135]" />
                <span>Script</span>
              </button>
            )}

            {/* AI Prompt Pill */}
            {splitScenes.length === 0 && (script || videoPrompt || productImg || productDetails) && (
              <button
                type="button"
                onClick={() => {
                  if (splitScenes.length > 0) {
                    generateSplitScenePrompt(activeSplitTab);
                  } else {
                    generateGeneralVideoPrompt();
                  }
                }}
                disabled={isGeneratingSplitPrompt || isGeneratingGeneralPrompt}
                className={`flex px-2.5 py-1.5 rounded-lg border transition-colors items-center gap-1.5 flex-shrink-0 text-[11px] font-medium cursor-pointer ${
                  (isGeneratingSplitPrompt || isGeneratingGeneralPrompt)
                    ? 'border-white/[0.08] bg-neutral-900 text-neutral-500 cursor-not-allowed'
                    : 'border-[#c8f135]/35 bg-[#c8f135]/10 text-[#c8f135] hover:bg-[#c8f135]/20'
                }`}
              >
                {(isGeneratingSplitPrompt || isGeneratingGeneralPrompt) ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Sparkles className="size-3" />
                )}
                <span>AI Prompt</span>
              </button>
            )}
            </>
            )}
          </div>
        </div>

        {/* Generate button */}
        <button
          type="button"
          onClick={
            isBrollMode
              ? () => generateVideo((localPrompt || videoPrompt || '').trim() || undefined, undefined, brollDuration)
              : (splitScenes.length > 0 || clipDurations.length > 1)
              ? generateAllSceneVideos
              : () => generateVideo((localPrompt || videoPrompt || '').trim() || undefined)
          }
          disabled={isGeneratingVideo || isPromptUpdating || isPlanningBroll || !hasVideoInput}
          className={`w-full sm:w-32 h-11 sm:h-auto rounded-2xl flex flex-row sm:flex-col items-center justify-center gap-2 sm:gap-1 transition-all shrink-0 px-3 py-2 cursor-pointer touch-manipulation active:scale-[0.98] disabled:cursor-not-allowed ${
            isGeneratingVideo
              ? 'bg-neutral-900 border border-[#c8f135]/40 text-[#c8f135]'
              : !hasVideoInput || isPromptUpdating || isPlanningBroll
              ? 'bg-neutral-800 text-neutral-500'
              : 'bg-[#c8f135] hover:bg-[#d8f85d] text-neutral-950 font-semibold'
          }`}
        >
          {isGeneratingVideo ? (
            <>
              <Loader2 className="size-4 shrink-0 animate-spin" />
              <span role="status" aria-live="polite" className="min-w-0 text-xs font-medium leading-tight text-center line-clamp-2">{videoProgressMsg || 'Creating UGC Ad'}</span>
            </>
          ) : (
            <>
              <span className="text-xs font-semibold text-center leading-tight">
                {isBrollMode
                  ? `Generate ${brollDuration}s B-Roll`
                  : `Generate ${totalScriptDurationSec}s Single Video`}
              </span>
              <span className="text-[11px] opacity-75 font-mono tabular-nums">
                ({isBrollMode ? getCurrentCost(false, brollDuration) : totalVideoCreditCost} Cr)
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
