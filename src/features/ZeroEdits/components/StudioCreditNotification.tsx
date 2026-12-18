import React from "react";
import { createPortal } from "react-dom";
import { RotateCcw, AlertTriangle, X } from "lucide-react";
import CoinIcon from "../../../components/common/CoinIcon";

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
    ? "border-rose-500/55"
    : isRefund
    ? "border-[#00FF87]/55"
    : "border-[#D5FF40]/55";

  const badgeText = isError ? "LOW" : isRefund ? "REFUND" : "COINS";

  const badgePillClass = isError
    ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
    : isRefund
    ? "border-[#00FF87]/40 bg-[#00FF87]/15 text-[#00FF87]"
    : "border-amber-400/40 bg-amber-400/15 text-amber-300";

  const deltaLabel = isError
    ? `${notification.amount} req`
    : isRefund
    ? `+${notification.amount}`
    : `-${notification.amount}`;

  const pillNode = (
    <div className="fixed top-[calc(env(safe-area-inset-top,0px)+10px)] inset-x-0 z-[100015] flex justify-center sm:justify-end px-3 sm:px-4 pointer-events-none">
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-auto inline-flex items-center gap-2 max-w-[min(92vw,340px)] bg-[#0E1119]/95 backdrop-blur-xl text-white border ${borderColor} rounded-full px-2.5 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.72)] transition-all`}
      >
        <div
          className={`w-5 h-5 rounded-full shrink-0 grid place-items-center ${
            isError
              ? "bg-rose-500/15 text-rose-300"
              : isRefund
              ? "bg-[#00FF87]/15 text-[#00FF87]"
              : "bg-[#D5FF40]/15 text-[#D5FF40]"
          }`}
        >
          {isError ? (
            <AlertTriangle size={11} />
          ) : isRefund ? (
            <RotateCcw size={11} />
          ) : (
            <CoinIcon size={14} />
          )}
        </div>

        <span
          className={`mono text-[8.5px] font-extrabold tracking-wider uppercase px-1.5 py-0.5 rounded-full border shrink-0 leading-none ${badgePillClass}`}
        >
          {badgeText}
        </span>

        <span className="text-[11px] font-extrabold text-white shrink-0">{deltaLabel}</span>

        <span className="text-[10.5px] text-[#C0C2B8] truncate max-w-[125px]">
          {notification.reason}
        </span>

        {typeof notification.balance === "number" && (
          <span className="mono text-[9.5px] text-amber-300/90 shrink-0 inline-flex items-center gap-1">
            · {Number(notification.balance.toFixed(2))} <CoinIcon size={11} />
          </span>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss credits notification"
          className="w-4 h-4 rounded-full hover:bg-white/10 grid place-items-center text-white/50 hover:text-white transition cursor-pointer shrink-0"
        >
          <X size={10} />
        </button>
      </div>
    </div>
  );

  if (typeof document !== "undefined" && document.body) {
    return createPortal(pillNode, document.body);
  }
  return pillNode;
}

