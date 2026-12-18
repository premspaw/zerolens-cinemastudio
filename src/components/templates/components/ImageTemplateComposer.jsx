import React, { useState } from 'react';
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
  Slash,
  RotateCcw,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';
import { useAppStore } from '../../../store';
import { isSignedInUser, redirectToAuthForGeneration } from '../../../utils/authRedirect';
import { isPaidPlanUser, isFreeImageModelAllowed, isGpt26ImageModel, hasFreeGpt26TrialAvailable } from '../../../utils/freeTierTracker';
import { getActiveSlashQuery } from '../../../constants/slashCommands';
import { SlashCommandMenu } from '../../common/SlashCommandMenu';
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
  '9:16': 'w-2.5 h-3.5',
  '3:4': 'w-2.5 h-3',
  '1:1': 'w-3 h-3',
  '16:9': 'w-3.5 h-2.5',
};

/**
 * Sticky chat composer bar matching AI Studio / ZeroEdits dock layout:
 * compact setting pills row above (Model, Ratio, Quality, Format/Bg),
 * and a single-line fixed chat dock below (+ Image, prompt input, Generate CTA).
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
  slashScope = null,
  shorts = null,
  onTopUpShorts = null,
  onClearChat = null,
}) {
  const supportsAdvanced = Boolean(activeModelMeta?.supportsAdvanced);
  const supportsNano3Options = Boolean(activeModelMeta?.supportsNano3Options);
  const resolvedCost = activeCost ?? activeModelMeta?.cost ?? 1;
  const isCustomAdvanced =
    supportsAdvanced && (outputFormat !== 'png' || background !== 'auto');
  const nb3QualityOptions = [
    { value: 'low', label: '1K', shortLabel: '1K', hint: 'Fast 1K output' },
    { value: 'medium', label: '2K', shortLabel: '2K', hint: 'Balanced 2K HD detail' },
    { value: '3k', label: '3K Export', shortLabel: '3K', hint: '3072px long-edge export' },
    { value: 'high', label: '4K', shortLabel: '4K', hint: 'Ultra-sharp 4K quality' },
  ];
  const activeNb3Quality =
    nb3QualityOptions.find((q) => q.value === String(quality || '').toLowerCase()) ||
    nb3QualityOptions[0];

  const [slashManualOpen, setSlashManualOpen] = useState(false);
  const [slashDismissedValue, setSlashDismissedValue] = useState(null);
  const userProfile = useAppStore((s) => s.userProfile);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const activeTab = useAppStore((s) => s.activeTab);
  const isSignedIn = isSignedInUser(userProfile, isAdmin);
  const isPaidPlan = isPaidPlanUser(userProfile, isAdmin);
  const hasFreeGpt26Trial = hasFreeGpt26TrialAvailable(userProfile, isAdmin);
  const slashQuery = slashScope ? getActiveSlashQuery(userPrompt) : null;
  const isSlashMenuOpen =
    Boolean(slashScope) &&
    (slashManualOpen || (slashQuery !== null && slashDismissedValue !== userPrompt));

  const handleSelectSlashCommand = (cmd) => {
    setUserPrompt(`${cmd.command} `);
    if (cmd.recommendedAspectRatio && typeof setAspectRatio === 'function') {
      setAspectRatio(cmd.recommendedAspectRatio);
    }
    setSlashManualOpen(false);
    setSlashDismissedValue(null);
    requestAnimationFrame(() => chatInputRef.current?.focus());
  };

  return (
    <form
      onSubmit={handleGenerate}
      className="shrink-0 border-t border-white/[0.08] bg-[#0B0C0E]/95 backdrop-blur-xl px-2 sm:px-4 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] space-y-1.5"
    >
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

      {/* Re-edit Banner */}
      {reEditTarget && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl bg-cyan-500/10 border border-cyan-400/30">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={resolveUrl(reEditTarget.url)}
              alt="Re-edit target"
              className="w-6 h-6 rounded-md object-cover border border-cyan-400/40 shrink-0"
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
            <X size={12} />
          </button>
        </div>
      )}

      {/* Attached Reference Photos Strip (rendered only when photos are attached) */}
      {userPhotos.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-0.5">
          {userPhotos.map((photo, index) => (
            <div
              key={photo.id}
              className="relative w-9 h-9 rounded-lg overflow-hidden border border-[#2A2E3D] shrink-0 bg-black"
            >
              <img
                src={photo.dataUrl}
                alt={`Ref ${index + 1}`}
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-0.5 left-0.5 text-[7px] font-mono font-bold px-1 rounded bg-black/80 text-white">
                {index + 1}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveUserPhoto(photo.id)}
                className="absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-black/85 text-white flex items-center justify-center cursor-pointer hover:bg-red-500 touch-manipulation"
                title="Remove photo"
              >
                <X size={8} />
              </button>
            </div>
          ))}
          <span className="text-[10px] font-mono text-[#D5FF40] shrink-0 px-1">
            {userPhotos.length}/{MAX_USER_REFERENCE_IMAGES}
          </span>
        </div>
      )}

      {/* Top Row: Compact Setting Pills + Chat Actions (New Chat, Shorts, Slash Prompts) above the Chat Bar */}
      <div
        ref={composerToolbarRef}
        className="relative flex flex-wrap items-center gap-1.5 px-0.5"
      >
        {/* Model Dropdown Pill */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenDropdown((prev) => (prev === 'model' ? null : 'model'))}
            className={cn(
              'h-7 px-2 rounded-lg border text-[10.5px] sm:text-xs font-bold flex items-center gap-1 transition-all cursor-pointer touch-manipulation active:scale-95',
              openDropdown === 'model'
                ? 'bg-[#D5FF40]/15 border-[#D5FF40] text-white'
                : 'bg-[#14161D] border-white/[0.1] hover:border-[#D5FF40]/60 text-white'
            )}
          >
            <Sparkles size={11} className="text-[#D5FF40] shrink-0" />
            <span className="truncate max-w-[84px] sm:max-w-[125px]">
              {activeModelMeta.shortLabel}
            </span>
            {activeModelMeta.badge === '2K' && (
              <span className="hidden sm:inline-block text-[9px] font-mono font-black px-1 py-0.5 rounded bg-[#D5FF40]/20 text-[#D5FF40] shrink-0">
                2K
              </span>
            )}
            <ChevronDown
              size={10}
              className={cn(
                'text-[#C0C2B8] shrink-0 transition-transform duration-150',
                openDropdown === 'model' && 'rotate-180 text-[#D5FF40]'
              )}
            />
          </button>

          {openDropdown === 'model' && (
            <div className="absolute bottom-full left-0 mb-2 w-64 sm:w-72 rounded-2xl bg-[#161926] border border-[#2E3448] shadow-[0_18px_45px_rgba(0,0,0,0.9)] p-1.5 z-50 space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#C0C2B8]/70">
                Model
              </div>
              {IMAGE_TEMPLATE_MODELS.map((m) => {
                const active = activeModelMeta.id === m.id;
                const isGpt26FreeTrial = !isPaidPlan && isGpt26ImageModel(m.id) && hasFreeGpt26Trial;
                const lockedForFree = !isPaidPlan && !isFreeImageModelAllowed(m.id) && !isGpt26FreeTrial;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      if (lockedForFree) {
                        useAppStore.getState().showToast?.(
                          isGpt26ImageModel(m.id)
                            ? 'You have used your 1 free GPT Image 2.6 trial. Switch to Nano Banana 3 or upgrade to any paid plan.'
                            : `${m.label} requires a paid plan. On Free plan, please use Nano Banana 3.`,
                          'info'
                        );
                        setOpenDropdown(null);
                        useAppStore.getState().setActiveTab?.('pricing');
                        return;
                      }
                      setSelectedModel(m.id);
                      setOpenDropdown(null);
                    }}
                    className={cn(
                      'w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition-colors cursor-pointer touch-manipulation',
                      active
                        ? 'bg-[#D5FF40]/15 border border-[#D5FF40]/50 text-white'
                        : lockedForFree
                          ? 'hover:bg-amber-500/10 text-[#C0C2B8]/70 border border-transparent'
                          : 'hover:bg-white/[0.06] text-[#C0C2B8] border border-transparent'
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-white truncate">
                          {m.label}
                        </span>
                        {lockedForFree ? (
                          <span className="text-[9px] font-mono font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/35">
                            PRO
                          </span>
                        ) : isGpt26FreeTrial ? (
                          <span className="text-[9px] font-mono font-black uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/35">
                            1 FREE
                          </span>
                        ) : m.badge && (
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
                        {lockedForFree
                          ? 'Upgrade to any paid plan to unlock'
                          : isGpt26FreeTrial
                            ? '1 free GPT 2.6 trial · Upgrade for unlimited'
                            : m.desc}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-mono font-bold text-[#D5FF40]">
                        {lockedForFree ? '🔒' : `${m.cost}⚡`}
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
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenDropdown((prev) => (prev === 'ratio' ? null : 'ratio'))}
            aria-label="Aspect Ratio"
            className={cn(
              'h-7 px-2 rounded-lg border text-[10.5px] sm:text-xs font-mono font-bold flex items-center gap-1 transition-all cursor-pointer touch-manipulation active:scale-95',
              openDropdown === 'ratio'
                ? 'bg-[#D5FF40]/15 border-[#D5FF40] text-white'
                : 'bg-[#14161D] border-white/[0.1] hover:border-[#D5FF40]/60 text-white'
            )}
          >
            <span
              className={cn(
                'inline-block rounded-[2px] border-[1.5px] border-[#D5FF40] shrink-0',
                RATIO_BOX_CLASSES[aspectRatio] || 'w-2.5 h-3.5'
              )}
            />
            <span>{aspectRatio}</span>
            <ChevronDown
              size={10}
              className={cn(
                'text-[#C0C2B8] shrink-0 transition-transform duration-150',
                openDropdown === 'ratio' && 'rotate-180 text-[#D5FF40]'
              )}
            />
          </button>

          {openDropdown === 'ratio' && (
            <div className="absolute bottom-full left-0 mb-2 w-52 rounded-2xl bg-[#161926] border border-[#2E3448] shadow-[0_18px_45px_rgba(0,0,0,0.9)] p-1.5 z-50 space-y-1">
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

        {/* Quality / Resolution Pill (GPT Image 2.6 or Nano Banana 3) */}
        {(supportsAdvanced || supportsNano3Options) && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenDropdown((prev) => (prev === 'quality' ? null : 'quality'))}
              aria-label="Image Quality"
              className={cn(
                'h-7 px-2 rounded-lg border text-[10.5px] sm:text-xs font-bold flex items-center gap-1 transition-all cursor-pointer touch-manipulation active:scale-95',
                openDropdown === 'quality'
                  ? 'bg-[#D5FF40]/15 border-[#D5FF40] text-white'
                  : 'bg-[#14161D] border-white/[0.1] hover:border-[#D5FF40]/60 text-white'
              )}
            >
              <Gauge size={11} className="text-[#D5FF40] shrink-0" />
              <span className="whitespace-nowrap">
                {supportsNano3Options ? activeNb3Quality.shortLabel : (activeQualityMeta?.shortLabel || 'Auto')}
              </span>
              <ChevronDown
                size={10}
                className={cn(
                  'text-[#C0C2B8] shrink-0 transition-transform duration-150',
                  openDropdown === 'quality' && 'rotate-180 text-[#D5FF40]'
                )}
              />
            </button>

            {openDropdown === 'quality' && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 sm:left-0 sm:translate-x-0 mb-2 w-52 sm:w-60 rounded-2xl bg-[#161926] border border-[#2E3448] shadow-[0_18px_45px_rgba(0,0,0,0.9)] p-1.5 z-50 space-y-1">
                <div className="px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#C0C2B8]/70">
                  {supportsNano3Options ? 'Resolution' : 'Quality'} · {activeModelMeta.shortLabel}
                </div>
                {(supportsNano3Options ? nb3QualityOptions : IMAGE_QUALITIES).map((q) => {
                  const active = supportsNano3Options
                    ? activeNb3Quality.value === q.value
                    : (quality || 'auto') === q.value;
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
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenDropdown((prev) => (prev === 'advanced' ? null : 'advanced'))}
              aria-label="Output Format and Background"
              className={cn(
                'h-7 px-2 rounded-lg border text-[10.5px] sm:text-xs font-mono font-bold flex items-center gap-1 transition-all cursor-pointer touch-manipulation active:scale-95',
                openDropdown === 'advanced' || isCustomAdvanced
                  ? 'bg-[#D5FF40]/15 border-[#D5FF40]/70 text-white'
                  : 'bg-[#14161D] border-white/[0.1] hover:border-[#D5FF40]/60 text-white'
              )}
            >
              <SlidersHorizontal size={11} className="text-[#D5FF40] shrink-0" />
              <span className="uppercase whitespace-nowrap">
                {outputFormat || 'png'}
                {background === 'transparent' ? '·α' : background === 'opaque' ? '·S' : ''}
              </span>
              <ChevronDown
                size={10}
                className={cn(
                  'text-[#C0C2B8] shrink-0 transition-transform duration-150',
                  openDropdown === 'advanced' && 'rotate-180 text-[#D5FF40]'
                )}
              />
            </button>

            {openDropdown === 'advanced' && (
              <div className="absolute bottom-full right-0 sm:left-0 sm:right-auto mb-2 w-56 sm:w-72 rounded-2xl bg-[#161926] border border-[#2E3448] shadow-[0_18px_45px_rgba(0,0,0,0.9)] p-2 z-50 space-y-2.5">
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

        {/* Right-aligned Utility Actions above the Chat Bar (New Chat, Coins balance, / Prompts) */}
        {(onClearChat || (typeof shorts === 'number' && onTopUpShorts) || slashScope) && (
          <div className="ml-auto flex items-center gap-1.5 shrink-0">
            {onClearChat && (
              <button
                type="button"
                onClick={onClearChat}
                className="h-7 px-2 sm:px-2.5 rounded-lg bg-[#14161D] hover:bg-white/[0.08] border border-white/[0.1] hover:border-white/[0.22] text-[11px] sm:text-xs font-semibold text-neutral-200 hover:text-white flex items-center gap-1 transition-all cursor-pointer touch-manipulation active:scale-95 shrink-0"
                title="Start a new image chat"
              >
                <RotateCcw size={11} className="shrink-0" />
                <span>New Chat</span>
              </button>
            )}

            {!isSignedIn ? (
              <button
                type="button"
                onClick={() => redirectToAuthForGeneration({ returnTab: activeTab || 'image', silentToast: true })}
                className="h-7 px-2.5 rounded-lg bg-[#D5FF40] hover:bg-[#e2ff66] text-black text-[11px] sm:text-xs font-extrabold flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                title="Sign in for 30 Free Coins (3+ free NB2 2.1 images)"
              >
                <span>Sign In · 30 Coins Free</span>
              </button>
            ) : typeof shorts === 'number' && onTopUpShorts ? (
              <button
                type="button"
                onClick={onTopUpShorts}
                className="h-7 px-2 sm:px-2.5 rounded-lg bg-[#14161D] hover:border-[#D5FF40]/60 border border-white/[0.1] text-[11px] sm:text-xs font-mono font-bold text-[#D5FF40] flex items-center gap-0.5 transition-all cursor-pointer touch-manipulation active:scale-95 shrink-0"
                title="Coins balance"
              >
                <span>{shorts}⚡</span>
              </button>
            ) : null}

            {slashScope && (
              <button
                type="button"
                onClick={() => {
                  setOpenDropdown(null);
                  setSlashDismissedValue(null);
                  setSlashManualOpen((prev) => !prev);
                }}
                aria-label="Open prompt shortcuts"
                title="Browse / prompt shortcuts"
                className={cn(
                  'h-7 px-2.5 rounded-lg border text-[11px] sm:text-xs font-bold tracking-tight flex items-center gap-1 transition-all cursor-pointer touch-manipulation active:scale-95 shrink-0',
                  isSlashMenuOpen
                    ? 'bg-[#D5FF40] border-[#D5FF40] text-[#0A0B0E]'
                    : 'bg-[#14161D] border-[#D5FF40]/30 hover:border-[#D5FF40]/70 text-[#D5FF40]'
                )}
              >
                <Slash size={11} className="stroke-[2.5] shrink-0" />
                <span>Prompts</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom Row (stuck above navbar): Single-line Chat Dock (+ Image | Input | Generate CTA) */}
      <div className="relative">
        {slashScope && (
          <SlashCommandMenu
            open={isSlashMenuOpen}
            scope={slashScope}
            query={slashQuery || ''}
            preferredCategory="featured"
            placement="up"
            accent="lime"
            onSelect={handleSelectSlashCommand}
            onClose={() => {
              setSlashManualOpen(false);
              setSlashDismissedValue(userPrompt);
            }}
          />
        )}
      <div className="rounded-2xl border-[1.5px] border-[#D5FF40]/70 bg-gradient-to-b from-[#1E2436] via-[#131726] to-[#0D101B] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_0_24px_rgba(213,255,64,0.14),0_16px_40px_rgba(0,0,0,0.85)] px-2.5 sm:px-3.5 py-2 sm:py-2.5 flex items-center gap-2 sm:gap-2.5">
        <button
          type="button"
          disabled={isPreparingPhotos || userPhotos.length >= MAX_USER_REFERENCE_IMAGES}
          onClick={() => fileInputRef.current?.click()}
          title="Add reference photo"
          className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl border border-dashed border-emerald-400/50 bg-emerald-500/12 hover:border-[#D5FF40]/75 hover:bg-emerald-500/20 text-emerald-200 text-[11px] sm:text-xs font-bold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer touch-manipulation active:scale-95 disabled:opacity-50"
        >
          {isPreparingPhotos ? (
            <Loader2 size={13} className="animate-spin text-[#D5FF40]" />
          ) : (
            <Plus size={13} className="stroke-[2.5] text-[#D5FF40]" />
          )}
          <span>Image</span>
        </button>

        <textarea
          ref={chatInputRef}
          rows={2}
          value={userPrompt}
          onChange={(e) => {
            setUserPrompt(e.target.value);
            setSlashDismissedValue(null);
            if (!e.target.value.startsWith('/')) setSlashManualOpen(false);
          }}
          onInput={(e) => {
            const el = e.currentTarget;
            el.style.height = 'auto';
            el.style.height = `${Math.min(Math.max(el.scrollHeight, 42), 116)}px`;
          }}
          onFocus={() => setOpenDropdown(null)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              if (isSlashMenuOpen && slashQuery) {
                return;
              }
              e.preventDefault();
              handleGenerate();
            }
          }}
          placeholder={
            reEditTarget
              ? 'Describe the tweak you want on this image...'
              : placeholder || 'Type / for prompts, or describe your image in detail...'
          }
          className="flex-1 min-w-0 min-h-[42px] sm:min-h-[46px] max-h-[116px] bg-transparent text-[16px] sm:text-[14px] text-white placeholder-[#C0C2B8]/60 focus:outline-none resize-none leading-[1.42] py-1 overflow-y-auto no-scrollbar select-text touch-manipulation"
        />

        {isGenerating ? (
          <button
            type="button"
            onClick={() => handleCancelTurn(activeTurnId)}
            className="h-10 sm:h-11 px-3.5 sm:px-4.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-200 hover:text-white border border-red-500/45 font-black text-[11.5px] sm:text-xs uppercase tracking-wide flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer touch-manipulation shrink-0"
          >
            <Square size={10} className="fill-current" />
            <span>Cancel</span>
            <span className="text-[10px] font-mono font-bold opacity-85">
              {formatElapsed(elapsedSec)}
            </span>
          </button>
        ) : (
          <button data-zl-action="generate"
            type="submit"
            disabled={isPreparingPhotos}
            className="h-10 sm:h-11 px-4 sm:px-5 rounded-xl border border-[#F0FF9E]/75 bg-gradient-to-b from-[#EBFF80] via-[#D5FF40] to-[#98C90E] text-[#08090C] font-black text-[12px] sm:text-[13px] tracking-tight flex items-center justify-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_3px_0_#5D7D05,0_10px_24px_rgba(213,255,64,0.34)] hover:brightness-105 active:translate-y-[2px] active:shadow-[0_1px_0_#5D7D05] transition-all cursor-pointer touch-manipulation disabled:opacity-50 shrink-0"
          >
            <Send size={12} className="stroke-[2.5] hidden min-[420px]:block" />
            <span>{reEditTarget ? 'Apply' : 'Generate'}</span>
            <span className="text-[10px] font-mono font-extrabold bg-black/15 px-1.5 py-0.5 rounded-md">
              {resolvedCost}⚡
            </span>
          </button>
        )}
      </div>
      </div>
    </form>
  );
}
