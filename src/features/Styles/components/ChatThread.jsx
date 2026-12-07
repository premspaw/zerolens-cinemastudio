import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Edit3,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Mic,
  Package,
  Play,
  RotateCcw,
  Settings2,
  Sparkles,
  Square,
  Upload,
  Wand2,
} from 'lucide-react';

const VIDEO_HERO_PHRASES = [
  'cinematic AI videos.',
  'product commercials.',
  '3D explainer reels.',
  'voiceover story films.',
  'keyframe-locked shorts.',
];

const VIDEO_QUICK_STARTERS = [
  {
    label: 'Product Ad',
    icon: Camera,
    prompt:
      'Sleek matte-black cold brew bottle on volcanic stone with ice condensation droplets, crisp macro push-in, golden rim light, 15s commercial ad',
  },
  {
    label: '3D Explainer',
    icon: Layers,
    prompt:
      'Curiosity-driven 3D cutaway explainer showing how noise-cancelling headphones erase sound waves in mid-air, dramatic studio rim lighting',
  },
  {
    label: 'Micro Drama',
    icon: Film,
    prompt:
      'Rainy neon night outside a Tokyo cafe: Maya spots an old brass key on the counter, tense close-up reaction, grounded 35mm cinema look',
  },
  {
    label: 'Collage B-Roll',
    icon: Wand2,
    prompt:
      'Editorial halftone paper-collage stop-motion: a vintage stopwatch snapping together over gears on a burnt-orange cardstock backdrop',
  },
];

function AttachmentBadge({ att }) {
  const Icon =
    att.kind === 'audio'
      ? Mic
      : att.kind === 'product'
        ? Package
        : att.kind === 'storyboard' || att.kind === 'script'
          ? FileText
          : ImageIcon;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-1 text-[12px] font-medium text-white/85">
      <Icon size={12} className="shrink-0 text-white/60" />
      <span className="max-w-[160px] truncate">{att.name || att.kind}</span>
      {att.durationSec ? <span className="text-white/45">· {Math.round(att.durationSec)}s</span> : null}
    </span>
  );
}

function UnderstoodCard({
  card,
  shortsBalance = 0,
  busy = false,
  onFixChip,
  onOpenSettings,
  onConfirmGo,
  onCancelCard,
}) {
  const summary = card.summary || {};
  const isAuto = summary.studioMode === 'auto';
  const canAutoStart = isAuto && !card.launched && !card.paused && summary.confidence !== 'low' && !busy;
  const [countdownMs, setCountdownMs] = useState(canAutoStart ? 3000 : 0);
  const launchedRef = useRef(Boolean(card.launched));

  useEffect(() => {
    launchedRef.current = Boolean(card.launched);
  }, [card.launched]);

  useEffect(() => {
    if (!canAutoStart || launchedRef.current) {
      setCountdownMs(0);
      return undefined;
    }
    setCountdownMs(3000);
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const left = Math.max(0, 3000 - elapsed);
      setCountdownMs(left);
      if (left <= 0) {
        window.clearInterval(timer);
        if (!launchedRef.current) {
          launchedRef.current = true;
          onConfirmGo?.(card);
        }
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [canAutoStart, card, onConfirmGo]);

  if (summary.confidence === 'low') {
    return (
      <div className="rounded-2xl border border-amber-400/30 bg-[#111318] p-3.5 text-[13px] text-white">
        <div className="flex items-center gap-2 font-semibold text-amber-200">
          <AlertCircle size={15} />
          <span>What should this video be about?</span>
        </div>
        <p className="mt-1 text-[12px] text-white/65">
          Drop a topic, script, voiceover audio, storyboard, or product image into the chat bar below so I know what to build.
        </p>
      </div>
    );
  }

  const modeTitle =
    summary.studioMode === 'agent'
      ? 'Agent'
      : summary.studioMode === 'manual'
        ? 'Manual'
        : 'Auto';

  const hasAudio = (summary.detectedItems || []).some((d) => d.icon === 'audio');
  const hasText = (summary.detectedItems || []).some((d) => d.icon === 'script' || d.icon === 'topic' || d.icon === 'board');
  const hasImage = (summary.detectedItems || []).some((d) => d.icon === 'image' || d.icon === 'product');

  return (
    <div className="w-full max-w-[520px] rounded-2xl border border-white/[0.1] bg-[#111318] p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.35)]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold uppercase tracking-wider text-white/50">
          Understood as
        </span>
        {card.launched ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[12px] font-medium text-white/65">
            <Check size={12} className="text-[#D5FF40]" />
            Started
          </span>
        ) : countdownMs > 0 ? (
          <button
            type="button"
            onClick={() => onFixChip?.(card, { pauseOnly: true })}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.04] px-2.5 py-0.5 text-[12px] font-medium text-white/75 hover:text-white cursor-pointer"
          >
            <Clock size={12} className="text-[#D5FF40]" />
            <span>Auto-start in {Math.ceil(countdownMs / 1000)}s · Pause</span>
          </button>
        ) : null}
      </div>

      {/* Detected items pills */}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {(summary.detectedItems || []).map((item, idx) => (
          <span
            key={`${item.label}-${idx}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[12px] font-medium text-white"
          >
            <span>
              {item.icon === 'audio'
                ? '🎙'
                : item.icon === 'product'
                  ? '📦'
                  : item.icon === 'image'
                    ? '🖼'
                    : item.icon === 'board'
                      ? '🗂'
                      : '📝'}
            </span>
            <span>{item.label}</span>
          </span>
        ))}
      </div>

      {/* Summary line + Cost */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-white/65">
        <span>
          → {summary.resolvedDurationSec}s · {summary.aspectRatio} · {summary.templateName} · {modeTitle} · {summary.engineLabel}
        </span>
        <span className="font-mono font-semibold tabular-nums text-white/90">
          Est. {summary.estimatedShorts}⚡{' '}
          <span className="font-normal text-white/45">(bal {shortsBalance}⚡)</span>
        </span>
      </div>

      {/* Auto-start progress bar */}
      {!card.launched && countdownMs > 0 && (
        <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className="h-full bg-[#D5FF40] transition-all duration-100"
            style={{ width: `${Math.max(0, Math.min(100, ((3000 - countdownMs) / 3000) * 100))}%` }}
          />
        </div>
      )}

      {/* One-tap "Wrong?" fix chips + actions */}
      {!card.launched && (
        <div className="mt-3 space-y-2.5 border-t border-white/[0.08] pt-2.5">
          {(hasAudio || hasText || hasImage) && (
            <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
              <span className="mr-0.5 text-white/45">Wrong?</span>
              {hasAudio && summary.audioRole !== 'music' && (
                <button
                  type="button"
                  onClick={() => onFixChip?.(card, { audioRole: 'music' })}
                  className="min-h-[32px] rounded-full border border-white/[0.1] bg-white/[0.03] px-2.5 py-1 text-[12px] text-white/75 hover:border-white/25 hover:text-white cursor-pointer"
                >
                  🎙 is music
                </button>
              )}
              {hasAudio && summary.audioRole !== 'sfx' && (
                <button
                  type="button"
                  onClick={() => onFixChip?.(card, { audioRole: 'sfx' })}
                  className="min-h-[32px] rounded-full border border-white/[0.1] bg-white/[0.03] px-2.5 py-1 text-[12px] text-white/75 hover:border-white/25 hover:text-white cursor-pointer"
                >
                  🎙 is SFX
                </button>
              )}
              {hasAudio && summary.audioRole !== 'voice' && (
                <button
                  type="button"
                  onClick={() => onFixChip?.(card, { audioRole: 'voice' })}
                  className="min-h-[32px] rounded-full border border-white/[0.1] bg-white/[0.03] px-2.5 py-1 text-[12px] text-white/75 hover:border-white/25 hover:text-white cursor-pointer"
                >
                  🎙 is voiceover
                </button>
              )}
              {hasText && summary.contentKind === 'script' && (
                <button
                  type="button"
                  onClick={() => onFixChip?.(card, { contentKind: 'topic' })}
                  className="min-h-[32px] rounded-full border border-white/[0.1] bg-white/[0.03] px-2.5 py-1 text-[12px] text-white/75 hover:border-white/25 hover:text-white cursor-pointer"
                >
                  📝 is a topic
                </button>
              )}
              {hasText && summary.contentKind === 'topic' && (
                <button
                  type="button"
                  onClick={() => onFixChip?.(card, { contentKind: 'script' })}
                  className="min-h-[32px] rounded-full border border-white/[0.1] bg-white/[0.03] px-2.5 py-1 text-[12px] text-white/75 hover:border-white/25 hover:text-white cursor-pointer"
                >
                  📝 is verbatim script
                </button>
              )}
              {hasImage && (
                <button
                  type="button"
                  onClick={() => onFixChip?.(card, { imageRole: 'style' })}
                  className="min-h-[32px] rounded-full border border-white/[0.1] bg-white/[0.03] px-2.5 py-1 text-[12px] text-white/75 hover:border-white/25 hover:text-white cursor-pointer"
                >
                  🖼 is style ref
                </button>
              )}
              {hasImage && (
                <button
                  type="button"
                  onClick={() => onFixChip?.(card, { imageRole: 'character' })}
                  className="min-h-[32px] rounded-full border border-white/[0.1] bg-white/[0.03] px-2.5 py-1 text-[12px] text-white/75 hover:border-white/25 hover:text-white cursor-pointer"
                >
                  🖼 is character
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            {onCancelCard && (
              <button
                type="button"
                onClick={() => onCancelCard(card)}
                className="min-h-[40px] lg:min-h-[34px] rounded-xl px-3 text-[12px] font-medium text-white/55 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onFixChip?.(card, { pauseOnly: true });
                onOpenSettings?.();
              }}
              className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-[12px] font-semibold text-white/80 hover:bg-white/[0.08] hover:text-white cursor-pointer"
            >
              <Settings2 size={13} />
              <span>Change</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!launchedRef.current) {
                  launchedRef.current = true;
                  onConfirmGo?.(card);
                }
              }}
              className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1.5 rounded-xl bg-[#D5FF40] px-4 text-[13px] font-bold text-[#0A0B0E] transition hover:brightness-105 active:scale-95 cursor-pointer disabled:opacity-45"
            >
              <span>Go</span>
              <Play size={13} fill="currentColor" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ProductAdConceptsCard({ card, busy, onSelectConcept, onCancelCard }) {
  const options = Array.isArray(card.options) ? card.options : [];
  const selectedId = card.selectedOptionId || null;

  if (card.loading) {
    return (
      <div className="w-full max-w-[540px] rounded-2xl border border-[#D5FF40]/25 bg-[#111318] p-4 shadow-[0_12px_32px_rgba(0,0,0,0.35)]">
        <div className="flex items-center gap-2.5 text-[13px] font-semibold text-white">
          <Loader2 size={16} className="shrink-0 animate-spin text-[#D5FF40]" />
          <span>Analyzing your product photo for {card.durationSec || 15}s Instagram Reel concepts</span>
        </div>
        <p className="mt-1.5 text-[12px] text-white/55">
          Checking silhouette, materials, lighting &amp; building 3 creative shoot options (Minimalist, Crazy Ad, Lifestyle).
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[560px] rounded-2xl border border-white/[0.1] bg-[#111318] p-4 shadow-[0_12px_32px_rgba(0,0,0,0.35)]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="shrink-0 text-[#D5FF40]" />
          <span className="text-[12px] font-semibold uppercase tracking-wider text-white/60">
            Choose your Reel Shoot
          </span>
        </div>
        <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#D5FF40]">
          {card.durationSec || 15}s · {card.aspectRatio || '9:16'}
        </span>
      </div>

      {card.productSummary && (
        <p className="mt-1.5 text-[12px] text-white/65">
          Detected: <span className="font-medium text-white/90">{card.productSummary}</span>
        </p>
      )}

      <div className="mt-3 space-y-2">
        {options.map((opt, idx) => {
          const isChosen = selectedId === opt.id;
          const disabled = busy || Boolean(card.launched);
          return (
            <button
              key={opt.id || idx}
              type="button"
              disabled={disabled}
              onClick={() => onSelectConcept?.(card, opt)}
              className={`group w-full rounded-xl border p-3 text-left transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:cursor-not-allowed ${
                isChosen
                  ? 'border-[#D5FF40] bg-[#D5FF40]/10'
                  : 'border-white/[0.09] bg-white/[0.025] hover:border-[#D5FF40]/55 hover:bg-white/[0.05]'
              } ${disabled && !isChosen ? 'opacity-50' : ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-full font-mono text-[11px] font-bold ${
                      isChosen
                        ? 'bg-[#D5FF40] text-[#0A0B0E]'
                        : 'bg-white/[0.08] text-white/80 group-hover:bg-[#D5FF40] group-hover:text-[#0A0B0E]'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="truncate text-[13px] font-bold text-white">
                    {opt.title}
                  </span>
                </div>
                <span className="shrink-0 rounded-full border border-white/[0.1] bg-white/[0.05] px-2 py-0.5 text-[10px] font-semibold text-white/70">
                  {opt.styleTag}
                </span>
              </div>
              {opt.hook && (
                <div className="mt-1.5 text-[11px] font-medium text-[#D5FF40]/90">
                  Hook: {opt.hook}
                </div>
              )}
              <p className="mt-1 text-[12px] leading-relaxed text-white/65">
                {opt.summary}
              </p>
              <div className="mt-2 flex items-center justify-end">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D5FF40]">
                  {isChosen && card.launched ? (
                    <>
                      <Check size={12} />
                      <span>Started this shoot</span>
                    </>
                  ) : (
                    <>
                      <Play size={11} fill="currentColor" />
                      <span>Create Product Shoot</span>
                    </>
                  )}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {!card.launched && (
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
          <span className="text-[11px] text-white/45">
            Tap 1, 2, or 3 to start, or type your own script below.
          </span>
          <button
            type="button"
            onClick={() => onCancelCard?.(card.id)}
            className="text-[11px] font-medium text-white/55 hover:text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}

function StageCard({
  card,
  busy,
  skipConfirmUnder30,
  onSetSkipConfirmUnder30,
  onOpenStage,
  onStop,
  onApproveLook,
  onGenerateFromPlan,
  onRetryBeat,
  onUndoBeat,
  onConfirmBeatEdit,
  onCancelBeatEdit,
  onCancelQueuedEdit,
  onExportVideo,
}) {
  const [copied, setCopied] = useState(false);

  switch (card.type) {
    case 'plan_ready':
      return (
        <div className="flex w-full max-w-[460px] items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#111318] px-3.5 py-3">
          <button
            type="button"
            onClick={() => onOpenStage?.('plan')}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-white/80">
              <FileText size={15} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold text-white">
                Plan ready · {card.beatCount || 0} beats
              </span>
              <span className="block text-[12px] text-white/45">
                {card.durationSec ? `${card.durationSec}s total` : 'Tap to inspect script & beats'}
              </span>
            </span>
          </button>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenStage?.('plan')}
              className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-[12px] font-semibold text-white/80 hover:bg-white/[0.08] hover:text-white cursor-pointer"
            >
              <span>Open</span>
              <ChevronRight size={13} />
            </button>
            {card.awaitingGenerate && onGenerateFromPlan && (
              <button
                type="button"
                disabled={busy}
                onClick={onGenerateFromPlan}
                className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1 rounded-xl bg-[#D5FF40] px-3.5 text-[12px] font-bold text-[#0A0B0E] hover:brightness-105 cursor-pointer disabled:opacity-45"
              >
                <span>Generate</span>
              </button>
            )}
          </div>
        </div>
      );

    case 'look_ready':
      return (
        <div className="flex w-full max-w-[460px] items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#111318] px-3.5 py-3">
          <button
            type="button"
            onClick={() => onOpenStage?.('look')}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-white/80">
              <ImageIcon size={15} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold text-white">
                Look ready · {card.imageCount || 0} images
              </span>
              <span className="block text-[12px] text-white/45">
                {card.awaitingApproval ? 'Paused for review in Manual mode' : 'Cast, location & keyframes'}
              </span>
            </span>
          </button>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenStage?.('look')}
              className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-[12px] font-semibold text-white/80 hover:bg-white/[0.08] hover:text-white cursor-pointer"
            >
              <span>Open</span>
              <ChevronRight size={13} />
            </button>
            {card.awaitingApproval && onApproveLook && (
              <button
                type="button"
                disabled={busy}
                onClick={onApproveLook}
                className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1 rounded-xl bg-[#D5FF40] px-3.5 text-[12px] font-bold text-[#0A0B0E] hover:brightness-105 cursor-pointer disabled:opacity-45"
              >
                <span>Approve</span>
                <Play size={12} fill="currentColor" />
              </button>
            )}
          </div>
        </div>
      );

    case 'making_shots': {
      const done = Number(card.completedCount) || 0;
      const total = Math.max(1, Number(card.totalCount) || 1);
      const pct = Math.min(100, Math.round((done / total) * 100));
      const isRunning = Boolean(card.active && busy);
      return (
        <div className="w-full max-w-[460px] rounded-2xl border border-white/[0.08] bg-[#111318] px-3.5 py-3">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onOpenStage?.('shots')}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-amber-300">
                {isRunning ? <Loader2 size={15} className="animate-spin" /> : <Layers size={15} className="text-white/70" />}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-semibold text-white">
                  {card.stopped
                    ? `Stopped at ${done}/${total} shots`
                    : done >= total && !isRunning
                      ? `Shots complete · ${total}/${total}`
                      : `Making shots ${done}/${total}`}
                </span>
                <span className="block text-[12px] text-white/45">
                  {isRunning ? `${pct}% complete` : 'View shot rows in panel'}
                </span>
              </span>
            </button>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenStage?.('shots')}
                className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-[12px] font-semibold text-white/80 hover:bg-white/[0.08] hover:text-white cursor-pointer"
              >
                <span>Open</span>
                <ChevronRight size={13} />
              </button>
              {isRunning && onStop && (
                <button
                  type="button"
                  onClick={onStop}
                  className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 text-[12px] font-semibold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                >
                  <Square size={11} fill="currentColor" />
                  <span>Stop</span>
                </button>
              )}
            </div>
          </div>
          {isRunning && (
            <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full bg-amber-400 transition-all duration-300"
                style={{ width: `${Math.max(8, pct)}%` }}
              />
            </div>
          )}
        </div>
      );
    }

    case 'beat_failed':
      return (
        <div className="flex w-full max-w-[460px] items-center justify-between gap-3 rounded-2xl border border-rose-500/35 bg-[#111318] px-3.5 py-3">
          <button
            type="button"
            onClick={() => onOpenStage?.('shots')}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-rose-500/15 text-rose-300">
              <AlertCircle size={15} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold text-rose-200">
                Beat {card.beatId} failed
              </span>
              <span className="block truncate text-[12px] text-white/55">
                {card.error || 'Credits refunded · Ready to retry'}
              </span>
            </span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onRetryBeat?.(card.beatId)}
            className="inline-flex min-h-[40px] lg:min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 text-[12px] font-semibold text-rose-100 hover:bg-rose-500/25 cursor-pointer disabled:opacity-45"
          >
            <RotateCcw size={13} />
            <span>Retry beat {card.beatId}</span>
          </button>
        </div>
      );

    case 'video_ready':
      return (
        <div className="flex w-full max-w-[460px] items-center justify-between gap-3 rounded-2xl border border-white/[0.1] bg-[#111318] px-3.5 py-3">
          <button
            type="button"
            onClick={() => onOpenStage?.('video')}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#D5FF40]/15 text-[#D5FF40]">
              <Film size={15} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold text-white">
                Video v{card.version || 1} · {Math.round(Number(card.durationSec) || 10)}s
              </span>
              <span className="block text-[12px] text-white/45">
                Ready in player
              </span>
            </span>
          </button>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenStage?.('video')}
              className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-[12px] font-semibold text-white/80 hover:bg-white/[0.08] hover:text-white cursor-pointer"
            >
              <span>Open</span>
              <ChevronRight size={13} />
            </button>
            <button
              type="button"
              onClick={() => onExportVideo?.(card)}
              className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1.5 rounded-xl bg-[#D5FF40] px-3.5 text-[12px] font-bold text-[#0A0B0E] hover:brightness-105 cursor-pointer"
            >
              <Download size={13} />
              <span>Export</span>
            </button>
          </div>
        </div>
      );

    case 'beat_updated':
      return (
        <div className="flex w-full max-w-[460px] items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#111318] px-3.5 py-3">
          <button
            type="button"
            onClick={() => onOpenStage?.('shots')}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Edit3 size={14} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold text-white">
                {card.undone
                  ? `Beat ${card.beatId} restored to v${card.restoredVersion || 1}`
                  : `Beat ${card.beatId} updated · v${card.version || 2}`}
              </span>
              <span className="block truncate text-[12px] text-white/45">
                {card.undone ? 'Reverted instantly · 0⚡' : card.instruction || 'Only this beat changed'}
              </span>
            </span>
          </button>
          <div className="flex shrink-0 items-center gap-1.5">
            {!card.undone && card.canUndo && (
              <button
                type="button"
                onClick={() => onUndoBeat?.(card.beatId, card.id)}
                className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-[12px] font-semibold text-white/85 hover:bg-white/[0.08] hover:text-white cursor-pointer"
              >
                <RotateCcw size={12} />
                <span>Undo</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenStage?.('shots')}
              className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-[12px] font-semibold text-white/75 hover:text-white cursor-pointer"
            >
              <span>Open</span>
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      );

    case 'confirm_edit':
      if (card.confirmed || card.cancelled) {
        return (
          <div className="w-full max-w-[460px] rounded-2xl border border-white/[0.08] bg-[#111318] px-3.5 py-2.5 text-[12px] text-white/55">
            {card.confirmed
              ? `Confirmed redo of Beat ${card.beatId} (${card.costShorts}⚡)`
              : `Cancelled edit on Beat ${card.beatId}`}
          </div>
        );
      }
      return (
        <div className="w-full max-w-[460px] rounded-2xl border border-white/[0.1] bg-[#111318] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-white">
              Redo beat {card.beatId} · <span className="font-mono text-[#D5FF40]">{card.costShorts}⚡</span>
            </span>
            <span className="text-[12px] text-white/45">Only beat {card.beatId} re-renders</span>
          </div>
          <p className="mt-1 truncate text-[12px] text-white/65">“{card.instruction}”</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-[12px] text-white/55 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(skipConfirmUnder30)}
                onChange={(e) => onSetSkipConfirmUnder30?.(e.target.checked)}
                className="rounded accent-[#D5FF40]"
              />
              <span>Don&apos;t ask under 30⚡</span>
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onCancelBeatEdit?.(card)}
                className="min-h-[40px] lg:min-h-[34px] rounded-xl px-3 text-[12px] font-medium text-white/55 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onConfirmBeatEdit?.(card)}
                className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1.5 rounded-xl bg-[#D5FF40] px-3.5 text-[12px] font-bold text-[#0A0B0E] hover:brightness-105 cursor-pointer"
              >
                <span>Confirm</span>
              </button>
            </div>
          </div>
        </div>
      );

    case 'queued_edit':
      return (
        <div className="flex w-full max-w-[460px] items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#111318] px-3.5 py-3">
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold text-white">
              {card.cancelled ? `Cancelled queued edit (Beat ${card.beatId})` : `Queued: Beat ${card.beatId} edit`}
            </div>
            <div className="truncate text-[12px] text-white/45">
              {card.cancelled ? 'Removed from queue' : 'Runs automatically after current render'}
            </div>
          </div>
          {!card.cancelled && (
            <button
              type="button"
              onClick={() => onCancelQueuedEdit?.(card.queueId, card.id)}
              className="min-h-[40px] lg:min-h-[34px] shrink-0 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-[12px] font-semibold text-white/75 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      );

    case 'exported':
      return (
        <div className="flex w-full max-w-[460px] items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#111318] px-3.5 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Download size={15} />
            </span>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold text-white">Exported MP4</div>
              <div className="truncate text-[12px] text-white/45">{card.filename || 'Video ready'}</div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {card.url && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(card.url).then(() => {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 2000);
                  }).catch(() => {});
                }}
                className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-[12px] font-semibold text-white/80 hover:text-white cursor-pointer"
              >
                {copied ? <Check size={12} className="text-[#D5FF40]" /> : <Copy size={12} />}
                <span>{copied ? 'Copied' : 'Copy link'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onExportVideo?.(card)}
              className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1 rounded-xl bg-[#D5FF40] px-3 text-[12px] font-bold text-[#0A0B0E] hover:brightness-105 cursor-pointer"
            >
              <Download size={12} />
              <span>Download</span>
            </button>
          </div>
        </div>
      );

    default:
      return null;
  }
}

export default function ChatThread({
  messages = [],
  busy = false,
  stageMessage = '',
  shortsBalance = 0,
  skipConfirmUnder30 = false,
  onSetSkipConfirmUnder30,
  onOpenStage,
  onOpenSettings,
  onFixUnderstoodChip,
  onConfirmUnderstoodGo,
  onCancelUnderstoodCard,
  onSelectProductAdConcept,
  onStop,
  onApproveLook,
  onGenerateFromPlan,
  onRetryBeat,
  onUndoBeat,
  onConfirmBeatEdit,
  onCancelBeatEdit,
  onCancelQueuedEdit,
  onExportVideo,
  onDropFiles,
  onApplyStarter,
}) {
  const scrollRef = useRef(null);
  const [draggingOver, setDraggingOver] = useState(false);
  const [heroPhraseIdx, setHeroPhraseIdx] = useState(0);

  useEffect(() => {
    if (messages.length > 0) return undefined;
    const timer = window.setInterval(() => {
      setHeroPhraseIdx((prev) => (prev + 1) % VIDEO_HERO_PHRASES.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [messages.length]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages.length, busy]);

  const handleDragOver = (e) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    setDraggingOver(true);
  };

  const handleDragLeave = (e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setDraggingOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDraggingOver(false);
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length && onDropFiles) onDropFiles(files);
  };

  return (
    <div
      ref={scrollRef}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="custom-scrollbar relative min-h-0 flex-1 overflow-y-auto px-3 sm:px-5 py-4"
    >
      {draggingOver && (
        <div className="pointer-events-none sticky inset-0 z-30 flex h-full min-h-[240px] items-center justify-center rounded-2xl border-2 border-dashed border-[#D5FF40]/60 bg-[#0A0B0E]/85 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2 text-center">
            <Upload size={24} className="text-[#D5FF40]" />
            <span className="text-[14px] font-semibold text-white">Drop audio, images, storyboard, or script</span>
            <span className="text-[12px] text-white/55">Each file attaches as a chip in your chat bar</span>
          </div>
        </div>
      )}

      <div className="mx-auto flex min-h-full w-full max-w-[740px] flex-col gap-3.5">
        {messages.length === 0 ? (
          <div className="relative flex flex-1 min-h-[290px] sm:min-h-[380px] flex-col items-center justify-center px-2 sm:px-6 py-8 sm:py-12 text-center">
            <div className="relative flex w-full max-w-2xl flex-col items-center">
              {/* Subtle 3D floating studio depth cards (desktop flanking accents) */}
              <div
                aria-hidden="true"
                className="zl-card-float pointer-events-none absolute -left-20 -top-4 hidden xl:flex h-28 w-24 flex-col justify-between rounded-2xl border border-white/[0.09] bg-gradient-to-br from-white/[0.07] via-[#131722]/80 to-transparent p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.65)]"
              >
                <div className="flex items-center justify-between">
                  <span className="size-2 rounded-full bg-[#D5FF40]/80" />
                  <span className="font-mono text-[9px] font-bold uppercase text-neutral-400">1080P</span>
                </div>
                <div className="h-12 rounded-lg border border-white/[0.08] bg-gradient-to-tr from-[#D5FF40]/15 via-emerald-400/10 to-indigo-400/20" />
                <div className="h-1.5 w-12 rounded-full bg-white/15" />
              </div>

              <div
                aria-hidden="true"
                className="zl-card-float-alt pointer-events-none absolute -right-20 top-2 hidden xl:flex h-28 w-24 flex-col justify-between rounded-2xl border border-white/[0.09] bg-gradient-to-bl from-[#D5FF40]/[0.08] via-[#131722]/80 to-transparent p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.65)]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] font-bold uppercase text-[#D5FF40]">REELS</span>
                  <span className="size-2 rounded-full bg-emerald-400/80" />
                </div>
                <div className="h-12 rounded-lg border border-white/[0.08] bg-gradient-to-br from-indigo-500/20 via-white/[0.04] to-[#D5FF40]/15" />
                <div className="h-1.5 w-14 rounded-full bg-white/15" />
              </div>

              {/* Studio Eyebrow Badge */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="mb-4 sm:mb-5 inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.04] px-3.5 py-1"
              >
                <span className="size-1.5 rounded-full bg-[#D5FF40] animate-pulse" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-300">
                  ZeroLens AI Video Studio
                </span>
              </motion.div>

              {/* Big Animated Hero H1 Headline */}
              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                className="text-[2rem] leading-[1.08] sm:text-5xl md:text-[3.35rem] font-black tracking-[-0.035em] text-balance"
              >
                <span className="block bg-gradient-to-b from-white via-white to-neutral-400 bg-clip-text text-transparent">
                  Describe any story.
                </span>
                <span className="mt-1 sm:mt-1.5 flex min-h-[1.25em] flex-wrap items-center justify-center gap-x-2 sm:gap-x-3">
                  <span className="text-neutral-300">Make</span>
                  <span className="relative inline-flex overflow-hidden align-bottom pb-0.5">
                    <AnimatePresence mode="wait">
                      <motion.span
                        key={VIDEO_HERO_PHRASES[heroPhraseIdx]}
                        initial={{ opacity: 0, y: 22 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -22 }}
                        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                        className="inline-block text-[#D5FF40] drop-shadow-[0_0_24px_rgba(213,255,64,0.28)]"
                      >
                        {VIDEO_HERO_PHRASES[heroPhraseIdx]}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                </span>
              </motion.h1>

              {/* Subtitle */}
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="mt-3 sm:mt-4 max-w-md sm:max-w-lg px-2 text-[13px] sm:text-[15px] font-medium leading-relaxed text-neutral-400 text-pretty"
              >
                Drop a prompt, script, voiceover audio, storyboard, or product photo below to plan, direct, and render studio reels in seconds.
              </motion.p>

              {/* Interactive 1-Tap Starter Chips */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="mt-5 sm:mt-7 flex max-w-xl flex-wrap items-center justify-center gap-2 sm:gap-2.5"
              >
                {VIDEO_QUICK_STARTERS.map((starter) => (
                  <button
                    key={starter.label}
                    type="button"
                    onClick={() => onApplyStarter?.(starter.prompt)}
                    className="group inline-flex items-center rounded-xl border border-white/[0.09] bg-white/[0.04] px-3 sm:px-3.5 py-2 text-[12px] font-semibold text-neutral-200 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D5FF40]/45 hover:bg-[#D5FF40]/10 hover:text-white active:scale-[0.98] cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
                  >
                    <span>{starter.label}</span>
                  </button>
                ))}
              </motion.div>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            const attachments = Array.isArray(msg.attachments) ? msg.attachments : [];
            const cards = Array.isArray(msg.cards) ? msg.cards : [];

            if (isUser) {
              return (
                <div key={msg.id} className="flex flex-col items-end gap-1.5">
                  <div className="max-w-[85%] rounded-2xl border border-white/[0.08] bg-[#161922] px-3.5 py-2.5 text-[13px] leading-relaxed text-white">
                    {attachments.length > 0 && (
                      <div className="mb-1.5 flex flex-wrap gap-1.5">
                        {attachments.map((att, idx) => (
                          <AttachmentBadge key={att.id || idx} att={att} />
                        ))}
                      </div>
                    )}
                    {msg.text ? <p className="whitespace-pre-wrap break-words">{msg.text}</p> : null}
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex flex-col items-start gap-2">
                {msg.text ? (
                  <div className="max-w-[88%] rounded-2xl border border-white/[0.08] bg-[#111318] px-3.5 py-2.5 text-[13px] leading-relaxed text-white/85">
                    {msg.text}
                  </div>
                ) : null}
                {cards.map((card) =>
                  card.type === 'product_ad_concepts' ? (
                    <ProductAdConceptsCard
                      key={card.id}
                      card={card}
                      busy={busy}
                      onSelectConcept={onSelectProductAdConcept}
                      onCancelCard={onCancelUnderstoodCard}
                    />
                  ) : card.type === 'understood' ? (
                    <UnderstoodCard
                      key={card.id}
                      card={card}
                      shortsBalance={shortsBalance}
                      busy={busy}
                      onFixChip={onFixUnderstoodChip}
                      onOpenSettings={onOpenSettings}
                      onConfirmGo={onConfirmUnderstoodGo}
                      onCancelCard={onCancelUnderstoodCard}
                    />
                  ) : (
                    <StageCard
                      key={card.id}
                      card={card}
                      busy={busy}
                      skipConfirmUnder30={skipConfirmUnder30}
                      onSetSkipConfirmUnder30={onSetSkipConfirmUnder30}
                      onOpenStage={onOpenStage}
                      onStop={onStop}
                      onApproveLook={onApproveLook}
                      onGenerateFromPlan={onGenerateFromPlan}
                      onRetryBeat={onRetryBeat}
                      onUndoBeat={onUndoBeat}
                      onConfirmBeatEdit={onConfirmBeatEdit}
                      onCancelBeatEdit={onCancelBeatEdit}
                      onCancelQueuedEdit={onCancelQueuedEdit}
                      onExportVideo={onExportVideo}
                    />
                  )
                )}
              </div>
            );
          })
        )}

        {/* Live subtle status line when planning before the first card arrives */}
        {busy && stageMessage && (
          <div className="flex items-center gap-2 px-1 py-1 text-[12px] text-white/55">
            <Loader2 size={13} className="shrink-0 animate-spin text-[#D5FF40]" />
            <span className="truncate">{stageMessage}</span>
          </div>
        )}
      </div>
    </div>
  );
}

