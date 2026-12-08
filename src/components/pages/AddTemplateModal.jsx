import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Link, Upload, Loader2, HardDrive, Plus, ChevronLeft, ChevronRight, Layers } from 'lucide-react';
import { getApiUrl } from '../../config/apiConfig';

export function AddTemplateModal({
    category,
    categories = [],
    activeCategoryId = '',
    defaultKind = 'image',
    onClose,
    onSave,
    userId,
    userEmail,
}) {
    const [kind, setKind]         = useState(defaultKind === 'carousel' ? 'carousel' : 'image');
    const [selectedCategory, setSelectedCategory] = useState(activeCategoryId || '');
    const [name, setName]         = useState('');
    const [imageUrl, setImageUrl] = useState('');
    const [previewSrc, setPreviewSrc] = useState('');
    const [slides, setSlides]     = useState([]); // [{ id, url, uploading }]
    const [activeSlideIdx, setActiveSlideIdx] = useState(0);
    const [slideUrlInput, setSlideUrlInput] = useState('');
    const [prompt, setPrompt]     = useState('');
    const [aspect, setAspect]     = useState(defaultKind === 'carousel' ? '3/4' : '16/9');
    const [tab, setTab]           = useState('upload'); // 'url' | 'upload'
    const [isUploading, setIsUploading] = useState(false);
    const [uploadedBucket, setUploadedBucket] = useState(null);
    const [uploadError, setUploadError] = useState('');
    const [tags, setTags] = useState([]);
    const [tagInput, setTagInput] = useState('');
    const uploadRef = useRef(null);
    const carouselUploadRef = useRef(null);
    const finalUrlRef = useRef(''); // always holds latest R2/proxy URL

    const addTag = (v) => { 
        const t = v.trim().toLowerCase(); 
        if (t && !tags.includes(t)) setTags(prev => [...prev, t]); 
        setTagInput(''); 
    };
    const removeTag = (i) => setTags(prev => prev.filter((_, idx) => idx !== i));

    const handleFileRead = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadError('');
        const reader = new FileReader();
        reader.onload = async (ev) => {
            const base64 = ev.target.result;
            setPreviewSrc(base64); // show preview immediately
            setImageUrl(base64);   // temp until R2 URL comes back
            setIsUploading(true);
            setUploadedBucket(null);
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(new Error('Upload timed out')), 45000);
            try {
                const resp = await fetch(getApiUrl('/api/marketing/upload-reference'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ image: base64, userId, userEmail, isTemplate: true }),
                    signal: controller.signal,
                });
                const data = await resp.json().catch(() => ({}));
                if (!resp.ok || !data?.url) {
                    throw new Error(data?.error || 'R2 template upload failed.');
                }
                setImageUrl(data.url);
                setPreviewSrc(data.url); // swap base64 preview → proxy URL
                finalUrlRef.current = data.url;
                setUploadedBucket(data.bucket || 'zerolensbucket-cdn');
            } catch (err) {
                console.error('[AddTemplate] R2 upload failed:', err);
                setUploadError(err?.name === 'AbortError' ? 'Upload timed out. Please retry.' : (err?.message || 'R2 upload failed.'));
            } finally {
                clearTimeout(timer);
                setIsUploading(false);
            }
        };
        reader.readAsDataURL(file);
    };

    const uploadTemplateImageToR2 = async (base64) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(new Error('Upload timed out')), 45000);
        try {
            const resp = await fetch(getApiUrl('/api/marketing/upload-reference'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ image: base64, userId, userEmail, isTemplate: true }),
                signal: controller.signal,
            });
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok || !data?.url) {
                throw new Error(data?.error || 'R2 template upload failed.');
            }
            return data;
        } finally {
            clearTimeout(timer);
        }
    };

    const handleCarouselFiles = async (e) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (!files.length) return;
        setUploadError('');
        setIsUploading(true);
        try {
            for (const file of files.slice(0, 10 - slides.length)) {
                const base64 = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = (ev) => resolve(ev.target.result);
                    reader.onerror = () => reject(new Error('Could not read file'));
                    reader.readAsDataURL(file);
                });
                const slideId = `slide_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                setSlides((prev) => [...prev, { id: slideId, url: base64, uploading: true }]);
                try {
                    const data = await uploadTemplateImageToR2(base64);
                    setUploadedBucket(data.bucket || 'zerolensbucket-cdn');
                    setSlides((prev) =>
                        prev.map((s) => (s.id === slideId ? { ...s, url: data.url, uploading: false } : s))
                    );
                } catch (err) {
                    setUploadError(err?.message || 'Slide upload failed.');
                    setSlides((prev) => prev.filter((s) => s.id !== slideId));
                }
            }
        } finally {
            setIsUploading(false);
        }
    };

    const addCarouselSlideUrl = () => {
        const val = slideUrlInput.trim();
        if (!val || slides.length >= 10) return;
        const slideId = `slide_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        setSlides((prev) => [...prev, { id: slideId, url: val, uploading: false }]);
        setSlideUrlInput('');
    };

    const handleUrlChange = (v) => { 
        setImageUrl(v); 
        setPreviewSrc(v); 
        finalUrlRef.current = v; 
        setUploadedBucket(null); 
    };

    const validSlides = slides.map((s) => s.url).filter(Boolean);
    const hasUploadingSlide = slides.some((s) => s.uploading);
    const canSave = kind === 'carousel'
        ? Boolean(name.trim() && validSlides.length > 0 && !isUploading && !hasUploadingSlide)
        : Boolean(name.trim() && imageUrl.trim() && prompt.trim() && !isUploading);

    const save = () => {
        const resolvedUrl = kind === 'carousel' ? validSlides[0] : (finalUrlRef.current || imageUrl);
        const resolvedPrompt = prompt.trim() || (
            kind === 'carousel'
                ? 'Recreate this 3:4 Instagram carousel layout, typography hierarchy, and visual style for the client product.'
                : ''
        );
        onSave({
            id: `custom_${Date.now()}`,
            name: name.trim(),
            imageUrl: resolvedUrl,
            ...(kind === 'carousel' ? { slides: validSlides } : {}),
            kind,
            prompt: resolvedPrompt,
            aspect: kind === 'carousel' ? '3/4' : aspect,
            category: selectedCategory || undefined,
            tags,
            isCustom: true,
        });
        onClose();
    };

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
                onClick={(e) => e.target === e.currentTarget && onClose()}
            >
                <motion.div
                    initial={{ scale: 0.92, y: 30 }}
                    animate={{ scale: 1, y: 0 }}
                    exit={{ scale: 0.92, y: 30 }}
                    className="w-full max-w-lg bg-[#111114] border border-white/10 rounded-2xl shadow-2xl flex flex-col max-h-[90vh]"
                >
                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
                        <div>
                            <h3 className="font-black text-white uppercase tracking-wider text-sm">
                                {kind === 'carousel' ? 'Add 3:4 Carousel Template' : 'Add New Template'}
                            </h3>
                            <p className="text-[10px] text-white/40 uppercase tracking-widest mt-0.5">
                                {categories.find((c) => c.id === selectedCategory)?.label || category} niche
                            </p>
                        </div>
                        <button onClick={onClose} className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer">
                            <X className="w-4 h-4 text-white/60" />
                        </button>
                    </div>

                    <div className="p-6 space-y-5 overflow-y-auto flex-1 custom-scrollbar">
                        {/* Type Toggle: Single Template vs Carousel (3:4) */}
                        <div className="grid grid-cols-2 gap-1.5 bg-black/40 p-1 rounded-xl border border-white/10">
                            <button
                                type="button"
                                onClick={() => setKind('image')}
                                className={`py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                                    kind === 'image' ? 'bg-white/12 text-white' : 'text-white/45 hover:text-white/75'
                                }`}
                            >
                                Single Template
                            </button>
                            <button
                                type="button"
                                onClick={() => { setKind('carousel'); setAspect('3/4'); }}
                                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                                    kind === 'carousel' ? 'bg-[#c8f135] text-black' : 'text-white/45 hover:text-white/75'
                                }`}
                            >
                                <Layers className="w-3.5 h-3.5" />
                                <span>Carousel (3:4)</span>
                            </button>
                        </div>

                        {/* Niche / Category Selector */}
                        {categories.length > 0 && (
                            <div className="space-y-1">
                                <label className="text-[10px] font-black text-white/40 uppercase tracking-widest block">Niche / Category</label>
                                <select
                                    value={selectedCategory}
                                    onChange={(e) => setSelectedCategory(e.target.value)}
                                    className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white/90 focus:border-[#c8f135]/60 outline-none cursor-pointer"
                                >
                                    {categories.map((cat) => (
                                        <option key={cat.id} value={cat.id} className="bg-[#111114] text-white">
                                            {cat.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {/* Name */}
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-white/40 uppercase tracking-widest block">Template Name</label>
                            <input
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder={kind === 'carousel' ? 'e.g. Skincare 5-Slide Routine' : 'e.g. Spicy Ramen Bowl'}
                                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white/90 focus:border-orange-500/50 outline-none"
                            />
                        </div>

                        {/* Aspect */}
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-white/40 uppercase tracking-widest block">Aspect Ratio</label>
                            <div className="flex gap-2">
                                {(kind === 'carousel' ? ['3/4'] : ['3/4', '16/9', '9/16', '1/1']).map(r => (
                                    <button
                                        key={r}
                                        type="button"
                                        onClick={() => setAspect(r)}
                                        className={`flex-1 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                                            aspect === r ? 'bg-orange-500 text-black' : 'bg-white/5 text-white/50 hover:bg-white/10'
                                        }`}
                                    >{r}</button>
                                ))}
                            </div>
                        </div>

                        {/* Image Source Tabs (Multi-slide for Carousel vs Single Image) */}
                        {kind === 'carousel' ? (
                            <div className="space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <label className="text-[10px] font-black text-white/40 uppercase tracking-widest block">
                                        Carousel Slides ({slides.length}/10 · 3:4)
                                    </label>
                                    {slides.length > 0 && (
                                        <span className="text-[10px] font-bold text-[#c8f135]">
                                            Slide {Math.min(activeSlideIdx + 1, slides.length)} of {slides.length}
                                        </span>
                                    )}
                                </div>

                                <input
                                    ref={carouselUploadRef}
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    className="hidden"
                                    onChange={handleCarouselFiles}
                                />

                                <button
                                    type="button"
                                    onClick={() => carouselUploadRef.current?.click()}
                                    className="w-full border-2 border-dashed border-[#c8f135]/40 hover:border-[#c8f135]/80 bg-[#c8f135]/[0.05] rounded-xl py-4 flex items-center justify-center gap-2 text-xs font-bold text-[#e6ff70] transition-all cursor-pointer"
                                >
                                    <Upload className="w-4 h-4" />
                                    <span>Upload 3:4 Carousel Slides (Select Multiple)</span>
                                </button>

                                <div className="flex gap-2">
                                    <input
                                        value={slideUrlInput}
                                        onChange={(e) => setSlideUrlInput(e.target.value)}
                                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCarouselSlideUrl(); } }}
                                        placeholder="Or paste slide image URL..."
                                        className="flex-1 bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white/80 focus:border-[#c8f135]/50 outline-none placeholder:text-white/25"
                                    />
                                    <button
                                        type="button"
                                        onClick={addCarouselSlideUrl}
                                        className="px-3 py-2 bg-[#c8f135]/15 hover:bg-[#c8f135]/25 border border-[#c8f135]/35 rounded-xl text-[#c8f135] text-xs font-bold uppercase cursor-pointer"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                    </button>
                                </div>

                                {slides.length > 0 && (
                                    <div className="space-y-2">
                                        {/* Interactive 3:4 Slide Viewer */}
                                        <div className="relative mx-auto w-44 aspect-[3/4] rounded-xl overflow-hidden border border-white/15 bg-black/60">
                                            <img
                                                src={slides[Math.min(activeSlideIdx, slides.length - 1)]?.url}
                                                alt={`Slide ${activeSlideIdx + 1}`}
                                                className="w-full h-full object-cover"
                                            />
                                            {slides.length > 1 && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => setActiveSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
                                                        className="absolute left-1.5 top-1/2 -translate-y-1/2 size-7 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer hover:bg-[#c8f135] hover:text-black"
                                                    >
                                                        <ChevronLeft className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setActiveSlideIdx((i) => (i + 1) % slides.length)}
                                                        className="absolute right-1.5 top-1/2 -translate-y-1/2 size-7 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer hover:bg-[#c8f135] hover:text-black"
                                                    >
                                                        <ChevronRight className="w-4 h-4" />
                                                    </button>
                                                </>
                                            )}
                                            <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-black/75 text-[10px] font-bold text-[#c8f135] tabular-nums">
                                                {Math.min(activeSlideIdx + 1, slides.length)} / {slides.length}
                                            </span>
                                        </div>

                                        {/* Thumbnail Strip */}
                                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                                            {slides.map((s, idx) => (
                                                <div
                                                    key={s.id}
                                                    onClick={() => setActiveSlideIdx(idx)}
                                                    className={`relative shrink-0 w-12 aspect-[3/4] rounded-lg overflow-hidden border cursor-pointer ${
                                                        idx === Math.min(activeSlideIdx, slides.length - 1)
                                                            ? 'border-[#c8f135] ring-1 ring-[#c8f135]'
                                                            : 'border-white/15 opacity-75 hover:opacity-100'
                                                    }`}
                                                >
                                                    <img src={s.url} alt="" className="w-full h-full object-cover" />
                                                    {s.uploading && (
                                                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                                                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#c8f135]" />
                                                        </div>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setSlides((prev) => prev.filter((item) => item.id !== s.id));
                                                            setActiveSlideIdx((curr) => Math.max(0, curr > idx ? curr - 1 : curr));
                                                        }}
                                                        className="absolute top-0.5 right-0.5 size-4 rounded-full bg-black/80 hover:bg-red-600 text-white flex items-center justify-center cursor-pointer"
                                                    >
                                                        <X className="w-2.5 h-2.5" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {uploadError && (
                                    <p className="text-[11px] text-red-400 font-medium">{uploadError}</p>
                                )}
                            </div>
                        ) : (
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-white/40 uppercase tracking-widest block">Image Source</label>
                            <div className="flex gap-1 bg-black/30 p-1 rounded-xl">
                                <button onClick={() => setTab('url')} className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold uppercase transition-all ${ tab === 'url' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white/60' }`}>
                                    <Link className="w-3 h-3" /> URL
                                </button>
                                <button onClick={() => setTab('upload')} className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold uppercase transition-all ${ tab === 'upload' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white/60' }`}>
                                    <Upload className="w-3 h-3" /> Upload
                                </button>
                            </div>

                            {tab === 'url' ? (
                                <input
                                    value={imageUrl}
                                    onChange={(e) => handleUrlChange(e.target.value)}
                                    placeholder="https://example.com/image.jpg"
                                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white/90 focus:border-orange-500/50 outline-none"
                                />
                            ) : (
                                <button
                                    onClick={() => uploadRef.current?.click()}
                                    className="w-full border-2 border-dashed border-white/20 hover:border-orange-400/50 rounded-xl py-4 flex items-center justify-center gap-2 text-sm text-white/50 hover:text-white/80 transition-all"
                                >
                                    <Upload className="w-4 h-4" />
                                    {previewSrc && tab === 'upload' ? 'Change Image' : 'Click to Upload'}
                                </button>
                            )}
                            <input ref={uploadRef} type="file" accept="image/*" className="hidden" onChange={handleFileRead} />

                            {/* Preview */}
                            {previewSrc && (
                                <div className="relative rounded-xl overflow-hidden bg-black/30 border border-white/10 max-h-40">
                                    <img src={previewSrc} alt="preview" className="w-full h-full object-cover max-h-40" />
                                    <button
                                        onClick={() => { setPreviewSrc(''); setImageUrl(''); setUploadedBucket(null); }}
                                        className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/60 flex items-center justify-center hover:bg-red-500/80 transition-colors"
                                    ><X className="w-3 h-3 text-white" /></button>
                                    {isUploading ? (
                                        <span className="absolute bottom-2 left-2 flex items-center gap-1 text-[9px] text-yellow-300 bg-black/60 px-2 py-0.5 rounded-md font-bold uppercase tracking-widest">
                                            <Loader2 className="w-2.5 h-2.5 animate-spin" /> Uploading to R2…
                                        </span>
                                    ) : uploadedBucket ? (
                                        <span className="absolute bottom-2 left-2 flex items-center gap-1 text-[9px] text-lime-300 bg-black/60 px-2 py-0.5 rounded-md font-bold uppercase tracking-widest">
                                            <HardDrive className="w-2.5 h-2.5" /> R2 · {uploadedBucket}
                                        </span>
                                    ) : (
                                        <span className="absolute bottom-2 left-2 text-[9px] text-white/60 bg-black/50 px-2 py-0.5 rounded-md font-bold uppercase tracking-widest">Preview only</span>
                                    )}
                                </div>
                            )}
                            {uploadError && (
                                <p className="text-[11px] text-red-400 font-medium">{uploadError}</p>
                            )}
                        </div>
                        )}

                        {/* Tags */}
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-white/40 uppercase tracking-widest block">Tags <span className="text-white/20 normal-case font-normal">(for filtering)</span></label>
                            <div className="flex gap-2">
                                <input
                                    value={tagInput}
                                    onChange={(e) => setTagInput(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(tagInput); } }}
                                    placeholder="e.g. promo, sale, festive..."
                                    className="flex-1 bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white/80 focus:border-orange-500/40 outline-none placeholder:text-white/20"
                                />
                                <button onClick={() => addTag(tagInput)} className="px-3 py-2 bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/30 rounded-xl text-orange-400 text-xs font-bold uppercase transition-colors">
                                    <Plus className="w-3.5 h-3.5" />
                                </button>
                            </div>
                            {tags.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                    {tags.map((t, i) => (
                                        <span key={i} onClick={() => removeTag(i)} className="inline-flex items-center gap-1 text-[10px] bg-orange-500/10 border border-orange-500/20 px-2 py-0.5 rounded-full text-orange-300 font-bold cursor-pointer hover:bg-red-500/20 hover:text-red-300 transition-colors">
                                            #{t} <X className="w-2.5 h-2.5" />
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Prompt */}
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-white/40 uppercase tracking-widest block">
                                {kind === 'carousel' ? 'Generation Prompt (Optional — AI scans slides automatically)' : 'Generation Prompt'}
                            </label>
                            <textarea
                                value={prompt}
                                onChange={(e) => setPrompt(e.target.value)}
                                placeholder={kind === 'carousel' ? 'Optional: add extra style or copy rules (leave blank to auto-detect from slides)...' : 'Describe your desired marketing asset in detail...'}
                                rows={kind === 'carousel' ? 3 : 4}
                                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white/90 focus:border-orange-500/50 outline-none resize-none"
                            />
                        </div>
                    </div>

                    {/* Footer - sticky at bottom */}
                    <div className="px-6 pb-6 pt-3 flex gap-3 border-t border-white/10 bg-[#111114] flex-none">
                        <button onClick={onClose} className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 font-bold text-sm uppercase tracking-wider transition-all">Cancel</button>
                        <button
                            onClick={save}
                            disabled={!canSave}
                            className={`flex-1 py-3 rounded-xl font-black text-sm uppercase tracking-wider transition-all ${
                                canSave ? 'bg-gradient-to-r from-orange-500 to-amber-400 text-black hover:scale-[1.02] shadow-lg' : 'bg-white/5 text-white/20 cursor-not-allowed'
                            }`}
                        >
                            Save Template
                        </button>
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
}
