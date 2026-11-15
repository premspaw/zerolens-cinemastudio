import React from 'react';
import { cn } from '../../../lib/utils';
import { CAROUSEL_CATEGORIES } from '../carouselConstants';

export function CarouselHeader({ studio }) {
  const {
    activeCategory,
    setActiveCategory,
    selectedType,
    reset,
  } = studio;

  return (
            <div className="flex-none py-2 px-4 border-b border-white/10 flex items-center gap-3 z-10 bg-black/40 backdrop-blur-md">
                <div className="flex items-baseline gap-2 flex-shrink-0">
                    <h1 className="text-base font-black italic uppercase tracking-tighter bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 bg-clip-text text-transparent whitespace-nowrap">
                        Carousel Studio
                    </h1>
                </div>
                <div className="w-px h-5 bg-white/10 flex-shrink-0" />
                {/* Category Filter Tabs */}
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar flex-1">
                    {CAROUSEL_CATEGORIES.map(cat => (
                        <button
                            key={cat.id}
                            onClick={() => {
                                setActiveCategory(cat.id);
                                if (selectedType) {
                                    reset();
                                }
                            }}
                          className={cn(
                              "flex items-center gap-1.5 px-3 py-1.5 rounded-full whitespace-nowrap text-[10px] font-black uppercase tracking-wider transition-all flex-shrink-0",
                              activeCategory === cat.id
                                  ? "bg-white text-black shadow-[0_0_15px_rgba(255,255,255,0.15)]"
                                  : "text-white/40 hover:text-white/80 hover:bg-white/5 border border-white/10"
                          )}
                        >
                            <cat.icon className={cn("w-2.5 h-2.5", activeCategory === cat.id ? "text-black" : cat.color)} />
                            {cat.label}
                        </button>
                    ))}
                </div>
            </div>
  );
}
