import React, { useRef, useState } from 'react';
import { useUGC, SplitScene } from '../context/UGCContext';
import { BROLL_PRESETS, UGC_VIDEO_PROMPT_SYSTEM, getCameraPreset } from '../constants/videoStyles';
import { TALKING_HEAD_TEMPLATES } from '../constants/sceneTemplates';
import { analyzeTalkingHeadMotion } from '../constants/prompts';
import { buildScenePrompt, validateScenePrompt, detectUgcCategory } from '../constants/ugcPromptTemplates';
import { getApiUrl } from '../../../config/apiConfig';
import { fileToBase64 } from '../utils/imageUtils';
import HooksLibraryModal from './HooksLibraryModal';
import { HookTemplate } from '../constants/hooksLibrary';
import SplitScenesTabs from './splitScenes/SplitScenesTabs';
import SplitSceneControls from './splitScenes/SplitSceneControls';
import SplitSceneDialogEditor from './splitScenes/SplitSceneDialogEditor';
import SplitScenePodcastAngles from './splitScenes/SplitScenePodcastAngles';

export default function SplitScenesPanel() {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [selectedBRollPreset, setSelectedBRollPreset] = useState('broll_auto');
  const [isHookModalOpen, setIsHookModalOpen] = useState(false);

  const {
    splitScenes,
    setSplitScenes,
    activeSplitTab,
    setActiveSplitTab,
    setActiveSceneIndex,
    activeTab,
    scenes,
    videoPrompt,
    setVideoPrompt,
    selectedSceneStyle,
    setSelectedSceneStyle,
    selectedPromptVariant,
    setSelectedPromptVariant,
    isGeneratingSplitPrompt,
    generateSplitScenePrompt,
    setSpokenDialog,
    showToast,
    thGeneratedImg,
    characterImg,
    videoOutputMode,
    selectedMultiShotPreset,
    setSelectedMultiShotPreset,
    selectedCameraPreset,
    ensureProductKnowledge,
    productAnalysis,
    productDetails,
    productImg,
    locationImg,
    durationSeconds,
    fetchImageAsBlob,
    handleApiError,
    setIsGeneratingSplitPrompt,
    currentUserId,
    generateVideoWithMotionRef,
    isGeneratingMotionRef,
    refVideoFile,
  } = useUGC();

  React.useEffect(() => {
    const handleLoadStoryboard = (e: CustomEvent) => {
      if (e.detail?.splitScenes && Array.isArray(e.detail.splitScenes)) {
        setSplitScenes(e.detail.splitScenes);
        setActiveSplitTab(0);
      }
    };
    window.addEventListener('load_storyboard_scenes', handleLoadStoryboard as EventListener);
    return () => window.removeEventListener('load_storyboard_scenes', handleLoadStoryboard as EventListener);
  }, [setSplitScenes, setActiveSplitTab]);

  if (splitScenes.length === 0) return null;

  const isTalkingHead = activeTab === 'ai-avatar' || activeTab === 'talking-head';
  const sc = splitScenes[activeSplitTab];
  const activeTpl = TALKING_HEAD_TEMPLATES.find(t => t.id === selectedSceneStyle) || TALKING_HEAD_TEMPLATES[0];
  const motionAnalysis = analyzeTalkingHeadMotion(sc?.dialog || sc?.prompt || videoPrompt || '', selectedSceneStyle);

  const customRef = sc?.refImage;
  const fallbackRef = activeTab === 'talking-head' ? thGeneratedImg : (characterImg?.url || '');
  const effectiveRefImage = customRef || fallbackRef;

  const handleGenerateAllScenePrompts = async (isBRollMontage: boolean = false) => {
    setIsGeneratingSplitPrompt(true);
    try {
      const productKnowledge = await ensureProductKnowledge();
      const cameraPreset = getCameraPreset(selectedCameraPreset, videoOutputMode === 'multi-ref');
      const category = detectUgcCategory(
        productKnowledge.analysis?.productName,
        productKnowledge.analysis?.description,
        productKnowledge.details || ''
      );

      const hasCharacterRef = !!characterImg;
      const hasProductRef = !!productImg;
      const hasLocationRef = !!locationImg;

      let refIdx = 0;
      const characterRefTag = hasCharacterRef ? `<IMAGE_REF_${refIdx++}>` : '';
      const productRefTag = hasProductRef ? `<IMAGE_REF_${refIdx++}>` : '';

      const urlToGenerativePart = async (url: string) => {
        try {
          const blob = await fetchImageAsBlob(url);
          const base64 = await fileToBase64(blob);
          const match = base64.match(/^data:([^;]+);base64,(.+)$/);
          if (match) return { inlineData: { data: match[2], mimeType: match[1] } };
        } catch (err) {
          console.error('Failed to convert reference image:', err);
        }
        return null;
      };

      const perSceneDuration = parseInt(durationSeconds || '10') || 10;
      const totalScenes = splitScenes.length;
      const totalDuration = perSceneDuration * totalScenes;

      const updatedScenes = [...splitScenes];
      const warnings: string[] = [];

      for (let idx = 0; idx < totalScenes; idx++) {
        const scene = splitScenes[idx];
        setActiveSplitTab(idx);

        const currentSceneRefParts = [];
        const firstFrameRefTag = '<FIRST_FRAME>';
        const sceneCharRefTag = '<IMAGE_REF_0>';
        const sceneProdRefTag = '<IMAGE_REF_1>';
        const sceneLocRefTag = '<IMAGE_REF_2>';

        const sceneCustomRefs = scene.refImages || (scene.refImage ? [scene.refImage] : []);
        const startFrameUrl = sceneCustomRefs[0] || (idx === 0 ? effectiveRefImage : null);
        if (startFrameUrl) {
          const part = await urlToGenerativePart(startFrameUrl);
          if (part) {
            currentSceneRefParts.push(part);
          }
        }

        if (hasCharacterRef && characterImg?.url) {
          const part = await urlToGenerativePart(characterImg.url);
          if (part) {
            currentSceneRefParts.push(part);
          }
        }
        if (hasProductRef && productImg?.url) {
          const part = await urlToGenerativePart(productImg.url);
          if (part) {
            currentSceneRefParts.push(part);
          }
        }
        if (hasLocationRef && locationImg?.url) {
          const part = await urlToGenerativePart(locationImg.url);
          if (part) {
            currentSceneRefParts.push(part);
          }
        }

        const sceneDirection = buildScenePrompt({
          dialog: scene.dialog,
          sceneIdx: idx,
          totalScenes,
          sceneDurationSec: perSceneDuration,
          totalDurationSec: totalDuration,
          productDetails: productKnowledge.details || '',
          category,
          hasCharacterRef,
          hasProductRef,
          hasLocationRef,
          hasFirstFrame: !!startFrameUrl,
          characterRefTag: sceneCharRefTag,
          productRefTag: sceneProdRefTag,
          locationRefTag: sceneLocRefTag,
          firstFrameRefTag,
          isBRollMontage,
          bRollType: selectedBRollPreset === 'broll_auto' ? '' : BROLL_PRESETS.find(p => p.id === selectedBRollPreset)?.label || '',
          multiShotPreset: selectedMultiShotPreset === 'auto' ? category : selectedMultiShotPreset,
          productAnalysis: productKnowledge.analysis ? JSON.stringify(productKnowledge.analysis) : undefined,
          cameraPresetId: cameraPreset.id,
          cameraDirection: cameraPreset.instruction
        });
        const metaPrompt = `${UGC_VIDEO_PROMPT_SYSTEM}\n\nSCANNED PRODUCT KNOWLEDGE (use this before planning the shot):\n${productKnowledge.details || 'No product scan is available; do not invent product facts.'}\n\n${sceneDirection}`;

        const parts = [...currentSceneRefParts, { text: metaPrompt }];

        const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ parts, model: 'gemini-3.8-flash', userId: currentUserId })
        });

        if (!response.ok) {
          const errText = await response.text().catch(() => response.statusText);
          throw new Error(`Scene ${idx + 1} prompt generation failed (${response.status}): ${errText}`);
        }

        const data = await response.json();
        const newPrompt = (data.text || '').trim();

        if (newPrompt) {
          const check = validateScenePrompt(newPrompt, hasCharacterRef, characterRefTag, hasProductRef, productRefTag);
          if (!check.valid) warnings.push(`Scene ${idx + 1}: missing ${check.missing.join(', ')}`);
          updatedScenes[idx] = { ...updatedScenes[idx], prompt: newPrompt, promptMode: true };
        }
      }

      setSplitScenes(updatedScenes);
      setActiveSplitTab(0);
      setVideoPrompt(updatedScenes[0]?.prompt || '');

      if (warnings.length > 0) {
        showToast(`⚠️ ${warnings.join(' | ')}`, 'error');
      } else {
        showToast(`✓ Generated ${totalScenes} continuous scene prompts (${totalDuration}s total)`, 'success');
      }
    } catch (e) {
      handleApiError(e, 'Multi-Shot Prompt Generation');
    }
    setIsGeneratingSplitPrompt(false);
  };

  const handleGeneratePrompt = async (useMultiShot: boolean) => {
    if (useMultiShot) {
      await handleGenerateAllScenePrompts();
    } else {
      await generateSplitScenePrompt(activeSplitTab);
    }
  };

  const handleSelectHook = (hook: HookTemplate) => {
    const hookScene: SplitScene = {
      label: `Hook: ${hook.name}`,
      dialog: hook.exampleDialogue,
      prompt: hook.visualPrompt.replace(/^Length:.*?\n+/im, ''),
      refImage: effectiveRefImage || characterImg?.url || productImg?.url || null,
      duration: 4
    };
    
    setSplitScenes((prev) => {
      const newScenes = [hookScene, ...prev];
      return newScenes.map((s, i) => {
        if (s.label.startsWith('Scene ')) {
          return { ...s, label: `Scene ${i + 1}` };
        }
        return s;
      });
    });
    
    setActiveSplitTab(0);
    setActiveSceneIndex(0);
    setVideoPrompt(hookScene.prompt);
    setSpokenDialog(hookScene.dialog);
  };

  const handleRemoveScene = (e: React.MouseEvent, indexToRemove: number) => {
    e.stopPropagation();
    const remaining = splitScenes.filter((_, idx) => idx !== indexToRemove);

    const renumbered = remaining.map((s, i) => {
      if (s.label.startsWith('Scene ')) {
        return { ...s, label: `Scene ${i + 1}` };
      }
      return s;
    });

    setSplitScenes(renumbered);

    if (renumbered.length === 0) {
      setActiveSplitTab(0);
      setActiveSceneIndex(0);
      setVideoPrompt('');
      return;
    }

    let newActive = activeSplitTab;
    if (activeSplitTab === indexToRemove) {
      newActive = Math.max(0, indexToRemove - 1);
    } else if (activeSplitTab > indexToRemove) {
      newActive = activeSplitTab - 1;
    }

    setActiveSplitTab(newActive);
    setActiveSceneIndex(newActive);
    setVideoPrompt(renumbered[newActive]?.prompt || '');
  };


  return (
    <div className="mx-3 mt-2 bg-[#101720] border border-white/[0.13] ring-1 ring-white/[0.035] rounded-xl overflow-hidden shadow-[0_10px_28px_rgba(0,0,0,0.24)] font-['Poppins',sans-serif]">
      {/* Tab headers */}
      <SplitScenesTabs
        splitScenes={splitScenes}
        activeSplitTab={activeSplitTab}
        onSelectTab={(i) => {
          setActiveSplitTab(i);
          setActiveSceneIndex(i);
          setSelectedPromptVariant(0);
          setVideoPrompt(splitScenes[i]?.prompt || '');
        }}
        onRemoveScene={handleRemoveScene}
        onClearAll={() => { setSplitScenes([]); setSpokenDialog(''); }}
        onOpenHookModal={() => setIsHookModalOpen(true)}
      />

      {/* Active scene body */}
      <div className="p-1.5 space-y-1.5 relative bg-gradient-to-b from-white/[0.018] to-transparent">
        {activeTab !== 'ugc' && <SplitSceneControls
          multiShotPrompt={videoOutputMode === 'multi-ref'}
          isTalkingHead={isTalkingHead}
          selectedSceneStyle={selectedSceneStyle}
          setSelectedSceneStyle={setSelectedSceneStyle}
          activeTpl={activeTpl}
          isGeneratingSplitPrompt={isGeneratingSplitPrompt}
          onGeneratePrompt={handleGeneratePrompt}
          onGenerateAllScenePrompts={handleGenerateAllScenePrompts}
          motionAnalysis={motionAnalysis}
          selectedBRollPreset={selectedBRollPreset}
          setSelectedBRollPreset={setSelectedBRollPreset}
          refVideoFile={refVideoFile}
          activeSplitTab={activeSplitTab}
          generateVideoWithMotionRef={generateVideoWithMotionRef}
          isGeneratingMotionRef={isGeneratingMotionRef}
          splitScenesCount={splitScenes.length}
        />}

        {/* Row 2: Dialogue + Reference */}
        <div className="flex flex-col md:flex-row gap-1.5 md:gap-2 items-stretch md:items-end justify-between bg-[#0b1016] border border-white/[0.11] rounded-lg p-2 shadow-inner shadow-black/20">
          <SplitSceneDialogEditor
            dialog={sc?.dialog || ''}
            onDialogChange={(newDialog) => {
              setSplitScenes((prev: SplitScene[]) => {
                const updated = prev.map((s: SplitScene, idx: number) =>
                  idx === activeSplitTab ? { ...s, dialog: newDialog } : s
                );
                setSpokenDialog(updated.map((s: SplitScene) => s.dialog || '').join(' '));
                return updated;
              });
            }}
            textareaRef={textareaRef}
          />

        </div>

        {activeTab === 'podcast' && (
          <SplitScenePodcastAngles
            selectedPromptVariant={selectedPromptVariant}
            onSelectVariant={(i) => setSelectedPromptVariant(i)}
            baseVisual={scenes[activeSplitTab]?.visualCue || 'Two-host podcast setup with Host 1 and Host 2 at microphones, natural studio lighting.'}
            dialogue={sc?.dialog || ''}
          />
        )}
      </div>

      <HooksLibraryModal 
        isOpen={isHookModalOpen} 
        onClose={() => setIsHookModalOpen(false)} 
        onSelectHook={handleSelectHook} 
      />
    </div>
  );
}
