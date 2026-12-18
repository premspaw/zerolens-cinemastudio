import React, { useRef, useState } from 'react';
import { ChevronDown, Sparkles, Camera, Loader2, Film, Activity, X } from 'lucide-react';
import { BROLL_PRESETS } from '../../constants/videoStyles';
import { TALKING_HEAD_TEMPLATES } from '../../constants/sceneTemplates';
import DropUpPortal from '../DropUpPortal';

interface SplitSceneControlsProps {
  multiShotPrompt: boolean;
  isTalkingHead: boolean;
  selectedSceneStyle: string;
  setSelectedSceneStyle: (val: string) => void;
  activeTpl: typeof TALKING_HEAD_TEMPLATES[0];
  isGeneratingSplitPrompt: boolean;
  onGeneratePrompt: (useMultiShot: boolean) => void;
  onGenerateAllScenePrompts: (isBRollMontage?: boolean) => void;
  motionAnalysis: {
    cameraMotion: string;
    characterAnimation: string;
    cameraCutStyle: string;
  };
  selectedBRollPreset: string;
  setSelectedBRollPreset: (val: string) => void;
  refVideoFile: any;
  activeSplitTab: number;
  generateVideoWithMotionRef: (tabIndex: number) => Promise<any> | void;
  isGeneratingMotionRef: boolean;
  splitScenesCount: number;
}

export default function SplitSceneControls({
  multiShotPrompt,
  isTalkingHead,
  selectedSceneStyle,
  setSelectedSceneStyle,
  activeTpl,
  isGeneratingSplitPrompt,
  onGeneratePrompt,
  onGenerateAllScenePrompts,
  motionAnalysis,
  selectedBRollPreset,
  setSelectedBRollPreset,
  refVideoFile,
  activeSplitTab,
  generateVideoWithMotionRef,
  isGeneratingMotionRef,
  splitScenesCount,
}: SplitSceneControlsProps) {
  const motionBtnRef = useRef<HTMLButtonElement>(null);
  const tplBtnRef = useRef<HTMLButtonElement>(null);
  const [showMotionPopover, setShowMotionPopover] = useState(false);
  const [showTplPopover, setShowTplPopover] = useState(false);

  return (
    <div className="space-y-2">
      {/* Single control row: compact pills fitting gracefully on one row */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 whitespace-nowrap">
        {multiShotPrompt ? null : isTalkingHead ? (
          /* Creator Scenarios DropUp Popover for Talking Head Mode */
          <div className="relative shrink-0">
            <button
              ref={tplBtnRef}
              type="button"
              onClick={() => setShowTplPopover(!showTplPopover)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[7.5px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                showTplPopover
                  ? 'border-[#D5FF40]/60 bg-[#D5FF40]/20 text-[#D5FF40] shadow-[0_0_8px_rgba(213,255,64,0.15)]'
                  : 'border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.1] text-white/80 hover:text-white'
              }`}
            >
              <Camera size={7} className="text-[#D5FF40]" />
              <span className="truncate max-w-[130px]">{activeTpl.title}</span>
              <ChevronDown size={7} className={`transition-transform duration-200 ${showTplPopover ? 'rotate-180' : ''}`} />
            </button>

            <DropUpPortal
              triggerRef={tplBtnRef}
              isOpen={showTplPopover}
              onClose={() => setShowTplPopover(false)}
              width={280}
            >
              <div className="p-3 space-y-2 font-['Poppins',sans-serif]">
                <div className="flex items-center justify-between border-b border-white/5 pb-1.5">
                  <span className="text-[7.5px] font-black text-white/40 uppercase tracking-wider">Creator Scenarios</span>
                  <span className="text-[6.5px] text-[#D5FF40] font-mono">Drop Up</span>
                </div>
                <div className="max-h-60 overflow-y-auto py-1 custom-scrollbar space-y-1">
                  {TALKING_HEAD_TEMPLATES.map(tpl => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setSelectedSceneStyle(tpl.id);
                        setShowTplPopover(false);
                      }}
                      className={`w-full flex items-start gap-2 p-2 rounded-lg text-left hover:bg-[#D5FF40]/10 transition-colors group cursor-pointer ${
                        tpl.id === selectedSceneStyle ? 'bg-[#c8f135]/10 border border-[#c8f135]/30 text-[#c8f135]' : 'bg-black/30 border border-white/5 text-white/70'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[8.5px] font-black uppercase tracking-wider group-hover:text-[#D5FF40] transition-colors">{tpl.title}</p>
                        <p className="text-[7.5px] text-white/40 font-sans leading-tight mt-0.5">{tpl.description}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </DropUpPortal>
          </div>
        ) : null}

        {!multiShotPrompt && (
          <button data-zl-action="generate"
            type="button"
            onClick={() => onGeneratePrompt(false)}
            disabled={isGeneratingSplitPrompt}
            title="Generate prompt for this scene only"
            className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[7.5px] font-black uppercase tracking-wider transition-all shrink-0 cursor-pointer ${
              isGeneratingSplitPrompt
                ? 'bg-white/5 border-white/5 text-white/20 cursor-not-allowed'
                : multiShotPrompt
                  ? 'bg-white/[0.03] border-white/[0.06] text-white/25 hover:bg-white/[0.07] hover:text-white/50'
                  : 'bg-[#D5FF40]/10 border-[#D5FF40]/40 text-[#D5FF40] hover:bg-[#D5FF40]/20 hover:border-[#D5FF40]/70'
            }`}
          >
            {isGeneratingSplitPrompt && !multiShotPrompt
              ? <><Loader2 size={7} className="animate-spin" /><span>Gen…</span></>
              : <><Sparkles size={7} /><span>AI Prompt</span></>
            }
          </button>
        )}

        {/* In Talking Head mode, show Motion Analysis. In UGC product mode, show Auto-Detect Action & B-Roll */}
        {isTalkingHead ? (
          <div className="relative shrink-0">
            <button
              ref={motionBtnRef}
              type="button"
              onClick={() => setShowMotionPopover(!showMotionPopover)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[7.5px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                showMotionPopover
                  ? 'border-[#D5FF40]/60 bg-[#D5FF40]/20 text-[#D5FF40] shadow-[0_0_8px_rgba(213,255,64,0.15)]'
                  : 'border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.1] text-white/80 hover:text-white'
              }`}
            >
              <Activity size={7} className="text-[#D5FF40]" />
              <span>Motion Analysis</span>
              <ChevronDown size={7} className={`transition-transform duration-200 ${showMotionPopover ? 'rotate-180' : ''}`} />
            </button>

            <DropUpPortal
              triggerRef={motionBtnRef}
              isOpen={showMotionPopover}
              onClose={() => setShowMotionPopover(false)}
              width={280}
            >
              <div className="p-3 space-y-2 font-['Poppins',sans-serif]">
                <div className="flex items-center justify-between border-b border-white/5 pb-1.5">
                  <span className="text-[7.5px] font-black text-white/40 uppercase tracking-wider">Script Motion Directives</span>
                  <button onClick={() => setShowMotionPopover(false)} className="text-white/30 hover:text-white cursor-pointer"><X size={10} /></button>
                </div>
                <div className="space-y-1.5 text-[8.5px]">
                  <div className="bg-black/40 p-1.5 rounded-lg border border-white/5">
                    <span className="text-[#D5FF40] font-black uppercase text-[7px]">🎥 Camera Movement:</span>
                    <p className="text-white/80 font-mono text-[8px] mt-0.5">{motionAnalysis.cameraMotion}</p>
                  </div>
                  <div className="bg-black/40 p-1.5 rounded-lg border border-white/5">
                    <span className="text-[#D5FF40] font-black uppercase text-[7px]">🎭 Character Animation:</span>
                    <p className="text-white/80 font-mono text-[8px] mt-0.5">{motionAnalysis.characterAnimation}</p>
                  </div>
                  <div className="bg-black/40 p-1.5 rounded-lg border border-white/5">
                    <span className="text-[#D5FF40] font-black uppercase text-[7px]">🎬 Angle Cut Style:</span>
                    <p className="text-white/80 font-mono text-[8px] mt-0.5">{motionAnalysis.cameraCutStyle}</p>
                  </div>
                </div>
              </div>
            </DropUpPortal>
          </div>
        ) : null}

        {/* 🎬 Motion Match button — only shown when a ref video is uploaded */}
        {refVideoFile && (
          <button
            type="button"
            onClick={() => generateVideoWithMotionRef(activeSplitTab)}
            disabled={isGeneratingMotionRef}
            title="Generate video by matching motion from the reference video, swapping your character & product"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[8px] font-black uppercase tracking-widest transition-all shrink-0 cursor-pointer ${
              isGeneratingMotionRef
                ? 'bg-white/5 border-white/5 text-white/20 cursor-not-allowed'
                : 'bg-purple-500/10 border-purple-500/40 text-purple-300 hover:bg-purple-500/20 hover:border-purple-500/60 hover:shadow-[0_0_12px_rgba(168,85,247,0.2)]'
            }`}
          >
            {isGeneratingMotionRef
              ? <><Loader2 size={8} className="animate-spin" /><span>Matching…</span></>
              : <><Film size={8} /><span>🎬 Motion Match</span></>
            }
          </button>
        )}
      </div>

      {/* 🎬 Match All Scenes — Omni Flash motion-match for every split scene */}
      {refVideoFile && (
        <div className="pt-2 border-t border-white/5">
          <button
            type="button"
            onClick={async () => {
              for (let i = 0; i < splitScenesCount; i++) {
                await generateVideoWithMotionRef(i);
              }
            }}
            disabled={isGeneratingMotionRef}
            className={`w-full py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all cursor-pointer ${
              isGeneratingMotionRef
                ? 'bg-white/5 text-white/20 cursor-not-allowed border border-white/5'
                : 'bg-purple-500/10 border border-purple-500/40 text-purple-300 hover:bg-purple-500/20 hover:border-purple-500/60 hover:shadow-[0_0_20px_rgba(168,85,247,0.2)]'
            }`}
          >
            {isGeneratingMotionRef
              ? <><Loader2 size={10} className="animate-spin" /><span>Matching All Scenes…</span></>
              : <><Film size={10} /><span>Match All Scenes</span></>
            }
          </button>
        </div>
      )}
    </div>
  );
}
