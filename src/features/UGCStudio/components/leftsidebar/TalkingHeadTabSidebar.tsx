import React from 'react';
import { motion } from 'motion/react';
import { X, Search, Loader2, ChevronDown, AlertCircle, RotateCcw } from 'lucide-react';
import { useUGC } from '../../context/UGCContext';
import { resolveUrl } from '../../../../config/apiConfig';
import {
  Ugc3DPersonIcon,
  Ugc3DProductIcon,
  Ugc3DStageIcon,
  Ugc3DRefsStackIcon,
  Ugc3DScanIcon,
  Ugc3DToolsIcon,
} from '../UGC3DIcons';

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
    setProductAnalysis,
    productScanError,
    setProductScanError,
    thAnimation,
    setThAnimation
  } = useUGC();

  return (
    <div className="space-y-3 font-sans">
      <section className="rounded-2xl border border-white/[0.09] bg-gradient-to-b from-[#151822]/95 to-[#0B0D14]/95 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_10px_28px_rgba(0,0,0,0.4)] space-y-2.5">
        <div className="flex items-center justify-between w-full">
          <h2 className="text-xs font-semibold tracking-tight text-white flex items-center gap-2">
            <Ugc3DRefsStackIcon className="size-6" />
            <span>Reference Assets</span>
          </h2>
          <span className="text-[10px] font-semibold tabular-nums text-[#D5FF40] bg-[#D5FF40]/10 px-2 py-0.5 rounded-lg border border-[#D5FF40]/25 font-mono">
            {getImageCost()}⚡
          </span>
        </div>

        {/* 3-slot grid: Person / Product / Stage */}
        <div className="grid grid-cols-3 gap-2">
          {/* Person */}
          <div className="space-y-1.5">
            <div className="relative group h-20 sm:h-auto sm:aspect-square bg-gradient-to-b from-[#131722] to-[#080A10] border border-white/[0.09] rounded-xl overflow-hidden cursor-pointer hover:border-[#D5FF40]/45 transition-all flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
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
                  <img src={resolveUrl(thPersonImg.url)} alt="Person" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={ev => { ev.stopPropagation(); ev.preventDefault(); setThPersonImg(null); }}
                    aria-label="Remove person image"
                    className="absolute top-1 right-1 z-20 size-5 rounded-full bg-black/80 text-neutral-200 hover:text-white hover:bg-red-500 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <X className="size-3" />
                  </button>
                </>
              ) : (
                <Ugc3DPersonIcon className="size-9 group-hover:scale-105" />
              )}
            </div>
            <p className="text-[10.5px] text-center font-medium text-neutral-300">Person</p>
          </div>

          {/* Product */}
          <div className="space-y-1.5">
            <div className="relative group h-20 sm:h-auto sm:aspect-square bg-gradient-to-b from-[#131722] to-[#080A10] border border-white/[0.09] rounded-xl overflow-hidden cursor-pointer hover:border-[#D5FF40]/45 transition-all flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
              <input
                type="file"
                accept="image/*"
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const url = URL.createObjectURL(f);
                    setThProductImg({ file: f, url });
                    setProductAnalysis(null);
                    setProductScanError(null);
                    void analyzeProduct({ file: f, url });
                  }
                }}
                className="absolute inset-0 opacity-0 cursor-pointer z-10"
              />
              {thProductImg ? (
                <>
                  <img src={resolveUrl(thProductImg.url)} alt="Product" className="w-full h-full object-contain p-1" />
                  <button
                    type="button"
                    onClick={ev => {
                      ev.stopPropagation();
                      ev.preventDefault();
                      setThProductImg(null);
                      setProductAnalysis(null);
                      setProductScanError(null);
                    }}
                    aria-label="Remove product image"
                    className="absolute top-1 right-1 z-20 size-5 rounded-full bg-black/80 text-neutral-200 hover:text-white hover:bg-red-500 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <X className="size-3" />
                  </button>
                </>
              ) : (
                <Ugc3DProductIcon className="size-9 group-hover:scale-105" />
              )}
            </div>
            <p className="text-[10.5px] text-center font-medium text-neutral-300">Product</p>
          </div>

          {/* Location */}
          <div className="space-y-1.5">
            <div className="relative group h-20 sm:h-auto sm:aspect-square bg-gradient-to-b from-[#131722] to-[#080A10] border border-white/[0.09] rounded-xl overflow-hidden cursor-pointer hover:border-[#D5FF40]/45 transition-all flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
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
                  <img src={resolveUrl(thLocationImg.url)} alt="Stage" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={ev => { ev.stopPropagation(); ev.preventDefault(); setThLocationImg(null); }}
                    aria-label="Remove stage image"
                    className="absolute top-1 right-1 z-20 size-5 rounded-full bg-black/80 text-neutral-200 hover:text-white hover:bg-red-500 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <X className="size-3" />
                  </button>
                </>
              ) : (
                <Ugc3DStageIcon className="size-9 group-hover:scale-105" />
              )}
            </div>
            <p className="text-[10.5px] text-center font-medium text-neutral-300">Stage</p>
          </div>
        </div>
      </section>

      {/* Product Scan */}
      <section className="space-y-2 rounded-2xl border border-white/[0.09] bg-gradient-to-b from-[#151822]/90 to-[#0B0D14]/90 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold tracking-tight text-white flex items-center gap-2">
            <Ugc3DScanIcon className="size-6" active={Boolean(productAnalysis)} />
            <span>Product Scan</span>
          </h2>
          <button
            type="button"
            onClick={() => void analyzeProduct()}
            disabled={isAnalyzing || !thProductImg}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
              isAnalyzing ? 'bg-neutral-800 text-neutral-300 cursor-not-allowed' :
              !thProductImg ? 'bg-white/[0.04] text-neutral-500 cursor-not-allowed border border-white/[0.06]' :
              productScanError ? 'bg-rose-500/15 border border-rose-400/40 text-rose-200 hover:bg-rose-500/25' :
              'bg-[#D5FF40]/14 border border-[#D5FF40]/35 text-[#D5FF40] hover:bg-[#D5FF40] hover:text-[#08090C]'
            }`}
          >
            {isAnalyzing ? (
              <><Loader2 className="size-3 animate-spin" /> Scanning</>
            ) : productScanError ? (
              <><RotateCcw className="size-3" /> Retry</>
            ) : (
              <><Search className="size-3" /> {productAnalysis ? 'Re-Scan' : 'Scan'}</>
            )}
          </button>
        </div>
        {productScanError && !isAnalyzing && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-200">
            <AlertCircle className="size-3.5 text-rose-400 shrink-0 mt-0.5" />
            <span className="leading-snug">{productScanError}</span>
          </div>
        )}
        {productAnalysis && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
            {productAnalysis.productName && <p className="text-xs font-semibold text-white leading-tight">{productAnalysis.productName}</p>}
            {productAnalysis.description && <p className="text-[11px] text-neutral-400 leading-relaxed line-clamp-4">{productAnalysis.description}</p>}
            {Array.isArray(productAnalysis.keyBenefits) && productAnalysis.keyBenefits.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {(productAnalysis.keyBenefits as string[]).slice(0, 4).map((b: string, i: number) => (
                  <span key={i} className="px-2 py-0.5 rounded-md bg-[#D5FF40]/10 border border-[#D5FF40]/20 text-[10px] font-medium text-[#D5FF40]">{b}</span>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </section>

      {/* Animations */}
      <section className="space-y-2 rounded-2xl border border-white/[0.09] bg-gradient-to-b from-[#151822]/90 to-[#0B0D14]/90 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <h2 className="text-xs font-semibold tracking-tight text-white flex items-center gap-2">
          <Ugc3DToolsIcon className="size-6" />
          <span>Motion Graphics</span>
        </h2>
        <div className="relative">
          <select
            value={thAnimation || 'none'}
            onChange={(e) => setThAnimation(e.target.value)}
            className="w-full appearance-none bg-[#080A10] border border-white/[0.1] rounded-xl pl-3 pr-8 py-2 text-xs text-neutral-200 focus:outline-none focus:border-[#D5FF40]/50 transition-colors cursor-pointer"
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
          <ChevronDown className="size-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none" />
        </div>
      </section>
    </div>
  );
}

