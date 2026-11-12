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
  { name: 'Zubenelgenubi', gender: 'Male', tags: ['Casual', 'Lower middle pitch'] }
];

export const MODELS = [
  { id: 'gemini-3.1-flash-tts-preview', label: 'Gemini 3.1 Flash TTS (Preview)', badge: 'Vertex AI', desc: 'Google Vertex AI · Gemini 3.1 Flash TTS (Preview) — the only TTS engine used' }
];

export const STYLES = [
  { value: 'Default', label: 'Default Style', desc: 'Standard balanced vocal delivery profile.' },
  { value: 'Vocal Smile', label: 'Vocal Smile', desc: 'Soft palate raised for bright, sunny, explicitly inviting tone.' },
  { value: 'Newscaster', label: 'Newscaster', desc: 'Authoritative, clear articulation with broadcast cadence.' },
  { value: 'Whisper', label: 'Whisper', desc: 'Intimate, breathy, close-to-mic proximity effect.' },
  { value: 'Empathetic', label: 'Empathetic', desc: 'Warm, understanding, soft tone with gentle inflections.' },
  { value: 'Promo/Hype', label: 'Promo/Hype', desc: 'High energy, punchy consonants, elongated excitement words.' },
  { value: 'Deadpan', label: 'Deadpan', desc: 'Flat affect, minimal pitch variation, dry delivery.' }
];

export const PACES = [
  { value: 'Default', label: 'Default Pace', desc: 'Standard natural tempo.' },
  { value: 'Natural', label: 'Natural', desc: 'Natural conversational pace.' },
  { value: 'Rapid Fire', label: 'Rapid Fire', desc: 'Fast, energetic, zero dead air.' },
  { value: 'The Drift', label: 'The Drift', desc: 'Slow, liquid, zero urgency with long pauses.' },
  { value: 'Staccato', label: 'Staccato', desc: 'Short, clipped sentences with distinct pauses.' }
];

export const ACCENTS = [
  { value: 'Neutral', label: 'Neutral (Default)', desc: 'Standard balanced vocal accent.' },
  { value: 'Indian', label: 'Indian Accent', desc: 'Traditional South Asian English inflections.' },
  { value: 'British', label: 'British Accent', desc: 'Received Pronunciation and UK cadence.' },
  { value: 'American', label: 'American Accent', desc: 'Standard General American pronunciation.' },
  { value: 'Australian', label: 'Australian Accent', desc: 'Standard Australian English accent.' }
];

// ── Languages ─────────────────────────────────────────────────────────────
// Gemini 3.1 Flash TTS voices are NOT locked to one language — every one of
// the 30 voices above can speak every language below. The language only
// steers pronunciation; the voice keeps its own base details
// (name · gender · pitch/style tags).
// 5 major international + 5 Indian regional (Kannada included).
export const LANGUAGE_GROUPS = [
  {
    id: 'international',
    label: 'International — Major 5',
    languages: [
      { value: 'English', label: 'English', code: 'en', desc: 'Global default synthesis language' },
      { value: 'Spanish', label: 'Spanish (Español)', code: 'es', desc: 'European & Latin American variants' },
      { value: 'Mandarin', label: 'Mandarin (中文)', code: 'zh', desc: 'Standard Putonghua speech' },
      { value: 'Arabic', label: 'Arabic (العربية)', code: 'ar', desc: 'Modern Standard Arabic synthesis' },
      { value: 'French', label: 'French (Français)', code: 'fr', desc: 'Standard French pronunciation' }
    ]
  },
  {
    id: 'indian-regional',
    label: 'India — Regional 5',
    languages: [
      { value: 'Hindi', label: 'Hindi (हिन्दी)', code: 'hi', desc: 'Spoken across North India' },
      { value: 'Kannada', label: 'Kannada (ಕನ್ನಡ)', code: 'kn', desc: 'Spoken in Karnataka' },
      { value: 'Telugu', label: 'Telugu (తెలుగు)', code: 'te', desc: 'Spoken in Andhra Pradesh & Telangana' },
      { value: 'Tamil', label: 'Tamil (தமிழ்)', code: 'ta', desc: 'Spoken in Tamil Nadu' },
      { value: 'Malayalam', label: 'Malayalam (മലയാളം)', code: 'ml', desc: 'Spoken in Kerala' }
    ]
  }
];

// Flat list (same shape as before) for lookups, history and the API payload.
export const LANGUAGES = LANGUAGE_GROUPS.flatMap(group =>
  group.languages.map(l => ({ ...l, group: group.id, groupLabel: group.label }))
);

export const INTERNATIONAL_LANGUAGES = LANGUAGES.filter(l => l.group === 'international');
export const INDIAN_REGIONAL_LANGUAGES = LANGUAGES.filter(l => l.group === 'indian-regional');

export const SAMPLE_TAGS = [
  { tag: '[whispers]', label: 'Whisper', emoji: '🤫' },
  { tag: '[excitedly]', label: 'Excited', emoji: '✨' },
  { tag: '[laughs]', label: 'Laugh', emoji: '😄' },
  { tag: '[sighs]', label: 'Sigh', emoji: '😮‍💨' },
  { tag: '[sarcastically]', label: 'Sarcastic', emoji: '😏' },
  { tag: '[serious]', label: 'Serious', emoji: '🎯' },
  { tag: '[tired]', label: 'Tired', emoji: '🥱' },
  { tag: '[cough]', label: 'Cough', emoji: '😷' }
];

export const QUICK_PROMPTS = [
  {
    title: 'Cinematic Voiceover',
    text: 'In a world beyond tomorrow, [whispers] silence is the only sound that echoes forever.'
  },
  {
    title: 'Product Launch Announcement',
    text: 'Welcome to Sandbox AI Studio! [excitedly] Today we are unveiling the next evolution in generative media.'
  },
  {
    title: 'Narrator Tale',
    text: 'The traveller reached the crossroad at dusk. [sighs] Neither road promised safe return.'
  },
  {
    title: 'Playful Commentary',
    text: 'Did they actually think that would go unnoticed? [laughs] Let us see how they explain this one.'
  }
];

