// ─── SCRIPT TONES & FORMAT BLUEPRINTS ────────────────────────────────────────
// Human-first UGC script formats. Every format defines its own mandatory
// opening rule, beat-by-beat narrative arc, and scene labels so selecting
// "Default (Product Fit)", "Creator Hook", "Fits My Routine", "Problem → Fix",
// etc. produces a genuinely distinct script structure every time.

export interface ScriptTone {
  name: string;
  icon: string;
  description: string;
  prompt: string;
  category: string;
  openingRule?: string;
  beatArc?: string;
  sceneLabels?: [string, string, string];
}

export const SCRIPT_TONES: Record<string, ScriptTone> = {

  // ── DEFAULT (AUTO PRODUCT MATCH) ───────────────────────────────────────────
  default_product: {
    category: 'Auto',
    name: 'Default (Product Fit)',
    icon: '✨',
    description: 'Automatically picks the best structure for your scanned product',
    prompt:
      `Analyze the scanned product's category, key benefits, use cases, and target audience, then choose the most natural creator structure for THIS specific item (e.g., tactile routine demo for skincare/wellness, quick hands-on showcase for gadgets/tools, fit & feel for apparel, taste/texture moment for food & beverage). Speak naturally like a real creator showing the item on their phone, highlight 1–2 concrete product benefits, and finish with a clean, grounded close.`,
    openingRule:
      `Open naturally based on what fits the product best: an immediate visual action with the product, a relatable everyday context, or the standout product detail.`,
    beatArc:
      `Scene 1: Natural product-matched opening + primary hands-on moment. Middle scene(s): Demonstrate key product detail and practical everyday value. Final scene: Grounded takeaway and natural next step.`,
    sceneLabels: ['PRODUCT INTRO', 'HANDS-ON DEMO', 'TAKEAWAY / CTA'],
  },

  // ── MARKETING & CORE UGC FORMATS ───────────────────────────────────────────
  viral_marketing: {
    category: 'Marketing',
    name: 'Creator Hook',
    icon: '🔥',
    description: 'Scroll-stopping curiosity hook with an earned product payoff',
    prompt:
      `Open with a sharp, scroll-stopping creator hook in the first 2–3 seconds: a bold product-specific observation, an unexpected visual detail, or a counter-intuitive curiosity gap ("Wait until you see how...", "Nobody talks about this part of...", "I finally found one that actually..."). Build immediate intrigue, then pay off the hook directly by demonstrating the product's standout feature on camera, and close with a punchy creator CTA.`,
    openingRule:
      `MANDATORY OPENING: Start with a high-curiosity 4–9 word pattern-interrupt hook tied directly to a standout visual or functional detail of this product. Do NOT open with a slow routine or generic greeting.`,
    beatArc:
      `Scene 1: Pattern-interrupt curiosity hook + immediate visual tease of the product. Middle scene(s): Pay off the curiosity gap by showing the exact product feature in action. Final scene: Satisfying proof moment + crisp creator CTA.`,
    sceneLabels: ['CREATOR HOOK', 'HOOK PAYOFF DEMO', 'VERDICT / CTA'],
  },

  routine_fit: {
    category: 'Lifestyle',
    name: 'Fits My Routine',
    icon: '☀️',
    description: 'Shows effortlessly how the product fits into a daily routine',
    prompt:
      `Write this strictly as a "Fits My Routine" lifestyle piece — NOT a problem/complaint ad and NOT a hard pitch. Place the product inside a specific, believable daily moment (if the user gave a routine in their prompt, use it; otherwise pick the most natural everyday moment for this scanned product, such as morning get-ready, desk setup, pre-workout/commute, or evening wind-down). Use present-tense, slice-of-life phrasing ("Right after I...", "Before heading out, I always grab...", "Part of my morning reset now is..."). Show the product being used calmly as a seamless step in that routine, mention one practical reason it fits so easily, and end with a relaxed everyday sign-off rather than a pushy sales CTA.`,
    openingRule:
      `MANDATORY OPENING: Start mid-routine in present tense inside a concrete time/place detail (morning counter, desk, bag pack, evening reset). Strictly NO problem/agitation complaint hook and NO sales pitch opening.`,
    beatArc:
      `Scene 1: Mid-routine slice-of-life opening where the product naturally enters the step. Middle scene(s): Smooth hands-on use inside the routine + why it fits effortlessly without extra hassle. Final scene: Calm routine finish + low-key everyday takeaway.`,
    sceneLabels: ['ROUTINE MOMENT', 'SEAMLESS USE', 'DAILY TAKEAWAY'],
  },

  direct_response: {
    category: 'Marketing',
    name: 'Problem → Fix',
    icon: '🎯',
    description: 'Names the exact everyday annoyance, then shows the product fixing it',
    prompt:
      `Structure the entire script strictly as Problem → Agitation/Why-Usual-Options-Annoy → Direct Product Fix. In the very first sentence, call out ONE specific, relatable everyday frustration that this product solves (use the user's prompt if provided, otherwise derive the exact real-world pain point directly from the scanned product's benefits and use cases). Pivot cleanly ("That's why I switched to..." / "Here's what actually fixes that:") and physically demonstrate how this product solves that exact friction point on camera. End with a clear, practical CTA.`,
    openingRule:
      `MANDATORY OPENING: First sentence MUST name one specific, relatable everyday problem or frustration in plain spoken words before naming the product.`,
    beatArc:
      `Scene 1: Name the specific everyday problem/annoyance clearly + pivot to the product. Middle scene(s): Physically demonstrate the product solving that exact problem step by step. Final scene: Clear before-vs-now relief + direct actionable CTA.`,
    sceneLabels: ['THE PROBLEM', 'THE FIX IN ACTION', 'RESULT / CTA'],
  },

  creator_pov: {
    category: 'Creator Formats',
    name: 'POV Moment',
    icon: '🎥',
    description: 'Drops the viewer straight into a relatable situational moment',
    prompt:
      `Drop the viewer immediately into a specific, relatable scenario the target audience instantly recognizes (e.g., "When you're five minutes late and need...", "That moment when you finally upgrade your..."). Pair the spoken POV setup with a matching on-camera action, then reveal how the product handles the moment cleanly.`,
    openingRule:
      `MANDATORY OPENING: Open inside a specific relatable scenario ("When you...", "POV: you finally...") matched to an immediate physical action.`,
    beatArc:
      `Scene 1: Relatable POV situation + immediate visual action. Middle scene(s): Product steps in and resolves the situation smoothly. Final scene: Relatable reaction + casual sign-off.`,
    sceneLabels: ['POV SITUATION', 'PRODUCT IN THE MOMENT', 'PAYOFF'],
  },

  hands_on_demo: {
    category: 'Creator Formats',
    name: 'Show, Don’t Tell',
    icon: '👐',
    description: 'Pure step-by-step physical demonstration where actions lead the words',
    prompt:
      `Build 100% of the script around a clear, filmable hands-on demonstration of the product. Every spoken sentence must narrate what the viewer is physically seeing right now ("Look at the texture when...", "You literally just click this in...", "Notice how clean the finish is"). Zero fluff, zero backstory — pure tactile demonstration.`,
    openingRule:
      `MANDATORY OPENING: Start mid-demonstration ("Watch how this works...", "Look closely at...") with the product already active in the creator's hands.`,
    beatArc:
      `Scene 1: Immediate close-up physical action with the product. Middle scene(s): Step-by-step demonstration of the key mechanism, texture, or build detail. Final scene: Final demonstrated outcome + simple CTA.`,
    sceneLabels: ['LIVE DEMO START', 'FEATURE CLOSE-UP', 'FINAL RESULT'],
  },

  luxury_sales: {
    category: 'Marketing',
    name: 'Quiet Luxury',
    icon: '💎',
    description: 'Unhurried, tactile, understated confidence — zero hype',
    prompt:
      `Use calm, measured, unhurried phrasing focused on craftsmanship, finish, weight, texture, and sensory feel supported by the product details. Zero loud hype, zero exclamation-mark energy, zero discount talk. Let quiet restraint and close tactile inspection carry the confidence.`,
    openingRule:
      `MANDATORY OPENING: Begin with a calm, sensory observation about design, material, texture, or feel — understated and unhurried.`,
    beatArc:
      `Scene 1: Sensory detail & understated first impression. Middle scene(s): Tactile craftsmanship and effortless experience. Final scene: Quiet, confident closing note.`,
    sceneLabels: ['SENSORY DETAIL', 'CRAFT & FEEL', 'QUIET CLOSE'],
  },

  social_proof: {
    category: 'Marketing',
    name: 'Word of Mouth',
    icon: '⭐',
    description: 'Why people keep recommending this — grounded discovery angle',
    prompt:
      `Frame the script like sharing a genuinely great find that finally makes sense once you see it up close ("Okay, I finally get why people keep talking about..." or "If you've been curious whether this is actually worth it, look at..."). Focus on the specific concrete detail that earns the recommendation without inventing fake statistics.`,
    openingRule:
      `MANDATORY OPENING: Open as a curious/impressed word-of-mouth discovery ("I finally understand why...", "Someone put me onto this and...").`,
    beatArc:
      `Scene 1: Word-of-mouth discovery setup. Middle scene(s): The exact standout product detail that justifies the recommendation. Final scene: Who will love this + grounded recommendation.`,
    sceneLabels: ['THE DISCOVERY', 'WHY IT STANDS OUT', 'RECOMMENDATION'],
  },

  // ── STORYTELLING ───────────────────────────────────────────────────────────
  emotional_story: {
    category: 'Storytelling',
    name: 'Real Talk',
    icon: '❤️',
    description: 'Honest, intimate, human one-on-one reflection',
    prompt:
      `Write an intimate, honest one-on-one "real talk" moment to camera. Warm, grounded, conversational — speaking softly and candidly about why a small everyday upgrade or thoughtful product detail genuinely matters, letting the product enter naturally without sounding scripted.`,
    openingRule:
      `MANDATORY OPENING: Open with a candid, conversational confession or honest reflection ("Can we be honest for a second about...", "Something small I started caring about lately...").`,
    beatArc:
      `Scene 1: Candid human reflection. Middle scene(s): How this product thoughtfully fits that need. Final scene: Warm, sincere takeaway.`,
    sceneLabels: ['CANDID MOMENT', 'THOUGHTFUL FIT', 'HONEST TAKEAWAY'],
  },

  hero_journey: {
    category: 'Storytelling',
    name: 'Glow-Up Arc',
    icon: '🦸',
    description: 'Old frustrating way → turning point → upgraded way',
    prompt:
      `Structure as a clear "Old Way vs. Upgraded Way" mini-arc grounded in the product's real use case: start with how clunky/annoying the old approach used to be, show the turning point of switching to this product, and finish on the cleaner, easier upgraded experience.`,
    openingRule:
      `MANDATORY OPENING: Contrast the old clunky/frustrating way before switching ("I used to deal with...", "Before switching how I...").`,
    beatArc:
      `Scene 1: The old frustrating way. Middle scene(s): The switch — showing this product in action. Final scene: The cleaner upgraded experience.`,
    sceneLabels: ['THE OLD WAY', 'THE SWITCH', 'THE UPGRADE'],
  },

  // ── EDUCATIONAL ────────────────────────────────────────────────────────────
  educational: {
    category: 'Educational',
    name: 'Let Me Show You',
    icon: '📚',
    description: 'Helpful, clear, step-by-step tutorial energy',
    prompt:
      `Write like a helpful, knowledgeable friend walking the viewer through a quick 1-2-3 how-to ("First you...", "The key part here is...", "And that's literally it"). One clear tip per sentence, zero jargon, voice-note clarity.`,
    openingRule:
      `MANDATORY OPENING: Promise a clear, quick walkthrough ("Here is the easiest way to...", "Let me show you how this works in two steps...").`,
    beatArc:
      `Scene 1: Clear how-to promise + Step 1. Middle scene(s): Step 2 + the key detail most people miss. Final scene: Simple wrap-up tip.`,
    sceneLabels: ['STEP 1 SETUP', 'KEY TECHNIQUE', 'SIMPLE WRAP-UP'],
  },

  expert_tips: {
    category: 'Educational',
    name: 'Insider Intel',
    icon: '💡',
    description: 'Smart "most people miss this detail" breakdown',
    prompt:
      `Write like someone who deeply understands this product category pointing out the smart detail most buyers overlook ("Most people look at X, but what actually matters is Y — and look how this one handles it"). Specific, sharp, confident.`,
    openingRule:
      `MANDATORY OPENING: Lead with a sharp category insight ("Most people get X wrong — what actually matters is...").`,
    beatArc:
      `Scene 1: Counter-common category insight. Middle scene(s): Proof on the actual product showing why its design/formula gets that detail right. Final scene: Smart buyer takeaway.`,
    sceneLabels: ['INSIDER INSIGHT', 'DESIGN PROOF', 'SMART VERDICT'],
  },

  myth_busting: {
    category: 'Educational',
    name: "That's Actually Wrong",
    icon: '🔬',
    description: 'Calls out a common misconception and proves the better approach',
    prompt:
      `Start by stating a common misconception in this product category plainly ("Everyone assumes you need a 10-step setup / expensive X to get Y — that's actually backwards"). Reframe it immediately and demonstrate how this product proves the simpler, smarter truth.`,
    openingRule:
      `MANDATORY OPENING: Call out a common myth or assumption in the first sentence ("Everyone thinks you need...", "Stop believing that...").`,
    beatArc:
      `Scene 1: State the myth plainly + reframe it. Middle scene(s): Show the product proving the simpler reality on camera. Final scene: Clear corrected takeaway.`,
    sceneLabels: ['THE MYTH', 'THE REALITY DEMO', 'TAKEAWAY'],
  },

  // ── LIFESTYLE ──────────────────────────────────────────────────────────────
  casual_vlog: {
    category: 'Lifestyle',
    name: 'Creator Diary',
    icon: '📹',
    description: 'Spontaneous handheld chat sharing a favorite pickup',
    prompt:
      `Write like a spontaneous face-to-camera vlog check-in ("Quick update because I grabbed this recently and...", "Okay I have to show you guys this real quick"). Casual conversational flow with one focused product moment and a breezy sign-off.`,
    openingRule:
      `MANDATORY OPENING: Casual handheld vlog check-in energy, mid-thought and spontaneous.`,
    beatArc:
      `Scene 1: Casual vlog check-in. Middle scene(s): Showing the product naturally like FaceTiming a friend. Final scene: Breezy sign-off.`,
    sceneLabels: ['VLOG CHECK-IN', 'CASUAL SHOWCASE', 'SIGN-OFF'],
  },

  day_in_life: {
    category: 'Lifestyle',
    name: 'Day In My Life',
    icon: '🌅',
    description: 'Narrated morning/afternoon mini-vlog where the product naturally appears',
    prompt:
      `Narrate a grounded slice of the creator's morning or afternoon in present tense ("Grabbed my coffee, answered two emails, and before heading out..."). Weave the product in naturally as one organic beat of the day rather than a commercial break.`,
    openingRule:
      `MANDATORY OPENING: Narrate the time of day and concrete everyday activity in present tense.`,
    beatArc:
      `Scene 1: Setting the day-in-my-life scene. Middle scene(s): Product used naturally mid-day. Final scene: Continuing on with the day.`,
    sceneLabels: ['START OF DAY', 'MID-DAY PRODUCT BEAT', 'ON WITH THE DAY'],
  },

  lifestyle_aspirational: {
    category: 'Lifestyle',
    name: 'Soft Life',
    icon: '✨',
    description: 'Peaceful, intentional, sensory ritual aesthetic',
    prompt:
      `Slow, peaceful, sensory phrasing ("There is something so calming about...", "Making the small parts of the day feel intentional"). Highlight light, texture, calm ritual, and ease — gentle and unhurried.`,
    openingRule:
      `MANDATORY OPENING: Open on a calm, sensory, peaceful ritual note.`,
    beatArc:
      `Scene 1: Peaceful ritual atmosphere. Middle scene(s): Gentle sensory interaction with the product. Final scene: Warm, intentional close.`,
    sceneLabels: ['CALM RITUAL', 'SENSORY MOMENT', 'PEACEFUL CLOSE'],
  },

  // ── ENTERTAINMENT ──────────────────────────────────────────────────────────
  comedy_skit: {
    category: 'Entertainment',
    name: 'Funny Take',
    icon: '😂',
    description: 'Dry, relatable humor where the product lands the punchline',
    prompt:
      `Write with dry, relatable comedic timing: set up an overly relatable everyday struggle with slight deadpan exaggeration, then bring the product in as the unexpectedly simple fix. Short punchy sentences, playful self-aware tone.`,
    openingRule:
      `MANDATORY OPENING: Deadpan relatable comedic setup in the first sentence.`,
    beatArc:
      `Scene 1: Relatable comedic setup. Middle scene(s): Product enters as the deadpan practical fix. Final scene: Light witty closer.`,
    sceneLabels: ['COMEDIC SETUP', 'DEADPAN PRODUCT FIX', 'PUNCHLINE CLOSE'],
  },

  reaction_commentary: {
    category: 'Entertainment',
    name: 'Hot Take',
    icon: '🗣️',
    description: 'Bold, opinionated, unapologetically direct take',
    prompt:
      `Open with a bold, opinionated category take ("Unpopular opinion, most X are way overcomplicated...", "I'm just going to say it:"). Back up the strong opinion immediately by showing what this product gets right.`,
    openingRule:
      `MANDATORY OPENING: Bold declarative hot take in the first sentence.`,
    beatArc:
      `Scene 1: Bold category hot take. Middle scene(s): Backing it up with the product on camera. Final scene: Confident mic-drop verdict.`,
    sceneLabels: ['HOT TAKE', 'ON-CAMERA PROOF', 'VERDICT'],
  },

  // ── NICHE ──────────────────────────────────────────────────────────────────
  unboxing_review: {
    category: 'Niche',
    name: 'Unboxing Review',
    icon: '📦',
    description: 'Live first-impression unboxing, packaging, and tactile reaction',
    prompt:
      `Write strictly as a live on-camera unboxing & first-impressions review: opening the box/package, reacting to the packaging and build/texture in real time ("Okay let's open this up...", "First thing I'm noticing is..."), pointing out one standout detail, and giving an honest first impression.`,
    openingRule:
      `MANDATORY OPENING: Creator has the package/product in hand opening or revealing it right now on camera.`,
    beatArc:
      `Scene 1: Opening the package & immediate first look. Middle scene(s): Inspecting texture, build, or key detail up close. Final scene: Honest first-impression verdict.`,
    sceneLabels: ['UNBOXING REVEAL', 'UP-CLOSE INSPECTION', 'FIRST IMPRESSION'],
  },

  comparison: {
    category: 'Niche',
    name: 'I Tried Both',
    icon: '⚖️',
    description: 'Clear side-by-side comparison vs. standard alternatives',
    prompt:
      `Compare usual standard options in this category against this specific product fairly and clearly ("Standard ones usually do X, which is fine if... — whereas this one actually gives you Y"). Give a clear, practical verdict on why this one wins.`,
    openingRule:
      `MANDATORY OPENING: Frame a direct comparison between the standard alternative and this product.`,
    beatArc:
      `Scene 1: Usual option vs. this product setup. Middle scene(s): Side-by-side practical difference demonstrated on camera. Final scene: Clear verdict on who should pick this.`,
    sceneLabels: ['THE COMPARISON', 'KEY DIFFERENCE', 'CLEAR VERDICT'],
  },

  before_after: {
    category: 'Niche',
    name: 'This Changed It',
    icon: '🔄',
    description: 'Observable before-vs-with-product contrast',
    prompt:
      `Focus on an observable, immediate contrast between doing the task without the product vs. with it (grounded strictly in the scanned product's real capabilities — never invent medical or unsupported timeline claims).`,
    openingRule:
      `MANDATORY OPENING: Highlight the clear contrast before vs. with this product.`,
    beatArc:
      `Scene 1: How things look/feel without it. Middle scene(s): Applying or using the product live. Final scene: Observable difference & grounded takeaway.`,
    sceneLabels: ['BEFORE', 'LIVE APPLICATION', 'OBSERVABLE DIFFERENCE'],
  },

  // ── URGENCY & TRUST ────────────────────────────────────────────────────────
  trending_now: {
    category: 'Urgency',
    name: 'Skeptical to Curious',
    icon: '🌊',
    description: 'Starts skeptical, gets won over by one concrete product detail',
    prompt:
      `Start from healthy skepticism ("I wasn't sure if I actually needed...", "I usually skip stuff like this, until I saw..."), then show the single concrete feature or demonstration that genuinely won the creator over.`,
    openingRule:
      `MANDATORY OPENING: Express relatable initial skepticism in the first sentence.`,
    beatArc:
      `Scene 1: Initial skepticism. Middle scene(s): The exact product feature/demo that changed their mind. Final scene: Won-over verdict.`,
    sceneLabels: ['INITIAL SKEPTICISM', 'WHAT WON ME OVER', 'HONEST VERDICT'],
  },

  limited_time: {
    category: 'Urgency',
    name: "Don't Sleep On This",
    icon: '⏰',
    description: 'Timely, energetic heads-up (uses real offer details if supplied)',
    prompt:
      `Deliver an energetic "quick heads-up before you miss this" recommendation. If the user supplied a real offer, launch, or deadline, state it accurately; otherwise keep the urgency focused on why it's worth checking out right now without inventing fake countdowns.`,
    openingRule:
      `MANDATORY OPENING: Direct "quick heads-up / don't overlook this" opener.`,
    beatArc:
      `Scene 1: Quick heads-up opener. Middle scene(s): Standout product value shown fast. Final scene: Timely, clear CTA.`,
    sceneLabels: ['QUICK HEADS-UP', 'FAST VALUE DEMO', 'TIMELY CTA'],
  },

  honest_review: {
    category: 'Trust',
    name: 'No BS Review',
    icon: '💯',
    description: 'Blunt, zero-hype pros & real talk',
    prompt:
      `Zero fluff, zero marketing adjectives. Speak bluntly ("Here is the no-BS rundown on..."). State plainly what it is, who it's genuinely built for, one realistic expectation/nuance, and the main reason it delivers.`,
    openingRule:
      `MANDATORY OPENING: Straight-to-the-point, zero-fluff review opener.`,
    beatArc:
      `Scene 1: Straight no-BS intro + main function. Middle scene(s): Real-world detail + honest nuance. Final scene: Clear bottom-line verdict.`,
    sceneLabels: ['STRAIGHT FACTS', 'REAL-WORLD TEST', 'BOTTOM LINE'],
  },

  personal_recommendation: {
    category: 'Trust',
    name: 'Just Telling You',
    icon: '🤝',
    description: 'Warm, low-pressure friend-to-friend recommendation',
    prompt:
      `Write like sending a FaceTime or voice note to one close friend who would genuinely appreciate this ("Okay I immediately thought of you when I saw...", "No pressure, just putting this on your radar because..."). Warm, specific, zero salesiness.`,
    openingRule:
      `MANDATORY OPENING: Warm one-friend-to-another personal opener.`,
    beatArc:
      `Scene 1: Personal friend-to-friend opener. Middle scene(s): Showing the specific detail they'll appreciate. Final scene: Warm, zero-pressure close.`,
    sceneLabels: ['FRIEND TO FRIEND', 'WHY YOU WILL LOVE IT', 'WARM SIGN-OFF'],
  },

};
