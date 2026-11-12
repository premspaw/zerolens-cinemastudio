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
        ) : (
          /* Scene Style Dropdown ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â shown in UGC product mode */
          <div className="relative w-36 shrink-0">
            <select
              value={selectedSceneStyle}
              onChange={e => setSelectedSceneStyle(e.target.value)}
              className="w-full appearance-none bg-[#0b1016] border border-white/[0.12] hover:border-white/[0.20] rounded-lg pl-6 pr-5 py-1.5 text-[7.5px] font-mono text-slate-100 uppercase tracking-wider cursor-pointer transition-all focus:outline-none focus:border-[#c8f135]/45 truncate"
            >
              <optgroup label="ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â½ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã‚Â¯Ãƒâ€šÃ‚Â¸Ãƒâ€šÃ‚Â Talking" className="bg-[#0c0c0e] text-white/90">
                <option value="normal_talking">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â½ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã‚Â¯Ãƒâ€šÃ‚Â¸Ãƒâ€šÃ‚Â Normal Talking</option>
                <option value="walk_talk">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â¡Ãƒâ€šÃ‚Â¶ Walk &amp; Talk</option>
                <option value="street_interview">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â½Ãƒâ€šÃ‚Â¤ Street Interview</option>
                <option value="reaction_shot">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¹Ã…â€œÃƒâ€šÃ‚Â² Reaction Shot</option>
                <option value="mirror_selfie">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€šÃ‚ÂªÃƒâ€¦Ã‚Â¾ Mirror Selfie</option>
                <option value="car_vlog">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â¡ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Car Vlog</option>
                <option value="grwm_talk">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ GRWM Talking</option>
              </optgroup>
              <optgroup label="ÃƒÆ’Ã‚Â¢Ãƒâ€¦Ã¢â‚¬Å“ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã‚Â¯Ãƒâ€šÃ‚Â¸Ãƒâ€šÃ‚Â Camera Cuts" className="bg-[#0c0c0e] text-white/90">
                <option value="fast_cut">ÃƒÆ’Ã‚Â¢Ãƒâ€¦Ã¢â‚¬Å“ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã‚Â¯Ãƒâ€šÃ‚Â¸Ãƒâ€šÃ‚Â Fast Cut</option>
                <option value="dramatic_zoom">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€šÃ‚Â Dramatic Zoom</option>
                <option value="pov_shot">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸ÃƒÂ¢Ã¢â€šÂ¬Ã‹Å“ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â  POV Shot</option>
                <option value="whip_pan">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã¢â‚¬â„¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Whip Pan</option>
                <option value="360_orbit">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ 360ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â° Orbit</option>
              </optgroup>
              <optgroup label="ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â½Ãƒâ€šÃ‚Â¥ Product Focus" className="bg-[#0c0c0e] text-white/90">
                <option value="cinematic_b_roll">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â½Ãƒâ€šÃ‚Â¥ Cinematic B-Roll</option>
                <option value="close_up_detail">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€šÃ‚Â¬ Close-Up Detail</option>
                <option value="unboxing">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œÃƒâ€šÃ‚Â¦ Unboxing</option>
                <option value="before_after">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ Before &amp; After</option>
                <option value="hands_in_frame">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€šÃ‚Â¤Ãƒâ€šÃ‚Â² Hands-on Demo</option>
                <option value="floating_hero">ÃƒÆ’Ã‚Â¢Ãƒâ€¦Ã¢â‚¬Å“Ãƒâ€šÃ‚Â¨ Floating Hero</option>
              </optgroup>
              <optgroup label="ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸ÃƒÂ¢Ã¢â€šÂ¬Ã‹Å“ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Fashion &amp; Styling" className="bg-[#0c0c0e] text-white/90">
                <option value="runway_walk">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸ÃƒÂ¢Ã¢â€šÂ¬Ã‹Å“Ãƒâ€šÃ‚Â  Runway / OOTD</option>
                <option value="outfit_change_transition">ÃƒÆ’Ã‚Â¢Ãƒâ€¦Ã¢â‚¬Å“Ãƒâ€šÃ‚Â¨ Snap Outfit</option>
                <option value="fabric_macro">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€šÃ‚Â§Ãƒâ€šÃ‚Â¶ Fabric Detail</option>
                <option value="mirror_outfit_check">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€šÃ‚ÂªÃƒâ€¦Ã‚Â¾ Mirror Fit</option>
                <option value="editorial_pose">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œÃƒâ€šÃ‚Â¸ Editorial</option>
              </optgroup>
              <optgroup label="ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â½ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ Educational" className="bg-[#0c0c0e] text-white/90">
                <option value="tutorial_step">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â½ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ Tutorial</option>
                <option value="dynamic_action">ÃƒÆ’Ã‚Â¢Ãƒâ€¦Ã‚Â¡Ãƒâ€šÃ‚Â¡ Action</option>
              </optgroup>
            </select>
            <Sparkles size={7} className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[#D5FF40] pointer-events-none" />
            <ChevronDown size={7} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" />
          </div>
        )}

        {!multiShotPrompt && (
        <button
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
            ? <><Loader2 size={7} className="animate-spin" /><span>GenÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦</span></>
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
                    <span className="text-[#D5FF40] font-black uppercase text-[7px]">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â½Ãƒâ€šÃ‚Â¥ Camera Movement:</span>
                    <p className="text-white/80 font-mono text-[8px] mt-0.5">{motionAnalysis.cameraMotion}</p>
                  </div>
                  <div className="bg-black/40 p-1.5 rounded-lg border border-white/5">
                    <span className="text-[#D5FF40] font-black uppercase text-[7px]">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â½Ãƒâ€šÃ‚Â­ Character Animation:</span>
                    <p className="text-white/80 font-mono text-[8px] mt-0.5">{motionAnalysis.characterAnimation}</p>
                  </div>
                  <div className="bg-black/40 p-1.5 rounded-lg border border-white/5">
                    <span className="text-[#D5FF40] font-black uppercase text-[7px]">ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â½Ãƒâ€šÃ‚Â¬ Angle Cut Style:</span>
                    <p className="text-white/80 font-mono text-[8px] mt-0.5">{motionAnalysis.cameraCutStyle}</p>
                  </div>
                </div>
              </div>
            </DropUpPortal>
          </div>
        ) : multiShotPrompt ? null : (
          <>
            {/* B-Roll Template Dropdown */}
            <div className="relative shrink-0">
              <select
                value={selectedBRollPreset}
                onChange={e => setSelectedBRollPreset(e.target.value)}
                className="appearance-none bg-blue-500/5 border border-blue-500/20 hover:border-blue-500/40 rounded-lg pl-5 pr-5 py-1 text-[7.5px] font-mono text-blue-300 uppercase tracking-wider cursor-pointer transition-all focus:outline-none"
              >
                {BROLL_PRESETS.map(p => (
                  <option key={p.id} value={p.id} className="bg-[#0c0c0e] text-white/90">{p.emoji} {p.label}</option>
                ))}
              </select>
              <Film size={7} className="absolute left-1.5 top-1/2 -translate-y-1/2 text-blue-400 pointer-events-none" />
              <ChevronDown size={7} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" />
            </div>

            {/* B-Roll / Montage button */}
            <button
              type="button"
              title="Generate a dynamic B-roll montage for all scenes"
              onClick={() => onGenerateAllScenePrompts(true)}
              disabled={isGeneratingSplitPrompt}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[7.5px] font-black uppercase tracking-wider transition-all shrink-0 cursor-pointer ${
                isGeneratingSplitPrompt
                  ? 'bg-white/5 border-white/5 text-white/20 cursor-not-allowed'
                  : 'bg-blue-500/10 border-blue-500/40 text-blue-300 hover:bg-blue-500/20 hover:border-blue-500/70'
              }`}
            >
              {isGeneratingSplitPrompt ? (
                <><Loader2 size={7} className="animate-spin" /><span>GenÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦</span></>
              ) : (
                <><Film size={7} /><span>B-Roll</span></>
              )}
            </button>
          </>
        )}

        {/* ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â½Ãƒâ€šÃ‚Â¬ Motion Match button ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â only shown when a ref video is uploaded */}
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
              ? <><Loader2 size={8} className="animate-spin" /><span>MatchingÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦</span></>
              : <><Film size={8} /><span>ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â½Ãƒâ€šÃ‚Â¬ Motion Match</span></>
            }
          </button>
        )}
      </div>

      {/* ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â½Ãƒâ€šÃ‚Â¬ Match All Scenes ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Omni Flash motion-match for every split scene */}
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
              ? <><Loader2 size={10} className="animate-spin" /><span>Matching All ScenesÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦</span></>
              : <><Film size={10} /><span>Match All Scenes</span></>
            }
          </button>
        </div>
      )}
    </div>
  );
}

