import React from 'react';
import {
  Layers, HardDrive, Expand, Trash2, Pencil, ExternalLink, Play, Video,
  Image as ImageIcon, Loader2, Sparkles
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';
import { CyclingLoadingText } from './CyclingLoadingText';

export function MarketingVaultGallery({ studio }) {
  const {
    showTemplatePanel, setShowTemplatePanel,
    showGeneratorPanel, setShowGeneratorPanel,
    isGenerating,
    pollMsg,
    generationHistory, setGenerationHistory,
    setZoomedImage, setZoomedIndex,
    setInpaintOpen,
    imageSize,
    activeCategory
  } = studio;

  return (
    <div className={cn(
                    "flex-1 flex flex-col bg-[#0a0a0a] min-w-0 h-full relative overflow-hidden transition-all duration-300",
                    (showTemplatePanel || showGeneratorPanel) ? "hidden md:flex" : "flex"
                )}>
                    {/* Vault Header Bar */}
                    <div className="h-11 border-b border-white/10 px-3 sm:px-4 flex items-center justify-between shrink-0 bg-black/50 backdrop-blur-md">
                        <div className="flex items-center gap-2">
                            <Layers className="w-4 h-4 text-lime-400" />
                            <span className="text-[11px] font-black uppercase tracking-wider text-white">Asset Vault</span>
                            <span className="text-[9px] px-2 py-0.5 rounded-full bg-white/10 text-white/60 font-mono">
                                {generationHistory.length} creations
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            {/* Toggle Templates Drawer Button (Desktop & Mobile) */}
                            <button
                                type="button"
                                onClick={() => setShowTemplatePanel(prev => !prev)}
                                className={cn(
                                    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border cursor-pointer",
                                    showTemplatePanel
                                        ? "bg-orange-500/20 text-orange-300 border-orange-500/40 shadow-sm"
                                        : "bg-white/5 hover:bg-white/10 text-white/70 border-white/10 hover:border-white/20"
                                )}
                                title={showTemplatePanel ? "Close Template Drawer" : "Open Template Drawer"}
                            >
                                <LayoutGrid className="w-3.5 h-3.5 text-orange-400" />
                                <span>{showTemplatePanel ? "Hide Templates" : "Browse Templates"}</span>
                            </button>

                            {/* Mobile button to open Studio */}
                            <button
                                type="button"
                                onClick={() => setShowGeneratorPanel(true)}
                                className="md:hidden flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#c8f135] text-black font-black text-[10px] uppercase tracking-wider shadow-lg cursor-pointer"
                            >
                                <Wand2 className="w-3.5 h-3.5" />
                                <span>Create ⚡</span>
                            </button>
                        </div>
                    </div>

                    {/* ── UGC-STYLE FIXED GRID (Larger Preview Cards & Clean Padding) ── */}
                    <div className="flex-1 overflow-y-auto bg-[#0a0a0a] custom-scrollbar p-2.5 sm:p-3" style={{ minHeight: 0 }}>
                                {isGenerating && generationHistory.length === 0 ? (
                                    <div className="w-full h-full flex flex-col items-center justify-center gap-4 min-h-[300px]">
                                        <div className="relative w-16 h-16">
                                            <div className="absolute inset-0 rounded-full border-4 border-white/5" />
                                            <div className="absolute inset-0 rounded-full border-4 border-t-[#c8f135] border-r-transparent border-b-transparent border-l-transparent animate-spin" />
                                            <Wand2 className="absolute inset-0 m-auto w-6 h-6 text-[#c8f135]" />
                                        </div>
                                        <CyclingLoadingText messages={activeCategory === 'realestate' ? LOADING_MESSAGES_REALESTATE : LOADING_MESSAGES_DEFAULT} />
                                    </div>
                                ) : generationHistory.length > 0 ? (
                                    <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-5 gap-3 items-start">
                                        {/* Generating spinner tile */}
                                        {isGenerating && (
                                            <div className="w-full rounded-lg border border-[#c8f135]/20 bg-[#0d0d0d] flex flex-col items-center justify-center gap-2 relative overflow-hidden" 
                                                style={{
                                                    aspectRatio: workspaceMode === 'ads-studio'
                                                        ? getAspectRatio(adsAspectRatio)
                                                        : ((Object.keys(upscalingItems).length > 0 && generationHistory.find(i => upscalingItems[i.url]))
                                                            ? getAspectRatio(generationHistory.find(i => upscalingItems[i.url]))
                                                            : getAspectRatio(imageSize)),
                                                    maxHeight: 'min(72vh, 520px)'
                                                }}>
                                                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.04] to-transparent" style={{animation:'shimmer 1.8s infinite', transform:'translateX(-100%)'}} />
                                                <div className="relative w-8 h-8">
                                                    <div className="absolute inset-0 rounded-full border-2 border-[#c8f135]/20" />
                                                    <div className="absolute inset-0 rounded-full border-2 border-t-[#c8f135] border-r-transparent border-b-transparent border-l-transparent animate-spin" />
                                                    <Wand2 className="absolute inset-0 m-auto w-3.5 h-3.5 text-[#c8f135]" />
                                                </div>
                                                <span className="text-[7px] text-[#c8f135] font-bold uppercase tracking-widest animate-pulse">Generating…</span>
                                            </div>
                                        )}
                                        {generationHistory.map((item, idx) => (
                                            <motion.div key={item.ts || idx}
                                                initial={{ opacity: 0, scale: 0.95 }}
                                                animate={{ opacity: 1, scale: 1 }}
                                                transition={{ duration: 0.3 }}
                                                className="relative rounded-lg overflow-hidden w-full bg-black/60 flex items-center justify-center border border-white/10 hover:border-white/30 transition-all cursor-pointer shadow-md"
                                                style={{ aspectRatio: getAspectRatio(item), maxHeight: 'min(72vh, 520px)' }}
                                                onClick={() => openZoom(item.url)}
                                            >
                                                {item.type === 'video'
                                                    ? <video src={item.url} className="w-full h-full object-cover" autoPlay loop playsInline muted />
                                                    : <img src={item.url} alt={`gen-${idx}`} className="w-full h-full object-cover" />
                                                }
                                            </motion.div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center gap-3 select-none min-h-[300px]">
                                        <div className="w-14 h-14 rounded-2xl bg-white/3 border border-white/8 flex items-center justify-center">
                                            <ImageIcon className="w-7 h-7 text-white/15" />
                                        </div>
                                        <p className="text-[10px] text-white/20 font-black uppercase tracking-widest">Generated assets appear here</p>
                                        <p className="text-[8px] text-white/10 font-mono">
                                            {selectedTemplate ? `${selectedTemplate.name} · ` : ''}write a prompt or choose a template to start
                                        </p>
                                    </div>
                                )}
                            </div>

                </div>

  );
}
