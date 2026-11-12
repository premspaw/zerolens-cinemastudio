import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FolderOpen, 
  Sparkles, 
  Zap, 
  ChevronUp, 
  ChevronDown, 
  Film, 
  Layers, 
  Volume2, 
  Coins, 
  CreditCard 
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { CREDIT_PACKS } from '../settingsConstants';

export default function SettingsCreditsTab({
  currentTier,
  setActiveTab,
  setActiveTabGlobal,
  showProductionRates,
  setShowProductionRates,
  expandedPacks,
  togglePack,
  handlePurchasePack,
  billingHistory
}) {
  return (
    <div className="space-y-4 sm:space-y-6 font-['Poppins',sans-serif]">
      {/* Current Subscription Card */}
      <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white/[0.03] to-[#0a0a12] border border-white/[0.08] backdrop-blur-xl space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-white/[0.08] pb-3 sm:pb-4">
          <div>
            <span className="text-[9px] sm:text-[10px] font-mono text-[#D5FF40] font-extrabold uppercase tracking-widest block mb-0.5">
              ACTIVE MEMBERSHIP
            </span>
            <h3 className="text-base sm:text-xl font-black uppercase text-white tracking-tight flex items-center gap-2 flex-wrap">
              <span>{currentTier} Creator Tier</span>
              <span className="text-[9px] sm:text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold">
                Active · No Recurring Bill
              </span>
            </h3>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('assets')}
              className="px-3 sm:px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white text-[11px] sm:text-xs font-black uppercase tracking-wider border border-white/15 transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
            >
              <FolderOpen size={12} className="text-[#D5FF40]" />
              <span>Assets & History</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTabGlobal('pricing')}
              className="px-3.5 sm:px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white text-[11px] sm:text-xs font-black uppercase tracking-wider border border-white/15 transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
            >
              <Sparkles size={12} className="text-[#D5FF40]" />
              <span>Upgrade Plan</span>
            </button>
          </div>
        </div>

        {/* Model Costs Breakdown Matrix - Collapsible Accordion Dropdown */}
        <div className="rounded-xl border border-white/10 bg-black/40 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowProductionRates(prev => !prev)}
            className="w-full p-2.5 sm:p-3 flex items-center justify-between hover:bg-white/[0.04] transition-colors cursor-pointer text-left"
          >
            <span className="text-[10px] font-black uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
              <Zap size={12} className="text-[#D5FF40]" />
              <span>Current Production Rates per Generation</span>
            </span>
            <div className="flex items-center gap-1.5 text-zinc-400 text-[10px] font-mono">
              <span>{showProductionRates ? 'Hide' : 'View Rates'}</span>
              {showProductionRates ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </div>
          </button>
          <AnimatePresence>
            {showProductionRates && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden border-t border-white/5 p-2.5 pt-2"
              >
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-black/50 border border-white/5 space-y-0.5">
                    <span className="text-[10px] font-bold text-[#C0C2B8] flex items-center gap-1">
                      <Zap size={11} className="text-[#D5FF40]" /> Omni Flash Video
                    </span>
                    <p className="text-xs font-black text-white font-mono">5 cr / sec (4s = 20⚡)</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-black/50 border border-white/5 space-y-0.5">
                    <span className="text-[10px] font-bold text-[#C0C2B8] flex items-center gap-1">
                      <Film size={11} className="text-cyan-400" /> Kling Motion Driver
                    </span>
                    <p className="text-xs font-black text-white font-mono">7 cr / sec (5s = 35⚡)</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-black/50 border border-white/5 space-y-0.5">
                    <span className="text-[10px] font-bold text-[#C0C2B8] flex items-center gap-1">
                      <Layers size={11} className="text-purple-400" /> 4K AI Upscaler
                    </span>
                    <p className="text-xs font-black text-white font-mono">2 cr / upscale</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-black/50 border border-white/5 space-y-0.5">
                    <span className="text-[10px] font-bold text-[#C0C2B8] flex items-center gap-1">
                      <Volume2 size={11} className="text-emerald-400" /> Neural Speech
                    </span>
                    <p className="text-xs font-black text-white font-mono">Included Free</p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Credit Top-Up Pack Showcase */}
      <div id="topup-packs" className="space-y-3 pt-2">
        <div>
          <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
            <Coins className="w-4 h-4 text-[#D5FF40]" />
            <span>Instant Credit Top-Up Packs (One-Time)</span>
          </h3>
          <p className="text-xs text-[#C0C2B8] font-mono mt-0.5">
            Top up credits instantly without recurring monthly lock-ins. Credits never expire.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 sm:gap-4">
          {CREDIT_PACKS.map((pack) => {
            const isExpanded = !!expandedPacks[pack.id];
            return (
              <div
                key={pack.id}
                className={cn(
                  "relative rounded-2xl sm:rounded-3xl p-4 sm:p-5 border flex flex-col justify-between transition-all bg-gradient-to-b shadow-xl overflow-hidden group hover:scale-[1.02]",
                  pack.color,
                  pack.borderColor
                )}
              >
                {pack.popular && (
                  <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-[#D5FF40] text-black text-[8px] font-black uppercase tracking-widest shadow-md">
                    {pack.badge}
                  </div>
                )}
                {!pack.popular && (
                  <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-white/10 text-white text-[8px] font-mono font-bold uppercase tracking-wider border border-white/10">
                    {pack.badge}
                  </div>
                )}

                <div className="space-y-2.5 pt-2">
                  <div>
                    <span className="text-xs font-bold text-zinc-300 block">{pack.name}</span>
                    <div className="flex items-baseline gap-2 mt-1 flex-wrap">
                      <span className="text-2xl sm:text-3xl font-black italic tracking-tight text-white">{pack.price}</span>
                      {pack.originalPrice && pack.originalPrice !== pack.price && (
                        <span className="text-xs sm:text-sm text-zinc-500 line-through font-mono font-medium">
                          {pack.originalPrice}
                        </span>
                      )}
                      {pack.discount && (
                        <span className="text-[8.5px] font-black uppercase text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 rounded-full">
                          {pack.discount}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="border-y border-white/10 py-2 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#D5FF40]/10 border border-[#D5FF40]/25 text-[#D5FF40] font-black text-xs sm:text-sm">
                        <Zap size={11} className="fill-current" />
                        <span>{pack.credits.toLocaleString()} Shorts</span>
                      </div>
                      <span className="text-[10px] font-mono font-bold text-zinc-400">{pack.perCredit}</span>
                    </div>

                    {pack.savings && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-mono font-extrabold text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 rounded-md">
                          {pack.savings}
                        </span>
                      </div>
                    )}
                  </div>

                  {pack.description && (
                    <p className="text-[10.5px] text-[#C0C2B8] leading-relaxed">
                      {pack.description}
                    </p>
                  )}

                  {pack.deliverables && (
                    <div className="space-y-1 pt-1">
                      {pack.deliverables.slice(0, isExpanded ? undefined : 3).map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between text-[10px] text-zinc-400">
                          <span className="flex items-center gap-1 min-w-0 font-medium truncate">
                            <span>{item.icon}</span>
                            <span className="truncate">{item.label}</span>
                          </span>
                          <span className={cn(
                            "font-bold shrink-0 text-[9px] uppercase",
                            item.highlight ? "text-[#D5FF40] font-black" : "text-white"
                          )}>
                            {item.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3">
                  <button
                    type="button"
                    onClick={() => handlePurchasePack(pack)}
                    className={cn(
                      "w-full py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95",
                      pack.buttonClass
                    )}
                  >
                    <Zap size={13} className="fill-current" />
                    <span>Get {pack.credits.toLocaleString()}⚡</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Billing & Transaction Records */}
      <div className="p-5 rounded-3xl bg-black/40 border border-white/[0.08] backdrop-blur-xl space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
              <CreditCard size={14} className="text-[#D5FF40]" />
              <span>Recent Billing & Credit Receipts</span>
            </h4>
            <span className="text-[10px] font-mono text-[#C0C2B8]/70">Official Razorpay payment receipts & order history</span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className="text-[10px] font-mono text-[#D5FF40] hover:underline flex items-center gap-1 self-start sm:self-auto cursor-pointer"
          >
            <span>View Shorts Usage Ledger</span>
            <span>→</span>
          </button>
        </div>

        {billingHistory.length === 0 ? (
          <div className="py-6 text-center text-xs text-zinc-500 font-mono bg-white/[0.01] rounded-2xl border border-dashed border-white/5">
            No recent billing charges recorded for this account.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-zinc-400 font-mono text-[10px] uppercase">
                  <th className="pb-2.5 pl-1">Date & Time</th>
                  <th className="pb-2.5">Plan / Description</th>
                  <th className="pb-2.5">Transaction ID</th>
                  <th className="pb-2.5">Amount Paid</th>
                  <th className="pb-2.5 pr-1 text-right">Payment Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono">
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
                      <td className="py-3 font-sans font-bold text-white text-xs">
                        <div className="flex items-center gap-2">
                          <span className={cn("w-2 h-2 rounded-full shrink-0", isSuccess ? "bg-emerald-400" : "bg-red-400")} />
                          <span>{item.plan_name || item.description || 'Shorts Top-Up'}</span>
                        </div>
                      </td>
                      <td className="py-3 text-[11px] text-zinc-400">
                        <span className="bg-white/5 border border-white/10 px-2 py-0.5 rounded text-[10px] text-zinc-300 font-mono">
                          {item.transaction_id || '—'}
                        </span>
                      </td>
                      <td className="py-3 text-[#D5FF40] font-black text-xs">
                        ₹{Number(item.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 pr-1 text-right">
                        <span className={cn(
                          "px-2 py-0.5 rounded-full text-[9px] font-bold border",
                          isSuccess
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                            : "bg-red-500/10 text-red-400 border-red-500/30"
                        )}>
                          {item.status || 'PAID'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

