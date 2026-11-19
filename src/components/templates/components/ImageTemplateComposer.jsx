import React from 'react';
import {
  X,
  Plus,
  Sparkles,
  Send,
  Loader2,
  Check,
  ChevronDown,
  Square,
  SlidersHorizontal,
  Gauge,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';
import {
  IMAGE_TEMPLATE_MODELS,
  IMAGE_ASPECT_RATIOS,
  IMAGE_QUALITIES,
  IMAGE_OUTPUT_FORMATS,
  IMAGE_BACKGROUNDS,
  MAX_USER_REFERENCE_IMAGES,
  getImageGenerationCost,
} from '../templatesConstants';
import { formatElapsed } from '../hooks/useImageTemplateRemix';

const RATIO_BOX_CLASSES = {
  '9:16': 'w-2.5 h-4',
  '3:4': 'w-3 h-3.5',
  '1:1': 'w-3.5 h-3.5',
  '16:9': 'w-4 h-2.5',
};

/**
 * Sticky chat composer bar with multi-photo upload strip, prompt textarea,
 * model/ratio dropdowns, and Generate / Cancel button.
 */
export function ImageTemplateComposer({
  reEditTarget,
  setReEditTarget,
  fileInputRef,
  userPhotos,
  isPreparingPhotos,
  handleUploadUserPhotos,
  handleRemoveUserPhoto,
  chatInputRef,
  userPrompt,
  setUserPrompt,
  setOpenDropdown,
  openDropdown,
  composerToolbarRef,
  activeModelMeta,
  activeQualityMeta,
  activeCost,
  setSelectedModel,
  aspectRatio,
  setAspectRatio,
  quality,
  setQuality,
  outputFormat,
  setOutputFormat,
  background,
  setBackground,
  isGenerating,
  activeTurnId,
  elapsedSec,
  handleCancelTurn,
  handleGenerate,
  placeholder,
}) {
  const supportsAdvanced = Boolean(activeModelMeta?.supportsAdvanced);
  const resolvedCost = activeCost ?? activeModelMeta?.cost ?? 1;
  const isCustomAdvanced =
    supportsAdvanced && (outputFormat !== 'png' || background !== 'auto');
  return (
    <form
      onSubmit={handleGenerate}
      className="shrink-0 px-2.5 sm:px-4 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-[#07080B] via-[#07080B]/85 to-transparent space-y-2"
    >
      {/* Re-edit Banner */}
      {reEditTarget && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-2xl bg-cyan-500/10 border border-cyan-400/30">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={resolveUrl(reEditTarget.url)}
              alt="Re-edit target"
              className="w-7 h-7 rounded-lg object-cover border border-cyan-400/40 shrink-0"
            />
            <span className="text-[11px] font-bold text-cyan-200 truncate">
              Editing generated image — describe your change
            </span>
          </div>
          <button
            type="button"
            onClick={() => setReEditTarget(null)}
            className="text-cyan-200 hover:text-white p-1 cursor-pointer shrink-0 touch-manipulation"
            title="Cancel Re-edit"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Floating Modern Composer Card */}
      <div className="relative rounded-[22px] sm:rounded-3xl bg-[#11131B]/95 backdrop-blur-xl border border-white/[0.1] focus-within:border-[#D5FF40]/65 shadow-[0_-6px_32px_rgba(0,0,0,0.6)] p-2.5 sm:p-3 space-y-2 transition-colors">
        {/* User Reference Photos Strip (up to 9 images) */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={(e) => {
              if (e.target.files?.length) {
                handleUploadUserPhotos(e.target.files);
                e.target.value = '';
              }
            }}
            className="hidden"
          />

          {userPhotos.length < MAX_USER_REFERENCE_IMAGES && (
            <button
              type="button"
              disabled={isPreparingPhotos}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                'rounded-xl border border-dashed border-[#D5FF40]/45 hover:border-[#D5FF40] bg-[#D5FF40]/8 hover:bg-[#D5FF40]/14 text-[#D5FF40] flex items-center gap-1.5 shrink-0 transition-all cursor-pointer touch-manipulation active:scale-95 disabled:opacity-60',
                userPhotos.length === 0 ? 'h-9 px-3' : 'h-12 px-2.5'
              )}
            >
              {isPreparingPhotos ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Plus size={14} className="stroke-[2.75]" />
              )}
              <span className="text-[11px] font-black uppercase tracking-wide whitespace-nowrap">
                {isPreparingPhotos ? 'Loading...' : userPhotos.length === 0 ? 'Add Photo' : 'Add'}
              </span>
              <span className="text-[10px] font-mono text-[#C0C2B8]/80">
                {userPhotos.length}/{MAX_USER_REFERENCE_IMAGES}
              </span>
            </button>
          )}

          {userPhotos.map((photo, index) => (
            <div
              key={photo.id}
              className="relative w-12 h-12 rounded-xl overflow-hidden border border-[#2A2E3D] shrink-0 bg-black"
            >
              <img
                src={photo.dataUrl}
                alt={`Ref ${index + 1}`}
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-0.5 left-0.5 text-[8px] font-mono font-bold px-1 rounded bg-black/80 text-white">
                {index + 1}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveUserPhoto(photo.id)}
                className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/80 text-white flex items-center justify-center cursor-pointer hover:bg-red-500 touch-manipulation"
                title="Remove photo"
              >
                <X size={10} />
              </button>
            </div>
          ))}

          {userPhotos.length === MAX_USER_REFERENCE_IMAGES && (
            <span className="text-[10px] font-mono text-[#D5FF40] shrink-0 px-2">
              9/9 max
            </span>
          )}
        </div>

        {/* Spacious Tap-Anywhere Prompt Input (16px on mobile prevents iOS zoom/blur) */}
        <div
          onClick={() => chatInputRef.current?.focus()}
          className="w-full min-h-[48px] px-1.5 py-1 cursor-text"
        >
          <textarea
            ref={chatInputRef}
            rows={2}
            value={userPrompt}
            onChange={(e) => setUserPrompt(e.target.value)}
            onFocus={() => setOpenDropdown(null)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleGenerate();
              }
            }}
            placeholder={
              reEditTarget
                ? 'Describe your tweak (e.g. red jacket, warmer light)...'
                : placeholder || 'Add any changes or mood (optional)...'
            }
            className="w-full bg-transparent text-[16px] sm:text-sm text-white placeholder-[#C0C2B8]/50 focus:outline-none resize-none max-h-[120px] leading-snug select-text touch-manipulation"
          />
        </div>

        {/* Bottom Controls Row: Model + Ratio + Quality + Format/Background + Generate / Cancel CTA */}
        <div
          ref={composerToolbarRef}
          className="relative flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 sm:gap-2 pt-2 border-t border-white/[0.07]"
        >
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-1 sm:gap-1.5 min-w-0">
            {/* Model Dropdown */}
            <div className="sm:relative">
              <button
                type="button"
                onClick={() => setOpenDropdown((prev) => (prev === 'model' ? null : 'model'))}
                className={cn(
                  'h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl border text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-all cursor-pointer touch-manipulation active:scale-95',
                  openDropdown === 'model'
                    ? 'bg-[#D5FF40]/15 border-[#D5FF40] text-white'
                    : 'bg-black/55 border-[#2C3144] hover:border-[#D5FF40]/60 text-white'
                )}
              >
                <Sparkles size={12} className="text-[#D5FF40] shrink-0" />
                <span className="truncate max-w-[74px] sm:max-w-[125px]">
                  {activeModelMeta.shortLabel}
                </span>
                {activeModelMeta.badge === '2K' && (
                  <span className="text-[9px] font-mono font-black px-1 py-0.5 rounded bg-[#D5FF40]/20 text-[#D5FF40] shrink-0">
                    2K
                  </span>
                )}
                <ChevronDown
                  size={11}
                  className={cn(
                    'text-[#C0C2B8] shrink-0 transition-transform duration-150',
                    openDropdown === 'model' && 'rotate-180 text-[#D5FF40]'
                  )}
                />
              </button>

              {openDropdown === 'model' && (
                <div className="absolute bottom-full left-0 mb-2 w-64 sm:w-72 rounded-2xl bg-[#161926] border border-[#2E3448] shadow-[0_18px_45px_rgba(0,0,0,0.9)] p-1.5 z-40 space-y-1">
                  <div className="px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#C0C2B8]/70">
                    Model
                  </div>
                  {IMAGE_TEMPLATE_MODELS.map((m) => {
                    const active = activeModelMeta.id === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSelectedModel(m.id);
                          setOpenDropdown(null);
                        }}
                        className={cn(
                          'w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition-colors cursor-pointer touch-manipulation',
                          active
                            ? 'bg-[#D5FF40]/15 border border-[#D5FF40]/50 text-white'
                            : 'hover:bg-white/[0.06] text-[#C0C2B8] border border-transparent'
                        )}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-black text-white truncate">
                              {m.label}
                            </span>
                            {m.badge && (
                              <span
                                className={cn(
                                  'text-[9px] font-mono font-black uppercase px-1.5 py-0.5 rounded',
                                  m.badge === '2K'
                                    ? 'bg-[#D5FF40] text-[#0C0C0E]'
                                    : 'bg-white/10 text-[#D5FF40]'
                                )}
                              >
                                {m.badge}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[#C0C2B8]/75 truncate mt-0.5">
                            {m.desc}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] font-mono font-bold text-[#D5FF40]">
                            {m.cost}⚡
                          </span>
                          {active && <Check size={13} className="text-[#D5FF40]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Aspect Ratio Dropdown Pill */}
            <div className="sm:relative">
              <button
                type="button"
                onClick={() => setOpenDropdown((prev) => (prev === 'ratio' ? null : 'ratio'))}
                aria-label="Aspect Ratio"
                className={cn(
                  'h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl border text-[11px] sm:text-xs font-mono font-bold flex items-center gap-1 sm:gap-1.5 transition-all cursor-pointer touch-manipulation active:scale-95',
                  openDropdown === 'ratio'
                    ? 'bg-[#D5FF40]/15 border-[#D5FF40] text-white'
                    : 'bg-black/55 border-[#2C3144] hover:border-[#D5FF40]/60 text-white'
                )}
              >
                <span
                  className={cn(
                    'inline-block rounded-[2px] border-[1.5px] border-[#D5FF40] shrink-0',
                    RATIO_BOX_CLASSES[aspectRatio] || 'w-3 h-4'
                  )}
                />
                <span>{aspectRatio}</span>
                <ChevronDown
                  size={11}
                  className={cn(
                    'text-[#C0C2B8] shrink-0 transition-transform duration-150 hidden sm:block',
                    openDropdown === 'ratio' && 'rotate-180 text-[#D5FF40]'
                  )}
                />
              </button>

              {openDropdown === 'ratio' && (
                <div className="absolute bottom-full left-0 mb-2 w-52 rounded-2xl bg-[#161926] border border-[#2E3448] shadow-[0_18px_45px_rgba(0,0,0,0.9)] p-1.5 z-40 space-y-1">
                  <div className="px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#C0C2B8]/70">
                    Aspect Ratio
                  </div>
                  {IMAGE_ASPECT_RATIOS.map((r) => {
                    const active = aspectRatio === r.value;
                    return (
                      <button
                        key={r.value}
                        type="button"
                        onClick={() => {
                          setAspectRatio(r.value);
                          setOpenDropdown(null);
                        }}
                        className={cn(
                          'w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition-colors cursor-pointer touch-manipulation',
                          active
                            ? 'bg-[#D5FF40]/15 border border-[#D5FF40]/50 text-white'
                            : 'hover:bg-white/[0.06] text-[#C0C2B8] border border-transparent'
                        )}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-5 flex items-center justify-center">
                            <span
                              className={cn(
                                'inline-block rounded-[2px] border-[1.5px]',
                                active ? 'border-[#D5FF40]' : 'border-[#C0C2B8]/80',
                                RATIO_BOX_CLASSES[r.value] || 'w-3 h-3'
                              )}
                            />
                          </span>
                          <div>
                            <div className="text-xs font-mono font-bold text-white leading-tight">
                              {r.label}
                            </div>
                            {r.hint && (
                              <div className="text-[10px] text-[#C0C2B8]/70">
                                {r.hint}
                              </div>
                            )}
                          </div>
                        </div>
                        {active && <Check size={13} className="text-[#D5FF40] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quality Pill (Auto, Low, Medium, High, Extra — GPT Image 2.6) */}
            {supportsAdvanced && (
              <div className="sm:relative">
                <button
                  type="button"
                  onClick={() => setOpenDropdown((prev) => (prev === 'quality' ? null : 'quality'))}
                  aria-label="Image Quality"
                  className={cn(
                    'h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl border text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-all cursor-pointer touch-manipulation active:scale-95',
                    openDropdown === 'quality'
                      ? 'bg-[#D5FF40]/15 border-[#D5FF40] text-white'
                      : 'bg-black/55 border-[#2C3144] hover:border-[#D5FF40]/60 text-white'
                  )}
                >
                  <Gauge size={12} className="text-[#D5FF40] shrink-0" />
                  <span className="whitespace-nowrap">
                    {activeQualityMeta?.shortLabel || 'Auto'}
                  </span>
                  <ChevronDown
                    size={11}
                    className={cn(
                      'text-[#C0C2B8] shrink-0 transition-transform duration-150 hidden sm:block',
                      openDropdown === 'quality' && 'rotate-180 text-[#D5FF40]'
                    )}
                  />
                </button>

                {openDropdown === 'quality' && (
                  <div className="absolute bottom-full right-0 sm:left-0 sm:right-auto mb-2 w-60 max-w-[calc(100vw-2rem)] rounded-2xl bg-[#161926] border border-[#2E3448] shadow-[0_18px_45px_rgba(0,0,0,0.9)] p-1.5 z-40 space-y-1">
                    <div className="px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#C0C2B8]/70">
                      Quality · {activeModelMeta.shortLabel}
                    </div>
                    {IMAGE_QUALITIES.map((q) => {
                      const active = (quality || 'auto') === q.value;
                      const tierCost = getImageGenerationCost(activeModelMeta.id, q.value);
                      return (
                        <button
                          key={q.value}
                          type="button"
                          onClick={() => {
                            setQuality?.(q.value);
                            setOpenDropdown(null);
                          }}
                          className={cn(
                            'w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition-colors cursor-pointer touch-manipulation',
                            active
                              ? 'bg-[#D5FF40]/15 border border-[#D5FF40]/50 text-white'
                              : 'hover:bg-white/[0.06] text-[#C0C2B8] border border-transparent'
                          )}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-black text-white leading-tight">
                              {q.label}
                            </div>
                            <div className="text-[10px] text-[#C0C2B8]/75 truncate">
                              {q.hint}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] font-mono font-bold text-[#D5FF40]">
                              {tierCost}⚡
                            </span>
                            {active && <Check size={13} className="text-[#D5FF40]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Advanced Format (PNG/GIF/WebP/JPEG) & Background (Auto/Opaque/Transparent) Pill */}
            {supportsAdvanced && (
              <div className="sm:relative">
                <button
                  type="button"
                  onClick={() => setOpenDropdown((prev) => (prev === 'advanced' ? null : 'advanced'))}
                  aria-label="Output Format and Background"
                  className={cn(
                    'h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl border text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-all cursor-pointer touch-manipulation active:scale-95',
                    openDropdown === 'advanced' || isCustomAdvanced
                      ? 'bg-[#D5FF40]/15 border-[#D5FF40]/70 text-white'
                      : 'bg-black/55 border-[#2C3144] hover:border-[#D5FF40]/60 text-white'
                  )}
                >
                  <SlidersHorizontal size={12} className="text-[#D5FF40] shrink-0" />
                  <span className="uppercase font-mono text-[10px] sm:text-[11px] whitespace-nowrap">
                    {outputFormat || 'png'}
                    {background === 'transparent' ? '·α' : background === 'opaque' ? '·S' : ''}
                  </span>
                  <ChevronDown
                    size={11}
                    className={cn(
                      'text-[#C0C2B8] shrink-0 transition-transform duration-150 hidden sm:block',
                      openDropdown === 'advanced' && 'rotate-180 text-[#D5FF40]'
                    )}
                  />
                </button>

                {openDropdown === 'advanced' && (
                  <div className="absolute bottom-full right-0 sm:left-0 sm:right-auto mb-2 w-64 sm:w-72 max-w-[calc(100vw-2rem)] rounded-2xl bg-[#161926] border border-[#2E3448] shadow-[0_18px_45px_rgba(0,0,0,0.9)] p-2 z-40 space-y-2.5">
                    <div>
                      <div className="px-1.5 pb-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#C0C2B8]/70">
                        Format
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {IMAGE_OUTPUT_FORMATS.map((fmt) => {
                          const active = (outputFormat || 'png') === fmt.value;
                          return (
                            <button
                              key={fmt.value}
                              type="button"
                              onClick={() => setOutputFormat?.(fmt.value)}
                              className={cn(
                                'min-w-0 px-2.5 py-1.5 rounded-xl text-left border transition-colors cursor-pointer touch-manipulation overflow-hidden',
                                active
                                  ? 'bg-[#D5FF40]/15 border-[#D5FF40]/60 text-white'
                                  : 'bg-black/30 hover:bg-white/[0.06] border-white/10 text-[#C0C2B8]'
                              )}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-mono font-black text-white">
                                  {fmt.label}
                                </span>
                                {active && <Check size={12} className="text-[#D5FF40] shrink-0" />}
                              </div>
                              <div className="text-[10px] text-[#C0C2B8]/70 truncate">
                                {fmt.hint}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="border-t border-white/10 pt-2">
                      <div className="px-1.5 pb-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#C0C2B8]/70">
                        Background
                      </div>
                      <div className="space-y-1">
                        {IMAGE_BACKGROUNDS.map((bg) => {
                          const active = (background || 'auto') === bg.value;
                          return (
                            <button
                              key={bg.value}
                              type="button"
                              onClick={() => setBackground?.(bg.value)}
                              className={cn(
                                'w-full px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-2 transition-colors cursor-pointer touch-manipulation',
                                active
                                  ? 'bg-[#D5FF40]/15 border-[#D5FF40]/60 text-white'
                                  : 'bg-black/30 hover:bg-white/[0.06] border-white/10 text-[#C0C2B8]'
                              )}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xs font-bold text-white">
                                  {bg.label}
                                </span>
                                <span className="text-[10px] text-[#C0C2B8]/70 truncate">
                                  {bg.hint}
                                </span>
                              </div>
                              {active && <Check size={12} className="text-[#D5FF40] shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Generate or Cancel CTA */}
          {isGenerating ? (
            <button
              type="button"
              onClick={() => handleCancelTurn(activeTurnId)}
              className="h-8 sm:h-9 px-3 sm:px-4 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-200 hover:text-white border border-red-500/45 font-black text-[11px] sm:text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer touch-manipulation shrink-0 ml-auto"
            >
              <Square size={11} className="fill-current" />
              <span>Cancel</span>
              <span className="text-[10px] font-mono font-bold opacity-85">
                {formatElapsed(elapsedSec)}
              </span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={isPreparingPhotos}
              className="h-8 sm:h-9 px-3 sm:px-4 rounded-xl bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-black text-[11px] sm:text-xs uppercase tracking-wider flex items-center justify-center gap-1 sm:gap-1.5 shadow-[0_0_20px_rgba(213,255,64,0.3)] active:scale-95 transition-all cursor-pointer touch-manipulation disabled:opacity-50 shrink-0 ml-auto"
            >
              <Send size={12} className="stroke-[2.5] hidden min-[420px]:block" />
              <span>{reEditTarget ? 'Apply' : 'Generate'}</span>
              <span className="text-[10px] font-mono font-bold opacity-80">
                {resolvedCost}⚡
              </span>
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
