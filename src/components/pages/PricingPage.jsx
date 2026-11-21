import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Gift,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Zap,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store';
import { useShorts } from '../../hooks/useShorts';
import { openRazorpayCheckout } from '../../utils/paymentCheckout';

const CORE_PACKS = [
  {
    id: 'pack_starter',
    name: 'Starter',
    tagline: 'Quick start for testing campaigns and reels.',
    price: 299,
    originalPrice: 399,
    discount: '25% Off',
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
      'Full access to AI Reel Editor, UGC & Product Studio',
      'Remix Studio & AI Object Swap included',
      'Flare 2.6, Sunburst 2.6 & Seedance video modes',
      '2 concurrent studio jobs',
    ],
    allFeatures: [
      'Preloaded 9:16 templates & UGC script builder',
      'Storyboard & multi-angle shots in one click',
      'Standard text-to-speech voiceovers',
      'Standard motion control presets',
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
      'Everything in Starter with 6-month credit validity',
      'Full Remix Engine, Object Swap & 4K photo editing',
      'Commercial ads & realistic UGC scene renders',
      '3 concurrent studio jobs',
    ],
    allFeatures: [
      'Flare 2.6 & Sunburst 2.6 studio image generation',
      'Seedance & Veo video rendering',
      'Preloaded viral templates ready to customize',
      'Reference board for consistent styling',
      'Priority email support',
    ],
  },
  {
    id: 'pack_studio',
    name: 'Studio Master',
    tagline: 'Most popular pack for growing creators and visual brands.',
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
      'Unlimited Nano Banana Lite images for 7 days',
      'Premium TTS voices & 3 consistent characters',
      'Cinema reference board & commercial ads creator',
      '4 concurrent studio jobs + priority support',
    ],
    allFeatures: [
      '2,500 base + 100 bonus Shorts valid for 1 full year',
      'Influencer Seedance video & marketing product shoots',
      'Full Remix Studio & AI Object Swap',
      'Standard motion control & presets',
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
      'Unlimited Nano Banana Lite images for 7 days',
      'Voice cloning, custom TTS & brand voices',
      '10 consistent characters + advanced motion control',
      '8 concurrent jobs & 24/7 dedicated support',
    ],
    allFeatures: [
      '5,000 base + 500 bonus Shorts valid for 1 full year',
      'Director Seedance & full Cinema Studio modes',
      'Multi-scene UGC compilations & bulk commercial renders',
      'Full Remix Studio & Object Swap',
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
      'Unlimited Nano Banana Lite images for 7 days',
      'Unlimited consistent characters & custom voice cloning',
      'Full AI Agent Team collaboration & 4K production',
      '16 concurrent jobs & multi-node sync renders',
    ],
    allFeatures: [
      '10,000 base + 1,000 bonus Shorts valid for 1 full year',
      'Agency Remix Engine & full Object Replacement',
      'Enterprise UGC autopilot & bulk turnarounds',
      'Full motion control & emotion syncing',
      'Dedicated 24/7 agency support',
    ],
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

  const [expandedCards, setExpandedCards] = useState({});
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
      <div className="mx-auto w-full max-w-[1680px] px-4 pt-5 pb-24 sm:px-6 md:px-8 md:pt-8 md:pb-16 xl:px-12">
        {/* Page Header */}
        <header className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D5FF40]/25 bg-[#121611] px-3 py-1">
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
                  className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#D5FF40] px-3.5 py-1.5 text-xs font-bold text-[#08090C] transition-colors duration-150 hover:bg-[#C4F02E] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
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
                      ? 'border-[#D5FF40]/45 bg-[#121611]'
                      : 'border-white/[0.09] bg-[#11131A]'
                  )}
                >
                  <div>
                    {/* Top Row: Name + Discount/Recommended Badge */}
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-lg font-bold text-white">{pack.name}</h2>
                      <div className="flex items-center gap-1.5">
                        {pack.popular && (
                          <span className="rounded-full bg-[#D5FF40] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#08090C]">
                            Recommended
                          </span>
                        )}
                        <span className="rounded-full border border-[#00FF87]/30 bg-[#00FF87]/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#00FF87]">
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
                        <span className="font-mono text-sm text-[#787E90] line-through tabular-nums">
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

                    {/* Unified Compact Production Estimate Strip (No Stacked Nested Boxes) */}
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

                  {/* Action CTA */}
                  <button
                    type="button"
                    onClick={() => handleCheckout(pack)}
                    className={cn(
                      'mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-transform duration-150 ease-out active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
                      pack.popular
                        ? 'bg-[#D5FF40] text-[#08090C] hover:bg-[#C4F02E]'
                        : 'border border-white/15 bg-[#181C26] text-white hover:border-[#D5FF40]/50 hover:bg-[#1F2432]'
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
              Includes 1-year validity &amp; 7 days unlimited Nano Banana Lite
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
                    className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#181C26] px-5 py-3 text-sm font-bold text-white transition-colors duration-150 hover:border-[#D5FF40]/50 hover:bg-[#1F2432] active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
                  >
                    <span>{pack.cta}</span>
                    <ArrowRight className="size-4" />
                  </button>
                </div>
              );
            })}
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
