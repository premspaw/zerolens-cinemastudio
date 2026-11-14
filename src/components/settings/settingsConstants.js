export const SHORTS_RATE_GUIDE = [
  {
    id: 'reel',
    label: 'AI Reel (15s)',
    cost: '2–9⚡',
    detail: 'Depends on AI engine',
    color: 'text-[#D5FF40] bg-[#D5FF40]/10 border-[#D5FF40]/25'
  },
  {
    id: 'video',
    label: 'UGC Video (4–5s)',
    cost: '20–35⚡',
    detail: 'Omni Flash / Kling Motion',
    color: 'text-cyan-300 bg-cyan-500/10 border-cyan-500/25'
  },
  {
    id: 'upscale',
    label: '4K AI Upscale',
    cost: '2⚡',
    detail: 'Per image or frame',
    color: 'text-violet-300 bg-violet-500/10 border-violet-500/25'
  },
  {
    id: 'audio',
    label: 'Voiceover & SFX',
    cost: 'Included',
    detail: 'Built-in neural audio',
    color: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25'
  }
];

export const CREDIT_PACKS = [
  {
    id: 'pack_starter',
    tier: 'core',
    name: 'Starter Fuel',
    tagline: 'Try AI Reels, UGC videos, and product photos with zero commitment.',
    credits: 250,
    bonusLabel: null,
    price: '₹299',
    originalPrice: '₹399',
    perCredit: '₹1.20 / Short',
    discount: '25% OFF',
    savings: 'Save ₹100',
    popular: false,
    badge: 'Quick Start',
    link: 'https://rzp.io/rzp/WhaNtMa',
    accent: 'sky',
    cardClass: 'bg-[#11141D] border-sky-500/30 hover:border-sky-400/60',
    badgeClass: 'bg-sky-500/15 text-sky-300 border border-sky-500/30',
    buttonClass: 'bg-white/10 hover:bg-white/20 text-white border border-white/15',
    deliverables: [
      { label: 'AI Reels (15s)', value: '30–125 Reels' },
      { label: '10s UGC Video Ads', value: '~8 Ads' },
      { label: 'AI Studio Photos', value: '250+ Photos' },
      { label: 'Remix & Object Swap', value: 'Included' },
      { label: 'Credits Validity', value: 'Never Expires' }
    ]
  },
  {
    id: 'pack_creator',
    tier: 'core',
    name: 'Creator Pro',
    tagline: 'Best value for creators shipping daily reels, ads, and 4K visuals.',
    credits: 1000,
    bonusLabel: null,
    price: '₹999',
    originalPrice: '₹1,499',
    perCredit: '₹1.00 / Short',
    discount: '33% OFF',
    savings: 'Save ₹500',
    popular: true,
    badge: 'Most Popular',
    link: 'https://rzp.io/rzp/4U0cJGRV',
    accent: 'lime',
    cardClass: 'bg-[#121610] border-[#D5FF40]/70 hover:border-[#D5FF40] ring-1 ring-[#D5FF40]/20',
    badgeClass: 'bg-[#D5FF40] text-black font-bold',
    buttonClass: 'bg-[#D5FF40] hover:bg-[#e4ff70] text-black font-bold',
    deliverables: [
      { label: 'AI Reels (15s)', value: '125–500 Reels' },
      { label: '10s UGC Video Ads', value: '~33 Ads' },
      { label: 'AI Studio Photos', value: '1,000+ Photos' },
      { label: 'Remix & Object Swap', value: 'Included' },
      { label: 'Credits Validity', value: 'Never Expires' }
    ]
  },
  {
    id: 'pack_studio',
    tier: 'core',
    name: 'Studio Master',
    tagline: 'High-capacity pack with +100 bonus Shorts for active studios.',
    credits: 2600,
    bonusLabel: '+100 Bonus',
    price: '₹2,499',
    originalPrice: '₹3,499',
    perCredit: '₹0.96 / Short',
    discount: '29% OFF',
    savings: 'Save ₹1,000',
    popular: false,
    badge: '+100 Bonus Shorts',
    link: 'https://rzp.io/rzp/nM3CK28p',
    accent: 'violet',
    cardClass: 'bg-[#14111D] border-violet-500/35 hover:border-violet-400/65',
    badgeClass: 'bg-violet-500/15 text-violet-300 border border-violet-500/35',
    buttonClass: 'bg-violet-500 hover:bg-violet-400 text-white font-semibold',
    deliverables: [
      { label: 'AI Reels (15s)', value: '325–1,300 Reels' },
      { label: '10s UGC Video Ads', value: '~86 Ads' },
      { label: 'Nano Banana Lite', value: 'Unlimited 7 Days', highlight: true },
      { label: 'AI Studio Photos', value: '2,600+ Photos' },
      { label: 'Credits Validity', value: 'Never Expires' }
    ]
  },
  {
    id: 'pack_enterprise',
    tier: 'volume',
    name: 'Enterprise Bulk',
    tagline: 'Built for production teams running multi-brand campaigns with priority queues.',
    credits: 5500,
    bonusLabel: '+500 Bonus',
    price: '₹4,999',
    originalPrice: '₹6,999',
    perCredit: '₹0.91 / Short',
    discount: '29% OFF',
    savings: 'Save ₹2,000',
    popular: false,
    badge: 'Best Value · +500 Bonus',
    link: 'https://rzp.io/rzp/bcCR05bt',
    accent: 'cyan',
    cardClass: 'bg-[#0F151A] border-cyan-500/35 hover:border-cyan-400/65',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/35',
    buttonClass: 'bg-cyan-400 hover:bg-cyan-300 text-black font-semibold',
    deliverables: [
      { label: '10s UGC Video Ads', value: '~183 Ads' },
      { label: 'Nano Banana Lite', value: 'Unlimited 7 Days', highlight: true },
      { label: 'AI Studio Photos', value: '5,500+ Photos' },
      { label: 'Queue Priority', value: 'Priority Rendering' }
    ]
  },
  {
    id: 'pack_agency',
    tier: 'volume',
    name: 'Agency Max',
    tagline: 'Maximum agency volume with +1,000 bonus Shorts and dedicated GPU lanes.',
    credits: 11000,
    bonusLabel: '+1,000 Bonus',
    price: '₹9,999',
    originalPrice: '₹14,999',
    perCredit: '₹0.91 / Short',
    discount: '33% OFF',
    savings: 'Save ₹5,000',
    popular: false,
    badge: 'Max Volume · +1,000 Bonus',
    link: 'https://rzp.io/rzp/fLdtNkEx',
    accent: 'amber',
    cardClass: 'bg-[#17130E] border-amber-500/35 hover:border-amber-400/65',
    badgeClass: 'bg-amber-500/15 text-amber-300 border border-amber-500/35',
    buttonClass: 'bg-amber-400 hover:bg-amber-300 text-black font-semibold',
    deliverables: [
      { label: '10s UGC Video Ads', value: '~366 Ads' },
      { label: 'Nano Banana Lite', value: 'Unlimited 7 Days', highlight: true },
      { label: 'AI Studio Photos', value: '11,000+ Photos' },
      { label: 'Queue Priority', value: 'Dedicated VIP Lane' }
    ]
  }
];
