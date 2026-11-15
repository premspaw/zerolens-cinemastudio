import React from 'react';
import {
    Play, X, Clapperboard, Plus, Loader2, Sparkles, Trash2, Sparkle, RefreshCw,
    Maximize2, CornerDownRight, Volume2, ShieldCheck, Video, Split, Film, Check, ArrowRight
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { resolveUrl } from '../../config/apiConfig';
import { COMMERCIAL_PRESETS } from './directorConstants';

export function StoryboardGrid({ studio }) {
    const {
        isPlayingSequence, setIsPlayingSequence,
        generatedClips,
        sequenceIndex, setSequenceIndex,
        sequenceVideoRef,
        handleSequenceEnded,
        shots,
        activeSceneTab,
        scenes,
        characters,
        wardrobeRef,
        propRef,
        locationRef,
        activeShotIndex, setActiveShotIndex,
        aspectRatio,
        resolution,
        selectedEngine,
        handleUpdateScene,
        handleApplyPreset,
        handleGenerateShot,
        handleExtendShot,
        handlePolishShotWithAstra,
        polishingShotIndex,
        handleShotMotionChange,
        handleAddShotToActiveScene,
        setActiveLightboxImage,
        setShots
    } = studio;

    return (
                        <>
                            {/* Master Sequence Modal Player */}
                            {isPlayingSequence && generatedClips.length > 0 && (
                                <div className="p-4 border-b border-white/[0.08] bg-[#0c0c1a]/95 flex flex-col items-center justify-center animate-fade-in relative z-20">
                                    <button 
                                        onClick={() => setIsPlayingSequence(false)} 
                                        className="absolute top-4 right-4 text-white/50 hover:text-white p-1 rounded-lg hover:bg-white/10"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                    <div className="w-full max-w-2xl space-y-2">
                                        <div className="flex items-center justify-between text-[10px] font-bold">
                                            <span className="text-emerald-400 uppercase tracking-widest flex items-center gap-1.5">
                                                <Play className="w-3 h-3" /> Playing Movie Sequence • Clip {sequenceIndex + 1} of {generatedClips.length}
                                            </span>
                                            <span className="font-mono text-white/50">{generatedClips[sequenceIndex]?.title}</span>
                                        </div>
                                        <div className="rounded-2xl overflow-hidden border border-white/10 bg-black aspect-video max-h-[360px] mx-auto shadow-2xl">
                                            <video
                                                ref={sequenceVideoRef}
                                                src={resolveUrl(generatedClips[sequenceIndex]?.videoUrl)}
                                                autoPlay
                                                controls
                                                onEnded={handleSequenceEnded}
                                                className="w-full h-full object-contain"
                                            />
                                        </div>
                                        {/* Timeline scrub markers */}
                                        <div className="flex gap-1 pt-1">
                                            {generatedClips.map((c, i) => (
                                                <button
                                                    key={i}
                                                    onClick={() => setSequenceIndex(i)}
                                                    className={cn(
                                                        "flex-1 h-1.5 rounded-full transition-all",
                                                        i === sequenceIndex ? "bg-emerald-400" : i < sequenceIndex ? "bg-white/40" : "bg-white/10"
                                                    )}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Storyboard Shots Grid / List */}
                            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                                {shots.length === 0 ? (
                                    /* Empty State / Welcome to Director Mode */
                                    <div className="h-full flex flex-col items-center justify-center text-center p-8 max-w-lg mx-auto space-y-5">
                                        <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-violet-600/20 to-indigo-600/20 border border-violet-500/30 flex items-center justify-center shadow-xl shadow-violet-950/50">
                                            <Clapperboard className="w-8 h-8 text-violet-400 animate-pulse" />
                                        </div>
                                        <div className="space-y-2">
                                            <h3 className="text-xl font-black italic uppercase tracking-tight bg-gradient-to-r from-violet-300 via-indigo-200 to-cyan-300 bg-clip-text text-transparent">
                                                OpenArt Director Mode
                                            </h3>
                                            <p className="text-xs text-white/40 leading-relaxed font-medium">
                                                Upload your Character & Location anchors on the left, paste your rough script, and click <strong className="text-violet-300 font-bold">Orchestrate Director Crew</strong>.
                                                The multi-agent crew will break down your film into continuous shots, generate multimodal Gemini Omni Flash 1.1 prompts, and allow seamless shot-by-shot extending via last-frame capture!
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap gap-2 justify-center pt-2">
                                            {COMMERCIAL_PRESETS.map((p, i) => (
                                                <button
                                                    key={i}
                                                    onClick={() => { handleApplyPreset(p); }}
                                                    className="px-3 py-1.5 rounded-xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.08] text-[10px] font-bold text-white/70 hover:text-white transition-all"
                                                >
                                                    Try: {p.title}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                ) : (
                                    /* Active Shots Deck */
                                    <div className="space-y-6 max-w-5xl mx-auto">
                                        {/* Active Scene Overview & Continuity Anchors Bar */}
                                        {activeSceneTab !== 'all' && (() => {
                                            const currentScene = scenes.find(s => s.sceneNumber === activeSceneTab) || scenes[0];
                                            return currentScene ? (
                                                <div className="p-4 rounded-3xl border border-violet-500/20 bg-gradient-to-r from-violet-950/20 via-indigo-950/10 to-[#0c0c18] backdrop-blur-md space-y-3">
                                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                                        <div className="flex items-center gap-2.5">
                                                            <span className="px-2.5 py-1 rounded-xl bg-violet-600/30 text-violet-300 font-mono font-black text-xs border border-violet-500/40">
                                                                SCENE {currentScene.sceneNumber}
                                                            </span>
                                                            <input
                                                                type="text"
                                                                value={currentScene.title}
                                                                onChange={(e) => handleUpdateScene(currentScene.sceneNumber, 'title', e.target.value)}
                                                                className="bg-transparent text-sm font-black text-white focus:outline-none focus:border-b border-violet-400 max-w-md"
                                                                placeholder="Scene Title..."
                                                            />
                                                        </div>
                                                        <button
                                                            onClick={handleAddShotToActiveScene}
                                                            className="px-3 py-1.5 rounded-xl bg-violet-600/20 hover:bg-violet-600/40 text-violet-300 border border-violet-500/30 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all"
                                                        >
                                                            <Plus className="w-3.5 h-3.5" />
                                                            <span>Add Shot to Scene {currentScene.sceneNumber}</span>
                                                        </button>
                                                    </div>

                                                    {/* Dramatic Beat */}
                                                    <div className="flex items-center gap-2 text-[11px] text-white/60">
                                                        <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                                        <input
                                                            type="text"
                                                            value={currentScene.beat || ''}
                                                            onChange={(e) => handleUpdateScene(currentScene.sceneNumber, 'beat', e.target.value)}
                                                            className="bg-black/20 px-3 py-1 rounded-lg border border-white/5 text-white/80 focus:outline-none w-full text-[10px]"
                                                            placeholder="Dramatic beat, mood, or context for this scene..."
                                                        />
                                                    </div>

                                                    {/* Per-Scene Continuity Anchors */}
                                                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/5 text-[9px] font-mono">
                                                        <span className="text-white/30 uppercase tracking-wider">Scene Anchors:</span>
                                                        <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/5 text-cyan-300">
                                                            Actor: {currentScene.characterTag || characters[0]?.tag || '@char_1'}
                                                        </span>
                                                        <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/5 text-pink-300">
                                                            Wardrobe: {currentScene.wardrobeTag || wardrobeRef.tag}
                                                        </span>
                                                        <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/5 text-amber-300">
                                                            Prop: {currentScene.propTag || propRef.tag}
                                                        </span>
                                                        <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/5 text-emerald-300">
                                                            Location: {currentScene.locationTag || locationRef.tag}
                                                        </span>
                                                    </div>
                                                </div>
                                            ) : null;
                                        })()}

                                {(activeSceneTab === 'all' 
                                    ? shots 
                                    : shots.filter(s => (s.sceneNumber || 1) === activeSceneTab)
                                ).map((shot, index) => {
                                    const actualIndex = shots.findIndex(s => s.id === shot.id);
                                    const isGenerated = shot.status === 'completed' && shot.videoUrl;
                                    const isGenerating = shot.status === 'generating';

                                    return (
                                        <div
                                            key={shot.id}
                                            className={cn(
                                                "glass-card rounded-3xl border transition-all duration-300 overflow-hidden text-left relative",
                                                activeShotIndex === index
                                                    ? "border-violet-500/40 bg-gradient-to-b from-[#0e0e1e]/90 to-[#080812]/90 shadow-2xl shadow-violet-950/30"
                                                    : "border-white/[0.06] bg-[#0a0a14]/60 hover:border-white/15"
                                            )}
                                            onClick={() => setActiveShotIndex(index)}
                                        >
                                            {/* Shot Header */}
                                            <div className="px-5 py-3.5 border-b border-white/[0.04] bg-black/20 flex flex-wrap items-center justify-between gap-3">
                                                <div className="flex items-center gap-3">
                                                    <span className="w-6 h-6 rounded-lg bg-violet-600/30 border border-violet-500/40 text-violet-300 font-black text-[11px] flex items-center justify-center font-mono">
                                                        {index + 1}
                                                    </span>
                                                    <div>
                                                        <h4 className="text-xs font-black text-white tracking-wide">{shot.title}</h4>
                                                        <p className="text-[8.5px] font-mono text-white/40 uppercase tracking-widest mt-0.5">
                                                            {shot.shotType} • {shot.cameraMotion} • {shot.duration}s
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Shot Settings, Motion & Engine Tags */}
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    {/* Interactive Camera Motion Selector */}
                                                    <select
                                                        value={shot.cameraMotion || 'Slow push-in dolly'}
                                                        onChange={e => handleShotMotionChange(actualIndex, e.target.value)}
                                                        className="bg-black/50 border border-white/10 rounded-lg px-2 py-0.5 text-[8.5px] font-bold text-violet-300 outline-none cursor-pointer hover:border-violet-500/40"
                                                        title="Change camera movement for this shot"
                                                    >
                                                        <option value="Slow push-in dolly">🎥 Slow push-in dolly</option>
                                                        <option value="Gentle orbit ending in lock">🔄 Gentle orbit</option>
                                                        <option value="Pan left">⬅️ Pan left</option>
                                                        <option value="Pan right">➡️ Pan right</option>
                                                        <option value="Low-angle tilt up">⬆️ Low-angle tilt up</option>
                                                        <option value="FPV drone dive">🚁 FPV drone dive</option>
                                                        <option value="Tracking lateral movement">🏃 Tracking lateral</option>
                                                        <option value="Static locked off">🔒 Static lock</option>
                                                    </select>

                                                    <span className="px-1.5 py-0.5 rounded-md bg-white/[0.04] border border-white/10 text-white/70 text-[8px] font-mono font-bold uppercase">
                                                        {shot.aspectRatio || aspectRatio}
                                                    </span>
                                                    <span className="px-1.5 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-[8px] font-mono font-bold uppercase">
                                                        {shot.resolution || resolution}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-300 text-[8px] font-bold uppercase tracking-wider">
                                                        {shot.mode === 'extend' ? '⛓️ Extension' : shot.mode === 'i2v' ? '🖼️ I2V' : '✍️ T2V'}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[8px] font-mono uppercase">
                                                        ⚡ {selectedEngine === 'seedance' ? 'Seedance 2.0' : 'Omni Flash 1.1'}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Shot Content Split */}
                                            <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                                                
                                                {/* Left: Prompt & Directorial Blueprint (7 cols) */}
                                                <div className="lg:col-span-7 space-y-3">
                                                    {/* Anchors in this shot */}
                                                    <div className="flex flex-wrap gap-1.5 items-center">
                                                        <span className="text-[8px] font-black uppercase text-white/30 font-mono tracking-wider">Locks:</span>
                                                        <span className="px-2 py-0.5 rounded bg-violet-500/10 text-violet-300 text-[8.5px] font-bold border border-violet-500/20">
                                                            {shot.characterTag}
                                                        </span>
                                                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 text-[8.5px] font-bold border border-emerald-500/20">
                                                            {shot.locationTag}
                                                        </span>
                                                        {shot.audioBeat && (
                                                            <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 text-[8.5px] font-mono border border-amber-500/20 truncate max-w-[200px]">
                                                                🔊 {shot.audioBeat}
                                                            </span>
                                                        )}
                                                    </div>

                                                    {/* Prompt Editor */}
                                                    <div>
                                                        <div className="flex items-center justify-between mb-1">
                                                            <label className="text-[8.5px] font-black uppercase tracking-wider text-white/40 font-mono">
                                                                Multimodal Prompt Blueprint
                                                            </label>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => { e.stopPropagation(); handlePolishShotWithAstra(actualIndex); }}
                                                                disabled={polishingShotIndex === actualIndex}
                                                                className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-violet-600/20 hover:bg-violet-600/30 border border-violet-500/30 text-[8px] font-bold text-violet-300 hover:text-white transition-all disabled:opacity-50"
                                                                title="Use Astra AI (ChatGPT 6) to enhance this shot's camera action and cinematic realism"
                                                            >
                                                                {polishingShotIndex === actualIndex ? (
                                                                    <>
                                                                        <Loader2 className="w-2.5 h-2.5 animate-spin text-cyan-300" />
                                                                        <span>Polishing...</span>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <Sparkles className="w-2.5 h-2.5 text-cyan-300" />
                                                                        <span>Astra Polish</span>
                                                                    </>
                                                                )}
                                                            </button>
                                                        </div>
                                                        <textarea
                                                            value={shot.omniPrompt}
                                                            onChange={e => {
                                                                const val = e.target.value;
                                                                setShots(prev => prev.map((s, i) => i === actualIndex ? { ...s, omniPrompt: val } : s));
                                                            }}
                                                            rows={4}
                                                            className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-[11px] text-white/90 placeholder-white/20 outline-none focus:border-violet-500/50 resize-none font-mono leading-relaxed"
                                                        />
                                                    </div>

                                                    {/* Shot Action Controls */}
                                                    <div className="flex flex-wrap gap-2 pt-1">
                                                        <button
                                                            onClick={() => handleGenerateShot(actualIndex)}
                                                            disabled={isGenerating}
                                                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-black text-[10px] uppercase tracking-wider shadow-md shadow-violet-950/30 disabled:opacity-40 transition-all flex items-center gap-1.5"
                                                        >
                                                            {isGenerating ? (
                                                                <>
                                                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                    <span>Generating...</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Sparkles className="w-3.5 h-3.5 text-cyan-200" />
                                                                    <span>{isGenerated ? 'Re-Shoot Clip' : 'Generate with Omni Flash'}</span>
                                                                </>
                                                            )}
                                                        </button>

                                                        {/* EXTEND SHOT BUTTON (CRITICAL FEATURE) */}
                                                        {isGenerated && (
                                                            <button
                                                                onClick={() => handleExtendShot(actualIndex, 5)}
                                                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 text-white font-black text-[10px] uppercase tracking-wider shadow-md shadow-cyan-950/30 transition-all flex items-center gap-1.5 group"
                                                                title="Captures the screenshot of the last frame and chains into a new continuous shot"
                                                            >
                                                                <FastForward className="w-3.5 h-3.5 text-cyan-200 group-hover:translate-x-0.5 transition-transform" />
                                                                <span>Extend Scene (+5s / +10s)</span>
                                                            </button>
                                                        )}

                                                        <button
                                                            onClick={() => {
                                                                setShots(prev => prev.filter((_, i) => i !== actualIndex));
                                                            }}
                                                            className="p-2 rounded-xl border border-white/5 hover:border-red-500/30 text-white/30 hover:text-red-400 transition-all ml-auto"
                                                            title="Delete Shot"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>

                                                    {shot.errorMsg && (
                                                        <div className="p-2.5 rounded-xl border border-red-500/20 bg-red-500/10 text-red-300 text-[10px]">
                                                            {shot.errorMsg}
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Right: Keyframes & Video Output Stage (5 cols) */}
                                                <div className="lg:col-span-5 flex flex-col justify-center">
                                                    {isGenerated ? (
                                                        /* Generated Video Player */
                                                        <div className="space-y-2">
                                                            <div className="rounded-2xl overflow-hidden border border-white/10 bg-black aspect-video relative shadow-inner">
                                                                <video
                                                                    src={resolveUrl(shot.videoUrl)}
                                                                    controls
                                                                    loop
                                                                    className="w-full h-full object-contain"
                                                                />
                                                            </div>
                                                            <div className="flex gap-2 justify-end">
                                                                <a
                                                                    href={shot.videoUrl}
                                                                    download={`shot-${shot.shotNumber || actualIndex + 1}-omniflash.mp4`}
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    className="px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white text-[9px] font-bold uppercase tracking-wider transition-all flex items-center gap-1"
                                                                >
                                                                    <Download className="w-3 h-3" /> Download MP4
                                                                </a>
                                                            </div>
                                                        </div>
                                                    ) : isGenerating ? (
                                                        /* Generating Pulse State */
                                                        <div className="rounded-2xl border border-violet-500/30 bg-black/40 aspect-video flex flex-col items-center justify-center p-4 text-center space-y-3">
                                                            <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
                                                            <div>
                                                                <p className="text-[11px] font-bold text-white/90">{shot.progressMsg || 'Rendering Omni Flash...'}</p>
                                                                <p className="text-[8px] font-mono text-white/30 uppercase tracking-widest mt-1">Vertex AI Multimodal Node</p>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        /* Idle Keyframe Preview */
                                                        <div className="rounded-2xl border border-dashed border-white/10 bg-black/30 aspect-video flex flex-col items-center justify-center p-3 relative overflow-hidden group">
                                                            {shot.startFrame ? (
                                                                <>
                                                                    <img src={shot.startFrame} alt="Start frame" className="w-full h-full object-cover rounded-xl opacity-70 group-hover:opacity-100 transition-opacity" />
                                                                    <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/70 text-white/80 text-[7.5px] font-mono uppercase tracking-wider backdrop-blur-sm">
                                                                        Start Keyframe
                                                                    </span>
                                                                </>
                                                            ) : (
                                                                <div className="text-center space-y-1">
                                                                    <ImageIcon className="w-6 h-6 text-white/20 mx-auto" />
                                                                    <span className="text-[9px] font-bold text-white/40 block">Ready to Generate</span>
                                                                    <span className="text-[8px] text-white/20 font-mono block">Will use character/location anchor</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>

                                            </div>
                                        </div>
                                    );
                                })}

                                {/* Add Custom Scene Button */}
                                <button
                                    onClick={handleAddShotToActiveScene}
                                    className="w-full py-3.5 rounded-2xl border border-dashed border-violet-500/20 hover:border-violet-500/50 bg-violet-950/10 hover:bg-violet-950/20 text-violet-300 hover:text-white text-[10px] font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Add Shot to {activeSceneTab === 'all' ? 'Story' : `Scene ${activeSceneTab}`}</span>
                                </button>
                            </div>
                        )}
                    </div>
                </>
    );
}
