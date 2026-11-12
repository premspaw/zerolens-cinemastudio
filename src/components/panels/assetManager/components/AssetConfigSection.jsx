import React from 'react';
import { Database, Upload, Image as ImageIcon, Video, Plus, Trash2, X } from 'lucide-react';

export const AssetConfigSection = ({
    assets,
    handleInputChange,
    handleArrayChange,
    openPicker,
    handleFileUpload,
    handleSectionBulkUpload,
    addUgcAsset,
    removeUgcAsset,
    addProductAsset,
    removeProductAsset,
    addGalleryItem,
    removeGalleryItem,
}) => {
    return (
        <div className="space-y-8 font-['Poppins']">
            {/* Main Hero Assets */}
            <section>
                <h3 className="text-lg font-semibold mb-4 text-[#D5FF40] flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#D5FF40]"></span>
                    Hero & Brand
                </h3>
                <div className="grid gap-6">
                    <div className="space-y-2">
                        <label className="text-sm text-[#C0C2B8] block uppercase tracking-wider text-[10px]">Hero Background Loop (Mobile)</label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={assets.heroBackground || ''}
                                onChange={(e) => handleInputChange('heroBackground', e.target.value)}
                                className="flex-1 bg-black/40 border border-white/10 rounded-lg p-3 text-sm focus:border-[#D5FF40] outline-none transition-colors font-mono"
                                placeholder="https://..."
                            />
                            <div className="flex gap-1">
                                <button
                                    onClick={() => openPicker('heroBackground', 'videos')}
                                    className="px-4 bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 border border-[#D5FF40]/30 rounded-lg text-[#D5FF40] flex items-center gap-2 text-[10px] font-black transition-all"
                                >
                                    <Database size={14} /> PICK
                                </button>
                                <label className="px-4 bg-zinc-800 hover:bg-zinc-700 border border-white/10 rounded-lg text-white flex items-center gap-2 text-[10px] font-black cursor-pointer transition-all">
                                    <Upload size={14} /> UPLOAD
                                    <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'hero', 'heroBackground')} accept="video/*" />
                                </label>
                            </div>
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm text-[#C0C2B8] block uppercase tracking-wider text-[10px]">Hero Background Loop (Desktop)</label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={assets.heroBackgroundDesktop || ''}
                                onChange={(e) => handleInputChange('heroBackgroundDesktop', e.target.value)}
                                className="flex-1 bg-black/40 border border-white/10 rounded-lg p-3 text-sm focus:border-[#D5FF40] outline-none transition-colors font-mono"
                                placeholder="https://..."
                            />
                            <div className="flex gap-1">
                                <button
                                    onClick={() => openPicker('heroBackgroundDesktop', 'videos')}
                                    className="px-4 bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 border border-[#D5FF40]/30 rounded-lg text-[#D5FF40] flex items-center gap-2 text-[10px] font-black transition-all"
                                >
                                    <Database size={14} /> PICK
                                </button>
                                <label className="px-4 bg-zinc-800 hover:bg-zinc-700 border border-white/10 rounded-lg text-white flex items-center gap-2 text-[10px] font-black cursor-pointer transition-all">
                                    <Upload size={14} /> UPLOAD
                                    <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'hero', 'heroBackgroundDesktop')} accept="video/*" />
                                </label>
                            </div>
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm text-[#C0C2B8] block uppercase tracking-wider text-[10px]">Foreground Overlay (Veo/Subject)</label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={assets.foregroundSubject || ''}
                                onChange={(e) => handleInputChange('foregroundSubject', e.target.value)}
                                className="flex-1 bg-black/40 border border-white/10 rounded-lg p-3 text-sm focus:border-[#D5FF40] outline-none transition-colors font-mono"
                                placeholder="null or https://..."
                            />
                            <div className="flex gap-1">
                                <button
                                    onClick={() => openPicker('foregroundSubject', 'video')}
                                    className="px-4 bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 border border-[#D5FF40]/30 rounded-lg text-[#D5FF40] flex items-center gap-2 text-[10px] font-black transition-all"
                                >
                                    <ImageIcon size={14} /> PICK
                                </button>
                                <label className="px-4 bg-zinc-800 hover:bg-zinc-700 border border-white/10 rounded-lg text-white flex items-center gap-2 text-[10px] font-black cursor-pointer transition-all">
                                    <Upload size={14} /> UPLOAD
                                    <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'subject', 'foregroundSubject')} accept="video/*,image/*" />
                                </label>
                            </div>
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm text-[#C0C2B8] block uppercase tracking-wider text-[10px]">Pipeline Flow Video</label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={assets.pipelineDemo || ''}
                                onChange={(e) => handleInputChange('pipelineDemo', e.target.value)}
                                className="flex-1 bg-black/40 border border-white/10 rounded-lg p-3 text-sm focus:border-[#D5FF40] outline-none transition-colors font-mono"
                                placeholder="https://..."
                            />
                            <div className="flex gap-1">
                                <button
                                    onClick={() => openPicker('pipelineDemo', 'videos')}
                                    className="px-4 bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 border border-[#D5FF40]/30 rounded-lg text-[#D5FF40] flex items-center gap-2 text-[10px] font-black transition-all"
                                >
                                    <Video size={14} /> PICK
                                </button>
                                <label className="px-4 bg-zinc-800 hover:bg-zinc-700 border border-white/10 rounded-lg text-white flex items-center gap-2 text-[10px] font-black cursor-pointer transition-all">
                                    <Upload size={14} /> UPLOAD
                                    <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'pipeline', 'pipelineDemo')} accept="video/*" />
                                </label>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* UGC Factory Segment */}
            <section className="border-t border-white/5 pt-8">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-semibold text-emerald-400 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                        UGC Factory ({(assets.ugcAssets || []).length} Slots)
                    </h3>
                    <div className="flex gap-2">
                        <label className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 border border-white/10 rounded-lg text-white text-xs font-black cursor-pointer transition-all flex items-center gap-1.5">
                            <Upload size={12} /> UPLOAD VIDEOS
                            <input 
                                type="file" 
                                className="hidden" 
                                onChange={(e) => handleSectionBulkUpload(e, 'ugcAssets')} 
                                accept="video/*" 
                                multiple 
                            />
                        </label>
                        <button
                            onClick={addUgcAsset}
                            className="px-3 py-1 bg-emerald-600/10 hover:bg-emerald-600/20 border border-emerald-600/30 rounded-lg text-emerald-400 text-xs font-black transition-all flex items-center gap-1.5"
                        >
                            <Plus size={12} /> ADD SLOT
                        </button>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(assets.ugcAssets || []).map((item, index) => (
                        <div key={index} className="p-4 bg-emerald-500/5 rounded-2xl border border-emerald-500/10 space-y-4">
                            <div className="flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-black text-emerald-500/50 uppercase tracking-widest">SLOT #{index + 1}</span>
                                    <button
                                        onClick={() => removeUgcAsset(index)}
                                        className="text-red-400 hover:text-red-500 transition-colors p-1 hover:bg-red-500/10 rounded"
                                        title="Remove Slot"
                                    >
                                        <Trash2 size={12} />
                                    </button>
                                </div>
                                <input
                                    type="text"
                                    value={item.tag}
                                    onChange={(e) => handleArrayChange('ugcAssets', index, 'tag', e.target.value)}
                                    className="bg-transparent border-none text-[10px] text-right font-black text-emerald-400 outline-none w-24 uppercase"
                                    placeholder="TAG"
                                />
                            </div>
                            <div className="space-y-2">
                                <div className="flex gap-2 items-center">
                                    <label className="text-[9px] uppercase tracking-wider text-[#C0C2B8] w-12">Name</label>
                                    <input
                                        type="text"
                                        value={item.name || ''}
                                        onChange={(e) => handleArrayChange('ugcAssets', index, 'name', e.target.value)}
                                        className="flex-1 bg-black/40 border border-white/5 rounded-lg p-2 text-xs outline-none focus:border-emerald-500"
                                        placeholder="Video Title (e.g. Product Drop)"
                                    />
                                </div>
                                <div className="flex gap-2 items-center">
                                    <label className="text-[9px] uppercase tracking-wider text-[#C0C2B8] w-12">URL</label>
                                    <div className="flex-1 flex gap-1">
                                        <input
                                            type="text"
                                            value={item.src}
                                            onChange={(e) => handleArrayChange('ugcAssets', index, 'src', e.target.value)}
                                            className="flex-1 bg-black/40 border border-white/5 rounded-lg p-2 text-xs outline-none focus:border-emerald-500 font-mono"
                                            placeholder="Video URL"
                                        />
                                        <button
                                            onClick={() => openPicker('src', 'videos', index, 'ugcAssets')}
                                            className="p-2 bg-emerald-600/10 hover:bg-emerald-600/20 border border-emerald-600/30 rounded-lg text-emerald-400 transition-all"
                                        >
                                            <Database size={14} />
                                        </button>
                                        <label className="p-2 bg-zinc-800 hover:bg-zinc-700 border border-white/10 rounded-lg text-white cursor-pointer transition-all">
                                            <Upload size={14} />
                                            <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'ugcAssets', 'src', index)} accept="video/*" />
                                        </label>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* Product Studio Segment */}
            <section className="border-t border-white/5 pt-8">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-semibold text-blue-400 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-blue-400"></span>
                        Product Studio ({(assets.productAssets || []).length} Slots)
                    </h3>
                    <div className="flex gap-2">
                        <label className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 border border-white/10 rounded-lg text-white text-xs font-black cursor-pointer transition-all flex items-center gap-1.5">
                            <Upload size={12} /> UPLOAD VIDEOS
                            <input 
                                type="file" 
                                className="hidden" 
                                onChange={(e) => handleSectionBulkUpload(e, 'productAssets')} 
                                accept="video/*" 
                                multiple 
                            />
                        </label>
                        <button
                            onClick={addProductAsset}
                            className="px-3 py-1 bg-blue-600/10 hover:bg-blue-600/20 border border-blue-600/30 rounded-lg text-blue-400 text-xs font-black transition-all flex items-center gap-1.5"
                        >
                            <Plus size={12} /> ADD SLOT
                        </button>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {(assets.productAssets || []).map((item, index) => (
                        <div key={index} className="p-4 bg-blue-500/5 rounded-2xl border border-blue-500/10 space-y-4">
                            <div className="flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-black text-blue-500/50 uppercase tracking-widest">SLOT #{index + 1}</span>
                                    <button
                                        onClick={() => removeProductAsset(index)}
                                        className="text-red-400 hover:text-red-500 transition-colors p-1 hover:bg-red-500/10 rounded"
                                        title="Remove Slot"
                                    >
                                        <Trash2 size={12} />
                                    </button>
                                </div>
                                <input
                                    type="text"
                                    value={item.tag}
                                    onChange={(e) => handleArrayChange('productAssets', index, 'tag', e.target.value)}
                                    className="bg-transparent border-none text-[10px] text-right font-black text-blue-400 outline-none w-20 uppercase"
                                    placeholder="TAG"
                                />
                            </div>
                            <div className="space-y-2">
                                <div className="flex gap-2 items-center">
                                    <label className="text-[9px] uppercase tracking-wider text-[#C0C2B8] w-12">Name</label>
                                    <input
                                        type="text"
                                        value={item.name || ''}
                                        onChange={(e) => handleArrayChange('productAssets', index, 'name', e.target.value)}
                                        className="flex-1 bg-black/40 border border-white/5 rounded-lg p-2 text-xs outline-none focus:border-blue-500"
                                        placeholder="Video Title"
                                    />
                                </div>
                                <div className="flex gap-2 items-center">
                                    <label className="text-[9px] uppercase tracking-wider text-[#C0C2B8] w-12">URL</label>
                                    <div className="flex-1 flex gap-1">
                                        <input
                                            type="text"
                                            value={item.src}
                                            onChange={(e) => handleArrayChange('productAssets', index, 'src', e.target.value)}
                                            className="flex-1 bg-black/40 border border-white/5 rounded-lg p-2 text-xs outline-none focus:border-blue-500 font-mono"
                                            placeholder="URL"
                                        />
                                        <button
                                            onClick={() => openPicker('src', 'videos', index, 'productAssets')}
                                            className="p-1.5 bg-blue-600/10 hover:bg-blue-600/20 border border-blue-600/30 rounded-lg text-blue-400"
                                        >
                                            <Database size={12} />
                                        </button>
                                        <label className="p-1.5 bg-zinc-800 hover:bg-zinc-700 border border-white/10 rounded-lg text-white cursor-pointer transition-all">
                                            <Upload size={12} />
                                            <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'productAssets', 'src', index)} accept="video/*" />
                                        </label>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* Cinema Segment */}
            <section className="border-t border-white/5 pt-8">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-semibold text-rose-400 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-rose-400"></span>
                        Camera Director (Cinema)
                    </h3>
                </div>
                <div className="p-6 bg-rose-500/5 rounded-2xl border border-rose-500/10 space-y-4">
                    <div className="flex gap-4 items-center">
                        <div className="flex-1 space-y-2">
                            <label className="text-[10px] font-black text-rose-500/50 uppercase tracking-widest">Cinematic Highlight Video</label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={assets.cinemaAssets?.[0]?.src || ''}
                                    onChange={(e) => handleArrayChange('cinemaAssets', 0, 'src', e.target.value)}
                                    className="flex-1 bg-black/40 border border-white/10 rounded-lg p-3 text-sm focus:border-rose-500 outline-none transition-colors font-mono"
                                    placeholder="https://..."
                                />
                                <button
                                    onClick={() => openPicker('src', 'videos', 0, 'cinemaAssets')}
                                    className="px-4 bg-rose-600/10 hover:bg-rose-600/20 border border-rose-600/30 rounded-lg text-rose-400 flex items-center gap-2 text-[10px] font-black transition-all"
                                >
                                    <Database size={14} /> PICK
                                </button>
                                <label className="px-4 bg-zinc-800 hover:bg-zinc-700 border border-white/10 rounded-lg text-white flex items-center gap-2 text-[10px] font-black cursor-pointer transition-all">
                                    <Upload size={14} /> UPLOAD
                                    <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'cinemaAssets', 'src', 0)} accept="video/*" />
                                </label>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Gallery Items */}
            <section className="border-t border-white/5 pt-8">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-semibold text-purple-400 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-purple-400"></span>
                        Output Gallery (Multi-Column)
                    </h3>
                    <button
                        onClick={addGalleryItem}
                        className="text-[10px] bg-purple-600/20 hover:bg-purple-600/40 text-purple-400 px-4 py-2 rounded-full border border-purple-600/30 transition-all font-black uppercase"
                    >
                        + ADD TO GALLERY
                    </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {assets.gallery.map((item, index) => (
                        <div key={index} className="p-4 bg-white/5 rounded-2xl border border-white/10 space-y-4 relative group">
                            <button
                                onClick={() => removeGalleryItem(index)}
                                className="absolute top-4 right-4 text-zinc-600 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                                title="Remove Item"
                            >
                                <X size={16} />
                            </button>
                            <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                    <label className="text-[9px] text-[#C0C2B8] uppercase font-black">Tag</label>
                                    <input
                                        type="text"
                                        value={item.tag}
                                        onChange={(e) => handleArrayChange('gallery', index, 'tag', e.target.value)}
                                        className="w-full bg-black/40 border border-white/5 rounded-lg p-2 text-xs outline-none focus:border-purple-500"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] text-[#C0C2B8] uppercase font-black">Title</label>
                                    <input
                                        type="text"
                                        value={item.name}
                                        onChange={(e) => handleArrayChange('gallery', index, 'name', e.target.value)}
                                        className="w-full bg-black/40 border border-white/5 rounded-lg p-2 text-xs outline-none focus:border-purple-500"
                                    />
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] text-[#C0C2B8] uppercase font-black">Source URL</label>
                                <div className="flex gap-1">
                                    <input
                                        type="text"
                                        value={item.src}
                                        onChange={(e) => handleArrayChange('gallery', index, 'src', e.target.value)}
                                        className="flex-1 bg-black/40 border border-white/5 rounded-lg p-2 text-xs outline-none focus:border-purple-500 font-mono"
                                    />
                                    <button
                                        onClick={() => openPicker('src', 'videos', index, 'gallery')}
                                        className="p-2 bg-purple-600/10 hover:bg-purple-600/20 border border-purple-600/30 rounded-lg text-purple-400 transition-all"
                                    >
                                        <Database size={14} />
                                    </button>
                                    <label className="p-2 bg-zinc-800 hover:bg-zinc-700 border border-white/10 rounded-lg text-white cursor-pointer transition-all">
                                        <Upload size={14} />
                                        <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'gallery', 'src', index)} accept="video/*" />
                                    </label>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        </div>
    );
};

