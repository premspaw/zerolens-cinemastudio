export const SHORTS_RATE_GUIDE = [
  {
    id: 'ugc_ad',
    label: 'UGC / Product Ad (5–10s)',
    cost: '~70⚡ avg',
    detail: 'Omni Flash 1.2 (9⚡/s HD) / Seedance',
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
    cost: '5–27⚡',
    detail: 'Lite 5⚡ · NB2 9⚡ · GPT 6–8⚡',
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
    link: 'https://rzp.io/rzp/WhaNtMa',
    accent: 'sky',
    cardClass: 'bg-[#11141D] border-sky-500/30 hover:border-sky-400/60',
    badgeClass: 'bg-sky-500/15 text-sky-300 border border-sky-500/30',
    buttonClass: 'bg-white/10 hover:bg-white/20 text-white border border-white/15',
    deliverables: [
      { label: '5–10s UGC Video Ads', value: '4–6 Ads' },
      { label: 'Product Ads (5–10s)', value: '4–5 Ads' },
      { label: 'AI Studio Images', value: '300+ Photos' },
      { label: 'Remix & Object Swap', value: 'Included' },
      { label: 'Credits Validity', value: '3 Months' }
    ]
  },
  {
    id: 'pack_creator',
    tier: 'core',
    name: 'Creator Pro',
    tagline: 'Best value for creators shipping weekly UGC ads, product shoots, and photos.',
    credits: 1000,
    validity: 'Valid 6 Months',
    validityDays: 180,
    bonusLabel: null,
    price: '₹999',
    originalPrice: '₹1,499',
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
      { label: '5–10s UGC Video Ads', value: '~14 Ads' },
      { label: 'Product Ads (5–10s)', value: '~14 Ads' },
      { label: 'AI Studio Images', value: '1,000+ Photos' },
      { label: 'Remix & Object Swap', value: 'Included' },
      { label: 'Credits Validity', value: '6 Months' }
    ]
  },
  {
    id: 'pack_studio',
    tier: 'core',
    name: 'Studio Master',
    tagline: 'High-capacity pack with +100 bonus Shorts and 7 days unlimited Lite images.',
    credits: 2600,
    validity: 'Valid 1 Year',
    validityDays: 365,
    bonusLabel: '+100 Bonus',
    price: '₹2,499',
    originalPrice: '₹3,499',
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
      { label: '5–10s UGC Video Ads', value: '~37 Ads' },
      { label: 'Product Ads (5–10s)', value: '~37 Ads' },
      { label: 'Nano Banana Lite', value: 'Unlimited 7 Days', highlight: true },
      { label: 'AI Studio Images', value: '2,600+ Photos' },
      { label: 'Credits Validity', value: '1 Year' }
    ]
  },
  {
    id: 'pack_enterprise',
    tier: 'volume',
    name: 'Enterprise Bulk',
    tagline: 'Built for production teams running multi-brand campaigns with priority queues.',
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
    link: 'https://rzp.io/rzp/bcCR05bt',
    accent: 'cyan',
    cardClass: 'bg-[#0F151A] border-cyan-500/35 hover:border-cyan-400/65',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/35',
    buttonClass: 'bg-cyan-400 hover:bg-cyan-300 text-black font-semibold',
    deliverables: [
      { label: '5–10s UGC Video Ads', value: '~78 Ads' },
      { label: 'Product Ads (5–10s)', value: '~78 Ads' },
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
    tagline: 'Maximum agency volume with +1,000 bonus Shorts and dedicated GPU lanes.',
    credits: 11000,
    validity: 'Valid 1 Year',
    validityDays: 365,
    bonusLabel: '+1,000 Bonus',
    price: '₹9,999',
    originalPrice: '₹14,999',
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
      { label: '5–10s UGC Video Ads', value: '~157 Ads' },
      { label: 'Product Ads (5–10s)', value: '~157 Ads' },
      { label: 'Nano Banana Lite', value: 'Unlimited 7 Days', highlight: true },
      { label: 'AI Studio Images', value: '11,000+ Photos' },
      { label: 'Credits Validity', value: '1 Year' },
      { label: 'Queue Priority', value: 'Dedicated VIP Lane' }
    ]
  }
];
