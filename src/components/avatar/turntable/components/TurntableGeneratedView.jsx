import React from 'react';
import {
  Maximize2,
  Wand2,
  ShieldCheck,
  CheckCircle2,
  Loader2,
  History,
  Download,
} from 'lucide-react';
import { resolveUrl } from '../../../../config/apiConfig';

export default function TurntableGeneratedView({
  generatedImage,
  activeMode,
  tilt,
  setIsExpanded,
  setInpaintOpen,
  saveToGallery,
  saving,
  savedOk,
  onOpenGallery,
  galleryLength,
  downloadImage,
}) {
  return (
    <div className="z-20 w-full max-w-4xl flex flex-col items-center gap-3 font-['Poppins',sans-serif]">
      {/* Holographic Frame with Mouse 3D Tilt */}
      <div 
        className="relative w-full max-h-[58vh] rounded-2xl overflow-hidden border-2 border-[#D5FF40]/40 shadow-[0_20px_70px_rgba(213,255,64,0.15)] bg-black/90 group flex items-center justify-center transition-transform duration-200 ease-out"
        style={{
          transform: `rotateX(${tilt.y}deg) rotateY(${tilt.x}deg)`,
          transformStyle: 'preserve-3d'
        }}
      >
        {/* Laser Scanning Line Sweep effect */}
        <div 
          className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-[#D5FF40] to-transparent pointer-events-none opacity-40 shadow-[0_0_15px_#D5FF40]"
          style={{
            animation: 'scanSweep 4s ease-in-out infinite'
          }}
        />

        <img
          src={resolveUrl(generatedImage)}
          alt={
            activeMode === 'location'
              ? 'Synthesized Cinematic Location'
              : activeMode === 'prop'
              ? 'Synthesized Studio Prop'
              : 'Synthesized Character Sheet'
          }
          className="max-w-full max-h-[58vh] w-auto h-auto object-contain object-center transition-transform duration-700 group-hover:scale-[1.01]"
        />

        {/* Tag overlay */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-black/80 backdrop-blur-md border border-white/10 px-2.5 py-1 rounded-lg">
          <div className="w-1.5 h-1.5 rounded-full bg-[#D5FF40] shadow-[0_0_8px_#D5FF40]" />
          <span className="text-[8px] font-black uppercase tracking-wider text-white">
            {activeMode === 'location'
              ? 'Cinematic Location Establishing Shot'
              : activeMode === 'prop'
              ? 'Isolated Studio Prop'
              : '3-Panel Character Sheet'}
          </span>
        </div>

        {/* Fullscreen Button */}
        <button
          type="button"
          onClick={() => setIsExpanded(true)}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/80 hover:bg-[#D5FF40] text-white hover:text-black hover:scale-110 active:scale-95 transition-all flex items-center justify-center border border-white/20 shadow-xl cursor-pointer"
          title="Expand View"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Quick Action Toolbar */}
      <div className="w-full max-w-2xl flex items-center gap-2">
        <button
          type="button"
          onClick={() => setIsExpanded(true)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-white/10 bg-black/60 hover:bg-white/10 text-white text-[10px] font-black uppercase tracking-wider transition-all active:scale-95 shadow-lg cursor-pointer"
        >
          <Maximize2 className="w-3 h-3 text-[#D5FF40]" />
          <span>Full View</span>
        </button>

        <button
          type="button"
          onClick={() => setInpaintOpen(true)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-purple-500/30 bg-purple-950/20 hover:bg-purple-900/40 text-purple-200 text-[10px] font-black uppercase tracking-wider transition-all active:scale-95 shadow-lg cursor-pointer"
        >
          <Wand2 className="w-3 h-3 text-purple-400" />
          <span>Brush Inpaint</span>
        </button>

        {/* Save Location / Save Prop / Save Sheet */}
        <button
          type="button"
          onClick={saveToGallery}
          disabled={saving || savedOk}
          className={`flex-[1.2] flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border transition-all text-[10px] font-black uppercase tracking-wider active:scale-95 shadow-lg cursor-pointer ${
            savedOk
              ? 'border-[#D5FF40] bg-[#D5FF40]/20 text-[#D5FF40]'
              : 'border-[#D5FF40]/40 bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 text-[#D5FF40]'
          }`}
        >
          {saving ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : savedOk ? (
            <CheckCircle2 className="w-3 h-3 text-[#D5FF40]" />
          ) : (
            <ShieldCheck className="w-3 h-3 text-[#D5FF40]" />
          )}
          <span>
            {savedOk
              ? 'Saved!'
              : activeMode === 'location'
              ? 'Save Location'
              : activeMode === 'prop'
              ? 'Save Prop'
              : 'Save Sheet'}
          </span>
        </button>

        {/* History Button right near Save button */}
        {onOpenGallery && (
          <button
            type="button"
            onClick={onOpenGallery}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-xl border border-[#D5FF40]/40 hover:border-[#D5FF40] bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 text-[#D5FF40] text-[10px] font-black uppercase tracking-wider transition-all active:scale-95 shadow-[0_0_15px_rgba(213,255,64,0.12)] cursor-pointer group"
            title="View History and Past Generations"
          >
            <History className="w-3.5 h-3.5 text-[#D5FF40] group-hover:rotate-[-30deg] transition-transform" />
            <span>History ({galleryLength || 0})</span>
          </button>
        )}

        <button
          type="button"
          onClick={downloadImage}
          className="flex items-center justify-center p-2.5 rounded-xl border border-white/10 bg-black/60 hover:bg-white/10 text-white hover:text-[#D5FF40] transition-all active:scale-95 shadow-lg cursor-pointer"
          title={
            activeMode === 'location'
              ? 'Download Location PNG'
              : activeMode === 'prop'
              ? 'Download Prop PNG'
              : 'Download Sheet PNG'
          }
        >
          <Download className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

