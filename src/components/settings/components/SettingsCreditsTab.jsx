import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Flame, Gift, ShieldCheck, Sparkles, Zap } from 'lucide-react';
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
    { value: '~164', label: 'UGC Ads' },
    { value: '~164', label: 'Product' },
    { value: '11,500+', label: 'Photos' },
  ],
};

const PACK_THEMES = {
  pack_starter: {
    audience: 'For First-Time Creators & Quick Tests',
    pitch: 'Launch your first viral reel & product shoot in minutes.',
    surface: 'from-[#0D1A2B] via-[#101420] to-[#0B0E16]',
    border: 'border-sky-400/35 hover:border-sky-300/70',
    glow: 'radial-gradient(circle, rgba(56, 189, 248, 0.22) 0%, transparent 70%)',
    pill: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
    priceAccent: 'text-sky-300',
    cta: 'bg-gradient-to-r from-sky-400 to-cyan-300 text-[#061018] hover:brightness-110 shadow-[0_8px_24px_rgba(56,189,248,0.22)]',
  },
  pack_creator: {
    audience: 'For Small Business Owners & Solo Creators',
    pitch: 'Best in market — replace a ₹15,000 ad shoot for just ₹999.',
    surface: 'from-[#19240F] via-[#121810] to-[#0A0E0B]',
    border: 'border-[#D5FF40]/60 hover:border-[#D5FF40] shadow-[0_14px_42px_rgba(213,255,64,0.12)]',
    glow: 'radial-gradient(circle, rgba(213, 255, 64, 0.24) 0%, rgba(0, 255, 135, 0.08) 45%, transparent 72%)',
    pill: 'bg-[#D5FF40] text-[#08090C] border-[#D5FF40]',
    priceAccent: 'text-[#D5FF40]',
    cta: 'bg-gradient-to-r from-[#D5FF40] via-[#E5FF7A] to-[#00FF87] text-[#06090B] hover:brightness-105 shadow-[0_10px_28px_rgba(213,255,64,0.28)]',
  },
  pack_studio: {
    audience: 'For Growing D2C Brands & Daily Reels',
    pitch: 'Unlocks Motion Transfer & Object Swap + 3 days unlimited Lite images.',
    surface: 'from-[#1C1230] via-[#131120] to-[#0B0A14]',
    border: 'border-violet-400/40 hover:border-violet-300/75',
    glow: 'radial-gradient(circle, rgba(167, 139, 250, 0.24) 0%, transparent 70%)',
    pill: 'bg-violet-500/18 text-violet-200 border-violet-400/40',
    priceAccent: 'text-violet-300',
    cta: 'bg-gradient-to-r from-violet-500 to-fuchsia-400 text-white hover:brightness-110 shadow-[0_8px_24px_rgba(139,92,246,0.28)]',
  },
  pack_enterprise: {
    audience: 'For Directors & Multi-Brand Campaigns',
    pitch: 'Unlocks Voice Cloning, AI Dubbing, 4K & MCP + 500 bonus Shorts.',
    surface: 'from-[#0D2129] via-[#0F1720] to-[#0A0E14]',
    border: 'border-cyan-400/40 hover:border-cyan-300/75',
    glow: 'radial-gradient(circle, rgba(34, 211, 238, 0.22) 0%, transparent 70%)',
    pill: 'bg-cyan-500/15 text-cyan-200 border-cyan-400/40',
    priceAccent: 'text-cyan-300',
    cta: 'bg-gradient-to-r from-cyan-400 to-emerald-300 text-[#051217] hover:brightness-110 shadow-[0_8px_24px_rgba(34,211,238,0.22)]',
  },
  pack_agency: {
    audience: 'For Agencies & High-Volume Ad Studios',
    pitch: 'Maximum savings (Save ₹5,000) + 1,500 free bonus Shorts (11,500 total).',
    surface: 'from-[#281A0B] via-[#18130E] to-[#0E0B09]',
    border: 'border-amber-400/45 hover:border-amber-300/80',
    glow: 'radial-gradient(circle, rgba(251, 191, 36, 0.24) 0%, transparent 70%)',
    pill: 'bg-amber-400/20 text-amber-200 border-amber-400/45',
    priceAccent: 'text-amber-300',
    cta: 'bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 text-[#120B03] hover:brightness-105 shadow-[0_8px_26px_rgba(251,191,36,0.28)]',
  },
};

function Pack3DMedallion({ packId }) {
  if (packId === 'pack_starter') {
    return (
      <div className="relative flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-300/30 via-sky-500/20 to-blue-900/40 border border-sky-300/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4),0_8px_18px_rgba(56,189,248,0.25)]">
        <svg viewBox="0 0 32 32" className="size-6 drop-shadow-[0_4px_8px_rgba(56,189,248,0.45)]">
          <defs>
            <linearGradient id="zl3dSky" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="55%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
          </defs>
          <path d="M18 3L7 17h8l-2 12 12-14h-8l1-12z" fill="url(#zl3dSky)" />
        </svg>
      </div>
    );
  }
  if (packId === 'pack_creator') {
    return (
      <div className="relative flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E9FF8A]/35 via-[#D5FF40]/20 to-emerald-900/40 border border-[#D5FF40]/55 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_8px_20px_rgba(213,255,64,0.3)]">
        <svg viewBox="0 0 32 32" className="size-6 drop-shadow-[0_4px_8px_rgba(213,255,64,0.5)]">
          <defs>
            <linearGradient id="zl3dLime" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F7FFE0" />
              <stop offset="50%" stopColor="#D5FF40" />
              <stop offset="100%" stopColor="#00FF87" />
            </linearGradient>
          </defs>
          <path d="M4 23l2.5-12 6 5 3.5-8 3.5 8 6-5L28 23H4z" fill="url(#zl3dLime)" />
          <rect x="5" y="24.5" width="22" height="3" rx="1.5" fill="#D5FF40" opacity="0.85" />
        </svg>
      </div>
    );
  }
  if (packId === 'pack_studio') {
    return (
      <div className="relative flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-300/30 via-violet-500/25 to-indigo-950/50 border border-violet-300/45 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4),0_8px_18px_rgba(139,92,246,0.3)]">
        <svg viewBox="0 0 32 32" className="size-6 drop-shadow-[0_4px_8px_rgba(167,139,250,0.45)]">
          <defs>
            <linearGradient id="zl3dViolet" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F5D0FE" />
              <stop offset="55%" stopColor="#A78BFA" />
              <stop offset="100%" stopColor="#6D28D9" />
            </linearGradient>
          </defs>
          <rect x="4" y="10" width="24" height="16" rx="4" fill="url(#zl3dViolet)" />
          <path d="M13 14.5l7 3.5-7 3.5v-7z" fill="#120B24" />
          <path d="M6 7h20l-2 3H8L6 7z" fill="#DDD6FE" />
        </svg>
      </div>
    );
  }
  if (packId === 'pack_enterprise') {
    return (
      <div className="relative flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-200/30 via-cyan-500/20 to-teal-950/50 border border-cyan-300/45 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4),0_8px_18px_rgba(34,211,238,0.28)]">
        <svg viewBox="0 0 32 32" className="size-6 drop-shadow-[0_4px_8px_rgba(34,211,238,0.45)]">
          <defs>
            <linearGradient id="zl3dCyan" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#CFFAFE" />
              <stop offset="55%" stopColor="#22D3EE" />
              <stop offset="100%" stopColor="#0E7490" />
            </linearGradient>
          </defs>
          <polygon points="16,3 28,10 16,17 4,10" fill="#A5F3FC" />
          <polygon points="4,10 16,17 16,29 4,22" fill="url(#zl3dCyan)" />
          <polygon points="28,10 16,17 16,29 28,22" fill="#0891B2" />
        </svg>
      </div>
    );
  }
  return (
    <div className="relative flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-yellow-200/35 via-amber-500/25 to-orange-950/50 border border-amber-300/50 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_8px_20px_rgba(251,191,36,0.3)]">
      <svg viewBox="0 0 32 32" className="size-6 drop-shadow-[0_4px_8px_rgba(251,191,36,0.5)]">
        <defs>
          <linearGradient id="zl3dGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="50%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
        </defs>
        <polygon points="16,3 26,12 16,29 6,12" fill="url(#zl3dGold)" />
        <polygon points="16,3 26,12 16,15 6,12" fill="#FEF9C3" opacity="0.75" />
      </svg>
    </div>
  );
}

const FREE_STARTER_PLAN = {
  id: 'plan_free',
  name: 'Free Starter',
  credits: 60,
  price: null,
};

const ADMIN_VAULT_PLAN = {
  id: 'plan_admin',
  name: 'Admin Vault',
  credits: 15000,
  price: null,
};

function resolveActivePack(billingHistory = [], currentTier = '', userCredits = 0, isAdmin = false) {
  const successful = (Array.isArray(billingHistory) ? billingHistory : []).filter((b) => {
    const st = String(b?.status || '').toUpperCase();
    return st === 'SUCCESS' || st === 'PAID' || st === 'CAPTURED';
  });

  if (successful.length > 0) {
    const latest = successful[0];
    const label = String(latest.plan_name || latest.description || '').toLowerCase();
    const amt = Number(latest.amount || 0);
    const matchedByName = CREDIT_PACKS.find((p) => label.includes(p.name.toLowerCase()));
    if (matchedByName) return matchedByName;
    const matchedByAmount = CREDIT_PACKS.find((p) => {
      const numericPrice = Number(String(p.price || '').replace(/[^\d]/g, ''));
      return numericPrice > 0 && Math.abs(numericPrice - amt) <= 20;
    });
    if (matchedByAmount) return matchedByAmount;
  }

  const tierLower = String(currentTier || '').toLowerCase();
  const creditsNum = Math.max(0, Number(userCredits) || 0);

  if (isAdmin || tierLower.includes('admin')) {
    return {
      ...ADMIN_VAULT_PLAN,
      credits: Math.max(ADMIN_VAULT_PLAN.credits, creditsNum),
    };
  }

  if (!tierLower || tierLower === 'free') {
    if (creditsNum <= FREE_STARTER_PLAN.credits) {
      return FREE_STARTER_PLAN;
    }
  }

  const matchedByTier = CREDIT_PACKS.find(
    (p) => tierLower.includes(p.name.toLowerCase()) || tierLower.includes(p.id.replace('pack_', ''))
  );
  if (matchedByTier) return matchedByTier;

  // Smart fallback based on current Shorts balance
  for (const p of CREDIT_PACKS) {
    if (creditsNum <= p.credits) return p;
  }
  return CREDIT_PACKS[CREDIT_PACKS.length - 1];
}

function getFuelCapStorageKey(userId) {
  return `zl_shorts_fuel_cap:${userId || 'default'}`;
}

function readStoredFuelCap(userId) {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(getFuelCapStorageKey(userId));
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeStoredFuelCap(userId, cap) {
  if (typeof window === 'undefined') return;
  try {
    if (Number.isFinite(cap) && cap > 0) {
      window.localStorage.setItem(getFuelCapStorageKey(userId), String(Math.round(cap * 100) / 100));
    }
  } catch {
    // Ignore storage errors
  }
}

function computeDynamicFuelMetrics({
  numericCredits,
  activePack,
  userTransactions = [],
  isAdmin = false,
  storedCap = 0,
}) {
  // 1. Inspect real credit transactions (newest -> oldest) back to latest top-up/purchase/grant
  let spentSinceTopUp = 0;
  let refundedSinceTopUp = 0;
  let txTopUpBalanceAfter = 0;

  const txs = Array.isArray(userTransactions) ? userTransactions : [];
  for (const tx of txs) {
    const amt = Number(tx?.amount || 0);
    const label = `${tx?.reason || ''} ${tx?.action_type || ''}`.toLowerCase();
    if (amt < 0) {
      spentSinceTopUp += Math.abs(amt);
    } else if (amt > 0) {
      if (label.includes('refund')) {
        refundedSinceTopUp += amt;
      } else {
        const balAfter = Number(tx?.balance_after || 0);
        if (balAfter > 0) {
          txTopUpBalanceAfter = balAfter;
        }
        break;
      }
    }
  }

  const netUsedFromTx = Math.max(0, Math.round((spentSinceTopUp - refundedSinceTopUp) * 100) / 100);
  const txDerivedCapacity =
    txTopUpBalanceAfter > 0
      ? Math.max(txTopUpBalanceAfter, numericCredits)
      : netUsedFromTx > 0
        ? numericCredits + netUsedFromTx
        : 0;

  // 2. Dynamic baseline: active pack (or 15,000 for Admin Vault), transaction cycle start, or high-water mark
  const basePackCap = Math.max(
    activePack?.credits || 60,
    isAdmin ? ADMIN_VAULT_PLAN.credits : 0
  );

  const packCapacity = Math.max(
    basePackCap,
    txDerivedCapacity,
    storedCap,
    numericCredits,
    1
  );

  const usedShorts = Math.max(0, Math.round((packCapacity - numericCredits) * 100) / 100);
  const remainingPct = Math.min(100, Math.max(0, Math.round((numericCredits / packCapacity) * 100)));

  return {
    packCapacity: Math.round(packCapacity * 100) / 100,
    usedShorts,
    remainingPct,
  };
}

export default function SettingsCreditsTab({
  userCredits = 0,
  currentTier = 'Starter',
  isAdmin = false,
  userId = '',
  handlePurchasePack,
  handleTopUpRenew,
  billingHistory = [],
  userTransactions = [],
}) {
  const corePacks = CREDIT_PACKS.filter((p) => p.tier === 'core');
  const volumePacks = CREDIT_PACKS.filter((p) => p.tier === 'volume');
  const animatedShorts = useCountUp(userCredits, 800);

  const activePack = useMemo(
    () => resolveActivePack(billingHistory, currentTier, userCredits, isAdmin),
    [billingHistory, currentTier, userCredits, isAdmin]
  );

  const numericCredits = Math.max(0, Number(userCredits) || 0);
  const [storedCap, setStoredCap] = useState(() => readStoredFuelCap(userId));

  useEffect(() => {
    const existing = readStoredFuelCap(userId);
    if (numericCredits > existing) {
      writeStoredFuelCap(userId, numericCredits);
      setStoredCap(numericCredits);
    } else {
      setStoredCap(existing);
    }
  }, [userId, numericCredits]);

  const { packCapacity, usedShorts, remainingPct } = useMemo(
    () =>
      computeDynamicFuelMetrics({
        numericCredits,
        activePack,
        userTransactions,
        isAdmin,
        storedCap,
      }),
    [numericCredits, activePack, userTransactions, isAdmin, storedCap]
  );

  const isLowEnergy = remainingPct <= 25;
  const isCriticalEnergy = remainingPct <= 10;

  const scrollToPacks = () => {
    const el = document.getElementById('topup-packs');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (typeof handleTopUpRenew === 'function') {
      handleTopUpRenew();
    }
  };

  const renderPackCard = (pack, idx = 0) => {
    const metrics = COMPACT_METRICS[pack.id] || [];
    const theme = PACK_THEMES[pack.id] || PACK_THEMES.pack_starter;
    const hasUnlimitedLite = pack.deliverables?.some((d) =>
      String(d.value || '').toLowerCase().includes('unlimited')
    );

    return (
      <motion.article
        key={pack.id}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: Math.min(idx * 0.055, 0.28), ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          'relative overflow-hidden flex flex-col justify-between rounded-2xl border bg-gradient-to-br p-5 transition-all duration-200 hover:-translate-y-1',
          theme.surface,
          theme.border
        )}
      >
        {/* Corner ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 size-44 rounded-full opacity-80"
          style={{ background: theme.glow }}
        />
        {/* Sweeping metallic glass sheen on Popular & Agency packs */}
        {(pack.popular || pack.id === 'pack_agency') && (
          <div
            aria-hidden="true"
            className="zl-sheen-sweep pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/[0.08] to-transparent"
          />
        )}

        <div className="relative z-10">
          {/* Top Row: 3D Icon + Name + Offer/Popular Pill */}
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <Pack3DMedallion packId={pack.id} />
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-white tracking-tight truncate">
                  {pack.name}
                </h3>
                <p className="text-[10.5px] font-medium text-neutral-400 truncate">
                  {theme.audience}
                </p>
              </div>
            </div>

            <span
              className={cn(
                'shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase',
                theme.pill
              )}
            >
              {pack.popular && <Flame className="size-3 fill-current" />}
              <span>{pack.popular ? 'Best in Market' : pack.discount}</span>
            </span>
          </div>

          {/* Persuasive Conversion Pitch */}
          <p className="mt-3 text-xs font-medium text-neutral-200/90 leading-relaxed">
            {theme.pitch}
          </p>

          {/* Price + Savings Offer Row */}
          <div className="mt-3.5 flex items-baseline gap-2 flex-wrap">
            <span className="text-3xl font-black text-white tabular-nums tracking-tight">
              {pack.price}
            </span>
            {pack.originalPrice && pack.originalPrice !== pack.price && (
              <span className="font-mono text-sm text-neutral-500 line-through tabular-nums">
                {pack.originalPrice}
              </span>
            )}
            {pack.savings && (
              <span className="rounded-md bg-[#00FF87]/12 border border-[#00FF87]/30 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#00FF87]">
                {pack.savings}
              </span>
            )}
          </div>

          {/* Shorts Count + Validity */}
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={cn('inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums', theme.priceAccent)}>
              <Zap className="size-3.5 fill-current" />
              {pack.credits.toLocaleString('en-IN')} Shorts
            </span>
            <span className="text-xs text-neutral-400">· {pack.validity}</span>
          </div>

          {/* Output Deliverables Matrix */}
          {metrics.length > 0 && (
            <div className="mt-4 grid grid-cols-3 divide-x divide-white/[0.08] rounded-xl border border-white/[0.09] bg-black/35 py-2.5">
              {metrics.map((m) => (
                <div key={m.label} className="flex flex-col items-center px-1.5 text-center">
                  <span className="text-xs font-extrabold text-white tabular-nums sm:text-sm">
                    {m.value}
                  </span>
                  <span className="mt-0.5 text-[10px] text-neutral-400">{m.label}</span>
                </div>
              ))}
            </div>
          )}

          {/* Bonus Badges */}
          {(pack.bonusLabel || hasUnlimitedLite) && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {pack.bonusLabel && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#00FF87]/12 border border-[#00FF87]/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#00FF87]">
                  <Gift className="size-3" />
                  {pack.bonusLabel}
                </span>
              )}
              {hasUnlimitedLite && (
                <span className="rounded-md border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] font-medium text-neutral-200">
                  7d Unlimited Lite Images
                </span>
              )}
            </div>
          )}
        </div>

        {/* High-Conversion CTA */}
        <button
          type="button"
          onClick={() => handlePurchasePack(pack)}
          className={cn(
            'relative z-10 mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
            theme.cta
          )}
        >
          <span>Get {pack.name} · {pack.price}</span>
          <ArrowRight className="size-3.5" />
        </button>
      </motion.article>
    );
  };

  return (
    <div className="space-y-6">
      {/* Animated Plan-Aware Shorts Energy Vault Card (Single Source of Truth + Buy Shorts CTA) */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-2xl border border-[#D5FF40]/30 bg-gradient-to-br from-[#151D12] via-[#11131A] to-[#0B0D14] p-4 sm:p-6 shadow-[0_14px_44px_rgba(0,0,0,0.45)]"
      >
        <div
          aria-hidden="true"
          className="zl-sheen-sweep pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#D5FF40]/[0.09] to-transparent"
        />
        <div
          aria-hidden="true"
          className="zl-orb-breathe pointer-events-none absolute -right-12 -top-12 size-60 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(213, 255, 64, 0.18) 0%, rgba(0, 255, 135, 0.06) 45%, transparent 72%)',
          }}
        />

        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Orbital 3D Energy Core + Active Plan + Live Balance */}
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative flex size-14 sm:size-16 shrink-0 items-center justify-center">
              <div
                aria-hidden="true"
                className="animate-spin-slow absolute inset-0 rounded-full border border-dashed border-[#D5FF40]/45"
              />
              <div
                aria-hidden="true"
                className="zl-ring-reverse absolute inset-1.5 rounded-full border border-[#00FF87]/35 border-t-[#D5FF40] border-r-transparent"
              />
              <div className="relative flex size-9 sm:size-10 items-center justify-center rounded-full bg-[#D5FF40]/15 border border-[#D5FF40]/50 shadow-[0_0_24px_rgba(213,255,64,0.3)]">
                <Zap className="size-4 sm:size-5 fill-[#D5FF40] text-[#D5FF40]" />
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#D5FF40]">
                  Active Plan · {activePack?.name || currentTier}
                </span>
                {activePack?.price && (
                  <span className="rounded-md border border-[#D5FF40]/30 bg-[#D5FF40]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#D5FF40]">
                    {activePack.price} Pack
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
                <span className="text-3xl sm:text-4xl font-black tracking-tight text-white tabular-nums leading-none">
                  {animatedShorts.toLocaleString('en-IN')}
                </span>
                <span className="font-mono text-xs font-bold uppercase text-[#D5FF40]">
                  / {packCapacity.toLocaleString('en-IN')} Shorts
                </span>
              </div>
              <p className="mt-1 text-[11px] sm:text-xs text-[#8E94A6] tabular-nums">
                {usedShorts > 0
                  ? `${usedShorts.toLocaleString('en-IN')} Shorts used from your ${activePack?.name || 'current'} pack.`
                  : `Full ${packCapacity.toLocaleString('en-IN')} Shorts ready for images, reels, and studio edits.`}
              </p>
            </div>
          </div>

          {/* Right: Decreasing Plan Energy Bar + Built-in Buy Shorts CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 lg:w-auto">
            <div className="w-full sm:w-64 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase">
                <span className="inline-flex items-center gap-1 text-neutral-300">
                  <Sparkles className="size-3 text-[#D5FF40]" />
                  <span>Studio Energy</span>
                </span>
                <span
                  className={cn(
                    'font-bold tabular-nums',
                    isCriticalEnergy ? 'text-rose-400' : isLowEnergy ? 'text-amber-300' : 'text-[#00FF87]'
                  )}
                >
                  {remainingPct}% Left
                </span>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08] border border-white/[0.07]">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: numericCredits <= 0 ? 0 : Math.max(0.02, remainingPct / 100) }}
                  transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformOrigin: '0% 50%' }}
                  className={cn(
                    'h-full w-full rounded-full',
                    isCriticalEnergy
                      ? 'bg-gradient-to-r from-rose-500 to-orange-400 shadow-[0_0_12px_rgba(244,63,94,0.5)]'
                      : isLowEnergy
                      ? 'bg-gradient-to-r from-amber-400 to-yellow-300 shadow-[0_0_12px_rgba(251,191,36,0.45)]'
                      : 'bg-gradient-to-r from-[#00FF87] via-[#D5FF40] to-[#E9FF8A] shadow-[0_0_14px_rgba(213,255,64,0.45)]'
                  )}
                />
              </div>

              <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono text-[#8E94A6] tabular-nums">
                <span>{numericCredits.toLocaleString('en-IN')} left</span>
                <span>{usedShorts.toLocaleString('en-IN')} used</span>
              </div>
            </div>

            <button
              type="button"
              onClick={scrollToPacks}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#D5FF40] px-4 py-2.5 text-xs font-extrabold text-[#08090C] shadow-[0_8px_24px_rgba(213,255,64,0.28)] transition-all hover:bg-[#E2FF6A] active:scale-[0.98] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
            >
              <Zap className="size-3.5 fill-current" />
              <span>Buy Shorts</span>
            </button>
          </div>
        </div>
      </motion.section>

      {/* Credit Packs */}
      <section id="topup-packs" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-white sm:text-lg tracking-tight">
              Choose Your Shorts Pack
            </h2>
            <p className="text-[11px] sm:text-xs text-[#8E94A6]">
              One-time packs built for creators, small business owners, and agencies.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00FF87]/25 bg-[#00FF87]/10 px-3 py-1 font-mono text-[10.5px] font-semibold text-[#00FF87]">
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
