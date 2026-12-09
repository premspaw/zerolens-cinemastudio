import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  Flame,
  Gift,
  Globe,
  Lock,
  Minus,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store';
import { useShorts } from '../../hooks/useShorts';
import { openRazorpayCheckout } from '../../utils/paymentCheckout';
import { redirectToAuthForGeneration } from '../../utils/authRedirect';
import { resolveTierDisplayName } from '../../config/planTiers';
import { trackMetaEvent } from '../../utils/metaPixel';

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
        } catch {
          // Storage unavailable (private mode / quota) — countdown still works in-memory
        }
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

function detectDefaultCurrency() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz.includes('Calcutta') || tz.includes('Kolkata') || tz.includes('India')) return 'INR';
    const lang = (navigator.language || '').toLowerCase();
    if (lang.endsWith('-in')) return 'INR';
  } catch {
    // Intl/navigator unavailable — fall through to the INR default
  }
  return 'INR';
}

const CORE_PACKS = [
  {
    id: 'pack_starter',
    name: 'Starter',
    tagline: 'Quick start for AI reel edits, scripts, Omni Flash clips, and 4K AI photos.',
    priceInr: 299,
    originalPriceInr: 500,
    priceUsd: 4,
    originalPriceUsd: 7,
    discount: '40% Off',
    credits: 300,
    bonus: null,
    validity: '3 Months Validity',
    popular: false,
    cta: 'Get 300 Shorts',
    link: 'https://rzp.io/rzp/57B8aajk',
    metrics: [
      { value: '30+', label: 'Reel Edits' },
      { value: '4–6', label: 'Omni Videos' },
      { value: '300+', label: 'AI Photos' },
    ],
    highlights: [
      'AI Reel Editor, auto jump cuts & karaoke captions',
      'Instagram script writer, hooks & teleprompter',
      'Gemini Omni Flash video & 4K AI Photo Studio',
      'Standard multilingual TTS voiceovers (10 languages)',
    ],
    allFeatures: [
      'Preloaded 9:16 viral reel templates',
      'Brand Identity Kit & website style scanner',
      'Live mobile camera director & framing guide',
      '1 concurrent studio job · Standard support',
      'Note: Motion Control (₹999+) & Motion Transfer (₹2,499+) not included',
    ],
  },
  {
    id: 'pack_creator',
    name: 'Creator Pro',
    tagline: 'Unlocks Motion Control, Seedance 2.5 Pro, UGC Video Ads, and Commercial Shoots.',
    priceInr: 999,
    originalPriceInr: 1499,
    priceUsd: 11,
    originalPriceUsd: 17,
    discount: '33% Off',
    credits: 1300,
    bonus: '+300 Bonus Shorts',
    validity: '6 Months Validity',
    popular: false,
    cta: 'Get 1,300 Shorts',
    link: 'https://rzp.io/rzp/7QeXsmHJ',
    metrics: [
      { value: '~14', label: 'UGC Ads' },
      { value: '~14', label: 'Product Ads' },
      { value: '1,300+', label: 'AI Photos' },
    ],
    highlights: [
      'Unlocks Motion Control & Camera Choreography',
      'Seedance 2.5 Pro, Keyframe & Multi-Shot Cinema',
      'UGC Video Ads & 360° Commercial Product Shoots',
      '2 concurrent studio jobs + 6-month validity',
    ],
    allFeatures: [
      'AI Carousel Maker & Social Ad Creative Studio',
      'Flare 2.6, Sunburst 2.6 & Nano Banana 2.1 4K photos',
      'Reference board for multi-scene visual continuity',
      'Everything in Starter + priority email support',
      'Note: Motion Transfer unlocks on Studio Master (₹2,499+)',
    ],
  },
  {
    id: 'pack_studio',
    name: 'Studio Master',
    tagline: 'Most popular pack. Unlocks Motion Transfer Studio, Object Swap, AI Influencers & 3D.',
    priceInr: 2499,
    originalPriceInr: 3499,
    priceUsd: 27,
    originalPriceUsd: 38,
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
      'Unlocks Motion Transfer Studio (Character, Scene & Prop)',
      'Remix Studio (Genjutsu) & AI Object Swap unlocked',
      'AI Influencer, Talking Avatar & 3D/Clay/Anime Animator',
      '3 Days Unlimited Nano Banana Lite images + 1-year validity',
    ],
    allFeatures: [
      'Up to 30s multi-character & location Motion Transfer',
      'Pro expressive TTS voices & AI Sound Effects (SFX) studio',
      'Consistent face, wardrobe & character sheet generator',
      'Commercial ads, 30s UGC stitch & full Marketing Studio',
      '3 concurrent studio jobs + priority support',
    ],
  },
];

const SCALE_PACKS = [
  {
    id: 'pack_director',
    name: 'Director',
    badge: '₹5K Tier Unlock · +500 Bonus',
    tagline: 'Unlocks Instant Voice Cloning, Multilingual AI Voice Dubbing, 4K Cinema & MCP.',
    priceInr: 4999,
    originalPriceInr: 6999,
    priceUsd: 55,
    originalPriceUsd: 76,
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
      'Unlocks Instant Voice Cloning & Custom Brand Voices',
      'Unlocks AI Voice Dubbing (29+ Languages) & Vocal Isolator',
      'Unlocks 4K Ultra-HD Cinema, Magi-2 & ChatGPT MCP',
      '7 Days Unlimited Nano Banana Lite + 4 concurrent jobs',
    ],
    allFeatures: [
      'Every Studio Master feature (Motion Transfer, Object Swap & 3D)',
      'Clone up to 5 voice samples live or from uploaded audio',
      'Speech-to-speech multilingual dubbing & noise stripping',
      'Connect ZeroLens directly to ChatGPT, Claude & Cursor via MCP',
      'Priority GPU rendering queue + dedicated creator support',
    ],
  },
  {
    id: 'pack_agency',
    name: 'Agency Max',
    badge: 'Max Volume · +1,500 Extra Shorts',
    tagline: 'Pay ₹9,999 and get 1,500 extra Shorts free (11,500 total) with VIP GPU lanes.',
    priceInr: 9999,
    originalPriceInr: 14999,
    priceUsd: 109,
    originalPriceUsd: 165,
    discount: '33% Off',
    credits: 11500,
    bonus: '+1,500 Bonus Shorts',
    validity: '1 Year Validity',
    cta: 'Get 11,500 Shorts',
    link: 'https://rzp.io/rzp/Kei6USE',
    metrics: [
      { value: '~164', label: 'UGC Ads' },
      { value: '~164', label: 'Product Ads' },
      { value: '11,500+', label: 'AI Photos' },
    ],
    highlights: [
      '10,000 + 1,500 Extra Bonus = 11,500 Total Shorts',
      'Full Voice Cloning, AI Voice Dubbing & Vocal Isolator',
      'Motion Transfer, Object Swap, 4K Cinema & MCP Automation',
      '8 concurrent studio jobs (Dedicated VIP Agency Lane)',
    ],
    allFeatures: [
      '7 Days Unlimited Nano Banana Lite AI photo generation',
      'Multi-brand Brand Voice kits, carousels & bulk UGC turnarounds',
      'Lowest effective per-Short rate across the entire platform',
      'Full commercial production rights across client campaigns',
      'Dedicated 24/7 VIP agency support',
    ],
  },
];

const ALL_COMPARE_PLANS = [
  { id: 'pack_starter', label: 'Starter', priceInr: '₹299', priceUsd: '$4' },
  { id: 'pack_creator', label: 'Creator Pro', priceInr: '₹999', priceUsd: '$11' },
  { id: 'pack_studio', label: 'Studio Master', priceInr: '₹2,499', priceUsd: '$27', popular: true },
  { id: 'pack_director', label: 'Director', priceInr: '₹4,999', priceUsd: '$55' },
  { id: 'pack_agency', label: 'Agency Max', priceInr: '₹9,999', priceUsd: '$109' },
];

const FEATURE_COMPARISON_GROUPS = [
  {
    category: 'Credits, Extra Bonuses & Validity',
    rows: [
      {
        name: 'Total Shorts Credits Included',
        tiers: ['300', '1,300', '2,600', '5,500', '11,500'],
      },
      {
        name: 'Extra Free Bonus Shorts',
        tiers: [false, '+300 Bonus', '+100 Bonus', '+500 Bonus', '+1,500 Bonus'],
      },
      {
        name: 'Unlimited Nano Banana Lite AI Photos',
        tiers: [false, false, '3 Days Free', '7 Days Free', '7 Days Free'],
      },
      {
        name: 'Credit Pack Validity (No Monthly Reset)',
        tiers: ['3 Months', '6 Months', '1 Year', '1 Year', '1 Year'],
      },
      {
        name: 'Concurrent Studio Jobs',
        tiers: ['1', '2', '3', '4', '8 VIP'],
      },
    ],
  },
  {
    category: 'Cinema, Motion Control & Motion Transfer',
    rows: [
      {
        name: 'Gemini Omni Flash Video & Multi-Reference',
        tiers: [true, true, true, true, true],
      },
      {
        name: '4K AI Photo Studio (Flare 2.6, Sunburst 2.6, NB 2.1)',
        tiers: [true, true, true, true, true],
      },
      {
        name: 'Motion Control & Camera Choreography',
        badge: 'Kling / Happy',
        tiers: [false, true, true, true, true],
      },
      {
        name: 'Seedance 2.5 Pro & Keyframe Multi-Shot Video',
        tiers: [false, true, true, true, true],
      },
      {
        name: 'Motion Transfer Studio (Character, Location & Prop up to 30s)',
        badge: '₹2,499+ Exclusive',
        tiers: [false, false, true, true, true],
      },
      {
        name: 'Remix Studio (Genjutsu) & AI Object Swap',
        badge: '₹2,499+ Exclusive',
        tiers: [false, false, true, true, true],
      },
      {
        name: '4K Ultra-HD Cinema & Magi-2 Reference Video',
        badge: '₹4,999+ Unlock',
        tiers: [false, false, false, true, true],
      },
    ],
  },
  {
    category: 'Reels, UGC Ads, Avatars & 3D Studios',
    rows: [
      {
        name: 'AI Reel Editor, Auto Jump Cuts & Karaoke Captions (Z Editor)',
        tiers: [true, true, true, true, true],
      },
      {
        name: 'Instagram Script Writer, Hook Lab & Teleprompter',
        tiers: [true, true, true, true, true],
      },
      {
        name: 'Preloaded 9:16 Viral Templates & Live Mobile Director',
        tiers: [true, true, true, true, true],
      },
      {
        name: 'Brand Identity Kit & Auto Website Scanner',
        tiers: [true, true, true, true, true],
      },
      {
        name: 'UGC Video Ads & 30s Multi-Angle Stitch',
        tiers: [false, true, true, true, true],
      },
      {
        name: 'AI Marketing, Carousels & 360° Product Commercials',
        tiers: [false, true, true, true, true],
      },
      {
        name: 'AI Influencer & Consistent Character Sheets',
        tiers: [false, false, true, true, true],
      },
      {
        name: 'AI Talking Avatar & Lip-Sync Studio',
        tiers: [false, false, true, true, true],
      },
      {
        name: '3D Motion, Clay & Anime Animator (Z Animator)',
        tiers: [false, false, true, true, true],
      },
    ],
  },
  {
    category: 'Voice Cloning, AI Dubbing & Agent Automation (₹4,999+ Tier)',
    rows: [
      {
        name: 'Standard Multilingual Gemini TTS (10 Global & Indian Languages)',
        tiers: [true, true, true, true, true],
      },
      {
        name: 'Pro Expressive Voices & AI Sound Effects (SFX)',
        tiers: [false, false, true, true, true],
      },
      {
        name: 'Instant Voice Cloning & Custom Brand Voice Library',
        badge: '₹4,999+ Unlock',
        tiers: [false, false, false, true, true],
      },
      {
        name: 'AI Voice Dubbing (29+ Languages STS) & Vocal Isolator',
        badge: '₹4,999+ Unlock',
        tiers: [false, false, false, true, true],
      },
      {
        name: 'ChatGPT, Claude & Cursor MCP Server Automation',
        badge: '₹4,999+ Unlock',
        tiers: [false, false, false, true, true],
      },
    ],
  },
];

const TOTAL_FEATURE_ROWS = FEATURE_COMPARISON_GROUPS.reduce(
  (sum, g) => sum + g.rows.length,
  0
);

const COMPETITOR_COMPARISON_ROWS = [
  {
    feature: 'Billing Model',
    zerolensInr: 'One-Time Credit Packs (₹299 to ₹9,999 · Zero Auto-Renew)',
    zerolensUsd: 'One-Time Credit Packs ($4 to $109 · Zero Auto-Renew)',
    competitorInr: 'Recurring Monthly Subscription (₹860 to ₹23,900/mo)',
    competitorUsd: 'Recurring Monthly Subscription ($9 to $249/mo)',
    zlWins: true,
  },
  {
    feature: 'Unused Credits Policy',
    zerolensInr: 'Stay Valid up to 1 Full Year (No Monthly Wipe)',
    zerolensUsd: 'Stay Valid up to 1 Full Year (No Monthly Wipe)',
    competitorInr: 'Unused Monthly Credits Reset Every Billing Cycle',
    competitorUsd: 'Unused Monthly Credits Reset Every Billing Cycle',
    zlWins: true,
  },
  {
    feature: 'Creator / Studio Entry Cost',
    zerolensInr: '₹2,499 One-Time (2,600 Shorts · Valid 12 Months)',
    zerolensUsd: '$27 One-Time (2,600 Shorts · Valid 12 Months)',
    competitorInr: '~₹3,360–₹5,660 Every Month (~₹40,000–₹68,000/yr)',
    competitorUsd: '$35–$59 Every Month ($420–$708/yr)',
    zlWins: true,
  },
  {
    feature: 'Agency / High-Volume Production',
    zerolensInr: '₹9,999 One-Time · 11,500 Shorts (+1,500 Free Bonus)',
    zerolensUsd: '$109 One-Time · 11,500 Shorts (+1,500 Free Bonus)',
    competitorInr: '~₹10,080–₹23,900 Every Month (~₹1.2L–₹2.8L/yr)',
    competitorUsd: '$105–$249 Every Month ($1,260–$2,988/yr)',
    zlWins: true,
  },
  {
    feature: 'Motion Control & 5-Stage Motion Transfer',
    zerolensInr: 'Motion Control (₹999+) & Multi-Subject Motion Transfer (₹2,499+)',
    zerolensUsd: 'Motion Control ($11+) & Multi-Subject Motion Transfer ($27+)',
    competitorInr: 'Locked Behind Recurring Pro / Ultimate Monthly Plans',
    competitorUsd: 'Locked Behind Recurring Pro / Ultimate Monthly Plans',
    zlWins: true,
  },
  {
    feature: 'AI Talking-Head Reel Editor & Kinetic Captions',
    zerolensInr: 'Built-In Auto Jump Cuts, Hormozi Captions, B-Roll & SFX',
    zerolensUsd: 'Built-In Auto Jump Cuts, Hormozi Captions, B-Roll & SFX',
    competitorInr: 'Not Included (Raw Clip Generation Only)',
    competitorUsd: 'Not Included (Raw Clip Generation Only)',
    zlWins: true,
  },
  {
    feature: 'Voice Cloning, AI Voice Dubbing & Regional TTS',
    zerolensInr: 'Built-In Voice Clone, 29-Lang Dubbing & Hindi/Tamil/Kannada/Telugu',
    zerolensUsd: 'Built-In Voice Clone, 29-Lang Dubbing & Multilingual Studio TTS',
    competitorInr: 'Requires Separate Paid Voice / Dubbing Subscription',
    competitorUsd: 'Requires Separate Paid Voice / Dubbing Subscription',
    zlWins: true,
  },
  {
    feature: '360° Product Commercials, UGC Stitch & Carousels',
    zerolensInr: 'Unified in One Shorts Wallet (UGC + 360° Ads + Carousels)',
    zerolensUsd: 'Unified in One Shorts Wallet (UGC + 360° Ads + Carousels)',
    competitorInr: 'Primarily Raw Video/Image Clips (No Carousel or Teleprompter)',
    competitorUsd: 'Primarily Raw Video/Image Clips (No Carousel or Teleprompter)',
    zlWins: true,
  },
  {
    feature: 'Local & Global Checkout',
    zerolensInr: 'UPI, Rupay, Netbanking, Domestic & International Cards',
    zerolensUsd: 'International Cards, UPI & Global Instant Activation',
    competitorInr: 'USD International Credit Cards Only (+ Forex Markup)',
    competitorUsd: 'USD Recurring Card Billing Only',
    zlWins: true,
  },
];

const TRUST_PILLARS = [
  { label: 'One-Time Payment', detail: 'Zero auto-renewals or hidden monthly charges' },
  { label: 'Universal Wallet', detail: 'One Shorts balance works across every studio' },
  { label: 'Instant Tier Unlock', detail: 'Credits and pro studios unlock right after checkout' },
  { label: 'UPI & Global Cards', detail: 'Protected Razorpay checkout in INR & USD' },
];

const PRICING_FAQS = [
  {
    q: 'How is ZeroLens different from Higgsfield AI monthly subscriptions?',
    a: 'Higgsfield AI charges recurring monthly USD subscriptions ($9 to $249/mo) where unused credits expire each billing cycle. ZeroLens uses strict one-time packs (₹299/$4 to ₹9,999/$109) valid for up to 1 full year, and includes an AI Reel Editor, UGC Stitch, Carousels, Voice Cloning, and AI Voice Dubbing in one wallet.',
  },
  {
    q: 'Which pack unlocks Motion Control vs. Motion Transfer Studio?',
    a: 'Motion Control & Camera Choreography unlocks starting at Creator Pro (₹999 / $11). Full Motion Transfer Studio (swapping Character 1, Character 2, Location, and Props up to 30s) plus AI Object Swap unlocks exclusively on Studio Master (₹2,499 / $27), Director (₹4,999 / $55), and Agency Max (₹9,999 / $109).',
  },
  {
    q: 'Which features unlock on ₹4,999+ (Director and Agency Max) packs?',
    a: 'Director (₹4,999 / $55) and Agency Max (₹9,999 / $109) unlock Instant Voice Cloning, Multilingual AI Voice Dubbing (Speech-to-Speech across 29+ languages), Studio Vocal Isolator, 4K Ultra-HD Cinema, Magi-2 Reference Video, ChatGPT/Claude MCP Automation, and 7 days of Unlimited Nano Banana Lite images.',
  },
  {
    q: 'How many extra bonus Shorts do I get on Agency Max (₹9,999)?',
    a: 'Agency Max gives you 1,500 extra bonus Shorts on top of 10,000 Shorts — 11,500 total Shorts valid for 1 full year, plus 8 concurrent jobs on our Dedicated VIP Agency GPU lane.',
  },
  {
    q: 'Will my card or UPI ever be charged automatically again?',
    a: 'Never. Every pack on ZeroLens is a one-time purchase with zero recurring billing. You only top up when you want more Shorts.',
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
  const storeIsAdmin = useAppStore((state) => state.isAdmin);
  const setActiveTab = useAppStore((state) => state.setActiveTab);
  const { shorts } = useShorts();
  const countdown = useThreeDayCountdown();

  const [currency, setCurrency] = useState(() => detectDefaultCurrency());
  const [expandedCards, setExpandedCards] = useState({});
  const [showCompareTable, setShowCompareTable] = useState(true);
  const [openFaq, setOpenFaq] = useState(0);

  const isSignedIn = Boolean(userProfile?.id && userProfile.id !== 'local_admin');
  const activeTierLabel = resolveTierDisplayName(userProfile, storeIsAdmin);
  const formattedShorts = Number.isInteger(shorts)
    ? String(shorts)
    : Number(shorts || 0).toFixed(2).replace(/\.?0+$/, '');

  const isUsd = currency === 'USD';
  const formatPrice = (pack) =>
    isUsd ? `$${pack.priceUsd}` : `₹${pack.priceInr.toLocaleString('en-IN')}`;
  const formatOriginalPrice = (pack) =>
    isUsd ? `$${pack.originalPriceUsd}` : `₹${pack.originalPriceInr.toLocaleString('en-IN')}`;

  const toggleExpand = (id) => {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCheckout = (pack) => {
    if (pack?.link) {
      trackMetaEvent(
        'InitiateCheckout',
        {
          value: isUsd ? Number(pack.priceUsd || 0) : Number(pack.priceInr || 0),
          currency: isUsd ? 'USD' : 'INR',
          content_name: pack.name || pack.id,
          content_ids: [String(pack.id || pack.name || 'pack')],
          content_type: 'product',
          num_items: 1,
        },
        {
          userData: {
            email: userProfile?.email,
            externalId: userProfile?.id,
          },
        }
      );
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
              <span className="text-[#C7CDD9]">
                {isUsd
                  ? ' · Agency Max +1,500 Free Bonus Shorts (11,500 Total) · Zero Monthly Fees'
                  : ' · Agency Max +1,500 Free Bonus Shorts (11,500 Total) · Starter at ₹299'}
              </span>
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
                One-Time Packs · Zero Monthly Subscription
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-extrabold text-white text-balance sm:text-4xl">
              Pay-As-You-Go Shorts Packs. Never Lose Unused Credits.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#A7ADBC] text-pretty sm:text-base">
              Buy once and spend across AI Reel Editor, Motion Control, Motion Transfer, UGC Ads, 4K Cinema, Voice Cloning, and AI Dubbing.
            </p>
          </div>

          {/* Currency Switcher + Account Balance Pill */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Pricing currency"
              className="inline-flex items-center rounded-xl border border-white/10 bg-[#11131A] p-1"
            >
              <button
                type="button"
                onClick={() => setCurrency('INR')}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
                  !isUsd ? 'bg-[#D5FF40] text-[#08090C]' : 'text-[#A7ADBC] hover:text-white'
                )}
              >
                🇮🇳 INR (₹)
              </button>
              <button
                type="button"
                onClick={() => setCurrency('USD')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
                  isUsd ? 'bg-[#D5FF40] text-[#08090C]' : 'text-[#A7ADBC] hover:text-white'
                )}
              >
                <Globe className="size-3" />
                <span>Global ($ USD)</span>
              </button>
            </div>

            {isSignedIn ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#11131A] px-3.5 py-2.5">
                <UserCheck className="size-4 text-[#00FF87]" />
                <span className="rounded bg-[#D5FF40]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#D5FF40]">
                  {activeTierLabel}
                </span>
                <span className="font-mono text-sm font-bold text-[#D5FF40] tabular-nums">
                  {formattedShorts} Shorts
                </span>
              </div>
            ) : (
              <div className="flex w-full flex-col gap-2.5 rounded-xl border border-white/10 bg-[#11131A] p-3 sm:w-auto sm:flex-row sm:items-center sm:px-4 sm:py-2">
                <div className="flex items-center gap-2 text-xs text-[#C2C7D4]">
                  <Lock className="size-3.5 shrink-0 text-[#D5FF40]" />
                  <span>Sign in first for instant credit sync.</span>
                </div>
                <button
                  type="button"
                  onClick={() => redirectToAuthForGeneration({ returnTab: 'pricing', silentToast: true })}
                  className="inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#D5FF40] via-[#9CFF57] to-[#00FF87] px-3.5 py-1.5 text-xs font-extrabold text-[#08090C] shadow-[0_0_16px_rgba(213,255,64,0.28)] transition-all duration-150 hover:brightness-110 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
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
                          {formatPrice(pack)}
                        </span>
                        <span className="font-mono text-sm text-[#858B9E] line-through tabular-nums">
                          {formatOriginalPrice(pack)}
                        </span>
                        <span className="text-xs font-medium text-[#8E94A6]">
                          one-time {isUsd ? `(₹${pack.priceInr.toLocaleString('en-IN')})` : `(~$${pack.priceUsd})`}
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
                        {pack.allFeatures.map((extra) => {
                          const isNote = extra.startsWith('Note:');
                          return (
                            <li
                              key={extra}
                              className={cn(
                                'flex items-start gap-2.5 text-xs',
                                isNote ? 'text-[#8E94A6]' : 'text-[#A7ADBC]'
                              )}
                            >
                              {isNote ? (
                                <Minus className="mt-0.5 size-3.5 shrink-0 text-[#666D80]" />
                              ) : (
                                <Check className="mt-0.5 size-3.5 shrink-0 text-[#D5FF40]" />
                              )}
                              <span className="leading-snug">{extra}</span>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleExpand(pack.id)}
                      aria-expanded={isExpanded}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#A7ADBC] transition-colors duration-150 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] rounded"
                    >
                      <span>{isExpanded ? 'Hide Details' : `See All Included Features (${pack.allFeatures.length})`}</span>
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

        {/* High-Volume Director & Agency Max Packs (₹4,999+ Exclusive Unlocks) */}
        <section aria-label="High-volume packs" className="mt-8">
          <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-xs font-semibold uppercase text-[#D5FF40]">
                ₹4,999+ Power Tiers · Voice Clone, AI Dubbing &amp; Agency Volume
              </p>
              <h2 className="mt-1 text-xl font-bold text-white sm:text-2xl">
                Director &amp; Agency Max (+1,500 Extra Bonus Shorts)
              </h2>
            </div>
            <span className="text-xs text-[#8E94A6]">
              Unlocks Instant Voice Cloning, Multilingual AI Dubbing, 4K Cinema, MCP &amp; 7 Days Unlimited Lite
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
            {SCALE_PACKS.map((pack) => {
              const isExpanded = Boolean(expandedCards[pack.id]);
              const isAgency = pack.id === 'pack_agency';
              return (
                <div
                  key={pack.id}
                  className={cn(
                    'flex flex-col justify-between rounded-2xl border p-5 sm:p-6',
                    isAgency
                      ? 'border-amber-400/45 bg-gradient-to-b from-[#1B160D] via-[#12131A] to-[#0E1016] shadow-[0_0_28px_rgba(251,191,36,0.1)]'
                      : 'border-cyan-400/35 bg-[#11131A]'
                  )}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <h3 className="text-lg font-bold text-white">{pack.name}</h3>
                        <span
                          className={cn(
                            'rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase',
                            isAgency
                              ? 'border-amber-300/45 bg-amber-400/15 text-amber-200'
                              : 'border-[#D5FF40]/35 bg-[#D5FF40]/10 text-[#D5FF40]'
                          )}
                        >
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
                        <div className="flex items-baseline gap-2.5 flex-wrap">
                          <span className="text-3xl font-extrabold text-white tabular-nums">
                            {formatPrice(pack)}
                          </span>
                          <span className="font-mono text-sm text-[#787E90] line-through tabular-nums">
                            {formatOriginalPrice(pack)}
                          </span>
                          <span className="text-xs text-[#8E94A6]">
                            one-time {isUsd ? `(₹${pack.priceInr.toLocaleString('en-IN')})` : `(~$${pack.priceUsd})`}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 font-mono font-bold text-[#D5FF40] tabular-nums">
                            <Zap className="size-3.5 fill-current" />
                            {pack.credits.toLocaleString('en-IN')} Shorts
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#00FF87]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#00FF87]">
                            <Gift className="size-3" />
                            {pack.bonus}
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
                      <span>{isExpanded ? 'Hide Details' : `See All Included Features (${pack.allFeatures.length})`}</span>
                      <ChevronDown className={cn('size-3.5 transition-transform duration-150', isExpanded && 'rotate-180')} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCheckout(pack)}
                    className={cn(
                      'mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-extrabold transition-all duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
                      isAgency
                        ? 'bg-gradient-to-r from-amber-300 via-[#D5FF40] to-[#00FF87] text-[#08090C] shadow-[0_0_22px_rgba(251,191,36,0.28)] hover:brightness-105'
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

        {/* Complete Studio Feature Breakdown Dropdown (Grouped Matrix) */}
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
                  Compare All {TOTAL_FEATURE_ROWS} AI Video, Motion Transfer, Voice Dubbing &amp; Bonus Features Across Plans
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D5FF40] via-[#9CFF57] to-[#00FF87] px-3.5 py-2 text-xs font-extrabold text-[#08090C] shrink-0">
                <span>{showCompareTable ? 'Hide Matrix' : 'Expand Matrix'}</span>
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
                <table className="w-full min-w-[740px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-white/[0.08] bg-[#0B0D13]">
                      <th className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-[#9FA5B5]">
                        ZeroLens Studio Feature &amp; Extra Bonus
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
                            <span className="font-mono text-[10px] text-[#8E94A6] tabular-nums">
                              {isUsd ? plan.priceUsd : plan.priceInr}
                            </span>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {FEATURE_COMPARISON_GROUPS.map((group) => (
                      <React.Fragment key={group.category}>
                        <tr className="bg-[#0D1018]">
                          <td
                            colSpan={6}
                            className="px-5 py-2 font-mono text-[11px] font-extrabold uppercase tracking-wider text-[#D5FF40]"
                          >
                            {group.category}
                          </td>
                        </tr>
                        {group.rows.map((row) => (
                          <tr key={row.name} className="hover:bg-white/[0.02] transition-colors">
                            <td className="px-5 py-3 text-xs font-medium text-[#DCE0EA] sm:text-[13px]">
                              <div className="flex flex-wrap items-center gap-2">
                                <span>{row.name}</span>
                                {row.badge && (
                                  <span className="rounded bg-[#D5FF40]/12 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#D5FF40]">
                                    {row.badge}
                                  </span>
                                )}
                              </div>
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
                                    <span className="inline-flex items-center justify-center rounded-md border border-[#D5FF40]/30 bg-[#D5FF40]/10 px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#D5FF40] tabular-nums whitespace-nowrap">
                                      {val}
                                    </span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Competitor Comparison: ZeroLens vs. Higgsfield AI */}
        <section aria-label="ZeroLens vs Higgsfield AI comparison" className="mt-10">
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0E1118]">
            <div className="flex flex-col gap-3 border-b border-white/[0.08] bg-gradient-to-r from-[#172011] via-[#111622] to-[#13111E] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div>
                <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#00FF87]">
                  <Sparkles className="size-3.5" />
                  <span>Competitor Price &amp; Workflow Comparison</span>
                </div>
                <h2 className="mt-1 text-lg font-extrabold text-white sm:text-2xl text-balance">
                  ZeroLens vs. Higgsfield AI: Stop Paying Monthly For Expiring Credits
                </h2>
                <p className="mt-1 text-xs text-[#A7ADBC] sm:text-sm text-pretty">
                  Higgsfield charges recurring monthly USD subscriptions where unused credits reset every 30 days. ZeroLens gives you cinema, Motion Transfer, UGC ads, reel editing, and voice dubbing in one-time packs valid up to 1 year.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href="/blog/zerolens-vs-higgsfield-ai-pricing-comparison"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D5FF40]/40 bg-[#D5FF40]/10 px-3.5 py-2 text-xs font-bold text-[#D5FF40] transition-colors hover:bg-[#D5FF40] hover:text-[#08090C]"
                >
                  <BookOpen className="size-3.5" />
                  <span>Read Full Comparison Blog</span>
                </a>
                <a
                  href="/higgsfield-alternative"
                  className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-white/30"
                >
                  <span>Higgsfield Alternative Guide</span>
                  <ArrowRight className="size-3.5" />
                </a>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#0A0C12]">
                    <th className="w-[26%] px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-[#9FA5B5]">
                      Pricing &amp; Capability
                    </th>
                    <th className="w-[39%] bg-[#D5FF40]/[0.06] px-5 py-3.5 text-xs font-extrabold uppercase tracking-wider text-[#D5FF40]">
                      ZeroLens AI Studio (One-Time Pack)
                    </th>
                    <th className="w-[35%] px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-[#9FA5B5]">
                      Higgsfield AI (Monthly Subscription)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {COMPETITOR_COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-3.5 text-xs font-bold text-white sm:text-[13px]">
                        {row.feature}
                      </td>
                      <td className="bg-[#D5FF40]/[0.04] px-5 py-3.5 text-xs text-[#E8ECF4] sm:text-[13px]">
                        <div className="flex items-start gap-2">
                          <span className="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-[#00FF87]/20 text-[#00FF87]">
                            <Check className="size-3 stroke-[2.75]" />
                          </span>
                          <span className="font-semibold">
                            {isUsd ? row.zerolensUsd : row.zerolensInr}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#9FA5B5] sm:text-[13px]">
                        <div className="flex items-start gap-2">
                          <X className="mt-0.5 size-4 shrink-0 text-rose-400/80" />
                          <span>{isUsd ? row.competitorUsd : row.competitorInr}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
                <span>Billing &amp; Unlocks FAQ</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-white sm:text-2xl">
                Questions Before You Top Up
              </h2>
              <p className="mt-2 text-sm text-[#9FA5B5] text-pretty">
                Transparent pay-as-you-go packs in INR and USD with instant tier unlocks.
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
