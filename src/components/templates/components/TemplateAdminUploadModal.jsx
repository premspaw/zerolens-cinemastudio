import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, X, RefreshCw } from 'lucide-react';
import { CATEGORIES } from '../templatesConstants';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';

export function TemplateAdminUploadModal({
  showAdminUpload,
  setShowAdminUpload,
  handleAdminUploadSubmit,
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
  isUploading,
}) {
  return (
    <AnimatePresence>
      {showAdminUpload && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setShowAdminUpload(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto"
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg bg-[#0C0C0E] border border-[#2A2E3D] rounded-3xl p-4 sm:p-6 shadow-[0_25px_60px_rgba(0,0,0,0.95)] space-y-4 my-auto"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#2A2E3D] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#D5FF40]/15 border border-[#D5FF40]/30 flex items-center justify-center text-[#D5FF40]">
                  <Upload size={16} />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black uppercase text-white tracking-tight">
                    Upload 9:16 Video Template
                  </h3>
                  <p className="text-[10px] text-[#C0C2B8] font-mono">
                    Add a new template to the public viral library
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminUpload(false)}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAdminUploadSubmit} className="space-y-3.5">
              {/* Video Picker (File or URL) */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-wider text-[#C0C2B8] block">
                  1. Video File or Direct URL (9:16 Vertical)
                </label>

                {/* File Upload Box */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-[#2A2E3D] hover:border-[#D5FF40]/50 rounded-2xl p-4 text-center cursor-pointer transition-colors bg-black/40 hover:bg-black/60 relative overflow-hidden"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/mp4,video/quicktime,video/webm"
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  {uploadPreview ? (
                    <div className="relative aspect-[9/16] max-h-48 mx-auto rounded-xl overflow-hidden bg-black">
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
                      <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 text-[9px] font-mono bg-black/70 px-2 py-0.5 rounded text-[#D5FF40]">
                        Tap to replace
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1.5 py-2">
                      <Upload size={24} className="text-[#D5FF40] mx-auto animate-bounce" />
                      <p className="text-xs font-bold text-white">
                        Tap to upload video from phone / PC
                      </p>
                      <p className="text-[10px] font-mono text-[#C0C2B8]">
                        MP4, MOV, WebM (Recommended: 9:16 ratio)
                      </p>
                    </div>
                  )}
                </div>

                {/* Or Direct URL Input */}
                <div className="pt-1">
                  <input
                    type="url"
                    value={uploadVideoUrl}
                    onChange={(e) => {
                      setUploadVideoUrl(e.target.value);
                    }}
                    placeholder="Or paste direct video URL (https://...)"
                    className="w-full px-3 py-2 rounded-xl bg-black/60 border border-[#2A2E3D] text-xs font-mono text-white placeholder-[#C0C2B8]/40 focus:outline-none focus:border-[#D5FF40]/60 transition-colors"
                  />
                </div>
              </div>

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
                  placeholder="e.g. Neon Birthday Sparkle, Wedding Sunset Walk"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-[#2A2E3D] text-xs text-white placeholder-[#C0C2B8]/40 focus:outline-none focus:border-[#D5FF40]/60 transition-colors"
                />
              </div>

              {/* Category Radio Chips */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-wider text-[#C0C2B8] block">
                  3. Folder / Category
                </label>
                <div className="grid grid-cols-3 gap-1.5">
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

              {/* Universal Prompt Input */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-black uppercase tracking-wider text-[#C0C2B8] block">
                    4. Universal Remix Prompt
                  </label>
                  <span className="text-[9px] font-mono text-[#D5FF40]">
                    Pre-populates in Remix box
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={uploadPrompt}
                  onChange={(e) => setUploadPrompt(e.target.value)}
                  placeholder="Enter the prompt that guides the AI when a user remixes this template (e.g. 'Transform subject from Image 1 with cinematic lighting...')"
                  className="w-full p-2.5 rounded-xl bg-black/60 border border-[#2A2E3D] text-xs text-white placeholder-[#C0C2B8]/40 focus:outline-none focus:border-[#D5FF40]/60 transition-colors resize-none leading-relaxed"
                />
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isUploading}
                  className="w-full py-3 px-4 rounded-xl bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(213,255,64,0.35)] active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isUploading ? (
                    <>
                      <RefreshCw size={15} className="animate-spin text-[#0C0C0E]" />
                      <span>Publishing Template...</span>
                    </>
                  ) : (
                    <>
                      <Upload size={15} className="text-[#0C0C0E]" />
                      <span>Publish Template to Library</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

