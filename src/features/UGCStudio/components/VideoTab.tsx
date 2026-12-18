import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  ChevronDown,
  FileText,
  Sparkles,
  Loader2,
  Film,
  X,
  ImagePlus,
  ClipboardPaste,
  AlertTriangle,
  SlidersHorizontal,
  Mic,
  Upload,
} from 'lucide-react';
import { useUGC } from '../context/UGCContext';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import DropUpPortal from './DropUpPortal';
import { CAMERA_PRESETS, MULTI_SHOT_PRESETS, getCameraPreset } from '../constants/videoStyles';
import {
  parseUgcDurationSec,
  getUgcClipDurations,
  analyzeUgcScriptWordBudget,
} from '../utils/ugcConstants';

const STYLE_PRESET_ORDER = [
  'pov_product',
  'unboxing_hook',
  'asmr_skincare',
  'asmr_calm_sfx',
  'product_demo',
  'talking_testimonial',
  'skincare_routine',
  'lifestyle_product',
  'food_beverage_review',
  'fashion_styling',
  'fit_check',
  'texture_lab',
  'hero_showcase',
  'pack_order',
  'street_interview',
  'high_energy_hook',
  'location_showcase',
];

const ENGINE_OPTIONS = [
  { value: 'muse-video-2', label: 'Muse Pro', shortLabel: 'Muse Pro', badge: 'Pro · Best' },
  { value: 'omni-flash-1.2', label: 'Omni Flash 1.2', shortLabel: 'Omni Flash', badge: 'Good' },
  { value: 'magi-2', label: 'Magi 2', shortLabel: 'Magi 2', badge: 'Good' },
] as const;

export default function VideoTab() {
  const {
    isMobile,
    setMobileTab,
    setGalleryTab,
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
    setScriptDuration,
    characterImg,
    productImg,
    locationImg,
    productDetails,
    generateVideo,
    isGeneratingVideo,
    videoProgressMsg,
    getCurrentCost,
    splitScenes,
    setSplitScenes,
    activeSplitTab,
    generateAllSceneVideos,
    selectedMultiShotPreset,
    setSelectedMultiShotPreset,
    selectedCameraPreset,
    setSelectedCameraPreset,
    isGeneratingSplitPrompt,
    isGeneratingGeneralPrompt,
    generateGeneralVideoPrompt,
    attachedRefImage,
    setAttachedRefImage,
    attachedRefImages,
    setAttachedRefImages,
    voiceSampleName,
    setVoiceSampleFile,
    setVoiceSampleName,
    handleVoiceSampleUpload,
    showToast,
  } = useUGC();

  const effectiveEngine =
    videoGenMode === 'magi-2' || videoGenMode === 'omni-flash-1.2' || videoGenMode === 'omni-flash'
      ? (videoGenMode === 'omni-flash' ? 'omni-flash-1.2' : videoGenMode)
      : 'muse-video-2';

  const activeEngineMeta =
    ENGINE_OPTIONS.find((e) => e.value === effectiveEngine) || ENGINE_OPTIONS[0];

  const activeMaxRefs = effectiveEngine === 'muse-video-2' ? 20 : effectiveEngine === 'magi-2' ? 10 : 4;
  const baseSlotCount = [characterImg, productImg, locationImg].filter(Boolean).length;
  const combinedExtraRefs = Array.from(
    new Set([
      ...(attachedRefImage ? [attachedRefImage] : []),
      ...(attachedRefImages || []),
    ].filter(Boolean))
  );
  const totalGlobalRefs = baseSlotCount + combinedExtraRefs.length;
  const isPromptUpdating = isGeneratingSplitPrompt || isGeneratingGeneralPrompt;

  const totalScriptDurationSec = parseUgcDurationSec(scriptDuration, 15);
  const clipDurations = useMemo(
    () => getUgcClipDurations(totalScriptDurationSec, effectiveEngine),
    [totalScriptDurationSec, effectiveEngine]
  );
  const wordBudget = useMemo(
    () => analyzeUgcScriptWordBudget(script, totalScriptDurationSec),
    [script, totalScriptDurationSec]
  );

  const totalVideoCreditCost = clipDurations.reduce(
    (sum: number, sec: number) => sum + getCurrentCost(false, sec),
    0
  );

  const stylePresetBtnRef = useRef<HTMLButtonElement>(null);
  const cameraPresetBtnRef = useRef<HTMLButtonElement>(null);
  const settingsBtnRef = useRef<HTMLButtonElement>(null);
  const referenceInputRef = useRef<HTMLInputElement>(null);
  const voiceUploadInputRef = useRef<HTMLInputElement>(null);

  const [showCameraPresets, setShowCameraPresets] = useState(false);
  const [showStylePresets, setShowStylePresets] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [clonedVoices, setClonedVoices] = useState<Array<{ voice_id: string; name: string; preview_url?: string }>>([]);
  const [isLoadingClones, setIsLoadingClones] = useState(false);
  const [selectedCloneId, setSelectedCloneId] = useState<string>('');
  const [isApplyingClone, setIsApplyingClone] = useState(false);
  const [localPrompt, setLocalPrompt] = useState(videoPrompt || '');
  const isTypingRef = useRef(false);
  const debounceRef = useRef<any>(null);

  // Load user's saved cloned voices from "Your Voice" when Settings opens
  useEffect(() => {
    if (!showSettings || clonedVoices.length > 0 || isLoadingClones) return;
    let cancelled = false;
    setIsLoadingClones(true);
    fetch(getApiUrl('/api/elevenlabs/voices'))
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const list = Array.isArray(data.clonedVoices) ? data.clonedVoices : [];
        setClonedVoices(list);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoadingClones(false);
      });
    return () => { cancelled = true; };
  }, [showSettings]);

  const handleSelectClonedVoice = async (v: { voice_id: string; name: string; preview_url?: string }) => {
    if (!v.preview_url) {
      showToast?.('This cloned voice has no preview audio yet. Please upload a short voice clip below.', 'info');
      return;
    }
    setIsApplyingClone(true);
    try {
      const resp = await fetch(resolveUrl(v.preview_url));
      if (!resp.ok) throw new Error('Could not load cloned voice audio.');
      const blob = await resp.blob();
      const ext = (blob.type || '').includes('wav') ? 'wav' : 'mp3';
      const file = new File([blob], `${v.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.${ext}`, {
        type: blob.type || 'audio/mpeg',
      });
      setVoiceSampleFile(file);
      setVoiceSampleName(`${v.name} · ${v.voice_id.slice(0, 8)}`);
      setSelectedCloneId(v.voice_id);
      showToast?.(`Cloned voice "${v.name}" selected for your script.`, 'success');
    } catch {
      showToast?.('Could not fetch cloned voice sample. You can upload your voice clip directly below.', 'error');
    } finally {
      setIsApplyingClone(false);
    }
  };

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
    }, 500);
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
        prev.map((s, idx) => (idx === activeSplitTab ? { ...s, prompt: localPrompt } : s))
      );
    }
  };

  const handlePasteVideoPrompt = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim()) {
        const text = clip.trim();
        setLocalPrompt(text);
        setVideoPrompt(text);
        showToast?.('Prompt pasted from clipboard', 'success');
      } else {
        showToast?.('Clipboard is empty', 'info');
      }
    } catch {
      showToast?.('Tap inside the box and long-press to Paste', 'info');
    }
  };

  const selectedDirectorPreset = MULTI_SHOT_PRESETS.find((p) => p.id === selectedMultiShotPreset);
  const selectedCamera = getCameraPreset(selectedCameraPreset, false);
  const orderedStylePresets = useMemo(
    () =>
      MULTI_SHOT_PRESETS.filter((p) => p.id !== 'broll_montage').sort((a, b) => {
        const ia = STYLE_PRESET_ORDER.indexOf(a.id);
        const ib = STYLE_PRESET_ORDER.indexOf(b.id);
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      }),
    []
  );

  const cleanScriptPreview = useMemo(
    () =>
      (script || '')
        .replace(/\[\d+:\d+\s*[-–]\s*\d+:\d+\]/g, '')
        .replace(/\b(HOOK|PAYOFF|CTA|SCENE\s*\d*)\s*:/gi, '')
        .replace(/\s+/g, ' ')
        .trim(),
    [script]
  );

  const hasVideoInput = Boolean(
    script.trim() || localPrompt.trim() || videoPrompt.trim() || productImg || characterImg || productDetails.trim()
  );

  const handleGenerateClick = () => {
    // Immediately shift focus to the Gallery so the user sees the generating card right away
    setGalleryTab?.('video');
    if (isMobile) {
      setMobileTab?.('gallery');
    }

    const typedPrompt = (localPrompt || videoPrompt || '').trim();
    const styleDirective =
      selectedDirectorPreset && selectedMultiShotPreset !== 'auto'
        ? `UGC Style: ${selectedDirectorPreset.label} — ${selectedDirectorPreset.description}.`
        : '';
    const cameraDirective =
      selectedCamera && selectedCameraPreset !== 'auto'
        ? `Camera Flow: ${selectedCamera.label}. ${selectedCamera.instruction}`
        : '';

    const finalPrompt = [typedPrompt, styleDirective, cameraDirective]
      .filter(Boolean)
      .join(' ')
      .trim();

    if (clipDurations.length > 1 && splitScenes.length > 1) {
      void generateAllSceneVideos();
      return;
    }

    const rawClipDur = clipDurations[0] || totalScriptDurationSec;
    const safeClipDur =
      effectiveEngine === 'omni-flash-1.2'
        ? Math.min(15, Math.max(4, rawClipDur))
        : Math.min(30, Math.max(4, rawClipDur));

    void generateVideo(finalPrompt || undefined, undefined, safeClipDur);
  };

  return (
    <div className="px-2.5 sm:px-3 pt-2 pb-2.5 space-y-2 bg-neutral-900/40">
      {/* Hidden input for uploading user's own voice clip (triggered from Settings popover) */}
      <input
        ref={voiceUploadInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          setSelectedCloneId('');
          handleVoiceSampleUpload(e);
        }}
      />

      {/* Hidden input for optional Extra Ref (triggered from Settings popover) */}
      <input
        ref={referenceInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files || []);
          event.currentTarget.value = '';
          if (!files.length) return;
          const remaining = Math.max(0, activeMaxRefs - totalGlobalRefs);
          if (remaining <= 0) {
            showToast?.(`Maximum ${activeMaxRefs} reference images reached.`, 'info');
            return;
          }
          const newUrls = files.slice(0, remaining).map((f) => URL.createObjectURL(f));
          setAttachedRefImages((prev) => {
            const merged = Array.from(new Set([...(attachedRefImage ? [attachedRefImage] : []), ...prev, ...newUrls]));
            return merged.slice(0, Math.max(1, activeMaxRefs - baseSlotCount));
          });
          if (attachedRefImage) setAttachedRefImage(null);
        }}
      />

      {/* Live generation banner */}
      {isGeneratingVideo && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-xl border border-[#c8f135]/25 bg-[#c8f135]/[0.07] px-3 py-2 text-[#efffb1]"
        >
          <Loader2 className="size-3.5 shrink-0 animate-spin text-[#c8f135]" />
          <span className="min-w-0 text-xs font-medium leading-relaxed">
            {videoProgressMsg || 'Creating your UGC video...'}
          </span>
        </div>
      )}

      {/* Compact Script Preview & Word Budget Check inside Video tab */}
      {cleanScriptPreview && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-[11px] ${
            wordBudget.isOverBudget
              ? 'border-red-500/35 bg-red-500/10 text-red-100'
              : 'border-white/[0.07] bg-neutral-950/70 text-neutral-300'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {wordBudget.isOverBudget ? (
              <AlertTriangle className="size-3.5 text-red-400 shrink-0" />
            ) : (
              <FileText className="size-3 text-[#c8f135] shrink-0" />
            )}
            <span className="font-mono text-[10.5px] font-bold tabular-nums shrink-0 text-neutral-200">
              {wordBudget.wordCount}/{wordBudget.maxWords}w ({totalScriptDurationSec}s)
            </span>
            <span className="truncate text-neutral-400">“{cleanScriptPreview}”</span>
          </div>
          {wordBudget.isOverBudget && wordBudget.recommendedDurationSec > totalScriptDurationSec && (
            <button
              type="button"
              onClick={() => {
                setScriptDuration(`${wordBudget.recommendedDurationSec} seconds`);
                showToast?.(`Extended video length to ${wordBudget.recommendedDurationSec}s.`, 'success');
              }}
              className="rounded-lg bg-red-500/25 hover:bg-red-500/35 border border-red-400/40 px-2 py-0.5 text-[10.5px] font-bold text-red-100 cursor-pointer shrink-0"
            >
              +{wordBudget.recommendedDurationSec - totalScriptDurationSec}s ({wordBudget.recommendedDurationSec}s)
            </button>
          )}
        </div>
      )}

      {/* Main Row: Spacious Prompt Box + Right Action Column (Settings above Generate) */}
      <div className="flex flex-col sm:flex-row gap-2 items-stretch">
        <div className="flex-1 min-w-0 flex flex-col border border-white/[0.09] focus-within:border-[#c8f135]/50 rounded-2xl transition-colors bg-neutral-950 relative z-10">
          <div className="relative">
            <textarea
              value={localPrompt}
              onChange={handlePromptChange}
              onBlur={handlePromptBlur}
              rows={2}
              aria-busy={isPromptUpdating}
              className="w-full bg-transparent border-0 text-[16px] sm:text-xs text-neutral-100 placeholder:text-neutral-500 focus:outline-none resize-none leading-relaxed px-3 pt-2.5 pb-1.5 pr-16 min-h-[64px] font-sans rounded-t-2xl select-text touch-manipulation"
              placeholder={
                cleanScriptPreview
                  ? 'Optional visual direction (e.g. "holds product up near window light, smiles naturally")...'
                  : 'Describe what happens in your UGC video (or write a script in the Script tab)...'
              }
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
          </div>

          {/* Optional Extra Attached Reference Thumbnails (only shown if user attached extras) */}
          {combinedExtraRefs.length > 0 && (
            <div className="flex flex-wrap gap-2 items-center px-3 py-1.5 bg-white/[0.02] border-t border-white/[0.06]">
              <span className="text-[10.5px] font-semibold text-neutral-400">Extra Refs</span>
              {combinedExtraRefs.map((refUrl, idx) => (
                <div key={`${refUrl.slice(0, 32)}_${idx}`} className="relative group/att">
                  <img
                    src={resolveUrl(refUrl)}
                    alt={`Extra ref ${idx + 1}`}
                    className="size-8 rounded-lg object-cover border border-white/[0.15]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = (attachedRefImages || []).filter((r) => r !== refUrl);
                      setAttachedRefImages(next);
                      if (refUrl === attachedRefImage) setAttachedRefImage(null);
                    }}
                    aria-label="Remove extra reference"
                    className="absolute -top-1.5 -right-1.5 size-4 rounded-full bg-red-500 text-white flex items-center justify-center shadow-md cursor-pointer"
                  >
                    <X className="size-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Clean Bottom Toolbar: Style Preset · Camera Flow · Auto-Write (SELECT ONLY) */}
          <div
            className="flex items-center gap-1.5 px-2.5 py-2 border-t border-white/[0.07] bg-neutral-900/50 rounded-b-2xl overflow-x-auto no-scrollbar select-none"
            style={{ scrollbarWidth: 'none' }}
          >
            {/* Style Preset (Select Only — no auto-generation!) */}
            <div className="relative flex-shrink-0">
              <button
                ref={stylePresetBtnRef}
                type="button"
                onClick={() => setShowStylePresets((open) => !open)}
                className={`max-w-[175px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors text-[11px] font-medium cursor-pointer ${
                  showStylePresets
                    ? 'border-[#c8f135]/45 bg-[#c8f135]/10 text-[#c8f135]'
                    : 'border-white/[0.08] bg-neutral-900 text-neutral-200 hover:bg-neutral-800'
                }`}
              >
                <Sparkles className="size-3 shrink-0 text-[#c8f135]" />
                <span className="truncate">Style: {selectedDirectorPreset?.label || 'Auto'}</span>
                <ChevronDown className="size-3 shrink-0" />
              </button>
              <DropUpPortal
                triggerRef={stylePresetBtnRef}
                isOpen={showStylePresets}
                onClose={() => setShowStylePresets(false)}
                width={285}
              >
                <div className="px-3 py-2 border-b border-white/[0.08] bg-neutral-900">
                  <p className="text-xs font-semibold text-white">UGC Style Preset</p>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    Select your style, then tap Generate when ready.
                  </p>
                </div>
                <div className="max-h-64 overflow-y-auto py-1 custom-scrollbar">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMultiShotPreset('auto');
                      setShowStylePresets(false);
                    }}
                    className={`w-full px-3 py-2 text-left transition-colors cursor-pointer ${
                      selectedMultiShotPreset === 'auto' ? 'bg-[#c8f135]/10' : 'hover:bg-white/[0.05]'
                    }`}
                  >
                    <p className={`text-xs font-medium ${selectedMultiShotPreset === 'auto' ? 'text-[#c8f135]' : 'text-neutral-100'}`}>
                      Auto (Smart Match)
                    </p>
                    <p className="mt-0.5 text-[11px] text-neutral-400">Matches your product &amp; script naturally.</p>
                  </button>
                  {orderedStylePresets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setSelectedMultiShotPreset(preset.id);
                        setShowStylePresets(false);
                      }}
                      className={`w-full px-3 py-2 text-left transition-colors cursor-pointer ${
                        selectedMultiShotPreset === preset.id ? 'bg-[#c8f135]/10' : 'hover:bg-white/[0.05]'
                      }`}
                    >
                      <p className={`text-xs font-medium ${selectedMultiShotPreset === preset.id ? 'text-[#c8f135]' : 'text-neutral-100'}`}>
                        {preset.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-neutral-400 line-clamp-2">{preset.description}</p>
                    </button>
                  ))}
                </div>
              </DropUpPortal>
            </div>

            {/* Camera Flow (Select Only — no auto-generation!) */}
            <div className="relative flex-shrink-0">
              <button
                ref={cameraPresetBtnRef}
                type="button"
                onClick={() => setShowCameraPresets((open) => !open)}
                className={`max-w-[175px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors text-[11px] font-medium cursor-pointer ${
                  showCameraPresets
                    ? 'border-[#c8f135]/45 bg-[#c8f135]/10 text-[#c8f135]'
                    : 'border-white/[0.08] bg-neutral-900 text-neutral-200 hover:bg-neutral-800'
                }`}
              >
                <Film className="size-3 shrink-0" />
                <span className="truncate">Camera: {selectedCamera.label}</span>
                <ChevronDown className="size-3 shrink-0" />
              </button>
              <DropUpPortal
                triggerRef={cameraPresetBtnRef}
                isOpen={showCameraPresets}
                onClose={() => setShowCameraPresets(false)}
                width={285}
              >
                <div className="px-3 py-2 border-b border-white/[0.08] bg-neutral-900">
                  <p className="text-xs font-semibold text-white">Camera Flow</p>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    Pick a camera feel, then tap Generate.
                  </p>
                </div>
                <div className="max-h-64 overflow-y-auto py-1 custom-scrollbar">
                  {CAMERA_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setSelectedCameraPreset(preset.id);
                        setShowCameraPresets(false);
                      }}
                      className={`w-full px-3 py-2 text-left transition-colors cursor-pointer ${
                        selectedCameraPreset === preset.id ? 'bg-[#c8f135]/10' : 'hover:bg-white/[0.05]'
                      }`}
                    >
                      <p className={`text-xs font-medium ${selectedCameraPreset === preset.id ? 'text-[#c8f135]' : 'text-neutral-100'}`}>
                        {preset.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-neutral-400 line-clamp-2">{preset.description}</p>
                    </button>
                  ))}
                </div>
              </DropUpPortal>
            </div>

            {/* Settings (Engine + Aspect Ratio + Resolution + Extra Ref) — sits inline in the same single row */}
            <div className="relative flex-shrink-0">
              <button
                ref={settingsBtnRef}
                type="button"
                onClick={() => setShowSettings((open) => !open)}
                aria-label="Video engine and ratio settings"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer touch-manipulation ${
                  showSettings
                    ? 'border-[#c8f135]/50 bg-[#c8f135]/12 text-[#c8f135]'
                    : 'border-white/[0.08] bg-neutral-900 hover:bg-neutral-800 text-neutral-200'
                }`}
              >
                <SlidersHorizontal className="size-3 text-[#c8f135] shrink-0" />
                <span className="truncate">{activeEngineMeta.shortLabel}</span>
                <span className="text-neutral-500">·</span>
                <span className="font-mono text-[10.5px] text-neutral-300 shrink-0">{aspectRatio}</span>
                {voiceSampleName && <Mic className="size-3 text-[#c8f135] shrink-0" />}
                <ChevronDown className={`size-3 text-neutral-400 shrink-0 transition-transform ${showSettings ? 'rotate-180 text-[#c8f135]' : ''}`} />
              </button>

              <DropUpPortal
                triggerRef={settingsBtnRef}
                isOpen={showSettings}
                onClose={() => setShowSettings(false)}
                width={255}
              >
                <div className="p-3 space-y-3 bg-neutral-950">
                  {/* Video Engine */}
                  <div className="space-y-1.5">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-neutral-400">
                      Video Engine
                    </p>
                    <div className="space-y-1">
                      {ENGINE_OPTIONS.map((opt) => {
                        const active = effectiveEngine === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setVideoGenMode(opt.value as any)}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                              active
                                ? 'border-[#c8f135]/50 bg-[#c8f135]/12 text-[#c8f135]'
                                : 'border-white/[0.07] bg-neutral-900/70 text-neutral-200 hover:bg-neutral-800'
                            }`}
                          >
                            <span>{opt.label}</span>
                            <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${active ? 'bg-[#c8f135] text-black font-bold' : 'bg-white/[0.06] text-neutral-400'}`}>
                              {opt.badge}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Aspect Ratio */}
                  <div className="space-y-1.5">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-neutral-400">
                      Aspect Ratio
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['9:16', '16:9', '1:1'] as const).map((ratio) => {
                        const active = aspectRatio === ratio;
                        return (
                          <button
                            key={ratio}
                            type="button"
                            onClick={() => setAspectRatio(ratio as any)}
                            className={`py-1.5 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'border-[#c8f135]/60 bg-[#c8f135] text-neutral-950'
                                : 'border-white/[0.08] bg-neutral-900 text-neutral-300 hover:bg-neutral-800'
                            }`}
                          >
                            {ratio}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Resolution (only when engine supports 720p/1080p toggle) */}
                  {effectiveEngine !== 'muse-video-2' && (
                    <div className="space-y-1.5">
                      <p className="text-[10.5px] font-bold uppercase tracking-wider text-neutral-400">
                        Resolution
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['720p', '1080p'] as const).map((res) => {
                          const active = videoResolution === res;
                          return (
                            <button
                              key={res}
                              type="button"
                              onClick={() => setVideoResolution(res as any)}
                              className={`py-1.5 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer ${
                                active
                                  ? 'border-[#c8f135]/60 bg-[#c8f135] text-neutral-950'
                                  : 'border-white/[0.08] bg-neutral-900 text-neutral-300 hover:bg-neutral-800'
                              }`}
                            >
                              {res}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Cloned / Your Own Voice (sent as @Audio1 so Muse Pro speaks your script in that voice) */}
                  <div className="space-y-1.5 pt-1 border-t border-white/[0.07]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10.5px] font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1">
                        <Mic className="size-3 text-[#c8f135]" />
                        <span>Cloned Voice</span>
                      </p>
                      {voiceSampleName && (
                        <button
                          type="button"
                          onClick={() => {
                            setVoiceSampleFile(null);
                            setVoiceSampleName(null);
                            setSelectedCloneId('');
                          }}
                          className="text-[10px] font-semibold text-red-400 hover:text-red-300 cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {voiceSampleName && (
                      <div className="flex items-center justify-between gap-1.5 rounded-lg border border-[#c8f135]/35 bg-[#c8f135]/10 px-2 py-1 text-[11px] text-[#efffb1]">
                        <span className="truncate font-medium">{voiceSampleName}</span>
                        <span className="text-[9.5px] font-mono uppercase text-[#c8f135] shrink-0">Active</span>
                      </div>
                    )}

                    {/* Saved cloned voices from Your Voice section */}
                    {isLoadingClones ? (
                      <div className="flex items-center gap-1.5 text-[11px] text-neutral-400 py-1">
                        <Loader2 className="size-3 animate-spin" />
                        <span>Loading your cloned voices...</span>
                      </div>
                    ) : clonedVoices.length > 0 ? (
                      <div className="max-h-28 overflow-y-auto space-y-1 custom-scrollbar">
                        {clonedVoices.map((v) => {
                          const isSelected = selectedCloneId === v.voice_id;
                          return (
                            <button
                              key={v.voice_id}
                              type="button"
                              disabled={isApplyingClone}
                              onClick={() => void handleSelectClonedVoice(v)}
                              className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                                isSelected
                                  ? 'border-[#c8f135]/50 bg-[#c8f135]/12 text-[#c8f135]'
                                  : 'border-white/[0.07] bg-neutral-900/70 text-neutral-200 hover:bg-neutral-800'
                              }`}
                            >
                              <span className="text-[11px] font-medium truncate">{v.name}</span>
                              <span className="text-[9.5px] font-mono text-neutral-400 shrink-0">
                                ID: {v.voice_id.slice(0, 8)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : null}

                    {/* Upload your own voice clip directly */}
                    <button
                      type="button"
                      onClick={() => voiceUploadInputRef.current?.click()}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-white/[0.09] bg-neutral-900 hover:bg-neutral-800 text-[11px] font-medium text-neutral-200 cursor-pointer transition-colors"
                    >
                      <Upload className="size-3 text-[#c8f135]" />
                      <span>{voiceSampleName ? 'Upload Different Voice' : 'Upload Your Own Voice'}</span>
                    </button>
                  </div>

                  {/* Optional Extra Reference Upload */}
                  <div className="pt-1 border-t border-white/[0.07]">
                    <button
                      type="button"
                      onClick={() => {
                        setShowSettings(false);
                        referenceInputRef.current?.click();
                      }}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-white/[0.09] bg-neutral-900 hover:bg-neutral-800 text-[11px] font-medium text-neutral-200 cursor-pointer transition-colors"
                    >
                      <ImagePlus className="size-3.5 text-[#c8f135]" />
                      <span>Add Extra Reference ({totalGlobalRefs}/{activeMaxRefs})</span>
                    </button>
                  </div>
                </div>
              </DropUpPortal>
            </div>

            {/* Optional AI Prompt Polish button (manual trigger only) */}
            {(script || productImg || productDetails) && (
              <button
                type="button"
                onClick={() => void generateGeneralVideoPrompt()}
                disabled={isPromptUpdating}
                title="Write a detailed AI video prompt from your script & assets"
                className="ml-auto flex px-2.5 py-1.5 rounded-lg border border-white/[0.08] bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-[#c8f135] transition-colors items-center gap-1 flex-shrink-0 text-[11px] font-medium cursor-pointer disabled:opacity-40"
              >
                {isPromptUpdating ? <Loader2 className="size-3 animate-spin" /> : <Sparkles className="size-3" />}
                <span>Auto-Write</span>
              </button>
            )}
          </div>
        </div>

        {/* Standalone Generate Button */}
        <button
          data-zl-action="generate"
          type="button"
          onClick={handleGenerateClick}
          disabled={isGeneratingVideo || isPromptUpdating || !hasVideoInput}
          className={`w-full sm:w-36 h-11 sm:h-auto rounded-2xl flex flex-row sm:flex-col items-center justify-center gap-2 sm:gap-0.5 transition-all shrink-0 px-3 py-2 cursor-pointer touch-manipulation active:scale-[0.98] disabled:cursor-not-allowed ${
            isGeneratingVideo
              ? 'bg-neutral-900 border border-[#c8f135]/40 text-[#c8f135]'
              : !hasVideoInput || isPromptUpdating
                ? 'bg-neutral-800 text-neutral-500'
                : 'bg-[#c8f135] hover:bg-[#d8f85d] text-neutral-950 font-semibold shadow-[0_3px_0_#6E8B10]'
          }`}
        >
          {isGeneratingVideo ? (
            <>
              <Loader2 className="size-4 shrink-0 animate-spin" />
              <span className="min-w-0 text-xs font-medium leading-tight text-center line-clamp-2">
                {videoProgressMsg || 'Creating Video'}
              </span>
            </>
          ) : (
            <>
              <span className="text-xs font-extrabold text-center leading-tight">
                Generate {totalScriptDurationSec}s Video
              </span>
              <span className="text-[11px] opacity-75 font-mono tabular-nums">
                ({totalVideoCreditCost} Cr)
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
