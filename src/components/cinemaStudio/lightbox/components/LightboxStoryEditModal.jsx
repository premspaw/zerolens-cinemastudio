import React from 'react';
import { X, Palette, Sparkles, Loader2 } from 'lucide-react';

export function LightboxStoryEditModal({
  showEditStoryModal,
  setShowEditStoryModal,
  storyEditInstruction,
  setStoryEditInstruction,
  handleEditStory,
  isEditingStory
}) {
  if (!showEditStoryModal) return null;

  return (
    <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4">
      <div
        onClick={() => setShowEditStoryModal(false)}
        className="absolute inset-0 bg-black/85 backdrop-blur-md"
      />
      <div
        className="relative w-full max-w-md bg-[#0C0C0E] border border-white/10 rounded-2xl overflow-hidden shadow-2xl flex flex-col z-[100001] animate-glass-glow"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
          <h3 className="text-[10px] font-black text-white flex items-center gap-1.5 uppercase tracking-widest font-sans">
            <Palette className="w-3.5 h-3.5 text-[#D5FF40]" /> Edit Story Panel
          </h3>
          <button
            onClick={() => setShowEditStoryModal(false)}
            className="p-1 hover:bg-white/10 rounded-full transition-colors cursor-pointer"
          >
            <X size={14} className="text-[#C0C2B8]" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="p-2.5 bg-[#D5FF40]/5 border border-[#D5FF40]/15 rounded-xl text-[9px] leading-relaxed text-[#C0C2B8]">
            <span className="font-black text-[#D5FF40] uppercase tracking-wider block mb-0.5">ℹ Narrative Regeneration</span>
            Describe the specific change you want to apply to this shot (e.g., "Make it rain heavily", "Change shirt color to red", or "Add a glowing drone in the sky"). Gemini will regenerate this panel keeping character identity identical.
          </div>

          <div className="space-y-1.5">
            <label className="text-[8px] font-black text-[#C0C2B8] uppercase tracking-widest block font-sans">
              Editing Instructions / Brief
            </label>
            <textarea
              value={storyEditInstruction}
              onChange={e => setStoryEditInstruction(e.target.value)}
              placeholder="Describe the changes you want to apply..."
              rows={4}
              className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-white/20 outline-none focus:border-[#D5FF40]/50 resize-none font-sans"
            />
          </div>
        </div>

        <div className="px-4 py-3 bg-white/[0.01] border-t border-white/5 flex justify-end gap-2">
          <button
            onClick={() => setShowEditStoryModal(false)}
            className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-[9px] font-black uppercase tracking-wider rounded-lg transition-all text-[#C0C2B8] hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleEditStory}
            disabled={isEditingStory || !storyEditInstruction.trim()}
            className="px-3 py-1.5 bg-[#D5FF40] hover:bg-[#D5FF40]/90 disabled:bg-white/10 disabled:text-white/20 text-black text-[9px] font-black uppercase tracking-wider rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
          >
            {isEditingStory ? (
              <>
                <Loader2 size={10} className="animate-spin text-black" />
                <span>Regenerating...</span>
              </>
            ) : (
              <>
                <Sparkles size={10} className="text-black" />
                <span>Apply Edit (2⚡)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

