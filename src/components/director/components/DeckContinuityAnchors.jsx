import React from 'react';
import { 
    Sparkles, 
    ShieldCheck, 
    User, 
    Plus, 
    Trash2, 
    Loader2, 
    X, 
    MapPin, 
    Shirt, 
    Package, 
    ImageIcon 
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { VISUAL_STYLES } from '../directorConstants';

export default function DeckContinuityAnchors({
    visualStyle, setVisualStyle,
    syncConceptSheetsFromStory,
    scriptText, dialogueText,
    handleClearAnchors,
    characters, activeCharacterIndex, setActiveCharacterIndex,
    handleAddCharacter, handleRemoveCharacter, handleUpdateCharacter,
    isAnalyzingVision, analyzeAnchorImageWithVision,
    handleImageUpload,
    locationRef, setLocationRef,
    wardrobeRef, setWardrobeRef,
    propRef, setPropRef,
    firstFrameRef, setFirstFrameRef,
}) {
    const activeStyleObj = VISUAL_STYLES.find(s => s.id === visualStyle) || VISUAL_STYLES[0];
    const activeChar = characters[activeCharacterIndex] || characters[0];
    const isCharScanning = isAnalyzingVision?.character;

    return (
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 custom-scrollbar bg-[#0A0B0E] font-['Poppins',sans-serif]">
            {/* 0. Visual Style & Art Direction Card */}
            <div className="p-3.5 rounded-2xl border border-[#2A2E3D] bg-[#14161D] space-y-2.5 shadow-md">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-[#D5FF40]" />
                        <span className="text-[10px] font-bold text-white uppercase tracking-wider font-mono">
                            Visual Art Style
                        </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-[#0C0C0E] border border-[#2A2E3D] text-[#D5FF40] text-[8.5px] font-mono font-bold">
                        {activeStyleObj.badge}
                    </span>
                </div>

                {/* Main Style Dropdown Selector */}
                <div className="relative">
                    <select
                        value={visualStyle}
                        onChange={e => {
                            setVisualStyle(e.target.value);
                            syncConceptSheetsFromStory?.(scriptText, dialogueText);
                        }}
                        className="w-full bg-[#0C0C0E] border border-[#2A2E3D] rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-white outline-none hover:border-[#D5FF40]/60 focus:border-[#D5FF40] transition-colors cursor-pointer"
                    >
                        {VISUAL_STYLES.map(s => (
                            <option key={s.id} value={s.id} className="bg-[#0C0C0E] text-white">
                                {s.icon} {s.name} — {s.badge}
                            </option>
                        ))}
                    </select>
                </div>

                <p className="text-[9px] text-[#C0C2B8] leading-relaxed italic">
                    {activeStyleObj.desc}
                </p>

                {/* Quick Preset Style Chips */}
                <div className="pt-1.5 border-t border-[#2A2E3D]/50 space-y-1">
                    <span className="text-[8px] uppercase font-mono font-bold text-[#C0C2B8] block">
                        Quick Aesthetics:
                    </span>
                    <div className="flex flex-wrap gap-1">
                        {[
                            { id: 'ultra-realistic', label: '📸 Ultra Realistic' },
                            { id: 'photorealistic', label: '🎬 Photoreal' },
                            { id: 'anime-2d', label: '🌸 Anime 2D' },
                            { id: 'anime-3d', label: '⚡ Anime 3D' },
                            { id: 'claymation', label: '🏺 Claymation' },
                            { id: 'cyberpunk', label: '🌆 Cyberpunk' },
                            { id: 'pixar-3d', label: '🧸 Pixar 3D' },
                            { id: 'cinematic-film', label: '🎞️ 35mm Film' }
                        ].map(chip => (
                            <button
                                key={chip.id}
                                type="button"
                                onClick={() => {
                                    setVisualStyle(chip.id);
                                    syncConceptSheetsFromStory?.(scriptText, dialogueText);
                                }}
                                className={cn(
                                    "px-2 py-0.5 rounded-lg text-[8px] font-mono font-semibold transition-all border cursor-pointer",
                                    visualStyle === chip.id
                                        ? "bg-[#D5FF40] border-[#D5FF40] text-[#0A0B0E] font-bold shadow-xs"
                                        : "bg-[#0C0C0E] border-[#2A2E3D] text-[#C0C2B8] hover:text-white hover:border-[#D5FF40]/40"
                                )}
                            >
                                {chip.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Header: Continuity Anchors */}
            <div className="flex items-center justify-between pb-1">
                <div className="flex items-center gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#D5FF40]" />
                    <span className="text-[10.5px] font-black uppercase tracking-wider text-white font-mono">
                        Continuity Anchors
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={handleClearAnchors}
                        className="text-[8.5px] font-mono text-[#C0C2B8] hover:text-[#D5FF40] uppercase underline transition-colors cursor-pointer"
                        title="Clear preset wardrobe and props to run on pure script"
                    >
                        Clear Defaults
                    </button>
                    <span className="text-[8px] font-mono text-[#C0C2B8]/60 uppercase">
                        Locks Faces &amp; World
                    </span>
                </div>
            </div>

            {/* 1. Multiple Characters & Cast Lock Card */}
            <div className="p-3.5 rounded-2xl border border-[#2A2E3D] bg-[#14161D] space-y-2.5">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <User className="w-3.5 h-3.5 text-[#D5FF40]" />
                        <span className="text-[10px] font-bold text-white">Cast &amp; Characters ({characters.length})</span>
                    </div>
                    <button
                        type="button"
                        onClick={handleAddCharacter}
                        className="px-2 py-0.5 rounded-lg bg-[#0C0C0E] hover:bg-[#D5FF40] hover:text-[#0A0B0E] text-[#D5FF40] text-[8.5px] font-mono font-bold flex items-center gap-1 border border-[#2A2E3D] transition-all cursor-pointer"
                        title="Add another actor to the cast"
                    >
                        <Plus className="w-2.5 h-2.5" />
                        <span>Add Actor</span>
                    </button>
                </div>

                {/* Character Selector Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {characters.map((char, cIdx) => (
                        <button
                            key={char.id || cIdx}
                            type="button"
                            onClick={() => setActiveCharacterIndex(cIdx)}
                            className={cn(
                                "px-2.5 py-1 rounded-lg text-[9px] font-bold font-mono transition-all shrink-0 flex items-center gap-1.5 border cursor-pointer",
                                activeCharacterIndex === cIdx
                                    ? "bg-[#D5FF40] border-[#D5FF40] text-[#0A0B0E]"
                                    : "bg-[#0C0C0E] border-[#2A2E3D] text-[#C0C2B8] hover:text-white"
                            )}
                        >
                            <span className={cn("w-1.5 h-1.5 rounded-full", activeCharacterIndex === cIdx ? "bg-[#0A0B0E]" : "bg-[#D5FF40]")}></span>
                            <span className="truncate max-w-[85px]">{char.name || `Actor ${cIdx + 1}`}</span>
                        </button>
                    ))}
                </div>

                {/* Active Character Editor */}
                {activeChar && (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="px-2 py-0.5 rounded-md bg-[#0C0C0E] border border-[#2A2E3D] text-[#D5FF40] text-[8px] font-mono font-bold">
                                {activeChar.tag || `@char_actor_${activeCharacterIndex + 1}`}
                            </span>
                            <div className="flex items-center gap-1.5">
                                {activeChar.image && (
                                    <button
                                        type="button"
                                        onClick={() => analyzeAnchorImageWithVision?.('character', activeChar.image, activeCharacterIndex)}
                                        disabled={isCharScanning}
                                        className="text-[8px] font-mono px-2 py-0.5 rounded-lg bg-[#0C0C0E] hover:bg-[#D5FF40] hover:text-[#0A0B0E] text-[#D5FF40] border border-[#2A2E3D] flex items-center gap-1 transition-all cursor-pointer"
                                        title="Re-analyze actor photo with AI Vision"
                                    >
                                        {isCharScanning ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Sparkles className="w-2.5 h-2.5" />}
                                        <span>{isCharScanning ? 'Scanning...' : 'AI Scan'}</span>
                                    </button>
                                )}
                                {characters.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveCharacter(activeCharacterIndex)}
                                        className="text-red-400 hover:text-red-300 p-0.5 rounded transition-all cursor-pointer"
                                        title="Remove this actor"
                                    >
                                        <Trash2 className="w-2.5 h-2.5" />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            <div className="relative w-14 h-14 rounded-xl border border-dashed border-[#2A2E3D] hover:border-[#D5FF40] bg-[#0C0C0E] flex items-center justify-center cursor-pointer overflow-hidden group shrink-0">
                                {activeChar.image ? (
                                    <>
                                        <img src={activeChar.image} alt={activeChar.name} className="w-full h-full object-cover" />
                                        {isCharScanning && (
                                            <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-0.5 z-10">
                                                <Loader2 className="w-3.5 h-3.5 text-[#D5FF40] animate-spin" />
                                                <span className="text-[6px] font-mono font-bold text-white">Analyzing</span>
                                            </div>
                                        )}
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleUpdateCharacter(activeCharacterIndex, 'image', null);
                                            }}
                                            className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/80 text-white/70 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity z-20"
                                            title="Remove image"
                                        >
                                            <X className="w-2.5 h-2.5" />
                                        </button>
                                    </>
                                ) : (
                                    <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer">
                                        <Plus className="w-4 h-4 mx-auto text-[#C0C2B8] group-hover:text-[#D5FF40]" />
                                        <span className="text-[7px] uppercase font-bold text-[#C0C2B8] block mt-0.5">Photo</span>
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={e => handleImageUpload('character', e.target.files?.[0])}
                                        />
                                    </label>
                                )}
                            </div>

                            <div className="flex-1 min-w-0 space-y-1">
                                <input
                                    type="text"
                                    value={activeChar.name}
                                    onChange={e => handleUpdateCharacter(activeCharacterIndex, 'name', e.target.value)}
                                    placeholder="Character Name (e.g. Maya Lin)"
                                    className="w-full bg-[#0C0C0E] border border-[#2A2E3D] rounded-lg px-2 py-1 text-[10px] font-bold text-white outline-none focus:border-[#D5FF40]"
                                />
                                <input
                                    type="text"
                                    value={activeChar.traits}
                                    onChange={e => handleUpdateCharacter(activeCharacterIndex, 'traits', e.target.value)}
                                    placeholder="Traits (auto-detected from photo or manual)"
                                    className="w-full bg-[#0C0C0E] border border-[#2A2E3D] rounded-lg px-2 py-1 text-[9px] text-[#C0C2B8] outline-none focus:border-[#D5FF40]"
                                />
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* 2. Location Setting Card */}
            <div className="p-3.5 rounded-2xl border border-[#2A2E3D] bg-[#14161D] space-y-2.5">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#D5FF40]" />
                        <span className="text-[10px] font-bold text-white">Location Setting</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-[#0C0C0E] border border-[#2A2E3D] text-[#D5FF40] text-[8px] font-mono font-bold">
                            {locationRef.tag || '@loc_setting'}
                        </span>
                        {locationRef.image && (
                            <button
                                type="button"
                                onClick={() => analyzeAnchorImageWithVision?.('location', locationRef.image)}
                                disabled={isAnalyzingVision?.location}
                                className="text-[8px] font-mono px-2 py-0.5 rounded-lg bg-[#0C0C0E] hover:bg-[#D5FF40] hover:text-[#0A0B0E] text-[#D5FF40] border border-[#2A2E3D] flex items-center gap-1 transition-all cursor-pointer"
                                title="Re-analyze location photo with AI Vision"
                            >
                                {isAnalyzingVision?.location ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Sparkles className="w-2.5 h-2.5" />}
                                <span>{isAnalyzingVision?.location ? 'Scanning...' : 'AI Scan'}</span>
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <div className="relative w-14 h-14 rounded-xl border border-dashed border-[#2A2E3D] hover:border-[#D5FF40] bg-[#0C0C0E] flex items-center justify-center cursor-pointer overflow-hidden group shrink-0">
                        {locationRef.image ? (
                            <>
                                <img src={locationRef.image} alt="Location" className="w-full h-full object-cover" />
                                {isAnalyzingVision?.location && (
                                    <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-0.5 z-10">
                                        <Loader2 className="w-3.5 h-3.5 text-[#D5FF40] animate-spin" />
                                        <span className="text-[6px] font-mono font-bold text-white">Analyzing</span>
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setLocationRef(prev => ({ ...prev, image: null }));
                                    }}
                                    className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/80 text-white/70 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity z-20"
                                    title="Remove image"
                                >
                                    <X className="w-2.5 h-2.5" />
                                </button>
                            </>
                        ) : (
                            <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer">
                                <Plus className="w-4 h-4 mx-auto text-[#C0C2B8] group-hover:text-[#D5FF40]" />
                                <span className="text-[7px] uppercase font-bold text-[#C0C2B8] block mt-0.5">Env</span>
                                <input type="file" accept="image/*" className="hidden" onChange={e => handleImageUpload('location', e.target.files?.[0])} />
                            </label>
                        )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                        <input
                            type="text"
                            value={locationRef.name}
                            onChange={e => {
                                const name = e.target.value;
                                const cleanTag = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
                                setLocationRef(prev => ({
                                    ...prev,
                                    name,
                                    tag: `@loc_${cleanTag || 'setting'}`
                                }));
                            }}
                            placeholder="Location Name (e.g. Glass Greenhouse)"
                            className="w-full bg-[#0C0C0E] border border-[#2A2E3D] rounded-lg px-2 py-1 text-[10px] font-bold text-white outline-none focus:border-[#D5FF40]"
                        />
                        <input
                            type="text"
                            value={locationRef.traits}
                            onChange={e => setLocationRef(prev => ({ ...prev, traits: e.target.value }))}
                            placeholder="Lighting, architecture, time of day, atmosphere"
                            className="w-full bg-[#0C0C0E] border border-[#2A2E3D] rounded-lg px-2 py-1 text-[9px] text-[#C0C2B8] outline-none focus:border-[#D5FF40]"
                        />
                    </div>
                </div>
            </div>

            {/* 3. Wardrobe & Outfit Card */}
            <div className="p-3.5 rounded-2xl border border-[#2A2E3D] bg-[#14161D] space-y-2.5">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Shirt className="w-3.5 h-3.5 text-[#D5FF40]" />
                        <span className="text-[10px] font-bold text-white">Wardrobe / Outfit</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-[#0C0C0E] border border-[#2A2E3D] text-[#D5FF40] text-[8px] font-mono font-bold">
                            {wardrobeRef.tag || '@wardrobe_outfit'}
                        </span>
                        {wardrobeRef.image && (
                            <button
                                type="button"
                                onClick={() => analyzeAnchorImageWithVision?.('wardrobe', wardrobeRef.image)}
                                disabled={isAnalyzingVision?.wardrobe}
                                className="text-[8px] font-mono px-2 py-0.5 rounded-lg bg-[#0C0C0E] hover:bg-[#D5FF40] hover:text-[#0A0B0E] text-[#D5FF40] border border-[#2A2E3D] flex items-center gap-1 transition-all cursor-pointer"
                                title="Re-analyze wardrobe photo with AI Vision"
                            >
                                {isAnalyzingVision?.wardrobe ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Sparkles className="w-2.5 h-2.5" />}
                                <span>{isAnalyzingVision?.wardrobe ? 'Scanning...' : 'AI Scan'}</span>
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <div className="relative w-14 h-14 rounded-xl border border-dashed border-[#2A2E3D] hover:border-[#D5FF40] bg-[#0C0C0E] flex items-center justify-center cursor-pointer overflow-hidden group shrink-0">
                        {wardrobeRef.image ? (
                            <>
                                <img src={wardrobeRef.image} alt="Wardrobe" className="w-full h-full object-cover" />
                                {isAnalyzingVision?.wardrobe && (
                                    <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-0.5 z-10">
                                        <Loader2 className="w-3.5 h-3.5 text-[#D5FF40] animate-spin" />
                                        <span className="text-[6px] font-mono font-bold text-white">Analyzing</span>
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setWardrobeRef(prev => ({ ...prev, image: null }));
                                    }}
                                    className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/80 text-white/70 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity z-20"
                                    title="Remove image"
                                >
                                    <X className="w-2.5 h-2.5" />
                                </button>
                            </>
                        ) : (
                            <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer">
                                <Plus className="w-4 h-4 mx-auto text-[#C0C2B8] group-hover:text-[#D5FF40]" />
                                <span className="text-[7px] uppercase font-bold text-[#C0C2B8] block mt-0.5">Outfit</span>
                                <input type="file" accept="image/*" className="hidden" onChange={e => handleImageUpload('wardrobe', e.target.files?.[0])} />
                            </label>
                        )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                        <input
                            type="text"
                            value={wardrobeRef.name}
                            onChange={e => {
                                const name = e.target.value;
                                const cleanTag = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
                                setWardrobeRef(prev => ({
                                    ...prev,
                                    name,
                                    tag: `@wardrobe_${cleanTag || 'outfit'}`
                                }));
                            }}
                            placeholder="Costume / Outfit Name (e.g. Velvet Blazer)"
                            className="w-full bg-[#0C0C0E] border border-[#2A2E3D] rounded-lg px-2 py-1 text-[10px] font-bold text-white outline-none focus:border-[#D5FF40]"
                        />
                        <input
                            type="text"
                            value={wardrobeRef.traits}
                            onChange={e => setWardrobeRef(prev => ({ ...prev, traits: e.target.value }))}
                            placeholder="Fabrics, colors, silhouette (e.g. navy velvet, gold buttons)"
                            className="w-full bg-[#0C0C0E] border border-[#2A2E3D] rounded-lg px-2 py-1 text-[9px] text-[#C0C2B8] outline-none focus:border-[#D5FF40]"
                        />
                    </div>
                </div>
            </div>

            {/* 4. Hero Prop & Asset Card */}
            <div className="p-3.5 rounded-2xl border border-[#2A2E3D] bg-[#14161D] space-y-2.5">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Package className="w-3.5 h-3.5 text-[#D5FF40]" />
                        <span className="text-[10px] font-bold text-white">Hero Prop / Asset</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-[#0C0C0E] border border-[#2A2E3D] text-[#D5FF40] text-[8px] font-mono font-bold">
                            {propRef.tag || '@prop_item'}
                        </span>
                        {propRef.image && (
                            <button
                                type="button"
                                onClick={() => analyzeAnchorImageWithVision?.('prop', propRef.image)}
                                disabled={isAnalyzingVision?.prop}
                                className="text-[8px] font-mono px-2 py-0.5 rounded-lg bg-[#0C0C0E] hover:bg-[#D5FF40] hover:text-[#0A0B0E] text-[#D5FF40] border border-[#2A2E3D] flex items-center gap-1 transition-all cursor-pointer"
                                title="Re-analyze prop photo with AI Vision"
                            >
                                {isAnalyzingVision?.prop ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Sparkles className="w-2.5 h-2.5" />}
                                <span>{isAnalyzingVision?.prop ? 'Scanning...' : 'AI Scan'}</span>
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <div className="relative w-14 h-14 rounded-xl border border-dashed border-[#2A2E3D] hover:border-[#D5FF40] bg-[#0C0C0E] flex items-center justify-center cursor-pointer overflow-hidden group shrink-0">
                        {propRef.image ? (
                            <>
                                <img src={propRef.image} alt="Prop" className="w-full h-full object-cover" />
                                {isAnalyzingVision?.prop && (
                                    <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-0.5 z-10">
                                        <Loader2 className="w-3.5 h-3.5 text-[#D5FF40] animate-spin" />
                                        <span className="text-[6px] font-mono font-bold text-white">Analyzing</span>
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setPropRef(prev => ({ ...prev, image: null }));
                                    }}
                                    className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/80 text-white/70 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity z-20"
                                    title="Remove image"
                                >
                                    <X className="w-2.5 h-2.5" />
                                </button>
                            </>
                        ) : (
                            <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer">
                                <Plus className="w-4 h-4 mx-auto text-[#C0C2B8] group-hover:text-[#D5FF40]" />
                                <span className="text-[7px] uppercase font-bold text-[#C0C2B8] block mt-0.5">Prop</span>
                                <input type="file" accept="image/*" className="hidden" onChange={e => handleImageUpload('prop', e.target.files?.[0])} />
                            </label>
                        )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                        <input
                            type="text"
                            value={propRef.name}
                            onChange={e => {
                                const name = e.target.value;
                                const cleanTag = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
                                setPropRef(prev => ({
                                    ...prev,
                                    name,
                                    tag: `@prop_${cleanTag || 'item'}`
                                }));
                            }}
                            placeholder="Prop Name (e.g. Ancient Compass)"
                            className="w-full bg-[#0C0C0E] border border-[#2A2E3D] rounded-lg px-2 py-1 text-[10px] font-bold text-white outline-none focus:border-[#D5FF40]"
                        />
                        <input
                            type="text"
                            value={propRef.traits}
                            onChange={e => setPropRef(prev => ({ ...prev, traits: e.target.value }))}
                            placeholder="Materials, textures (e.g. brass, dial)"
                            className="w-full bg-[#0C0C0E] border border-[#2A2E3D] rounded-lg px-2 py-1 text-[9px] text-[#C0C2B8] outline-none focus:border-[#D5FF40]"
                        />
                    </div>
                </div>
            </div>

            {/* 5. First Frame Keyframe (Optional) */}
            <div className="p-3.5 rounded-2xl border border-[#2A2E3D] bg-[#14161D] flex items-center gap-3">
                <div className="relative w-12 h-12 rounded-xl border border-dashed border-[#2A2E3D] hover:border-[#D5FF40] bg-[#0C0C0E] flex items-center justify-center cursor-pointer overflow-hidden group shrink-0">
                    {firstFrameRef.image ? (
                        <>
                            <img src={firstFrameRef.image} alt="First Frame" className="w-full h-full object-cover" />
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setFirstFrameRef(prev => ({ ...prev, image: null }));
                                }}
                                className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/80 text-white/70 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity z-20"
                                title="Remove image"
                            >
                                <X className="w-2.5 h-2.5" />
                            </button>
                        </>
                    ) : (
                        <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer">
                            <ImageIcon className="w-3.5 h-3.5 mx-auto text-[#C0C2B8] group-hover:text-[#D5FF40]" />
                            <span className="text-[6.5px] uppercase font-bold text-[#C0C2B8] block mt-0.5">Start</span>
                            <input type="file" accept="image/*" className="hidden" onChange={e => handleImageUpload('first_frame', e.target.files?.[0])} />
                        </label>
                    )}
                </div>
                <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-bold text-white">First Frame Keyframe</p>
                    <p className="text-[8.5px] text-[#C0C2B8] leading-tight mt-0.5">
                        Visual anchor for Shot #1 start position
                    </p>
                </div>
            </div>
        </div>
    );
}

