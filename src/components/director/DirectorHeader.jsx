import React from 'react';
import { Film, Clapperboard, Image as ImageIcon, Plus, Bot, Play, Sparkles, Layers } from 'lucide-react';
import { cn } from '../../lib/utils';
import { AI_DIRECTOR_MODELS } from './directorConstants';

export function DirectorHeader({ studio }) {
    const {
        projectName, setProjectName,
        mainViewMode, setMainViewMode,
        shots,
        conceptSheets,
        scenes,
        activeSceneTab, setActiveSceneTab,
        handleAddScene,
        conceptCategoryFilter, setConceptCategoryFilter,
        selectedAiModel, setSelectedAiModel,
        generatedClips,
        handlePlaySequence,
        showVibeDirector, setShowVibeDirector,
        showMemoryPanel, setShowMemoryPanel,
        memory
    } = studio;

    return (
            <header className="h-14 shrink-0 px-5 border-b border-white/[0.06] bg-[#090913] lg:bg-[#090913]/80 flex items-center justify-between z-30 overflow-x-auto no-scrollbar gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-900/30 border border-violet-400/30">
                        <Film className="w-4 h-4 text-white" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-black tracking-widest uppercase bg-gradient-to-r from-violet-400 via-indigo-300 to-cyan-400 bg-clip-text text-transparent">
                                Director Agent
                            </span>
                            <span className="px-1.5 py-0.2 rounded bg-violet-500/15 border border-violet-500/30 text-violet-300 text-[8px] font-black uppercase tracking-wider">
                                Director Mode
                            </span>
                        </div>
                        <input
                            type="text"
                            value={projectName}
                            onChange={e => setProjectName(e.target.value)}
                            className="bg-transparent text-[11px] text-white/70 font-semibold tracking-wide hover:text-white focus:text-white outline-none w-64 truncate"
                        />
                    </div>
                </div>

                {/* CENTER: Primary View Switcher (Storyboard Deck vs Visual Concept Sheets) & Navigation */}
                <div className="flex items-center gap-2.5 overflow-x-auto custom-scrollbar max-w-2xl px-2">
                    {/* Primary Switcher Tabs */}
                    <div className="flex items-center bg-black/60 p-1 rounded-2xl border border-white/10 shrink-0 gap-1 shadow-inner">
                        <button
                            type="button"
                            onClick={() => setMainViewMode('storyboard')}
                            className={cn(
                                "px-3 py-1 rounded-xl text-[9.5px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer",
                                mainViewMode === 'storyboard'
                                    ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-950/50"
                                    : "text-white/50 hover:text-white"
                            )}
                        >
                            <Clapperboard className="w-3 h-3 text-cyan-300" />
                            <span>Storyboard</span>
                            <span className="px-1.5 py-0.2 rounded-md bg-black/40 text-[8px] font-mono text-cyan-200">{shots.length}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setMainViewMode('concept_sheets')}
                            className={cn(
                                "px-3 py-1 rounded-xl text-[9.5px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer",
                                mainViewMode === 'concept_sheets'
                                    ? "bg-gradient-to-r from-cyan-600 to-emerald-600 text-white shadow-md shadow-cyan-950/50"
                                    : "text-white/50 hover:text-white"
                            )}
                        >
                            <ImageIcon className="w-3 h-3 text-emerald-300" />
                            <span>Visual Concept Sheets</span>
                            <span className="px-1.5 py-0.2 rounded-md bg-black/40 text-[8px] font-mono text-emerald-200">{conceptSheets.length}</span>
                        </button>
                    </div>

                    {/* Sub-navigation based on active view */}
                    {mainViewMode === 'storyboard' ? (
                        <div className="flex items-center gap-1.5 border-l border-white/10 pl-2.5">
                            {scenes.map((sc) => {
                                const isCurrent = activeSceneTab === sc.sceneNumber;
                                const sceneShotCount = shots.filter(s => (s.sceneNumber || 1) === sc.sceneNumber).length;
                                return (
                                    <button
                                        key={sc.sceneNumber}
                                        onClick={() => setActiveSceneTab(sc.sceneNumber)}
                                        className={cn(
                                            "px-2.5 py-1 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 shrink-0 border cursor-pointer",
                                            isCurrent
                                                ? "bg-gradient-to-r from-violet-600/40 to-indigo-600/40 text-white border-violet-500/60 shadow-lg shadow-violet-950/40"
                                                : "bg-white/[0.02] hover:bg-white/[0.06] text-white/50 hover:text-white border-white/5"
                                        )}
                                    >
                                        <Film className={cn("w-3 h-3", isCurrent ? "text-violet-400" : "text-white/30")} />
                                        <span>Scene {sc.sceneNumber}</span>
                                        <span className={cn("text-[8px] px-1.5 py-0.2 rounded-md font-mono", isCurrent ? "bg-violet-500/30 text-violet-200" : "bg-white/5 text-white/40")}>
                                            {sceneShotCount}
                                        </span>
                                    </button>
                                );
                            })}

                            <button
                                onClick={() => setActiveSceneTab('all')}
                                className={cn(
                                    "px-2 py-1 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all shrink-0 border cursor-pointer",
                                    activeSceneTab === 'all'
                                        ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-md shadow-cyan-950/30"
                                        : "bg-white/[0.02] hover:bg-white/[0.06] text-white/40 hover:text-white border-white/5"
                                )}
                            >
                                All ({shots.length})
                            </button>

                            <button
                                onClick={handleAddScene}
                                className="px-2 py-1 rounded-xl text-[9px] font-black uppercase tracking-wider bg-violet-600/20 hover:bg-violet-600/40 text-violet-300 border border-violet-500/30 transition-all shrink-0 flex items-center gap-1 hover:border-violet-400 cursor-pointer"
                                title="Add New Scene"
                            >
                                <Plus className="w-3 h-3" />
                                <span>Scene</span>
                            </button>
                        </div>
                    ) : (
                        <div className="flex items-center gap-1 border-l border-white/10 pl-2.5">
                            {[
                                { id: 'all', label: 'All', count: conceptSheets.length },
                                { id: 'character', label: 'Cast', count: conceptSheets.filter(s => s.type === 'character').length },
                                { id: 'location', label: 'Locations', count: conceptSheets.filter(s => s.type === 'location').length },
                                { id: 'prop', label: 'Props', count: conceptSheets.filter(s => s.type === 'prop').length },
                                { id: 'moodboard', label: 'Moodboard', count: conceptSheets.filter(s => s.type === 'moodboard').length }
                            ].map(cat => (
                                <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() => setConceptCategoryFilter(cat.id)}
                                    className={cn(
                                        "px-2 py-1 rounded-xl text-[8.5px] font-bold uppercase tracking-wider transition-all shrink-0 border flex items-center gap-1 cursor-pointer",
                                        conceptCategoryFilter === cat.id
                                            ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-sm shadow-cyan-950/30"
                                            : "bg-white/[0.02] text-white/40 hover:text-white border-white/5"
                                    )}
                                >
                                    <span>{cat.label}</span>
                                    <span className="text-[7.5px] opacity-60 font-mono">({cat.count})</span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* RIGHT: AI Model Selector, Direct with AI & Memory Controls */}
                <div className="flex items-center gap-2 shrink-0">
                    {/* AI Story & Director Model Dropdown */}
                    <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-black/50 border border-cyan-500/30 text-[9px] font-mono shadow-sm">
                        <Bot className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span className="text-[8px] uppercase tracking-wider text-white/40 hidden xl:inline font-bold">AI Brain:</span>
                        <select
                            value={selectedAiModel}
                            onChange={e => setSelectedAiModel(e.target.value)}
                            className="bg-transparent text-cyan-300 font-black outline-none cursor-pointer text-[9px]"
                            title="AI Story, Scriptwriting & Storyboard Breakdown Engine"
                        >
                            {AI_DIRECTOR_MODELS.map(m => (
                                <option key={m.id} value={m.id} className="bg-[#0c0c16] text-white">
                                    {m.name} ({m.badge})
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Sequence Movie Playback Trigger */}
                    {generatedClips.length > 0 && (
                        <button
                            onClick={handlePlaySequence}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-black font-black text-[9.5px] uppercase tracking-wider shadow-lg shadow-emerald-950/40 transition-all"
                        >
                            <Play className="w-3 h-3 fill-black" />
                            <span>Play Reel ({generatedClips.length})</span>
                        </button>
                    )}

                    {/* Vibe Directing Co-Pilot Toggle */}
                    <button
                        onClick={() => setShowVibeDirector(!showVibeDirector)}
                        className={cn(
                            "flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider transition-all shadow-md group",
                            showVibeDirector 
                                ? "bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 border-cyan-400 text-white shadow-violet-900/40 ring-1 ring-cyan-400/50" 
                                : "bg-violet-600/15 border-violet-500/30 text-violet-300 hover:bg-violet-600/25 hover:border-violet-400 hover:text-white"
                        )}
                        title="Open AI Co-Director chat to tweak storyboard, individual shots, lighting, and camera moves live"
                    >
                        <Sparkles className="w-3.5 h-3.5 text-cyan-300 group-hover:rotate-12 transition-transform" />
                        <span>Direct with AI</span>
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                    </button>

                    {/* Memory Drawer Toggle */}
                    <button
                        onClick={() => setShowMemoryPanel(!showMemoryPanel)}
                        className={cn(
                            "flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[9.5px] font-bold uppercase tracking-wider transition-all",
                            showMemoryPanel ? "bg-violet-500/20 border-violet-500/40 text-violet-300" : "bg-white/[0.03] border-white/5 text-white/50 hover:text-white"
                        )}
                        title="Continuity Memory Anchor Logs"
                    >
                        <Layers className="w-3 h-3" /> ({memory.length})
                    </button>
                </div>
            </header>
    );
}
