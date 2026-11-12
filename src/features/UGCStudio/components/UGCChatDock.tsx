import React from 'react';
import { motion } from 'motion/react';
import {
  Camera, FileText, Film, Layout, RotateCcw,
  Folder, Trash2, Loader2, Sparkles, ChevronDown, ChevronUp, X, Send,
  Upload, Volume2, Wand2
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
    voiceSampleFile,
    voiceSampleName,
    voiceTranscript,
    voiceStyle,
    isAnalyzingVoice,
    handleVoiceSampleUpload,
    analyzeVoiceSample,
    setVoiceSampleFile,
    setVoiceSampleName,
    setVoiceStyle,
    setVoiceTranscript,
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
      className={`absolute left-1/2 -translate-x-1/2 z-[60] md:z-20 px-3 sm:px-4 pb-4 transition-[width,bottom] duration-150 ease-out ${isSidebarOpen ? 'w-[min(100%,59rem)]' : 'w-[min(100%,67rem)]'}`}
      style={{ bottom: keyboardViewport.open ? `${keyboardViewport.bottomInset}px` : 0 }}
    >
      <motion.div
        initial={isMobile ? false : { y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className={`bg-[#0c1118]/95 backdrop-blur-2xl border ${isChatCollapsed ? 'border-[#c8f135]/35 shadow-[0_-10px_38px_rgba(0,0,0,0.52),0_0_24px_rgba(200,241,53,0.08)]' : 'border-[#c8f135]/20 shadow-[0_-18px_60px_rgba(0,0,0,0.62)]'} ring-1 ring-white/[0.035] rounded-2xl transition-all duration-300 overflow-visible`}
      >
        {/* Tab switcher: Script | Video */}
        <div className="relative z-50 flex flex-col md:flex-row md:items-center gap-2 md:gap-0 border-b border-white/[0.09] bg-white/[0.015] p-2 md:p-0">
          <div className="flex items-center gap-0 w-full md:w-auto pr-11 md:pr-0">
            {([
              { id: 'script' as const, label: activeTab === 'podcast' ? 'Podcast Script' : activeTab === 'talking-head' ? 'Image' : 'Script', icon: activeTab === 'talking-head' ? Camera : FileText },
              { id: 'video' as const, label: activeTab === 'podcast' ? 'Podcast Clip' : activeTab === 'talking-head' ? 'Talking Head Video' : 'Video', icon: Film },
            ] as {id: 'script'|'video', label: string, icon: any}[]).map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  if (tab.id === 'video' && activeTab === 'ugc') {
                    void prepareVideoFromScript();
                  } else {
                    setChatTab(tab.id);
                    setIsChatCollapsed(false);
                  }
                }}
                disabled={tab.id === 'video' && activeTab === 'ugc' && (!script.trim() || isPreparingVideo)}
                className={`flex-grow md:flex-grow-0 flex items-center justify-center gap-1.5 px-4 md:px-5 py-2.5 text-[9px] font-black uppercase tracking-widest transition-all border-b-2 ${
                  chatTab === tab.id
                    ? 'border-[#c8f135] text-[#c8f135] bg-[#c8f135]/[0.08]'
                    : tab.id === 'video' && activeTab === 'ugc' && (!script.trim() || isPreparingVideo)
                      ? 'border-transparent text-white/15 cursor-not-allowed'
                      : 'border-transparent text-slate-400/70 hover:text-slate-100 hover:bg-white/[0.035]'
                }`}
              >
                <tab.icon size={10} />
                {tab.label}
              </button>
            ))}
            {isMobile && activeTab === 'ugc' && chatTab === 'video' && (
              <div className="shrink-0 pl-1">
                <Dropdown
                  label=""
                  value={aspectRatio}
                  options={['9:16', '16:9', '1:1']}
                  onChange={ratio => setAspectRatio(ratio as any)}
                  direction="up"
                  icon={Layout}
                  className="w-[66px] shrink-0"
                />
              </div>
            )}
          </div>
          {/* Script-tab dropdowns pushed right */}
          {chatTab === 'script' && !isChatCollapsed && (
            <div className="ml-0 md:ml-auto flex items-center gap-1.5 px-2 md:px-3 overflow-x-auto no-scrollbar py-1" style={{ scrollbarWidth: 'none' }}>
              <Dropdown label="" value={language} options={LANGUAGES} onChange={setLanguage} direction="up" className="w-[62px] md:w-[72px] shrink-0" />
              <Dropdown label="" value={voice} options={VOICES} onChange={setVoice} direction="up" className="w-[54px] md:w-[66px] shrink-0" />

              <div className="flex items-center rounded-xl border border-white/[0.13] bg-[#0a0f15] p-1 shrink-0 shadow-inner shadow-black/30">
                <button type="button" onClick={() => setMultiShotPrompt(false)} aria-pressed={!multiShotPrompt} className={`px-2.5 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-wider transition-all ${!multiShotPrompt ? 'bg-[#c8f135]/[0.14] text-[#c8f135] ring-1 ring-[#c8f135]/25' : 'text-slate-400 hover:text-white'}`}>Normal</button>
                <button type="button" onClick={() => setMultiShotPrompt(true)} aria-pressed={multiShotPrompt} className={`px-2.5 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-wider transition-all ${multiShotPrompt ? 'bg-[#c8f135]/[0.14] text-[#c8f135] ring-1 ring-[#c8f135]/25' : 'text-slate-400 hover:text-white'}`}>Multi-Shot</button>
              </div>

              <Dropdown label="" value={scriptDuration} options={['15 seconds', '30 seconds', '45 seconds', '60 seconds']} onChange={setScriptDuration} direction="up" className="w-[68px] md:w-[82px] shrink-0" />
              <Dropdown
                label=""
                value={SCRIPT_TONES[selectedScriptTone] ? SCRIPT_TONES[selectedScriptTone].name : selectedScriptTone}
                options={Object.values(SCRIPT_TONES).map((t: any) => `${t.category}: ${t.name}`)}
                onChange={(val: string) => {
                  const key = Object.keys(SCRIPT_TONES).find(k => `${SCRIPT_TONES[k].category}: ${SCRIPT_TONES[k].name}` === val);
                  if (key) setSelectedScriptTone(key);
                }}
                direction="up"
                className="w-[70px] md:w-[96px] shrink-0"
              />
            </div>
          )}

          {/* Collapse / expand toggle — far right */}
          <button
            onClick={() => setIsChatCollapsed(!isChatCollapsed)}
            title={isChatCollapsed ? 'Expand chat' : 'Collapse chat'}
            className="absolute right-2 top-1.5 md:relative md:right-0 md:top-0 md:ml-auto md:mr-2 shrink-0 w-10 h-10 flex items-center justify-center rounded-xl bg-gradient-to-br from-[#c8f135]/20 to-cyan-300/10 border border-[#c8f135]/55 text-[#eaff9d] shadow-[0_0_0_2px_rgba(200,241,53,0.12),0_0_18px_rgba(200,241,53,0.20)] hover:shadow-[0_0_0_3px_rgba(200,241,53,0.18),0_0_24px_rgba(200,241,53,0.34)] hover:scale-105 active:scale-95 transition-all animate-[pulse_2.4s_ease-in-out_infinite]"
          >
            <motion.div animate={{ y: isChatCollapsed ? [0, -2, 0] : [0, 2, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}>
              {isChatCollapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </motion.div>
          </button>
        </div>

        {/* Collapsible body */}
        <motion.div
          initial={false}
          animate={{ height: isChatCollapsed ? 62 : 'auto', opacity: 1 }}
          transition={{ duration: 0.22, ease: 'easeInOut' }}
          className={`max-h-[68vh] md:max-h-[72vh] ${isChatCollapsed ? 'overflow-hidden' : 'overflow-y-auto custom-scrollbar'} ${keyboardViewport.open ? 'overscroll-contain touch-pan-y' : ''}`}
          style={{
            overflowX: 'hidden',
            ...(keyboardViewport.open ? {
              maxHeight: `${Math.max(96, keyboardViewport.height - 92)}px`,
              WebkitOverflowScrolling: 'touch' as const,
            } : {}),
          }}
        >
          {isChatCollapsed ? (
            <div className="h-[62px] flex items-center gap-2 px-2.5 py-2 border-t border-[#c8f135]/20 bg-gradient-to-r from-[#c8f135]/[0.045] via-[#101720] to-cyan-300/[0.045]">
              <div className="flex-1 min-w-0 rounded-xl border border-[#c8f135]/30 bg-[#080d12]/80 focus-within:border-[#c8f135]/70 focus-within:ring-2 focus-within:ring-[#c8f135]/10 transition-all">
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
                  placeholder={chatTab === 'video' ? 'Describe your video…' : 'Tell AI what to create…'}
                  className="w-full h-9 max-h-9 resize-none bg-transparent px-3 py-2 text-[11px] leading-5 text-slate-100 placeholder:text-slate-500 focus:outline-none"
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
                title={chatTab === 'video' ? 'Generate video' : 'Generate script'}
                className="h-10 w-10 shrink-0 flex items-center justify-center rounded-xl bg-[#c8f135] text-[#08110b] shadow-[0_4px_16px_rgba(200,241,53,0.18)] hover:brightness-110 active:scale-95 disabled:opacity-40 transition-all"
              >
                {isGeneratingVideo || isGeneratingScript ? <Loader2 size={15} className="animate-spin" /> : chatTab === 'video' ? <Send size={15} /> : <Sparkles size={15} />}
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
                <div className="flex items-center gap-2 px-4 pt-2">
                  <div className="relative group/att">
                    <img src={resolveUrl(attachedRefImage)} alt="ref" className="w-10 h-10 rounded-lg object-cover border border-[#c8f135]/50 ring-2 ring-[#c8f135]/10 shadow-lg" />
                    <button
                      onClick={() => setAttachedRefImage(null)}
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center opacity-0 group-hover/att:opacity-100 transition-opacity"
                    >
                      <X size={8} className="text-white" />
                    </button>
                  </div>
                  <span className="text-[8px] text-[#c8f135] font-black uppercase tracking-widest">Image attached · use as video reference</span>
                </div>
              )}

              {/* Script textarea */}
              <div className="relative px-4 pt-2">
                {(isGeneratingScript || isExtractingPrompts) && (
                  <div className="absolute inset-x-4 inset-y-2 z-10 bg-black/60 backdrop-blur-sm rounded-xl flex items-center justify-center gap-2">
                    <div className="flex gap-1">{[0,1,2].map(i => <div key={i} className="w-1.5 h-1.5 bg-[#c8f135] rounded-full animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />)}</div>
                    <p className="text-[10px] font-mono text-[#c8f135] uppercase tracking-widest animate-pulse">{isExtractingPrompts ? 'Extracting prompts...' : activeTab === 'podcast' ? 'Writing podcast...' : 'Writing script...'}</p>
                  </div>
                )}
                <FastScriptTextarea
                  value={script}
                  onChange={(val) => setScript(val)}
                  className="w-full h-28 bg-[#101720] border border-white/[0.12] rounded-xl font-sans text-sm text-slate-100 resize-none focus:outline-none focus:border-[#c8f135]/45 placeholder-slate-500 leading-relaxed px-4 py-3 pr-10 transition-colors"
                  placeholder={activeTab === 'podcast' ? 'Your podcast script will appear here — or type episode direction...' : 'Your UGC script will appear here — or type your creative direction...'}
                />
                {script && !isGeneratingScript && !isExtractingPrompts && (
                  <button
                    onClick={() => generateScript?.()}
                    title="Rewrite script using the current settings"
                    aria-label="Rewrite script"
                    className="absolute right-6 top-3 flex items-center gap-1 rounded-full bg-white/[0.06] border border-white/[0.12] px-2 py-1.5 text-[8px] font-bold uppercase tracking-wide text-slate-300 hover:text-[#c8f135] hover:bg-[#c8f135]/10 hover:border-[#c8f135]/35 hover:scale-105 active:scale-95 transition-all duration-200"
                  >
                    <RotateCcw size={12} />
                    <span>Rewrite</span>
                  </button>
                )}
              </div>

              {/* Bottom action bar */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 px-3 sm:px-4 pb-3">
                {/* Folder Selector Pill */}
                <div className="hidden sm:flex items-center gap-1 bg-white/[0.035] hover:bg-white/[0.07] border border-white/[0.11] rounded-xl px-2 py-1.5 shrink-0 transition-colors">
                  <Folder size={11} className="text-[#c8f135]" />
                  <select 
                    className="bg-transparent text-white hover:text-[#c8f135] text-[10px] font-bold focus:outline-none max-w-[110px] cursor-pointer transition-colors"
                    value={activeProjectId}
                    title="Select Active Folder"
                    onChange={(e) => setActiveProjectId(e.target.value)}
                  >
                    <option value="all" className="bg-[#1e1e24] text-[#c8f135]">📁 All Folders</option>
                    {projects.map((p: any) => (
                      <option key={p.id} value={p.id} className="bg-[#1e1e24] text-white">{p.name}</option>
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
                      title="Delete active folder"
                      className="p-1 text-white/30 hover:text-red-400 transition-colors rounded-lg hover:bg-white/10 ml-0.5"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={userPrompt}
                  onChange={(e) => setUserPrompt(e.target.value)}
                  placeholder={activeTab === 'podcast' ? 'Podcast direction (topic, host angle, product talking points...)' : 'Creative direction (e.g. energetic demo, focus on results...)'}
                  className="w-full sm:flex-1 min-w-0 sm:min-w-[140px] bg-[#101720] border border-white/[0.12] rounded-xl px-3 py-2 text-[11px] text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#c8f135]/50 transition-colors"
                  onKeyDown={(e) => { if (e.key === 'Enter' && !isGeneratingScript) generateScript?.(); }}
                />
                <button
                  onClick={() => generateScript?.()}
                  disabled={isGeneratingScript}
                  className={`hidden sm:flex px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all items-center gap-1.5 shrink-0 ${isGeneratingScript ? 'bg-white/5 text-white/25' : 'bg-[#c8f135]/[0.12] border border-[#c8f135]/35 text-[#c8f135] hover:bg-[#c8f135] hover:text-[#07130F]'}`}
                >
                  {isGeneratingScript ? <Loader2 size={10} className="animate-spin" /> : <Sparkles size={10} />}
                  {activeTab === 'podcast' ? 'Podcast' : script.trim() ? 'Rewrite Script' : 'Write Script'}
                </button>
                <button
                  onClick={() => { void prepareVideoFromScript(); }}
                  disabled={!script || isPreparingVideo}
                  className={`hidden sm:flex px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all items-center gap-1.5 ${!script || isPreparingVideo ? 'bg-white/5 text-white/25' : 'bg-[#c8f135]/[0.12] border border-[#c8f135]/35 text-[#c8f135] hover:bg-[#c8f135] hover:text-[#07130F]'}`}
                >
                  {(isGeneratingSplitPrompt || isGeneratingGeneralPrompt) ? <Loader2 size={10} className="animate-spin" /> : <Film size={10} />}
                  Video
                </button>
                <div className="grid w-full grid-cols-2 gap-2 sm:hidden">
                  <button
                    type="button"
                    onClick={() => generateScript?.()}
                    disabled={isGeneratingScript}
                    className="min-h-12 rounded-xl border border-[#eaff9d]/70 bg-gradient-to-br from-[#e7ff86] via-[#c8f135] to-[#a9df27] px-3 text-[10px] font-black uppercase tracking-wide text-[#07130F] shadow-[0_6px_20px_rgba(157,213,31,0.24),inset_0_1px_0_rgba(255,255,255,0.55)] disabled:opacity-60"
                  >
                    {isGeneratingScript ? <Loader2 size={14} className="mx-auto animate-spin" /> : <span className="flex items-center justify-center gap-2"><Sparkles size={14} />{script.trim() ? 'Rewrite Script' : 'Generate Script'}</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => { void prepareVideoFromScript(); }}
                    disabled={!script.trim() || isPreparingVideo}
                    className="min-h-12 rounded-xl border border-[#c8f135]/45 bg-[#c8f135]/[0.11] px-3 text-[10px] font-black uppercase tracking-wide text-[#dfff79] disabled:border-white/10 disabled:bg-white/[0.04] disabled:text-white/30"
                  >
                    {isPreparingVideo ? <Loader2 size={14} className="mx-auto animate-spin" /> : <span className="flex items-center justify-center gap-2"><Film size={14} />Open Video</span>}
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
      {isMobile && activeTab === 'ugc' && (
        <div className="mt-1.5 rounded-xl border border-violet-300/25 bg-[#0c1118]/95 px-2.5 py-2 shadow-[0_6px_22px_rgba(0,0,0,0.35)]">
          <div className="flex items-center gap-2">
            <Volume2 size={14} className="shrink-0 text-violet-200" />
            <span className="min-w-0 flex-1 truncate text-[9px] font-black uppercase tracking-wider text-violet-100">Voice Sample</span>
            {voiceSampleName && <span className="max-w-[90px] truncate text-[8px] text-[#c8f135]">{voiceSampleName}</span>}
            {voiceSampleFile && !voiceTranscript && (
              <button
                type="button"
                onClick={() => void analyzeVoiceSample()}
                disabled={isAnalyzingVoice}
                className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#c8f135] px-2.5 text-[8px] font-black uppercase tracking-wide text-[#07130F] disabled:opacity-60"
              >
                {isAnalyzingVoice ? <Loader2 size={11} className="animate-spin" /> : <Wand2 size={11} />}
                {isAnalyzingVoice ? 'Extracting' : 'Extract voice'}
              </button>
            )}
            <label className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-violet-200/30 bg-violet-300/[0.08] px-2.5 text-[8px] font-bold uppercase tracking-wide text-violet-100 hover:bg-violet-300/[0.15]">
              <input type="file" accept="audio/*,video/*" onChange={handleVoiceSampleUpload} className="sr-only" />
              <Upload size={11} />
              {voiceSampleFile ? 'Change' : 'Upload'}
            </label>
            {voiceSampleFile && (
              <button
                type="button"
                aria-label="Remove voice sample"
                onClick={() => {
                  setVoiceSampleFile(null);
                  setVoiceSampleName(null);
                  setVoiceStyle('');
                  setVoiceTranscript('');
                }}
                className="flex h-8 w-7 shrink-0 items-center justify-center rounded-lg text-white/55 hover:bg-white/10 hover:text-white"
              >
                <X size={13} />
              </button>
            )}
          </div>
          {(voiceTranscript || voiceStyle) && (
            <p className="mt-1.5 truncate border-t border-white/[0.07] pt-1.5 text-[8px] text-white/55">
              Voice analyzed{voiceStyle ? ` · ${voiceStyle}` : ''}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

