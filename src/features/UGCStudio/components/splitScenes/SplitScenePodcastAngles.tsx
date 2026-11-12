import React from 'react';

interface SplitScenePodcastAnglesProps {
  selectedPromptVariant: number;
  onSelectVariant: (index: number) => void;
  baseVisual: string;
  dialogue: string;
}

export default function SplitScenePodcastAngles({
  selectedPromptVariant,
  onSelectVariant,
  baseVisual,
  dialogue,
}: SplitScenePodcastAnglesProps) {
  const variants = [
    { label: '🎥 Wide Shot', prompt: `Wide two-shot: ${baseVisual} Both hosts visible, relaxed posture, natural conversation. The hosts are speaking: "${dialogue}"` },
    { label: '🎙️ Host 1 Close-up', prompt: `Medium close-up on HOST 1: ${baseVisual} HOST 1 is speaking, HOST 2 slightly blurred in background, eye contact with camera. The hosts are speaking: "${dialogue}"` },
    { label: '📐 Over-Shoulder', prompt: `Over-shoulder shot from behind HOST 2 looking at HOST 1: ${baseVisual} Dynamic conversational angle, product visible on desk. The hosts are speaking: "${dialogue}"` },
  ];

  return (
    <div className="space-y-1.5 pt-1.5 border-t border-white/5 font-['Poppins',sans-serif]">
      <p className="text-[7px] text-white/30 font-black uppercase tracking-widest text-left">Pick Camera Angle</p>
      <div className="grid grid-cols-3 gap-2">
        {variants.map((v, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onSelectVariant(i)}
            className={`text-left px-2.5 py-2 rounded-lg text-[8px] font-mono leading-tight transition-all border cursor-pointer ${
              selectedPromptVariant === i
                ? 'bg-[#D5FF40]/15 border-[#D5FF40]/50 text-[#D5FF40]'
                : 'bg-white/3 border-white/8 text-white/40 hover:text-white/70 hover:border-white/20'
            }`}
          >
            <span className="font-black block mb-0.5">{v.label}</span>
            <span className="opacity-60 block truncate">{v.prompt.substring(0, 45)}…</span>
          </button>
        ))}
      </div>
    </div>
  );
}

