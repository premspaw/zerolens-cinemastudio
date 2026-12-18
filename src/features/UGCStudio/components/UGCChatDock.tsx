import React from 'react';
import { motion } from 'motion/react';
import {
  Camera, FileText, Film, Layout, RotateCcw,
  Loader2, Sparkles, ChevronDown, ChevronUp, X, Send, ClipboardPaste, SlidersHorizontal
} from 'lucide-react';
import { Dropdown } from './Dropdown';
import { FastScriptTextarea } from './FastScriptTextarea';
import SplitScenesPanel from './SplitScenesPanel';
import { TalkingHeadTab } from './TalkingHeadTab';
import VideoTab from './VideoTab';
import { LANGUAGES, VOICES, TALKING_HEAD_TEMPLATES } from '../constants/sceneTemplates';
import { UGC_SCRIPT_DURATION_OPTIONS, parseUgcDurationSec, getUgcClipDurations, analyzeUgcScriptWordBudget } from '../utils/ugcConstants';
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
    videoGenMode,
    setMobileTab,
    setGalleryTab,
  } = useUGC();
  const isMultiRef = videoOutputMode === 'multi-ref';
  const isPreparingVideo = isGeneratingScript || isGeneratingAudio || isGeneratingSplitPrompt || isGeneratingGeneralPrompt;
  const [mobileSettingsOpen, setMobileSettingsOpen] = React.useState(false);
  const currentDurationSec = parseUgcDurationSec(scriptDuration, 15);
  const wordBudget = React.useMemo(
    () => analyzeUgcScriptWordBudget(script, currentDurationSec),
    [script, currentDurationSec]
  );

  const handlePasteToScript = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim()) {
        setScript(clip.trim());
        showToast?.('Pasted from clipboard', 'success');
      } else {
        showToast?.('Clipboard is empty', 'info');
      }
    } catch {
      showToast?.('Tap inside the box and long-press to Paste', 'info');
    }
  };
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
    const totalDuration = parseUgcDurationSec(scriptDuration, 15);
    const clipDurations = getUgcClipDurations(totalDuration, videoGenMode);
    const expectedSceneCount = clipDurations.length;
    const getClipWindow = (index: number) => {
      const start = clipDurations.slice(0, index).reduce((sum, sec) => sum + sec, 0);
      const duration = clipDurations[index] || 15;
      return { start, end: start + duration, duration };
    };
    const stamp = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (
      splitScenes.length === expectedSceneCount &&
      splitScenes.length > 0 &&
      spokenDialog === script &&
      splitScenes.every((scene, idx) => (scene.duration || 15) === clipDurations[idx])
    ) {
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
      const targetSceneCount = clipDurations.length;
      const dialogueByScene: string[][] = Array.from({ length: targetSceneCount }, () => []);
      for (let i = 1; i < parts.length; i += 2) {
        const timeRange = parts[i].replace(/[\[\]]/g, '').trim();
        let segmentText = parts[i + 1]?.trim() || '';
        if (segmentText) {
          segmentText = segmentText.replace(/^(HOOK|PAYOFF|CTA|SCENE\s*\d*|INTRO|OUTRO|BODY|SCENE)\b\s*[:\-–\s,]*\s*/i, '').trim();
          const times = timeRange.match(/^(\d+):(\d+)\s*[-–]\s*(\d+):(\d+)$/);
          const startSeconds = times ? Number(times[1]) * 60 + Number(times[2]) : 0;
          let sceneIndex = targetSceneCount - 1;
          for (let idx = 0; idx < targetSceneCount; idx++) {
            const win = getClipWindow(idx);
            if (startSeconds < win.end) {
              sceneIndex = idx;
              break;
            }
          }
          dialogueByScene[sceneIndex].push(segmentText);
        }
      }

      let sceneDialogues = dialogueByScene.map(partsForScene => partsForScene.join(' ').trim());
      if (sceneDialogues.filter(Boolean).length < targetSceneCount) {
        const allDialogue = sceneDialogues.filter(Boolean).join(' ');
        const words = allDialogue.split(/\s+/).filter(Boolean);
        let wordCursor = 0;
        sceneDialogues = clipDurations.map((dur, index) => {
          if (index === targetSceneCount - 1) return words.slice(wordCursor).join(' ');
          const count = Math.max(1, Math.round((words.length * dur) / totalDuration));
          const slice = words.slice(wordCursor, wordCursor + count).join(' ');
          wordCursor += count;
          return slice;
        });
      }
      sceneDialogues.forEach((dialog, sceneIndex) => {
        if (!dialog) return;
        const win = getClipWindow(sceneIndex);
        parsed.push({
          label: `Scene ${sceneIndex + 1} [${stamp(win.start)} - ${stamp(win.end)}]`,
          dialog,
          duration: win.duration,
          prompt: getInitialPrompt(dialog, sceneIndex),
          ...(sceneIndex === 0 && attachedRefImage ? { refImage: attachedRefImage, refImages: [attachedRefImage] } : {}),
        } as any);
      });
    } else if (hasAlignedGeneratedScenes) {
      generatedSceneDialogues.forEach((dialog, sceneIndex) => {
        const win = getClipWindow(sceneIndex);
        parsed.push({
          label: `Scene ${sceneIndex + 1} [${stamp(win.start)} - ${stamp(win.end)}]`,
          dialog,
          duration: win.duration,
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
      const targetSceneCount = clipDurations.length;
      const words = cleanText.split(/\s+/).filter(Boolean);
      let wordCursor = 0;
      clipDurations.forEach((dur, index) => {
        const dialog = index === targetSceneCount - 1
          ? words.slice(wordCursor).join(' ')
          : (() => {
              const count = Math.max(1, Math.round((words.length * dur) / totalDuration));
              const slice = words.slice(wordCursor, wordCursor + count).join(' ');
              wordCursor += count;
              return slice;
            })();
        if (!dialog) return;
        const win = getClipWindow(index);
        parsed.push({
          label: `Scene ${index + 1} [${stamp(win.start)} - ${stamp(win.end)}]`,
          dialog,
          duration: win.duration,
          prompt: getInitialPrompt(dialog, index),
          ...(index === 0 && attachedRefImage ? { refImage: attachedRefImage, refImages: [attachedRefImage] } : {}),
        } as any);
      });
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
          ? 'relative w-full z-10 p-0 transition-all duration-500 ease-out'
          : `absolute left-1/2 -translate-x-1/2 z-30 px-3 sm:px-4 pb-4 transition-all duration-500 ease-out ${
              isSidebarOpen ? 'w-[min(100%,59rem)]' : 'w-[min(100%,67rem)]'
            }`
      }
      style={!isMobile && keyboardViewport.open ? { bottom: `${keyboardViewport.bottomInset}px` } : !isMobile ? { bottom: 0 } : undefined}
    >
      <motion.div
        initial={isMobile ? false : { y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className={`bg-gradient-to-b from-[#141926]/95 to-[#0B0E16]/95 backdrop-blur-2xl transition-all duration-500 overflow-visible ${
          isMobile
            ? 'border-t rounded-t-2xl rounded-b-none border-white/[0.12]'
            : 'border rounded-3xl border-white/[0.12] shadow-[0_24px_70px_rgba(0,0,0,0.85),0_0_32px_rgba(213,255,64,0.07),inset_0_1px_0_rgba(255,255,255,0.14)]'
        }`}
      >
        {/* Tab switcher: Script | Video */}
        <div className="relative z-30 flex flex-col md:flex-row md:items-center gap-1.5 border-b border-white/[0.08] bg-[#090B11]/60 px-2.5 py-2 rounded-t-3xl">
          <div className="flex items-center gap-1 w-full md:w-auto p-1 rounded-2xl bg-[#06080C] border border-white/[0.08] shadow-[inset_0_2px_5px_rgba(0,0,0,0.85)]">
            {([
              { id: 'script' as const, label: activeTab === 'podcast' ? 'Podcast Script' : activeTab === 'talking-head' ? 'Image' : 'Script', icon: activeTab === 'talking-head' ? Camera : FileText },
              { id: 'video' as const, label: activeTab === 'podcast' ? 'Podcast Clip' : activeTab === 'talking-head' ? 'Talking Head Video' : 'Video', icon: Film },
            ] as {id: 'script'|'video', label: string, icon: any}[]).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'video' && activeTab === 'ugc' && script.trim()) {
                    void prepareVideoFromScript();
                  } else {
                    setChatTab(tab.id);
                    setIsChatCollapsed(false);
                  }
                }}
                disabled={tab.id === 'video' && activeTab === 'ugc' && isPreparingVideo}
                className={`flex-grow md:flex-grow-0 flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer touch-manipulation ${
                  chatTab === tab.id
                    ? 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] border-t border-white/60 shadow-[0_2px_0_#6E8B10]'
                    : tab.id === 'video' && activeTab === 'ugc' && isPreparingVideo
                      ? 'text-neutral-600 cursor-not-allowed'
                      : 'text-[#9CA3AF] hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <tab.icon className="size-3.5" />
                {tab.label}
              </button>
            ))}
            {/* Mobile collapse / expand chevron inline with Script | Video tabs */}
            {isMobile && (
              <button
                type="button"
                onClick={() => setIsChatCollapsed(!isChatCollapsed)}
                title={isChatCollapsed ? 'Expand dock' : 'Collapse dock'}
                aria-label={isChatCollapsed ? 'Expand dock' : 'Collapse dock'}
                className="shrink-0 size-8 flex items-center justify-center rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-white/[0.1] text-neutral-300 transition-colors cursor-pointer touch-manipulation"
              >
                {isChatCollapsed ? <ChevronUp className="size-4 text-[#c8f135]" /> : <ChevronDown className="size-4" />}
              </button>
            )}
          </div>
          {/* Mobile compact settings toggle strip (keeps prompt & buttons pinned above keyboard) */}
          {isMobile && chatTab === 'script' && !isChatCollapsed && (
            <button
              type="button"
              onClick={() => setMobileSettingsOpen(prev => !prev)}
              className="flex md:hidden items-center justify-between gap-2 px-3 py-1.5 border-t border-white/[0.06] text-[11px] text-neutral-300 hover:text-white cursor-pointer touch-manipulation"
            >
              <span className="flex items-center gap-1.5 min-w-0 truncate">
                <SlidersHorizontal className="size-3 text-[#c8f135] shrink-0" />
                <span className="truncate font-medium">
                  {language} · {SCRIPT_TONES[selectedScriptTone]?.name || 'Default'} · {scriptDuration.replace(' seconds', 's')} · {multiShotPrompt ? 'Multi-Shot' : 'Normal'}
                </span>
              </span>
              <ChevronDown className={`size-3.5 text-neutral-400 shrink-0 transition-transform duration-150 ${mobileSettingsOpen ? 'rotate-180 text-[#c8f135]' : ''}`} />
            </button>
          )}
          {/* Script-tab dropdowns (always visible on desktop; collapsible on mobile) */}
          {chatTab === 'script' && !isChatCollapsed && (!isMobile || mobileSettingsOpen) && (
            <div className="ml-0 md:ml-auto flex flex-wrap md:flex-nowrap items-center gap-1.5 px-2.5 py-2 md:px-3 md:py-0.5 border-t border-white/[0.06] md:border-t-0">
              <div className={onboardingStep === 3 ? 'rounded-xl ring-1 ring-[#c8f135]/75 shadow-[0_0_14px_rgba(200,241,53,0.2)]' : ''}>
                <Dropdown label="" value={language} options={LANGUAGES} onChange={setLanguage} direction="up" menuWidth={170} className="min-w-[82px] md:w-[86px] shrink-0" />
              </div>
              <Dropdown label="" value={voice} options={VOICES} onChange={setVoice} direction="up" menuWidth={150} className="min-w-[78px] md:w-[80px] shrink-0" />

              <Dropdown
                label=""
                ariaLabel="Shot Mode"
                value={multiShotPrompt ? 'multi-shot' : 'normal'}
                options={[
                  { value: 'normal', label: 'Normal', badge: '1-Take' },
                  { value: 'multi-shot', label: 'Multi-Shot', badge: 'Cuts' },
                ]}
                onChange={(val: string) => setMultiShotPrompt(val === 'multi-shot')}
                direction="up"
                menuWidth={165}
                className="min-w-[92px] md:w-[98px] shrink-0"
              />

              <Dropdown label="" value={scriptDuration} options={[...UGC_SCRIPT_DURATION_OPTIONS]} onChange={setScriptDuration} direction="up" menuWidth={145} className="min-w-[92px] md:w-[96px] shrink-0" />
              <Dropdown
                label=""
                value={selectedScriptTone}
                options={Object.entries(SCRIPT_TONES).map(([key, t]: [string, any]) => ({ value: key, label: t.name, badge: t.category }))}
                onChange={setSelectedScriptTone}
                direction="up"
                menuWidth={260}
                className="min-w-[116px] md:w-[136px] shrink-0"
              />
            </div>
          )}

          {/* Collapse / expand toggle — desktop floating dock only */}
          <button
            type="button"
            onClick={() => setIsChatCollapsed(!isChatCollapsed)}
            title={isChatCollapsed ? 'Expand dock' : 'Collapse dock'}
            aria-label={isChatCollapsed ? 'Expand dock' : 'Collapse dock'}
            className="hidden md:flex md:ml-auto md:mr-2 shrink-0 size-9 items-center justify-center rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-white/[0.1] text-neutral-200 transition-colors cursor-pointer"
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
              ? `${isChatCollapsed ? 'overflow-hidden' : 'max-h-[58dvh] overflow-y-auto overscroll-contain custom-scrollbar'}`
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
                  else {
                    setGalleryTab?.('video');
                    if (isMobile) setMobileTab?.('gallery');
                    if (isMultiRef) void generateAllSceneVideos();
                    else void generateVideo(videoPrompt || undefined);
                  }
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
              <div className="relative px-2.5 sm:px-4 pt-2">
                {(isGeneratingScript || isExtractingPrompts) && (
                  <div className="absolute inset-x-2.5 sm:inset-x-4 inset-y-2 z-10 bg-black/65 backdrop-blur-sm rounded-xl flex items-center justify-center gap-2">
                    <Loader2 className="size-4 animate-spin text-[#c8f135]" />
                    <p className="text-xs font-medium text-[#c8f135]">{isExtractingPrompts ? 'Extracting prompts' : activeTab === 'podcast' ? 'Writing podcast' : 'Writing script'}</p>
                  </div>
                )}
                <FastScriptTextarea
                  value={script}
                  onChange={(val) => setScript(val)}
                  className="w-full h-24 sm:h-28 bg-[#07090D] border border-white/[0.1] shadow-[inset_0_2px_8px_rgba(0,0,0,0.85)] rounded-2xl font-sans text-[16px] sm:text-sm text-neutral-100 resize-none focus:outline-none focus:border-[#D5FF40]/70 placeholder:text-[#6B7280] leading-relaxed px-3.5 py-2.5 pr-20 transition-colors select-text touch-manipulation"
                  placeholder={activeTab === 'podcast' ? 'Paste or write your podcast script...' : 'Paste or write your UGC script here...'}
                />
                {!isGeneratingScript && !isExtractingPrompts && (
                  <div className="absolute right-4 sm:right-5 top-3.5 flex items-center gap-1">
                    {!script ? (
                      <button
                        type="button"
                        onClick={handlePasteToScript}
                        title="Paste script from clipboard"
                        aria-label="Paste script"
                        className="flex items-center gap-1 rounded-lg bg-neutral-900 border border-white/[0.12] px-2 py-1 text-[11px] font-medium text-[#c8f135] hover:bg-neutral-800 transition-colors cursor-pointer touch-manipulation"
                      >
                        <ClipboardPaste className="size-3" />
                        <span>Paste</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => generateScript?.()}
                          title="Rewrite script using the current settings"
                          aria-label="Rewrite script"
                          className="flex items-center gap-1 rounded-lg bg-neutral-900 border border-white/[0.1] px-2 py-1 text-[11px] font-medium text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer touch-manipulation"
                        >
                          <RotateCcw className="size-3" />
                          <span>Rewrite</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setScript('')}
                          title="Clear script"
                          aria-label="Clear script"
                          className="p-1 rounded-lg bg-neutral-900 border border-white/[0.1] text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer touch-manipulation"
                        >
                          <X className="size-3" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Natural UGC Overflow Warning (only appears when script exceeds target word limit) */}
              {wordBudget.isOverBudget && (
              <div className="px-2.5 sm:px-4 pt-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] border transition-colors bg-red-500/10 border-red-500/35 text-red-200">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono font-bold tabular-nums text-red-400">
                      {wordBudget.wordCount} / {wordBudget.maxWords} words
                    </span>
                    <span className="text-neutral-500">·</span>
                    <span className="truncate">
                      +{wordBudget.overflowWords} extra words for {currentDurationSec}s UGC
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {wordBudget.recommendedDurationSec > currentDurationSec ? (
                      <button
                        type="button"
                        onClick={() => {
                          const nextLabel = `${wordBudget.recommendedDurationSec} seconds`;
                          setScriptDuration(nextLabel);
                          showToast?.(
                            `Duration extended to ${wordBudget.recommendedDurationSec}s to fit your script naturally.`,
                            'success'
                          );
                        }}
                        className="rounded-lg bg-red-500/25 hover:bg-red-500/35 border border-red-400/40 px-2 py-0.5 text-[10.5px] font-bold text-red-100 cursor-pointer transition-colors"
                      >
                        {wordBudget.needsExtraBatch
                          ? `Batch +${wordBudget.recommendedDurationSec - currentDurationSec}s (${wordBudget.recommendedDurationSec}s)`
                          : `Extend to ${wordBudget.recommendedDurationSec}s`}
                      </button>
                    ) : (
                      <span className="rounded-lg bg-red-500/20 px-2 py-0.5 text-[10px] font-semibold text-red-300">
                        Trim ~{wordBudget.overflowWords} words or split +10s
                      </span>
                    )}
                  </div>
                </div>

                {/* Red-marked overflow preview when pasted/typed script exceeds target */}
                {wordBudget.overflowText && (
                  <div className="mt-1 rounded-xl border border-red-500/30 bg-red-950/30 px-2.5 py-1.5 text-[11px] leading-relaxed">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-red-400 mr-1.5">
                      Over {currentDurationSec}s limit:
                    </span>
                    <span className="bg-red-500/25 text-red-200 underline decoration-red-400/80 decoration-wavy px-1 py-0.5 rounded">
                      {wordBudget.overflowText}
                    </span>
                  </div>
                )}
              </div>
              )}

              {/* Bottom action bar */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2 px-2 sm:px-4 pt-1.5 sm:pt-2 pb-2 sm:pb-3">
                <input
                  type="text"
                  value={userPrompt}
                  onChange={(e) => setUserPrompt(e.target.value)}
                  placeholder={activeTab === 'podcast' ? 'Podcast direction (topic, host angle)' : 'Direction or prompt notes...'}
                  className="w-full sm:flex-1 min-w-0 sm:min-w-[140px] bg-[#07090D] border border-white/[0.1] shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)] rounded-xl px-3.5 py-2 text-[16px] sm:text-xs text-neutral-100 placeholder:text-[#6B7280] focus:outline-none focus:border-[#D5FF40]/70 transition-colors select-text touch-manipulation"
                  onKeyDown={(e) => { if (e.key === 'Enter' && !isGeneratingScript) generateScript?.(); }}
                />
                <button data-zl-action="generate"
                  type="button"
                  onClick={() => generateScript?.()}
                  disabled={isGeneratingScript}
                  className={`hidden sm:flex px-4 py-2 rounded-xl text-xs font-extrabold transition-all items-center gap-1.5 shrink-0 cursor-pointer ${isGeneratingScript ? 'bg-neutral-800 text-neutral-500' : 'bg-gradient-to-b from-white to-neutral-200 hover:brightness-105 text-[#090B0F] shadow-[0_3px_0_#737373] active:translate-y-[1px] active:shadow-[0_1px_0_#737373]'}`}
                >
                  {isGeneratingScript ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
                  {activeTab === 'podcast' ? 'Podcast' : script.trim() ? 'Rewrite Script' : 'Write Script'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (script.trim()) void prepareVideoFromScript();
                    else { setChatTab('video'); setIsChatCollapsed(false); }
                  }}
                  disabled={isPreparingVideo}
                  className={`hidden sm:flex px-4 py-2 rounded-xl text-xs font-extrabold transition-all items-center gap-1.5 cursor-pointer ${isPreparingVideo ? 'bg-neutral-800 text-neutral-500' : 'bg-gradient-to-b from-[#E5FF73] via-[#D5FF40] to-[#BCE826] hover:brightness-105 text-[#090B0F] border-t border-white/60 shadow-[0_3px_0_#6E8B10,0_8px_20px_rgba(213,255,64,0.22)] active:translate-y-[1px] active:shadow-[0_1px_0_#6E8B10]'}`}
                >
                  {(isGeneratingSplitPrompt || isGeneratingGeneralPrompt) ? <Loader2 className="size-3.5 animate-spin" /> : <Film className="size-3.5" />}
                  Video
                </button>
                <div className="grid w-full grid-cols-2 gap-2 sm:hidden">
                  <button data-zl-action="generate"
                    type="button"
                    onClick={() => generateScript?.()}
                    disabled={isGeneratingScript}
                    className="min-h-10 rounded-xl bg-white hover:bg-neutral-200 text-neutral-950 px-3 text-xs font-semibold disabled:opacity-50 cursor-pointer touch-manipulation active:scale-[0.98] transition-all"
                  >
                    {isGeneratingScript ? <Loader2 className="size-4 mx-auto animate-spin" /> : <span className="flex items-center justify-center gap-1.5"><Sparkles className="size-3.5" />{script.trim() ? 'Rewrite Script' : 'Write Script'}</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (script.trim()) void prepareVideoFromScript();
                      else { setChatTab('video'); setIsChatCollapsed(false); }
                    }}
                    disabled={isPreparingVideo}
                    className="min-h-10 rounded-xl bg-[#c8f135] hover:bg-[#d8f85d] text-neutral-950 px-3 text-xs font-semibold disabled:bg-neutral-800 disabled:text-neutral-500 cursor-pointer touch-manipulation active:scale-[0.98] transition-all"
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

