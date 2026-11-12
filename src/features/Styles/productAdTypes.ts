export type AdPlatform =
  | 'instagram_reels'
  | 'instagram_stories'
  | 'instagram_feed'
  | 'facebook_reels'
  | 'facebook_feed'
  | 'tiktok'
  | 'youtube_shorts';

export type AdFormat =
  | 'ugc'
  | 'product_demo'
  | 'founder_led'
  | 'testimonial'
  | 'cinematic'
  | 'problem_solution'
  | 'lifestyle'
  | 'promotional'
  | 'educational';

export type AdObjective = 'awareness' | 'engagement' | 'traffic' | 'leads' | 'sales' | 'app_installs';
export type AdAspectRatio = '9:16' | '4:5' | '1:1' | '16:9';

/** Normalized input passed to the Product Ad creative director. */
export interface AdBrief {
  requestId: string;
  operation: 'generate';
  platform: AdPlatform;
  format: AdFormat;
  objective: AdObjective;
  durationSeconds: number;
  aspectRatio: AdAspectRatio;
  product: {
    name: string;
    description: string;
    benefits: string[];
    features: string[];
    price?: string;
    usp?: string;
    verifiedClaims: string[];
  };
  brand: {
    name?: string;
    personality: string[];
    tone: string[];
    guidelines?: string;
  };
  audience: {
    description: string;
    painPoints: string[];
    desires: string[];
  };
  creative: {
    language: string;
    emotionalDirection?: string;
    storytellingStyle?: string;
    cta?: string;
    numberOfConcepts: number;
  };
  assets: {
    productImages: string[];
    creatorImages: string[];
    referenceImages: string[];
    brandAssets: string[];
  };
  constraints: {
    requiredMessages: string[];
    prohibitedClaims: string[];
    requiredDisclosures: string[];
  };
  sourceBrief: string;
}

export interface AdConcept {
  conceptId: string;
  title: string;
  description: string;
  narrativeApproach: string;
  whyItWorks: string;
  hook: string;
  visualApproach: string;
}

export type AdScenePurpose = 'hook' | 'problem' | 'introduction' | 'demonstration' | 'benefit' | 'proof' | 'emotional_payoff' | 'cta';

export interface AdScene {
  sceneId: string;
  order: number;
  startTime: number;
  endTime: number;
  durationSeconds: number;
  purpose: AdScenePurpose;
  visual: {
    description: string;
    subject: string;
    action: string;
    environment: string;
    shotType: string;
    cameraMovement: string;
    composition: string;
    lighting: string;
    referenceAssets: string[];
  };
  performance?: { characterId: string; behavior: string; expression: string; deliveryStyle: string };
  audio: { dialogue?: string; voiceover?: string; music?: string; soundEffects: string[]; ambience?: string };
  overlays: Array<{ text: string; appearance: string; startOffset: number; durationSeconds: number }>;
  transition: { type: string; description: string };
}

export interface AdScript {
  scriptId: string;
  version: number;
  platform: AdPlatform;
  format: AdFormat;
  title: string;
  conceptId: string;
  durationSeconds: number;
  aspectRatio: string;
  strategy: { audience: string; coreMessage: string; emotionalDirection: string; advertisingAngle: string };
  scenes: AdScene[];
  cta: { spoken?: string; onScreen: string; action: string };
  productionNotes: { editingStyle: string; visualStyle: string; musicDirection: string; continuityRules: string[] };
}

export interface CreativeStrategy {
  audienceInsight: string;
  primaryProblem: string;
  desiredOutcome: string;
  productPositioning: string;
  uniqueSellingProposition: string;
  advertisingAngle: string;
  emotionalDirection: string;
  centralMessage: string;
  selectedConceptId: string;
  hookOptions: Array<{ hook: string; hookType: string; visualApproach: string }>;
  ctaStrategy: { message: string; action: string };
  assumptions: string[];
}

export type AdClaimSource = 'user' | 'brand_asset' | 'external_source' | 'inference';
export type AdClaimVerification = 'verified' | 'unverified' | 'prohibited';
export interface ClaimRecord {
  text: string;
  source: AdClaimSource;
  verification: AdClaimVerification;
  evidence: string;
}

export type AdRatingCategoryId =
  | 'hook'
  | 'audience_relevance'
  | 'message_clarity'
  | 'storytelling'
  | 'emotional_engagement'
  | 'product_benefits'
  | 'visual_storytelling'
  | 'audio_dialogue'
  | 'pacing'
  | 'cta'
  | 'platform_fit';

export interface AdRating {
  overallScore: number;
  categories: Array<{
    id: AdRatingCategoryId;
    weight: number;
    rawScore: number;
    weightedScore: number;
    explanation: string;
  }>;
  strengths: string[];
  weaknesses: Array<{
    sceneId?: string;
    category: string;
    problem: string;
    recommendation: string;
    priority: 'low' | 'medium' | 'high';
  }>;
  claimRisks: string[];
  timingIssues: string[];
  verdict: 'production_ready' | 'minor_revision' | 'major_revision' | 'rewrite_required';
}

/** Product Ad adds strategy and quality notes to the existing Pipeline C storyboard contract. */
export interface ProductAdPlanMetadata {
  adStrategy: CreativeStrategy;
  adConcepts: AdConcept[];
  selectedAdConcept: AdConcept;
  adEvaluation: AdRating;
  claimLedger: ClaimRecord[];
}
