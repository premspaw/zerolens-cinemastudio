import React from 'react';
import { motion } from 'motion/react';
import { Camera, User, Package, MapPin, X, Search, Loader2, Sparkles, ChevronDown } from 'lucide-react';
import { useUGC } from '../../context/UGCContext';
import { resolveUrl } from '../../../../config/apiConfig';

export function TalkingHeadTabSidebar() {
  const {
    getImageCost,
    thPersonImg,
    setThPersonImg,
    thProductImg,
    setThProductImg,
    thLocationImg,
    setThLocationImg,
    analyzeProduct,
    isAnalyzing,
    productAnalysis,
    thAnimation,
    setThAnimation
  } = useUGC();

  return (
    <div className="space-y-4 font-sans">
      <div className="flex items-center justify-between w-full">
        <h2 className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] flex items-center gap-2">
          <Camera size={12} className="text-[#D5FF40]" /> Reference Assets
        </h2>
        <span className="text-[8px] font-black text-[#D5FF40] bg-[#D5FF40]/10 px-1.5 py-0.5 rounded border border-[#D5FF40]/20 uppercase tracking-widest font-mono">
          ⚡ {getImageCost()}
        </span>
      </div>

      {/* 3-slot grid: Person / Product / Stage */}
      <div className="grid grid-cols-3 gap-2">
        {/* Person */}
        <div className="space-y-1">
          <div className="relative group aspect-square bg-[#0C0C0E] border border-white/10 rounded-xl overflow-hidden cursor-pointer hover:border-[#D5FF40]/50 transition-colors flex items-center justify-center">
            <input
              type="file"
              accept="image/*"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                const f = e.target.files?.[0];
                if (f) setThPersonImg({ file: f, url: URL.createObjectURL(f) });
              }}
              className="absolute inset-0 opacity-0 cursor-pointer z-10"
            />
            {thPersonImg ? (
              <>
                <img src={resolveUrl(thPersonImg.url)} alt="Person" className="w-full h-full object-cover transition-opacity duration-200 group-hover:opacity-0" />
                <button
                  onClick={ev => { ev.stopPropagation(); setThPersonImg(null); }}
                  className="absolute inset-0 z-20 flex items-center justify-center bg-black/90 text-red-500 hover:text-red-400 transition-all opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto cursor-pointer"
                >
                  <X size={18} strokeWidth={2} />
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1 text-[#C0C2B8]/40 group-hover:text-[#D5FF40] transition-colors">
                <User size={18} strokeWidth={1.5} />
              </div>
            )}
          </div>
          <p className="text-[7px] text-center font-black text-[#C0C2B8]/50 uppercase tracking-widest">Person</p>
        </div>

        {/* Product */}
        <div className="space-y-1">
          <div className="relative group aspect-square bg-[#0C0C0E] border border-white/10 rounded-xl overflow-hidden cursor-pointer hover:border-[#D5FF40]/50 transition-colors flex items-center justify-center">
            <input
              type="file"
              accept="image/*"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                const f = e.target.files?.[0];
                if (f) setThProductImg({ file: f, url: URL.createObjectURL(f) });
              }}
              className="absolute inset-0 opacity-0 cursor-pointer z-10"
            />
            {thProductImg ? (
              <>
                <img src={resolveUrl(thProductImg.url)} alt="Product" className="w-full h-full object-cover transition-opacity duration-200 group-hover:opacity-0" />
                <button
                  onClick={ev => { ev.stopPropagation(); setThProductImg(null); }}
                  className="absolute inset-0 z-20 flex items-center justify-center bg-black/90 text-red-500 hover:text-red-400 transition-all opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto cursor-pointer"
                >
                  <X size={18} strokeWidth={2} />
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1 text-[#C0C2B8]/40 group-hover:text-[#D5FF40] transition-colors">
                <Package size={18} strokeWidth={1.5} />
              </div>
            )}
          </div>
          <p className="text-[7px] text-center font-black text-[#C0C2B8]/50 uppercase tracking-widest">Product</p>
        </div>

        {/* Location */}
        <div className="space-y-1">
          <div className="relative group aspect-square bg-[#0C0C0E] border border-white/10 rounded-xl overflow-hidden cursor-pointer hover:border-[#D5FF40]/50 transition-colors flex items-center justify-center">
            <input
              type="file"
              accept="image/*"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                const f = e.target.files?.[0];
                if (f) setThLocationImg({ file: f, url: URL.createObjectURL(f) });
              }}
              className="absolute inset-0 opacity-0 cursor-pointer z-10"
            />
            {thLocationImg ? (
              <>
                <img src={resolveUrl(thLocationImg.url)} alt="Location" className="w-full h-full object-cover transition-opacity duration-200 group-hover:opacity-0" />
                <button
                  onClick={ev => { ev.stopPropagation(); setThLocationImg(null); }}
                  className="absolute inset-0 z-20 flex items-center justify-center bg-black/90 text-red-500 hover:text-red-400 transition-all opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto cursor-pointer"
                >
                  <X size={18} strokeWidth={2} />
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1 text-[#C0C2B8]/40 group-hover:text-[#D5FF40] transition-colors">
                <MapPin size={18} strokeWidth={1.5} />
              </div>
            )}
          </div>
          <p className="text-[7px] text-center font-black text-[#C0C2B8]/50 uppercase tracking-widest">Stage</p>
        </div>
      </div>

      {/* Product Scan */}
      <section className="space-y-3 border-t border-white/10 pt-4">
        <h2 className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] flex items-center gap-1.5">
          <Search size={10} className="text-[#D5FF40]" /> Product Scan
        </h2>
        <button
          onClick={() => void analyzeProduct()}
          disabled={isAnalyzing || !thProductImg}
          className={`w-full py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 cursor-pointer ${
            isAnalyzing ? 'bg-white/5 text-white/20 cursor-not-allowed' :
            !thProductImg ? 'bg-white/5 text-white/10 cursor-not-allowed border border-white/5' :
            'bg-[#D5FF40]/15 border border-[#D5FF40]/30 text-[#D5FF40] hover:bg-[#D5FF40] hover:text-black'
          }`}
        >
          {isAnalyzing ? <><Loader2 size={10} className="animate-spin" /> Scanning…</> : <><Search size={10} /> {productAnalysis ? 'Re-Scan Product' : 'Scan Product'}</>}
        </button>
        {productAnalysis && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
            {productAnalysis.productName && <p className="text-[10px] font-black text-white tracking-wide leading-tight">{productAnalysis.productName}</p>}
            {productAnalysis.description && <p className="text-[8px] text-[#C0C2B8]/60 font-mono leading-relaxed line-clamp-4">{productAnalysis.description}</p>}
            {Array.isArray(productAnalysis.keyBenefits) && productAnalysis.keyBenefits.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {(productAnalysis.keyBenefits as string[]).slice(0, 4).map((b: string, i: number) => (
                  <span key={i} className="px-1.5 py-0.5 rounded-md bg-[#D5FF40]/10 border border-[#D5FF40]/20 text-[7px] font-black text-[#D5FF40] uppercase tracking-widest">{b}</span>
                ))}
              </div>
            )}
          </motion.div>
        )}
        {!thProductImg && <p className="text-[7px] text-[#C0C2B8]/40 font-mono uppercase tracking-widest text-center">Upload a product image first</p>}
      </section>

      {/* Animations */}
      <section className="space-y-3 border-t border-white/10 pt-4">
        <h2 className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] flex items-center gap-1.5">
          <Sparkles size={10} className="text-[#D5FF40]" /> Motion &amp; Animations
        </h2>
        <div className="relative">
          <select
            value={thAnimation || 'none'}
            onChange={(e) => setThAnimation(e.target.value)}
            className="w-full appearance-none bg-[#0C0C0E] border border-white/10 rounded-xl pl-3 pr-8 py-2 text-[10px] font-mono text-white/80 focus:outline-none focus:border-[#D5FF40]/50 transition-colors cursor-pointer"
          >
            <option value="none">No Additional Animations</option>
            <option value="auto">Auto-Animation (Context-Aware)</option>
            <option value="screen_effects">Screen Effects</option>
            <option value="dynamic_frames">Dynamic Frames</option>
            <option value="focus_effects">Focus Effects</option>
            <option value="character_animations">Character Animations</option>
            <option value="popup_cards">Pop-up Cards</option>
            <option value="comparison_split">Comparison Split</option>
            <option value="infographic_cards">Infographic Cards</option>
            <option value="cta_animations">CTA Animations</option>
            <option value="background_motion">Background Motion</option>
            <option value="motion_shapes">Motion Shapes</option>
            <option value="camera_graphics">Camera Graphics</option>
            <option value="statics_animation">Statics Animation</option>
            <option value="social_proof">Social Proof</option>
            <option value="ui_overlays">UI Overlays</option>
          </select>
          <ChevronDown size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 pointer-events-none" />
        </div>
        <p className="text-[7px] text-[#C0C2B8]/40 font-mono uppercase tracking-widest text-center">Applies script-aware motion graphics</p>
      </section>
    </div>
  );
}

