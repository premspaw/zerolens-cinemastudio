export type Motion3DArchetype =
  | "PHYSICAL_3D_PRODUCT"
  | "KINETIC_RETAIL_POSTER"
  | "EDITORIAL_LUXURY"
  | "SAAS_SPATIAL_UI";

export type Motion3DEngine =
  | "THREEJS_HYBRID_POSTER"
  | "KINETIC_POSTER"
  | "THREEJS_LUXURY_CAUSTIC"
  | "GL3D_SAAS_PANEL";

export type Motion3DDomainSubType =
  | "product_promo"
  | "retail_offer"
  | "medical_luxury"
  | "educational"
  | "saas_ui";

export type GlareRigType =
  | "SUNBURST_AND_RIM_SPECULAR"
  | "ANISOTROPIC_METALLIC_RIM"
  | "CAUSTIC_GOLD_SWEEP"
  | "GLASS_SHEEN_BAND";

export interface WordTimestamp {
  word: string;
  start: number;
  end: number;
}

export interface GlareConfig {
  type: GlareRigType;
  intensity: number;
  color: string;
  rimLightColor: string;
  keyLightColor: string;
}

export interface Geometry3DSpec {
  heroModel: string;
  wrapTexture: string;
  secondaryProp: string;
  particles: {
    count: number;
    types: string[];
    burstAt: number;
  };
}

export interface ArgonBeat {
  id: string;
  tStart: number;
  tEnd: number;
  bgTreatment: string;
  headline: string;
  subline: string;
  cameraMove: string;
}

export interface ArgonEvent {
  name: string;
  t: number;
}

export interface ArgonAdaptiveBlueprint {
  project: string;
  userPrompt: string;
  archetype: Motion3DArchetype;
  domainSubType: Motion3DDomainSubType;
  engine: Motion3DEngine;
  alphaOverlay: boolean;
  aspectRatio: "9:16" | "16:9";
  duration: number;
  fps: number;
  scale: number;
  theme: {
    brandName: string;
    hookWords: string[];
    showcaseTitle: string;
    priceText: string;
    ctaText: string;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    darkVoid: string;
    glare: GlareConfig;
    backgroundStyle: {
      beat1: string;
      beat2: string;
      beat3: string;
    };
    typography: {
      headlineFont: "Anton" | "Playfair Display" | "Inter" | "Plus Jakarta Sans";
      bodyFont: string;
      monoFont: string;
      revealStyle: "STOMP_AND_ROTATED_STICKER" | "WORD_BY_WORD_RISE" | "CAUSTIC_SERIF_SWEEP" | "BRUTALIST_INVERT";
    };
  };
  geometry3D: Geometry3DSpec;
  beats: ArgonBeat[];
  events: ArgonEvent[];
}

export interface ArgonBlueprintOptions {
  durationSec?: number;
  aspectRatio?: "9:16" | "16:9";
  forceArchetype?: Motion3DArchetype;
  forceDomainSubType?: Motion3DDomainSubType;
}

const COLOR_WORD_MAP: Record<string, string> = {
  crimson: "#E4002B",
  red: "#E4002B",
  scarlet: "#DC2626",
  volt: "#CCFF00",
  lime: "#CCFF00",
  acid: "#D5FF40",
  gold: "#D4AF37",
  amber: "#FFB800",
  emerald: "#0D9488",
  teal: "#0D9488",
  cyan: "#00F0FF",
  blue: "#2563EB",
  cobalt: "#1D4ED8",
  indigo: "#4F46E5",
  purple: "#7C3AED",
  violet: "#8B5CF6",
  magenta: "#FF2A85",
  pink: "#EC4899",
  orange: "#F97316",
};

function sanitizeProjectSlug(prompt: string): string {
  const words = prompt
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4);
  return words.length ? words.map((w) => w[0].toUpperCase() + w.slice(1)).join("_") : "Z8_Motion_Reel";
}

function extractPromptHexColors(prompt: string): string[] {
  const matches = prompt.match(/#[0-9a-fA-F]{6}\b/g);
  return matches ? Array.from(new Set(matches.map((h) => h.toUpperCase()))) : [];
}

function extractColorFromKeywords(lower: string): string | null {
  for (const [word, hex] of Object.entries(COLOR_WORD_MAP)) {
    if (new RegExp(`\\b${word}\\b`, "i").test(lower)) {
      return hex;
    }
  }
  return null;
}

function classifyPrompt(
  prompt: string,
  options?: ArgonBlueprintOptions
): { archetype: Motion3DArchetype; domainSubType: Motion3DDomainSubType; engine: Motion3DEngine } {
  if (options?.forceArchetype) {
    const arch = options.forceArchetype;
    const engineMap: Record<Motion3DArchetype, Motion3DEngine> = {
      PHYSICAL_3D_PRODUCT: "THREEJS_HYBRID_POSTER",
      KINETIC_RETAIL_POSTER: "KINETIC_POSTER",
      EDITORIAL_LUXURY: "THREEJS_LUXURY_CAUSTIC",
      SAAS_SPATIAL_UI: "GL3D_SAAS_PANEL",
    };
    const subMap: Record<Motion3DArchetype, Motion3DDomainSubType> = {
      PHYSICAL_3D_PRODUCT: "product_promo",
      KINETIC_RETAIL_POSTER: "retail_offer",
      EDITORIAL_LUXURY: "medical_luxury",
      SAAS_SPATIAL_UI: "saas_ui",
    };
    return {
      archetype: arch,
      domainSubType: options.forceDomainSubType || subMap[arch],
      engine: engineMap[arch],
    };
  }

  const lower = prompt.toLowerCase();

  // 1. Medical, Clinics, Luxury, Jewelry, Real Estate
  if (
    /\b(clinic|derma|skin|hair|dental|medical|doctor|pharma|hospital|serum|aesthetic|medspa|luxury|watch|rolex|jewelry|diamond|perfume|fragrance|real\s*estate|villa|penthouse|couture|resort)\b/.test(
      lower
    )
  ) {
    return {
      archetype: "EDITORIAL_LUXURY",
      domainSubType: "medical_luxury",
      engine: "THREEJS_LUXURY_CAUSTIC",
    };
  }

  // 2. Physical 3D Products, Food, Gym, Retail Bottles/Cans/Boxes
  if (
    /\b(kfc|burger|pizza|chicken|bucket|coffee|espresso|soda|can|bottle|drink|beverage|gym|protein|whey|creatine|pre[\s-]?workout|supplement|tub|sneaker|shoe|headphone|earbud|gadget|camera|speaker|lipstick|skincare|cream|jar|box|package|unbox|merch|food|snack|chocolate|energy\s*drink)\b/.test(
      lower
    )
  ) {
    return {
      archetype: "PHYSICAL_3D_PRODUCT",
      domainSubType: "product_promo",
      engine: "THREEJS_HYBRID_POSTER",
    };
  }

  // 3. Educational / Explainer / Learning / Science
  if (
    /\b(edu|educat|course|lesson|learn|study|explain|explainer|how\s+does|why\s+does|science|physics|biology|chemistry|math|history|classroom|tutorial|academy|curriculum|training|anatomy|cell|dna|solar)\b/.test(
      lower
    )
  ) {
    const isSpatialTechEdu = /\b(code|algorithm|software|system|architecture|data|diagram|chart|ui)\b/.test(lower);
    return {
      archetype: isSpatialTechEdu ? "SAAS_SPATIAL_UI" : "PHYSICAL_3D_PRODUCT",
      domainSubType: "educational",
      engine: isSpatialTechEdu ? "GL3D_SAAS_PANEL" : "THREEJS_HYBRID_POSTER",
    };
  }

  // 4. SaaS, AI Web Apps, Software, Dashboards, Fintech
  if (
    /\b(saas|software|app|web\s*app|dashboard|crm|fintech|analytics|workflow|api|sdk|developer|cloud|ai\s+tool|ai\s+agent|platform|zerolens|startup|ui|ux|interface|browser|terminal|automation)\b/.test(
      lower
    )
  ) {
    return {
      archetype: "SAAS_SPATIAL_UI",
      domainSubType: "saas_ui",
      engine: "GL3D_SAAS_PANEL",
    };
  }

  // 5. Kinetic Retail Poster / Flash Sales / Offers / Sports Hype
  if (
    /\b(sale|discount|off|%\s*off|flash|offer|deal|promo|promotional|launch|drop|hype|event|festival|ticket|sports|stadium|black\s*friday|limited|hurry|get\s*now)\b/.test(
      lower
    )
  ) {
    return {
      archetype: "KINETIC_RETAIL_POSTER",
      domainSubType: "retail_offer",
      engine: "KINETIC_POSTER",
    };
  }

  // Default: Physical 3D / Kinetic Poster hybrid (never generic SaaS card!)
  return {
    archetype: "PHYSICAL_3D_PRODUCT",
    domainSubType: "product_promo",
    engine: "THREEJS_HYBRID_POSTER",
  };
}

function extractBrandAndCopy(prompt: string, domainSubType: Motion3DDomainSubType) {
  const clean = prompt.trim();
  const lower = clean.toLowerCase();

  // Extract price/discount token if present (₹399, $49, 50% OFF, etc.)
  const priceMatch = clean.match(/(?:[₹$€£]\s?\d+(?:[.,]\d+)?|\d+\s?%\s*(?:off)?)/i);
  const priceText = priceMatch
    ? priceMatch[0].toUpperCase()
    : domainSubType === "medical_luxury"
    ? "CLINICAL"
    : domainSubType === "educational"
    ? "3 STEPS"
    : domainSubType === "saas_ui"
    ? "LIVE v2"
    : "NEW DROP";

  // Extract brand name heuristics
  let brandName = "Z8 STUDIO";
  if (/\bkfc\b/i.test(clean)) brandName = "KFC BUCKET FEST";
  else if (/\bwhey|protein\b/i.test(clean)) brandName = "APEX WHEY PRO";
  else if (/\bsneaker|shoe|nike|jordan\b/i.test(clean)) brandName = "STRIDE AIR 01";
  else if (/\bcoffee|espresso|latte\b/i.test(clean)) brandName = "ROAST RESERVE";
  else if (/\bclinic|derma|skin|hair\b/i.test(clean)) brandName = "DERMA AURA CLINIC";
  else if (/\bwatch|chronograph\b/i.test(clean)) brandName = "AURELIA GENEVE";
  else if (/\bzerolens\b/i.test(clean)) brandName = "ZEROLENS AI";
  else {
    const words = clean
      .replace(/[^a-zA-Z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !/^(the|for|and|with|sec|seconds|video|promo|promotion|ad|reel|make|create|about)$/i.test(w));
    if (words.length >= 2) {
      brandName = `${words[0]} ${words[1]}`.toUpperCase();
    } else if (words.length === 1) {
      brandName = words[0].toUpperCase();
    }
  }

  let hookWords = ["BUILT", "FOR", "IMPACT"];
  let showcaseTitle = "CRAFTED IN 3D";
  let ctaText = `EXPLORE ${brandName} →`;

  if (/\bkfc\b/i.test(lower)) {
    hookWords = ["CRAVING", "THE", "CRUNCH?"];
    showcaseTitle = "HOT & CRISPY · 10 PC";
    ctaText = `ORDER NOW · ${priceText} →`;
  } else if (domainSubType === "product_promo") {
    hookWords = /\bprotein|gym|workout\b/i.test(lower) ? ["FUEL", "EVERY", "REP"] : ["UNBOX", "THE", "ICON"];
    showcaseTitle = /\bprotein|gym\b/i.test(lower) ? "27G ISOLATE · ZERO SUGAR" : `${brandName} · STUDIO EDITION`;
    ctaText = `SHOP ${brandName} · ${priceText} →`;
  } else if (domainSubType === "retail_offer") {
    hookWords = ["FLASH", "DROP", "LIVE"];
    showcaseTitle = `${priceText} · LIMITED RUN`;
    ctaText = `CLAIM OFFER NOW →`;
  } else if (domainSubType === "medical_luxury") {
    hookWords = /\bclinic|skin|hair|medical|doctor\b/i.test(lower)
      ? ["CLINICAL", "RADIANCE", "REDEFINED"]
      : ["TIMELESS", "PRECISION", "CRAFT"];
    showcaseTitle = /\bclinic|skin|hair\b/i.test(lower) ? "DERMATOLOGIST LED PROTOCOL" : "BESPOKE LUXURY STANDARD";
    ctaText = /\bclinic|skin|hair\b/i.test(lower) ? "BOOK CONSULTATION →" : "DISCOVER COLLECTION →";
  } else if (domainSubType === "educational") {
    hookWords = ["MASTER", "THE", "CONCEPT"];
    showcaseTitle = "VISUAL BREAKDOWN";
    ctaText = "LEARN STEP BY STEP →";
  } else if (domainSubType === "saas_ui") {
    hookWords = ["SHIP", "10X", "FASTER"];
    showcaseTitle = "REAL-TIME WORKSPACE";
    ctaText = "START FREE TRIAL →";
  }

  return { brandName, hookWords, showcaseTitle, priceText, ctaText };
}

function resolveThemeColorsAndGlare(
  prompt: string,
  archetype: Motion3DArchetype,
  domainSubType: Motion3DDomainSubType
): {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  darkVoid: string;
  glare: GlareConfig;
  backgroundStyle: { beat1: string; beat2: string; beat3: string };
  typography: ArgonAdaptiveBlueprint["theme"]["typography"];
} {
  const lower = prompt.toLowerCase();
  const explicitHex = extractPromptHexColors(prompt);
  const keywordColor = extractColorFromKeywords(lower);

  let primaryColor = "#E4002B";
  let secondaryColor = "#FFFFFF";
  let accentColor = "#FFB800";
  let darkVoid = "#140407";
  let glareType: GlareRigType = "SUNBURST_AND_RIM_SPECULAR";
  let glareIntensity = 0.88;
  let rimLightColor = "#FF3B1F";
  let keyLightColor = "#FFF3E0";

  if (/\bkfc|chicken|burger|pizza|spice|chili\b/.test(lower)) {
    primaryColor = "#E4002B";
    secondaryColor = "#FFFFFF";
    accentColor = "#FFB800";
    darkVoid = "#140407";
    glareType = "SUNBURST_AND_RIM_SPECULAR";
    rimLightColor = "#FF3B1F";
    keyLightColor = "#FFF3E0";
  } else if (/\bgym|protein|whey|creatine|pre[\s-]?workout|fitness\b/.test(lower)) {
    primaryColor = "#CCFF00";
    secondaryColor = "#F8FAFC";
    accentColor = "#00F0FF";
    darkVoid = "#08090C";
    glareType = "ANISOTROPIC_METALLIC_RIM";
    rimLightColor = "#CCFF00";
    keyLightColor = "#E2E8F0";
  } else if (/\bcoffee|espresso|roast|chocolate|caramel\b/.test(lower)) {
    primaryColor = "#C86D3B";
    secondaryColor = "#FFF5E8";
    accentColor = "#F59E0B";
    darkVoid = "#160D08";
    glareType = "SUNBURST_AND_RIM_SPECULAR";
    rimLightColor = "#F59E0B";
    keyLightColor = "#FFF3E0";
  } else if (domainSubType === "medical_luxury" && /\bclinic|derma|skin|hair|medical|doctor|pharma|dental\b/.test(lower)) {
    primaryColor = "#0D9488";
    secondaryColor = "#F8FAFC";
    accentColor = "#D4AF37";
    darkVoid = "#0B1316";
    glareType = "CAUSTIC_GOLD_SWEEP";
    glareIntensity = 0.72;
    rimLightColor = "#D4AF37";
    keyLightColor = "#F8FAFC";
  } else if (archetype === "EDITORIAL_LUXURY") {
    primaryColor = "#D4AF37";
    secondaryColor = "#FAF6F0";
    accentColor = "#F3E5AB";
    darkVoid = "#0C0A09";
    glareType = "CAUSTIC_GOLD_SWEEP";
    glareIntensity = 0.78;
    rimLightColor = "#D4AF37";
    keyLightColor = "#FAF6F0";
  } else if (domainSubType === "educational") {
    primaryColor = "#2563EB";
    secondaryColor = "#FFFDF7";
    accentColor = "#F59E0B";
    darkVoid = "#0F172A";
    glareType = "ANISOTROPIC_METALLIC_RIM";
    glareIntensity = 0.76;
    rimLightColor = "#38BDF8";
    keyLightColor = "#FFFFFF";
  } else if (archetype === "SAAS_SPATIAL_UI") {
    primaryColor = "#38BDF8";
    secondaryColor = "#F2F4F8";
    accentColor = "#818CF8";
    darkVoid = "#07080C";
    glareType = "GLASS_SHEEN_BAND";
    glareIntensity = 0.65;
    rimLightColor = "#38BDF8";
    keyLightColor = "#E0F2FE";
  } else if (archetype === "KINETIC_RETAIL_POSTER") {
    primaryColor = "#FF2A85";
    secondaryColor = "#FFE600";
    accentColor = "#00E5FF";
    darkVoid = "#0B0B10";
    glareType = "SUNBURST_AND_RIM_SPECULAR";
    glareIntensity = 0.92;
    rimLightColor = "#FF2A85";
    keyLightColor = "#FFFFFF";
  }

  // Explicit user colors override defaults
  if (explicitHex.length >= 1) {
    primaryColor = explicitHex[0];
    rimLightColor = explicitHex[0];
  } else if (keywordColor) {
    primaryColor = keywordColor;
    rimLightColor = keywordColor;
  }
  if (explicitHex.length >= 2) {
    accentColor = explicitHex[1];
  }

  const backgroundStyle =
    archetype === "KINETIC_RETAIL_POSTER"
      ? {
          beat1: "HIGH_CONTRAST_DIAGONAL_STRIPES",
          beat2: "FULL_FRAME_COLOR_INVERSION_BURST",
          beat3: "STICKER_STAMP_LOCKUP",
        }
      : archetype === "EDITORIAL_LUXURY"
      ? {
          beat1: "OBSIDIAN_CAUSTIC_SWEEP",
          beat2: "PEARL_CHAMBER_PEDESTAL",
          beat3: "CHAMPAGNE_GOLD_LOCKUP",
        }
      : archetype === "SAAS_SPATIAL_UI"
      ? {
          beat1: "DEEP_VOID_RADIAL_GLOW",
          beat2: "SPATIAL_3D_PANEL_ORBIT",
          beat3: "GLASS_SHEEN_PAYOFF",
        }
      : {
          beat1: "FULL_BLEED_BRAND_DIAGONAL_STRIPES",
          beat2: "DARK_STUDIO_ROTATING_SUNBURST_GLARE",
          beat3: "BRAND_VERTICAL_STRIPES_LOCKUP",
        };

  const typography: ArgonAdaptiveBlueprint["theme"]["typography"] =
    archetype === "EDITORIAL_LUXURY"
      ? {
          headlineFont: "Playfair Display",
          bodyFont: "Inter",
          monoFont: "JetBrains Mono",
          revealStyle: "CAUSTIC_SERIF_SWEEP",
        }
      : archetype === "SAAS_SPATIAL_UI"
      ? {
          headlineFont: "Inter",
          bodyFont: "Inter",
          monoFont: "JetBrains Mono",
          revealStyle: "WORD_BY_WORD_RISE",
        }
      : archetype === "KINETIC_RETAIL_POSTER"
      ? {
          headlineFont: "Anton",
          bodyFont: "Plus Jakarta Sans",
          monoFont: "JetBrains Mono",
          revealStyle: "BRUTALIST_INVERT",
        }
      : {
          headlineFont: "Anton",
          bodyFont: "Inter",
          monoFont: "JetBrains Mono",
          revealStyle: "STOMP_AND_ROTATED_STICKER",
        };

  return {
    primaryColor,
    secondaryColor,
    accentColor,
    darkVoid,
    glare: {
      type: glareType,
      intensity: glareIntensity,
      color: accentColor,
      rimLightColor,
      keyLightColor,
    },
    backgroundStyle,
    typography,
  };
}

function buildGeometrySpec(
  prompt: string,
  archetype: Motion3DArchetype,
  domainSubType: Motion3DDomainSubType
): Geometry3DSpec {
  const lower = prompt.toLowerCase();

  if (/\bkfc|bucket|chicken\b/.test(lower)) {
    return {
      heroModel: "CONICAL_STRIPED_BUCKET_WITH_CRISPY_TOPPINGS",
      wrapTexture: "16_BRAND_VERTICAL_STRIPES_AND_BADGE",
      secondaryProp: "EXTRUDED_3D_STARBURST_PRICE_COIN",
      particles: { count: 140, types: ["GOLDEN_CRUMB", "CHILI_FLAKE"], burstAt: 1.25 },
    };
  }
  if (/\bprotein|whey|creatine|supplement|tub|gym\b/.test(lower)) {
    return {
      heroModel: "CYLINDRICAL_SUPPLEMENT_TUB_WITH_METALLIC_LID",
      wrapTexture: "CARBON_BAND_AND_BOLD_LABEL",
      secondaryProp: "ROTATING_3D_SCOOP_AND_VOLT_BADGE",
      particles: { count: 150, types: ["ELECTRIC_SPARK", "PROTEIN_POWDER"], burstAt: 1.2 },
    };
  }
  if (/\bcan|soda|drink|coffee|bottle|espresso|beverage\b/.test(lower)) {
    return {
      heroModel: "METALLIC_BEVERAGE_CAN_WITH_DROPLETS",
      wrapTexture: "360_FOIL_BRAND_WRAP",
      secondaryProp: "ICE_SHARDS_AND_PRICE_COIN",
      particles: { count: 130, types: ["WATER_DROPLET", "FIZZ_BUBBLE"], burstAt: 1.15 },
    };
  }
  if (domainSubType === "medical_luxury" && /\bclinic|derma|skin|hair|serum|medical|doctor\b/.test(lower)) {
    return {
      heroModel: "FROSTED_GLASS_CLINICAL_SERUM_PEDESTAL",
      wrapTexture: "GOLD_FOIL_CLINICAL_CREST",
      secondaryProp: "FLOATING_CELLULAR_GLASS_RINGS",
      particles: { count: 90, types: ["GOLD_DUST_MOTE", "PEARL_ORBIT"], burstAt: 1.1 },
    };
  }
  if (archetype === "EDITORIAL_LUXURY") {
    return {
      heroModel: "SCULPTURAL_METALLIC_CHRONO_RING_PEDESTAL",
      wrapTexture: "BRUSHED_GOLD_ENGRAVED_BAND",
      secondaryProp: "CAUSTIC_PRISM_HALO",
      particles: { count: 80, types: ["GOLD_DUST_MOTE"], burstAt: 1.0 },
    };
  }
  if (domainSubType === "educational") {
    return {
      heroModel: "EDUCATIONAL_ORBITAL_KNOWLEDGE_PRISM",
      wrapTexture: "CLEAN_STEP_DIAGRAM_BANDS",
      secondaryProp: "ORBITING_CONCEPT_NODES",
      particles: { count: 100, types: ["CONCEPT_SPARK", "NODE_RING"], burstAt: 1.1 },
    };
  }
  if (archetype === "SAAS_SPATIAL_UI") {
    return {
      heroModel: "GL3D_SUPERSAMPLED_SAAS_PANEL_STACK",
      wrapTexture: "GLASS_SPECULAR_UI_SURFACE",
      secondaryProp: "CURSOR_SHEEN_OVERLAY",
      particles: { count: 60, types: ["AMBIENT_NODE"], burstAt: 0.9 },
    };
  }
  if (archetype === "KINETIC_RETAIL_POSTER") {
    return {
      heroModel: "EXTRUDED_3D_PROMO_BADGE_AND_SLAB",
      wrapTexture: "HIGH_CONTRAST_POSTER_GRID",
      secondaryProp: "ROTATED_STICKER_STAMP",
      particles: { count: 130, types: ["CONFETTI_SHARD", "SPEED_STREAK"], burstAt: 1.1 },
    };
  }
  return {
    heroModel: "PRODUCT_HERO_BOX_ON_TURNTABLE_PODIUM",
    wrapTexture: "360_BRAND_STUDIO_LABEL",
    secondaryProp: "EXTRUDED_3D_STARBURST_PRICE_COIN",
    particles: { count: 120, types: ["STUDIO_SPARK", "RIM_MOTE"], burstAt: 1.2 },
  };
}

function buildBeatsAndEvents(
  prompt: string,
  audioTimestampsOrScript: WordTimestamp[] | string | undefined,
  duration: number,
  copy: ReturnType<typeof extractBrandAndCopy>,
  backgroundStyle: ArgonAdaptiveBlueprint["theme"]["backgroundStyle"],
  archetype: Motion3DArchetype
): { beats: ArgonBeat[]; events: ArgonEvent[] } {
  // Check if word timestamps exist
  const hasTimestamps = Array.isArray(audioTimestampsOrScript) && audioTimestampsOrScript.length > 0;
  let scriptText = typeof audioTimestampsOrScript === "string" ? audioTimestampsOrScript.trim() : "";

  if (hasTimestamps) {
    const words = audioTimestampsOrScript as WordTimestamp[];
    const totalEnd = Math.max(duration, words[words.length - 1]?.end || duration);
    const chunkCount = words.length >= 12 ? 4 : 3;
    const chunkSize = Math.max(1, Math.ceil(words.length / chunkCount));
    const beats: ArgonBeat[] = [];
    for (let i = 0; i < chunkCount; i++) {
      const slice = words.slice(i * chunkSize, (i + 1) * chunkSize);
      if (!slice.length) continue;
      const tStart = i === 0 ? 0 : slice[0].start;
      const tEnd = i === chunkCount - 1 ? totalEnd : words[Math.min(words.length - 1, (i + 1) * chunkSize)].start;
      const phrase = slice.map((w) => w.word).join(" ").trim();
      beats.push({
        id: i === 0 ? "hook" : i === chunkCount - 1 ? "payoff" : `beat${i}`,
        tStart: +tStart.toFixed(2),
        tEnd: +Math.max(tStart + 0.5, tEnd).toFixed(2),
        bgTreatment: i === 0 ? backgroundStyle.beat1 : i === chunkCount - 1 ? backgroundStyle.beat3 : backgroundStyle.beat2,
        headline: phrase.toUpperCase().slice(0, 38),
        subline: i === 0 ? copy.hookWords.join(" ") : copy.showcaseTitle,
        cameraMove:
          i === 0
            ? "Fast exponential pull-back / power push-in as hero locks into center frame."
            : i === chunkCount - 1
            ? "Zero-drift dead-centre hero lockup with specular glare sweep."
            : "Continuous one-way 3D orbital turntable sweep with particle burst.",
      });
    }
    const events: ArgonEvent[] = [
      { name: "hook.stomp", t: +(beats[0].tStart + 0.05).toFixed(2) },
      { name: "hero.slam", t: +(beats[0].tStart + 0.25).toFixed(2) },
      { name: "crunch.burst", t: +(beats[1]?.tStart ?? duration * 0.28).toFixed(2) },
      { name: "badge.pop", t: +((beats[1]?.tStart ?? duration * 0.28) + 0.3).toFixed(2) },
      { name: "stripe.lock", t: +(beats[beats.length - 1].tStart).toFixed(2) },
      { name: "cta.stamp", t: +(beats[beats.length - 1].tStart + 0.28).toFixed(2) },
      { name: "end", t: +totalEnd.toFixed(2) },
    ];
    return { beats, events };
  }

  // Script or prompt pacing (~2.2 words/sec or tight 5s 3-beat choreography)
  const wordCount = (scriptText || prompt).split(/\s+/).filter(Boolean).length;
  const pacedDuration = duration || Math.max(5, Math.min(15, +(wordCount / 2.2).toFixed(1)));
  const d = Math.max(4, pacedDuration);

  const t1 = +(d * 0.25).toFixed(2);
  const t2 = +(d * 0.69).toFixed(2);

  const beats: ArgonBeat[] = [
    {
      id: "hook",
      tStart: 0.0,
      tEnd: t1,
      bgTreatment: backgroundStyle.beat1,
      headline: copy.hookWords.join(" "),
      subline: scriptText ? scriptText.split(/[.!?]/)[0]?.trim() || copy.brandName : copy.brandName,
      cameraMove:
        archetype === "SAAS_SPATIAL_UI"
          ? "Fast exponential pull-back from close-up card into 3D spatial workspace."
          : "Fast low-angle power push-in as 3D hero slams into frame with elastic overshoot.",
    },
    {
      id: "showcase",
      tStart: t1,
      tEnd: t2,
      bgTreatment: backgroundStyle.beat2,
      headline: copy.showcaseTitle,
      subline: copy.priceText,
      cameraMove: "Continuous 360 one-way turntable orbit while particles burst and glare sweeps.",
    },
    {
      id: "payoff",
      tStart: t2,
      tEnd: d,
      bgTreatment: backgroundStyle.beat3,
      headline: copy.brandName,
      subline: copy.ctaText,
      cameraMove: "Dead-centre hero lockup with zero drift, rotating badge, and specular glare sweep.",
    },
  ];

  const events: ArgonEvent[] = [
    { name: "hook.stomp", t: 0.05 },
    { name: "hero.slam", t: 0.25 },
    { name: "crunch.burst", t: t1 },
    { name: "badge.pop", t: +(t1 + 0.3).toFixed(2) },
    { name: "stripe.lock", t: t2 },
    { name: "cta.stamp", t: +(t2 + 0.3).toFixed(2) },
    { name: "end", t: d },
  ];

  return { beats, events };
}

/**
 * Argon Technician: Inspects the user's prompt, optional audio word timestamps or script,
 * and overlay mode to produce a strict prompt-adaptive ArgonAdaptiveBlueprint.
 */
export function generateArgonAdaptiveBlueprint(
  userPrompt: string,
  audioTimestampsOrScript?: WordTimestamp[] | string,
  isAlphaOverlay: boolean = false,
  options?: ArgonBlueprintOptions
): ArgonAdaptiveBlueprint {
  const prompt = String(userPrompt || "3D Motion Showcase").trim();
  const { archetype, domainSubType, engine } = classifyPrompt(prompt, options);
  const copy = extractBrandAndCopy(prompt, domainSubType);
  const { primaryColor, secondaryColor, accentColor, darkVoid, glare, backgroundStyle, typography } =
    resolveThemeColorsAndGlare(prompt, archetype, domainSubType);
  const geometry3D = buildGeometrySpec(prompt, archetype, domainSubType);

  let duration = Number(options?.durationSec) || 5.0;
  if (Array.isArray(audioTimestampsOrScript) && audioTimestampsOrScript.length > 0) {
    const lastEnd = audioTimestampsOrScript[audioTimestampsOrScript.length - 1]?.end;
    if (lastEnd && lastEnd > duration) duration = +lastEnd.toFixed(2);
  } else if (typeof audioTimestampsOrScript === "string" && audioTimestampsOrScript.trim()) {
    const wc = audioTimestampsOrScript.trim().split(/\s+/).length;
    if (!options?.durationSec) {
      duration = Math.max(5.0, Math.min(30.0, +(wc / 2.2).toFixed(1)));
    }
  }

  const { beats, events } = buildBeatsAndEvents(
    prompt,
    audioTimestampsOrScript,
    duration,
    copy,
    backgroundStyle,
    archetype
  );

  return {
    project: sanitizeProjectSlug(prompt),
    userPrompt: prompt,
    archetype,
    domainSubType,
    engine,
    alphaOverlay: Boolean(isAlphaOverlay),
    aspectRatio: options?.aspectRatio || "9:16",
    duration: beats[beats.length - 1]?.tEnd || duration,
    fps: 24,
    scale: 2,
    theme: {
      ...copy,
      primaryColor,
      secondaryColor,
      accentColor,
      darkVoid,
      glare,
      backgroundStyle,
      typography,
    },
    geometry3D,
    beats,
    events,
  };
}

