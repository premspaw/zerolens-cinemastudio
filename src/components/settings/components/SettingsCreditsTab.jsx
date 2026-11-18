import React from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  CreditCard,
  Film,
  Layers,
  ShieldCheck,
  Volume2,
  Zap
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { CREDIT_PACKS, SHORTS_RATE_GUIDE } from '../settingsConstants';

export default function SettingsCreditsTab({
  currentTier,
  setActiveTab,
  showProductionRates,
  setShowProductionRates,
  handlePurchasePack,
  billingHistory
}) {
  const corePacks = CREDIT_PACKS.filter((p) => p.tier === 'core');
  const volumePacks = CREDIT_PACKS.filter((p) => p.tier === 'volume');

  const renderPackCard = (pack) => (
    <article
      key={pack.id}
      className={cn(
        "rounded-2xl p-5 border flex flex-col justify-between transition-colors",
        pack.cardClass
      )}
    >
      <div className="space-y-4">
        {/* Header: Name + Badge (never overlapping) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-base font-bold text-white">{pack.name}</h4>
            <span className={cn("text-[11px] px-2.5 py-0.5 rounded-full shrink-0", pack.badgeClass)}>
              {pack.badge}
            </span>
          </div>
          <p className="text-xs text-zinc-400 text-pretty leading-relaxed">
            {pack.tagline}
          </p>
        </div>

        {/* Price & Savings */}
        <div className="space-y-1.5">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-3xl font-bold text-white tabular-nums tracking-tight">
              {pack.price}
            </span>
            {pack.originalPrice && pack.originalPrice !== pack.price && (
              <span className="text-sm text-zinc-500 line-through tabular-nums">
                {pack.originalPrice}
              </span>
            )}
            <span className="text-[11px] font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full tabular-nums">
              {pack.discount} · {pack.savings}
            </span>
          </div>
        </div>

        {/* Shorts Allocation Box */}
        <div className="rounded-xl bg-black/40 border border-white/10 p-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className="size-4 text-[#D5FF40] fill-[#D5FF40] shrink-0" />
            <span className="text-sm font-bold text-[#D5FF40] tabular-nums">
              {pack.credits.toLocaleString('en-IN')} Shorts
            </span>
          </div>
          <span className="text-xs font-mono text-zinc-400 tabular-nums">
            {pack.validity}
          </span>
        </div>

        {/* Clear Deliverables List (all visible) */}
        <ul className="space-y-2 pt-1 border-t border-white/[0.07]">
          {pack.deliverables.map((item, idx) => (
            <li key={idx} className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-2 text-zinc-300 min-w-0">
                <Check className="size-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              <span
                className={cn(
                  "font-semibold shrink-0 tabular-nums",
                  item.highlight ? "text-[#D5FF40]" : "text-white"
                )}
              >
                {item.value}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Single Primary CTA */}
      <div className="pt-5">
        <button
          type="button"
          onClick={() => handlePurchasePack(pack)}
          className={cn(
            "w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]",
            pack.buttonClass
          )}
        >
          <Zap className="size-3.5 fill-current" />
          <span>Buy {pack.credits.toLocaleString('en-IN')} Shorts</span>
        </button>
      </div>
    </article>
  );

  return (
    <div className="space-y-6">
      {/* 1. Plan Summary & How Shorts Work */}
      <section className="rounded-2xl bg-[#11131A] border border-white/10 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-white text-balance">
                {currentTier} Membership
              </h2>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Pay-As-You-Go · No Recurring Bill
              </span>
            </div>
            <p className="text-xs text-zinc-400 text-pretty">
              Shorts credits work across UGC Ads, Product Shoots, Video Studio, Remix, and Image tools.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white text-xs font-semibold border border-white/10 transition-colors cursor-pointer inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
          >
            <Clock className="size-3.5 text-[#D5FF40]" />
            <span>Usage History</span>
          </button>
        </div>

        {/* Always-visible 4-chip Rate Guide */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {SHORTS_RATE_GUIDE.map((item) => (
            <div
              key={item.id}
              className="rounded-xl bg-[#0B0D13] border border-white/[0.08] p-3 flex flex-col justify-between gap-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-200">{item.label}</span>
                <span className={cn("text-[11px] font-bold px-2 py-0.5 rounded-md border tabular-nums", item.color)}>
                  {item.cost}
                </span>
              </div>
              <span className="text-[11px] text-zinc-500">{item.detail}</span>
            </div>
          ))}
        </div>

        {/* Optional Model-by-Model Breakdown */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0B0D13] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowProductionRates((prev) => !prev)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-white/[0.04] transition-colors cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
          >
            <span className="text-xs font-semibold text-zinc-300 flex items-center gap-2">
              <Zap className="size-3.5 text-[#D5FF40]" />
              <span>Detailed Engine Rates</span>
            </span>
            <span className="flex items-center gap-1 text-zinc-400 text-xs">
              <span>{showProductionRates ? 'Hide' : 'Show'}</span>
              {showProductionRates ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </span>
          </button>

          {showProductionRates && (
            <div className="border-t border-white/[0.07] p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06] space-y-0.5">
                <span className="text-zinc-400 flex items-center gap-1.5">
                  <Zap className="size-3.5 text-[#D5FF40]" /> Omni Flash 1.2 Video
                </span>
                <p className="font-bold text-white font-mono tabular-nums">9–14⚡ / sec (720p/1080p)</p>
              </div>
              <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06] space-y-0.5">
                <span className="text-zinc-400 flex items-center gap-1.5">
                  <Film className="size-3.5 text-cyan-400" /> Remix &amp; Object Swap
                </span>
                <p className="font-bold text-white font-mono tabular-nums">36 / 63 / 90⚡ per render</p>
              </div>
              <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06] space-y-0.5">
                <span className="text-zinc-400 flex items-center gap-1.5">
                  <Layers className="size-3.5 text-violet-400" /> Video 1080p Upscaler
                </span>
                <p className="font-bold text-white font-mono tabular-nums">5⚡ / sec</p>
              </div>
              <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06] space-y-0.5">
                <span className="text-zinc-400 flex items-center gap-1.5">
                  <Volume2 className="size-3.5 text-emerald-400" /> Your Voice TTS
                </span>
                <p className="font-bold text-emerald-300 font-mono tabular-nums">From 0.1⚡ / gen</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 2. Buyable Credit Packs */}
      <section id="topup-packs" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2 text-balance">
              <Coins className="size-5 text-[#D5FF40]" />
              <span>Choose Your Shorts Pack</span>
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5 text-pretty">
              One-time top-up with instant credit delivery. No auto-renewal.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 rounded-full self-start sm:self-auto">
            <ShieldCheck className="size-3.5" />
            <span>Secured by Razorpay</span>
          </span>
        </div>

        {/* Core 3 Packs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {corePacks.map(renderPackCard)}
        </div>

        {/* High-Volume & Agency 2 Packs */}
        <div className="space-y-2.5 pt-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            High-Volume &amp; Agency Packs
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {volumePacks.map(renderPackCard)}
          </div>
        </div>
      </section>

      {/* 3. Recent Billing & Receipts */}
      <section className="p-4 sm:p-5 rounded-2xl bg-[#11131A] border border-white/10 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <CreditCard className="size-4 text-[#D5FF40]" />
              <span>Recent Billing &amp; Receipts</span>
            </h4>
            <p className="text-xs text-zinc-400">Razorpay payment receipts and top-up history</p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className="text-xs font-semibold text-[#D5FF40] hover:underline self-start sm:self-auto cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] rounded"
          >
            View Shorts Usage Ledger →
          </button>
        </div>

        {billingHistory.length === 0 ? (
          <div className="py-6 text-center text-xs text-zinc-500 bg-[#0B0D13] rounded-xl border border-dashed border-white/10">
            No recent billing charges recorded for this account.
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="space-y-2.5 sm:hidden">
              {billingHistory.map((item, i) => {
                const isSuccess = item.status === 'SUCCESS' || item.status === 'PAID';
                const formattedDate = item.created_at
                  ? new Date(item.created_at).toLocaleString('en-US', {
                      month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'
                    })
                  : 'Recent';

                return (
                  <div
                    key={item.id || i}
                    className="p-3 rounded-xl bg-[#0B0D13] border border-white/[0.08] space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white truncate">
                        {item.plan_name || item.description || 'Shorts Top-Up'}
                      </span>
                      <span className="font-bold text-[#D5FF40] tabular-nums shrink-0">
                        ₹{Number(item.amount || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                      <span>{formattedDate}</span>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-semibold border",
                          isSuccess
                            ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                            : "bg-red-500/10 text-red-300 border-red-500/30"
                        )}
                      >
                        {item.status || 'PAID'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-zinc-400 font-mono text-[10px] uppercase">
                    <th className="pb-2.5 pl-1">Date &amp; Time</th>
                    <th className="pb-2.5">Plan / Description</th>
                    <th className="pb-2.5">Transaction ID</th>
                    <th className="pb-2.5">Amount Paid</th>
                    <th className="pb-2.5 pr-1 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {billingHistory.map((item, i) => {
                    const isSuccess = item.status === 'SUCCESS' || item.status === 'PAID';
                    const formattedDate = item.created_at
                      ? new Date(item.created_at).toLocaleString('en-US', {
                          month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'
                        })
                      : 'Recent';

                    return (
                      <tr key={item.id || i} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3 pl-1 text-zinc-400 text-[11px] whitespace-nowrap">{formattedDate}</td>
                        <td className="py-3 font-semibold text-white text-xs">
                          <div className="flex items-center gap-2">
                            <span className={cn("size-2 rounded-full shrink-0", isSuccess ? "bg-emerald-400" : "bg-red-400")} />
                            <span>{item.plan_name || item.description || 'Shorts Top-Up'}</span>
                          </div>
                        </td>
                        <td className="py-3 text-[11px] text-zinc-400">
                          <span className="bg-white/5 border border-white/10 px-2 py-0.5 rounded text-[10px] text-zinc-300 font-mono">
                            {item.transaction_id || '-'}
                          </span>
                        </td>
                        <td className="py-3 text-[#D5FF40] font-bold text-xs tabular-nums">
                          ₹{Number(item.amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 pr-1 text-right">
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-full text-[10px] font-semibold border",
                              isSuccess
                                ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                                : "bg-red-500/10 text-red-300 border-red-500/30"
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
