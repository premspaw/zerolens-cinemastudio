import React from "react";
import { Coins, RotateCcw, AlertTriangle, X } from "lucide-react";

export interface CreditNotificationState {
  id: number;
  isOpen: boolean;
  type: "spent" | "refunded" | "error";
  amount: number;
  balance?: number;
  reason: string;
  message?: string;
}

export interface StudioCreditNotificationProps {
  notification: CreditNotificationState | null;
  onClose: () => void;
}

export default function StudioCreditNotification({
  notification,
  onClose,
}: StudioCreditNotificationProps) {
  if (!notification?.isOpen) return null;

  const isRefund = notification.type === "refunded";
  const isError = notification.type === "error";

  const borderColor = isError
    ? "border-rose-500/70"
    : isRefund
    ? "border-emerald-400/70"
    : "border-[#D5FF40]/75";

  const badgeText = isError
    ? "LOW SHORTS BALANCE"
    : isRefund
    ? "SHORTS REFUNDED"
    : "SHORTS DEDUCTED";

  const badgeTone = isError
    ? "text-rose-300"
    : isRefund
    ? "text-emerald-300"
    : "text-[#D5FF40]";

  const deltaLabel = isError
    ? `${notification.amount} Shorts required`
    : isRefund
    ? `+${notification.amount} Shorts`
    : `-${notification.amount} Shorts`;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-[calc(env(safe-area-inset-top,0px)+54px)] inset-x-3 sm:left-auto sm:right-4 sm:w-80 lg:top-4 lg:right-4 z-[99998] bg-[#14161D]/95 backdrop-blur-xl text-white border ${borderColor} rounded-2xl p-3.5 shadow-[0_14px_40px_rgba(0,0,0,0.75)] flex items-start gap-3 transition-all`}
    >
      <div
        className={`w-8 h-8 rounded-xl shrink-0 grid place-items-center ${
          isError
            ? "bg-rose-500/15 text-rose-300"
            : isRefund
            ? "bg-emerald-500/15 text-emerald-300"
            : "bg-[#D5FF40]/15 text-[#D5FF40]"
        }`}
      >
        {isError ? (
          <AlertTriangle size={16} />
        ) : isRefund ? (
          <RotateCcw size={15} />
        ) : (
          <Coins size={16} />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className={`mono text-[9.5px] font-bold tracking-wider uppercase ${badgeTone}`}>
            {badgeText}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Dismiss credits notification"
            className="w-5 h-5 rounded-full hover:bg-white/10 grid place-items-center text-white/60 hover:text-white transition cursor-pointer shrink-0"
          >
            <X size={12} />
          </button>
        </div>

        <div className="mt-0.5 flex items-baseline gap-2 flex-wrap">
          <span className="text-[13px] font-bold text-white">{deltaLabel}</span>
          <span className="text-[11px] text-[#C0C2B8] truncate">{notification.reason}</span>
        </div>

        <div className="mt-1 flex items-center gap-2 mono text-[10px] text-[#949EBA]">
          {typeof notification.balance === "number" && (
            <span>
              Balance: <strong className="text-white">{notification.balance.toFixed(0)} Shorts</strong>
            </span>
          )}
          {notification.message && (
            <span className="truncate text-[#C0C2B8]">• {notification.message}</span>
          )}
        </div>
      </div>
    </div>
  );
}

