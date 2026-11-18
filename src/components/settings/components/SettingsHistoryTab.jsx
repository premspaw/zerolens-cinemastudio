import React from 'react';
import { Clock, RefreshCw, Loader2 } from 'lucide-react';
import { cn } from '../../../lib/utils';

const classifyTx = (tx) => {
  const amt = Number(tx?.amount || 0);
  const label = `${tx?.reason || ''} ${tx?.action_type || ''}`.toLowerCase();
  if (amt > 0) {
    if (label.includes('refund')) {
      return { kind: 'refund', badge: 'Refunded', badgeClass: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30', amtClass: 'text-emerald-400 bg-emerald-500/10', dotClass: 'bg-emerald-400' };
    }
    if (label.includes('payment') || label.includes('razorpay') || label.includes('purchase') || label.includes('topup') || label.includes('grant')) {
      return { kind: 'topup', badge: 'Top-Up', badgeClass: 'bg-[#D5FF40]/10 text-[#D5FF40] border-[#D5FF40]/30', amtClass: 'text-[#D5FF40] bg-[#D5FF40]/10', dotClass: 'bg-[#D5FF40]' };
    }
    return { kind: 'bonus', badge: 'Credited', badgeClass: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30', amtClass: 'text-emerald-400 bg-emerald-500/10', dotClass: 'bg-emerald-400' };
  }
  return { kind: 'debit', badge: 'Debited', badgeClass: 'bg-white/5 text-zinc-300 border-white/10', amtClass: 'text-zinc-200 bg-white/5', dotClass: 'bg-red-400' };
};

export default function SettingsHistoryTab({
  fetchUserTransactions,
  loadingTransactions,
  userTransactions
}) {
  const totals = (userTransactions || []).reduce((acc, tx) => {
    const amt = Number(tx?.amount || 0);
    if (amt < 0) acc.spent += Math.abs(amt);
    else if (classifyTx(tx).kind === 'refund') acc.refunded += amt;
    else acc.added += amt;
    return acc;
  }, { spent: 0, refunded: 0, added: 0 });

  return (
    <div className="p-4 sm:p-6 rounded-2xl bg-[#11131A] border border-white/10 space-y-4 font-['Poppins',sans-serif]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Clock className="size-4 text-[#D5FF40]" />
            <span>Credit Usage &amp; History</span>
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5 max-w-2xl leading-relaxed">
            Verified Shorts ledger across all studios — debits, automatic failure refunds, and top-ups.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchUserTransactions}
          disabled={loadingTransactions}
          className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white border border-white/10 transition-colors text-xs font-semibold flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={cn("size-3.5", loadingTransactions && "animate-spin text-[#D5FF40]")} />
          <span>Refresh</span>
        </button>
      </div>

      {!loadingTransactions && userTransactions.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="p-3 rounded-xl bg-[#0B0D13] border border-white/[0.07]">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">Recent Spent</div>
            <div className="text-sm sm:text-base font-bold font-mono text-white mt-0.5 tabular-nums">{totals.spent}⚡</div>
          </div>
          <div className="p-3 rounded-xl bg-[#0B0D13] border border-white/[0.07]">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">Refunded</div>
            <div className="text-sm sm:text-base font-bold font-mono text-emerald-400 mt-0.5 tabular-nums">+{totals.refunded}⚡</div>
          </div>
          <div className="p-3 rounded-xl bg-[#0B0D13] border border-white/[0.07]">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">Added / Top-Up</div>
            <div className="text-sm sm:text-base font-bold font-mono text-[#D5FF40] mt-0.5 tabular-nums">+{totals.added}⚡</div>
          </div>
        </div>
      )}

      {loadingTransactions ? (
        <div className="p-10 flex flex-col items-center justify-center gap-3 text-zinc-400">
          <Loader2 className="size-7 animate-spin text-[#D5FF40]" />
          <span className="text-xs font-medium">Loading usage history</span>
        </div>
      ) : userTransactions.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#0B0D13] border border-white/[0.07] text-center space-y-2">
          <Clock className="size-8 text-zinc-600 mx-auto" />
          <p className="text-sm font-semibold text-white">No transactions recorded yet</p>
          <p className="text-xs text-zinc-400">Your AI video and image generations will appear here.</p>
        </div>
      ) : (
        <>
          {/* Mobile card list (clean, no horizontal table scroll) */}
          <div className="space-y-2 md:hidden">
            {userTransactions.map((tx, idx) => {
              const isCredit = Number(tx.amount) > 0;
              const meta = classifyTx(tx);
              const dateStr = tx.created_at
                ? new Date(tx.created_at).toLocaleString('en-US', {
                    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                  })
                : 'Recent';

              return (
                <div key={tx.id || idx} className="p-3 rounded-xl bg-[#0B0D13] border border-white/[0.07] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">
                      {tx.reason && tx.reason !== 'claimed' ? `${tx.action_type || 'Transaction'} · ${tx.reason}` : (tx.action_type || tx.reason || 'Shorts Transaction')}
                    </span>
                    <span className={cn(
                      "px-2 py-0.5 rounded font-mono text-xs font-bold shrink-0 tabular-nums",
                      meta.amtClass
                    )}>
                      {isCredit ? `+${tx.amount}` : `${tx.amount}`}⚡
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>{dateStr}</span>
                    <span className={cn("px-2 py-0.5 rounded-full text-[9px] font-bold border", meta.badgeClass)}>
                      {meta.badge}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block space-y-2 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-zinc-400 font-mono text-[10px] uppercase">
                <th className="pb-3 pl-2">Time</th>
                <th className="pb-3">Action / Feature</th>
                <th className="pb-3">Transaction ID</th>
                <th className="pb-3">Amount</th>
                <th className="pb-3 pr-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono">
              {userTransactions.map((tx, idx) => {
                const isCredit = Number(tx.amount) > 0;
                const meta = classifyTx(tx);
                const dateStr = tx.created_at
                  ? new Date(tx.created_at).toLocaleString('en-US', {
                    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                  })
                  : 'Recent';

                return (
                  <tr key={tx.id || idx} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3 pl-2 text-zinc-400 text-[11px] whitespace-nowrap">
                      {dateStr}
                    </td>
                    <td className="py-3 font-sans font-bold text-white text-xs">
                      <div className="flex items-center gap-2">
                        <span className={cn("w-2 h-2 rounded-full shrink-0", meta.dotClass)} />
                        <span className="truncate max-w-xs">
                          {tx.reason && tx.reason !== 'claimed' ? `${tx.action_type || 'Transaction'} · ${tx.reason}` : (tx.action_type || tx.reason || 'Shorts Transaction')}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 text-[10px] text-zinc-500 font-mono">
                      {tx.id ? `${String(tx.id).slice(0, 8)}...` : '—'}
                    </td>
                    <td className="py-3 font-mono font-black text-xs">
                      <span className={cn("px-2 py-0.5 rounded", meta.amtClass)}>
                        {isCredit ? `+${tx.amount}` : `${tx.amount}`}⚡
                      </span>
                    </td>
                    <td className="py-3 pr-2 text-right">
                      <span className={cn("px-2 py-0.5 rounded-full text-[9px] font-bold border", meta.badgeClass)}>
                        {meta.badge}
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
    </div>
  );
}

