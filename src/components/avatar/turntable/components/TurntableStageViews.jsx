import React from 'react';
import { ChevronLeft, ChevronRight, Eye, Download } from 'lucide-react';
import { UserFocus, MapTrifold, Cube } from '@phosphor-icons/react';

function EmptyStage({ activeMode }) {
  const modeCopy =
    activeMode === 'location'
      ? {
          title: 'Great Videos Start With a Great Location',
          subtitle:
            'Lock your setting once so every shot feels like the same place, with the same light and mood.',
          Icon: MapTrifold,
        }
      : activeMode === 'prop'
      ? {
          title: 'Consistent Props Make Believable Scenes',
          subtitle:
            'Lock your hero objects once so they look identical in every scene.',
          Icon: Cube,
        }
      : {
          title: 'Your Best Videos Start Here',
          subtitle:
            'A strong character sheet keeps the same face, outfit and look in every shot. Build it once here, and every video you make stays consistent.',
          Icon: UserFocus,
        };

  const StageIcon = modeCopy.Icon;

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center px-6 py-10 font-sans">
      <div className="size-13 rounded-2xl bg-[#141720] border border-[#D5FF40]/30 flex items-center justify-center mb-5 shadow-[0_0_24px_rgba(213,255,64,0.12)]">
        <StageIcon weight="duotone" className="size-6 text-[#D5FF40]" />
      </div>
      <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-black tracking-tight leading-[1.1] text-white text-balance">
        {modeCopy.title}
      </h1>
      <p className="mt-3 max-w-md text-sm sm:text-[15px] text-[#9CA3AF] leading-relaxed text-pretty">
        {modeCopy.subtitle}
      </p>
    </div>
  );
}

export default function TurntableStageViews({
  stageView = 'spatial',
  activeMode,
  activeOrbitCards,
  activeCardIndex = 0,
  setActiveCardIndex,
  cardCount = 0,
  handlePrevCard,
  handleNextCard,
  onSelectCard,
  onDownloadCard,
}) {
  if (!activeOrbitCards || activeOrbitCards.length === 0) {
    return <EmptyStage activeMode={activeMode} />;
  }

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-between overflow-hidden font-sans">
      <div className="relative w-full flex-1 min-h-0 flex flex-col items-center justify-center overflow-hidden">
      {/* VIEW 1: 3D DECK */}
      {stageView === 'spatial' && (
        <div className="relative w-full h-full flex flex-col items-center justify-center">
          <div
            className="relative w-full h-[380px] flex items-center justify-center overflow-hidden"
            style={{ perspective: '1200px' }}
          >
            {cardCount > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrevCard}
                  aria-label="Previous creation"
                  className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-40 size-10 rounded-xl bg-[#0D1018]/90 hover:bg-[#D5FF40] text-white hover:text-[#090B0F] border border-white/15 hover:border-[#D5FF40] flex items-center justify-center transition-colors shadow-2xl cursor-pointer backdrop-blur-md"
                >
                  <ChevronLeft className="size-5" />
                </button>

                <button
                  type="button"
                  onClick={handleNextCard}
                  aria-label="Next creation"
                  className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-40 size-10 rounded-xl bg-[#0D1018]/90 hover:bg-[#D5FF40] text-white hover:text-[#090B0F] border border-white/15 hover:border-[#D5FF40] flex items-center justify-center transition-colors shadow-2xl cursor-pointer backdrop-blur-md"
                >
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}

            <div className="relative w-0 h-0 flex items-center justify-center">
              {activeOrbitCards.map((char, index) => {
                let diff = index - activeCardIndex;
                if (diff < -Math.floor(cardCount / 2)) diff += cardCount;
                if (diff > Math.floor(cardCount / 2)) diff -= cardCount;

                if (Math.abs(diff) > 2) return null;

                const isHero = diff === 0;
                const translateX = diff * 280;
                const translateZ = -Math.abs(diff) * 150;
                const rotateY = diff * -20;
                const scale = 1 - Math.abs(diff) * 0.12;
                const opacity = isHero ? 1 : Math.max(0.35, 0.75 - Math.abs(diff) * 0.22);
                const zIndex = 30 - Math.abs(diff) * 10;

                return (
                  <div
                    key={char.id}
                    onClick={() => {
                      if (isHero && char.image) {
                        onSelectCard?.(char);
                      } else {
                        setActiveCardIndex?.(index);
                      }
                    }}
                    className={`absolute w-[330px] sm:w-[420px] h-[255px] rounded-2xl cursor-pointer transition-all duration-500 ease-out group overflow-hidden border bg-[#0E111A] shadow-2xl ${
                      isHero
                        ? 'border-[#D5FF40]/75 shadow-[0_24px_65px_rgba(0,0,0,0.85),0_0_35px_rgba(213,255,64,0.2)]'
                        : 'border-white/[0.1] hover:border-white/30'
                    }`}
                    style={{
                      transform: `translate3d(${translateX}px, 0px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                      zIndex,
                      opacity,
                      transformStyle: 'preserve-3d',
                    }}
                  >
                    <div className="relative w-full h-[196px] overflow-hidden bg-[#06080C]">
                      <img
                        src={char.image}
                        alt={char.name}
                        className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                      <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-lg bg-black/80 border border-white/15 text-[10px] font-bold text-white tabular-nums">
                        {index + 1} / {cardCount}
                      </div>
                    </div>

                    <div className="px-3.5 py-2.5 bg-[#10141F] border-t border-white/[0.08] flex items-center justify-between gap-2 h-[59px]">
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-white truncate">{char.name}</h4>
                        <p className="text-[11px] text-[#8E95A8] truncate">{char.role}</p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (char.image) onSelectCard?.(char);
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-gradient-to-b from-[#E5FF73] to-[#C8F135] hover:brightness-105 text-[#090B0F] text-[11px] font-bold flex items-center gap-1 shadow-[0_2px_0_#6E8B10] cursor-pointer"
                        >
                          <Eye className="size-3.5" />
                          <span>Inspect</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDownloadCard?.(char);
                          }}
                          aria-label={`Download ${char.name}`}
                          title="Download Directly"
                          className="px-2.5 py-1.5 rounded-xl bg-[#181D2C] hover:bg-[#22293D] text-white hover:text-[#D5FF40] border border-white/[0.14] text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Download className="size-3.5" />
                          <span>Download</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {cardCount > 1 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#090B10]/90 border border-white/10">
              {activeOrbitCards.map((c, i) => (
                <button
                  key={c.id || i}
                  type="button"
                  aria-label={`Select item ${i + 1}`}
                  onClick={() => setActiveCardIndex?.(i)}
                  className={`transition-all rounded-full cursor-pointer ${
                    activeCardIndex === i
                      ? 'w-6 h-1.5 bg-[#D5FF40]'
                      : 'size-1.5 bg-white/25 hover:bg-white/60'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: GRID WALL */}
      {stageView === 'wall' && (
        <div className="w-full h-full p-2 sm:p-4 overflow-y-auto custom-scrollbar">
          <div className="w-full max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {activeOrbitCards.map((char) => (
              <div
                key={char.id}
                onClick={() => char.image && onSelectCard?.(char)}
                className="group bg-[#10141F] border border-white/[0.1] hover:border-[#D5FF40]/70 rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex flex-col shadow-xl"
              >
                <div className="aspect-video w-full overflow-hidden bg-[#06080C] flex items-center justify-center">
                  <img
                    src={char.image}
                    alt={char.name}
                    className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                    loading="lazy"
                  />
                </div>
                <div className="px-3.5 py-2.5 border-t border-white/[0.08] flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs font-bold text-white truncate">{char.name}</h4>
                    <p className="text-[11px] text-[#8E95A8] truncate">{char.role}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (char.image) onSelectCard?.(char);
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-b from-[#E5FF73] to-[#C8F135] hover:brightness-105 text-[#090B0F] text-[11px] font-bold flex items-center gap-1 shadow-[0_2px_0_#6E8B10] cursor-pointer"
                    >
                      <Eye className="size-3.5" />
                      <span>Inspect</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDownloadCard?.(char);
                      }}
                      aria-label={`Download ${char.name}`}
                      title="Download Directly"
                      className="px-2.5 py-1.5 rounded-xl bg-[#181D2C] hover:bg-[#22293D] text-white hover:text-[#D5FF40] border border-white/[0.14] text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Download className="size-3.5" />
                      <span>Download</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 3: SPOTLIGHT */}
      {stageView === 'spotlight' && (
        <div className="w-full h-full flex flex-col items-center justify-between p-3 sm:p-4 gap-3">
          {activeOrbitCards[activeCardIndex] && (
            <div className="relative w-full max-w-4xl flex-1 max-h-[420px] rounded-2xl overflow-hidden border border-[#D5FF40]/45 bg-[#06080C] shadow-2xl flex items-center justify-center">
              <img
                src={activeOrbitCards[activeCardIndex].image}
                alt={activeOrbitCards[activeCardIndex].name}
                className="w-full h-full object-contain"
              />
              <div className="absolute bottom-3 right-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectCard?.(activeOrbitCards[activeCardIndex])}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#E5FF73] to-[#C8F135] hover:brightness-105 text-[#090B0F] text-xs font-bold flex items-center gap-1.5 shadow-[0_3px_0_#6E8B10] cursor-pointer"
                >
                  <Eye className="size-3.5" />
                  <span>Inspect</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDownloadCard?.(activeOrbitCards[activeCardIndex])}
                  className="px-3.5 py-1.5 rounded-xl bg-[#111520]/95 hover:bg-[#1B2133] text-white hover:text-[#D5FF40] border border-white/[0.16] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer backdrop-blur-md"
                >
                  <Download className="size-3.5" />
                  <span>Download</span>
                </button>
              </div>
            </div>
          )}

          {cardCount > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto max-w-full py-1 px-2 custom-scrollbar">
              {activeOrbitCards.map((char, idx) => (
                <button
                  key={char.id || idx}
                  type="button"
                  onClick={() => setActiveCardIndex?.(idx)}
                  className={`relative w-20 h-12 rounded-lg overflow-hidden border shrink-0 transition-all cursor-pointer ${
                    activeCardIndex === idx
                      ? 'border-[#D5FF40] ring-2 ring-[#D5FF40]/40'
                      : 'border-white/15 opacity-60 hover:opacity-100'
                  }`}
                >
                  <img src={char.image} alt={char.name} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      </div>

      {/* GALLERY FOOTER NOTE */}
      <div className="w-full shrink-0 px-3 pt-2 pb-1 flex justify-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#10131C]/90 border border-white/[0.08] text-[11px] text-[#9CA3AF]">
          <span className="px-1.5 py-0.5 rounded-md bg-[#D5FF40]/15 text-[#D5FF40] text-[10px] font-bold uppercase tracking-wider shrink-0">
            Note
          </span>
          <span className="text-pretty">
            Make your best assets here to create your best videos — every saved sheet keeps your look consistent in every shot.
          </span>
        </div>
      </div>
    </div>
  );
}
