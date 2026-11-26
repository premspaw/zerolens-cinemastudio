import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Gift, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { CREDIT_PACKS } from '../settingsConstants';

function useCountUp(target, durationMs = 750) {
  const num = Number(target) || 0;
  const [val, setVal] = useState(0);

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / durationMs, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(num * eased));
      if (p < 1) rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [num, durationMs]);

  return val;
}

const COMPACT_METRICS = {
  pack_starter: [
    { value: '4–6', label: 'UGC Ads' },
    { value: '4–5', label: 'Product' },
    { value: '300+', label: 'Photos' },
  ],
  pack_creator: [
    { value: '~14', label: 'UGC Ads' },
    { value: '~14', label: 'Product' },
    { value: '1,000+', label: 'Photos' },
  ],
  pack_studio: [
    { value: '~37', label: 'UGC Ads' },
    { value: '~37', label: 'Product' },
    { value: '2,600+', label: 'Photos' },
  ],
  pack_enterprise: [
    { value: '~78', label: 'UGC Ads' },
    { value: '~78', label: 'Product' },
    { value: '5,500+', label: 'Photos' },
  ],
  pack_agency: [
    { value: '~157', label: 'UGC Ads' },
    { value: '~157', label: 'Product' },
    { value: '11,000+', label: 'Photos' },
  ],
};

export default function SettingsCreditsTab({
  userCredits = 0,
  currentTier = 'Starter',
  handlePurchasePack,
  billingHistory,
}) {
  const corePacks = CREDIT_PACKS.filter((p) => p.tier === 'core');
  const volumePacks = CREDIT_PACKS.filter((p) => p.tier === 'volume');
  const animatedShorts = useCountUp(userCredits, 800);
  const energyFillPct = Math.min(100, Math.max(8, Math.round((Number(userCredits) / 2500) * 100)));

  const renderPackCard = (pack, idx = 0) => {
    const metrics = COMPACT_METRICS[pack.id] || [];
    const hasUnlimitedLite = pack.deliverables?.some((d) =>
      String(d.value || '').toLowerCase().includes('unlimited')
    );

    return (
      <motion.article
        key={pack.id}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: Math.min(idx * 0.05, 0.25), ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          'relative overflow-hidden flex flex-col justify-between rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5',
          pack.popular
            ? 'border-[#D5FF40]/50 bg-[#121611] shadow-[0_12px_36px_rgba(213,255,64,0.08)]'
            : 'border-white/[0.08] bg-[#11131A] hover:border-white/20'
        )}
      >
        {pack.popular && (
          <div
            aria-hidden="true"
            className="zl-sheen-sweep pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#D5FF40]/[0.08] to-transparent"
          />
        )}
        <div>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white">{pack.name}</h3>
            {pack.popular ? (
              <span className="rounded-full bg-[#D5FF40] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#08090C]">
                Popular
              </span>
            ) : (
              <span className="rounded-full border border-[#00FF87]/30 bg-[#00FF87]/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#00FF87]">
                {pack.discount}
              </span>
            )}
          </div>

          <div className="mt-3 flex items-baseline gap-2 flex-wrap">
            <span className="text-3xl font-extrabold text-white tabular-nums">
              {pack.price}
            </span>
            {pack.originalPrice && pack.originalPrice !== pack.price && (
              <span className="font-mono text-sm text-[#767C8E] line-through tabular-nums">
                {pack.originalPrice}
              </span>
            )}
            <span className="text-xs text-[#8E94A6]">one-time</span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#D5FF40] tabular-nums">
              <Zap className="size-3.5 fill-current" />
              {pack.credits.toLocaleString('en-IN')} Shorts
            </span>
            <span className="text-xs text-[#8E94A6]">· {pack.validity}</span>
          </div>

          {metrics.length > 0 && (
            <div className="mt-4 grid grid-cols-3 divide-x divide-white/[0.08] rounded-xl border border-white/[0.08] bg-[#0B0D12] py-2.5">
              {metrics.map((m) => (
                <div key={m.label} className="flex flex-col items-center px-1.5 text-center">
                  <span className="text-xs font-extrabold text-white tabular-nums sm:text-sm">
                    {m.value}
                  </span>
                  <span className="mt-0.5 text-[10px] text-[#8E94A6]">{m.label}</span>
                </div>
              ))}
            </div>
          )}

          {(pack.bonusLabel || hasUnlimitedLite) && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {pack.bonusLabel && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#00FF87]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#00FF87]">
                  <Gift className="size-3" />
                  {pack.bonusLabel}
                </span>
              )}
              {hasUnlimitedLite && (
                <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-[#C8CDDA]">
                  7d Unlimited Lite Images
                </span>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => handlePurchasePack(pack)}
          className={cn(
            'mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
            pack.popular
              ? 'bg-[#D5FF40] text-[#08090C] hover:bg-[#C4F02E]'
              : 'border border-white/15 bg-[#181C26] text-white hover:border-[#D5FF40]/50 hover:bg-[#1F2432]'
          )}
        >
          <span>Pay {pack.price}</span>
          <ArrowRight className="size-3.5" />
        </button>
      </motion.article>
    );
  };

  return (
    <div className="space-y-6">
      {/* Animated Shorts Energy Balance Card */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-2xl border border-[#D5FF40]/25 bg-gradient-to-br from-[#131812] via-[#11131A] to-[#0B0D14] p-4 sm:p-6"
      >
        {/* Subtle sweeping metallic glass sheen */}
        <div
          aria-hidden="true"
          className="zl-sheen-sweep pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#D5FF40]/[0.09] to-transparent"
        />
        {/* Ambient radial energy aura */}
        <div
          aria-hidden="true"
          className="zl-orb-breathe pointer-events-none absolute -right-12 -top-12 size-56 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(213, 255, 64, 0.16) 0%, rgba(0, 255, 135, 0.06) 45%, transparent 72%)',
          }}
        />

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            {/* Orbital Animated Shorts Energy Core */}
            <div className="relative flex size-14 sm:size-16 shrink-0 items-center justify-center">
              <div
                aria-hidden="true"
                className="animate-spin-slow absolute inset-0 rounded-full border border-dashed border-[#D5FF40]/45"
              />
              <div
                aria-hidden="true"
                className="zl-ring-reverse absolute inset-1.5 rounded-full border border-[#00FF87]/35 border-t-[#D5FF40] border-r-transparent"
              />
              <div className="relative flex size-9 sm:size-10 items-center justify-center rounded-full bg-[#D5FF40]/15 border border-[#D5FF40]/45 shadow-[0_0_24px_rgba(213,255,64,0.28)]">
                <Zap className="size-4 sm:size-5 fill-[#D5FF40] text-[#D5FF40]" />
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#D5FF40]">
                  Active Shorts Balance
                </span>
                <span className="rounded-md border border-white/10 bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-neutral-300">
                  {currentTier}
                </span>
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-3xl sm:text-4xl font-black tracking-tight text-white tabular-nums leading-none">
                  {animatedShorts.toLocaleString('en-IN')}
                </span>
                <span className="font-mono text-xs font-bold uppercase text-[#D5FF40]">
                  Shorts
                </span>
              </div>
              <p className="mt-1 text-[11px] sm:text-xs text-[#8E94A6]">
                Ready for instant image generations, video reels, and studio edits.
              </p>
            </div>
          </div>

          {/* Animated Live Energy Gauge + Quick Usage Pills */}
          <div className="w-full sm:w-64 shrink-0 space-y-2.5">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase">
              <span className="inline-flex items-center gap-1 text-neutral-300">
                <Sparkles className="size-3 text-[#D5FF40]" />
                <span>Studio Energy</span>
              </span>
              <span className="font-bold text-[#00FF87] tabular-nums">
                {Number(userCredits) > 0 ? 'Charged' : 'Top Up Needed'}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.07] border border-white/[0.06]">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: energyFillPct / 100 }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                style={{ transformOrigin: '0% 50%' }}
                className="h-full w-full rounded-full bg-gradient-to-r from-[#00FF87] via-[#D5FF40] to-[#E9FF8A] shadow-[0_0_14px_rgba(213,255,64,0.45)]"
              />
            </div>
            <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono text-[#8E94A6]">
              <span>Images · Reels · Upscale</span>
              <span className="text-[#D5FF40] tabular-nums">1x Instant</span>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Credit Packs */}
      <section id="topup-packs" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white sm:text-lg">Shorts Packs</h2>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#00FF87]">
            <ShieldCheck className="size-3.5" />
            <span>One-time · No auto-renew</span>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {corePacks.map((pack, i) => renderPackCard(pack, i))}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {volumePacks.map((pack, i) => renderPackCard(pack, i + corePacks.length))}
        </div>
      </section>

      {/* Billing History */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#11131A] p-4 sm:p-5 space-y-3">
        <h3 className="text-sm font-bold text-white">Billing History</h3>

        {billingHistory.length === 0 ? (
          <p className="rounded-xl border border-white/[0.06] bg-[#0B0D12] py-5 text-center text-xs text-[#7E8496]">
            No payments yet.
          </p>
        ) : (
          <>
            {/* Mobile List */}
            <div className="space-y-2 sm:hidden">
              {billingHistory.map((item, i) => {
                const isSuccess = item.status === 'SUCCESS' || item.status === 'PAID';
                const formattedDate = item.created_at
                  ? new Date(item.created_at).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Recent';

                return (
                  <div
                    key={item.id || i}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#0B0D12] p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">
                        {item.plan_name || item.description || 'Shorts Top-Up'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#8E94A6]">{formattedDate}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-[#D5FF40] tabular-nums">
                        ₹{Number(item.amount || 0).toLocaleString('en-IN')}
                      </p>
                      <p className={cn('text-[10px] font-semibold', isSuccess ? 'text-[#00FF87]' : 'text-red-400')}>
                        {item.status || 'PAID'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] font-mono text-[10px] uppercase text-[#8E94A6]">
                    <th className="pb-2.5">Date</th>
                    <th className="pb-2.5">Pack</th>
                    <th className="pb-2.5">Reference</th>
                    <th className="pb-2.5">Amount</th>
                    <th className="pb-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {billingHistory.map((item, i) => {
                    const isSuccess = item.status === 'SUCCESS' || item.status === 'PAID';
                    const formattedDate = item.created_at
                      ? new Date(item.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                      : 'Recent';

                    return (
                      <tr key={item.id || i}>
                        <td className="py-3 text-[#8E94A6] whitespace-nowrap">{formattedDate}</td>
                        <td className="py-3 font-semibold text-white">
                          {item.plan_name || item.description || 'Shorts Top-Up'}
                        </td>
                        <td className="py-3 font-mono text-[11px] text-[#8E94A6]">
                          {item.transaction_id || '-'}
                        </td>
                        <td className="py-3 font-bold text-[#D5FF40] tabular-nums">
                          ₹{Number(item.amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 text-right">
                          <span
                            className={cn(
                              'rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold',
                              isSuccess
                                ? 'bg-[#00FF87]/10 text-[#00FF87]'
                                : 'bg-red-500/10 text-red-300'
                            )}
                          >
                            {item.status || 'PAID'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
