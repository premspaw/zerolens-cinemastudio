import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Layout, FileText, Sparkles, Loader2, Film, X, ImagePlus } from 'lucide-react';
import { useUGC } from '../context/UGCContext';
import { resolveUrl } from '../../../config/apiConfig';
import DropUpPortal from './DropUpPortal';
import { CAMERA_PRESETS, MULTI_SHOT_PRESETS, getCameraPreset } from '../constants/videoStyles';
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
  } = useUGC();
  const isMultiRef = videoOutputMode === 'multi-ref';
  const isPromptUpdating = isGeneratingSplitPrompt || isGeneratingGeneralPrompt;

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

  return (
    <div className="px-3 pt-2.5 pb-2.5 space-y-2.5 bg-gradient-to-b from-[#101720]/70 to-transparent">
      {isGeneratingVideo && !isMultiRef && (
        <div role="status" aria-live="polite" className="flex items-center gap-3 rounded-xl border border-[#c8f135]/25 bg-[#c8f135]/[0.06] px-3.5 py-2.5 text-[#efffb1]">
          <Loader2 size={14} className="shrink-0 animate-spin text-[#c8f135]" />
          <span className="min-w-0 text-[10px] font-semibold leading-relaxed">{videoProgressMsg || 'Preparing your video…'}</span>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex items-center rounded-xl border border-white/[0.12] bg-[#0a0f15] p-1 shadow-inner shadow-black/30">
          <button type="button" onClick={() => selectVideoMode(false)} aria-pressed={!isMultiRef} className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${!isMultiRef ? 'bg-[#c8f135]/[0.14] text-[#c8f135] ring-1 ring-[#c8f135]/25 shadow-sm' : 'text-slate-400 hover:text-white'}`}>Single Clip · 15 sec</button>
          <button type="button" onClick={() => selectVideoMode(true)} aria-pressed={isMultiRef} className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${isMultiRef ? 'bg-[#c8f135]/[0.14] text-[#c8f135] ring-1 ring-[#c8f135]/25 shadow-sm' : 'text-slate-400 hover:text-white'}`}>Multi-Ref Ad · Full</button>
        </div>
        {isMultiRef && splitScenes.length > 0 && (
          <div className="flex items-center gap-1.5 rounded-lg border border-cyan-300/25 bg-cyan-300/[0.07] px-1.5 py-1">
            <span className="whitespace-nowrap text-[8px] font-black uppercase tracking-wider text-cyan-100/80">Scene {activeSplitTab + 1} · 15s</span>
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
            <button type="button" onClick={() => referenceInputRef.current?.click()} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.12] bg-white/[0.035] text-[8px] font-bold uppercase tracking-wider text-slate-300 hover:text-[#c8f135] hover:border-[#c8f135]/40 transition-colors">
              <ImagePlus size={11} /> {attachedRefImage ? 'Update Reference' : 'Add Reference Image'}
            </button>
            {attachedRefImage && (
              <div className="relative group/ref">
                <img src={resolveUrl(attachedRefImage)} alt="Video visual reference" className="w-9 h-9 rounded-lg object-cover border border-[#c8f135]/45 ring-2 ring-[#c8f135]/10" />
                <button type="button" onClick={() => setStartReference('')} title="Remove reference image" className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover/ref:opacity-100"><X size={9} /></button>
              </div>
            )}
          </>
        )}
        <div className="ml-auto flex items-center gap-2">
          <label className="text-[8px] font-bold uppercase tracking-wider text-white/35">Output</label>
          <select value={videoResolution} onChange={event => setVideoResolution(event.target.value as any)} className="bg-[#101720] border border-white/[0.14] rounded-lg px-2.5 py-1.5 text-[9px] font-bold text-slate-100 outline-none focus:border-[#c8f135]/50">
            <option value="720p" className="bg-[#0c0c0c] text-white">720p HD</option>
            <option value="1080p" className="bg-[#0c0c0c] text-white">1080p</option>
          </select>
        </div>
      </div>

      {/* Chat box + Generate button */}
      <div className="flex flex-col sm:flex-row gap-1.5 items-stretch">

        {/* Professional Chat Input */}
        <div className="flex-1 flex flex-col border border-white/[0.12] focus-within:border-[#c8f135]/45 rounded-2xl transition-all duration-200 bg-[#0b1016] shadow-inner shadow-black/20 relative z-10">
          {/* Textarea */}
          <div className="relative">
            <textarea
              value={localPrompt}
              onChange={handlePromptChange}
              onBlur={handlePromptBlur}
              rows={2}
              aria-busy={isPromptUpdating}
              className="w-full bg-transparent border-0 text-[11px] text-slate-100 placeholder-slate-500 focus:outline-none resize-none leading-relaxed px-3.5 pt-2.5 pb-1 min-h-[58px] font-sans rounded-t-2xl"
              placeholder="Describe the scene, creator action, and product details…"
            />
            {isPromptUpdating && (
              <div role="status" aria-live="polite" className="absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-t-2xl border border-[#c8f135]/20 bg-[#080d12]/85 text-[9px] font-bold uppercase tracking-wider text-[#eaff9d] backdrop-blur-sm">
                <Loader2 size={13} className="animate-spin text-[#c8f135]" />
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
              <div className="flex flex-wrap gap-1.5 items-center px-2.5 py-1 bg-white/[0.01] border-t border-white/[0.04]">
                <span className="text-[7.5px] font-black uppercase tracking-wider text-white/30 mr-1">Refs ({refs.length}/3):</span>
                {refs.map((refUrl, idx) => (
                  <div key={refUrl} className="relative group/att">
                    <img
                      src={resolveUrl(refUrl)}
                      alt={`ref-${idx}`}
                      className="w-10 h-10 rounded-lg object-cover border border-[#c8f135]/30 shadow-md"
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
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500/90 text-white flex items-center justify-center opacity-0 group-hover/att:opacity-100 transition-opacity shadow-lg"
                    >
                      <X size={8} />
                    </button>
                  </div>
                ))}
              </div>
            );
          })()}

          {/* Bottom Toolbar inside Chat Box */}
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 border-t border-white/[0.10] bg-white/[0.025] rounded-b-2xl overflow-x-auto no-scrollbar select-none" style={{ scrollbarWidth: 'none' }}>
            {/* Aspect Ratio Pill */}
            {!(isMobile && activeTab === 'ugc') && <div className="relative flex-shrink-0">
              <select
                value={aspectRatio}
                onChange={e => setAspectRatio(e.target.value as any)}
                className="appearance-none bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/20 rounded-lg pl-5 pr-4 py-1 text-[8.5px] font-bold uppercase tracking-wider text-white/60 hover:text-white cursor-pointer transition-all font-sans"
              >
                <option value="9:16" className="bg-[#0c0c0c] text-white">9:16</option>
                <option value="16:9" className="bg-[#0c0c0c] text-white">16:9</option>
                <option value="1:1" className="bg-[#0c0c0c] text-white">1:1</option>
              </select>
              <Layout size={8} className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[#c8f135] pointer-events-none" />
              <ChevronDown size={8} className="absolute right-1 top-1/2 -translate-y-1/2 text-white/30 pointer-events-none" />
            </div>}

            <div className="relative flex-shrink-0">
              <button
                ref={cameraPresetsBtnRef}
                type="button"
                onClick={() => setShowCameraPresets(open => !open)}
                disabled={isPromptUpdating}
                aria-label="Choose a camera treatment preset"
                className={`max-w-[190px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-all text-[9px] font-extrabold uppercase tracking-wider shadow-sm ${
                  showCameraPresets
                    ? 'border-amber-200/70 bg-amber-200/20 text-amber-50'
                    : 'border-amber-200/35 bg-amber-200/[0.07] text-amber-50/85 hover:border-amber-100/70 hover:bg-amber-200/15'
                }`}
              >
                <Film size={9} className="shrink-0" />
                  <span className="truncate">Camera: {selectedCamera.label}</span>
                {isPromptUpdating ? <Loader2 size={9} className="shrink-0 animate-spin" /> : <ChevronDown size={8} className="shrink-0" />}
              </button>
              <DropUpPortal
                triggerRef={cameraPresetsBtnRef}
                isOpen={showCameraPresets}
                onClose={() => setShowCameraPresets(false)}
                width={300}
              >
                <div className="px-3 py-2.5 border-b border-amber-100/15 bg-amber-200/[0.07]">
                  <p className="text-[9px] font-black uppercase tracking-[0.16em] text-amber-50">Camera &amp; edit style</p>
                  <p className="mt-1 text-[9px] leading-relaxed text-slate-200/85">Controls camera movement, framing, cuts, and pacing. It does not choose the product demo action.</p>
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
                      className={`w-full px-3 py-2.5 text-left transition-colors ${selectedCameraPreset === preset.id ? 'bg-amber-300/15' : 'hover:bg-white/[0.07]'}`}
                    >
                      <p className={`text-[10px] font-black uppercase tracking-wider ${selectedCameraPreset === preset.id ? 'text-amber-100' : 'text-slate-100'}`}>{preset.label}</p>
                      <p className="mt-1 text-[9px] leading-relaxed text-slate-300">{preset.description}</p>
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
                  className={`max-w-[210px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-all text-[9px] font-extrabold uppercase tracking-wider shadow-sm ${
                    showFormatPresets
                      ? 'border-cyan-200/70 bg-cyan-200/20 text-cyan-50'
                      : 'border-cyan-200/45 bg-gradient-to-r from-cyan-300/15 to-violet-400/15 text-cyan-50 hover:border-cyan-100/80 hover:from-cyan-300/25 hover:to-violet-400/25'
                  }`}
                >
                  <Sparkles size={9} className="shrink-0" />
                  <span className="truncate">Demo: {selectedDirectorPreset?.label || 'Auto product demo'}</span>
                  <ChevronDown size={8} className="shrink-0" />
                </button>
                <DropUpPortal
                  triggerRef={multiRefPresetsBtnRef}
                  isOpen={showFormatPresets}
                  onClose={() => setShowFormatPresets(false)}
                  width={290}
                >
                  <div className="px-3 py-2.5 border-b border-cyan-100/15 bg-gradient-to-r from-cyan-300/10 to-violet-400/10">
                  <p className="text-[9px] font-black uppercase tracking-[0.16em] text-cyan-50">Product demo style</p>
                  <p className="mt-1 text-[9px] leading-relaxed text-slate-200/85">Chooses what the creator does with the product. Auto picks a suitable demo from the product and script.</p>
                  </div>
                  <div className="max-h-72 overflow-y-auto py-1 custom-scrollbar">
                    <button
                      type="button"
                      disabled={isPromptUpdating}
                      onClick={() => { chooseMultiRefPreset('auto'); setShowFormatPresets(false); }}
                      className={`w-full px-3 py-2.5 text-left transition-colors ${selectedMultiShotPreset === 'auto' ? 'bg-cyan-300/15' : 'hover:bg-white/[0.07]'}`}
                    >
                      <p className={`text-[10px] font-black uppercase tracking-wider ${selectedMultiShotPreset === 'auto' ? 'text-cyan-100' : 'text-slate-100'}`}>✨ Auto product demo</p>
                      <p className="mt-1 text-[9px] leading-relaxed text-slate-300">Picks a fitting action, such as unboxing, a food review, or a skincare routine.</p>
                    </button>
                    {multiRefPresets.map(preset => (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={isPromptUpdating}
                        onClick={() => { chooseMultiRefPreset(preset.id); setShowFormatPresets(false); }}
                      className={`w-full px-3 py-2.5 text-left transition-colors ${selectedMultiShotPreset === preset.id ? 'bg-violet-300/15' : 'hover:bg-white/[0.07]'}`}
                      >
                        <p className={`text-[10px] font-black uppercase tracking-wider ${selectedMultiShotPreset === preset.id ? 'text-violet-100' : 'text-slate-100'}`}>{preset.emoji} {preset.label}</p>
                        <p className="mt-1 text-[9px] leading-relaxed text-slate-300">{preset.description}</p>
                      </button>
                    ))}
                  </div>
                </DropUpPortal>
            </div>

            {/* Subtle Divider (Desktop only) */}
            <div className="hidden sm:block w-[1px] h-3 bg-white/10 shrink-0 mx-0.5" />

            {/* From Script Shortcut */}
            {script && !isMultiRef && (
              <button
                type="button"
                onClick={() => setVideoPrompt(script.replace(/\[[^\]]+\]/g, '').replace(/HOOK:|PAYOFF:|Scene \d+:/gi, '').trim())}
                className="hidden sm:flex px-2 py-1 rounded-lg border border-white/[0.08] hover:border-white/20 bg-white/[0.04] hover:bg-white/[0.08] text-white/50 hover:text-white transition-all items-center gap-1 flex-shrink-0 text-[8.5px] font-bold uppercase tracking-wider"
              >
                <FileText size={8} className="text-[#c8f135]" />
                <span>Script</span>
              </button>
            )}

            {/* Presets Dropdown */}
            {!isMultiRef && (() => {
              const prod = productDetails ? productDetails.substring(0, 60) : 'the product';
              const PROMPT_CHIPS = [
                { emoji: '🎯', label: 'Hook', prompt: `POV: I've been using ${prod} every day for 30 days. Here's what happened — close-up creator face reacting with genuine surprise, natural home lighting, UGC phone video style.` },
                { emoji: '✨', label: 'Reveal', prompt: `Slow unboxing reveal of ${prod} — hands carefully pulling tissue paper, product emerges from box. Overhead POV shot, warm natural light, satisfying reveal moment.` },
                { emoji: '??', label: 'Shoe Unbox', prompt: `A creator opens a shoe box on their lap, lifts out ${prod}, turns it slowly to show its shape, material, stitching and sole, then tries it on. Authentic handheld phone UGC, natural room light, excited but believable reaction.` },
                { emoji: '??', label: 'Wear Test', prompt: `The creator puts on ${prod}, takes a few natural steps, shows the fit from a mirror angle and shares a genuine comfort reaction. Everyday room or doorway, handheld smartphone UGC, no staged commercial moves.` },
                { emoji: '??', label: 'Product Detail', prompt: `Close handheld phone details of ${prod}: texture, stitching, shape and useful features, then the creator brings it into frame and explains the benefit naturally. Authentic home light and real UGC pacing.` },
                { emoji: '📱', label: 'Selfie', prompt: `Creator taking a mirror selfie with ${prod}, holding it up proudly. Casual bedroom background, natural light, authentic UGC style, phone visible in reflection.` },
                { emoji: '💬', label: 'Talking', prompt: `Creator talking directly to camera about ${prod}: "This literally changed my routine." Close-up face shot, relatable tone, natural home background, UGC style.` },
                { emoji: '🛁', label: 'Routine', prompt: `Morning routine: creator using ${prod} in bathroom, natural window light, steam visible, authentic skincare/wellness vibe, phone-shot documentary style.` },
                { emoji: '🔬', label: 'Detail', prompt: `Extreme close-up macro shot of ${prod} texture and details — hands slowly turning it, showing every feature. Studio-quality natural light, product-hero shot.` },
                { emoji: '⚡', label: 'Energy', prompt: `High-energy fast-cut: creator grabs ${prod}, uses it, shows result — 3 quick 2-second cuts. Bold natural light, dynamic handheld motion, excited reaction.` },
                { emoji: '🎭', label: 'Before/After', prompt: `Split moment — creator's face before using ${prod} (tired/skeptical), then after (glowing/happy). Close-up emotional transition, natural lighting.` },
                { emoji: '🏃', label: 'On-the-Go', prompt: `Creator walking outside, holds ${prod} up to camera while talking: "I bring this everywhere with me." Handheld vlog style, outdoor daylight, UGC authentic feel.` },
                { emoji: '🎁', label: 'Gift', prompt: `Creator receives ${prod} as a gift, opens it excitedly — genuine surprise reaction, wrapping paper everywhere, warm home lighting, relatable UGC moment.` },
                { emoji: '👆', label: 'Tutorial', prompt: `Step-by-step tutorial: creator demonstrates how to use ${prod}, pointing at it clearly. "Step 1... Step 2..." format, educational framing, natural light.` },
                { emoji: '💪', label: 'Results', prompt: `Creator shows results of using ${prod}: "After 2 weeks, look at this difference." Shows evidence confidently. Close-up product, creator reaction, UGC testimonial style.` },
                { emoji: '🤫', label: 'Secret', prompt: `Creator whispers to camera: "Nobody talks about this but ${prod} is literally the best kept secret." Close-up conspiratorial tone, dark cozy background, intimate UGC vibe.` },
                { emoji: '🌅', label: 'Lifestyle', prompt: `Aspirational lifestyle shot: creator using ${prod} in a beautiful natural setting — morning coffee setup, golden hour light, relaxed aesthetic, premium UGC feel.` },
              ];
              return (
                <div className="relative flex-shrink-0">
                  <button
                    ref={presetsBtnRef}
                    type="button"
                    onClick={() => setShowPromptDropdown(!showPromptDropdown)}
                    className={`px-2 py-1 rounded-lg border transition-all flex items-center gap-1 flex-shrink-0 text-[8.5px] font-bold uppercase tracking-wider cursor-pointer ${
                      showPromptDropdown
                        ? 'border-[#c8f135]/40 bg-[#c8f135]/10 text-[#c8f135]'
                        : 'border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.08] text-white/50 hover:text-white'
                    }`}
                  >
                    <Sparkles size={8} />
                    <span>Presets</span>
                    <ChevronDown size={8} className={`transition-transform duration-200 ${showPromptDropdown ? 'rotate-180' : ''}`} />
                  </button>

                  <DropUpPortal
                    triggerRef={presetsBtnRef}
                    isOpen={showPromptDropdown}
                    onClose={() => setShowPromptDropdown(false)}
                    width={230}
                  >
                    <div className="px-3 py-2 border-b border-white/5 flex items-center justify-between">
                      <span className="text-[7.5px] font-black text-white/40 uppercase tracking-[0.2em]">Prebuilt Prompts</span>
                      <span className="text-[6.5px] text-[#c8f135] font-mono">Drop Up</span>
                    </div>
                    <div className="max-h-64 overflow-y-auto py-1 custom-scrollbar">
                      {PROMPT_CHIPS.map(chip => (
                        <button
                          key={chip.label}
                          type="button"
                          onClick={() => { setVideoPrompt(chip.prompt); if (splitScenes.length > 0) setSplitScenes((prev: any[]) => prev.map((scene, index) => index === activeSplitTab ? { ...scene, prompt: chip.prompt, promptMode: isMultiRef } : scene)); setShowPromptDropdown(false); }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-[#c8f135]/10 hover:text-white transition-all group"
                        >
                          <span className="text-[12px] flex-shrink-0">{chip.emoji}</span>
                          <div className="min-w-0">
                            <p className="text-[9px] font-black uppercase tracking-widest text-white/70 group-hover:text-[#c8f135] transition-colors">{chip.label}</p>
                            <p className="text-[7.5px] text-white/30 font-mono leading-snug truncate">{chip.prompt.substring(0, 50)}…</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </DropUpPortal>
                </div>
              );
            })()}

            {/* AI Prompt Pill — only shown in single-shot mode on desktop */}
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
                className={`hidden sm:flex px-2 py-1 rounded-lg border transition-all items-center gap-1 flex-shrink-0 text-[8.5px] font-bold uppercase tracking-wider ${
                  (isGeneratingSplitPrompt || isGeneratingGeneralPrompt)
                    ? 'border-white/[0.08] bg-white/[0.04] text-white/20 cursor-not-allowed'
                    : 'border-[#c8f135]/40 bg-[#c8f135]/10 text-[#c8f135] hover:bg-[#c8f135]/20'
                }`}
              >
                {(isGeneratingSplitPrompt || isGeneratingGeneralPrompt) ? (
                  <Loader2 size={8} className="animate-spin" />
                ) : (
                  <Sparkles size={8} />
                )}
                <span>AI Prompt</span>
              </button>
            )}

            {/* Template Pill */}
            {splitScenes.length === 0 && (
              <button
                type="button"
                onClick={() => setShowTemplates(true)}
                className="hidden sm:flex px-2 py-1 rounded-lg border border-white/[0.08] hover:border-white/20 bg-white/[0.04] hover:bg-white/[0.08] text-white/50 hover:text-white transition-all items-center gap-1 flex-shrink-0 text-[8.5px] font-bold uppercase tracking-wider"
              >
                <Layout size={8} />
                <span>Template</span>
              </button>
            )}
          </div>
        </div>

        {/* Generate button */}
        <button
          onClick={splitScenes.length > 0 || script.trim() ? generateAllSceneVideos : () => generateVideo(videoPrompt || undefined)}
          disabled={isGeneratingVideo || isPromptUpdating || !script.trim()}
          className="relative isolate w-full sm:w-28 h-14 sm:h-auto overflow-hidden rounded-2xl flex flex-row sm:flex-col items-center justify-center gap-1.5 sm:gap-1 transition-all duration-200 shrink-0 py-2 sm:py-0 hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed"
          style={{
            background: isGeneratingVideo
              ? 'linear-gradient(135deg, #263b18 0%, #142313 55%, #0d1913 100%)'
              : 'linear-gradient(135deg, #e7ff86 0%, #c8f135 48%, #a9df27 100%)',
            color: isGeneratingVideo ? '#efffc0' : '#07130F',
            border: isGeneratingVideo ? '1px solid rgba(200,241,53,0.7)' : '1px solid rgba(226,255,159,0.78)',
            boxShadow: isGeneratingVideo
              ? '0 0 24px rgba(200,241,53,0.2), inset 0 1px 0 rgba(255,255,255,0.14)'
              : '0 8px 24px rgba(157,213,31,0.24), inset 0 1px 0 rgba(255,255,255,0.5)',
            opacity: !isGeneratingVideo && (isPromptUpdating || !script.trim()) ? 0.45 : 1,
          }}
        >
          {!isGeneratingVideo && !!script.trim() && !isPromptUpdating && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-r from-transparent via-white/35 to-transparent"
              style={{ animation: 'shimmer 3.2s ease-in-out infinite' }}
            />
          )}
          {isGeneratingVideo ? (
            <>
              <span aria-hidden="true" className="relative z-10 h-2 w-2 shrink-0 rounded-full bg-[#d9ff5e] shadow-[0_0_10px_rgba(217,255,94,0.9)] animate-pulse" />
              <span role="status" aria-live="polite" className="relative z-10 min-w-0 text-[9px] sm:text-[8px] text-[#efffc0] font-semibold font-sans tracking-wide leading-tight text-center px-1 line-clamp-2">{videoProgressMsg || 'Creating your UGC ad…'}</span>
            </>
          ) : (
            <>
              <div className="relative z-10 w-1.5 h-1.5 rounded-full bg-black animate-pulse" />
              <span className="relative z-10 text-[12px] sm:text-[10px] font-black tracking-widest">
                {isMultiRef ? `Generate ${scriptDuration} Ad` : 'Generate 15s Clip'}
              </span>
              <span className="relative z-10 text-[7px] opacity-50 font-mono tracking-wider">
                (⚡ {getCurrentCost(false, 15) * (isMultiRef ? (splitScenes.length > 0 ? splitScenes.length : Math.ceil(Math.min(60, Math.max(15, parseInt(scriptDuration, 10) || 15)) / 15)) : 1)})
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
