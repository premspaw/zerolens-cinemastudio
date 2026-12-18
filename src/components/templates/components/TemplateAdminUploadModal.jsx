import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, X, RefreshCw, Film, Image as ImageIcon, Plus, Cpu, Sparkles, Eye, Heart } from 'lucide-react';
import { CATEGORIES, IMAGE_TEMPLATE_MODELS, VIEW_PRESETS, HYBRID_EDIT_PRESETS_CLIENT } from '../templatesConstants';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';

export function TemplateAdminUploadModal({
  showAdminUpload,
  setShowAdminUpload,
  handleAdminUploadSubmit,
  uploadMediaType,
  setUploadMediaType,
  fileInputRef,
  handleFileChange,
  uploadPreview,
  uploadVideoUrl,
  setUploadVideoUrl,
  uploadTitle,
  setUploadTitle,
  uploadCategory,
  setUploadCategory,
  uploadPrompt,
  setUploadPrompt,
  uploadViews,
  setUploadViews,
  uploadLikes,
  setUploadLikes,
  uploadEngineMode,
  setUploadEngineMode,
  uploadR2VSlotLabel,
  setUploadR2VSlotLabel,
  uploadR2VSlotType,
  setUploadR2VSlotType,
  uploadR2VEngine,
  setUploadR2VEngine,
  uploadR2VFaceLock,
  setUploadR2VFaceLock,
  uploadEditPreset,
  setUploadEditPreset,
  uploadAudioUrl,
  setUploadAudioUrl,
  uploadCreditCost,
  setUploadCreditCost,
  uploadDefaultModel,
  setUploadDefaultModel,
  uploadUseTemplateAsRef,
  setUploadUseTemplateAsRef,
  uploadExtraRefs,
  handleAddExtraRefFiles,
  handleRemoveExtraRef,
  isUploading,
  uploadStatus,
  uploadError,
  cancelAdminUpload,
}) {
  const extraRefInputRef = useRef(null);
  const isImageMode = uploadMediaType === 'image';

  const handleClose = () => {
    if (isUploading) cancelAdminUpload?.();
    setShowAdminUpload(false);
  };

  return (
    <AnimatePresence>
      {showAdminUpload && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          className="fixed inset-0 z-[120] flex items-center justify-center p-2.5 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto"
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg bg-[#0C0C0E] border border-[#2A2E3D] rounded-3xl p-4 sm:p-6 shadow-[0_25px_60px_rgba(0,0,0,0.95)] space-y-4 my-auto max-h-[92dvh] overflow-y-auto custom-scrollbar"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#2A2E3D] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#D5FF40]/15 border border-[#D5FF40]/30 flex items-center justify-center text-[#D5FF40]">
                  {isImageMode ? <ImageIcon size={16} /> : <Upload size={16} />}
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black uppercase text-white tracking-tight">
                    {isImageMode ? 'Add Image Template' : 'Upload 9:16 Video Template'}
                  </h3>
                  <p className="text-[10px] text-[#C0C2B8] font-mono">
                    {isImageMode
                      ? 'Add a trending image, prompt & default AI model'
                      : 'Add a new video template to the public viral library'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            {/* Template Type Toggle (Video vs Image) */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/60 border border-[#2A2E3D]">
              <button
                type="button"
                onClick={() => setUploadMediaType('video')}
                className={cn(
                  'py-2 px-3 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                  !isImageMode
                    ? 'bg-[#D5FF40] text-[#0C0C0E] shadow-sm'
                    : 'text-[#C0C2B8] hover:text-white'
                )}
              >
                <Film size={13} />
                <span>Video Template</span>
              </button>
              <button
                type="button"
                onClick={() => setUploadMediaType('image')}
                className={cn(
                  'py-2 px-3 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                  isImageMode
                    ? 'bg-[#D5FF40] text-[#0C0C0E] shadow-sm'
                    : 'text-[#C0C2B8] hover:text-white'
                )}
              >
                <ImageIcon size={13} />
                <span>Image Template</span>
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAdminUploadSubmit} className="space-y-3.5">
              {/* Engine Mode Selector (Instant No-AI vs Hybrid vs AI Remix) */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-wider text-[#C0C2B8] block">
                  Engine Mode (How Followers Recreate It)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-2xl bg-black/60 border border-[#2A2E3D]">
                  {[
                    { id: 'non_ai', label: 'Instant (No AI)' },
                    { id: 'hybrid', label: 'Hybrid (Opt AI)' },
                    { id: 'r2v_variable', label: 'R2V Variable' },
                    { id: 'ai', label: 'Motion Control' },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setUploadEngineMode?.(mode.id)}
                      className={cn(
                        'py-2 px-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition cursor-pointer',
                        (uploadEngineMode || 'ai') === mode.id
                          ? 'bg-[#D5FF40] text-[#0C0C0E]'
                          : 'text-[#C0C2B8] hover:text-white'
                      )}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
                {uploadEngineMode === 'r2v_variable' && (
                  <div className="pt-2 p-3 rounded-2xl bg-[#D5FF40]/5 border border-[#D5FF40]/25 space-y-2.5">
                    <div className="text-[10px] font-bold text-[#D5FF40] leading-relaxed">
                      Preview video is display-only (NOT sent to the video API). Users upload 1 image into the placeholder and generate via R2V (MAYA ≤15s or HappyWan Standard/Prime).
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-mono uppercase tracking-wider text-[#C0C2B8] block mb-1">
                          Placeholder Label
                        </label>
                        <input
                          type="text"
                          value={uploadR2VSlotLabel || ''}
                          onChange={(e) => setUploadR2VSlotLabel?.(e.target.value)}
                          placeholder="Upload Your Face Photo"
                          className="w-full px-3 py-2 rounded-xl bg-black/70 border border-[#2A2E3D] text-xs text-white focus:outline-none focus:border-[#D5FF40]"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-mono uppercase tracking-wider text-[#C0C2B8] block mb-1">
                          Variable Type
                        </label>
                        <select
                          value={uploadR2VSlotType || 'face'}
                          onChange={(e) => setUploadR2VSlotType?.(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-black/70 border border-[#2A2E3D] text-xs text-white focus:outline-none focus:border-[#D5FF40]"
                        >
                          <option value="face">Face / Person ({{face}})</option>
                          <option value="location">Location / Place ({{location}})</option>
                          <option value="object">Object / Product ({{object}})</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                      <div>
                        <label className="text-[10px] font-mono uppercase tracking-wider text-[#C0C2B8] block mb-1">
                          Default R2V Engine (No Omni)
                        </label>
                        <select
                          value={uploadR2VEngine || 'vivix_film'}
                          onChange={(e) => setUploadR2VEngine?.(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-black/70 border border-[#2A2E3D] text-xs text-white focus:outline-none focus:border-[#D5FF40]"
                        >
                          <option value="vivix_film">MAYA (Best & Cheap ≤15s)</option>
                          <option value="happywan_standard">HappyWan Standard (Up to 45s)</option>
                          <option value="happywan_prime">HappyWan Prime (Pro Detail)</option>
                        </select>
                      </div>
                      <label className="flex items-center gap-2 pt-4 text-xs text-white cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={uploadR2VFaceLock !== false}
                          onChange={(e) => setUploadR2VFaceLock?.(e.target.checked)}
                          className="accent-[#D5FF40] w-4 h-4 rounded"
                        />
                        <span className="font-semibold">Strict Face / Identity Lock</span>
                      </label>
                    </div>
                  </div>
                )}
                {(uploadEngineMode === 'non_ai' || uploadEngineMode === 'hybrid') && (
                  <div className="pt-1">
                    <label className="text-[10px] font-mono uppercase tracking-wider text-[#C0C2B8] block mb-1">
                      Editing Template Recipe
                    </label>
                    <select
                      value={uploadEditPreset || 'beat_photo_dump'}
                      onChange={(e) => setUploadEditPreset?.(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-black/70 border border-[#2A2E3D] text-xs text-white focus:outline-none focus:border-[#D5FF40]"
                    >
                      {Object.values(HYBRID_EDIT_PRESETS_CLIENT).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} ({p.media_type === 'image' ? 'Photo' : 'Video'})
                        </option>
                      ))}
                    </select>
                    <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-mono uppercase tracking-wider text-[#C0C2B8] block mb-1">
                          Default Audio URL (Optional MP3)
                        </label>
                        <input
                          type="url"
                          value={uploadAudioUrl || ''}
                          onChange={(e) => setUploadAudioUrl?.(e.target.value)}
                          placeholder="https://cdn.zerolens.in/..."
                          className="w-full px-3 py-2 rounded-xl bg-black/70 border border-[#2A2E3D] text-xs font-mono text-white placeholder-[#C0C2B8]/40 focus:outline-none focus:border-[#D5FF40]"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-mono uppercase tracking-wider text-[#C0C2B8] block mb-1">
                          Price (Shorts — 0 = Free)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={uploadCreditCost ?? 0}
                          onChange={(e) => setUploadCreditCost?.(Math.max(0, Number(e.target.value) || 0))}
                          placeholder="0"
                          className="w-full px-3 py-2 rounded-xl bg-black/70 border border-[#2A2E3D] text-xs font-mono text-white placeholder-[#C0C2B8]/40 focus:outline-none focus:border-[#D5FF40]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Media Picker (File or URL) */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-wider text-[#C0C2B8] block">
                  {isImageMode
                    ? '1. Trending Photo or Image URL (9:16 Recommended)'
                    : '1. Video File or Direct URL (9:16 Vertical)'}
                </label>

                {/* File Upload Box */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-[#2A2E3D] hover:border-[#D5FF40]/50 rounded-2xl p-4 text-center cursor-pointer transition-colors bg-black/40 hover:bg-black/60 relative overflow-hidden"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={
                      isImageMode
                        ? 'image/jpeg,image/png,image/webp,image/*'
                        : 'video/mp4,video/quicktime,video/webm'
                    }
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  {uploadPreview ? (
                    <div className="relative aspect-[9/16] max-h-48 mx-auto rounded-xl overflow-hidden bg-black">
                      {isImageMode ? (
                        <img
                          src={
                            uploadPreview.startsWith('blob:') || uploadPreview.startsWith('data:')
                              ? uploadPreview
                              : resolveUrl(uploadPreview)
                          }
                          alt="Template preview"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <video
                          src={
                            uploadPreview.startsWith('blob:')
                              ? uploadPreview
                              : resolveUrl(uploadPreview)
                          }
                          autoPlay
                          loop
                          muted
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      )}
                      <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 text-[9px] font-mono bg-black/75 px-2 py-0.5 rounded text-[#D5FF40]">
                        Tap to replace
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1.5 py-2">
                      <Upload size={24} className="text-[#D5FF40] mx-auto animate-bounce" />
                      <p className="text-xs font-bold text-white">
                        {isImageMode
                          ? 'Tap to upload trending image from phone / PC'
                          : 'Tap to upload video from phone / PC'}
                      </p>
                      <p className="text-[10px] font-mono text-[#C0C2B8]">
                        {isImageMode
                          ? 'JPG, PNG, WebP (Recommended: 9:16 ratio)'
                          : 'MP4, MOV, WebM (Recommended: 9:16 ratio)'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Or Direct URL Input */}
                <div className="pt-1">
                  <input
                    type="url"
                    value={uploadVideoUrl}
                    onChange={(e) => setUploadVideoUrl(e.target.value)}
                    placeholder={
                      isImageMode
                        ? 'Or paste direct image URL (https://...)'
                        : 'Or paste direct video URL (https://...)'
                    }
                    className="w-full px-3 py-2 rounded-xl bg-black/60 border border-[#2A2E3D] text-xs font-mono text-white placeholder-[#C0C2B8]/40 focus:outline-none focus:border-[#D5FF40]/60 transition-colors"
                  />
                </div>
              </div>

              {/* Image Reference Options (Image Mode Only) */}
              {isImageMode && (
                <div className="rounded-2xl bg-black/40 border border-[#2A2E3D] p-3 space-y-2.5">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-white block">
                        Send template photo as AI reference
                      </span>
                      <span className="text-[10px] text-[#C0C2B8] block">
                        Like ChatGPT, sends this photo along with the prompt &amp; user&apos;s photo
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={uploadUseTemplateAsRef}
                      onChange={(e) => setUploadUseTemplateAsRef(e.target.checked)}
                      className="w-4 h-4 accent-[#D5FF40] rounded cursor-pointer shrink-0"
                    />
                  </label>

                  {/* Optional Extra Reference Images */}
                  <div className="pt-1 border-t border-white/5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#C0C2B8]">
                        Extra Style / Prop Refs (Optional, {uploadExtraRefs.length}/8)
                      </span>
                      {uploadExtraRefs.length < 8 && (
                        <button
                          type="button"
                          onClick={() => extraRefInputRef.current?.click()}
                          className="text-[10px] font-bold text-[#D5FF40] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Plus size={11} /> Add Ref
                        </button>
                      )}
                      <input
                        ref={extraRefInputRef}
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,image/*"
                        onChange={(e) => {
                          if (e.target.files?.length) {
                            handleAddExtraRefFiles(e.target.files);
                            e.target.value = '';
                          }
                        }}
                        className="hidden"
                      />
                    </div>
                    {uploadExtraRefs.length > 0 && (
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        {uploadExtraRefs.map((ref) => (
                          <div
                            key={ref.id}
                            className="relative w-12 h-12 rounded-lg overflow-hidden border border-[#2A2E3D] shrink-0 bg-black"
                          >
                            <img
                              src={ref.preview || resolveUrl(ref.url)}
                              alt="Ref"
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveExtraRef(ref.id)}
                              className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/80 text-white flex items-center justify-center cursor-pointer"
                            >
                              <X size={10} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Template Title */}
              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase tracking-wider text-[#C0C2B8] block">
                  2. Template Title
                </label>
                <input
                  type="text"
                  required
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder={
                    isImageMode
                      ? 'e.g. Old Money Editorial, Neon Cyberpunk Portrait'
                      : 'e.g. Neon Birthday Sparkle, Wedding Sunset Walk'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-[#2A2E3D] text-xs text-white placeholder-[#C0C2B8]/40 focus:outline-none focus:border-[#D5FF40]/60 transition-colors"
                />
              </div>

              {/* Category Radio Chips */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-wider text-[#C0C2B8] block">
                  3. Folder / Category
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {CATEGORIES.filter((c) => c.id !== 'all').map((cat) => {
                    const Icon = cat.icon;
                    const isSelected = uploadCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setUploadCategory(cat.id)}
                        className={cn(
                          'py-2 px-2 rounded-xl border text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                          isSelected
                            ? 'bg-[#D5FF40] text-[#0C0C0E] border-[#D5FF40] font-extrabold shadow-sm'
                            : 'bg-black/40 border-[#2A2E3D] text-[#C0C2B8] hover:text-white'
                        )}
                      >
                        <Icon size={12} className={isSelected ? 'text-[#0C0C0E]' : cat.color} />
                        <span className="truncate">{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Universal Prompt Input (Optional) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-black uppercase tracking-wider text-[#C0C2B8] block">
                    4. Universal {isImageMode ? 'Image' : 'Remix'} Prompt (Optional)
                  </label>
                  <span className="text-[9px] font-mono text-[#D5FF40]">
                    Leave blank to auto-recreate
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={uploadPrompt}
                  onChange={(e) => setUploadPrompt(e.target.value)}
                  placeholder={
                    isImageMode
                      ? "Optional prompt (if blank, Recreate still works automatically with this image style)"
                      : "Optional prompt (if blank, Recreate still works automatically with this video style)"
                  }
                  className="w-full p-2.5 rounded-xl bg-black/60 border border-[#2A2E3D] text-xs text-white placeholder-[#C0C2B8]/40 focus:outline-none focus:border-[#D5FF40]/60 transition-colors resize-none leading-relaxed"
                />
              </div>

              {/* Views (K / Millions) & Likes Options */}
              <div className="rounded-2xl bg-black/40 border border-[#2A2E3D] p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-black uppercase tracking-wider text-[#C0C2B8] flex items-center gap-1.5">
                    <Eye size={12} className="text-[#D5FF40]" />
                    <span>Views &amp; Likes (Public Display)</span>
                  </label>
                  <span className="text-[9px] font-mono text-[#C0C2B8]">
                    Blank = Auto 300K–2M+
                  </span>
                </div>

                {/* Quick Million / K Views Presets */}
                <div className="flex flex-wrap gap-1.5">
                  {VIEW_PRESETS.map((preset) => {
                    const active = String(uploadViews || '').trim().toUpperCase() === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setUploadViews?.(active ? '' : preset)}
                        className={cn(
                          'px-2.5 py-1 rounded-lg border text-[10px] font-mono font-black uppercase transition-all cursor-pointer',
                          active
                            ? 'bg-[#D5FF40] text-[#0C0C0E] border-[#D5FF40]'
                            : 'bg-black/60 border-[#2A2E3D] text-[#C0C2B8] hover:text-white hover:border-[#D5FF40]/50'
                        )}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9.5px] font-mono uppercase text-[#C0C2B8] flex items-center gap-1">
                      <Eye size={10} className="text-[#D5FF40]" />
                      <span>Custom Views</span>
                    </label>
                    <input
                      type="text"
                      value={uploadViews || ''}
                      onChange={(e) => setUploadViews?.(e.target.value)}
                      placeholder="e.g. 577K, 1.5M, 3M"
                      className="w-full px-2.5 py-1.5 rounded-xl bg-black/60 border border-[#2A2E3D] text-xs font-mono text-white placeholder-[#C0C2B8]/40 focus:outline-none focus:border-[#D5FF40]/60"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9.5px] font-mono uppercase text-[#C0C2B8] flex items-center gap-1">
                      <Heart size={10} className="text-rose-400" />
                      <span>Custom Likes</span>
                    </label>
                    <input
                      type="text"
                      value={uploadLikes || ''}
                      onChange={(e) => setUploadLikes?.(e.target.value)}
                      placeholder="Auto (10K+)"
                      className="w-full px-2.5 py-1.5 rounded-xl bg-black/60 border border-[#2A2E3D] text-xs font-mono text-white placeholder-[#C0C2B8]/40 focus:outline-none focus:border-[#D5FF40]/60"
                    />
                  </div>
                </div>
              </div>

              {/* Default Model Selection (Image Mode Only) */}
              {isImageMode && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-black uppercase tracking-wider text-[#C0C2B8] flex items-center gap-1.5">
                      <Cpu size={12} className="text-[#D5FF40]" />
                      <span>5. Default AI Model</span>
                    </label>
                    <span className="text-[9px] font-mono text-[#C0C2B8]">
                      Pre-selected for users
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    {IMAGE_TEMPLATE_MODELS.map((m) => {
                      const active = uploadDefaultModel === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setUploadDefaultModel(m.id)}
                          className={cn(
                            'p-2 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-1.5',
                            active
                              ? 'bg-[#D5FF40]/15 border-[#D5FF40] text-white shadow-[0_0_12px_rgba(213,255,64,0.2)]'
                              : 'bg-black/40 border-[#2A2E3D] text-[#C0C2B8] hover:text-white'
                          )}
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-black truncate flex items-center gap-1">
                              {active && <Sparkles size={10} className="text-[#D5FF40] shrink-0" />}
                              <span className="truncate">{m.label}</span>
                            </div>
                            <div className="text-[9px] font-mono text-[#C0C2B8]/80 truncate">
                              {m.provider} · {m.cost}⚡
                            </div>
                          </div>
                          {m.badge && (
                            <span
                              className={cn(
                                'text-[8px] font-mono font-black uppercase px-1.5 py-0.5 rounded shrink-0',
                                active
                                  ? 'bg-[#D5FF40] text-[#0C0C0E]'
                                  : 'bg-white/10 text-[#C0C2B8]'
                              )}
                            >
                              {m.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Error Banner */}
              {uploadError && (
                <div className="rounded-xl bg-red-500/15 border border-red-500/40 px-3 py-2 text-[11px] text-red-300 font-medium">
                  {uploadError}
                </div>
              )}

              {/* Submit Button */}
              <div className="pt-2 space-y-2">
                <button
                  type="submit"
                  disabled={isUploading}
                  className="w-full py-3 px-4 rounded-xl bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(213,255,64,0.35)] active:scale-95 transition-all cursor-pointer disabled:opacity-60"
                >
                  {isUploading ? (
                    <>
                      <RefreshCw size={15} className="animate-spin text-[#0C0C0E]" />
                      <span>{uploadStatus || 'Uploading to Cloudflare R2...'}</span>
                    </>
                  ) : (
                    <>
                      <Upload size={15} className="text-[#0C0C0E]" />
                      <span>
                        {isImageMode
                          ? 'Publish Image Template (R2)'
                          : 'Publish Video Template (R2)'}
                      </span>
                    </>
                  )}
                </button>
                {isUploading && (
                  <button
                    type="button"
                    onClick={() => cancelAdminUpload?.()}
                    className="w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold uppercase tracking-wider text-[#C0C2B8] hover:text-white transition-colors cursor-pointer"
                  >
                    Cancel Upload
                  </button>
                )}
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

