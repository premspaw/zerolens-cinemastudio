import React from "react";
import { Mic2, Eye, ChevronDown } from "lucide-react";

interface StoryboardSceneInspectCardProps {
  activeIndex: number;
  voiceover?: string;
  visual?: string;
  sceneDetails: [string, any][];
}

export default function StoryboardSceneInspectCard({
  activeIndex,
  voiceover,
  visual,
  sceneDetails,
}: StoryboardSceneInspectCardProps) {
  // Closed by default — the creator expands only when they want the details.
  const [openIndex, setOpenIndex] = React.useState<number | null>(null);
  const detailsOpen = openIndex === activeIndex;
  return (
    <div className="font-['Geist',sans-serif]">
      {(voiceover || visual) && (
        <div className="border-t border-[#2A2E3D] bg-[#0C0C0E]/70">
          <button
            type="button"
            onClick={() => setOpenIndex(detailsOpen ? null : activeIndex)}
            aria-expanded={detailsOpen}
            className="flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2 text-left sm:px-4"
          >
            <span className="mono text-[8.5px] font-black uppercase tracking-widest text-[#949EBA]">
              Voiceover &amp; what you’ll see
            </span>
            <span className="inline-flex items-center gap-1 mono text-[8.5px] font-bold uppercase tracking-wider text-[#D5FF40]">
              {detailsOpen ? "Close" : "Expand"}
              <ChevronDown
                size={12}
                className={`transition-transform ${detailsOpen ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </span>
          </button>
          {detailsOpen && (
            <div className="space-y-2.5 px-3.5 pb-2.5 sm:px-4">
          {voiceover && (
            <div className="flex items-start gap-2">
              <Mic2 size={13} className="mt-0.5 shrink-0 text-[#D5FF40]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="mono text-[8.5px] font-black uppercase tracking-widest text-white">
                  Voiceover
                </p>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-[12.5px] leading-relaxed text-[#E6E8F0]">
                  {voiceover}
                </p>
              </div>
            </div>
          )}
          {visual && (
            <div className="flex items-start gap-2">
              <Eye size={13} className="mt-0.5 shrink-0 text-[#D5FF40]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="mono text-[8.5px] font-black uppercase tracking-widest text-white">
                  What you’ll see
                </p>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-[12.5px] leading-relaxed text-[#E6E8F0]">
                  {visual}
                </p>
              </div>
            </div>
          )}
            </div>
          )}
        </div>
      )}

      {sceneDetails.length > 0 && (
        <details key={activeIndex} className="group border-t border-[#2A2E3D]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2 text-[10.5px] font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5FF40] sm:px-4 bg-[#14161D] hover:bg-[#1A1D27] transition">
            <span>Explore motion &amp; sound</span>
            <ChevronDown
              size={13}
              className="text-[#D5FF40] transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <dl className="space-y-2 px-3.5 pb-3 sm:px-4 bg-[#14161D]">
            {sceneDetails.map(([label, value]) => (
              <div key={label}>
                <dt className="mono text-[8.5px] uppercase tracking-widest text-[#C0C2B8]">
                  {label}
                </dt>
                <dd className="mt-0.5 whitespace-pre-wrap break-words text-[11px] leading-normal text-white font-medium">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </div>
  );
}

