import React, { useEffect, useRef, useState } from 'react';
import PhotoStrip from './PhotoStrip';

import {
  AlertCircle,
  ArrowDown,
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
    <span className="inline-flex max-w-full items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] px-2.5 py-1.5 text-[12px] font-medium text-white/85">
      {att.kind === 'image' && att.url ? (
        <img src={att.url} loading="lazy" alt="" className="size-8 shrink-0 rounded-lg object-cover" />
      ) : <Icon size={14} className="shrink-0 text-white/75" />}
      <span className="min-w-0 max-w-[180px] [overflow-wrap:anywhere]">{att.name || att.kind}</span>
      {att.durationSec ? <span className="text-white/70">· {Math.round(att.durationSec)}s</span> : null}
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
        <p className="mt-1 text-[12px] text-white/75">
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
    <div className="w-full max-w-[580px] rounded-2xl border border-white/[0.1] bg-[#111318] p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.35)]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[15px] font-semibold text-white">
          Your Video Plan
        </span>
        {card.launched ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[12px] font-medium text-white/75">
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
            className="inline-flex min-w-0 max-w-full items-center gap-2 [overflow-wrap:anywhere] text-[13px] font-medium text-white"
          >
            <Check size={14} className="shrink-0 text-[#D5FF40]" />
            <span>{item.label}</span>
          </span>
        ))}
      </div>

      {/* Summary line + Cost */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px] leading-5 text-white/75">
        <span>
          → {summary.resolvedDurationSec}s · {summary.aspectRatio} · {summary.templateName} · {modeTitle} · {summary.engineLabel}
        </span>
        <span className="font-mono font-semibold tabular-nums text-white/90">
          Est. {summary.estimatedShorts}⚡{' '}
          <span className="font-normal text-white/70">(bal {shortsBalance}⚡)</span>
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
              <span className="mr-0.5 text-white/70">Change how I use this</span>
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
                className="min-h-[40px] lg:min-h-[34px] rounded-xl px-3 text-[12px] font-medium text-white/75 hover:text-white cursor-pointer"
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
        <p className="mt-1.5 text-[12px] text-white/75">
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
        <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-0.5 font-mono text-[12px] font-semibold text-[#D5FF40]">
          {card.durationSec || 15}s · {card.aspectRatio || '9:16'}
        </span>
      </div>

      {card.productSummary && (
        <p className="mt-1.5 text-[12px] text-white/75">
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
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-full font-mono text-[12px] font-bold ${
                      isChosen
                        ? 'bg-[#D5FF40] text-[#0A0B0E]'
                        : 'bg-white/[0.08] text-white/80 group-hover:bg-[#D5FF40] group-hover:text-[#0A0B0E]'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="[overflow-wrap:anywhere] text-[14px] font-bold text-white">
                    {opt.title}
                  </span>
                </div>
                <span className="shrink-0 rounded-full border border-white/[0.1] bg-white/[0.05] px-2 py-0.5 text-[10px] font-semibold text-white/70">
                  {opt.styleTag}
                </span>
              </div>
              {opt.hook && (
                <div className="mt-1.5 text-[12px] font-medium text-[#D5FF40]/90">
                  Hook: {opt.hook}
                </div>
              )}
              <p className="mt-1 text-[12px] leading-relaxed text-white/75">
                {opt.summary}
              </p>
              <div className="mt-2 flex items-center justify-end">
                <span className="inline-flex items-center gap-1 text-[12px] font-bold text-[#D5FF40]">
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
          <span className="text-[12px] text-white/70">
            Tap 1, 2, or 3 to start, or type your own script below.
          </span>
          <button
            type="button"
            onClick={() => onCancelCard?.(card.id)}
            className="text-[12px] font-medium text-white/75 hover:text-white cursor-pointer"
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
        <div className="flex w-full max-w-[540px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#111318] px-3.5 py-3">
          <button
            type="button"
            onClick={() => onOpenStage?.('plan')}
            className="flex min-w-0 flex-1 basis-44 items-center gap-2.5 text-left cursor-pointer"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-white/80">
              <FileText size={15} />
            </span>
            <span className="min-w-0">
              <span className="block [overflow-wrap:anywhere] text-[14px] font-semibold text-white">
                Plan ready · {card.beatCount || 0} beats
              </span>
              <span className="block text-[13px] text-white/70">
                {card.durationSec ? `${card.durationSec}s total` : 'Review the script and shots'}
              </span>
            </span>
          </button>
          <div className="flex max-w-full flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenStage?.('plan')}
              className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-[12px] font-semibold text-white/80 hover:bg-white/[0.08] hover:text-white cursor-pointer"
            >
              <span>Open</span>
              <ChevronRight size={13} />
            </button>
            {card.awaitingGenerate && onGenerateFromPlan && (
              <button data-zl-action="generate"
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
        <div className="flex w-full max-w-[540px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#111318] px-3.5 py-3">
          <button
            type="button"
            onClick={() => onOpenStage?.('look')}
            className="flex min-w-0 flex-1 basis-44 items-center gap-2.5 text-left cursor-pointer"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-white/80">
              <ImageIcon size={15} />
            </span>
            <span className="min-w-0">
              <span className="block [overflow-wrap:anywhere] text-[14px] font-semibold text-white">
                Look ready · {card.imageCount || 0} images
              </span>
              <span className="block text-[13px] text-white/70">
                {card.awaitingApproval ? 'Paused for review in Manual mode' : 'Visual references'}
              </span>
            </span>
          </button>
          <div className="flex max-w-full flex-wrap items-center gap-1.5">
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
              className="flex min-w-0 flex-1 basis-44 items-center gap-2.5 text-left cursor-pointer"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-amber-300">
                {isRunning ? <Loader2 size={15} className="animate-spin" /> : <Layers size={15} className="text-white/70" />}
              </span>
              <span className="min-w-0">
                <span className="block [overflow-wrap:anywhere] text-[14px] font-semibold text-white">
                  {card.stopped
                    ? `Stopped at ${done}/${total} shots`
                    : done >= total && !isRunning
                      ? `Shots complete · ${total}/${total}`
                      : `Making shots ${done}/${total}`}
                </span>
                <span className="block text-[13px] text-white/70">
                  {isRunning ? `${pct}% complete` : 'View Shots'}
                </span>
              </span>
            </button>
            <div className="flex max-w-full flex-wrap items-center gap-1.5">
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
        <div className="flex w-full max-w-[540px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/35 bg-[#111318] px-3.5 py-3">
          <button
            type="button"
            onClick={() => onOpenStage?.('shots')}
            className="flex min-w-0 flex-1 basis-44 items-center gap-2.5 text-left cursor-pointer"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-rose-500/15 text-rose-300">
              <AlertCircle size={15} />
            </span>
            <span className="min-w-0">
              <span className="block [overflow-wrap:anywhere] text-[14px] font-semibold text-rose-200">
                Beat {card.beatId} failed
              </span>
              <span className="block [overflow-wrap:anywhere] text-[13px] text-white/75">
                {card.error || 'Ready to retry'}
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
            <span>{card.retryMode === 'project' ? 'Retry project' : `Retry beat ${card.beatId}`}</span>
          </button>
        </div>
      );

    case 'video_ready':
      return (
        <div className="flex w-full max-w-[540px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.1] bg-[#111318] px-3.5 py-3">
          <button
            type="button"
            onClick={() => onOpenStage?.('video')}
            className="flex min-w-0 flex-1 basis-44 items-center gap-2.5 text-left cursor-pointer"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#D5FF40]/15 text-[#D5FF40]">
              <Film size={15} />
            </span>
            <span className="min-w-0">
              <span className="block [overflow-wrap:anywhere] text-[14px] font-semibold text-white">
                Video v{card.version || 1} · {Math.round(Number(card.durationSec) || 10)}s
              </span>
              <span className="block text-[13px] text-white/70">
                Ready in player
              </span>
            </span>
          </button>
          <div className="flex max-w-full flex-wrap items-center gap-1.5">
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
        <div className="flex w-full max-w-[540px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#111318] px-3.5 py-3">
          <button
            type="button"
            onClick={() => onOpenStage?.('shots')}
            className="flex min-w-0 flex-1 basis-44 items-center gap-2.5 text-left cursor-pointer"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Edit3 size={14} />
            </span>
            <span className="min-w-0">
              <span className="block [overflow-wrap:anywhere] text-[14px] font-semibold text-white">
                {card.undone
                  ? `Beat ${card.beatId} restored to v${card.restoredVersion || 1}`
                  : `Beat ${card.beatId} updated · v${card.version || 2}`}
              </span>
              <span className="block [overflow-wrap:anywhere] text-[13px] text-white/70">
                {card.undone ? 'Reverted instantly · 0⚡' : card.instruction || 'Only this beat changed'}
              </span>
            </span>
          </button>
          <div className="flex max-w-full flex-wrap items-center gap-1.5">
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
          <div className="w-full max-w-[460px] rounded-2xl border border-white/[0.08] bg-[#111318] px-3.5 py-2.5 text-[12px] text-white/75">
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
            <span className="text-[12px] text-white/70">Only beat {card.beatId} re-renders</span>
          </div>
          <p className="mt-1 [overflow-wrap:anywhere] text-[13px] text-white/75">“{card.instruction}”</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-[12px] text-white/75 cursor-pointer">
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
                className="min-h-[40px] lg:min-h-[34px] rounded-xl px-3 text-[12px] font-medium text-white/75 hover:text-white cursor-pointer"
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
        <div className="flex w-full max-w-[540px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#111318] px-3.5 py-3">
          <div className="min-w-0">
            <div className="[overflow-wrap:anywhere] text-[14px] font-semibold text-white">
              {card.cancelled ? `Cancelled queued edit (Beat ${card.beatId})` : `Queued: Beat ${card.beatId} edit`}
            </div>
            <div className="[overflow-wrap:anywhere] text-[13px] text-white/70">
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
        <div className="flex w-full max-w-[540px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#111318] px-3.5 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Download size={15} />
            </span>
            <div className="min-w-0">
              <div className="[overflow-wrap:anywhere] text-[14px] font-semibold text-white">Exported MP4</div>
              <div className="[overflow-wrap:anywhere] text-[13px] text-white/70">{card.filename || 'Video ready'}</div>
            </div>
          </div>
          <div className="flex max-w-full flex-wrap items-center gap-1.5">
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
  const followLatest = useRef(true);
  const [showLatest, setShowLatest] = useState(false);
  const jumpToLatest = () => {
    followLatest.current = true;
    setShowLatest(false);
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  };
  const [draggingOver, setDraggingOver] = useState(false);
  const lastMessage = messages[messages.length - 1];
  const hasMessages = messages.length > 0;
  useEffect(() => {
    if (!lastMessage?.role || lastMessage.role === 'user') jumpToLatest();
  }, [lastMessage?.id, lastMessage?.role]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !hasMessages) return;
    const observer = new ResizeObserver(() => {
      if (followLatest.current) el.scrollTop = el.scrollHeight;
    });
    const conversation = el.querySelector('[data-conversation]');
    if (conversation) observer.observe(conversation);
    return () => observer.disconnect();
  }, [hasMessages]);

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
      aria-label="Video conversation"
      role="region"
      onScroll={(event) => {
        const el = event.currentTarget;
        const nearEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        followLatest.current = nearEnd;
        setShowLatest(!nearEnd);
      }}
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

      <div data-conversation className="mx-auto flex min-h-full w-full max-w-[740px] flex-col gap-3 [overflow-wrap:anywhere] [&_button:focus-visible]:ring-2 [&_button:focus-visible]:ring-[#D5FF40]">
        {messages.length === 0 ? (
          <div className="studio-intro my-auto flex flex-col items-center py-5 text-center">
            <h1 className="text-balance text-[clamp(2rem,10cqw,4.25rem)] font-black tracking-[-0.035em] leading-[1.06] text-white">
              Turn your idea into
              <span className="sr-only"> a commercial, a short film or a 3D explainer.</span>
              <span className="studio-headline grid text-[#D5FF40]" aria-hidden="true">
                <span>a commercial.</span>
                <span>a short film.</span>
                <span>a 3D explainer.</span>
              </span>
            </h1>
            <p className="mt-4 max-w-[42ch] text-balance text-sm leading-6 text-white/70 sm:text-base">
              Attach a file or tell us what to make.
              <span className="block">ZeroLens will create your video.</span>
            </p>
            <div className="studio-starters mt-6 grid gap-2">
              {VIDEO_QUICK_STARTERS.map(({ icon: Icon, label, prompt }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => onApplyStarter?.(prompt)}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.035] px-3 text-[13px] font-medium text-white/85 transition-colors hover:border-[#D5FF40]/45 hover:bg-white/[0.07] cursor-pointer"
                >
                  <Icon aria-hidden="true" size={16} className="shrink-0 text-[#D5FF40]" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, index) => {
            const newTurn = messages[index - 1]?.role !== msg.role;
            const isUser = msg.role === 'user';
            const attachments = Array.isArray(msg.attachments) ? msg.attachments : [];
            const photos = attachments.filter(att => att.kind === 'image' && att.url);
            const files = attachments.filter(att => att.kind !== 'image' || !att.url);
            const cards = Array.isArray(msg.cards) ? msg.cards : [];

            if (isUser) {
              return (
                <div key={msg.id} className="flex min-w-0 flex-col items-end gap-1.5">
                  {newTurn && <span className="mt-2 px-1 text-[13px] font-semibold text-[#C0C5D1]">You</span>}
                  <div className="max-w-[92%] rounded-2xl rounded-tr-md border border-[#353C50] bg-[#202635] px-4 py-3 text-[15px] leading-6 text-white sm:max-w-[80%]">
                    {photos.length > 0 && (
                      <div className="min-w-0 [&:not(:last-child)]:mb-2">
                        <PhotoStrip photos={photos} />
                      </div>
                    )}
                    {files.length > 0 && (
                      <div className="flex flex-wrap gap-2 [&:not(:last-child)]:mb-2">
                        {files.map((att, idx) => (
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
              <div key={msg.id} className="flex min-w-0 flex-col items-start gap-2.5">
                {newTurn && (
                  <div className="mt-2 flex items-center gap-2 text-[14px] font-semibold text-white">
                    <Sparkles size={16} className="text-[#D5FF40]" aria-hidden="true" />
                    ZeroLens AI
                  </div>
                )}
                {msg.text ? (
                  <div className="max-w-[65ch] whitespace-pre-wrap text-pretty text-[15px] leading-6 text-[#ECEEF4] sm:text-[16px] sm:leading-7">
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
          <div role="status" className="flex items-center gap-2 px-1 py-2 text-[14px] leading-5 text-[#D3D8E3]">
            <Loader2 size={13} className="shrink-0 animate-spin text-[#D5FF40]" />
            <span>{stageMessage}</span>
          </div>
        )}
      </div>
      {showLatest && messages.length > 0 && (
        <div className="pointer-events-none sticky bottom-2 flex h-0 justify-center">
          <button
            type="button"
            onClick={jumpToLatest}
            className="pointer-events-auto inline-flex h-10 -translate-y-full cursor-pointer items-center gap-2 rounded-full border border-[#41485B] bg-[#1C1F2B] px-4 text-[13px] font-semibold text-white shadow-lg hover:bg-[#282D3D] focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
          >
            <ArrowDown size={15} aria-hidden="true" /> Jump to Latest
          </button>
        </div>
      )}
    </div>
  );
}

