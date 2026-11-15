import React from 'react';
import {
  Layers, HardDrive, Expand, Trash2, Pencil, ExternalLink, Play, Video,
  Image as ImageIcon, Loader2, Sparkles, LayoutGrid, Wand2
} from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';
import {
  LOADING_MESSAGES_DEFAULT,
  LOADING_MESSAGES_REALESTATE
} from '../marketingConstants';
import { CyclingLoadingText } from './CyclingLoadingText';

export function MarketingVaultGallery({ studio }) {
  const {
    showTemplatePanel, setShowTemplatePanel,
    showGeneratorPanel, setShowGeneratorPanel,
    workspaceMode,
    adsAspectRatio,
    upscalingItems = {},
    getAspectRatio,
    openZoom,
    selectedTemplate,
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
                    "flex-1 flex flex-col bg-neutral-950 min-w-0 h-full relative overflow-hidden transition-colors duration-200",
                    (showTemplatePanel || showGeneratorPanel) ? "hidden md:flex" : "flex"
                )}>
                    {/* Vault Header Bar */}
                    <div className="h-12 border-b border-white/[0.07] px-3 sm:px-4 flex items-center justify-between shrink-0 bg-neutral-950/90 backdrop-blur-md">
                        <div className="flex items-center gap-2.5">
                            <Layers className="size-4 text-neutral-400" />
                            <h2 className="text-xs font-semibold tracking-tight text-neutral-100 text-balance">Asset Vault</h2>
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.06] text-neutral-400 tabular-nums">
                                {generationHistory.length} Assets
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setShowTemplatePanel(prev => !prev)}
                                className={cn(
                                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                                    showTemplatePanel
                                        ? "bg-[#c8f135]/15 text-[#c8f135] border-[#c8f135]/35"
                                        : "bg-white/[0.05] hover:bg-white/[0.09] text-neutral-200 border-white/[0.08]"
                                )}
                                aria-label={showTemplatePanel ? "Hide Templates Drawer" : "Browse Templates Drawer"}
                            >
                                <LayoutGrid className="size-3.5" />
                                <span>{showTemplatePanel ? "Hide Templates" : "Templates"}</span>
                            </button>
                        </div>
                    </div>

                    {/* Vault Grid */}
                    <div className="flex-1 overflow-y-auto bg-neutral-950 custom-scrollbar p-3 sm:p-4" style={{ minHeight: 0 }}>
                                {isGenerating && generationHistory.length === 0 ? (
                                    <div className="w-full h-full flex flex-col items-center justify-center gap-4 min-h-[300px]">
                                        <div className="relative size-14">
                                            <div className="absolute inset-0 rounded-full border-2 border-white/10" />
                                            <div className="absolute inset-0 rounded-full border-2 border-t-[#c8f135] border-r-transparent border-b-transparent border-l-transparent animate-spin" />
                                            <Wand2 className="absolute inset-0 m-auto size-5 text-[#c8f135]" />
                                        </div>
                                        <CyclingLoadingText messages={activeCategory === 'realestate' ? LOADING_MESSAGES_REALESTATE : LOADING_MESSAGES_DEFAULT} />
                                    </div>
                                ) : generationHistory.length > 0 ? (
                                    <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-5 gap-3 items-start">
                                        {isGenerating && (
                                            <div className="w-full rounded-xl border border-[#c8f135]/25 bg-neutral-900/90 flex flex-col items-center justify-center gap-2 relative overflow-hidden"
                                                style={{
                                                    aspectRatio: workspaceMode === 'ads-studio'
                                                        ? getAspectRatio(adsAspectRatio)
                                                        : ((Object.keys(upscalingItems).length > 0 && generationHistory.find(i => upscalingItems[i.url]))
                                                            ? getAspectRatio(generationHistory.find(i => upscalingItems[i.url]))
                                                            : getAspectRatio(imageSize)),
                                                    maxHeight: 'min(72vh, 520px)'
                                                }}>
                                                <div className="relative size-8">
                                                    <div className="absolute inset-0 rounded-full border-2 border-white/10" />
                                                    <div className="absolute inset-0 rounded-full border-2 border-t-[#c8f135] border-r-transparent border-b-transparent border-l-transparent animate-spin" />
                                                    <Wand2 className="absolute inset-0 m-auto size-3.5 text-[#c8f135]" />
                                                </div>
                                                <span className="text-[11px] text-[#c8f135] font-medium">Generating</span>
                                            </div>
                                        )}
                                        {generationHistory.map((item, idx) => (
                                            <motion.button
                                                type="button"
                                                key={item.ts || idx}
                                                initial={{ opacity: 0, scale: 0.96 }}
                                                animate={{ opacity: 1, scale: 1 }}
                                                transition={{ duration: 0.18, ease: 'easeOut' }}
                                                className="relative rounded-xl overflow-hidden w-full bg-neutral-900 flex items-center justify-center border border-white/[0.08] hover:border-white/25 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
                                                style={{ aspectRatio: getAspectRatio(item), maxHeight: 'min(72vh, 520px)' }}
                                                onClick={() => openZoom(item.url)}
                                                aria-label={`Open generated asset ${idx + 1}`}
                                            >
                                                {item.type === 'video'
                                                    ? <video src={item.url} className="w-full h-full object-cover" autoPlay loop playsInline muted />
                                                    : <img src={item.url} alt={`Generated asset ${idx + 1}`} className="w-full h-full object-cover" />
                                                }
                                            </motion.button>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center gap-3 select-none min-h-[300px] text-center px-4">
                                        <div className="size-12 rounded-2xl bg-neutral-900 border border-white/[0.07] flex items-center justify-center">
                                            <ImageIcon className="size-6 text-neutral-500" />
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-sm font-medium text-neutral-200 text-balance">No Generated Assets Yet</p>
                                            <p className="text-xs text-neutral-400 text-pretty max-w-xs">
                                                {selectedTemplate ? `Selected template: ${selectedTemplate.name}. ` : ''}Choose a campaign format and enter a prompt to generate clean visuals.
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>

                </div>

  );
}
