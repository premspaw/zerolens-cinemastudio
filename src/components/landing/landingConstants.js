import { compatibleLandingVideo } from '../../config/landingMedia';
import { resolveUrl } from '../../config/apiConfig';

const T = {
  lime: '#c8f135',
  cyan: '#00ffe0',
  red: '#ff3a3a',
  bg: '#050505',
  bg2: '#0c0c0c',
  white: '#f0ede8',
  gray: '#2a2a2a',
  gray2: '#1a1a1a',
};

// ─── HERO SLIDES ──────────────────────────────────────────────
const SLIDES = [
  {
    line1: 'DROP A FACE.',
    line2: 'DROP A PRODUCT.',
    prefix: 'GET AN ',
    accent: 'AD.',
    sub: 'Use a face and a product to develop an AI-generated UGC-style ad video in the ZeroLens studio.',
  },
  {
    line1: 'WRITE A SCENE.',
    line2: 'DIRECT THE SHOT.',
    prefix: 'GET A ',
    accent: 'CINEMA.',
    sub: 'Build cinematic previsualization concepts by setting the scene, lens, lighting, and shot direction.',
  },
  {
    line1: 'PICK A FORMAT.',
    line2: 'DROP A PRODUCT.',
    prefix: 'GET A ',
    accent: 'REEL.',
    sub: 'Create social video concepts with your chosen character, product, and format.',
  },
  {
    line1: 'SET THE BRIEF.',
    line2: 'UPLOAD THE BRAND.',
    prefix: 'GET A ',
    accent: 'COMMERCIAL.',
    sub: 'Use a creative brief and brand assets to develop commercial video concepts in one creative workflow.',
  },
];

// ─── PIPELINE STEPS ───────────────────────────────────────────
const PIPE = [
  { n: '01', name: 'LOCK FACE', info: 'Anchor image\n→ face fingerprint', api: 'GEMINI VISION' },
  { n: '02', name: 'SCAN PRODUCT', info: 'Photo\n→ AI intelligence', api: 'GEMINI VISION' },
  { n: '03', name: 'WRITE SCRIPT', info: 'Category + duration\n→ screenplay', api: 'GEMINI 2.0' },
  { n: '04', name: 'FRAME SHOTS', info: 'Scene by scene\n→ storyboard', api: 'IMAGEN 4' },
  { n: '05', name: 'RENDER VIDEO', info: 'Frames\n→ cinematic video', api: 'VEO 2' },
  { n: '06', name: 'EXPORT ALL', info: 'Every format\nevery platform', api: 'SUPABASE' },
];


const resolveAsset = (url) => {
  if (!url) return url;
  return compatibleLandingVideo(url) || resolveUrl(url);
};

const MQ_ITEMS = ['UGC ADS', 'PREVIS', 'REELS', 'STORYBOARDS', 'COMMERCIALS', 'FASHION FILMS'];


export { T, SLIDES, PIPE, resolveAsset, MQ_ITEMS };
