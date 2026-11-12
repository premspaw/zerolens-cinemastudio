import React from "react";
import { Bot, Mic, MicOff, Send } from "lucide-react";

interface StoryBankZeeCoWriterProps {
  zeeConversation: any[];
  isRefiningWithMeta: boolean;
  handleSendMessageToZee: (promptOverride?: string) => void;
  handleToggleCoWriteMic: () => void;
  isListeningCoWrite: boolean;
  coWriteInput: string;
  setCoWriteInput: (text: string) => void;
}

const TUNING_PILLS = [
  { label: "3s Authentic Hook ⚡", prompt: "Make the 3-second hook sharper using my authentic memory" },
  { label: "Cleanest Gallery B-Roll 🎞️", prompt: "Extract cleanest stable 1.5s–3.5s gallery B-roll windows" },
  { label: "WhisperX Timing 🎙️", prompt: "Anchor the timeline to my natural spoken A-Roll rhythm" },
  { label: "Seamless Loop Payoff ↻", prompt: "Pace the closing line so it seamlessly loops back into the opening frame" },
  { label: "ZeroLens Memory Tags 🏷️", prompt: "Add minimal ZeroLensAI memory tags like WhatsApp Voice Note • 11:42 PM" },
  { label: "Vulnerable Confession ☕", prompt: "Make it more vulnerable and deeply human without synthetic cliches" },
];

export default function StoryBankZeeCoWriter({
  zeeConversation,
  isRefiningWithMeta,
  handleSendMessageToZee,
  handleToggleCoWriteMic,
  isListeningCoWrite,
  coWriteInput,
  setCoWriteInput,
}: StoryBankZeeCoWriterProps) {
  return (
    <div className="rounded-[20px] border border-[#2A2E3D] bg-[#14161D] p-3.5 sm:p-4 shadow-sm font-['Poppins',sans-serif]">
      {/* Zee Header */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#2A2E3D]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-[#0C0C0E] border border-[#2A2E3D] text-[#D5FF40] grid place-items-center relative">
            <Bot size={16} />
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#D5FF40] ring-2 ring-[#0C0C0E] animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-[13px] text-white">
                ZAI (Z) • Autonomous Director for ZeroLensAI
              </span>
              <span className="px-2 py-0.2 rounded-full bg-[#0C0C0E] border border-[#2A2E3D] text-[#D5FF40] text-[9px] mono">
                LIVE MEMORY DIRECTOR
              </span>
            </div>
            <p className="text-[11px] text-[#C0C2B8]">
              ZeroLensAI Memory Bank Director — mines raw WhatsApp notes &amp; voices, anchors A-Roll &amp; slices cleanest Gallery moments
            </p>
          </div>
        </div>

        <span className="text-[10px] mono text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-500/30">
          ● Listening &amp; ready
        </span>
      </div>

      {/* Conversation Thread */}
      <div className="py-2.5 space-y-2 max-h-[180px] overflow-y-auto">
        {zeeConversation.map((msg, i) => (
          <div
            key={i}
            className={`flex gap-2 items-start ${
              msg.sender === "prem" ? "justify-end" : "justify-start"
            }`}
          >
            {msg.sender === "zee" && (
              <div className="w-6 h-6 rounded-full bg-[#0C0C0E] border border-[#2A2E3D] text-[#D5FF40] grid place-items-center text-[10px] font-bold shrink-0 mt-0.5">
                Z
              </div>
            )}
            <div
              className={`rounded-[14px] px-3 py-2 text-[12px] leading-snug max-w-[85%] ${
                msg.sender === "prem"
                  ? "bg-[#D5FF40] text-[#0A0B0E] font-medium rounded-tr-none shadow-xs"
                  : "bg-[#0C0C0E] border border-[#2A2E3D] text-white rounded-tl-none shadow-xs"
              }`}
            >
              <p>{msg.text}</p>
              <span
                className={`text-[9px] mono block mt-1 ${
                  msg.sender === "prem" ? "text-[#0A0B0E]/70" : "text-[#C0C2B8]"
                }`}
              >
                {msg.time}
              </span>
            </div>
            {msg.sender === "prem" && (
              <div className="w-6 h-6 rounded-full bg-[#D5FF40] text-[#0A0B0E] grid place-items-center text-[10px] font-bold shrink-0 mt-0.5">
                P
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Quick One-Tap Brainstorming Pills */}
      <div className="pt-2 border-t border-[#2A2E3D]">
        <p className="text-[10px] mono text-[#C0C2B8] mb-1.5 uppercase tracking-wider">
          Quick Director Tuning (1-Tap):
        </p>
        <div className="flex items-center gap-1.5 flex-wrap">
          {TUNING_PILLS.map((pill) => (
            <button
              key={pill.label}
              type="button"
              disabled={isRefiningWithMeta}
              onClick={() => handleSendMessageToZee(pill.prompt)}
              className="px-2.5 py-1 rounded-full bg-[#0C0C0E] border border-[#2A2E3D] hover:border-[#D5FF40] text-[11px] mono text-[#C0C2B8] hover:text-white transition active:scale-95 cursor-pointer shadow-xs disabled:opacity-50"
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Two-Way Input Bar (Mic + Text + Send) */}
      <div className="mt-2.5 flex items-center gap-1.5 bg-[#0C0C0E] rounded-full border border-[#2A2E3D] p-1 shadow-xs">
        <button
          type="button"
          onClick={handleToggleCoWriteMic}
          title="Dictate changes to Zee"
          className={`w-8 h-8 rounded-full grid place-items-center shrink-0 transition cursor-pointer ${
            isListeningCoWrite
              ? "bg-rose-500 text-white animate-pulse"
              : "bg-[#14161D] text-[#D5FF40] hover:bg-[#D5FF40] hover:text-[#0A0B0E]"
          }`}
        >
          {isListeningCoWrite ? <MicOff size={13} /> : <Mic size={13} />}
        </button>

        <input
          type="text"
          value={coWriteInput}
          onChange={(e) => setCoWriteInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSendMessageToZee()}
          placeholder={`Ask Zee to change anything (e.g. "make the opening hit harder", "sound like my 2am voice note")...`}
          className="flex-1 bg-transparent px-2 text-[12px] text-white placeholder:text-[#C0C2B8]/40 focus:outline-none"
        />

        <button
          type="button"
          disabled={isRefiningWithMeta || !coWriteInput.trim()}
          onClick={() => handleSendMessageToZee()}
          className="h-8 px-3.5 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] border border-[#2A2E3D] text-[#0A0B0E] text-[11px] mono font-bold flex items-center gap-1 cursor-pointer disabled:opacity-30 transition"
        >
          <span>{isRefiningWithMeta ? "Tuning..." : "Send to Zee"}</span>
          <Send size={11} />
        </button>
      </div>
    </div>
  );
}

