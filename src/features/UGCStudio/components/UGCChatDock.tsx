import React from 'react';
import { motion } from 'motion/react';
import {
  Camera, FileText, Film, Layout, RotateCcw,
  Folder, Trash2, Loader2, Sparkles, ChevronDown, ChevronUp, X, Send
} from 'lucide-react';
import { Dropdown } from './Dropdown';
import { FastScriptTextarea } from './FastScriptTextarea';
import SplitScenesPanel from './SplitScenesPanel';
import { TalkingHeadTab } from './TalkingHeadTab';
import VideoTab from './VideoTab';
import { LANGUAGES, VOICES, TALKING_HEAD_TEMPLATES } from '../constants/sceneTemplates';
import { SCRIPT_TONES } from '../constants/scriptTones';
import { analyzeTalkingHeadMotion } from '../constants/prompts';
import { resolveUrl } from '../../../config/apiConfig';
import { useUGC } from '../context/UGCContext';

export function UGCChatDock() {
  const {
    activeTab,
    isMobile,
    aspectRatio,
    setAspectRatio,
    chatTab,
    setChatTab,
    isChatCollapsed,
    setIsChatCollapsed,
    isSidebarOpen,
    showToast,
    language,
    setLanguage,
    voice,
    setVoice,
    handleScriptModelChange,
    multiShotPrompt,
    setMultiShotPrompt,
    videoOutputMode,
    selectedMultiShotPreset,
    scriptDuration,
    setScriptDuration,
    selectedScriptTone,
    setSelectedScriptTone,
    splitScenes,
    attachedRefImage,
    setAttachedRefImage,
    isGeneratingScript,
    isExtractingPrompts,
    isGeneratingSplitPrompt,
    isGeneratingGeneralPrompt,
    script,
    setScript,
    generateScript,
    activeProjectId,
    setActiveProjectId,
    projects,
    deleteProject,
    userPrompt,
    setUserPrompt,
    generateVoice,
    setSpokenDialog,
    selectedSceneStyle,
    thSpokespersonAge,
    thSpokespersonRegion,
    thSpokespersonGender,
    thSpokespersonOutfit,
    thSpokespersonPose,
    characterImg,
    thGeneratedImg,
    scenes,
    videoPrompt,
    setVideoPrompt,
    setSplitScenes,
    setActiveSplitTab,
    activeSplitTab,
    generateAllSceneVideos,
    generateVideo,
    isGeneratingVideo,
    isGeneratingAudio,
    spokenDialog,
    generateAllSplitPrompts,
  } = useUGC();
  const isMultiRef = videoOutputMode === 'multi-ref';
  const isPreparingVideo = isGeneratingScript || isGeneratingAudio || isGeneratingSplitPrompt || isGeneratingGeneralPrompt;
  const [keyboardViewport, setKeyboardViewport] = React.useState({
    open: false,
    height: 0,
    bottomInset: 0,
  });

  React.useEffect(() => {
    if (!isMobile || typeof window === 'undefined') {
      setKeyboardViewport({ open: false, height: 0, bottomInset: 0 });
      return;
    }

    const viewport = window.visualViewport;
    if (!viewport) return;

    let baselineHeight = Math.max(window.innerHeight, viewport.height);
    let keyboardWasOpen = false;
    const updateKeyboardViewport = () => {
      const visibleHeight = viewport.height;
      const viewportLoss = Math.max(0, baselineHeight - visibleHeight);
      const activeElement = document.activeElement;
      const textEntryFocused = activeElement instanceof HTMLElement && (
        activeElement.matches('textarea, input:not([type="button"]):not([type="submit"]), [contenteditable="true"]')
      );
      const keyboardOpen = viewportLoss > 120 && (textEntryFocused || keyboardWasOpen);
      keyboardWasOpen = keyboardOpen;

      if (!keyboardOpen) {
        baselineHeight = Math.max(window.innerHeight, visibleHeight);
      }

      // Android may resize the layout viewport with the keyboard. In that case
      // the dock's parent already ends above it; iOS needs the visual offset.
      const layoutViewportResized = window.innerHeight < baselineHeight - 120;
      const pageBottom = baselineHeight - 80; // Layout reserves pb-20 for mobile navigation.
      const visibleBottom = viewport.offsetTop + visibleHeight;
      const bottomInset = keyboardOpen && !layoutViewportResized
        ? Math.max(0, pageBottom - visibleBottom)
        : 0;

      setKeyboardViewport(current => {
        if (!keyboardOpen && !current.open) return current;
        if (
          current.open === keyboardOpen &&
          current.height === visibleHeight &&
          current.bottomInset === bottomInset
        ) return current;
        return { open: keyboardOpen, height: visibleHeight, bottomInset };
      });
    };

    window.addEventListener('resize', updateKeyboardViewport);
    viewport.addEventListener('resize', updateKeyboardViewport);
    viewport.addEventListener('scroll', updateKeyboardViewport);
    document.addEventListener('focusin', updateKeyboardViewport);
    document.addEventListener('focusout', updateKeyboardViewport);
    updateKeyboardViewport();

    return () => {
      window.removeEventListener('resize', updateKeyboardViewport);
      viewport.removeEventListener('resize', updateKeyboardViewport);
      viewport.removeEventListener('scroll', updateKeyboardViewport);
      document.removeEventListener('focusin', updateKeyboardViewport);
      document.removeEventListener('focusout', updateKeyboardViewport);
    };
  }, [isMobile]);

  const prepareVideoFromScript = async () => {
    if (!script.trim()) return;
    const expectedSceneCount = Math.ceil(Math.min(60, Math.max(15, parseInt(scriptDuration, 10) || 15)) / 15);
    if (splitScenes.length === expectedSceneCount && splitScenes.length > 0 && spokenDialog === script) {
      const isMultiRef = videoOutputMode === 'multi-ref';
      const promptsMatchMode = isMultiRef
        ? splitScenes.every(scene => scene.promptMode === true && scene.promptPresetId === selectedMultiShotPreset && !!scene.prompt?.trim())
        : splitScenes.every(scene => scene.promptMode === false && !!scene.prompt?.trim());
      setChatTab('video');
      setIsChatCollapsed(false);
      if (!promptsMatchMode) await generateAllSplitPrompts(splitScenes as any, isMultiRef);
      return;
    }

    // Keep the existing voice generation behavior tied to the Script → Video handoff.
    generateVoice?.();
    setSpokenDialog(script);
    handleScriptModelChange('omni');

    const isTalkingHead = activeTab === 'ai-avatar' || activeTab === 'talking-head';
    const thTpl = TALKING_HEAD_TEMPLATES.find(t => t.id === selectedSceneStyle) || TALKING_HEAD_TEMPLATES[0];
    const getInitialPrompt = (dialogText: string, sceneIndex: number) => {
      if (isTalkingHead) {
        const sceneMotion = analyzeTalkingHeadMotion(dialogText, selectedSceneStyle);
        const presenterDesc = [
          thSpokespersonAge,
          thSpokespersonRegion,
          thSpokespersonGender,
          thSpokespersonOutfit ? `wearing ${thSpokespersonOutfit}` : '',
          thSpokespersonPose ? `in ${thSpokespersonPose} pose` : ''
        ].filter(Boolean).join(' ');
        return [
          thTpl.prompt,
          presenterDesc ? `Presenter: ${presenterDesc}.` : '',
          (characterImg?.url || thGeneratedImg) ? '<IMAGE_REF_0>' : '',
          `Camera Movement: ${sceneMotion.cameraMotion}. Character Action: ${sceneMotion.characterAnimation}. Cut Style: ${sceneMotion.cameraCutStyle}.`,
          `Spoken Dialogue: "${dialogText}"`
        ].filter(Boolean).join(' ');
      }
      const matchingScene = scenes[sceneIndex];
      return matchingScene?.prompt || matchingScene?.visualCue || videoPrompt || '';
    };

    const parsed: { label: string; dialog: string; prompt: string; refImage?: string | null }[] = [];
    const parts = script.split(/(\[\d+:\d+\s*[-–]\s*\d+:\d+\])/g);
    const normalizeScriptWords = (value: string) => value
      .toLocaleLowerCase()
      .replace(/[^\p{L}\p{N}']+/gu, ' ')
      .trim()
      .replace(/\s+/g, ' ');
    const generatedSceneDialogues = scenes.map((scene: any) => String(scene.text || '').trim());
    const hasAlignedGeneratedScenes = generatedSceneDialogues.length === expectedSceneCount &&
      generatedSceneDialogues.every(Boolean) &&
      normalizeScriptWords(generatedSceneDialogues.join(' ')) === normalizeScriptWords(script);
    if (parts.length > 1) {
      const totalDuration = Math.min(60, Math.max(15, parseInt(scriptDuration, 10) || 15));
      const targetSceneCount = Math.ceil(totalDuration / 15);
      const dialogueByScene: string[][] = Array.from({ length: targetSceneCount }, () => []);
      for (let i = 1; i < parts.length; i += 2) {
        const timeRange = parts[i].replace(/[\[\]]/g, '').trim();
        let segmentText = parts[i + 1]?.trim() || '';
        if (segmentText) {
          segmentText = segmentText.replace(/^(HOOK|PAYOFF|CTA|SCENE\s*\d*|INTRO|OUTRO|BODY|SCENE)\b\s*[:\-–\s,]*\s*/i, '').trim();
          const times = timeRange.match(/^(\d+):(\d+)\s*[-–]\s*(\d+):(\d+)$/);
          const startSeconds = times ? Number(times[1]) * 60 + Number(times[2]) : 0;
          const sceneIndex = Math.min(targetSceneCount - 1, Math.floor(startSeconds / 15));
          dialogueByScene[sceneIndex].push(segmentText);
        }
      }

      let sceneDialogues = dialogueByScene.map(partsForScene => partsForScene.join(' ').trim());
      if (sceneDialogues.filter(Boolean).length < targetSceneCount) {
        const allDialogue = sceneDialogues.filter(Boolean).join(' ');
        const words = allDialogue.split(/\s+/).filter(Boolean);
        const wordsPerScene = Math.max(1, Math.ceil(words.length / targetSceneCount));
        sceneDialogues = Array.from({ length: targetSceneCount }, (_, index) => words.slice(index * wordsPerScene, (index + 1) * wordsPerScene).join(' '));
      }
      const stamp = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      sceneDialogues.forEach((dialog, sceneIndex) => {
        if (!dialog) return;
        const start = sceneIndex * 15;
        parsed.push({
          label: `Scene ${sceneIndex + 1} [${stamp(start)} - ${stamp(start + 15)}]`,
          dialog,
          prompt: getInitialPrompt(dialog, sceneIndex),
          ...(sceneIndex === 0 && attachedRefImage ? { refImage: attachedRefImage, refImages: [attachedRefImage] } : {}),
        } as any);
      });
    } else if (hasAlignedGeneratedScenes) {
      generatedSceneDialogues.forEach((dialog, sceneIndex) => {
        const start = sceneIndex * 15;
        const stamp = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
        parsed.push({
          label: `Scene ${sceneIndex + 1} [${stamp(start)} - ${stamp(start + 15)}]`,
          dialog,
          prompt: scenes[sceneIndex]?.prompt || scenes[sceneIndex]?.visualCue || getInitialPrompt(dialog, sceneIndex),
          ...(sceneIndex === 0 && attachedRefImage ? { refImage: attachedRefImage, refImages: [attachedRefImage] } : {}),
        } as any);
      });
    } else {
      const cleanText = script
        .replace(/\[[^\]]+\]/g, '')
        .replace(/^(HOOK|PAYOFF|Scene\s+\d+|Host\s*\d*)\s*:/gim, '')
        .replace(/\*\*[^*]+\*\*/g, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      const totalDuration = Math.min(60, Math.max(15, parseInt(scriptDuration, 10) || 15));
      const targetSceneCount = Math.ceil(totalDuration / 15);
      const words = cleanText.split(/\s+/).filter(Boolean);
      const wordsPerChunk = Math.max(1, Math.ceil(words.length / targetSceneCount));
      for (let wi = 0, sceneNum = 1; wi < words.length; wi += wordsPerChunk, sceneNum++) {
        const dialog = words.slice(wi, wi + wordsPerChunk).join(' ');
        const start = (sceneNum - 1) * 15;
        const stamp = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
        parsed.push({
          label: `Scene ${sceneNum} [${stamp(start)} - ${stamp(start + 15)}]`,
          dialog,
          prompt: getInitialPrompt(dialog, sceneNum - 1),
          ...(sceneNum === 1 && attachedRefImage ? { refImage: attachedRefImage, refImages: [attachedRefImage] } : {}),
        } as any);
      }
    }

    if (!parsed.length) {
      showToast('Generate or write the script before opening Video.', 'error');
      return;
    }
    const isMultiRef = videoOutputMode === 'multi-ref';
    const singleClipPromptsReady = !isMultiRef && parsed.every(scene => !!scene.prompt?.trim());
    if (singleClipPromptsReady) {
      parsed.forEach(scene => { (scene as any).promptMode = false; });
    }
    setSplitScenes(parsed as any);
    setActiveSplitTab(0);
    setVideoPrompt(parsed[0].prompt || '');
    setChatTab('video');
    setIsChatCollapsed(false);
    if (!singleClipPromptsReady) {
      await generateAllSplitPrompts(parsed as any, isMultiRef);
    }
  };

  if (activeTab === 'edit' || activeTab === 'home-tour') {
    return null;
  }

  return (
    <div
      className={
        isMobile
          ? 'relative w-full z-10 px-3 pt-2.5 pb-6'
          : `absolute left-1/2 -translate-x-1/2 z-20 px-3 sm:px-4 pb-4 transition-[width,bottom] duration-150 ease-out ${isSidebarOpen ? 'w-[min(100%,59rem)]' : 'w-[min(100%,67rem)]'}`
      }
      style={!isMobile && keyboardViewport.open ? { bottom: `${keyboardViewport.bottomInset}px` } : !isMobile ? { bottom: 0 } : undefined}
    >
      <motion.div
        initial={isMobile ? false : { y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className={`bg-neutral-900/95 backdrop-blur-xl border border-white/[0.08] ${!isMobile ? 'shadow-[0_-18px_50px_rgba(0,0,0,0.55)]' : ''} rounded-2xl transition-colors overflow-visible`}
      >
        {/* Tab switcher: Script | Video */}
        <div className="relative z-30 flex flex-col md:flex-row md:items-center gap-2 md:gap-0 border-b border-white/[0.07] bg-neutral-950/40 p-2 md:p-0 rounded-t-2xl">
          <div className="flex items-center gap-0 w-full md:w-auto pr-11 md:pr-0">
            {([
              { id: 'script' as const, label: activeTab === 'podcast' ? 'Podcast Script' : activeTab === 'talking-head' ? 'Image' : 'Script', icon: activeTab === 'talking-head' ? Camera : FileText },
              { id: 'video' as const, label: activeTab === 'podcast' ? 'Podcast Clip' : activeTab === 'talking-head' ? 'Talking Head Video' : 'Video', icon: Film },
            ] as {id: 'script'|'video', label: string, icon: any}[]).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'video' && activeTab === 'ugc') {
                    void prepareVideoFromScript();
                  } else {
                    setChatTab(tab.id);
                    setIsChatCollapsed(false);
                  }
                }}
                disabled={tab.id === 'video' && activeTab === 'ugc' && (!script.trim() || isPreparingVideo)}
                className={`flex-grow md:flex-grow-0 flex items-center justify-center gap-1.5 px-4 md:px-5 py-2.5 text-xs font-semibold transition-colors border-b-2 cursor-pointer ${
                  chatTab === tab.id
                    ? 'border-[#c8f135] text-[#c8f135] bg-[#c8f135]/[0.07]'
                    : tab.id === 'video' && activeTab === 'ugc' && (!script.trim() || isPreparingVideo)
                      ? 'border-transparent text-neutral-600 cursor-not-allowed'
                      : 'border-transparent text-neutral-400 hover:text-white hover:bg-white/[0.03]'
                }`}
              >
                <tab.icon className="size-3.5" />
                {tab.label}
              </button>
            ))}
            {isMobile && activeTab === 'ugc' && chatTab === 'video' && (
              <div className="shrink-0 pl-1.5">
                <Dropdown
                  label=""
                  value={aspectRatio}
                  options={['9:16', '16:9', '1:1']}
                  onChange={ratio => setAspectRatio(ratio as any)}
                  direction="up"
                  icon={Layout}
                  className="w-[68px] shrink-0"
                />
              </div>
            )}
          </div>
          {/* Script-tab dropdowns pushed right */}
          {chatTab === 'script' && !isChatCollapsed && (
            <div className="ml-0 md:ml-auto flex items-center gap-1.5 px-1 md:px-3 overflow-x-auto no-scrollbar py-0.5" style={{ scrollbarWidth: 'none' }}>
              <Dropdown label="" value={language} options={LANGUAGES} onChange={setLanguage} direction="up" className="w-[68px] md:w-[74px] shrink-0" />
              <Dropdown label="" value={voice} options={VOICES} onChange={setVoice} direction="up" className="w-[60px] md:w-[68px] shrink-0" />

              <div className="flex items-center rounded-xl border border-white/[0.08] bg-neutral-950 p-0.5 shrink-0">
                <button type="button" onClick={() => setMultiShotPrompt(false)} aria-pressed={!multiShotPrompt} className={`px-2.5 py-1 rounded-lg text-[10px] font-medium transition-colors cursor-pointer ${!multiShotPrompt ? 'bg-white text-neutral-950 font-semibold' : 'text-neutral-400 hover:text-white'}`}>Normal</button>
                <button type="button" onClick={() => setMultiShotPrompt(true)} aria-pressed={multiShotPrompt} className={`px-2.5 py-1 rounded-lg text-[10px] font-medium transition-colors cursor-pointer ${multiShotPrompt ? 'bg-white text-neutral-950 font-semibold' : 'text-neutral-400 hover:text-white'}`}>Multi-Shot</button>
              </div>

              <Dropdown label="" value={scriptDuration} options={['15 seconds', '30 seconds', '45 seconds', '60 seconds']} onChange={setScriptDuration} direction="up" className="w-[74px] md:w-[86px] shrink-0" />
              <Dropdown
                label=""
                value={SCRIPT_TONES[selectedScriptTone] ? SCRIPT_TONES[selectedScriptTone].name : selectedScriptTone}
                options={Object.values(SCRIPT_TONES).map((t: any) => `${t.category}: ${t.name}`)}
                onChange={(val: string) => {
                  const key = Object.keys(SCRIPT_TONES).find(k => `${SCRIPT_TONES[k].category}: ${SCRIPT_TONES[k].name}` === val);
                  if (key) setSelectedScriptTone(key);
                }}
                direction="up"
                className="w-[78px] md:w-[98px] shrink-0"
              />
            </div>
          )}

          {/* Collapse / expand toggle — far right */}
          <button
            type="button"
            onClick={() => setIsChatCollapsed(!isChatCollapsed)}
            title={isChatCollapsed ? 'Expand dock' : 'Collapse dock'}
            aria-label={isChatCollapsed ? 'Expand dock' : 'Collapse dock'}
            className="absolute right-2 top-2 md:relative md:right-0 md:top-0 md:ml-auto md:mr-2 shrink-0 size-9 flex items-center justify-center rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-white/[0.1] text-neutral-200 transition-colors cursor-pointer"
          >
            {isChatCollapsed ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>
        </div>

        {/* Collapsible body */}
        <motion.div
          initial={false}
          animate={{ height: isChatCollapsed ? 62 : 'auto', opacity: 1 }}
          transition={{ duration: 0.2, ease: 'easeInOut' }}
          className={
            isMobile
              ? `${isChatCollapsed ? 'overflow-hidden' : 'overflow-visible'}`
              : `max-h-[72vh] ${isChatCollapsed ? 'overflow-hidden' : 'overflow-y-auto custom-scrollbar'}`
          }
          style={{
            overflowX: 'hidden',
            ...(!isMobile && keyboardViewport.open ? {
              maxHeight: `${Math.max(96, keyboardViewport.height - 92)}px`,
              WebkitOverflowScrolling: 'touch' as const,
            } : {}),
          }}
        >
          {isChatCollapsed ? (
            <div className="h-[62px] flex items-center gap-2 px-3 py-2 border-t border-white/[0.06] bg-neutral-950/60 rounded-b-2xl">
              <div className="flex-1 min-w-0 rounded-xl border border-white/[0.08] bg-neutral-950 focus-within:border-[#c8f135]/50 transition-colors">
                <textarea
                  rows={1}
                  value={chatTab === 'video' ? videoPrompt : userPrompt}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (chatTab === 'video') {
                      setVideoPrompt(value);
                      if (splitScenes.length) setSplitScenes((prev: any[]) => prev.map((scene, index) => index === activeSplitTab ? { ...scene, prompt: value } : scene));
                    } else {
                      setUserPrompt(value);
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      if (chatTab === 'script') void generateScript?.();
                      else if (isMultiRef) void generateAllSceneVideos();
                      else void generateVideo(videoPrompt || undefined);
                    }
                  }}
                  placeholder={chatTab === 'video' ? 'Describe your video' : 'Tell AI what to create'}
                  className="w-full h-9 max-h-9 resize-none bg-transparent px-3 py-2 text-xs leading-5 text-neutral-100 placeholder:text-neutral-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={chatTab === 'video' ? isGeneratingVideo : isGeneratingScript}
                onClick={() => {
                  if (chatTab === 'script') void generateScript?.();
                  else if (isMultiRef) void generateAllSceneVideos();
                  else void generateVideo(videoPrompt || undefined);
                }}
                aria-label={chatTab === 'video' ? 'Generate video' : 'Generate script'}
                title={chatTab === 'video' ? 'Generate video' : 'Generate script'}
                className="size-10 shrink-0 flex items-center justify-center rounded-xl bg-[#c8f135] hover:bg-[#d8f85d] text-neutral-950 disabled:opacity-40 transition-colors cursor-pointer"
              >
                {isGeneratingVideo || isGeneratingScript ? <Loader2 className="size-4 animate-spin" /> : chatTab === 'video' ? <Send className="size-4" /> : <Sparkles className="size-4" />}
              </button>
            </div>
          ) : <>
          {/* Split scenes dialog panel */}
          {chatTab === 'video' && videoOutputMode === 'multi-ref' && splitScenes.length > 0 && <SplitScenesPanel />}

          {/* ════════════════ SCRIPT TAB ════════════════ */}
          {chatTab === 'script' && (
            <React.Fragment>
              {/* Attached reference image thumbnail */}
              {attachedRefImage && (
                <div className="flex items-center gap-2.5 px-3 sm:px-4 pt-2.5">
                  <div className="relative group/att">
                    <img src={resolveUrl(attachedRefImage)} alt="Reference thumbnail" className="size-10 rounded-lg object-cover border border-[#c8f135]/45" />
                    <button
                      type="button"
                      onClick={() => setAttachedRefImage(null)}
                      aria-label="Remove reference image"
                      className="absolute -top-1.5 -right-1.5 size-4 bg-red-500 rounded-full flex items-center justify-center opacity-100 md:opacity-0 md:group-hover/att:opacity-100 transition-opacity cursor-pointer"
                    >
                      <X className="size-2.5 text-white" />
                    </button>
                  </div>
                  <span className="text-[11px] text-[#c8f135] font-medium">Image attached for video reference</span>
                </div>
              )}

              {/* Script textarea */}
              <div className="relative px-3 sm:px-4 pt-2.5">
                {(isGeneratingScript || isExtractingPrompts) && (
                  <div className="absolute inset-x-3 sm:inset-x-4 inset-y-2.5 z-10 bg-black/65 backdrop-blur-sm rounded-xl flex items-center justify-center gap-2">
                    <Loader2 className="size-4 animate-spin text-[#c8f135]" />
                    <p className="text-xs font-medium text-[#c8f135]">{isExtractingPrompts ? 'Extracting prompts' : activeTab === 'podcast' ? 'Writing podcast' : 'Writing script'}</p>
                  </div>
                )}
                <FastScriptTextarea
                  value={script}
                  onChange={(val) => setScript(val)}
                  className="w-full h-28 bg-neutral-950 border border-white/[0.08] rounded-xl font-sans text-xs sm:text-sm text-neutral-100 resize-none focus:outline-none focus:border-[#c8f135]/50 placeholder:text-neutral-500 leading-relaxed px-3.5 py-2.5 pr-20 transition-colors"
                  placeholder={activeTab === 'podcast' ? 'Your podcast script will appear here, or type episode direction' : 'Your UGC script will appear here, or type your creative direction'}
                />
                {script && !isGeneratingScript && !isExtractingPrompts && (
                  <button
                    type="button"
                    onClick={() => generateScript?.()}
                    title="Rewrite script using the current settings"
                    aria-label="Rewrite script"
                    className="absolute right-5 top-4 flex items-center gap-1 rounded-lg bg-neutral-900 border border-white/[0.1] px-2 py-1 text-[11px] font-medium text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="size-3" />
                    <span>Rewrite</span>
                  </button>
                )}
              </div>

              {/* Bottom action bar */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 px-3 sm:px-4 pt-2 pb-3">
                {/* Folder Selector Pill */}
                <div className="hidden sm:flex items-center gap-1.5 bg-neutral-950 hover:bg-neutral-800 border border-white/[0.08] rounded-xl px-2.5 py-1.5 shrink-0 transition-colors">
                  <Folder className="size-3.5 text-[#c8f135]" />
                  <select 
                    className="bg-transparent text-white hover:text-[#c8f135] text-xs font-medium focus:outline-none max-w-[115px] cursor-pointer transition-colors"
                    value={activeProjectId}
                    title="Select Active Folder"
                    onChange={(e) => setActiveProjectId(e.target.value)}
                  >
                    <option value="all" className="bg-neutral-950 text-[#c8f135]">All Folders</option>
                    {projects.map((p: any) => (
                      <option key={p.id} value={p.id} className="bg-neutral-950 text-white">{p.name}</option>
                    ))}
                  </select>

                  {/* Delete Folder option */}
                  {activeProjectId && activeProjectId !== 'default' && (
                    <button
                      type="button"
                      onClick={() => {
                        const activeProjName = projects.find((p: any) => p.id === activeProjectId)?.name || 'this folder';
                        if (window.confirm(`Are you sure you want to delete folder "${activeProjName}"?`)) {
                          deleteProject(activeProjectId);
                        }
                      }}
                      aria-label="Delete active folder"
                      title="Delete active folder"
                      className="p-1 text-neutral-400 hover:text-red-400 transition-colors rounded-lg hover:bg-white/10 ml-0.5 cursor-pointer"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={userPrompt}
                  onChange={(e) => setUserPrompt(e.target.value)}
                  placeholder={activeTab === 'podcast' ? 'Podcast direction (topic, host angle, product points)' : 'Creative direction (e.g. energetic demo, focus on results)'}
                  className="w-full sm:flex-1 min-w-0 sm:min-w-[140px] bg-neutral-950 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-[#c8f135]/50 transition-colors"
                  onKeyDown={(e) => { if (e.key === 'Enter' && !isGeneratingScript) generateScript?.(); }}
                />
                <button
                  type="button"
                  onClick={() => generateScript?.()}
                  disabled={isGeneratingScript}
                  className={`hidden sm:flex px-4 py-2 rounded-xl text-xs font-semibold transition-colors items-center gap-1.5 shrink-0 cursor-pointer ${isGeneratingScript ? 'bg-neutral-800 text-neutral-500' : 'bg-white text-neutral-950 hover:bg-neutral-200'}`}
                >
                  {isGeneratingScript ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
                  {activeTab === 'podcast' ? 'Podcast' : script.trim() ? 'Rewrite Script' : 'Write Script'}
                </button>
                <button
                  type="button"
                  onClick={() => { void prepareVideoFromScript(); }}
                  disabled={!script || isPreparingVideo}
                  className={`hidden sm:flex px-4 py-2 rounded-xl text-xs font-semibold transition-colors items-center gap-1.5 cursor-pointer ${!script || isPreparingVideo ? 'bg-neutral-800 text-neutral-500' : 'bg-[#c8f135] hover:bg-[#d8f85d] text-neutral-950'}`}
                >
                  {(isGeneratingSplitPrompt || isGeneratingGeneralPrompt) ? <Loader2 className="size-3.5 animate-spin" /> : <Film className="size-3.5" />}
                  Video
                </button>
                <div className="grid w-full grid-cols-2 gap-2 sm:hidden">
                  <button
                    type="button"
                    onClick={() => generateScript?.()}
                    disabled={isGeneratingScript}
                    className="min-h-11 rounded-xl bg-white hover:bg-neutral-200 text-neutral-950 px-3 text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    {isGeneratingScript ? <Loader2 className="size-4 mx-auto animate-spin" /> : <span className="flex items-center justify-center gap-1.5"><Sparkles className="size-3.5" />{script.trim() ? 'Rewrite Script' : 'Write Script'}</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => { void prepareVideoFromScript(); }}
                    disabled={!script.trim() || isPreparingVideo}
                    className="min-h-11 rounded-xl bg-[#c8f135] hover:bg-[#d8f85d] text-neutral-950 px-3 text-xs font-semibold disabled:bg-neutral-800 disabled:text-neutral-500 cursor-pointer transition-colors"
                  >
                    {isPreparingVideo ? <Loader2 className="size-4 mx-auto animate-spin" /> : <span className="flex items-center justify-center gap-1.5"><Film className="size-3.5" />Open Video</span>}
                  </button>
                </div>
              </div>
            </React.Fragment>
          )}

          {/* ════════════════ TALKING HEAD VIDEO TAB ════════════════ */}
          {chatTab === 'video' && activeTab === 'talking-head' && (
            <TalkingHeadTab />
          )}

          {/* ════════════════ VIDEO TAB ════════════════ */}
          {chatTab === 'video' && activeTab !== 'talking-head' && (
            <VideoTab />
          )}
          </>}
        </motion.div>
      </motion.div>
    </div>
  );
}

