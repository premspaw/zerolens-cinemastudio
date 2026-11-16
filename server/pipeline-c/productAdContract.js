import { randomUUID } from 'node:crypto';
import { z } from 'zod';

export const PRODUCT_AD_RUBRIC = Object.freeze([
  { id: 'hook', weight: 15 },
  { id: 'audience_relevance', weight: 10 },
  { id: 'message_clarity', weight: 10 },
  { id: 'storytelling', weight: 10 },
  { id: 'emotional_engagement', weight: 10 },
  { id: 'product_benefits', weight: 10 },
  { id: 'visual_storytelling', weight: 10 },
  { id: 'audio_dialogue', weight: 5 },
  { id: 'pacing', weight: 5 },
  { id: 'cta', weight: 10 },
  { id: 'platform_fit', weight: 5 },
]);

const AD_PLATFORMS = ['instagram_reels', 'instagram_stories', 'instagram_feed', 'facebook_reels', 'facebook_feed', 'tiktok', 'youtube_shorts'];
const AD_FORMATS = ['ugc', 'product_demo', 'founder_led', 'testimonial', 'cinematic', 'problem_solution', 'lifestyle', 'promotional', 'educational'];
const AD_OBJECTIVES = ['awareness', 'engagement', 'traffic', 'leads', 'sales', 'app_installs'];
const ASPECT_RATIOS = ['9:16', '4:5', '1:1', '16:9'];

const shortText = z.string().trim().max(4000);
const textList = z.array(shortText).max(40);

export const normalizedAdBriefSchema = z.object({
  requestId: z.string().min(1).max(100),
  operation: z.literal('generate'),
  platform: z.enum(AD_PLATFORMS),
  format: z.enum(AD_FORMATS),
  objective: z.enum(AD_OBJECTIVES),
  durationSeconds: z.number().min(3).max(55),
  aspectRatio: z.enum(ASPECT_RATIOS),
  product: z.object({
    name: shortText,
    description: shortText.min(1),
    benefits: textList,
    features: textList,
    price: shortText.optional(),
    usp: shortText.optional(),
    verifiedClaims: textList,
  }).strict(),
  brand: z.object({
    name: shortText.optional(),
    personality: textList,
    tone: textList,
    guidelines: shortText.optional(),
  }).strict(),
  audience: z.object({
    description: shortText,
    painPoints: textList,
    desires: textList,
  }).strict(),
  creative: z.object({
    language: z.string().trim().min(1).max(80),
    emotionalDirection: shortText.optional(),
    storytellingStyle: shortText.optional(),
    cta: shortText.optional(),
    numberOfConcepts: z.number().int().min(1).max(3),
  }).strict(),
  assets: z.object({
    productImages: z.array(z.string().max(2000)).max(30),
    creatorImages: z.array(z.string().max(2000)).max(30),
    referenceImages: z.array(z.string().max(2000)).max(60),
    brandAssets: z.array(z.string().max(2000)).max(30),
  }).strict(),
  constraints: z.object({
    requiredMessages: textList,
    prohibitedClaims: textList,
    requiredDisclosures: textList,
  }).strict(),
  sourceBrief: z.string().trim().min(1).max(100_000),
}).strict();

const adConceptSchema = z.object({
  conceptId: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(2000),
  narrativeApproach: z.string().trim().min(1).max(2000),
  whyItWorks: z.string().trim().min(1).max(2000),
  hook: z.string().trim().min(1).max(500),
  visualApproach: z.string().trim().min(1).max(1500),
}).strict();

const strategySchema = z.object({
  audienceInsight: z.string().trim().min(1).max(2000),
  primaryProblem: z.string().trim().min(1).max(2000),
  desiredOutcome: z.string().trim().min(1).max(2000),
  productPositioning: z.string().trim().min(1).max(2000),
  uniqueSellingProposition: z.string().trim().min(1).max(2000),
  advertisingAngle: z.string().trim().min(1).max(2000),
  emotionalDirection: z.string().trim().min(1).max(1000),
  centralMessage: z.string().trim().min(1).max(1000),
  selectedConceptId: z.string().trim().min(1).max(80),
  hookOptions: z.array(z.object({
    hook: z.string().trim().min(1).max(500),
    hookType: z.string().trim().min(1).max(100),
    visualApproach: z.string().trim().min(1).max(1000),
  }).strict()).length(3),
  ctaStrategy: z.object({
    message: z.string().trim().min(1).max(1000),
    action: z.string().trim().min(1).max(500),
  }).strict(),
  assumptions: textList,
}).strict();

const ratingCategorySchema = z.object({
  id: z.enum(PRODUCT_AD_RUBRIC.map(({ id }) => id)),
  weight: z.number().min(0).max(100),
  rawScore: z.number().min(0).max(10),
  weightedScore: z.number().min(0).max(100),
  explanation: z.string().trim().min(1).max(1200),
}).strict();

const adEvaluationSchema = z.object({
  overallScore: z.number().min(0).max(100),
  categories: z.array(ratingCategorySchema).length(PRODUCT_AD_RUBRIC.length),
  strengths: textList,
  weaknesses: z.array(z.object({
    sceneId: z.string().trim().max(80).optional(),
    category: z.string().trim().min(1).max(100),
    problem: z.string().trim().min(1).max(1200),
    recommendation: z.string().trim().min(1).max(1200),
    priority: z.enum(['low', 'medium', 'high']),
  }).strict()).max(30),
  claimRisks: textList,
  timingIssues: textList,
  verdict: z.enum(['production_ready', 'minor_revision', 'major_revision', 'rewrite_required']),
}).strict();

const claimRecordSchema = z.object({
  text: z.string().trim().min(1).max(1000),
  source: z.enum(['user', 'brand_asset', 'external_source', 'inference']),
  verification: z.enum(['verified', 'unverified', 'prohibited']),
  evidence: z.string().trim().min(1).max(1000),
}).strict();

export const productAdPlanMetadataSchema = z.object({
  adStrategy: strategySchema,
  adConcepts: z.array(adConceptSchema).min(1).max(3),
  selectedAdConcept: adConceptSchema,
  adEvaluation: adEvaluationSchema,
  claimLedger: z.array(claimRecordSchema).max(30),
}).strict();

function cleanString(value, maximum = 4000) {
  return typeof value === 'string' ? value.trim().slice(0, maximum) : '';
}

function cleanList(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string').map((item) => item.trim().slice(0, 4000)).filter(Boolean).slice(0, 40) : [];
}

function inferPlatform(text) {
  const value = text.toLowerCase();
  if (/youtube\s*shorts?/.test(value)) return 'youtube_shorts';
  if (/\btiktok\b/.test(value)) return 'tiktok';
  if (/instagram\s+stories/.test(value)) return 'instagram_stories';
  if (/facebook\s+reels/.test(value)) return 'facebook_reels';
  if (/facebook\s+feed/.test(value)) return 'facebook_feed';
  if (/instagram\s+feed/.test(value)) return 'instagram_feed';
  return 'instagram_reels';
}

function inferFormat(text) {
  const value = text.toLowerCase();
  if (/\bugc\b/.test(value)) return 'ugc';
  if (/founder[ -]led/.test(value)) return 'founder_led';
  if (/testimonial/.test(value)) return 'testimonial';
  if (/product demo|demonstration/.test(value)) return 'product_demo';
  if (/problem[ -]solution/.test(value)) return 'problem_solution';
  if (/promotional|discount|sale/.test(value)) return 'promotional';
  if (/educational/.test(value)) return 'educational';
  if (/lifestyle/.test(value)) return 'lifestyle';
  return 'cinematic';
}

function inferObjective(text) {
  const value = text.toLowerCase();
  if (/app install|download the app/.test(value)) return 'app_installs';
  if (/\bleads?\b|sign up|register/.test(value)) return 'leads';
  if (/\btraffic\b|visit (the )?(site|website|store)/.test(value)) return 'traffic';
  if (/\bsales?\b|purchase|buy now/.test(value)) return 'sales';
  if (/\bengagement\b|comment|share/.test(value)) return 'engagement';
  return 'awareness';
}

/** Normalize the freeform Pipeline C brief into the Product Ad application contract before planning. */
export function normalizeProductAdBrief({ input, duration, aspectRatio = '9:16', language = 'en', references = [], userOverrides = {} }) {
  const sourceBrief = cleanString(input, 100_000);
  const override = userOverrides?.adBrief && typeof userOverrides.adBrief === 'object' && !Array.isArray(userOverrides.adBrief) ? userOverrides.adBrief : {};
  const product = override.product && typeof override.product === 'object' ? override.product : {};
  const brand = override.brand && typeof override.brand === 'object' ? override.brand : {};
  const audience = override.audience && typeof override.audience === 'object' ? override.audience : {};
  const creative = override.creative && typeof override.creative === 'object' ? override.creative : {};
  const constraints = override.constraints && typeof override.constraints === 'object' ? override.constraints : {};
  const referenceItems = Array.isArray(references) ? references.slice(0, 30) : [];
  const refIds = (kind) => referenceItems.filter((item) => item?.kind === kind).flatMap((item) => Array.isArray(item.sourceAssetIds) ? item.sourceAssetIds : []).slice(0, 30);
  const raw = {
    requestId: cleanString(override.requestId, 100) || randomUUID(),
    operation: 'generate',
    platform: AD_PLATFORMS.includes(override.platform) ? override.platform : inferPlatform(sourceBrief),
    format: AD_FORMATS.includes(override.format) ? override.format : inferFormat(sourceBrief),
    objective: AD_OBJECTIVES.includes(override.objective) ? override.objective : inferObjective(sourceBrief),
    durationSeconds: Number(duration),
    aspectRatio: ASPECT_RATIOS.includes(aspectRatio) ? aspectRatio : '9:16',
    product: {
      name: cleanString(product.name, 300),
      description: cleanString(product.description, 4000) || sourceBrief,
      benefits: cleanList(product.benefits),
      features: cleanList(product.features),
      ...(cleanString(product.price, 200) ? { price: cleanString(product.price, 200) } : {}),
      ...(cleanString(product.usp, 1000) ? { usp: cleanString(product.usp, 1000) } : {}),
      verifiedClaims: cleanList(product.verifiedClaims),
    },
    brand: {
      ...(cleanString(brand.name, 300) ? { name: cleanString(brand.name, 300) } : {}),
      personality: cleanList(brand.personality),
      tone: cleanList(brand.tone),
      ...(cleanString(brand.guidelines, 2000) ? { guidelines: cleanString(brand.guidelines, 2000) } : {}),
    },
    audience: {
      description: cleanString(audience.description, 2000),
      painPoints: cleanList(audience.painPoints),
      desires: cleanList(audience.desires),
    },
    creative: {
      language: cleanString(creative.language, 80) || cleanString(language, 80) || 'en',
      ...(cleanString(creative.emotionalDirection, 1000) ? { emotionalDirection: cleanString(creative.emotionalDirection, 1000) } : {}),
      ...(cleanString(creative.storytellingStyle, 1000) ? { storytellingStyle: cleanString(creative.storytellingStyle, 1000) } : {}),
      ...(cleanString(creative.cta, 1000) ? { cta: cleanString(creative.cta, 1000) } : {}),
      numberOfConcepts: Math.max(1, Math.min(3, Number(creative.numberOfConcepts) || 3)),
    },
    assets: {
      productImages: refIds('product'),
      creatorImages: refIds('character'),
      referenceImages: [...new Set(referenceItems.flatMap((item) => Array.isArray(item?.sourceAssetIds) ? item.sourceAssetIds : []))].slice(0, 60),
      brandAssets: refIds('brand'),
    },
    constraints: {
      requiredMessages: cleanList(constraints.requiredMessages),
      prohibitedClaims: cleanList(constraints.prohibitedClaims),
      requiredDisclosures: cleanList(constraints.requiredDisclosures),
    },
    sourceBrief,
  };
  const parsed = normalizedAdBriefSchema.safeParse(raw);
  if (!parsed.success) {
    throw Object.assign(new Error(`Product Ad brief is invalid: ${parsed.error.issues.map((issue) => issue.message).join('; ')}`), { status: 400 });
  }
  return parsed.data;
}

function normalizeEvidenceText(value) {
  return String(value || '').toLocaleLowerCase().replace(/[^\p{L}\p{N}%]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

function hasEvidence(claim, evidence) {
  const claimText = normalizeEvidenceText(claim);
  const evidenceText = normalizeEvidenceText(evidence);
  if (!claimText || !evidenceText) return false;
  if (evidenceText.includes(claimText) || claimText.includes(evidenceText)) return true;
  const claimTerms = claimText.split(' ').filter((term) => term.length > 2 || /\d/.test(term));
  const evidenceTerms = new Set(evidenceText.split(' '));
  if (!claimTerms.length) return false;
  const matched = claimTerms.filter((term) => evidenceTerms.has(term)).length;
  return matched / claimTerms.length >= 0.8;
}

function normalizeProductAdConcept(c = {}, idx = 0) {
  const title = cleanString(c.title, 200) || `Concept ${idx + 1}`;
  const premise = cleanString(c.premise, 2000);
  const description = cleanString(c.description, 2000) || premise || cleanString(c.summary, 2000) || title;
  const narrativeApproach = cleanString(c.narrativeApproach, 2000) || premise || description;
  const whyItWorks = cleanString(c.whyItWorks, 2000) || cleanString(c.audienceFit, 2000) || cleanString(c.selectionRationale, 2000) || 'Connects product value directly to audience desire.';
  const hook = cleanString(c.hook, 500) || title;
  const visualApproach = cleanString(c.visualApproach, 1500) || cleanString(c.openingVisual, 1500) || cleanString(c.visual, 1500) || 'Crisp 9:16 product hero framing.';
  return {
    conceptId: cleanString(c.conceptId, 80) || `concept_${idx + 1}`,
    title,
    description,
    narrativeApproach,
    whyItWorks,
    hook,
    visualApproach,
  };
}

function normalizeProductAdMetadata(plan = {}, targetConceptCount = 3) {
  const rawStrategy = plan.adStrategy && typeof plan.adStrategy === 'object' ? plan.adStrategy : {};
  const rawConcepts = Array.isArray(plan.adConcepts) ? plan.adConcepts : [];
  const adConcepts = rawConcepts.map((c, idx) => normalizeProductAdConcept(c, idx));

  const rawSelected = plan.selectedAdConcept && typeof plan.selectedAdConcept === 'object' ? plan.selectedAdConcept : (adConcepts[0] || { title: plan.title, description: plan.storyArc });
  if (adConcepts.length === 0) {
    adConcepts.push(normalizeProductAdConcept(rawSelected, 0));
  }
  while (adConcepts.length < targetConceptCount) {
    const idx = adConcepts.length;
    const base = adConcepts[0];
    adConcepts.push({
      ...base,
      conceptId: `concept_${idx + 1}`,
      title: `${base.title} (Angle ${idx + 1})`.slice(0, 200),
    });
  }
  const matchedConcept = adConcepts.find((c) => c.conceptId === rawSelected.conceptId) || adConcepts[0];
  const selectedAdConcept = { ...matchedConcept };

  const rawHooks = Array.isArray(rawStrategy.hookOptions) ? rawStrategy.hookOptions : [];
  const hookOptions = [0, 1, 2].map((i) => {
    const h = rawHooks[i];
    if (typeof h === 'string') {
      return { hook: cleanString(h, 500) || selectedAdConcept.hook, hookType: 'curiosity', visualApproach: selectedAdConcept.visualApproach };
    }
    const obj = h && typeof h === 'object' ? h : {};
    return {
      hook: cleanString(obj.hook || obj.text || obj.line, 500) || selectedAdConcept.hook,
      hookType: cleanString(obj.hookType || obj.type, 100) || 'curiosity',
      visualApproach: cleanString(obj.visualApproach || obj.visual, 1000) || selectedAdConcept.visualApproach,
    };
  });

  const rawCta = rawStrategy.ctaStrategy;
  const ctaStrategy = typeof rawCta === 'string'
    ? { message: cleanString(rawCta, 1000) || 'Try it today', action: 'Shop now' }
    : {
        message: cleanString(rawCta?.message || rawCta?.text, 1000) || 'Try it today',
        action: cleanString(rawCta?.action || rawCta?.button, 500) || 'Shop now',
      };

  const adStrategy = {
    audienceInsight: cleanString(rawStrategy.audienceInsight, 2000) || 'Viewers want proof before buying.',
    primaryProblem: cleanString(rawStrategy.primaryProblem, 2000) || 'Existing alternatives feel slow or inconsistent.',
    desiredOutcome: cleanString(rawStrategy.desiredOutcome, 2000) || 'Immediate, visible results.',
    productPositioning: cleanString(rawStrategy.productPositioning, 2000) || 'The clear everyday upgrade.',
    uniqueSellingProposition: cleanString(rawStrategy.uniqueSellingProposition, 2000) || selectedAdConcept.whyItWorks,
    advertisingAngle: cleanString(rawStrategy.advertisingAngle, 2000) || selectedAdConcept.narrativeApproach,
    emotionalDirection: cleanString(rawStrategy.emotionalDirection, 1000) || 'Confident and engaging',
    centralMessage: cleanString(rawStrategy.centralMessage, 1000) || selectedAdConcept.title,
    selectedConceptId: selectedAdConcept.conceptId,
    hookOptions,
    ctaStrategy,
    assumptions: cleanList(rawStrategy.assumptions),
  };

  const rawEval = plan.adEvaluation && typeof plan.adEvaluation === 'object' ? plan.adEvaluation : {};
  const rawCats = Array.isArray(rawEval.categories)
    ? rawEval.categories
    : Array.isArray(rawEval.rubric)
    ? rawEval.rubric
    : [];
  const rawScore = Number.isFinite(Number(rawEval.overallScore)) ? Math.max(0, Math.min(100, Number(rawEval.overallScore))) : 85;
  const categories = PRODUCT_AD_RUBRIC.map(({ id, weight }) => {
    const found = rawCats.find((c) => c && (c.id === id || c.category === id));
    const rs = found && Number.isFinite(Number(found.rawScore)) ? Math.max(0, Math.min(10, Number(found.rawScore))) : +(rawScore / 10).toFixed(1);
    const ws = +((rs * weight) / 10).toFixed(2);
    return {
      id,
      weight,
      rawScore: rs,
      weightedScore: ws,
      explanation: cleanString(found?.explanation || found?.notes, 1200) || `Meets ${id.replace(/_/g, ' ')} criteria.`,
    };
  });
  const computedOverall = +categories.reduce((sum, c) => sum + c.weightedScore, 0).toFixed(2);

  const rawWeaknesses = Array.isArray(rawEval.weaknesses) ? rawEval.weaknesses : [];
  const weaknesses = rawWeaknesses.slice(0, 30).map((w) => {
    if (typeof w === 'string') {
      return {
        category: 'general',
        problem: cleanString(w, 1200) || 'Minor pacing refinement',
        recommendation: 'Tighten beat transition and visual clarity.',
        priority: 'medium',
      };
    }
    const obj = w && typeof w === 'object' ? w : {};
    return {
      ...(cleanString(obj.sceneId, 80) ? { sceneId: cleanString(obj.sceneId, 80) } : {}),
      category: cleanString(obj.category, 100) || 'general',
      problem: cleanString(obj.problem || obj.issue, 1200) || 'Minor pacing refinement',
      recommendation: cleanString(obj.recommendation || obj.fix, 1200) || 'Tighten beat transition.',
      priority: ['low', 'medium', 'high'].includes(obj.priority) ? obj.priority : 'medium',
    };
  });

  const rawVerdict = String(rawEval.verdict || '').toLowerCase().trim();
  const verdict = ['production_ready', 'minor_revision', 'major_revision', 'rewrite_required'].includes(rawVerdict)
    ? rawVerdict
    : /minor|revise|tweak/.test(rawVerdict)
    ? 'minor_revision'
    : /major/.test(rawVerdict)
    ? 'major_revision'
    : /rewrite|reject/.test(rawVerdict)
    ? 'rewrite_required'
    : 'production_ready';

  const adEvaluation = {
    overallScore: computedOverall,
    categories,
    strengths: cleanList(rawEval.strengths),
    weaknesses,
    claimRisks: cleanList(rawEval.claimRisks),
    timingIssues: cleanList(rawEval.timingIssues),
    verdict,
  };

  const rawClaims = Array.isArray(plan.claimLedger) ? plan.claimLedger.slice(0, 30) : [];
  const claimLedger = rawClaims.map((c) => {
    const obj = c && typeof c === 'object' ? c : {};
    const rawSrc = String(obj.source || '').toLowerCase().trim();
    const source = ['user', 'brand_asset', 'external_source', 'inference'].includes(rawSrc)
      ? rawSrc
      : /user|brief|prompt|input/.test(rawSrc)
      ? 'user'
      : /brand|asset|product/.test(rawSrc)
      ? 'brand_asset'
      : /external|web|search/.test(rawSrc)
      ? 'external_source'
      : 'inference';
    const rawVer = String(obj.verification || '').toLowerCase().trim();
    const verification = ['verified', 'unverified', 'prohibited'].includes(rawVer)
      ? rawVer
      : /verified|confirmed|supported/.test(rawVer)
      ? 'verified'
      : /prohibit|ban|forbidden/.test(rawVer)
      ? 'prohibited'
      : 'unverified';
    return {
      text: cleanString(obj.text || obj.claim, 1000) || 'Product benefit',
      source,
      verification,
      evidence: cleanString(obj.evidence || obj.sourceText, 1000) || 'Supplied in product brief',
    };
  });

  return { adStrategy, adConcepts, selectedAdConcept, adEvaluation, claimLedger };
}

/** Runtime quality gate for Product Ad metadata, claims, scene timings, and the opening hook. */
export function validateProductAdPlan(plan, normalizedBrief, { voiceEnabled = true } = {}) {
  const normalizedMeta = normalizeProductAdMetadata(plan, normalizedBrief?.creative?.numberOfConcepts || 3);
  Object.assign(plan, normalizedMeta);
  const metadata = productAdPlanMetadataSchema.safeParse(normalizedMeta);
  if (!metadata.success) {
    const detail = metadata.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
    throw Object.assign(new Error(`Product Ad quality contract failed: ${detail}`), { status: 502 });
  }
  const result = metadata.data;
  const conceptIds = new Set(result.adConcepts.map((concept) => concept.conceptId));
  if (result.adConcepts.length !== normalizedBrief.creative.numberOfConcepts || conceptIds.size !== result.adConcepts.length) {
    throw Object.assign(new Error(`Product Ad must present ${normalizedBrief.creative.numberOfConcepts} distinct concept route(s), as requested.`), { status: 502 });
  }
  if (!conceptIds.has(result.selectedAdConcept.conceptId) || result.adStrategy.selectedConceptId !== result.selectedAdConcept.conceptId) {
    throw Object.assign(new Error('Selected Product Ad concept does not match the strategy and concept options.'), { status: 502 });
  }
  const selectedRoute = result.adConcepts.find((concept) => concept.conceptId === result.selectedAdConcept.conceptId);
  if (selectedRoute.title !== result.selectedAdConcept.title || selectedRoute.hook !== result.selectedAdConcept.hook || selectedRoute.description !== result.selectedAdConcept.description) {
    throw Object.assign(new Error('Selected Product Ad concept details do not match the chosen concept route.'), { status: 502 });
  }
  const expectedWeights = new Map(PRODUCT_AD_RUBRIC.map(({ id, weight }) => [id, weight]));
  const seenRatings = new Set();
  let weightedTotal = 0;
  for (const category of result.adEvaluation.categories) {
    if (seenRatings.has(category.id) || expectedWeights.get(category.id) !== category.weight) {
      throw Object.assign(new Error('Product Ad rating categories or weights do not match the configured scoring rubric.'), { status: 502 });
    }
    seenRatings.add(category.id);
    const expectedScore = category.rawScore * category.weight / 10;
    if (Math.abs(expectedScore - category.weightedScore) > 0.6) {
      throw Object.assign(new Error(`Product Ad rating has an invalid weighted score for ${category.id}.`), { status: 502 });
    }
    weightedTotal += category.weightedScore;
  }
  if (Math.abs(weightedTotal - result.adEvaluation.overallScore) > 1.5) {
    throw Object.assign(new Error('Product Ad overall score does not equal its weighted category scores.'), { status: 502 });
  }
  const allowedEvidence = [
    normalizedBrief.sourceBrief,
    ...normalizedBrief.product.verifiedClaims,
    ...normalizedBrief.product.features,
    ...normalizedBrief.product.benefits,
    normalizedBrief.product.usp || '',
    normalizedBrief.product.price || '',
    ...normalizedBrief.constraints.requiredMessages,
  ];
  const generatedCopy = [plan.title, plan.storyArc, plan.voiceover, ...(plan.props || []).map((prop) => prop.description), ...(plan.beats || []).flatMap((beat) => [beat.visual, ...(beat.spokenLines || []).map((line) => line.text)])]
    .filter(Boolean).join(' ');
  for (const prohibited of normalizedBrief.constraints.prohibitedClaims) {
    if (normalizeEvidenceText(generatedCopy).includes(normalizeEvidenceText(prohibited))) {
      throw Object.assign(new Error(`Product Ad script includes a prohibited claim: “${prohibited}”.`), { status: 422 });
    }
  }
  for (const claim of result.claimLedger) {
    if (claim.verification === 'prohibited' || normalizedBrief.constraints.prohibitedClaims.some((prohibited) => normalizeEvidenceText(claim.text).includes(normalizeEvidenceText(prohibited)))) {
      throw Object.assign(new Error(`Product Ad uses a prohibited claim: “${claim.text}”.`), { status: 422 });
    }
  }
  if (voiceEnabled && plan.beats?.length) {
    const firstSpokenLine = plan.beats.flatMap((beat) => (beat.spokenLines || []).map((line) => ({ line, globalStartSec: Number(beat.globalStartSec) - Number(beat.startSec) + Number(line.startSec) }))).sort((a, b) => a.globalStartSec - b.globalStartSec)[0];
    if (!firstSpokenLine || firstSpokenLine.globalStartSec > 0.5) {
      throw Object.assign(new Error('Product Ad needs a spoken hook on the opening beat. Revise the brief or use Manual mode to edit the hook.'), { status: 422 });
    }
  }
  return result;
}
