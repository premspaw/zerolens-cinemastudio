import React from 'react';
import {
  Loader2, Zap, Grid, Video, Image as ImageIcon, Pencil, Download, Trash2,
  Palette, Sparkles, Film, Camera, Copy, Layers, FolderOpen, Share2
} from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { useAppStore } from '../../../../store';
import { resolveUrl } from '../../../../config/apiConfig';
import { useGalleryShareFile } from '../../../../features/ZeroEdits/utils/mobileGallerySave';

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

  return (
    <div className="w-full md:w-[340px] shrink-0 p-4 sm:p-5 border-t md:border-t-0 md:border-l border-white/5 bg-[#0C0C0E] flex flex-col justify-between overflow-y-auto custom-scrollbar gap-4 sm:gap-5 max-h-[45vh] md:max-h-none font-sans">
      <div className="space-y-4">
        {/* Top Tags */}
        <div className="flex items-center gap-2 flex-wrap">
          {lightboxItem.engine && 
           !lightboxItem.engine.toLowerCase().includes('preview') && 
           !lightboxItem.engine.toLowerCase().includes('omni') && 
           !lightboxItem.engine.toLowerCase().includes('frame extract') && 
           lightboxItem.engine !== 'Screenshot' && (
            <span className="px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest bg-[#D5FF40]/10 border border-[#D5FF40]/25 text-[#D5FF40]">
              {lightboxItem.engine}
            </span>
          )}
          {(lightboxItem.engine === 'Screenshot' || lightboxItem.engine === 'ZeroLens Frame Extract' || String(lightboxItem.id || '').startsWith('frame_')) && (
            <span className="px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest bg-amber-500/10 border border-amber-500/25 text-amber-300">
              Screenshot
            </span>
          )}
          {(lightboxItem.engine?.toLowerCase().includes('sequence') || lightboxItem.type === 'sequence') && (
            <span className="px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest bg-cyan-500/10 border border-cyan-500/25 text-cyan-300">
              Sequence
            </span>
          )}
          <span className="px-2 py-0.5 rounded-md text-[8px] font-mono bg-white/5 border border-white/5 text-[#C0C2B8]">
            {lightboxItem.aspect}
          </span>
          <span className="text-[8px] font-mono text-[#C0C2B8]/70 ml-auto">
            {new Date(lightboxItem.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>

        {/* Prompt Text display */}
        <div className="space-y-1">
          <label className="text-[8px] font-black text-[#C0C2B8] uppercase tracking-widest block font-sans">Generation Prompt</label>
          <p className="text-[10px] text-white/80 leading-relaxed font-medium bg-black/40 border border-white/5 p-3 rounded-xl select-all font-mono">
            "{(lightboxItem.prompt || '').replace(/^Screenshot:\s*/i, '').replace(/ZeroLens Frame Extract/i, '').replace(/ZeroLens extracted frame/i, '').trim()}"
          </p>
        </div>

        {/* Interactive hint for 3x3 sheets */}
        {isGridActive && (
          <div className="p-3 bg-[#D5FF40]/5 border border-[#D5FF40]/15 rounded-xl text-[9px] leading-relaxed text-[#D5FF40]/90 animate-pulse">
            <span className="font-black uppercase tracking-wider block mb-0.5">💡 Interactive Extraction</span>
            This is a 3x3 multi-angle grid. Click directly on any of the 9 cells on the left to extract it as a standalone high-fidelity image in your gallery.
          </div>
        )}
      </div>

      {/* Actions Button List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <span className="text-[9px] font-black text-white/70 uppercase tracking-widest flex items-center gap-1.5 font-sans">
            <Sparkles size={11} className="text-[#D5FF40]" /> Studio Controls & AI Suites
          </span>
          <span className="text-[8px] font-mono px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[#C0C2B8]">
            HD Studio Suite
          </span>
        </div>

        {/* COMPACT BUTTON GRID */}
        <div className="grid grid-cols-2 gap-2">
          
          {/* 1. HERO UPSCALE TO HD (FOR VIDEO) */}
          {lightboxItem.type !== 'image' && (
            isAlreadyUpscaled ? (
              <div className="col-span-2 flex items-center justify-between px-3 py-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 backdrop-blur-md text-emerald-300 select-none">
                <div className="flex items-center gap-2">
                  <Sparkles size={13} className="text-emerald-400 shrink-0" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white">1080p Full HD Master</span>
                </div>
                <span className="text-[8px] font-mono text-emerald-300 font-bold">Ready</span>
              </div>
            ) : (
              <button
                type="button"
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
                  "col-span-2 flex items-center justify-between px-3 py-1.5 rounded-lg border transition-all cursor-pointer group select-none backdrop-blur-md",
                  upscalingItems[lightboxItem.id]
                    ? "bg-[#D5FF40]/30 border-[#D5FF40]/50 shadow-[0_0_15px_rgba(213,255,64,0.3)] animate-pulse text-[#D5FF40]"
                    : "bg-[#D5FF40]/15 hover:bg-[#D5FF40]/25 border-[#D5FF40]/35 hover:border-[#D5FF40]/70 shadow-sm text-white hover:text-white active:scale-[0.98]"
                )}
                title="Upscale video to 1080p Full HD"
              >
                <div className="flex items-center gap-2">
                  {upscalingItems[lightboxItem.id] ? (
                    <Loader2 size={13} className="animate-spin text-[#D5FF40] shrink-0" />
                  ) : (
                    <Zap size={13} className="fill-[#D5FF40] text-[#D5FF40] shrink-0" />
                  )}
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white">
                    {upscalingItems[lightboxItem.id] ? 'Refining to HD...' : '✨ Upscale to 1080p'}
                  </span>
                </div>
                <span className="text-[8.5px] font-mono font-bold text-[#D5FF40]">
                  {Math.max(1, Math.round(Number(lightboxItem.duration) || 5)) * 5} Shorts
                </span>
              </button>
            )
          )}

          {/* 2. VIDEO EXTENSION */}
          {lightboxItem.type !== 'image' && (
            <button
              type="button"
              onClick={handleExtendScene}
              className="col-span-2 flex items-center justify-between px-3 py-1.5 rounded-lg border border-[#D5FF40]/35 bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 backdrop-blur-md text-[#D5FF40] transition-all group cursor-pointer shadow-sm active:scale-[0.98]"
              title="Extend this scene (+4s / +5s)"
            >
              <div className="flex items-center gap-2">
                <Zap size={13} className="fill-[#D5FF40] text-[#D5FF40] shrink-0" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-white">⚡ Video Extension</span>
              </div>
              <span className="text-[8.5px] font-mono font-bold text-[#D5FF40]">
                +4s / +5s
              </span>
            </button>
          )}

          {/* 3. SCREENSHOT */}
          {lightboxItem.type !== 'image' && (
            <button
              type="button"
              onClick={handleExtractScreenshotToGallery}
              className="col-span-2 flex items-center gap-2 px-3 py-1.5 rounded-lg border border-sky-500/35 bg-sky-600/10 hover:bg-sky-600/20 backdrop-blur-md text-sky-200 hover:text-white transition-all group cursor-pointer shadow-sm active:scale-[0.98]"
              title="Save current video frame screenshot"
            >
              <Camera size={13} className="text-sky-300 shrink-0" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-white">📸 Screenshot</span>
            </button>
          )}

          {/* 4. EDIT VIDEO (OMNI 1.2) */}
          {lightboxItem.type !== 'image' && (
            <button
              type="button"
              onClick={handleRemixScene}
              className="col-span-2 flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#D5FF40]/35 bg-[#D5FF40]/15 hover:bg-[#D5FF40]/25 backdrop-blur-md text-[#D5FF40] hover:text-white transition-all group cursor-pointer shadow-sm active:scale-[0.98]"
              title="Edit video with Omni 1.2"
            >
              <Sparkles size={13} className="text-[#D5FF40] shrink-0" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-white">🎨 Edit Video</span>
            </button>
          )}

          {/* 5. DIRECTOR TIMELINE SETUP (FF & LF) */}
          <button
            type="button"
            onClick={handleSetAsStartFrame}
            className="col-span-1 flex items-center gap-2 p-2 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-[#D5FF40]/15 hover:border-[#D5FF40]/40 backdrop-blur-md text-white/80 hover:text-white transition-all group shadow-sm cursor-pointer active:scale-95"
            title={lightboxItem.type === 'image' ? "Set as Start Keyframe" : "Extract Current Frame and Set as Start Keyframe"}
          >
            <div className="p-1 rounded-md bg-[#D5FF40]/10 border border-[#D5FF40]/20 text-[#D5FF40] group-hover:scale-110 transition-transform">
              <Video size={12} />
            </div>
            <div className="text-left font-sans">
              <span className="text-[8.5px] font-black uppercase tracking-wider block">Set as FF</span>
              <span className="text-[6.5px] text-[#C0C2B8] block">Start Frame</span>
            </div>
          </button>

          <button
            type="button"
            onClick={handleSetAsEndFrame}
            className="col-span-1 flex items-center gap-2 p-2 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-cyan-500/15 hover:border-cyan-500/40 backdrop-blur-md text-white/80 hover:text-white transition-all group shadow-sm cursor-pointer active:scale-95"
            title={lightboxItem.type === 'image' ? "Set as End Keyframe" : "Extract Current Frame and Set as End Keyframe"}
          >
            <div className="p-1 rounded-md bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 group-hover:scale-110 transition-transform">
              <Video size={12} />
            </div>
            <div className="text-left font-sans">
              <span className="text-[8.5px] font-black uppercase tracking-wider block">Set as LF</span>
              <span className="text-[6.5px] text-[#C0C2B8] block">End Frame</span>
            </div>
          </button>

          {/* 6. REFERENCE VIDEO & MOTION PATTERN */}
          {lightboxItem.type !== 'image' && (
            <>
              <button
                type="button"
                onClick={handleUseAsOmniRefVideo}
                className="col-span-1 flex items-center gap-2 p-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 hover:bg-emerald-500/20 backdrop-blur-md text-emerald-300 transition-all group cursor-pointer active:scale-95"
                title="Use video as driving reference for motion generation"
              >
                <Film size={12} className="text-emerald-400 group-hover:scale-110 transition-transform shrink-0" />
                <div className="text-left font-sans">
                  <span className="text-[8.5px] font-black uppercase tracking-wider block leading-tight">Ref Video</span>
                  <span className="text-[6.5px] text-emerald-300/70 block">Driving Ref</span>
                </div>
              </button>

              {handleUseAsMotionVideo && (
                <button
                  type="button"
                  onClick={async () => {
                    let dur = 5;
                    if (videoElRef.current && videoElRef.current.duration) {
                      dur = Math.round(videoElRef.current.duration);
                    }
                    await handleUseAsMotionVideo(lightboxItem, dur);
                    setLightboxItem(null);
                  }}
                  className="col-span-1 flex items-center gap-2 p-2 rounded-lg border border-[#D5FF40]/25 bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 backdrop-blur-md text-[#D5FF40] transition-all group cursor-pointer active:scale-95"
                  title="Use this video as the driving motion pattern (3s-30s)"
                >
                  <Film size={12} className="text-[#D5FF40] group-hover:scale-110 transition-transform shrink-0" />
                  <div className="text-left font-sans">
                    <span className="text-[8.5px] font-black uppercase tracking-wider block leading-tight">Motion Pattern</span>
                    <span className="text-[6.5px] text-[#D5FF40]/70 block">Drive Motion</span>
                  </div>
                </button>
              )}

              {/* Frame → Slot & Motion Subject */}
              <button
                type="button"
                onClick={async () => {
                  const frame = await captureFrameFromVideo();
                  if (frame && handleUseAsMultiRefImage) {
                    handleUseAsMultiRefImage({ url: frame, type: 'image' });
                    setLightboxItem(null);
                  }
                }}
                className="col-span-1 flex items-center gap-2 p-2 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-[#D5FF40]/15 hover:border-[#D5FF40]/40 backdrop-blur-md text-white/80 hover:text-[#D5FF40] transition-all group cursor-pointer active:scale-95"
                title="Extract video frame screenshot and load into next Multi-Ref @image slot"
              >
                <Layers size={12} className="text-[#C0C2B8] group-hover:text-[#D5FF40] transition-colors shrink-0" />
                <div className="text-left font-sans">
                  <span className="text-[8.5px] font-black uppercase tracking-wider block leading-tight">Frame → Slot</span>
                  <span className="text-[6.5px] text-[#C0C2B8] block">Load to @image</span>
                </div>
              </button>

              {handleUseAsMotionSubject && (
                <button
                  type="button"
                  onClick={async () => {
                    const frame = await captureFrameFromVideo();
                    if (frame) {
                      await handleUseAsMotionSubject({ url: frame, type: 'image' });
                      setLightboxItem(null);
                    }
                  }}
                  className="col-span-1 flex items-center gap-2 p-2 rounded-lg border border-[#D5FF40]/20 bg-[#D5FF40]/5 hover:bg-[#D5FF40]/15 backdrop-blur-md text-[#D5FF40] transition-all group cursor-pointer active:scale-95"
                  title="Extract current frame and set as Motion Subject Image"
                >
                  <Sparkles size={12} className="text-[#D5FF40] group-hover:scale-110 transition-transform shrink-0" />
                  <div className="text-left font-sans">
                    <span className="text-[8.5px] font-black uppercase tracking-wider block leading-tight">Motion Subject</span>
                    <span className="text-[6.5px] text-[#D5FF40]/60 block">Extract Frame</span>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={handleAddPromptToStudio}
                className="col-span-2 flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-blue-500/15 hover:border-blue-500/40 backdrop-blur-md text-white/80 hover:text-white transition-all group cursor-pointer active:scale-95"
                title="Load this generation prompt into the Studio prompt input"
              >
                <Copy size={12} className="text-[#C0C2B8] group-hover:text-blue-400 transition-colors shrink-0" />
                <span className="text-[9px] font-bold uppercase tracking-wider font-sans">Copy Prompt to Studio</span>
              </button>

              {/* Send to Multi-Ref Video Slot (@video1..3) */}
              <div className="col-span-2 flex flex-col gap-1.5 p-2.5 rounded-xl border border-cyan-500/25 bg-cyan-500/5 backdrop-blur-md font-sans">
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-black uppercase text-cyan-300 flex items-center gap-1.5">
                    <Layers size={11} className="text-cyan-400" /> Send to Multi-Ref Video
                  </span>
                  <span className="text-[7.5px] font-mono text-cyan-400/60">Max 10s</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[0, 1, 2].map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={async () => {
                        if (handleUseAsMultiRefVideo) await handleUseAsMultiRefVideo(lightboxItem, slot);
                        setLightboxItem(null);
                      }}
                      className="py-1.5 px-2 rounded-lg bg-black/60 hover:bg-cyan-400 text-cyan-300 hover:text-black border border-cyan-400/30 text-[8.5px] font-mono font-bold transition-all text-center cursor-pointer shadow-sm active:scale-95"
                    >
                      @video{slot + 1}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* 7. IMAGE-SPECIFIC WORKFLOWS */}
          {lightboxItem.type === 'image' && (
            <>
              {!isAlreadyUpscaled && (
                <button
                  type="button"
                  onClick={() => handleUpscale(lightboxItem)}
                  disabled={upscalingItems[lightboxItem.id]}
                  className={cn(
                    "col-span-1 flex items-center gap-2 p-2.5 rounded-xl text-[8px] font-black uppercase border backdrop-blur-md transition-all cursor-pointer active:scale-95 shadow-sm font-sans",
                    upscalingItems[lightboxItem.id]
                      ? "bg-[#D5FF40]/20 border-[#D5FF40]/40 text-[#D5FF40] animate-pulse"
                      : "bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 border-[#D5FF40]/30 text-[#D5FF40] hover:text-white"
                  )}
                >
                  {upscalingItems[lightboxItem.id] ? (
                    <><Loader2 size={13} className="animate-spin text-[#D5FF40] shrink-0" /><span className="leading-tight">Refining...</span></>
                  ) : (
                    <>
                      <Zap size={13} className="fill-[#D5FF40] text-[#D5FF40] shrink-0" />
                      <div className="text-left font-sans">
                        <span className="block leading-tight">Upscale to HD</span>
                        <span className="text-[6.5px] text-[#D5FF40]/70 font-mono block">2 Shorts</span>
                      </div>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => handleGenerateAnglesGrid(lightboxItem)}
                className={cn(
                  "flex items-center gap-2 p-2.5 rounded-xl text-[8px] font-black uppercase bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 border border-[#D5FF40]/30 text-[#D5FF40] backdrop-blur-md transition-all cursor-pointer active:scale-95 shadow-sm font-sans",
                  isAlreadyUpscaled ? "col-span-2" : "col-span-1"
                )}
              >
                <Grid size={13} className="shrink-0" />
                <div className="text-left font-sans">
                  <span className="block leading-tight">9-Angles Sheet</span>
                  <span className="text-[6.5px] text-[#D5FF40]/70 block">Multi-View Grid</span>
                </div>
              </button>

              {/* Style Reference & Motion Subject */}
              <button
                type="button"
                onClick={handleUseAsStyleReference}
                className="col-span-1 flex items-center gap-2 p-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-[#D5FF40]/15 hover:border-[#D5FF40]/40 backdrop-blur-md text-white/80 hover:text-white transition-all group shadow-sm cursor-pointer active:scale-95"
                title="Use as Style Reference Image"
              >
                <ImageIcon size={13} className="text-[#D5FF40] group-hover:scale-110 transition-transform shrink-0" />
                <div className="text-left font-sans">
                  <span className="text-[8px] font-black uppercase tracking-wider block leading-tight">Style Ref</span>
                  <span className="text-[6.5px] text-[#C0C2B8] block">Visual Style</span>
                </div>
              </button>

              {handleUseAsMotionSubject && (
                <button
                  type="button"
                  onClick={async () => {
                    await handleUseAsMotionSubject(lightboxItem);
                    setLightboxItem(null);
                  }}
                  className="col-span-1 flex items-center gap-2 p-2.5 rounded-xl border border-[#D5FF40]/25 bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 backdrop-blur-md text-[#D5FF40] transition-all group cursor-pointer active:scale-95"
                  title="Set this image as the Motion Subject reference"
                >
                  <Sparkles size={13} className="text-[#D5FF40] group-hover:scale-110 transition-transform shrink-0" />
                  <div className="text-left font-sans">
                    <span className="text-[8px] font-black uppercase tracking-wider block leading-tight">Motion Subject</span>
                    <span className="text-[6.5px] text-[#D5FF40]/70 block">Animate Image</span>
                  </div>
                </button>
              )}

              {/* Copy Prompt */}
              <button
                type="button"
                onClick={handleAddPromptToStudio}
                className="col-span-2 flex items-center justify-center gap-2 p-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-blue-500/15 hover:border-blue-500/40 backdrop-blur-md text-white/80 hover:text-white transition-all group cursor-pointer active:scale-95 font-sans"
                title="Load this generation prompt into the Studio prompt input"
              >
                <Copy size={12} className="text-[#C0C2B8] group-hover:text-blue-400 transition-colors" />
                <span className="text-[8px] font-black uppercase tracking-wider">Copy Prompt to Studio</span>
              </button>

              {/* Send Image to Multi-Ref Image Slot (@image1..4) */}
              <div className="col-span-2 flex flex-col gap-1.5 p-2.5 rounded-xl border border-[#D5FF40]/25 bg-[#D5FF40]/5 backdrop-blur-md font-sans">
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-black uppercase text-[#D5FF40] flex items-center gap-1.5">
                    <Layers size={11} className="text-[#D5FF40]" /> Send to Multi-Ref Image
                  </span>
                  <span className="text-[7.5px] font-mono text-[#C0C2B8]">Pick slot</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[0, 1, 2, 3].map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        if (handleUseAsMultiRefImage) handleUseAsMultiRefImage(lightboxItem, slot);
                        setLightboxItem(null);
                      }}
                      className="py-1.5 px-2 rounded-lg bg-black/60 hover:bg-[#D5FF40] text-[#D5FF40] hover:text-black border border-[#D5FF40]/30 text-[8.5px] font-mono font-bold transition-all text-center cursor-pointer shadow-sm active:scale-95"
                    >
                      @image{slot + 1}
                    </button>
                  ))}
                </div>
              </div>

              {/* Production Suites */}
              <div className="col-span-2 grid grid-cols-3 gap-1.5 mt-0.5 font-sans">
                <button
                  type="button"
                  onClick={() => setShowStoryboard(true)}
                  className="flex flex-col items-center justify-center p-2.5 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-emerald-500/15 hover:border-emerald-500/40 backdrop-blur-md text-emerald-400/80 hover:text-emerald-300 transition-all group cursor-pointer active:scale-95"
                >
                  <Film size={14} className="mb-1 text-emerald-400 group-hover:scale-110 transition-transform" />
                  <span className="text-[7px] font-black uppercase text-center leading-tight">Storyboard</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setStoryEditInstruction(''); setShowEditStoryModal(true); }}
                  className="flex flex-col items-center justify-center p-2.5 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-[#D5FF40]/15 hover:border-[#D5FF40]/40 backdrop-blur-md text-[#D5FF40]/80 hover:text-[#D5FF40] transition-all group cursor-pointer active:scale-95"
                >
                  <Palette size={14} className="mb-1 text-[#D5FF40] group-hover:scale-110 transition-transform" />
                  <span className="text-[7px] font-black uppercase text-center leading-tight">Narrative Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowInpaint(true)}
                  className="flex flex-col items-center justify-center p-2.5 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-purple-500/15 hover:border-purple-500/40 backdrop-blur-md text-purple-400/80 hover:text-purple-300 transition-all group cursor-pointer active:scale-95"
                >
                  <Pencil size={14} className="mb-1 text-purple-400 group-hover:scale-110 transition-transform" />
                  <span className="text-[7px] font-black uppercase text-center leading-tight">Brush Editor</span>
                </button>
              </div>
            </>
          )}

          {/* 8. UNIVERSAL PROJECT BOX QUICK SAVER */}
          <div className="col-span-2 p-2.5 rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-cyan-950/40 via-cyan-900/20 to-cyan-950/40 backdrop-blur-md flex flex-col gap-2 shadow-[0_0_20px_rgba(6,182,212,0.12)] font-sans">
            <div className="flex items-center justify-between">
              <span className="text-[8px] font-black uppercase text-cyan-300 flex items-center gap-1.5">
                <FolderOpen size={12} className="text-cyan-400" /> Save to Project Box
              </span>
              <button
                type="button"
                onClick={() => {
                  useAppStore.getState().openProjectVault();
                  setLightboxItem(null);
                }}
                className="text-[7.5px] text-cyan-400 hover:text-cyan-200 underline font-mono cursor-pointer transition-colors"
              >
                Open Box ↗
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: 'Char', cat: 'character' },
                { label: 'Prop', cat: 'prop' },
                { label: 'Loc', cat: 'location' },
                { label: 'Wardrobe', cat: 'wardrobe' }
              ].map(({ label, cat }) => (
                <button
                  key={cat}
                  type="button"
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
                  className="py-1.5 px-2 rounded-lg bg-black/60 hover:bg-cyan-400 text-cyan-300 hover:text-black border border-cyan-500/30 hover:border-cyan-300 text-[8px] font-black uppercase transition-all text-center cursor-pointer active:scale-95 shadow-sm font-sans"
                >
                  +{label}
                </button>
              ))}
            </div>
          </div>

          {/* 9. BOTTOM UTILITIES (MOBILE GALLERY SAVE / DOWNLOAD & DELETE) */}
          <div className="col-span-2 space-y-1.5 mt-1 pt-2 border-t border-white/10 font-sans">
            <div className="grid grid-cols-2 gap-2">
              {galleryShare.isMobile && galleryShare.canShareFiles ? (
                <button
                  type="button"
                  onClick={() => galleryShare.saveToGallery()}
                  disabled={galleryShare.isSharing}
                  className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl text-[9px] font-black uppercase tracking-wider bg-[#c8f135] hover:bg-[#d6f556] text-black transition-all cursor-pointer active:scale-95 shadow-sm disabled:opacity-70"
                  title={galleryShare.hint}
                >
                  {galleryShare.isSharing || galleryShare.isPreparing ? (
                    <Loader2 size={12} className="animate-spin shrink-0" />
                  ) : (
                    <Share2 size={12} className="shrink-0" />
                  )}
                  <span className="truncate">
                    {galleryShare.isSharing ? 'Opening...' : 'Save to Gallery'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleDownload(resolveUrl(lightboxItem.url), lightboxItem.type, lightboxItem.id)}
                  className="flex items-center justify-center gap-2 p-2.5 rounded-xl text-[8px] font-black uppercase tracking-widest bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 backdrop-blur-md text-white/90 hover:text-white transition-all cursor-pointer active:scale-95 shadow-sm"
                  title="Direct download to your computer or phone"
                >
                  <Download size={12} /> Download
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  handleDeleteItem(lightboxItem.id, e);
                  setLightboxItem(null);
                }}
                className="flex items-center justify-center gap-2 p-2.5 rounded-xl text-[8px] font-black uppercase tracking-widest bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 backdrop-blur-md text-red-400 hover:text-red-300 transition-all cursor-pointer active:scale-95 shadow-sm"
                title="Delete asset from gallery"
              >
                <Trash2 size={12} /> Delete
              </button>
            </div>
            {galleryShare.feedback && (
              <p className="text-[10px] text-[#c8f135] text-center font-medium leading-snug px-1">
                {galleryShare.feedback}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
