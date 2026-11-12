import React from 'react';
import { Clock, RefreshCw, Loader2 } from 'lucide-react';
import { cn } from '../../../lib/utils';

export default function SettingsHistoryTab({
  fetchUserTransactions,
  loadingTransactions,
  userTransactions
}) {
  return (
    <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-black/40 border border-white/[0.08] backdrop-blur-xl space-y-5 font-['Poppins',sans-serif]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-mono text-[#D5FF40] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full bg-[#D5FF40]/10 border border-[#D5FF40]/30">
              Live Ledger
            </span>
            <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold">
              Verified
            </span>
          </div>
          <h3 className="text-base sm:text-xl font-black uppercase text-white tracking-tight flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#D5FF40]" />
            <span>Credit Usage &amp; Transaction History</span>
          </h3>
          <p className="text-xs text-[#C0C2B8] mt-1 max-w-2xl leading-relaxed">
            Real-time chronological log of all Shorts debited for video and image generations, along with credited refunds.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchUserTransactions}
          disabled={loadingTransactions}
          className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white border border-white/10 transition-all text-xs font-bold flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={cn("w-3.5 h-3.5", loadingTransactions && "animate-spin text-[#D5FF40]")} />
          <span>Refresh Logs</span>
        </button>
      </div>

      {loadingTransactions ? (
        <div className="p-12 flex flex-col items-center justify-center gap-3 text-zinc-500">
          <Loader2 className="w-8 h-8 animate-spin text-[#D5FF40]" />
          <span className="text-xs font-mono uppercase tracking-wider">Loading your transaction records...</span>
        </div>
      ) : userTransactions.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white/[0.02] border border-white/5 text-center space-y-2">
          <Clock className="w-10 h-10 text-zinc-600 mx-auto" />
          <p className="text-sm font-bold text-white">No transactions recorded yet</p>
          <p className="text-xs text-[#C0C2B8]/60">Your AI video and image generations will appear here in real-time.</p>
        </div>
      ) : (
        <div className="space-y-2 overflow-x-auto">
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
                        <span className={cn(
                          "w-2 h-2 rounded-full shrink-0",
                          isCredit ? "bg-emerald-400" : "bg-red-400"
                        )} />
                        <span className="truncate max-w-xs">{tx.reason || tx.action_type || 'Shorts Transaction'}</span>
                      </div>
                    </td>
                    <td className="py-3 text-[10px] text-zinc-500 font-mono">
                      {tx.id ? `${String(tx.id).slice(0, 8)}...` : '—'}
                    </td>
                    <td className="py-3 font-mono font-black text-xs">
                      <span className={cn(
                        "px-2 py-0.5 rounded",
                        isCredit ? "text-emerald-400 bg-emerald-500/10" : "text-zinc-200 bg-white/5"
                      )}>
                        {isCredit ? `+${tx.amount}` : `${tx.amount}`}⚡
                      </span>
                    </td>
                    <td className="py-3 pr-2 text-right">
                      <span className={cn(
                        "px-2 py-0.5 rounded-full text-[9px] font-bold border",
                        isCredit
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                          : "bg-white/5 text-zinc-300 border-white/10"
                      )}>
                        {isCredit ? 'Refund / Bonus' : 'Debited'}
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
  );
}

