import React from "react";
import { createPortal } from "react-dom";
import { Check, Clock, Cpu, Mic, Languages, UserCheck, ChevronDown, Search, X, Film } from "lucide-react";
import { useAppStore } from "../../../../store";
import {
  type EngineType,
  type FormatType,
  type TimingType,
  type VoiceType,
  ENGINE_OPTIONS,
  FORMAT_OPTIONS,
  AUTO_EDIT_TEMPLATE_OPTIONS,
  TIMING_OPTIONS,
  VOICE_LANGUAGES,
  VOICE_OPTIONS,
  voiceLangOf,
} from "../../types";

interface ConsolePopoversProps {
  anchorContainerRef?: React.RefObject<HTMLDivElement | null>;
  activePopover: "format" | "engine" | "timing" | "voice" | null;
  setActivePopover: (v: "format" | "engine" | "timing" | "voice" | null) => void;
  studioMode: "create" | "autoEdit";
  autoEditTemplate: "cutout" | "storyExplainer" | "auto" | "clay3d" | "motion3d" | "gallery";
  setAutoEditTemplate: (t: any) => void;
  engine?: EngineType;
  setEngine?: (e: EngineType) => void;
  format: FormatType;
  setFormat: (f: FormatType) => void;
  timing: TimingType;
  setTiming: (t: TimingType) => void;
  voice: VoiceType;
  setVoice: (v: VoiceType) => void;
  voiceEnabled: boolean;
  setVoiceEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  onOpenTemplateHouse?: () => void;
}

const VoicePopContent: React.FC<{
  voice: VoiceType;
  setVoice: (v: VoiceType) => void;
  voiceEnabled: boolean;
  setVoiceEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  onClose?: () => void;
}> = ({ voice, setVoice, voiceEnabled, setVoiceEnabled, onClose }) => {
  const [openVoiceDropup, setOpenVoiceDropup] = React.useState<"language" | "character" | null>(null);

  const currentLang = voiceLangOf(voice);
  const activeLangObj =
    VOICE_LANGUAGES.find((l) => l.id === currentLang) || VOICE_LANGUAGES[0];
  const activeCharObj =
    VOICE_OPTIONS.find((v) => v.id === voice) || VOICE_OPTIONS[0];
  const [characterSearch, setCharacterSearch] = React.useState("");
  const charactersForCurrentLang = React.useMemo(
    () => VOICE_OPTIONS.filter((v) => v.lang === currentLang),
    [currentLang]
  );
  const filteredCharacters = React.useMemo(() => {
    if (!characterSearch.trim()) return charactersForCurrentLang;
    const q = characterSearch.toLowerCase().trim();
    return charactersForCurrentLang.filter(
      (c) =>
        c.characterName.toLowerCase().includes(q) ||
        c.persona.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q)
    );
  }, [charactersForCurrentLang, characterSearch]);

  return (
    <div className="space-y-2.5 p-1 font-sans">
      {/* Header with compact Voice ON/OFF switch & close button */}
      <div className="px-2 py-1.5 flex items-center justify-between border-b border-[#242938]/60 pb-2">
        <div className="flex items-center gap-1.5 mono text-[11px] uppercase tracking-widest text-[#C0C2B8] font-bold">
          <Mic size={13} className="text-[#D5FF40]" />
          <span>Voiceover Narration</span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Compact Toggle Switch beside the label */}
          <button
            type="button"
            role="switch"
            aria-checked={voiceEnabled}
            onClick={() => setVoiceEnabled((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border transition cursor-pointer ${
              voiceEnabled
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                : "bg-[#181C26] border-[#242938] text-[#717B94] hover:border-[#D5FF40]/30"
            }`}
            title={voiceEnabled ? "Click to mute voiceover" : "Click to enable voiceover"}
          >
            <span className="mono text-[8.5px] font-bold uppercase tracking-wider">
              {voiceEnabled ? "Voice ON" : "Voice OFF"}
            </span>
            <span
              className={`relative inline-block w-6 h-3.5 rounded-full transition-colors shrink-0 ${
                voiceEnabled ? "bg-emerald-400" : "bg-[#2A2E3D]"
              }`}
            >
              <span
                className={`absolute top-0.5 w-2.5 h-2.5 rounded-full bg-[#0A0B0E] transition-all shadow-sm ${
                  voiceEnabled ? "left-[12px]" : "left-0.5"
                }`}
              />
            </span>
          </button>

          {/* Close button */}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Close voice selection"
              className="p-1 rounded-md text-[#717B94] hover:text-white hover:bg-[#1C1F2B] transition cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Drop-up 1: Language Selection */}
      <div className="space-y-1">
        <div className="flex items-center justify-between px-1">
          <span className="mono text-[10px] uppercase tracking-wider text-[#717B94] font-semibold flex items-center gap-1">
            <Languages size={11} className="text-[#D5FF40]" />
            <span>Language Selection</span>
          </span>
          <span className="mono text-[9px] text-[#D5FF40] font-bold">
            {activeLangObj.flag} {activeLangObj.label}
          </span>
        </div>

        <button
          type="button"
          onClick={() =>
            setOpenVoiceDropup((prev) => (prev === "language" ? null : "language"))
          }
          className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition cursor-pointer ${
            openVoiceDropup === "language"
              ? "bg-[#181C26] border-[#D5FF40] shadow-[0_0_12px_rgba(213,255,64,0.12)]"
              : "bg-[#0F1118] border-[#242938] hover:border-[#D5FF40]/40 text-white"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-[17px]">{activeLangObj.flag}</span>
            <div className="min-w-0">
              <span className="block text-[12.5px] font-bold text-white truncate">
                {activeLangObj.label}
              </span>
              <span className="block mono text-[9.5px] text-[#717B94] truncate">
                {activeLangObj.nativeLabel
                  ? `${activeLangObj.nativeLabel} • ${activeLangObj.category === "international" ? "International" : "Indian Local"}`
                  : activeLangObj.category === "international"
                  ? "International Language"
                  : "Indian Local Language"}
              </span>
            </div>
          </div>
          <ChevronDown
            size={14}
            className={`text-[#717B94] transition-transform duration-200 shrink-0 ${
              openVoiceDropup === "language" ? "rotate-180 text-[#D5FF40]" : ""
            }`}
          />
        </button>

        {/* Expanded Language Drop-up List */}
        {openVoiceDropup === "language" && (
          <div className="p-2 rounded-xl bg-[#090B10] border border-[#2A2E3D] space-y-2 max-h-[220px] overflow-y-auto scrollbar-thin shadow-2xl animate-popover">
            {/* International Languages */}
            <div>
              <div className="px-2 py-1 mono text-[9px] uppercase tracking-wider text-[#647087] font-bold flex items-center justify-between">
                <span>International &amp; Multilingual</span>
                <span className="text-[#D5FF40] font-semibold">
                  {VOICE_LANGUAGES.filter((l) => l.category === "international").length} categories
                </span>
              </div>
              <div className="space-y-0.5 mt-0.5">
                {VOICE_LANGUAGES.filter((l) => l.category === "international").map((lang) => {
                  const isSel = currentLang === lang.id;
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => {
                        const firstVoice = VOICE_OPTIONS.find((v) => v.lang === lang.id);
                        if (firstVoice) setVoice(firstVoice.id);
                        setVoiceEnabled(true);
                        setOpenVoiceDropup("character");
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition cursor-pointer ${
                        isSel
                          ? "bg-[#D5FF40] text-[#0A0B0E] font-bold shadow-xs"
                          : "hover:bg-[#151923] text-white"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[15px]">{lang.flag}</span>
                        <span className="text-[12px] truncate">{lang.label}</span>
                        {lang.nativeLabel && (
                          <span
                            className={`text-[10px] ${
                              isSel ? "text-[#0A0B0E]/70" : "text-[#647087]"
                            }`}
                          >
                            ({lang.nativeLabel})
                          </span>
                        )}
                      </div>
                      {isSel && <Check size={14} className="text-[#0A0B0E] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Indian Local Languages */}
            <div className="pt-1.5 border-t border-[#1C1F2B]">
              <div className="px-2 py-1 mono text-[9px] uppercase tracking-wider text-[#647087] font-bold flex items-center justify-between">
                <span>Indian Local Languages</span>
                <span className="text-[#D5FF40] font-semibold">
                  {VOICE_LANGUAGES.filter((l) => l.category === "indian").length} languages
                </span>
              </div>
              <div className="space-y-0.5 mt-0.5">
                {VOICE_LANGUAGES.filter((l) => l.category === "indian").map((lang) => {
                  const isSel = currentLang === lang.id;
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => {
                        const firstVoice = VOICE_OPTIONS.find((v) => v.lang === lang.id);
                        if (firstVoice) setVoice(firstVoice.id);
                        setVoiceEnabled(true);
                        setOpenVoiceDropup("character");
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition cursor-pointer ${
                        isSel
                          ? "bg-[#D5FF40] text-[#0A0B0E] font-bold shadow-xs"
                          : "hover:bg-[#151923] text-white"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[15px]">{lang.flag}</span>
                        <span className="text-[12px] truncate">{lang.label}</span>
                        {lang.nativeLabel && (
                          <span
                            className={`text-[10px] ${
                              isSel ? "text-[#0A0B0E]/70" : "text-[#647087]"
                            }`}
                          >
                            ({lang.nativeLabel})
                          </span>
                        )}
                      </div>
                      {isSel && <Check size={14} className="text-[#0A0B0E] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Drop-up 2: Character Selection */}
      <div className="space-y-1">
        <div className="flex items-center justify-between px-1">
          <span className="mono text-[10px] uppercase tracking-wider text-[#717B94] font-semibold flex items-center gap-1">
            <UserCheck size={11} className="text-[#D5FF40]" />
            <span>Character Selection</span>
          </span>
          <span className="mono text-[9px] text-[#D5FF40] font-bold">
            {activeCharObj?.characterName || "Select"}
          </span>
        </div>

        <button
          type="button"
          onClick={() =>
            setOpenVoiceDropup((prev) => (prev === "character" ? null : "character"))
          }
          className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition cursor-pointer ${
            openVoiceDropup === "character"
              ? "bg-[#181C26] border-[#D5FF40] shadow-[0_0_12px_rgba(213,255,64,0.12)]"
              : "bg-[#0F1118] border-[#242938] hover:border-[#D5FF40]/40 text-white"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/30 flex items-center justify-center font-black text-[12px] shrink-0">
              {activeCharObj?.characterName?.[0] || "V"}
            </div>
            <div className="min-w-0">
              <span className="block text-[12.5px] font-bold text-white truncate">
                {activeCharObj?.characterName || "Select Character"}
              </span>
              <span className="block mono text-[9.5px] text-[#717B94] truncate">
                {activeCharObj?.persona || "Narrator Voice"}
              </span>
            </div>
          </div>
          <ChevronDown
            size={14}
            className={`text-[#717B94] transition-transform duration-200 shrink-0 ${
              openVoiceDropup === "character" ? "rotate-180 text-[#D5FF40]" : ""
            }`}
          />
        </button>

        {/* Expanded Character Drop-up List */}
        {openVoiceDropup === "character" && (
          <div className="p-2 rounded-xl bg-[#090B10] border border-[#2A2E3D] space-y-1 max-h-[240px] overflow-y-auto scrollbar-thin shadow-2xl animate-popover">
            <div className="px-2 py-1 mono text-[9px] uppercase tracking-wider text-[#647087] font-bold flex items-center justify-between">
              <span>{activeLangObj.label} Characters</span>
              <span className="text-[#D5FF40] font-semibold">{charactersForCurrentLang.length} available</span>
            </div>

            {charactersForCurrentLang.length > 5 && (
              <div className="relative my-1 px-0.5">
                <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#717B94]" />
                <input
                  type="text"
                  value={characterSearch}
                  onChange={(e) => setCharacterSearch(e.target.value)}
                  placeholder="Filter voices..."
                  className="w-full pl-7 pr-7 py-1 rounded-lg bg-[#0F1118] border border-[#242938] text-[11px] text-white placeholder-[#717B94] focus:outline-hidden focus:border-[#D5FF40]"
                />
                {characterSearch && (
                  <button
                    type="button"
                    onClick={() => setCharacterSearch("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#717B94] hover:text-white cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            )}

            {filteredCharacters.map((v) => {
              const isSel = voice === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setVoice(v.id);
                    setVoiceEnabled(true);
                    setOpenVoiceDropup(null);
                    onClose?.();
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition cursor-pointer ${
                    isSel
                      ? "bg-[#D5FF40] text-[#0A0B0E] font-bold shadow-xs"
                      : "hover:bg-[#151923] text-white"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-black shrink-0 ${
                        isSel ? "bg-[#0A0B0E] text-[#D5FF40]" : "bg-[#1C1F2B] text-[#D5FF40]"
                      }`}
                    >
                      {v.characterName[0]}
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[12.5px] font-bold leading-tight truncate">
                        {v.characterName}
                      </span>
                      <span
                        className={`block mono text-[9.5px] leading-tight truncate ${
                          isSel ? "text-[#0A0B0E]/70" : "text-[#717B94]"
                        }`}
                      >
                        {v.persona}
                      </span>
                    </div>
                  </div>
                  {isSel && <Check size={14} className="text-[#0A0B0E] shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export const ConsolePopovers: React.FC<ConsolePopoversProps> = ({
  anchorContainerRef,
  activePopover,
  setActivePopover,
  studioMode,
  autoEditTemplate,
  setAutoEditTemplate,
  engine = "gemini",
  setEngine,
  format,
  setFormat,
  timing,
  setTiming,
  voice,
  setVoice,
  voiceEnabled,
  setVoiceEnabled,
  onOpenTemplateHouse,
}) => {
  const popoverRef = React.useRef<HTMLDivElement>(null);
  const [pos, setPos] = React.useState<{
    left: number;
    bottom: number;
    arrowLeft: number;
    maxHeight: number;
    ready: boolean;
  }>({
    left: 8,
    bottom: 84,
    arrowLeft: 24,
    maxHeight: 480,
    ready: false,
  });
  const isAdmin = useAppStore(
    (state: any) => Boolean(state?.isAdmin) || state?.userProfile?.role === "admin"
  );

  const updatePosition = React.useCallback(() => {
    if (!activePopover) return;
    const container = anchorContainerRef?.current;
    const pill =
      (container?.querySelector(`[data-console-pill="${activePopover}"]`) as HTMLElement | null) ||
      (document.querySelector(`[data-console-pill="${activePopover}"]`) as HTMLElement | null);
    if (!pill) {
      setPos({
        left: 12,
        bottom: 84,
        arrowLeft: 24,
        maxHeight: Math.max(180, Math.min(540, window.innerHeight - 120)),
        ready: true,
      });
      return;
    }
    const pillRect = pill.getBoundingClientRect();
    const popWidth = popoverRef.current?.offsetWidth || Math.min(335, window.innerWidth - 16);
    const pillCenter = pillRect.left + pillRect.width / 2;
    const maxLeft = Math.max(8, window.innerWidth - popWidth - 8);
    const clampedLeft = Math.max(8, Math.min(pillRect.left, maxLeft));
    const arrowLeft = Math.max(16, Math.min(popWidth - 16, pillCenter - clampedLeft));
    const bottom = Math.max(12, window.innerHeight - pillRect.top + 10);
    const maxHeight = Math.max(180, Math.min(540, pillRect.top - 24));
    setPos({ left: clampedLeft, bottom, arrowLeft, maxHeight, ready: true });
  }, [activePopover, anchorContainerRef]);

  React.useLayoutEffect(() => {
    if (!activePopover) {
      setPos((p) => (p.ready ? { ...p, ready: false } : p));
      return;
    }
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [activePopover, updatePosition]);

  React.useEffect(() => {
    if (!activePopover) return;
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (popoverRef.current && popoverRef.current.contains(target)) {
        return;
      }
      // If clicking a trigger pill in the bottom console toolbar, let the pill toggle it
      if (target.closest("[data-console-pill]")) {
        return;
      }
      setActivePopover(null);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [activePopover, setActivePopover]);

  if (!activePopover || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed z-[10010]"
      style={{
        left: `${pos.left}px`,
        bottom: `${pos.bottom}px`,
        opacity: pos.ready ? 1 : 0,
      }}
    >
      <div
        ref={popoverRef}
        className="relative rounded-[20px] bg-[#191E2C] border border-[#3D4663] shadow-[0_24px_70px_-8px_rgba(0,0,0,0.92),0_0_0_1px_rgba(213,255,64,0.14)] w-[335px] max-w-[92vw] animate-popover"
      >
        <div className="rounded-[20px] overflow-hidden">
          <div
            className="h-[2px] w-full"
            style={{
              background: "linear-gradient(90deg, #D5FF40 0%, #00FF87 55%, #ffdada 100%)",
            }}
          />
          <div
            className="p-2 overflow-y-auto overscroll-contain"
            style={{ maxHeight: `${pos.maxHeight}px` }}
          >
        {activePopover === "format" && (
          <div className="space-y-1">
            <div className="px-3 py-2 mono text-[11px] uppercase tracking-widest text-[#C0C2B8] font-semibold flex items-center justify-between gap-2">
              <span>{studioMode === "autoEdit" ? "Template • Auto-edit" : "Format • Paper engine"}</span>
              {studioMode !== "autoEdit" && onOpenTemplateHouse && (
                <button
                  type="button"
                  onClick={() => {
                    setActivePopover(null);
                    onOpenTemplateHouse();
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#D5FF40]/15 border border-[#D5FF40]/40 px-2 py-0.5 text-[9.5px] font-bold text-[#D5FF40] hover:bg-[#D5FF40] hover:text-[#0A0B0E] transition cursor-pointer"
                >
                  <Film size={10} />
                  <span>6s Video Demos</span>
                </button>
              )}
            </div>
            {studioMode === "autoEdit"
              ? AUTO_EDIT_TEMPLATE_OPTIONS.map((t) => {
                  const isSelected = autoEditTemplate === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setAutoEditTemplate(t.id);
                        setActivePopover(null);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[14px] text-left transition ${
                        isSelected
                          ? "bg-[#D5FF40] text-[#0A0B0E] shadow-xs font-bold"
                          : "hover:bg-[#1C1F2B] text-white"
                      }`}
                    >
                      <span
                        className="w-7 h-7 rounded-full border border-[#2A2E3D] grid place-items-center text-[11px] font-bold shrink-0 shadow-xs text-white"
                        style={{ background: t.swatch }}
                      >
                        50
                      </span>
                      <span className="flex-1">
                        <span className="block text-[13px] font-semibold">{t.label}</span>
                        <span
                          className={`block mono text-[10.5px] ${
                            isSelected ? "text-[#0A0B0E]/70" : "text-[#C0C2B8]"
                          }`}
                        >
                          {t.desc}
                        </span>
                      </span>
                      {isSelected && <Check size={16} className="text-[#0A0B0E]" />}
                    </button>
                  );
                })
              : FORMAT_OPTIONS.map((f) => {
                  const isSelected = format === f.id;
                  return (
                    <div key={f.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setFormat(f.id);
                          setActivePopover(null);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[12px] text-left transition ${
                          isSelected
                            ? "bg-[#D5FF40] text-[#0A0B0E] shadow-xs font-bold"
                            : "hover:bg-[#1C1F2B] text-white"
                        }`}
                      >
                        <span
                          className="w-6 h-6 rounded-full border border-[#2A2E3D] grid place-items-center text-[10px] font-bold shrink-0 shadow-xs"
                          style={{
                            background: f.swatch,
                            color: f.id === "blackNeon" ? "white" : "#111",
                          }}
                        >
                          {f.id === "motion3d" ? "3D" : "Aa"}
                        </span>
                        <span className="flex-1">
                          <span className="block text-[12px] font-semibold">{f.label}</span>
                          <span
                            className={`block mono text-[9.5px] ${
                              isSelected ? "text-[#0A0B0E]/70" : "text-[#C0C2B8]"
                            }`}
                          >
                            {f.desc}
                          </span>
                        </span>
                        {isSelected && <Check size={16} className="text-[#0A0B0E]" />}
                      </button>
                      {f.id === "motion3d" && (
                        <div className="pl-9 pr-2 pb-1.5 pt-1 flex flex-wrap gap-1">
                          {[
                            { label: "3D Product", dot: "#E4002B" },
                            { label: "Kinetic Poster", dot: "#FF2A85" },
                            { label: "Medical Luxury", dot: "#0D9488" },
                            { label: "SaaS UI", dot: "#38BDF8" },
                            { label: "Educational", dot: "#2563EB" },
                          ].map((sub) => (
                            <button
                              key={sub.label}
                              type="button"
                              onClick={() => {
                                setFormat("motion3d");
                                setActivePopover(null);
                                if (onOpenTemplateHouse) onOpenTemplateHouse();
                              }}
                              title={`Preview ${sub.label} template`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#10131C] border border-[#2E364D] hover:border-[#D5FF40]/60 text-[9px] mono text-[#D7DBE8] hover:text-[#D5FF40] transition cursor-pointer"
                            >
                              <span className="w-1.5 h-1.5 rounded-full" style={{ background: sub.dot }} />
                              <span>{sub.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
          </div>
        )}

        {activePopover === "engine" && (
          <div className="space-y-1">
            <div className="px-3 py-1.5 mono text-[10.5px] uppercase tracking-widest text-[#C0C2B8] font-semibold flex items-center justify-between">
              <span>{isAdmin ? "AI Engine • Route & Compare" : "AI Mode"}</span>
              {isAdmin && (
                <span className="text-[9.5px] lowercase text-[#D5FF40]">live routing</span>
              )}
            </div>
            {ENGINE_OPTIONS.map((eng) => {
              const selectedOptObj = ENGINE_OPTIONS.find((e) => e.id === engine);
              const selectedOpt =
                selectedOptObj?.comingSoon || selectedOptObj?.status === "coming_soon"
                  ? "gemini"
                  : engine;
              const isSelected = selectedOpt === eng.id;
              const isUnavailable = Boolean(eng.comingSoon || eng.status === "coming_soon");

              return (
                <button
                  key={eng.id}
                  type="button"
                  disabled={isUnavailable}
                  onClick={() => {
                    if (isUnavailable) return;
                    if (setEngine) setEngine(eng.id);
                    setActivePopover(null);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[14px] text-left transition ${
                    isUnavailable
                      ? "opacity-55 cursor-not-allowed text-[#C0C2B8]"
                      : isSelected
                      ? "bg-[#D5FF40] text-[#0A0B0E] shadow-xs font-bold cursor-pointer"
                      : "hover:bg-[#1C1F2B] text-white cursor-pointer"
                  }`}
                >
                  <span
                    className={`w-6.5 h-6.5 rounded-full grid place-items-center shrink-0 border ${
                      isSelected
                        ? "bg-[#0A0B0E]/15 border-[#0A0B0E]/20"
                        : "bg-[#0A0B0E] border-[#2A2E3D]"
                    }`}
                  >
                    <Cpu
                      size={12}
                      style={{
                        color: isSelected ? "#0A0B0E" : eng.badgeColor,
                      }}
                    />
                  </span>
                  <span className="flex-1 min-w-0">
                    {isAdmin ? (
                      <>
                        <span className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[13px] font-bold">{eng.label}</span>
                          <span
                            className={`mono text-[10px] lowercase font-medium ${
                              isSelected ? "text-[#0A0B0E]/80" : "text-[#D5FF40]"
                            }`}
                          >
                            {eng.subLabel}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full mono text-[8.5px] lowercase ${
                              isSelected
                                ? "bg-[#0A0B0E]/15 text-[#0A0B0E]"
                                : isUnavailable
                                ? "bg-[#1C1F2B] text-[#9CA3AF] border border-[#2A2E3D]"
                                : eng.status === "connected"
                                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isUnavailable
                                  ? "bg-[#9CA3AF]"
                                  : eng.status === "connected"
                                  ? isSelected
                                    ? "bg-[#0A0B0E]"
                                    : "bg-emerald-400"
                                  : "bg-amber-400"
                              }`}
                            />
                            {isUnavailable
                              ? "coming soon"
                              : eng.status === "connected"
                              ? "connected"
                              : "fallback ready"}
                          </span>
                        </span>
                        <span
                          className={`block mono text-[9.5px] mt-0.5 leading-snug ${
                            isSelected ? "text-[#0A0B0E]/75" : "text-[#C0C2B8]"
                          }`}
                        >
                          {eng.desc}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="flex items-center gap-1.5">
                          <span className="text-[12.5px] font-bold">
                            {eng.userLabel || eng.label}
                          </span>
                          {eng.userBadge && (
                            <span
                              className={`px-1.5 py-0.2 rounded-full mono text-[8.5px] font-semibold ${
                                isSelected
                                  ? "bg-[#0A0B0E]/15 text-[#0A0B0E]"
                                  : eng.comingSoon
                                  ? "bg-[#1C1F2B] text-[#9CA3AF] border border-[#2A2E3D]"
                                  : "bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/30"
                              }`}
                            >
                              {eng.userBadge}
                            </span>
                          )}
                        </span>
                        <span
                          className={`block text-[10.5px] mt-0.5 leading-snug truncate ${
                            isSelected ? "text-[#0A0B0E]/80 font-medium" : "text-[#9CA3AF]"
                          }`}
                        >
                          {eng.userDesc || eng.desc}
                        </span>
                      </>
                    )}
                  </span>
                  {isSelected && <Check size={15} className="text-[#0A0B0E] shrink-0" />}
                </button>
              );
            })}
          </div>
        )}

        {activePopover === "timing" && (
          <div className="space-y-1">
            <div className="px-3 py-2 mono text-[11px] uppercase tracking-widest text-[#C0C2B8] font-semibold">
              Duration • Word budget
            </div>
            {TIMING_OPTIONS.map((t) => {
              const isSelected = timing === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTiming(t.id);
                    setActivePopover(null);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[14px] text-left transition ${
                    isSelected
                      ? "bg-[#D5FF40] text-[#0A0B0E] shadow-xs font-bold"
                      : "hover:bg-[#1C1F2B] text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`w-7 h-7 rounded-full grid place-items-center ${
                        isSelected ? "bg-[#0A0B0E]/15" : "bg-[#0A0B0E] border border-[#2A2E3D]"
                      }`}
                    >
                      <Clock
                        size={13}
                        className={isSelected ? "text-[#0A0B0E]" : "text-[#D5FF40]"}
                      />
                    </span>
                    <span>
                      <span className="block text-[13px] font-semibold">{t.label}</span>
                      <span
                        className={`block mono text-[10.5px] ${
                          isSelected ? "text-[#0A0B0E]/70" : "text-[#C0C2B8]"
                        }`}
                      >
                        {t.words}
                      </span>
                    </span>
                  </span>
                  {isSelected && <Check size={16} className="text-[#0A0B0E]" />}
                </button>
              );
            })}
          </div>
        )}

        {activePopover === "voice" && (
          <VoicePopContent
            voice={voice}
            setVoice={setVoice}
            voiceEnabled={voiceEnabled}
            setVoiceEnabled={setVoiceEnabled}
            onClose={() => setActivePopover(null)}
          />
        )}
          </div>
        </div>
        {/* Pointer caret anchored directly to the clicked pill */}
        <div
          aria-hidden="true"
          className="absolute -bottom-1.5 w-3 h-3 rotate-45 bg-[#191E2C] border-r border-b border-[#3D4663]"
          style={{ left: `${pos.arrowLeft - 6}px` }}
        />
      </div>
    </div>,
    document.body
  );
};
