// ─── SCRIPT TONES ─────────────────────────────────────────────────────────────
// Human-first UGC tones — written to produce natural spoken dialogue,
// not marketing copy. Every prompt instructs the AI to write AS a person
// speaking on camera, not about a technique.

export interface ScriptTone {
  name: string;
  icon: string;
  description: string;
  prompt: string;
  category: string;
}

export const SCRIPT_TONES: Record<string, ScriptTone> = {

  creator_pov: {
    category: 'Creator Formats',
    name: 'POV Moment',
    icon: '🎥',
    description: 'A recognizable situation with a clear payoff',
    prompt:
      `Open inside a specific situation the intended viewer recognizes. Make the first line and visible action feel connected. Use a small curiosity gap, then resolve it with the product demonstration or useful detail. Do not force the phrase "POV" or invent a trend.`,
  },

  hands_on_demo: {
    category: 'Creator Formats',
    name: 'Show, Don’t Tell',
    icon: '👐',
    description: 'Dialogue follows a simple product demonstration',
    prompt:
      `Build the script around one clear, physically filmable product action. Let each spoken line explain what the viewer is seeing and why it matters. Use one benefit at a time, keep claims grounded in the brief, and finish with a natural next step only when requested.`,
  },

  routine_fit: {
    category: 'Lifestyle',
    name: 'Fits My Routine',
    icon: '☀️',
    description: 'A practical product moment inside a daily routine',
    prompt:
      `Place one product action inside a believable routine supplied by the user. Use present tense and a concrete setting detail, then explain the practical fit in plain language. Avoid invented schedules, personal outcomes, or aesthetic filler.`,
  },

  // ── MARKETING ──────────────────────────────────────────────────────────────
  viral_marketing: {
    category: 'Marketing',
    name: 'Creator Hook',
    icon: '🔥',
    description: 'A product-specific opening with an earned payoff',
    prompt:
      `Write a fresh, product-specific creator opening: a visible action, concrete friction, useful contrast, or precise observation. Speak to one viewer as if filming in the moment. Build curiosity, then pay it off clearly inside the selected duration. Use natural wording and an honest level of energy. Do not copy catchphrases, force slang, fake surprise, invent a personal result, or use a generic question.`,
  },

  luxury_sales: {
    category: 'Marketing',
    name: 'Quiet Luxury',
    icon: '💎',
    description: 'Tactile details and calm confidence',
    prompt:
      `Use calm, measured speech and one or two precise sensory details that can be seen or supported by the product brief. Connect the detail to a practical benefit without listing specifications. Let confidence come from restraint and a clear demonstration, not status language or invented personal experience.`,
  },

  direct_response: {
    category: 'Marketing',
    name: 'Problem → Fix',
    icon: '🎯',
    description: 'Names the pain, gives the answer',
    prompt:
      `Start with one specific, everyday frustration supplied by the user. Show the product being used to address it, then state only the benefit supported by the product details or brief. Keep the payoff modest and credible; never invent a personal result, timeline, guarantee, or urgency.`,
  },

  social_proof: {
    category: 'Marketing',
    name: 'Word of Mouth',
    icon: '⭐',
    description: 'A grounded discovery, without fake popularity claims',
    prompt:
      `Frame this as a clear, low-pressure recommendation. Use audience adoption, reviews, or popularity only when the brief provides evidence. Otherwise make it a discovery without claiming the creator used the product or that everybody is buying it. Keep the reason for recommending it specific.`,
  },

  // ── STORYTELLING ───────────────────────────────────────────────────────────
  emotional_story: {
    category: 'Storytelling',
    name: 'Real Talk',
    icon: '❤️',
    description: 'Vulnerable, honest, human',
    prompt:
      `Build a compact three-beat story: a concrete moment, the choice or demonstration, and an honest takeaway. Use a human detail from the brief; do not invent a private memory, hardship, testimonial, or result. Let the product enter naturally and keep the creator voice intimate, clear, and easy to perform.`,
  },

  hero_journey: {
    category: 'Storytelling',
    name: 'Glow-Up Arc',
    icon: '🦸',
    description: 'Before → struggle → transformation',
    prompt:
      `Use a small, believable before-to-after arc only when the user supplies evidence for both states. Show the practical turning point through an action or demonstration. Never invent a timeline, repeated product use, transformation, or testimonial. End with a grounded takeaway rather than a motivational slogan.`,
  },

  // ── EDUCATIONAL ────────────────────────────────────────────────────────────
  educational: {
    category: 'Educational',
    name: 'Let Me Show You',
    icon: '📚',
    description: 'Helpful, clear, step-by-step',
    prompt:
      `Write like a knowledgeable friend explaining something while they do it. 
      Conversational but clear. "So first you just—" / "the key thing here is—" / "and this is the part most people skip". 
      One idea per sentence. No jargon unless you explain it immediately. 
      Sounds like a voice note, not a manual.`,
  },

  expert_tips: {
    category: 'Educational',
    name: 'Insider Intel',
    icon: '💡',
    description: 'Sounds like they actually know their stuff',
    prompt:
      `Write like someone who genuinely knows this topic deeply and is sharing the things they wish they'd known earlier. 
      Specific details, not general advice. 
      "Most people do X — but actually Y is why it works." 
      No "pro tip" labels — just drop the knowledge naturally. 
      Confident but not arrogant. They've earned it.`,
  },

  myth_busting: {
    category: 'Educational',
    name: 'That\'s Actually Wrong',
    icon: '🔬',
    description: 'Calls out the misinformation',
    prompt:
      `Write like someone who just learned something that changed their mind and they can't believe they didn't know sooner. 
      Start with the wrong belief stated plainly — "okay so everyone says X". 
      Then the reframe: "but here's what's actually happening—". 
      Sounds a little indignant, a little excited. Like they're correcting a record.`,
  },

  // ── LIFESTYLE ──────────────────────────────────────────────────────────────
  casual_vlog: {
    category: 'Lifestyle',
    name: 'Creator Diary',
    icon: '📹',
    description: 'Loose, conversational, but still shaped',
    prompt:
      `Write like a creator sharing one useful moment from their day. Keep the phrasing conversational and lightly spontaneous, but preserve a clear beginning, one main thought, and a satisfying close. Avoid filler, digressions, fake diary details, and polished ad-copy cadence.`,
  },

  day_in_life: {
    category: 'Lifestyle',
    name: 'Day In My Life',
    icon: '🌅',
    description: 'Grounded, routine, real',
    prompt:
      `Write like someone narrating their morning or afternoon as it happens. 
      Present tense. Specific small details ("made my third coffee", "couldn't find my keys again"). 
      The product fits into the routine naturally — not a big reveal, just part of the day. 
      Feels like you're watching a real person's real life, not a curated aesthetic.`,
  },

  lifestyle_aspirational: {
    category: 'Lifestyle',
    name: 'Soft Life',
    icon: '✨',
    description: 'Elevated, intentional, peaceful',
    prompt:
      `Write like someone who has figured out their version of a good life and is quietly sharing it. 
      Slow sentences. Sensory language ("the smell of it", "the way the light hits"). 
      Not bragging — just appreciating. 
      "This is the kind of thing that makes a Tuesday feel different." 
      Calm, warm, unhurried.`,
  },

  // ── ENTERTAINMENT ──────────────────────────────────────────────────────────
  comedy_skit: {
    category: 'Entertainment',
    name: 'Funny Take',
    icon: '😂',
    description: 'Timing, timing, timing',
    prompt:
      `Write like a comedian setting up a bit. 
      The setup is relatable (everyone's been there). The punchline is unexpected but instantly makes sense. 
      Short sentences for punch. Longer sentence for buildup. 
      "You know when you—" / "and then — nothing. just. nothing." 
      The product is part of the joke, not a break from it. Dry or absurd, not forced.`,
  },

  reaction_commentary: {
    category: 'Entertainment',
    name: 'Hot Take',
    icon: '🗣️',
    description: 'Opinionated, direct, no filter',
    prompt:
      `Write like someone who has a strong opinion and zero hesitation about sharing it. 
      Punchy, declarative sentences. A little provocative. 
      "I'm just going to say what everyone's thinking." 
      They might be wrong. They don't care. 
      The energy is confident, maybe slightly unhinged. Entertaining first, informative if it fits.`,
  },

  // ── NICHE ──────────────────────────────────────────────────────────────────
  unboxing_review: {
    category: 'Niche',
    name: 'Unboxing Review',
    icon: '📦',
    description: 'Genuine first impressions, unfiltered',
    prompt:
      `Write like someone experiencing the product for the first time on camera. 
      Real-time reactions. Genuine surprises. 
      "Oh — okay, that's actually—" / "wait this is nicer than I thought". 
      Include one thing that wasn't expected. One thing that could be better. 
      Honest, not hyped. The enthusiasm is real because the product earns it.`,
  },

  comparison: {
    category: 'Niche',
    name: 'I Tried Both',
    icon: '⚖️',
    description: 'First-hand comparison, clear verdict',
    prompt:
      `Write like someone who actually used both options for a real amount of time and has a real opinion. 
      No corporate hedging. Give the verdict clearly. 
      "Look, X is fine if you — but if you actually want —, you want Y." 
      Acknowledge what the other option does well. Then say why this one wins for them specifically.`,
  },

  before_after: {
    category: 'Niche',
    name: 'This Changed It',
    icon: '🔄',
    description: 'Specific results, believable timeline',
    prompt:
      `Describe a before-and-after only when both states and the timeline are supported by the brief. Prefer an observable, product-specific detail over a sweeping claim. Never invent results, duration, health effects, or personal usage.`,
  },

  // ── URGENCY ────────────────────────────────────────────────────────────────
  trending_now: {
    category: 'Urgency',
    name: 'Skeptical to Curious',
    icon: '🌊',
    description: 'A change of mind, without borrowing trend claims',
    prompt:
      `If the brief supports it, show an initial question or hesitation, then the specific product detail that answers it. Do not claim the item is trending, widely used, or personally tested unless the user supplied that information. Curiosity should come from the product demonstration, not FOMO.`,
  },

  limited_time: {
    category: 'Urgency',
    name: 'Don\'t Sleep On This',
    icon: '⏰',
    description: 'Genuine urgency, not manufactured',
    prompt:
      `Use urgency only when the user gives a real deadline, limited quantity, or expiring offer. State that detail plainly and accurately. Without verified urgency, write a timely but low-pressure CTA and do not imply scarcity.`,
  },

  // ── TRUST ──────────────────────────────────────────────────────────────────
  honest_review: {
    category: 'Trust',
    name: 'No BS Review',
    icon: '💯',
    description: 'Says the quiet part out loud',
    prompt:
      `Write like someone who is going to tell you the real thing, not the nice thing. 
      They'll say what they don't love. They'll admit what surprised them. 
      "I'm not going to pretend this is perfect—" / "here's the thing nobody tells you—". 
      Trust is built by being willing to point out the flaw. 
      The positives land harder because the negatives were real.`,
  },

  personal_recommendation: {
    category: 'Trust',
    name: 'Just Telling You',
    icon: '🤝',
    description: 'One friend to another',
    prompt:
      `Write like someone texting their best friend about something they think they'd actually love. 
      Warm, specific, low-pressure. 
      "I'm not saying you have to — but like, I genuinely think you'd love this." 
      References something specific about the person they're talking to ("you always say you struggle with—"). 
      Feels like a personal recommendation, not a review.`,
  },

};
