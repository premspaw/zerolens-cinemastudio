import React from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { VISUAL_STYLES } from '../directorConstants';

export default function DeckOrchestrateFooter({
    visualStyle, setVisualStyle,
    syncConceptSheetsFromStory,
    scriptText, dialogueText,
    selectedEngine, setSelectedEngine,
    resolution, setResolution,
    aspectRatio, setAspectRatio,
    videoDuration, setVideoDuration,
    handleOrchestrate,
    isOrchestrating,
    orchestratorStep,
}) {
    const activeStyleObj = VISUAL_STYLES.find(s => s.id === visualStyle) || VISUAL_STYLES[0];
    const shotsCount = Math.max(1, Math.round((parseInt(videoDuration, 10) || 60) / 10));

    return (
        <div className="p-3.5 border-t border-[#2A2E3D] bg-[#0A0B0E]/98 backdrop-blur-md shrink-0 space-y-2.5 shadow-[0_-10px_30px_rgba(0,0,0,0.8)] z-30 font-['Poppins',sans-serif]">
            {/* Timing, Style & Specs Summary Pill */}
            <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#14161D] border border-[#2A2E3D] text-[9px] font-mono">
                <span className="text-white font-bold truncate max-w-[150px] flex items-center gap-1.5">
                    <span>⏱️ {shotsCount} Shots</span>
                    <span className="text-[#D5FF40]">• {activeStyleObj.icon} {activeStyleObj.name}</span>
                </span>
                <span className="text-[#C0C2B8] font-bold shrink-0">
                    {aspectRatio} • {resolution}
                </span>
            </div>

            {/* Production Settings Dropdowns */}
            <div className="space-y-1.5">
                {/* Row 1: Visual Art Style & Render Engine */}
                <div className="grid grid-cols-2 gap-1.5">
                    <select
                        value={visualStyle}
                        onChange={e => {
                            setVisualStyle(e.target.value);
                            syncConceptSheetsFromStory?.(scriptText, dialogueText);
                        }}
                        className="bg-[#14161D] border border-[#2A2E3D] hover:border-[#D5FF40]/60 rounded-lg px-2 py-1.5 text-[9px] font-bold text-white outline-none cursor-pointer truncate"
                        title="Visual Art Style"
                    >
                        {VISUAL_STYLES.map(s => (
                            <option key={s.id} value={s.id} className="bg-[#14161D] text-white">
                                {s.icon} {s.name} ({s.badge})
                            </option>
                        ))}
                    </select>

                    <select
                        value={selectedEngine || 'omni-flash'}
                        onChange={e => setSelectedEngine?.(e.target.value)}
                        className="bg-[#14161D] border border-[#2A2E3D] hover:border-[#D5FF40]/60 rounded-lg px-2 py-1.5 text-[9px] font-bold text-[#D5FF40] outline-none cursor-pointer truncate font-mono"
                        title="AI Generation Engine"
                    >
                        <option value="omni-flash" className="bg-[#14161D] text-[#D5FF40]">⚡ Omni Flash 1.1</option>
                        <option value="seedance" className="bg-[#14161D] text-white">Seedance 2.0</option>
                    </select>
                </div>

                {/* Row 2: Resolution, Aspect Ratio, Duration */}
                <div className="grid grid-cols-3 gap-1.5">
                    <select
                        value={resolution}
                        onChange={e => setResolution(e.target.value)}
                        className="bg-[#14161D] border border-[#2A2E3D] hover:border-[#D5FF40]/60 rounded-lg px-1.5 py-1.5 text-[8.5px] font-bold text-white outline-none cursor-pointer"
                        title="Render Resolution"
                    >
                        <option value="720p" className="bg-[#14161D] text-white">720p HD</option>
                        <option value="1080p" className="bg-[#14161D] text-white">1080p FHD</option>
                        <option value="4K" className="bg-[#14161D] text-white">4K Cinema</option>
                    </select>

                    <select
                        value={aspectRatio}
                        onChange={e => setAspectRatio(e.target.value)}
                        className="bg-[#14161D] border border-[#2A2E3D] hover:border-[#D5FF40]/60 rounded-lg px-1.5 py-1.5 text-[8.5px] font-bold text-white outline-none cursor-pointer"
                        title="Aspect Ratio"
                    >
                        <option value="16:9" className="bg-[#14161D] text-white">16:9 Horiz</option>
                        <option value="9:16" className="bg-[#14161D] text-white">9:16 Reels</option>
                        <option value="1:1" className="bg-[#14161D] text-white">1:1 Square</option>
                        <option value="2.39:1" className="bg-[#14161D] text-white">2.39:1 Cinema</option>
                        <option value="4:3" className="bg-[#14161D] text-white">4:3 Classic</option>
                    </select>

                    <select
                        value={videoDuration}
                        onChange={e => setVideoDuration(e.target.value)}
                        className="bg-[#14161D] border border-[#2A2E3D] hover:border-[#D5FF40]/60 rounded-lg px-1.5 py-1.5 text-[8.5px] font-bold text-white outline-none cursor-pointer"
                        title="Target Story Duration & Shots Division"
                    >
                        <option value="10 sec" className="bg-[#14161D] text-white">10s (1 shot)</option>
                        <option value="20 sec" className="bg-[#14161D] text-white">20s (2 shots)</option>
                        <option value="30 sec" className="bg-[#14161D] text-white">30s (3 shots)</option>
                        <option value="45 sec" className="bg-[#14161D] text-white">45s (5 shots)</option>
                        <option value="60 sec" className="bg-[#14161D] text-white">60s (6 shots)</option>
                        <option value="90 sec" className="bg-[#14161D] text-white">90s (9 shots)</option>
                        <option value="120 sec" className="bg-[#14161D] text-white">120s (12 shots)</option>
                    </select>
                </div>
            </div>

            {/* Orchestrate Queue CTA Button */}
            <button
                type="button"
                onClick={handleOrchestrate}
                disabled={isOrchestrating || (!scriptText.trim() && !dialogueText.trim())}
                className="w-full py-3 rounded-2xl border-2 border-[#2A2E3D] bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] font-black text-[11px] uppercase tracking-wider shadow-[0_4px_16px_rgba(0,0,0,0.6)] disabled:opacity-40 transition-all active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
            >
                {isOrchestrating ? (
                    <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#0A0B0E]" />
                        <span>Orchestrating ({
                            orchestratorStep === 'vision' ? 'Analyzing Script & Set' :
                            orchestratorStep === 'screenplay' ? 'Slicing 10s Shots' :
                            orchestratorStep === 'continuity' ? 'Locking Continuity & Dialogues' :
                            orchestratorStep === 'cinematographer' ? 'IMAX Cinematography' : 'Thinking'
                        })...</span>
                    </>
                ) : (
                    <>
                        <Sparkles className="w-4 h-4 text-[#0A0B0E]" />
                        <span>Orchestrate Director Queue</span>
                    </>
                )}
            </button>
        </div>
    );
}

