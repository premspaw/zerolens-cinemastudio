export const SHORTS_RATE_GUIDE = [
  {
    id: 'ugc_ad',
    label: 'UGC / Product Ad (5–10s)',
    cost: '~70⚡ avg',
    detail: 'Omni Flash 1.2 (8⚡/s HD) / Seedance',
    color: 'text-cyan-300 bg-cyan-500/10 border-cyan-500/25'
  },
  {
    id: 'reel',
    label: 'AI Reel Edit',
    cost: '2–9⚡',
    detail: 'Depends on AI engine',
    color: 'text-[#D5FF40] bg-[#D5FF40]/10 border-[#D5FF40]/25'
  },
  {
    id: 'image',
    label: 'AI Studio Image',
    cost: '0.5–3⚡',
    detail: 'Nano Banana / GPT 2.5',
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
    tagline: 'Try 5–10s UGC ads, product shoots, and AI photos with zero commitment.',
    credits: 300,
    validity: 'Valid 3 Months',
    validityDays: 90,
    bonusLabel: null,
    price: '₹299',
    originalPrice: '₹399',
    discount: '25% OFF',
    savings: 'Save ₹100',
    popular: false,
    badge: 'Quick Start',
    link: 'https://rzp.io/rzp/57B8aajk',
    accent: 'sky',
    cardClass: 'bg-[#11141D] border-sky-500/30 hover:border-sky-400/60',
    badgeClass: 'bg-sky-500/15 text-sky-300 border border-sky-500/30',
    buttonClass: 'bg-white/10 hover:bg-white/20 text-white border border-white/15',
    deliverables: [
      { label: 'AI Reel Edits & Captions', value: 'Included' },
      { label: 'Gemini Omni Flash Video', value: '4–6 Clips' },
      { label: 'AI Studio Images', value: '300+ Photos' },
      { label: 'Standard Voiceovers', value: 'Included' },
      { label: 'Credits Validity', value: '3 Months' }
    ]
  },
  {
    id: 'pack_creator',
    tier: 'core',
    name: 'Creator Pro',
    tagline: 'Best value for weekly UGC ads, Motion Control, and product shoots.',
    credits: 1000,
    validity: 'Valid 6 Months',
    validityDays: 180,
    bonusLabel: null,
    price: '₹999',
    originalPrice: '₹1,499',
    discount: '33% OFF',
    savings: 'Save ₹500',
    popular: false,
    badge: 'Creator Favorite',
    link: 'https://rzp.io/rzp/7QeXsmHJ',
    accent: 'lime',
    cardClass: 'bg-[#121610] border-[#D5FF40]/70 hover:border-[#D5FF40] ring-1 ring-[#D5FF40]/20',
    badgeClass: 'bg-[#D5FF40] text-black font-bold',
    buttonClass: 'bg-[#D5FF40] hover:bg-[#e4ff70] text-black font-bold',
    deliverables: [
      { label: '5–10s UGC Video Ads', value: '~14 Ads' },
      { label: 'Motion Control & Seedance', value: 'Unlocked' },
      { label: 'AI Studio Images', value: '1,000+ Photos' },
      { label: 'Commercial Product Ads', value: 'Unlocked' },
      { label: 'Credits Validity', value: '6 Months' }
    ]
  },
  {
    id: 'pack_studio',
    tier: 'core',
    name: 'Studio Master',
    tagline: 'Unlocks Motion Transfer, Object Swap, AI Influencers + 100 bonus Shorts.',
    credits: 2600,
    validity: 'Valid 1 Year',
    validityDays: 365,
    bonusLabel: '+100 Bonus',
    price: '₹2,499',
    originalPrice: '₹3,499',
    discount: '29% OFF',
    savings: 'Save ₹1,000',
    popular: true,
    badge: 'Most Popular · +100 Bonus',
    link: 'https://rzp.io/rzp/hqAHDjU',
    accent: 'violet',
    cardClass: 'bg-[#14111D] border-violet-500/35 hover:border-violet-400/65',
    badgeClass: 'bg-violet-500/15 text-violet-300 border border-violet-500/35',
    buttonClass: 'bg-violet-500 hover:bg-violet-400 text-white font-semibold',
    deliverables: [
      { label: 'Motion Transfer & Swap', value: 'Unlocked', highlight: true },
      { label: '5–10s UGC Video Ads', value: '~37 Ads' },
      { label: 'Nano Banana Lite', value: 'Unlimited 3 Days', highlight: true },
      { label: 'AI Studio Images', value: '2,600+ Photos' },
      { label: 'Credits Validity', value: '1 Year' }
    ]
  },
  {
    id: 'pack_enterprise',
    tier: 'volume',
    name: 'Director',
    tagline: 'Unlocks Instant Voice Cloning, AI Voice Dubbing, 4K Cinema & MCP.',
    credits: 5500,
    validity: 'Valid 1 Year',
    validityDays: 365,
    bonusLabel: '+500 Bonus',
    price: '₹4,999',
    originalPrice: '₹6,999',
    discount: '29% OFF',
    savings: 'Save ₹2,000',
    popular: false,
    badge: 'Best Value · +500 Bonus',
    link: 'https://rzp.io/rzp/VdFqcpT',
    accent: 'cyan',
    cardClass: 'bg-[#0F151A] border-cyan-500/35 hover:border-cyan-400/65',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/35',
    buttonClass: 'bg-cyan-400 hover:bg-cyan-300 text-black font-semibold',
    deliverables: [
      { label: 'Voice Clone & AI Dubbing', value: 'Unlocked', highlight: true },
      { label: '5–10s UGC Video Ads', value: '~78 Ads' },
      { label: 'Nano Banana Lite', value: 'Unlimited 7 Days', highlight: true },
      { label: 'AI Studio Images', value: '5,500+ Photos' },
      { label: 'Credits Validity', value: '1 Year' },
      { label: 'Queue Priority', value: 'Priority Rendering' }
    ]
  },
  {
    id: 'pack_agency',
    tier: 'volume',
    name: 'Agency Max',
    tagline: 'Maximum agency volume with +1,500 bonus Shorts (11,500 total) and VIP GPU lanes.',
    credits: 11500,
    validity: 'Valid 1 Year',
    validityDays: 365,
    bonusLabel: '+1,500 Bonus',
    price: '₹9,999',
    originalPrice: '₹14,999',
    discount: '33% OFF',
    savings: 'Save ₹5,000',
    popular: false,
    badge: 'Max Volume · +1,500 Bonus',
    link: 'https://rzp.io/rzp/Kei6USE',
    accent: 'amber',
    cardClass: 'bg-[#17130E] border-amber-500/35 hover:border-amber-400/65',
    badgeClass: 'bg-amber-500/15 text-amber-300 border border-amber-500/35',
    buttonClass: 'bg-amber-400 hover:bg-amber-300 text-black font-semibold',
    deliverables: [
      { label: 'Voice Clone & AI Dubbing', value: 'Unlocked', highlight: true },
      { label: '5–10s UGC Video Ads', value: '~164 Ads' },
      { label: 'Nano Banana Lite', value: 'Unlimited 7 Days', highlight: true },
      { label: 'AI Studio Images', value: '11,500+ Photos' },
      { label: 'Credits Validity', value: '1 Year' },
      { label: 'Queue Priority', value: 'Dedicated VIP Lane' }
    ]
  }
];
