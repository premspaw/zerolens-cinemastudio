import React from 'react';
import {
  VideoCamera,
  Play,
  Pause,
  DownloadSimple,
  Trash,
  ArrowsClockwise,
  Lightning,
  Sparkle,
  SlidersHorizontal,
  FilmSlate,
  Image as ImageIcon,
  User,
  UserFocus,
  Cube,
  Copy,
  Clock,
  CaretLeft,
  CaretRight,
  Package,
} from '@phosphor-icons/react';
import { cn } from '../../../lib/utils';
import { getMediaPreviewUrl } from '../remixConstants';

export function RemixViewportGallery({ studio }) {
  const {
    isMobile,
    mobileTab,
    setMobileTab,
    isGenerating,
    generationProgress,
    statusMessage,
    isInfluencerMode,
    isSwapMode,
    generatedResult,
    setGeneratedResult,
    setShowLightbox,
    handleCopyLink,
    copiedUrl,
    handleDownloadMedia,
    isDownloading,
    historyList,
    filteredHistory,
    historyFilter,
    setHistoryFilter,
    scrollGallery,
    galleryScrollRef,
    handleDeleteHistoryItem,
  } = studio;

  return (
        <div className={cn(
          "flex-1 flex-col min-h-0 bg-[#07080c] overflow-y-auto custom-scrollbar p-3 sm:p-4 space-y-3 pb-28 lg:pb-4 relative",
          isMobile ? (mobileTab === 'gallery' ? "flex flex-1 w-full h-full min-h-0" : "hidden") : "flex"
        )}>
          
          {/* Mobile Back to Controls Bar */}
          <div className="flex lg:hidden items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileTab('controls')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] text-[11.5px] font-extrabold shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06] active:translate-y-[2px] transition-all cursor-pointer"
            >
              <span>← Controls</span>
            </button>
            <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
              {historyList.length} {historyList.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          {/* Main Display Stage (Compact preview area) */}
          <div className="w-full h-[280px] sm:h-[360px] shrink-0 rounded-2xl border border-white/10 bg-black/90 backdrop-blur-xl relative overflow-hidden flex items-center justify-center shadow-2xl">
            
            {isGenerating ? (
              <div className="flex flex-col items-center gap-4 text-center p-6 z-10">
                <div className="relative w-20 h-20">
                  <div className="absolute inset-0 rounded-full border-4 border-white/10" />
                  <div className="absolute inset-0 rounded-full border-4 border-[#D4FF00] border-t-transparent animate-spin" />
                  <div className="absolute inset-0 flex items-center justify-center text-sm font-black text-[#D4FF00]">
                    {generationProgress}%
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">{statusMessage}</h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    {isInfluencerMode
                      ? 'Generating 2K 16:9 character sheet with close-up portrait & full-body view...'
                      : isSwapMode 
                      ? 'Replacing object geometry while preserving lighting & reflections...' 
                      : 'Preserving actor motion, camera trajectory, and frame timing...'}
                  </p>
                </div>
              </div>
            ) : generatedResult ? (
              <div className="relative w-full h-full flex flex-col items-center justify-center p-2">
                {generatedResult.type === 'image' || generatedResult.mode === 'ai-influencer' ? (
                  <img
                    src={getMediaPreviewUrl(generatedResult.url, true)}
                    alt="Character Sheet"
                    onClick={() => setShowLightbox(true)}
                    onError={(e) => {
                      if (!e.currentTarget.src.includes('/api/proxy-image')) {
                        e.currentTarget.src = `/api/proxy-image?url=${encodeURIComponent(generatedResult.url)}&as=image`;
                      }
                    }}
                    className="w-full h-full object-contain max-h-[260px] sm:max-h-[340px] rounded-xl shadow-2xl cursor-zoom-in"
                  />
                ) : (
                  <video
                    src={generatedResult.url}
                    className="w-full h-full object-contain max-h-[260px] sm:max-h-[340px] rounded-xl shadow-2xl"
                    controls
                    autoPlay
                    playsInline
                    loop
                  />
                )}
                
                {/* Overlay Action Bar */}
                <div className="absolute top-2 right-2 sm:top-4 sm:right-4 flex items-center gap-1.5 sm:gap-2 z-10">
                  <button
                    type="button"
                    onClick={() => handleCopyLink(generatedResult.url)}
                    className="p-1.5 sm:p-2 rounded-xl bg-black/70 backdrop-blur-md border border-white/20 text-white hover:bg-white/20 transition-all flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-semibold"
                  >
                    <Copy size={14} />
                    <span>{copiedUrl ? 'Copied!' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadMedia(generatedResult.url, generatedResult.type, generatedResult.mode)}
                    disabled={isDownloading}
                    className="p-1.5 sm:p-2 rounded-xl bg-[#D4FF00] text-black font-bold hover:bg-[#bce400] transition-all flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs cursor-pointer active:scale-95 disabled:opacity-50 shadow-lg"
                    title="Download directly to your computer or phone"
                  >
                    <DownloadSimple size={14} weight="bold" className={isDownloading ? "animate-bounce" : ""} />
                    <span>{isDownloading ? 'Downloading...' : 'Download'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 text-center p-6 text-zinc-500 max-w-md">
                <div className="w-14 h-14 rounded-2xl bg-white/[0.02] border border-white/5 flex items-center justify-center text-zinc-600">
                  {isInfluencerMode ? (
                    <UserFocus size={28} className="text-[#D4FF00]" />
                  ) : isSwapMode ? (
                    <Cube size={28} />
                  ) : (
                    <FilmSlate size={28} />
                  )}
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-zinc-300 uppercase tracking-wider">
                    Ready for {isInfluencerMode ? 'AI Influencer Character Creation' : isSwapMode ? 'Object Swap Synthesis' : 'Motion Transfer Synthesis'}
                  </h3>
                  <p className="text-xs text-zinc-500 mt-1.5 leading-relaxed">
                    {isInfluencerMode
                      ? 'Customize your character appearance, upload identity or item references, and click Generate to produce a 2K character reference sheet.'
                      : isSwapMode 
                      ? 'Upload your scene video on the left, add reference images of your desired replacement object, and click Generate.' 
                      : 'Upload your source video on the left, add reference images of your desired character or style, and click Generate.'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Persistent Studio Gallery History */}
          {historyList.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-white/10 pb-2">
                <div className="flex items-center gap-2">
                  <Clock size={16} className="text-[#D4FF00]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                    Remix Studio Gallery ({filteredHistory.length})
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  {/* Filter Pills */}
                  <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'ai-influencer', label: 'Influencers' },
                      { id: 'motion-transfer', label: 'Motion' },
                      { id: 'object-swap', label: 'Object Swap' },
                    ].map(f => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setHistoryFilter(f.id)}
                        className={`px-2 py-0.5 rounded-lg text-[9.5px] font-bold transition-all ${
                          historyFilter === f.id
                            ? 'bg-[#D4FF00] text-black shadow-sm'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* Left / Right Swipe Carousel Controls */}
                  <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
                    <button
                      type="button"
                      onClick={() => scrollGallery('left')}
                      className="p-1 rounded-lg hover:bg-white/10 text-zinc-300 hover:text-white transition-colors"
                      title="Swipe left"
                    >
                      <CaretLeft size={13} weight="bold" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollGallery('right')}
                      className="p-1 rounded-lg hover:bg-white/10 text-zinc-300 hover:text-white transition-colors"
                      title="Swipe right"
                    >
                      <CaretRight size={13} weight="bold" />
                    </button>
                  </div>
                </div>
              </div>

              {/* 90-Day Retention Notice */}
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px] mb-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-2 w-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
                  <span>
                    <strong className="text-amber-200">Storage Retention Notice:</strong> Generated videos and images are retained in studio for <strong>90 days</strong> before automatic cleanup. Please download your creations to your device. (Reminders appear 15 days before expiration).
                  </span>
                </div>
              </div>

              {/* Horizontal Swipeable Carousel (Scroll to Right) */}
              <div 
                ref={galleryScrollRef}
                className="flex items-stretch gap-3 overflow-x-auto custom-scrollbar pb-3 pt-1 scroll-smooth snap-x select-none"
              >
                {filteredHistory.map((item, idx) => (
                  <div
                    key={item.id ? `remix-hist-${item.id}` : `remix-hist-idx-${idx}`}
                    onClick={() => setGeneratedResult(item)}
                    className={`w-48 sm:w-56 shrink-0 snap-start group relative rounded-2xl border bg-white/[0.02] p-2.5 cursor-pointer transition-all overflow-hidden ${
                      generatedResult?.id === item.id 
                        ? 'border-[#D4FF00] shadow-[0_0_15px_rgba(212,255,0,0.2)]' 
                        : 'border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className="w-full h-28 rounded-xl bg-black overflow-hidden relative">
                      {item.type === 'image' || item.mode === 'ai-influencer' ? (
                        <img
                          src={getMediaPreviewUrl(item.url, true)}
                          alt="Generation"
                          onError={(e) => {
                            if (!e.currentTarget.src.includes('/api/proxy-image')) {
                              e.currentTarget.src = `/api/proxy-image?url=${encodeURIComponent(item.url)}&as=image`;
                            }
                          }}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <video 
                          src={item.url ? (item.url.includes('#') ? item.url : `${item.url}#t=0.001`) : ''} 
                          className="w-full h-full object-cover" 
                          muted 
                          playsInline 
                          preload="metadata"
                          onLoadedMetadata={(e) => {
                            try {
                              if (e.currentTarget.currentTime === 0) e.currentTarget.currentTime = 0.001;
                            } catch (_) {
                              /* ignore seek error */
                            }
                          }}
                        />
                      )}
                      
                      {/* Play overlay ONLY for videos (Motion Remix / Object Swap), NOT for AI Influencer or images */}
                      {item.type === 'video' && item.mode !== 'ai-influencer' ? (
                        <div className="absolute inset-0 bg-black/30 group-hover:opacity-0 transition-opacity flex items-center justify-center pointer-events-none">
                          <div className="w-8 h-8 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center border border-white/20">
                            <Play size={14} className="text-white fill-white ml-0.5" />
                          </div>
                        </div>
                      ) : (
                        <div className="absolute inset-0 bg-black/20 group-hover:opacity-0 transition-opacity flex items-center justify-center pointer-events-none">
                          <div className="w-7 h-7 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center border border-white/10 opacity-70 group-hover:opacity-0 transition-opacity">
                            <ImageIcon size={14} className="text-[#D4FF00]" />
                          </div>
                        </div>
                      )}

                      <div className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${
                        item.mode === 'ai-influencer' 
                          ? 'bg-[#D4FF00] text-black' 
                          : item.mode === 'object-swap' 
                          ? 'bg-cyan-400 text-black' 
                          : 'bg-purple-400 text-black'
                      }`}>
                        {item.mode === 'ai-influencer' ? 'Influencer' : item.mode === 'object-swap' ? 'Swap' : 'Remix'}
                      </div>

                      {/* Card Actions (Direct Download & Delete) */}
                      <div className="absolute top-1.5 right-1.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownloadMedia(item.url, item.type, item.mode);
                          }}
                          className="p-1 rounded bg-black/70 hover:bg-[#D4FF00] hover:text-black text-white transition-colors cursor-pointer"
                          title="Download directly to your device"
                        >
                          <DownloadSimple size={11} weight="bold" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteHistoryItem(item, e)}
                          className="p-1 rounded bg-red-500/80 hover:bg-red-500 text-white transition-colors cursor-pointer"
                          title="Delete from studio gallery"
                        >
                          <Trash size={11} />
                        </button>
                      </div>
                    </div>

                    <div className="p-1 mt-1">
                      <p className="text-[11px] text-zinc-200 truncate font-medium">{item.prompt}</p>
                      <div className="flex items-center justify-between text-[9px] text-zinc-500 mt-0.5">
                        <span>{item.createdAt}</span>
                        <span className="font-bold text-[#D4FF00]">{item.resolution || '2K Sheet'}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Mobile Floating "Remix Controls" Action Button */}
          {isMobile && mobileTab === 'gallery' && (
            <button
              type="button"
              onClick={() => setMobileTab('controls')}
              className="lg:hidden fixed bottom-24 right-4 z-40 px-4 py-2.5 rounded-full bg-[#D4FF00] text-black font-black text-xs uppercase tracking-wider shadow-[0_0_25px_rgba(212,255,0,0.5)] border border-[#D4FF00] flex items-center gap-2 active:scale-95 transition-all cursor-pointer"
            >
              <SlidersHorizontal size={14} weight="bold" />
              <span>Remix Controls</span>
            </button>
          )}
        </div>
  );
}
