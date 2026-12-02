#!/usr/bin/env node
/**
 * Batch Pre-Generator for ZeroLens Voice Studio Preview Samples.
 *
 * Generates authentic language + character preview WAV clips using Vertex AI
 * Gemini 3.8 Flash TTS, saves them locally to public/audio/voice-previews/
 * AND uploads them permanently to Cloudflare R2 (voices/previews/preview-<slug>-v2.wav).
 *
 * Usage:
 *   node scripts/generate-voice-previews.mjs               # Generate all missing samples
 *   node scripts/generate-voice-previews.mjs EN-IN TE-SHRUTI HI-VIHAAN  # Specific voices only
 *   node scripts/generate-voice-previews.mjs --force       # Regenerate all samples
 */

import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { GEMINI_TTS_VOICE_PROFILES } from '../server/routes/edits/shared/voiceProfiles.js';
import { synthesizeGeminiTtsAudio } from '../server/routes/edits/shared/media.js';
import { uploadToGCS, getPublicUrl } from '../services/storageService.js';

dotenv.config();

const LOCAL_DIR = path.join(process.cwd(), 'public', 'audio', 'voice-previews');
if (!fs.existsSync(LOCAL_DIR)) fs.mkdirSync(LOCAL_DIR, { recursive: true });

const SAMPLE_LINES = {
  TE: (name) => `నమస్కారం! నేను ${name}. మీ కథను సహజమైన తెలుగు గొంతులో వినిపిస్తాను.`,
  HI: (name) => `नमस्ते! मैं ${name} हूँ। आपकी कहानी को बिल्कुल नैचुरल अंदाज़ में सुनाने के लिए तैयार हूँ।`,
  HINGLISH: (name) => `Hey guys! Main hoon ${name} — chaliye aapke script ko ekdum punchy creator vibe dete hain!`,
  KN: (name) => `ನಮಸ್ಕಾರ! ನಾನು ${name}. ನಿಮ್ಮ ಕಥೆಯನ್ನು ಸ್ಪಷ್ಟ ಮತ್ತು ಸಹಜ ಕನ್ನಡದಲ್ಲಿ ನಿರೂಪಿಸುತ್ತೇನೆ.`,
  TA: (name) => `வணக்கம்! நான் ${name}. உங்கள் கதையை இயல்பான தமிழ் குரலில் வழங்குகிறேன்.`,
  ML: (name) => `നമസ്കാരം! ഞാൻ ${name}. നിങ്ങളുടെ കഥ സ്വാഭാവികമായ മലയാളം ശബ്ദത്തിൽ അവതരിപ്പിക്കാം.`,
  ES: (name) => `¡Hola! Soy ${name}, lista para narrar tu guion con voz natural y expresiva.`,
  FR: (name) => `Bonjour ! Je suis ${name}, prête à donner vie à votre texte avec naturel.`,
  DE: (name) => `Hallo! Ich bin ${name} und spreche dein Skript klar, natürlich und ausdrucksstark.`,
  'EN-IN': (name) => `Hey there! I'm ${name} — ready to bring your script to life with natural Indian creator energy.`,
  'EN-UK': (name) => `Hello there! I'm ${name}, ready to narrate your script with crisp British clarity.`,
  'EN-US': (name) => `Hey! I'm ${name}, ready to deliver your script with studio-grade clarity and punch.`,
};

function getSampleLine(voiceKey, profile) {
  const parts = String(profile?.label || '').split('•');
  const charName = (parts[1] || parts[0] || voiceKey).replace(/\([^)]*\)/g, '').trim() || voiceKey;
  if (voiceKey === 'IN-HINGLISH') return SAMPLE_LINES.HINGLISH(charName);
  if (voiceKey.startsWith('TE-')) return SAMPLE_LINES.TE(charName);
  if (voiceKey.startsWith('HI-')) return SAMPLE_LINES.HI(charName);
  if (voiceKey.startsWith('KN-') || voiceKey === 'IN-SOUTH') return SAMPLE_LINES.KN(charName);
  if (voiceKey.startsWith('TA-')) return SAMPLE_LINES.TA(charName);
  if (voiceKey.startsWith('ML-')) return SAMPLE_LINES.ML(charName);
  if (voiceKey.startsWith('ES-')) return SAMPLE_LINES.ES(charName);
  if (voiceKey.startsWith('FR-')) return SAMPLE_LINES.FR(charName);
  if (voiceKey.startsWith('DE-')) return SAMPLE_LINES.DE(charName);
  if (voiceKey === 'EN-IN' || voiceKey.startsWith('IN-')) return SAMPLE_LINES['EN-IN'](charName);
  if (voiceKey.startsWith('UK-')) return SAMPLE_LINES['EN-UK'](charName);
  if (voiceKey === 'EN-US' || voiceKey === 'GLOBAL-STUDIO' || voiceKey.startsWith('US-')) return SAMPLE_LINES['EN-US'](charName);
  return `Hi! I'm ${charName}, ready to bring your story to life with natural studio expression.`;
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const requestedVoices = args.filter((a) => !a.startsWith('--'));
const allKeys = requestedVoices.length > 0 ? requestedVoices : Object.keys(GEMINI_TTS_VOICE_PROFILES);

console.log(`[Voice Previews] Processing ${allKeys.length} voices (force=${force})...`);

let generated = 0;
let skipped = 0;
let failed = 0;

for (const voiceKey of allKeys) {
  const profile = GEMINI_TTS_VOICE_PROFILES[voiceKey];
  if (!profile) {
    console.warn(`  ⚠️ Unknown voice key: ${voiceKey}`);
    failed++;
    continue;
  }

  const safeSlug = voiceKey.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
  const localPath = path.join(LOCAL_DIR, `preview-${safeSlug}.wav`);
  const r2Key = `voices/previews/preview-${safeSlug}-v2.wav`;

  if (!force && fs.existsSync(localPath) && fs.statSync(localPath).size > 200) {
    skipped++;
    continue;
  }

  if (!force) {
    try {
      const cdnUrl = getPublicUrl(r2Key);
      const head = await fetch(cdnUrl, { method: 'HEAD' });
      if (head.ok) {
        console.log(`  ⏭️  Already on R2 CDN: ${voiceKey}`);
        skipped++;
        continue;
      }
    } catch {
      // proceed to generate
    }
  }

  const text = getSampleLine(voiceKey, profile);
  console.log(`  🎙️  Generating ${voiceKey} (${profile.label})...`);
  try {
    const res = await synthesizeGeminiTtsAudio({ text, voice: voiceKey, outputPath: localPath });
    if (!res.ok || !fs.existsSync(localPath)) {
      throw new Error('TTS synthesis returned no audio');
    }
    const buf = fs.readFileSync(localPath);
    const cdnUrl = await uploadToGCS(buf, r2Key, 'audio/wav').catch((err) => {
      console.warn(`    ⚠️ R2 upload skipped (${err.message}), local copy kept.`);
      return null;
    });
    console.log(`  ✅ Stored ${voiceKey} (${(buf.length / 1024).toFixed(1)} KB)${cdnUrl ? ` → ${cdnUrl}` : ''}`);
    generated++;
  } catch (err) {
    console.error(`  ❌ Failed ${voiceKey}:`, err.message);
    failed++;
  }
}

console.log(`\n[Voice Previews] Done! Generated: ${generated}, Skipped: ${skipped}, Failed: ${failed}`);

