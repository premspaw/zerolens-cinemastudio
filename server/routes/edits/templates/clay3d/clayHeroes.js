// ─────────────────────────────────────────────────────────────────────────────
// Clay 3D pipeline — hero identity resolution.
// Which clay hero a beat shows is decided HERE, per beat, from the explicit
// storyboard heroKey or inferred from the beat's text. Never one default for
// the whole reel.
// ─────────────────────────────────────────────────────────────────────────────

export const CLAY_HERO_KEYS = [
  'honey_jar', 'coin', 'heart', 'brain', 'planet', 'rocket', 'book', 'sprout',
  'cloud', 'robot', 'trophy', 'clock', 'temple_stone', 'shield', 'battery',
  'magnifying_glass', 'mountain', 'water_drop', 'warrior_deity', 'car_driver',
  'cat', 'fish', 'bird', 'elephant',
];
const CLAY_HERO_KEY_SET = new Set(CLAY_HERO_KEYS);

const CLAY_HERO_RX = [
  ['warrior_deity', /hanuman|warrior|deity|god|goddess|mytholog|monkey god|gada|crown prince/i],
  ['car_driver', /\bcar\b|drive|driving|vehicle|truck|bus|road trip|auto\b/i],
  ['elephant', /elephant/i],
  ['cat', /\bcat\b|kitten|kitty/i],
  ['fish', /\bfish\b|goldfish|koi|shark|whale/i],
  ['bird', /\bbird\b|sparrow|parrot|owl|eagle|penguin|duck/i],
  ['honey_jar', /honey|jar|jam|milk|spice|cook|chef|kitchen|cup of|coffee|tea pot/i],
  ['coin', /coin|money|rupee|gold|wealth|bank|tax|price|cash|salary|savings|invest|piggy/i],
  ['heart', /heart|health|blood|love|care|doctor|hospital|fitness/i],
  ['brain', /brain|mind|think|idea|memory|focus|psycholog|meditat/i],
  ['rocket', /rocket|launch|startup|boost|takeoff/i],
  ['planet', /planet|earth|space|world|globe|moon|orbit|astronaut|galaxy/i],
  ['book', /book|read|study|school|history|law|story|learn|exam/i],
  ['sprout', /plant|tree|sprout|leaf|seed|nature|forest|farm|garden|grow/i],
  ['cloud', /cloud|rain|weather|sky|wind|storm/i],
  ['robot', /robot|\bai\b|tech|code|chip|computer|phone|app|software/i],
  ['trophy', /trophy|win|sport|award|goal|medal|champion|victory/i],
  ['clock', /clock|time|hour|watch|alarm|schedule|habit|deadline/i],
  ['temple_stone', /temple|stone|pillar|monument|heritage|fort|statue|ancient/i],
  ['shield', /shield|safe|guard|protect|immune|security|insurance/i],
  ['battery', /battery|energy|power|charge|sleep|stamina/i],
  ['magnifying_glass', /search|magnif|lens|fact|clue|detective|investigat/i],
  ['mountain', /mountain|peak|hill|climb|rock|summit/i],
  ['water_drop', /water|drop|ocean|sea|river|wave|drink|rain/i],
];

/**
 * Resolve the clay hero key for a beat. Accepts an explicit key from the
 * storyboard LLM (validated against the library, or a bespoke snake_case
 * name passed through for custom drawing), otherwise infers from the text.
 * Never silently collapses to one default without checking the text first.
 */
export function resolveClayHeroKey(rawKey = '', ...texts) {
  const key = String(rawKey || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (CLAY_HERO_KEY_SET.has(key)) return key;
  const hay = texts.map((t) => String(t || '')).join(' ');
  // A bespoke snake_case hero name from the LLM (e.g. "chef", "red_dragon")
  // is kept so Stage 2 / custom-hero drawing can build it, but only when the
  // text actually mentions it — otherwise inference wins.
  if (/^[a-z][a-z0-9_]{1,30}$/.test(key) && new RegExp(`\\b${key.split('_')[0]}\\b`, 'i').test(hay)) return key;
  for (const [k, rx] of CLAY_HERO_RX) if (rx.test(hay)) return k;
  return 'honey_jar';
}

export function normalizeClayProps(rawProps, ...texts) {
  const fromLlm = (Array.isArray(rawProps) ? rawProps : [])
    .map((p) => String(p || '').trim().slice(0, 32))
    .filter(Boolean)
    .slice(0, 4);
  if (fromLlm.length) return fromLlm;
  const hay = texts.map((t) => String(t || '')).join(' ').toLowerCase();
  const found = [];
  for (const prop of ['gold coin', 'star', 'leaf', 'book', 'key', 'gem', 'heart', 'note', 'arrow', 'seed', 'drop', 'gear']) {
    if (hay.includes(prop.split(' ')[0]) && found.length < 3) found.push(prop);
  }
  return found.length ? found : ['sparkle', 'orb'];
}
