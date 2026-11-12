import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Eye,
  History,
} from 'lucide-react';

export default function TurntableStageViews({
  stageView,
  activeOrbitCards,
  activeCardIndex,
  setActiveCardIndex,
  cardCount,
  handlePrevCard,
  handleNextCard,
  onSelectCard,
  onOpenGallery,
  galleryLength,
}) {
  return (
    <div className="relative w-full h-[510px] flex flex-col items-center justify-center overflow-hidden font-['Poppins',sans-serif]">
      {/* VIEW 1: 3D SPATIAL HORIZON DECK (Curved 3D perspective fanning) */}
      {stageView === 'spatial' && (
        <div className="relative w-full h-full flex flex-col items-center justify-center">
          {/* 3D Depth Stage Container */}
          <div 
            className="relative w-full h-[390px] flex items-center justify-center overflow-hidden"
            style={{ perspective: '1200px' }}
          >
            {/* Left Navigation Chevron */}
            <button
              type="button"
              onClick={handlePrevCard}
              className="absolute left-4 top-1/2 -translate-y-1/2 z-40 w-10 h-10 rounded-full bg-black/75 hover:bg-[#D5FF40] text-white hover:text-black border border-white/20 hover:border-[#D5FF40] flex items-center justify-center transition-all shadow-2xl active:scale-95 cursor-pointer backdrop-blur-md"
              title="Previous Asset (Arrow Left)"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Right Navigation Chevron */}
            <button
              type="button"
              onClick={handleNextCard}
              className="absolute right-4 top-1/2 -translate-y-1/2 z-40 w-10 h-10 rounded-full bg-black/75 hover:bg-[#D5FF40] text-white hover:text-black border border-white/20 hover:border-[#D5FF40] flex items-center justify-center transition-all shadow-2xl active:scale-95 cursor-pointer backdrop-blur-md"
              title="Next Asset (Arrow Right)"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* 3D Fanned Cards Container */}
            <div className="relative w-0 h-0 flex items-center justify-center">
              {activeOrbitCards.map((char, index) => {
                let diff = index - activeCardIndex;
                if (diff < -Math.floor(cardCount / 2)) diff += cardCount;
                if (diff > Math.floor(cardCount / 2)) diff -= cardCount;

                if (Math.abs(diff) > 2) return null;

                const isHero = diff === 0;
                const translateX = diff * 290;
                const translateZ = -Math.abs(diff) * 160;
                const rotateY = diff * -22;
                const scale = 1 - Math.abs(diff) * 0.12;
                const opacity = isHero ? 1 : Math.max(0.35, 0.75 - Math.abs(diff) * 0.25);
                const zIndex = 30 - Math.abs(diff) * 10;

                return (
                  <div
                    key={char.id}
                    onClick={() => {
                      if (isHero && char.image) {
                        onSelectCard(char);
                      } else {
                        setActiveCardIndex(index);
                      }
                    }}
                    className={`absolute w-[360px] md:w-[410px] h-[240px] rounded-2xl cursor-pointer transition-all duration-500 ease-out group overflow-hidden border backdrop-blur-xl shadow-2xl ${
                      isHero
                        ? 'border-[#D5FF40] ring-2 ring-[#D5FF40]/40 shadow-[0_20px_60px_rgba(213,255,64,0.25)]'
                        : 'border-white/10 bg-black/85 hover:border-white/30'
                    }`}
                    style={{
                      transform: `translate3d(${translateX}px, 0px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                      zIndex,
                      opacity,
                      transformStyle: 'preserve-3d'
                    }}
                  >
                    {/* Image preview */}
                    <div className="relative w-full h-[185px] overflow-hidden bg-zinc-950">
                      <img
                        src={char.image}
                        alt={char.name}
                        className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/30" />

                      {/* Perspective Badge */}
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-black/80 border border-white/15 backdrop-blur-md">
                        <Film className="w-2.5 h-2.5 text-[#D5FF40]" />
                        <span className="text-[8px] font-mono font-bold text-white/90">
                          0{index + 1} / 0{cardCount}
                        </span>
                      </div>

                      <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-[#D5FF40]/20 border border-[#D5FF40]/40 text-[#D5FF40] text-[8px] font-black uppercase tracking-wider">
                        {char.isUserGen ? 'YOUR CREATION' : char.archetype}
                      </div>
                    </div>

                    {/* Details footer */}
                    <div className="p-3 bg-zinc-950/95 border-t border-white/10 flex items-center justify-between h-[55px]">
                      <div className="min-w-0 pr-2 flex-1">
                        <h4 className="text-xs font-black text-white tracking-wide truncate">
                          {char.name}
                        </h4>
                        <p className="text-[9px] text-white/50 truncate font-mono">
                          {char.role}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (char.image) {
                              onSelectCard(char);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#D5FF40] hover:bg-[#c2ed33] text-black text-[9px] font-black uppercase tracking-wider flex items-center gap-1 transition-all shadow-[0_0_12px_rgba(213,255,64,0.35)] cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Load on Stage</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pagination Dots & Navigation HUD */}
          <div className="w-full flex items-center justify-center gap-3 py-2 z-30">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/80 border border-white/10 backdrop-blur-xl">
              {activeOrbitCards.map((c, i) => (
                <button
                  key={c.id || i}
                  type="button"
                  onClick={() => setActiveCardIndex(i)}
                  className={`transition-all rounded-full cursor-pointer ${
                    activeCardIndex === i
                      ? 'w-6 h-1.5 bg-[#D5FF40] shadow-[0_0_8px_#D5FF40]'
                      : 'w-1.5 h-1.5 bg-white/25 hover:bg-white/60'
                  }`}
                  title={c.name}
                />
              ))}
            </div>

            {onOpenGallery && (
              <button
                type="button"
                onClick={onOpenGallery}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/80 border border-[#D5FF40]/40 hover:border-[#D5FF40] text-[#D5FF40] hover:bg-[#D5FF40]/15 text-[8.5px] font-black uppercase tracking-wider backdrop-blur-xl transition-all cursor-pointer group shadow-md"
              >
                <History className="w-3 h-3 text-[#D5FF40] group-hover:rotate-[-30deg] transition-transform" />
                <span>All History ({galleryLength || 0})</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: CINEMATIC STUDIO LIGHTBOX WALL (Modern Asymmetrical Film Gallery) */}
      {stageView === 'wall' && (
        <div className="w-full h-full p-4 overflow-y-auto custom-scrollbar flex flex-col items-center justify-center">
          <div className="w-full max-w-4xl grid grid-cols-2 md:grid-cols-2 gap-3.5 my-auto">
            {activeOrbitCards.slice(0, 4).map((char, index) => (
              <div
                key={char.id}
                onClick={() => {
                  if (char.image) {
                    onSelectCard(char);
                  }
                }}
                className="group relative bg-zinc-950/80 border border-white/10 hover:border-[#D5FF40] rounded-xl overflow-hidden transition-all duration-300 hover:scale-[1.015] hover:shadow-[0_12px_40px_rgba(213,255,64,0.2)] cursor-pointer flex flex-col shadow-xl"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-black">
                  <img
                    src={char.image}
                    alt={char.name}
                    className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/30" />

                  {/* Top tag */}
                  <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2 py-0.5 rounded bg-black/80 backdrop-blur-md border border-white/10 text-[8px] font-mono font-bold text-white/90">
                    <Film className="w-2.5 h-2.5 text-[#D5FF40]" />
                    <span>0{index + 1}</span>
                  </div>

                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-[#D5FF40]/20 border border-[#D5FF40]/40 text-[#D5FF40] text-[8px] font-black uppercase tracking-wider">
                    {char.isUserGen ? 'YOUR CREATION' : char.archetype}
                  </div>

                  {/* Hover Overlay with instant load button */}
                  <div className="absolute inset-0 bg-black/50 backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <span className="px-3 py-1.5 rounded-lg bg-[#D5FF40] text-black text-[9px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-[0_0_15px_rgba(213,255,64,0.4)]">
                      <Eye className="w-3 h-3" />
                      <span>Load into Studio</span>
                    </span>
                  </div>
                </div>

                <div className="p-2.5 bg-zinc-950/90 border-t border-white/10 flex items-center justify-between">
                  <div className="min-w-0 pr-2">
                    <h4 className="text-[11px] font-black text-white truncate">
                      {char.name}
                    </h4>
                    <p className="text-[8.5px] text-white/50 truncate font-mono">
                      {char.role}
                    </p>
                  </div>
                  <span className="text-[8px] font-mono text-[#D5FF40] uppercase px-1.5 py-0.5 rounded bg-white/5 border border-white/10">
                    16:9
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 3: VIRTUAL SOUNDSTAGE SPOTLIGHT (Hero Focus + Filmstrip) */}
      {stageView === 'spotlight' && (
        <div className="w-full h-full flex flex-col items-center justify-between p-4">
          {/* Hero Showcase Display */}
          {activeOrbitCards[activeCardIndex] && (
            <div className="relative w-full max-w-3xl flex-1 max-h-[340px] rounded-2xl overflow-hidden border-2 border-[#D5FF40]/40 bg-black shadow-[0_20px_70px_rgba(213,255,64,0.18)] group flex items-center justify-center">
              <img
                src={activeOrbitCards[activeCardIndex].image}
                alt={activeOrbitCards[activeCardIndex].name}
                className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-102"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/30 pointer-events-none" />

              {/* Film Slate Overlay */}
              <div className="absolute top-3 left-3 flex items-center gap-2 bg-black/80 backdrop-blur-md border border-white/15 px-3 py-1 rounded-xl">
                <div className="w-2 h-2 rounded-full bg-[#D5FF40] shadow-[0_0_8px_#D5FF40]" />
                <span className="text-[9px] font-black uppercase tracking-wider text-white">
                  {activeOrbitCards[activeCardIndex].name}
                </span>
                <span className="text-[8px] font-mono text-white/40">
                  ({activeOrbitCards[activeCardIndex].role})
                </span>
              </div>

              {/* Quick Stage Load Button */}
              <button
                type="button"
                onClick={() => onSelectCard(activeOrbitCards[activeCardIndex])}
                className="absolute bottom-3 right-3 px-3.5 py-1.5 rounded-xl bg-[#D5FF40] hover:bg-[#c2ed33] text-black text-[9px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-[0_0_20px_rgba(213,255,64,0.4)] transition-all cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Open in Studio Editor</span>
              </button>
            </div>
          )}

          {/* Horizontal Filmstrip Selector */}
          <div className="w-full max-w-3xl flex items-center justify-center gap-2 pt-3">
            <div className="flex items-center gap-2 overflow-x-auto p-1 custom-scrollbar">
              {activeOrbitCards.map((char, index) => {
                const isSelected = activeCardIndex === index;
                return (
                  <button
                    key={char.id || index}
                    type="button"
                    onClick={() => setActiveCardIndex(index)}
                    className={`relative w-24 h-14 rounded-lg overflow-hidden border transition-all cursor-pointer shrink-0 ${
                      isSelected
                        ? 'border-[#D5FF40] ring-2 ring-[#D5FF40]/50 scale-105 shadow-[0_0_15px_rgba(213,255,64,0.3)]'
                        : 'border-white/15 opacity-60 hover:opacity-100 hover:border-white/40'
                    }`}
                  >
                    <img
                      src={char.image}
                      alt={char.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    <span className="absolute bottom-0.5 left-1 text-[7.5px] font-bold text-white truncate max-w-[85px]">
                      {char.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

