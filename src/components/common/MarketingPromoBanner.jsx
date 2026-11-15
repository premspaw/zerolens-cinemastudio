import React from 'react';
import { motion } from 'framer-motion';
import { Sparkles, ArrowRight, Zap, Flame, Tag, TrendingDown } from 'lucide-react';
import { useAppStore } from '../../store';

export default function MarketingPromoBanner({ onCtaClick, className = '' }) {
  const setActiveTab = useAppStore(state => state.setActiveTab);

  const handleClick = () => {
    if (onCtaClick) {
      onCtaClick();
    } else {
      const topUpSection = document.getElementById('top-up');
      if (topUpSection) {
        topUpSection.scrollIntoView({ behavior: 'smooth' });
      } else {
        setActiveTab('pricing');
      }
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      onClick={handleClick}
      className={`relative w-full overflow-hidden rounded-2xl border border-[#D4FF00]/35 bg-gradient-to-r from-[#0f1307] via-[#090b10] to-[#06140f] shadow-[0_8px_32px_rgba(212,255,0,0.08)] hover:border-[#D4FF00]/60 hover:shadow-[0_10px_38px_rgba(212,255,0,0.16)] transition-all duration-300 cursor-pointer group ${className}`}
    >
      {/* Subtle Ad-Friendly Animated Light Sweep */}
      <motion.div
        aria-hidden="true"
        initial={{ x: '-100%' }}
        animate={{ x: '220%' }}
        transition={{ repeat: Infinity, repeatDelay: 4.5, duration: 2.2, ease: 'easeInOut' }}
        className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#D4FF00]/[0.09] to-transparent skew-x-[-18deg]"
      />

      {/* Top Accent Hairline */}
      <div className="h-[2px] w-full bg-gradient-to-r from-[#D4FF00] via-emerald-400 to-cyan-400 opacity-85" />

      <div className="relative z-10 px-3.5 py-3 sm:px-5 sm:py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Left: Offer Diagram + Headline */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3.5 min-w-0">
          {/* Compact Inline Offer Comparison Diagram */}
          <div className="inline-flex items-center gap-2 self-start sm:self-auto px-2.5 py-1.5 rounded-xl bg-black/50 border border-[#D4FF00]/30 shrink-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#D4FF00] text-black font-black text-[10px] uppercase tracking-wider">
              <Flame className="w-3 h-3 fill-black text-black" />
              30% OFF
            </span>
            <svg width="26" height="14" viewBox="0 0 26 14" fill="none" className="shrink-0 text-[#D4FF00]" aria-hidden="true">
              <path d="M1 7H23M23 7L18 2M23 7L18 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-300">
              <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />
              <span>Save 99%</span>
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-white tracking-tight">
              Studio-grade UGC &amp; video ads for <span className="text-[#D4FF00]">₹30–₹50</span> instead of ₹15,000+ shoots
            </p>
          </div>
        </div>

        {/* Right: Value Pills + CTA */}
        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 sm:gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2 text-[10.5px] sm:text-xs font-medium text-zinc-300">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/10">
              <Tag className="w-3 h-3 text-[#D4FF00]" />
              <span>10s UGC: <strong className="text-white font-bold">₹30</strong></span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/10">
              <Sparkles className="w-3 h-3 text-cyan-400" />
              <span>Full Ad: <strong className="text-white font-bold">₹50</strong></span>
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleClick();
            }}
            className="w-full sm:w-auto px-3.5 py-2 sm:px-4 rounded-xl bg-gradient-to-r from-[#D4FF00] to-lime-300 hover:from-[#e6ff33] hover:to-lime-200 text-black font-black text-[11px] sm:text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 shadow-[0_0_20px_rgba(212,255,0,0.3)] active:scale-[0.98] transition-all cursor-pointer shrink-0"
          >
            <Zap className="w-3.5 h-3.5 fill-black" />
            <span>Claim 30% Off</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
