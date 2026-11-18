import React from 'react';
import { Sliders, Wand2, Volume2 } from 'lucide-react';
import { cn } from '../../../lib/utils';

export default function SettingsPreferencesTab({
  defaultEngine,
  setDefaultEngine,
  defaultAspect,
  setDefaultAspect,
  defaultRes,
  setDefaultRes,
  autoMcpEnhance,
  setAutoMcpEnhance,
  autoAudio,
  setAutoAudio,
  handleSavePreferences
}) {
  return (
    <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-black/40 border border-white/[0.08] backdrop-blur-xl space-y-4 sm:space-y-6 font-['Poppins',sans-serif]">
      <div>
        <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#D5FF40]" />
          <span>Studio AI Engine &amp; Render Defaults</span>
        </h3>
        <p className="text-xs text-[#C0C2B8] font-mono mt-0.5">Customize your preferred defaults for the Studio generator.</p>
      </div>

      <div className="space-y-4 max-w-xl">
        {/* Default Engine */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300">
            Default Video Model
          </label>
          <select
            value={defaultEngine}
            onChange={(e) => setDefaultEngine(e.target.value)}
            className="w-full bg-[#0a0a10] border border-white/15 focus:border-[#D5FF40] rounded-xl p-3 text-xs text-white outline-none font-medium cursor-pointer"
          >
            <option value="gemini-omni-1.2-flash">Google Gemini Omni 1.2 Flash (Multimodal Keyframes)</option>
            <option value="kling-motion">Kling 3.0 Motion Control (Subject Image + Motion Driver)</option>
            <option value="veo-3.1-preview">Veo 3.1 Cinema Engine (High-Fidelity)</option>
          </select>
        </div>

        {/* Default Aspect Ratio */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300">
            Default Framing &amp; Aspect Ratio
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: '16:9 Widescreen', val: '16:9' },
              { label: '9:16 Portrait Reel', val: '9:16' },
              { label: '1:1 Square Post', val: '1:1' }
            ].map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => setDefaultAspect(opt.val)}
                className={cn(
                  "py-2.5 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold border transition-all cursor-pointer select-none truncate text-center",
                  defaultAspect === opt.val
                    ? "bg-[#D5FF40]/15 border-[#D5FF40]/60 text-[#D5FF40] shadow-[0_0_15px_rgba(213,255,64,0.15)] font-black"
                    : "bg-black/50 border-white/10 text-[#C0C2B8] hover:text-white"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Default Output Resolution */}
        {setDefaultRes && (
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300">
              Default Output Resolution
            </label>
            <div className="grid grid-cols-3 gap-2">
              {['480p', '720p', '1080p'].map((resOpt) => (
                <button
                  key={resOpt}
                  type="button"
                  onClick={() => setDefaultRes(resOpt)}
                  className={cn(
                    "py-2.5 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold border transition-all cursor-pointer select-none truncate text-center",
                    defaultRes === resOpt
                      ? "bg-[#D5FF40]/15 border-[#D5FF40]/60 text-[#D5FF40] shadow-[0_0_15px_rgba(213,255,64,0.15)] font-black"
                      : "bg-black/50 border-white/10 text-[#C0C2B8] hover:text-white"
                  )}
                >
                  {resOpt}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Auto Prompt Enhancer */}
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.02] border border-white/[0.08] gap-3">
          <div className="space-y-0.5">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <Wand2 size={13} className="text-[#D5FF40] shrink-0" /> Auto-Enhance Studio Prompts
            </span>
            <p className="text-[11px] text-[#C0C2B8]">
              Expands prompts with cinematic camera direction and lighting keywords.
            </p>
          </div>
          <input
            type="checkbox"
            checked={autoMcpEnhance}
            onChange={(e) => setAutoMcpEnhance(e.target.checked)}
            className="w-4 h-4 accent-[#D5FF40] cursor-pointer shrink-0"
          />
        </div>

        {/* Audio Auto-Gen */}
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.02] border border-white/[0.08] gap-3">
          <div className="space-y-0.5">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <Volume2 size={13} className="text-cyan-400 shrink-0" /> Default Synchronized Sound Audio Track
            </span>
            <p className="text-[11px] text-[#C0C2B8]">
              Automatically produces native sound design for generated video clips.
            </p>
          </div>
          <input
            type="checkbox"
            checked={autoAudio}
            onChange={(e) => setAutoAudio(e.target.checked)}
            className="w-4 h-4 accent-[#D5FF40] cursor-pointer shrink-0"
          />
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={handleSavePreferences}
            className="px-5 sm:px-6 py-2.5 rounded-xl bg-[#D5FF40] hover:bg-[#e4ff70] text-black font-black text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(213,255,64,0.3)] transition-all cursor-pointer active:scale-95"
          >
            Save Studio Preferences
          </button>
        </div>
      </div>
    </div>
  );
}

