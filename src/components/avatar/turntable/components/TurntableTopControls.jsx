import React from 'react';
import {
  RefreshCw,
  Layers,
  LayoutGrid,
  Monitor,
  Images,
  History,
} from 'lucide-react';

export default function TurntableTopControls({
  generatedImage,
  onBackToStage,
  stageView,
  setStageView,
  orbitSource,
  setOrbitSource,
  userGalleryCount,
  galleryLength,
  onOpenGallery,
}) {
  return (
    <div className="absolute top-3 right-3 z-30 flex items-center gap-2 font-['Poppins',sans-serif]">
      {generatedImage ? (
        <button
          type="button"
          onClick={onBackToStage}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/10 hover:border-white/20 bg-black/70 hover:bg-white/10 text-[9px] font-black uppercase tracking-wider text-white/80 hover:text-white transition-all shadow-md cursor-pointer"
        >
          <RefreshCw className="w-3 h-3 text-[#D5FF40]" />
          <span>Back to Stage</span>
        </button>
      ) : (
        <>
          {/* Gallery View Mode Switcher: 3D Spatial Deck | Cinema Wall | Spotlight */}
          <div className="flex items-center bg-black/80 border border-white/15 rounded-xl p-0.5 gap-0.5 shadow-lg backdrop-blur-md">
            <button
              type="button"
              onClick={() => setStageView('spatial')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                stageView === 'spatial'
                  ? 'bg-[#D5FF40] text-black shadow-[0_0_12px_rgba(213,255,64,0.3)]'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
              title="3D Spatial Horizon Deck"
            >
              <Layers className="w-3 h-3" />
              <span>3D Deck</span>
            </button>

            <button
              type="button"
              onClick={() => setStageView('wall')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                stageView === 'wall'
                  ? 'bg-[#D5FF40] text-black shadow-[0_0_12px_rgba(213,255,64,0.3)]'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
              title="Cinema Lightbox Wall"
            >
              <LayoutGrid className="w-3 h-3" />
              <span>Cinema Wall</span>
            </button>

            <button
              type="button"
              onClick={() => setStageView('spotlight')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                stageView === 'spotlight'
                  ? 'bg-[#D5FF40] text-black shadow-[0_0_12px_rgba(213,255,64,0.3)]'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
              title="Virtual Soundstage Spotlight"
            >
              <Monitor className="w-3 h-3" />
              <span>Spotlight</span>
            </button>
          </div>

          {/* Source Toggle: My Creations vs Samples */}
          {userGalleryCount > 0 && (
            <div className="flex items-center bg-black/80 border border-[#D5FF40]/30 rounded-xl p-0.5 gap-0.5 shadow-lg backdrop-blur-md">
              <button
                type="button"
                onClick={() => setOrbitSource('gallery')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                  orbitSource === 'gallery'
                    ? 'bg-[#D5FF40] text-black shadow-[0_0_12px_rgba(213,255,64,0.3)]'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
                title="View Your Generated Creations"
              >
                <Images className="w-2.5 h-2.5" />
                <span>Creations ({userGalleryCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setOrbitSource('samples')}
                className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                  orbitSource === 'samples'
                    ? 'bg-[#D5FF40] text-black shadow-[0_0_12px_rgba(213,255,64,0.3)]'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
                title="View Showcase Samples"
              >
                <span>Samples</span>
              </button>
            </div>
          )}
        </>
      )}

      {/* Quick History Button in Floating Viewport */}
      {onOpenGallery && (
        <button
          type="button"
          onClick={onOpenGallery}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#D5FF40]/40 hover:border-[#D5FF40] bg-black/70 hover:bg-[#D5FF40]/15 text-[#D5FF40] text-[9px] font-black uppercase tracking-wider transition-all shadow-md cursor-pointer group"
          title="Open Generation History Drawer"
        >
          <History className="w-3 h-3 text-[#D5FF40] group-hover:rotate-[-30deg] transition-transform" />
          <span>History</span>
          {galleryLength > 0 && (
            <span className="text-[8.5px] font-mono px-1.5 py-0.2 rounded-full bg-[#D5FF40] text-black font-black">
              {galleryLength}
            </span>
          )}
        </button>
      )}
    </div>
  );
}

