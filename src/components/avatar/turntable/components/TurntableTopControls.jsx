import React from 'react';
import { ArrowLeft, Layers, LayoutGrid, Monitor } from 'lucide-react';
import { cn } from '../../../../lib/utils';

export default function TurntableTopControls({
  generatedImage,
  onBackToStage,
  stageView,
  setStageView,
  cardCount = 0,
}) {
  if (!generatedImage && cardCount === 0) {
    return null;
  }

  return (
    <div className="flex items-center gap-2 font-sans">
      {generatedImage ? (
        <button
          type="button"
          onClick={onBackToStage}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-[#07090D]/90 hover:bg-[#141824] border border-white/[0.12] shadow-[inset_0_2px_6px_rgba(0,0,0,0.85),0_8px_24px_rgba(0,0,0,0.5)] backdrop-blur-xl text-[11px] font-bold text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="size-3.5 text-[#D5FF40]" />
          <span>Back to Stage</span>
        </button>
      ) : (
        <div className="flex items-center p-1 rounded-2xl bg-[#07090D]/90 border border-white/[0.1] shadow-[inset_0_2px_6px_rgba(0,0,0,0.85),0_8px_24px_rgba(0,0,0,0.5)] backdrop-blur-xl gap-1">
          {[
            { id: 'spatial', label: '3D Deck', icon: Layers },
            { id: 'wall', label: 'Grid Wall', icon: LayoutGrid },
            { id: 'spotlight', label: 'Spotlight', icon: Monitor },
          ].map((view) => {
            const Icon = view.icon;
            const isActive = stageView === view.id;
            return (
              <button
                key={view.id}
                type="button"
                onClick={() => setStageView(view.id)}
                className={cn(
                  'flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer',
                  isActive
                    ? 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] shadow-[0_2px_0_#769412]'
                    : 'text-[#9CA3AF] hover:text-white hover:bg-white/[0.06]'
                )}
              >
                <Icon className="size-3.5" />
                <span>{view.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
