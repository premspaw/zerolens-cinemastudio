import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Bot,
  Check,
  ChevronDown,
  Clock,
  Cpu,
  LayoutGrid,
  Monitor,
  RectangleVertical,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { VOICE_OPTIONS } from '../../ZeroEdits/types';
import { plannedClipLengths } from '../videoPrompt.js';
import { useHappyWanQuote } from '../../../components/cinemaStudio/sidepanel/hooks/useHappyWanQuote';
import {
  TEMPLATES,
  estimateProjectShortsCost,
  isMagi2Engine,
  isHappyWanVideoModel,
  isMayaEngine,
  normalizeVideoEngine,
  resolveGooglePrebuiltVoice,
  resolveVoiceTempoWpm,
} from '../stylesHelpers';

const MODE_OPTIONS = [
  { id: 'auto', label: 'Auto', desc: 'Plan and generate in one step', Icon: Sparkles },
  { id: 'manual', label: 'Manual', desc: 'Review the plan and visuals first', Icon: LayoutGrid },
  { id: 'agent', label: 'Agent', desc: 'Direct the story and keep scenes consistent', Icon: Bot },
];

const DURATION_SECS = [5, 10, 15, 20, 30, 45, 60];
const RATIO_OPTIONS = [
  { id: '9:16', label: '9:16', sub: 'Vertical' },
  { id: '16:9', label: '16:9', sub: 'Wide' },
  { id: '1:1', label: '1:1', sub: 'Square' },
];

export default function SettingsSheet({
  open,
  onClose,
  anchorRef = null,
  busy = false,
  hasExistingShots = false,
  selectedTemplate,
  onSelectTemplate,
  studioMode,
  onSelectStudioMode,
  videoEngine,
  onSelectVideoEngine,
  videoResolution,
  onSelectResolution,
  duration,
  onSelectDuration,
  videoAspectRatio,
  onSelectAspectRatio,
  onSelectVoiceMode,
  z3dVoice,
  onSelectVoicePreset,
  z3dVoiceEnabled,
  onSelectVoiceEnabled,
  soundEffectsEnabled,
  onSelectSoundEffects,
  hasUploadedVoice = false,
  isAdmin = false,
  keyframeMode = 'auto',
  onSelectKeyframeMode,
  onBranchSettingsChange,
  onRerenderAllResolution,
}) {
  const [pendingMagiConfirm, setPendingMagiConfirm] = useState(false);
  const [voiceSearch, setVoiceSearch] = useState('');
  const [openDropdown, setOpenDropdown] = useState(null);
  const [dropupStyle, setDropupStyle] = useState(null);

  useEffect(() => {
    if (!open) setOpenDropdown(null);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    const computePos = () => {
      const vpW = window.visualViewport?.width || window.innerWidth;
      const vpH = window.visualViewport?.height || window.innerHeight;
      const width = Math.min(460, Math.max(296, vpW - 16));
      const rect = anchorRef?.current?.getBoundingClientRect?.();

      if (rect && rect.top > 80) {
        const left = Math.max(8, Math.min(rect.left, vpW - width - 8));
        const bottom = Math.max(12, vpH - rect.top + 10);
        setDropupStyle({
          position: 'fixed',
          left: `${left}px`,
          bottom: `${bottom}px`,
          width: `${width}px`,
        });
      } else {
        const left = Math.max(8, (vpW - width) / 2);
        setDropupStyle({
          position: 'fixed',
          left: `${left}px`,
          bottom: '84px',
          width: `${width}px`,
        });
      }
    };

    computePos();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (openDropdown) setOpenDropdown(null);
        else onClose?.();
      }
    };
    window.addEventListener('resize', computePos, { passive: true });
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', computePos);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, anchorRef, onClose, openDropdown]);

  const normEngine = normalizeVideoEngine(videoEngine);
  const isMaya = isMayaEngine(normEngine);
  const isMagi = isMagi2Engine(normEngine);
  const isHappyWan = isHappyWanVideoModel(normEngine);
  const currentDurSec = parseInt(duration, 10) || 10;
  const [firstClip, lastClip] = plannedClipLengths(currentDurSec, normEngine, videoResolution);
  useHappyWanQuote({ engine: normEngine, resolution: videoResolution, duration: firstClip, enabled: open && isHappyWan });
  useHappyWanQuote({
    engine: normEngine, resolution: videoResolution, duration: lastClip,
    enabled: Boolean(open && isHappyWan && lastClip && firstClip !== lastClip),
  });
  const resolutionOptions = isHappyWanVideoModel(normEngine)
    ? ['480p', '720p', '1080p'].map(id => ({ id, label: id, sub: 'Dynamic rate' }))
    : isMaya
    ? [
        { id: '720p', label: '720p', sub: '5 Shorts/s' },
        { id: '1080p', label: '1080p', sub: '6 Shorts/s' },
        { id: '1440p', label: '2K', sub: '300⚡/15s' },
      ]
    : isMagi
      ? [
          { id: '720p', label: '720p', sub: '6.5⚡/s' },
          { id: '1080p', label: '1080p', sub: '18⚡/s' },
        ]
      : [
          { id: '360p', label: '360p', sub: '2.7⚡/s' },
          { id: '720p', label: '720p', sub: '8⚡/s' },
          { id: '1080p', label: '1080p', sub: '13⚡/s' },
        ];

  const ENGINE_OPTIONS = [
    { id: 'maya', label: 'MAYA', shortLabel: 'MAYA', sub: '720p to 2K / 15s per clip' },
    { id: 'happywan-standard', label: 'HappyWan Standard', shortLabel: 'HappyWan Std', sub: '480p to 1080p / Up to 45s per clip' },
    { id: 'happywan-prime', label: 'HappyWan Prime', shortLabel: 'HappyWan Prime', sub: '480p to 1080p / Up to 45s per clip' },
    { id: 'omni-flash-1.2', label: 'Omni Flash 1.2', shortLabel: 'Omni Flash', sub: '360p to 1080p / 15s per clip' },
    { id: 'magi-2', label: 'Magic', shortLabel: 'Magic', sub: '15s at 720p / 30s at 1080p' },
  ];

  const prebuiltVoice = resolveGooglePrebuiltVoice(z3dVoice);
  const voiceWpm = resolveVoiceTempoWpm(z3dVoice);


  const filteredVoices = (Array.isArray(VOICE_OPTIONS) ? VOICE_OPTIONS : []).filter((v) => {
    const q = voiceSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(v.label || '').toLowerCase().includes(q) ||
      String(v.persona || '').toLowerCase().includes(q) ||
      String(v.id || '').toLowerCase().includes(q)
    );
  });

  const rerenderAllCost = estimateProjectShortsCost({
    durationSec: currentDurSec,
    mode: studioMode,
    engine: videoEngine,
    resolution: videoResolution,
    templateId: selectedTemplate,
  });

  if (!open) return null;

  const handleTemplatePick = (tplId) => {
    if (tplId === selectedTemplate) return;
    if (hasExistingShots && onBranchSettingsChange) {
      void onBranchSettingsChange({
        templateId: tplId,
        reasonLabel: `Template changed to ${TEMPLATES.find((t) => t.id === tplId)?.name || 'Custom'}`,
      });
      return;
    }
    onSelectTemplate?.(tplId);
  };

  const handleModePick = (modeId) => {
    if (modeId === studioMode) return;
    if (hasExistingShots && onBranchSettingsChange) {
      void onBranchSettingsChange({
        studioMode: modeId,
        reasonLabel: `Mode changed to ${modeId.charAt(0).toUpperCase() + modeId.slice(1)}`,
      });
      return;
    }
    onSelectStudioMode?.(modeId);
  };

  const handleRatioPick = (ratioId) => {
    if (ratioId === videoAspectRatio) return;
    if (hasExistingShots && onBranchSettingsChange) {
      void onBranchSettingsChange({
        aspectRatio: ratioId,
        reasonLabel: `Aspect ratio changed to ${ratioId}`,
      });
      return;
    }
    onSelectAspectRatio?.(ratioId);
  };

  const handleEnginePick = (engId) => {
    const nextNorm = normalizeVideoEngine(engId);
    if (nextNorm === normEngine) return;
    if (isMagi2Engine(nextNorm) && hasExistingShots && !hasUploadedVoice && !pendingMagiConfirm) {
      setPendingMagiConfirm(true);
      return;
    }
    setPendingMagiConfirm(false);
    onSelectVideoEngine?.(nextNorm);
  };

  const currentMode = MODE_OPTIONS.find((m) => m.id === studioMode) || MODE_OPTIONS[0];
  const ModeIcon = currentMode.Icon;
  const currentEng = ENGINE_OPTIONS.find((e) => normalizeVideoEngine(e.id) === normEngine) || ENGINE_OPTIONS[0];
  const currentTpl = TEMPLATES.find((t) => t.id === selectedTemplate) || TEMPLATES[0];
  const currentRes = resolutionOptions.find((r) => r.id === videoResolution) || resolutionOptions[0];
  const currentRatio = RATIO_OPTIONS.find((r) => r.id === videoAspectRatio) || RATIO_OPTIONS[0];
  const activeVoiceObj = (Array.isArray(VOICE_OPTIONS) ? VOICE_OPTIONS : []).find((v) => v.id === z3dVoice);

  const content = (
    <>
      <div
        className="fixed inset-0 z-[105] bg-black/45"
        onClick={() => {
          if (openDropdown) setOpenDropdown(null);
          else onClose?.();
        }}
        aria-hidden="true"
      />
      <section
        role="dialog"
        aria-modal="false"
        aria-label="Studio settings"
        style={dropupStyle || undefined}
        className="studio-settings z-[110] flex flex-col rounded-2xl border border-white/15 bg-[#14161D] text-white shadow-2xl"
      >
        {/* Header: Title + Done + Close in one row */}
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 rounded-t-2xl border-b border-white/[0.08] bg-white/[0.02] px-3.5">
          <div className="min-w-0">
            <h2 className="font-['Space_Grotesk','Inter',sans-serif] text-[14px] font-bold tracking-[-0.015em] text-white">
              Studio Settings
            </h2>
            {hasExistingShots && (
              <p className="truncate text-[11px] font-medium text-slate-400">
                Changing the setup creates a new version
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-lg bg-[#D5FF40] px-4 text-[13px] font-semibold text-[#0A0B0E] cursor-pointer hover:brightness-105"
            >
              Done
            </button>

          </div>
        </div>

        {/* Body (overflow-visible so localized drop-ups pop cleanly above their own button) */}
        <div
          className="p-3.5 space-y-3.5"
          onClick={(e) => {
            if (e.target === e.currentTarget && openDropdown) setOpenDropdown(null);
          }}
        >
          {/* ROW 1: Mode | Model | Template */}
          <div className="grid grid-cols-3 gap-2">
            {/* Mode (localized floating drop-up) */}
            <div className="relative">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Mode
              </div>
              <button
                type="button"
                disabled={busy}
                aria-expanded={openDropdown === 'mode'}
                onClick={() => setOpenDropdown((prev) => (prev === 'mode' ? null : 'mode'))}
                className={`flex min-h-[38px] w-full items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer disabled:opacity-45 ${
                  openDropdown === 'mode'
                    ? 'border-[#D5FF40]/60 bg-[#D5FF40]/[0.1] text-white'
                    : 'border-white/[0.09] bg-[#0B0E17]/90 text-white hover:border-[#D5FF40]/45'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <ModeIcon size={13} className="shrink-0 text-[#D5FF40]" />
                  <span className="truncate text-[12.5px] font-medium tracking-[-0.01em]">{currentMode.label}</span>
                </span>
                <ChevronDown
                  size={13}
                  className={`shrink-0 text-white/55 transition-transform duration-150 ${openDropdown === 'mode' ? 'text-[#D5FF40]' : 'rotate-180'}`}
                />
              </button>

              {openDropdown === 'mode' && (
                <div className="studio-options absolute bottom-full left-0 mb-1.5 z-40 max-h-[42dvh] w-60 overflow-y-auto overscroll-contain rounded-xl border border-[#2E3448] bg-[#14161D] p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.92)] backdrop-blur-xl space-y-0.5">
                  {MODE_OPTIONS.map(({ id, label, desc, Icon }) => {
                    const active = studioMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          handleModePick(id);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition cursor-pointer ${
                          active ? 'bg-[#D5FF40]/[0.14] text-white' : 'text-white/75 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Icon size={13} className={active ? 'shrink-0 text-[#D5FF40]' : 'shrink-0 text-white/50'} />
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-semibold leading-tight">{label}</div>
                            <div className="text-[12px] leading-4 text-slate-300">{desc}</div>
                          </div>
                        </div>
                        {active && <Check size={13} className="shrink-0 text-[#D5FF40]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Model (localized floating drop-up) */}
            <div className="relative">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Model
              </div>
              <button
                type="button"
                disabled={busy}
                aria-label={`Model, ${currentEng.label}`}
                aria-expanded={openDropdown === 'engine'}
                onClick={() => setOpenDropdown((prev) => (prev === 'engine' ? null : 'engine'))}
                className={`flex min-h-[38px] w-full items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer disabled:opacity-45 ${
                  openDropdown === 'engine'
                    ? 'border-[#D5FF40]/60 bg-[#D5FF40]/[0.1] text-white'
                    : 'border-white/[0.09] bg-[#0B0E17]/90 text-white hover:border-[#D5FF40]/45'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <Cpu size={13} className="shrink-0 text-[#D5FF40]" />
                  <span className="truncate text-[12.5px] font-medium tracking-[-0.01em]">{currentEng.shortLabel}</span>
                </span>
                <ChevronDown
                  size={13}
                  className={`shrink-0 text-white/55 transition-transform duration-150 ${openDropdown === 'engine' ? 'text-[#D5FF40]' : 'rotate-180'}`}
                />
              </button>

              {openDropdown === 'engine' && (
                <div className="studio-options absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-40 max-h-[38dvh] w-60 overflow-y-auto overscroll-contain rounded-xl border border-[#2E3448] bg-[#14161D] p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.92)] backdrop-blur-xl space-y-0.5">
                  {ENGINE_OPTIONS.map((eng) => {
                    const active = normalizeVideoEngine(eng.id) === normEngine;
                    return (
                      <button
                        key={eng.id}
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          handleEnginePick(eng.id);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition cursor-pointer ${
                          active ? 'bg-[#D5FF40]/[0.14] text-white' : 'text-white/75 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Cpu size={13} className={active ? 'shrink-0 text-[#D5FF40]' : 'shrink-0 text-white/50'} />
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-semibold leading-tight">{eng.label}</div>
                            <div className="text-[12px] leading-4 text-slate-300">{eng.sub}</div>
                          </div>
                        </div>
                        {active && <Check size={13} className="shrink-0 text-[#D5FF40]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Template (localized floating drop-up) */}
            <div className="relative">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Template
              </div>
              <button
                type="button"
                disabled={busy}
                aria-expanded={openDropdown === 'template'}
                onClick={() => setOpenDropdown((prev) => (prev === 'template' ? null : 'template'))}
                className={`flex min-h-[38px] w-full items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer disabled:opacity-45 ${
                  openDropdown === 'template'
                    ? 'border-[#D5FF40]/60 bg-[#D5FF40]/[0.1] text-white'
                    : 'border-white/[0.09] bg-[#0B0E17]/90 text-white hover:border-[#D5FF40]/45'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className={selectedTemplate === null ? 'shrink-0 text-white/50' : 'shrink-0 text-[#D5FF40]'}>
                    {currentTpl?.icon}
                  </span>
                  <span className="truncate text-[12.5px] font-medium tracking-[-0.01em]">
                    {selectedTemplate === null ? 'None' : currentTpl?.name}
                  </span>
                </span>
                <ChevronDown
                  size={13}
                  className={`shrink-0 text-white/55 transition-transform duration-150 ${openDropdown === 'template' ? 'text-[#D5FF40]' : 'rotate-180'}`}
                />
              </button>

              {openDropdown === 'template' && (
                <div className="studio-options absolute bottom-full right-0 mb-1.5 z-40 max-h-[42dvh] w-60 overflow-y-auto overscroll-contain rounded-xl border border-[#2E3448] bg-[#14161D] p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.92)] backdrop-blur-xl space-y-0.5">
                  {TEMPLATES.map((tpl) => {
                    const active = selectedTemplate === tpl.id;
                    return (
                      <button
                        key={tpl.id ?? 'none'}
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          handleTemplatePick(tpl.id);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition cursor-pointer ${
                          active ? 'bg-[#D5FF40]/[0.14] text-white' : 'text-white/75 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className={active ? 'shrink-0 text-[#D5FF40]' : 'shrink-0 text-white/50'}>
                            {tpl.icon}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-[12.5px] font-semibold leading-tight">
                              {tpl.id === null ? 'No Template' : tpl.name}
                            </span>
                            <span className="block text-[12px] leading-4 text-slate-300">{tpl.id === null ? 'Use your story and visual references' : tpl.subtitle}</span>
                          </span>
                        </span>
                        {active && <Check size={13} className="shrink-0 text-[#D5FF40]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {pendingMagiConfirm && (
            <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-[12px] text-amber-100">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle size={14} className="text-amber-300" />
                <span>Switch to Magic?</span>
              </div>
              <p className="mt-1 text-white/75">
                Built-in voice speaker is on MAYA &amp; Omni Flash. Magic uses SFX or uploaded voiceover.
              </p>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingMagiConfirm(false)}
                  className="rounded-lg px-2.5 py-1 text-white/65 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingMagiConfirm(false);
                    onSelectVideoEngine?.('magi-2');
                  }}
                  className="rounded-lg bg-[#D5FF40] px-3 py-1 font-bold text-[#0A0B0E] cursor-pointer"
                >
                  Switch to Magic
                </button>
              </div>
            </div>
          )}

          {/* ROW 2: Resolution | Ratio | Duration (each opens only its own small drop-up) */}
          <div className="grid grid-cols-3 gap-2">
            {/* Resolution */}
            <div className="relative">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Resolution
              </div>
              <button
                type="button"
                disabled={busy}
                aria-expanded={openDropdown === 'resolution'}
                onClick={() => setOpenDropdown((prev) => (prev === 'resolution' ? null : 'resolution'))}
                className={`flex min-h-[38px] w-full items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer disabled:opacity-45 ${
                  openDropdown === 'resolution'
                    ? 'border-[#D5FF40]/60 bg-[#D5FF40]/[0.1] text-white'
                    : 'border-white/[0.09] bg-[#0B0E17]/90 text-white hover:border-[#D5FF40]/45'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <Monitor size={13} className="shrink-0 text-[#D5FF40]" />
                  <span className="truncate text-[12.5px] font-medium tracking-[-0.01em]">{currentRes?.label}</span>
                </span>
                <ChevronDown
                  size={13}
                  className={`shrink-0 text-white/55 transition-transform duration-150 ${openDropdown === 'resolution' ? 'text-[#D5FF40]' : 'rotate-180'}`}
                />
              </button>

              {openDropdown === 'resolution' && (
                <div className="studio-options absolute bottom-full left-0 mb-1.5 z-40 w-44 rounded-xl border border-[#2E3448] bg-[#14161D] p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.92)] backdrop-blur-xl space-y-0.5">
                  {resolutionOptions.map((res) => {
                    const active = videoResolution === res.id;
                    return (
                      <button
                        key={res.id}
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          onSelectResolution?.(res.id);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition cursor-pointer ${
                          active ? 'bg-[#D5FF40]/[0.14] text-white' : 'text-white/75 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <span className="text-[12.5px] font-semibold">
                          {res.label} <span className="ml-1 font-mono text-[11px] font-normal text-slate-400">{res.sub}</span>
                        </span>
                        {active && <Check size={13} className="shrink-0 text-[#D5FF40]" />}
                      </button>
                    );
                  })}
                  {hasExistingShots && onRerenderAllResolution && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setOpenDropdown(null);
                        onClose?.();
                        onRerenderAllResolution();
                      }}
                      className="mt-1 flex w-full items-center justify-center rounded-lg border border-[#D5FF40]/30 bg-[#D5FF40]/[0.08] py-1.5 text-[11px] font-semibold text-[#D5FF40] hover:bg-[#D5FF40]/15 cursor-pointer"
                    >
                      Re-render ({rerenderAllCost}⚡)
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Ratio */}
            <div className="relative">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Ratio
              </div>
              <button
                type="button"
                disabled={busy}
                aria-expanded={openDropdown === 'ratio'}
                onClick={() => setOpenDropdown((prev) => (prev === 'ratio' ? null : 'ratio'))}
                className={`flex min-h-[38px] w-full items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer disabled:opacity-45 ${
                  openDropdown === 'ratio'
                    ? 'border-[#D5FF40]/60 bg-[#D5FF40]/[0.1] text-white'
                    : 'border-white/[0.09] bg-[#0B0E17]/90 text-white hover:border-[#D5FF40]/45'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <RectangleVertical size={13} className="shrink-0 text-[#D5FF40]" />
                  <span className="truncate text-[12.5px] font-medium tracking-[-0.01em]">{currentRatio?.label}</span>
                </span>
                <ChevronDown
                  size={13}
                  className={`shrink-0 text-white/55 transition-transform duration-150 ${openDropdown === 'ratio' ? 'text-[#D5FF40]' : 'rotate-180'}`}
                />
              </button>

              {openDropdown === 'ratio' && (
                <div className="studio-options absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-40 w-40 rounded-xl border border-[#2E3448] bg-[#14161D] p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.92)] backdrop-blur-xl space-y-0.5">
                  {RATIO_OPTIONS.map((r) => {
                    const active = videoAspectRatio === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          handleRatioPick(r.id);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition cursor-pointer ${
                          active ? 'bg-[#D5FF40]/[0.14] text-white' : 'text-white/75 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <span className="text-[12.5px] font-semibold">
                          {r.label} <span className="ml-1 text-[11px] font-normal text-slate-400">{r.sub}</span>
                        </span>
                        {active && <Check size={13} className="shrink-0 text-[#D5FF40]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Duration */}
            <div className="relative">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Duration
              </div>
              <button
                type="button"
                disabled={busy}
                aria-expanded={openDropdown === 'duration'}
                onClick={() => setOpenDropdown((prev) => (prev === 'duration' ? null : 'duration'))}
                className={`flex min-h-[38px] w-full items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer disabled:opacity-45 ${
                  openDropdown === 'duration'
                    ? 'border-[#D5FF40]/60 bg-[#D5FF40]/[0.1] text-white'
                    : 'border-white/[0.09] bg-[#0B0E17]/90 text-white hover:border-[#D5FF40]/45'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <Clock size={13} className="shrink-0 text-[#D5FF40]" />
                  <span className="truncate text-[12.5px] font-medium tabular-nums tracking-[-0.01em]">{currentDurSec}s</span>
                </span>
                <ChevronDown
                  size={13}
                  className={`shrink-0 text-white/55 transition-transform duration-150 ${openDropdown === 'duration' ? 'text-[#D5FF40]' : 'rotate-180'}`}
                />
              </button>

              {openDropdown === 'duration' && (
                <div className="studio-options absolute bottom-full right-0 mb-1.5 z-40 w-44 rounded-xl border border-[#2E3448] bg-[#14161D] p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.92)] backdrop-blur-xl grid grid-cols-2 gap-1">
                  {DURATION_SECS.map((sec) => {
                    const active = currentDurSec === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          onSelectDuration?.(`${sec} sec`);
                          setOpenDropdown(null);
                        }}
                        className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[12.5px] font-semibold tabular-nums transition cursor-pointer ${
                          active ? 'bg-[#D5FF40] text-[#0A0B0E]' : 'text-white/75 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <span>{sec}s</span>
                        {active && <Check size={12} className="shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ROW 3: Single unified Voice Speaker selector (carries across all clips) + ON/OFF switch */}
          <div className="border-t border-white/[0.08] pt-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                {isHappyWan ? 'Model Audio' : isMagi ? 'Audio & SFX' : 'Voice'}
              </span>
              {!isMagi && !isHappyWan && z3dVoiceEnabled && (
                <span className="rounded-full border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-slate-300">
                  {prebuiltVoice} / {voiceWpm} WPM
                </span>
              )}
            </div>

            {isHappyWan ? (
              <p className="rounded-xl border border-white/[0.09] bg-[#0B0E17]/90 px-3 py-2 text-[12px] leading-5 text-white/75">
                HappyWan handles sound in the generated video. Upload a voiceover to use your own recording.
              </p>
            ) : isMagi ? (
              <div className="flex min-h-[40px] items-center justify-between rounded-xl border border-white/[0.09] bg-[#0B0E17]/90 px-3 py-1.5">
                <span className="text-[12.5px] font-medium text-white">Sound Effects (SFX)</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(soundEffectsEnabled)}
                  onClick={() => onSelectSoundEffects?.(!soundEffectsEnabled)}
                  className={`inline-flex h-7 items-center rounded-lg px-3 text-[11.5px] font-extrabold transition cursor-pointer ${
                    soundEffectsEnabled
                      ? 'bg-[#D5FF40] text-[#0A0B0E]'
                      : 'border border-white/[0.12] bg-white/[0.05] text-slate-400 hover:text-white'
                  }`}
                >
                  {soundEffectsEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                {/* Localized upward Voice Speaker picker */}
                <div className="relative min-w-0 flex-1">
                  {openDropdown === 'voice' && (
                    <div className="studio-options absolute bottom-full left-0 mb-1.5 z-40 w-72 sm:w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[#2E3448] bg-[#14161D] p-2 shadow-[0_18px_48px_rgba(0,0,0,0.92)] backdrop-blur-xl">
                      <input
                        type="text"
                        value={voiceSearch}
                        onChange={(e) => setVoiceSearch(e.target.value)}
                        placeholder="Search speaker (Indian, US, Hindi, Telugu, Kore…)"
                        className="mb-2 h-8 w-full rounded-lg border border-white/[0.1] bg-[#151A28] px-2.5 text-[12px] text-white placeholder:text-slate-500 outline-none focus:border-[#D5FF40]/50"
                      />
                      <div className="custom-scrollbar max-h-48 overflow-y-auto space-y-0.5">
                        {filteredVoices.slice(0, 40).map((voice) => {
                          const active = z3dVoice === voice.id;
                          return (
                            <button
                              key={voice.id}
                              type="button"
                              onClick={() => {
                                onSelectVoiceEnabled?.(true);
                                onSelectVoiceMode?.('native');
                                onSelectVoicePreset?.(voice.id);
                                setOpenDropdown(null);
                              }}
                              className={`flex min-h-[34px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] transition cursor-pointer ${
                                active
                                  ? 'bg-[#D5FF40]/[0.14] font-semibold text-white'
                                  : 'text-white/75 hover:bg-white/[0.06] hover:text-white'
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <Volume2 size={12} className={active ? 'text-[#D5FF40] shrink-0' : 'text-slate-400 shrink-0'} />
                                <span className="truncate">
                                  {voice.persona || voice.id} ·{' '}
                                  <span className="font-normal text-slate-400">{voice.label}</span>
                                </span>
                              </span>
                              {active && <Check size={12} className="shrink-0 text-[#D5FF40]" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    aria-expanded={openDropdown === 'voice'}
                    onClick={() => {
                      if (!z3dVoiceEnabled) {
                        onSelectVoiceEnabled?.(true);
                        onSelectVoiceMode?.('native');
                      }
                      setOpenDropdown((prev) => (prev === 'voice' ? null : 'voice'));
                    }}
                    className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left transition cursor-pointer ${
                      !z3dVoiceEnabled
                        ? 'border-white/[0.07] bg-[#0B0E17]/60 text-slate-400 hover:border-white/20 hover:text-white'
                        : openDropdown === 'voice'
                          ? 'border-[#D5FF40]/60 bg-[#D5FF40]/[0.1] text-white'
                          : 'border-white/[0.09] bg-[#0B0E17]/90 text-white hover:border-[#D5FF40]/45'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {z3dVoiceEnabled ? (
                        <Volume2 size={13} className="shrink-0 text-[#D5FF40]" />
                      ) : (
                        <VolumeX size={13} className="shrink-0 text-slate-500" />
                      )}
                      <span className="truncate text-[12.5px] font-medium">
                        {z3dVoiceEnabled ? (
                          <>
                            {activeVoiceObj?.persona || prebuiltVoice} ·{' '}
                            <span className="text-slate-400">{activeVoiceObj?.label || `${voiceWpm} WPM`}</span>
                          </>
                        ) : (
                          'No Speech (tap to choose speaker)'
                        )}
                      </span>
                    </span>
                    <ChevronDown
                      size={13}
                      className={`shrink-0 text-white/55 transition-transform duration-150 ${openDropdown === 'voice' ? 'text-[#D5FF40]' : 'rotate-180'}`}
                    />
                  </button>
                </div>

                {/* Crisp ON / OFF switch right beside speaker */}
                <div className="inline-flex h-[40px] shrink-0 items-center rounded-xl border border-white/[0.09] bg-[#080B12] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectVoiceEnabled?.(true);
                      onSelectVoiceMode?.('native');
                    }}
                    className={`h-full rounded-lg px-2.5 text-[11.5px] font-extrabold transition cursor-pointer ${
                      z3dVoiceEnabled
                        ? 'bg-[#D5FF40] text-[#08090C] shadow-xs'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    ON
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectVoiceEnabled?.(false);
                      if (openDropdown === 'voice') setOpenDropdown(null);
                    }}
                    className={`h-full rounded-lg px-2.5 text-[11.5px] font-extrabold transition cursor-pointer ${
                      !z3dVoiceEnabled
                        ? 'bg-white/[0.12] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    OFF
                  </button>
                </div>
              </div>
            )}
          </div>

          {isAdmin && (
            <div className="rounded-xl border border-[#D5FF40]/20 bg-[#D5FF40]/[0.04] p-2.5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#D5FF40]">
                  Admin · Keyframes
                </span>
                <span className="text-[11px] text-slate-400">
                  Compare Ref-only vs Keyframes
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'auto', label: 'Auto' },
                  { id: 'off', label: 'No Keyframes' },
                  { id: 'on', label: 'With Keyframes' },
                ].map((opt) => {
                  const active = keyframeMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={busy}
                      onClick={() => onSelectKeyframeMode?.(opt.id)}
                      className={`h-8 rounded-lg border px-2 text-[11.5px] font-semibold transition cursor-pointer disabled:opacity-45 ${
                        active
                          ? 'border-[#D5FF40] bg-[#D5FF40] text-[#08090C]'
                          : 'border-white/[0.09] bg-[#0B0E17]/90 text-slate-300 hover:border-[#D5FF40]/45 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
