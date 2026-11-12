// ─────────────────────────────────────────────────────────────────────────────
// VOICE PROFILES — Gemini 3.1 Flash TTS + Edge Neural TTS voice profiles
// Covers 30 Gemini prebuilts, Indian regional voices (Telugu, Kannada, Hindi,
// Tamil, Malayalam, Indian English) and International accents.
// ─────────────────────────────────────────────────────────────────────────────

export const GEMINI_PREBUILT_VOICES = [
  'Achernar', 'Achird', 'Algenib', 'Algieba', 'Alnilam', 'Aoede', 'Autonoe',
  'Callirrhoe', 'Charon', 'Despina', 'Enceladus', 'Erinome', 'Fenrir', 'Gacrux',
  'Iapetus', 'Kore', 'Laomedeia', 'Leda', 'Orus', 'Puck', 'Pulcherrima',
  'Rasalgethi', 'Sadachbia', 'Sadaltager', 'Schedar', 'Sulafat', 'Umbriel',
  'Vindemiatrix', 'Zephyr', 'Zubenelgenubi',
];

const GEMINI_VOICE_SET = new Set(GEMINI_PREBUILT_VOICES.map((v) => v.toLowerCase()));

export const GEMINI_TTS_VOICE_PROFILES = {
  // ── Indian English & Regional Slang ─────────────────────────────────────────
  'EN-IN': {
    geminiVoice: 'Kore',
    edgeFallback: 'en-IN-PrabhatNeural',
    label: 'Indian English • Prabhat (Kore)',
    directorNotes: 'Speak in a natural, conversational Indian English accent with warm, relatable creator cadence.',
  },
  'IN-SLANG': {
    geminiVoice: 'Kore',
    edgeFallback: 'en-IN-PrabhatNeural',
    label: 'Indian English • Urban Slang (Kore)',
    directorNotes: 'Speak in a natural, conversational urban Indian English accent (Bangalore/Mumbai creator vibe).',
  },
  'IN-NEERJA': {
    geminiVoice: 'Aoede',
    edgeFallback: 'en-IN-NeerjaNeural',
    label: 'Indian English • Neerja (Aoede)',
    directorNotes: 'Speak in an articulate, expressive Indian English accent with engaging narrative clarity.',
  },
  'IN-KAVYA': {
    geminiVoice: 'Leda',
    edgeFallback: 'en-IN-NeerjaNeural',
    label: 'Indian English • Kavya (Leda)',
    directorNotes: 'Speak in a warm, melodic, youthful Indian English creator voice with friendly inflection.',
  },
  'IN-ARJUN': {
    geminiVoice: 'Orus',
    edgeFallback: 'en-IN-PrabhatNeural',
    label: 'Indian English • Arjun (Orus)',
    directorNotes: 'Speak in a confident, resonant Indian English tech/business narrator cadence.',
  },
  'IN-VIHAAN-EN': {
    geminiVoice: 'Fenrir',
    edgeFallback: 'en-IN-PrabhatNeural',
    label: 'Indian English • Vihaan (Fenrir)',
    directorNotes: 'Speak with deep storytelling resonance and grounded Indian English articulation.',
  },
  'IN-MAYA': {
    geminiVoice: 'Zephyr',
    edgeFallback: 'en-IN-NeerjaNeural',
    label: 'Indian English • Maya (Zephyr)',
    directorNotes: 'Speak in a bright, modern Indian English voice with cinematic documentary flair.',
  },
  'IN-ROHIT': {
    geminiVoice: 'Puck',
    edgeFallback: 'en-IN-PrabhatNeural',
    label: 'Indian English • Rohit (Puck)',
    directorNotes: 'Speak in a fast, punchy, casual Indian English creator cadence with upbeat energy.',
  },

  // ── Telugu (TE) ────────────────────────────────────────────────────────────
  'TE-MOHAN': {
    geminiVoice: 'Orus',
    edgeFallback: 'te-IN-MohanNeural',
    label: 'Telugu • Mohan (Orus)',
    directorNotes: 'Speak in a confident, resonant Telugu storyteller cadence with natural pronunciation.',
  },
  'TE-SHRUTI': {
    geminiVoice: 'Kore',
    edgeFallback: 'te-IN-ShrutiNeural',
    label: 'Telugu • Shruti (Kore)',
    directorNotes: 'Speak in a warm, expressive, and melodic Telugu voice with natural conversational cadence.',
  },
  'TE-CHAITANYA': {
    geminiVoice: 'Puck',
    edgeFallback: 'te-IN-MohanNeural',
    label: 'Telugu • Chaitanya (Puck)',
    directorNotes: 'Speak in an energetic, punchy Telugu creator cadence suitable for high-retention reels.',
  },
  'TE-BHAVANA': {
    geminiVoice: 'Aoede',
    edgeFallback: 'te-IN-ShrutiNeural',
    label: 'Telugu • Bhavana (Aoede)',
    directorNotes: 'Speak in a bright, expressive, and articulate Telugu narration style.',
  },
  'TE-SURYA': {
    geminiVoice: 'Fenrir',
    edgeFallback: 'te-IN-MohanNeural',
    label: 'Telugu • Surya (Fenrir)',
    directorNotes: 'Speak in a dramatic, deep, and authoritative Telugu storyteller cadence.',
  },
  'TE-ANANYA': {
    geminiVoice: 'Leda',
    edgeFallback: 'te-IN-ShrutiNeural',
    label: 'Telugu • Ananya (Leda)',
    directorNotes: 'Speak in a gentle, friendly, and relatable Telugu creator voice.',
  },
  'TE-KARTHIK': {
    geminiVoice: 'Charon',
    edgeFallback: 'te-IN-MohanNeural',
    label: 'Telugu • Karthik (Charon)',
    directorNotes: 'Speak in a clear, informative, and crisp conversational Telugu delivery.',
  },
  'TE-DEEPTHI': {
    geminiVoice: 'Zephyr',
    edgeFallback: 'te-IN-ShrutiNeural',
    label: 'Telugu • Deepthi (Zephyr)',
    directorNotes: 'Speak in a velvety, cinematic Telugu narrator tone with emotional depth.',
  },

  // ── Hindi & Hinglish ────────────────────────────────────────────────────────
  'HI-VIHAAN': {
    geminiVoice: 'Fenrir',
    edgeFallback: 'hi-IN-MadhurNeural',
    label: 'Hindi • Vihaan (Fenrir)',
    directorNotes: 'Speak with warm Indian Hindi inflection, expressive storytelling emotion, and natural Desi cadence.',
  },
  'HI-ANANYA': {
    geminiVoice: 'Aoede',
    edgeFallback: 'hi-IN-SwaraNeural',
    label: 'Hindi • Ananya (Aoede)',
    directorNotes: 'Speak in a warm, expressive Indian female voice with natural Hindi storytelling charm.',
  },
  'IN-HINGLISH': {
    geminiVoice: 'Puck',
    edgeFallback: 'hi-IN-MadhurNeural',
    label: 'Desi Hinglish • Kabir (Puck)',
    directorNotes: 'Speak with high-energy Indian Hinglish creator charisma, punchy delivery, and warm Desi inflection.',
  },
  'HI-MADHUR': {
    geminiVoice: 'Orus',
    edgeFallback: 'hi-IN-MadhurNeural',
    label: 'Hindi • Madhur (Orus)',
    directorNotes: 'Speak in a confident, resonant Hindi voice with crisp pronunciation.',
  },
  'HI-SWARA': {
    geminiVoice: 'Kore',
    edgeFallback: 'hi-IN-SwaraNeural',
    label: 'Hindi • Swara (Kore)',
    directorNotes: 'Speak in a gentle, melodic Hindi narrator voice with natural warmth.',
  },
  'HI-ROSHAN': {
    geminiVoice: 'Charon',
    edgeFallback: 'hi-IN-MadhurNeural',
    label: 'Hindi • Roshan (Charon)',
    directorNotes: 'Speak in an upbeat, clear, and relatable Hindi vlogger cadence.',
  },
  'HI-PRIYA': {
    geminiVoice: 'Zephyr',
    edgeFallback: 'hi-IN-SwaraNeural',
    label: 'Hindi • Priya (Zephyr)',
    directorNotes: 'Speak in a velvety, smooth, and cinematic Hindi documentary voice.',
  },

  // ── Kannada (KN) ───────────────────────────────────────────────────────────
  'KN-KIRAN': {
    geminiVoice: 'Orus',
    edgeFallback: 'kn-IN-GaganNeural',
    label: 'Kannada • Kiran (Orus)',
    directorNotes: 'Speak with a confident, resonant Kannada storyteller cadence.',
  },
  'KN-DIVYA': {
    geminiVoice: 'Kore',
    edgeFallback: 'kn-IN-SapnaNeural',
    label: 'Kannada • Divya (Kore)',
    directorNotes: 'Speak with a warm, melodic Kannada cadence and clear, expressive articulation.',
  },
  'IN-SOUTH': {
    geminiVoice: 'Fenrir',
    edgeFallback: 'kn-IN-GaganNeural',
    label: 'Kannada • Gagan (Fenrir)',
    directorNotes: 'Speak with a grounded, articulate South Indian storyteller accent.',
  },
  'KN-CHETAN': {
    geminiVoice: 'Puck',
    edgeFallback: 'kn-IN-GaganNeural',
    label: 'Kannada • Chetan (Puck)',
    directorNotes: 'Speak in an energetic, punchy Kannada creator voice for dynamic reels.',
  },
  'KN-SAHANA': {
    geminiVoice: 'Aoede',
    edgeFallback: 'kn-IN-SapnaNeural',
    label: 'Kannada • Sahana (Aoede)',
    directorNotes: 'Speak in a gentle, expressive, and clear Kannada narration tone.',
  },
  'KN-RAKESH': {
    geminiVoice: 'Charon',
    edgeFallback: 'kn-IN-GaganNeural',
    label: 'Kannada • Rakesh (Charon)',
    directorNotes: 'Speak in an informative, crisp, and natural conversational Kannada style.',
  },

  // ── Tamil (TA) ─────────────────────────────────────────────────────────────
  'TA-VALLUVAR': {
    geminiVoice: 'Fenrir',
    edgeFallback: 'ta-IN-ValluvarNeural',
    label: 'Tamil • Valluvar (Fenrir)',
    directorNotes: 'Speak in a grounded, resonant Tamil storyteller cadence with crisp articulation.',
  },
  'TA-PALLAVI': {
    geminiVoice: 'Aoede',
    edgeFallback: 'ta-IN-PallaviNeural',
    label: 'Tamil • Pallavi (Aoede)',
    directorNotes: 'Speak in a bright, expressive, and melodic Tamil voice.',
  },
  'TA-KARTHIK': {
    geminiVoice: 'Orus',
    edgeFallback: 'ta-IN-ValluvarNeural',
    label: 'Tamil • Karthik (Orus)',
    directorNotes: 'Speak in a deep, confident Tamil narrator voice with authoritative cadence.',
  },
  'TA-MEERA': {
    geminiVoice: 'Kore',
    edgeFallback: 'ta-IN-PallaviNeural',
    label: 'Tamil • Meera (Kore)',
    directorNotes: 'Speak in a gentle, warm Tamil conversational tone with natural inflections.',
  },
  'TA-SURYA': {
    geminiVoice: 'Puck',
    edgeFallback: 'ta-IN-ValluvarNeural',
    label: 'Tamil • Surya (Puck)',
    directorNotes: 'Speak in a high-energy, fast-paced Tamil creator voice with punchy delivery.',
  },
  'TA-ANITHA': {
    geminiVoice: 'Zephyr',
    edgeFallback: 'ta-IN-PallaviNeural',
    label: 'Tamil • Anitha (Zephyr)',
    directorNotes: 'Speak in a smooth, cinematic Tamil documentary narrator tone.',
  },

  // ── Malayalam (ML) ─────────────────────────────────────────────────────────
  'ML-MIDHUN': {
    geminiVoice: 'Fenrir',
    edgeFallback: 'ml-IN-MidhunNeural',
    label: 'Malayalam • Midhun (Fenrir)',
    directorNotes: 'Speak in a natural, engaging Malayalam storyteller cadence.',
  },
  'ML-SOBHANA': {
    geminiVoice: 'Aoede',
    edgeFallback: 'ml-IN-SobhanaNeural',
    label: 'Malayalam • Sobhana (Aoede)',
    directorNotes: 'Speak in a gentle, articulate, and melodic Malayalam voice.',
  },
  'ML-RAHUL': {
    geminiVoice: 'Orus',
    edgeFallback: 'ml-IN-MidhunNeural',
    label: 'Malayalam • Rahul (Orus)',
    directorNotes: 'Speak in a resonant, confident Malayalam voice with clear articulation.',
  },
  'ML-ANJALI': {
    geminiVoice: 'Kore',
    edgeFallback: 'ml-IN-SobhanaNeural',
    label: 'Malayalam • Anjali (Kore)',
    directorNotes: 'Speak in a warm, expressive Malayalam storytelling style.',
  },
  'ML-ARUN': {
    geminiVoice: 'Puck',
    edgeFallback: 'ml-IN-MidhunNeural',
    label: 'Malayalam • Arun (Puck)',
    directorNotes: 'Speak in a punchy, upbeat Malayalam creator cadence.',
  },

  // ── English (US) ───────────────────────────────────────────────────────────
  'EN-US': {
    geminiVoice: 'Puck',
    edgeFallback: 'en-US-ChristopherNeural',
    label: 'US Creator • Christopher (Puck)',
    directorNotes: 'Speak in a dynamic, punchy American English creator voice.',
  },
  'GLOBAL-STUDIO': {
    geminiVoice: 'Zephyr',
    edgeFallback: 'en-US-AriaNeural',
    label: 'Global Documentary • Aria (Zephyr)',
    directorNotes: 'Speak in a cinematic, velvety documentary narrator voice.',
  },
  'US-SLANG': {
    geminiVoice: 'Charon',
    edgeFallback: 'en-US-ChristopherNeural',
    label: 'US Casual • Tyler (Charon)',
    directorNotes: 'Speak in a conversational, relaxed American creator cadence.',
  },
  'US-JENNY': {
    geminiVoice: 'Aoede',
    edgeFallback: 'en-US-JennyNeural',
    label: 'US Warm • Jenny (Aoede)',
    directorNotes: 'Speak in a warm, welcoming American female narrator voice.',
  },
  'US-GUY': {
    geminiVoice: 'Fenrir',
    edgeFallback: 'en-US-GuyNeural',
    label: 'US Hype • Guy (Fenrir)',
    directorNotes: 'Speak in an energetic, hype American reel narrator style.',
  },
  'US-ERIC': {
    geminiVoice: 'Orus',
    edgeFallback: 'en-US-EricNeural',
    label: 'US Authoritative • Eric (Orus)',
    directorNotes: 'Speak in a deep, authoritative American broadcast tone.',
  },
  'US-LEDA': {
    geminiVoice: 'Leda',
    edgeFallback: 'en-US-AriaNeural',
    label: 'US Vibrant • Leda (Leda)',
    directorNotes: 'Speak in a youthful, friendly, and bright American creator voice.',
  },
  'US-DESPINA': {
    geminiVoice: 'Despina',
    edgeFallback: 'en-US-JennyNeural',
    label: 'US Intimate • Despina (Despina)',
    directorNotes: 'Speak in a soft, smooth, intimate American storyteller voice.',
  },
  'US-ALGIEBA': {
    geminiVoice: 'Algieba',
    edgeFallback: 'en-US-EricNeural',
    label: 'US Resonant • Algieba (Algieba)',
    directorNotes: 'Speak in a rich, warm, and resonant American narrator voice.',
  },
  'US-CALLIRRHOE': {
    geminiVoice: 'Callirrhoe',
    edgeFallback: 'en-US-AriaNeural',
    label: 'US Relatable • Callirrhoe (Callirrhoe)',
    directorNotes: 'Speak in an easy-going, conversational American delivery.',
  },

  // ── English (UK) ───────────────────────────────────────────────────────────
  'UK-SLANG': {
    geminiVoice: 'Charon',
    edgeFallback: 'en-GB-RyanNeural',
    label: 'UK London • Oliver (Charon)',
    directorNotes: 'Speak in a crisp modern London British accent with witty, conversational cadence.',
  },
  'UK-FEMALE': {
    geminiVoice: 'Aoede',
    edgeFallback: 'en-GB-SoniaNeural',
    label: 'UK English • Emma (Aoede)',
    directorNotes: 'Speak in an articulate, warm, and natural British English accent.',
  },
  'UK-ARTHUR': {
    geminiVoice: 'Orus',
    edgeFallback: 'en-GB-ThomasNeural',
    label: 'UK BBC • Arthur (Orus)',
    directorNotes: 'Speak in a classic, distinguished BBC documentary British accent.',
  },
  'UK-LIBBY': {
    geminiVoice: 'Kore',
    edgeFallback: 'en-GB-LibbyNeural',
    label: 'UK Direct • Libby (Kore)',
    directorNotes: 'Speak in a crisp, clear, and direct contemporary British accent.',
  },
  'UK-GEORGE': {
    geminiVoice: 'Fenrir',
    edgeFallback: 'en-GB-RyanNeural',
    label: 'UK Dynamic • George (Fenrir)',
    directorNotes: 'Speak in an energetic, engaging British creator voice.',
  },
  'UK-BEATRICE': {
    geminiVoice: 'Zephyr',
    edgeFallback: 'en-GB-SoniaNeural',
    label: 'UK Scholarly • Beatrice (Zephyr)',
    directorNotes: 'Speak in a velvety, elegant British storytelling accent.',
  },
  'AU-SLANG': {
    geminiVoice: 'Charon',
    edgeFallback: 'en-AU-WilliamNeural',
    label: 'Aussie Casual • Laid-Back (Charon)',
    directorNotes: 'Speak in a warm, friendly Australian English accent with laid-back charm.',
  },

  // ── International: Spanish, French, German ──────────────────────────────────
  'ES-MATEO': {
    geminiVoice: 'Puck',
    edgeFallback: 'es-ES-AlvaroNeural',
    label: 'Spanish • Mateo (Puck)',
    directorNotes: 'Speak in expressive, natural, and engaging Spanish with warm inflection.',
  },
  'ES-SOFIA': {
    geminiVoice: 'Aoede',
    edgeFallback: 'es-ES-ElviraNeural',
    label: 'Spanish • Sofia (Aoede)',
    directorNotes: 'Speak in clear, melodic, and articulate Spanish with natural cadence.',
  },
  'ES-ALVARO': {
    geminiVoice: 'Orus',
    edgeFallback: 'es-ES-AlvaroNeural',
    label: 'Spanish • Alvaro (Orus)',
    directorNotes: 'Speak in a confident, punchy Spanish storyteller delivery.',
  },
  'ES-ELVIRA': {
    geminiVoice: 'Kore',
    edgeFallback: 'es-ES-ElviraNeural',
    label: 'Spanish • Elvira (Kore)',
    directorNotes: 'Speak in a smooth, cinematic Spanish narrator voice.',
  },
  'FR-HENRI': {
    geminiVoice: 'Fenrir',
    edgeFallback: 'fr-FR-HenriNeural',
    label: 'French • Henri (Fenrir)',
    directorNotes: 'Speak in a sophisticated, resonant French accent with expressive depth.',
  },
  'FR-DENISE': {
    geminiVoice: 'Aoede',
    edgeFallback: 'fr-FR-DeniseNeural',
    label: 'French • Denise (Aoede)',
    directorNotes: 'Speak in an elegant, articulate, and poised French accent.',
  },
  'FR-ALAIN': {
    geminiVoice: 'Orus',
    edgeFallback: 'fr-FR-HenriNeural',
    label: 'French • Alain (Orus)',
    directorNotes: 'Speak in a deep, confident French narrator voice.',
  },
  'FR-BRIGITTE': {
    geminiVoice: 'Kore',
    edgeFallback: 'fr-FR-DeniseNeural',
    label: 'French • Brigitte (Kore)',
    directorNotes: 'Speak in a warm, melodic French storytelling tone.',
  },
  'DE-CONRAD': {
    geminiVoice: 'Orus',
    edgeFallback: 'de-DE-ConradNeural',
    label: 'German • Conrad (Orus)',
    directorNotes: 'Speak in a confident, resonant German accent with clear articulation.',
  },
  'DE-KATJA': {
    geminiVoice: 'Kore',
    edgeFallback: 'de-DE-KatjaNeural',
    label: 'German • Katja (Kore)',
    directorNotes: 'Speak in a clear, precise, and natural German storytelling accent.',
  },
  'DE-KILLIAN': {
    geminiVoice: 'Fenrir',
    edgeFallback: 'de-DE-KillianNeural',
    label: 'German • Killian (Fenrir)',
    directorNotes: 'Speak in an energetic, dynamic German creator voice.',
  },
  'DE-BERNA': {
    geminiVoice: 'Aoede',
    edgeFallback: 'de-DE-KatjaNeural',
    label: 'German • Berna (Aoede)',
    directorNotes: 'Speak in a warm, melodic German narrator tone.',
  },
};

// Add explicit profiles for all 30 Gemini prebuilt names under GEMINI-*
for (const vName of GEMINI_PREBUILT_VOICES) {
  const upperKey = `GEMINI-${vName.toUpperCase()}`;
  if (!GEMINI_TTS_VOICE_PROFILES[upperKey]) {
    GEMINI_TTS_VOICE_PROFILES[upperKey] = {
      geminiVoice: vName,
      edgeFallback: 'en-US-AriaNeural',
      label: `Gemini Studio • ${vName}`,
      directorNotes: `Speak in a natural, expressive voice with the distinct personality of Gemini prebuilt voice ${vName}.`,
    };
  }
}

export const EDGE_VOICE_MAP = {
  'IN-SLANG': 'en-IN-PrabhatNeural',
  'IN-HINGLISH': 'hi-IN-MadhurNeural',
  'IN-SOUTH': 'kn-IN-GaganNeural',
  'IN-NEERJA': 'en-IN-NeerjaNeural',
  'IN-KAVYA': 'en-IN-NeerjaNeural',
  'IN-ARJUN': 'en-IN-PrabhatNeural',
  'IN-VIHAAN-EN': 'en-IN-PrabhatNeural',
  'IN-MAYA': 'en-IN-NeerjaNeural',
  'IN-ROHIT': 'en-IN-PrabhatNeural',
  'US-SLANG': 'en-US-ChristopherNeural',
  'US-JENNY': 'en-US-JennyNeural',
  'US-GUY': 'en-US-GuyNeural',
  'US-ERIC': 'en-US-EricNeural',
  'US-LEDA': 'en-US-AriaNeural',
  'US-DESPINA': 'en-US-JennyNeural',
  'US-ALGIEBA': 'en-US-EricNeural',
  'US-CALLIRRHOE': 'en-US-AriaNeural',
  'UK-SLANG': 'en-GB-RyanNeural',
  'UK-FEMALE': 'en-GB-SoniaNeural',
  'UK-ARTHUR': 'en-GB-ThomasNeural',
  'UK-LIBBY': 'en-GB-LibbyNeural',
  'UK-GEORGE': 'en-GB-RyanNeural',
  'UK-BEATRICE': 'en-GB-SoniaNeural',
  'AU-SLANG': 'en-AU-WilliamNeural',
  'GLOBAL-STUDIO': 'en-US-AriaNeural',
  'EN-IN': 'en-IN-PrabhatNeural',
  'EN-US': 'en-US-ChristopherNeural',
  'HI-VIHAAN': 'hi-IN-MadhurNeural',
  'HI-ANANYA': 'hi-IN-SwaraNeural',
  'HI-MADHUR': 'hi-IN-MadhurNeural',
  'HI-SWARA': 'hi-IN-SwaraNeural',
  'HI-ROSHAN': 'hi-IN-MadhurNeural',
  'HI-PRIYA': 'hi-IN-SwaraNeural',
  'KN-DIVYA': 'kn-IN-SapnaNeural',
  'KN-KIRAN': 'kn-IN-GaganNeural',
  'KN-CHETAN': 'kn-IN-GaganNeural',
  'KN-SAHANA': 'kn-IN-SapnaNeural',
  'KN-RAKESH': 'kn-IN-GaganNeural',
  'TA-VALLUVAR': 'ta-IN-ValluvarNeural',
  'TA-PALLAVI': 'ta-IN-PallaviNeural',
  'TA-KARTHIK': 'ta-IN-ValluvarNeural',
  'TA-MEERA': 'ta-IN-PallaviNeural',
  'TA-SURYA': 'ta-IN-ValluvarNeural',
  'TA-ANITHA': 'ta-IN-PallaviNeural',
  'TE-MOHAN': 'te-IN-MohanNeural',
  'TE-SHRUTI': 'te-IN-ShrutiNeural',
  'TE-CHAITANYA': 'te-IN-MohanNeural',
  'TE-BHAVANA': 'te-IN-ShrutiNeural',
  'TE-SURYA': 'te-IN-MohanNeural',
  'TE-ANANYA': 'te-IN-ShrutiNeural',
  'TE-KARTHIK': 'te-IN-MohanNeural',
  'TE-DEEPTHI': 'te-IN-ShrutiNeural',
  'ML-MIDHUN': 'ml-IN-MidhunNeural',
  'ML-SOBHANA': 'ml-IN-SobhanaNeural',
  'ML-RAHUL': 'ml-IN-MidhunNeural',
  'ML-ANJALI': 'ml-IN-SobhanaNeural',
  'ML-ARUN': 'ml-IN-MidhunNeural',
  'ES-MATEO': 'es-ES-AlvaroNeural',
  'ES-SOFIA': 'es-ES-ElviraNeural',
  'ES-ALVARO': 'es-ES-AlvaroNeural',
  'ES-ELVIRA': 'es-ES-ElviraNeural',
  'FR-HENRI': 'fr-FR-HenriNeural',
  'FR-DENISE': 'fr-FR-DeniseNeural',
  'FR-ALAIN': 'fr-FR-HenriNeural',
  'FR-BRIGITTE': 'fr-FR-DeniseNeural',
  'DE-CONRAD': 'de-DE-ConradNeural',
  'DE-KATJA': 'de-DE-KatjaNeural',
  'DE-KILLIAN': 'de-DE-KillianNeural',
  'DE-BERNA': 'de-DE-KatjaNeural',
  male: 'en-IN-PrabhatNeural',
  female: 'en-US-AriaNeural',
  energetic: 'en-US-GuyNeural',
  calm: 'en-US-JennyNeural',
  narrator: 'en-US-EricNeural',
  storyteller: 'en-GB-RyanNeural',
};

/**
 * Resolves any incoming voice key (e.g. 'TE-SHRUTI', 'Puck', 'GEMINI-AOEDE', 'US-JENNY')
 * to a concrete Gemini voice profile with edge fallback.
 */
export function resolveVoiceProfile(voiceKey) {
  if (!voiceKey || typeof voiceKey !== 'string') {
    return GEMINI_TTS_VOICE_PROFILES['IN-SLANG'];
  }

  // 1. Direct match in profiles
  if (GEMINI_TTS_VOICE_PROFILES[voiceKey]) {
    return GEMINI_TTS_VOICE_PROFILES[voiceKey];
  }

  // 2. Direct match with GEMINI-* prefix
  const upperKey = voiceKey.toUpperCase();
  if (GEMINI_TTS_VOICE_PROFILES[upperKey]) {
    return GEMINI_TTS_VOICE_PROFILES[upperKey];
  }

  // 3. Raw Gemini prebuilt name (e.g. 'Puck', 'Aoede', 'puck')
  const cleanName = voiceKey.replace(/^gemini[-_:]/i, '').trim();
  const matchedPrebuilt = GEMINI_PREBUILT_VOICES.find(
    (name) => name.toLowerCase() === cleanName.toLowerCase()
  );
  if (matchedPrebuilt) {
    return {
      geminiVoice: matchedPrebuilt,
      edgeFallback: 'en-US-AriaNeural',
      label: `Gemini Studio • ${matchedPrebuilt}`,
      directorNotes: `Speak with the distinct cadence, natural delivery, and vocal tone of Gemini voice ${matchedPrebuilt}.`,
    };
  }

  // 4. Default fallback
  return GEMINI_TTS_VOICE_PROFILES['IN-SLANG'];
}

