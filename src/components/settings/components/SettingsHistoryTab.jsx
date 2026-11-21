import React from 'react';
import { RefreshCw, Loader2 } from 'lucide-react';
import { cn } from '../../../lib/utils';

const classifyTx = (tx) => {
  const amt = Number(tx?.amount || 0);
  const label = `${tx?.reason || ''} ${tx?.action_type || ''}`.toLowerCase();
  if (amt > 0) {
    if (label.includes('refund')) {
      return { kind: 'refund', badge: 'Refunded', badgeClass: 'bg-[#00FF87]/10 text-[#00FF87]', amtClass: 'text-[#00FF87]' };
    }
    if (label.includes('payment') || label.includes('razorpay') || label.includes('purchase') || label.includes('topup') || label.includes('grant')) {
      return { kind: 'topup', badge: 'Top-Up', badgeClass: 'bg-[#D5FF40]/10 text-[#D5FF40]', amtClass: 'text-[#D5FF40]' };
    }
    return { kind: 'bonus', badge: 'Credited', badgeClass: 'bg-[#00FF87]/10 text-[#00FF87]', amtClass: 'text-[#00FF87]' };
  }
  return { kind: 'debit', badge: 'Used', badgeClass: 'bg-white/[0.06] text-[#B5BAC9]', amtClass: 'text-white' };
};

export default function SettingsHistoryTab({
  fetchUserTransactions,
  loadingTransactions,
  userTransactions,
}) {
  const totals = (userTransactions || []).reduce(
    (acc, tx) => {
      const amt = Number(tx?.amount || 0);
      if (amt < 0) acc.spent += Math.abs(amt);
      else if (classifyTx(tx).kind === 'refund') acc.refunded += amt;
      else acc.added += amt;
      return acc;
    },
    { spent: 0, refunded: 0, added: 0 }
  );

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#11131A] p-4 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-white">Usage History</h2>
        <button
          type="button"
          onClick={fetchUserTransactions}
          disabled={loadingTransactions}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#181C26] px-3 py-1.5 text-xs font-semibold text-[#C8CDDA] transition-colors hover:text-white cursor-pointer"
        >
          <RefreshCw className={cn('size-3.5', loadingTransactions && 'animate-spin text-[#D5FF40]')} />
          <span>Refresh</span>
        </button>
      </div>

      {!loadingTransactions && userTransactions.length > 0 && (
        <div className="grid grid-cols-3 divide-x divide-white/[0.08] rounded-xl border border-white/[0.08] bg-[#0B0D12] py-3">
          <div className="px-3 text-center">
            <p className="font-mono text-[10px] uppercase text-[#8E94A6]">Spent</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-white tabular-nums">{totals.spent}</p>
          </div>
          <div className="px-3 text-center">
            <p className="font-mono text-[10px] uppercase text-[#8E94A6]">Refunded</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-[#00FF87] tabular-nums">+{totals.refunded}</p>
          </div>
          <div className="px-3 text-center">
            <p className="font-mono text-[10px] uppercase text-[#8E94A6]">Added</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-[#D5FF40] tabular-nums">+{totals.added}</p>
          </div>
        </div>
      )}

      {loadingTransactions ? (
        <div className="flex items-center justify-center py-10">
          <Loader2 className="size-6 animate-spin text-[#D5FF40]" />
        </div>
      ) : userTransactions.length === 0 ? (
        <p className="rounded-xl border border-white/[0.06] bg-[#0B0D12] py-8 text-center text-xs text-[#7E8496]">
          No usage history yet.
        </p>
      ) : (
        <>
          <div className="space-y-2 md:hidden">
            {userTransactions.map((tx, idx) => {
              const isCredit = Number(tx.amount) > 0;
              const meta = classifyTx(tx);
              const dateStr = tx.created_at
                ? new Date(tx.created_at).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'Recent';

              return (
                <div
                  key={tx.id || idx}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#0B0D12] p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      {tx.reason && tx.reason !== 'claimed'
                        ? `${tx.action_type || 'Shorts'} · ${tx.reason}`
                        : tx.action_type || tx.reason || 'Shorts'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#8E94A6]">{dateStr}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={cn('font-mono text-xs font-bold tabular-nums', meta.amtClass)}>
                      {isCredit ? `+${tx.amount}` : tx.amount}
                    </p>
                    <span className={cn('inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold', meta.badgeClass)}>
                      {meta.badge}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] font-mono text-[10px] uppercase text-[#8E94A6]">
                  <th className="pb-2.5">Time</th>
                  <th className="pb-2.5">Activity</th>
                  <th className="pb-2.5">Amount</th>
                  <th className="pb-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {userTransactions.map((tx, idx) => {
                  const isCredit = Number(tx.amount) > 0;
                  const meta = classifyTx(tx);
                  const dateStr = tx.created_at
                    ? new Date(tx.created_at).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'Recent';

                  return (
                    <tr key={tx.id || idx}>
                      <td className="py-3 text-[#8E94A6] whitespace-nowrap">{dateStr}</td>
                      <td className="py-3 font-semibold text-white">
                        {tx.reason && tx.reason !== 'claimed'
                          ? `${tx.action_type || 'Shorts'} · ${tx.reason}`
                          : tx.action_type || tx.reason || 'Shorts'}
                      </td>
                      <td className={cn('py-3 font-mono font-bold tabular-nums', meta.amtClass)}>
                        {isCredit ? `+${tx.amount}` : tx.amount} Shorts
                      </td>
                      <td className="py-3 text-right">
                        <span className={cn('rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold', meta.badgeClass)}>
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
