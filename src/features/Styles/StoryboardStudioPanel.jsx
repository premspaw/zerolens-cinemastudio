import React, { useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  FilePlus2,
  ImagePlus,
  LayoutGrid,
  Loader2,
  MapPin,
  Package,
  Sparkles,
  Upload,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  Icon3DClapper,
  Icon3DPlay,
  Icon3DScript,
  Icon3DUpload,
} from '../ZeroEdits/components/SketchDirectorIcons';

/**
 * StoryboardImportModal — Clean, distilled modal supporting BOTH:
 *  1) Pasting a storyboard from ChatGPT / Claude / JSON / Markdown / Script
 *  2) Uploading a Storyboard Sheet / Reference Board Image (.png/.jpg/.webp) or text file (.txt/.md/.json/.fountain)
 */
export function StoryboardImportModal({
  mode = 'storyboard', // 'storyboard' | 'script'
  setMode,
  selectedTemplateName = 'Custom',
  textValue = '',
  setTextValue,
  fileName = '',
  setFileName,
  storyboardImageUrl = '',
  storyboardImageName = '',
  onSelectStoryboardImage,
  onClearStoryboardImage,
  onFileUpload,
  onPaste,
  onAttachToComposer,
  onAnalyzeStoryboard,
  scriptAsVoiceover = true,
  onToggleScriptVoiceover,
  onClose,
  busy = false,
  error = '',
  estimatedSec = 15,
  mobileViewport = null,
  textareaRef = null,
}) {
  const imageInputRef = useRef(null);
  const docInputRef = useRef(null);
  const isStoryboard = mode !== 'script';

  return (
    <section
      style={
        mobileViewport
          ? { top: `${mobileViewport.top}px`, height: `${mobileViewport.height}px` }
          : undefined
      }
      onDragOver={(e) => {
        if (isStoryboard) e.preventDefault();
      }}
      onDrop={(e) => {
        if (!isStoryboard) return;
        e.preventDefault();
        const f = e.dataTransfer?.files?.[0];
        if (f && String(f.type || '').startsWith('image/')) {
          onSelectStoryboardImage?.(f);
        }
      }}
      className="fixed inset-x-0 top-0 bottom-0 z-[130] sm:static sm:inset-auto sm:z-auto mx-auto flex h-full w-full max-w-4xl min-h-0 flex-col overflow-hidden bg-gradient-to-b from-[#181C2A] via-[#111420] to-[#0C0F18] font-['Inter',system-ui,sans-serif] antialiased sm:rounded-2xl sm:border sm:border-[#D5FF40]/30 shadow-[0_28px_80px_rgba(0,0,0,0.92)]"
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-white/[0.02] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          {!setMode ? (
            <h2 className="text-base font-semibold text-white">Attach Script</h2>
          ) : (
            <div className="inline-flex rounded-xl border border-white/[0.09] bg-[#090B12] p-1">
              <button
                type="button"
                onClick={() => setMode?.('storyboard')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-bold transition cursor-pointer ${
                  isStoryboard
                    ? 'bg-[#D5FF40] text-[#0A0B0E]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <LayoutGrid className="size-3.5" />
                <span>Storyboard</span>
              </button>
              <button
                type="button"
                onClick={() => setMode?.('script')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-bold transition cursor-pointer ${
                  !isStoryboard
                    ? 'bg-[#D5FF40] text-[#0A0B0E]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon3DScript className="size-3.5" />
                <span>Verbatim Script</span>
              </button>
            </div>
          )}
          <span className="hidden sm:inline text-[12px] font-medium text-slate-400 truncate">
            {selectedTemplateName} · {textValue.trim() ? `~${estimatedSec}s estimated` : 'Auto-timed'}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/[0.09] bg-white/[0.04] text-slate-400 transition hover:bg-white/[0.08] hover:text-white cursor-pointer"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* Body */}
      <div className="custom-scrollbar min-h-0 flex-1 flex flex-col gap-3 overflow-y-auto p-4 sm:p-5">
        <p className="text-xs text-[#949EBA] text-pretty">
          {isStoryboard
            ? 'Paste a storyboard from ChatGPT or Claude, or upload a storyboard sheet image. AI extracts every shot, vibe, character, location, and product so you can attach photos before creating the video.'
            : 'Paste your dialogue or voiceover, or upload a TXT, MD, JSON or Fountain file up to 1 MB.'}
        </p>

        {/* Action Toolbar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onPaste}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D5FF40]/35 bg-[#D5FF40]/10 px-3 text-[11px] font-semibold text-[#D5FF40] transition hover:bg-[#D5FF40]/20 cursor-pointer"
            >
              <ClipboardPaste className="size-3.5" />
              <span>Paste Text</span>
            </button>

            <button
              type="button"
              onClick={() => docInputRef.current?.click()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#2C344A] bg-[#151924] px-3 text-[11px] font-semibold text-white/85 transition hover:border-white/30 cursor-pointer"
            >
              <Icon3DUpload className="size-3.5" />
              <span>Upload File</span>
            </button>
            <input
              ref={docInputRef}
              type="file"
              accept=".txt,.md,.json,.fountain,text/plain,text/markdown,application/json"
              className="hidden"
              onChange={onFileUpload}
            />

            {!isStoryboard && onToggleScriptVoiceover && (
              <button
                type="button"
                onClick={onToggleScriptVoiceover}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-semibold transition cursor-pointer ${
                  scriptAsVoiceover
                    ? 'border-[#D5FF40]/45 bg-[#D5FF40]/15 text-[#D5FF40]'
                    : 'border-[#2C344A] bg-[#151924] text-slate-400 hover:text-white'
                }`}
              >
                {scriptAsVoiceover ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
                <span>{scriptAsVoiceover ? 'Voiceover: ON (Explainer VO)' : 'Voiceover: OFF'}</span>
              </button>
            )}

            {isStoryboard && (
              <>
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/10 px-3 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/20 cursor-pointer"
                >
                  <ImagePlus className="size-3.5" />
                  <span>{storyboardImageUrl ? 'Replace Board Image' : 'Upload Storyboard Image'}</span>
                </button>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) onSelectStoryboardImage?.(f);
                  }}
                />
              </>
            )}
          </div>

          {fileName && (
            <span className="text-[11px] text-[#8E97B0] truncate max-w-[200px]">
              File: <strong className="text-white/85">{fileName}</strong>
            </span>
          )}
        </div>

        {/* Attached Storyboard Image Preview */}
        {isStoryboard && storyboardImageUrl && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-400/30 bg-[#121824] p-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={storyboardImageUrl}
                alt={storyboardImageName || 'Storyboard sheet'}
                className="size-12 rounded-lg object-cover border border-white/15 bg-black shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {storyboardImageName || 'Storyboard Sheet Image'}
                </div>
                <div className="text-[11px] text-sky-200/80">
                  Vision AI will read every panel, camera angle, lighting rig, and character vibe.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClearStoryboardImage}
              aria-label="Remove storyboard image"
              className="grid size-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-black/40 text-white/65 hover:border-rose-400/40 hover:text-rose-200 cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}

        {/* Textarea */}
        <label className="flex min-h-0 flex-1 flex-col">
          <span className="mb-1.5 block text-[11px] font-semibold text-white/80">
            {isStoryboard
              ? 'Storyboard Shots, ChatGPT / Claude Output, or Creative Notes'
              : 'Exact Spoken Script and Dialogue'}
          </span>
          <textarea
            ref={textareaRef}
            value={textValue}
            onChange={(event) => {
              setTextValue(event.target.value);
              if (fileName) setFileName?.('');
            }}
            rows={10}
            maxLength={60000}
            className="custom-scrollbar min-h-[160px] sm:min-h-[240px] w-full flex-1 resize-y rounded-xl border border-[#262C3E] bg-[#090A0E] p-3.5 font-mono text-[14px] sm:text-xs leading-6 text-white/90 outline-none transition focus:border-[#D5FF40]/60 select-text"
            placeholder={
              isStoryboard
                ? 'Scene 1 (0-3s): Macro low-angle shot of the matte-black espresso bottle on wet volcanic stone, warm 3200K rim light.\nScene 2 (3-7s): Maya steps into the sunlit brutalist kitchen, picks up the bottle...\n\n(Paste any ChatGPT/Claude table, JSON, numbered shot list, or leave notes for an uploaded storyboard image)'
                : 'INT. STUDIO - NIGHT\n\nMAYA: Every detail starts before the camera rolls.\n\nClose on the matte titanium dial...'
            }
          />
        </label>

        {error && (
          <div role="alert" className="shrink-0 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#222736] px-4 py-3 sm:px-5 pb-[calc(12px+env(safe-area-inset-bottom,0px))] sm:pb-3">
        <span className="hidden sm:inline text-[11px] text-[#8E97B0] tabular-nums">
          {textValue.length.toLocaleString()} / 60,000 chars
        </span>
        <div className="ml-auto flex items-center gap-2">
          {!isStoryboard ? (
            <button type="button" disabled={busy || !textValue.trim()} onClick={onAttachToComposer}
              className="h-10 cursor-pointer rounded-xl bg-[#D5FF40] px-4 text-sm font-semibold text-[#0A0B0E] disabled:opacity-50">
              Attach Script
            </button>
          ) : (
            <>
              {textValue.trim() && !storyboardImageUrl && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onAttachToComposer}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2C344A] bg-[#151924] px-3.5 text-xs font-semibold text-white/85 transition hover:border-white/30 cursor-pointer disabled:opacity-40"
                >
                  <Check className="size-3.5 text-[#D5FF40]" />
                  <span>Attach to Prompt</span>
                </button>
              )}
              <button
                type="button"
                disabled={busy || (!textValue.trim() && !storyboardImageUrl)}
                onClick={() => onAnalyzeStoryboard?.(mode)}
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#D5FF40] px-4 text-xs font-bold text-[#0A0B0E] transition hover:bg-[#c5ef35] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Sparkles className="size-3.5" />
                <span>Analyze Storyboard</span>
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * StoryboardStudioReview — The interactive "Smart Asset Checklist" & Visual Beat Board
 * shown after AI analyzes either:
 *   Route A: Prompt + Product / Reference images
 *   Route B: Imported ChatGPT / Claude / Image Storyboard
 *
 * Explicitly asks the user to upload photos for detected Characters, Locations, and Products
 * (or leave on AI Auto), lets them edit beats/script, choose Keyframe Preview vs Direct Video,
 * and generate a cohesive, anti-slop video.
 */
export function StoryboardStudioReview({
  manualDraft,
  templates = [],
  uploadedReferences = [],
  generatedAssets = [],
  isUploadingReference = false,
  onUploadTargetedReference,
  onRemoveAsset,
  onUpdateScript,
  onUpdateBeat,
  onUpdateVisualNotes,
  onApplyHook,
  hookSuggestions = [],
  onNewStory,
  startingNewStory = false,
  onPrepareKeyframes,
  onCreateCompleteVideo,
  busy = false,
  scriptChanged = false,
  needsReferenceRefresh = false,
}) {
  const [previewFramesFirst, setPreviewFramesFirst] = useState(true);
  const slotInputRefs = useRef({});

  const plan = manualDraft?.plan || {};
  const characters = Array.isArray(plan.characters) ? plan.characters : [];
  const locations = Array.isArray(plan.locations) ? plan.locations : [];
  const propsList = Array.isArray(plan.props) ? plan.props : [];
  const beats = Array.isArray(plan.beats) && plan.beats.length
    ? plan.beats
    : Array.isArray(plan.scenes)
      ? plan.scenes
      : [];
  const styleBible = plan.styleBible || null;
  const templateName = templates.find((t) => t.id === manualDraft?.templateId)?.name || 'Custom Style';

  const findUploadedForSlot = (kind, id, name) => {
    const cleanId = String(id || '').toLowerCase();
    const cleanName = String(name || '').trim().toLowerCase();
    return uploadedReferences.find((asset) => {
      if (asset.referenceType !== kind) return false;
      const target = String(asset.referenceTarget || '').toLowerCase();
      if (cleanId && (target === cleanId || String(asset.characterId || '').toLowerCase() === cleanId || String(asset.locationId || '').toLowerCase() === cleanId)) {
        return true;
      }
      if (cleanName && target === cleanName) return true;
      if (kind === 'product' && (!target || target === 'auto' || target === cleanId)) return true;
      return false;
    });
  };

  const triggerSlotFile = (slotKey) => {
    slotInputRefs.current[slotKey]?.click();
  };

  const keyframesReady = generatedAssets.filter((a) => a.assetRole === 'keyframe' || String(a.badge || '').includes('KEYFRAME') || String(a.badge || '').includes('COLLAGE STILL'));
  const isCollageTemplate = manualDraft?.templateId === 'collageBroll';
  const referencesBuilt = manualDraft?.stage === 'references_ready' || keyframesReady.length > 0;

  return (
    <section className="mx-auto flex h-full w-full max-w-5xl min-h-0 flex-col overflow-hidden rounded-2xl border border-[#232838] bg-[#0E1016] shadow-2xl">
      {/* Top Bar */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#222736] px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-[#D5FF40]/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D5FF40]">
              {manualDraft?.templateId ? 'Manual | Keyframe-to-Keyframe' : 'Manual | Reference-to-Video'}
            </span>
            <span className="text-[11px] text-[#8E97B0] tabular-nums">
              {beats.length} Scenes · {manualDraft.totalDuration}s · {templateName}
            </span>
          </div>
          <h2 className="mt-1 truncate text-sm sm:text-base font-bold text-white text-balance">
            {plan.title || manualDraft.topic || 'Untitled Storyboard'}
          </h2>
        </div>

        <button
          type="button"
          disabled={busy || startingNewStory}
          onClick={onNewStory}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#2A3042] bg-[#141722] px-3 text-xs font-semibold text-white/80 hover:border-white/30 hover:text-white cursor-pointer disabled:opacity-40"
        >
          <FilePlus2 className="size-3.5 text-[#D5FF40]" />
          <span>New</span>
        </button>
      </header>

      {/* Main Scrollable Content */}
      <div className="custom-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
        {/* 1. SMART ASSET CHECKLIST — Characters, Locations, Products */}
        <div className="rounded-xl border border-[#252B3D] bg-[#131620] p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-white">
                Match Your Assets to This Storyboard
              </h3>
              <p className="mt-0.5 text-[11px] text-[#949EBA]">
                Upload photos for detected characters, locations, or products to lock exact identity. Unfilled slots are generated automatically.
              </p>
            </div>
            {isUploadingReference && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#D5FF40]">
                <Loader2 className="size-3.5 animate-spin" />
                <span>Uploading photo</span>
              </span>
            )}
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {/* Products / Hero Props */}
            {(propsList.length > 0 || manualDraft?.templateId === 'productAd') &&
              (propsList.length > 0
                ? propsList
                : [{ propId: 'product-hero', name: 'Hero Product', description: 'Upload product photo to lock exact packaging, logo, and colors.' }]
              ).map((prop, idx) => {
                const slotKey = `product-${prop.propId || idx}`;
                const matched = findUploadedForSlot('product', prop.propId, prop.name);
                return (
                  <div
                    key={slotKey}
                    className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 transition ${
                      matched
                        ? 'border-[#00FF87]/40 bg-[#00FF87]/[0.06]'
                        : 'border-[#262C3E] bg-[#0B0D13]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {matched ? (
                        <img
                          src={matched.url}
                          alt={prop.name || 'Product'}
                          className="size-10 rounded-lg object-cover border border-white/15 shrink-0"
                        />
                      ) : (
                        <div className="grid size-10 shrink-0 place-items-center rounded-lg border border-amber-400/25 bg-amber-500/10 text-amber-300">
                          <Package className="size-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                            Product
                          </span>
                          {matched && (
                            <span className="text-[10px] font-bold text-[#00FF87]">Locked</span>
                          )}
                        </div>
                        <div className="truncate text-xs font-semibold text-white">
                          {prop.name || prop.propId || 'Featured Item'}
                        </div>
                        <div className="truncate text-[10px] text-[#8E97B0]">
                          {prop.description || 'Exact shape & label lock'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={isUploadingReference || busy}
                        onClick={() => triggerSlotFile(slotKey)}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#2E364C] bg-[#161A26] px-2.5 text-[10px] font-bold text-white hover:border-[#D5FF40]/60 hover:text-[#D5FF40] cursor-pointer disabled:opacity-40"
                      >
                        <Upload className="size-3" />
                        <span>{matched ? 'Change' : 'Upload'}</span>
                      </button>
                      {matched && onRemoveAsset && (
                        <button
                          type="button"
                          aria-label={`Remove ${prop.name || 'product'} photo`}
                          onClick={() => onRemoveAsset(matched.id)}
                          className="grid size-7 place-items-center rounded-lg text-white/45 hover:bg-rose-500/15 hover:text-rose-200 cursor-pointer"
                        >
                          <X className="size-3.5" />
                        </button>
                      )}
                      <input
                        ref={(el) => { slotInputRefs.current[slotKey] = el; }}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          onUploadTargetedReference?.(e, {
                            referenceType: 'product',
                            referenceTarget: prop.propId || 'auto',
                            assetTitle: `${prop.name || 'Product'} Reference`,
                          });
                        }}
                      />
                    </div>
                  </div>
                );
              })}

            {/* Characters */}
            {characters.map((char, idx) => {
              const charId = char.characterId || char.id || `character-${idx + 1}`;
              const slotKey = `char-${charId}`;
              const matched = findUploadedForSlot('character', charId, char.name);
              return (
                <div
                  key={slotKey}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 transition ${
                    matched
                      ? 'border-[#00FF87]/40 bg-[#00FF87]/[0.06]'
                      : 'border-[#262C3E] bg-[#0B0D13]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {matched ? (
                      <img
                        src={matched.url}
                        alt={char.name || 'Character'}
                        className="size-10 rounded-lg object-cover border border-white/15 shrink-0"
                      />
                    ) : (
                      <div className="grid size-10 shrink-0 place-items-center rounded-lg border border-emerald-400/25 bg-emerald-500/10 text-emerald-300">
                        <User className="size-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                          Character
                        </span>
                        <span className="text-[10px] font-semibold text-[#8E97B0]">
                          {matched ? 'Photo Locked' : 'AI Auto'}
                        </span>
                      </div>
                      <div className="truncate text-xs font-semibold text-white">
                        {char.name || `Character ${idx + 1}`}
                      </div>
                      <div className="truncate text-[10px] text-[#8E97B0]">
                        {char.appearance || char.wardrobe || 'Consistent face & outfit'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={isUploadingReference || busy}
                      onClick={() => triggerSlotFile(slotKey)}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#2E364C] bg-[#161A26] px-2.5 text-[10px] font-bold text-white hover:border-[#D5FF40]/60 hover:text-[#D5FF40] cursor-pointer disabled:opacity-40"
                    >
                      <Upload className="size-3" />
                      <span>{matched ? 'Change' : 'Upload'}</span>
                    </button>
                    {matched && onRemoveAsset && (
                      <button
                        type="button"
                        aria-label={`Remove ${char.name || 'character'} photo`}
                        onClick={() => onRemoveAsset(matched.id)}
                        className="grid size-7 place-items-center rounded-lg text-white/45 hover:bg-rose-500/15 hover:text-rose-200 cursor-pointer"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                    <input
                      ref={(el) => { slotInputRefs.current[slotKey] = el; }}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        onUploadTargetedReference?.(e, {
                          referenceType: 'character',
                          referenceTarget: charId,
                          characterId: charId,
                          assetTitle: `${char.name || 'Character'} Reference`,
                        });
                      }}
                    />
                  </div>
                </div>
              );
            })}

            {/* Locations */}
            {locations.map((loc, idx) => {
              const locId = loc.locationId || `location-${idx + 1}`;
              const slotKey = `loc-${locId}`;
              const matched = findUploadedForSlot('location', locId, loc.name);
              return (
                <div
                  key={slotKey}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 transition ${
                    matched
                      ? 'border-[#00FF87]/40 bg-[#00FF87]/[0.06]'
                      : 'border-[#262C3E] bg-[#0B0D13]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {matched ? (
                      <img
                        src={matched.url}
                        alt={loc.name || locId}
                        className="size-10 rounded-lg object-cover border border-white/15 shrink-0"
                      />
                    ) : (
                      <div className="grid size-10 shrink-0 place-items-center rounded-lg border border-sky-400/25 bg-sky-500/10 text-sky-300">
                        <MapPin className="size-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                          Location
                        </span>
                        <span className="text-[10px] font-semibold text-[#8E97B0]">
                          {matched ? 'Photo Locked' : 'AI Auto'}
                        </span>
                      </div>
                      <div className="truncate text-xs font-semibold text-white">
                        {loc.name || `Location ${idx + 1}`}
                      </div>
                      <div className="truncate text-[10px] text-[#8E97B0]">
                        {loc.description || 'Consistent set & lighting'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={isUploadingReference || busy}
                      onClick={() => triggerSlotFile(slotKey)}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#2E364C] bg-[#161A26] px-2.5 text-[10px] font-bold text-white hover:border-[#D5FF40]/60 hover:text-[#D5FF40] cursor-pointer disabled:opacity-40"
                    >
                      <Upload className="size-3" />
                      <span>{matched ? 'Change' : 'Upload'}</span>
                    </button>
                    {matched && onRemoveAsset && (
                      <button
                        type="button"
                        aria-label={`Remove ${loc.name || 'location'} photo`}
                        onClick={() => onRemoveAsset(matched.id)}
                        className="grid size-7 place-items-center rounded-lg text-white/45 hover:bg-rose-500/15 hover:text-rose-200 cursor-pointer"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                    <input
                      ref={(el) => { slotInputRefs.current[slotKey] = el; }}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        onUploadTargetedReference?.(e, {
                          referenceType: 'location',
                          referenceTarget: locId,
                          locationId: locId,
                          assetTitle: `${loc.name || locId} Reference`,
                        });
                      }}
                    />
                  </div>
                </div>
              );
            })}

            {/* Style / Vibe Reference Slot */}
            {(() => {
              const slotKey = 'style-vibe';
              const matched = uploadedReferences.find(
                (a) => a.referenceType === 'style' || a.referenceType === 'storyboard'
              );
              return (
                <div
                  className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 transition ${
                    matched
                      ? 'border-[#D5FF40]/45 bg-[#D5FF40]/[0.06]'
                      : 'border-[#262C3E] bg-[#0B0D13]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {matched ? (
                      <img
                        src={matched.url}
                        alt="Style Vibe"
                        className="size-10 rounded-lg object-cover border border-white/15 shrink-0"
                      />
                    ) : (
                      <div className="grid size-10 shrink-0 place-items-center rounded-lg border border-[#D5FF40]/25 bg-[#D5FF40]/10 text-[#D5FF40]">
                        <Sparkles className="size-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#D5FF40]">
                        Vibe &amp; Lighting Lock
                      </div>
                      <div className="truncate text-xs font-semibold text-white">
                        {matched ? matched.title : styleBible?.look || 'Cinematic Look'}
                      </div>
                      <div className="truncate text-[10px] text-[#8E97B0]">
                        {styleBible?.lighting || 'Upload moodboard or frame'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isUploadingReference || busy}
                    onClick={() => triggerSlotFile(slotKey)}
                    className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-[#2E364C] bg-[#161A26] px-2.5 text-[10px] font-bold text-white hover:border-[#D5FF40]/60 hover:text-[#D5FF40] cursor-pointer disabled:opacity-40"
                  >
                    <Upload className="size-3" />
                    <span>{matched ? 'Change' : 'Upload'}</span>
                  </button>
                  <input
                    ref={(el) => { slotInputRefs.current[slotKey] = el; }}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      onUploadTargetedReference?.(e, {
                        referenceType: 'style',
                        referenceTarget: 'auto',
                        assetTitle: 'Vibe & Style Reference',
                      });
                    }}
                  />
                </div>
              );
            })()}
          </div>

          {/* Style Bible Strip */}
          {styleBible && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-2.5 text-[11px] text-[#949EBA]">
              <span className="font-semibold text-white/85">Locked Vibe:</span>
              <span className="truncate max-w-full">{styleBible.look}</span>
              {styleBible.lensRange && (
                <span className="rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] text-white/75">
                  {styleBible.lensRange}
                </span>
              )}
              {Array.isArray(styleBible.paletteHex) && styleBible.paletteHex.length > 0 && (
                <span className="inline-flex items-center gap-1">
                  {styleBible.paletteHex.slice(0, 5).map((hex) => (
                    <span
                      key={hex}
                      title={hex}
                      style={{ backgroundColor: hex }}
                      className="size-3 rounded-full border border-white/20"
                    />
                  ))}
                </span>
              )}
            </div>
          )}
        </div>

        {/* 2. SCENE-BY-SCENE STORYBOARD CARDS (Editable Visual & Camera) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-white">
              Scene Breakdown ({beats.length} Shots)
            </h3>
            <span className="text-[11px] text-[#8E97B0]">
              Edit any shot visual or camera direction before rendering
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {beats.map((beat, idx) => {
              const beatId = beat.beatId || beat.id || idx + 1;
              const startSec = Number(beat.globalStartSec ?? beat.startSec ?? 0);
              const endSec = Number(beat.globalEndSec ?? beat.endSec ?? startSec + 3);
              const dur = Math.max(1, +(endSec - startSec).toFixed(1));
              const keyframeImg = generatedAssets.find(
                (a) => a.kind === 'Images' && Number(a.beatId) === Number(beatId)
              );
              const spoken = Array.isArray(beat.spokenLines) && beat.spokenLines.length
                ? beat.spokenLines.map((l) => l.text).join(' ')
                : beat.dialogue || beat.narration || '';

              return (
                <article
                  key={beatId}
                  className="flex flex-col gap-2 rounded-xl border border-[#232838] bg-[#12151E] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold text-[#D5FF40] tabular-nums">
                      #{String(beatId).padStart(2, '0')} · {beat.label || `Scene ${beatId}`}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {beat.backgroundHex && (
                        <span
                          title={`${beat.colorFieldName || 'Color Field'} (${beat.backgroundHex})`}
                          className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-black/40 px-1.5 py-0.5 font-mono text-[9.5px] text-white/85"
                        >
                          <span style={{ backgroundColor: beat.backgroundHex }} className="size-2.5 rounded-full border border-white/25" />
                          <span>{beat.colorFieldName || beat.backgroundHex}</span>
                        </span>
                      )}
                      <span className="rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] text-[#949EBA] tabular-nums">
                        {startSec.toFixed(0)}s–{endSec.toFixed(0)}s ({dur}s)
                      </span>
                    </div>
                  </div>

                  {keyframeImg?.url && (
                    <img
                      src={keyframeImg.url}
                      alt={beat.label || `Scene ${beatId}`}
                      className="aspect-video w-full rounded-lg border border-white/10 bg-black object-cover"
                    />
                  )}

                  <textarea
                    value={beat.visual || beat.text || ''}
                    onChange={(e) => onUpdateBeat?.(idx, { visual: e.target.value, text: e.target.value })}
                    rows={2}
                    className="w-full resize-y rounded-lg border border-[#242A3B] bg-[#0A0C11] px-2.5 py-1.5 text-xs leading-relaxed text-white/90 outline-none focus:border-[#D5FF40]/50"
                    placeholder="Visual composition and action"
                  />

                  <div className="flex items-center gap-2">
                    <span className="shrink-0 text-[10px] font-semibold text-[#8E97B0]">Camera:</span>
                    <input
                      type="text"
                      value={beat.camera || beat.cameraMove || ''}
                      onChange={(e) => onUpdateBeat?.(idx, { camera: e.target.value, cameraMove: e.target.value })}
                      className="min-w-0 flex-1 rounded-md border border-[#242A3B] bg-[#0A0C11] px-2 py-1 text-[11px] text-sky-200 outline-none focus:border-sky-400/50"
                      placeholder="35mm anamorphic slow push-in"
                    />
                  </div>

                  {spoken && (
                    <div className="rounded-md bg-white/[0.03] px-2.5 py-1.5 text-[11px] italic text-white/75">
                      “{spoken}”
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>

        {/* 3. SPOKEN SCRIPT & EXTRA DIRECTION */}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col">
            <span className="mb-1.5 text-xs font-bold text-white">
              Voiceover &amp; Dialogue Script
            </span>
            <textarea
              value={manualDraft.script || ''}
              onChange={(e) => onUpdateScript?.(e.target.value)}
              rows={5}
              className="custom-scrollbar w-full flex-1 resize-y rounded-xl border border-[#242A3B] bg-[#0A0C11] p-3 text-xs leading-relaxed text-white/90 outline-none focus:border-[#D5FF40]/50"
              placeholder="Spoken narration or character lines (leave empty if speech is turned off)"
            />
          </label>

          <div className="flex flex-col gap-2.5">
            <label className="flex flex-col flex-1">
              <span className="mb-1.5 text-xs font-bold text-white">
                Director Vibe &amp; Continuity Notes
              </span>
              <textarea
                value={manualDraft.visualNotes || ''}
                onChange={(e) => onUpdateVisualNotes?.(e.target.value)}
                rows={3}
                className="w-full flex-1 resize-y rounded-xl border border-[#242A3B] bg-[#0A0C11] p-3 text-xs leading-relaxed text-white/85 outline-none focus:border-[#D5FF40]/50"
                placeholder="Optional: Keep warm Kodak 2383 film grain, natural skin texture, zero gloss, matte studio slate floor."
              />
            </label>

            {hookSuggestions.length > 0 && (
              <div className="rounded-xl border border-[#242A3B] bg-[#12151E] p-2.5">
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#D5FF40]">
                  Alternative Opening Hooks
                </div>
                <div className="space-y-1">
                  {hookSuggestions.slice(0, 2).map((hook, i) => (
                    <button
                      key={`${i}-${hook}`}
                      type="button"
                      onClick={() => onApplyHook?.(hook)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#0A0C11] px-2.5 py-1.5 text-left text-[11px] text-white/80 hover:border-[#D5FF40]/40 cursor-pointer"
                    >
                      <span className="truncate">{hook}</span>
                      <span className="shrink-0 text-[10px] font-bold text-[#D5FF40]">Use</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Action Bar — Manual Keyframe-to-Keyframe Workflow */}
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#222736] bg-[#0B0D13] px-4 py-3 sm:px-5">
        <label className="inline-flex items-center gap-2 text-xs text-white/80 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isCollageTemplate ? (previewFramesFirst || !referencesBuilt) : previewFramesFirst}
            onChange={(e) => setPreviewFramesFirst(e.target.checked)}
            className="size-4 rounded accent-[#D5FF40] cursor-pointer"
          />
          <span>
            {isCollageTemplate
              ? 'Gate 2: Generate & Review Completed Collage Stills Before Video Assembly'
              : manualDraft?.templateId ? 'Preview Scene Keyframes First' : 'Preview References First'}
          </span>
        </label>

        <div className="ml-auto flex items-center gap-2">
          {(isCollageTemplate ? (previewFramesFirst || !referencesBuilt) : previewFramesFirst) && (!referencesBuilt || scriptChanged || needsReferenceRefresh) ? (
            <button data-zl-action="generate"
              type="button"
              disabled={busy}
              onClick={onPrepareKeyframes}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#D5FF40] px-5 text-xs font-bold text-[#0A0B0E] shadow-[0_0_20px_rgba(213,255,64,0.18)] transition hover:bg-[#c5ef35] cursor-pointer disabled:opacity-40"
            >
              <Icon3DClapper className="size-4" />
              <span>
                {isCollageTemplate
                  ? (referencesBuilt ? 'Rebuild Gate 2 Collage Stills' : 'Gate 2: Generate Collage Stills')
                  : !manualDraft?.templateId ? (referencesBuilt ? 'Rebuild References' : 'Generate References') : (referencesBuilt ? 'Rebuild Scene Keyframes' : 'Step 1: Generate Scene Keyframes')}
              </span>
            </button>
          ) : (
            <button data-zl-action="generate"
              type="button"
              disabled={busy}
              onClick={() => onCreateCompleteVideo?.({ skipReferenceRebuild: referencesBuilt && !scriptChanged && !needsReferenceRefresh })}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#D5FF40] px-5 text-xs font-bold text-[#0A0B0E] shadow-[0_0_20px_rgba(213,255,64,0.22)] transition hover:bg-[#c5ef35] cursor-pointer disabled:opacity-40"
            >
              <Icon3DPlay className="size-4" />
              <span>
                {isCollageTemplate
                  ? 'Gate 3: Assemble Collage B-Roll Video'
                  : referencesBuilt
                    ? 'Generate Video'
                    : manualDraft?.templateId ? 'Generate Keyframes & Video' : 'Generate References & Video'}
              </span>
            </button>
          )}
        </div>
      </footer>
    </section>
  );
}

