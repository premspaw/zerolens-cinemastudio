import React from "react";
import { type ScriptDraft, type ScriptHook } from "../types";

interface ScriptEditorStoryQuestionsProps {
  activeDraft: ScriptDraft;
  hookOptions: ScriptHook[];
  activeCtas: string[];
  chatLoading: boolean;
  onSendToZ: (instruction: string) => void;
}

export default function ScriptEditorStoryQuestions({
  activeDraft,
  hookOptions,
  activeCtas,
  chatLoading,
  onSendToZ,
}: ScriptEditorStoryQuestionsProps) {
  return (
    <div className="space-y-2.5 font-['Poppins',sans-serif]">
      {/* Hook and Ending options */}
      <div className="rounded-[16px] border border-[#2A2E3D] bg-[#14161D] p-3 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[8px] font-black uppercase tracking-wider text-[#D5FF40]">
            {activeDraft.hooks?.length ? "Try a Hook" : "Hook Style"}
          </span>
          {hookOptions.map((hook, index) => (
            <button
              key={`${hook.hookText}-${index}`}
              type="button"
              title={hook.whyItWorks || hook.badge || hook.hookText}
              onClick={() =>
                void onSendToZ(
                  activeDraft.hooks?.length
                    ? `Use this spoken hook as the opening: ${hook.hookText}. Keep the remaining script faithful to my memory and voice.`
                    : `Rewrite the opening using this hook direction: ${hook.hookText}. Keep the actual wording natural and faithful to my memory and voice.`
                )
              }
              disabled={chatLoading}
              className="max-w-[42%] truncate rounded-full border border-[#2A2E3D] bg-[#0A0B0E] px-2.5 py-0.5 text-[8.5px] font-medium text-[#C0C2B8] transition hover:border-[#D5FF40] hover:text-white disabled:opacity-40 cursor-pointer"
            >
              {hook.hookText}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#2A2E3D]/40">
          <span className="text-[8px] font-black uppercase tracking-wider text-[#C0C2B8]">
            Ending CTA
          </span>
          {activeCtas.map((cta) => (
            <button
              key={cta}
              type="button"
              onClick={() =>
                void onSendToZ(
                  `Revise the ending to invite this response naturally: ${cta}`
                )
              }
              disabled={chatLoading}
              className="rounded-full border border-[#2A2E3D] bg-[#0A0B0E] px-2.5 py-0.5 text-[8.5px] font-medium text-[#C0C2B8] transition hover:border-[#D5FF40] hover:text-white disabled:opacity-40 cursor-pointer"
            >
              {cta}
            </button>
          ))}
        </div>
      </div>

      {/* Story questions from Z */}
      {activeDraft.storyQuestions && activeDraft.storyQuestions.length > 0 && (
        <section
          aria-label="Z story questions"
          className="rounded-[16px] border border-[#2A2E3D] bg-[#14161D] p-3 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[8.5px] font-black uppercase tracking-[.13em] text-[#D5FF40]">
              Z wants to clarify
            </p>
            <span className="text-[8px] text-[#C0C2B8]">Choose direction for next pass</span>
          </div>
          <div className="space-y-2">
            {activeDraft.storyQuestions.map((item, qIdx) => (
              <div key={`${qIdx}-${item.question}`} className="rounded-[12px] bg-[#0A0B0E] border border-[#2A2E3D] p-2.5">
                <p className="text-[10px] font-bold text-white leading-snug">
                  {item.question}
                </p>
                {item.context && (
                  <p className="mt-0.5 text-[8px] leading-snug text-[#C0C2B8]">
                    {item.context}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {item.options.map((option, optIdx) => (
                    <button
                      key={`${optIdx}-${option.label}`}
                      type="button"
                      onClick={() =>
                        void onSendToZ(
                          `For this revision, answer Z's story question “${item.question}” with this direction: ${option.direction}. Keep the rest grounded in my original story and voice.`
                        )
                      }
                      disabled={chatLoading}
                      title={option.direction}
                      className="rounded-full border border-[#2A2E3D] bg-[#14161D] px-2.5 py-1 text-[8px] font-bold text-[#D5FF40] transition hover:bg-[#D5FF40] hover:text-[#0A0B0E] disabled:opacity-45 cursor-pointer"
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

