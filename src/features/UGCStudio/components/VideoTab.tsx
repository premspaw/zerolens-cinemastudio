import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Layout, FileText, Sparkles, Loader2, Film, X, ImagePlus, ClipboardPaste } from 'lucide-react';
import { useUGC } from '../context/UGCContext';
import { resolveUrl } from '../../../config/apiConfig';
import DropUpPortal from './DropUpPortal';
import { Dropdown } from './Dropdown';
import { CAMERA_PRESETS, MULTI_SHOT_PRESETS, getCameraPreset } from '../constants/videoStyles';
import { parseUgcDurationSec, getUgcClipDurations } from '../utils/ugcConstants';
import SplitSceneRefImages from './splitScenes/SplitSceneRefImages';

const MULTI_REF_PRESET_ORDER = [
  'talking_testimonial', 'product_demo', 'unboxing_hook', 'skincare_routine',
  'lifestyle_product', 'food_beverage_review', 'fashion_styling',
  'street_interview', 'high_energy_hook', 'location_showcase', 'broll_montage',
];

export default function VideoTab() {
  const {
    activeTab,
    isMobile,
    videoPrompt,
    setVideoPrompt,
    videoResolution,
    setVideoResolution,
    aspectRatio,
    setAspectRatio,
    script,
    scriptDuration,
    productDetails,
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
  const referenceInputRef = useRef<HTMLInputElement>(null);
  const [showCameraPresets, setShowCameraPresets] = useState(false);
  const [showFormatPresets, setShowFormatPresets] = useState(false);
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
    if (isMultiRef === multiRef) return;
    setVideoOutputMode(multiRef ? 'multi-ref' : 'normal');
    if (splitScenes.length > 0) void generateAllSplitPrompts(splitScenes, multiRef);
  };

  const chooseMultiRefPreset = (presetId: string) => {
    setSelectedMultiShotPreset(presetId);
    setSplitScenes((prev: any[]) => prev.map(scene => ({ ...scene, promptMode: false })));
    if (splitScenes.length > 0) void generateAllSplitPrompts(splitScenes, isMultiRef, presetId, selectedCameraPreset);
  };

  const updateActiveSceneRefs = (update: (refs: string[]) => string[]) => {
    setSplitScenes((prev: any[]) => prev.map((scene, index) => {
      if (index !== activeSplitTab) return scene;
      const refs = scene.refImages || (scene.refImage ? [scene.refImage] : []);
      return { ...scene, refImages: update(refs).slice(0, 1) };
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

  const hasVideoInput = Boolean(script.trim() || localPrompt.trim() || videoPrompt.trim());

  return (
    <div className="px-2.5 sm:px-3 pt-2 sm:pt-2.5 pb-2 sm:pb-2.5 space-y-2 sm:space-y-2.5 bg-neutral-900/40">
      {isGeneratingVideo && !isMultiRef && (
        <div role="status" aria-live="polite" className="flex items-center gap-2.5 rounded-xl border border-[#c8f135]/25 bg-[#c8f135]/[0.07] px-3 py-2 text-[#efffb1]">
          <Loader2 className="size-3.5 shrink-0 animate-spin text-[#c8f135]" />
          <span className="min-w-0 text-xs font-medium leading-relaxed">{videoProgressMsg || 'Preparing your video'}</span>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex items-center rounded-xl border border-white/[0.08] bg-neutral-950 p-1">
          <button type="button" onClick={() => selectVideoMode(false)} aria-pressed={!isMultiRef} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${!isMultiRef ? 'bg-white text-neutral-950 font-semibold' : 'text-neutral-400 hover:text-white'}`}>Single Clip ({clipDurations[0]}s)</button>
          <button type="button" onClick={() => selectVideoMode(true)} aria-pressed={isMultiRef} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${isMultiRef ? 'bg-white text-neutral-950 font-semibold' : 'text-neutral-400 hover:text-white'}`}>Multi-Ref Ad</button>
        </div>
        {isMultiRef && splitScenes.length > 0 && (
          <div className="flex items-center gap-1.5 rounded-lg border border-cyan-400/25 bg-cyan-400/[0.07] px-2 py-1">
            <span className="whitespace-nowrap text-[10px] font-medium tabular-nums text-cyan-200">Scene {activeSplitTab + 1} ({activeClipDurationSec}s)</span>
            <SplitSceneRefImages
              refImages={splitScenes[activeSplitTab]?.refImages || []}
              onRemoveRefImage={(refUrl) => updateActiveSceneRefs(refs => refs.filter(ref => ref !== refUrl))}
              onAddRefImage={(dataUrl) => updateActiveSceneRefs(() => [dataUrl])}
            />
            <span className="sr-only">Image 4 guides a scene-specific product detail, pose, prop, or staging.</span>
          </div>
        )}
        {!isMultiRef && (
          <>
            <input ref={referenceInputRef} type="file" accept="image/*" className="hidden" onChange={event => {
              const file = event.target.files?.[0];
              if (file) setStartReference(URL.createObjectURL(file));
              event.currentTarget.value = '';
            }} />
            <button type="button" onClick={() => referenceInputRef.current?.click()} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/[0.08] bg-neutral-900 text-[11px] font-medium text-neutral-300 hover:text-white hover:border-white/20 transition-colors cursor-pointer">
              <ImagePlus className="size-3.5" /> {attachedRefImage ? 'Update Ref' : 'Add Reference'}
            </button>
            {attachedRefImage && (
              <div className="relative group/ref">
                <img src={resolveUrl(attachedRefImage)} alt="Video visual reference" className="size-8 rounded-lg object-cover border border-[#c8f135]/45" />
                <button
                  type="button"
                  onClick={() => setStartReference('')}
                  aria-label="Remove reference image"
                  className="absolute -top-1.5 -right-1.5 size-4 rounded-full bg-red-500 text-white flex items-center justify-center opacity-100 md:opacity-0 md:group-hover/ref:opacity-100 transition-opacity cursor-pointer"
                >
                  <X className="size-2.5" />
                </button>
              </div>
            )}
          </>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          <span className="text-[11px] font-medium text-neutral-400">Output</span>
          <Dropdown
            ariaLabel="Video Resolution"
            value={videoResolution}
            direction="up"
            menuWidth={140}
            className="w-[88px] shrink-0"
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

          {/* Attached Reference Images Row */}
          {(() => {
            const refs = isMultiRef && splitScenes.length > 0
              ? (splitScenes[activeSplitTab]?.refImages || (splitScenes[activeSplitTab]?.refImage ? [splitScenes[activeSplitTab].refImage] : []))
              : attachedRefImages;

            if (isMultiRef || !refs || refs.length === 0) return null;

            return (
              <div className="flex flex-wrap gap-2 items-center px-3 py-1.5 bg-white/[0.02] border-t border-white/[0.06]">
                <span className="text-[11px] font-medium tabular-nums text-neutral-400 mr-1">Refs ({refs.length}/3):</span>
                {refs.map((refUrl, idx) => (
                  <div key={refUrl} className="relative group/att">
                    <img
                      src={resolveUrl(refUrl)}
                      alt={`ref-${idx}`}
                      className="size-10 rounded-lg object-cover border border-[#c8f135]/30"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (splitScenes.length > 0) {
                          setSplitScenes((prev: any[]) =>
                            prev.map((s, i) => {
                              if (i !== activeSplitTab) return s;
                              const updatedRefs = (s.refImages || []).filter((r: string) => r !== refUrl);
                              return { ...s, refImage: updatedRefs[0] || null, refImages: updatedRefs };
                            })
                          );
                        } else {
                          setAttachedRefImages(prev => prev.filter((_, i) => i !== idx));
                        }
                      }}
                      aria-label="Remove reference image"
                      className="absolute -top-1.5 -right-1.5 size-4 rounded-full bg-red-500 text-white flex items-center justify-center opacity-100 md:opacity-0 md:group-hover/att:opacity-100 transition-opacity shadow-md cursor-pointer"
                    >
                      <X className="size-2.5" />
                    </button>
                  </div>
                ))}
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
                        else if (script.trim() || videoPrompt.trim()) void generateGeneralVideoPrompt(undefined, preset.id);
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
                  <span className="truncate">Demo: {selectedDirectorPreset?.label || 'Auto Demo'}</span>
                  <ChevronDown className="size-3 shrink-0" />
                </button>
                <DropUpPortal
                  triggerRef={multiRefPresetsBtnRef}
                  isOpen={showFormatPresets}
                  onClose={() => setShowFormatPresets(false)}
                  width={290}
                >
                  <div className="px-3 py-2.5 border-b border-white/[0.08] bg-neutral-900">
                    <p className="text-xs font-semibold text-white">Product Demo Style</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">Chooses what the creator does with the product.</p>
                  </div>
                  <div className="max-h-72 overflow-y-auto py-1 custom-scrollbar">
                    <button
                      type="button"
                      disabled={isPromptUpdating}
                      onClick={() => { chooseMultiRefPreset('auto'); setShowFormatPresets(false); }}
                      className={`w-full px-3 py-2.5 text-left transition-colors cursor-pointer ${selectedMultiShotPreset === 'auto' ? 'bg-[#c8f135]/10' : 'hover:bg-white/[0.05]'}`}
                    >
                      <p className={`text-xs font-medium ${selectedMultiShotPreset === 'auto' ? 'text-[#c8f135]' : 'text-neutral-100'}`}>Auto Product Demo</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-400">Picks a fitting action, such as unboxing, review, or routine.</p>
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

            {/* Presets Dropdown */}
            {!isMultiRef && (() => {
              const prod = productDetails ? productDetails.substring(0, 60) : 'the product';
              const PROMPT_CHIPS = [
                { label: 'Hook', prompt: `POV: I've been using ${prod} every day for 30 days. Here's what happened — close-up creator face reacting with genuine surprise, natural home lighting, UGC phone video style.` },
                { label: 'Reveal', prompt: `Slow unboxing reveal of ${prod} — hands carefully pulling tissue paper, product emerges from box. Overhead POV shot, warm natural light, satisfying reveal moment.` },
                { label: 'Shoe Unbox', prompt: `A creator opens a shoe box on their lap, lifts out ${prod}, turns it slowly to show its shape, material, stitching and sole, then tries it on. Authentic handheld phone UGC, natural room light, excited but believable reaction.` },
                { label: 'Wear Test', prompt: `The creator puts on ${prod}, takes a few natural steps, shows the fit from a mirror angle and shares a genuine comfort reaction. Everyday room or doorway, handheld smartphone UGC, no staged commercial moves.` },
                { label: 'Product Detail', prompt: `Close handheld phone details of ${prod}: texture, stitching, shape and useful features, then the creator brings it into frame and explains the benefit naturally. Authentic home light and real UGC pacing.` },
                { label: 'Selfie', prompt: `Creator taking a mirror selfie with ${prod}, holding it up proudly. Casual bedroom background, natural light, authentic UGC style, phone visible in reflection.` },
                { label: 'Talking', prompt: `Creator talking directly to camera about ${prod}: "This literally changed my routine." Close-up face shot, relatable tone, natural home background, UGC style.` },
                { label: 'Routine', prompt: `Morning routine: creator using ${prod} in bathroom, natural window light, steam visible, authentic skincare/wellness vibe, phone-shot documentary style.` },
                { label: 'Detail', prompt: `Extreme close-up macro shot of ${prod} texture and details — hands slowly turning it, showing every feature. Studio-quality natural light, product-hero shot.` },
                { label: 'Energy', prompt: `High-energy fast-cut: creator grabs ${prod}, uses it, shows result — 3 quick 2-second cuts. Bold natural light, dynamic handheld motion, excited reaction.` },
                { label: 'Before / After', prompt: `Split moment — creator's face before using ${prod} (tired/skeptical), then after (glowing/happy). Close-up emotional transition, natural lighting.` },
                { label: 'On the Go', prompt: `Creator walking outside, holds ${prod} up to camera while talking: "I bring this everywhere with me." Handheld vlog style, outdoor daylight, UGC authentic feel.` },
                { label: 'Gift', prompt: `Creator receives ${prod} as a gift, opens it excitedly — genuine surprise reaction, wrapping paper everywhere, warm home lighting, relatable UGC moment.` },
                { label: 'Tutorial', prompt: `Step-by-step tutorial: creator demonstrates how to use ${prod}, pointing at it clearly. "Step 1... Step 2..." format, educational framing, natural light.` },
                { label: 'Results', prompt: `Creator shows results of using ${prod}: "After 2 weeks, look at this difference." Shows evidence confidently. Close-up product, creator reaction, UGC testimonial style.` },
                { label: 'Secret', prompt: `Creator whispers to camera: "Nobody talks about this but ${prod} is literally the best kept secret." Close-up conspiratorial tone, dark cozy background, intimate UGC vibe.` },
                { label: 'Lifestyle', prompt: `Aspirational lifestyle shot: creator using ${prod} in a beautiful natural setting — morning coffee setup, golden hour light, relaxed aesthetic, premium UGC feel.` },
              ];
              return (
                <div className="relative flex-shrink-0">
                  <button
                    ref={presetsBtnRef}
                    type="button"
                    onClick={() => setShowPromptDropdown(!showPromptDropdown)}
                    className={`px-2.5 py-1.5 rounded-lg border transition-colors flex items-center gap-1.5 flex-shrink-0 text-[11px] font-medium cursor-pointer ${
                      showPromptDropdown
                        ? 'border-[#c8f135]/40 bg-[#c8f135]/10 text-[#c8f135]'
                        : 'border-white/[0.08] bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white'
                    }`}
                  >
                    <Sparkles className="size-3" />
                    <span>Presets</span>
                    <ChevronDown className={`size-3 transition-transform duration-200 ${showPromptDropdown ? 'rotate-180' : ''}`} />
                  </button>

                  <DropUpPortal
                    triggerRef={presetsBtnRef}
                    isOpen={showPromptDropdown}
                    onClose={() => setShowPromptDropdown(false)}
                    width={240}
                  >
                    <div className="px-3 py-2 border-b border-white/[0.07] flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-neutral-300">Prebuilt Prompts</span>
                    </div>
                    <div className="max-h-64 overflow-y-auto py-1 custom-scrollbar">
                      {PROMPT_CHIPS.map(chip => (
                        <button
                          key={chip.label}
                          type="button"
                          onClick={() => { setVideoPrompt(chip.prompt); if (splitScenes.length > 0) setSplitScenes((prev: any[]) => prev.map((scene, index) => index === activeSplitTab ? { ...scene, prompt: chip.prompt, promptMode: isMultiRef } : scene)); setShowPromptDropdown(false); }}
                          className="w-full flex flex-col px-3 py-2 text-left hover:bg-[#c8f135]/10 transition-colors group cursor-pointer"
                        >
                          <p className="text-xs font-medium text-neutral-100 group-hover:text-[#c8f135] transition-colors">{chip.label}</p>
                          <p className="text-[11px] text-neutral-400 leading-snug truncate">{chip.prompt.substring(0, 56)}</p>
                        </button>
                      ))}
                    </div>
                  </DropUpPortal>
                </div>
              );
            })()}

            {/* AI Prompt Pill */}
            {splitScenes.length === 0 && (script || videoPrompt) && (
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

            {/* Template Pill */}
            {splitScenes.length === 0 && (
              <button
                type="button"
                onClick={() => setShowTemplates(true)}
                className="flex px-2.5 py-1.5 rounded-lg border border-white/[0.08] hover:border-white/20 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white transition-colors items-center gap-1.5 flex-shrink-0 text-[11px] font-medium cursor-pointer"
              >
                <Layout className="size-3" />
                <span>Template</span>
              </button>
            )}
          </div>
        </div>

        {/* Generate button */}
        <button
          type="button"
          onClick={
            splitScenes.length > 0
              ? generateAllSceneVideos
              : () => generateVideo((localPrompt || videoPrompt || '').trim() || undefined)
          }
          disabled={isGeneratingVideo || isPromptUpdating || !hasVideoInput}
          className={`w-full sm:w-32 h-11 sm:h-auto rounded-2xl flex flex-row sm:flex-col items-center justify-center gap-2 sm:gap-1 transition-all shrink-0 px-3 py-2 cursor-pointer touch-manipulation active:scale-[0.98] disabled:cursor-not-allowed ${
            isGeneratingVideo
              ? 'bg-neutral-900 border border-[#c8f135]/40 text-[#c8f135]'
              : !hasVideoInput || isPromptUpdating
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
                {`Generate ${totalScriptDurationSec}s Single Video`}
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
