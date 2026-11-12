import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GEMINI_PREBUILT_VOICES,
  GEMINI_TTS_VOICE_PROFILES,
  EDGE_VOICE_MAP,
  resolveVoiceProfile,
} from '../routes/edits/shared/voiceProfiles.js';

test('Voice Profiles Test Suite', async (t) => {
  await t.test('1. Gemini Prebuilt Voices count is 30', () => {
    assert.equal(GEMINI_PREBUILT_VOICES.length, 30);
    assert.ok(GEMINI_PREBUILT_VOICES.includes('Puck'));
    assert.ok(GEMINI_PREBUILT_VOICES.includes('Aoede'));
    assert.ok(GEMINI_PREBUILT_VOICES.includes('Kore'));
    assert.ok(GEMINI_PREBUILT_VOICES.includes('Fenrir'));
    assert.ok(GEMINI_PREBUILT_VOICES.includes('Zephyr'));
  });

  await t.test('2. Resolves Telugu voices correctly', () => {
    const mohan = resolveVoiceProfile('TE-MOHAN');
    assert.equal(mohan.geminiVoice, 'Orus');
    assert.equal(mohan.edgeFallback, 'te-IN-MohanNeural');

    const shruti = resolveVoiceProfile('TE-SHRUTI');
    assert.equal(shruti.geminiVoice, 'Kore');
    assert.equal(shruti.edgeFallback, 'te-IN-ShrutiNeural');

    const chaitanya = resolveVoiceProfile('TE-CHAITANYA');
    assert.equal(chaitanya.geminiVoice, 'Puck');

    const bhavana = resolveVoiceProfile('TE-BHAVANA');
    assert.equal(bhavana.geminiVoice, 'Aoede');
  });

  await t.test('3. Resolves English (India) and regional Indian voices', () => {
    const prabhat = resolveVoiceProfile('EN-IN');
    assert.equal(prabhat.edgeFallback, 'en-IN-PrabhatNeural');

    const neerja = resolveVoiceProfile('IN-NEERJA');
    assert.equal(neerja.edgeFallback, 'en-IN-NeerjaNeural');

    const kiran = resolveVoiceProfile('KN-KIRAN');
    assert.equal(kiran.edgeFallback, 'kn-IN-GaganNeural');

    const valluvar = resolveVoiceProfile('TA-VALLUVAR');
    assert.equal(valluvar.edgeFallback, 'ta-IN-ValluvarNeural');

    const midhun = resolveVoiceProfile('ML-MIDHUN');
    assert.equal(midhun.edgeFallback, 'ml-IN-MidhunNeural');
  });

  await t.test('4. Resolves raw Gemini prebuilt voice names and GEMINI-* keys', () => {
    const rawPuck = resolveVoiceProfile('Puck');
    assert.equal(rawPuck.geminiVoice, 'Puck');

    const rawAoede = resolveVoiceProfile('aoede');
    assert.equal(rawAoede.geminiVoice, 'Aoede');

    const prefixedZephyr = resolveVoiceProfile('GEMINI-ZEPHYR');
    assert.equal(prefixedZephyr.geminiVoice, 'Zephyr');

    const prefixedCharon = resolveVoiceProfile('gemini-charon');
    assert.equal(prefixedCharon.geminiVoice, 'Charon');
  });

  await t.test('5. Safely falls back for unknown or empty voice keys', () => {
    const fallbackEmpty = resolveVoiceProfile('');
    assert.ok(fallbackEmpty.geminiVoice);

    const fallbackNull = resolveVoiceProfile(null);
    assert.ok(fallbackNull.geminiVoice);

    const fallbackUnknown = resolveVoiceProfile('UNKNOWN_VOICE_XYZ');
    assert.equal(fallbackUnknown.geminiVoice, 'Kore');
  });
});

