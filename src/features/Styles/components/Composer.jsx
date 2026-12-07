import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronUp,
  FileText,
  Film,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  Mic,
  Package,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings2,
  Square,
  X,
} from 'lucide-react';
import { formatClock } from '../stylesHelpers';

export default function Composer({
  value = '',
  onChange,
  onSubmit,
  onStop,
  busy = false,
  isUploading = false,
  placeholder = 'Describe your video, or ask for an edit…',
  textareaRef,
  settingsSummaryLabel = 'Auto · MAYA · 9:16',
  estimatedCost = 0,
  shortsBalance = 0,
  isEditMode = false,
  onNewChat,
  hasActiveChat = false,
  // File chips state
  voiceoverName = '',
  voiceoverDuration = 0,
  voiceoverPlaying = false,
  onToggleVoiceoverPlay,
  onClearVoiceover,
  productPhotoName = '',
  productPhotoUrl = '',
  onClearProductPhoto,
  attachedScriptText = '',
  attachedScriptFileName = '',
  attachedScriptMode = 'script',
  estimatedScriptSec = 0,
  onEditAttachedScript,
  onClearAttachedScript,
  storyboardImageName = '',
  onClearStoryboardImage,
  uploadedReferences = [],
  onRemoveUploadedRef,
  // + Attach triggers
  onPickReferenceImage,
  onPickProductPhoto,
  onPickVoiceoverAudio,
  onPickVideoForVoice,
  onOpenStoryboardModal,
  onOpenScriptModal,
  // Settings trigger
  onOpenSettings,
  settingsOpen = false,
  settingsBtnRef = null,
}) {
  const [attachOpen, setAttachOpen] = useState(false);
  const attachWrapRef = useRef(null);
  const refImgInputRef = useRef(null);
  const prodImgInputRef = useRef(null);
  const voiceAudioInputRef = useRef(null);
  const voiceVideoInputRef = useRef(null);

  useEffect(() => {
    if (!attachOpen) return undefined;
    const onOutside = (e) => {
      if (attachWrapRef.current && !attachWrapRef.current.contains(e.target)) {
        setAttachOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setAttachOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [attachOpen]);

  const hasChips = Boolean(
    voiceoverName ||
      productPhotoName ||
      attachedScriptText.trim() ||
      storyboardImageName ||
      uploadedReferences.length > 0
  );

  const canSend = Boolean(
    !isUploading &&
      (String(value || '').trim() ||
        voiceoverName ||
        productPhotoName ||
        attachedScriptText.trim() ||
        storyboardImageName ||
        uploadedReferences.length > 0)
  );

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (canSend) onSubmit?.();
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend) onSubmit?.();
      }}
      className="relative z-20 shrink-0 border-t border-white/[0.08] bg-[#0B0C0E]/95 backdrop-blur-xl px-2.5 sm:px-5 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))]"
    >
      {/* Hidden native file inputs driven by the single + menu */}
      <input
        ref={refImgInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => onPickReferenceImage?.(e)}
      />
      <input
        ref={prodImgInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => onPickProductPhoto?.(e)}
      />
      <input
        ref={voiceAudioInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
        className="hidden"
        onChange={(e) => onPickVoiceoverAudio?.(e)}
      />
      <input
        ref={voiceVideoInputRef}
        type="file"
        accept="video/*,.mp4,.mov,.webm,.m4v"
        className="hidden"
        onChange={(e) => onPickVideoForVoice?.(e)}
      />

      <div className="mx-auto w-full max-w-[740px] space-y-1.5">
        {/* Attached File Chips Strip (rendered cleanly above dock when files are attached) */}
        {hasChips && (
          <div className="flex flex-wrap items-center gap-1.5 px-0.5">
            {voiceoverName && (
              <span className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-[#2E3448] bg-[#141722] pl-2.5 pr-1.5 text-[12px] text-white">
                <button
                  type="button"
                  onClick={onToggleVoiceoverPlay}
                  title={voiceoverPlaying ? 'Pause audio' : 'Preview audio'}
                  className="inline-flex items-center gap-1 text-white/90 hover:text-white cursor-pointer"
                >
                  {voiceoverPlaying ? (
                    <Pause size={12} className="text-[#D5FF40]" />
                  ) : (
                    <Play size={12} className="text-[#D5FF40]" />
                  )}
                  <Mic size={12} className="text-white/60" />
                  <span className="max-w-[140px] truncate font-medium">{voiceoverName}</span>
                  {voiceoverDuration > 0 && (
                    <span className="font-mono text-white/50">· {formatClock(voiceoverDuration)}</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClearVoiceover}
                  aria-label="Remove voiceover"
                  className="grid h-5 w-5 place-items-center rounded-full text-white/55 hover:bg-rose-500 hover:text-white cursor-pointer"
                >
                  <X size={11} />
                </button>
              </span>
            )}

            {productPhotoName && (
              <span className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-[#2E3448] bg-[#141722] pl-1.5 pr-1.5 text-[12px] text-white">
                {productPhotoUrl ? (
                  <img
                    src={productPhotoUrl}
                    alt=""
                    className="h-5 w-5 rounded-full object-cover border border-[#D5FF40]/40"
                  />
                ) : (
                  <Package size={12} className="text-[#D5FF40]" />
                )}
                <span className="max-w-[140px] truncate font-medium">{productPhotoName}</span>
                <button
                  type="button"
                  onClick={() => onClearProductPhoto?.()}
                  aria-label="Remove product photo"
                  title="Remove product photo"
                  className="grid h-5 w-5 place-items-center rounded-full text-white/65 hover:bg-rose-500 hover:text-white cursor-pointer"
                >
                  <X size={11} />
                </button>
              </span>
            )}

            {attachedScriptText.trim() && (
              <span className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-[#2E3448] bg-[#141722] pl-2.5 pr-1.5 text-[12px] text-white">
                <button
                  type="button"
                  onClick={onEditAttachedScript}
                  className="inline-flex items-center gap-1.5 text-white/90 hover:text-white cursor-pointer"
                >
                  <FileText size={12} className="text-[#D5FF40]" />
                  <span className="max-w-[140px] truncate font-medium">
                    {attachedScriptFileName ||
                      `${attachedScriptMode === 'storyboard' ? 'Storyboard' : 'Script'} ~${estimatedScriptSec}s`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onClearAttachedScript}
                  aria-label="Remove attached script"
                  className="grid h-5 w-5 place-items-center rounded-full text-white/55 hover:bg-rose-500 hover:text-white cursor-pointer"
                >
                  <X size={11} />
                </button>
              </span>
            )}

            {storyboardImageName && (
              <span className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-[#2E3448] bg-[#141722] pl-2.5 pr-1.5 text-[12px] text-white">
                <LayoutGrid size={12} className="text-[#D5FF40]" />
                <span className="max-w-[140px] truncate font-medium">{storyboardImageName}</span>
                <button
                  type="button"
                  onClick={onClearStoryboardImage}
                  aria-label="Remove storyboard image"
                  className="grid h-5 w-5 place-items-center rounded-full text-white/55 hover:bg-rose-500 hover:text-white cursor-pointer"
                >
                  <X size={11} />
                </button>
              </span>
            )}

            {uploadedReferences.map((ref) => (
              <span
                key={ref.id || ref.url}
                className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-[#2E3448] bg-[#141722] pl-1.5 pr-1.5 text-[12px] text-white"
              >
                {ref.url ? (
                  <img
                    src={ref.url}
                    alt=""
                    className="h-5 w-5 rounded-full object-cover border border-white/15"
                  />
                ) : (
                  <ImageIcon size={12} className="text-[#D5FF40]" />
                )}
                <span className="max-w-[120px] truncate font-medium">{ref.title || 'Ref image'}</span>
                <button
                  type="button"
                  onClick={() => onRemoveUploadedRef?.(ref)}
                  aria-label="Remove reference"
                  className="grid h-5 w-5 place-items-center rounded-full text-white/55 hover:bg-rose-500 hover:text-white cursor-pointer"
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Top Utility Strip (Image Studio style: Single Settings Summary Drop-up Pill + New Chat + Shorts) */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          <button
            ref={settingsBtnRef}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={settingsOpen}
            onClick={onOpenSettings}
            title="Open Template, Mode, Model, Ratio & Voice settings"
            className={`inline-flex h-7 max-w-[68vw] sm:max-w-none items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-semibold text-white transition active:scale-95 cursor-pointer touch-manipulation ${
              settingsOpen
                ? 'border-[#D5FF40] bg-[#D5FF40]/15'
                : 'border-white/[0.1] bg-[#14161D] hover:border-[#D5FF40]/60'
            }`}
          >
            <Settings2 size={12} className="shrink-0 text-[#D5FF40]" />
            <span className="truncate">{settingsSummaryLabel}</span>
            <ChevronUp
              size={12}
              className={`shrink-0 text-white/60 transition-transform duration-150 ${
                settingsOpen ? 'rotate-180 text-[#D5FF40]' : ''
              }`}
            />
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            {hasActiveChat && onNewChat && (
              <button
                type="button"
                disabled={busy}
                onClick={onNewChat}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.1] bg-[#14161D] px-2.5 text-[12px] font-semibold text-neutral-200 transition hover:border-white/[0.22] hover:bg-white/[0.08] hover:text-white active:scale-95 cursor-pointer disabled:opacity-45"
                title="Start a new video chat"
              >
                <RotateCcw size={11} className="shrink-0" />
                <span>New Chat</span>
              </button>
            )}
            <span
              className="inline-flex h-7 items-center rounded-lg border border-white/[0.1] bg-[#14161D] px-2.5 font-mono text-[12px] font-bold tabular-nums text-[#D5FF40]"
              title="Available Shorts balance"
            >
              {shortsBalance}⚡
            </span>
          </div>
        </div>

        {/* Premium Elevated Chat Dock Box (matching Image Studio bar) */}
        <div className="rounded-2xl border-[1.5px] border-[#D5FF40]/70 bg-gradient-to-b from-[#1E2436] via-[#131726] to-[#0D101B] px-2.5 sm:px-3.5 py-3 sm:py-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_0_24px_rgba(213,255,64,0.14),0_16px_40px_rgba(0,0,0,0.85)] flex items-center gap-2 sm:gap-2.5">
          {/* + Attach Pill Button */}
          <div ref={attachWrapRef} className="relative shrink-0">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => setAttachOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={attachOpen}
              title="Attach image, product photo, voiceover, video, storyboard, or script"
              className="flex h-11 sm:h-12 shrink-0 items-center gap-1.5 rounded-xl border border-dashed border-emerald-400/50 bg-emerald-500/12 px-2.5 sm:px-3 text-[12px] font-bold text-emerald-200 transition-all hover:border-[#D5FF40]/75 hover:bg-emerald-500/20 active:scale-95 cursor-pointer touch-manipulation disabled:opacity-50"
            >
              {isUploading ? (
                <Loader2 size={13} className="animate-spin text-[#D5FF40]" />
              ) : (
                <Plus size={14} className="stroke-[2.5] text-[#D5FF40]" />
              )}
              <span>Attach</span>
            </button>

            {attachOpen && (
              <div
                role="menu"
                className="absolute bottom-full left-0 mb-2.5 z-[95] w-64 rounded-2xl border border-[#2E3448] bg-[#161926] p-1.5 shadow-[0_18px_45px_rgba(0,0,0,0.92)] space-y-0.5"
              >
                <div className="px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-white/45">
                  Attach Media or Script
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAttachOpen(false);
                    refImgInputRef.current?.click();
                  }}
                  className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-white/85 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                >
                  <ImageIcon size={15} className="shrink-0 text-[#D5FF40]" />
                  <span>Reference image</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAttachOpen(false);
                    prodImgInputRef.current?.click();
                  }}
                  className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-white/85 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                >
                  <Package size={15} className="shrink-0 text-[#D5FF40]" />
                  <span>Product photo</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAttachOpen(false);
                    voiceAudioInputRef.current?.click();
                  }}
                  className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-white/85 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                >
                  <Mic size={15} className="shrink-0 text-[#D5FF40]" />
                  <span>Voiceover / audio</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAttachOpen(false);
                    voiceVideoInputRef.current?.click();
                  }}
                  className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-white/85 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                >
                  <Film size={15} className="shrink-0 text-[#D5FF40]" />
                  <span>Video clip (extract voice)</span>
                </button>
                <div className="my-1 h-px bg-white/[0.08]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAttachOpen(false);
                    onOpenStoryboardModal?.();
                  }}
                  className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-white/85 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                >
                  <LayoutGrid size={15} className="shrink-0 text-[#D5FF40]" />
                  <span>Storyboard (img / AI text)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAttachOpen(false);
                    onOpenScriptModal?.();
                  }}
                  className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-white/85 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                >
                  <FileText size={15} className="shrink-0 text-[#D5FF40]" />
                  <span>Script (paste / file)</span>
                </button>
              </div>
            )}
          </div>

          {/* Prompt Textarea */}
          <textarea
            ref={textareaRef}
            rows={2}
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            onInput={(e) => {
              const el = e.currentTarget;
              el.style.height = 'auto';
              el.style.height = `${Math.min(Math.max(el.scrollHeight, 54), 132)}px`;
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="no-scrollbar max-h-[132px] min-h-[54px] sm:min-h-[58px] min-w-0 flex-1 resize-none overflow-y-auto bg-transparent py-1.5 text-[16px] sm:text-[14px] leading-[1.45] text-white placeholder-[#C0C2B8]/60 select-text touch-manipulation focus:outline-none"
          />

          {/* Tactile 3D Generate / Apply / Stop CTA Button (taller & narrower) */}
          {busy && !canSend ? (
            <button
              type="button"
              onClick={onStop}
              className="flex h-12 sm:h-[52px] shrink-0 items-center justify-center gap-1 rounded-xl border border-red-500/45 bg-red-500/20 px-3 font-black text-[12px] uppercase tracking-wide text-red-200 transition-all hover:bg-red-500/30 hover:text-white active:scale-95 cursor-pointer touch-manipulation"
            >
              <Square size={10} className="fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              className="flex h-12 sm:h-[52px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-[#F0FF9E]/75 bg-gradient-to-b from-[#EBFF80] via-[#D5FF40] to-[#98C90E] px-3 sm:px-3.5 text-[#08090C] shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_3px_0_#5D7D05,0_10px_24px_rgba(213,255,64,0.34)] transition-all hover:brightness-105 active:translate-y-[2px] active:shadow-[0_1px_0_#5D7D05] cursor-pointer touch-manipulation disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <span className="text-[12px] font-black leading-none tracking-tight">
                {busy ? 'Queue' : isEditMode ? 'Apply' : 'Generate'}
              </span>
              {estimatedCost > 0 && !isEditMode && (
                <span className="rounded bg-black/15 px-1.5 py-0.5 font-mono text-[10px] font-extrabold leading-none">
                  {estimatedCost}⚡
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
