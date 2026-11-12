import React from 'react';
import { Sparkles, X, Loader2, ImageIcon, Download, User, MapPin, Box, Clapperboard } from 'lucide-react';
import { cn } from '../../lib/utils';
import { resolveUrl } from '../../config/apiConfig';
import { AI_DIRECTOR_MODELS, DIRECTORS } from './directorConstants';
import { AssetsLibrary } from '../panels/AssetsLibrary';

export function DirectorModals({ studio }) {
    const {
        showScriptModal, setShowScriptModal,
        selectedAiModel, setSelectedAiModel,
        selectedDirector, setSelectedDirector,
        scriptIdeaInput, setScriptIdeaInput,
        videoDuration,
        aspectRatio,
        isGeneratingScript,
        handleGenerateScriptWithAstra,
        galleryPickerType, setGalleryPickerType,
        setCharacters,
        activeCharacterIndex,
        setWardrobeRef,
        setPropRef,
        setLocationRef,
        setFirstFrameRef,
        activeLightboxImage, setActiveLightboxImage
    } = studio;

    return (
        <>
            {showScriptModal && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[9999] p-4 animate-fade-in">
                    <div className="w-full max-w-xl bg-[#0d0d1a] border border-white/15 rounded-3xl overflow-hidden shadow-2xl p-6 space-y-4">
                        <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-violet-900/40">
                                    <Sparkles className="w-4 h-4 text-white" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black uppercase text-white tracking-wide">Write Script with AI</h3>
                                    <p className="text-[9px] text-cyan-300 font-mono">
                                        Powered by {AI_DIRECTOR_MODELS.find(m => m.id === selectedAiModel)?.name || 'Gemini 2.5 Flash'} & Cinema Engine
                                    </p>
                                </div>
                            </div>
                            <button onClick={() => setShowScriptModal(false)} className="text-white/40 hover:text-white">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Model & Persona Selection Row */}
                        <div className="p-3 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-between gap-2">
                            <div className="flex-1 min-w-0">
                                <label className="text-[8px] font-mono uppercase text-white/40 font-bold block mb-1">AI Story & Script Model</label>
                                <select
                                    value={selectedAiModel}
                                    onChange={e => setSelectedAiModel(e.target.value)}
                                    className="w-full bg-black/60 border border-white/15 rounded-xl px-2.5 py-1.5 text-[10px] font-bold text-cyan-300 outline-none hover:border-cyan-500/50 cursor-pointer font-mono"
                                >
                                    {AI_DIRECTOR_MODELS.map(m => (
                                        <option key={m.id} value={m.id} className="bg-[#0c0c16] text-white">
                                            {m.name} — {m.badge} ({m.provider})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex-1 min-w-0">
                                <label className="text-[8px] font-mono uppercase text-white/40 font-bold block mb-1">Director Persona</label>
                                <select
                                    value={selectedDirector}
                                    onChange={e => setSelectedDirector(e.target.value)}
                                    className="w-full bg-black/60 border border-white/15 rounded-xl px-2.5 py-1.5 text-[10px] font-bold text-violet-300 outline-none hover:border-violet-500/50 cursor-pointer"
                                >
                                    {DIRECTORS.map(d => (
                                        <option key={d.name} value={d.name} className="bg-[#0c0c16] text-white">{d.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <p className="text-[11px] text-white/60 leading-relaxed">
                            Describe your commercial concept, movie logline, or product pitch. The selected AI model will construct an industry-standard shooting script with clean camera cuts, natural dialogue, and zero visual morphing.
                        </p>

                        <textarea
                            value={scriptIdeaInput}
                            onChange={e => setScriptIdeaInput(e.target.value)}
                            placeholder="E.g. A 60-second cinematic commercial for a futuristic titanium watch. Protagonist walks through rain-slicked Tokyo streets under glowing neon reflections..."
                            rows={4}
                            className="w-full bg-black/50 border border-white/10 rounded-2xl p-3 text-[11.5px] text-white placeholder-white/30 outline-none focus:border-violet-500/50 resize-none font-sans leading-relaxed"
                        />

                        {/* Quick Idea Starters */}
                        <div className="space-y-1.5">
                            <span className="text-[8.5px] font-mono font-bold uppercase text-white/40">Quick Starters:</span>
                            <div className="flex flex-wrap gap-1.5">
                                {[
                                    "Futuristic titanium cyber-watch in Tokyo neon rain",
                                    "Luxury velvet fragrance commercial at golden hour",
                                    "Autonomous electric hypercar speeding across alpine switchbacks",
                                    "Sci-Fi thriller teaser on a foggy megacity rooftop"
                                ].map((starter, si) => (
                                    <button
                                        key={si}
                                        type="button"
                                        onClick={() => setScriptIdeaInput(starter)}
                                        className="text-[9px] px-2.5 py-1 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] text-white/70 hover:text-white border border-white/5 transition-all text-left"
                                    >
                                        {starter}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Settings snapshot */}
                        <div className="p-3 rounded-xl bg-black/30 border border-white/5 flex items-center justify-between text-[9px] font-mono text-white/50">
                            <span>Duration: <strong className="text-violet-300">{videoDuration}</strong></span>
                            <span>Model: <strong className="text-cyan-300">{AI_DIRECTOR_MODELS.find(m => m.id === selectedAiModel)?.name || selectedAiModel}</strong></span>
                            <span>Ratio: <strong className="text-emerald-300">{aspectRatio}</strong></span>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowScriptModal(false)}
                                className="flex-1 py-2.5 rounded-xl border border-white/10 text-white/60 hover:text-white text-[10px] font-bold uppercase tracking-wider transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleGenerateScriptWithAstra}
                                disabled={isGeneratingScript || !scriptIdeaInput.trim()}
                                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 hover:from-violet-500 hover:to-cyan-400 text-white font-black text-[10px] uppercase tracking-wider shadow-lg shadow-violet-900/40 disabled:opacity-40 transition-all flex items-center justify-center gap-2 cursor-pointer"
                            >
                                {isGeneratingScript ? (
                                    <>
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        <span>AI Writing Script...</span>
                                    </>
                                ) : (
                                    <>
                                        <Sparkles className="w-3.5 h-3.5 text-cyan-200" />
                                        <span>Generate Script</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Assets Gallery Picker Modal if user wants to pick from Studio Library */}
            {galleryPickerType && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[9999] p-6">
                    <div className="w-full max-w-2xl bg-[#0e0e1a] border border-white/10 rounded-3xl overflow-hidden shadow-2xl p-5 space-y-4">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-black uppercase text-white">Select from Asset Library</span>
                            <button onClick={() => setGalleryPickerType(null)} className="text-white/40 hover:text-white">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="h-96 overflow-y-auto">
                            <AssetsLibrary onSelectAsset={(item) => {
                                const url = item.url || item.imageUrl;
                                if (galleryPickerType === 'character') {
                                    setCharacters(prev => prev.map((c, idx) => idx === activeCharacterIndex ? { ...c, image: url } : c));
                                } else if (galleryPickerType === 'wardrobe') {
                                    setWardrobeRef(prev => ({ ...prev, image: url }));
                                } else if (galleryPickerType === 'prop') {
                                    setPropRef(prev => ({ ...prev, image: url }));
                                } else if (galleryPickerType === 'location') {
                                    setLocationRef(prev => ({ ...prev, image: url }));
                                } else if (galleryPickerType === 'first_frame') {
                                    setFirstFrameRef(prev => ({ ...prev, image: url }));
                                }
                                setGalleryPickerType(null);
                            }} />
                        </div>
                    </div>
                </div>
            )}

            {/* Concept Sheet High-Res Lightbox Modal */}
            {activeLightboxImage && (
                <div 
                    className="fixed inset-0 bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center z-[99999] p-4 sm:p-8 animate-fade-in"
                    onClick={() => setActiveLightboxImage(null)}
                >
                    <div 
                        className="relative max-w-5xl w-full max-h-[90vh] bg-[#0c0c18] border border-white/15 rounded-3xl overflow-hidden shadow-2xl flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Lightbox Header Bar */}
                        <div className="px-5 py-3.5 border-b border-white/[0.08] bg-black/60 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <ImageIcon className="w-4 h-4 text-pink-400" />
                                <span className="text-xs font-black uppercase tracking-wider text-white">
                                    Visual Concept Art Preview
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <a
                                    href={resolveUrl(activeLightboxImage)}
                                    download="concept_sheet_art.png"
                                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold flex items-center gap-1.5 transition-all"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Download Original</span>
                                </a>
                                <button
                                    onClick={() => setActiveLightboxImage(null)}
                                    className="p-1.5 rounded-xl text-white/40 hover:text-white hover:bg-white/10 transition-all"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {/* Image Viewer Area */}
                        <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-black/90 min-h-[400px]">
                            <img
                                src={resolveUrl(activeLightboxImage)}
                                alt="High-Res Concept Sheet"
                                className="max-w-full max-h-[72vh] object-contain rounded-xl shadow-2xl border border-white/5"
                            />
                        </div>

                        {/* Lightbox Footer Actions: Quick Hook to Anchors */}
                        <div className="px-5 py-3 border-t border-white/[0.08] bg-black/60 flex flex-wrap items-center justify-between gap-3">
                            <span className="text-[9px] font-mono text-white/40 uppercase tracking-widest font-bold">
                                Quick Apply as Video Continuity Reference:
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    onClick={() => {
                                        setCharacters(prev => prev.map((c, idx) => idx === 0 ? { ...c, image: activeLightboxImage } : c));
                                        setActiveLightboxImage(null);
                                    }}
                                    className="px-2.5 py-1 rounded-xl bg-violet-600/30 hover:bg-violet-600/50 border border-violet-500/40 text-[9px] font-bold text-violet-200 transition-all flex items-center gap-1"
                                >
                                    <User className="w-3 h-3" />
                                    <span>Set as Lead Actor</span>
                                </button>
                                <button
                                    onClick={() => {
                                        setLocationRef(prev => ({ ...prev, image: activeLightboxImage }));
                                        setActiveLightboxImage(null);
                                    }}
                                    className="px-2.5 py-1 rounded-xl bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-500/40 text-[9px] font-bold text-cyan-200 transition-all flex items-center gap-1"
                                >
                                    <MapPin className="w-3 h-3" />
                                    <span>Set as Location</span>
                                </button>
                                <button
                                    onClick={() => {
                                        setPropRef(prev => ({ ...prev, image: activeLightboxImage }));
                                        setActiveLightboxImage(null);
                                    }}
                                    className="px-2.5 py-1 rounded-xl bg-amber-600/30 hover:bg-amber-600/50 border border-amber-500/40 text-[9px] font-bold text-amber-200 transition-all flex items-center gap-1"
                                >
                                    <Box className="w-3 h-3" />
                                    <span>Set as Prop</span>
                                </button>
                                <button
                                    onClick={() => {
                                        setFirstFrameRef(prev => ({ ...prev, image: activeLightboxImage }));
                                        setActiveLightboxImage(null);
                                    }}
                                    className="px-2.5 py-1 rounded-xl bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/40 text-[9px] font-bold text-emerald-200 transition-all flex items-center gap-1"
                                >
                                    <Clapperboard className="w-3 h-3" />
                                    <span>Set as Shot 1 Start Frame</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
