import React from 'react';
import { ChevronLeft, ChevronRight, Eye, FolderOpen, ArrowRight } from 'lucide-react';
import { UserFocus, MapTrifold, Cube } from '@phosphor-icons/react';

function Empty3DPedestalStage({ activeMode, onOpenProjectBox }) {
  const modeConfig =
    activeMode === 'location'
      ? {
          eyebrow: 'Location Reference Pipeline',
          detail:
            'Craft clean 16:9 establishing plates with locked lighting and architecture before you roll camera.',
          step1Title: 'Build Location Plate',
          step1Sub: '16:9 empty scene',
          Icon: MapTrifold,
        }
      : activeMode === 'prop'
      ? {
          eyebrow: 'Prop Reference Pipeline',
          detail:
            'Generate isolated studio props with real material finishes ready to carry across every scene.',
          step1Title: 'Build Studio Prop',
          step1Sub: 'Isolated neutral finish',
          Icon: Cube,
        }
      : {
          eyebrow: 'Character Reference Pipeline',
          detail:
            'Build crisp 3-panel turnarounds (Close-Up, Front, Back) so your character stays locked across every shot.',
          step1Title: 'Build Character Sheet',
          step1Sub: 'Close-Up · Front · Back',
          Icon: UserFocus,
        };

  const StageIcon = modeConfig.Icon;

  const flowSteps = [
    { num: '01', title: modeConfig.step1Title, sub: modeConfig.step1Sub },
    { num: '02', title: 'Save to Project Box', sub: 'Lock movie references' },
    { num: '03', title: 'Direct Cinema', sub: 'Consistent film quality' },
  ];

  return (
    <div className="relative z-20 w-full max-w-2xl mx-auto flex flex-col items-center text-center px-5 py-8 font-sans">
      {/* Eyebrow Badge */}
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#121622] border border-[#D5FF40]/35 shadow-[0_6px_20px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.1)]">
        <StageIcon weight="duotone" className="size-4 text-[#D5FF40]" />
        <span className="text-[11px] font-bold tracking-wide text-[#D5FF40]">
          {modeConfig.eyebrow}
        </span>
      </div>

      {/* Main H1 Display Line */}
      <h1 className="mt-5 text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.12] text-white text-balance">
        Better Reference Sheets
        <span className="block text-[#D5FF40] mt-1">Make Better Cinema.</span>
      </h1>

      {/* Medium Sub-Message */}
      <p className="mt-4 text-sm sm:text-base font-medium text-[#D1D5DB] max-w-xl leading-relaxed text-pretty">
        The quality of your character, location, and prop sheets directly drives the realism and consistency of your cinema videos.
      </p>

      {/* Smaller Mode-Specific Guidance */}
      <p className="mt-2 text-xs sm:text-[13px] text-[#8E95A8] max-w-lg leading-relaxed text-pretty">
        {modeConfig.detail}
      </p>

      {/* 3-Step Visual Workflow */}
      <div className="mt-7 w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
        {flowSteps.map((step, idx) => (
          <div
            key={step.num}
            className="relative p-3.5 rounded-2xl bg-gradient-to-b from-[#161B28] to-[#0D1018] border border-white/[0.09] shadow-[0_6px_0_#06080D,0_14px_30px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.09)]"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono font-bold text-[#D5FF40] tabular-nums">
                {step.num}
              </span>
              {idx < flowSteps.length - 1 && (
                <ArrowRight className="size-3.5 text-white/25 hidden sm:block" />
              )}
            </div>
            <p className="mt-1.5 text-xs font-bold text-white">{step.title}</p>
            <p className="mt-0.5 text-[11px] text-[#8E95A8]">{step.sub}</p>
          </div>
        ))}
      </div>

      {/* Primary Project Box CTA */}
      {onOpenProjectBox && (
        <button
          type="button"
          onClick={onOpenProjectBox}
          className="mt-7 inline-flex items-center gap-2.5 px-6 py-3 rounded-2xl bg-gradient-to-b from-[#E5FF73] via-[#D5FF40] to-[#BCE826] hover:brightness-105 text-[#090B0F] border-t border-white/65 shadow-[0_4px_0_#6E8B10,0_14px_32px_rgba(213,255,64,0.28)] active:translate-y-[2px] active:shadow-[0_2px_0_#6E8B10] text-sm font-extrabold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <FolderOpen className="size-4" />
          <span>Open Project Box</span>
        </button>
      )}
    </div>
  );
}

export default function TurntableStageViews({
  stageView,
  activeMode,
  activeOrbitCards,
  activeCardIndex,
  setActiveCardIndex,
  cardCount,
  handlePrevCard,
  handleNextCard,
  onSelectCard,
  onOpenProjectBox,
}) {
  if (!activeOrbitCards || activeOrbitCards.length === 0) {
    return (
      <Empty3DPedestalStage
        activeMode={activeMode}
        onOpenProjectBox={onOpenProjectBox}
      />
    );
  }

  return (
    <div className="relative w-full h-[500px] flex flex-col items-center justify-center overflow-hidden font-sans">
      {/* VIEW 1: 3D SPATIAL HORIZON DECK */}
      {stageView === 'spatial' && (
        <div className="relative w-full h-full flex flex-col items-center justify-center">
          <div
            className="relative w-full h-[390px] flex items-center justify-center overflow-hidden"
            style={{ perspective: '1200px' }}
          >
            {cardCount > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrevCard}
                  aria-label="Previous creation"
                  className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-40 size-10 rounded-xl bg-[#0D1018]/90 hover:bg-[#D5FF40] text-white hover:text-[#090B0F] border border-white/15 hover:border-[#D5FF40] flex items-center justify-center transition-colors shadow-2xl cursor-pointer backdrop-blur-md"
                >
                  <ChevronLeft className="size-5" />
                </button>

                <button
                  type="button"
                  onClick={handleNextCard}
                  aria-label="Next creation"
                  className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-40 size-10 rounded-xl bg-[#0D1018]/90 hover:bg-[#D5FF40] text-white hover:text-[#090B0F] border border-white/15 hover:border-[#D5FF40] flex items-center justify-center transition-colors shadow-2xl cursor-pointer backdrop-blur-md"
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
                        onSelectCard(char);
                      } else {
                        setActiveCardIndex(index);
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

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (char.image) onSelectCard(char);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] text-[11px] font-bold flex items-center gap-1 shadow-[0_2px_0_#6E8B10] cursor-pointer shrink-0"
                      >
                        <Eye className="size-3.5" />
                        <span>Inspect</span>
                      </button>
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
                  onClick={() => setActiveCardIndex(i)}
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
        <div className="w-full h-full p-4 overflow-y-auto custom-scrollbar">
          <div className="w-full max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {activeOrbitCards.map((char) => (
              <div
                key={char.id}
                onClick={() => char.image && onSelectCard(char)}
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
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-white truncate">{char.name}</h4>
                    <p className="text-[11px] text-[#8E95A8] truncate">{char.role}</p>
                  </div>
                  <span className="text-[11px] font-bold text-[#D5FF40] shrink-0">Inspect</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 3: SPOTLIGHT */}
      {stageView === 'spotlight' && (
        <div className="w-full h-full flex flex-col items-center justify-between p-4">
          {activeOrbitCards[activeCardIndex] && (
            <div className="relative w-full max-w-3xl flex-1 max-h-[340px] rounded-2xl overflow-hidden border border-[#D5FF40]/45 bg-[#06080C] shadow-2xl flex items-center justify-center">
              <img
                src={activeOrbitCards[activeCardIndex].image}
                alt={activeOrbitCards[activeCardIndex].name}
                className="w-full h-full object-contain"
              />
              <button
                type="button"
                onClick={() => onSelectCard(activeOrbitCards[activeCardIndex])}
                className="absolute bottom-3 right-3 px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] text-xs font-bold flex items-center gap-1.5 shadow-[0_3px_0_#6E8B10] cursor-pointer"
              >
                <Eye className="size-3.5" />
                <span>Inspect Asset</span>
              </button>
            </div>
          )}

          <div className="w-full max-w-3xl flex items-center justify-center gap-2 pt-3 overflow-x-auto custom-scrollbar">
            {activeOrbitCards.map((char, index) => {
              const isSelected = activeCardIndex === index;
              return (
                <button
                  key={char.id || index}
                  type="button"
                  onClick={() => setActiveCardIndex(index)}
                  className={`relative w-24 h-14 rounded-xl overflow-hidden border transition-all cursor-pointer shrink-0 bg-[#06080C] ${
                    isSelected
                      ? 'border-[#D5FF40] ring-2 ring-[#D5FF40]/40'
                      : 'border-white/15 opacity-65 hover:opacity-100'
                  }`}
                >
                  <img src={char.image} alt={char.name} className="w-full h-full object-cover" />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
