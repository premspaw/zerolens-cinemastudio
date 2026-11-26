import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Image as ImageIcon, Video, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';

export function GalleryPickerModal({
  galleryPickerSlot,
  setGalleryPickerSlot,
  gallery = [],
  setExtensionSourceVideo,
  handlePickFirstFrame,
  handlePickLastFrame,
  handlePickSeedanceFirstFrame,
  handlePickSeedanceLastFrame,
  handlePickSeedanceImage,
  handlePickRemixImage,
  handlePickSeedanceVideo,
  handlePickMagi2Image,
  handlePickMagi2Video,
  handlePickMotionSubject,
  handlePickMotionVideo,
  handlePickGalleryImage,
  handlePickGalleryVideo
}) {
  if (!galleryPickerSlot) return null;

  const isImg = galleryPickerSlot.type === 'image' || galleryPickerSlot.type === 'seedance_image' || galleryPickerSlot.type === 'magi2_image' || galleryPickerSlot.type === 'remix_image' || galleryPickerSlot.type === 'first' || galleryPickerSlot.type === 'seedance_first' || galleryPickerSlot.type === 'last' || galleryPickerSlot.type === 'seedance_last' || galleryPickerSlot.type === 'motion_subject';
  const isMotionVideo = galleryPickerSlot.type === 'motion_video' || galleryPickerSlot.type === 'magi2_video';
  const isSeedanceVid = galleryPickerSlot.type === 'seedance_video';

  const items = gallery.filter(item => isImg ? item.type === 'image' : item.type === 'video');

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[400] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 pointer-events-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="w-full max-w-lg max-h-[85vh] bg-[#0c0c14] border border-white/15 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 shadow-2xl flex flex-col gap-3 sm:gap-4 overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5 sm:pb-3">
            <div className="min-w-0 pr-2">
              <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white flex items-center gap-1.5 sm:gap-2 truncate">
                {isImg ? (
                  <ImageIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#c8f135] shrink-0" />
                ) : (
                  <Video className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-400 shrink-0" />
                )}
                <span className="truncate">
                  {galleryPickerSlot.type === 'extend_video'
                    ? 'Select Video to Extend (+4s / +8s)'
                    : galleryPickerSlot.type === 'first' || galleryPickerSlot.type === 'seedance_first'
                    ? 'Select Start Frame'
                    : galleryPickerSlot.type === 'last' || galleryPickerSlot.type === 'seedance_last'
                    ? 'Select End Frame'
                    : galleryPickerSlot.type === 'motion_subject'
                    ? 'Select Subject Reference'
                    : galleryPickerSlot.type === 'motion_video'
                    ? 'Select Motion Pattern Video'
                    : galleryPickerSlot.type === 'seedance_image'
                    ? `Select @image${galleryPickerSlot.slotIdx + 1}`
                    : galleryPickerSlot.type === 'seedance_video'
                    ? `Select @video${galleryPickerSlot.slotIdx + 1}`
                    : galleryPickerSlot.type === 'image'
                    ? `Select @image${galleryPickerSlot.slotIdx + 1}`
                    : `Select @video${galleryPickerSlot.slotIdx + 1}`}
                </span>
              </h3>
              <p className="text-[9px] sm:text-[10px] text-zinc-400 font-mono mt-0.5 truncate">
                {galleryPickerSlot.type === 'extend_video'
                  ? 'Pick a video to continue scene seamlessly from its ending frame'
                  : isImg
                  ? 'Pick generated image or extracted frame'
                  : galleryPickerSlot.type === 'motion_video'
                  ? 'Pick driving video (3–30s)'
                  : galleryPickerSlot.type === 'seedance_video'
                  ? 'Pick driving video (2–15s)'
                  : 'Pick video (Max 10s)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setGalleryPickerSlot(null)}
              className="p-1.5 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white transition-all cursor-pointer shrink-0"
            >
              <X size={16} />
            </button>
          </div>

          {/* Gallery Grid */}
          <div className="flex-1 overflow-y-auto custom-scrollbar pr-1">
            {items.length === 0 ? (
              <div className="py-12 text-center text-zinc-500 font-mono text-xs">
                No {isImg ? 'images' : 'videos'} found in project gallery.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-2.5">
                {items.map(item => {
                  const dur = Number(item.duration) || 0;
                  const isTooLong = !isImg && (isMotionVideo ? dur > 30.5 : (isSeedanceVid || galleryPickerSlot.type === 'extend_video') ? dur > 15.05 : dur > 10.05);

                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (isTooLong) {
                          const showToast = useAppStore.getState().showToast;
                          const maxLimit = isMotionVideo ? '30s' : '15s';
                          if (showToast) showToast(`Video exceeds ${maxLimit} limit (${dur}s).`, "error");
                          return;
                        }
                        if (galleryPickerSlot.type === 'extend_video') {
                          if (setExtensionSourceVideo) setExtensionSourceVideo(item);
                          setGalleryPickerSlot(null);
                        } else if (galleryPickerSlot.type === 'first') {
                          handlePickFirstFrame(item);
                        } else if (galleryPickerSlot.type === 'last') {
                          handlePickLastFrame(item);
                        } else if (galleryPickerSlot.type === 'seedance_first') {
                          handlePickSeedanceFirstFrame(item);
                        } else if (galleryPickerSlot.type === 'seedance_last') {
                          handlePickSeedanceLastFrame(item);
                        } else if (galleryPickerSlot.type === 'seedance_image') {
                          handlePickSeedanceImage(item, galleryPickerSlot.slotIdx);
                        } else if (galleryPickerSlot.type === 'magi2_image') {
                          handlePickMagi2Image?.(item);
                        } else if (galleryPickerSlot.type === 'magi2_video') {
                          handlePickMagi2Video?.(item);
                        } else if (galleryPickerSlot.type === 'remix_image') {
                          handlePickRemixImage(item, galleryPickerSlot.slotIdx);
                        } else if (galleryPickerSlot.type === 'seedance_video') {
                          handlePickSeedanceVideo(item, galleryPickerSlot.slotIdx);
                        } else if (galleryPickerSlot.type === 'motion_subject') {
                          handlePickMotionSubject(item);
                        } else if (galleryPickerSlot.type === 'motion_video') {
                          handlePickMotionVideo(item);
                        } else if (galleryPickerSlot.type === 'image') {
                          handlePickGalleryImage(item, galleryPickerSlot.slotIdx);
                        } else {
                          handlePickGalleryVideo(item, galleryPickerSlot.slotIdx);
                        }
                      }}
                      className={cn(
                        "relative aspect-video rounded-xl overflow-hidden border transition-all cursor-pointer group bg-black/60",
                        isTooLong
                          ? "border-red-500/40 opacity-50 cursor-not-allowed"
                          : "border-white/10 hover:border-[#c8f135]/80 hover:scale-[1.02]"
                      )}
                    >
                      {isImg ? (
                        <img src={item.url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <video src={item.url} className="w-full h-full object-cover" muted playsInline />
                      )}
                      
                      {/* Overlay badge */}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-1.5 flex items-center justify-between text-[8px] font-mono">
                        <span className="text-zinc-300 truncate max-w-[70%]">{item.prompt || 'Generated'}</span>
                        {item.duration && (
                          <span className={cn("px-1 py-0.2 rounded font-bold", isTooLong ? "bg-red-500/80 text-white" : "bg-black/80 text-[#c8f135]")}>
                            {item.duration}s
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

