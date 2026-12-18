import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ChevronDown, Zap, Layout, Clock, Sparkles, Loader2, Film, Camera, Activity, X } from 'lucide-react';
import { useUGC } from '../context/UGCContext';
import { TALKING_HEAD_TEMPLATES, TalkingHeadTemplate } from '../constants/sceneTemplates';
import { analyzeTalkingHeadMotion } from '../constants/prompts';
import DropUpPortal from './DropUpPortal';

export const TalkingHeadTab: React.FC = () => {
  const {
    thScript,
    setThScript,
    thEngine,
    setThEngine,
    videoResolution,
    setVideoResolution,
    thAspectRatio,
    setThAspectRatio,
    thDuration,
    setThDuration,
    thGeneratedImg,
    thIsGeneratingVideo,
    thVideoProgress,
    generateTalkingHeadVideo,
    getCurrentCost
  } = useUGC();

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('fast_pace');
  const [isMultiShot, setIsMultiShot] = useState<boolean>(true);
  const [showTemplatesDropdown, setShowTemplatesDropdown] = useState<boolean>(false);
  const [showMotionPopover, setShowMotionPopover] = useState<boolean>(false);

  const tplBtnRef = useRef<HTMLButtonElement>(null);
  const motionBtnRef = useRef<HTMLButtonElement>(null);

  const activeTemplate = useMemo(() => {
    return TALKING_HEAD_TEMPLATES.find(t => t.id === selectedTemplateId) || TALKING_HEAD_TEMPLATES[0];
  }, [selectedTemplateId]);

  // Dynamic Motion & Animation analysis computed directly from current script and template category
  const motionAnalysis = useMemo(() => {
    return analyzeTalkingHeadMotion(thScript, activeTemplate.category);
  }, [thScript, activeTemplate]);

  const handleSelectTemplate = (tpl: TalkingHeadTemplate) => {
    setSelectedTemplateId(tpl.id);
    if (!thScript.trim()) {
      setThScript(tpl.prompt);
    }
    setShowTemplatesDropdown(false);
  };

  const [localScript, setLocalScript] = useState(thScript || '');
  const isTypingRef = useRef(false);
  const debounceRef = useRef<any>(null);

  useEffect(() => {
    if (!isTypingRef.current && (!document.activeElement || document.activeElement.tagName !== 'TEXTAREA')) {
      setLocalScript(thScript || '');
    }
  }, [thScript]);

  const handleScriptChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    isTypingRef.current = true;
    setLocalScript(val);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (!document.activeElement || document.activeElement.tagName !== 'TEXTAREA') {
        isTypingRef.current = false;
      }
      React.startTransition(() => {
        setThScript(val);
      });
    }, 600);
  };

  const handleScriptBlur = () => {
    isTypingRef.current = false;
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    setThScript(localScript);
  };

  return (
    <div className="px-3 pt-3 pb-2.5">
      {/* Main Side-by-Side Flex Layout */}
      <div className="flex flex-col sm:flex-row gap-2 items-stretch">

        {/* Chat Input Box Container */}
        <div className="flex-1 min-w-0 flex flex-col border border-white/[0.08] focus-within:border-[#c8f135]/40 rounded-2xl transition-colors bg-neutral-950 relative z-10">
          
          {/* Script Textarea */}
          <textarea
            value={localScript}
            onChange={handleScriptChange}
            onBlur={handleScriptBlur}
            rows={2}
            className="w-full bg-transparent border-0 text-xs text-neutral-100 placeholder:text-neutral-500 focus:outline-none resize-none leading-relaxed px-3.5 pt-3 pb-1 min-h-[56px] font-sans rounded-t-2xl"
            placeholder="Write what the creator says to camera, or pick a Creator Scenario below"
          />

          {/* Active Camera Angles Micro-Badges */}
          <div className="px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-white/[0.05]">
            <span className="text-[10px] font-medium text-neutral-500 shrink-0">Framing:</span>
            {activeTemplate.cameraAngles.map((angle, idx) => (
              <span
                key={idx}
                className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.07] text-[10px] text-neutral-300 shrink-0"
              >
                {angle}
              </span>
            ))}
          </div>

          {/* Bottom Pills Toolbar */}
          <div className="flex items-center gap-1.5 px-2.5 py-2 border-t border-white/[0.07] bg-neutral-900/50 rounded-b-2xl overflow-x-auto no-scrollbar select-none" style={{ scrollbarWidth: 'none' }}>
            
            {/* 1. Creator Scenario Templates Dropdown Pill */}
            <div className="relative flex-shrink-0">
              <button
                ref={tplBtnRef}
                type="button"
                onClick={() => setShowTemplatesDropdown(!showTemplatesDropdown)}
                className={`px-2.5 py-1.5 rounded-lg border transition-colors flex items-center gap-1.5 flex-shrink-0 text-[11px] font-medium cursor-pointer ${
                  showTemplatesDropdown
                    ? 'border-[#c8f135]/40 bg-[#c8f135]/10 text-[#c8f135]'
                    : 'border-white/[0.08] bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white'
                }`}
              >
                <Camera className="size-3 text-[#c8f135]" />
                <span>{activeTemplate.title}</span>
                <ChevronDown className={`size-3 transition-transform duration-200 ${showTemplatesDropdown ? 'rotate-180' : ''}`} />
              </button>

              <DropUpPortal
                triggerRef={tplBtnRef}
                isOpen={showTemplatesDropdown}
                onClose={() => setShowTemplatesDropdown(false)}
                width={260}
              >
                <div className="px-3 py-2 border-b border-white/[0.08] flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-neutral-300">Creator Scenarios</span>
                </div>
                <div className="max-h-60 overflow-y-auto py-1 custom-scrollbar">
                  {TALKING_HEAD_TEMPLATES.map(tpl => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectTemplate(tpl)}
                      className={`w-full flex items-start gap-2 px-3 py-2 text-left hover:bg-[#c8f135]/10 transition-colors group cursor-pointer ${
                        tpl.id === selectedTemplateId ? 'bg-[#c8f135]/10 text-[#c8f135]' : 'text-neutral-300'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium group-hover:text-[#c8f135] transition-colors">{tpl.title}</p>
                        <p className="text-[11px] text-neutral-400 truncate">{tpl.description}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </DropUpPortal>
            </div>

            {/* 2. Motion & Animation Directives Dropdown Pill */}
            <div className="relative flex-shrink-0">
              <button
                ref={motionBtnRef}
                type="button"
                onClick={() => setShowMotionPopover(!showMotionPopover)}
                className={`px-2.5 py-1.5 rounded-lg border transition-colors flex items-center gap-1.5 flex-shrink-0 text-[11px] font-medium cursor-pointer ${
                  showMotionPopover
                    ? 'border-[#c8f135]/40 bg-[#c8f135]/10 text-[#c8f135]'
                    : 'border-white/[0.08] bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white'
                }`}
              >
                <Activity className="size-3 text-[#c8f135]" />
                <span>Motion Analysis</span>
                <ChevronDown className={`size-3 transition-transform duration-200 ${showMotionPopover ? 'rotate-180' : ''}`} />
              </button>

              <DropUpPortal
                triggerRef={motionBtnRef}
                isOpen={showMotionPopover}
                onClose={() => setShowMotionPopover(false)}
                width={280}
              >
                <div className="p-3 space-y-2">
                  <div className="flex items-center justify-between border-b border-white/[0.07] pb-1.5">
                    <span className="text-xs font-semibold text-neutral-200">Script Motion Directives</span>
                    <button
                      type="button"
                      onClick={() => setShowMotionPopover(false)}
                      aria-label="Close motion directives"
                      className="text-neutral-400 hover:text-white cursor-pointer"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="bg-neutral-950 p-2 rounded-lg border border-white/[0.07]">
                      <span className="text-[#c8f135] font-medium text-[11px]">Camera Movement</span>
                      <p className="text-neutral-300 text-[11px] mt-0.5">{motionAnalysis.cameraMotion}</p>
                    </div>
                    <div className="bg-neutral-950 p-2 rounded-lg border border-white/[0.07]">
                      <span className="text-[#c8f135] font-medium text-[11px]">Character Animation</span>
                      <p className="text-neutral-300 text-[11px] mt-0.5">{motionAnalysis.characterAnimation}</p>
                    </div>
                    <div className="bg-neutral-950 p-2 rounded-lg border border-white/[0.07]">
                      <span className="text-[#c8f135] font-medium text-[11px]">Angle Cut Style</span>
                      <p className="text-neutral-300 text-[11px] mt-0.5">{motionAnalysis.cameraCutStyle}</p>
                    </div>
                  </div>
                </div>
              </DropUpPortal>
            </div>

            {/* Subtle Divider */}
            <div className="w-[1px] h-4 bg-white/[0.08] shrink-0 mx-0.5" />

            {/* 3. Engine Dropdown Pill */}
            <div className="relative flex-shrink-0">
              <select
                value={thEngine}
                onChange={e => setThEngine(e.target.value as any)}
                aria-label="Talking head engine"
                className="appearance-none bg-neutral-900 hover:bg-neutral-800 border border-white/[0.08] rounded-lg pl-6 pr-5 py-1.5 text-[11px] font-medium text-cyan-300 cursor-pointer transition-colors"
              >
                <option value="muse-video-2" className="bg-neutral-950 text-white">Meta Muse 2</option>
                <option value="omni-flash-1.2" className="bg-neutral-950 text-white">Omni Flash 1.2</option>
                <option value="magi-2" className="bg-neutral-950 text-white">Magi 2</option>
              </select>
              <Zap className="size-3 absolute left-2 top-1/2 -translate-y-1/2 text-cyan-400 pointer-events-none" />
              <ChevronDown className="size-3 absolute right-1.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none" />
            </div>

            {/* 3.5 Resolution Dropdown Pill */}
            <div className="relative flex-shrink-0">
              <select
                value={videoResolution}
                onChange={e => setVideoResolution(e.target.value as any)}
                aria-label="Video resolution"
                className="appearance-none bg-neutral-900 hover:bg-neutral-800 border border-white/[0.08] rounded-lg pl-6 pr-5 py-1.5 text-[11px] font-medium text-neutral-200 cursor-pointer transition-colors"
              >
                <option value="720p" className="bg-neutral-950 text-white">720p HD</option>
                <option value="1080p" className="bg-neutral-950 text-white">1080p</option>
              </select>
              <Film className="size-3 absolute left-2 top-1/2 -translate-y-1/2 text-cyan-400 pointer-events-none" />
              <ChevronDown className="size-3 absolute right-1.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none" />
            </div>

            {/* 4. Aspect Ratio Pill */}
            <div className="relative flex-shrink-0">
              <select
                value={thAspectRatio}
                onChange={e => setThAspectRatio(e.target.value as any)}
                aria-label="Aspect Ratio"
                className="appearance-none bg-neutral-900 hover:bg-neutral-800 border border-white/[0.08] rounded-lg pl-6 pr-5 py-1.5 text-[11px] font-medium text-neutral-200 cursor-pointer transition-colors"
              >
                <option value="9:16" className="bg-neutral-950 text-white">9:16</option>
                <option value="16:9" className="bg-neutral-950 text-white">16:9</option>
              </select>
              <Layout className="size-3 absolute left-2 top-1/2 -translate-y-1/2 text-[#c8f135] pointer-events-none" />
              <ChevronDown className="size-3 absolute right-1.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none" />
            </div>

            {/* 5. Shot Duration Pill */}
            <div className="relative flex-shrink-0">
              <select
                value={thDuration}
                onChange={e => setThDuration(e.target.value as any)}
                aria-label="Shot Duration"
                className="appearance-none bg-neutral-900 hover:bg-neutral-800 border border-white/[0.08] rounded-lg pl-6 pr-5 py-1.5 text-[11px] font-medium tabular-nums text-neutral-200 cursor-pointer transition-colors"
              >
                <option value="15" className="bg-neutral-950 text-white">15s</option>
              </select>
              <Clock className="size-3 absolute left-2 top-1/2 -translate-y-1/2 text-[#c8f135] pointer-events-none" />
              <ChevronDown className="size-3 absolute right-1.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none" />
            </div>

            {/* 6. Multi-Shot Toggle Pill */}
            <button
              type="button"
              onClick={() => setIsMultiShot(!isMultiShot)}
              className={`flex px-2.5 py-1.5 rounded-lg border transition-colors items-center gap-1.5 flex-shrink-0 text-[11px] font-medium cursor-pointer ${
                isMultiShot
                  ? 'border-[#c8f135]/40 bg-[#c8f135]/10 text-[#c8f135]'
                  : 'border-white/[0.08] bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white'
              }`}
            >
              <Film className="size-3" />
              <span>Multi-Shot: {isMultiShot ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        {/* Generate Button */}
        <button data-zl-action="generate"
          type="button"
          onClick={generateTalkingHeadVideo}
          disabled={thIsGeneratingVideo || !thGeneratedImg || !thScript.trim()}
          className={`w-full sm:w-28 h-11 sm:h-auto rounded-2xl flex flex-row sm:flex-col items-center justify-center gap-1.5 sm:gap-1 transition-colors shrink-0 py-2 px-3 cursor-pointer disabled:cursor-not-allowed ${
            thIsGeneratingVideo || !thGeneratedImg || !thScript.trim()
              ? 'bg-neutral-800 text-neutral-500 border border-white/[0.06]'
              : 'bg-[#c8f135] hover:bg-[#d8f85d] text-neutral-950 font-semibold'
          }`}
        >
          {thIsGeneratingVideo ? (
            <>
              <Loader2 className="size-4 animate-spin text-[#c8f135]" />
              <span className="text-[11px] text-neutral-200 font-medium text-center px-1">{thVideoProgress || 'Generating'}</span>
            </>
          ) : (
            <>
              <span className="text-xs font-semibold text-center leading-tight">
                Generate
              </span>
              <span className="text-[11px] opacity-75 font-mono tabular-nums">
                ({getCurrentCost(false)} Cr)
              </span>
            </>
          )}
        </button>
      </div>

      {/* Warning line if reference image is missing */}
      {!thGeneratedImg && (
        <p className="text-[11px] text-amber-400/90 text-center mt-2">
          Generate a reference creator image above first before creating a Talking Head video
        </p>
      )}
    </div>
  );
};
