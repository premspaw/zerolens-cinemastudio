/**
 * Cinema Studio Audio & Music Prompt Policy
 *
 * Enforces the SFX + Music toggle pills across every Cinema Studio engine
 * (HappyWan Prime/Standard, Magic 2, MAYA, Seedance, Omni Flash, Veo, Motion).
 *
 * When Music is OFF (`generateMusic === false`), any music/BGM/score/soundtrack
 * instructions present in the user's prompt are stripped before the payload is
 * sent, and a strict no-music / SFX-focused directive is appended.
 */

export const NO_MUSIC_SFX_ONLY_DIRECTIVE =
  'Audio: Concentrate exclusively on realistic, detailed, synchronized environmental sound effects, natural foley, and ambient room tone. Strictly NO music at any cost — no background music, no BGM, no soundtrack, no musical score, no melody, no instruments, no singing. Only SFX is needed.';

export const NO_MUSIC_MUTED_DIRECTIVE =
  'Audio: Strictly NO music at any cost — no background music, no BGM, no soundtrack, no musical score, no melody. Muted / silent audio.';

export const SFX_AND_MUSIC_DIRECTIVE =
  'Audio: Realistic synchronized environmental sound effects, natural foley, and fitting cinematic background music.';

export const MUSIC_ONLY_DIRECTIVE =
  'Audio: Cinematic background music and soundtrack only. Keep sound effects minimal.';

const MANAGED_DIRECTIVE_MARKERS = [
  'Strictly NO music at any cost',
  'Strictly NO background music, NO BGM, NO soundtrack',
  'Realistic synchronized environmental sound effects, natural foley, and fitting cinematic background music.',
  'Cinematic background music and soundtrack only. Keep sound effects minimal.',
];

// Visual props/places that contain the word "music" and should NOT be stripped.
const VISUAL_MUSIC_NOUN_LOOKAHEAD =
  '(?!\\s+(?:box|boxes|store|stores|shop|shops|studio|studios|hall|halls|festival|festivals|room|rooms|stand|stands|player|players|sheet|sheets|video|videos|note|notes)\\b)';

/**
 * Strip music/BGM/soundtrack/score cues from a prompt when Music is toggled OFF.
 * Preserves visual nouns ("music box", "music studio", "sheet music", "musician")
 * and keeps all visual, dialogue, and SFX instructions intact.
 */
export function stripMusicFromPrompt(rawPrompt) {
  let text = String(rawPrompt || '');
  if (!text.trim()) return '';

  // 1. Remove bracketed or parenthesized music tags: [Music: ...], (with dramatic BGM), etc.
  text = text.replace(
    /\s*[\[(][^\]\)]*(?:\b(?:background\s+music|bgm|soundtrack|musical\s+score|film\s+score|orchestral\s+score|synth\s+score|music\s+track|music\s+bed)\b|\b(?:music|score|bgm)\s*:)[^\]\)]*[\])]/gi,
    ''
  );

  // 2. Remove standalone labeled music lines or sentences:
  //    "Music: dramatic strings.", "BGM: upbeat lo-fi beat\n", "Background music: ..."
  text = text.replace(
    /(?:^|[\n.;!?]\s*)(?:background\s+music|music\s+track|music\s+bed|musical\s+score|soundtrack|bgm|music|score)\s*:\s*[^\n.;!?]*(?:[.;!?]|(?=\n|$))/gi,
    (match) => (match.startsWith('\n') ? '\n' : match.startsWith('.') ? '.' : '')
  );

  // 3a. Remove preposition-introduced music clauses:
  //     "with dramatic orchestral background music playing in the background",
  //     ", accompanied by dramatic cinematic score"
  const prepMusicClauseRe = new RegExp(
    `(?:,\\s*|\\s+|^)(?:with|accompanied\\s+by|backed\\s+by|set\\s+to|scored\\s+with|featuring|over|underneath|plus)\\s+(?:a\\s+|an\\s+|the\\s+)?(?:(?:[a-z0-9'-]+\\s+){0,4})?(?:background\\s+music|bgm|soundtrack|musical\\s+score|cinematic\\s+score|orchestral\\s+score|ambient\\s+score|synth\\s+score|piano\\s+score|film\\s+score|music\\s+track|music\\s+bed|musical\\s+accompaniment|(?<!sheet\\s)\\bmusic\\b${VISUAL_MUSIC_NOUN_LOOKAHEAD})(?:\\s+(?:playing|swells?|swelling|builds?|building|fades?|fading|rises?|rising|plays?|tracks?|in\\s+the\\s+background|underneath|throughout|score|melody|beat|beats)){0,3}`,
    'gi'
  );
  text = text.replace(prepMusicClauseRe, '');

  // 3b. Remove standalone non-preposition music phrases at clause boundaries:
  //     ", eerie suspenseful music swells", "upbeat background music plays"
  const bareMusicClauseRe = new RegExp(
    `(?:,\\s*|^)(?:a\\s+|an\\s+|the\\s+)?(?:(?:[a-z0-9'-]+\\s+){0,3})?(?:background\\s+music|bgm|soundtrack|musical\\s+score|cinematic\\s+score|orchestral\\s+score|ambient\\s+score|synth\\s+score|piano\\s+score|film\\s+score|music\\s+track|music\\s+bed|musical\\s+accompaniment|(?<!sheet\\s)\\bmusic\\b${VISUAL_MUSIC_NOUN_LOOKAHEAD})(?:\\s+(?:playing|swells?|swelling|builds?|building|fades?|fading|rises?|rising|plays?|tracks?|in\\s+the\\s+background|underneath|throughout|score|melody|beat|beats)){0,3}`,
    'gi'
  );
  text = text.replace(bareMusicClauseRe, '');

  // 4. Clean up punctuation and whitespace artifacts left by removals.
  text = text
    .replace(/\(\s*\)/g, '')
    .replace(/\[\s*\]/g, '')
    .replace(/,\s*,+/g, ',')
    .replace(/,\s*([.;!?])/g, '$1')
    .replace(/([.;!?])\s*,/g, '$1')
    .replace(/\b(?:and|with|plus)\s*([.;!?]|$)/gi, '$1')
    .replace(/(?:^|\n)\s*Audio\s*:\s*[.;!?]?\s*(?=\n|$)/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\s*[,;.]+\s*/g, '')
    .trim();

  return text;
}

/**
 * Determine whether the underlying video model should emit an audio track.
 * Either SFX ON or Music ON requires audio generation enabled on models that
 * expose a `generate_audio` boolean.
 */
export function resolveEffectiveGenerateAudio({ generateAudio = true, generateMusic = false } = {}) {
  return Boolean(generateAudio || generateMusic);
}

/**
 * Apply the Cinema Studio SFX + Music pill preferences to any video prompt.
 *
 * - Music OFF + SFX ON  -> strips music mentions from prompt + appends strict no-music SFX-only directive.
 * - Music OFF + SFX OFF -> strips music mentions from prompt + appends strict no-music muted directive.
 * - Music ON  + SFX ON  -> keeps user music mentions + appends SFX + music directive.
 * - Music ON  + SFX OFF -> keeps user music mentions + appends music-only directive.
 *
 * Idempotent: calling this on both client and server will not duplicate the directive.
 */
export function applyCinemaAudioPreferences(
  prompt,
  { generateAudio = true, generateMusic = false } = {}
) {
  const raw = String(prompt || '').trim();
  if (!raw) return '';

  const sfxOn = Boolean(generateAudio);
  const musicOn = Boolean(generateMusic);

  // If already processed with one of our managed directives, don't duplicate it.
  if (MANAGED_DIRECTIVE_MARKERS.some((marker) => raw.includes(marker))) {
    return raw;
  }

  let base = musicOn ? raw : stripMusicFromPrompt(raw);
  if (!base) {
    // Fallback if the user's entire prompt was only music text and got stripped.
    base = 'Cinematic scene with natural motion.';
  }

  const directive = !musicOn
    ? (sfxOn ? NO_MUSIC_SFX_ONLY_DIRECTIVE : NO_MUSIC_MUTED_DIRECTIVE)
    : (sfxOn ? SFX_AND_MUSIC_DIRECTIVE : MUSIC_ONLY_DIRECTIVE);

  const separator = /[.!?]$/.test(base) ? ' ' : '. ';
  return `${base}${separator}${directive}`;
}
