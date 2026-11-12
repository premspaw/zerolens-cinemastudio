import React from 'react';
import { Wand2, UploadCloud, Sparkles } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { DIRECTORS } from '../directorConstants';

export default function DeckScriptSection({
    selectedDirector, setSelectedDirector,
    scriptTab, setScriptTab,
    scriptText, setScriptText,
    dialogueText, setDialogueText,
    setShowScriptModal,
    scriptFileInputRef,
    handleScriptFileUpload,
    handleAutoExtractFromScript,
    isAutoExtracting,
}) {
    return (
        <div className="p-4 border-b border-[#2A2E3D] bg-[#14161D] space-y-3 shrink-0 shadow-lg shadow-black/40 font-['Poppins',sans-serif]">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Wand2 className="w-3.5 h-3.5 text-[#D5FF40]" />
                    <span className="text-[10px] font-black uppercase tracking-wider text-white font-mono">
                        Script &amp; Dialogues
                    </span>
                </div>
                
                {/* Director Persona dropdown */}
                <select
                    value={selectedDirector}
                    onChange={e => setSelectedDirector(e.target.value)}
                    className="bg-[#0C0C0E] border border-[#2A2E3D] rounded-lg px-2 py-1 text-[8.5px] font-bold text-[#D5FF40] outline-none hover:border-[#D5FF40]/60 cursor-pointer"
                    title="Select Director Persona"
                >
                    {DIRECTORS.map(d => (
                        <option key={d.name} value={d.name} className="bg-[#0C0C0E] text-white">
                            {d.name}
                        </option>
                    ))}
                </select>
            </div>

            {/* Script / Dialogue View Tabs */}
            <div className="flex items-center bg-[#0C0C0E] p-0.5 rounded-xl border border-[#2A2E3D] gap-1">
                <button
                    type="button"
                    onClick={() => setScriptTab('screenplay')}
                    className={cn(
                        "flex-1 py-1 rounded-lg text-[9px] font-bold transition-all text-center cursor-pointer",
                        scriptTab === 'screenplay'
                            ? "bg-[#D5FF40] text-[#0A0B0E] font-bold shadow-xs"
                            : "text-[#C0C2B8] hover:text-white"
                    )}
                >
                    Screenplay
                </button>
                <button
                    type="button"
                    onClick={() => setScriptTab('dialogues')}
                    className={cn(
                        "flex-1 py-1 rounded-lg text-[9px] font-bold transition-all text-center flex items-center justify-center gap-1 cursor-pointer",
                        scriptTab === 'dialogues'
                            ? "bg-[#D5FF40] text-[#0A0B0E] font-bold shadow-xs"
                            : "text-[#C0C2B8] hover:text-white"
                    )}
                >
                    <span>Dialogues</span>
                    {dialogueText.trim() && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#D5FF40]" />
                    )}
                </button>
                <button
                    type="button"
                    onClick={() => setScriptTab('combined')}
                    className={cn(
                        "flex-1 py-1 rounded-lg text-[9px] font-bold transition-all text-center cursor-pointer",
                        scriptTab === 'combined'
                            ? "bg-[#D5FF40] text-[#0A0B0E] font-bold shadow-xs"
                            : "text-[#C0C2B8] hover:text-white"
                    )}
                >
                    Combined
                </button>
            </div>

            {/* Interactive Script Actions */}
            <div className="grid grid-cols-3 gap-1.5">
                <input
                    ref={scriptFileInputRef}
                    type="file"
                    accept=".txt,.md,.doc,.docx,.pdf,.json,text/plain"
                    className="hidden"
                    onChange={e => handleScriptFileUpload(e.target.files?.[0])}
                />
                <button
                    type="button"
                    onClick={() => scriptFileInputRef.current?.click()}
                    className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-xl bg-[#0C0C0E] hover:bg-[#1A1D27] border border-[#2A2E3D] text-[9px] font-bold text-[#C0C2B8] hover:text-white transition-all group cursor-pointer"
                    title="Upload script from computer (.txt, .md, .pdf, .json)"
                >
                    <UploadCloud className="w-3 h-3 text-[#D5FF40] group-hover:scale-110 transition-transform" />
                    <span className="truncate">Load File</span>
                </button>

                <button
                    type="button"
                    onClick={() => handleAutoExtractFromScript()}
                    disabled={isAutoExtracting || (!scriptText.trim() && !dialogueText.trim())}
                    className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-xl bg-emerald-950/40 hover:bg-emerald-900/40 border border-emerald-500/30 text-[9px] font-bold text-emerald-300 hover:text-white transition-all disabled:opacity-40 group cursor-pointer"
                    title="Auto-detect Characters, Dialogues & Settings from your loaded script"
                >
                    <Sparkles className="w-3 h-3 text-emerald-400 group-hover:rotate-12 transition-transform" />
                    <span className="truncate">Auto-Detect</span>
                </button>

                <button
                    type="button"
                    onClick={() => setShowScriptModal(true)}
                    className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-xl bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 border border-[#D5FF40]/30 text-[9px] font-bold text-[#D5FF40] hover:text-white transition-all group cursor-pointer"
                    title="Generate a shooting script from an idea with Astra (ChatGPT 6)"
                >
                    <Wand2 className="w-3 h-3 text-[#D5FF40] group-hover:scale-110 transition-transform" />
                    <span className="truncate">AI Writer</span>
                </button>
            </div>

            {/* Dual Mode Textareas */}
            {scriptTab === 'screenplay' && (
                <div className="space-y-1">
                    <textarea
                        value={scriptText}
                        onChange={e => setScriptText(e.target.value)}
                        placeholder="Paste or write your scene actions, environment beats, and visual directions here..."
                        rows={4}
                        className="w-full bg-[#0C0C0E] border border-[#2A2E3D] rounded-2xl p-2.5 text-[11px] text-white placeholder-[#C0C2B8]/40 outline-none focus:border-[#D5FF40] resize-none font-sans leading-relaxed custom-scrollbar"
                    />
                    <div className="flex items-center justify-between text-[8px] font-mono text-[#C0C2B8] px-1">
                        <span>{scriptText.trim().split(/\s+/).filter(Boolean).length} words</span>
                        <span>Screenplay Actions</span>
                    </div>
                </div>
            )}

            {scriptTab === 'dialogues' && (
                <div className="space-y-1">
                    <textarea
                        value={dialogueText}
                        onChange={e => setDialogueText(e.target.value)}
                        placeholder="Paste spoken dialogues (e.g. ALEX: &quot;We have 10 seconds.&quot; / ELENA: &quot;Make every second count.&quot;)..."
                        rows={4}
                        className="w-full bg-[#0C0C0E] border border-[#2A2E3D] rounded-2xl p-2.5 text-[11px] text-[#D5FF40] placeholder-[#C0C2B8]/40 outline-none focus:border-[#D5FF40] resize-none font-mono leading-relaxed custom-scrollbar"
                    />
                    <div className="flex items-center justify-between text-[8px] font-mono text-[#D5FF40]/80 px-1">
                        <span>{dialogueText.trim().split('\n').filter(Boolean).length} dialogue lines</span>
                        <span>Spoken Lines &amp; Audio Beats</span>
                    </div>
                </div>
            )}

            {scriptTab === 'combined' && (
                <div className="space-y-2">
                    <div className="p-2 rounded-xl bg-[#0C0C0E] border border-[#2A2E3D] max-h-36 overflow-y-auto space-y-1.5 custom-scrollbar text-[10px]">
                        <div>
                            <p className="text-[8px] uppercase font-bold text-[#D5FF40] font-mono">Screenplay Beat:</p>
                            <p className="text-white/80 leading-relaxed">{scriptText || 'No screenplay actions loaded'}</p>
                        </div>
                        {dialogueText && (
                            <div className="pt-1 border-t border-[#2A2E3D]">
                                <p className="text-[8px] uppercase font-bold text-emerald-400 font-mono">Spoken Dialogues:</p>
                                <p className="text-[#D5FF40] font-mono leading-relaxed whitespace-pre-line">{dialogueText}</p>
                            </div>
                        )}
                    </div>
                    <div className="flex items-center justify-between text-[8px] font-mono text-[#C0C2B8] px-1">
                        <span>Combined Orchestration Context</span>
                    </div>
                </div>
            )}
        </div>
    );
}

