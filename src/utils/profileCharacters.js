/**
 * ZeroLens Profile Character Library (20 characters: 10 Boys + 10 Girls)
 * Deterministically assigns a cool, stylish animal or Powerpuff-inspired character
 * based on the user's profile name, with optional manual override persisted locally.
 */

export const PROFILE_CHARACTERS = [
  // ========================
  // BOYS (10 Characters)
  // ========================
  {
    id: 'boy-suit-cat',
    name: 'Sir Whiskers',
    title: 'Cat in a Suit',
    gender: 'boy',
    species: 'cat',
    keywords: ['cat', 'suit', 'tuxedo', 'whiskers', 'kitty', 'meow', 'boss'],
    bgGradient: ['#FFFFFF', '#F3F6FB'],
    bgAccent: '#6366F1',
    bgSoft: '#E0E7FF',
    bgPattern: 'arch',
  },
  {
    id: 'boy-lion-king',
    name: 'King Leo',
    title: 'Lion King',
    gender: 'boy',
    species: 'lion',
    keywords: ['king', 'lion', 'leo', 'simba', 'royal', 'crown', 'monarch'],
    bgGradient: ['#FFFFFF', '#FFFBEB'],
    bgAccent: '#F59E0B',
    bgSoft: '#FEF3C7',
    bgPattern: 'sunburst',
  },
  {
    id: 'boy-royal-tiger',
    name: 'Blaze Tiger',
    title: 'Royal Tiger',
    gender: 'boy',
    species: 'tiger',
    keywords: ['tiger', 'blaze', 'stripe', 'bengal', 'roar'],
    bgGradient: ['#FFFFFF', '#FFF7ED'],
    bgAccent: '#EA580C',
    bgSoft: '#FFEDD5',
    bgPattern: 'slashes',
  },
  {
    id: 'boy-cyber-wolf',
    name: 'Shadow Wolf',
    title: 'Cyber Wolf',
    gender: 'boy',
    species: 'wolf',
    keywords: ['wolf', 'shadow', 'cyber', 'alpha', 'fang'],
    bgGradient: ['#FFFFFF', '#F0F9FF'],
    bgAccent: '#0284C7',
    bgSoft: '#E0F2FE',
    bgPattern: 'grid',
  },
  {
    id: 'boy-shades-bear',
    name: 'Boss Bear',
    title: 'Shades Bear',
    gender: 'boy',
    species: 'bear',
    keywords: ['bear', 'grizzly', 'shades', 'cool', 'chill'],
    bgGradient: ['#FFFFFF', '#ECFDF5'],
    bgAccent: '#059669',
    bgSoft: '#D1FAE5',
    bgPattern: 'dots',
  },
  {
    id: 'boy-samurai-shiba',
    name: 'Ronin Shiba',
    title: 'Samurai Shiba',
    gender: 'boy',
    species: 'shiba',
    keywords: ['shiba', 'doge', 'samurai', 'ronin', 'dog', 'ninja'],
    bgGradient: ['#FFFFFF', '#FFF1F2'],
    bgAccent: '#E11D48',
    bgSoft: '#FFE4E6',
    bgPattern: 'rings',
  },
  {
    id: 'boy-neon-gorilla',
    name: 'Kong Neon',
    title: 'Neon Gorilla',
    gender: 'boy',
    species: 'gorilla',
    keywords: ['gorilla', 'kong', 'ape', 'neon', 'beast'],
    bgGradient: ['#FFFFFF', '#F7FEE7'],
    bgAccent: '#65A30D',
    bgSoft: '#ECFCCB',
    bgPattern: 'grid',
  },
  {
    id: 'boy-street-fox',
    name: 'Foxy Street',
    title: 'Streetwear Fox',
    gender: 'boy',
    species: 'fox',
    keywords: ['fox', 'street', 'sly', 'cap', 'urban'],
    bgGradient: ['#FFFFFF', '#F0FDFA'],
    bgAccent: '#0D9488',
    bgSoft: '#CCFBF1',
    bgPattern: 'dots',
  },
  {
    id: 'boy-astro-monkey',
    name: 'Astro Chimp',
    title: 'Space Monkey',
    gender: 'boy',
    species: 'monkey',
    keywords: ['monkey', 'chimp', 'astro', 'space', 'cosmic'],
    bgGradient: ['#FFFFFF', '#F5F3FF'],
    bgAccent: '#7C3AED',
    bgSoft: '#EDE9FE',
    bgPattern: 'sparkles',
  },
  {
    id: 'boy-rockstar-bull',
    name: 'Rocco Bull',
    title: 'Rockstar Bull',
    gender: 'boy',
    species: 'bull',
    keywords: ['bull', 'rock', 'rocco', 'horn', 'thunder'],
    bgGradient: ['#FFFFFF', '#FEFCE8'],
    bgAccent: '#D97706',
    bgSoft: '#FEF08A',
    bgPattern: 'slashes',
  },

  // ========================
  // GIRLS (10 Characters)
  // ========================
  {
    id: 'girl-powerpuff-blossom',
    name: 'Blossom Spark',
    title: 'Powerpuff Commander',
    gender: 'girl',
    species: 'powerpuff-blossom',
    keywords: ['powerpuff', 'blossom', 'girl', 'hero', 'pink', 'spark'],
    bgGradient: ['#FFFFFF', '#FDF2F8'],
    bgAccent: '#EC4899',
    bgSoft: '#FCE7F3',
    bgPattern: 'sparkles',
  },
  {
    id: 'girl-powerpuff-bubbles',
    name: 'Bubbles Pop',
    title: 'Powerpuff Electric',
    gender: 'girl',
    species: 'powerpuff-bubbles',
    keywords: ['bubbles', 'cute', 'sky', 'pop', 'blue'],
    bgGradient: ['#FFFFFF', '#F0F9FF'],
    bgAccent: '#0EA5E9',
    bgSoft: '#E0F2FE',
    bgPattern: 'rings',
  },
  {
    id: 'girl-powerpuff-buttercup',
    name: 'Buttercup Dash',
    title: 'Powerpuff Rebel',
    gender: 'girl',
    species: 'powerpuff-buttercup',
    keywords: ['buttercup', 'rebel', 'dash', 'green', 'fierce'],
    bgGradient: ['#FFFFFF', '#F0FDF4'],
    bgAccent: '#16A34A',
    bgSoft: '#DCFCE7',
    bgPattern: 'slashes',
  },
  {
    id: 'girl-tigress',
    name: 'Queen Tigress',
    title: 'Fierce Tigress',
    gender: 'girl',
    species: 'tigress',
    keywords: ['tigress', 'queen', 'tiara', 'fierce', 'gold'],
    bgGradient: ['#FFFFFF', '#FFFBEB'],
    bgAccent: '#D97706',
    bgSoft: '#FEF3C7',
    bgPattern: 'sunburst',
  },
  {
    id: 'girl-suit-kitty',
    name: 'Lady Purr',
    title: 'Suit Kitty',
    gender: 'girl',
    species: 'suit-kitty',
    keywords: ['kitty', 'purr', 'lady', 'blazer', 'chic'],
    bgGradient: ['#FFFFFF', '#FAF5FF'],
    bgAccent: '#9333EA',
    bgSoft: '#F3E8FF',
    bgPattern: 'arch',
  },
  {
    id: 'girl-neon-fox',
    name: 'Vixen Neon',
    title: 'Neon Fox',
    gender: 'girl',
    species: 'neon-fox',
    keywords: ['vixen', 'fox', 'kitsune', 'magenta'],
    bgGradient: ['#FFFFFF', '#FFF1F2'],
    bgAccent: '#F43F5E',
    bgSoft: '#FFE4E6',
    bgPattern: 'dots',
  },
  {
    id: 'girl-cyber-bunny',
    name: 'Bunni Cyber',
    title: 'Cyber Bunny',
    gender: 'girl',
    species: 'cyber-bunny',
    keywords: ['bunny', 'rabbit', 'bunni', 'lavender'],
    bgGradient: ['#FFFFFF', '#F5F3FF'],
    bgAccent: '#8B5CF6',
    bgSoft: '#EDE9FE',
    bgPattern: 'grid',
  },
  {
    id: 'girl-starlight-lynx',
    name: 'Luna Lynx',
    title: 'Starlight Lynx',
    gender: 'girl',
    species: 'starlight-lynx',
    keywords: ['lynx', 'luna', 'moon', 'star', 'panther'],
    bgGradient: ['#FFFFFF', '#EEF2FF'],
    bgAccent: '#4F46E5',
    bgSoft: '#E0E7FF',
    bgPattern: 'sparkles',
  },
  {
    id: 'girl-mochi-panda',
    name: 'Mochi Panda',
    title: 'Bubblegum Panda',
    gender: 'girl',
    species: 'mochi-panda',
    keywords: ['panda', 'mochi', 'bubblegum', 'bow'],
    bgGradient: ['#FFFFFF', '#FFF1F2'],
    bgAccent: '#FB7185',
    bgSoft: '#FFE4E6',
    bgPattern: 'dots',
  },
  {
    id: 'girl-cosmic-owl',
    name: 'Athena Owl',
    title: 'Cosmic Owl',
    gender: 'girl',
    species: 'cosmic-owl',
    keywords: ['owl', 'athena', 'wise', 'spectacles'],
    bgGradient: ['#FFFFFF', '#FAF5FF'],
    bgAccent: '#7C3AED',
    bgSoft: '#F3E8FF',
    bgPattern: 'rings',
  },
];

export const BOY_CHARACTERS = PROFILE_CHARACTERS.filter((c) => c.gender === 'boy');
export const GIRL_CHARACTERS = PROFILE_CHARACTERS.filter((c) => c.gender === 'girl');

const FEMALE_NAMES = new Set([
  'aadhya', 'aarti', 'aditi', 'aisha', 'akanksha', 'alia', 'alice', 'amanda', 'amelia',
  'amrita', 'ananya', 'anjali', 'anna', 'anushka', 'aria', 'ashley', 'ashwini', 'ava',
  'bhavana', 'blossom', 'bubbles', 'buttercup', 'charlotte', 'chloe', 'claire', 'clara',
  'deepika', 'divya', 'diya', 'elena', 'elizabeth', 'ella', 'emily', 'emma', 'evelyn',
  'farah', 'fatima', 'gauri', 'geeta', 'grace', 'hannah', 'harper', 'harshita', 'hema',
  'isabella', 'isha', 'ishita', 'janhvi', 'jasmine', 'jessica', 'juhi', 'julia', 'jyoti',
  'kajal', 'kriti', 'kavya', 'khushi', 'kiara', 'komal', 'kritika', 'lakshmi', 'lavanya',
  'layla', 'leah', 'lily', 'luna', 'madhuri', 'mahima', 'manya', 'maya', 'meera', 'mia',
  'mira', 'muskan', 'nandini', 'natalie', 'navya', 'neha', 'nidhi', 'nikita', 'nisha',
  'nitya', 'nora', 'olivia', 'palak', 'pallavi', 'parineeti', 'pooja', 'prachi', 'pragya',
  'pranali', 'pranjal', 'preeti', 'priya', 'priyanka', 'queen', 'princess', 'rachel',
  'radhika', 'rani', 'rashmi', 'rekha', 'ria', 'richa', 'ritika', 'riya', 'roshni',
  'ruby', 'rutuja', 'sana', 'sandhya', 'sanya', 'sara', 'sarah', 'scarlett', 'shilpa',
  'shivani', 'shraddha', 'shreya', 'shruti', 'simran', 'sneha', 'sofia', 'sonakshi',
  'sonali', 'sonam', 'sophia', 'stella', 'suhana', 'sunita', 'swati', 'tanvi', 'tanya',
  'tara', 'trisha', 'vaishnavi', 'vandana', 'vani', 'vidya', 'violet', 'victoria',
  'yamini', 'zara', 'zoe', 'lady', 'girl', 'miss', 'mrs', 'ms', 'tigress',
]);

const MALE_NAMES = new Set([
  'aaditya', 'aarav', 'abhinav', 'abhishek', 'aditya', 'aiden', 'ajay', 'akash', 'akhil',
  'alex', 'alexander', 'aman', 'amit', 'anand', 'aniket', 'ankit', 'anthony', 'arjun',
  'arnav', 'aryan', 'asher', 'ashish', 'atharv', 'ayush', 'benjamin', 'bhavesh', 'carter',
  'charles', 'chaitanya', 'chirag', 'christopher', 'daniel', 'darshan', 'david', 'deepak',
  'dev', 'dhruv', 'dinesh', 'dylan', 'elijah', 'ethan', 'ezra', 'gabriel', 'gaurav',
  'gautam', 'harish', 'harsh', 'harshvardhan', 'hemanth', 'henry', 'hrithik', 'hudson',
  'isaac', 'ishan', 'jack', 'jackson', 'jacob', 'jai', 'james', 'jay', 'jayden', 'john',
  'joseph', 'josiah', 'julian', 'kabir', 'karan', 'karthik', 'kartik', 'keshav', 'king',
  'krish', 'krishna', 'kunal', 'laksh', 'leo', 'levi', 'liam', 'lincoln', 'logan',
  'lucas', 'luke', 'madhav', 'manish', 'manoj', 'mason', 'mateo', 'matthew', 'maverick',
  'mayank', 'michael', 'mohit', 'mukesh', 'naman', 'naveen', 'neeraj', 'nikhil', 'nitin',
  'noah', 'oliver', 'om', 'owen', 'pankaj', 'parth', 'piyush', 'pradeep', 'pranav',
  'prashant', 'pratik', 'prem', 'prince', 'raghav', 'rahul', 'raj', 'rajat', 'rajesh',
  'rakesh', 'ram', 'ranbir', 'ranveer', 'ravi', 'rishabh', 'rohan', 'rohit', 'ryan',
  'sachin', 'sagar', 'sahil', 'samarth', 'samuel', 'sandeep', 'sanjay', 'saurabh',
  'sebastian', 'shashank', 'shaurya', 'shivam', 'shreyas', 'siddharth', 'sumit', 'sunny',
  'suraj', 'suresh', 'tarun', 'theodore', 'thomas', 'tushar', 'uday', 'utkarsh', 'vaibhav',
  'varun', 'vedant', 'vijay', 'vikas', 'vikram', 'vinay', 'vishal', 'vivek', 'william',
  'wyatt', 'yash', 'yuvraj', 'boy', 'bro', 'dude', 'sir', 'mr',
]);

function fnv1aHash(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function inferGenderFromName(name) {
  const cleaned = String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z\s._-]/g, ' ');
  if (!cleaned) return 'neutral';

  const tokens = cleaned.split(/[\s._-]+/).filter(Boolean);
  for (const token of tokens) {
    if (FEMALE_NAMES.has(token)) return 'girl';
    if (MALE_NAMES.has(token)) return 'boy';
  }
  return 'neutral';
}

export function getCharacterById(id) {
  if (!id) return null;
  return PROFILE_CHARACTERS.find((c) => c.id === id) || null;
}

/**
 * Deterministically resolve a profile character from a display name / email / handle.
 * If overrideId is provided and valid, it takes precedence.
 */
export function resolveProfileCharacter(nameOrSeed, overrideId = null) {
  const override = getCharacterById(overrideId);
  if (override) return override;

  const raw = String(nameOrSeed || 'ZeroLens Creator').trim().toLowerCase();
  const baseName = raw.includes('@') ? raw.split('@')[0] : raw;

  // 1. Direct keyword match (e.g. "Cat", "King", "Lion", "Tiger", "Tigress", "Powerpuff")
  const tokens = baseName.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    const keywordMatch = PROFILE_CHARACTERS.find((c) => c.keywords.includes(token));
    if (keywordMatch) return keywordMatch;
  }

  // 2. Gender-aware pool selection (10 girls / 10 boys / 20 neutral)
  const inferred = inferGenderFromName(baseName);
  const pool =
    inferred === 'girl'
      ? GIRL_CHARACTERS
      : inferred === 'boy'
        ? BOY_CHARACTERS
        : PROFILE_CHARACTERS;

  const idx = fnv1aHash(baseName || 'zerolens') % pool.length;
  return pool[idx];
}

const STORAGE_KEY_PREFIX = 'zl_profile_character_id';
export const PROFILE_CHARACTER_CHANGE_EVENT = 'zl:profile-character-changed';

export function getSavedProfileCharacterId(userKey = 'default') {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(`${STORAGE_KEY_PREFIX}:${userKey}`) || null;
  } catch {
    return null;
  }
}

export function setSavedProfileCharacterId(characterId, userKey = 'default') {
  if (typeof window === 'undefined') return;
  try {
    const key = `${STORAGE_KEY_PREFIX}:${userKey}`;
    if (characterId) {
      window.localStorage.setItem(key, characterId);
    } else {
      window.localStorage.removeItem(key);
    }
    window.dispatchEvent(
      new CustomEvent(PROFILE_CHARACTER_CHANGE_EVENT, {
        detail: { characterId: characterId || null, userKey },
      })
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
