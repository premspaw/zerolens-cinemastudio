import React from 'react';
import { motion } from 'framer-motion';
import {
  Loader2, Zap, Grid, Video, Image as ImageIcon, Pencil, Download, Trash2,
  Palette, Sparkles, Film, Camera, Copy, Layers, FolderOpen, Share2, Wand2,
  ArrowUpRight, CheckCircle2, Clapperboard
} from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { useAppStore } from '../../../../store';
import { resolveUrl } from '../../../../config/apiConfig';
import { useGalleryShareFile } from '../../../../features/ZeroEdits/utils/mobileGallerySave';

const SPRING = { type: 'spring', stiffness: 450, damping: 28, mass: 0.65 };

const CARD_3D_BASE =
  'relative overflow-hidden rounded-xl border bg-gradient-to-b transition-colors cursor-pointer select-none shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_6px_14px_rgba(0,0,0,0.45)]';

function SectionHeader({ label, badge }) {
  return (
    <div className="flex items-center justify-between px-0.5">
      <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
        {label}
      </span>
      {badge && (
        <span className="text-[9.5px] font-mono text-neutral-500">{badge}</span>
      )}
    </div>
  );
}

export function LightboxControlsPanel({
  lightboxItem,
  setLightboxItem,
  upscalingItems,
  videoElRef,
  isGridActive,
  handleUpscale,
  handleGenerateAnglesGrid,
  handleDownload,
  handleDeleteItem,
  setShowInpaint,
  setShowStoryboard,
  handleUseAsMultiRefImage,
  handleUseAsMultiRefVideo,
  handleUseAsMotionSubject,
  handleUseAsMotionVideo,
  handleSetAsStartFrame,
  handleSetAsEndFrame,
  handleUseAsOmniRefVideo,
  handleExtendScene,
  handleRemixScene,
  handleAddPromptToStudio,
  handleUseAsStyleReference,
  handleExtractScreenshotToGallery,
  captureFrameFromVideo,
  setStoryEditInstruction,
  setShowEditStoryModal
}) {
  const resolvedLightboxUrl = lightboxItem?.url ? resolveUrl(lightboxItem.url) : '';
  const isImageItem = lightboxItem?.type === 'image' || Boolean(resolvedLightboxUrl.match(/\.(png|jpe?g|webp|gif)($|\?)/i));
  const galleryShare = useGalleryShareFile(
    resolvedLightboxUrl,
    `zerolens-${lightboxItem?.id || 'media'}.${isImageItem ? 'png' : 'mp4'}`,
    Boolean(resolvedLightboxUrl),
    isImageItem ? 'ZeroLens Studio Image' : 'ZeroLens Studio Video',
    isImageItem ? 'image' : 'video'
  );

  const isAlreadyUpscaled = Boolean(
    lightboxItem.resolution === '1080p' ||
    lightboxItem.resolution === '2K' ||
    lightboxItem.resolution === '4K' ||
    lightboxItem.quality === '1080p Full HD' ||
    lightboxItem.quality === '2K QHD' ||
    lightboxItem.quality === '4K UHD' ||
    lightboxItem.engine === '1080p HD Upscaler' ||
    lightboxItem.engine === 'HD Upscaler' ||
    lightboxItem.isUpscaled === true ||
    lightboxItem.prompt?.includes('[1080p HD') ||
    lightboxItem.prompt?.includes('(1080p HD') ||
    lightboxItem.prompt?.includes('(2K Upscaled)') ||
    lightboxItem.prompt?.includes('(Upscaled)')
  );

  const cleanPrompt = (lightboxItem.prompt || '')
    .replace(/^Screenshot:\s*/i, '')
    .replace(/ZeroLens Frame Extract/i, '')
    .replace(/ZeroLens extracted frame/i, '')
    .trim();

  const videoUpscaleCost = Math.max(1, Math.round(Number(lightboxItem.duration) || 5)) * 5;

  return (
    <div className="w-full md:w-[390px] shrink-0 border-t md:border-t-0 md:border-l border-white/[0.08] bg-gradient-to-b from-[#11141E] via-[#0C0E16] to-[#080A10] flex flex-col max-h-[50vh] md:max-h-none font-sans">
      {/* Scrollable Main Command Deck */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
        {/* Top Meta Strip (padded right for Close button) */}
        <div className="flex items-center gap-1.5 flex-wrap pr-10">
          <span className={cn(
            'px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]',
            lightboxItem.type === 'image'
              ? 'bg-amber-500/15 border-amber-400/35 text-amber-300'
              : 'bg-[#c8f135]/15 border-[#c8f135]/35 text-[#d9ff52]'
          )}>
            {lightboxItem.type === 'image' ? 'Image' : 'Video'}
          </span>

          {lightboxItem.engine &&
            !lightboxItem.engine.toLowerCase().includes('preview') &&
            !lightboxItem.engine.toLowerCase().includes('omni') &&
            !lightboxItem.engine.toLowerCase().includes('frame extract') &&
            lightboxItem.engine !== 'Screenshot' && (
              <span className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-white/[0.06] border border-white/[0.1] text-neutral-200">
                {lightboxItem.engine}
              </span>
            )}

          {(lightboxItem.engine === 'Screenshot' || lightboxItem.engine === 'ZeroLens Frame Extract' || String(lightboxItem.id || '').startsWith('frame_')) && (
            <span className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-sky-500/15 border border-sky-400/35 text-sky-300">
              Screenshot
            </span>
          )}

          {lightboxItem.aspect && (
            <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono bg-white/[0.04] border border-white/[0.08] text-neutral-400">
              {lightboxItem.aspect}
            </span>
          )}

          <span className="text-[10px] font-mono text-neutral-500 ml-auto tabular-nums">
            {new Date(lightboxItem.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>

        {/* Prompt Card with Built-in Copy-to-Studio Button */}
        <div className="rounded-2xl bg-[#090B11] border border-white/[0.08] p-3 shadow-[inset_0_2px_8px_rgba(0,0,0,0.65)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Prompt
            </span>
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING}
              onClick={handleAddPromptToStudio}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/[0.06] hover:bg-[#c8f135]/15 border border-white/[0.1] hover:border-[#c8f135]/40 text-[10px] font-semibold text-neutral-300 hover:text-[#e6ff70] transition-colors cursor-pointer"
              title="Copy prompt into Studio editor"
            >
              <Copy size={10} />
              <span>Use Prompt</span>
            </motion.button>
          </div>
          <p className="text-[11px] text-neutral-200 leading-relaxed line-clamp-3 select-all">
            {cleanPrompt || 'No prompt metadata recorded.'}
          </p>
        </div>

        {/* Interactive 3x3 Grid Hint */}
        {isGridActive && (
          <div className="p-3 rounded-2xl bg-[#c8f135]/10 border border-[#c8f135]/30 text-[11px] leading-relaxed text-[#e6ff70]">
            <span className="font-bold block mb-0.5">Interactive 9-Angle Sheet</span>
            Click any cell on the left to extract it as a standalone high-res image in your gallery.
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════ */}
        {/* SECTION 1: PRIMARY STUDIO ACTIONS (3D HERO CARDS)       */}
        {/* ═══════════════════════════════════════════════════════ */}
        <div className="space-y-2">
          <SectionHeader label={lightboxItem.type === 'image' ? 'Enhance & Create' : 'Video Actions'} />

          {lightboxItem.type !== 'image' ? (
            <div className="space-y-2">
              {/* Hero Upscale to 1080p Card */}
              {isAlreadyUpscaled ? (
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl border border-emerald-400/35 bg-gradient-to-b from-emerald-950/60 to-emerald-950/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                  <div className="flex items-center gap-2.5">
                    <div className="size-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                      <CheckCircle2 size={16} />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">1080p Full HD Master</div>
                      <div className="text-[10px] text-emerald-300/80">Already upscaled</div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                    Ready
                  </span>
                </div>
              ) : (
                <motion.button
                  type="button"
                  whileHover={{ y: -1.5, scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  transition={SPRING}
                  onClick={() => {
                    let dur = 5;
                    if (videoElRef.current && videoElRef.current.duration) {
                      dur = Math.round(videoElRef.current.duration);
                    }
                    handleUpscale({ ...lightboxItem, duration: dur });
                    setLightboxItem(null);
                  }}
                  disabled={upscalingItems[lightboxItem.id]}
                  className={cn(
                    'w-full flex items-center justify-between px-3.5 py-3 rounded-2xl border transition-all cursor-pointer text-left',
                    'bg-gradient-to-b from-[#2A3317] via-[#1B2210] to-[#11160A] border-[#c8f135]/55 hover:border-[#c8f135]',
                    'shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_24px_rgba(200,241,53,0.14)]',
                    upscalingItems[lightboxItem.id] && 'opacity-75 animate-pulse'
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className="size-9 rounded-xl bg-gradient-to-b from-[#e6ff70] to-[#a7cf19] text-black flex items-center justify-center shadow-[0_4px_12px_rgba(200,241,53,0.35)] shrink-0">
                      {upscalingItems[lightboxItem.id] ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Zap size={16} className="fill-current" />
                      )}
                    </div>
                    <div>
                      <div className="text-[13px] font-bold text-white leading-tight">
                        {upscalingItems[lightboxItem.id] ? 'Upscaling to 1080p...' : 'Upscale to 1080p HD'}
                      </div>
                      <div className="text-[10px] text-neutral-300 mt-0.5">
                        Enhance clarity & fine detail
                      </div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-black/50 border border-[#c8f135]/40 text-[10.5px] font-mono font-bold text-[#e6ff70] shrink-0">
                    {videoUpscaleCost} Shorts
                  </span>
                </motion.button>
              )}

              {/* 3-Column 3D Primary Video Tools */}
              <div className="grid grid-cols-3 gap-2">
                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING}
                  onClick={handleExtendScene}
                  className={cn(
                    CARD_3D_BASE,
                    'p-2.5 flex flex-col items-center text-center gap-1.5 from-[#1F2418] to-[#11140E] border-[#c8f135]/30 hover:border-[#c8f135]/70'
                  )}
                  title="Extend this scene (+4s / +5s)"
                >
                  <div className="size-8 rounded-xl bg-[#c8f135]/15 border border-[#c8f135]/35 flex items-center justify-center text-[#d9ff52]">
                    <Zap size={15} className="fill-current" />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-white leading-tight">Extend</div>
                    <div className="text-[9.5px] font-mono text-[#c8f135]/80 mt-0.5">+4s / +5s</div>
                  </div>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING}
                  onClick={handleRemixScene}
                  className={cn(
                    CARD_3D_BASE,
                    'p-2.5 flex flex-col items-center text-center gap-1.5 from-[#221A30] to-[#120E1A] border-violet-400/30 hover:border-violet-400/75'
                  )}
                  title="Edit & restyle this video"
                >
                  <div className="size-8 rounded-xl bg-violet-500/20 border border-violet-400/35 flex items-center justify-center text-violet-300">
                    <Wand2 size={15} />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-white leading-tight">Edit Video</div>
                    <div className="text-[9.5px] text-violet-300/80 mt-0.5">Remix AI</div>
                  </div>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING}
                  onClick={handleExtractScreenshotToGallery}
                  className={cn(
                    CARD_3D_BASE,
                    'p-2.5 flex flex-col items-center text-center gap-1.5 from-[#142333] to-[#0C141E] border-sky-400/30 hover:border-sky-400/75'
                  )}
                  title="Capture current video frame as image"
                >
                  <div className="size-8 rounded-xl bg-sky-500/20 border border-sky-400/35 flex items-center justify-center text-sky-300">
                    <Camera size={15} />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-white leading-tight">Screenshot</div>
                    <div className="text-[9.5px] text-sky-300/80 mt-0.5">Save Frame</div>
                  </div>
                </motion.button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {/* Image Hero Actions: Upscale + 9-Angles */}
              <div className="grid grid-cols-2 gap-2">
                {!isAlreadyUpscaled && (
                  <motion.button
                    type="button"
                    whileHover={{ y: -1.5, scale: 1.015 }}
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING}
                    onClick={() => handleUpscale(lightboxItem)}
                    disabled={upscalingItems[lightboxItem.id]}
                    className={cn(
                      CARD_3D_BASE,
                      'p-3 flex items-center gap-2.5 text-left from-[#2A3317] via-[#1B2210] to-[#11160A] border-[#c8f135]/55 hover:border-[#c8f135]',
                      upscalingItems[lightboxItem.id] && 'animate-pulse opacity-80'
                    )}
                  >
                    <div className="size-8 rounded-xl bg-gradient-to-b from-[#e6ff70] to-[#a7cf19] text-black flex items-center justify-center shrink-0 shadow-[0_4px_10px_rgba(200,241,53,0.3)]">
                      {upscalingItems[lightboxItem.id] ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Zap size={15} className="fill-current" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-bold text-white leading-tight truncate">
                        {upscalingItems[lightboxItem.id] ? 'Refining...' : 'Upscale 2K'}
                      </div>
                      <div className="text-[9.5px] font-mono text-[#d9ff52] mt-0.5">2 Shorts</div>
                    </div>
                  </motion.button>
                )}

                <motion.button
                  type="button"
                  whileHover={{ y: -1.5, scale: 1.015 }}
                  whileTap={{ scale: 0.97 }}
                  transition={SPRING}
                  onClick={() => handleGenerateAnglesGrid(lightboxItem)}
                  className={cn(
                    CARD_3D_BASE,
                    'p-3 flex items-center gap-2.5 text-left from-[#1E222E] to-[#11141C] border-white/[0.14] hover:border-[#c8f135]/60',
                    isAlreadyUpscaled ? 'col-span-2' : 'col-span-1'
                  )}
                >
                  <div className="size-8 rounded-xl bg-[#c8f135]/15 border border-[#c8f135]/35 text-[#d9ff52] flex items-center justify-center shrink-0">
                    <Grid size={15} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-bold text-white leading-tight truncate">9-Angles</div>
                    <div className="text-[9.5px] text-neutral-400 mt-0.5 truncate">Multi-View Grid</div>
                  </div>
                </motion.button>
              </div>

              {/* 3-Column Image Creative Suites */}
              <div className="grid grid-cols-3 gap-2">
                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING}
                  onClick={() => setShowStoryboard(true)}
                  className={cn(
                    CARD_3D_BASE,
                    'p-2.5 flex flex-col items-center text-center gap-1.5 from-[#122620] to-[#0A1613] border-emerald-400/30 hover:border-emerald-400/70'
                  )}
                >
                  <div className="size-8 rounded-xl bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center text-emerald-300">
                    <Clapperboard size={15} />
                  </div>
                  <span className="text-[10.5px] font-bold text-white leading-tight">Storyboard</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING}
                  onClick={() => { setStoryEditInstruction(''); setShowEditStoryModal(true); }}
                  className={cn(
                    CARD_3D_BASE,
                    'p-2.5 flex flex-col items-center text-center gap-1.5 from-[#232717] to-[#13160D] border-[#c8f135]/30 hover:border-[#c8f135]/70'
                  )}
                >
                  <div className="size-8 rounded-xl bg-[#c8f135]/15 border border-[#c8f135]/35 flex items-center justify-center text-[#d9ff52]">
                    <Palette size={15} />
                  </div>
                  <span className="text-[10.5px] font-bold text-white leading-tight">Narrative Edit</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING}
                  onClick={() => setShowInpaint(true)}
                  className={cn(
                    CARD_3D_BASE,
                    'p-2.5 flex flex-col items-center text-center gap-1.5 from-[#241833] to-[#130D1C] border-purple-400/30 hover:border-purple-400/70'
                  )}
                >
                  <div className="size-8 rounded-xl bg-purple-500/20 border border-purple-400/35 flex items-center justify-center text-purple-300">
                    <Pencil size={15} />
                  </div>
                  <span className="text-[10.5px] font-bold text-white leading-tight">Brush Edit</span>
                </motion.button>
              </div>
            </div>
          )}
        </div>

        {/* ═══════════════════════════════════════════════════════ */}
        {/* SECTION 2: SEND TO STUDIO WORKFLOW (3D ROUTING DECK)    */}
        {/* ═══════════════════════════════════════════════════════ */}
        <div className="space-y-2">
          <SectionHeader label="Use in Studio" />

          <div className="grid grid-cols-2 gap-2">
            <motion.button
              type="button"
              whileHover={{ y: -1.5, scale: 1.015 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING}
              onClick={handleSetAsStartFrame}
              className={cn(
                CARD_3D_BASE,
                'p-2.5 flex items-center gap-2.5 text-left from-[#1E1A2E] to-[#110F1B] border-violet-400/25 hover:border-violet-400/65'
              )}
              title={lightboxItem.type === 'image' ? 'Set as Start Keyframe' : 'Extract Current Frame as Start Keyframe'}
            >
              <div className="size-7 rounded-lg bg-violet-500/20 border border-violet-400/35 text-violet-300 flex items-center justify-center shrink-0">
                <Video size={13} />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-white leading-tight truncate">Start Frame</div>
                <div className="text-[9.5px] text-neutral-400 truncate">Set as FF</div>
              </div>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -1.5, scale: 1.015 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING}
              onClick={handleSetAsEndFrame}
              className={cn(
                CARD_3D_BASE,
                'p-2.5 flex items-center gap-2.5 text-left from-[#132430] to-[#0B141C] border-cyan-400/25 hover:border-cyan-400/65'
              )}
              title={lightboxItem.type === 'image' ? 'Set as End Keyframe' : 'Extract Current Frame as End Keyframe'}
            >
              <div className="size-7 rounded-lg bg-cyan-500/20 border border-cyan-400/35 text-cyan-300 flex items-center justify-center shrink-0">
                <Video size={13} />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-white leading-tight truncate">End Frame</div>
                <div className="text-[9.5px] text-neutral-400 truncate">Set as LF</div>
              </div>
            </motion.button>

            {lightboxItem.type !== 'image' ? (
              <>
                <motion.button
                  type="button"
                  whileHover={{ y: -1.5, scale: 1.015 }}
                  whileTap={{ scale: 0.97 }}
                  transition={SPRING}
                  onClick={handleUseAsOmniRefVideo}
                  className={cn(
                    CARD_3D_BASE,
                    'p-2.5 flex items-center gap-2.5 text-left from-[#122521] to-[#0A1513] border-emerald-400/25 hover:border-emerald-400/65'
                  )}
                >
                  <div className="size-7 rounded-lg bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 flex items-center justify-center shrink-0">
                    <Film size={13} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-white leading-tight truncate">Ref Video</div>
                    <div className="text-[9.5px] text-neutral-400 truncate">Driving Ref</div>
                  </div>
                </motion.button>

                {handleUseAsMotionVideo && (
                  <motion.button
                    type="button"
                    whileHover={{ y: -1.5, scale: 1.015 }}
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING}
                    onClick={async () => {
                      let dur = 5;
                      if (videoElRef.current && videoElRef.current.duration) {
                        dur = Math.round(videoElRef.current.duration);
                      }
                      await handleUseAsMotionVideo(lightboxItem, dur);
                      setLightboxItem(null);
                    }}
                    className={cn(
                      CARD_3D_BASE,
                      'p-2.5 flex items-center gap-2.5 text-left from-[#1F2418] to-[#11140E] border-[#c8f135]/25 hover:border-[#c8f135]/65'
                    )}
                  >
                    <div className="size-7 rounded-lg bg-[#c8f135]/15 border border-[#c8f135]/35 text-[#d9ff52] flex items-center justify-center shrink-0">
                      <Film size={13} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-white leading-tight truncate">Motion Driver</div>
                      <div className="text-[9.5px] text-neutral-400 truncate">Drive Motion</div>
                    </div>
                  </motion.button>
                )}

                <motion.button
                  type="button"
                  whileHover={{ y: -1.5, scale: 1.015 }}
                  whileTap={{ scale: 0.97 }}
                  transition={SPRING}
                  onClick={async () => {
                    const frame = await captureFrameFromVideo();
                    if (frame && handleUseAsMultiRefImage) {
                      handleUseAsMultiRefImage({ url: frame, type: 'image' });
                      setLightboxItem(null);
                    }
                  }}
                  className={cn(
                    CARD_3D_BASE,
                    'p-2.5 flex items-center gap-2.5 text-left from-[#1B1F2B] to-[#10121A] border-white/[0.12] hover:border-[#c8f135]/60'
                  )}
                >
                  <div className="size-7 rounded-lg bg-white/[0.07] border border-white/[0.12] text-neutral-200 flex items-center justify-center shrink-0">
                    <Layers size={13} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-white leading-tight truncate">Frame → Slot</div>
                    <div className="text-[9.5px] text-neutral-400 truncate">Load @image</div>
                  </div>
                </motion.button>

                {handleUseAsMotionSubject && (
                  <motion.button
                    type="button"
                    whileHover={{ y: -1.5, scale: 1.015 }}
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING}
                    onClick={async () => {
                      const frame = await captureFrameFromVideo();
                      if (frame) {
                        await handleUseAsMotionSubject({ url: frame, type: 'image' });
                        setLightboxItem(null);
                      }
                    }}
                    className={cn(
                      CARD_3D_BASE,
                      'p-2.5 flex items-center gap-2.5 text-left from-[#1B1F2B] to-[#10121A] border-white/[0.12] hover:border-[#c8f135]/60'
                    )}
                  >
                    <div className="size-7 rounded-lg bg-[#c8f135]/15 border border-[#c8f135]/30 text-[#d9ff52] flex items-center justify-center shrink-0">
                      <Sparkles size={13} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-white leading-tight truncate">Motion Subject</div>
                      <div className="text-[9.5px] text-neutral-400 truncate">Extract Frame</div>
                    </div>
                  </motion.button>
                )}
              </>
            ) : (
              <>
                <motion.button
                  type="button"
                  whileHover={{ y: -1.5, scale: 1.015 }}
                  whileTap={{ scale: 0.97 }}
                  transition={SPRING}
                  onClick={handleUseAsStyleReference}
                  className={cn(
                    CARD_3D_BASE,
                    'p-2.5 flex items-center gap-2.5 text-left from-[#1B1F2B] to-[#10121A] border-white/[0.12] hover:border-[#c8f135]/60'
                  )}
                >
                  <div className="size-7 rounded-lg bg-[#c8f135]/15 border border-[#c8f135]/35 text-[#d9ff52] flex items-center justify-center shrink-0">
                    <ImageIcon size={13} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-white leading-tight truncate">Style Ref</div>
                    <div className="text-[9.5px] text-neutral-400 truncate">Visual Style</div>
                  </div>
                </motion.button>

                {handleUseAsMotionSubject && (
                  <motion.button
                    type="button"
                    whileHover={{ y: -1.5, scale: 1.015 }}
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING}
                    onClick={async () => {
                      await handleUseAsMotionSubject(lightboxItem);
                      setLightboxItem(null);
                    }}
                    className={cn(
                      CARD_3D_BASE,
                      'p-2.5 flex items-center gap-2.5 text-left from-[#1F2418] to-[#11140E] border-[#c8f135]/25 hover:border-[#c8f135]/65'
                    )}
                  >
                    <div className="size-7 rounded-lg bg-[#c8f135]/15 border border-[#c8f135]/35 text-[#d9ff52] flex items-center justify-center shrink-0">
                      <Sparkles size={13} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-white leading-tight truncate">Motion Subject</div>
                      <div className="text-[9.5px] text-neutral-400 truncate">Animate Image</div>
                    </div>
                  </motion.button>
                )}
              </>
            )}
          </div>

          {/* Multi-Ref Quick Slot Keycap Dock */}
          {lightboxItem.type !== 'image' ? (
            <div className="p-2.5 rounded-2xl bg-[#090B11] border border-cyan-400/20 shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)] space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[10px] font-bold text-cyan-300 flex items-center gap-1.5">
                  <Layers size={11} className="text-cyan-400" /> Send to Multi-Ref Video
                </span>
                <span className="text-[9.5px] font-mono text-neutral-500">Max 10s</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[0, 1, 2].map((slot) => (
                  <motion.button
                    key={slot}
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ y: 1, scale: 0.96 }}
                    transition={SPRING}
                    onClick={async () => {
                      if (handleUseAsMultiRefVideo) await handleUseAsMultiRefVideo(lightboxItem, slot);
                      setLightboxItem(null);
                    }}
                    className="py-1.5 px-2 rounded-xl bg-gradient-to-b from-[#162533] to-[#0D151F] hover:from-cyan-400 hover:to-cyan-500 text-cyan-200 hover:text-black border border-cyan-400/35 text-[10.5px] font-mono font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_4px_rgba(0,0,0,0.5)] transition-colors text-center cursor-pointer"
                  >
                    @video{slot + 1}
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-2.5 rounded-2xl bg-[#090B11] border border-[#c8f135]/20 shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)] space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[10px] font-bold text-[#d9ff52] flex items-center gap-1.5">
                  <Layers size={11} className="text-[#c8f135]" /> Send to Multi-Ref Image
                </span>
                <span className="text-[9.5px] font-mono text-neutral-500">Pick slot</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[0, 1, 2, 3].map((slot) => (
                  <motion.button
                    key={slot}
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ y: 1, scale: 0.96 }}
                    transition={SPRING}
                    onClick={() => {
                      if (handleUseAsMultiRefImage) handleUseAsMultiRefImage(lightboxItem, slot);
                      setLightboxItem(null);
                    }}
                    className="py-1.5 px-1.5 rounded-xl bg-gradient-to-b from-[#232A16] to-[#13170C] hover:from-[#c8f135] hover:to-[#a5cc18] text-[#e6ff70] hover:text-black border border-[#c8f135]/35 text-[10px] font-mono font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_4px_rgba(0,0,0,0.5)] transition-colors text-center cursor-pointer"
                  >
                    @image{slot + 1}
                  </motion.button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ═══════════════════════════════════════════════════════ */}
        {/* SECTION 3: SAVE TO PROJECT BOX (3D KEYCAP DOCK)         */}
        {/* ═══════════════════════════════════════════════════════ */}
        <div className="p-2.5 rounded-2xl bg-[#090B11] border border-white/[0.09] shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)] space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[10px] font-bold text-neutral-200 flex items-center gap-1.5">
              <FolderOpen size={12} className="text-cyan-400" /> Save to Project Box
            </span>
            <button
              type="button"
              onClick={() => {
                useAppStore.getState().openProjectVault();
                setLightboxItem(null);
              }}
              className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-cyan-300 hover:text-white transition-colors cursor-pointer"
            >
              <span>Open Box</span>
              <ArrowUpRight size={11} />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { label: 'Char', cat: 'character' },
              { label: 'Prop', cat: 'prop' },
              { label: 'Loc', cat: 'location' },
              { label: 'Outfit', cat: 'wardrobe' }
            ].map(({ label, cat }) => (
              <motion.button
                key={cat}
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ y: 1, scale: 0.96 }}
                transition={SPRING}
                onClick={() => {
                  const showToast = useAppStore.getState().showToast;
                  useAppStore.getState().addProjectAsset({
                    type: lightboxItem.type === 'video' ? 'video' : 'image',
                    category: cat,
                    url: lightboxItem.url,
                    name: lightboxItem.prompt?.slice(0, 30) || `${label} Asset`,
                    prompt: lightboxItem.prompt,
                    aspect: lightboxItem.aspect
                  });
                  if (showToast) showToast(`Saved to Project Box as ${label}!`, 'success');
                }}
                className="py-1.5 px-1.5 rounded-xl bg-gradient-to-b from-[#1B202C] to-[#11141D] hover:from-cyan-400 hover:to-cyan-500 text-neutral-200 hover:text-black border border-white/[0.12] hover:border-cyan-300 text-[10px] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_4px_rgba(0,0,0,0.5)] transition-colors text-center cursor-pointer"
              >
                +{label}
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      {/* Sticky Bottom Utility Footer — Always accessible */}
      <div className="p-3.5 border-t border-white/[0.08] bg-[#0A0C12]/95 backdrop-blur-md space-y-1.5 shrink-0">
        <div className="grid grid-cols-2 gap-2">
          {galleryShare.isMobile && galleryShare.canShareFiles ? (
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING}
              onClick={() => galleryShare.saveToGallery()}
              disabled={galleryShare.isSharing}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold bg-gradient-to-b from-[#dcff57] to-[#b2db1d] text-black shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_6px_16px_rgba(200,241,53,0.25)] transition-all cursor-pointer disabled:opacity-70"
              title={galleryShare.hint}
            >
              {galleryShare.isSharing || galleryShare.isPreparing ? (
                <Loader2 size={14} className="animate-spin shrink-0" />
              ) : (
                <Share2 size={14} className="shrink-0" />
              )}
              <span className="truncate">
                {galleryShare.isSharing ? 'Opening...' : 'Save to Gallery'}
              </span>
            </motion.button>
          ) : (
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING}
              onClick={() => handleDownload(resolveUrl(lightboxItem.url), lightboxItem.type, lightboxItem.id)}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold bg-gradient-to-b from-[#232838] to-[#151822] hover:from-[#2d3347] hover:to-[#1a1e2b] border border-white/[0.15] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_6px_14px_rgba(0,0,0,0.45)] transition-all cursor-pointer"
              title="Download to your device"
            >
              <Download size={14} />
              <span>Download</span>
            </motion.button>
          )}

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={SPRING}
            onClick={(e) => {
              handleDeleteItem(lightboxItem.id, e);
              setLightboxItem(null);
            }}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold bg-gradient-to-b from-rose-950/70 to-rose-950/40 hover:from-rose-600 hover:to-rose-700 border border-rose-500/35 text-rose-300 hover:text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_6px_14px_rgba(0,0,0,0.45)] transition-all cursor-pointer"
            title="Delete asset from gallery"
          >
            <Trash2 size={14} />
            <span>Delete</span>
          </motion.button>
        </div>
        {galleryShare.feedback && (
          <p className="text-[10.5px] text-[#c8f135] text-center font-medium leading-snug px-1">
            {galleryShare.feedback}
          </p>
        )}
      </div>
    </div>
  );
}
