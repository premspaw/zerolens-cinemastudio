import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronUp,
  NotebookPen,
  FileText,
  Film,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  Mic,
  Package,
  Pause,
  Play,
  ImagePlus,
  RotateCcw,
  Settings2,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import PhotoStrip from './PhotoStrip';
import { formatClock } from '../stylesHelpers';

export default function Composer({
  value = '',
  onChange,
  onUsePrompt,
  onPastePrompt,
  promptSummary,
  onSubmit,
  onStop,
  busy = false,
  isUploading = false,
  placeholder = 'Describe your video, or ask for an edit…',
  textareaRef,
  settingsSummaryLabel = 'Manual · Muse 2 · 9:16',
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
  scriptAsVoiceover = true,
  onToggleScriptVoiceover,
  onEditAttachedScript,
  onClearAttachedScript,
  storyboardImageName = '',
  onClearStoryboardImage,
  uploadedReferences = [],
  onReferenceRole,
  templateName,
  onRemoveUploadedRef,
  // + Attach triggers
  onPickReferenceImage,
  onPickProductPhoto,
  onPickVoiceoverAudio,
  onPickVideoForVoice,
  onPickStoryboardImages,
  remainingImages = 8,
  onOpenScriptModal,
  // Settings trigger
  onOpenSettings,
  settingsOpen = false,
  settingsBtnRef = null,
}) {
  const promptDialog = useRef(null);
  const [brief, setBrief] = useState('');
  const openPrompt = () => {
    setBrief(value);
    promptDialog.current?.showModal();
  };
  const [attachOpen, setAttachOpen] = useState(false);
  const attachWrapRef = useRef(null);
  const refImgInputRef = useRef(null);
  const prodImgInputRef = useRef(null);
  const storyboardInputRef = useRef(null);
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

  useEffect(() => {
    const field = textareaRef?.current;
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = Math.min(132, Math.max(field.scrollHeight, 54)) + 'px';
  }, [value, textareaRef]);

  const hasChips = Boolean(
    voiceoverName ||
      productPhotoName ||
      attachedScriptText.trim() ||
      storyboardImageName
  );

  const canSend = Boolean(
    !isUploading && !(busy && promptSummary) &&
      ((!busy && templateName) || String(value || '').trim() ||
        voiceoverName ||
        productPhotoName ||
        attachedScriptText.trim() ||
        storyboardImageName ||
        uploadedReferences.length > 0)
  );

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (canSend) onSubmit?.();
    }
  };

  return (
    <>
    <dialog
      ref={promptDialog}
      aria-labelledby="full-video-prompt"
      className="m-auto max-h-[90dvh] w-[min(620px,94vw)] overflow-y-auto rounded-2xl border border-white/15 bg-[#14161D] p-4 text-white backdrop:bg-black/70 sm:p-6"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="full-video-prompt" className="text-lg font-bold">Video Prompt</h2>
        <button type="button" aria-label="Close prompt" onClick={() => promptDialog.current.close()} className="grid size-10 place-items-center"><X size={18} /></button>
      </div>
      <p className="mb-3 text-sm text-white/70">Paste your characters, locations, timing and dialogue. Generate will render the full video without stopping for manual review.</p>
      <textarea
        aria-label="Full video prompt"
        value={brief}
        onChange={event => setBrief(event.target.value)}
        placeholder={'Duration: 16 seconds\nCharacter: A courier in a yellow raincoat\nLocation: A quiet train station\n0-8s: She runs past the clock.\n8-16s: She turns and says "You made it."'}
        className="block h-[clamp(140px,38dvh,340px)] w-full resize-y rounded-xl border border-white/15 bg-[#0A0B0E] p-3 text-base leading-6 outline-none focus:border-[#D5FF40]"
      />
      <div className="mt-4 flex justify-end gap-3">
        <button type="button" className="px-3 text-sm" onClick={() => promptDialog.current.close()}>Cancel</button>
        <button type="button" disabled={!brief.trim()} className="h-11 rounded-xl bg-[#D5FF40] px-5 text-sm font-bold text-black disabled:opacity-40" onClick={() => {
          onUsePrompt(brief.trim());
          promptDialog.current.close();
        }}>Use Prompt</button>
      </div>
    </dialog>
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend) onSubmit?.();
      }}
      className="studio-composer relative z-20 shrink-0 px-3 sm:px-5 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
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
        ref={storyboardInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => onPickStoryboardImages?.(event)}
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
          <div className="flex max-h-[24dvh] flex-wrap items-center gap-1.5 overflow-y-auto px-0.5">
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
                {attachedScriptMode !== 'storyboard' && onToggleScriptVoiceover && (
                  <button
                    type="button"
                    onClick={onToggleScriptVoiceover}
                    title={scriptAsVoiceover
                      ? 'Voiceover ON: narrates this script continuously throughout the video'
                      : 'Voiceover OFF: click to narrate this script as voiceover'}
                    className={`inline-flex h-5 items-center gap-1 rounded-full border px-2 text-[10.5px] font-bold transition cursor-pointer ${
                      scriptAsVoiceover
                        ? 'border-[#D5FF40]/50 bg-[#D5FF40]/15 text-[#D5FF40]'
                        : 'border-white/15 bg-white/[0.04] text-slate-400 hover:text-white'
                    }`}
                  >
                    {scriptAsVoiceover ? <Volume2 size={10} /> : <VolumeX size={10} />}
                    <span>{scriptAsVoiceover ? 'VO ON' : 'VO OFF'}</span>
                  </button>
                )}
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

          </div>
        )}
        {uploadedReferences.length > 0 && (
          <PhotoStrip photos={uploadedReferences} editable disabled={busy || isUploading}
            onRole={onReferenceRole} onRemove={onRemoveUploadedRef} />
        )}

        {/* Top Utility Strip (Image Studio style: Single Settings Summary Drop-up Pill + New Chat + Shorts) */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          <button
            ref={settingsBtnRef}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={settingsOpen}
            onClick={onOpenSettings}
            aria-label={'Studio settings, ' + settingsSummaryLabel}
            title={settingsSummaryLabel}
            className={`inline-flex h-10 min-w-0 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-semibold text-white transition active:scale-95 cursor-pointer touch-manipulation ${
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
                className="inline-flex h-10 items-center gap-1 rounded-lg border border-white/[0.1] bg-[#14161D] px-2.5 text-[12px] font-semibold text-neutral-200 transition hover:border-white/[0.22] hover:bg-white/[0.08] hover:text-white active:scale-95 cursor-pointer disabled:opacity-45"
                aria-label="New Chat" title="Start a new video chat"
              >
                <RotateCcw size={11} className="shrink-0" />
                <span className="studio-new-label">New Chat</span>
              </button>
            )}
            <span
              className="inline-flex h-7 items-center rounded-lg border border-white/[0.1] bg-[#14161D] px-2.5 font-mono text-[12px] font-bold tabular-nums text-[#D5FF40]"
              title="Available Coins balance"
            >
              {shortsBalance}⚡
            </span>
          </div>
        </div>

        {promptSummary && (
          <button type="button" onClick={openPrompt} className="flex min-h-10 w-full items-center gap-2 rounded-lg bg-white/5 px-3 text-left text-xs text-white/80">
            <NotebookPen size={16} className="shrink-0 text-[#D5FF40]" />
            <span className="flex-1">Full prompt / {promptSummary}</span>
            <span className="font-semibold text-[#D5FF40]">Edit</span>
          </button>
        )}
        <div className="grid grid-cols-[1fr_auto] gap-2 rounded-2xl border border-white/15 bg-[#14161D] p-2.5 focus-within:border-[#D5FF40]/60 sm:p-3">
          {/* + Attach Pill Button */}
          <div ref={attachWrapRef} className="relative w-fit row-start-2">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => setAttachOpen((prev) => !prev)}
              aria-label="Attach"
              aria-haspopup="menu"
              aria-expanded={attachOpen}
              title="Attach image, product photo, voiceover, video, storyboard, or script"
              className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 sm:px-3 text-[13px] font-semibold text-white hover:border-[#D5FF40]/75 hover:bg-white/10 active:scale-95 cursor-pointer touch-manipulation disabled:opacity-50"
            >
              {isUploading ? (
                <Loader2 size={13} className="animate-spin text-[#D5FF40]" />
              ) : (
                <ImagePlus size={19} className="text-[#D5FF40]" />
              )}
              <span>Attach</span>
            </button>

            {attachOpen && (
              <div
                role="menu"
                aria-label="Attach to video"
                className="absolute bottom-full left-0 z-[95] mb-2.5 max-h-[min(62dvh,calc(100dvh-170px),490px)] w-[min(340px,calc(100vw-48px))] overflow-y-auto overscroll-contain rounded-2xl border border-[#353C50] bg-[#14161D] p-1.5 shadow-xl"
              >
                <p className="px-3 py-2 text-xs leading-5 text-[#C0C5D1]">
                  {remainingImages > 0
                    ? `Choose up to ${remainingImages} more ${remainingImages === 1 ? 'image' : 'images'}. Change any tag after upload.`
                    : 'All image slots are full. Remove an image to add another.'}
                </p>
                {[
                  [NotebookPen, 'Prompt', 'Paste a full video prompt with timing and dialogue.', null],
                  [ImageIcon, 'Photos', 'Add people, places or objects.', refImgInputRef],
                  [LayoutGrid, 'Storyboard Images', 'Add one sheet or individual shots in order.', storyboardInputRef],
                  [Package, 'Product Photos', 'Show the same product from different angles.', prodImgInputRef],
                  [FileText, 'Script', 'Paste dialogue or upload a text file.', null],
                  [Mic, 'Voiceover', 'Use an audio recording to time your shots.', voiceAudioInputRef],
                  [Film, 'Extract Audio from Video', 'Use just the soundtrack.', voiceVideoInputRef],
                ].map(([Icon, label, detail, picker]) => (
                  <button
                    key={label}
                    type="button"
                    role="menuitem"
                    disabled={remainingImages === 0 && [refImgInputRef, storyboardInputRef, prodImgInputRef].includes(picker)}
                    onClick={() => {
                      setAttachOpen(false);
                      if (label === 'Prompt') openPrompt();
                      else if (picker) picker.current?.click();
                      else onOpenScriptModal?.();
                    }}
                    className="flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-white/[0.07] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D5FF40] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Icon size={17} className="mt-0.5 shrink-0 text-[#D5FF40]" aria-hidden="true" />
                    <span>
                      <span className="block text-sm font-semibold text-white">{label}</span>
                      <span className="mt-0.5 block text-[13px] leading-[18px] text-[#BBC2D2]">{detail}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Prompt Textarea */}
          <textarea
            ref={textareaRef}
            rows={2}
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={event => {
              const text = event.clipboardData.getData('text/plain');
              if (!value.trim() && !attachedScriptText && (text.trim().length >= 100 || text.trim().includes('\n'))) onPastePrompt?.();
            }}
            aria-label="Video prompt"
            placeholder={placeholder}
            className="no-scrollbar col-span-2 row-start-1 w-full px-1 max-h-[min(132px,24dvh)] min-h-[54px] min-w-0 resize-none overflow-y-auto bg-transparent py-1.5 text-[16px] sm:text-[15px] leading-[1.45] text-white placeholder-[#C0C2B8]/60 select-text touch-manipulation focus:outline-none"
          />

          {/* Tactile 3D Generate / Apply / Stop CTA Button (taller & narrower) */}
          {busy && !String(value || '').trim() ? (
            <button
              type="button"
              onClick={onStop}
              className="flex h-12 sm:h-[52px] shrink-0 items-center justify-center gap-1 rounded-xl border border-red-500/45 bg-red-500/20 px-3 font-black text-[12px] uppercase tracking-wide text-red-200 transition-all hover:bg-red-500/30 hover:text-white active:scale-95 cursor-pointer touch-manipulation"
            >
              <Square size={10} className="fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button data-zl-action="generate"
              type="submit"
              disabled={!canSend}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#D5FF40] px-4 text-[#0A0B0E] transition-colors hover:bg-[#E3FF80] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <span className="text-sm font-bold leading-none">
                {busy ? 'Queue' : isEditMode ? 'Apply' : 'Generate'}
              </span>
              {estimatedCost > 0 && !isEditMode && (
                <span className="rounded bg-black/15 px-1.5 py-0.5 font-mono text-xs font-semibold leading-none">
                  {estimatedCost}⚡
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </form>
    </>
  );
}
