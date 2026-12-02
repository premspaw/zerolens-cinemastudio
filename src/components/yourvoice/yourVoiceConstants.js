import {
  VOICE_LANGUAGES as Z_VOICE_LANGUAGES,
  VOICE_OPTIONS as Z_VOICE_OPTIONS,
  voiceLangOf,
} from '../../features/ZeroEdits/types';

export const VOICES = [
  // Female voices
  { name: 'Achernar', gender: 'Female', tags: ['Soft', 'Higher pitch'] },
  { name: 'Aoede', gender: 'Female', tags: ['Breezy', 'Middle pitch'] },
  { name: 'Autonoe', gender: 'Female', tags: ['Bright', 'Clear'] },
  { name: 'Callirrhoe', gender: 'Female', tags: ['Easy-going', 'Conversational'] },
  { name: 'Despina', gender: 'Female', tags: ['Smooth', 'Soft'] },
  { name: 'Erinome', gender: 'Female', tags: ['Clear', 'Direct'] },
  { name: 'Kore', gender: 'Female', tags: ['Firm', 'Professional'] },
  { name: 'Laomedeia', gender: 'Female', tags: ['Upbeat', 'Friendly'] },
  { name: 'Leda', gender: 'Female', tags: ['Youthful', 'Friendly'] },
  { name: 'Pulcherrima', gender: 'Female', tags: ['Forward', 'Expressive'] },
  { name: 'Sulafat', gender: 'Female', tags: ['Warm', 'Middle pitch'] },
  { name: 'Vindemiatrix', gender: 'Female', tags: ['Gentle', 'Middle pitch'] },
  { name: 'Zephyr', gender: 'Female', tags: ['Bright', 'Higher pitch'] },

  // Male voices
  { name: 'Achird', gender: 'Male', tags: ['Friendly', 'Lower middle pitch'] },
  { name: 'Algenib', gender: 'Male', tags: ['Gravelly', 'Lower pitch'] },
  { name: 'Algieba', gender: 'Male', tags: ['Smooth', 'Lower pitch'] },
  { name: 'Alnilam', gender: 'Male', tags: ['Firm', 'Lower middle pitch'] },
  { name: 'Charon', gender: 'Male', tags: ['Informative', 'Clear'] },
  { name: 'Enceladus', gender: 'Male', tags: ['Breathy', 'Intimate'] },
  { name: 'Fenrir', gender: 'Male', tags: ['Excitable', 'High-energy'] },
  { name: 'Gacrux', gender: 'Male', tags: ['Mature', 'Deep'] },
  { name: 'Iapetus', gender: 'Male', tags: ['Clear', 'Natural'] },
  { name: 'Orus', gender: 'Male', tags: ['Firm', 'Authoritative'] },
  { name: 'Puck', gender: 'Male', tags: ['Upbeat', 'Playful'] },
  { name: 'Rasalgethi', gender: 'Male', tags: ['Informative', 'Steady'] },
  { name: 'Sadachbia', gender: 'Male', tags: ['Lively', 'Lower pitch'] },
  { name: 'Sadaltager', gender: 'Male', tags: ['Knowledgeable', 'Middle pitch'] },
  { name: 'Schedar', gender: 'Male', tags: ['Even', 'Lower middle pitch'] },
  { name: 'Umbriel', gender: 'Male', tags: ['Easy-going', 'Lower middle pitch'] },
  { name: 'Zubenelgenubi', gender: 'Male', tags: ['Casual', 'Lower middle pitch'] },
];

const BASE_FEMALE_NAMES = new Set(
  VOICES.filter((v) => v.gender === 'Female').map((v) => v.name.toLowerCase())
);

const FEMALE_CHARACTER_IDS = new Set([
  'IN-NEERJA', 'IN-KAVYA', 'IN-MAYA',
  'TE-SHRUTI', 'TE-BHAVANA', 'TE-ANANYA', 'TE-DEEPTHI',
  'HI-ANANYA', 'HI-SWARA', 'HI-PRIYA',
  'KN-DIVYA', 'KN-SAHANA',
  'TA-PALLAVI', 'TA-MEERA', 'TA-ANITHA',
  'ML-SOBHANA', 'ML-ANJALI',
  'GLOBAL-STUDIO', 'US-JENNY', 'US-LEDA', 'US-DESPINA', 'US-CALLIRRHOE',
  'UK-FEMALE', 'UK-LIBBY', 'UK-BEATRICE',
  'ES-SOFIA', 'ES-ELVIRA',
  'FR-DENISE', 'FR-BRIGITTE',
  'DE-KATJA', 'DE-BERNA',
]);

export const VOICE_LANG_TO_SPOKEN = {
  'EN-IN': 'English',
  'EN-US': 'English',
  'EN-UK': 'English',
  TE: 'Telugu',
  HI: 'Hindi',
  KN: 'Kannada',
  TA: 'Tamil',
  ML: 'Malayalam',
  ES: 'Spanish',
  FR: 'French',
  DE: 'German',
};

// Re-export Z Editor's exact Language & Character hierarchy for Voice Studio
export const Z_EDITOR_LANGUAGES = Z_VOICE_LANGUAGES;
export { voiceLangOf };

const langMetaMap = new Map(Z_VOICE_LANGUAGES.map((l) => [l.id, l]));

export const Z_EDITOR_VOICES = Z_VOICE_OPTIONS.map((v) => {
  const langMeta = langMetaMap.get(v.lang);
  const isGeminiPrebuilt = v.id.startsWith('GEMINI-');
  const gender = isGeminiPrebuilt
    ? (BASE_FEMALE_NAMES.has(v.characterName.toLowerCase()) ? 'Female' : 'Male')
    : (FEMALE_CHARACTER_IDS.has(v.id) ? 'Female' : 'Male');

  return {
    ...v,
    gender,
    langLabel: langMeta?.label || v.lang,
    langNativeLabel: langMeta?.nativeLabel || '',
    category: langMeta?.category || 'international',
    spokenLanguage: VOICE_LANG_TO_SPOKEN[v.lang] || null,
    tags: v.persona ? v.persona.split('•').map((s) => s.trim()).filter(Boolean) : [],
  };
});

export const MODELS = [
  { id: 'gemini-3.8-flash-tts', label: 'Gemini 3.8 Flash TTS', badge: 'Vertex AI', desc: 'Google Vertex AI · Gemini 3.8 Flash TTS with Director Persona Profiles' },
];

export const STYLES = [
  { value: 'Default', label: 'Default Style', desc: 'Standard balanced vocal delivery profile.' },
  { value: 'Vocal Smile', label: 'Vocal Smile', desc: 'Soft palate raised for bright, sunny, explicitly inviting tone.' },
  { value: 'Newscaster', label: 'Newscaster', desc: 'Authoritative, clear articulation with broadcast cadence.' },
  { value: 'Whisper', label: 'Whisper', desc: 'Intimate, breathy, close-to-mic proximity effect.' },
  { value: 'Empathetic', label: 'Empathetic', desc: 'Warm, understanding, soft tone with gentle inflections.' },
  { value: 'Promo/Hype', label: 'Promo/Hype', desc: 'High energy, punchy consonants, elongated excitement words.' },
  { value: 'Deadpan', label: 'Deadpan', desc: 'Flat affect, minimal pitch variation, dry delivery.' },
];

export const PACES = [
  { value: 'Default', label: 'Default Pace', desc: 'Standard natural tempo.' },
  { value: 'Natural', label: 'Natural', desc: 'Natural conversational pace.' },
  { value: 'Rapid Fire', label: 'Rapid Fire', desc: 'Fast, energetic, zero dead air.' },
  { value: 'The Drift', label: 'The Drift', desc: 'Slow, liquid, zero urgency with long pauses.' },
  { value: 'Staccato', label: 'Staccato', desc: 'Short, clipped sentences with distinct pauses.' },
];

export const ACCENTS = [
  { value: 'Neutral', label: 'Neutral (Default)', desc: 'Uses the selected character persona accent.' },
  { value: 'Indian', label: 'Indian Accent', desc: 'Traditional South Asian English inflections.' },
  { value: 'British', label: 'British Accent', desc: 'Received Pronunciation and UK cadence.' },
  { value: 'American', label: 'American Accent', desc: 'Standard General American pronunciation.' },
  { value: 'Australian', label: 'Australian Accent', desc: 'Standard Australian English accent.' },
];

// ── Languages ─────────────────────────────────────────────────────────────
export const LANGUAGE_GROUPS = [
  {
    id: 'indian-regional',
    label: 'Indian Local Languages',
    languages: [
      { value: 'English', label: 'English', code: 'en', desc: 'Global & Indian English synthesis' },
      { value: 'Telugu', label: 'Telugu (తెలుగు)', code: 'te', desc: 'Spoken in Andhra Pradesh & Telangana' },
      { value: 'Hindi', label: 'Hindi (हिन्दी)', code: 'hi', desc: 'Spoken across North India & Hinglish' },
      { value: 'Kannada', label: 'Kannada (ಕನ್ನಡ)', code: 'kn', desc: 'Spoken in Karnataka' },
      { value: 'Tamil', label: 'Tamil (தமிழ்)', code: 'ta', desc: 'Spoken in Tamil Nadu' },
      { value: 'Malayalam', label: 'Malayalam (മലയാളം)', code: 'ml', desc: 'Spoken in Kerala' },
    ],
  },
  {
    id: 'international',
    label: 'International Languages',
    languages: [
      { value: 'Spanish', label: 'Spanish (Español)', code: 'es', desc: 'European & Latin American variants' },
      { value: 'French', label: 'French (Français)', code: 'fr', desc: 'Standard French pronunciation' },
      { value: 'German', label: 'German (Deutsch)', code: 'de', desc: 'Standard German pronunciation' },
      { value: 'Mandarin', label: 'Mandarin (中文)', code: 'zh', desc: 'Standard Putonghua speech' },
      { value: 'Arabic', label: 'Arabic (العربية)', code: 'ar', desc: 'Modern Standard Arabic synthesis' },
    ],
  },
];

export const LANGUAGES = LANGUAGE_GROUPS.flatMap((group) =>
  group.languages.map((l) => ({ ...l, group: group.id, groupLabel: group.label }))
);

export const INTERNATIONAL_LANGUAGES = LANGUAGES.filter((l) => l.group === 'international');
export const INDIAN_REGIONAL_LANGUAGES = LANGUAGES.filter((l) => l.group === 'indian-regional');

export const SAMPLE_TAGS = [
  { tag: '[whispers]', label: 'Whisper', emoji: '🤫' },
  { tag: '[excitedly]', label: 'Excited', emoji: '✨' },
  { tag: '[laughs]', label: 'Laugh', emoji: '😄' },
  { tag: '[sighs]', label: 'Sigh', emoji: '😮‍💨' },
  { tag: '[sarcastically]', label: 'Sarcastic', emoji: '😏' },
  { tag: '[serious]', label: 'Serious', emoji: '🎯' },
  { tag: '[tired]', label: 'Tired', emoji: '🥱' },
  { tag: '[cough]', label: 'Cough', emoji: '😷' },
];

export const QUICK_PROMPTS = [
  {
    title: 'Cinematic Voiceover',
    text: 'In a world beyond tomorrow, silence is the only sound that echoes forever.',
  },
  {
    title: 'Product Launch Announcement',
    text: 'Welcome to ZeroLens AI Studio! Today we are unveiling the next evolution in generative media.',
  },
  {
    title: 'Narrator Tale',
    text: 'The traveller reached the crossroad at dusk. Neither road promised a safe return.',
  },
  {
    title: 'Creator Hook',
    text: 'Stop scrolling! Here are three AI tricks that will save you ten hours every single week.',
  },
];

// ── Studio Modes & Engines ────────────────────────────────────────────────
export const STUDIO_MODES = [
  { id: 'tts', label: 'Text to Speech', shortLabel: 'TTS', desc: 'Google Studio Voices & ElevenLabs Pro' },
  { id: 'clone', label: 'Voice Clone', shortLabel: 'Clone', badge: '₹4,999+', minTier: 'voice_clone', desc: 'Instant Voice Cloning from audio sample (Director ₹4,999+)' },
  { id: 'voice-changer', label: 'Voice Dubbing', shortLabel: 'Dubbing', badge: '₹4,999+', minTier: 'voice_dubbing', desc: 'Multilingual AI Voice Dubbing & Speech-to-Speech (Director ₹4,999+)' },
  { id: 'sfx', label: 'Sound Effects', shortLabel: 'SFX', badge: '₹2,499+', minTier: 'elevenlabs_tts_sfx', desc: 'Text-to-Sound Effects generator (Studio Master ₹2,499+)' },
  { id: 'audio-isolation', label: 'Voice Isolator', shortLabel: 'Isolator', badge: '₹4,999+', minTier: 'audio_isolation', desc: 'Strip background noise & music (Director ₹4,999+)' },
];

export const TTS_ENGINES = [
  { id: 'gemini', label: 'Google Voices', badge: 'Z Editor Voices', desc: 'Segregated by Language & Character · Regional Indian + Global + 30 Studio Voices' },
  { id: 'elevenlabs', label: 'ElevenLabs', badge: 'Pro + Clones', desc: 'Ultra-expressive Voices · Custom Clones · Fine Controls' },
];

export const ELEVENLABS_MODELS = [
  { id: 'eleven_multilingual_v2', label: 'Multilingual v2', badge: 'Best Quality', desc: 'Rich emotion & 29+ languages (recommended for narration & clones)' },
  { id: 'eleven_flash_v2_5', label: 'Flash v2.5', badge: 'Ultra Fast', desc: 'Low latency, 32 languages, half cost' },
  { id: 'eleven_turbo_v2_5', label: 'Turbo v2.5', badge: 'Balanced', desc: 'High quality & low latency across 32 languages' },
  { id: 'eleven_v3', label: 'Eleven v3 (Alpha)', badge: 'Expressive', desc: 'Most expressive delivery with audio tags' },
];

export const ELEVENLABS_STS_MODELS = [
  { id: 'eleven_multilingual_sts_v2', label: 'Multilingual STS v2', desc: 'Preserves emotion & timing across 29+ languages' },
  { id: 'eleven_english_sts_v2', label: 'English STS v2', desc: 'Optimized for English speech-to-speech' },
];

export const SFX_QUICK_PROMPTS = [
  { title: 'Cinematic Whoosh Hit', text: 'Deep cinematic bass drop with fast metallic whoosh transition' },
  { title: 'Rain on Window', text: 'Gentle steady rain pattering against a glass window with distant soft thunder' },
  { title: 'Sci-Fi UI Chime', text: 'Crisp futuristic holographic interface chime and subtle digital confirmation' },
  { title: 'Camera Shutter', text: 'Sharp mechanical DSLR camera shutter click in a quiet studio' },
];

export const CLONE_USE_CASES = ['Narration', 'Conversational', 'Social Media', 'Characters', 'News', 'Podcast'];
