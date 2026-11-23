import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Flame,
  Gift,
  Lock,
  Minus,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Zap,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store';
import { useShorts } from '../../hooks/useShorts';
import { openRazorpayCheckout } from '../../utils/paymentCheckout';

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const PROMO_TIMER_KEY = 'zerolens_pricing_promo_end_v1';

function getOrResetThreeDayEnd() {
  try {
    const saved = Number(localStorage.getItem(PROMO_TIMER_KEY));
    if (Number.isFinite(saved) && saved > Date.now() + 1000) {
      return saved;
    }
    const nextEnd = Date.now() + THREE_DAYS_MS;
    localStorage.setItem(PROMO_TIMER_KEY, String(nextEnd));
    return nextEnd;
  } catch {
    return Date.now() + THREE_DAYS_MS;
  }
}

function useThreeDayCountdown() {
  const [endAt, setEndAt] = useState(() => getOrResetThreeDayEnd());
  const [remainingMs, setRemainingMs] = useState(() => Math.max(0, getOrResetThreeDayEnd() - Date.now()));

  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      let target = endAt;
      if (now >= target) {
        target = now + THREE_DAYS_MS;
        try {
          localStorage.setItem(PROMO_TIMER_KEY, String(target));
        } catch {}
        setEndAt(target);
      }
      setRemainingMs(Math.max(0, target - now));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endAt]);

  const totalSec = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');

  return { days: pad(days), hours: pad(hours), minutes: pad(minutes), seconds: pad(seconds) };
}

const CORE_PACKS = [
  {
    id: 'pack_starter',
    name: 'Starter',
    tagline: 'Quick start for testing reels, scripts, and AI photos.',
    price: 299,
    originalPrice: 500,
    discount: '40% Off',
    credits: 300,
    bonus: null,
    validity: '3 Months Validity',
    popular: false,
    cta: 'Get 300 Shorts',
    link: 'https://rzp.io/rzp/57B8aajk',
    metrics: [
      { value: '4–6', label: 'UGC Ads' },
      { value: '4–5', label: 'Product Ads' },
      { value: '300+', label: 'AI Photos' },
    ],
    highlights: [
      'AI Reel Editor & automatic short edits',
      'Instagram script writing & teleprompter',
      'Gemini Omni Flash & 4K AI Photo Studio',
      '1 concurrent studio job',
    ],
    allFeatures: [
      'Preloaded 9:16 viral templates',
      'Instagram reel edits & karaoke captions',
      'Standard text-to-speech voiceovers',
      'Standard support',
    ],
  },
  {
    id: 'pack_creator',
    name: 'Creator Pro',
    tagline: 'Balanced fuel for weekly content creators and D2C brands.',
    price: 999,
    originalPrice: 1499,
    discount: '33% Off',
    credits: 1000,
    bonus: null,
    validity: '6 Months Validity',
    popular: false,
    cta: 'Get 1,000 Shorts',
    link: 'https://rzp.io/rzp/7QeXsmHJ',
    metrics: [
      { value: '~14', label: 'UGC Ads' },
      { value: '~14', label: 'Product Ads' },
      { value: '1,000+', label: 'AI Photos' },
    ],
    highlights: [
      'Everything in Starter with 6-month validity',
      'Seedance 2.5 Keyframe & Motion Control',
      'UGC Video Ads & AI Marketing Product Shoots',
      '2 concurrent studio jobs',
    ],
    allFeatures: [
      'Flare 2.6, Sunburst 2.6 & NB2 photo generation',
      'Preloaded viral templates ready to recreate',
      'Reference board for consistent styling',
      'Priority email support',
    ],
  },
  {
    id: 'pack_studio',
    name: 'Studio Master',
    tagline: 'Most popular pack — every AI video, 3D, influencer & remix tool unlocked.',
    price: 2499,
    originalPrice: 3499,
    discount: '29% Off',
    credits: 2600,
    bonus: '+100 Bonus Shorts',
    validity: '1 Year Validity',
    popular: true,
    cta: 'Get 2,600 Shorts',
    link: 'https://rzp.io/rzp/hqAHDjU',
    metrics: [
      { value: '~37', label: 'UGC Ads' },
      { value: '~37', label: 'Product Ads' },
      { value: '2,600+', label: 'AI Photos' },
    ],
    highlights: [
      'All AI Video, 3D Animator & Influencer tools unlocked',
      'Remix Studio (Genjutsu), Object Swap & Motion Control',
      'Seedance 2.5 Keyframe, Omni Flash & Voice Cloning',
      '3 concurrent studio jobs + priority support',
    ],
    allFeatures: [
      'Unlimited Nano Banana Lite images for 3 days',
      '3D motion, clay & anime reel animator',
      'Commercial ads, UGC stitch & AI marketing studio',
      'Instagram reel edits, scripts & sound FX',
      'Priority support',
    ],
  },
];

const SCALE_PACKS = [
  {
    id: 'pack_director',
    name: 'Director',
    badge: 'Best Value · +500 Bonus',
    tagline: 'High-volume production horsepower for agencies and power creators.',
    price: 4999,
    originalPrice: 6999,
    discount: '29% Off',
    credits: 5500,
    bonus: '+500 Bonus Shorts',
    validity: '1 Year Validity',
    cta: 'Get 5,500 Shorts',
    link: 'https://rzp.io/rzp/VdFqcpT',
    metrics: [
      { value: '~78', label: 'UGC Ads' },
      { value: '~78', label: 'Product Ads' },
      { value: '5,500+', label: 'AI Photos' },
    ],
    highlights: [
      'Every Studio Master feature included',
      'Voice cloning, custom TTS & brand voices',
      'Consistent AI influencers & advanced motion control',
      '4 concurrent studio jobs + dedicated support',
    ],
    allFeatures: [
      'Director Seedance 2.5 & full Cinema Studio modes',
      'Multi-scene UGC compilations & bulk commercial renders',
      'Full Remix Studio & AI Object Swap',
      '3D Animator & Marketing Studio suite',
      'Collaborative storyboards & all camera angles',
    ],
  },
  {
    id: 'pack_agency',
    name: 'Agency Max',
    badge: 'Max Volume · +1,000 Bonus',
    tagline: 'Maximum capacity for commercial studios and multi-brand teams.',
    price: 9999,
    originalPrice: 14999,
    discount: '33% Off',
    credits: 11000,
    bonus: '+1,000 Bonus Shorts',
    validity: '1 Year Validity',
    cta: 'Get 11,000 Shorts',
    link: 'https://rzp.io/rzp/Kei6USE',
    metrics: [
      { value: '~157', label: 'UGC Ads' },
      { value: '~157', label: 'Product Ads' },
      { value: '11,000+', label: 'AI Photos' },
    ],
    highlights: [
      'Every AI Video, 3D & Commercial tool unlocked',
      'Unlimited consistent characters & voice cloning',
      'Full AI Agent Team collaboration & 4K production',
      '4 concurrent studio jobs (Priority Queue)',
    ],
    allFeatures: [
      'Agency Remix Engine & full Object Replacement',
      'Enterprise UGC autopilot & bulk turnarounds',
      'Full motion control & emotion syncing',
      '3D Animator, Script Room & Marketing Studio',
      'Dedicated 24/7 agency support',
    ],
  },
];

const ALL_COMPARE_PLANS = [
  { id: 'pack_starter', label: 'Starter', price: '₹299' },
  { id: 'pack_creator', label: 'Creator Pro', price: '₹999' },
  { id: 'pack_studio', label: 'Studio Master', price: '₹2,499', popular: true },
  { id: 'pack_director', label: 'Director', price: '₹4,999' },
  { id: 'pack_agency', label: 'Agency Max', price: '₹9,999' },
];

const FEATURE_COMPARISON_ROWS = [
  {
    name: 'Gemini Omni Flash Video & Multi-Ref',
    tiers: [true, true, true, true, true],
  },
  {
    name: 'Seedance 2.5 Pro & Keyframe Video',
    tiers: [false, true, true, true, true],
  },
  {
    name: 'Motion Control & Camera Choreography',
    tiers: [false, true, true, true, true],
  },
  {
    name: 'AI Influencer & Consistent Characters',
    tiers: [false, false, true, true, true],
  },
  {
    name: 'Viral Auto Short Edits (Z Editor)',
    tiers: [true, true, true, true, true],
  },
  {
    name: 'Instagram Reel Edits & Karaoke Captions',
    tiers: [true, true, true, true, true],
  },
  {
    name: 'Instagram Script Writing & Teleprompter',
    tiers: [true, true, true, true, true],
  },
  {
    name: '3D Motion, Clay & Anime Animator (Z Animator)',
    tiers: [false, false, true, true, true],
  },
  {
    name: 'AI Marketing & Commercial Product Ads',
    tiers: [false, true, true, true, true],
  },
  {
    name: 'UGC Video Ads & 30s Multi-Angle Stitch',
    tiers: [false, true, true, true, true],
  },
  {
    name: 'Remix Studio (Genjutsu Motion Transfer)',
    tiers: [false, false, true, true, true],
  },
  {
    name: 'AI Object Swap Studio',
    tiers: [false, false, true, true, true],
  },
  {
    name: '4K AI Photo Studio (Flare 2.6, Sunburst 2.6, NB2)',
    tiers: [true, true, true, true, true],
  },
  {
    name: 'Voice Cloning, Custom TTS & Sound FX',
    tiers: [false, false, true, true, true],
  },
  {
    name: 'Concurrent Jobs',
    tiers: ['1', '2', '3', '4', '4'],
  },
];

const TRUST_PILLARS = [
  { label: 'One-Time Payment', detail: 'Zero auto-renewals or hidden monthly charges' },
  { label: 'Universal Wallet', detail: 'One Shorts balance works across every studio' },
  { label: 'Instant Top-Up', detail: 'Credits appear immediately after checkout' },
  { label: 'Razorpay Protected', detail: 'UPI, cards, and netbanking supported' },
];

const PRICING_FAQS = [
  {
    q: 'Why do I need to sign in before checkout?',
    a: 'Signing in links your payment directly to your ZeroLens account so your Shorts credits are deposited into your wallet automatically right after Razorpay confirms payment.',
  },
  {
    q: 'Will my card or UPI be charged automatically again?',
    a: 'Never. Every pack on this page is a strict one-time purchase. You only buy more Shorts when you choose to top up.',
  },
  {
    q: 'How long do my Shorts credits stay valid?',
    a: 'Starter stays valid for 3 months, Creator Pro stays valid for 6 months, and Studio Master, Director, and Agency Max stay valid for 1 full year.',
  },
  {
    q: 'Can I spend Shorts across both videos and AI photos?',
    a: 'Yes. One universal Shorts balance powers AI Reel Editor, UGC Video Ads, Product Shoots, Cinema Studio, 4K Images, Remix Studio, and Voice.',
  },
];

function PackOutputRow({ metrics }) {
  return (
    <div className="grid grid-cols-3 divide-x divide-white/[0.08] rounded-xl border border-white/[0.08] bg-[#0B0D12] py-2.5">
      {metrics.map((metric) => (
        <div key={metric.label} className="flex flex-col items-center justify-center px-2 text-center">
          <span className="text-sm font-extrabold text-white tabular-nums sm:text-[15px]">
            {metric.value}
          </span>
          <span className="mt-0.5 text-[10px] font-medium text-[#8E94A6] truncate max-w-full">
            {metric.label}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function PricingPage() {
  const userProfile = useAppStore((state) => state.userProfile);
  const setActiveTab = useAppStore((state) => state.setActiveTab);
  const { shorts } = useShorts();
  const countdown = useThreeDayCountdown();

  const [expandedCards, setExpandedCards] = useState({});
  const [showCompareTable, setShowCompareTable] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);

  const isSignedIn = Boolean(userProfile?.id && userProfile.id !== 'local_admin');
  const formattedShorts = Number.isInteger(shorts)
    ? String(shorts)
    : Number(shorts || 0).toFixed(2).replace(/\.?0+$/, '');

  const toggleExpand = (id) => {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCheckout = (pack) => {
    if (pack?.link) {
      openRazorpayCheckout(pack.link, { userProfile });
    }
  };

  return (
    <div
      data-testid="PricingPage"
      className="h-full w-full overflow-y-auto overflow-x-hidden bg-[#07080B] text-[#F5F6F8] custom-scrollbar"
      style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}
    >
      <div className="mx-auto w-full max-w-[1680px] px-4 pt-4 pb-24 sm:px-6 md:px-8 md:pt-6 md:pb-16 xl:px-12">
        {/* Compact 3-Day Rolling Offer Countdown Banner */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#D5FF40]/35 bg-gradient-to-r from-[#1A2112] via-[#121C1B] to-[#111926] px-4 py-2.5 shadow-[0_0_24px_rgba(213,255,64,0.12)]">
          <div className="flex items-center gap-2 text-xs sm:text-[13px] font-semibold text-white">
            <span className="inline-flex size-6 items-center justify-center rounded-lg bg-gradient-to-br from-[#D5FF40] to-[#00FF87] text-[#08090C] shrink-0">
              <Clock className="size-3.5" />
            </span>
            <span>
              <span className="font-extrabold text-[#D5FF40]">3-Day Launch Offer</span>
              <span className="text-[#C7CDD9]"> · Starter at ₹299 (was ₹500) + Bonus Shorts</span>
            </span>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold tabular-nums">
            <span className="text-[10px] uppercase tracking-wider text-[#9FA5B5] mr-1">Ends in</span>
            {[
              { val: countdown.days, unit: 'd' },
              { val: countdown.hours, unit: 'h' },
              { val: countdown.minutes, unit: 'm' },
              { val: countdown.seconds, unit: 's' },
            ].map((slot) => (
              <span
                key={slot.unit}
                className="inline-flex items-baseline gap-0.5 rounded-lg border border-[#D5FF40]/35 bg-gradient-to-b from-[#202916] to-[#10141A] px-2 py-1 text-[#D5FF40]"
              >
                <span>{slot.val}</span>
                <span className="text-[9px] text-[#00FF87]">{slot.unit}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Page Header */}
        <header className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D5FF40]/25 bg-gradient-to-r from-[#182111] to-[#10181A] px-3 py-1">
              <Zap className="size-3.5 fill-current text-[#D5FF40]" />
              <span className="font-mono text-[11px] font-semibold text-[#D5FF40]">
                One-Time Packs · Zero Auto-Renew
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-extrabold text-white text-balance sm:text-4xl">
              Simple Pay-As-You-Go Shorts Packs
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#A7ADBC] text-pretty sm:text-base">
              Buy credits once and spend them across AI Reel Editor, UGC Ads, Product Shoots, Cinema Studio, and 4K Images.
            </p>
          </div>

          {/* Account Connection / Live Balance Pill */}
          <div className="flex flex-wrap items-center gap-2.5">
            {isSignedIn ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#11131A] px-3.5 py-2.5">
                <UserCheck className="size-4 text-[#00FF87]" />
                <span className="text-xs font-medium text-[#B8BECC]">Balance:</span>
                <span className="font-mono text-sm font-bold text-[#D5FF40] tabular-nums">
                  {formattedShorts} Shorts
                </span>
              </div>
            ) : (
              <div className="flex w-full flex-col gap-2.5 rounded-xl border border-white/10 bg-[#11131A] p-3 sm:w-auto sm:flex-row sm:items-center sm:px-4 sm:py-2.5">
                <div className="flex items-center gap-2 text-xs text-[#C2C7D4]">
                  <Lock className="size-3.5 shrink-0 text-[#D5FF40]" />
                  <span>Connect your account first so Shorts credit instantly.</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('auth')}
                  className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#D5FF40] via-[#9CFF57] to-[#00FF87] px-3.5 py-1.5 text-xs font-extrabold text-[#08090C] shadow-[0_0_16px_rgba(213,255,64,0.28)] transition-all duration-150 hover:brightness-110 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
                >
                  <span>Sign In</span>
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Core 3 Creator Packs */}
        <section aria-label="Creator packs" className="mt-7">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
            {CORE_PACKS.map((pack) => {
              const isExpanded = Boolean(expandedCards[pack.id]);
              return (
                <div
                  key={pack.id}
                  className={cn(
                    'flex flex-col justify-between rounded-2xl border p-5 sm:p-6',
                    pack.popular
                      ? 'border-[#D5FF40]/60 bg-gradient-to-b from-[#172112] via-[#121614] to-[#0E1117] shadow-[0_0_32px_rgba(213,255,64,0.12)]'
                      : 'border-white/[0.09] bg-[#11131A]'
                  )}
                >
                  <div>
                    {/* Top Row: Name + Most Popular / Discount Badge */}
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-lg font-bold text-white">{pack.name}</h2>
                      <div className="flex items-center gap-1.5">
                        {pack.popular && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#D5FF40] via-[#9CFF57] to-[#00FF87] px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase text-[#08090C] shadow-[0_0_14px_rgba(213,255,64,0.35)]">
                            <Flame className="size-3 fill-current" />
                            Most Popular
                          </span>
                        )}
                        <span className="rounded-full border border-[#00FF87]/35 bg-[#00FF87]/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#00FF87]">
                          {pack.discount}
                        </span>
                      </div>
                    </div>

                    <p className="mt-1.5 text-xs leading-relaxed text-[#9FA5B5] text-pretty sm:text-sm">
                      {pack.tagline}
                    </p>

                    {/* Price + Shorts Summary */}
                    <div className="mt-5 pb-4 border-b border-white/[0.08]">
                      <div className="flex items-baseline gap-2.5 flex-wrap">
                        <span className="text-3xl font-extrabold text-white tabular-nums sm:text-4xl">
                          ₹{pack.price.toLocaleString('en-IN')}
                        </span>
                        <span className="font-mono text-sm text-[#858B9E] line-through tabular-nums">
                          ₹{pack.originalPrice.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs font-medium text-[#8E94A6]">
                          one-time
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#D5FF40] tabular-nums">
                          <Zap className="size-3.5 fill-current" />
                          {pack.credits.toLocaleString('en-IN')} Shorts
                        </span>
                        <span className="text-xs text-[#8E94A6]">· {pack.validity}</span>
                        {pack.bonus && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#00FF87]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#00FF87]">
                            <Gift className="size-3" />
                            {pack.bonus}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Unified Compact Production Estimate Strip */}
                    <div className="mt-4">
                      <p className="mb-2 font-mono text-[10px] font-semibold uppercase text-[#8E94A6]">
                        Estimated Output
                      </p>
                      <PackOutputRow metrics={pack.metrics} />
                    </div>

                    {/* Concise Key Highlights */}
                    <ul className="mt-5 space-y-2.5">
                      {pack.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2.5 text-sm text-[#DCE0EA]">
                          <Check className="mt-0.5 size-4 shrink-0 text-[#00FF87]" />
                          <span className="leading-snug text-pretty">{item}</span>
                        </li>
                      ))}
                    </ul>

                    {/* Progressive Disclosure for Full Specs */}
                    {isExpanded && (
                      <ul className="mt-2.5 space-y-2 border-t border-white/[0.06] pt-3">
                        {pack.allFeatures.map((extra) => (
                          <li key={extra} className="flex items-start gap-2.5 text-xs text-[#A7ADBC]">
                            <Check className="mt-0.5 size-3.5 shrink-0 text-[#D5FF40]" />
                            <span className="leading-snug">{extra}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleExpand(pack.id)}
                      aria-expanded={isExpanded}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#A7ADBC] transition-colors duration-150 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] rounded"
                    >
                      <span>{isExpanded ? 'Hide details' : `See ${pack.allFeatures.length} more details`}</span>
                      <ChevronDown className={cn('size-3.5 transition-transform duration-150', isExpanded && 'rotate-180')} />
                    </button>
                  </div>

                  {/* Action CTA — Bright Gradient */}
                  <button
                    type="button"
                    onClick={() => handleCheckout(pack)}
                    className={cn(
                      'mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-extrabold transition-all duration-150 ease-out active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
                      pack.popular
                        ? 'bg-gradient-to-r from-[#D5FF40] via-[#8EFF62] to-[#00FF87] text-[#08090C] shadow-[0_0_24px_rgba(213,255,64,0.35)] hover:brightness-110'
                        : 'border border-[#D5FF40]/45 bg-gradient-to-r from-[#D5FF40]/20 via-[#00FF87]/15 to-[#38BDF8]/20 text-white hover:from-[#D5FF40] hover:via-[#9CFF57] hover:to-[#00FF87] hover:text-[#08090C] hover:border-transparent hover:shadow-[0_0_18px_rgba(213,255,64,0.28)]'
                    )}
                  >
                    <span>{pack.cta}</span>
                    <ArrowRight className="size-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* High-Volume Agency & Director Packs */}
        <section aria-label="High-volume packs" className="mt-8">
          <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-xs font-semibold uppercase text-[#D5FF40]">
                High-Volume &amp; Agencies
              </p>
              <h2 className="mt-1 text-xl font-bold text-white sm:text-2xl">
                Bulk Studio Packs With Bonus Shorts
              </h2>
            </div>
            <span className="text-xs text-[#8E94A6]">
              Includes 1-year validity &amp; 3 days unlimited Nano Banana Lite
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
            {SCALE_PACKS.map((pack) => {
              const isExpanded = Boolean(expandedCards[pack.id]);
              return (
                <div
                  key={pack.id}
                  className="flex flex-col justify-between rounded-2xl border border-white/[0.09] bg-[#11131A] p-5 sm:p-6"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <h3 className="text-lg font-bold text-white">{pack.name}</h3>
                        <span className="rounded-md border border-[#D5FF40]/30 bg-[#D5FF40]/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#D5FF40]">
                          {pack.badge}
                        </span>
                      </div>
                      <span className="rounded-full border border-[#00FF87]/30 bg-[#00FF87]/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#00FF87]">
                        {pack.discount}
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs leading-relaxed text-[#9FA5B5] text-pretty sm:text-sm">
                      {pack.tagline}
                    </p>

                    <div className="mt-4 flex flex-col gap-4 border-y border-white/[0.08] py-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex items-baseline gap-2.5">
                          <span className="text-3xl font-extrabold text-white tabular-nums">
                            ₹{pack.price.toLocaleString('en-IN')}
                          </span>
                          <span className="font-mono text-sm text-[#787E90] line-through tabular-nums">
                            ₹{pack.originalPrice.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 font-mono font-bold text-[#D5FF40] tabular-nums">
                            <Zap className="size-3.5 fill-current" />
                            {pack.credits.toLocaleString('en-IN')} Shorts
                          </span>
                          <span className="text-[#8E94A6]">· {pack.validity}</span>
                        </div>
                      </div>

                      <div className="sm:w-[270px] shrink-0">
                        <PackOutputRow metrics={pack.metrics} />
                      </div>
                    </div>

                    <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {pack.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-xs text-[#DCE0EA] sm:text-[13px]">
                          <Check className="mt-0.5 size-3.5 shrink-0 text-[#00FF87]" />
                          <span className="leading-snug">{item}</span>
                        </li>
                      ))}
                    </ul>

                    {isExpanded && (
                      <ul className="mt-3 grid grid-cols-1 gap-1.5 border-t border-white/[0.06] pt-3 sm:grid-cols-2">
                        {pack.allFeatures.map((extra) => (
                          <li key={extra} className="flex items-start gap-2 text-xs text-[#A7ADBC]">
                            <Check className="mt-0.5 size-3.5 shrink-0 text-[#D5FF40]" />
                            <span className="leading-snug">{extra}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleExpand(pack.id)}
                      aria-expanded={isExpanded}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#A7ADBC] transition-colors duration-150 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] rounded"
                    >
                      <span>{isExpanded ? 'Hide details' : `See ${pack.allFeatures.length} more details`}</span>
                      <ChevronDown className={cn('size-3.5 transition-transform duration-150', isExpanded && 'rotate-180')} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCheckout(pack)}
                    className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#D5FF40]/45 bg-gradient-to-r from-[#D5FF40]/20 via-[#00FF87]/15 to-[#38BDF8]/20 px-5 py-3 text-sm font-extrabold text-white transition-all duration-150 hover:from-[#D5FF40] hover:via-[#9CFF57] hover:to-[#00FF87] hover:text-[#08090C] hover:border-transparent hover:shadow-[0_0_18px_rgba(213,255,64,0.28)] active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
                  >
                    <span>{pack.cta}</span>
                    <ArrowRight className="size-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Complete Feature Comparison Dropdown (Tick-Mark Matrix) */}
        <section aria-label="Full feature comparison" className="mt-8">
          <div className="overflow-hidden rounded-2xl border border-[#D5FF40]/25 bg-[#10131B]">
            <button
              type="button"
              onClick={() => setShowCompareTable((prev) => !prev)}
              aria-expanded={showCompareTable}
              className="flex w-full items-center justify-between gap-4 bg-gradient-to-r from-[#161C14] via-[#121620] to-[#111722] px-5 py-4 text-left transition-colors hover:brightness-110 cursor-pointer"
            >
              <div>
                <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D5FF40]">
                  <Sparkles className="size-3.5" />
                  <span>Full Studio Feature Breakdown</span>
                </div>
                <h2 className="mt-0.5 text-base font-extrabold text-white sm:text-lg">
                  Compare All {FEATURE_COMPARISON_ROWS.length} AI Video, 3D &amp; Editing Features Across Plans
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D5FF40] via-[#9CFF57] to-[#00FF87] px-3.5 py-2 text-xs font-extrabold text-[#08090C] shrink-0">
                <span>{showCompareTable ? 'Hide' : 'Compare'}</span>
                <ChevronDown
                  className={cn(
                    'size-4 transition-transform duration-200',
                    showCompareTable && 'rotate-180'
                  )}
                />
              </span>
            </button>

            {showCompareTable && (
              <div className="overflow-x-auto border-t border-white/[0.08]">
                <table className="w-full min-w-[680px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-white/[0.08] bg-[#0B0D13]">
                      <th className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-[#9FA5B5]">
                        AI Studio Feature
                      </th>
                      {ALL_COMPARE_PLANS.map((plan) => (
                        <th
                          key={plan.id}
                          className={cn(
                            'px-3 py-3.5 text-center',
                            plan.popular && 'bg-[#D5FF40]/[0.06]'
                          )}
                        >
                          <div className="flex flex-col items-center">
                            <span
                              className={cn(
                                'text-xs font-extrabold',
                                plan.popular ? 'text-[#D5FF40]' : 'text-white'
                              )}
                            >
                              {plan.label}
                            </span>
                            <span className="font-mono text-[10px] text-[#8E94A6]">
                              {plan.price}
                            </span>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {FEATURE_COMPARISON_ROWS.map((row) => (
                      <tr key={row.name} className="hover:bg-white/[0.02] transition-colors">
                        <td className="px-5 py-3 text-xs font-medium text-[#DCE0EA] sm:text-[13px]">
                          {row.name}
                        </td>
                        {row.tiers.map((val, idx) => {
                          const isPopularCol = ALL_COMPARE_PLANS[idx]?.popular;
                          return (
                            <td
                              key={`${row.name}-${idx}`}
                              className={cn(
                                'px-3 py-3 text-center',
                                isPopularCol && 'bg-[#D5FF40]/[0.04]'
                              )}
                            >
                              {val === true ? (
                                <span className="inline-flex size-5 items-center justify-center rounded-full bg-[#00FF87]/15 text-[#00FF87]">
                                  <Check className="size-3.5 stroke-[2.75]" />
                                </span>
                              ) : val === false ? (
                                <Minus className="mx-auto size-3.5 text-[#4B5163]" />
                              ) : (
                                <span className="inline-flex items-center justify-center rounded-md border border-[#D5FF40]/30 bg-[#D5FF40]/10 px-2 py-0.5 font-mono text-xs font-extrabold text-[#D5FF40] tabular-nums">
                                  {val}
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Trust Pillars */}
        <section aria-label="Billing guarantees" className="mt-8">
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-white/[0.08] bg-[#0E1016] p-4 sm:grid-cols-2 lg:grid-cols-4 lg:p-5">
            {TRUST_PILLARS.map((item) => (
              <div key={item.label} className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#D5FF40]" />
                <div>
                  <p className="text-xs font-bold text-white sm:text-sm">{item.label}</p>
                  <p className="mt-0.5 text-xs text-[#8E94A6] text-pretty">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Quick Pricing FAQ */}
        <section aria-label="Pricing questions" className="mt-8 border-t border-white/[0.08] pt-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase text-[#D5FF40]">
                <Sparkles className="size-3.5" />
                <span>Billing FAQ</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-white sm:text-2xl">
                Questions Before You Top Up
              </h2>
              <p className="mt-2 text-sm text-[#9FA5B5] text-pretty">
                Clear pay-as-you-go billing with instant account syncing.
              </p>
            </div>

            <div className="space-y-2.5 lg:col-span-8">
              {PRICING_FAQS.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={faq.q}
                    className={cn(
                      'overflow-hidden rounded-2xl border transition-colors duration-150',
                      isOpen
                        ? 'border-[#D5FF40]/35 bg-[#13161E]'
                        : 'border-white/[0.08] bg-[#101218]'
                    )}
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D5FF40]"
                    >
                      <span className="text-sm font-semibold text-white">{faq.q}</span>
                      <ChevronDown
                        className={cn(
                          'size-4 shrink-0 text-[#9FA5B5] transition-transform duration-150',
                          isOpen && 'rotate-180 text-[#D5FF40]'
                        )}
                      />
                    </button>
                    {isOpen && (
                      <div className="border-t border-white/[0.06] px-5 pt-2.5 pb-4 text-sm leading-relaxed text-[#B2B8C7] text-pretty">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
