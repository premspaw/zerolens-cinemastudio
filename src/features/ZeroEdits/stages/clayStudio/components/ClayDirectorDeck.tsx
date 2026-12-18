import React from "react";
import { Film, Code2, Wand2, FileText, Sparkles, Check, Copy } from "lucide-react";
import { ClayTopicPreset } from "../clayStudioConstants";
import type { HeaderTab } from "@zeroedits/components/AppleDockNav";

interface ClayDirectorDeckProps {
  activeTab: "player" | "storyboard" | "prompts" | "guide";
  setActiveTab: (tab: "player" | "storyboard" | "prompts" | "guide") => void;
  currentPreset: ClayTopicPreset;
  renderTime: number;
  customTopic: string;
  setCustomTopic: (val: string) => void;
  isDirectingCustom: boolean;
  setIsDirectingCustom: (val: boolean) => void;
  storyboardJson: any;
  copiedKey: string | null;
  handleCopy: (text: string, key: string) => void;
  onSendScriptToStudio?: (scriptText: string, title?: string) => void;
  onSendToScriptBank?: (topic: string) => void;
  onSwitchToTab?: (tab: HeaderTab) => void;
}

export const ClayDirectorDeck: React.FC<ClayDirectorDeckProps> = ({
  activeTab,
  setActiveTab,
  currentPreset,
  renderTime,
  customTopic,
  setCustomTopic,
  isDirectingCustom,
  setIsDirectingCustom,
  storyboardJson,
  copiedKey,
  handleCopy,
  onSendScriptToStudio,
  onSendToScriptBank,
  onSwitchToTab,
}) => {
  return (
    <div className="lg:col-span-7 flex flex-col gap-4 font-['Poppins']">
      {/* Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-2 overflow-x-auto">
        {[
          { id: "player", label: "Overview & Controls", icon: <Film size={14} /> },
          { id: "storyboard", label: "Director Storyboard JSON", icon: <Code2 size={14} /> },
          { id: "prompts", label: "Veo / Kling / Seedance", icon: <Wand2 size={14} /> },
          { id: "guide", label: "Full Style Guide & Architecture", icon: <FileText size={14} /> },
        ].map((tab) => {
          const isTabActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-2 px-3 rounded-xl border text-[12px] font-bold flex items-center gap-1.5 transition-all shrink-0 ${
                isTabActive
                  ? "bg-[#D5FF40] text-black border-[#D5FF40] shadow-md shadow-[#D5FF40]/20"
                  : "bg-[#0C0C0E] text-[#C0C2B8] border-white/10 hover:border-white/30 hover:text-white"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Overview & Director Controls */}
      {activeTab === "player" && (
        <div className="flex flex-col gap-4">
          {/* Active Scene Breakdown */}
          <div className="bg-[#0C0C0E] border border-white/10 rounded-2xl p-4 shadow-xl">
            <h3 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
              <span>Active Preset: {currentPreset.title}</span>
              <span className="text-xl">{currentPreset.emoji}</span>
            </h3>
            <p className="text-[13px] text-[#C0C2B8] mb-3 leading-relaxed">
              {currentPreset.explanation}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
              <div className="bg-[#18181B] border border-white/10 rounded-xl p-3">
                <span className="font-bold text-[10px] uppercase text-[#D5FF40] block mb-0.5">
                  Hero Object & Personality
                </span>
                <p className="font-semibold text-white">{currentPreset.characterName}</p>
                <p className="text-[11px] text-[#C0C2B8] mt-0.5">{currentPreset.personality}</p>
              </div>

              <div className="bg-[#18181B] border border-white/10 rounded-xl p-3">
                <span className="font-bold text-[10px] uppercase text-[#D5FF40] block mb-0.5">
                  Tactile World Environment
                </span>
                <p className="font-semibold text-white">{currentPreset.worldDesc}</p>
              </div>
            </div>
          </div>

          {/* 5-Second Timeline Beat Breakdown */}
          <div className="bg-[#0C0C0E] border border-white/10 rounded-2xl p-4 shadow-xl">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-white mb-3">
              5-Second Directorial Execution Beat Sheet:
            </h4>

            <div className="space-y-2.5">
              {[
                {
                  time: "0.0s – 0.8s",
                  title: "The Drop & Squash Impact",
                  desc: `${currentPreset.characterName} drops onto peach clay table, squashes with spring physics (scaleX 1.38), bounces and settles.`,
                  active: renderTime < 0.8,
                },
                {
                  time: "0.8s – 1.6s",
                  title: "Word-by-Word Title Pop-In",
                  desc: `Title words pop with "${currentPreset.pillWord}" encased in a coral clay pill capsule. Eyes track and blink.`,
                  active: renderTime >= 0.8 && renderTime < 1.8,
                },
                {
                  time: "1.8s – 3.2s",
                  title: "Physical Counter & Clay Bar Fill",
                  desc: `A clay meter extrudes upward as the odometer spins up to "${currentPreset.metricNumber} ${currentPreset.metricLabel}".`,
                  active: renderTime >= 1.8 && renderTime < 3.2,
                },
                {
                  time: "3.0s – 4.2s",
                  title: "Subtitle Reveal & Celebratory Hop",
                  desc: `Subtitle card shows "${currentPreset.subtitleHighlight}" in gold pill while character hops joyfully.`,
                  active: renderTime >= 3.0,
                },
              ].map((beat, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-xl border transition-all flex items-start gap-3 ${
                    beat.active
                      ? "bg-[#D5FF40]/10 border-[#D5FF40]/40 shadow-sm"
                      : "bg-[#18181B]/60 border-white/5"
                  }`}
                >
                  <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded-md bg-black/60 border border-white/10 shrink-0 text-white">
                    {beat.time}
                  </span>
                  <div>
                    <p className="text-[12px] font-bold text-white">{beat.title}</p>
                    <p className="text-[11px] text-[#C0C2B8] mt-0.5">{beat.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Custom Topic Generator */}
          <div className="bg-[#0C0C0E] border border-white/10 rounded-2xl p-4 shadow-xl">
            <h4 className="text-base font-bold text-white mb-1">
              Direct Any Custom Script or Audio in Clay 3D
            </h4>
            <p className="text-[12px] text-[#C0C2B8] mb-3">
              Enter any fact, script, or voiceover text — the Clay Director Agent normalizes it into physical clay worlds.
            </p>

            <div className="flex flex-col gap-2.5">
              <input
                type="text"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="e.g. Sharks existed before trees, or paste custom voice script..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-black text-[13px] text-white focus:outline-none focus:border-[#D5FF40] placeholder:text-[#C0C2B8]/40 transition"
              />

              <div className="flex items-center gap-2">
                <button data-zl-action="generate"
                  onClick={() => {
                    if (!customTopic.trim()) return;
                    setIsDirectingCustom(true);
                    setTimeout(() => {
                      if (onSendScriptToStudio) {
                        onSendScriptToStudio(customTopic, customTopic.slice(0, 30));
                      }
                      setIsDirectingCustom(false);
                    }, 600);
                  }}
                  disabled={isDirectingCustom || !customTopic.trim()}
                  className="py-2 px-4 rounded-xl border border-[#D5FF40]/30 bg-[#D5FF40] text-black text-[12px] font-bold flex items-center gap-1.5 shadow-md shadow-[#D5FF40]/20 hover:scale-105 active:scale-95 transition disabled:opacity-50"
                >
                  <Sparkles size={13} />
                  <span>{isDirectingCustom ? "Directing Clay World..." : "Generate Clay Storyboard"}</span>
                </button>

                <button
                  onClick={() => {
                    if (onSendToScriptBank) {
                      onSendToScriptBank(customTopic || currentPreset.title);
                    } else if (onSwitchToTab) {
                      onSwitchToTab("script");
                    }
                  }}
                  className="py-2 px-3.5 rounded-xl border border-white/10 bg-[#18181B] text-white text-[12px] font-bold hover:bg-white/10 transition"
                >
                  <span>Send to Script Bank</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Storyboard JSON */}
      {activeTab === "storyboard" && (
        <div className="bg-[#0C0C0E] border border-white/10 rounded-2xl p-4 shadow-xl flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">
                Deterministic Storyboard Schema (`clay-v1`)
              </h3>
              <p className="text-[12px] text-[#C0C2B8]">
                Structured JSON emitted by Claude / Meta Wonder Director Agent for Remotion compositing.
              </p>
            </div>
            <button
              onClick={() => handleCopy(JSON.stringify(storyboardJson, null, 2), "storyboard")}
              className="py-1.5 px-3 rounded-xl border border-white/10 bg-[#18181B] hover:bg-white/10 text-[12px] font-bold flex items-center gap-1.5 transition text-white"
            >
              {copiedKey === "storyboard" ? <Check size={14} className="text-[#D5FF40]" /> : <Copy size={14} />}
              <span>{copiedKey === "storyboard" ? "Copied JSON" : "Copy JSON"}</span>
            </button>
          </div>

          <pre className="font-mono text-[11px] leading-relaxed bg-black/60 text-[#D5FF40] p-4 rounded-xl overflow-x-auto max-h-[460px] border border-white/10">
            {JSON.stringify(storyboardJson, null, 2)}
          </pre>
        </div>
      )}

      {/* TAB 3: Video Model Prompts (Veo / Kling / Seedance) */}
      {activeTab === "prompts" && (
        <div className="bg-[#0C0C0E] border border-white/10 rounded-2xl p-4 shadow-xl flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-white">
              Master Generation Prompts for Video Models
            </h3>
            <p className="text-[12px] text-[#C0C2B8]">
              Tested formulas for Google Veo, Kling 1.5, and Seedance image-to-video pipelines.
            </p>
          </div>

          {/* Master Prompt Card */}
          <div className="bg-[#18181B] border border-white/10 rounded-xl p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold text-[#D5FF40] uppercase">
                Veo / Kling / Seedance Master Prompt (5s 9:16)
              </span>
              <button
                onClick={() => handleCopy(currentPreset.masterPrompt, "masterPrompt")}
                className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-md border border-white/10 bg-black/60 hover:bg-black text-white flex items-center gap-1 transition"
              >
                {copiedKey === "masterPrompt" ? <Check size={13} className="text-[#D5FF40]" /> : <Copy size={13} />}
                <span>{copiedKey === "masterPrompt" ? "Copied" : "Copy Prompt"}</span>
              </button>
            </div>
            <p className="text-[12px] leading-relaxed text-white font-medium bg-black/40 p-3 rounded-lg border border-white/5">
              {currentPreset.masterPrompt}
            </p>
          </div>

          {/* Prompt Engineering Formula Breakdown */}
          <div className="border border-white/10 rounded-xl p-4 bg-[#18181B]">
            <h4 className="text-[11px] font-bold uppercase text-white mb-2">
              The Clay 3D Prompt Formula:
            </h4>
            <div className="space-y-1.5 text-[12px] text-[#C0C2B8]">
              <p>
                <strong className="text-white">1. Core Style Block:</strong>{" "}
                <code className="text-[#D5FF40]">Handmade claymation 3D, 9:16, stop-motion feel at 12 fps.</code>
              </p>
              <p>
                <strong className="text-white">2. Character & Action:</strong>{" "}
                <code className="text-[#D5FF40]">Smiling [Hero Object] character with big glossy bead eyes drops onto soft peach clay table, squashes and bounces.</code>
              </p>
              <p>
                <strong className="text-white">3. Material & Lighting:</strong>{" "}
                <code className="text-[#D5FF40]">Plasticine texture with visible thumbprints, soft studio three-point lighting, subtle grain, warm cream and amber palette.</code>
              </p>
              <p>
                <strong className="text-white">4. Camera & Timing:</strong>{" "}
                <code className="text-[#D5FF40]">Slow camera push-in. High quality, miniature tabletop diorama aesthetic.</code>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Style Guide & Architecture */}
      {activeTab === "guide" && (
        <div className="bg-[#0C0C0E] border border-white/10 rounded-2xl p-4 shadow-xl flex flex-col gap-5 max-h-[620px] overflow-y-auto">
          <div>
            <h3 className="text-lg font-bold text-white">
              Clay 3D Reusable Style Guide & Architecture
            </h3>
            <p className="text-[12px] text-[#C0C2B8]">
              Permanent specification for the 3-layer video production pipeline.
            </p>
          </div>

          {/* Part 1: Script Style */}
          <div className="border border-white/10 rounded-xl p-4 bg-[#18181B]">
            <h4 className="text-base font-bold text-[#D5FF40] mb-2">
              Part 1: Script Style Guide
            </h4>
            <ul className="space-y-2 text-[12px] text-[#C0C2B8]">
              <li>
                <strong className="text-white">• 1.5s Hook Ownership:</strong> The strongest visual (drop + squash) and the punchiest fact go first (e.g. &quot;Honey never spoils.&quot;).
              </li>
              <li>
                <strong className="text-white">• Everyday Physical Metaphors:</strong> Every scientific or historical fact is embodied by a single everyday object with eyes and an indented smile.
              </li>
              <li>
                <strong className="text-white">• 4-Beat Structure:</strong> Hook (0–2.5s) → Physical Proof (2.5–12s) → Mechanism Twist (12–22s) → Lingering Takeaway (22–30s).
              </li>
              <li>
                <strong className="text-white">• Pacing:</strong> 2.2 to 2.6 words per second (130–155 WPM). Let sound effects and character hops breathe.
              </li>
            </ul>
          </div>

          {/* Part 2: Animation Style */}
          <div className="border border-white/10 rounded-xl p-4 bg-[#18181B]">
            <h4 className="text-base font-bold text-[#D5FF40] mb-2">
              Part 2: Animation & Clay Material Bible
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
              {[
                { label: "Peach Base", hex: "#FBE8D3" },
                { label: "Terracotta Pill", hex: "#E76F51" },
                { label: "Warm Amber", hex: "#F4A261" },
                { label: "Gold Metric", hex: "#E9C46A" },
              ].map((color, idx) => (
                <div key={idx} className="p-2 rounded-lg border border-white/10 flex items-center gap-2 bg-black/40">
                  <div className="w-5 h-5 rounded-md border border-white/20" style={{ backgroundColor: color.hex }} />
                  <div>
                    <p className="text-[10px] font-bold text-white leading-tight">{color.label}</p>
                    <p className="font-mono text-[9px] text-[#C0C2B8]">{color.hex}</p>
                  </div>
                </div>
              ))}
            </div>
            <ul className="space-y-1.5 text-[12px] text-[#C0C2B8]">
              <li>
                <strong className="text-white">• Squash & Stretch:</strong> ScaleX expands to 1.35 on table impact while ScaleY compresses to 0.65, followed by damped spring oscillation.
              </li>
              <li>
                <strong className="text-white">• Text & Numbers in Remotion:</strong> Video models make only the clay background/character. Remotion handles all exact text, pill capsules, and counters deterministically.
              </li>
            </ul>
          </div>

          {/* Part 3: Architecture & Tools */}
          <div className="border border-white/10 rounded-xl p-4 bg-[#18181B]">
            <h4 className="text-base font-bold text-white mb-2">
              Part 3: Toolchain & Stack Requirements
            </h4>
            <div className="space-y-2 text-[12px] text-[#C0C2B8]">
              <p>
                <strong className="text-white">1. Input Normalizer:</strong> Whisper (WhisperX / wav2vec2) for word timestamps + ElevenLabs / Google Cloud TTS.
              </p>
              <p>
                <strong className="text-white">2. Director Agent:</strong> Claude API or Meta Wonder producing deterministic Storyboard JSON.
              </p>
              <p>
                <strong className="text-white">3. Asset & Motion:</strong> Veo, Kling, Seedance (for hero shots) + Remotion spring rigs (for filler/charts).
              </p>
              <p>
                <strong className="text-white">4. Compositor & Audio:</strong> Remotion (React) for overlays + FFmpeg for voiceover ducking and audio SFX cues.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

