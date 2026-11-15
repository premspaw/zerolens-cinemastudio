import React from 'react';
import {
    Image as ImageIcon, Sparkles, Plus, Loader2, LayoutGrid, User, MapPin, Box, Layers,
    Maximize2, RefreshCw, Trash2, Check, Video, Clapperboard, ChevronDown
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { resolveUrl } from '../../config/apiConfig';
import { VISUAL_STYLES } from './directorConstants';

export function ConceptSheetsStudio({ studio }) {
    const {
        conceptSheets,
        conceptCategoryFilter, setConceptCategoryFilter,
        visualStyle, setVisualStyle,
        scriptText, dialogueText,
        syncConceptSheetsFromStory,
        selectedImageEngine, setSelectedImageEngine,
        isBatchGeneratingSheets,
        handleBatchGenerateSheets,
        handleAddCustomSheet,
        handleRemoveSheet,
        handleUpdateSheet,
        handleGenerateConceptSheet,
        handleSheetImageUpload,
        handleApplySheetAsAnchor,
        setActiveLightboxImage
    } = studio;

    return (
                        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                            {/* Concept Sheets Studio Header Toolbar */}
                            <div className="px-6 py-4 border-b border-white/[0.08] bg-[#0c0c18]/90 backdrop-blur-xl flex flex-wrap items-center justify-between gap-4 z-10">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-pink-500 via-purple-600 to-cyan-400 flex items-center justify-center shadow-lg shadow-purple-950/50">
                                            <ImageIcon className="w-4 h-4 text-white" />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h2 className="text-sm font-black uppercase tracking-wider bg-gradient-to-r from-pink-300 via-purple-200 to-cyan-300 bg-clip-text text-transparent">
                                                    Visual Concept Art & Asset Sheets
                                                </h2>
                                                <span className="px-2 py-0.5 rounded-full bg-violet-600/20 border border-violet-500/30 text-violet-300 text-[9px] font-mono font-bold">
                                                    {conceptSheets.length} Sheets
                                                </span>
                                            </div>
                                            <p className="text-[10px] text-white/40 font-mono">
                                                Character Turnarounds • Location Sets • Hero Props • Lighting Moodboards
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Controls: Style Selector + Engine Selector + Add Sheet + Batch Generate */}
                                <div className="flex flex-wrap items-center gap-2.5">
                                    {/* Visual Style Selector */}
                                    <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-black/50 border border-pink-500/20 hover:border-pink-500/40 transition-colors">
                                        <span className="text-[9px] font-mono uppercase text-pink-400 font-bold">Style:</span>
                                        <select
                                            value={visualStyle}
                                            onChange={(e) => {
                                                setVisualStyle(e.target.value);
                                                syncConceptSheetsFromStory(scriptText, dialogueText);
                                            }}
                                            className="bg-transparent text-pink-300 text-[10px] font-bold outline-none cursor-pointer"
                                            title="Visual Art Style & Aesthetic"
                                        >
                                            {VISUAL_STYLES.map(s => (
                                                <option key={s.id} value={s.id} className="bg-[#0e0e1a] text-white">
                                                    {s.icon} {s.name} ({s.badge})
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Image Generation Engine Selector */}
                                    <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-black/50 border border-white/10">
                                        <span className="text-[9px] font-mono uppercase text-white/40 font-bold">Engine:</span>
                                        <select
                                            value={selectedImageEngine}
                                            onChange={(e) => setSelectedImageEngine(e.target.value)}
                                            className="bg-transparent text-cyan-300 text-[10px] font-bold outline-none cursor-pointer font-mono"
                                        >
                                            <option value="nano-banana-2-open" className="bg-[#0e0e1a] text-white">Nano Banana 2 (Gemini / Imagen 3)</option>
                                            <option value="gpt-image-2" className="bg-[#0e0e1a] text-white">ChatGPT Image 2 (DALL-E 3)</option>
                                            <option value="imagen-3.0-generate-002" className="bg-[#0e0e1a] text-white">Google Imagen 3.0 Ultra</option>
                                        </select>
                                    </div>

                                    {/* Auto-Extract / Re-Sync from Script */}
                                    <button
                                        onClick={() => syncConceptSheetsFromStory(scriptText, dialogueText)}
                                        className="px-3 py-1.5 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-[10px] font-bold text-white/70 hover:text-white transition-all flex items-center gap-1.5"
                                        title="Auto-analyze screenplay and update prompt sheets"
                                    >
                                        <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
                                        <span>Re-Sync from Script</span>
                                    </button>

                                    {/* Add Custom Sheet Menu */}
                                    <div className="relative group">
                                        <button className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[10px] font-bold text-white transition-all flex items-center gap-1.5">
                                            <Plus className="w-3.5 h-3.5 text-pink-400" />
                                            <span>Add Sheet</span>
                                            <ChevronDown className="w-3 h-3 opacity-60" />
                                        </button>
                                        <div className="absolute right-0 mt-1 w-48 py-1.5 bg-[#0e0e1c] border border-white/10 rounded-2xl shadow-2xl opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-all z-50">
                                            <button onClick={() => handleAddCustomSheet('character')} className="w-full px-3 py-1.5 text-left text-[10px] font-bold text-white/80 hover:text-white hover:bg-white/5 flex items-center gap-2">
                                                <User className="w-3.5 h-3.5 text-violet-400" /> + Character Turnaround
                                            </button>
                                            <button onClick={() => handleAddCustomSheet('location')} className="w-full px-3 py-1.5 text-left text-[10px] font-bold text-white/80 hover:text-white hover:bg-white/5 flex items-center gap-2">
                                                <MapPin className="w-3.5 h-3.5 text-cyan-400" /> + Location Setting
                                            </button>
                                            <button onClick={() => handleAddCustomSheet('prop')} className="w-full px-3 py-1.5 text-left text-[10px] font-bold text-white/80 hover:text-white hover:bg-white/5 flex items-center gap-2">
                                                <Box className="w-3.5 h-3.5 text-amber-400" /> + Hero Prop Sheet
                                            </button>
                                            <button onClick={() => handleAddCustomSheet('moodboard')} className="w-full px-3 py-1.5 text-left text-[10px] font-bold text-white/80 hover:text-white hover:bg-white/5 flex items-center gap-2">
                                                <Layers className="w-3.5 h-3.5 text-pink-400" /> + Director Moodboard
                                            </button>
                                        </div>
                                    </div>

                                    {/* Batch Generate Visible Sheets */}
                                    <button
                                        onClick={handleBatchGenerateSheets}
                                        disabled={isBatchGeneratingSheets || conceptSheets.length === 0}
                                        className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-pink-600 via-purple-600 to-cyan-500 hover:from-pink-500 hover:to-cyan-400 text-white font-black text-[10px] uppercase tracking-wider shadow-lg shadow-purple-950/40 disabled:opacity-40 transition-all flex items-center gap-1.5 cursor-pointer"
                                    >
                                        {isBatchGeneratingSheets ? (
                                            <>
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                <span>Rendering Batch...</span>
                                            </>
                                        ) : (
                                            <>
                                                <Sparkles className="w-3.5 h-3.5 text-cyan-200" />
                                                <span>Generate Visible Sheets</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>

                            {/* Category Filter Tabs Bar */}
                            <div className="px-6 py-2.5 border-b border-white/[0.04] bg-black/40 flex items-center gap-2 overflow-x-auto custom-scrollbar">
                                {[
                                    { id: 'all', label: 'All Visual Assets', icon: LayoutGrid, count: conceptSheets.length },
                                    { id: 'character', label: 'Characters', icon: User, count: conceptSheets.filter(s => s.type === 'character').length },
                                    { id: 'location', label: 'Locations', icon: MapPin, count: conceptSheets.filter(s => s.type === 'location').length },
                                    { id: 'prop', label: 'Hero Props', icon: Box, count: conceptSheets.filter(s => s.type === 'prop').length },
                                    { id: 'moodboard', label: 'Moodboards', icon: Layers, count: conceptSheets.filter(s => s.type === 'moodboard').length },
                                ].map((cat) => {
                                    const Icon = cat.icon;
                                    const isActive = conceptCategoryFilter === cat.id;
                                    return (
                                        <button
                                            key={cat.id}
                                            onClick={() => setConceptCategoryFilter(cat.id)}
                                            className={cn(
                                                "px-3 py-1 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 whitespace-nowrap",
                                                isActive
                                                    ? "bg-gradient-to-r from-pink-600/30 to-purple-600/30 text-white border border-pink-500/40 shadow-sm"
                                                    : "bg-white/[0.02] hover:bg-white/[0.06] text-white/50 hover:text-white border border-transparent"
                                            )}
                                        >
                                            <Icon className={cn("w-3 h-3", isActive ? "text-pink-300" : "text-white/40")} />
                                            <span>{cat.label}</span>
                                            <span className={cn(
                                                "px-1.5 py-0.2 rounded-full text-[8.5px] font-mono",
                                                isActive ? "bg-pink-500/40 text-pink-200" : "bg-white/10 text-white/40"
                                            )}>
                                                {cat.count}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Concept Sheets Cards Grid */}
                            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                                {conceptSheets.filter(s => conceptCategoryFilter === 'all' || s.type === conceptCategoryFilter).length === 0 ? (
                                    /* Empty State */
                                    <div className="h-full flex flex-col items-center justify-center text-center p-8 max-w-md mx-auto space-y-4">
                                        <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-pink-600/20 to-cyan-600/20 border border-white/10 flex items-center justify-center">
                                            <ImageIcon className="w-8 h-8 text-pink-400/80 animate-pulse" />
                                        </div>
                                        <div className="space-y-1">
                                            <h3 className="text-base font-black uppercase text-white">No {conceptCategoryFilter === 'all' ? 'Concept' : conceptCategoryFilter} Sheets Found</h3>
                                            <p className="text-xs text-white/40 leading-relaxed">
                                                Write your screenplay or click the button below to auto-generate character turnaround sheets, location views, and hero props.
                                            </p>
                                        </div>
                                        <button
                                            onClick={() => syncConceptSheetsFromStory(scriptText, dialogueText)}
                                            className="px-4 py-2 rounded-2xl bg-gradient-to-r from-pink-600 to-purple-600 text-white font-bold text-xs shadow-lg shadow-purple-900/40 hover:from-pink-500 hover:to-purple-500 transition-all"
                                        >
                                            Auto-Extract Visual Sheets from Script
                                        </button>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 max-w-7xl mx-auto">
                                        {conceptSheets
                                            .filter(s => conceptCategoryFilter === 'all' || s.type === conceptCategoryFilter)
                                            .map((sheet) => {
                                                const isChar = sheet.type === 'character';
                                                const isLoc = sheet.type === 'location';
                                                const isProp = sheet.type === 'prop';
                                                const isMood = sheet.type === 'moodboard';

                                                const badgeColor = isChar 
                                                    ? 'bg-violet-500/20 text-violet-300 border-violet-500/30'
                                                    : isLoc
                                                    ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                                                    : isProp
                                                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                                    : 'bg-pink-500/20 text-pink-300 border-pink-500/30';

                                                const IconComponent = isChar ? User : isLoc ? MapPin : isProp ? Box : Layers;

                                                return (
                                                    <div 
                                                        key={sheet.id}
                                                        className="group rounded-3xl border border-white/[0.08] hover:border-white/20 bg-gradient-to-b from-[#101020]/90 to-[#090914]/90 backdrop-blur-xl p-5 shadow-2xl transition-all space-y-4"
                                                    >
                                                        {/* Sheet Header: Type Badge + Title + Tag + Aspect Ratio + Delete */}
                                                        <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
                                                            <div className="flex items-center gap-2.5 min-w-0">
                                                                <span className={cn("px-2.5 py-1 rounded-xl text-[9px] font-mono font-black uppercase tracking-wider border flex items-center gap-1.5 shrink-0", badgeColor)}>
                                                                    <IconComponent className="w-3 h-3" />
                                                                    <span>{sheet.type}</span>
                                                                </span>
                                                                <input
                                                                    type="text"
                                                                    value={sheet.title}
                                                                    onChange={(e) => handleUpdateSheet(sheet.id, 'title', e.target.value)}
                                                                    className="bg-transparent font-bold text-xs text-white outline-none focus:border-b focus:border-pink-400 truncate flex-1"
                                                                    placeholder="Sheet title..."
                                                                />
                                                            </div>
                                                            <div className="flex items-center gap-2 shrink-0">
                                                                <select
                                                                    value={sheet.aspectRatio || '16:9'}
                                                                    onChange={(e) => handleUpdateSheet(sheet.id, 'aspectRatio', e.target.value)}
                                                                    className="bg-black/50 border border-white/10 rounded-lg px-2 py-0.5 text-[9px] font-mono text-white/70 outline-none cursor-pointer"
                                                                >
                                                                    <option value="16:9">16:9 Landscape</option>
                                                                    <option value="1:1">1:1 Square</option>
                                                                    <option value="9:16">9:16 Portrait</option>
                                                                    <option value="3:2">3:2 Cinematic</option>
                                                                </select>
                                                                <button
                                                                    onClick={() => handleRemoveSheet(sheet.id)}
                                                                    className="p-1 rounded-lg text-white/30 hover:text-red-400 hover:bg-white/5 transition-all"
                                                                    title="Remove Sheet"
                                                                >
                                                                    <Trash2 className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>
                                                        </div>

                                                        {/* Main Card Content: Left Image Box & Right Prompt / Reference Info */}
                                                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                                                            {/* Image Preview Box (5 cols) */}
                                                            <div className="md:col-span-5 space-y-2">
                                                                <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-black/80 aspect-video flex items-center justify-center group/img shadow-inner">
                                                                    {sheet.imageUrl ? (
                                                                        <>
                                                                            <img
                                                                                src={resolveUrl(sheet.imageUrl)}
                                                                                alt={sheet.title}
                                                                                className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform duration-300"
                                                                                onClick={() => setActiveLightboxImage(sheet.imageUrl)}
                                                                            />
                                                                            {/* Hover overlay controls */}
                                                                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover/img:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 p-2 pointer-events-none group-hover/img:pointer-events-auto backdrop-blur-xs">
                                                                                <button
                                                                                    onClick={() => setActiveLightboxImage(sheet.imageUrl)}
                                                                                    className="px-3 py-1 rounded-xl bg-white/20 hover:bg-white/30 text-white text-[9.5px] font-bold flex items-center gap-1.5 backdrop-blur-md transition-all"
                                                                                >
                                                                                    <Maximize2 className="w-3 h-3" />
                                                                                    <span>Zoom Lightbox</span>
                                                                                </button>
                                                                                <a
                                                                                    href={resolveUrl(sheet.imageUrl)}
                                                                                    download={`${sheet.title.replace(/\s+/g, '_')}.png`}
                                                                                    className="px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[9.5px] font-bold flex items-center gap-1.5 transition-all"
                                                                                >
                                                                                    <Download className="w-3 h-3" />
                                                                                    <span>Download</span>
                                                                                </a>
                                                                            </div>
                                                                        </>
                                                                    ) : sheet.status === 'generating' ? (
                                                                        <div className="p-4 text-center space-y-2">
                                                                            <Loader2 className="w-7 h-7 text-pink-400 animate-spin mx-auto" />
                                                                            <span className="text-[10px] font-bold text-white block">
                                                                                {sheet.progressMsg || 'Rendering Multi-Angle Sheet...'}
                                                                            </span>
                                                                            <span className="text-[8px] font-mono text-cyan-300 block">
                                                                                Engine: {selectedImageEngine}
                                                                            </span>
                                                                        </div>
                                                                    ) : (
                                                                        <div className="p-4 text-center space-y-1.5">
                                                                            <ImageIcon className="w-8 h-8 text-white/20 mx-auto" />
                                                                            <span className="text-[10px] font-bold text-white/40 block">Ready to Generate</span>
                                                                            <span className="text-[8px] font-mono text-white/25 block">Click 'Generate Sheet' below</span>
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                {/* Quick Continuity Hook Actions if Image exists */}
                                                                {sheet.imageUrl && (
                                                                    <div className="space-y-1 pt-1">
                                                                        <span className="text-[8px] font-mono uppercase text-white/40 font-bold block">Apply to Video Studio:</span>
                                                                        <div className="flex flex-wrap gap-1.5">
                                                                            {isChar && (
                                                                                <button
                                                                                    onClick={() => handleApplySheetAsAnchor(sheet, 'character')}
                                                                                    className="px-2 py-1 rounded-lg bg-violet-600/20 hover:bg-violet-600/40 border border-violet-500/30 text-[8.5px] font-bold text-violet-300 transition-all flex items-center gap-1"
                                                                                    title="Set this sheet as Lead Actor reference for video generation"
                                                                                >
                                                                                    <User className="w-2.5 h-2.5" />
                                                                                    <span>Set as Actor Anchor</span>
                                                                                </button>
                                                                            )}
                                                                            {isLoc && (
                                                                                <button
                                                                                    onClick={() => handleApplySheetAsAnchor(sheet, 'location')}
                                                                                    className="px-2 py-1 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/40 border border-cyan-500/30 text-[8.5px] font-bold text-cyan-300 transition-all flex items-center gap-1"
                                                                                    title="Set this sheet as Location reference for video generation"
                                                                                >
                                                                                    <MapPin className="w-2.5 h-2.5" />
                                                                                    <span>Set as Location Anchor</span>
                                                                                </button>
                                                                            )}
                                                                            {isProp && (
                                                                                <button
                                                                                    onClick={() => handleApplySheetAsAnchor(sheet, 'prop')}
                                                                                    className="px-2 py-1 rounded-lg bg-amber-600/20 hover:bg-amber-600/40 border border-amber-500/30 text-[8.5px] font-bold text-amber-300 transition-all flex items-center gap-1"
                                                                                    title="Set this sheet as Hero Prop reference"
                                                                                >
                                                                                    <Box className="w-2.5 h-2.5" />
                                                                                    <span>Set as Prop Anchor</span>
                                                                                </button>
                                                                            )}
                                                                            <button
                                                                                onClick={() => handleApplySheetAsAnchor(sheet, 'start_frame')}
                                                                                className="px-2 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/40 border border-emerald-500/30 text-[8.5px] font-bold text-emerald-300 transition-all flex items-center gap-1"
                                                                                title="Set as First Frame anchor for Shot 1 video generation"
                                                                            >
                                                                                <Clapperboard className="w-2.5 h-2.5" />
                                                                                <span>Set as Shot 1 Start Frame</span>
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>

                                                            {/* Prompt & External Reference Settings (7 cols) */}
                                                            <div className="md:col-span-7 space-y-3">
                                                                {/* Reference Image Attachment Row */}
                                                                <div className="p-2.5 rounded-2xl bg-black/40 border border-white/5 space-y-1.5">
                                                                    <div className="flex items-center justify-between">
                                                                        <span className="text-[8.5px] font-mono uppercase text-white/50 font-bold flex items-center gap-1">
                                                                            <UploadCloud className="w-3 h-3 text-pink-400" />
                                                                            <span>External Face / Style Reference:</span>
                                                                        </span>
                                                                        {sheet.referenceImage && (
                                                                            <button
                                                                                onClick={() => handleUpdateSheet(sheet.id, 'referenceImage', null)}
                                                                                className="text-[8px] font-mono text-red-400 hover:text-red-300"
                                                                            >
                                                                                Clear Ref
                                                                            </button>
                                                                        )}
                                                                    </div>

                                                                    <div className="flex items-center gap-2">
                                                                        {sheet.referenceImage ? (
                                                                            <div className="flex items-center gap-2 flex-1 min-w-0 bg-white/[0.02] p-1 rounded-xl border border-white/10">
                                                                                <img 
                                                                                    src={resolveUrl(sheet.referenceImage)} 
                                                                                    alt="Ref" 
                                                                                    className="w-8 h-8 rounded-lg object-cover border border-white/20"
                                                                                />
                                                                                <span className="text-[9px] text-emerald-300 font-mono font-bold truncate">
                                                                                    Reference Attached
                                                                                </span>
                                                                            </div>
                                                                        ) : (
                                                                            <span className="text-[9px] text-white/30 font-sans italic flex-1">
                                                                                Optional: Attach real face photo, actor model, or location photo
                                                                            </span>
                                                                        )}

                                                                        <label className="px-2.5 py-1 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-[9px] font-bold text-white/70 hover:text-white cursor-pointer transition-all shrink-0">
                                                                            <span>Upload Photo</span>
                                                                            <input 
                                                                                type="file" 
                                                                                accept="image/*" 
                                                                                className="hidden" 
                                                                                onChange={(e) => {
                                                                                    const file = e.target.files?.[0];
                                                                                    if (file) handleSheetImageUpload(sheet.id, file);
                                                                                }}
                                                                            />
                                                                        </label>
                                                                    </div>
                                                                </div>

                                                                {/* Multi-Angle Sheet Prompt Textarea */}
                                                                <div className="space-y-1">
                                                                    <div className="flex items-center justify-between">
                                                                        <span className="text-[8.5px] font-mono uppercase text-white/40 font-bold">
                                                                            Concept Art & Multi-Angle Sheet Prompt:
                                                                        </span>
                                                                        <span className="text-[8px] font-mono text-cyan-300 font-bold">
                                                                            {sheet.tag || ''}
                                                                        </span>
                                                                    </div>
                                                                    <textarea
                                                                        value={sheet.prompt}
                                                                        onChange={(e) => handleUpdateSheet(sheet.id, 'prompt', e.target.value)}
                                                                        rows={3}
                                                                        className="w-full bg-black/60 border border-white/10 rounded-2xl p-2.5 text-[10px] text-white/90 placeholder-white/25 outline-none focus:border-pink-500/40 resize-none font-sans leading-relaxed"
                                                                        placeholder="Multi-angle prompt description..."
                                                                    />
                                                                </div>

                                                                {/* Card Actions Footer: Error message + Generate Button */}
                                                                <div className="flex items-center justify-between pt-1 gap-2">
                                                                    {sheet.errorMsg ? (
                                                                        <span className="text-[8.5px] text-red-400 font-mono truncate max-w-[200px]">
                                                                            {sheet.errorMsg}
                                                                        </span>
                                                                    ) : (
                                                                        <span className="text-[8.5px] text-white/30 font-mono">
                                                                            1 Credit • {selectedImageEngine === 'nano-banana-2-open' ? 'Nano Banana 2' : selectedImageEngine === 'gpt-image-2' ? 'ChatGPT Image 2' : 'Imagen 3'}
                                                                        </span>
                                                                    )}

                                                                    <button
                                                                        onClick={() => handleGenerateConceptSheet(sheet.id)}
                                                                        disabled={sheet.status === 'generating'}
                                                                        className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-pink-600 via-purple-600 to-cyan-500 hover:from-pink-500 hover:to-cyan-400 text-white font-black text-[9.5px] uppercase tracking-wider shadow-lg shadow-purple-950/40 disabled:opacity-40 transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
                                                                    >
                                                                        {sheet.status === 'generating' ? (
                                                                            <>
                                                                                <Loader2 className="w-3 h-3 animate-spin" />
                                                                                <span>Generating...</span>
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                <Sparkles className="w-3 h-3 text-cyan-200" />
                                                                                <span>{sheet.imageUrl ? 'Re-Generate Sheet' : 'Generate Sheet'}</span>
                                                                            </>
                                                                        )}
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                    </div>
                                )}
                            </div>
                        </div>
    );
}
