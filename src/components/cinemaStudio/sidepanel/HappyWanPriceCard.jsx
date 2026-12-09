import React from 'react';
import { Coins, Gauge, MonitorPlay, Sparkles, Video } from 'lucide-react';
import { cn } from '../../../lib/utils';

/**
 * Strip a leading brand token off a backend model label, e.g.
 * `stripBrandToken('HappyWan Prime', 'Happy')` → `'Prime'`.
 *
 * Done with plain string compares instead of a RegExp so a brand label can never inject a
 * pattern. Any of the known spellings of the engine's own name is removed from the front.
 */
function stripBrandToken(label, brand) {
  const raw = String(label || '');
  const tokens = [brand, 'HappyWan', 'Happy Wan']
    .map((token) => String(token || '').trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  let rest = raw.trim();
  for (const token of tokens) {
    if (rest.toLowerCase().startsWith(token.toLowerCase())) {
      rest = rest.slice(token.length);
      break;
    }
  }
  return rest.replace(/^[\s·\-–—]+/, '').trim();
}

/**
 * HappyWan price preview for the Cinema side panel.
 *
 * Every number here comes from `POST /api/magi2/quote` — the backend is the single source of
 * truth, so this component never multiplies a rate by a duration itself. It renders the
 * customer-safe projection only: credits, model, duration, resolution and the reference-video
 * surcharge. Internal API cost, the USD→INR rate and the profit margin never reach the browser.
 */
export function HappyWanPriceCard({
  quote = null,
  loading = false,
  error = null,
  availableCredits = 0,
  brandLabel = 'HappyWan',
}) {
  const credits = Number(quote?.credits) || 0;
  const referenceSeconds = Number(quote?.referenceSeconds) || 0;
  const insufficient = credits > 0 && availableCredits < credits;
  // Studios that go to market under a shorter name (Motion Control calls this engine just
  // "Happy") pass `brandLabel`; the default keeps the Cinema label byte-identical.
  const brandName = String(brandLabel || 'HappyWan').trim() || 'HappyWan';
  // The backend label is e.g. "HappyWan Prime". The brand token is swapped for the studio's
  // marketing name and the tier is split off so the card shows them as two readable pieces —
  // the previous single truncated string clipped to an unreadable fragment on narrow panels.
  const tierName = stripBrandToken(quote?.modelLabel || brandName, brandName);

  return (
    <div className="px-2.5 py-2 rounded-xl bg-neutral-900/60 border border-white/[0.07] shrink-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-400">
          <Coins className="size-3 text-[#c8f135]" />
          <span>Estimated Cost</span>
        </div>
        {/* Brand first, tier second: the brand is never the part that gets clipped. */}
        <span className="flex items-baseline justify-end gap-1 min-w-0 text-[10px] font-semibold uppercase tracking-wide text-right">
          <span className="text-[#c8f135]/80 whitespace-nowrap">{brandName}</span>
          {tierName && <span className="text-neutral-500 truncate">{tierName}</span>}
        </span>
      </div>

      <div className="mt-1.5 space-y-1">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-neutral-500 flex items-center gap-1.5">
            <Gauge className="size-3" />
            Output
          </span>
          <span className="text-neutral-200 tabular-nums">
            {quote ? `${quote.outputDuration}s` : '—'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-neutral-500 flex items-center gap-1.5">
            <MonitorPlay className="size-3" />
            Resolution
          </span>
          <span className="text-neutral-200 tabular-nums">{quote?.resolution || '—'}</span>
        </div>
        {referenceSeconds > 0 && (
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-neutral-500 flex items-center gap-1.5">
              <Video className="size-3" />
              Reference video
            </span>
            <span className="text-cyan-300 tabular-nums">+{referenceSeconds}s</span>
          </div>
        )}
      </div>

      <div className="mt-2 pt-2 border-t border-white/[0.07] flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-neutral-300">Total Credits</span>
        {error ? (
          <span className="text-[11px] font-medium text-rose-400 text-right">{error}</span>
        ) : (
          <span className={cn(
            'text-sm font-bold tabular-nums flex items-center gap-1',
            loading && 'opacity-50',
            insufficient ? 'text-rose-400' : 'text-[#c8f135]'
          )}>
            {loading && !credits ? '…' : credits}
            <span className="text-xs">⚡</span>
          </span>
        )}
      </div>

      <div className="mt-1 flex items-center justify-between gap-2 text-[10px]">
        <span className="text-neutral-600">Balance</span>
        <span className={cn('tabular-nums', insufficient ? 'text-rose-400 font-semibold' : 'text-neutral-400')}>
          {Number(availableCredits) || 0} ⚡
        </span>
      </div>

      {insufficient && (
        <p className="mt-1.5 text-[10px] leading-snug text-rose-400">
          Not enough credits for this shot. Top up or shorten the clip.
        </p>
      )}

      {quote?.savingsHint && !loading && (
        <p className="mt-1.5 text-[10px] leading-snug text-[#c8f135]/80 flex items-center gap-1">
          <Sparkles className="size-2.5" />
          {quote.savingsHint}
        </p>
      )}
    </div>
  );
}

export default HappyWanPriceCard;
