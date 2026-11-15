import React from 'react';
import { Sparkles, ArrowRight, Layers } from 'lucide-react';
import { cn } from '../../../lib/utils';
import {
  CAROUSEL_TYPES,
  CAROUSEL_CATEGORIES,
  CATEGORY_PRESETS,
} from '../carouselConstants';

export function CarouselEmptyTemplates({ studio }) {
  const {
    activeCategory,
    setActiveCategory,
    handleSelectType,
    handleSelectPreset,
    selectType,
    applyPreset,
  } = studio;

  return (
                    <div className="flex-1 overflow-y-auto p-6 custom-scrollbar bg-[#050507]">
                        <div className="max-w-4xl mx-auto space-y-10">
                            {activeCategory === 'all' ? (
                                <>
                                    {/* Main Intro */}
                                    <div className="mb-6 space-y-2">
                                        <span className="text-[10px] font-black uppercase tracking-[0.2em] bg-pink-500/10 text-pink-400 border border-pink-500/20 px-2.5 py-1 rounded-md">
                                            Dual-Engine Creation
                                        </span>
                                        <h2 className="text-white font-black text-3xl tracking-tight mt-2">
                                            What kind of carousel?
                                        </h2>
                                        <p className="text-white/40 text-sm max-w-xl font-medium">
                                            Choose an empty format framework to craft your storyline from scratch, or browse the industry presets below for instant high-converting copywriting.
                                        </p>
                                    </div>
                                    
                                    {/* Carousel Types Grid */}
                                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                                        {CAROUSEL_TYPES.map(type => {
                                            const Icon = type.icon;
                                            return (
                                                <button
                                                    key={type.id}
                                                    onClick={() => handleSelectType(type)}
                                                    className="group relative rounded-2xl border border-white/10 bg-white/[0.02] p-5 text-left hover:border-white/25 hover:bg-white/[0.05] transition-all duration-300 hover:scale-[1.03] active:scale-[0.97] overflow-hidden flex flex-col justify-between h-[150px] shadow-md hover:shadow-lg shadow-black/20"
                                                >
                                                    <div className="flex items-start justify-between w-full">
                                                        <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center group-hover:bg-pink-500/10 group-hover:border-pink-500/30 transition-all duration-300">
                                                            <Icon className="w-5 h-5 text-pink-400" />
                                                        </div>
                                                        <ArrowRight className="w-3.5 h-3.5 text-white/20 group-hover:text-white/60 group-hover:translate-x-0.5 transition-all mt-0.5" />
                                                    </div>
                                                    <div>
                                                        <p className="text-white font-black text-sm tracking-tight group-hover:text-pink-400 transition-colors">{type.label}</p>
                                                        <p className="text-white/35 text-[10px] mt-1 leading-snug line-clamp-2">{type.desc}</p>
                                                    </div>
                                                    <div className={cn('absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r opacity-0 group-hover:opacity-100 transition-all duration-300', type.color)} />
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {/* Featured industry presets section */}
                                    <div className="space-y-4 pt-6">
                                        <div className="flex items-baseline justify-between border-b border-white/5 pb-3">
                                            <div>
                                                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-pink-400">Featured Templates</span>
                                                <h3 className="text-white font-black text-xl mt-1">Pre-configured industry presets</h3>
                                            </div>
                                            <span className="text-[10px] text-white/40 font-bold uppercase tracking-wider">Scroll for more industry tabs ↑</span>
                                        </div>
                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                            {Object.keys(CATEGORY_PRESETS).flatMap(catId => 
                                                CATEGORY_PRESETS[catId].map(preset => ({ ...preset, categoryId: catId }))
                                            ).slice(0, 3).map(preset => {
                                                return (
                                                    <button
                                                        key={preset.id}
                                                        onClick={() => handleSelectPreset(preset)}
                                                        className="group relative rounded-2xl border border-white/10 bg-black/40 hover:border-pink-500/50 hover:bg-[#111115] transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] overflow-hidden flex flex-col h-full shadow-lg"
                                                    >
                                                        {/* Image Container */}
                                                        <div className="w-full aspect-[16/10] relative overflow-hidden bg-black/40 border-b border-white/5">
                                                            <img 
                                                                src={preset.imageUrl} 
                                                                alt={preset.name} 
                                                                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 group-hover:rotate-1" 
                                                            />
                                                            {/* Gradient Overlay */}
                                                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                                                            
                                                            {/* Layout Type Badge */}
                                                            <span className="absolute top-3 left-3 text-[8px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-black/60 border border-white/10 text-white shadow-sm">
                                                                {preset.type.replace(/-/g, ' ')}
                                                            </span>
                                                            
                                                            {/* Category Label */}
                                                            <span className="absolute top-3 right-3 text-[8px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-pink-500/20 border border-pink-500/30 text-pink-300 shadow-sm">
                                                                {preset.categoryId}
                                                            </span>
                                                            
                                                            {/* Sparkles Icon */}
                                                            <div className="absolute bottom-3 right-3 w-7 h-7 rounded-full bg-black/60 border border-white/10 flex items-center justify-center backdrop-blur-sm">
                                                                <Sparkles className="w-3.5 h-3.5 text-pink-400 animate-pulse" />
                                                            </div>
                                                        </div>
                                                        
                                                        {/* Info Content */}
                                                        <div className="p-4 flex-1 flex flex-col justify-between space-y-1">
                                                            <div>
                                                                <h4 className="text-white font-black text-sm tracking-tight group-hover:text-pink-400 transition-colors">
                                                                    {preset.name}
                                                                </h4>
                                                                <p className="text-white/40 text-[10px] mt-1 font-medium leading-relaxed">
                                                                    {preset.desc}
                                                                </p>
                                                            </div>
                                                            <div className="pt-3 flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-pink-500 group-hover:text-pink-400 transition-colors">
                                                                <span>Launch Preset</span>
                                                                <ArrowRight className="w-3 h-3 transition-transform duration-300 group-hover:translate-x-1" />
                                                            </div>
                                                        </div>
                                                        
                                                        {/* Colored Bottom Bar */}
                                                        <div className={cn('absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r opacity-0 group-hover:opacity-100 transition-all duration-300', preset.color)} />
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <>
                                    {/* Category Specific Presets View */}
                                    <div className="mb-6 space-y-2 border-b border-white/5 pb-4 flex justify-between items-end">
                                        <div>
                                            <span className="text-[10px] font-black uppercase tracking-[0.2em] bg-pink-500/10 text-pink-400 border border-pink-500/20 px-2.5 py-1 rounded-md">
                                                {CAROUSEL_CATEGORIES.find(c => c.id === activeCategory)?.label} Presets
                                            </span>
                                            <h2 className="text-white font-black text-3xl tracking-tight mt-3">
                                                Select a premium template
                                            </h2>
                                            <p className="text-white/40 text-xs mt-1 font-medium">
                                                Instant high-converting copywriting brief combined with professional art-direction styling.
                                            </p>
                                        </div>
                                        <button 
                                            onClick={() => setActiveCategory('all')}
                                            className="text-[10px] text-white/40 hover:text-white border border-white/10 rounded-lg px-2.5 py-1 transition-colors font-bold uppercase"
                                        >
                                            ← Back to formats
                                        </button>
                                    </div>
                                    
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                        {(CATEGORY_PRESETS[activeCategory] || []).map(preset => {
                                            return (
                                                <button
                                                    key={preset.id}
                                                    onClick={() => handleSelectPreset(preset)}
                                                    className="group relative rounded-2xl border border-white/10 bg-black/40 hover:border-pink-500/50 hover:bg-[#111115] transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] overflow-hidden flex flex-col h-full shadow-lg"
                                                >
                                                    {/* Image Container */}
                                                    <div className="w-full aspect-[16/10] relative overflow-hidden bg-black/40 border-b border-white/5">
                                                        <img 
                                                            src={preset.imageUrl} 
                                                            alt={preset.name} 
                                                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 group-hover:rotate-1" 
                                                        />
                                                        {/* Gradient Overlay */}
                                                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                                                        
                                                        {/* Layout Type Badge */}
                                                        <span className="absolute top-3 left-3 text-[8px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-black/60 border border-white/10 text-white shadow-sm">
                                                            {preset.type.replace(/-/g, ' ')}
                                                        </span>
                                                        
                                                        {/* Sparkles Icon */}
                                                        <div className="absolute bottom-3 right-3 w-7 h-7 rounded-full bg-black/60 border border-white/10 flex items-center justify-center backdrop-blur-sm">
                                                            <Sparkles className="w-3.5 h-3.5 text-pink-400 animate-pulse" />
                                                        </div>
                                                    </div>
                                                    
                                                    {/* Info Content */}
                                                    <div className="p-4 flex-1 flex flex-col justify-between space-y-1">
                                                        <div>
                                                            <h4 className="text-white font-black text-sm tracking-tight group-hover:text-pink-400 transition-colors">
                                                                {preset.name}
                                                            </h4>
                                                            <p className="text-white/40 text-[10px] mt-1 font-medium leading-relaxed">
                                                                {preset.desc}
                                                            </p>
                                                        </div>
                                                        <div className="pt-3 flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-pink-500 group-hover:text-pink-400 transition-colors">
                                                            <span>Launch Preset</span>
                                                            <ArrowRight className="w-3 h-3 transition-transform duration-300 group-hover:translate-x-1" />
                                                        </div>
                                                    </div>
                                                    
                                                    {/* Colored Bottom Bar */}
                                                    <div className={cn('absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r opacity-0 group-hover:opacity-100 transition-all duration-300', preset.color)} />
                                                </button>
                                            );
                                        })}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
  );
}
