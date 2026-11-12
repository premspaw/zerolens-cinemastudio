import React from 'react';
import { Sparkles, X, Loader2, Send, Layers } from 'lucide-react';
import { cn } from '../../lib/utils';

export function DirectorSidePanels({ studio }) {
    const {
        showVibeDirector, setShowVibeDirector,
        vibeMessages,
        isVibeDirecting,
        vibeInput, setVibeInput,
        handleSendVibeMessage,
        vibeChatEndRef,
        activeSceneTab,
        shots,
        activeShotIndex,
        showMemoryPanel, setShowMemoryPanel,
        memory,
        newMemoryNote, setNewMemoryNote,
        handleAddMemory,
        handleDeleteMemory
    } = studio;

    return (
        <>
            {showVibeDirector && (
                <aside className="w-88 sm:w-96 shrink-0 border-l border-white/[0.08] bg-[#090914]/95 backdrop-blur-2xl flex flex-col z-40 animate-fade-in shadow-2xl">
                    {/* Header */}
                    <div className="p-4 border-b border-white/[0.06] flex items-center justify-between bg-black/40">
                        <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-violet-900/30">
                                <Sparkles className="w-3.5 h-3.5 text-white animate-pulse" />
                            </div>
                            <div>
                                <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-black text-white uppercase tracking-wider">Astra AI Co-Director</span>
                                    <span className="px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 text-[7.5px] font-mono font-bold">gpt-6-astra</span>
                                </div>
                                <p className="text-[8.5px] text-white/40 font-mono">Live Natural Language Studio Director</p>
                            </div>
                        </div>
                        <button 
                            onClick={() => setShowVibeDirector(false)} 
                            className="text-white/40 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Live Project & Active Target Bar */}
                    <div className="px-4 py-2 border-b border-white/[0.04] bg-white/[0.01] flex flex-col gap-1.5 text-[9px] font-mono text-white/50">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded bg-violet-600/30 text-violet-300 font-bold border border-violet-500/40">
                                    {activeSceneTab === 'all' ? 'ALL SCENES' : `SCENE ${activeSceneTab}`}
                                </span>
                                {shots[activeShotIndex] && (
                                    <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/30 truncate max-w-[140px]">
                                        TARGET: Shot {shots[activeShotIndex].shotNumber || activeShotIndex + 1} ({shots[activeShotIndex].title})
                                    </span>
                                )}
                            </div>
                            <span className="text-[8px] text-white/30">{shots.length} Shots</span>
                        </div>
                    </div>

                    {/* Chat Messages */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3.5 custom-scrollbar">
                        {vibeMessages.map((msg) => (
                            <div
                                key={msg.id}
                                className={cn(
                                    "p-3 rounded-2xl text-[11px] leading-relaxed max-w-[90%] space-y-2",
                                    msg.sender === 'user'
                                        ? "ml-auto bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-br-none shadow-md shadow-violet-950/40"
                                        : "mr-auto bg-white/[0.04] border border-white/10 text-white/90 rounded-bl-none shadow-lg"
                                )}
                            >
                                <p className="whitespace-pre-wrap">{msg.text}</p>
                                {msg.suggestedNextSteps && msg.suggestedNextSteps.length > 0 && (
                                    <div className="pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
                                        {msg.suggestedNextSteps.map((chip, ci) => (
                                            <button
                                                key={ci}
                                                onClick={() => handleSendVibeMessage(chip)}
                                                className="text-[8.5px] px-2 py-0.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/20 text-cyan-300 font-mono transition-all"
                                            >
                                                + {chip}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}

                        {isVibeDirecting && (
                            <div className="flex items-center gap-2 p-3 rounded-2xl bg-black/40 border border-white/10 text-white/60 text-[10px] w-fit">
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                                <span>Astra is analyzing direction & updating storyboard...</span>
                            </div>
                        )}
                        <div ref={vibeChatEndRef} />
                    </div>

                    {/* Quick Suggestion Chips */}
                    <div className="p-2.5 border-t border-white/[0.04] bg-black/20 flex flex-wrap gap-1.5">
                        {[
                            'Switch all to 9:16 Reels',
                            'Upgrade resolution to 4K',
                            'Golden hour lighting',
                            'Fast dynamic camera moves',
                            'Add dramatic macro close-up'
                        ].map((chip, ci) => (
                            <button
                                key={ci}
                                onClick={() => handleSendVibeMessage(chip)}
                                disabled={isVibeDirecting}
                                className="text-[8px] px-2 py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] text-white/60 hover:text-white border border-white/5 transition-all font-mono"
                            >
                                {chip}
                            </button>
                        ))}
                    </div>

                    {/* Chat Input */}
                    <div className="p-3 border-t border-white/[0.08] bg-black/50">
                        <form
                            onSubmit={(e) => { e.preventDefault(); handleSendVibeMessage(); }}
                            className="flex items-center gap-2"
                        >
                            <input
                                type="text"
                                value={vibeInput}
                                onChange={e => setVibeInput(e.target.value)}
                                placeholder="Direct Astra (e.g. 'Make shot 2 more suspenseful')..."
                                disabled={isVibeDirecting}
                                className="flex-1 bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-[10.5px] text-white placeholder-white/30 outline-none focus:border-violet-500/50"
                            />
                            <button
                                type="submit"
                                disabled={!vibeInput.trim() || isVibeDirecting}
                                className="p-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-40 transition-all"
                                title="Send direction to Astra"
                            >
                                <Send className="w-3.5 h-3.5" />
                            </button>
                        </form>
                    </div>
                </aside>
            )}

            {/* ----------------- VISUAL MEMORY SLIDE-OUT DRAWER ----------------- */}
            {showMemoryPanel && (
                <aside className="w-80 shrink-0 border-l border-white/[0.08] bg-[#0a0a14]/95 backdrop-blur-2xl flex flex-col p-5 space-y-4 z-40 animate-fade-in">
                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                        <div className="flex items-center gap-2">
                            <Layers className="w-4 h-4 text-violet-400" />
                            <span className="text-xs font-black uppercase tracking-wider text-white">Director's Memory</span>
                        </div>
                        <button onClick={() => setShowMemoryPanel(false)} className="text-white/40 hover:text-white">
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    <p className="text-[9px] text-white/40 leading-relaxed">
                        Visual memories anchor character appearance, lighting continuity, and brand rules across all scene prompts and shot extensions.
                    </p>

                    <div className="space-y-2">
                        <textarea
                            value={newMemoryNote}
                            onChange={e => setNewMemoryNote(e.target.value)}
                            placeholder="Add continuity note (e.g. Always keep emerald watch hands glowing in shadows)..."
                            rows={2}
                            className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-[10px] text-white placeholder-white/20 outline-none focus:border-violet-500/40 resize-none font-sans"
                        />
                        <button
                            onClick={handleAddMemory}
                            disabled={!newMemoryNote.trim()}
                            className="w-full py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-bold text-[9px] uppercase tracking-wider disabled:opacity-40 transition-all"
                        >
                            + Save Memory Anchor
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar pr-1">
                        {memory.length === 0 ? (
                            <p className="text-[9px] text-white/25 italic p-3 text-center">No visual memories saved yet.</p>
                        ) : (
                            memory.map((m, idx) => (
                                <div key={idx} className="group relative p-2.5 rounded-xl border border-white/5 bg-white/[0.02] text-[9px] text-white/70 leading-relaxed">
                                    <span>{m}</span>
                                    <button
                                        onClick={() => handleDeleteMemory(idx)}
                                        className="absolute right-1.5 top-1.5 opacity-0 group-hover:opacity-100 text-white/30 hover:text-red-400 p-0.5 transition-all"
                                    >
                                        <X className="w-2.5 h-2.5" />
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </aside>
            )}
        </>
    );
}
